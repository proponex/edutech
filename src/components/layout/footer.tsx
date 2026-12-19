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
 * Multi-layered vector wave backdrop giving each dashboard and landing footer
 * a bespoke architectural silhouette without external textures or blur blobs.
 */
function FooterWaveBackdrop({ isDashboardPurple }: { isDashboardPurple: boolean }) {
  if (isDashboardPurple) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-none select-none"
        style={{
          background:
            'linear-gradient(125deg, #270A63 0%, #3E1594 34%, #5723C5 66%, #1E074D 100%)',
        }}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 46% 85% at 14% 6%, rgba(145, 92, 255, 0.48) 0%, rgba(145, 92, 255, 0) 70%), radial-gradient(ellipse 44% 85% at 86% 6%, rgba(138, 80, 255, 0.42) 0%, rgba(138, 80, 255, 0) 72%)',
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
              <stop offset="0%" stopColor="#8A50FF" stopOpacity="0.4" />
              <stop offset="50%" stopColor="#5D26CE" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#854AF9" stopOpacity="0.38" />
            </linearGradient>
            <linearGradient id="ftrSilkWave2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#260A5E" stopOpacity="0.72" />
              <stop offset="55%" stopColor="#3B138B" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#1B0648" stopOpacity="0.78" />
            </linearGradient>
            <linearGradient id="ftrSilkWave3" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#17053D" stopOpacity="0.86" />
              <stop offset="50%" stopColor="#280B62" stopOpacity="0.74" />
              <stop offset="100%" stopColor="#130334" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* Static silky violet highlight fold */}
          <path
            d="M0,126 C270,58 580,192 920,108 C1155,50 1310,98 1440,54 L1440,340 L0,340 Z"
            fill="url(#ftrSilkWave1)"
          />
          <path
            d="M0,126 C270,58 580,192 920,108 C1155,50 1310,98 1440,54"
            fill="none"
            stroke="#AC7DFF"
            strokeOpacity="0.4"
            strokeWidth="1.6"
          />

          {/* Static mid royal-indigo ribbon */}
          <path
            d="M0,214 C310,148 640,262 995,182 C1215,132 1350,174 1440,136 L1440,340 L0,340 Z"
            fill="url(#ftrSilkWave2)"
          />
          <path
            d="M0,214 C310,148 640,262 995,182 C1215,132 1350,174 1440,136"
            fill="none"
            stroke="#935CFF"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />

          {/* Static deep midnight foreground crest */}
          <path
            d="M0,278 C365,244 740,316 1110,264 C1275,240 1370,268 1440,256 L1440,340 L0,340 Z"
            fill="url(#ftrSilkWave3)"
          />
          <path
            d="M0,278 C365,244 740,316 1110,264 C1275,240 1370,268 1440,256"
            fill="none"
            stroke="#A474FF"
            strokeOpacity="0.28"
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
    >
      <svg
        viewBox="0 0 1440 340"
        preserveAspectRatio="none"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M0,0 L1440,0 L1440,86 C1220,138 960,42 640,98 C390,142 190,62 0,112 Z"
          fill="#F8F5FF"
          opacity="0.85"
        />
        <path
          d="M0,196 C260,142 520,238 830,152 C1105,76 1285,126 1440,68 L1440,340 L0,340 Z"
          fill="#F3EDFF"
          opacity="0.72"
        />
        <path
          d="M0,234 C330,170 610,282 975,198 C1205,146 1350,190 1440,148 L1440,340 L0,340 Z"
          fill="#ECE3FF"
          opacity="0.75"
        />
        <path
          d="M0,298 C385,258 735,326 1095,278 C1265,256 1365,286 1440,276 L1440,340 L0,340 Z"
          fill="#DCCFFF"
          opacity="0.62"
        />
      </svg>
    </div>
  );
}

