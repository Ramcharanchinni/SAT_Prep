// Score estimation.
//
// The estimate answers one question: going by how this student did the FIRST time they met each
// question, what section score does that performance point to? Two rules keep it honest:
//   1. Only first tries count. Answering the same question again, however often, changes nothing,
//      so the estimate cannot be raised by memorising the bank.
//   2. It stops at a ceiling: the level of the hardest questions the bank holds. Above that the app
//      has no evidence, and it says so instead of guessing.
// It is a guide for study, not a prediction of an official score. It has not been checked against
// real test results.
import type { AppState, Difficulty, Question, Section } from './types';
import { sectionOf } from './adaptive';
import { clamp, expectedScore, INITIAL_RATING, MASTERY_CEIL, MASTERY_FLOOR, MAX_RATING, MIN_RATING, questionRating } from './mastery';

export type Confidence = 'low' | 'medium' | 'high';
export interface SectionEstimate {
  section: Section;
  score: number;
  confidence: Confidence;
  /** The highest score this section's questions can vouch for. */
  ceiling: number;
  /** True when the student has reached that limit, so their real level may be higher. */
  atCeiling: boolean;
}

/** An estimate is shown only after this many answers, so nobody sees a score built on no evidence. */
export const MIN_ANSWERS_FOR_ESTIMATE = 10;
/** Before any evidence, a student is assumed to be within about this many rating points of the starting rating. */
export const PRIOR_SD = 200;
/** A difficulty level sets the ceiling only when the section has at least this many questions at it. */
export const MIN_QUESTIONS_FOR_CEILING = 2;
const CURVE = 400 / Math.LN10; // the scale of the rating curve in mastery.ts

export function estimateReady(state: AppState): boolean {
  return state.attempts.length >= MIN_ANSWERS_FOR_ESTIMATE;
}

/** A rating on the 200 to 800 scale: the same straight line that turns a skill rating into a mastery percentage. */
function ratingToScore(rating: number): number {
  return roundTo10(200 + 600 * clamp((rating - MASTERY_FLOOR) / (MASTERY_CEIL - MASTERY_FLOOR), 0, 1));
}

/**
 * The ability rating that best explains a set of first-try results. Each result is the rating of
 * the question and the credit earned on it (0 to 1). With no results it is the starting rating; a
 * run of right answers on hard questions moves it up fast, and the order of the answers does not matter.
 */
export function abilityFrom(results: { rating: number; credit: number }[]): number {
  let ability = INITIAL_RATING;
  // Newton's method. The function being maximised is concave, so this settles in a few steps.
  for (let i = 0; i < 40; i++) {
    let slope = -(ability - INITIAL_RATING) / PRIOR_SD ** 2;
    let curve = -1 / PRIOR_SD ** 2;
    for (const r of results) {
      const p = expectedScore(ability, r.rating);
      slope += (r.credit - p) / CURVE;
      curve -= (p * (1 - p)) / CURVE ** 2;
    }
    const step = slope / curve;
    ability = clamp(ability - step, MIN_RATING, MAX_RATING);
    if (Math.abs(step) < 0.01) break;
  }
  return ability;
}

/**
 * The highest section score the bank can vouch for: the score of a student who gets its hardest
 * questions right half the time. It rises by itself when harder questions are added.
 */
export function sectionCeiling(section: Section, questions: Question[]): number {
  const count = [0, 0, 0, 0, 0, 0];
  for (const q of questions) if (sectionOf(q) === section) count[q.difficulty]++;
  let top: Difficulty = 1;
  for (const d of [5, 4, 3, 2] as Difficulty[]) if (count[d] >= MIN_QUESTIONS_FOR_CEILING) { top = d; break; }
  return ratingToScore(questionRating(top));
}

export function estimateSection(section: Section, state: AppState, questions: Question[]): SectionEstimate {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const results: { rating: number; credit: number }[] = [];
  for (const [id, credit] of Object.entries(state.firstTries ?? {})) {
    const q = byId.get(id);
    // A question that is not in the bank right now (a pack that has not loaded) is left out.
    if (q && sectionOf(q) === section) results.push({ rating: questionRating(q.difficulty), credit });
  }
  const ceiling = sectionCeiling(section, questions);
  const uncapped = ratingToScore(abilityFrom(results));
  const confidence = results.length < 15 ? 'low' : results.length < 60 ? 'medium' : 'high';
  return { section, score: Math.min(uncapped, ceiling), confidence, ceiling, atCeiling: results.length > 0 && uncapped >= ceiling };
}

export function estimateTotal(state: AppState, questions: Question[]) {
  const rw = estimateSection('rw', state, questions);
  const math = estimateSection('math', state, questions);
  // The total is only as trustworthy as its weaker half.
  const order: Confidence[] = ['low', 'medium', 'high'];
  const confidence = order[Math.min(order.indexOf(rw.confidence), order.indexOf(math.confidence))];
  // If either half has hit its ceiling, the true total may be higher than the one shown.
  return { rw, math, total: rw.score + math.score, confidence, ceiling: rw.ceiling + math.ceiling, atCeiling: rw.atCeiling || math.atCeiling };
}

/**
 * Scaled score for a two-module adaptive mini-test. Routing to the harder module raises the range.
 * `ceiling` is the most the section's questions can vouch for; a mini-test never reports more.
 */
export function scaleAdaptiveTest(m1Correct: number, m1Total: number, m2Correct: number, m2Total: number, route: 'easier' | 'harder', ceiling = 800): number {
  const p1 = m1Total ? m1Correct / m1Total : 0;
  const p2 = m2Total ? m2Correct / m2Total : 0;
  const [lo, hi] = route === 'harder' ? [450, Math.max(450, ceiling)] : [200, Math.min(600, ceiling)];
  const raw = 0.4 * p1 + 0.6 * p2;
  return roundTo10(lo + (hi - lo) * raw);
}

export const ROUTING_THRESHOLD = 0.6; // ≥60% on module 1 → harder module 2

export function roundTo10(n: number): number {
  return Math.max(200, Math.min(800, Math.round(n / 10) * 10));
}
