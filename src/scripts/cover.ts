/**
 * The WebGL cover (Phase 4 Stage 5), as a lazy island over the still.
 *
 * The still image and the caption are plain HTML and paint first; the
 * still is the LCP element. After `load`, in idle time, this loads the
 * scene (src/scripts/cover-scene.ts, its own chunk with Three.js), draws
 * one frame and crossfades from the still to the canvas. The still stays
 * in every other case:
 *
 *   - no JavaScript (this never runs) or no WebGL 2
 *   - prefers-reduced-motion (checked again if it changes: the still returns)
 *   - navigator.connection.saveData
 *   - the WebGL context can't be created, including on a software
 *     renderer (failIfMajorPerformanceCaveat)
 *   - the context is lost later (webglcontextlost)
 *
 * Scrolling: with the 3D book, the cover gets a 250svh runway (1.5
 * screens of scroll) with the stage sticky inside it. The runway is
 * added only while the reader is at the very top or the cover is off
 * screen, so nothing on screen moves. "Open the book ↓" still jumps to
 * the Prologue, and the canvas takes no focus.
 *
 * Cost: frames are drawn only while the cover is on screen and something
 * changed (scroll, pointer, size); the loop stops when progress settles.
 * Everything WebGL is disposed on fallback and when the page is unloaded.
 */
import { follow, framing, handoff, overlays, pixelRatio, pose, scrollProgress, type Framing } from '../lib/cover';
import type { CoverScene } from './cover-scene';

declare global {
  interface Window {
    /** Set by scripts/cover-still.mjs: render on a software GPU, at the prototype's framing, without the HTML around it. */
    __coverStill?: boolean;
    /** Test hook: allow a software GPU (headless Chromium has no other), nothing else changes. */
    __coverAllowSoftware?: boolean;
  }
}
/** Defined in astro.config.mjs: true for `npm run build:test`. */
declare const __COVER_HOOKS__: boolean;

/**
 * The two window hooks above exist only in `astro dev` and in test builds
 * (`npm run build:test`). In a production build this is the constant
 * false, and the minifier drops every use of them.
 */
const HOOKS = import.meta.env.DEV || __COVER_HOOKS__;
const stillHook = (): boolean => HOOKS && Boolean(window.__coverStill);
const softwareHook = (): boolean => HOOKS && Boolean(window.__coverAllowSoftware);

/** Wait this long for the fonts before drawing with the fallback (they're redrawn when they arrive). */
const FONT_WAIT_MS = 700;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const phone = window.matchMedia('(pointer: coarse)');

function eligible(): boolean {
  if (stillHook()) return true;
  if (reducedMotion.matches) return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return false;
  return 'WebGL2RenderingContext' in window;
}

/** After first paint: once the page has loaded, in idle time. */
function afterFirstPaint(run: () => void): void {
  const idle = () =>
    'requestIdleCallback' in window ? window.requestIdleCallback(run, { timeout: 2000 }) : setTimeout(run, 200);
  if (document.readyState === 'complete') idle();
  else window.addEventListener('load', idle, { once: true });
}

export function initCover(root: HTMLElement): void {
  if (!eligible()) return;
  afterFirstPaint(() => {
    start(root).catch((error) => console.warn('Cover: staying with the still image.', error));
  });
}

