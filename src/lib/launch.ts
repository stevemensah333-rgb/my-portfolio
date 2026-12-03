/**
 * Launch blockers (AGENTS.md §5).
 *
 * During development a claim may be `pending` and evidence may be
 * `needed`. Neither may reach the public site: the production build
 * fails while any claim is pending, or while any evidence that a public
 * page cites is still needed.
 *
 * "Cited by a public page" means referenced by a chapter (its evidence
 * list or a footnote), by an inventory claim (claims surface through
 * footnotes and the Epilogue's editor), or by a part of every page (the
 * Ending's résumé). Evidence nothing cites is not a blocker.
 *
 * Two exceptions (AGENTS.md §5): Tier 2 claims (verdict "stated", About
 * the Author) never block, and neither does their evidence unless a
 * Tier 1 citation also uses it; evidence marked `optional` never blocks.
 *
 * Pure and dependency-free, so BookLayout (with real collection data)
 * and tests/launch.test.mjs (under plain Node) run the same code.
 */

export interface LaunchEvidence {
  id: string;
  status: 'available' | 'needed';
  need?: string;
  /** Worth adding, but nothing rests on it: never a blocker. */
  optional?: boolean;
}

export interface LaunchClaim {
  id: string;
  verdict: string;
  evidence: string[];
}

export interface LaunchChapter {
  id: string;
  evidence: string[];
  footnotes: { evidence: string[] }[];
}

/** A part of the site outside the chapters that shows evidence, e.g. the Ending. */
export interface LaunchPart {
  id: string;
  evidence: string[];
}

/** Launch mode: Vercel production builds, or `LAUNCH_CHECK=1` (npm run launch-check). */
export function isLaunchBuild(env: Record<string, string | undefined>): boolean {
  return env.LAUNCH_CHECK === '1' || env.VERCEL_ENV === 'production';
}

/** Every reason the site cannot launch yet. Empty means it can. */
export function findLaunchBlockers(
  evidence: LaunchEvidence[],
  claims: LaunchClaim[],
  chapters: LaunchChapter[],
  parts: LaunchPart[] = [],
): string[] {
  const blockers: string[] = [];

  for (const claim of claims) {
    if (claim.verdict === 'pending') blockers.push(`claim "${claim.id}" is still pending`);
  }

  const citedBy = new Map<string, string[]>();
  const cite = (id: string, by: string) => citedBy.set(id, [...(citedBy.get(id) ?? []), by]);
  for (const chapter of chapters) {
    for (const id of chapter.evidence) cite(id, `chapter ${chapter.id}`);
    chapter.footnotes.forEach((footnote, index) => {
      for (const id of footnote.evidence) cite(id, `chapter ${chapter.id} footnote ${index + 1}`);
    });
  }
  for (const claim of claims) {
    if (claim.verdict === 'stated') continue; // Tier 2
    for (const id of claim.evidence) cite(id, `claim ${claim.id}`);
  }
  for (const part of parts) {
    for (const id of part.evidence) cite(id, `the ${part.id}`);
  }

  for (const item of evidence) {
    const users = citedBy.get(item.id);
    if (item.status === 'needed' && !item.optional && users) {
      blockers.push(`evidence "${item.id}" is still needed (${item.need ?? 'no note'}); cited by ${[...new Set(users)].join(', ')}`);
    }
  }

  return blockers;
}
