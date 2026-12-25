#!/usr/bin/env node
/* Opens ML track pages in headless Chromium and fails on: script errors, missing files,
   sideways scroll, animation players or interactive widgets that break when used.
   Every page is checked at phone and desktop width, in light and dark theme.
   Usage: node tools/ml/render_check.cjs [page.html ...]     (no arguments: every page of every ML track) */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..', '..');
const TRACKS = ['cb-ml', 'cb-ml-math', 'cb-ml-transformers', 'cb-nlp'];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
function walk(d, out = []) {
  if (!fs.existsSync(d)) return out;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.name.endsWith('.html') && e.name !== '404.html') out.push(path.relative(REPO, p));
  }
  return out;
}
const pages = process.argv.slice(2).length ? process.argv.slice(2).map((p) => path.relative(REPO, path.resolve(p))) : TRACKS.flatMap((t) => walk(path.join(REPO, t)));
const srv = http.createServer((q, r) => {
  let p = path.join(REPO, decodeURIComponent(q.url.split('?')[0]));
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d || ''); });
}).listen(0, '127.0.0.1', run);
// Runs in the page: use every control, then report what went wrong.
function exercise() {
  const out = [];
  document.querySelectorAll('details').forEach((d) => { d.open = true; });
  let used = 0;
  document.querySelectorAll('.sp-controls .sp-next').forEach((b) => { for (let i = 0; i < 25; i++) b.click(); used++; });
  document.querySelectorAll('.viz input[type=range]').forEach((s) => {
    for (const v of [s.min, s.max, (Number(s.min) + Number(s.max)) / 2]) { s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); }
    used++;
  });
  document.querySelectorAll('.viz select').forEach((s) => { [...s.options].forEach((o) => { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); }); used++; });
  document.querySelectorAll('.viz button').forEach((b) => { for (let i = 0; i < 3; i++) b.click(); used++; });
  document.querySelectorAll('.viz').forEach((v) => {
    if (/NaN|undefined|Infinity/.test(v.innerText)) out.push('bad value in widget ' + (v.id || '?'));
    if ([...v.querySelectorAll('svg *')].some((n) => [...n.attributes].some((a) => /NaN|undefined/.test(a.value)))) out.push('bad SVG value in ' + (v.id || '?'));
  });
  const empty = [...document.querySelectorAll('.sp-caption')].filter((c) => !c.textContent.trim()).length;
  if (empty) out.push('empty animation captions: ' + empty);
  document.querySelectorAll('[data-viz]:not([data-viz-ready])').forEach((n) => out.push('widget did not start: ' + n.dataset.viz));
  return { out, used };
}
async function run() {
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch();
  let bad = 0, used = 0; const queue = [...pages];
  await Promise.all(Array.from({ length: 6 }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' });
    await ctx.route((u) => !u.href.startsWith(base), (r) => r.abort());
    while (queue.length) {
      const rel = queue.shift(), pg = await ctx.newPage(), err = [];
      pg.on('pageerror', (e) => err.push('script error: ' + e.message));
      pg.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) err.push(r.status() + ' ' + r.url().slice(base.length)); });
      try {
        await pg.goto(base + rel, { waitUntil: 'load', timeout: 30000 });
        const wide = async (label) => {
          const d = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          if (d > 1) err.push('sideways scroll ' + d + 'px at ' + label);
        };
        await wide('390px');
        const r = await pg.evaluate(exercise); err.push(...r.out); used += r.used;
        await wide('390px after use');
        for (const t of ['light', 'dark']) await pg.evaluate((x) => { document.documentElement.setAttribute('data-theme', x); window.dispatchEvent(new Event('viz-theme')); }, t);
        await pg.setViewportSize({ width: 1200, height: 900 }); await wide('1200px');
      } catch (e) { err.push(e.message.split('\n')[0]); }
      if (err.length) { bad++; console.log('BAD ' + rel + '\n    ' + [...new Set(err)].join('\n    ')); }
      await pg.close();
    }
  }));
  await browser.close(); srv.close();
  console.log(pages.length - bad + ' of ' + pages.length + ' pages ok, ' + used + ' controls used');
  process.exit(bad ? 1 : 0);
}
