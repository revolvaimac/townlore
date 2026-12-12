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

export async function getComments(target: { place_id?: string; story_id?: string }) {
  const sb = createPublicClient();
  let q = sb.from('comments').select('id,author_name,body,created_at').eq('status', 'approved').order('created_at', { ascending: true }).limit(200);
  q = target.place_id ? q.eq('place_id', target.place_id) : q.eq('story_id', target.story_id!);
  const { data } = await q;
  return (data || []) as { id: string; author_name: string; body: string; created_at: string }[];
}
