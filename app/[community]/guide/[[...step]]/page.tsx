import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NARRATOR, chapterText, introText, narrationHash } from '@/lib/narration';
import { Guided, type Chapter } from '@/components/guide/Guided';
import { getAtlas, getCommunity } from '@/lib/data';
import { meters } from '@/lib/views';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: { community: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community);
  if (!c) return {};
  return { title: `Guided tour of ${c.name}`, description: c.tagline || undefined, alternates: { canonical: `/${c.slug}/guide` } };
}

/** Orders stops as a walk: start nearest the town center, then always the nearest unvisited stop. */
function walkOrder<T extends { lat: number; lng: number }>(items: T[], start: { lat: number; lng: number }) {
  const left = [...items]; const out: T[] = [];
  let cur = start;
  while (left.length) {
    let bi = 0; let bd = Infinity;
    left.forEach((p, i) => { const d = meters(cur, p); if (d < bd) { bd = d; bi = i; } });
    cur = left[bi]; out.push(left.splice(bi, 1)[0]);
  }
  return out;
}

export default async function Guide({ params }: { params: { community: string; step?: string[] } }) {
  const atlas = await getAtlas(params.community);
  if (!atlas || !atlas.community.is_published) notFound();
  const { community: c, places, categories } = atlas;
  const cat = Object.fromEntries(categories.map((x) => [x.id, x.name]));
  const pub = places.filter((p) => p.status === 'published' && p.lat != null).map((p) => ({ ...p, lat: p.lat!, lng: p.lng! }));
  if (!pub.length) notFound();
  const ordered = walkOrder(pub, { lat: c.center_lat, lng: c.center_lng });
  const hasVoice = !!process.env.ELEVENLABS_API_KEY;
  const audioFor = async (key: string, text: string) => (hasVoice && text ? `/narration/${c.slug}/${key}/${await narrationHash(text)}.mp3` : null);
  const chapters: Chapter[] = await Promise.all(ordered.map(async (p) => ({
    slug: p.slug, name: p.name, eyebrow: p.category_id ? cat[p.category_id] || null : null, lat: p.lat, lng: p.lng,
    image: p.featured_image_url, imageAlt: p.featured_image_alt, credit: p.image_credit,
    text: p.why_stop ? `${p.why_stop} ${p.summary || ''}`.trim() : p.summary || '', href: `/${c.slug}/places/${p.slug}`, website: p.website_url,
    audio: await audioFor(p.slug, chapterText(p)), narration: chapterText(p),
  })));
  const cover = c.cover_image_url ? { image: c.cover_image_url, imageAlt: `${c.name}`, credit: c.cover_image_credit } : { image: chapters[0].image, imageAlt: chapters[0].imageAlt || chapters[0].name, credit: ordered[0].image_credit };
  const step = Number(params.step?.[0] || 0) || 0;
  return (
    <Guided
      base={`/${c.slug}/guide`} exitHref={`/${c.slug}`} initialStep={step} chapters={chapters}
      intro={{ eyebrow: `${c.name}, ${c.state || 'Massachusetts'}`, title: c.name, subtitle: c.tagline, text: c.intro, ...cover,
        audio: await audioFor('intro', introText(c)), narration: introText(c), narrator: hasVoice ? NARRATOR.name : null,
        guide: c.curator_name ? { name: c.curator_name, title: c.curator_title || 'Town steward and guide', photo: c.curator_photo_url, href: `/${c.slug}/steward` } : null }}
    />
  );
}
