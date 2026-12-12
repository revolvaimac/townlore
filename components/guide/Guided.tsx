'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl from 'maplibre-gl';
import Link from 'next/link';
import { VersionPill } from '@/components/VersionPill';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAP_ATTRIBUTION, MAP_STYLE } from '@/lib/site';
import { streetViewEmbedUrl } from '@/lib/streetview';

export type Chapter = {
  slug: string; name: string; eyebrow: string | null; lat: number; lng: number;
  image: string | null; imageAlt: string | null; credit: string | null; text: string; href: string; website: string | null;
  audio?: string | null; narration?: string;
};
export type GuideIntro = { eyebrow: string; title: string; subtitle: string | null; text: string | null; image: string | null; imageAlt?: string | null; credit: string | null;
  audio?: string | null; narration?: string; narrator?: string | null;
  guide?: { name: string; title: string; photo: string | null; href: string } | null };

const sentences = (t: string) => (t.match(/[^.!?]+[.!?]+(?:["”’)]+)?|[^.!?]+$/g) || [t]).map((s) => s.trim()).filter(Boolean);

/** Chaptered, narrated guided mode: the map flies stop to stop, with a photo, story and street level for each. */
export function Guided({ base, exitHref, intro, chapters, initialStep }: { base: string; exitHref: string; intro: GuideIntro; chapters: Chapter[]; initialStep: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<HTMLDivElement[]>([]);
  const [step, setStep] = useState(Math.max(0, Math.min(initialStep, chapters.length + 1)));
  const stepRef = useRef(step); stepRef.current = step;
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [caption, setCaption] = useState('');
  const [mode, setMode] = useState<'photo' | 'street' | 'map'>('photo');
  const [picker, setPicker] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [canSpeak, setCanSpeak] = useState(false);
  const playingRef = useRef(playing); playingRef.current = playing;
  const end = chapters.length + 1;
  const ch = step >= 1 && step <= chapters.length ? chapters[step - 1] : null;

  // Recorded narration (ElevenLabs, stock voice). Device voices were dropped on Dec 11 at Denis's request.
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => { setCanSpeak(!!(intro.audio || chapters.some((c) => c.audio))); }, [intro.audio, chapters]);

  // Map
  useEffect(() => {
    if (!el.current) return;
    const b = new maplibregl.LngLatBounds();
    chapters.forEach((c) => b.extend([c.lng, c.lat]));
    const m = new maplibregl.Map({ container: el.current, style: MAP_STYLE, bounds: b, fitBoundsOptions: { padding: 80 }, attributionControl: false, pitch: 30 });
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: MAP_ATTRIBUTION }), 'top-right');
    markers.current = chapters.map((c, i) => {
      const d = document.createElement('div');
      d.className = 'guide-pin';
      d.textContent = String(i + 1);
      d.setAttribute('role', 'button');
      d.setAttribute('aria-label', `Chapter ${i + 1}: ${c.name}`);
      d.addEventListener('click', () => go(i + 1));
      new maplibregl.Marker({ element: d }).setLngLat([c.lng, c.lat]).addTo(m);
      return d;
    });
    map.current = m;
    return () => m.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fly to the chapter, highlight its pin, keep the URL in step.
  useEffect(() => {
    const m = map.current;
    markers.current.forEach((d, i) => d.classList.toggle('is-active', i + 1 === step));
    if (typeof window !== 'undefined') window.history.replaceState(null, '', step ? `${base}/${step}` : base);
    if (!m) return;
    const fly = () => {
      if (ch) m.flyTo({ center: [ch.lng, ch.lat], zoom: 17, pitch: 55, bearing: (step * 37) % 120 - 60, duration: 3200, essential: true, padding: paddingFor() });
      else {
        const b = new maplibregl.LngLatBounds(); chapters.forEach((c) => b.extend([c.lng, c.lat]));
        m.fitBounds(b, { padding: 90, pitch: 30, bearing: 0, duration: 2200 });
      }
    };
    if (m.loaded()) fly(); else m.once('load', fly);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const go = useCallback((n: number) => setStep(Math.max(0, Math.min(end, n))), [end]);

  // Narration: one audio element for the whole tour. It is first played inside the tap (Start or Play), which
  // unlocks it on iPhone/Safari and Android; later stops reuse the same element so they can start on their own.
  const primed = useRef<number | null>(null);
  const srcFor = (n: number) => (n >= 1 && n <= chapters.length ? chapters[n - 1].audio : null) || null;
  const prime = (n: number) => {
    const a = audio.current ?? (audio.current = new Audio());
    const src = srcFor(n);
    if (!src) return;
    a.src = src; primed.current = n;
    a.play().catch(() => { primed.current = null; });
  };
  useEffect(() => {
    if (!canSpeak) return;
    const a = audio.current ?? (audio.current = new Audio());
    setCaption('');
    if (!playing) { a.pause(); return; }
    const src = srcFor(step);
    const text = ch ? ch.narration || `${ch.name}. ${ch.text}` : '';
    if (!src) { a.pause(); if (step >= 1 && step < end) { const t = setTimeout(() => go(step + 1), 4000); return () => clearTimeout(t); } if (step >= end) setPlaying(false); return; }
    const parts = sentences(text);
    const total = parts.reduce((n, x) => n + x.length, 0) || 1;
    let cancelled = false;
    a.ontimeupdate = () => {
      if (!a.duration) return;
      const at = (a.currentTime / a.duration) * total; let acc = 0;
      for (const x of parts) { acc += x.length; if (at <= acc) { setCaption(x); break; } }
    };
    a.onended = () => { setCaption(''); if (!cancelled && playingRef.current) setTimeout(() => { if (!cancelled && playingRef.current) go(step + 1); }, 1200); };
    a.onerror = () => { setCaption(''); };
    let t: ReturnType<typeof setTimeout> | undefined;
    if (primed.current === step) primed.current = null; // already started inside the tap
    else { a.pause(); a.src = src; t = setTimeout(() => { if (!cancelled) a.play().catch(() => setPlaying(false)); }, 1400); } // let the camera move first
    return () => { cancelled = true; if (t) clearTimeout(t); a.pause(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, playing, canSpeak]);

  useEffect(() => { if (step === end) setPlaying(false); }, [step, end]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') go(step + 1);
      if (e.key === 'ArrowLeft') go(step - 1);
      if (e.key === ' ') { e.preventDefault(); if (!playingRef.current) prime(stepRef.current); setPlaying((p) => !p); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [step, go]);

  const progress = useMemo(() => (step / end) * 100, [step, end]);

  const next = ch && step < chapters.length ? chapters[step] : null;
  const cats = useMemo(() => Array.from(new Set(chapters.map((c) => c.eyebrow).filter(Boolean))) as string[], [chapters]);
  const found = chapters.map((c, i) => ({ c, n: i + 1 })).filter(({ c }) => (!cat || c.eyebrow === cat) && (!q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase())));
  const showMap = mode === 'map' || step === end;
  useEffect(() => { if (showMap) setTimeout(() => map.current?.resize(), 50); }, [showMap]);
  const fullscreen = () => { const d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen?.(); else d.requestFullscreen?.().catch(() => {}); };
  const ModeBtn = ({ id, label, icon }: { id: 'photo' | 'street' | 'map'; label: string; icon: string }) => (
    <button onClick={() => setMode(id)} aria-pressed={mode === id} aria-label={label} title={label} data-testid={`mode-${id}`}
      className={`flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${mode === id ? 'bg-[#F4E9D8] text-ink' : 'text-white/85 hover:bg-white/15'}`}>
      <span aria-hidden className="text-sm">{icon}</span><span className="hidden md:inline">{label}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink text-ink" data-testid="guide">
      {/* Map: always mounted so it can fly; shown in Map mode */}
      <div className={`absolute inset-0 transition-opacity duration-500 ${showMap ? 'opacity-100' : 'pointer-events-none opacity-0'}`} aria-hidden={!showMap}>
        <div ref={el} className="h-full w-full" aria-label="Map" data-testid="guide-map" />
      </div>

      {/* Stage: the stop itself, full screen */}
      {ch && !showMap && (
        <div key={`${ch.slug}-${mode}`} className="guide-stage absolute inset-0" data-testid="guide-stage">
          {mode === 'street' ? (
            <iframe title={`Street-level view near ${ch.name}`} src={streetViewEmbedUrl(ch.lat, ch.lng)} className="h-full w-full bg-ink" allowFullScreen referrerPolicy="no-referrer-when-downgrade" data-testid="guide-street" />
          ) : ch.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ch.image} alt={ch.imageAlt || ch.name} className="guide-kenburns h-full w-full object-cover" data-testid="guide-photo" />
          ) : <div className="grid h-full w-full place-items-center bg-[#2a3640] text-white/60">No photo yet for this stop</div>}
          {mode === 'photo' && <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/40" />}
          {mode === 'photo' && ch.credit && <p className="absolute bottom-[4.6rem] right-3 z-10 max-w-[60%] text-right text-[10px] text-white/70 drop-shadow">{ch.credit}</p>}
        </div>
      )}

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center gap-3 bg-gradient-to-b from-black/60 to-transparent px-4 py-3 text-white">
        <Link href={exitHref} className="pointer-events-auto rounded-full bg-white/15 px-3 py-1.5 text-sm backdrop-blur hover:bg-white/25" data-testid="guide-exit">← Exit</Link>
        <span className="truncate font-serif text-lg drop-shadow">{intro.title}{ch ? <span className="hidden text-white/70 sm:inline"> · stop {step} of {chapters.length}</span> : null}</span>
        <VersionPill className="pointer-events-auto ml-auto" />
      </div>

      {/* Intro: cinematic cover */}
      {step === 0 && (
        <div className="absolute inset-0 z-10 grid place-items-center p-4" data-testid="guide-intro">
          {intro.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={intro.image} alt={intro.imageAlt || `${intro.title}: cover photo`} className="absolute inset-0 h-full w-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/25 to-black/65" />
          <div className="relative w-full max-w-2xl text-center">
            <div className="rounded-2xl border border-white/20 bg-black/40 px-6 py-8 text-white shadow-2xl backdrop-blur-md sm:px-10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-white/80">{intro.eyebrow}</p>
              <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">{intro.title}</h1>
              {intro.subtitle && <p className="mt-2 font-serif text-lg italic text-white/85">{intro.subtitle}</p>}
              {intro.text && <p className="mx-auto mt-4 max-w-xl border-t border-white/20 pt-4 text-[15px] leading-relaxed text-white/85">{intro.text}</p>}
              {intro.guide && (
                <Link href={intro.guide.href} className="mx-auto mt-5 flex w-fit items-center gap-3 rounded-full bg-white/10 py-1.5 pl-1.5 pr-4 text-left hover:bg-white/20" data-testid="guide-steward">
                  {intro.guide.photo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={intro.guide.photo} alt={`${intro.guide.name}, ${intro.guide.title}`} className="h-10 w-10 rounded-full object-cover" />
                    : <span className="grid h-10 w-10 place-items-center rounded-full bg-harbor font-serif text-sm">{intro.guide.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')}</span>}
                  <span><span className="block text-[10px] uppercase tracking-[0.18em] text-white/70">Your guide · {intro.guide.title}</span><span className="block font-serif">{intro.guide.name}</span></span>
                </Link>
              )}
              <p className="mt-4 text-xs text-white/70">{chapters.length} stops{canSpeak ? ` · about ${Math.max(2, Math.round(chapters.length * 0.75))} minutes with narration` : ''}</p>
            </div>
            <div className="mt-6 flex flex-col items-center gap-3">
              <button onClick={() => { if (canSpeak) prime(1); go(1); setPlaying(canSpeak); }} className="rounded-full bg-[#F4E9D8] px-14 py-3.5 text-sm font-semibold uppercase tracking-[0.25em] text-ink shadow-lg hover:bg-white" data-testid="guide-start">Start</button>
              {canSpeak && <button onClick={() => go(1)} className="text-sm text-white/85 underline-offset-2 hover:underline" data-testid="guide-start-silent">Start without narration</button>}
            </div>
            {intro.credit && <p className="mt-6 text-[10px] text-white/60">Cover photo: {intro.credit.replace(/^Photo:\s*/, '')}</p>}
          </div>
        </div>
      )}

      {/* Story card */}
      {ch && (
        <article key={ch.slug} className="guide-card absolute inset-x-2 bottom-[4.75rem] z-20 max-h-[46vh] overflow-y-auto rounded-2xl bg-paper/95 shadow-2xl backdrop-blur sm:inset-x-auto sm:left-4 sm:top-20 sm:bottom-24 sm:max-h-none sm:w-[420px]" data-testid="guide-card">
          <div className="p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brick">Stop {step} of {chapters.length}{ch.eyebrow ? ` · ${ch.eyebrow}` : ''}</p>
            <h2 className="mt-1 font-serif text-3xl leading-tight">{ch.name}</h2>
            <p className="mt-3 font-serif text-[1.07rem] leading-relaxed text-ink/90">{ch.text}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={ch.href} className="btn-primary">Full story and photos</Link>
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${ch.lat},${ch.lng}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">Directions</a>
              {ch.website && <a href={ch.website} target="_blank" rel="noopener noreferrer" className="btn-ghost">Official website ↗</a>}
            </div>
            {mode === 'street' && <p className="mt-3 text-[11px] text-muted">Street-level imagery © Google; it may be a few years old. Drag to look around.</p>}
          </div>
        </article>
      )}

      {/* Next stop hotspot */}
      {ch && next && !picker && (
        <button onClick={() => go(step + 1)} className="absolute right-3 top-1/2 z-20 hidden max-w-[260px] -translate-y-1/2 items-center gap-3 rounded-full bg-black/55 py-1.5 pl-1.5 pr-4 text-left text-white shadow-lg backdrop-blur hover:bg-black/70 sm:flex" data-testid="guide-next-hotspot">
          <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-white/20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {next.image ? <img src={next.image} alt="" className="h-full w-full object-cover" /> : <span className="text-sm">{step + 1}</span>}
            <span className="guide-hotspot-ring absolute inset-0 rounded-full" />
          </span>
          <span className="min-w-0"><span className="block text-[10px] uppercase tracking-[0.16em] text-white/70">Next stop · {distText(metersBetween(ch, next))} away</span><span className="block truncate font-serif text-[15px]">{next.name}</span></span>
          <span aria-hidden>→</span>
        </button>
      )}

      {/* End */}
      {step === end && (
        <div className="absolute inset-0 z-10 grid place-items-center bg-black/45 p-4" data-testid="guide-end">
          <div className="w-full max-w-md rounded-2xl bg-paper p-7 text-center shadow-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">The end</p>
            <h2 className="mt-2 font-serif text-3xl">Keep exploring</h2>
            <p className="mt-2 text-sm text-muted">Every stop has a full page with more photos, sources and street level.</p>
            <div className="mt-5 flex flex-col gap-2">
              <Link href={exitHref} className="btn-primary">Open the map</Link>
              <button onClick={() => go(1)} className="btn-ghost">Watch again</button>
            </div>
          </div>
        </div>
      )}

      {/* Captions */}
      {captions && caption && step > 0 && step < end && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(46vh+5.5rem)] z-30 flex justify-center px-4 sm:bottom-[5.5rem] sm:left-[440px]" aria-live="polite">
          <p className="max-w-xl rounded-lg bg-black/75 px-4 py-2 text-center text-sm text-white" data-testid="guide-caption">{caption}</p>
        </div>
      )}

      {/* Stop picker sheet */}
      {picker && (
        <div className="absolute inset-x-0 bottom-16 z-40 border-t border-white/10 bg-[#141b21]/95 pb-4 pt-3 text-white shadow-2xl backdrop-blur" role="dialog" aria-label="All stops" data-testid="guide-picker">
          <div className="flex flex-wrap items-center gap-2 px-4">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter by kind of place">
              {[null, ...cats].map((c) => (
                <button key={c || 'all'} role="tab" aria-selected={cat === c} onClick={() => setCat(c)} className={`rounded-full px-3 py-1.5 text-xs ${cat === c ? 'bg-[#F4E9D8] font-semibold text-ink' : 'text-white/80 hover:bg-white/10'}`}>{c || 'All stops'}</button>
              ))}
            </div>
            <label className="ml-auto flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs">
              <span aria-hidden>⌕</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stops" className="w-36 bg-transparent text-white placeholder:text-white/50 focus:outline-none" data-testid="guide-picker-search" />
            </label>
            <button onClick={() => setPicker(false)} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Close the list of stops">✕</button>
          </div>
          <p className="mt-2 px-4 text-[11px] text-white/60" data-testid="guide-picker-count">{found.length} {found.length === 1 ? 'stop' : 'stops'}</p>
          <ul className="mt-2 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {found.map(({ c, n }) => (
              <li key={c.slug} className="w-52 shrink-0 snap-start">
                <button onClick={() => { go(n); setPicker(false); }} className="group w-full text-left" aria-current={n === step ? 'step' : undefined} data-testid="guide-picker-card">
                  <span className={`relative block aspect-[4/3] overflow-hidden rounded-lg ring-2 ${n === step ? 'ring-[#E9B872]' : 'ring-transparent group-hover:ring-white/40'}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {c.image ? <img src={c.image} alt="" className="h-full w-full object-cover transition group-hover:scale-105" /> : <span className="block h-full w-full bg-white/10" />}
                    <span className="absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-[11px] font-semibold">{n}</span>
                  </span>
                  <span className={`mt-1.5 block truncate text-sm ${n === step ? 'font-semibold text-[#E9B872]' : 'text-white/90'}`}>{c.name}</span>
                  {c.eyebrow && <span className="block truncate text-[11px] text-white/50">{c.eyebrow}</span>}
                </button>
              </li>
            ))}
            {!found.length && <li className="py-6 text-sm text-white/60">No stops match. <button onClick={() => { setQ(''); setCat(null); }} className="underline">Show all</button></li>}
          </ul>
        </div>
      )}

      {/* View switch: in the bottom bar on wide screens, top right on phones */}
      {ch && (
        <div className="absolute right-2 top-14 z-50 flex items-center gap-0.5 rounded-full bg-[#141b21]/90 p-1 text-white shadow-lg backdrop-blur sm:bottom-3 sm:left-1/2 sm:right-auto sm:top-auto sm:-translate-x-1/2 sm:bg-white/5 sm:shadow-none" role="group" aria-label="View" data-testid="guide-modes">
          <ModeBtn id="photo" label="Photo" icon="▣" />
          <ModeBtn id="street" label="Street level" icon="◎" />
          <ModeBtn id="map" label="Map" icon="⌖" />
        </div>
      )}

      {/* Bottom control bar */}
      {step > 0 && (
        <div className="absolute inset-x-0 bottom-0 z-40 flex h-16 items-center gap-2 border-t border-white/10 bg-[#141b21]/95 px-2 text-white backdrop-blur sm:px-3" data-testid="guide-controls">
          <button onClick={() => setPicker((v) => !v)} aria-expanded={picker} className="flex min-w-0 max-w-[46%] items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 hover:bg-white/15 sm:max-w-[300px]" data-testid="guide-picker-btn">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {ch?.image ? <img src={ch.image} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15 text-xs">{step >= end ? '✓' : step}</span>}
            <span className="min-w-0 truncate text-sm">{ch ? ch.name : 'The end'}</span>
            <span aria-hidden className={`text-xs transition ${picker ? 'rotate-180' : ''}`}>▾</span>
          </button>
          <div className="ml-auto flex items-center gap-0.5">
            <button onClick={() => go(step - 1)} className="hidden h-10 w-10 place-items-center rounded-full hover:bg-white/15 sm:grid" aria-label="Previous stop" data-testid="guide-prev">⏮</button>
            {canSpeak && <button onClick={() => { if (!playing) prime(step); setPlaying((p) => !p); }} className="flex h-10 items-center gap-1.5 rounded-full bg-[#2F8FD0] px-4 text-sm font-semibold hover:bg-[#3a9ee0]" aria-label={playing ? 'Pause narration' : 'Play narration'} data-testid="guide-play">{playing ? '❚❚' : '▶'}<span className="hidden sm:inline">{playing ? 'Pause' : 'Play'}</span></button>}
            <button onClick={() => go(step + 1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/15" aria-label="Next stop" data-testid="guide-next">⏭</button>
            {canSpeak && <button onClick={() => setCaptions((c) => !c)} className={`hidden h-10 w-10 place-items-center rounded-full text-[11px] font-bold hover:bg-white/15 sm:grid ${captions ? '' : 'opacity-50'}`} aria-pressed={captions} aria-label="Captions">CC</button>}
            <button onClick={fullscreen} className="hidden h-10 w-10 place-items-center rounded-full hover:bg-white/15 sm:grid" aria-label="Full screen" data-testid="guide-fullscreen">⛶</button>
          </div>
          <div className="absolute inset-x-0 top-0 h-0.5 bg-white/10"><div className="h-full bg-[#E9B872] transition-all" style={{ width: `${progress}%` }} /></div>
          {canSpeak && <p className="pointer-events-none absolute -top-5 right-3 text-[10px] text-white/70 drop-shadow" data-testid="guide-voice">Narrated by {intro.narrator || 'a recorded voice'} (an ElevenLabs voice, not Howe Allen)</p>}
        </div>
      )}
    </div>
  );
}

function paddingFor() {
  if (typeof window === 'undefined') return undefined;
  return window.innerWidth >= 640 ? { left: 470, right: 60, top: 60, bottom: 110 } : { bottom: Math.round(window.innerHeight * 0.5), top: 60, left: 30, right: 30 };
}

function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const distText = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1609.34).toFixed(1)} mi`);
