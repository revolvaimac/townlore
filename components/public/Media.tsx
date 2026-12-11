'use client';
import { useEffect, useState } from 'react';
import type { MediaItem } from '@/lib/types';

export function Gallery({ items, alt }: { items: MediaItem[]; alt: string }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open == null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') setOpen((i) => (i == null ? i : (i + 1) % items.length));
      if (e.key === 'ArrowLeft') setOpen((i) => (i == null ? i : (i - 1 + items.length) % items.length));
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open, items.length]);
  if (!items.length) return null;
  const cur = open == null ? null : items[open];
  return (
    <section className="mt-10 scroll-mt-20" id="photos" data-testid="gallery">
      <h2 className="mb-3 font-serif text-2xl">Photos</h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {items.map((m, i) => (
          <li key={m.url}><button type="button" onClick={() => setOpen(i)} className="block w-full overflow-hidden rounded-lg" aria-label={`Open photo ${i + 1}${m.caption ? `: ${m.caption}` : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.url} alt={m.alt || m.caption || alt} loading="lazy" className="aspect-square w-full object-cover transition hover:scale-[1.03]" />
          </button>
          {(m.caption || m.credit) && <p className="mt-1 text-[11px] leading-snug text-muted" data-testid="gallery-credit">{m.caption}{m.caption && m.credit ? ' · ' : ''}{m.credit}</p>}
          </li>
        ))}
      </ul>
      {cur && (
        <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4" onClick={() => setOpen(null)}>
          <figure className="max-h-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cur.url} alt={cur.alt || cur.caption || alt} className="max-h-[80vh] w-auto rounded" />
            <figcaption className="mt-2 flex items-center gap-3 text-sm text-white/85">
              <span className="flex-1">{cur.caption}{cur.credit ? <span className="text-white/60"> · {cur.credit}</span> : null}</span>
              {items.length > 1 && <>
                <button type="button" className="rounded bg-white/15 px-3 py-1" onClick={() => setOpen((open! - 1 + items.length) % items.length)}>Previous</button>
                <button type="button" className="rounded bg-white/15 px-3 py-1" onClick={() => setOpen((open! + 1) % items.length)}>Next</button>
              </>}
              <button type="button" className="rounded bg-white/15 px-3 py-1" onClick={() => setOpen(null)}>Close</button>
            </figcaption>
          </figure>
        </div>
      )}
    </section>
  );
}

export function Videos({ items }: { items: MediaItem[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-10" data-testid="videos">
      <h2 className="mb-3 font-serif text-2xl">{items.length > 1 ? 'Videos' : 'Video'}</h2>
      <div className="space-y-6">{items.map((v) => (
        <figure key={v.url}>
          <video controls preload="metadata" playsInline className="w-full rounded-lg bg-black"><source src={v.url} type={v.mime || undefined} /></video>
          {(v.caption || v.credit) && <figcaption className="mt-1 text-sm text-muted">{v.caption}{v.credit ? ` · ${v.credit}` : ''}</figcaption>}
        </figure>
      ))}</div>
    </section>
  );
}
