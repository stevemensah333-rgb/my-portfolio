#!/usr/bin/env node
/**
 * Check that the cover falls back to its still image in every case that
 * should, and that the 3D book never traps the reader.
 *
 *   npm run build && npx astro preview       # a production build
 *   node scripts/cover-fallbacks.mjs [url]   # default http://localhost:4321/preview/
 *
 * Includes a check that the production build ignores the test hooks.
 *
 * Exits non-zero if any check fails.
 */
import { chromium } from '@playwright/test';

const URL_ = process.argv[2] ?? 'http://localhost:4321/preview/';
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failed++;
};

/** The cover's state: still visible, canvas present, runway height, three.js requested. */
async function state(page) {
  return page.evaluate(() => {
    const c = document.querySelector('[data-cover]');
    const stage = c.querySelector('.cover__stage');
    const art = c.querySelector('.cover__art');
    const img = art.querySelector('img');
    return {
      threeD: c.classList.contains('cover--3d'),
      live: c.classList.contains('cover--live'),
      canvas: Boolean(c.querySelector('canvas')),
      stillOpacity: Number(getComputedStyle(art).opacity),
      stillLoaded: img.complete && img.naturalWidth > 0,
      runway: c.offsetHeight - stage.offsetHeight,
      scrollY: window.scrollY,
    };
  });
}

async function open(launchArgs, contextOptions = {}, init) {
  const browser = await chromium.launch({ args: launchArgs });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...contextOptions });
  const page = await context.newPage();
  const scenes = [];
  page.on('request', (r) => /cover-scene/.test(r.url()) && scenes.push(r.url()));
  if (init) await page.addInitScript(init);
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  return { browser, page, scenes };
}

async function expectStill(name, launchArgs, contextOptions, init, { noDownload }) {
  const { browser, page, scenes } = await open(launchArgs, contextOptions, init);
  const s = await state(page);
  check(`${name}: still shown, no canvas, no runway`, !s.threeD && !s.canvas && s.stillOpacity === 1 && s.stillLoaded && s.runway === 0, JSON.stringify(s));
  if (noDownload) check(`${name}: Three.js not downloaded`, scenes.length === 0, scenes.join(', '));
  await browser.close();
}

// 1. The 3D book starts on a real GPU, and the reader is never trapped.
{
  const { browser, page } = await open(GPU);
  const s = await state(page);
  check('GPU: 3D book shown over the still', s.threeD && s.canvas && s.live && s.stillOpacity === 0, JSON.stringify(s));
  check('GPU: runway at most 2.5 screens', s.runway <= 1.5 * 900 + 1, `${s.runway}px of scroll`);

  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
  await page.keyboard.press('Tab');
  const second = await page.evaluate(() => document.activeElement?.textContent?.trim());
  await page.keyboard.press('Tab');
  const third = await page.evaluate(() => document.activeElement?.closest('#prologue') !== null);
  check('keyboard: skip link, then "Open the book", then the Prologue', /Skip/.test(first) && /Open the book/.test(second) && third, `${first} → ${second} → prologue ${third}`);

  await page.click('.cover__hint');
  await page.waitForTimeout(1200);
  const top = await page.evaluate(() => Math.round(document.querySelector('#prologue').getBoundingClientRect().top));
  check('"Open the book" jumps straight to the Prologue', Math.abs(top) <= 2, `prologue top ${top}px`);

  // 2. Context lost after scrolling past the cover: the still returns, and the Prologue stays put.
  const before = await page.evaluate(() => document.querySelector('#prologue').getBoundingClientRect().top);
  await page.evaluate(() => {
    document.querySelector('.cover__gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await page.waitForTimeout(500);
  const lost = await state(page);
  const after = await page.evaluate(() => document.querySelector('#prologue').getBoundingClientRect().top);
  check('context lost (below the cover): still back, canvas gone, runway gone', !lost.threeD && !lost.canvas && lost.stillOpacity === 1 && lost.runway === 0, JSON.stringify(lost));
  check('context lost (below the cover): the page under the reader does not move', Math.abs(after - before) <= 1, `${before} → ${after}`);
  await browser.close();
}

// 3. Context lost mid-open.
{
  const { browser, page } = await open(GPU);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    document.querySelector('.cover__gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await page.waitForTimeout(500);
  const s = await state(page);
  check('context lost (mid-open): still back at the top, caption visible', !s.threeD && !s.canvas && s.stillOpacity === 1 && s.runway === 0 && s.scrollY === 0, JSON.stringify(s));
  const cap = await page.evaluate(() => getComputedStyle(document.querySelector('.cover__cap')).opacity);
  check('context lost (mid-open): caption opacity restored', cap === '1', cap);
  await browser.close();
}

// 4. Every case that should keep the still.
await expectStill('reduced motion', GPU, { reducedMotion: 'reduce' }, undefined, { noDownload: true });
await expectStill('save-data', GPU, {}, () => {
  Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) });
}, { noDownload: true });
await expectStill('no WebGL 2', GPU, {}, () => {
  delete window.WebGL2RenderingContext;
}, { noDownload: true });
await expectStill('WebGL disabled', ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'], {}, undefined, { noDownload: false });
await expectStill('software GPU (failIfMajorPerformanceCaveat)', ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], {}, undefined, { noDownload: false });
await expectStill('production ignores the test hooks', ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], {}, () => {
  window.__coverAllowSoftware = true;
  window.__coverStill = true;
}, { noDownload: false });

// 5. No JavaScript: the still, the caption and the link; no scroll runway.
{
  const { browser, page } = await open(GPU, { javaScriptEnabled: false });
  const s = await page.evaluate(() => {
    const c = document.querySelector('[data-cover]');
    const img = c.querySelector('.cover__art img');
    return {
      still: img.complete && img.naturalWidth > 0 && getComputedStyle(c.querySelector('.cover__art')).opacity === '1',
      runway: c.offsetHeight - c.querySelector('.cover__stage').offsetHeight,
      caption: c.querySelector('h1')?.textContent,
      link: c.querySelector('.cover__hint')?.getAttribute('href'),
    };
  });
  check('no JavaScript: still, caption and link; no runway', s.still && s.runway === 0 && s.caption === 'Stephen Mensah' && s.link === '#prologue', JSON.stringify(s));
  await browser.close();
}

// 6. Turning on reduced motion while the 3D book is up brings the still back.
{
  const { browser, page } = await open(GPU);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  const s = await state(page);
  check('reduced motion switched on later: still back', !s.threeD && !s.canvas && s.stillOpacity === 1 && s.runway === 0, JSON.stringify(s));
  await browser.close();
}

// 7. A reader who lands further down (a link to #epilogue) doesn't move when the runway is added above them.
{
  const browser = await chromium.launch({ args: GPU });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${URL_}#epilogue`, { waitUntil: 'domcontentloaded' });
  const before = await page.evaluate(() => Math.round(document.querySelector('#epilogue').getBoundingClientRect().top));
  await page.waitForFunction(() => document.querySelector('[data-cover]').classList.contains('cover--live'), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(300);
  const s = await state(page);
  const after = await page.evaluate(() => Math.round(document.querySelector('#epilogue').getBoundingClientRect().top));
  check('landing on #epilogue: runway added off screen, the Epilogue stays put', s.live && Math.abs(after - before) <= 1, `${before} → ${after}, live ${s.live}`);
  await browser.close();
}

console.log(failed ?`\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
