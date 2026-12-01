// Rebuilds public/content/manifest.json from the pack files beside it.
// Run with `npm run content:manifest` after adding or editing a pack. The build runs it too,
// and a test fails if the committed manifest does not match the packs.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'content');

export function buildManifest() {
  const packs = readdirSync(join(dir, 'packs')).filter((f) => f.endsWith('.json')).sort().map((file) => {
    const bytes = readFileSync(join(dir, 'packs', file));
    const pack = JSON.parse(bytes.toString('utf8'));
    return { id: pack.id, file, title: pack.title, released: pack.released, count: pack.questions.length, sha: createHash('sha256').update(bytes).digest('hex').slice(0, 16) };
  });
  const version = createHash('sha256').update(packs.map((p) => p.sha).join('|')).digest('hex').slice(0, 12);
  return JSON.stringify({ version, packs }, null, 2) + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = buildManifest();
  writeFileSync(join(dir, 'manifest.json'), out);
  const m = JSON.parse(out);
  console.log(`content manifest ${m.version}: ${m.packs.length} pack(s), ${m.packs.reduce((a, p) => a + p.count, 0)} question(s)`);
}
