// Signed-out check of the county home map. BASE defaults to http://localhost:3000.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:3000';
const results = []; const ok = (n, p, d = '') => { results.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ` — ${d}` : ''}`); };
const b = await chromium.launch();
for (const vp of [{ width: 1280, height: 860, label: 'desktop' }, { width: 390, height: 844, label: 'phone' }]) {
  const p = await (await b.newContext({ viewport: vp })).newPage();
  try {
    await p.goto(BASE + '/county'); await p.getByTestId('county-map').waitFor(); await p.waitForTimeout(3500);
    const live = await p.getByTestId('town-dot-live').count(), soon = await p.getByTestId('town-dot-soon').count();
    ok(`[${vp.label}] 20 town dots (1 live)`, live + soon === 20 && live >= 1, `${live} live, ${soon} soon`);
    const outlines = await p.evaluate(async () => (await fetch('/geo/bristol-county-towns.json')).ok);
    ok(`[${vp.label}] Census outlines served`, outlines);
    await p.getByTestId('town-dot-soon').first().click(); await p.getByTestId('town-soon').waitFor();
    ok(`[${vp.label}] Coming-soon town shows a coming-soon panel`, (await p.getByTestId('town-soon').textContent()).includes('Coming soon'));
    await p.getByTestId('county-back').click();
    await p.getByTestId('town-dot-live').first().click(); await p.getByTestId('town-live').waitFor(); await p.waitForTimeout(2000);
    const pois = await p.getByTestId('poi-dot').count(), listed = await p.getByTestId('town-place').count();
    ok(`[${vp.label}] Live town drops its place dots`, pois > 0 && pois === listed, `${pois} dots, ${listed} listed`);
    const boxes = await p.getByTestId('poi-dot').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; }));
    const mb = await p.getByTestId('county-map').boundingBox();
    const inside = boxes.filter(([x, y]) => x > mb.x + 5 && y > mb.y + 5 && x < mb.x + mb.width && y < mb.y + mb.height).length;
    ok(`[${vp.label}] Place dots sit at their own spots on the map`, new Set(boxes.map(String)).size === boxes.length && inside === boxes.length, `${inside}/${boxes.length} inside, ${new Set(boxes.map(String)).size} distinct`);
    ok(`[${vp.label}] URL has ?town=`, p.url().includes('town=fairhaven'), p.url().replace(BASE, ''));
    await p.getByTestId('town-place').first().click(); await p.getByTestId('poi-popup').waitFor({ timeout: 8000 });
    const href = await p.getByTestId('poi-popup').getAttribute('href');
    const r = await p.request.get(BASE + href); ok(`[${vp.label}] Place popup links to a live page`, r.status() === 200, `${href} → ${r.status()}`);
    await p.screenshot({ path: `/tmp/county-${vp.label}.png` });
    await p.goto(BASE + '/county?town=fairhaven'); await p.getByTestId('town-live').waitFor({ timeout: 15000 });
    ok(`[${vp.label}] Deep link opens the town`, true);
    const g = await p.request.get(BASE + '/fairhaven/guide'); const gh = await g.text();
    ok(`[${vp.label}] Tour has no device-voice option`, g.status() === 200 && !gh.includes('Start without narration'));
  } catch (e) { ok(`[${vp.label}] run`, false, e.message.split('\n')[0]); }
}
await b.close(); const f = results.filter((x) => !x).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
