'use client';
import { useState } from 'react';
import type { MediaItem } from '@/lib/types';
import { uploadImage } from './PhotoField';

export function GalleryField({ communityId, value }: { communityId: string; value: MediaItem[] }) {
  const [items, setItems] = useState<MediaItem[]>(value || []);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const set = (i: number, patch: Partial<MediaItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => setItems((xs) => { const a = [...xs]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; });
  return (
    <div data-testid="gallery-field">
      <span className="label">Photo gallery</span>
      <input type="hidden" name="gallery" value={JSON.stringify(items)} />
      {items.length > 0 && (
        <ul className="mb-3 space-y-2">{items.map((m, i) => (
          <li key={m.url} className="flex gap-2 rounded-md border border-line bg-white p-2" data-testid="gallery-item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt="" className="h-16 w-16 shrink-0 rounded object-cover" />
            <div className="min-w-0 flex-1 space-y-1">
              <input value={m.caption || ''} onChange={(e) => set(i, { caption: e.target.value })} placeholder="Caption" className="field py-1 text-xs" />
              <input value={m.credit || ''} onChange={(e) => set(i, { credit: e.target.value })} placeholder="Credit" className="field py-1 text-xs" />
            </div>
            <div className="flex flex-col gap-1 text-xs">
              <button type="button" onClick={() => move(i, -1)} aria-label="Move up" className="text-muted hover:text-ink">↑</button>
              <button type="button" onClick={() => move(i, 1)} aria-label="Move down" className="text-muted hover:text-ink">↓</button>
              <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Remove photo" className="text-muted hover:text-brick">×</button>
            </div>
          </li>
        ))}</ul>
      )}
      <label className="grid w-full cursor-pointer place-items-center rounded-lg border-2 border-dashed border-line bg-white py-5 text-sm text-muted hover:border-harbor">
        {busy ? `Uploading ${busy} photo${busy > 1 ? 's' : ''}…` : 'Add photos (you can pick several, or take one on a phone)'}
        <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" data-testid="gallery-input" onChange={async (e) => {
          const files = Array.from(e.target.files || []); e.target.value = ''; if (!files.length) return;
          setErr(null); setBusy(files.length);
          for (const f of files) {
            try { const url = await uploadImage(communityId, f); setItems((xs) => [...xs, { url }]); }
            catch (x) { setErr(`${f.name}: ${(x as Error).message}`); }
            setBusy((b) => b - 1);
          }
        }} />
      </label>
      {err && <p className="mt-1 text-sm text-brick">{err}</p>}
    </div>
  );
}
