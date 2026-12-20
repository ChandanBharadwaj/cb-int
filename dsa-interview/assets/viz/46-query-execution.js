/* Widgets for pages/46-query-execution.html
   p46-volcano   the iterator model: Limit / Sort / Filter / Seq Scan pulling rows with next(), pipelined vs blocking
   p46-bitmap    index scan vs bitmap heap scan on 8 heap pages: page reads in key order vs physical order
   p46-access    cost curves for seq scan, index scan and bitmap scan against selectivity (simplified costsize.c)
   p46-join      nested loop, hash and merge join played on two small tables the reader types
   p46-joincost  the four join strategies costed for big tables, memory and indexes from sliders
   p46-extsort   external merge sort with a memory and fan-in slider, and the bounded heap for LIMIT k
   p46-estimate  ANALYZE statistics (MCV list + histogram) and the planner's row estimate against the truth
   p46-dp        join order by dynamic programming over subsets of four tables
   p46-mvcc      two transactions, row versions with xmin / xmax, snapshots and VACUUM
   p46-paging    OFFSET pagination vs keyset pagination: rows read per page
   Every widget runs the real algorithm on input the reader can change. */

(function () {
  if (document.getElementById('p46-style')) return;
  var st = document.createElement('style');
  st.id = 'p46-style';
  st.textContent =
    '.p46-c rect{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.2;transition:fill .3s,stroke .3s,opacity .3s}' +
    '.p46-c text{fill:var(--i,var(--v-idle-ink));font:700 12px var(--mono);text-anchor:middle;dominant-baseline:central}' +
    '.p46-pg rect{fill:color-mix(in srgb,var(--f,var(--v-idle)) 30%,transparent)!important;stroke-width:2}' +
    '.p46-c.s-dim{opacity:.35}.p46-c.s-ghost rect{fill:none;stroke-dasharray:3 3}' +
    '.p46-lab{font:600 12px var(--mono);fill:var(--text-soft)}' +
    '.p46-lab.mid{text-anchor:middle}.p46-lab.end{text-anchor:end}.p46-lab.ink{fill:var(--text)}' +
    '.p46-ttl{font:700 12px var(--sans);fill:var(--text)}' +
    '.p46-ln{stroke:var(--text-soft);stroke-width:1.4;fill:none}' +
    '.p46-ln.on{stroke:var(--accent);stroke-width:2.6}.p46-ln.ok{stroke:var(--v-done);stroke-width:2.6}.p46-ln.no{stroke:var(--v-bad);stroke-width:2}' +
    '.p46-grid{stroke:var(--v-gridline);stroke-width:1}' +
    '.p46-axis{stroke:var(--text-soft);stroke-width:1.3}' +
    '.p46-curve{fill:none;stroke-width:2.6}' +
    '.p46-shade{fill:var(--accent);opacity:.10}' +
    '.p46-bar{transition:width .3s,height .3s,y .3s}' +
    '.p46-mark{stroke:var(--accent);stroke-width:2;stroke-dasharray:4 3}' +
    '.p46-tag{font:700 12px var(--mono)}' +
    '.p46-err{color:var(--red);font-size:.85rem}' +
    '.p46-muted{color:var(--text-soft);font-size:.84rem;margin:8px 2px 0}' +
    '.p46-out{font:500 .82rem var(--mono);color:var(--text-soft);margin:8px 2px 0;overflow-wrap:anywhere}' +
    '.p46-out b{color:var(--text)}' +
    '.p46-dp .vgrid td>div{min-width:56px;padding:0 6px}' +
    '.p46-dp .vgrid td:last-child>div{min-width:84px}' +
    '@media (prefers-reduced-motion: reduce){.p46-c rect,.p46-bar{transition:none}}';
  document.head.appendChild(st);
})();

function p46narrow() { return (window.innerWidth || 1000) < 560; }

