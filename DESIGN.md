# DESIGN.md — the book

The site is a printed book that you can check. Every design decision has to pass one test: **does this feel like a carefully made book whose claims hold up?** Reference: `docs/reference/prototype.html`.

## Locked (do not change without Stephen's approval)

- **Palette:** ink `#121212`, paper `#F3F2EE`, editor's red `#E0301E` (`#CC2A18` on paper for contrast; changed from `#D42C1A` on 2026-12-02 because that measured 4.49:1, just under WCAG AA, and `#CC2A18` measures 4.79:1. The difference isn't visible to the eye). Dark mode: paper `#191816`, ink `#ECE9E1`, red `#FF5A43`. Green `#1F7A3A` / `#4FD27A` only for "supported" and live sensor state.
- **Type:** Bodoni Moda (display, italic 900), Literata (reading text), JetBrains Mono (data, readouts, running heads), Schibsted Grotesk (buttons and UI labels).
- **Structure:** cover → prologue → chapters → epilogue → ending.
- **The three core moments:** the book opening, the clamp coming off the wire, the editor refusing a claim.

## Page anatomy

- **Running head** at the top of every reading page: book title left, section centre, page number right, in JetBrains Mono, muted, over a hairline rule.
- **Two columns** on wide screens: text left (about 60 characters a line), margin right behind a 1.5 px red rule. Margin notes open there.
- Below 900 px the margin moves under the text and the ink line is hidden.
- Chapter titles in Bodoni italic 900, set large. Body text 17–20 px Literata.

## Type scale, spacing and supporting colours

These values are taken from the prototype. `src/styles/tokens.css` is their only home in code; change both together. Sizes are in rem, so the text follows the reader's font size and zoom. px values are given for reference.

**Fonts (self-hosted).**
- Bodoni Moda: one variable italic file (weight 400–900, optical size 6–96). Every display use is italic 900, footnote numerals included.
- Literata: 400, 400 italic, 500.
- JetBrains Mono: 400, 500.
- Schibsted Grotesk: 500, 600.
- Only the Bodoni italic and Literata 400 are preloaded.

| Token | Use | Font | Size | Line height |
|---|---|---|---|---|
| `--step-title` | chapter and section titles | Bodoni italic 900 | `clamp(2.75rem, 7vw, 6.5rem)` (44→104 px) | 1 |
| `--step-cover` | name on the cover | Bodoni italic 900 | `clamp(1.875rem, 4vw, 3rem)` (30→48 px) | 1.05 |
| `--step-numeral` | margin-note numeral | Bodoni italic 900 | 4rem (64 px) | 0.8 |
| `--step-lede` | the hero line | Literata 400 | `clamp(1.625rem, 3vw, 2.625rem)` (26→42 px) | 1.32 |
| `--step-line` | the Epilogue's sentence | Literata 400 italic | `clamp(1.5rem, 3.4vw, 2.75rem)` (24→44 px) | 1.3 |
| `--step-body-lg` | ending paragraph | Literata 400 italic | 1.25rem (20 px) | 1.6 |
| `--step-body` | body text | Literata 400 | 1.0625rem (17 px) | 1.6 |
| `--step-mail` | the email address | Schibsted 600 | `clamp(1.5rem, 4vw, 3rem)` (24→48 px) | — |
| `--step-ui-lg` / `--step-ui` / `--step-ui-sm` | links, buttons | Schibsted 500/600 | 17 / 15 / 14 px | — |
| `--step-stamp` | verdict stamps | JetBrains Mono 500 | 1.125rem (18 px) | — |
| `--step-fn` | footnote markers, one size in every paragraph, set right against the claim | Literata 500 | 0.875rem (14 px) | 1 |
| `--step-mono` / `--step-mono-sm` | running head, labels, readouts / chips | JetBrains Mono 400/500 | 13 / 12 px | 1.5 |

**Measures.**
- Reading column: 60ch.
- Epilogue explanation: 62ch.
- Ending paragraph: 52ch.

**Spacing scale:** `--space-3xs` 4, `--space-2xs` 8, `--space-xs` 12, `--space-s` 16, `--space-m` 24, `--space-l` 28, `--space-xl` 36, `--space-2xl` 48 px.

