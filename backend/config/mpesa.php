<?php

return [
    'environment' => env('MPESA_ENVIRONMENT', 'sandbox'),
    'consumer_key' => env('MPESA_CONSUMER_KEY', ''),
    'consumer_secret' => env('MPESA_CONSUMER_SECRET', ''),
    'b2c_shortcode' => env('MPESA_B2C_SHORTCODE', ''),
    'initiator_name' => env('MPESA_INITIATOR_NAME', ''),
    'security_credential' => env('MPESA_SECURITY_CREDENTIAL', ''),
    'b2c_result_url' => env('MPESA_B2C_RESULT_URL', ''),
    'b2c_timeout_url' => env('MPESA_B2C_TIMEOUT_URL', ''),
];
