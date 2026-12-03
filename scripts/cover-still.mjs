#!/usr/bin/env node
/**
 * Render the still of the closed cover from the site's own WebGL book
 * (src/scripts/cover-scene.ts), so the fallback and the live book match.
 *
 *   npm run build:test && npx astro preview   # in one terminal
 *   node scripts/cover-still.mjs [url]        # default http://localhost:4321/preview/
 *   npm run build                             # again, to ship the new still
 *
 * Needs a test build (or `astro dev`): production builds compile the
 * hook out. Sets window.__coverStill before the page loads, which lets the cover run
 * on Chromium's software GPU, frames it with the prototype's camera
 * (no shift for the still's own position) and hides the HTML around it.
 * Screenshots the canvas at scroll 0 on a transparent background at
 * 1440×900 @2x, trims it to the book and its shadow, and writes
 * src/assets/cover/closed-cover.png.
 *
 * It prints where the trimmed still sits in the stage. Those numbers are
 * STILL in src/lib/cover.ts and the still's position in Cover.astro;
 * update both if they change.
 *
 * Needs Chromium (`npx playwright install chromium`). sharp comes with Astro.
 */
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const URL_ = process.argv[2] ?? 'http://localhost:4321/preview/';
const OUT = 'src/assets/cover/closed-cover.png';
const W = 1440, H = 900, DPR = 2;

await mkdir('src/assets/cover', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  await page.addInitScript(() => {
    window.__coverStill = true;
  });
  await page.goto(URL_, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: `html, body { background: transparent !important; }
      body * { visibility: hidden !important; }
      .cover__gl { visibility: visible !important; }`,
  });
  await page.waitForSelector('.cover--3d .cover__gl', { timeout: 15000 }).catch(() => {
    throw new Error('WebGL did not start, so there is no book to render. Is this a test build (npm run build:test) or astro dev?');
  });
  // Let the crossfade finish and the fonts redraw.
  await page.waitForTimeout(2000);
  const shot = await page.locator('.cover__gl').screenshot({ omitBackground: true });
  const info = await sharp(shot).trim({ threshold: 0 }).png({ compressionLevel: 9 }).toFile(OUT);
  const left = -info.trimOffsetLeft, top = -info.trimOffsetTop;
  const pct = (v) => `${(100 * v).toFixed(2)}%`;
  console.log(`${OUT} ${info.width}×${info.height}, trimmed at left ${left}, top ${top} of ${W * DPR}×${H * DPR}`);
  console.log(`  height ${pct(info.height / (H * DPR))} of the stage, top ${pct(top / (H * DPR))}`);
  console.log(`  centre ${pct((left + info.width / 2 - (W * DPR) / 2) / info.width)} of its width right of the stage's centre`);
  console.log(`  centre ${pct((top + info.height / 2 - (H * DPR) / 2) / (H * DPR))} of the stage below the stage's centre`);
} finally {
  await browser.close();
}
