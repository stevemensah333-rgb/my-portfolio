# AGENTS.md — A Reliable Narrator

This file is the source of truth for Stephen Mensah's portfolio. Read it and `DESIGN.md` before changing anything. Archived documents in `docs/archive/` describe an older design ("the bench") and carry no authority.

## 1. The concept

The portfolio is a book: **A Reliable Narrator**. Every claim on the site carries a footnote, and every footnote opens real evidence. The visitor is the reader and the reviewer. The site's argument: *I build systems that don't make things up.*

The reference implementation of the experience is `docs/reference/prototype.html` (open it in a browser). The Figma storyboard is linked in `docs/reference/README.md`. When the prototype and this file disagree, this file wins; when the prototype and a new idea disagree, the prototype wins unless Stephen approves the change.

## 2. Audience and goal

- **Primary readers:** people hiring for remote software roles and internships, including teams building AI products and teams doing embedded or hardware-adjacent work.
- **Goal:** within 30 seconds a reader knows who Stephen is, has checked at least one claim, and can find his email.
- **Primary action:** email Stephen. The address is visible on every page, works without JavaScript, and has a Copy button.

## 3. Positioning (exact wording)

Hero line: **"Software engineer moving into embedded systems. I build systems that don't make things up, from live sensor data to an AI assistant."**

Rules:
- Stephen is a second-year Computer Science student at Ashesi University. Never call him senior, lead, expert, an ML engineer, an AI researcher, or imply years of professional experience.
- "Moving into embedded systems" is the honest framing. Never claim he designs hardware.
- **Apeiron was a team of four. Stephen's part was the software.** Every place Apeiron appears must keep this true; the 3D or canvas rig is "the system my software runs on".
- Do not mention the Utilyze internship until Stephen confirms it is signed.

## 4. Information architecture

| Part | Route | Content |
|---|---|---|
| Cover + Prologue | `/` | WebGL book cover that opens on scroll, then the hero line with footnotes 1–3 and margin notes |
| The author, so far | `/#author-so-far` | Two experience lines, AmaliTech and Ashesi Applied Innovation Lab (naming Koranco Farms), each with dates and what I built, linking to its entry on About the Author. The library role stays on `/author/` only. The Koranco line gets footnote 4 once its screenshots are available |
| Chapter One | `/chapters/apeiron/` | Apeiron: "Unavailable, not zero." Interactive clamp rig, evidence, Author's Note |
| Chapter Two | `/chapters/sessionbook/` | SessionBook: booking backend a voice agent can't double-book |
| Chapter Three | `/chapters/syncareer/` | Syncareer: citation-gated CV assistant, a US$500 Demand Validation Grant, honest post-mortem |
| About the Author | `/author/` | Experience (AmaliTech, Ashesi Applied Innovation Lab, the library), credentials, clubs |
| Epilogue | `/#epilogue` | "Write the next line." The editor refuses unsupported claims |
| Ending | every page footer + `/#end` | "The next chapter is not written yet." Email, GitHub, LinkedIn, résumé |

Koranco Farms can be named (approved 2026-12-03). It appears as experience under About the Author and in “The author, so far”. Screenshots of the app are pending the client's written permission to show them. A Chapter Four on it is possible after launch.

**URL commitments:** keep `/work/syncareer/`, `/work/sessionbook/`, `/work/koranco/`, `/work/`, `/lab/`, `/profile/`, `/about`, `/contact`, `/case-study` resolving, as redirects to their nearest new page.

## 5. Evidence policy

Every claim needs evidence a stranger can check in one click: a live product, a repository link pinned to a file, a photo, a recording, a certificate, or a screenshot.