export function Footer({ variant = 'default', tone = 'auto' }: FooterProps) {
  const pathname = usePathname();
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const cfg = FOOTER_CONFIG[variant];
  const useDashboardPurple =
    tone === 'dashboard' ||
    (tone === 'auto' && (variant === 'student' || isDashboardPath(pathname)));

  return (
    <footer
      className={
        useDashboardPurple
          ? 'relative overflow-hidden mt-auto w-full bg-[#270A63] border-t border-[#1E074D]/25 rounded-none text-white'
          : 'relative overflow-hidden mt-auto w-full bg-white dark:bg-neutral-950 border-t border-[#525866] dark:border-neutral-800 rounded-none text-[#111111] dark:text-neutral-100'
      }
    >
      <FooterWaveBackdrop isDashboardPurple={useDashboardPurple} />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Col 1: Brand & Summary */}
          <div className="lg:col-span-2 space-y-4">
            <Link href={cfg.brandHref} className="inline-flex items-center gap-3 group">
              <div className="w-11 h-11 rounded-xl bg-[#7C42F5] border border-white/25 shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform text-white">
                <GraduationCap className="w-6 h-6 text-white" />
              </div>
              <div className="flex flex-col">
                <span
                  className={
                    useDashboardPurple
                      ? 'brand-wordmark text-2xl tracking-tight text-white'
                      : 'brand-wordmark text-2xl tracking-tight text-[#111111] dark:text-white'
                  }
                >
                  {cfg.brandName}
                </span>
                <span
                  className={
                    useDashboardPurple
                      ? 'brand-tagline text-[10px] text-[#DCCFFF] uppercase'
                      : 'brand-tagline text-[10px] text-[#6244A6] dark:text-primary-400 uppercase'
                  }
                >
                  {cfg.brandTagline}
                </span>
              </div>
            </Link>
            <p
              className={
                useDashboardPurple
                  ? 'footer-description text-sm text-white/85 max-w-sm leading-relaxed'
                  : 'footer-description text-sm text-[#334155] dark:text-neutral-400 max-w-sm leading-relaxed'
              }
            >
              {cfg.description}
            </p>
          </div>

          {/* Col 2 */}
          <div>
            <h4
              className={
                useDashboardPurple
                  ? 'font-section-heading font-bold text-xs uppercase tracking-widest text-white mb-4'
                  : 'font-section-heading font-bold text-xs uppercase tracking-widest text-[#111111] dark:text-white mb-4'
              }
            >
              {cfg.col2Title}
            </h4>
            <ul className="space-y-2.5 text-sm font-semibold">
              {cfg.col2Links.map((link) => (
                <li key={link.label}>
                  <Link
                    className={
                      useDashboardPurple
                        ? 'nav-ui-action text-[#EAE2F8] hover:text-white transition-colors'
                        : 'nav-ui-action text-[#434343] dark:text-neutral-300 hover:text-[#6244A6] dark:hover:text-primary-400 transition-colors'
                    }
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
            <h4
              className={
                useDashboardPurple
                  ? 'font-section-heading font-bold text-xs uppercase tracking-widest text-white mb-4'
                  : 'font-section-heading font-bold text-xs uppercase tracking-widest text-[#111111] dark:text-white mb-4'
              }
            >
              {cfg.col3Title}
            </h4>
            <ul className="space-y-2.5 text-sm font-semibold">
              {cfg.col3Links.map((link) => (
                <li key={link.label}>
                  <Link
                    className={
                      useDashboardPurple
                        ? 'nav-ui-action text-[#EAE2F8] hover:text-white transition-colors'
                        : 'nav-ui-action text-[#434343] dark:text-neutral-300 hover:text-[#6244A6] dark:hover:text-primary-400 transition-colors'
                    }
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
            <h4
              className={
                useDashboardPurple
                  ? 'font-section-heading font-bold text-xs uppercase tracking-widest text-white mb-4'
                  : 'font-section-heading font-bold text-xs uppercase tracking-widest text-[#111111] dark:text-white mb-4'
              }
            >
              Support &amp; Trust
            </h4>
            <ul className="space-y-2.5 text-sm font-semibold">
              <li>
                <span
                  className={
                    useDashboardPurple
                      ? 'text-xs text-[#DCCFFF] block font-medium'
                      : 'text-xs text-[#68647D] dark:text-neutral-400 block font-medium'
                  }
                >
                  Need assistance?
                </span>
                <a
                  className={
                    useDashboardPurple
                      ? 'text-white hover:text-[#DCCFFF] font-bold text-xs transition-colors'
                      : 'text-[#111111] dark:text-white hover:text-[#6244A6] dark:hover:text-primary-400 font-bold text-xs transition-colors'
                  }
                  href="mailto:support@edutech.internal"
                >
                  support@edutech.internal
                </a>
              </li>
              <li className="pt-1">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className={
                    useDashboardPurple
                      ? 'nav-ui-action inline-flex items-center gap-1.5 text-[#EAE2F8] hover:text-white underline-offset-4 hover:underline transition-colors text-xs cursor-pointer'
                      : 'nav-ui-action inline-flex items-center gap-1.5 text-[#6244A6] dark:text-primary-400 hover:text-[#111111] dark:hover:text-white underline-offset-4 hover:underline transition-colors text-xs cursor-pointer'
                  }
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  <span>Report an Issue</span>
                </button>
              </li>
              <li>
                <Link
                  className={
                    useDashboardPurple
                      ? 'text-[#EAE2F8] hover:text-white transition-colors text-xs'
                      : 'text-[#434343] dark:text-neutral-300 hover:text-[#6244A6] transition-colors text-xs'
                  }
                  href="/privacy"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  className={
                    useDashboardPurple
                      ? 'text-[#EAE2F8] hover:text-white transition-colors text-xs'
                      : 'text-[#434343] dark:text-neutral-300 hover:text-[#6244A6] transition-colors text-xs'
                  }
                  href="/terms"
                >
                  Terms of Service
                </Link>
              </li>
              <li className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#525866] shadow-xs text-[11px] font-extrabold text-[#111111]">
                  <Shield className="w-3.5 h-3.5 text-[#5E28CF] shrink-0" />
                  <span>Verified &amp; Encrypted Platform</span>
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div
          className={
            useDashboardPurple
              ? 'mt-10 pt-6 border-t-2 border-white/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#EAE2F8] font-medium'
              : 'mt-10 pt-6 border-t border-[#E2E5EB] dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#434343] dark:text-neutral-400 font-medium'
          }
        >
          <p>&copy; 2026 {cfg.copyrightName}. All rights reserved. Empowering learners everywhere.</p>
          <p
            className={
              useDashboardPurple
                ? 'font-bold text-white'
                : 'font-bold text-[#111111] dark:text-neutral-200'
            }
          >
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
