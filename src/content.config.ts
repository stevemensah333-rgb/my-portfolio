/**
 * Content collections for A Reliable Narrator (AGENTS.md §5–6).
 *
 *   evidence   — every checkable artifact, written down once
 *                (src/content/evidence.json)
 *   inventory  — every claim the site or the Epilogue's editor can make,
 *                with the evidence it rests on (src/content/inventory.json)
 *   chapters   — one MDX file per chapter (src/content/chapters/)
 *
 * Chapters and claims refer to evidence by id, so an artifact's status
 * changes in one place. tests/inventory.test.mjs enforces the evidence
 * policy on the JSON directly: a "supported" claim may only cite
 * evidence whose status is "available".
 *
 * Two tiers (AGENTS.md §5). Tier 1 is everything a chapter, footnote or
 * the editor supports: needed evidence blocks launch. Tier 2 is About the
 * Author, verdict "stated": evidence is linked where available, nothing
 * is shown where it isn't, and it never blocks launch.
 */
import { defineCollection, reference, type SchemaContext } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const evidence = defineCollection({
  loader: file('src/content/evidence.json'),
  schema: z.object({
    type: z.enum(['repo', 'file', 'live', 'image', 'video', 'certificate']),
    label: z.string().min(1),
    /** Where a stranger checks it. Absent while the artifact is still needed. */
    href: z.string().optional(),
    /**
     * available — exists and has been checked against the claim it supports.
     * needed    — missing, or not yet checked (shown as a labelled placeholder).
     */
    status: z.enum(['available', 'needed']),
    /** What is missing or still to check. Required while status is "needed". */
    need: z.string().optional(),
    /**
     * Optional evidence: worth adding, but the claim stands without it,
     * so it never blocks launch and pages don't show it while needed.
     */
    optional: z.boolean().optional(),
  }).refine((item) => item.status === 'available' || Boolean(item.need), {
    message: 'Evidence with status "needed" must say what is needed.',
    path: ['need'],
  }),
});

const verdict = z.enum([
  'supported', // the evidence holds it up
  'corrected', // partly true; the editor replaces it with `correction`
  'refused', // nothing supports it, or it contradicts the evidence
  'pending', // should be supported, but its evidence is still needed
  'stated', // Tier 2: About the Author, stated like a résumé (AGENTS.md §5)
]);

const inventory = defineCollection({
  loader: file('src/content/inventory.json'),
  schema: z
    .object({
      claim: z.string().min(1),
      /** Where the claim comes from, e.g. "AGENTS.md §5". */
      source: z.string().min(1),
      verdict,
      /** The corrected statement. Required when verdict is "corrected". */
      correction: z.string().optional(),
      evidence: z.array(reference('evidence')),
      /**
       * Plain regular-expression strings (matched case-insensitively) that
       * route a visitor's sentence to this claim. The file's order is the
       * order the editor checks them: refusals first.
       */
      triggers: z.array(
        z.string().refine((source) => {
          try {
            new RegExp(source, 'i');
            return true;
          } catch {
            return false;
          }
        }, 'Not a valid regular expression.'),
      ),
      /** What the editor says when this claim is matched. */
      reply: z.string().min(1),
      chapter: reference('chapters').optional(),
      /** Prologue footnote this claim points the reader to. */
      footnote: z.number().int().positive().optional(),
      /** Tier 2: the anchor of the claim's line on /author/. Required when verdict is "stated". */
      author: z.string().regex(/^[a-z0-9-]+$/).optional(),
    })
    .refine((entry) => entry.verdict !== 'corrected' || Boolean(entry.correction), {
      message: 'A corrected claim needs its correction.',
      path: ['correction'],
    })
    .refine((entry) => entry.verdict !== 'stated' || Boolean(entry.author), {
      message: 'A stated claim needs the anchor of its line on /author/.',
      path: ['author'],
    }),
});

/**
 * The pieces a footnote can hold, in the order the note shows them.
 *
 *   text      — a reading paragraph
 *   aside     — a small mono line: caveats, credits, numbers
 *   steps     — an ordered sequence
 *   example   — a worked example: rows of text, each optionally struck
 *               through and/or carrying a verdict chip; captioned
 *               "Illustration" when it isn't a real record
 *   demo      — an interactive piece: the clamp rig (ClampRig.astro)
 *   evidence  — an evidence item; while it is "needed" the note shows
 *               the item's `need` as a labelled placeholder
 */
