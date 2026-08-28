<?php

return [
    'environment' => env('SASAPAY_ENV', 'sandbox'),
    'client_id' => env('SASAPAY_CLIENT_ID', ''),
    'client_secret' => env('SASAPAY_CLIENT_SECRET', ''),
    'base_url' => env('SASAPAY_BASE_URL', 'https://sandbox.sasapay.app/api/v1'),
    // Merchant codes for the 2 accounts
    'c2b_merchant_code' => env('SASAPAY_C2B_MERCHANT_CODE', ''),
    'b2c_merchant_code' => env('SASAPAY_B2C_MERCHANT_CODE', ''),
    // Fallback single merchant code (for backward compat)
    'merchant_code' => env('SASAPAY_MERCHANT_CODE', ''),
    'callback_url' => env('SASAPAY_CALLBACK_URL', env('APP_URL') . '/api/sasapay/callback'),
    'c2b_callback_url' => env('SASAPAY_C2B_CALLBACK_URL', env('APP_URL') . '/api/sasapay/c2b/callback'),
    'b2c_callback_url' => env('SASAPAY_B2C_CALLBACK_URL', env('APP_URL') . '/api/sasapay/b2c/callback'),
    // B2C withdrawal limit: cannot withdraw more than payout (enforced via wallet balance)
    'b2c_limit_to_payout' => env('SASAPAY_B2C_LIMIT_TO_PAYOUT', true),
];
