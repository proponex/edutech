'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { NavbarWaveBackdrop } from '@/components/layout/navbar-wave-backdrop';
import { Footer } from '@/components/layout/footer';
import { GoogleButton } from '@/components/auth/google-button';
import { OtpInput } from '@/components/auth/otp-input';
import {
  ParentChildIllustration,
  StudentBooksIllustration,
  TeacherStudentsIllustration,
} from '@/components/home/community-role-graphics';
import { createClient } from '@/lib/supabase/client';
import { performFullLogout } from '@/lib/auth-logout';
import { TeacherService, DEFAULT_LANGUAGES } from '@/lib/teacher-service';
import { BoardItem, ClassItem } from '@/types';

export type RegistrationRole = 'parent' | 'teacher' | 'student';

interface RoleConfigItem {
  badge: string;
  label: string;
  title: string;
  subtitle: string;
  submitLabel: string;
  googleLabel: string;
  accentBadgeClass: string;
  highlights: string[];
  otherRoles: Array<{ role: RegistrationRole; label: string; href: string }>;
}

const ROLE_CONFIG: Record<RegistrationRole, RoleConfigItem> = {
  parent: {
    badge: 'PARENT ACCOUNT',
    label: 'Parent',
    title: 'Register as Parent',
    subtitle: "Stay connected with your child's learning journey.",
    submitLabel: 'Create Parent Account',
    googleLabel: 'Continue as Parent with Google',
    accentBadgeClass: 'bg-[#FFF7ED] border-[#FED7AA] text-[#C2410C]',
    highlights: [
      "Track your child's daily lessons and quiz accuracy",
      'Link directly with student accounts in a few clicks',
      'Stay updated with attendance, live sessions, and alerts',
    ],
    otherRoles: [
      { role: 'teacher', label: 'Teacher', href: '/register/teacher' },
      { role: 'student', label: 'Student', href: '/register/student' },
    ],
  },
  teacher: {
    badge: 'TEACHER ACCOUNT',
    label: 'Teacher',
    title: 'Register as Teacher',
    subtitle: 'Inspire, teach and shape future generations.',
    submitLabel: 'Create Teacher Account',
    googleLabel: 'Continue as Teacher with Google',
    accentBadgeClass: 'bg-[#F3F4F6] border-[#D1D5DB] text-[#1F2937]',
    highlights: [
      'Publish HD video lessons, quizzes, and study materials',
      'Host interactive live classes and track student mastery',
      'Manage teaching channels and transparent creator earnings',
    ],
    otherRoles: [
      { role: 'parent', label: 'Parent', href: '/register/parent' },
      { role: 'student', label: 'Student', href: '/register/student' },
    ],
  },
  student: {
    badge: 'STUDENT ACCOUNT',
    label: 'Student',
    title: 'Register as Student',
    subtitle: 'Discover, learn and achieve your goals.',
    submitLabel: 'Create Student Account',
    googleLabel: 'Continue as Student with Google',
    accentBadgeClass: 'bg-[#FFEDD5] border-[#FDBA74] text-[#EA580C]',
    highlights: [
      'Explore class bookshelves tailored to your school board',
      'Continue watching recorded lessons with full progress history',
      'Practice chapter quizzes and earn verifiable mastery',
    ],
    otherRoles: [
      { role: 'parent', label: 'Parent', href: '/register/parent' },
      { role: 'teacher', label: 'Teacher', href: '/register/teacher' },
    ],
  },
};

function renderRoleIllustration(role: RegistrationRole) {
  if (role === 'parent') return <ParentChildIllustration size={60} />;
  if (role === 'teacher') return <TeacherStudentsIllustration size={60} />;
  return <StudentBooksIllustration size={60} />;
}

interface ActiveSessionInfo {
  email: string;
  role: string;
}

