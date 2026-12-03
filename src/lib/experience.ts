/**
 * Experience, written once for the two pages that show it:
 *
 *   /author/   — every line, with its evidence (About the Author)
 *   /          — "The author, so far": only lines with a `sofar`, one
 *                line each, linking to their entry on /author/
 *
 * Each line names the inventory claim it makes. The library role has no
 * `sofar`, so it stays on /author/ only.
 */

export interface ExperienceLine {
  /** The inventory claim this line makes. */
  claim: string;
  /** Its anchor on /author/. */
  id: string;
  title: string;
  when: string;
  text?: string;
  /** Evidence shown on /author/ as a figure-sized slot rather than an inline line. */
  slots?: string[];
  /** "The author, so far": the organisation, and one line on what I built. */
  sofar?: { org: string; built: string };
}

export const experience: ExperienceLine[] = [
  {
    claim: 'amalitech',
    id: 'amalitech',
    title: 'Software engineer intern, AmaliTech',
    when: 'Aug–Sep 2026',
    text: 'A FastAPI backend with JWT authentication for a mentor-matching MVP, in a team of five.',
    sofar: {
      org: 'AmaliTech',
      built: 'Software engineer intern. A FastAPI backend with JWT authentication for a mentor-matching MVP, in a team of five.',
    },
  },
  {
    claim: 'koranco',
    id: 'innovation-lab',
    title: 'Ashesi Center for Entrepreneurship, Applied Innovation Lab',
    when: 'Jul–Sep 2026',
    text: 'Offline-first farm management software for Koranco Farms, with custom authentication and role-based access, in FastAPI and PostgreSQL.',
    slots: ['koranco-screenshots'],
    sofar: {
      org: 'Ashesi Applied Innovation Lab',
      built: 'Offline-first farm management software for Koranco Farms, in FastAPI and PostgreSQL.',
    },
  },
  {
    claim: 'library-assistant',
    id: 'library',
    title: 'Student assistant, Ashesi University library',
    when: 'Feb–May 2026',
  },
];

/** The words of the Koranco line its footnote hangs from, once the screenshots are available. */
export const KORANCO_CLAIM_WORDS = 'farm management software for Koranco Farms';
