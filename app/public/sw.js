// Offline support for the student app. It keeps two caches:
//
//   SHELL    The app's own files for one build. The name carries the build id, so every release
//            gets a fresh cache and the previous one is deleted. Nobody has to bump a version by hand.
//   CONTENT  Question packs. Kept across releases, so questions already downloaded survive an update.
//
// The build id is written in by scripts/stamp-sw.mjs when the app is built. Because that changes
// this file, the browser notices each release and installs the new worker by itself.
const BUILD = '__BUILD_ID__';
const SHELL = `sat-ascend-shell-${BUILD}`;
const CONTENT = 'sat-ascend-content';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // Save the page, then every file the page names, so the new version is complete before it takes over.
    const page = await fetch('./index.html', { cache: 'no-cache' });
    if (!page.ok) throw new Error(`index.html answered ${page.status}`);
    const html = await page.clone().text();
    await cache.put('./index.html', page);
    const named = [...html.matchAll(/(?:src|href)="(\.\/[^"#?]+)"/g)].map((m) => m[1]);
    await cache.addAll([...new Set(['./manifest.webmanifest', './icon.svg', ...named])]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keep = new Set([SHELL, CONTENT]);
    const old = (await caches.keys()).filter((k) => k.startsWith('sat-ascend') && !keep.has(k));
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

const isPage = (res) => (res.headers.get('content-type') ?? '').includes('text/html');

/** Try the network; keep a copy of a good answer under `key`; fall back to that copy when offline. */
async function networkFirst(req, cacheName, key, accept = () => true) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    // Copy before the browser starts reading the answer; a copy made later would fail.
    if (res.ok && accept(res)) { const copy = res.clone(); cache.put(key, copy).catch(() => {}); }
    return res;
  } catch {
    return (await cache.match(key)) ?? Response.error();
  }
}

/** Files whose name changes with their content never go stale, so a saved copy is always right. */
async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)).catch(() => {}); }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Never cache the class server's API or the teacher dashboard: they must always be live.
  if (/\/(api|admin)(\/|$)/.test(url.pathname)) return;
  // Question packs: the network first so new questions arrive, the saved copy when offline.
  if (/\/content\//.test(url.pathname)) { e.respondWith(networkFirst(req, CONTENT, req)); return; }
  // Opening the app: the newest page when online, and that same page again when offline.
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req, SHELL, './index.html', isPage)); return; }
  e.respondWith(cacheFirst(req));
});
