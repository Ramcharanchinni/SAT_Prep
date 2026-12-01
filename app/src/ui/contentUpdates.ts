// Fetches content packs published beside the app (content/manifest.json and content/packs/*.json)
// and adds their questions to the bank. Runs at start-up, every few hours while the app is open,
// and when the device comes back online. If anything fails, the app keeps the questions it has.
import { addQuestions, questionById, SKILLS } from '../content';
import { checkManifest, checkPack } from '../core/contentPack';

export interface ContentStatus {
  phase: 'idle' | 'checking' | 'ready' | 'offline';
  packs: { id: string; title: string; released: string; count: number }[];
  /** Questions added to the bank by this check that this device had not seen before. */
  fresh: number;
  checkedAt?: string;
}

const SEEN_KEY = 'sat-ascend:content-seen';
const loaded = new Map<string, { title: string; released: string; count: number }>();

function seenPacks(): Set<string> {
  try { const v: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); }
}
function rememberSeen(ids: Set<string>): void {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...ids].slice(-500))); } catch { /* storage blocked: the "new questions" notice may simply repeat */ }
}

async function getJson(path: string): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10_000);
  try {
    const res = await fetch(new URL(path, document.baseURI), { signal: ctl.signal, cache: 'no-cache', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

let running: Promise<ContentStatus> | null = null;

/** Only one check runs at a time. A second caller (start-up plus "back online", say) shares the first one's result. */
export function checkForContent(): Promise<ContentStatus> {
  running ??= loadContent().finally(() => { running = null; });
  return running;
}

async function loadContent(): Promise<ContentStatus> {
  const status = (phase: ContentStatus['phase'], fresh = 0): ContentStatus => ({
    phase, fresh, checkedAt: new Date().toISOString(),
    packs: [...loaded].map(([id, p]) => ({ id, ...p })).sort((a, b) => b.released.localeCompare(a.released)),
  });
  let manifest;
  try { manifest = checkManifest(await getJson('content/manifest.json')); } catch { return status('offline'); }
  if (typeof manifest === 'string') return status('offline');

  const skillIds = new Set(SKILLS.map((s) => s.id));
  const seen = seenPacks();
  let fresh = 0;
  let failed = false;
  for (const info of manifest.packs) {
    if (loaded.has(info.id)) continue;
    try {
      const pack = checkPack(await getJson(`content/packs/${info.file}`), skillIds, new Set(questionById.keys()));
      if (typeof pack === 'string' || pack.id !== info.id) continue; // a broken pack is skipped, never half-loaded
      const added = addQuestions(pack.accepted);
      loaded.set(pack.id, { title: pack.title, released: pack.released, count: added });
      if (!seen.has(pack.id)) { fresh += added; seen.add(pack.id); }
    } catch { failed = true; }
  }
  rememberSeen(seen);
  return status(failed ? 'offline' : 'ready', fresh);
}
