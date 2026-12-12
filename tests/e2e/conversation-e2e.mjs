// Comments, questions, ratings and moderation: the full visitor submit -> author approve -> public display loop.
// LIVE: the public site, used only as a signed-out visitor (default https://townlore.vercel.app).
// LOCAL: a local server on the same database, where the test editor signs in (never sign in on the live host).
// Needs E2E_EMAIL, E2E_PASSWORD, SUPABASE_URL, SUPABASE_ANON_KEY. Deletes everything it posts.
import { chromium } from 'playwright';
import fs from 'node:fs';

const LIVE = process.env.LIVE || 'https://townlore.vercel.app';
const LOCAL = process.env.BASE || 'http://localhost:3000';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(LOCAL)) throw new Error('Author steps must run against a local server.');
const C = 'fairhaven', AREA = process.env.AREA || 'fairhaven-center', PLACE = process.env.PLACE || 'millicent-library';
const ts = Date.now().toString(36);
const RATE_TEXT = `E2E visitor rating ${ts}`, Q_TEXT = `E2E visitor question ${ts}?`, SPAM_TEXT = `E2E rejected comment ${ts}`;
const ANSWER = `E2E author answer ${ts}`, AUTHOR_NOTE = `E2E author note ${ts}`, TAG = `e2e-${ts}`;
const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass: !!pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };
const shots = process.env.SHOTS || '/tmp/conv-shots'; fs.mkdirSync(shots, { recursive: true });
const rest = (q) => fetch(`${process.env.SUPABASE_URL}/rest/v1/${q}`, { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}` } }).then((r) => r.json());

const browser = await chromium.launch();
const visitor = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const author = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const v = await visitor.newPage(); const a = await author.newPage();
for (const p of [v, a]) { p.setDefaultTimeout(30000); p.on('dialog', (d) => d.accept()); }
const mine = (t) => `[data-testid=comment]:has-text("${t}"), [data-testid=question]:has-text("${t}")`;
// The live pages are cached for up to 60 s; author actions purge them, so reload until the change shows.
async function waitLive(page, url, pred, label, tries = 12) {
  for (let i = 0; i < tries; i++) { await page.goto(url + (url.includes('?') ? '&' : '?') + 'r=' + i, { waitUntil: 'domcontentloaded' }); if (await pred()) return true; await page.waitForTimeout(5000); }
  ok(label, false, 'timed out'); return false;
}
async function post(page, url, mode, { name, body, stars }) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('fab-dock').waitFor();
  await page.waitForTimeout(1500); // let the page hydrate
  await page.getByTestId(`fab-${mode}`).click({ force: true });
  await page.getByTestId('fab-panel').waitFor();
  await page.waitForFunction(() => Number(document.querySelector('input[name=t]')?.value) > 0, null, { timeout: 30000 });
  if (stars) await page.getByTestId(`star-${stars}`).click();
  if (name) await page.getByTestId('comment-name').fill(name);
  if (body) await page.getByTestId('comment-body').fill(body);
  await page.waitForTimeout(2800); // the form rejects posts made in under 2.5 s
  await page.getByTestId('comment-submit').click();
  return (await page.getByTestId('comment-status').textContent({ timeout: 30000 }))?.trim();
}

try {
  const areaUrl = `${LIVE}/${C}/areas/${AREA}`, placeUrl = `${LIVE}/${C}/places/${PLACE}`;
  // 1. Areas are public and linked.
  await v.goto(`${LIVE}/${C}/areas`, { waitUntil: 'domcontentloaded' });
  ok('Areas page lists the published areas', (await v.getByTestId('area-item').count()) >= 10, `${await v.getByTestId('area-item').count()} areas`);
  ok('Areas link in the top menu', await v.getByTestId('nav-areas').isVisible());
  await v.goto(areaUrl, { waitUntil: 'domcontentloaded' });
  ok('Area page shows its places', (await v.getByTestId('area-place').count()) > 0, `${await v.getByTestId('area-place').count()} places`);
  ok('Floating buttons for question, comment, rating and share are on screen', (await Promise.all(['question', 'comment', 'rate', 'share'].map((m) => v.getByTestId(`fab-${m}`).isVisible()))).every(Boolean));
  const y1 = (await v.getByTestId('fab-question').boundingBox()).y; await v.waitForTimeout(800); const y2 = (await v.getByTestId('fab-question').boundingBox()).y;
  ok('Floating buttons are animated (they bob)', Math.abs(y1 - y2) > 0.5, `moved ${Math.abs(y1 - y2).toFixed(1)}px`);
  await v.waitForTimeout(1500); await v.getByTestId('fab-share').click({ force: true });
  ok('Share button opens share links', await v.locator('[data-testid=fab-panel] [data-share=Facebook]').isVisible() && await v.locator('[data-testid=fab-panel] [data-share=copy]').isVisible());
  await v.keyboard.press('Escape');
  ok('Escape closes the panel', (await v.getByTestId('fab-panel').count()) === 0);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const ph = await phone.newPage();
  await ph.goto(areaUrl, { waitUntil: 'domcontentloaded' }); await ph.getByTestId('fab-dock').waitFor(); await ph.waitForTimeout(1500);
  const box = await ph.getByTestId('fab-dock').boundingBox();
  const sw = await ph.evaluate(() => document.documentElement.scrollWidth);
  ok('Phone: buttons sit in a bar at the bottom, page does not slide sideways', box && box.y > 700 && box.x >= 0 && box.x + box.width <= 390 && sw <= 390, `dock ${JSON.stringify(box)}, page width ${sw}`);
  await ph.getByTestId('fab-question').tap({ force: true }); await ph.getByTestId('fab-panel').waitFor(); await ph.waitForTimeout(600);
  const pb = await ph.getByTestId('fab-panel').boundingBox();
  ok('Phone: question panel opens as a sheet above the buttons', pb && pb.x >= 0 && pb.x + pb.width <= 390 && pb.y + pb.height <= box.y + 2, JSON.stringify(pb));
  await ph.screenshot({ path: `${shots}/0-phone-question.png` }); await phone.close();
  ok('Signed-out visitor sees no author tools', (await v.getByTestId('author-tags').count()) === 0 && (await v.getByTestId('author-banner').count()) === 0);

  // 2. Visitor posts: a rating with words on an area, a question on a place, and a comment that will be rejected.
  const s1 = await post(v, areaUrl, 'rate', { name: 'E2E Visitor', body: RATE_TEXT, stars: 4 });
  ok('Visitor rating is accepted and held for review', /will appear once/.test(s1 || ''), s1);
  await v.screenshot({ path: `${shots}/1-visitor-rated.png`, fullPage: true });
  const s2 = await post(v, placeUrl, 'question', { name: 'E2E Visitor', body: Q_TEXT });
  ok('Visitor question is accepted and held for review', /question will appear/.test(s2 || ''), s2);
  const s3 = await post(v, placeUrl, 'comment', { name: 'E2E Spammer', body: SPAM_TEXT });
  ok('Visitor comment is accepted and held for review', /comment will appear/.test(s3 || ''), s3);

  // 3. Pending posts are invisible: on the page and straight from the database API.
  await v.goto(areaUrl + '?x=1', { waitUntil: 'domcontentloaded' });
  ok('Pending rating is not shown on the live page', (await v.locator(mine(RATE_TEXT)).count()) === 0);
  const leak = await rest(`comments?select=id,body,status&body=like.*${ts}*`);
  ok('Pending posts cannot be read through the database API', Array.isArray(leak) && leak.length === 0, JSON.stringify(leak).slice(0, 120));
  const forged = await fetch(`${process.env.SUPABASE_URL}/rest/v1/comments`, { method: 'POST', headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${process.env.SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ community_id: '00000000-0000-0000-0000-000000000000', place_id: null, story_id: null, neighborhood_id: null, author_name: 'E2E Forger', body: `E2E forged approved ${ts}`, status: 'approved', is_author: true, reply: 'fake' }) });
  const forgedRead = await rest(`comments?select=id&body=like.*forged*${ts}*`);
  ok('A forged "approved" post from the API is not public', forgedRead.length === 0, `insert HTTP ${forged.status}`);

  // 4. Author signs in (local server, same database) and moderates.
  await a.goto(`${LOCAL}/studio/login?next=/studio/${C}/comments`);
  await a.fill('#email', process.env.E2E_EMAIL); await a.fill('#password', process.env.E2E_PASSWORD);
  await a.click('button:has-text("Sign in")');
  await a.waitForURL((u) => u.pathname.startsWith(`/studio/${C}`), { timeout: 45000, waitUntil: 'commit' });
  await a.goto(`${LOCAL}/studio/${C}/comments`, { waitUntil: 'domcontentloaded' }); await a.waitForTimeout(3000);
  const qRate = a.locator(`[data-testid=queue-item]:has-text("${RATE_TEXT}")`), qQ = a.locator(`[data-testid=queue-item]:has-text("${Q_TEXT}")`), qSpam = a.locator(`[data-testid=queue-item]:has-text("${SPAM_TEXT}")`);
  ok('Studio queue shows the pending rating with its stars and area', (await qRate.count()) === 1 && /★★★★☆/.test(await qRate.textContent()) && /area/.test(await qRate.textContent()));
  ok('Studio queue shows the pending question', (await qQ.count()) === 1 && /Question/.test(await qQ.textContent()));
  await a.screenshot({ path: `${shots}/2-studio-queue.png`, fullPage: true });
  await qRate.getByTestId('approve').click(); await qRate.waitFor({ state: 'detached', timeout: 30000 });
  ok('Author approves the rating', true);
  await qQ.getByTestId('reply-open').click(); await qQ.getByTestId('reply-text').fill(ANSWER); await qQ.getByTestId('reply-approve').click();
  await qQ.waitFor({ state: 'detached', timeout: 30000 });
  ok('Author approves and answers the question', true);
  await qSpam.getByTestId('reject').click(); await qSpam.waitFor({ state: 'detached', timeout: 30000 });
  ok('Author rejects the spam comment', true);

  // 5. Author tools on the public page (local, signed in): own rating + note, and a tag.
  await a.goto(`${LOCAL}/${C}/areas/${AREA}`, { waitUntil: 'domcontentloaded' });
  await a.getByTestId('author-tags').waitFor();
  ok('Signed-in author sees author tools on the area page', await a.getByTestId('author-tags').isVisible());
  const s4 = await post(a, `${LOCAL}/${C}/areas/${AREA}`, 'rate', { body: AUTHOR_NOTE, stars: 5 });
  ok('Author rating goes live at once', /live now/.test(s4 || ''), s4);
  await a.getByTestId('fab-panel').waitFor({ state: 'detached', timeout: 10000 });
  ok('Panel closes by itself after posting', true);
  await a.getByTestId('author-tag-input').fill(TAG); await a.getByTestId('author-tag-add').click();
  await a.waitForSelector(`text=#${TAG}`, { timeout: 30000 });
  ok('Author adds a tag to the area', true);

  // 6. Signed-out visitor on the live site sees the approved results.
  await waitLive(v, areaUrl, async () => (await v.locator(mine(RATE_TEXT)).count()) === 1 && (await v.locator(mine(AUTHOR_NOTE)).count()) === 1 && (await v.locator(`text=#${TAG}`).count()) > 0, 'Live area page shows the approved posts');
  ok('Live: approved visitor rating shows with its words', (await v.locator(mine(RATE_TEXT)).count()) === 1);
  ok('Live: visitor rating average is shown', /from \d+ visitor rating/.test(await v.getByTestId('rating-summary').textContent()), (await v.getByTestId('rating-summary').textContent())?.trim());
  ok('Live: author rating is shown apart, marked as the steward', (await v.getByTestId('author-rating').count()) === 1 && (await v.locator(mine(AUTHOR_NOTE)).getByTestId('author-badge').count()) === 1);
  ok('Live: author tag shows on the area', (await v.locator(`text=#${TAG}`).count()) > 0);
  await v.screenshot({ path: `${shots}/3-live-area.png`, fullPage: true });
  await waitLive(v, placeUrl, async () => (await v.locator(mine(Q_TEXT)).count()) === 1, 'Live place page shows the answered question');
  const qLive = v.locator(mine(Q_TEXT));
  ok('Live: question shows with the author answer under it', /E2E author answer/.test(await qLive.getByTestId('answer').textContent()));
  ok('Live: rejected comment never appears', (await v.locator(mine(SPAM_TEXT)).count()) === 0);
  await v.locator(mine(Q_TEXT)).scrollIntoViewIfNeeded();
  await v.screenshot({ path: `${shots}/4-live-place-question.png`, fullPage: true });
} catch (e) {
  ok('Test run finished without errors', false, String(e).slice(0, 300));
} finally {
  // Clean up: delete every test post and the test tag (as the author).
  try {
    await a.goto(`${LOCAL}/studio/${C}/comments?show=approved`, { waitUntil: 'domcontentloaded' });
    for (const show of ['approved', 'rejected', 'pending']) {
      await a.goto(`${LOCAL}/studio/${C}/comments?show=${show}`, { waitUntil: 'domcontentloaded' }); await a.waitForTimeout(3000);
      for (;;) {
        const it = a.locator(`[data-testid=queue-item]:has-text("${ts}")`).first();
        if (!(await it.count())) break;
        await it.locator('button:has-text("Delete")').click(); await it.waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
      }
    }
    await a.goto(`${LOCAL}/${C}/areas/${AREA}`, { waitUntil: 'domcontentloaded' });
    const rm = a.getByLabel(`Remove tag ${TAG}`); if (await rm.count()) { await rm.click(); await a.waitForTimeout(3000); }
    const left = await rest(`comments?select=id&or=(body.like.*${ts}*,reply.like.*${ts}*)`);
    ok('Cleanup: no test posts left in public view', left.length === 0);
  } catch (e) { ok('Cleanup', false, String(e).slice(0, 200)); }
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  fs.writeFileSync(`${shots}/results.json`, JSON.stringify(results, null, 2));
  process.exit(failed ? 1 : 0);
}
