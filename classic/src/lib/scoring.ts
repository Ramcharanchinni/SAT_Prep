// The classic 1600 scale.
//
// On the paper-format SAT, the number of questions answered correctly in each section (the raw
// score) is converted to a scaled score:
//   Reading  0–52 correct  ->  test score 10–40  }  added together and multiplied by 10
//   Writing  0–44 correct  ->  test score 10–40  }  = Evidence-Based Reading and Writing, 200–800
//   Math     0–58 correct  ->  section score 200–800
//   Total = the two section scores, 400–1600.
//
// Every real test form has its own conversion table, set after the test so that forms of slightly
// different difficulty give the same scaled score. The curves below are this site's own typical
// curve: they have the shape of published tables without copying any one of them, so a result
// is an estimate, usually within a few tens of points of what a given form would report.
import { FULL_TEST, type SectionId } from './types';

type Curve = [raw: number, scaled: number][];

const READING: Curve = [[0, 10], [5, 13], [10, 17], [15, 20], [20, 23], [25, 25], [30, 28], [35, 30], [40, 33], [45, 36], [49, 38], [52, 40]];
const WRITING: Curve = [[0, 10], [5, 13], [10, 16], [15, 19], [20, 22], [25, 25], [30, 28], [35, 31], [40, 35], [42, 37], [44, 40]];
const MATH: Curve = [[0, 200], [5, 270], [10, 330], [15, 390], [20, 440], [25, 480], [30, 520], [35, 560], [40, 600], [45, 640], [50, 690], [55, 750], [58, 800]];

export const RAW_MAX = { reading: FULL_TEST.reading.questions, writing: FULL_TEST.writing.questions, math: FULL_TEST['math-nc'].questions + FULL_TEST['math-calc'].questions };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Reads a value off a curve, joining the listed points with straight lines. */
function read(curve: Curve, raw: number): number {
  const r = clamp(raw, curve[0][0], curve[curve.length - 1][0]);
  for (let i = 1; i < curve.length; i++) {
    const [r0, s0] = curve[i - 1];
    const [r1, s1] = curve[i];
    if (r <= r1) return s0 + ((r - r0) / (r1 - r0)) * (s1 - s0);
  }
  return curve[curve.length - 1][1];
}

/** Reading raw score (0–52) to a test score (10–40). */
export const readingTestScore = (raw: number) => Math.round(read(READING, raw));
/** Writing and Language raw score (0–44) to a test score (10–40). */
export const writingTestScore = (raw: number) => Math.round(read(WRITING, raw));
/** Math raw score (0–58) to a section score (200–800), in steps of 10. */
export const mathSectionScore = (raw: number) => Math.round(read(MATH, raw) / 10) * 10;

export interface RawScores { reading: number; writing: number; math: number; }
export interface ScaledScores {
  readingTest: number;
  writingTest: number;
  /** Evidence-Based Reading and Writing, 200–800. */
  ebrw: number;
  math: number;
  total: number;
}

export function scale(raw: RawScores): ScaledScores {
  const readingTest = readingTestScore(raw.reading);
  const writingTest = writingTestScore(raw.writing);
  const ebrw = (readingTest + writingTest) * 10;
  const math = mathSectionScore(raw.math);
  return { readingTest, writingTest, ebrw, math, total: ebrw + math };
}

/**
 * A short test has fewer questions than the real one, so its raw score is first stretched to the
 * real test's length: 4 right out of 5 Reading questions is treated as about 42 out of 52.
 * With so few questions each one moves the result a long way, so the outcome is a rough guide only.
 */
export function project(correct: number, asked: number, full: number): number {
  return asked > 0 ? Math.round((clamp(correct, 0, asked) / asked) * full) : 0;
}

/** Which raw-score bucket a section counts towards. The two Math sections share one. */
export const bucketOf = (id: SectionId): keyof RawScores => (id === 'reading' ? 'reading' : id === 'writing' ? 'writing' : 'math');
