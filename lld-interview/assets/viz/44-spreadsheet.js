/* Widgets for pages/44-spreadsheet.html
   p44-sheet     a live 4 x 5 sheet: tap a cell, type a value or a formula, and watch the recalculation run in
                 topological order (each cell lights up in turn, with its number in the order); arrows show
                 what the selected cell reads and what reads it; an edit that would close a loop is refused
   p44-parse     a formula as a tree: the parser's tree for an example or your own formula, then the tree
                 evaluated bottom-up (post-order), one node per step
   p44-order     four ways to recalculate after B2 changes: sheet order (repeat until stable), push to
                 dependents at once (computes A1 twice and shows a wrong value), topological order, lazy
   p44-cycle     cycle detection before an edit: a depth-first walk from the edited cell over the "is read by"
                 arrows; meeting a cell the new formula reads means a loop; then reject or mark #CYCLE!
   p44-classes   the class diagram (k.classDiagram); tap a class for its job
   p44-flows     three flows as sequence diagrams: a formula edit, an edit that would close a loop, undo
   p44-states    one cell under lazy evaluation as a state machine: Clean, Dirty, Computing, #CYCLE!
   p44-ext       the class diagram with "what changes?" for six extensions
   P44 below is a small JavaScript copy of the design in code/44-spreadsheet (same grammar, same value rules,
   same cycle check, same Kahn recalculation with the early cut-off). */

(function () {
  if (document.getElementById('p44-style')) return;
  var st = document.createElement('style');
  st.id = 'p44-style';
  st.textContent =
    '.p44-c rect.bx{fill:var(--bg-card);stroke:var(--border-strong);stroke-width:1.2;transition:fill .25s,stroke .25s}' +
    '.p44-c text{fill:var(--text);font-family:var(--mono);text-anchor:middle;dominant-baseline:central;pointer-events:none}' +
    '.p44-c .ft{fill:var(--text-soft);font-weight:600}' +
    '.p44-c .vl{font-weight:700}' +
    '.p44-c.click{cursor:pointer}' +
    '.p44-c.s-active rect.bx,.p44-c.s-done rect.bx,.p44-c.s-compare rect.bx,.p44-c.s-frontier rect.bx,.p44-c.s-bad rect.bx,.p44-c.s-path rect.bx{fill:color-mix(in srgb,var(--f) 26%,var(--bg-card));stroke:var(--l);stroke-width:2.2}' +
    '.p44-c.s-dim{opacity:.45}' +
    '.p44-c.sel rect.bx{stroke:var(--accent);stroke-width:3}' +
    '.p44-c.err .vl{fill:var(--red)}' +
    '.p44-hd{fill:var(--text-soft);font:700 14px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p44-badge circle{fill:var(--v-active);stroke:var(--bg-card);stroke-width:1.5}' +
    '.p44-badge text{fill:var(--v-active-ink);font:700 12px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p44-badge.skip circle{fill:var(--v-idle);stroke:var(--border-strong)}' +
    '.p44-badge.skip text{fill:var(--text-soft)}' +
    '.p44-arr{fill:none;stroke:var(--l,var(--svg-stroke));stroke-width:2.2;opacity:.9}' +
    '.p44-arr.thin{stroke-width:1.4;opacity:.55}' +
    '.p44-arr.s-bad{stroke-width:3}' +
    '.p44-arr.dash{stroke-dasharray:6 5}' +
    '.p44-arr.s-dim{opacity:.18}' +
    '.p44-tn rect{rx:9px}' +
    '.p44-tv{fill:var(--accent-ink,var(--text));font:700 14px var(--mono);text-anchor:middle;dominant-baseline:central;paint-order:stroke;stroke:var(--v-stage);stroke-width:5px}' +
    '.p44-info{font-size:.86rem;color:var(--text-soft);margin:6px 2px 0;min-height:1.3em}' +
    '.p44-info code{font-size:.84rem}';
  document.head.appendChild(st);
})();

function p44Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p44Esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function p44Phone(body) { var w = body.getBoundingClientRect().width || window.innerWidth; return w < 520; }

/* ================= the design, in JavaScript (same rules as Spreadsheet.java) ================= */
var P44 = (function () {
  var EMPTY = { empty: true };
  function colName(c) { var s = ''; for (var n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; }
  function name(r, c) { return colName(c) + (r + 1); }
  function addr(t) {
    var m = /^([A-Za-z]+)(\d{1,7})$/.exec(String(t).trim());
    if (!m || +m[2] < 1) return null;
    var c = 0; m[1].toUpperCase().split('').forEach(function (ch) { c = c * 26 + ch.charCodeAt(0) - 64; });
    return { r: +m[2] - 1, c: c - 1, id: name(+m[2] - 1, c - 1) };
  }
  function fmt(x) { return Number.isInteger(x) && Math.abs(x) < 1e15 ? String(x) : String(+x.toPrecision(12)); }
  function show(v) { return v.e ? v.e : v.s != null ? v.s : v.n != null ? fmt(v.n) : ''; }
  function same(a, b) { return show(a) === show(b) && !!a.e === !!b.e && (a.s != null) === (b.s != null); }
  function num(v) { return v.n != null ? v.n : v.empty ? 0 : null; }
  function numbers(vals, f) {
    var xs = [];
    for (var i = 0; i < vals.length; i++) { if (vals[i].e) return vals[i]; if (vals[i].n != null) xs.push(vals[i].n); }
    return f(xs);
  }
  var FN = {
    SUM: function (v) { return numbers(v, function (xs) { return { n: xs.reduce(function (a, b) { return a + b; }, 0) }; }); },
    AVG: function (v) { return numbers(v, function (xs) { return xs.length ? { n: xs.reduce(function (a, b) { return a + b; }, 0) / xs.length } : { e: '#DIV/0!' }; }); },
    MIN: function (v) { return numbers(v, function (xs) { return { n: xs.length ? Math.min.apply(null, xs) : 0 }; }); },
    MAX: function (v) { return numbers(v, function (xs) { return { n: xs.length ? Math.max.apply(null, xs) : 0 }; }); }
  };
  FN.AVERAGE = FN.AVG;

  /* recursive descent; throws { parse: message } */
  function parse(text) {
    var s = String(text), i = 0, uid = 0;
    function fail(m) { throw { parse: m }; }
    function peek() { while (i < s.length && s[i] === ' ') i++; return i < s.length ? s[i] : ''; }
    function node(o) { o.uid = uid++; return o; }
    function expr() { var e = term(); while (peek() === '+' || peek() === '-') { var op = s[i++]; e = node({ k: 'bin', op: op, l: e, r: term() }); } return e; }
    function term() { var e = factor(); while (peek() === '*' || peek() === '/') { var op = s[i++]; e = node({ k: 'bin', op: op, l: e, r: factor() }); } return e; }
    function cell(start) {
      i = start;
      while (i < s.length && /[A-Za-z]/.test(s[i])) i++;
      while (i < s.length && /\d/.test(s[i])) i++;
      var a = addr(s.slice(start, i));
      if (!a) fail('"' + s.slice(start, i) + '" is not a cell address');
      return a.id;
    }
    function factor() {
      var c = peek();
      if (c === '(') { i++; var e = expr(); if (peek() !== ')') fail('expected ")" at position ' + i); i++; return e; }
      if (c === '-') { i++; return node({ k: 'neg', e: factor() }); }
      if (/[\d.]/.test(c)) {
        var st0 = i; while (i < s.length && /[\d.]/.test(s[i])) i++;
        var t = s.slice(st0, i); if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) fail('bad number ' + t);
        return node({ k: 'num', v: +t });
      }
      if (s.substr(i, 5) === '#REF!') { i += 5; return node({ k: 'referr' }); }
      if (/[A-Za-z]/.test(c)) {
        var st1 = i; while (i < s.length && /[A-Za-z]/.test(s[i])) i++;
        var word = s.slice(st1, i).toUpperCase();
        if (peek() === '(') {
          i++; var args = [];
          if (peek() === ')') { i++; return node({ k: 'call', name: word, args: args }); }
          for (;;) { args.push(expr()); if (peek() !== ',') break; i++; }
          if (peek() !== ')') fail('expected ")" at position ' + i);
          i++;
          return node({ k: 'call', name: word, args: args });
        }
        var a = cell(st1);
        if (peek() === ':') { i++; peek(); var b = cell(i); return node({ k: 'range', a: a, b: b, cells: rangeCells(a, b) }); }
        return node({ k: 'ref', a: a });
      }
      fail(c ? 'unexpected "' + c + '" at position ' + i : 'the formula ends too early');
    }
    var e = expr();
    if (peek()) fail('unexpected "' + s[i] + '" at position ' + i);
    return e;
  }
  function rangeCells(a, b) {
    var p = addr(a), q = addr(b), out = [];
    for (var r = Math.min(p.r, q.r); r <= Math.max(p.r, q.r); r++) for (var c = Math.min(p.c, q.c); c <= Math.max(p.c, q.c); c++) out.push(name(r, c));
    return out;
  }
  function kids(n) { return n.k === 'bin' ? [n.l, n.r] : n.k === 'neg' ? [n.e] : n.k === 'call' ? n.args : []; }
  function label(n) {
    return n.k === 'num' ? fmt(n.v) : n.k === 'ref' ? n.a : n.k === 'range' ? n.a + ':' + n.b : n.k === 'neg' ? '\u2212x' :
      n.k === 'bin' ? n.op : n.k === 'call' ? n.name : '#REF!';
  }
  function reads(n, out) {
    out = out || [];
    if (n.k === 'ref' && out.indexOf(n.a) < 0) out.push(n.a);
    if (n.k === 'range') n.cells.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    kids(n).forEach(function (c) { reads(c, out); });
    return out;
  }
  /* evaluate; trace(node, value) is called for each node after its children (post-order) */
  function evaluate(n, get, trace) {
    var v;
    if (n.k === 'num') v = { n: n.v };
    else if (n.k === 'ref') v = get(n.a);
    else if (n.k === 'range') v = { e: '#VALUE!' };
    else if (n.k === 'referr') v = { e: '#REF!' };
    else if (n.k === 'neg') { var x = evaluate(n.e, get, trace); v = x.e ? x : num(x) == null ? { e: '#VALUE!' } : { n: -num(x) }; }
    else if (n.k === 'bin') {
      var a = evaluate(n.l, get, trace), b = evaluate(n.r, get, trace);
      if (a.e) v = a; else if (b.e) v = b;
      else {
        var p = num(a), q = num(b);
        if (p == null || q == null) v = { e: '#VALUE!' };
        else v = n.op === '+' ? { n: p + q } : n.op === '-' ? { n: p - q } : n.op === '*' ? { n: p * q } : q === 0 ? { e: '#DIV/0!' } : { n: p / q };
      }
    } else if (n.k === 'call') {
      var vals = [];
      n.args.forEach(function (arg) {
        if (arg.k === 'range') { var vs = arg.cells.map(get); if (trace) trace(arg, { list: vs }); vals = vals.concat(vs); }
        else vals.push(evaluate(arg, get, trace));
      });
      v = FN[n.name] ? FN[n.name](vals) : { e: '#NAME?' };
    }
    if (trace) trace(n, v);
    return v;
  }
  function parseCell(raw) {
    if (raw.charAt(0) === '=') {
      try { return { raw: raw, f: parse(raw.slice(1)) }; } catch (err) { if (err && err.parse) return { raw: raw, lit: { e: '#ERROR!' }, why: err.parse }; throw err; }
    }
    if (raw === '') return { raw: raw, lit: EMPTY };
    if (/^-?(\d+\.?\d*|\.\d+)$/.test(raw.trim())) return { raw: raw, lit: { n: +raw.trim() } };
    return { raw: raw, lit: { s: raw } };
  }

  function Sheet() { this.cells = {}; this.prec = {}; this.dep = {}; }
  Sheet.prototype.raw = function (a) { return this.cells[a] ? this.cells[a].raw : ''; };
  Sheet.prototype.val = function (a) { return this.cells[a] ? this.cells[a].value : EMPTY; };
  Sheet.prototype.precs = function (a) { return (this.prec[a] || []).slice(); };
  Sheet.prototype.deps = function (a) { return (this.dep[a] || []).slice(); };
  /* depth-first over "is read by" from `at`; a cell in `reads` means a loop. Returns { path, visited } */
  Sheet.prototype.findCycle = function (at, rd) {
    var came = {}, stack = [at], visited = [];
    came[at] = null;
    while (stack.length) {
      var a = stack.pop();
      visited.push(a);
      if (rd.indexOf(a) >= 0) { var path = []; for (var x = a; x != null; x = came[x]) path.unshift(x); path.push(at); return { path: path, visited: visited }; }
      var ds = this.deps(a);
      for (var j = 0; j < ds.length; j++) if (!(ds[j] in came)) { came[ds[j]] = a; stack.push(ds[j]); }
    }
    return { path: null, visited: visited };
  };
  Sheet.prototype.relink = function (at, rd) {
    var self = this;
    this.precs(at).forEach(function (p) { self.dep[p] = self.dep[p].filter(function (x) { return x !== at; }); if (!self.dep[p].length) delete self.dep[p]; });
    if (rd.length) this.prec[at] = rd.slice(); else delete this.prec[at];
    rd.forEach(function (p) { (self.dep[p] = self.dep[p] || []).push(at); });
  };
  /* returns { ok: false, cycle } or { ok: true, order, ran: {id: true}, changed: {id: [old, new]} } */
  Sheet.prototype.set = function (at, raw) {
    var self = this, nx = parseCell(raw), rd = nx.f ? reads(nx.f) : [];
    var cyc = this.findCycle(at, rd);
    if (cyc.path) return { ok: false, cycle: cyc.path, visited: cyc.visited };
    nx.value = this.val(at);
    this.cells[at] = nx;
    this.relink(at, rd);
    var affected = [], todo = [at];
    while (todo.length) { var a = todo.shift(); if (affected.indexOf(a) < 0) { affected.push(a); todo = todo.concat(this.deps(a)); } }
    var waiting = {}, ready = [];
    affected.forEach(function (x) { waiting[x] = self.precs(x).filter(function (p) { return affected.indexOf(p) >= 0; }).length; if (!waiting[x]) ready.push(x); });
    var order = [], ran = {}, changed = {};
    while (ready.length) {
      var c = ready.shift(); order.push(c);
      var moved = c === at || this.precs(c).some(function (p) { return p in changed; });
      if (moved) {
        var cell = this.cells[c], v = cell.f ? evaluate(cell.f, function (y) { return self.val(y); }) : cell.lit;
        if (cell.f) ran[c] = true;
        if (!same(v, cell.value)) { changed[c] = [cell.value, v]; cell.value = v; }
      }
      this.deps(c).forEach(function (d) { if (--waiting[d] === 0) ready.push(d); });
    }
    if (raw === '') delete this.cells[at];
    return { ok: true, order: order, ran: ran, changed: changed, why: nx.why };
  };
  return { EMPTY: EMPTY, Sheet: Sheet, parse: parse, evaluate: evaluate, kids: kids, label: label, show: show, fmt: fmt, addr: addr, name: name, reads: reads };
})();

