/* Widgets for pages/51-collaborative-editing.html
   p51-sync    two offline editors (Alice, Bob) on the reader's own text, merged three ways:
               naive index replay, operational transformation, and an RGA list CRDT
   p51-merge   three-way line merge (diff3) of the reader's base / ours / theirs, with conflict hunks
   p51-ot      the transform square for two concurrent operations; random TP1 test and a TP2 counterexample search
   p51-server  a central OT server (Jupiter style) with two clients: revisions, awaiting ack, buffer; latency slider
   p51-rga     RGA character ids: every character with (site, counter), tombstones, and the insert-after tree as runs
   p51-cursor  a local cursor under remote edits: plain index vs relative position (anchored to a character id)
   Every widget runs the real algorithm on input the reader can change. */

(function () {
  if (typeof document === 'undefined' || document.getElementById('p51-style')) return;
  var st = document.createElement('style');
  st.id = 'p51-style';
  st.textContent =
    '.p51-in{width:100%;font:600 .95rem var(--mono);color:var(--text);background:var(--bg-card);border:1px solid var(--border-strong);border-radius:10px;padding:7px 9px;box-sizing:border-box;text-transform:none;letter-spacing:0}' +
    '.p51-in:focus{outline:2px solid var(--accent);border-color:var(--accent)}' +
    '.p51-ta{width:100%;min-height:8.5em;font:500 .8rem/1.45 var(--mono);color:var(--text);background:var(--bg-card);border:1px solid var(--border-strong);border-radius:10px;padding:7px 9px;resize:vertical;box-sizing:border-box;text-transform:none;letter-spacing:0}' +
    '.p51-ta:focus{outline:2px solid var(--accent);border-color:var(--accent)}' +
    '.p51-who-a{color:var(--v-active)}.p51-who-b{color:var(--v-path)}' +
    '.p51-strip{display:flex;flex-wrap:wrap;gap:2px;font:600 .9rem var(--mono);margin:3px 0}' +
    '.p51-c{min-width:1.15em;text-align:center;padding:2px 1px;border-radius:4px;background:var(--v-idle);color:var(--v-idle-ink);white-space:pre}' +
    '.p51-c.a{background:var(--v-active);color:var(--v-active-ink)}.p51-c.b{background:var(--v-path);color:var(--v-path-ink)}' +
    '.p51-c.sp{opacity:.75}.p51-c.wrong{box-shadow:inset 0 -3px 0 var(--v-bad)}' +
    '.p51-res{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:8px}' +
    '.p51-card{border:1px solid var(--border);border-radius:10px;padding:8px 10px;background:var(--bg-card)}' +
    '.p51-card.ok{border-color:var(--v-done)}.p51-card.bad{border-color:var(--v-bad)}' +
    '.p51-card h4{margin:0 0 4px;font:700 .86rem var(--sans);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}' +
    '.p51-card h4 span{font-weight:600;font-size:.8rem}' +
    '.p51-card .ok{color:var(--green)}.p51-card .bad{color:var(--red)}' +
    '.p51-small{font:500 .8rem var(--sans);color:var(--text-soft);margin:2px 0;line-height:1.45}' +
    '.p51-small b{color:var(--text)}' +
    '.p51-log{font:500 .78rem var(--mono);color:var(--text-soft);margin:4px 2px;overflow-wrap:anywhere;line-height:1.5}' +
    '.p51-out{font:500 .8rem/1.5 var(--mono);background:var(--v-stage);border:1px solid var(--border);border-radius:10px;padding:6px 8px;overflow-x:auto;color:var(--text)}' +
    '.p51-out div{white-space:pre;padding:0 5px;border-radius:4px;min-height:1.5em}' +
    '.p51-out .o{box-shadow:inset 3px 0 0 var(--v-active);background:var(--accent-soft)}' +
    '.p51-out .t{box-shadow:inset 3px 0 0 var(--v-path)}' +
    '.p51-out .m{color:var(--v-bad);font-weight:700}' +
    '.p51-out .k{background:var(--red-soft)}' +
    '.p51-out .s{color:var(--text-soft)}' +
    '.p51-ids{display:flex;flex-wrap:wrap;gap:3px;margin:4px 0}' +
    '.p51-id{display:flex;flex-direction:column;align-items:center;min-width:30px;padding:3px 2px;border-radius:6px;background:var(--v-idle);color:var(--v-idle-ink);font:700 .92rem var(--mono);white-space:pre}' +
    '.p51-id i{font:600 .66rem var(--mono);font-style:normal;opacity:.85}' +
    '.p51-id.a{background:var(--v-active);color:var(--v-active-ink)}.p51-id.b{background:var(--v-path);color:var(--v-path-ink)}' +
    '.p51-id.del{background:transparent;color:var(--text-soft);border:1px dashed var(--border-strong);text-decoration:line-through}' +
    '.p51-id.hot{outline:2px solid var(--v-compare);outline-offset:1px}' +
    '.p51-tree{font:500 .8rem/1.4 var(--mono);background:var(--v-stage);border:1px solid var(--border);border-radius:10px;padding:6px 8px;overflow-x:auto;color:var(--text)}' +
    '.p51-tree div{white-space:nowrap;padding:1px 0}' +
    '.p51-tree b{display:inline-block;padding:0 5px;border-radius:5px;background:var(--v-idle);color:var(--v-idle-ink);white-space:pre}' +
    '.p51-tree b.a{background:var(--v-active);color:var(--v-active-ink)}.p51-tree b.b{background:var(--v-path);color:var(--v-path-ink)}' +
    '.p51-tree b.del{background:transparent;border:1px dashed var(--border-strong);color:var(--text-soft);text-decoration:line-through}' +
    '.p51-tree i{font-style:normal;color:var(--text-soft)}' +
    '.p51-doc{display:flex;flex-wrap:wrap;gap:0;font:600 1.02rem var(--mono);padding:10px 8px;background:var(--v-stage);border:1px solid var(--border);border-radius:10px;line-height:2.1}' +
    '.p51-doc span{position:relative;padding:0 2px;cursor:pointer;white-space:pre;border-radius:3px}' +
    '.p51-doc span.b{background:var(--v-path);color:var(--v-path-ink)}' +
    '.p51-doc span.gone{color:var(--text-soft);text-decoration:line-through;opacity:.6}' +
    '.p51-doc span.ci::before,.p51-doc span.cr::after{content:"";position:absolute;top:2px;bottom:2px;width:3px;border-radius:2px}' +
    '.p51-doc span.ci::before{left:-2px;background:var(--v-bad)}' +
    '.p51-doc span.cr::after{left:-2px;background:var(--v-done);top:9px;bottom:-3px}' +
    '.p51-key{display:inline-block;width:12px;height:12px;border-radius:2px;vertical-align:-1px;margin-right:4px}' +
    '.p51-lab{font:600 12px var(--sans);fill:var(--text-soft);dominant-baseline:central}' +
    '.p51-lab.ink{fill:var(--text)}.p51-lab.mono{font-family:var(--mono)}.p51-lab.mid{text-anchor:middle}.p51-lab.end{text-anchor:end}.p51-lab.bold{font-weight:700;fill:var(--text)}' +
    '.p51-box{fill:var(--bg-inset);stroke:var(--border-strong);stroke-width:1.3;transition:stroke .3s,fill .3s}' +
    '.p51-box.hot{stroke:var(--v-compare);stroke-width:2.4}.p51-box.ok{stroke:var(--v-done);stroke-width:2.2}.p51-box.bad{stroke:var(--v-bad);stroke-width:2.2}' +
    '.p51-ln{fill:none;stroke:var(--svg-stroke);stroke-width:1.6}.p51-ln.a{stroke:var(--v-active);stroke-width:2.2}.p51-ln.b{stroke:var(--v-path);stroke-width:2.2}' +
    '.p51-dot{transition:cx .5s,cy .5s}' +
    'tspan.p51-ta-a{fill:var(--v-active);font-weight:800}tspan.p51-ta-b{fill:var(--v-path);font-weight:800}' +
    '@media (prefers-reduced-motion: reduce){.p51-box,.p51-dot{transition:none}}';
  document.head.appendChild(st);
})();

function p51narrow() { return (window.innerWidth || 1000) < 560; }
function p51lab(k, x, y, txt, cls) { return k.s('text', { class: 'p51-lab' + (cls ? ' ' + cls : ''), x: x, y: y, text: txt }); }
var P51_SITE = ['S', 'A', 'B'];
function p51show(ch) { return ch === ' ' ? '\u00b7' : ch; }

/* ------------------------------------------------------------------
   Core algorithms (pure functions; the Java files mirror them)
   ------------------------------------------------------------------ */
/* An operation on one character: { t: 'ins' | 'del', p: index, c: char, s: site id, u: unique char tag } */

