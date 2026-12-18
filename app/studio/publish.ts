'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { FIELDS, TABLE, pick, type Kind } from '@/lib/content';
import { parseSources, slugify } from '@/lib/text';

type Result = { ok: true; id?: string } | { ok: false; error: string };
type Sb = ReturnType<typeof createClient>;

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

// ---- form parsing --------------------------------------------------------------------------------
const str = (f: FormData, k: string) => { const v = f.get(k); return typeof v === 'string' && v.trim() ? v.trim() : null; };
const num = (f: FormData, k: string) => { const v = str(f, k); if (v == null) return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const bool = (f: FormData, k: string) => f.get(k) === 'on' || f.get(k) === 'true';
const list = (f: FormData, k: string) => Array.from(new Set(f.getAll(k).map(String).map((x) => x.trim()).filter(Boolean)));
const tagsOf = (f: FormData) => Array.from(new Set(f.getAll('tags').map((x) => String(x).toLowerCase().replace(/^#+/, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40)).filter(Boolean))).slice(0, 15);
const VISIT = new Set(['free', 'outdoors', 'family-friendly', 'accessible', 'dog-friendly', 'seasonal']);
function mediaOf(f: FormData, k: string) {
  try {
    const arr = JSON.parse(String(f.get(k) || '[]'));
    if (!Array.isArray(arr)) return [];
    return arr.filter((m) => m && typeof m.url === 'string' && /^https:\/\//.test(m.url)).slice(0, 40).map((m) => ({
      url: m.url as string,
      ...(m.caption ? { caption: String(m.caption).slice(0, 300) } : {}),
      ...(m.credit ? { credit: String(m.credit).slice(0, 120) } : {}),
      ...(m.alt ? { alt: String(m.alt).slice(0, 300) } : {}),
      ...(m.mime ? { mime: String(m.mime).slice(0, 40) } : {}),
    }));
  } catch { return []; }
}
function geoOf(f: FormData, k: string): unknown {
  const v = str(f, k); if (!v) return null;
  const g = JSON.parse(v) as { type?: string; coordinates?: unknown };
  if (!g || !['Polygon', 'MultiPolygon', 'LineString', 'MultiLineString'].includes(g.type || '')) throw new Error('That shape is not valid.');
  return g;
}

function placeData(f: FormData) {
  const lat = num(f, 'lat'), lng = num(f, 'lng');
  if ((lat == null) !== (lng == null)) throw new Error('Enter both latitude and longitude, or neither.');
  if (lat != null && (lat < -90 || lat > 90 || lng! < -180 || lng! > 180)) throw new Error('Those coordinates are out of range.');
  const alat = num(f, 'access_lat'), alng = num(f, 'access_lng');
  return {
    name: str(f, 'name'), slug: str(f, 'slug'), category_id: str(f, 'category_id'), neighborhood_id: str(f, 'neighborhood_id'),
    extra_category_ids: list(f, 'extra_category_ids'), extra_area_ids: list(f, 'extra_area_ids'),
    lat, lng, coord_source: str(f, 'coord_source') || (lat != null ? 'Placed by editor in townlore Studio' : null),
    address: str(f, 'address'), show_address: bool(f, 'show_address'),
    summary: str(f, 'summary'), why_stop: str(f, 'why_stop'), visit_details: str(f, 'visit_details'), access_note: str(f, 'access_note'),
    access_lat: alat, access_lng: alng, access_source: str(f, 'access_source'), website_url: str(f, 'website_url'),
    body: str(f, 'body'), featured_image_url: str(f, 'featured_image_url'), featured_image_alt: str(f, 'featured_image_alt'), image_credit: str(f, 'image_credit'),
    author_name: str(f, 'author_name'), sources: parseSources(str(f, 'sources') || ''), tags: tagsOf(f),
    visit_tags: list(f, 'visit_tags').filter((t) => VISIT.has(t)), gallery: mediaOf(f, 'gallery'), videos: mediaOf(f, 'videos'),
    is_pick: bool(f, 'is_pick'), pick_rank: num(f, 'pick_rank'),
  };
}
function storyData(f: FormData) {
  const format = (['local', 'picks', 'tour'] as const).find((x) => x === str(f, 'format')) || 'local';
  const ids = list(f, 'place_ids');
  const place_links = ids.map((place_id, i) => ({ place_id, position: num(f, `pos_${place_id}`) ?? i + 1, note: str(f, `note_${place_id}`) }))
    .sort((a, b) => a.position - b.position).map((x, i) => ({ ...x, position: i + 1 }));
  return {
    title: str(f, 'title'), slug: str(f, 'slug'), subtitle: str(f, 'subtitle'), summary: str(f, 'summary'), body: str(f, 'body'), format,
    featured_image_url: str(f, 'featured_image_url'), featured_image_alt: str(f, 'featured_image_alt'), image_credit: str(f, 'image_credit'),
    author_name: str(f, 'author_name'), historical_dates: str(f, 'historical_dates'), sources: parseSources(str(f, 'sources') || ''),
    seo_title: str(f, 'seo_title'), seo_description: str(f, 'seo_description'), is_featured: bool(f, 'is_featured'),
    tags: tagsOf(f), gallery: mediaOf(f, 'gallery'), videos: mediaOf(f, 'videos'),
    start_place_id: str(f, 'start_place_id'), start_note: str(f, 'start_note'), distance_text: str(f, 'distance_text'),
    duration_text: str(f, 'duration_text'), route_confirmed: bool(f, 'route_confirmed'), place_links,
  };
}
function areaData(f: FormData) {
  const geojson = geoOf(f, 'geojson');
  let extent: unknown = null;
  const e = str(f, 'extent');
  if (e) { const x = JSON.parse(e); if (Array.isArray(x) && x.length === 2) extent = x; }
  return {
    name: str(f, 'name'), slug: str(f, 'slug'), description: str(f, 'description'), color: str(f, 'color') || '#B9CBD6', geojson, extent,
    source_note: str(f, 'source_note'), boundary_note: str(f, 'boundary_note') || 'Approximate visitor area.', is_official: bool(f, 'is_official'),
    sort_order: num(f, 'sort_order') ?? 100, tags: tagsOf(f),
  };
}

async function uniqueSlug(sb: Sb, table: string, communityId: string, base: string, selfId?: string | null) {
  const root = slugify(base) || 'untitled';
  let slug = root;
  for (let i = 2; i < 60; i++) {
    const { data } = await sb.from(table).select('id').eq('community_id', communityId).eq('slug', slug).maybeSingle();
    if (!data || data.id === selfId) return slug;
    slug = `${root}-${i}`;
  }
  return `${root}-${Date.now()}`;
}

// ---- save a draft ------------------------------------------------------------------------------------
export async function saveDraft(kind: Kind, communitySlug: string, id: string | null, f: FormData): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const table = TABLE[kind];
    const data: Record<string, unknown> = kind === 'place' ? placeData(f) : kind === 'story' ? storyData(f) : areaData(f);
    const title = (data.name || data.title) as string | null;
    if (!title) return { ok: false, error: kind === 'story' ? 'Give the post a title.' : 'Give it a name.' };
    data.slug = await uniqueSlug(sb, table, c.id, (data.slug as string) || title, id);
    let rowId = id;
    if (!rowId) {
      // A new item gets a hidden row (never public until published) so it has a permanent id.
      const base: Record<string, unknown> = { community_id: c.id, slug: data.slug, created_by: kind === 'neighborhood' ? undefined : user.id };
      if (kind === 'story') Object.assign(base, { title, status: 'draft', format: data.format });
      else if (kind === 'place') Object.assign(base, { name: title, status: 'draft' });
      else Object.assign(base, { name: title, approval_status: 'planned' });
      if (base.created_by === undefined) delete base.created_by;
      const { data: row, error } = await sb.from(table).insert(base).select('id').single();
      if (error) return { ok: false, error: error.message };
      rowId = row.id;
    }
    const { error } = await sb.from('content_drafts').upsert({ entity_type: kind, entity_id: rowId, community_id: c.id, data, updated_by: user.id, updated_at: new Date().toISOString() });
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/studio/${c.slug}`, 'layout');
    return { ok: true, id: rowId! };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function discardDraft(kind: Kind, communitySlug: string, id: string): Promise<Result> {
  try {
    const { sb, c } = await ctx(communitySlug);
    const { error } = await sb.from('content_drafts').delete().eq('entity_type', kind).eq('entity_id', id).eq('community_id', c.id);
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/studio/${c.slug}`, 'layout');
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

// ---- publish / unpublish / revert ------------------------------------------------------------------
async function applyLive(sb: Sb, kind: Kind, c: { id: string }, id: string, data: Record<string, unknown>, userId: string) {
  const table = TABLE[kind];
  const { data: cur, error: e0 } = await sb.from(table).select('*').eq('id', id).eq('community_id', c.id).maybeSingle();
  if (e0 || !cur) throw new Error('That item no longer exists.');
  const fields = pick(data, FIELDS[kind]);
  const now = new Date().toISOString();
  if (kind === 'place') {
    if (fields.lat == null || fields.lng == null) throw new Error('Drop a pin on the map before publishing.');
    Object.assign(fields, { status: 'published', published_at: cur.status === 'published' && cur.published_at ? cur.published_at : now, published_by: userId });
  } else if (kind === 'story') {
    Object.assign(fields, { status: 'published', published_at: cur.status === 'published' && cur.published_at ? cur.published_at : (cur.published_at || now), published_by: userId });
  } else {
    Object.assign(fields, { approval_status: 'published', published_at: now, published_by: userId });
  }
  const { error } = await sb.from(table).update(fields).eq('id', id);
  if (error) throw new Error(error.message);
  if (kind === 'story') {
    const links = (data.place_links as { place_id: string; position: number; note: string | null }[] | undefined) || [];
    await sb.from('story_places').delete().eq('story_id', id);
    if (links.length) {
      const { error: e2 } = await sb.from('story_places').insert(links.map((l) => ({ story_id: id, place_id: l.place_id, position: l.position, note: l.note })));
      if (e2) throw new Error(e2.message);
    }
    if (fields.is_featured) await sb.from('stories').update({ is_featured: false }).eq('community_id', c.id).neq('id', id);
  }
}

async function snapshot(sb: Sb, kind: Kind, id: string) {
  const { data } = await sb.from(TABLE[kind]).select('*').eq('id', id).single();
  const snap = pick(data as Record<string, unknown>, FIELDS[kind]);
  if (kind === 'story') {
    const { data: links } = await sb.from('story_places').select('place_id,position,note').eq('story_id', id).order('position');
    snap.place_links = links || [];
  }
  return snap;
}

export async function publish(kind: Kind, communitySlug: string, id: string): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const { data: d } = await sb.from('content_drafts').select('data').eq('entity_type', kind).eq('entity_id', id).maybeSingle();
    const data = (d?.data as Record<string, unknown>) || (await snapshot(sb, kind, id));
    await applyLive(sb, kind, c, id, data, user.id);
    const snap = await snapshot(sb, kind, id);
    const { error } = await sb.from('content_revisions').insert({ entity_type: kind, entity_id: id, community_id: c.id, action: 'publish', data: snap, created_by: user.id });
    if (error) return { ok: false, error: error.message };
    await sb.from('content_drafts').delete().eq('entity_type', kind).eq('entity_id', id);
    refresh(c.slug);
    return { ok: true, id };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function unpublish(kind: Kind, communitySlug: string, id: string): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const snap = await snapshot(sb, kind, id);
    const patch = kind === 'neighborhood' ? { approval_status: 'planned' } : { status: 'draft' };
    const { error } = await sb.from(TABLE[kind]).update(patch).eq('id', id).eq('community_id', c.id);
    if (error) return { ok: false, error: error.message };
    await sb.from('content_revisions').insert({ entity_type: kind, entity_id: id, community_id: c.id, action: 'unpublish', data: snap, created_by: user.id });
    refresh(c.slug);
    return { ok: true, id };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

/** Put a previously published version back live. Any unpublished draft is kept so no work is lost. */
export async function revertTo(kind: Kind, communitySlug: string, id: string, revisionId: string): Promise<Result> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const { data: rev } = await sb.from('content_revisions').select('data,entity_id,entity_type').eq('id', revisionId).maybeSingle();
    if (!rev || rev.entity_id !== id || rev.entity_type !== kind) return { ok: false, error: 'That version was not found.' };
    await applyLive(sb, kind, c, id, rev.data as Record<string, unknown>, user.id);
    const snap = await snapshot(sb, kind, id);
    await sb.from('content_revisions').insert({ entity_type: kind, entity_id: id, community_id: c.id, action: 'revert', data: snap, created_by: user.id });
    refresh(c.slug);
    return { ok: true, id };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function deleteEntity(kind: Kind, communitySlug: string, id: string): Promise<Result> {
  try {
    const { sb, c } = await ctx(communitySlug);
    await sb.from('content_drafts').delete().eq('entity_type', kind).eq('entity_id', id);
    const { error } = await sb.from(TABLE[kind]).delete().eq('id', id).eq('community_id', c.id);
    if (error) return { ok: false, error: error.message };
    refresh(c.slug);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

// ---- simple "pin and post" composer -----------------------------------------------------------------
/** Plain text from markdown, for an automatic short introduction. */
function plainIntro(md: string | null) {
  if (!md) return null;
  const para = md.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^(#|!\[|>|-\s|\*\s)/.test(p));
  if (!para) return null;
  const t = para.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
  if (t.length <= 280) return t;
  const cut = t.slice(0, 280); return `${cut.slice(0, cut.lastIndexOf(' ')) || cut}…`;
}

/**
 * Saves from the simple composer: only the fields it shows are changed, everything else on the place
 * (set in the full editor) is kept. Then publishes it, unless the author chose to keep it as a draft.
 */
export async function quickSavePlace(communitySlug: string, id: string | null, f: FormData, publishNow: boolean): Promise<Result & { url?: string }> {
  try {
    const { sb, user, c } = await ctx(communitySlug);
    const name = str(f, 'name');
    if (!name) return { ok: false, error: 'Give the place a name.' };
    const lat = num(f, 'lat'), lng = num(f, 'lng');
    if (publishNow && (lat == null || lng == null)) return { ok: false, error: 'Find the address (or tap the map) so the place gets its pin, then publish.' };
    const body = str(f, 'body');
    let base: Record<string, unknown> = {};
    let rowId = id;
    if (rowId) {
      const { data: d } = await sb.from('content_drafts').select('data').eq('entity_type', 'place').eq('entity_id', rowId).maybeSingle();
      base = (d?.data as Record<string, unknown>) || (await snapshot(sb, 'place', rowId));
    }
    const { data: comm } = await sb.from('communities').select('curator_name').eq('id', c.id).maybeSingle();
    const { data: prof } = await sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
    const overlay: Record<string, unknown> = {
      name, lat, lng, address: str(f, 'address'),
      coord_source: lat == null ? null : (str(f, 'coord_source') || (base.lat === lat && base.lng === lng ? base.coord_source : null) || 'Placed by the author in townlore Studio'),
      neighborhood_id: str(f, 'neighborhood_id'), category_id: str(f, 'category_id'), body,
      featured_image_url: str(f, 'featured_image_url'), featured_image_alt: str(f, 'featured_image_alt'), image_credit: str(f, 'image_credit'),
      website_url: str(f, 'website_url'),
    };
    const merged: Record<string, unknown> = { show_address: true, sources: [], tags: [], visit_tags: [], gallery: [], videos: [], extra_category_ids: [], extra_area_ids: [], is_pick: false, ...base, ...overlay };
    if (!merged.summary || (base.summary && base.summary === plainIntro((base.body as string) || null))) merged.summary = plainIntro(body);
    if (!merged.author_name) merged.author_name = prof?.display_name || comm?.curator_name || null;
    merged.slug = await uniqueSlug(sb, 'places', c.id, (base.slug as string) || name, rowId);
    if (!rowId) {
      const { data: row, error } = await sb.from('places').insert({ community_id: c.id, slug: merged.slug, name, status: 'draft', created_by: user.id }).select('id').single();
      if (error) return { ok: false, error: error.message };
      rowId = row.id;
    }
    const data = pick(merged, FIELDS.place);
    const { error } = await sb.from('content_drafts').upsert({ entity_type: 'place', entity_id: rowId, community_id: c.id, data, updated_by: user.id, updated_at: new Date().toISOString() });
    if (error) return { ok: false, error: error.message };
    if (publishNow) {
      const p = await publish('place', communitySlug, rowId!);
      if (!p.ok) return { ok: false, error: `Saved as a draft, but not published: ${p.error}` };
    }
    revalidatePath(`/studio/${c.slug}`, 'layout');
    return { ok: true, id: rowId!, url: `/${c.slug}/places/${merged.slug}` };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}
