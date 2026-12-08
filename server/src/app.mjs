// HTTP layer: a small JSON API, the teacher dashboard, and (optionally) the built web app.
import { createServer } from 'node:http';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { DECOY_HASH, fingerprint, hashPassword, newRecoveryCode, newSessionToken, newTemporaryPassword, normalizeRecoveryCode, verifyPassword } from './accounts.mjs';
import { cleanPassword, cleanUsername, isStudentId, isToken, toRecord, ValidationError } from './validate.mjs';

const MAX_BODY = 1_500_000; // bytes; a full state with 2,000 attempts is well under this
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon' };
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

const sha = (s) => createHash('sha256').update(s).digest();
export const hashToken = (t) => sha(t).toString('hex');
const sameSecret = (a, b) => timingSafeEqual(sha(a), sha(b));

class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

/** Requests allowed per client address. Tests pass smaller numbers. */
const LIMITS = {
  api: 240,           // any API call, per minute
  register: 300,      // new students, per hour
  adminFailures: 30,  // wrong teacher keys, per minute
  loginFailures: 20,  // wrong passwords or recovery codes from one address, per minute
  loginPerUser: 10,   // wrong passwords or recovery codes for one username, per 15 minutes
};
const QUARTER_HOUR = 15 * 60_000;
const SESSION_IDLE_DAYS = 90; // a device that has not been used for this long must sign in again
/** What a record's token column holds when the student signs in with an account. No token hashes to it. */
const ACCOUNT_OWNED = 'account';

/** Fixed-window limiter, per client address and bucket. Enough to blunt guessing and floods on a small server. */
function limiter() {
  const hits = new Map();
  const live = (key, windowMs, now) => { const h = hits.get(key); return h && now - h.start < windowMs ? h : null; };
  return {
    /** Counts one request and says whether it is still within the limit. */
    take(key, max, windowMs = 60_000, now = Date.now()) {
      const h = live(key, windowMs, now);
      if (!h) { hits.set(key, { start: now, n: 1 }); if (hits.size > 20_000) hits.clear(); return max >= 1; }
      h.n += 1;
      return h.n <= max;
    },
    /** True when the limit is already used up. Does not count as a request. */
    spent(key, max, windowMs = 60_000, now = Date.now()) {
      const h = live(key, windowMs, now);
      return !!h && h.n >= max;
    },
  };
}

const DRAIN_LIMIT = MAX_BODY * 6; // past this an oversized upload is cut off instead of read to the end

/**
 * Reads a JSON body. An oversized body is still read (and thrown away) up to DRAIN_LIMIT so the
 * client receives the 413 answer; closing the socket mid-upload would look like a network failure.
 */
function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return Promise.reject(new HttpError(415, 'Send JSON.'));
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= MAX_BODY) chunks.push(c);
      else { chunks.length = 0; if (size > DRAIN_LIMIT) req.destroy(); }
    });
    req.on('end', () => {
      if (size > MAX_BODY) return reject(new HttpError(413, 'Request is too large.'));
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'Body is not valid JSON.')); }
    });
    req.on('error', () => reject(new HttpError(400, 'Request was cut off.')));
    req.on('close', () => reject(new HttpError(400, 'Request was cut off.')));
  });
}

/** When a request is refused before its body was read, read and discard the rest so the answer arrives. */
function drain(req) {
  if (req.complete || req.destroyed) return;
  let size = 0;
  req.on('data', (c) => { size += c.length; if (size > DRAIN_LIMIT) req.destroy(); });
  req.resume();
}

const bearer = (req) => /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';

/**
 * @param {{ db: ReturnType<import('./db.mjs').openDb>, adminKey: string, publicDir: string, appDir?: string, maxStudents?: number,
 *   trustProxy?: number, requireLogin?: boolean, limits?: Partial<typeof LIMITS> }} opts
 *   trustProxy is the number of reverse proxies in front of this server. 0 (the default) means clients connect directly.
 *   requireLogin turns on accounts: students sign in with a username and password, and progress is saved to the account.
 */
