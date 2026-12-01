// SQLite storage. Uses node:sqlite, which ships with Node.js, so there is nothing to install.
// Every statement is prepared with bound parameters; no SQL is ever built from request text.
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS students (
  id                 TEXT PRIMARY KEY,
  token_hash         TEXT NOT NULL,
  nickname           TEXT NOT NULL,
  grade              INTEGER NOT NULL,
  target_score       INTEGER NOT NULL,
  test_date          TEXT,
  unlocked_stage     INTEGER NOT NULL,
  est_total          INTEGER,
  est_rw             INTEGER,
  est_math           INTEGER,
  questions_answered INTEGER NOT NULL DEFAULT 0,
  questions_correct  INTEGER NOT NULL DEFAULT 0,
  minutes_total      REAL    NOT NULL DEFAULT 0,
  streak_days        INTEGER NOT NULL DEFAULT 0,
  skills_mastered    INTEGER NOT NULL DEFAULT 0,
  badges_earned      INTEGER NOT NULL DEFAULT 0,
  reviews_due        INTEGER NOT NULL DEFAULT 0,
  last_active        TEXT,
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  state_json         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skill_progress (
  student_id     TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  skill_id       TEXT NOT NULL,
  skill_name     TEXT,
  rating         INTEGER NOT NULL,
  attempts       INTEGER NOT NULL,
  correct        INTEGER NOT NULL,
  last_practiced TEXT,
  PRIMARY KEY (student_id, skill_id)
);

CREATE TABLE IF NOT EXISTS test_results (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  test_id    TEXT NOT NULL,
  kind       TEXT NOT NULL,
  stage      INTEGER,
  correct    INTEGER NOT NULL,
  total      INTEGER NOT NULL,
  scaled     INTEGER,
  passed     INTEGER,
  route      TEXT,
  taken_at   TEXT NOT NULL,
  PRIMARY KEY (student_id, test_id)
);

CREATE TABLE IF NOT EXISTS daily_study (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  day        TEXT NOT NULL,
  minutes    REAL NOT NULL,
  PRIMARY KEY (student_id, day)
);

CREATE INDEX IF NOT EXISTS idx_students_last_active ON students(last_active);

-- Sign-in. An account can exist before its student has any progress, so neither table refers to students.
CREATE TABLE IF NOT EXISTS accounts (
  username      TEXT PRIMARY KEY,
  student_id    TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  recovery_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_used  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_student ON sessions(student_id);
`;

const STUDENT_COLUMNS = `id, nickname, grade, target_score, test_date, unlocked_stage, est_total, est_rw, est_math,
  questions_answered, questions_correct, minutes_total, streak_days, skills_mastered, badges_earned, reviews_due,
  last_active, created_at, updated_at`;

const TEACHER_COLUMNS = `${STUDENT_COLUMNS.split(',').map((c) => `s.${c.trim()}`).join(', ')}, a.username`;

export function openDb(file) {
  const db = new DatabaseSync(file);
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);

  const q = {
    tokenHash: db.prepare('SELECT token_hash FROM students WHERE id = ?'),
    upsert: db.prepare(`
      INSERT INTO students (id, token_hash, nickname, grade, target_score, test_date, unlocked_stage, est_total, est_rw, est_math,
        questions_answered, questions_correct, minutes_total, streak_days, skills_mastered, badges_earned, reviews_due,
        last_active, created_at, updated_at, state_json)
      VALUES (:id, :token_hash, :nickname, :grade, :target_score, :test_date, :unlocked_stage, :est_total, :est_rw, :est_math,
        :questions_answered, :questions_correct, :minutes_total, :streak_days, :skills_mastered, :badges_earned, :reviews_due,
        :last_active, :now, :now, :state_json)
      ON CONFLICT(id) DO UPDATE SET
        nickname = excluded.nickname, grade = excluded.grade, target_score = excluded.target_score, test_date = excluded.test_date,
        unlocked_stage = excluded.unlocked_stage, est_total = excluded.est_total, est_rw = excluded.est_rw, est_math = excluded.est_math,
        questions_answered = excluded.questions_answered, questions_correct = excluded.questions_correct,
        minutes_total = excluded.minutes_total, streak_days = excluded.streak_days, skills_mastered = excluded.skills_mastered,
        badges_earned = excluded.badges_earned, reviews_due = excluded.reviews_due, last_active = excluded.last_active,
        updated_at = excluded.updated_at, state_json = excluded.state_json`),
    clearSkills: db.prepare('DELETE FROM skill_progress WHERE student_id = ?'),
    addSkill: db.prepare('INSERT INTO skill_progress (student_id, skill_id, skill_name, rating, attempts, correct, last_practiced) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    clearTests: db.prepare('DELETE FROM test_results WHERE student_id = ?'),
    addTest: db.prepare('INSERT OR REPLACE INTO test_results (student_id, test_id, kind, stage, correct, total, scaled, passed, route, taken_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'),
    clearDays: db.prepare('DELETE FROM daily_study WHERE student_id = ?'),
    addDay: db.prepare('INSERT OR REPLACE INTO daily_study (student_id, day, minutes) VALUES (?, ?, ?)'),
    state: db.prepare('SELECT state_json, updated_at FROM students WHERE id = ?'),
    remove: db.prepare('DELETE FROM students WHERE id = ?'),
    // The teacher sees the username beside the nickname. Password and recovery hashes are never selected here.
    list: db.prepare(`SELECT ${TEACHER_COLUMNS} FROM students s LEFT JOIN accounts a ON a.student_id = s.id ORDER BY COALESCE(s.last_active, s.updated_at) DESC LIMIT ?`),
    one: db.prepare(`SELECT ${TEACHER_COLUMNS} FROM students s LEFT JOIN accounts a ON a.student_id = s.id WHERE s.id = ?`),
    addAccount: db.prepare('INSERT OR IGNORE INTO accounts (username, student_id, password_hash, recovery_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'),
    account: db.prepare('SELECT username, student_id, password_hash, recovery_hash FROM accounts WHERE username = ?'),
    accountOf: db.prepare('SELECT username, student_id, password_hash, recovery_hash FROM accounts WHERE student_id = ?'),
    setPassword: db.prepare('UPDATE accounts SET password_hash = ?, updated_at = ? WHERE student_id = ?'),
    setRecovery: db.prepare('UPDATE accounts SET recovery_hash = ?, updated_at = ? WHERE student_id = ?'),
    removeAccount: db.prepare('DELETE FROM accounts WHERE student_id = ?'),
    countAccounts: db.prepare('SELECT COUNT(*) AS n FROM accounts'),
    addSession: db.prepare('INSERT INTO sessions (token_hash, student_id, created_at, last_used) VALUES (?, ?, ?, ?)'),
    session: db.prepare('SELECT student_id, last_used FROM sessions WHERE token_hash = ?'),
    touchSession: db.prepare('UPDATE sessions SET last_used = ? WHERE token_hash = ?'),
    dropSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    dropSessions: db.prepare('DELETE FROM sessions WHERE student_id = ? AND token_hash <> ?'),
    trimSessions: db.prepare('DELETE FROM sessions WHERE student_id = ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE student_id = ? ORDER BY last_used DESC LIMIT ?)'),
    pruneSessions: db.prepare('DELETE FROM sessions WHERE last_used < ?'),
    skills: db.prepare('SELECT skill_id, skill_name, rating, attempts, correct, last_practiced FROM skill_progress WHERE student_id = ? ORDER BY skill_id'),
    tests: db.prepare('SELECT test_id, kind, stage, correct, total, scaled, passed, route, taken_at FROM test_results WHERE student_id = ? ORDER BY taken_at DESC LIMIT 200'),
    days: db.prepare('SELECT day, minutes FROM daily_study WHERE student_id = ? ORDER BY day DESC LIMIT 60'),
    count: db.prepare('SELECT COUNT(*) AS n FROM students'),
  };

  return {
    tokenHash: (id) => q.tokenHash.get(id)?.token_hash ?? null,
    count: () => q.count.get().n,

    /** Replaces everything stored for one student in a single transaction. */
    save(record) {
      db.exec('BEGIN IMMEDIATE');
      try {
        q.upsert.run(record.student);
        const id = record.student.id;
        q.clearSkills.run(id);
        for (const s of record.skills) q.addSkill.run(id, s.skill_id, s.skill_name, s.rating, s.attempts, s.correct, s.last_practiced);
        q.clearTests.run(id);
        for (const t of record.tests) q.addTest.run(id, t.test_id, t.kind, t.stage, t.correct, t.total, t.scaled, t.passed, t.route, t.taken_at);
        q.clearDays.run(id);
        for (const d of record.days) q.addDay.run(id, d.day, d.minutes);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },

    state: (id) => q.state.get(id) ?? null,
    /** Deletes a student's progress and keeps their account, if they have one. */
    removeProgress: (id) => q.remove.run(id).changes > 0,
    /** Deletes everything held for a student: progress, account and every signed-in session. */
    remove(id) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const gone = q.remove.run(id).changes + q.removeAccount.run(id).changes;
        q.dropSessions.run(id, '');
        db.exec('COMMIT');
        return gone > 0;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },

    // ---------- accounts ----------
    /** Returns false when the username is already taken. */
    createAccount: ({ username, studentId, passwordHash, recoveryHash, now }) => q.addAccount.run(username, studentId, passwordHash, recoveryHash, now, now).changes > 0,
    account: (username) => q.account.get(username) ?? null,
    accountOf: (studentId) => q.accountOf.get(studentId) ?? null,
    setPassword: (studentId, passwordHash, now) => { q.setPassword.run(passwordHash, now, studentId); },
    setRecovery: (studentId, recoveryHash, now) => { q.setRecovery.run(recoveryHash, now, studentId); },
    countAccounts: () => q.countAccounts.get().n,

    // ---------- sessions: one per signed-in device ----------
    /** Adds a session and keeps only the `keep` most recently used for that student. */
    addSession(tokenHash, studentId, now, keep = 10) {
      q.addSession.run(tokenHash, studentId, now, now);
      q.trimSessions.run(studentId, studentId, keep);
    },
    session: (tokenHash) => q.session.get(tokenHash) ?? null,
    touchSession: (tokenHash, now) => { q.touchSession.run(now, tokenHash); },
    dropSession: (tokenHash) => { q.dropSession.run(tokenHash); },
    /** Signs a student out everywhere, except on the device whose session is `exceptHash`. */
    dropSessions: (studentId, exceptHash = '') => { q.dropSessions.run(studentId, exceptHash); },
    /** Removes sessions that have not been used since `before`. */
    pruneSessions: (before) => q.pruneSessions.run(before).changes,
    /** Every student, most recently active first. `limit` matches the server's cap on students, so none is ever hidden. */
    list: (limit = 5000) => q.list.all(limit),
    detail(id) {
      const student = q.one.get(id);
      if (!student) return null;
      return { student, skills: q.skills.all(id), tests: q.tests.all(id), days: q.days.all(id) };
    },
    close: () => db.close(),
  };
}
