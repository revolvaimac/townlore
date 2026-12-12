import type { MetadataRoute } from 'next';
import { createPublicClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sb = createPublicClient();
  const { data: cs } = await sb.from('communities').select('id,slug,updated_at').eq('is_published', true);
  const out: MetadataRoute.Sitemap = [{ url: SITE_URL, changeFrequency: 'weekly' }, { url: `${SITE_URL}/county`, changeFrequency: 'monthly' }];
  for (const c of cs || []) {
    out.push({ url: `${SITE_URL}/${c.slug}`, lastModified: c.updated_at }, { url: `${SITE_URL}/${c.slug}/stories` }, { url: `${SITE_URL}/${c.slug}/areas` });
    const [{ data: ps }, { data: ss }, { data: ns }] = await Promise.all([
      sb.from('places').select('slug,updated_at').eq('community_id', c.id).not('lat', 'is', null),
      sb.from('stories').select('slug,updated_at').eq('community_id', c.id),
      sb.from('neighborhoods').select('slug,updated_at').eq('community_id', c.id),
    ]);
    (ps || []).forEach((p) => out.push({ url: `${SITE_URL}/${c.slug}/places/${p.slug}`, lastModified: p.updated_at }));
    (ns || []).forEach((n) => out.push({ url: `${SITE_URL}/${c.slug}/areas/${n.slug}`, lastModified: n.updated_at }));
    (ss || []).forEach((s) => out.push({ url: `${SITE_URL}/${c.slug}/stories/${s.slug}`, lastModified: s.updated_at }));
  }
  return out;
}
