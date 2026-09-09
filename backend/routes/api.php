<?php

use App\Http\Controllers\Api\Admin;
use App\Http\Controllers\Api\Investor;
// Admin sub-controllers imported via namespace
use Illuminate\Support\Facades\Route;

// Public settings (needed by login pages and landing page)
Route::get('/settings', [Admin\SettingsController::class, 'index']);
Route::get('/investment-packages', [Admin\InvestmentPackageController::class, 'publicIndex']);

// Admin Auth (public, rate-limited)
Route::post('/admin/login', [Admin\AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/admin/verify-mfa', [Admin\AuthController::class, 'verifyMfa'])->middleware('throttle:5,1');

// Investor Auth (public, rate-limited)
Route::post('/investor/login', [Investor\AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/investor/verify-mfa', [Investor\AuthController::class, 'verifyMfa'])->middleware('throttle:5,1');
Route::post('/investor/register', [Investor\RegisterController::class, 'store'])->middleware('throttle:3,1');
Route::post('/investor/create-account', [Investor\RegisterController::class, 'createAccount'])->middleware('throttle:5,1');
Route::post('/investor/complete-profile', [Investor\RegisterController::class, 'completeProfile'])->middleware(['auth:investor', 'investor', 'throttle:10,1']);
Route::post('/investor/forgot-password', [Investor\AuthController::class, 'forgotPassword'])->middleware('throttle:3,1');
Route::post('/investor/reset-password', [Investor\AuthController::class, 'resetPassword'])->middleware('throttle:5,1');

// Investor Pre-Registration (public, rate-limited)
Route::post('/investor/pre-register', [Investor\PreRegisterController::class, 'preRegister'])->middleware('throttle:5,1');
Route::post('/investor/verify-registration', [Investor\PreRegisterController::class, 'verifyToken'])->middleware('throttle:10,1');
Route::post('/investor/send-otp', [Investor\PreRegisterController::class, 'sendOtp'])->middleware('throttle:5,1');
Route::post('/investor/verify-otp', [Investor\PreRegisterController::class, 'verifyOtp'])->middleware('throttle:10,1');

// Sumsub KYC (public)
Route::post('/investor/kyc/token', [Investor\KycController::class, 'getAccessToken'])->middleware('throttle:10,1');
Route::post('/webhooks/sumsub', [\App\Http\Controllers\Api\SumsubWebhookController::class, 'handle']);

// M-Pesa Callbacks (public, called by Safaricom)
Route::post('/mpesa/b2c/result', [\App\Http\Controllers\Api\MpesaCallbackController::class, 'b2cResult']);
Route::post('/mpesa/b2c/timeout', [\App\Http\Controllers\Api\MpesaCallbackController::class, 'b2cTimeout']);

// SasaPay Callbacks (public, called by SasaPay)
Route::post('/sasapay/c2b/callback', [\App\Http\Controllers\Api\SasaPayCallbackController::class, 'c2bCallback']);
Route::post('/sasapay/b2c/callback', [\App\Http\Controllers\Api\SasaPayCallbackController::class, 'b2cCallback']);
Route::post('/sasapay/callback', [\App\Http\Controllers\Api\SasaPayCallbackController::class, 'genericCallback']);

// Admin Routes (protected)
Route::prefix('admin')->middleware(['auth:sanctum', 'admin'])->group(function () {
    Route::post('/logout', [Admin\AuthController::class, 'logout']);
    Route::get('/user', [Admin\AuthController::class, 'user']);
    Route::put('/profile', [Admin\AuthController::class, 'updateProfile']);
    Route::post('/change-password', [Admin\AuthController::class, 'changePassword']);

    // Dashboard
    Route::get('/dashboard', [Admin\DashboardController::class, 'index']);
    Route::get('/dashboard/calendar', [Admin\DashboardController::class, 'calendar']);
    Route::get('/notifications', [Admin\DashboardController::class, 'notifications']);

    // Investors
    Route::get('/investors', [Admin\InvestorController::class, 'index']);
    Route::post('/investors', [Admin\InvestorController::class, 'store']);
    Route::get('/investors/{investor}', [Admin\InvestorController::class, 'show']);
    Route::put('/investors/{investor}', [Admin\InvestorController::class, 'update']);
    Route::delete('/investors/{investor}', [Admin\InvestorController::class, 'destroy']);
    Route::patch('/investors/{investor}/deactivate', [Admin\InvestorController::class, 'deactivate']);
    Route::patch('/investors/{investor}/reactivate', [Admin\InvestorController::class, 'reactivate']);
    Route::patch('/investors/{investor}/approve', [Admin\InvestorController::class, 'approve']);
    Route::delete('/investors/{investor}/reject', [Admin\InvestorController::class, 'reject']);

    // Top ups
    Route::post('/investors/{investor}/topup', [Admin\TopUpController::class, 'store']);

    // Payments
    Route::get('/investors/{investor}/payments', [Admin\PaymentController::class, 'index']);
    Route::post('/investors/{investor}/payments', [Admin\PaymentController::class, 'store']);
    Route::put('/investors/{investor}/payments/{payment}', [Admin\PaymentController::class, 'update']);
    Route::delete('/investors/{investor}/payments/{payment}', [Admin\PaymentController::class, 'destroy']);
    Route::get('/investors/{investor}/payment-summary', [Admin\PaymentController::class, 'summary']);

    // Schedules (Ledger) & Statement
    Route::get('/investors/{investor}/schedules', [Admin\ScheduleController::class, 'index']);
    Route::get('/investors/{investor}/statement', [Admin\ScheduleController::class, 'statement']);

    // Documents
    Route::get('/investors/{investor}/documents', [Admin\DocumentController::class, 'index']);
    Route::post('/investors/{investor}/documents', [Admin\DocumentController::class, 'store']);
    Route::get('/documents/{document}/download', [Admin\DocumentController::class, 'download']);
    Route::delete('/documents/{document}', [Admin\DocumentController::class, 'destroy']);

    // Activities
    Route::get('/investors/{investor}/activities', [Admin\ActivityController::class, 'index']);

    // Referrals
    Route::get('/investors/{investor}/referrals', [Admin\InvestorController::class, 'referrals']);

    // Contracts
    Route::get('/contracts', [Admin\ContractController::class, 'index']);
    Route::get('/contracts/{contract}', [Admin\ContractController::class, 'show']);
    Route::put('/contracts/{contract}', [Admin\ContractController::class, 'update']);
    Route::delete('/contracts/{contract}', [Admin\ContractController::class, 'destroy']);
    Route::get('/investors/{investor}/contracts', [Admin\ContractController::class, 'investorContracts']);
    Route::post('/investors/{investor}/contracts', [Admin\ContractController::class, 'store']);
    Route::post('/investors/{investor}/renew', [Admin\ContractController::class, 'renew']);

    // Topup Requests
    Route::get('/topup-requests', [Admin\TopupRequestController::class, 'index']);
    Route::patch('/topup-requests/{topupRequest}/approve', [Admin\TopupRequestController::class, 'approve']);
    Route::patch('/topup-requests/{topupRequest}/reject', [Admin\TopupRequestController::class, 'reject']);

    // New Contract Requests
    Route::get('/new-contract-requests', [Admin\NewContractRequestController::class, 'index']);
    Route::patch('/new-contract-requests/{newContractRequest}/approve', [Admin\NewContractRequestController::class, 'approve']);
    Route::patch('/new-contract-requests/{newContractRequest}/reject', [Admin\NewContractRequestController::class, 'reject']);

    // Reports
    Route::get('/reports/monthly-payout', [Admin\ReportController::class, 'monthlyPayout']);
    Route::get('/reports/overdue', [Admin\ReportController::class, 'overdue']);

    // Settings
    Route::get('/settings', [Admin\SettingsController::class, 'index']);
    Route::post('/settings', [Admin\SettingsController::class, 'update']);
    Route::post('/settings/commission', [Admin\SettingsController::class, 'updateCommission']);

    // Wallets
    Route::get('/wallets', [Admin\WalletController::class, 'index']);
    Route::get('/wallets/{investor}', [Admin\WalletController::class, 'show']);
    Route::post('/wallets/{investor}/credit', [Admin\WalletController::class, 'manualCredit']);
    Route::get('/withdrawal-requests', [Admin\WalletController::class, 'withdrawalRequests']);

    // Investment Packages
    Route::get('/investment-packages', [Admin\InvestmentPackageController::class, 'index']);
    Route::post('/investment-packages', [Admin\InvestmentPackageController::class, 'store']);
    Route::put('/investment-packages/{package}', [Admin\InvestmentPackageController::class, 'update']);
    Route::delete('/investment-packages/{package}', [Admin\InvestmentPackageController::class, 'destroy']);
});

// Investor Portal Routes (protected)
Route::prefix('investor')->middleware(['auth:investor', 'investor'])->group(function () {
    Route::post('/logout', [Investor\AuthController::class, 'logout']);
    Route::get('/user', [Investor\AuthController::class, 'user']);
    Route::post('/change-password', [Investor\AuthController::class, 'changePassword']);
    // KYC for authenticated complete-registration flow
    Route::post('/kyc/auth-token', [Investor\KycController::class, 'getAccessToken'])->middleware('throttle:10,1');

    Route::get('/dashboard', [Investor\DashboardController::class, 'index']);
    Route::get('/schedules', [Investor\ScheduleController::class, 'index']);
    Route::get('/payments', [Investor\PaymentController::class, 'index']);
    Route::get('/documents', [Investor\DocumentController::class, 'index']);
    Route::get('/documents/{document}/download', [Investor\DocumentController::class, 'download']);

    Route::get('/referrals', [Investor\ReferralController::class, 'index']);

    Route::get('/contracts', [Investor\ContractController::class, 'index']);
    Route::get('/contracts/{id}', [Investor\ContractController::class, 'show']);
    Route::post('/contracts/{id}/topup-request', [Investor\ContractController::class, 'topupRequest']);
    Route::get('/topup-requests', [Investor\ContractController::class, 'myTopupRequests']);
    Route::post('/new-contract-request', [Investor\ContractController::class, 'newContractRequest']);
    Route::get('/new-contract-requests', [Investor\ContractController::class, 'myNewContractRequests']);

    // Wallet (SasaPay B2C + Mpesa fallback)
    Route::get('/wallet', [Investor\WalletController::class, 'index']);
    Route::post('/wallet/withdraw', [Investor\WalletController::class, 'withdraw']);
    Route::get('/wallet/withdrawals', [Investor\WalletController::class, 'withdrawals']);

    // SasaPay — 2 accounts: C2B deposit & B2C withdrawal
    Route::post('/sasapay/deposit', [Investor\SasaPayController::class, 'deposit']);
    Route::get('/sasapay/balance', [Investor\SasaPayController::class, 'balance']);
    Route::post('/sasapay/status', [Investor\SasaPayController::class, 'status']);
});
