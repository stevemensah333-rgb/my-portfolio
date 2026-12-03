/**
 * The clamp rig on canvas (Phase 4 Stage 4), from docs/reference/
 * prototype.html. The state lives in src/lib/rig.ts; this file draws it
 * and takes input.
 *
 *   - Drag the clamp off the wire: readings stop. Put it back: they
 *     resume. On a phone, a touch that starts on the clamp drags it and
 *     doesn't scroll the page; a touch anywhere else scrolls as usual.
 *   - The canvas is a focusable switch: Space or Enter toggles the clamp.
 *     The visible Unclamp / Clamp button does the same without dragging.
 *   - Status changes (not every reading) are announced in a live region.
 *   - Animation runs only while the rig is on screen; a footnote that is
 *     closed is display: none, so an IntersectionObserver covers both
 *     "on screen" and "its note is open".
 *   - Under reduced motion the current pulses stand still; the readings
 *     and states still change.
 *   - Colours come from the design tokens through a probe element
 *     (src/scripts/colours.ts) and are re-read when the scheme changes.
 */
import { announce, createRig, formatReadout, read, SERIES_LENGTH, SERIES_MAX_W, setClamped, tick, TICK_MS, type RigStatus } from '../lib/rig';
import { onSchemeChange, tokenReader } from './colours';

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

/** The wire's height, as a share of the rig's. */
const WIRE_AT = 0.42;
/** Where the clamp sits on the wire, across the rig. */
const CLAMP_AT = 0.58;
/** Where the keyboard and the button put the clamp when it's off. */
const OFF_AT = 0.78;
/** Grab radius around the clamp: a 68 px target. */
const GRAB = 34;
/** How close to the wire the clamp must be dropped to close on it. */
const SNAP = 16;
const PULSES = 14;

interface Palette {
  wire: string;
  pulse: string;
  board: string;
  clampOn: string;
  clampOff: string;
  cable: string;
  latch: string;
  hint: string;
  line: string;
  red: string;
  muted: string;
  mono: string;
}

