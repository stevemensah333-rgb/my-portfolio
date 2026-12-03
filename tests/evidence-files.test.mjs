/**
 * Published evidence, and the facts it fixed (2026-12-03).
 *
 *   - every /evidence/ link points at a file in public/evidence/;
 *   - the grant is "a US$500 Demand Validation Grant from the Ashesi
 *     Center for Entrepreneurship": the old "GH₵5,000 seed grant" is gone
 *     from the content, the pages and AGENTS.md;
 *   - Apeiron's team size: only a size the Xanix certificate states may
 *     appear. The certificate names team Apeiron but not how many were
 *     in it, so no size appears at all (AGENTS.md §3).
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
    // "seed grant" survives only where it's what the editor corrects: a
    // visitor's example sentence, and the corrected claim itself.
    let stated = text.replace(/"sentence": "Stephen won a seed grant\."/g, '');
    if (path.endsWith('inventory.json')) {
      stated = JSON.stringify(JSON.parse(text).filter((claim) => claim.verdict !== 'corrected' && claim.verdict !== 'refused'));
    }
    assert.doesNotMatch(stated, /seed grant/i, `${path} still calls it a seed grant`);
  }
  const grant = inventory.find((claim) => claim.id === 'syncareer-grant');
  assert.match(grant.claim, /a US\$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship/);
  assert.match(grant.reply, /a US\$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship/);
});

/** Team sizes the Xanix certificate states for team Apeiron: none ("a member of team Apeiron"). */
const CERTIFICATE_TEAM_SIZES = [];

const NUMBER = '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const TEAM_SIZE = new RegExp(
  [`team of ${NUMBER}\\b`, `\\b${NUMBER} of us\\b`, `\\b${NUMBER}[- ](?:person|member|strong)\\b`, `\\bteam (?:was|is) ${NUMBER}\\b`].join('|'),
  'gi',
);

/** Every team size stated in this text, as numbers or words, lower case. */
function teamSizes(text) {
  return [...text.matchAll(TEAM_SIZE)].map((match) => match.slice(1).find(Boolean).toLowerCase());
}

test('the team-size check finds what it should', () => {
  assert.deepEqual(teamSizes('Four of us took it. A team of 4. A five-person team. The team was six.'), ['four', '4', 'five', 'six']);
  assert.deepEqual(teamSizes('Our team took one idea to it. Second of 16 teams.'), []);
});

test('no Apeiron team size appears that the certificate doesn\'t state', () => {
  const apeiron = /apeiron|xanix|esp32|hardware|clamp|\brig\b/i;
  const texts = [];
  for (const path of [...files('src/content'), ...files('src/pages/chapters'), ...files('src/pages/author'), ...files('src/pages/preview'), ...files('src/components/book'), 'src/pages/dev/type.astro']) {
    const text = readFileSync(path, 'utf8');
    if (path.endsWith('.json')) {
      const data = JSON.parse(text);
      for (const entry of Array.isArray(data) ? data : [data]) {
        const flat = JSON.stringify(entry);
        if (apeiron.test(flat)) texts.push([path, flat]);
      }
    } else if (path.endsWith('apeiron.mdx')) {
      texts.push([path, text]);
    } else {
      for (const line of text.split('\n')) if (apeiron.test(line)) texts.push([path, line]);
    }
  }
  for (const path of ['AGENTS.md', 'docs/copy/chapters.md']) {
    const text = readFileSync(path, 'utf8');
    const chapterOne = path.endsWith('chapters.md') ? text.slice(text.indexOf('## Chapter One'), text.indexOf('## Chapter Two')) : '';
    if (chapterOne) texts.push([path, chapterOne]);
    for (const line of text.split('\n')) if (/apeiron|xanix/i.test(line)) texts.push([path, line]);
  }
  for (const [path, text] of texts) {
    const unstated = teamSizes(text).filter((size) => !CERTIFICATE_TEAM_SIZES.includes(size));
    assert.deepEqual(unstated, [], `${path} states a team size the certificate doesn't: ${text.slice(0, 120)}`);
  }
});
