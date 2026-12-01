// HTTP layer: a small JSON API, the teacher dashboard, and (optionally) the built web app.
import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { isStudentId, isToken, toRecord, ValidationError } from './validate.mjs';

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
};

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
 *   trustProxy?: number, limits?: Partial<typeof LIMITS> }} opts
 *   trustProxy is the number of reverse proxies in front of this server. 0 (the default) means clients connect directly.
 */
export function createApp({ db, adminKey, publicDir, appDir, maxStudents = 5000, trustProxy = 0, limits: custom = {} }) {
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

  /** Student routes: the bearer token must match the one stored when the record was created. */
  function authStudent(req, id) {
    const token = bearer(req);
    if (!isStudentId(id) || !isToken(token)) throw new HttpError(401, 'Missing or malformed credentials.');
    const stored = db.tokenHash(id);
    // Ids are random UUIDs, so they cannot be guessed; a wrong token for a real id is refused.
    if (stored !== null && !sameSecret(hashToken(token), stored)) throw new HttpError(403, 'Not allowed.');
    return { token, exists: stored !== null };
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

      if (path === '/api/health' && method === 'GET') return send(res, 200, { ok: true, name: 'sat-ascend-server', version: 1 });

      const student = /^\/api\/students\/([^/]+)$/.exec(path);
      if (student) {
        const id = student[1];
        if (method === 'PUT') {
          const { token, exists } = authStudent(req, id);
          if (!exists) {
            if (!rate.take(`register:${ip}`, limits.register, 3_600_000)) throw new HttpError(429, 'Too many new students from this address.');
            if (db.count() >= maxStudents) throw new HttpError(507, 'This server is full.');
          }
          const record = toRecord(id, hashToken(token), await readJson(req));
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
          if (exists) db.remove(id);
          return send(res, 200, { ok: true, deleted: exists });
        }
        throw new HttpError(405, 'Method not allowed.');
      }

      if (path === '/api/admin/students' && method === 'GET') {
        authAdmin(req, ip);
        return send(res, 200, { students: db.list(maxStudents) });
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