async function start(root: HTMLElement): Promise<void> {
  const stage = root.querySelector<HTMLElement>('.cover__stage');
  const still = root.querySelector<HTMLImageElement>('.cover__art img');
  const caption = root.querySelector<HTMLElement>('.cover__cap');
  const hint = root.querySelector<HTMLElement>('.cover__hint');
  if (!stage || !still) return;
  const stillMode = stillHook();

  const { createScene, TEXTURE_FONTS, FRONT_PX, FRONT_PX_PHONE } = await import('./cover-scene');
  if (!eligible()) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'cover__gl';
  canvas.setAttribute('aria-hidden', 'true');
  stage.insertBefore(canvas, still.closest('.cover__art')!.nextSibling);

  let scene: CoverScene;
  try {
    scene = createScene(canvas, stillMode || softwareHook(), phone.matches && !stillMode ? FRONT_PX_PHONE : FRONT_PX);
  } catch (error) {
    canvas.remove();
    throw error;
  }

  const paper = document.createElement('div');
  paper.className = 'cover__paper';
  paper.setAttribute('aria-hidden', 'true');
  stage.append(paper);

  let alive = true;
  let visible = true;
  let p = 0;
  let target = 0;
  let mx = 0;
  let my = 0;
  let frame: Framing = { zoom: 1, shiftX: 0, shiftY: 0 };
  let raf = 0;
  let last = 0;

  // Fonts: draw once they're in, or with the fallback after FONT_WAIT_MS and again when they land.
  const fonts = Promise.all(TEXTURE_FONTS.map((f) => document.fonts.load(f))).catch(() => []);
  const fontsIn = TEXTURE_FONTS.every((f) => document.fonts.check(f));
  if (!fontsIn) {
    const late = await Promise.race([
      fonts.then(() => false),
      new Promise<boolean>((resolve) => window.setTimeout(resolve, FONT_WAIT_MS, true)),
    ]);
    if (late) {
      scene.redraw();
      fonts.then(() => {
        if (alive) {
          scene.redraw();
          wake();
        }
      });
    } else scene.redraw();
  }

  const measure = () => {
    const s = stage.getBoundingClientRect();
    const i = still.getBoundingClientRect();
    frame = HOOKS && stillMode
      ? framing({ width: s.width, height: s.height }, { left: 0, top: 0, width: 0, height: 0 })
      : framing(
          { width: s.width, height: s.height },
          { left: i.left - s.left, top: i.top - s.top, width: i.width, height: i.height },
        );
    scene.resize(s.width, s.height, pixelRatio(window.devicePixelRatio, phone.matches));
  };

  const readScroll = () => {
    const r = root.getBoundingClientRect();
    target = scrollProgress(r.top, r.height, stage.offsetHeight);
  };

  const draw = (now: number) => {
    raf = 0;
    if (!alive) return;
    const dt = last ? now - last : 1000 / 60;
    last = now;
    p = follow(p, target, dt);
    scene.render(pose(p, frame, mx, my));
    paint();
    if (p !== target && visible) raf = requestAnimationFrame(draw);
    else last = 0;
  };

  /** The HTML over the scene: caption and link follow the camera; the paper follows the scroll (see handoff). */
  function paint() {
    const o = overlays(p);
    if (caption) caption.style.opacity = String(o.caption);
    if (hint) hint.style.opacity = String(o.hint);
    paper.style.opacity = String(handoff(p, target));
  }

  function wake() {
    if (alive && visible && !raf) raf = requestAnimationFrame(draw);
  }

  // The runway changes the page's length, so add or remove it only where the reader won't see anything move.
  // Below the cover, whatever follows it is held where it was. Browsers with
  // scroll anchoring may already have done that; measuring covers both cases.
  const offScreen = () => root.getBoundingClientRect().bottom <= 0;
  const setRunway = (on: boolean) => {
    const below = offScreen();
    const anchor = root.nextElementSibling;
    const before = anchor?.getBoundingClientRect().top ?? 0;
    root.classList.toggle('cover--live', on);
    if (below && anchor) {
      const moved = anchor.getBoundingClientRect().top - before;
      if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: 'instant' });
    } else if (!on && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
    readScroll();
  };
  const tryRunway = () => {
    if (root.classList.contains('cover--live')) return;
    if (window.scrollY === 0 || offScreen()) {
      setRunway(true);
      window.removeEventListener('scroll', tryRunway);
    }
  };

  const onScroll = () => {
    readScroll();
    wake();
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX / window.innerWidth - 0.5;
    my = e.clientY / window.innerHeight - 0.5;
    wake();
  };
  const resize = new ResizeObserver(() => {
    measure();
    readScroll();
    wake();
  });
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    else {
      // Off screen, the loop stops. Finish the move now, so the stage
      // comes back where the scroll left it, not part-way through the dive.
      readScroll();
      p = target;
      paint();
    }
  });

  const teardown = () => {
    if (!alive) return;
    alive = false;
    if (raf) cancelAnimationFrame(raf);
    resize.disconnect();
    seen.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('scroll', tryRunway);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('pagehide', onHide);
    reducedMotion.removeEventListener('change', onMotion);
    scene.dispose();
  };

  /** Back to the still, as if WebGL had never started. */
  const fallBack = () => {
    teardown();
    root.classList.remove('cover--3d');
    if (root.classList.contains('cover--live')) setRunway(false);
    for (const el of [caption, hint]) el?.style.removeProperty('opacity');
    canvas.remove();
    paper.remove();
  };

  function onHide(e: PageTransitionEvent) {
    if (!e.persisted) teardown();
  }
  function onMotion() {
    if (reducedMotion.matches) fallBack();
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fallBack();
  });

  measure();
  readScroll();
  scene.render(pose(p, frame));

  // The first frame is drawn: crossfade the still to the canvas.
  root.classList.add('cover--3d');

  resize.observe(stage);
  seen.observe(stage);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pagehide', onHide);
  reducedMotion.addEventListener('change', onMotion);
  if (!(HOOKS && stillMode)) {
    window.addEventListener('scroll', tryRunway, { passive: true });
    tryRunway();
  }
  wake();
}
