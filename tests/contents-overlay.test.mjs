/**
 * The contents overlay (Stage 7 item 7), in a browser: the book title in a
 * running head opens the contents over the page, one level only, with the
 * same entries /contents/ lists; it closes and gives focus back. Without
 * JavaScript the title stays a link to /contents/ (tests/static.test.mjs).
 *
 * Needs a build (npm run build) and Chromium (npx playwright install
 * chromium); skipped without either.
 */
import assert from 'node:assert/strict';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { after, before, test } from 'node:test';

const PAGES = ['/chapters/apeiron/', '/chapters/sessionbook/', '/chapters/syncareer/', '/author/', '/'];
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

let chromium;
try {
  ({ chromium } = await import('@playwright/test'));
  if (!existsSync(chromium.executablePath())) chromium = undefined;
} catch {
  chromium = undefined;
}
const built = existsSync('dist/contents/index.html') && PAGES.every((p) => existsSync(join('dist', p, 'index.html')));
const skip = !built ? 'pages not built; run npm run build first' : !chromium ? 'Chromium not installed (npx playwright install chromium)' : false;

/** What /contents/ lists: title and page, in order. */
const listed = () => {
  const html = readFileSync('dist/contents/index.html', 'utf8');
  return [...html.matchAll(/<span class="toc__title"[^>]*>([^<]+)<[\s\S]*?page <\/span>\s*(\w+)/g)].map((m) => `${m[1].trim()} ${m[2]}`);
};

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

for (const path of PAGES) {
  test(`the book title opens the contents over ${path}, and Escape gives focus back`, { skip }, async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(base + path, { waitUntil: 'load' });
    const title = page.locator('a.running-head__title').first();
    assert.equal(await title.getAttribute('href'), '/contents/');
    await title.scrollIntoViewIfNeeded();
    await title.click();
    const state = await page.evaluate(() => {
      const d = document.querySelector('#contents-overlay');
      const entries = [...d.querySelectorAll('.contents-overlay__link')];
      return {
        open: d.open,
        url: location.pathname,
        focusInside: d.contains(document.activeElement),
        entries: entries.map((a) => `${a.querySelector('.contents-overlay__name').textContent.trim()} ${a.querySelector('.contents-overlay__page').textContent.replace('page', '').trim()}`),
        nested: d.querySelectorAll('.contents-overlay__list ol, .contents-overlay__list ul').length,
        current: entries.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.getAttribute('href')),
        ratios: entries.map((a) => {
          const t = a.querySelector('.contents-overlay__thumb').getBoundingClientRect();
          return Math.round((t.width / t.height) * 100) / 100;
        }),
        widths: [...new Set(entries.map((a) => Math.round(a.querySelector('.contents-overlay__thumb').getBoundingClientRect().width)))],
      };
    });
    assert.ok(state.open, 'the overlay did not open');
    assert.equal(state.url, path, 'clicking the title navigated');
    assert.ok(state.focusInside, 'focus is not in the overlay');
    assert.deepEqual(state.entries, listed(), 'the overlay and /contents/ disagree');
    assert.equal(state.nested, 0, 'more than one level');
    for (const r of state.ratios) assert.equal(r, 1.5, 'a thumbnail is not 3:2');
    assert.equal(state.widths.length, 1, `thumbnails of different sizes: ${state.widths}`);
    const here = path === '/' ? [] : [path];
    assert.deepEqual(state.current, here, 'the current page is not the one marked');

    await page.keyboard.press('Escape');
    const closed = await page.evaluate(() => ({
      open: document.querySelector('#contents-overlay').open,
      focus: document.activeElement?.classList.contains('running-head__title'),
    }));
    assert.equal(closed.open, false, 'Escape did not close it');
    assert.ok(closed.focus, 'focus did not return to the book title');
    await page.close();
  });
}

test('a modified click on the book title still opens /contents/ as a link (no overlay)', { skip }, async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + '/chapters/apeiron/', { waitUntil: 'load' });
  const popup = context.waitForEvent('page');
  await page.locator('a.running-head__title').click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] });
  const tab = await popup;
  await tab.waitForLoadState();
  assert.match(tab.url(), /\/contents\/$/);
  assert.equal(await page.evaluate(() => document.querySelector('#contents-overlay').open), false);
  await context.close();
});

test('/contents/ itself has no overlay: its title is just a link', { skip }, async () => {
  const html = readFileSync('dist/contents/index.html', 'utf8');
  assert.doesNotMatch(html, /id="contents-overlay"/);
});
