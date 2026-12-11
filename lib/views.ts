import type { Category, Community, Neighborhood, Place, Story } from './types';
import type { createPublicClient } from './supabase/server';

type Sb = ReturnType<typeof createPublicClient>;
export type StoryLink = { slug: string; title: string; summary: string | null; format: Story['format'] };
export type Nearby = { slug: string; name: string; meters: number };

export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function distLabel(m: number) {
  const mi = m / 1609.34;
  return mi < 0.2 ? `${Math.round(m * 3.281 / 50) * 50} ft` : `${mi.toFixed(1)} mi`;
}

/** Everything a place page shows besides the place itself. Only published items are linked, as a visitor would see. */
export async function placeExtras(sb: Sb, c: Community, p: Place) {
  const [{ data: cat }, { data: nb }, { data: links }, { data: others }] = await Promise.all([
    p.category_id ? sb.from('categories').select('*').eq('id', p.category_id).maybeSingle() : Promise.resolve({ data: null }),
    p.neighborhood_id ? sb.from('neighborhoods').select('*').eq('id', p.neighborhood_id).maybeSingle() : Promise.resolve({ data: null }),
    sb.from('story_places').select('stories(slug,title,summary,status,format,published_at)').eq('place_id', p.id),
    sb.from('places').select('slug,name,lat,lng,status').eq('community_id', c.id).eq('status', 'published').not('lat', 'is', null).neq('id', p.id),
  ]);
  const stories = ((links || []) as unknown as { stories: (StoryLink & { status: string }) | null }[])
    .map((l) => l.stories).filter((s): s is StoryLink & { status: string } => !!s && s.status === 'published');
  const nearby: Nearby[] = p.lat == null ? [] : (others || [])
    .map((o) => ({ slug: o.slug as string, name: o.name as string, meters: meters({ lat: p.lat!, lng: p.lng! }, { lat: o.lat as number, lng: o.lng as number }) }))
    .sort((a, b) => a.meters - b.meters).slice(0, 3);
  const area = nb && (nb as Neighborhood).approval_status === 'published' ? (nb as Neighborhood) : null;
  return { cat: cat as Category | null, area, stories, nearby };
}

export type Stop = { slug: string; name: string; lat: number | null; lng: number | null; note: string | null; position: number; status: string };

export async function storyExtras(sb: Sb, s: Story) {
  const links = [...(s.story_places || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const ids = links.map((l) => l.place_id);
  const { data } = ids.length ? await sb.from('places').select('id,slug,name,lat,lng,status').in('id', ids) : { data: [] };
  const byId = new Map((data || []).map((p) => [p.id as string, p]));
  const stops: Stop[] = links.map((l, i) => {
    const p = byId.get(l.place_id);
    return p ? { slug: p.slug, name: p.name, lat: p.lat, lng: p.lng, note: l.note || null, position: i + 1, status: p.status } : null;
  }).filter((x): x is Stop => !!x && x.status === 'published');
  let start: Stop | null = null;
  if (s.start_place_id) {
    const { data: sp } = await sb.from('places').select('slug,name,lat,lng,status').eq('id', s.start_place_id).maybeSingle();
    if (sp && sp.status === 'published') start = { ...(sp as Omit<Stop, 'note' | 'position'>), note: null, position: 0 };
  }
  return { stops, start: start || stops[0] || null };
}
