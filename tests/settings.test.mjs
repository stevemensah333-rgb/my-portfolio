/**
 * Chapters as pages in a setting (Stage 7 item 6). Built pages (dist/,
 * from `npm run build`).
 *
 * The markup: every chapter's sheet rests in its scene, About the Author's
 * on the plain desk. tests/sheet-consistency.test.mjs checks, in a
 * browser, that the sheet and the page are the same on every chapter.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

/** Chapters that have a setting. */
const WITH_SETTING = ['apeiron', 'sessionbook', 'syncareer'];

const path = (slug) => `dist/chapters/${slug}/index.html`;
const built = WITH_SETTING.every((slug) => existsSync(path(slug))) && existsSync('dist/author/index.html');
const skip = built ? false : 'pages not built; run npm run build first';
const html = (slug) => readFileSync(path(slug), 'utf8');

test('a chapter with a setting is a sheet in its scene', { skip }, () => {
  for (const slug of WITH_SETTING) {
    const page = html(slug);
    const setting = page.match(/<div class="setting"[^>]*>([\s\S]*?)<\/div>/);
    assert.ok(setting, `${slug}: no .setting`);
    // Decoration only: hidden from assistive technology, no alt text of its own.
    assert.match(setting[0], /aria-hidden="true"/, `${slug}: the scene isn't aria-hidden`);
    const img = setting[1].match(/<img[^>]*>/)?.[0] ?? '';
    assert.match(img, /\salt(=""|(?=[\s>]))/, `${slug}: the scene has alt text`);
    // It loads after the text: low priority, never preloaded.
    assert.match(img, /fetchpriority="low"/, `${slug}: the scene isn't low priority`);
    assert.doesNotMatch(page, /<link[^>]+rel="preload"[^>]+scenes?\//, `${slug}: the scene is preloaded`);
    // The scene comes before <main>; the running head and the chapter sit on the sheet.
    assert.ok(page.indexOf('class="setting"') < page.indexOf('<main'), `${slug}: the scene isn't before <main>`);
    const sheet = page.indexOf('class="page sheet"');
    assert.ok(sheet > page.indexOf('<main'), `${slug}: no sheet inside <main>`);
    assert.ok(page.indexOf('running-head', sheet) > sheet, `${slug}: the running head isn't on the sheet`);
    assert.ok(page.indexOf('id="chapter-title"', sheet) > sheet, `${slug}: the chapter isn't on the sheet`);
  }
});

test('About the Author rests on the plain desk: the same sheet, no evidence scene', { skip }, () => {
  const page = readFileSync('dist/author/index.html', 'utf8');
  const setting = page.match(/<div class="setting setting--desk"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(setting, 'no desk setting');
  assert.match(setting[0], /aria-hidden="true"/);
  assert.doesNotMatch(setting[1], /<img/, 'the desk has an image');
  assert.match(page, /class="page sheet"/);
});
