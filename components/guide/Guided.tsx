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
};
export type GuideIntro = { eyebrow: string; title: string; subtitle: string | null; text: string | null; image: string | null; imageAlt?: string | null; credit: string | null;
  guide?: { name: string; title: string; photo: string | null; href: string } | null };

// Calm British male narrator from the device's own voices, best first. Falls back to any British English voice, then any English.
const PREFERRED = ['Google UK English Male', 'Microsoft Ryan', 'Microsoft Thomas', 'Microsoft George', 'Daniel', 'Arthur', 'Oliver', 'Malcolm', 'Rocko (English (United Kingdom))'];
function pickVoice(): SpeechSynthesisVoice | null {
  const all = window.speechSynthesis.getVoices();
  for (const name of PREFERRED) { const v = all.find((x) => x.name.startsWith(name) && /en[-_]GB/i.test(x.lang)); if (v) return v; }
  return all.find((x) => /en[-_]GB/i.test(x.lang) && /male|ryan|thomas|george|daniel|arthur|oliver/i.test(x.name)) || all.find((x) => /en[-_]GB/i.test(x.lang)) || all.find((x) => /^en/i.test(x.lang)) || null;
}

const sentences = (t: string) => (t.match(/[^.!?]+[.!?]+(?:["”’)]+)?|[^.!?]+$/g) || [t]).map((s) => s.trim()).filter(Boolean);

const DEVICE_VOICE = false;

/** Chaptered, narrated guided mode: the map flies stop to stop, with a photo, story and street level for each. */
export function Guided({ base, exitHref, intro, chapters, initialStep }: { base: string; exitHref: string; intro: GuideIntro; chapters: Chapter[]; initialStep: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<HTMLDivElement[]>([]);
  const [step, setStep] = useState(Math.max(0, Math.min(initialStep, chapters.length + 1)));
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [caption, setCaption] = useState('');
  const [street, setStreet] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const playingRef = useRef(playing); playingRef.current = playing;
  const end = chapters.length + 1;
  const ch = step >= 1 && step <= chapters.length ? chapters[step - 1] : null;

  const voice = useRef<SpeechSynthesisVoice | null>(null);
  const [voiceName, setVoiceName] = useState<string | null>(null);
  useEffect(() => {
    // Device voices are switched off (Denis, Dec 11: "these are terrible"). Recorded ElevenLabs narration replaces them.
    if (!DEVICE_VOICE || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setCanSpeak(true);
    const load = () => { voice.current = pickVoice(); setVoiceName(voice.current?.name || null); };
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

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
    setStreet(false);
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

  // Narration: speak sentence by sentence so captions follow along; advance when done if playing.
  useEffect(() => {
    if (!canSpeak) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    setCaption('');
    if (!playing) return;
    const text = ch ? `${ch.name}. ${ch.text}` : step === 0 ? [intro.title, intro.subtitle, intro.text].filter(Boolean).join('. ') : '';
    if (!text) { setPlaying(false); return; }
    const parts = sentences(text);
    let i = 0, cancelled = false;
    const next = () => {
      if (cancelled) return;
      if (i >= parts.length) {
        setCaption('');
        if (playingRef.current) setTimeout(() => { if (!cancelled && playingRef.current) go(step + 1); }, 1200);
        return;
      }
      const u = new SpeechSynthesisUtterance(parts[i]);
      if (voice.current) { u.voice = voice.current; u.lang = voice.current.lang; } else u.lang = 'en-GB';
      u.rate = 0.9; u.pitch = 0.92;
      setCaption(parts[i]);
      u.onend = () => { i++; next(); };
      u.onerror = () => { i++; next(); };
      synth.speak(u);
    };
    const t = setTimeout(next, ch ? 1800 : 300); // let the camera move first
    return () => { cancelled = true; clearTimeout(t); synth.cancel(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, playing, canSpeak]);

  useEffect(() => { if (step === end) setPlaying(false); }, [step, end]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') go(step + 1);
      if (e.key === 'ArrowLeft') go(step - 1);
      if (e.key === ' ') { e.preventDefault(); setPlaying((p) => !p); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [step, go]);

  const progress = useMemo(() => (step / end) * 100, [step, end]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink text-ink" data-testid="guide">
      <div className="absolute inset-0"><div ref={el} className="h-full w-full" aria-label="Map" /></div>

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center gap-3 bg-gradient-to-b from-black/55 to-transparent px-4 py-3 text-white">
        <Link href={exitHref} className="pointer-events-auto rounded-full bg-white/15 px-3 py-1.5 text-sm backdrop-blur hover:bg-white/25" data-testid="guide-exit">← Exit to map</Link>
        <span className="truncate font-serif text-lg drop-shadow">{intro.title}</span>
        <VersionPill className="pointer-events-auto ml-auto" />
      </div>

      {/* Chapter rail */}
      <nav className="absolute left-2 top-1/2 z-20 -translate-y-1/2" aria-label="Chapters" data-testid="guide-rail">
        <ol className="flex flex-col gap-1 rounded-2xl bg-black/45 p-1 backdrop-blur">
          {[{ n: 0, mark: 'Intro', label: 'Introduction' }, ...chapters.map((c, i) => ({ n: i + 1, mark: String(i + 1), label: c.name })), { n: end, mark: 'End', label: 'The end' }].map((r) => {
            const on = step === r.n;
            return (
              <li key={r.n}><button onClick={() => go(r.n)} aria-current={on ? 'step' : undefined} title={r.label}
                className={`group flex items-center gap-2 rounded-full pr-2 text-left text-xs ${on ? 'bg-white text-ink' : 'text-white hover:bg-white/20'}`} data-testid={r.n > 0 && r.n < end ? 'rail-step' : undefined}>
                <span className={`grid h-8 min-w-8 place-items-center rounded-full px-1 font-semibold ${r.mark.length > 2 ? 'text-[10px] uppercase tracking-wide' : ''}`}>{r.mark}</span>
                <span className={`max-w-[11rem] truncate ${on ? 'inline' : 'hidden lg:inline'}`} data-testid="rail-label">{r.label}</span>
              </button></li>
            );
          })}
        </ol>
      </nav>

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
              <button onClick={() => { go(1); setPlaying(canSpeak); }} className="rounded-full bg-[#F4E9D8] px-14 py-3.5 text-sm font-semibold uppercase tracking-[0.25em] text-ink shadow-lg hover:bg-white" data-testid="guide-start">Start</button>
              {canSpeak && <button onClick={() => go(1)} className="text-sm text-white/85 underline-offset-2 hover:underline" data-testid="guide-start-silent">Start without narration</button>}
            </div>
            {intro.credit && <p className="mt-6 text-[10px] text-white/60">Cover photo: {intro.credit.replace(/^Photo:\s*/, '')}</p>}
          </div>
        </div>
      )}

      {/* Chapter card */}
      {ch && (
        <article key={ch.slug} className="guide-card absolute inset-x-0 bottom-0 z-20 max-h-[62vh] overflow-y-auto rounded-t-2xl bg-paper shadow-2xl sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-16 sm:max-h-[calc(100vh-9rem)] sm:w-[400px] sm:rounded-2xl" data-testid="guide-card">
          <div className="relative">
            {street ? (
              <iframe title={`Street-level view near ${ch.name}`} src={streetViewEmbedUrl(ch.lat, ch.lng)} className="aspect-[4/3] w-full rounded-t-2xl bg-sand" allowFullScreen referrerPolicy="no-referrer-when-downgrade" data-testid="guide-street" />
            ) : ch.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ch.image} alt={ch.imageAlt || ch.name} className="aspect-[4/3] w-full rounded-t-2xl object-cover" data-testid="guide-photo" />
            ) : <div className="aspect-[4/3] w-full rounded-t-2xl bg-sand" />}
            <div className="absolute left-3 top-3 flex gap-1 rounded-full bg-black/55 p-1 text-xs text-white backdrop-blur">
              <button onClick={() => setStreet(false)} className={`rounded-full px-3 py-1 ${!street ? 'bg-white text-ink' : ''}`} aria-pressed={!street}>Photo</button>
              <button onClick={() => setStreet(true)} className={`rounded-full px-3 py-1 ${street ? 'bg-white text-ink' : ''}`} aria-pressed={street} data-testid="guide-street-toggle">Street level</button>
            </div>
          </div>
          <div className="p-5">
            {!street && ch.credit && <p className="-mt-3 mb-3 text-[10px] text-muted">{ch.credit}</p>}
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brick">Chapter {step} of {chapters.length}{ch.eyebrow ? ` · ${ch.eyebrow}` : ''}</p>
            <h2 className="mt-1 font-serif text-3xl leading-tight">{ch.name}</h2>
            <p className="mt-3 font-serif text-[1.07rem] leading-relaxed text-ink/90">{ch.text}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={ch.href} className="btn-primary">Full story and photos</Link>
              <a href={`https://www.google.com/maps/dir/?api=1&destination=${ch.lat},${ch.lng}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">Directions</a>
              {ch.website && <a href={ch.website} target="_blank" rel="noopener noreferrer" className="btn-ghost">Official website ↗</a>}
            </div>
          </div>
        </article>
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
      {captions && caption && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[66vh] z-30 flex justify-center px-4 sm:bottom-24" aria-live="polite">
          <p className="max-w-xl rounded-lg bg-black/75 px-4 py-2 text-center text-sm text-white" data-testid="guide-caption">{caption}</p>
        </div>
      )}

      {/* Player controls */}
      {step > 0 && (
        <div className="absolute bottom-[calc(62vh+8px)] left-1/2 z-30 -translate-x-1/2 sm:bottom-5" data-testid="guide-controls">
          <div className="flex items-center gap-1 rounded-full bg-black/65 p-1.5 text-white shadow-lg backdrop-blur">
            <button onClick={() => go(step - 1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/15" aria-label="Previous chapter" data-testid="guide-prev">⏮</button>
            {canSpeak && <button onClick={() => setPlaying((p) => !p)} className="grid h-10 w-10 place-items-center rounded-full bg-white/15 hover:bg-white/25" aria-label={playing ? 'Pause narration' : 'Play narration'} data-testid="guide-play">{playing ? '❚❚' : '▶'}</button>}
            <button onClick={() => go(step + 1)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/15" aria-label="Next chapter" data-testid="guide-next">⏭</button>
            {canSpeak && <button onClick={() => setCaptions((c) => !c)} className={`grid h-10 w-10 place-items-center rounded-full text-[11px] font-bold hover:bg-white/15 ${captions ? '' : 'opacity-50'}`} aria-pressed={captions} aria-label="Captions">CC</button>}
          </div>
          {canSpeak && <p className="mt-1 text-center text-[10px] text-white/70 drop-shadow" data-testid="guide-voice">Narration: computer voice{voiceName ? ` (${voiceName.replace(/\s*\(.*\)$/, '')})` : ''}</p>}
          <div className="mx-auto mt-1.5 h-1 w-40 overflow-hidden rounded-full bg-white/25"><div className="h-full bg-white transition-all" style={{ width: `${progress}%` }} /></div>
        </div>
      )}
    </div>
  );
}

function paddingFor() {
  if (typeof window === 'undefined') return undefined;
  return window.innerWidth >= 640 ? { right: 420, left: 60, top: 40, bottom: 40 } : { bottom: Math.round(window.innerHeight * 0.6), top: 40, left: 40, right: 20 };
}
