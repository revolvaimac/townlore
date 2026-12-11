'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibregl from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import { markerSvg } from '@/lib/icons';
import { MAP_ATTRIBUTION, MAP_STYLE } from '@/lib/site';

export default function LocatorMap({ points, icon = 'pin', color = '#2F5D7C', height = 260, numbered = false, line = false }: { points: { lng: number; lat: number; label?: string }[]; icon?: string; color?: string; height?: number; numbered?: boolean; line?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current || !points.length) return;
    const map = new maplibregl.Map({ container: el.current, style: MAP_STYLE, center: [points[0].lng, points[0].lat], zoom: 15, attributionControl: false, interactive: true, scrollZoom: false });
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: MAP_ATTRIBUTION }));
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
    points.forEach((p, i) => {
      const d = document.createElement('div');
      if (numbered) {
        d.className = 'grid h-7 w-7 place-items-center rounded-full border-2 border-white text-xs font-bold text-white shadow';
        d.style.background = color;
        d.textContent = String(i + 1);
      } else d.innerHTML = markerSvg(icon, color, 34);
      d.title = p.label || '';
      new maplibregl.Marker({ element: d }).setLngLat([p.lng, p.lat]).addTo(map);
    });
    if (line && points.length > 1) {
      // A straight line between stops in order. It shows sequence only, not a walking route.
      map.on('load', () => {
        map.addSource('seq', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points.map((p) => [p.lng, p.lat]) } } });
        map.addLayer({ id: 'seq', type: 'line', source: 'seq', paint: { 'line-color': color, 'line-width': 2, 'line-dasharray': [1.5, 1.5], 'line-opacity': 0.7 } });
      });
    }
    if (points.length > 1) {
      const b = new maplibregl.LngLatBounds();
      points.forEach((p) => b.extend([p.lng, p.lat]));
      map.fitBounds(b, { padding: 50, duration: 0, maxZoom: 16 });
    }
    return () => map.remove();
  }, [points, icon, color, numbered, line]);
  return <div ref={el} style={{ height }} className="w-full overflow-hidden rounded-lg border border-line" aria-label="Location map" />;
}
