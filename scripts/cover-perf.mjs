#!/usr/bin/env node
/**
 * Measure the cover under throttling: LCP (and which element it was),
 * first contentful paint, when the 3D book appeared, and the frame rate
 * while the book opens.
 *
 *   npm run build && npx astro preview    # a production build: no test hooks
 *   node scripts/cover-perf.mjs [url]     # default http://localhost:4321/preview/
 *
 * Each run is a cold load (new browser context) with Chrome DevTools'
 * "Fast 4G" network profile and 4× CPU throttling, through the Chrome
 * DevTools Protocol. Uses the machine's real GPU (Metal on macOS), so the
 * 3D book runs as it would in a browser; the GPU is not throttled.
 */
import { chromium } from '@playwright/test';

const URL_ = process.argv[2] ?? 'http://localhost:4321/preview/';
// DevTools' "Fast 4G" preset: 9 Mbps down, 1.5 Mbps up, 60 ms, with DevTools' adjustment factors.
const FAST_4G = {
  offline: false,
  latency: 60 * 2.75,
  downloadThroughput: ((9 * 1000 * 1000) / 8) * 0.9,
  uploadThroughput: ((1.5 * 1000 * 1000) / 8) * 0.9,
};
const PROFILES = [
  { name: 'mobile 390×844', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { name: 'desktop 1440×900', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
];

const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const profile of PROFILES) {
    const { name, ...options } = profile;
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', FAST_4G);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    await page.addInitScript(() => {
      const w = window;
      w.__perf = { lcp: 0, lcpEl: '', fcp: 0, cover3d: 0 };
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          w.__perf.lcp = e.startTime;
          const el = e.element;
          w.__perf.lcpEl = el ? `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''}` : '?';
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (e.name === 'first-contentful-paint') w.__perf.fcp = e.startTime;
      }).observe({ type: 'paint', buffered: true });
      document.addEventListener('DOMContentLoaded', () => {
        const cover = document.querySelector('[data-cover]');
        if (!cover) return;
        new MutationObserver(() => {
          if (!w.__perf.cover3d && cover.classList.contains('cover--3d')) w.__perf.cover3d = performance.now();
        }).observe(cover, { attributes: true, attributeFilter: ['class'] });
      });
    });

    await page.goto(URL_, { waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.__perf.cover3d > 0, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(500);

    // Scroll through the cover over about 2 s, counting frames.
    const runway = await page.evaluate(() => {
      const c = document.querySelector('[data-cover]');
      const s = c.querySelector('.cover__stage');
      return c.offsetHeight - s.offsetHeight;
    });
    await page.evaluate(() => {
      const w = window;
      w.__frames = [];
      const tick = (t) => {
        w.__frames.push(t);
        if (w.__frames.length < 2000) w.__raf = requestAnimationFrame(tick);
      };
      w.__raf = requestAnimationFrame(tick);
    });
    const steps = 40;
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, runway / steps);
      await page.waitForTimeout(50);
    }
    await page.waitForTimeout(600);
    const frames = await page.evaluate(() => {
      cancelAnimationFrame(window.__raf);
      return window.__frames;
    });
    const gaps = frames.slice(1).map((t, i) => t - frames[i]);
    const span = frames.at(-1) - frames[0];
    const fps = ((frames.length - 1) / span) * 1000;
    const sorted = [...gaps].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const long = gaps.filter((g) => g > 50).length;
    const perf = await page.evaluate(() => ({ ...window.__perf, cls: document.querySelector('[data-cover]').className, scrolled: window.scrollY }));

    console.log(`\n${name} — Fast 4G, 4× CPU`);
    console.log(`  FCP            ${perf.fcp.toFixed(0)} ms`);
    console.log(`  LCP            ${perf.lcp.toFixed(0)} ms (${perf.lcpEl})`);
    console.log(`  3D book shown  ${perf.cover3d ? perf.cover3d.toFixed(0) + ' ms' : 'never'}  [${perf.cls}]`);
    console.log(`  during open    ${fps.toFixed(1)} fps average, p95 frame ${p95.toFixed(1)} ms, ${long} frames over 50 ms of ${gaps.length} (scrolled ${perf.scrolled} of ${runway} px)`);
    await context.close();
  }
} finally {
  await browser.close();
}
