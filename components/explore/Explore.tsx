'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl, { type GeoJSONSource, type Map as MLMap } from 'maplibre-gl';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { markerSvg } from '@/lib/icons';
import { StreetView } from '@/components/public/StreetView';
import { StewardCard } from '@/components/public/Steward';
import { ShareBar } from '@/components/public/ShareBar';
import { MAP_ATTRIBUTION, MAP_STYLE } from '@/lib/site';
import type { Category, Community, Neighborhood, Place, Story } from '@/lib/types';

type Props = {
  community: Community;
  categories: Category[];
  neighborhoods: Neighborhood[];
  places: Place[];
  stories: Story[];
  initialPlace?: string | null;
  initialQuery?: string | null;
  initialZoom?: number | null;
};

type Sheet = 'peek' | 'half' | 'full';

function distanceKm(a: [number, number], b: [number, number]) {
  const R = 6371, toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]), dLng = toRad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function bboxOf(geom: GeoJSON.Geometry): [[number, number], [number, number]] | null {
  let w = 180, s = 90, e = -180, n = -90;
  const walk = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number') {
      const [x, y] = c as number[];
      w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
    } else if (Array.isArray(c)) c.forEach(walk);
  };
  if ('coordinates' in geom) walk(geom.coordinates);
  return w <= e ? [[w, s], [e, n]] : null;
}