/* OT: transform a so that it applies after b; a and b were made on the same document. null = no-op. */
function p51T(a, b) {
  if (!a) return null;
  if (!b) return a;
  var r = { t: a.t, p: a.p, c: a.c, s: a.s, u: a.u };
  if (a.t === 'ins' && b.t === 'ins') { if (b.p < a.p || (b.p === a.p && b.s < a.s)) r.p++; }
  else if (a.t === 'ins' && b.t === 'del') { if (b.p < a.p) r.p--; }
  else if (a.t === 'del' && b.t === 'ins') { if (b.p <= a.p) r.p++; }
  else { if (b.p < a.p) r.p--; else if (b.p === a.p) return null; }
  return r;
}
/* Transform two sequences made on the same document: returns [A after B, B after A]. */
function p51xseq(A, B) {
  var a = A.slice(), outB = [];
  B.forEach(function (b0) {
    var b = b0;
    for (var i = 0; i < a.length; i++) {
      if (!a[i] || !b) continue;
      var na = p51T(a[i], b), nb = p51T(b, a[i]);
      a[i] = na; b = nb;
    }
    outB.push(b);
  });
  return [a.filter(Boolean), outB.filter(Boolean)];
}
/* doc: array of { c, who, u }. Returns false when the index is out of range (the op is skipped). */
function p51apply(doc, op) {
  if (!op) return true;
  if (op.t === 'ins') { if (op.p < 0 || op.p > doc.length) return false; doc.splice(op.p, 0, { c: op.c, who: op.s, u: op.u }); return true; }
  if (op.p < 0 || op.p >= doc.length) return false;
  op.gone = doc[op.p].u;
  doc.splice(op.p, 1);
  return true;
}
function p51mkDoc(text) { var d = []; for (var i = 0; i < text.length; i++) d.push({ c: text[i], who: 0, u: 'S' + (i + 1) }); return d; }
function p51str(doc) { return doc.map(function (x) { return x.c; }).join(''); }

/* Turn one edit of a text box (old -> new) into single-character ops at the editor's own positions. */
function p51diffOps(oldS, newS, site, tag) {
  var pre = 0, ops = [];
  while (pre < oldS.length && pre < newS.length && oldS[pre] === newS[pre]) pre++;
  var suf = 0;
  while (suf < oldS.length - pre && suf < newS.length - pre && oldS[oldS.length - 1 - suf] === newS[newS.length - 1 - suf]) suf++;
  for (var d = 0; d < oldS.length - pre - suf; d++) ops.push({ t: 'del', p: pre, s: site });
  for (var i = pre; i < newS.length - suf; i++) ops.push({ t: 'ins', p: i, c: newS[i], s: site, u: tag() });
  return ops;
}

/* RGA list CRDT. Node: { id: { c: counter, s: site }, ref: parent id key or null, ch, who, del }.
   A new character goes right after its reference character, after any siblings with a bigger id. */
function p51idGt(x, y) { return x.c > y.c || (x.c === y.c && x.s > y.s); }
function p51key(id) { return id ? P51_SITE[id.s] + id.c : null; }
function P51Rga(site) { this.site = site; this.clock = 0; this.nodes = []; this.at = {}; }
P51Rga.prototype.visible = function () { return this.nodes.filter(function (n) { return !n.del; }); };
P51Rga.prototype.text = function () { return this.visible().map(function (n) { return n.ch; }).join(''); };
P51Rga.prototype.indexOfKey = function (key) { for (var i = 0; i < this.nodes.length; i++) if (p51key(this.nodes[i].id) === key) return i; return -1; };
P51Rga.prototype.integrate = function (op) {
  if (op.t === 'del') { var j = this.indexOfKey(op.key); if (j >= 0) this.nodes[j].del = true; return; }
  var k = p51key(op.id);
  if (this.indexOfKey(k) >= 0) return; // already have it: applying twice is harmless
  var i = op.ref == null ? 0 : this.indexOfKey(op.ref) + 1;
  var skipped = [];
  while (i < this.nodes.length && p51idGt(this.nodes[i].id, op.id)) { skipped.push(p51key(this.nodes[i].id)); i++; }
  this.nodes.splice(i, 0, { id: op.id, ref: op.ref, ch: op.ch, who: op.who, u: op.u, del: false });
  this.clock = Math.max(this.clock, op.id.c);
  return skipped;
};
P51Rga.prototype.insertAt = function (pos, ch, who, u) {
  var vis = this.visible(), ref = pos === 0 ? null : p51key(vis[pos - 1].id);
  var op = { t: 'ins', id: { c: this.clock + 1, s: this.site }, ref: ref, ch: ch, who: who == null ? this.site : who, u: u };
  this.integrate(op);
  return op;
};
P51Rga.prototype.deleteAt = function (pos) {
  var n = this.visible()[pos];
  if (!n) return null;
  n.del = true;
  return { t: 'del', key: p51key(n.id), u: n.u };
};
function p51rgaBase(site, text) {
  var r = new P51Rga(site);
  for (var i = 0; i < text.length; i++) r.integrate({ t: 'ins', id: { c: i + 1, s: 0 }, ref: i ? 'S' + i : null, ch: text[i], who: 0, u: 'S' + (i + 1) });
  return r;
}
/* Runs: consecutive characters typed in one go by one site, as Yjs stores them in one Item. */
function p51runs(rga) {
  var runs = [], byKey = {};
  rga.nodes.forEach(function (n, i) {
    var last = runs[runs.length - 1], prev = rga.nodes[i - 1];
    if (last && prev && n.ref === p51key(prev.id) && n.id.s === prev.id.s && n.id.c === prev.id.c + 1 && n.del === prev.del) {
      last.text += n.ch; last.to = n.id; byKey[p51key(n.id)] = last;
    } else {
      var r = { text: n.ch, from: n.id, to: n.id, ref: n.ref, del: n.del, who: n.who, depth: 0 };
      r.depth = n.ref == null ? 0 : byKey[n.ref].depth + 1;
      runs.push(r); byKey[p51key(n.id)] = r;
    }
  });
  return runs;
}

