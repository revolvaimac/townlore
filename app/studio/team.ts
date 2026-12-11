'use server';
import { createHash, randomBytes } from 'crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/site';

type R = { ok: true; link?: string } | { ok: false; error: string };

async function owner(slug: string) {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) throw new Error('Please sign in again.');
  const { data: c } = await sb.from('communities').select('id,slug').eq('slug', slug).maybeSingle();
  if (!c) throw new Error('Town not found.');
  const { data: ok } = await sb.rpc('can_admin_community', { cid: c.id });
  if (!ok) throw new Error('Only town owners can manage the team.');
  return { sb, user, c };
}

export async function createInvite(slug: string, f: FormData): Promise<R> {
  try {
    const { sb, user, c } = await owner(slug);
    const email = String(f.get('email') || '').trim().toLowerCase();
    const name = String(f.get('display_name') || '').trim() || null;
    const role = f.get('role') === 'owner' ? 'owner' : 'editor';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' };
    const token = randomBytes(24).toString('base64url');
    const token_hash = createHash('sha256').update(token).digest('hex');
    // One open invite per email: revoke older open ones.
    await sb.from('community_invites').update({ revoked_at: new Date().toISOString() }).eq('community_id', c.id).eq('email', email).is('accepted_at', null).is('revoked_at', null);
    const { error } = await sb.from('community_invites').insert({ community_id: c.id, email, display_name: name, role, token_hash, invited_by: user.id });
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/studio/${c.slug}/team`);
    return { ok: true, link: `${SITE_URL}/studio/invite/${token}` };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function revokeInvite(slug: string, id: string): Promise<R> {
  try {
    const { sb, c } = await owner(slug);
    const { error } = await sb.from('community_invites').update({ revoked_at: new Date().toISOString() }).eq('id', id).eq('community_id', c.id);
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/studio/${c.slug}/team`);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function setMemberRole(slug: string, userId: string, role: 'owner' | 'editor'): Promise<R> {
  try {
    const { sb, user, c } = await owner(slug);
    if (userId === user.id) return { ok: false, error: 'You can’t change your own role. Ask another owner.' };
    const { error } = await sb.from('community_members').update({ is_owner: role === 'owner' }).eq('community_id', c.id).eq('user_id', userId);
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/studio/${c.slug}/team`);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

export async function removeMember(slug: string, userId: string): Promise<R> {
  try {
    const { sb, user, c } = await owner(slug);
    if (userId === user.id) return { ok: false, error: 'You can’t remove yourself.' };
    const { error } = await sb.from('community_members').delete().eq('community_id', c.id).eq('user_id', userId);
    if (error) return { ok: false, error: error.message };
    revalidatePath(`/studio/${c.slug}/team`);
    return { ok: true };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

/** New invitee: create the account from the invite link, then sign in. */
export async function claimInvite(token: string, f: FormData): Promise<R> {
  const sb = createClient();
  const password = String(f.get('password') || '');
  const name = String(f.get('display_name') || '').trim();
  if (password !== String(f.get('password2') || '')) return { ok: false, error: 'The two passwords don’t match.' };
  const { data: email, error } = await sb.rpc('claim_invite_account', { p_token: token, p_password: password, p_name: name || null });
  if (error) return { ok: false, error: error.message };
  const { error: e2 } = await sb.auth.signInWithPassword({ email: email as string, password });
  if (e2) return { ok: false, error: `Your account was created, but signing in failed: ${e2.message}` };
  const { data: info } = await sb.rpc('invite_info', { p_token: token });
  redirect(`/studio/${(info as { community_slug: string }[] | null)?.[0]?.community_slug || ''}`);
}

/** Existing account, already signed in with the invited email. */
export async function acceptInvite(token: string): Promise<R> {
  const sb = createClient();
  const { data: slug, error } = await sb.rpc('accept_invite', { p_token: token });
  if (error) return { ok: false, error: error.message };
  redirect(`/studio/${slug}`);
}

export async function updateAccount(f: FormData): Promise<R> {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };
  const name = String(f.get('display_name') || '').trim();
  const pw = String(f.get('password') || '');
  if (name) {
    const { error } = await sb.from('profiles').update({ display_name: name }).eq('id', user.id);
    if (error) return { ok: false, error: error.message };
  }
  if (pw) {
    if (pw.length < 10) return { ok: false, error: 'Use a password of at least 10 characters.' };
    if (pw !== String(f.get('password2') || '')) return { ok: false, error: 'The two passwords don’t match.' };
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) return { ok: false, error: error.message };
  }
  return { ok: true };
}
