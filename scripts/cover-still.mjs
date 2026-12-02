#!/usr/bin/env node
/**
 * Render the still of the closed cover from the prototype's WebGL book.
 *
 *   node scripts/cover-still.mjs
 *
 * Opens docs/reference/prototype.html at scroll 0 (book closed), hides
 * everything but the book, screenshots it on a transparent background
 * and trims it to the book and its shadow. Writes
 * src/assets/cover/closed-cover.png, which CoverStatic.astro serves
 * through astro:assets.
 *
 * Needs the network (the prototype loads Three.js and its fonts from
 * CDNs) and Chromium (`npx playwright install chromium`). sharp comes
 * with Astro.
 */
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const SOURCE = pathToFileURL(resolve('docs/reference/prototype.html')).href;
const OUT = 'src/assets/cover/closed-cover.png';

await mkdir('src/assets/cover', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(SOURCE, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: `html, body, #open, .stage { background: transparent !important; }
      .cap, .hint, .proto, .count, .fade { display: none !important; }`,
  });
  // The book is drawn after its fonts load; give the frame loop time to settle.
  await page.waitForTimeout(2500);
  if (await page.locator('.stage.nogl').count()) throw new Error('WebGL did not start, so there is no book to render.');
  const shot = await page.locator('#gl').screenshot({ omitBackground: true });
  const info = await sharp(shot).trim({ threshold: 0 }).png({ compressionLevel: 9 }).toFile(OUT);
  // The offsets place the still where the WebGL book sits (CoverStatic.astro).
  console.log(`${OUT} ${info.width}×${info.height}, trimmed at left ${-info.trimOffsetLeft}, top ${-info.trimOffsetTop} of 2880×1800`);
} finally {
  await browser.close();
}
