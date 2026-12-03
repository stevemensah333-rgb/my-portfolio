/**
 * The book's contents, in page order, as in print: the one list both
 * /contents/ and the contents overlay (Stage 7 item 7) are drawn from.
 *
 * Chapters come from the `chapters` collection (title, one line, page), so
 * adding a chapter adds its entry. The other page numbers are the ones
 * printed in those pages' running heads; tests/static.test.mjs checks
 * they match. Each entry carries its setting (for the overlay's
 * thumbnail) and, for chapters, its mark.
 */
import { getCollection } from 'astro:content';
import { chapterHref, chapterName } from './chapters';
import { MARKS, type Mark } from './marks';
import { DESK, SETTINGS, type Setting } from './scenes';

export interface Entry {
  kicker?: string;
  title: string;
  summary: string;
  /** The overlay's one line: a chapter's own one line; the summary elsewhere. */
  line: string;
  /** The project a chapter is about, beside its kicker in the overlay. */
  project?: string;
  href: string;
  page: number;
  /** The scene the page rests in; the plain desk where it has none. */
  setting: Setting;
  mark?: Mark;
}

export async function contents(): Promise<Entry[]> {
  const chapters = (await getCollection('chapters')).sort((a, b) => a.data.number - b.data.number);
  return [
    {
      title: 'Prologue',
      summary: 'Who I am, in one sentence, with its footnotes open.',
      line: 'Who I am, in one sentence, with its footnotes open.',
      href: '/#prologue',
      page: 1,
      setting: DESK,
    },
    ...chapters.map(({ data }) => ({
      kicker: chapterName(data.number),
      title: data.title,
      summary: `${data.project}. ${data.oneLine}`,
      line: data.oneLine,
      project: data.project,
      href: chapterHref(data.slug),
      page: data.page,
      setting: SETTINGS[data.slug] ?? DESK,
      mark: MARKS[data.slug],
    })),
    {
      title: 'Epilogue',
      summary: 'Write the next line. The editor refuses anything the evidence doesn’t support.',
      line: 'Write the next line. The editor refuses what the evidence doesn’t support.',
      href: '/#epilogue',
      page: 31,
      setting: DESK,
    },
    {
      title: 'About the Author',
      summary: 'Experience, credentials and clubs, each with its evidence.',
      line: 'Experience, credentials and clubs.',
      href: '/author/',
      page: 33,
      setting: DESK,
    },
  ];
}
