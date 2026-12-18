'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import { MAP_ATTRIBUTION, MAP_STYLE } from '@/lib/site';

export function PinMap({ communitySlug, center, zoom, lat, lng, onChange, initialQuery = '', big = false, label = 'Location', placeholder = 'Find an address, or click the map to drop a pin' }: { communitySlug: string; center: [number, number]; zoom: number; lat: number | null; lng: number | null; onChange: (lat: number | null, lng: number | null, src?: string, address?: string) => void; initialQuery?: string; big?: boolean; label?: string; placeholder?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const [q, setQ] = useState(initialQuery);
  const [results, setResults] = useState<{ label: string; lat: number; lng: number }[]>([]);
  const [searching, setSearching] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const cb = useRef(onChange); cb.current = onChange;

  const place = (ll: [number, number]) => {
    if (!map.current) return;
    if (!marker.current) {
      marker.current = new maplibregl.Marker({ color: '#8C4A3C', draggable: true }).setLngLat(ll).addTo(map.current);
      marker.current.on('dragend', () => { const p = marker.current!.getLngLat(); cb.current(+p.lat.toFixed(6), +p.lng.toFixed(6), 'Placed by curator in townlore Studio'); });
    } else marker.current.setLngLat(ll);
  };

  useEffect(() => {
    if (!el.current) return;
    const m = new maplibregl.Map({ container: el.current, style: MAP_STYLE, center: lng != null && lat != null ? [lng, lat] : center, zoom: lat != null ? 16 : zoom, attributionControl: false });
    m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: MAP_ATTRIBUTION }));
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }));
    map.current = m;
    m.on('load', () => { if (lat != null && lng != null) place([lng, lat]); });
    m.on('click', (e) => { place([e.lngLat.lng, e.lngLat.lat]); cb.current(+e.lngLat.lat.toFixed(6), +e.lngLat.lng.toFixed(6), 'Placed by curator in townlore Studio'); });
    return () => { m.remove(); map.current = null; marker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (r: { label: string; lat: number; lng: number }) => {
    place([r.lng, r.lat]); map.current?.flyTo({ center: [r.lng, r.lat], zoom: 17 });
    const parts = r.label.split(',').map((x) => x.trim());
    const addr = /^\d+[a-z]?$/i.test(parts[0]) ? `${parts[0]} ${parts[1] || ''}`.trim() : parts.slice(0, 2).join(', ');
    cb.current(+r.lat.toFixed(6), +r.lng.toFixed(6), 'OpenStreetMap (Nominatim) address match, checked by curator', addr);
    setResults([]); setNote(null);
  };

  const search = async () => {
    if (!q.trim()) return; setSearching(true); setNote(null);
    try {
      const r = await fetch(`/api/geocode?community=${communitySlug}&q=${encodeURIComponent(q)}`);
      const j = await r.json(); const rows = (j.results || []) as { label: string; lat: number; lng: number }[];
      if (rows.length === 1) choose(rows[0]); else setResults(rows);
      if (rows.length > 1) setNote('Pick the right match below.');
      if (!rows.length) setNote('No match inside the town. Try a street address, or click the map.');
    } finally { setSearching(false); }
  };

  return (
    <div>
      <span className="label">{label}</span>
      <div className="mb-2 flex gap-2">
        <input className={`field ${big ? 'py-3 text-base' : ''}`} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } }} placeholder={placeholder} aria-label="Address" data-testid="geocode-input" />
        <button type="button" className={`${big ? 'btn-primary px-5' : 'btn-ghost'} shrink-0`} onClick={search} disabled={searching} data-testid="geocode-find">{searching ? 'Searching…' : 'Find'}</button>
      </div>
      {results.length > 0 && (
        <ul className="mb-2 max-h-40 overflow-y-auto rounded-md border border-line bg-white text-sm">{results.map((r, i) => (
          <li key={i}><button type="button" className="w-full px-3 py-2 text-left hover:bg-sand" data-testid="geocode-result" onClick={() => choose(r)}>{r.label}</button></li>
        ))}</ul>
      )}
      {note && <p className="mb-2 text-sm text-muted">{note}</p>}
      <div ref={el} className={`${big ? "h-[300px] sm:h-[380px]" : "h-[340px]"} w-full overflow-hidden rounded-lg border border-line`} data-testid="pin-map" />
      <div className="mt-1 flex items-center justify-between text-xs text-muted">
        <span>{lat != null && lng != null ? `Pin: ${lat.toFixed(5)}, ${lng.toFixed(5)} · drag to adjust` : 'No pin yet'}</span>
        {lat != null && <button type="button" className="hover:text-brick" onClick={() => { marker.current?.remove(); marker.current = null; cb.current(null, null); }}>Clear pin</button>}
      </div>
    </div>
  );
}
