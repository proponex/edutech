import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all page request paths except for:
     * - api (Route Handlers manage their own auth responses & cookies)
     * - auth/callback (OAuth PKCE code exchange handler)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico & static media assets
     */
    '/((?!api/|api$|auth/callback|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|css|js|map)$).*)',
  ],
};
