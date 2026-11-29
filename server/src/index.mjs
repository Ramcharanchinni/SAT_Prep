// Entry point: `npm start`. Configuration comes from environment variables only.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';
import { openDb } from './db.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = resolve(process.env.SAT_DATA_DIR ?? join(root, 'data'));
mkdirSync(dataDir, { recursive: true, mode: 0o700 });

// The teacher key: from the environment, or generated once and kept beside the database.
const keyFile = join(dataDir, 'teacher-key.txt');
let adminKey = process.env.SAT_ADMIN_KEY?.trim();
let generated = false;
if (!adminKey) {
  if (existsSync(keyFile)) adminKey = readFileSync(keyFile, 'utf8').trim();
  else { adminKey = randomBytes(24).toString('base64url'); writeFileSync(keyFile, adminKey + '\n', { mode: 0o600 }); generated = true; }
}
if (adminKey.length < 16) { console.error('SAT_ADMIN_KEY must be at least 16 characters.'); process.exit(1); }

const appDir = resolve(process.env.SAT_APP_DIR ?? join(root, '..', 'app', 'dist'));
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 8787);
const db = openDb(join(dataDir, 'sat-ascend.db'));
const server = createApp({ db, adminKey, publicDir: join(root, 'public'), appDir: existsSync(appDir) ? appDir : undefined });

server.listen(port, host, () => {
  console.log(`SAT Ascend server on http://${host}:${port}`);
  console.log(`  Student app:        http://${host}:${port}/${existsSync(appDir) ? '' : '  (not built yet: run "npm run build" in app/)'}`);
  console.log(`  Teacher dashboard:  http://${host}:${port}/admin`);
  console.log(`  Database:           ${join(dataDir, 'sat-ascend.db')}`);
  console.log(generated ? `  Teacher key (new):  saved to ${keyFile}` : `  Teacher key:        ${process.env.SAT_ADMIN_KEY ? 'from SAT_ADMIN_KEY' : keyFile}`);
});

const stop = () => server.close(() => { db.close(); process.exit(0); });
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