/* Three-way line merge (diff3). Returns [{ kind: 'same'|'ours'|'theirs'|'both'|'conflict', lines, base, ours, theirs }]. */
function p51lcsMap(a, b) {
  var n = a.length, m = b.length, L = [], i, j;
  for (i = 0; i <= n; i++) { L.push(new Array(m + 1).fill(0)); }
  for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  var map = new Array(n).fill(-1);
  i = 0; j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { map[i] = j; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  return map;
}
function p51merge3(base, ours, theirs) {
  var mo = p51lcsMap(base, ours), mt = p51lcsMap(base, theirs), out = [];
  var i = 0, j = 0, k = 0, nb = base.length;
  function eq(x, y) { return x.length === y.length && x.every(function (v, q) { return v === y[q]; }); }
  function chunk(i2, j2, k2) {
    var O = base.slice(i, i2), A = ours.slice(j, j2), B = theirs.slice(k, k2);
    if (!O.length && !A.length && !B.length) return;
    if (eq(A, O)) { if (B.length || O.length) out.push({ kind: 'theirs', lines: B, base: O }); }
    else if (eq(B, O)) out.push({ kind: 'ours', lines: A, base: O });
    else if (eq(A, B)) out.push({ kind: 'both', lines: A, base: O });
    else out.push({ kind: 'conflict', ours: A, base: O, theirs: B });
  }
  while (true) {
    if (i < nb && mo[i] === j && mt[i] === k) { out.push({ kind: 'same', lines: [base[i]] }); i++; j++; k++; continue; }
    var n = i;
    while (n < nb && (mo[n] < 0 || mt[n] < 0)) n++;
    if (n >= nb) { chunk(nb, ours.length, theirs.length); break; }
    chunk(n, mo[n], mt[n]);
    i = n; j = mo[n]; k = mt[n];
  }
  return out;
}

/* ------------------------------------------------------------------
   Shared helpers for the widgets
   ------------------------------------------------------------------ */
function p51textIn(k, value, label, on, o) {
  o = o || {};
  var inp = k.h('input', { type: 'text', class: 'p51-in', value: value, spellcheck: 'false', autocomplete: 'off', 'aria-label': label, maxlength: o.max || 30 });
  inp.addEventListener('input', function () { on(inp.value, inp); });
  inp.addEventListener('keydown', function (e) { e.stopPropagation(); });
  var f = k.h('label', { class: 'viz-field', style: { flex: '1 1 ' + (o.width || 200) + 'px' } }, o.html ? k.h('span', { html: o.html }) : label, inp);
  f.input = inp;
  f.bad = function (yes) { inp.style.borderColor = yes ? 'var(--red)' : ''; };
  if (o.help) k.explain(o.name || label, o.help, f);
  return f;
}
function p51strip(k, doc, wrongSet) {
  return k.h('div', { class: 'p51-strip' }, doc.map(function (x) {
    var cls = 'p51-c' + (x.who === 1 ? ' a' : x.who === 2 ? ' b' : '') + (x.c === ' ' ? ' sp' : '') + (wrongSet && wrongSet[x.u] ? ' wrong' : '');
    return k.h('span', { class: cls, text: p51show(x.c) });
  }));
}
function p51keyHtml() {
  return '<span class="p51-key" style="background:var(--v-idle);border:1px solid var(--border-strong)"></span>start text ' +
    '&nbsp; <span class="p51-key" style="background:var(--v-active)"></span>typed by Alice &nbsp; <span class="p51-key" style="background:var(--v-path)"></span>typed by Bob';
}
function p51opTxt(op) {
  if (!op) return 'no-op';
  return op.t === 'ins' ? 'ins \u2018' + p51show(op.c) + '\u2019@' + op.p : 'del @' + op.p;
}

/* ------------------------------------------------------------------
   1. Two offline editors, merged three ways
   ------------------------------------------------------------------ */
DSA.viz('p51-sync', function (body, k) {
  var PRESETS = {
    team: ['Lunch at noon', 'Team lunch at noon', 'Lunch at 1pm'],
    same: ['Ship it', 'Ship it now', 'Ship it today'],
    fix: ['teh cat sat', 'the cat sat', 'teh cat sat down']
  };
  var base, aText, bText, aOps, bOps, uid;
  function tagA() { return 'A' + (++uid); }
  function tagB() { return 'B' + (++uid); }
  function load(p) {
    base = p[0]; aText = base; bText = base; aOps = []; bOps = []; uid = 0;
    fBase.input.value = base; fA.input.value = base; fB.input.value = base;
    typeA(p[1]); typeB(p[2]);
    fA.input.value = aText; fB.input.value = bText;
    run();
  }
  function typeA(v) { aOps = aOps.concat(p51diffOps(aText, v, 1, tagA)); aText = v; }
  function typeB(v) { bOps = bOps.concat(p51diffOps(bText, v, 2, tagB)); bText = v; }

  var fBase = p51textIn(k, '', 'Start text (both have it)', function (v) {
    base = v; aText = v; bText = v; aOps = []; bOps = []; uid = 0; fA.input.value = v; fB.input.value = v; run();
  }, { width: 240, max: 24, name: 'Start text',
    help: 'The text both people had before going offline, up to 24 characters. Typing here starts over: both copies become this text and the edit lists empty, so you can build your own case from scratch.' });
  var EDITS = 'Each box is one person\'s offline copy; every keystroke is recorded as an insert or delete at an index (listed above the results). Type in both near the same spot and card 1 breaks: an index from one copy points at different text in the other. Cards 2 and 3 keep both copies equal and every typed character.';
  var fA = p51textIn(k, '', 'Alice edits offline', function (v) { if (aOps.length > 80) { fA.input.value = aText; return; } typeA(v); run(); }, { width: 200, max: 30, html: '<span class="p51-who-a">Alice</span> edits, offline', name: 'Alice and Bob', help: EDITS });
  var fB = p51textIn(k, '', 'Bob edits offline', function (v) { if (bOps.length > 80) { fB.input.value = bText; return; } typeB(v); run(); }, { width: 200, max: 30, html: '<span class="p51-who-b">Bob</span> edits, offline', name: 'Alice and Bob', help: EDITS });
  var seg = k.seg([['team', 'Edits far apart'], ['same', 'Same spot'], ['fix', 'Fix and extend']], 'team', function (v) { load(PRESETS[v]); },
    { name: 'Example', help: 'Loads a start text and two sets of edits. <b>Edits far apart</b>: one edit near each end. <b>Same spot</b>: both type at the end, so the order of the two insertions must be decided the same way on both copies. <b>Fix and extend</b>: one fixes a typo while the other appends.' });
  var log = k.h('div', { class: 'p51-log' });
  var res = k.h('div', { class: 'p51-res' });
  body.appendChild(k.tools(k.h('span', { class: 'viz-label', text: 'Example' }), seg));
  body.appendChild(k.tools(fBase));
  body.appendChild(k.tools(fA, fB));
  body.appendChild(log);
  body.appendChild(k.h('div', { class: 'p51-small', html: p51keyHtml() + ' &nbsp; <span class="p51-key" style="box-shadow:inset 0 -3px 0 var(--v-bad);background:var(--v-idle)"></span>wrong character deleted or kept' }));
  body.appendChild(res);

  function intended() {
    // what both people meant: every inserted character survives, exactly the characters each one deleted are gone
    var da = p51mkDoc(base), db = p51mkDoc(base), gone = {}, added = {};
    aOps.forEach(function (o) { var c = Object.assign({}, o); p51apply(da, c); if (c.gone) gone[c.gone] = 1; if (c.t === 'ins') added[c.u] = c.c; });
    bOps.forEach(function (o) { var c = Object.assign({}, o); p51apply(db, c); if (c.gone) gone[c.gone] = 1; if (c.t === 'ins') added[c.u] = c.c; });
    return { gone: gone, added: added };
  }
  function judge(doc, want) {
    var have = {}, wrong = {}, probs = [];
    doc.forEach(function (x) { have[x.u] = 1; if (want.gone[x.u]) { wrong[x.u] = 1; } });
    var kept = doc.filter(function (x) { return want.gone[x.u]; }).map(function (x) { return x.c; });
    if (kept.length) probs.push('kept \u2018' + kept.join('').replace(/ /g, '\u00b7') + '\u2019 that someone deleted');
    var lostIns = Object.keys(want.added).filter(function (u) { return !have[u] && !want.gone[u]; });
    var baseLost = p51mkDoc(base).filter(function (x) { return !have[x.u] && !want.gone[x.u]; });
    if (baseLost.length) probs.push('deleted \u2018' + baseLost.map(function (x) { return x.c; }).join('').replace(/ /g, '\u00b7') + '\u2019 that nobody deleted');
    if (lostIns.length) probs.push('lost ' + lostIns.length + ' typed character' + (lostIns.length > 1 ? 's' : ''));
    return { wrong: wrong, probs: probs };
  }
  function card(title, sub, docA, docB, want, extra) {
    var same = p51str(docA) === p51str(docB) && docA.length === docB.length;
    var jA = judge(docA, want), jB = judge(docB, want);
    var intentOk = !jA.probs.length && !jB.probs.length;
    var c = k.h('div', { class: 'p51-card ' + (same && intentOk ? 'ok' : 'bad') },
      k.h('h4', title, k.h('span', { html: (same ? '<span class="ok">both copies equal</span>' : '<span class="bad">copies differ</span>') + ' \u00b7 ' + (intentOk ? '<span class="ok">intent kept</span>' : '<span class="bad">intent broken</span>') })),
      k.h('div', { class: 'p51-small', html: '<b class="p51-who-a">Alice</b> ends with' }), p51strip(k, docA, jA.wrong),
      k.h('div', { class: 'p51-small', html: '<b class="p51-who-b">Bob</b> ends with' }), p51strip(k, docB, jB.wrong),
      k.h('div', { class: 'p51-small', html: sub + (extra ? ' ' + extra : '') + (jA.probs.length ? ' Alice\u2019s copy ' + jA.probs.join('; ') + '.' : '') + (jB.probs.length ? ' Bob\u2019s copy ' + jB.probs.join('; ') + '.' : '') }));
    return c;
  }
  function run() {
    var want = intended();
    log.innerHTML = '<span class="p51-who-a">Alice</span> made ' + aOps.length + ' op' + (aOps.length === 1 ? '' : 's') + ': ' + (aOps.slice(0, 8).map(p51opTxt).join(', ') || 'none') + (aOps.length > 8 ? ', \u2026' : '') +
      '<br><span class="p51-who-b">Bob</span> made ' + bOps.length + ' op' + (bOps.length === 1 ? '' : 's') + ': ' + (bOps.slice(0, 8).map(p51opTxt).join(', ') || 'none') + (bOps.length > 8 ? ', \u2026' : '');
    // naive: each side replays the other side's ops at their original indexes
    var nA = p51mkDoc(base), nB = p51mkDoc(base), skipped = 0;
    aOps.forEach(function (o) { p51apply(nA, Object.assign({}, o)); });
    bOps.forEach(function (o) { if (!p51apply(nA, Object.assign({}, o))) skipped++; });
    bOps.forEach(function (o) { p51apply(nB, Object.assign({}, o)); });
    aOps.forEach(function (o) { if (!p51apply(nB, Object.assign({}, o))) skipped++; });
    // OT: transform the other side's ops past your own
    var x = p51xseq(aOps, bOps), oA = p51mkDoc(base), oB = p51mkDoc(base);
    aOps.forEach(function (o) { p51apply(oA, Object.assign({}, o)); });
    x[1].forEach(function (o) { p51apply(oA, Object.assign({}, o)); });
    bOps.forEach(function (o) { p51apply(oB, Object.assign({}, o)); });
    x[0].forEach(function (o) { p51apply(oB, Object.assign({}, o)); });
    // RGA: replay each side's edits on its own replica to get id-based ops, then exchange
    var rA = p51rgaBase(1, base), rB = p51rgaBase(2, base), sentA = [], sentB = [];
    aOps.forEach(function (o) { sentA.push(o.t === 'ins' ? rA.insertAt(o.p, o.c, 1, o.u) : rA.deleteAt(o.p)); });
    bOps.forEach(function (o) { sentB.push(o.t === 'ins' ? rB.insertAt(o.p, o.c, 2, o.u) : rB.deleteAt(o.p)); });
    sentB.forEach(function (o) { if (o) rA.integrate(o); });
    sentA.forEach(function (o) { if (o) rB.integrate(o); });
    function rdoc(r) { return r.visible().map(function (n) { return { c: n.ch, who: n.who, u: n.u }; }); }
    var tomb = rA.nodes.length - rA.visible().length;
    res.textContent = '';
    res.appendChild(card('1. Replay the other\u2019s edits at the same indexes', 'Each copy applies its own edits, then the other person\u2019s edits at the positions they had on the other machine.', nA, nB, want, skipped ? skipped + ' edit' + (skipped > 1 ? 's pointed' : ' pointed') + ' past the end and were dropped.' : ''));
    res.appendChild(card('2. Operational transformation', 'Each copy shifts the incoming edits past its own edits first (Alice has site id 1, Bob 2, so on a tie Alice\u2019s text goes first).', oA, oB, want));
    res.appendChild(card('3. RGA list CRDT', 'Every character carries an id; an insert names the id of the character to its left. Ties go to the bigger id.', rdoc(rA), rdoc(rB), want, tomb ? 'Each copy also keeps ' + tomb + ' deleted character' + (tomb > 1 ? 's' : '') + ' as tombstones.' : ''));
  }
  load(PRESETS.team);
});

/* ------------------------------------------------------------------
   2. Three-way merge
   ------------------------------------------------------------------ */
function p51ta(k, value, label, on) {
  var ta = k.h('textarea', { class: 'p51-ta', spellcheck: 'false', 'aria-label': label, rows: 7 });
  ta.value = value;
  var t = null;
  ta.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { on(ta.value); }, 250); });
  ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
  var f = k.h('label', { class: 'viz-field', style: { flex: '1 1 200px' } }, label, ta);
  f.ta = ta;
  return f;
}
DSA.viz('p51-merge', function (body, k) {
  var B0 = 'server.port=8080\ndb.url=jdbc:postgresql://db/app\ndb.pool=10\ncache.ttl=60\nlog.level=INFO';
  var O0 = 'server.port=8081\ndb.url=jdbc:postgresql://db/app\ndb.pool=20\ncache.ttl=60\nlog.level=INFO';
  var T0 = 'server.port=8080\ndb.url=jdbc:postgresql://db/app\ndb.pool=15\ncache.ttl=60\nlog.level=DEBUG\nfeature.x=true';
  var style = 'diff3';
  var FILES = 'The three versions of one config file, up to 40 lines each. A line changed on one side only is taken from that side; a line changed on both sides in different ways becomes a conflict hunk. Edit the same line differently in ours and theirs to add a conflict; make them equal and it disappears.';
  var fB = p51ta(k, B0, 'Base (the merge base)', run), fO = p51ta(k, O0, 'Ours (your branch)', run), fT = p51ta(k, T0, 'Theirs (their branch)', run);
  var files = k.tools(fB, fO, fT);
  k.explain('Base, ours, theirs', FILES, files);
  var seg = k.seg([['diff3', 'conflictStyle = diff3'], ['merge', 'conflictStyle = merge']], style, function (v) { style = v; run(); },
    { name: 'Conflict style', help: 'How Git writes a conflict. <b>merge</b> shows only ours and theirs. <b>diff3</b> adds the <code>|||||||</code> base section, so you can see what each side changed: if ours equals the base, only theirs really changed that line.' });
  var out = k.h('div', { class: 'p51-out' });
  var vars = k.vars();
  var note = k.h('div', { class: 'p51-small' });
  body.appendChild(files);
  body.appendChild(k.tools(seg));
  body.appendChild(out);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.h('div', { class: 'p51-small', html: '<span class="p51-key" style="background:var(--accent-soft);box-shadow:inset 3px 0 0 var(--v-active)"></span>taken from ours &nbsp; <span class="p51-key" style="box-shadow:inset 3px 0 0 var(--v-path)"></span>taken from theirs &nbsp; <span class="p51-key" style="background:var(--red-soft)"></span>conflict' }));
  function lines(t) { var a = String(t).replace(/\r/g, '').split('\n'); if (a.length && a[a.length - 1] === '') a.pop(); return a.slice(0, 40); }
  function run() {
    var b = lines(fB.ta.value), o = lines(fO.ta.value), t = lines(fT.ta.value);
    var res = p51merge3(b, o, t), conf = 0, fromO = 0, fromT = 0, both = 0;
    out.textContent = '';
    function line(txt, cls) { out.appendChild(k.h('div', { class: cls || '', text: txt === '' ? ' ' : txt })); }
    res.forEach(function (h) {
      if (h.kind === 'same') line(h.lines[0]);
      else if (h.kind === 'ours') { fromO++; h.lines.forEach(function (x) { line(x, 'o'); }); }
      else if (h.kind === 'theirs') { fromT++; h.lines.forEach(function (x) { line(x, 't'); }); }
      else if (h.kind === 'both') { both++; h.lines.forEach(function (x) { line(x, 'o'); }); }
      else {
        conf++;
        line('<<<<<<< ours', 'm k');
        h.ours.forEach(function (x) { line(x, 'k'); });
        if (style === 'diff3') { line('||||||| base', 'm k'); h.base.forEach(function (x) { line(x, 'k s'); }); }
        line('=======', 'm k');
        h.theirs.forEach(function (x) { line(x, 'k'); });
        line('>>>>>>> theirs', 'm k');
      }
    });
    vars.set({ 'hunks from ours': fromO, 'from theirs': fromT, 'same on both': both, conflicts: conf });
    note.innerHTML = conf
      ? '<b>' + conf + ' conflict' + (conf > 1 ? 's' : '') + '.</b> In each one, both sides changed the same base lines in different ways, so no rule can pick. ' + (style === 'diff3' ? 'The <code>|||||||</code> section shows the base, which tells you what each side changed.' : 'Without the base section you cannot tell which side changed what; switch to diff3.')
      : '<b>No conflicts.</b> Every changed region was changed on one side only (or the same way on both), so the merge took that side\u2019s version.';
  }
  run();
});

