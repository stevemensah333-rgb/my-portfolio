/**
 * The clamp rig's state (src/lib/rig.ts), without a canvas:
 * live → waiting → unavailable on the demo's 4 s timeout, and the power
 * shown as "—", never 0, while unavailable.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRig, DEMO_TIMEOUT_S, formatReadout, read, REAL_TIMEOUT_S, SERIES_LENGTH, setClamped, tick, TICK_MS } from '../src/lib/rig.ts';

test('the demo times out at 4 s; the real system at 15 s', () => {
  assert.equal(DEMO_TIMEOUT_S, 4);
  assert.equal(REAL_TIMEOUT_S, 15);
});

test('clamped: live, with a reading every tick', () => {
  const rig = createRig();
  const first = tick(rig, 0, 0.5);
  assert.equal(first.status, 'live');
  assert.ok(first.w > 1000 && first.w < 1400, String(first.w));
  assert.match(formatReadout(first).power, /^\d,\d{3} W$/);
  assert.equal(formatReadout(first).status, 'live');
});

test('unclamped: waiting with the stale last value, then unavailable after 4 s', () => {
  const rig = createRig();
  const last = tick(rig, 1000, 0).w;
  setClamped(rig, false);

  const waiting = tick(rig, 1000 + 1500, 0);
  assert.equal(waiting.status, 'waiting');
  assert.equal(waiting.w, last, 'keeps the last value');
  assert.equal(formatReadout(waiting).power.endsWith('W (stale)'), true);
  assert.equal(formatReadout(waiting).status, 'waiting · last reading 1.5 s ago');

  assert.equal(read(rig, 1000 + 3999).status, 'waiting');

  const gone = tick(rig, 1000 + 4000, 0);
  assert.equal(gone.status, 'unavailable');
  assert.equal(gone.w, null);
  assert.equal(formatReadout(gone).power, '—');
  assert.equal(formatReadout(gone).status, 'UNAVAILABLE · no reading for 4 s');
  assert.equal(formatReadout(read(rig, 1000 + 12_700)).status, 'UNAVAILABLE · no reading for 12 s');
});

test('never shows 0 W for a reading it didn’t take', () => {
  const rig = createRig();
  tick(rig, 0, 0);
  setClamped(rig, false);
  for (let t = 0; t <= 20_000; t += TICK_MS) {
    const { power } = formatReadout(tick(rig, t, 0));
    assert.doesNotMatch(power, /^0\b/);
  }
  // Before any reading at all, it's unavailable, not zero.
  const fresh = createRig();
  setClamped(fresh, false);
  assert.equal(formatReadout(read(fresh, 0)).power, '—');
});

test('back on the wire: live again at once', () => {
  const rig = createRig();
  tick(rig, 0, 0);
  setClamped(rig, false);
  tick(rig, 6000, 0);
  setClamped(rig, true);
  assert.equal(tick(rig, 6400, 0).status, 'live');
});

test('the chart leaves a gap while unclamped, marked unknown once unavailable', () => {
  const rig = createRig();
  tick(rig, 0, 0);
  setClamped(rig, false);
  for (let t = TICK_MS; t <= 6000; t += TICK_MS) tick(rig, t, 0);
  const gaps = rig.series.slice(1);
  assert.ok(gaps.every((sample) => sample.w === null));
  const firstUnknown = gaps.findIndex((sample) => sample.unknown);
  assert.equal(firstUnknown, 4000 / TICK_MS - 1, 'unknown from the 4 s mark');
  assert.ok(gaps.slice(firstUnknown).every((sample) => sample.unknown));
  assert.ok(gaps.slice(0, firstUnknown).every((sample) => !sample.unknown));

  for (let t = 6400; t < 60_000; t += TICK_MS) tick(rig, t, 0);
  assert.equal(rig.series.length, SERIES_LENGTH);
});
