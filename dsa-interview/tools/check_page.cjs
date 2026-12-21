#!/usr/bin/env node
/* Check DSA pages in headless Chromium.
   Usage:  node tools/check_page.cjs [--shots <dir>] <page.html> [...]
           node tools/check_page.cjs --all
   For each page, at 1280px (light) and 390px (dark):
     - no JS errors, no failed local loads, every <figure class="viz"> mounts
     - every player is stepped to its last frame without an error
     - no horizontal page scroll; no viz wider than the page
     - local links and #anchors resolve
     - prose rules from tools/AUTHORING.md (banned words, em dashes, legacy stepper)
     - at 390px: no diagram label under 10px on screen, and no two labels collide
   With --shots, writes one PNG per widget (mid-run) per width into <dir>.
   Exits 1 if any page has a problem. */
const fs = require('fs');
/* Control rules: every reader-facing control needs a help text (shown in "What the controls do")
   and a widget keeps at most MAX_CONTROLS of them (tools/AUTHORING.md, "Few controls, each explained"). */
const MAX_CONTROLS = 5;
const path = require('path');
const { chromium } = require('playwright');

// ROOT=<track folder> checks another track (e.g. ROOT=lld-interview); default: this DSA folder
const ROOT = process.env.ROOT ? path.resolve(process.env.ROOT) : path.resolve(__dirname, '..');
const IS_DSA = ROOT === path.resolve(__dirname, '..');
const args = process.argv.slice(2);
let shots = null, files = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--shots') shots = path.resolve(args[++i]);
  else if (args[i] === '--all') files = fs.readdirSync(path.join(ROOT, 'pages')).filter((f) => f.endsWith('.html')).map((f) => path.join(ROOT, 'pages', f)).concat(path.join(ROOT, 'index.html'));
  else files.push(path.resolve(args[i]));
}
if (!files.length) { console.error('usage: node tools/check_page.cjs [--shots dir] <page.html>... | --all'); process.exit(2); }

const BANNED = [
  'delve', 'leverage', 'leverages', 'leveraging', 'utilize', 'utilizes', 'utilizing', 'seamless', 'seamlessly', 'robust', 'crucial',
  'pivotal', 'myriad', 'plethora', 'paramount', 'intricate', 'intricacies', 'tapestry', 'realm', 'testament', 'moreover', 'furthermore',
  'boasts', 'elevate', 'unleash', 'supercharge', 'game-changer', 'game changer', 'cutting-edge', 'state-of-the-art', 'holistic', 'synergy',
  'in essence', 'it is worth noting', "it's worth noting", 'needless to say', 'simply put', 'in a nutshell', 'at the end of the day',
  'deep dive', 'deep-dive', 'under the hood', 'secret sauce', 'superpower', 'superpowers', 'magic', 'magical', 'magically',
  'trivial', 'trivially', 'obviously', 'of course', 'clearly,', 'just simply', 'easy peasy', 'price of admission', 'the great', 'beast',
];

