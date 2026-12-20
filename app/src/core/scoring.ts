// Score estimation.
//
// The estimate answers one question: going by how this student did the FIRST time they met each
// question, what section score does that performance point to? Three rules keep it honest:
//   1. Only first tries count. Answering the same question again, however often, changes nothing,
//      so the estimate cannot be raised by memorising the bank.
//   2. It stops at what the bank can vouch for: the level of the hardest questions the bank holds.
//   3. It stops at what the student has shown. Doing well on medium questions cannot, by itself,
//      produce a top score: the estimate goes at most one level beyond the hardest questions the
//      student has answered RIGHT, and the top of the scale opens only after a real number of right
//      answers at the hardest level. Trying hard questions and missing them opens nothing.
// When either limit is what holds the number down, the app says so instead of guessing.
// It is a guide for study, not a prediction of an official score. It has not been checked against
// real test results.
import type { AppState, Difficulty, Question, Section } from './types';
import { sectionOf } from './adaptive';
import { clamp, expectedScore, INITIAL_RATING, MASTERY_CEIL, MASTERY_FLOOR, MAX_RATING, MIN_RATING, questionRating } from './mastery';

export type Confidence = 'low' | 'medium' | 'high';
/** What is holding an estimate down, if anything. */
export type Limit = 'none' | 'untested' | 'course';
export interface SectionEstimate {
  section: Section;
  score: number;
  confidence: Confidence;
  /** The highest score this section's questions can vouch for. */
  ceiling: number;
  /** True when a limit, not the student's answers, set the score: their real level may be higher. */
  atCeiling: boolean;
  /** 'untested': the student has not yet answered hard enough questions right. 'course': the bank has none harder left to offer. */
  limit: Limit;
  /** How many of this section's questions the student has met, and how many the section holds. */
  met: number;
  inBank: number;
  /** True when nearly every question has been met. Only first tries count, so the estimate can hardly move until new questions arrive. */
  settled: boolean;
}

/** An estimate is shown only after this many answers, so nobody sees a score built on no evidence. */
export const MIN_ANSWERS_FOR_ESTIMATE = 10;
/** Before any evidence, a student is assumed to be within about this many rating points of the starting rating. */
export const PRIOR_SD = 200;
/** The bank "covers" a level once a section holds this many questions at that level or above. */
export const MIN_QUESTIONS_AT_LEVEL = 8;
/** A student has "shown" a level once they have this many right first tries at that level or above. */
export const MIN_RIGHT_AT_LEVEL = 3;
/** The top of the scale needs this many questions at the hardest level: in the bank, and answered right by the student. */
export const MIN_HARDEST_FOR_TOP = 8;
/** Once a student has met this share of a section's questions, its estimate is called settled. */
export const SETTLED_SHARE = 0.9;
/** The rating that earns the very top of the scale: the hardest questions answered right about three times in four. */
export const TOP_SCORE_RATING = 1650;
const HARDEST: Difficulty = 5;
const TOP_SCORE = 800;
const CURVE = 400 / Math.LN10; // the scale of the rating curve in mastery.ts

export function estimateReady(state: AppState): boolean {
  return state.attempts.length >= MIN_ANSWERS_FOR_ESTIMATE;
}

/**
 * A rating on the 200 to 800 scale. Up to the rating of the hardest questions it is the straight
 * line that also turns a skill rating into a mastery percentage. Above that the line flattens, so
 * the last 40 points are earned only by getting most of the hardest questions right.
 */
function ratingToScore(rating: number): number {
  const line = (r: number) => 200 + (600 * (r - MASTERY_FLOOR)) / (MASTERY_CEIL - MASTERY_FLOOR);
  const hardest = questionRating(HARDEST);
  if (rating <= hardest) return roundTo10(line(Math.max(rating, MASTERY_FLOOR)));
  const atHardest = line(hardest);
  return roundTo10(atHardest + (TOP_SCORE - atHardest) * clamp((rating - hardest) / (TOP_SCORE_RATING - hardest), 0, 1));
}

