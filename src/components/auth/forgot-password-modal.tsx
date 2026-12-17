'use client';

import React, { useState } from 'react';
import { X, KeyRound, AlertCircle, CheckCircle2, Eye, EyeOff, Lock, ArrowRight } from 'lucide-react';
import { OtpInput } from '@/components/auth/otp-input';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessLogin?: () => void;
}

export function ForgotPasswordModal({ isOpen, onClose, onSuccessLogin }: ForgotPasswordModalProps) {
  const [step, setStep] = useState<'email' | 'otp' | 'new-password' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), purpose: 'password_reset' }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code.');
      }

      setStep('otp');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to request reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (otpCode: string) => {
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: otpCode, purpose: 'password_reset' }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error, remainingAttempts: data.remainingAttempts };
      }

      setResetToken(data.resetToken);
      setStep('new-password');
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Verification failed.' };
    }
  };

  const handleResendOtp = async () => {
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), purpose: 'password_reset' }),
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

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          resetToken,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update password.');
      }

      setSuccessMsg('Your password has been reset successfully!');
      setStep('done');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const resetAll = () => {
    setStep('email');
    setEmail('');
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
    setSuccessMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[var(--bg-deep)]/65 backdrop-blur-md animate-in fade-in duration-150">
      <div className="neo-container w-full max-w-md flex flex-col animate-in zoom-in-95 duration-150 relative">
        {/* Close Button */}
        <button
          type="button"
          onClick={resetAll}
          className="absolute right-4 top-4 p-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--card-bg)] text-[var(--text-dark)] hover:bg-[var(--card-tint-1)] shadow-sm transition-all z-10 cursor-pointer"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>

        <div className="p-7 sm:p-8">
          {/* STEP 1: ENTER EMAIL */}
          {step === 'email' && (
            <div className="space-y-6">
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center mx-auto shadow-sm">
                  <KeyRound className="w-6 h-6 text-[var(--primary)]" />
                </div>
                <h3 className="card-title-fredoka text-2xl text-[var(--text-dark)] tracking-tight">Reset Password</h3>
                <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] max-w-xs mx-auto">
                  Enter your registered email address to receive a 6-digit verification code.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 shadow-xs text-[var(--text-dark)] text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="reset-email" className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                    Email Address
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    className="neo-input w-full px-4 py-3 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !email}
                  className="neo-button w-full py-3.5 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Sending Code…</span>
                    </>
                  ) : (
                    <>
                      <span>Send Verification Code</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* STEP 2: VERIFY OTP */}
          {step === 'otp' && (
            <OtpInput
              email={email}
              title="Enter Verification Code"
              subtitle="Enter the 6-digit code sent to your email to verify your identity."
              onVerify={handleVerifyOtp}
              onResend={handleResendOtp}
              onCancel={() => setStep('email')}
            />
          )}

          {/* STEP 3: SET NEW PASSWORD */}
          {step === 'new-password' && (
            <div className="space-y-6">
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 rounded-xl bg-[var(--card-tint-1)] border border-[var(--border-soft)] text-[var(--primary)] flex items-center justify-center mx-auto shadow-sm">
                  <Lock className="w-6 h-6 text-[var(--primary)]" />
                </div>
                <h3 className="card-title-fredoka text-2xl text-[var(--text-dark)] tracking-tight">Create New Password</h3>
                <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] max-w-xs mx-auto">
                  Code verified. Set a strong password for your Prepnx account.
                </p>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 shadow-xs text-[var(--text-dark)] text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="new-password" className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      className="neo-input w-full px-4 py-3 text-sm pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 p-1 text-[var(--text-body)] hover:text-[var(--primary)] transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="confirm-new-password" className="block font-ui text-xs font-semibold uppercase tracking-wider text-[var(--text-dark)]">
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    autoComplete="new-password"
                    className="neo-input w-full px-4 py-3 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="neo-button w-full py-3.5 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Updating Password…</span>
                    </>
                  ) : (
                    <span>Update Password</span>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* STEP 4: SUCCESS CONFIRMATION */}
          {step === 'done' && (
            <div className="space-y-6 text-center py-4">
              <div className="w-14 h-14 rounded-xl bg-[#DCFCE7] border border-[var(--border-soft)] text-[#15803D] flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="card-title-fredoka text-2xl text-[var(--text-dark)] tracking-tight">Password Reset!</h3>
                <p className="font-subheading font-medium text-xs sm:text-sm text-[var(--text-body)] max-w-xs mx-auto">
                  {successMsg || 'Your password has been changed. You can now sign in with your new credentials.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  resetAll();
                  onSuccessLogin?.();
                }}
                className="neo-button w-full py-3.5 px-4 text-sm cursor-pointer"
              >
                Sign In Now
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
