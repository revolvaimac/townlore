// Signed-out check of the watercolor home map. BASE defaults to http://localhost:3000.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:3000';
// Town label points come from lib/county-art.ts (copied next to this script as county-art.ts, or read from the repo).
const src = readFileSync(new URL('./county-art.ts', import.meta.url), 'utf8');
const LABELS = [...src.matchAll(/name: "([^"]+)", label: \[(\d+), (\d+)\]/g)].map((m) => ({ name: m[1], x: +m[2], y: +m[3] }));
const res = []; const ok = (n, p, d = '') => { res.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ` — ${d}` : ''}`); };
const sat = (p, pts) => p.evaluate((pts) => {
  const c = document.querySelector('[data-testid=wc-canvas]'); const g = c.getContext('2d');
  let s = 0; for (const [x, y] of pts) { const d = g.getImageData(x, y, 1, 1).data; s += Math.max(d[0], d[1], d[2]) - Math.min(d[0], d[1], d[2]); }
  return s / pts.length;
}, pts);
// Points inside the painted regions (artwork pixels), away from labels.
const FAIRHAVEN = [[1420, 810], [1300, 820], [1480, 800], [1380, 870]];
const TAUNTON = [[760, 320], [700, 300], [840, 330]];
const b = await chromium.launch();
for (const vp of [{ viewport: { width: 1280, height: 860 }, label: 'desktop' }, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, label: 'phone' }]) {
  const ctx = await b.newContext(vp); const p = await ctx.newPage();
  const L = vp.label;
  const toScreen = async (x, y) => {
    // On phones the map scrolls sideways: bring the point into view first.
    await p.evaluate(([x]) => { const sc = document.querySelector('[data-testid=wc-scroller]'); const c = document.querySelector('[data-testid=wc-canvas]'); sc.scrollLeft = Math.max(0, (x / 1536) * c.clientWidth - sc.clientWidth / 2); }, [x]);
    await p.evaluate(([y]) => { const c = document.querySelector('[data-testid=wc-canvas]'); const r = c.getBoundingClientRect(); window.scrollBy(0, r.top + (y / 1024) * r.height - innerHeight / 2); }, [y]);
    const bb = await p.getByTestId('wc-canvas').boundingBox();
    return [bb.x + (x / 1536) * bb.width, bb.y + (y / 1024) * bb.height];
  };
  const tap = async (x, y) => { const [sx, sy] = await toScreen(x, y); if (vp.hasTouch) await p.touchscreen.tap(sx, sy); else await p.mouse.click(sx, sy); await p.waitForTimeout(700); };
  try {
    await p.goto(BASE + '/');
    await p.waitForSelector('[data-testid=wc-canvas][data-loaded="1"]', { timeout: 20000 }); await p.waitForTimeout(400);
    const g0 = await sat(p, [...FAIRHAVEN, ...TAUNTON]);
    ok(`[${L}] Map starts in black and white`, g0 < 3, `colour ${g0.toFixed(1)}`);
    const btns = p.getByTestId('wc-town-btn');
    ok(`[${L}] All 20 towns listed (1 open, 19 coming soon)`, (await btns.count()) === 20 && (await p.locator('[data-testid=wc-town-btn][data-live="1"]').count()) === 1, `${await btns.count()} towns`);
    if (!vp.hasTouch) {
      const [sx, sy] = await toScreen(1000, 560);
      for (let i = 0; i < 12; i++) await p.mouse.move(sx + i * 10, sy + (i % 3) * 6);
      await p.waitForTimeout(400);
      const gm = await sat(p, [[1030, 565], [1060, 570]]);
      ok(`[${L}] Moving the mouse paints colour in`, gm > 15, `colour ${gm.toFixed(1)} where the mouse went`);
      ok(`[${L}] Hovering a town outlines it`, (await p.getByTestId('wc-outline').count()) >= 1);
    }
    await tap(1420, 810);
    await p.getByTestId('wc-live').waitFor({ timeout: 5000 }); await p.waitForTimeout(900);
    const gf = await sat(p, FAIRHAVEN), gt = await sat(p, TAUNTON);
    ok(`[${L}] Choosing Fairhaven turns it to colour`, gf > 25 && gt < 3, `Fairhaven ${gf.toFixed(1)}, Taunton ${gt.toFixed(1)}`);
    ok(`[${L}] Fairhaven panel offers Open and Guided tour`, (await p.getByTestId('wc-open').isVisible()) && (await p.getByTestId('wc-tour').isVisible()));
    await tap(760, 320);
    await p.getByTestId('wc-soon').waitFor({ timeout: 5000 });
    ok(`[${L}] A coming-soon town says so`, /Taunton/.test(await p.getByTestId('wc-soon').textContent()));
    if (!vp.hasTouch) {
      // Every painted label opens its own town.
      const wrong = [];
      for (const t of LABELS) {
        await tap(t.x, t.y);
        const h = await p.locator('[data-testid=wc-panel] h1').first().textContent();
        if (h.trim() !== t.name) wrong.push(`${t.name}→${h.trim()}`);
      }
      ok(`[${L}] Clicking each of the ${LABELS.length} painted towns opens that town`, LABELS.length === 20 && !wrong.length, wrong.join(', '));
      await p.getByTestId('wc-color-all').click(); await p.waitForTimeout(1200);
      const ga = await sat(p, [...TAUNTON, [210, 230], [700, 900]]);
      ok(`[${L}] "Show it all in colour" colours the whole map`, ga > 25, `colour ${ga.toFixed(1)}`);
      await p.getByTestId('wc-color-all').click();
    }
    // Keyboard: the town list works without a mouse.
    await p.getByText('← All towns').first().click();
    await p.locator('[data-testid=wc-town-btn][data-live="1"]').focus(); await p.keyboard.press('Enter');
    await p.getByTestId('wc-live').waitFor({ timeout: 5000 });
    ok(`[${L}] Keyboard: town list opens Fairhaven`, true);
    if (vp.hasTouch) {
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(`[${L}] Page doesn't scroll sideways (only the map does)`, over <= 0, `${over}px extra`);
    }
    ok(`[${L}] Version pill on home`, await p.getByText(/^v\d+\.\d+\.\d+/).first().isVisible().catch(() => false) || (await p.content()).includes('what’s new'));
    await p.getByTestId('wc-open').click(); await p.waitForURL(/\/fairhaven$/, { timeout: 15000 });
    ok(`[${L}] Open Fairhaven goes to its map`, true, p.url().replace(BASE, ''));
    await p.goto(BASE + '/county'); await p.getByTestId('county-map').waitFor({ timeout: 15000 });
    ok(`[${L}] Accurate county map still at /county`, true);
  } catch (e) { ok(`[${L}] run`, false, e.message.split('\n')[0]); }
  await ctx.close();
}
// Without scripts (or before they load) the painting still shows, with a way into the open town.
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, javaScriptEnabled: false }); const p = await ctx.newPage();
  await p.goto(BASE + '/'); await p.waitForLoadState('load');
  const im = await p.evaluate(() => { const i = document.querySelector('[data-testid=wc-image]'); return i ? [i.naturalWidth, i.getBoundingClientRect().height, i.alt.length] : null; });
  ok('[no scripts] Painting shows without scripts', !!im && im[0] === 1536 && im[1] > 300 && im[2] > 20, JSON.stringify(im));
  ok('[no scripts] No "Loading the map" placeholder', !(await p.content()).includes('Loading the map'));
  ok('[no scripts] Open Fairhaven link works without scripts', (await p.getByTestId('wc-quick-open').getAttribute('href')) === '/fairhaven');
  await ctx.close();
}
// On a slow connection the colour layer still arrives (never stuck).
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } }); const p = await ctx.newPage();
  await p.route('**/art/bristol-county-watercolor.jpg', async (r) => { await new Promise((z) => setTimeout(z, 4000)); await r.continue(); });
  await p.goto(BASE + '/');
  const early = await p.getByTestId('wc-image').isVisible();
  await p.waitForSelector('[data-testid=wc-canvas][data-loaded="1"]', { timeout: 30000 }).then(() => true, () => false).then((v) => ok('[slow] Colour layer arrives after a 4 s image delay', early && v, `image shown early: ${early}`));
  const hint = await p.getByTestId('wc-hint').innerText();
  ok('[slow] Hint lines are separated', !/it\.Tap/.test(hint), hint.replace(/\n/g, ' | '));
  await ctx.close();
}
await b.close();
console.log(`\n${res.filter(Boolean).length}/${res.length} passed`);
process.exit(res.every(Boolean) ? 0 : 1);
