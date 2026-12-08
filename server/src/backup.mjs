// Writes a complete copy of the database while the server keeps running: `npm run backup`.
//
//   node src/backup.mjs            copies into <data folder>/backups/
//   node src/backup.mjs /a/folder  copies into that folder instead
//
// Copying the database file by hand while the server runs can miss recent changes, because they
// sit in a second file (the write-ahead log) until SQLite merges them. This asks SQLite itself for
// the copy, so it is always whole. Move the copy off this machine: a backup on the same disk is
// lost with the disk.
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = resolve(process.env.SAT_DATA_DIR ?? join(root, 'data'));
const source = join(dataDir, 'sat-ascend.db');
if (!existsSync(source)) { console.error(`There is no database at ${source}. Has the server been started?`); process.exit(1); }

const folder = resolve(process.argv[2] ?? join(dataDir, 'backups'));
mkdirSync(folder, { recursive: true, mode: 0o700 });
// For example sat-ascend-2026-12-01T09-30-05Z.db: sorts by time, and is a legal file name everywhere.
const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/:/g, '-');
const copy = join(folder, `sat-ascend-${stamp}.db`);

const db = new DatabaseSync(source);
try {
  db.exec('PRAGMA busy_timeout = 5000'); // wait for a save in progress instead of failing
  db.prepare('VACUUM INTO ?').run(copy);
} finally { db.close(); }
console.log(`Backup written to ${copy}`);
