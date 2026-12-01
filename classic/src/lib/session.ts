// A sitting of a test: which section the student is in, what they have answered, flagged and
// crossed out, and how much time is left. Every function here takes a session and returns a new
// one, so the screen never changes a session directly and the same rules can be tested alone.
import { isGridCorrect } from './gridin';
import { bucketOf, project, RAW_MAX, scale, type RawScores, type ScaledScores } from './scoring';
import type { Question, SectionId, TestDef } from './types';

export interface Session {
  id: string;
  testId: string;
  /** A full test takes every section in order. A drill takes the sections the student picked. */
  mode: 'full' | 'drill';
  sectionIds: SectionId[];
  /** Which of `sectionIds` the student is in. */
  sectionIndex: number;
  questionIndex: number;
  /**
   * running: the clock is going.  ready: the next section's cover page is showing and its clock has not started.
   * done: every section has been handed in.
   */
  phase: 'ready' | 'running' | 'done';
  paused: boolean;
  timerHidden: boolean;
  /** Seconds left in the current section. */
  remaining: number;
  /** Question id -> the answer: a choice's position as '0' to '3', or what was written in the grid. */
  answers: Record<string, string>;
  /** Ids of questions marked to look at again. */
  flags: string[];
  /** Question id -> positions of the choices the student has crossed out. */
  strikes: Record<string, number[]>;
  /** Seconds used in each finished section. */
  spent: Partial<Record<SectionId, number>>;
  startedAt: string;
}

const sectionOf = (test: TestDef, id: SectionId) => test.sections.find((s) => s.id === id)!;
export const currentSection = (test: TestDef, s: Session) => sectionOf(test, s.sectionIds[s.sectionIndex]);

export function start(test: TestDef, mode: Session['mode'], sectionIds: SectionId[], now = new Date()): Session {
  const ids = test.sections.map((s) => s.id).filter((id) => sectionIds.includes(id)); // always in test order
  return {
    id: `${test.id}-${now.getTime()}`, testId: test.id, mode, sectionIds: ids, sectionIndex: 0, questionIndex: 0,
    phase: 'ready', paused: false, timerHidden: false, remaining: sectionOf(test, ids[0]).minutes * 60,
    answers: {}, flags: [], strikes: {}, spent: {}, startedAt: now.toISOString(),
  };
}

/** Leaves the cover page and starts the section's clock. */
export const begin = (s: Session): Session => (s.phase === 'ready' ? { ...s, phase: 'running', paused: false } : s);

const live = (s: Session) => s.phase === 'running' && !s.paused;

/** Records an answer. An empty answer clears it. Choosing a crossed-out choice un-crosses it. */
export function answer(s: Session, questionId: string, value: string): Session {
  if (!live(s)) return s;
  const answers = { ...s.answers };
  if (value === '') delete answers[questionId]; else answers[questionId] = value;
  const struck = s.strikes[questionId] ?? [];
  const strikes = struck.includes(Number(value)) ? { ...s.strikes, [questionId]: struck.filter((i) => i !== Number(value)) } : s.strikes;
  return { ...s, answers, strikes };
}

export function toggleFlag(s: Session, questionId: string): Session {
  if (!live(s)) return s;
  return { ...s, flags: s.flags.includes(questionId) ? s.flags.filter((id) => id !== questionId) : [...s.flags, questionId] };
}

/** Crosses a choice out, or restores it. Crossing out the chosen answer also un-chooses it. */
export function toggleStrike(s: Session, questionId: string, choice: number): Session {
  if (!live(s)) return s;
  const struck = s.strikes[questionId] ?? [];
  const next = struck.includes(choice) ? struck.filter((i) => i !== choice) : [...struck, choice].sort();
  const answers = { ...s.answers };
  if (!struck.includes(choice) && answers[questionId] === String(choice)) delete answers[questionId];
  return { ...s, strikes: { ...s.strikes, [questionId]: next }, answers };
}