/* ------------------------------------------------------------------
   3. The transform square, TP1 and TP2
   ------------------------------------------------------------------ */
function p51tp1Random(rnd, n) {
  var fails = 0;
  for (var t = 0; t < n; t++) {
    var len = 1 + Math.floor(rnd() * 8), s = '';
    for (var i = 0; i < len; i++) s += 'abcdefgh'[i];
    function mk(site) {
      var ins = rnd() < 0.5;
      return ins ? { t: 'ins', p: Math.floor(rnd() * (len + 1)), c: site === 1 ? 'X' : 'Y', s: site, u: 'n' + site } : { t: 'del', p: Math.floor(rnd() * len), s: site };
    }
    var a = mk(1), b = mk(2);
    var d1 = p51mkDoc(s), d2 = p51mkDoc(s);
    p51apply(d1, a); p51apply(d1, p51T(b, a));
    p51apply(d2, b); p51apply(d2, p51T(a, b));
    if (p51str(d1) !== p51str(d2)) fails++;
  }
  return fails;
}
function p51tp2Search(rnd, tries) {
  for (var t = 0; t < tries; t++) {
    var len = 1 + Math.floor(rnd() * 4), s = 'abcd'.slice(0, len), ops = [];
    for (var q = 1; q <= 3; q++) {
      ops.push(rnd() < 0.6 ? { t: 'ins', p: Math.floor(rnd() * (len + 1)), c: 'xyz'[q - 1], s: q, u: 'n' + q } : { t: 'del', p: Math.floor(rnd() * len), s: q });
    }
    var a = ops[0], b = ops[1], c = ops[2];
    var c1 = p51T(p51T(c, a), p51T(b, a)), c2 = p51T(p51T(c, b), p51T(a, b));
    var d1 = p51mkDoc(s), d2 = p51mkDoc(s);
    p51apply(d1, a); p51apply(d1, p51T(b, a)); p51apply(d1, c1);
    p51apply(d2, b); p51apply(d2, p51T(a, b)); p51apply(d2, c2);
    if (p51str(d1) !== p51str(d2)) return { s: s, a: a, b: b, c: c, r1: p51str(d1), r2: p51str(d2), c1: c1, c2: c2 };
  }
  return null;
}
DSA.viz('p51-ot', function (body, k) {
  var NARROW = p51narrow(), W = NARROW ? 340 : 440, H = 236;
  var base = 'abcdef', A = { t: 'ins', p: 2, c: 'X', s: 1 }, B = { t: 'ins', p: 2, c: 'Y', s: 2 }, mode = 'ot';
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'transform square: two paths from the start text to the merged text' });
  var bw = NARROW ? 124 : 150, xl = 4, xr = W - 4 - bw, yt = 6, yb = 150, bh = 40;
  function box(x, y, h) { var r = k.s('rect', { class: 'p51-box', x: x, y: y, width: bw, height: h, rx: 8 }); svg.appendChild(r); return r; }
  var bTop = box(xl, yt, bh), bRight = box(xr, yt, bh), bLeft = box(xl, yb, bh), bBot = box(xr, yb, 76);
  var tTop = p51lab(k, xl + bw / 2, yt + 20, '', 'mid mono ink'), tRight = p51lab(k, xr + bw / 2, yt + 20, '', 'mid mono ink'), tLeft = p51lab(k, xl + bw / 2, yb + 20, '', 'mid mono ink');
  var tBot1 = p51lab(k, xr + bw / 2, yb + 16, '', 'mid mono ink'), tBot2 = p51lab(k, xr + bw / 2, yb + 38, '', 'mid mono ink'), tBot3 = p51lab(k, xr + bw / 2, yb + 60, '', 'mid');
  [tTop, tRight, tLeft, tBot1, tBot2, tBot3].forEach(function (t) { svg.appendChild(t); });
  var defs = k.s('defs', k.s('marker', { id: 'p51ar', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--svg-stroke)' })));
  svg.appendChild(defs);
  function arrow(d, cls) { var p = k.s('path', { class: 'p51-ln ' + cls, d: d, 'marker-end': 'url(#p51ar)' }); svg.insertBefore(p, svg.firstChild); return p; }
  arrow('M' + (xl + bw) + ',' + (yt + 20) + ' H' + (xr - 2), 'b');
  arrow('M' + (xl + bw / 2) + ',' + (yt + bh) + ' V' + (yb - 2), 'a');
  arrow('M' + (xl + bw) + ',' + (yb + 20) + ' H' + (xr - 2), 'b');
  arrow('M' + (xr + bw / 2) + ',' + (yt + bh) + ' V' + (yb - 2), 'a');
  var lB = p51lab(k, (xl + bw + xr) / 2, yt + 8, '', 'mid ink'), lBp = p51lab(k, (xl + bw + xr) / 2, yb + 8, '', 'mid ink');
  var lA = p51lab(k, xl + bw / 2 + 6, 78, '', 'ink'), lAp = p51lab(k, xr + bw / 2 - 6, 112, '', 'end ink');
  [lB, lBp, lA, lAp].forEach(function (t) { svg.appendChild(t); });

  var note = k.h('div', { class: 'p51-small' });
  var test = k.h('div', { class: 'p51-small' });
  function opControls(which) {
    var op = which === 'A' ? A : B;
    var kind = k.seg([['ins', 'insert'], ['del', 'delete']], op.t, function (v) { op.t = v; sync(); draw(); });
    var pos = k.slider({ label: 'position', min: 0, max: base.length, value: op.p, width: 140, on: function (v) { op.p = v; draw(); } });
    function sync() { var mx = op.t === 'ins' ? base.length : base.length - 1; pos.input.max = mx; if (op.p > mx) { op.p = mx; pos.set(mx); } }
    var row = k.tools(k.h('span', { class: 'viz-label', html: which === 'A' ? '<span class="p51-who-a">Alice</span>' : '<span class="p51-who-b">Bob</span>' }), kind, pos);
    if (which === 'A') k.explain('Alice\'s edit', 'One edit on <code>abcdef</code>: insert <b>X</b> before the given index, or delete the character at it. Alice is site 1. Move it and watch the two labels on the right: B\u2032 is Bob\'s edit with its index shifted past Alice\'s.', row);
    else k.explain('Bob\'s edit', 'The same for Bob, who inserts <b>Y</b> and is site 2. Put both inserts at the same index: that is a tie, and the lower site id (Alice) goes first on both paths. Make both delete the same index: the second delete becomes a no-op.', row);
    return { el: row, sync: sync };
  }
  var cA = opControls('A'), cB = opControls('B');
  var modeSeg = k.seg([['ot', 'Transform'], ['naive', 'Apply as is']], mode, function (v) { mode = v; draw(); },
    { name: 'Transform or not', help: '<b>Transform</b> shifts each incoming edit past the edit already applied, so both paths end at the same text (rule TP1). <b>Apply as is</b> uses the original indexes: as soon as one edit lands at or before the other\'s index, the bottom box turns red, because the two copies disagree or (two deletes at one index) agree on a text with one character too many removed.' });
  body.appendChild(k.tools(modeSeg));
  body.appendChild(cA.el);
  body.appendChild(cB.el);
  body.appendChild(k.stage(svg));
  body.appendChild(note);
  var tests = k.tools(k.button('Test TP1 on 2,000 random pairs', function () {
    var f = p51tp1Random(k.rng(Date.now() % 100000), 2000);
    test.innerHTML = '<b>' + (f ? f + ' failures' : 'All 2,000 pairs converged.') + '</b> Each pair: random start text, a random insert or delete for each person, both orders applied with the transform.';
  }), k.button('Search for a TP2 failure', function () {
    var r = p51tp2Search(k.rng(7 + Math.floor(Math.random() * 1000)), 200000);
    test.innerHTML = r ? 'Found one. Start <code>' + r.s + '</code>; three people make <code>' + p51opTxt(r.a) + '</code> (site 1), <code>' + p51opTxt(r.b) + '</code> (site 2) and <code>' + p51opTxt(r.c) + '</code> (site 3). Transforming the third op past the other two in one order gives <code>' + p51opTxt(r.c1) + '</code> and the text <b>' + r.r1 + '</b>; the other order gives <code>' + p51opTxt(r.c2) + '</code> and <b>' + r.r2 + '</b>. These simple functions satisfy TP1 but not TP2, so they need a central server that fixes one order.' : 'No failure found in this run; press again.';
  }));
  k.explain('Test buttons', '<b>TP1</b> runs 2,000 random pairs of edits through the square and finds no failure: two people always converge. <b>TP2</b> searches with three people and finds a case where transforming the third edit in two different orders gives two different texts. That is why practical OT systems route every edit through one server that fixes the order.', tests);
  body.appendChild(tests);
  body.appendChild(test);
  cA.sync(); cB.sync();

  function draw() {
    var a = { t: A.t, p: A.p, c: A.c, s: 1, u: 'a' }, b = { t: B.t, p: B.p, c: B.c, s: 2, u: 'b' };
    var ap = mode === 'ot' ? p51T(a, b) : a, bp = mode === 'ot' ? p51T(b, a) : b;
    var d0 = p51mkDoc(base), dA = p51mkDoc(base), dB = p51mkDoc(base), dAB = p51mkDoc(base), dBA = p51mkDoc(base);
    p51apply(dA, a); p51apply(dB, b);
    p51apply(dAB, a); var okL = p51apply(dAB, bp);
    p51apply(dBA, b); var okR = p51apply(dBA, ap);
    function fill(t, doc) {
      t.textContent = '';
      doc.forEach(function (x) { t.appendChild(k.s('tspan', { class: x.who ? (x.u === 'a' ? 'p51-ta-a' : 'p51-ta-b') : '', text: x.c })); });
    }
    function setW(x) { return x.map(function (y) { return { c: y.c, who: y.u === 'a' || y.u === 'b' ? 1 : 0, u: y.u }; }); }
    fill(tTop, setW(d0)); fill(tRight, setW(dB)); fill(tLeft, setW(dA));
    var s1 = p51str(dAB), s2 = p51str(dBA), same = s1 === s2;
    /* what both people meant: the transformed result (TP1 makes both orders give it) */
    var dRef = p51mkDoc(base); p51apply(dRef, a); p51apply(dRef, p51T(b, a));
    var ref = p51str(dRef), wrong = mode === 'naive' && same && s1 !== ref;
    lB.textContent = 'B: ' + p51opTxt(b);
    lA.textContent = 'A: ' + p51opTxt(a);
    lBp.textContent = (mode === 'ot' ? 'B\u2032: ' : 'B: ') + p51opTxt(bp);
    lAp.textContent = (mode === 'ot' ? 'A\u2032: ' : 'A: ') + p51opTxt(ap);
    fill(tBot1, setW(dAB)); fill(tBot2, setW(dBA));
    tBot3.textContent = wrong ? 'agree, but wrong' : same ? 'both paths agree' : 'the paths disagree';
    bBot.setAttribute('class', 'p51-box ' + (same && !wrong ? 'ok' : 'bad'));
    var why;
    if (mode === 'naive') why = 'Without a transform, each side applies the other\u2019s op at its original index. ' + (wrong && a.t === 'del' && b.t === 'del' && a.p === b.p
        ? 'Both deleted <b>' + base[a.p] + '</b> at index ' + a.p + '. Each side then applies the other\u2019s delete at the same index again, which now holds the next character, <b>' + (base[a.p + 1] || '') + '</b>. Both copies read <b>' + s1 + '</b>: they agree, but two characters are gone where both people removed one. The intended text is <b>' + ref + '</b>; the transform turns the second delete into a no-op.'
        : wrong ? 'Both copies read <b>' + s1 + '</b>, but that is not what the two people meant: with the transform the result is <b>' + ref + '</b>.'
        : same && okL && okR ? 'Here the result happens to match, because neither op moved the other\u2019s target.' : same ? 'The texts match only because an op was dropped.' : 'The two copies now differ: <b>' + s1 + '</b> and <b>' + s2 + '</b>.');
    else {
      var r;
      if (a.t === 'ins' && b.t === 'ins') r = a.p === b.p ? 'Both insert at index ' + a.p + ': a tie. The lower site id goes first, so ' + (a.s < b.s ? 'Alice\u2019s ' + a.c + ' stays at ' + a.p + ' and Bob\u2019s ' + b.c + ' moves to ' + bp.p : 'Bob\u2019s ' + b.c + ' stays at ' + b.p + ' and Alice\u2019s ' + a.c + ' moves to ' + ap.p) + '. Without the tie-break both sides would put their own character first and disagree.' : 'Two inserts at different indexes: the later one shifts right by one, because the earlier insert pushed it along.';
      else if (a.t === 'del' && b.t === 'del') r = a.p === b.p ? 'Both delete the same character. The second delete must become a no-op, or it would remove a neighbour.' : 'Two deletes: the later index shifts left by one, because the earlier delete pulled it back.';
      else r = 'An insert and a delete: an insert before (or at) the deleted index pushes the delete right; a delete before the insert pulls the insert left.';
      why = r + ' Rule TP1 holds: A then B\u2032 gives the same text as B then A\u2032, <b>' + s1 + '</b>.';
    }
    if (!okL || !okR) why += ' (One op fell outside the text and was skipped.)';
    note.innerHTML = why;
  }
  draw();
});