function proseOf(html) {
  return html
    .replace(/<title[\s\S]*?<\/title>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<summary>\s*<span class="badge[\s\S]*?<\/summary>/gi, ' . ').replace(/<pre[\s\S]*?<\/pre>/gi, ' ').replace(/<code[\s\S]*?<\/code>/gi, ' ').replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<\/(p|li|div|td|th|h\d|summary|dd|dt|figcaption|a)>/gi, ' . ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&mdash;/g, '—').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
}

function staticChecks(file, html) {
  const out = [];
  const isGallery = /kit-gallery/.test(file);
  const prose = proseOf(html);
  const low = prose.toLowerCase();
  for (const w of BANNED) {
    const re = new RegExp('(^|[^a-z])' + w.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '([^a-z]|$)', 'g');
    const n = (low.match(re) || []).length;
    if (n) out.push(`banned wording "${w}" ×${n}`);
  }
  const dashes = (prose.match(/—/g) || []).length;
  if (dashes) out.push(`em dash (—) in prose ×${dashes}: use a full stop, comma, colon or brackets`);
  if (/class="anim"/.test(html) || /new Stepper\(/.test(html)) out.push('legacy Stepper animation still present: replace with a viz kit widget');
  const sentences = prose.split(/(?<=[.!?])\s+/).filter((x) => x.split(' ').length > 45);
  if (sentences.length > 3) out.push(`${sentences.length} sentences over 45 words, e.g. "${sentences[0].slice(0, 90)}…"`);
  if (!isGallery && /pages\//.test(file)) {
    if (!/<figure class="viz"/.test(html) && !(IS_DSA && /2[67]-/.test(file))) out.push('page has no viz widget');
    if (!/class="pager"/.test(html)) out.push('missing prev/next pager');
  }
  // local links + anchors
  const dir = path.dirname(file);
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const u = m[1];
    if (/^(https?:|mailto:|data:|javascript:)/.test(u)) continue;
    const [p, frag] = u.split('#');
    if (!p) { if (frag && !ids.has(frag)) out.push(`broken anchor #${frag}`); continue; }
    const target = path.resolve(dir, p);
    if (!fs.existsSync(target)) { if ((IS_DSA ? /^(2[89]|3\d|4\d|5\d)-[a-z-]+\.html$/ : /^\d\d-[a-z0-9-]+\.html$/).test(IS_DSA ? p : path.basename(p)) && !process.env.STRICT) continue; /* Part 2 page not written yet */ out.push(`broken link ${u}`); continue; }
    if (frag && target.endsWith('.html')) {
      const t = fs.readFileSync(target, 'utf8');
      if (!new RegExp('\\sid="' + frag.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '"').test(t)) out.push(`broken anchor ${u}`);
    }
  }
  return [...new Set(out)];
}

(async () => {
  const browser = await chromium.launch();
  let bad = 0;
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    const problems = staticChecks(file, html);
    const name = path.basename(file, '.html');
    let widgets = 0;
    for (const [width, scheme] of [[1280, 'light'], [390, 'dark']]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme });
      const errs = [];
      page.on('pageerror', (e) => errs.push('JS error: ' + e.message));
      page.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text().slice(0, 200)); });
      page.on('requestfailed', (r) => errs.push('failed to load ' + r.url().replace('file://' + ROOT, '')));
      await page.goto('file://' + file);
      await page.evaluate(() => { if (window.DSA) window.DSA.mountAll(); });
      await page.waitForTimeout(250);
      const figs = await page.$$('figure.viz');
      widgets = figs.length;
      for (let i = 0; i < figs.length; i++) {
        const id = await figs[i].getAttribute('data-viz');
        const ready = await figs[i].getAttribute('data-ready');
        if (ready !== '1') { errs.push(`viz "${id}" did not mount (data-ready=${ready}): id not registered or the widget threw`); continue; }
        const info = await figs[i].evaluate((f) => {
          const next = f.querySelector('.viz-bar button[aria-label="Step forward"]');
          const count = f.querySelector('.viz-count');
          let steps = 0;
          if (next) { while (!next.disabled && steps < 400) { next.click(); steps++; } }
          const total = count ? +count.textContent.split('/')[1] : 0;
          const scrub = f.querySelector('.viz-scrub');
          if (scrub && total > 2) { scrub.value = Math.floor(total / 2); scrub.dispatchEvent(new Event('input')); }
          const r = f.getBoundingClientRect();
          const inner = [...f.querySelectorAll('.viz-body *')].filter((e) => e.getBoundingClientRect().right > r.right + 2 && !e.closest('.codepanel') && !e.closest('[style*="overflow"]')).length;
          const note = f.querySelector('.viz-note');
          return { player: !!next, total, wide: r.right > document.documentElement.clientWidth + 1, spill: inner, empty: f.querySelector('.viz-body').children.length === 0, noteH: note ? note.getBoundingClientRect().height : 0 };
        });
        if (info.player && info.total < 3) errs.push(`viz "${id}" has only ${info.total} frame(s)`);
        if (info.wide) errs.push(`viz "${id}" is wider than the page at ${width}px`);
        if (info.spill) errs.push(`viz "${id}" has ${info.spill} element(s) spilling outside the figure at ${width}px`);
        if (info.empty) errs.push(`viz "${id}" rendered nothing`);
        if (width === 1280) {
          const c = await figs[i].evaluate((f) => {
            const all = [...f.querySelectorAll('.viz-body input[type=range], .viz-body input[type=text], .viz-body textarea, .viz-body select, .viz-body .viz-seg, .viz-body .viz-tools .viz-btn')]
              .filter((e) => !e.closest('.viz-bar') && !(e.classList.contains('viz-btn') && e.closest('.viz-seg')) && !(e.classList.contains('viz-btn') && /^(reset|clear|random|shuffle|new random( input)?|restart)$/i.test(e.textContent.trim())));
            const seen = new Set(); const ctl = [];
            all.forEach((e) => { const k = e.closest('[data-help]') || e; if (!seen.has(k)) { seen.add(k); ctl.push(e); } });
            const bare = ctl.filter((e) => !e.closest('[data-help]')).map((e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 24));
            return { n: ctl.length, bare };
          });
          if (c.n > MAX_CONTROLS) errs.push(`viz "${id}" has ${c.n} controls (max ${MAX_CONTROLS}): keep only the ones the concept needs`);
          if (c.bare.length) errs.push(`viz "${id}" has controls without a help text: ${c.bare.join(', ')}`);
        }
        if (shots) {
          fs.mkdirSync(shots, { recursive: true });
          await page.waitForTimeout(500);
          await figs[i].screenshot({ path: path.join(shots, `${name}--${id}--${width}.png`) });
        }
      }
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) {
        const who = await page.evaluate(() => {
          const w = document.documentElement.clientWidth; const out = [];
          document.querySelectorAll('body *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.right > w + 1 && r.width < w * 3 && !e.closest('.tablewrap') && !e.closest('pre') && out.length < 3) out.push(e.tagName.toLowerCase() + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).split(' ')[0] : '')); });
          return out.join(', ');
        });
        errs.push(`page scrolls sideways by ${over}px at ${width}px (${who})`);
      }
      if (width < 600) {
        // Diagram text must stay readable on a phone, and must not collide with other labels.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 700) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 20)); }
          window.scrollTo(0, 0);
          if (window.DSAFloorText) window.DSAFloorText();
        });
        await page.waitForTimeout(900); // let card and node glides settle before measuring collisions
        const t = await page.evaluate(() => {
          let tiny = 0, overlaps = 0; const ex = [], ox = [];
          document.querySelectorAll('svg').forEach((svg) => {
            const boxes = [];
            svg.querySelectorAll('text').forEach((el) => {
              if (!el.textContent.trim()) return;
              const st = getComputedStyle(el);
              if (st.visibility === 'hidden' || st.display === 'none' || +st.opacity === 0 || el.closest('[opacity="0"], .off')) return;
              for (let a = el.parentElement; a && a !== svg; a = a.parentElement) if (+getComputedStyle(a).opacity < 0.05) return;
              const b = el.getBoundingClientRect();
              if (!b.width || !b.height) return;
              const m = el.getScreenCTM();
              const k = m ? Math.hypot(m.a, m.b) : 1;
              const px = parseFloat(st.fontSize) * k;
              if (px < 10) { tiny++; if (ex.length < 3) ex.push(`"${el.textContent.trim().slice(0, 18)}" ${px.toFixed(1)}px`); }
              boxes.push(b); b.label = el.textContent.trim().slice(0, 14) + (svg.closest('[data-viz]') ? ' @' + svg.closest('[data-viz]').dataset.viz : '');
            });
            for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
              const a = boxes[i], c = boxes[j];
              const w = Math.min(a.right, c.right) - Math.max(a.left, c.left), h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
              if (w > 2 && h > 2 && w * h > 0.35 * Math.min(a.width * a.height, c.width * c.height)) { overlaps++; if (ox.length < 4) ox.push(`"${a.label}" / "${c.label}"`); }
            }
          });
          return { tiny, overlaps, ex, ox };
        });
        if (t.tiny) errs.push(`${t.tiny} diagram label(s) under 10px on a phone, e.g. ${t.ex.join(', ')}`);
        if (t.overlaps) errs.push(`${t.overlaps} pair(s) of diagram labels overlap on a phone, e.g. ${t.ox.join(', ')}`);
      }
      errs.forEach((e) => problems.push(`[${width}px] ${e}`));
      await page.close();
    }
    const uniq = [...new Set(problems)];
    console.log((uniq.length ? 'FAIL ' : 'ok   ') + path.relative(ROOT, file) + `  (${widgets} widgets, ${Math.round(html.length / 1024)} KB)`);
    uniq.forEach((p) => console.log('     - ' + p));
    if (uniq.length) bad++;
  }
  await browser.close();
  console.log(bad ? `${bad} page(s) with problems` : 'all pages ok');
  process.exit(bad ? 1 : 0);
})();
