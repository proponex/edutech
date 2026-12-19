'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Flag, GraduationCap, Shield } from 'lucide-react';
import { ReportIssueModal } from '@/components/shared/ReportIssueModal';

interface FooterProps {
  variant?: 'default' | 'student';
  tone?: 'auto' | 'dashboard' | 'light';
}

const DASHBOARD_PREFIXES = [
  '/student',
  '/teacher',
  '/parent',
  '/admin',
  '/channels',
  '/watch',
  '/live',
];

function isDashboardPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return DASHBOARD_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

const FOOTER_CONFIG = {
  default: {
    brandName: 'EDUTECH',
    brandTagline: 'Digital Classroom',
    brandHref: '/',
    description:
      'A comprehensive digital replacement for traditional tuition. Tailored for Kindergarten through Class 12 students, parents, and certified educators.',
    col2Title: 'Explore',
    col2Links: [
      { label: 'How It Works', href: '/#how-it-works' },
      { label: 'Platform Features', href: '/#features' },
      { label: 'Create Account', href: '/signup' },
    ],
    col3Title: 'Portals',
    col3Links: [
      { label: 'Student Portal', href: '/student' },
      { label: 'Parent Portal', href: '/parent' },
      { label: 'Teacher Dashboard', href: '/teacher' },
      { label: 'Account Sign In', href: '/' },
    ],
    copyrightName: 'EduTech',
  },
  student: {
    brandName: 'Prepnx',
    brandTagline: 'Student Portal',
    brandHref: '/student',
    description:
      'Structured video lessons, interactive bookshelf classes, and verifiable concept mastery for Kindergarten through Class 12 learners.',
    col2Title: 'Quick Links',
    col2Links: [
      { label: 'Home', href: '/student' },
      { label: 'Channels', href: '/student?tab=channels' },
      { label: 'Analysis', href: '/student?tab=analysis' },
      { label: 'Subscription', href: '/student/payments' },
    ],
    col3Title: 'Classes',
    col3Links: [
      { label: 'Kindergarten – UKG', href: '/student?tab=search' },
      { label: 'Class 1 – 5', href: '/student?tab=search' },
      { label: 'Class 6 – 8', href: '/student?tab=search' },
      { label: 'Class 9 – 12', href: '/student?tab=search' },
    ],
    copyrightName: 'Prepnx',
  },
} as const;

/**
 * Multi-layered vector wave backdrop in layered neutral shades of grey
 * giving each dashboard and landing footer a cohesive architectural silhouette.
 */
function FooterWaveBackdrop({ isDashboardSurface }: { isDashboardSurface: boolean }) {
  if (isDashboardSurface) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-none select-none"
        style={{
          background:
            'linear-gradient(125deg, #2A2A2A 0%, #303030 40%, #363636 74%, #242424 100%)',
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 46% 85% at 14% 6%, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0) 70%), radial-gradient(ellipse 44% 85% at 86% 6%, rgba(212, 212, 212, 0.05) 0%, rgba(212, 212, 212, 0) 72%)',
          }}
        />
        <svg
          viewBox="0 0 1440 340"
          preserveAspectRatio="none"
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="ftrSilkWave1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4A4A4A" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#5C5C5C" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4A4A4A" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="ftrSilkWave2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#333333" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#3D3D3D" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#333333" stopOpacity="0.58" />
            </linearGradient>
            <linearGradient id="ftrSilkWave3" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#222222" stopOpacity="0.58" />
              <stop offset="50%" stopColor="#1A1A1A" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#222222" stopOpacity="0.58" />
            </linearGradient>
          </defs>

          <path
            d="M0,126 C270,58 580,192 920,108 C1155,50 1310,98 1440,54 L1440,340 L0,340 Z"
            fill="url(#ftrSilkWave1)"
          />
          <path
            d="M0,126 C270,58 580,192 920,108 C1155,50 1310,98 1440,54"
            fill="none"
            stroke="#D4D4D4"
            strokeOpacity="0.22"
            strokeWidth="1.4"
          />

          <path
            d="M0,214 C310,148 640,262 995,182 C1215,132 1350,174 1440,136 L1440,340 L0,340 Z"
            fill="url(#ftrSilkWave2)"
          />
          <path
            d="M0,214 C310,148 640,262 995,182 C1215,132 1350,174 1440,136"
            fill="none"
            stroke="#A3A3A3"
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />

          <path
            d="M0,278 C365,244 740,316 1110,264 C1275,240 1370,268 1440,256 L1440,340 L0,340 Z"
            fill="url(#ftrSilkWave3)"
          />
          <path
            d="M0,278 C365,244 740,316 1110,264 C1275,240 1370,268 1440,256"
            fill="none"
            stroke="#737373"
            strokeOpacity="0.3"
            strokeWidth="1.2"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-none select-none"
      style={{
        background:
          'linear-gradient(135deg, #2A2A2A 0%, #333333 50%, #242424 100%)',
      }}
    >
      <svg
        viewBox="0 0 1440 340"
        preserveAspectRatio="none"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M0,0 L1440,0 L1440,86 C1220,138 960,42 640,98 C390,142 190,62 0,112 Z"
          fill="#3B3B3B"
          opacity="0.3"
        />
        <path
          d="M0,196 C260,142 520,238 830,152 C1105,76 1285,126 1440,68 L1440,340 L0,340 Z"
          fill="#333333"
          opacity="0.6"
        />
        <path
          d="M0,234 C330,170 610,282 975,198 C1205,146 1350,190 1440,148 L1440,340 L0,340 Z"
          fill="#2A2A2A"
          opacity="0.78"
        />
        <path
          d="M0,298 C385,258 735,326 1095,278 C1265,256 1365,286 1440,276 L1440,340 L0,340 Z"
          fill="#222222"
          opacity="0.88"
        />
      </svg>
    </div>
  );
}