/* ------------------------------------------------------------------
   4. A central OT server with two clients (Jupiter / ot.js style)
   ------------------------------------------------------------------ */
function p51jupiter(base, words, lat) {
  // words: [aliceWord, bobWord]; each client types one char per tick at its cursor; messages take lat ticks.
  var frames = [], t = 0, msgs = [], seq = 0;
  var server = { doc: p51mkDoc(base), log: [] };
  var cl = [1, 2].map(function (site) {
    return { site: site, name: site === 1 ? 'Alice' : 'Bob', doc: p51mkDoc(base), rev: 0, out: null, buf: null, cur: site === 1 ? 0 : base.length, typed: 0, sent: 0, word: words[site - 1], start: site === 1 ? 0 : 1 };
  });
  var uid = 0;
  function stateOf(c) { return c.out ? (c.buf ? 'awaiting ack + buffer' : 'awaiting ack') : 'synchronized'; }
  function snap(note, hot) {
    frames.push({ t: t, note: note, hot: hot || {},
      server: { doc: server.doc.map(function (x) { return Object.assign({}, x); }), rev: server.log.length },
      cl: cl.map(function (c) { return { doc: c.doc.map(function (x) { return Object.assign({}, x); }), rev: c.rev, state: stateOf(c), out: c.out ? c.out.length : 0, buf: c.buf ? c.buf.length : 0 }; }),
      msgs: msgs.map(function (m) { return { from: m.from, to: m.to, kind: m.kind, sent: m.sent, at: m.at, label: m.label }; }) });
  }
  function send(from, to, kind, payload, label) { msgs.push({ from: from, to: to, kind: kind, p: payload, sent: t, at: t + lat, seq: seq++, label: label }); }
  function opsTxt(ops) { return ops.length ? ops.map(p51opTxt).join(', ') : 'nothing left'; }
  function moveCursor(c, ops) {
    // the typing position moves like an insert of this client would: past earlier inserts, and past ties from lower site ids
    ops.forEach(function (o) {
      if (o.t === 'ins' && (o.p < c.cur || (o.p === c.cur && o.s < c.site))) c.cur++;
      else if (o.t === 'del' && o.p < c.cur) c.cur--;
    });
  }
  snap('Everyone starts with <b>' + base + '</b> at revision 0. Alice will type <b>' + words[0] + '</b> at the start, Bob types <b>' + words[1] + '</b> at the end. Each message takes ' + lat + ' tick' + (lat > 1 ? 's' : '') + ' to arrive.');
  var guard = 0;
  while (guard++ < 400) {
    var due = msgs.filter(function (m) { return m.at <= t; }).sort(function (x, y) { return x.at - y.at || x.seq - y.seq; });
    due.forEach(function (m) {
      msgs.splice(msgs.indexOf(m), 1);
      if (m.to === 0) {
        var c = cl[m.from - 1], ops = m.p.ops, r = m.p.rev, before = opsTxt(ops);
        for (var i = r; i < server.log.length; i++) ops = p51xseq(ops, server.log[i].ops)[0];
        ops.forEach(function (o) { p51apply(server.doc, Object.assign({}, o)); });
        server.log.push({ from: c.site, ops: ops });
        send(0, c.site, 'ack', null, 'ack');
        var other = cl[2 - c.site];
        send(0, other.site, 'op', ops, 'op');
        var behind = server.log.length - 1 - r;
        snap('The server gets ' + c.name + '\u2019s <code>' + before + '</code>, made at revision ' + r + '. ' + (behind ? 'The server is ' + behind + ' revision' + (behind > 1 ? 's' : '') + ' ahead, so it transforms the op past those first: <code>' + opsTxt(ops) + '</code>. ' : 'Nothing happened since revision ' + r + ', so it applies the op as is. ') + 'It stores it as revision ' + server.log.length + ', acknowledges ' + c.name + ' and forwards it to ' + other.name + '.', { s: 1 });
      } else {
        var c2 = cl[m.to - 1];
        if (m.kind === 'ack') {
          c2.rev++;
          c2.out = c2.buf; c2.buf = null;
          if (c2.out) { c2.sent++; send(c2.site, 0, 'op', { rev: c2.rev, ops: c2.out }, 'op'); snap(c2.name + ' gets the ack and moves to revision ' + c2.rev + '. The buffer (<code>' + opsTxt(c2.out) + '</code>) becomes the new op in flight, sent with revision ' + c2.rev + '.', { c: c2.site }); }
          else snap(c2.name + ' gets the ack: revision ' + c2.rev + '. Nothing is waiting, so the client is synchronized.', { c: c2.site });
        } else {
          var R = m.p, x, msg = 'Remote op <code>' + opsTxt(R) + '</code> reaches ' + c2.name + '. ';
          if (c2.out) { x = p51xseq(c2.out, R); c2.out = x[0]; R = x[1]; }
          if (c2.buf) { x = p51xseq(c2.buf, R); c2.buf = x[0]; R = x[1]; }
          R.forEach(function (o) { p51apply(c2.doc, Object.assign({}, o)); });
          moveCursor(c2, R);
          c2.rev++;
          msg += (c2.out ? 'Her own ops are still unacknowledged, so the remote op is transformed past them and applied as <code>' + opsTxt(R) + '</code>; her pending ops are transformed too. ' : 'No pending ops, so it applies as is. ') + 'Revision ' + c2.rev + '.';
          snap(msg.replace('Her own', c2.site === 2 ? 'His own' : 'Her own').replace('her pending', c2.site === 2 ? 'his pending' : 'her pending'), { c: c2.site });
        }
      }
    });
    cl.forEach(function (c) {
      if (c.typed < c.word.length && t >= c.start + c.typed) {
        var o = { t: 'ins', p: c.cur, c: c.word[c.typed], s: c.site, u: 'j' + (++uid) };
        p51apply(c.doc, Object.assign({}, o));
        c.cur++; c.typed++;
        if (!c.out) { c.out = [o]; c.sent++; send(c.site, 0, 'op', { rev: c.rev, ops: [o] }, 'op'); snap(c.name + ' types <b>' + o.c + '</b> and sees it at once (<code>' + p51opTxt(o) + '</code>). Nothing is in flight, so it is sent now, tagged with revision ' + c.rev + '.', { c: c.site }); }
        else { c.buf = (c.buf || []).concat([o]); snap(c.name + ' types <b>' + o.c + '</b> and sees it at once. An op is already waiting for its ack, so this one goes into the buffer (' + c.buf.length + ' op' + (c.buf.length > 1 ? 's' : '') + '). Only one message per client is in flight at a time.', { c: c.site }); }
      }
    });
    var busy = msgs.length || cl.some(function (c) { return c.typed < c.word.length; });
    if (!busy) break;
    t++;
  }
  var texts = [p51str(server.doc), p51str(cl[0].doc), p51str(cl[1].doc)];
  var ok = texts[0] === texts[1] && texts[1] === texts[2];
  snap((ok ? 'All three copies read <b>' + texts[0] + '</b>' : 'Copies differ: ' + texts.join(' / ')) + ' at revision ' + server.log.length + '. Alice typed ' + cl[0].word.length + ' character' + (cl[0].word.length > 1 ? 's' : '') + ' and sent ' + cl[0].sent + ' message' + (cl[0].sent > 1 ? 's' : '') + '; Bob typed ' + cl[1].word.length + ' and sent ' + cl[1].sent + '. The higher the latency, the more each buffer batches, so fewer messages carry the same edits.', { s: 1, done: ok });
  frames.ok = ok;
  return frames;
}
DSA.viz('p51-server', function (body, k) {
  var NARROW = p51narrow(), W = NARROW ? 340 : 440, H = 252;
  var base = 'cat', wa = 'big', wb = 's!', lat = 2;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'a server and two clients exchanging operations' });
  var cw = (W - 14) / 2, sw = NARROW ? 200 : 230, sx = (W - sw) / 2;
  var P = { s: { x: sx, y: 4, w: sw, h: 66 }, a: { x: 4, y: 148, w: cw, h: 100 }, b: { x: W - 4 - cw, y: 148, w: cw, h: 100 } };
  // lines: two per client (up and down), so dots going each way do not collide
  function lineFor(c, up) {
    var C = c === 1 ? P.a : P.b, off = up ? -7 : 7, cx = C.x + C.w / 2 + off, sxp = P.s.x + P.s.w / 2 + (c === 1 ? -50 : 50) + off;
    return { x1: cx, y1: C.y, x2: sxp, y2: P.s.y + P.s.h };
  }
  [1, 2].forEach(function (c) {
    [true, false].forEach(function (up) {
      var L = lineFor(c, up);
      svg.appendChild(k.s('line', { class: 'p51-ln', x1: L.x1, y1: L.y1, x2: L.x2, y2: L.y2, 'stroke-dasharray': up ? '' : '4 4' }));
    });
  });
  function mkBox(B, title) {
    var r = k.s('rect', { class: 'p51-box', x: B.x, y: B.y, width: B.w, height: B.h, rx: 9 });
    svg.appendChild(r);
    var cx = B.x + B.w / 2;
    var t1 = p51lab(k, cx, B.y + 14, title, 'mid bold'), t2 = p51lab(k, cx, B.y + 34, '', 'mid mono ink'), t3 = p51lab(k, cx, B.y + 54, '', 'mid'), t4 = p51lab(k, cx, B.y + 74, '', 'mid'), t5 = p51lab(k, cx, B.y + 92, '', 'mid');
    [t1, t2, t3, t4, t5].forEach(function (t) { svg.appendChild(t); });
    return { r: r, doc: t2, l3: t3, l4: t4, l5: t5 };
  }
  var bs = mkBox(P.s, 'Server'), ba = mkBox(P.a, 'Alice'), bb = mkBox(P.b, 'Bob');
  var gDots = k.s('g'); svg.appendChild(gDots);
  var vars = k.vars();
  var flight = k.h('div', { class: 'p51-log' });
  var TYPES = 'What each person types into <code>cat</code>, 1 to 4 characters, one per tick: Alice at the start, Bob at the end. A longer word means more keystrokes arrive while the first one is still waiting for its ack, so more of them pile up in the buffer.';
  var fA = p51textIn(k, wa, 'Alice types', function (v) { if (/^[^\s]{1,4}$/.test(v)) { fA.bad(false); wa = v; rebuild(); } else fA.bad(true); }, { width: 90, max: 4, html: '<span class="p51-who-a">Alice</span> types', name: 'Alice types, Bob types', help: TYPES });
  var fB = p51textIn(k, wb, 'Bob types', function (v) { if (/^[^\s]{1,4}$/.test(v)) { fB.bad(false); wb = v; rebuild(); } else fB.bad(true); }, { width: 90, max: 4, html: '<span class="p51-who-b">Bob</span> types', name: 'Alice types, Bob types', help: TYPES });
  var sl = k.slider({ label: 'latency (ticks)', name: 'Latency', min: 1, max: 6, value: lat, width: 140, on: function (v) { lat = v; rebuild(); },
    help: 'How many ticks each message takes to arrive. A client keeps only one op in flight, so while it waits for the ack its new keystrokes go into the buffer. At 1 tick Alice\'s buffer holds one op at most and she sends 3 messages for <b>big</b>; from 2 ticks on, <b>i</b> and <b>g</b> wait together and go as one message, so she sends 2.' });
  body.appendChild(k.tools(fA, fB, sl));
  body.appendChild(k.stage(svg));
  body.appendChild(flight);
  body.appendChild(vars.el);
  body.appendChild(k.h('div', { class: 'p51-small', html: p51keyHtml() + ' &nbsp; solid line: to the server, dashed: from it' }));
  function fillDoc(t, doc) {
    t.textContent = '';
    doc.forEach(function (x) { t.appendChild(k.s('tspan', { class: x.who === 1 ? 'p51-ta-a' : x.who === 2 ? 'p51-ta-b' : '', text: x.c })); });
  }
  var player = k.player({ frames: [], interval: 1300, draw: function (f) {
    fillDoc(bs.doc, f.server.doc);
    bs.l3.textContent = 'revision ' + f.server.rev;
    bs.l4.textContent = '';
    [ba, bb].forEach(function (b, i) {
      var c = f.cl[i];
      fillDoc(b.doc, c.doc);
      b.l3.textContent = c.state;
      b.l4.textContent = 'rev ' + c.rev + ' \u00b7 in flight ' + c.out;
      b.l5.textContent = 'buffer ' + c.buf;
      b.r.setAttribute('class', 'p51-box' + (f.hot.c === i + 1 ? ' hot' : '') + (f.hot.done ? ' ok' : ''));
    });
    bs.r.setAttribute('class', 'p51-box' + (f.hot.s ? (f.hot.done ? ' ok' : ' hot') : ''));
    gDots.textContent = '';
    f.msgs.forEach(function (m) {
      var c = m.from === 0 ? m.to : m.from, up = m.from !== 0, L = lineFor(c, up);
      var frac = Math.min(0.92, Math.max(0.08, (f.t - m.sent + 0.5) / Math.max(1, m.at - m.sent)));
      var x = up ? L.x1 + (L.x2 - L.x1) * frac : L.x2 + (L.x1 - L.x2) * frac, y = up ? L.y1 + (L.y2 - L.y1) * frac : L.y2 + (L.y1 - L.y2) * frac;
      var fillc = m.kind === 'ack' ? 'var(--v-done)' : (m.from === 1 || (m.from === 0 && m.to === 2)) ? 'var(--v-active)' : 'var(--v-path)';
      gDots.appendChild(k.s('circle', { class: 'p51-dot', cx: x, cy: y, r: 6, fill: fillc, stroke: 'var(--bg-card)', 'stroke-width': 1.5 }));
    });
    flight.innerHTML = 'tick ' + f.t + ' \u00b7 in flight: ' + (f.msgs.length ? f.msgs.map(function (m) { var nm = ['server', 'Alice', 'Bob']; return nm[m.from] + '\u2192' + nm[m.to] + ' ' + m.label + ' (arrives tick ' + m.at + ')'; }).join('; ') : 'nothing');
    vars.set({ 'server revision': f.server.rev, 'messages in flight': f.msgs.length });
  } });
  function rebuild() { player.set(p51jupiter(base, [wa, wb], lat)); }
  rebuild();
});

