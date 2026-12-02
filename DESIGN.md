# DESIGN.md — the book

The site is a printed book that you can check. Every design decision has to pass one test: **does this feel like a carefully made book whose claims hold up?** Reference: `docs/reference/prototype.html`.

## Locked (do not change without Stephen's approval)

- **Palette:** ink `#121212`, paper `#F3F2EE`, editor's red `#E0301E` (`#D42C1A` on paper for contrast). Dark mode: paper `#191816`, ink `#ECE9E1`, red `#FF5A43`. Green `#1F7A3A` / `#4FD27A` only for "supported" and live sensor state.
- **Type:** Bodoni Moda (display, italic 900), Literata (reading text), JetBrains Mono (data, readouts, running heads), Schibsted Grotesk (buttons and UI labels).
- **Structure:** cover → prologue → chapters → epilogue → ending.
- **The three core moments:** the book opening, the clamp coming off the wire, the editor refusing a claim.

## Page anatomy

- **Running head** at the top of every reading page: book title left, section centre, page number right, in JetBrains Mono, muted, over a hairline rule.
- **Two columns** on wide screens: text left (about 60 characters a line), margin right behind a 1.5 px red rule. Margin notes open there.
- Below 900 px the margin moves under the text and the ink line is hidden.
- Chapter titles in Bodoni italic 900, set large. Body text 17–20 px Literata.

## Motion: three primitives only

Every animation on the site is one of these. No others.

1. **The turn.** The cover opening and any page-to-page transition. Scroll-driven on the cover; ease in-out; the camera falls into the page and hands off to HTML.
2. **The ink.** A red stroke drawn from a claim to its note (about 700 ms, `cubic-bezier(.6,0,.2,1)`), and the editor's strike-through, which shares the same slightly irregular pen character.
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

## Polish backlog (Phase 4, one item at a time, compared against the prototype)

1. **The 3D book:** rounded spine, slight bend of the cover as it opens, paper grain, warmer softer light, real contact shadow.
2. **The cover background:** a surface for the book to rest on (desk or cloth) with subtle grain, instead of the flat gradient.
3. **Paper texture** on reading pages, faint enough to stay invisible at a glance.
4. **One pen:** the footnote ink and the strike-through share one hand-drawn stroke style.

Each item ships alone, with before and after screenshots. If it isn't clearly better, it's reverted.
