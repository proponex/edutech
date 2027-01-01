import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export interface UserAuthSuccess {
  authorized: true;
  user: {
    id: string;
    email?: string;
  };
  profile: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export interface UserAuthFailure {
  authorized: false;
  response: NextResponse;
}

export type UserAuthResult = UserAuthSuccess | UserAuthFailure;

/**
 * Validates that the incoming request has a valid Supabase user session
 * and that the user possesses the 'parent' role.
 */
export async function requireParent(): Promise<UserAuthResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: 'Unauthorized: Please sign in to the parent portal.' },
          { status: 401 }
        ),
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, name, email, role, status, onboarding_completed')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: 'Parent profile not found.' },
          { status: 403 }
        ),
      };
    }

    if (profile.status === 'suspended') {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: 'Forbidden: This account has been suspended.' },
          { status: 403 }
        ),
      };
    }

    if (profile.role !== 'parent') {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: 'Forbidden: Access restricted to parent accounts.' },
          { status: 403 }
        ),
      };
    }

    if (profile.onboarding_completed === false) {
      return {
        authorized: false,
        response: NextResponse.json(
          { error: 'Forbidden: Please complete account onboarding first.' },
          { status: 403 }
        ),
      };
    }

    return {
      authorized: true,
      user: {
        id: user.id,
        email: user.email,
      },
      profile,
    };
  } catch (err: unknown) {
    console.error('[requireParent] Auth check failure:', err);
    return {
      authorized: false,
      response: NextResponse.json(
        { error: 'Unable to verify parent session.' },
        { status: 500 }
      ),
    };
  }
}

/**
 * Re-export canonical requireStudent guard so all routes enforce onboarding & suspension checks.
 */
export { requireStudent } from '@/lib/student-auth';
