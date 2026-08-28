import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Form, Input, Button, Select, DatePicker, Steps, message, Typography, Result, Spin } from 'antd';
import {
  UserOutlined,
  PhoneOutlined,
  IdcardOutlined,
  EnvironmentOutlined,
  ArrowLeftOutlined,
  CheckCircleFilled,
  MailOutlined,
  GlobalOutlined,
  LockOutlined,
  LoadingOutlined,
  CheckOutlined,
  ScanOutlined,
  SafetyCertificateOutlined,
  FileProtectOutlined,
} from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getCsrfCookie } from '../../api/client';
import { preRegister, verifyRegistrationToken, sendOtp, verifyOtp, investorRegister, getKycAccessToken } from '../../api/investor';
import snsWebSdk from '@sumsub/websdk';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;

const COUNTRIES = [
  'Kenya', 'Uganda', 'Tanzania', 'Rwanda', 'Burundi', 'Ethiopia', 'Somalia',
  'South Sudan', 'Eritrea', 'Djibouti', 'South Africa', 'Nigeria', 'Ghana',
  'Egypt', 'Morocco', 'Botswana', 'Zambia', 'Zimbabwe', 'Malawi', 'Mozambique',
  'Namibia', 'Madagascar', 'Mauritius', 'Senegal', 'Cameroon', 'Algeria',
  'Tunisia', 'Libya', 'Sudan', 'DR Congo', 'Congo', "Côte d'Ivoire",
  'Sierra Leone', 'Liberia', 'Gambia', 'Eswatini', 'Lesotho',
  'United Kingdom', 'United States', 'Canada', 'Australia', 'India',
  'Germany', 'France', 'UAE', 'Saudi Arabia', 'China',
].sort();

const brandingStyles: React.CSSProperties = {
  flex: '0 0 40%',
  background: 'linear-gradient(160deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  padding: '60px 36px',
  position: 'relative',
  overflow: 'hidden',
};

const BrandingPanel: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div
      className="register-branding"
      style={{
        ...brandingStyles,
        backgroundImage: 'linear-gradient(to bottom, rgba(26,26,46,0.45) 0%, rgba(15,52,96,0.55) 100%), url(/register-bg.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        padding: 0,
      }}
    >
      <div style={{ position: 'absolute', top: 32, left: 36, zIndex: 1 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/')} style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14, padding: '4px 0', textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}>
          Back to Home
        </Button>
      </div>
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '60px 36px 32px', background: 'linear-gradient(to top, rgba(26,26,46,0.95) 0%, rgba(26,26,46,0.7) 60%, transparent 100%)' }}>
        <Title level={2} style={{ color: '#fff', fontWeight: 700, margin: '0 0 8px', lineHeight: 1.3, fontSize: 26 }}>
          Grow Your Wealth
        </Title>
        <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 1.6, display: 'block' }}>
          Join thousands of investors building their financial future with Zig Capital.
        </Text>
        <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, marginTop: 20 }}>
          Zig Capital Ltd.
        </div>
      </div>
    </div>
  );
};

