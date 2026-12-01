// Render smoke tests: every screen must render to HTML without throwing.
// Runs in Node with minimal browser stubs (server rendering does not run effects).
import { beforeEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { QUESTIONS } from '../src/content';
import { recordAnswer, recordTest } from '../src/core/session';
import { defaultState } from '../src/core/storage';
import type { AppState } from '../src/core/types';

const store = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
g.window = { location: { hash: '' }, addEventListener() {}, removeEventListener() {}, scrollTo() {} };

function seed(tourSeen = true): AppState {
  let s: AppState = { ...defaultState(), profile: { nickname: 'MathFox', grade: 11, targetScore: 1500, dailyMinutes: 30, createdAt: new Date().toISOString() } };
  s = { ...s, settings: { ...s.settings, tourSeen } };
  for (const q of QUESTIONS.slice(0, 14)) s = recordAnswer(s, { question: q, correct: q.difficulty < 3, hintsUsed: 0, seconds: 40 });
  return recordTest(s, { kind: 'checkpoint', stage: 1, correct: 9, total: 10, passed: true });
}

/** What the device already knows about the server beside the app. `unknown` is a first visit. */
type Server = 'none' | 'login' | 'unknown';
const IDENTITY = { id: '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90', token: 'ab'.repeat(32) };

async function render(hash: string, state: AppState | null, server: Server = 'none', signedInAs?: string, extra: Record<string, string> = {}) {
  store.clear();
  if (state) store.set('sat-ascend:state', JSON.stringify(state));
  if (server !== 'unknown') store.set('sat-ascend:server', JSON.stringify({ available: server === 'login', login: server === 'login' }));
  if (signedInAs) { store.set('sat-ascend:account', JSON.stringify({ username: signedInAs })); store.set('sat-ascend:sync', JSON.stringify(IDENTITY)); }
  for (const [key, value] of Object.entries(extra)) store.set(key, value);
  (g.window as { location: { hash: string } }).location.hash = hash;
  const { AppProvider } = await import('../src/ui/store');
  const { App } = await import('../src/ui/App');
  return renderToString(createElement(AppProvider, null, createElement(App)));
}

describe('screens render', () => {
  beforeEach(() => store.clear());

  it('onboarding when there is no profile', async () => {
    expect(await render('', null)).toContain('Set up your climb');
  });
  it('home leads with one start button and a pacing note', async () => {
    const html = await render('#/home', seed());
    expect(html).toContain('start-btn');
    expect(html).toContain('Grade 11');
    expect(html).not.toContain('How SAT Ascend works');
  });
  it('home shows the walkthrough on first run only', async () => {
    expect(await render('#/home', seed(false))).toContain('How SAT Ascend works');
  });
  it('course, practice, tests, settings', async () => {
    expect(await render('#/course', seed())).toContain('Course map');
    expect(await render('#/practice-hub', seed())).toContain('Spaced review');
    expect(await render('#/tests', seed())).toContain('History');
    const settings = await render('#/settings', seed());
    expect(settings).toContain('Import progress');
    expect(settings).toContain('Larger text');
    expect(settings).toContain('Share progress');
    for (const name of ['Trail', 'Ocean', 'Forest', 'Berry', 'Sunrise', 'Cotton candy', 'Unicorn', 'Superhero', 'Robot lab', 'Night hike', 'Outer space', 'Arcade']) expect(settings).toContain(name);
  });
  it('no score is shown, on Home or on Progress, until there are enough answers', async () => {
    const fresh: AppState = { ...defaultState(), profile: { nickname: 'MathFox', grade: 9, targetScore: 1500, dailyMinutes: 30, createdAt: new Date().toISOString() }, settings: { ...defaultState().settings, tourSeen: true } };
    for (const hash of ['#/home', '#/progress']) {
      const html = await render(hash, fresh);
      expect(html, hash).toContain('to unlock your score estimate');
      expect(html, hash).not.toContain('Estimated 5');
    }
    expect(await render('#/progress', seed())).toContain('Estimated');
  });
  it('progress lists badges, with earned ones unlocked', async () => {
    const html = await render('#/progress', seed());
    expect(html).toContain('Badges');
    expect(html).toContain('Stage 1 cleared');
    expect(html).toContain('badge earned');
  });
  it('a lesson opens on step 1 of 6', async () => {
    const html = await render('#/lesson/m-lin-eq', seed());
    expect(html).toContain('Linear Equations in One Variable');
    expect(html).toMatch(/Step <!-- -->1<!-- --> of <!-- -->6|Step 1 of 6/);
  });
  it('the courses portal lists priority subjects and all eight courses', async () => {
    const html = await render('#/courses', seed());
    expect(html).toContain('Your priority subjects');
    for (const name of ['Algebra', 'Advanced Math', 'Craft &amp; Structure', 'Standard English Conventions']) expect(html).toContain(name);
    expect((html.match(/course-card/g) ?? []).length).toBe(11); // 3 priority cards + 8 courses
  });
  it('a subject course shows its modules, with later stages locked', async () => {
    const html = await render('#/courses/algebra', seed());
    expect(html).toContain('Linear Equations in One Variable');
    expect(html).toContain('Start mixed practice');
    expect(html).toContain('Unlocks at Stage');
    expect(await render('#/courses/nope', seed())).toContain('Course not found');
  });
  it('an unknown lesson id shows a way back', async () => {
    expect(await render('#/lesson/does-not-exist', seed())).toContain('Lesson not found');
  });
});

describe('signing in', () => {
  beforeEach(() => store.clear());

  it('a first visit waits for the server to say what it is, instead of guessing', async () => {
    const html = await render('', null, 'unknown');
    expect(html).toContain('splash');
    expect(html).not.toContain('Set up your climb');
    expect(html).not.toContain('Sign in');
  });
  it('a server that uses accounts shows the sign-in screen before anything else', async () => {
    const html = await render('#/home', seed(), 'login');
    for (const text of ['Sign in', 'Create account', 'Forgot your password?', 'Username', 'type="password"', 'autoComplete="current-password"', 'We never ask for your real name, email']) expect(html, text).toContain(text);
    expect(html).not.toContain('start-btn');          // nothing of the app is shown to someone who is not signed in
    expect(html).not.toContain('MathFox');
  });
  it('a signed-in student gets the app, with an account card in place of the sharing controls', async () => {
    expect(await render('#/home', seed(), 'login', 'mathfox')).toContain('start-btn');
    const settings = await render('#/settings', seed(), 'login', 'mathfox');
    for (const text of ['Your account', 'Signed in as', 'mathfox', 'Change my password', 'Sign out', 'Delete my account']) expect(settings, text).toContain(text);
    expect(settings).not.toContain('Share progress');
    expect(settings).not.toContain('sync code');
  });
  it('a new account goes to onboarding, which no longer asks about sharing', async () => {
    const html = await render('', null, 'login', 'mathfox');
    expect(html).toContain('Set up your climb');
    expect(html).toContain('saves your progress on this device and to your account');
    expect(html).toContain('Not you? Sign out');
    expect(html).not.toContain('Share my progress with my teacher');
  });
  it('an account record without its session is not treated as signed in', async () => {
    // The username is remembered but the session that proves it is missing, as after storage was partly cleared.
    const html = await render('#/home', seed(), 'login', undefined, { 'sat-ascend:account': JSON.stringify({ username: 'mathfox' }) });
    expect(html).toContain('Create account');
    expect(html).not.toContain('start-btn');
  });
  it('without accounts nothing changes: no sign-in screen and no account card', async () => {
    expect(await render('', null, 'none')).toContain('Set up your climb');
    const settings = await render('#/settings', seed(), 'none');
    expect(settings).not.toContain('Your account');
    expect(settings).toContain('Share progress');
  });
});

describe('question player renders', () => {
  async function player(mode: 'learn' | 'test') {
    store.clear();
    store.set('sat-ascend:state', JSON.stringify(seed()));
    store.set('sat-ascend:server', JSON.stringify({ available: false, login: false }));
    const { AppProvider } = await import('../src/ui/store');
    const { QuestionPlayer } = await import('../src/ui/components/QuestionPlayer');
    const questions = [QUESTIONS.find((q) => q.type === 'mcq')!, QUESTIONS.find((q) => q.type === 'spr')!];
    return renderToString(createElement(AppProvider, null, createElement(QuestionPlayer, { title: 'T', questions, mode, timeLimitSec: mode === 'test' ? 120 : undefined, onFinish() {}, onExit() {} })));
  }
  it('learn mode offers hints and a check button, no navigator', async () => {
    const html = await player('learn');
    expect(html).toContain('Check answer');
    expect(html).toContain('Hint');
    expect(html).not.toContain('qnav');
  });
  it('test mode offers the navigator, flagging and back, no hints', async () => {
    const html = await player('test');
    expect(html).toContain('qnav');
    expect(html).toContain('Flag for review');
    expect(html).toContain('Back');
    expect(html).not.toContain('Hint (');
  });
});
