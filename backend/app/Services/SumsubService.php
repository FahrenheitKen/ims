<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

class SumsubService
{
    private string $appToken;
    private string $secretKey;
    private string $baseUrl;

    public function __construct()
    {
        $this->appToken = config('sumsub.app_token') ?? '';
        $this->secretKey = config('sumsub.secret_key') ?? '';
        $this->baseUrl = config('sumsub.base_url', 'https://api.sumsub.com');
        // Allow missing config — kyc is optional; throw friendly error only when called
    }

    private function createSignature(string $ts, string $method, string $url, string $body = ''): string
    {
        return hash_hmac('sha256', $ts . strtoupper($method) . $url . $body, $this->secretKey);
    }

    /**
     * Generate a Sumsub access token for the Web SDK.
     */
    public function getAccessToken(string $externalUserId, ?string $levelName = null): string
    {
        if (empty($this->appToken) || empty($this->secretKey)) {
            throw new \Exception('Sumsub not configured — set SUMSUB_APP_TOKEN and SUMSUB_SECRET_KEY or skip KYC.');
        }
        $levelName = $levelName ?? config('sumsub.level_name');
        $url = '/resources/accessTokens?userId=' . urlencode($externalUserId)
              . '&levelName=' . urlencode($levelName);

        $ts = (string) time();
        $sig = $this->createSignature($ts, 'POST', $url);

        $response = Http::withHeaders([
            'X-App-Token' => $this->appToken,
            'X-App-Access-Sig' => $sig,
            'X-App-Access-Ts' => $ts,
        ])->post($this->baseUrl . $url);

        if ($response->failed()) {
            throw new \Exception('Failed to get Sumsub access token: ' . $response->body());
        }

        return $response->json('token');
    }

    /**
     * Get applicant verification status.
     */
    public function getApplicantStatus(string $applicantId): array
    {
        if (empty($this->appToken) || empty($this->secretKey)) {
            return [];
        }
        $url = '/resources/applicants/' . $applicantId . '/requiredIdDocsStatus';
        $ts = (string) time();
        $sig = $this->createSignature($ts, 'GET', $url);

        $response = Http::withHeaders([
            'X-App-Token' => $this->appToken,
            'X-App-Access-Sig' => $sig,
            'X-App-Access-Ts' => $ts,
        ])->get($this->baseUrl . $url);

        return $response->json() ?? [];
    }

    /**
     * Verify webhook signature.
     */
    public function verifyWebhookSignature(string $payload, string $signature): bool
    {
        $webhookSecret = config('sumsub.webhook_secret');
        if (!$webhookSecret) {
            return false;
        }

        $computed = hash_hmac('sha256', $payload, $webhookSecret);
        return hash_equals($computed, $signature);
    }
}
