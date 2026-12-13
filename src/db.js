import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { normalizeText, stem } from './normalize.js';
import { PUBLIC_TERM_KEYS, canonicalSkill } from './skills.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  score      INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  -- 1 for rows written by scripts/seed.js, so the site can label example data
  demo       INTEGER NOT NULL DEFAULT 0
);

-- One row per meaningful term in the job ad of a saved report.
-- weight is how often the ad used the term, matched says whether the CV had it.
CREATE TABLE IF NOT EXISTS report_terms (
  report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  term      TEXT NOT NULL,
  -- normalised stem of the term; the public index groups on this
  term_key  TEXT NOT NULL DEFAULT '',
  weight    INTEGER NOT NULL,
  matched   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_report_terms_term ON report_terms(term);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
`;

export function openDb(file = process.env.DATABASE_FILE || 'data/fajwa.db') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

// Older databases predate the demo and term_key columns; add them instead of
// failing, and backfill the keys so the public index keeps working.
function migrate(db) {
  const reportColumns = db.prepare('PRAGMA table_info(reports)').all().map((column) => column.name);
  if (!reportColumns.includes('demo')) {
    db.exec('ALTER TABLE reports ADD COLUMN demo INTEGER NOT NULL DEFAULT 0');
  }

  const termColumns = db.prepare('PRAGMA table_info(report_terms)').all().map((column) => column.name);
  if (!termColumns.includes('term_key')) {
    db.exec("ALTER TABLE report_terms ADD COLUMN term_key TEXT NOT NULL DEFAULT ''");
    const rows = db.prepare("SELECT rowid, term FROM report_terms WHERE term_key = ''").all();
    const update = db.prepare('UPDATE report_terms SET term_key = ? WHERE rowid = ?');
    for (const row of rows) update.run(stem(normalizeText(row.term)), row.rowid);
  }
}

const now = () => new Date().toISOString();

export function createUser(db, { email, name, passwordHash }) {
  const info = db
    .prepare('INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)')
    .run(email.trim().toLowerCase(), name.trim(), passwordHash, now());
  return Number(info.lastInsertRowid);
}

export function findUserByEmail(db, email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase());
}

export function findUserById(db, id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

export function createSession(db, userId, token, ttlDays = 30) {
  const expires = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
    token,
    userId,
    now(),
    expires
  );
  return expires;
}

export function findSessionUser(db, token) {
  const row = db
    .prepare(
      `SELECT users.* FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token = ? AND sessions.expires_at > ?`
    )
    .get(token, now());
  return row ?? null;
}

export function deleteSession(db, token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function deleteExpiredSessions(db) {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now());
}

export function saveReport(db, userId, { title, score, terms, demo = false }) {
  const insert = db.prepare(
    'INSERT INTO reports (user_id, title, score, created_at, demo) VALUES (?, ?, ?, ?, ?)'
  );
  const info = insert.run(userId, title.trim(), score, now(), demo ? 1 : 0);
  const reportId = Number(info.lastInsertRowid);

  const insertTerm = db.prepare(
    'INSERT INTO report_terms (report_id, term, term_key, weight, matched) VALUES (?, ?, ?, ?, ?)'
  );
  for (const term of terms) {
    const key = term.key ?? stem(normalizeText(term.term));
    insertTerm.run(reportId, term.term, key, term.weight, term.matched ? 1 : 0);
  }
  return reportId;
}

export function listReports(db, userId, limit = 50) {
  return db
    .prepare('SELECT * FROM reports WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(userId, limit);
}

export function countDemoReports(db) {
  const row = db.prepare('SELECT COUNT(*) AS total FROM reports WHERE demo = 1').get();
  return Number(row.total);
}

export function countReports(db, userId = null) {
  const row =
    userId === null
      ? db.prepare('SELECT COUNT(*) AS total FROM reports').get()
      : db.prepare('SELECT COUNT(*) AS total FROM reports WHERE user_id = ?').get(userId);
  return Number(row.total);
}

/**
 * Public index: which skills job ads ask for most, and how often the CVs
 * compared against them already had that skill.
 *
 * Only terms on the curated skills list in src/skills.js are ever returned, so
 * an arbitrary phrase from someone's private job ad (a company, a person, a
 * project name) cannot reach a public page. Everything else stays inside that
 * user's own report.
 */
export function topTerms(db, limit = 24, minAds = 2) {
  const rows = db
    .prepare(
      `SELECT term_key,
              SUM(weight)  AS weight,
              COUNT(*)     AS ads,
              SUM(matched) AS matched
       FROM report_terms
       WHERE term_key <> ''
       GROUP BY term_key
       ORDER BY weight DESC
       LIMIT 2000`
    )
    .all();

  return rows
    .filter((row) => PUBLIC_TERM_KEYS.has(row.term_key))
    .map((row) => ({
      term: canonicalSkill(row.term_key),
      weight: Number(row.weight),
      ads: Number(row.ads),
      matched: Number(row.matched),
      coverage: Math.round((Number(row.matched) / Number(row.ads)) * 100),
    }))
    .filter((term) => term.ads >= minAds)
    .sort((a, b) => b.weight - a.weight || b.ads - a.ads)
    .slice(0, limit);
}
