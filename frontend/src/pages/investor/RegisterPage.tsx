import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Form, Input, Button, Select, Steps, message, Typography, Result, Spin } from 'antd';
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
import { preRegister, createInvestorAccount, verifyRegistrationToken, sendOtp, verifyOtp, investorRegister, getKycAccessToken } from '../../api/investor';
import snsWebSdk from '@sumsub/websdk';
import dayjs from 'dayjs';
import OdometerDatePicker from '../../components/OdometerDatePicker';
import PasswordStrengthMeter from '../../components/PasswordStrengthMeter';
import { getCountryDialCode, buildFullPhone } from '../../utils/countryDialCode';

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
  const [registrationToken, setRegistrationToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [detecting, setDetecting] = useState(true);
  const [pwForm] = Form.useForm();
  const [pwd, setPwd] = useState('');
  const pwdMeetsRequirements = pwd.length >= 8 && /[a-z]/.test(pwd) && /[A-Z]/.test(pwd) && /\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd);
  const canCreateAccount = pwdMeetsRequirements;
  const [accountCreated, setAccountCreated] = useState(false);

  // Capture referral from URL (?ref= or ?referral_code=) and persist
  useEffect(() => {
    const ref = searchParams.get('ref') || searchParams.get('referral_code') || searchParams.get('referral');
    if (ref) localStorage.setItem('zig_referral_code', ref.trim().toUpperCase());
  }, [searchParams]);

  // Auto-detect country of citizenship from IP (user can still change it)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('https://ipapi.co/json/', { headers: { Accept: 'application/json' } });
        if (!res.ok) return;
        const data = await res.json();
        const detected = data?.country_name as string | undefined;
        if (!active || !detected) return;
        setCountry(prev => prev || (COUNTRIES.includes(detected) ? detected : undefined));
      } catch {
        /* ignore — leave empty for manual selection */
      } finally {
        if (active) setDetecting(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // Step 0: country detected + email → create token and go to password step
  const handleProceedToPassword = async () => {
    if (!email || !country) return;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) { message.error('Please enter a valid email address.'); return; }
    try {
      setLoading(true);
      await getCsrfCookie();
      const { data } = await preRegister({ email, country });
      setRegistrationToken(data.registration_token);
      setStep(1);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to continue. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const sanitizeReferralCode = (value: string) => {
    try {
      if (value.includes('?')) {
        const u = new URL(value, window.location.origin);
        const ref = u.searchParams.get('ref') || u.searchParams.get('referral_code');
        if (ref) pwForm.setFieldsValue({ referral_code: ref.trim().toUpperCase() });
      }
    } catch {}
  };

  // Step 1: create password → account created; complete-registration email sent
  const handleCreateAccount = async () => {
    if (!registrationToken) { message.error('Session expired. Please start again.'); return; }
    try {
      const values = await pwForm.validateFields();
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
      await createInvestorAccount({
        registration_token: registrationToken,
        password: values.password,
        referral_code: referralCode || null,
      });
      setAccountCreated(true);
    } catch (err: any) {
      if (err.response?.data?.errors) {
        const firstError = Object.values(err.response.data.errors).flat()[0] as string;
        message.error(firstError);
      } else if (err.response?.data?.message) {
        message.error(err.response.data.message);
      } else if (!err.errorFields) {
        message.error('Failed to create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-container" style={{ minHeight: '100vh', display: 'flex', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      <BrandingPanel />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: 40, overflow: 'auto' }}>
        <div className="register-form-card" style={{ width: '100%', maxWidth: 480 }}>
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#6366f1', fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>
              Investor Registration
            </Text>
          </div>
          <Title level={3} style={{ textAlign: 'center', fontWeight: 700, color: '#1a1a2e', margin: '0 0 4px' }}>
            {step === 0 ? 'Start Your Registration' : accountCreated ? 'Check Your Email' : 'Create Your Password'}
          </Title>
          {step !== 0 && (
            <Text style={{ display: 'block', textAlign: 'center', color: '#94a3b8', marginBottom: 32, fontSize: 14, wordBreak: 'break-all', lineHeight: 1.6 }}>
              {accountCreated ? (
                <>We've sent a complete-registration link to <span style={{ fontWeight: 600, color: '#475569' }}>{email}</span></>
              ) : (
                <>Registering as <span style={{ fontWeight: 600, color: '#475569' }}>{email}</span> — set a password to create your account</>
              )}
            </Text>
          )}

          {step === 0 ? (
            <div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', fontWeight: 600, fontSize: 14, color: '#334155', marginBottom: 8 }}>Country of Citizenship</label>
                <Select
                  showSearch
                  size="large"
                  loading={detecting}
                  open={detecting ? false : undefined}
                  placeholder={detecting ? 'Detecting your country…' : 'Search and select country'}
                  value={country}
                  onChange={setCountry}
                  optionFilterProp="label"
                  filterOption={(input, option) => (option?.label as string).toLowerCase().includes(input.toLowerCase())}
                  options={COUNTRIES.map(c => ({ value: c, label: c }))}
                  style={{ width: '100%' }}
                />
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
                  onPressEnter={handleProceedToPassword}
                />
              </div>
              <Button
                type="primary"
                size="large"
                block
                loading={loading}
                disabled={!country || !email}
                onClick={handleProceedToPassword}
                style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}
              >
                Next
              </Button>
            </div>
          ) : accountCreated ? (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                <MailOutlined style={{ fontSize: 32, color: '#6366f1' }} />
              </div>
              <Text style={{ display: 'block', fontSize: 15, color: '#475569', lineHeight: 1.7 }}>
                Your account has been created! We've sent a link to <strong style={{ color: '#1e293b' }}>{email}</strong>.
                <br />
                Click the link in the email to complete your registration.
              </Text>
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '12px 16px', marginTop: 20, fontSize: 13, color: '#92400e' }}>
                Check your spam/junk folder if you don't see the email.
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <Button
                  type="primary"
                  size="large"
                  block
                  onClick={() => navigate('/investor/login')}
                  style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}
                >
                  Go to Login
                </Button>
              </div>
            </div>
          ) : (
            <Form
                form={pwForm}
                layout="vertical"
                size="large"
                onValuesChange={(changed) => {
                  if ('password' in changed) setPwd(String(changed.password || ''));
                }}
              >
              <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: '12px 16px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
                <GlobalOutlined style={{ color: '#0284c7', fontSize: 18 }} />
                <span style={{ color: '#0369a1', fontSize: 14 }}>Email: <strong>{email}</strong></span>
              </div>
              <Form.Item
                name="password"
                label="Password"
                rules={[
                  { required: true, message: 'Required' },
                  {
                    validator(_, value) {
                      if (!value) return Promise.resolve();
                      const ok = String(value).length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
                      if (ok) return Promise.resolve();
                      return Promise.reject(new Error('Use 8+ characters with uppercase, lowercase, numbers and a special character'));
                    },
                  },
                ]}
              >
                <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} placeholder="Create password" />
              </Form.Item>
              <PasswordStrengthMeter password={pwd} />
              <Form.Item name="referral_code" label="Referral Code" extra="If you were invited, paste the referral link or code.">
                <Input placeholder="Enter referral code or paste referral link" maxLength={100} style={{ textTransform: 'uppercase' }} onChange={(e) => sanitizeReferralCode(e.target.value)} />
              </Form.Item>
              <div className="reg-inline-actions" style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 12 }}>
                <Button size="large" onClick={() => setStep(0)} style={{ borderRadius: 10, height: 48 }}>Back</Button>
                <Button
                  type="primary"
                  size="large"
                  block
                  loading={loading}
                  disabled={!canCreateAccount}
                  onClick={handleCreateAccount}
                  style={{ borderRadius: 10, height: 48, fontWeight: 600, background: '#6366f1' }}
                >
                  Create Account
                </Button>
              </div>
              {!canCreateAccount && pwd && (
                <div style={{ marginTop: 12, fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>
                  Complete all requirements above to create your account
                </div>
              )}
            </Form>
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

  const oDial = tokenData ? getCountryDialCode(tokenData.country) : '';

  // Phone OTP state
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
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
    if (resendCountdown > 0) return;
    const dial = tokenData ? getCountryDialCode(tokenData.country) : '';
    const phone = buildFullPhone(dial, form.getFieldValue('phone') || '');
    if (!phone) { message.error('Please enter your phone number.'); return; }
    try {
      setOtpLoading(true);
      const res = await sendOtp(phone);
      setOtpSent(true);
      setResendCountdown(60);
      if (res.data.debug_code) setDebugCode(res.data.debug_code);
      message.success('Verification code sent!');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Failed to send code.');
    } finally {
      setOtpLoading(false);
    }
  };

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const t = setTimeout(() => setResendCountdown(v => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCountdown]);

  useEffect(() => { if (phoneVerified) setResendCountdown(0); }, [phoneVerified]);

  useEffect(() => {
    if (!otpSent || phoneVerified) return;
    // @ts-ignore
    if (!('OTPCredential' in window) || !navigator.credentials) return;
    const ac = new AbortController();
    // @ts-ignore
    navigator.credentials.get({ otp: { transport: ['sms'] }, signal: ac.signal } as any)
      .then((otp: any) => { if (otp && otp.code) { form.setFieldsValue({ otp_code: otp.code }); message.info('Code auto-filled from SMS'); } })
      .catch((e: any) => { if (e?.name !== 'AbortError') console.debug('WebOTP timeout', e); });
    return () => ac.abort();
  }, [otpSent, phoneVerified, form]);

  const handleVerifyOtp = async () => {
    const dial = tokenData ? getCountryDialCode(tokenData.country) : '';
    const phone = buildFullPhone(dial, form.getFieldValue('phone') || '');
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
        await form.validateFields(['first_name', 'last_name', 'date_of_birth', 'password']);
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
        second_name: null,
        last_name: values.last_name,
        date_of_birth: values.date_of_birth?.format('YYYY-MM-DD'),
        phone: values.phone ? buildFullPhone(oDial, values.phone) : undefined,
        id_type: null,
        address: values.address || null,
        latitude: geoData?.lat ?? null,
        longitude: geoData?.lng ?? null,
        password: values.password,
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
        <div className="register-form-card" style={{ width: '100%', maxWidth: 560 }}>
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
            {/* Step 0: Personal Details - vertical without middle name */}
            <div style={{ display: regStep === 0 ? 'block' : 'none' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                <div className="reg-name-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Form.Item name="first_name" label="First Name" rules={[{ required: true, message: 'Required' }]}>
                    <Input placeholder="First name" />
                  </Form.Item>
                  <Form.Item name="last_name" label="Last Name" rules={[{ required: true, message: 'Required' }]}>
                    <Input placeholder="Last name" />
                  </Form.Item>
                </div>
                <Form.Item name="date_of_birth" label="Date of Birth" rules={[{ required: true, message: 'Please select your date of birth' }, { validator: (_:unknown, v:dayjs.Dayjs)=>{ if(!v) return Promise.resolve(); if(!dayjs.isDayjs(v)||!v.isValid()) return Promise.reject(new Error('Invalid date')); if(v.isAfter(dayjs(),'day')) return Promise.reject(new Error('Cannot be in future')); return Promise.resolve(); } }]}>
                  <OdometerDatePicker />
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
                  className="reg-phone-input"
                  placeholder={oDial ? 'XXX XXX XXX' : '+254 XXX XXX XXX'}
                  disabled={phoneVerified}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  prefix={oDial ? <span className="reg-phone-code">{oDial}</span> : undefined}
                  suffix={phoneVerified ? <span className="reg-phone-check"><CheckOutlined style={{ color: '#16a34a' }} /></span> : null}
                />
              </Form.Item>
              {!phoneVerified && !otpSent && (
                <Button type="primary" onClick={handleSendOtp} loading={otpLoading} style={{ borderRadius: 8, background: '#6366f1', marginBottom: 16 }}>
                  Verify Phone
                </Button>
              )}
              {otpSent && !phoneVerified && (
                <div>
                  <Form.Item name="otp_code" label="Verification Code" rules={[{ required: true, message: 'Enter the 6-digit code' }, { len: 6, message: 'Enter all 6 digits' }]}>
                    {/* @ts-ignore autocomplete for WebOTP */}
                    <Input.OTP
                      length={6}
                      autoFocus
                      formatter={(str) => str.replace(/\D/g, '')}
                      style={{ display: 'flex', justifyContent: 'center', gap: 8 }}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                    />
                  </Form.Item>
                  <input type="text" inputMode="numeric" autoComplete="one-time-code" name="otp_code" style={{ position: 'absolute', opacity: 0, height: 0, width: 0, pointerEvents: 'none' }} aria-hidden tabIndex={-1} onChange={e => { const v = e.target.value.replace(/\D/g,'').slice(0,6); if(v.length===6) form.setFieldsValue({otp_code: v}); }} />
                  {debugCode && (
                    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 13, color: '#92400e' }}>
                      <strong>Dev mode:</strong> Your code is <strong>{debugCode}</strong>
                    </div>
                  )}
                  <div className="reg-otp-actions" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Button type="primary" onClick={handleVerifyOtp} loading={verifyingOtp} style={{ borderRadius: 8, background: '#6366f1' }}>
                      Verify Code
                    </Button>
                    <Button type="link" onClick={handleSendOtp} loading={otpLoading} disabled={resendCountdown > 0} style={{ color: resendCountdown > 0 ? '#94a3b8' : '#6366f1', padding: 0 }}>
                      {resendCountdown > 0 ? `Resend in ${String(Math.floor(resendCountdown/60)).padStart(1,'0')}:${String(resendCountdown%60).padStart(2,'0')}` : 'Resend Code'}
                    </Button>
                  </div>
                  <div style={{ marginTop: 8, fontSize: 12, color: resendCountdown > 0 ? '#64748b' : '#94a3b8' }}>
                    {resendCountdown > 0 ? `You can request a new code in ${resendCountdown}s` : "Didn't receive the code? Tap Resend"}
                    <span style={{ display: 'block', marginTop: 4, color: '#94a3b8', fontSize: 11 }}>On Android/Chrome the code can auto-fill from your SMS.</span>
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
          <div className="register-nav" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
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
  /* ── Base (PC) ───────────────────────────── */
  .register-form-card { max-width: 560px !important; margin: 0 auto !important; }
  .register-form-card .ant-form-item { margin-bottom: 20px !important; }
  .register-form-card .ant-form-item-label > label { font-size: 14px !important; color: #475569 !important; font-weight: 500 !important; }
  .register-form-card .ant-input,
  .register-form-card .ant-input-affix-wrapper,
  .register-form-card .ant-input-number,
  .register-form-card .ant-picker,
  .register-form-card .ant-input-group-addon { font-size: 15px !important; border-radius: 10px !important; }
  .register-form-card .ant-input-group { width: 100% !important; }
  .register-form-card .ant-input-group-addon { border-radius: 10px 0 0 10px !important; }
  .reg-name-row { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 16px !important; }
  .reg-inline-actions { display: grid !important; grid-template-columns: 1fr 1.6fr !important; gap: 12px !important; }
  .reg-inline-actions > .ant-btn { height: 48px !important; border-radius: 10px !important; font-weight: 600 !important; }
  .reg-phone-input.ant-input-affix-wrapper { display: flex !important; align-items: center !important; }
  .reg-phone-code { font-weight: 600 !important; font-size: 16px !important; color: #334155 !important; margin-right: 8px !important; padding-right: 10px !important; border-right: 1px solid #e2e8f0 !important; line-height: 1 !important; }
  .reg-phone-check.ant-input-suffix { margin-left: 8px !important; }
  .reg-otp-actions { display: flex !important; align-items: center !important; flex-wrap: wrap !important; gap: 12px !important; }
  .register-nav { display: flex !important; justify-content: space-between !important; align-items: center !important; gap: 12px !important; margin-top: 20px !important; padding-top: 16px !important; border-top: 1px solid #eef2f7 !important; }
  .register-nav > .ant-btn { min-width: 120px !important; height: 44px !important; border-radius: 10px !important; font-weight: 600 !important; font-size: 15px !important; }
  .ant-otp-input { width: 48px !important; height: 56px !important; font-size: 22px !important; font-weight: 700 !important; border-radius: 10px !important; text-align: center !important; }

  /* ── ≤ 1024px (loose tablet/laptop) ───────── */
  @media (max-width: 1024px) {
    .register-branding { flex-basis: 32% !important; }
  }

  /* ── ≤ 768px (tablet / large phone) ──────── */
  @media (max-width: 768px) {
    html, body { overflow-x: hidden !important; }
    .register-branding { display: none !important; }
    .register-container { display: block !important; min-height: 100dvh !important; }
    .register-container > div:nth-child(2) { padding: 24px 16px !important; display: block !important; width: 100% !important; max-width: 100% !important; box-sizing: border-box !important; overflow: visible !important; }
    .register-form-card { max-width: 100% !important; width: 100% !important; box-sizing: border-box !important; }
    .reg-steps { display: none !important; }
    .reg-name-row { grid-template-columns: 1fr 1fr !important; gap: 14px !important; }
    .register-form-card .ant-input,
    .register-form-card .ant-input-affix-wrapper,
    .register-form-card .ant-input-number,
    .register-form-card .ant-picker { min-height: 46px !important; font-size: 16px !important; }
    .register-form-card .ant-input-group-addon { min-height: 46px !important; padding: 0 12px !important; font-size: 15px !important; }
    .register-form-card .ant-btn:not(.ant-btn-link):not(.ant-btn-background-ghost):not([disabled]) { height: 46px !important; }
    .register-nav > .ant-btn { flex: 1 1 auto !important; min-width: 0 !important; height: 48px !important; }
    .ant-otp-input { width: 44px !important; height: 50px !important; font-size: 20px !important; }
    .odo-picker { padding: 10px 8px !important; border-radius: 10px !important; }
    .odo-wheels { gap: 4px !important; }
    .odo-wheels .odo-item { font-size: 13px !important; }
    .odo-wheels > div > div:first-child { font-size: 11px !important; letter-spacing: 0.2px !important; }
    .odo-hint { font-size: 11px !important; }
    .odo-summary { font-size: 11px !important; }
  }

  /* ── ≤ 480px (mobile) ────────────────────── */
  @media (max-width: 480px) {
    .register-container > div:nth-child(2) { padding: 16px 14px !important; }
    .reg-name-row { grid-template-columns: 1fr !important; gap: 0 !important; }
    .reg-inline-actions { grid-template-columns: 1fr !important; gap: 10px !important; }
    .reg-inline-actions > .ant-btn { width: 100% !important; height: 46px !important; }
    .register-form-card .ant-form-item-label > label { font-size: 13px !important; }
    .register-form-card .ant-input,
    .register-form-card .ant-input-affix-wrapper,
    .register-form-card .ant-input-number,
    .register-form-card .ant-picker { min-height: 44px !important; font-size: 16px !important; }
    .register-form-card .ant-input-group-addon { min-height: 44px !important; font-size: 15px !important; padding: 0 10px !important; }
    .register-form-card .ant-btn:not(.ant-btn-link):not(.ant-btn-background-ghost):not([disabled]) { height: 44px !important; }
    .register-nav > .ant-btn { height: 46px !important; font-size: 15px !important; }
    .reg-otp-actions { flex-direction: column !important; align-items: stretch !important; gap: 8px !important; }
    .reg-otp-actions .ant-btn-link { width: auto !important; text-align: center !important; }
    .ant-otp-input { width: 42px !important; height: 48px !important; font-size: 18px !important; }
    .odo-wheels .odo-item { font-size: 12px !important; }
    .odo-wheels > div > div:first-child { font-size: 10px !important; }
    .odo-hint { font-size: 10px !important; }
    .odo-summary { font-size: 10px !important; }
  }

  /* ── ≤ 400px (small phone) ───────────────── */
  @media (max-width: 400px) {
    .register-container > div:nth-child(2) { padding: 12px 12px !important; }
    .register-form-card .ant-input,
    .register-form-card .ant-input-affix-wrapper,
    .register-form-card .ant-input-number,
    .register-form-card .ant-picker { min-height: 42px !important; }
    .register-form-card .ant-btn:not(.ant-btn-link):not(.ant-btn-background-ghost):not([disabled]) { height: 42px !important; font-size: 14px !important; }
    .register-nav { gap: 8px !important; }
    .register-nav > .ant-btn { height: 44px !important; font-size: 14px !important; }
    .ant-otp-input { width: 38px !important; height: 44px !important; font-size: 17px !important; }
    .odo-wheels .odo-item { font-size: 11px !important; }
    .odo-wheels > div > div:first-child { font-size: 9px !important; }
  }

  /* ── ≤ 360px (tiny phone) ────────────────── */
  @media (max-width: 360px) {
    .ant-otp-input { width: 34px !important; height: 40px !important; font-size: 16px !important; }
    .register-container > div:nth-child(2) > div { box-sizing: border-box !important; }
  }
`;

const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  return token ? <RegistrationFlow tokenStr={token} /> : <PreRegisterFlow />;
};

export default RegisterPage;
