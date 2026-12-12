import { createPublicClient } from './supabase/server';
import type { Category, Community, Neighborhood, Place, Story } from './types';

const PLACE_COLS = 'id,community_id,slug,name,category_id,neighborhood_id,lat,lng,coord_source,address,show_address,summary,body,featured_image_url,image_credit,author_name,sources,status,published_at,updated_at,tags,gallery,videos,featured_image_alt,why_stop,visit_details,access_note,access_lat,access_lng,access_source,website_url,extra_category_ids,extra_area_ids,visit_tags,is_pick,pick_rank';
const STORY_COLS = 'id,community_id,slug,title,subtitle,summary,body,featured_image_url,image_credit,author_name,historical_dates,sources,seo_title,seo_description,status,published_at,is_featured,updated_at,tags,gallery,videos,format,featured_image_alt,start_place_id,start_note,distance_text,duration_text,route_confirmed,story_places(place_id,position,note)';

export async function getCommunities() {
  const sb = createPublicClient();
  const { data } = await sb.from('communities').select('*').eq('is_published', true).order('name');
  return (data || []) as Community[];
}

export type RegionPlace = { id: string; name: string; slug: string; lat: number; lng: number; summary: string | null; featured_image_url: string | null; featured_image_alt: string | null; cat: string | null };
export type RegionTown = Community & { places: RegionPlace[] };
/** Towns shown on the county map: published communities that have at least one published place. */
export async function getRegion() {
  const sb = createPublicClient();
  const towns = await getCommunities();
  const out: RegionTown[] = [];
  for (const t of towns) {
    if (t.is_test) continue;
    const { data } = await sb.from('places').select('id,name,slug,lat,lng,summary,featured_image_url,featured_image_alt,categories(name)')
      .eq('community_id', t.id).eq('status', 'published').not('lat', 'is', null).order('name');
    const places = ((data || []) as unknown as (Omit<RegionPlace, 'cat'> & { categories: { name: string } | null })[])
      .map(({ categories, ...p }) => ({ ...p, cat: categories?.name || null }));
    if (places.length) out.push({ ...t, places });
  }
  return out;
}

export async function getCommunity(slug: string) {
  const sb = createPublicClient();
  const { data } = await sb.from('communities').select('*').eq('slug', slug).maybeSingle();
  return data as Community | null;
}

export async function getAtlas(slug: string) {
  const community = await getCommunity(slug);
  if (!community) return null;
  const sb = createPublicClient();
  const [cats, nbs, places, stories] = await Promise.all([
    sb.from('categories').select('*').eq('community_id', community.id).order('sort_order'),
    sb.from('neighborhoods').select('*').eq('community_id', community.id).order('sort_order'),
    sb.from('places').select(PLACE_COLS).eq('community_id', community.id).not('lat', 'is', null).order('name'),
    sb.from('stories').select(STORY_COLS).eq('community_id', community.id).order('published_at', { ascending: false }),
  ]);
  return {
    community,
    categories: (cats.data || []) as Category[],
    neighborhoods: (nbs.data || []) as Neighborhood[],
    places: (places.data || []) as Place[],
    stories: (stories.data || []) as unknown as Story[],
  };
}

export async function getPlace(communityId: string, slug: string) {
  const sb = createPublicClient();
  const { data } = await sb.from('places').select(PLACE_COLS).eq('community_id', communityId).eq('slug', slug).eq('status', 'published').maybeSingle();
  return data as Place | null;
}

export async function getStory(communityId: string, slug: string) {
  const sb = createPublicClient();
  const { data } = await sb.from('stories').select(STORY_COLS).eq('community_id', communityId).eq('slug', slug).maybeSingle();
  return data as unknown as Story | null;
}

export type Target = { place_id?: string; story_id?: string; neighborhood_id?: string; community_id?: string };
export type Post = {
  id: string; kind: 'comment' | 'question'; author_name: string; body: string | null; rating: number | null; is_author: boolean;
  reply: string | null; reply_name: string | null; replied_at: string | null; created_at: string;
};
const POST_COLS = 'id,kind,author_name,body,rating,is_author,reply,reply_name,replied_at,created_at';

/** Approved posts on one target. Pending and rejected posts are never readable by visitors (RLS). */
export async function getConversation(t: Target) {
  const sb = createPublicClient();
  let q = sb.from('comments').select(POST_COLS).eq('status', 'approved').order('created_at', { ascending: true }).limit(300);
  if (t.place_id) q = q.eq('place_id', t.place_id);
  else if (t.story_id) q = q.eq('story_id', t.story_id);
  else if (t.neighborhood_id) q = q.eq('neighborhood_id', t.neighborhood_id);
  else q = q.eq('community_id', t.community_id!).is('place_id', null).is('story_id', null).is('neighborhood_id', null);
  const { data } = await q;
  return (data || []) as Post[];
}

/** Average visitor rating per target id, for lists. */
export async function getRatings(communityId: string) {
  const sb = createPublicClient();
  const { data } = await sb.from('comments').select('place_id,neighborhood_id,rating').eq('community_id', communityId)
    .eq('status', 'approved').eq('is_author', false).not('rating', 'is', null).limit(5000);
  const acc: Record<string, { sum: number; n: number }> = {};
  for (const r of (data || []) as { place_id: string | null; neighborhood_id: string | null; rating: number }[]) {
    const k = r.place_id || r.neighborhood_id; if (!k) continue;
    (acc[k] ||= { sum: 0, n: 0 }); acc[k].sum += r.rating; acc[k].n += 1;
  }
  return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, { avg: v.sum / v.n, n: v.n }]));
}

export async function getAreas(communityId: string) {
  const sb = createPublicClient();
  const { data } = await sb.from('neighborhoods').select('*').eq('community_id', communityId).eq('approval_status', 'published').order('sort_order');
  return (data || []) as (Neighborhood & { tags: string[] })[];
}

export async function getAreaPlaces(communityId: string, areaId: string) {
  const sb = createPublicClient();
  const { data } = await sb.from('places').select('id,slug,name,summary,featured_image_url,featured_image_alt,neighborhood_id,extra_area_ids')
    .eq('community_id', communityId).eq('status', 'published').not('lat', 'is', null)
    .or(`neighborhood_id.eq.${areaId},extra_area_ids.cs.{${areaId}}`).order('name');
  return (data || []) as { id: string; slug: string; name: string; summary: string | null; featured_image_url: string | null; featured_image_alt: string | null }[];
}
