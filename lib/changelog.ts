/** Plain-language release notes. Add an entry with every deploy and bump APP_VERSION to match. */
export const APP_VERSION = '0.11.0';
/** Date entries in America/New_York (Denis's time), not UTC. */

export type Release = { version: string; date: string; shipped: string[]; notYet?: string[] };

export const RELEASES: Release[] = [
  {
    version: '0.11.0',
    date: 'December 18, 2026',
    shipped: [
      'Pin a place: a new, simple page in Studio for Howe. Type a street address and press Find, and a pin drops on the map (drag it to nudge). Then name the place, tap which part of town it is in, add a photo if you like, and write as much as you want. One button publishes it: the pin appears on the Fairhaven map and the place gets its own page with the write-up.',
      'Places already on the list open in the same simple page for editing. The full editor is still one click away for sources, tags, galleries and visit details.',
      'Sign in is simpler: email and password, with larger boxes, and you stay signed in on that device. Short addresses: townlore.vercel.app/login and /write.',
      'The areas of Fairhaven now follow Howe’s list: Fairhaven Center / Fort Phoenix, Sconticut Neck, West Island, Wilbur Point, East Fairhaven, North Fairhaven, Oxford Village / Poverty Point, Fairhaven High School Area, and Route 6 Corridor.',
    ],
    notYet: [
      'The new areas have no written descriptions or drawn outlines yet; those are Howe’s to write.',
      'Howe still needs to open his invitation link once to set his password.',
    ],
  },
  {
    version: '0.10.0',
    date: 'December 12, 2026',
    shipped: [
      'Every place, story and area page, and the Areas page, now has four floating buttons that gently bob at the side of the screen: a question mark to ask a question, a thought bubble to leave a comment, a star to rate, and a share button. On phones they sit together in a bar at the bottom.',
      'Each button opens its own small panel (a sheet from the bottom on phones) with just what it needs: tap a star and go, or type a question. The old form block at the end of the page is gone.',
      'The buttons show live counts: how many questions and comments there are, and the average rating.',
      'Share opens links for Facebook, X, LinkedIn, Pinterest, Reddit, WhatsApp, Threads, Bluesky, email and copy link, plus the phone share sheet for Instagram, TikTok and Messages.',
      'Approval works as before: nothing a visitor posts appears until it is approved in Studio.',
    ],
  },
  {
    version: '0.9.1',
    date: 'December 12, 2026',
    shipped: ['On phones, Explore, Stories and Areas now sit under one Menu button next to Tour, so the top bar fits the screen instead of making the page slide sideways.'],
  },
  {
    version: '0.9.0',
    date: 'December 12, 2026',
    shipped: [
      'Visitors can now leave a comment, ask a question or give a 1 to 5 star rating on every place, story and area, and on Fairhaven as a whole (on the Areas page). No account needed: a name is enough, with spam protection behind the scenes.',
      'Nothing a visitor posts appears until an author approves it in Studio. Until then it cannot be read by anyone else, including through the database directly.',
      'In Studio, Comments & ratings shows each post with its type, stars and where it was left. Authors can approve, reject, hide or delete it, and answer a question or reply publicly; the answer shows under the post.',
      'Authors who are signed in see author tools on the public pages: anything they post goes live at once under their name, marked as town steward; they can give their own rating (shown apart from the visitor average), answer questions in place, and add or remove tags.',
      'The 10 Fairhaven areas are now published, each with its own page listing its places, its tags, and its own ratings, questions and comments. A new Areas link sits in the top menu.',
      'Areas can now be tagged in Studio, like places and stories.',
    ],
    notYet: [
      'Area outlines are still not drawn, so the areas do not show as shapes on the map yet, and most places are not yet assigned to an area.',
      'Authors are not emailed when something is waiting for review; the count shows on the Studio home page.',
    ],
  },
  {
    version: '0.8.2',
    date: 'December 11, 2026',
    shipped: ['Home map: the town and place photos in the side panel now have descriptions for screen readers.'],
  },
  {
    version: '0.8.1',
    date: 'December 11, 2026',
    shipped: [
      'The painting now appears straight away, in black and white, even on a slow connection or with scripts turned off. The colour effect is layered on top once the page has loaded.',
      'Quick “Open Fairhaven” and “Guided tour” links sit under Fairhaven in the town list, and every town button has a clear name for screen readers.',
      'Fixed the two map hints running together.',
    ],
  },
  {
    version: '0.8.0',
    date: 'December 11, 2026',
    shipped: [
      'New home page: the watercolor map of Bristol County that Denis supplied, used as is. It starts in black and white. Moving the mouse paints colour back in wherever it goes, and clicking a town floods that town with colour.',
      'Every one of the 20 painted towns is clickable. Fairhaven opens its own page and guided tour; the other 19 say “coming soon”. A town goes live on its own once it has published places.',
      'On phones, tap a town to bring it into colour and see its card; swipe sideways to see the whole county.',
      'The town list beside the map works with a keyboard and screen reader, and a button shows the whole map in colour at once.',
      'The accurate county map with real town outlines is still there, at /county, linked under the painting.',
    ],
    notYet: [
      'The painting is 1536 × 1024 pixels, so it looks a little soft on large or high-resolution screens. A larger original file would fix that.',
      'The painting is illustrative, not to scale; the town hotspots were traced by hand from its outlines.',
    ],
  },
  {
    version: '0.7.1',
    date: 'December 11, 2026',
    shipped: [
      'Tour: the photo credit no longer sits on top of the “Narrated by George” line at the bottom right.',
    ],
    notYet: ['Ideas from the tour-editor shot (a scene strip and hotspot pop-ups in Studio) are not built yet.'],
  },
  {
    version: '0.7.0',
    date: 'December 11, 2026',
    shipped: [
      'New guided tour layout, with ideas from the virtual-tour shot Denis sent. Each stop now fills the screen with its photo, slowly drifting. A story card sits to the side, and a dark control bar runs along the bottom.',
      'The control bar has three views (Photo, Street level, Map), Play/Pause for George’s narration, previous and next, captions and full screen. Street level fills the whole screen so you can look around.',
      'Tap the stop name at the bottom left to open a strip of photo cards for every stop. You can filter by kind of place, search, and see a count. The current stop is highlighted.',
      'A "Next stop" button on the right shows the next place’s photo and its straight-line distance.',
      'Left out from the shot: hotspots placed inside the photos. Pinning them correctly needs Howe to mark them, and guessed positions would mislead.',
    ],
    notYet: ['The side rail of numbered stops is gone; the stop picker replaces it.'],
  },
  {
    version: '0.6.3',
    date: 'December 11, 2026',
    shipped: [
      'Narration now starts the moment you tap Start or Play, which phones (iPhone Safari especially) require before they will play sound. The same player carries on from stop to stop.',
      'Why Denis heard no sound: 0.6.1 had the old computer voices switched off and George’s recordings only arrived in 0.6.2.',
    ],
  },
  {
    version: '0.6.2',
    date: 'December 11, 2026',
    shipped: [
      'The guided tour is narrated again, now with a recorded voice: George, a warm British English stock voice from ElevenLabs, chosen by Denis. Every device hears the same voice. A line under the controls says it is an ElevenLabs voice, not Howe Allen.',
      'Each stop’s recording is made once from that stop’s text and stored. When Howe edits a stop in Studio, a fresh recording is made the next time someone plays it.',
      'Captions follow the sentence being read, and the tour moves on to the next stop when a recording ends.',
    ],
    notYet: ['The opening screen isn’t narrated: Start goes straight to stop 1.'],
  },
  {
    version: '0.6.1',
    date: 'December 11, 2026',
    shipped: [
      'Fixed: in 0.6.0, after you opened Fairhaven on the county map, its place dots all bunched up in the map’s top-left corner instead of sitting on their places. They now sit on their places and pop in one by one.',
      'Fairhaven’s Census outline fades as you zoom in, so the harbor is no longer shaded over. Also fixed "1 stories".',
    ],
  },
  {
    version: '0.6.0',
    date: 'December 11, 2026',
    shipped: [
      'New home page: a map of Bristol County with a dot for each of its 20 cities and towns. The town list comes from the Secretary of the Commonwealth, and the outlines from the US Census Bureau. Fairhaven is the one open town. It pulses, and tapping it flies in and drops a dot for each of its published places. Tap a place to see its photo and open its story. The other 19 towns show as "coming soon" and lead nowhere yet.',
      'A town turns on by itself once it has published places in Studio. Nothing is hard-coded per town.',
      'Ideas taken from the two virtual-tour shots Denis sent: interactive dots that open into the next level, a side panel that follows what you picked, photo cards for each stop, and a clear way back out ("All of Bristol County").',
      'The computer voices are switched off in the guided tour, since Denis found them poor. The tour runs silent until the recorded ElevenLabs narration is in.',
      'The tour’s cover photo now has a text description for screen readers.',
    ],
    notYet: [
      'ElevenLabs narration: two stock British male voices (George and Daniel) are ready to compare at /voices. The full tour gets recorded once Denis picks one.',
      'The guided tour redesign (photo-first stage, bottom control bar, stop picker with photo cards) is the next release.',
      'Studio tour-builder ideas from the editor shot (a strip of stops to reorder, star a cover, Play to preview) are not built yet.',
    ],
  },
  {
    version: '0.5.4',
    date: 'December 11, 2026',
    shipped: [
      'Studio was tested end to end with a signed-in test editor on a private test copy: sign in, write a place with a photo, move its pin, save, reload, preview, publish, write a journal post with that place attached, draw and drag an area outline, unpublish and delete. 22 of 25 checks passed on the first run; after the fix below, all 25 passed.',
      'Fixed what that test found: right after Publish, the public page could still show "not found" for up to a minute, and right after Unpublish an unpublished post could stay visible. Publishing and unpublishing now refresh every public page at once.',
      'The guided tour now shows the version pill, each stop on its side rail shows the place name (the current stop always, all stops on wide screens), and Howe’s photo on the opening screen has a text description for screen readers.',
    ],
    notYet: [
      'Invitations were not part of this test: a new editor accepting an emailed invite still needs a real inbox to check.',
    ],
  },
  {
    version: '0.5.3',
    date: 'December 12, 2026',
    shipped: [
      'Howe Allen’s photo and bio, taken from his profile at revolv.me, are now on the Meet your guide page, the map’s opening panel and the tour’s opening screen. townlore serves its own copy of the photo.',
      'Narration now picks a calm British English male voice from your device when it has one: Google UK English Male in Chrome, Daniel or Arthur on Apple devices, and Ryan, Thomas or George on Windows. A label under the controls says which voice is speaking.',
    ],
    notYet: [
      'The voice depends on the device, so it isn’t identical everywhere. One recorded narrator voice for every device needs a text-to-speech account. That’s waiting on Denis’s choice.',
    ],
  },
  {
    version: '0.5.2',
    date: 'December 11, 2026',
    shipped: ['Fixed: in versions 0.5.0 and 0.5.1 the guided tour showed a dark background instead of the map. The map now shows and flies from stop to stop.'],
  },
  {
    version: '0.5.1',
    date: 'December 11, 2026',
    shipped: [
      'Howe Allen as Fairhaven’s Town steward and guide. He now appears on the map’s opening panel, on the guided tour’s opening screen ("Your guide"), and on story bylines. All of these link to a new Meet your guide page.',
      'Studio town settings now have a steward section: name, title, bio with an "approved by the steward" checkbox, website, portrait photo with credit, and extra photos. Each town can have its own steward.',
    ],
    notYet: [
      'Howe’s photo and bio are not on the site yet, because we don’t have an approved photo or bio. Until they’re added, the site shows his initials instead of a photo and a one-line description of his role. Nothing is made up.',
    ],
  },
  {
    version: '0.5.0',
    date: 'December 11, 2026',
    shipped: [
      'Guided tour, inspired by CyArk Tapestry: a full-screen opening with a Start button. The map then flies from stop to stop. Each chapter has a big photo, a Street level toggle, the story, Directions and the official website. A numbered rail lets you jump between chapters, there are Previous, Play and Next controls, and every chapter has its own link. Open it from "▶ Tour" at the top of any Fairhaven page.',
      'Read-aloud narration with captions, using the voice built into your phone or browser. You can also start the tour without narration.',
      'Official website links for all 6 published places, on the map panel, the place page and the tour. Each link was opened and checked. Fort Phoenix and the State Reservation both link to the state DCR page because the town no longer has its own Fort Phoenix page.',
      'Visiting details for Fort Phoenix State Reservation: hours, parking, beach access and dog rules, from the state DCR page.',
      'Every gallery photo now shows its photographer and license under the thumbnail.',
      'Tags on all 6 places, such as charles-brigham, henry-h-rogers, revolutionary-war and beach.',
      'Studio: a Team page where owners invite people by link, revoke invitations, change roles and remove people. Also an invitation page where new editors set their own password, and a Your account page.',
    ],
    notYet: [
      'The tour visits the published places in walking order from the town center. It is not a tour written by Howe; his written tours come with the Town Journal work.',
      'Narration uses the device’s computer voice. No recorded audio yet.',
      'The Studio publishing and invitation screens still need an end-to-end test by a signed-in editor.',
      'Fairhaven High School is a working school, and its website is the school’s own page.',
    ],
  },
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