/* ── Pre-Registration (no token) ── */
const PreRegisterFlow: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState<string | undefined>();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  // Capture referral from URL (?ref= or ?referral_code=) and persist
  useEffect(() => {
    const ref = searchParams.get('ref') || searchParams.get('referral_code') || searchParams.get('referral');
    if (ref) localStorage.setItem('zig_referral_code', ref.trim().toUpperCase());
  }, [searchParams]);

  const handleSendEmail = async () => {
    if (!email || !country) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) { message.error('Please enter a valid email address.'); return; }
    try {
      setLoading(true);
      await getCsrfCookie();
      await preRegister({ email, country });
      setSent(true);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to send verification email.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="register-container" style={{ minHeight: '100vh', display: 'flex', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
        <BrandingPanel />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 40 }}>
          <div style={{ maxWidth: 480, textAlign: 'center' }}>
            <Result
              icon={<MailOutlined style={{ color: '#6366f1', fontSize: 64 }} />}
              title={<span style={{ fontWeight: 700, color: '#1a1a2e' }}>Check Your Email</span>}
              subTitle={
                <Paragraph style={{ color: '#64748b', fontSize: 15, lineHeight: 1.7, maxWidth: 400, margin: '0 auto' }}>
                  We've sent a verification link to <strong>{email}</strong>. Click the link in the email to continue your registration. The link expires in 24 hours.
                </Paragraph>
              }
              extra={
                <Button type="link" onClick={() => { setSent(false); setStep(0); }} style={{ color: '#6366f1', fontWeight: 600 }}>
                  Use a different email
                </Button>
              }
            />
          </div>
        </div>
        <style>{responsiveCSS}</style>
      </div>
    );
  }

  return (
    <div className="register-container" style={{ minHeight: '100vh', display: 'flex', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      <BrandingPanel />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 40, overflow: 'auto' }}>
        <div style={{ width: '100%', maxWidth: 480 }}>
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#6366f1', fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>
              Investor Registration
            </Text>
          </div>
          <Title level={3} style={{ textAlign: 'center', fontWeight: 700, color: '#1a1a2e', margin: '0 0 4px' }}>
            {step === 0 ? 'Select Your Country' : 'Enter Your Email'}
          </Title>
          <Text style={{ display: 'block', textAlign: 'center', color: '#94a3b8', marginBottom: 32, fontSize: 14 }}>
            {step === 0 ? 'Choose your country of citizenship to get started' : 'We\'ll send a verification link to this email'}
          </Text>

          {step === 0 ? (
            <div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: 14, color: '#334155', marginBottom: 8 }}>Country of Citizenship</label>
                <Select
                  showSearch
                  size="large"
                  placeholder="Search and select country"
                  value={country}
                  onChange={setCountry}
                  optionFilterProp="label"
                  filterOption={(input, option) => (option?.label as string).toLowerCase().includes(input.toLowerCase())}
                  options={COUNTRIES.map(c => ({ value: c, label: c }))}
                  style={{ width: '100%' }}
                />
              </div>
              <Button
                type="primary"
                size="large"
                block
                disabled={!country}
                onClick={() => setStep(1)}
                style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}
              >
                Next
              </Button>
            </div>
          ) : (
            <div>
              <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: '12px 16px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
                <GlobalOutlined style={{ color: '#0284c7', fontSize: 18 }} />
                <span style={{ color: '#0369a1', fontSize: 14 }}>Country: <strong>{country}</strong></span>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: 14, color: '#334155', marginBottom: 8 }}>Email Address</label>
                <Input
                  size="large"
                  type="email"
                  prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  onPressEnter={handleSendEmail}
                />
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <Button size="large" onClick={() => setStep(0)} style={{ borderRadius: 10, height: 48 }}>Back</Button>
                <Button
                  type="primary"
                  size="large"
                  block
                  loading={loading}
                  disabled={!email}
                  onClick={handleSendEmail}
                  style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}
                >
                  Send Verification Email
                </Button>
              </div>
            </div>
          )}

          <div style={{ textAlign: 'center', marginTop: 32, paddingTop: 16, borderTop: '1px solid #e5e7eb' }}>
            <Text style={{ color: '#94a3b8', fontSize: 14 }}>
              Already have an account?{' '}
              <a onClick={() => navigate('/investor/login')} style={{ color: '#6366f1', fontWeight: 600, cursor: 'pointer' }}>Sign In</a>
            </Text>
          </div>
        </div>
      </div>
      <style>{responsiveCSS}</style>
    </div>
  );
};