/* one SVG cell: <g class="p46-c s-…"><rect/><text/></g> */
function p46cell(k, x, y, w, h, txt) {
  var t = k.s('text', { x: x + w / 2, y: y + h / 2, text: txt == null ? '' : txt });
  var g = k.s('g', { class: 'p46-c' }, k.s('rect', { x: x, y: y, width: w, height: h, rx: 5 }), t);
  g.txt = t;
  g.state = function (s) { g.setAttribute('class', 'p46-c' + (s ? ' ' + String(s).split(/\s+/).map(function (x) { return 's-' + x; }).join(' ') : '')); };
  return g;
}
function p46fmt(n) {
  if (!isFinite(n)) return '∞';
  var a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(a >= 1e13 ? 0 : 1) + 'T';
  if (a >= 1e9) return (n / 1e9).toFixed(a >= 1e10 ? 0 : 1) + 'G';
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
  if (a >= 1e4) return Math.round(n / 1e3) + 'k';
  if (a >= 100) return String(Math.round(n));
  if (a >= 10) return n.toFixed(1).replace(/\.0$/, '');
  return n.toFixed(2).replace(/0$/, '').replace(/\.0?$/, '');
}
function p46commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function p46arrowDefs(k, id) {
  return k.s('defs', k.s('marker', { id: id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
    k.s('path', { d: 'M0,0 L10,5 L0,10 z', style: 'fill:var(--accent)' })));
}

/* ------------------------------------------------------------------
   1. The iterator model: every node has next(); the parent pulls.
   ------------------------------------------------------------------ */
DSA.viz('p46-volcano', function (body, k) {
  var W = p46narrow() ? 340 : 440, BW = p46narrow() ? 150 : 170, BH = 34, STEP = 58, Y0 = 34, X0 = 10;
  var ages = [25, 41, 19, 35, 52, 28, 33, 60, 22, 47], T = 30, LIM = 2, mode = 'filter';
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 262', role: 'img', 'aria-label': 'plan tree pulling rows' });
  var tape = k.tape({ name: 'table users (age of each row, in storage order)', ptrs: false });
  var bufTape = k.tape({ name: 'Sort node: rows held in memory', ptrs: false, index: false, n: 10 });
  var vars = k.vars();
  var nodes = [], edges = [], labs = [], counts = [];

  function names() {
    return mode === 'filter'
      ? ['Limit ' + LIM, 'Filter age > ' + T, 'Seq Scan users']
      : ['Limit ' + LIM, 'Sort by age', 'Filter age > ' + T, 'Seq Scan users'];
  }
  function layout() {
    svg.textContent = ''; nodes = []; edges = []; labs = []; counts = [];
    svg.appendChild(p46arrowDefs(k, 'p46va'));
    svg.appendChild(k.s('text', { class: 'p46-lab ink', x: X0, y: 14, text: 'your app (JDBC) asks for rows' }));
    var nm = names();
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + (Y0 + (nm.length - 1) * STEP + BH + 6));
    for (var c = 0; c < nm.length; c++) {             // connector c sits above node c
      var yT = c === 0 ? 20 : Y0 + (c - 1) * STEP + BH, yB = Y0 + c * STEP;
      var down = k.s('path', { class: 'p46-ln', d: 'M' + (X0 + 34) + ',' + (yT + 2) + ' V' + (yB - 2) });
      var up = k.s('path', { class: 'p46-ln', d: 'M' + (X0 + BW - 34) + ',' + (yB - 2) + ' V' + (yT + 2) });
      svg.appendChild(down); svg.appendChild(up);
      var lab = k.s('text', { class: 'p46-lab', x: X0 + BW + 10, y: (yT + yB) / 2 + 1, 'dominant-baseline': 'central', text: '' });
      svg.appendChild(lab);
      edges.push({ down: down, up: up }); labs.push(lab);
    }
    nm.forEach(function (n, i) {
      var g = p46cell(k, X0, Y0 + i * STEP, BW, BH, n);
      svg.appendChild(g); nodes.push(g);
      var cnt = k.s('text', { class: 'p46-lab', x: X0 + BW + 10, y: Y0 + i * STEP + BH / 2, 'dominant-baseline': 'central', text: '' });
      svg.appendChild(cnt); counts.push(cnt);
    });
  }

  function build() {
    var F = [], n = ages.length, rowCls = ages.map(function () { return 'dim'; }), out = [], buf = [], pulled = 0;
    var nm = names(), iScan = nm.length - 1, iFilter = nm.length - 2, iSort = mode === 'sort' ? 1 : -1;
    var made = nm.map(function () { return 0; });
    function snap(active, edge, note) {
      F.push({ active: active, edge: edge, rowCls: rowCls.slice(), out: out.slice(), buf: buf.slice(), pulled: pulled, made: made.slice(), note: note });
    }
    var pos = 0;
    function scanNext() {
      if (pos >= n) { snap(iScan, { c: iScan, dir: 'up', label: 'end' }, 'Seq Scan has read all ' + n + ' rows. It returns <b>end</b> (null) to Filter.'); return null; }
      var r = pos++; pulled++; made[iScan]++; rowCls[r] = 'compare';
      snap(iScan, { c: iScan, dir: 'up', label: 'row ' + r + ' (age ' + ages[r] + ')' }, 'Seq Scan reads row ' + r + ' from its page and returns it: age <b>' + ages[r] + '</b>.');
      return r;
    }
    function filterNext() {
      for (;;) {
        snap(iFilter, { c: iScan, dir: 'down', label: 'next()' }, 'Filter needs a row, so it calls <code>next()</code> on Seq Scan.');
        var r = scanNext();
        if (r === null) { snap(iFilter, { c: iFilter, dir: 'up', label: 'end' }, 'No rows left below, so Filter also returns <b>end</b>.'); return null; }
        if (ages[r] > T) {
          rowCls[r] = 'done'; made[iFilter]++;
          snap(iFilter, { c: iFilter, dir: 'up', label: 'age ' + ages[r] }, ages[r] + ' &gt; ' + T + ', so Filter returns this row upward at once. It keeps nothing.');
          return r;
        }
        rowCls[r] = 'bad';
        snap(iFilter, null, ages[r] + ' is not &gt; ' + T + '. Filter drops the row and loops to ask Seq Scan again.');
      }
    }
    var sorted = null, sp = 0;
    function sortNext() {
      if (!sorted) {
        snap(iSort, null, 'Sort is a <b>blocking</b> node: before it can return its first row it must have seen every row, because the last row read might be the smallest.');
        for (;;) {
          snap(iSort, { c: iFilter, dir: 'down', label: 'next()' }, 'Sort calls <code>next()</code> on Filter to collect its input.');
          var r = filterNext();
          if (r === null) break;
          buf.push(r);
          snap(iSort, null, 'Sort stores row ' + r + ' (age ' + ages[r] + ') in memory. It now holds ' + buf.length + ' row' + (buf.length > 1 ? 's' : '') + ' and has returned none.');
        }
        sorted = buf.slice().sort(function (a, b) { return ages[a] - ages[b] || a - b; });
        buf = sorted.slice();
        snap(iSort, null, 'Input finished. Sort orders its ' + buf.length + ' rows by age (in memory with quicksort, because they fit in <code>work_mem</code>).');
      }
      if (sp >= sorted.length) { snap(iSort, { c: iSort, dir: 'up', label: 'end' }, 'Sort has handed out every row: <b>end</b>.'); return null; }
      var x = sorted[sp++]; made[iSort]++;
      snap(iSort, { c: iSort, dir: 'up', label: 'age ' + ages[x] }, 'Sort returns its next smallest row: age <b>' + ages[x] + '</b>.');
      return x;
    }
    var child = mode === 'sort' ? sortNext : filterNext, done = 0;
    snap(-1, null, 'Your app asks the top node, Limit, for rows one at a time. Nothing has been read yet: every node is idle.');
    for (;;) {
      if (done === LIM) {
        snap(0, { c: 0, dir: 'up', label: 'end' }, 'Limit already returned ' + LIM + ' row' + (LIM > 1 ? 's' : '') + '. It answers <b>end</b> without calling its child, so ' + (n - pulled) + ' row' + (n - pulled === 1 ? ' was' : 's were') + ' never read.');
        break;
      }
      snap(0, { c: 1, dir: 'down', label: 'next()' }, 'The app calls <code>next()</code> on Limit; Limit calls <code>next()</code> on its child.');
      var r = child();
      if (r === null) { snap(0, { c: 0, dir: 'up', label: 'end' }, 'The child ran out of rows, so Limit returns <b>end</b> to the app.'); break; }
      done++; made[0]++; out.push(r);
      snap(0, { c: 0, dir: 'up', label: 'age ' + ages[r] }, 'Limit passes the row (age ' + ages[r] + ') to the app. That is ' + done + ' of ' + LIM + '.');
    }
    snap(-1, null, 'Done. Seq Scan read <b>' + pulled + ' of ' + n + '</b> rows. ' + (mode === 'filter'
      ? 'Every node here is pipelined: a row flows straight up, so LIMIT stops the scan early.'
      : 'Sort blocked: it needed every row before returning the first, so LIMIT could not stop the scan early.'));
    return F;
  }

  function draw(f) {
    nodes.forEach(function (g, i) { g.state(i === f.active ? 'active' : null); });
    edges.forEach(function (e, c) {
      e.down.setAttribute('class', 'p46-ln' + (f.edge && f.edge.c === c && f.edge.dir === 'down' ? ' on' : ''));
      e.up.setAttribute('class', 'p46-ln' + (f.edge && f.edge.c === c && f.edge.dir === 'up' ? (f.edge.label === 'end' ? ' no' : ' ok') : ''));
      e.down.setAttribute('marker-end', f.edge && f.edge.c === c && f.edge.dir === 'down' ? 'url(#p46va)' : '');
      e.up.setAttribute('marker-end', f.edge && f.edge.c === c && f.edge.dir === 'up' ? 'url(#p46va)' : '');
      labs[c].textContent = f.edge && f.edge.c === c ? (f.edge.dir === 'down' ? '↓ ' : '↑ ') + f.edge.label : '';
    });
    counts.forEach(function (t, i) { t.textContent = f.made[i] ? 'returned ' + f.made[i] : ''; });
    tape.set({ items: ages, cls: f.rowCls });
    if (mode === 'sort') bufTape.set({ items: f.buf.map(function (r) { return { id: 'r' + r, v: ages[r] }; }) });
    bufTape.el.style.display = mode === 'sort' ? '' : 'none';
    vars.set({ 'rows read by scan': f.pulled + ' / ' + ages.length, 'rows to app': f.out.map(function (r) { return ages[r]; }).join(', ') || 'none' });
  }

  var seg = k.seg([['filter', 'WHERE … LIMIT'], ['sort', 'WHERE … ORDER BY … LIMIT']], mode, function (v) { mode = v; rerun(); }, { name: 'Query',
    help: 'Picks the plan. <b>WHERE … LIMIT</b> is Limit → Filter → Seq Scan; the ORDER BY version adds a Sort node. Without Sort the scan stops after a few rows, because each row flows straight up to Limit. With Sort it reads every row, because Sort cannot return its first row before it has seen the last.' });
  var inAges = k.input({ label: 'ages (4-10 numbers, 1-99)', name: 'Ages', value: ages.join(' '), width: 200, on: function (v) {
    var a = k.ints(v, { min: 1, max: 99, minLen: 4, maxLen: 10 }); inAges.bad(!a); if (a) { ages = a; rerun(); }
  }, help: 'The rows of the table, in storage order. The filter is fixed at age &gt; 30. Put ages above 30 at the front and the plan without Sort reads fewer rows; put them at the end and it reads almost the whole table, because Limit can stop only once enough rows have passed the filter.' });
  var sL = k.slider({ label: 'limit', name: 'Limit', min: 1, max: 5, value: LIM, width: 130, on: function (v) { LIM = v; rerun(); },
    help: 'How many rows the app wants. Without Sort, a higher limit makes the scan read further, until that many rows have passed the filter. With Sort, the "rows read by scan" chip shows every row whatever the limit, because the sort must finish first.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(inAges, sL));
  body.appendChild(k.stage(svg, tape.el, bufTape.el, vars.el));
  body.appendChild(k.legend([['active', 'node running now'], ['compare', 'read, in flight'], ['done', 'passed the filter'], ['bad', 'dropped by the filter']]));
  var player = k.player({ frames: [], draw: draw, interval: 900 });
  function rerun() { layout(); player.set(build()); }
  rerun();
});

/* ------------------------------------------------------------------
   2. Index scan vs bitmap heap scan: which heap pages, in which order
   ------------------------------------------------------------------ */
DSA.viz('p46-bitmap', function (body, k) {
  var narrow = p46narrow(), W = narrow ? 340 : 440, P = 8, S = 4, H = 236;
  var PW = (W - 20 - (P - 1) * 4) / P, mode = 'index', M = 9, rnd = k.rng(46), tids = [];
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'index entries pointing into heap pages' });
  var vars = k.vars();
  var idxEls = [], pageEls = [], slotEls = [], bitEls = [], ptrLine = null, IW = 0;

  function deal() {
    var all = [];
    for (var p = 0; p < P; p++) for (var s = 0; s < S; s++) all.push([p, s]);
    for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = all[i]; all[i] = all[j]; all[j] = t; }
    tids = all.slice(0, M);                      // index order = key order; the TIDs land anywhere
  }
  function layout() {
    svg.textContent = ''; idxEls = []; pageEls = []; slotEls = []; bitEls = [];
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + (mode === 'bitmap' ? H : 210));
    svg.appendChild(k.s('text', { class: 'p46-ttl', x: 10, y: 12, text: 'index leaf entries, in key order: page·slot' }));
    IW = Math.min(36, (W - 20 - (M - 1) * 3) / M);
    var total = M * IW + (M - 1) * 3, x0 = (W - total) / 2;
    tids.forEach(function (t, i) {
      var g = p46cell(k, x0 + i * (IW + 3), 22, IW, 26, t[0] + '·' + t[1]);
      g.cx = x0 + i * (IW + 3) + IW / 2;
      svg.appendChild(g); idxEls.push(g);
    });
    ptrLine = k.s('path', { class: 'p46-ln on', d: '' });
    svg.appendChild(ptrLine);
    svg.appendChild(k.s('text', { class: 'p46-ttl', x: 10, y: 92, text: 'heap pages of the table (4 rows each)' }));
    for (var p = 0; p < P; p++) {
      var x = 10 + p * (PW + 4);
      var pg = p46cell(k, x, 100, PW, 4 * 20 + 8, '');
      pg.firstChild.setAttribute('rx', 6);
      pg.state = (function (g) { return function (st2) { g.setAttribute('class', 'p46-c p46-pg' + (st2 ? ' s-' + st2 : '')); }; })(pg);
      svg.appendChild(pg); pageEls.push(pg); slotEls.push([]);
      for (var s = 0; s < S; s++) {
        var c = p46cell(k, x + 4, 104 + s * 20, PW - 8, 16, '');
        c.firstChild.setAttribute('rx', 3);
        svg.appendChild(c); slotEls[p].push(c);
      }
      svg.appendChild(k.s('text', { class: 'p46-lab mid', x: x + PW / 2, y: 202, text: 'p' + p }));
      var b = k.s('text', { class: 'p46-tag', x: x + PW / 2, y: 224, 'text-anchor': 'middle', text: '' });
      svg.appendChild(b); bitEls.push(b);
    }
  }

  function build() {
    var F = [], reads = 0, held = -1, readList = [], jumps = 0, bits = [];
    for (var p = 0; p < P; p++) bits.push(0);
    function snap(o) {
      F.push({ e: o.e, page: o.page, slot: o.slot, reads: reads, list: readList.slice(), jumps: jumps, bits: bits.slice(), phase: o.phase, fetched: o.fetched || {}, note: o.note });
    }
    var fetched = {};
    if (mode === 'index') {
      snap({ e: -1, page: -1, note: 'An <b>index scan</b> walks the index entries in key order and, for each one, fetches the row from the heap page its TID names.' });
      tids.forEach(function (t, i) {
        var p = t[0], same = p === held, back = held >= 0 && p < held;
        if (!same) { reads++; readList.push(p); if (back) jumps++; }
        fetched[p + '.' + t[1]] = 1;
        snap({ e: i, page: p, slot: t[1], fetched: k.clone(fetched), note: same
          ? 'Entry ' + (i + 1) + ' points to page ' + p + ', the page already in hand. No new read.'
          : 'Entry ' + (i + 1) + ' points to page <b>' + p + '</b>' + (held >= 0 ? (back ? ', back behind page ' + held + ': a jump backwards on disk' : ', further along than page ' + held) : '') + '. Read it (page read ' + reads + ').' });
        held = p;
      });
      var uniq = {}; readList.forEach(function (x) { uniq[x] = 1; });
      snap({ e: -1, page: -1, fetched: k.clone(fetched), note: 'Done: <b>' + reads + '</b> page reads for ' + Object.keys(uniq).length + ' different pages, in random order with ' + jumps + ' backward jumps. On a big table each one is a random read, and the same page may be read again after it left the cache.' });
    } else {
      snap({ e: -1, page: -1, phase: 1, note: 'A <b>bitmap scan</b> works in two steps. Step 1, Bitmap Index Scan: walk the index and only <i>remember</i> which pages hold matches, one bit per page.' });
      tids.forEach(function (t, i) {
        var was = bits[t[0]]; bits[t[0]] = 1;
        snap({ e: i, page: -1, phase: 1, note: 'Entry ' + (i + 1) + ' names page ' + t[0] + '. ' + (was ? 'Its bit is already set.' : 'Set bit ' + t[0] + '.') + ' No heap page is read yet.' });
      });
      snap({ e: -1, page: -1, phase: 2, note: 'Step 2, Bitmap Heap Scan: walk the bitmap from page 0 upwards, so the heap is read in physical order and each page at most once.' });
      for (var q = 0; q < P; q++) {
        if (!bits[q]) continue;
        reads++; readList.push(q);
        tids.forEach(function (t) { if (t[0] === q) fetched[q + '.' + t[1]] = 1; });
        var here = tids.filter(function (t) { return t[0] === q; }).length;
        snap({ e: -1, page: q, phase: 2, fetched: k.clone(fetched), note: 'Read page <b>' + q + '</b> once and take all ' + here + ' matching row' + (here > 1 ? 's' : '') + ' from it (page read ' + reads + ').' });
      }
      snap({ e: -1, page: -1, phase: 2, fetched: k.clone(fetched), note: 'Done: <b>' + reads + '</b> page reads, all forward. The price: the rows come out in page order, not key order, so a bitmap scan cannot feed an ORDER BY directly.' });
    }
    return F;
  }

  function draw(f) {
    idxEls.forEach(function (g, i) { g.state(i === f.e ? 'active' : (f.e >= 0 && i < f.e) || (f.phase === 2) ? 'done' : null); });
    var want = {};
    tids.forEach(function (t) { want[t[0] + '.' + t[1]] = 1; });
    pageEls.forEach(function (g, p) {
      g.state(p === f.page ? 'active' : f.list.indexOf(p) >= 0 ? 'frontier' : null);
      slotEls[p].forEach(function (c, s) {
        var key = p + '.' + s;
        c.state(f.fetched[key] ? (p === f.page && (f.slot == null || f.slot === s) ? 'compare' : 'done') : want[key] ? 'ghost' : 'dim');
      });
      bitEls[p].textContent = mode === 'bitmap' ? String(f.bits[p]) : '';
      bitEls[p].style.fill = f.bits[p] ? 'var(--accent)' : 'var(--text-soft)';
    });
    if (f.e >= 0 && mode === 'index') {
      var t = tids[f.e], px = 10 + t[0] * (PW + 4) + PW / 2;
      ptrLine.setAttribute('d', 'M' + idxEls[f.e].cx + ',50 L' + px + ',' + (104 + t[1] * 20));
    } else ptrLine.setAttribute('d', '');
    var v = { 'page reads': f.reads, 'order': f.list.join(' ') || '–' };
    if (mode === 'index') v['backward jumps'] = f.jumps; else v.bitmap = f.bits.join('');
    vars.set(v);
  }

  var seg = k.seg([['index', 'Index scan'], ['bitmap', 'Bitmap scan']], mode, function (v) { mode = v; layout(); player.set(build()); }, { name: 'Scan type',
    help: '<b>Index scan</b> fetches heap pages in the order the index lists the rows, so it jumps back and forth and may read a page twice. <b>Bitmap scan</b> first marks the pages in a bitmap, then reads each marked page once, front to back. Compare the "page reads" chip.' });
  var sM = k.slider({ label: 'matching rows', name: 'Matching rows', min: 4, max: 12, value: M, width: 140, on: function (v) { M = v; deal(); layout(); player.set(build()); },
    help: 'How many rows match, dealt to random slots on the 8 pages. Raise it and the index scan gets more page reads and backward jumps, while the bitmap scan never passes 8 reads, because it reads each page at most once.' });
  body.appendChild(k.tools(seg, sM));
  body.appendChild(k.stage(svg, vars.el));
  body.appendChild(k.legend([['active', 'now'], ['frontier', 'page already read'], ['done', 'row fetched'], ['compare', 'row being fetched']]));
  var player = k.player({ frames: [], draw: draw, interval: 1000 });
  deal(); layout(); player.set(build());
});

