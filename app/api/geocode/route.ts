import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Studio-only address lookup, bounded to the community's map extent. */
export async function GET(req: Request) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });
  const u = new URL(req.url);
  const q = u.searchParams.get('q')?.trim();
  const slug = u.searchParams.get('community');
  if (!q || !slug) return NextResponse.json({ results: [] });
  const { data: c } = await sb.from('communities').select('name,state,max_bounds').eq('slug', slug).maybeSingle();
  if (!c) return NextResponse.json({ results: [] });
  const params = new URLSearchParams({ format: 'jsonv2', limit: '6', q: /,/.test(q) ? q : `${q}, ${c.name}, ${c.state || ''}` });
  if (c.max_bounds) { const [[w, s], [e, n]] = c.max_bounds as number[][]; params.set('viewbox', `${w},${n},${e},${s}`); params.set('bounded', '1'); }
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { 'User-Agent': 'townlore/1.0 (community atlas studio)' }, cache: 'no-store' });
  if (!r.ok) return NextResponse.json({ results: [] }, { status: 502 });
  const rows = (await r.json()) as { display_name: string; lat: string; lon: string }[];
  return NextResponse.json({ results: rows.map((x) => ({ label: x.display_name, lat: Number(x.lat), lng: Number(x.lon) })) });
}
