/**
 * The Epilogue's editor in the browser (Phase 4 Stage 4). The rules and
 * the judging are src/lib/editor.ts; the rules themselves arrive as JSON
 * built from the inventory (Editor.astro). This file only shows verdicts:
 *
 *   - the sentence, set large; refused and pending sentences are struck
 *     through, corrected ones through the words their rule matched, with
 *     the red pen (DESIGN.md motion
 *     primitive 2: an irregular stroke drawn over about 600 ms);
 *   - then the stamp lands (primitive 3: about 450 ms with an overshoot);
 *   - then why, and where to check it.
 *
 * Under reduced motion the stroke and the stamp appear at once. The
 * verdict is announced in a live region. The visitor's sentence is only
 * ever set as text, never parsed as HTML.
 */
import { compileRules, isStruck, judge, STAMP_NAMES, type Judgement, type Rule } from '../lib/editor';
import { onSchemeChange, tokenReader } from './colours';
import { easeInk, penStroke, type Point } from '../lib/pen';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
/** The pen's stroke, in ms. */
const STRIKE_MS = 600;
/** The strike's nib: the same pen as the ink line, pressed harder. */
const STRIKE_NIB = 3.5;

export function initEditor(root: HTMLElement): void {
  const form = root.querySelector<HTMLFormElement>('[data-editor-form]');
  const input = root.querySelector<HTMLInputElement>('[data-editor-input]');
  const verdict = root.querySelector<HTMLElement>('[data-editor-verdict]');
  const live = root.querySelector<HTMLElement>('[data-editor-announce]');
  const data = root.querySelector<HTMLScriptElement>('[data-editor-rules]');
  if (!form || !input || !verdict || !live || !data) return;

  const rules = compileRules(JSON.parse(data.textContent ?? '[]') as Rule[]);
  const tokens = tokenReader(root);
  /** Redraws the current strike at its end state (resize, scheme change). */
  let redraw: (() => void) | undefined;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const sentence = input.value.trim();
    if (!sentence) {
      input.focus();
      return;
    }
    show(sentence, judge(sentence, rules));
  });

  for (const chip of root.querySelectorAll<HTMLButtonElement>('[data-editor-try]')) {
    chip.addEventListener('click', () => {
      input.value = chip.dataset.editorTry ?? '';
      form.requestSubmit();
    });
  }

  function show(sentence: string, result: Judgement): void {
    const motion = !REDUCED_MOTION.matches;
    const struck = isStruck(result.verdict);

    const line = el('div', 'editor__line t-line');
    const text = el('span', 'editor__sentence');
    text.textContent = sentence;
    line.append(text);
    let canvas: HTMLCanvasElement | undefined;
    if (struck) {
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      line.append(canvas);
    }

    const stamp = el('p', `editor__stamp stamp stamp--${result.verdict}`);
    stamp.textContent = result.stamp;
    if (motion) {
      stamp.classList.add('is-landing');
      // The stamp lands as the pen lifts.
      stamp.style.animationDelay = struck ? `${STRIKE_MS - 50}ms` : '0ms';
    }

    const parts: HTMLElement[] = [line, stamp];
    const why = el('p', 'editor__why');
    why.append(result.reply);
    if (result.link) {
      const link = el('a', 'editor__go t-ui') as HTMLAnchorElement;
      link.href = result.link.href;
      link.append(`${result.link.text} `);
      const arrow = el('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '→';
      link.append(arrow);
      why.append(' ', link);
    }
    parts.push(why);

    verdict!.replaceChildren(...parts);
    verdict!.dataset.verdict = result.verdict;

    redraw = undefined;
    if (canvas) {
      const draw = strike(line, text, canvas, sentence, result.strike ?? { start: 0, end: sentence.length });
      draw(motion);
      redraw = () => draw(false);
    }

    // Clear first so the same verdict twice is still announced.
    live!.textContent = '';
    requestAnimationFrame(() => {
      live!.textContent = `${STAMP_NAMES[result.verdict]}. ${result.reply}`;
    });
  }

  /**
   * The red pen through each line of the sentence: the editor's pen
   * (src/lib/pen.ts, the same stroke as the footnotes' ink line), pressed
   * harder, seeded from the sentence so the same sentence gets the same
   * hand. The lines are struck one after another. Returns a draw
   * function: with `animate`, drawn over STRIKE_MS on the ink's easing;
   * without, at its end state.
   */
  function strike(line: HTMLElement, text: HTMLElement, canvas: HTMLCanvasElement, sentence: string, span: { start: number; end: number }) {
    let frame = 0;
    return (animate: boolean) => {
      cancelAnimationFrame(frame);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const box = line.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      // One straight line through each row of the struck words; the pen
      // supplies the hand. A Range gives one box per line the span covers.
      const node = text.firstChild;
      const range = document.createRange();
      if (node) {
        range.setStart(node, Math.min(span.start, sentence.length));
        range.setEnd(node, Math.min(span.end, sentence.length));
      }
      const rects = node ? Array.from(range.getClientRects()).filter((rect) => rect.width > 1) : [];
      const rows = rects.map((rect): Point[] => {
        const left = rect.left - box.left - 4;
        const width = rect.width + 8;
        const y = rect.top - box.top + rect.height * 0.55;
        return [
          [left, y],
          [left + width, y],
        ];
      });
      const lengths = rows.map(([[a], [b]]) => (b as number) - (a as number));
      const total = lengths.reduce((sum, l) => sum + l, 0) || 1;

      const paint = (progress: number) => {
        ctx.clearRect(0, 0, box.width, box.height);
        ctx.fillStyle = tokens.colour('--red');
        let budget = progress * total;
        rows.forEach((row, k) => {
          if (budget <= 0) return;
          const share = Math.min(1, budget / lengths[k]!);
          const d = penStroke(row, { width: STRIKE_NIB, seed: `${sentence}#${k}`, progress: share });
          if (d) ctx.fill(new Path2D(d));
          budget -= lengths[k]!;
        });
      };

      if (!animate) {
        paint(1);
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / STRIKE_MS);
        paint(easeInk(t));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
  }

  new ResizeObserver(() => redraw?.()).observe(verdict);
  onSchemeChange(() => redraw?.());
  root.dataset.ready = '';
}

function el(tag: string, className = ''): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}
