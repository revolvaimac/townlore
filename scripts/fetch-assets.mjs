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
