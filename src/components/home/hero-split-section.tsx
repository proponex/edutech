'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  GraduationCap,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  Mail,
  UserCheck,
  User,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { BannerItem, Profile } from '@/types';
import { doesBannerMatchPlacement } from '@/lib/banner-placement';
import { GoogleButton } from '@/components/auth/google-button';
import { ForgotPasswordModal } from '@/components/auth/forgot-password-modal';
import { performFullLogout } from '@/lib/auth-logout';

// Exact 3D High-Res Assets with Verified 100% Transparent Backgrounds
const ASSETS = {
  heroBooksTopLeft: '/images/hero_books_transparent.png',
  heroLaptopCenterpiece: '/images/hero_laptop_transparent.png',
  centerpieceNarrative: '/images/centerpiece_narrative_transparent.png',
  fluidWaveFooter:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDuUU5e1L-9DuaDwYBVAOd-qc-LUq0LAe14pE8tT7UNqvZFh-s3Zc-RWmzBqw2JHhj7RLIO-v4_Mv1XXigu9rHCnOVFr8xm9-dPyvhO7AgzzDIe4ybRzhasY0V5UTNmQdIlZr-QTxVPHLFRgv1JR0pXG599D8tEGiBhgWqa6Dk4gmz3V2AHkyOU6T7M3pwx02xq5xEVLPJX3TWKGkQEr96bgD-_0DjRRxVsnJ4NGEE',
};

