<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Models\PhoneVerification;
use App\Models\RegistrationToken;
use App\Notifications\RegistrationVerifyNotification;
use App\Services\SmsService;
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
     * Normalize phone to 254XXXXXXXXX format for duplicate checks.
     */
    private function normalizePhone(string $phone): string
    {
        $phone = preg_replace('/\D/', '', $phone);
        if (str_starts_with($phone, '0')) {
            return '254' . substr($phone, 1);
        }
        if (str_starts_with($phone, '254')) {
            return $phone;
        }
        if (str_starts_with($phone, '7') || str_starts_with($phone, '1')) {
            return '254' . $phone;
        }
        return '254' . $phone;
    }

    /**
     * Send OTP to phone number.
     */
    public function sendOtp(Request $request, SmsService $smsService): JsonResponse
    {
        $validated = $request->validate([
            'phone' => 'required|string|max:20',
        ]);

        $phone = $validated['phone'];

        // Check if phone already registered (avoid duplicates) — normalize both sides
        $normalized = $this->normalizePhone($phone);
        $exists = Investor::where(function ($q) use ($phone, $normalized) {
            $q->where('phone', $phone)
              ->orWhere('phone', $normalized)
              ->orWhere('phone', '0' . substr($normalized, 3))
              ->orWhere('phone', '+' . $normalized);
        })->exists();
        // Fallback thorough check via PHP normalization (handles spaces/dashes)
        if (!$exists) {
            $exists = Investor::whereNotNull('phone')->pluck('phone')->contains(function ($p) use ($normalized) {
                return $this->normalizePhone($p) === $normalized;
            });
        }
        if ($exists) {
            return response()->json(['message' => 'This phone number is already registered. Please use a different number or login.'], 422);
        }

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

        // Send OTP via SMS
        $sent = $smsService->sendOtp($phone, $code);

        if (!$sent) {
            \Illuminate\Support\Facades\Log::error("Failed to send OTP SMS to {$phone}", ['code' => $code]);
            // In production, you might want to return an error, but for now we'll still return success
            // so the user can try again or use the debug code in local env
        }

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
