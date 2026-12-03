/**
 * The chapters and About the Author (Phase 4 Stage 3).
 *
 * Content: each chapter's MDX carries Stephen's copy (docs/copy/
 * chapters.md) and one footnote per [fn …] marker, each pointing at
 * evidence that exists. Built pages (dist/, from `npm run build`):
 * the copy is on the page word for word, the Author's Note appears
 * once, footnotes work without JavaScript, and "Turn the page" leads
 * on through the book.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const SLUGS = ['apeiron', 'sessionbook', 'syncareer'];
const NEXT = {
  apeiron: '/chapters/sessionbook/',
  sessionbook: '/chapters/syncareer/',
  syncareer: '/#epilogue',
};

const evidence = JSON.parse(readFileSync('src/content/evidence.json', 'utf8'));
const evidenceById = new Map(evidence.map((item) => [item.id, item]));

/** Quotes and whitespace normalised, so typography doesn't count as a change of words. */
const normal = (text) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

// ---- Stephen's copy, per chapter ----------------------------------
const copyText = readFileSync('docs/copy/chapters.md', 'utf8');
const copy = Object.fromEntries(
  copyText
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const slug = section.match(/\*\*slug:\*\*\s*(\S+)/)[1];
      const field = (name) => section.match(new RegExp(`\\*\\*${name}:\\*\\*\\s*(.+)`))[1].trim();
      const paragraphs = section
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter((block) => block && !/^(Chapter|- |\*\*|---)/.test(block));
      const markers = paragraphs.join(' ').match(/\[fn [\d.]+ →[^\]]*\]/g) ?? [];
      return [
        slug,
        {
          title: field('title'),
          oneLine: field('oneLine'),
          authorsNote: section.match(/\*\*Author's note:\*\*\s*(.+)/)[1].trim(),
          paragraphs: paragraphs.map((p) => normal(p.replace(/\s*\[fn [\d.]+ →[^\]]*\]/g, ''))),
          markers: markers.length,
        },
      ];
    }),
);

// ---- The chapter files ---------------------------------------------
const chapters = Object.fromEntries(
  SLUGS.map((slug) => {
    const text = readFileSync(`src/content/chapters/${slug}.mdx`, 'utf8');
    const [, front, body] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const listed = front
      .match(/^evidence:\s*\[(.*)\]$/m)[1]
      .split(',')
      .map((id) => id.trim());
    const cited = [...front.matchAll(/evidence:\s*([a-z0-9-]+)\s*}?$/gm)].map((m) => m[1]);
    const notes = [...front.matchAll(/^\s*- n: (\d+)$/gm)].map((m) => Number(m[1]));
    const markers = [...body.matchAll(/<Fn n=\{(\d+)\}/g)].map((m) => Number(m[1]));
    return [slug, { front, body, listed, cited, notes, markers }];
  }),
);

test('every chapter in the copy has a file, and only those', () => {
  assert.deepEqual(Object.keys(copy).sort(), [...SLUGS].sort());
});

test('each [fn] marker in the copy is one footnote, numbered 1…n in reading order', () => {
  for (const slug of SLUGS) {
    const { markers, notes } = chapters[slug];
    const expected = Array.from({ length: copy[slug].markers }, (_, i) => i + 1);
    assert.deepEqual(markers, expected, `${slug}: markers in the text`);
    assert.deepEqual(notes, expected, `${slug}: footnotes in the frontmatter`);
  }
});

test('footnotes and figures cite evidence that exists, and the chapter lists it', () => {
  for (const slug of SLUGS) {
    const { cited, listed } = chapters[slug];
    assert.ok(cited.length > 0, `${slug}: cites no evidence`);
    for (const id of [...cited, ...listed]) assert.ok(evidenceById.has(id), `${slug}: unknown evidence ${id}`);
    for (const id of cited) assert.ok(listed.includes(id), `${slug}: ${id} is cited but not in the chapter's evidence list`);
  }
});

test('repository evidence is pinned to a commit', () => {
  for (const item of evidence.filter((e) => e.href?.startsWith('https://github.com/'))) {
    assert.match(item.href, /\/(blob|tree)\/[0-9a-f]{40}(\/|$)/, `${item.id}: ${item.href} is not pinned to a commit`);
  }
});