/* ------------------------------------------------------------------
   3. Which access path is cheapest? Cost curves against selectivity.
      Simplified from PostgreSQL's costsize.c (cost_seqscan, cost_index,
      index_pages_fetched = Mackert-Lohman, cost_bitmap_heap_scan).
   ------------------------------------------------------------------ */
DSA.viz('p46-access', function (body, k) {
  var W = p46narrow() ? 340 : 440, H = 250, X0 = 46, X1 = W - 12, Y0 = 14, Y1 = 196;
  var rows = 1e6, rpc = 4.0, corr = 0, sIdx = 45;
  var SEQ = 1.0, CPU_T = 0.01, CPU_I = 0.005, CPU_O = 0.0025, ECS = 524288;   // 4 GB of 8 kB pages
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'cost of three access paths against selectivity' });
  var vars = k.vars({ flash: false });
  var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function selOf(i) { return Math.pow(10, -5 + i / 20); }     // slider 0..100 -> 1e-5 .. 1
  function ml(tuples, T, Ti) {                               // index_pages_fetched
    var total = T + Ti, b = Math.max(1, Math.ceil(ECS * T / total)), pf;
    if (T <= b) { pf = 2 * T * tuples / (2 * T + tuples); pf = pf >= T ? T : Math.ceil(pf); }
    else {
      var lim = 2 * T * b / (2 * T - b);
      pf = tuples <= lim ? 2 * T * tuples / (2 * T + tuples) : b + (tuples - lim) * (T - b) / T;
      pf = Math.ceil(pf);
    }
    return pf;
  }
  function costs(s) {
    var N = rows, T = Math.ceil(N / 70), Ti = Math.ceil(N / 300), tup = Math.max(1, s * N);
    var seq = T * SEQ + N * (CPU_T + CPU_O);
    var idxPart = Math.ceil(s * Ti) * rpc + tup * (CPU_I + CPU_O) + Math.log2(N) * CPU_O;
    var pfMax = ml(tup, T, Ti), pfMin = Math.ceil(s * T);
    var maxIO = pfMax * rpc, minIO = pfMin > 0 ? rpc + Math.max(0, pfMin - 1) * SEQ : 0;
    var index = idxPart + maxIO + corr * corr * (minIO - maxIO) + tup * CPU_T;
    var pfB = Math.min(T, ml(tup, T, Ti));
    var cpp = pfB >= 2 ? rpc - (rpc - SEQ) * Math.sqrt(pfB / T) : rpc;
    var bitmap = idxPart + pfB * cpp + tup * (CPU_T + CPU_O) + 0.1 * CPU_O * tup;
    return { seq: seq, index: index, bitmap: bitmap, T: T };
  }
  var CURVES = [['seq', 'Seq Scan', 'var(--v-bad)'], ['bitmap', 'Bitmap', 'var(--v-done)'], ['index', 'Index Scan', 'var(--accent)']];

  function render() {
    svg.textContent = '';
    var lo = 1e9, hi = 0, pts = { seq: [], index: [], bitmap: [] };
    for (var i = 0; i <= 100; i += 2) {
      var c = costs(selOf(i));
      ['seq', 'index', 'bitmap'].forEach(function (n) { pts[n].push([i, c[n]]); lo = Math.min(lo, c[n]); hi = Math.max(hi, c[n]); });
    }
    var l0 = Math.floor(Math.log10(Math.max(1, lo))), l1 = Math.ceil(Math.log10(hi));
    if (l1 === l0) l1++;
    function X(i) { return X0 + (X1 - X0) * i / 100; }
    function Y(v) { return Y1 - (Y1 - Y0) * (Math.log10(Math.max(v, 1)) - l0) / (l1 - l0); }
    for (var d = l0; d <= l1; d++) {
      svg.appendChild(k.s('line', { class: 'p46-grid', x1: X0, x2: X1, y1: Y(Math.pow(10, d)), y2: Y(Math.pow(10, d)) }));
      if ((l1 - l0) <= 5 || (d - l0) % 2 === 0) svg.appendChild(k.s('text', { class: 'p46-lab end', x: X0 - 4, y: Y(Math.pow(10, d)) + 4, text: p46fmt(Math.pow(10, d)) }));
    }
    ['0.001%', '0.01%', '0.1%', '1%', '10%', '100%'].forEach(function (t, j) {
      var x = X(j * 20);
      svg.appendChild(k.s('line', { class: 'p46-grid', x1: x, x2: x, y1: Y0, y2: Y1 }));
      if (!p46narrow() || j % 2 === 1 || j === 5) svg.appendChild(k.s('text', { class: 'p46-lab mid', x: Math.min(x, X1 - 18), y: Y1 + 16, text: t }));
    });
    svg.appendChild(k.s('line', { class: 'p46-axis', x1: X0, x2: X1, y1: Y1, y2: Y1 }));
    svg.appendChild(k.s('line', { class: 'p46-axis', x1: X0, x2: X0, y1: Y0, y2: Y1 }));
    svg.appendChild(k.s('text', { class: 'p46-lab mid', x: (X0 + X1) / 2, y: Y1 + 34, text: 'share of rows that match (log scale)' }));
    CURVES.forEach(function (cv) {
      var d = pts[cv[0]].map(function (p, j) { return (j ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ');
      svg.appendChild(k.s('path', { class: 'p46-curve', d: d, style: 'stroke:' + cv[2] }));
    });
    var cur = costs(selOf(sIdx));
    svg.appendChild(k.s('line', { class: 'p46-mark', x1: X(sIdx), x2: X(sIdx), y1: Y0, y2: Y1 }));
    var best = ['seq', 'index', 'bitmap'].reduce(function (a, b) { return cur[a] <= cur[b] ? a : b; });
    var names = { seq: 'Seq Scan', index: 'Index Scan', bitmap: 'Bitmap Heap Scan' };
    // legend inside the plot, top-left
    CURVES.forEach(function (cv, j) {
      var y = Y0 + 12 + j * 16;
      svg.appendChild(k.s('line', { x1: X0 + 8, x2: X0 + 24, y1: y - 4, y2: y - 4, style: 'stroke:' + cv[2] + ';stroke-width:3' }));
      svg.appendChild(k.s('text', { class: 'p46-lab ink', x: X0 + 28, y: y, text: cv[1] }));
    });
    var s = selOf(sIdx), matched = Math.max(1, s * rows);
    // crossovers: where does each index path stop beating the seq scan?
    function cross(n) { for (var i = 0; i <= 100; i++) { var c = costs(selOf(i)); if (c[n] > c.seq) return i; } return null; }
    var ci = cross('index'), cb = cross('bitmap');
    function pctOf(i) { var v = selOf(i) * 100; return v >= 1 ? v.toFixed(0) + '%' : v >= 0.1 ? v.toFixed(1) + '%' : v.toFixed(2) + '%'; }
    vars.set({ matching: p46commas(matched) + ' rows', 'seq': p46fmt(cur.seq), 'index': p46fmt(cur.index), 'bitmap': p46fmt(cur.bitmap) });
    out.firstChild.innerHTML = 'At ' + pctOf(sIdx) + ' of ' + p46fmt(rows) + ' rows the planner would pick <b>' + names[best] + '</b>. ' +
      (ci != null ? names.index + ' stops beating the seq scan near ' + pctOf(ci) : names.index + ' never loses to the seq scan here') + '; ' +
      (cb != null ? 'the bitmap scan near ' + pctOf(cb) + '.' : 'the bitmap scan never does.');
  }
  var sS = k.slider({ label: 'matching rows', name: 'Matching rows', min: 0, max: 100, value: sIdx, width: 160, fmt: function (i) { var v = selOf(i) * 100; return v >= 1 ? v.toFixed(0) + '%' : v >= 0.01 ? v.toFixed(2) + '%' : v.toFixed(3) + '%'; }, on: function (v) { sIdx = v; render(); },
    help: 'The share of the 1M rows that the WHERE condition keeps (log scale). Slide right and the index scan curve climbs past the flat seq scan line, because each extra match can cost another random page read, while a seq scan reads every page once whatever matches.' });
  var sC = k.slider({ label: 'correlation', name: 'Correlation', min: 0, max: 10, value: 0, width: 140, fmt: function (v) { return (v / 10).toFixed(1); }, on: function (v) { corr = v / 10; render(); },
    help: 'How closely the physical row order follows the index order: 0 means scattered, 1.0 means stored in key order. Raise it and the index scan curve drops, because the matching rows now sit on neighbouring pages and are read almost in sequence.' });
  var segR = k.seg([[4, 'random_page_cost 4'], [1.1, '1.1 (SSD)']], rpc, function (v) { rpc = v; render(); }, { name: 'random_page_cost',
    help: 'The planner\'s price for one random page read; a sequential read costs 1.0. At 1.1, a common setting for SSDs, the index scan stays cheapest up to a much larger share of rows, because its random reads are no longer priced at four sequential ones.' });
  body.appendChild(k.tools(sS, sC));
  body.appendChild(k.tools(segR));
  body.appendChild(k.stage(svg, vars.el));
  body.appendChild(out);
  render();
});

/* ------------------------------------------------------------------
   4. Three join algorithms on two small tables
   ------------------------------------------------------------------ */
DSA.viz('p46-join', function (body, k) {
  var narrow = p46narrow(), W = narrow ? 340 : 440, CW = 40, CH = 26, GAP = 4, Y0 = 34, NB = 4;
  var R = [3, 7, 1, 7, 9, 4], S = [7, 2, 9, 3, 7, 5], mode = 'hash';
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 290', role: 'img', 'aria-label': 'two tables being joined' });
  var vars = k.vars();
  var outEl = k.h('div', { class: 'p46-out' });
  var rEls = [], sEls = [], bEls = [], bLab = [], line = null, H = 290;
  var XR = 10, XS = W - 10 - CW, MX0 = XR + CW + 34, MX1 = XS - 14;

  function cellY(i) { return Y0 + i * (CH + GAP); }
  function layout(rv, sv) {
    svg.textContent = ''; rEls = []; sEls = []; bEls = []; bLab = [];
    var rows = Math.max(rv.length, sv.length);
    H = Math.max(cellY(rows) + 10, mode === 'hash' ? Y0 + NB * 52 + 10 : 0);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.appendChild(k.s('text', { class: 'p46-ttl', x: XR, y: 16, text: mode === 'hash' ? 'R: probe' : 'R: outer' }));
    svg.appendChild(k.s('text', { class: 'p46-ttl', x: XS + CW, y: 16, 'text-anchor': 'end', text: mode === 'hash' ? 'S: build' : 'S: inner' }));
    line = k.s('path', { class: 'p46-ln', d: '' });
    svg.appendChild(line);
    rv.forEach(function (v, i) { var g = p46cell(k, XR, cellY(i), CW, CH, v); svg.appendChild(g); rEls.push(g); });
    sv.forEach(function (v, i) { var g = p46cell(k, XS, cellY(i), CW, CH, v); svg.appendChild(g); sEls.push(g); });
    if (mode === 'hash') {
      for (var b = 0; b < NB; b++) {
        var y = Y0 + b * 52;
        svg.appendChild(k.s('rect', { x: MX0 - 4, y: y - 4, width: MX1 - MX0 + 8, height: 38, rx: 7, style: 'fill:none;stroke:var(--border);stroke-dasharray:4 3' }));
        var lb = k.s('text', { class: 'p46-lab', x: MX0 + 2, y: y + 15, 'dominant-baseline': 'central', text: 'b' + b });
        svg.appendChild(lb); bLab.push(lb);
        bEls.push([]);
      }
      svg.appendChild(k.s('text', { class: 'p46-lab mid', x: (MX0 + MX1) / 2, y: 16, text: 'hash table: key mod ' + NB }));
    }
  }
  function chainEls(chains) {                        // (re)draw bucket chains from the frame's state
    bEls.forEach(function (arr) { arr.forEach(function (g) { g.remove(); }); arr.length = 0; });
    var maxLen = Math.max.apply(null, chains.map(function (c) { return c.length; }).concat([1]));
    var avail = MX1 - (MX0 + 26), w = Math.min(34, (avail - (maxLen - 1) * 3) / maxLen);
    chains.forEach(function (c, b) {
      c.forEach(function (e, j) {
        var g = p46cell(k, MX0 + 26 + j * (w + 3), Y0 + b * 52 + 2, w, 26, S[e]);
        g.idx = e; svg.appendChild(g); bEls[b].push(g);
      });
    });
  }

  function build() {
    var F = [], cmp = 0, outRows = [];
    function snap(o) {
      F.push({ r: o.r, s: o.s, rc: o.rc || {}, sc: o.sc || {}, bucket: o.bucket, chains: o.chains, hit: o.hit, rv: o.rv || R, sv: o.sv || S, cmp: cmp, out: outRows.slice(), note: o.note });
    }
    if (mode === 'nl') {
      snap({ note: 'Nested loop: for each row of R, read <b>all</b> of S and compare keys. ' + R.length + ' × ' + S.length + ' = ' + (R.length * S.length) + ' comparisons, whatever the data.' });
      R.forEach(function (rv, i) {
        S.forEach(function (sv, j) {
          cmp++;
          var hit = rv === sv; if (hit) outRows.push(rv);
          var rc = {}, sc = {}; rc[i] = 'active'; sc[j] = hit ? 'done' : 'compare';
          snap({ r: i, s: j, rc: rc, sc: sc, hit: hit, note: 'R[' + i + '] = ' + rv + ' against S[' + j + '] = ' + sv + (hit ? ': equal, so output the pair.' : ': no match.') });
        });
      });
      snap({ note: 'Done: ' + cmp + ' comparisons for ' + outRows.length + ' result rows. With an index on S\'s key, each R row would instead do one index lookup.' });
    } else if (mode === 'hash') {
      var chains = []; for (var b = 0; b < NB; b++) chains.push([]);
      snap({ chains: k.clone(chains), note: 'Hash join, build phase: read the smaller input S once and put each row in bucket <code>key mod ' + NB + '</code>.' });
      S.forEach(function (sv, j) {
        var bb = ((sv % NB) + NB) % NB; chains[bb].push(j);
        var sc = {}; sc[j] = 'active';
        snap({ sc: sc, bucket: bb, chains: k.clone(chains), note: 'S[' + j + '] = ' + sv + ': ' + sv + ' mod ' + NB + ' = ' + bb + ', so it goes into bucket ' + bb + '.' });
      });
      snap({ chains: k.clone(chains), note: 'Probe phase: read R once. Each R row hashes its key and compares only with the rows in that one bucket.' });
      R.forEach(function (rv, i) {
        var bb = ((rv % NB) + NB) % NB, hits = 0;
        chains[bb].forEach(function (j) { cmp++; if (S[j] === rv) { hits++; outRows.push(rv); } });
        var rc = {}; rc[i] = 'active';
        snap({ r: i, rc: rc, bucket: bb, chains: k.clone(chains), hit: hits > 0, note: 'R[' + i + '] = ' + rv + ' hashes to bucket ' + bb + ', which holds ' + chains[bb].length + ' row' + (chains[bb].length === 1 ? '' : 's') + '. ' + (hits ? hits + ' match' + (hits > 1 ? 'es' : '') + ', output.' : 'No equal key there.') });
      });
      snap({ chains: k.clone(chains), note: 'Done: each table read once and ' + cmp + ' key comparisons in total. Cost grows like |R| + |S|, as long as the hash table fits in memory.' });
    } else {
      var rs = R.slice().sort(function (a, b) { return a - b; }), ss = S.slice().sort(function (a, b) { return a - b; });
      snap({ note: 'Merge join needs both inputs sorted on the key. Here: two Sort nodes (or two index scans that return rows in key order).' });
      snap({ rv: rs, sv: ss, note: 'Sorted. Now two cursors walk down together. Each step moves the cursor with the smaller key.' });
      var i = 0, j = 0;
      while (i < rs.length && j < ss.length) {
        cmp++;
        var a = rs[i], bv = ss[j], rc2 = {}, sc2 = {};
        rc2[i] = 'active'; sc2[j] = 'active';
        if (a < bv) { snap({ rv: rs, sv: ss, r: i, s: j, rc: rc2, sc: sc2, note: a + ' &lt; ' + bv + ': R is behind. Advance R.' }); i++; }
        else if (a > bv) { snap({ rv: rs, sv: ss, r: i, s: j, rc: rc2, sc: sc2, note: a + ' &gt; ' + bv + ': S is behind. Advance S.' }); j++; }
        else {
          var mark = j;
          while (i < rs.length && rs[i] === a) {
            for (j = mark; j < ss.length && ss[j] === a; j++) {
              outRows.push(a);
              var rc3 = {}, sc3 = {}; rc3[i] = 'done'; sc3[j] = 'done';
              snap({ rv: rs, sv: ss, r: i, s: j, rc: rc3, sc: sc3, hit: true, note: 'Keys equal (' + a + '): output the pair. ' + (j > mark ? 'S has several ' + a + 's, so each one pairs with this R row.' : 'Remember where this group of ' + a + 's starts in S (the mark).') });
            }
            i++;
            if (i < rs.length && rs[i] === a) { cmp++; snap({ rv: rs, sv: ss, r: i, s: mark, rc: (function () { var o = {}; o[i] = 'active'; return o; })(), sc: (function () { var o = {}; o[mark] = 'compare'; return o; })(), note: 'The next R row is also ' + a + '. Go back to the mark in S and pair it with the same group again.' }); }
          }
        }
      }
      snap({ rv: rs, sv: ss, note: 'One cursor ran off the end, so no more matches are possible. ' + cmp + ' key comparisons after sorting: the merge itself is linear.' });
    }
    return F;
  }

  var lastShape = '';
  function draw(f) {
    var shape = mode + '|' + f.rv.join(',') + '|' + f.sv.join(',');
    if (shape !== lastShape) { layout(f.rv, f.sv); lastShape = shape; }
    rEls.forEach(function (g, i) { g.state(f.rc[i] || null); });
    sEls.forEach(function (g, j) { g.state(f.sc[j] || (mode === 'hash' && f.chains && f.chains.some(function (c) { return c.indexOf(j) >= 0; }) ? 'dim' : null)); });
    if (mode === 'hash') {
      chainEls(f.chains || []);
      bLab.forEach(function (t, b) { t.style.fill = b === f.bucket ? 'var(--accent)' : ''; });
      bEls.forEach(function (arr, b) { arr.forEach(function (g) { g.state(b === f.bucket ? (f.r != null ? (S[g.idx] === R[f.r] ? 'done' : 'compare') : 'frontier') : null); }); });
      if (f.r != null && f.bucket != null) line.setAttribute('d', 'M' + (XR + CW) + ',' + (cellY(f.r) + CH / 2) + ' L' + (MX0 - 4) + ',' + (Y0 + f.bucket * 52 + 15));
      else if (f.bucket != null) { var j0 = Object.keys(f.sc)[0]; line.setAttribute('d', j0 != null ? 'M' + XS + ',' + (cellY(+j0) + CH / 2) + ' L' + (MX1 + 4) + ',' + (Y0 + f.bucket * 52 + 15) : ''); }
      else line.setAttribute('d', '');
    } else if (f.r != null && f.s != null) {
      line.setAttribute('d', 'M' + (XR + CW) + ',' + (cellY(f.r) + CH / 2) + ' L' + XS + ',' + (cellY(f.s) + CH / 2));
    } else line.setAttribute('d', '');
    line.setAttribute('class', 'p46-ln' + (f.r != null ? (f.hit ? ' ok' : ' on') : ''));
    vars.set({ comparisons: f.cmp, 'result rows': f.out.length });
    outEl.innerHTML = 'output keys: <b>' + (f.out.join(' ') || '–') + '</b>';
  }

  var seg = k.seg([['nl', 'Nested loop'], ['hash', 'Hash join'], ['merge', 'Merge join']], mode, function (v) { mode = v; lastShape = ''; player.set(build()); }, { name: 'Join method',
    help: '<b>Nested loop</b> compares every R row with every S row. <b>Hash join</b> puts S into 4 buckets, then compares each R row with one bucket only. <b>Merge join</b> sorts both sides and walks them together. All three give the same result rows; the "comparisons" chip shows the work each one does.' });
  function field(label, val, set, name, help) {
    var f = k.input({ label: label, name: name, help: help, value: val.join(' '), width: 150, on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 1, maxLen: 8 }); f.bad(!a); if (a) { set(a); lastShape = ''; player.set(build()); }
    } });
    return f;
  }
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(
    field('R keys (1-8, 0-99)', R, function (a) { R = a; }, 'R keys',
      'The join keys of table R, the side that is looped over or probes. Give a key two copies in R and two in S: you get 2 × 2 = 4 result rows, and merge join has to step back to its mark to produce them.'),
    field('S keys (1-8, 0-99)', S, function (a) { S = a; }, 'S keys',
      'The join keys of table S, the side hash join builds its buckets from. Type keys with the same remainder mod 4 (such as 1 5 9 13) and they pile into one bucket, so every probe of that bucket compares more rows.')));
  body.appendChild(k.stage(svg, vars.el, outEl));
  body.appendChild(k.legend([['active', 'current row'], ['compare', 'compared, no match'], ['done', 'match'], ['frontier', 'bucket being filled']]));
  var player = k.player({ frames: [], draw: draw, interval: 900 });
  player.set(build());
});

