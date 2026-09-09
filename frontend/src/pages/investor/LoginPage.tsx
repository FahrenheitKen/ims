import React, { useState } from 'react';
import { Form, Input, Button, message, Modal, Typography } from 'antd';
import {
  LockOutlined,
  MailOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { investorLogin, investorVerifyMfa, changePassword, forgotPassword } from '../../api/investor';
import { useAuth } from '../../contexts/AuthContext';

const { Text, Title, Link } = Typography;

const InvestorLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setInvestorUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaEmail, setMfaEmail] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [pendingLoginValues, setPendingLoginValues] = useState<{ email: string; password: string } | null>(null);
  const [pwForm] = Form.useForm();
  const [forgotForm] = Form.useForm();

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      const { data } = await investorLogin(values.email, values.password);
      if (data.mfa_required) {
        setMfaEmail(data.email || values.email);
        setMfaRequired(true);
        setPendingLoginValues(values);
        message.success(data.message || 'Verification code sent to your email');
        return;
      }
      setInvestorUser(data.investor);
      if (!data.password_changed) {
        setShowPasswordChange(true);
      } else {
        message.success('Login successful');
        navigate('/investor');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Login failed. Please try again.';
      message.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const onVerifyMfa = async () => {
    if (!mfaCode || mfaCode.length !== 6) { message.error('Enter the 6-digit code'); return; }
    setMfaLoading(true);
    try {
      const { data } = await investorVerifyMfa(mfaEmail, mfaCode);
      setInvestorUser(data.investor);
      setMfaRequired(false);
      setMfaCode('');
      if (!data.password_changed) {
        setShowPasswordChange(true);
      } else {
        message.success('Login successful');
        navigate('/investor');
      }
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Invalid code');
    } finally {
      setMfaLoading(false);
    }
  };

  const onResendMfa = async () => {
    if (!pendingLoginValues) return;
    setMfaLoading(true);
    try {
      const { data } = await investorLogin(pendingLoginValues.email, pendingLoginValues.password);
      if (data.mfa_required) message.success('New code sent to your email');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to resend code');
    } finally {
      setMfaLoading(false);
    }
  };

  const onChangePassword = async (values: { current_password: string; new_password: string; new_password_confirmation: string }) => {
    try {
      await changePassword(values);
      message.success('Password changed. Welcome!');
      setShowPasswordChange(false);
      navigate('/investor');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Error changing password');
    }
  };

  const onForgotPassword = async (values: { email: string }) => {
    setForgotLoading(true);
    try {
      const { data } = await forgotPassword(values.email);
      message.success(data.message);
      setShowForgotPassword(false);
      forgotForm.resetFields();
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to send reset link');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="login-container" style={{ display: 'flex', minHeight: '100vh', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      {/* Left Panel - Image */}
      <div
        className="login-branding"
        style={{
          flex: '0 0 40%',
          backgroundImage: 'linear-gradient(to bottom, rgba(26,26,46,0.4) 0%, rgba(15,52,96,0.5) 100%), url(/register-bg.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: 0,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', top: 32, left: 36, zIndex: 1 }}>
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/')}
            style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14, padding: '4px 0', textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}
          >
            Back to Home
          </Button>
        </div>
        <div style={{ padding: '60px 36px 32px', background: 'linear-gradient(to top, rgba(26,26,46,0.95) 0%, rgba(26,26,46,0.7) 60%, transparent 100%)' }}>
          <Title level={2} style={{ color: '#fff', fontWeight: 700, margin: '0 0 8px', lineHeight: 1.3, fontSize: 26 }}>
            Welcome Back
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 1.6, display: 'block' }}>
            Sign in to monitor your investments, track payouts, and manage your portfolio.
          </Text>
          <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, marginTop: 20 }}>
            Zig Capital Ltd.
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div
        className="login-form-panel"
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f8fafc',
          padding: '40px',
        }}
      >
        <div className="login-card" style={{ width: '100%', maxWidth: 400 }}>
          <div className="login-mobile-topbar" style={{ display: 'none', marginBottom: 12 }}>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/')} style={{ color: '#64748b', fontSize: 13, padding: 0 }}>
              Back to Home
            </Button>
          </div>
          {/* Mobile logo (hidden on desktop via inline check) */}
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#6366f1', fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>
              Investor Portal
            </Text>
          </div>
          <Title level={3} style={{ textAlign: 'center', fontWeight: 700, color: '#1a1a2e', margin: '0 0 8px' }}>
            Sign in to your account
          </Title>
          <Text style={{ display: 'block', textAlign: 'center', color: '#94a3b8', marginBottom: 32, fontSize: 14 }}>
            Enter your credentials to access your portfolio
          </Text>

          {!mfaRequired ? (
            <Form name="investor-login" onFinish={onFinish} layout="vertical" size="large">
              <Form.Item
                name="email"
                label={<span style={{ fontWeight: 500, color: '#475569' }}>Email Address</span>}
                rules={[{ required: true, type: 'email', message: 'Please enter a valid email' }]}
              >
                <Input
                  prefix={<MailOutlined style={{ color: '#94a3b8', fontSize: 16, display: 'flex' }} />}
                  placeholder="you@example.com"
                  style={{ borderRadius: 10, height: 48 }}
                />
              </Form.Item>
              <Form.Item
                name="password"
                label={<span style={{ fontWeight: 500, color: '#475569' }}>Password</span>}
                rules={[{ required: true, message: 'Please enter your password' }]}
              >
                <Input.Password
                  prefix={<LockOutlined style={{ color: '#94a3b8', fontSize: 16, display: 'flex' }} />}
                  placeholder="Enter your password"
                  style={{ borderRadius: 10, height: 48 }}
                />
              </Form.Item>

              <div style={{ textAlign: 'right', marginBottom: 20, marginTop: -8 }}>
                <Link
                  onClick={() => setShowForgotPassword(true)}
                  style={{ fontSize: 13, color: '#6366f1' }}
                >
                  Forgot password?
                </Link>
              </div>

              <Form.Item style={{ marginBottom: 16 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={loading}
                  block
                  style={{
                    borderRadius: 10,
                    height: 48,
                    fontWeight: 600,
                    fontSize: 15,
                    background: '#6366f1',
                  }}
                >
                  Sign In
                </Button>
              </Form.Item>
            </Form>
          ) : (
            <div>
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                  <MailOutlined style={{ color: '#6366f1', fontSize: 24 }} />
                </div>
                <Title level={4} style={{ margin: '0 0 4px', color: '#1a1a2e' }}>Check your email</Title>
                <Text style={{ color: '#64748b', fontSize: 14 }}>We sent a 6-digit code to <strong>{mfaEmail}</strong></Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                <Input.OTP length={6} value={mfaCode} onChange={setMfaCode} formatter={(str) => str.replace(/\D/g, '')} style={{ gap: 8 }} />
              </div>
              <Button type="primary" block loading={mfaLoading} onClick={onVerifyMfa} style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1', marginBottom: 12 }}>
                Verify Code
              </Button>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Button type="link" onClick={() => { setMfaRequired(false); setMfaCode(''); }} style={{ color: '#64748b' }}>Back to login</Button>
                <Button type="link" onClick={onResendMfa} loading={mfaLoading} style={{ color: '#6366f1' }}>Resend code</Button>
              </div>
            </div>
          )}

          <div
            style={{
              textAlign: 'center',
              marginTop: 24,
              padding: '16px 0',
              borderTop: '1px solid #e5e7eb',
            }}
          >
            <Text style={{ color: '#94a3b8', fontSize: 14 }}>
              Don't have an account?{' '}
              <a onClick={() => navigate('/investor/register')} style={{ color: '#6366f1', fontWeight: 600, cursor: 'pointer' }}>
                Sign Up
              </a>
            </Text>
          </div>

          <div style={{ textAlign: 'center', marginTop: 12 }}>
            <Text style={{ color: '#cbd5e1', fontSize: 12 }}>
              Developed by Bluechange Technology
            </Text>
          </div>
        </div>
      </div>

      {/* First Login Password Change Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <LockOutlined style={{ color: '#d97706', fontSize: 16 }} />
            </div>
            <span style={{ fontWeight: 600 }}>Change Your Password</span>
          </div>
        }
        open={showPasswordChange}
        footer={null}
        closable={false}
        centered
        styles={{ body: { paddingTop: 16 } }}
      >
        <div
          style={{
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: 10,
            padding: '12px 16px',
            marginBottom: 20,
            fontSize: 13,
            color: '#92400e',
            lineHeight: 1.6,
          }}
        >
          For your security, you must change your password on first login.
        </div>
        <Form form={pwForm} layout="vertical" onFinish={onChangePassword} size="large">
          <Form.Item
            name="current_password"
            label={<span style={{ fontWeight: 500 }}>Current Password</span>}
            rules={[{ required: true, message: 'Enter your current password' }]}
          >
            <Input.Password style={{ borderRadius: 10 }} />
          </Form.Item>
          <Form.Item
            name="new_password"
            label={<span style={{ fontWeight: 500 }}>New Password</span>}
            rules={[{ required: true, min: 8, message: 'Minimum 8 characters' }]}
          >
            <Input.Password style={{ borderRadius: 10 }} />
          </Form.Item>
          <Form.Item
            name="new_password_confirmation"
            label={<span style={{ fontWeight: 500 }}>Confirm New Password</span>}
            dependencies={['new_password']}
            rules={[
              { required: true, message: 'Confirm your password' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('new_password') === value) return Promise.resolve();
                  return Promise.reject(new Error('Passwords do not match'));
                },
              }),
            ]}
          >
            <Input.Password style={{ borderRadius: 10 }} />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}
            >
              Change Password & Continue
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      {/* Forgot Password Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MailOutlined style={{ color: '#6366f1', fontSize: 16 }} />
            </div>
            <span style={{ fontWeight: 600 }}>Reset Password</span>
          </div>
        }
        open={showForgotPassword}
        onCancel={() => { setShowForgotPassword(false); forgotForm.resetFields(); }}
        footer={null}
        centered
        styles={{ body: { paddingTop: 16 } }}
      >
        <Text style={{ display: 'block', marginBottom: 20, color: '#64748b', fontSize: 14, lineHeight: 1.6 }}>
          Enter your registered email address and we'll send you a link to reset your password.
        </Text>
        <Form form={forgotForm} layout="vertical" onFinish={onForgotPassword} size="large">
          <Form.Item
            name="email"
            label={<span style={{ fontWeight: 500 }}>Email Address</span>}
            rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}
          >
            <Input
              prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
              placeholder="you@example.com"
              style={{ borderRadius: 10 }}
            />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button
              type="primary"
              htmlType="submit"
              loading={forgotLoading}
              block
              style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}
            >
              Send Reset Link
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <style>{`
        @media (max-width: 900px) {
          .login-branding { flex: 0 0 40% !important; padding: 40px 24px !important; }
        }
        @media (max-width: 768px) {
          .login-branding { display: none !important; }
          .login-mobile-topbar { display: block !important; }
          .login-container > div:nth-child(2) { padding: 24px 16px !important; }
        }
        @media (max-width: 480px) {
          .login-container > div:nth-child(2) { padding: 16px 12px !important; }
        }
        @media (max-width: 360px) {
          .login-container > div:nth-child(2) { padding: 12px 8px !important; }
          .login-container h3.ant-typography { font-size: 18px !important; }
        }
      `}</style>
    </div>
  );
};

export default InvestorLoginPage;
