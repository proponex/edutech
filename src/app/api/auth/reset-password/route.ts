import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { verifyPasswordResetToken } from '@/lib/otp-service';
import { sendPasswordResetSuccessEmail } from '@/lib/email-service';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientIp, isValidEmail } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: `reset-password:ip:${ip}`,
      maxRequests: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many password reset attempts. Please wait ${rate.retryAfterSeconds} seconds.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { email, resetToken, newPassword } = body;

    if (!isValidEmail(email) || typeof resetToken !== 'string' || !resetToken.trim() || typeof newPassword !== 'string') {
      return NextResponse.json({ error: 'Email, reset token, and new password are required.' }, { status: 400 });
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return NextResponse.json({ error: 'New password must be between 6 and 128 characters.' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Verify and atomically consume token
    const tokenResult = await verifyPasswordResetToken(normalizedEmail, resetToken.trim());
    if (!tokenResult.valid || !tokenResult.userId) {
      return NextResponse.json({ error: tokenResult.error || 'Invalid or expired password reset session.' }, { status: 400 });
    }

    // 2. Update password in Supabase Auth
    const serviceClient = createServiceClient();
    const { error: updateError } = await serviceClient.auth.admin.updateUserById(tokenResult.userId, {
      password: newPassword,
    });

    if (updateError) {
      console.error('[API Reset Password] Auth update failed:', updateError.message);
      return NextResponse.json({ error: 'Failed to update password. Please try again.' }, { status: 400 });
    }

    // 3. Best-effort session revocation so any previously stolen sessions cannot persist
    try {
      const adminAuth = serviceClient.auth.admin as unknown as {
        signOut?: (jwt: string, scope?: string) => Promise<unknown>;
      };
      if (typeof adminAuth.signOut === 'function') {
        await adminAuth.signOut(tokenResult.userId, 'global');
      }
    } catch {
      // Non-blocking if SDK version expects a JWT instead of userId
    }

    // 4. Send confirmation email
    sendPasswordResetSuccessEmail({ to: normalizedEmail }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully! You can now log in with your new password.',
    });
  } catch (error) {
    console.error('[API Reset Password Error]:', error);
    return NextResponse.json({ error: 'An unexpected error occurred while resetting your password.' }, { status: 500 });
  }
}
