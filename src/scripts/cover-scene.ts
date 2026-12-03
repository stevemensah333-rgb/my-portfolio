/**
 * The 3D book: a port of docs/reference/prototype.html's WebGL cover to the
 * pinned Three.js (Phase 4 Stage 5), made into a cloth-bound hardback in
 * Stage 7 item 1.
 *
 * Loaded only by src/scripts/cover.ts, as its own chunk, after first
 * paint. Imports only the classes it uses.
 *
 * The book (Stage 7 item 1):
 *   - Boards a little larger than the page block (it overhangs), joined by a
 *     rounded spine, all in a fine plain-weave cloth: a normal map and a
 *     roughness map drawn in code (`weave()`), tiled.
 *   - The title is foil, not ink: a metallic overlay that reflects a soft,
 *     warm environment (`drawEnvironment`), so it catches the light as the
 *     book turns and tilts. The title on the spine is foil too.
 *   - The red full stop is debossed: pressed into the board, with a dish
 *     normal map.
 *   - Page edges stained the editor's red (showing as a fine band at the
 *     first page's head, tail and fore edge), and a red
 *     ribbon that lies on the surface and swings as the cover lifts off it.
 *   - The cover bends a little while it opens (`bend` in the pose, applied to
 *     the board and everything on it in `bendTo`).
 *   - Warm light, a soft shadow from the key light (shadow map) and a baked
 *     contact shadow where the book meets the surface.
 * Every texture is drawn here, on canvases, from seeded noise; nothing is
 * downloaded. The motion numbers live in src/lib/cover.ts.
 *
 * Porting notes (r149 → r187):
 *   - outputEncoding/sRGBEncoding → outputColorSpace/SRGBColorSpace (the
 *     default) and texture.colorSpace.
 *   - The prototype ran with colour management off (r149's default), so its
 *     hex colours were used as linear values. They're set the same way here
 *     (`linear()`), or the black boards would render a lighter grey.
 *   - r155 dropped legacy lighting, which multiplied every light by π.
 *   - Grain is seeded, so the still (scripts/cover-still.mjs) and the live
 *     book are the same picture.
 */
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  VSMShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShadowMaterial,
  Vector2,
  WebGLRenderer,
  type Material,
  type MeshStandardMaterialParameters,
  type Texture,
} from 'three';
import { BOOK, FOV, seeded, type Pose } from '../lib/cover';

/** The fonts the textures are drawn with: the site's self-hosted faces. */
export const TEXTURE_FONTS = [
  'italic 900 100px "Bodoni Moda Variable"',
  '400 40px Literata',
  'italic 400 40px Literata',
  '500 20px "JetBrains Mono"',
];
/** Renderer names of software rasterisers: the book would run, but slowly and hot. */
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render driver|microsoft basic/i;

const DISPLAY = '"Bodoni Moda Variable", Didot, "Bodoni 72", serif';
const TEXT = 'Literata, Georgia, serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';

const linear = (hex: number): Color =>
  new Color().setRGB(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, LinearSRGBColorSpace);

type Draw = (x: CanvasRenderingContext2D, w: number, h: number) => void;

/**
 * The artwork's design grid (the prototype's 1024 × 1457): every drawing
 * below is in these units, and drawn into a canvas of whatever size its
 * texture is (artTexture). Textures are 1024 px at most on their long
 * side (DESIGN.md), except the cover's front face, which may be 2048 if
 * 1024 makes the foil title visibly softer on a 2× screen.
 */
const ART_W = 1024;
const ART_H = 1457;
/** Long side of the page and endpaper textures. */
const ART_PX = 1024;
/**
 * Long side of the cover's front face (its printed artwork and the foil's
 * mask) on a desktop screen: at 1024 the foil title is visibly softer on a
 * 2× screen. Phones get 1024 (the book is under 500 device px wide there),
 * which also keeps the GPU memory down where it's scarcest.
 */
export const FRONT_PX = 2048;
export const FRONT_PX_PHONE = 1024;
/** Where the title's full stop sits on the cover artwork, and its radius. */
const DOT = { x: 0, y: 738, r: 26 };

/** Cloth: one tile of the weave is this many scene units across. */
const WEAVE_TILE = 0.24;
/** Threads in one tile, each way. */
const WEAVE_THREADS = 16;

