import Link from 'next/link';
import { Wordmark } from '@/components/Icon';
import { AcceptButton, ClaimForm } from '@/components/studio/InviteForm';
import { createClient } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Studio invitation', robots: { index: false } };

type Info = { community_slug: string; community_name: string; email: string; display_name: string | null; role: string; state: string; has_account: boolean };

export default async function Invite({ params }: { params: { token: string } }) {
  const sb = createClient();
  const [{ data }, { data: { user } }] = await Promise.all([sb.rpc('invite_info', { p_token: params.token }), sb.auth.getUser()]);
  const i = (data as Info[] | null)?.[0];
  const box = (children: React.ReactNode) => (
    <main className="mx-auto max-w-md px-4 py-16"><Wordmark /><div className="mt-6 rounded-xl border border-line bg-paper p-6" data-testid="invite-page">{children}</div></main>
  );
  if (!i) return box(<><h1 className="font-serif text-2xl">This link doesn’t work</h1><p className="mt-2 text-sm text-muted">Check that you copied the whole link, or ask the town owner for a new invitation.</p></>);
  if (i.state !== 'open') return box(<><h1 className="font-serif text-2xl">This invitation is {i.state}</h1><p className="mt-2 text-sm text-muted">{i.state === 'accepted' ? <>It has already been used. <Link className="text-harbor underline" href={`/studio/login?next=/studio/${i.community_slug}`}>Sign in to Studio</Link>.</> : 'Ask the town owner for a new invitation.'}</p></>);
  const intro = <><p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Studio invitation</p><h1 className="mt-1 font-serif text-2xl">Join {i.community_name} on townlore</h1><p className="mt-2 text-sm text-muted">You’re invited as {i.role === 'owner' ? 'an owner' : 'an editor'} using <strong className="text-ink">{i.email}</strong>.</p></>;
  if (user) {
    if (user.email?.toLowerCase() !== i.email.toLowerCase()) return box(<>{intro}<p className="mt-4 text-sm text-brick">You’re signed in as {user.email}. Sign out and sign in as {i.email} to accept.</p></>);
    return box(<>{intro}<AcceptButton token={params.token} /></>);
  }
  if (i.has_account) return box(<>{intro}<p className="mt-4 text-sm">You already have a townlore account.</p><Link className="btn-primary mt-3 block w-full text-center" href={`/studio/login?next=/studio/invite/${params.token}`}>Sign in to accept</Link></>);
  return box(<>{intro}<ClaimForm token={params.token} name={i.display_name} /></>);
}
