#!/usr/bin/env node
/* Builds the deployable site:
   1. copies every track folder into OUT, unchanged (same layout as the old separate sites)
   2. renders every page in headless Chromium and writes OUT/site/search-index.json
      (SQL Atlas and System Design build their text with JS, so raw HTML is not enough)
   3. adds one <script> tag for the global "All tracks + Search" widget to each page in OUT
   4. makes it an installable offline app: adds the manifest/icon tags to each page and
      writes OUT/sw.js with the list (and content hash) of every file, so all of it is cached
   The source folders in the repo are never modified.
   Usage: node tools/site/build.cjs [outDir=_site] */
const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

const REPO = path.resolve(__dirname, '..', '..');
const OUT = path.resolve(REPO, process.argv[2] || '_site');
const TEXT_CAP = 32000;   // characters of body text indexed per page

// [source in repo, destination under OUT, track key]
const TRACKS = [
  ['docs', 'atlas'],          // Interview Atlas: every track under docs/data (SQL, Java, Spring, Python, Kubernetes, Azure, Node.js, Spark, …)
  ['cb-ml', 'cb-ml'],           // AI & Machine Learning: one course (it absorbed cb-ml-transformers, cb-nlp and cb-ml-math)
  ['cb-sys-design/docs', 'cb-sys-design'],
  ['dsa-interview', 'dsa-interview'],
  ['lld-interview', 'lld-interview'],
];

function copyDir(src, dst) {
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (p) => !['.git', '.github', 'node_modules'].includes(path.basename(p)),
  });
}

function htmlFiles(dir) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) out.push(p);
    }
  })(dir);
  return out.sort();
}

function assemble() {
  fs.rmSync(OUT, { recursive: true, force: true });
  copyDir(path.join(REPO, 'home'), OUT);
  for (const [src, dst] of TRACKS) copyDir(path.join(REPO, src), path.join(OUT, dst));
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.wasm': 'application/wasm',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain', '.data': 'application/octet-stream' };
function serve(root) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = path.join(root, p);
    if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

// Runs inside each page: title, section headings (with anchor ids) and body text,
// leaving out navigation/sidebars so every page in a track doesn't match every topic name.
function extract() {
  const clone = document.body.cloneNode(true);
  clone.querySelectorAll('script,style,noscript,template,svg,canvas,nav,aside,header,footer,[role=navigation],[aria-hidden=true],' +
    '#top,.topbar,.sidebar,.side,.drawer,.toc,.gnav,.gn-panel,.tn,.tracknav,#cb-global-nav').forEach((n) => n.remove());
  // keep words from neighbouring blocks apart ("logic" + "Fundamentals" → "logic Fundamentals")
  const INLINE = new Set(['A', 'B', 'I', 'EM', 'STRONG', 'CODE', 'MARK', 'SUB', 'SUP', 'SMALL', 'U', 'S', 'ABBR', 'KBD', 'VAR']);
  clone.querySelectorAll('*').forEach((e) => { if (!INLINE.has(e.tagName)) e.append(' '); });
  clone.querySelectorAll('a').forEach((a) => { if (/^skip to/i.test((a.textContent || '').trim())) a.remove(); });
  const clean = (s) => (s || '').replace(/\s+/g, ' ').replace(/\s+([.,;:!?)])/g, '$1').trim();
  const h1 = clone.querySelector('h1');
  const headings = [];
  clone.querySelectorAll('h1,h2,h3').forEach((h) => {
    const t = clean(h.textContent);
    if (!t || t.length > 140) return;
    let id = h.id || '';
    if (!id) { const sec = h.closest('section[id],div[id]'); if (sec && sec.querySelectorAll('h1,h2,h3')[0] === h) id = sec.id; }
    headings.push([t, id]);
  });
  return { title: clean(h1 && h1.textContent) || clean(document.title), headings, text: clean(clone.textContent) };
}

// Search filter key: each Atlas track gets its own (atlas-java, atlas-sql, …); other sites use their folder.
function trackKey(rel) {
  const p = rel.split('/');
  if (p[0] === 'atlas') return p.length > 2 ? 'atlas-' + p[1] : 'atlas';
  if (p[0] === 'cb-sys-design' && p[1] === 'architecture') return 'cb-sys-design-arch';
  return p[0];
}

