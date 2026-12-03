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
];

const hex = (css, token) => {
  const m = css.match(new RegExp(`${token}:\\s*#([0-9a-f]{6})`, 'i'));
  if (!m) throw new Error(`${token} not found in tokens.css`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
};

/** The one grade: every scene passes through this. */
export async function grade(input, { flip }, tokens) {
  const ink = hex(tokens, '--c-ink-l');
  const paper = hex(tokens, '--c-paper-l');
  const top = paper.map((c) => c * TREATMENT.ceiling);
  // Mix each channel with the luminance: s of the colour, 1 − s of grey.
  const s = TREATMENT.colour;
  const lum = [0.2126, 0.7152, 0.0722];
  const recomb = [0, 1, 2].map((r) => lum.map((l, c) => (1 - s) * l + (r === c ? s : 0)));
  let img = sharp(input).rotate(); // honour EXIF orientation
  if (flip) img = img.flop();
  return img
    .resize(TREATMENT.size, TREATMENT.size, { fit: 'inside' })
    .recomb(recomb)
    // Squeeze 0…255 into ink…top, per channel.
    .linear(top.map((t, i) => (t - ink[i]) / 255), ink)
    .blur(TREATMENT.blur)
    .jpeg({ quality: TREATMENT.quality, mozjpeg: true });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const tokens = await readFile('src/styles/tokens.css', 'utf8');
  await mkdir('src/assets/scenes', { recursive: true });
  for (const scene of SCENES) {
    const out = `src/assets/scenes/${scene.name}.jpg`;
    const info = await (await grade(scene.source, scene, tokens)).toFile(out);
    console.log(`${out} ${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} KB. ${scene.light}`);
  }
}
