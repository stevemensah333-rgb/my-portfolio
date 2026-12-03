# Reference

## `prototype.html`

The approved baseline for the **A Reliable Narrator** redesign. It is a single, self-contained HTML file from Phase 2: open it directly in a browser. When building a page, compare against it at 1440×900 and 390×844 (`npm run screens -- <url>`).

It is a prototype, not production code:

- It loads **Three.js 0.149.0 from jsDelivr** (`cdn.jsdelivr.net`) and **fonts from Google Fonts** (Bodoni Moda, Literata, JetBrains Mono, Schibsted Grotesk). Both need a network connection; offline, the cover falls back to a static book and text falls back to system fonts.
- Sensor readings in the rig are simulated, and placeholders ("Photo needed: …", "Recording needed: …") mark evidence still to be collected.
- The production site pins its own Three.js version as a lazy island (see `AGENTS.md` §6). Do not copy the CDN script tag.

Where the prototype and `AGENTS.md` disagree, `AGENTS.md` wins.

## Figma storyboard

https://www.figma.com/design/HTceH2EUmfieRrvO5U2NxR
