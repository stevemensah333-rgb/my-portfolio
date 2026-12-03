/**
 * "The author, so far" on /preview/, and the evidence around it.
 *
 * Content: the two AmaliTech evidence items exist, are still needed, and
 * no claim or chapter cites them, so they never block launch (experience
 * lines need no footnote, AGENTS.md §5).
 *
 * Built page (dist/, from `npm run build`; skipped if absent): two lines,
 * AmaliTech and the Applied Innovation Lab naming Koranco Farms, each
 * linking to its entry on /author/; the library role stays on /author/;
 * the Koranco footnote appears exactly when its screenshots are available;
 * and only one "Footnotes checked" count is on the page.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const evidence = read('src/content/evidence.json');
const inventory = read('src/content/inventory.json');
const byId = new Map(evidence.map((item) => [item.id, item]));
const AMALITECH = ['amalitech-completion', 'amalitech-reference'];

test('the AmaliTech completion letter and reference are listed as needed', () => {
  for (const id of AMALITECH) {
    assert.ok(byId.has(id), `${id} is missing`);
    assert.equal(byId.get(id).status, 'needed', id);
  }
});

test('nothing the launch check reads cites them, so they never block launch', () => {
  for (const claim of inventory) {
    for (const id of AMALITECH) assert.ok(!claim.evidence.includes(id), `claim ${claim.id} cites ${id}`);
  }
  for (const name of readdirSync('src/content/chapters')) {
    const text = readFileSync(`src/content/chapters/${name}`, 'utf8');
    for (const id of AMALITECH) assert.ok(!text.includes(id), `${name} cites ${id}`);
  }
});

const PREVIEW = 'dist/preview/index.html';
const AUTHOR = 'dist/author/index.html';
const built = existsSync(PREVIEW) && existsSync(AUTHOR);
const skip = built ? false : 'pages not built; run npm run build first';

/** The section's HTML. */
function section() {
  const html = readFileSync(PREVIEW, 'utf8');
  const start = html.search(/<section[^>]*\bid="author-so-far"/);
  assert.ok(start >= 0, 'no #author-so-far section');
  return html.slice(start, html.indexOf('</section>', start));
}

test('two lines, each linking to its entry on /author/', { skip }, () => {
  const html = section();
  assert.match(html, /The author, so far/);
  assert.equal((html.match(/class="so-far__line"/g) ?? []).length, 2);
  assert.match(html, /href="\/author\/#amalitech"[^>]*>\s*AmaliTech/);
  assert.match(html, /href="\/author\/#innovation-lab"[^>]*>\s*Ashesi Applied Innovation Lab/);
  assert.match(html, /Koranco Farms/);
  assert.match(html, /Aug–Sep 2026/);
  assert.match(html, /Jul–Sep 2026/);
  const author = readFileSync(AUTHOR, 'utf8');
  assert.match(author, /id="amalitech"/);
  assert.match(author, /id="innovation-lab"/);
});

test('the library role stays on /author/ only', { skip }, () => {
  assert.doesNotMatch(section(), /librar/i);
  assert.match(readFileSync(AUTHOR, 'utf8'), /library/);
});

test('the Koranco line has a footnote exactly when its screenshots are available', { skip }, () => {
  const html = section();
  const available = byId.get('koranco-screenshots').status === 'available';
  assert.equal(/href="#fn-4"/.test(html), available, 'footnote 4 marker');
  assert.equal(/id="fn-4"/.test(html), available, 'footnote 4 note');
  assert.doesNotMatch(html, /Screenshots needed/, 'no placeholder in this section');
});

test('one "Footnotes checked" count on the page', { skip }, () => {
  assert.equal((readFileSync(PREVIEW, 'utf8').match(/<p[^>]*\bdata-fn-count\b/g) ?? []).length, 1);
});