/* a curved arrow from box A to box B (centres, half sizes), clipped to the box edges; returns an SVG path d */
function p44Curve(A, B, bend) {
  var dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / d, ny = dx / d;
  var C = { x: (A.x + B.x) / 2 + nx * bend, y: (A.y + B.y) / 2 + ny * bend };
  function at(t) { var u = 1 - t; return { x: u * u * A.x + 2 * u * t * C.x + t * t * B.x, y: u * u * A.y + 2 * u * t * C.y + t * t * B.y }; }
  function inside(p, Q, pad) { return Math.abs(p.x - Q.x) <= Q.w + pad && Math.abs(p.y - Q.y) <= Q.h + pad; }
  var t0 = 0, t1 = 1;
  while (t0 < 1 && inside(at(t0), A, 2)) t0 += 0.01;
  while (t1 > t0 && inside(at(t1), B, 4)) t1 -= 0.01;
  var pts = [];
  for (var t = t0; t <= t1 + 1e-9; t += Math.max(0.02, (t1 - t0) / 24)) pts.push(at(Math.min(t, t1)));
  var last = at(t1), prev = pts[pts.length - 1];
  if (Math.abs(prev.x - last.x) + Math.abs(prev.y - last.y) < 0.5) pts.pop(); // a zero-length last step turns the arrowhead the wrong way
  pts.push(last);
  return 'M' + pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join('L');
}
function p44Markers(k, svg, ids) { // one arrowhead per colour, since a marker cannot take the colour of its line
  var defs = k.s('defs');
  Object.keys(ids).forEach(function (id) {
    defs.appendChild(k.s('marker', { id: id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
      k.s('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill:' + ids[id] })));
  });
  svg.appendChild(defs);
}

/* ================= the live sheet ================= */
var P44_EXAMPLE = [['A1', '10'], ['B1', '3'], ['C1', '=A1*B1'], ['A2', '20'], ['B2', '2'], ['C2', '=A2*B2'], ['A3', '5'], ['B3', '4'], ['C3', '=A3*B3'],
  ['C4', '=SUM(C1:C3)'], ['D4', '=C4/10'], ['A5', '=MAX(A1:A3)'], ['D5', '=C4+D4']];
var p44Uid = 0;

