import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import { SITE_URL } from '@/lib/site';
import { Conversation, Stars } from '@/components/public/Conversation';
import { getAreas, getCommunity, getConversation, getRatings } from '@/lib/data';

export const revalidate = 60;
export async function generateMetadata({ params }: { params: { community: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community);
  return { title: c ? `Areas of ${c.name}` : 'Areas', alternates: { canonical: `/${params.community}/areas` } };
}

export default async function Areas({ params }: { params: { community: string } }) {
  const c = await getCommunity(params.community);
  if (!c || !c.is_published) notFound();
  const [areas, ratings, town] = await Promise.all([getAreas(c.id), getRatings(c.id), getConversation({ community_id: c.id })]);
  return (
    <>
      <Masthead community={c} active="areas" />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <p className="text-xs font-semibold tracking-[0.18em] text-harbor">townlore {c.name}</p>
        <h1 className="mt-2 font-serif text-5xl">Areas</h1>
        <p className="mt-3 text-muted">The parts of {c.name} people know by name. Pick one to see its places, and to ask, comment or rate.</p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {areas.map((a) => (
            <li key={a.id}>
              <Link href={`/${c.slug}/areas/${a.slug}`} className="block rounded-xl border border-line bg-paper p-4 hover:border-harbor" data-testid="area-item">
                <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: a.color }} aria-hidden /><span className="font-serif text-xl text-ink">{a.name}</span></span>
                {a.description && <span className="mt-1 block text-sm text-ink/80">{a.description}</span>}
                <span className="mt-2 block text-xs text-muted">{ratings[a.id] ? <><Stars value={ratings[a.id].avg} size="text-xs" /> {ratings[a.id].avg.toFixed(1)} · {ratings[a.id].n} rating{ratings[a.id].n > 1 ? 's' : ''}</> : 'No ratings yet'}</span>
              </Link>
            </li>
          ))}
          {!areas.length && <li className="text-muted">Areas are being mapped.</li>}
        </ul>
        <Conversation target={{ community_id: c.id }} communityId={c.id} posts={town} curator={c.curator_name} curatorTitle={c.curator_title} community={c.slug} noun={c.name} share={{ url: `${SITE_URL}/${c.slug}/areas`, title: `Areas of ${c.name}`, text: c.tagline }} />
      </main>
      <Footer presentedBy={c.presented_by} />
    </>
  );
}
