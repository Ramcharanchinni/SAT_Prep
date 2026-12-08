// The sample test is checked like code: a passage of the wrong length, a line reference that
// points at nothing or an answer key that cannot be typed fails here, not in front of a student.
import { describe, expect, it } from 'vitest';
import { TESTS } from '../src/data/diagnostic';
import { readGrid } from '../src/lib/gridin';
import { fillLineRefs, layout, locate, wordCount } from '../src/lib/passage';
import { SECTION_ORDER } from '../src/lib/types';

describe.each(TESTS)('$title', (test) => {
  const byId = Object.fromEntries(test.sections.map((s) => [s.id, s]));
  const all = test.sections.flatMap((s) => s.questions.map((q) => ({ s, q })));

  it('has the four sections in test order', () => {
    expect(test.sections.map((s) => s.id)).toEqual(SECTION_ORDER);
    for (const s of test.sections) expect(s.minutes, s.id).toBeGreaterThan(0);
  });
  it('has one Reading passage of 500 to 750 words with 5 line-referenced questions', () => {
    const r = byId.reading;
    expect(r.passage?.numbered).toBe(true);
    const words = wordCount(r.passage!.paragraphs);
    expect(words, `${words} words`).toBeGreaterThanOrEqual(500);
    expect(words).toBeLessThanOrEqual(750);
    expect(r.questions).toHaveLength(5);
    for (const q of r.questions) {
      const text = [q.prompt, ...(q.kind === 'choice' ? q.choices : [])].join(' ');
      expect(/\{\{[Ll]ines:/.test(text), `${q.id} refers to a line`).toBe(true);
    }
  });
  it('has one Writing and Language passage with 5 questions, each tied to an underlined portion', () => {
    const w = byId.writing;
    expect(w.passage?.numbered).toBe(false);
    expect(w.questions).toHaveLength(5);
    const marked = [...w.passage!.paragraphs.join(' ').matchAll(/\[\[(\d+)\|[^\]]+\]\]/g)].map((m) => Number(m[1]));
    expect(marked).toEqual([1, 2, 3, 4, 5]);
  });
  it('has 5 Math questions: 3 multiple choice without a calculator, 2 grid-ins with one', () => {
    expect(byId['math-nc'].calculator).toBe('none');
    expect(byId['math-nc'].questions.map((q) => q.kind)).toEqual(['choice', 'choice', 'choice']);
    expect(byId['math-calc'].calculator).toBe('permitted');
    expect(byId['math-calc'].questions.map((q) => q.kind)).toEqual(['grid', 'grid']);
  });
  it('every line reference points at words that are in the passage exactly once', () => {
    for (const { s, q } of all) {
      const lines = s.passage ? layout(s.passage.paragraphs) : undefined;
      for (const [key, words] of Object.entries(q.refs ?? {})) expect(locate(s.passage!, words, lines), `${q.id}: "${key}"`).not.toBeNull();
      const texts = [q.prompt, ...q.explanation, ...(q.kind === 'choice' ? q.choices : [])];
      for (const t of texts) expect(fillLineRefs(t, q.refs, s.passage, lines), `${q.id}: ${t}`).not.toMatch(/\{\{/);
    }
  });
  it('every question has a unique id, a worked explanation and a usable answer key', () => {
    expect(new Set(all.map(({ q }) => q.id)).size).toBe(all.length);
    for (const { q } of all) {
      expect(q.prompt.trim().length, q.id).toBeGreaterThan(10);
      expect(q.explanation.length, `${q.id} explanation steps`).toBeGreaterThanOrEqual(2);
      if (q.kind === 'choice') {
        expect(new Set(q.choices).size, `${q.id} choices differ`).toBe(4);
        expect([0, 1, 2, 3]).toContain(q.answer);
      } else {
        expect(q.accepted.length, q.id).toBeGreaterThan(0);
        const values = q.accepted.map((a) => readGrid(a));
        for (const v of values) expect(v.ok, `${q.id} accepted answers can be gridded`).toBe(true);
        const nums = values.map((v) => (v.ok ? v.value : NaN));
        for (const n of nums) expect(Math.abs(n - nums[0]), `${q.id} accepted answers agree`).toBeLessThan(0.0005);
      }
    }
  });
  it('maths is written between matching \\( and \\)', () => {
    for (const { q } of all) {
      for (const t of [q.prompt, ...q.explanation, ...(q.kind === 'choice' ? q.choices : [])]) {
        expect((t.match(/\\\(/g) ?? []).length, `${q.id}: ${t}`).toBe((t.match(/\\\)/g) ?? []).length);
      }
    }
  });
});
