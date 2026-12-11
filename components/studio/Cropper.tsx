'use client';
import { useEffect, useRef, useState } from 'react';

const ASPECTS = [
  { id: '3:2', label: 'Landscape 3:2', r: 3 / 2 },
  { id: '4:3', label: '4:3', r: 4 / 3 },
  { id: '1:1', label: 'Square', r: 1 },
  { id: '4:5', label: 'Portrait 4:5', r: 4 / 5 },
  { id: 'orig', label: 'Original', r: 0 },
];
const MAX_W = 2400;

/** Crop and preview a photo before upload. Drag to reposition, use the slider to zoom. Returns a JPEG. */
export function Cropper({ file, onDone, onCancel, defaultAspect = '3:2' }: { file: File; onDone: (blob: Blob, name: string) => void; onCancel: () => void; defaultAspect?: string }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [aspect, setAspect] = useState(defaultAspect);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const url = useRef<string>('');

  useEffect(() => {
    url.current = URL.createObjectURL(file);
    const i = new Image(); i.onload = () => setImg(i); i.src = url.current;
    return () => URL.revokeObjectURL(url.current);
  }, [file]);
  useEffect(() => { setZoom(1); setOff({ x: 0, y: 0 }); }, [aspect]);

  const ratio = (() => { const a = ASPECTS.find((x) => x.id === aspect)!; return a.r || (img ? img.naturalWidth / img.naturalHeight : 1.5); })();
  // Frame is 100% wide; image covers the frame at zoom 1.
  const frameW = 100, frameH = 100 / ratio;
  const cover = img ? Math.max(frameW / img.naturalWidth, frameH / img.naturalHeight) : 1; // % units per source px
  const dispW = img ? img.naturalWidth * cover * zoom : 0, dispH = img ? img.naturalHeight * cover * zoom : 0;
  const clamp = (o: { x: number; y: number }) => ({ x: Math.min(0, Math.max(frameW - dispW, o.x)), y: Math.min(0, Math.max(frameH - dispH, o.y)) });
  const pos = clamp(off.x === 0 && off.y === 0 ? { x: (frameW - dispW) / 2, y: (frameH - dispH) / 2 } : off);

  const pct = () => (box.current ? box.current.clientWidth / 100 : 1);
  const down = (e: React.PointerEvent) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y }; };
  const move = (e: React.PointerEvent) => { const d = drag.current; if (!d) return; const k = pct(); setOff(clamp({ x: d.ox + (e.clientX - d.x) / k, y: d.oy + (e.clientY - d.y) / k })); };

  const done = async () => {
    if (!img) return; setBusy(true);
    const scale = cover * zoom; // % per source px
    const sx = -pos.x / scale, sy = -pos.y / scale, sw = frameW / scale, sh = frameH / scale;
    const outW = Math.min(MAX_W, Math.round(sw)), outH = Math.round(outW / ratio);
    const cv = document.createElement('canvas'); cv.width = outW; cv.height = outH;
    const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    cv.toBlob((b) => { setBusy(false); if (b) onDone(b, file.name.replace(/\.[^.]+$/, '') + '.jpg'); }, 'image/jpeg', 0.88);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Crop photo" className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" data-testid="cropper">
      <div className="w-full max-w-2xl rounded-xl bg-paper p-4 shadow-xl">
        <h2 className="font-serif text-xl">Crop and preview</h2>
        <div className="mt-2 flex flex-wrap gap-1.5">{ASPECTS.map((a) => (
          <button key={a.id} type="button" className="chip" aria-pressed={aspect === a.id} onClick={() => setAspect(a.id)}>{a.label}</button>
        ))}</div>
        <div ref={box} className="relative mt-3 w-full touch-none overflow-hidden rounded-lg bg-[#222]" style={{ aspectRatio: String(ratio) }}
          onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }}>
          {img && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url.current} alt="" draggable={false} className="absolute max-w-none select-none"
              style={{ width: `${dispW}%`, left: `${pos.x}%`, top: `${(pos.y / frameH) * 100}%` }} />
          )}
          <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/40" />
        </div>
        <label className="mt-3 flex items-center gap-3 text-sm">Zoom
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="flex-1" data-testid="crop-zoom" />
        </label>
        <p className="mt-1 text-xs text-muted">Drag the photo to reposition it.</p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn-primary" onClick={done} disabled={!img || busy} data-testid="crop-done">{busy ? 'Preparing…' : 'Use this crop'}</button>
        </div>
      </div>
    </div>
  );
}