DSA.viz('p44-sheet', function (body, k) {
  var ROWS = 5, COLS = 4, X0 = 28, Y0 = 24, CW = (440 - X0 - 2) / COLS, CH = 44, H = Y0 + ROWS * CH + 3;
  var sheet, sel = 'A1', mode = 'sel', shown = {}, st = {}, badge = {}, timer = null;
  var mid = 'p44a' + (++p44Uid);
  k.explain('Tap a cell', 'Selects it. Its input appears in the box below, amber arrows come in from the cells it reads, and blue arrows go out to the cells that read it.');
  var svg = k.s('svg', { viewBox: '0 0 440 ' + H, role: 'img', 'aria-label': 'a small spreadsheet' });
  p44Markers(k, svg, { [mid + 'c']: 'var(--v-compare)', [mid + 'f']: 'var(--v-frontier)', [mid + 'n']: 'var(--text-soft)' });
  var gC = k.s('g'), gA = k.s('g'), gT = k.s('g');
  svg.appendChild(gC); svg.appendChild(gA); svg.appendChild(gT);
  var box = {}, G = {};
  for (var c = 0; c < COLS; c++) gT.appendChild(k.s('text', { class: 'p44-hd', x: X0 + CW * (c + 0.5), y: Y0 / 2, text: String.fromCharCode(65 + c) }));
  for (var r = 0; r < ROWS; r++) {
    gT.appendChild(k.s('text', { class: 'p44-hd', x: X0 / 2, y: Y0 + CH * (r + 0.5), text: String(r + 1) }));
    for (var c2 = 0; c2 < COLS; c2++) (function (rr, cc) {
      var id = P44.name(rr, cc), x = X0 + CW * cc, y = Y0 + CH * rr;
      box[id] = { x: x + CW / 2, y: y + CH / 2, w: CW / 2, h: CH / 2 };
      var g = k.s('g', { class: 'p44-c click' });
      g.appendChild(k.s('rect', { class: 'bx', x: x + 1.5, y: y + 1.5, width: CW - 3, height: CH - 3, rx: 5 }));
      var vt = k.s('text', { class: 'vl', x: x + CW / 2 + 6, y: y + CH / 2, style: 'font-size:15px' });
      g.appendChild(vt);
      var bg = k.s('g', { class: 'p44-badge', style: 'display:none' }, k.s('circle', { cx: x + 13, cy: y + 13, r: 10 }), k.s('text', { x: x + 13, y: y + 13.5 }));
      g.appendChild(bg);
      g.addEventListener('click', function () { select(id); });
      gC.appendChild(g);
      G[id] = { g: g, vt: vt, bg: bg };
    })(r, c2);
  }
  var field = k.input({ label: 'Input for the selected cell', name: 'Cell input', value: '', width: 220,
    help: 'Type a number, some text, or a formula starting with <code>=</code> (for example <code>=A1+B1*2</code> or <code>=SUM(A1:A3)</code>), then press Enter. The cells that depend on it recalculate one by one, numbered in the order they run. A formula that would make a loop is refused.',
    on: function (v) { commit(v); } });
  field.classList.add('p44-type');
  var seg = k.seg([['sel', 'Selected cell'], ['all', 'All arrows']], 'sel', function (v) { mode = v; draw(); }, {
    name: 'Arrows', help: 'Selected cell: only the arrows into and out of the selected cell. All arrows: every edge of the dependency graph, which shows why a change to one input reaches the cells it does.' });
  var reset = k.button('Reset', function () { load(); select('A1'); note.say(intro); });
  body.appendChild(k.tools(field, seg, reset));
  body.appendChild(k.stage(svg));
  body.appendChild(k.legend([['compare', 'reads (into the selected cell)'], ['frontier', 'is read by'], ['active', 'recalculating'], ['done', 'recalculated'], ['dim', 'skipped: inputs unchanged']]));
  var note = p44Note(k);
  body.appendChild(note);
  var intro = 'Column C multiplies price (A) by quantity (B). C4 adds them up, D4 is 10% of that, D5 is the total, and A5 is the highest price. Tap <b>A1</b>, type <b>12</b> and press Enter.';

  function load() {
    stop(); sheet = new P44.Sheet(); P44_EXAMPLE.forEach(function (p) { sheet.set(p[0], p[1]); });
    shown = {}; Object.keys(box).forEach(function (id) { shown[id] = sheet.val(id); });
    st = {}; badge = {};
  }
  function stop() { if (timer) { clearTimeout(timer); timer = null; } }
  function arrow(from, to, cls, mk, bend) {
    gA.appendChild(k.s('path', { class: 'p44-arr ' + cls, d: p44Curve(box[from], box[to], bend), 'marker-end': 'url(#' + mk + ')' }));
  }
  function bendFor(a, b) { var p = P44.addr(a), q = P44.addr(b); var d = Math.abs(p.r - q.r) + Math.abs(p.c - q.c); return d <= 1 ? 0 : 7 * d; }
  function draw() {
    gA.textContent = '';
    if (mode === 'all') {
      Object.keys(sheet.prec).forEach(function (to) { sheet.precs(to).forEach(function (from) { if (box[from]) arrow(from, to, 'thin', mid + 'n', bendFor(from, to)); }); });
    } else {
      sheet.precs(sel).forEach(function (p) { if (box[p]) arrow(p, sel, 's-compare', mid + 'c', bendFor(p, sel)); });
      sheet.deps(sel).forEach(function (d) { if (box[d]) arrow(sel, d, 's-frontier', mid + 'f', bendFor(sel, d)); });
    }
    Object.keys(G).forEach(function (id) {
      var v = shown[id] || P44.EMPTY, t = P44.show(v);
      G[id].vt.textContent = t.length > 9 ? t.slice(0, 8) + '\u2026' : t;
      var s0 = st[id] || (mode === 'sel' && sheet.precs(sel).indexOf(id) >= 0 ? 'compare' : mode === 'sel' && sheet.deps(sel).indexOf(id) >= 0 ? 'frontier' : null);
      G[id].g.setAttribute('class', 'p44-c click' + (s0 ? ' s-' + s0 : '') + (id === sel ? ' sel' : '') + (v.e ? ' err' : ''));
      var b = badge[id];
      G[id].bg.style.display = b ? '' : 'none';
      if (b) { G[id].bg.setAttribute('class', 'p44-badge' + (b.skip ? ' skip' : '')); G[id].bg.lastChild.textContent = b.n; }
    });
  }
  function describe(id) {
    var raw = sheet.raw(id), v = sheet.val(id), pr = sheet.precs(id), dp = sheet.deps(id);
    var head = '<b>' + id + '</b> ' + (raw ? (raw.charAt(0) === '=' ? 'holds the formula <code>' + p44Esc(raw) + '</code> and shows <b>' + p44Esc(P44.show(v) || '(empty)') + '</b>' : 'holds the value <b>' + p44Esc(raw) + '</b>') : 'is empty (it counts as 0 in arithmetic)') + '. ';
    return head + (pr.length ? 'It reads ' + pr.join(', ') + '. ' : '') + (dp.length ? 'It is read by ' + dp.join(', ') + ', so changing it recalculates them.' : 'No cell reads it.');
  }
  function select(id) {
    stop(); sel = id; st = {}; badge = {};
    Object.keys(box).forEach(function (x) { shown[x] = sheet.val(x); });
    field.input.value = sheet.raw(id); field.bad(false);
    field.firstChild.textContent = 'Input for ' + id;
    draw(); note.say(describe(id));
  }
  function commit(raw) {
    stop();
    var before = {}; Object.keys(box).forEach(function (x) { before[x] = sheet.val(x); });
    var res = sheet.set(sel, raw);
    if (!res.ok) {
      field.bad(true);
      st = {}; badge = {};
      res.cycle.forEach(function (x) { st[x] = 'bad'; });
      draw();
      note.say('<b>Refused: a loop.</b> ' + sel + ' would read ' + res.cycle[res.cycle.length - 2] + ', which already depends on ' + sel + ': <b>' + res.cycle.join(' \u2192 ') + '</b> (each arrow means "is read by"). The check ran before anything changed, so the sheet is as it was. Fix the input, or tap the cell again to get its old input back.');
      field.input.value = raw;
      return;
    }
    field.bad(false);
    shown = before; st = {}; badge = {};
    var order = res.order, i = 0;
    function step() {
      if (i > 0) { var p = order[i - 1]; st[p] = res.ran[p] || p === sel ? 'done' : 'dim'; }
      if (i >= order.length) { timer = null; finish(res); return; }
      var a = order[i], skipped = !res.ran[a] && a !== sel;
      st[a] = skipped ? 'dim' : 'active';
      badge[a] = { n: i + 1, skip: skipped };
      if (!skipped) shown[a] = sheet.val(a);
      draw();
      note.say('Step ' + (i + 1) + ' of ' + order.length + ': <b>' + a + '</b> ' + (a === sel ? 'gets its new input.' : skipped ? 'is skipped: none of the cells it reads changed.' : 'runs <code>' + p44Esc(sheet.raw(a)) + '</code> = <b>' + p44Esc(P44.show(sheet.val(a))) + '</b>. Every cell it reads is already up to date.'));
      i++;
      timer = setTimeout(step, k.reduced ? 0 : 650);
    }
    step();
  }
  function finish(res) {
    Object.keys(box).forEach(function (x) { shown[x] = sheet.val(x); });
    draw();
    var ch = Object.keys(res.changed).filter(function (x) { return x !== sel; });
    var same = res.order.filter(function (x) { return x !== sel && !res.changed[x]; });
    var rw = sheet.raw(sel), html = '<b>' + sel + (rw ? (rw.charAt(0) === '=' ? ' ' : ' = ') + p44Esc(rw) : ' is now empty') + '.</b> ';
    if (res.order.length === 1) html += 'No cell reads ' + sel + ', so nothing else ran.';
    else html += 'The cells downstream ran in the order shown: <b>' + res.order.join(' \u2192 ') + '</b>. Each ran once, after every cell it reads. ' +
      (ch.length ? 'Changed: ' + ch.map(function (x) { return x + ' ' + p44Esc(P44.show(res.changed[x][0]) || '0') + '\u2192' + p44Esc(P44.show(res.changed[x][1])); }).join(', ') + '. ' : '') +
      (same.length ? 'Kept its value: ' + same.join(', ') + ', so an observer of ' + (same.length > 1 ? 'those cells' : 'that cell') + ' is not told.' : '');
    if (res.why) html += ' The formula did not parse (' + p44Esc(res.why) + '), so the cell shows #ERROR! and keeps your text to fix.';
    note.say(html);
  }
  load();
  select('A1');
  note.say(intro);
});

