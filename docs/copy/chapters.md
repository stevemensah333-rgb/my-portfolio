# Chapter copy — final for Stage 3

Footnote markers are written as `[fn X.Y → target]`. Each becomes a numbered footnote whose note links to the target. Every target must exist in the evidence collection; add it with status `needed` if it doesn't, and verify it against the repository where the note says so.

---

## Chapter One — Apeiron

- **slug:** apeiron
- **title:** Unavailable, not zero.
- **oneLine:** An energy monitor whose software never shows a reading it didn't take.

The Xanix hackathon ran for seven weeks under one theme: power without certainty. Our team took one idea to it: clamp a current sensor around a home's live wire and show where the electricity goes. The team wired an SCT-013 clamp through an ADS1115 converter into an ESP32. My part was everything after a reading leaves the board.

I wrote the base the hardware reports to: an authenticated local API that takes timestamped readings in, a SQLite store that keeps them, and the dashboard that shows them. A simulator sends readings through the same ingestion contract as the hardware, so the software could be built and tested before every wire was in place. [fn 1.1 → `github.com/stevemensah333-rgb/current`: server, simulator, tests]

The contract is strict about meaning. Current is current, not watts. The core never assumes 230 V to turn current into watts. Where the appliance pipeline needs watts from current alone, it estimates them with 230 V, and the dashboard labels that number estimated. [fn 1.2 → `docs/HARDWARE-CONTRACT.md` in the `current` repo]

The rule I cared about most was small. When a channel goes quiet for at least 15 seconds (longer for sensors that report slowly), the screen says "unavailable". It doesn't show zero. Zero is a claim that nothing is drawing power. Silence only means we don't know. [fn 1.3 → the staleness check in the `current` source; verify the 15 s value and link the exact lines] Try it in the figure: drag the clamp off the wire.

We placed second of 16 teams, with a GH₵10,000 team award. [fn 1.4 → Xanix certificate]

**Author's note:** The hardware was built by the team; my part was the software. The rig ran for the hackathon demo, not in a home over weeks. An appliance-recognition pipeline was added after the hackathon; its accuracy on real homes hasn’t been measured. The clamp rig in Fig. 1.1 uses simulated readings. Fig. 1.2 is a photo of the real rig.

**Figure slot:** the interactive clamp rig (built in Stage 4). Until then, a labelled placeholder. Photo slot: "Photo needed: the real wired rig".

---

## Chapter Two — SessionBook

- **slug:** sessionbook
- **title:** The agent asks. The backend decides.
- **oneLine:** A booking backend a voice agent can't double-book.

A voice agent is good at conversation and bad at being certain. So in SessionBook the agent knows nothing about schedules. When a caller asks for Friday at nine, the agent calls my backend's endpoints as tools: what's today's date, which slots are open, book this one. The backend owns every fact. [fn 2.1 → `github.com/stevemensah333-rgb/sessionbook`, `app/routers/tools.py`]

The hard case is two callers wanting the same slot at the same moment. The booking runs in one transaction that locks the slot's row, and a unique constraint on the booked slot backs the lock up if it's ever bypassed. One caller gets the slot and a confirmation code. The other is told the slot is gone and asked for another time. [fn 2.2 → `app/services/booking_service.py`, the `with_for_update()` line] [fn 2.3 → the concurrency test and its recorded run: evidence `needed` until it exists]

Two smaller decisions matter just as much on a phone line. Every time is stored in UTC and only turned into the provider's local time when it's spoken. And most responses carry a sentence written to be read aloud, beside the raw data, because the reader is a voice, not a screen. [fn 2.4 → `app/schemas.py`, `spoken_confirmation`]

Input transcribed from speech, like a phone number, is validated loosely on purpose. A strict rejection is invisible to the agent, and it would tell the caller the system is broken when it should just ask again.

**Author's note:** A personal project, run locally behind a tunnel, not deployed publicly. The double-booking guarantee is shown by a concurrency test rather than a recorded phone call.

**Figure slot:** a short terminal recording of the concurrency test passing (evidence `needed`). Until it exists, a labelled placeholder.

---

## Chapter Three — Syncareer

- **slug:** syncareer
- **title:** No source, no bullet.
- **oneLine:** A career platform whose AI assistant has to cite evidence for every CV bullet, and an honest account of why it didn't last.

Syncareer was a career platform for African students: a saved opportunity, the tailored CV and the interview prep in one application. I built the product and its application layer with AI-assisted development tools, and pitched it for a US$500 Demand Validation Grant from the Ashesi Center for Entrepreneurship, which it won. [fn 3.1 → syncareer.me and `github.com/stevemensah333-rgb/syncareer`] [fn 3.2 → the grant's confirmation letter, signature covered]

Its CV assistant had a problem I didn't see at first. It was given a bullet and nothing else, so it wrote fluent, confident lines that read like evidence and traced back to nothing. The model wasn't the bug. The contract was.

So I rebuilt the request and the response. The assistant now receives an allowlisted set of context items, each with an id and its source: the job's requirements and the student's real evidence. Its answer is a proposal, not an edit. The server parses it, checks that it cites at least one requirement and one piece of evidence it was actually given, and refuses anything that doesn't. Nothing is applied automatically. The student decides. [fn 3.3 → the validation code in the `syncareer` repo; verify and link the exact lines]

It didn't last. More than 80 people signed up [fn 3.4 → the user list, cropped to its count], and almost none came back. Looking back, the product wasn't the main problem. I never marketed it, so students arrived once and had no reason to return. And the career space is crowded with startups chasing the same students. The site is still up, but I've paused the project.

**Author's note:** The citation contract is in the source but was never redeployed to the live site, and the live assistant's accuracy was never measured.

**Figure slot:** the three existing product screenshots, moved to `src/assets/` and served through `astro:assets`.
