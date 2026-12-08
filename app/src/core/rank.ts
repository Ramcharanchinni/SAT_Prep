// Trail rank: a title that grows with effort. Points come from counters the app already keeps,
// so nothing extra is stored and the rank can never drift out of step with the student's record.
// Wrong answers still earn a little: trying is how learning happens, and the rank should say so.
import type { AppState } from './types';

export const POINTS = { correct: 10, attempt: 2, lesson: 25, checkpoint: 50, miniTest: 20 };

export const RANKS: { name: string; at: number }[] = [
  { name: 'Day Hiker', at: 0 },
  { name: 'Trail Scout', at: 150 },
  { name: 'Pathfinder', at: 400 },
  { name: 'Ridge Runner', at: 900 },
  { name: 'Mountaineer', at: 1800 },
  { name: 'Summit Guide', at: 3500 },
];

export function trailPoints(state: AppState): number {
  const skills = Object.values(state.skills);
  const correct = skills.reduce((a, s) => a + s.correct, 0);
  const missed = skills.reduce((a, s) => a + Math.max(0, s.attempts - s.correct), 0);
  // A checkpoint counts once per stage, however many times it is retaken.
  const stagesPassed = new Set(state.tests.filter((t) => t.kind === 'checkpoint' && t.passed && t.stage).map((t) => t.stage)).size;
  const miniTests = state.tests.filter((t) => t.kind === 'mock-rw' || t.kind === 'mock-math').length;
  return correct * POINTS.correct + missed * POINTS.attempt + (state.lessonsDone?.length ?? 0) * POINTS.lesson
    + stagesPassed * POINTS.checkpoint + miniTests * POINTS.miniTest;
}

export interface Rank {
  /** Position in RANKS, from 0. */
  level: number;
  name: string;
  points: number;
  /** The next rank up, or undefined at the top. */
  next?: { name: string; at: number };
  /** How far through the current rank the student is, 0 to 1. At the top rank it is 1. */
  progress: number;
}

export function rankFor(points: number): Rank {
  let level = 0;
  for (let i = 0; i < RANKS.length; i++) if (points >= RANKS[i].at) level = i;
  const next = RANKS[level + 1];
  const floor = RANKS[level].at;
  return { level, name: RANKS[level].name, points, next, progress: next ? (points - floor) / (next.at - floor) : 1 };
}

export const rankOf = (state: AppState): Rank => rankFor(trailPoints(state));
