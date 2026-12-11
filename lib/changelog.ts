/** Plain-language release notes. Add an entry with every deploy and bump APP_VERSION to match. */
export const APP_VERSION = '0.4.0';

export type Release = { version: string; date: string; shipped: string[]; notYet?: string[] };

export const RELEASES: Release[] = [
  {
    version: '0.4.0',
    date: 'December 11, 2026',
    shipped: [
      'Real photos of all 6 published places: Town Hall, Millicent Library, Unitarian Memorial Church, Fairhaven High School, Fort Phoenix and Fort Phoenix State Reservation. They come from Wikimedia Commons under reuse licenses, and every photo shows its photographer and license.',
      'Street-level view built into the page. Tap a pin on the map and a Street View you can drag around appears in the place panel. The same view also appears on every place page.',
      'Photo strip in the map panel. Tap a thumbnail to open the full gallery on the place page.',
      'New place page layout: a visiting box with Directions next to any access note, "Nearby stops" with distances, and links to Town Journal entries.',
      'Map toolbar: search, Near me, Reset, List and Filters now sit in their own bar above the map, so they no longer overlap the map buttons.',
      'Studio: Save draft, Preview, Publish, Unpublish and revision history with Restore, for places, journal posts and neighborhood areas. The live page stays as it is until a draft is published.',
      'Studio: photo cropping, plus alt text and credit on every photo, tour stops in order with notes, and a neighborhood outline editor that shows which places fall inside.',
      'This version pill and page.',
    ],
    notYet: [
      'The Studio publishing tools have not yet been tested end to end by a signed-in editor. That test is next.',
      'Team invites and roles for Howe are built in the database, but the invite screens are not finished.',
      'Neighborhood areas are hidden from the public map until each one is approved and published in Studio. Right now none are published.',
      'Still to come from the build brief: the 9 new catalog places, area and "Things to do" filters, the illustrated map style, Town Journal layouts and self-guided tours.',
      'Street-level imagery is Google’s, so some of it is a few years old, and a few spots may have no imagery at all.',
    ],
  },
  {
    version: '0.3.0',
    date: 'December 11, 2026',
    shipped: [
      'A Street View button that opened Google Maps in a new tab, and a "Zoom to street" button on the map.',
      'Tags, comments that Howe approves before they appear, and share buttons for the major social networks.',
      'Studio tools to add photo galleries and to record or upload video.',
    ],
    notYet: ['Street View was only an outside link. No places had photos or videos yet, so the galleries were empty. Version 0.4.0 fixes both.'],
  },
  {
    version: '0.2.0',
    date: 'December 11, 2026',
    shipped: ['First public Fairhaven map, place pages and story pages, and the basic Studio for the curator.'],
  },
];
