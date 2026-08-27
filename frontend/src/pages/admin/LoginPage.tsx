import React from 'react';
import { Form, Input, Button, message, Typography } from 'antd';
import {
  UserOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  ArrowLeftOutlined,
  DashboardOutlined,
  TeamOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { adminLogin, adminVerifyMfa } from '../../api/admin';
import { useAuth } from '../../contexts/AuthContext';

const { Text, Title } = Typography;

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAdminUser } = useAuth();
  const [loading, setLoading] = React.useState(false);
  const [mfaStep, setMfaStep] = React.useState(false);
  const [mfaEmail, setMfaEmail] = React.useState('');

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      const { data } = await adminLogin(values.email, values.password);
      if (data.mfa_required) {
        setMfaEmail(data.email);
        setMfaStep(true);
        message.info('Verification code sent to your email');
      } else {
        setAdminUser(data.user);
        message.success('Login successful');
        navigate('/admin');
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Login failed. Please try again.';
      message.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const onVerifyMfa = async (values: { code: string }) => {
    setLoading(true);
    try {
      const { data } = await adminVerifyMfa(mfaEmail, values.code);
      setAdminUser(data.user);
      message.success('Login successful');
      navigate('/admin');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Invalid verification code';
      message.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: <DashboardOutlined />, title: 'Portfolio Overview', desc: 'Real-time investment tracking' },
    { icon: <TeamOutlined />, title: 'Investor Management', desc: 'Complete investor lifecycle' },
    { icon: <BarChartOutlined />, title: 'Payout Scheduling', desc: 'Automated payout calendar' },
    { icon: <SafetyCertificateOutlined />, title: 'Secure & Compliant', desc: 'MFA-protected admin access' },
  ];

  return (
    <div className="admin-login-container" style={{ display: 'flex', minHeight: '100vh', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      {/* Left Panel - Branding */}
      <div
        className="admin-login-branding"
        style={{
          flex: '0 0 42%',
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '40px 36px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Decorative elements */}
        <div style={{ position: 'absolute', top: -80, right: -80, width: 260, height: 260, borderRadius: '50%', background: 'rgba(99,102,241,0.08)' }} />
        <div style={{ position: 'absolute', bottom: -60, left: -60, width: 200, height: 200, borderRadius: '50%', background: 'rgba(99,102,241,0.06)' }} />
        <div style={{ position: 'absolute', top: '40%', right: 30, width: 120, height: 120, borderRadius: '50%', background: 'rgba(99,102,241,0.04)' }} />

        {/* Top */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 18, color: '#fff',
            }}>
              <SafetyCertificateOutlined />
            </div>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontWeight: 700, fontSize: 16, letterSpacing: 0.5 }}>
              KAP IMS
            </Text>
          </div>
          <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' }}>
            Administration Portal
          </Text>
        </div>

        {/* Center - Feature list */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Title level={2} style={{ color: '#fff', fontWeight: 700, margin: '0 0 8px', lineHeight: 1.3, fontSize: 28 }}>
            Management Console
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 14, lineHeight: 1.7, display: 'block', marginBottom: 32 }}>
            Manage investors, monitor portfolios, and oversee payouts from a single dashboard.
          </Text>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {features.map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 10,
                  background: 'rgba(99,102,241,0.15)',
                  border: '1px solid rgba(99,102,241,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#818cf8', fontSize: 16, flexShrink: 0,
                }}>
                  {f.icon}
                </div>
                <div>
                  <Text style={{ color: 'rgba(255,255,255,0.9)', fontWeight: 600, fontSize: 13, display: 'block' }}>
                    {f.title}
                  </Text>
                  <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>
                    {f.desc}
                  </Text>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 20 }}>
            <Text style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11 }}>
              Zig Capital Ltd.
            </Text>
          </div>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f8fafc',
          padding: '40px',
        }}
      >
        <div style={{ width: '100%', maxWidth: 400 }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#6366f1', fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>
              Admin Portal
            </Text>
          </div>

          {!mfaStep ? (
            <>
              <Title level={3} style={{ textAlign: 'center', fontWeight: 700, color: '#1a1a2e', margin: '0 0 8px' }}>
                Sign in to admin
              </Title>
              <Text style={{ display: 'block', textAlign: 'center', color: '#94a3b8', marginBottom: 32, fontSize: 14 }}>
                Enter your credentials to access the management console
              </Text>

              <Form name="admin-login" onFinish={onFinish} layout="vertical" size="large">
                <Form.Item
                  name="email"
                  label={<span style={{ fontWeight: 500, color: '#475569' }}>Email Address</span>}
                  rules={[{ required: true, type: 'email', message: 'Please enter a valid email' }]}
                >
                  <Input
                    prefix={<UserOutlined style={{ color: '#94a3b8' }} />}
                    placeholder="admin@example.com"
                    style={{ borderRadius: 10, height: 48 }}
                  />
                </Form.Item>
                <Form.Item
                  name="password"
                  label={<span style={{ fontWeight: 500, color: '#475569' }}>Password</span>}
                  rules={[{ required: true, message: 'Please enter your password' }]}
                >
                  <Input.Password
                    prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                    placeholder="Enter your password"
                    style={{ borderRadius: 10, height: 48 }}
                  />
                </Form.Item>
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
            </>
          ) : (
            <>
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div style={{
                  width: 64, height: 64, borderRadius: 16, margin: '0 auto 16px',
                  background: 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 100%)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <SafetyCertificateOutlined style={{ fontSize: 28, color: '#6366f1' }} />
                </div>
                <Title level={3} style={{ fontWeight: 700, color: '#1a1a2e', margin: '0 0 8px' }}>
                  Two-Factor Verification
                </Title>
                <Text style={{ color: '#94a3b8', fontSize: 14, lineHeight: 1.6 }}>
                  A 6-digit verification code has been sent to
                </Text>
                <br />
                <Text strong style={{ color: '#475569', fontSize: 14 }}>{mfaEmail}</Text>
              </div>

              <Form name="mfa" onFinish={onVerifyMfa} layout="vertical" size="large">
                <Form.Item
                  name="code"
                  rules={[{ required: true, len: 6, message: 'Enter the 6-digit code' }]}
                >
                  <Input
                    prefix={<SafetyCertificateOutlined style={{ color: '#94a3b8' }} />}
                    placeholder="000000"
                    maxLength={6}
                    style={{ borderRadius: 10, height: 48, textAlign: 'center', letterSpacing: 8, fontSize: 20 }}
                  />
                </Form.Item>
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
                    Verify & Login
                  </Button>
                </Form.Item>
                <div style={{ textAlign: 'center' }}>
                  <Button
                    type="link"
                    icon={<ArrowLeftOutlined />}
                    onClick={() => { setMfaStep(false); setMfaEmail(''); }}
                    style={{ color: '#6366f1', fontWeight: 500 }}
                  >
                    Back to Login
                  </Button>
                </div>
              </Form>
            </>
          )}

          <div style={{ textAlign: 'center', marginTop: 24 }}>
            <Text style={{ color: '#cbd5e1', fontSize: 12 }}>
              Developed by Bluechange Technology
            </Text>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .admin-login-branding { flex: 0 0 40% !important; padding: 32px 24px !important; }
        }
        @media (max-width: 768px) {
          .admin-login-branding { display: none !important; }
          .admin-login-container > div:nth-child(2) { padding: 24px 16px !important; }
        }
        @media (max-width: 480px) {
          .admin-login-container > div:nth-child(2) { padding: 16px 12px !important; }
        }
      `}</style>
    </div>
  );
};

export default LoginPage;
