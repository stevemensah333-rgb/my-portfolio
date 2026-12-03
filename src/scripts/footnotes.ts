/**
 * Footnotes that open in the margin (Phase 4 Stage 2).
 *
 * Progressive enhancement over plain HTML: each marker starts as
 * <a class="fn" href="#fn-n">, pointing at an ordinary numbered note at
 * the foot of the section. This script, for one FootnoteList:
 *
 *   - swaps each marker for a <button aria-expanded aria-controls>;
 *   - opens one note at a time in the margin, turns its claim's
 *     underline red, and moves focus to the note (Escape, or the note's
 *     "Back to the text" link, returns it to the marker);
 *   - draws the ink line from the claim to the note (DESIGN.md motion
 *     primitive 2: about 700 ms, cubic-bezier(.6,0,.2,1)); drawn at once
 *     under reduced motion, and not at all below 900 px, where the note
 *     opens under the text;
 *   - counts the notes the reader has opened ("Footnotes checked"),
 *     across every footnote list on the page, out of every note on it.
 *
 * Geometry, from docs/reference/prototype.html: the line leaves from
 * just under the end of the claim's underline, runs along the line gap
 * to the gutter, turns before the margin rule, and enters the note at
 * its numeral, with rounded corners.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
/** DESIGN.md's single-column breakpoint, 900 px. */
const WIDE = window.matchMedia('(min-width: 56.3125rem)');
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Below the claim's text box, so the line clears its underline. */
const DROP = 4;
/** How far before the margin rule the line turns. */
const TURN_BEFORE_RULE = 22;
/** Gap between the line's end and the numeral. */
const NUMERAL_GAP = 6;
/** Corner radius. */
const RADIUS = 14;

/** Notes opened anywhere on the page; numbers are unique per page. */
const seenOnPage = new Set<number>();

/** Every count on the page shows the same tally, out of every note on the page. */
function updateCounts(): void {
  const total = document.querySelectorAll('[data-footnotes] [data-note]').length;
  for (const out of document.querySelectorAll<HTMLElement>('[data-fn-seen]')) out.textContent = String(seenOnPage.size);
  for (const out of document.querySelectorAll<HTMLElement>('[data-fn-total]')) out.textContent = String(total);
}

