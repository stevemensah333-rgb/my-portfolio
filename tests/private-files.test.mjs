/**
 * Private documents must never be committed again (AGENTS.md §7).
 *
 * `source-material/` holds unredacted originals (SAT report and results).
 * They were purged from git history on 2026-12-02. These tests fail if
 * anything puts them, or a byte-identical copy, back:
 *
 *   - nothing under source-material/ is tracked or staged;
 *   - git itself treats source-material/ as ignored;
 *   - no tracked or staged path carries a known private file name;
 *   - when the originals are present locally, no tracked file and no
 *     file in dist/ has the same bytes as any of them.
 *
 * Git's index includes staged files, so running `npm test` before a
 * commit (as AGENTS.md asks) catches a `git add -f` too. CI runs it on
 * every pull request.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const PRIVATE_DIR = 'source-material';
const PRIVATE_NAMES = [/sat-results\.pdf$/i, /sat-score-report-full\.jpe?g$/i];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const tracked = git('ls-files', '-z', '--cached').split('\0').filter(Boolean);

test('nothing under source-material/ is tracked or staged', () => {
  const hits = tracked.filter((path) => path === PRIVATE_DIR || path.startsWith(`${PRIVATE_DIR}/`));
  assert.deepEqual(hits, [], `Private files are in git: ${hits.join(', ')}`);
});

test('git ignores source-material/', () => {
  // check-ignore exits 0 when the path is ignored and throws otherwise.
  assert.doesNotThrow(
    () => git('check-ignore', '--no-index', '-q', `${PRIVATE_DIR}/credentials/probe.pdf`),
    'source-material/ is not ignored: add it to .gitignore',
  );
});

test('no tracked path carries a private file name', () => {
  const hits = tracked.filter((path) => PRIVATE_NAMES.some((name) => name.test(path)));
  assert.deepEqual(hits, [], `Private file names are tracked: ${hits.join(', ')}`);
});

const filesUnder = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name));

const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

test('no tracked or built file is a byte-identical copy of a private original', (t) => {
  if (!existsSync(PRIVATE_DIR)) {
    t.skip('source-material/ is not present on this machine (expected in CI)');
    return;
  }
  const originals = filesUnder(PRIVATE_DIR).map((path) => ({ path, size: statSync(path).size }));
  const bySize = new Map();
  for (const original of originals) {
    const list = bySize.get(original.size) ?? [];
    list.push(original);
    bySize.set(original.size, list);
  }

  const candidates = [
    ...tracked.filter((path) => existsSync(path) && !path.startsWith(`${PRIVATE_DIR}/`)),
    ...(existsSync('dist') ? filesUnder('dist') : []),
  ];

  const leaks = [];
  for (const path of candidates) {
    const sameSize = bySize.get(statSync(path).size);
    if (!sameSize) continue;
    const hash = sha256(path);
    for (const original of sameSize) {
      if (sha256(original.path) === hash) leaks.push(`${path} = ${original.path}`);
    }
  }
  assert.deepEqual(leaks, [], `Private originals copied into the repo or build: ${leaks.join('; ')}`);
});
