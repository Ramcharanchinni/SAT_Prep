// Field labs and the lesson's closing questions: the maths behind each lab, proof that every task
// can be cleared with the lab's own controls, and the integrity of the Reading and Writing lab content.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { QUESTIONS, SKILLS } from '../src/content';
import { CENTRAL_LAB, INFERENCE_LAB, JOIN_MARKS, JOIN_ROUNDS, SIGNPOST_JOBS, SIGNPOSTS, SUBJECT_ITEMS, WORD_LAB_FOR_SKILL } from '../src/content/labs';
import { buildTryIt } from '../src/core/adaptive';
import {
  circleGeneral, controlValues, crossing, MATH_LAB_FOR_SKILL, MATH_LABS, mean, median, parabolaStandard, parabolaZeros, range,
  rightTriangle, startState, xIntercept, type LabState, type MathLab,
} from '../src/core/labs';
import { recordAnswer } from '../src/core/session';
import { defaultState } from '../src/core/storage';
import { Multiline } from '../src/ui/components/Bits';
import { labFor } from '../src/ui/labs';

/** Every state a lab's sliders can reach. */
function reachable(lab: MathLab): LabState[] {
  let states: LabState[] = [{}];
  for (const c of lab.controls) states = states.flatMap((s) => controlValues(c).map((v) => ({ ...s, [c.key]: v })));
  return states;
}

describe('the maths behind the labs', () => {
  it('lines: intercepts and how two lines meet', () => {
    expect(xIntercept(2, -3)).toBe(1.5);
    expect(xIntercept(0, 4)).toBeNull();
    expect(crossing(1, 1, -1, 5)).toEqual({ kind: 'one', x: 2, y: 3 });
    expect(crossing(1, 1, 1, 4).kind).toBe('none');
    expect(crossing(1, 1, 1, 1).kind).toBe('same');
  });
  it('parabolas: zeros and the two forms agree', () => {
    expect(parabolaZeros(1, 3, -4)).toEqual([1, 5]);
    expect(parabolaZeros(-0.5, 3, 2)).toEqual([1, 5]);
    expect(parabolaZeros(2, -1, 0)).toEqual([-1]);
    expect(parabolaZeros(1, 0, 1)).toEqual([]);
    expect(parabolaZeros(-1, 0, -2)).toEqual([]);
    const { a, b, c } = parabolaStandard(2, 3, -5);
    for (const x of [-2, 0, 1.5, 4]) expect(a * x * x + b * x + c).toBeCloseTo(2 * (x - 3) ** 2 - 5, 9);
  });
  it('statistics: mean, median and range', () => {
    expect(mean([1, 3, 5, 7, 9, 11, 6])).toBe(6);
    expect(median([1, 3, 5, 7, 9, 11, 6])).toBe(6);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(range([1, 3, 5, 7, 9, 11, 21])).toBe(20);
  });
  it('right triangles: the sine of an angle is the cosine of the other acute angle', () => {
    for (const a of [5, 25, 30, 45, 60, 85]) expect(rightTriangle(a).sin).toBeCloseTo(rightTriangle(90 - a).cos, 12);
    expect(rightTriangle(30).opposite).toBeCloseTo(5, 12);
    expect(rightTriangle(60).opposite).toBeCloseTo(8.66, 2);
    const t = rightTriangle(35);
    expect(t.opposite ** 2 + t.adjacent ** 2).toBeCloseTo(100, 9);
  });
  it('circles: the multiplied-out equation is the same circle', () => {
    const { D, E, F } = circleGeneral(3, 4, 5);
    expect(0 * 0 + 0 * 0 + D * 0 + E * 0 + F).toBe(0);          // passes through the origin
    expect(8 * 8 + 4 * 4 + D * 8 + E * 4 + F).toBe(0);          // and through (8, 4), 5 to the right of the centre
  });
});

describe('every lab task can be cleared, and none is cleared before the student starts', () => {
  for (const lab of Object.values(MATH_LABS)) {
    it(lab.title, () => {
      const states = reachable(lab);
      const start = startState(lab);
      for (const c of lab.controls) expect(controlValues(c), `${c.label} starts on one of its own steps`).toContain(start[c.key]);
      expect(lab.tasks.length).toBeGreaterThanOrEqual(3);
      for (const task of lab.tasks) {
        expect(states.some((s) => task.done(s)), `"${task.text}" can be reached`).toBe(true);
        expect(task.done(start), `"${task.text}" is not already done`).toBe(false);
      }
      // No single position clears everything at once: the tasks ask for different things.
      expect(states.some((s) => lab.tasks.every((t) => t.done(s)))).toBe(false);
    });
  }
});

