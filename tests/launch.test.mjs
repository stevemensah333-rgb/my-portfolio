/**
 * The launch check (src/lib/launch.ts): pending claims and needed
 * evidence cited by a public page block a production build.
 *
 * Imports the TypeScript module directly (Node strips the types), so
 * these tests and the build run the same code. The real content is
 * expected to have blockers during development; these tests cover the
 * rules, and `npm run launch-check` covers the content.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findLaunchBlockers, isLaunchBuild } from '../src/lib/launch.ts';

const available = { id: 'repo', status: 'available' };
const needed = { id: 'photo', status: 'needed', need: 'Photo needed: the rig' };
const unused = { id: 'spare', status: 'needed', need: 'Not cited anywhere' };

test('launch mode is Vercel production or LAUNCH_CHECK=1, nothing else', () => {
  assert.equal(isLaunchBuild({ VERCEL_ENV: 'production' }), true);
  assert.equal(isLaunchBuild({ LAUNCH_CHECK: '1' }), true);
  assert.equal(isLaunchBuild({ VERCEL_ENV: 'preview' }), false);
  assert.equal(isLaunchBuild({ CI: 'true' }), false);
  assert.equal(isLaunchBuild({}), false);
});

test('a pending claim blocks launch', () => {
  const blockers = findLaunchBlockers([available], [{ id: 'x', verdict: 'pending', evidence: ['repo'] }], []);
  assert.deepEqual(blockers, ['claim "x" is still pending']);
});

test('needed evidence cited by a chapter, a footnote or a claim blocks launch', () => {
  const byChapter = findLaunchBlockers([needed], [], [{ id: 'one', evidence: ['photo'], footnotes: [] }]);
  assert.match(byChapter.join(), /evidence "photo" is still needed .*cited by chapter one/);

  const byFootnote = findLaunchBlockers([needed], [], [{ id: 'one', evidence: [], footnotes: [{ evidence: ['photo'] }] }]);
  assert.match(byFootnote.join(), /cited by chapter one footnote 1/);

  const byClaim = findLaunchBlockers([needed], [{ id: 'c', verdict: 'corrected', evidence: ['photo'] }], []);
  assert.match(byClaim.join(), /cited by claim c/);
});

test('needed evidence that nothing cites does not block launch', () => {
  assert.deepEqual(findLaunchBlockers([unused, available], [{ id: 'c', verdict: 'supported', evidence: ['repo'] }], []), []);
});

test('a fully supported book can launch', () => {
  const chapters = [{ id: 'one', evidence: ['repo'], footnotes: [{ evidence: ['repo'] }] }];
  const claims = [
    { id: 'a', verdict: 'supported', evidence: ['repo'] },
    { id: 'b', verdict: 'refused', evidence: [] },
  ];
  assert.deepEqual(findLaunchBlockers([available], claims, chapters), []);
});
