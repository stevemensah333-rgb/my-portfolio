/**
 * Published evidence, and the facts it fixed (2026-12-03).
 *
 *   - every /evidence/ link points at a file in public/evidence/;
 *   - the grant is "a US$500 Demand Validation Grant from the Ashesi
 *     Center for Entrepreneurship": the old "GH₵5,000 seed grant" is gone
 *     from the content, the pages and AGENTS.md;
 *   - the Xanix certificate names the team, not its size, so nothing that
 *     cites it says "team of four" (the team of four rests on its own
 *     evidence item, still needed).
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const evidence = read('src/content/evidence.json');
const inventory = read('src/content/inventory.json');
const prologue = read('src/content/prologue.json');
const byId = new Map(evidence.map((item) => [item.id, item]));

test('every /evidence/ link has its file', () => {
  for (const item of evidence.filter((e) => e.href?.startsWith('/evidence/'))) {
    assert.ok(existsSync(join('public', item.href)), `${item.id}: public${item.href} is missing`);
  }
});

const files = (dir) =>
  readdirSync(dir, { recursive: true })
    .filter((name) => /\.(json|mdx?|astro|ts)$/.test(name))
    .map((name) => join(dir, name));

test('the grant is the US$500 Demand Validation Grant everywhere', () => {
  for (const path of [...files('src/content'), ...files('src/pages/chapters'), ...files('src/pages/author'), 'AGENTS.md', 'docs/copy/chapters.md']) {
    const text = readFileSync(path, 'utf8');
    assert.doesNotMatch(text, /GH₵\s?5,000/, `${path} still states GH₵5,000`);
    // "seed grant" survives only as a visitor's sentence to the editor.
    const stated = text.replace(/"sentence": "Stephen won a seed grant\."/g, '').replace(/"grant\|seed\|fund\|demand validation"/g, '');
    assert.doesNotMatch(stated, /seed grant/i, `${path} still calls it a seed grant`);
  }
  const grant = inventory.find((claim) => claim.id === 'syncareer-grant');
  assert.match(grant.claim, /a US\$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship/);
  assert.match(grant.reply, /a US\$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship/);
});

test('nothing that cites the Xanix certificate says "team of four"', () => {
  const four = /team of (four|4)|four of us/i;
  assert.doesNotMatch(byId.get('xanix-certificate').label, four);
  for (const claim of inventory.filter((c) => c.verdict !== 'corrected' && c.evidence.includes('xanix-certificate'))) {
    assert.doesNotMatch(`${claim.claim} ${claim.reply}`, four, claim.id);
  }
  for (const name of readdirSync('src/content/chapters')) {
    const front = readFileSync(`src/content/chapters/${name}`, 'utf8').split(/^---$/m)[1];
    for (const note of front.split(/^  - n: /m).slice(1)) {
      if (note.includes('xanix-certificate')) assert.doesNotMatch(note, four, `${name}: footnote ${note.split('\n')[0]}`);
    }
  }
  for (const note of prologue.filter((n) => JSON.stringify(n).includes('xanix-certificate'))) {
    assert.doesNotMatch(JSON.stringify(note), four, `Prologue footnote ${note.n}`);
  }
  assert.ok(inventory.find((c) => c.id === 'apeiron-team').evidence.includes('apeiron-team-record'));
});