export function RoleRegistrationView({ role }: { role: RegistrationRole }) {
  const cfg = ROLE_CONFIG[role];
  const [supabase] = useState(() => createClient());

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [childPhone, setChildPhone] = useState('');
  const [teachingSubject, setTeachingSubject] = useState('');

  // Student academic fields
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [boards, setBoards] = useState<BoardItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('English');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [otpResendCooldown, setOtpResendCooldown] = useState(60);

  const [activeSession, setActiveSession] = useState<ActiveSessionInfo | null>(null);
  const [switchingAccount, setSwitchingAccount] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadInitialContext() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (mounted && session?.user) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', session.user.id)
            .maybeSingle();

          if (mounted) {
            setActiveSession({
              email: session.user.email || 'signed-in account',
              role: prof?.role || session.user.user_metadata?.role || 'student',
            });
          }
        }
      } catch {
        // Non-blocking session banner check
      }

      if (role === 'student') {
        try {
          const [cls, bds] = await Promise.all([
            TeacherService.getClasses(),
            TeacherService.getBoards(),
          ]);
          if (!mounted) return;
          setClasses(cls);
          setBoards(bds);
          if (cls.length > 0) {
            const c11 = cls.find((c) => c.name.toLowerCase().includes('11'));
            setSelectedClassId((prev) => prev || (c11 ? c11.id : cls[0].id));
          }
          if (bds.length > 0) {
            const cbse = bds.find((b) => b.name.toLowerCase().includes('cbse'));
            setSelectedBoardId((prev) => prev || (cbse ? cbse.id : bds[0].id));
          }
        } catch {
          // Non-blocking taxonomy fallback; onboarding route fills any gaps
        }
      }
    }

    loadInitialContext();
    return () => {
      mounted = false;
    };
  }, [supabase, role]);

  const buildOtpRequestBody = () => ({
    email: email.trim().toLowerCase(),
    name: name.trim(),
    password,
    role,
    purpose: 'signup' as const,
    phone: phone.trim() || undefined,
    parentPhone: role === 'parent' ? childPhone.trim() || undefined : undefined,
    classId: role === 'student' ? selectedClassId || undefined : undefined,
    boardId: role === 'student' ? selectedBoardId || undefined : undefined,
    preferredLanguage: role === 'student' ? selectedLanguage : undefined,
    teachingSubject: role === 'teacher' ? teachingSubject.trim() || undefined : undefined,
  });

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setError('Please provide your full name.');
      return;
    }

    if (!trimmedEmail) {
      setError('Please provide your email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (role === 'student' && classes.length > 0 && !selectedClassId) {
      setError('Please select your class / grade.');
      return;
    }

    if (role === 'student' && boards.length > 0 && !selectedBoardId) {
      setError('Please select your educational board.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    if (!agreeTerms) {
      setError('Please agree to the Terms of Service & Privacy Policy.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildOtpRequestBody()),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code.');
      }

      setOtpResendCooldown(data.resendAvailableIn || 60);
      setSuccess(`A 6-digit verification code has been dispatched to ${trimmedEmail}`);
      setStep('otp');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration request failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (otpCode: string) => {
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otpCode,
          purpose: 'signup',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return {
          success: false,
          error: data.error || 'Invalid verification code.',
          remainingAttempts: data.remainingAttempts,
        };
      }

      setSuccess(`Verified! Entering your ${cfg.label} dashboard…`);
      setTimeout(() => {
        window.location.href = data.redirectUrl || `/${role}`;
      }, 650);

      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Verification failed.',
      };
    }
  };

  const handleResendOtp = async () => {
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildOtpRequestBody()),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error };
      }

      setSuccess(`A new code was dispatched to ${email.trim().toLowerCase()}.`);
      return { success: true, resendAvailableIn: data.resendAvailableIn || 60 };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to resend code.',
      };
    }
  };

  const activeDashboardUrl =
    activeSession?.role === 'admin'
      ? '/admin'
      : activeSession?.role === 'teacher'
      ? '/teacher'
      : activeSession?.role === 'parent'
      ? '/parent'
      : '/student';

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex flex-col justify-between font-sans">
      {/* Top Navbar */}
      <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-[#3D3D3D] bg-[#2A2A2A] text-white shadow-[0_6px_20px_-6px_rgba(0,0,0,0.24)]">
        <div className="relative w-full">
          <NavbarWaveBackdrop isRounded={false} />
          <div className="relative z-10 h-16 max-w-7xl mx-auto px-5 sm:px-8 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-white border border-white/25 shadow-sm group-hover:bg-white/16 group-hover:border-[#6B6B6B] transition-colors">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="brand-wordmark text-xl tracking-tight text-white">
                  PREPNX ACAD
                </span>
                <span className="brand-tagline text-[10px] text-[#F97316] uppercase">
                  {cfg.label} Registration
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2 p-1 rounded-full nav-glass-container">
              <Link
                href="/#join-community"
                className="hidden sm:inline-flex items-center justify-center rounded-full px-3.5 py-1.5 text-xs nav-ui-action nav-glass-pill-idle transition-all cursor-pointer"
              >
                All Roles
              </Link>
              <Link
                href="/?auth=login#hero-login"
                className="inline-flex items-center justify-center rounded-full px-4 py-1.5 text-xs nav-ui-action nav-glass-pill-idle transition-all cursor-pointer"
              >
                Sign In &rarr;
              </Link>
            </div>
          </div>
        </div>
      </header>
      <div className="h-16 w-full shrink-0" aria-hidden="true" />

      {/* Main Content */}
      <main className="flex-1 py-10 sm:py-14 px-4 sm:px-6 lg:px-8 relative">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Active Session Notice if user is already signed in */}
          {activeSession && (
            <div className="neo-container bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[#FED7AA]">
              <div className="flex items-center gap-2.5 text-xs text-[#1F2937]">
                <ShieldCheck className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>
                  You are currently signed in as <strong>{activeSession.email}</strong>. Sign out to register a separate {cfg.label} account.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href={activeDashboardUrl}
                  className="px-3 py-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#FFF7ED] text-xs font-extrabold text-[#1F2937] transition-colors"
                >
                  Open Dashboard
                </Link>
                <button
                  type="button"
                  disabled={switchingAccount}
                  onClick={async () => {
                    setSwitchingAccount(true);
                    await performFullLogout(`/register/${role}`);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[#EA580C] bg-[#F97316] hover:bg-[#EA580C] text-xs font-extrabold text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {switchingAccount ? 'Signing out…' : 'Sign Out'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
            {/* Left Column: Selected Role Details */}
            <aside className="lg:col-span-5 neo-container bg-white p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4">
                {renderRoleIllustration(role)}
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold uppercase tracking-wider ${cfg.accentBadgeClass}`}
                >
                  {cfg.badge}
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="page-title-lilita text-2xl sm:text-3xl text-[#1F2937] leading-tight">
                  {cfg.title}
                </h1>
                <p className="font-subheading text-sm font-medium text-[#475569] leading-relaxed">
                  {cfg.subtitle}
                </p>
              </div>

              <ul className="space-y-3 pt-2 border-t border-[#E5E7EB]">
                {cfg.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#334155]">
                    <CheckCircle2 className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                    <span className="font-medium leading-snug">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[#E5E7EB] space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                  Registering as a different role?
                </p>
                <div className="flex flex-wrap gap-2">
                  {cfg.otherRoles.map((other) => (
                    <Link
                      key={other.role}
                      href={other.href}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-[#FFF7ED] hover:border-[#FDBA74] hover:text-[#EA580C] text-xs font-bold text-[#1F2937] transition-colors"
                    >
                      <span>{other.label} Registration</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  ))}
                </div>
              </div>
            </aside>

            {/* Right Column: Registration Form */}
            <section className="lg:col-span-7 neo-container bg-white p-6 sm:p-9 relative z-10">
              <div className="mb-6 flex items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#EA580C]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Selected Role: {cfg.label}
                  </span>
                  <h2 className="section-heading-fredoka text-xl sm:text-2xl text-[#1F2937] mt-0.5">
                    {step === 'otp' ? 'Verify Your Email' : `Create Your ${cfg.label} Account`}
                  </h2>
                </div>
                <Link
                  href="/#join-community"
                  className="text-xs font-bold text-[#6B7280] hover:text-[#EA580C] transition-colors shrink-0"
                >
                  &larr; Change Role
                </Link>
              </div>

              {error && (
                <div className="mb-4 p-3.5 rounded-xl border border-red-200 bg-red-50 text-[#1F2937] shadow-xs text-xs flex gap-2.5 animate-in fade-in duration-200">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="flex-1 font-semibold">{error}</div>
                </div>
              )}

              {success && (
                <div className="mb-4 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-[#1F2937] shadow-xs text-xs flex gap-2.5 animate-in fade-in duration-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="flex-1 font-semibold">{success}</div>
                </div>
              )}

              {step === 'otp' ? (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('form');
                      setError(null);
                      setSuccess(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#EA580C] hover:text-[#C2410C] underline transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Change email or details
                  </button>

                  <OtpInput
                    email={email}
                    title="Email Verification Code"
                    subtitle="Enter the 6-digit verification code sent to your email address."
                    initialCooldown={otpResendCooldown}
                    onVerify={handleVerifyOtp}
                    onResend={handleResendOtp}
                    onCancel={() => {
                      setStep('form');
                      setError(null);
                      setSuccess(null);
                    }}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <GoogleButton
                    role={role}
                    text={cfg.googleLabel}
                    onError={(err) => setError(err)}
                  />

                  <div className="relative my-4 text-center">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-[#E5E7EB]" />
                    </div>
                    <span className="relative bg-white px-3 text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                      or register as {cfg.label.toLowerCase()} with email
                    </span>
                  </div>

                  <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label
                          htmlFor={`reg-${role}-name`}
                          className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                        >
                          Full Name <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id={`reg-${role}-name`}
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Arun Kumar"
                            autoComplete="name"
                            className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400 pr-10"
                          />
                          <User className="absolute right-3.5 top-3 w-4 h-4 text-[#6B7280] pointer-events-none" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`reg-${role}-phone`}
                          className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                        >
                          Phone Number
                        </label>
                        <div className="relative">
                          <input
                            id={`reg-${role}-phone`}
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            autoComplete="tel"
                            className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400 pr-10"
                          />
                          <Phone className="absolute right-3.5 top-3 w-4 h-4 text-[#6B7280] pointer-events-none" />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`reg-${role}-email`}
                        className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                      >
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id={`reg-${role}-email`}
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.com"
                          autoComplete="email"
                          className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400 pr-10"
                        />
                        <Mail className="absolute right-3.5 top-3 w-4 h-4 text-[#6B7280] pointer-events-none" />
                      </div>
                    </div>

                    {/* Role-specific quick setup fields */}
                    {role === 'parent' && (
                      <div className="space-y-1">
                        <label
                          htmlFor="reg-parent-child-phone"
                          className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                        >
                          Child&apos;s Registered Phone (Optional)
                        </label>
                        <input
                          id="reg-parent-child-phone"
                          type="tel"
                          value={childPhone}
                          onChange={(e) => setChildPhone(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400"
                        />
                      </div>
                    )}

                    {role === 'teacher' && (
                      <div className="space-y-1">
                        <label
                          htmlFor="reg-teacher-subject"
                          className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                        >
                          Primary Teaching Subject(s) (Optional)
                        </label>
                        <div className="relative">
                          <input
                            id="reg-teacher-subject"
                            type="text"
                            value={teachingSubject}
                            onChange={(e) => setTeachingSubject(e.target.value)}
                            placeholder="e.g. Mathematics & Physics"
                            className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400 pr-10"
                          />
                          <BookOpen className="absolute right-3.5 top-3 w-4 h-4 text-[#6B7280] pointer-events-none" />
                        </div>
                      </div>
                    )}

                    {role === 'student' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="reg-student-class"
                            className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                          >
                            Class {classes.length > 0 && <span className="text-red-500">*</span>}
                          </label>
                          <select
                            id="reg-student-class"
                            value={selectedClassId}
                            onChange={(e) => setSelectedClassId(e.target.value)}
                            className="neo-input w-full px-3 py-2.5 text-sm cursor-pointer"
                          >
                            {classes.length === 0 ? (
                              <option value="">Select in onboarding</option>
                            ) : (
                              classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))
                            )}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="reg-student-board"
                            className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                          >
                            Board {boards.length > 0 && <span className="text-red-500">*</span>}
                          </label>
                          <select
                            id="reg-student-board"
                            value={selectedBoardId}
                            onChange={(e) => setSelectedBoardId(e.target.value)}
                            className="neo-input w-full px-3 py-2.5 text-sm cursor-pointer"
                          >
                            {boards.length === 0 ? (
                              <option value="">Select in onboarding</option>
                            ) : (
                              boards.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))
                            )}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="reg-student-language"
                            className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                          >
                            Language
                          </label>
                          <select
                            id="reg-student-language"
                            value={selectedLanguage}
                            onChange={(e) => setSelectedLanguage(e.target.value)}
                            className="neo-input w-full px-3 py-2.5 text-sm cursor-pointer"
                          >
                            {DEFAULT_LANGUAGES.map((lang) => (
                              <option key={lang} value={lang}>
                                {lang}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label
                          htmlFor={`reg-${role}-password`}
                          className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                        >
                          Password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id={`reg-${role}-password`}
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 6 characters"
                            autoComplete="new-password"
                            className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400 pr-11"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-2.5 p-1 text-[#6B7280] hover:text-[#1F2937] focus:outline-none transition-colors cursor-pointer"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`reg-${role}-confirm-password`}
                          className="block font-ui text-xs font-semibold uppercase tracking-wider text-[#1F2937]"
                        >
                          Confirm Password <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            id={`reg-${role}-confirm-password`}
                            type={showConfirmPassword ? 'text' : 'password'}
                            required
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter password"
                            autoComplete="new-password"
                            className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400 pr-11"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-2.5 p-1 text-[#6B7280] hover:text-[#1F2937] focus:outline-none transition-colors cursor-pointer"
                            aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                          >
                            {showConfirmPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 pt-1">
                      <input
                        id={`reg-${role}-terms`}
                        type="checkbox"
                        checked={agreeTerms}
                        onChange={(e) => setAgreeTerms(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded-md border border-[#E5E7EB] accent-[#F97316] cursor-pointer"
                      />
                      <label
                        htmlFor={`reg-${role}-terms`}
                        className="text-xs text-[#6B7280] leading-relaxed cursor-pointer"
                      >
                        I agree to the{' '}
                        <Link href="/terms" className="text-[#1F2937] font-extrabold underline">
                          Terms of Service
                        </Link>{' '}
                        and{' '}
                        <Link href="/privacy" className="text-[#1F2937] font-extrabold underline">
                          Privacy Policy
                        </Link>
                        .
                      </label>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={loading}
                        className="neo-button w-full py-3.5 px-5 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Sending Verification Code…</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4" />
                            <span>{cfg.submitLabel}</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </form>

                  <div className="pt-4 border-t border-[#E5E7EB] text-center text-xs text-[#6B7280]">
                    Already have an account?{' '}
                    <Link
                      href="/?auth=login#hero-login"
                      className="font-ui font-semibold text-[#EA580C] hover:text-[#C2410C] underline cursor-pointer"
                    >
                      Sign In
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
