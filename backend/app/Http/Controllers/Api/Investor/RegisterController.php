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
