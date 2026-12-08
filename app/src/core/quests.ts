// Daily quests: three small goals for today, worked out from what the student has already done.
// Nothing extra is stored, and the third quest is the student's own daily goal, so the quests can
// never ask for more study than the wellbeing limits allow.
import type { AppState } from './types';
import { todayKey } from './storage';

export interface Quest {
  id: 'answer' | 'run' | 'goal';
  /** A name from the app's icon set. */
  icon: string;
  title: string;
  /** How far along the student is, never more than `target`. */
  progress: number;
  target: number;
  unit: string;
  done: boolean;
}

export const QUEST_ANSWERS = 5;
export const QUEST_RUN = 3;

/** The longest run of correct answers in a row, in the order they were given. */
export function bestRun(results: boolean[]): number {
  let best = 0;
  let run = 0;
  for (const ok of results) { run = ok ? run + 1 : 0; best = Math.max(best, run); }
  return best;
}

export function dailyQuests(state: AppState, now = new Date()): Quest[] {
  const day = todayKey(now);
  const today = state.attempts.filter((a) => todayKey(new Date(a.at)) === day);
  const goal = state.profile?.dailyMinutes ?? 30;
  const minutes = Math.floor(state.studyLog[day] ?? 0);
  const quest = (id: Quest['id'], icon: string, title: string, value: number, target: number, unit: string): Quest =>
    ({ id, icon, title, progress: Math.min(value, target), target, unit, done: value >= target });
  return [
    quest('answer', 'boot', `Answer ${QUEST_ANSWERS} questions`, today.length, QUEST_ANSWERS, 'answered'),
    quest('run', 'bolt', `Get ${QUEST_RUN} right in a row`, bestRun(today.map((a) => a.correct)), QUEST_RUN, 'in a row'),
    quest('goal', 'target', `Study for ${goal} minutes`, minutes, goal, 'min'),
  ];
}

/** The last seven days, oldest first, for the week strip on Home. */
export function weekStrip(log: Record<string, number>, now = new Date()): { key: string; letter: string; studied: boolean; today: boolean }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    const key = todayKey(d);
    return { key, letter: 'SMTWTFS'[d.getDay()], studied: (log[key] ?? 0) > 0, today: i === 6 };
  });
}