// ---- Built pages ---------------------------------------------------
const built = SLUGS.every((slug) => existsSync(`dist/chapters/${slug}/index.html`)) && existsSync('dist/author/index.html');
const skip = built ? false : 'pages not built; run npm run build first';
const html = (path) => readFileSync(path, 'utf8');
const text = (fragment) =>
  normal(
    fragment
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
      .replace(/<a[^>]*class="fn\b[^>]*>[\s\S]*?<\/a>/g, '')
      .replace(/<span class="fn-sep"[^>]*>,<\/span>/g, '')
      .replace(/<[^>]+>/g, '')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&'),
  );

test('each chapter page carries its copy word for word', { skip }, () => {
  for (const slug of SLUGS) {
    const page = text(html(`dist/chapters/${slug}/index.html`));
    for (const words of [copy[slug].title, copy[slug].oneLine, copy[slug].authorsNote, ...copy[slug].paragraphs]) {
      assert.ok(page.includes(normal(words)), `${slug}: not on the page, word for word: "${words}"`);
    }
  }
});

test("the Author's Note appears once per chapter", { skip }, () => {
  for (const slug of SLUGS) {
    const page = html(`dist/chapters/${slug}/index.html`);
    assert.equal(page.match(/class="authors-note"/g)?.length, 1, `${slug}: Author's Note boxes`);
    const note = normal(copy[slug].authorsNote);
    assert.equal(text(page).split(note).length - 1, 1, `${slug}: the Author's Note text appears more than once`);
  }
});

test('without JavaScript, every marker links to its note and every note links back', { skip }, () => {
  for (const slug of SLUGS) {
    const page = html(`dist/chapters/${slug}/index.html`);
    for (const n of chapters[slug].notes) {
      const marker = page.match(new RegExp(`<a[^>]*\\bid="fnref-${n}"[^>]*>`))?.[0];
      assert.ok(marker, `${slug}: no marker fnref-${n}`);
      assert.match(marker, new RegExp(`href="#fn-${n}"`), `${slug}: marker ${n} does not link to its note`);
      assert.match(page, new RegExp(`<li[^>]*\\bid="fn-${n}"`), `${slug}: no note fn-${n}`);
      assert.match(page, new RegExp(`href="#fnref-${n}"`), `${slug}: note ${n} has no link back`);
    }
  }
});

test('each chapter turns the page to the next, and the last to the Epilogue', { skip }, () => {
  for (const slug of SLUGS) {
    const page = html(`dist/chapters/${slug}/index.html`);
    const next = page.match(/<p class="chapter__next"[\s\S]*?<\/p>/)?.[0] ?? '';
    assert.match(next, new RegExp(`href="${NEXT[slug].replace(/[/#]/g, '\\$&')}"`), `${slug}: wrong next page`);
    assert.match(text(next), /Turn the page →/);
  }
});

test('Apeiron says it was a team project and that my part was the software (AGENTS.md §3)', { skip }, () => {
  const page = text(html('dist/chapters/apeiron/index.html'));
  assert.match(page, /Our team took one idea to it/);
  assert.match(page, /my part was the software/i);
});

test('Syncareer shows its three screenshots through astro:assets', { skip }, () => {
  const page = html('dist/chapters/syncareer/index.html');
  assert.equal(page.match(/<picture/g)?.length, 3);
  assert.doesNotMatch(page, /\/images\/syncareer\//, 'uses the hand-made variants in public/');
});

test('About the Author: the experience, credentials and clubs, with Koranco named and no placeholders (Tier 2)', { skip }, () => {
  const page = html('dist/author/index.html');
  const words = text(page);
  assert.ok(
    words.includes(
      "I'm a second-year Computer Science student at Ashesi University in Ghana, moving from software into embedded systems. Outside engineering, I read novels.",
    ),
  );
  for (const heading of ['Experience', 'Credentials', 'Clubs']) assert.match(page, new RegExp(`>${heading}</h2>`));
  for (const name of ['AmaliTech', 'Applied Innovation Lab', 'library', 'Xanix', 'IELTS', 'SAT', 'Commonwealth', 'Arm Engage', 'IEEE', 'DataCamp']) {
    assert.ok(words.includes(name), `/author/ does not mention ${name}`);
  }
  assert.ok(words.includes('Koranco Farms'), 'Koranco Farms is not named');
  assert.doesNotMatch(words, /WASSCE/, 'WASSCE was removed');
  // Tier 2 shows no placeholder; the only one allowed is the résumé, which the Ending also shows.
  const placeholders = [...page.matchAll(/class="placeholder[^"]*"[^>]*data-evidence="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(placeholders)].filter((id) => id !== 'resume-current'), []);
  // Every stated claim's anchor is on the page, for the editor's link.
  const inventory = JSON.parse(readFileSync('src/content/inventory.json', 'utf8'));
  for (const claim of inventory.filter((c) => c.verdict === 'stated')) {
    assert.match(page, new RegExp(`id="${claim.author}"`), `${claim.id}: no #${claim.author} on /author/`);
  }
  assert.doesNotMatch(words, /\bGPA\b/, 'shows a GPA before the transcript is available');
  assert.match(page, /id="innovation-lab"/);
});

test('no new page mentions the unconfirmed internship (AGENTS.md §3)', { skip }, () => {
  for (const path of [...SLUGS.map((slug) => `dist/chapters/${slug}/index.html`), 'dist/author/index.html']) {
    assert.doesNotMatch(html(path), /utilyze/i, `${path} mentions Utilyze`);
  }
});
