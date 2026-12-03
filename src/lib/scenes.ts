/**
 * Chapter settings (Stage 7 item 6): which graded scene each chapter's
 * sheet rests in, and where its crop sits. The grade itself is shared and
 * lives in scripts/make-scenes.mjs; only the image and its crop vary.
 *
 *   focus  object-position on wide screens (the scene behind the sheet)
 *   band   object-position in the phone band above the sheet
 */
import type { ImageMetadata } from 'astro';
import apeiron from '../assets/scenes/apeiron.jpg';

export interface Setting {
  image: ImageMetadata;
  focus: string;
  band: string;
}

export const SETTINGS: Record<string, Setting> = {
  // The clamp sits in the left margin on wide screens and in the band on phones.
  apeiron: { image: apeiron, focus: '50% 22%', band: '50% 25%' },
};
