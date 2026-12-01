import { describe, expect, it } from 'vitest';
import { DOMAINS, QUESTIONS, SKILLS } from '../src/content';
import { buildCheckpoint, buildDiagnostic, buildModule, MODULE_MIX, placementFromDiagnostic } from '../src/core/adaptive';
import { checkpointPassed, isRapidGuessing, isSprCorrect, sanitizeNickname, validateDailyMinutes, validateSpr, canRevealSolution, isLateNight } from '../src/core/guardrails';
import { INITIAL_RATING, isMastered, mastery, targetDifficulty, updateSkill } from '../src/core/mastery';
import { recommend } from '../src/core/recommender';
import { dueReviews, scheduleReview } from '../src/core/review';
import { estimateReady, estimateTotal, MIN_ANSWERS_FOR_ESTIMATE, scaleAdaptiveTest } from '../src/core/scoring';
import { recordAnswer, recordTest } from '../src/core/session';
import { defaultState, loadState, streakDays } from '../src/core/storage';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('mastery engine', () => {
  it('correct answers raise rating, wrong answers lower it', () => {
    expect(updateSkill(undefined, 3, true, 0).rating).toBeGreaterThan(INITIAL_RATING);
    expect(updateSkill(undefined, 3, false, 0).rating).toBeLessThan(INITIAL_RATING);
  });
  it('hints reduce credit', () => {
    expect(updateSkill(undefined, 3, true, 2).rating).toBeLessThan(updateSkill(undefined, 3, true, 0).rating);
  });
  it('a hard correct answer moves rating more than an easy one', () => {
    expect(updateSkill(undefined, 5, true, 0).rating).toBeGreaterThan(updateSkill(undefined, 1, true, 0).rating);
  });
  it('mastery needs minimum attempts', () => {
    expect(isMastered({ rating: 1600, attempts: 1, correct: 1 })).toBe(false);
    expect(isMastered({ rating: 1600, attempts: 5, correct: 5 })).toBe(true);
  });
  it('target difficulty rises with ability', () => {
    expect(targetDifficulty(undefined)).toBeLessThanOrEqual(2);
    expect(targetDifficulty({ rating: 1450, attempts: 10, correct: 9 })).toBe(5);
  });
});

describe('guardrails', () => {
  it('validates grid-in format like the real test', () => {
    expect(validateSpr('3/4').ok).toBe(true);
    expect(validateSpr('-2.5').ok).toBe(true);
    expect(validateSpr('123456').ok).toBe(false);
    expect(validateSpr('12abc').ok).toBe(false);
    expect(validateSpr('5/0').ok).toBe(false);
    expect(validateSpr('').ok).toBe(false);
  });
  it('accepts numerically equivalent grid-in answers', () => {
    expect(isSprCorrect('.125', ['1/8'])).toBe(true);
    expect(isSprCorrect('2/16', ['1/8'])).toBe(true);
    expect(isSprCorrect('−6', ['-6'])).toBe(true);
    expect(isSprCorrect('0.13', ['1/8'])).toBe(false);
  });
  it('blocks PII and inappropriate nicknames', () => {
    expect(sanitizeNickname('MathFox').ok).toBe(true);
    expect(sanitizeNickname('kid@school.org').ok).toBe(false);
    expect(sanitizeNickname('555 123 4567').ok).toBe(false);
    expect(sanitizeNickname('<script>').ok).toBe(false);
    expect(sanitizeNickname('a').ok).toBe(false);
  });
  it('caps daily study minutes for wellbeing', () => {
    expect(validateDailyMinutes(500)).toBe(120);
    expect(validateDailyMinutes(1)).toBe(10);
  });
  it('requires an attempt before showing the solution', () => {
    expect(canRevealSolution(false, 0, 2)).toBe(false);
    expect(canRevealSolution(true, 0, 2)).toBe(true);
  });
  it('detects rapid guessing', () => {
    const fast = (correct: boolean) => ({ questionId: 'x', skillId: 'y', correct, hintsUsed: 0, seconds: 3, at: '' });
    expect(isRapidGuessing([fast(false), fast(false), fast(true), fast(false)])).toBe(true);
    expect(isRapidGuessing([fast(true), fast(true), fast(true), fast(true)])).toBe(false);
  });
  it('checkpoint gate is 80%', () => {
    expect(checkpointPassed(8, 10)).toBe(true);
    expect(checkpointPassed(7, 10)).toBe(false);
  });
  it('late-night detection', () => {
    expect(isLateNight(new Date(2026, 0, 1, 23))).toBe(true);
    expect(isLateNight(new Date(2026, 0, 1, 16))).toBe(false);
  });
});

