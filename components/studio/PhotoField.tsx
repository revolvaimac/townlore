'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Cropper } from './Cropper';

/** Uploads to the community's folder in the public media bucket; storage policies limit writes to its editors. */
export async function uploadMedia(communityId: string, file: Blob, ext: string, contentType: string) {
  const path = `${communityId}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'}`;
  const sb = createClient();
  const { error } = await sb.storage.from('media').upload(path, file, { contentType: contentType.split(';')[0], cacheControl: '31536000', upsert: false });
  if (error) throw new Error(/mime|type/i.test(error.message) ? 'That file type is not supported.' : /size|large/i.test(error.message) ? 'That file is too large.' : error.message);
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}

export async function uploadImage(communityId: string, file: File) {
  if (file.size > 15 * 1024 * 1024) throw new Error('Photos must be under 15 MB.');
  return uploadMedia(communityId, file, file.name.split('.').pop() || 'jpg', file.type || 'image/jpeg');
}

export function PhotoField({ communityId, name, value, onChange, label = 'Featured photo', alt, credit, altName = 'featured_image_alt', creditName = 'image_credit' }:
  { communityId: string; name: string; value: string; onChange: (v: string) => void; label?: string; alt?: string | null; credit?: string | null; altName?: string; creditName?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, setPending] = useState<File | null>(null);
  return (
    <div className="space-y-2" data-testid="photo-field">
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={value} />
      {value ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="aspect-[3/2] w-full rounded-lg object-cover" data-testid="photo-preview" />
          <button type="button" onClick={() => onChange('')} className="btn-ghost absolute right-2 top-2 bg-paper/90 px-2 py-1 text-xs">Remove</button>
        </div>
      ) : (
        <label className="grid aspect-[3/2] w-full cursor-pointer place-items-center rounded-lg border-2 border-dashed border-line bg-white px-3 text-center text-sm text-muted hover:border-harbor">
          {busy ? 'Uploading…' : 'Choose or take a photo you have rights to use'}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" data-testid="photo-input" onChange={(e) => {
            const f = e.target.files?.[0]; e.target.value = ''; if (f) setPending(f);
          }} />
        </label>
      )}
      {pending && <Cropper file={pending} onCancel={() => setPending(null)} onDone={async (blob, fname) => {
        setPending(null); setBusy(true); setErr(null);
        try { onChange(await uploadMedia(communityId, blob, fname.split('.').pop() || 'jpg', 'image/jpeg')); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
      }} />}
      <div><label className="label" htmlFor={altName}>Alt text (describe the photo for screen readers)</label><input id={altName} name={altName} defaultValue={alt || ''} className="field" maxLength={300} data-testid="photo-alt" /></div>
      <div><label className="label" htmlFor={creditName}>Photo credit</label><input id={creditName} name={creditName} defaultValue={credit || ''} className="field" placeholder="Photo: Howe Allen" /></div>
      {err && <p className="text-sm text-brick">{err}</p>}
    </div>
  );
}
