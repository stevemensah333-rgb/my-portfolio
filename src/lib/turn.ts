/**
 * The page turn between chapters (Stage 7 item 5, DESIGN.md motion
 * primitive 1, "the turn"): the geometry of a page curled back from its
 * bottom-right corner, without cloth physics.
 *
 * The page is the screen, W × H, hinged at its left edge like a right-hand
 * page. Its bottom-right corner C = (W, H) is lifted to a point P. The fold
 * is the line halfway between C and P, at right angles to CP; everything on
 * C's side of the fold has lifted off and shows the next page underneath
 * (`revealed`); the lifted part, reflected across the fold, lies on top as
 * the back of the page (`flap`).
 *
 * The corner can't go anywhere a page couldn't: it stays within W of the
 * spine's bottom (0, H) and within the page's diagonal of the spine's top
 * (0, 0), so the page never tears from its hinge.
 *
 * Pure and dependency-free. Tested in tests/turn.test.mjs.
 */

export type Point = readonly [number, number];

/** How far the corner lifts when the pointer comes near it (an invitation only). */
export const LIFT: Point = [30, 24];
/** A turn released past this share completes; before it, the page falls back. */
export const HALFWAY = 0.5;
/** The full turn, from rest to gone, in ms (the turn's ease in-out). */
export const TURN_MS = 600;
/** The quick turn on phones, when "Turn the page" is tapped. */
export const QUICK_TURN_MS = 550;

export const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Hold the lifted corner to where a page hinged at its left edge can reach. */
export function constrain(p: Point, w: number, h: number): Point {
  let [x, y] = p;
  // No further from the spine's bottom than the page is wide.
  const bx = x - 0;
  const by = y - h;
  const db = Math.hypot(bx, by);
  if (db > w) {
    x = (bx / db) * w;
    y = h + (by / db) * w;
  }
  // No further from the spine's top than the page's diagonal.
  const diag = Math.hypot(w, h);
  const dt = Math.hypot(x, y);
  if (dt > diag) {
    x = (x / dt) * diag;
    y = (y / dt) * diag;
  }
  return [x, y];
}

/** How far the page has turned: 0 at rest, 1 when the corner has crossed the whole page. */
export const progress = (p: Point, w: number): number => Math.min(1, Math.max(0, (w - p[0]) / w));

/** The corner's position for a turn of `t` (0…1) along the path a hand makes: across, and a little up. */
export function cornerAt(t: number, w: number, h: number, from: Point = [w, h]): Point {
  const to: Point = [-w, h];
  const lift = Math.sin(Math.PI * t) * h * 0.12;
  return constrain([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - lift], w, h);
}

export interface Fold {
  /** The part of the screen that shows the next page. */
  revealed: Point[];
  /** The back of the turned part, lying over the current page. */
  flap: Point[];
  /** The fold line's ends (on or beyond the screen) and its unit normal, pointing toward the corner. */
  fold: { a: Point; b: Point; normal: Point };
}

/** Clip a polygon to the half-plane (X − m)·n ≥ 0 (Sutherland–Hodgman, one edge). */
function clip(poly: Point[], m: Point, n: Point): Point[] {
  const side = (p: Point) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1];
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const sa = side(a);
    const sb = side(b);
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** The fold for the corner lifted to p, on a screen w × h. Null when the page lies flat. */
export function fold(p: Point, w: number, h: number): Fold | null {
  const c: Point = [w, h];
  const dx = c[0] - p[0];
  const dy = c[1] - p[1];
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return null;
  const n: Point = [dx / d, dy / d];
  const m: Point = [(c[0] + p[0]) / 2, (c[1] + p[1]) / 2];
  const page: Point[] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const revealed = clip(page, m, n);
  const flap = revealed.map(([x, y]): Point => {
    const s = (x - m[0]) * n[0] + (y - m[1]) * n[1];
    return [x - 2 * s * n[0], y - 2 * s * n[1]];
  });
  const big = Math.hypot(w, h);
  const along: Point = [-n[1], n[0]];
  return {
    revealed,
    flap,
    fold: { a: [m[0] - along[0] * big, m[1] - along[1] * big], b: [m[0] + along[0] * big, m[1] + along[1] * big], normal: n },
  };
}

/** A polygon as CSS clip-path: polygon(…), in px. */
export const cssPolygon = (poly: readonly Point[]): string =>
  poly.length ? `polygon(${poly.map(([x, y]) => `${Math.round(x * 10) / 10}px ${Math.round(y * 10) / 10}px`).join(', ')})` : 'polygon(0 0, 0 0, 0 0)';

/** A polygon as SVG points. */
export const svgPoints = (poly: readonly Point[]): string => poly.map(([x, y]) => `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`).join(' ');
