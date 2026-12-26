import React, { useId } from 'react';

export interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 28,
  showWordmark = false,
  subtitle,
}) => {
  const uid = useId();
  const gradId = `vc-grad-${uid}`;
  const bgId = `vc-bg-${uid}`;

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-label="VeriCall Integrity logo"
      >
        <defs>
          <linearGradient id={gradId} x1="12" y1="14" x2="52" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="55%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
          <linearGradient id={bgId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#131B2E" />
            <stop offset="100%" stopColor="#0B0F17" />
          </linearGradient>
        </defs>

        <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
        <rect x="1" y="1" width="62" height="62" rx="15" stroke="#222F46" strokeWidth="1.5" />

        <path
          d="M16 15V26.5C16 39 24.5 47 32 52C39.5 47 48 39 48 26.5V15"
          stroke={`url(#${gradId})`}
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <circle cx="32" cy="29.5" r="10.2" stroke={`url(#${gradId})`} strokeWidth="2.8" />

        <line x1="28.2" y1="27.2" x2="28.2" y2="31.4" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="32" y1="25.2" x2="32" y2="32.2" stroke="#7DD3FC" strokeWidth="2.4" strokeLinecap="round" />
        <line x1="35.8" y1="27.2" x2="35.8" y2="31.4" stroke="#A78BFA" strokeWidth="2.2" strokeLinecap="round" />

        <circle cx="32" cy="35.8" r="1.7" fill="#34D399" />
      </svg>

      {showWordmark && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
            VeriCall
          </span>
          {subtitle && (
            <span style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
