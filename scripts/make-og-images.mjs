#!/usr/bin/env node
/**
 * Draw the Open Graph cards, 1200×630, in the book's style:
 *
 *   public/og/home.png         the closed cover (src/assets/cover/
 *                              closed-cover.png) on the desk, with the title
 *   public/og/<chapter>.png    the chapter's title on paper, "Chapter One"
 *                              (and so on) in red, from its MDX frontmatter
 *   public/og/author.png       About the Author
 *
 *   node scripts/make-og-images.mjs
 *
 * Colours are read from src/styles/tokens.css (the light scheme) and the
 * fonts are the site's own files from node_modules, so a card changes when
 * the book does. Run it again after changing a chapter's title or one-line
 * summary, and commit the PNGs. tests/static.test.mjs checks that every
 * page's card exists at 1200×630.
 *
 * Needs Chromium (`npx playwright install chromium`).
 */
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const W = 1200;
const H = 630;
const OUT = 'public/og';
const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

const file = (path) => pathToFileURL(resolve(path)).href;
const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The light scheme's colours: --c-<name>-l in tokens.css.
const tokens = await readFile('src/styles/tokens.css', 'utf8');
const colour = (name) => {
  const match = tokens.match(new RegExp(`--c-${name}-l:\\s*(#[0-9a-f]{3,8})`, 'i'));
  if (!match) throw new Error(`tokens.css has no --c-${name}-l`);
  return match[1];
};
const C = {
  paper: colour('paper'),
  ink: colour('ink'),
  red: colour('red'),
  soft: colour('soft'),
  muted: colour('muted'),
  rule: colour('rule'),
  desk: colour('desk'),
  glow: colour('desk-glow'),
};

const FONTS = `
  @font-face { font-family: Bodoni; font-style: italic; font-weight: 400 900;
    src: url(${file('node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-opsz-italic.woff2')}); }
  @font-face { font-family: Literata; font-weight: 400;
    src: url(${file('node_modules/@fontsource/literata/files/literata-latin-400-normal.woff2')}); }
  @font-face { font-family: Literata; font-style: italic; font-weight: 400;
    src: url(${file('node_modules/@fontsource/literata/files/literata-latin-400-italic.woff2')}); }
  @font-face { font-family: Mono; font-weight: 500;
    src: url(${file('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2')}); }
`;

const BASE = `
  ${FONTS}
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; }
  body { background: ${C.paper}; color: ${C.ink}; font-family: Literata; -webkit-font-smoothing: antialiased; }
  .mono { font-family: Mono; font-weight: 500; font-size: 18px; letter-spacing: 0.02em; color: ${C.muted}; }
  .title { font-family: Bodoni; font-style: italic; font-weight: 900; line-height: 1; letter-spacing: -0.01em; }
`;

/** A reading page: running head, red kicker, title, one line, author. */
function pageCard({ head, kicker, title, line, page }) {
  return `<!doctype html><html><head><style>${BASE}
    .sheet { position: absolute; inset: 0; padding: 56px 72px 60px; display: flex; flex-direction: column; }
    .head { display: flex; justify-content: space-between; padding-bottom: 14px; border-bottom: 1px solid ${C.rule}; }
    .body { flex: 1; display: flex; flex-direction: column; justify-content: center; max-width: 960px;
      border-right: 2px solid ${C.red}; padding-right: 48px; margin-right: -24px; }
    .kicker { font-family: Mono; font-weight: 500; font-size: 22px; letter-spacing: 0.08em; text-transform: uppercase; color: ${C.red}; margin-bottom: 22px; }
    .title { font-size: ${title.length > 26 ? 78 : 96}px; }
    .line { margin-top: 28px; font-size: 27px; line-height: 1.4; color: ${C.soft}; max-width: 30em; }
    .foot { display: flex; justify-content: space-between; color: ${C.ink}; }
  </style></head><body><div class="sheet">
    <div class="head mono"><span>A Reliable Narrator</span><span>${escape(head)}</span><span>${page ? `p. ${page}` : ''}</span></div>
    <div class="body">
      <p class="kicker">${escape(kicker)}</p>
      <h1 class="title">${escape(title)}</h1>
      <p class="line">${escape(line)}</p>
    </div>
    <div class="foot mono"><span style="color:${C.ink}">STEPHEN MENSAH</span><span>A book you can check</span></div>
  </div></body></html>`;
}

/** The cover on the desk, with the title beside it. */
function homeCard() {
  return `<!doctype html><html><head><style>${BASE}
    body { background: radial-gradient(ellipse 70% 90% at 72% 50%, ${C.glow}, ${C.desk} 70%); }
    .book { position: absolute; right: 24px; top: 34px; height: 560px; }
    .text { position: absolute; left: 72px; top: 0; bottom: 0; width: 600px; display: flex; flex-direction: column; justify-content: center; }
    .title { font-size: 104px; }
    .dot { color: ${C.red}; }
    .line { margin-top: 30px; font-size: 28px; line-height: 1.4; color: ${C.soft}; font-style: italic; }
    .mono { margin-bottom: 26px; color: ${C.ink}; }
  </style></head><body>
    <img class="book" src="${file('src/assets/cover/closed-cover.png')}" alt="" />
    <div class="text">
      <p class="mono">STEPHEN MENSAH</p>
      <h1 class="title">A Reliable Narrator<span class="dot">.</span></h1>
      <p class="line">A portfolio in three chapters, every claim footnoted.</p>
    </div>
  </body></html>`;
}

/** The fields this script needs from a chapter's MDX frontmatter. */
async function chapters() {
  const dir = 'src/content/chapters';
  const out = [];
  for (const name of (await readdir(dir)).filter((n) => n.endsWith('.mdx'))) {
    const front = (await readFile(`${dir}/${name}`, 'utf8')).split(/^---$/m)[1];
    const field = (key) => {
      const m = front.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
      if (!m) throw new Error(`${name}: no ${key} in frontmatter`);
      return m[1].trim().replace(/^(['"])(.*)\1$/, '$2').replace(/''/g, "'");
    };
    out.push({ slug: field('slug'), number: Number(field('number')), title: field('title'), project: field('project'), oneLine: field('oneLine'), page: field('page') });
  }
  return out.sort((a, b) => a.number - b.number);
}

const cards = [
  { name: 'home', html: homeCard() },
  ...(await chapters()).map((c) => {
    const kicker = `Chapter ${NUMBER_WORDS[c.number] ?? c.number}`;
    return { name: c.slug, html: pageCard({ head: kicker, kicker, title: c.title, line: `${c.project}. ${c.oneLine}`, page: c.page }) };
  }),
  {
    name: 'author',
    html: pageCard({
      head: 'About the Author',
      kicker: 'About the Author',
      title: 'Stephen Mensah',
      line: 'Second-year Computer Science student at Ashesi University, moving from software into embedded systems.',
      page: 33,
    }),
  },
];

await mkdir(OUT, { recursive: true });
// Each card is loaded from a file:// page, so it may load the fonts and
// the cover from the repository.
const scratch = await mkdtemp(join(tmpdir(), 'og-'));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  for (const card of cards) {
    const html = join(scratch, `${card.name}.html`);
    await writeFile(html, card.html);
    await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const path = `${OUT}/${card.name}.png`;
    await page.screenshot({ path, clip: { x: 0, y: 0, width: W, height: H } });
    console.log(`wrote ${path}`);
  }
} finally {
  await browser.close();
  await rm(scratch, { recursive: true, force: true });
}
