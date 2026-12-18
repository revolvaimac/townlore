'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Wordmark } from '@/components/Icon';
import { createClient } from '@/lib/supabase/client';

function Login() {
  const sp = useSearchParams();
  const router = useRouter();
  const next = sp.get('next') || '/studio';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'password' | 'link'>('password');
  const [msg, setMsg] = useState<string | null>(sp.get('error'));
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg(null);
    const sb = createClient();
    if (mode === 'password') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg(error.message);
      router.replace(next); router.refresh();
    } else {
      const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${window.location.origin}/studio/auth/callback?next=${encodeURIComponent(next)}` } });
      setBusy(false);
      setMsg(error ? error.message : 'Check your email for a sign-in link.');
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-ivory px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-paper p-7 shadow-sm">
        <Wordmark />
        <h1 className="mt-5 font-serif text-3xl">Sign in</h1>
        <p className="mt-1 text-sm text-muted">For townlore authors. You stay signed in on this device.</p>
        <label className="label mt-6" htmlFor="email">Email</label>
        <input id="email" type="email" required autoComplete="email" inputMode="email" autoCapitalize="none" className="field py-3 text-base" value={email} onChange={(e) => setEmail(e.target.value)} />
        {mode === 'password' && (<>
          <label className="label mt-4" htmlFor="password">Password</label>
          <input id="password" type="password" required autoComplete="current-password" className="field py-3 text-base" value={password} onChange={(e) => setPassword(e.target.value)} />
        </>)}
        <button className="btn-primary mt-6 w-full py-3 text-base" disabled={busy}>{busy ? 'One moment…' : mode === 'password' ? 'Sign in' : 'Email me a link'}</button>
        <button type="button" className="mt-3 w-full text-sm text-harbor hover:underline" onClick={() => { setMode(mode === 'password' ? 'link' : 'password'); setMsg(null); }}>
          {mode === 'password' ? 'Forgot your password? Email me a sign-in link' : 'Use my password instead'}
        </button>
        {msg && <p role="status" className="mt-4 rounded bg-sand px-3 py-2 text-sm text-ink">{msg}</p>}
      </form>
    </main>
  );
}
export default function Page() { return <Suspense><Login /></Suspense>; }
