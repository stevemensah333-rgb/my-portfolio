/**
 * The reading pages' paper grain (Stage 7 item 3) costs the first paint
 * nothing: it isn't in the render-blocking CSS, and pages only use it once
 * they're marked `grain`, after their first paint.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const built = existsSync('dist/_astro') && existsSync('dist/chapters/apeiron/index.html');
const skip = built ? false : 'pages not built; run npm run build first';

test('the grain is two small SVGs that only ever lighten light paper and darken dark paper', () => {
  for (const [scheme, colour] of [
    ['light', "values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"],
    ['dark', "values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0"],
  ]) {
    const svg = readFileSync(`public/textures/paper-grain-${scheme}.svg`, 'utf8');
    assert.ok(svg.length < 2048, `${scheme}: ${svg.length} bytes`);
    assert.match(svg, /<svg xmlns='http:\/\/www\.w3\.org\/2000\/svg'/);
    // Every layer is one flat colour: white on light paper, black on dark.
    const layers = [...svg.matchAll(/values='([^']*)'/g)];
    assert.ok(layers.length >= 2);
    for (const [m] of layers) assert.ok(m.startsWith(colour), `${scheme}: a layer of another colour`);
  }
});

test('none of it is in the render-blocking CSS, and pages turn it on after their first paint', { skip }, () => {
  const css = readdirSync('dist/_astro').filter((f) => f.endsWith('.css')).map((f) => readFileSync(join('dist/_astro', f), 'utf8')).join('\n');
  assert.match(css, /--paper-grain:\s*none/, 'the grain is not off by default');
  assert.doesNotMatch(css, /paper-grain[^;]*data:image/, 'the grain is inlined into the CSS');
  assert.match(css, /html\.grain\s*\{\s*--paper-grain:\s*var\(--c-paper-grain-l\)/);
  const html = readFileSync('dist/chapters/apeiron/index.html', 'utf8');
  assert.match(html, /requestAnimationFrame\(function \(\) \{ requestAnimationFrame\(function \(\) \{ document\.documentElement\.classList\.add\('grain'\)/, 'not added after the first paint');
  assert.doesNotMatch(html, /<html[^>]*class="[^"]*\bgrain\b/, 'the page starts with the grain on');
});
