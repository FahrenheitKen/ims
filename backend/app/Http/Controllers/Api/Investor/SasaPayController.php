<?php

namespace App\Http\Controllers\Api\Investor;

use App\Http\Controllers\Controller;
use App\Services\SasaPayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class SasaPayController extends Controller
{
    /**
     * Initiate C2B deposit — investor deposits to wallet.
     * The amount will be credited via SasaPay C2B callback after user confirms on phone.
     */
    public function deposit(Request $request, SasaPayService $sasaPay): JsonResponse
    {
        $investor = $request->user();

        $validated = $request->validate([
            'amount' => 'required|numeric|min:100|max:1000000',
            'phone_number' => ['required', 'string', 'regex:/^(\+?254|0)7\d{8}$/'],
        ]);

        $amount = (float) $validated['amount'];
        $phone = $validated['phone_number'];
        $reference = 'DEP-' . $investor->id . '-' . time() . '-' . uniqid();

        try {
            $result = $sasaPay->c2bPayment(
                $phone,
                $amount,
                $reference,
                'Wallet deposit - ' . $investor->investor_id
            );

            Log::info('SasaPay C2B deposit initiated', [
                'investor' => $investor->id,
                'amount' => $amount,
                'reference' => $reference,
                'result' => $result,
            ]);

            return response()->json([
                'message' => 'Deposit request sent to your phone. Please check your SasaPay app or STK push to confirm. Your wallet will be credited after confirmation.',
                'reference' => $reference,
                'transaction' => $result,
            ]);
        } catch (\Exception $e) {
            Log::error('SasaPay C2B deposit failed', [
                'investor' => $investor->id,
                'amount' => $amount,
                'error' => $e->getMessage(),
            ]);

            // Sandbox fallback: if SasaPay is down and env is sandbox, simulate deposit for testing
            if (config('sasapay.environment') === 'sandbox') {
                try {
                    \App\Services\WalletService::credit($investor, $amount, 'sasapay_c2b', $reference, 'SasaPay C2B deposit (sandbox simulated)');
                    Log::info('SasaPay C2B sandbox simulated credit', ['investor' => $investor->id, 'amount' => $amount]);
                    return response()->json([
                        'message' => 'Deposit successful (sandbox simulated). Your wallet has been credited.',
                        'reference' => $reference,
                        'simulated' => true,
                    ]);
                } catch (\Exception $ex) {
                    Log::error('Sandbox simulated credit failed', ['error' => $ex->getMessage()]);
                }
            }

            return response()->json([
                'message' => 'Deposit failed: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Check SasaPay merchant balance (for wallet management).
     */
    public function balance(Request $request, SasaPayService $sasaPay): JsonResponse
    {
        try {
            $balance = $sasaPay->getMerchantBalance();
            return response()->json(['balance' => $balance]);
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }

    /**
     * Check transaction status.
     */
    public function status(Request $request, SasaPayService $sasaPay): JsonResponse
    {
        $request->validate(['transaction_id' => 'required|string']);
        try {
            $status = $sasaPay->checkTransactionStatus($request->transaction_id);
            return response()->json($status);
        } catch (\Exception $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }
}
