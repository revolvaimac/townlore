'use client';
import { useState } from 'react';
import type { MediaItem } from '@/lib/types';
import { uploadMedia } from './PhotoField';
import { Cropper } from './Cropper';

export function GalleryField({ communityId, value }: { communityId: string; value: MediaItem[] }) {
  const [items, setItems] = useState<MediaItem[]>(value || []);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [queue, setQueue] = useState<File[]>([]);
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
              <input value={m.alt || ''} onChange={(e) => set(i, { alt: e.target.value })} placeholder="Alt text (what the photo shows)" className="field py-1 text-xs" data-testid="gallery-alt" />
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
        <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" data-testid="gallery-input" onChange={(e) => {
          const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) { setErr(null); setQueue(files); }
        }} />
      </label>
      {queue[0] && <Cropper key={queue[0].name + queue.length} file={queue[0]} onCancel={() => setQueue((q) => q.slice(1))} onDone={async (blob, fname) => {
        setQueue((q) => q.slice(1)); setBusy((b) => b + 1);
        try { const url = await uploadMedia(communityId, blob, fname.split('.').pop() || 'jpg', 'image/jpeg'); setItems((xs) => [...xs, { url }]); }
        catch (x) { setErr(`${fname}: ${(x as Error).message}`); }
        finally { setBusy((b) => b - 1); }
      }} />}
      {queue.length > 1 && <p className="mt-1 text-xs text-muted">{queue.length - 1} more photo{queue.length > 2 ? 's' : ''} to crop after this one.</p>}
      {err && <p className="mt-1 text-sm text-brick">{err}</p>}
    </div>
  );
}