/* ------------------------------------------------------------------
   5. RGA: characters with ids, tombstones, and the insert-after tree
   ------------------------------------------------------------------ */
DSA.viz('p51-rga', function (body, k) {
  var base = 'cat', rA, rB, pendA, pendB, tA, tB, last = '', hotKeys = {}, view = 'A', uid = 0;
  function reset() {
    rA = p51rgaBase(1, base); rB = p51rgaBase(2, base); pendA = []; pendB = []; tA = base; tB = base; hotKeys = {}; uid = 0;
    fA.input.value = base; fB.input.value = base;
  }
  function edit(r, oldS, newS, pend, site) {
    p51diffOps(oldS, newS, site, function () { return 'r' + (++uid); }).forEach(function (o) {
      var op = o.t === 'ins' ? r.insertAt(o.p, o.c, site, o.u) : r.deleteAt(o.p);
      if (op) pend.push(op);
    });
  }
  var REPL = 'Each person\'s own copy, up to 16 characters. Type in one and the lists below show that replica: every new character gets an id (A5, B6, …) and names the id to its left; a deleted one stays as a dashed tombstone. Nothing reaches the other replica until you press Sync.';
  var fA = p51textIn(k, base, 'Replica A', function (v) { if (v.length > 16) { fA.input.value = tA; return; } edit(rA, tA, v, pendA, 1); tA = v; view = 'A'; last = 'Alice edited replica A. ' + pendA.length + ' op' + (pendA.length === 1 ? '' : 's') + ' waiting to be sent.'; paint(); }, { width: 150, max: 16, html: '<span class="p51-who-a">Alice</span>\u2019s replica (A)', name: 'Replicas A and B', help: REPL });
  var fB = p51textIn(k, base, 'Replica B', function (v) { if (v.length > 16) { fB.input.value = tB; return; } edit(rB, tB, v, pendB, 2); tB = v; view = 'B'; last = 'Bob edited replica B. ' + pendB.length + ' op' + (pendB.length === 1 ? '' : 's') + ' waiting to be sent.'; paint(); }, { width: 150, max: 16, html: '<span class="p51-who-b">Bob</span>\u2019s replica (B)', name: 'Replicas A and B', help: REPL });
  function syncNow() {
    var msgs = [];
    hotKeys = {};
    pendB.forEach(function (o) { var sk = rA.integrate(o); if (o.t === 'ins') { hotKeys[p51key(o.id)] = 1; if (sk && sk.length) msgs.push('On A, ' + p51key(o.id) + ' \u2018' + p51show(o.ch) + '\u2019 goes after ' + (o.ref || 'the start') + ' but skips ' + sk.join(', ') + ' (bigger ids).'); } });
    pendA.forEach(function (o) { var sk = rB.integrate(o); if (o.t === 'ins') { hotKeys[p51key(o.id)] = 1; if (sk && sk.length) msgs.push('On B, ' + p51key(o.id) + ' \u2018' + p51show(o.ch) + '\u2019 goes after ' + (o.ref || 'the start') + ' but skips ' + sk.join(', ') + ' (bigger ids).'); } });
    var n = pendA.length + pendB.length;
    pendA = []; pendB = [];
    tA = rA.text(); tB = rB.text(); fA.input.value = tA; fB.input.value = tB;
    last = 'Synced ' + n + ' op' + (n === 1 ? '' : 's') + ' both ways. ' + (tA === tB ? 'Both replicas read <b>' + tA.replace(/ /g, '\u00b7') + '</b>.' : 'Replicas differ!') + (msgs.length ? ' ' + msgs.slice(0, 3).join(' ') : '');
    paint();
  }
  function preset() {
    reset();
    edit(rA, tA, 'crat', pendA, 1); tA = 'crat'; fA.input.value = tA;
    edit(rB, tB, 'coat', pendB, 2); tB = 'coat'; fB.input.value = tB;
    syncNow();
    edit(rA, tA, 'corat!', pendA, 1); tA = 'corat!'; fA.input.value = tA;
    edit(rB, tB, 'crat', pendB, 2); tB = 'crat'; fB.input.value = tB;
    last = 'Round 1 (already synced): Alice typed r and Bob typed o, both right after c. Both name S1 as their reference; Bob\u2019s B4 beats Alice\u2019s A4, so both replicas read corat. Round 2: Alice adds ! and Bob deletes o. Press Sync.';
    view = 'A';
    paint();
  }
  var strip = k.h('div', { class: 'p51-ids' });
  var tree = k.h('div', { class: 'p51-tree' });
  var note = k.h('div', { class: 'p51-small' });
  var vars = k.vars();
  var stripLabel = k.h('div', { class: 'viz-label' });
  body.appendChild(k.tools(fA, fB));
  body.appendChild(k.tools(k.button('Sync both ways', syncNow, 'primary', 'Delivers every waiting op to the other replica. Each one is placed after the id it names; when two inserts name the same id, the bigger id goes first on both sides, so the two texts come out equal without any server.'), k.button('Reset', preset)));
  body.appendChild(note);
  body.appendChild(stripLabel);
  body.appendChild(strip);
  body.appendChild(k.h('div', { class: 'viz-label', text: 'Insert-after tree, one row per run (read top to bottom for the text)' }));
  body.appendChild(tree);
  body.appendChild(vars.el);
  body.appendChild(k.h('div', { class: 'p51-small', html: p51keyHtml() + ' &nbsp; dashed: tombstone &nbsp; outlined: arrived in the last sync' }));
  function paint() {
    var r = view === 'A' ? rA : rB;
    note.innerHTML = last;
    stripLabel.textContent = 'Replica ' + view + ': characters in list order, with ids (deleted ones stay as tombstones)';
    strip.textContent = '';
    r.nodes.forEach(function (n) {
      var key = p51key(n.id);
      strip.appendChild(k.h('span', { class: 'p51-id' + (n.who === 1 ? ' a' : n.who === 2 ? ' b' : '') + (n.del ? ' del' : '') + (hotKeys[key] ? ' hot' : ''), title: 'after ' + (n.ref || 'start') }, p51show(n.ch), k.h('i', { text: key })));
    });
    tree.textContent = '';
    tree.appendChild(k.h('div', { html: '<i>start</i>' }));
    var runs = p51runs(r);
    runs.forEach(function (run) {
      var ids = p51key(run.from) + (run.to.c !== run.from.c ? '\u2013' + p51key(run.to) : '');
      tree.appendChild(k.h('div', { style: { paddingLeft: (run.depth + 1) * 14 + 'px' } }, k.h('i', { text: '\u2514 ' }), k.h('b', { class: (run.who === 1 ? 'a' : run.who === 2 ? 'b' : '') + (run.del ? ' del' : ''), text: run.text.replace(/ /g, '\u00b7') }), k.h('i', { text: ' ' + ids + ' after ' + (run.ref || 'start') })));
    });
    var tomb = r.nodes.filter(function (n) { return n.del; }).length;
    vars.set({ visible: r.nodes.length - tomb, tombstones: tomb, 'chars stored': r.nodes.length, 'runs (items)': runs.length, 'A to send': pendA.length, 'B to send': pendB.length });
  }
  reset();
  preset();
});