export function initRig(root: HTMLElement): void {
  const stage = root.querySelector<HTMLElement>('[data-rig-stage]');
  const canvas = root.querySelector<HTMLCanvasElement>('[data-rig-canvas]');
  const spark = root.querySelector<HTMLCanvasElement>('[data-rig-spark]');
  const button = root.querySelector<HTMLButtonElement>('[data-rig-toggle]');
  const power = root.querySelector<HTMLElement>('[data-rig-power]');
  const status = root.querySelector<HTMLElement>('[data-rig-status]');
  const live = root.querySelector<HTMLElement>('[data-rig-announce]');
  const rc = canvas?.getContext('2d');
  const sc = spark?.getContext('2d');
  if (!stage || !canvas || !spark || !button || !power || !status || !live || !rc || !sc) return;

  const tokens = tokenReader(root);
  let palette = readPalette();

  const rig = createRig();
  let lastTick = performance.now();
  let shown = tick(rig, lastTick, Math.random());
  let announced: RigStatus = shown.status;

  let W = 0;
  let H = 0;
  let SW = 0;
  let SH = 0;
  const clamp = { x: 0, y: 0 };
  let dragging = false;
  let running = false;
  let dirty = true;

  function readPalette(): Palette {
    return {
      wire: tokens.colour('--endpaper-line'),
      pulse: tokens.colour('--readout-wait'),
      board: tokens.colour('--readout-live'),
      clampOn: tokens.colour('--endpaper-ink'),
      clampOff: tokens.colour('--endpaper-soft'),
      cable: tokens.colour('--endpaper-soft'),
      latch: tokens.colour('--endpaper-red'),
      hint: tokens.colour('--c-muted-d'),
      line: tokens.colour('--ink'),
      red: tokens.colour('--red'),
      muted: tokens.colour('--muted'),
      mono: tokens.font('--font-mono'),
    };
  }

  /** Size a canvas to its box at the device's pixel ratio (capped at 2). */
  function fit(c: HTMLCanvasElement, ctx: CanvasRenderingContext2D): DOMRect {
    const box = c.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(box.width * ratio);
    c.height = Math.round(box.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return box;
  }

  function resize(): void {
    const a = fit(canvas!, rc!);
    W = a.width;
    H = a.height;
    const b = fit(spark!, sc!);
    SW = b.width;
    SH = b.height;
    if (rig.clamped && !dragging) place(true);
    else {
      clamp.x = Math.min(Math.max(clamp.x, 24), W - 24);
      clamp.y = Math.min(Math.max(clamp.y, 24), H - 24);
    }
    drawRig(performance.now());
    drawSpark();
  }

  const wireY = () => H * WIRE_AT;

  function place(on: boolean): void {
    clamp.x = W * CLAMP_AT;
    clamp.y = on ? wireY() : H * OFF_AT;
  }

  function onWire(): boolean {
    return Math.abs(clamp.y - wireY()) < SNAP && clamp.x > 40 && clamp.x < W - 40;
  }

  /** Put the clamp on or off the wire, and say so. */
  function setClamp(on: boolean): void {
    if (rig.clamped === on) return;
    setClamped(rig, on);
    canvas!.setAttribute('aria-checked', String(on));
    button!.textContent = on ? 'Unclamp' : 'Clamp';
    dirty = true;
    update(performance.now());
  }

  function toggle(): void {
    setClamp(!rig.clamped);
    if (!dragging) place(rig.clamped);
    drawRig(performance.now());
  }

  /** Refresh the readout from the state; announce a change of status. */
  function update(now: number): void {
    shown = read(rig, now);
    const text = formatReadout(shown);
    power!.textContent = text.power;
    status!.textContent = text.status;
    status!.dataset.status = shown.status;
    if (shown.status !== announced) {
      announced = shown.status;
      live!.textContent = announce(shown);
    }
  }

  // ---- Input ------------------------------------------------------
  const point = (event: PointerEvent | Touch) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const onClamp = (p: { x: number; y: number }) => Math.hypot(p.x - clamp.x, p.y - clamp.y) < GRAB;

  canvas.addEventListener('pointerdown', (event) => {
    if (!onClamp(point(event))) return;
    dragging = true;
    canvas.setPointerCapture(event.pointerId);
    canvas.dataset.dragging = '';
    dirty = true;
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = point(event);
    canvas.dataset.over = onClamp(p) || dragging ? 'clamp' : '';
    if (!dragging) return;
    clamp.x = Math.min(Math.max(p.x, 24), W - 24);
    clamp.y = Math.min(Math.max(p.y, 24), H - 24);
    setClamp(onWire());
    dirty = true;
    if (!running) drawRig(performance.now());
  });

  const release = () => {
    if (!dragging) return;
    dragging = false;
    delete canvas.dataset.dragging;
    if (rig.clamped) clamp.y = wireY();
    dirty = true;
    drawRig(performance.now());
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // A touch that starts on the clamp drags it instead of scrolling the
  // page. Pointer events fire before touch events, so `dragging` is
  // already set here. Anywhere else on the rig, the page scrolls.
  canvas.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0];
      if (touch && onClamp(point(touch))) event.preventDefault();
    },
    { passive: false },
  );
  canvas.addEventListener(
    'touchmove',
    (event) => {
      if (dragging) event.preventDefault();
    },
    { passive: false },
  );

  canvas.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    toggle();
  });
  button.addEventListener('click', toggle);

  // ---- Drawing ----------------------------------------------------
  function drawRig(t: number): void {
    const x = rc!;
    const p = palette;
    const wy = wireY();
    x.clearRect(0, 0, W, H);

    // The hint, shortened when the rig is too narrow for it beside the button.
    x.fillStyle = p.hint;
    x.font = `500 11px ${p.mono}`;
    const room = W - button!.offsetWidth - 36;
    const hints = dragging ? ['release on the wire to clamp', 'release on the wire'] : ['drag the clamp  ·  space toggles', 'drag the clamp'];
    x.fillText(hints.find((hint) => x.measureText(hint).width <= room) ?? hints[1]!, 14, 20);

    // The wire, with current flowing while the clamp reads it.
    x.strokeStyle = p.wire;
    x.lineWidth = 6;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(0, wy);
    x.lineTo(W, wy);
    x.stroke();

    const still = REDUCED_MOTION.matches;
    x.fillStyle = p.pulse;
    for (let i = 0; i < PULSES; i++) {
      const px = still ? ((i + 0.5) * W) / PULSES : (t * 0.09 + (i * W) / PULSES) % W;
      x.globalAlpha = still ? 0.8 : 0.55 + 0.45 * Math.sin(t * 0.004 + i);
      x.beginPath();
      x.arc(px, wy, 2.4, 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;

    // The ESP32.
    const bx = 18;
    const by = H - 58;
    x.fillStyle = p.board;
    x.globalAlpha = 0.18;
    x.fillRect(bx, by, 96, 40);
    x.globalAlpha = 1;
    x.strokeStyle = p.board;
    x.lineWidth = 1;
    x.strokeRect(bx + 0.5, by + 0.5, 96, 40);
    x.fillStyle = p.board;
    x.fillText('ESP32', bx + 10, by + 17);
    x.fillText(rig.clamped ? '● reading' : '○ no input', bx + 10, by + 32);

    // The cable from the board to the clamp.
    x.strokeStyle = p.cable;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(bx + 96, by + 20);
    x.bezierCurveTo(clamp.x - 40, by + 20, clamp.x, clamp.y + 60, clamp.x, clamp.y + 20);
    x.stroke();

    // The clamp: a ring (the arc runs past a full turn) and its latch.
    x.lineWidth = 9;
    x.strokeStyle = rig.clamped ? p.clampOn : p.clampOff;
    x.beginPath();
    x.arc(clamp.x, clamp.y, 18, 0.35 * Math.PI, 2.65 * Math.PI);
    x.stroke();
    x.fillStyle = p.latch;
    x.fillRect(clamp.x - 6, clamp.y + 14, 12, 10);
    dirty = false;
  }

  function drawSpark(): void {
    const x = sc!;
    const p = palette;
    x.clearRect(0, 0, SW, SH);
    const pad = 10;
    const top = 14;
    const bottom = SH - 22;
    const X = (i: number) => pad + ((SW - 2 * pad) * i) / (SERIES_LENGTH - 1);
    const Y = (w: number) => bottom - ((bottom - top) * w) / SERIES_MAX_W;

    // The zero line a careless dashboard would fall to.
    x.setLineDash([3, 4]);
    x.strokeStyle = p.muted;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(pad, bottom);
    x.lineTo(SW - pad, bottom);
    x.stroke();
    x.setLineDash([]);
    // The label, set smaller (down to 9 px) if the chart is too narrow for it.
    const zeroLabel = '0 W — what a careless dashboard would draw';
    x.fillStyle = p.muted;
    let size = 11;
    x.font = `400 ${size}px ${p.mono}`;
    while (size > 9 && x.measureText(zeroLabel).width > SW - 2 * pad) x.font = `400 ${--size}px ${p.mono}`;
    x.fillText(zeroLabel, pad, SH - 6);
    x.font = `400 11px ${p.mono}`;

    const series = rig.series;
    const offset = SERIES_LENGTH - series.length;

    // Readings, with a gap where none were taken.
    x.strokeStyle = p.line;
    x.lineWidth = 2;
    x.beginPath();
    let down = false;
    series.forEach((sample, i) => {
      if (sample.w === null) {
        down = false;
        return;
      }
      const px = X(i + offset);
      const py = Y(sample.w);
      if (down) x.lineTo(px, py);
      else x.moveTo(px, py);
      down = true;
    });
    x.stroke();

    // Unavailable stretches, shaded and marked "unknown".
    let start = -1;
    series.forEach((sample, i) => {
      if (sample.unknown && start < 0) start = i;
      const ends = !sample.unknown || i === series.length - 1;
      if (ends && start >= 0) {
        const a = X(start + offset);
        const b = X(i + offset);
        x.fillStyle = p.red;
        x.globalAlpha = 0.12;
        x.fillRect(a, top, b - a, bottom - top);
        x.globalAlpha = 1;
        if (b - a > 70) x.fillText('unknown', a + 6, top + 12);
        start = -1;
      }
    });
  }

  // ---- The loop: only while on screen -------------------------------
  function frame(t: number): void {
    if (!running) return;
    if (t - lastTick >= TICK_MS) {
      lastTick = t;
      tick(rig, performance.now(), Math.random());
      update(performance.now());
      drawSpark();
      dirty = true;
    }
    if (dirty || !REDUCED_MOTION.matches) drawRig(t);
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(([entry]) => {
    const visible = Boolean(entry?.isIntersecting);
    if (visible && !running) {
      running = true;
      resize();
      requestAnimationFrame(frame);
    } else if (!visible) {
      running = false;
    }
  }).observe(stage);

  new ResizeObserver(() => {
    if (stage.offsetWidth) resize();
  }).observe(stage);

  const repaint = () => {
    palette = readPalette();
    drawRig(performance.now());
    drawSpark();
  };
  onSchemeChange(repaint);
  REDUCED_MOTION.addEventListener('change', repaint);
  document.fonts?.ready.then(repaint);

  update(performance.now());
  root.dataset.ready = '';
}
