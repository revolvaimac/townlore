'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { parseSources, slugify } from '@/lib/text';

type Result = { ok: true; id?: string } | { ok: false; error: string };

async function ctx(communitySlug: string) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('Please sign in again.');
  const { data: c } = await sb.from('communities').select('id,slug').eq('slug', communitySlug).maybeSingle();
  if (!c) throw new Error('Community not found.');
  const { data: ok } = await sb.rpc('can_edit_community', { cid: c.id });
  if (!ok) throw new Error('You do not have access to this community.');
  return { sb, user, c };
}

function refresh(slug: string) {
  // Purge every cached page (public place, story, map, guide) so publish and unpublish show at once.
  revalidatePath('/', 'layout');
  revalidatePath(`/${slug}`, 'layout');
  revalidatePath(`/studio/${slug}`, 'layout');
}

const s = (f: FormData, k: string) => { const v = f.get(k); return typeof v === 'string' && v.trim() ? v.trim() : null; };
const tagsOf = (f: FormData) => Array.from(new Set(f.getAll('tags').map((x) => String(x).toLowerCase().replace(/^#+/, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40)).filter(Boolean))).slice(0, 15);
function mediaOf(f: FormData, k: string) {
  try {
    const arr = JSON.parse(String(f.get(k) || '[]'));
    if (!Array.isArray(arr)) return [];
    return arr.filter((m) => m && typeof m.url === 'string' && /^https:\/\//.test(m.url)).slice(0, 40).map((m) => ({
      url: m.url as string,
      ...(m.caption ? { caption: String(m.caption).slice(0, 300) } : {}),
      ...(m.credit ? { credit: String(m.credit).slice(0, 120) } : {}),
      ...(m.mime ? { mime: String(m.mime).slice(0, 40) } : {}),
    }));
  } catch { return []; }
}
const n = (f: FormData, k: string) => { const v = s(f, k); return v == null ? null : Number(v); };

function statusFields(f: FormData) {
  const status = (s(f, 'status') || 'draft') as 'draft' | 'scheduled' | 'published' | 'archived';
  const when = s(f, 'published_at');
  let published_at: string | null = when ? new Date(when).toISOString() : null;
  if (status === 'published' && !published_at) published_at = new Date().toISOString();
  if (status === 'scheduled' && !published_at) throw new Error('Pick a date and time for the scheduled publish.');
  return { status, published_at };
}

async function uniqueSlug(sb: ReturnType<typeof createClient>, table: 'places' | 'stories', communityId: string, base: string, selfId?: string | null) {
  let slug = slugify(base) || 'untitled';
  for (let i = 2; i < 50; i++) {
    const { data } = await sb.from(table).select('id').eq('community_id', communityId).eq('slug', slug).maybeSingle();
    if (!data || data.id === selfId) return slug;
    slug = `${slugify(base)}-${i}`;
  }
  return `${slugify(base)}-${Date.now()}`;
}

export async function savePlace(communitySlug: string, id: string | null, f: FormData): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const name = s(f, 'name'); if (!name) return { ok: false, error: 'Give the place a name.' };
    const { status, published_at } = statusFields(f);
    const lat = n(f, 'lat'), lng = n(f, 'lng');
    if ((status === 'published' || status === 'scheduled') && (lat == null || lng == null)) return { ok: false, error: 'Drop a pin on the map before publishing.' };
    const row = {
      community_id: c.id, name,
      slug: await uniqueSlug(sb, 'places', c.id, s(f, 'slug') || name, id),
      category_id: s(f, 'category_id'), neighborhood_id: s(f, 'neighborhood_id'),
      lat, lng, coord_source: s(f, 'coord_source') || (lat != null ? 'Placed by curator in townlore Studio' : null),
      address: s(f, 'address'), show_address: f.get('show_address') === 'on',
      summary: s(f, 'summary'), body: s(f, 'body'),
      featured_image_url: s(f, 'featured_image_url'), image_credit: s(f, 'image_credit'),
      author_name: s(f, 'author_name'), sources: parseSources(s(f, 'sources') || ''), status, published_at,
      tags: tagsOf(f), gallery: mediaOf(f, 'gallery'), videos: mediaOf(f, 'videos'),
    };
    const q = id ? sb.from('places').update(row).eq('id', id).select('id').single()
      : sb.from('places').insert({ ...row, created_by: user.id }).select('id').single();
    const { data, error } = await q;
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true, id: data.id };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function saveStory(communitySlug: string, id: string | null, f: FormData): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const title = s(f, 'title'); if (!title) return { ok: false, error: 'Give the story a title.' };
    const { status, published_at } = statusFields(f);
    const row = {
      community_id: c.id, title,
      slug: await uniqueSlug(sb, 'stories', c.id, s(f, 'slug') || title, id),
      subtitle: s(f, 'subtitle'), summary: s(f, 'summary'), body: s(f, 'body'),
      featured_image_url: s(f, 'featured_image_url'), image_credit: s(f, 'image_credit'),
      author_name: s(f, 'author_name'), historical_dates: s(f, 'historical_dates'),
      sources: parseSources(s(f, 'sources') || ''), seo_title: s(f, 'seo_title'), seo_description: s(f, 'seo_description'),
      is_featured: f.get('is_featured') === 'on', status, published_at,
      tags: tagsOf(f), gallery: mediaOf(f, 'gallery'), videos: mediaOf(f, 'videos'),
    };
    const q = id ? sb.from('stories').update(row).eq('id', id).select('id').single()
      : sb.from('stories').insert({ ...row, created_by: user.id }).select('id').single();
    const { data, error } = await q;
    if (error) return { ok: false, error: error.message };
    const placeIds = f.getAll('place_ids').map(String).filter(Boolean);
    await sb.from('story_places').delete().eq('story_id', data.id);
    if (placeIds.length) {
      const { error: e2 } = await sb.from('story_places').insert(placeIds.map((pid) => ({ story_id: data.id, place_id: pid })));
      if (e2) return { ok: false, error: e2.message };
    }
    if (row.is_featured) await sb.from('stories').update({ is_featured: false }).eq('community_id', c.id).neq('id', data.id);
    refresh(c.slug);
    return { ok: true, id: data.id };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function deleteItem(communitySlug: string, table: 'places' | 'stories' | 'notes' | 'categories' | 'neighborhoods' | 'comments', id: string): Promise<Result> {
  try {
    const { sb, c } = await ctx(communitySlug);
    const { error } = await sb.from(table).delete().eq('id', id).eq('community_id', c.id);
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function saveCategory(communitySlug: string, id: string | null, f: FormData): Promise<Result> {
  try {
    const { sb, c } = await ctx(communitySlug);
    const name = s(f, 'name'); if (!name) return { ok: false, error: 'Name the category.' };
    const row = { community_id: c.id, name, slug: slugify(name), icon: s(f, 'icon') || 'pin', color: s(f, 'color') || '#2F5D7C', description: s(f, 'description'), sort_order: n(f, 'sort_order') ?? 200 };
    const { data, error } = id ? await sb.from('categories').update(row).eq('id', id).select('id').single() : await sb.from('categories').insert(row).select('id').single();
    if (error) return { ok: false, error: error.code === '23505' ? 'A category with that name already exists.' : error.message };
    refresh(c.slug);
    return { ok: true, id: data.id };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function saveNeighborhood(communitySlug: string, id: string | null, f: FormData): Promise<Result> {
  try {
    const { sb, c } = await ctx(communitySlug);
    const name = s(f, 'name'); if (!name) return { ok: false, error: 'Name the neighborhood.' };
    const geo = s(f, 'geojson');
    let geojson: unknown = null;
    if (geo) {
      geojson = JSON.parse(geo);
      const g = geojson as { type?: string; coordinates?: number[][][] };
      if (g.type !== 'Polygon' || !g.coordinates?.[0] || g.coordinates[0].length < 4) return { ok: false, error: 'Draw at least three points for the area.' };
    }
    const row = { community_id: c.id, name, slug: slugify(name), description: s(f, 'description'), color: s(f, 'color') || '#B9CBD6', geojson,
      is_official: f.get('is_official') === 'on', boundary_note: s(f, 'boundary_note') || 'Approximate community area drawn by the curator.' };
    const { data, error } = id ? await sb.from('neighborhoods').update(row).eq('id', id).select('id').single() : await sb.from('neighborhoods').insert(row).select('id').single();
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true, id: data.id };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function addNote(communitySlug: string, f: FormData): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const body = s(f, 'body'); if (!body) return { ok: false, error: 'Write the note first.' };
    const { error } = await sb.from('notes').insert({ community_id: c.id, body, place_id: s(f, 'place_id'), created_by: user.id });
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function saveSettings(communitySlug: string, f: FormData): Promise<Result> {
  try {
    const { sb, c } = await ctx(communitySlug);
    const { error } = await sb.from('communities').update({
      tagline: s(f, 'tagline'), intro: s(f, 'intro'), curator_name: s(f, 'curator_name'), curator_bio: s(f, 'curator_bio'),
      curator_photo_url: s(f, 'curator_photo_url'), presented_by: s(f, 'presented_by'),
      cover_image_url: s(f, 'cover_image_url'), cover_image_credit: s(f, 'cover_image_credit'),
      curator_title: s(f, 'curator_title') || 'Town steward and guide', curator_url: s(f, 'curator_url'),
      curator_photo_credit: s(f, 'curator_photo_credit'), curator_bio_approved: f.get('curator_bio_approved') === 'on',
      curator_photos: (() => { try { return JSON.parse(String(f.get('gallery') || '[]')); } catch { return []; } })(),
    }).eq('id', c.id);
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function signOut() {
  await createClient().auth.signOut();
  redirect('/studio/login');
}

export async function moderateComment(communitySlug: string, id: string, status: 'approved' | 'rejected' | 'pending'): Promise<Result> {
  try {
    const { sb, c } = await ctx(communitySlug);
    const { error } = await sb.from('comments').update({ status }).eq('id', id).eq('community_id', c.id);
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

/** Public answer or reply from an author; shows under the visitor's post once it is approved. */
export async function replyComment(communitySlug: string, id: string, reply: string, approve: boolean): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const text = reply.trim().slice(0, 2000);
    const [{ data: prof }, { data: com }] = await Promise.all([
      sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
      sb.from('communities').select('curator_name').eq('id', c.id).maybeSingle(),
    ]);
    const name = prof?.display_name || com?.curator_name || user.email?.split('@')[0] || 'Author';
    const patch: Record<string, unknown> = { reply: text || null, reply_name: text ? name : null };
    if (approve) patch.status = 'approved';
    const { error } = await sb.from('comments').update(patch).eq('id', id).eq('community_id', c.id);
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}
