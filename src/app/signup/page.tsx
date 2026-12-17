'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GraduationCap,
  ShieldCheck,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  User,
  Mail,
  Lock,
} from 'lucide-react';
import { GoogleButton } from '@/components/auth/google-button';
import { OtpInput } from '@/components/auth/otp-input';
import { Footer } from '@/components/layout/footer';

export default function SignUpPage() {
  const router = useRouter();

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [otpResendCooldown, setOtpResendCooldown] = useState(60);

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
        body: JSON.stringify({
          email: trimmedEmail,
          name: trimmedName,
          password,
          purpose: 'signup',
        }),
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

      setSuccess('Account verified! Redirecting to select your account type…');
      setTimeout(() => {
        window.location.href = data.redirectUrl || '/onboarding';
      }, 700);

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
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          name: name.trim(),
          password,
          purpose: 'signup',
        }),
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

  return (
    <div className="min-h-screen bg-[var(--page-bg)] flex flex-col justify-between font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-50 w-full pointer-events-none pt-[10px] px-[10px]">
        <div className="pointer-events-auto w-full h-16 px-5 sm:px-8 flex items-center justify-between border border-white/25 bg-[image:var(--grad-nav)] backdrop-blur-md rounded-full shadow-[0_12px_32px_-8px_rgba(27,10,69,0.55)]">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-[image:var(--grad-pill)] flex items-center justify-center text-white border border-white/25 shadow-sm transition-transform">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="brand-wordmark text-xl tracking-tight text-white">
                PREPNX
              </span>
              <span className="brand-tagline text-[10px] text-white/75 uppercase">
                Digital Learning Platform
              </span>
            </div>
          </Link>

          <Link
            href="/?auth=login#hero-login"
            className="neo-button-secondary text-xs px-4 py-2"
          >
            Sign In &rarr;
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative">
        <div className="w-full max-w-md neo-container p-7 sm:p-9 relative z-10">
          {/* Top Accent Stripe */}
          <div className="h-2.5 -mx-7 -mt-7 sm:-mx-9 sm:-mt-9 mb-6 rounded-t-[14px] bg-gradient-to-r from-[#2E1070] via-[#7C3AED] to-[#D946EF] border-b border-[var(--border-soft)]" />

          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center mx-auto mb-3 shadow-sm">
              {step === 'otp' ? (
                <ShieldCheck className="w-6 h-6 text-[var(--primary)]" />
              ) : (
                <UserPlus className="w-6 h-6 text-[var(--primary)]" />
              )}
            </div>
            <h1 className="page-title-lilita text-2xl sm:text-3xl text-[var(--text-dark)]">
              {step === 'otp' ? 'Verify Your Email' : 'Create Prepnx Account'}
            </h1>
            <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] mt-1">
              {step === 'otp'
                ? `Enter the 6-digit code sent to ${email}`
                : 'Join learners, teachers, and parents today.'}
            </p>
          </div>

          {/* Alerts */}
          {error && (
            <div className="mb-4 p-3.5 rounded-xl border border-red-200 bg-red-50 text-[var(--text-dark)] shadow-xs text-xs flex gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-semibold">{error}</div>
            </div>
          )}

          {success && (
            <div className="mb-4 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-[var(--text-dark)] shadow-xs text-xs flex gap-2.5 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-semibold">{success}</div>
            </div>
          )}

          {/* STEP 2: OTP Verification */}
          {step === 'otp' ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setError(null);
                  setSuccess(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-dark)] hover:text-[var(--primary)] underline transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Change email or details
              </button>

              <OtpInput
                email={email}
                title="Email Verification Code"
                subtitle="Please enter the 6-digit code dispatched to your email address."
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
            /* STEP 1: Registration Form */
            <div className="space-y-4">
              {/* Google Button */}
              <GoogleButton
                text="Continue with Google"
                onError={(err) => setError(err)}
              />

              {/* Divider */}
              <div className="relative my-4 text-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--border-soft)]" />
                </div>
                <span className="relative bg-white px-3 text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-body)]">
                  or register with email
                </span>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                {/* Full Name */}
                <div className="space-y-1">
                  <label
                    htmlFor="signup-name"
                    className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <input
                      id="signup-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Arun Kumar"
                      autoComplete="name"
                      className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400"
                    />
                    <User className="absolute right-3.5 top-3 w-4 h-4 text-[var(--text-body)] pointer-events-none" />
                  </div>
                </div>

                {/* Email Address */}
                <div className="space-y-1">
                  <label
                    htmlFor="signup-email"
                    className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      id="signup-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      autoComplete="email"
                      className="neo-input w-full px-4 py-2.5 text-sm placeholder:text-neutral-400"
                    />
                    <Mail className="absolute right-3.5 top-3 w-4 h-4 text-[var(--text-body)] pointer-events-none" />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1">
                  <label
                    htmlFor="signup-password"
                    className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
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
                      className="absolute right-3.5 top-2.5 p-1 text-[var(--text-body)] hover:text-[var(--text-dark)] focus:outline-none transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="space-y-1">
                  <label
                    htmlFor="signup-confirm-password"
                    className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-confirm-password"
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
                      className="absolute right-3.5 top-2.5 p-1 text-[var(--text-body)] hover:text-[var(--text-dark)] focus:outline-none transition-colors"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Terms agreement */}
                <div className="flex items-start gap-2 pt-1">
                  <input
                    id="signup-terms"
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded-md border border-[var(--border-soft)] accent-[var(--primary)] cursor-pointer"
                  />
                  <label htmlFor="signup-terms" className="text-xs text-[var(--text-body)] leading-relaxed cursor-pointer">
                    I agree to the{' '}
                    <Link href="/terms" className="text-[var(--text-dark)] font-extrabold underline">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link href="/privacy" className="text-[var(--text-dark)] font-extrabold underline">
                      Privacy Policy
                    </Link>
                    .
                  </label>
                </div>

                {/* Submit button */}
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
                        <span>Create Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Link to Sign In */}
              <div className="pt-4 border-t border-[var(--border-soft)] text-center text-xs text-[var(--text-body)]">
                Already have an account?{' '}
                <Link
                  href="/?auth=login#hero-login"
                  className="font-ui font-semibold text-[var(--text-dark)] hover:text-[var(--primary)] underline cursor-pointer"
                >
                  Sign In
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
