// "Pin a place" end-to-end check. Signs in on a LOCAL server only (BASE), and checks what a signed-out
// visitor sees on LIVE (default https://townlore.vercel.app). Needs E2E_EMAIL / E2E_PASSWORD for a test editor.
// Leaves one test place published; delete it afterwards (the script prints its id).
// Signing in on a local server means live pages refresh on their 60s timer, not instantly; Studio on
// production purges them on publish.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://localhost:3000';
const LIVE = process.env.LIVE || 'https://townlore.vercel.app';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error('Refusing to sign in on a non-local host.');
const C = 'fairhaven';
const ts = Date.now().toString(36);
const NAME = `E2E pin test ${ts}`;
const P1 = `First paragraph of the E2E write-up ${ts}. It becomes the short introduction.`;
const P2 = `Second paragraph, much longer, to prove a lengthier post is kept in full ${ts}.`;
const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const shots = process.env.SHOTS || '/tmp/e2e-shots'; fs.mkdirSync(shots, { recursive: true });
const HOWE_AREAS = ['Fairhaven Center / Fort Phoenix', 'Sconticut Neck', 'West Island', 'Wilbur Point', 'East Fairhaven', 'North Fairhaven', 'Oxford Village / Poverty Point', 'Fairhaven High School Area', 'Route 6 Corridor'];

const browser = await chromium.launch();
const visitor = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.setDefaultTimeout(30000);
let id = null, url = null;
try {
  // Visitor on LIVE: areas follow Howe's list, /login goes to sign in.
  const v = await visitor.newPage();
  await v.goto(`${LIVE}/${C}/areas`, { waitUntil: 'networkidle' });
  const areasText = await v.locator('body').innerText();
  const missing = HOWE_AREAS.filter((a) => !areasText.includes(a));
  ok('Live Areas page lists all nine of Howe’s areas', !missing.length, missing.join(', '));
  ok('Live Areas page no longer lists Harborfront, Nasketucket, Winsegansett Heights', !/Harborfront|Nasketucket|Winsegansett/.test(areasText));
  await v.screenshot({ path: `${shots}/live-areas.png`, fullPage: true });
  await v.goto(`${LIVE}/login`);
  ok('Live /login opens the sign-in page', /\/studio\/login/.test(v.url()) && await v.getByRole('heading', { name: 'Sign in' }).isVisible(), v.url());
  await v.screenshot({ path: `${shots}/live-login.png` });
  const vr = await v.goto(`${LIVE}/write`);
  ok('Live /write asks a signed-out visitor to sign in', /\/studio\/login/.test(v.url()), v.url());

  // Sign in (local server, same live database).
  await page.goto(`${BASE}/login`);
  await page.fill('#email', process.env.E2E_EMAIL);
  await page.fill('#password', process.env.E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByTestId('pin-a-place').waitFor();
  ok('Author signs in and sees the Pin a place button', true);
  await page.screenshot({ path: `${shots}/dashboard.png` });
  await page.getByTestId('pin-a-place').click();
  await page.getByTestId('pin-post-form').waitFor();

  // Publishing without a pin is refused with a plain message.
  await page.getByTestId('pp-name').fill(NAME);
  await page.getByTestId('pp-publish').click();
  const err = await page.getByTestId('pp-error').textContent();
  ok('Publishing without a pin is refused clearly', /Find the address/.test(err || ''), err);

  // 1. Address → pin.
  await page.getByTestId('geocode-input').fill('50 Center Street');
  await page.getByTestId('geocode-find').click();
  await page.waitForFunction(() => /Pin: 41\.\d+/.test(document.body.innerText) || document.querySelector('[data-testid=geocode-result]'), null, { timeout: 30000 });
  if (await page.getByTestId('geocode-result').count()) await page.getByTestId('geocode-result').first().click();
  const pinText = await page.locator('text=/Pin: 41\\.\\d+/').first().textContent();
  ok('Typing an address and pressing Find drops a pin', /Pin: 41\.\d+, -70\.\d+/.test(pinText || ''), pinText);
  const addr = await page.getByTestId('pp-address').inputValue();
  ok('The address box fills in from the search', /Center/i.test(addr), addr);
  // 2. Area + kind.
  await page.getByTestId('pp-area').filter({ hasText: 'Fairhaven Center / Fort Phoenix' }).click();
  const cats = await page.locator('[data-testid=pp-category] option').count();
  if (cats > 1) await page.getByTestId('pp-category').selectOption({ index: 1 });
  // 4. Write-up.
  await page.locator('[data-testid=pin-post-form] textarea').first().fill(`${P1}\n\n${P2}`);
  await page.screenshot({ path: `${shots}/composer-filled.png`, fullPage: true });
  await page.getByTestId('pp-publish').click();
  await page.getByTestId('pin-post-done').waitFor({ timeout: 45000 });
  url = await page.getByTestId('pin-post-view').getAttribute('href');
  id = new URL(page.url()).searchParams.get('id');
  ok('Publish shows “It’s on the map” with a link', /It’s on the map/.test(await page.getByTestId('pin-post-done').innerText()), `${url} id=${id}`);
  await page.screenshot({ path: `${shots}/composer-done.png` });

  // Visitor on LIVE sees the new place page and the pin data.
  const r = await v.goto(LIVE + url, { waitUntil: 'networkidle' });
  const body = await v.locator('body').innerText();
  ok('Live place page loads for a signed-out visitor', r.status() === 200, `${r.status()} ${LIVE}${url}`);
  ok('Live place page shows the whole write-up', body.includes(P1) && body.includes(P2));
  ok('Live place page shows its area', body.toLowerCase().includes('fairhaven center / fort phoenix'));
  await v.screenshot({ path: `${shots}/live-place.png`, fullPage: true });
  await v.goto(`${LIVE}/${C}`, { waitUntil: 'networkidle' });
  const html = await v.content();
  ok('Live Fairhaven map includes the new pin', html.includes(NAME));
  await v.screenshot({ path: `${shots}/live-map.png` });

  // Edit it in the same simple page.
  await page.goto(`${BASE}/studio/${C}`);
  await page.locator(`a:has-text("${NAME}")`).first().click();
  await page.getByTestId('pin-post-form').waitFor();
  ok('Clicking the place in the list reopens the simple page', page.url().includes(`/write?id=${id}`), page.url().replace(BASE, ''));
  const ta = page.locator('[data-testid=pin-post-form] textarea').first();
  await ta.fill(`${P1}\n\n${P2}\n\nEdited ${ts}.`);
  await page.getByTestId('pp-publish').click();
  await page.getByTestId('pin-post-done').waitFor({ timeout: 45000 });
  await v.goto(LIVE + url, { waitUntil: 'networkidle' });
  ok('An edit shows on the live page straight away', (await v.locator('body').innerText()).includes(`Edited ${ts}.`));
} catch (e) {
  ok('Script ran without errors', false, String(e).slice(0, 400));
  await page.screenshot({ path: `${shots}/error.png`, fullPage: true }).catch(() => {});
} finally {
  await browser.close();
  console.log(`TEST_PLACE_ID=${id}`);
  const failed = results.filter((x) => !x.pass).length;
  console.log(`${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}