/* ------------------------------------------------------------------
   5. Join cost for real table sizes (units: one page read in order = 1)
   ------------------------------------------------------------------ */
DSA.viz('p46-joincost', function (body, k) {
  var W = p46narrow() ? 340 : 440, X0 = 10, X1 = W - 70, ROW = 50, Y0 = 8;
  var ro = 5, ri = 4, mem = 4, hasIdx = true, sorted = false;      // outer = 10^5, inner = 10^4, work_mem 4 MB
  var RPC = 4, CPU = 0.01, OP = 0.0025, ROWB = 100, PAGE = 8192;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + (Y0 + 4 * ROW + 26), role: 'img', 'aria-label': 'cost of four join strategies' });
  var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var vars = k.vars({ flash: false });

  function pages(n) { return Math.max(1, Math.ceil(n * ROWB / PAGE)); }
  function sortCost(n, memB) {                       // comparisons, plus temp-file passes when it does not fit
    var c = n * Math.log2(Math.max(2, n)) * 2 * OP, bytes = n * ROWB;
    if (bytes <= memB) return { cost: c, passes: 0 };
    var runs = Math.ceil(bytes / memB), fan = Math.max(6, Math.min(500, Math.floor(memB / (8192 * 34)))), passes = 0;
    for (var r = runs; r > 1; r = Math.ceil(r / fan)) passes++;
    return { cost: c + 2 * pages(n) * passes, passes: passes };
  }
  function model() {
    var R = Math.pow(10, ro), S = Math.pow(10, ri), memB = mem * 1048576, hashB = memB * 2;
    var match = Math.min(R, S) ;                           // a foreign-key join: about one match per outer row
    var nl = pages(R) + pages(S) + R * S * (CPU + OP);
    var inl = hasIdx ? pages(R) + R * (RPC + Math.log2(Math.max(2, S)) * OP + CPU) : Infinity;
    var inner = Math.min(R, S), outer = Math.max(R, S), batches = 1;
    while (inner * ROWB > hashB * batches) batches *= 2;
    var hash = pages(R) + pages(S) + (R + S) * (CPU + OP) + (batches > 1 ? 2 * (pages(R) + pages(S)) * (1 - 1 / batches) : 0);
    var sR = sorted ? { cost: 0, passes: 0 } : sortCost(R, memB), sS = sorted ? { cost: 0, passes: 0 } : sortCost(S, memB);
    var merge = pages(R) + pages(S) + sR.cost + sS.cost + (R + S) * (CPU + OP);
    return { R: R, S: S, match: match, nl: nl, inl: inl, hash: hash, merge: merge, batches: batches, passes: Math.max(sR.passes, sS.passes) };
  }
  var ALG = [['nl', 'Nested loop'], ['inl', 'Nested loop + index'], ['hash', 'Hash join'], ['merge', 'Merge join']];
  function render() {
    var m = model(); svg.textContent = '';
    var vals = ALG.map(function (a) { return m[a[0]]; }).filter(isFinite);
    var hi = Math.ceil(Math.log10(Math.max.apply(null, vals))) , lo = Math.max(0, Math.floor(Math.log10(Math.min.apply(null, vals))) - 1);
    function X(v) { return X0 + (X1 - X0) * (Math.log10(Math.max(v, 1)) - lo) / Math.max(1, hi - lo); }
    var best = ALG.reduce(function (a, b) { return m[a[0]] <= m[b[0]] ? a : b; })[0];
    ALG.forEach(function (a, i) {
      var y = Y0 + i * ROW, v = m[a[0]], win = a[0] === best;
      svg.appendChild(k.s('text', { class: 'p46-lab ink', x: X0, y: y + 12, text: a[1] + (win ? '  ← cheapest' : '') }));
      if (!isFinite(v)) { svg.appendChild(k.s('text', { class: 'p46-lab', x: X0, y: y + 34, text: 'no index on the inner key' })); return; }
      svg.appendChild(k.s('rect', { class: 'p46-bar', x: X0, y: y + 20, width: Math.max(3, X(v) - X0), height: 18, rx: 4, style: 'fill:' + (win ? 'var(--v-done)' : 'var(--v-idle)') + ';stroke:' + (win ? 'var(--v-done)' : 'var(--v-idle-line)') }));
      svg.appendChild(k.s('text', { class: 'p46-lab ink', x: X(v) + 6, y: y + 33, text: p46fmt(v) }));
    });
    svg.appendChild(k.s('text', { class: 'p46-lab', x: X0, y: Y0 + 4 * ROW + 16, text: 'cost, log scale (1 = one page read in order)' }));
    vars.set({ outer: p46commas(m.R) + ' rows', inner: p46commas(m.S) + ' rows', work_mem: mem + ' MB', 'hash batches': m.batches, 'sort passes': sorted ? 'none (sorted)' : m.passes || 'in memory' });
    var why = {
      nl: 'Both tables are tiny, so comparing every pair is cheapest.',
      inl: 'Few outer rows: one index lookup each beats reading the whole inner table.',
      hash: 'Each table is read once, and the smaller one ' + (m.batches > 1 ? 'is split into ' + m.batches + ' batches that spill to disk, which costs extra reads and writes.' : 'fits in memory as a hash table.'),
      merge: sorted ? 'Both inputs already arrive in key order, so the merge is a single linear pass.' : 'The sorts are cheap enough at this size.'
    };
    out.firstChild.innerHTML = '<b>' + ALG.filter(function (a) { return a[0] === best; })[0][1] + '</b> wins. ' + why[best];
  }
  function exp(v) { var n = Math.pow(10, v); return p46fmt(n); }
  var sO = k.slider({ label: 'outer rows', name: 'Outer rows', min: 1, max: 8, step: 0.5, value: ro, width: 140, fmt: exp, on: function (v) { ro = v; render(); },
    help: 'Rows on the driving side of the join (log scale). Drop it to about 10 and <b>Nested loop + index</b> wins, because 10 index lookups cost less than reading the inner table even once.' });
  var sI = k.slider({ label: 'inner rows', name: 'Inner rows', min: 1, max: 8, step: 0.5, value: ri, width: 140, fmt: exp, on: function (v) { ri = v; render(); },
    help: 'Rows on the other side. Hash join builds its table from the smaller side. Once that side no longer fits in hash memory (2 × the 4 MB <code>work_mem</code>), the "hash batches" chip doubles and the hash bar grows, because each batch is written to disk and read back.' });
  var segX = k.seg([[true, 'index on inner key'], [false, 'no index']], hasIdx, function (v) { hasIdx = v; render(); }, { name: 'Index on the inner key',
    help: 'Whether the inner table has an index on the join column. With <b>no index</b> the "Nested loop + index" bar disappears, so a small outer side can no longer do a few cheap lookups and another strategy wins.' });
  var segS = k.seg([[false, 'unsorted inputs'], [true, 'already sorted']], sorted, function (v) { sorted = v; render(); }, { name: 'Input order',
    help: 'Whether both inputs already arrive sorted on the join key, for example from index scans. <b>Already sorted</b> removes the merge join\'s two sorts, so its bar shrinks to one pass over each table and it often wins on big tables.' });
  body.appendChild(k.tools(sO, sI));
  body.appendChild(k.tools(segX, segS));
  body.appendChild(k.stage(svg, vars.el));
  body.appendChild(out);
  render();
});

