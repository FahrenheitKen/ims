<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\RegistrationToken;
use App\Services\SumsubService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KycController extends Controller
{
    /**
     * Generate a Sumsub access token for the Web SDK during registration.
     * Supports both registration_token (public) and authenticated investor (complete-registration after login).
     */
    public function getAccessToken(Request $request): JsonResponse
    {
        // Authenticated complete-registration flow: allow logged-in investor without registration token
        $authInvestor = $request->user('investor');
        if ($authInvestor) {
            try {
                $service = new SumsubService();
                $accessToken = $service->getAccessToken($authInvestor->email);
                return response()->json(['token' => $accessToken]);
            } catch (\Exception $e) {
                return response()->json([
                    'message' => 'KYC service temporarily unavailable. You can verify your identity later.',
                ], 503);
            }
        }

        $request->validate([
            'registration_token' => 'required|string',
        ]);

        $token = RegistrationToken::where('token', $request->input('registration_token'))->first();

        if (!$token) {
            return response()->json(['message' => 'Invalid or expired registration link.'], 422);
        }
        // Allow used token if an early-created pending account exists (password-first flow)
        if (!$token->isValid()) {
            $investorExists = \App\Models\Investor::where('email', $token->email)->where('status', 'pending')->exists();
            if (!$investorExists || $token->expires_at->isPast()) {
                return response()->json(['message' => 'Invalid or expired registration link.'], 422);
            }
            // token was used for early account creation but still within expiry and pending — allow KYC
        }

        try {
            $service = new SumsubService();
            $accessToken = $service->getAccessToken($token->email);

            return response()->json(['token' => $accessToken]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'KYC service temporarily unavailable. You can verify your identity later.',
            ], 503);
        }
    }
}