const noteBlock = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), text: z.string().min(1) }),
  z.object({ type: z.literal('aside'), text: z.string().min(1) }),
  z.object({ type: z.literal('steps'), items: z.array(z.string().min(1)).min(1) }),
  z.object({
    type: z.literal('example'),
    /**
     * Made up to show how something works, not a real record. Shown
     * captioned "Illustration" (AGENTS.md §5: simulated data says so).
     */
    illustration: z.boolean(),
    /** What the example shows, for assistive technology. */
    label: z.string().min(1),
    rows: z
      .array(
        z.object({
          text: z.string().optional(),
          /** Struck through: the line the system refused. */
          struck: z.boolean().optional(),
          chip: z.object({ label: z.string().min(1), tone: z.enum(['ok', 'no']) }).optional(),
          /** Text after the chip. */
          after: z.string().optional(),
        }),
      )
      .min(1),
  }),
  z.object({ type: z.literal('demo'), demo: z.enum(['rig']) }),
  z.object({ type: z.literal('evidence'), evidence: reference('evidence') }),
]);

/**
 * A piece of a chapter's figure, in the margin above the Author's Note.
 *
 *   demo      — an interactive piece: the clamp rig (ClampRig.astro)
 *   evidence  — an evidence item; a labelled placeholder while "needed"
 *   image     — a real image, served through astro:assets, with the
 *               evidence item it belongs to; `href` makes it link
 *               somewhere other than its full-size file (a recording)
 *
 * Every piece has a caption; the template numbers them "Fig. 1.1" …
 */
const figureBlock = (image: SchemaContext['image']) =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('demo'), demo: z.enum(['rig']), caption: z.string().min(1) }),
    z.object({ type: z.literal('evidence'), evidence: reference('evidence'), caption: z.string().min(1) }),
    z.object({
      type: z.literal('image'),
      src: image(),
      alt: z.string().min(1),
      caption: z.string().min(1),
      evidence: reference('evidence'),
      /**
       * Where the image links. Defaults to its own full-size file; a still
       * from a recording links to the recording instead.
       */
      href: z.string().optional(),
    }),
  ]);

/**
 * One MDX file per chapter. The body is Stephen's copy (docs/copy/
 * chapters.md), word for word; each footnote marker is written in the
 * body as <Fn n={…}>the words it hangs from</Fn>, and its note is
 * `footnotes[n]` here, built from the same blocks as the Prologue's.
 */
const chapters = defineCollection({
  loader: glob({ pattern: '*.mdx', base: 'src/content/chapters' }),
  schema: ({ image }) =>
    z.object({
      number: z.number().int().positive(),
      slug: z.string().regex(/^[a-z0-9-]+$/),
      title: z.string().min(1),
      project: z.string().min(1),
      oneLine: z.string().min(1),
      /** Printed in the running head. */
      page: z.number().int().positive(),
      /** The chapter's headline claim in the inventory. */
      claim: reference('inventory'),
      /** Every evidence item the chapter cites: its figure and its footnotes. */
      evidence: z.array(reference('evidence')),
      /** Limits and caveats, stated once (AGENTS.md §5). */
      authorsNote: z.string().min(1),
      figure: z.array(figureBlock(image)).min(1),
      /**
       * The evidence print on the desk beside the sheet (wide screens only):
       * one of the figure's images, by its number (Fig. 1.2 is 2), linked
       * where that figure links. `label` is the link's text; `focus` places
       * the print's fixed 4:3 crop (object-position).
       */
      print: z.object({
        figure: z.number().int().positive(),
        label: z.string().min(1),
        focus: z.string().default('50% 50%'),
      }),
      footnotes: z.array(
        z.object({
          n: z.number().int().positive(),
          blocks: z.array(noteBlock).min(1),
        }),
      ),
    }),
});

/**
 * The Prologue's footnotes (src/content/prologue.json). Each points the
 * reader to one chapter; the claims it backs are the inventory entries
 * whose `footnote` is this note's number (tests/prologue.test.mjs).
 * The words a footnote hangs from are written in the page itself.
 */
const prologue = defineCollection({
  loader: file('src/content/prologue.json'),
  schema: z.object({
    n: z.number().int().positive(),
    chapter: reference('chapters'),
    blocks: z.array(noteBlock).min(1),
  }),
});

export const collections = { evidence, inventory, chapters, prologue };
