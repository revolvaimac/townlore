import { notFound, redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import type { Category, Community, Neighborhood } from './types';

export async function communityTags(sb: ReturnType<typeof createClient>, communityId: string) {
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
  const { data: ok } = await sb.rpc('can_edit_community', { cid: c.id });
  if (!ok) redirect('/studio');
  const [{ data: cats }, { data: nbs }] = await Promise.all([
    sb.from('categories').select('*').eq('community_id', c.id).order('sort_order'),
    sb.from('neighborhoods').select('*').eq('community_id', c.id).order('sort_order'),
  ]);
  return { sb, user, community: c as Community, categories: (cats || []) as Category[], neighborhoods: (nbs || []) as Neighborhood[] };
}
