# Phase 4 plan — rebuilding the site as *A Reliable Narrator*

> **Completed.** The redesign launched on 2026-12-03; this plan is kept as a record and carries no authority.

Source of truth: `AGENTS.md`, `DESIGN.md`, and `docs/reference/prototype.html` as the visual baseline.

**Status.** Approved on 2026-12-02 with the adjustments below. Where a stage's text and an adjustment disagree, the adjustment wins.

- **Fonts:** as proposed, with the italic Bodoni Moda used for footnote numerals too. No upright Bodoni file.
- **Inventory:** `triggers` stored as plain regex strings, plus a `reply`. A test fails if any claim marked `supported` cites evidence whose status is `needed`.
- **Unverified claims:** stay `needed` until each is checked in Stage 3, which reports what was found.
- **Type scale and spacing:** taken from the prototype and also written into `DESIGN.md`.
- **`/preview/`:** noindex, left out of the sitemap, and disallowed in `robots.txt`.
- **Redirects:** both proposed choices approved.
- **Analytics and theme:** keep Vercel Analytics. No theme toggle; follow the system setting.
- **Three.js:** port the cover to the current release with its current colour APIs, importing only the classes used. If the island is over 220 KB gzipped, report the measured size and its contents. Don't raise the budget without approval.
- **Private-file check:** moves into `npm test` in Stage 1. The route checks move at cut-over.
- **Standing rule:** never force-push, mirror-push or delete a remote branch without asking first.
- **Launch blockers (2026-12-02):** `pending` claims and `needed` evidence are allowed during development, but they block launch. A production build (`VERCEL_ENV=production` or `npm run launch-check`) fails while any remain.
- **Editor's red:** `#CC2A18` on paper, with chip wash `#FBE7E3`, for contrast.
- **Pre-commit hook:** `.githooks/pre-commit` runs only the private-file check. `npm install` enables it through `core.hooksPath`.

**Branching.** Each stage gets its own branch from `redesign/reliable-narrator` and a draft PR back into it. Nothing goes to `main` until the whole redesign is approved. `main` keeps the old site live throughout.

**Every stage is done only when:** `npm run check`, `npm run build` and `npm test` pass, CI is green, and `npm run screens` output for the stage's pages has been compared with the prototype at 1440×900 and 390×844. A stage that touches UI is also checked with JavaScript off, with reduced motion on, with keyboard only, and at 320 px.

**Old and new side by side.** Until Stage 6 the old pages (`BaseLayout`, `global.css`, `src/data/`, `src/config/workspace.ts`) keep working untouched. New pages use only `BookLayout` and `src/styles/tokens.css`. Neither side imports the other's styles.

---

## Stage 1 · Foundations

**Add**
- `src/styles/tokens.css`: palette with light and dark values through `light-dark()`, plus a `prefers-color-scheme` fallback inside `@supports not (color: light-dark(#000, #fff))`. Also font families, type scale, spacing, rules, and the motion durations and easings from DESIGN.md.
- `src/styles/fonts.css`: `@font-face` rules for the self-hosted files. `src/styles/book.css`: base element styles for new pages only.
- `src/content.config.ts`: `chapters` and `inventory` collections with Zod schemas, using `glob`/`file` loaders from `astro/loaders`.
- `src/content/inventory.json` (or one YAML per claim): filled from AGENTS.md §5.
- `src/content/chapters/apeiron.md`, `sessionbook.md` and `syncareer.md`: frontmatter filled from the inventory, body `TODO(copy)`.
- `src/layouts/BookLayout.astro`: `<head>` (meta, canonical, preloads, analytics), skip link, running head, `<slot>`, shared ending.
- `src/components/book/RunningHead.astro`, `Spread.astro` (two-column grid with the red-ruled margin, collapsing below 900 px), `Ending.astro` (email `mailto:` link, Copy button as progressive enhancement, GitHub, LinkedIn, résumé).
- `src/pages/dev/type.astro`: `/dev/type/`, `noindex`, not in the sitemap, light and dark side by side.

**Change**
- `package.json`: add the four font packages. Remove `@fontsource-variable/inter`, `@fontsource-variable/source-serif-4` and `@fontsource/ibm-plex-mono` only if nothing still uses them. The old pages still do, so in practice they're removed in Stage 6.
- `src/config/site.ts`: no change. `Ending` reads `SITE.email` and `PUBLIC_LINKS` from it, so the address has one source.

**Delete:** nothing.

**Done when:** the shared checks pass, `/dev/type/` screenshots match the prototype's type and colour, no hex code or font name appears outside `tokens.css`/`fonts.css` in new code (checked by grep), the ending's email works with JavaScript off, and the old pages render exactly as before (compared by screenshot).

## Stage 2 · Prologue and footnotes