/* ------------------------------------------------------------------
   6. External merge sort with M rows of memory and fan-in F; top-N heap
   ------------------------------------------------------------------ */
DSA.viz('p46-extsort', function (body, k) {
  var W = p46narrow() ? 340 : 440, LH = 50;
  var data = [42, 7, 93, 15, 64, 28, 81, 3, 56, 37, 70, 11, 88, 24, 49, 60], M = 4, FAN = 2, mode = 'sort', KTOP = 3;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 100', role: 'img', 'aria-label': 'runs and merge passes' });
  var vars = k.vars();

  /* level = list of runs (arrays of values); draw each level as one row of cells with gaps between runs */
  function cellsOf(level, n) {
    var gaps = Math.max(0, level.length - 1), cw = Math.min(26, (W - 20 - gaps * 6) / n), total = n * cw + gaps * 6, x = (W - total) / 2, out = [];
    level.forEach(function (run, r) { run.forEach(function (v, j) { out.push({ x: x, w: cw - 2, v: v, run: r, pos: j }); x += cw; }); x += 6; });
    return out;
  }
  function buildSort() {
    var F = [], n = data.length, levels = [[data.slice()]], runs = [], written = 0;
    function snap(o) { F.push({ levels: k.clone(levels), hot: o.hot || {}, mem: o.mem, heap: o.heap, written: written, note: o.note }); }
    snap({ note: 'The input has ' + n + ' rows; memory holds only <b>' + M + '</b>. Pass 0 cuts it into runs: fill memory, sort it, write it out.' });
    levels.push([]);
    for (var i = 0; i < n; i += M) {
      var chunk = data.slice(i, i + M), hot = {};
      for (var q = i; q < Math.min(n, i + M); q++) hot['0.' + q] = 'active';
      snap({ hot: hot, mem: chunk.join(' '), note: 'Load rows ' + i + ' to ' + (Math.min(n, i + M) - 1) + ' into memory: ' + chunk.join(', ') + '.' });
      var sorted = chunk.slice().sort(function (a, b) { return a - b; });
      runs.push(sorted); levels[1] = runs.slice(); written += sorted.length;
      var h2 = {}; h2['1.r' + (runs.length - 1)] = 'done';
      snap({ hot: h2, mem: sorted.join(' '), note: 'Sort them in memory and write run ' + (runs.length - 1) + ': ' + sorted.join(', ') + '.' });
    }
    if (runs.length === 1) { snap({ note: 'Everything fit in memory: one quicksort, no temp files. EXPLAIN would say <code>Sort Method: quicksort</code>.' }); return F; }
    var pass = 0, cur = runs;
    while (cur.length > 1) {
      pass++;
      var next = [], lv = levels.length;
      levels.push([]);
      snap({ note: 'Merge pass ' + pass + ': ' + cur.length + ' runs, merged ' + FAN + ' at a time, give ' + Math.ceil(cur.length / FAN) + ' run' + (Math.ceil(cur.length / FAN) > 1 ? 's' : '') + '.' });
      for (var g = 0; g < cur.length; g += FAN) {
        var group = cur.slice(g, g + FAN), ptr = group.map(function () { return 0; }), merged = [];
        next.push(merged);
        while (true) {
          var best = -1;
          for (var r = 0; r < group.length; r++) if (ptr[r] < group[r].length && (best < 0 || group[r][ptr[r]] < group[best][ptr[best]])) best = r;
          if (best < 0) break;
          var fronts = group.map(function (run, r2) { return ptr[r2] < run.length ? run[ptr[r2]] : '·'; });
          var hot3 = {};
          group.forEach(function (run, r2) { if (ptr[r2] < run.length) hot3[(lv - 1) + '.r' + (g + r2) + '.' + ptr[r2]] = r2 === best ? 'active' : 'compare'; });
          merged.push(group[best][ptr[best]]); ptr[best]++; written++;
          levels[lv] = next.map(function (x) { return x.slice(); });
          hot3[lv + '.r' + (next.length - 1) + '.' + (merged.length - 1)] = 'done';
          snap({ hot: hot3, heap: fronts.join(' '), note: 'Fronts of the runs: ' + fronts.join(', ') + '. The heap gives the smallest, <b>' + merged[merged.length - 1] + '</b>, which goes to the output run.' });
        }
      }
      cur = next;
    }
    snap({ note: 'Sorted after ' + pass + ' merge pass' + (pass > 1 ? 'es' : '') + '. Runs: ⌈' + n + ' / ' + M + '⌉ = ' + runs.length + '; passes: ⌈log<sub>' + FAN + '</sub> ' + runs.length + '⌉ = ' + pass + '. Each pass reads and writes every row once.' });
    return F;
  }
  function buildTop() {
    var F = [], heap = [], n = data.length, levels = [[data.slice()]];
    function snap(o) { F.push({ levels: [levels[0], [heap.slice().sort(function (a, b) { return b - a; })]], hot: o.hot || {}, heap: heap.slice().sort(function (a, b) { return b - a; }).join(' '), note: o.note, written: 0 }); }
    snap({ note: '<code>ORDER BY x LIMIT ' + KTOP + '</code>: keep only the ' + KTOP + ' smallest rows seen so far in a <b>max-heap</b>, whose top is the largest of them.' });
    data.forEach(function (v, i) {
      var hot = {}; hot['0.' + i] = 'active';
      if (heap.length < KTOP) { heap.push(v); snap({ hot: hot, note: v + ': the heap has room, keep it.' }); }
      else {
        var mx = Math.max.apply(null, heap);
        if (v < mx) { heap.splice(heap.indexOf(mx), 1); heap.push(v); snap({ hot: hot, note: v + ' &lt; ' + mx + ' (the largest kept): evict ' + mx + ', keep ' + v + '.' }); }
        else { hot['0.' + i] = 'bad'; snap({ hot: hot, note: v + ' ≥ ' + mx + ': it cannot be in the first ' + KTOP + '. Drop it.' }); }
      }
    });
    snap({ note: 'Done in one pass with ' + KTOP + ' rows of memory and no temp files: O(n log k). EXPLAIN calls this <code>Sort Method: top-N heapsort</code>.' });
    return F;
  }
  var cellEls = {};
  function draw(f) {
    var nLv = f.levels.length, H = nLv * LH + 6;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = ''; cellEls = {};
    var names = mode === 'topn' ? ['input', 'heap (largest first)'] : ['input'].concat(f.levels.slice(1).map(function (_, i) { return i === 0 ? 'runs after pass 0 (memory ' + M + ')' : 'after merge pass ' + i; }));
    f.levels.forEach(function (level, li) {
      var y = li * LH + 4;
      svg.appendChild(k.s('text', { class: 'p46-lab', x: 10, y: y + 11, text: names[li] }));
      var n = li === 0 ? data.length : data.length;
      cellsOf(level, mode === 'topn' && li === 1 ? KTOP : n).forEach(function (c) {
        var g = p46cell(k, c.x, y + 18, c.w, 24, c.v);
        var key = li === 0 ? '0.' + c.pos : li + '.r' + c.run + '.' + c.pos;
        var st2 = f.hot[key] || f.hot[li + '.r' + c.run] || (li === nLv - 1 && li > 0 && !Object.keys(f.hot).length ? 'done' : null);
        g.state(st2); svg.appendChild(g);
      });
    });
    var v = {};
    if (mode === 'topn') v.heap = f.heap || '–';
    else { v.memory = f.mem || '–'; if (f.heap) v['run fronts'] = f.heap; v['rows written to temp'] = f.written; }
    vars.set(v);
  }
  function rebuild() { player.set(mode === 'topn' ? buildTop() : buildSort()); }
  var seg = k.seg([['sort', 'Full sort'], ['topn', 'LIMIT ' + KTOP]], mode, function (v) { mode = v; rebuild(); }, { name: 'Query',
    help: '<b>Full sort</b> sorts all 16 rows with an external merge sort. <b>LIMIT 3</b> needs only the 3 smallest, so it keeps a heap of 3 rows and drops the rest in one pass, with no temp files.' });
  var sM = k.slider({ label: 'memory (rows)', name: 'Memory', min: 2, max: 8, value: M, width: 140, on: function (v) { M = v; rebuild(); },
    help: 'How many rows fit in memory. Pass 0 writes one sorted run per memory load, so going from 4 to 2 doubles the runs (16 / 2 = 8) and adds a merge pass. At 8 there are only 2 runs. Full sort only.' });
  var sF = k.slider({ label: 'fan-in', name: 'Fan-in', min: 2, max: 4, value: FAN, width: 130, on: function (v) { FAN = v; rebuild(); },
    help: 'How many runs one merge step combines. Going from 2 to 4 merges the 4 runs in one pass instead of two, because each pass divides the number of runs by the fan-in. Full sort only.' });
  body.appendChild(k.tools(seg));
  body.appendChild(k.tools(sM, sF));
  body.appendChild(k.stage(svg, vars.el));
  body.appendChild(k.legend([['active', 'loaded / taken'], ['compare', 'run fronts in the heap'], ['done', 'written'], ['bad', 'dropped']]));
  var player = k.player({ frames: [], draw: draw, interval: 800 });
  rebuild();
});

