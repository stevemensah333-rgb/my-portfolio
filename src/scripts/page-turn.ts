/**
 * The page turn between chapters (Stage 7 item 5). See PageTurn.astro for
 * what the reader can do; the geometry is src/lib/turn.ts.
 *
 * How the next page is "underneath": when the reader nears the chapter's
 * end, the next chapter is loaded into a hidden frame behind this page
 * (named "page-turn-underlay", so it sends no analytics; see BookLayout).
 * While the page turns, the frame is shown only through the region the
 * page has lifted from, and the back of the page is drawn over the fold.
 * This page stays live HTML the whole time; nothing is rasterised.
 *
 * When a turn completes, the frame covers the screen, showing the next
 * chapter's opening, and the browser navigates there. The new page paints
 * the same picture over it (the browser keeps the old frame until the new
 * one paints), so the swap isn't seen. Coming back (Back) puts the page
 * down again.
 *
 * Off: under reduced motion, before the next page has loaded, and below
 * 900 px except for the quick turn on tap. Keyboard and mouse clicks on
 * "Turn the page" always just follow the link.
 */
import { HALFWAY, LIFT, QUICK_TURN_MS, TURN_MS, constrain, cornerAt, cssPolygon, easeInOut, fold, progress, svgPoints, type Point } from '../lib/turn';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const FINE_POINTER = window.matchMedia('(any-pointer: fine)');
/** Load the next page when the chapter's end is this close. */
const NEAR = '1600px 0px';

