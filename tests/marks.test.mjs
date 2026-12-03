/**
 * Chapter marks (Stage 7 item 7): one emblem per chapter in its running
 * head, all in one drawing style (DESIGN.md "Consistency for items 6 and
 * 7"). Built pages (dist/, from `npm run build`).
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const MARKS = { apeiron: 'clamp', sessionbook: 'lock', syncareer: 'citation' };
const page = (path) => `dist/${path}/index.html`;
const built = [...Object.keys(MARKS).map((s) => `chapters/${s}`), 'author', 'contents'].every((p) => existsSync(page(p)));
const skip = built ? false : 'pages not built; run npm run build first';
const head = (html) => html.match(/<header class="running-head[\s\S]*?<\/header>/)?.[0] ?? '';
const svgs = (html) => html.match(/<svg[^>]*class="emblem[\s\S]*?<\/svg>/g) ?? [];

test('each chapter carries its own mark, once, before the section name', { skip }, () => {
  for (const [slug, mark] of Object.entries(MARKS)) {
    const h = head(readFileSync(page(`chapters/${slug}`), 'utf8'));
    const found = svgs(h);
    assert.equal(found.length, 1, `${slug}: ${found.length} marks in the running head`);
    assert.match(found[0], new RegExp(`data-mark="${mark}"`), `${slug}: not the ${mark}`);
    // Inside the section, before its name.
    assert.match(h, /class="running-head__section"[^>]*><svg[^>]*class="emblem/, `${slug}: the mark isn't first in the section`);
    // The name says the chapter; the mark is decoration there.
    assert.match(found[0], /aria-hidden="true"/, `${slug}: the running head's mark isn't hidden`);
  }
});

test('one drawing style: the same grid and stroke, ink with red as the only accent', { skip }, () => {
  const all = Object.keys(MARKS).flatMap((slug) => svgs(readFileSync(page(`chapters/${slug}`), 'utf8')));
  assert.ok(all.length >= 3);
  for (const svg of all) {
    assert.match(svg, /viewBox="0 0 24 24"/);
    assert.match(svg, /stroke-width="1.5"/);
    assert.match(svg, /stroke-linecap="round"/);
    // No colour written on a shape: every stroke and fill comes from the ink or accent class (tokens).
    assert.doesNotMatch(svg, /\s(stroke|fill)="(?!none")[^"]*"/, 'a colour written on the drawing');
    assert.doesNotMatch(svg, /\sstroke-width="(?!1\.5")/, 'a second stroke width');
    const parts = [...svg.matchAll(/<(path|rect|circle|line)\b[^>]*class="([^"]*)"/g)].map((m) => m[2]);
    assert.ok(parts.length > 0);
    for (const cls of parts) assert.match(cls, /^emblem__(ink|accent)\b/, `a shape outside ink and accent: ${cls}`);
    assert.ok(parts.some((c) => c.startsWith('emblem__accent')), 'a mark without its red accent');
  }
});

test('pages that are not chapters carry no mark', { skip }, () => {
  for (const p of ['author', 'contents']) assert.equal(svgs(head(readFileSync(page(p), 'utf8'))).length, 0, `${p} has a mark`);
});