/* ------------------------------------------------------------------
   7. Statistics and the row estimate (eqsel / scalarltsel, simplified)
   ------------------------------------------------------------------ */
DSA.viz('p46-estimate', function (body, k) {
  var W = p46narrow() ? 340 : 440, H = 240, X0 = 40, X1 = W - 10, Y0 = 14, Y1 = 150;
  var NV = 20, N = 10000, skew = 1.2, op = 'eq', val = 3, useMcv = true, NB = 4, MAXMCV = 4;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'value frequencies, MCV list and histogram' });
  var vars = k.vars({ flash: false });
  var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

  function counts() {
    var w = [], sum = 0;
    for (var v = 1; v <= NV; v++) { var x = 1 / Math.pow(v, skew); w.push(x); sum += x; }
    var c = w.map(function (x) { return Math.max(1, Math.round(N * x / sum)); });
    return c;
  }
  function analyze(c) {
    var total = c.reduce(function (a, b) { return a + b; }, 0), avg = 1 / NV;
    var order = c.map(function (x, i) { return i; }).sort(function (a, b) { return c[b] - c[a]; });
    var mcv = useMcv ? order.filter(function (i) { return c[i] / total > 1.25 * avg; }).slice(0, MAXMCV) : [];
    var mcvSet = {}; mcv.forEach(function (i) { mcvSet[i] = 1; });
    var rest = [];                                   // the non-MCV population, value by value
    c.forEach(function (x, i) { if (!mcvSet[i]) for (var t = 0; t < x; t++) rest.push(i + 1); });
    var bounds = [];
    for (var b = 0; b <= NB; b++) bounds.push(rest[Math.min(rest.length - 1, Math.round(b * (rest.length - 1) / NB))]);
    return { total: total, mcv: mcv, mcvSet: mcvSet, mcvFreq: mcv.map(function (i) { return c[i] / total; }), bounds: bounds, nd: NV };
  }
  function estimate(st) {
    var sumM = st.mcvFreq.reduce(function (a, b) { return a + b; }, 0);
    if (op === 'eq') {
      var j = st.mcv.indexOf(val - 1);
      if (j >= 0) return { sel: st.mcvFreq[j], how: val + ' is in the MCV list, so the estimate is its stored frequency, ' + (st.mcvFreq[j] * 100).toFixed(1) + '%.' };
      var s = (1 - sumM) / (st.nd - st.mcv.length);
      return { sel: s, how: val + ' is not in the MCV list, so the planner assumes the other ' + (st.nd - st.mcv.length) + ' distinct values share the remaining ' + ((1 - sumM) * 100).toFixed(0) + '% equally: ' + (s * 100).toFixed(1) + '% each.' };
    }
    var mpart = 0;
    st.mcv.forEach(function (i, j) { if (i + 1 < val) mpart += st.mcvFreq[j]; });
    var B = st.bounds, frac;
    if (val <= B[0]) frac = 0; else if (val > B[NB]) frac = 1;
    else {
      var b = 0; while (b < NB - 1 && val > B[b + 1]) b++;
      var lo = B[b], hi = B[b + 1];
      frac = (b + (hi > lo ? (val - lo) / (hi - lo) : 1)) / NB;
    }
    return { sel: mpart + (1 - sumM) * frac, how: (st.mcv.length ? 'MCVs below ' + val + ' add ' + (mpart * 100).toFixed(1) + '% exactly; t' : 'T') + 'he histogram says about ' + (frac * 100).toFixed(0) + '% of the other ' + ((1 - sumM) * 100).toFixed(0) + '% lies below ' + val + ' (straight-line guess inside a bucket).' };
  }
  function render() {
    var c = counts(), st = analyze(c), e = estimate(st);
    var actual = 0; c.forEach(function (x, i) { if (op === 'eq' ? i + 1 === val : i + 1 < val) actual += x; });
    var est = Math.max(1, Math.round(e.sel * st.total));
    svg.textContent = '';
    var mx = Math.max.apply(null, c), bw = (X1 - X0) / NV;
    function Y(v) { return Y1 - (Y1 - Y0) * v / mx; }
    [0, 0.5, 1].forEach(function (t) {
      var v = mx * t;
      svg.appendChild(k.s('line', { class: 'p46-grid', x1: X0, x2: X1, y1: Y(v), y2: Y(v) }));
      svg.appendChild(k.s('text', { class: 'p46-lab end', x: X0 - 4, y: Y(v) + 4, text: p46fmt(v) }));
    });
    c.forEach(function (x, i) {
      var v = i + 1, inPred = op === 'eq' ? v === val : v < val;
      if (inPred) svg.appendChild(k.s('rect', { class: 'p46-shade', x: X0 + i * bw, y: Y0, width: bw, height: Y1 - Y0 }));
      var cls = st.mcvSet[i] ? 'var(--v-frontier)' : 'var(--v-idle)', ln = st.mcvSet[i] ? 'var(--v-frontier)' : 'var(--v-idle-line)';
      svg.appendChild(k.s('rect', { class: 'p46-bar', x: X0 + i * bw + 1.5, y: Y(x), width: bw - 3, height: Y1 - Y(x), style: 'fill:' + cls + ';stroke:' + ln }));
      if (v === 1 || v % 5 === 0) svg.appendChild(k.s('text', { class: 'p46-lab mid', x: X0 + i * bw + bw / 2, y: Y1 + 14, text: v }));
    });
    svg.appendChild(k.s('line', { class: 'p46-axis', x1: X0, x2: X1, y1: Y1, y2: Y1 }));
    // histogram buckets over the non-MCV values
    svg.appendChild(k.s('text', { class: 'p46-lab', x: 4, y: Y1 + 40, text: 'hist' }));
    for (var b = 0; b < NB; b++) {
      var xa = X0 + (st.bounds[b] - 1) * bw + bw / 2, xb = X0 + (st.bounds[b + 1] - 1) * bw + bw / 2, y = Y1 + 30 + (b % 2) * 8;
      svg.appendChild(k.s('path', { class: 'p46-ln', d: 'M' + xa + ',' + (y - 4) + ' V' + y + ' H' + xb + ' V' + (y - 4), style: 'stroke:var(--accent)' }));
    }
    var used = [];
    st.bounds.forEach(function (bv, j) {
      if (j > 0 && bv === st.bounds[j - 1]) return;          // a repeated bound: one label is enough
      var x = X0 + (bv - 1) * bw + bw / 2, row = 0;
      while (used.some(function (u) { return u.row === row && Math.abs(u.x - x) < 22; })) row++;
      used.push({ x: x, row: row });
      svg.appendChild(k.s('text', { class: 'p46-lab mid', x: x, y: Y1 + 58 + row * 15, text: bv, style: 'fill:var(--accent)' }));
    });
    var err = Math.max(est, actual) / Math.max(1, Math.min(est, actual));
    vars.set({ 'MCV list': st.mcv.length ? st.mcv.map(function (i) { return i + 1; }).join(', ') : 'none', 'histogram bounds': st.bounds.join(', '), estimate: p46commas(est) + ' rows', actual: p46commas(actual) + ' rows', off: err < 1.05 ? 'about right' : err.toFixed(1) + '×' });
    out.firstChild.innerHTML = '<code>WHERE x ' + (op === 'eq' ? '=' : '&lt;') + ' ' + val + '</code>: ' + e.how + ' Estimate ' + p46commas(est) + ', truth ' + p46commas(actual) + '.';
  }
  var segO = k.seg([['eq', 'x = value'], ['lt', 'x < value']], op, function (v) { op = v; render(); }, { name: 'Condition',
    help: '<b>x = value</b> uses the MCV list, or an even share of the remaining rows. <b>x &lt; value</b> also uses the histogram: whole buckets below the value plus a straight-line part of the bucket it falls in. The shaded bars are the rows the condition really matches.' });
  var segM = k.seg([[true, 'with MCV list'], [false, 'histogram only']], useMcv, function (v) { useMcv = v; render(); }, { name: 'Statistics',
    help: 'Whether ANALYZE keeps a most-common-values list. With <b>histogram only</b>, try x = 1: the estimate is several times too low, because the planner now assumes all 20 values are equally common, while value 1 holds far more rows than the rest.' });
  var sV = k.slider({ label: 'value', name: 'Value', min: 1, max: NV, value: val, width: 140, on: function (v) { val = v; render(); },
    help: 'The constant in the condition, from 1 (most common) to 20 (rarest). Under x &lt; value, drag it through one histogram bucket: the estimate grows in a straight line, while the truth jumps by each bar\'s height.' });
  body.appendChild(k.tools(segO, segM));
  body.appendChild(k.tools(sV));
  body.appendChild(k.stage(svg, vars.el));
  body.appendChild(k.legend([['frontier', 'value in the MCV list'], [null, 'other values (histogram)']]));
  body.appendChild(out);
  render();
});

