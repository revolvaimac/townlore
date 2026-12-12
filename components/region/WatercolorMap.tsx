'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ART_SIZE, ART_TOWNS } from '@/lib/county-art';
import { REGION, REGION_TOWNS } from '@/lib/region';
import type { ExplorerTown } from './CountyExplorer';

const ART_SRC = '/art/bristol-county-watercolor.jpg';
const BRUSH = 74; // brush radius in artwork pixels
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

type Town = { name: string; kind: string; d: string; label: [number, number]; path: Path2D | null; live: ExplorerTown | null };

/**
 * Home page: Denis's watercolor map of Bristol County. It starts in black and white; the pointer paints colour back in
 * wherever it moves, and choosing a town floods that town with colour. Fairhaven (or any town with published places)
 * opens; the rest are "coming soon". The painted regions are hand-traced hotspots (lib/county-art.ts).
 */
export function WatercolorMap({ towns }: { towns: ExplorerTown[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const img = useRef<{ gray: HTMLCanvasElement; color: HTMLImageElement } | null>(null);
  const paint = useRef<HTMLCanvasElement | null>(null); // persistent brush strokes (alpha mask)
  const scratch = useRef<{ mask: HTMLCanvasElement; tmp: HTMLCanvasElement } | null>(null);
  const fills = useRef<Record<string, number>>({}); // town -> current colour amount 0..1
  const targets = useRef<Record<string, number>>({});
  const frame = useRef<number | null>(null);
  const reduce = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [allColor, setAllColor] = useState(false);
  const [painted, setPainted] = useState(false);

  const list: Town[] = useMemo(() => ART_TOWNS.map((a) => {
    const r = REGION_TOWNS.find((t) => norm(t.name) === norm(a.name));
    const live = towns.find((t) => norm(t.name) === norm(a.name)) || null;
    return { name: a.name, kind: r?.kind || 'town', d: a.d, label: a.label, path: typeof Path2D !== 'undefined' ? new Path2D(a.d) : null, live };
  }), [towns]);
  const byName = useMemo(() => Object.fromEntries(list.map((t) => [t.name, t])), [list]);
  const liveTowns = list.filter((t) => t.live);
  const soonTowns = list.filter((t) => !t.live).sort((a, b) => a.name.localeCompare(b.name));
  const chosen = sel ? byName[sel] : null;

  // Compose: grey artwork, then the colour artwork through (brush strokes + town fills).
  const draw = useCallback(() => {
    frame.current = null;
    const c = canvas.current, a = img.current, p = paint.current, s = scratch.current;
    if (!c || !a || !p || !s) return;
    const { w, h } = ART_SIZE;
    let animating = false;
    for (const t of list) {
      const cur = fills.current[t.name] || 0, tgt = targets.current[t.name] || 0;
      if (Math.abs(cur - tgt) > 0.01) { fills.current[t.name] = reduce.current ? tgt : cur + (tgt - cur) * 0.18; animating = true; }
      else fills.current[t.name] = tgt;
    }
    const m = s.mask.getContext('2d')!;
    m.clearRect(0, 0, w, h);
    m.drawImage(p, 0, 0);
    for (const t of list) {
      const f = fills.current[t.name];
      if (f > 0.001 && t.path) { m.globalAlpha = f; m.fillStyle = '#000'; m.fill(t.path); }
    }
    m.globalAlpha = 1;
    const ctx = c.getContext('2d')!;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(a.gray, 0, 0);
    const tc = s.tmp.getContext('2d')!;
    tc.globalCompositeOperation = 'source-over';
    tc.clearRect(0, 0, w, h);
    tc.drawImage(a.color, 0, 0, w, h);
    tc.globalCompositeOperation = 'destination-in';
    tc.drawImage(s.mask, 0, 0);
    ctx.drawImage(s.tmp, 0, 0);
    if (animating) frame.current = requestAnimationFrame(draw);
  }, [list]);
  const redraw = useCallback(() => { if (frame.current == null) frame.current = requestAnimationFrame(draw); }, [draw]);

  useEffect(() => {
    reduce.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { w, h } = ART_SIZE;
    const mk = () => { const x = document.createElement('canvas'); x.width = w; x.height = h; return x; };
    paint.current = mk(); scratch.current = { mask: mk(), tmp: mk() };
    const color = new Image();
    color.decoding = 'async';
    color.onload = () => {
      const gray = mk(); const g = gray.getContext('2d')!;
      g.drawImage(color, 0, 0, w, h);
      const data = g.getImageData(0, 0, w, h); const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const y = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        px[i] = px[i + 1] = px[i + 2] = y;
      }
      g.putImageData(data, 0, 0);
      img.current = { gray, color };
      setLoaded(true);
      redraw();
    };
    color.src = ART_SRC;
    // On phones the map is wider than the screen: start with the middle of the county in view.
    const sc = scroller.current;
    if (sc && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
    return () => { if (frame.current != null) cancelAnimationFrame(frame.current); };
  }, [redraw]);

  // Targets: chosen town fully coloured, hovered town mostly, "colour everything" fills all.
  useEffect(() => {
    for (const t of list) targets.current[t.name] = allColor || t.name === sel ? 1 : t.name === hover ? 0.85 : 0;
    redraw();
  }, [list, sel, hover, allColor, redraw]);

  const toArt = (e: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * ART_SIZE.w, ((e.clientY - r.top) / r.height) * ART_SIZE.h] as const;
  };
  const brush = (x: number, y: number, strength: number) => {
    const p = paint.current; if (!p) return;
    const g = p.getContext('2d')!;
    const grd = g.createRadialGradient(x, y, 0, x, y, BRUSH);
    grd.addColorStop(0, `rgba(0,0,0,${strength})`); grd.addColorStop(0.55, `rgba(0,0,0,${strength * 0.6})`); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, BRUSH, 0, Math.PI * 2); g.fill();
    if (!painted) setPainted(true);
    redraw();
  };
  const townAt = (x: number, y: number) => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return null;
    return list.find((t) => t.path && ctx.isPointInPath(t.path, x, y)) || null;
  };

  const onMove = (e: React.PointerEvent) => {
    if (!loaded) return;
    const [x, y] = toArt(e);
    brush(x, y, e.pointerType === 'mouse' ? 0.22 : 0.35);
    if (e.pointerType === 'mouse') setHover(townAt(x, y)?.name || null);
  };
  const onClick = (e: React.MouseEvent) => {
    if (!loaded) return;
    const [x, y] = toArt(e);
    brush(x, y, 0.9);
    const t = townAt(x, y);
    if (t) choose(t.name, false);
  };
  const choose = (name: string, scrollIntoView: boolean) => {
    setSel(name);
    if (scrollIntoView) {
      const t = byName[name]; const sc = scroller.current; const c = canvas.current;
      if (t && sc && c && sc.scrollWidth > sc.clientWidth) {
        const x = (t.label[0] / ART_SIZE.w) * c.clientWidth;
        sc.scrollTo({ left: Math.max(0, x - sc.clientWidth / 2), behavior: reduce.current ? 'auto' : 'smooth' });
      }
    }
    requestAnimationFrame(() => document.getElementById('wc-panel')?.focus({ preventScroll: true }));
  };

  return (
    <section className="border-b border-line bg-[#f7efe3]" aria-label={`Map of ${REGION.name}`}>
      <div className="mx-auto grid max-w-[1600px] lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="relative">
          <div ref={scroller} className="overflow-x-auto overscroll-x-contain" data-testid="wc-scroller">
            <div className="relative w-[max(100%,calc(64svh*1.5))] lg:w-full">
              {/* The painting itself, in black and white, is in the page from the start (no scripts needed). */}
              <img src={ART_SRC} width={ART_SIZE.w} height={ART_SIZE.h} className="block h-auto w-full select-none" style={{ filter: 'grayscale(1)' }} draggable={false}
                alt={`Illustrated watercolor map of the ${list.length} cities and towns of ${REGION.name}, Massachusetts, shown in black and white. Use the town list to open a town.`}
                data-testid="wc-image" />
              {/* Once scripts load, the canvas takes over on top of it and paints colour back in. */}
              <canvas ref={canvas} width={ART_SIZE.w} height={ART_SIZE.h} onPointerMove={onMove} onPointerLeave={() => setHover(null)} onClick={onClick}
                className={`absolute inset-0 block h-full w-full cursor-crosshair select-none ${loaded ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
                style={{ touchAction: 'pan-x pan-y' }} aria-hidden="true"
                data-testid="wc-canvas" data-loaded={loaded ? '1' : '0'} />
              {/* Outline of the hovered or chosen town, drawn over the painting */}
              <svg viewBox={`0 0 ${ART_SIZE.w} ${ART_SIZE.h}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                {list.map((t) => (t.name === sel || t.name === hover) && (
                  <path key={t.name} d={t.d} fill="none" stroke={t.live ? '#1f5f7a' : '#3b3b3b'} strokeWidth={t.name === sel ? 5 : 3}
                    strokeDasharray={t.live ? undefined : '10 8'} strokeLinejoin="round" data-testid="wc-outline" data-town={t.name} />
                ))}
              </svg>
            </div>
          </div>
          <div className="pointer-events-none absolute left-3 top-3 max-w-[70%] rounded-full bg-white/85 px-3 py-1.5 text-xs text-ink shadow-sm backdrop-blur transition-opacity duration-500 sm:text-sm"
            style={{ opacity: painted || sel ? 0 : 1 }} data-testid="wc-hint">
            <span className="hidden sm:inline">Move across the map to bring it into colour. Click a town to open it.</span>{' '}
            <span className="sm:hidden">Tap a town to bring it into colour. Swipe to see the whole county.</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px] text-muted">
            <span>Illustrated map, not to scale. <Link href="/county" className="underline hover:text-ink" data-testid="wc-accurate">See the accurate county map</Link></span>
            <button type="button" onClick={() => setAllColor((v) => !v)} aria-pressed={allColor} className="rounded-full border border-line bg-white px-3 py-1 text-ink hover:border-harbor" data-testid="wc-color-all">
              {allColor ? 'Back to black and white' : 'Show it all in colour'}
            </button>
          </div>
        </div>

        <aside id="wc-panel" tabIndex={-1} className="border-t border-line bg-paper outline-none lg:border-l lg:border-t-0" data-testid="wc-panel" aria-live="polite">
          {!chosen && (
            <div className="p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-harbor">{REGION.name}, Massachusetts</p>
              <h1 className="mt-2 font-serif text-3xl leading-tight text-ink">Pick a town. Find its stories.</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">townlore is a living atlas of local places, told by people who know them.</p>
              <h2 className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Open now</h2>
              <ul className="mt-2 space-y-2">
                {liveTowns.map((t) => (
                  <li key={t.name}><button type="button" onClick={() => choose(t.name, true)} onMouseEnter={() => setHover(t.name)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(t.name)} onBlur={() => setHover(null)}
                    aria-label={`${t.name}, open now: ${t.live!.places.length} places${t.live!.steward ? `, guide ${t.live!.steward.name}` : ''}. Show its card.`}
                    className="group flex w-full items-center gap-3 rounded-xl border border-line bg-white p-3 text-left hover:border-harbor" data-testid="wc-town-btn" data-live="1">
                    {t.live!.cover ? <img src={t.live!.cover} alt={`Photo of ${t.name}`} className="h-12 w-12 rounded-lg object-cover" /> : <span className="h-12 w-12 rounded-lg bg-sand" />}
                    <span className="flex-1"><span className="block font-serif text-xl text-ink group-hover:text-harbor">{t.name}</span><span className="text-xs text-muted">{t.live!.places.length} places{t.live!.steward ? ` · guide ${t.live!.steward.name}` : ''}</span></span>
                    <span className="text-harbor" aria-hidden="true">→</span>
                  </button>
                  <span className="mt-1.5 flex gap-3 pl-1 text-sm">
                    <Link href={`/${t.live!.slug}`} className="text-harbor underline-offset-2 hover:underline" data-testid="wc-quick-open">Open {t.name}</Link>
                    <Link href={`/${t.live!.slug}/guide`} className="text-harbor underline-offset-2 hover:underline">▶ Guided tour</Link>
                  </span></li>
                ))}
              </ul>
              <h2 className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Coming soon ({soonTowns.length})</h2>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {soonTowns.map((t) => (
                  <li key={t.name}><button type="button" onClick={() => choose(t.name, true)} onMouseEnter={() => setHover(t.name)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(t.name)} onBlur={() => setHover(null)}
                    aria-label={`${t.name}, coming soon`} className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-muted hover:border-harbor hover:text-ink" data-testid="wc-town-btn" data-live="0">{t.name}</button></li>
                ))}
              </ul>
              <p className="mt-6 text-[11px] leading-relaxed text-muted">All {list.length} cities and towns of {REGION.name}. {REGION.source}</p>
            </div>
          )}

          {chosen && !chosen.live && (
            <div className="p-6" data-testid="wc-soon">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">{REGION.name} · {chosen.kind}</p>
              <h1 className="mt-2 font-serif text-4xl text-ink">{chosen.name}</h1>
              <p className="mt-3 inline-block rounded-full border border-dashed border-line px-3 py-1 text-sm text-muted">Coming soon</p>
              <p className="mt-4 text-[15px] leading-relaxed text-muted">townlore hasn’t opened in {chosen.name} yet. Each town opens when a local guide has written up its places.</p>
              {liveTowns[0] && <button type="button" onClick={() => choose(liveTowns[0].name, true)} className="btn-primary mt-5">Visit {liveTowns[0].name}, open now</button>}
              <button type="button" onClick={() => setSel(null)} className="btn-ghost mt-3 block">← All towns</button>
            </div>
          )}

          {chosen?.live && (() => {
            const live = chosen.live!;
            return (
              <div data-testid="wc-live">
                {live.cover && <img src={live.cover} alt={live.name} className="aspect-[16/9] w-full object-cover" />}
                <div className="p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-harbor">{REGION.name} · open on townlore</p>
                  <h1 className="mt-2 font-serif text-4xl text-ink">{live.name}</h1>
                  {live.tagline && <p className="mt-1 font-serif italic text-muted">{live.tagline}</p>}
                  {live.steward && (
                    <Link href={`/${live.slug}/steward`} className="mt-4 flex w-fit items-center gap-3 rounded-full border border-line bg-white py-1 pl-1 pr-4 hover:border-harbor">
                      {live.steward.photo ? <img src={live.steward.photo} alt={`${live.steward.name}, ${live.steward.title}`} className="h-9 w-9 rounded-full object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-harbor text-xs text-white">{live.steward.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2)}</span>}
                      <span className="text-sm"><span className="block text-[10px] uppercase tracking-[0.16em] text-muted">Your guide</span>{live.steward.name}</span>
                    </Link>
                  )}
                  <div className="mt-5 grid grid-cols-2 gap-2">
                    <Link href={`/${live.slug}`} className="btn-primary justify-center text-center" data-testid="wc-open">Open {live.name}</Link>
                    <Link href={`/${live.slug}/guide`} className="btn-ghost justify-center text-center" data-testid="wc-tour">▶ Guided tour</Link>
                  </div>
                  <h2 className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-muted">{live.places.length} places{live.storyCount ? ` · ${live.storyCount} ${live.storyCount === 1 ? 'story' : 'stories'}` : ''}</h2>
                  <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white">
                    {live.places.map((p) => (
                      <li key={p.id}><Link href={`/${live.slug}/places/${p.slug}`} className="flex items-center gap-3 p-2.5 hover:bg-sand/50" data-testid="wc-place">
                        {p.image ? <img src={p.image} alt={p.alt || p.name} className="h-10 w-10 rounded-md object-cover" /> : <span className="h-10 w-10 rounded-md bg-sand" />}
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium text-ink">{p.name}</span>{p.cat && <span className="text-xs text-muted">{p.cat}</span>}</span>
                      </Link></li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => setSel(null)} className="btn-ghost mt-4">← All towns</button>
                </div>
              </div>
            );
          })()}
        </aside>
      </div>
    </section>
  );
}
