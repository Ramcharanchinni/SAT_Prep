import { describe, expect, it } from 'vitest';
import { DOMAINS, QUESTIONS, SKILLS } from '../src/content';
import { buildCheckpoint, buildDiagnostic, buildModule, buildPractice, MODULE_MIX, placementFromDiagnostic } from '../src/core/adaptive';
import { checkpointPassed, isRapidGuessing, isSprCorrect, sanitizeNickname, validateDailyMinutes, validateSpr, canRevealSolution, isLateNight } from '../src/core/guardrails';
import { INITIAL_RATING, isMastered, mastery, masteryBar, targetDifficulty, updateSkill } from '../src/core/mastery';
import { recommend } from '../src/core/recommender';
import { dueReviews, scheduleReview } from '../src/core/review';
import { abilityFrom, estimateReady, estimateSection, estimateTotal, MIN_ANSWERS_FOR_ESTIMATE, scaleAdaptiveTest, sectionCeiling, testedCeiling } from '../src/core/scoring';
import { recordAnswer, recordTest, recordUnanswered } from '../src/core/session';
import { defaultState, loadState, migrate, streakDays } from '../src/core/storage';
import type { Difficulty, Question } from '../src/core/types';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** A made-up bank with `each` questions at every listed level in both sections, for rules that must not depend on the real bank. */
function bankOf(levels: Difficulty[], each = 12): Question[] {
  return (['m-lin-eq', 'rw-words'] as const).flatMap((skillId) => levels.flatMap((difficulty) => Array.from({ length: each }, (_, i): Question => ({
    id: `fake-${skillId}-${difficulty}-${i}`, skillId, difficulty, type: 'spr', prompt: 'p', answer: ['1'], hints: ['h'], explanation: 'e',
  }))));
}
const ALL_LEVELS: Difficulty[] = [1, 2, 3, 4, 5];
const answerOnce = (qs: Question[], correct: (q: Question) => boolean, hintsUsed = 0) => qs.reduce((st, q) => recordAnswer(st, { question: q, correct: correct(q), hintsUsed, seconds: 30 }), defaultState());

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
  it('the bar for mastering a skill follows the hardest questions the skill has, and 80% always means mastered', () => {
    // A skill whose questions stop at level 3 cannot ask for more than a little above level 3.
    expect(masteryBar(3)).toBe(1210);
    expect(masteryBar(1)).toBe(1210); // and never less than that
    expect(masteryBar(4)).toBe(1360);
    expect(masteryBar(5)).toBe(1360);
    expect(masteryBar()).toBe(1360);
    const s = { rating: 1210, attempts: 6, correct: 6 };
    expect(isMastered(s, 3)).toBe(true);
    expect(isMastered(s, 4)).toBe(false);
    expect(isMastered(s)).toBe(false);
    expect(mastery(s, 3)).toBeCloseTo(0.8, 10);
    expect(mastery({ rating: 1360, attempts: 6, correct: 6 }, 5)).toBeCloseTo(0.8, 10);
    expect(mastery({ rating: 1209, attempts: 6, correct: 6 }, 3)).toBeLessThan(0.8);
    // Every skill in the course has questions, so every skill has a bar.
    expect(SKILLS.every((k) => k.topLevel !== undefined && k.topLevel >= 2)).toBe(true);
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
    // A mixed number is refused, as on the real test; it must not lose its space and be read as 11/2.
    expect(validateSpr('1 1/2').ok).toBe(false);
    expect(isSprCorrect('1 1/2', ['11/2'])).toBe(false);
    expect(validateSpr(' 3/4 ').ok).toBe(true);
    expect(validateSpr('- 7').ok).toBe(true);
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
    // Right on or after each due date: boxes of 1, 3, 7 and 14 days, then it leaves the queue.
    let at = now;
    const waits: number[] = [];
    while (q.length) {
      const due = new Date(q[0].due);
      waits.push(Math.round((due.getTime() - at.getTime()) / 86400000));
      at = due;
      q = scheduleReview(q, 'a', true, at);
    }
    expect(waits).toEqual([1, 3, 7, 14]);
  });
  it('a right answer before a review is due changes nothing, so a missed question cannot leave the queue in one sitting', () => {
    const now = new Date('2026-01-01T10:00:00Z');
    const missed = scheduleReview([], 'a', false, now);
    let q = missed;
    for (let i = 1; i <= 6; i++) q = scheduleReview(q, 'a', true, new Date(now.getTime() + i * 60000));
    expect(q).toEqual(missed);
    // A miss before the due date still sends it back to the first box.
    const later = scheduleReview([{ questionId: 'a', box: 3, due: '2026-01-20T10:00:00Z' }], 'a', false, now);
    expect(later).toEqual([{ questionId: 'a', box: 1, due: '2026-01-02T10:00:00.000Z' }]);
  });
  it('a question left blank in a marked test spends its first try and comes back for review, without touching the rating or the log', () => {
    const [a, b] = QUESTIONS;
    const s = recordUnanswered(defaultState(), a);
    expect(s.firstTries).toEqual({ [a.id]: 0 });
    expect(s.review.map((r) => r.questionId)).toEqual([a.id]);
    expect(s.attempts).toHaveLength(0);
    expect(s.skills).toEqual({});
    expect(s.studyLog).toEqual({});
    // Answered right later, from memory of the explanation: the first try is already spent.
    const after = recordAnswer(s, { question: a, correct: true, hintsUsed: 0, seconds: 20 });
    expect(after.firstTries?.[a.id]).toBe(0);
    // A question met before keeps the first try it earned.
    const met = recordAnswer(defaultState(), { question: b, correct: true, hintsUsed: 0, seconds: 20 });
    expect(recordUnanswered(met, b).firstTries?.[b.id]).toBe(1);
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
  it('a checkpoint above the bank\'s hardest level sits at that level instead of coming up short', () => {
    const upToThree = bankOf([1, 2, 3]);
    const skills = SKILLS.filter((sk) => sk.id === 'm-lin-eq' || sk.id === 'rw-words');
    const qs = buildCheckpoint(5, skills, upToThree, seeded(2));
    expect(qs).toHaveLength(10);
    expect(qs.every((q) => q.difficulty >= 2)).toBe(true); // within one level of 3, the hardest there is
  });
  it('diagnostic spans both sections and every level the bank has, with two questions at level 3', () => {
    const full = buildDiagnostic(bankOf(ALL_LEVELS), seeded(7));
    expect(full).toHaveLength(12);
    expect(new Set(full.map((q) => q.difficulty)).size).toBe(5);
    // The real bank: one question for each level it holds in each section, and a second at level 3.
    const d = buildDiagnostic(QUESTIONS, seeded(7));
    for (const sec of ['m-', 'rw-']) {
      const levels = new Set(QUESTIONS.filter((q) => q.skillId.startsWith(sec)).map((q) => q.difficulty));
      expect(d.filter((q) => q.skillId.startsWith(sec)).length, sec).toBe(levels.size + 1);
    }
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
      for (const qs of [m1, hard, easy]) expect(qs.map((q) => q.difficulty)).toEqual([...qs.map((q) => q.difficulty)].sort((a, b) => a - b)); // easiest first
    }
  });
  it('every module is a real mix of levels, in the shares the mix asks for', () => {
    const count = (qs: { difficulty: number }[]) => qs.reduce<Record<number, number>>((a, q) => ({ ...a, [q.difficulty]: (a[q.difficulty] ?? 0) + 1 }), {});
    // A made-up bank with every level, so this checks the rule and not what the real bank happens to hold.
    const bank = bankOf(ALL_LEVELS);
    for (const sec of ['rw', 'math'] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        const m1 = buildModule(sec, 'm1', bank, new Set(), seeded(seed));
        const ex = new Set(m1.map((q) => q.id));
        const hard = buildModule(sec, 'harder', bank, ex, seeded(seed + 50));
        const easy = buildModule(sec, 'easier', bank, ex, seeded(seed + 50));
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
  it('a mini-test never reports more than the section\'s questions can vouch for', () => {
    expect(scaleAdaptiveTest(8, 8, 8, 8, 'harder', 630)).toBe(630);
    expect(scaleAdaptiveTest(8, 8, 8, 8, 'easier', 500)).toBe(500);
    for (let c1 = 0; c1 <= 8; c1++) for (let c2 = 0; c2 <= 8; c2++) for (const route of ['harder', 'easier'] as const) expect(scaleAdaptiveTest(c1, 8, c2, 8, route, 630)).toBeLessThanOrEqual(630);
    expect(scaleAdaptiveTest(8, 8, 6, 8, 'harder', 630)).toBeLessThan(630); // and below the ceiling it still tells results apart
  });
  it('score estimate starts low, rises with first-try results, and stops at what the bank can measure', () => {
    const base = estimateTotal(defaultState(), QUESTIONS);
    expect(base.total).toBeLessThan(800);
    expect(base.atCeiling).toBe(false);
    // With no answers a student sits at the starting score in each section, not below it.
    expect(base.total).toBe(580);
    expect(base.limit).toBe('none');
    const half = estimateTotal(answerOnce(QUESTIONS, (q) => q.difficulty <= 3), QUESTIONS);
    const perfect = estimateTotal(answerOnce(QUESTIONS, () => true), QUESTIONS);
    expect(half.total).toBeGreaterThan(base.total);
    expect(perfect.total).toBeGreaterThan(half.total);
    expect(perfect.total).toBe(perfect.ceiling);
    // A plus sign only where a limit held the number down; at the very top of the scale there is nothing above.
    expect(perfect.atCeiling).toBe(perfect.ceiling < 1600);
    expect(perfect.limit).toBe(perfect.ceiling < 1600 ? 'course' : 'none');
    expect(perfect.ceiling).toBe(sectionCeiling('rw', QUESTIONS) + sectionCeiling('math', QUESTIONS));
  });
  it('practice goes round a small pool in turn once every question has been answered lately', () => {
    const skillId = 'm-lin-eq';
    const pool = QUESTIONS.filter((q) => q.skillId === skillId);
    let s = defaultState();
    const sets: string[][] = [];
    for (let session = 0; session < 8; session++) {
      const set = buildPractice(skillId, s, QUESTIONS, 5);
      sets.push(set.map((q) => q.id));
      // Half right, so the rating (and with it the target level) stays near the middle.
      set.forEach((q, i) => { s = recordAnswer(s, { question: q, correct: i % 2 === 0, hintsUsed: 0, seconds: 20 }); });
    }
    for (let i = 1; i < sets.length; i++) expect(sets[i], `session ${i + 1}`).not.toEqual(sets[i - 1]);
    // Over those sessions the whole pool is used (questions far from the student's level aside).
    const served = new Set(sets.flat());
    expect(served.size).toBeGreaterThanOrEqual(Math.min(pool.length, 8));
  });
  it('practice leaves questions far from the student\'s level until nothing nearer is left', () => {
    const bank = bankOf(ALL_LEVELS, 3).filter((q) => q.skillId === 'm-lin-eq');
    // A student who has missed a great deal: the target is the easiest level.
    const weak = { ...defaultState(), skills: { 'm-lin-eq': { rating: 700, attempts: 12, correct: 1 } } };
    const first = buildPractice('m-lin-eq', weak, bank, 9);
    expect(first.every((q) => q.difficulty <= 3)).toBe(true);
    // Asked for more than the near levels hold, the far ones fill the end of the set.
    const more = buildPractice('m-lin-eq', weak, bank, 12);
    expect(more.slice(0, 9).every((q) => q.difficulty <= 3)).toBe(true);
    expect(more.slice(9).every((q) => q.difficulty > 3)).toBe(true);
  });
  it('a checkpoint swaps questions the student has met for unmet ones of the same level', () => {
    const plain = buildCheckpoint(3, SKILLS, QUESTIONS, seeded(5));
    const met = new Set(plain.map((q) => q.id));
    const fresh = buildCheckpoint(3, SKILLS, QUESTIONS, seeded(5), 10, (id) => met.has(id));
    expect(fresh).toHaveLength(plain.length);
    expect(fresh.filter((q) => met.has(q.id)).length).toBeLessThan(plain.length / 2);
    const levels = (qs: Question[]) => qs.map((q) => q.difficulty).sort().join('');
    expect(levels(fresh)).toBe(levels(plain));
    // With nothing unmet to offer, the checkpoint is simply the one it would have been.
    expect(buildCheckpoint(3, SKILLS, QUESTIONS, seeded(5), 10, () => true).map((q) => q.id)).toEqual(plain.map((q) => q.id));
  });
  it('the bank vouches one level beyond what it covers, and for the whole scale only with a real set of the hardest questions', () => {
    expect(sectionCeiling('math', bankOf([1, 2, 3]))).toBe(630);
    expect(sectionCeiling('math', bankOf([1, 2, 3, 4]))).toBe(760);
    expect(sectionCeiling('math', bankOf(ALL_LEVELS))).toBe(800);
    expect(sectionCeiling('math', [...bankOf([1, 2, 3, 4]), ...bankOf([5], 5)])).toBe(760); // five are not a real set
    expect(sectionCeiling('math', [...bankOf([1, 2, 3]), ...bankOf([5], 1)])).toBe(630);    // one stray question lifts nothing
    // The course's own bank covers level 4 in both sections.
    expect(sectionCeiling('math', QUESTIONS)).toBeGreaterThanOrEqual(760);
    expect(sectionCeiling('rw', QUESTIONS)).toBeGreaterThanOrEqual(760);
  });
  it('doing well on medium questions cannot, by itself, produce a top score', () => {
    const bank = bankOf(ALL_LEVELS);
    const math = (levels: number[], each = 12) => bank.filter((q) => q.skillId === 'm-lin-eq' && levels.includes(q.difficulty)).filter((_, i) => i % 12 < each);
    // Every question up to level 3 right, and nothing harder tried: held one level beyond what was faced.
    const medium = estimateSection('math', answerOnce(math([1, 2, 3]), () => true), bank);
    expect(medium.score).toBe(630);
    expect(medium.atCeiling).toBe(true);
    expect(medium.limit).toBe('untested');
    // Level 4 faced as well: the next step opens, but not the top.
    const hard = estimateSection('math', answerOnce(math([1, 2, 3, 4]), () => true), bank);
    expect(hard.score).toBe(760);
    expect(hard.limit).toBe('untested');
    // A handful of the hardest questions is still not a real sample.
    const few = estimateSection('math', answerOnce([...math([1, 2, 3, 4]), ...math([5], 5)], () => true), bank);
    expect(few.score).toBe(760);
    // Everything right, including a real sample of the hardest: the top of the scale, with no plus sign.
    const all = estimateSection('math', answerOnce(math(ALL_LEVELS), () => true), bank);
    expect(all.score).toBe(800);
    expect(all.atCeiling).toBe(false);
    expect(all.limit).toBe('none');
    // And facing the hardest questions is not enough: they have to be answered right.
    const missed = estimateSection('math', answerOnce(math(ALL_LEVELS), (q) => q.difficulty < 5), bank);
    expect(missed.score).toBeLessThan(760);
    expect(testedCeiling([0, 0, 0, 0, 0, 0])).toBeLessThan(300);
    expect(testedCeiling([0, 0, 0, 0, 40, 0])).toBe(760);  // any number right at level 4 stops at 760
    expect(testedCeiling([0, 0, 0, 0, 40, 7])).toBe(760);  // seven right at level 5 is not yet enough
    expect(testedCeiling([0, 0, 0, 0, 40, 8])).toBe(800);
  });
  it('in the course\'s own bank, missing every hardest question keeps a student out of the top range, however many others are right', () => {
    const math = QUESTIONS.filter((q) => q.skillId.startsWith('m-'));
    expect(math.filter((q) => q.difficulty === 5).length).toBeGreaterThanOrEqual(8);
    const est = estimateSection('math', answerOnce(math, (q) => q.difficulty < 5), QUESTIONS);
    expect(est.score).toBeLessThanOrEqual(760);
    // Every question has been met, so "answer harder questions right the first time" would be advice nobody can follow.
    expect(est.limit).toBe('course');
    expect(est.settled).toBe(true);
    expect(est.met).toBe(est.inBank);
    // With the hardest questions still to come, that advice is the right one.
    const before = estimateSection('math', answerOnce(math.filter((q) => q.difficulty < 5), () => true), QUESTIONS);
    expect(before.limit).toBe('untested');
    // And a student part-way through the bank is not settled at all.
    expect(estimateSection('math', answerOnce(math.slice(0, 40), () => true), QUESTIONS).settled).toBe(false);
    const all = estimateSection('math', answerOnce(math, () => true), QUESTIONS);
    expect(all.score).toBe(800);
    expect(all.atCeiling).toBe(false);
  });
  it('one or two right answers are not a limit: the section shows the starting score with no plus sign', () => {
    const three = QUESTIONS.filter((q) => q.skillId.startsWith('m-') && q.difficulty === 3).slice(0, 2);
    const est = estimateSection('math', answerOnce(three, () => true), QUESTIONS);
    expect(est.score).toBe(290);
    expect(est.atCeiling).toBe(false);
    expect(est.limit).toBe('none');
    // Missing everything still lowers it: the floor is on the limit, not on the score.
    const low = estimateSection('math', answerOnce(QUESTIONS.filter((q) => q.skillId.startsWith('m-')).slice(0, 20), () => false), QUESTIONS);
    expect(low.score).toBeLessThan(290);
  });
  it('repeating a question, however often, never raises the estimate', () => {
    const some = QUESTIONS.filter((q) => q.skillId.startsWith('m-')).slice(0, 20);
    let s = answerOnce(some, () => false);
    const first = estimateSection('math', s, QUESTIONS).score;
    const ratingBefore = s.skills[some[0].skillId].rating;
    for (let round = 0; round < 15; round++) for (const q of some) s = recordAnswer(s, { question: q, correct: true, hintsUsed: 0, seconds: 30 });
    expect(s.skills[some[0].skillId].rating).toBeGreaterThan(ratingBefore); // practice still builds mastery
    expect(estimateSection('math', s, QUESTIONS).score).toBe(first);       // but the estimate has not moved
  });
  it('the estimate does not depend on the order of the answers, and hints earn less than unaided answers', () => {
    const some = QUESTIONS.filter((q) => q.skillId.startsWith('rw-')).slice(0, 30);
    const right = (q: Question) => q.id.length % 3 !== 0;
    const a = estimateSection('rw', answerOnce(some, right), QUESTIONS).score;
    const b = estimateSection('rw', answerOnce([...some].reverse(), right), QUESTIONS).score;
    expect(a).toBe(b);
    const unaided = abilityFrom(some.map(() => ({ rating: 1150, credit: 1 })));
    const hinted = abilityFrom(some.map(() => ({ rating: 1150, credit: 0.6 })));
    expect(hinted).toBeLessThan(unaided);
    expect(abilityFrom([])).toBe(INITIAL_RATING);
  });
  it('a save from before first tries were kept gets them from its answer log', () => {
    const q = QUESTIONS[0];
    let s = recordAnswer(defaultState(), { question: q, correct: false, hintsUsed: 0, seconds: 30 });
    s = recordAnswer(s, { question: q, correct: true, hintsUsed: 0, seconds: 30 });
    expect(s.firstTries).toEqual({ [q.id]: 0 });
    const old = JSON.parse(JSON.stringify(s));
    delete old.firstTries;
    expect(migrate(old).firstTries).toEqual({ [q.id]: 0 });
    expect(migrate({ ...old, firstTries: { a: 1, b: 'x', c: 7 } }).firstTries).toEqual({ a: 1 }); // anything that is not a credit is dropped
  });
  it('the total is only as confident as its weaker section, and waits for enough answers', () => {
    expect(estimateTotal(defaultState(), QUESTIONS).confidence).toBe('low');
    const est = estimateTotal(answerOnce(QUESTIONS.filter((q) => q.skillId.startsWith('m-')).slice(0, 60), () => true), QUESTIONS);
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