/* ================= a formula as a tree ================= */
DSA.viz('p44-parse', function (body, k) {
  var CELLS = { A1: { n: 4 }, A2: { n: 6 }, A3: { n: 2 }, B1: { n: 3 } };
  var EX = ['1+2*3', '(1+2)*3', '10-4-3', 'SUM(A1:A3)/B1-1'];
  var stage = k.stage(), svg = null, G = {}, vars = k.vars({ flash: false });
  vars.set({ A1: 4, A2: 6, A3: 2, B1: 3 });
  var field = k.input({ label: 'Formula (without =)', name: 'Formula', value: EX[0], width: 200,
    help: 'Type any formula with numbers, + - * /, brackets, the cells A1, A2, A3, B1, ranges such as A1:A3, and SUM, AVG, MIN or MAX. The tree redraws, and the player evaluates it node by node.',
    on: function (v) { seg.set(v.replace(/\s+/g, '')); build(v); } });
  var seg = k.seg(EX.map(function (e) { return [e, e]; }), EX[0], function (v) { field.input.value = v; build(v); }, {
    name: 'Examples', help: 'Loads an example. Compare the first two: brackets change the shape of the tree, and the shape alone decides what is computed first. The third shows that minus groups to the left.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(field));
  body.appendChild(vars.el);
  body.appendChild(stage);
  body.appendChild(k.legend([['active', 'being evaluated'], ['done', 'has its value']]));
  var player = k.player({ frames: [], interval: 1300, draw: function (f) {
    Object.keys(G).forEach(function (id) {
      var n = G[id], v = f.vals[id];
      n.g.setAttribute('class', 'g-node p44-tn' + (+id === f.at ? ' s-active' : v ? ' s-done' : ''));
      n.vt.textContent = v ? '= ' + v : '';
    });
  } });
  function layout(root) {
    var nodes = [], edges = [], cursor = 0, GAP = 12, maxD = 0;
    function w(n) { return Math.max(40, P44.label(n).length * 9 + 20); }
    (function walk(n, d) {
      maxD = Math.max(maxD, d);
      var ks = P44.kids(n), me = { n: n, d: d, w: w(n) };
      if (!ks.length) { me.x = cursor + me.w / 2; cursor += me.w + GAP; }
      else {
        var xs = ks.map(function (c) { var o = walk(c, d + 1); edges.push([me, o]); return o; });
        me.x = (xs[0].x + xs[xs.length - 1].x) / 2;
        if (me.x - me.w / 2 < 0) me.x = me.w / 2;
      }
      nodes.push(me);
      return me;
    })(root, 0);
    var width = Math.max(cursor - GAP, 1);
    return { nodes: nodes, edges: edges, width: width, depth: maxD };
  }
  function build(text) {
    var root, note;
    stage.textContent = ''; G = {}; field.bad(false);
    try { root = P44.parse(text); } catch (err) {
      if (!err || !err.parse) throw err;
      field.bad(true);
      stage.appendChild(k.h('p', { class: 'muted small', text: 'No tree: the parser stopped.' }));
      player.set([{ at: -1, vals: {}, note: '<b>Not a formula:</b> ' + p44Esc(err.parse) + '. A cell with this input shows <b>#ERROR!</b> and keeps the text, so the user can fix it.' }]);
      return;
    }
    var L = layout(root);
    if (L.nodes.length > 15 || L.depth > 5) {
      field.bad(true);
      player.set([{ at: -1, vals: {}, note: 'That formula is fine, but its tree has ' + L.nodes.length + ' nodes and ' + (L.depth + 1) + ' levels. Keep it to 15 nodes and 6 levels so the drawing fits on a phone.' }]);
      return;
    }
    var W = Math.max(440, L.width + 20), off = (W - L.width) / 2, DY = 74, Hh = 30 + L.depth * DY + 46;
    svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + Hh, role: 'img', 'aria-label': 'expression tree' });
    var gE = k.s('g'), gN = k.s('g');
    svg.appendChild(gE); svg.appendChild(gN);
    L.nodes.forEach(function (o) { o.x += off; o.y = 24 + o.d * DY; });
    L.edges.forEach(function (e) { gE.appendChild(k.s('path', { class: 'g-edge', d: 'M' + e[0].x + ',' + (e[0].y + 36) + 'L' + e[1].x + ',' + (e[1].y - 15) })); });
    L.nodes.forEach(function (o) {
      var g = k.s('g', { class: 'g-node p44-tn' });
      g.appendChild(k.s('rect', { x: o.x - o.w / 2, y: o.y - 15, width: o.w, height: 30 }));
      g.appendChild(k.s('text', { x: o.x, y: o.y, text: P44.label(o.n), style: 'font-size:15px' }));
      var vt = k.s('text', { class: 'p44-tv', x: o.x, y: o.y + 26 });
      gN.appendChild(g); gN.appendChild(vt);
      G[o.n.uid] = { g: g, vt: vt, o: o };
    });
    stage.appendChild(svg);
    // frames: run the real evaluator and record each node as it finishes (post-order)
    var vals = {}, frames = [], kindOf = { bin: 'operator', call: 'function', num: 'number', ref: 'cell reference', range: 'range', neg: 'minus sign', referr: '#REF!' };
    var top = root.k === 'bin' ? root.op : null;
    note = 'The parser turned <code>' + p44Esc(text) + '</code> into this tree. ' +
      (top ? 'The root is <b>' + top + '</b>: it is done <b>last</b>, because ' + (top === '+' || top === '-' ? '+ and \u2212 bind more loosely than * and /, so they end up higher in the tree.' : 'the whole formula is one ' + top + ' of two parts.') : '') +
      ' A node can be worked out only when all of its children have values, so evaluation runs bottom-up. Press Play.';
    frames.push({ at: -1, vals: {}, note: note });
    P44.evaluate(root, function (a) { return CELLS[a] || P44.EMPTY; }, function (n, v) {
      var txt = v.list ? '[' + v.list.map(P44.show).join(', ') + ']' : P44.show(v);
      vals = Object.assign({}, vals); vals[n.uid] = txt;
      var ks = P44.kids(n), why;
      if (n.k === 'num') why = 'A number is its own value.';
      else if (n.k === 'ref') why = 'A cell reference asks the sheet for ' + n.a + ': ' + (CELLS[n.a] ? txt : 'empty, which counts as 0') + '.';
      else if (n.k === 'range') why = 'A range hands every cell in it to the function: ' + txt + '.';
      else if (n.k === 'bin') why = 'Both children are done (' + vals[n.l.uid] + ' and ' + vals[n.r.uid] + '), so <b>' + n.op + '</b> can work: ' + txt + '.';
      else if (n.k === 'neg') why = 'Minus flips the sign of its child: ' + txt + '.';
      else if (n.k === 'call') why = (FN_SAY[n.name] || 'The function ' + n.name) + ' gets ' + ks.length + ' argument' + (ks.length === 1 ? '' : 's') + ' and returns ' + txt + '.';
      else why = 'The reference points at a deleted cell: #REF!.';
      frames.push({ at: n.uid, vals: vals, note: '<b>' + p44Esc(P44.label(n)) + '</b> (' + kindOf[n.k] + '). ' + why + (n === root ? ' That was the root, so <b>' + txt + '</b> is what the cell shows.' : '') });
    });
    player.set(frames);
  }
  var FN_SAY = { SUM: 'SUM adds the numbers it is given; it', AVG: 'AVG averages the numbers it is given; it', MIN: 'MIN', MAX: 'MAX' };
  build(EX[0]);
});

