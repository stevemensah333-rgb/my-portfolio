/**
 * The Epilogue's editor (src/lib/editor.ts), run against the real
 * inventory. Every "Or try" example (src/content/epilogue.json) must get
 * the verdict its claim declares; refusals beat support; a sentence no
 * rule matches is refused; and a rule marked supported on needed
 * evidence fails the build.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildRules, compileRules, isStruck, judge, toWords, NO_MATCH_REPLY, PENDING_REPLY, STAMPS, STATED_REPLY } from '../src/lib/editor.ts';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const evidence = read('src/content/evidence.json');
const inventory = read('src/content/inventory.json');
const { examples } = read('src/content/epilogue.json');

const claimById = new Map(inventory.map((claim) => [claim.id, claim]));
const evidenceById = new Map(evidence.map((item) => [item.id, item]));
const rules = compileRules(buildRules(inventory, evidence));
const verdictOf = (sentence) => judge(sentence, rules);

/** "supported" while all of a claim's evidence is available, "pending" while any is needed. */
const byEvidence = (claimId) =>
  claimById.get(claimId).evidence.every((id) => evidenceById.get(id).status === 'available') ? 'supported' : 'pending';

test('every "Or try" example gets the verdict its claim declares', () => {
  assert.equal(examples.length, 5);
  for (const { sentence, claim } of examples) {
    const result = verdictOf(sentence);
    assert.equal(result.claim, claim, `${sentence} → matched ${result.claim}`);
    assert.equal(result.verdict, claimById.get(claim).verdict, sentence);
  }
});

test('the five named cases', () => {
  assert.equal(verdictOf('Stephen is a senior machine-learning engineer').verdict, 'refused');
  assert.equal(verdictOf('Stephen built the ESP32 hardware himself').verdict, 'corrected');
  assert.equal(verdictOf('Stephen has 10 years of experience').verdict, 'refused');
  // Supported once the Xanix certificate is in; pending (citation needed) until then.
  assert.equal(verdictOf('Stephen placed 2nd at a hackathon').verdict, byEvidence('xanix'));
  // It wasn't seed funding: corrected to the grant it was.
  assert.equal(verdictOf('Stephen won a seed grant').verdict, 'corrected');
});

test('refusals and corrections are checked before support', () => {
  const hackathon = verdictOf('Stephen is a senior engineer who won a hackathon');
  assert.equal(hackathon.verdict, 'refused');
  assert.equal(hackathon.claim, 'refuse-seniority');
  assert.equal(verdictOf('Stephen is an ML engineer at Ashesi').verdict, 'refused');
  assert.equal(verdictOf('Stephen designed the Apeiron circuit board as a student').verdict, 'corrected');

  const order = buildRules(inventory, evidence).map((rule) => rule.verdict);
  const firstOther = order.findIndex((verdict) => verdict !== 'refused' && verdict !== 'corrected');
  assert.ok(order.slice(firstOther).every((verdict) => verdict !== 'refused' && verdict !== 'corrected'), order.join(', '));
});

test('a sentence no rule matches is refused with the generic reply', () => {
  for (const sentence of ['Stephen can fly.', 'Stephen ran a marathon in two hours.']) {
    const result = verdictOf(sentence);
    assert.equal(result.claim, null);
    assert.equal(result.verdict, 'refused');
    assert.equal(result.stamp, STAMPS.refused);
    assert.equal(result.reply, NO_MATCH_REPLY);
  }
  assert.equal(verdictOf('   ').verdict, 'refused');
});

test('stamps: supported, corrected, and citation needed for refused and pending', () => {
  assert.equal(STAMPS.supported, '✓ SUPPORTED');
  assert.equal(STAMPS.corrected, '[CORRECTED]');
  assert.equal(STAMPS.refused, '[CITATION NEEDED]');
  assert.equal(STAMPS.pending, '[CITATION NEEDED]');
  assert.equal(STAMPS.stated, 'STATED');
});

test('a Tier 2 claim gets the neutral reply, unstruck, linking to its line on /author/', () => {
  for (const [sentence, claim, anchor] of [
    ['Stephen interned at AmaliTech.', 'amalitech', 'amalitech'],
    ['Stephen scored 8.0 in IELTS.', 'ielts', 'ielts'],
    ['Stephen worked on Koranco Farms.', 'koranco', 'innovation-lab'],
    ['Stephen is an IEEE ambassador.', 'ieee', 'ieee'],
  ]) {
    const result = verdictOf(sentence);
    assert.equal(result.claim, claim, sentence);
    assert.equal(result.verdict, 'stated', sentence);
    assert.equal(result.reply, STATED_REPLY);
    assert.equal(result.reply, 'Stated on the author page.');
    assert.deepEqual(result.link, { href: `/author/#${anchor}`, text: 'See the author page' });
  }
  assert.equal(isStruck('stated'), false);
  assert.equal(isStruck('supported'), false);
  for (const verdict of ['refused', 'pending', 'corrected']) assert.equal(isStruck(verdict), true);
});