// The Atlas used to be served at sql-atlas/. Keep every old URL working (hash and query included).
function redirectStubs() {
  const atlas = path.join(OUT, 'atlas');
  let n = 0;
  for (const f of htmlFiles(atlas)) {
    const rel = path.relative(atlas, f).split(path.sep).join('/');
    const stub = path.join(OUT, 'sql-atlas', rel);
    const up = '../'.repeat(rel.split('/').length);
    const target = up + 'atlas/' + rel;
    fs.mkdirSync(path.dirname(stub), { recursive: true });
    fs.writeFileSync(stub, '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex" data-cb-redirect>' +
      '<title>Moved</title><link rel="canonical" href="' + target + '"><meta http-equiv="refresh" content="0; url=' + target + '">' +
      '<script>location.replace(' + JSON.stringify(target) + ' + location.search + location.hash)</script></head>' +
      '<body><p>This page moved to <a href="' + target + '">' + target + '</a>.</p></body></html>');
    n++;
  }
  console.log('Wrote ' + n + ' sql-atlas/ redirect stubs');
}

// The ML course used to be four tracks (cb-ml, cb-ml-transformers, cb-nlp, cb-ml-math) with other page names.
// tools/site/ml-redirects.json maps every old address to the new page; each one gets a forwarding page.
function mlRedirectStubs() {
  const moved = JSON.parse(fs.readFileSync(path.join(__dirname, 'ml-redirects.json'), 'utf8')).moved;
  let n = 0;
  for (const [from, to] of Object.entries(moved)) {
    const stub = path.join(OUT, from);
    if (fs.existsSync(stub)) continue;                       // a real page lives at this address now
    if (!fs.existsSync(path.join(OUT, to))) throw new Error('ml-redirects.json: target does not exist: ' + to);
    const target = path.posix.relative(path.posix.dirname(from), to);
    fs.mkdirSync(path.dirname(stub), { recursive: true });
    fs.writeFileSync(stub, '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex" data-cb-redirect>' +
      '<title>Moved</title><link rel="canonical" href="' + target + '"><meta http-equiv="refresh" content="0; url=' + target + '">' +
      '<script>location.replace(' + JSON.stringify(target) + ' + location.search + location.hash)</script></head>' +
      '<body><p>This page moved to <a href="' + target + '">' + target + '</a>.</p></body></html>');
    n++;
  }
  console.log('Wrote ' + n + ' redirect stubs for the old ML track addresses');
}

async function buildIndex() {
  const { chromium } = require('playwright');
  const srv = await serve(OUT);
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const files = htmlFiles(OUT)
    .map((f) => path.relative(OUT, f).split(path.sep).join('/'))
    .filter((r) => r !== 'index.html' && !r.endsWith('404.html') && TRACKS.some(([, d]) => r.startsWith(d + '/')))
    // skip redirect stubs (pages that only forward to a moved page); they'd duplicate the target in search
    .filter((r) => !/http-equiv=["']refresh["']/i.test(fs.readFileSync(path.join(OUT, r), 'utf8').slice(0, 2000)));
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const pages = []; const failed = [];
  let next = 0;
  async function worker() {
    const pg = await ctx.newPage();
    while (next < files.length) {
      const rel = files[next++];
      try {
        await pg.goto(base + rel, { waitUntil: 'load', timeout: 45000 });
        await pg.waitForTimeout(250);
        const r = await pg.evaluate(extract);
        pages.push({ u: rel.replace(/(^|\/)index\.html$/, '$1'), t: r.title, k: trackKey(rel), h: r.headings, x: r.text.slice(0, TEXT_CAP) });
      } catch (e) { failed.push(rel + ': ' + e.message.split('\n')[0]); }
    }
    await pg.close();
  }
  await Promise.all([0, 1, 2, 3].map(worker));
  await browser.close(); srv.close();
  if (failed.length) { console.error('Could not index:\n  ' + failed.join('\n  ')); process.exit(1); }
  const order = TRACKS.map(([, d]) => d);
  pages.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k) || a.u.localeCompare(b.u));
  fs.mkdirSync(path.join(OUT, 'site'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'site', 'search-index.json'), JSON.stringify({ built: new Date().toISOString(), pages }));
  console.log('Indexed ' + pages.length + ' pages');
}

// ---- The shared frame: one header, footer, palette and theme on every page ----
const ATLAS_NAMES = { sql: 'SQL & Postgres', java: 'Java & JVM', spring: 'Spring', python: 'Python', nodejs: 'Node.js', kubernetes: 'Kubernetes',
  azure: 'Azure', spark: 'Spark', typescript: 'TypeScript', vue: 'Vue.js', frontend: 'Frontend', databricks: 'Databricks', kafka: 'Kafka', agents: 'AI agents', domain: 'Domain knowledge' };