function wrap(x: CanvasRenderingContext2D, s: string, X: number, Y: number, max: number, lh: number): void {
  let line = '';
  let y = Y;
  for (const word of s.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (x.measureText(test).width > max && line) {
      x.fillText(line, X, y);
      line = word;
      y += lh;
    } else line = test;
  }
  x.fillText(line, X, y);
}

/** The cloth's colour on the cover: the board, a faint grain, the hinge, and everything printed (not stamped). */
const drawCover: Draw = (x, w, h) => {
  const random = seeded(20261203);
  x.fillStyle = '#141414';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(255,255,255,${random() * 0.025})`;
    x.fillRect(random() * w, random() * h, 2, 2);
  }
  // The hinge: the groove where the board meets the spine.
  const g = x.createLinearGradient(0, 0, 34, 0);
  g.addColorStop(0, 'rgba(0,0,0,.35)');
  g.addColorStop(0.55, 'rgba(0,0,0,.0)');
  g.addColorStop(0.7, 'rgba(255,255,255,.035)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 34, h);
  // The debossed full stop's pigment (its dish is a separate overlay).
  x.font = `italic 900 178px ${DISPLAY}`;
  DOT.x = 70 + x.measureText('Narrator').width + 34;
  x.fillStyle = '#E0301E';
  x.beginPath();
  x.arc(DOT.x, DOT.y, DOT.r, 0, 7);
  x.fill();
  x.fillStyle = '#9A9890';
  x.font = `italic 400 40px ${TEXT}`;
  x.fillText('A portfolio in three chapters,', 74, 900);
  x.fillText('every claim footnoted.', 74, 954);
  x.fillStyle = '#3A3A38';
  x.fillRect(74, 1300, w - 148, 2);
  x.fillStyle = '#F3F2EE';
  x.font = `500 30px ${MONO}`;
  x.fillText('STEPHEN MENSAH', 74, 1370);
};

/**
 * Where the foil sits, as an alpha map (white = foil). Stroked as well as
 * filled: the variable Bodoni's overlapping contours leave hairline seams
 * when only filled on a canvas.
 */
const drawTitle: Draw = (x, w, h) => {
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  x.fillStyle = x.strokeStyle = '#fff';
  x.lineWidth = 1.5;
  x.lineJoin = 'round';
  x.font = `italic 900 178px ${DISPLAY}`;
  for (const [s, y] of [
    ['A Reliable', 560],
    ['Narrator', 760],
  ] as const) {
    x.fillText(s, 70, y);
    x.strokeText(s, 70, y);
  }
};

/** The spine's foil: title and author, reading top to bottom. */
const drawSpineTitle: Draw = (x, w, h) => {
  x.fillStyle = '#000';
  x.fillRect(0, 0, w, h);
  x.save();
  x.translate(w / 2, 0);
  x.rotate(Math.PI / 2);
  x.fillStyle = x.strokeStyle = '#fff';
  x.textBaseline = 'middle';
  x.font = `italic 900 46px ${DISPLAY}`;
  x.lineWidth = 1;
  x.fillText('A Reliable Narrator', 150, 2);
  x.strokeText('A Reliable Narrator', 150, 2);
  x.font = `500 21px ${MONO}`;
  const name = 'MENSAH';
  x.fillText(name, h - 150 - x.measureText(name).width, 2);
  x.restore();
};

const drawEndpaper: Draw = (x, w, h) => {
  x.fillStyle = '#B5261A';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(255,255,255,.08)';
  for (let i = -h; i < w; i += 28) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + h, h);
    x.stroke();
  }
  x.fillStyle = '#F3F2EE';
  x.font = `italic 400 46px ${TEXT}`;
  wrap(x, 'Every claim in this book has a footnote. Check any of them.', 110, 640, 800, 66);
};

const drawPage: Draw = (x, w, h) => {
  x.fillStyle = '#F3F2EE';
  x.fillRect(0, 0, w, h);
  // The stained edges (item 1): the red reaches the very edge of the page
  // at the head, tail and fore edge (not the gutter, which is bound), a
  // fine band that shows on a close look.
  const BAND = 5;
  const stain = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(170,35,22,.62)');
    g.addColorStop(0.5, 'rgba(170,35,22,.16)');
    g.addColorStop(1, 'rgba(170,35,22,0)');
    x.fillStyle = g;
    x.fillRect(rx, ry, rw, rh);
  };
  stain(0, 0, 0, BAND, 0, 0, w, BAND); // head
  stain(0, h, 0, h - BAND, 0, h - BAND, w, BAND); // tail
  stain(w, 0, w - BAND, 0, w - BAND, 0, BAND, h); // fore edge
  x.fillStyle = '#6B6964';
  x.font = `400 24px ${MONO}`;
  x.fillText('A RELIABLE NARRATOR', 90, 110);
  x.fillText('p. 1', w - 160, 110);
  x.fillStyle = '#CFCDC6';
  x.fillRect(90, 140, w - 180, 2);
  x.fillStyle = '#121212';
  x.font = `italic 900 150px ${DISPLAY}`;
  x.fillText('Prologue', 84, 380);
  x.font = `400 54px ${TEXT}`;
  wrap(
    x,
    'Software engineer moving into embedded systems. I build systems that don’t make things up, from live sensor data to an AI assistant.',
    90,
    520,
    840,
    78,
  );
  x.fillStyle = '#CC2A18';
  x.font = `500 28px ${MONO}`;
  x.fillText('keep scrolling to read ↓', 90, 1340);
};

/** Page edges, stained the editor's red: the leaves show as fine lines through the stain. */
const drawEdges: Draw = (x, w, h) => {
  const random = seeded(7);
  x.fillStyle = '#C42B1C';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < h; i += 2) {
    const a = 0.05 + random() * 0.12;
    x.fillStyle = i % 4 ? `rgba(60,8,4,${a})` : `rgba(255,210,200,${a * 0.6})`;
    x.fillRect(0, i, w, 1);
  }
};

/**
 * The contact shadow: dark and tight where the book meets the surface,
 * fading within a few millimetres. The book's footprint is the middle half
 * of the texture each way.
 */
const drawContact: Draw = (x, w, h) => {
  x.clearRect(0, 0, w, h);
  x.save();
  // Draw the footprint far off the canvas and keep only its blurred shadow.
  x.shadowColor = 'rgba(0,0,0,.85)';
  x.shadowOffsetX = 4 * w;
  for (const [blur, alpha] of [
    [w / 14, 0.55],
    [w / 40, 0.6],
  ] as const) {
    x.shadowBlur = blur;
    x.globalAlpha = alpha;
    x.fillStyle = '#000';
    x.fillRect(w / 4 - 4 * w, h / 4, w / 2, h / 2);
  }
  x.restore();
};

/** A soft radial light painted into an environment canvas, at (u, v), rw by rh wide. */
function softLight(x: CanvasRenderingContext2D, w: number, h: number, u: number, v: number, rw: number, rh: number, a: number): void {
  const cx = u * w;
  const cy = (1 - v) * h;
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, rw);
  g.addColorStop(0, `rgba(255,248,238,${a})`);
  g.addColorStop(0.6, `rgba(255,244,230,${a * 0.7})`);
  g.addColorStop(1, 'rgba(255,244,230,0)');
  x.save();
  x.translate(cx, cy);
  x.scale(1, rh / rw);
  x.translate(-cx, -cy);
  x.fillStyle = g;
  x.fillRect(cx - rw, cy - rw, 2 * rw, 2 * rw);
  x.restore();
}

/**
 * The room around the book, for its soft light and reflections: a warm,
 * pale ceiling, a darker floor and a broad window light up to the right.
 * Equirectangular: u runs round the horizon (u = 0.75 faces the camera),
 * v from the floor (0) to the sky (1).
 */
const drawEnvironment: Draw = (x, w, h) => {
  const sky = x.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#F6F1EA');
  sky.addColorStop(0.45, '#C8C3BB');
  sky.addColorStop(0.52, '#6E6A64');
  sky.addColorStop(1, '#2A2826');
  x.fillStyle = sky;
  x.fillRect(0, 0, w, h);
  softLight(x, w, h, 0.62, 0.62, w * 0.1, h * 0.2, 0.8);
};

/**
 * What the foil reflects: a dim studio with one tall softbox where the
 * title's reflection falls while the book is shut (u ≈ 0.55, on the
 * horizon). As the book turns or tilts, the reflection slides off the
 * softbox's edge and the foil darkens, letter by letter: that's the glint.
 */
const drawStudio: Draw = (x, w, h) => {
  const room = x.createLinearGradient(0, 0, 0, h);
  room.addColorStop(0, '#8A847C');
  room.addColorStop(0.5, '#4A4743');
  room.addColorStop(1, '#1E1D1B');
  x.fillStyle = room;
  x.fillRect(0, 0, w, h);
  // The softbox: a tall rectangle with soft sides.
  const left = 0.515 * w;
  const right = 0.585 * w;
  const g = x.createLinearGradient(left - 0.02 * w, 0, right + 0.02 * w, 0);
  g.addColorStop(0, 'rgba(255,250,242,0)');
  g.addColorStop(0.25, 'rgba(255,250,242,1)');
  g.addColorStop(0.75, 'rgba(255,250,242,1)');
  g.addColorStop(1, 'rgba(255,250,242,0)');
  x.fillStyle = g;
  x.fillRect(left - 0.02 * w, 0.12 * h, right - left + 0.04 * w, 0.62 * h);
  softLight(x, w, h, 0.8, 0.62, w * 0.06, h * 0.12, 0.6);
};

/**
 * Plain-weave cloth, as height: warp and weft threads crossing over and
 * under, each thread a rounded ridge with a little seeded unevenness.
 * Returns the normal map and the roughness map (thread crowns are a little
 * smoother than the gaps between them). Tiles seamlessly.
 */
function weave(size: number): { normal: HTMLCanvasElement; rough: HTMLCanvasElement } {
  const random = seeded(1203);
  const p = size / WEAVE_THREADS;
  const jitter = Array.from({ length: WEAVE_THREADS * 2 }, () => 0.85 + random() * 0.3);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / p);
      const cy = Math.floor(y / p);
      const fx = (x + 0.5) / p - cx;
      const fy = (y + 0.5) / p - cy;
      const warpOver = (cx + cy) % 2 === 0;
      const along = (f: number) => 0.7 + 0.3 * Math.sin(Math.PI * f);
      const warp = Math.sin(Math.PI * fx) * (warpOver ? 1 : 0.45) * along(fy) * jitter[cx];
      const weft = Math.sin(Math.PI * fy) * (warpOver ? 0.45 : 1) * along(fx) * jitter[WEAVE_THREADS + cy];
      height[y * size + x] = Math.max(warp, weft) + (random() - 0.5) * 0.08;
    }
  }
  const normal = document.createElement('canvas');
  const rough = document.createElement('canvas');
  normal.width = normal.height = rough.width = rough.height = size;
  const n = normal.getContext('2d')!;
  const r = rough.getContext('2d')!;
  const nd = n.createImageData(size, size);
  const rd = r.createImageData(size, size);
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  const strength = 2.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      // Canvas y runs down; a normal map's green runs up.
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = 4 * (y * size + x);
      nd.data[i] = 255 * (0.5 - (0.5 * dx) / len);
      nd.data[i + 1] = 255 * (0.5 - (0.5 * dy) / len);
      nd.data[i + 2] = 255 * (0.5 + 0.5 / len);
      nd.data[i + 3] = 255;
      const v = 255 * (0.94 - 0.16 * Math.min(1, Math.max(0, at(x, y))));
      rd.data[i] = rd.data[i + 1] = rd.data[i + 2] = v;
      rd.data[i + 3] = 255;
    }
  }
  n.putImageData(nd, 0, 0);
  r.putImageData(rd, 0, 0);
  return { normal, rough };
}

/**
 * The debossed full stop: a shallow dish with a soft rim, as a normal map,
 * and the disc it covers, as an alpha map (both 64 px). The dot fills the
 * middle 1/1.6 of the square; the board slopes down into it.
 */
function dish(size: number): { normal: HTMLCanvasElement; alpha: HTMLCanvasElement } {
  const normal = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  normal.width = normal.height = alpha.width = alpha.height = size;
  const n = normal.getContext('2d')!;
  const a = alpha.getContext('2d')!;
  const nd = n.createImageData(size, size);
  const ad = a.createImageData(size, size);
  const R = size / 2 / 1.6;
  const rim = R * 0.25;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const dx = i + 0.5 - size / 2;
      const dy = size / 2 - (j + 0.5);
      const r = Math.hypot(dx, dy) || 1;
      const t = Math.max(0, 1 - Math.abs(r - R) / rim);
      // Pressed in: on the rim the surface tilts towards the dot's centre.
      const slope = 0.8 * t * t * (3 - 2 * t);
      const nx = (-dx / r) * slope;
      const ny = (-dy / r) * slope;
      const len = Math.hypot(nx, ny, 1);
      const k = 4 * (j * size + i);
      nd.data[k] = 255 * (0.5 + (0.5 * nx) / len);
      nd.data[k + 1] = 255 * (0.5 + (0.5 * ny) / len);
      nd.data[k + 2] = 255 * (0.5 + 0.5 / len);
      nd.data[k + 3] = 255;
      const edge = Math.min(1, Math.max(0, (R + rim - r) / 2));
      ad.data[k] = ad.data[k + 1] = ad.data[k + 2] = 255 * edge;
      ad.data[k + 3] = 255;
    }
  }
  n.putImageData(nd, 0, 0);
  a.putImageData(ad, 0, 0);
  return { normal, alpha };
}

/**
 * A mesh on the cover board that bends with it. Its geometry is in the
 * cover pivot's space, x running from the spine (0) to the fore edge (W).
 */
interface Bendable {
  geometry: BufferGeometry;
  rest: Float32Array;
}

const bendable = (geometry: BufferGeometry): Bendable => ({
  geometry,
  rest: Float32Array.from(geometry.attributes.position.array as Float32Array),
});

/**
 * Bend a board-space geometry into an arc of constant curvature that turns
 * through `angle` radians between the spine edge and the fore edge. A point
 * at distance s from the spine and z off the board's mid-plane lands on the
 * arc at s, z along the arc's normal.
 */
function bendTo(b: Bendable, angle: number, width: number): void {
  const pos = b.geometry.attributes.position;
  const a = pos.array as Float32Array;
  const k = angle / width;
  for (let i = 0; i < a.length; i += 3) {
    const s = b.rest[i];
    const z = b.rest[i + 2];
    if (Math.abs(k) < 1e-6) {
      a[i] = s;
      a[i + 2] = z;
    } else {
      const sin = Math.sin(k * s);
      const cos = Math.cos(k * s);
      a[i] = sin / k - z * sin;
      a[i + 2] = (1 - cos) / k + z * cos;
    }
  }
  pos.needsUpdate = true;
  b.geometry.computeVertexNormals();
  b.geometry.computeBoundingSphere();
}

export interface CoverScene {
  /** Size the drawing buffer to the stage, in CSS px. */
  resize(width: number, height: number, pixelRatio: number): void;
  render(pose: Pose): void;
  /** Redraw the text textures (the fonts arrived after the first draw). */
  redraw(): void;
  dispose(): void;
}

/**
 * Throws if WebGL can't start (including on a software renderer, unless
 * `allowSoftware`, which only scripts/cover-still.mjs sets).
 */
export function createScene(canvas: HTMLCanvasElement, allowSoftware = false, frontPx = FRONT_PX): CoverScene {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    failIfMajorPerformanceCaveat: !allowSoftware,
    powerPreference: 'low-power',
  });
  // Current Chromium hands out SwiftShader even with failIfMajorPerformanceCaveat,
  // so a software rasteriser is also refused by name.
  if (!allowSoftware) {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (SOFTWARE.test(name)) {
      renderer.dispose();
      renderer.forceContextLoss();
      throw new Error(`Software renderer: ${name}`);
    }
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = VSMShadowMap;

  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const textures: { texture: Texture; canvas: HTMLCanvasElement; draw?: Draw; text: boolean }[] = [];
  const fromCanvas = (c: HTMLCanvasElement, colour: boolean, draw?: Draw, text = false): CanvasTexture => {
    const t = new CanvasTexture(c);
    t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
    t.anisotropy = anisotropy;
    textures.push({ texture: t, canvas: c, draw, text });
    return t;
  };
  const texture = (w: number, h: number, draw: Draw, colour = true, text = false): CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!, w, h);
    return fromCanvas(c, colour, draw, text);
  };
  /** Artwork drawn in the design grid, into a texture `longSide` px tall. */
  const artTexture = (longSide: number, draw: Draw, colour: boolean, text: boolean): CanvasTexture => {
    const k = longSide / ART_H;
    return texture(
      Math.round(ART_W * k),
      Math.round(ART_H * k),
      (x) => {
        x.setTransform(k, 0, 0, k, 0, 0);
        draw(x, ART_W, ART_H);
        x.setTransform(1, 0, 0, 1, 0, 0);
      },
      colour,
      text,
    );
  };
  const owned: Texture[] = [];
  /** The same image with its own tiling (each surface tiles the weave to its own size). */
  const tiled = (t: Texture, u: number, v: number): Texture => {
    const c = t.clone();
    c.wrapS = c.wrapT = RepeatWrapping;
    c.repeat.set(u, v);
    c.needsUpdate = true;
    owned.push(c);
    return c;
  };

  const scene = new Scene();
  const env = texture(256, 128, drawEnvironment);
  env.mapping = EquirectangularReflectionMapping;
  scene.environment = env;
  const studio = texture(512, 256, drawStudio);
  studio.mapping = EquirectangularReflectionMapping;
  scene.environmentIntensity = 0.4;

  const cam = new PerspectiveCamera(FOV, 1, 0.1, 100);
  scene.add(new AmbientLight(linear(0xfffaf4), 0.3 * Math.PI));
  // Warm key light, high on the right; it casts the book's soft shadow.
  const key = new DirectionalLight(linear(0xfff6ea), 0.85 * Math.PI);
  key.position.set(2.4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.radius = 14;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.002;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 });
  const rim = new DirectionalLight(linear(0xffe6d8), 0.32 * Math.PI);
  rim.position.set(-5, 2, -2);

  const { W, H, T, C } = BOOK;
  scene.add(key, rim);
  const book = new Group();
  scene.add(book);
  const tile = (len: number) => len / WEAVE_TILE;

  const weaveMaps = weave(128);
  const clothNormal = fromCanvas(weaveMaps.normal, false);
  const clothRough = fromCanvas(weaveMaps.rough, false);
  const cloth = (u: number, v: number, o: MeshStandardMaterialParameters = {}) =>
    new MeshStandardMaterial({
      color: linear(0x141414),
      roughness: 1,
      metalness: 0,
      normalMap: tiled(clothNormal, u, v),
      normalScale: new Vector2(0.55, 0.55),
      roughnessMap: tiled(clothRough, u, v),
      envMapIntensity: 0.6,
      ...o,
    });
  const mat = (o: MeshStandardMaterialParameters) =>
    new MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });

  // The page block: smaller than the boards (they overhang it), nearer the spine.
  const PW = W - 0.07;
  const PH = H - 0.07;
  const PT = T - 2 * C - 0.004;
  const pagesX = -W / 2 + 0.035 + PW / 2;

  const back = new Mesh(new BoxGeometry(W, H, C), cloth(tile(W), tile(H)));
  back.position.z = -T / 2 + C / 2;
  back.castShadow = true;
  book.add(back);

  // The rounded spine: half an elliptic cylinder from the back board to the front.
  const SPINE_BULGE = 0.075;
  const spineGeometry = (grow: number) => {
    const g = new CylinderGeometry(1, 1, H, 40, 1, true, Math.PI, Math.PI);
    g.scale(SPINE_BULGE + grow, 1, T / 2 + grow);
    g.translate(-W / 2, 0, 0);
    return g;
  };
  const spine = new Mesh(spineGeometry(0), cloth(tile(0.42), tile(H), { side: DoubleSide }));
  spine.castShadow = true;
  book.add(spine);

  // Foil: bright, smooth and metallic, so its brightness comes from what it reflects.
  const foil = (alphaMap: Texture) =>
    new MeshStandardMaterial({
      color: linear(0xf3f2ee),
      metalness: 0.9,
      roughness: 0.2,
      alphaMap,
      transparent: true,
      depthWrite: false,
      envMap: studio,
      envMapIntensity: 1.6,
      normalMap: tiled(clothNormal, tile(W), tile(H)),
      normalScale: new Vector2(0.06, 0.06),
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  book.add(new Mesh(spineGeometry(0.0006), foil(texture(64, 1024, drawSpineTitle, false, true))));


  const coverPivot = new Group();
  coverPivot.position.set(-W / 2, 0, T / 2 - C / 2);
  book.add(coverPivot);

  // The surface: only shadows are drawn on it (the stage's linen shows through). The colour is sRGB, so
  // the shadow darkens a dark desk too (it was set as a linear value and came out a lighter brown).
  const FLOOR = -H / 2;
  const floor = new Mesh(new PlaneGeometry(14, 8), new ShadowMaterial({ color: new Color(0x1c140e), opacity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR - 0.001;
  floor.receiveShadow = true;
  book.add(floor);

  const contactMap = texture(256, 64, drawContact, true);
  const contact = (w: number, d: number) => {
    const m = new Mesh(
      new PlaneGeometry(2 * w, 2 * d),
      new MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false, opacity: 0.9 }),
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = -1;
    return m;
  };
  // Under the back board, the spine and the pages (the front board has its own).
  const underBook = contact(W + 0.03, T - C + 0.06);
  underBook.position.set(-0.02, FLOOR + 0.0005, -C / 2);
  book.add(underBook);

  const edges = texture(64, 512, drawEdges);
  const edgeV = edges.clone();
  edgeV.needsUpdate = true;
  edgeV.rotation = Math.PI / 2;
  edgeV.center.set(0.5, 0.5);
  owned.push(edgeV);
  const em = mat({ map: edges, roughness: 0.7 });
  const emv = mat({ map: edgeV, roughness: 0.7 });
  const pages = new Mesh(new BoxGeometry(PW, PH, PT), [
    emv,
    emv,
    em,
    em,
    // A touch brighter and cooler than white, so under the warm light the page lands on the HTML page's paper.
    mat({ map: artTexture(ART_PX, drawPage, true, true), color: new Color(1.06, 1.08, 1.12), roughness: 0.9, envMapIntensity: 0.3 }),
    em,
  ]);
  pages.position.x = pagesX;
  pages.castShadow = true;
  pages.receiveShadow = true;
  book.add(pages);

  // The ribbon: it lies down the gutter of the first page, inside the margin, then over the tail
  // and out across the surface. Laid again along its path whenever it swings.
  const RIBBON = { w: 0.06, n: 64, floor: 0.32 };
  const ribbonGeometry = new PlaneGeometry(RIBBON.w, 1, 1, RIBBON.n);
  const ribbon = new Mesh(
    ribbonGeometry,
    mat({
      color: linear(0x6a0e05),
      roughness: 0.4,
      side: DoubleSide,
      envMapIntensity: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  ribbon.receiveShadow = true;
  book.add(ribbon);
  let ribbonAt = Number.NaN;
  const layRibbon = (swing: number) => {
    if (swing === ribbonAt) return;
    ribbonAt = swing;
    const a = ribbonGeometry.attributes.position.array as Float32Array;
    const x0 = pagesX - PW / 2 + 0.075;
    const face = PT / 2 + 0.0012;
    const drift = Math.sin(swing) * 0.3;
    const onPage = PH;
    const drop = FLOOR - -PH / 2;
    const total = onPage + Math.abs(drop) + RIBBON.floor;
    for (let j = 0; j <= RIBBON.n; j++) {
      const d = (j / RIBBON.n) * total;
      let x: number;
      let y: number;
      let z: number;
      if (d <= onPage) {
        const t = d / onPage;
        x = x0 + drift * t * t;
        y = PH / 2 - d;
        z = face;
      } else if (d <= onPage + Math.abs(drop)) {
        x = x0 + drift;
        y = -PH / 2 - (d - onPage);
        z = face + 0.002;
      } else {
        const t = (d - onPage - Math.abs(drop)) / RIBBON.floor;
        x = x0 + drift + (0.05 + drift * 0.6) * t * t;
        y = FLOOR + 0.002;
        z = face + 0.002 + t * RIBBON.floor;
      }
      for (let side = 0; side < 2; side++) {
        const i = 3 * (j * 2 + side);
        a[i] = x + (side ? 1 : -1) * (RIBBON.w / 2);
        a[i + 1] = y;
        a[i + 2] = z;
      }
    }
    ribbonGeometry.attributes.position.needsUpdate = true;
    ribbonGeometry.computeVertexNormals();
    ribbonGeometry.computeBoundingSphere();
  };

  // The cover board, in the pivot's space (x from the spine to the fore edge), with width segments so it can bend.
  const SEG = 32;
  const boardGeometry = new BoxGeometry(W, H, C, SEG, 1, 1).translate(W / 2, 0, 0);
  const coverFront = cloth(tile(W), tile(H), {
    map: artTexture(frontPx, drawCover, true, true),
    color: linear(0xffffff),
  });
  const board = new Mesh(boardGeometry, [
    cloth(tile(C), tile(H)),
    cloth(tile(C), tile(H)),
    cloth(tile(W), tile(C)),
    cloth(tile(W), tile(C)),
    coverFront,
    mat({ map: artTexture(ART_PX, drawEndpaper, true, true) }),
  ]);
  board.castShadow = true;
  coverPivot.add(board);

  const titleGeometry = new PlaneGeometry(W, H, SEG, 1).translate(W / 2, 0, C / 2 + 0.0004);
  const title = new Mesh(titleGeometry, foil(artTexture(frontPx, drawTitle, false, true)));
  title.renderOrder = 1;
  coverPivot.add(title);

  // The debossed full stop: a small square over the dot, showing the artwork beneath with a dish's light.
  const dotSize = ((2 * DOT.r * 1.6) / ART_W) * W;
  const dishMaps = dish(64);
  const dotArt = coverFront.map!.clone();
  owned.push(dotArt);
  const dotMat = mat({
    map: dotArt,
    normalMap: fromCanvas(dishMaps.normal, false),
    alphaMap: fromCanvas(dishMaps.alpha, false),
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
    envMapIntensity: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const dot = new Mesh(new PlaneGeometry(dotSize, dotSize), dotMat);
  dot.renderOrder = 1;
  coverPivot.add(dot);
  let dotBendable = bendable(dot.geometry);
  const placeDot = () => {
    const u = DOT.x / ART_W;
    const v = 1 - DOT.y / ART_H;
    dotArt.repeat.set(dotSize / W, dotSize / H);
    dotArt.offset.set(u - dotSize / W / 2, v - dotSize / H / 2);
    dotArt.needsUpdate = true;
    const g = new PlaneGeometry(dotSize, dotSize, 2, 2).translate(u * W, (v - 0.5) * H, C / 2 + 0.0003);
    dot.geometry.dispose();
    dot.geometry = g;
    dotBendable = bendable(g);
  };
  placeDot();

  const bendables = [bendable(boardGeometry), bendable(titleGeometry)];
  let bentTo = 0;

  // The cover's own contact shadow, turning with it (it matters once the cover stands open).
  const underCover = contact(W + 0.03, C + 0.05);
  underCover.position.set(W / 2, FLOOR + 0.0004, 0);
  coverPivot.add(underCover);

  layRibbon(0);

  let width = 1;
  let height = 1;

  return {
    resize(w, h, pixelRatio) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      cam.aspect = width / height;
      cam.updateProjectionMatrix();
    },
    render(p) {
      coverPivot.rotation.y = p.coverY;
      if (p.bend !== bentTo) {
        bentTo = p.bend;
        for (const b of [...bendables, dotBendable]) bendTo(b, p.bend, W);
      }
      layRibbon(p.ribbon);
      book.rotation.y = p.bookRotY;
      book.rotation.x = p.bookRotX;
      book.position.x = p.bookX;
      cam.position.set(0, p.camY, p.camZ);
      cam.lookAt(0, p.lookY, 0);
      cam.zoom = p.zoom;
      if (p.shiftX || p.shiftY) cam.setViewOffset(width, height, -p.shiftX, -p.shiftY, width, height);
      else cam.clearViewOffset();
      renderer.render(scene, cam);
    },
    redraw() {
      for (const t of textures) {
        if (!t.text || !t.draw) continue;
        const x = t.canvas.getContext('2d')!;
        x.clearRect(0, 0, t.canvas.width, t.canvas.height);
        t.draw(x, t.canvas.width, t.canvas.height);
        t.texture.needsUpdate = true;
      }
      // The full stop moves with the title's width, which the font sets.
      placeDot();
      bendTo(dotBendable, bentTo, W);
    },
    dispose() {
      const materials = new Set<Material>();
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          for (const m of [o.material].flat() as Material[]) materials.add(m);
        }
      });
      for (const m of materials) m.dispose();
      for (const t of textures) t.texture.dispose();
      for (const t of owned) t.dispose();
      renderer.dispose();
    },
  };
}