export function initPageTurn(link: HTMLAnchorElement, root: HTMLElement): void {
  if (window.name === 'page-turn-underlay') return; // never inside the page being shown underneath
  const href = link.href;
  const grip = root.querySelector<HTMLElement>('[data-turn-grip]')!;
  const flap = root.querySelector<SVGPolygonElement>('[data-turn-flap]')!;
  const shadow = root.querySelector<SVGPolygonElement>('[data-turn-shadow]')!;
  const back = root.querySelector<SVGLinearGradientElement>('[data-turn-back]')!;
  const shade = root.querySelector<SVGLinearGradientElement>('[data-turn-shade]')!;

  let frame: HTMLIFrameElement | null = null;
  let ready = false;
  let atEnd = false;
  let corner: Point | null = null; // null: the page lies flat
  let raf = 0;
  let turning = false;

  const size = () => ({ w: document.documentElement.clientWidth, h: window.innerHeight });
  const rest = (): Point => {
    const { w, h } = size();
    return [w, h];
  };

  function prepare(): void {
    if (frame || REDUCED_MOTION.matches) return;
    frame = document.createElement('iframe');
    frame.name = 'page-turn-underlay';
    frame.className = 'turn__underlay';
    frame.src = href;
    frame.title = 'The next chapter';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.inert = true;
    frame.addEventListener('load', () => {
      ready = true;
      update();
    });
    document.body.append(frame);
  }

  /** Show the grip only where a turn can happen. */
  function update(): void {
    const can = ready && atEnd && !REDUCED_MOTION.matches && FINE_POINTER.matches && window.innerWidth > 900;
    root.hidden = !(can || turning);
    grip.hidden = !can;
  }

  /** Draw the page with its corner at p (or flat). */
  function render(p: Point | null): void {
    corner = p;
    const { w, h } = size();
    const f = p ? fold(p, w, h) : null;
    if (!frame) return;
    if (!f) {
      frame.style.clipPath = '';
      flap.setAttribute('points', '');
      shadow.setAttribute('points', '');
      return;
    }
    frame.style.clipPath = cssPolygon(f.revealed);
    flap.setAttribute('points', svgPoints(f.flap));
    // The back of the page: light at the fold, a little darker toward its edge.
    const [nx, ny] = f.fold.normal;
    const m: Point = [(f.fold.a[0] + f.fold.b[0]) / 2, (f.fold.a[1] + f.fold.b[1]) / 2];
    const reach = Math.max(1, ...f.flap.map(([x, y]) => -((x - m[0]) * nx + (y - m[1]) * ny)));
    back.setAttribute('x1', String(m[0]));
    back.setAttribute('y1', String(m[1]));
    back.setAttribute('x2', String(m[0] - nx * reach));
    back.setAttribute('y2', String(m[1] - ny * reach));
    // The lifted page's shadow on the next page, just past the fold.
    const depth = Math.min(48, reach * 0.35 + 6);
    const [a, b] = [f.fold.a, f.fold.b];
    shadow.setAttribute(
      'points',
      svgPoints([a, b, [b[0] + nx * depth, b[1] + ny * depth], [a[0] + nx * depth, a[1] + ny * depth]]),
    );
    shade.setAttribute('x1', String(m[0]));
    shade.setAttribute('y1', String(m[1]));
    shade.setAttribute('x2', String(m[0] + nx * depth));
    shade.setAttribute('y2', String(m[1] + ny * depth));
  }

  /** Move the corner from where it is to `to` over `ms`, with the turn's ease in-out. */
  function glide(to: Point | null, ms: number, path?: (t: number) => Point): Promise<void> {
    cancelAnimationFrame(raf);
    const from = corner ?? rest();
    const target = to ?? rest();
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number) => {
        const t = ms > 0 ? Math.min(1, (now - start) / ms) : 1;
        const e = easeInOut(t);
        const p: Point = path ? path(e) : [from[0] + (target[0] - from[0]) * e, from[1] + (target[1] - from[1]) * e];
        render(t >= 1 && !to ? null : p);
        if (t < 1) raf = requestAnimationFrame(step);
        else resolve();
      };
      raf = requestAnimationFrame(step);
    });
  }

  /** Finish the turn from wherever the corner is, then go to the next page. */
  async function complete(ms: number): Promise<void> {
    turning = true;
    root.classList.add('turn--turning');
    const { w, h } = size();
    const from = corner ?? rest();
    const start = progress(from, w);
    await glide(cornerAt(1, w, h), ms * (1 - start), (e) => cornerAt(start + (1 - start) * e, w, h, from));
    // The next page now fills the screen. Let it paint all of itself (parts
    // never uncovered during the turn may not be painted yet, and once
    // navigation starts this frame stops updating), then go there for real.
    if (frame) frame.style.clipPath = 'none';
    flap.setAttribute('points', '');
    shadow.setAttribute('points', '');
    // (Lazy images that haven't loaded, such as the contents overlay's thumbnails, are skipped:
    // they'd never decode. The wait is capped, so a turn can't stall.)
    const images = [...(frame?.contentDocument?.images ?? [])].filter((img) => img.loading !== 'lazy' || img.complete);
    await Promise.race([
      Promise.all(images.map((img) => img.decode().catch(() => undefined))),
      new Promise((r) => setTimeout(r, 300)),
    ]);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.location.assign(href);
  }

  async function fallBack(): Promise<void> {
    const { w } = size();
    await glide(null, TURN_MS * progress(corner ?? rest(), w));
    turning = false;
    root.classList.remove('turn--turning');
    update();
  }

  // ---- Near the end: load the next page, offer the corner ---------------
  new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting) prepare();
  }, { rootMargin: NEAR }).observe(link);
  new IntersectionObserver(([entry]) => {
    atEnd = Boolean(entry?.isIntersecting);
    if (!atEnd && !turning && corner) void glide(null, 200);
    update();
  }).observe(link);

  // ---- Mouse and pen: lift on approach, turn by dragging ----------------
  let grab: { x: number; y: number; from: Point } | null = null;

  grip.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch' || grab || turning) return;
    const [w, h] = rest();
    void glide([w - LIFT[0], h - LIFT[1]], 200);
  });
  grip.addEventListener('pointerleave', () => {
    if (!grab && !turning) void glide(null, 200);
  });
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch' || turning || !ready) return;
    e.preventDefault();
    cancelAnimationFrame(raf);
    grip.setPointerCapture(e.pointerId);
    grab = { x: e.clientX, y: e.clientY, from: corner ?? rest() };
    root.classList.add('turn--dragging');
  });
  grip.addEventListener('pointermove', (e) => {
    if (!grab) return;
    const { w, h } = size();
    render(constrain([grab.from[0] + e.clientX - grab.x, grab.from[1] + e.clientY - grab.y], w, h));
  });
  const release = () => {
    if (!grab) return;
    grab = null;
    root.classList.remove('turn--dragging');
    const { w } = size();
    if (corner && progress(corner, w) >= HALFWAY) void complete(TURN_MS);
    else void fallBack();
  };
  grip.addEventListener('pointerup', release);
  grip.addEventListener('pointercancel', release);

  // ---- Touch: tapping "Turn the page" turns it quickly ------------------
  let touched = false;
  link.addEventListener('pointerdown', (e) => {
    touched = e.pointerType === 'touch';
  });
  link.addEventListener('click', (e) => {
    const tap = touched;
    touched = false;
    if (!tap || !ready || turning || REDUCED_MOTION.matches || e.defaultPrevented) return; // keyboard, mouse: just the link
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    root.hidden = false;
    grip.hidden = true;
    void complete(QUICK_TURN_MS);
  });

  // ---- Coming back to this page: the page lies flat again ---------------
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    cancelAnimationFrame(raf);
    turning = false;
    grab = null;
    root.classList.remove('turn--turning', 'turn--dragging');
    render(null);
    update();
  });
  window.addEventListener('resize', () => {
    if (!grab && !turning && corner) render(null);
  });
  REDUCED_MOTION.addEventListener('change', update);
}
