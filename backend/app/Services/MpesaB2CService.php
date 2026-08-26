<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MpesaB2CService
{
    private string $consumerKey;
    private string $consumerSecret;
    private string $shortcode;
    private string $initiatorName;
    private string $securityCredential;
    private string $resultUrl;
    private string $timeoutUrl;
    private string $baseUrl;

    public function __construct()
    {
        $env = config('mpesa.environment', 'sandbox');
        $this->baseUrl = $env === 'production'
            ? 'https://api.safaricom.co.ke'
            : 'https://sandbox.safaricom.co.ke';

        $this->consumerKey = config('mpesa.consumer_key', '');
        $this->consumerSecret = config('mpesa.consumer_secret', '');
        $this->shortcode = config('mpesa.b2c_shortcode', '');
        $this->initiatorName = config('mpesa.initiator_name', '');
        $this->securityCredential = config('mpesa.security_credential', '');
        $this->resultUrl = config('mpesa.b2c_result_url', '');
        $this->timeoutUrl = config('mpesa.b2c_timeout_url', '');
    }

    /**
     * Get OAuth access token from Safaricom.
     */
    private function getAccessToken(): string
    {
        $response = Http::withBasicAuth($this->consumerKey, $this->consumerSecret)
            ->get("{$this->baseUrl}/oauth/v1/generate?grant_type=client_credentials");

        if (!$response->ok()) {
            Log::error('M-Pesa OAuth failed', ['response' => $response->body()]);
            throw new \RuntimeException('Failed to get M-Pesa access token');
        }

        return $response->json('access_token');
    }

    /**
     * Send B2C payment to a phone number.
     *
     * @return array{ConversationID: string, OriginatorConversationID: string, ResponseDescription: string}
     */
    public function sendMoney(string $phone, float $amount, string $remarks = 'Wallet withdrawal', string $occasion = ''): array
    {
        $token = $this->getAccessToken();

        // Ensure phone is in 2547XXXXXXXX format
        $phone = $this->formatPhone($phone);

        $payload = [
            'OriginatorConversationID' => 'WD-' . uniqid() . '-' . time(),
            'InitiatorName' => $this->initiatorName,
            'SecurityCredential' => $this->securityCredential,
            'CommandID' => 'BusinessPayment',
            'Amount' => (int) $amount,
            'PartyA' => $this->shortcode,
            'PartyB' => $phone,
            'Remarks' => $remarks,
            'Occasion' => $occasion,
            'QueueTimeOutURL' => $this->timeoutUrl,
            'ResultURL' => $this->resultUrl,
        ];

        Log::info('M-Pesa B2C request', ['phone' => $phone, 'amount' => $amount]);

        $response = Http::withToken($token)
            ->post("{$this->baseUrl}/mpesa/b2c/v3/paymentrequest", $payload);

        $data = $response->json();

        if (!$response->ok() || ($data['ResponseCode'] ?? '') !== '0') {
            Log::error('M-Pesa B2C failed', ['response' => $data]);
            throw new \RuntimeException($data['ResponseDescription'] ?? $data['errorMessage'] ?? 'B2C request failed');
        }

        Log::info('M-Pesa B2C accepted', ['conversation_id' => $data['ConversationID'] ?? null]);

        return $data;
    }

    /**
     * Normalize phone number to 2547XXXXXXXX format.
     */
    private function formatPhone(string $phone): string
    {
        $phone = preg_replace('/[^0-9]/', '', $phone);

        if (str_starts_with($phone, '0')) {
            $phone = '254' . substr($phone, 1);
        } elseif (str_starts_with($phone, '+')) {
            $phone = ltrim($phone, '+');
        }

        if (!str_starts_with($phone, '254')) {
            $phone = '254' . $phone;
        }

        return $phone;
    }
}
