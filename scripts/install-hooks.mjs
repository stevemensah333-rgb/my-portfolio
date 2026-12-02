/**
 * `npm install` runs this (the "prepare" script). It points git at the
 * committed .githooks/ folder, so a fresh clone gets the pre-commit hook.
 *
 * Outside a git checkout (an npm pack, or a deploy that copies files
 * without .git) there is nothing to configure, so it exits quietly
 * rather than failing the install.
 */
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { stdio: 'ignore' });
} catch {
  process.exit(0);
}

execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
