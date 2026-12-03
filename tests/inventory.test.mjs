/**
 * The evidence policy (AGENTS.md §5), enforced on the content files.
 *
 * The Epilogue's editor may only "support" a claim the inventory
 * supports, and the inventory may only mark a claim supported when every
 * piece of evidence it cites is available. Adding a supported rule
 * without evidence is a bug; these tests make it a failing one.
 *
 * Reads src/content/*.json and the chapter frontmatter directly, so it
 * runs under plain `node --test` without Astro.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const CONTENT = 'src/content';
const evidence = JSON.parse(readFileSync(join(CONTENT, 'evidence.json'), 'utf8'));
const inventory = JSON.parse(readFileSync(join(CONTENT, 'inventory.json'), 'utf8'));

/** Minimal frontmatter reader for the fields these tests need. */
const chapters = readdirSync(join(CONTENT, 'chapters'))
  .filter((name) => name.endsWith('.mdx'))
  .map((name) => {
    const text = readFileSync(join(CONTENT, 'chapters', name), 'utf8');
    const front = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    const field = (key) => front.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]?.trim();
    const list = (key) =>
      (field(key) ?? '')
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    return { name, claim: field('claim'), evidence: list('evidence') };
  });

/**
 * Every rule of the policy, as one function, so the test below can also
 * prove it catches a bad entry. Returns a list of problems.
 */
export function policyProblems(claims, items) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const problems = [];
  for (const claim of claims) {
    const cited = claim.evidence.map((id) => byId.get(id));
    const missing = claim.evidence.filter((id) => !byId.has(id));
    if (missing.length) problems.push(`${claim.id}: cites unknown evidence ${missing.join(', ')}`);

    if (claim.verdict === 'supported') {
      if (claim.evidence.length === 0) problems.push(`${claim.id}: supported with no evidence`);
      const needed = cited.filter((item) => item?.status === 'needed').map((item) => item.id);
      if (needed.length) problems.push(`${claim.id}: supported, but cites needed evidence ${needed.join(', ')}`);
    }
    if (claim.verdict === 'pending' && !cited.some((item) => item?.status === 'needed')) {
      problems.push(`${claim.id}: pending, but none of its evidence is needed; mark it supported or refused`);
    }
    if (claim.verdict === 'stated' && !claim.author) {
      problems.push(`${claim.id}: stated without its anchor on /author/`);
    }
    if (claim.verdict === 'stated' && (claim.chapter || claim.footnote)) {
      problems.push(`${claim.id}: stated (Tier 2), but a chapter or footnote rests on it; Tier 1 claims need evidence`);
    }
    if (claim.verdict === 'corrected' && !claim.correction) {
      problems.push(`${claim.id}: corrected without a correction`);
    }
  }
  return problems;
}

test('ids are unique', () => {
  for (const [name, list] of [['evidence', evidence], ['inventory', inventory]]) {
    const ids = list.map((entry) => entry.id);
    assert.equal(new Set(ids).size, ids.length, `duplicate id in ${name}.json`);
  }
});

test('no claim marked supported cites evidence whose status is needed', () => {
  assert.deepEqual(policyProblems(inventory, evidence), []);
});

test('the policy check catches a supported claim resting on needed evidence', () => {
  const items = [{ id: 'photo', status: 'needed', need: 'Photo needed' }, { id: 'repo', status: 'available' }];
  const bad = [{ id: 'x', verdict: 'supported', evidence: ['repo', 'photo'] }];
  assert.match(policyProblems(bad, items).join('\n'), /x: supported, but cites needed evidence photo/);
  assert.match(policyProblems([{ id: 'y', verdict: 'supported', evidence: [] }], items).join('\n'), /no evidence/);
  assert.deepEqual(policyProblems([{ id: 'z', verdict: 'supported', evidence: ['repo'] }], items), []);
});

test('Tier 2 (About the Author) is exactly the claims stated like a résumé (AGENTS.md §5)', () => {
  const stated = inventory.filter((claim) => claim.verdict === 'stated').map((claim) => claim.id).sort();
  assert.deepEqual(stated, ['amalitech', 'arm-engage', 'ashesi-student', 'datacamp', 'ieee', 'ielts', 'koranco', 'library-assistant']);
  assert.match(policyProblems([{ id: 's', verdict: 'stated', evidence: [] }], []).join('\n'), /s: stated without its anchor/);
  assert.deepEqual(policyProblems([{ id: 's', verdict: 'stated', author: 's', evidence: [] }], []), []);
});

test('WASSCE and the SessionBook call are gone', () => {
  const ids = [...inventory, ...evidence].map((entry) => entry.id);
  for (const id of ['wassce', 'wassce-results', 'sessionbook-call']) assert.ok(!ids.includes(id), `${id} is still in the inventory`);
});

test('optional evidence is only ever extra: the Apeiron clip and sketch', () => {
  assert.deepEqual(evidence.filter((item) => item.optional).map((item) => item.id).sort(), ['apeiron-clip', 'apeiron-esp32-sketch']);
});

test('needed evidence says what is needed', () => {
  const vague = evidence.filter((item) => item.status === 'needed' && !item.need).map((item) => item.id);
  assert.deepEqual(vague, []);
});

test('every trigger is a valid regular expression, and every claim has one', () => {
  for (const claim of inventory) {
    assert.ok(claim.triggers.length > 0, `${claim.id}: no triggers`);
    for (const source of claim.triggers) {
      assert.doesNotThrow(() => new RegExp(source, 'i'), `${claim.id}: bad trigger ${source}`);
    }
  }
});

test('chapters point at claims and evidence that exist', () => {
  const claimIds = new Set(inventory.map((claim) => claim.id));
  const evidenceIds = new Set(evidence.map((item) => item.id));
  assert.equal(chapters.length, 3);
  for (const chapter of chapters) {
    assert.ok(claimIds.has(chapter.claim), `${chapter.name}: unknown claim ${chapter.claim}`);
    for (const id of chapter.evidence) assert.ok(evidenceIds.has(id), `${chapter.name}: unknown evidence ${id}`);
  }
});

test('content does not mention the unconfirmed internship (AGENTS.md §3)', () => {
  const files = readdirSync(CONTENT, { recursive: true }).filter((name) => /\.(json|mdx?)$/.test(name));
  for (const name of files) {
    assert.doesNotMatch(readFileSync(join(CONTENT, name), 'utf8'), /utilyze/i, `${name} mentions Utilyze`);
  }
});
