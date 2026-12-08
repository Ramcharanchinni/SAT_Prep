// Content guardrails: every question/lesson must be complete, consistent and well-formed.
import { describe, expect, it } from 'vitest';
import { DOMAINS, QUESTIONS, SKILLS, STAGES, skillById } from '../src/content';
import { isSprCorrect, validateSpr } from '../src/core/guardrails';


/** What the real test's Reading and Writing questions look like. Checked for every question the app ships. */
function formatProblems(q: { id: string; skillId: string; passage?: string; choices?: string[] }): string[] {
  if (!q.skillId.startsWith('rw-')) return [];
  const problems: string[] = [];
  const words = (q.passage ?? '').trim().split(/\s+/).filter(Boolean).length;
  if (words < 25 || words > 150) problems.push(`${q.id}: the passage has ${words} words; the real test uses 25 to 150`);
  if (((q.passage ?? '').match(/_{3,}/g) ?? []).length > 1) problems.push(`${q.id}: more than one blank`);
  // A choice is the words around the blank, never a bare punctuation mark or a label such as "(no punctuation)".
  for (const c of q.choices ?? []) if (!/[\p{L}\p{N}]/u.test(c) || /no punctuation/i.test(c)) problems.push(`${q.id}: the choice "${c}" has no words`);
  return problems;
}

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
  it('Reading and Writing questions use the real test\'s format: a 25 to 150 word passage, one blank, choices made of words', () => {
    expect(QUESTIONS.flatMap(formatProblems)).toEqual([]);
  });
  it('no two questions are near-copies of each other', () => {
    // The words of a question's passage and prompt, numbers and symbols included, as overlapping groups of three.
    const groups = (q: { passage?: string; prompt: string }) => {
      const w = `${q.passage ?? ''} ${q.prompt}`.toLowerCase().replace(/[^\p{L}\p{N}=+\-−×÷/^²³√<>≤≥.% ]+/gu, ' ').split(/\s+/).filter(Boolean);
      const out = new Set<string>();
      for (let i = 0; i + 2 < w.length; i++) out.add(`${w[i]} ${w[i + 1]} ${w[i + 2]}`);
      return out;
    };
    const sets = QUESTIONS.map(groups);
    const copies: string[] = [];
    for (let i = 0; i < QUESTIONS.length; i++) {
      for (let j = i + 1; j < QUESTIONS.length; j++) {
        let shared = 0;
        for (const g of sets[i]) if (sets[j].has(g)) shared++;
        const overlap = shared / (sets[i].size + sets[j].size - shared || 1);
        // Two questions may build on one setting, but more than 60% shared wording means one is a reworded copy.
        if (overlap > 0.6) copies.push(`${QUESTIONS[i].id} and ${QUESTIONS[j].id} share ${Math.round(overlap * 100)}% of their wording`);
      }
    }
    expect(copies).toEqual([]);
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