export function HeroSplitSection() {
  const router = useRouter();
  const supabase = createClient();
  const isConfigured = isSupabaseConfigured();

  // Banner states
  const [banner, setBanner] = useState<BannerItem | null>(null);
  const [bannerLoading, setBannerLoading] = useState(true);

  // Auth states
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [existingUser, setExistingUser] = useState<Profile | null>(null);

  // Fetch dynamic admin-published banner & existing session
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        const { data: bannerData } = await supabase
          .from('banners')
          .select('*')
          .eq('is_active', true)
          .order('display_order', { ascending: true });

        if (isMounted && bannerData) {
          const loginBanner = (bannerData as BannerItem[]).find((b) =>
            doesBannerMatchPlacement(b, 'login')
          );
          if (loginBanner) {
            setBanner(loginBanner);
          }
        }
      } catch {
        // Fall back gracefully to reference 3D composition
      } finally {
        if (isMounted) setBannerLoading(false);
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user && isMounted) {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle();
          if (profileData && isMounted) {
            setExistingUser(profileData as Profile);
          }
        }
      } catch {
        // Non-blocking
      }
    }

    loadData();
    return () => { isMounted = false; };
  }, [supabase]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!isConfigured) {
      setAuthError('Supabase connection pending. Please configure credentials in .env.local.');
      return;
    }

    if (!email || !password) {
      setAuthError('Please enter both your email address and password.');
      return;
    }

    setAuthLoading(true);

    try {
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInErr) throw new Error(signInErr.message);
      if (!data.user) throw new Error('Authentication failed. No user was returned.');

      // Authoritative role and onboarding status fetch from profiles
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, onboarding_completed')
        .eq('id', data.user.id)
        .maybeSingle();

      if (!profile || (profile.role !== 'admin' && profile.onboarding_completed !== true)) {
        window.location.href = '/onboarding';
        return;
      }

      const role = profile.role || 'student';

      const dest =
        role === 'admin'
          ? '/admin'
          : role === 'teacher'
          ? '/teacher'
          : role === 'parent'
          ? '/parent'
          : '/student';

      // Full navigation guarantees cookies are flushed to the browser and attached to the HTTP request
      window.location.href = dest;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Invalid email or password.');
      setAuthLoading(false);
    }
  };

  const getDashboardPath = (role?: string) => {
    switch (role) {
      case 'admin': return '/admin';
      case 'teacher': return '/teacher';
      case 'parent': return '/parent';
      case 'student': return '/student';
      default: return '/';
    }
  };

  return (
    <>
      {/* =================================================================== */}
      {/* 1. HERO SECTION WITH LUXURY FLUID WATER WAVES & NEAT WAVE PATTERNS   */}
      {/* =================================================================== */}
      <section id="home" className="relative scroll-mt-24 pt-8 pb-24 sm:pt-10 sm:pb-28 lg:pt-12 lg:pb-32 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-20">
          <div className="grid grid-cols-1 lg:grid-cols-[11fr_9fr] gap-8 lg:gap-10 xl:gap-12 items-stretch">

            {/* =============================================================== */}
            {/* LEFT COLUMN: Promotional Visual Banner                          */}
            {/* =============================================================== */}
            <div className="neo-container hero-grad-surface overflow-hidden min-h-[540px] sm:min-h-[600px] lg:min-h-[660px] flex flex-col justify-between group z-20 shadow-[0_14px_36px_var(--glow)]">
              {/* Central Visual Composition */}
              {bannerLoading ? (
                <div className="relative flex-1 w-full min-h-[340px] flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full border-2 border-white border-t-transparent animate-spin" />
                </div>
              ) : banner?.image_url ? (
                /* Admin published banner image */
                <div className="relative flex-1 w-full min-h-[340px] overflow-hidden">
                  <Image
                    src={banner.image_url}
                    alt={banner.title || 'EduTech Promotional Banner'}
                    fill
                    priority
                    sizes="(max-width: 768px) 100vw, 600px"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                    unoptimized
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-deep)]/65 via-transparent to-transparent pointer-events-none" />
                </div>
              ) : (
                <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-8 text-center">
                  <h3 className="landing-card-title text-white">
                    Welcome to <span className="text-[var(--gold)]">Prepnx</span>
                  </h3>
                  <p className="landing-subheading mt-2 max-w-sm text-white/80">
                    Empowering K–12 learners with comprehensive digital classrooms.
                  </p>
                </div>
              )}

              {banner?.button_text && banner?.button_link && (
                <div className="relative z-20 p-5 sm:p-6 flex justify-end bg-[var(--card-bg)] border-t border-[var(--border-soft)]">
                  <Link
                    href={banner.button_link}
                    className="neo-button inline-flex items-center gap-2 px-5 py-2.5 text-xs uppercase tracking-wider"
                  >
                    <span>{banner.button_text}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>

            {/* =============================================================== */}
            {/* RIGHT COLUMN: Sign-in Card                                      */}
            {/* =============================================================== */}
            <div className="flex flex-col justify-center relative z-20">
              <div
                className="w-full neo-container overflow-hidden p-7 sm:p-9 lg:p-10 relative scroll-mt-24"
                id="hero-login"
              >
                {/* Top Accent Stripe */}
                <div className="h-2.5 -mx-7 -mt-7 sm:-mx-9 sm:-mt-9 lg:-mx-10 lg:-mt-10 mb-6 bg-[image:var(--grad-hero)] border-b border-[var(--border-soft)]" />

                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-xl bg-[image:var(--grad-card)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center shadow-sm">
                    <GraduationCap className="w-6 h-6 text-[var(--primary)]" />
                  </div>
                  <div className="landing-eyebrow flex items-center gap-1.5 px-3 py-1 rounded-full badge-verified border text-[11px] uppercase tracking-wider">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Verified Portal</span>
                  </div>
                </div>

                {/* If session exists, show active user panel */}
                {existingUser ? (
                  <div className="space-y-5 py-2">
                    <div className="neo-card-secondary p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--text-dark)] uppercase tracking-wider">
                        <UserCheck className="w-4 h-4 text-[var(--primary)]" />
                        <span>Active Session Detected</span>
                      </div>
                      <p className="text-sm font-bold text-[var(--text-dark)]">
                        Logged in as {existingUser.name || existingUser.email}
                      </p>
                      <p className="text-xs text-[var(--text-body)]">
                        Role: <span className="capitalize font-bold text-[var(--text-dark)]">{existingUser.role}</span>
                      </p>
                    </div>

                    <Link
                      href={getDashboardPath(existingUser.role)}
                      className="neo-button w-full flex items-center justify-center gap-2 px-6 py-3.5 text-sm"
                    >
                      <span>Go to Dashboard</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>

                    <div className="text-center pt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setExistingUser(null);
                          await performFullLogout('/?auth=login#hero-login');
                        }}
                        className="text-xs text-[var(--text-body)] hover:text-[#EF4444] font-bold transition-colors underline cursor-pointer"
                      >
                        Sign in with a different account
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5 mb-6">
                      <h2 className="landing-h2-compact text-[var(--text-dark)]">
                        Welcome <span className="funky heading-accent-grad">Back</span>
                      </h2>
                      <p className="landing-subheading">
                        Sign in to access your digital classroom, channels &amp; lessons.
                      </p>
                    </div>

                    {/* Google OAuth Button */}
                    <div className="mb-5">
                      <GoogleButton
                        text="Continue with Google"
                        onError={(err) => setAuthError(err)}
                      />
                    </div>

                    {/* Divider */}
                    <div className="relative my-5 text-center">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-[var(--border-soft)]" />
                      </div>
                      <span className="relative bg-[var(--card-bg)] px-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-body)]">
                        or continue with email
                      </span>
                    </div>

                    {authError && (
                      <div className="mb-4 p-3.5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 text-[var(--text-dark)] shadow-xs text-xs flex gap-2.5 animate-in fade-in duration-200">
                        <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                        <div className="flex-1 font-semibold">{authError}</div>
                      </div>
                    )}

                    {/* SIGN IN FORM ONLY */}
                    <form onSubmit={handleLogin} className="space-y-4">
                      {/* Email */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="hero-email"
                          className="block nav-ui-action text-xs uppercase tracking-wider text-[var(--text-dark)]"
                        >
                          Email Address
                        </label>
                        <div className="relative">
                          <input
                            id="hero-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@example.com"
                            autoComplete="email"
                            className="neo-input w-full px-4 py-3 text-sm placeholder:text-[var(--text-body)]/65"
                          />
                          <Mail className="absolute right-4 top-3.5 w-4 h-4 text-[var(--primary)] pointer-events-none" />
                        </div>
                      </div>

                      {/* Password */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="hero-password"
                            className="block nav-ui-action text-xs uppercase tracking-wider text-[var(--text-dark)]"
                          >
                            Password
                          </label>
                          <button
                            type="button"
                            onClick={() => setIsForgotModalOpen(true)}
                            className="text-xs nav-ui-action text-[var(--primary)] hover:text-[var(--magenta)] underline cursor-pointer transition-colors"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <div className="relative">
                          <input
                            id="hero-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            autoComplete="current-password"
                            className="neo-input w-full px-4 py-3 text-sm placeholder:text-[var(--text-body)]/65 pr-11"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3.5 top-3 p-1 text-[var(--text-body)] hover:text-[var(--primary)] focus:outline-none transition-colors"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Submit Button */}
                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={authLoading}
                          className="neo-button w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                          {authLoading ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              <span>Signing In…</span>
                            </>
                          ) : (
                            <>
                              <span>Sign In</span>
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </form>

                    {/* Don't have an account link */}
                    <div className="pt-4 border-t border-[var(--border-soft)] text-center text-xs text-[var(--text-body)] mt-5">
                      Don&apos;t have an account?{' '}
                      <Link
                        href="/signup"
                        className="nav-ui-action text-[var(--primary)] hover:text-[var(--magenta)] underline ml-1 transition-colors"
                      >
                        Create Account &rarr;
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Forgot Password Modal */}
            <ForgotPasswordModal
              isOpen={isForgotModalOpen}
              onClose={() => setIsForgotModalOpen(false)}
              onSuccessLogin={() => {
                setIsForgotModalOpen(false);
              }}
            />

          </div>
        </div>

        {/* Section Bottom Layered Wave Divider Above Lavender Ground */}
        <div className="absolute bottom-0 left-0 right-0 z-10 pointer-events-none select-none overflow-hidden">
          <svg
            className="w-[105%] -ml-[2.5%] h-16 sm:h-24 lg:h-28"
            fill="none"
            preserveAspectRatio="none"
            viewBox="0 0 1440 120"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M0,36 C320,90 640,4 960,54 C1200,88 1360,30 1440,44 L1440,80 C1360,66 1200,114 960,84 C640,34 320,118 0,68 Z"
              fill="var(--bg-purple)"
              className="animate-wave-flow"
            />
            <path
              d="M0,52 C280,104 620,22 950,68 C1195,98 1360,46 1440,58 L1440,88 C1360,76 1195,118 950,92 C620,48 280,120 0,80 Z"
              fill="var(--primary)"
              className="animate-wave-flow-reverse"
            />
            <path
              d="M0,68 C300,112 630,38 960,78 C1205,104 1365,58 1440,70 L1440,94 C1365,84 1205,118 960,98 C630,58 300,120 0,90 Z"
              fill="var(--border-soft)"
              className="animate-wave-flow-slow"
            />
          </svg>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. CENTERPIECE 3D VISUAL NARRATIVE BANNER (IMAGE_7)                 */}
      {/* =================================================================== */}
      <section className="py-12 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3">
          <div className="neo-container hero-grad-surface overflow-hidden p-8 lg:p-12 relative shadow-[0_14px_36px_var(--glow)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
              <div className="lg:col-span-7 space-y-4">
                <div className="landing-eyebrow inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/12 text-white text-xs uppercase tracking-wider border border-white/30 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-[var(--gold)]" />
                  <span>INTERACTIVE CLASSROOM 2026</span>
                </div>
                <h1 className="text-white">
                  Designed from the Ground Up for Real Academic <span className="text-[var(--gold)]">Mastery</span>
                </h1>
                <p className="landing-body text-white/80">
                  Combining photorealistic digital lessons, comprehensive subject notebooks, verified educators, and automated progress analytics into one unified sanctuary for learning.
                </p>
                <div className="pt-2 flex flex-wrap gap-4 text-xs font-extrabold text-white">
                  <div className="flex items-center gap-2 bg-white/12 px-4 py-2.5 rounded-xl border border-white/30 shadow-sm">
                    <span className="text-[var(--gold)] font-black">✓</span>
                    <span>Complete CBSE &amp; ICSE Textbooks</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white/12 px-4 py-2.5 rounded-xl border border-white/30 shadow-sm">
                    <span className="text-[var(--gold)] font-black">✓</span>
                    <span>Personalized Revision Schedules</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex justify-center">
                <div className="relative max-w-sm sm:max-w-md w-full aspect-[512/307]">
                  <Image
                    src={ASSETS.centerpieceNarrative}
                    alt="3D Floating Laptop with Alphabet Book, Magnifier & Study Equipment"
                    fill
                    sizes="(max-width: 640px) 380px, 460px"
                    className="object-contain drop-shadow-2xl animate-float-medium filter contrast-[1.02]"
                    unoptimized
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
