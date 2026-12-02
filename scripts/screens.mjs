#!/usr/bin/env node
/**
 * Save full-page screenshots of one URL at the two reference viewports.
 *
 *   npm run screens -- <url> [name]
 *   npm run screens -- http://localhost:4321/ home
 *   npm run screens -- docs/reference/prototype.html prototype
 *
 * Writes screens/<name>-desktop-1440x900.png and screens/<name>-mobile-390x844.png.
 * `name` defaults to a slug of the URL. A local file path is accepted and
 * opened as a file:// URL. Needs Chromium once: `npx playwright install chromium`.
 */
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const VIEWPORTS = [
  { label: 'desktop', width: 1440, height: 900 },
  { label: 'mobile', width: 390, height: 844 },
];
const OUT_DIR = 'screens';

const [input, nameArg] = process.argv.slice(2);
if (!input) {
  console.error('Usage: npm run screens -- <url-or-file> [name]');
  process.exit(1);
}

const url = /^[a-z]+:\/\//i.test(input) ? input : pathToFileURL(resolve(input)).href;
if (url.startsWith('file:') && !existsSync(new URL(url))) {
  console.error(`No such file: ${input}`);
  process.exit(1);
}
const name =
  nameArg ??
  (url
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase() || 'page');

await mkdir(OUT_DIR, { recursive: true });
const browser = await chromium.launch();
try {
  for (const { label, width, height } of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const path = `${OUT_DIR}/${name}-${label}-${width}x${height}.png`;
    await page.screenshot({ path, fullPage: true });
    await page.close();
    console.log(path);
  }
} finally {
  await browser.close();
}