describe('progression & sessions', () => {
  it('passing the current checkpoint unlocks the next stage only', () => {
    let s = defaultState();
    s = recordTest(s, { kind: 'checkpoint', stage: 1, correct: 9, total: 10, passed: true });
    expect(s.unlockedStage).toBe(2);
    s = recordTest(s, { kind: 'checkpoint', stage: 1, correct: 10, total: 10, passed: true });
    expect(s.unlockedStage).toBe(2); // retaking an old checkpoint does not skip ahead
    s = recordTest(s, { kind: 'checkpoint', stage: 2, correct: 6, total: 10, passed: false });
    expect(s.unlockedStage).toBe(2);
  });
  it('recordAnswer updates skill, review queue and study log', () => {
    const q = QUESTIONS[0];
    const s = recordAnswer(defaultState(), { question: q, correct: false, hintsUsed: 0, seconds: 30 });
    expect(s.skills[q.skillId].attempts).toBe(1);
    expect(s.review.length).toBe(1);
    expect(Object.values(s.studyLog)[0]).toBeCloseTo(0.5);
  });
  it('spaced review: missed → due tomorrow, correct → longer interval, graduates', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    let q = scheduleReview([], 'a', false, now);
    expect(dueReviews(q, now).length).toBe(0);
    expect(dueReviews(q, new Date('2026-01-02T11:00:00Z')).length).toBe(1);
    for (let i = 0; i < 4; i++) q = scheduleReview(q, 'a', true, now);
    expect(q.length).toBe(0);
  });
  it('due reviews can leave out questions that are not in the bank right now', () => {
    const now = new Date('2026-01-10T10:00:00Z');
    const queue = [{ questionId: 'here', box: 1, due: '2026-01-09T10:00:00Z' }, { questionId: 'pack-not-loaded', box: 1, due: '2026-01-09T10:00:00Z' }, { questionId: 'later', box: 2, due: '2026-02-01T10:00:00Z' }];
    expect(dueReviews(queue, now)).toHaveLength(2);
    expect(dueReviews(queue, now, (id) => id !== 'pack-not-loaded').map((r) => r.questionId)).toEqual(['here']);
  });
  it('streak counts consecutive days', () => {
    const now = new Date(2026, 4, 10, 12);
    expect(streakDays({ '2026-05-10': 5, '2026-05-09': 10, '2026-05-08': 3, '2026-05-06': 4 }, now)).toBe(3);
  });
  it('recovers from corrupted storage without crashing and keeps a backup', () => {
    const mem: Record<string, string> = { 'sat-ascend:state': '{not json' };
    const store = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
    expect(loadState(store).unlockedStage).toBe(1);
    expect(mem['sat-ascend:state:corrupt-backup']).toBe('{not json');
  });
});

