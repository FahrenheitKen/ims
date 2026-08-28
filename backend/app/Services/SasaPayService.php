<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SasaPayService
{
    private string $clientId;
    private string $clientSecret;
    private string $baseUrl;
    private string $c2bMerchantCode;
    private string $b2cMerchantCode;
    private string $c2bCallbackUrl;
    private string $b2cCallbackUrl;

    public function __construct()
    {
        $this->clientId = config('sasapay.client_id', '');
        $this->clientSecret = config('sasapay.client_secret', '');
        $this->baseUrl = rtrim(config('sasapay.base_url', 'https://sandbox.sasapay.app/api/v1'), '/');
        $this->c2bMerchantCode = config('sasapay.c2b_merchant_code') ?: config('sasapay.merchant_code', '');
        $this->b2cMerchantCode = config('sasapay.b2c_merchant_code') ?: config('sasapay.merchant_code', '');
        $this->c2bCallbackUrl = config('sasapay.c2b_callback_url', config('sasapay.callback_url', ''));
        $this->b2cCallbackUrl = config('sasapay.b2c_callback_url', config('sasapay.callback_url', ''));
    }

    /**
     * Get OAuth access token (cached) — SasaPay uses GET with Basic Auth.
     */
    public function getAccessToken(bool $forceRefresh = false): string
    {
        $cacheKey = 'sasapay_access_token_' . md5($this->clientId);

        if (!$forceRefresh && Cache::has($cacheKey)) {
            return Cache::get($cacheKey);
        }

        $url = $this->baseUrl . '/auth/token/?grant_type=client_credentials';

        $response = Http::withBasicAuth($this->clientId, $this->clientSecret)
            ->timeout(30)
            ->get($url);

        if (!$response->successful()) {
            Log::error('SasaPay auth failed', ['status' => $response->status(), 'body' => $response->body()]);
            throw new \RuntimeException('Failed to get SasaPay access token: ' . $response->body());
        }

        $data = $response->json();
        $token = $data['access_token'] ?? $data['accessToken'] ?? null;
        $expiresIn = (int) ($data['expires_in'] ?? $data['expiresIn'] ?? 3600);

        if (!$token) {
            throw new \RuntimeException('SasaPay auth returned no token: ' . $response->body());
        }

        // Cache with 60s skew
        Cache::put($cacheKey, $token, max(60, $expiresIn - 60));

        return $token;
    }

    /**
     * Normalize phone to 254XXXXXXXXX.
     */
    public function formatPhone(string $phone): string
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
     * C2B: Customer to Business — investor deposits to wallet.
     * Returns transaction response.
     */
    public function c2bPayment(string $phone, float $amount, ?string $reference = null, ?string $description = null, ?string $callbackUrl = null): array
    {
        $token = $this->getAccessToken();
        $phone = $this->formatPhone($phone);
        $reference = $reference ?: 'DEP-' . uniqid() . '-' . time();
        $description = $description ?: 'Wallet deposit';

        if (empty($this->c2bMerchantCode)) {
            throw new \RuntimeException('SasaPay C2B merchant code not configured');
        }

        $payload = [
            'merchant_code' => $this->c2bMerchantCode,
            'phone_number' => $phone,
            'amount' => (string) $amount,
            'reference' => $reference,
            'description' => $description,
        ];
        if ($callbackUrl ?: $this->c2bCallbackUrl) {
            $payload['callback_url'] = $callbackUrl ?: $this->c2bCallbackUrl;
        }

        Log::info('SasaPay C2B request', ['phone' => $phone, 'amount' => $amount, 'reference' => $reference]);

        $response = Http::withToken($token)->timeout(30)->post($this->baseUrl . '/c2b/payment', $payload);

        $data = $response->json();

        if (!$response->successful()) {
            Log::error('SasaPay C2B failed', ['payload' => $payload, 'response' => $data, 'status' => $response->status(), 'body' => $response->body()]);
            $msg = $data['message'] ?? $data['detail'] ?? $data['error'] ?? 'C2B request failed';
            throw new \RuntimeException($msg . ' (HTTP ' . $response->status() . ')');
        }

        Log::info('SasaPay C2B accepted', ['reference' => $reference, 'response' => $data]);

        return $data;
    }

    /**
     * B2C: Business to Customer — investor withdraws from wallet.
     * Enforces wallet balance already checked by caller; here we just call SasaPay.
     */
    public function b2cPayment(string $phone, float $amount, ?string $reference = null, ?string $description = null, ?string $callbackUrl = null): array
    {
        $token = $this->getAccessToken();
        $phone = $this->formatPhone($phone);
        $reference = $reference ?: 'WD-' . uniqid() . '-' . time();
        $description = $description ?: 'Wallet withdrawal';

        if (empty($this->b2cMerchantCode)) {
            throw new \RuntimeException('SasaPay B2C merchant code not configured');
        }

        $payload = [
            'merchant_code' => $this->b2cMerchantCode,
            'phone_number' => $phone,
            'amount' => (string) $amount,
            'reference' => $reference,
            'description' => $description,
        ];
        if ($callbackUrl ?: $this->b2cCallbackUrl) {
            $payload['callback_url'] = $callbackUrl ?: $this->b2cCallbackUrl;
        }

        Log::info('SasaPay B2C request', ['phone' => $phone, 'amount' => $amount, 'reference' => $reference]);

        $response = Http::withToken($token)->timeout(30)->post($this->baseUrl . '/b2c/payment', $payload);

        $data = $response->json();

        if (!$response->successful()) {
            Log::error('SasaPay B2C failed', ['payload' => $payload, 'response' => $data, 'status' => $response->status(), 'body' => $response->body()]);
            $msg = $data['message'] ?? $data['detail'] ?? $data['error'] ?? 'B2C request failed';
            throw new \RuntimeException($msg . ' (HTTP ' . $response->status() . ')');
        }

        Log::info('SasaPay B2C accepted', ['reference' => $reference, 'response' => $data]);

        return $data;
    }

    /**
     * Check transaction status.
     */
    public function checkTransactionStatus(string $transactionId): array
    {
        $token = $this->getAccessToken();
        $response = Http::withToken($token)->timeout(30)->post($this->baseUrl . '/transaction/status', [
            'transaction_id' => $transactionId,
        ]);
        return $response->json() ?? [];
    }

    /**
     * Verify transaction.
     */
    public function verifyTransaction(string $transactionId): array
    {
        $token = $this->getAccessToken();
        $response = Http::withToken($token)->timeout(30)->post($this->baseUrl . '/transaction/verify', [
            'transaction_id' => $transactionId,
        ]);
        return $response->json() ?? [];
    }

    /**
     * Get wallet balance (for WAAS wallets if used).
     */
    public function getWalletBalance(string $walletId): array
    {
        $token = $this->getAccessToken();
        $response = Http::withToken($token)->timeout(30)->post($this->baseUrl . '/waas/balance', [
            'wallet_id' => $walletId,
        ]);
        return $response->json() ?? [];
    }

    /**
     * Get merchant/biller balance if SasaPay provides it (best effort).
     */
    public function getMerchantBalance(?string $merchantCode = null): ?array
    {
        try {
            $token = $this->getAccessToken();
            $code = $merchantCode ?: $this->b2cMerchantCode;
            // Try common balance endpoints
            foreach (['/balance', '/merchant/balance', '/account/balance', '/waas/balance'] as $ep) {
                $resp = Http::withToken($token)->timeout(15)->post($this->baseUrl . $ep, ['merchant_code' => $code]);
                if ($resp->successful()) {
                    return $resp->json();
                }
            }
        } catch (\Exception $e) {
            Log::warning('SasaPay getMerchantBalance failed', ['error' => $e->getMessage()]);
        }
        return null;
    }
}
