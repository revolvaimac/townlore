// Downloads approved remote images into public/ at build time, so townlore serves its own copy
// instead of hot-linking. Failures are logged and skipped (the page falls back to initials).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const ASSETS = [
  // Howe Allen headshot, from his revolv® profile (https://revolv.me/agent/howe-allen/), per Denis, Dec 11 2026.
  { url: 'https://revolv.me/wp-content/uploads/2026/10/howe-allen-headshot-sq.jpg', out: 'public/stewards/howe-allen.jpg' },
];

for (const a of ASSETS) {
  try {
    const r = await fetch(a.url, { headers: { 'user-agent': 'townlore-build' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    await mkdir(dirname(a.out), { recursive: true });
    await writeFile(a.out, buf);
    console.log(`fetch-assets: ${a.out} (${buf.length} bytes)`);
  } catch (e) {
    console.warn(`fetch-assets: skipped ${a.url}: ${e.message}`);
  }
}

// Bristol County, MA town outlines from the US Census Bureau (TIGERweb, County Subdivisions), for the county map.
// Public-domain federal data. If the download fails the map still works, just without outlines.
try {
  const svc = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Places_CouSub_ConCity_SubMCD/MapServer/1/query';
  const q = new URLSearchParams({ where: "STATE='25' AND COUNTY='005'", outFields: 'BASENAME,GEOID,INTPTLAT,INTPTLON', outSR: '4326', f: 'geojson', maxAllowableOffset: '0.0015' });
  const r = await fetch(`${svc}?${q}`, { headers: { 'user-agent': 'townlore-build' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  const round = (a) => (Array.isArray(a[0]) ? a.map(round) : [+a[0].toFixed(4), +a[1].toFixed(4)]);
  const features = (j.features || []).filter((f) => f.geometry && !/not defined/i.test(f.properties.BASENAME)).map((f) => ({
    type: 'Feature',
    properties: { name: String(f.properties.BASENAME).replace(/ Town$/, ''), geoid: f.properties.GEOID, lat: +(+f.properties.INTPTLAT).toFixed(4), lng: +(+f.properties.INTPTLON).toFixed(4) },
    geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
  }));
  if (features.length < 10) throw new Error(`only ${features.length} towns`);
  await mkdir('public/geo', { recursive: true });
  await writeFile('public/geo/bristol-county-towns.json', JSON.stringify({ type: 'FeatureCollection', source: 'US Census Bureau TIGERweb, County Subdivisions', features }));
  console.log(`fetch-assets: public/geo/bristol-county-towns.json (${features.length} towns)`);
} catch (e) {
  console.warn(`fetch-assets: skipped county outlines: ${e.message}`);
}
