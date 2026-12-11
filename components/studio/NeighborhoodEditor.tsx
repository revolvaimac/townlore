'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl, { type GeoJSONSource } from 'maplibre-gl';
import { useEffect, useRef, useState, useTransition } from 'react';
import { deleteItem, saveNeighborhood } from '@/app/studio/actions';
import { MAP_ATTRIBUTION, MAP_STYLE } from '@/lib/site';
import type { Community, Neighborhood } from '@/lib/types';

export function NeighborhoodEditor({ community, neighborhoods }: { community: Community; neighborhoods: Neighborhood[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const [selId, setSelId] = useState<string | null>(neighborhoods[0]?.id || null);
  const sel = neighborhoods.find((n) => n.id === selId) || null;
  const [pts, setPts] = useState<[number, number][]>([]);
  const [color, setColor] = useState('#B9CBD6');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ptsRef = useRef(pts); ptsRef.current = pts;

  useEffect(() => {
    const ring = (sel?.geojson as GeoJSON.Polygon | null)?.coordinates?.[0] as [number, number][] | undefined;
    setPts(ring ? ring.slice(0, -1) : []);
    setColor(sel?.color || '#B9CBD6');
    setMsg(null);
  }, [selId, sel]);

  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({ container: el.current, style: MAP_STYLE, center: [community.center_lng, community.center_lat], zoom: community.default_zoom, attributionControl: false });
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: MAP_ATTRIBUTION }));
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }));
    m.on('load', () => {
      m.addSource('others', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'others', type: 'fill', source: 'others', paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.15 } });
      m.addLayer({ id: 'others-line', type: 'line', source: 'others', paint: { 'line-color': ['get', 'color'], 'line-width': 1 } });
      m.addSource('draw', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'draw-fill', type: 'fill', source: 'draw', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#2F5D7C', 'fill-opacity': 0.25 } });
      m.addLayer({ id: 'draw-line', type: 'line', source: 'draw', paint: { 'line-color': '#2F5D7C', 'line-width': 2 } });
      m.addLayer({ id: 'draw-pts', type: 'circle', source: 'draw', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': '#2F5D7C', 'circle-stroke-width': 2 } });
      setReady(true);
    });
    m.on('click', (e) => setPts((p) => [...p, [+e.lngLat.lng.toFixed(6), +e.lngLat.lat.toFixed(6)]]));
    map.current = m;
    return () => m.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current; if (!m || !ready) return;
    (m.getSource('others') as GeoJSONSource).setData({ type: 'FeatureCollection', features: neighborhoods.filter((n) => n.geojson && n.id !== selId).map((n) => ({ type: 'Feature', properties: { color: n.color }, geometry: n.geojson! })) });
    const feats: GeoJSON.Feature[] = pts.map((p) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: p } }));
    if (pts.length >= 3) feats.unshift({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...pts, pts[0]]] } });
    else if (pts.length === 2) feats.unshift({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } });
    (m.getSource('draw') as GeoJSONSource).setData({ type: 'FeatureCollection', features: feats });
  }, [pts, ready, neighborhoods, selId]);

  const geo = pts.length >= 3 ? JSON.stringify({ type: 'Polygon', coordinates: [[...pts, pts[0]]] }) : '';

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <ul className="space-y-1">
        {neighborhoods.map((n) => (
          <li key={n.id}><button onClick={() => setSelId(n.id)} className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm ${selId === n.id ? 'bg-harbor text-white' : 'hover:bg-sand'}`}>
            {n.name}<span className="text-[11px] opacity-70">{n.geojson ? 'drawn' : 'no area'}</span></button></li>
        ))}
        <li><button onClick={() => setSelId(null)} className={`w-full rounded-md px-3 py-2 text-left text-sm ${selId === null ? 'bg-harbor text-white' : 'text-harbor hover:bg-sand'}`}>+ New neighborhood</button></li>
      </ul>
      <form key={selId || 'new'} action={(f) => start(async () => { const r = await saveNeighborhood(community.slug, selId, f); setMsg(r.ok ? 'Saved. It is now on the public map.' : r.error); })} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_90px]">
          <div><label className="label">Name</label><input name="name" defaultValue={sel?.name} required className="field" /></div>
          <div><label className="label">Color</label><input type="color" name="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-[38px] w-full rounded-md border border-line" /></div>
        </div>
        <div><label className="label">Description</label><textarea name="description" rows={2} defaultValue={sel?.description || ''} className="field" /></div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label mb-0">Area: click the map to add corners</span>
            <span className="flex gap-2 text-xs"><button type="button" className="btn-ghost px-2 py-1" onClick={() => setPts(pts.slice(0, -1))} disabled={!pts.length}>Undo point</button><button type="button" className="btn-ghost px-2 py-1" onClick={() => setPts([])}>Clear</button></span>
          </div>
          <div ref={el} className="h-[440px] w-full overflow-hidden rounded-lg border border-line" />
          <input type="hidden" name="geojson" value={geo} />
          <p className="mt-1 text-xs text-muted">{pts.length} corner{pts.length === 1 ? '' : 's'}{pts.length > 0 && pts.length < 3 ? ', add at least 3' : ''}.</p>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_official" defaultChecked={sel?.is_official} /> This is an official, designated boundary</label>
        <div><label className="label">Boundary note shown to visitors</label><input name="boundary_note" defaultValue={sel?.boundary_note || 'Approximate community area drawn by the curator.'} className="field" /></div>
        <div className="flex gap-2">
          <button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save neighborhood'}</button>
          {sel && <button type="button" className="btn-ghost" onClick={() => { if (confirm(`Delete ${sel.name}?`)) start(async () => { const r = await deleteItem(community.slug, 'neighborhoods', sel.id); setMsg(r.ok ? 'Deleted.' : r.error); if (r.ok) setSelId(null); }); }}>Delete</button>}
        </div>
        {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
      </form>
    </div>
  );
}
