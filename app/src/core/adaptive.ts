// Question selection for practice, checkpoints, diagnostic and adaptive mock tests.
import type { AppState, Difficulty, Question, Section, Skill, StageId } from './types';
import { targetDifficulty } from './mastery';

export type Rng = () => number;

export function shuffle<T>(arr: T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Practice set for one skill: ordered by closeness to target difficulty, recently-seen questions last. */
export function buildPractice(skillId: string, state: AppState, questions: Question[], size = 5): Question[] {
  const pool = questions.filter((q) => q.skillId === skillId);
  const target = targetDifficulty(state.skills[skillId]);
  const recent = new Set(state.attempts.slice(-40).map((a) => a.questionId));
  return [...pool]
    .sort((a, b) => {
      const ra = recent.has(a.id) ? 1 : 0;
      const rb = recent.has(b.id) ? 1 : 0;
      if (ra !== rb) return ra - rb;
      return Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target) || a.difficulty - b.difficulty;
    })
    .slice(0, size);
}

/** Stage checkpoint: questions from skills up to this stage, near the stage's difficulty. */
export function buildCheckpoint(stage: StageId, skills: Skill[], questions: Question[], rng: Rng = Math.random, size = 10): Question[] {
  const ids = new Set(skills.filter((s) => s.stage <= stage).map((s) => s.id));
  const currentIds = new Set(skills.filter((s) => s.stage === stage).map((s) => s.id));
  const pool = questions.filter((q) => ids.has(q.skillId) && Math.abs(q.difficulty - stage) <= 1);
  // Weight towards the current stage's skills (at least 60%).
  const cur = shuffle(pool.filter((q) => currentIds.has(q.skillId)), rng);
  const prev = shuffle(pool.filter((q) => !currentIds.has(q.skillId)), rng);
  const nCur = Math.min(cur.length, Math.max(Math.ceil(size * 0.6), size - prev.length));
  const picked = [...cur.slice(0, nCur), ...prev.slice(0, size - nCur)];
  return shuffle(picked, rng).slice(0, size);
}

/** Diagnostic: a spread of easy → hard questions across both sections. */
export function buildDiagnostic(questions: Question[], rng: Rng = Math.random): Question[] {
  const out: Question[] = [];
  for (const section of ['rw', 'math'] as Section[]) {
    for (const d of [1, 2, 3, 4, 5] as Difficulty[]) {
      const pool = shuffle(questions.filter((q) => sectionOf(q) === section && q.difficulty === d), rng);
      out.push(...pool.slice(0, d === 3 ? 2 : 1));
    }
  }
  return out;
}

/** Grades 11–12 may place one stage higher, because they have less time before test day. */
export function maxPlacementForGrade(grade: number | undefined): StageId {
  return grade !== undefined && grade >= 11 ? 4 : 3;
}

export function placementFromDiagnostic(results: { difficulty: Difficulty; correct: boolean }[], maxStage: StageId = 3): StageId {
  // Highest difficulty band where the learner got ≥ 2/3 of questions right, capped at maxStage.
  let stage: StageId = 1;
  for (const d of [1, 2, 3, 4] as Difficulty[]) {
    const band = results.filter((r) => r.difficulty === d);
    if (!band.length) continue;
    const rate = band.filter((r) => r.correct).length / band.length;
    if (rate >= 0.66) stage = Math.min(maxStage, d + 1) as StageId; else break;
  }
  return stage;
}

/** Adaptive mock section, in the style of the real digital SAT: module 2 difficulty depends on module 1. */
export function buildModule(section: Section, kind: 'm1' | 'easier' | 'harder', questions: Question[], exclude: Set<string>, rng: Rng = Math.random, size = 8): Question[] {
  const range: Record<typeof kind, Difficulty[]> = { m1: [2, 3, 4], easier: [1, 2, 3], harder: [4, 5, 3] };
  const allowed = range[kind];
  const pool = questions.filter((q) => sectionOf(q) === section && !exclude.has(q.id) && allowed.includes(q.difficulty));
  const ranked = shuffle(pool, rng).sort((a, b) => allowed.indexOf(a.difficulty) - allowed.indexOf(b.difficulty));
  // Mix: take from the preferred bands first, then shuffle presentation order.
  return shuffle(ranked.slice(0, size), rng).sort((a, b) => a.difficulty - b.difficulty);
}

export function sectionOf(q: Question): Section {
  return q.skillId.startsWith('m-') ? 'math' : 'rw';
}
