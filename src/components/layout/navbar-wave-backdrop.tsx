'use client';

import React from 'react';

/**
 * Animated seamless silk-wave backdrop exclusively for dashboard navbars (`transform: translate3d` only).
 * Matches the rich midnight-indigo -> royal-violet palette (#180541 .. #8C52FF).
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
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none transition-[border-radius] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${radiusClass}`}
      style={{
        background:
          'linear-gradient(112deg, #321078 0%, #5B25C9 28%, #2E0E70 58%, #4F1FB8 82%, #1D064C 100%)',
      }}
    >
      {/* Soft top-left & top-right luminous violet wash */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 120% at 14% -10%, rgba(145, 92, 255, 0.52) 0%, rgba(145, 92, 255, 0) 70%), radial-gradient(ellipse 44% 120% at 86% -12%, rgba(140, 82, 255, 0.44) 0%, rgba(140, 82, 255, 0) 72%)',
        }}
      />

      {/* Animated Wave Layer 1: Upper bright violet silk ribbon (flows left smoothly) */}
      <svg
        viewBox="0 0 2880 100"
        preserveAspectRatio="none"
        className="nav-wave-layer nav-wave-flow-slow absolute inset-y-0 left-0 h-full w-[200%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="navSilkGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8A4FFF" stopOpacity="0.46" />
            <stop offset="25%" stopColor="#5D26CE" stopOpacity="0.34" />
            <stop offset="50%" stopColor="#8A4FFF" stopOpacity="0.46" />
            <stop offset="75%" stopColor="#5D26CE" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#8A4FFF" stopOpacity="0.46" />
          </linearGradient>
        </defs>
        <path
          d="M0,36 C210,36 210,72 420,72 C660,72 660,20 900,20 C1170,20 1170,36 1440,36 C1650,36 1650,72 1860,72 C2100,72 2100,20 2340,20 C2610,20 2610,36 2880,36 L2880,100 L0,100 Z"
          fill="url(#navSilkGrad1)"
        />
        <path
          d="M0,36 C210,36 210,72 420,72 C660,72 660,20 900,20 C1170,20 1170,36 1440,36 C1650,36 1650,72 1860,72 C2100,72 2100,20 2340,20 C2610,20 2610,36 2880,36"
          fill="none"
          stroke="#B48BFF"
          strokeOpacity="0.48"
          strokeWidth="1.6"
        />
      </svg>

      {/* Animated Wave Layer 2: Mid deep-violet fold (counter-flows right for silk depth) */}
      <svg
        viewBox="0 0 2880 100"
        preserveAspectRatio="none"
        className="nav-wave-layer nav-wave-flow-reverse absolute inset-y-0 left-0 h-full w-[200%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="navSilkGrad2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#260A5E" stopOpacity="0.62" />
            <stop offset="25%" stopColor="#461AA3" stopOpacity="0.52" />
            <stop offset="50%" stopColor="#260A5E" stopOpacity="0.62" />
            <stop offset="75%" stopColor="#461AA3" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#260A5E" stopOpacity="0.62" />
          </linearGradient>
        </defs>
        <path
          d="M0,62 C260,62 260,26 520,26 C770,26 770,78 1020,78 C1230,78 1230,62 1440,62 C1700,62 1700,26 1960,26 C2210,26 2210,78 2460,78 C2670,78 2670,62 2880,62 L2880,100 L0,100 Z"
          fill="url(#navSilkGrad2)"
        />
        <path
          d="M0,62 C260,62 260,26 520,26 C770,26 770,78 1020,78 C1230,78 1230,62 1440,62 C1700,62 1700,26 1960,26 C2210,26 2210,78 2460,78 C2670,78 2670,62 2880,62"
          fill="none"
          stroke="#9763FF"
          strokeOpacity="0.4"
          strokeWidth="1.4"
        />
      </svg>

      {/* Animated Wave Layer 3: Foreground midnight indigo-violet swell */}
      <svg
        viewBox="0 0 2880 100"
        preserveAspectRatio="none"
        className="nav-wave-layer nav-wave-flow-fast absolute inset-y-0 left-0 h-full w-[200%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="navSilkGrad3" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#17043D" stopOpacity="0.72" />
            <stop offset="25%" stopColor="#351180" stopOpacity="0.56" />
            <stop offset="50%" stopColor="#17043D" stopOpacity="0.72" />
            <stop offset="75%" stopColor="#351180" stopOpacity="0.56" />
            <stop offset="100%" stopColor="#17043D" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        <path
          d="M0,76 C180,76 180,46 360,46 C620,46 620,86 880,86 C1160,86 1160,76 1440,76 C1620,76 1620,46 1800,46 C2060,46 2060,86 2320,86 C2600,86 2600,76 2880,76 L2880,100 L0,100 Z"
          fill="url(#navSilkGrad3)"
        />
        <path
          d="M0,76 C180,76 180,46 360,46 C620,46 620,86 880,86 C1160,86 1160,76 1440,76 C1620,76 1620,46 1800,46 C2060,46 2060,86 2320,86 C2600,86 2600,76 2880,76"
          fill="none"
          stroke="#A678FF"
          strokeOpacity="0.34"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}
