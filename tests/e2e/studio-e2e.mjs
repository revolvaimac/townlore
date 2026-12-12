// Studio end-to-end check. Run against a LOCAL server only (BASE defaults to http://localhost:3000).
// Needs E2E_EMAIL and E2E_PASSWORD for a test editor. Creates test content, publishes, unpublishes and deletes it.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:3000';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error('Refusing to run against a non-local host.');
const C = 'fairhaven';
const ts = Date.now().toString(36);
const PLACE = `E2E test place ${ts}`, PSLUG = `e2e-test-place-${ts}`;
const STORY = `E2E test post ${ts}`, SSLUG = `e2e-test-post-${ts}`;
const AREA = `E2E test area ${ts}`;
const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const shots = process.env.SHOTS || '/tmp/e2e-shots'; fs.mkdirSync(shots, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.on('dialog', (d) => d.accept());
page.setDefaultTimeout(30000);
const status = async () => (await page.getByTestId('editor-status').textContent({ timeout: 30000 }))?.trim();
const waitStatus = async (re) => { await page.waitForFunction((src) => new RegExp(src).test(document.querySelector('[data-testid=editor-status]')?.textContent || ''), re.source, { timeout: 45000 }); return status(); };
const pub = async (path) => { const p = await ctx.newPage(); const r = await p.goto(BASE + path); const t = await p.content(); await p.close(); return { code: r.status(), html: t }; };

let placeId = null, storyId = null, areaId = null;
try {
  // 0. A test photo made on the spot (a plain rendered card, not a real place).
  const img = await ctx.newPage();
  await img.setContent('<div style="width:900px;height:600px;background:linear-gradient(135deg,#2f6f8f,#e9c58f);display:grid;place-items:center;font:48px serif;color:white">E2E test photo</div>');
  const photo = `${shots}/test-photo.jpg`;
  await img.locator('div').screenshot({ path: photo, type: 'jpeg', quality: 80 }); await img.close();

  // 1. Signed out: Studio sends you to sign in.
  await page.goto(`${BASE}/studio/${C}`);
  ok('Signed-out visitor is sent to sign in', page.url().includes('/studio/login'), page.url().replace(BASE, ''));

  // 2. Sign in as the test editor.
  await page.fill('#email', process.env.E2E_EMAIL);
  await page.fill('#password', process.env.E2E_PASSWORD);
  await page.click('button:has-text("Sign in")');
  await page.waitForURL(`**/studio/${C}`, { timeout: 45000 });
  ok('Editor signs in and lands on the dashboard', await page.getByTestId('add-place').isVisible());

  // 3. Roles: an editor has no team or settings access.
  ok('Editor does not see Team link', (await page.getByTestId('team-link').count()) === 0);
  await page.goto(`${BASE}/studio/${C}/team`);
  ok('Editor opening /team is sent back to the dashboard', !page.url().includes('/team'), page.url().replace(BASE, ''));

  // 4. New place with pin + photo, save draft.
  await page.goto(`${BASE}/studio/${C}/places/new`);
  await page.getByTestId('place-name').fill(PLACE);
  await page.getByTestId('coords').fill('41.6357, -70.9034'); await page.getByTestId('coords').press('Enter');
  await page.getByTestId('place-summary').fill('Automated end-to-end test entry. It will be deleted.');
  await page.fill('#slug', PSLUG);
  await page.getByTestId('photo-input').setInputFiles(photo);
  await page.getByTestId('crop-done').click();
  await page.getByTestId('photo-preview').waitFor({ timeout: 45000 });
  const photoUrl = await page.getByTestId('photo-preview').getAttribute('src');
  ok('Photo uploads through the cropper', /^https:\/\/.+\/storage\/v1\/object\/public\//.test(photoUrl || ''), (photoUrl || '').split('/').slice(-2).join('/'));
  await page.getByTestId('photo-alt').fill('Test gradient card');
  await page.getByTestId('save-draft').click();
  await page.waitForURL(/\/places\/[0-9a-f-]{36}/, { timeout: 45000 });
  placeId = page.url().match(/places\/([0-9a-f-]{36})/)[1];
  await page.reload();
  ok('Draft place survives a reload', (await page.getByTestId('place-name').inputValue()) === PLACE && (await page.getByTestId('photo-preview').count()) === 1);
  ok('Draft is marked Not published', (await page.getByTestId('live-state').textContent()).includes('Not published'));
  let r = await pub(`/${C}/places/${PSLUG}`);
  ok('Draft place is hidden from the public', r.code === 404, `HTTP ${r.code}`);

  // 5. Move the pin, save, reload.
  await page.getByTestId('coords').fill('41.6362, -70.9028'); await page.getByTestId('coords').press('Enter');
  await page.getByTestId('save-draft').click(); await waitStatus(/Draft saved/);
  await page.reload();
  ok('Moved pin is saved', (await page.getByTestId('coords').inputValue()) === '41.6362, -70.9028', await page.getByTestId('coords').inputValue());

  // 6. Preview opens with a banner.
  const [pv] = await Promise.all([ctx.waitForEvent('page'), page.getByTestId('preview').click()]);
  await pv.waitForLoadState('domcontentloaded'); await pv.getByTestId('preview-banner').waitFor({ timeout: 45000 });
  ok('Preview opens in a new tab with the draft', (await pv.content()).includes(PLACE));
  await pv.screenshot({ path: `${shots}/preview-place.png` }); await pv.close();

  // 7. Publish, check public page.
  await page.getByTestId('publish').click(); const ps = await waitStatus(/Published|not published/);
  ok('Publish succeeds', /^Published/.test(ps), ps);
  r = await pub(`/${C}/places/${PSLUG}`);
  ok('Published place is public with its photo', r.code === 200 && r.html.includes(PLACE) && r.html.includes(photoUrl.split('/').pop()), `HTTP ${r.code}`);

  // 8. Journal post with the place attached.
  await page.goto(`${BASE}/studio/${C}/stories/new`);
  await page.getByTestId('story-title').fill(STORY);
  await page.fill('#summary', 'Automated end-to-end test post. It will be deleted.');
  await page.fill('#slug', SSLUG);
  await page.getByTestId('add-stop').selectOption(placeId); await page.getByTestId('add-stop-btn').click();
  await page.getByTestId('save-draft').click();
  await page.waitForURL(/\/stories\/[0-9a-f-]{36}/, { timeout: 45000 });
  storyId = page.url().match(/stories\/([0-9a-f-]{36})/)[1];
  await page.reload();
  ok('Post draft keeps its attached place after reload', (await page.getByTestId('stop').count()) === 1 && (await page.getByTestId('stops').textContent()).includes(PLACE));
  await page.getByTestId('publish').click(); const ss = await waitStatus(/Published|not published/);
  ok('Post publishes', /^Published/.test(ss), ss);
  r = await pub(`/${C}/stories/${SSLUG}`);
  ok('Public post shows the attached place', r.code === 200 && r.html.includes(STORY) && r.html.includes(PLACE), `HTTP ${r.code}`);
  r = await pub(`/${C}/places/${PSLUG}`);
  ok('Place page links back to the post', r.html.includes(STORY));

  // 9. Unpublish post and place.
  await page.getByTestId('unpublish').click(); await waitStatus(/Unpublished/);
  r = await pub(`/${C}/stories/${SSLUG}`);
  ok('Unpublished post is hidden', r.code === 404, `HTTP ${r.code}`);
  await page.goto(`${BASE}/studio/${C}/places/${placeId}`);
  await page.getByTestId('unpublish').click(); await waitStatus(/Unpublished/);
  r = await pub(`/${C}/places/${PSLUG}`);
  ok('Unpublished place is hidden', r.code === 404, `HTTP ${r.code}`);
  await page.locator('details[data-testid=history] summary').click();
  ok('Revision history records publish and unpublish', (await page.getByTestId('history').textContent()).match(/Published[\s\S]*Unpublished|Unpublished[\s\S]*Published/) != null);

  // 10. Area outline: draw 3 corners, save, reload, drag a corner, save, reload.
  await page.goto(`${BASE}/studio/${C}/neighborhoods?id=new`);
  await page.getByTestId('area-name').fill(AREA);
  const map = page.getByTestId('area-map'); await page.waitForTimeout(2500);
  const bb = await map.boundingBox();
  for (const [x, y] of [[0.4, 0.4], [0.6, 0.4], [0.5, 0.6]]) { await page.mouse.click(bb.x + bb.width * x, bb.y + bb.height * y); await page.waitForTimeout(300); }
  ok('Three corners drawn', (await page.getByTestId('corner-count').textContent()).startsWith('3 corners'));
  await page.getByTestId('save-draft').click();
  await page.waitForURL(/neighborhoods\?id=[0-9a-f-]{36}/, { timeout: 45000 });
  areaId = page.url().match(/id=([0-9a-f-]{36})/)[1];
  await page.reload(); await page.waitForTimeout(2500);
  const geo1 = await page.locator('input[name=geojson]').inputValue();
  ok('Outline survives a reload', (await page.getByTestId('corner-count').textContent()).startsWith('3 corners'));
  const corner = page.getByTestId('corner').first(); const cb = await corner.boundingBox();
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await page.mouse.down();
  await page.mouse.move(cb.x + 60, cb.y + 40, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(400);
  await page.getByTestId('save-draft').click(); await waitStatus(/Draft saved/);
  await page.reload(); await page.waitForTimeout(2500);
  const geo2 = await page.locator('input[name=geojson]').inputValue();
  ok('Dragged corner is saved', geo1 && geo2 && geo1 !== geo2);
  await page.screenshot({ path: `${shots}/area-editor.png` });
} catch (e) {
  ok('Run finished without an error', false, e.message.split('\n')[0]);
  await page.screenshot({ path: `${shots}/error.png` }).catch(() => {});
} finally {
  // 11. Clean up through the UI (Delete is offered only when not live).
  for (const [kind, id] of [['stories', storyId], ['places', placeId]]) {
    if (!id) continue;
    try {
      await page.goto(`${BASE}/studio/${C}/${kind}/${id}`);
      if (await page.getByTestId('unpublish').count()) { await page.getByTestId('unpublish').click(); await waitStatus(/Unpublished/); }
      await page.locator('button:has-text("Delete")').click(); await page.waitForURL(`**/studio/${C}`, { timeout: 45000 });
      ok(`Test ${kind === 'places' ? 'place' : 'post'} deleted`, true);
    } catch (e) { ok(`Test ${kind} deleted`, false, e.message.split('\n')[0]); }
  }
  if (areaId) {
    try {
      await page.goto(`${BASE}/studio/${C}/neighborhoods?id=${areaId}`);
      await page.locator('button:has-text("Delete")').click(); await page.waitForURL(`**/studio/${C}`, { timeout: 45000 });
      ok('Test area deleted', true);
    } catch (e) { ok('Test area deleted', false, e.message.split('\n')[0]); }
  }
  await browser.close();
  fs.writeFileSync(`${shots}/results.json`, JSON.stringify({ base: BASE, ts, results }, null, 2));
  const failed = results.filter((x) => !x.pass).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}
