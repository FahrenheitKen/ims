<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        if (!Auth::attempt($request->only('email', 'password'))) {
            return response()->json(['message' => 'Invalid credentials'], 401);
        }

        $user = Auth::user();

        // Generate MFA code and send via email
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $user->mfa_code = Hash::make($code);
        $user->mfa_code_expires_at = now()->addMinutes(10);
        $user->save();

        // Log out until MFA is verified — session is not yet authenticated
        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        // Send MFA code via email
        Mail::raw("Your admin login verification code is: {$code}\n\nThis code expires in 10 minutes.", function ($message) use ($user) {
            $message->to($user->email)
                ->subject('Admin Login Verification Code');
        });

        return response()->json([
            'mfa_required' => true,
            'email' => $user->email,
            'message' => 'Verification code sent to your email',
        ]);
    }

    public function verifyMfa(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'code' => 'required|string|size:6',
        ]);

        $user = \App\Models\User::where('email', $request->email)->first();
        if (!$user || !$user->mfa_code || !$user->mfa_code_expires_at) {
            return response()->json(['message' => 'No pending verification. Please login again.'], 422);
        }

        if ($user->mfa_code_expires_at->isPast()) {
            $user->update(['mfa_code' => null, 'mfa_code_expires_at' => null]);
            return response()->json(['message' => 'Verification code has expired. Please login again.'], 422);
        }

        if (!Hash::check($request->code, $user->mfa_code)) {
            return response()->json(['message' => 'Invalid verification code'], 422);
        }

        // Clear MFA code
        $user->update(['mfa_code' => null, 'mfa_code_expires_at' => null]);

        // Log in the user
        Auth::login($user);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'user' => $user->only(['id', 'name', 'email']),
            'message' => 'Logged in successfully',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Logged out successfully']);
    }

    public function user(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email,' . $request->user()->id,
        ]);

        $request->user()->update($request->only('name', 'email'));

        return response()->json([
            'user' => $request->user()->fresh(),
            'message' => 'Profile updated successfully',
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => 'required',
            'new_password' => ['required', 'confirmed', \Illuminate\Validation\Rules\Password::min(8)->mixedCase()->numbers()],
        ]);

        if (!Hash::check($request->current_password, $request->user()->password)) {
            return response()->json(['message' => 'Current password is incorrect'], 422);
        }

        $request->user()->update(['password' => Hash::make($request->new_password)]);

        return response()->json(['message' => 'Password changed successfully']);
    }
}
