'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { GraduationCap, X, AlertCircle, CheckCircle2, UserPlus, LogIn, ArrowRight, Eye, EyeOff, User, Mail } from 'lucide-react';
import { GoogleButton } from '@/components/auth/google-button';
import { OtpInput } from '@/components/auth/otp-input';
import { ForgotPasswordModal } from '@/components/auth/forgot-password-modal';

export function openAuthModal(mode: 'login' | 'signup' = 'login', message?: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('open-auth-modal', {
        detail: { mode, message },
      })
    );
  }
}

export function AuthModal() {
  const router = useRouter();
  const supabase = createClient();

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [signupStep, setSignupStep] = useState<'form' | 'otp'>('form');
  const [customMessage, setCustomMessage] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'parent' | 'teacher'>('student');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(60);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode?: 'login' | 'signup'; message?: string }>;
      if (customEvent.detail?.mode) {
        setMode(customEvent.detail.mode);
      }
      setCustomMessage(
        customEvent.detail?.message ||
          'Please sign in or create an account to explore classes, teacher channels, and study materials.'
      );
      setError(null);
      setSuccess(null);
      setSignupStep('form');
      setIsOpen(true);
    };

    window.addEventListener('open-auth-modal', handleOpen);
    return () => window.removeEventListener('open-auth-modal', handleOpen);
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    setError(null);
    setSuccess(null);
    setSignupStep('form');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (authError) throw new Error(authError.message);
      if (!data.user) throw new Error('Authentication failed.');

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, onboarding_completed')
        .eq('id', data.user.id)
        .maybeSingle();

      if (!profile || (profile.role !== 'admin' && profile.onboarding_completed !== true)) {
        setSuccess('Signed in! Redirecting to complete your profile…');
        setTimeout(() => {
          handleClose();
          window.location.href = '/onboarding';
        }, 500);
        return;
      }

      const role = profile.role || 'student';
      setSuccess('Signed in successfully! Loading portal...');

      setTimeout(() => {
        handleClose();
        const dest =
          role === 'admin'
            ? '/admin'
            : role === 'teacher'
            ? '/teacher'
            : role === 'parent'
            ? '/parent'
            : '/student';
        window.location.href = dest;
      }, 500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!name.trim()) {
      setError('Please provide your full name.');
      return;
    }

    if (!email || !password) {
      setError('Please provide both your email address and password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          purpose: 'signup',
          name: name.trim(),
          role,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code.');
      }

      setOtpCooldown(data.resendAvailableIn || 60);
      setSignupStep('otp');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpVerify = async (otpCode: string) => {
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          otp: otpCode,
          purpose: 'signup',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error, remainingAttempts: data.remainingAttempts };
      }

      setSuccess('Account created and verified! Entering portal…');
      setTimeout(() => {
        handleClose();
        router.push(data.redirectUrl || '/student');
        router.refresh();
      }, 700);

      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Verification failed.' };
    }
  };

  const handleOtpResend = async () => {
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          purpose: 'signup',
          name: name.trim(),
          role,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error };
      }
      return { success: true, resendAvailableIn: data.resendAvailableIn || 60 };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Failed to resend code.' };
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[var(--bg-deep)]/65 backdrop-blur-md animate-in fade-in duration-150">
        <div className="neo-container w-full max-w-md flex flex-col animate-in zoom-in-95 duration-150 relative">
          {/* Header */}
          <div className="relative px-6 pt-6 pb-4 text-center border-b border-[var(--border-soft)]">
            <button
              onClick={handleClose}
              className="absolute right-4 top-4 p-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] shadow-sm transition-all cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="w-12 h-12 rounded-xl bg-[image:var(--grad-pill)] border border-white/20 flex items-center justify-center mx-auto shadow-[0_6px_18px_-4px_var(--glow)] mb-3">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>

            <h3 className="card-title-fredoka text-2xl text-[var(--text-dark)] tracking-tight">
              {mode === 'login' ? 'Sign In to Prepnx' : 'Create Free Account'}
            </h3>
            <p className="font-subheading font-medium text-xs text-[var(--text-body)] max-w-xs mx-auto mt-1 leading-relaxed">
              {customMessage}
            </p>
          </div>

          <div className="p-6">
            {signupStep === 'otp' ? (
              <OtpInput
                email={email}
                title="Verify Your Email"
                subtitle="Enter the 6-digit verification code sent to your email to activate your account."
                initialCooldown={otpCooldown}
                onVerify={handleOtpVerify}
                onResend={handleOtpResend}
                onCancel={() => setSignupStep('form')}
              />
            ) : (
              <>
                {/* Google OAuth Button */}
                <div className="mb-4">
                  <GoogleButton
                    text={mode === 'login' ? 'Continue with Google' : 'Sign up with Google'}
                    onError={(err) => setError(err)}
                  />
                </div>

                {/* Divider */}
                <div className="relative my-4 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[var(--border-soft)]" />
                  </div>
                  <span className="relative bg-[var(--card-bg)] px-3 text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-body)]">
                    or continue with email
                  </span>
                </div>

                {/* Tab Switcher */}
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--input-bg)] border border-[var(--border-soft)] mb-4 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setSuccess(null);
                    }}
                    className={`py-2 text-xs font-extrabold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                        : 'text-[var(--text-body)] hover:text-[var(--primary)]'
                    }`}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                      setSuccess(null);
                    }}
                    className={`py-2 text-xs font-extrabold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-[image:var(--grad-button)] text-white shadow-[0_6px_16px_-4px_var(--glow)]'
                        : 'text-[var(--text-body)] hover:text-[var(--primary)]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Create Account
                  </button>
                </div>

                {error && (
                  <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 shadow-xs text-[var(--text-dark)] text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 shadow-xs text-[var(--text-dark)] text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{success}</span>
                  </div>
                )}

                {/* Form */}
                <form onSubmit={mode === 'login' ? handleLoginSubmit : handleSignupSubmit} className="space-y-3">
                  {mode === 'signup' && (
                    <>
                      <div className="space-y-1">
                        <label className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]">Full Name</label>
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Arun Kumar"
                            className="neo-input w-full px-3.5 py-2.5 text-sm"
                          />
                          <User className="absolute right-3.5 top-3 w-4 h-4 text-[var(--text-body)] pointer-events-none" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]">Account Type</label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: 'student', label: 'Student' },
                            { id: 'parent', label: 'Parent' },
                            { id: 'teacher', label: 'Teacher' },
                          ].map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setRole(item.id as 'student' | 'parent' | 'teacher')}
                              className={`py-1.5 rounded-xl text-xs font-extrabold border-2 transition-all cursor-pointer ${
                                role === item.id
                                  ? 'bg-[image:var(--grad-button)] text-white border-transparent shadow-[0_6px_16px_-4px_var(--glow)]'
                                  : 'bg-[var(--card-bg)] text-[var(--text-body)] border-[var(--border-soft)] hover:bg-[var(--card-tint-1)] hover:text-[var(--primary)]'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <div className="space-y-1">
                    <label className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]">Email Address</label>
                    <div className="relative">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="neo-input w-full px-3.5 py-2.5 text-sm"
                      />
                      <Mail className="absolute right-3.5 top-3 w-4 h-4 text-[var(--text-body)] pointer-events-none" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]">Password</label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => setIsForgotModalOpen(true)}
                          className="text-xs font-extrabold text-[var(--text-dark)] hover:text-[var(--primary)] underline cursor-pointer"
                        >
                          Forgot?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="neo-input w-full px-3.5 py-2.5 text-sm pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-2.5 p-1 text-[var(--text-body)] hover:text-[var(--text-dark)]"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="neo-button w-full py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-3"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>Processing…</span>
                      </>
                    ) : (
                      <>
                        <span>{mode === 'login' ? 'Sign In' : 'Verify via Email OTP'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        onSuccessLogin={() => {
          setIsForgotModalOpen(false);
          setMode('login');
        }}
      />
    </>
  );
}
