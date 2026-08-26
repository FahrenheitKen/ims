<?php

namespace App\Console\Commands;

use App\Models\PayoutSchedule;
use App\Services\WalletService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class CreditDuePayouts extends Command
{
    protected $signature = 'wallet:credit-due-payouts';
    protected $description = 'Automatically credit investor wallets for payouts due today';

    public function handle(): void
    {
        $today = now()->toDateString();

        // Find all pending schedules due today that haven't been paid
        $schedules = PayoutSchedule::with('investor', 'contract')
            ->where('due_date', $today)
            ->where('status', 'pending')
            ->get();

        $credited = 0;

        foreach ($schedules as $schedule) {
            $investor = $schedule->investor;
            if (!$investor || $investor->status !== 'active') {
                continue;
            }

            $amount = (float) $schedule->expected_amount;
            if ($amount <= 0) continue;

            try {
                $contractLabel = $schedule->contract
                    ? " (Contract: {$schedule->contract->contract_id})"
                    : '';

                WalletService::credit(
                    $investor,
                    $amount,
                    'payout',
                    'PS-' . $schedule->id,
                    'Monthly payout - ' . $schedule->due_date->format('F Y') . $contractLabel
                );

                // Mark schedule as paid
                $schedule->update([
                    'status' => 'paid',
                    'paid_amount' => $amount,
                ]);

                $credited++;
                $this->info("Credited KES {$amount} to {$investor->investor_id} (Schedule #{$schedule->id})");
            } catch (\Exception $e) {
                Log::error('Failed to credit wallet for schedule', [
                    'schedule_id' => $schedule->id,
                    'investor_id' => $investor->id,
                    'error' => $e->getMessage(),
                ]);
                $this->error("Failed for schedule #{$schedule->id}: {$e->getMessage()}");
            }
        }

        $this->info("Credited {$credited} payout(s) to investor wallets.");
        Log::info("wallet:credit-due-payouts completed", ['credited' => $credited]);
    }
}
