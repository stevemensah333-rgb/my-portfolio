#!/usr/bin/env node
/**
 * Screenshots of the cover next to the prototype's, and a check that the
 * still hands over to the 3D book without a visible change.
 *
 *   npm run build:test && npx astro preview
 *   node scripts/cover-shots.mjs [url] [out]
 *     url  default http://localhost:4321/preview/
 *     out  default screens/cover
 *
 * Writes, at 1440×900 and 390×844:
 *   - ours-<size>-p<progress>.png and proto-<size>-p<progress>.png at
 *     scroll progress 0, 0.35, 0.7 and 0.95
 *   - compare-<size>.png: the prototype on the top row, ours below
 *   - handover-<size>.png: the still (reduced motion) and the first 3D frame
 * and prints how much the still and the first 3D frame differ.
 *
 * The prototype loads Three.js and its fonts from CDNs, so this needs the
 * network. Uses the real GPU where there is one (Metal on macOS); on a
 * test build (npm run build:test), the page's __coverAllowSoftware hook
 * lets the book run on a software GPU elsewhere.
 */
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const URL_ = process.argv[2] ?? 'http://localhost:4321/preview/';
const OUT = process.argv[3] ?? 'screens/cover';
const PROGRESS = [0, 0.35, 0.7, 0.95];
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];
const TARGETS = [
  { name: 'proto', url: pathToFileURL(resolve('docs/reference/prototype.html')).href, section: '#open', stage: '#stage' },
  { name: 'ours', url: URL_, section: '[data-cover]', stage: '.cover__stage' },
];
const tag = (p) => `p${String(p).replace('.', '')}`;

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const viewport of VIEWPORTS) {
    const size = `${viewport.width}x${viewport.height}`;

    // Scroll positions, ours and the prototype's.
    for (const t of TARGETS) {
      const page = await browser.newPage({ viewport });
      await page.addInitScript(() => {
        window.__coverAllowSoftware = true;
      });
      await page.goto(t.url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2500);
      for (const p of PROGRESS) {
        await page.evaluate(
          ({ p, section, stage }) => {
            const s = document.querySelector(section);
            const st = document.querySelector(stage);
            const top = s.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({ top: top + p * (s.offsetHeight - st.offsetHeight), behavior: 'instant' });
          },
          { p, section: t.section, stage: t.stage },
        );
        await page.waitForTimeout(2000);
        await page.screenshot({ path: `${OUT}/${t.name}-${size}-${tag(p)}.png` });
      }
      await page.close();
    }

    // The comparison sheet: prototype above, ours below.
    const scale = viewport.width > 1000 ? 0.4 : 0.6;
    const w = Math.round(viewport.width * scale), h = Math.round(viewport.height * scale), gap = 8;
    const tiles = [];
    for (const [col, p] of PROGRESS.entries())
      for (const [row, name] of ['proto', 'ours'].entries())
        tiles.push({ input: await sharp(`${OUT}/${name}-${size}-${tag(p)}.png`).resize(w, h).toBuffer(), left: col * (w + gap), top: row * (h + gap) });
    await sharp({ create: { width: 4 * w + 3 * gap, height: 2 * h + gap, channels: 3, background: '#ffffff' } })
      .composite(tiles)
      .png()
      .toFile(`${OUT}/compare-${size}.png`);

    // The handover: the still (reduced motion keeps it) against the first 3D frame.
    const shots = {};
    for (const mode of ['still', '3d']) {
      const context = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: mode === 'still' ? 'reduce' : 'no-preference' });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__coverAllowSoftware = true;
      });
      await page.goto(URL_, { waitUntil: 'load' });
      await page.waitForTimeout(3500);
      shots[mode] = await page.locator('.cover__stage').screenshot();
      await context.close();
    }
    const a = await sharp(shots.still).raw().toBuffer({ resolveWithObject: true });
    const b = await sharp(shots['3d']).raw().toBuffer({ resolveWithObject: true });
    const n = a.info.channels, px = a.data.length / n;
    let sum = 0, off = 0;
    for (let i = 0; i < px; i++) {
      let d = 0;
      for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(a.data[i * n + c] - b.data[i * n + c]));
      sum += d;
      if (d > 24) off++;
    }
    const hw = Math.round(a.info.width * (viewport.width > 1000 ? 0.25 : 0.5)), hh = Math.round(a.info.height * (viewport.width > 1000 ? 0.25 : 0.5));
    await sharp({ create: { width: 2 * hw + gap, height: hh, channels: 3, background: '#ffffff' } })
      .composite([
        { input: await sharp(shots.still).resize(hw, hh).toBuffer(), left: 0, top: 0 },
        { input: await sharp(shots['3d']).resize(hw, hh).toBuffer(), left: hw + gap, top: 0 },
      ])
      .png()
      .toFile(`${OUT}/handover-${size}.png`);
    console.log(`${size}: still vs first 3D frame, mean difference ${(sum / px).toFixed(2)} of 255, ${((100 * off) / px).toFixed(2)}% of pixels differ by more than 24`);
  }
  console.log(`Screenshots in ${OUT}/`);
} finally {
  await browser.close();
}
