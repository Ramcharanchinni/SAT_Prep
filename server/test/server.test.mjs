import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.mjs';
import { openDb } from '../src/db.mjs';
import { cleanNickname, toRecord, ValidationError } from '../src/validate.mjs';

const ADMIN = 'test-teacher-key-0123456789';
const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
let server, base, db;

before(async () => {
  db = openDb(':memory:');
  server = createApp({ db, adminKey: ADMIN, publicDir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); db.close(); });

const newToken = () => randomBytes(32).toString('hex');
const state = (over = {}) => ({
  schemaVersion: 1, unlockedStage: 2,
  profile: { nickname: 'MathFox', grade: 10, targetScore: 1500, dailyMinutes: 30, createdAt: '2026-11-01T10:00:00.000Z' },
  skills: { 'm-lin-eq': { rating: 1210, attempts: 8, correct: 6, lastPracticed: '2026-11-27T10:00:00.000Z' }, 'rw-words': { rating: 950, attempts: 4, correct: 2 } },
  review: [], attempts: [{ questionId: 'q-lin-1', skillId: 'm-lin-eq', correct: true, hintsUsed: 0, seconds: 30, at: '2026-11-27T10:00:00.000Z' }],
  tests: [{ id: 'checkpoint-1', kind: 'checkpoint', stage: 1, correct: 9, total: 10, passed: true, at: '2026-11-26T10:00:00.000Z' }],
  studyLog: { '2026-11-26': 22.5, '2026-11-27': 31 }, settings: { breakEveryMinutes: 25, lateNightReminder: true }, ...over,
});
const summary = { estTotal: 1080, estRw: 520, estMath: 560, streakDays: 2, skillsMastered: 1, badgesEarned: 3, reviewsDue: 0, skillNames: { 'm-lin-eq': 'Linear Equations in One Variable' } };
const call = (path, { method = 'GET', token, body, headers = {} } = {}) => fetch(base + path, {
  method, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
});

test('health check', async () => {
  const res = await call('/api/health');
  assert.equal(res.status, 200);
  assert.equal((await res.json()).ok, true);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});

test('a student can save, read back, update and delete their progress', async () => {
  const id = randomUUID(), token = newToken();
  let res = await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state(), summary } });
  assert.equal(res.status, 201);
  res = await call(`/api/students/${id}`, { token });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).state.profile.nickname, 'MathFox');

  res = await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state({ unlockedStage: 3 }), summary } });
  assert.equal(res.status, 200);
  assert.equal(db.detail(id).student.unlocked_stage, 3);
  assert.equal(db.detail(id).skills.length, 2, 'skills are replaced, not duplicated');

  res = await call(`/api/students/${id}`, { method: 'DELETE', token });
  assert.equal((await res.json()).deleted, true);
  assert.equal((await call(`/api/students/${id}`, { token })).status, 404);
  assert.equal(db.detail(id), null);
});

test('status columns are counted from the data, not taken on trust', async () => {
  const id = randomUUID(), token = newToken();
  await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state(), summary: { ...summary, skillsMastered: 99 } } });
  const { student, skills, tests, days } = db.detail(id);
  assert.equal(student.questions_answered, 12);
  assert.equal(student.questions_correct, 8);
  assert.equal(student.minutes_total, 53.5);
  assert.equal(student.skills_mastered, 2, 'cannot exceed the number of skills practised');
  assert.equal(student.last_active, '2026-11-27T10:00:00.000Z');
  assert.equal(skills.find((s) => s.skill_id === 'm-lin-eq').skill_name, 'Linear Equations in One Variable');
  assert.equal(tests[0].passed, 1);
  assert.equal(days.length, 2);
});

test('another device cannot read, overwrite or delete a student without their token', async () => {
  const id = randomUUID(), token = newToken();
  await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state(), summary } });
  const other = newToken();
  assert.equal((await call(`/api/students/${id}`, { token: other })).status, 403);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token: other, body: { state: state({ unlockedStage: 5 }), summary } })).status, 403);
  assert.equal((await call(`/api/students/${id}`, { method: 'DELETE', token: other })).status, 403);
  assert.equal((await call(`/api/students/${id}`)).status, 401);
  assert.equal(db.detail(id).student.unlocked_stage, 2);
});

