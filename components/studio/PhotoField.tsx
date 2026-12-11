'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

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

export function PhotoField({ communityId, name, value, onChange, label = 'Featured photo' }: { communityId: string; name: string; value: string; onChange: (v: string) => void; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div>
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={value} />
      {value ? (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="aspect-[3/2] w-full rounded-lg object-cover" data-testid="photo-preview" />
          <button type="button" onClick={() => onChange('')} className="btn-ghost absolute right-2 top-2 bg-paper/90 px-2 py-1 text-xs">Remove</button>
        </div>
      ) : (
        <label className="grid aspect-[3/2] w-full cursor-pointer place-items-center rounded-lg border-2 border-dashed border-line bg-white text-sm text-muted hover:border-harbor">
          {busy ? 'Uploading…' : 'Click to upload a photo you have rights to use'}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" data-testid="photo-input" onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            setBusy(true); setErr(null);
            try { onChange(await uploadImage(communityId, f)); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
          }} />
        </label>
      )}
      {err && <p className="mt-1 text-sm text-brick">{err}</p>}
    </div>
  );
}
