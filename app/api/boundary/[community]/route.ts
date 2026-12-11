import { NextResponse } from 'next/server';
import { getCommunity } from '@/lib/data';

export const revalidate = 2592000; // 30 days

/** Official municipal boundary from OpenStreetMap (ODbL) via Nominatim, cached. */
export async function GET(_: Request, { params }: { params: { community: string } }) {
  const c = await getCommunity(params.community);
  if (!c) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (c.boundary_geojson) return NextResponse.json({ geometry: c.boundary_geojson, source: c.boundary_source });
  if (!c.boundary_query) return NextResponse.json({ geometry: null });
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&polygon_threshold=0.0003&limit=5&q=${encodeURIComponent(c.boundary_query)}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'townlore/1.0 (community atlas)' }, next: { revalidate: 2592000 } });
  if (!r.ok) return NextResponse.json({ geometry: null }, { status: 502 });
  const rows = (await r.json()) as { osm_type: string; category?: string; class?: string; type: string; geojson?: GeoJSON.Geometry }[];
  const hit = rows.find((x) => x.osm_type === 'relation' && (x.category || x.class) === 'boundary' && x.geojson && /Polygon/.test(x.geojson.type));
  return NextResponse.json({ geometry: hit?.geojson || null, source: 'OpenStreetMap contributors (ODbL), via Nominatim' },
    { headers: { 'Cache-Control': 'public, s-maxage=2592000, stale-while-revalidate=86400' } });
}