/* ================= four ways to recalculate ================= */
DSA.viz('p44-order', function (body, k) {
  var POS = { A1: [95, 52], B1: [345, 52], A2: [95, 190], B2: [345, 190] }, BW = 63, BH = 30;
  var FORM = { A1: 'B1+A2', B1: 'A2*2', A2: 'B2+1', B2: '5 \u2192 10' };
  var OLD = { A1: 18, B1: 12, A2: 6, B2: 10 }, TRUE = { A1: 33, B1: 22, A2: 11, B2: 10 };
  function calc(a, g) { return a === 'A2' ? g('B2') + 1 : a === 'B1' ? g('A2') * 2 : g('B1') + g('A2'); }
  function say(a, g) { return a === 'A2' ? 'A2 = B2 + 1 = ' + g('B2') + ' + 1' : a === 'B1' ? 'B1 = A2 \u00d7 2 = ' + g('A2') + ' \u00d7 2' : 'A1 = B1 + A2 = ' + g('B1') + ' + ' + g('A2'); }
  var EDGES = [['B2', 'A2'], ['A2', 'B1'], ['A2', 'A1'], ['B1', 'A1']];
  var mid = 'p44o' + (++p44Uid);
  var svg = k.s('svg', { viewBox: '0 0 440 246', role: 'img', 'aria-label': 'four cells and their arrows' });
  p44Markers(k, svg, { [mid]: 'var(--text-soft)' });
  var gA = k.s('g'), gC = k.s('g'), G = {};
  svg.appendChild(gA); svg.appendChild(gC);
  var B = {}; Object.keys(POS).forEach(function (id) { B[id] = { x: POS[id][0], y: POS[id][1], w: BW, h: BH }; });
  EDGES.forEach(function (e) { gA.appendChild(k.s('path', { class: 'p44-arr', d: p44Curve(B[e[0]], B[e[1]], 0), 'marker-end': 'url(#' + mid + ')' })); });
  Object.keys(POS).forEach(function (id) {
    var x = POS[id][0], y = POS[id][1], g = k.s('g', { class: 'p44-c' });
    g.appendChild(k.s('rect', { class: 'bx', x: x - BW, y: y - BH, width: 2 * BW, height: 2 * BH, rx: 8 }));
    g.appendChild(k.s('text', { class: 'ft', x: x, y: y - 14, text: id + ' = ' + FORM[id], style: 'font-size:13px' }));
    var vt = k.s('text', { class: 'vl', x: x, y: y + 12, style: 'font-size:20px' });
    g.appendChild(vt);
    gC.appendChild(g); G[id] = { g: g, vt: vt };
  });
  var vars = k.vars();
  function frames(mode) {
    var v = Object.assign({}, OLD), F = [], evals = 0, wrong = 0, a1 = 0, cls = {};
    function get(a) { return v[a]; }
    function snap(active, note, extra) {
      var c = Object.assign({}, cls); if (active) c[active] = 'active';
      F.push({ v: Object.assign({}, v), cls: c, note: note, evals: evals, wrong: wrong, a1: a1, extra: extra });
    }
    function staleMarks() { ['A1', 'B1', 'A2'].forEach(function (x) { cls[x] = v[x] === TRUE[x] ? 'done' : 'bad'; }); }
    var start = 'The user types <b>10</b> into B2 (it was 5). The other cells still hold the values computed from 5. Correct new values: A2 = 11, B1 = 22, A1 = 33. ';
    if (mode === 'sheet') {
      cls = { B2: 'done', A1: 'bad', B1: 'bad', A2: 'bad' };
      snap(null, start + 'This way recalculates every formula in <b>reading order</b> (A1, B1, then A2), and repeats the pass until nothing changes.');
      for (var pass = 1; pass <= 5; pass++) {
        var moved = false;
        ['A1', 'B1', 'A2'].forEach(function (a) {
          var nv = calc(a, get), txt = say(a, get) + ' = ' + nv; evals++; if (a === 'A1') a1++;
          var stale = (a === 'A1' ? ['B1', 'A2'] : a === 'B1' ? ['A2'] : []).filter(function (x) { return v[x] !== TRUE[x]; });
          if (nv !== v[a]) moved = true;
          if (nv !== TRUE[a]) wrong++;
          v[a] = nv;
          snap(a, 'Pass ' + pass + ': ' + txt + '. ' + (nv === TRUE[a] ? 'Correct.' : '<b>Wrong:</b> it read ' + stale.map(function (x) { return x + ' = ' + v[x]; }).join(' and ') + ', which ' + (stale.length > 1 ? 'are' : 'is') + ' not up to date yet.'));
        });
        staleMarks();
        var bad = ['A1', 'B1', 'A2'].filter(function (x) { return v[x] !== TRUE[x]; });
        snap(null, moved ? 'After pass ' + pass + ': ' + (bad.length ? bad.join(' and ') + (bad.length > 1 ? ' are' : ' is') + ' still wrong. A screen drawn now would show wrong numbers. Something changed, so run another pass.' : 'all three are right, but the loop cannot know that until a pass changes nothing.') :
          'Pass ' + pass + ' changed nothing, so the loop stops. The answer is right, but it took <b>' + evals + ' evaluations</b> for 3 formulas, and ' + wrong + ' wrong values were on screen along the way. On a sheet where cells read cells further down, a pass can fix one more step of the chain each time.');
        if (!moved) break;
      }
    } else if (mode === 'push') {
      var DEPS = { B2: ['A2'], A2: ['A1', 'B1'], B1: ['A1'], A1: [] };
      cls = { B2: 'done' };
      snap(null, start + 'This way is the obvious <b>observer</b>: each cell listens to the cells it reads, and recalculates the moment one of them changes. Each cell tells its readers in the order they subscribed. A2 has two readers: A1 subscribed first, then B1.');
      (function push(a) {
        DEPS[a].forEach(function (d) {
          var nv = calc(d, get), txt = say(d, get) + ' = ' + nv; evals++; if (d === 'A1') a1++;
          var glitch = nv !== TRUE[d];
          if (glitch) wrong++;
          v[d] = nv; cls[d] = glitch ? 'bad' : 'done';
          snap(d, a + ' changed, so it tells ' + d + '. ' + txt + '. ' + (glitch ? '<b>Wrong:</b> B1 still holds its old value 12, because B1 has not heard yet. A chart watching A1 now draws <b>' + nv + '</b>, a number that was never right. This flash of a wrong value is called a <b>glitch</b>.' : d === 'A1' ? 'Right this time, but A1 has now been computed <b>twice</b>.' : 'Correct.'));
          push(d);
        });
      })('B2');
      snap(null, 'Done: <b>' + evals + ' evaluations</b> for 3 formulas, and A1 ran ' + a1 + ' times, once with a wrong answer that observers saw. With more paths between two cells, the repeats grow quickly: in a chain of diamonds, each diamond can double the work.');
    } else if (mode === 'topo') {
      cls = { B2: 'done' };
      var waiting = { A2: 1, B1: 1, A1: 2 };
      snap(null, start + 'This way finds the cells downstream of B2 (A2, B1, A1) and counts, for each, how many of them it still waits for: <b>A2 waits for 1</b> (B2), <b>B1 for 1</b> (A2), <b>A1 for 2</b> (B1 and A2). A cell runs only when its count is 0. B2 is already done.', { waiting: waiting });
      ['A2', 'B1', 'A1'].forEach(function (a) {
        var nv = calc(a, get), txt = say(a, get) + ' = ' + nv; evals++; if (a === 'A1') a1++;
        v[a] = nv; cls[a] = 'done';
        var freed = a === 'A2' ? 'A2 is done, so B1\u2019s count drops to 0 and A1\u2019s drops to 1.' : a === 'B1' ? 'B1 is done, so A1\u2019s count drops to 0.' : 'Nothing waits for A1.';
        snap(a, txt + '. Its inputs were all up to date, so this is the final value. ' + freed);
      });
      snap(null, 'Done: <b>3 evaluations</b> for 3 formulas, each cell once, and no wrong value ever shown. This order (every cell after the cells it reads) is a <b>topological order</b>.');
    } else {
      cls = { B2: 'done' };
      snap(null, start + 'This way is <b>lazy</b>: an edit only marks the cells downstream as <b>dirty</b> (out of date). A formula runs when someone reads a dirty cell.');
      ['A2', 'A1', 'B1'].forEach(function (a, j) {
        cls[a] = 'frontier';
        snap(null, 'Mark ' + a + ' dirty' + (j === 0 ? ' (it reads B2).' : ' (it reads A2).') + ' No formula has run: ' + evals + ' evaluations so far.');
      });
      snap('A1', 'Now the screen needs A1. A1 is dirty, so it must compute <b>B1 + A2</b>. It asks B1 first.');
      snap('B1', 'B1 is dirty too, so before answering it must compute <b>A2 \u00d7 2</b>. It asks A2.');
      ['A2', 'B1', 'A1'].forEach(function (a) {
        var nv = calc(a, get), txt = say(a, get) + ' = ' + nv; evals++; if (a === 'A1') a1++;
        v[a] = nv; cls[a] = 'done';
        snap(a, txt + '. ' + (a === 'A2' ? 'A2 reads B2, which is clean, so A2 can compute now and becomes clean.' : a === 'B1' ? 'Clean.' : 'A2 is clean now, so A1 uses 11 without computing it again.'));
      });
      snap(null, 'Done: <b>3 evaluations</b>, and they ran only because A1 was read. If no one had looked at A1 (a cell scrolled off the screen), no formula would have run. The cost: the first read waits for the work, and a cell must remember whether it is dirty.');
    }
    return F;
  }
  var player = k.player({ frames: [], interval: 1700, draw: function (f) {
    Object.keys(G).forEach(function (id) {
      G[id].vt.textContent = f.v[id];
      var c = f.cls[id];
      G[id].g.setAttribute('class', 'p44-c' + (c ? ' s-' + c : ''));
    });
    vars.set({ evaluations: f.evals, 'wrong values shown': f.wrong, 'A1 computed': f.a1 + (f.a1 === 1 ? ' time' : ' times') });
  } });
  var seg = k.seg([['sheet', 'Sheet order'], ['push', 'Push at once'], ['topo', 'Topological'], ['lazy', 'Lazy']], 'sheet', function (m) { player.set(frames(m)); }, {
    name: 'Way to recalculate', help: 'Picks how the sheet brings cells up to date after B2 changes. Watch the counters: how many formulas ran, how many wrong values a screen could have shown, and how often A1 was computed. Only topological order and lazy evaluation run each formula once with no wrong value.' });
  body.insertBefore(k.tools(seg), body.firstChild);
  body.insertBefore(vars.el, player.note);
  body.insertBefore(k.stage(svg), vars.el);
  body.insertBefore(k.legend([['active', 'running now'], ['done', 'up to date'], ['bad', 'wrong or stale'], ['frontier', 'marked dirty']]), player.note);
  player.set(frames('sheet'));
});

