import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider, Spin } from 'antd';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';
import ErrorBoundary from './components/ErrorBoundary';
import { isRegistrationIncomplete } from './utils/registration';

// Landing page is the public entry point — keep it eager for fast first paint.
import LandingPage from './pages/LandingPage';

// Everything below the auth walls (and the heavy xlsx/jspdf export code they
// pull in) is code-split so a visitor to the landing page never downloads it.
// Layouts
const AdminLayout = lazy(() => import('./components/AdminLayout'));
const InvestorLayout = lazy(() => import('./components/InvestorLayout'));

// Admin Pages
const AdminLoginPage = lazy(() => import('./pages/admin/LoginPage'));
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage'));
const InvestorsPage = lazy(() => import('./pages/admin/InvestorsPage'));
const InvestorDetailPage = lazy(() => import('./pages/admin/InvestorDetailPage'));
const ReportsPage = lazy(() => import('./pages/admin/ReportsPage'));
const ProfilePage = lazy(() => import('./pages/admin/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage'));
const InvestmentSettingsPage = lazy(() => import('./pages/admin/InvestmentSettingsPage'));
const ContractsPage = lazy(() => import('./pages/admin/ContractsPage'));
const ContractDetailPage = lazy(() => import('./pages/admin/ContractDetailPage'));

// Investor Pages
const InvestorLoginPage = lazy(() => import('./pages/investor/LoginPage'));
const InvestorDashboardPage = lazy(() => import('./pages/investor/DashboardPage'));
const InvestorProfilePage = lazy(() => import('./pages/investor/ProfilePage'));
const InvestorContractsPage = lazy(() => import('./pages/investor/ContractsPage'));
const InvestorResetPasswordPage = lazy(() => import('./pages/investor/ResetPasswordPage'));
const InvestorRegisterPage = lazy(() => import('./pages/investor/RegisterPage'));
const InvestorReferralsPage = lazy(() => import('./pages/investor/ReferralsPage'));
const InvestorWalletPage = lazy(() => import('./pages/investor/WalletPage'));
const CompleteRegistrationPage = lazy(() => import('./pages/investor/CompleteRegistrationPage'));

const RouteFallback: React.FC = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
    <Spin size="large" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { adminUser, loading } = useAuth();
  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}><Spin size="large" /></div>;
  if (!adminUser) return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
};

const InvestorRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { investorUser, loading } = useAuth();
  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}><Spin size="large" /></div>;
  if (!investorUser) return <Navigate to="/investor/login" replace />;
  // Investors who created an account (email + password) but have not finished
  // the registration form cannot access the dashboard — complete it first.
  if (isRegistrationIncomplete(investorUser)) return <Navigate to="/investor/complete-registration" replace />;
  return <>{children}</>;
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <ConfigProvider theme={{ token: { colorPrimary: '#1677ff' } }}>
        <SettingsProvider>
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Admin Routes */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
                <Route index element={<DashboardPage />} />
                <Route path="investors" element={<InvestorsPage />} />
                <Route path="investors/:id" element={<InvestorDetailPage />} />
                <Route path="contracts" element={<ContractsPage />} />
                <Route path="contracts/:id" element={<ContractDetailPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="settings/investment" element={<InvestmentSettingsPage />} />
              </Route>

              {/* Investor Routes */}
              <Route path="/investor/login" element={<InvestorLoginPage />} />
              <Route path="/investor/register" element={<InvestorRegisterPage />} />
              <Route path="/investor/reset-password" element={<InvestorResetPasswordPage />} />
              <Route path="/investor/complete-registration" element={<CompleteRegistrationPage />} />
              <Route path="/investor" element={<InvestorRoute><InvestorLayout /></InvestorRoute>}>
                <Route index element={<InvestorDashboardPage />} />
                <Route path="contracts" element={<InvestorContractsPage />} />
                <Route path="wallet" element={<InvestorWalletPage />} />
                <Route path="referrals" element={<InvestorReferralsPage />} />
                <Route path="profile" element={<InvestorProfilePage />} />
              </Route>

              {/* Landing Page */}
              <Route path="/" element={<LandingPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
        </SettingsProvider>
      </ConfigProvider>
    </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
