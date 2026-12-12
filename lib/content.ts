/** Editable fields per content type. Drafts hold exactly these; publishing copies them onto the live row. */
export const PLACE_FIELDS = [
  'name', 'slug', 'category_id', 'neighborhood_id', 'extra_category_ids', 'extra_area_ids', 'lat', 'lng', 'coord_source',
  'address', 'show_address', 'summary', 'why_stop', 'visit_details', 'access_note', 'access_lat', 'access_lng', 'access_source',
  'website_url', 'body', 'featured_image_url', 'featured_image_alt', 'image_credit', 'author_name', 'sources', 'tags', 'visit_tags',
  'gallery', 'videos', 'is_pick', 'pick_rank',
] as const;
export const STORY_FIELDS = [
  'title', 'slug', 'subtitle', 'summary', 'body', 'format', 'featured_image_url', 'featured_image_alt', 'image_credit', 'author_name',
  'historical_dates', 'sources', 'seo_title', 'seo_description', 'is_featured', 'tags', 'gallery', 'videos', 'start_place_id',
  'start_note', 'distance_text', 'duration_text', 'route_confirmed',
] as const;
export const AREA_FIELDS = ['name', 'slug', 'description', 'color', 'geojson', 'extent', 'source_note', 'boundary_note', 'is_official', 'sort_order', 'tags'] as const;

export type Kind = 'place' | 'story' | 'neighborhood';
export const TABLE: Record<Kind, 'places' | 'stories' | 'neighborhoods'> = { place: 'places', story: 'stories', neighborhood: 'neighborhoods' };
export const FIELDS: Record<Kind, readonly string[]> = { place: PLACE_FIELDS, story: STORY_FIELDS, neighborhood: AREA_FIELDS };

export function pick(row: Record<string, unknown>, fields: readonly string[]) {
  const o: Record<string, unknown> = {};
  for (const f of fields) if (f in row) o[f] = row[f];
  return o;
}

/** What the editor sees: the saved draft over the live row. */
export function merged<T extends Record<string, unknown>>(row: T, draft: Record<string, unknown> | null | undefined): T {
  return draft ? { ...row, ...draft } : row;
}

export const VISIT_TAGS: { id: string; label: string }[] = [
  { id: 'free', label: 'Free' }, { id: 'outdoors', label: 'Outdoors' }, { id: 'family-friendly', label: 'Family-friendly' },
  { id: 'accessible', label: 'Step-free access' }, { id: 'dog-friendly', label: 'Dog-friendly' }, { id: 'seasonal', label: 'Seasonal' },
];
export const STORY_FORMATS: { id: 'local' | 'picks' | 'tour'; label: string; plural: string }[] = [
  { id: 'local', label: 'Local story', plural: 'Local stories' },
  { id: 'picks', label: "Howe's Picks", plural: "Howe's Picks" },
  { id: 'tour', label: 'Self-guided tour', plural: 'Self-guided tours' },
];