export function goTo(s: Session, questionIndex: number, test: TestDef): Session {
  const count = currentSection(test, s).questions.length;
  return { ...s, questionIndex: Math.min(count - 1, Math.max(0, questionIndex)) };
}

export const pause = (s: Session): Session => (s.phase === 'running' ? { ...s, paused: true } : s);
export const resume = (s: Session): Session => ({ ...s, paused: false });
export const toggleTimer = (s: Session): Session => ({ ...s, timerHidden: !s.timerHidden });

/** Hands in the current section and moves to the next one's cover page, or finishes the test. */
export function submitSection(s: Session, test: TestDef): Session {
  if (s.phase !== 'running') return s;
  const section = currentSection(test, s);
  const spent = { ...s.spent, [section.id]: section.minutes * 60 - Math.max(0, s.remaining) };
  const next = s.sectionIndex + 1;
  if (next >= s.sectionIds.length) return { ...s, spent, phase: 'done', paused: false, remaining: 0 };
  return { ...s, spent, sectionIndex: next, questionIndex: 0, phase: 'ready', paused: false, remaining: sectionOf(test, s.sectionIds[next]).minutes * 60 };
}

/** Moves the clock on. When a section's time runs out it is handed in as it stands, as in the test room. */
export function tick(s: Session, seconds: number, test: TestDef): Session {
  if (!live(s) || seconds <= 0) return s;
  const remaining = s.remaining - seconds;
  return remaining > 0 ? { ...s, remaining } : submitSection({ ...s, remaining: 0 }, test);
}

// ---------- Marking ----------

export function isCorrect(q: Question, response: string | undefined): boolean {
  if (response === undefined || response === '') return false;
  return q.kind === 'choice' ? Number(response) === q.answer : isGridCorrect(response, q.accepted);
}

export interface SectionResult { id: SectionId; title: string; correct: number; total: number; seconds: number; }

/** A finished sitting, as it is kept in the list of past scores. */
export interface Attempt {
  id: string;
  testId: string;
  testTitle: string;
  mode: Session['mode'];
  finishedAt: string;
  sections: SectionResult[];
  /** What the student answered, so the review screen can be shown again later. */
  answers: Record<string, string>;
  /** Scaled scores. Present only when all four sections were taken; a drill has raw scores alone. */
  scores?: ScaledScores;
  /** The raw scores the scaled scores were worked out from, after stretching to the real test's length. */
  projected?: RawScores;
}

export function grade(test: TestDef, s: Session, now = new Date()): Attempt {
  const sections = s.sectionIds.map((id) => {
    const section = sectionOf(test, id);
    return { id, title: section.title, correct: section.questions.filter((q) => isCorrect(q, s.answers[q.id])).length, total: section.questions.length, seconds: s.spent[id] ?? 0 };
  });
  const attempt: Attempt = { id: s.id, testId: test.id, testTitle: test.title, mode: s.mode, finishedAt: now.toISOString(), sections, answers: s.answers };
  if (s.mode === 'full' && test.sections.every((sec) => s.sectionIds.includes(sec.id))) {
    const sum = (bucket: keyof RawScores, field: 'correct' | 'total') => sections.filter((r) => bucketOf(r.id) === bucket).reduce((a, r) => a + r[field], 0);
    const projected: RawScores = {
      reading: project(sum('reading', 'correct'), sum('reading', 'total'), RAW_MAX.reading),
      writing: project(sum('writing', 'correct'), sum('writing', 'total'), RAW_MAX.writing),
      math: project(sum('math', 'correct'), sum('math', 'total'), RAW_MAX.math),
    };
    attempt.projected = projected;
    attempt.scores = scale(projected);
  }
  return attempt;
}

export function countUnanswered(test: TestDef, s: Session): number {
  return currentSection(test, s).questions.filter((q) => !s.answers[q.id]).length;
}
export function countFlagged(test: TestDef, s: Session): number {
  return currentSection(test, s).questions.filter((q) => s.flags.includes(q.id)).length;
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
