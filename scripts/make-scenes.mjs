#!/usr/bin/env node
/**
 * The chapter scenes (Stage 7 item 6): each chapter's evidence, graded into
 * the setting its sheet of paper rests in.
 *
 *   node scripts/make-scenes.mjs
 *
 * Every scene goes through the one treatment below (TREATMENT and grade()),
 * so no scene is graded by hand:
 *   - flipped where needed, so its light falls from the upper right like the
 *     cover's lamp (a photo whose light disagrees even then is reported, not
 *     faked);
 *   - mostly desaturated, then its tones squeezed between the book's ink and
 *     a darkened paper (both read from src/styles/tokens.css);
 *   - blurred, so it reads as a setting and never competes with the text;
 *   - at most 1024 px on its long side, compressed.
 * The vignette that fades a scene toward the sheet is CSS, because it
 * follows the layout.
 *
 * A scene's source is a photo, or a composition of the chapter's own
 * evidence drawn here (no other material):
 *   - SessionBook: the real `pytest -v` run of the concurrency test,
 *     typeset as a terminal, from src/content/scenes/sessionbook-pytest.txt
 *     (lines copied verbatim from the run, from "collected 2 items" to the
 *     summary; the header with local paths is left out);
 *   - Syncareer: its three real screenshots laid side by side.
 *
 * Writes src/assets/scenes/<name>.jpg; astro:assets makes the served
 * AVIF/WebP sizes from it.
 */
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

/** The shared treatment. Change it here and every scene changes with it. */
export const TREATMENT = {
  /** Longest side, px. */
  size: 1024,
  /** How much of the photo's own colour survives (0 grey … 1 untouched). */
  colour: 0.22,
  /** Highlights land on the paper colour scaled by this (shadows land on ink). */
  ceiling: 0.42,
  /** Gaussian blur, sigma in px at `size`. */
  blur: 5,
  quality: 72,
};

/** The scenes. `flip`: mirror left-right so the light comes from the upper right. */
export const SCENES = [
  {
    name: 'apeiron',
    source: 'src/assets/apeiron/rig.jpg',
    flip: true,
    light: 'Lit from the upper left in the original (shadows fall down and to the right); flipped.',
  },
  {
    name: 'sessionbook',
    source: () => terminal('src/content/scenes/sessionbook-pytest.txt'),
    flip: false,
    light: 'The screen is the light; it is brightest at the upper right, like the lamp.',
  },
  {
    name: 'syncareer',
    source: () =>
      screens(['src/assets/syncareer/dashboard.png', 'src/assets/syncareer/opportunities.png', 'src/assets/syncareer/synai-context.png']),
    flip: false,
    light: 'Flat screenshots on a pale surface; their shadows fall down and to the left, away from the lamp.',
  },
];

/** Canvas for composed scenes: the wide screen's shape, before the treatment shrinks it. */
const CANVAS = { width: 2000, height: 1250 };

const escape = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * A terminal showing a real run, line for line as it printed. pytest's own
 * colours: PASSED and the summary bar in green, the rest in the terminal's
 * grey. The screen glows brightest at the upper right.
 */
async function terminal(file) {
  const lines = (await readFile(file, 'utf8')).replace(/\n$/, '').split('\n');
  const size = 26;
  const lead = 40;
  const top = Math.round(CANVAS.height * 0.42);
  const green = '#5fd068';
  const text = lines
    .map((line, i) => {
      const y = top + i * lead;
      const summary = /^=+ .* passed/.test(line);
      const parts = line.split(/(PASSED)/);
      const spans = parts
        .map((part) => `<tspan fill="${summary || part === 'PASSED' ? green : '#cfcfcf'}">${escape(part)}</tspan>`)
        .join('');
      return `<text x="60" y="${y}" xml:space="preserve">${spans}</text>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS.width}" height="${CANVAS.height}">
    <defs><radialGradient id="glow" cx="0.8" cy="0.15" r="1"><stop offset="0" stop-color="#2a2d2b"/><stop offset="1" stop-color="#0b0b0b"/></radialGradient></defs>
    <rect width="100%" height="100%" fill="url(#glow)"/>
    <g font-family="Menlo, 'JetBrains Mono', monospace" font-size="${size}">${text}</g>
  </svg>`;
  return Buffer.from(svg);
}

/** Screens laid on a pale surface, each with a soft shadow down and to the left. */
async function screens(files) {
  const w = 980;
  const places = [
    { x: -260, y: 110 },
    { x: 1290, y: 330 },
    { x: 470, y: 760 },
  ];
  const layers = [];
  for (const [i, file] of files.entries()) {
    const img = await sharp(file).resize({ width: w }).png().toBuffer();
    const { height: h } = await sharp(img).metadata();
    const { x, y } = places[i];
    const shadow = await sharp({ create: { width: w + 120, height: h + 120, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: { create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.35 } } }, left: 60, top: 60 }])
      .blur(18)
      .png()
      .toBuffer();
    layers.push({ input: shadow, left: x - 60 - 18, top: y - 60 + 24 });
    layers.push({ input: img, left: x, top: y });
  }
  // Clip what runs off the canvas: composite onto a larger canvas, then extract.
  const pad = 400;
  const big = await sharp({ create: { width: CANVAS.width + 2 * pad, height: CANVAS.height + 2 * pad, channels: 3, background: '#e9e6df' } })
    .composite(layers.map((l) => ({ ...l, left: l.left + pad, top: l.top + pad })))
    .png()
    .toBuffer();
  return sharp(big).extract({ left: pad, top: pad, width: CANVAS.width, height: CANVAS.height }).png().toBuffer();
}

