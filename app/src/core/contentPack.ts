// Content packs: extra questions delivered as JSON files, so the question bank can grow
// without a new version of the app. A pack is data from outside the program, so every
// question is checked here before it is allowed into the bank.
import { validateSpr } from './guardrails';
import type { Difficulty, Question } from './types';

export interface PackInfo { id: string; file: string; title: string; released: string; count: number; sha: string; }
export interface Manifest { version: string; packs: PackInfo[]; }
export interface PackResult { id: string; title: string; released: string; accepted: Question[]; rejected: { id: string; reason: string }[]; }

const ID = /^[a-z0-9][a-z0-9-]{1,63}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const FILE = /^[a-z0-9][a-z0-9._-]{0,63}\.json$/;
const MAX_QUESTIONS = 500;
const MAX_TEXT = 4000;

const text = (v: unknown, max = MAX_TEXT): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Returns a clean Question, or a sentence saying why the entry was refused. */
export function checkQuestion(raw: unknown, skillIds: ReadonlySet<string>): Question | string {
  if (!obj(raw)) return 'not an object';
  const { id, skillId, difficulty, type, prompt, passage, hints, explanation } = raw;
  if (typeof id !== 'string' || !ID.test(id)) return 'id must be lowercase letters, digits and hyphens';
  if (typeof skillId !== 'string' || !skillIds.has(skillId)) return `unknown skill "${String(skillId)}"`;
  if (!Number.isInteger(difficulty) || (difficulty as number) < 1 || (difficulty as number) > 5) return 'difficulty must be 1 to 5';
  if (!text(prompt)) return 'prompt is missing';
  if (passage !== undefined && !text(passage)) return 'passage is empty or too long';
  if (!Array.isArray(hints) || hints.length < 1 || hints.length > 5 || !hints.every((h) => text(h, 600))) return 'needs 1 to 5 hints';
  if (!text(explanation)) return 'explanation is missing';
  const base = { id, skillId, difficulty: difficulty as Difficulty, prompt, hints: hints as string[], explanation, ...(passage ? { passage } : {}) };

  if (type === 'mcq') {
    const { choices, answer, whyWrong } = raw;
    if (!Array.isArray(choices) || choices.length !== 4 || !choices.every((c) => text(c, 600))) return 'needs exactly 4 choices';
    if (new Set(choices).size !== 4) return 'choices must all be different';
    if (!Number.isInteger(answer) || (answer as number) < 0 || (answer as number) > 3) return 'answer must be 0 to 3';
    let why: (string | null)[] | undefined;
    if (whyWrong !== undefined) {
      if (!Array.isArray(whyWrong) || whyWrong.length !== 4) return 'whyWrong must have 4 entries';
      if (!whyWrong.every((w, i) => (i === answer ? w === null : w === null || text(w, 600)))) return 'whyWrong must be null for the correct choice and text or null for the others';
      why = whyWrong as (string | null)[];
    }
    return { ...base, type: 'mcq', choices: choices as [string, string, string, string], answer: answer as 0 | 1 | 2 | 3, ...(why ? { whyWrong: why } : {}) };
  }
  if (type === 'spr') {
    const { answer } = raw;
    if (!Array.isArray(answer) || answer.length < 1 || answer.length > 6 || !answer.every((a) => typeof a === 'string' && validateSpr(a).ok)) return 'grid-in answers must be valid SAT entries';
    return { ...base, type: 'spr', answer: answer as string[] };
  }
  return 'type must be "mcq" or "spr"';
}

/** Checks a whole pack. Questions whose id is already in the bank are refused, so a pack can never overwrite one. */
export function checkPack(raw: unknown, skillIds: ReadonlySet<string>, takenIds: ReadonlySet<string>): PackResult | string {
  if (!obj(raw)) return 'pack is not an object';
  const { id, title, released, questions } = raw;
  if (typeof id !== 'string' || !ID.test(id)) return 'pack id is missing or malformed';
  if (!text(title, 120)) return 'pack title is missing';
  if (typeof released !== 'string' || !DAY.test(released)) return 'pack release date must be yyyy-mm-dd';
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > MAX_QUESTIONS) return `pack must hold 1 to ${MAX_QUESTIONS} questions`;
  const accepted: Question[] = [];
  const rejected: PackResult['rejected'] = [];
  const seen = new Set<string>();
  for (const q of questions) {
    const label = obj(q) && typeof q.id === 'string' ? q.id.slice(0, 64) : '(no id)';
    const res = checkQuestion(q, skillIds);
    if (typeof res === 'string') rejected.push({ id: label, reason: res });
    else if (takenIds.has(res.id) || seen.has(res.id)) rejected.push({ id: label, reason: 'a question with this id already exists' });
    else { seen.add(res.id); accepted.push(res); }
  }
  return { id, title, released, accepted, rejected };
}

export function checkManifest(raw: unknown): Manifest | string {
  if (!obj(raw) || typeof raw.version !== 'string' || !Array.isArray(raw.packs) || raw.packs.length > 500) return 'manifest is malformed';
  const packs: PackInfo[] = [];
  for (const p of raw.packs) {
    if (!obj(p) || typeof p.id !== 'string' || !ID.test(p.id) || typeof p.file !== 'string' || !FILE.test(p.file)) return 'manifest lists a malformed pack';
    packs.push({ id: p.id, file: p.file, title: String(p.title ?? p.id).slice(0, 120), released: String(p.released ?? ''), count: Number(p.count) || 0, sha: String(p.sha ?? '') });
  }
  return { version: raw.version.slice(0, 64), packs };
}