/* ================= cycle detection before an edit ================= */
DSA.viz('p44-cycle', function (body, k) {
  var POS = { A1: [72, 92], B1: [220, 92], C1: [368, 92], D1: [368, 222] }, BW = 58, BH = 28;
  var BASE = [['C1', '5'], ['B1', '=C1+1'], ['A1', '=B1+1'], ['D1', '7']];
  var EDITS = { loop: ['C1', '=A1+1'], self: ['B1', '=B1*2'], fine: ['C1', '=D1*2'] };
  var mid = 'p44y' + (++p44Uid);
  var svg = k.s('svg', { viewBox: '0 0 440 272', role: 'img', 'aria-label': 'cells and the edges between them' });
  p44Markers(k, svg, { [mid + 'n']: 'var(--text-soft)', [mid + 'b']: 'var(--v-bad)', [mid + 'f']: 'var(--v-frontier)', [mid + 'c']: 'var(--v-compare)' });
  var gA = k.s('g'), gC = k.s('g'), G = {}, B = {};
  svg.appendChild(gA); svg.appendChild(gC);
  Object.keys(POS).forEach(function (id) {
    var x = POS[id][0], y = POS[id][1], g = k.s('g', { class: 'p44-c' });
    B[id] = { x: x, y: y, w: BW, h: BH };
    g.appendChild(k.s('rect', { class: 'bx', x: x - BW, y: y - BH, width: 2 * BW, height: 2 * BH, rx: 8 }));
    var ft = k.s('text', { class: 'ft', x: x, y: y - 12, style: 'font-size:13px' });
    var vt = k.s('text', { class: 'vl', x: x, y: y + 12, style: 'font-size:17px' });
    g.appendChild(ft); g.appendChild(vt);
    gC.appendChild(g); G[id] = { g: g, ft: ft, vt: vt };
  });
  var which = 'loop', policy = 'reject';
  function edgePath(a, b) {
    if (a === b) { var p = B[a]; return 'M' + (p.x - 16) + ',' + (p.y - BH) + 'C' + (p.x - 40) + ',' + (p.y - BH - 46) + ' ' + (p.x + 40) + ',' + (p.y - BH - 46) + ' ' + (p.x + 14) + ',' + (p.y - BH - 4); }
    if (a === 'A1' && b === 'C1') return 'M' + B.A1.x + ',' + (B.A1.y + BH) + 'C' + B.A1.x + ',' + (B.A1.y + 120) + ' ' + B.C1.x + ',' + (B.C1.y + 120) + ' ' + (B.C1.x - 20) + ',' + (B.C1.y + BH + 4);
    return p44Curve(B[a], B[b], 0);
  }
  function frames() {
    var s = new P44.Sheet(); BASE.forEach(function (p) { s.set(p[0], p[1]); });
    var at = EDITS[which][0], raw = EDITS[which][1], nx = P44.parse(raw.slice(1)), rd = P44.reads(nx);
    var old = {}; Object.keys(POS).forEach(function (id) { old[id] = { f: s.raw(id), v: P44.show(s.val(id)) }; });
    var edges = []; Object.keys(s.prec).forEach(function (to) { s.precs(to).forEach(function (fr) { edges.push({ a: fr, b: to }); }); });
    var newEdges = rd.map(function (fr) { return { a: fr, b: at, proposed: true }; });
    var F = [];
    function snap(o) { F.push(Object.assign({ cells: old, edges: edges.concat(newEdges), cls: {}, ecls: {} }, o)); }
    snap({ note: 'The user types <code>' + raw + '</code> into ' + at + '. Arrows show which way values flow: from a cell to the cells that read it. The dashed arrow is the edge this formula <b>would</b> add: ' + rd.join(', ') + ' \u2192 ' + at + '. Before changing anything, ask: does ' + rd.join(' or ') + ' already depend on ' + at + '? Walk from ' + at + ' along the arrows.' });
    var cyc = s.findCycle(at, rd), seen = {};
    cyc.visited.forEach(function (a, i) {
      var cls = {}; Object.keys(seen).forEach(function (x) { cls[x] = 'frontier'; }); cls[a] = 'active'; seen[a] = 1;
      var hit = rd.indexOf(a) >= 0, ds = s.deps(a);
      snap({ cls: cls, note: 'Visit <b>' + a + '</b>' + (i === 0 ? ' (the cell being edited)' : '') + '. ' + (hit ? '<b>' + a + ' is a cell the new formula reads.</b>' : ds.length ? 'It is read by ' + ds.join(', ') + ': visit ' + (ds.length > 1 ? 'them' : 'it') + ' next.' : 'Nothing reads it: a dead end.') });
    });
    if (cyc.path) {
      var cls2 = {}, ecls = {}; cyc.path.forEach(function (x) { cls2[x] = 'bad'; });
      for (var j = 0; j + 1 < cyc.path.length; j++) ecls[cyc.path[j] + '>' + cyc.path[j + 1]] = 'bad';
      snap({ cls: cls2, ecls: ecls, note: '<b>A loop: ' + cyc.path.join(' \u2192 ') + '.</b> ' + (cyc.path.length === 2 ? at + ' would read itself.' : at + ' would read ' + cyc.path[cyc.path.length - 2] + ', which already depends on ' + at + '.') + ' No order can compute these cells, because each would have to go first. The walk visited ' + cyc.visited.length + ' cell' + (cyc.visited.length > 1 ? 's' : '') + ' and touched nothing.' });
      if (policy === 'reject') {
        snap({ cls: cls2, edges: edges, note: '<b>Reject:</b> the edit is refused with the message "Circular reference: ' + cyc.path.join(' \u2192 ') + '". ' + at + ' keeps <code>' + p44Esc(old[at].f) + '</code>, no edge is added, and the graph stays free of loops, so recalculation never has to deal with one.' });
      } else {
        var marked = {}; Object.keys(old).forEach(function (id) { marked[id] = old[id]; });
        cyc.path.forEach(function (x) { marked[x] = { f: x === at ? raw : old[x].f, v: '#CYCLE!' }; });
        snap({ cells: marked, cls: cls2, ecls: ecls, edges: edges.concat(newEdges.map(function (e) { return { a: e.a, b: e.b }; })), note: '<b>Mark:</b> the edit is kept (the user\u2019s text is not thrown away), the edge is added, and every cell on the loop shows <b>#CYCLE!</b>. When the user later breaks the loop, those cells compute again. Recalculation must now cope with a loop: in Kahn\u2019s algorithm the cells on it never reach a count of 0, which is how they are found.' });
      }
    } else {
      s.set(at, raw);
      var done = {}; Object.keys(POS).forEach(function (id) { done[id] = { f: s.raw(id), v: P44.show(s.val(id)) }; });
      var cls3 = {}; ['C1', 'B1', 'A1'].forEach(function (x) { cls3[x] = 'done'; });
      snap({ cells: done, cls: cls3, edges: edges.filter(function (e) { return e.b !== at; }).concat(newEdges.map(function (e) { return { a: e.a, b: e.b }; })), note: 'The walk ended without meeting ' + rd.join(' or ') + ', so there is <b>no loop</b>. The edit goes ahead: ' + at + ' drops its old edge, gets the new one from ' + rd.join(', ') + ', and the cells downstream recalculate: C1 = 14, B1 = 15, A1 = 16.' });
    }
    return F;
  }
  var player = k.player({ frames: [], interval: 1600, draw: function (f) {
    gA.textContent = '';
    f.edges.forEach(function (e) {
      var c = f.ecls[e.a + '>' + e.b] || (e.proposed ? 'compare' : null);
      var cls = 'p44-arr' + (c ? ' s-' + c : '') + (e.proposed ? ' dash' : '');
      gA.appendChild(k.s('path', { class: cls, d: edgePath(e.a, e.b), 'marker-end': 'url(#' + mid + (c === 'bad' ? 'b' : c === 'compare' ? 'c' : 'n') + ')' }));
    });
    Object.keys(G).forEach(function (id) {
      var c = f.cells[id];
      G[id].ft.textContent = id + (c.f && c.f.charAt(0) === '=' ? ' ' + c.f : '');
      G[id].vt.textContent = c.v;
      G[id].g.setAttribute('class', 'p44-c' + (f.cls[id] ? ' s-' + f.cls[id] : '') + (c.v.charAt(0) === '#' ? ' err' : ''));
    });
  } });
  var segE = k.seg([['loop', 'C1 = A1+1'], ['self', 'B1 = B1*2'], ['fine', 'C1 = D1*2']], 'loop', function (v) { which = v; player.set(frames()); }, {
    name: 'Edit to try', help: 'Picks the formula the user types. C1 = A1+1 closes a loop through three cells; B1 = B1*2 is a cell reading itself; C1 = D1*2 is safe, and the walk proves it.' });
  var segP = k.seg([['reject', 'Reject'], ['mark', 'Mark #CYCLE!']], 'reject', function (v) { policy = v; player.set(frames()); }, {
    name: 'When a loop is found', help: 'Reject refuses the edit and keeps the sheet as it was. Mark keeps the text and shows #CYCLE! in every cell on the loop. Only the last frame differs.' });
  body.insertBefore(k.tools(segE, segP), body.firstChild);
  body.insertBefore(k.stage(svg), player.note);
  body.insertBefore(k.legend([['active', 'visiting'], ['frontier', 'visited'], ['bad', 'on the loop'], ['done', 'recalculated'], ['compare', 'the edge the formula would add']]), player.note);
  player.set(frames());
});