export function createApp({ db, adminKey, publicDir, appDir, maxStudents = 5000, trustProxy = 0, requireLogin = false, limits: custom = {} }) {
  const limits = { ...LIMITS, ...custom };
  const rate = limiter();

  /**
   * The address a request really came from. Each trusted proxy appends the address it saw to
   * X-Forwarded-For, so with N proxies the client is the Nth entry from the end. Anything further
   * left was supplied by the client and is ignored. Without a trusted proxy the header is ignored entirely.
   */
  function clientAddress(req) {
    const direct = req.socket.remoteAddress ?? 'unknown';
    if (!trustProxy) return direct;
    const chain = String(req.headers['x-forwarded-for'] ?? '').split(',').map((v) => v.trim()).filter(Boolean);
    return chain.length >= trustProxy ? chain[chain.length - trustProxy].slice(0, 64) : direct;
  }

  /** The host names this request may legitimately claim: its own Host and, behind a trusted proxy, the one the proxy received. */
  function ownHosts(req) {
    const hosts = [req.headers.host];
    if (trustProxy) hosts.push(String(req.headers['x-forwarded-host'] ?? '').split(',')[0].trim());
    return hosts.filter(Boolean);
  }

  function send(res, status, body, headers = {}) {
    const json = body !== undefined && typeof body !== 'string' && !Buffer.isBuffer(body);
    const data = json ? JSON.stringify(body) : body ?? '';
    res.writeHead(status, { ...SECURITY, ...(json ? { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } : {}), ...headers });
    res.end(data);
  }

  async function sendFile(res, root, rel) {
    const full = normalize(join(root, rel));
    if (full !== root && !full.startsWith(root + sep)) throw new HttpError(404, 'Not found.');
    let data;
    try { data = await readFile(full); } catch { throw new HttpError(404, 'Not found.'); }
    send(res, 200, data, { 'Content-Type': TYPES[extname(full)] ?? 'application/octet-stream', 'Cache-Control': rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
  }

  /**
   * Student routes. There are two ways to be allowed in:
   *   - a session token, issued when a student signs in to their account;
   *   - a device token, made by the app itself when a student turns on sharing without an account.
   * A record that belongs to an account can only be reached with one of that account's sessions.
   */
  function authStudent(req, id) {
    const token = bearer(req);
    if (!isStudentId(id) || !isToken(token)) throw new HttpError(401, 'Missing or malformed credentials.');
    const hash = hashToken(token);
    const session = db.session(hash);
    if (session) {
      if (session.student_id !== id) throw new HttpError(403, 'Not allowed.');
      keepAlive(hash, session);
      return { owner: ACCOUNT_OWNED, exists: db.tokenHash(id) !== null };
    }
    if (db.accountOf(id)) throw new HttpError(403, 'Not allowed.');
    if (requireLogin) throw new HttpError(401, 'Sign in to save your progress.');
    const stored = db.tokenHash(id);
    // Ids are random UUIDs, so they cannot be guessed; a wrong token for a real id is refused.
    if (stored !== null && !sameSecret(hash, stored)) throw new HttpError(403, 'Not allowed.');
    return { owner: hash, exists: stored !== null };
  }

  /** Account routes: the bearer token must be a live session. */
  function authSession(req) {
    const token = bearer(req);
    const hash = isToken(token) ? hashToken(token) : '';
    const session = hash ? db.session(hash) : null;
    if (!session) throw new HttpError(401, 'Sign in again.');
    keepAlive(hash, session);
    return { studentId: session.student_id, hash };
  }

  /** Notes that a session is still in use, at most once an hour so a busy student does not cause a write per request. */
  function keepAlive(hash, session, now = new Date()) {
    if (now.getTime() - Date.parse(session.last_used) > 3_600_000) db.touchSession(hash, now.toISOString());
  }

  function openSession(studentId, now) {
    const token = newSessionToken();
    db.addSession(hashToken(token), studentId, now);
    return { id: studentId, token };
  }

  /** Guessing is slowed down two ways: by the address it comes from, and by the username it is aimed at. */
  const guessKeys = (ip, username) => [[`login-ip:${ip}`, limits.loginFailures, 60_000], [`login-user:${username}`, limits.loginPerUser, QUARTER_HOUR]];
  function refuseIfGuessing(ip, username) {
    if (guessKeys(ip, username).some(([key, max, window]) => rate.spent(key, max, window))) throw new HttpError(429, 'Too many wrong tries. Wait a few minutes and try again.');
  }
  const countWrongGuess = (ip, username) => { for (const [key, max, window] of guessKeys(ip, username)) rate.take(key, max, window); };
  const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

  /** Sign-in, sign-up and everything else about accounts. Only exists when the server was started with login on. */
  async function accountRoute(req, res, path, method, ip) {
    if (!requireLogin) throw new HttpError(404, 'Not found.');
    const now = new Date().toISOString();

    if (path === '/api/auth/account' && method === 'DELETE') {
      const { studentId } = authSession(req);
      db.remove(studentId);
      return send(res, 200, { ok: true });
    }
    if (method !== 'POST') throw new HttpError(405, 'Method not allowed.');

    if (path === '/api/auth/logout') {
      db.dropSession(authSession(req).hash);
      return send(res, 200, { ok: true });
    }

    const body = await readJson(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError('Body must be an object.');

    if (path === '/api/auth/register') {
      if (!rate.take(`register:${ip}`, limits.register, 3_600_000)) throw new HttpError(429, 'Too many new accounts from this address.');
      const username = cleanUsername(body.username);
      const password = cleanPassword(body.password, username);
      if (db.countAccounts() >= maxStudents) throw new HttpError(507, 'This server is full.');
      const studentId = randomUUID();
      const recoveryCode = newRecoveryCode();
      const created = db.createAccount({ username, studentId, passwordHash: await hashPassword(password), recoveryHash: fingerprint(normalizeRecoveryCode(recoveryCode)), now });
      if (!created) throw new HttpError(409, 'That username is taken. Try another.');
      return send(res, 201, { ...openSession(studentId, now), username, recoveryCode });
    }

    if (path === '/api/auth/login') {
      const username = text(body.username, 64).trim().toLowerCase();
      refuseIfGuessing(ip, username);
      const account = db.account(username);
      // The password is always checked, against a decoy when there is no such account, so both cases take the same time.
      const right = await verifyPassword(text(body.password, 256), account?.password_hash ?? DECOY_HASH);
      if (!account || !right) { countWrongGuess(ip, username); throw new HttpError(401, 'Wrong username or password.'); }
      db.pruneSessions(new Date(Date.now() - SESSION_IDLE_DAYS * 86_400_000).toISOString());
      return send(res, 200, { ...openSession(account.student_id, now), username });
    }

    if (path === '/api/auth/recover') {
      const username = text(body.username, 64).trim().toLowerCase();
      refuseIfGuessing(ip, username);
      const account = db.account(username);
      const code = normalizeRecoveryCode(text(body.recoveryCode, 64));
      const right = sameSecret(fingerprint(code), account?.recovery_hash ?? fingerprint('no such account'));
      if (!account || !right) { countWrongGuess(ip, username); throw new HttpError(401, 'That username and recovery code do not match.'); }
      const password = cleanPassword(body.newPassword, username);
      // A recovery code works once. The student is signed out everywhere and given a new code.
      const recoveryCode = newRecoveryCode();
      db.setPassword(account.student_id, await hashPassword(password), now);
      db.setRecovery(account.student_id, fingerprint(normalizeRecoveryCode(recoveryCode)), now);
      db.dropSessions(account.student_id);
      return send(res, 200, { ...openSession(account.student_id, now), username, recoveryCode });
    }

    if (path === '/api/auth/password') {
      const { studentId, hash } = authSession(req);
      const account = db.accountOf(studentId);
      if (!account) throw new HttpError(401, 'Sign in again.');
      refuseIfGuessing(ip, account.username);
      if (!(await verifyPassword(text(body.currentPassword, 256), account.password_hash))) { countWrongGuess(ip, account.username); throw new HttpError(401, 'Your current password is not right.'); }
      db.setPassword(studentId, await hashPassword(cleanPassword(body.newPassword, account.username)), now);
      db.dropSessions(studentId, hash); // other devices must sign in again; this one stays signed in
      return send(res, 200, { ok: true });
    }

    throw new HttpError(404, 'Not found.');
  }

  /** Only wrong keys count against the limit, so a teacher working through a class is never slowed down. */
  function authAdmin(req, ip) {
    if (rate.spent(`admin-fail:${ip}`, limits.adminFailures)) throw new HttpError(429, 'Too many wrong keys. Wait a minute.');
    const key = bearer(req);
    if (!key || !sameSecret(key, adminKey)) {
      rate.take(`admin-fail:${ip}`, limits.adminFailures);
      throw new HttpError(401, 'Wrong teacher key.');
    }
  }

  async function route(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;
    const ip = clientAddress(req);
    const method = req.method ?? 'GET';

    if (path.startsWith('/api/')) {
      if (!rate.take(`api:${ip}`, limits.api)) throw new HttpError(429, 'Too many requests. Wait a minute.');
      // State-changing requests must come from this site's own pages (or a non-browser client).
      const origin = req.headers.origin;
      if (origin && method !== 'GET' && !ownHosts(req).includes(new URL(origin).host)) throw new HttpError(403, 'Cross-site requests are not allowed.');

      if (path === '/api/health' && method === 'GET') return send(res, 200, { ok: true, name: 'sat-ascend-server', version: 1, login: requireLogin });
      if (path.startsWith('/api/auth/')) return accountRoute(req, res, path, method, ip);

      const student = /^\/api\/students\/([^/]+)$/.exec(path);
      if (student) {
        const id = student[1];
        if (method === 'PUT') {
          const { owner, exists } = authStudent(req, id);
          if (!exists) {
            if (!rate.take(`register:${ip}`, limits.register, 3_600_000)) throw new HttpError(429, 'Too many new students from this address.');
            if (db.count() >= maxStudents) throw new HttpError(507, 'This server is full.');
          }
          const record = toRecord(id, owner, await readJson(req));
          db.save(record);
          return send(res, exists ? 200 : 201, { ok: true, updatedAt: record.student.now });
        }
        if (method === 'GET') {
          const { exists } = authStudent(req, id);
          const row = exists ? db.state(id) : null;
          if (!row) throw new HttpError(404, 'No progress is stored for this code.');
          return send(res, 200, { state: JSON.parse(row.state_json), updatedAt: row.updated_at });
        }
        if (method === 'DELETE') {
          const { exists } = authStudent(req, id);
          if (exists) db.removeProgress(id); // an account, if there is one, is deleted through /api/auth/account
          return send(res, 200, { ok: true, deleted: exists });
        }
        throw new HttpError(405, 'Method not allowed.');
      }

      if (path === '/api/admin/students' && method === 'GET') {
        authAdmin(req, ip);
        return send(res, 200, { students: db.list(maxStudents) });
      }
      // A teacher can give a student who is locked out a temporary password. It is shown once and never stored in the clear.
      const adminPassword = /^\/api\/admin\/students\/([^/]+)\/password$/.exec(path);
      if (adminPassword) {
        authAdmin(req, ip);
        if (method !== 'POST') throw new HttpError(405, 'Method not allowed.');
        const account = isStudentId(adminPassword[1]) ? db.accountOf(adminPassword[1]) : null;
        if (!account) throw new HttpError(404, 'This student does not have an account.');
        const temporaryPassword = newTemporaryPassword();
        db.setPassword(account.student_id, await hashPassword(temporaryPassword), new Date().toISOString());
        db.dropSessions(account.student_id);
        return send(res, 200, { username: account.username, temporaryPassword });
      }
      const adminOne = /^\/api\/admin\/students\/([^/]+)$/.exec(path);
      if (adminOne) {
        authAdmin(req, ip);
        if (!isStudentId(adminOne[1])) throw new HttpError(404, 'Not found.');
        if (method === 'GET') {
          const detail = db.detail(adminOne[1]);
          if (!detail) throw new HttpError(404, 'Not found.');
          return send(res, 200, detail);
        }
        if (method === 'DELETE') return send(res, 200, { ok: true, deleted: db.remove(adminOne[1]) });
        throw new HttpError(405, 'Method not allowed.');
      }
      throw new HttpError(404, 'Not found.');
    }

    if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
    if (path === '/admin' || path === '/admin/') return sendFile(res, publicDir, 'admin.html');
    if (path.startsWith('/admin/')) return sendFile(res, publicDir, decodeURIComponent(path.slice('/admin/'.length)));
    if (appDir) return sendFile(res, appDir, path === '/' ? 'index.html' : decodeURIComponent(path.slice(1)));
    throw new HttpError(404, 'Not found.');
  }

  return createServer((req, res) => {
    route(req, res).catch((e) => {
      if (res.headersSent) return res.end();
      drain(req);
      if (e instanceof ValidationError) return send(res, 422, { error: e.message });
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      if (e instanceof URIError || e?.code === 'ERR_INVALID_URL') return send(res, 400, { error: 'Bad request.' });
      console.error(e); // details stay in the server log, never in the response
      send(res, 500, { error: 'Something went wrong on the server.' });
    });
  });
}
