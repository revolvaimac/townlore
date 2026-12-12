import Link from 'next/link';
import { Footer, Masthead } from '@/components/Masthead';
import { CountyExplorer, type ExplorerTown } from '@/components/region/CountyExplorer';
import { getRegion } from '@/lib/data';
import { createPublicClient } from '@/lib/supabase/server';
import { REGION, REGION_TOWNS } from '@/lib/region';

export const revalidate = 60;

export default async function Home() {
  const region = await getRegion();
  const sb = createPublicClient();
  const towns: ExplorerTown[] = await Promise.all(region.map(async (t) => {
    const { count } = await sb.from('stories').select('id', { count: 'exact', head: true }).eq('community_id', t.id).eq('status', 'published');
    return {
      slug: t.slug, name: t.name, tagline: t.tagline, lat: t.center_lat, lng: t.center_lng, zoom: t.default_zoom,
      cover: t.cover_image_url || t.places.find((p) => p.featured_image_url)?.featured_image_url || null,
      steward: t.curator_name ? { name: t.curator_name, title: t.curator_title || 'Town steward and guide', photo: t.curator_photo_url } : null,
      storyCount: count || 0,
      places: t.places.map((p) => ({ id: p.id, name: p.name, slug: p.slug, lat: p.lat, lng: p.lng, summary: p.summary, image: p.featured_image_url, alt: p.featured_image_alt, cat: p.cat })),
    };
  }));
  return (
    <>
      <Masthead />
      <main>
        <CountyExplorer towns={towns} />
        <section className="mx-auto max-w-5xl px-4 py-14">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-harbor">A living atlas of local stories</p>
          <h2 className="mt-3 max-w-3xl font-serif text-4xl leading-[1.1] text-ink">Every place has a story.</h2>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            Discover a place through the eyes of someone who loves it. townlore pairs the charm of a printed visitor map with local storytelling,
            neighborhood discovery and self-guided exploring, curated by people who know their towns best.
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {towns.map((t) => (
              <li key={t.slug}>
                <Link href={`/${t.slug}`} className="group block rounded-2xl border border-line bg-paper p-6 transition hover:border-harbor" data-testid="town-card">
                  <p className="text-xs uppercase tracking-[0.16em] text-muted">{REGION.name}, MA</p>
                  <p className="mt-1 font-serif text-3xl text-ink group-hover:text-harbor">{t.name}</p>
                  {t.tagline && <p className="mt-2 font-serif italic text-muted">{t.tagline}</p>}
                  <p className="mt-4 text-sm text-harbor">Explore the map →</p>
                </Link>
              </li>
            ))}
            <li className="rounded-2xl border border-dashed border-line p-6 text-muted">
              <p className="font-serif text-2xl">{REGION_TOWNS.length - towns.length} more {REGION.name} towns coming soon</p>
              <p className="mt-2 text-sm">Each townlore edition is curated by a local guide.</p>
            </li>
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
