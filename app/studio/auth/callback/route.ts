import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(req: Request) {
  const u = new URL(req.url);
  const code = u.searchParams.get('code');
  const next = u.searchParams.get('next') || '/studio';
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/studio';
  if (code) {
    const { error } = await createClient().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, u.origin));
  }
  return NextResponse.redirect(new URL('/studio/login?error=That+link+has+expired.+Request+a+new+one.', u.origin));
}
