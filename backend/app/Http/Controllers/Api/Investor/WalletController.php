<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Models\WithdrawalRequest;
use App\Services\MpesaB2CService;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class WalletController extends Controller
{
    /**
     * Get wallet balance and recent transactions.
     */
    public function index(Request $request): JsonResponse
    {
        $investor = $request->user();
        $wallet = $investor->getOrCreateWallet();

        $transactions = $wallet->transactions()
            ->orderBy('created_at', 'desc')
            ->paginate(20);

        return response()->json([
            'balance' => (float) $wallet->balance,
            'total_credited' => (float) $wallet->total_credited,
            'total_withdrawn' => (float) $wallet->total_withdrawn,
            'transactions' => $transactions,
        ]);
    }

    /**
     * Request a withdrawal via M-Pesa B2C.
     */
    public function withdraw(Request $request): JsonResponse
    {
        $investor = $request->user();

        $validated = $request->validate([
            'amount' => 'required|numeric|min:100',
            'phone_number' => 'required|string|regex:/^(\+?254|0)7\d{8}$/',
        ]);

        $amount = (float) $validated['amount'];
        $wallet = $investor->getOrCreateWallet();

        // Check sufficient balance
        if ((float) $wallet->balance < $amount) {
            return response()->json(['message' => 'Insufficient wallet balance. Available: KES ' . number_format($wallet->balance, 2)], 422);
        }

        // Check no pending/processing withdrawal
        $pending = WithdrawalRequest::where('investor_id', $investor->id)
            ->whereIn('status', ['pending', 'processing'])
            ->exists();

        if ($pending) {
            return response()->json(['message' => 'You have a pending withdrawal. Please wait for it to complete before requesting another.'], 422);
        }

        return DB::transaction(function () use ($investor, $amount, $validated) {
            // 1. Debit wallet immediately
            WalletService::debit(
                $investor,
                $amount,
                'withdrawal',
                null,
                "Withdrawal to {$validated['phone_number']}"
            );

            // 2. Create withdrawal request
            $withdrawal = WithdrawalRequest::create([
                'investor_id' => $investor->id,
                'amount' => $amount,
                'phone_number' => $validated['phone_number'],
                'status' => 'pending',
            ]);

            // 3. Call M-Pesa B2C
            try {
                $mpesa = new MpesaB2CService();
                $result = $mpesa->sendMoney(
                    $validated['phone_number'],
                    $amount,
                    'Wallet withdrawal - ' . $investor->investor_id
                );

                $withdrawal->update([
                    'status' => 'processing',
                    'mpesa_conversation_id' => $result['ConversationID'] ?? null,
                ]);

                // Update the wallet transaction reference
                $wallet = $investor->wallet;
                $wallet->transactions()
                    ->where('source', 'withdrawal')
                    ->latest()
                    ->first()
                    ?->update(['reference' => 'WD-' . $withdrawal->id]);

                return response()->json([
                    'message' => 'Withdrawal is being processed. You will receive KES ' . number_format($amount) . ' on your M-Pesa shortly.',
                    'withdrawal' => $withdrawal,
                ]);
            } catch (\Exception $e) {
                Log::error('B2C failed, reversing wallet debit', [
                    'investor' => $investor->id,
                    'amount' => $amount,
                    'error' => $e->getMessage(),
                ]);

                // Reverse the debit
                WalletService::reverseWithdrawal($investor, $amount, 'WD-' . $withdrawal->id);

                $withdrawal->update([
                    'status' => 'failed',
                    'failure_reason' => $e->getMessage(),
                    'processed_at' => now(),
                ]);

                return response()->json([
                    'message' => 'Withdrawal failed: ' . $e->getMessage() . '. Your balance has been restored.',
                ], 500);
            }
        });
    }

    /**
     * Get withdrawal history.
     */
    public function withdrawals(Request $request): JsonResponse
    {
        $withdrawals = WithdrawalRequest::where('investor_id', $request->user()->id)
            ->orderBy('created_at', 'desc')
            ->paginate(20);

        return response()->json($withdrawals);
    }
}
