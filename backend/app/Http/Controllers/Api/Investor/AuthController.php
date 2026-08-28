<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use App\Mail\MfaVerificationMail;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        if (!Auth::guard('investor')->attempt($request->only('email', 'password'))) {
            return response()->json(['message' => 'Invalid credentials'], 401);
        }

        $investor = Auth::guard('investor')->user();

        if ($investor->status === 'pending') {
            Auth::guard('investor')->logout();
            return response()->json(['message' => 'Your account is pending admin approval. You will be notified once your account is activated.'], 403);
        }

        if ($investor->status === 'deactivated') {
            Auth::guard('investor')->logout();
            return response()->json(['message' => 'Your account has been deactivated. Please contact support.'], 403);
        }

        // Generate MFA code and send via email
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $investor->mfa_code = Hash::make($code);
        $investor->mfa_code_expires_at = now()->addMinutes(10);
        $investor->save();

        // Log out until MFA verified
        Auth::guard('investor')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        // Send MFA code email (branded)
        try {
            $name = trim($investor->first_name . ' ' . ($investor->last_name ?? ''));
            Mail::to($investor->email)->send(new MfaVerificationMail($code, $name ?: $investor->email));
        } catch (\Exception $e) {
            \Illuminate\Support\Facades\Log::error('Failed to send investor MFA email', ['email' => $investor->email, 'error' => $e->getMessage()]);
        }

        return response()->json([
            'mfa_required' => true,
            'email' => $investor->email,
            'message' => 'Verification code sent to your email',
        ]);
    }

    public function verifyMfa(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'code' => 'required|string|size:6',
        ]);

        $investor = Investor::where('email', $request->email)->first();
        if (!$investor || !$investor->mfa_code || !$investor->mfa_code_expires_at) {
            return response()->json(['message' => 'No pending verification. Please login again.'], 422);
        }

        if ($investor->mfa_code_expires_at->isPast()) {
            $investor->mfa_code = null;
            $investor->mfa_code_expires_at = null;
            $investor->save();
            return response()->json(['message' => 'Verification code has expired. Please login again.'], 422);
        }

        if (!Hash::check($request->code, $investor->mfa_code)) {
            return response()->json(['message' => 'Invalid verification code'], 422);
        }

        // Clear MFA code
        $investor->mfa_code = null;
        $investor->mfa_code_expires_at = null;
        $investor->save();

        // Log in the investor
        Auth::guard('investor')->login($investor);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        $investor->refresh();

        return response()->json([
            'investor' => $investor,
            'password_changed' => $investor->password_changed,
            'message' => 'Logged in successfully',
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => 'required',
            'new_password' => ['required', 'confirmed', \Illuminate\Validation\Rules\Password::min(8)->mixedCase()->numbers()],
        ]);

        $investor = $request->user('investor');

        if (!Hash::check($request->current_password, $investor->password)) {
            return response()->json(['message' => 'Current password is incorrect'], 422);
        }

        $investor->password = Hash::make($request->new_password);
        $investor->password_changed = true;
        $investor->save();

        return response()->json(['message' => 'Password changed successfully']);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('investor')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Logged out successfully']);
    }

    public function user(Request $request): JsonResponse
    {
        return response()->json($request->user('investor'));
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => 'required|email']);

        $status = Password::broker('investors')->sendResetLink(
            $request->only('email')
        );

        if ($status === Password::RESET_LINK_SENT) {
            return response()->json(['message' => 'Password reset link sent to your email.']);
        }

        return response()->json(['message' => 'We could not find an account with that email address.'], 422);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->validate([
            'token' => 'required',
            'email' => 'required|email',
            'password' => ['required', 'confirmed', \Illuminate\Validation\Rules\Password::min(8)->mixedCase()->numbers()],
        ]);

        $status = Password::broker('investors')->reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (Investor $investor, string $password) {
                $investor->password = Hash::make($password);
                $investor->password_changed = true;
                $investor->remember_token = Str::random(60);
                $investor->save();
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return response()->json(['message' => 'Password has been reset successfully.']);
        }

        return response()->json(['message' => 'This password reset link is invalid or has expired.'], 422);
    }
}