/* ── Full Registration (with token) ── */
const RegistrationFlow: React.FC<{ tokenStr: string }> = ({ tokenStr }) => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [regStep, setRegStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Token state
  const [tokenData, setTokenData] = useState<{ email: string; country: string } | null>(null);
  const [tokenLoading, setTokenLoading] = useState(true);
  const [tokenError, setTokenError] = useState(false);

  // Phone OTP state
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [debugCode, setDebugCode] = useState('');

  // KYC / Sumsub
  const [skipId, setSkipId] = useState(false);
  const [kycStarted, setKycStarted] = useState(false);
  const [kycCompleted, setKycCompleted] = useState(false);
  const [kycLoading, setKycLoading] = useState(false);
  const sumsubContainerRef = useRef<HTMLDivElement>(null);

  // Address/geo
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoData, setGeoData] = useState<{ lat: number; lng: number; address: string } | null>(null);

  // Persist progress across refresh
  const storageKey = `zig_register_${tokenStr}`;

  useEffect(() => {
    verifyRegistrationToken(tokenStr)
      .then(res => { setTokenData(res.data); setTokenLoading(false); })
      .catch(() => { setTokenError(true); setTokenLoading(false); });
  }, [tokenStr]);

  // Restore saved progress
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (typeof saved.regStep === 'number') setRegStep(saved.regStep);
      if (saved.phoneVerified) setPhoneVerified(true);
      if (saved.otpSent) setOtpSent(true);
      if (saved.debugCode) setDebugCode(saved.debugCode);
      if (saved.skipId) setSkipId(true);
      if (saved.kycCompleted) setKycCompleted(true);
      if (saved.kycStarted) setKycStarted(true);
      if (saved.geoData) setGeoData(saved.geoData);
      if (saved.formValues) {
        const fv: any = { ...saved.formValues };
        if (fv.date_of_birth && typeof fv.date_of_birth === 'string') {
          const d = dayjs(fv.date_of_birth);
          if (d.isValid()) fv.date_of_birth = d;
          else delete fv.date_of_birth;
        }
        // defer to next tick so form is mounted
        setTimeout(() => form.setFieldsValue(fv), 0);
      }
    } catch {}
  }, [storageKey, form]);

  // Auto-fill referral code from URL (?ref=) or saved referral
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const refFromUrl = urlParams.get('ref') || urlParams.get('referral_code') || urlParams.get('referral');
      const refFromStorage = localStorage.getItem('zig_referral_code');
      const ref = (refFromUrl || refFromStorage || '').trim().toUpperCase();
      if (ref) {
        if (refFromUrl) localStorage.setItem('zig_referral_code', ref);
        const current = form.getFieldValue('referral_code');
        if (!current) form.setFieldsValue({ referral_code: ref });
      }
    } catch {}
  }, [form, tokenStr]);

  // Save progress on key state changes
  useEffect(() => {
    try {
      const rawValues: any = form.getFieldsValue();
      const formValues: any = { ...rawValues };
      if (formValues.date_of_birth && typeof formValues.date_of_birth.format === 'function') {
        formValues.date_of_birth = formValues.date_of_birth.format('YYYY-MM-DD');
      }
      const payload = { regStep, phoneVerified, otpSent, debugCode, skipId, kycCompleted, kycStarted, geoData, formValues };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {}
  }, [regStep, phoneVerified, otpSent, debugCode, skipId, kycCompleted, kycStarted, geoData, storageKey, form]);

  const persistFormValues = useCallback(() => {
    try {
      const rawValues: any = form.getFieldsValue();
      const formValues: any = { ...rawValues };
      if (formValues.date_of_birth && typeof formValues.date_of_birth.format === 'function') {
        formValues.date_of_birth = formValues.date_of_birth.format('YYYY-MM-DD');
      }
      const prevRaw = localStorage.getItem(storageKey);
      const prev = prevRaw ? JSON.parse(prevRaw) : {};
      localStorage.setItem(storageKey, JSON.stringify({ ...prev, formValues, regStep, phoneVerified, otpSent, debugCode, skipId, kycCompleted, kycStarted, geoData }));
    } catch {}
  }, [form, storageKey, regStep, phoneVerified, otpSent, debugCode, skipId, kycCompleted, kycStarted, geoData]);

  const handleSendOtp = async () => {
    const phone = form.getFieldValue('phone');
    if (!phone) { message.error('Please enter your phone number.'); return; }
    try {
      setOtpLoading(true);
      const res = await sendOtp(phone);
      setOtpSent(true);
      if (res.data.debug_code) setDebugCode(res.data.debug_code);
      message.success('Verification code sent!');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to send code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const phone = form.getFieldValue('phone');
    const code = form.getFieldValue('otp_code');
    if (!phone || !code) { message.error('Enter the verification code.'); return; }
    try {
      setVerifyingOtp(true);
      await verifyOtp(phone, code);
      setPhoneVerified(true);
      message.success('Phone verified!');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Invalid code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleGetLocation = useCallback(() => {
    if (!navigator.geolocation) { message.warning('Geolocation not supported by your browser. Please enter your address manually.'); return; }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`);
          const data = await resp.json();
          const addr = data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
          setGeoData({ lat: latitude, lng: longitude, address: addr });
          form.setFieldsValue({ address: addr, latitude, longitude });
        } catch {
          const addr = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
          setGeoData({ lat: latitude, lng: longitude, address: addr });
          form.setFieldsValue({ address: addr, latitude, longitude });
        }
        setGeoLoading(false);
      },
      async (err: any) => {
        console.warn('Geolocation failed:', err);
        // IP fallback when permission denied / unavailable
        try {
          const ipRes = await fetch('https://ipapi.co/json/');
          if (ipRes.ok) {
            const ipData = await ipRes.json();
            if (ipData.latitude && ipData.longitude) {
              const addr = [ipData.city, ipData.region, ipData.country_name].filter(Boolean).join(', ') || `${ipData.latitude}, ${ipData.longitude}`;
              setGeoData({ lat: Number(ipData.latitude), lng: Number(ipData.longitude), address: addr });
              form.setFieldsValue({ address: addr, latitude: Number(ipData.latitude), longitude: Number(ipData.longitude) });
              message.success('Location approximated from IP. You can edit if needed.');
              setGeoLoading(false);
              return;
            }
          }
        } catch {}
        let msg = 'You can enter your address manually.';
        if (err?.code === 1) msg = 'Location permission denied. Please allow access in browser settings or enter address manually — the address field is editable.';
        else if (err?.code === 2) msg = 'Location unavailable. Please enter your address manually.';
        else if (err?.code === 3) msg = 'Location request timed out. Try again or enter address manually.';
        message.info(msg);
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [form]);

  const launchSumsub = async () => {
    setKycLoading(true);
    try {
      const res = await getKycAccessToken(tokenStr);
      const accessToken = res.data.token;
      setKycStarted(true);
      setKycLoading(false);

      // Wait for container to mount
      setTimeout(() => {
        if (!sumsubContainerRef.current) return;
        const snsWebSdkInstance = snsWebSdk
          .init(accessToken, async () => {
            // Token refresh handler
            const refreshRes = await getKycAccessToken(tokenStr);
            return refreshRes.data.token;
          })
          .withConf({ lang: 'en' })
          .withOptions({ addViewportTag: false })
          .on('idCheck.onStepCompleted', (payload: any) => {
            console.log('Sumsub step completed:', payload);
          })
          .on('idCheck.applicantStatus', (payload: any) => {
            console.log('Sumsub applicant status:', payload);
            if (payload?.reviewStatus === 'completed' || payload?.reviewStatus === 'pending') {
              setKycCompleted(true);
            }
          })
          .on('idCheck.onError', (error: any) => {
            console.error('Sumsub error:', error);
            message.error('Verification encountered an error. Please try again.');
          })
          .build();

        snsWebSdkInstance.launch('#sumsub-websdk-container');
      }, 200);
    } catch (err: any) {
      setKycLoading(false);
      const msg = err.response?.data?.message || 'Could not start verification. You can verify later.';
      message.warning(msg);
      setSkipId(true);
    }
  };

  const handleNextStep = async () => {
    if (regStep === 0) {
      try {
        await form.validateFields(['first_name', 'last_name', 'date_of_birth', 'password', 'password_confirmation']);
        setRegStep(1);
      } catch { /* validation errors shown */ }
    } else if (regStep === 1) {
      if (!phoneVerified) { message.warning('Please verify your phone number before continuing.'); return; }
      setRegStep(2);
    } else if (regStep === 2) {
      if (!kycCompleted && !skipId) { message.warning('Complete identity verification or choose "Do it later".'); return; }
      setRegStep(3);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      // Sanitize referral_code — allow pasted referral URL
      let referralCode = values.referral_code ? String(values.referral_code).trim().toUpperCase() : null;
      if (referralCode && referralCode.includes('?')) {
        try {
          const u = new URL(referralCode, window.location.origin);
          const ref = u.searchParams.get('ref') || u.searchParams.get('referral_code') || u.searchParams.get('referral');
          if (ref) referralCode = ref.trim().toUpperCase();
          else if (referralCode.includes('REF=')) referralCode = referralCode.split('REF=')[1].split('&')[0].trim().toUpperCase();
        } catch {}
      }
      if (referralCode) referralCode = referralCode.slice(0, 10);
      setLoading(true);
      await getCsrfCookie();
      await investorRegister({
        registration_token: tokenStr,
        first_name: values.first_name,
        second_name: values.second_name || null,
        last_name: values.last_name,
        date_of_birth: values.date_of_birth?.format('YYYY-MM-DD'),
        phone: values.phone,
        id_type: null,
        address: values.address || null,
        latitude: geoData?.lat ?? null,
        longitude: geoData?.lng ?? null,
        password: values.password,
        password_confirmation: values.password_confirmation,
        referral_code: referralCode || null,
      });
      localStorage.removeItem(storageKey);
      localStorage.removeItem('zig_referral_code');
      setSuccess(true);
    } catch (err: any) {
      if (err.response?.data?.errors) {
        const firstError = Object.values(err.response.data.errors).flat()[0] as string;
        message.error(firstError);
      } else if (err.response?.data?.message) {
        message.error(err.response.data.message);
      } else if (!err.errorFields) {
        message.error('Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (tokenLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <Spin indicator={<LoadingOutlined style={{ fontSize: 40, color: '#6366f1' }} />} tip="Verifying your link..." />
      </div>
    );
  }

  if (tokenError || !tokenData) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <Result
          status="error"
          title="Link Expired or Invalid"
          subTitle="This registration link has expired or is invalid. Please start the registration process again."
          extra={<Button type="primary" size="large" onClick={() => navigate('/investor/register')} style={{ borderRadius: 10, background: '#6366f1' }}>Start Over</Button>}
        />
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ maxWidth: 520, textAlign: 'center', padding: 40 }}>
          <Result
            icon={<CheckCircleFilled style={{ color: '#16a34a', fontSize: 64 }} />}
            title={<span style={{ fontWeight: 700, color: '#1a1a2e' }}>Registration Successful!</span>}
            subTitle={
              <Paragraph style={{ color: '#64748b', fontSize: 15, lineHeight: 1.7, maxWidth: 400, margin: '0 auto' }}>
                Your account has been created and is pending approval. You will receive an email once your account is approved.
              </Paragraph>
            }
            extra={<Button type="primary" size="large" onClick={() => navigate('/investor/login')} style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}>Go to Login</Button>}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="register-container" style={{ minHeight: '100vh', display: 'flex', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 40, overflow: 'auto' }}>
        <div style={{ width: '100%', maxWidth: 560 }}>
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#6366f1', fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>Complete Registration</Text>
          </div>
          <Title level={3} style={{ textAlign: 'center', fontWeight: 700, color: '#1a1a2e', margin: '0 0 4px' }}>Create Your Account</Title>
          <Text style={{ display: 'block', textAlign: 'center', color: '#94a3b8', marginBottom: 24, fontSize: 14 }}>
            Registering as <strong>{tokenData.email}</strong>
          </Text>

          <div className="reg-steps">
            <Steps
              current={regStep}
              size="small"
              style={{ marginBottom: 28 }}
              onChange={(s) => { if (s < regStep) setRegStep(s); }}
              items={[
                { title: 'Personal', icon: <UserOutlined /> },
                { title: 'Phone', icon: <PhoneOutlined /> },
                { title: 'Identity', icon: <IdcardOutlined /> },
                { title: 'Address', icon: <EnvironmentOutlined /> },
              ]}
            />
          </div>

          <Form form={form} layout="vertical" size="large" onValuesChange={persistFormValues}>
            {/* Step 0: Personal Details */}
            <div style={{ display: regStep === 0 ? 'block' : 'none' }}>
              <div className="reg-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                <Form.Item name="first_name" label="First Name" rules={[{ required: true, message: 'Required' }]}>
                  <Input placeholder="First name" />
                </Form.Item>
                <Form.Item name="second_name" label="Middle Name">
                  <Input placeholder="Middle name (optional)" />
                </Form.Item>
                <Form.Item name="last_name" label="Last Name" rules={[{ required: true, message: 'Required' }]}>
                  <Input placeholder="Last name" />
                </Form.Item>
                <Form.Item name="date_of_birth" label="Date of Birth" rules={[{ required: true, message: 'Required' }]}>
                  <DatePicker
                    style={{ width: '100%' }}
                    placeholder="Select date"
                    disabledDate={(d) => d && d.isAfter(new Date())}
                    format="DD/MM/YYYY"
                  />
                </Form.Item>
              </div>
              <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
                <GlobalOutlined style={{ color: '#0284c7', fontSize: 18 }} />
                <span style={{ color: '#0369a1', fontSize: 14 }}>Citizenship: <strong>{tokenData.country}</strong></span>
              </div>
              <div className="reg-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                <Form.Item
                  name="password"
                  label="Password"
                  rules={[
                    { required: true, message: 'Required' },
                    { min: 8, message: 'At least 8 characters' },
                  ]}
                >
                  <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} placeholder="Create password" />
                </Form.Item>
                <Form.Item
                  name="password_confirmation"
                  label="Confirm Password"
                  dependencies={['password']}
                  rules={[
                    { required: true, message: 'Required' },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (!value || getFieldValue('password') === value) return Promise.resolve();
                        return Promise.reject(new Error('Passwords do not match'));
                      },
                    }),
                  ]}
                >
                  <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} placeholder="Confirm password" />
                </Form.Item>
              </div>
              <Form.Item name="referral_code" label="Referral Code" extra="If you were invited, paste the referral link or code. It auto-fills when you use a referral link.">
                <Input placeholder="Enter referral code or paste referral link" maxLength={100} style={{ textTransform: 'uppercase' }} onChange={(e) => {
                  // Allow pasting full URL — extract ?ref= value
                  const v = e.target.value;
                  try {
                    if (v.includes('?')) {
                      const u = new URL(v, window.location.origin);
                      const ref = u.searchParams.get('ref') || u.searchParams.get('referral_code');
                      if (ref) { form.setFieldsValue({ referral_code: ref.trim().toUpperCase() }); return; }
                    }
                  } catch {}
                }} />
              </Form.Item>
            </div>

            {/* Step 1: Phone Verification */}
            <div style={{ display: regStep === 1 ? 'block' : 'none' }}>
              <div style={{ marginBottom: 24 }}>
                <Title level={5} style={{ color: '#1a1a2e', marginBottom: 4 }}>Verify your phone number</Title>
                <Text style={{ color: '#64748b', fontSize: 14 }}>We'll send a 6-digit code to verify your number.</Text>
              </div>
              <Form.Item name="phone" label="Phone Number" rules={[{ required: true, message: 'Required' }]}>
                <Input
                  placeholder="e.g. +254712345678"
                  disabled={phoneVerified}
                  suffix={phoneVerified ? <CheckOutlined style={{ color: '#16a34a' }} /> : null}
                />
              </Form.Item>
              {!phoneVerified && !otpSent && (
                <Button type="primary" onClick={handleSendOtp} loading={otpLoading} style={{ borderRadius: 8, background: '#6366f1', marginBottom: 16 }}>
                  Send Verification Code
                </Button>
              )}
              {otpSent && !phoneVerified && (
                <div>
                  <Form.Item name="otp_code" label="Verification Code" rules={[{ required: true, message: 'Enter the 6-digit code' }, { len: 6, message: 'Enter all 6 digits' }]}>
                    <Input.OTP
                      length={6}
                      autoFocus
                      formatter={(str) => str.replace(/\D/g, '')}
                      style={{ display: 'flex', justifyContent: 'center', gap: 8 }}
                      inputMode="numeric"
                    />
                  </Form.Item>
                  {debugCode && (
                    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 13, color: '#92400e' }}>
                      <strong>Dev mode:</strong> Your code is <strong>{debugCode}</strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 12 }}>
                    <Button type="primary" onClick={handleVerifyOtp} loading={verifyingOtp} style={{ borderRadius: 8, background: '#6366f1' }}>
                      Verify Code
                    </Button>
                    <Button type="link" onClick={handleSendOtp} loading={otpLoading} style={{ color: '#6366f1' }}>
                      Resend Code
                    </Button>
                  </div>
                </div>
              )}
              {phoneVerified && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <CheckCircleFilled style={{ color: '#16a34a', fontSize: 24 }} />
                  <div>
                    <div style={{ fontWeight: 600, color: '#166534', fontSize: 15 }}>Phone Verified</div>
                    <div style={{ color: '#4ade80', fontSize: 13 }}>Your phone number has been verified successfully.</div>
                  </div>
                </div>
              )}
            </div>

            {/* Step 2: Identity & KYC via Sumsub */}
            <div style={{ display: regStep === 2 ? 'block' : 'none' }}>
              {/* KYC Header — Scan, Verify, Comply */}
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 32, marginBottom: 20 }}>
                  {[
                    { icon: <ScanOutlined style={{ fontSize: 22 }} />, label: 'Scan', color: '#6366f1' },
                    { icon: <SafetyCertificateOutlined style={{ fontSize: 22 }} />, label: 'Verify', color: '#0ea5e9' },
                    { icon: <FileProtectOutlined style={{ fontSize: 22 }} />, label: 'Comply', color: '#16a34a' },
                  ].map((item, i) => (
                    <div key={i} style={{ textAlign: 'center' }}>
                      <div style={{ width: 48, height: 48, borderRadius: '50%', background: `${item.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: item.color, margin: '0 auto 6px' }}>
                        {item.icon}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: item.color, textTransform: 'uppercase', letterSpacing: 0.5 }}>{item.label}</div>
                    </div>
                  ))}
                </div>
                <Title level={5} style={{ color: '#1a1a2e', marginBottom: 4 }}>Confirm your identity</Title>
                <Text style={{ color: '#64748b', fontSize: 14 }}>
                  Verify your Driving Licence, National ID Card, or Passport securely with Sumsub.
                </Text>
              </div>

              {/* Completed state */}
              {kycCompleted && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: '24px 20px', textAlign: 'center' }}>
                  <CheckCircleFilled style={{ color: '#16a34a', fontSize: 48, marginBottom: 12 }} />
                  <div style={{ fontWeight: 700, color: '#166534', fontSize: 18, marginBottom: 4 }}>Verification Submitted</div>
                  <div style={{ color: '#4ade80', fontSize: 14 }}>Your documents have been submitted for review. You can continue with registration.</div>
                </div>
              )}

              {/* Not started — show Start button */}
              {!kycStarted && !kycCompleted && !skipId && (
                <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: 14, border: '2px dashed #e2e8f0' }}>
                  <IdcardOutlined style={{ fontSize: 48, color: '#6366f1', marginBottom: 16 }} />
                  <div style={{ fontWeight: 600, color: '#334155', fontSize: 16, marginBottom: 4 }}>Identity Verification</div>
                  <div style={{ color: '#94a3b8', fontSize: 13, marginBottom: 20, maxWidth: 340, margin: '0 auto 20px' }}>
                    You'll be guided through scanning your ID document and taking a selfie for verification.
                  </div>
                  <Button
                    type="primary"
                    size="large"
                    icon={<ScanOutlined />}
                    loading={kycLoading}
                    onClick={launchSumsub}
                    style={{ borderRadius: 10, background: '#6366f1', fontWeight: 600, height: 48, minWidth: 200 }}
                  >
                    Start Verification
                  </Button>
                </div>
              )}

              {/* Sumsub Widget Container */}
              {kycStarted && !kycCompleted && (
                <div
                  id="sumsub-websdk-container"
                  ref={sumsubContainerRef}
                  style={{ minHeight: 400, borderRadius: 14, overflow: 'hidden', border: '1px solid #e2e8f0' }}
                />
              )}

              {/* Do it later */}
              {!kycStarted && !kycCompleted && (
                <div style={{ textAlign: 'center', marginTop: 16 }}>
                  <Button
                    type="link"
                    onClick={() => setSkipId(true)}
                    style={{ color: '#94a3b8', fontWeight: 500, fontSize: 14 }}
                  >
                    Do it later
                  </Button>
                </div>
              )}
              {skipId && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 14px', marginTop: 12, fontSize: 13, color: '#92400e' }}>
                  You can verify your identity later from your profile settings.
                </div>
              )}
            </div>

            {/* Step 3: Address */}
            <div style={{ display: regStep === 3 ? 'block' : 'none' }}>
              <div style={{ marginBottom: 24 }}>
                <Title level={5} style={{ color: '#1a1a2e', marginBottom: 4 }}>Verify your address</Title>
                <Text style={{ color: '#64748b', fontSize: 14 }}>
                  Tap the button below to allow location access. We'll fill in your address instantly.
                </Text>
              </div>
              {!geoData ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: 14, border: '2px dashed #e2e8f0', marginBottom: 20 }}>
                  <EnvironmentOutlined style={{ fontSize: 48, color: '#94a3b8', marginBottom: 16 }} />
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontWeight: 600, color: '#334155', fontSize: 16, marginBottom: 4 }}>Enable Location</div>
                    <div style={{ color: '#94a3b8', fontSize: 13 }}>Allow location access to auto-fill your address</div>
                  </div>
                  <Button
                    type="primary"
                    size="large"
                    icon={<EnvironmentOutlined />}
                    loading={geoLoading}
                    onClick={handleGetLocation}
                    style={{ borderRadius: 10, background: '#6366f1', fontWeight: 600 }}
                  >
                    Turn on Location
                  </Button>
                </div>
              ) : (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: 20, marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <CheckCircleFilled style={{ color: '#16a34a', fontSize: 20 }} />
                    <span style={{ fontWeight: 600, color: '#166534', fontSize: 15 }}>Location Detected</span>
                  </div>
                  <div style={{ color: '#475569', fontSize: 14, lineHeight: 1.6 }}>{geoData.address}</div>
                </div>
              )}
              <Form.Item name="address" label="Address (you can edit)">
                <Input.TextArea rows={2} placeholder="Your address will appear here, or enter manually" />
              </Form.Item>
              <Form.Item name="latitude" hidden><Input /></Form.Item>
              <Form.Item name="longitude" hidden><Input /></Form.Item>
            </div>
          </Form>

          {/* Navigation Buttons */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
            <Button disabled={regStep === 0} onClick={() => setRegStep(s => s - 1)} style={{ borderRadius: 8 }}>Back</Button>
            {regStep < 3 ? (
              <Button type="primary" onClick={handleNextStep} style={{ borderRadius: 8, background: '#6366f1', fontWeight: 600 }}>Next</Button>
            ) : (
              <Button type="primary" onClick={handleSubmit} loading={loading} style={{ borderRadius: 8, background: '#6366f1', fontWeight: 600 }}>Submit Registration</Button>
            )}
          </div>

          <div style={{ textAlign: 'center', marginTop: 24, paddingTop: 16, borderTop: '1px solid #e5e7eb' }}>
            <Text style={{ color: '#94a3b8', fontSize: 14 }}>
              Already have an account?{' '}
              <a onClick={() => navigate('/investor/login')} style={{ color: '#6366f1', fontWeight: 600, cursor: 'pointer' }}>Sign In</a>
            </Text>
          </div>
        </div>
      </div>
      <style>{responsiveCSS}</style>
    </div>
  );
};

const responsiveCSS = `
  @media (max-width: 768px) {
    .register-branding { display: none !important; }
    .register-container > div:nth-child(2) { padding: 24px 16px !important; }
    .reg-steps { display: none !important; }
    .reg-form-grid { grid-template-columns: 1fr !important; }
  }
  @media (max-width: 480px) {
    .register-container > div:nth-child(2) { padding: 16px 12px !important; align-items: flex-start !important; }
  }
  .ant-otp-input {
    width: 48px !important;
    height: 56px !important;
    font-size: 22px !important;
    font-weight: 700 !important;
    border-radius: 10px !important;
    text-align: center;
  }
  @media (max-width: 400px) {
    .ant-otp-input { width: 42px !important; height: 50px !important; font-size: 20px !important; }
  }
`;

const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  return token ? <RegistrationFlow tokenStr={token} /> : <PreRegisterFlow />;
};

export default RegisterPage;
