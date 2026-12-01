// Student-produced responses: the four answer boxes of the paper test.
// The paper grid has four columns that take a digit, a decimal point or a fraction bar, and it
// cannot record a negative number or a mixed number.

export const GRID_BOXES = 4;

export type GridCheck = { ok: true; text: string; value: number } | { ok: false; error: string };

const NUMBER = /^(\d+|\d*\.\d+|\d+\.\d*|\d+\/\d+)$/;

/** Checks what was typed into the boxes. Empty boxes are ignored, as on the paper grid. */
export function readGrid(typed: string): GridCheck {
  const text = typed.replace(/\s+/g, '');
  if (!text) return { ok: false, error: 'Enter an answer.' };
  if (text.length > GRID_BOXES) return { ok: false, error: `An answer can use at most ${GRID_BOXES} boxes.` };
  if (/[^0-9./]/.test(text)) return { ok: false, error: 'Use only digits, a decimal point and a fraction bar. The grid cannot record a negative number.' };
  if (!NUMBER.test(text) || text === '.') return { ok: false, error: 'That is not a number. Write a fraction as 3/2 and a decimal as 1.5.' };
  if (text.includes('/')) {
    const [top, bottom] = text.split('/').map(Number);
    if (bottom === 0) return { ok: false, error: 'A fraction cannot have 0 underneath.' };
    return { ok: true, text, value: top / bottom };
  }
  return { ok: true, text, value: Number(text) };
}

/** Right if it has the same value as any accepted form, so 9/4 and 2.25 are both marked right. */
export function isGridCorrect(typed: string, accepted: string[]): boolean {
  const mine = readGrid(typed);
  if (!mine.ok) return false;
  return accepted.some((a) => {
    const theirs = readGrid(a);
    return theirs.ok && Math.abs(mine.value - theirs.value) < 0.0005;
  });
}