/* ------------------------------------------------------------------
   6. Cursor under remote edits: index vs relative position
   ------------------------------------------------------------------ */
DSA.viz('p51-cursor', function (body, k) {
  var START = 'The quick brown fox', nodes, curIdx, anchor, bobN, lastMsg, pos = 4, len = 3, word = 'big ';
  function reset() {
    nodes = []; for (var i = 0; i < START.length; i++) nodes.push({ key: 'S' + (i + 1), ch: START[i], del: false, who: 0 });
    bobN = 0; setCursor(16); lastMsg = 'Your cursor is before <b>f</b>. Tap a character to move it, then let Bob edit.';
  }
  function vis() { return nodes.filter(function (n) { return !n.del; }); }
  function setCursor(i) { var v = vis(); curIdx = i; anchor = i < v.length ? v[i].key : 'end'; }
  function relIndex() {
    if (anchor === 'end') return vis().length;
    var c = 0; for (var i = 0; i < nodes.length; i++) { if (nodes[i].key === anchor) return c; if (!nodes[i].del) c++; }
    return c;
  }
  function nodeAtVis(p) { var c = 0; for (var i = 0; i < nodes.length; i++) { if (!nodes[i].del) { if (c === p) return i; c++; } } return nodes.length; }
  function bobInsert() {
    var v = vis(), p = Math.min(pos, v.length), at = nodeAtVis(p);
    // insert after the previous visible character, before the next one (tombstones before 'at' are skipped past)
    for (var i = 0; i < word.length; i++) nodes.splice(at + i, 0, { key: 'B' + (++bobN), ch: word[i], del: false, who: 2 });
    var rel = relIndex();
    lastMsg = 'Bob inserted <b>' + word.replace(/ /g, '\u00b7') + '</b> at index ' + p + '. ' + (p <= curIdx ? 'That is before your cursor: the plain index stays at ' + curIdx + ' and now points into different text, while the relative position, tied to ' + anchor + ', moves to ' + rel + '.' : 'That is after your cursor, so both stay at ' + curIdx + '.');
    paint();
  }
  function bobDelete() {
    var v = vis(), p = Math.min(pos, Math.max(0, v.length - 1)), gone = [];
    for (var i = 0; i < len && p + i < v.length; i++) { v[p + i].del = true; gone.push(v[p + i].ch); }
    var rel = relIndex(), hitAnchor = gone.length && v.slice(p, p + len).some(function (n) { return n.key === anchor; });
    var n = vis().length;
    if (curIdx > n) curIdx = n;
    lastMsg = 'Bob deleted <b>' + gone.join('').replace(/ /g, '\u00b7') + '</b> from index ' + p + '. ' + (hitAnchor ? 'Your anchor character ' + anchor + ' was among them. Its tombstone keeps its place in the list, so the relative position resolves to the spot where it was: ' + rel + '.' : 'The relative position now resolves to ' + rel + '; the plain index still says ' + curIdx + '.');
    paint();
  }
  var doc = k.h('div', { class: 'p51-doc', role: 'group', 'aria-label': 'the document; tap a character to put your cursor before it' });
  var note = k.h('div', { class: 'p51-small' });
  var vars = k.vars();
  var sP = k.slider({ label: 'Bob edits at index', name: 'Bob\'s index', min: 0, max: START.length, value: pos, width: 150, on: function (v) { pos = v; },
    help: 'Where Bob\'s next edit lands. Put it before your cursor and his edit shifts the text under you: the red plain index stays the same number and now points at a different character. Put it after your cursor and both bars stay put.' });
  var bobRow = k.tools(k.button('Bob inserts', bobInsert, 'primary'), k.button('Bob deletes', bobDelete), k.button('Reset', function () { reset(); paint(); }));
  k.explain('Bob inserts / Bob deletes', 'Bob inserts <b>big·</b> or deletes 3 characters at his index. The green bar follows the character it is tied to, so it stays before the same letter. If Bob deletes that very character, its tombstone still marks the spot, and the green bar lands where it was.', bobRow);
  k.explain('Click a character', 'Puts your cursor before that character (or at the end). The plain index stores the number; the relative position stores that character\'s id, shown as the anchor.');
  body.appendChild(k.tools(sP));
  body.appendChild(bobRow);
  body.appendChild(doc);
  body.appendChild(note);
  body.appendChild(vars.el);
  body.appendChild(k.h('div', { class: 'p51-small', html: '<span class="p51-key" style="background:var(--v-bad)"></span>cursor kept as a plain index &nbsp; <span class="p51-key" style="background:var(--v-done)"></span>cursor kept as a relative position (lower bar) &nbsp; <span class="p51-key" style="background:var(--v-path)"></span>Bob\u2019s text' }));
  function paint() {
    var v = vis(), rel = relIndex();
    sP.input.max = v.length;
    doc.textContent = '';
    var vi = 0;
    nodes.forEach(function (n) {
      var cls = (n.who === 2 ? 'b' : '') + (n.del ? ' gone' : '');
      if (!n.del && vi === curIdx) cls += ' ci';
      if (n.key === anchor) cls += ' cr';
      var span = k.h('span', { class: cls, text: n.ch });
      if (!n.del) { (function (i) { span.addEventListener('click', function () { setCursor(i); lastMsg = 'Cursor moved to index ' + i + ', before <b>' + p51show(vis()[i].ch) + '</b>. The relative position stores that character\u2019s id, ' + anchor + '.'; paint(); }); })(vi); vi++; }
      doc.appendChild(span);
    });
    var endSpan = k.h('span', { class: (curIdx >= v.length ? 'ci' : '') + (anchor === 'end' ? ' cr' : ''), text: ' ' });
    endSpan.addEventListener('click', function () { setCursor(vis().length); lastMsg = 'Cursor at the end. A relative position for the end stays at the end.'; paint(); });
    doc.appendChild(endSpan);
    note.innerHTML = lastMsg;
    vars.set({ 'plain index': curIdx, 'relative: anchor': anchor, 'relative: resolves to': rel, 'same place?': curIdx === rel ? 'yes' : 'no' });
  }
  reset(); paint();
});
