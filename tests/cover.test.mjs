/**
 * The cover's scroll-to-progress mapping and its open and dive easing
 * (src/lib/cover.ts), without WebGL.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BEND,
  CAMERA_FAR,
  coverBend,
  ribbonSwing,
  CAMERA_NEAR,
  DIVE_START,
  OPEN_END,
  easeInOut,
  follow,
  framing,
  handoff,
  overlays,
  phases,
  pixelRatio,
  pose,
  scrollProgress,
  seeded,
} from '../src/lib/cover.ts';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test('scroll progress: 0 at the top, 1 at the end of the runway, clamped outside', () => {
  // 900 px stage in a 2250 px section: a 1350 px runway.
  assert.equal(scrollProgress(0, 2250, 900), 0);
  close(scrollProgress(-675, 2250, 900), 0.5);
  assert.equal(scrollProgress(-1350, 2250, 900), 1);
  assert.equal(scrollProgress(-5000, 2250, 900), 1);
  assert.equal(scrollProgress(300, 2250, 900), 0);
});

test('scroll progress is 0 when there is no runway (the still-only cover)', () => {
  assert.equal(scrollProgress(-100, 900, 900), 0);
  assert.equal(scrollProgress(-100, 800, 900), 0);
});

test('easing is in-out: fixed ends, symmetric, monotonic', () => {
  assert.equal(easeInOut(0), 0);
  assert.equal(easeInOut(1), 1);
  close(easeInOut(0.5), 0.5);
  for (let t = 0; t <= 0.5; t += 0.05) close(easeInOut(t) + easeInOut(1 - t), 1, 1e-12);
  assert.ok(easeInOut(0.1) < 0.1 && easeInOut(0.9) > 0.9, 'slow at both ends');
  let last = -1;
  for (let t = 0; t <= 1; t += 0.01) {
    assert.ok(easeInOut(t) >= last);
    last = easeInOut(t);
  }
});

test('the cover opens by 0.62; the dive runs from 0.55 to 1', () => {
  assert.deepEqual(phases(0), { open: 0, dive: 0 });
  assert.equal(phases(OPEN_END).open, 1);
  assert.equal(phases(DIVE_START).dive, 0);
  assert.ok(phases(DIVE_START).open > 0.9, 'the dive starts as the cover finishes');
  assert.deepEqual(phases(1), { open: 1, dive: 1 });
  close(phases(OPEN_END / 2).open, 0.5);
});

test('pose: closed and turned toward the reader at 0, open and inside the page at 1', () => {
  const frame = { zoom: 1, shiftX: 0, shiftY: 0 };
  const shut = pose(0, frame);
  assert.equal(shut.coverY, -0);
  assert.equal(shut.bookRotY, 0.55);
  assert.equal(shut.bookX, 1.2);
  assert.equal(shut.camZ, CAMERA_FAR);

  const inside = pose(1, frame);
  close(inside.coverY, -Math.PI * 0.985);
  assert.equal(inside.bookRotY, 0);
  assert.equal(inside.bookX, 0);
  close(inside.camZ, CAMERA_NEAR, 1e-12);
  close(inside.lookY, 0.9, 1e-12);
});

test('pointer tilt applies when closed and fades out in the dive', () => {
  const frame = { zoom: 1, shiftX: 0, shiftY: 0 };
  close(pose(0, frame, 0.5, 0).bookRotY - pose(0, frame).bookRotY, 0.06);
  close(pose(0, frame, 0, -0.5).bookRotX - pose(0, frame).bookRotX, -0.04);
  close(pose(1, frame, 0.5, 0.5).bookRotY, 0);
});

test('overlays: caption and link fade first; the paper covers the scene at the end', () => {
  assert.deepEqual(overlays(0), { caption: 1, hint: 1, paper: 0 });
  assert.equal(overlays(0.2).caption, 0);
  assert.equal(overlays(0.15).hint, 0);
  assert.equal(overlays(0.86).paper, 0);
  assert.equal(overlays(0.98).paper, 1);
});

test('handoff: the paper follows the scroll, not the eased camera', () => {
  // A fast fling: the scroll is at the end of the runway, the camera still mid-dive.
  assert.equal(handoff(0.6, 1), 1);
  assert.equal(handoff(0.9, 0.98), 1);
  // Scrolling back up, the camera leads: the paper lifts as the camera comes back.
  assert.equal(handoff(1, 0.5), 1);
  assert.equal(handoff(0.5, 0.5), 0);
  // At rest it's the same as overlays.
  for (const p of [0, 0.86, 0.9, 0.95, 0.98, 1]) assert.equal(handoff(p, p), overlays(p).paper);
});

test('framing: the wide layout is the prototype camera; a smaller still zooms out', () => {
  // Wide (1440×900): the still is 85.44% of the stage high, 7.33% down, centred 18.11% of its width right.
  const h = 0.8544 * 900, w = (h * 1433) / 1538;
  const wide = framing({ width: 1440, height: 900 }, { left: 720 - 0.3189 * w, top: 0.0733 * 900, width: w, height: h });
  close(wide.zoom, 1, 1e-9);
  close(wide.shiftX, 0, 1e-9);
  assert.ok(Math.abs(wide.shiftY) < 0.5, String(wide.shiftY));

  // Narrow: a still half as tall is half the zoom, from the same camera position.
  const narrow = framing({ width: 390, height: 844 }, { left: 0, top: 24, width: 300, height: 0.4272 * 844 });
  close(narrow.zoom, 0.5, 1e-9);

  // No still measured: the prototype's framing.
  assert.deepEqual(framing({ width: 390, height: 844 }, { left: 0, top: 0, width: 0, height: 0 }), { zoom: 1, shiftX: 0, shiftY: 0 });
});

test('the framing shift fades out as the book opens; the zoom returns to 1 in the dive', () => {
  const frame = { zoom: 0.75, shiftX: -80, shiftY: -60 };
  assert.equal(pose(0, frame).shiftX, -80);
  assert.equal(pose(0, frame).zoom, 0.75);
  assert.equal(pose(0, frame).camZ, CAMERA_FAR);
  assert.equal(pose(OPEN_END, frame).shiftY, -0);
  close(pose(1, frame).camZ, CAMERA_NEAR, 1e-12);
  assert.equal(pose(1, frame).zoom, 1);
});

test('follow: 9% of the way per 60 fps frame, frame-rate independent, snaps when settled', () => {
  close(follow(0, 1, 1000 / 60), 0.09, 1e-12);
  const twice = follow(follow(0, 1, 1000 / 60), 1, 1000 / 60);
  close(follow(0, 1, 2000 / 60), twice, 1e-12);
  assert.equal(follow(0.9998, 1, 16), 1);
  assert.equal(follow(0.5, 0.5, 16), 0.5);
  // A long pause (a background tab) doesn't overshoot.
  assert.ok(follow(0, 1, 10_000) <= 1);
});

test('pixel ratio: capped at 2 on desktop and 1.5 on phones', () => {
  assert.equal(pixelRatio(3, false), 2);
  assert.equal(pixelRatio(3, true), 1.5);
  assert.equal(pixelRatio(1, true), 1);
  assert.equal(pixelRatio(0, false), 1);
});

test('the grain is seeded, so the still and the live book match', () => {
  const a = seeded(7), b = seeded(7);
  for (let i = 0; i < 5; i++) assert.equal(a(), b());
  const r = seeded(1)();
  assert.ok(r >= 0 && r < 1);
});

test('the cover bends only while it moves, and its fore edge trails', () => {
  assert.equal(coverBend(0), -0);
  close(coverBend(1), 0, 1e-12);
  close(coverBend(0.5), -BEND, 1e-12);
  for (const o of [0.1, 0.3, 0.7, 0.9]) assert.ok(coverBend(o) < 0 && coverBend(o) > -BEND);
  // The lag stays smaller than the opening itself, so the board never folds back into the pages.
  for (let o = 0.01; o < 1; o += 0.01) assert.ok(Math.abs(coverBend(o)) < Math.PI * 0.985 * o + 1e-9);
  const frame = { zoom: 1, shiftX: 0, shiftY: 0 };
  assert.equal(pose(0, frame).bend, -0);
  assert.equal(pose(0, frame).ribbon, 0);
});

test('the ribbon swings out as the cover opens and settles near where it lay', () => {
  assert.equal(ribbonSwing(0), 0);
  close(ribbonSwing(1), 0.1, 1e-12);
  assert.ok(ribbonSwing(0.5) > ribbonSwing(1));
  assert.equal(ribbonSwing(-1), 0);
  close(ribbonSwing(2), 0.1, 1e-12);
});
