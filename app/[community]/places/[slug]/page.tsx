import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import { Conversation } from '@/components/public/Conversation';
import { PlaceView } from '@/components/views/PlaceView';
import { createPublicClient } from '@/lib/supabase/server';
import { getConversation, getCommunity, getPlace } from '@/lib/data';
import { placeExtras } from '@/lib/views';
import { SITE_URL } from '@/lib/site';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: { community: string; slug: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community); if (!c) return {};
  const p = await getPlace(c.id, params.slug); if (!p) return {};
  return {
    title: `${p.name}, ${c.name}`,
    description: (p.why_stop || p.summary)?.slice(0, 160),
    alternates: { canonical: `/${c.slug}/places/${p.slug}` },
    openGraph: { title: p.name, description: p.summary || undefined, images: p.featured_image_url ? [p.featured_image_url] : undefined, type: 'article' },
  };
}

export default async function PlacePage({ params }: { params: { community: string; slug: string } }) {
  const c = await getCommunity(params.community);
  if (!c || !c.is_published) notFound();
  const p = await getPlace(c.id, params.slug);
  if (!p || p.lat == null) notFound();
  const [extras, comments] = await Promise.all([placeExtras(createPublicClient(), c, p), getConversation({ place_id: p.id })]);
  const url = `${SITE_URL}/${c.slug}/places/${p.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'TouristAttraction', name: p.name, description: p.summary,
    url, keywords: p.tags?.join(', ') || undefined, image: p.featured_image_url || undefined,
    geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng },
    address: p.address ? { '@type': 'PostalAddress', streetAddress: p.address, addressLocality: c.name, addressRegion: c.state } : undefined,
  };
  return (
    <>
      <Masthead community={c} active="explore" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PlaceView c={c} p={p} {...extras} url={url}>
        <Conversation target={{ place_id: p.id }} communityId={c.id} posts={comments} curator={c.curator_name} curatorTitle={c.curator_title} tags={p.tags} community={c.slug} noun="this place" share={{ url, title: `${p.name}, ${c.name}`, text: p.summary, image: p.featured_image_url }} />
      </PlaceView>
      <Footer presentedBy={c.presented_by} />
    </>
  );
}