**Add**
- `src/components/book/Footnote.astro`: a reference marker. Without JavaScript it's an `<a href="#fn-n">` to an ordinary numbered footnote at the bottom of the page. With JavaScript it becomes a `<button aria-expanded aria-controls>` that opens the note in the margin.
- `src/components/book/MarginNote.astro`, `src/components/book/FootnoteList.astro`.
- `src/scripts/footnotes.ts`: margin-note switching, the SVG ink line (DESIGN.md primitive 2, about 700 ms), the "Footnotes checked" counter, resize handling. Under reduced motion it draws the end state at once.
- `src/components/book/CoverStatic.astro`: a static cover image (`astro:assets`) in place of the 3D cover.
- A temporary new home page. The new site has to be reachable at `/`, but `/` is the live old home until Stage 6. I propose building it at `/preview/` (noindex) and swapping it into `index.astro` during cut-over.

**Change:** content files gain the footnote text for notes 1–3, drawn from the inventory.

**Done when:** all footnotes work with JS off (anchor and back-link), by keyboard and on touch. Focus moves to the margin note and back. The ink line is hidden below 900 px. Reduced motion shows the final state. Screenshots match the prototype's prologue.

## Stage 3 · Chapters and About the Author

**Add**
- `src/pages/chapters/[slug].astro`: one template driven by the `chapters` collection.
- `src/components/book/Evidence.astro`: renders typed evidence items. `needed` items show a labelled placeholder ("Photo needed: …"), per AGENTS.md §5.
- `src/components/book/AuthorsNote.astro`.
- `src/pages/author/index.astro`: Experience (AmaliTech, Ashesi Innovation Lab, with Koranco listed as experience), credentials and clubs.
- `src/assets/…`: the Syncareer screenshots and redacted certificates moved here so they go through `astro:assets`.

**Change:** chapter Markdown bodies get Stephen's copy, which he supplies.

**Done when:** each chapter's claims trace to inventory entries. Every repo link points at a real file, checked by opening each link. The Author's Note appears once per chapter. Nothing mentions Utilyze. Apeiron reads "team of four, my part: the software" everywhere it appears. Screenshots pass.

## Stage 4 · Interactive pieces

**Add**
- `src/components/book/ClampRig.astro` and `src/scripts/rig.ts`: the canvas 2D rig. It's operable by drag, keyboard (Space/Enter) and a visible button, labelled "simulated" on the page. The 4 s demo timeout versus the real 15 s is stated in text.
- `src/components/book/Editor.astro`, `src/lib/editor.ts` (pure, no DOM) and `src/scripts/editor.ts` (DOM, stamp and strike-through).
- `tests/editor.test.mjs`: every inventory entry produces the verdict it declares, every `supported` rule cites evidence that exists in the inventory, unknown sentences are refused, and the rules contain no supported verdict without evidence.

**Done when:** rule tests pass in `npm test`. The editor works without JavaScript as a static list of example verdicts. The rig's readings are shown as text in the readout as well as on the canvas. Reduced motion shows strokes and stamps in their final state.

## Stage 5 · The WebGL cover

**Add**
- `three` at an exact version and, only if needed, `gsap`.
- `src/components/book/Cover.astro` and `src/scripts/cover.ts`: a lazy island started after first paint (`requestIdleCallback` or an `IntersectionObserver`), with the static image underneath. It doesn't load under reduced motion, without WebGL, or without JavaScript.

**Done when:**
- Measured cover island ≤ 220 KB gzipped (from build output).
- First text paints before any WebGL work (checked in a Lighthouse or Playwright trace).
- LCP under 2.5 s on a throttled mid-range mobile profile.
- No loading screen, and scrolling is never trapped.
- Screenshots compared with the prototype at several scroll positions.

## Stage 6 · Cut-over

**Change**
- `src/pages/index.astro` becomes the new home (from `/preview/`). `astro.config.mjs` gets the redirects below.
- `src/pages/sitemap.xml.ts` lists the new routes. `src/pages/404.astro` moves to `BookLayout`. Structured data, Open Graph images and `scripts/make-social-cards.py` are updated for the new pages.
- `scripts/verify-static.py`: new route list. I'd port it to `tests/static.test.mjs` so CI runs it (it isn't run anywhere today).

**Proposed redirect map (each to its nearest new page):**