**Page rhythm.**
- Page block padding: `clamp(2.5rem, 6vw, 6rem)`.
- Side margins: `max(5vw, 1rem)`.
- Page max width: 1320 px.
- Running head to content: `clamp(1.75rem, 5vw, 4rem)`.
- Text-to-margin gutter: `clamp(2rem, 6vw, 6rem)`.
- Padding inside the red rule: 28 px.
- Ending padding: `clamp(3.5rem, 9vw, 8.75rem)`.
- Columns: 1.35fr text to 1fr margin.

**Lines.** Hairline 1 px, margin rule 1.5 px, stamp border 2.5 px, touch targets at least 44 px.

**Supporting colours** (not locked, light / dark). Two prototype values were darkened to pass WCAG AA (4.5:1) on paper.

| Token | Light | Dark | Use |
|---|---|---|---|
| desk | `#E8E6E0` | `#0E0E0D` | behind the cover |
| desk glow | `#F7F6F2` | `#1E1D1B` | lit centre of the cover's surface |
| soft | `#4A4843` | `#B9B5AB` | secondary text |
| muted | `#6B6964` (was `#77756F`, 4.11:1) | `#8C887F` | running heads, captions |
| rule | `#CFCDC6` | `#34322E` | hairlines |
| card | `#FFFFFF` | `#22211E` | raised surfaces |
| red wash | `#FBE7E3` (was `#F7D9D4`; red text on it now 4.51:1) | `#3A1D18` | footnote hover, refused chip |
| ok wash | `#E3F3E7` | `#173322` | supported chip |
| fix | `#9A5C0D` (was `#C9801A`, 2.85:1) | `#E7A24A` | `[CORRECTED]` stamp |

Always dark, whatever the scheme:
- **Endpaper:** `#121212`, ink `#F3F2EE`, soft `#B9B5AB`, line `#5A5955`, red `#E0301E`. That red is 4.11:1, so it's used for rules and underlines, never for text.
- **Instrument readouts:** `#0A0A0A`, with `#4FD27A` for live, `#E7B84A` for waiting and `#FF5A43` for unavailable.

## Motion: three primitives only

Every animation on the site is one of these. No others.

1. **The turn.** The cover opening and any page-to-page transition. Scroll-driven on the cover; ease in-out; the camera falls into the page and hands off to HTML.
2. **The ink.** A red stroke drawn from a claim to its note (about 700 ms, `cubic-bezier(.6,0,.2,1)`), and the editor's strike-through, which shares the same slightly irregular pen character. The note fades in over the stroke's last 200 ms, as the line reaches it; where there's no line (below 900 px) it fades in over 200 ms at once.
3. **The stamp.** Verdicts (`[CITATION NEEDED]`, `[CORRECTED]`, `✓ SUPPORTED`) land with a short overshoot (about 450 ms), rotated a few degrees.

All three switch off under `prefers-reduced-motion` and show their end state instantly.

## Voice

Somebody explaining their work to another engineer, plainly. Contractions, first person, specific nouns ("a row-locked booking transaction", not "robust backend services"). Short paragraphs. Confident about what was built; limits stated once, in the Author's Note, without apology.

Banned: leverage, robust, seamless, elevate, delve, unlock, empower, journey, passionate, "at the intersection of", "end-to-end".

## Never

- A loading screen, scroll hijacking that traps the reader, or a custom cursor.
- Content that can only be reached by playing. Every piece of evidence is also plain HTML.
- Invented data presented as real. Simulated demos say so on the page.
- Copyrighted characters, artwork or quotes.
- Component-library look-alikes (spotlight cards, gradient blobs, particle backgrounds).

## Polish backlog (Phase 4 Stage 7, one item at a time, compared against the prototype)

