// "Start today's session": one clear next step, plus grade-aware pacing.
import type { AppState, Domain, Skill, StageId } from './types';
import { recommend } from './recommender';
import { dueReviews } from './review';
import { todayKey } from './storage';

export type TodayPlan =
  | { kind: 'review'; count: number; title: string; detail: string }
  | { kind: 'practice'; skill: Skill; title: string; detail: string }
  | { kind: 'rest'; title: string; detail: string };

/** Due reviews come first (they are time-sensitive), then the top recommended skill. */
export function todayPlan(state: AppState, skills: Skill[], domains: Domain[], now = new Date(), has?: (questionId: string) => boolean): TodayPlan {
  const due = dueReviews(state.review, now, has).length;
  if (due > 0) {
    return { kind: 'review', count: due, title: `Review ${due} missed question${due === 1 ? '' : 's'}`, detail: 'These are due today. Getting them right now makes them stick.' };
  }
  const [top] = recommend(state, skills, domains, now, 1);
  if (top) return { kind: 'practice', skill: top.skill, title: `Practice: ${top.skill.name}`, detail: top.reason };
  return { kind: 'rest', title: 'All caught up', detail: 'Nothing is due. Try a mini-test or revisit a lesson.' };
}

export function goalReachedToday(state: AppState, now = new Date()): boolean {
  const goal = state.profile?.dailyMinutes;
  return !!goal && (state.studyLog[todayKey(now)] ?? 0) >= goal;
}

/** The stage a student in each grade typically works in. Used for a gentle pacing note only. */
const TYPICAL_STAGE: Record<number, StageId> = { 9: 1, 10: 3, 11: 4, 12: 5 };

export interface Pace { status: 'ahead' | 'on-track' | 'catch-up'; typicalStage: StageId; message: string; }

export function gradePace(grade: number, unlockedStage: StageId): Pace {
  const typicalStage = TYPICAL_STAGE[grade] ?? 1;
  if (unlockedStage > typicalStage) {
    return { status: 'ahead', typicalStage, message: `You are ahead of the usual pace for Grade ${grade}. Keep climbing!` };
  }
  if (unlockedStage === typicalStage) {
    return { status: 'on-track', typicalStage, message: `You are right on pace for Grade ${grade}.` };
  }
  const gap = typicalStage - unlockedStage;
  return {
    status: 'catch-up', typicalStage,
    message: `Most Grade ${grade} students work in Stage ${typicalStage}. You are ${gap} stage${gap === 1 ? '' : 's'} away. Pass checkpoints or retake the placement check to move up faster.`,
  };
}
