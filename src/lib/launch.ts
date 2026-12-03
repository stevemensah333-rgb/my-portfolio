/**
 * Launch blockers (AGENTS.md §5).
 *
 * During development a claim may be `pending` and evidence may be
 * `needed`. Neither may reach the public site: the production build
 * fails while any claim is pending, or while any evidence that a public
 * page cites is still needed.
 *
 * "Cited by a public page" means referenced by a chapter (its evidence
 * list or a footnote) or by an inventory claim (claims surface through
 * footnotes and the Epilogue's editor). Evidence nothing cites is not a
 * blocker.
 *
 * Pure and dependency-free, so BookLayout (with real collection data)
 * and tests/launch.test.mjs (under plain Node) run the same code.
 */

export interface LaunchEvidence {
  id: string;
  status: 'available' | 'needed';
  need?: string;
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

/** Launch mode: Vercel production builds, or `LAUNCH_CHECK=1` (npm run launch-check). */
export function isLaunchBuild(env: Record<string, string | undefined>): boolean {
  return env.LAUNCH_CHECK === '1' || env.VERCEL_ENV === 'production';
}

/** Every reason the site cannot launch yet. Empty means it can. */
export function findLaunchBlockers(
  evidence: LaunchEvidence[],
  claims: LaunchClaim[],
  chapters: LaunchChapter[],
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
    for (const id of claim.evidence) cite(id, `claim ${claim.id}`);
  }

  for (const item of evidence) {
    const users = citedBy.get(item.id);
    if (item.status === 'needed' && users) {
      blockers.push(`evidence "${item.id}" is still needed (${item.need ?? 'no note'}); cited by ${[...new Set(users)].join(', ')}`);
    }
  }

  return blockers;
}