/* ------------------------------------------------------------------
   8. Join order: dynamic programming over subsets of 4 tables
   ------------------------------------------------------------------ */
DSA.viz('p46-dp', function (body, k) {
  var card = [100000, 2000, 50, 1000], shape = 'chain', NAMES = 'ABCD';
  var wrap = k.h('div', { class: 'p46-dp' });
  var vars = k.vars();
  var SUBS = [];
  for (var m = 1; m < 16; m++) SUBS.push(m);
  SUBS.sort(function (a, b) { return popc(a) - popc(b) || a - b; });
  function popc(x) { var c = 0; while (x) { c += x & 1; x >>= 1; } return c; }
  function nm(set) { var s = ''; for (var i = 0; i < 4; i++) if (set >> i & 1) s += NAMES[i]; return s; }
  var grid = k.grid({ rows: 15, cols: 3, rowHead: SUBS.map(nm), colHead: ['rows', 'best cost', 'best plan'], corner: 'tables' });
  wrap.appendChild(grid.el);

  function edges() {
    return shape === 'chain' ? [[0, 1], [1, 2], [2, 3]] : [[0, 1], [0, 2], [0, 3]];
  }
  function selOf(i, j) {                             // a foreign key from the larger table to the smaller one
    var e = edges().some(function (p) { return (p[0] === i && p[1] === j) || (p[0] === j && p[1] === i); });
    return e ? 1 / Math.min(card[i], card[j]) : 1;
  }
  function rows(set) {
    var r = 1;
    for (var i = 0; i < 4; i++) if (set >> i & 1) { r *= card[i]; for (var j = i + 1; j < 4; j++) if (set >> j & 1) r *= selOf(i, j); }
    return r;
  }
  function connected(a, b) {
    for (var i = 0; i < 4; i++) if (a >> i & 1) for (var j = 0; j < 4; j++) if ((b >> j & 1) && selOf(i, j) < 1) return true;
    return false;
  }
  function build() {
    var F = [], best = {}, plan = {}, tried = 0;
    function snap(o) {
      var v = SUBS.map(function (s) { return best[s] != null ? [p46fmt(rows(s)), p46fmt(best[s]), plan[s]] : [null, null, null]; });
      F.push({ v: v, hot: o.hot || {}, tried: tried, note: o.note });
    }
    snap({ note: 'Level 1: the cheapest way to get one table is to scan it. Its cost here is the rows it produces.' });
    for (var i = 0; i < 4; i++) { best[1 << i] = card[i]; plan[1 << i] = NAMES[i]; }
    var hot0 = {}; for (var q = 0; q < 4; q++) hot0[SUBS.indexOf(1 << q)] = 'done';
    snap({ hot: hot0, note: 'Scans filled in: ' + card.map(function (c, i) { return NAMES[i] + ' = ' + p46fmt(c); }).join(', ') + ' rows.' });
    SUBS.forEach(function (set) {
      if (popc(set) < 2) return;
      var out = rows(set), bestC = Infinity, bestP = null, row = SUBS.indexOf(set);
      for (var a = (set - 1) & set; a > 0; a = (a - 1) & set) {
        var b = set ^ a;
        if (a < b) continue;
        tried++;
        var c = best[a] + best[b] + out, cross = !connected(a, b);
        var hot = {}; hot[row] = 'active'; hot[SUBS.indexOf(a)] = 'compare'; hot[SUBS.indexOf(b)] = 'compare';
        var better = c < bestC;
        if (better) { bestC = c; bestP = '(' + plan[a] + ' ' + plan[b] + ')'; }
        snap({ hot: hot, note: '{' + nm(set) + '} as ' + nm(a) + ' ⋈ ' + nm(b) + (cross ? ' (no join condition between them: a cross product)' : '') + ': ' + p46fmt(best[a]) + ' + ' + p46fmt(best[b]) + ' + ' + p46fmt(out) + ' output rows = <b>' + p46fmt(c) + '</b>' + (better ? ', the best so far.' : ', not better.') });
      }
      best[set] = bestC; plan[set] = bestP;
      var hd = {}; hd[row] = 'done';
      snap({ hot: hd, note: 'Keep only the winner for {' + nm(set) + '}: ' + bestP + ' at ' + p46fmt(bestC) + '. Bigger sets will reuse it without looking inside again.' });
    });
    var hf = {}; hf[14] = 'path';
    snap({ hot: hf, note: 'Best order for all four: <b>' + plan[15] + '</b>, cost ' + p46fmt(best[15]) + '. The DP tried ' + tried + ' splits; listing every join tree of 4 tables separately would mean 120.' });
    return F;
  }
  function draw(f) {
    grid.set({ v: function (r, c) { return f.v[r][c]; }, cls: function (r) { return f.hot[r] || (f.v[r][0] != null ? null : 'empty'); } });
    vars.set({ 'splits tried': f.tried });
  }
  var inp = k.input({ label: 'rows in A B C D (1-1000000)', name: 'Table sizes', value: card.join(' '), width: 220, on: function (v) {
    var a = k.ints(v, { min: 1, max: 1000000, minLen: 4, maxLen: 4 }); inp.bad(!a); if (a) { card = a; player.set(build()); }
  }, help: 'Rows in A, B, C and D. A plan\'s cost adds up the rows of every intermediate result, so sizes decide the order. Make B 1000000 and the winner in the last row changes from (((D C) B) A) to ((D C) (B A)): B is joined to A alone, and only at the end.' });
  var seg = k.seg([['chain', 'chain A-B-C-D'], ['star', 'star around A']], shape, function (v) { shape = v; player.set(build()); }, { name: 'Join graph',
    help: 'Which tables have a join condition. <b>Chain</b>: A-B, B-C, C-D. <b>Star</b>: every table joins only A, so a split such as C ⋈ D becomes a cross product. The DP still prices it, and picks it when the tables are small enough.' });
  body.appendChild(k.tools(inp, seg));
  body.appendChild(k.stage(wrap, vars.el));
  body.appendChild(k.legend([['active', 'subset being planned'], ['compare', 'the two halves tried'], ['done', 'best plan stored'], ['path', 'final answer']]));
  var player = k.player({ frames: [], draw: draw, interval: 900 });
  player.set(build());
});

/* ------------------------------------------------------------------
   9. MVCC: two sessions, row versions, snapshots, VACUUM
   ------------------------------------------------------------------ */
