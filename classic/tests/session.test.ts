import { describe, expect, it } from 'vitest';
import { DIAGNOSTIC as T } from '../src/data/diagnostic';
import { answer, begin, clock, countFlagged, countUnanswered, currentSection, goTo, grade, isCorrect, pause, resume, start, submitSection, tick, toggleFlag, toggleStrike, toggleTimer, type Session } from '../src/lib/session';
import { addAttempt, clearHistory, loadHistory, loadSession, saveSession } from '../src/lib/storage';
import { SECTION_ORDER } from '../src/lib/types';

const NOW = new Date('2026-11-29T10:00:00Z');
const fresh = () => begin(start(T, 'full', SECTION_ORDER, NOW));
/** Answers every question in the current section correctly. */
const ace = (s: Session) => currentSection(T, s).questions.reduce((acc, q) => answer(acc, q.id, q.kind === 'choice' ? String(q.answer) : q.accepted[0]), s);
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };

describe('sitting a test', () => {
  it('starts on a cover page with the first section\'s full time, and the clock waits', () => {
    const s = start(T, 'full', SECTION_ORDER, NOW);
    expect(s).toMatchObject({ phase: 'ready', sectionIndex: 0, questionIndex: 0, remaining: T.sections[0].minutes * 60 });
    expect(tick(s, 30, T).remaining).toBe(s.remaining);
    expect(begin(s).phase).toBe('running');
  });
  it('always takes sections in test order, whatever order they were picked in', () => {
    expect(start(T, 'drill', ['math-calc', 'reading'], NOW).sectionIds).toEqual(['reading', 'math-calc']);
  });
  it('records, changes and clears an answer', () => {
    let s = answer(fresh(), 'r1', '2');
    expect(s.answers.r1).toBe('2');
    s = answer(s, 'r1', '0');
    expect(s.answers.r1).toBe('0');
    expect(answer(s, 'r1', '').answers.r1).toBeUndefined();
  });
  it('flags and unflags a question', () => {
    const s = toggleFlag(fresh(), 'r3');
    expect(s.flags).toEqual(['r3']);
    expect(countFlagged(T, s)).toBe(1);
    expect(toggleFlag(s, 'r3').flags).toEqual([]);
  });
  it('crossing out the chosen answer un-chooses it, and choosing a crossed-out answer restores it', () => {
    let s = answer(fresh(), 'r1', '1');
    s = toggleStrike(s, 'r1', 1);
    expect(s.strikes.r1).toEqual([1]);
    expect(s.answers.r1).toBeUndefined();
    s = toggleStrike(s, 'r1', 3);
    expect(s.strikes.r1).toEqual([1, 3]);
    s = answer(s, 'r1', '3');
    expect(s.strikes.r1).toEqual([1]);
    expect(s.answers.r1).toBe('3');
  });
  it('keeps the question pointer inside the section', () => {
    expect(goTo(fresh(), 99, T).questionIndex).toBe(4);
    expect(goTo(fresh(), -3, T).questionIndex).toBe(0);
  });
  it('a paused test loses no time and accepts no answers', () => {
    const p = pause(fresh());
    expect(tick(p, 60, T).remaining).toBe(p.remaining);
    expect(answer(p, 'r1', '0').answers.r1).toBeUndefined();
    expect(toggleFlag(p, 'r1').flags).toEqual([]);
    expect(tick(resume(p), 60, T).remaining).toBe(p.remaining - 60);
  });
  it('the timer can be hidden without stopping', () => {
    const s = toggleTimer(fresh());
    expect(s.timerHidden).toBe(true);
    expect(tick(s, 10, T).remaining).toBe(s.remaining - 10);
  });
  it('handing in a section moves to the next cover page with that section\'s time', () => {
    const s = submitSection(tick(fresh(), 100, T), T);
    expect(s).toMatchObject({ phase: 'ready', sectionIndex: 1, questionIndex: 0, remaining: T.sections[1].minutes * 60 });
    expect(s.spent.reading).toBe(100);
  });
  it('when time runs out the section is handed in as it stands', () => {
    const s = tick(answer(fresh(), 'r1', '0'), T.sections[0].minutes * 60 + 5, T);
    expect(s.phase).toBe('ready');
    expect(s.sectionIndex).toBe(1);
    expect(s.answers.r1).toBe('0');
    expect(s.spent.reading).toBe(T.sections[0].minutes * 60);
  });
  it('counts what is still unanswered', () => {
    expect(countUnanswered(T, fresh())).toBe(5);
    expect(countUnanswered(T, answer(fresh(), 'r1', '0'))).toBe(4);
  });
  it('shows time as minutes and seconds', () => {
    expect(clock(485)).toBe('8:05');
    expect(clock(0)).toBe('0:00');
    expect(clock(-3)).toBe('0:00');
  });
});

