/**
 * Chapters as pages in a setting (Stage 7 item 6). Built pages (dist/,
 * from `npm run build`).
 *
 * Chapter One so far. When every chapter has its setting, this file also
 * checks that the sheet's computed styles and the page structure are the
 * same on every chapter apart from the scene and the emblem (DESIGN.md).
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

/** Chapters that have a setting. */
const WITH_SETTING = ['apeiron'];
const WITHOUT_SETTING = ['sessionbook', 'syncareer'];

const path = (slug) => `dist/chapters/${slug}/index.html`;
const built = [...WITH_SETTING, ...WITHOUT_SETTING].every((slug) => existsSync(path(slug)));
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

test('chapters without a setting yet are unchanged', { skip }, () => {
  for (const slug of WITHOUT_SETTING) {
    const page = html(slug);
    assert.doesNotMatch(page, /class="setting"/, `${slug}: has a scene`);
    assert.doesNotMatch(page, /class="page sheet"/, `${slug}: is a sheet`);
  }
});
