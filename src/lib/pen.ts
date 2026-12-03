/**
 * The editor's pen (Stage 7 item 4, DESIGN.md motion primitive 2): one
 * hand-drawn stroke for both of its marks, the footnote ink line and the
 * editor's strike-through.
 *
 * Give it the line the pen follows (a polyline) and a seed; it returns
 * the stroke as a filled outline (an SVG path `d`, which a canvas can fill
 * through Path2D too). The stroke is a little irregular, the same way
 * every time for the same seed:
 *   - pressure: it lands a touch thin, swells and wavers along its length,
 *     and tapers as the pen lifts;
 *   - a hand: a slow sideways wander and a little grain, never a sine;
 *   - round ends.
 * Its size is the nib's average width; the irregularity scales with it,
 * so a heavier stroke is the same pen pressed harder.
 *
 * `progress` (0…1) gives the stroke as it is being drawn: the part laid
 * down so far, its ends shaped as for the finished stroke, so nothing
 * changes shape as the pen moves on. Timing is the ink's: easeInk() is
 * cubic-bezier(.6,0,.2,1), exactly.
 *
 * Pure and dependency-free. Tested in tests/pen.test.mjs.
 */

export type Point = readonly [number, number];

export interface PenOptions {
  /** The nib's average width, in px. */
  width: number;
  /** Same seed, same stroke. */
  seed: string | number;
  /** How much of the stroke is down, 0…1. Default 1. */
  progress?: number;
}

/** Distance between samples along the line, in px. */
const STEP = 3;
/** The pen lands over this length and lifts over this one, in nib widths. */
const LAND = 3;
const LIFT = 7;
/** Narrowest the stroke gets (at the lift), as a share of the nib. */
const THINNEST = 0.35;

/** A small deterministic random source (mulberry32), seeded by a string or number. */
export function seeded(seed: string | number): () => number {
  let h = 1779033703;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Points every STEP px along a polyline, ends included. */
export function resample(points: readonly Point[], step = STEP): Point[] {
  if (points.length < 2) return points.slice();
  const out: Point[] = [points[0]!];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const len = Math.hypot(bx - ax, by - ay);
    let d = step - carry;
    while (d <= len) {
      const t = d / len;
      out.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
      d += step;
    }
    carry = len - (d - step);
  }
  const last = points[points.length - 1]!;
  const prev = out[out.length - 1]!;
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) > 0.01) out.push(last);
  return out;
}

/** Length of a polyline. */
export function length(points: readonly Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
  return total;
}

/** A smooth seeded wander in −1…1: a few slow waves with random phases, so never a regular sine. */
function wander(random: () => number): (s: number) => number {
  const waves = [0, 1, 2].map((k) => ({ f: (0.012 + random() * 0.02) * (k + 1), p: random() * Math.PI * 2, a: 1 / (k + 1) }));
  const norm = waves.reduce((sum, w) => sum + w.a, 0);
  return (s) => waves.reduce((sum, w) => sum + w.a * Math.sin(s * w.f + w.p), 0) / norm;
}

/**
 * The nib's width at distance s along a stroke of length total: lands
 * thin, swells, wavers, tapers to the lift. Exported for the tests.
 */
export function nib(width: number, total: number, random: () => number): (s: number) => number {
  const pressure = wander(random);
  const land = Math.min(LAND * width, total / 3);
  const lift = Math.min(LIFT * width, total / 2);
  return (s) => {
    const inn = land > 0 ? Math.min(1, 0.55 + (0.45 * s) / land) : 1;
    const out = lift > 0 ? Math.min(1, THINNEST + ((1 - THINNEST) * (total - s)) / lift) : 1;
    return width * (1 + 0.22 * pressure(s)) * Math.min(inn, out);
  };
}

/**
 * The stroke along `line`, as a filled outline (SVG path data). Empty for
 * no progress or a line shorter than a pixel.
 */
export function penStroke(line: readonly Point[], { width, seed, progress = 1 }: PenOptions): string {
  const pts = resample(line);
  const total = length(pts);
  if (total < 1 || progress <= 0) return '';
  const random = seeded(seed);
  const w = nib(width, total, random);
  const drift = wander(random);
  const sway = 0.35 * width + 0.25; // how far the hand wanders off the line, px
  const upto = Math.min(1, progress) * total;

  const left: Point[] = [];
  const right: Point[] = [];
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) s += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    if (s > upto + 1e-6) break;
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    const off = sway * drift(s) + (random() - 0.5) * 0.12 * width; // the hand, and a little grain
    const half = w(s) / 2;
    const [x, y] = pts[i]!;
    left.push([x + nx * (off + half), y + ny * (off + half)]);
    right.push([x + nx * (off - half), y + ny * (off - half)]);
  }
  if (left.length < 2) return '';

  const f = (n: number) => Math.round(n * 100) / 100;
  const end = left.length - 1;
  const capEnd = Math.hypot(left[end]![0] - right[end]![0], left[end]![1] - right[end]![1]) / 2;
  const capStart = Math.hypot(left[0]![0] - right[0]![0], left[0]![1] - right[0]![1]) / 2;
  return [
    `M${f(left[0]![0])},${f(left[0]![1])}`,
    ...left.slice(1).map(([x, y]) => `L${f(x)},${f(y)}`),
    `A${f(capEnd)},${f(capEnd)} 0 0 1 ${f(right[end]![0])},${f(right[end]![1])}`,
    ...right
      .slice(0, end)
      .reverse()
      .map(([x, y]) => `L${f(x)},${f(y)}`),
    `A${f(capStart)},${f(capStart)} 0 0 1 ${f(left[0]![0])},${f(left[0]![1])}`,
    'Z',
  ].join(' ');
}

/** The ink's easing, cubic-bezier(.6,0,.2,1), solved for x (DESIGN.md "The ink"). */
export function easeInk(x: number): number {
  const [x1, y1, x2, y2] = [0.6, 0, 0.2, 1];
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bx = (t: number) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const by = (t: number) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (bx(mid) < x) lo = mid;
    else hi = mid;
  }
  return by((lo + hi) / 2);
}

/**
 * Quadratic Bézier from a to b with control c, as points every few px: for
 * lines with rounded corners (the footnote's ink line).
 */
export function quad(a: Point, c: Point, b: Point, step = STEP): Point[] {
  const n = Math.max(2, Math.ceil((Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1])) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as Point;
  });
}
