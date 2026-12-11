import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient as createPlain } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './env';

/** Session-aware client for Studio and authenticated server actions. */
export function createClient() {
  const cookieStore = cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(list: { name: string; value: string; options?: CookieOptions }[]) {
        try { list.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); } catch { /* server component */ }
      },
    },
  });
}

/** Anonymous client for public pages, so they can be statically cached. */
export function createPublicClient() {
  return createPlain(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
}
