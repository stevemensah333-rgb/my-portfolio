/**
 * The page turn's geometry (Stage 7 item 5, src/lib/turn.ts).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HALFWAY, LIFT, constrain, cornerAt, cssPolygon, easeInOut, fold, progress } from '../src/lib/turn.ts';

const W = 1440;
const H = 900;
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const area = (poly) => Math.abs(poly.reduce((s, [x, y], i) => { const [nx, ny] = poly[(i + 1) % poly.length]; return s + x * ny - nx * y; }, 0)) / 2;

test('at rest the page lies flat: nothing revealed, no flap', () => {
  assert.equal(fold([W, H], W, H), null);
  assert.equal(progress([W, H], W), 0);
});

test('a lifted corner shows a small triangle of the next page, and the flap is its mirror', () => {
  const f = fold([W - LIFT[0], H - LIFT[1]], W, H);
  assert.equal(f.revealed.length, 3, 'a corner triangle');
  for (const [x, y] of f.revealed) assert.ok(x >= W - 40 && y >= H - 40, 'only the corner lifts');
  close(area(f.flap), area(f.revealed), 1e-6);
});

test('every point of the flap is the mirror of a revealed point across the fold', () => {
  const p = [600, 700];
  const f = fold(p, W, H);
  const [nx, ny] = f.fold.normal;
  const m = [(W + p[0]) / 2, (H + p[1]) / 2];
  f.revealed.forEach(([x, y], i) => {
    const [fx, fy] = f.flap[i];
    // Same distance from the fold, opposite sides.
    close((x - m[0]) * nx + (y - m[1]) * ny, -((fx - m[0]) * nx + (fy - m[1]) * ny), 1e-6);
  });
  // The corner itself lands on the pointer.
  assert.ok(f.flap.some(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 1e-6));
});

test('the page cannot tear from its hinge', () => {
  for (const p of [[-3000, H], [-W, -2000], [W * 3, -500], [-500, H * 2]]) {
    const [x, y] = constrain(p, W, H);
    assert.ok(Math.hypot(x, y - H) <= W + 1e-6, `${p} reaches past the page's width from the spine`);
    assert.ok(Math.hypot(x, y) <= Math.hypot(W, H) + 1e-6, `${p} reaches past the diagonal`);
  }
  // Where a page can reach, the corner goes where it's taken.
  assert.deepEqual(constrain([700, 600], W, H), [700, 600]);
});

test('halfway is the corner at the middle of the page', () => {
  close(progress([W / 2, H], W), HALFWAY);
  assert.ok(progress([W / 2 + 1, H], W) < HALFWAY);
  assert.ok(progress([W / 2 - 1, H], W) > HALFWAY);
});

test('a full turn reveals the whole next page', () => {
  const end = cornerAt(1, W, H);
  close(progress(end, W), 1);
  const f = fold(end, W, H);
  close(area(f.revealed), W * H, 1);
  // The turn's path moves steadily across.
  let last = 0;
  for (let t = 0; t <= 1; t += 0.05) {
    const pr = progress(cornerAt(t, W, H), W);
    assert.ok(pr >= last - 1e-9);
    last = pr;
  }
});

test('the turn eases in and out', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  close(easeInOut(0.5), 0.5);
  assert.ok(easeInOut(0.2) < 0.2 && easeInOut(0.8) > 0.8);
});

test('CSS polygon', () => {
  assert.equal(cssPolygon([[0, 0], [10.04, 5], [3, 7.25]]), 'polygon(0px 0px, 10px 5px, 3px 7.3px)');
});
