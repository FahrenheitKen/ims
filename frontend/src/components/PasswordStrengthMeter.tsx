import React from 'react';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';

interface Props {
  password: string;
}

const REQUIREMENT_LABELS: { key: string; label: string; test: (p: string) => boolean }[] = [
  { key: 'length', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { key: 'lowercase', label: 'One lowercase letter (a-z)', test: (p) => /[a-z]/.test(p) },
  { key: 'uppercase', label: 'One uppercase letter (A-Z)', test: (p) => /[A-Z]/.test(p) },
  { key: 'number', label: 'One number (0-9)', test: (p) => /\d/.test(p) },
  { key: 'special', label: 'One special character (!@#$…)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const PasswordStrengthMeter: React.FC<Props> = ({ password }) => {
  const requirements = React.useMemo(
    () => REQUIREMENT_LABELS.map(r => ({ label: r.label, met: r.test(password) })),
    [password]
  );

  const strength = requirements.filter(r => r.met).length;
  const barColor = strength <= 2 ? '#ef4444' : strength <= 3 ? '#f59e0b' : strength === 4 ? '#22c55e' : '#16a34a';
  const label = strength <= 2 ? 'Weak' : strength <= 3 ? 'Fair' : strength === 4 ? 'Good' : 'Strong';

  return (
    <div style={{ marginTop: 4 }}>
      <div style={{ display: 'flex', gap: 4 }}>
        {[1, 2, 3, 4, 5].map(i => (
          <div
            key={i}
            style={{
              height: 5,
              flex: 1,
              borderRadius: 3,
              background: i <= strength ? barColor : '#e2e8f0',
              transition: 'background 0.2s',
            }}
          />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: strength > 0 ? barColor : '#94a3b8' }}>
          {strength > 0 ? `${label} — ${strength}/5` : 'Enter a password to check strength'}
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px 14px', marginTop: 8 }}>
        {requirements.map((r, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: r.met ? 500 : 400,
              color: r.met ? '#16a34a' : '#94a3b8',
            }}
          >
            {r.met ? (
              <CheckOutlined style={{ color: '#16a34a', fontSize: 12 }} />
            ) : (
              <CloseOutlined style={{ color: '#cbd5e1', fontSize: 11 }} />
            )}
            {r.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export default PasswordStrengthMeter;