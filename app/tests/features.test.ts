import { describe, expect, it } from 'vitest';
import { DOMAINS, QUESTIONS, SKILLS } from '../src/content';
import { maxPlacementForGrade, placementFromDiagnostic } from '../src/core/adaptive';
import { badges, longestStreak, newlyEarned } from '../src/core/badges';
import { celebrations } from '../src/core/celebrate';
import { sanitizeNickname } from '../src/core/guardrails';
import { recordAnswer, recordTest } from '../src/core/session';
import { defaultState, importState } from '../src/core/storage';
import { goalReachedToday, gradePace, todayPlan } from '../src/core/today';
import type { AppState } from '../src/core/types';
import { hashToRoute, routeToHash } from '../src/ui/store';

const NOW = new Date(2026, 10, 28, 15, 0, 0);
const withProfile = (grade: 9 | 10 | 11 | 12 = 9, dailyMinutes = 30): AppState => ({
  ...defaultState(),
  profile: { nickname: 'MathFox', grade, targetScore: 1500, dailyMinutes, createdAt: NOW.toISOString() },
});
const q1 = QUESTIONS.find((q) => q.skillId === 'm-lin-eq')!;

describe("today's plan", () => {
  it('a new student is sent to practice an unlocked skill', () => {
    const plan = todayPlan(withProfile(), SKILLS, DOMAINS, NOW);
    expect(plan.kind).toBe('practice');
    if (plan.kind === 'practice') expect(plan.skill.stage).toBe(1);
  });
  it('due reviews come before new practice', () => {
    const missed = recordAnswer(withProfile(), { question: q1, correct: false, hintsUsed: 0, seconds: 20 }, NOW);
    const tomorrow = new Date(NOW.getTime() + 2 * 86400000);
    expect(todayPlan(missed, SKILLS, DOMAINS, NOW).kind).toBe('practice'); // not due yet
    const plan = todayPlan(missed, SKILLS, DOMAINS, tomorrow);
    expect(plan.kind).toBe('review');
    if (plan.kind === 'review') expect(plan.count).toBe(1);
  });
  it('daily goal is reached once the study log meets it', () => {
    let s = withProfile(9, 10);
    expect(goalReachedToday(s, NOW)).toBe(false);
    s = recordAnswer(s, { question: q1, correct: true, hintsUsed: 0, seconds: 600 }, NOW);
    expect(goalReachedToday(s, NOW)).toBe(true);
  });
});

describe('grade-aware pacing and placement', () => {
  it('compares the unlocked stage with the typical stage for the grade', () => {
    expect(gradePace(9, 1).status).toBe('on-track');
    expect(gradePace(9, 2).status).toBe('ahead');
    expect(gradePace(11, 2).status).toBe('catch-up');
    expect(gradePace(11, 2).message).toContain('Stage 4');
    expect(gradePace(12, 5).status).toBe('on-track');
  });
  it('grades 11 and 12 can place one stage higher', () => {
    const all = [1, 2, 3, 4, 5].map((d) => ({ difficulty: d as 1, correct: true }));
    expect(maxPlacementForGrade(9)).toBe(3);
    expect(maxPlacementForGrade(12)).toBe(4);
    expect(placementFromDiagnostic(all, maxPlacementForGrade(10))).toBe(3);
    expect(placementFromDiagnostic(all, maxPlacementForGrade(11))).toBe(4);
  });
});

