/**
 * Chapter marks (Stage 7 item 7): the small emblem each chapter carries in
 * its running head and in the contents. One drawing style for all of them
 * (src/components/book/Emblem.astro); only the drawing differs.
 */
export type Mark = 'clamp' | 'lock' | 'citation';

export const MARKS: Record<string, Mark> = {
  apeiron: 'clamp', // the current clamp on the live wire
  sessionbook: 'lock', // the row lock that stops a double booking
  syncareer: 'citation', // a bullet that has to cite its evidence
};
