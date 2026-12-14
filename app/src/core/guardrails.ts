// Guardrails: rules that protect learners (minors), learning quality and data integrity.
// Each rule is a pure function so it is unit-tested and enforced identically on every platform.
import type { AttemptRecord, Settings } from './types';

// ---------- 1. Input validation (grid-in answers) ----------
// The digital SAT accepts up to 5 characters for a positive answer and 6 for a negative one.
// Only digits, one decimal point, one fraction slash and a leading minus sign are allowed.
const SPR_PATTERN = /^-?(\d+(\.\d*)?|\.\d+|\d+\/\d+)$/;

export function normalizeSpr(raw: string): string {
  return raw.trim().replace(/[−–—]/g, '-').replace(/\s+/g, '');
}

export function validateSpr(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  // "1 1/2" would otherwise lose its space and be read as 11/2. The real test refuses mixed numbers too.
  if (/\d\s+\d/.test(raw)) return { ok: false, error: 'Do not type a mixed number or leave a space between digits. Enter 3 1/2 as 7/2 or 3.5.' };
  const v = normalizeSpr(raw);
  if (!v) return { ok: false, error: 'Enter an answer first.' };
  const maxLen = v.startsWith('-') ? 6 : 5;
  if (v.length > maxLen) return { ok: false, error: `Answers can be at most ${maxLen} characters (like the real test).` };
  if (!SPR_PATTERN.test(v)) return { ok: false, error: 'Use only digits, a decimal point, a fraction bar (/) and an optional minus sign.' };
  if (/\/0+$/.test(v)) return { ok: false, error: 'A fraction cannot have a denominator of 0.' };
  return { ok: true, value: v };
}

export function sprToNumber(v: string): number {
  if (v.includes('/')) {
    const neg = v.startsWith('-');
    const [n, d] = v.replace('-', '').split('/').map(Number);
    return (neg ? -1 : 1) * (n / d);
  }
  return Number(v);
}

/** Accepts any form that is numerically equivalent (e.g. 1/8 = .125 = 0.125). */
export function isSprCorrect(raw: string, accepted: string[]): boolean {
  const res = validateSpr(raw);
  if (!res.ok) return false;
  const val = sprToNumber(res.value);
  return accepted.some((a) => {
    const target = sprToNumber(normalizeSpr(a));
    return Number.isFinite(val) && Math.abs(val - target) < 1e-4;
  });
}

// ---------- 2. Privacy & safety: nickname only, no PII ----------
const BLOCKED_WORDS = ['damn', 'hell', 'crap', 'stupid', 'idiot', 'hate', 'kill', 'sex', 'drug'];
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /(\d[\s-]?){7,}/;

export function sanitizeNickname(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  const v = raw.trim().replace(/\s+/g, ' ');
  if (v.length < 2 || v.length > 20) return { ok: false, error: 'Nickname must be 2–20 characters.' };
  if (EMAIL.test(v) || PHONE.test(v)) return { ok: false, error: 'For your privacy, do not use an email address or phone number.' };
  if (!/^[\p{L}\p{N} _.-]+$/u.test(v)) return { ok: false, error: 'Use letters, numbers, spaces, - _ or . only.' };
  // Whole words only, so names such as "Michelle" or "Shelly" are not rejected.
  const words = v.toLowerCase().split(/[^\p{L}]+/u);
  if (BLOCKED_WORDS.some((w) => words.includes(w))) return { ok: false, error: 'Please choose a different nickname.' };
  return { ok: true, value: v };
}

export function validateTargetScore(n: number): number {
  if (!Number.isFinite(n)) return 1500;
  return Math.max(400, Math.min(1600, Math.round(n / 10) * 10));
}

export function validateDailyMinutes(n: number): number {
  // Wellbeing cap: teens should not be nudged into more than 2 hours a day of extra study.
  if (!Number.isFinite(n)) return 30;
  return Math.max(10, Math.min(120, Math.round(n)));
}

export function validateBreakInterval(n: number): number {
  return Math.max(20, Math.min(50, Math.round(n)));
}

// ---------- 3. Wellbeing ----------
export function isBreakDue(activeMinutes: number, settings: Settings): boolean {
  return activeMinutes >= settings.breakEveryMinutes;
}

export function isLateNight(now = new Date()): boolean {
  const h = now.getHours();
  return h >= 22 || h < 5;
}

export function overDailyGoal(minutesToday: number, dailyGoal: number): boolean {
  return minutesToday >= dailyGoal * 1.5;
}

// ---------- 4. Learning integrity ----------
/** Explanations only after a genuine attempt, so learners don't "peek" their way through. */
export function canRevealSolution(hasAnswered: boolean, hintsUsed: number, totalHints: number): boolean {
  return hasAnswered || hintsUsed >= totalHints;
}

/** Detects rapid guessing: 3+ of the last 4 answers given in under 8 s, with at least 2 wrong. */
export function isRapidGuessing(recent: AttemptRecord[]): boolean {
  const last = recent.slice(-4);
  if (last.length < 4) return false;
  const fast = last.filter((a) => a.seconds < 8).length;
  const wrong = last.filter((a) => !a.correct).length;
  return fast >= 3 && wrong >= 2;
}

export const CHECKPOINT_PASS_RATE = 0.8;
export function checkpointPassed(correct: number, total: number): boolean {
  return total > 0 && correct / total >= CHECKPOINT_PASS_RATE;
}

// ---------- 5. Encouraging, non-shaming feedback ----------
const CORRECT_MSGS = ['Nice work!', 'Correct, great reasoning.', 'Exactly right!', 'Nailed it.'];
const WRONG_MSGS = ['Not quite, but this is how you learn. Read the explanation.', 'Close! Let\'s see where it went off track.', 'Mistakes are data. Check the steps below.'];
export function feedbackMessage(correct: boolean, seed: number): string {
  const arr = correct ? CORRECT_MSGS : WRONG_MSGS;
  return arr[Math.abs(seed) % arr.length];
}
