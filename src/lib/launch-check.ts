/**
 * Runs the launch check (src/lib/launch.ts) against the real content
 * collections. Called from BookLayout, so it runs while any public page
 * is built; the result is cached, so it runs once per build.
 *
 * It only acts in a production build in launch mode: Vercel production
 * (VERCEL_ENV=production, i.e. a deploy of `main`) or LAUNCH_CHECK=1.
 * Development, CI and preview deploys may carry pending claims.
 */
import { getCollection } from 'astro:content';
import { findLaunchBlockers, isLaunchBuild } from './launch';

let checked: Promise<void> | undefined;

/** The build's environment (Node's process.env), typed without @types/node. */
const buildEnv = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

export function assertLaunchReady(): Promise<void> {
  if (!import.meta.env.PROD || !isLaunchBuild(buildEnv)) return Promise.resolve();
  checked ??= (async () => {
    const [evidence, inventory, chapters] = await Promise.all([
      getCollection('evidence'),
      getCollection('inventory'),
      getCollection('chapters'),
    ]);
    const blockers = findLaunchBlockers(
      evidence.map((item) => ({ id: item.id, status: item.data.status, need: item.data.need, optional: item.data.optional })),
      inventory.map((claim) => ({
        id: claim.id,
        verdict: claim.data.verdict,
        evidence: claim.data.evidence.map((ref) => ref.id),
      })),
      chapters.map((chapter) => ({
        id: chapter.id,
        evidence: [
          ...chapter.data.evidence.map((ref) => ref.id),
          ...chapter.data.figure.flatMap((block) => ('evidence' in block ? [block.evidence.id] : [])),
        ],
        footnotes: chapter.data.footnotes.map((note) => ({
          evidence: note.blocks.flatMap((block) => (block.type === 'evidence' ? [block.evidence.id] : [])),
        })),
      })),
      // The Ending, at the foot of every page, shows the résumé.
      [{ id: 'Ending', evidence: ['resume-current'] }],
    );
    if (blockers.length) {
      throw new Error(
        `Launch check failed: ${blockers.length} blocker(s). Pending claims and needed evidence cannot ship.\n  - ${blockers.join('\n  - ')}`,
      );
    }
  })();
  return checked;
}
