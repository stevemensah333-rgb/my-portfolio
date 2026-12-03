/**
 * The cover's motion, without WebGL (Phase 4 Stage 5). Every number here
 * is the prototype's (docs/reference/prototype.html, `frame()`), so the
 * scene in src/scripts/cover-scene.ts only applies what this returns.
 *
 *   scroll → progress p (0 closed … 1 the page has become the Prologue)
 *   p → open (the cover swings to the endpaper) and dive (the camera
 *   moves into the first page), each eased in-out (DESIGN.md "The turn")
 *
 * Tested in tests/cover.test.mjs.
 */

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Cubic ease in-out, as the prototype. */
export const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Scroll progress through the cover: 0 while its top is at the top of the
 * viewport, 1 when the sticky stage reaches the section's end.
 *
 * @param top the section's getBoundingClientRect().top
 * @param sectionHeight the section's height (the scroll runway)
 * @param stageHeight the sticky stage's height
 */
export function scrollProgress(top: number, sectionHeight: number, stageHeight: number): number {
  const runway = sectionHeight - stageHeight;
  if (runway <= 0) return 0;
  return clamp01(-top / runway);
}

/** The cover is fully open at this progress. */
export const OPEN_END = 0.62;
/** The camera starts moving into the page here; it overlaps the open. */
export const DIVE_START = 0.55;

export function phases(p: number): { open: number; dive: number } {
  return {
    open: easeInOut(clamp01(p / OPEN_END)),
    dive: easeInOut(clamp01((p - DIVE_START) / (1 - DIVE_START))),
  };
}

/** The caption, the "Open the book" link and the paper that hands off to the HTML page. */
export function overlays(p: number): { caption: number; hint: number; paper: number } {
  return {
    caption: 1 - clamp01(p / 0.2),
    hint: 1 - clamp01(p / 0.15),
    paper: clamp01((p - 0.86) / 0.12),
  };
}

/**
 * The paper's opacity, from the eased camera progress `p` and the scroll's
 * own progress `target`. The camera eases behind the scroll; the paper
 * must not. If it followed `p` alone, a fast fling would carry the stage
 * off screen with the paper half faded, and the half-finished dive (a
 * blurred strip of page text) would show when the reader scrolled back.
 * Following whichever is further along, the paper is opaque by the time
 * the scroll reaches the end of the runway, however fast the reader went.
 */
export function handoff(p: number, target: number): number {
  return overlays(Math.max(p, target)).paper;
}

/** Book size in scene units: width, height, thickness, board. */
export const BOOK = { W: 2.6, H: 3.7, T: 0.34, C: 0.035 } as const;
/** Camera distance when closed and when inside the page. */
export const CAMERA_FAR = 9;
export const CAMERA_NEAR = 3.1;
export const FOV = 30;

/**
 * Where the still image of the closed book sits relative to the WebGL
 * book (scripts/cover-still.mjs prints these): the trimmed still is
 * 85.44% of the stage's height, its centre 0.06% of the stage below the
 * stage's centre and 18.11% of its own width right of it.
 */
const STILL = { height: 0.8544, dropY: 0.0006, rightX: 0.1811 } as const;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Framing {
  /** Camera zoom when closed: scales the picture without changing its perspective. */
  zoom: number;
  /** Screen shift, in CSS px, that puts the closed book on the still. */
  shiftX: number;
  shiftY: number;
}

/**
 * The closed book lands exactly on the still image, wherever the layout
 * puts it (wide: the prototype's place; narrow: stacked above the name).
 * The camera stays where the still was rendered from, so the perspective
 * is the same; zoom scales the picture to the still's height and a screen
 * shift moves it onto the still.
 *
 * @param stage the stage's size
 * @param still the still image's box, relative to the stage
 */
export function framing(stage: { width: number; height: number }, still: Box): Framing {
  if (!(still.height > 0) || !(stage.height > 0)) return { zoom: 1, shiftX: 0, shiftY: 0 };
  return {
    zoom: still.height / (STILL.height * stage.height),
    shiftX: still.left + still.width * (0.5 - STILL.rightX) - stage.width / 2,
    shiftY: still.top + still.height * (0.5 - STILL.dropY / STILL.height) - stage.height / 2,
  };
}

export interface Pose {
  /** The cover board's rotation about the spine. */
  coverY: number;
  bookX: number;
  bookRotX: number;
  bookRotY: number;
  camY: number;
  camZ: number;
  zoom: number;
  lookY: number;
  /** Screen shift still applied (fades out as the book opens). */
  shiftX: number;
  shiftY: number;
  /** How far the cover's fore edge lags behind its spine edge, in radians (the board bends). */
  bend: number;
  /** The ribbon's swing on the surface, in radians. */
  ribbon: number;
}

/** The most the cover bends while it swings, in radians (Stage 7 item 1). */
export const BEND = 0.2;

/**
 * The bend of the cover board: none when shut or fully open, most halfway.
 * Negative: the fore edge trails the spine edge, as a cloth board does.
 */
export const coverBend = (open: number): number => -BEND * Math.sin(Math.PI * clamp01(open));

/**
 * The ribbon's swing: freed as the board lifts off it, it swings out and
 * settles a little away from where it lay.
 */
export const ribbonSwing = (open: number): number => {
  const o = clamp01(open);
  return 0.3 * Math.sin(Math.PI * o) + 0.1 * o;
};

/**
 * The scene at progress p, with the pointer at (mx, my), each −0.5…0.5
 * from the centre of the window. The pointer tilt fades out in the dive.
 */
export function pose(p: number, frame: Framing, mx = 0, my = 0): Pose {
  const { open, dive } = phases(p);
  const settle = 1 - open;
  return {
    coverY: -Math.PI * 0.985 * open,
    bookX: lerp(1.2, 0, open),
    bookRotY: lerp(0.55, 0, open) + mx * 0.12 * (1 - dive),
    bookRotX: lerp(-0.1, 0, open) + my * 0.08 * (1 - dive),
    camY: lerp(0.4, 0.9, dive),
    camZ: lerp(CAMERA_FAR, CAMERA_NEAR, dive),
    zoom: lerp(frame.zoom, 1, dive),
    lookY: lerp(0, 0.9, dive),
    shiftX: frame.shiftX * settle,
    shiftY: frame.shiftY * settle,
    bend: coverBend(open),
    ribbon: ribbonSwing(open),
  };
}

/** Per-frame share of the way to the scroll target, at 60 fps (the prototype's 0.09). */
const SMOOTHING = 0.09;
/**
 * Closer than this, progress snaps to the target and the loop stops.
 * Exported only because dropping the export changes the minified cover
 * bundle (the constant stops being inlined).
 * @public
 */
export const SETTLED = 0.0005;

/**
 * One step of progress towards the scroll target. Frame-rate independent:
 * at 30 fps each step covers what two 60 fps steps would.
 *
 * @param dt milliseconds since the last frame
 */
export function follow(p: number, target: number, dt: number): number {
  const step = 1 - (1 - SMOOTHING) ** (Math.min(Math.max(dt, 0), 100) / (1000 / 60));
  const next = p + (target - p) * step;
  return Math.abs(target - next) < SETTLED ? target : next;
}

/** Device-pixel-ratio cap: 2 on desktop, 1.5 on phones. */
export const pixelRatio = (dpr: number, phone: boolean): number => Math.min(dpr || 1, phone ? 1.5 : 2);

/** A small seeded random generator, so the cover's grain is the same in the still and the live book. */
export function seeded(seed = 1): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
