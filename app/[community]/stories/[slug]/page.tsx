import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import LocatorMap from '@/components/LocatorMap';
import { Sources } from '@/components/Sources';
import { createPublicClient } from '@/lib/supabase/server';
import { getComments, getCommunity, getStory } from '@/lib/data';
import { ShareBar } from '@/components/public/ShareBar';
import { Gallery, Videos } from '@/components/public/Media';
import { Tags } from '@/components/public/Tags';
import { Comments } from '@/components/public/Comments';
import { renderMarkdown } from '@/lib/markdown';
import { formatDate } from '@/lib/text';
import { SITE_URL } from '@/lib/site';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: { community: string; slug: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community); if (!c) return {};
  const s = await getStory(c.id, params.slug); if (!s) return {};
  return {
    title: s.seo_title || s.title,
    description: s.seo_description || s.summary || undefined,
    alternates: { canonical: `/${c.slug}/stories/${s.slug}` },
    openGraph: { title: s.title, description: s.summary || undefined, type: 'article', images: s.featured_image_url ? [s.featured_image_url] : undefined },
  };
}

export default async function StoryPage({ params }: { params: { community: string; slug: string } }) {
  const c = await getCommunity(params.community);
  if (!c || !c.is_published) notFound();
  const s = await getStory(c.id, params.slug);
  if (!s) notFound();
  const ids = (s.story_places || []).map((x) => x.place_id);
  const { data: places } = ids.length
    ? await createPublicClient().from('places').select('slug,name,lat,lng').in('id', ids)
    : { data: [] as { slug: string; name: string; lat: number; lng: number }[] };
  const pts = (places || []).filter((p) => p.lat != null);
  const comments = await getComments({ story_id: s.id });
  const url = `${SITE_URL}/${c.slug}/stories/${s.slug}`;
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Article', headline: s.title, description: s.summary, datePublished: s.published_at, dateModified: s.updated_at, author: { '@type': 'Person', name: s.author_name || c.curator_name }, url, keywords: s.tags?.join(', ') || undefined, image: s.featured_image_url || undefined };
  return (
    <>
      <Masthead community={c} active="stories" />
      <main className="mx-auto max-w-[44rem] px-4 py-12">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <Link href={`/${c.slug}`} className="text-sm text-harbor hover:underline">← Back to Explore</Link>
        {s.historical_dates && <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-brick">{s.historical_dates}</p>}
        <h1 className="mt-2 font-serif text-4xl leading-tight sm:text-5xl">{s.title}</h1>
        {s.subtitle && <p className="mt-3 font-serif text-xl italic text-muted">{s.subtitle}</p>}
        <p className="mt-4 text-sm text-muted">By <span className="text-ink">{s.author_name || c.curator_name}</span> · {formatDate(s.published_at)}{s.updated_at && s.published_at && new Date(s.updated_at).getTime() - new Date(s.published_at).getTime() > 86400000 ? ` · Updated ${formatDate(s.updated_at)}` : ''}</p>
        {s.featured_image_url && (
          <figure className="mt-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.featured_image_url} alt="" className="w-full rounded-lg" />
            {s.image_credit && <figcaption className="mt-1 text-xs text-muted">{s.image_credit}</figcaption>}
          </figure>
        )}
        <div className="prose-tl mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body) }} />
        <Tags community={c.slug} tags={s.tags} />
        <div className="mt-8"><ShareBar url={url} title={s.title} text={s.summary} image={s.featured_image_url} /></div>
        <Gallery items={s.gallery || []} alt={s.title} />
        <Videos items={s.videos || []} />
        {pts.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-3 font-serif text-2xl">Places in this story</h2>
            <LocatorMap points={pts.map((p) => ({ lng: p.lng, lat: p.lat, label: p.name }))} height={300} />
            <ul className="mt-3 flex flex-wrap gap-2">{pts.map((p) => <li key={p.slug}><Link className="chip" href={`/${c.slug}/places/${p.slug}`}>{p.name}</Link></li>)}</ul>
          </section>
        )}
        <Sources sources={s.sources} />
        <Comments target={{ story_id: s.id }} comments={comments} curator={c.curator_name} />
      </main>
      <Footer presentedBy={c.presented_by} />
    </>
  );
}
