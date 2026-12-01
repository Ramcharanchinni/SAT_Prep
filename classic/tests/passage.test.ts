import { describe, expect, it } from 'vitest';
import { describe as say, fillLineRefs, INDENT, layout, LINE_WIDTH, locate, referencedLines, wordCount } from '../src/lib/passage';

const paragraphs = [
  'The quick brown fox jumps over the lazy dog and then keeps running through the long wet grass until evening.',
  'A second paragraph begins here and it also runs on for more than a single line of text.',
];

describe('setting a passage in lines', () => {
  const lines = layout(paragraphs);

  it('never makes a line longer than the column, and never splits a word', () => {
    for (const l of lines) expect(l.text.length + (l.indent ? INDENT : 0), l.text).toBeLessThanOrEqual(LINE_WIDTH);
    expect(lines.map((l) => l.text).join(' ')).toBe(paragraphs.join(' '));
  });
  it('numbers lines from 1 and indents only the first line of each paragraph', () => {
    expect(lines.map((l) => l.n)).toEqual(lines.map((_, i) => i + 1));
    expect(lines.filter((l) => l.indent).map((l) => l.paragraph)).toEqual([0, 1]);
  });
  it('gives the same lines every time, whatever the screen', () => {
    expect(layout(paragraphs)).toEqual(lines);
  });
  it('leaves a word that is longer than the column whole', () => {
    const long = layout([`short ${'x'.repeat(LINE_WIDTH + 10)} end`]);
    expect(long.map((l) => l.text)).toEqual(['short', 'x'.repeat(LINE_WIDTH + 10), 'end']);
  });
});

describe('line references', () => {
  const passage = { paragraphs };
  const lines = layout(paragraphs);

  it('finds the lines that hold some words, including words that run over a line break', () => {
    const fox = locate(passage, 'quick brown fox')!;
    expect(fox).toEqual({ from: 1, to: 1 });
    const whole = locate(passage, paragraphs[0])!;
    expect(whole).toEqual({ from: 1, to: lines.filter((l) => l.paragraph === 0).length });
    const second = locate(passage, 'A second paragraph')!;
    expect(second.from).toBe(lines.find((l) => l.paragraph === 1)!.n);
  });
  it('refuses words that are missing or that appear more than once', () => {
    expect(locate(passage, 'purple elephant')).toBeNull();
    expect(locate({ paragraphs: ['again and again'] }, 'again')).toBeNull();
    expect(locate({ paragraphs: ['same words', 'same words'] }, 'same words')).toBeNull();
  });
  it('writes a reference as "line 4" or "lines 4–6"', () => {
    expect(say({ from: 4, to: 4 })).toBe('line 4');
    expect(say({ from: 4, to: 6 })).toBe('lines 4–6');
    expect(say({ from: 4, to: 6 }, true)).toBe('Lines 4–6');
  });
  it('fills references into a question and leaves a wrong key visible', () => {
    const refs = { fox: 'quick brown fox' };
    expect(fillLineRefs('In {{lines:fox}}, the fox', refs, passage)).toBe('In line 1, the fox');
    expect(fillLineRefs('{{Lines:fox}} show', refs, passage)).toBe('Line 1 show');
    expect(fillLineRefs('See {{lines:nope}}', refs, passage)).toBe('See {{lines:nope}}');
    expect([...referencedLines(['In {{lines:fox}}'], refs, passage)]).toEqual([1]);
  });
  it('counts words, ignoring the marks around an underlined portion', () => {
    expect(wordCount(['one two [[3|three four]] five'])).toBe(5);
  });
});
