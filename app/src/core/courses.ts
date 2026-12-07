// Subject courses: the same skills as the stage map, grouped by SAT domain so a student
// can work on one subject at a time. Also ranks which subjects are most critical for them.
import type { AppState, Domain, Question, Skill } from './types';
import { isMastered, mastery, targetDifficulty } from './mastery';

export type ModuleStatus = 'locked' | 'new' | 'learning' | 'practising' | 'mastered';

export interface CourseModule {
  skill: Skill;
  status: ModuleStatus;
  mastery: number;
  attempts: number;
  /** The three steps of a module. */
  lessonDone: boolean;
  practised: boolean;
  mastered: boolean;
}

export interface Course {
  domain: Domain;
  modules: CourseModule[];
  /** Steps completed out of 3 per module (lesson read, practised, mastered), 0 to 1. */
  progress: number;
  /** Average mastery across every skill in the subject, 0 to 1. */
  mastery: number;
  masteredCount: number;
  unlockedCount: number;
  /** Points still to gain: exam weight times how far the student is from mastery. Higher means more critical. */
  critical: number;
  /** The first unlocked module that is not yet mastered. */
  next?: CourseModule;
}

/** A module counts as practised after this many answers. */
export const PRACTISED_AFTER = 5;

export function buildCourses(state: AppState, domains: Domain[], skills: Skill[]): Course[] {
  const done = new Set(state.lessonsDone ?? []);
  return domains.map((domain) => {
    const modules: CourseModule[] = skills
      .filter((s) => s.domainId === domain.id)
      .sort((a, b) => a.stage - b.stage)
      .map((skill) => {
        const st = state.skills[skill.id];
        const attempts = st?.attempts ?? 0;
        const locked = skill.stage > state.unlockedStage;
        const mastered = isMastered(st, skill.topLevel);
        const lessonDone = done.has(skill.id);
        const status: ModuleStatus = locked ? 'locked' : mastered ? 'mastered' : attempts > 0 ? 'practising' : lessonDone ? 'learning' : 'new';
        return { skill, status, mastery: mastery(st, skill.topLevel), attempts, lessonDone, practised: attempts >= PRACTISED_AFTER, mastered };
      });
    const steps = modules.reduce((a, m) => a + Number(m.lessonDone) + Number(m.practised) + Number(m.mastered), 0);
    const avg = modules.length ? modules.reduce((a, m) => a + m.mastery, 0) / modules.length : 0;
    return {
      domain, modules,
      progress: modules.length ? steps / (modules.length * 3) : 0,
      mastery: avg,
      masteredCount: modules.filter((m) => m.mastered).length,
      unlockedCount: modules.filter((m) => m.status !== 'locked').length,
      critical: domain.examWeight * (1 - avg),
      next: modules.find((m) => m.status !== 'locked' && !m.mastered),
    };
  });
}

/** The subjects where the most points are still available, most critical first. Fully mastered subjects are left out. */
export function criticalCourses(courses: Course[], limit = 3): Course[] {
  return courses.filter((c) => c.masteredCount < c.modules.length).sort((a, b) => b.critical - a.critical).slice(0, limit);
}

/** Why a subject is critical, in one plain sentence. */
export function criticalReason(c: Course): string {
  const share = `${Math.round(c.domain.examWeight * 100)}% of the ${c.domain.section === 'math' ? 'Math' : 'Reading & Writing'} section`;
  const answered = c.modules.reduce((a, m) => a + m.attempts, 0);
  if (!answered) return `${share}, and you have not started it yet.`;
  return `${share}, and your mastery is ${Math.round(c.mastery * 100)}%.`;
}

/**
 * Mixed practice for one subject: questions from every unlocked skill in it, weakest skills first,
 * each near the student's level for that skill, avoiding recently seen questions where possible.
 */
export function buildCoursePractice(domainId: string, state: AppState, skills: Skill[], questions: Question[], size = 8): Question[] {
  const open = skills.filter((s) => s.domainId === domainId && s.stage <= state.unlockedStage)
    .sort((a, b) => mastery(state.skills[a.id], a.topLevel) - mastery(state.skills[b.id], b.topLevel));
  if (!open.length) return [];
  const recent = new Set(state.attempts.slice(-60).map((a) => a.questionId));
  const pools = open.map((s) => {
    const target = targetDifficulty(state.skills[s.id]);
    return questions.filter((q) => q.skillId === s.id).sort((a, b) =>
      Number(recent.has(a.id)) - Number(recent.has(b.id)) || Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target) || a.difficulty - b.difficulty);
  });
  const picked: Question[] = [];
  for (let round = 0; picked.length < size && pools.some((p) => p.length > round); round++) {
    for (const pool of pools) {
      if (picked.length >= size) break;
      if (pool[round]) picked.push(pool[round]);
    }
  }
  return picked;
}
