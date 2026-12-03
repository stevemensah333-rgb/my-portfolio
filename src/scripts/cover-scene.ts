/**
 * The 3D book (Phase 4 Stage 5): a port of docs/reference/prototype.html's
 * WebGL cover from Three.js r149 to the pinned current release.
 *
 * Loaded only by src/scripts/cover.ts, as its own chunk, after first
 * paint. Imports only the classes it uses.
 *
 * Porting notes (r149 → r187):
 *   - outputEncoding/sRGBEncoding → outputColorSpace/SRGBColorSpace (the
 *     default) and texture.colorSpace.
 *   - The prototype ran with colour management off (r149's default), so its
 *     hex colours were used as linear values. They're set the same way here
 *     (`linear()`), or the black boards would render a lighter grey.
 *   - r155 dropped legacy lighting, which multiplied every light by π. The
 *     prototype's intensities are multiplied by π to keep its light.
 *   - The cover's grain is seeded, so the still (scripts/cover-still.mjs)
 *     and the live book are the same picture.
 *   - The spine sits 1 mm inside the boards: the prototype's coplanar faces
 *     flicker (z-fighting) on real GPUs.
 */
import {
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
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

const DISPLAY ='"Bodoni Moda Variable", Didot, "Bodoni 72", serif';
const TEXT = 'Literata, Georgia, serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';

const linear = (hex: number): Color =>
  new Color().setRGB(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, LinearSRGBColorSpace);

type Draw = (x: CanvasRenderingContext2D, w: number, h: number) => void;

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

const drawCover: Draw = (x, w, h) => {
  const random = seeded(20261203);
  x.fillStyle = '#141414';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(255,255,255,${random() * 0.025})`;
    x.fillRect(random() * w, random() * h, 2, 2);
  }
  x.fillStyle = '#F3F2EE';
  x.font = `italic 900 178px ${DISPLAY}`;
  x.fillText('A Reliable', 70, 560);
  x.fillText('Narrator', 70, 760);
  const nw = x.measureText('Narrator').width;
  x.fillStyle = '#E0301E';
  x.beginPath();
  x.arc(70 + nw + 34, 738, 26, 0, 7);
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

const drawEdges: Draw = (x, w, h) => {
  x.fillStyle = '#ECEAE4';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < h; i += 3) {
    x.fillStyle = i % 6 ? '#DAD7CF' : '#F3F2EE';
    x.fillRect(0, i, w, 1);
  }
};

const drawShadow: Draw = (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
};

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
export function createScene(canvas: HTMLCanvasElement, allowSoftware = false): CoverScene {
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

  const scene = new Scene();
  const cam = new PerspectiveCamera(FOV, 1, 0.1, 100);
  scene.add(new AmbientLight(linear(0xffffff), 0.55 * Math.PI));
  const key = new DirectionalLight(linear(0xffffff), 0.95 * Math.PI);
  key.position.set(3, 4, 6);
  scene.add(key);
  const rim = new DirectionalLight(linear(0xffe6d8), 0.35 * Math.PI);
  rim.position.set(-5, 2, -2);
  scene.add(rim);

  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const textures: { texture: Texture; canvas: HTMLCanvasElement; draw: Draw }[] = [];
  const texture = (w: number, h: number, draw: Draw): CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d')!, w, h);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    textures.push({ texture: t, canvas: c, draw });
    return t;
  };
  const mat = (o: MeshStandardMaterialParameters) =>
    new MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });

  const { W, H, T, C } = BOOK;
  const book = new Group();
  scene.add(book);
  const black = mat({ color: linear(0x141414), roughness: 0.6 });
  const back = new Mesh(new BoxGeometry(W, H, C), black);
  back.position.z = -T / 2 + C / 2;
  book.add(back);
  // A hair shallower than the book, so its faces aren't coplanar with the
  // boards' (in the prototype they are, and flicker on real GPUs).
  const spine = new Mesh(new BoxGeometry(C, H, T - 0.002), black);
  spine.position.x = -W / 2;
  book.add(spine);
  const coverPivot = new Group();
  coverPivot.position.set(-W / 2, 0, T / 2 - C / 2);
  book.add(coverPivot);

  const shadow = new Mesh(
    new PlaneGeometry(6, 1.6),
    new MeshBasicMaterial({ transparent: true, depthWrite: false, map: texture(256, 64, drawShadow) }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -H / 2 - 0.02;
  book.add(shadow);

  const edges = texture(64, 512, drawEdges);
  const edgeV = edges.clone();
  edgeV.needsUpdate = true;
  edgeV.rotation = Math.PI / 2;
  edgeV.center.set(0.5, 0.5);
  const em = mat({ map: edges });
  const emv = mat({ map: edgeV });
  const pages = new Mesh(new BoxGeometry(W - 0.07, H - 0.08, T - 2 * C), [
    emv,
    emv,
    em,
    em,
    mat({ map: texture(1024, 1457, drawPage) }),
    em,
  ]);
  pages.position.x = 0.02;
  book.add(pages);
  const cover = new Mesh(new BoxGeometry(W, H, C), [
    black,
    black,
    black,
    black,
    mat({ map: texture(1024, 1457, drawCover), roughness: 0.55 }),
    mat({ map: texture(1024, 1457, drawEndpaper) }),
  ]);
  cover.position.x = W / 2;
  coverPivot.add(cover);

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
        if (t.draw === drawEdges || t.draw === drawShadow) continue;
        const x = t.canvas.getContext('2d')!;
        x.clearRect(0, 0, t.canvas.width, t.canvas.height);
        t.draw(x, t.canvas.width, t.canvas.height);
        t.texture.needsUpdate = true;
      }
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
      edgeV.dispose();
      renderer.dispose();
    },
  };
}
