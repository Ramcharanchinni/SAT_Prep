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

/** A question more than this many levels from the student's target is served only when nothing nearer is left. */
const FAR_LEVELS = 2;

/** Where each question answered in the last `span` answers sits in that run: a larger number is more recent. */
export function lastAnswered(state: AppState, span: number): Map<string, number> {
  const when = new Map<string, number>();
  state.attempts.slice(-span).forEach((a, i) => when.set(a.questionId, i));
  return when;
}

/**
 * The order in which one skill's questions are served.
 *  1. Questions within two levels of the target come before those further off: a question three
 *     levels too hard or too easy teaches little.
 *  2. Within each group, questions not answered lately come first, nearest the target first.
 *  3. Then the ones answered lately, longest ago first. So when a student has been through a small
 *     pool, it comes round in turn; the same handful is not served again and again.
 */
export function practiceOrder(pool: Question[], target: number, when: Map<string, number>): Question[] {
  const off = (q: Question) => Math.abs(q.difficulty - target);
  const far = (q: Question) => Number(off(q) > FAR_LEVELS);
  const last = (q: Question) => when.get(q.id) ?? -1;
  return [...pool].sort((a, b) => far(a) - far(b) || last(a) - last(b) || off(a) - off(b) || a.difficulty - b.difficulty);
}

/** Practice set for one skill: near the target difficulty, with recently answered questions last. */
export function buildPractice(skillId: string, state: AppState, questions: Question[], size = 5): Question[] {
  const pool = questions.filter((q) => q.skillId === skillId);
  return practiceOrder(pool, targetDifficulty(state.skills[skillId]), lastAnswered(state, 40)).slice(0, size);
}

/**
 * The questions a lesson ends with: the gentlest ones the skill has, so a student can use what
 * they have just read. Questions they have never met come first.
 */
export function buildTryIt(skillId: string, state: AppState, questions: Question[], size = 2): Question[] {
  const met = state.firstTries ?? {};
  return questions
    .filter((q) => q.skillId === skillId)
    .sort((a, b) => Number(Object.hasOwn(met, a.id)) - Number(Object.hasOwn(met, b.id)) || a.difficulty - b.difficulty || a.id.localeCompare(b.id))
    .slice(0, size);
}

/**
 * Stage checkpoint: questions from skills up to this stage, near the stage's difficulty.
 * `met` says which questions the student has answered before. A question they have met is swapped
 * for one of the same level they have not, where there is one, so the checkpoint tests the skill
 * and not the memory of an explanation, without becoming harder or easier.
 */
export function buildCheckpoint(stage: StageId, skills: Skill[], questions: Question[], rng: Rng = Math.random, size = 10, met: (questionId: string) => boolean = () => false): Question[] {
  const ids = new Set(skills.filter((s) => s.stage <= stage).map((s) => s.id));
  const currentIds = new Set(skills.filter((s) => s.stage === stage).map((s) => s.id));
  const eligible = questions.filter((q) => ids.has(q.skillId));
  // The bank may not reach the stage's level yet. Then the checkpoint sits at the hardest level it does have.
  const level = Math.min(stage, eligible.reduce((top, q) => Math.max(top, q.difficulty), 1));
  const pool = eligible.filter((q) => Math.abs(q.difficulty - level) <= 1);
  // Weight towards the current stage's skills (at least 60%).
  const cur = shuffle(pool.filter((q) => currentIds.has(q.skillId)), rng);
  const prev = shuffle(pool.filter((q) => !currentIds.has(q.skillId)), rng);
  const nCur = Math.min(cur.length, Math.max(Math.ceil(size * 0.6), size - prev.length));
  const take = (list: Question[], n: number): Question[] => {
    const spare = list.slice(n).filter((q) => !met(q.id));
    return list.slice(0, n).map((q) => {
      const i = met(q.id) ? spare.findIndex((s) => s.difficulty === q.difficulty) : -1;
      return i < 0 ? q : spare.splice(i, 1)[0];
    });
  };
  const picked = [...take(cur, nCur), ...take(prev, size - nCur)];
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

export type ModuleKind = 'm1' | 'easier' | 'harder';

/**
 * How many questions of each difficulty a module of 8 aims for, most important level first.
 * Module 1 is a spread around the middle; module 2 leans easier or harder, as on the real test.
 */
export const MODULE_MIX: Record<ModuleKind, [Difficulty, number][]> = {
  m1: [[3, 3], [2, 3], [4, 2]],
  easier: [[2, 3], [1, 3], [3, 2]],
  harder: [[4, 4], [5, 3], [3, 1]],
};

/** Adaptive mock section, in the style of the real digital SAT: module 2 difficulty depends on module 1. */
export function buildModule(section: Section, kind: ModuleKind, questions: Question[], exclude: Set<string>, rng: Rng = Math.random, size = 8): Question[] {
  const mix = MODULE_MIX[kind];
  const pools = new Map(mix.map(([d]) => [d, shuffle(questions.filter((q) => sectionOf(q) === section && !exclude.has(q.id) && q.difficulty === d), rng)]));
  const picked: Question[] = [];
  // Each level gets its share first. If a level runs short, the gap is filled from the others in the mix's order.
  for (const [d, share] of mix) picked.push(...pools.get(d)!.splice(0, Math.round((share * size) / 8)));
  for (const [d] of mix) picked.push(...pools.get(d)!.splice(0, Math.max(0, size - picked.length)));
  // Shown from easiest to hardest, like a real module.
  return picked.slice(0, size).sort((a, b) => a.difficulty - b.difficulty);
}

export function sectionOf(q: Question): Section {
  return q.skillId.startsWith('m-') ? 'math' : 'rw';
}

// ---------- Choice order ----------
// The answer key must never be guessable from position. Choices are re-ordered each time a
// question is served: numeric choices go in ascending order, as on the real test, and all
// other choices are shuffled. The answer index and the per-choice notes move with them.

/** Reads a choice such as "−4", "$64.80", "90%", "1/3" or "1,200" as a number; anything else is not numeric. */
export function choiceValue(text: string): number | null {
  const t = text.trim().replace(/[−–]/g, '-').replace(/[$,%\s]/g, '');
  if (/^-?\d+\/\d+$/.test(t)) { const [n, d] = t.split('/').map(Number); return d === 0 ? null : n / d; }
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

export function arrangeChoices<T extends Question>(q: T, rng: Rng = Math.random): T {
  if (q.type !== 'mcq') return q;
  const values = q.choices.map(choiceValue);
  const numeric = values.every((v) => v !== null) && new Set(values).size === 4;
  const order = numeric ? [0, 1, 2, 3].sort((a, b) => (values[a] as number) - (values[b] as number)) : shuffle([0, 1, 2, 3], rng);
  return {
    ...q,
    choices: order.map((i) => q.choices[i]) as [string, string, string, string],
    answer: order.indexOf(q.answer) as 0 | 1 | 2 | 3,
    ...(q.whyWrong ? { whyWrong: order.map((i) => q.whyWrong![i]) } : {}),
  };
}

export function arrangeAll(list: Question[], rng: Rng = Math.random): Question[] {
  return list.map((q) => arrangeChoices(q, rng));
}