// Which track a page belongs to: [palette key for frame.css, name in the header, track home, where "Topics" goes]
function frameFor(rel) {
  const p = rel.split('/');
  const one = (key, name, home, topics) => ({ key, name, home, topics: topics || home });
  if (rel === 'index.html') return one('home', '', 'index.html');
  if (rel === 'study-plan.html') return one('home', 'Study plan', 'study-plan.html');
  if (p[0] === 'atlas') return p.length > 2 && ATLAS_NAMES[p[1]] ? one('atlas', ATLAS_NAMES[p[1]], 'atlas/' + p[1] + '/index.html') : one('atlas', 'Interview Atlas', 'atlas/index.html');
  if (p[0] === 'cb-sys-design') {
    if (p[1] === 'architecture') return one('sd', 'Architecture', 'cb-sys-design/architecture/index.html');
    if (p[1] === 'system-design') return one('sd', 'System Design', 'cb-sys-design/system-design/index.html');
    return one('sd', 'Design Atlas', 'cb-sys-design/index.html');
  }
  if (p[0] === 'cb-ml') return one('cbml', 'AI & Machine Learning', 'cb-ml/index.html');
  if (p[0] === 'dsa-interview') return one('dsa', 'DSA Runbook', 'dsa-interview/index.html', 'dsa-interview/index.html#curriculum');
  if (p[0] === 'lld-interview') return one('lld', 'LLD Runbook', 'lld-interview/index.html', 'lld-interview/index.html#curriculum');
  return null;
}
const escH = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// Runs first in <head>: picks the theme before anything paints, and tells each track's own scripts the same answer.
function bootScript(key) {
  return '<script data-cb-boot>(function(){var d=document.documentElement,t=null;try{t=localStorage.getItem("cb-theme")}catch(e){}' +
    'if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";' +
    'd.setAttribute("data-theme",t);d.setAttribute("data-cb-track",' + JSON.stringify(key) + ');' +
    'try{localStorage.setItem("dsa-theme",t);localStorage.setItem("cbml-theme",t);localStorage.setItem("ia-theme",JSON.stringify(t));localStorage.setItem("sd-theme",JSON.stringify(t))}catch(e){}})();</script>';
}
function frameHeader(fr, up) {
  return '<header class="cbf" data-cb-frame><div class="cbf-in">' +
    '<a class="cbf-home" href="' + (up || './') + '" title="All tracks"><span class="cbf-mark" aria-hidden="true">CB</span><span class="cbf-hl">Field Guide</span></a>' +
    (fr.name ? '<span class="cbf-sep" aria-hidden="true">/</span><a class="cbf-track" href="' + up + fr.home + '">' + escH(fr.name) + '</a>' : '') +
    '<span class="cbf-sp"></span>' +
    (fr.name && fr.topics !== fr.rel ? '<a class="cbf-btn cbf-topics" href="' + up + fr.topics + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span class="lbl">Topics</span></a>' : '') +
    '<button type="button" class="cbf-btn cbf-search" aria-label="Search all tracks"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><span class="lbl">Search</span><kbd>Ctrl K</kbd></button>' +
    '<button type="button" class="cbf-btn cbf-theme" aria-label="Switch theme"></button>' +
    '</div></header>';
}
function frameFooter(fr, up) {
  return '<footer class="cbf-foot" data-cb-frame>CB Field Guide · <a href="' + (up || './') + '">All tracks</a>' +
    (fr.name ? ' · <a href="' + up + fr.home + '">' + escH(fr.name) + ' contents</a>' : '') + '</footer>';
}
function addFrame(html, rel) {
  const fr = frameFor(rel);
  if (fr) fr.rel = rel;
  if (!fr || html.includes('data-cb-boot')) return html;
  const depth = rel.split('/').length - 1;
  const up = '../'.repeat(depth);
  const boot = bootScript(fr.key);
  const cs = html.match(/<meta[^>]*charset[^>]*>/i);
  if (cs) html = html.replace(cs[0], cs[0] + boot);
  else html = html.replace(/<head[^>]*>/i, (m) => m + boot);
  const i = html.toLowerCase().lastIndexOf('</head>');
  html = html.slice(0, i) + '<link rel="stylesheet" href="' + up + 'site/frame.css" data-cb-frame>\n' + html.slice(i);
  html = html.replace(/<body[^>]*>/i, (m) => m + frameHeader(fr, up));
  const j = html.toLowerCase().lastIndexOf('</body>');
  html = html.slice(0, j) + frameFooter(fr, up) + '\n' + html.slice(j);
  return html;
}

function inject() {
  const nav = path.join(OUT, 'site', 'nav.js');
  let n = 0;
  for (const f of htmlFiles(OUT)) {
    const rel = path.relative(OUT, f).split(path.sep).join('/');
    if (rel.endsWith('404.html')) continue;   // 404s are standalone
    let html = fs.readFileSync(f, 'utf8');
    if (html.includes('data-cb-redirect') || /http-equiv=["']refresh["']/i.test(html.slice(0, 3000))) continue;
    html = addFrame(html, rel);
    if (rel === 'index.html' || html.includes('data-cb-global')) { fs.writeFileSync(f, html); continue; }   // the landing page loads nav.js itself
    // Runbook pages link to the atlases by repo path (checked locally); point them at the deployed folders.
    if (/^(dsa|lld)-interview\//.test(rel)) html = html.replace(/(href="(?:\.\.\/)+)docs\//g, '$1atlas/').replace(/(href="(?:\.\.\/)+)cb-sys-design\/docs\//g, '$1cb-sys-design/');
    const src = path.relative(path.dirname(f), nav).split(path.sep).join('/');
    const tag = '<script src="' + src + '" defer data-cb-global></script>';
    const i = html.toLowerCase().lastIndexOf('</body>');
    html = i === -1 ? html + '\n' + tag + '\n' : html.slice(0, i) + tag + '\n' + html.slice(i);
    fs.writeFileSync(f, html); n++;
  }
  console.log('Added the global nav to ' + n + ' pages');
}

// Every file in OUT (except the worker itself) with a short content hash, for the service worker.
function allFiles() {
  const out = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      const rel = path.relative(OUT, p).split(path.sep).join('/');
      if (rel === 'sw.js' || e.name.startsWith('.')) continue;
      out[rel] = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex').slice(0, 12);
    }
  })(OUT);
  return out;
}

function pwa() {
  const files = htmlFiles(OUT);
  let n = 0;
  const external = new Set();
  for (const f of files) {
    let html = fs.readFileSync(f, 'utf8');
    for (const m of html.matchAll(/(?:href|src)="(https:\/\/(?:cdnjs\.cloudflare\.com|fonts\.googleapis\.com\/css2)[^"]+)"/g)) external.add(m[1].replace(/&amp;/g, '&'));
    if (html.includes('data-cb-pwa') || html.includes('data-cb-redirect')) continue;
    const up = path.relative(path.dirname(f), OUT).split(path.sep).join('/');
    const r = up ? up + '/' : '';
    const tags = '<link rel="manifest" href="' + r + 'manifest.webmanifest" data-cb-pwa>' +
      '<meta name="theme-color" content="#f6f7f9" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0d0f14" media="(prefers-color-scheme: dark)"><meta name="mobile-web-app-capable" content="yes">' +
      '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Field Guide">' +
      '<link rel="apple-touch-icon" href="' + r + 'site/icons/apple-touch-icon.png">';
    const i = html.toLowerCase().indexOf('</head>');
    if (i === -1) continue;
    html = html.slice(0, i) + tags + '\n' + html.slice(i);
    fs.writeFileSync(f, html); n++;
  }
  const all = allFiles();
  const sw = fs.readFileSync(path.join(OUT, 'sw.js'), 'utf8')
    .replace('= __FILES__;', () => '= ' + JSON.stringify(all) + ';')
    .replace('= __EXTERNAL__;', () => '= ' + JSON.stringify([...external].sort()) + ';');
  if (sw.includes('= __')) throw new Error('sw.js placeholders were not filled');
  fs.writeFileSync(path.join(OUT, 'sw.js'), sw);
  const mb = Object.keys(all).reduce((s, k) => s + fs.statSync(path.join(OUT, k)).size, 0) / 1048576;
  console.log('Offline app: manifest on ' + n + ' pages; sw.js caches ' + Object.keys(all).length + ' files (' + mb.toFixed(1) + ' MB) + ' + external.size + ' CDN files');
}

(async () => {
  assemble();
  await buildIndex();
  redirectStubs();
  mlRedirectStubs();
  inject();
  pwa();
  console.log('Site ready in ' + path.relative(REPO, OUT) + '/');
})().catch((e) => { console.error(e); process.exit(1); });