| Old URL | New target |
|---|---|
| `/work/syncareer/`, `/case-study` | `/chapters/syncareer/` |
| `/work/sessionbook/` | `/chapters/sessionbook/` |
| `/work/koranco/` | `/author/#innovation-lab` (the client isn't named on the page) |
| `/work/` | `/#prologue` (the three chapters are listed there) |
| `/lab/` | `/#epilogue` (the editor is the new place where claims get checked) |
| `/profile/`, `/about` | `/author/` |
| `/contact` | `/#end` |
| `/evidence/sat-*` (existing) | kept as they are |

**Delete:** the old pages (`work/*`, `lab.astro`, `profile.astro`), `BaseLayout`, `global.css`, `case.css`, `motion.css`, everything under `src/components/` outside `book/`, `src/data/`, `src/config/workspace.ts`, `src/scripts/labScenario.mjs`, `tests/labScenario.test.mjs`, the hand-made image variants in `public/images/syncareer/`, the old font packages, `/dev/type/` and `/preview/`.

**Done when:**
- `npm run launch-check` passes: no claim is still pending and no cited evidence is still needed. Vercel production builds run the same check and fail otherwise.
- Every old URL resolves (checked by script against the built output).
- `git grep` finds no import of a deleted file, and the sitemap matches the routes.
- Lighthouse accessibility is 100 on every page.
- No-JS and 320 px checks pass on every page, and `npm test` still has meaningful tests.

## Stage 7 · Polish (one PR each, from DESIGN.md)

1. The 3D book: rounded spine, cover bend, paper grain, warmer light, contact shadow.
2. The cover background: a surface for the book to rest on.
3. Paper texture on reading pages.
4. One pen: the ink line and the strike-through share one stroke.

Each changes only the files it needs (`cover.ts`, `book.css`, a shared `src/lib/pen.ts`). **Done when:** before-and-after screenshots show it's clearly better, otherwise it's reverted. Budgets from Stage 5 still hold.

---

## Where the existing code makes this harder than it looks

1. **The Epilogue's rules need a field the Stage 1 schema doesn't have.** The prototype matches sentences with regular expressions. For Stage 4 to generate rules "from the inventory", each inventory entry needs trigger patterns and the user-facing reply. I propose adding `triggers` and `reply` to the `inventory` schema in Stage 1, so Stage 4 doesn't have to migrate it.
2. **The inventory includes claims that aren't verified yet.** Three things are unconfirmed:
   - **Apeiron:** nothing in this repo mentions it. `stevemensah333-rgb/current` is public and was last pushed on 2026-11-18, but I haven't checked that it contains the API, SQLite, simulator and tests the inventory lists.
   - **SessionBook's row-locked transaction:** the old `src/data/sessionbook.ts` cites `app/services/booking_service.py` and says "no live calls exist yet". The lock itself needs checking in the repo.
   - **Syncareer's citation gate, grant and sign-ups:** nothing in `src/` states them today.

   I'll mark these `needed` rather than `available` until each is checked, and verify them against the repos in Stage 3.
3. **The prototype's cover doesn't run on current Three.js.** It uses r149 (`outputEncoding`, `sRGBEncoding`, `texture.encoding`), which were removed in later releases; npm now has 0.187. Porting the cover means updating to `outputColorSpace`/`SRGBColorSpace` and checking lighting, which changed defaults in r155. The 220 KB budget also needs import-by-name tree-shaking. A bare `import * as THREE` is roughly 150 KB gzipped before any of our code, and adding GSAP makes it tight.
4. **Fonts: the static `@fontsource/bodoni-moda` files have no optical-size axis.** The prototype's display type gets the high-contrast display cut from Google's variable font. A static 900 italic (16.5 KB) would look visibly flatter at 104 px. I recommend:
   - Bodoni Moda from `@fontsource-variable/bodoni-moda`, `opsz-italic` file (54 KB), one file for all italic display text.
   - Literata as static 400, 400 italic and 500 (about 21 KB each). The variable opsz files are over 220 KB.
   - JetBrains Mono and Schibsted Grotesk as static weights.

   The prototype's large footnote numeral is upright Bodoni 900, which isn't in your font list. I'd set it in italic 900 so one Bodoni file covers everything.
5. **DESIGN.md doesn't define a type scale or spacing.** It gives body 17–20 px and "chapter titles set large". I'll take the scale and spacing from the prototype's CSS (`clamp()` values for h2, lede, body, mono labels) and record them in `tokens.css`. Correct me if you want different values.
6. **`/` stays the old home until Stage 6**, so Stages 2–5 need a staging route for the new home. I propose `/preview/` (noindex, not in the sitemap). Chapters and `/author/` are new URLs and can go live in place.
7. **The old site uses Astro view transitions (`ClientRouter`)** and runs page scripts in a way that assumes them. New pages won't use them, so moving between old and new pages before cut-over does a full page load. That's harmless, but it's why the two must not share a layout.
8. **Images.** The Syncareer screenshots are hand-made 1440/1800/2400 PNG+WebP variants in `public/`, which AGENTS.md §6 forbids. Stage 3 moves one original of each into `src/assets/`. The variants are deleted in Stage 6.
9. **The static checks don't run anywhere.** `scripts/verify-static.py` (route, link, anchor and private-file checks) isn't in any npm script or in CI, and its private-file check depends on `source-material/` existing locally. Stage 6 ports it to `npm test`.
10. **Not covered by the docs:**
    - Whether to keep Vercel Analytics and Speed Insights. I'd keep both in `BookLayout`, as on the old site.
    - Whether to add a light/dark toggle. The prototype has `data-theme` hooks but no control, so I'd follow the system setting only.
