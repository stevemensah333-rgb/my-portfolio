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
- **Apeiron was a team project. Stephen's part was the software.** Every place Apeiron appears must keep this true; the 3D or canvas rig is "the system my software runs on". Don't state the team's size: the certificate names the team, not how many were in it.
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

Claims come in two tiers.

**Tier 1: chapter text, footnotes, and every claim the Epilogue's editor supports.** Every Tier 1 claim needs evidence a stranger can check in one click: a live product, a repository link pinned to a file, a photo, a recording, a certificate, or a screenshot. Needed Tier 1 evidence blocks launch.

**Tier 2: About the Author's credentials and experience.** Stated like a résumé. Link evidence where it's available; where it isn't, show nothing, no placeholder. Tier 2 never blocks launch. In the inventory a Tier 2 claim has the verdict `stated` and names its line on `/author/`; the Epilogue's editor gives it a neutral reply, "Stated on the author page", with a link to that line. Tier 2 claims are: AmaliTech, Ashesi student, library assistant, IEEE ambassador, DataCamp Donates, Arm Engage, IELTS, Koranco Farms.

- The evidence inventory lives in `src/content/` as data, not prose. Chapters, footnotes and the Epilogue's editor rules all read from it.
- **The Epilogue's editor rules must only "support" a claim that the inventory supports.** Adding a supported rule without evidence is a bug. A Tier 2 claim is never "supported" unless its evidence is in; until then it is `stated`.
- Evidence can be marked `optional`: worth adding, but the claim stands without it. Optional evidence never blocks launch and isn't shown while it's needed.
- Limits and caveats live in each chapter's **Author's Note**, stated once, plainly. They never appear on the cover or in the hero.
- Tier 1 placeholders are allowed during development but must be labelled ("Photo needed: …") and are a launch blocker. The résumé in the Ending, on every page, counts as Tier 1.
- `npm run launch-check` lists everything that still blocks launch.
- Simulated data is allowed only inside demos and must say so on the page.
- Never invent a number, quote, client, date, metric or deployment.

### Current inventory (keep in sync with `src/content/`)

| Claim | Evidence | Status |
|---|---|---|
| Apeiron: energy monitor on real hardware that never shows a reading it didn't take | `github.com/stevemensah333-rgb/current` (API, SQLite, simulator, hardware contract, tests) · Xanix Challenge 2026: second of 16 teams, GH₵10,000 team award (certificate) · rig photo · Stephen: software | Tier 1, supported by the repo, certificate and rig photo. Optional, not blocking: a 30–60 s clip, the ESP32 sketch in the repo. Copy vs code on 230 V to resolve |
| SessionBook: booking backend a voice agent can't double-book | `github.com/stevemensah333-rgb/sessionbook` (row-locked transaction, Alembic) · terminal recording of the concurrency test | Tier 1, supported by the lock and UNIQUE (Stage 3). Concurrency test, migrations and phone reprompt merged (`550c8bd`). The test's terminal recording is in (2026-12-03): 2 passed in 0.43 s against PostgreSQL |
| Syncareer: career platform whose AI must cite evidence for every CV bullet | `syncareer.me`, repo, screenshots, a US$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship (confirmation letter, signature covered), more than 80 sign-ups (user list cropped to its count: 89 accounts, one mine), no sustained use | Citation gate checked (Stage 3). Grant letter and sign-up count in (Stage 4) |
| AmaliTech software engineer intern | Résumé: FastAPI + JWT backend, team of 5 | Tier 2. Completion letter and reference listed as wanted (`amalitech-completion`, `amalitech-reference`) |
| Koranco Farms (Ashesi Innovation Lab) | Résumé · named with permission | Tier 2. Screenshots pending the client's written OK, and shown with workers' names blurred even then; possible Chapter Four after launch |
| Credentials | Xanix 2nd place, Dean's List, IELTS 8.0, SAT 1520, Royal Commonwealth Essay Gold, Ashesi Arm Engage club, IEEE ambassador, DataCamp Donates coordinator (35+ learners) | About the Author only. Xanix, Dean's List, SAT and Commonwealth have their documents (supported); IELTS, Arm Engage, IEEE and DataCamp are Tier 2 |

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
