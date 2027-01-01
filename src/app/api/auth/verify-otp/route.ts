import { NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { verifyOtp, createPasswordResetTokenAsync } from '@/lib/otp-service';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientIp, isValidEmail, isValidUuid, sanitizeText } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: `verify-otp:ip:${ip}`,
      maxRequests: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many verification attempts. Please wait ${rate.retryAfterSeconds} seconds.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { email, otp, purpose } = body;

    if (!isValidEmail(email) || typeof otp !== 'string' || !otp.trim() || !purpose) {
      return NextResponse.json(
        { error: 'Email, verification code, and purpose are required.' },
        { status: 400 }
      );
    }

    if (!['signup', 'password_reset', 'email_verification'].includes(purpose)) {
      return NextResponse.json({ error: 'Invalid verification purpose.' }, { status: 400 });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // 1. Verify OTP
    const verification = await verifyOtp({
      email: normalizedEmail,
      otp: otp.trim(),
      purpose,
    });

    if (!verification.valid) {
      return NextResponse.json(
        {
          error: verification.error || 'Invalid verification code.',
          remainingAttempts: verification.remainingAttempts,
        },
        { status: 400 }
      );
    }

    const payload = verification.payload || {};
    const serviceClient = createServiceClient();

    // 2. PURPOSE: PASSWORD RESET
    if (purpose === 'password_reset') {
      const { data: profile } = await serviceClient
        .from('profiles')
        .select('id, email')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (!profile) {
        return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
      }

      const resetToken = await createPasswordResetTokenAsync(profile.id, normalizedEmail);

      return NextResponse.json({
        success: true,
        resetToken,
        message: 'Verification code confirmed. You may now set a new password.',
      });
    }

    // 3. PURPOSE: SIGNUP (CREATE AUTHENTICATED USER WITH EXPLICIT ROLE OR REDIRECT TO ONBOARDING)
    if (purpose === 'signup') {
      const password = (payload.password as string) || '';
      const name = sanitizeText(payload.name, 120) || normalizedEmail.split('@')[0];
      const explicitRole =
        typeof payload.role === 'string' && ['student', 'teacher', 'parent'].includes(payload.role)
          ? (payload.role as 'student' | 'teacher' | 'parent')
          : null;
      const phone = sanitizeText(payload.phone, 24) || null;
      const parentPhone = sanitizeText(payload.parentPhone, 24) || null;
      const classId = isValidUuid(payload.classId) ? payload.classId.trim() : null;
      const boardId = isValidUuid(payload.boardId) ? payload.boardId.trim() : null;
      const preferredLanguage = sanitizeText(payload.preferredLanguage, 40) || null;

      if (!password) {
        return NextResponse.json(
          { error: 'Registration session expired. Please start registration again.' },
          { status: 400 }
        );
      }

      // Check if user already exists in auth.users
      const { data: authData, error: createAuthError } = await serviceClient.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: explicitRole
          ? { name, role: explicitRole }
          : { name },
      });

      if (createAuthError) {
        // If user already exists in auth, try retrieving existing user
        if (createAuthError.message.toLowerCase().includes('already')) {
          return NextResponse.json(
            { error: 'An account with this email already exists. Please sign in.' },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: createAuthError.message || 'Failed to create user account.' },
          { status: 400 }
        );
      }

      const userId = authData.user.id;
      const nowIso = new Date().toISOString();

      // Determine whether this role-specific registration has everything needed to enter portal directly
      const isRoleOnboardingComplete =
        explicitRole === 'parent' ||
        explicitRole === 'teacher' ||
        (explicitRole === 'student' && Boolean(classId && boardId));

      // Remove any premature student record created by database triggers before setting role record
      try {
        await serviceClient.from('students').delete().eq('id', userId);
      } catch {
        // Non-blocking
      }

      const { error: profileError } = await serviceClient.from('profiles').upsert(
        {
          id: userId,
          name,
          email: normalizedEmail,
          role: explicitRole || 'student', // placeholder to satisfy DB NOT NULL when general signup sends no role; onboarding_completed: false enforces role selection
          phone,
          parent_phone: parentPhone,
          class_id: explicitRole === 'student' ? classId : null,
          board_id: explicitRole === 'student' ? boardId : null,
          preferred_language: explicitRole === 'student' ? preferredLanguage || 'English' : null,
          onboarding_completed: isRoleOnboardingComplete,
          auth_provider: 'email',
          status: 'active',
          updated_at: nowIso,
          created_at: nowIso,
        },
        { onConflict: 'id' }
      );

      if (profileError) {
        console.error('[API Verify OTP] Failed to save profile:', profileError);
        return NextResponse.json(
          { error: 'Account verified, but profile initialization failed. Please try signing in.' },
          { status: 500 }
        );
      }

      if (isRoleOnboardingComplete && explicitRole) {
        let roleInsertError: { message: string } | null = null;
        if (explicitRole === 'student') {
          const { error } = await serviceClient.from('students').upsert(
            {
              id: userId,
              name,
              email: normalizedEmail,
              phone,
              parent_phone: parentPhone,
              class_id: classId,
              board_id: boardId,
              preferred_language: preferredLanguage || 'English',
              status: 'active',
              updated_at: nowIso,
              created_at: nowIso,
            },
            { onConflict: 'id' }
          );
          roleInsertError = error;
        } else if (explicitRole === 'teacher') {
          const { error } = await serviceClient.from('teachers').upsert(
            {
              id: userId,
              name,
              email: normalizedEmail,
              phone,
              status: 'active',
              updated_at: nowIso,
              created_at: nowIso,
            },
            { onConflict: 'id' }
          );
          roleInsertError = error;
        } else if (explicitRole === 'parent') {
          const { error } = await serviceClient.from('parents').upsert(
            {
              id: userId,
              name,
              email: normalizedEmail,
              phone,
              status: 'active',
              updated_at: nowIso,
              created_at: nowIso,
            },
            { onConflict: 'id' }
          );
          roleInsertError = error;
        }

        if (roleInsertError) {
          console.error('[API Verify OTP] Failed to save role record:', roleInsertError);
          await serviceClient
            .from('profiles')
            .update({ onboarding_completed: false })
            .eq('id', userId);
        }
      }

      // Sign the user in so session cookies are established
      const userClient = await createClient();
      await userClient.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      const redirectUrl = isRoleOnboardingComplete
        ? explicitRole === 'teacher'
          ? '/teacher'
          : explicitRole === 'parent'
          ? '/parent'
          : '/student'
        : explicitRole
        ? `/onboarding?role=${explicitRole}`
        : '/onboarding';

      return NextResponse.json({
        success: true,
        role: explicitRole,
        redirectUrl,
        message: isRoleOnboardingComplete
          ? `Account verified! Redirecting to your ${explicitRole} portal…`
          : 'Account verified! Redirecting to complete your profile…',
      });
    }

    return NextResponse.json({ success: true, message: 'Verification successful.' });
  } catch (error) {
    console.error('[API Verify OTP Error]:', error);
    return NextResponse.json(
      { error: 'An unexpected error occurred during verification.' },
      { status: 500 }
    );
  }
}
