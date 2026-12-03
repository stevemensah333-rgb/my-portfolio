/**
 * Shared shapes and names for the book's chapters and footnotes.
 */
import type { CollectionEntry } from 'astro:content';

/** The blocks a footnote is built from (src/content.config.ts, noteBlock). */
export type NoteBlock = CollectionEntry<'prologue'>['data']['blocks'][number];

/** One footnote, ready for MarginNote: the Prologue's and the chapters' alike. */
export interface Note {
  n: number;
  /** The small label under the numeral. */
  label: string;
  blocks: NoteBlock[];
  /** An onward link, e.g. "Read Chapter One". */
  go?: { href: string; text: string };
}

const NUMBER_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** "Chapter One". */
export function chapterName(number: number): string {
  return `Chapter ${NUMBER_WORDS[number] ?? number}`;
}

export function chapterHref(slug: string): string {
  return `/chapters/${slug}/`;
}

/** The last chapter turns the page to the Epilogue, on /preview/ until cut-over (Stage 6). */
export const EPILOGUE_HREF = '/preview/#epilogue';
