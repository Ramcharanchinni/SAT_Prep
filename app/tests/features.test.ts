import { describe, expect, it } from 'vitest';
import { DOMAINS, QUESTIONS, SKILLS } from '../src/content';
import { maxPlacementForGrade, placementFromDiagnostic } from '../src/core/adaptive';
import { badges, longestStreak, newlyEarned } from '../src/core/badges';
import { celebrations } from '../src/core/celebrate';
import { sanitizeNickname } from '../src/core/guardrails';
import { recordAnswer, recordTest } from '../src/core/session';
import { defaultState, importState } from '../src/core/storage';
import { goalReachedToday, gradePace, todayPlan } from '../src/core/today';
import { checkPassword, checkUsername, stateAfterSignIn } from '../src/core/account';
import { bestRun, dailyQuests, QUEST_ANSWERS, QUEST_RUN, weekStrip } from '../src/core/quests';
import { POINTS, rankFor, rankOf, RANKS, trailPoints } from '../src/core/rank';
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
  it('a due review whose question is not loaded does not become today\'s plan', () => {
    const missed = recordAnswer(withProfile(), { question: q1, correct: false, hintsUsed: 0, seconds: 20 }, NOW);
    const later = new Date(NOW.getTime() + 2 * 86400000);
    expect(todayPlan(missed, SKILLS, DOMAINS, later, () => true).kind).toBe('review');
    expect(todayPlan(missed, SKILLS, DOMAINS, later, () => false).kind).toBe('practice');
  });
  it('daily goal is reached once the study log meets it', () => {
    let s = withProfile(9, 10);
    expect(goalReachedToday(s, NOW)).toBe(false);
    s = recordAnswer(s, { question: q1, correct: true, hintsUsed: 0, seconds: 600 }, NOW);
    expect(goalReachedToday(s, NOW)).toBe(true);
  });
});

describe('daily quests', () => {
  const answer = (s: AppState, correct: boolean, at: Date, seconds = 30) => recordAnswer(s, { question: q1, correct, hintsUsed: 0, seconds }, at);

  it('a new day starts with nothing done, and the third quest is the student\'s own daily goal', () => {
    const quests = dailyQuests(withProfile(9, 20), NOW);
    expect(quests.map((q) => q.id)).toEqual(['answer', 'run', 'goal']);
    expect(quests.every((q) => !q.done && q.progress === 0)).toBe(true);
    expect(quests[2].target).toBe(20);
  });
  it('quests fill in from today\'s answers and never count past their target', () => {
    let s = withProfile(9, 10);
    for (const ok of [true, false, true, true, true, true, true]) s = answer(s, ok, NOW, 120);
    const [answered, run, goal] = dailyQuests(s, NOW);
    expect(answered).toMatchObject({ progress: QUEST_ANSWERS, target: QUEST_ANSWERS, done: true });
    expect(run).toMatchObject({ progress: QUEST_RUN, done: true });
    expect(goal).toMatchObject({ progress: 10, target: 10, done: true });
  });
  it('yesterday\'s work does not count towards today', () => {
    const yesterday = new Date(NOW.getTime() - 86400000);
    let s = withProfile();
    for (let i = 0; i < 6; i++) s = answer(s, true, yesterday);
    expect(dailyQuests(s, NOW).every((q) => q.progress === 0)).toBe(true);
    expect(dailyQuests(s, yesterday)[0].done).toBe(true);
  });
  it('the longest run is counted in order, and a miss breaks it', () => {
    expect(bestRun([])).toBe(0);
    expect(bestRun([true, true, false, true])).toBe(2);
    expect(bestRun([false, true, true, true])).toBe(3);
  });
  it('the week strip is seven days ending today', () => {
    const log = { '2026-11-28': 12, '2026-11-26': 5 };
    const week = weekStrip(log, NOW);
    expect(week).toHaveLength(7);
    expect(week[6]).toMatchObject({ key: '2026-11-28', today: true, studied: true });
    expect(week.filter((d) => d.studied).map((d) => d.key)).toEqual(['2026-11-26', '2026-11-28']);
  });
});