const hex = (css, token) => {
  const m = css.match(new RegExp(`${token}:\\s*#([0-9a-f]{6})`, 'i'));
  if (!m) throw new Error(`${token} not found in tokens.css`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
};

const LUM = [0.2126, 0.7152, 0.0722];
const meanOf = (data) => {
  let sum = 0;
  for (let i = 0; i < data.length; i += 3) sum += LUM[0] * data[i] + LUM[1] * data[i + 1] + LUM[2] * data[i + 2];
  return sum / (data.length / 3);
};

/** The one grade: every scene passes through this. Returns the graded pixels and how loud they are. */
export async function grade(input, { flip }, tokens) {
  const ink = hex(tokens, '--c-ink-l');
  const paper = hex(tokens, '--c-paper-l');
  const top = paper.map((c) => c * TREATMENT.ceiling);
  // Mix each channel with the luminance: s of the colour, 1 − s of grey.
  const s = TREATMENT.colour;
  const recomb = [0, 1, 2].map((r) => LUM.map((l, c) => (1 - s) * l + (r === c ? s : 0)));
  let img = sharp(input).rotate(); // honour EXIF orientation
  if (flip) img = img.flop();
  const { data, info } = await img
    .resize(TREATMENT.size, TREATMENT.size, { fit: 'inside' })
    .recomb(recomb)
    // Squeeze 0…255 into ink…top, per channel.
    .linear(top.map((t, i) => (t - ink[i]) / 255), ink)
    .blur(TREATMENT.blur)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, info, ink, loudness: meanOf(data) };
}

/**
 * Every scene as loud as the quietest one, and no louder: a louder scene
 * is pulled toward the ink until its mean luminance matches (the
 * quietest is never raised). So no chapter's scene draws the eye more
 * than another's (DESIGN.md "Consistency for items 6 and 7").
 */
export function quieten({ data, info, ink, loudness }, target) {
  const inkL = LUM[0] * ink[0] + LUM[1] * ink[1] + LUM[2] * ink[2];
  const k = loudness > target ? (target - inkL) / (loudness - inkL) : 1;
  return sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .linear([k, k, k], ink.map((c) => c * (1 - k)))
    .jpeg({ quality: TREATMENT.quality, mozjpeg: true });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const tokens = await readFile('src/styles/tokens.css', 'utf8');
  await mkdir('src/assets/scenes', { recursive: true });
  const graded = [];
  for (const scene of SCENES) {
    const input = typeof scene.source === 'function' ? await scene.source() : scene.source;
    graded.push({ scene, graded: await grade(input, scene, tokens) });
  }
  const quietest = Math.min(...graded.map((g) => g.graded.loudness));
  console.log(`The quietest scene's mean luminance: ${quietest.toFixed(1)}; every scene matches it.`);
  for (const { scene, graded: g } of graded) {
    const out = `src/assets/scenes/${scene.name}.jpg`;
    const info = await quieten(g, quietest).toFile(out);
    const { channels } = await sharp(out).stats();
    const mean = LUM[0] * channels[0].mean + LUM[1] * channels[1].mean + LUM[2] * channels[2].mean;
    console.log(`${out} ${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} KB, mean ${mean.toFixed(0)} (was ${g.loudness.toFixed(0)}). ${scene.light}`);
  }
}
