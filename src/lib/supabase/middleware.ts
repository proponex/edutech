import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

type ServerSupabaseClient = SupabaseClient;
type GetClaimsOptions = Parameters<ServerSupabaseClient['auth']['getClaims']>[1];
type CachedJwks = NonNullable<GetClaimsOptions>['jwks'];

const AUTH_REQUEST_TIMEOUT_MS = 8000;
const JWKS_TTL_MS = 10 * 60 * 1000;
const WARN_THROTTLE_MS = 30 * 1000;

let jwksCache: { data: CachedJwks; expiresAt: number } | null = null;
let jwksInFlight: Promise<CachedJwks | undefined> | null = null;
let lastWarnAt = 0;

function warnThrottled(message: string) {
  const now = Date.now();
  if (now - lastWarnAt > WARN_THROTTLE_MS) {
    lastWarnAt = now;
    console.warn(message);
  }
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err || 'Auth check failed');
}

function isTransientNetworkError(err: unknown): boolean {
  const name = err instanceof Error ? err.name : '';
  const msg = getErrorMessage(err).toLowerCase();
  return (
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('und_err')
  );
}

/**
 * Wraps global fetch with a hard AbortController timeout while honoring any
 * upstream AbortSignal passed by Supabase internals.
 */
function createTimedFetch(timeoutMs: number): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const controller = new AbortController();
    const upstream = init?.signal;

    if (upstream?.aborted) {
      controller.abort(upstream.reason);
    } else if (upstream) {
      upstream.addEventListener('abort', () => controller.abort(upstream.reason), {
        once: true,
      });
    }

    const timer = setTimeout(() => {
      controller.abort(new Error(`Supabase auth timeout after ${timeoutMs}ms`));
    }, timeoutMs);

    try {
      return await fetch(input, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };
}

/**
 * Fetches and caches the Supabase asymmetric JWKS in memory so JWT signature
 * verification stays local (<1ms) without per-request /auth/v1/user calls.
 */
async function getCachedJwks(
  supabaseUrl: string,
  supabaseAnonKey: string,
  forceRefresh = false
): Promise<CachedJwks | undefined> {
  const now = Date.now();
  if (!forceRefresh && jwksCache && jwksCache.expiresAt > now) {
    return jwksCache.data;
  }

  if (jwksInFlight && !forceRefresh) {
    return jwksInFlight;
  }

  const timedFetch = createTimedFetch(AUTH_REQUEST_TIMEOUT_MS);
  jwksInFlight = (async () => {
    try {
      const res = await timedFetch(`${supabaseUrl}/auth/v1/.well-known/jwks.json`, {
        headers: { apikey: supabaseAnonKey },
      });
      if (!res.ok) return jwksCache?.data;
      const body = (await res.json()) as { keys?: unknown[] };
      if (Array.isArray(body?.keys) && body.keys.length > 0) {
        const data = { keys: body.keys } as CachedJwks;
        jwksCache = { data, expiresAt: Date.now() + JWKS_TTL_MS };
        return data;
      }
      return undefined;
    } catch {
      return jwksCache?.data;
    } finally {
      jwksInFlight = null;
    }
  })();

  return jwksInFlight;
}

