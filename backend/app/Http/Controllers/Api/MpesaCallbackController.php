<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WithdrawalRequest;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class MpesaCallbackController extends Controller
{
    /**
     * Handle B2C result callback from Safaricom.
     */
    public function b2cResult(Request $request): JsonResponse
    {
        $data = $request->all();
        Log::info('M-Pesa B2C result callback', $data);

        $result = $data['Result'] ?? [];
        $conversationId = $result['ConversationID'] ?? null;
        $resultCode = $result['ResultCode'] ?? -1;

        if (!$conversationId) {
            return response()->json(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);
        }

        $withdrawal = WithdrawalRequest::where('mpesa_conversation_id', $conversationId)->first();

        if (!$withdrawal) {
            Log::warning('B2C callback: no matching withdrawal', ['conversation_id' => $conversationId]);
            return response()->json(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);
        }

        if ((int) $resultCode === 0) {
            // Success — extract receipt number
            $receipt = null;
            $params = $result['ResultParameters']['ResultParameter'] ?? [];
            foreach ($params as $param) {
                if ($param['Key'] === 'TransactionReceipt') {
                    $receipt = $param['Value'];
                    break;
                }
            }

            $withdrawal->update([
                'status' => 'completed',
                'mpesa_receipt' => $receipt,
                'processed_at' => now(),
            ]);

            Log::info('B2C withdrawal completed', [
                'withdrawal_id' => $withdrawal->id,
                'receipt' => $receipt,
            ]);
        } else {
            // Failed — reverse the wallet debit
            $withdrawal->update([
                'status' => 'failed',
                'failure_reason' => $result['ResultDesc'] ?? 'Unknown error',
                'processed_at' => now(),
            ]);

            $investor = $withdrawal->investor;
            WalletService::reverseWithdrawal($investor, (float) $withdrawal->amount, 'WD-' . $withdrawal->id);

            Log::warning('B2C withdrawal failed, reversed', [
                'withdrawal_id' => $withdrawal->id,
                'reason' => $result['ResultDesc'] ?? 'Unknown',
            ]);
        }

        return response()->json(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);
    }

    /**
     * Handle B2C timeout callback from Safaricom.
     */
    public function b2cTimeout(Request $request): JsonResponse
    {
        $data = $request->all();
        Log::warning('M-Pesa B2C timeout callback', $data);

        $conversationId = $data['Result']['ConversationID'] ?? null;

        if ($conversationId) {
            $withdrawal = WithdrawalRequest::where('mpesa_conversation_id', $conversationId)->first();

            if ($withdrawal && $withdrawal->status === 'processing') {
                $withdrawal->update([
                    'status' => 'failed',
                    'failure_reason' => 'Request timed out',
                    'processed_at' => now(),
                ]);

                $investor = $withdrawal->investor;
                WalletService::reverseWithdrawal($investor, (float) $withdrawal->amount, 'WD-' . $withdrawal->id);
            }
        }

        return response()->json(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);
    }
}
