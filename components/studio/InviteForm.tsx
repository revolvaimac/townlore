'use client';
import { useState, useTransition } from 'react';
import { acceptInvite, claimInvite } from '@/app/studio/team';

export function ClaimForm({ token, name }: { token: string; name: string | null }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <form className="mt-6 space-y-3" action={(f) => start(async () => { setErr(null); const r = await claimInvite(token, f); if (r && !r.ok) setErr(r.error); })} data-testid="claim-form">
      <div><label className="label" htmlFor="c-name">Your name, as it appears on bylines</label><input id="c-name" name="display_name" defaultValue={name || ''} className="field" /></div>
      <div><label className="label" htmlFor="c-pw">Choose a password (at least 10 characters)</label><input id="c-pw" name="password" type="password" minLength={10} required autoComplete="new-password" className="field" data-testid="claim-password" /></div>
      <div><label className="label" htmlFor="c-pw2">Type it again</label><input id="c-pw2" name="password2" type="password" minLength={10} required autoComplete="new-password" className="field" data-testid="claim-password2" /></div>
      <button className="btn-primary w-full" disabled={pending} data-testid="claim-submit">{pending ? 'Setting up…' : 'Create my account and open Studio'}</button>
      {err && <p role="alert" className="text-sm text-brick">{err}</p>}
    </form>
  );
}

export function AcceptButton({ token }: { token: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (<div className="mt-6">
    <button className="btn-primary w-full" disabled={pending} onClick={() => start(async () => { const r = await acceptInvite(token); if (r && !r.ok) setErr(r.error); })} data-testid="accept-invite">{pending ? 'Joining…' : 'Accept and open Studio'}</button>
    {err && <p role="alert" className="mt-2 text-sm text-brick">{err}</p>}
  </div>);
}
