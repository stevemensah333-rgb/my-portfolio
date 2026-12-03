/**
 * The page turn between chapters (Stage 7 item 5), in Chromium against
 * the built site: only a deliberate drag turns the page; released before
 * halfway it falls back, past halfway it completes and lands on the next
 * chapter; touch taps turn quickly; keyboard and mouse clicks follow the
 * plain link; reduced motion gets none of it; the last chapter doesn't
 * turn; the page shown underneath sends no analytics.
 *
 * Needs a build (npm run build) and Chromium; skipped without either.
 */
import assert from 'node:assert/strict';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { after, before, test } from 'node:test';

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const FROM = '/chapters/apeiron/';
const TO = '/chapters/sessionbook/';

let chromium;
try {
  ({ chromium } = await import('@playwright/test'));
  if (!existsSync(chromium.executablePath())) chromium = undefined;
} catch {
  chromium = undefined;
}
const built = [FROM, TO, '/chapters/syncareer/'].every((p) => existsSync(join('dist', p, 'index.html')));
const skip = !built ? 'pages not built; run npm run build first' : !chromium ? 'Chromium not installed (npx playwright install chromium)' : false;

let server;
let base;
let browser;
before(async () => {
  if (skip) return;
  server = createServer((req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    if (path.endsWith('/')) path += 'index.html';
    const file = join('dist', path);
    if (!existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

/** Open the first chapter at its end, with the next page loaded underneath. */
async function atTheEnd(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  await page.goto(base + FROM, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('a[data-turn]').scrollIntoView({ block: 'center' }));
  return { context, page };
}
const ready = (page) =>
  page.waitForFunction(() => {
    const grip = document.querySelector('[data-turn-grip]');
    return grip && !grip.hidden && !document.querySelector('[data-turn-root]').hidden;
  }, null, { timeout: 15000 });

/** Drag the corner by (dx, dy) in steps, then let go. */
async function drag(page, dx, dy) {
  await page.mouse.move(1430, 890);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(1430 + (dx * i) / 15, 890 + (dy * i) / 15);
  await page.mouse.up();
}

test('the next chapter loads underneath, hidden, and sends no analytics', { skip }, async () => {
  const { context, page } = await atTheEnd();
  await ready(page);
  const frame = page.frame({ name: 'page-turn-underlay' });
  assert.ok(frame, 'no underlay');
  assert.match(frame.url(), /\/chapters\/sessionbook\/$/);
  const underlay = await page.evaluate(() => {
    const f = document.querySelector('.turn__underlay');
    return { hidden: f.getAttribute('aria-hidden'), inert: f.inert, tab: f.tabIndex, clip: getComputedStyle(f).clipPath };
  });
  assert.equal(underlay.hidden, 'true');
  assert.ok(underlay.inert);
  assert.equal(underlay.tab, -1);
  assert.match(underlay.clip, /^polygon\(0px 0px, 0px 0px, 0px 0px\)$/, 'the underlay shows before any turn');
  const drops = await frame.evaluate(() => [window.webAnalyticsBeforeSend?.({ type: 'pageview' }), window.speedInsightsBeforeSend?.({})]);
  assert.deepEqual(drops, [null, null], 'the underlay would send analytics');
  // The underlay never sets up a turn of its own.
  assert.equal(await frame.evaluate(() => document.querySelectorAll('.turn__underlay').length), 0);
  await context.close();
});

test('hovering the corner lifts it a little and never turns the page', { skip }, async () => {
  const { context, page } = await atTheEnd();
  await ready(page);
  await page.mouse.move(1400, 860);
  await page.waitForTimeout(400);
  const lifted = await page.evaluate(() => getComputedStyle(document.querySelector('.turn__underlay')).clipPath);
  assert.match(lifted, /^polygon\(/);
  assert.doesNotMatch(lifted, /^polygon\(0px 0px, 0px 0px, 0px 0px\)$/, 'the corner did not lift');
  await page.waitForTimeout(1200);
  assert.equal(new URL(page.url()).pathname, FROM, 'hovering turned the page');
  await context.close();
});

test('released before halfway, the page falls back', { skip }, async () => {
  const { context, page } = await atTheEnd();
  await ready(page);
  await drag(page, -430, -60); // 30% of the way
  await page.waitForTimeout(900);
  assert.equal(new URL(page.url()).pathname, FROM);
  const clip = await page.evaluate(() => getComputedStyle(document.querySelector('.turn__underlay')).clipPath);
  assert.match(clip, /^polygon\(0px 0px, 0px 0px, 0px 0px\)$/, 'the page did not lie flat again');
  await context.close();
});

test('past halfway, the page turns and the next chapter opens at its top', { skip }, async () => {
  const { context, page } = await atTheEnd();
  await ready(page);
  await drag(page, -900, -120); // 62% of the way
  await page.waitForURL('**' + TO, { timeout: 10000 });
  assert.equal(await page.evaluate(() => scrollY), 0);
  await context.close();
});

test('a mouse click or the keyboard on "Turn the page" just follows the link', { skip }, async () => {
  for (const how of ['click', 'keyboard']) {
    const { context, page } = await atTheEnd();
    await ready(page);
    let turned = false;
    await page.exposeFunction('__turned', () => (turned = true));
    await page.evaluate(() => new MutationObserver(() => document.querySelector('[data-turn-root]').classList.contains('turn--turning') && window.__turned()).observe(document.querySelector('[data-turn-root]'), { attributes: true }));
    const link = page.locator('a[data-turn]');
    if (how === 'click') await link.click();
    else {
      await link.focus();
      await page.keyboard.press('Enter');
    }
    await page.waitForURL('**' + TO, { timeout: 10000 });
    assert.equal(turned, false, `${how}: the page turned instead of following the link`);
    await context.close();
  }
});

test('on a touch screen, tapping "Turn the page" turns it quickly, then goes on', { skip }, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(base + FROM, { waitUntil: 'load' });
  await page.evaluate(() => document.querySelector('a[data-turn]').scrollIntoView({ block: 'center' }));
  await page.waitForFunction(() => document.querySelector('.turn__underlay')?.contentDocument?.readyState === 'complete', null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.locator('a[data-turn]').tap();
  await page.waitForTimeout(250);
  const mid = await page.evaluate(() => ({ url: location.pathname, clip: getComputedStyle(document.querySelector('.turn__underlay')).clipPath }));
  assert.equal(mid.url, FROM, 'it navigated without turning');
  assert.doesNotMatch(mid.clip, /^polygon\(0px 0px, 0px 0px, 0px 0px\)$/, 'nothing turned');
  await page.waitForURL('**' + TO, { timeout: 10000 });
  await context.close();
});

test('under reduced motion there is no turn: no underlay, no corner, a plain link', { skip }, async () => {
  const { context, page } = await atTheEnd({ reducedMotion: 'reduce' });
  await page.waitForTimeout(1500);
  const state = await page.evaluate(() => ({ underlay: !!document.querySelector('.turn__underlay'), root: document.querySelector('[data-turn-root]').hidden }));
  assert.deepEqual(state, { underlay: false, root: true });
  await page.locator('a[data-turn]').click();
  await page.waitForURL('**' + TO, { timeout: 10000 });
  await context.close();
});

test('the last chapter does not turn: its link to the Epilogue is plain', { skip }, () => {
  const html = readFileSync('dist/chapters/syncareer/index.html', 'utf8');
  assert.doesNotMatch(html, /data-turn/);
  assert.doesNotMatch(html, /data-turn-root/);
  for (const slug of ['apeiron', 'sessionbook']) assert.match(readFileSync(`dist/chapters/${slug}/index.html`, 'utf8'), /<a href="\/chapters\/[a-z]+\/" rel="next" data-turn/);
});
