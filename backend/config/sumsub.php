<?php

return [
    'app_token' => env('SUMSUB_APP_TOKEN'),
    'secret_key' => env('SUMSUB_SECRET_KEY'),
    'base_url' => env('SUMSUB_BASE_URL', 'https://api.sumsub.com'),
    'level_name' => env('SUMSUB_LEVEL_NAME', 'basic-kyc-level'),
    'webhook_secret' => env('SUMSUB_WEBHOOK_SECRET'),
];
