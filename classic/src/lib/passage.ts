// Sets a reading passage in fixed lines, the way a test booklet does.
//
// A printed passage has the same line breaks for everyone, which is what lets a question say
// "in line 23". A web page normally re-wraps text to fit the screen, so here the breaks are
// worked out once, by character count, and are the same on a phone and on a desktop.
// Line references are never typed by hand: a question names the words it means, and the
// line numbers are looked up from this layout.
import type { Passage } from './types';

/** Characters per line. Narrow enough to fit a phone, like a column in a test booklet. */
export const LINE_WIDTH = 40;
/** The first line of each paragraph is indented by this many characters. */
export const INDENT = 3;

export interface PassageLine {
  /** Line number, counted from 1. */
  n: number;
  text: string;
  /** True for the first line of a paragraph. */
  indent: boolean;
  /** Which paragraph the line belongs to, and where in that paragraph its text starts and ends. */
  paragraph: number;
  start: number;
  end: number;
}

/** Breaks paragraphs into lines of at most `width` characters, never splitting a word. */
export function layout(paragraphs: string[], width = LINE_WIDTH): PassageLine[] {
  const lines: PassageLine[] = [];
  paragraphs.forEach((text, paragraph) => {
    let start = 0;
    let first = true;
    while (start < text.length) {
      const room = width - (first ? INDENT : 0);
      let end = Math.min(text.length, start + room);
      if (end < text.length) {
        // Step back to the last space that fits. A single word longer than the line is left whole.
        const space = text.lastIndexOf(' ', end);
        if (space > start) end = space;
        else { const next = text.indexOf(' ', end); end = next === -1 ? text.length : next; }
      }
      lines.push({ n: lines.length + 1, text: text.slice(start, end), indent: first, paragraph, start, end });
      start = end;
      while (text[start] === ' ') start += 1;
      first = false;
    }
  });
  return lines;
}

export interface LineRange { from: number; to: number; }

/** Finds the lines that hold `words`. Returns null if the passage does not contain them exactly once. */
export function locate(passage: Pick<Passage, 'paragraphs'>, words: string, lines = layout(passage.paragraphs)): LineRange | null {
  const hits = passage.paragraphs.flatMap((text, paragraph) => {
    const at = text.indexOf(words);
    if (at === -1) return [];
    return text.indexOf(words, at + 1) === -1 ? [{ paragraph, at }] : [{ paragraph, at }, { paragraph, at: -1 }];
  });
  if (hits.length !== 1) return null;
  const { paragraph, at } = hits[0];
  const last = at + words.length - 1;
  const inParagraph = lines.filter((l) => l.paragraph === paragraph);
  const from = inParagraph.find((l) => at < l.end)?.n;
  const to = inParagraph.find((l) => last < l.end)?.n;
  return from && to ? { from, to } : null;
}

/** "line 12" or "lines 12–14". */
export function describe(range: LineRange, capital = false): string {
  const word = range.from === range.to ? 'line' : 'lines';
  const label = capital ? word[0].toUpperCase() + word.slice(1) : word;
  return range.from === range.to ? `${label} ${range.from}` : `${label} ${range.from}–${range.to}`;
}

/**
 * Replaces {{lines:key}} and {{Lines:key}} in a question's text with real line numbers.
 * An unknown key is left visible on purpose, so a mistake in the data cannot hide.
 */
export function fillLineRefs(text: string, refs: Record<string, string> | undefined, passage: Pick<Passage, 'paragraphs'> | undefined, lines?: PassageLine[]): string {
  if (!refs || !passage) return text;
  return text.replace(/\{\{(lines|Lines):([a-z0-9-]+)\}\}/g, (whole, form: string, key: string) => {
    const range = refs[key] ? locate(passage, refs[key], lines) : null;
    return range ? describe(range, form === 'Lines') : whole;
  });
}

/** Every line a question points at, for marking them in the passage. */
export function referencedLines(text: string[], refs: Record<string, string> | undefined, passage: Pick<Passage, 'paragraphs'> | undefined, lines?: PassageLine[]): Set<number> {
  const out = new Set<number>();
  if (!refs || !passage) return out;
  for (const t of text) {
    for (const m of t.matchAll(/\{\{(?:lines|Lines):([a-z0-9-]+)\}\}/g)) {
      const range = refs[m[1]] ? locate(passage, refs[m[1]], lines) : null;
      if (range) for (let n = range.from; n <= range.to; n++) out.add(n);
    }
  }
  return out;
}

export function wordCount(paragraphs: string[]): number {
  return paragraphs.join(' ').replace(/\[\[\d+\|([^\]]*)\]\]/g, '$1').split(/\s+/).filter(Boolean).length;
}
