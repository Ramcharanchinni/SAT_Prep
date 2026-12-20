import type { Difficulty, Question } from '../core/types';
import { skillById, SKILLS } from './curriculum';
import { MATH_QUESTIONS } from './questions-math';
import { MATH_QUESTIONS_2 } from './questions-math-2';
import { RW_QUESTIONS } from './questions-rw';
import { RW_QUESTIONS_2 } from './questions-rw-2';

export * from './curriculum';
export * from './vocab';

/**
 * The question bank. It starts with the questions built into the app and grows when
 * content packs are loaded (see ui/contentUpdates.ts). The array and the map are
 * extended in place, so every part of the app that holds them sees new questions at once.
 */
export const QUESTIONS: Question[] = [...MATH_QUESTIONS, ...RW_QUESTIONS, ...MATH_QUESTIONS_2, ...RW_QUESTIONS_2];
export const BUILT_IN_COUNT = QUESTIONS.length;
export const questionById = new Map(QUESTIONS.map((q) => [q.id, q]));

/** Records on each skill the hardest level its questions reach, which sets the bar for mastering it. */
function markTopLevels(): void {
  const top = new Map<string, Difficulty>();
  for (const q of QUESTIONS) if (q.difficulty > (top.get(q.skillId) ?? 0)) top.set(q.skillId, q.difficulty);
  for (const s of SKILLS) s.topLevel = top.get(s.id);
}
markTopLevels();

/** True when the question is in the bank right now. Pack questions are missing until their pack has loaded. */
export const hasQuestion = (id: string): boolean => questionById.has(id);

/**
 * Which missed questions can come back for review at this point in the climb: those in the bank
 * whose skill's stage is open. A hard question from a stage that is still locked (met in the
 * placement check or a mini-test) waits in the queue until the student gets there.
 */
export const reviewableAt = (unlockedStage: number) => (id: string): boolean => {
  const q = questionById.get(id);
  return !!q && (skillById.get(q.skillId)?.stage ?? 1) <= unlockedStage;
};

export function questionsForSkill(skillId: string): Question[] {
  return QUESTIONS.filter((q) => q.skillId === skillId);
}

/** Adds already-checked questions. Ids that exist are skipped, so loading a pack twice is harmless. Returns how many were added. */
export function addQuestions(list: Question[]): number {
  let added = 0;
  for (const q of list) {
    if (questionById.has(q.id)) continue;
    questionById.set(q.id, q);
    QUESTIONS.push(q);
    added += 1;
  }
  if (added) markTopLevels();
  return added;
}
