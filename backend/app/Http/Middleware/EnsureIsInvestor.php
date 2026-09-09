<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureIsInvestor
{
    public function handle(Request $request, Closure $next): Response
    {
        $investor = $request->user('investor');
        if (!$investor || !($investor instanceof \App\Models\Investor)) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        // Allow pending investors to access portal (admin approval no longer required)
        if (!in_array($investor->status, ['active', 'pending'])) {
            \Illuminate\Support\Facades\Auth::guard('investor')->logout();
            return response()->json(['message' => 'Account is not active'], 403);
        }

        // Enforce password change (allow only change-password and logout)
        if (!$investor->password_changed && !$request->is('api/investor/change-password', 'api/investor/logout')) {
            return response()->json(['message' => 'Password change required', 'password_change_required' => true], 403);
        }

        return $next($request);
    }
}