/* ================= the class diagram ================= */
var P44_POS = {
  wide: { Sheet: [220, 56], Cell: [62, 190], Addr: [62, 56], DependencyGraph: [362, 190], Parser: [215, 190], Expr: [215, 330], Binary: [90, 470], Call: [215, 470], Ref: [340, 470], Functions: [80, 590], SheetFunction: [270, 590], CellListener: [362, 56] },
  phone: { Sheet: [220, 40], Addr: [62, 40], CellListener: [375, 40], Cell: [62, 150], Parser: [220, 150], DependencyGraph: [370, 150], Expr: [220, 255], Binary: [70, 365], Call: [220, 365], Ref: [370, 365], Functions: [95, 470], SheetFunction: [320, 470] }
};
function p44Classes(phone) {
  var P = P44_POS[phone ? 'phone' : 'wide'];
  var C = [
    { id: 'Sheet', name: 'Sheet', fields: ['- cells: Map<Addr,Cell>'], methods: ['+ edit(addr, raw)', '+ undo(), redo()', '+ subscribe(addr, l)'] },
    { id: 'Addr', name: 'Addr', kind: 'record', fields: ['row, col'] },
    { id: 'CellListener', name: 'CellListener', kind: 'interface', methods: ['+ changed(a, old, now)'] },
    { id: 'Cell', name: 'Cell', fields: ['raw: String', 'formula: Expr', 'value: Value'] },
    { id: 'Parser', name: 'Parser', methods: ['+ parse(text): Expr'] },
    { id: 'DependencyGraph', name: 'DependencyGraph', fields: ['- precedents', '- dependents'], methods: ['+ setPrecedents(a, s)', '+ findCycle(a, s)', '+ downstream(cells)'] },
    { id: 'Expr', name: 'Expr', kind: 'interface', methods: ['+ eval(cells): Value', '+ reads(out)', '+ show(): String'] },
    { id: 'Binary', name: 'Binary', fields: ['op, left, right'] },
    { id: 'Call', name: 'Call', fields: ['fn, args'] },
    { id: 'Ref', name: 'Ref', fields: ['at: Addr'] },
    { id: 'Functions', name: 'Functions', fields: ['- byName: Map'], methods: ['+ register(n, f)'] },
    { id: 'SheetFunction', name: 'SheetFunction', kind: 'interface', methods: ['+ apply(values)'] }
  ];
  C.forEach(function (c) { c.x = P[c.id][0]; c.y = P[c.id][1]; });
  return C;
}
function p44Rels() {
  return [
    { from: 'Sheet', to: 'Cell', type: 'composition', toMult: '*' },
    { from: 'Sheet', to: 'DependencyGraph', type: 'composition' },
    { from: 'Sheet', to: 'Parser', type: 'dependency' },
    { from: 'Sheet', to: 'CellListener', type: 'association', directed: true },
    { from: 'Sheet', to: 'Addr', type: 'dependency' },
    { from: 'Cell', to: 'Expr', type: 'association', directed: true, via: 'vh' },
    { from: 'Parser', to: 'Expr', type: 'dependency' },
    { from: 'Binary', to: 'Expr', type: 'implements' },
    { from: 'Call', to: 'Expr', type: 'implements' },
    { from: 'Ref', to: 'Expr', type: 'implements' },
    { from: 'Call', to: 'SheetFunction', type: 'association', directed: true },
    { from: 'Functions', to: 'SheetFunction', type: 'aggregation', toMult: '*' }
  ];
}
var P44_ROLE = {
  Sheet: ['Sheet (the facade)', 'The one object the user interface calls. <code>edit(addr, raw)</code> parses the input, asks the graph whether it would close a loop, swaps the cell\u2019s edges, and recalculates downstream in topological order. It keeps the undo and redo stacks and tells listeners about changed values.', ['Cell', 'DependencyGraph', 'Parser', 'CellListener', 'Addr']],
  Addr: ['Addr (a record, a value object)', 'A row and a column. Two Addr with the same numbers are equal, so it can be a map key. <code>Addr.of("B3")</code> parses the text; <code>toString()</code> prints it back.', ['Sheet', 'Ref']],
  CellListener: ['CellListener (the observer)', 'A screen cell or a chart implements <code>changed(addr, old, now)</code> and subscribes. The sheet calls it once per changed value, after the whole recalculation, and never for a value that stayed the same.', ['Sheet']],
  Cell: ['Cell', 'The raw input exactly as typed (<code>=A1*B1</code>), the parsed formula (or none for a typed value), and the current value. Keeping the raw text means a formula that does not parse can still be shown and fixed.', ['Sheet', 'Expr']],
  Parser: ['Parser', 'Turns formula text into an Expr tree by recursive descent: one method per level of precedence. It resolves function names through Functions, so an unknown name gives #NAME?.', ['Expr', 'Functions', 'Sheet']],
  DependencyGraph: ['DependencyGraph', 'Two maps: <b>precedents</b> (the cells a cell reads) and <b>dependents</b> (the cells that read it). <code>setPrecedents</code> removes a cell\u2019s old edges and adds the new ones; <code>findCycle</code> walks the dependents before an edit; <code>downstream</code> finds what an edit affects.', ['Sheet']],
  Expr: ['Expr (interface: the interpreter pattern)', 'One node of a formula tree. <code>eval</code> computes its value from its children (and from cells, through the sheet), <code>reads</code> lists the cells it reads, which is how the graph gets its edges, and <code>show</code> prints the formula back.', ['Binary', 'Call', 'Ref', 'Parser', 'Cell']],
  Binary: ['Binary', 'An operator with a left and a right child: + \u2212 * /. It evaluates both children, passes on an error, treats an empty cell as 0, and gives #DIV/0! for a division by zero.', ['Expr']],
  Call: ['Call', 'A function call such as <code>SUM(A1:A3, 2)</code>. A range argument becomes all of its cell values. The function itself comes from the registry.', ['Expr', 'SheetFunction']],
  Ref: ['Ref', 'A reference to one cell. Its value is whatever that cell holds now. A range node (not drawn) does the same for a rectangle of cells.', ['Expr', 'Addr']],
  Functions: ['Functions (a registry)', 'A map from a name to a SheetFunction. Adding ROUND is one new class and one <code>register</code> line; the parser, the tree and the sheet do not change.', ['SheetFunction', 'Parser']],
  SheetFunction: ['SheetFunction (interface: a strategy)', '<code>apply(values)</code>: SUM, AVG, MIN and MAX each implement it. They share one rule: an error wins, numbers count, empty cells and text are skipped.', ['Functions', 'Call']]
};
DSA.viz('p44-classes', function (body, k) {
  var note = p44Note(k), stage = k.stage(), legend = k.h('div'), cd = null, phone = null;
  k.explain('Tap a class', 'Lights up the class and the classes it works with, and the caption says what it holds and does. On a phone the boxes show names only; the members are in the caption and on hover.');
  function build() {
    var p = p44Phone(body); if (p === phone && cd) return; phone = p;
    stage.textContent = '';
    cd = k.classDiagram({ label: 'spreadsheet classes', classes: p44Classes(phone), relations: p44Rels(), maxBox: 200 });
    cd.el.setAttribute('data-help', '');
    cd.onClass(function (id) {
      var r = P44_ROLE[id]; if (!r) return;
      var m = {};
      Object.keys(P44_ROLE).forEach(function (x) { m[x] = 'dim'; });
      r[2].forEach(function (x) { m[x] = 'compare'; });
      m[id] = 'active';
      cd.set(m);
      legend.textContent = ''; legend.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
      note.say('<b>' + r[0] + '.</b> ' + r[1]);
    });
    stage.appendChild(cd.el);
  }
  body.appendChild(stage);
  body.appendChild(legend);
  body.appendChild(note);
  build();
  note.say('<b>Three groups meet in Sheet.</b> At the top, the sheet itself: cells, addresses and listeners. In the middle, <b>who reads whom</b>: the DependencyGraph. At the bottom, <b>what a formula is</b>: the Parser builds a tree of Expr nodes, and Call nodes get their functions from the Functions registry. Tap a class.');
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (p44Phone(body) !== phone) { build(); legend.textContent = ''; } }).observe(body);
});

/* ================= key flows ================= */
function p44SeqWidget(body, k, FLOWS, key, opts) {
  var stage = k.stage(), seq = null;
  function build(kk) {
    stage.textContent = '';
    var ms = FLOWS[kk].msgs.map(function (m, i, a) { // a call with no reply draws as a plain arrow, so no activation bar is left open
      var nx = a[i + 1], replied = nx && nx.kind === 'return' && nx.from === m.to;
      return !m.kind && m.from !== m.to && !replied && i > 0 ? Object.assign({}, m, { kind: 'async' }) : m;
    });
    seq = k.sequence({ actors: FLOWS[kk].actors, messages: ms, label: 'sequence: ' + kk });
    stage.appendChild(seq.el);
    return [{ i: -1, note: FLOWS[kk].intro + ' Press Play, or step with the arrows.' }].concat(FLOWS[kk].msgs.map(function (m, i) { return { i: i, note: m.note }; }));
  }
  body.appendChild(k.tools(k.seg(Object.keys(FLOWS).map(function (x) { return [x, FLOWS[x].label]; }), key, function (v) { player.set(build(v)); }, opts)));
  body.appendChild(stage);
  var player = k.player({ frames: build(key), interval: 1800, draw: function (f) { seq.show(f.i); } });
}
DSA.viz('p44-flows', function (body, k) {
  var UI = { id: 'u', name: 'UI' }, S = { id: 's', name: 'Sheet' }, P = { id: 'p', name: 'Parser' }, G = { id: 'g', name: 'Graph' }, L = { id: 'l', name: 'Chart', short: 'Chart' };
  var FLOWS = {
    formula: { label: 'Type a formula', actors: [UI, S, P, G, L], intro: 'The example sheet. C4 holds <code>=SUM(C1:C3)</code> = 90, and a chart watches C4, D4 and D5. The user changes C4 to <code>=SUM(C1:C2)</code>.', msgs: [
      { from: 'u', to: 's', text: 'edit(C4, raw)', note: 'The UI hands the raw text to the Sheet, the one object it talks to.' },
      { from: 's', to: 'p', text: 'parse(text)', note: 'The text starts with =, so the Sheet asks the Parser for a tree.' },
      { from: 'p', to: 's', text: 'tree', kind: 'return', note: 'The Parser returns the tree: a Call to SUM with one range argument. The Sheet asks the tree which cells it reads: C1 and C2.' },
      { from: 's', to: 'g', text: 'findCycle(C4)', note: '<b>Before changing anything</b>, the Sheet asks the graph: would C4 reading C1 and C2 close a loop? The graph walks from C4 along "is read by" edges: D4, D5. Neither is C1 or C2.' },
      { from: 'g', to: 's', text: 'none', kind: 'return', note: 'No loop. Now it is safe to change the sheet.' },
      { from: 's', to: 'g', text: 'setPrecedents', note: 'The graph removes C4\u2019s old edges (from C1, C2, C3) and adds the new ones (from C1, C2). C3 no longer has C4 as a dependent.' },
      { from: 's', to: 's', text: 'recalc(C4)', note: 'The Sheet finds everything downstream of C4 (D4, D5) and runs them in topological order: C4 = 70, D4 = 7, D5 = 77. Each once.' },
      { from: 's', to: 'l', text: 'changed(C4,\u2026)', note: 'Only now, with every value final, the Sheet tells the chart about C4, D4 and D5, once each. The chart never sees a half-updated sheet.' },
      { from: 's', to: 'u', text: 'order, values', kind: 'return', note: 'The UI redraws the three changed cells.' }
    ] },
    cycle: { label: 'Edit makes a loop', actors: [UI, S, P, G, L], intro: 'The same sheet. The user types <code>=D5</code> into C1. D5 depends on C4, and C4 depends on C1.', msgs: [
      { from: 'u', to: 's', text: 'edit(C1, "=D5")', note: 'The edit arrives.' },
      { from: 's', to: 'p', text: 'parse("D5")', note: 'Parse first: the formula is fine on its own.' },
      { from: 'p', to: 's', text: 'tree', kind: 'return', note: 'The tree is a single Ref to D5: the formula reads one cell.' },
      { from: 's', to: 'g', text: 'findCycle(C1)', note: 'The graph walks from C1 along "is read by": C1 is read by C4, C4 by D4 and D5. D5 is a cell the new formula reads.' },
      { from: 'g', to: 's', text: 'C1\u2192C4\u2192D5\u2192C1', kind: 'return', note: 'It returns the loop: C1 is read by C4, C4 by D5, and C1 would read D5.' },
      { from: 's', to: 'u', text: 'CycleException', kind: 'return', note: 'With the reject policy the Sheet throws, and <b>nothing has changed</b>: no cell, no edge, no undo step. The UI shows "Circular reference: C1 \u2192 C4 \u2192 D5 \u2192 C1" and the chart hears nothing.' }
    ] },
    undo: { label: 'Undo', actors: [UI, S, P, G, L], intro: 'After the formula edit above, the user presses Undo. The undo stack holds one command: (C4, before "=SUM(C1:C3)", after "=SUM(C1:C2)").', msgs: [
      { from: 'u', to: 's', text: 'undo()', note: 'Undo arrives at the Sheet.' },
      { from: 's', to: 's', text: 'pop the edit', note: 'The Sheet pops the last edit and pushes it on the redo stack. An edit is a <b>command</b> that stores the cell and its input before and after (page 43 explains the two stacks).' },
      { from: 's', to: 'p', text: 'parse(before)', note: 'Undo is the same path as an edit, with the old text: parse <code>=SUM(C1:C3)</code>.' },
      { from: 'p', to: 's', text: 'tree', kind: 'return', note: 'It reads C1, C2, C3 again.' },
      { from: 's', to: 'g', text: 'setPrecedents', note: 'The edge from C3 comes back. (The cycle check runs too, and passes: this exact state existed before.)' },
      { from: 's', to: 's', text: 'recalc(C4)', note: 'C4 = 90, D4 = 9, D5 = 99, in topological order.' },
      { from: 's', to: 'l', text: 'changed(C4,\u2026)', note: 'The chart is told about the three values that changed back.' }
    ] }
  };
  p44SeqWidget(body, k, FLOWS, 'formula', { name: 'Flow', help: 'Picks one flow: a formula edit that moves edges and recalculates, an edit refused because it would close a loop, and undo, which runs the same path with the old input.' });
});

