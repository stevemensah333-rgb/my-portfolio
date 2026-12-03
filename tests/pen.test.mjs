/**
 * The editor's pen (Stage 7 item 4, src/lib/pen.ts): one hand-drawn
 * stroke for the footnote ink line and the editor's strike-through.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { easeInk, length, nib, penStroke, quad, resample, seeded } from '../src/lib/pen.ts';

const LINE = [
  [0, 0],
  [300, 0],
];
const coords = (d) => [...d.matchAll(/-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?/g)].map((m) => m[0].split(',').map(Number));

test('same seed, same stroke; another seed, another hand', () => {
  const a = penStroke(LINE, { width: 2, seed: 'x' });
  assert.equal(a, penStroke(LINE, { width: 2, seed: 'x' }));
  assert.notEqual(a, penStroke(LINE, { width: 2, seed: 'y' }));
});

test('a closed, filled outline with round ends', () => {
  const d = penStroke(LINE, { width: 2, seed: 1 });
  assert.match(d, /^M/);
  assert.match(d, /Z$/);
  assert.equal((d.match(/A/g) ?? []).length, 2, 'two round ends');
});

test('the width varies: it lands thin, swells and wavers, and tapers to the lift', () => {
  const w = nib(2, 300, seeded('n'));
  const widths = Array.from({ length: 101 }, (_, i) => w((300 * i) / 100));
  const mid = widths.slice(20, 80);
  assert.ok(widths[0] < Math.max(...mid), 'lands thinner than it runs');
  assert.ok(widths[100] < 0.5 * Math.max(...mid), 'tapers as the pen lifts');
  assert.ok(Math.max(...mid) - Math.min(...mid) > 0.1, 'the pressure wavers along the stroke');
  for (const x of widths) assert.ok(x > 0 && x <= 2 * 1.25, `width ${x} out of bounds`);
});

test('it wanders a little off the line, never far, and never as a regular wave', () => {
  const ys = coords(penStroke(LINE, { width: 2, seed: 'w' })).map(([, y]) => y);
  const spread = Math.max(...ys) - Math.min(...ys);
  assert.ok(spread > 1, 'a ruler, not a pen');
  assert.ok(spread < 6, 'wanders too far for a 2 px nib');
});

test('a heavier nib is the same pen pressed harder: thicker, same hand', () => {
  const thin = coords(penStroke(LINE, { width: 1.5, seed: 's' }));
  const thick = coords(penStroke(LINE, { width: 3.5, seed: 's' }));
  assert.equal(thin.length, thick.length);
  const spread = (pts) => Math.max(...pts.map(([, y]) => y)) - Math.min(...pts.map(([, y]) => y));
  assert.ok(spread(thick) > spread(thin));
});

test('a stroke being drawn is a prefix of the finished one, the same shape so far', () => {
  assert.equal(penStroke(LINE, { width: 2, seed: 'p', progress: 0 }), '');
  const half = coords(penStroke(LINE, { width: 2, seed: 'p', progress: 0.5 }));
  const full = coords(penStroke(LINE, { width: 2, seed: 'p' }));
  const halfLeft = half.slice(0, half.findIndex(([x], i) => i > 0 && x < half[i - 1][0]));
  // The upper edge laid down so far is exactly the finished stroke's, point for point.
  for (let i = 0; i < halfLeft.length - 1; i++) assert.deepEqual(halfLeft[i], full[i]);
  const reach = Math.max(...half.map(([x]) => x));
  assert.ok(reach > 140 && reach < 160, `half the stroke reaches ${reach}`);
});

test('the ink easing is cubic-bezier(.6,0,.2,1)', () => {
  assert.equal(easeInk(0), 0);
  assert.equal(easeInk(1), 1);
  // An independent reading of the curve: sample its parameter densely, take the point nearest each x.
  const B = (t, p1, p2) => 3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t;
  const samples = Array.from({ length: 20001 }, (_, i) => i / 20000).map((t) => [B(t, 0.6, 0.2), B(t, 0, 1)]);
  for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const [, y] = samples.reduce((best, s) => (Math.abs(s[0] - x) < Math.abs(best[0] - x) ? s : best));
    assert.ok(Math.abs(easeInk(x) - y) < 1e-3, `easeInk(${x}) = ${easeInk(x)}, the curve says ${y}`);
  }
  assert.ok(easeInk(0.25) < 0.1, 'slow to start');
  assert.ok(easeInk(0.75) > 0.9, 'quick to arrive');
  for (let x = 0; x < 1; x += 0.05) assert.ok(easeInk(x + 0.05) >= easeInk(x));
});

test('resampling keeps the line and its length', () => {
  const pts = resample(LINE, 3);
  assert.ok(Math.abs(length(pts) - 300) < 1e-6);
  assert.deepEqual(pts.at(-1), [300, 0]);
  const curve = quad([0, 0], [10, 0], [10, 10]);
  assert.deepEqual(curve[0], [0, 0]);
  assert.deepEqual(curve.at(-1), [10, 10]);
});

test('one pen: both marks draw with penStroke, and neither keeps its own', () => {
  const ink = readFileSync('src/scripts/footnotes.ts', 'utf8');
  const strike = readFileSync('src/scripts/editor.ts', 'utf8');
  for (const [name, code] of [
    ['footnotes.ts', ink],
    ['editor.ts', strike],
  ]) {
    assert.match(code, /from '\.\.\/lib\/pen'/, `${name} doesn't use the pen`);
    assert.match(code, /penStroke\(/, `${name} doesn't draw with penStroke`);
    assert.match(code, /easeInk\(/, `${name} doesn't use the ink's easing`);
    assert.doesNotMatch(code, /strokeDash|lineWidth|Math\.sin\(/, `${name} still draws a line of its own`);
  }
});