export function Footer({ variant = 'default', tone = 'auto' }: FooterProps) {
  const pathname = usePathname();
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const cfg = FOOTER_CONFIG[variant];
  const useDashboardSurface =
    tone === 'dashboard' ||
    (tone === 'auto' && (variant === 'student' || isDashboardPath(pathname)));

  return (
    <footer
      className="relative overflow-hidden mt-auto w-full bg-[#2A2A2A] border-t border-[#3D3D3D] rounded-none text-[#F5F5F5]"
    >
      <FooterWaveBackdrop isDashboardSurface={useDashboardSurface} />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Col 1: Brand & Summary */}
          <div className="lg:col-span-2 space-y-4">
            <Link href={cfg.brandHref} className="inline-flex items-center gap-3 group">
              <div className="w-11 h-11 rounded-xl bg-white/10 backdrop-blur-md border border-white/25 shadow-sm flex items-center justify-center group-hover:scale-105 group-hover:bg-white/16 group-hover:border-[#6B6B6B] transition-all text-white">
                <GraduationCap className="w-6 h-6 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="brand-wordmark text-2xl tracking-tight text-white">
                  {cfg.brandName}
                </span>
                <span className="brand-tagline text-[10px] text-[#F97316] uppercase">
                  {cfg.brandTagline}
                </span>
              </div>
            </Link>
            <p className="footer-description text-sm text-[#D4D4D4] max-w-sm leading-relaxed">
              {cfg.description}
            </p>
          </div>

          {/* Col 2 */}
          <div>
            <h4 className="font-section-heading font-bold text-xs uppercase tracking-widest text-white mb-4">
              {cfg.col2Title}
            </h4>
            <ul className="space-y-2.5 text-sm font-semibold">
              {cfg.col2Links.map((link) => (
                <li key={link.label}>
                  <Link
                    className="nav-ui-action text-[#D4D4D4] hover:text-white transition-colors"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3 */}
          <div>
            <h4 className="font-section-heading font-bold text-xs uppercase tracking-widest text-white mb-4">
              {cfg.col3Title}
            </h4>
            <ul className="space-y-2.5 text-sm font-semibold">
              {cfg.col3Links.map((link) => (
                <li key={link.label}>
                  <Link
                    className="nav-ui-action text-[#D4D4D4] hover:text-white transition-colors"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 4: Support & Trust */}
          <div>
            <h4 className="font-section-heading font-bold text-xs uppercase tracking-widest text-white mb-4">
              Support &amp; Trust
            </h4>
            <ul className="space-y-2.5 text-sm font-semibold">
              <li>
                <span className="text-xs text-[#A3A3A3] block font-medium">
                  Need assistance?
                </span>
                <a
                  className="text-[#F5F5F5] hover:text-white font-bold text-xs transition-colors"
                  href="mailto:support@edutech.internal"
                >
                  support@edutech.internal
                </a>
              </li>
              <li className="pt-1">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="nav-ui-action inline-flex items-center gap-1.5 text-[#E5E5E5] hover:text-white underline-offset-4 hover:underline transition-colors text-xs cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  <span>Report an Issue</span>
                </button>
              </li>
              <li>
                <Link
                  className="text-[#D4D4D4] hover:text-white transition-colors text-xs"
                  href="/privacy"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  className="text-[#D4D4D4] hover:text-white transition-colors text-xs"
                  href="/terms"
                >
                  Terms of Service
                </Link>
              </li>
              <li className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/12 backdrop-blur-md border border-white/25 shadow-xs text-[11px] font-extrabold text-[#F5F5F5]">
                  <Shield className="w-3.5 h-3.5 text-[#D4D4D4] shrink-0" />
                  <span>Verified &amp; Encrypted Platform</span>
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A3A3A3] font-medium">
          <p>&copy; 2026 {cfg.copyrightName}. All rights reserved. Empowering learners everywhere.</p>
          <p className="font-bold text-[#E5E5E5]">
            Designed for K–12 Academic Excellence
          </p>
        </div>
      </div>

      {reportModalOpen && (
        <ReportIssueModal
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
        />
      )}
    </footer>
  );
}
