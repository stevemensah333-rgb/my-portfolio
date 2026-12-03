/**
 * The Epilogue's editor: the rule engine, with no DOM (Phase 4 Stage 4).
 *
 * Every rule is an inventory claim (src/content/inventory.json): its
 * `triggers` route a sentence to it and its `reply` is what the editor
 * says. Nothing about any claim is written here. What this module adds:
 *
 *   - the order rules are checked in: refusals, then corrections, then
 *     everything else in the inventory's own order, so "a senior
 *     engineer who won a hackathon" is refused, not supported;
 *   - a generic reply for a claim whose evidence is still needed
 *     (`pending`), built from that evidence's `need`, because the
 *     claim's own reply is written for when it's supported;
 *   - a neutral reply for a Tier 2 claim (`stated`, About the Author):
 *     neither supported nor struck, it points to the author page;
 *   - a generic refusal when no rule matches;
 *   - where each verdict links: a stated claim to its line on /author/;
 *     otherwise the claim's footnote, else its chapter, else its first
 *     available piece of evidence.
 *
 * Pure and dependency-free, so the build (Editor.astro), the browser
 * (src/scripts/editor.ts) and tests/editor.test.mjs run the same code.
 */

export type Verdict = 'supported' | 'corrected' | 'refused' | 'pending' | 'stated';

export interface EditorEvidence {
  id: string;
  status: 'available' | 'needed';
  href?: string;
  need?: string;
}

export interface EditorClaim {
  id: string;
  verdict: Verdict;
  triggers: string[];
  reply: string;
  correction?: string;
  evidence: string[];
  footnote?: number;
  /** Chapter slug. */
  chapter?: string;
  /** Tier 2: the claim's anchor on /author/. */
  author?: string;
}

export interface EditorLink {
  href: string;
  text: string;
}

/** A rule as it travels to the browser: plain data, patterns as strings. */
export interface Rule {
  claim: string;
  verdict: Verdict;
  triggers: string[];
  reply: string;
  correction?: string;
  link?: EditorLink;
}

export interface Judgement {
  /** The matched claim, or null when nothing matched. */
  claim: string | null;
  verdict: Verdict;
  stamp: string;
  reply: string;
  correction?: string;
  link?: EditorLink;
  /**
   * The part of the (trimmed) sentence the pen strikes: for a correction,
   * the words its rule matched; for a refusal or a pending claim, the
   * whole sentence. Absent when nothing is struck.
   */
  strike?: { start: number; end: number };
}

export const STAMPS: Record<Verdict, string> = {
  supported: '✓ SUPPORTED',
  corrected: '[CORRECTED]',
  refused: '[CITATION NEEDED]',
  pending: '[CITATION NEEDED]',
  stated: 'STATED',
};

/** What a screen reader hears for each stamp. */
export const STAMP_NAMES: Record<Verdict, string> = {
  supported: 'Supported',
  corrected: 'Corrected',
  refused: 'Citation needed',
  pending: 'Citation needed',
  stated: 'Stated',
};

export const NO_MATCH_REPLY = 'Nothing in the evidence supports this, so it stays out of the book.';
export const PENDING_REPLY = 'It stays out until its evidence is in.';
export const STATED_REPLY = 'Stated on the author page.';

const PRIORITY: Record<Verdict, number> = { refused: 0, corrected: 1, supported: 2, pending: 2, stated: 2 };

/** Struck through by the editor's pen: everything but supported and stated. */
export function isStruck(verdict: Verdict): boolean {
  return verdict !== 'supported' && verdict !== 'stated';
}

/**
 * Turn inventory claims into the editor's rules, in the order they are
 * checked. Throws if a claim marked supported cites evidence that is
 * missing or still needed, so such a rule fails the build.
 */
