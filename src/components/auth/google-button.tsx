'use client';

import React, { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface GoogleButtonProps {
  text?: string;
  className?: string;
  redirectTo?: string;
  role?: 'parent' | 'teacher' | 'student';
  onError?: (error: string) => void;
}

export function GoogleButton({
  text = 'Continue with Google',
  className = '',
  redirectTo,
  role,
  onError,
}: GoogleButtonProps) {
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const params = new URLSearchParams();
      if (redirectTo) params.set('next', redirectTo);
      if (role) {
        params.set('role', role);
        if (typeof document !== 'undefined') {
          document.cookie = `prepnx_reg_role=${encodeURIComponent(role)}; path=/; max-age=600; SameSite=Lax`;
        }
      }
      const query = params.toString();
      const callbackUrl = `${origin}/auth/callback${query ? `?${query}` : ''}`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        throw error;
      }

      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: unknown) {
      console.error('[Google OAuth Error]:', err);
      const errMsg = err instanceof Error ? err.message : 'Failed to connect to Google.';
      onError?.(errMsg);
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={loading}
      className={`neo-button-secondary w-full py-3 px-4 text-sm flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group ${className}`}
    >
      {loading ? (
        <>
          <div className="w-5 h-5 border-2 border-[#F97316] border-t-transparent rounded-full animate-spin" />
          <span>Connecting to Google…</span>
        </>
      ) : (
        <>
          {/* Official Google SVG Logo */}
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span className="text-[#1F2937] transition-colors">{text}</span>
        </>
      )}
    </button>
  );
}
