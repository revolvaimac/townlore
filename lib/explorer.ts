import type { ExplorerTown } from '@/components/region/CountyExplorer';
import { getRegion } from '@/lib/data';
import { createPublicClient } from '@/lib/supabase/server';

/** Published towns with their places, for the home watercolor map and the accurate county map. */
export async function getExplorerTowns(): Promise<ExplorerTown[]> {
  const region = await getRegion();
  const sb = createPublicClient();
  return Promise.all(region.map(async (t) => {
    const { count } = await sb.from('stories').select('id', { count: 'exact', head: true }).eq('community_id', t.id).eq('status', 'published');
    return {
      slug: t.slug, name: t.name, tagline: t.tagline, lat: t.center_lat, lng: t.center_lng, zoom: t.default_zoom,
      cover: t.cover_image_url || t.places.find((p) => p.featured_image_url)?.featured_image_url || null,
      steward: t.curator_name ? { name: t.curator_name, title: t.curator_title || 'Town steward and guide', photo: t.curator_photo_url } : null,
      storyCount: count || 0,
      places: t.places.map((p) => ({ id: p.id, name: p.name, slug: p.slug, lat: p.lat, lng: p.lng, summary: p.summary, image: p.featured_image_url, alt: p.featured_image_alt, cat: p.cat })),
    };
  }));
}
