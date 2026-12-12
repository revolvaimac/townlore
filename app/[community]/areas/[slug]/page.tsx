import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import { SITE_URL } from '@/lib/site';
import { Conversation } from '@/components/public/Conversation';
import { Tags } from '@/components/public/Tags';
import { getAreaPlaces, getAreas, getCommunity, getConversation } from '@/lib/data';

export const revalidate = 60;

async function load(community: string, slug: string) {
  const c = await getCommunity(community);
  if (!c || !c.is_published) return null;
  const area = (await getAreas(c.id)).find((a) => a.slug === slug);
  return area ? { c, area } : null;
}

export async function generateMetadata({ params }: { params: { community: string; slug: string } }): Promise<Metadata> {
  const r = await load(params.community, params.slug); if (!r) return {};
  return { title: `${r.area.name}, ${r.c.name}`, description: r.area.description?.slice(0, 160) || `Places, questions and ratings for ${r.area.name} in ${r.c.name}.`, alternates: { canonical: `/${r.c.slug}/areas/${r.area.slug}` } };
}

export default async function AreaPage({ params }: { params: { community: string; slug: string } }) {
  const r = await load(params.community, params.slug);
  if (!r) notFound();
  const { c, area } = r;
  const [places, posts] = await Promise.all([getAreaPlaces(c.id, area.id), getConversation({ neighborhood_id: area.id })]);
  return (
    <>
      <Masthead community={c} active="areas" />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <Link href={`/${c.slug}/areas`} className="text-sm text-harbor hover:underline">← All areas of {c.name}</Link>
        <h1 className="mt-3 flex items-center gap-3 font-serif text-5xl" data-testid="area-title"><span className="h-4 w-4 rounded-full" style={{ background: area.color }} aria-hidden />{area.name}</h1>
        {area.description && <p className="mt-3 text-lg text-ink/85">{area.description}</p>}
        <p className="mt-2 text-xs text-muted">{area.geojson ? (area.boundary_note || 'Approximate community area.') : 'The outline of this area has not been drawn yet.'} <Link href={`/${c.slug}?area=${area.slug}`} className="text-harbor hover:underline">See it on the map</Link></p>
        <Tags community={c.slug} tags={area.tags} />
        <h2 className="mt-10 font-serif text-2xl">Places in {area.name}</h2>
        {places.length ? (
          <ul className="mt-3 divide-y divide-line">{places.map((p) => (
            <li key={p.id} className="py-3"><Link href={`/${c.slug}/places/${p.slug}`} className="group flex gap-3" data-testid="area-place">
              {p.featured_image_url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.featured_image_url} alt={p.featured_image_alt || ''} className="h-16 w-20 flex-none rounded object-cover" />}
              <span><span className="font-serif text-lg text-ink group-hover:text-harbor">{p.name}</span>{p.summary && <span className="block text-sm text-muted">{p.summary}</span>}</span>
            </Link></li>
          ))}</ul>
        ) : <p className="mt-2 text-sm text-muted">No places have been added to {area.name} yet.</p>}
        <Conversation target={{ neighborhood_id: area.id }} communityId={c.id} posts={posts} curator={c.curator_name} curatorTitle={c.curator_title} tags={area.tags} community={c.slug} noun={area.name} share={{ url: `${SITE_URL}/${c.slug}/areas/${area.slug}`, title: `${area.name}, ${c.name}`, text: area.description }} />
      </main>
      <Footer presentedBy={c.presented_by} />
    </>
  );
}