test('malformed ids, tokens and bodies are refused', async () => {
  const id = randomUUID(), token = newToken();
  assert.equal((await call('/api/students/not-a-uuid', { method: 'PUT', token, body: { state: state(), summary } })).status, 401);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token: 'short', body: { state: state(), summary } })).status, 401);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token, body: '{not json' })).status, 400);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token, body: 'x', headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state({ unlockedStage: 9 }), summary } })).status, 422);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state({ profile: { nickname: 'kid@school.org', grade: 10, targetScore: 1500 } }), summary } })).status, 422);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: { ...state(), pad: 'x'.repeat(1_600_000) }, summary } })).status, 413);
  assert.equal(db.detail(id), null, 'nothing was stored');
});

test('SQL in text fields is stored as text and harms nothing', async () => {
  const id = randomUUID(), token = newToken();
  const evil = "x'); DROP TABLE students;--";
  const res = await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state({ tests: [{ id: evil, kind: 'checkpoint', stage: 1, correct: 1, total: 10, passed: false, at: '2026-11-26T10:00:00.000Z' }] }), summary: { ...summary, skillNames: { 'm-lin-eq': evil } } } });
  assert.equal(res.status, 201);
  assert.equal(db.detail(id).tests[0].test_id, evil);
  assert.ok(db.count() >= 1);
});

test('cross-site writes are refused', async () => {
  const id = randomUUID(), token = newToken();
  const res = await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state(), summary }, headers: { Origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('the teacher list needs the teacher key and never exposes tokens or raw state', async () => {
  const id = randomUUID(), token = newToken();
  await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state(), summary } });
  assert.equal((await call('/api/admin/students')).status, 401);
  assert.equal((await call('/api/admin/students', { token: 'wrong-key-wrong-key-wrong' })).status, 401);
  assert.equal((await call('/api/admin/students', { token })).status, 401, 'a student token is not a teacher key');

  const res = await call('/api/admin/students', { token: ADMIN });
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(!text.includes('token_hash') && !text.includes('state_json'));
  const row = JSON.parse(text).students.find((s) => s.id === id);
  assert.equal(row.nickname, 'MathFox');
  assert.equal(row.est_total, 1080);

  const detail = await (await call(`/api/admin/students/${id}`, { token: ADMIN })).json();
  assert.equal(detail.skills.length, 2);
  assert.equal((await (await call(`/api/admin/students/${id}`, { method: 'DELETE', token: ADMIN })).json()).deleted, true);
  assert.equal((await call(`/api/admin/students/${id}`, { token: ADMIN })).status, 404);
});

test('the dashboard page is served and path traversal is blocked', async () => {
  const page = await call('/admin');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Teacher dashboard/);
  assert.equal((await call('/admin/admin.js')).status, 200);
  assert.equal((await call('/admin/..%2Fsrc%2Findex.mjs')).status, 404);
  assert.equal((await call('/admin/%2e%2e/%2e%2e/package.json')).status, 404);
  assert.equal((await call('/api/nope')).status, 404);
});

