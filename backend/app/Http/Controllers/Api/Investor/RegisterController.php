<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Models\PhoneVerification;
use App\Models\RegistrationToken;
use App\Services\InvestmentService;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;

class RegisterController extends Controller
{
    /**
     * Password-first account creation: token + password -> creates investor immediately (pending).
     * Next steps (personal, phone, identity, address) update the created investor.
     */
    public function createAccount(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'registration_token' => 'required|string',
            'password' => ['required', 'string', Password::min(8)->mixedCase()->letters()->numbers()->symbols()->uncompromised()],
            'referral_code' => 'nullable|string|max:10|exists:investors,referral_code',
        ]);

        $token = RegistrationToken::where('token', $validated['registration_token'])->first();
        if (!$token || !$token->isValid()) {
            return response()->json(['message' => 'Invalid or expired registration link. Please start registration again.'], 422);
        }

        // Block accounts whose email exists at all (including soft-deleted rows,
        // which still occupy the unique email index and would cause a 500 otherwise).
        if (Investor::withTrashed()->where('email', $token->email)->exists()) {
            return response()->json(['message' => 'An account with this email already exists. Please login instead.'], 422);
        }

        try {
            $investor = Investor::create([
                'investor_id' => InvestmentService::generateInvestorId(),
                'first_name' => null,
                'second_name' => null,
                'last_name' => null,
                'date_of_birth' => null,
                'phone' => null,
                'phone_verified' => false,
                'email' => $token->email,
                'country' => $token->country,
                'id_type' => null,
                'id_verified' => false,
                'address' => null,
                'address_verified' => false,
                'latitude' => null,
                'longitude' => null,
                'total_invested' => 0,
                'interest_rate' => 0,
                'monthly_payout' => 0,
                'start_date' => now(),
                'end_date' => now()->addYear(),
                'password' => $validated['password'],
                'password_changed' => true,
                'status' => 'pending',
                'referred_by_code' => $validated['referral_code'] ?? null,
            ]);
        } catch (QueryException $e) {
            // Safety net against concurrent requests racing on the same email.
            if (($e->errorInfo[1] ?? null) === 1062) {
                return response()->json(['message' => 'An account with this email already exists. Please login instead.'], 422);
            }
            throw $e;
        }

        // Do NOT mark token used yet — keep it valid for KYC / remaining steps until profile fully complete
        // Token will be marked used when completeProfile finalizes or fallback to original full-register flow

        if (!empty($validated['referral_code'])) {
            $referrer = Investor::where('referral_code', $validated['referral_code'])->first();
            if ($referrer) {
                \App\Models\Referral::create([
                    'referrer_id' => $referrer->id,
                    'referred_id' => $investor->id,
                    'status' => 'pending',
                ]);
            }
        }

        // Email a complete-registration link so the investor can finish their
        // profile (personal, phone, identity, address) from any device.
        try {
            $frontendUrl = rtrim(config('app.frontend_url', 'http://localhost:5173'), '/');
            $completeUrl = $frontendUrl . '/investor/complete-registration';
            $investor->notify(new \App\Notifications\CompleteRegistrationNotification($completeUrl));
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Failed to send complete-registration email', [
                'email' => $investor->email,
                'error' => $e->getMessage(),
            ]);
        }

        // Auto-login so next steps can use authenticated endpoints (browser sessions only —
        // stateless API/mobile clients call login explicitly after this).
        if ($request->hasSession()) {
            Auth::guard('investor')->login($investor);
            $request->session()->regenerate();
        }

        return response()->json([
            'message' => 'Account created! Continue to complete your profile.',
            'investor_id' => $investor->investor_id,
            'investor' => $investor,
        ], 201);
    }

    /**
     * Complete / update profile after account creation (requires investor auth).
     * Accepts personal + contact + address fields; merges into investor record.
     */
    public function completeProfile(Request $request): JsonResponse
    {
        $investor = $request->user('investor');
        if (!$investor) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $validated = $request->validate([
            'first_name' => 'sometimes|required|string|max:255',
            'second_name' => 'nullable|string|max:255',
            'last_name' => 'sometimes|required|string|max:255',
            'date_of_birth' => 'sometimes|required|date|before:today',
            'phone' => 'sometimes|required|string|max:20',
            'address' => 'nullable|string|max:500',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
            'id_type' => 'nullable|string|in:smart_driving_licence,national_id,passport,residence_permit',
        ]);

        // Duplicate phone check if phone supplied
        if (isset($validated['phone'])) {
            $normalize = function (string $phone): string {
                $phone = preg_replace('/\D/', '', $phone);
                if (str_starts_with($phone, '0')) return '254' . substr($phone, 1);
                if (str_starts_with($phone, '254')) return $phone;
                if (str_starts_with($phone, '7') || str_starts_with($phone, '1')) return '254' . $phone;
                return '254' . $phone;
            };
            $normalized = $normalize($validated['phone']);
            $exists = Investor::where('id', '!=', $investor->id)->where(function ($q) use ($validated, $normalized) {
                $q->where('phone', $validated['phone'])
                  ->orWhere('phone', $normalized)
                  ->orWhere('phone', '0' . substr($normalized, 3))
                  ->orWhere('phone', '+' . $normalized);
            })->exists();
            if (!$exists) {
                $exists = Investor::where('id', '!=', $investor->id)->whereNotNull('phone')->pluck('phone')->contains(fn($p) => $normalize($p) === $normalized);
            }
            if ($exists) {
                return response()->json(['message' => 'This phone number is already registered. Please use a different number.'], 422);
            }
            // Check phone_verified via OTPs
            $phoneVerified = PhoneVerification::where('phone', $validated['phone'])->where('verified', true)->exists();
            $validated['phone_verified'] = $phoneVerified;
            if (isset($validated['latitude'])) {
                $validated['address_verified'] = !empty($validated['latitude']);
            }
        }

        $investor->update($validated);
        $fresh = $investor->fresh();
        // When core profile is complete, mark any matching registration token as used
        if (!empty($fresh->first_name) && !empty($fresh->last_name) && !empty($fresh->date_of_birth)) {
            RegistrationToken::where('email', $fresh->email)->where('used', false)->update(['used' => true]);
        }

        return response()->json(['message' => 'Profile updated.', 'investor' => $fresh]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'registration_token' => 'required|string',
            'first_name' => 'required|string|max:255',
            'second_name' => 'nullable|string|max:255',
            'last_name' => 'required|string|max:255',
            'date_of_birth' => 'required|date|before:today',
            'phone' => 'required|string|max:20',
            'id_type' => 'nullable|string|in:smart_driving_licence,national_id,passport,residence_permit',
            'address' => 'nullable|string|max:500',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
            'password' => ['required', 'string', Password::min(8)->mixedCase()->letters()->numbers()->symbols()->uncompromised()],
            'referral_code' => 'nullable|string|max:10|exists:investors,referral_code',
        ]);

        // Validate registration token
        $token = RegistrationToken::where('token', $validated['registration_token'])->first();
        if (!$token || !$token->isValid()) {
            return response()->json(['message' => 'Invalid or expired registration link. Please start registration again.'], 422);
        }

        // Check if email already registered
        if (Investor::where('email', $token->email)->exists()) {
            return response()->json(['message' => 'An account with this email already exists. Please login instead.'], 422);
        }

        // Check phone verification status
        $phoneVerified = PhoneVerification::where('phone', $validated['phone'])
            ->where('verified', true)
            ->exists();

        // Check duplicate phone (normalize to 254 format)
        $normalize = function (string $phone): string {
            $phone = preg_replace('/\D/', '', $phone);
            if (str_starts_with($phone, '0')) return '254' . substr($phone, 1);
            if (str_starts_with($phone, '254')) return $phone;
            if (str_starts_with($phone, '7') || str_starts_with($phone, '1')) return '254' . $phone;
            return '254' . $phone;
        };
        $normalized = $normalize($validated['phone']);
        $exists = Investor::where(function ($q) use ($validated, $normalized) {
            $q->where('phone', $validated['phone'])
              ->orWhere('phone', $normalized)
              ->orWhere('phone', '0' . substr($normalized, 3))
              ->orWhere('phone', '+' . $normalized);
        })->exists();
        if (!$exists) {
            $exists = Investor::whereNotNull('phone')->pluck('phone')->contains(fn($p) => $normalize($p) === $normalized);
        }
        if ($exists) {
            return response()->json(['message' => 'This phone number is already registered. Please use a different number.'], 422);
        }

        $investor = Investor::create([
            'investor_id' => InvestmentService::generateInvestorId(),
            'first_name' => $validated['first_name'],
            'second_name' => $validated['second_name'] ?? null,
            'last_name' => $validated['last_name'],
            'date_of_birth' => $validated['date_of_birth'],
            'phone' => $validated['phone'],
            'phone_verified' => $phoneVerified,
            'email' => $token->email,
            'country' => $token->country,
            'id_type' => $validated['id_type'] ?? null,
            'id_verified' => false,
            'address' => $validated['address'] ?? null,
            'address_verified' => !empty($validated['latitude']),
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
            'total_invested' => 0,
            'interest_rate' => 0,
            'monthly_payout' => 0,
            'start_date' => now(),
            'end_date' => now()->addYear(),
            'password' => $validated['password'],
            'password_changed' => true,
            'status' => 'pending',
            'referred_by_code' => $validated['referral_code'] ?? null,
        ]);

        // Mark registration token as used
        $token->update(['used' => true]);

        // Create referral record if code provided
        if (!empty($validated['referral_code'])) {
            $referrer = Investor::where('referral_code', $validated['referral_code'])->first();
            if ($referrer) {
                \App\Models\Referral::create([
                    'referrer_id' => $referrer->id,
                    'referred_id' => $investor->id,
                    'status' => 'pending',
                ]);
            }
        }

        return response()->json([
            'message' => 'Registration successful! Your account is pending admin approval. You will receive an email once approved.',
            'investor_id' => $investor->investor_id,
        ], 201);
    }
}