function getDashboardForRole(role?: string | null): string {
  if (role === 'admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  if (role === 'parent') return '/parent';
  return '/student';
}

function buildLoginRedirect(request: NextRequest): NextResponse {
  const loginUrl = new URL('/', request.url);
  loginUrl.searchParams.set('auth', 'login');
  loginUrl.hash = 'hero-login';
  return NextResponse.redirect(loginUrl);
}

/**
 * Verifies the active user's JWT claims locally using cached asymmetric JWKS.
 * Falls back to getUser() only when key verification cannot run locally.
 */
async function verifySessionUserId(
  supabase: ServerSupabaseClient,
  supabaseUrl: string,
  supabaseAnonKey: string
): Promise<{ userId: string | null; unavailableReason: string | null }> {
  try {
    const cachedJwks = await getCachedJwks(supabaseUrl, supabaseAnonKey);
    const claimsResult = await supabase.auth.getClaims(
      undefined,
      cachedJwks ? { jwks: cachedJwks } : undefined
    );

    if (claimsResult.data?.claims?.sub) {
      return { userId: claimsResult.data.claims.sub, unavailableReason: null };
    }

    if (claimsResult.error) {
      if (isTransientNetworkError(claimsResult.error)) {
        return {
          userId: null,
          unavailableReason: getErrorMessage(claimsResult.error),
        };
      }

      // Handle possible JWKS key rotation once by force-refreshing the cached keys
      const msg = getErrorMessage(claimsResult.error).toLowerCase();
      if (cachedJwks && msg.includes('signature')) {
        const refreshedJwks = await getCachedJwks(supabaseUrl, supabaseAnonKey, true);
        if (refreshedJwks) {
          const retry = await supabase.auth.getClaims(undefined, { jwks: refreshedJwks });
          if (retry.data?.claims?.sub) {
            return { userId: retry.data.claims.sub, unavailableReason: null };
          }
          if (retry.error && isTransientNetworkError(retry.error)) {
            return {
              userId: null,
              unavailableReason: getErrorMessage(retry.error),
            };
          }
        }
      }
    }

    return { userId: null, unavailableReason: null };
  } catch (err: unknown) {
    if (isTransientNetworkError(err)) {
      return { userId: null, unavailableReason: getErrorMessage(err) };
    }
    warnThrottled(`[Middleware] Supabase auth check unavailable (${getErrorMessage(err)})`);
    return { userId: null, unavailableReason: getErrorMessage(err) };
  }
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes('placeholder') ||
    supabaseUrl.includes('your-project-id')
  ) {
    return supabaseResponse;
  }

  const pathname = request.nextUrl.pathname;

  // API routes and OAuth callbacks handle their own auth and cookies directly
  if (pathname === '/api' || pathname.startsWith('/api/') || pathname.startsWith('/auth/callback')) {
    return supabaseResponse;
  }

  const isAdminRoute = pathname.startsWith('/admin');
  const isStudentRoute = pathname.startsWith('/student');
  const isParentRoute = pathname.startsWith('/parent');
  const isTeacherRoute = pathname.startsWith('/teacher');
  const isOnboardingRoute = pathname === '/onboarding';
  const isAuthRoute = pathname === '/signup' || pathname === '/login';
  const isProtectedRoute = isAdminRoute || isStudentRoute || isParentRoute || isTeacherRoute;

  const isPrefetch =
    request.headers.get('next-router-prefetch') === '1' ||
    request.headers.get('purpose') === 'prefetch';

  // Check if any Supabase session cookies exist in the request
  const allCookies = request.cookies.getAll();
  const hasAuthCookie = allCookies.some(
    (c) =>
      (c.name.startsWith('sb-') && c.name.includes('-auth-token')) ||
      c.name.includes('supabase-auth-token')
  );

  // Fast redirect 1: Unauthenticated user accessing protected route or onboarding
  if ((isProtectedRoute || isOnboardingRoute) && !hasAuthCookie) {
    return buildLoginRedirect(request);
  }

  // Fast redirect 2: /login route accessed without auth cookies -> redirect to landing login
  if (pathname === '/login' && !hasAuthCookie) {
    return buildLoginRedirect(request);
  }

  // Fast bypass 3: Public route without cookies (or prefetch of public route)
  if (!isProtectedRoute && !isOnboardingRoute && !isAuthRoute && (!hasAuthCookie || isPrefetch)) {
    return supabaseResponse;
  }

  // Initialize Supabase server client with a hard network timeout so fetches never hang
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    global: {
      fetch: createTimedFetch(AUTH_REQUEST_TIMEOUT_MS),
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const { userId, unavailableReason } = await verifySessionUserId(
    supabase,
    supabaseUrl,
    supabaseAnonKey
  );

  if (unavailableReason) {
    warnThrottled(`[Middleware] Supabase auth check unavailable (${unavailableReason})`);
    // Fail open only for transient network outages when user holds auth cookies;
    // downstream page/API auth guards still enforce authorization cleanly.
    if (hasAuthCookie) {
      return supabaseResponse;
    }
  }

  // Route /login handler
  if (pathname === '/login') {
    if (!userId) {
      return buildLoginRedirect(request);
    }

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, onboarding_completed')
        .eq('id', userId)
        .maybeSingle();

      if (!profile || (profile.role !== 'admin' && profile.onboarding_completed !== true)) {
        return NextResponse.redirect(new URL('/onboarding', request.url));
      }

      return NextResponse.redirect(new URL(getDashboardForRole(profile.role), request.url));
    } catch {
      return NextResponse.redirect(new URL('/student', request.url));
    }
  }

  // Onboarding Route Check
  if (isOnboardingRoute) {
    if (!userId) {
      return buildLoginRedirect(request);
    }

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, onboarding_completed')
        .eq('id', userId)
        .maybeSingle();

      // If user has already completed onboarding (or is admin), redirect directly to their dashboard
      if (profile && (profile.onboarding_completed === true || profile.role === 'admin') && profile.role) {
        return NextResponse.redirect(new URL(getDashboardForRole(profile.role), request.url));
      }
    } catch {
      // Allow proceeding to onboarding on transient DB error
    }
    return supabaseResponse;
  }

  // Protected Routes Check (/student, /teacher, /parent, /admin)
  if (isProtectedRoute) {
    if (!userId) {
      return buildLoginRedirect(request);
    }

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, status, onboarding_completed')
        .eq('id', userId)
        .maybeSingle();

      // Incomplete onboarding enforcement (admins skip student/parent/teacher onboarding)
      if (!profile || (profile.role !== 'admin' && profile.onboarding_completed !== true)) {
        return NextResponse.redirect(new URL('/onboarding', request.url));
      }

      const role = profile.role;

      if (pathname === '/admin/login') {
        return NextResponse.redirect(new URL(getDashboardForRole(role), request.url));
      }

      // Role mismatch redirection
      if (isAdminRoute && role && role !== 'admin') {
        return NextResponse.redirect(new URL(getDashboardForRole(role), request.url));
      }
      if (isStudentRoute && role && role !== 'student' && role !== 'admin') {
        return NextResponse.redirect(new URL(getDashboardForRole(role), request.url));
      }
      if (isParentRoute && role && role !== 'parent' && role !== 'admin') {
        return NextResponse.redirect(new URL(getDashboardForRole(role), request.url));
      }
      if (isTeacherRoute && role && role !== 'teacher' && role !== 'admin') {
        return NextResponse.redirect(new URL(getDashboardForRole(role), request.url));
      }
    } catch (roleErr) {
      console.warn('[Middleware] Profile role check error:', roleErr);
    }
  }

  // If already logged in and visiting login/signup pages, redirect to appropriate destination
  if (isAuthRoute && userId) {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, onboarding_completed')
        .eq('id', userId)
        .maybeSingle();

      if (!profile || (profile.role !== 'admin' && profile.onboarding_completed !== true)) {
        return NextResponse.redirect(new URL('/onboarding', request.url));
      }

      if (profile.role) {
        return NextResponse.redirect(new URL(getDashboardForRole(profile.role), request.url));
      }
    } catch {
      // ignore
    }
  }

  return supabaseResponse;
}