export default function Explore({ community, categories, neighborhoods, places, stories, initialPlace, initialQuery, initialZoom }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const initialZoomUsed = useRef(false);
  const homeBounds = useRef<[[number, number], [number, number]] | null>(null);
  const userMarker = useRef<maplibregl.Marker | null>(null);

  const [ready, setReady] = useState(false);
  const [active, setActive] = useState<Set<string>>(new Set());
  const [selectedSlug, setSelectedSlug] = useState<string | null>(initialPlace || null);
  const [selectedNb, setSelectedNb] = useState<string | null>(null);
  const [query, setQuery] = useState(initialQuery || '');
  const [view, setView] = useState<'map' | 'list'>('map');
  const [sheet, setSheet] = useState<Sheet>(initialPlace ? 'half' : 'peek');
  const [me, setMe] = useState<[number, number] | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);

  const catById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const nbById = useMemo(() => Object.fromEntries(neighborhoods.map((n) => [n.id, n])), [neighborhoods]);
  const usedCats = useMemo(() => categories.filter((c) => places.some((p) => p.category_id === c.id)), [categories, places]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = places.filter((p) => (active.size === 0 || (p.category_id && active.has(p.category_id)))
      && (!selectedNb || p.neighborhood_id === selectedNb)
      && (!q || p.name.toLowerCase().includes(q) || (p.address || '').toLowerCase().includes(q) || (p.summary || '').toLowerCase().includes(q) || (p.tags || []).some((tg) => tg.includes(q.replace(/^#/, '')))));
    if (me) list = [...list].sort((a, b) => distanceKm(me, [a.lng!, a.lat!]) - distanceKm(me, [b.lng!, b.lat!]));
    return list;
  }, [places, active, selectedNb, query, me]);

  const selected = useMemo(() => places.find((p) => p.slug === selectedSlug) || null, [places, selectedSlug]);
  const placeStories = useMemo(() => selected ? stories.filter((s) => s.story_places?.some((sp) => sp.place_id === selected.id)) : [], [selected, stories]);
  const related = useMemo(() => {
    if (!selected) return [];
    return places.filter((p) => p.id !== selected.id)
      .map((p) => ({ p, d: distanceKm([selected.lng!, selected.lat!], [p.lng!, p.lat!]) + (p.category_id === selected.category_id ? -0.3 : 0) }))
      .sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.p);
  }, [selected, places]);

  // ---- URL state: shareable, permanent links to selected points --------------------------------
  useEffect(() => {
    const url = new URL(window.location.href);
    if (selectedSlug) url.searchParams.set('place', selectedSlug); else url.searchParams.delete('place');
    if (active.size) url.searchParams.set('c', [...active].map((id) => catById[id]?.slug).filter(Boolean).join(',')); else url.searchParams.delete('c');
    if (query.trim()) url.searchParams.set('q', query.trim()); else url.searchParams.delete('q');
    if (initialZoomUsed.current) url.searchParams.delete('z');
    window.history.replaceState(null, '', url.toString());
  }, [selectedSlug, active, catById, query]);

  useEffect(() => {
    const c = new URL(window.location.href).searchParams.get('c');
    if (c) {
      const slugs = new Set(c.split(','));
      setActive(new Set(categories.filter((x) => slugs.has(x.slug)).map((x) => x.id)));
    }
  }, [categories]);

  // ---- Map setup -------------------------------------------------------------------------------
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapEl.current,
      style: MAP_STYLE,
      center: [community.center_lng, community.center_lat],
      zoom: community.default_zoom,
      maxBounds: community.max_bounds || undefined,
      maxZoom: 19.5,
      attributionControl: false,
      cooperativeGestures: false,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: MAP_ATTRIBUTION }), 'bottom-left');
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');

    map.on('load', async () => {
      // Coastal palette over the positron base: ivory land, blue-gray water, muted roads.
      for (const layer of map.getStyle().layers || []) {
        try {
          if (layer.id === 'background') map.setPaintProperty(layer.id, 'background-color', '#F4EFE4');
          else if (layer.type === 'fill' && /water/.test(layer.id)) map.setPaintProperty(layer.id, 'fill-color', '#C5D5DE');
          else if (layer.type === 'fill' && /park|wood|grass|landcover/.test(layer.id)) map.setPaintProperty(layer.id, 'fill-color', '#E3E6D3');
          else if (layer.type === 'line' && /waterway/.test(layer.id)) map.setPaintProperty(layer.id, 'line-color', '#C5D5DE');
        } catch { /* layer may not support property */ }
      }

      // Marker artwork per category (shape glyph + color), normal and selected.
      const load = (name: string, svg: string, size: number) => new Promise<void>((resolve) => {
        const img = new Image(size, size);
        img.onload = () => { if (!map.hasImage(name)) map.addImage(name, img, { pixelRatio: 2 }); resolve(); };
        img.onerror = () => resolve();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
      await Promise.all([
        ...categories.flatMap((c) => [load(`m-${c.id}`, markerSvg(c.icon, c.color, 68), 68), load(`s-${c.id}`, markerSvg(c.icon, c.color, 84, true), 84)]),
        load('m-default', markerSvg('pin', '#2F5D7C', 68), 68), load('s-default', markerSvg('pin', '#2F5D7C', 84, true), 84),
      ]);

      map.addSource('boundary', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'boundary-line', type: 'line', source: 'boundary', paint: { 'line-color': '#2F5D7C', 'line-width': 1.6, 'line-dasharray': [3, 2], 'line-opacity': 0.8 } });

      map.addSource('nbs', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'nb-fill', type: 'fill', source: 'nbs', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['case', ['boolean', ['feature-state', 'sel'], false], 0.38, 0.16] } });
      map.addLayer({ id: 'nb-line', type: 'line', source: 'nbs', paint: { 'line-color': ['get', 'color'], 'line-width': ['case', ['boolean', ['feature-state', 'sel'], false], 2.4, 1], 'line-opacity': 0.9 } });
      map.addLayer({ id: 'nb-label', type: 'symbol', source: 'nbs', layout: { 'text-field': ['get', 'name'], 'text-size': 12, 'text-font': ['Noto Sans Italic'], 'text-letter-spacing': 0.06 }, paint: { 'text-color': '#4A5A66', 'text-halo-color': '#F7F3EA', 'text-halo-width': 1.4 } });

      map.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 38, clusterMaxZoom: 14 });
      map.addLayer({ id: 'clusters', type: 'circle', source: 'places', filter: ['has', 'point_count'], paint: { 'circle-color': '#2F5D7C', 'circle-radius': ['step', ['get', 'point_count'], 15, 5, 19, 15, 23], 'circle-stroke-color': '#FBF8F2', 'circle-stroke-width': 2.5 } });
      map.addLayer({ id: 'cluster-count', type: 'symbol', source: 'places', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12, 'text-font': ['Noto Sans Bold'] }, paint: { 'text-color': '#fff' } });
      map.addLayer({ id: 'points', type: 'symbol', source: 'places', filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['get', 'img'], 'icon-allow-overlap': true, 'icon-size': 1 } });
      map.addSource('selected', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'selected', type: 'symbol', source: 'selected', layout: { 'icon-image': ['get', 'img'], 'icon-allow-overlap': true } });

      map.on('click', 'clusters', async (e) => {
        const f = e.features?.[0]; if (!f) return;
        const src = map.getSource('places') as GeoJSONSource;
        const zoom = await src.getClusterExpansionZoom(f.properties!.cluster_id as number);
        map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom });
      });
      map.on('click', 'points', (e) => { const slug = e.features?.[0]?.properties?.slug as string; if (slug) { setSelectedSlug(slug); setSheet('half'); } });
      map.on('click', 'nb-fill', (e) => {
        if (map.queryRenderedFeatures(e.point, { layers: ['points', 'clusters'] }).length) return;
        const id = e.features?.[0]?.properties?.id as string; if (id) setSelectedNb((cur) => (cur === id ? null : id));
      });
      for (const l of ['clusters', 'points', 'nb-fill']) {
        map.on('mouseenter', l, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', l, () => { map.getCanvas().style.cursor = ''; });
      }

      // Official municipal boundary (OpenStreetMap), distinguished from editorial neighborhood areas.
      try {
        let geom = community.boundary_geojson;
        if (!geom) {
          const r = await fetch(`/api/boundary/${community.slug}`);
          if (r.ok) geom = (await r.json()).geometry;
        }
        if (geom) {
          (map.getSource('boundary') as GeoJSONSource).setData({ type: 'Feature', properties: {}, geometry: geom });
          const bb = bboxOf(geom);
          if (bb) { homeBounds.current = bb; if (!initialPlace) map.fitBounds(bb, { padding: 30, duration: 0 }); }
        }
      } catch { /* boundary is decorative; map still works */ }
      setReady(true);
    });

    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Sync data into map ------------------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return;
    const img = (p: Place, sel: boolean) => `${sel ? 's' : 'm'}-${p.category_id && catById[p.category_id] ? p.category_id : 'default'}`;
    (map.getSource('places') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: visible.filter((p) => p.slug !== selectedSlug).map((p) => ({ type: 'Feature', properties: { slug: p.slug, img: img(p, false) }, geometry: { type: 'Point', coordinates: [p.lng!, p.lat!] } })),
    });
    (map.getSource('selected') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: selected ? [{ type: 'Feature', properties: { slug: selected.slug, img: img(selected, true) }, geometry: { type: 'Point', coordinates: [selected.lng!, selected.lat!] } }] : [],
    });
  }, [visible, selected, selectedSlug, ready, catById]);

  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return;
    const feats = neighborhoods.filter((n) => n.geojson).map((n, i) => ({ type: 'Feature' as const, id: i + 1, properties: { id: n.id, name: n.name, color: n.color }, geometry: n.geojson! }));
    (map.getSource('nbs') as GeoJSONSource).setData({ type: 'FeatureCollection', features: feats });
    feats.forEach((f) => map.setFeatureState({ source: 'nbs', id: f.id }, { sel: f.properties.id === selectedNb }));
    const nb = selectedNb ? nbById[selectedNb] : null;
    if (nb?.geojson) { const bb = bboxOf(nb.geojson); if (bb) map.fitBounds(bb, { padding: 60, maxZoom: 15.5 }); }
  }, [neighborhoods, selectedNb, ready, nbById]);

  useEffect(() => {
    const map = mapRef.current; if (!map || !ready || !selected) return;
    const desktop = window.matchMedia('(min-width: 1024px)').matches;
    map.easeTo({ center: [selected.lng!, selected.lat!], zoom: Math.max(map.getZoom(), initialZoomUsed.current ? 15 : Math.min(initialZoom || 15, 19)), padding: desktop ? { top: 0, bottom: 0, left: 0, right: 0 } : { top: 0, bottom: window.innerHeight * 0.45, left: 0, right: 0 }, duration: 700 });
    initialZoomUsed.current = true;
  }, [selected, ready]);

  // ---- Actions ---------------------------------------------------------------------------------
  const toggleCat = (id: string) => setActive((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const resetView = useCallback(() => {
    setSelectedSlug(null); setSelectedNb(null); setActive(new Set()); setQuery('');
    const map = mapRef.current; if (!map) return;
    if (homeBounds.current) map.fitBounds(homeBounds.current, { padding: 30 }); else map.easeTo({ center: [community.center_lng, community.center_lat], zoom: community.default_zoom });
  }, [community]);

  const locate = () => {
    setLocError(null);
    if (!('geolocation' in navigator)) { setLocError('Location is not available on this device.'); return; }
    navigator.geolocation.getCurrentPosition((pos) => {
      const ll: [number, number] = [pos.coords.longitude, pos.coords.latitude];
      setMe(ll);
      const map = mapRef.current; if (!map) return;
      if (!userMarker.current) {
        const el = document.createElement('div');
        el.className = 'h-4 w-4 rounded-full border-2 border-white bg-[#2563eb] shadow-[0_0_0_6px_rgba(37,99,235,.2)]';
        el.setAttribute('aria-label', 'Your location');
        userMarker.current = new maplibregl.Marker({ element: el });
      }
      userMarker.current.setLngLat(ll).addTo(map);
      map.easeTo({ center: ll, zoom: Math.max(map.getZoom(), 14.5) });
    }, () => setLocError('We could not get your location. Check your browser permission.'), { enableHighAccuracy: true, timeout: 10000 });
  };

  const streetLevel = (p: Place) => mapRef.current?.flyTo({ center: [p.lng!, p.lat!], zoom: 18.5, duration: 1200 });


  const directions = (p: Place) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  const featured = stories.find((s) => s.is_featured) || stories[0];

  // ---- Panel content ---------------------------------------------------------------------------
  const PlaceCard = ({ p }: { p: Place }) => {
    const c = p.category_id ? catById[p.category_id] : null;
    return (
      <li>
        <button onClick={() => { setSelectedSlug(p.slug); setSheet('half'); setView('map'); }} className="flex w-full items-start gap-3 rounded-lg p-2 text-left hover:bg-sand/60" data-testid="place-card">
          {p.featured_image_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.featured_image_url} alt="" loading="lazy" className="h-14 w-20 shrink-0 rounded-md object-cover" data-testid="card-photo" />
            : <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-white" style={{ background: c?.color || '#2F5D7C' }}><Icon name={c?.icon || 'pin'} size={17} /></span>}
          <span className="min-w-0">
            <span className="block font-serif text-[1.05rem] leading-snug text-ink">{p.name}</span>
            <span className="block text-xs text-muted">{c?.name}{p.neighborhood_id && nbById[p.neighborhood_id] ? ` · ${nbById[p.neighborhood_id].name}` : ''}{me ? ` · ${(distanceKm(me, [p.lng!, p.lat!]) * 0.621).toFixed(1)} mi` : ''}</span>
          </span>
        </button>
      </li>
    );
  };

  const Overview = (
    <div className="space-y-6 p-5">
      <div>
        <p className="text-xs font-semibold tracking-[0.18em] text-harbor">townlore {community.name}</p>
        <h1 className="mt-1 font-serif text-[2rem] leading-tight text-ink">Discover {community.name}</h1>
        {community.tagline && <p className="mt-2 font-serif text-lg italic text-muted">{community.tagline}</p>}
        {community.intro && <p className="mt-3 text-[15px] leading-relaxed text-ink/85">{community.intro}</p>}
        <Link href={`/${community.slug}/guide`} className="mt-4 flex items-center gap-3 rounded-xl bg-ink p-4 text-white hover:bg-harborDark" data-testid="overview-guide">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-lg">▶</span>
          <span><span className="block font-serif text-lg">Take the guided tour</span><span className="text-sm text-white/75">Fly stop to stop with photos, street level and narration</span></span>
        </Link>
        {community.curator_name && <div className="mt-4"><StewardCard c={community} /></div>}
      </div>
      {featured && (
        <Link href={`/${community.slug}/stories/${featured.slug}`} className="block rounded-xl border border-line bg-paper p-4 transition hover:border-harbor">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brick">Featured story</p>
          <p className="mt-1 font-serif text-xl leading-snug text-ink">{featured.title}</p>
          {featured.summary && <p className="mt-1 text-sm text-muted">{featured.summary}</p>}
        </Link>
      )}
      <section>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-serif text-lg">{me ? 'Nearby' : 'Places to discover'}</h2>
          <span className="text-xs text-muted">{visible.length} of {places.length}</span>
        </div>
        {visible.length ? <ul className="space-y-0.5">{visible.map((p) => <PlaceCard key={p.id} p={p} />)}</ul>
          : <p className="text-sm text-muted">No places match these filters yet.</p>}
      </section>
      {neighborhoods.length > 0 && (
        <section>
          <h2 className="mb-2 font-serif text-lg">Neighborhoods</h2>
          <div className="flex flex-wrap gap-2">
            {neighborhoods.map((n) => (
              <button key={n.id} className="chip" aria-pressed={selectedNb === n.id} onClick={() => setSelectedNb(selectedNb === n.id ? null : n.id)}>{n.name}</button>
            ))}
          </div>
          {selectedNb && <p className="mt-2 text-xs text-muted">{nbById[selectedNb]?.is_official ? 'Official boundary.' : (nbById[selectedNb]?.boundary_note || 'Approximate community area.')} <Link href={`/${community.slug}/areas/${nbById[selectedNb]?.slug}`} className="text-harbor hover:underline" data-testid="area-page-link">Open {nbById[selectedNb]?.name}: places, questions and ratings →</Link></p>}
        </section>
      )}
      {stories.length > 1 && (
        <section>
          <h2 className="mb-2 font-serif text-lg">Recent stories</h2>
          <ul className="space-y-2">{stories.slice(0, 5).map((s) => (
            <li key={s.id}><Link className="font-serif text-ink hover:text-harbor" href={`/${community.slug}/stories/${s.slug}`}>{s.title}</Link></li>
          ))}</ul>
        </section>
      )}
      {community.presented_by && <p className="border-t border-line pt-4 text-xs text-muted">{community.presented_by}</p>}
    </div>
  );

  const PlacePanel = selected && (() => {
    const c = selected.category_id ? catById[selected.category_id] : null;
    const nb = selected.neighborhood_id ? nbById[selected.neighborhood_id] : null;
    return (
      <article className="p-5" data-testid="place-panel">
        <button onClick={() => setSelectedSlug(null)} className="mb-3 inline-flex items-center gap-1 text-sm text-harbor hover:underline">← All of {community.name}</button>
        {selected.featured_image_url ? (
          <figure className="mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={selected.featured_image_url} alt={selected.featured_image_alt || selected.name} className="aspect-[3/2] w-full rounded-lg object-cover" data-testid="panel-photo" />
            {selected.image_credit && <figcaption className="mt-1 text-[11px] text-muted">{selected.image_credit}</figcaption>}
          </figure>
        ) : (
          <div className="mb-4 grid aspect-[3/1] place-items-center rounded-lg text-white/90" style={{ background: `linear-gradient(135deg, ${c?.color || '#2F5D7C'}, #22465E)` }}>
            <Icon name={c?.icon || 'pin'} size={40} strokeWidth={1.4} />
          </div>
        )}
        <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: c?.color }}>{c?.name}{nb ? <span className="text-muted"> · {nb.name}</span> : null}</p>
        <h2 className="mt-1 font-serif text-[1.8rem] leading-tight text-ink">{selected.name}</h2>
        {selected.address && selected.show_address && <p className="mt-1 text-sm text-muted">{selected.address}, {community.name}</p>}
        {selected.summary && <p className="mt-3 font-serif text-[1.07rem] leading-relaxed text-ink/90">{selected.summary}</p>}
        {selected.author_name && <p className="mt-3 text-xs text-muted">By {selected.author_name}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/${community.slug}/places/${selected.slug}`} className="btn-primary">Read the story</Link>
          <a href={directions(selected)} target="_blank" rel="noopener noreferrer" className="btn-ghost">Directions</a>
          {selected.website_url && <a href={selected.website_url} target="_blank" rel="noopener noreferrer" className="btn-ghost" data-testid="panel-website">Official website ↗</a>}
          <button onClick={() => streetLevel(selected)} className="btn-ghost" data-testid="street-level">Zoom map to street</button>
        </div>
        {selected.gallery?.length ? (
          <ul className="mt-4 flex gap-2 overflow-x-auto pb-1" data-testid="panel-gallery">
            {selected.gallery.map((g) => (
              <li key={g.url} className="shrink-0"><Link href={`/${community.slug}/places/${selected.slug}#photos`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.url} alt={g.alt || g.caption || selected.name} loading="lazy" className="h-20 w-28 rounded-md object-cover" />
              </Link></li>
            ))}
          </ul>
        ) : null}
        {selected.lat != null && <StreetView key={selected.id} lat={selected.lat} lng={selected.lng!} name={selected.name} height={220} className="mt-4" />}
        {selected.tags?.length ? <ul className="mt-3 flex flex-wrap gap-1.5">{selected.tags.map((tg) => <li key={tg}><button type="button" className="chip" onClick={() => { setSelectedSlug(null); setQuery(tg); }}>#{tg}</button></li>)}</ul> : null}
        {origin && <div className="mt-4"><ShareBar compact url={`${origin}/${community.slug}/places/${selected.slug}`} title={`${selected.name}, ${community.name}`} text={selected.summary} image={selected.featured_image_url} /></div>}
        {placeStories.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-2 font-serif text-lg">Stories about this place</h3>
            <ul className="space-y-1">{placeStories.map((s) => <li key={s.id}><Link className="text-harbor hover:underline" href={`/${community.slug}/stories/${s.slug}`}>{s.title}</Link></li>)}</ul>
          </div>
        )}
        {related.length > 0 && (
          <div className="mt-6">
            <h3 className="mb-1 font-serif text-lg">Nearby</h3>
            <ul>{related.map((p) => <PlaceCard key={p.id} p={p} />)}</ul>
          </div>
        )}
      </article>
    );
  })();

  const Filters = (
    <div className="flex gap-2 overflow-x-auto px-3 py-2 [scrollbar-width:none]" role="group" aria-label="Filter by category">
      {usedCats.map((c) => (
        <button key={c.id} className="chip shrink-0" aria-pressed={active.has(c.id)} onClick={() => toggleCat(c.id)}>
          <span className="grid h-5 w-5 place-items-center rounded-full text-white" style={{ background: c.color }}><Icon name={c.icon} size={12} strokeWidth={2.2} /></span>
          {c.name}
        </button>
      ))}
    </div>
  );

  const sheetH = sheet === 'peek' ? '28vh' : sheet === 'half' ? '55vh' : '88vh';

  return (
    <div className="relative flex h-[calc(100dvh-3.5rem)] flex-col lg:flex-row">
      {/* Map column: search and filters get their own bar, so they never cover the map's controls */}
      <div className="flex h-full min-h-0 flex-col lg:w-[70%]">
        <div className="z-10 shrink-0 border-b border-line bg-paper" data-testid="map-toolbar">
          <div className="flex items-center gap-2 px-3 pt-3">
            <label className="relative min-w-0 flex-1 lg:max-w-sm">
              <span className="sr-only">Search places</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${community.name}`} className="field rounded-full pl-4" data-testid="search" type="search" enterKeyHint="search" />
            </label>
            <button onClick={locate} className="btn-ghost h-10 shrink-0 rounded-full px-3" aria-label="Show places near me" title="Near me"><Icon name="pin" size={16} /> <span className="hidden sm:inline">Near me</span></button>
            <button onClick={resetView} className="btn-ghost h-10 shrink-0 rounded-full px-3" title="Reset map and filters" data-testid="reset">Reset</button>
            <button onClick={() => setView(view === 'map' ? 'list' : 'map')} className="btn-ghost h-10 shrink-0 rounded-full px-3 lg:hidden" aria-pressed={view === 'list'} data-testid="toggle-list">{view === 'map' ? 'List' : 'Map'}</button>
          </div>
          {Filters}
          {locError && <p className="mx-3 mb-2 rounded bg-sand px-3 py-1 text-xs text-brick">{locError}</p>}
        </div>
        <div className="relative min-h-0 flex-1">
          <div ref={mapEl} className="h-full w-full" role="region" aria-label={`Map of ${community.name}`} data-testid="map" />
          {/* Legend */}
          <details className="absolute bottom-8 right-3 z-10 hidden max-w-[220px] rounded-lg border border-line bg-paper/95 p-3 text-xs shadow lg:block">
            <summary className="cursor-pointer font-semibold text-ink">Legend</summary>
            <ul className="mt-2 space-y-1.5">
              {usedCats.map((c) => <li key={c.id} className="flex items-center gap-2"><span className="grid h-5 w-5 place-items-center rounded-full text-white" style={{ background: c.color }}><Icon name={c.icon} size={12} strokeWidth={2.2} /></span>{c.name}</li>)}
              <li className="flex items-center gap-2"><span className="inline-block h-0 w-5 border-t-2 border-dashed border-harbor" />Town boundary (official)</li>
              <li className="flex items-center gap-2"><span className="inline-block h-3 w-5 rounded-sm bg-tide/60" />Neighborhood (approximate)</li>
            </ul>
          </details>
          {/* Mobile: list view covers the map only, keeping search and filters in place */}
          {view === 'list' && <div className="absolute inset-0 z-20 overflow-y-auto bg-paper lg:hidden" data-testid="list-view">{Overview}</div>}
        </div>
      </div>

      {/* Desktop editorial panel */}
      <aside className="hidden h-full overflow-y-auto border-l border-line bg-paper lg:block lg:w-[30%]" aria-live="polite">
        {PlacePanel || Overview}
      </aside>

      {/* Mobile: draggable bottom sheet */}
      {view === 'map' && (
        <section className="absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl border-t border-line bg-paper shadow-[0_-6px_24px_rgba(31,42,51,.12)] transition-[height] duration-300 lg:hidden" style={{ height: sheetH }} aria-label="Details">
          <button className="mx-auto my-2 h-1.5 w-12 shrink-0 rounded-full bg-line" aria-label="Resize panel"
            onClick={() => setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek')}
            onTouchStart={(e) => { (e.currentTarget as HTMLElement).dataset.y = String(e.touches[0].clientY); }}
            onTouchEnd={(e) => { const y0 = Number((e.currentTarget as HTMLElement).dataset.y || 0); const dy = e.changedTouches[0].clientY - y0; if (dy < -30) setSheet(sheet === 'peek' ? 'half' : 'full'); else if (dy > 30) setSheet(sheet === 'full' ? 'half' : 'peek'); }} />
          <div className="overflow-y-auto">{PlacePanel || Overview}</div>
        </section>
      )}
    </div>
  );
}
