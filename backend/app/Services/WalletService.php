<?php

namespace App\Services;

use App\Models\Investor;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;

class WalletService
{
    /**
     * Credit an investor's wallet (e.g. from a payout).
     */
    public static function credit(Investor $investor, float $amount, string $source, ?string $reference = null, ?string $description = null): WalletTransaction
    {
        return DB::transaction(function () use ($investor, $amount, $source, $reference, $description) {
            $wallet = Wallet::lockForUpdate()->firstOrCreate(
                ['investor_id' => $investor->id],
                ['balance' => 0, 'total_credited' => 0, 'total_withdrawn' => 0]
            );

            $wallet->balance = (float) $wallet->balance + $amount;
            $wallet->total_credited = (float) $wallet->total_credited + $amount;
            $wallet->save();

            return WalletTransaction::create([
                'wallet_id' => $wallet->id,
                'type' => 'credit',
                'amount' => $amount,
                'balance_after' => $wallet->balance,
                'source' => $source,
                'reference' => $reference,
                'description' => $description,
            ]);
        });
    }

    /**
     * Debit an investor's wallet (e.g. for a withdrawal).
     * Returns the transaction on success, throws on insufficient balance.
     */
    public static function debit(Investor $investor, float $amount, string $source, ?string $reference = null, ?string $description = null): WalletTransaction
    {
        return DB::transaction(function () use ($investor, $amount, $source, $reference, $description) {
            $wallet = Wallet::where('investor_id', $investor->id)->lockForUpdate()->first();

            if (!$wallet || (float) $wallet->balance < $amount) {
                throw new \InvalidArgumentException('Insufficient wallet balance');
            }

            $wallet->balance = (float) $wallet->balance - $amount;
            $wallet->total_withdrawn = (float) $wallet->total_withdrawn + $amount;
            $wallet->save();

            return WalletTransaction::create([
                'wallet_id' => $wallet->id,
                'type' => 'debit',
                'amount' => $amount,
                'balance_after' => $wallet->balance,
                'source' => $source,
                'reference' => $reference,
                'description' => $description,
            ]);
        });
    }

    /**
     * Reverse a failed withdrawal — re-credit the wallet.
     */
    public static function reverseWithdrawal(Investor $investor, float $amount, string $reference): WalletTransaction
    {
        return DB::transaction(function () use ($investor, $amount, $reference) {
            $wallet = Wallet::where('investor_id', $investor->id)->lockForUpdate()->firstOrFail();

            $wallet->balance = (float) $wallet->balance + $amount;
            $wallet->total_withdrawn = max(0, (float) $wallet->total_withdrawn - $amount);
            $wallet->save();

            return WalletTransaction::create([
                'wallet_id' => $wallet->id,
                'type' => 'credit',
                'amount' => $amount,
                'balance_after' => $wallet->balance,
                'source' => 'withdrawal_reversal',
                'reference' => $reference,
                'description' => 'Withdrawal reversed — M-Pesa transfer failed',
            ]);
        });
    }
}
