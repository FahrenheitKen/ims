<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Models\PhoneVerification;
use App\Models\RegistrationToken;
use App\Notifications\RegistrationVerifyNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

class PreRegisterController extends Controller
{
    /**
     * Step 1: Collect country + email, send verification email.
     */
    public function preRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email|max:255',
            'country' => 'required|string|max:100',
        ]);

        // Check if email already registered
        if (Investor::where('email', $validated['email'])->exists()) {
            return response()->json(['message' => 'An account with this email already exists. Please login instead.'], 422);
        }

        // Invalidate old tokens for this email
        RegistrationToken::where('email', $validated['email'])->update(['used' => true]);

        // Create new token
        $token = Str::random(64);
        RegistrationToken::create([
            'email' => $validated['email'],
            'token' => $token,
            'country' => $validated['country'],
            'expires_at' => now()->addHours(24),
        ]);

        // Build verification URL
        $frontendUrl = config('app.frontend_url', env('FRONTEND_URL', 'http://localhost:5173'));
        $url = $frontendUrl . '/investor/register?token=' . $token;

        // Send email
        Notification::route('mail', $validated['email'])
            ->notify(new RegistrationVerifyNotification($url));

        return response()->json([
            'message' => 'Verification email sent! Check your inbox and click the link to continue registration.',
        ]);
    }

    /**
     * Verify a registration token.
     */
    public function verifyToken(Request $request): JsonResponse
    {
        $request->validate(['token' => 'required|string']);

        $token = RegistrationToken::where('token', $request->input('token'))->first();

        if (!$token || !$token->isValid()) {
            return response()->json(['message' => 'This link has expired or is invalid. Please start registration again.'], 422);
        }

        return response()->json([
            'email' => $token->email,
            'country' => $token->country,
        ]);
    }

    /**
     * Send OTP to phone number.
     */
    public function sendOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'phone' => 'required|string|max:20',
        ]);

        $phone = $validated['phone'];

        // Rate limit: max 3 OTPs per phone per hour
        $recentCount = PhoneVerification::where('phone', $phone)
            ->where('created_at', '>=', now()->subHour())
            ->count();

        if ($recentCount >= 3) {
            return response()->json(['message' => 'Too many verification attempts. Please try again later.'], 429);
        }

        // Generate 6-digit OTP
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        PhoneVerification::create([
            'phone' => $phone,
            'code' => $code,
            'expires_at' => now()->addMinutes(10),
        ]);

        // TODO: Send OTP via SMS (Africa's Talking, Twilio, etc.)
        // For now, log it so you can test
        \Illuminate\Support\Facades\Log::info("OTP for {$phone}: {$code}");

        return response()->json([
            'message' => 'Verification code sent to your phone.',
            // Remove this line in production — only for testing:
            'debug_code' => app()->environment('local') ? $code : null,
        ]);
    }

    /**
     * Verify OTP.
     */
    public function verifyOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'phone' => 'required|string|max:20',
            'code' => 'required|string|size:6',
        ]);

        $verification = PhoneVerification::where('phone', $validated['phone'])
            ->where('code', $validated['code'])
            ->where('verified', false)
            ->where('expires_at', '>', now())
            ->latest()
            ->first();

        if (!$verification) {
            return response()->json(['message' => 'Invalid or expired verification code.'], 422);
        }

        $verification->update(['verified' => true]);

        return response()->json(['message' => 'Phone number verified successfully.']);
    }
}
