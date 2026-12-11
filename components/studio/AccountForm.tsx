'use client';
import { useState, useTransition } from 'react';
import { updateAccount } from '@/app/studio/team';
export function AccountForm({ name }: { name: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form className="mt-6 space-y-3" action={(f) => start(async () => { const r = await updateAccount(f); setMsg(r.ok ? { ok: true, text: 'Saved.' } : { ok: false, text: r.error }); })}>
      <div><label className="label" htmlFor="a-name">Name on bylines and the audit trail</label><input id="a-name" name="display_name" defaultValue={name} className="field" /></div>
      <div><label className="label" htmlFor="a-pw">New password (leave blank to keep yours)</label><input id="a-pw" name="password" type="password" minLength={10} autoComplete="new-password" className="field" /></div>
      <div><label className="label" htmlFor="a-pw2">Type it again</label><input id="a-pw2" name="password2" type="password" minLength={10} autoComplete="new-password" className="field" /></div>
      <button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
      {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`}>{msg.text}</p>}
    </form>
  );
}
