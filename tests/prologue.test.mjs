/**
 * The Prologue and its footnotes (Phase 4 Stage 2).
 *
 * Content: every footnote points at a chapter and evidence that exist,
 * and agrees with the inventory about which claims it backs.
 *
 * Built page (dist/preview/index.html, from `npm run build`, which CI
 * runs first): without JavaScript every footnote is an ordinary link
 * to a numbered note at the foot of the section, every note links
 * back, and every note's words are in the HTML.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const prologue = read('src/content/prologue.json');
const inventory = read('src/content/inventory.json');
const evidence = read('src/content/evidence.json');
const evidenceById = new Map(evidence.map((item) => [item.id, item]));
const chapterSlugs = ['apeiron', 'sessionbook', 'syncareer'].filter((slug) =>
  existsSync(`src/content/chapters/${slug}.mdx`),
);

const HERO =
  'Software engineer moving into embedded systems. I build systems that don’t make things up, from live sensor data to an AI assistant.';

test('footnotes are numbered 1…n, once each, with id matching n', () => {
  assert.deepEqual(
    prologue.map((note) => note.n),
    prologue.map((_, i) => i + 1),
  );
  for (const note of prologue) assert.equal(note.id, String(note.n));
});

test('the Prologue’s footnotes stay on the three chapters (Koranco is in "The author, so far" and About the Author)', () => {
  assert.doesNotMatch(JSON.stringify(prologue), /koranco/i);
});

test('footnotes point at chapters and evidence that exist', () => {
  for (const note of prologue) {
    assert.ok(chapterSlugs.includes(note.chapter), `footnote ${note.n}: unknown chapter ${note.chapter}`);
    for (const block of note.blocks.filter((b) => b.type === 'evidence')) {
      assert.ok(evidenceById.has(block.evidence), `footnote ${note.n}: unknown evidence ${block.evidence}`);
    }
  }
});

test('the inventory and the footnotes agree on chapters', () => {
  const byN = new Map(prologue.map((note) => [note.n, note]));
  for (const claim of inventory.filter((entry) => entry.footnote)) {
    const note = byN.get(claim.footnote);
    assert.ok(note, `${claim.id}: footnote ${claim.footnote} does not exist`);
    assert.equal(claim.chapter, note.chapter, `${claim.id}: footnote ${claim.footnote} is about ${note.chapter}`);
  }
  for (const note of prologue) {
    assert.ok(
      inventory.some((entry) => entry.footnote === note.n),
      `footnote ${note.n}: no inventory claim points to it`,
    );
  }
});

const BUILT = 'dist/preview/index.html';
const built = existsSync(BUILT);
const html = built ? readFileSync(BUILT, 'utf8') : '';
const text = (fragment) =>
  fragment
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const skip = built ? false : `${BUILT} not built; run npm run build first`;

test('the hero line is in the page, word for word (AGENTS.md §3)', { skip }, () => {
  const withoutMarkers = html.replace(/<a[^>]*class="fn\b[^>]*>[\s\S]*?<\/a>/g, '');
  assert.ok(text(withoutMarkers).includes(HERO), 'hero line not found in /preview/');
});

/** A note's HTML: from its <li id="fn-n"> to the next note or the end of the list. */
function noteHTML(n) {
  const start = html.search(new RegExp(`<li[^>]*\\bid="fn-${n}"`));
  if (start < 0) return null;
  const rest = html.slice(start + 1);
  const end = rest.search(/<li[^>]*\bdata-note=|<p[^>]*data-fn-count/);
  return html.slice(start, end < 0 ? undefined : start + 1 + end);
}

test('without JavaScript, every marker links to its note and every note links back', { skip }, () => {
  for (const { n } of prologue) {
    const marker = html.match(new RegExp(`<a[^>]*\\bid="fnref-${n}"[^>]*>`))?.[0];
    assert.ok(marker, `no marker link fnref-${n}`);
    assert.match(marker, new RegExp(`href="#fn-${n}"`), `marker ${n} does not link to #fn-${n}`);

    const note = noteHTML(n);
    assert.ok(note, `no note fn-${n}`);
    assert.doesNotMatch(note.match(/^<li[^>]*>/)[0], /\bhidden\b/, `note ${n} is hidden in the HTML`);
    assert.match(note, new RegExp(`href="#fnref-${n}"`), `note ${n} has no link back to its marker`);
  }
});

test("every note's words are in the HTML", { skip }, () => {
  const page = text(html);
  for (const note of prologue) {
    for (const block of note.blocks) {
      const words =
        block.type === 'text' || block.type === 'aside'
          ? [block.text]
          : block.type === 'steps'
            ? block.items
            : block.type === 'example'
              ? [...block.rows.flatMap((row) => [row.text, row.chip?.label, row.after].filter(Boolean)), ...(block.illustration ? ['Illustration'] : [])]
              : block.type === 'evidence' && evidenceById.get(block.evidence).status === 'needed'
                ? [evidenceById.get(block.evidence).need]
                : [];
      for (const w of words) assert.ok(page.includes(w), `footnote ${note.n}: "${w}" is not in the page`);
    }
  }
});

test('/preview/ is noindex and not in the sitemap', { skip }, () => {
  assert.match(html, /<meta name="robots" content="noindex/);
  if (existsSync('dist/sitemap.xml')) assert.doesNotMatch(readFileSync('dist/sitemap.xml', 'utf8'), /\/preview\//);
});
