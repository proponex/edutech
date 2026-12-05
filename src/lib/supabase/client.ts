import { createBrowserClient } from '@supabase/ssr';

function initBrowserClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}

let browserClient: ReturnType<typeof initBrowserClient> | undefined;

export function createClient() {
  if (typeof window === 'undefined') {
    return initBrowserClient();
  }

  if (!browserClient) {
    browserClient = initBrowserClient();
  }

  return browserClient;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
    key &&
    !url.includes('your-project-id') &&
    !key.includes('your-anon-key') &&
    !url.includes('placeholder')
  );
}
