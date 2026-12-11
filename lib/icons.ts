// Stroke glyphs on a 24x24 grid. Shared by map markers, legend chips and Studio.
export const ICONS: Record<string, string> = {
  pin: 'M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z M12 8.5v3',
  landmark: 'M3 21h18 M5 21V11 M19 21V11 M9.7 21V11 M14.3 21V11 M2.5 10.5 12 4l9.5 6.5z',
  columns: 'M4 20h16 M6 20V9 M10 20V9 M14 20V9 M18 20V9 M3 9h18 M5 6h14',
  anchor: 'M12 8V21 M5 13a7 7 0 0 0 14 0 M8 11h8 M12 3a2.2 2.2 0 1 1 0 4.4a2.2 2.2 0 1 1 0-4.4z',
  house: 'M3 11.5 12 4l9 7.5 M5.5 10v10h13V10 M10 20v-5.5h4V20',
  wave: 'M2 10c2.5-2.5 5-2.5 7 0s4.5 2.5 6.5 0 4.5-2.5 6.5 0 M2 16c2.5-2.5 5-2.5 7 0s4.5 2.5 6.5 0 4.5-2.5 6.5 0',
  tree: 'M12 3 18 12h-4l4 6H6l4-6H6z M12 18v3',
  trail: 'M7 21c0-5 10-4 10-9S9 8 9 3 M5 3h6 M15 21h4',
  museum: 'M3 21h18 M4 9.5h16 M12 3l9 5H3z M6.5 9.5v8 M10.2 9.5v8 M13.8 9.5v8 M17.5 9.5v8 M4 18.5h16',
  church: 'M12 2v4.5 M10 4.2h4 M8 21V11l4-4 4 4v10 M4 21v-6l4-2 M20 21v-6l-4-2 M10.8 21v-4h2.4v4',
  monument: 'M10 21 11 6l1-3 1 3 1 15z M6.5 21h11',
  cup: 'M4 9h12.5v4.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M16.5 10h1.8a2.2 2.2 0 0 1 0 4.4h-1.8 M7.5 3.5v3 M11.5 3.5v3',
  bag: 'M5 8.5h14l-1.2 12.5H6.2z M9 8.5V7a3 3 0 0 1 6 0v1.5',
  star: 'M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.5l-5.4 2.9 1.2-5.9-4.4-4.1 6-.7z',
  calendar: 'M4 6h16v15H4z M4 10.5h16 M8.5 3.5v4 M15.5 3.5v4',
  key: 'M14.5 9.5a4.5 4.5 0 1 1 0 .01 M11.3 12.7 3.5 20.5 M6 18l2.5 2.5 M8 16l2 2',
};
export const ICON_NAMES = Object.keys(ICONS);

export function iconPath(name: string) { return ICONS[name] || ICONS.pin; }

/** Marker artwork as an SVG string: colored disc, ivory ring, white glyph. */
export function markerSvg(icon: string, color: string, size = 34, selected = false) {
  const ring = selected ? '#1F2A33' : '#FBF8F2';
  const rw = selected ? 3.2 : 2.2;
  const r = size / 2 - rw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="${color}" stroke="${ring}" stroke-width="${rw}"/>` +
    `<g transform="translate(${size / 2 - 9.6} ${size / 2 - 9.6}) scale(0.8)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPath(icon)}"/></g></svg>`;
}
