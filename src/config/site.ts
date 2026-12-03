/**
 * Site facts — the single source.
 *
 * Anything that appears on more than one page lives here: the name, the
 * email and the external links. Pages compose their own titles and
 * descriptions; the social cards are in public/og/, drawn by
 * scripts/make-og-images.mjs.
 *
 * The résumé is not a link here. The PDF in the old site was out of date,
 * so the résumé is the evidence item `resume-current` (status `needed`
 * until the new PDF arrives): the Ending and About the Author read it from
 * the inventory and show a labelled placeholder while it is needed.
 */

export const SITE = {
  name: 'Stephen Mensah',
  /** Short role line, used in structured data. */
  role: 'Software engineer',
  email: 'stevemensah333@gmail.com',
} as const;

export const PUBLIC_LINKS = {
  github: 'https://github.com/stevemensah333-rgb',
  linkedin: 'https://www.linkedin.com/in/stephen-mensah-867538348/',
} as const;

/** Every social card is drawn at exactly this size. */
export const SOCIAL_IMAGE = {
  width: 1200,
  height: 630,
} as const;

/** The home page's card: the closed cover with the title. */
export const DEFAULT_SOCIAL_IMAGE = {
  src: '/og/home.png',
  alt: 'The cover of A Reliable Narrator, a book by Stephen Mensah.',
} as const;
