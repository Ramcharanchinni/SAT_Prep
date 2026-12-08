// Badges: small rewards derived from AppState. Nothing extra is stored, so they can never drift out of sync.
import type { AppState, Skill } from './types';
import { isMastered } from './mastery';
import { streakDays } from './storage';

/** `icon` is a name from the app's icon set (ui/components/Icon.tsx). */
export interface Badge { id: string; icon: string; name: string; how: string; earned: boolean; }

export function longestStreak(log: Record<string, number>): number {
  const days = Object.keys(log).filter((k) => log[k] > 0).sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of days) {
    const [y, m, d] = k.split('-').map(Number);
    const t = Date.UTC(y, m - 1, d) / 86400000;
    run = prev !== null && t - prev === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export function masteredCount(state: AppState, skills: Skill[]): number {
  return skills.filter((s) => isMastered(state.skills[s.id], s.topLevel)).length;
}

export function badges(state: AppState, skills: Skill[], now = new Date()): Badge[] {
  const answered = state.attempts.length;
  const mastered = masteredCount(state, skills);
  const streak = Math.max(streakDays(state.studyLog, now), longestStreak(state.studyLog));
  const passed = (stage: number) => state.tests.some((t) => t.kind === 'checkpoint' && t.stage === stage && t.passed);
  const mocks = state.tests.filter((t) => t.kind === 'mock-rw' || t.kind === 'mock-math');
  const out: Badge[] = [];
  const add = (b: Omit<Badge, 'earned'>, earned: boolean) => { out.push({ ...b, earned }); };

  add({ id: 'first-step', icon: 'boot', name: 'First step', how: 'Answer your first question.' }, answered >= 1);
  add({ id: 'q-50', icon: 'pencil', name: 'Warmed up', how: 'Answer 50 questions.' }, answered >= 50);
  add({ id: 'q-200', icon: 'book', name: 'Bookworm', how: 'Answer 200 questions.' }, answered >= 200);
  add({ id: 'streak-3', icon: 'flame', name: '3-day streak', how: 'Study 3 days in a row.' }, streak >= 3);
  add({ id: 'streak-7', icon: 'bolt', name: 'Full week', how: 'Study 7 days in a row.' }, streak >= 7);
  add({ id: 'master-1', icon: 'star', name: 'First mastery', how: 'Master one skill.' }, mastered >= 1);
  add({ id: 'master-5', icon: 'medal', name: 'Skill collector', how: 'Master 5 skills.' }, mastered >= 5);
  add({ id: 'master-all', icon: 'crown', name: 'Summit', how: 'Master every skill.' }, skills.length > 0 && mastered >= skills.length);
  for (const stage of [1, 2, 3, 4, 5]) {
    add({ id: `stage-${stage}`, icon: 'mountain', name: `Stage ${stage} cleared`, how: `Pass the Stage ${stage} checkpoint.` }, passed(stage));
  }
  add({ id: 'mock-1', icon: 'stopwatch', name: 'Test day ready', how: 'Finish a timed mini-test.' }, mocks.length >= 1);
  add({ id: 'mock-hard', icon: 'compass', name: 'Hard route', how: 'Reach the harder Module 2 in a mini-test.' }, mocks.some((t) => t.route === 'harder'));
  add({ id: 'review-clear', icon: 'loop', name: 'Clean slate', how: 'Clear your review queue after missing a question.' },
    state.review.length === 0 && state.attempts.some((a) => !a.correct));
  return out;
}

/** Badges earned in `after` that were not earned in `before`. Drives the celebration pop-up. */
export function newlyEarned(before: Badge[], after: Badge[]): Badge[] {
  const had = new Set(before.filter((b) => b.earned).map((b) => b.id));
  return after.filter((b) => b.earned && !had.has(b.id));
}
