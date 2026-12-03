# A Reliable Narrator

Stephen Mensah's portfolio, written as a book: a prologue, three chapters on three projects, an epilogue and About the Author. Every claim carries a footnote, and every footnote opens evidence you can check.

🌐 Live site: [stephen-mensah-portfolio.vercel.app](https://stephen-mensah-portfolio.vercel.app/)

The rules for changing it are in [AGENTS.md](AGENTS.md) and [DESIGN.md](DESIGN.md).

## Built with

Astro (static output), TypeScript, Three.js for the cover, Canvas 2D for the clamp rig and the editor.

## Run locally

```bash
npm install
npm run dev
```

`npm run dev` and `npx astro preview` listen on localhost only. To try the site on a phone, `npm run dev:phone` opens the dev server to your local network: use it only on a network you trust.

## Checks

```bash
npm run check          # astro check: types and templates
npm run build          # static build
npm test               # content rules, the editor, the rig, and the built site (needs a build)
npm run launch-check   # fails while any claim is pending or any cited evidence is still needed
```

## Scripts

```bash
npm run og                        # redraw the Open Graph cards in public/og/
npm run screens -- <url> [name]   # full-page screenshots at 1440×900 and 390×844
npm run scenes                    # regrade the chapter scenes into src/assets/scenes/
```

The cover scripts need a server running (`npx astro preview`, default `http://localhost:4321/`; pass another URL as the first argument). `cover:still` and `cover:shots` need a test build (`npm run build:test`); the other two want a production build.

```bash
npm run cover:still       # re-render the closed-cover still from the live WebGL book
npm run cover:shots       # the cover beside the prototype, and the still-to-3D handover
npm run cover:fallbacks   # the cover falls back to its still wherever it should
npm run cover:perf        # LCP, FCP and frame rate under Fast 4G and 4× CPU
```

The evidence inventory lives in `src/content/` (`evidence.json`, `inventory.json`, the chapters' MDX). Pages, footnotes and the Epilogue's editor all read from it.
