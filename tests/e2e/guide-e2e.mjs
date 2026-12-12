// Signed-out check of the guided tour layout. BASE defaults to http://localhost:3000.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:3000';
const res = []; const ok = (n, p, d = '') => { res.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ` — ${d}` : ''}`); };
const b = await chromium.launch();
for (const vp of [{ width: 1280, height: 820, label: 'desktop' }, { width: 390, height: 844, label: 'phone' }]) {
  const p = await (await b.newContext({ viewport: vp })).newPage();
  try {
    await p.goto(BASE + '/fairhaven/guide'); await p.getByTestId('guide-start').click();
    await p.getByTestId('guide-card').waitFor();
    ok(`[${vp.label}] Start opens stop 1 on the photo stage`, await p.getByTestId('guide-photo').isVisible() && p.url().endsWith('/guide/1'));
    ok(`[${vp.label}] Control bar shows the stop name`, (await p.getByTestId('guide-picker-btn').textContent()).length > 3);
    await p.getByTestId('mode-street').click(); await p.getByTestId('guide-street').waitFor();
    ok(`[${vp.label}] Street level fills the stage`, ((await p.getByTestId('guide-street').boundingBox()).width) >= vp.width - 2);
    await p.getByTestId('mode-map').click();
    // The map fades in over 500 ms; wait for the fade to finish rather than a fixed delay.
    // Headless Chromium can stall CSS transitions in a page that is not painting; a screenshot forces frames.
    await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/guide-map-${vp.label}.png` });
    await p.waitForFunction(() => getComputedStyle(document.querySelector('[data-testid=guide-map]').parentElement).opacity === '1', null, { timeout: 3000 }).catch(() => {});
    const mo = await p.evaluate(() => [getComputedStyle(document.querySelector('[data-testid=guide-map]').parentElement).opacity, document.querySelector('[data-testid=mode-map]').getAttribute('aria-pressed'), document.querySelector('[data-testid=guide-map] canvas')?.clientHeight || 0]);
    ok(`[${vp.label}] Map mode shows the map`, mo[0] === '1' && mo[2] > 100, `opacity ${mo[0]}, pressed ${mo[1]}, canvas ${mo[2]}px`);
    await p.getByTestId('mode-photo').click();
    await p.getByTestId('guide-picker-btn').click(); await p.getByTestId('guide-picker').waitFor();
    const cards = await p.getByTestId('guide-picker-card').count();
    ok(`[${vp.label}] Stop picker lists every stop as a photo card`, cards >= 6, `${cards} cards`);
    await p.getByTestId('guide-picker-search').fill('fort');
    const f = await p.getByTestId('guide-picker-card').count();
    ok(`[${vp.label}] Picker search narrows the list`, f >= 1 && f < cards, `${f} for "fort"`);
    await p.getByTestId('guide-picker-card').first().click();
    await p.waitForTimeout(500);
    ok(`[${vp.label}] Choosing a card jumps to that stop`, /Fort/.test(await p.getByTestId('guide-card').textContent()), p.url().replace(BASE, ''));
    await p.getByTestId('guide-next').click(); await p.waitForTimeout(400);
    ok(`[${vp.label}] Next goes forward`, /\/guide\/\d+$/.test(p.url()));
    const cardBox = await p.getByTestId('guide-card').boundingBox(), barBox = await p.getByTestId('guide-controls').boundingBox();
    ok(`[${vp.label}] Story card sits above the control bar`, cardBox.y + cardBox.height <= barBox.y + 1, `card bottom ${Math.round(cardBox.y + cardBox.height)}, bar top ${Math.round(barBox.y)}`);
    const boxes = await p.evaluate(() => ['guide-picker-btn', 'guide-modes', 'guide-next', 'guide-play'].map((id) => { const e = document.querySelector(`[data-testid=${id}]`); if (!e) return null; const r = e.getBoundingClientRect(); return [id, Math.round(r.left), Math.round(r.right), Math.round(r.top)]; }).filter(Boolean));
    const fits = boxes.every(([, l, r]) => l >= 0 && r <= vp.width);
    ok(`[${vp.label}] Controls fit on screen`, fits, JSON.stringify(boxes));
    ok(`[${vp.label}] Version pill on tour`, await p.getByTestId('version-pill').count() === 1);
    await p.screenshot({ path: `/tmp/guide-${vp.label}.png` });
  } catch (e) { ok(`[${vp.label}] run`, false, e.message.split('\n')[0]); }
}
await b.close(); const f = res.filter((x) => !x).length; console.log(`\n${res.length - f}/${res.length} passed`); process.exit(f ? 1 : 0);
