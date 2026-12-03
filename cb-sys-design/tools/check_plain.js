#!/usr/bin/env node
/* Static check for the "teach a newcomer" rules (see AUTHORING.md, "Plain-language rules").
   Usage: node tools/check_plain.js [slug ...]     (no slug = every architecture topic)
   Exit code 1 if any topic has an error. Abbreviation findings are warnings. */
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'docs', 'architecture', 'data');
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
const ALLOW = new Set(('API APIs HTTP HTTPS SQL JSON YAML XML URL URI ID IDs UI OK CPU RAM SSD DNS TCP IP OS IT US EU UK CEO CTO PDF CSV HTML CSS AI ML TV GB MB KB TB MS QA VS AND OR NOT ALL ONE NO YES TODO ' +
  'GET POST PUT DELETE PATCH SELECT FROM WHERE INSERT UPDATE JOIN NULL TRUE FALSE ADR DOC POLICY').split(' '));
let failed = 0;
const strip = (h) => String(h).replace(/<code>[\s\S]*?<\/code>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');

for (const slug of slugs) {
  let D = null;
  global.SD = { register(d) { D = d; global.SD.data = d; }, fmt: { num: String, dur: String, bytes: String } };
  const file = path.join(dir, slug + '.js');
  try { delete require.cache[require.resolve(file)]; require(file); } catch (e) { console.log('✗ ' + slug + ' — cannot load: ' + e.message); failed++; continue; }
  const err = []; const warn = [];
  const sc = D.scenarios || [];
  if (!sc.length) err.push('no scenarios');
  else {
    if (sc[sc.length - 1].id !== 'choose') err.push('last scenario must have id "choose" (which option to pick, and when)');
    sc.forEach((s) => {
      const st = s.steps || [];
      const tagged = st.filter((x) => x.status).length;
      if (tagged < Math.ceil(st.length * 0.6)) err.push(`scenario "${s.id}": only ${tagged}/${st.length} steps have a status`);
      if (st.length && !['choose', 'fix', 'correct', 'wrong', 'tradeoff'].includes(st[st.length - 1].status)) err.push(`scenario "${s.id}": last step must state a judgement (status choose/fix/correct/wrong/tradeoff)`);
      st.forEach((x) => { if (x.status && !['problem', 'wrong', 'fix', 'correct', 'tradeoff', 'choose'].includes(x.status)) err.push(`scenario "${s.id}": unknown status "${x.status}"`); });
    });
  }
  const C = D.calculator;
  if (C) {
    if (!C.intro) err.push('calculator.intro missing');
    (C.inputs || []).forEach((i) => { if (!i.help) err.push('calculator input without help: ' + i.label); });
    (C.outputs || []).forEach((o) => { if (!o.help) err.push('calculator output without help: ' + o.label); });
  }
  const K = D.knobs;
  if (K) {
    const state = {};
    (K.controls || []).forEach((c) => {
      state[c.id] = c.value != null ? c.value : (c.options ? c.options[0].v : c.min);
      if (!c.hint) err.push('control without hint: ' + c.label);
      (c.options || []).forEach((o) => { if (!o.hint) err.push(`option without hint: ${c.label} → ${o.l}`); });
    });
    let r = {};
    try { r = K.evaluate(Object.assign({}, state)) || {}; } catch (e) { err.push('evaluate() threw: ' + e.message); }
    (r.metrics || []).forEach((m) => { if (!m.what && !(K.meterHelp && K.meterHelp[m.k])) err.push('meter without description: ' + m.k); });
    if (!r.verdict) err.push('no verdict for the default state');
  }
  // abbreviations: every all-caps token should be expanded somewhere on the page, e.g. "recovery point objective (RPO)"
  // Everything a reader sees except the sourced history (realWorld) and the code samples,
  // so the trade-off and failure tables and the interview answers are checked too.
  const shown = Object.assign({}, D); delete shown.realWorld; delete shown.code; delete shown.related;
  const text = strip(JSON.stringify(shown, (k, v) => (typeof v === 'function' ? v.toString() : v)))
    .replace(/\\n/g, ' ').replace(/\\'/g, '\'').replace(/\\"/g, '"');
  const seen = new Set();
  (text.match(/\b[A-Z][A-Z0-9]{1,5}s?\b/g) || []).forEach((t) => {
    const a = t.replace(/s$/, '');
    if (seen.has(a) || ALLOW.has(a) || ALLOW.has(t) || /^\d/.test(a)) return;
    seen.add(a);
    const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expanded = new RegExp('\\(' + esc + 's?\\)|\\b' + esc + 's?\\s*\\(|\\b' + esc + '\\b\\s+(stands for|means|is short for)|term"?:\\s*[\'"`][^\'"`]*\\b' + esc + '\\b').test(text);
    if (!expanded) warn.push(a);
  });
  if (err.length) failed++;
  console.log((err.length ? '✗ ' : '✓ ') + slug + (err.length ? '\n    ' + err.join('\n    ') : '') + (warn.length ? '\n    abbreviations never expanded: ' + warn.join(', ') : ''));
}
process.exit(failed ? 1 : 0);
