// Everything a browser sends is untrusted. This module turns a request body into
// clean, bounded rows, or throws a ValidationError with a message safe to return.
export class ValidationError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[0-9a-f]{48,128}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[a-z0-9][a-z0-9-]{0,63}$/i;
const NICK = /^[\p{L}\p{N} _.-]{2,20}$/u;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /(\d[\s-]?){7,}/;
const TEST_KINDS = new Set(['diagnostic', 'checkpoint', 'mock-rw', 'mock-math']);
const MAX = { skills: 200, tests: 2000, days: 1500, attempts: 2000, review: 5000, firstTries: 5000 };

export const isStudentId = (v) => typeof v === 'string' && UUID.test(v);
export const isToken = (v) => typeof v === 'string' && TOKEN.test(v);

const fail = (msg) => { throw new ValidationError(msg); };
const obj = (v, name) => (v && typeof v === 'object' && !Array.isArray(v) ? v : fail(`${name} must be an object.`));
const int = (v, lo, hi, name) => (Number.isInteger(v) && v >= lo && v <= hi ? v : fail(`${name} is out of range.`));
const num = (v, lo, hi, name) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : fail(`${name} is out of range.`));
const optInt = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const isoOrNull = (v) => (typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

/** The same nickname rules the app enforces, repeated here because the server cannot trust the client. */
export function cleanNickname(raw) {
  if (typeof raw !== 'string') fail('Nickname is missing.');
  const v = raw.trim().replace(/\s+/g, ' ');
  if (!NICK.test(v) || EMAIL.test(v) || PHONE.test(v)) fail('Nickname is not allowed.');
  return v;
}

const USERNAME = /^[a-z0-9][a-z0-9._-]{2,19}$/;

/**
 * A username is how a student signs in, and it is all the server knows them by. The pattern has
 * no "@", so an email address cannot be used, and a run of digits that looks like a phone number is refused.
 */
export function cleanUsername(raw) {
  if (typeof raw !== 'string') fail('Username is missing.');
  const v = raw.trim().toLowerCase();
  if (!USERNAME.test(v)) fail('A username is 3 to 20 letters, digits, dots, hyphens or underscores, and starts with a letter or digit.');
  if (PHONE.test(v)) fail('For your privacy, do not use a phone number as your username.');
  return v;
}

/** Length is what makes a password strong, so there are no rules about symbols or capitals. */
export function cleanPassword(raw, username) {
  if (typeof raw !== 'string' || !raw) fail('Password is missing.');
  if (raw.length < 8) fail('A password needs at least 8 characters.');
  if (raw.length > 128) fail('A password can be at most 128 characters.');
  if (username && raw.toLowerCase() === username) fail('Do not use your username as your password.');
  return raw;
}

/** body = { state: AppState, summary: {...} } as sent by the app. */
export function toRecord(id, tokenHash, body, now = new Date()) {
  const b = obj(body, 'Body');
  const state = obj(b.state, 'state');
  const summary = obj(b.summary ?? {}, 'summary');
  const profile = obj(state.profile, 'state.profile');
  int(state.schemaVersion, 1, 1000, 'schemaVersion');

  const skillsIn = obj(state.skills ?? {}, 'state.skills');
  const skillIds = Object.keys(skillsIn);
  if (skillIds.length > MAX.skills) fail('Too many skills.');
  const names = summary.skillNames && typeof summary.skillNames === 'object' ? summary.skillNames : {};
  const label = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80) || null : null);
  const skills = skillIds.map((sid) => {
    if (!KEY.test(sid)) fail('Bad skill id.');
    const s = obj(skillsIn[sid], 'skill');
    const attempts = int(s.attempts, 0, 1_000_000, 'attempts');
    return { skill_id: sid, skill_name: label(names[sid]), rating: Math.round(num(s.rating, 0, 5000, 'rating')), attempts, correct: int(s.correct, 0, attempts, 'correct'), last_practiced: isoOrNull(s.lastPracticed) };
  });

  const testsIn = Array.isArray(state.tests) ? state.tests : fail('state.tests must be a list.');
  if (testsIn.length > MAX.tests) fail('Too many tests.');
  const tests = testsIn.map((t) => {
    obj(t, 'test');
    if (typeof t.id !== 'string' || t.id.length > 64 || !TEST_KINDS.has(t.kind)) fail('Bad test record.');
    const total = int(t.total, 0, 500, 'test total');
    return {
      test_id: t.id, kind: t.kind, stage: optInt(t.stage, 1, 5), correct: int(t.correct, 0, total, 'test correct'), total,
      scaled: optInt(t.scaled, 200, 800), passed: typeof t.passed === 'boolean' ? Number(t.passed) : null,
      route: t.route === 'harder' || t.route === 'easier' ? t.route : null, taken_at: isoOrNull(t.at) ?? now.toISOString(),
    };
  });

  const logIn = obj(state.studyLog ?? {}, 'state.studyLog');
  const dayKeys = Object.keys(logIn);
  if (dayKeys.length > MAX.days) fail('Study log is too long.');
  const days = dayKeys.map((day) => {
    if (!DAY.test(day)) fail('Bad study-log day.');
    return { day, minutes: num(logIn[day], 0, 1440, 'minutes') };
  });

  const attempts = Array.isArray(state.attempts) ? state.attempts : fail('state.attempts must be a list.');
  if (attempts.length > MAX.attempts) fail('Too many attempts.');
  if (Array.isArray(state.review) && state.review.length > MAX.review) fail('Review queue is too long.');
  // The app's record of each question's first answer. It is stored as sent; only its size is bounded here.
  if (state.firstTries !== undefined && Object.keys(obj(state.firstTries, 'state.firstTries')).length > MAX.firstTries) fail('First-try record is too long.');
  let lastActive = null;
  for (const a of attempts) {
    const at = isoOrNull(a?.at);
    if (at && (!lastActive || at > lastActive)) lastActive = at;
  }
  for (const t of tests) if (!lastActive || t.taken_at > lastActive) lastActive = t.taken_at;

  // Facts are counted here from the data; only figures that need the app's scoring model come from the summary.
  const student = {
    id, token_hash: tokenHash,
    nickname: cleanNickname(profile.nickname),
    grade: int(profile.grade, 9, 12, 'grade'),
    target_score: int(profile.targetScore, 400, 1600, 'targetScore'),
    test_date: typeof profile.testDate === 'string' && DAY.test(profile.testDate) ? profile.testDate : null,
    unlocked_stage: int(state.unlockedStage, 1, 5, 'unlockedStage'),
    est_total: optInt(summary.estTotal, 400, 1600), est_rw: optInt(summary.estRw, 200, 800), est_math: optInt(summary.estMath, 200, 800),
    questions_answered: skills.reduce((a, s) => a + s.attempts, 0),
    questions_correct: skills.reduce((a, s) => a + s.correct, 0),
    minutes_total: Math.round(days.reduce((a, d) => a + d.minutes, 0) * 10) / 10,
    streak_days: optInt(summary.streakDays, 0, 5000) ?? 0,
    skills_mastered: Math.min(optInt(summary.skillsMastered, 0, MAX.skills) ?? 0, skills.length),
    badges_earned: optInt(summary.badgesEarned, 0, 100) ?? 0,
    reviews_due: optInt(summary.reviewsDue, 0, MAX.review) ?? 0,
    last_active: lastActive,
    now: now.toISOString(),
    state_json: JSON.stringify(state),
  };
  return { student, skills, tests, days };
}