export function initFootnotes(list: HTMLElement): void {
  const page = list.closest<HTMLElement>('.page') ?? document.body;
  const margin = list.closest<HTMLElement>('aside') ?? list;
  const intro = list.querySelector<HTMLElement>('[data-fn-intro]');
  const counter = list.querySelector<HTMLElement>('[data-fn-count]');

  const notes = new Map<number, HTMLElement>();
  for (const note of list.querySelectorAll<HTMLElement>('[data-note]')) notes.set(Number(note.dataset.note), note);

  const markers = new Map<number, HTMLButtonElement>();
  for (const link of page.querySelectorAll<HTMLAnchorElement>('a.fn[data-fn]')) {
    const n = Number(link.dataset.fn);
    if (!notes.has(n)) continue;
    markers.set(n, upgrade(link, n));
  }

  const claims = new Map<number, HTMLElement>();
  for (const claim of page.querySelectorAll<HTMLElement>('.claim[data-claim]')) claims.set(Number(claim.dataset.claim), claim);

  const ink = document.createElementNS(SVG_NS, 'svg');
  ink.classList.add('ink');
  ink.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  ink.append(path);
  page.append(ink);

  let active = 0;

  if (counter) counter.hidden = false;
  updateCounts();

  function open(n: number, { focus }: { focus: boolean }): void {
    const note = notes.get(n);
    if (!note) return;
    active = n;
    for (const [m, other] of notes) other.classList.toggle('is-open', m === n);
    for (const [m, marker] of markers) marker.setAttribute('aria-expanded', String(m === n));
    for (const [m, claim] of claims) claim.classList.toggle('is-open', m === n);
    if (intro) intro.hidden = true;

    seenOnPage.add(n);
    updateCounts();

    requestAnimationFrame(() => draw(true));
    if (focus) {
      note.focus({ preventScroll: true });
      note.scrollIntoView({ block: 'nearest', behavior: REDUCED_MOTION.matches ? 'auto' : 'smooth' });
    }
  }

  function back(n: number): void {
    const marker = markers.get(n);
    if (!marker) return;
    marker.focus({ preventScroll: true });
    marker.scrollIntoView({ block: 'nearest', behavior: REDUCED_MOTION.matches ? 'auto' : 'smooth' });
  }

  /** True while the line is being drawn. */
  let drawing = false;
  path.addEventListener('transitionend', () => (drawing = false));
  path.addEventListener('transitioncancel', () => (drawing = false));

  /**
   * Draw the line to the open note. `animate` draws it with the pen;
   * otherwise it's redrawn in place (resize, font load). A redraw while
   * the pen is still moving only reshapes the path: opening a note
   * resizes the page, and that redraw must not cut the stroke short.
   */
  function draw(animate: boolean): void {
    const d = active && WIDE.matches ? inkPath(active) : '';
    path.setAttribute('d', d);
    if (!d) {
      drawing = false;
      return;
    }

    const length = path.getTotalLength();
    path.style.strokeDasharray = String(length);
    if (!animate && drawing) return;

    path.style.transition = 'none';
    const motion = animate && !REDUCED_MOTION.matches;
    path.style.strokeDashoffset = motion ? String(length) : '0';
    drawing = motion;
    if (motion) {
      // Commit the start state, then let the transition draw the line.
      path.getBoundingClientRect();
      path.style.transition = 'stroke-dashoffset var(--dur-ink) var(--ease-ink)';
      path.style.strokeDashoffset = '0';
    }
  }

  function inkPath(n: number): string {
    const claim = claims.get(n);
    const numeral = notes.get(n)?.querySelector('.note__num');
    if (!claim || !numeral) return '';
    const rects = claim.getClientRects();
    const end = rects[rects.length - 1];
    if (!end) return '';

    const origin = ink.getBoundingClientRect();
    const target = numeral.getBoundingClientRect();
    const rule = margin.getBoundingClientRect().left;

    const x1 = end.right - origin.left;
    const y1 = end.bottom + DROP - origin.top;
    const turn = rule - TURN_BEFORE_RULE - origin.left;
    const x2 = target.left - NUMERAL_GAP - origin.left;
    const y2 = target.top + target.height * 0.58 - origin.top;

    const rise = y2 - y1;
    const r = Math.min(RADIUS, Math.abs(rise) / 2, Math.max(0, turn - x1));
    if (r < 1) return `M${x1},${y1} H${turn} V${y2} H${x2}`;
    const dir = Math.sign(rise);
    return [
      `M${x1},${y1}`,
      `H${turn - r}`,
      `Q${turn},${y1} ${turn},${y1 + dir * r}`,
      `V${y2 - dir * r}`,
      `Q${turn},${y2} ${turn + r},${y2}`,
      `H${x2}`,
    ].join(' ');
  }

  for (const [n, marker] of markers) marker.addEventListener('click', () => open(n, { focus: true }));

  for (const [n, note] of notes) {
    note.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      back(n);
    });
  }

  // Links to a note — the back links, and any #fn-n elsewhere on the
  // page — act on the note instead of jumping to it.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#fn"]');
    if (!link) return;
    const match = link.getAttribute('href')?.match(/^#fn(ref)?-(\d+)$/);
    if (!match) return;
    const n = Number(match[2]);
    if (!notes.has(n)) return;
    event.preventDefault();
    if (match[1]) back(n);
    else open(n, { focus: true });
  });

  // A shared link to /#fn-n opens that note.
  const linked = window.location.hash.match(/^#fn-(\d+)$/);
  if (linked && notes.has(Number(linked[1]))) open(Number(linked[1]), { focus: true });

  // Text reflows on resize, font load and zoom: redraw without motion.
  new ResizeObserver(() => draw(false)).observe(page);
  WIDE.addEventListener('change', () => draw(false));
  document.fonts?.ready.then(() => draw(false));
}

/** Swap a footnote link for a button, keeping its attributes (and so its styles). */
function upgrade(link: HTMLAnchorElement, n: number): HTMLButtonElement {
  const button = document.createElement('button');
  for (const { name, value } of Array.from(link.attributes)) {
    if (name !== 'href') button.setAttribute(name, value);
  }
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', `fn-${n}`);
  button.append(...Array.from(link.childNodes));
  link.replaceWith(button);
  return button;
}
