import React, { useState, useEffect, useCallback } from 'react';
import { Button, InputNumber, Typography, Drawer, Modal, Spin, Collapse } from 'antd';
import { useQuery } from '@tanstack/react-query';
import { getPublicInvestmentPackages } from '../api/investor';
import {
  ArrowRightOutlined,
  CalculatorOutlined,
  PhoneOutlined,
  MailOutlined,
  BankOutlined,
  SafetyCertificateOutlined,
  RiseOutlined,
  TeamOutlined,
  EnvironmentOutlined,
  GlobalOutlined,
  LineChartOutlined,
  GoldOutlined,
  LeftOutlined,
  RightOutlined,
  StarFilled,
  UserOutlined,
  MenuOutlined,
  QuestionCircleOutlined,
  ClockCircleOutlined,
  ReadOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';
import { getFallbackRate } from '../utils/format';

const { Title, Text, Paragraph } = Typography;

const PLAN_PALETTE = [
  { color: '#0d9488', bg: '#f0fdfa' },
  { color: '#6366f1', bg: '#eef2ff' },
  { color: '#b45309', bg: '#fffbeb' },
  { color: '#059669', bg: '#ecfdf5' },
  { color: '#7c3aed', bg: '#f5f3ff' },
];

const formatKES = (n: number) => 'KES ' + n.toLocaleString('en-KE', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

interface TickerItem {
  symbol: string;
  price: number;
  change: number;
  decimals: number;
}

// Forex pairs — Frankfurter API (free, no key, ECB rates)
const FRANKFURTER_PAIRS = [
  { symbol: 'GBP/USD', key: 'GBP', decimals: 4, invert: true },
  { symbol: 'USD/JPY', key: 'JPY', decimals: 2 },
  { symbol: 'EUR/USD', key: 'EUR', decimals: 4, invert: true },
  { symbol: 'USD/CAD', key: 'CAD', decimals: 4 },
  { symbol: 'USD/CHF', key: 'CHF', decimals: 4 },
  { symbol: 'AUD/USD', key: 'AUD', decimals: 4, invert: true },
  { symbol: 'NZD/USD', key: 'NZD', decimals: 4, invert: true },
  { symbol: 'USD/ZAR', key: 'ZAR', decimals: 4 },
  { symbol: 'USD/KES', key: 'KES', decimals: 2 },
];

// Metals — gold-api.com (free, no key, live prices)
const METALS_CONFIG = [
  { symbol: 'XAU/USD', apiSymbol: 'XAU', decimals: 2 },
  { symbol: 'XAG/USD', apiSymbol: 'XAG', decimals: 2 },
];

// Crypto fetched from CoinGecko API
const CRYPTO_CONFIG = [
  { symbol: 'BTC/USD', id: 'bitcoin', decimals: 0 },
  { symbol: 'ETH/USD', id: 'ethereum', decimals: 0 },
];

// Indices & oil - simulated (no free browser API available)
const MARKET_SIMULATED = [
  { symbol: 'NAS100', basePrice: 21458, decimals: 0 },
  { symbol: 'SPX500', basePrice: 5728, decimals: 0 },
  { symbol: 'WTI OIL', basePrice: 71.32, decimals: 2 },
];

const FALLBACK_TICKERS: TickerItem[] = [
  { symbol: 'XAU/USD', price: 3023.40, change: 0.42, decimals: 2 },
  { symbol: 'GBP/USD', price: 1.2948, change: -0.18, decimals: 4 },
  { symbol: 'USD/JPY', price: 149.87, change: 0.23, decimals: 2 },
  { symbol: 'EUR/USD', price: 1.0825, change: -0.09, decimals: 4 },
  { symbol: 'XAG/USD', price: 33.48, change: 0.67, decimals: 2 },
  { symbol: 'USD/CAD', price: 1.3821, change: 0.11, decimals: 4 },
  { symbol: 'USD/CHF', price: 0.9012, change: -0.06, decimals: 4 },
  { symbol: 'USD/KES', price: 129.50, change: 0.12, decimals: 2 },
  { symbol: 'AUD/USD', price: 0.6534, change: 0.15, decimals: 4 },
  { symbol: 'NZD/USD', price: 0.5982, change: -0.22, decimals: 4 },
  { symbol: 'USD/ZAR', price: 18.12, change: -0.31, decimals: 4 },
  { symbol: 'BTC/USD', price: 87420, change: 1.45, decimals: 0 },
  { symbol: 'ETH/USD', price: 2045, change: 0.92, decimals: 0 },
  { symbol: 'NAS100', price: 21458, change: 0.88, decimals: 0 },
  { symbol: 'SPX500', price: 5728, change: 0.54, decimals: 0 },
  { symbol: 'WTI OIL', price: 71.32, change: -0.35, decimals: 2 },
];

const MarketTicker: React.FC = () => {
  const [tickers, setTickers] = useState<TickerItem[]>(FALLBACK_TICKERS);
  const prevPricesRef = React.useRef<Record<string, number>>({});

  const fetchAllRates = useCallback(async () => {
    const results: TickerItem[] = [];

    // 1. Forex from Frankfurter API (ECB daily rates with yesterday for change %)
    try {
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      // Skip weekends for previous day
      if (yesterday.getDay() === 0) yesterday.setDate(yesterday.getDate() - 2);
      else if (yesterday.getDay() === 6) yesterday.setDate(yesterday.getDate() - 1);
      const fmtDate = (d: Date) => d.toISOString().split('T')[0];
      const keys = FRANKFURTER_PAIRS.map(p => p.key).join(',');

      const [todayRes, yesterdayRes] = await Promise.all([
        fetch(`https://api.frankfurter.dev/v1/latest?base=USD&symbols=${keys}`).then(r => r.json()),
        fetch(`https://api.frankfurter.dev/v1/${fmtDate(yesterday)}?base=USD&symbols=${keys}`).then(r => r.json()),
      ]);

      if (todayRes.rates) {
        FRANKFURTER_PAIRS.forEach(cfg => {
          const todayRate = todayRes.rates[cfg.key];
          const yesterdayRate = yesterdayRes.rates?.[cfg.key];
          if (!todayRate) return;
          // For pairs like EUR/USD, GBP/USD we invert (1/rate)
          const price = cfg.invert ? 1 / todayRate : todayRate;
          const prevPrice = yesterdayRate ? (cfg.invert ? 1 / yesterdayRate : yesterdayRate) : price;
          const change = prevPrice > 0 ? ((price - prevPrice) / prevPrice) * 100 : 0;
          results.push({ symbol: cfg.symbol, price, change: parseFloat(change.toFixed(2)), decimals: cfg.decimals });
        });
      }
    } catch { /* keep fallbacks */ }

    // 2. Metals from gold-api.com (live prices)
    try {
      const metalPromises = METALS_CONFIG.map(async (cfg) => {
        const res = await fetch(`https://api.gold-api.com/price/${cfg.apiSymbol}`);
        const data = await res.json();
        if (data.price && data.price > 0) {
          const prev = prevPricesRef.current[cfg.symbol];
          const change = prev ? ((data.price - prev) / prev) * 100 : 0;
          prevPricesRef.current[cfg.symbol] = data.price;
          results.push({ symbol: cfg.symbol, price: data.price, change: parseFloat(change.toFixed(2)), decimals: cfg.decimals });
        }
      });
      await Promise.all(metalPromises);
    } catch { /* keep fallbacks */ }

    // 3. Crypto from CoinGecko
    try {
      const ids = CRYPTO_CONFIG.map(c => c.id).join(',');
      const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`);
      const data = await res.json();
      CRYPTO_CONFIG.forEach(cfg => {
        const coin = data[cfg.id];
        if (!coin) return;
        const price = coin.usd;
        const change = coin.usd_24h_change ? parseFloat(coin.usd_24h_change.toFixed(2)) : 0;
        results.push({ symbol: cfg.symbol, price, change, decimals: cfg.decimals });
      });
    } catch { /* keep fallbacks */ }

    // 4. Indices & oil - simulated with small drift
    MARKET_SIMULATED.forEach(cfg => {
      const prev = prevPricesRef.current[cfg.symbol] || cfg.basePrice;
      const drift = (Math.random() - 0.48) * 0.002 * prev;
      const price = prev + drift;
      const change = ((price - cfg.basePrice) / cfg.basePrice) * 100;
      prevPricesRef.current[cfg.symbol] = price;
      results.push({ symbol: cfg.symbol, price, change: parseFloat(change.toFixed(2)), decimals: cfg.decimals });
    });

    // Merge: use fetched data where available, fall back to existing
    if (results.length > 0) {
      setTickers(prev => {
        const map = new Map(results.map(r => [r.symbol, r]));
        const merged = prev.map(t => map.get(t.symbol) || t);
        results.forEach(r => { if (!prev.find(t => t.symbol === r.symbol)) merged.push(r); });
        return merged;
      });
    }
  }, []);

  useEffect(() => {
    fetchAllRates();
    // Forex/metals/crypto refresh every 60s, indices drift every 10s
    const mainId = setInterval(fetchAllRates, 60000);
    const simId = setInterval(() => {
      setTickers(prev => prev.map(t => {
        const sim = MARKET_SIMULATED.find(m => m.symbol === t.symbol);
        if (!sim) return t;
        const drift = (Math.random() - 0.48) * 0.002 * t.price;
        const price = t.price + drift;
        const change = ((price - sim.basePrice) / sim.basePrice) * 100;
        return { ...t, price, change: parseFloat(change.toFixed(2)) };
      }));
    }, 10000);
    return () => { clearInterval(mainId); clearInterval(simId); };
  }, [fetchAllRates]);

  const items = [...tickers, ...tickers]; // duplicate for seamless loop

  return (
    <div
      className="market-ticker-bar"
      style={{
        background: '#0f172a',
        borderBottom: '1px solid #1e293b',
        overflow: 'hidden',
        height: 42,
        display: 'flex',
        alignItems: 'center',
        position: 'fixed',
        left: 0,
        right: 0,
        zIndex: 999,
      }}
    >
      {/* Fade edges */}
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 60, background: 'linear-gradient(to right, #0f172a, transparent)', zIndex: 2, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 60, background: 'linear-gradient(to left, #0f172a, transparent)', zIndex: 2, pointerEvents: 'none' }} />

      <div className="market-ticker-track">
        {items.map((item, i) => (
          <div key={i} className="market-ticker-item">
            <span className="ticker-symbol">{item.symbol}</span>
            <span className="ticker-price">
              {item.price.toFixed(item.decimals)}
            </span>
            <span className={`ticker-change ${item.change >= 0 ? 'positive' : 'negative'}`}>
              {item.change >= 0 ? '▲' : '▼'} {Math.abs(item.change).toFixed(2)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { whatsappNumber } = useSettings();
  const [calcAmount, setCalcAmount] = useState<number>(100000);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [blogModalOpen, setBlogModalOpen] = useState(false);

  const { data: rawPackages, isLoading: packagesLoading } = useQuery({
    queryKey: ['public-investment-packages'],
    queryFn: () => getPublicInvestmentPackages().then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const activePackages: Array<{
    id: number; name: string; min_amount: number; max_amount: number | null;
    interest_rate: number; duration_months: number | null; features: string[]; description: string | null; is_active: boolean; sort_order: number;
  }> = Array.isArray(rawPackages)
    ? rawPackages.filter((p: any) => p.is_active).sort((a: any, b: any) => a.sort_order - b.sort_order)
    : [];

  const minInvestment = activePackages.length > 0 ? Math.min(...activePackages.map(p => Number(p.min_amount))) : 25000;
  const minInvestmentLabel = formatKES(minInvestment);

  const plans = activePackages.map((pkg, i) => {
    const palette = PLAN_PALETTE[i % PLAN_PALETTE.length];
    const rateDecimal = Number(pkg.interest_rate);
    const rateDisplay = (rateDecimal * 100).toFixed(2).replace(/\.?0+$/, '') + '%';
    const minFmt = `KES ${Number(pkg.min_amount).toLocaleString('en-KE')}`;
    const maxFmt = pkg.max_amount != null ? ` - KES ${Number(pkg.max_amount).toLocaleString('en-KE')}` : '+';
    return {
      tier: pkg.name,
      range: minFmt + maxFmt,
      rate: rateDisplay,
      rateDecimal,
      color: palette.color,
      bg: palette.bg,
      popular: i === 1 && activePackages.length > 1,
      features: Array.isArray(pkg.features) ? pkg.features : [],
      description: pkg.description || null,
    };
  });

  const getRate = (amount: number) => {
    if (activePackages.length > 0) {
      const sorted = [...activePackages].sort((a, b) => b.min_amount - a.min_amount);
      const match = sorted.find(p => amount >= p.min_amount && (p.max_amount == null || amount <= p.max_amount));
      if (match) return Number(match.interest_rate);
      return 0;
    }
    return getFallbackRate(amount);
  };

  // Period auto-matches the admin-configured plan for the entered amount
  const getMatchingPackage = (amount: number) => {
    if (activePackages.length === 0) return null;
    const sorted = [...activePackages].sort((a, b) => b.min_amount - a.min_amount);
    return sorted.find(p => amount >= p.min_amount && (p.max_amount == null || amount <= p.max_amount)) || null;
  };

  const rate = getRate(calcAmount);
  const months = Number(getMatchingPackage(calcAmount)?.duration_months) || 12;
  const totalInterest = calcAmount * rate * months;
  const monthlyPayout = calcAmount > 0 ? (calcAmount + totalInterest) / months : 0;
  const totalReturns = totalInterest;
  const totalValue = monthlyPayout * months;

  // Testimonials carousel
  const testimonials = [
    { name: 'James Mwangi', role: 'Nairobi', text: 'I started with KES 200,000 eight months ago. The monthly payouts have been consistent every single month — deposited directly to my M-Pesa. It\'s become a reliable second income stream for my family.', stars: 5 },
    { name: 'Grace Wanjiku', role: 'Kiambu', text: 'As someone who works with numbers daily, I was sceptical at first. After three months of verifying every payout against my contract schedule on the portal, I\'m convinced. The transparency here is genuine.', stars: 5 },
    { name: 'Peter Kamau', role: 'Nakuru', text: 'My pension wasn\'t enough to cover living expenses. A colleague referred me and I invested KES 150,000. The monthly interest now supplements my pension comfortably. Wish I\'d found this sooner.', stars: 5 },
    { name: 'Amina Hassan', role: 'Mombasa', text: 'I compared rates across several investment options before choosing Zig Capital. Their returns are genuinely competitive and the fact that I can monitor everything through the portal gives me peace of mind.', stars: 4 },
    { name: 'David Ochieng', role: 'Nairobi', text: 'What sets them apart is the risk management. During volatile market months, my payouts remained stable. They clearly know how to navigate the forex and commodities markets.', stars: 5 },
    { name: 'Sarah Njeri', role: 'Thika', text: 'I topped up my investment from KES 100,000 to KES 500,000 after seeing six months of consistent returns. Moving to a higher tier increased my rate, and the team walked me through the entire upgrade process.', stars: 5 },
    { name: 'Collins Tanui', role: 'Eldoret', text: 'I receive detailed monthly statements showing exactly how my returns are calculated. No hidden fees, no surprises. After one full contract cycle, I renewed without hesitation.', stars: 4 },
    { name: 'Lucy Akinyi', role: 'Kisumu', text: 'The onboarding was straightforward — registered online, sent funds via Paybill, and was approved within two days. The investor portal is clean and I can track my payout history anytime.', stars: 5 },
    { name: 'Michael Rotich', role: 'Nairobi', text: 'I wanted a hands-off investment that I didn\'t have to actively manage. Zig Capital delivers exactly that — my capital works for me while I focus on my practice. Communication from the team has always been prompt.', stars: 5 },
  ];

  const [testimonialIndex, setTestimonialIndex] = useState(0);
  // Use a matchMedia breakpoint listener rather than tracking innerWidth on
  // every resize event — mobile browsers fire `resize` continuously as the URL
  // bar shows/hides during scroll, and re-rendering this whole page each time
  // causes noticeable jank. This only updates when crossing the 480px boundary.
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 480px)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 480px)');
    const handler = (e: MediaQueryListEvent) => setIsNarrow(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const visibleCount = isNarrow ? 1 : 2;
  const totalPages = Math.ceil(testimonials.length / visibleCount);
  const maxIndex = totalPages - 1;

  const nextTestimonial = useCallback(() => {
    setTestimonialIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  }, [maxIndex]);

  const prevTestimonial = () => {
    setTestimonialIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  };

  useEffect(() => {
    const timer = setInterval(nextTestimonial, 4000);
    return () => clearInterval(timer);
  }, [nextTestimonial]);

  useEffect(() => {
    if (testimonialIndex > maxIndex) setTestimonialIndex(maxIndex);
  }, [maxIndex, testimonialIndex]);

  return (
    <div style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif", margin: 0, padding: 0, overflowX: 'hidden' }}>
      {/* Navigation */}
      <nav className="landing-nav">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #1a365d, #2563eb)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <BankOutlined style={{ color: '#fff', fontSize: 18 }} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#1a1a2e', lineHeight: 1.2 }}>Zig Capital</div>
            <div style={{ fontSize: 10, color: '#64748b', letterSpacing: 1.5, textTransform: 'uppercase' }}>Investment Ltd</div>
          </div>
        </div>
        <div className="nav-links">
          <a href="#about">About</a>
          <a href="#plans">Plans</a>
          <a href="#calculator">Calculator</a>
          <a href="#testimonials">Testimonials</a>
          <a href="#blog">Blog</a>
          <a href="#contact">Contact</a>
          <Button type="default" onClick={() => navigate('/investor/login')} style={{ borderRadius: 8 }}>Login</Button>
          <Button type="primary" onClick={() => navigate('/investor/register')} style={{ borderRadius: 8 }}>Sign Up</Button>
        </div>
        <Button
          className="mobile-menu-btn"
          type="text"
          icon={<MenuOutlined style={{ fontSize: 20 }} />}
          onClick={() => setMobileMenuOpen(true)}
        />
      </nav>

      {/* Mobile Navigation Drawer */}
      <Drawer
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        placement="right"
        width={280}
        styles={{ body: { padding: 0 } }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', padding: '16px 0' }}>
          {['About', 'Plans', 'Calculator', 'Testimonials', 'Blog', 'Contact'].map((item) => (
            <a
              key={item}
              href={`#${item.toLowerCase()}`}
              onClick={() => setMobileMenuOpen(false)}
              style={{ padding: '14px 24px', color: '#475569', textDecoration: 'none', fontWeight: 500, fontSize: 15, borderBottom: '1px solid #f1f5f9' }}
            >
              {item}
            </a>
          ))}
          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Button block onClick={() => { navigate('/investor/login'); setMobileMenuOpen(false); }} style={{ borderRadius: 8 }}>Login</Button>
            <Button block type="primary" onClick={() => { navigate('/investor/register'); setMobileMenuOpen(false); }} style={{ borderRadius: 8 }}>Sign Up</Button>
          </div>
        </div>
      </Drawer>

      {/* Market Data Ticker */}
      <MarketTicker />

      {/* Hero Section */}
      <section
        className="hero-section"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundImage: 'url(/hero-bg.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          padding: '130px 40px 60px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Desktop overlay */}
        <div className="hero-overlay-desktop" style={{ position: 'absolute', inset: 0, background: 'rgba(0, 10, 40, 0.55)', pointerEvents: 'none' }} />
        {/* Mobile gradient overlay — stronger for readability on small screens */}
        <div className="hero-overlay-mobile" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(0,8,30,0.82) 0%, rgba(0,8,30,0.55) 45%, rgba(0,8,30,0.88) 100%)' }} />

        <div style={{ maxWidth: 800, textAlign: 'center', position: 'relative', zIndex: 1 }}>
          <div className="hero-badge">
            Trusted Investment Partner
          </div>
          <Title className="hero-title" style={{ color: '#fff' }}>
            Grow Your Wealth with{' '}
            <span className="hero-highlight">Zig Capital</span>{' '}
            Investment
          </Title>
          <Paragraph className="hero-subtitle" style={{ color: 'rgba(255,255,255,0.85)' }}>
            Earn up to <strong style={{ color: '#fff' }}>10% monthly returns</strong> on your Deposit.
            Transparent, secure, and professionally managed investment plans designed for consistent growth.
          </Paragraph>

          <div className="hero-buttons">
            <Button
              type="primary"
              size="large"
              icon={<ArrowRightOutlined />}
              onClick={() => {
                document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hero-btn-primary"
              style={{ borderRadius: 10, height: 48, padding: '0 28px', fontSize: 15, fontWeight: 600 }}
            >
              View Investment Plans
            </Button>
            <Button
              size="large"
              icon={<CalculatorOutlined />}
              onClick={() => {
                document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hero-btn-secondary"
              style={{ borderRadius: 10, height: 48, padding: '0 28px', fontSize: 15, fontWeight: 600 }}
            >
              Calculate Returns
            </Button>
          </div>

          <div className="hero-mobile-cta">
            <span style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12 }}>No minimums &middot; Start from {minInvestmentLabel}</span>
          </div>

        </div>
      </section>

      {/* About Us Section */}
      <section id="about" style={{ padding: '80px 40px', background: '#fff' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div className="about-grid">
            {/* Left - Text */}
            <div>
              <Text style={{ color: '#2563eb', fontWeight: 600, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>About Us</Text>
              <Title level={2} style={{ margin: '8px 0 20px', fontWeight: 700, color: '#1a1a2e', lineHeight: 1.3 }}>
                8 Years of Market Expertise, Working for You
              </Title>
              <Paragraph style={{ fontSize: 16, color: '#475569', lineHeight: 1.8, margin: '0 0 24px' }}>
                At Zig Capital, we turn 8 years of market expertise into results. We trade across metals, forex, and indices using dynamic long-term and short-term strategies. By pooling client deposits and managing them professionally with proven strategies, we ensure efficient capital deployment. Our primary focus is on maximising your investment potential while implementing rigorous risk management to safeguard against major losses.
              </Paragraph>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {[
                  { value: '8+', label: 'Years Experience' },
                  { value: '10%', label: 'Max Monthly Returns' },
                  { value: '100+', label: 'Active Investors' },
                  { value: '24/7', label: 'Portal Access' },
                ].map((stat, i) => (
                  <div
                    key={i}
                    style={{
                      background: '#f8fafc',
                      borderRadius: 12,
                      padding: '16px 20px',
                      borderLeft: '3px solid #2563eb',
                    }}
                  >
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#1a1a2e' }}>{stat.value}</div>
                    <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right - Visual Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {[
                {
                  icon: <GoldOutlined style={{ fontSize: 22, color: '#b45309' }} />,
                  bg: '#fffbeb',
                  border: '#fde68a',
                  title: 'Metals Trading',
                  desc: 'Strategic positions in gold, silver, and precious metals markets for stable long-term growth.',
                },
                {
                  icon: <GlobalOutlined style={{ fontSize: 22, color: '#2563eb' }} />,
                  bg: '#eef2ff',
                  border: '#c7d2fe',
                  title: 'Forex Markets',
                  desc: 'Dynamic currency pair trading leveraging global market movements and economic trends.',
                },
                {
                  icon: <LineChartOutlined style={{ fontSize: 22, color: '#0d9488' }} />,
                  bg: '#f0fdfa',
                  border: '#99f6e4',
                  title: 'Indices Trading',
                  desc: 'Diversified exposure to major global indices using both long-term and short-term strategies.',
                },
              ].map((card, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    gap: 16,
                    alignItems: 'flex-start',
                    background: card.bg,
                    borderRadius: 14,
                    padding: '24px',
                    border: `1px solid ${card.border}`,
                  }}
                >
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      background: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                    }}
                  >
                    {card.icon}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16, color: '#1a1a2e', marginBottom: 4 }}>{card.title}</div>
                    <div style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6 }}>{card.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Investment Plans */}
      <section id="plans" style={{ padding: '80px 40px', background: '#f8fafc' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <Text style={{ color: '#2563eb', fontWeight: 600, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Investment Plans</Text>
            <Title level={2} style={{ margin: '8px 0 12px', fontWeight: 700, color: '#1a1a2e' }}>
              Choose the Right Plan for You
            </Title>
            <Paragraph style={{ color: '#64748b', fontSize: 16, maxWidth: 560, margin: '0 auto' }}>
              Larger investments give our traders more capital to work with, enabling bigger positions and greater diversification — which translates to higher monthly returns for you.
            </Paragraph>
          </div>

          {!packagesLoading && plans.length > 0 && (
            <div className="plans-carousel-wrapper" onMouseEnter={(e) => { e.currentTarget.classList.add('paused'); }} onMouseLeave={(e) => { e.currentTarget.classList.remove('paused'); }}>
              <div className="plans-carousel-track">
                {[...plans, ...plans, ...plans].map((plan, idx) => (
                  <div
                    key={`${plan.tier}-${idx}`}
                    className="plans-carousel-card"
                    style={{
                      position: 'relative',
                      background: '#fff',
                      borderRadius: 16,
                      padding: 32,
                      border: plan.popular ? `2px solid ${plan.color}` : '1px solid #e5e7eb',
                      boxShadow: plan.popular ? '0 8px 30px rgba(99,102,241,0.12)' : '0 2px 8px rgba(0,0,0,0.04)',
                      transition: 'transform 0.2s, box-shadow 0.2s',
                      flex: '0 0 calc(33.333% - 16px)',
                      minWidth: 0,
                    }}
                  >
                    {plan.popular && (
                      <div
                        style={{
                          position: 'absolute',
                          top: -13,
                          left: '50%',
                          transform: 'translateX(-50%)',
                          background: plan.color,
                          color: '#fff',
                          padding: '4px 16px',
                          borderRadius: 12,
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        Most Popular
                      </div>
                    )}
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        background: plan.bg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 16,
                      }}
                    >
                      <RiseOutlined style={{ fontSize: 22, color: plan.color }} />
                    </div>
                    <Text style={{ fontSize: 13, color: '#64748b', fontWeight: 500 }}>{plan.tier}</Text>
                    <div style={{ margin: '8px 0 4px' }}>
                      <span style={{ fontSize: 40, fontWeight: 800, color: plan.color }}>{plan.rate}</span>
                      <span style={{ fontSize: 14, color: '#94a3b8', marginLeft: 4 }}>/ month</span>
                    </div>
                    <Text style={{ fontSize: 14, color: '#64748b', display: 'block', marginBottom: 20 }}>{plan.range}</Text>
                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 20 }}>
                      <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
                        {plan.description ? (
                          <div>{plan.description}</div>
                        ) : (() => {
                          const ratePct = (plan.rateDecimal * 100).toFixed(1);
                          const minAmt = plan.range.split(' - ')[0] || plan.range.replace('+', '');
                          const origIdx = plans.indexOf(plan);
                          const isHighest = origIdx === plans.length - 1;
                          const isLowest = origIdx === 0;

                          if (isLowest) {
                            return (
                              <>
                                <div style={{ marginBottom: 10, fontWeight: 600, color: '#1a1a2e', fontSize: 14 }}>Start building your portfolio</div>
                                <div style={{ marginBottom: 8 }}>Begin with {minAmt} and earn <strong style={{ color: plan.color }}>{ratePct}% monthly</strong> on your capital. A solid entry point to experience consistent, professionally managed returns.</div>
                                <div style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>Invest more to unlock higher return tiers.</div>
                              </>
                            );
                          } else if (isHighest) {
                            return (
                              <>
                                <div style={{ marginBottom: 10, fontWeight: 600, color: '#1a1a2e', fontSize: 14 }}>Maximum earning potential</div>
                                <div style={{ marginBottom: 8 }}>Larger capital of {minAmt}+ enables our traders to take bigger, diversified positions across markets — meaning <strong style={{ color: plan.color }}>{ratePct}% monthly returns</strong> for you.</div>
                                <div style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>Our highest rate, rewarding your commitment.</div>
                              </>
                            );
                          } else {
                            return (
                              <>
                                <div style={{ marginBottom: 10, fontWeight: 600, color: '#1a1a2e', fontSize: 14 }}>Higher capital, better returns</div>
                                <div style={{ marginBottom: 8 }}>With {minAmt}+, your capital allows for broader market exposure and stronger trading positions, unlocking <strong style={{ color: plan.color }}>{ratePct}% monthly</strong> — a higher rate than lower tiers.</div>
                                <div style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>Upgrade your tier anytime by topping up.</div>
                              </>
                            );
                          }
                        })()}
                      </div>
                    </div>
                    <Button
                      type={plan.popular ? 'primary' : 'default'}
                      block
                      size="large"
                      onClick={() => navigate('/investor/register')}
                      style={{
                        marginTop: 20,
                        borderRadius: 10,
                        height: 44,
                        fontWeight: 600,
                        ...(plan.popular ? {} : { borderColor: plan.color, color: plan.color }),
                      }}
                    >
                      Get Started
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {packagesLoading && (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <Spin size="large" />
            </div>
          )}
        </div>
      </section>

      {/* Calculator Section */}
      <section id="calculator" style={{ padding: '80px 40px', background: '#f8fafc' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <Text style={{ color: '#2563eb', fontWeight: 600, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Investment Calculator</Text>
            <Title level={2} style={{ margin: '8px 0 12px', fontWeight: 700, color: '#1a1a2e' }}>
              See How Your Money Grows
            </Title>
            <Paragraph style={{ color: '#64748b', fontSize: 16, maxWidth: 500, margin: '0 auto' }}>
              Enter your investment amount and see your projected returns.
            </Paragraph>
          </div>

          <div
            style={{
              background: '#fff',
              borderRadius: 20,
              padding: 40,
              boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
              border: '1px solid #e5e7eb',
            }}
          >
            <div className="calc-grid">
              {/* Input Side */}
              <div>
                <div style={{ marginBottom: 24 }}>
                  <Text style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e', display: 'block', marginBottom: 8 }}>
                    Investment Amount (KES)
                  </Text>
                  <InputNumber
                    value={calcAmount}
                    onChange={(v) => setCalcAmount(v ?? 0)}
                    min={minInvestment}
                    max={100000000}
                    step={25000}
                    status={calcAmount < minInvestment ? 'error' : undefined}
                    style={{ width: '100%' }}
                    size="large"
                    formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(v) => v!.replace(/,/g, '') as unknown as number}
                  />
                  {calcAmount < minInvestment && (
                    <div style={{ color: '#ff4d4f', fontSize: 13, marginTop: 6 }}>
                      Investment cannot be less than {minInvestmentLabel}
                    </div>
                  )}
                </div>
                <div style={{ marginBottom: 24 }}>
                  <Text style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e', display: 'block', marginBottom: 8 }}>
                    Investment Period
                  </Text>
                  <div
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #e5e7eb',
                      borderRadius: 8,
                      padding: '12px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 15, color: '#64748b' }}>
                      {getMatchingPackage(calcAmount)?.name ?? 'Default plan'}
                    </Text>
                    <Text strong style={{ fontSize: 16, color: '#4f46e5' }}>{months} Months</Text>
                  </div>
                </div>
                <div
                  style={{
                    background: '#eef2ff',
                    borderRadius: 12,
                    padding: '14px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text style={{ fontSize: 14, color: '#64748b' }}>Your interest rate</Text>
                  <Text style={{ fontSize: 20, fontWeight: 700, color: '#4f46e5' }}>{(rate * 100).toFixed(2)}%</Text>
                </div>
              </div>

              {/* Results Side */}
              <div>
                <div
                  style={{
                    background: 'linear-gradient(135deg, #1a365d 0%, #1e40af 100%)',
                    borderRadius: 16,
                    padding: 28,
                    color: '#fff',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 20,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 4 }}>Monthly Payout</div>
                    <div style={{ fontSize: 32, fontWeight: 800 }}>{formatKES(monthlyPayout)}</div>
                  </div>
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div>
                      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Total Returns ({months}mo)</div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>{formatKES(totalReturns)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Total Value</div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>{formatKES(totalValue)}</div>
                    </div>
                  </div>
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: 16 }}>
                    <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>Principal Investment</div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>{formatKES(calcAmount)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Us Section */}
      <section style={{ padding: '80px 40px', background: '#f8fafc' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <Text style={{ color: '#2563eb', fontWeight: 600, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Why Choose Us</Text>
            <Title level={2} style={{ margin: '8px 0 0', fontWeight: 700, color: '#1a1a2e' }}>
              Built on Trust and Transparency
            </Title>
          </div>
          <div className="whyus-grid">
            {[
              { icon: <SafetyCertificateOutlined />, title: 'Secure', desc: 'Your investment is safeguarded with robust financial protocols.' },
              { icon: <RiseOutlined />, title: 'High Returns', desc: 'Earn competitive monthly interest rates of up to 10%.' },
              { icon: <BankOutlined />, title: 'Transparent', desc: 'Track every payout through your personal investor portal.' },
              { icon: <TeamOutlined />, title: 'Dedicated Support', desc: 'Get personalized support from our investment team.' },
            ].map((item, i) => (
              <div
                key={i}
                style={{
                  textAlign: 'center',
                  padding: '28px 20px',
                  borderRadius: 16,
                  background: '#f8fafc',
                  border: '1px solid #f1f5f9',
                }}
              >
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 14,
                    background: '#eef2ff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 14,
                    fontSize: 24,
                    color: '#4f46e5',
                  }}
                >
                  {item.icon}
                </div>
                <div style={{ fontWeight: 700, fontSize: 16, color: '#1a1a2e', marginBottom: 6 }}>{item.title}</div>
                <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6 }}>{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Carousel */}
      <section id="testimonials" style={{ padding: '80px 40px', background: '#f8fafc' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <Text style={{ color: '#2563eb', fontWeight: 600, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>Testimonials</Text>
            <Title level={2} style={{ margin: '8px 0 12px', fontWeight: 700, color: '#1a1a2e' }}>
              What Our Investors Say
            </Title>
            <Paragraph style={{ color: '#64748b', fontSize: 16, maxWidth: 500, margin: '0 auto' }}>
              Hear from real investors who trust Zig Capital with their financial growth.
            </Paragraph>
          </div>

          <div style={{ position: 'relative' }}>
            {/* Carousel Controls */}
            <button
              className="testimonial-nav-btn testimonial-nav-prev"
              onClick={prevTestimonial}
              style={{
                position: 'absolute',
                left: -20,
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 10,
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: '1px solid #e5e7eb',
                background: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
              }}
            >
              <LeftOutlined style={{ fontSize: 14, color: '#475569' }} />
            </button>
            <button
              className="testimonial-nav-btn testimonial-nav-next"
              onClick={nextTestimonial}
              style={{
                position: 'absolute',
                right: -20,
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 10,
                width: 40,
                height: 40,
                borderRadius: '50%',
                border: '1px solid #e5e7eb',
                background: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
              }}
            >
              <RightOutlined style={{ fontSize: 14, color: '#475569' }} />
            </button>

            {/* Cards Container */}
            <div className="testimonial-viewport" style={{ overflow: 'hidden', borderRadius: 12 }}>
              <div
                style={{
                  display: 'flex',
                  gap: visibleCount === 1 ? 0 : 24,
                  transition: 'transform 0.5s ease',
                  transform: `translateX(calc(-${testimonialIndex} * 100% - ${testimonialIndex} * ${visibleCount === 1 ? 0 : 24}px))`,
                }}
              >
                {testimonials.map((t, i) => (
                  <div
                    key={i}
                    style={{
                      minWidth: visibleCount === 1 ? '100%' : 'calc((100% - 24px) / 2)',
                      maxWidth: visibleCount === 1 ? '100%' : 'calc((100% - 24px) / 2)',
                      background: '#fff',
                      borderRadius: 12,
                      padding: '18px 20px',
                      border: '1px solid #e5e7eb',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
                      flexShrink: 0,
                      boxSizing: 'border-box' as const,
                    }}
                  >
                    {/* Stars */}
                    <div style={{ display: 'flex', gap: 3, marginBottom: 10 }}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <StarFilled key={s} style={{ color: s <= t.stars ? '#facc15' : '#e5e7eb', fontSize: 13 }} />
                      ))}
                    </div>
                    {/* Quote */}
                    <Paragraph style={{ color: '#475569', fontSize: 13, lineHeight: 1.6, margin: '0 0 14px', minHeight: 60 }}>
                      &ldquo;{t.text}&rdquo;
                    </Paragraph>
                    {/* Author */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #eef2ff, #dbeafe)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <UserOutlined style={{ color: '#4f46e5', fontSize: 15 }} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13, color: '#1a1a2e' }}>{t.name}</div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>{t.role}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Dots */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 28 }}>
              {Array.from({ length: maxIndex + 1 }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setTestimonialIndex(i)}
                  style={{
                    width: testimonialIndex === i ? 24 : 8,
                    height: 8,
                    borderRadius: 4,
                    background: testimonialIndex === i ? '#2563eb' : '#d1d5db',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                    padding: 0,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section style={{ padding: '80px 40px', background: '#f8fafc' }}>
        <div style={{ maxWidth: 800, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16, background: '#eff6ff',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 16, color: '#2563eb', fontSize: 24,
            }}>
              <QuestionCircleOutlined />
            </div>
            <Title level={2} style={{ margin: '0 0 8px', fontWeight: 700, color: '#1a1a2e' }}>
              Frequently Asked Questions
            </Title>
            <Text style={{ color: '#64748b', fontSize: 16 }}>
              Everything you need to know about investing with us
            </Text>
          </div>
          <Collapse
            accordion
            size="large"
            expandIconPosition="end"
            style={{ background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0' }}
            items={[
              {
                key: '0',
                label: <Text strong style={{ fontSize: 15 }}>What does Zig Capital do?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    Zig Capital Ltd specialises in trading across forex, commodities, and financial markets. We pool investor funds and deploy them through professionally managed trading strategies to generate consistent returns. Our experienced trading team leverages market analysis, risk management, and diversified positions to deliver monthly payouts to our investors.
                  </Text>
                ),
              },
              {
                key: '1',
                label: <Text strong style={{ fontSize: 15 }}>What is the minimum investment amount?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    The minimum investment amount is {minInvestmentLabel}. We offer different investment tiers — the higher your investment, the better your monthly interest rate. You can view all available packages on our investment plans section above. You also have the option to top up your investment at any time to move into a higher tier and earn better returns.
                  </Text>
                ),
              },
              {
                key: '2',
                label: <Text strong style={{ fontSize: 15 }}>How do I receive my monthly payouts?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    During registration, you choose your preferred payout method — either M-Pesa or bank transfer. Monthly interest payouts are processed according to your contract schedule and sent directly to your chosen method.
                  </Text>
                ),
              },
              {
                key: '3',
                label: <Text strong style={{ fontSize: 15 }}>How long is the investment contract?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    Our standard investment contracts run for 12 months from the date your account is approved. You receive monthly interest payouts throughout the contract period, and your principal is returned at the end of the term.
                  </Text>
                ),
              },
              {
                key: '4',
                label: <Text strong style={{ fontSize: 15 }}>How do I get started?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    Simply click "Start Investing" to register. Fill in your personal details, banking information, and investment amount. After submitting, send your funds via M-Pesa Paybill. Our team will review your application and activate your account, after which you'll receive your login credentials via email.
                  </Text>
                ),
              },
              {
                key: '5',
                label: <Text strong style={{ fontSize: 15 }}>Can I withdraw my invested capital?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    Your principal is not held until the end — it is returned to you gradually as part of your monthly payouts. Each month, you receive your interest earned plus a portion of your capital (capital ÷ 12). For example, if you invest KES 120,000 at 10% monthly, each payout would be KES 12,000 (interest) + KES 10,000 (capital portion) = KES 22,000 per month. By the end of your 12-month contract, your full capital has been refunded alongside your interest earnings. If you need to withdraw early, please contact our support team to discuss the available options.
                  </Text>
                ),
              },
              {
                key: '6',
                label: <Text strong style={{ fontSize: 15 }}>How does the referral program work?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    Every approved investor receives a unique referral code. When someone registers using your code and gets approved, you earn a commission based on their total annual payout. You can track your referrals and earnings directly from your investor dashboard.
                  </Text>
                ),
              },
              {
                key: '7',
                label: <Text strong style={{ fontSize: 15 }}>Is my investment secure?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    We employ rigorous risk management strategies and maintain full transparency with our investors. All accounts are reviewed and verified by our team before activation. You can monitor your investment, payouts, and contract status in real-time through your secure investor portal.
                  </Text>
                ),
              },
              {
                key: '8',
                label: <Text strong style={{ fontSize: 15 }}>How long does account approval take?</Text>,
                children: (
                  <Text style={{ color: '#475569', lineHeight: 1.8 }}>
                    Account approval typically takes 1–3 business days after we verify your payment. Once approved, you'll receive an email with your login credentials to access the investor portal.
                  </Text>
                ),
              },
            ]}
          />
        </div>
      </section>

      {/* Blog / Market Insights Section */}
      <section id="blog" style={{ padding: '80px 40px', background: '#fff' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <Text style={{ color: '#2563eb', fontWeight: 600, fontSize: 13, textTransform: 'uppercase', letterSpacing: 2 }}>Market Insights</Text>
            <Title level={2} style={{ margin: '10px 0 14px', fontWeight: 700, color: '#1a1a2e', fontSize: 36 }}>
              Latest From Our Analysts
            </Title>
            <Paragraph style={{ color: '#64748b', fontSize: 16, maxWidth: 550, margin: '0 auto', lineHeight: 1.7 }}>
              Stay informed with expert analysis on gold markets, investment trends, and economic outlook.
            </Paragraph>
          </div>

          {/* Featured Blog Card */}
          <div
            className="blog-featured-card"
            onClick={() => setBlogModalOpen(true)}
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 0,
              borderRadius: 20,
              overflow: 'hidden',
              boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              border: '1px solid #e5e7eb',
            }}
          >
            {/* Blog Image */}
            <div style={{
              backgroundImage: 'url(/blog-gold-bars.jpg)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              minHeight: 320,
              position: 'relative',
            }}>
              <div style={{
                position: 'absolute', top: 16, left: 16,
                background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)',
                borderRadius: 8, padding: '6px 14px',
                color: '#fff', fontSize: 12, fontWeight: 600, letterSpacing: 0.5,
              }}>
                FEATURED
              </div>
            </div>

            {/* Blog Content */}
            <div style={{ padding: '36px 32px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                <span style={{ background: '#fef3c7', color: '#92400e', fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6 }}>GOLD</span>
                <span style={{ background: '#eef2ff', color: '#4338ca', fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6 }}>ANALYSIS</span>
              </div>
              <Title level={3} style={{ margin: '0 0 12px', fontWeight: 700, color: '#0f172a', fontSize: 22, lineHeight: 1.4 }}>
                Gold at a Crossroads: Why a Hawkish Fed Has Bullion on the Back Foot
              </Title>
              <Paragraph style={{ color: '#64748b', fontSize: 14, lineHeight: 1.7, margin: '0 0 20px' }}>
                A financial analyst's breakdown of where gold sits, what's driving it, and the technical map that matters now. After peaking at $5,589, spot gold trades near $4,156 — a correction of about 25%.
              </Paragraph>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #818cf8)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 14, fontWeight: 700 }}>
                    ZC
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b' }}>Zig Capital Research</div>
                    <div style={{ fontSize: 11, color: '#94a3b8' }}>June 21, 2026</div>
                  </div>
                </div>
                <Button type="primary" style={{ borderRadius: 10, fontWeight: 600, background: '#6366f1' }} icon={<ReadOutlined />}>
                  Read More
                </Button>
              </div>
            </div>
          </div>

          {/* Mini Blog Cards Row */}
          <div className="blog-mini-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, marginTop: 28 }}>
            {[
              {
                image: '/blog-gold-chart.jpg',
                tag: 'TECHNICAL',
                tagColor: '#ecfdf5',
                tagText: '#065f46',
                title: 'Key Support & Resistance Levels for Gold in Q3 2026',
                date: 'June 20, 2026',
              },
              {
                image: '/blog-fed-building.jpg',
                tag: 'MACRO',
                tagColor: '#fef2f2',
                tagText: '#991b1b',
                title: 'How the Fed\'s Hawkish Pivot Is Reshaping Asset Allocation',
                date: 'June 18, 2026',
              },
              {
                image: '/blog-gold-bars.jpg',
                tag: 'RESERVES',
                tagColor: '#fffbeb',
                tagText: '#92400e',
                title: 'Central Banks Bought 244 Tonnes in Q1 — What It Means',
                date: 'June 15, 2026',
              },
            ].map((post, i) => (
              <div
                key={i}
                className="blog-mini-card"
                onClick={() => setBlogModalOpen(true)}
                style={{
                  borderRadius: 16,
                  overflow: 'hidden',
                  border: '1px solid #e5e7eb',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  background: '#fff',
                }}
              >
                <div style={{
                  backgroundImage: `url(${post.image})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  height: 160,
                }} />
                <div style={{ padding: '18px 20px' }}>
                  <span style={{ background: post.tagColor, color: post.tagText, fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 5, letterSpacing: 0.5 }}>{post.tag}</span>
                  <div style={{ fontWeight: 600, fontSize: 14, color: '#0f172a', marginTop: 10, lineHeight: 1.5 }}>{post.title}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>{post.date}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Blog Article Modal */}
      <Modal
        open={blogModalOpen}
        onCancel={() => setBlogModalOpen(false)}
        footer={null}
        width={900}
        centered
        styles={{ body: { padding: 0, maxHeight: '85vh', overflowY: 'auto' } }}
      >
        {/* Hero Banner */}
        <div style={{
          backgroundImage: 'linear-gradient(to bottom, rgba(15,23,42,0.3) 0%, rgba(15,23,42,0.7) 100%), url(/blog-gold-bars.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          padding: '60px 40px 40px',
          borderRadius: '8px 8px 0 0',
        }}>
          <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
            <span style={{ background: 'rgba(254,243,199,0.9)', color: '#92400e', fontSize: 11, fontWeight: 700, padding: '4px 12px', borderRadius: 6 }}>GOLD</span>
            <span style={{ background: 'rgba(238,242,255,0.9)', color: '#4338ca', fontSize: 11, fontWeight: 700, padding: '4px 12px', borderRadius: 6 }}>ANALYSIS</span>
          </div>
          <Title level={2} style={{ color: '#fff', fontWeight: 700, margin: '0 0 12px', fontSize: 28, lineHeight: 1.3 }}>
            Gold at a Crossroads: Why a Hawkish Fed Has Bullion on the Back Foot
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 14 }}>
            A financial analyst's breakdown of where gold sits, what's driving it, and the technical map that matters now.
          </Text>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 20 }}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #818cf8)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 700 }}>ZC</div>
            <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>Zig Capital Research &middot; June 21, 2026</Text>
          </div>
        </div>

        {/* Article Body */}
        <div style={{ padding: '36px 40px', fontSize: 15, lineHeight: 1.85, color: '#334155' }}>
          <p style={{ fontSize: 16, color: '#1e293b', fontWeight: 500, marginBottom: 24 }}>
            Gold has spent 2026 doing two things almost nobody positioned for: setting a blistering record, and then giving most of it back. After peaking at roughly $5,589 on January 28, spot gold trades near <strong>$4,156</strong> as of June 21 — a correction of about 25% from the high, and the first time the metal has closed below its 200-day moving average since October 2023.
          </p>
          <p>For traders and long-term holders alike, the question is the same: is this the end of the bull market, or a violent shakeout inside a structurally intact uptrend? The honest answer is that the fundamentals and the charts are telling different time horizons.</p>

          <div style={{ margin: '32px 0', borderRadius: 16, overflow: 'hidden' }}>
            <img src="/blog-gold-chart.jpg" alt="Gold trading chart analysis" style={{ width: '100%', display: 'block' }} />
          </div>

          <Title level={3} style={{ color: '#0f172a', fontWeight: 700, fontSize: 22, marginTop: 32 }}>Fundamental Analysis: A Tug-of-War Between Rates and Reserves</Title>

          <Title level={4} style={{ color: '#1e293b', fontWeight: 600, fontSize: 17, marginTop: 24 }}>The bearish driver: the Fed turned hawkish, and real yields rose</Title>
          <p>The single biggest weight on gold right now is monetary policy. At the June 16–17 FOMC meeting — the first chaired by Kevin Warsh — the Fed held its benchmark rate in the 3.5%–3.75% range, roughly as markets expected. The surprise was in the projections: nine of nineteen committee members signaled they may need to <strong>raise</strong> rates this year if inflation stays sticky, and Warsh's hawkish tone reinforced the message.</p>
          <p>This matters because gold pays no yield. When real (inflation-adjusted) yields rise and the dollar strengthens, the opportunity cost of holding a non-yielding asset goes up, and gold tends to weaken. Two shocks compounded this: a hotter-than-expected May jobs report (172,000 jobs vs. ~80,000 consensus) and May CPI running at 4.2% year-over-year — the highest since April 2023.</p>

          <div style={{ margin: '28px 0', borderRadius: 14, overflow: 'hidden' }}>
            <img src="/blog-fed-building.jpg" alt="Federal Reserve monetary policy" style={{ width: '100%', display: 'block' }} />
          </div>

          <Title level={4} style={{ color: '#1e293b', fontWeight: 600, fontSize: 17, marginTop: 24 }}>The geopolitical wildcard cuts both ways</Title>
          <p>Counterintuitively, the Middle East conflict has at times pressured gold rather than supporting it. Higher oil prices feed inflation expectations, which feed rate-hike expectations, which hurt gold — so bullion has lately traded with an unusual negative correlation to oil. A genuine peace deal could relieve inflation pressure (bullish for risk, mixed for gold), while renewed escalation could revive safe-haven demand.</p>

          <Title level={4} style={{ color: '#1e293b', fontWeight: 600, fontSize: 17, marginTop: 24 }}>The bullish anchor: central banks haven't stopped buying</Title>
          <p>Underneath the correction, the structural bid is intact. Central banks bought a net <strong>244 tonnes in Q1 2026</strong> and resumed adding in April, with China extending its reserve accumulation streak to 18 consecutive months. The World Gold Council reported record Q1 demand.</p>
          <p>Tellingly, major institutional year-end targets still sit well above spot: Goldman Sachs around $5,400, Morgan Stanley ~$5,200, UBS ~$5,500, and J.P. Morgan in the $5,200+ region. That's a 25%+ gap between where price is and where the desks think it ends the year.</p>

          <div style={{ background: '#f8fafc', borderLeft: '4px solid #6366f1', borderRadius: '0 12px 12px 0', padding: '20px 24px', margin: '28px 0', fontSize: 14, color: '#475569', lineHeight: 1.8 }}>
            <strong style={{ color: '#1e293b' }}>Fundamental bottom line:</strong> short-term direction is hostage to the Fed and the dollar (bearish for now); the long-term floor is built on central-bank demand and fiscal/debt concerns (bullish). That tension is the whole story.
          </div>

          <Title level={3} style={{ color: '#0f172a', fontWeight: 700, fontSize: 22, marginTop: 36 }}>Technical Analysis: The Charts Are Decisively Bearish — For Now</Title>
          <p>Where fundamentals are split, the technicals are not. Across major data providers the daily signal reads "strong sell," driven almost entirely by the moving-average structure.</p>
          <p><strong>Trend and moving averages.</strong> Gold has closed below its 200-day moving average for the first time since October 2023. The 200-day EMA, near <strong>$4,358</strong>, now acts as the first significant overhead resistance. The shorter-term averages have rolled over into a bearish stack, confirming downside momentum.</p>
          <p><strong>Momentum.</strong> RSI sits in the mid-30s — approaching but not yet at classic oversold (sub-30) territory. Some oscillators (CCI, Williams %R) have flipped to tentative buy signals, hinting at a short-term bounce that often punctuates a downtrend without reversing it.</p>

          {/* Key Levels Table */}
          <div style={{ overflowX: 'auto', margin: '28px 0' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#1e293b', borderBottom: '2px solid #e2e8f0' }}>Type</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#1e293b', borderBottom: '2px solid #e2e8f0' }}>Level (approx.)</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 600, color: '#1e293b', borderBottom: '2px solid #e2e8f0' }}>Significance</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Resistance', '$4,358', '200-day EMA — the line bulls must reclaim'],
                  ['Resistance', '$4,220–4,270', 'Broken support now flipped to resistance'],
                  ['Spot', '~$4,156', 'Current price'],
                  ['Support', '$4,115–4,120', 'Near-term demand zone (intraday floor)'],
                  ['Support', '$4,058–4,071', 'Next meaningful support on a breakdown'],
                  ['Support', '$4,000–4,027', 'Major round-number / structural floor'],
                  ['Target', '$3,800–3,900', 'Where a clean break of $4,000 leads'],
                ].map(([type, level, sig], i) => (
                  <tr key={i} style={{ background: type === 'Spot' ? '#fffbeb' : i % 2 === 0 ? '#fff' : '#f8fafc' }}>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid #e2e8f0', fontWeight: type === 'Spot' ? 700 : 500, color: type === 'Resistance' ? '#dc2626' : type === 'Support' ? '#16a34a' : '#1e293b' }}>{type}</td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid #e2e8f0', fontWeight: type === 'Spot' ? 700 : 400 }}>{level}</td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid #e2e8f0', color: '#64748b' }}>{sig}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Title level={3} style={{ color: '#0f172a', fontWeight: 700, fontSize: 22, marginTop: 36 }}>Putting It Together: The Analyst's View</Title>
          <p>Gold is in the awkward middle of a correction where the macro tape (hawkish Fed, strong dollar, firm yields) and the price tape (sub-200-day, strong-sell signals) agree on the near term — <em>lower or sideways-to-lower until the dollar rolls over or the Fed blinks.</em></p>
          <p>Yet the multi-year thesis — relentless central-bank accumulation, $37T+ U.S. federal debt with $1T+ in annual interest, and persistent reserve diversification — remains firmly intact, which is why institutional year-end targets still cluster 25%+ above spot.</p>
          <p>For traders, the playbook is respect the downtrend: levels over conviction, sells favored below $4,358, and a close below $4,000 as the signal that $3,800s are in play. For long-term allocators, this is the kind of drawdown the structural bull case has historically absorbed.</p>
          <p>Watch the cluster of data into month-end (PMIs June 23, core PCE and Q1 GDP June 25, Michigan inflation expectations June 26). Each is a chance for the dollar — and therefore gold — to find its next move.</p>

          <div style={{ background: '#f8fafc', borderRadius: 12, padding: '16px 20px', marginTop: 32, fontSize: 12, color: '#94a3b8', lineHeight: 1.7, fontStyle: 'italic' }}>
            This article is for informational purposes only and does not constitute financial advice. Prices and levels are as of June 21, 2026 and move constantly; verify live quotes before acting. Trading gold and leveraged instruments carries substantial risk of loss.
          </div>
        </div>
      </Modal>

      {/* Contact Section */}
      <section id="contact" style={{ padding: '100px 40px', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)', position: 'relative', overflow: 'hidden' }}>
        {/* Decorative elements */}
        <div style={{ position: 'absolute', top: -100, right: -100, width: 300, height: 300, borderRadius: '50%', background: 'rgba(99,102,241,0.06)' }} />
        <div style={{ position: 'absolute', bottom: -80, left: -80, width: 250, height: 250, borderRadius: '50%', background: 'rgba(99,102,241,0.04)' }} />
        <div style={{ position: 'absolute', top: '50%', left: '50%', width: 400, height: 400, borderRadius: '50%', background: 'rgba(37,99,235,0.03)', transform: 'translate(-50%, -50%)' }} />

        <div style={{ maxWidth: 1100, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{ textAlign: 'center', marginBottom: 56 }}>
            <Text style={{ color: '#818cf8', fontWeight: 600, fontSize: 13, textTransform: 'uppercase', letterSpacing: 2 }}>Get in Touch</Text>
            <Title level={2} style={{ margin: '10px 0 14px', fontWeight: 700, color: '#fff', fontSize: 36 }}>
              We'd Love to Hear From You
            </Title>
            <Paragraph style={{ color: 'rgba(255,255,255,0.5)', fontSize: 16, maxWidth: 550, margin: '0 auto', lineHeight: 1.7 }}>
              Have questions about our investment plans? Our team is ready to help you start your wealth-building journey.
            </Paragraph>
          </div>

          <div className="contact-grid">
            {[
              {
                icon: <PhoneOutlined style={{ fontSize: 22, color: '#fff' }} />,
                gradient: 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)',
                title: 'Call Us',
                desc: 'Speak directly with our team',
                lines: ['+254 708 898 668', '+254 100 930 727'],
              },
              {
                icon: <MailOutlined style={{ fontSize: 22, color: '#fff' }} />,
                gradient: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
                title: 'Email Us',
                desc: 'Get a response within 24 hours',
                lines: ['info@zci.com'],
              },
              {
                icon: <EnvironmentOutlined style={{ fontSize: 22, color: '#fff' }} />,
                gradient: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)',
                title: 'Visit Our Office',
                desc: 'Come see us in person',
                lines: ['Zig Capital Ltd', 'Nairobi, Kenya'],
              },
            ].map((card, i) => (
              <div
                key={i}
                className="contact-card"
                style={{
                  background: 'rgba(255,255,255,0.04)',
                  backdropFilter: 'blur(10px)',
                  borderRadius: 20,
                  padding: '36px 28px',
                  textAlign: 'center',
                  border: '1px solid rgba(255,255,255,0.08)',
                  transition: 'all 0.3s ease',
                }}
              >
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 16,
                    background: card.gradient,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 20,
                    boxShadow: '0 8px 20px rgba(99,102,241,0.25)',
                  }}
                >
                  {card.icon}
                </div>
                <div style={{ fontWeight: 700, fontSize: 18, color: '#fff', marginBottom: 6 }}>{card.title}</div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', marginBottom: 18 }}>{card.desc}</div>
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 18 }}>
                  {card.lines.map((line, j) => (
                    <div key={j} style={{ fontSize: 15, color: 'rgba(255,255,255,0.8)', lineHeight: 2, fontWeight: 500 }}>{line}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Business Hours Banner */}
          <div style={{
            marginTop: 48,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 16,
            padding: '24px 36px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 32,
            flexWrap: 'wrap',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <ClockCircleOutlined style={{ fontSize: 20, color: '#818cf8' }} />
              <div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: 500 }}>Business Hours</div>
                <div style={{ color: '#fff', fontSize: 14, fontWeight: 600 }}>Mon – Fri: 8:00 AM – 5:00 PM</div>
              </div>
            </div>
            <div style={{ width: 1, height: 36, background: 'rgba(255,255,255,0.1)' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <GlobalOutlined style={{ fontSize: 20, color: '#818cf8' }} />
              <div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: 500 }}>Timezone</div>
                <div style={{ color: '#fff', fontSize: 14, fontWeight: 600 }}>East Africa Time (EAT)</div>
              </div>
            </div>
            <div style={{ width: 1, height: 36, background: 'rgba(255,255,255,0.1)' }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <SafetyCertificateOutlined style={{ fontSize: 20, color: '#818cf8' }} />
              <div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: 500 }}>Regulated</div>
                <div style={{ color: '#fff', fontSize: 14, fontWeight: 600 }}>Licensed & Compliant</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        style={{
          background: '#1a1a2e',
          padding: '32px 40px',
          textAlign: 'center',
          margin: 0,
          width: '100%',
        }}
      >
        <div style={{
          color: 'rgba(255,255,255,0.4)',
          fontSize: 12,
          lineHeight: 1.7,
          maxWidth: 900,
          margin: '0 auto 20px',
          padding: '0 16px',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          paddingTop: 20,
        }}>
          <strong style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
            Risk Disclosure
          </strong>
          <br />
          Trading financial instruments on margin involves significant risk and is not suitable for all investors.
          Past performance is not indicative of future results. The high degree of leverage can work against you as
          well as for you. Before deciding to trade, you should carefully consider your investment objectives, level
          of experience, and risk appetite. There is a possibility that you could sustain a loss of some or all of
          your initial investment. You should be aware of all the risks associated with trading and seek advice from
          an independent financial advisor if you have any doubts. Zig Capital Ltd. does not accept liability for any
          loss or damage arising from the use of its platform or reliance on the information provided herein.
        </div>
        <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>
          All Rights Reserved by Zig Capital Ltd. Developed by Bluechange Technology.
        </div>
      </footer>

      {/* Responsive styles */}
      <style>{`
        html, body, #root { margin: 0; padding: 0; overflow-x: hidden; }
        html { scroll-behavior: smooth; }

        /* Fixed nav (64px) sits above the ticker bar; keep the ticker docked
           directly beneath it and offset anchor jumps so section headings
           aren't hidden under the fixed header. */
        .market-ticker-bar { top: 64px; }
        section[id] { scroll-margin-top: 112px; }

        @keyframes ticker-scroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .market-ticker-track {
          display: flex;
          align-items: center;
          width: max-content;
          animation: ticker-scroll 50s linear infinite;
        }
        .market-ticker-track:hover { animation-play-state: paused; }
        .market-ticker-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 0 20px;
          border-right: 1px solid rgba(255,255,255,0.08);
          white-space: nowrap;
          font-size: 13px;
          font-family: 'Inter', monospace, sans-serif;
        }
        .ticker-symbol { color: #94a3b8; font-weight: 600; font-size: 12px; letter-spacing: 0.5px; }
        .ticker-price { color: #f1f5f9; font-weight: 700; font-variant-numeric: tabular-nums; }
        .ticker-change { font-size: 11px; font-weight: 600; padding: 2px 6px; border-radius: 4px; }
        .ticker-change.positive { color: #4ade80; background: rgba(74,222,128,0.12); }
        .ticker-change.negative { color: #f87171; background: rgba(248,113,113,0.12); }
        .landing-nav {
          position: fixed; top: 0; left: 0; right: 0; z-index: 1000;
          background: rgba(255,255,255,0.95); backdrop-filter: blur(8px);
          border-bottom: 1px solid #f0f0f0; padding: 0 40px; height: 64px;
          display: flex; align-items: center; justify-content: space-between;
        }
        .nav-links {
          display: flex; align-items: center; gap: 24px;
        }
        .nav-links a {
          color: #475569; text-decoration: none; font-weight: 500; font-size: 14px;
          transition: color 0.2s;
        }
        .nav-links a:hover {
          color: #2563eb;
        }
        .mobile-menu-btn { display: none !important; }

        /* ===== Hero: desktop defaults ===== */
        .hero-overlay-desktop { display: block; }
        .hero-overlay-mobile { display: none; }
        .hero-badge {
          display: inline-block;
          background: rgba(255,255,255,0.15);
          color: #fff;
          padding: 6px 16px;
          border-radius: 20;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 24px;
          backdrop-filter: blur(4px);
        }
        .hero-highlight { color: #60a5fa; }
        .hero-title {
          font-size: 52px !important; font-weight: 800 !important; color: #fff !important;
          line-height: 1.15 !important; margin: 0 0 20px !important;
        }
        .hero-subtitle {
          font-size: 18px !important; color: rgba(255,255,255,0.85) !important; max-width: 600px;
          margin: 0 auto 36px !important; line-height: 1.7 !important;
        }
        .hero-buttons { display: flex; gap: 16px; justify-content: center; flex-wrap: wrap; }
        .hero-mobile-cta { display: none; }
        .trust-indicators { display: flex; justify-content: center; gap: 40px; margin-top: 60px; flex-wrap: wrap; }
        .trust-item { display: flex; align-items: center; gap: 8px; color: rgba(255,255,255,0.9); }
        .trust-icon { font-size: 20px; color: #60a5fa; }
        .trust-label { font-size: 14px; font-weight: 500; }
        .about-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 60px; align-items: center; }
        .plans-carousel-wrapper { overflow: hidden; margin: 0 -40px; padding: 0 40px; }
        .plans-carousel-track { display: flex; gap: 24px; width: max-content; animation: scrollPlans 20s linear infinite; }
        .plans-carousel-wrapper.paused .plans-carousel-track { animation-play-state: paused; }
        @keyframes scrollPlans { 0% { transform: translateX(0); } 100% { transform: translateX(calc(-33.333% - 16px)); } }
        .calc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
        .whyus-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; }
        .contact-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; }
        .blog-featured-card:hover { transform: translateY(-3px); box-shadow: 0 8px 32px rgba(0,0,0,0.12) !important; }
        .blog-mini-card:hover { transform: translateY(-4px); box-shadow: 0 8px 24px rgba(0,0,0,0.1) !important; }
        .blog-mini-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
        .contact-card:hover {
          background: rgba(255,255,255,0.08) !important;
          border-color: rgba(255,255,255,0.15) !important;
          transform: translateY(-4px);
          box-shadow: 0 12px 40px rgba(0,0,0,0.3);
        }

        @media (max-width: 1024px) {
          .whyus-grid { grid-template-columns: repeat(2, 1fr); }
          .plans-carousel-wrapper { margin: 0 -16px; padding: 0 16px; }
          .plans-carousel-track { gap: 16px; }
          .contact-grid { grid-template-columns: repeat(2, 1fr); }
          .blog-featured-card { grid-template-columns: 1fr !important; }
          .blog-mini-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }

        @media (max-width: 768px) {
          .landing-nav { padding: 0 16px; }
          .nav-links { display: none !important; }
          .mobile-menu-btn { display: inline-flex !important; }

          section { padding: 50px 16px !important; }
          .hero-section { padding: 140px 28px 48px !important; min-height: auto !important; }

          /* Swap overlays: hide desktop flat overlay, show mobile gradient */
          .hero-overlay-desktop { display: none !important; }
          .hero-overlay-mobile { display: block !important; }

          .hero-badge {
            font-size: 11px !important; padding: 5px 14px !important;
            margin-bottom: 18px !important; letter-spacing: 0.5px;
          }
          .hero-title { font-size: 32px !important; line-height: 1.2 !important; margin-bottom: 14px !important; }
          .hero-highlight { color: #60a5fa; }
          .hero-subtitle {
            font-size: 14px !important; line-height: 1.65 !important;
            margin: 0 auto 28px !important; max-width: 90% !important;
          }
          .hero-buttons {
            flex-direction: column; align-items: center; gap: 12px;
          }
          .hero-btn-primary,
          .hero-btn-secondary {
            width: 100% !important; max-width: 320px !important; height: 46px !important;
            font-size: 14px !important; border-radius: 10px !important;
          }
          .hero-btn-secondary { background: rgba(255,255,255,0.12) !important; color: #fff !important; border: 1px solid rgba(255,255,255,0.25) !important; }
          .hero-btn-secondary:hover { background: rgba(255,255,255,0.2) !important; border-color: rgba(255,255,255,0.4) !important; }

          .hero-mobile-cta {
            display: block; margin-top: 16px; margin-bottom: 4px;
          }

          .trust-indicators {
            gap: 16px !important; margin-top: 32px !important;
            flex-wrap: nowrap; justify-content: center;
          }
          .trust-item {
            flex-direction: column; gap: 4px !important; text-align: center;
            background: rgba(255,255,255,0.08); backdrop-filter: blur(6px);
            border: 1px solid rgba(255,255,255,0.1);
            border-radius: 12px; padding: 12px 14px;
          }
          .trust-icon { font-size: 18px !important; }
          .trust-label { font-size: 11px !important; font-weight: 500; white-space: nowrap; }

          .about-grid { grid-template-columns: 1fr !important; gap: 32px; }
          .plans-carousel-card { flex: 0 0 calc(100% - 16px) !important; }
          .calc-grid { grid-template-columns: 1fr !important; gap: 24px; }
          .whyus-grid { grid-template-columns: repeat(2, 1fr) !important; }
          .contact-grid { grid-template-columns: 1fr !important; }
          .blog-featured-card { grid-template-columns: 1fr !important; }
          .blog-mini-grid { grid-template-columns: 1fr !important; }

          .testimonial-nav-btn { width: 32px !important; height: 32px !important; }
          .testimonial-nav-prev { left: -4px !important; }
          .testimonial-nav-next { right: -4px !important; }

          footer { padding: 24px 16px !important; }
        }

        @media (max-width: 576px) {
          .hero-section { padding: 130px 20px 40px !important; }
          .hero-title { font-size: 28px !important; line-height: 1.22 !important; }
          .hero-subtitle { font-size: 13px !important; margin-bottom: 22px !important; }
          .hero-badge { font-size: 10px !important; padding: 4px 12px !important; margin-bottom: 14px !important; }
          .trust-indicators { gap: 10px !important; margin-top: 24px !important; }
          .trust-item { padding: 10px 10px !important; }
          .trust-label { font-size: 10px !important; }
          .whyus-grid { grid-template-columns: 1fr !important; }
          section { padding: 40px 12px !important; }
        }

        @media (max-width: 480px) {
          .hero-title { font-size: 26px !important; }
          .hero-btn-primary, .hero-btn-secondary { max-width: 100% !important; }
          .trust-indicators {
            gap: 8px !important;
          }
          .trust-item { padding: 8px 8px !important; border-radius: 10px !important; }
          .trust-icon { font-size: 16px !important; }
          .testimonial-nav-prev { left: 2px !important; }
          .testimonial-nav-next { right: 2px !important; }
        }
        @media (max-width: 360px) {
          .hero-section { padding: 120px 16px 32px !important; }
          .hero-title { font-size: 24px !important; }
          .hero-subtitle { font-size: 12px !important; }
          .hero-btn-primary, .hero-btn-secondary { height: 42px !important; font-size: 13px !important; }
          section { padding: 32px 8px !important; }
          .landing-nav { padding: 0 10px !important; height: 56px !important; }
          .market-ticker-bar { top: 56px; }
          section[id] { scroll-margin-top: 104px; }
          footer { padding: 20px 8px !important; }
        }
      `}</style>

      {/* Floating WhatsApp Button */}
      {whatsappNumber && (
        <a
          href={`https://wa.me/${whatsappNumber.replace(/[^0-9]/g, '')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="whatsapp-float"
          style={{
            position: 'fixed',
            bottom: 28,
            right: 28,
            width: 60,
            height: 60,
            borderRadius: '50%',
            background: '#25d366',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(37,211,102,0.4)',
            zIndex: 1000,
            transition: 'transform 0.2s, box-shadow 0.2s',
            cursor: 'pointer',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.1)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(37,211,102,0.5)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(37,211,102,0.4)'; }}
        >
          <svg viewBox="0 0 24 24" width="32" height="32" fill="#fff">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
          </svg>
        </a>
      )}
    </div>
  );
};

export default LandingPage;