1. **The book as a made object.** A modern cloth-bound hardback, not a fantasy book: rounded spine; boards slightly thicker than the page block, with a small overhang; a fine woven cloth texture on the cover (normal map plus roughness); the title foil-stamped, catching light as the book tilts, and the red dot debossed into the board; head and tail bands at the spine; page edges stained the editor's red; a ribbon bookmark that swings a little as the cover opens; the cover bends slightly as it opens instead of swinging as a rigid board; warmer, softer light and a real contact shadow. The still cover is regenerated from the new scene afterwards.
2. **The surface.** A surface for the book to rest on in place of the flat gradient, such as a dark desk or a linen cloth with subtle grain and the book's contact shadow. It must not compete with the book: if anyone's eye goes to the surface first, it's too much.
3. **Paper.** A faint paper texture on the reading pages: invisible at a glance, noticeable only up close. It must not reduce text contrast, move, or cost anything measurable.
4. **One pen.** The footnote ink line and the editor's strike-through share one hand-drawn stroke style: a slightly irregular, pen-like line with varying width. Same timing as now.
5. **The page turn between chapters.** At the end of each chapter the reader can drag the bottom-right corner of the page to turn to the next chapter. Only a deliberate drag turns the page; the corner may lift slightly as the pointer nears it, but hovering never turns a page. The text stays real HTML: the turn snapshots the current page, curls the snapshot over (a page-curl effect, no cloth physics) and reveals the real next page underneath, with no visible swap. Released before halfway, the page falls back; past halfway, it completes. On phones a horizontal swipe from the right edge turns the page without fighting vertical scrolling; if that can't be made reliable, tapping the link gives a quick automatic turn. "Turn the page →" stays a plain link for keyboard, screen readers and reduced motion, and navigates normally. The cover is not part of this.

