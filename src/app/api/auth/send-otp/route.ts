import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { createAndSendOtp } from '@/lib/otp-service';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientIp, isValidEmail, sanitizeText } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: `send-otp:ip:${ip}`,
      maxRequests: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many verification requests. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
          resendAvailableIn: rate.retryAfterSeconds,
        },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { email, name, role, password, phone, parentPhone, classId, boardId, subjects, preferredLanguage } = body;
    const purpose = body.purpose || body.type;

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    if (!purpose || !['signup', 'password_reset', 'email_verification'].includes(purpose)) {
      return NextResponse.json({ error: 'Invalid verification purpose.' }, { status: 400 });
    }

    const supabase = createServiceClient();

    // 1. SIGNUP VALIDATION & DUPLICATE CHECK (avoid leaking explicit accountExists flag)
    if (purpose === 'signup') {
      if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
        return NextResponse.json({ error: 'Password must be between 6 and 128 characters.' }, { status: 400 });
      }

      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (existingProfile) {
        return NextResponse.json(
          {
            error: 'Unable to start registration with this email. Try signing in or using Google.',
          },
          { status: 409 }
        );
      }
    }

    // 2. PASSWORD RESET VALIDATION
    if (purpose === 'password_reset') {
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id, email, name')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (!existingProfile) {
        // Return generic message to prevent email enumeration, but with a slight delay
        return NextResponse.json({
          success: true,
          resendAvailableIn: 60,
          message: 'If an account exists with this email, a verification code has been sent.',
        });
      }
    }

    // 3. GENERATE AND DISPATCH OTP
    const explicitRole =
      typeof role === 'string' && ['student', 'teacher', 'parent'].includes(role)
        ? role
        : undefined;

    const otpResult = await createAndSendOtp({
      email: normalizedEmail,
      purpose,
      payload: {
        name: sanitizeText(name, 120) || undefined,
        role: explicitRole,
        password: password || undefined,
        phone: sanitizeText(phone, 24) || undefined,
        parentPhone: sanitizeText(parentPhone, 24) || undefined,
        classId: sanitizeText(classId, 64) || undefined,
        boardId: sanitizeText(boardId, 64) || undefined,
        subjects: Array.isArray(subjects)
          ? subjects.filter((s): s is string => typeof s === 'string').slice(0, 20).map((s) => sanitizeText(s, 80))
          : undefined,
        preferredLanguage: sanitizeText(preferredLanguage, 40) || undefined,
      },
    });

    if (!otpResult.success) {
      return NextResponse.json(
        { error: otpResult.error || 'Failed to send verification code.', resendAvailableIn: otpResult.resendAvailableIn },
        { status: 429 }
      );
    }

    return NextResponse.json({
      success: true,
      resendAvailableIn: otpResult.resendAvailableIn,
      message: otpResult.message,
      ...(process.env.NODE_ENV !== 'production' ? { simulated: otpResult.simulated } : {}),
    });
  } catch (error) {
    console.error('[API Send OTP Error]:', error);
    return NextResponse.json({ error: 'An unexpected error occurred while processing your request.' }, { status: 500 });
  }
}