/** The most that questions up to a level can vouch for. `enoughHardest` says whether there is a real sample at the hardest level. */
function scoreAtLevel(level: Difficulty, enoughHardest: boolean): number {
  if (level < HARDEST) return ratingToScore(questionRating(level));
  return enoughHardest ? TOP_SCORE : ratingToScore(questionRating(HARDEST));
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

/** The hardest level with at least `enough` entries at that level or above; 0 when there is none. `count` is indexed by level. */
function levelReached(count: number[], enough: number): number {
  let atOrAbove = 0;
  for (let d = HARDEST as number; d >= 1; d--) {
    atOrAbove += count[d] ?? 0;
    if (atOrAbove >= enough) return d;
  }
  return 0;
}

/** Evidence up to a level vouches for scores one level beyond it, and for the top only with a real sample of the hardest questions. */
function ceilingFor(count: number[], enough: number): number {
  const reached = levelReached(count, enough);
  return scoreAtLevel(Math.min(HARDEST, reached + 1) as Difficulty, reached >= HARDEST && (count[HARDEST] ?? 0) >= MIN_HARDEST_FOR_TOP);
}

/**
 * The highest section score the bank can vouch for: one level beyond the hardest level it covers
 * with a real number of questions. It rises by itself when harder questions are added, and the
 * whole scale opens once the section holds enough questions at the hardest level.
 */
export function sectionCeiling(section: Section, questions: Question[]): number {
  const count = [0, 0, 0, 0, 0, 0];
  for (const q of questions) if (sectionOf(q) === section) count[q.difficulty]++;
  return ceilingFor(count, MIN_QUESTIONS_AT_LEVEL);
}

/**
 * The most a student's own record can vouch for: one level beyond the hardest level they have
 * shown. `right` is the credit earned on first tries at each level, indexed by level: a question
 * answered right without hints counts 1, with hints less, and a miss counts nothing.
 */
export function testedCeiling(right: number[]): number {
  return ceilingFor(right, MIN_RIGHT_AT_LEVEL);
}

export function estimateSection(section: Section, state: AppState, questions: Question[]): SectionEstimate {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const firstTries = state.firstTries ?? {};
  const results: { rating: number; credit: number }[] = [];
  const right = [0, 0, 0, 0, 0, 0];
  for (const [id, credit] of Object.entries(firstTries)) {
    const q = byId.get(id);
    // A question that is not in the bank right now (a pack that has not loaded) is left out.
    if (!q || sectionOf(q) !== section) continue;
    results.push({ rating: questionRating(q.difficulty), credit });
    right[q.difficulty] += credit;
  }
  // What the student could still show: their record, plus every question they have yet to meet answered right.
  const possible = [...right];
  let inBank = 0;
  for (const q of questions) {
    if (sectionOf(q) !== section) continue;
    inBank += 1;
    if (!Object.hasOwn(firstTries, q.id)) possible[q.difficulty] += 1;
  }
  const ceiling = sectionCeiling(section, questions);
  // Too few right answers to have shown any level is no evidence either way: the limit is then the starting score, not below it.
  const shown = levelReached(right, MIN_RIGHT_AT_LEVEL) > 0;
  const tested = Math.max(testedCeiling(right), ratingToScore(INITIAL_RATING));
  const cap = Math.min(ceiling, tested);
  const uncapped = ratingToScore(abilityFrom(results));
  const confidence = results.length < 15 ? 'low' : results.length < 60 ? 'medium' : 'high';
  // A plus sign is shown only when a limit held the number down; the top of the scale needs none.
  const atCeiling = shown && uncapped >= cap && cap < TOP_SCORE;
  // "Answer harder questions right" is only said while there are unmet questions that could lift the limit.
  const canLift = Math.min(ceiling, testedCeiling(possible)) > cap;
  const limit: Limit = !atCeiling ? 'none' : tested < ceiling && canLift ? 'untested' : 'course';
  const settled = inBank > 0 && results.length >= SETTLED_SHARE * inBank;
  return { section, score: Math.min(uncapped, cap), confidence, ceiling, atCeiling, limit, met: results.length, inBank, settled };
}

export function estimateTotal(state: AppState, questions: Question[]) {
  const rw = estimateSection('rw', state, questions);
  const math = estimateSection('math', state, questions);
  // The total is only as trustworthy as its weaker half.
  const order: Confidence[] = ['low', 'medium', 'high'];
  const confidence = order[Math.min(order.indexOf(rw.confidence), order.indexOf(math.confidence))];
  // If either half was held down by a limit, the true total may be higher than the one shown.
  // Harder questions the student has not tried yet come first: that is the limit they can do something about.
  const limit: Limit = rw.limit === 'untested' || math.limit === 'untested' ? 'untested' : rw.limit === 'course' || math.limit === 'course' ? 'course' : 'none';
  return { rw, math, total: rw.score + math.score, confidence, ceiling: rw.ceiling + math.ceiling, atCeiling: rw.atCeiling || math.atCeiling, limit, settled: rw.settled || math.settled };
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
