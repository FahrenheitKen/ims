import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Form, Input, Button, Steps, message, Typography, Spin, Result } from 'antd';
import {
  UserOutlined,
  PhoneOutlined,
  IdcardOutlined,
  EnvironmentOutlined,
  CheckCircleFilled,
  LoadingOutlined,
  CheckOutlined,
  ScanOutlined,
  SafetyCertificateOutlined,
  FileProtectOutlined,
  GlobalOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { getCsrfCookie } from '../../api/client';
import { sendOtp, verifyOtp, completeInvestorProfile, getKycAuthToken } from '../../api/investor';
import { useAuth } from '../../contexts/AuthContext';
import { isRegistrationIncomplete, getIncompleteStep } from '../../utils/registration';
import { getCountryDialCode, buildFullPhone, stripLeadingDialCode } from '../../utils/countryDialCode';
import snsWebSdk from '@sumsub/websdk';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;

import OdometerDatePicker from '../../components/OdometerDatePicker';

const CompleteRegistrationPage: React.FC = () => {
  const navigate = useNavigate();
  const { investorUser, checkInvestorAuth, loading: authLoading } = useAuth();
  const [form] = Form.useForm();
  const [regStep, setRegStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Phone
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [debugCode, setDebugCode] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);

  // KYC
  const [skipId, setSkipId] = useState(false);
  const [kycStarted, setKycStarted] = useState(false);
  const [kycCompleted, setKycCompleted] = useState(false);
  const [kycLoading, setKycLoading] = useState(false);
  const sumsubContainerRef = useRef<HTMLDivElement>(null);

  // Geo
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoData, setGeoData] = useState<{ lat: number; lng: number; address: string } | null>(null);

  const investor = investorUser;

  // Auto-infer dialing code from detected country of citizenship
  const [dialCode, setDialCode] = useState('');
  useEffect(() => {
    setDialCode(getCountryDialCode(investor?.country));
  }, [investor?.country]);

  // Fetch / refresh investor and determine starting step
  useEffect(() => {
    const init = async () => {
      try {
        await checkInvestorAuth();
      } catch {}
      setInitialLoading(false);
    };
    if (authLoading) return;
    if (!investorUser) {
      init();
    } else {
      setInitialLoading(false);
    }
  }, [authLoading]);

  useEffect(() => {
    if (!investor) return;
    // Redirect if already complete
    if (!isRegistrationIncomplete(investor)) {
      // already complete -> go to dashboard
      // don't auto-redirect if user explicitly visited to view? but requirement is to only redirect incomplete, so complete stays?
      // we stay on page but show success? For now redirect
      // navigate('/investor', { replace: true });
    } else {
      const step = getIncompleteStep(investor);
      setRegStep(step);
      // prefill
      const fv: any = {};
      if (investor.first_name) fv.first_name = investor.first_name;
      if (investor.last_name) fv.last_name = investor.last_name;
      if (investor.date_of_birth) {
        const d = dayjs(investor.date_of_birth);
        if (d.isValid()) fv.date_of_birth = d;
      }
      if (investor.phone) {
        fv.phone = stripLeadingDialCode(getCountryDialCode(investor.country), investor.phone);
        // if phone already verified flag in backend, consider verified
        if ((investor as any).phone_verified) setPhoneVerified(true);
      }
      if (investor.address) fv.address = investor.address;
      form.setFieldsValue(fv);
      if (investor.latitude && investor.longitude) {
        setGeoData({ lat: Number(investor.latitude), lng: Number(investor.longitude), address: investor.address || '' });
      }
    }
  }, [investor, form]);

  // If not logged in after auth check, redirect to login
  useEffect(() => {
    if (!initialLoading && !authLoading && !investor) {
      navigate('/investor/login', { replace: true });
    }
  }, [initialLoading, authLoading, investor, navigate]);

  const handleSendOtp = async () => {
    if (resendCountdown > 0) return;
    const phone = buildFullPhone(dialCode, form.getFieldValue('phone') || '');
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

  // Countdown timer for resend
  useEffect(() => {
    if (resendCountdown <= 0) return;
    const t = setTimeout(() => setResendCountdown(v => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCountdown]);

  useEffect(() => {
    if (phoneVerified) setResendCountdown(0);
  }, [phoneVerified]);

  // WebOTP API - allow Chrome/browser to auto-read SMS on mobile
  useEffect(() => {
    if (!otpSent || phoneVerified) return;
    // @ts-ignore - OTPCredential is not in TS lib yet
    if (!('OTPCredential' in window) || !navigator.credentials) return;
    const ac = new AbortController();
    // @ts-ignore
    navigator.credentials.get({ otp: { transport: ['sms'] }, signal: ac.signal } as any)
      .then((otp: any) => {
        if (otp && otp.code) {
          form.setFieldsValue({ otp_code: otp.code });
          message.info('Code auto-filled from SMS');
        }
      })
      .catch((e: any) => {
        if (e?.name !== 'AbortError') console.debug('WebOTP not available or timed out', e);
      });
    return () => ac.abort();
  }, [otpSent, phoneVerified, form]);

  const handleVerifyOtp = async () => {
    const phone = buildFullPhone(dialCode, form.getFieldValue('phone') || '');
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
    if (!navigator.geolocation) { message.warning('Geolocation not supported. Please enter address manually.'); return; }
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
        try {
          const ipRes = await fetch('https://ipapi.co/json/');
          if (ipRes.ok) {
            const ipData = await ipRes.json();
            if (ipData.latitude && ipData.longitude) {
              const addr = [ipData.city, ipData.region, ipData.country_name].filter(Boolean).join(', ') || `${ipData.latitude}, ${ipData.longitude}`;
              setGeoData({ lat: Number(ipData.latitude), lng: Number(ipData.longitude), address: addr });
              form.setFieldsValue({ address: addr, latitude: Number(ipData.latitude), longitude: Number(ipData.longitude) });
              message.success('Location approximated from IP.');
              setGeoLoading(false);
              return;
            }
          }
        } catch {}
        let msg = 'You can enter your address manually.';
        if (err?.code === 1) msg = 'Location permission denied. Enter address manually.';
        message.info(msg);
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [form]);

  const launchSumsub = async () => {
    setKycLoading(true);
    try {
      // Use authenticated KYC token
      const res = await getKycAuthToken();
      const accessToken = res.data.token;
      setKycStarted(true);
      setKycLoading(false);
      setTimeout(() => {
        if (!sumsubContainerRef.current) return;
        const instance = snsWebSdk
          .init(accessToken, async () => {
            const refreshRes = await getKycAuthToken();
            return refreshRes.data.token;
          })
          .withConf({ lang: 'en' })
          .withOptions({ addViewportTag: false })
          .on('idCheck.onStepCompleted', (payload: any) => console.log('Sumsub step', payload))
          .on('idCheck.applicantStatus', (payload: any) => {
            if (payload?.reviewStatus === 'completed' || payload?.reviewStatus === 'pending') setKycCompleted(true);
          })
          .on('idCheck.onError', (error: any) => {
            console.error('Sumsub error', error);
            message.error('Verification error. Try again.');
          })
          .build();
        instance.launch('#sumsub-websdk-container');
      }, 200);
    } catch (err: any) {
      setKycLoading(false);
      message.warning(err.response?.data?.message || 'Could not start verification. You can verify later.');
      setSkipId(true);
    }
  };

  const handleNextStep = async () => {
    if (regStep === 0) {
      try {
        await form.validateFields(['first_name', 'last_name', 'date_of_birth']);
        const v = form.getFieldsValue(['first_name', 'last_name', 'date_of_birth']);
        setLoading(true);
        await getCsrfCookie();
        await completeInvestorProfile({
          first_name: v.first_name,
          last_name: v.last_name,
          date_of_birth: v.date_of_birth?.format ? v.date_of_birth.format('YYYY-MM-DD') : v.date_of_birth,
        });
        await checkInvestorAuth();
        message.success('Personal details saved');
        setRegStep(1);
      } catch (e: any) {
        if (e.response?.data?.message) message.error(e.response.data.message);
      } finally { setLoading(false); }
    } else if (regStep === 1) {
      if (!phoneVerified) { message.warning('Please verify your phone number before continuing.'); return; }
      const phone = buildFullPhone(dialCode, form.getFieldValue('phone') || '');
      try {
        setLoading(true);
        await getCsrfCookie();
        await completeInvestorProfile({ phone });
        await checkInvestorAuth();
        setRegStep(2);
      } catch (e: any) { message.error(e.response?.data?.message || 'Failed to save phone'); } finally { setLoading(false); }
    } else if (regStep === 2) {
      if (!kycCompleted && !skipId) { message.warning('Complete verification or choose Do it later.'); return; }
      setRegStep(3);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);
      await getCsrfCookie();
      await completeInvestorProfile({
        first_name: values.first_name || undefined,
        last_name: values.last_name || undefined,
        date_of_birth: values.date_of_birth?.format ? values.date_of_birth.format('YYYY-MM-DD') : values.date_of_birth,
        phone: values.phone ? buildFullPhone(dialCode, values.phone) : undefined,
        address: values.address || null,
        latitude: geoData?.lat ?? null,
        longitude: geoData?.lng ?? null,
      });
      await checkInvestorAuth();
      setSuccess(true);
      message.success('Registration completed!');
      setTimeout(() => navigate('/investor'), 1500);
    } catch (err: any) {
      if (err.response?.data?.errors) {
        const firstError = Object.values(err.response.data.errors).flat()[0] as string;
        message.error(firstError);
      } else if (err.response?.data?.message) message.error(err.response.data.message);
      else if (!err.errorFields) message.error('Failed to complete registration');
    } finally { setLoading(false); }
  };

  if (initialLoading || authLoading) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spin indicator={<LoadingOutlined style={{ fontSize: 40, color: '#6366f1' }} />} tip="Loading..." /></div>;
  }

  if (!investor) return null;

  // If already complete, show success and redirect
  if (!isRegistrationIncomplete(investor) && !success) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <Result
          status="success"
          title="Registration Complete"
          subTitle="Your profile is already complete. Redirecting to dashboard..."
          extra={<Button type="primary" onClick={() => navigate('/investor')} style={{ background: '#6366f1' }}>Go to Dashboard</Button>}
        />
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <Result
          icon={<CheckCircleFilled style={{ color: '#16a34a', fontSize: 64 }} />}
          title="Registration Completed!"
          subTitle={<Paragraph style={{ color: '#64748b' }}>Your profile is now complete. You will be redirected to your dashboard.</Paragraph>}
          extra={<Button type="primary" onClick={() => navigate('/investor')} style={{ background: '#6366f1' }}>Go to Dashboard</Button>}
        />
      </div>
    );
  }

  return (
    <div className="complete-reg-root" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', fontFamily: "'Inter',sans-serif", background: '#f8fafc' }}>
      <div className="complete-reg-outer" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, overflow: 'auto' }}>
        <div className="complete-reg-card" style={{ width: '100%', maxWidth: 640, background: '#fff', borderRadius: 16, padding: 32, boxShadow: '0 4px 24px rgba(0,0,0,0.06)', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <Text style={{ color: '#6366f1', fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>Complete Registration</Text>
          </div>
          <Title level={3} style={{ textAlign: 'center', marginBottom: 4 }}>Finish Your Profile</Title>
          <Text style={{ display: 'block', textAlign: 'center', color: '#94a3b8', marginBottom: 24, wordBreak: 'break-all', lineHeight: 1.6 }}>
            Welcome <strong style={{ color: '#475569' }}>{investor.email}</strong> — please complete the remaining steps to access your dashboard.
          </Text>

          <Steps className="complete-steps" current={regStep} size="small" style={{ marginBottom: 28 }} items={[
            { title: 'Personal', icon: <UserOutlined /> },
            { title: 'Phone', icon: <PhoneOutlined /> },
            { title: 'Identity', icon: <IdcardOutlined /> },
            { title: 'Address', icon: <EnvironmentOutlined /> },
          ]} />

          <Form form={form} layout="vertical" size="large">
            <div style={{ display: regStep === 0 ? 'block' : 'none' }}>
              <div className="reg-citizenship" style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
                <GlobalOutlined style={{ color: '#0284c7' }} />
                <span style={{ color: '#0369a1', fontSize: 14 }}>Citizenship: <strong>{investor.country}</strong></span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                <div className="reg-name-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                  <Form.Item name="first_name" label="First Name" rules={[{ required: true, message: 'Required' }]}><Input placeholder="First name" /></Form.Item>
                  <Form.Item name="last_name" label="Last Name" rules={[{ required: true, message: 'Required' }]}><Input placeholder="Last name" /></Form.Item>
                </div>
                <Form.Item
                  name="date_of_birth"
                  label="Date of Birth"
                  rules={[
                    { required: true, message: 'Please select your date of birth' },
                    {
                      validator: (_: unknown, v: dayjs.Dayjs) => {
                        if (!v) return Promise.resolve();
                        if (!dayjs.isDayjs(v) || !v.isValid()) return Promise.reject(new Error('Invalid date'));
                        if (v.isAfter(dayjs(), 'day')) return Promise.reject(new Error('Date of birth cannot be in the future'));
                        return Promise.resolve();
                      },
                    },
                  ]}
                >
                  <OdometerDatePicker />
                </Form.Item>
              </div>
            </div>

            <div style={{ display: regStep === 1 ? 'block' : 'none' }}>
              <Title level={5} style={{ marginBottom: 4 }}>Verify your phone number</Title>
              <Text style={{ color: '#64748b' }}>We'll send a 6-digit code to verify your number.</Text>
              <Form.Item name="phone" label="Phone Number" rules={[{ required: true, message: 'Required' }]} style={{ marginTop: 16 }}>
                <Input
                  className="reg-phone-input"
                  placeholder={dialCode ? 'XXX XXX XXX' : '+254 XXX XXX XXX'}
                  disabled={phoneVerified}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  prefix={dialCode ? <span className="reg-phone-code">{dialCode}</span> : undefined}
                  suffix={phoneVerified ? <span className="reg-phone-check"><CheckOutlined style={{ color: '#16a34a' }} /></span> : null}
                />
              </Form.Item>
              {!phoneVerified && !otpSent && (
                <Button type="primary" className="reg-action-btn" onClick={handleSendOtp} loading={otpLoading} style={{ background: '#6366f1', marginBottom: 16 }}>Verify Phone</Button>
              )}
              {otpSent && !phoneVerified && (
                <div>
                  <Form.Item name="otp_code" label="Verification Code" rules={[{ required: true, message: 'Enter code' }, { len: 6, message: '6 digits' }]}>
                    {/* @ts-ignore - autocomplete for WebOTP */}
                    <Input.OTP length={6} formatter={(str) => str.replace(/\D/g, '')} inputMode="numeric" autoComplete="one-time-code" />
                  </Form.Item>
                  {/* Hidden input to reliably trigger WebOTP autofill on Chrome/Android */}
                  <input type="text" inputMode="numeric" autoComplete="one-time-code" name="otp_code" style={{ position: 'absolute', opacity: 0, height: 0, width: 0, pointerEvents: 'none' }} aria-hidden tabIndex={-1} onChange={e => { const v = e.target.value.replace(/\D/g,'').slice(0,6); if(v.length===6) form.setFieldsValue({otp_code: v}); }} />
                  {debugCode && <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 12px', marginBottom: 12, fontSize: 13, color: '#92400e' }}><strong>Dev mode:</strong> Your code is <strong>{debugCode}</strong></div>}
                  <div className="reg-otp-actions" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Button type="primary" className="reg-action-btn" onClick={handleVerifyOtp} loading={verifyingOtp} style={{ background: '#6366f1' }}>Verify Code</Button>
                    <Button type="link" onClick={handleSendOtp} loading={otpLoading} disabled={resendCountdown > 0} style={{ color: resendCountdown > 0 ? '#94a3b8' : '#6366f1', padding: 0 }}>
                      {resendCountdown > 0 ? `Resend in ${String(Math.floor(resendCountdown/60)).padStart(1,'0')}:${String(resendCountdown%60).padStart(2,'0')}` : 'Resend Code'}
                    </Button>
                  </div>
                  <div style={{ marginTop: 8, fontSize: 12, color: resendCountdown > 0 ? '#64748b' : '#94a3b8' }}>
                    {resendCountdown > 0 ? `You can request a new code in ${resendCountdown}s` : "Didn't receive the code? Tap Resend"}
                  </div>
                </div>
              )}
              {phoneVerified && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
                  <CheckCircleFilled style={{ color: '#16a34a', fontSize: 24 }} />
                  <div><div style={{ fontWeight: 600, color: '#166534' }}>Phone Verified</div><div style={{ color: '#4ade80', fontSize: 13 }}>Your phone number is verified.</div></div>
                </div>
              )}
            </div>

            <div style={{ display: regStep === 2 ? 'block' : 'none' }}>
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div className="reg-kyc-icons" style={{ display: 'flex', justifyContent: 'center', gap: 32, marginBottom: 20 }}>
                  {[
                    { icon: <ScanOutlined style={{ fontSize: 22 }} />, label: 'Scan', color: '#6366f1' },
                    { icon: <SafetyCertificateOutlined style={{ fontSize: 22 }} />, label: 'Verify', color: '#0ea5e9' },
                    { icon: <FileProtectOutlined style={{ fontSize: 22 }} />, label: 'Comply', color: '#16a34a' },
                  ].map((item, i) => (
                    <div key={i} style={{ textAlign: 'center' }}>
                      <div style={{ width: 48, height: 48, borderRadius: '50%', background: `${item.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: item.color, margin: '0 auto 6px' }}>{item.icon}</div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: item.color, textTransform: 'uppercase', letterSpacing: 0.5 }}>{item.label}</div>
                    </div>
                  ))}
                </div>
                <Title level={5} style={{ marginBottom: 4 }}>Confirm your identity</Title>
                <Text style={{ color: '#64748b' }}>Verify your ID securely with Sumsub.</Text>
              </div>
              {kycCompleted && (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: '24px 20px', textAlign: 'center' }}>
                  <CheckCircleFilled style={{ color: '#16a34a', fontSize: 48, marginBottom: 12 }} />
                  <div style={{ fontWeight: 700, color: '#166534' }}>Verification Submitted</div>
                  <div style={{ color: '#4ade80', fontSize: 14 }}>You can continue.</div>
                </div>
              )}
              {!kycStarted && !kycCompleted && !skipId && (
                <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: 14, border: '2px dashed #e2e8f0' }}>
                  <IdcardOutlined style={{ fontSize: 48, color: '#6366f1', marginBottom: 16 }} />
                  <div style={{ fontWeight: 600, color: '#334155', marginBottom: 4 }}>Identity Verification</div>
                  <div style={{ color: '#94a3b8', fontSize: 13, marginBottom: 20, maxWidth: 340, margin: '0 auto 20px' }}>Scan your ID and take a selfie.</div>
                  <Button type="primary" size="large" className="reg-action-btn" icon={<ScanOutlined />} loading={kycLoading} onClick={launchSumsub} style={{ background: '#6366f1', fontWeight: 600, height: 48, minWidth: 200 }}>Start Verification</Button>
                </div>
              )}
              {kycStarted && !kycCompleted && <div id="sumsub-websdk-container" ref={sumsubContainerRef} style={{ minHeight: 400, borderRadius: 14, overflow: 'hidden', border: '1px solid #e2e8f0' }} />}
              {!kycStarted && !kycCompleted && (
                <div style={{ textAlign: 'center', marginTop: 16 }}><Button type="link" onClick={() => setSkipId(true)} style={{ color: '#94a3b8' }}>Do it later</Button></div>
              )}
              {skipId && <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 14px', marginTop: 12, fontSize: 13, color: '#92400e' }}>You can verify later from profile settings.</div>}
            </div>

            <div style={{ display: regStep === 3 ? 'block' : 'none' }}>
              <Title level={5} style={{ marginBottom: 4 }}>Verify your address</Title>
              <Text style={{ color: '#64748b' }}>Allow location access to auto-fill your address.</Text>
              {!geoData ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: 14, border: '2px dashed #e2e8f0', marginBottom: 20, marginTop: 16 }}>
                  <EnvironmentOutlined style={{ fontSize: 48, color: '#94a3b8', marginBottom: 16 }} />
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontWeight: 600, color: '#334155' }}>Enable Location</div>
                    <div style={{ color: '#94a3b8', fontSize: 13 }}>Allow location access</div>
                  </div>
                  <Button type="primary" size="large" className="reg-action-btn" icon={<EnvironmentOutlined />} loading={geoLoading} onClick={handleGetLocation} style={{ background: '#6366f1', fontWeight: 600 }}>Turn on Location</Button>
                </div>
              ) : (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: 20, marginBottom: 20, marginTop: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}><CheckCircleFilled style={{ color: '#16a34a', fontSize: 20 }} /><span style={{ fontWeight: 600, color: '#166534' }}>Location Detected</span></div>
                  <div style={{ color: '#475569', fontSize: 14 }}>{geoData.address}</div>
                </div>
              )}
              <Form.Item name="address" label="Address (you can edit)"><Input.TextArea rows={2} placeholder="Your address will appear here, or enter manually" /></Form.Item>
              <Form.Item name="latitude" hidden><Input /></Form.Item>
              <Form.Item name="longitude" hidden><Input /></Form.Item>
            </div>
          </Form>

          <div className="complete-reg-nav" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20, background: '#fff', padding: '12px 0', zIndex: 5 }}>
            <Button disabled={regStep === 0} onClick={() => setRegStep(s => s - 1)} style={{ borderRadius: 8 }}>Back</Button>
            {regStep < 3 ? (
              <Button type="primary" onClick={handleNextStep} loading={loading} style={{ background: '#6366f1', fontWeight: 600, borderRadius: 8 }}>Next</Button>
            ) : (
              <Button type="primary" onClick={handleSubmit} loading={loading} style={{ background: '#6366f1', fontWeight: 600, borderRadius: 8 }}>Submit Registration</Button>
            )}
          </div>
        </div>
      </div>
      <style>{completeResponsiveCSS}</style>
    </div>
  );
};

const completeResponsiveCSS = `
  /* ── Base (PC) ───────────────────────────── */
  .complete-reg-card { max-width: 640px !important; }
  .complete-reg-card .ant-form-item { margin-bottom: 20px !important; }
  .complete-reg-card .ant-form-item-label { margin-bottom: 4px !important; }
  .complete-reg-card .ant-form-item-label > label { font-size: 14px !important; color: #475569 !important; font-weight: 500 !important; }
  .complete-reg-card .ant-input,
  .complete-reg-card .ant-input-affix-wrapper,
  .complete-reg-card .ant-input-number,
  .complete-reg-card .ant-picker,
  .complete-reg-card .ant-input-group-addon { font-size: 15px !important; border-radius: 10px !important; }
  .complete-reg-card .ant-input-group { width: 100% !important; }
  .complete-reg-card .ant-input-group-addon { border-radius: 10px 0 0 10px !important; }
  .reg-name-row { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 16px !important; }
  .reg-citizenship { border-radius: 10px !important; }
  .reg-action-btn { border-radius: 10px !important; }
  .reg-phone-input.ant-input-affix-wrapper { display: flex !important; align-items: center !important; }
  .reg-phone-code { font-weight: 600 !important; font-size: 16px !important; color: #334155 !important; margin-right: 8px !important; padding-right: 10px !important; border-right: 1px solid #e2e8f0 !important; line-height: 1 !important; }
  .reg-phone-check.ant-input-suffix { margin-left: 8px !important; }
  .reg-phone-input:not(.ant-input-disabled) .ant-input { height: auto !important; }
  .complete-reg-nav { display: flex !important; justify-content: space-between !important; align-items: center !important; padding: 16px 0 0 !important; border-top: 1px solid #eef2f7 !important; margin-top: 20px !important; }
  .complete-reg-nav > .ant-btn { min-width: 130px !important; height: 46px !important; border-radius: 10px !important; font-weight: 600 !important; font-size: 15px !important; }
  .ant-otp-input { width: 48px !important; height: 54px !important; font-size: 20px !important; font-weight: 700 !important; border-radius: 10px !important; }
  #sumsub-websdk-container { min-height: clamp(360px, 65vh, 460px) !important; }

  /* ── ≤ 768px (tablet / large phone) ──────── */
  @media (max-width: 768px) {
    html, body { overflow-x: hidden !important; }
    .complete-reg-root { min-height: 100vh !important; min-height: 100dvh !important; background: #f8fafc !important; }
    .complete-reg-outer { padding: 16px !important; align-items: stretch !important; justify-content: flex-start !important; display: block !important; padding-top: 20px !important; padding-bottom: 20px !important; box-sizing: border-box !important; width: 100% !important; }
    .complete-reg-card { padding: 28px 24px !important; border-radius: 16px !important; border: 1px solid #e2e8f0 !important; box-shadow: 0 4px 20px rgba(0,0,0,0.04) !important; max-width: 100% !important; width: 100% !important; box-sizing: border-box !important; }
    .complete-steps { margin-bottom: 24px !important; }
    .complete-steps .ant-steps-item-title { font-size: 13px !important; }
    .complete-steps .ant-steps-item-icon { width: 28px !important; height: 28px !important; line-height: 28px !important; font-size: 13px !important; }
    .complete-reg-card .ant-input,
    .complete-reg-card .ant-input-affix-wrapper,
    .complete-reg-card .ant-input-number,
    .complete-reg-card .ant-picker { min-height: 46px !important; }
    .complete-reg-card .ant-btn:not(.ant-btn-link):not(.ant-btn-background-ghost):not([disabled]) { height: 46px !important; }
    .complete-reg-card .ant-input-group-addon { padding: 0 12px !important; min-height: 46px !important; }
    .reg-action-btn { width: 100% !important; height: 46px !important; font-size: 15px !important; }
    .complete-reg-nav { flex-wrap: wrap !important; gap: 10px !important; }
    .complete-reg-nav > .ant-btn { flex: 1 1 auto !important; min-width: 0 !important; height: 48px !important; }
    .ant-otp-input { width: 44px !important; height: 50px !important; font-size: 18px !important; }
    .reg-kyc-icons { gap: 24px !important; }
    .reg-kyc-icons > div > div:first-child { width: 44px !important; height: 44px !important; }
    .odo-picker { padding: 10px 8px !important; border-radius: 10px !important; }
    .odo-wheels { gap: 4px !important; }
    .odo-wheels .odo-item { font-size: 13px !important; }
    .odo-wheels > div > div:first-child { font-size: 11px !important; letter-spacing: 0.2px !important; }
    .odo-hint { font-size: 11px !important; }
    .odo-summary { font-size: 11px !important; }
    .reg-citizenship { padding: 10px 14px !important; font-size: 13px !important; }
    .reg-citizenship .anticon { font-size: 18px !important; }
    #sumsub-websdk-container { min-height: clamp(300px, 55vh, 400px) !important; }
  }

  /* ── ≤ 560px (mobile) ────────────────────── */
  @media (max-width: 560px) {
    .reg-name-row { grid-template-columns: 1fr !important; gap: 0 !important; }
    .complete-reg-outer { padding: 12px !important; padding-top: 14px !important; }
    .complete-reg-card { padding: 22px 18px !important; border-radius: 14px !important; }
    .complete-steps { display: none !important; }
    .complete-reg-card .ant-form-item-label > label { font-size: 13px !important; }
    .complete-reg-card .ant-input,
    .complete-reg-card .ant-input-affix-wrapper,
    .complete-reg-card .ant-input-number,
    .complete-reg-card .ant-picker { min-height: 44px !important; font-size: 16px !important; }
    .complete-reg-card .ant-input-group-addon { min-height: 44px !important; font-size: 15px !important; padding: 0 10px !important; }
    .reg-action-btn { height: 44px !important; font-size: 15px !important; }
    .complete-reg-nav > .ant-btn { height: 46px !important; font-size: 15px !important; }
    .ant-otp-input { width: 42px !important; height: 48px !important; font-size: 18px !important; }
    .reg-otp-actions { flex-direction: column !important; align-items: stretch !important; gap: 8px !important; }
    .reg-otp-actions .ant-btn-link { width: auto !important; text-align: center !important; }
    .odo-wheels .odo-item { font-size: 12px !important; }
    .odo-wheels > div > div:first-child { font-size: 10px !important; }
    .odo-hint { font-size: 10px !important; }
    .odo-summary { font-size: 10px !important; }
    .reg-kyc-icons { gap: 18px !important; }
    .reg-kyc-icons > div > div:first-child { width: 42px !important; height: 42px !important; }
  }

  /* ── ≤ 400px (small phone) ───────────────── */
  @media (max-width: 400px) {
    .complete-reg-outer { padding: 8px !important; padding-top: 10px !important; }
    .complete-reg-card { padding: 18px 14px !important; border-radius: 12px !important; }
    .complete-reg-card .ant-input,
    .complete-reg-card .ant-input-affix-wrapper,
    .complete-reg-card .ant-input-number,
    .complete-reg-card .ant-picker { min-height: 42px !important; font-size: 16px !important; }
    .complete-reg-card .ant-btn:not(.ant-btn-link):not(.ant-btn-background-ghost):not([disabled]) { height: 42px !important; font-size: 14px !important; }
    .complete-reg-nav > .ant-btn { height: 44px !important; font-size: 14px !important; }
    .complete-reg-nav { gap: 8px !important; }
    .ant-otp-input { width: 38px !important; height: 44px !important; font-size: 17px !important; }
    .odo-wheels .odo-item { font-size: 11px !important; }
    .odo-wheels > div > div:first-child { font-size: 9px !important; }
  }

  /* ── ≤ 360px (tiny phone) ────────────────── */
  @media (max-width: 360px) {
    .complete-reg-card { padding: 16px 12px !important; }
    .ant-otp-input { width: 34px !important; height: 40px !important; font-size: 16px !important; }
    .complete-reg-card .ant-input-group-addon { font-size: 14px !important; padding: 0 8px !important; }
  }
`;

export default CompleteRegistrationPage;
