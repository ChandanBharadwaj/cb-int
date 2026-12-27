#!/usr/bin/env node
/* Guides for interactive charts and animations.
   node tools/ml/guide_check.cjs [-v] [pages]     default: every page under cb-ml

   Fails when a chart (.viz) has no guide, a guide has no steps, a step lacks change / why / watch,
   or an animation (figure.anim) has no .fig-guide and .fig-after.
   -v also prints, for every chart, the numbers and the sentence the chart shows at the start and
   after each "Do it for me". Use it to check that "watch" says what really happens. */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '../..');
const args = process.argv.slice(2), verbose = args.includes('-v');
let pages = args.filter((a) => a !== '-v');
if (!pages.length) {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') ? [path.join(d, e.name)] : []);
  pages = walk(path.join(REPO, 'cb-ml')).map((p) => path.relative(REPO, p)).sort();
}
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => {
  const p = path.join(REPO, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(p, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(p)] || 'text/plain' }); r.end(d || ''); });
}).listen(0, async () => {
  const b = await chromium.launch(); let bad = 0, charts = 0, anims = 0;
  for (const page of pages) {
    const pg = await b.newPage({ viewport: { width: 900, height: 900 } });
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto('http://127.0.0.1:' + srv.address().port + '/' + page.replace(/\\/g, '/'));
    await pg.waitForTimeout(250);
    const res = await pg.evaluate(async (verbose) => {
      const out = [], log = [], txt = (n) => n ? n.textContent.replace(/\s+/g, ' ').trim() : '';
      const state = (v) => [...v.querySelectorAll('.viz-read div')].map(txt).join(' | ') + ' || ' + txt(v.querySelector('.viz-say'));
      let charts = 0, anims = 0;
      for (const v of document.querySelectorAll('.viz')) {
        charts++; const id = v.id || v.dataset.viz, g = v.querySelector('.viz-guide');
        if (!g) { out.push('chart ' + id + ': no guide'); continue; }
        const steps = [...g.querySelectorAll('.viz-steps-all > li')];
        if (!steps.length) out.push('chart ' + id + ': guide has no steps');
        if (!/What it is for:/.test(g.textContent)) out.push('chart ' + id + ': no goal');
        if (!/What to take away:/.test(g.textContent)) out.push('chart ' + id + ': no takeaway');
        steps.forEach((li, i) => ['Change:', 'Why:', 'Watch:'].forEach((k) => { if (!li.textContent.includes(k)) out.push('chart ' + id + ' step ' + (i + 1) + ': no ' + k); }));
        if (verbose) {
          log.push('== ' + id + '\n   start: ' + state(v));
          const btns = [...g.querySelectorAll('.viz-step button')], doit = btns[0], next = btns[2];
          for (let i = 0; i < steps.length; i++) {
            if (!doit.hidden) { doit.click(); await new Promise((r) => setTimeout(r, 30)); log.push('   step ' + (i + 1) + ': ' + state(v)); }
            else log.push('   step ' + (i + 1) + ': (by hand) ' + txt(steps[i]).slice(0, 90));
            next.click();
          }
        }
      }
      for (const f of document.querySelectorAll('figure.anim')) {
        anims++; const id = f.id || 'figure';
        const g = f.querySelector('.fig-guide');
        if (!g) out.push('animation ' + id + ': no .fig-guide');
        else ['What this shows:', 'How to read it:', 'What to watch:'].forEach((k) => { if (!g.textContent.includes(k)) out.push('animation ' + id + ': guide has no "' + k + '"'); });
        if (!f.querySelector('.fig-after')) out.push('animation ' + id + ': no .fig-after');
      }
      return { out, log, charts, anims };
    }, verbose);
    charts += res.charts; anims += res.anims;
    errs.forEach((e) => res.out.push('script error: ' + e));
    if (verbose && res.log.length) console.log(page + '\n' + res.log.join('\n'));
    if (res.out.length) { bad++; console.log('FAIL ' + page + '\n  ' + res.out.join('\n  ')); }
    await pg.close();
  }
  await b.close(); srv.close();
  console.log(pages.length - bad + ' of ' + pages.length + ' pages ok; ' + charts + ' charts, ' + anims + ' animations');
  process.exit(bad ? 1 : 0);
});