describe('adaptive selection & scoring', () => {
  it('checkpoint draws 10 questions from unlocked skills only', () => {
    const qs = buildCheckpoint(2, SKILLS, QUESTIONS, seeded(3));
    expect(qs.length).toBe(10);
    const allowed = new Set(SKILLS.filter((s) => s.stage <= 2).map((s) => s.id));
    expect(qs.every((q) => allowed.has(q.skillId))).toBe(true);
  });
  it('every stage can build a full checkpoint', () => {
    for (const st of [1, 2, 3, 4, 5] as const) expect(buildCheckpoint(st, SKILLS, QUESTIONS, seeded(st)).length, `stage ${st}`).toBeGreaterThanOrEqual(8);
  });
  it('diagnostic spans both sections and difficulties', () => {
    const d = buildDiagnostic(QUESTIONS, seeded(7));
    expect(d.length).toBe(12);
    expect(new Set(d.map((q) => q.difficulty)).size).toBe(5);
  });
  it('placement: strong learner placed higher, capped at stage 3', () => {
    const all = (c: boolean) => [1, 2, 3, 4, 5].map((d) => ({ difficulty: d as 1, correct: c }));
    expect(placementFromDiagnostic(all(false))).toBe(1);
    expect(placementFromDiagnostic(all(true))).toBe(3);
  });
  it('harder module 2 is harder than easier module 2, with no repeats', () => {
    for (const sec of ['rw', 'math'] as const) {
      const m1 = buildModule(sec, 'm1', QUESTIONS, new Set(), seeded(1));
      const ex = new Set(m1.map((q) => q.id));
      const hard = buildModule(sec, 'harder', QUESTIONS, ex, seeded(2));
      const easy = buildModule(sec, 'easier', QUESTIONS, ex, seeded(2));
      const avg = (a: typeof m1) => a.reduce((x, q) => x + q.difficulty, 0) / a.length;
      expect(m1.length).toBe(8);
      expect(hard.length).toBeGreaterThanOrEqual(6);
      expect(easy.length).toBeGreaterThanOrEqual(6);
      expect(avg(hard)).toBeGreaterThan(avg(easy));
      expect(hard.some((q) => ex.has(q.id))).toBe(false);
    }
  });
  it('every module is a real mix of levels, in the shares the mix asks for', () => {
    const count = (qs: { difficulty: number }[]) => qs.reduce<Record<number, number>>((a, q) => ({ ...a, [q.difficulty]: (a[q.difficulty] ?? 0) + 1 }), {});
    for (const sec of ['rw', 'math'] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        const m1 = buildModule(sec, 'm1', QUESTIONS, new Set(), seeded(seed));
        const ex = new Set(m1.map((q) => q.id));
        const hard = buildModule(sec, 'harder', QUESTIONS, ex, seeded(seed + 50));
        const easy = buildModule(sec, 'easier', QUESTIONS, ex, seeded(seed + 50));
        for (const [kind, qs] of [['m1', m1], ['harder', hard], ['easier', easy]] as const) {
          expect(qs, `${sec} ${kind}`).toHaveLength(8);
          expect(count(qs), `${sec} ${kind}`).toEqual(Object.fromEntries(MODULE_MIX[kind]));
          expect(qs.map((q) => q.difficulty)).toEqual([...qs.map((q) => q.difficulty)].sort((a, b) => a - b)); // easiest first
        }
        expect(hard.some((q) => q.difficulty === 5), 'the hardest questions appear on the harder route').toBe(true);
        expect(easy.some((q) => q.difficulty === 1)).toBe(true);
      }
    }
  });
  it('a level that runs short is topped up from the others, never left empty', () => {
    const few = QUESTIONS.filter((q) => q.skillId.startsWith('m-') && q.difficulty !== 5);
    const hard = buildModule('math', 'harder', few, new Set(), seeded(4));
    expect(hard).toHaveLength(8);
    expect(hard.every((q) => q.difficulty === 3 || q.difficulty === 4)).toBe(true);
  });
  it('adaptive scaling: harder route has a higher ceiling', () => {
    expect(scaleAdaptiveTest(8, 8, 8, 8, 'harder')).toBe(800);
    expect(scaleAdaptiveTest(4, 8, 8, 8, 'easier')).toBeLessThanOrEqual(600);
  });
  it('score estimate starts low and rises with mastery', () => {
    const base = estimateTotal(defaultState(), DOMAINS, SKILLS).total;
    const s = defaultState();
    for (const sk of SKILLS) s.skills[sk.id] = { rating: 1500, attempts: 10, correct: 10 };
    expect(base).toBeLessThan(800);
    expect(estimateTotal(s, DOMAINS, SKILLS).total).toBe(1600);
  });
  it('the total is only as confident as its weaker section, and waits for enough answers', () => {
    const s = defaultState();
    expect(estimateTotal(s, DOMAINS, SKILLS).confidence).toBe('low');
    for (const sk of SKILLS.filter((x) => x.id.startsWith('m-'))) s.skills[sk.id] = { rating: 1200, attempts: 10, correct: 7 };
    const est = estimateTotal(s, DOMAINS, SKILLS);
    expect(est.math.confidence).toBe('high');
    expect(est.rw.confidence).toBe('low');
    expect(est.confidence).toBe('low');
    expect(estimateReady(defaultState())).toBe(false);
    const q = QUESTIONS[0];
    let answered = defaultState();
    for (let i = 0; i < MIN_ANSWERS_FOR_ESTIMATE; i++) answered = recordAnswer(answered, { question: q, correct: true, hintsUsed: 0, seconds: 20 });
    expect(estimateReady(answered)).toBe(true);
  });
  it('recommender only suggests unlocked skills and prefers high-weight weak domains', () => {
    const s = defaultState();
    const recs = recommend(s, SKILLS, DOMAINS);
    expect(recs.every((r) => r.skill.stage <= s.unlockedStage)).toBe(true);
    expect(recs[0].domain.examWeight).toBeGreaterThanOrEqual(0.26);
    expect(mastery(undefined)).toBeGreaterThan(0);
  });
});
