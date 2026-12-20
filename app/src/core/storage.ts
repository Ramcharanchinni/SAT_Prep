// Local-first persistence with schema versioning and corruption recovery.
// A future sync backend can store this same AppState shape unchanged.
import type { AppState } from './types';
import { answerCredit } from './mastery';
import { DEFAULT_THEME } from './themes';

export const SCHEMA_VERSION = 1;
/** Where the student's progress is kept on the device. */
export const STATE_KEY = 'sat-ascend:state';
const KEY = STATE_KEY;
const MAX_ATTEMPTS_KEPT = 2000;
/** Far more than the question bank holds; a bound so a damaged or hostile save cannot grow without limit. */
export const MAX_FIRST_TRIES_KEPT = 5000;

export function defaultState(): AppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    unlockedStage: 1,
    skills: {},
    review: [],
    attempts: [],
    tests: [],
    studyLog: {},
    lessonsDone: [],
    firstTries: {},
    vocab: {},
    settings: { breakEveryMinutes: 25, lateNightReminder: true, tourSeen: false, largeText: false, theme: DEFAULT_THEME, syncEnabled: false },
  };
}

export function migrate(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') return defaultState();
  const s = raw as Partial<AppState>;
  // Future migrations go here: if (s.schemaVersion === 1) { ... s.schemaVersion = 2 }
  const base = defaultState();
  return {
    ...base,
    ...s,
    settings: { ...base.settings, ...(s.settings ?? {}) },
    skills: s.skills ?? {},
    review: Array.isArray(s.review) ? s.review : [],
    attempts: Array.isArray(s.attempts) ? s.attempts.slice(-MAX_ATTEMPTS_KEPT) : [],
    tests: Array.isArray(s.tests) ? s.tests : [],
    studyLog: s.studyLog ?? {},
    lessonsDone: Array.isArray(s.lessonsDone) ? [...new Set(s.lessonsDone.filter((x): x is string => typeof x === 'string'))].slice(0, 500) : [],
    firstTries: firstTriesOf(s),
    vocab: vocabOf(s),
    schemaVersion: SCHEMA_VERSION,
  };
}

/** The vocabulary record of a save, with anything that is not a small whole number left out. */
function vocabOf(s: Partial<AppState>): Record<string, number> {
  const kept: Record<string, number> = {};
  const saved = s.vocab;
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return kept;
  for (const [word, run] of Object.entries(saved).slice(0, 2000)) if (Number.isInteger(run) && run >= 0 && run <= 5 && word.length <= 40) kept[word] = run;
  return kept;
}

/** The first-try record of a save. A save from before these were kept gets them from its answer log. */
function firstTriesOf(s: Partial<AppState>): Record<string, number> {
  const kept: Record<string, number> = {};
  const saved = s.firstTries;
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const [id, v] of Object.entries(saved).slice(0, MAX_FIRST_TRIES_KEPT)) if (typeof v === 'number' && v >= 0 && v <= 1) kept[id] = v;
    return kept;
  }
  // The earliest answer to each question that is still in the log stands in for the first try.
  for (const a of Array.isArray(s.attempts) ? s.attempts : []) {
    if (a && typeof a.questionId === 'string' && !Object.hasOwn(kept, a.questionId)) kept[a.questionId] = answerCredit(!!a.correct, Number(a.hintsUsed) || 0);
  }
  return kept;
}

export function loadState(store: Pick<Storage, 'getItem' | 'setItem'> = localStorage): AppState {
  const txt = store.getItem(KEY);
  if (!txt) return defaultState();
  try {
    return migrate(JSON.parse(txt));
  } catch {
    // Corrupted data: keep a backup instead of silently destroying progress.
    store.setItem(`${KEY}:corrupt-backup`, txt);
    return defaultState();
  }
}

export function saveState(state: AppState, store: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    store.setItem(KEY, JSON.stringify({ ...state, attempts: state.attempts.slice(-MAX_ATTEMPTS_KEPT) }));
  } catch {
    /* storage full or blocked (private mode). The app keeps working in memory. */
  }
}

/** Reads an exported progress file. Rejects anything that is not a SAT Ascend export. */
export function importState(text: string): { ok: true; state: AppState } | { ok: false; error: string } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, error: 'That file is not valid JSON.' }; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, error: 'That file is not a SAT Ascend progress export.' };
  const r = raw as Partial<AppState>;
  if (typeof r.schemaVersion !== 'number' || typeof r.skills !== 'object' || !Array.isArray(r.attempts)) {
    return { ok: false, error: 'That file is not a SAT Ascend progress export.' };
  }
  if (r.schemaVersion > SCHEMA_VERSION) return { ok: false, error: 'That file comes from a newer version of the app. Update the app first.' };
  return { ok: true, state: migrate(raw) };
}

export function clearState(store: Pick<Storage, 'removeItem'> = localStorage): void {
  store.removeItem(KEY);
}

export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function streakDays(log: Record<string, number>, now = new Date()): number {
  let streak = 0;
  const d = new Date(now);
  if (!log[todayKey(d)]) d.setDate(d.getDate() - 1); // today not started yet is not a broken streak
  while (log[todayKey(d)]) { streak++; d.setDate(d.getDate() - 1); }
  return streak;
}
