import { notFound, redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import type { Category, Community, Neighborhood } from './types';
import type { EditorState } from '@/components/studio/EditorPanel';
import type { Kind } from './content';

type Sb = ReturnType<typeof createClient>;

export async function communityTags(sb: Sb, communityId: string) {
  const [{ data: a }, { data: b }] = await Promise.all([
    sb.from('places').select('tags').eq('community_id', communityId),
    sb.from('stories').select('tags').eq('community_id', communityId),
  ]);
  return Array.from(new Set([...(a || []), ...(b || [])].flatMap((r: { tags: string[] | null }) => r.tags || []))).sort();
}

export async function loadStudio(slug: string) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`/studio/login?next=/studio/${slug}`);
  const { data: c } = await sb.from('communities').select('*').eq('slug', slug).maybeSingle();
  if (!c) notFound();
  const [{ data: ok }, { data: owner }] = await Promise.all([
    sb.rpc('can_edit_community', { cid: c.id }),
    sb.rpc('can_admin_community', { cid: c.id }),
  ]);
  if (!ok) redirect('/studio');
  const [{ data: cats }, { data: nbs }] = await Promise.all([
    sb.from('categories').select('*').eq('community_id', c.id).order('sort_order'),
    sb.from('neighborhoods').select('*').eq('community_id', c.id).order('sort_order'),
  ]);
  return { sb, user, isOwner: !!owner, community: c as Community, categories: (cats || []) as Category[], neighborhoods: (nbs || []) as Neighborhood[] };
}

async function names(sb: Sb, ids: (string | null | undefined)[]) {
  const uniq = Array.from(new Set(ids.filter(Boolean))) as string[];
  if (!uniq.length) return {} as Record<string, string>;
  const { data } = await sb.from('profiles').select('id,display_name').in('id', uniq);
  return Object.fromEntries((data || []).map((p) => [p.id, p.display_name || 'An editor']));
}

/** Live row, saved draft and revision history for one item, ready for the editor. */
export async function loadEntity<T extends Record<string, unknown>>(sb: Sb, kind: Kind, communitySlug: string, id: string | null, row: T | null, liveUrl: string | null, noun: string) {
  if (!id || !row) {
    const state: EditorState = { kind, community: communitySlug, id: null, isLive: false, liveUrl: null, publishedAt: null, publishedBy: null, draftAt: null, draftBy: null, revisions: [], canPublish: true, noun };
    return { values: null as T | null, state };
  }
  const [{ data: draft }, { data: revs }] = await Promise.all([
    sb.from('content_drafts').select('data,updated_at,updated_by').eq('entity_type', kind).eq('entity_id', id).maybeSingle(),
    sb.from('content_revisions').select('id,action,created_at,created_by').eq('entity_type', kind).eq('entity_id', id).order('created_at', { ascending: false }).limit(50),
  ]);
  const who = await names(sb, [draft?.updated_by, row.published_by as string | null, ...(revs || []).map((r) => r.created_by)]);
  const isLive = kind === 'neighborhood' ? row.approval_status === 'published' : row.status === 'published';
  const state: EditorState = {
    kind, community: communitySlug, id, isLive, liveUrl, noun,
    publishedAt: (row.published_at as string) || null, publishedBy: row.published_by ? who[row.published_by as string] || null : null,
    draftAt: draft?.updated_at || null, draftBy: draft?.updated_by ? who[draft.updated_by] || null : null,
    revisions: (revs || []).map((r) => ({ id: r.id, action: r.action, at: r.created_at, by: r.created_by ? who[r.created_by] || null : null })),
    canPublish: true,
  };
  const values = (draft?.data ? { ...row, ...(draft.data as object) } : row) as T;
  return { values, state };
}

/** Ids of items that have unpublished changes, for list badges. */
export async function draftIds(sb: Sb, communityId: string) {
  const { data } = await sb.from('content_drafts').select('entity_type,entity_id,data').eq('community_id', communityId);
  return new Map((data || []).map((d) => [d.entity_id as string, d.data as Record<string, unknown>]));
}
