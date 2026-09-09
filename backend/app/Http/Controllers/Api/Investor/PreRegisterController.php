<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Models\PhoneVerification;
use App\Models\RegistrationToken;
use App\Services\SmsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PreRegisterController extends Controller
{
    /**
     * Step 1: Collect email (country auto-detected) and create a registration token.
     * The frontend proceeds to the password step; the token is used to create the
     * investor account (which then emails a complete-registration link).
     */
    public function preRegister(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email|max:255',
            'country' => 'nullable|string|max:100',
        ]);

        // Auto-detect country when not supplied by client
        $country = $validated['country'] ?? $this->detectCountry($request);
        if (empty($country)) {
            $country = 'Kenya';
        }

        // Check if email already registered
        if (Investor::where('email', $validated['email'])->exists()) {
            return response()->json(['message' => 'An account with this email already exists. Please login instead.'], 422);
        }

        // Invalidate old tokens for this email
        RegistrationToken::where('email', $validated['email'])->update(['used' => true]);

        // Create new token (used by the password step to create the account)
        $token = Str::random(64);
        RegistrationToken::create([
            'email' => $validated['email'],
            'token' => $token,
            'country' => $country,
            'expires_at' => now()->addHours(24),
        ]);

        return response()->json([
            'message' => 'Proceed to create your password.',
            'registration_token' => $token,
            'email' => $validated['email'],
            'country' => $country,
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

    /**
     * Detect country from IP geolocation with fallback.
     * Priority: Cloudflare header > explicit Geo header > ipapi.co lookup
     */
    private function detectCountry(Request $request): ?string
    {
        // 1. Cloudflare or other CDN header
        $cf = $request->header('CF-IPCountry');
        if ($cf && strlen($cf) === 2 && strtoupper($cf) !== 'XX') {
            $map = $this->countryCodeToName(strtoupper($cf));
            if ($map) return $map;
        }

        // 2. Direct country header from frontend detection
        $direct = $request->header('X-Detected-Country');
        if ($direct && strlen($direct) > 2) {
            return trim($direct);
        }

        // 3. Server-side IP lookup (best effort, 2s timeout)
        try {
            $ip = $request->ip();
            // Skip private/local IPs
            if (in_array($ip, ['127.0.0.1', '::1']) || str_starts_with($ip, '192.168.') || str_starts_with($ip, '10.')) {
                return null;
            }
            $ctx = stream_context_create(['http' => ['timeout' => 2]]);
            $resp = @file_get_contents("https://ipapi.co/{$ip}/country_name/", false, $ctx);
            if ($resp && strlen(trim($resp)) > 2 && stripos($resp, 'error') === false) {
                return trim($resp);
            }
            $resp2 = @file_get_contents("https://ipapi.co/{$ip}/json/", false, $ctx);
            if ($resp2) {
                $data = json_decode($resp2, true);
                if (!empty($data['country_name'])) return $data['country_name'];
            }
        } catch (\Throwable $e) {
            // silent fallback
        }

        return null;
    }

    private function countryCodeToName(string $code): ?string
    {
        $map = [
            'KE' => 'Kenya', 'UG' => 'Uganda', 'TZ' => 'Tanzania', 'RW' => 'Rwanda',
            'BI' => 'Burundi', 'ET' => 'Ethiopia', 'SO' => 'Somalia', 'SS' => 'South Sudan',
            'ER' => 'Eritrea', 'DJ' => 'Djibouti', 'ZA' => 'South Africa', 'NG' => 'Nigeria',
            'GH' => 'Ghana', 'EG' => 'Egypt', 'MA' => 'Morocco', 'BW' => 'Botswana',
            'ZM' => 'Zambia', 'ZW' => 'Zimbabwe', 'MW' => 'Malawi', 'MZ' => 'Mozambique',
            'NA' => 'Namibia', 'MG' => 'Madagascar', 'MU' => 'Mauritius', 'SN' => 'Senegal',
            'CM' => 'Cameroon', 'DZ' => 'Algeria', 'TN' => 'Tunisia', 'LY' => 'Libya',
            'SD' => 'Sudan', 'CD' => 'DR Congo', 'CG' => 'Congo', 'CI' => "Côte d'Ivoire",
            'SL' => 'Sierra Leone', 'LR' => 'Liberia', 'GM' => 'Gambia', 'SZ' => 'Eswatini',
            'LS' => 'Lesotho', 'GB' => 'United Kingdom', 'US' => 'United States',
            'CA' => 'Canada', 'AU' => 'Australia', 'IN' => 'India', 'DE' => 'Germany',
            'FR' => 'France', 'AE' => 'UAE', 'SA' => 'Saudi Arabia', 'CN' => 'China',
        ];
        return $map[$code] ?? null;
    }
}
