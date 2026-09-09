import apiClient, { getCsrfCookie } from './client';

export const investorLogin = async (email: string, password: string) => {
  await getCsrfCookie();
  return apiClient.post('/investor/login', { email, password });
};
export const investorVerifyMfa = async (email: string, code: string) => {
  await getCsrfCookie();
  return apiClient.post('/investor/verify-mfa', { email, code });
};
export const investorRegister = async (data: Record<string, unknown>) => {
  await getCsrfCookie();
  return apiClient.post('/investor/register', data);
};
export const forgotPassword = async (email: string) => {
  await getCsrfCookie();
  return apiClient.post('/investor/forgot-password', { email });
};
export const resetPassword = async (data: { token: string; email: string; password: string; password_confirmation: string }) => {
  await getCsrfCookie();
  return apiClient.post('/investor/reset-password', data);
};
export const investorLogout = () => apiClient.post('/investor/logout');
export const getInvestorUser = () => apiClient.get('/investor/user');
export const changePassword = (data: { current_password: string; new_password: string; new_password_confirmation: string }) =>
  apiClient.post('/investor/change-password', data);

export const getInvestorDashboard = () => apiClient.get('/investor/dashboard');
export const getInvestorSchedules = () => apiClient.get('/investor/schedules');
export const getInvestorPayments = (page = 1) => apiClient.get('/investor/payments', { params: { page } });
export const getInvestorDocuments = () => apiClient.get('/investor/documents');
export const getInvestorReferrals = () => apiClient.get('/investor/referrals');
export const getInvestorPortalContracts = () => apiClient.get('/investor/contracts');
export const getInvestorPortalContract = (id: number) => apiClient.get(`/investor/contracts/${id}`);
export const requestContractTopup = (contractId: number, data: { amount: number; note?: string }) =>
  apiClient.post(`/investor/contracts/${contractId}/topup-request`, data);
export const getMyTopupRequests = () => apiClient.get('/investor/topup-requests');

export const requestNewContract = (data: { amount: number; note?: string }) =>
  apiClient.post('/investor/new-contract-request', data);
export const getMyNewContractRequests = () => apiClient.get('/investor/new-contract-requests');

// Wallet
export const getWallet = () => apiClient.get('/investor/wallet');
export const requestWithdrawal = (data: { amount: number; phone_number: string }) =>
  apiClient.post('/investor/wallet/withdraw', data);
export const getWithdrawals = (page = 1) => apiClient.get('/investor/wallet/withdrawals', { params: { page } });

// SasaPay — 2-account wallet (C2B deposit / B2C withdraw)
export const sasaPayDeposit = (data: { amount: number; phone_number: string }) =>
  apiClient.post('/investor/sasapay/deposit', data);
export const sasaPayBalance = () => apiClient.get('/investor/sasapay/balance');
export const sasaPayStatus = (transaction_id: string) =>
  apiClient.post('/investor/sasapay/status', { transaction_id });

// Pre-registration (public, no auth)
export const preRegister = (data: { email: string; country: string }) =>
  apiClient.post('/investor/pre-register', data);
export const verifyRegistrationToken = (token: string) =>
  apiClient.post('/investor/verify-registration', { token });
export const sendOtp = (phone: string) =>
  apiClient.post('/investor/send-otp', { phone });
export const verifyOtp = (phone: string, code: string) =>
  apiClient.post('/investor/verify-otp', { phone, code });

// KYC (public, requires registration token)
export const getKycAccessToken = (registrationToken: string) =>
  apiClient.post('/investor/kyc/token', { registration_token: registrationToken });

// Complete registration (authenticated investor)
export const completeInvestorProfile = async (data: Record<string, unknown>) => {
  await getCsrfCookie();
  return apiClient.post('/investor/complete-profile', data);
};
export const getKycAuthToken = async () => {
  await getCsrfCookie();
  return apiClient.get('/investor/kyc/auth-token');
};
export const createInvestorAccount = async (data: { registration_token: string; password: string; referral_code?: string | null }) => {
  await getCsrfCookie();
  return apiClient.post('/investor/create-account', data);
};

// Public (no auth)
export const getPublicInvestmentPackages = () => apiClient.get('/investment-packages');
