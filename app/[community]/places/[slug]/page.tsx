import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import LocatorMap from '@/components/LocatorMap';
import { Sources } from '@/components/Sources';
import { Icon } from '@/components/Icon';
import { createPublicClient } from '@/lib/supabase/server';
import { getComments, getCommunity, getPlace } from '@/lib/data';
import { ShareBar } from '@/components/public/ShareBar';
import { Gallery, Videos } from '@/components/public/Media';
import { Tags } from '@/components/public/Tags';
import { Comments } from '@/components/public/Comments';
import { streetViewUrl } from '@/lib/streetview';
import { renderMarkdown } from '@/lib/markdown';
import { formatDate } from '@/lib/text';
import { SITE_URL } from '@/lib/site';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: { community: string; slug: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community); if (!c) return {};
  const p = await getPlace(c.id, params.slug); if (!p) return {};
  return {
    title: `${p.name}, ${c.name}`,
    description: p.summary?.slice(0, 160),
    alternates: { canonical: `/${c.slug}/places/${p.slug}` },
    openGraph: { title: p.name, description: p.summary || undefined, images: p.featured_image_url ? [p.featured_image_url] : undefined, type: 'article' },
  };
}

export default async function PlacePage({ params }: { params: { community: string; slug: string } }) {
  const c = await getCommunity(params.community);
  if (!c || !c.is_published) notFound();
  const p = await getPlace(c.id, params.slug);
  if (!p || p.lat == null) notFound();
  const sb = createPublicClient();
  const [{ data: cat }, { data: nb }, { data: links }, comments] = await Promise.all([
    p.category_id ? sb.from('categories').select('name,icon,color').eq('id', p.category_id).maybeSingle() : Promise.resolve({ data: null }),
    p.neighborhood_id ? sb.from('neighborhoods').select('name').eq('id', p.neighborhood_id).maybeSingle() : Promise.resolve({ data: null }),
    sb.from('story_places').select('stories(slug,title,summary,status)').eq('place_id', p.id),
    getComments({ place_id: p.id }),
  ]);
  const url = `${SITE_URL}/${c.slug}/places/${p.slug}`;
  const stories = ((links || []) as unknown as { stories: { slug: string; title: string; summary: string | null } | null }[]).map((l) => l.stories).filter(Boolean) as { slug: string; title: string; summary: string | null }[];
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'TouristAttraction', name: p.name, description: p.summary,
    url, keywords: p.tags?.join(', ') || undefined, image: p.featured_image_url || undefined,
    geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng },
    address: p.address ? { '@type': 'PostalAddress', streetAddress: p.address, addressLocality: c.name, addressRegion: c.state } : undefined,
  };
  return (
    <>
      <Masthead community={c} active="explore" />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <Link href={`/${c.slug}?place=${p.slug}`} className="text-sm text-harbor hover:underline">← Back to the map</Link>
        <p className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: cat?.color }}>
          {cat && <Icon name={cat.icon} size={14} />}{cat?.name}{nb && <span className="text-muted">· {nb.name}</span>}
        </p>
        <h1 className="mt-2 font-serif text-4xl leading-tight text-ink sm:text-5xl">{p.name}</h1>
        {p.address && p.show_address && <p className="mt-2 text-muted">{p.address}, {c.name}, {c.state}</p>}
        <p className="mt-3 text-sm text-muted">{p.author_name ? `By ${p.author_name}` : ''}{p.updated_at ? ` · Updated ${formatDate(p.updated_at)}` : ''}</p>
        {p.featured_image_url && (
          <figure className="mt-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.featured_image_url} alt={p.name} className="w-full rounded-lg" />
            {p.image_credit && <figcaption className="mt-1 text-xs text-muted">{p.image_credit}</figcaption>}
          </figure>
        )}
        {p.summary && <p className="mt-8 font-serif text-xl leading-relaxed text-ink">{p.summary}</p>}
        {p.body && <div className="prose-tl mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />}
        <Tags community={c.slug} tags={p.tags} />
        <div className="mt-8 flex flex-wrap gap-2">
          <a className="btn-primary" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noopener noreferrer">Directions</a>
          <a className="btn-ghost" href={streetViewUrl(p.lat!, p.lng!)} target="_blank" rel="noopener noreferrer" data-testid="street-view">Street View</a>
          <Link className="btn-ghost" href={`/${c.slug}?place=${p.slug}&z=18`}>See it on the map</Link>
        </div>
        <div className="mt-6"><ShareBar url={url} title={`${p.name}, ${c.name}`} text={p.summary} image={p.featured_image_url} /></div>
        <Gallery items={p.gallery || []} alt={p.name} />
        <Videos items={p.videos || []} />
        <div className="mt-8"><LocatorMap points={[{ lng: p.lng!, lat: p.lat!, label: p.name }]} icon={cat?.icon} color={cat?.color} /></div>
        {stories.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 font-serif text-2xl">Stories about {p.name}</h2>
            <ul className="space-y-3">{stories.map((s) => (
              <li key={s.slug}><Link href={`/${c.slug}/stories/${s.slug}`} className="block rounded-lg border border-line bg-paper p-4 hover:border-harbor"><span className="font-serif text-lg">{s.title}</span>{s.summary && <span className="mt-1 block text-sm text-muted">{s.summary}</span>}</Link></li>
            ))}</ul>
          </section>
        )}
        <Sources sources={p.sources} />
        <Comments target={{ place_id: p.id }} comments={comments} curator={c.curator_name} />
      </main>
      <Footer presentedBy={c.presented_by} />
    </>
  );
}
