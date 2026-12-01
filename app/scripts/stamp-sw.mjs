// Gives the built service worker a build id, so every release gets its own cache and offline
// students move to the new version automatically (see public/sw.js). The build runs this last.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLACEHOLDER = '__BUILD_ID__';

/** Every file under `dir`, as paths relative to `root`, in a stable order. */
function filesUnder(dir, root = dir) {
  return readdirSync(dir).sort().flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? filesUnder(full, root) : [relative(root, full).split(sep).join('/')];
  });
}

/**
 * A short id that changes whenever any app file changes. Question packs are left out: they have
 * their own cache and must not force a new app version. The worker itself is left out because the id goes into it.
 */
export function buildId(dist) {
  const hash = createHash('sha256');
  for (const file of filesUnder(dist)) {
    if (file === 'sw.js' || file.startsWith('content/')) continue;
    hash.update(file).update('\0').update(readFileSync(join(dist, file))).update('\0');
  }
  return hash.digest('hex').slice(0, 12);
}

/** Writes the id into the worker's source. Fails loudly if the worker no longer has exactly one placeholder. */
export function stampSource(source, id) {
  const found = source.split(PLACEHOLDER).length - 1;
  if (found !== 1) throw new Error(`sw.js must contain ${PLACEHOLDER} exactly once, found ${found}`);
  return source.replace(PLACEHOLDER, id);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const id = buildId(dist);
  writeFileSync(join(dist, 'sw.js'), stampSource(readFileSync(join(dist, 'sw.js'), 'utf8'), id));
  console.log(`service worker stamped with build ${id}`);
}
