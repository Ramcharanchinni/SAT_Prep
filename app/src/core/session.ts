// Pure state transitions. The UI never mutates AppState directly; it calls these.
import type { AppState, Question, StageId, TestResult } from './types';
import { answerCredit, updateSkill } from './mastery';
import { scheduleReview } from './review';
import { todayKey } from './storage';

export interface AnswerInput { question: Question; correct: boolean; hintsUsed: number; seconds: number; }

export function recordAnswer(state: AppState, a: AnswerInput, now = new Date()): AppState {
  const { question: q } = a;
  const seconds = Math.max(1, Math.min(600, Math.round(a.seconds))); // clamp runaway timers (tab left open)
  const day = todayKey(now);
  const firstTries = state.firstTries ?? {};
  return {
    ...state,
    // Only the first meeting with a question is kept here. The score estimate reads nothing else, so repeats cannot raise it.
    firstTries: Object.hasOwn(firstTries, q.id) ? firstTries : { ...firstTries, [q.id]: answerCredit(a.correct, a.hintsUsed) },
    skills: { ...state.skills, [q.skillId]: updateSkill(state.skills[q.skillId], q.difficulty, a.correct, a.hintsUsed, now) },
    review: scheduleReview(state.review, q.id, a.correct, now),
    attempts: [...state.attempts, { questionId: q.id, skillId: q.skillId, correct: a.correct, hintsUsed: a.hintsUsed, seconds, at: now.toISOString() }],
    // Kept to 0.01 min so quick answers still count toward the day (and the streak).
    studyLog: { ...state.studyLog, [day]: Math.round(((state.studyLog[day] ?? 0) + seconds / 60) * 100) / 100 },
  };
}

export function recordTest(state: AppState, t: Omit<TestResult, 'id' | 'at'>, now = new Date()): AppState {
  const result: TestResult = { ...t, id: `${t.kind}-${now.getTime()}`, at: now.toISOString() };
  let unlockedStage = state.unlockedStage;
  if (t.kind === 'checkpoint' && t.passed && t.stage && t.stage === state.unlockedStage && t.stage < 5) {
    unlockedStage = (t.stage + 1) as StageId;
  }
  return { ...state, tests: [...state.tests, result], unlockedStage };
}

export function applyPlacement(state: AppState, stage: StageId): AppState {
  return { ...state, unlockedStage: Math.max(state.unlockedStage, stage) as StageId };
}

/** Records that the student read a lesson to the end. Safe to call more than once. */
export function markLessonDone(state: AppState, skillId: string): AppState {
  const done = state.lessonsDone ?? [];
  return done.includes(skillId) ? state : { ...state, lessonsDone: [...done, skillId] };
}
