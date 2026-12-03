/**
 * Every chapter is a page of the same book (Stage 7 item 6, DESIGN.md
 * "Consistency for items 6 and 7"): in a real browser, the sheet and
 * everything the book shares (running head, title, body text, the margin
 * and its red rule, the Author's Note) have the same computed styles on
 * every chapter, at both reference sizes and in both colour schemes, and
 * the chapters share one page structure. Only the emblem may differ
 * (item 7). About the Author has its own content, so it is checked for
 * the sheet and the shared pieces only.
 *
 * The surface the sheet rests on (the desk: the page's background on wide
 * screens, the band above the sheet on phones) must be identical on every
 * chapter and About, so every reading page sits on one surface.
 *
 * Needs a build (npm run build) and Chromium (npx playwright install
 * chromium); skipped without either.
 */
import assert from 'node:assert/strict';
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { after, before, test } from 'node:test';

const CHAPTERS = ['/chapters/apeiron/', '/chapters/sessionbook/', '/chapters/syncareer/'];
const ABOUT = '/author/';
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const SCHEMES = ['light', 'dark'];

/** Shared pieces and the properties that must match. */
const SHARED = {
  '.sheet': ['width', 'margin-top', 'margin-left', 'padding-top', 'padding-left', 'padding-right', 'background-color', 'background-image', 'box-shadow', 'outline-color', 'outline-width', 'outline-style', 'container-type'],
  '.running-head': ['font-family', 'font-size', 'color', 'border-bottom-width', 'border-bottom-color', 'margin-bottom', 'width'],
  '.t-title': ['font-family', 'font-size', 'font-style', 'font-weight', 'line-height', 'color'],
  '.spread__text p': ['font-family', 'font-size', 'line-height', 'color'],
  '.spread__margin': ['border-left-width', 'border-left-color', 'padding-left', 'width'],
};
/** The surface under the sheet: the root background (wide screens) and the desk band (phones). */
const BACKGROUND = ['background-color', 'background-image', 'background-size', 'background-position', 'background-repeat', 'background-attachment'];
const SURFACE = {
  html: BACKGROUND,
  body: ['background-color', 'background-image'],
  '.setting': ['display', 'height', ...BACKGROUND],
};
const CHAPTER_ONLY = {
  '.authors-note': ['border-top-width', 'border-top-color', 'padding-top', 'padding-left', 'font-family', 'font-size'],
};

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

let chromium;
try {
  ({ chromium } = await import('@playwright/test'));
  if (!existsSync(chromium.executablePath())) chromium = undefined;
} catch {
  chromium = undefined;
}
const built = [...CHAPTERS, ABOUT].every((p) => existsSync(join('dist', p, 'index.html')));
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
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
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

/** Computed styles of the shared pieces, and the page's structure (its components in reading order). */
async function read(page, path, pieces) {
  await page.goto(base + path, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  // The paper's grain lands after the first paint: compare pages once it has.
  await page.waitForFunction(() => document.documentElement.classList.contains('grain'));
  return page.evaluate((pieces) => {
    const styles = {};
    for (const [selector, props] of Object.entries(pieces)) {
      const el = document.querySelector(selector);
      if (!el) {
        styles[selector] = 'missing';
        continue;
      }
      const cs = getComputedStyle(el);
      styles[selector] = Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)]));
    }
    // The page's structure: the book's components on the sheet, in reading order, with where each one sits.
    // (Paragraphs, footnotes and figure pieces are content, and differ by chapter.)
    const COMPONENTS = ['running-head', 'running-head__title', 'running-head__section', 'running-head__page', 'spread', 'spread__text', 'chapter__kicker', 't-title', 'chapter__summary', 'chapter__body', 'chapter__next', 'chapter__turn', 'spread__margin', 'chapter-figure', 'authors-note', 'footnotes'];
    const sheet = document.querySelector('.sheet');
    const structure = sheet
      ? [...sheet.querySelectorAll(COMPONENTS.map((c) => `.${c}`).join(','))]
          .map((el) => {
            const name = COMPONENTS.find((c) => el.classList.contains(c));
            const parent = el.parentElement.closest(COMPONENTS.map((c) => `.${c}`).join(','));
            return `${parent ? COMPONENTS.find((c) => parent.classList.contains(c)) + ' > ' : ''}${name}`;
          })
          .join(' | ')
      : 'no sheet';
    return { styles, structure, onDesk: document.documentElement.classList.contains('has-desk') };
  }, pieces);
}

for (const viewport of VIEWPORTS) {
  for (const colorScheme of SCHEMES) {
    const label = `${viewport.width}×${viewport.height}, ${colorScheme}`;

    test(`the chapters are one book: same sheet, type, margin and structure (${label})`, { skip }, async () => {
      const page = await browser.newPage({ viewport, colorScheme, reducedMotion: 'reduce' });
      const pieces = { ...SHARED, ...CHAPTER_ONLY };
      const results = [];
      for (const path of CHAPTERS) results.push({ path, ...(await read(page, path, pieces)) });
      await page.close();
      for (const r of results) assert.ok(r.onDesk, `${r.path}: not on the desk`);
      const [ref, ...others] = results;
      for (const r of others) {
        assert.deepEqual(r.styles, ref.styles, `${r.path} differs from ${ref.path} in a shared style`);
        assert.equal(r.structure, ref.structure, `${r.path} differs from ${ref.path} in structure`);
      }
    });

    test(`About the Author is on the same sheet (${label})`, { skip }, async () => {
      const page = await browser.newPage({ viewport, colorScheme, reducedMotion: 'reduce' });
      const chapter = await read(page, CHAPTERS[0], SHARED);
      const about = await read(page, ABOUT, SHARED);
      await page.close();
      assert.ok(about.onDesk, 'About is not on the desk');
      for (const selector of ['.sheet', '.running-head', '.t-title', '.spread__margin']) {
        assert.deepEqual(about.styles[selector], chapter.styles[selector], `About differs in ${selector}`);
      }
    });

    test(`every chapter and About rest on one surface (${label})`, { skip }, async () => {
      const page = await browser.newPage({ viewport, colorScheme, reducedMotion: 'reduce' });
      const results = [];
      for (const path of [...CHAPTERS, ABOUT]) results.push({ path, ...(await read(page, path, SURFACE)) });
      await page.close();
      const [ref, ...others] = results;
      for (const r of results) assert.ok(r.onDesk, `${r.path}: not on the desk`);
      for (const selector of Object.keys(SURFACE)) assert.notEqual(ref.styles[selector], 'missing', `${ref.path}: no ${selector}`);
      for (const r of others) assert.deepEqual(r.styles, ref.styles, `${r.path} rests on a different surface from ${ref.path}`);
    });
  }
}