describe('Reading and Writing lab content', () => {
  it('every pair has at least one join that works, a verdict and a reason for all six marks', () => {
    for (const r of JOIN_ROUNDS) {
      expect(JOIN_MARKS.filter((m) => r.verdicts[m.id].ok).length).toBeGreaterThanOrEqual(1);
      for (const m of JOIN_MARKS) expect(r.verdicts[m.id].why.length).toBeGreaterThan(20);
      // A comma alone between two parts that both take a period is always a splice.
      if (r.verdicts.period.ok) { expect(r.verdicts.comma.ok).toBe(false); expect(r.verdicts.nothing.ok).toBe(false); expect(r.verdicts.semicolon.ok).toBe(true); }
      else expect(r.verdicts.semicolon.ok).toBe(false);
    }
  });
  it('every signpost has a real job and every job has at least two signposts', () => {
    const jobs = new Set(SIGNPOST_JOBS.map((j) => j.id));
    for (const s of SIGNPOSTS) expect(jobs.has(s.job), s.word).toBe(true);
    for (const j of jobs) expect(SIGNPOSTS.filter((s) => s.job === j).length, j).toBeGreaterThanOrEqual(2);
    expect(new Set(SIGNPOSTS.map((s) => s.word)).size).toBe(SIGNPOSTS.length);
  });
  it('every subject sentence has one blank, a subject that is a word, and two different verbs', () => {
    for (const it of SUBJECT_ITEMS) {
      expect(it.words.filter((w) => w === '___')).toHaveLength(1);
      expect(it.words[it.subject]).toBeDefined();
      expect(it.words[it.subject]).not.toBe('___');
      expect(it.verbs[0]).not.toBe(it.verbs[1]);
    }
  });
  it('every statement carries one of its lab\'s labels, and each text has exactly one main idea', () => {
    for (const lab of [CENTRAL_LAB, INFERENCE_LAB]) {
      const tags = new Set(lab.tags.map((t) => t.id));
      for (const set of lab.sets) {
        for (const st of set.statements) expect(tags.has(st.tag), st.text).toBe(true);
        // Every label is used, so a student cannot clear a text by pressing one button throughout.
        expect(new Set(set.statements.map((s) => s.tag)).size).toBe(tags.size);
      }
    }
    for (const set of CENTRAL_LAB.sets) expect(set.statements.filter((s) => s.tag === 'main')).toHaveLength(1);
  });
  it('labs belong to real skills, one lab to a skill', () => {
    const ids = new Set(SKILLS.map((s) => s.id));
    const withLab = [...Object.keys(MATH_LAB_FOR_SKILL), ...Object.keys(WORD_LAB_FOR_SKILL)];
    for (const id of withLab) expect(ids.has(id), id).toBe(true);
    expect(new Set(withLab).size).toBe(withLab.length);
    for (const id of withLab) expect(labFor(id), id).not.toBeNull();
    expect(labFor('m-lin-eq')).toBeNull();
    for (const id of Object.keys(MATH_LAB_FOR_SKILL)) expect(id.startsWith('m-')).toBe(true);
    for (const id of Object.keys(WORD_LAB_FOR_SKILL)) expect(id.startsWith('rw-')).toBe(true);
  });
});

describe('the lesson\'s closing questions', () => {
  it('offers the two gentlest questions of the skill, and prefers ones the student has not met', () => {
    for (const sk of SKILLS) {
      const fresh = buildTryIt(sk.id, defaultState(), QUESTIONS);
      expect(fresh).toHaveLength(2);
      expect(fresh.every((q) => q.skillId === sk.id)).toBe(true);
      const easiest = Math.min(...QUESTIONS.filter((q) => q.skillId === sk.id).map((q) => q.difficulty));
      expect(fresh[0].difficulty).toBe(easiest);
      // Once those two have been answered, the lesson offers two others.
      const after = fresh.reduce((s, q) => recordAnswer(s, { question: q, correct: true, hintsUsed: 0, seconds: 20 }), defaultState());
      const next = buildTryIt(sk.id, after, QUESTIONS);
      expect(next.some((q) => fresh.includes(q))).toBe(false);
    }
  });
});

describe('tables in passages', () => {
  it('rows written with bars are drawn as a table, with the line above as its caption', () => {
    const html = renderToString(createElement(Multiline, { text: 'Results of a screening\nAge group | Needs glasses | Total\nUnder 20 | 6 | 60\n20 to 39 | 30 | 180' }));
    expect(html).toContain('<table');
    expect(html).toContain('<caption>Results of a screening</caption>');
    expect((html.match(/<tr>/g) ?? []).length).toBe(3);
    expect(html).not.toContain(' | ');
  });
  it('ordinary lines, bullet lists and a single line with a bar are left as text', () => {
    const html = renderToString(createElement(Multiline, { text: 'Survey of students:\n• Grade 9: 40 like math\nEither this | or that' }));
    expect(html).not.toContain('<table');
    expect((html.match(/passage-line/g) ?? []).length).toBe(3);
  });
  it('every question that holds a table still shows all its figures', () => {
    for (const q of QUESTIONS.filter((x) => (x.passage ?? '').includes(' | '))) {
      const html = renderToString(createElement(Multiline, { text: q.passage! })).replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
      for (const cell of q.passage!.split('\n').flatMap((l) => l.split(' | ')).map((c) => c.trim()).filter(Boolean)) expect(html, `${q.id}: ${cell}`).toContain(cell);
    }
  });
});
