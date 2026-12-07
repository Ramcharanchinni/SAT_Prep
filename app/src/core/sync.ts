// What the app sends to the optional class server. Pure functions only; the network calls live in ui/sync.ts.
import type { AppState, Question, Skill } from './types';
import { badges, masteredCount } from './badges';
import { dueReviews } from './review';
import { estimateTotal } from './scoring';
import { streakDays } from './storage';

export interface SyncSummary {
  estTotal: number; estRw: number; estMath: number;
  streakDays: number; skillsMastered: number; badgesEarned: number; reviewsDue: number;
  /** Readable names for the skills the student has practised, for the teacher dashboard. */
  skillNames: Record<string, string>;
}

export function buildSummary(state: AppState, skills: Skill[], questions: Question[], now = new Date()): SyncSummary {
  const est = estimateTotal(state, questions);
  const skillNames: Record<string, string> = {};
  for (const s of skills) if (state.skills[s.id]) skillNames[s.id] = s.name;
  return {
    estTotal: est.total, estRw: est.rw.score, estMath: est.math.score,
    streakDays: streakDays(state.studyLog, now),
    skillsMastered: masteredCount(state, skills),
    badgesEarned: badges(state, skills, now).filter((b) => b.earned).length,
    reviewsDue: dueReviews(state.review, now).length,
    skillNames,
  };
}

export interface SyncIdentity { id: string; token: string; }

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[0-9a-f]{48,128}$/i;

export function isIdentity(v: unknown): v is SyncIdentity {
  const o = v as SyncIdentity | null;
  return !!o && typeof o === 'object' && typeof o.id === 'string' && typeof o.token === 'string' && ID.test(o.id) && TOKEN.test(o.token);
}

/**
 * A version-4 UUID made from 16 random bytes. Browsers offer crypto.randomUUID only on secure
 * pages (HTTPS or localhost), so the app builds its own id and works on a plain http:// class server too.
 */
export function uuidFromBytes(bytes: Uint8Array): string {
  const b = Array.from(bytes.slice(0, 16));
  while (b.length < 16) b.push(0);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // RFC 4122 variant
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The sync code is what a student types on a second device to bring their progress across. */
export function makeSyncCode(i: SyncIdentity): string {
  return `${i.id}.${i.token}`;
}

export function parseSyncCode(code: string): SyncIdentity | null {
  const [id, token, ...rest] = code.trim().split('.');
  const identity = { id, token };
  return rest.length === 0 && isIdentity(identity) ? identity : null;
}
