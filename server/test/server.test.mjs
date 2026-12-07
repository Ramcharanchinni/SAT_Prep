import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.mjs';
import { openDb } from '../src/db.mjs';
import { cleanNickname, cleanPassword, cleanUsername, toRecord, ValidationError } from '../src/validate.mjs';
import { fingerprint as hashOf, hashPassword, newRecoveryCode, normalizeRecoveryCode, verifyPassword } from '../src/accounts.mjs';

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

// ---------- accounts: sign-up, sign-in and everything that follows ----------

/** Runs a server with login on, and gives the test helpers for talking to it as JSON. */
async function withLogin(opts, run) {
  const d = openDb(':memory:');
  const srv = createApp({ db: d, adminKey: ADMIN, publicDir, requireLogin: true, ...opts });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}`;
  const send = (method) => (path, body, token) => fetch(url + path, {
    method, body: body === undefined ? undefined : JSON.stringify(body),
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  try { await run({ post: send('POST'), put: send('PUT'), get: send('GET'), del: send('DELETE'), db: d }); } finally { srv.close(); d.close(); }
}
const PASSWORD = 'seven-clocks-ticking';
const signUp = async (api, username = 'mathfox', password = PASSWORD) => (await api.post('/api/auth/register', { username, password })).json();

test('the health check says whether login is on', async () => {
  assert.equal((await (await call('/api/health')).json()).login, false);
  await withLogin({}, async (api) => assert.equal((await (await api.get('/api/health')).json()).login, true));
});

test('account routes do not exist unless login is on', async () => {
  for (const path of ['register', 'login', 'recover', 'logout', 'password']) assert.equal((await call(`/api/auth/${path}`, { method: 'POST', body: {} })).status, 404, path);
});

test('a student can sign up, and gets an id, a session and a recovery code', async () => {
  await withLogin({}, async (api) => {
    const res = await api.post('/api/auth/register', { username: 'MathFox', password: PASSWORD });
    assert.equal(res.status, 201);
    const me = await res.json();
    assert.match(me.id, /^[0-9a-f-]{36}$/);
    assert.match(me.token, /^[0-9a-f]{64}$/);
    assert.match(me.recoveryCode, /^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/);
    assert.equal(me.username, 'mathfox', 'usernames are kept in lower case');
    // Nothing that could be used to sign in is stored as it was typed.
    const row = api.db.account('mathfox');
    assert.ok(row.password_hash.startsWith('scrypt$') && !row.password_hash.includes(PASSWORD));
    assert.ok(!JSON.stringify(row).includes(me.recoveryCode) && !JSON.stringify(row).includes(me.token));
    assert.equal(api.db.session(me.token), null, 'the session is stored by its hash, not by the token');
  });
});

test('usernames must be unique, whatever the capitals, and well formed; passwords must be long enough', async () => {
  await withLogin({}, async (api) => {
    await signUp(api);
    assert.equal((await api.post('/api/auth/register', { username: 'MATHFOX', password: PASSWORD })).status, 409);
    for (const username of ['ab', 'a'.repeat(21), 'has space', 'me@example.com', '5551234567', '-dash', '<script>']) {
      assert.equal((await api.post('/api/auth/register', { username, password: PASSWORD })).status, 422, username);
    }
    for (const password of ['short', '', 'p'.repeat(129), 'newfox12']) {
      assert.equal((await api.post('/api/auth/register', { username: 'newfox12', password })).status, 422, `password "${password.slice(0, 12)}"`);
    }
    assert.equal(api.db.countAccounts(), 1);
  });
});

test('signing in needs the right password, and a wrong username is refused the same way as a wrong password', async () => {
  await withLogin({}, async (api) => {
    const me = await signUp(api);
    const good = await api.post('/api/auth/login', { username: 'MathFox ', password: PASSWORD });
    assert.equal(good.status, 200);
    const session = await good.json();
    assert.equal(session.id, me.id);
    assert.notEqual(session.token, me.token, 'each sign-in gets its own session');
    const wrongPassword = await api.post('/api/auth/login', { username: 'mathfox', password: 'not-the-password' });
    const wrongUser = await api.post('/api/auth/login', { username: 'nobody', password: PASSWORD });
    assert.equal(wrongPassword.status, 401);
    assert.equal(wrongUser.status, 401);
    assert.deepEqual(await wrongPassword.json(), await wrongUser.json());
  });
});

test('a signed-in student can save and read their own progress, and nobody else\'s', async () => {
  await withLogin({}, async (api) => {
    const fox = await signUp(api, 'mathfox');
    const owl = await signUp(api, 'wordowl');
    const body = { state: state(), summary };
    assert.equal((await api.put(`/api/students/${fox.id}`, body, fox.token)).status, 201);
    assert.equal((await api.put(`/api/students/${fox.id}`, body, fox.token)).status, 200);
    assert.equal((await (await api.get(`/api/students/${fox.id}`, undefined, fox.token)).json()).state.profile.nickname, 'MathFox');
    assert.equal((await api.get(`/api/students/${fox.id}`, undefined, owl.token)).status, 403);
    assert.equal((await api.put(`/api/students/${fox.id}`, body, owl.token)).status, 403);
    assert.equal((await api.del(`/api/students/${fox.id}`, undefined, owl.token)).status, 403);
    // A second device signs in and sees the same progress.
    const phone = await (await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).json();
    assert.equal((await api.get(`/api/students/${phone.id}`, undefined, phone.token)).status, 200);
  });
});

test('with login on, a device token cannot save progress or take over an account\'s id', async () => {
  await withLogin({}, async (api) => {
    const fox = await signUp(api);
    const body = { state: state(), summary };
    assert.equal((await api.put(`/api/students/${randomUUID()}`, body, newToken())).status, 401, 'no account, no saving');
    assert.equal((await api.put(`/api/students/${fox.id}`, body, newToken())).status, 403, 'an account\'s id answers only to its sessions');
    await api.put(`/api/students/${fox.id}`, body, fox.token);
    assert.equal((await api.get(`/api/students/${fox.id}`, undefined, newToken())).status, 403);
  });
});

test('signing out ends that session only', async () => {
  await withLogin({}, async (api) => {
    const laptop = await signUp(api);
    const phone = await (await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).json();
    assert.equal((await api.post('/api/auth/logout', undefined, laptop.token)).status, 200);
    assert.equal((await api.put(`/api/students/${laptop.id}`, { state: state(), summary }, laptop.token)).status, 403);
    assert.equal((await api.put(`/api/students/${phone.id}`, { state: state(), summary }, phone.token)).status, 201);
    assert.equal((await api.post('/api/auth/logout', undefined, laptop.token)).status, 401, 'a spent session cannot be used again');
  });
});

test('a recovery code sets a new password once, signs out every device and is replaced', async () => {
  await withLogin({}, async (api) => {
    const me = await signUp(api);
    const typed = me.recoveryCode.toLowerCase().replace(/-/g, ' ');           // codes are copied by hand, so case and spacing do not matter
    assert.equal((await api.post('/api/auth/recover', { username: 'mathfox', recoveryCode: 'AAAAA-BBBBB-CCCCC-DDDDD', newPassword: 'brand-new-password' })).status, 401);
    assert.equal((await api.post('/api/auth/recover', { username: 'mathfox', recoveryCode: typed, newPassword: 'short' })).status, 422, 'a weak new password is refused and the code is not used up');
    const res = await api.post('/api/auth/recover', { username: 'mathfox', recoveryCode: typed, newPassword: 'brand-new-password' });
    assert.equal(res.status, 200);
    const back = await res.json();
    assert.notEqual(back.recoveryCode, me.recoveryCode);
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).status, 401, 'the old password no longer works');
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: 'brand-new-password' })).status, 200);
    assert.equal((await api.put(`/api/students/${me.id}`, { state: state(), summary }, me.token)).status, 403, 'the session from before is gone');
    assert.equal((await api.post('/api/auth/recover', { username: 'mathfox', recoveryCode: me.recoveryCode, newPassword: 'another-password' })).status, 401, 'a recovery code works once');
  });
});

test('changing a password needs the current one, and signs out other devices', async () => {
  await withLogin({}, async (api) => {
    const laptop = await signUp(api);
    const phone = await (await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).json();
    assert.equal((await api.post('/api/auth/password', { currentPassword: 'wrong-guess-here', newPassword: 'a-better-password' }, laptop.token)).status, 401);
    assert.equal((await api.post('/api/auth/password', { currentPassword: PASSWORD, newPassword: 'short' }, laptop.token)).status, 422);
    assert.equal((await api.post('/api/auth/password', { currentPassword: PASSWORD, newPassword: 'a-better-password' })).status, 401, 'not signed in');
    assert.equal((await api.post('/api/auth/password', { currentPassword: PASSWORD, newPassword: 'a-better-password' }, laptop.token)).status, 200);
    assert.equal((await api.put(`/api/students/${laptop.id}`, { state: state(), summary }, laptop.token)).status, 201, 'this device stays signed in');
    assert.equal((await api.get(`/api/students/${phone.id}`, undefined, phone.token)).status, 403, 'the other device does not');
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: 'a-better-password' })).status, 200);
  });
});

test('deleting an account removes the account, its sessions and its progress, and frees the username', async () => {
  await withLogin({}, async (api) => {
    const me = await signUp(api);
    await api.put(`/api/students/${me.id}`, { state: state(), summary }, me.token);
    assert.equal((await api.del('/api/auth/account', undefined, me.token)).status, 200);
    assert.equal(api.db.account('mathfox'), null);
    assert.equal(api.db.detail(me.id), null);
    assert.equal(api.db.session(hashOf(me.token)), null);
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).status, 401);
    assert.equal((await api.post('/api/auth/register', { username: 'mathfox', password: PASSWORD })).status, 201);
  });
});

test('a student can clear their progress and keep their account', async () => {
  await withLogin({}, async (api) => {
    const me = await signUp(api);
    await api.put(`/api/students/${me.id}`, { state: state(), summary }, me.token);
    assert.equal((await (await api.del(`/api/students/${me.id}`, undefined, me.token)).json()).deleted, true);
    assert.equal(api.db.detail(me.id), null);
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).status, 200);
  });
});

test('a teacher sees usernames, never passwords, and can issue a temporary password', async () => {
  await withLogin({}, async (api) => {
    const me = await signUp(api);
    await api.put(`/api/students/${me.id}`, { state: state(), summary }, me.token);
    const listText = await (await api.get('/api/admin/students', undefined, ADMIN)).text();
    assert.equal(JSON.parse(listText).students[0].username, 'mathfox');
    const detailText = await (await api.get(`/api/admin/students/${me.id}`, undefined, ADMIN)).text();
    for (const text of [listText, detailText]) assert.ok(!/password|recovery|scrypt|token_hash/.test(text), 'no credential leaves through the teacher API');

    assert.equal((await api.post(`/api/admin/students/${me.id}/password`, undefined, 'wrong-key-wrong-key-wrong')).status, 401);
    assert.equal((await api.post(`/api/admin/students/${randomUUID()}/password`, undefined, ADMIN)).status, 404);
    const reset = await (await api.post(`/api/admin/students/${me.id}/password`, undefined, ADMIN)).json();
    assert.equal(reset.username, 'mathfox');
    assert.ok(reset.temporaryPassword.length >= 12);
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).status, 401);
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: reset.temporaryPassword })).status, 200);
    assert.equal((await api.get(`/api/students/${me.id}`, undefined, me.token)).status, 403, 'the student was signed out everywhere');

    // Deleting a student from the dashboard deletes their account too.
    assert.equal((await (await api.del(`/api/admin/students/${me.id}`, undefined, ADMIN)).json()).deleted, true);
    assert.equal(api.db.account('mathfox'), null);
  });
});

test('guessing passwords for one username is cut off, even when the right one finally comes', async () => {
  await withLogin({ limits: { loginPerUser: 3 } }, async (api) => {
    await signUp(api, 'mathfox');
    await signUp(api, 'wordowl');
    for (let i = 0; i < 3; i++) assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: `guess-number-${i}` })).status, 401);
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).status, 429);
    assert.equal((await api.post('/api/auth/recover', { username: 'mathfox', recoveryCode: 'AAAAA-BBBBB-CCCCC-DDDDD', newPassword: 'brand-new-password' })).status, 429, 'the recovery route shares the limit');
    assert.equal((await api.post('/api/auth/login', { username: 'wordowl', password: PASSWORD })).status, 200, 'another student is not locked out');
  });
});

test('guessing from one address across many usernames is cut off too', async () => {
  await withLogin({ limits: { loginFailures: 4 } }, async (api) => {
    await signUp(api);
    for (let i = 0; i < 4; i++) assert.equal((await api.post('/api/auth/login', { username: `victim${i}`, password: 'a-common-password' })).status, 401);
    assert.equal((await api.post('/api/auth/login', { username: 'mathfox', password: PASSWORD })).status, 429);
  });
});

test('sign-up stops at the server\'s limit, and cross-site sign-in is refused', async () => {
  await withLogin({ maxStudents: 1 }, async (api) => {
    await signUp(api);
    assert.equal((await api.post('/api/auth/register', { username: 'wordowl', password: PASSWORD })).status, 507);
  });
  await withApp({ requireLogin: true }, async (get) => {
    const res = await get('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'mathfox', password: PASSWORD }), headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' } });
    assert.equal(res.status, 403);
  });
});

test('the backup command writes a complete copy of the database, including changes not yet merged into the main file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sat-backup-test-'));
  try {
    // A real database file that is still open, as it is while the server runs.
    const live = openDb(join(dir, 'sat-ascend.db'));
    const id = randomUUID();
    live.save(toRecord(id, 'a'.repeat(64), { state: state(), summary }));
    live.createAccount({ username: 'backedup', studentId: id, passwordHash: 'x', recoveryHash: 'y', now: new Date().toISOString() });
    const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'backup.mjs');
    const out = execFileSync(process.execPath, ['--no-warnings', script], { env: { ...process.env, SAT_DATA_DIR: dir }, encoding: 'utf8' });
    live.close();
    const files = readdirSync(join(dir, 'backups'));
    assert.equal(files.length, 1);
    assert.match(files[0], /^sat-ascend-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ\.db$/);
    assert.ok(out.includes(files[0]), 'the command says where the copy is');
    const copy = openDb(join(dir, 'backups', files[0]));
    assert.equal(copy.list()[0].nickname, 'MathFox');
    assert.equal(copy.account('backedup').student_id, id);
    assert.equal(copy.detail(id).skills.length, 2);
    copy.close();
    // With no database there is nothing to copy, and the command says so instead of creating an empty one.
    const empty = mkdtempSync(join(tmpdir(), 'sat-backup-empty-'));
    assert.throws(() => execFileSync(process.execPath, ['--no-warnings', script], { env: { ...process.env, SAT_DATA_DIR: empty }, stdio: 'pipe' }));
    assert.deepEqual(readdirSync(empty), []);
    rmSync(empty, { recursive: true, force: true });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the first-try record is kept with the saved state, and an oversized one is refused', async () => {
  const id = randomUUID(), token = newToken();
  const ok = await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state({ firstTries: { 'q-lin-1': 1, 'q-lin-2': 0 } }), summary } });
  assert.equal(ok.status, 201);
  assert.deepEqual((await (await call(`/api/students/${id}`, { token })).json()).state.firstTries, { 'q-lin-1': 1, 'q-lin-2': 0 });
  const huge = Object.fromEntries(Array.from({ length: 5001 }, (_, i) => [`q-${i}`, 1]));
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state({ firstTries: huge }), summary } })).status, 422);
  assert.equal((await call(`/api/students/${id}`, { method: 'PUT', token, body: { state: state({ firstTries: [1, 2] }), summary } })).status, 422);
});

test('validation helpers', () => {
  assert.equal(cleanNickname('  Math   Fox '), 'Math Fox');
  assert.throws(() => cleanNickname('<script>'), ValidationError);
  assert.throws(() => cleanNickname('555 123 4567'), ValidationError);
  assert.throws(() => toRecord(randomUUID(), 'h', { state: { ...state(), skills: { 'bad id!': { rating: 1, attempts: 1, correct: 1 } } } }), ValidationError);
  assert.throws(() => toRecord(randomUUID(), 'h', { state: { ...state(), skills: { ok: { rating: 900, attempts: 2, correct: 5 } } } }), ValidationError);
});

test('username, password and recovery-code helpers', async () => {
  assert.equal(cleanUsername('  Math.Fox_9 '), 'math.fox_9');
  assert.throws(() => cleanUsername('me@example.com'), ValidationError);
  assert.throws(() => cleanUsername(42), ValidationError);
  assert.equal(cleanPassword('long enough', 'mathfox'), 'long enough');
  assert.throws(() => cleanPassword('MathFox12', 'mathfox12'), ValidationError);
  const hash = await hashPassword('café-au-lait-please');
  assert.equal(await verifyPassword('café-au-lait-please', hash), true, 'the same password typed with a different keyboard encoding still works');
  assert.equal(await verifyPassword('cafe-au-lait-please', hash), false);
  assert.equal(await verifyPassword('anything', 'not-a-hash'), false);
  assert.notEqual(await hashPassword('same password'), await hashPassword('same password'), 'every hash has its own salt');
  const code = newRecoveryCode();
  assert.equal(normalizeRecoveryCode(code.toLowerCase().replace(/-/g, '  ')), code.replace(/-/g, ''));
});
