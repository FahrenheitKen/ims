<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SmsService
{
    protected string $apiKey;
    protected string $partnerId;
    protected string $senderId;
    protected string $baseUrl;

    public function __construct()
    {
        $this->apiKey = config('services.textsms.api_key');
        $this->partnerId = config('services.textsms.partner_id');
        $this->senderId = config('services.textsms.sender_id', 'TextSMS');
        $this->baseUrl = config('services.textsms.base_url', 'https://sms.textsms.co.ke/api/services');
    }

    /**
     * Send OTP SMS to phone number.
     */
    public function sendOtp(string $phone, string $code): bool
    {
        $message = "Your verification code is: {$code}. Valid for 10 minutes. Do not share this code.";

        return $this->sendSms($phone, $message);
    }

    /**
     * Send a generic SMS.
     */
    public function sendSms(string $phone, string $message): bool
    {
        $formattedPhone = $this->formatPhoneNumber($phone);

        $payload = [
            'apikey' => $this->apiKey,
            'partnerID' => $this->partnerId,
            'message' => $message,
            'shortcode' => $this->senderId,
            'mobile' => $formattedPhone,
        ];

        try {
            $response = Http::timeout(30)->post("{$this->baseUrl}/sendsms/", $payload);

            if ($response->successful()) {
                $data = $response->json();

                $resp = $data['responses'][0] ?? null;
                $code = $resp['response-code'] ?? $resp['respose-code'] ?? null;
                // API sometimes returns int, sometimes string; handle both
                if ((int)$code === 200) {
                    Log::info("SMS sent successfully to {$formattedPhone}", [
                        'message_id' => $resp['messageid'] ?? $resp['messageid'] ?? null,
                        'network_id' => $resp['networkid'] ?? null,
                    ]);
                    return true;
                }

                Log::warning("SMS API returned non-success response", [
                    'phone' => $formattedPhone,
                    'response' => $data,
                ]);
            } else {
                Log::error("SMS API request failed", [
                    'phone' => $formattedPhone,
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
            }
        } catch (\Exception $e) {
            Log::error("SMS sending exception", [
                'phone' => $formattedPhone,
                'error' => $e->getMessage(),
            ]);
        }

        return false;
    }

    /**
     * Format phone number to 254XXXXXXXXX format.
     */
    protected function formatPhoneNumber(string $phone): string
    {
        $phone = preg_replace('/\D/', '', $phone);

        if (str_starts_with($phone, '0')) {
            return '254' . substr($phone, 1);
        }

        if (str_starts_with($phone, '254')) {
            return $phone;
        }

        if (str_starts_with($phone, '7') || str_starts_with($phone, '1')) {
            return '254' . $phone;
        }

        return '254' . $phone;
    }

    /**
     * Get account balance.
     */
    public function getBalance(): ?float
    {
        try {
            $response = Http::timeout(30)->post("{$this->baseUrl}/getbalance/", [
                'apikey' => $this->apiKey,
                'partnerID' => $this->partnerId,
            ]);

            if ($response->successful()) {
                $data = $response->json();
                return isset($data['balance']) ? (float) $data['balance'] : null;
            }
        } catch (\Exception $e) {
            Log::error("Failed to get SMS balance", ['error' => $e->getMessage()]);
        }

        return null;
    }

    /**
     * Get delivery report for a message.
     */
    public function getDeliveryReport(string $messageId): ?array
    {
        try {
            $response = Http::timeout(30)->post("{$this->baseUrl}/getdlr/", [
                'apikey' => $this->apiKey,
                'partnerID' => $this->partnerId,
                'messageID' => $messageId,
            ]);

            if ($response->successful()) {
                return $response->json();
            }
        } catch (\Exception $e) {
            Log::error("Failed to get delivery report", ['error' => $e->getMessage()]);
        }

        return null;
    }
}
