// Everything the site remembers lives in this browser's localStorage: the test in progress
// (answers, flags, crossed-out choices, time left) and the list of past scores. Nothing is sent anywhere.
import type { Attempt, Session } from './session';

const SESSION_KEY = 'classic-sat:session';
const HISTORY_KEY = 'classic-sat:history';
const MAX_ATTEMPTS = 50;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const browser = (): Store | null => { try { return globalThis.localStorage ?? null; } catch { return null; } };

function read<T>(key: string, ok: (v: unknown) => v is T, store: Store | null): T | null {
  try {
    const text = store?.getItem(key);
    if (!text) return null;
    const value: unknown = JSON.parse(text);
    return ok(value) ? value : null;
  } catch { return null; } // damaged or blocked storage: carry on as if nothing was saved
}
function write(key: string, value: unknown, store: Store | null): void {
  try { store?.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked: the test still works for this visit */ }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isSession = (v: unknown): v is Session =>
  isObject(v) && typeof v.id === 'string' && typeof v.testId === 'string' && Array.isArray(v.sectionIds) && typeof v.remaining === 'number'
  && isObject(v.answers) && Array.isArray(v.flags) && isObject(v.strikes) && (v.phase === 'ready' || v.phase === 'running' || v.phase === 'done');
const isAttempt = (v: unknown): v is Attempt => isObject(v) && typeof v.id === 'string' && typeof v.testId === 'string' && Array.isArray(v.sections) && isObject(v.answers);
const isHistory = (v: unknown): v is Attempt[] => Array.isArray(v) && v.every(isAttempt);

/**
 * The test in progress, if there is one. A test that was running when the page closed comes back
 * paused, so no time is lost to a refresh and none is gained while the page was shut.
 */
export function loadSession(store: Store | null = browser()): Session | null {
  const s = read(SESSION_KEY, isSession, store);
  if (!s || s.phase === 'done') return null;
  return s.phase === 'running' ? { ...s, paused: true } : s;
}
export function saveSession(s: Session | null, store: Store | null = browser()): void {
  if (s && s.phase !== 'done') write(SESSION_KEY, s, store);
  else try { store?.removeItem(SESSION_KEY); } catch { /* nothing to remove */ }
}

/** Past scores, newest first. */
export function loadHistory(store: Store | null = browser()): Attempt[] {
  return read(HISTORY_KEY, isHistory, store) ?? [];
}
export function addAttempt(attempt: Attempt, store: Store | null = browser()): Attempt[] {
  const history = [attempt, ...loadHistory(store).filter((a) => a.id !== attempt.id)].slice(0, MAX_ATTEMPTS);
  write(HISTORY_KEY, history, store);
  return history;
}
export function clearHistory(store: Store | null = browser()): void {
  try { store?.removeItem(HISTORY_KEY); } catch { /* nothing to remove */ }
}