DSA.viz('p46-mvcc', function (body, k) {
  var W = p46narrow() ? 340 : 440, MAXV = 7;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': 'row versions in a heap page' });
  var vars = k.vars();
  var msg = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  var S;
  function reset() {
    S = { next: 101, clog: { 100: 'C' }, versions: [{ val: 100, xmin: 100, xmax: 0 }], iso: S ? S.iso : 'rc', tx: { T1: null, T2: null } };
    say('Row <code>accounts(id=1)</code> holds balance 100, inserted and committed by transaction 100. Press <b>BEGIN</b> on T1 and T2.');
  }
  function say(h) { msg.firstChild.innerHTML = h; }
  function running() { return Object.keys(S.clog).filter(function (x) { return S.clog[x] === 'R'; }).map(Number); }
  function snapshot() { var r = running(); return { xmin: r.length ? Math.min.apply(null, r) : S.next, xmax: S.next, xip: r }; }
  function committedFor(x, sn) { if (x >= sn.xmax || sn.xip.indexOf(x) >= 0) return false; return S.clog[x] === 'C'; }
  function visible(v, sn, me) {
    if (!(v.xmin === me || committedFor(v.xmin, sn))) return false;
    if (!v.xmax) return true;
    return !(v.xmax === me || committedFor(v.xmax, sn));
  }
  function stmtSnap(t) {                              // Read Committed: new snapshot per statement; Repeatable Read: first one sticks
    var tx = S.tx[t];
    if (S.iso === 'rc' || !tx.snap) tx.snap = snapshot();
    return tx.snap;
  }
  function seen(t) {
    var tx = S.tx[t]; if (!tx) return null;
    var sn = (S.iso === 'rr' && tx.snap) ? tx.snap : snapshot(), me = tx.xid || -1;   // Read Committed: what the next statement would see
    var v = S.versions.filter(function (x) { return visible(x, sn, me); });
    return v.length ? v[0].val : null;
  }
  function horizon() {
    var h = S.next;
    ['T1', 'T2'].forEach(function (t) { var tx = S.tx[t]; if (!tx) return; if (tx.xid) h = Math.min(h, tx.xid); if (tx.snap && S.iso === 'rr') h = Math.min(h, tx.snap.xmin); });   // a Read Committed snapshot ends with its statement
    return h;
  }
  function act(t, what) {
    var tx = S.tx[t], other = t === 'T1' ? 'T2' : 'T1';
    if (what === 'begin') {
      if (tx) return say(t + ' is already in a transaction.');
      S.tx[t] = { xid: 0, snap: null };
      return say(t + ' runs BEGIN. PostgreSQL gives it a transaction id (xid) only when it first writes; a reader never needs one.');
    }
    if (!tx) return say(t + ' has no open transaction. Press BEGIN first.');
    if (tx.failed && what !== 'commit') return say(t + '\'s transaction failed, so PostgreSQL ignores every command until it ends. Press COMMIT on ' + t + '.');
    if (what === 'read') {
      var sn = stmtSnap(t), v = seen(t);
      return say(t + ' runs SELECT with snapshot {xmin ' + sn.xmin + ', xmax ' + sn.xmax + ', running [' + sn.xip.join(', ') + ']}: transactions in that list or at ' + sn.xmax + ' and above count as not committed. It sees balance <b>' + v + '</b>.');
    }
    if (what === 'update') {
      var sn2 = stmtSnap(t), me = tx.xid || -1;
      var mine = S.versions.filter(function (x) { return visible(x, sn2, me); })[0];
      var latest = S.versions.filter(function (x) { return !x.xmax; })[0];
      var locker = S.versions.filter(function (x) { return x.xmax && S.clog[x.xmax] === 'R' && x.xmax !== tx.xid; })[0];
      if (locker) return say(t + '\'s UPDATE has to <b>wait</b>: transaction ' + locker.xmax + ' (' + other + ') has already updated this row and not finished. PostgreSQL blocks until it commits or aborts. COMMIT ' + other + ', then try again.');
      if (mine !== latest && mine) {
        if (S.iso === 'rr') { tx.failed = true; return say('ERROR: <b>could not serialize access due to concurrent update</b>. Under Repeatable Read, ' + t + '\'s snapshot shows a version someone else already replaced. The transaction is now failed: press COMMIT to end it, and the app must retry it from BEGIN.'); }
      }
      if (S.versions.length >= MAXV) return say('This demo page is full. Run VACUUM to free the dead versions first.');
      if (!tx.xid) { tx.xid = S.next++; S.clog[tx.xid] = 'R'; if (tx.snap) tx.snap.xip = tx.snap.xip; }
      var base = latest;
      base.xmax = tx.xid;
      var nv = { val: base.val + 10, xmin: tx.xid, xmax: 0 };
      S.versions.push(nv);
      return say(t + ' (xid ' + tx.xid + ') runs <code>UPDATE … SET balance = balance + 10</code>. Nothing is overwritten: the old version gets xmax = ' + tx.xid + ' and a new version ' + nv.val + ' is added with xmin = ' + tx.xid + '. ' + (S.iso === 'rc' && mine !== latest ? 'Read Committed re-reads the newest committed version first, so it adds to ' + base.val + '.' : ''));
    }
    if (what === 'commit') {
      S.tx[t] = null;
      if (tx.failed) return say(t + ' ends. COMMIT on a failed transaction acts as ROLLBACK; ' + t + ' had written nothing, so the table does not change.');
      if (tx.xid) S.clog[tx.xid] = 'C';
      return say(t + ' commits. ' + (tx.xid ? 'Its versions do not move: the commit log now says xid ' + tx.xid + ' committed, and that changes who sees what.' : 'It never wrote, so it had no xid and nothing in the table changes.'));
    }
  }
  function vacuum() {
    var h = horizon(), before = S.versions.length;
    S.versions = S.versions.filter(function (v) { return !(v.xmax && S.clog[v.xmax] === 'C' && v.xmax < h); });
    var gone = before - S.versions.length;
    say('VACUUM with horizon ' + h + ' (the oldest transaction or snapshot still running): ' + (gone ? 'removed <b>' + gone + '</b> version' + (gone > 1 ? 's' : '') + ' that no running or future transaction can see.' : 'nothing to remove. A version deleted by a transaction at or after the horizon may still be visible to someone, so it stays.'));
  }
  function render() {
    var vs = S.versions, RH = 24, Y = 38, cols = p46narrow() ? [10, 40, 104, 150, 202, 270] : [14, 70, 136, 202, 280, 356];
    var H = Y + Math.max(3, vs.length) * RH + 8;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.textContent = '';
    ['#', 'balance', 'xmin', 'xmax', 'T1 sees', 'T2 sees'].forEach(function (h, i) { svg.appendChild(k.s('text', { class: 'p46-lab', x: cols[i], y: 22, text: h })); });
    var sn = {}, me = {};
    ['T1', 'T2'].forEach(function (t) { var tx = S.tx[t]; sn[t] = tx ? ((S.iso === 'rr' && tx.snap) ? tx.snap : snapshot()) : null; me[t] = tx ? (tx.xid || -1) : -1; });
    var h = horizon();
    vs.forEach(function (v, i) {
      var y = Y + i * RH, dead = v.xmax && S.clog[v.xmax] === 'C' && v.xmax < h;
      var st2 = dead ? 'dim' : !v.xmax ? 'done' : null;
      var bg = p46cell(k, 6, y, W - 12, RH - 4, '');
      bg.state(st2); svg.appendChild(bg);
      function t(x, s, cls) { svg.appendChild(k.s('text', { class: 'p46-lab ' + (cls || 'ink'), x: x, y: y + RH / 2 - 1, 'dominant-baseline': 'central', text: s })); }
      t(cols[0], String(i + 1)); t(cols[1], String(v.val));
      t(cols[2], v.xmin + (S.clog[v.xmin] === 'R' ? '*' : ''));
      t(cols[3], v.xmax ? v.xmax + (S.clog[v.xmax] === 'R' ? '*' : '') : '0');
      ['T1', 'T2'].forEach(function (tt, j) { if (sn[tt] && visible(v, sn[tt], me[tt])) t(cols[4 + j] + 14, '✓'); });
    });
    var v2 = {};
    ['T1', 'T2'].forEach(function (t) {
      var tx = S.tx[t];
      v2[t] = tx ? (tx.failed ? 'failed, press COMMIT' : (tx.xid ? 'xid ' + tx.xid : 'no xid yet') + ', sees ' + seen(t)) : 'idle';
    });
    v2.isolation = S.iso === 'rc' ? 'Read Committed' : 'Repeatable Read';
    v2['VACUUM horizon'] = h;
    vars.set(v2);
  }
  function btn(t, what, label) { return k.button(label, function () { act(t, what); render(); }); }
  function session(t) { return k.tools(k.h('span', { class: 'viz-label', text: t }), btn(t, 'begin', 'BEGIN'), btn(t, 'read', 'SELECT'), btn(t, 'update', '+10'), btn(t, 'commit', 'COMMIT')); }
  var row1 = session('T1'), row2 = session('T2');
  k.explain('T1 buttons', 'One database session. <b>BEGIN</b> opens a transaction, <b>SELECT</b> reads the balance through its snapshot, <b>+10</b> runs an UPDATE, <b>COMMIT</b> ends it. Watch the table: +10 adds a new row version instead of overwriting, and the ✓ columns show which version each session can see.', row1);
  k.explain('T2 buttons', 'A second session with the same four steps, so you can interleave them. SELECT on T2 while T1 has an uncommitted +10: T2 still sees 100, because T1\'s xid is still running in T2\'s snapshot. Press +10 on both and the second one waits for the first.', row2);
  var bVac = k.button('VACUUM', function () { vacuum(); render(); }, 'primary',
    'Removes versions that no one can see any more: replaced by a committed update older than the horizon (the oldest snapshot still in use). Under Repeatable Read, run it while T2 is open and the old version stays; run it after T2 commits and the old version goes.');
  var isoSeg = k.seg([['rc', 'Read Committed'], ['rr', 'Repeatable Read']], 'rc', function (v) { S.iso = v; reset(); S.iso = v; render(); }, { name: 'Isolation level',
    help: 'When a session takes its snapshot. <b>Read Committed</b> takes a new one for every statement, so T2\'s second SELECT sees T1\'s commit. <b>Repeatable Read</b> keeps the first one until COMMIT, so T2 keeps seeing 100 and holds VACUUM back. Switching starts the demo over.' });
  body.appendChild(row1);
  body.appendChild(row2);
  body.appendChild(k.tools(bVac, k.button('Reset', function () { reset(); render(); }), isoSeg));
  body.appendChild(msg);
  body.appendChild(k.stage(svg, vars.el));
  body.appendChild(k.legend([['done', 'newest version'], ['dim', 'dead to everyone: VACUUM can remove it']]));
  body.appendChild(k.h('p', { class: 'p46-muted', text: '* = that transaction is still running. ✓ = visible to that session: to its snapshot under Repeatable Read, to its next statement under Read Committed.' }));
  reset(); render();
});

/* ------------------------------------------------------------------
   10. OFFSET vs keyset pagination: rows the database touches per page
   ------------------------------------------------------------------ */
DSA.viz('p46-paging', function (body, k) {
  var W = p46narrow() ? 340 : 440, H = 200, X0 = 48, X1 = W - 12, Y0 = 14, Y1 = 160, size = 20, page = 500, MAXP = 5000;
  var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'rows read per page for OFFSET and keyset pagination' });
  var vars = k.vars({ flash: false });
  var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  function render() {
    svg.textContent = '';
    var hi = MAXP * size + size;
    function X(p) { return X0 + (X1 - X0) * (p - 1) / (MAXP - 1); }
    function Y(v) { return Y1 - (Y1 - Y0) * Math.log10(Math.max(1, v)) / Math.log10(hi); }
    [1, 100, 10000].forEach(function (v) {
      svg.appendChild(k.s('line', { class: 'p46-grid', x1: X0, x2: X1, y1: Y(v), y2: Y(v) }));
      svg.appendChild(k.s('text', { class: 'p46-lab end', x: X0 - 4, y: Y(v) + 4, text: p46fmt(v) }));
    });
    var dO = '', dK = '';
    for (var p = 1; p <= MAXP; p += 50) { dO += (p === 1 ? 'M' : 'L') + X(p).toFixed(1) + ',' + Y(p * size).toFixed(1); dK += (p === 1 ? 'M' : 'L') + X(p).toFixed(1) + ',' + Y(size).toFixed(1); }
    svg.appendChild(k.s('path', { class: 'p46-curve', d: dO, style: 'stroke:var(--v-bad)' }));
    svg.appendChild(k.s('path', { class: 'p46-curve', d: dK, style: 'stroke:var(--v-done)' }));
    svg.appendChild(k.s('line', { class: 'p46-mark', x1: X(page), x2: X(page), y1: Y0, y2: Y1 }));
    svg.appendChild(k.s('line', { class: 'p46-axis', x1: X0, x2: X1, y1: Y1, y2: Y1 }));
    [1, 2500, 5000].forEach(function (p) { svg.appendChild(k.s('text', { class: 'p46-lab mid', x: Math.min(X1 - 16, Math.max(X0 + 4, X(p))), y: Y1 + 16, text: p46fmt(p) })); });
    svg.appendChild(k.s('text', { class: 'p46-lab mid', x: (X0 + X1) / 2, y: Y1 + 34, text: 'page number; rows read on a log scale' }));
    svg.appendChild(k.s('text', { class: 'p46-lab', x: X0 + 8, y: Y(MAXP * size * 0.6) - 8, text: 'OFFSET', style: 'fill:var(--v-bad)' }));
    svg.appendChild(k.s('text', { class: 'p46-lab', x: X1 - 60, y: Y(size) - 8, text: 'keyset', style: 'fill:var(--v-done)' }));
    var off = (page - 1) * size;
    vars.set({ 'OFFSET reads': p46commas(off + size) + ' rows', 'keyset reads': size + ' rows' });
    out.firstChild.innerHTML = 'Page ' + page + ' with <code>LIMIT ' + size + ' OFFSET ' + p46commas(off) + '</code>: the executor produces ' + p46commas(off + size) + ' rows and throws the first ' + p46commas(off) + ' away. With <code>WHERE (created_at, id) &lt; (:lastCreatedAt, :lastId) … LIMIT ' + size + '</code> it descends the index once and reads ' + size + '.';
  }
  var sP = k.slider({ label: 'page', name: 'Page', min: 1, max: MAXP, value: page, width: 160, on: function (v) { page = v; render(); },
    help: 'Which page of 20 rows the reader opens. Drag it up and the OFFSET line climbs (page 5,000 reads 100,000 rows), because the database must produce and throw away every row before the page. Keyset stays at 20, because it jumps straight to the last key seen.' });
  body.appendChild(k.tools(sP));
  body.appendChild(k.stage(svg, vars.el));
  body.appendChild(out);
  render();
});