/* ================= one cell under lazy evaluation ================= */
DSA.viz('p44-states', function (body, k) {
  var sm = k.stateMachine({
    label: 'a cell under lazy evaluation',
    states: [
      { id: 'clean', name: 'Clean', x: 80, y: 60, initial: true },
      { id: 'dirty', name: 'Dirty', x: 360, y: 60 },
      { id: 'computing', name: 'Computing', x: 190, y: 200 },
      { id: 'cycle', name: '#CYCLE!', x: 360, y: 320 }
    ],
    transitions: [
      { from: 'clean', to: 'dirty', event: 'input changed', note: 'A cell it reads changed. Nothing is computed yet; the cell only remembers that its value is out of date, and passes the mark on to the cells that read it.' },
      { from: 'clean', to: 'clean', event: 'read', side: 'top', note: 'Reading a clean cell returns the stored value at once. No formula runs.' },
      { from: 'dirty', to: 'computing', event: 'read', note: 'Someone needs the value. The cell starts its formula, which may read other dirty cells first: they compute too, depth first.' },
      { from: 'computing', to: 'clean', event: 'done', note: 'The formula finished. The value is stored and the cell is clean until an input changes.' },
      { from: 'computing', to: 'cycle', event: 'meets itself', note: 'While computing, the formula asked for a cell that is itself still Computing. That cell is waiting for this one: a loop. The cell shows #CYCLE! instead of waiting for ever.' },
      { from: 'cycle', to: 'dirty', event: 'edit', note: 'The user changes a cell on the loop. The loop may be gone, so the cell is dirty again and the next read tries once more.' }
    ]
  });
  var b = k.stateButtons(sm, [['input changed', 'Input changed'], ['read', 'Read'], ['done', 'Done'], ['meets itself', 'Meets itself'], ['edit', 'Edit']], {
    name: 'Events', help: 'Each button sends that event to one cell. An event with no arrow from the current state is refused, and the caption says why: for example, a clean cell cannot be "done", because nothing is running.'
  });
  body.appendChild(b.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(b.note);
});

/* ================= extensions ================= */
DSA.viz('p44-ext', function (body, k) {
  var phone = p44Phone(body);
  var POS = phone ?
    { Sheet: [245, 40], Graph: [365, 140], Expr: [150, 140], Functions: [60, 240], Cell: [70, 40], X1: [135, 340], X2: [365, 340] } :
    { Sheet: [275, 50], Graph: [380, 175], Expr: [165, 175], Functions: [45, 175], Cell: [75, 50], X1: [95, 320], X2: [370, 320] };
  var CORE = ['Sheet', 'Cell', 'Graph', 'Expr', 'Functions'];
  var EXT = { fn: ['Round'], xsheet: ['Workbook'], insert: ['Shift'], volatile: ['Clock'], big: ['RangeIndex'], persist: ['SheetStore'], collab: ['OpLog'] };
  function at(p) { return { x: POS[p][0], y: POS[p][1] }; }
  var classes = [
    Object.assign({ id: 'Sheet', name: 'Sheet', methods: ['+ edit, undo, redo'] }, at('Sheet')),
    Object.assign({ id: 'Cell', name: 'Cell', fields: ['raw, formula, value'] }, at('Cell')),
    Object.assign({ id: 'Graph', name: 'DependencyGraph' }, at('Graph')),
    Object.assign({ id: 'Expr', name: 'Expr', kind: 'interface' }, at('Expr')),
    Object.assign({ id: 'Functions', name: 'Functions' }, at('Functions')),
    Object.assign({ id: 'Round', name: 'Round', methods: ['+ apply(values)'] }, at('X1')),
    Object.assign({ id: 'Workbook', name: 'Workbook', fields: ['- sheets: Map'] }, at('X2')),
    Object.assign({ id: 'Shift', name: 'RowShift', methods: ['+ rewrite(expr)'] }, at('X1')),
    Object.assign({ id: 'Clock', name: 'Clock', kind: 'interface', methods: ['+ now()'] }, at('X1')),
    Object.assign({ id: 'RangeIndex', name: 'RangeIndex', methods: ['+ readersOf(cell)'] }, at('X2')),
    Object.assign({ id: 'SheetStore', name: 'SheetStore', methods: ['+ save(cells)'] }, at('X1')),
    Object.assign({ id: 'OpLog', name: 'OpLog', fields: ['- ops in order'] }, at('X2'))
  ];
  var rels = [
    { from: 'Sheet', to: 'Cell', type: 'composition' },
    { from: 'Sheet', to: 'Graph', type: 'composition' },
    { from: 'Cell', to: 'Expr', type: 'association', directed: true },
    { from: 'Expr', to: 'Functions', type: 'dependency' },
    { from: 'Functions', to: 'Round', type: 'aggregation' },
    { from: 'Workbook', to: 'Sheet', type: 'composition', toMult: '*', via: 'hv' },
    { from: 'Sheet', to: 'Shift', type: 'dependency', via: 'vh' },
    { from: 'Expr', to: 'Clock', type: 'dependency', via: 'vh' },
    { from: 'Graph', to: 'RangeIndex', type: 'composition' },
    { from: 'Sheet', to: 'SheetStore', type: 'dependency', via: 'vh' },
    { from: 'OpLog', to: 'Sheet', type: 'dependency', via: 'hv' }
  ];
  var cd = k.classDiagram({ label: 'spreadsheet classes with extensions', classes: classes, relations: rels, maxBox: 200 });
  var CASES = {
    now: { changed: [], added: [], say: '<b>Today:</b> the core in five classes (Parser, Addr and the node classes are left out to make room). Pick an extension to see which classes change and what is new.' },
    fn: { changed: [], added: ['Round'], say: '<b>A new function, ROUND.</b> One new class that implements SheetFunction, and one <code>register</code> line in Functions. The parser, the tree, the graph and the sheet do not change: this is what the registry of strategies buys.' },
    xsheet: { changed: ['Expr', 'Graph'], added: ['Workbook'], say: '<b>References to other sheets</b> (<code>=Prices!B2*2</code>). A <b>Workbook</b> holds the sheets. An address gains a sheet name, the parser learns the <code>Name!</code> prefix, and the graph\u2019s nodes become (sheet, cell) pairs, so one graph spans the workbook and a loop across two sheets is still found. Renaming or deleting a sheet turns its references into #REF!.' },
    insert: { changed: ['Sheet', 'Expr', 'Cell'], added: ['Shift'], say: '<b>Insert or delete a row.</b> Every formula that points below the row must shift by one: a <b>RowShift</b> rewrites each tree (a reference below moves down, a range that spans the row grows) and each cell\u2019s raw text is printed again from its tree. Deleting turns references into the row into #REF!; the code on this page does that. The graph is rebuilt for the moved cells.' },
    volatile: { changed: ['Expr', 'Graph'], added: ['Clock'], say: '<b>Volatile functions</b> such as <code>NOW()</code> and <code>RAND()</code>: their value changes with no input changing, so no edge can trigger them. The graph keeps a set of volatile cells, and every recalculation starts from the edited cell <b>plus</b> that set. Time comes from an injected <b>Clock</b>, so tests can fix it.' },
    big: { changed: ['Graph', 'Cell'], added: ['RangeIndex'], say: '<b>Large, sparse sheets.</b> Cells already live in a map, not a 2D array, so a million empty rows cost nothing. The weak spot is ranges: <code>=SUM(A1:A100000)</code> adds 100,000 edges. A <b>RangeIndex</b> stores the range once and answers "which ranges contain this cell?" (an interval tree or a tree per column), so an edit to A500 still finds the SUM.' },
    persist: { changed: ['Sheet'], added: ['SheetStore'], say: '<b>Saving and loading.</b> Store only the raw input of each non-empty cell, never values or edges: those are derived. On load, set every cell, then recalculate everything once in topological order. A <b>SheetStore</b> hides the file format or database. Saving values too makes opening faster, at the cost of trusting them.' },
    collab: { changed: ['Sheet'], added: ['OpLog'], say: '<b>Several people editing at once.</b> A server keeps one ordered <b>OpLog</b> of edits per sheet and applies them through one writer, as the concurrency section shows. Clients send edits, get them back in the server\u2019s order, and recalculate. Two edits to the same cell: the later one in the log wins.' }
  };
  var note = p44Note(k);
  function show(key) {
    var cs = CASES[key], mm = {};
    CORE.forEach(function (id) { mm[id] = key === 'now' ? null : 'dim'; });
    Object.keys(EXT).forEach(function (x) { EXT[x].forEach(function (id) { mm[id] = 'gone'; }); });
    cs.changed.forEach(function (id) { mm[id] = 'active'; });
    cs.added.forEach(function (id) { mm[id] = 'done'; });
    cd.set(mm);
    note.say(cs.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['fn', 'New function'], ['xsheet', 'Other sheets'], ['insert', 'Insert row'], ['volatile', 'NOW / RAND'], ['big', 'Huge sheet'], ['persist', 'Save/load'], ['collab', 'Many users']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. Purple classes must change, green ones are new, and faded ones are untouched.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});
