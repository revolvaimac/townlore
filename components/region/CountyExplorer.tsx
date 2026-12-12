'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl from 'maplibre-gl';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAP_ATTRIBUTION, MAP_STYLE } from '@/lib/site';
import { REGION, REGION_TOWNS } from '@/lib/region';

export type ExplorerPlace = { id: string; name: string; slug: string; lat: number; lng: number; summary: string | null; image: string | null; alt: string | null; cat: string | null };
export type ExplorerTown = {
  slug: string; name: string; tagline: string | null; lat: number; lng: number; zoom: number;
  cover: string | null; steward: { name: string; title: string; photo: string | null } | null; storyCount: number; places: ExplorerPlace[];
};
type Dot = { name: string; lat: number; lng: number; kind: string; live: ExplorerTown | null };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/** Home map: every Bristol County town as a dot. Live towns open into their own points of interest. */
export function CountyExplorer({ towns }: { towns: ExplorerTown[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const placeMarkers = useRef<maplibregl.Marker[]>([]);
  const popup = useRef<maplibregl.Popup | null>(null);
  const [ready, setReady] = useState(false);
  const [sel, setSel] = useState<Dot | null>(null);
  const [hoverPlace, setHoverPlace] = useState<string | null>(null);
  const deepLink = useRef<string | null | undefined>(undefined);
  if (deepLink.current === undefined && typeof window !== 'undefined') deepLink.current = new URLSearchParams(window.location.search).get('town');

  const dots: Dot[] = useMemo(() => REGION_TOWNS.map((t) => {
    const live = towns.find((x) => norm(x.name) === norm(t.name)) || null;
    return { name: t.name, lat: live?.lat ?? t.lat, lng: live?.lng ?? t.lng, kind: t.kind, live };
  }), [towns]);
  const liveCount = dots.filter((d) => d.live).length;

  const fitCounty = useCallback((animate = true) => {
    map.current?.fitBounds(REGION.bounds, { padding: 30, duration: animate ? 1200 : 0 });
  }, []);

  // Map setup with outlines and town dots.
  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({ container: el.current, style: MAP_STYLE, bounds: REGION.bounds, fitBoundsOptions: { padding: 30 }, attributionControl: false, maxZoom: 18, minZoom: 7 });
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: `${MAP_ATTRIBUTION} · Town outlines: US Census Bureau` }), 'bottom-right');
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.current = m;
    m.on('load', async () => {
      try {
        const r = await fetch('/geo/bristol-county-towns.json');
        if (r.ok) {
          const gj = await r.json();
          const liveNames = new Set(towns.map((t) => norm(t.name)));
          gj.features.forEach((f: GeoJSON.Feature) => { (f.properties as Record<string, unknown>).live = liveNames.has(norm(String(f.properties?.name))); });
          m.addSource('towns', { type: 'geojson', data: gj });
          m.addLayer({ id: 'town-fill', type: 'fill', source: 'towns', paint: { 'fill-color': ['case', ['get', 'live'], '#2F5D7C', '#B9CBD6'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, ['case', ['get', 'live'], 0.16, 0.06], 12, ['case', ['get', 'live'], 0.05, 0.02]] } });
          m.addLayer({ id: 'town-line', type: 'line', source: 'towns', paint: { 'line-color': ['case', ['get', 'live'], '#2F5D7C', '#8FA6B5'], 'line-width': ['case', ['get', 'live'], 1.8, 0.8], 'line-opacity': 0.8 } });
        }
      } catch { /* outlines are optional */ }
      setReady(true);
    });
    return () => m.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Town dots (HTML markers so they are keyboard-focusable buttons).
  useEffect(() => {
    const m = map.current; if (!m) return;
    const ms = dots.map((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `county-dot ${d.live ? 'is-live' : 'is-soon'}`;
      b.setAttribute('data-testid', d.live ? 'town-dot-live' : 'town-dot-soon');
      b.setAttribute('aria-label', d.live ? `${d.name}: open, ${d.live.places.length} places` : `${d.name}: coming soon`);
      b.innerHTML = `<span class="county-dot-pin"></span><span class="county-dot-label">${esc(d.name)}${d.live ? `<em>${d.live.places.length} places</em>` : ''}</span>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); setSel(d); });
      return new maplibregl.Marker({ element: b, anchor: 'left', offset: [-8, 0] }).setLngLat([d.lng, d.lat]).addTo(m);
    });
    return () => ms.forEach((x) => x.remove());
  }, [dots]);

  // Selecting a town: fly in and drop its place dots; selecting none: back to county.
  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    placeMarkers.current.forEach((x) => x.remove()); placeMarkers.current = [];
    popup.current?.remove();
    document.querySelectorAll('.county-dot').forEach((n) => n.classList.toggle('is-dim', !!sel?.live));
    if (deepLink.current) return;
    const url = new URL(window.location.href);
    if (sel) url.searchParams.set('town', norm(sel.name)); else url.searchParams.delete('town');
    window.history.replaceState(null, '', url.pathname + url.search);
    if (!sel) { fitCounty(); return; }
    if (!sel.live) { m.flyTo({ center: [sel.lng, sel.lat], zoom: 10.6, duration: 1000 }); return; }
    const t = sel.live;
    const b = new maplibregl.LngLatBounds();
    t.places.forEach((p) => b.extend([p.lng, p.lat]));
    if (t.places.length > 1) m.fitBounds(b, { padding: { top: 80, bottom: 80, left: 80, right: 80 }, maxZoom: 15, duration: 1400 });
    else m.flyTo({ center: [t.lng, t.lat], zoom: t.zoom, duration: 1400 });
    placeMarkers.current = t.places.map((p, i) => {
      // Maplibre positions the marker element with a transform, so the animated dot is an inner span.
      const d = document.createElement('button');
      d.type = 'button'; d.className = 'poi-dot';
      const inner = document.createElement('span'); inner.className = 'poi-dot-in'; inner.style.animationDelay = `${300 + i * 90}ms`; d.appendChild(inner);
      d.setAttribute('aria-label', p.name); d.setAttribute('data-testid', 'poi-dot'); d.dataset.id = p.id;
      d.addEventListener('click', (e) => { e.stopPropagation(); openPlace(t, p); });
      d.addEventListener('mouseenter', () => setHoverPlace(p.id)); d.addEventListener('mouseleave', () => setHoverPlace(null));
      return new maplibregl.Marker({ element: d }).setLngLat([p.lng, p.lat]).addTo(m);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, ready]);

  useEffect(() => {
    document.querySelectorAll<HTMLElement>('.poi-dot').forEach((n) => n.classList.toggle('is-hot', n.dataset.id === hoverPlace));
  }, [hoverPlace]);

  const openPlace = (t: ExplorerTown, p: ExplorerPlace) => {
    const m = map.current; if (!m) return;
    popup.current?.remove();
    const href = `/${t.slug}/places/${p.slug}`;
    const html = `<a href="${esc(href)}" class="poi-pop" data-testid="poi-popup">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.alt || p.name)}" />` : ''}<span class="poi-pop-body">${p.cat ? `<small>${esc(p.cat)}</small>` : ''}<strong>${esc(p.name)}</strong><span class="poi-pop-cta">Open the story →</span></span></a>`;
    popup.current = new maplibregl.Popup({ offset: 14, closeButton: true, maxWidth: '260px', className: 'poi-popup' }).setLngLat([p.lng, p.lat]).setHTML(html).addTo(m);
    m.easeTo({ center: [p.lng, p.lat], duration: 600 });
  };

  // Deep link: /?town=fairhaven
  useEffect(() => {
    if (!ready) return;
    const q = deepLink.current; deepLink.current = null;
    if (q) { const d = dots.find((x) => norm(x.name) === q); if (d) setSel(d); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const live = sel?.live || null;
  return (
    <section className="relative grid border-b border-line bg-ivory lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[420px_1fr]" data-testid="county-explorer">
      <div className="relative order-1 h-[58dvh] lg:order-2 lg:h-full">
        <div className="absolute inset-0"><div ref={el} className="h-full w-full" aria-label={`Map of ${REGION.name}, ${REGION.state}`} data-testid="county-map" /></div>
        {sel && <button type="button" onClick={() => setSel(null)} className="absolute left-3 top-3 z-10 rounded-full bg-paper/95 px-3 py-1.5 text-sm text-ink shadow hover:bg-white" data-testid="county-back">← All of {REGION.name}</button>}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden rounded-full bg-paper/90 px-3 py-1 text-xs text-muted shadow sm:block">
          <span className="mr-3 inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-harbor" />Open on townlore</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-[#8FA6B5] bg-white" />Coming soon</span>
        </div>
      </div>

      <aside className="order-2 overflow-y-auto border-line bg-paper lg:order-1 lg:border-r" data-testid="county-panel">
        {!sel && (
          <div className="p-6 lg:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-harbor">{REGION.name}, {REGION.state}</p>
            <h1 className="mt-3 font-serif text-4xl leading-[1.05] text-ink sm:text-5xl">Pick a town. Find its stories.</h1>
            <p className="mt-4 text-[15px] leading-relaxed text-muted">townlore is a living atlas of local places, told by people who know them. Tap a dot on the map to open a town.</p>
            <h2 className="mt-7 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Open now</h2>
            <ul className="mt-2 space-y-2">
              {dots.filter((d) => d.live).map((d) => (
                <li key={d.name}><button type="button" onClick={() => setSel(d)} className="group flex w-full items-center gap-3 rounded-xl border border-line bg-white p-3 text-left hover:border-harbor" data-testid="town-open">
                  {d.live!.cover ? <img src={d.live!.cover} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <span className="h-14 w-14 rounded-lg bg-sand" />}
                  <span className="flex-1"><span className="block font-serif text-xl text-ink group-hover:text-harbor">{d.name}</span><span className="text-xs text-muted">{d.live!.places.length} places{d.live!.storyCount ? ` · ${d.live!.storyCount} ${d.live!.storyCount === 1 ? 'story' : 'stories'}` : ''}{d.live!.steward ? ` · guide ${d.live!.steward.name}` : ''}</span></span>
                  <span className="text-harbor">→</span>
                </button></li>
              ))}
            </ul>
            <h2 className="mt-7 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Coming soon ({dots.length - liveCount})</h2>
            <ul className="mt-2 flex flex-wrap gap-1.5" data-testid="soon-list">
              {dots.filter((d) => !d.live).map((d) => (
                <li key={d.name}><button type="button" onClick={() => setSel(d)} className="rounded-full border border-dashed border-line px-2.5 py-1 text-xs text-muted hover:border-harbor hover:text-ink">{d.name}</button></li>
              ))}
            </ul>
            <p className="mt-6 text-[11px] leading-relaxed text-muted">All {dots.length} cities and towns of {REGION.name}. {REGION.source}</p>
          </div>
        )}

        {sel && !live && (
          <div className="p-6 lg:p-8" data-testid="town-soon">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted">{REGION.name} · {sel.kind}</p>
            <h1 className="mt-3 font-serif text-4xl text-ink">{sel.name}</h1>
            <p className="mt-3 inline-block rounded-full border border-dashed border-line px-3 py-1 text-sm text-muted">Coming soon</p>
            <p className="mt-4 text-[15px] leading-relaxed text-muted">townlore hasn’t opened in {sel.name} yet. Each town opens when a local guide has written up its places.</p>
            <button type="button" onClick={() => setSel(null)} className="btn-ghost mt-6">← Back to all towns</button>
          </div>
        )}

        {live && (
          <div data-testid="town-live">
            {live.cover && <img src={live.cover} alt={`${live.name}`} className="aspect-[16/9] w-full object-cover" />}
            <div className="p-6 lg:p-7">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-harbor">{REGION.name} · open on townlore</p>
              <h1 className="mt-2 font-serif text-4xl text-ink">{live.name}</h1>
              {live.tagline && <p className="mt-1 font-serif italic text-muted">{live.tagline}</p>}
              {live.steward && (
                <Link href={`/${live.slug}/steward`} className="mt-4 flex w-fit items-center gap-3 rounded-full border border-line bg-white py-1 pl-1 pr-4 hover:border-harbor" data-testid="town-steward">
                  {live.steward.photo ? <img src={live.steward.photo} alt={`${live.steward.name}, ${live.steward.title}`} className="h-9 w-9 rounded-full object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-harbor text-xs text-white">{live.steward.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2)}</span>}
                  <span className="text-sm"><span className="block text-[10px] uppercase tracking-[0.16em] text-muted">Your guide</span>{live.steward.name}</span>
                </Link>
              )}
              <div className="mt-5 grid grid-cols-2 gap-2">
                <Link href={`/${live.slug}`} className="btn-primary justify-center text-center" data-testid="town-explore">Explore the map</Link>
                <Link href={`/${live.slug}/guide`} className="btn-ghost justify-center text-center" data-testid="town-tour">▶ Guided tour</Link>
              </div>
              <h2 className="mt-7 text-xs font-semibold uppercase tracking-[0.16em] text-muted">{live.places.length} places on the map</h2>
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white" data-testid="town-places">
                {live.places.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => openPlace(live, p)} onMouseEnter={() => setHoverPlace(p.id)} onMouseLeave={() => setHoverPlace(null)}
                      className={`flex w-full items-center gap-3 p-2.5 text-left hover:bg-sand/50 ${hoverPlace === p.id ? 'bg-sand/50' : ''}`} data-testid="town-place">
                      {p.image ? <img src={p.image} alt="" className="h-11 w-11 rounded-md object-cover" /> : <span className="h-11 w-11 rounded-md bg-sand" />}
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium text-ink">{p.name}</span>{p.cat && <span className="text-xs text-muted">{p.cat}</span>}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </aside>
    </section>
  );
}