describe('marking', () => {
  function sit(right: boolean) {
    let s = fresh();
    while (s.phase !== 'done') { s = submitSection(right ? ace(begin(s)) : begin(s), T); }
    return grade(T, s, NOW);
  }
  it('a perfect paper scores 1600 and a blank one 400', () => {
    const top = sit(true);
    expect(top.sections.map((x) => [x.correct, x.total])).toEqual([[5, 5], [5, 5], [3, 3], [2, 2]]);
    expect(top.scores).toMatchObject({ ebrw: 800, math: 800, total: 1600 });
    expect(top.projected).toEqual({ reading: 52, writing: 44, math: 58 });
    expect(sit(false).scores).toMatchObject({ total: 400 });
  });
  it('the two Math sections are added together before scaling', () => {
    let s = fresh();
    s = submitSection(s, T); s = submitSection(begin(s), T);            // Reading and Writing left blank
    s = submitSection(ace(begin(s)), T);                                 // 3 of 3 without a calculator
    s = submitSection(begin(s), T);                                      // 0 of 2 with one
    const a = grade(T, s, NOW);
    expect(a.projected?.math).toBe(Math.round((3 / 5) * 58));
  });
  it('a drill has raw scores but no scaled score', () => {
    let s = begin(start(T, 'drill', ['writing'], NOW));
    s = submitSection(ace(s), T);
    const a = grade(T, s, NOW);
    expect(a.sections).toHaveLength(1);
    expect(a.sections[0]).toMatchObject({ id: 'writing', correct: 5, total: 5 });
    expect(a.scores).toBeUndefined();
  });
  it('a grid answer is right in any form with the same value, and a blank is wrong', () => {
    const q = T.sections[3].questions[0];
    expect(isCorrect(q, '9/4')).toBe(true);
    expect(isCorrect(q, '2.25')).toBe(true);
    expect(isCorrect(q, '2.5')).toBe(false);
    expect(isCorrect(q, undefined)).toBe(false);
  });
});

describe('what the browser remembers', () => {
  it('a test in progress survives a refresh, and comes back paused', () => {
    const store = memory();
    const s = toggleFlag(answer(fresh(), 'r2', '1'), 'r4');
    saveSession(s, store);
    const back = loadSession(store)!;
    expect(back).toMatchObject({ answers: { r2: '1' }, flags: ['r4'], remaining: s.remaining, paused: true });
  });
  it('a finished test is not kept as "in progress"', () => {
    const store = memory();
    saveSession(fresh(), store);
    saveSession({ ...fresh(), phase: 'done' }, store);
    expect(loadSession(store)).toBeNull();
  });
  it('past scores are kept newest first, without duplicates', () => {
    const store = memory();
    const a = grade(T, { ...fresh(), phase: 'done' }, NOW);
    addAttempt(a, store);
    addAttempt({ ...a, id: 'later' }, store);
    addAttempt(a, store);
    expect(loadHistory(store).map((x) => x.id)).toEqual([a.id, 'later']);
    clearHistory(store);
    expect(loadHistory(store)).toEqual([]);
  });
  it('damaged or foreign data is ignored instead of crashing the page', () => {
    const store = memory();
    store.setItem('classic-sat:session', '{not json');
    store.setItem('classic-sat:history', JSON.stringify({ nope: true }));
    expect(loadSession(store)).toBeNull();
    expect(loadHistory(store)).toEqual([]);
  });
});
