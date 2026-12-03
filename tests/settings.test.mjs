/**
 * The sheet on the desk (Stage 7 item 6). Built pages (dist/, from
 * `npm run build`).
 *
 * The markup: every chapter and About the Author is a sheet of paper on
 * the desk, the cloth surface the cover lies on, with no scene image.
 * tests/sheet-consistency.test.mjs checks, in a browser, that the sheet
 * and the surface are the same on every one of those pages.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

/** Every reading page: the chapters and About the Author. */
const PAGES = {
  apeiron: 'dist/chapters/apeiron/index.html',
  sessionbook: 'dist/chapters/sessionbook/index.html',
  syncareer: 'dist/chapters/syncareer/index.html',
  author: 'dist/author/index.html',
};

const built = Object.values(PAGES).every((file) => existsSync(file));
const skip = built ? false : 'pages not built; run npm run build first';

test('every reading page is a sheet on the desk', { skip }, () => {
  for (const [name, file] of Object.entries(PAGES)) {
    const page = readFileSync(file, 'utf8');
    assert.match(page, /<html[^>]*class="[^"]*\bhas-desk\b/, `${name}: the page isn't on the desk`);
    // The phone band: decoration only, hidden from assistive technology, and nothing to load.
    const band = page.match(/<div class="setting"[^>]*>([\s\S]*?)<\/div>/);
    assert.ok(band, `${name}: no desk band`);
    assert.match(band[0], /aria-hidden="true"/, `${name}: the desk band isn't aria-hidden`);
    assert.equal(band[1].trim(), '', `${name}: the desk band has content`);
    // The band comes before <main>; the running head and the page sit on the sheet.
    assert.ok(page.indexOf('class="setting"') < page.indexOf('<main'), `${name}: the desk band isn't before <main>`);
    const sheet = page.indexOf('class="page sheet"');
    assert.ok(sheet > page.indexOf('<main'), `${name}: no sheet inside <main>`);
    assert.ok(page.indexOf('running-head', sheet) > sheet, `${name}: the running head isn't on the sheet`);
  }
});

test('no page has a scene image', { skip }, () => {
  for (const [name, file] of Object.entries(PAGES)) {
    const page = readFileSync(file, 'utf8');
    assert.doesNotMatch(page, /has-scene|setting__scene|--scene-url/, `${name}: a scene is still drawn`);
  }
});

test('the chapters sit on the sheet', { skip }, () => {
  for (const name of ['apeiron', 'sessionbook', 'syncareer']) {
    const page = readFileSync(PAGES[name], 'utf8');
    const sheet = page.indexOf('class="page sheet"');
    assert.ok(page.indexOf('id="chapter-title"', sheet) > sheet, `${name}: the chapter isn't on the sheet`);
  }
});
