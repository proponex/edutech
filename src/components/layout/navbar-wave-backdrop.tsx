'use client';

import React from 'react';

/**
 * Animated seamless silk-wave backdrop exclusively for dashboard navbars (`transform: translate3d` only).
 * Uses global purple-magenta gradient tokens (--grad-nav, --primary-light, --magenta).
 */
export function NavbarWaveBackdrop({
  isRounded = true,
  roundedClassName,
}: {
  isRounded?: boolean;
  roundedClassName?: string;
}) {
  const radiusClass = roundedClassName || (isRounded ? 'rounded-full' : 'rounded-none');
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none backdrop-blur-md transition-[border-radius] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${radiusClass}`}
      style={{
        background: 'var(--grad-nav)',
      }}
    >
      {/* Soft top-left & top-right luminous violet/magenta wash */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 120% at 14% -10%, rgba(168, 85, 247, 0.35) 0%, rgba(168, 85, 247, 0) 70%), radial-gradient(ellipse 44% 120% at 86% -12%, rgba(217, 70, 239, 0.25) 0%, rgba(217, 70, 239, 0) 72%)',
        }}
      />

      {/* Animated Wave Layer 1: Upper bright purple silk ribbon (flows left smoothly) */}
      <svg
        viewBox="0 0 2880 100"
        preserveAspectRatio="none"
        className="nav-wave-layer nav-wave-flow-slow absolute inset-y-0 left-0 h-full w-[200%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="navSilkGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--primary-light)" stopOpacity="0.35" />
            <stop offset="25%" stopColor="var(--magenta)" stopOpacity="0.25" />
            <stop offset="50%" stopColor="var(--primary-light)" stopOpacity="0.35" />
            <stop offset="75%" stopColor="var(--magenta)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--primary-light)" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <path
          d="M0,36 C210,36 210,72 420,72 C660,72 660,20 900,20 C1170,20 1170,36 1440,36 C1650,36 1650,72 1860,72 C2100,72 2100,20 2340,20 C2610,20 2610,36 2880,36 L2880,100 L0,100 Z"
          fill="url(#navSilkGrad1)"
        />
        <path
          d="M0,36 C210,36 210,72 420,72 C660,72 660,20 900,20 C1170,20 1170,36 1440,36 C1650,36 1650,72 1860,72 C2100,72 2100,20 2340,20 C2610,20 2610,36 2880,36"
          fill="none"
          stroke="rgba(168, 85, 247, 0.35)"
          strokeWidth="1.6"
        />
      </svg>

      {/* Animated Wave Layer 2: Mid deep-violet/magenta fold (counter-flows right for silk depth) */}
      <svg
        viewBox="0 0 2880 100"
        preserveAspectRatio="none"
        className="nav-wave-layer nav-wave-flow-reverse absolute inset-y-0 left-0 h-full w-[200%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="navSilkGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--bg-purple)" stopOpacity="0.58" />
            <stop offset="25%" stopColor="var(--primary)" stopOpacity="0.32" />
            <stop offset="50%" stopColor="var(--bg-purple)" stopOpacity="0.58" />
            <stop offset="75%" stopColor="var(--primary)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--bg-purple)" stopOpacity="0.58" />
          </linearGradient>
        </defs>
        <path
          d="M0,62 C260,62 260,26 520,26 C770,26 770,78 1020,78 C1230,78 1230,62 1440,62 C1700,62 1700,26 1960,26 C2210,26 2210,78 2460,78 C2670,78 2670,62 2880,62 L2880,100 L0,100 Z"
          fill="url(#navSilkGrad2)"
        />
        <path
          d="M0,62 C260,62 260,26 520,26 C770,26 770,78 1020,78 C1230,78 1230,62 1440,62 C1700,62 1700,26 1960,26 C2210,26 2210,78 2460,78 C2670,78 2670,62 2880,62"
          fill="none"
          stroke="rgba(217, 70, 239, 0.25)"
          strokeWidth="1.4"
        />
      </svg>

      {/* Animated Wave Layer 3: Foreground deep navy-violet crest */}
      <svg
        viewBox="0 0 2880 100"
        preserveAspectRatio="none"
        className="nav-wave-layer nav-wave-flow-fast absolute inset-y-0 left-0 h-full w-[200%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="navSilkGrad3" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--bg-deep)" stopOpacity="0.72" />
            <stop offset="25%" stopColor="var(--bg-purple)" stopOpacity="0.56" />
            <stop offset="50%" stopColor="var(--bg-deep)" stopOpacity="0.72" />
            <stop offset="75%" stopColor="var(--bg-purple)" stopOpacity="0.56" />
            <stop offset="100%" stopColor="var(--bg-deep)" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        <path
          d="M0,76 C180,76 180,46 360,46 C620,46 620,86 880,86 C1160,86 1160,76 1440,76 C1620,76 1620,46 1800,46 C2060,46 2060,86 2320,86 C2600,86 2600,76 2880,76 L2880,100 L0,100 Z"
          fill="url(#navSilkGrad3)"
        />
        <path
          d="M0,76 C180,76 180,46 360,46 C620,46 620,86 880,86 C1160,86 1160,76 1440,76 C1620,76 1620,46 1800,46 C2060,46 2060,86 2320,86 C2600,86 2600,76 2880,76"
          fill="none"
          stroke="rgba(168, 85, 247, 0.35)"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}
