import Link from 'next/link';
import { redirect } from 'next/navigation';
import { StudioBar } from '@/components/studio/StudioBar';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function StudioHome() {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/studio/login');
  const { data: prof } = await sb.from('profiles').select('is_platform_admin,display_name').eq('id', user.id).maybeSingle();
  let communities: { slug: string; name: string; state: string | null }[] = [];
  if (prof?.is_platform_admin) {
    communities = (await sb.from('communities').select('slug,name,state').order('name')).data || [];
  } else {
    const { data } = await sb.from('community_members').select('communities(slug,name,state)').eq('user_id', user.id);
    communities = ((data || []) as unknown as { communities: { slug: string; name: string; state: string | null } }[]).map((m) => m.communities).filter(Boolean);
  }
  if (communities.length === 1) redirect(`/studio/${communities[0].slug}`);
  return (
    <>
      <StudioBar email={user.email} />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-serif text-3xl">Your towns</h1>
        {communities.length ? (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">{communities.map((c) => (
            <li key={c.slug}><Link href={`/studio/${c.slug}`} className="block rounded-xl border border-line bg-paper p-5 hover:border-harbor"><span className="font-serif text-2xl">{c.name}</span><span className="block text-sm text-muted">{c.state}</span></Link></li>
          ))}</ul>
        ) : (
          <p className="mt-4 rounded-lg bg-sand p-4 text-sm">You&apos;re signed in as {user.email}, but you haven&apos;t been added to a town yet. Ask a revolv administrator to give you access.</p>
        )}
      </main>
    </>
  );
}
