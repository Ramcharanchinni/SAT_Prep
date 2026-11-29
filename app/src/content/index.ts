import type { Question } from '../core/types';
import { MATH_QUESTIONS } from './questions-math';
import { RW_QUESTIONS } from './questions-rw';

export * from './curriculum';
export const QUESTIONS: Question[] = [...MATH_QUESTIONS, ...RW_QUESTIONS];
export const questionById = new Map(QUESTIONS.map((q) => [q.id, q]));
export function questionsForSkill(skillId: string): Question[] {
  return QUESTIONS.filter((q) => q.skillId === skillId);
}