/** A second server with its own settings, for the tests that need tiny limits or a proxy in front. */
async function withApp(opts, run) {
  const d = openDb(':memory:');
  const srv = createApp({ db: d, adminKey: ADMIN, publicDir, ...opts });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}`;
  try { await run((path, init = {}) => fetch(url + path, init)); } finally { srv.close(); d.close(); }
}

test('only wrong teacher keys are rate limited', async () => {
  await withApp({ limits: { adminFailures: 3 } }, async (get) => {
    const key = (k) => ({ headers: { Authorization: `Bearer ${k}` } });
    for (let i = 0; i < 10; i++) assert.equal((await get('/api/admin/students', key(ADMIN))).status, 200, 'the right key is never slowed down');
    for (let i = 0; i < 3; i++) assert.equal((await get('/api/admin/students', key('wrong-key-wrong-key-wrong'))).status, 401);
    assert.equal((await get('/api/admin/students', key('wrong-key-wrong-key-wrong'))).status, 429);
    assert.equal((await get('/api/admin/students', key(ADMIN))).status, 429, 'guessing stays locked out for the rest of the minute');
  });
});

test('without a trusted proxy, forwarded headers are ignored', async () => {
  await withApp({ limits: { api: 3 } }, async (get) => {
    for (let i = 0; i < 3; i++) assert.equal((await get('/api/health', { headers: { 'X-Forwarded-For': `10.0.0.${i}` } })).status, 200);
    assert.equal((await get('/api/health', { headers: { 'X-Forwarded-For': '10.0.0.99' } })).status, 429, 'a made-up address does not earn a fresh allowance');
  });
  await withApp({}, async (get) => {
    const res = await get(`/api/students/${randomUUID()}`, { method: 'PUT', body: JSON.stringify({ state: state(), summary }),
      headers: { Authorization: `Bearer ${newToken()}`, 'Content-Type': 'application/json', Origin: 'https://class.example', 'X-Forwarded-Host': 'class.example' } });
    assert.equal(res.status, 403, 'a forwarded host name is not believed unless a proxy is trusted');
  });
});

test('behind a trusted proxy, each student has their own allowance and the public site name is accepted', async () => {
  await withApp({ trustProxy: 1, limits: { api: 3 } }, async (get) => {
    const from = (ip) => ({ headers: { 'X-Forwarded-For': `203.0.113.7, ${ip}` } }); // the proxy appends the address it saw
    for (let i = 0; i < 3; i++) assert.equal((await get('/api/health', from('10.0.0.1'))).status, 200);
    assert.equal((await get('/api/health', from('10.0.0.1'))).status, 429);
    assert.equal((await get('/api/health', from('10.0.0.2'))).status, 200, 'another student is not affected');
    // The left-hand entry is whatever the client claimed, so changing it must not help.
    assert.equal((await get('/api/health', { headers: { 'X-Forwarded-For': '198.51.100.1, 10.0.0.1' } })).status, 429);

    const put = (headers) => get(`/api/students/${randomUUID()}`, { method: 'PUT', body: JSON.stringify({ state: state(), summary }),
      headers: { Authorization: `Bearer ${newToken()}`, 'Content-Type': 'application/json', 'X-Forwarded-For': '10.0.0.3', ...headers } });
    assert.equal((await put({ Origin: 'https://class.example', 'X-Forwarded-Host': 'class.example' })).status, 201);
    assert.equal((await put({ Origin: 'https://evil.example', 'X-Forwarded-Host': 'class.example' })).status, 403);
  });
});

test('the teacher list is not cut short', async () => {
  await withApp({ maxStudents: 3 }, async (get) => {
    for (let i = 0; i < 3; i++) {
      const res = await get(`/api/students/${randomUUID()}`, { method: 'PUT', body: JSON.stringify({ state: state(), summary }), headers: { Authorization: `Bearer ${newToken()}`, 'Content-Type': 'application/json' } });
      assert.equal(res.status, 201);
    }
    const full = await get(`/api/students/${randomUUID()}`, { method: 'PUT', body: JSON.stringify({ state: state(), summary }), headers: { Authorization: `Bearer ${newToken()}`, 'Content-Type': 'application/json' } });
    assert.equal(full.status, 507);
    const list = await (await get('/api/admin/students', { headers: { Authorization: `Bearer ${ADMIN}` } })).json();
    assert.equal(list.students.length, 3);
  });
});

test('validation helpers', () => {
  assert.equal(cleanNickname('  Math   Fox '), 'Math Fox');
  assert.throws(() => cleanNickname('<script>'), ValidationError);
  assert.throws(() => cleanNickname('555 123 4567'), ValidationError);
  assert.throws(() => toRecord(randomUUID(), 'h', { state: { ...state(), skills: { 'bad id!': { rating: 1, attempts: 1, correct: 1 } } } }), ValidationError);
  assert.throws(() => toRecord(randomUUID(), 'h', { state: { ...state(), skills: { ok: { rating: 900, attempts: 2, correct: 5 } } } }), ValidationError);
});