describe('badges and celebrations', () => {
  it('longest streak counts consecutive days across month ends', () => {
    expect(longestStreak({})).toBe(0);
    expect(longestStreak({ '2026-10-30': 5, '2026-10-31': 5, '2026-11-01': 5, '2026-11-03': 5 })).toBe(3);
  });
  it('the first answer earns the first badge only', () => {
    const before = withProfile();
    const after = recordAnswer(before, { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    expect(badges(before, SKILLS, NOW).every((b) => !b.earned)).toBe(true);
    expect(newlyEarned(badges(before, SKILLS, NOW), badges(after, SKILLS, NOW)).map((b) => b.id)).toEqual(['first-step']);
  });
  it('badge ids are unique', () => {
    const ids = badges(withProfile(), SKILLS, NOW).map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('passing a checkpoint celebrates the unlocked stage and its badge', () => {
    const before = withProfile();
    const after = recordTest(before, { kind: 'checkpoint', stage: 1, correct: 9, total: 10, passed: true }, NOW);
    const ids = celebrations(before, after, SKILLS, NOW).map((c) => c.id);
    expect(ids).toContain('stage-2');
    expect(ids).toContain('badge-stage-1');
  });
  it('mastering a skill is celebrated once', () => {
    let s = withProfile();
    const seen: string[] = [];
    const hard = QUESTIONS.filter((q) => q.skillId === 'm-lin-eq').sort((a, b) => b.difficulty - a.difficulty)[0];
    for (let i = 0; i < 40; i++) {
      const next = recordAnswer(s, { question: hard, correct: true, hintsUsed: 0, seconds: 60 }, NOW);
      seen.push(...celebrations(s, next, SKILLS, NOW).map((c) => c.id));
      s = next;
    }
    expect(seen.filter((id) => id === 'mastered-m-lin-eq')).toHaveLength(1);
    expect(seen.filter((id) => id === 'goal')).toHaveLength(1);
  });
  it('nothing is celebrated when nothing changed', () => {
    const s = withProfile();
    expect(celebrations(s, s, SKILLS, NOW)).toEqual([]);
  });
});

describe('guardrail and storage fixes', () => {
  it('nickname filter matches whole words, not fragments of names', () => {
    expect(sanitizeNickname('Michelle').ok).toBe(true);
    expect(sanitizeNickname('Shelly_09').ok).toBe(true);
    expect(sanitizeNickname('I hate math').ok).toBe(false);
    expect(sanitizeNickname('STUPID-fox').ok).toBe(false);
  });
  it('imports a valid export and rejects everything else', () => {
    const s = recordAnswer(withProfile(), { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    const ok = importState(JSON.stringify(s));
    expect(ok.ok).toBe(true);
    if (ok.ok) { expect(ok.state.attempts).toHaveLength(1); expect(ok.state.profile?.nickname).toBe('MathFox'); }
    expect(importState('not json').ok).toBe(false);
    expect(importState('[1,2,3]').ok).toBe(false);
    expect(importState('{"hello":"world"}').ok).toBe(false);
    expect(importState(JSON.stringify({ ...s, schemaVersion: 99 })).ok).toBe(false);
  });
  it('an import with missing fields is repaired by migration', () => {
    const res = importState(JSON.stringify({ schemaVersion: 1, skills: {}, attempts: [] }));
    expect(res.ok).toBe(true);
    if (res.ok) { expect(res.state.review).toEqual([]); expect(res.state.settings.breakEveryMinutes).toBe(25); }
  });
});

describe('URL routing', () => {
  it('browsing screens round-trip through the hash', () => {
    for (const name of ['home', 'course', 'practice-hub', 'tests', 'progress', 'settings'] as const) {
      expect(hashToRoute(routeToHash({ name })!)).toEqual({ name });
    }
    expect(hashToRoute(routeToHash({ name: 'lesson', skillId: 'm-lin-eq' })!)).toEqual({ name: 'lesson', skillId: 'm-lin-eq' });
  });
  it('sessions and tests have no URL, and unknown hashes are ignored', () => {
    expect(routeToHash({ name: 'session', kind: 'practice', skillId: 'm-lin-eq' })).toBeNull();
    expect(routeToHash({ name: 'mock', section: 'rw' })).toBeNull();
    expect(hashToRoute('')).toBeNull();
    expect(hashToRoute('#/nope')).toBeNull();
    expect(hashToRoute('#/home/extra')).toBeNull();
    expect(hashToRoute('#/session/practice')).toBeNull();
  });
});

import { buildSummary, isIdentity, makeSyncCode, parseSyncCode } from '../src/core/sync';

describe('class-server sync (pure parts)', () => {
  const identity = { id: '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90', token: 'ab'.repeat(32) };
  it('summary reports estimates, counts and names only for practised skills', () => {
    const s = recordAnswer(withProfile(), { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    const sum = buildSummary(s, DOMAINS, SKILLS, NOW);
    expect(sum.estTotal).toBe(sum.estRw + sum.estMath);
    expect(sum.streakDays).toBe(1);
    expect(sum.badgesEarned).toBe(1);
    expect(sum.skillNames).toEqual({ 'm-lin-eq': 'Linear Equations in One Variable' });
  });
  it('the summary never carries profile details', () => {
    const text = JSON.stringify(buildSummary(withProfile(), DOMAINS, SKILLS, NOW));
    expect(text).not.toContain('MathFox');
  });
  it('sync codes round-trip and reject anything malformed', () => {
    expect(parseSyncCode(makeSyncCode(identity))).toEqual(identity);
    expect(parseSyncCode(`  ${makeSyncCode(identity)}\n`)).toEqual(identity);
    expect(parseSyncCode('')).toBeNull();
    expect(parseSyncCode('hello.world')).toBeNull();
    expect(parseSyncCode(`${identity.id}.short`)).toBeNull();
    expect(parseSyncCode(`${makeSyncCode(identity)}.extra`)).toBeNull();
    expect(isIdentity({ id: identity.id })).toBe(false);
  });
  it('sharing is off by default', () => {
    expect(defaultState().settings.syncEnabled).toBe(false);
    expect(defaultState().settings.theme).toBe('trail');
  });
});

import { normalizeTheme, THEMES, themeById } from '../src/core/themes';

describe('colour themes', () => {
  it('offers six themes with unique ids and one default', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['trail', 'ocean', 'forest', 'berry', 'sunrise', 'night']);
    expect(new Set(THEMES.map((t) => t.name)).size).toBe(THEMES.length);
  });
  it('older saved values and unknown values still resolve to a real theme', () => {
    expect(normalizeTheme('bright')).toBe('trail');
    expect(normalizeTheme('dark')).toBe('night');
    expect(normalizeTheme('ocean')).toBe('ocean');
    expect(normalizeTheme(undefined)).toBe('trail');
    expect(normalizeTheme('<script>')).toBe('trail');
    expect(themeById(normalizeTheme('nope')).name).toBe('Trail');
  });
  it('an imported save with an old theme name keeps working', () => {
    const res = importState(JSON.stringify({ ...withProfile(), settings: { breakEveryMinutes: 25, lateNightReminder: true, theme: 'dark' } }));
    expect(res.ok).toBe(true);
    if (res.ok) expect(normalizeTheme(res.state.settings.theme)).toBe('night');
  });
  it('every theme has a stylesheet block', async () => {
    // Built from parts so the type-checker does not need Node's type package for this one read.
    const fs = await import(/* @vite-ignore */ ['node', 'fs'].join(':'));
    const css: string = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
    for (const t of THEMES.filter((x) => x.id !== 'trail')) expect(css).toContain(`:root[data-theme='${t.id}']`);
  });
});
