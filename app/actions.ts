'use server';

import { createPublicClient } from '@/lib/supabase/server';

type Result = { ok: true } | { ok: false; error: string };

/** Public comment: always stored as pending; the curator approves it in Studio before it appears. */
export async function postComment(target: { place_id?: string; story_id?: string }, f: FormData): Promise<Result> {
  // Bots fill every field; people never see this one.
  if (String(f.get('website') || '').trim()) return { ok: true };
  const started = Number(f.get('t') || 0);
  if (started && Date.now() - started < 2500) return { ok: false, error: 'That was quick. Please try again in a moment.' };
  const author_name = String(f.get('author_name') || '').trim().slice(0, 60);
  const body = String(f.get('body') || '').trim().slice(0, 2000);
  if (!author_name) return { ok: false, error: 'Add your name.' };
  if (body.length < 2) return { ok: false, error: 'Write a comment first.' };
  if ((body.match(/https?:\/\//g) || []).length > 2) return { ok: false, error: 'Please include no more than two links.' };
  const row = { author_name, body, community_id: '00000000-0000-0000-0000-000000000000', status: 'pending',
    place_id: target.place_id || null, story_id: target.story_id || null };
  const { error } = await createPublicClient().from('comments').insert(row);
  if (error) return { ok: false, error: error.code === '54000' || error.code === '42501' ? error.message : 'Your comment could not be saved. Please try again.' };
  return { ok: true };
}
