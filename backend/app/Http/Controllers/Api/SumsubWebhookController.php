<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Investor;
use App\Services\SumsubService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class SumsubWebhookController extends Controller
{
    public function handle(Request $request): JsonResponse
    {
        $payload = $request->getContent();
        $signature = $request->header('X-Payload-Digest', '');

        $service = new SumsubService();

        // Verify webhook signature if secret is configured
        if (config('sumsub.webhook_secret') && !$service->verifyWebhookSignature($payload, $signature)) {
            Log::warning('Sumsub webhook: invalid signature');
            return response()->json(['error' => 'Invalid signature'], 401);
        }

        $data = $request->all();
        $type = $data['type'] ?? '';
        $externalUserId = $data['externalUserId'] ?? '';
        $reviewResult = $data['reviewResult'] ?? [];
        $reviewAnswer = $reviewResult['reviewAnswer'] ?? '';

        Log::info("Sumsub webhook: type={$type}, userId={$externalUserId}, answer={$reviewAnswer}");

        if ($type === 'applicantReviewed' && $externalUserId) {
            $investor = Investor::where('email', $externalUserId)->first();

            if ($investor) {
                $verified = $reviewAnswer === 'GREEN';
                $investor->update(['id_verified' => $verified]);

                Log::info("Sumsub: Investor {$investor->id} KYC " . ($verified ? 'approved' : 'rejected'));
            }
        }

        return response()->json(['ok' => true]);
    }
}
