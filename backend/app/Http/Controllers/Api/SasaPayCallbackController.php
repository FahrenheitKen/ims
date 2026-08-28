<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Models\WithdrawalRequest;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class SasaPayCallbackController extends Controller
{
    /**
     * Normalize phone to 254 format.
     */
    private function normalizePhone(string $phone): string
    {
        $phone = preg_replace('/\D/', '', $phone);
        if (str_starts_with($phone, '0')) return '254' . substr($phone, 1);
        if (str_starts_with($phone, '254')) return $phone;
        if (str_starts_with($phone, '7') || str_starts_with($phone, '1')) return '254' . $phone;
        return '254' . $phone;
    }

    /**
     * Handle SasaPay C2B callback — investor deposit.
     * Expected payload: {event_type, transaction_id, merchant_code, phone_number, amount, reference, status, message}
     */
    public function c2bCallback(Request $request): JsonResponse
    {
        $data = $request->all();
        Log::info('SasaPay C2B callback', $data);

        $transactionId = $data['transaction_id'] ?? $data['TransactionID'] ?? null;
        $phone = $data['phone_number'] ?? $data['PhoneNumber'] ?? $data['customer_mobile'] ?? null;
        $amount = $data['amount'] ?? $data['Amount'] ?? 0;
        $reference = $data['reference'] ?? $data['Reference'] ?? $data['transaction_ref'] ?? null;
        $status = strtolower($data['status'] ?? $data['Status'] ?? '');

        // Accept only success statuses
        if (!in_array($status, ['success', 'completed', 'successful'])) {
            // SasaPay may send pending — ignore unless failed
            if (in_array($status, ['failed', 'failure', 'declined'])) {
                Log::warning('SasaPay C2B failed', $data);
            }
            return response()->json(['status' => 'accepted']);
        }

        if (!$phone || !$amount) {
            Log::warning('SasaPay C2B callback missing phone/amount', $data);
            return response()->json(['status' => 'accepted']);
        }

        $normalized = $this->normalizePhone($phone);

        // Find investor by phone (normalize check)
        $investor = Investor::where(function ($q) use ($phone, $normalized) {
            $q->where('phone', $phone)
              ->orWhere('phone', $normalized)
              ->orWhere('phone', '0' . substr($normalized, 3))
              ->orWhere('phone', '+' . $normalized);
        })->first();

        if (!$investor) {
            // Fallback: check all investors with PHP normalization
            $investor = Investor::whereNotNull('phone')->get()->first(function ($inv) use ($normalized) {
                return $this->normalizePhone($inv->phone) === $normalized;
            });
        }

        if (!$investor) {
            Log::warning('SasaPay C2B: no investor found for phone', ['phone' => $phone, 'normalized' => $normalized]);
            return response()->json(['status' => 'accepted']);
        }

        $amountFloat = (float) $amount;

        // Idempotency: check if already credited for this transaction
        $existing = $investor->wallet?->transactions()->where('reference', $transactionId)->exists();
        if ($existing) {
            Log::info('SasaPay C2B duplicate callback ignored', ['transaction_id' => $transactionId]);
            return response()->json(['status' => 'accepted']);
        }

        // Credit wallet — this is the deposit account (C2B)
        try {
            WalletService::credit(
                $investor,
                $amountFloat,
                'sasapay_c2b',
                $transactionId ?: $reference,
                'SasaPay C2B deposit' . ($reference ? " — $reference" : '')
            );

            // Also create a payment record for audit (optional)
            if (class_exists(\App\Models\Payment::class)) {
                try {
                    \App\Models\Payment::create([
                        'investor_id' => $investor->id,
                        'amount' => $amountFloat,
                        'method' => 'sasapay_c2b',
                        'reference' => $transactionId ?: $reference,
                        'status' => 'completed',
                    ]);
                } catch (\Exception $e) {
                    Log::warning('SasaPay C2B payment record failed', ['error' => $e->getMessage()]);
                }
            }

            Log::info('SasaPay C2B credited', ['investor' => $investor->id, 'amount' => $amountFloat, 'phone' => $phone]);
        } catch (\Exception $e) {
            Log::error('SasaPay C2B credit failed', ['investor' => $investor->id, 'error' => $e->getMessage()]);
        }

        return response()->json(['status' => 'accepted']);
    }

    /**
     * Handle SasaPay B2C callback — withdrawal result.
     */
    public function b2cCallback(Request $request): JsonResponse
    {
        $data = $request->all();
        Log::info('SasaPay B2C callback', $data);

        $transactionId = $data['transaction_id'] ?? $data['TransactionID'] ?? null;
        $reference = $data['reference'] ?? $data['Reference'] ?? null;
        $status = strtolower($data['status'] ?? $data['Status'] ?? '');
        $receipt = $data['receipt'] ?? $data['transaction_id'] ?? $transactionId;

        // Find withdrawal by reference or transaction_id
        // SasaPay B2C reference is our WD-xxx or the generated reference we sent
        $withdrawal = null;
        if ($reference) {
            // Try to extract withdrawal ID from reference like WD-123 or DEP-xxx
            if (preg_match('/WD-(\d+)/', $reference, $m)) {
                $withdrawal = WithdrawalRequest::find($m[1]);
            }
            if (!$withdrawal) {
                $withdrawal = WithdrawalRequest::where('sasapay_transaction_id', $reference)
                    ->orWhere('sasapay_transaction_id', $transactionId)
                    ->orWhere('mpesa_conversation_id', $transactionId)
                    ->orWhere('mpesa_conversation_id', $reference)
                    ->first();
            }
        }
        if (!$withdrawal && $transactionId) {
            $withdrawal = WithdrawalRequest::where('sasapay_transaction_id', $transactionId)
                ->orWhere('mpesa_conversation_id', $transactionId)
                ->first();
        }

        if (!$withdrawal) {
            Log::warning('SasaPay B2C callback: no matching withdrawal', ['transaction_id' => $transactionId, 'reference' => $reference]);
            return response()->json(['status' => 'accepted']);
        }

        if (in_array($status, ['success', 'completed', 'successful'])) {
            $withdrawal->update([
                'status' => 'completed',
                'mpesa_receipt' => $receipt,
                'sasapay_status' => $status,
                'processed_at' => now(),
            ]);
            Log::info('SasaPay B2C withdrawal completed', ['withdrawal_id' => $withdrawal->id, 'receipt' => $receipt]);
        } elseif (in_array($status, ['failed', 'failure', 'declined', 'error'])) {
            $withdrawal->update([
                'status' => 'failed',
                'failure_reason' => $data['message'] ?? $data['Message'] ?? 'Unknown error',
                'sasapay_status' => $status,
                'processed_at' => now(),
            ]);
            // Reverse wallet debit
            $investor = $withdrawal->investor;
            if ($investor) {
                WalletService::reverseWithdrawal($investor, (float) $withdrawal->amount, 'WD-' . $withdrawal->id);
                Log::warning('SasaPay B2C withdrawal failed, reversed', ['withdrawal_id' => $withdrawal->id]);
            }
        } else {
            // Pending/processing — leave as processing
            Log::info('SasaPay B2C pending', ['withdrawal_id' => $withdrawal->id, 'status' => $status]);
        }

        return response()->json(['status' => 'accepted']);
    }

    /**
     * Generic callback (for unified webhook).
     */
    public function genericCallback(Request $request): JsonResponse
    {
        $data = $request->all();
        Log::info('SasaPay generic callback', $data);
        $eventType = strtolower($data['event_type'] ?? '');
        if (str_contains($eventType, 'c2b') || str_contains($eventType, 'deposit')) {
            return $this->c2bCallback($request);
        }
        if (str_contains($eventType, 'b2c') || str_contains($eventType, 'withdraw')) {
            return $this->b2cCallback($request);
        }
        // Fallback: try to detect by fields
        if (isset($data['phone_number']) && isset($data['amount'])) {
            // Assume C2B if no withdrawal reference
            return $this->c2bCallback($request);
        }
        return response()->json(['status' => 'accepted']);
    }
}
