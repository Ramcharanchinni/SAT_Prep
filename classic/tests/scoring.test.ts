import { describe, expect, it } from 'vitest';
import { isGridCorrect, readGrid } from '../src/lib/gridin';
import { mathSectionScore, project, RAW_MAX, readingTestScore, scale, writingTestScore } from '../src/lib/scoring';

describe('the classic 1600 scale', () => {
  it('uses the real test\'s raw-score ranges', () => {
    expect(RAW_MAX).toEqual({ reading: 52, writing: 44, math: 58 });
  });
  it('gives the lowest and highest scaled scores at the ends', () => {
    expect([readingTestScore(0), readingTestScore(52)]).toEqual([10, 40]);
    expect([writingTestScore(0), writingTestScore(44)]).toEqual([10, 40]);
    expect([mathSectionScore(0), mathSectionScore(58)]).toEqual([200, 800]);
    expect(scale({ reading: 0, writing: 0, math: 0 })).toMatchObject({ ebrw: 200, math: 200, total: 400 });
    expect(scale({ reading: 52, writing: 44, math: 58 })).toMatchObject({ ebrw: 800, math: 800, total: 1600 });
  });
  it('never gives a lower score for more correct answers', () => {
    for (let r = 1; r <= 52; r++) expect(readingTestScore(r), `reading ${r}`).toBeGreaterThanOrEqual(readingTestScore(r - 1));
    for (let r = 1; r <= 44; r++) expect(writingTestScore(r), `writing ${r}`).toBeGreaterThanOrEqual(writingTestScore(r - 1));
    for (let r = 1; r <= 58; r++) expect(mathSectionScore(r), `math ${r}`).toBeGreaterThanOrEqual(mathSectionScore(r - 1));
  });
  it('reports section scores in steps of 10, and the total as their sum', () => {
    for (let r = 0; r <= 58; r++) expect(mathSectionScore(r) % 10).toBe(0);
    const s = scale({ reading: 40, writing: 30, math: 45 });
    expect(s.ebrw).toBe((s.readingTest + s.writingTest) * 10);
    expect(s.total).toBe(s.ebrw + s.math);
    expect(s.ebrw).toBeGreaterThanOrEqual(200); expect(s.ebrw).toBeLessThanOrEqual(800);
  });
  it('keeps out-of-range raw scores inside the scale', () => {
    expect(readingTestScore(-5)).toBe(10);
    expect(mathSectionScore(99)).toBe(800);
  });
  it('stretches a short test to the real test\'s length', () => {
    expect(project(5, 5, 52)).toBe(52);
    expect(project(0, 5, 52)).toBe(0);
    expect(project(4, 5, 52)).toBe(42);
    expect(project(3, 0, 52)).toBe(0);
  });
});

describe('the four answer boxes', () => {
  it('accepts whole numbers, decimals and fractions of up to four characters', () => {
    for (const ok of ['80', '9/4', '2.25', '.5', '0.5', '1234', '5.']) expect(readGrid(ok).ok, ok).toBe(true);
    expect(readGrid('9/4')).toMatchObject({ value: 2.25 });
    expect(readGrid(' 8 0 ')).toMatchObject({ text: '80', value: 80 });
  });
  it('refuses what the paper grid cannot record, with a reason', () => {
    for (const bad of ['', '-5', '12345', '1/0', 'abc', '.', '1/2/3', '/2', '3/', '1.2.3']) {
      const r = readGrid(bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(5);
    }
  });
  it('reads a mixed number the way the paper grid does: 2 1/4 becomes 21/4', () => {
    // Empty boxes are ignored, so the grid has no way to tell "2 and a quarter" from "twenty-one quarters".
    expect(readGrid('2 1/4')).toMatchObject({ ok: true, text: '21/4', value: 5.25 });
    expect(isGridCorrect('2 1/4', ['9/4'])).toBe(false);
  });
  it('marks any form with the same value right', () => {
    expect(isGridCorrect('9/4', ['9/4', '2.25'])).toBe(true);
    expect(isGridCorrect('2.25', ['9/4'])).toBe(true);
    expect(isGridCorrect('18/8', ['9/4'])).toBe(true);
    expect(isGridCorrect('2.2', ['9/4'])).toBe(false);
    expect(isGridCorrect('', ['9/4'])).toBe(false);
  });
});
