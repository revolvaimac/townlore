export type Source = { label: string; url?: string };
export type MediaItem = { url: string; caption?: string; credit?: string; alt?: string; mime?: string };
export type VisitTag = 'free' | 'outdoors' | 'family-friendly' | 'accessible' | 'dog-friendly' | 'seasonal';
export type Comment = { id: string; author_name: string; body: string; created_at: string; status?: 'pending' | 'approved' | 'rejected'; place_id?: string | null; story_id?: string | null };
export type Community = {
  id: string; slug: string; name: string; state: string | null; tagline: string | null; intro: string | null;
  curator_name: string | null; curator_bio: string | null; curator_photo_url: string | null; presented_by: string | null;
  center_lng: number; center_lat: number; default_zoom: number; max_bounds: [[number, number], [number, number]] | null;
  boundary_query: string | null; boundary_geojson: GeoJSON.Geometry | null; boundary_source: string | null;
  cover_image_url: string | null; cover_image_credit: string | null; is_published: boolean; is_test: boolean;
  curator_title?: string | null; curator_url?: string | null; curator_photo_credit?: string | null; curator_photos?: MediaItem[]; curator_bio_approved?: boolean;
};
export type Category = { id: string; community_id: string; slug: string; name: string; description: string | null; icon: string; color: string; sort_order: number };
export type Neighborhood = { id: string; community_id: string; slug: string; name: string; description: string | null; color: string; geojson: GeoJSON.Geometry | null; is_official: boolean; boundary_note: string | null; sort_order: number;
  extent: [[number, number], [number, number]] | null; source_note: string | null; approval_status: 'planned' | 'published'; published_at?: string | null };
export type Status = 'draft' | 'scheduled' | 'published' | 'archived';
export type Place = {
  id: string; community_id: string; slug: string; name: string; category_id: string | null; neighborhood_id: string | null;
  lat: number | null; lng: number | null; coord_source: string | null; address: string | null; show_address: boolean;
  summary: string | null; body: string | null; featured_image_url: string | null; image_credit: string | null; author_name: string | null;
  sources: Source[]; status: Status; published_at: string | null; updated_at: string;
  tags: string[]; gallery: MediaItem[]; videos: MediaItem[];
  featured_image_alt: string | null; why_stop: string | null; visit_details: string | null; access_note: string | null;
  access_lat: number | null; access_lng: number | null; access_source: string | null; route_geojson: GeoJSON.Geometry | null; route_source: string | null;
  website_url: string | null; extra_category_ids: string[]; extra_area_ids: string[]; visit_tags: VisitTag[]; is_pick: boolean; pick_rank: number | null;
};
export type Story = {
  id: string; community_id: string; slug: string; title: string; subtitle: string | null; summary: string | null; body: string | null;
  featured_image_url: string | null; image_credit: string | null; author_name: string | null; historical_dates: string | null;
  sources: Source[]; seo_title: string | null; seo_description: string | null; status: Status; published_at: string | null;
  is_featured: boolean; updated_at: string; tags: string[]; gallery: MediaItem[]; videos: MediaItem[];
  format: 'local' | 'picks' | 'tour'; featured_image_alt: string | null; start_place_id: string | null; start_note: string | null;
  distance_text: string | null; duration_text: string | null; route_confirmed: boolean;
  story_places?: { place_id: string; position?: number; note?: string | null }[];
};