describe('trail rank', () => {
  it('starts at the first rank with no points', () => {
    expect(trailPoints(withProfile())).toBe(0);
    expect(rankOf(withProfile())).toMatchObject({ level: 0, name: RANKS[0].name, progress: 0 });
  });
  it('rewards trying as well as getting it right', () => {
    let s = recordAnswer(withProfile(), { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    expect(trailPoints(s)).toBe(POINTS.correct);
    s = recordAnswer(s, { question: q1, correct: false, hintsUsed: 0, seconds: 20 }, NOW);
    expect(trailPoints(s)).toBe(POINTS.correct + POINTS.attempt);
  });
  it('a checkpoint counts once per stage however often it is retaken', () => {
    let s = recordTest(withProfile(), { kind: 'checkpoint', stage: 1, correct: 9, total: 10, passed: true }, NOW);
    s = recordTest(s, { kind: 'checkpoint', stage: 1, correct: 10, total: 10, passed: true }, new Date(NOW.getTime() + 1000));
    s = recordTest(s, { kind: 'checkpoint', stage: 2, correct: 3, total: 10, passed: false }, new Date(NOW.getTime() + 2000));
    expect(trailPoints(s)).toBe(POINTS.checkpoint);
  });
  it('ranks rise in order and report how far to the next', () => {
    expect(RANKS.map((r) => r.at)).toEqual([...RANKS.map((r) => r.at)].sort((a, b) => a - b));
    expect(new Set(RANKS.map((r) => r.name)).size).toBe(RANKS.length);
    const mid = rankFor(RANKS[1].at + (RANKS[2].at - RANKS[1].at) / 2);
    expect(mid).toMatchObject({ level: 1, name: RANKS[1].name, progress: 0.5 });
    expect(mid.next).toEqual(RANKS[2]);
    expect(rankFor(RANKS[RANKS.length - 1].at + 999)).toMatchObject({ level: RANKS.length - 1, next: undefined, progress: 1 });
  });
  it('reaching a new rank is celebrated once', () => {
    let before = withProfile();
    for (let i = 0; i < 14; i++) before = recordAnswer(before, { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    const after = recordAnswer(before, { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    expect(trailPoints(before)).toBeLessThan(RANKS[1].at);
    expect(trailPoints(after)).toBeGreaterThanOrEqual(RANKS[1].at);
    expect(celebrations(before, after, SKILLS, NOW).filter((c) => c.id.startsWith('rank-'))).toHaveLength(1);
    expect(celebrations(after, after, SKILLS, NOW).some((c) => c.id.startsWith('rank-'))).toBe(false);
  });
});

describe('accounts', () => {
  it('a username is a made-up name, never an email address or a phone number', () => {
    expect(checkUsername('  MathFox_9 ')).toEqual({ ok: true, value: 'mathfox_9' });
    for (const bad of ['', 'ab', 'a'.repeat(21), 'has space', 'me@example.com', '5551234567', '-dash', '<script>']) expect(checkUsername(bad).ok, bad).toBe(false);
    const email = checkUsername('me@example.com');
    if (!email.ok) expect(email.error).toContain('email');
  });
  it('a password needs length, not symbols, and must not be the username', () => {
    expect(checkPassword('correct horse', 'mathfox').ok).toBe(true);
    for (const bad of ['short', '', 'p'.repeat(129)]) expect(checkPassword(bad, 'mathfox').ok, bad).toBe(false);
    expect(checkPassword('MathFox12', 'mathfox12').ok).toBe(false);
  });
  it('the app and the server agree on what is allowed', async () => {
    // The server has the last word, so the app must never accept what the server would refuse, or the reverse.
    const server = await import(/* @vite-ignore */ new URL('../../server/src/validate.mjs', import.meta.url).href);
    const allowed = (fn: () => unknown) => { try { fn(); return true; } catch { return false; } };
    for (const u of ['mathfox', 'Math.Fox_9', 'ab', 'a'.repeat(20), 'a'.repeat(21), 'has space', 'me@example.com', '5551234567', 'fox-5551234', '-dash', '9lives', 'x.y']) {
      expect(checkUsername(u).ok, `username "${u}"`).toBe(allowed(() => server.cleanUsername(u)));
    }
    for (const p of ['short', '12345678', 'p'.repeat(128), 'p'.repeat(129), 'mathfox1', 'MATHFOX1', 'a sentence works']) {
      expect(checkPassword(p, 'mathfox1').ok, `password "${p.slice(0, 16)}"`).toBe(allowed(() => server.cleanPassword(p, 'mathfox1')));
    }
  });

  describe('whose progress the device holds after a sign-in', () => {
    const local = recordAnswer(withProfile(), { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    const remote: AppState = { ...withProfile(11), unlockedStage: 3 };
    const blank = defaultState();

    it('the account\'s saved progress replaces what another student left on the device', () => {
      expect(stateAfterSignIn({ local, remote, sameUser: false, hadAccount: true })).toBe(remote);
    });
    it('the same student signing back in keeps the device\'s copy, which may hold unsaved work', () => {
      expect(stateAfterSignIn({ local, remote, sameUser: true, hadAccount: true })).toBe(local);
    });
    it('a new account adopts progress made on the device before accounts existed', () => {
      expect(stateAfterSignIn({ local, remote: null, sameUser: false, hadAccount: false })).toBe(local);
    });
    it('a new account never inherits another account\'s progress, only how the device is set up to look', () => {
      const themed = { ...local, settings: { ...local.settings, theme: 'space', largeText: true } };
      const next = stateAfterSignIn({ local: themed, remote: null, sameUser: false, hadAccount: true });
      expect(next.profile).toBeUndefined();
      expect(next.attempts).toEqual([]);
      expect(next.skills).toEqual({});
      expect(next.settings).toMatchObject({ theme: 'space', largeText: true });
    });
    it('a device with nothing on it takes the account\'s progress, or starts fresh', () => {
      expect(stateAfterSignIn({ local: blank, remote, sameUser: true, hadAccount: true })).toBe(remote);
      expect(stateAfterSignIn({ local: blank, remote: null, sameUser: false, hadAccount: false }).profile).toBeUndefined();
    });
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

import { buildSummary, isIdentity, makeSyncCode, parseSyncCode, uuidFromBytes } from '../src/core/sync';

describe('class-server sync (pure parts)', () => {
  const identity = { id: '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90', token: 'ab'.repeat(32) };
  it('summary reports estimates, counts and names only for practised skills', () => {
    const s = recordAnswer(withProfile(), { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    const sum = buildSummary(s, SKILLS, QUESTIONS, NOW);
    expect(sum.estTotal).toBe(sum.estRw + sum.estMath);
    expect(sum.streakDays).toBe(1);
    expect(sum.badgesEarned).toBe(1);
    expect(sum.skillNames).toEqual({ 'm-lin-eq': 'Linear Equations in One Variable' });
  });
  it('the summary never carries profile details', () => {
    const text = JSON.stringify(buildSummary(withProfile(), SKILLS, QUESTIONS, NOW));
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
  it('a sharing id can be made without crypto.randomUUID, which plain http:// pages do not have', () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    for (const fill of [0, 255, 0x5a]) {
      const id = uuidFromBytes(new Uint8Array(16).fill(fill));
      expect(id).toMatch(uuid);
      expect(isIdentity({ id, token: identity.token })).toBe(true);
    }
    const bytes = Uint8Array.from({ length: 16 }, (_, i) => i * 17);
    expect(uuidFromBytes(bytes)).toBe(uuidFromBytes(bytes));
    expect(uuidFromBytes(bytes)).not.toBe(uuidFromBytes(new Uint8Array(16)));
  });
  it('sharing is off by default', () => {
    expect(defaultState().settings.syncEnabled).toBe(false);
    expect(defaultState().settings.theme).toBe('trail');
  });
});

import { normalizeTheme, THEMES, themeById } from '../src/core/themes';

// ---------- reading colours out of the stylesheet ----------
// Built from parts so the type-checker does not need Node's type package for this one read.
async function stylesheet(): Promise<string> {
  const fs = await import(/* @vite-ignore */ ['node', 'fs'].join(':'));
  return fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
}
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const mixHex = (a: string, share: number, b: string) => '#' + channels(a).map((v, i) => Math.round(v * share + channels(b)[i] * (1 - share)).toString(16).padStart(2, '0')).join('');

/** Returns a lookup of the colour tokens one theme ends up with: the base rule, then every rule that names the theme. */
function themeColours(css: string, id: string): (token: string) => string {
  const raw = new Map<string, string>();
  const read = (block: string) => { for (const m of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) raw.set(m[1], m[2].trim()); };
  read(/:root \{([^}]*)\}/.exec(css)![1]);
  for (const m of css.matchAll(/((?::root\[data-theme='[a-z]+'\],?\s*)+)\{([^}]*)\}/g)) if (m[1].includes(`'${id}'`)) read(m[2]);
  const resolve = (value: string): string => {
    const v = value.trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(v)) return '#' + [...v.slice(1)].map((ch) => ch + ch).join('').toLowerCase();
    const ref = /^var\(--([a-z0-9-]+)\)$/.exec(v);
    if (ref) return token(ref[1]);
    const mix = /^color-mix\(in srgb, (.+?) (\d+)%, (.+)\)$/.exec(v);
    if (mix) return mixHex(resolve(mix[1]), Number(mix[2]) / 100, resolve(mix[3]));
    throw new Error(`cannot read colour "${value}"`);
  };
  const token = (name: string): string => {
    const value = raw.get(name);
    if (value === undefined) throw new Error(`theme ${id} has no --${name}`);
    return resolve(value);
  };
  return token;
}

describe('colour themes', () => {
  it('offers twelve themes with unique ids and names, light ones first', () => {
    expect(THEMES.map((t) => t.id)).toEqual(['trail', 'ocean', 'forest', 'berry', 'sunrise', 'candy', 'unicorn', 'hero', 'robot', 'night', 'space', 'arcade']);
    expect(new Set(THEMES.map((t) => t.name)).size).toBe(THEMES.length);
    expect(THEMES.filter((t) => t.dark).map((t) => t.id)).toEqual(['night', 'space', 'arcade']);
    expect(THEMES.findIndex((t) => t.dark)).toBe(THEMES.filter((t) => !t.dark).length); // every dark theme comes after every light one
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
    const css = await stylesheet();
    for (const t of THEMES.filter((x) => x.id !== 'trail')) expect(css).toContain(`:root[data-theme='${t.id}']`);
  });
  it('the picker previews show the colours the stylesheet really uses', async () => {
    const css = await stylesheet();
    for (const t of THEMES) {
      const c = themeColours(css, t.id);
      expect({ paper: c('paper'), card: c('card'), ink: c('ink'), primary: c('primary'), highlight: c('accent') }, t.id).toEqual(t.preview);
    }
  });
  it('text stays readable on every surface in every theme', async () => {
    const css = await stylesheet();
    // [text, background, minimum contrast]. 4.5 is the WCAG AA level for body text; 3 is the level for icons and other graphics.
    const pairs: [string, string, number][] = [
      ['ink', 'paper', 7], ['ink', 'card', 7], ['muted', 'paper', 4.5], ['muted', 'card', 4.5], ['brand', 'paper', 4.5], ['brand', 'card', 4.5],
      ['good', 'card', 4.5], ['warn', 'card', 4.5], ['bad', 'card', 4.5],
      // text on fills: buttons, pills, chips, the start card
      ['on-fill', 'primary', 4.5], ['on-fill', 'accent', 4.5], ['on-fill', 'sky', 4.5], ['on-fill', 'mint', 4.5], ['on-fill', 'coral', 4.5], ['on-fill', 'grape', 4.5],
      ['on-danger', 'bad', 4.5], ['light', 'deep', 7], ['card', 'brand', 4.5], ['card', 'good', 4.5], ['card', 'bad', 4.5], ['card', 'ink', 7],
      // strong tints carry ink text only
      ['ink', 'tint-info', 4.5], ['ink', 'tint-good', 4.5], ['ink', 'tint-bad', 4.5], ['ink', 'tint-accent', 4.5], ['ink', 'tint-primary', 4.5],
      // soft tints may also carry muted text
      ['muted', 'soft-accent', 4.5], ['muted', 'soft-good', 4.5], ['muted', 'soft-info', 4.5], ['muted', 'soft-neutral', 4.5], ['muted', 'soft-locked', 4.5],
      ['good', 'soft-good', 4.5], ['brand', 'tint-primary', 4.5],
      // icons and edges on tints
      ['good', 'tint-good', 3], ['bad', 'tint-bad', 3], ['brand', 'tint-accent', 3],
      // the dark plate: the navigation rail and the Home info panel
      ['accent', 'deep', 4.5], ['on-plate-quiet', 'deep', 4.5], ['on-plate-dim', 'deep', 4.5], ['deep', 'light', 7],
      // outlines against the surfaces they sit on
      ['edge', 'card', 3], ['edge', 'paper', 3],
      // progress bars against their track
      ['good', 'track', 3],
    ];
    const failures: string[] = [];
    for (const t of THEMES) {
      const c = themeColours(css, t.id);
      for (const [fg, bg, min] of pairs) {
        const ratio = contrast(c(fg), c(bg));
        if (ratio < min) failures.push(`${t.id}: ${fg} on ${bg} is ${ratio.toFixed(2)}, needs ${min}`);
      }
    }
    expect(failures).toEqual([]);
  });
  it('a dark theme really is dark, and a light one light', async () => {
    const css = await stylesheet();
    for (const t of THEMES) {
      const c = themeColours(css, t.id);
      expect(luminance(c('paper')) < luminance(c('ink')), t.id).toBe(t.dark);
    }
  });
});

import { arrangeAll, arrangeChoices, choiceValue } from '../src/core/adaptive';
import type { McqQuestion } from '../src/core/types';

describe('choice order', () => {
  const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const words = QUESTIONS.find((q) => q.id === 'q-wic-1') as McqQuestion;
  const numbers = QUESTIONS.find((q) => q.id === 'q-lin-1') as McqQuestion;

  it('reads numeric choices and rejects everything else', () => {
    expect(choiceValue('−4')).toBe(-4);
    expect(choiceValue('$64.80')).toBe(64.8);
    expect(choiceValue('90%')).toBe(90);
    expect(choiceValue('1/3')).toBeCloseTo(1 / 3);
    expect(choiceValue('1,200')).toBe(1200);
    expect(choiceValue('(2, −5)')).toBeNull();
    expect(choiceValue('2x²y⁸')).toBeNull();
    expect(choiceValue('treacherous')).toBeNull();
  });
  it('numeric choices are listed in ascending order, like the real test', () => {
    const a = arrangeChoices(numbers);
    expect(a.choices.map(Number)).toEqual([...a.choices.map(Number)].sort((x, y) => x - y));
    expect(a.choices[a.answer]).toBe(numbers.choices[numbers.answer]);
  });
  it('the correct choice and every note move together when choices are shuffled', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const a = arrangeChoices(words, seeded(seed));
      expect([...a.choices].sort()).toEqual([...words.choices].sort());
      expect(a.choices[a.answer]).toBe(words.choices[words.answer]);
      a.choices.forEach((c, i) => expect(a.whyWrong![i]).toBe(words.whyWrong![words.choices.indexOf(c)]));
      expect(a.whyWrong![a.answer]).toBeNull();
    }
  });
  it('across the bank, no answer position dominates after arranging', () => {
    const counts = [0, 0, 0, 0];
    const rng = seeded(7);
    for (const q of arrangeAll(QUESTIONS, rng)) if (q.type === 'mcq') counts[q.answer] += 1;
    const total = counts.reduce((x, y) => x + y, 0);
    for (const c of counts) expect(c / total).toBeLessThan(0.4);
  });
  it('grid-in questions and the original bank are left untouched', () => {
    const spr = QUESTIONS.find((q) => q.type === 'spr')!;
    expect(arrangeChoices(spr)).toBe(spr);
    const before = JSON.stringify(words);
    arrangeChoices(words, seeded(3));
    expect(JSON.stringify(words)).toBe(before);
  });
  it('no explanation, hint or note names a choice by letter or position', () => {
    const bad = /\b[Cc]hoice [A-D]\b|\b(first|second|third|fourth|last) choice\b/;
    for (const q of QUESTIONS) {
      const texts = [q.explanation, ...q.hints, ...(q.type === 'mcq' ? (q.whyWrong ?? []).filter((w): w is string => !!w) : [])];
      for (const t of texts) expect(bad.test(t), `${q.id}: ${t}`).toBe(false);
    }
  });
});

import { buildCoursePractice, buildCourses, criticalCourses, criticalReason, PRACTISED_AFTER } from '../src/core/courses';
import { markLessonDone } from '../src/core/session';

describe('subject courses', () => {
  it('there is one course per domain and every skill belongs to exactly one', () => {
    const courses = buildCourses(withProfile(), DOMAINS, SKILLS);
    expect(courses).toHaveLength(DOMAINS.length);
    expect(courses.flatMap((c) => c.modules.map((m) => m.skill.id)).sort()).toEqual(SKILLS.map((s) => s.id).sort());
  });
  it('a new student has no progress, later-stage modules are locked, and modules run in stage order', () => {
    for (const c of buildCourses(withProfile(), DOMAINS, SKILLS)) {
      expect(c.progress).toBe(0);
      expect(c.masteredCount).toBe(0);
      expect(c.modules.map((m) => m.skill.stage)).toEqual([...c.modules.map((m) => m.skill.stage)].sort((a, b) => a - b));
      for (const m of c.modules) expect(m.status).toBe(m.skill.stage > 1 ? 'locked' : 'new');
    }
  });
  it('priority subjects start with the heaviest-weighted ones and leave out mastered subjects', () => {
    const top = criticalCourses(buildCourses(withProfile(), DOMAINS, SKILLS));
    expect(top).toHaveLength(3);
    expect(top[0].domain.examWeight).toBe(0.35);
    expect(top[1].domain.examWeight).toBe(0.35);
    expect(criticalReason(top[0])).toContain('not started');
    const done = { ...withProfile(), unlockedStage: 5 as const, skills: Object.fromEntries(SKILLS.map((s) => [s.id, { rating: 1650, attempts: 20, correct: 19 }])) };
    expect(criticalCourses(buildCourses(done, DOMAINS, SKILLS))).toEqual([]);
  });
  it('a module moves through lesson, practice and mastery', () => {
    let s = withProfile();
    const mod = () => buildCourses(s, DOMAINS, SKILLS).find((c) => c.domain.id === 'algebra')!.modules.find((m) => m.skill.id === 'm-lin-eq')!;
    expect(mod().status).toBe('new');
    s = markLessonDone(markLessonDone(s, 'm-lin-eq'), 'm-lin-eq');
    expect(s.lessonsDone).toEqual(['m-lin-eq']);
    expect(mod().status).toBe('learning');
    for (let i = 0; i < PRACTISED_AFTER; i++) s = recordAnswer(s, { question: q1, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    expect(mod().practised).toBe(true);
    expect(mod().status).toBe('practising');
    const hard = QUESTIONS.filter((q) => q.skillId === 'm-lin-eq').sort((a, b) => b.difficulty - a.difficulty)[0];
    for (let i = 0; i < 40; i++) s = recordAnswer(s, { question: hard, correct: true, hintsUsed: 0, seconds: 20 }, NOW);
    expect(mod().status).toBe('mastered');
    const algebra = buildCourses(s, DOMAINS, SKILLS).find((c) => c.domain.id === 'algebra')!;
    expect(algebra.progress).toBeCloseTo(3 / (algebra.modules.length * 3));
  });
  it('mixed practice draws only unlocked skills of that subject, covers each of them, and repeats no question', () => {
    const s = { ...withProfile(), unlockedStage: 3 as const };
    const set = buildCoursePractice('algebra', s, SKILLS, QUESTIONS);
    const open = SKILLS.filter((k) => k.domainId === 'algebra' && k.stage <= 3).map((k) => k.id);
    expect(set).toHaveLength(8);
    expect(new Set(set.map((q) => q.id)).size).toBe(8);
    expect(set.every((q) => open.includes(q.skillId))).toBe(true);
    expect(new Set(set.map((q) => q.skillId)).size).toBe(open.length);
    expect(buildCoursePractice('no-such-course', s, SKILLS, QUESTIONS)).toEqual([]);
  });
  it('older saves without lesson records still load', () => {
    const res = importState(JSON.stringify({ schemaVersion: 1, skills: {}, attempts: [] }));
    expect(res.ok && res.state.lessonsDone).toEqual([]);
    const bad = importState(JSON.stringify({ schemaVersion: 1, skills: {}, attempts: [], lessonsDone: ['a', 'a', 7, null] }));
    expect(bad.ok && bad.state.lessonsDone).toEqual(['a']);
  });
});
