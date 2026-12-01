// Content guardrails: every question/lesson must be complete, consistent and well-formed.
import { describe, expect, it } from 'vitest';
import { DOMAINS, QUESTIONS, SKILLS, STAGES, skillById } from '../src/content';
import { isSprCorrect, validateSpr } from '../src/core/guardrails';

describe('content integrity', () => {
  it('has unique question ids', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });
  it('every question references a real skill, has hints and an explanation', () => {
    for (const q of QUESTIONS) {
      expect(skillById.has(q.skillId), q.id).toBe(true);
      expect(q.hints.length, q.id).toBeGreaterThan(0);
      expect(q.explanation.length, q.id).toBeGreaterThan(60);
    }
  });
  it('MCQs have 4 distinct choices, a valid answer, and whyWrong aligned to choices', () => {
    for (const q of QUESTIONS) {
      if (q.type !== 'mcq') continue;
      expect(new Set(q.choices).size, q.id).toBe(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(4);
      if (q.whyWrong) {
        expect(q.whyWrong.length, q.id).toBe(4);
        expect(q.whyWrong[q.answer], `${q.id} correct choice must not have a whyWrong`).toBeNull();
      }
    }
  });
  it('grid-in answers are valid SAT entries and self-consistent', () => {
    for (const q of QUESTIONS) {
      if (q.type !== 'spr') continue;
      for (const a of q.answer) {
        expect(validateSpr(a).ok, `${q.id} ${a}`).toBe(true);
        expect(isSprCorrect(a, q.answer)).toBe(true);
      }
      expect(['math'].includes(q.skillId.startsWith('m-') ? 'math' : 'rw'), `${q.id} grid-ins are math only`).toBe(true);
    }
  });
  it('every skill has a full lesson and at least 3 questions', () => {
    for (const s of SKILLS) {
      expect(s.lesson.keyIdeas.length, s.id).toBeGreaterThanOrEqual(3);
      expect(s.lesson.strategy.length, s.id).toBeGreaterThanOrEqual(2);
      expect(s.lesson.traps.length, s.id).toBeGreaterThanOrEqual(2);
      expect(QUESTIONS.filter((q) => q.skillId === s.id).length, s.id).toBeGreaterThanOrEqual(3);
    }
  });
  it('prerequisites exist and come from the same or earlier stage (no cycles)', () => {
    for (const s of SKILLS) for (const p of s.prerequisites) {
      const pre = skillById.get(p);
      expect(pre, `${s.id} -> ${p}`).toBeDefined();
      expect(pre!.stage).toBeLessThan(s.stage);
    }
  });
  it('skill ids say which section they belong to: m- for Math, rw- for Reading & Writing', () => {
    // The engine reads a question's section from this prefix, so a mislabelled skill would silently land in the wrong test.
    for (const s of SKILLS) {
      const section = DOMAINS.find((d) => d.id === s.domainId)!.section;
      expect(s.id.startsWith(section === 'math' ? 'm-' : 'rw-'), `${s.id} is a ${section} skill`).toBe(true);
    }
  });
  it('domain weights per section sum to 1', () => {
    for (const sec of ['rw', 'math']) {
      const sum = DOMAINS.filter((d) => d.section === sec).reduce((a, d) => a + d.examWeight, 0);
      expect(sum).toBeCloseTo(1, 5);
    }
  });
  it('every stage introduces skills in both sections', () => {
    for (const st of STAGES) {
      const sk = SKILLS.filter((s) => s.stage === st.id);
      const secs = new Set(sk.map((s) => DOMAINS.find((d) => d.id === s.domainId)!.section));
      expect(secs.size, `stage ${st.id}`).toBe(2);
    }
  });
});
