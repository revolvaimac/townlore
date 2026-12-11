'use client';
import { useState, useTransition } from 'react';
import { createInvite, removeMember, revokeInvite, setMemberRole } from '@/app/studio/team';

type Member = { user_id: string; email: string; display_name: string | null; role: 'owner' | 'editor'; joined_at: string; last_sign_in_at: string | null };
type Invite = { id: string; email: string; display_name: string | null; role: string; created_at: string; expires_at: string; accepted_at: string | null; revoked_at: string | null };
const d = (s: string | null) => s ? new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) : 'never';

export function TeamManager({ community, me, members, invites }: { community: string; me: string; members: Member[]; invites: Invite[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const open = invites.filter((i) => !i.accepted_at && !i.revoked_at && new Date(i.expires_at) > new Date());
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) => start(async () => { const r = await fn(); setMsg(r.ok ? { ok: true, text: ok } : { ok: false, text: r.error || 'Something went wrong.' }); });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section>
        <h2 className="mb-3 font-serif text-2xl">Team</h2>
        <ul className="divide-y divide-line rounded-xl border border-line bg-paper" data-testid="team-list">
          {members.map((m) => (
            <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm" data-testid="member">
              <span className="min-w-0 flex-1"><span className="block font-medium">{m.display_name || m.email}</span><span className="text-xs text-muted">{m.email} · last signed in {d(m.last_sign_in_at)}</span></span>
              {m.user_id === me ? <span className="rounded-full bg-sand px-2 py-0.5 text-xs">{m.role === 'owner' ? 'Owner' : 'Editor'} (you)</span> : (<>
                <select aria-label={`Role for ${m.email}`} defaultValue={m.role} disabled={pending} className="field w-auto py-1 text-xs" onChange={(e) => act(() => setMemberRole(community, m.user_id, e.target.value as 'owner' | 'editor'), 'Role updated.')} data-testid="member-role">
                  <option value="editor">Editor</option><option value="owner">Owner</option>
                </select>
                <button type="button" className="text-xs text-muted hover:text-brick" disabled={pending} onClick={() => { if (confirm(`Remove ${m.email} from this town? They will lose Studio access right away.`)) act(() => removeMember(community, m.user_id), 'Removed.'); }} data-testid="member-remove">Remove</button>
              </>)}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted"><strong>Editors</strong> create, edit, preview, publish and unpublish places, journal posts and areas. <strong>Owners</strong> can also invite and remove people, change roles and edit town settings. Visitors see only published content.</p>
        {open.length > 0 && (<>
          <h3 className="mb-2 mt-8 font-semibold">Open invitations</h3>
          <ul className="divide-y divide-line rounded-xl border border-line bg-paper text-sm" data-testid="invite-list">
            {open.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-4 py-3" data-testid="invite">
                <span className="flex-1">{i.display_name ? `${i.display_name} · ` : ''}{i.email} <span className="text-xs text-muted">· {i.role} · expires {d(i.expires_at)}</span></span>
                <button type="button" className="text-xs text-muted hover:text-brick" disabled={pending} onClick={() => act(() => revokeInvite(community, i.id), 'Invitation revoked. The link no longer works.')} data-testid="invite-revoke">Revoke</button>
              </li>
            ))}
          </ul>
        </>)}
      </section>
      <section className="h-fit rounded-xl border border-line bg-paper p-4">
        <h2 className="font-serif text-xl">Invite someone</h2>
        <form className="mt-3 space-y-3" action={(f) => start(async () => { setLink(null); setCopied(false); const r = await createInvite(community, f); if (r.ok) { setLink(r.link || null); setMsg({ ok: true, text: 'Invitation created. Send them this link. It works once and expires in 14 days.' }); } else setMsg({ ok: false, text: r.error }); })}>
          <div><label className="label" htmlFor="inv-email">Email</label><input id="inv-email" name="email" type="email" required className="field" data-testid="invite-email" /></div>
          <div><label className="label" htmlFor="inv-name">Name</label><input id="inv-name" name="display_name" className="field" data-testid="invite-name" /></div>
          <div><label className="label" htmlFor="inv-role">Role</label><select id="inv-role" name="role" className="field" defaultValue="editor"><option value="editor">Editor</option><option value="owner">Owner</option></select></div>
          <button className="btn-primary w-full" disabled={pending} data-testid="invite-create">{pending ? 'Working…' : 'Create invitation link'}</button>
        </form>
        {link && (
          <div className="mt-3 rounded-md border border-line bg-white p-2">
            <input readOnly value={link} className="w-full bg-transparent font-mono text-[11px]" onFocus={(e) => e.currentTarget.select()} data-testid="invite-link" />
            <button type="button" className="btn-ghost mt-2 w-full" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); }}>{copied ? 'Copied' : 'Copy link'}</button>
          </div>
        )}
        {msg && <p role="status" className={`mt-2 text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`} data-testid="team-status">{msg.text}</p>}
      </section>
    </div>
  );
}