test('a stated claim with no line on /author/ fails the build', () => {
  const claims = [{ id: 'x', verdict: 'stated', triggers: ['x'], reply: 'r', evidence: [] }];
  assert.throws(() => buildRules(claims, []), /stated, but has no line on \/author\//);
});

test('a pending claim never says "Supported": it names the evidence still needed', () => {
  for (const rule of buildRules(inventory, evidence).filter((r) => r.verdict === 'pending')) {
    assert.ok(rule.reply.startsWith(PENDING_REPLY), rule.claim);
    assert.doesNotMatch(rule.reply, /supported/i, rule.claim);
  }
});

test('a supported claim links to its footnote, chapter or evidence', () => {
  const syncareer = verdictOf('Syncareer makes its assistant cite every bullet');
  assert.equal(syncareer.verdict, 'supported');
  assert.deepEqual(syncareer.link, { href: '#fn-3', text: 'See footnote 3' });
  for (const rule of buildRules(inventory, evidence).filter((r) => r.verdict === 'supported')) {
    assert.ok(rule.link, `${rule.claim} has nowhere to link`);
  }
});

test('the hackathon verdict links straight to the certificate, not a footnote that says "team of four"', () => {
  const result = verdictOf('Stephen placed 2nd at a hackathon.');
  if (result.verdict === 'supported') assert.deepEqual(result.link, { href: evidenceById.get('xanix-certificate').href, text: 'See the evidence' });
});

test('a seed grant is corrected to the Demand Validation Grant; the real name is supported', () => {
  const reply = 'Close, but not quite. It was a US$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship, not seed funding.';
  for (const sentence of ['Stephen won a seed grant.', 'Syncareer was seed-funded by Ashesi.', 'Stephen got seed funding for Syncareer']) {
    const result = verdictOf(sentence);
    assert.equal(result.verdict, 'corrected', sentence);
    assert.equal(result.claim, 'correct-seed-grant', sentence);
    assert.equal(result.reply, reply, sentence);
    assert.equal(result.stamp, '[CORRECTED]');
  }
  const real = verdictOf('Stephen won a Demand Validation Grant for Syncareer.');
  assert.equal(real.claim, 'syncareer-grant');
  assert.equal(real.verdict, byEvidence('syncareer-grant'));
});

/** The words the pen strikes through. */
const struck = (sentence) => {
  const { strike } = verdictOf(sentence);
  return strike ? sentence.trim().slice(strike.start, strike.end) : null;
};

test('a correction strikes the words its rule matched, not a fixed share of the line', () => {
  assert.equal(struck('Stephen won a seed grant.'), 'seed grant');
  assert.equal(struck('Syncareer was seed-funded by Ashesi.'), 'seed-funded');
  assert.equal(struck('Stephen got seed funding for Syncareer'), 'seed funding');
  assert.equal(struck('Stephen built the ESP32 hardware himself.'), 'built the ESP32 hardware');
  assert.equal(struck('Stephen is an embedded systems engineer.'), 'embedded');
});

test('refusals and pending claims strike the whole sentence; supported ones nothing', () => {
  for (const sentence of ['Stephen is a senior machine-learning engineer.', 'Stephen can fly.']) {
    assert.equal(struck(sentence), sentence);
  }
  assert.equal(struck('  Stephen can fly.  '), 'Stephen can fly.');
  assert.equal(verdictOf('Syncareer makes its assistant cite every bullet').strike, undefined);
  assert.equal(verdictOf('   ').strike, undefined);
});

test('a struck span is widened to whole words and trimmed', () => {
  const text = 'Stephen won a seed grant.';
  assert.deepEqual(toWords(text, 15, 22), { start: 14, end: 24 });
  assert.deepEqual(toWords(text, 13, 25), { start: 14, end: 25 });
});

test('a corrected verdict carries its correction', () => {
  const result = verdictOf('Stephen built the ESP32 hardware himself.');
  assert.equal(result.correction, claimById.get('correct-hardware').correction);
});

test('a rule marked supported whose evidence is needed fails the build', () => {
  const items = [{ id: 'photo', status: 'needed', need: 'Photo needed' }, { id: 'repo', status: 'available', href: 'x' }];
  const claim = { id: 'x', verdict: 'supported', triggers: ['x'], reply: 'Supported.', evidence: ['repo', 'photo'] };
  assert.throws(() => buildRules([claim], items), /x" is marked supported, but cites needed evidence: photo/);
  assert.throws(() => buildRules([{ ...claim, evidence: [] }], items), /cites no evidence/);
  assert.throws(() => buildRules([{ ...claim, evidence: ['nope'] }], items), /unknown evidence "nope"/);
  assert.doesNotThrow(() => buildRules([{ ...claim, evidence: ['repo'] }], items));
});