6. **Chapters as pages in a setting.** *(Revised 2026-12-03: every reading page now rests on the cover's desk; see "One surface" below. The scenes described here are gone.)* Each chapter's text sits on a visible sheet of paper (edges, soft shadow, faint texture) placed in that chapter's own scene, built from its real evidence: Apeiron on a dark workbench from the rig photo, SessionBook in a terminal-lit setting from the test recording, Syncareer on a daylight desk with its screens. The scene shows at the edges and fades toward the sheet, and never lowers text contrast. Optional: a slight scroll-speed difference between scene and sheet, off under reduced motion. On phones the sheet fills the screen and the scene becomes a thin band at the top. Scene images are compressed and load after the text. Chapter One first, shown to Stephen before the others.
7. **Chapter marks and the contents overlay.** A small SVG emblem per chapter in the running head (clamp, lock, citation mark). Clicking the book title opens the contents as an overlay: each entry with its emblem, a thumbnail of its scene, its page number and one line. One level only.

Decided (Stephen, 2026-12-03):
- **Order:** 1 → 2 → 3 → 6 → 7 → 4 → 5. Paper (3) comes right before the sheet (6) so it's built once; the page turn (5) comes last because it curls the item 6 sheet.
- **The book title** stays a link to `/contents/`; with JavaScript it opens the overlay instead.
- **One surface (item 6; revised 2026-12-03):** every reading page (the three chapters and About the Author) is the same sheet resting on the desk, the cloth surface from item 2 that the cover lies on, in light and dark. The per-chapter evidence scenes read as near-black and broke the book into separate rooms, so they're gone; the evidence itself stays in each chapter. `tests/sheet-consistency.test.mjs` checks that the surface (the page's background on wide screens, the band above the sheet on phones) is identical on every chapter and About.
- **The evidence print (2026-12-03):** each chapter has a small photo print of one piece of its own evidence lying on the desk left of the sheet: 180 px wide with an 8 px white border (dimmed in dark mode), a soft shadow away from the lamp, rotated −4°, 200 px below the sheet's top, with 30% of it tucked under the sheet's left edge so it sits beneath the sheet. Chapter One shows the rig photo, Chapter Two the last frame of the concurrency test, Chapter Three Syncareer's home screen, each a 4:3 crop (`print` in the chapter's frontmatter). It links where the chapter's figure does, with descriptive link text, and has the site's focus ring. Shown only from 1340 px, where its visible part fits on the desk; hidden below, and About the Author has none. Size, angle, position, border and shadow are `--print-*` tokens, the same on every chapter; only the image differs (`tests/sheet-consistency.test.mjs`).
- **The sheet (item 6, Chapter One, 2026-12-03):** 1040 px wide on wide screens, about 200 px of desk each side, fading to the desk's edge colour beside the sheet; inside it the page is laid out as on a 1040 px screen. On phones the desk is a 120 px band at the top of the page, not sticky. Dark mode: the dark desk, and the sheet gets a hairline edge so it doesn't melt into it.
- **Marks and the contents overlay (item 7):** each chapter's mark (clamp, lock, citation mark; `src/components/book/Emblem.astro`) sits first in the running head's section, at 18 px, on a 24-unit grid with a 1.5 stroke, in ink with one red accent. The overlay is a native modal dialog listing exactly what `/contents/` lists (`src/lib/contents.ts`), each entry with its mark, a 3:2 swatch of the desk it rests on (the same for every entry), its page number and one line. It opens and closes at once (it isn't one of the three motion primitives). Without JavaScript, or on a modified click, the book title is a link to `/contents/`; `/contents/` has no overlay.
- **The book (item 1; revised 2026-12-03):** no head and tail bands. The red-stained page edges show on a close look as a fine band at the first page's head, tail and fore edge. Every texture is 1024 px or less on its long side, except the cover's front face (its printed artwork and the foil's mask), which is 2048 on desktop because at 1024 the foil title measured 17% less sharp on a 2× screen; phones get 1024 there too. The textures are drawn in code, so none of them is downloaded; on the GPU they total 39.1 MB on desktop and 16.6 MB on phones (before: 32.0 MB everywhere).
- **Paper grain (item 3; revised 2026-12-03):** strict zero. The grain is two small SVGs in `public/textures/`; the CSS only references them, off by default, and BookLayout marks the page `grain` two frames after its first paint, so the first paint has no grain to load or draw. Without JavaScript the paper is plain.
- **One pen (item 4):** the footnote ink line and the editor's strike-through are both drawn by `src/lib/pen.ts`: a filled, variable-width stroke that lands a touch thin, wavers in pressure and a slow sideways wander, and tapers as the pen lifts, seeded so the same mark always gets the same hand. One pen, two nibs: the ink line's average width is the margin rule's (1.5 px), the strike's 3.5 px, with the irregularity scaled to the nib. Timing unchanged (ink 700 ms, strike 600 ms), both now on the exact `cubic-bezier(.6,0,.2,1)`. Without JavaScript the strike is still the plain `<del>` line-through.
- **The page turn (item 5):** between chapters only (Apeiron → SessionBook → Syncareer; not to the Epilogue, not the cover). With a mouse or pen, at a chapter's end, the screen's bottom-right corner lifts a little on approach and turns only when dragged; released past halfway it completes, before it falls back (`src/lib/turn.ts`, a flat fold shaded as a curl, no physics, the turn's ease in-out). Underneath is the real next chapter, loaded into a hidden frame near the chapter's end; that frame sends no analytics. The current page stays live HTML throughout; nothing is rasterised. Phones: an edge swipe would fight iOS's forward and Android's back gestures, so tapping "Turn the page" gives a quick automatic turn. Keyboard, screen readers, mouse clicks, reduced motion and no JavaScript: a plain link. Page to page, the browser holds the old page's picture until the new one has painted, then cuts (cross-document view transition, no animation, an 80 ms hold), so the swap at the end of a turn isn't seen. To make that reliable, the desk is drawn on wide screens as the page's fixed root background rather than a separate fixed layer, so it never arrives a frame late.

Consistency for items 6 and 7:
- **Identical on every chapter:** the sheet (size, position, edges, shadow, texture), the type and its sizes, the running head and page number, the margin and its red rule, the footnote system, the Author's Note box, the palette and the three motion primitives. Nothing about the sheet varies by chapter.
- **Identical on every chapter and About:** the surface the sheet rests on (the desk).
- **Identical on every chapter:** the evidence print's size, angle, position, border and shadow; only its image varies.
- **Only the emblem varies**, under one shared treatment. Emblems: one stroke width, one size, ink with red as the only accent, one position in the running head. Contents thumbnails: one swatch of the desk, one crop ratio.
- **Checks:** one side-by-side image of all three chapters plus About, at both sizes, in the PR (squinting, they look like pages of one book); a test that the sheet's computed styles and the page structure are identical across chapters apart from the emblem, and that the surface is identical across the chapters and About.

Rules for every item:
- One item per branch and draft PR into `redesign/reliable-narrator`, approved before the next starts.
- Screenshots before and after at 1440×900 and 390×844 (the cover also at scroll progress 0, 0.35, 0.7 and 0.95), side by side in the PR.
- If it isn't clearly better, the PR says so and recommends reverting it.
- Budgets re-measured after every item: cover island under 220 KB gzipped, LCP under 2.5 s throttled, 60 fps on the cover open, Lighthouse accessibility 100.
- Palette, type, structure and the three core moments stay locked; every fallback (no WebGL, reduced motion, no JavaScript) still works.
- Textures and images are generated in code or by a script in the repo, never downloaded: 1024 px at most, compressed.
