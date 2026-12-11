'use client';
import { useEffect, useRef, useState } from 'react';
import type { MediaItem } from '@/lib/types';
import { uploadMedia } from './PhotoField';

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_SECONDS = 150; // keeps a recording under the 50 MB upload limit at ~2.5 Mbps

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m;
  return '';
}

export function VideoField({ communityId, value }: { communityId: string; value: MediaItem[] }) {
  const [items, setItems] = useState<MediaItem[]>(value || []);
  const [mode, setMode] = useState<'idle' | 'preview' | 'recording' | 'review' | 'uploading'>('idle');
  const [err, setErr] = useState<string | null>(null);
  const [secs, setSecs] = useState(0);
  const [take, setTake] = useState<{ blob: Blob; url: string; mime: string } | null>(null);
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopStream = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  useEffect(() => () => { stopStream(); if (timer.current) clearInterval(timer.current); }, []);

  const openCamera = async () => {
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia || pickMime() === null) { setErr('This browser cannot record video. Use "Upload a video" instead.'); return; }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
      setMode('preview');
      setTimeout(() => { if (live.current) { live.current.srcObject = stream.current; live.current.play().catch(() => {}); } }, 0);
    } catch { setErr('Camera or microphone permission was denied.'); }
  };

  const startRec = () => {
    if (!stream.current) return;
    const mime = pickMime() || '';
    const chunks: BlobPart[] = [];
    const r = new MediaRecorder(stream.current, { mimeType: mime || undefined, videoBitsPerSecond: 2_500_000 });
    r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    r.onstop = () => {
      const type = (r.mimeType || mime || 'video/webm').split(';')[0];
      const blob = new Blob(chunks, { type });
      setTake({ blob, url: URL.createObjectURL(blob), mime: type });
      stopStream(); setMode('review');
    };
    rec.current = r; r.start(1000); setSecs(0); setMode('recording');
    timer.current = setInterval(() => setSecs((s) => { if (s + 1 >= MAX_SECONDS) stopRec(); return s + 1; }), 1000);
  };
  const stopRec = () => { if (timer.current) clearInterval(timer.current); if (rec.current?.state === 'recording') rec.current.stop(); };

  const upload = async (blob: Blob, mime: string, ext: string) => {
    if (blob.size > MAX_BYTES) { setErr('Videos must be under 50 MB. Try a shorter clip.'); return; }
    setMode('uploading'); setErr(null);
    try { const url = await uploadMedia(communityId, blob, ext, mime); setItems((xs) => [...xs, { url, mime }]); setTake(null); setMode('idle'); }
    catch (x) { setErr((x as Error).message); setMode(take ? 'review' : 'idle'); }
  };

  const set = (i: number, patch: Partial<MediaItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  return (
    <div data-testid="video-field">
      <span className="label">Videos</span>
      <input type="hidden" name="videos" value={JSON.stringify(items)} />
      {items.length > 0 && <ul className="mb-3 space-y-2">{items.map((v, i) => (
        <li key={v.url} className="rounded-md border border-line bg-white p-2" data-testid="video-item">
          <video src={v.url} controls preload="metadata" playsInline className="w-full rounded bg-black" />
          <div className="mt-1 flex gap-1">
            <input value={v.caption || ''} onChange={(e) => set(i, { caption: e.target.value })} placeholder="Caption" className="field py-1 text-xs" />
            <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="px-2 text-xs text-muted hover:text-brick">Remove</button>
          </div>
        </li>
      ))}</ul>}

      {(mode === 'preview' || mode === 'recording') && (
        <div className="mb-2 rounded-md border border-line bg-black p-1">
          <video ref={live} muted playsInline className="w-full rounded" />
          <div className="flex items-center gap-2 p-2">
            {mode === 'preview'
              ? <><button type="button" className="btn-primary bg-brick" onClick={startRec} data-testid="rec-start">● Start recording</button><button type="button" className="text-sm text-white/80" onClick={() => { stopStream(); setMode('idle'); }}>Cancel</button></>
              : <><button type="button" className="btn-primary" onClick={stopRec} data-testid="rec-stop">■ Stop</button><span className="text-sm text-white">Recording {mmss} / 2:30</span></>}
          </div>
        </div>
      )}
      {mode === 'review' && take && (
        <div className="mb-2 rounded-md border border-line bg-white p-2">
          <video src={take.url} controls playsInline className="w-full rounded bg-black" data-testid="rec-review" />
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn-primary" onClick={() => upload(take.blob, take.mime, take.mime.includes('mp4') ? 'mp4' : 'webm')} data-testid="rec-use">Use this video</button>
            <button type="button" className="btn-ghost" onClick={() => { URL.revokeObjectURL(take.url); setTake(null); openCamera(); }}>Record again</button>
          </div>
        </div>
      )}
      {mode === 'uploading' && <p className="mb-2 text-sm text-muted">Uploading video…</p>}
      {mode === 'idle' && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-ghost" onClick={openCamera} data-testid="rec-open">Record a video</button>
          <label className="btn-ghost cursor-pointer text-center">Upload a video
            <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" data-testid="video-input" onChange={(e) => {
              const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
              upload(f, f.type || 'video/mp4', f.name.split('.').pop() || 'mp4');
            }} />
          </label>
        </div>
      )}
      <p className="mt-1 text-xs text-muted">Up to 2½ minutes or 50 MB per video. On a phone, recording uses the back camera.</p>
      {err && <p className="mt-1 text-sm text-brick" data-testid="video-error">{err}</p>}
    </div>
  );
}
