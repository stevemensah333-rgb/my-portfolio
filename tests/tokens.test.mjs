/**
 * New code takes every colour and font from src/styles/tokens.css
 * (Phase 4 Stage 1). This scans the new site's files — not the old
 * pages, which keep their own styles until Stage 6 — for literal
 * colours and font families.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

/** The new site. Add each new directory or file here as it is created. */
const NEW_CODE = [
  'src/layouts/BookLayout.astro',
  'src/components/book',
  'src/styles/book.css',
  'src/pages/dev',
];

const files = NEW_CODE.filter(existsSync).flatMap((path) =>
  statSync(path).isDirectory()
    ? readdirSync(path, { recursive: true })
        .map((name) => join(path, name))
        .filter((name) => /\.(astro|css|ts|mjs)$/.test(name))
    : [path],
);

const RULES = [
  { name: 'hex colour', pattern: /(?<![\w&"'/=#])#[0-9a-f]{3,8}\b/gi },
  { name: 'colour function', pattern: /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi },
  { name: 'named colour', pattern: /:\s*[^;{}]*\b(white|black)\b/gi },
  { name: 'font family', pattern: /font-family:(?!\s*var\()/gi },
  { name: 'font shorthand', pattern: /(?<![-\w])font:(?!\s*inherit\b)/gi },
];

test('new code reads colours and fonts only from tokens', () => {
  assert.ok(files.length > 0, 'no new-code files found');
  const problems = [];
  for (const file of files) {
    // Comments may talk about colours; only code is checked.
    const code = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const { name, pattern } of RULES) {
      for (const match of code.matchAll(pattern)) problems.push(`${file}: ${name} "${match[0].trim()}"`);
    }
  }
  assert.deepEqual(problems, []);
});