export function buildRules(claims: EditorClaim[], evidence: EditorEvidence[]): Rule[] {
  const byId = new Map(evidence.map((item) => [item.id, item]));

  const rules = claims.map((claim, index): Rule & { index: number } => {
    const cited = claim.evidence.map((id) => {
      const item = byId.get(id);
      if (!item) throw new Error(`Editor rule "${claim.id}" cites unknown evidence "${id}".`);
      return item;
    });
    const needed = cited.filter((item) => item.status === 'needed');

    if (claim.verdict === 'supported' && (cited.length === 0 || needed.length > 0)) {
      throw new Error(
        `Editor rule "${claim.id}" is marked supported, but ${
          cited.length === 0 ? 'cites no evidence' : `cites needed evidence: ${needed.map((item) => item.id).join(', ')}`
        }.`,
      );
    }

    if (claim.verdict === 'stated' && !claim.author) {
      throw new Error(`Editor rule "${claim.id}" is stated, but has no line on /author/ to point to.`);
    }

    const reply =
      claim.verdict === 'pending'
        ? [PENDING_REPLY, ...needed.map((item) => item.need).filter(Boolean)].join(' ')
        : claim.verdict === 'stated'
          ? STATED_REPLY
          : claim.reply;

    return {
      index,
      claim: claim.id,
      verdict: claim.verdict,
      triggers: claim.triggers,
      reply,
      correction: claim.verdict === 'corrected' ? claim.correction : undefined,
      link: linkFor(claim, cited),
    };
  });

  return rules
    .sort((a, b) => PRIORITY[a.verdict] - PRIORITY[b.verdict] || a.index - b.index)
    .map(({ index: _index, ...rule }) => rule);
}

function linkFor(claim: EditorClaim, cited: EditorEvidence[]): EditorLink | undefined {
  if (claim.verdict === 'refused') return undefined;
  if (claim.verdict === 'stated') return { href: `/author/#${claim.author}`, text: 'See the author page' };
  if (claim.footnote) return { href: `#fn-${claim.footnote}`, text: `See footnote ${claim.footnote}` };
  if (claim.chapter) return { href: `/chapters/${claim.chapter}/`, text: 'Read the chapter' };
  const first = cited.find((item) => item.status === 'available' && item.href);
  return first?.href ? { href: first.href, text: 'See the evidence' } : undefined;
}

/** Compile rules once; the browser keeps the result. */
export function compileRules(rules: Rule[]): { rule: Rule; patterns: RegExp[] }[] {
  return rules.map((rule) => ({ rule, patterns: rule.triggers.map((source) => new RegExp(source, 'i')) }));
}

/** Judge one sentence. The first matching rule decides; no match is refused. */
export function judge(sentence: string, compiled: { rule: Rule; patterns: RegExp[] }[]): Judgement {
  const text = sentence.trim();
  const whole = { start: 0, end: text.length };
  let match: RegExpExecArray | null = null;
  const hit = text
    ? compiled.find(({ patterns }) => patterns.some((pattern) => (match = pattern.exec(text)) !== null))
    : undefined;
  if (!hit) {
    return { claim: null, verdict: 'refused', stamp: STAMPS.refused, reply: NO_MATCH_REPLY, strike: text ? whole : undefined };
  }
  const { rule } = hit;
  const found = match as RegExpExecArray | null;
  return {
    claim: rule.claim,
    verdict: rule.verdict,
    stamp: STAMPS[rule.verdict],
    reply: rule.reply,
    correction: rule.correction,
    link: rule.link,
    strike: !isStruck(rule.verdict)
      ? undefined
      : rule.verdict === 'corrected' && found
        ? toWords(text, found.index, found.index + found[0].length)
        : whole,
  };
}

/** A letter, digit, or a joiner inside a word (don't, ESP32, seed-funded). */
const WORDISH = /[\p{L}\p{N}'’\-]/u;

/**
 * Widen a span to whole words and trim its spaces, so the pen strikes
 * "seed grant", not "eed gran".
 */
export function toWords(text: string, start: number, end: number): { start: number; end: number } {
  let a = Math.max(0, start);
  let b = Math.min(text.length, end);
  while (a > 0 && WORDISH.test(text[a - 1]!) && WORDISH.test(text[a]!)) a--;
  while (b < text.length && WORDISH.test(text[b]!) && WORDISH.test(text[b - 1]!)) b++;
  while (a < b && /\s/.test(text[a]!)) a++;
  while (b > a && /\s/.test(text[b - 1]!)) b--;
  return { start: a, end: b };
}

/** The chip's text for an example: "Stephen is…" becomes "…is…". */
export function exampleChip(sentence: string): string {
  return sentence.replace(/^Stephen\s+/, '…');
}
