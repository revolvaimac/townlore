/** Google Maps Street View at a point (no API key needed; opens the app on phones). */
export const streetViewUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
