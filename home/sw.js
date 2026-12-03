/* Offline service worker for the whole site.
   tools/site/build.cjs fills FILES with { "path": "content-hash", … } for every file
   in _site, so this file changes (and the browser updates it) whenever any file changes.
   Install downloads only the files whose hash changed since the last install. */
const FILES = __FILES__;
const EXTERNAL = __EXTERNAL__;          // CDN files the pages use (highlight.js, Google Fonts CSS)
const CACHE = 'cb-site';                // site files, kept across versions
const EXT = 'cb-ext';                   // CDN files and fonts
const META = 'cb-meta';                 // the file→hash map of the last complete install
const BASE = new URL('./', self.location).href;

// fetch that gives up after ms (a hung CDN request must never block install)
function fetchT(u, opts, ms) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 15000);
  return fetch(u, Object.assign({ signal: c.signal }, opts)).finally(() => clearTimeout(t));
}
const progress = (msg) => self.clients.matchAll({ includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage(msg)));

async function oldHashes() {
  const r = await (await caches.open(META)).match('hashes');
  return r ? r.json() : {};
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const old = await oldHashes();
    const cache = await caches.open(CACHE);
    const have = new Set((await cache.keys()).map((r) => r.url));
    const todo = Object.keys(FILES).filter((p) => old[p] !== FILES[p] || !have.has(BASE + p));
    let done = 0, failed = 0, next = 0;
    async function worker() {
      while (next < todo.length) {
        const p = todo[next++];
        try {
          const r = await fetchT(BASE + p, { cache: 'reload' }, 60000);
          if (!r.ok) throw new Error(r.status);
          await cache.put(BASE + p, r);
        } catch (err) { failed++; }
        if (++done % 25 === 0 || done === todo.length) progress({ type: 'cb-sw-progress', done, total: todo.length });
      }
    }
    await Promise.all(Array.from({ length: 8 }, worker));
    if (failed > todo.length * 0.02) throw new Error(failed + ' files failed to download');  // retry on next visit
    // CDN files are a bonus: pages still read fine without them
    const ext = await caches.open(EXT);
    await Promise.all(EXTERNAL.map(async (u) => {
      try {
        if (await ext.match(u)) return;
        const r = await fetchT(u, { mode: 'cors' });
        if (!r.ok) return;
        await ext.put(u, r.clone());
        if (u.includes('fonts.googleapis.com')) {
          const css = await r.text();
          const fonts = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]);
          await Promise.all(fonts.map((f) => fetchT(f, { mode: 'cors' }).then((fr) => fr.ok && ext.put(f, fr)).catch(() => {})));
        }
      } catch (err) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      const p = req.url.startsWith(BASE) ? req.url.slice(BASE.length) : null;
      if (p === null || !(p in FILES)) await cache.delete(req);       // files removed from the site
    }
    await (await caches.open(META)).put('hashes', new Response(JSON.stringify(FILES)));
    for (const k of await caches.keys()) if (![CACHE, EXT, META].includes(k)) await caches.delete(k);
    await self.clients.claim();
    progress({ type: 'cb-sw-ready', files: Object.keys(FILES).length });
  })());
});

// The cached path for a URL: "x/" → "x/index.html", "x" → "x.html" or "x/index.html" (GitHub Pages rules).
function cachedPath(url) {
  let p = decodeURIComponent(url.pathname.slice(new URL(BASE).pathname.length));
  if (p === '' || p.endsWith('/')) p += 'index.html';
  if (p in FILES) return p;
  if (p + '.html' in FILES) return p + '.html';
  if (p + '/index.html' in FILES) return p + '/index.html';
  return null;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href.startsWith(BASE)) {
    const p = cachedPath(url);
    e.respondWith((async () => {
      if (p) {
        const hit = await caches.match(BASE + p, { cacheName: CACHE });
        if (hit) return hit;
      }
      try { return await fetch(req); }
      catch (err) {
        if (req.mode === 'navigate') {
          const nf = await caches.match(BASE + '404.html', { cacheName: CACHE });
          if (nf) return nf;
        }
        return new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } });
      }
    })());
    return;
  }
  // CDN files and fonts: cache first, fill the cache as they are used
  if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)$/.test(url.hostname)) {
    e.respondWith((async () => {
      const ext = await caches.open(EXT);
      const hit = await ext.match(req, { ignoreVary: true }) || await ext.match(req.url);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') ext.put(req.url, r.clone()).catch(() => {});
      return r;
    })());
  }
});
