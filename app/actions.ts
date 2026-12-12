'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { Target } from '@/lib/data';

type Result = { ok: true; live: boolean } | { ok: false; error: string };

const cleanTarget = (t: Target) => {
  const out: Target = {};
  if (t.place_id) out.place_id = t.place_id;
  else if (t.story_id) out.story_id = t.story_id;
  else if (t.neighborhood_id) out.neighborhood_id = t.neighborhood_id;
  else if (t.community_id) out.community_id = t.community_id;
  return out;
};

async function editorOf(communityId: string) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { sb, user: null, editor: false, name: null as string | null };
  const [{ data: ok }, { data: prof }, { data: c }] = await Promise.all([
    sb.rpc('can_edit_community', { cid: communityId }),
    sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
    sb.from('communities').select('curator_name,curator_title').eq('id', communityId).maybeSingle(),
  ]);
  const name = prof?.display_name || (c?.curator_name && ok ? c.curator_name : null) || user.email?.split('@')[0] || 'Author';
  return { sb, user, editor: !!ok, name, title: c?.curator_title || null };
}

/** Tells the page whether the viewer is a signed-in author for this town, so it can offer author tools. */
export async function whoAmI(communityId: string) {
  try {
    const r = await editorOf(communityId);
    return r.editor ? { author: true as const, name: r.name as string } : { author: false as const };
  } catch { return { author: false as const }; }
}

/**
 * Comment, question or rating. Visitors' posts are always stored as pending (the database enforces it)
 * and appear only after an author approves them in Studio. Authors' posts go live at once under their name.
 */
export async function postComment(target: Target, communityId: string, f: FormData): Promise<Result> {
  const t = cleanTarget(target);
  const { sb, editor, name } = await editorOf(communityId);
  if (!editor) {
    // Bots fill every field; people never see this one.
    if (String(f.get('website') || '').trim()) return { ok: true, live: false };
    const started = Number(f.get('t') || 0);
    if (started && Date.now() - started < 2500) return { ok: false, error: 'That was quick. Please try again in a moment.' };
  }
  const kind = f.get('kind') === 'question' ? 'question' : 'comment';
  const author_name = editor ? (name as string) : String(f.get('author_name') || '').trim().slice(0, 60);
  const body = String(f.get('body') || '').trim().slice(0, 2000) || null;
  const r = Number(f.get('rating') || 0);
  const rating = kind === 'comment' && r >= 1 && r <= 5 ? Math.round(r) : null;
  if (!author_name) return { ok: false, error: 'Add your name.' };
  if (kind === 'question' && (!body || body.length < 2)) return { ok: false, error: 'Write your question first.' };
  if (kind === 'comment' && !rating && (!body || body.length < 2)) return { ok: false, error: 'Choose a star rating or write a comment.' };
  if (body && body.length < 2) return { ok: false, error: 'Write a little more.' };
  if (body && (body.match(/https?:\/\//g) || []).length > 2) return { ok: false, error: 'Please include no more than two links.' };
  const row = {
    author_name, body, rating, kind, status: 'pending', community_id: communityId,
    place_id: t.place_id || null, story_id: t.story_id || null, neighborhood_id: t.neighborhood_id || null,
  };
  const { error } = await sb.from('comments').insert(row);
  if (error) return { ok: false, error: error.code === '54000' || error.code === '42501' ? error.message : 'Your post could not be saved. Please try again.' };
  if (editor) revalidatePath('/', 'layout');
  return { ok: true, live: editor };
}

/** Authors can answer a question or reply to a comment from the public page; the answer shows at once. */
export async function replyPublic(communityId: string, id: string, reply: string): Promise<Result> {
  const { sb, editor, name } = await editorOf(communityId);
  if (!editor) return { ok: false, error: 'Only authors can answer.' };
  const text = reply.trim().slice(0, 2000);
  const { error } = await sb.from('comments').update({ reply: text || null, reply_name: text ? name : null }).eq('id', id).eq('community_id', communityId);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true, live: true };
}

const tagOf = (x: string) => x.toLowerCase().replace(/^#+/, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);

/** Authors tag a place, story or area straight from its public page. */
export async function setTags(target: Target, communityId: string, tags: string[]): Promise<Result> {
  const t = cleanTarget(target);
  const { sb, editor } = await editorOf(communityId);
  if (!editor) return { ok: false, error: 'Only authors can tag.' };
  const clean = Array.from(new Set(tags.map(tagOf).filter(Boolean))).slice(0, 15);
  const [table, id] = t.place_id ? ['places', t.place_id] : t.story_id ? ['stories', t.story_id] : t.neighborhood_id ? ['neighborhoods', t.neighborhood_id] : [null, null];
  if (!table) return { ok: false, error: 'Nothing to tag.' };
  const { error } = await sb.from(table).update({ tags: clean }).eq('id', id).eq('community_id', communityId);
  if (error) return { ok: false, error: error.message };
  // Keep any saved Studio draft in step so a later publish does not undo the tags.
  await sb.from('content_drafts').select('data').eq('entity_id', id).maybeSingle().then(async ({ data }) => {
    if (data?.data) await sb.from('content_drafts').update({ data: { ...(data.data as object), tags: clean } }).eq('entity_id', id);
  });
  revalidatePath('/', 'layout');
  return { ok: true, live: true };
}
