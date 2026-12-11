/** Google Maps Street View at a point (no API key needed; opens the app on phones). */
export const streetViewUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;

/** Embeddable Street View panorama nearest a point. Uses Google's keyless embed; no API key or billing. */
export const streetViewEmbedUrl = (lat: number, lng: number, heading = 0) =>
  `https://maps.google.com/maps?layer=c&cbll=${lat},${lng}&cbp=12,${heading},0,0,0&output=svembed`;
