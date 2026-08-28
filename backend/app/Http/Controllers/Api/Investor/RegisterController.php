<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Models\PhoneVerification;
use App\Models\RegistrationToken;
use App\Services\InvestmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RegisterController extends Controller
{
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
            'password' => 'required|string|min:8|confirmed',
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
