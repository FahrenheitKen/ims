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
     * Requires a valid registration token for authentication.
     */
    public function getAccessToken(Request $request): JsonResponse
    {
        $request->validate([
            'registration_token' => 'required|string',
        ]);

        $token = RegistrationToken::where('token', $request->input('registration_token'))->first();

        if (!$token || !$token->isValid()) {
            return response()->json(['message' => 'Invalid or expired registration link.'], 422);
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