- The evidence inventory lives in `src/content/` as data, not prose. Chapters, footnotes and the Epilogue's editor rules all read from it.
- **The Epilogue's editor rules must only "support" a claim that the inventory supports.** Adding a supported rule without evidence is a bug.
- Limits and caveats live in each chapter's **Author's Note**, stated once, plainly. They never appear on the cover or in the hero.
- Placeholders are allowed during development but must be labelled ("Photo needed: …") and are a launch blocker.
- Simulated data is allowed only inside demos and must say so on the page.
- Never invent a number, quote, client, date, metric or deployment.

### Current inventory (keep in sync with `src/content/`)

| Claim | Evidence | Status |
|---|---|---|
| Apeiron: energy monitor on real hardware that never shows a reading it didn't take | `github.com/stevemensah333-rgb/current` (API, SQLite, simulator, hardware contract, tests) · Xanix Challenge 2026: second of 16 teams, GH₵10,000 team award (certificate) · rig photo · team of 4 · Stephen: software | Repo checked (Stage 3). Certificate and rig photo in (Stage 4). Need: a record of the team of four (the certificate names the team, not its size), 30–60 s clip, ESP32 sketch in repo; copy vs code on 230 V to resolve |
| SessionBook: booking backend a voice agent can't double-book | `github.com/stevemensah333-rgb/sessionbook` (row-locked transaction, Alembic) | Lock and UNIQUE checked (Stage 3). Concurrency test, migrations and phone reprompt merged (`550c8bd`). Need: the test's recording, one recorded call |
| Syncareer: career platform whose AI must cite evidence for every CV bullet | `syncareer.me`, repo, screenshots, a US$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship (confirmation letter, signature covered), more than 80 sign-ups (user list cropped to its count: 89 accounts, one mine), no sustained use | Citation gate checked (Stage 3). Grant letter and sign-up count in (Stage 4) |
| AmaliTech software engineer intern | Résumé: FastAPI + JWT backend, team of 5 | Experience only. Completion letter and reference listed as needed (`amalitech-completion`, `amalitech-reference`); they don't block launch, since experience lines need no footnote |
| Koranco Farms (Ashesi Innovation Lab) | Résumé · named with permission | Screenshots pending the client's written OK, and shown with workers' names blurred even then; possible Chapter Four after launch |
| Credentials | Xanix 2nd place, Dean's List, IELTS 8.0, SAT 1520, WASSCE 7 A's and a B, Royal Commonwealth Essay Gold, Ashesi Arm Engage club, IEEE ambassador, DataCamp Donates coordinator (35+ learners) | About the Author only |

## 6. Technical decisions

- **Astro, static output.** No framework switch.
- **Content collections** for chapters and footnotes (`src/content/chapters/*.md(x)` with a Zod schema). Adding a chapter means adding one file.
- **Three.js** for the cover only, pinned to an exact version, loaded as a lazy island after the first text is painted. GSAP is allowed for timelines. No component libraries, particle kits or smooth-scroll libraries.
- **Canvas 2D** for the rig and the editor's pen.
- **Images** through `astro:assets`. No hand-made size variants.
- **Progressive enhancement:** without JavaScript or WebGL, the cover is a static image and every footnote is an ordinary footnote at the bottom of the page. With `prefers-reduced-motion`, no camera moves and no scroll-driven animation.

### Budgets

- First readable text visible before any WebGL work starts. No loading screen, ever.
- LCP under 2.5 s on a mid-range Android phone over 4G.
- Cover island JavaScript (including Three.js) under 220 KB gzipped. 3D models under 1.5 MB, Draco/Meshopt compressed.
- Lighthouse accessibility 100. All controls reachable by keyboard; targets at least 44 px.

## 7. How to work in this repo

- Plan before code. One stage per pull request; never merge to `main` without Stephen's approval.
- After any visual change, take Playwright screenshots at 1440×900 and 390×844 and compare them with `docs/reference/prototype.html`. If a change is not clearly better, revert it.
- Keep `main` deployable. The old site stays live until the new one passes Phase 5 testing.
- Run `npm run check`, `npm run build` and `npm test` before every commit.
- Never commit secrets, unredacted personal documents, or files from `source-material/`.
