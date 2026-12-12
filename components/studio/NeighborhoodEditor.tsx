'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MAP_ATTRIBUTION, MAP_STYLE } from '@/lib/site';
import type { Community, Neighborhood } from '@/lib/types';
import { EditorForm, type EditorState } from './EditorPanel';
import { TagsField } from './TagsField';

type Pt = [number, number];
type PlacePin = { id: string; name: string; lat: number; lng: number; status: string; neighborhood_id: string | null };

/** Ray-casting point-in-polygon on a single ring of [lng, lat]. */
export function inRing(p: Pt, ring: Pt[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function NeighborhoodEditor({ community, neighborhoods, area, state, places, drafts }:
  { community: Community; neighborhoods: Neighborhood[]; area: Neighborhood | null; state: EditorState; places: PlacePin[]; drafts: string[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const [ready, setReady] = useState(false);
  const ring0 = (area?.geojson as GeoJSON.Polygon | null)?.coordinates?.[0] as Pt[] | undefined;
  const [pts, setPts] = useState<Pt[]>(ring0 ? ring0.slice(0, -1) : []);
  const [color, setColor] = useState(area?.color || '#B9CBD6');
  const selId = area?.id || null;

  const inside = useMemo(() => (pts.length >= 3 ? places.filter((p) => inRing([p.lng, p.lat], pts)) : []), [pts, places]);
  const assigned = places.filter((p) => selId && p.neighborhood_id === selId);
  const outsideButAssigned = assigned.filter((p) => !inside.some((q) => q.id === p.id));

  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({ container: el.current, style: MAP_STYLE, center: [community.center_lng, community.center_lat], zoom: community.default_zoom - 0.5, attributionControl: false });
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: MAP_ATTRIBUTION }));
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }));
    m.on('load', () => {
      m.addSource('others', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'others', type: 'fill', source: 'others', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.12 } });
      m.addLayer({ id: 'others-line', type: 'line', source: 'others', paint: { 'line-color': ['get', 'color'], 'line-width': 1, 'line-dasharray': [2, 2] } });
      m.addSource('draw', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'draw-fill', type: 'fill', source: 'draw', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#2F5D7C', 'fill-opacity': 0.22 } });
      m.addLayer({ id: 'draw-line', type: 'line', source: 'draw', paint: { 'line-color': '#2F5D7C', 'line-width': 2 } });
      m.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'places', type: 'circle', source: 'places', paint: { 'circle-radius': 6, 'circle-color': ['case', ['get', 'inside'], '#B5532E', '#ffffff'], 'circle-stroke-color': '#B5532E', 'circle-stroke-width': 2 } });
      m.addLayer({ id: 'places-label', type: 'symbol', source: 'places', layout: { 'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-optional': true }, paint: { 'text-color': '#3a3a3a', 'text-halo-color': '#fff', 'text-halo-width': 1.2 } });
      setReady(true);
    });
    m.on('click', (e) => setPts((p) => [...p, [+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)]]));
    map.current = m;
    if (ring0?.length) {
      const b = new maplibregl.LngLatBounds();
      ring0.forEach((p) => b.extend(p));
      m.fitBounds(b, { padding: 60, duration: 0 });
    }
    return () => m.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    (m.getSource('others') as GeoJSONSource).setData({ type: 'FeatureCollection', features: neighborhoods.filter((n) => n.geojson && n.id !== selId).map((n) => ({ type: 'Feature', properties: { color: n.color }, geometry: n.geojson! })) });
    const ids = new Set(inside.map((p) => p.id));
    (m.getSource('places') as GeoJSONSource).setData({ type: 'FeatureCollection', features: places.map((p) => ({ type: 'Feature', properties: { name: p.name, inside: ids.has(p.id) }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) });
    const feats: GeoJSON.Feature[] = [];
    if (pts.length >= 3) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] } });
    else if (pts.length === 2) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } });
    (m.getSource('draw') as GeoJSONSource).setData({ type: 'FeatureCollection', features: feats });
    // Draggable corner handles.
    markers.current.forEach((k) => k.remove());
    markers.current = pts.map((p, i) => {
      const h = document.createElement('div');
      h.className = 'h-3.5 w-3.5 rounded-full border-2 border-harbor bg-white shadow cursor-move';
      h.setAttribute('data-testid', 'corner');
      h.addEventListener('click', (ev) => ev.stopPropagation());
      const mk = new maplibregl.Marker({ element: h, draggable: true }).setLngLat(p).addTo(m);
      mk.on('dragend', () => { const ll = mk.getLngLat(); setPts((cur) => cur.map((q, j) => (j === i ? [+ll.lng.toFixed(6), +ll.lat.toFixed(6)] : q))); });
      return mk;
    });
  }, [pts, ready, neighborhoods, selId, places, inside]);

  const geo = pts.length >= 3 ? JSON.stringify({ type: 'Polygon', coordinates: [[...pts, pts[0]]] }) : '';
  const extent = pts.length >= 3 ? JSON.stringify([[Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))], [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]]) : '';
  const base = `/studio/${community.slug}/neighborhoods`;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <ul className="space-y-1" data-testid="area-list">
        {neighborhoods.map((n) => (
          <li key={n.id}><Link href={`${base}?id=${n.id}`} className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm ${selId === n.id ? 'bg-harbor text-white' : 'hover:bg-sand'}`}>
            <span>{n.name}</span>
            <span className="text-[11px] opacity-75">{n.approval_status === 'published' ? 'live' : 'planned'}{drafts.includes(n.id) ? ' · edits' : ''}{n.geojson ? '' : ' · no outline'}</span></Link></li>
        ))}
        <li><Link href={`${base}?id=new`} className={`block w-full rounded-md px-3 py-2 text-left text-sm ${selId === null ? 'bg-harbor text-white' : 'text-harbor hover:bg-sand'}`}>+ New area</Link></li>
      </ul>
      <EditorForm state={state} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_90px]">
          <div><label className="label" htmlFor="nb-name">Name</label><input id="nb-name" name="name" defaultValue={area?.name} required className="field" data-testid="area-name" /></div>
          <div><label className="label" htmlFor="nb-color">Color</label><input id="nb-color" type="color" name="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-[38px] w-full rounded-md border border-line" /></div>
        </div>
        <div><label className="label" htmlFor="nb-desc">Description for visitors</label><textarea id="nb-desc" name="description" rows={3} defaultValue={area?.description || ''} className="field" data-testid="area-desc" /></div>
        <div><span className="label">Tags</span><TagsField value={(area as unknown as { tags?: string[] } | null)?.tags || []} /></div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label mb-0">Outline: click the map to add corners, drag a corner to move it</span>
            <span className="flex gap-2 text-xs"><button type="button" className="btn-ghost px-2 py-1" onClick={() => setPts(pts.slice(0, -1))} disabled={!pts.length}>Undo corner</button><button type="button" className="btn-ghost px-2 py-1" onClick={() => setPts([])}>Clear</button></span>
          </div>
          <div ref={el} className="h-[440px] w-full overflow-hidden rounded-lg border border-line" data-testid="area-map" />
          <input type="hidden" name="geojson" value={geo} /><input type="hidden" name="extent" value={extent} />
          <p className="mt-1 text-xs text-muted" data-testid="corner-count">{pts.length} corner{pts.length === 1 ? '' : 's'}{pts.length > 0 && pts.length < 3 ? ', add at least 3' : ''}.</p>
        </div>
        <div className="rounded-xl border border-line bg-paper p-3 text-sm" data-testid="affected-places">
          <p className="font-semibold">Places inside this outline ({inside.length})</p>
          {inside.length ? <p className="mt-1 text-muted">{inside.map((p) => p.name + (p.status !== 'published' ? ' (draft)' : '')).join(', ')}</p> : <p className="mt-1 text-muted">None yet.</p>}
          {outsideButAssigned.length > 0 && <p className="mt-2 text-[#7A4B12]">Assigned to this area but outside the outline: {outsideButAssigned.map((p) => p.name).join(', ')}.</p>}
          <p className="mt-2 text-xs text-muted">Filled pins are inside the outline. A place’s area is set on its own page; this preview helps you check the outline fits.</p>
        </div>
        <div><label className="label" htmlFor="nb-source">Source note (where this extent comes from)</label><input id="nb-source" name="source_note" defaultValue={area?.source_note || ''} className="field" placeholder="e.g. Fairhaven Village NRHP district map; Howe’s local knowledge" /></div>
        <div><label className="label" htmlFor="nb-note">Boundary note shown to visitors</label><input id="nb-note" name="boundary_note" defaultValue={area?.boundary_note || 'Approximate visitor area.'} className="field" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_official" defaultChecked={area?.is_official} /> Official, designated boundary</label>
          <div><label className="label" htmlFor="nb-sort">Sort order</label><input id="nb-sort" name="sort_order" type="number" defaultValue={area?.sort_order ?? 100} className="field" /></div>
        </div>
        <input type="hidden" name="slug" defaultValue={area?.slug || ''} />
      </EditorForm>
    </div>
  );
}
