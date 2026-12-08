// Elo-style mastery model. Each skill has a learner rating, and each question has a
// rating derived from its difficulty. Answering updates the learner's rating toward
// their true ability. This is cheap, explainable, and works offline.
import type { Difficulty, SkillState } from './types';

export const INITIAL_RATING = 900;
export const MIN_RATING = 600;
export const MAX_RATING = 1700;
export const MASTERY_FLOOR = 800;   // rating that maps to 0% mastery
export const MASTERY_CEIL = 1500;   // rating that maps to 100% mastery
export const MASTERED_THRESHOLD = 0.8;
export const MIN_ATTEMPTS_FOR_MASTERY = 3;
/** A skill is never called mastered below this rating: a little above its level-3 questions. */
export const LOWEST_MASTERY_BAR = 1210;

export function questionRating(d: Difficulty): number {
  return 700 + 150 * d; // d1=850 … d5=1450
}

export function expectedScore(learner: number, question: number): number {
  return 1 / (1 + Math.pow(10, (question - learner) / 400));
}

/** Credit for an answer: correct w/o hints = 1, correct with hints is partial, wrong = 0. */
export function answerCredit(correct: boolean, hintsUsed: number): number {
  if (!correct) return 0;
  return Math.max(0.5, 1 - 0.2 * hintsUsed);
}

export function kFactor(attempts: number): number {
  // Learn fast at first, stabilize later.
  return attempts < 5 ? 64 : attempts < 15 ? 40 : 24;
}

export function newSkillState(): SkillState {
  return { rating: INITIAL_RATING, attempts: 0, correct: 0 };
}

export function updateSkill(s: SkillState | undefined, d: Difficulty, correct: boolean, hintsUsed: number, now = new Date()): SkillState {
  const cur = s ?? newSkillState();
  const exp = expectedScore(cur.rating, questionRating(d));
  const credit = answerCredit(correct, hintsUsed);
  const rating = clamp(cur.rating + kFactor(cur.attempts) * (credit - exp), MIN_RATING, MAX_RATING);
  return {
    rating: Math.round(rating),
    attempts: cur.attempts + 1,
    correct: cur.correct + (correct ? 1 : 0),
    lastPracticed: now.toISOString(),
  };
}

/**
 * The rating that counts as mastering a skill: a little above the hardest questions the skill has.
 * A student cannot show more than the questions ask, so a skill whose questions stop at level 3
 * has a lower bar than one that goes to level 4 or 5. With no level given, the bar is the full one.
 */
export function masteryBar(topLevel?: Difficulty): number {
  const full = MASTERY_FLOOR + MASTERED_THRESHOLD * (MASTERY_CEIL - MASTERY_FLOOR);
  return topLevel === undefined ? full : clamp(questionRating(topLevel) + 60, LOWEST_MASTERY_BAR, full);
}

/**
 * Mastery of a skill from 0 to 1. The bar for mastering the skill always sits at 80%, so the
 * percentage means the same thing whether the skill's questions stop at level 3 or go to level 5.
 */
export function mastery(s: SkillState | undefined, topLevel?: Difficulty): number {
  const r = s?.rating ?? INITIAL_RATING;
  const full = MASTERY_FLOOR + (masteryBar(topLevel) - MASTERY_FLOOR) / MASTERED_THRESHOLD;
  return clamp((r - MASTERY_FLOOR) / (full - MASTERY_FLOOR), 0, 1);
}

export function isMastered(s: SkillState | undefined, topLevel?: Difficulty): boolean {
  return !!s && s.attempts >= MIN_ATTEMPTS_FOR_MASTERY && s.rating >= masteryBar(topLevel);
}

/** Difficulty a learner should see next: slightly above current ability ("desirable difficulty"). */
export function targetDifficulty(s: SkillState | undefined): Difficulty {
  const r = (s?.rating ?? INITIAL_RATING) + 60;
  const d = Math.round((r - 700) / 150);
  return clamp(d, 1, 5) as Difficulty;
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}
