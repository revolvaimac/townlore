/**
 * The county shown on townlore's home map. Every city and town in Bristol County, Massachusetts, per the
 * Secretary of the Commonwealth's county list (sec.state.ma.us/divisions/cis/county-list.htm, 20 communities),
 * cross-checked against the US Census Bureau county subdivisions for county 25005. Points are the Census
 * internal points (INTPTLAT/INTPTLON), used only to place each town's dot.
 * A town is "live" when a published townlore community with the same name has published places;
 * every other town shows as coming soon.
 */
export const REGION = {
  name: 'Bristol County',
  state: 'Massachusetts',
  bounds: [[-71.40, 41.48], [-70.78, 42.10]] as [[number, number], [number, number]],
  source: 'Towns: Secretary of the Commonwealth county list. Points and outlines: US Census Bureau TIGERweb.',
};

export const REGION_TOWNS: { name: string; geoid: string; lat: number; lng: number; kind: 'city' | 'town' }[] = [
  { name: 'Acushnet', geoid: '2500500520', lat: 41.7182, lng: -70.9012, kind: 'town' },
  { name: 'Attleboro', geoid: '2500502690', lat: 41.9317, lng: -71.2945, kind: 'city' },
  { name: 'Berkley', geoid: '2500505280', lat: 41.8381, lng: -71.0776, kind: 'town' },
  { name: 'Dartmouth', geoid: '2500516425', lat: 41.5665, lng: -70.9582, kind: 'town' },
  { name: 'Dighton', geoid: '2500516950', lat: 41.8293, lng: -71.1521, kind: 'town' },
  { name: 'Easton', geoid: '2500520100', lat: 42.0392, lng: -71.1090, kind: 'town' },
  { name: 'Fairhaven', geoid: '2500522130', lat: 41.6338, lng: -70.8713, kind: 'town' },
  { name: 'Fall River', geoid: '2500523000', lat: 41.7186, lng: -71.0929, kind: 'city' },
  { name: 'Freetown', geoid: '2500525240', lat: 41.7794, lng: -71.0195, kind: 'town' },
  { name: 'Mansfield', geoid: '2500538225', lat: 42.0173, lng: -71.2164, kind: 'town' },
  { name: 'New Bedford', geoid: '2500545000', lat: 41.6613, lng: -70.9379, kind: 'city' },
  { name: 'North Attleborough', geoid: '2500546598', lat: 41.9705, lng: -71.3349, kind: 'town' },
  { name: 'Norton', geoid: '2500549970', lat: 41.9653, lng: -71.1818, kind: 'town' },
  { name: 'Raynham', geoid: '2500556060', lat: 41.9305, lng: -71.0462, kind: 'town' },
  { name: 'Rehoboth', geoid: '2500556375', lat: 41.8469, lng: -71.2449, kind: 'town' },
  { name: 'Seekonk', geoid: '2500560645', lat: 41.8398, lng: -71.3180, kind: 'town' },
  { name: 'Somerset', geoid: '2500562430', lat: 41.7385, lng: -71.1651, kind: 'town' },
  { name: 'Swansea', geoid: '2500568750', lat: 41.7580, lng: -71.2140, kind: 'town' },
  { name: 'Taunton', geoid: '2500569170', lat: 41.9033, lng: -71.0950, kind: 'city' },
  { name: 'Westport', geoid: '2500577570', lat: 41.5798, lng: -71.0818, kind: 'town' },
];
