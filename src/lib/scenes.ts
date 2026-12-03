/**
 * Chapter settings (Stage 7 item 6): which graded scene each page's sheet
 * rests in, and where its crop sits. The grade itself is shared and lives
 * in scripts/make-scenes.mjs; only the image and its crop vary.
 *
 *   focus  object-position on wide screens (the scene behind the sheet)
 *   band   object-position in the phone band above the sheet
 *
 * About the Author has no evidence scene: its sheet rests on the plain
 * desk from the cover (DESK), the book's base setting.
 */
import type { ImageMetadata } from 'astro';
import apeiron from '../assets/scenes/apeiron.jpg';
import sessionbook from '../assets/scenes/sessionbook.jpg';
import syncareer from '../assets/scenes/syncareer.jpg';

export type Setting = { image: ImageMetadata; focus: string; band: string } | { desk: true };

export const DESK: Setting = { desk: true };

export const SETTINGS: Record<string, Setting> = {
  // The clamp sits in the left margin on wide screens and in the band on phones.
  apeiron: { image: apeiron, focus: '50% 22%', band: '50% 25%' },
  // The run's lines cross both margins; the band shows them, PASSED included.
  sessionbook: { image: sessionbook, focus: '50% 50%', band: '50% 56%' },
  // A screen in each margin; the band shows the top two.
  syncareer: { image: syncareer, focus: '50% 50%', band: '50% 20%' },
};
