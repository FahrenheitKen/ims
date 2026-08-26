<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Models\Wallet;
use App\Models\WithdrawalRequest;
use App\Services\ActivityService;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WalletController extends Controller
{
    /**
     * List all investor wallets with balances.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Wallet::with('investor:id,investor_id,first_name,second_name,last_name,phone,status')
            ->orderBy('balance', 'desc');

        if ($request->input('search')) {
            $search = $request->input('search');
            $query->whereHas('investor', function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                  ->orWhere('second_name', 'like', "%{$search}%")
                  ->orWhere('investor_id', 'like', "%{$search}%");
            });
        }

        return response()->json($query->paginate(20));
    }

    /**
     * Show a specific investor's wallet with transactions.
     */
    public function show(Investor $investor): JsonResponse
    {
        $wallet = $investor->getOrCreateWallet();
        $transactions = $wallet->transactions()->orderBy('created_at', 'desc')->paginate(30);
        $withdrawals = $investor->withdrawalRequests()->orderBy('created_at', 'desc')->limit(10)->get();

        return response()->json([
            'wallet' => $wallet,
            'transactions' => $transactions,
            'withdrawals' => $withdrawals,
        ]);
    }

    /**
     * Manually credit an investor's wallet (admin adjustment).
     */
    public function manualCredit(Request $request, Investor $investor): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:1',
            'description' => 'required|string|max:255',
        ]);

        WalletService::credit(
            $investor,
            (float) $validated['amount'],
            'admin_adjustment',
            null,
            $validated['description']
        );

        ActivityService::log(
            $request->user()->id,
            $investor->id,
            'wallet_credit',
            "Admin credited KES {$validated['amount']} to wallet: {$validated['description']}"
        );

        return response()->json(['message' => 'Wallet credited successfully']);
    }

    /**
     * List all withdrawal requests across all investors.
     */
    public function withdrawalRequests(Request $request): JsonResponse
    {
        $query = WithdrawalRequest::with('investor:id,investor_id,first_name,second_name,phone')
            ->orderBy('created_at', 'desc');

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        return response()->json($query->paginate(20));
    }
}
