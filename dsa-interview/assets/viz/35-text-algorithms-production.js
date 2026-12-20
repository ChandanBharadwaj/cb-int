/* Widgets for pages/35-text-algorithms-production.html
   p35-myers    Myers diff on the edit graph: rounds d = 0, 1, 2 ..., furthest point per diagonal, then the path (played)
   p35-diffcmp  Myers against patience diff on lines of code the reader can edit
   p35-rsync    rsync's rolling checksum: a window slides over the new file and finds old blocks (played)
   p35-cdc      fixed-size chunks against content-defined chunks after an insert (trade-off)
   p35-ac       Aho-Corasick with failure links, output links and a full-table mode; cost counters (played)
   p35-redos    a backtracking matcher against a Thompson NFA on the same pattern: a step counter you can blow up
   p35-simhash  SimHash fingerprints of two texts: votes per bit, and the bits that differ                        */
(function () {
  'use strict';

  function css() {
    if (document.getElementById('p35-style')) return;
    var st = document.createElement('style');
    st.id = 'p35-style';
    st.textContent = [
      '.p35-txt{font:600 12px var(--sans);fill:var(--text-soft)}',
      '.p35-txt.ink{fill:var(--text)}',
      '.p35-mono{font:600 13px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}',
      '.p35-gridl{stroke:var(--border);stroke-width:1}',
      '.p35-diag{stroke:var(--text-soft);stroke-width:1.4;stroke-dasharray:3 3;opacity:.7}',
      '.p35-seg{fill:none;stroke-linecap:round;stroke-width:3.2;stroke:var(--v-frontier)}',
      '.p35-seg.act{stroke:var(--v-active);stroke-width:4}',
      '.p35-seg.path{stroke:var(--v-path);stroke-width:5}',
      '.p35-pt{fill:var(--v-frontier);stroke:var(--v-stage);stroke-width:1.5}',
      '.p35-pt.act{fill:var(--v-active)}',
      '.p35-pt.path{fill:var(--v-path)}',
      '.p35-ops{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0 0;font:600 .82rem var(--mono)}',
      '.p35-op{padding:3px 8px;border-radius:8px;border:1px solid var(--border-strong);background:var(--bg-card);color:var(--text)}',
      '.p35-op.del{background:color-mix(in srgb,var(--v-bad) 18%,var(--bg-card));border-color:var(--v-bad)}',
      '.p35-op.ins{background:color-mix(in srgb,var(--v-done) 20%,var(--bg-card));border-color:var(--v-done)}',
      '.p35-op.cp{background:color-mix(in srgb,var(--v-frontier) 22%,var(--bg-card));border-color:var(--v-frontier)}',
      '.p35-op.lit{background:color-mix(in srgb,var(--v-compare) 22%,var(--bg-card));border-color:var(--v-compare)}',
      '.p35-op.m{background:color-mix(in srgb,var(--v-path) 18%,var(--bg-card));border-color:var(--v-path)}',
      '.p35-ta{width:100%;min-height:9.5em;font:500 .8rem/1.45 var(--mono);color:var(--text);background:var(--bg-card);border:1px solid var(--border-strong);border-radius:10px;padding:8px 10px;resize:vertical;text-transform:none;letter-spacing:0;box-sizing:border-box}',
      '.p35-ta:focus{outline:2px solid var(--accent);border-color:var(--accent)}',
      '.p35-dp{border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--bg-card);min-width:0}',
      '.p35-dh{padding:6px 10px;font:700 .78rem var(--sans);color:var(--text-soft);border-bottom:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '.p35-dh b{color:var(--text)}',
      '.p35-dl{font:500 .78rem/1.5 var(--mono);white-space:pre;padding:0 10px 0 8px;border-left:3px solid transparent;overflow:hidden;text-overflow:ellipsis}',
      '.p35-dl.del{background:color-mix(in srgb,var(--v-bad) 15%,transparent);color:var(--text)}',
      '.p35-dl.ins{background:color-mix(in srgb,var(--v-done) 17%,transparent);color:var(--text)}',
      '.p35-dl.eq{color:var(--text-soft)}',
      '.p35-dl.anc{border-left-color:var(--v-path);color:var(--text)}',
      '.p35-chars{display:flex;flex-wrap:wrap;gap:3px;margin:8px 0 0}',
      '.p35-ch{position:relative;min-width:24px;height:30px;padding:0 3px;display:flex;align-items:center;justify-content:center;font:600 .9rem var(--mono);border-radius:6px;border:1px solid var(--v-idle-line);background:var(--v-idle);color:var(--v-idle-ink);transition:background .2s,border-color .2s}',
      '.p35-ch i{position:absolute;bottom:-15px;left:0;right:0;text-align:center;font:500 .62rem var(--mono);color:var(--text-soft);font-style:normal}',
      '.p35-chars.idx{margin-bottom:14px;row-gap:19px}',
      '.p35-ch.s-active{background:var(--v-active);border-color:var(--v-active);color:var(--v-active-ink)}',
      '.p35-ch.s-win{background:color-mix(in srgb,var(--v-active) 22%,var(--bg-card));border-color:var(--v-active)}',
      '.p35-ch.s-done{background:color-mix(in srgb,var(--v-done) 30%,var(--bg-card));border-color:var(--v-done)}',
      '.p35-ch.s-read{opacity:.5}',
      '.p35-ch.s-compare{background:color-mix(in srgb,var(--v-compare) 32%,var(--bg-card));border-color:var(--v-compare)}',
      '.p35-ch.s-path{background:var(--v-path);border-color:var(--v-path);color:var(--v-path-ink)}',
      '.p35-ch.s-hit{background:color-mix(in srgb,var(--v-path) 22%,var(--bg-card));border-color:var(--v-path)}',
      '.p35-blocks{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 0}',
      '.p35-blk{border:1px solid var(--border-strong);border-radius:8px;padding:4px 8px;background:var(--bg-card);font:500 .74rem var(--mono);color:var(--text-soft);text-align:center;transition:background .2s,border-color .2s}',
      '.p35-blk b{display:block;font-size:.9rem;color:var(--text);white-space:pre}',
      '.p35-blk.s-path{border-color:var(--v-path);background:color-mix(in srgb,var(--v-path) 18%,var(--bg-card))}',
      '.p35-blk.s-bad{border-color:var(--v-bad);background:color-mix(in srgb,var(--v-bad) 16%,var(--bg-card))}',
      '.p35-blk.s-done{border-color:var(--v-done)}',
      '.p35-lab{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.06em;color:var(--text-soft);margin:12px 0 0}',
      '.p35-edge{stroke:var(--svg-stroke);stroke-width:1.6;fill:none}',
      '.p35-fail{stroke:var(--v-frontier);stroke-width:1.6;fill:none;stroke-dasharray:5 4}',
      '.p35-outl{stroke:var(--v-path);stroke-width:2;fill:none;stroke-dasharray:2 3}',
      '.p35-fail.on,.p35-outl.on{stroke:var(--v-active);stroke-width:3}',
      '.p35-term{fill:none;stroke:var(--v-done);stroke-width:2.2}',
      '.p35-ah{fill:var(--v-frontier)}','.p35-ahp{fill:var(--v-path)}','.p35-aha{fill:var(--v-active)}',
      '.p35-axis{stroke:var(--svg-stroke);stroke-width:1.2;fill:none}',
      '.p35-grid2{stroke:var(--border);stroke-width:1;stroke-dasharray:3 4}',
      '.p35-cbt{stroke:var(--v-bad);stroke-width:2.6;fill:none}',
      '.p35-cnfa{stroke:var(--v-done);stroke-width:2.6;fill:none}',
      '.p35-bit{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:.6}',
      '.p35-bit.on{fill:var(--accent);stroke:var(--accent)}',
      '.p35-bit.bad{fill:var(--v-bad);stroke:var(--v-bad)}',
      '.p35-vote{fill:var(--accent);opacity:.8}',
      '.p35-vote.neg{fill:var(--text-soft);opacity:.55}',
      '.p35-chunk{stroke:var(--v-stage);stroke-width:1}',
      '.p35-chunk.old{fill:var(--v-idle)}',
      '.p35-chunk.same{fill:var(--v-done)}',
      '.p35-chunk.new{fill:var(--v-bad)}',
      '.p35-edit{stroke:var(--text);stroke-width:2;stroke-dasharray:3 3}',
      '.p35-meters{display:grid;grid-template-columns:1fr 1fr;gap:10px 18px;margin:12px 0 0}',
      '.p35-meter-l{display:flex;justify-content:space-between;gap:8px;font-size:.8rem;color:var(--text-soft);margin-bottom:4px}',
      '.p35-meter-l b{color:var(--text);font-family:var(--mono)}',
      '.p35-err{color:var(--red);font-size:.85rem;margin:6px 0 0;min-height:1.2em}',
      '@media (max-width:560px){.p35-meters{grid-template-columns:1fr}.p35-ch{min-width:21px;height:28px;font-size:.82rem}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- shared helpers ---------- */
  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function show(c) { return c === ' ' ? '␣' : c; }
  function q(c) { return '<b>' + esc(show(c)) + '</b>'; }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function meter(k, label, color) {
    var val = k.h('b'), bar = k.h('div', { class: 'viz-meter', style: { '--pct': '0%', '--mc': color } }, k.h('i'));
    return { el: k.h('div', k.h('div', { class: 'p35-meter-l' }, k.h('span', label), val), bar), set: function (p, t) { bar.style.setProperty('--pct', Math.round(p) + '%'); val.textContent = t; } };
  }
  /* A row of character boxes that wraps on narrow screens. set(text, clsFn(i) -> state) */
  function charRow(k, withIdx) {
    var el = k.h('div', { class: 'p35-chars' + (withIdx ? ' idx' : '') }), cells = [], txt = null;
    return {
      el: el,
      set: function (text, cls) {
        if (text !== txt) {
          el.textContent = ''; cells = []; txt = text;
          for (var i = 0; i < text.length; i++) {
            var c = k.h('span', { class: 'p35-ch' }, show(text[i]), withIdx ? k.h('i', { text: String(i) }) : null);
            cells.push(c); el.appendChild(c);
          }
        }
        cells.forEach(function (c, i) { var s = cls ? cls(i) : null; c.className = 'p35-ch' + (s ? ' s-' + s : ''); });
      }
    };
  }
  function textarea(k, value, label, on) {
    var ta = k.h('textarea', { class: 'p35-ta', spellcheck: 'false', 'aria-label': label });
    ta.value = value;
    ta.addEventListener('input', function () { on(ta.value); });
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
    var f = k.h('label', { class: 'viz-field', style: { flex: '1 1 220px' } }, label, ta);
    f.ta = ta;
    return f;
  }
  function arrowDefs(k, svg, ids) {
    var defs = k.s('defs');
    ids.forEach(function (p) {
      defs.appendChild(k.s('marker', { id: p[0], viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
        k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: p[1] })));
    });
    svg.appendChild(defs);
  }

  /* ==================================================================
     Algorithms (the same logic as the Java files in code/35-*)
     ================================================================== */

  /* Myers greedy diff. Returns { ops: [['=', x, y] | ['-', x] | ['+', y]], d, trace } */
  function myers(a, b, eq, onStep) {
    eq = eq || function (x, y) { return a[x] === b[y]; };
    var n = a.length, m = b.length, max = n + m, off = max + 1, v = new Array(2 * max + 3).fill(0), trace = [];
    for (var d = 0; d <= max; d++) {
      trace.push(v.slice());
      for (var k = -d; k <= d; k += 2) {
        var down = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]);
        var px = down ? v[off + k + 1] : v[off + k - 1], pk = down ? k + 1 : k - 1, py = px - pk;
        var x = down ? px : px + 1, y = x - k, x0 = x, y0 = y;
        while (x < n && y < m && eq(x, y)) { x++; y++; }
        v[off + k] = x;
        if (onStep) onStep({ d: d, k: k, down: down, from: d === 0 ? null : [px, py], mid: [x0, y0], to: [x, y], v: v, off: off });
        if (x >= n && y >= m) return { ops: myersBack(n, m, trace, d, off), d: d };
      }
    }
    return { ops: [], d: 0 };
  }
  function myersBack(n, m, trace, dEnd, off) {
    var out = [], x = n, y = m;
    for (var d = dEnd; d > 0; d--) {
      var v = trace[d], k = x - y;
      var down = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]);
      var pk = down ? k + 1 : k - 1, px = v[off + pk], py = px - pk;
      while (x > px && y > py) { x--; y--; out.push(['=', x, y]); }
      if (down) { y--; out.push(['+', y]); } else { x--; out.push(['-', x]); }
    }
    while (x > 0 && y > 0) { x--; y--; out.push(['=', x, y]); }
    return out.reverse();
  }

  /* Patience diff on lines: match the lines that occur exactly once on both sides, keep the longest
     run of them that is in the same order on both sides, recurse between them, Myers where none exist. */
  function patience(a, b) {
    var out = [];
    (function rec(a0, a1, b0, b1) {
      while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) { out.push(['=', a0, b0]); a0++; b0++; }
      var tail = [];
      while (a1 > a0 && b1 > b0 && a[a1 - 1] === b[b1 - 1]) { a1--; b1--; tail.unshift(['=', a1, b1]); }
      var ca = {}, cb = {}, i;
      for (i = a0; i < a1; i++) { var ea = ca['$' + a[i]] || (ca['$' + a[i]] = { c: 0, i: i }); ea.c++; }
      for (i = b0; i < b1; i++) { var eb = cb['$' + b[i]] || (cb['$' + b[i]] = { c: 0, i: i }); eb.c++; }
      var pairs = [];
      for (i = a0; i < a1; i++) { var A = ca['$' + a[i]], B = cb['$' + a[i]]; if (A.c === 1 && B && B.c === 1) pairs.push([i, B.i]); }
      /* longest increasing run of b positions: patience sorting with back links */
      var piles = [], prev = [];
      pairs.forEach(function (p, pi) {
        var lo = 0, hi = piles.length;
        while (lo < hi) { var mid = (lo + hi) >> 1; if (pairs[piles[mid]][1] < p[1]) lo = mid + 1; else hi = mid; }
        prev[pi] = lo > 0 ? piles[lo - 1] : -1; piles[lo] = pi;
      });
      var lis = [];
      for (var t = piles.length ? piles[piles.length - 1] : -1; t >= 0; t = prev[t]) lis.unshift(pairs[t]);
      if (!lis.length) {
        var sa = a.slice(a0, a1), sb = b.slice(b0, b1);
        myers(sa, sb).ops.forEach(function (o) { out.push(o[0] === '=' ? ['=', o[1] + a0, o[2] + b0] : o[0] === '-' ? ['-', o[1] + a0] : ['+', o[1] + b0]); });
      } else {
        var pa = a0, pb = b0;
        lis.forEach(function (p) { rec(pa, p[0], pb, p[1]); out.push(['=', p[0], p[1], 'anchor']); pa = p[0] + 1; pb = p[1] + 1; });
        rec(pa, a1, pb, b1);
      }
      tail.forEach(function (o) { out.push(o); });
    })(0, a.length, 0, b.length);
    return out;
  }
  function hunks(ops) { var h = 0, inside = false; ops.forEach(function (o) { if (o[0] !== '=') { if (!inside) h++; inside = true; } else inside = false; }); return h; }
  function edits(ops) { return ops.filter(function (o) { return o[0] !== '='; }).length; }

  /* rsync weak checksum over text[from, from + n): a = sum of codes, b = sum of (n - i) * code[i] */
  function weak(t, from, n) { var a = 0, b = 0; for (var i = 0; i < n; i++) { var x = t.charCodeAt(from + i); a += x; b += (n - i) * x; } return { a: a % 65536, b: b % 65536 }; }
  function strong(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }

  /* Gear rolling hash for content-defined chunking: each byte shifts the hash left by one, so a
     byte stops mattering to the top bits after 32 more bytes. A cut where the top bits are all zero. */
  function cdcCuts(data, avg, gear) {
    var bits = Math.round(Math.log2(avg)), minLen = Math.floor(avg / 4), maxLen = avg * 4, cuts = [], start = 0, h = 0;
    for (var i = 0; i < data.length; i++) {
      h = ((h << 1) + gear[data[i]]) >>> 0;
      var len = i + 1 - start;
      if ((len >= minLen && (h >>> (32 - bits)) === 0) || len >= maxLen) { cuts.push(i + 1); start = i + 1; h = 0; }
    }
    if (start < data.length) cuts.push(data.length);
    return cuts;
  }
  function fixedCuts(len, size) { var c = []; for (var i = size; i < len; i += size) c.push(i); c.push(len); return c; }
  function chunkKeys(data, cuts) { var out = [], s = 0; cuts.forEach(function (e) { var h = 0x811c9dc5; for (var i = s; i < e; i++) { h ^= data[i]; h = Math.imul(h, 0x01000193) >>> 0; } out.push({ s: s, e: e, key: h + ':' + (e - s) }); s = e; }); return out; }

  /* Aho-Corasick trie with failure links and output links */
  function acBuild(pats) {
    var nodes = [{ id: 0, ch: '', depth: 0, parent: -1, kids: {}, fail: 0, out: -1, word: -1, str: '' }];
    pats.forEach(function (p, pi) {
      var u = 0;
      for (var i = 0; i < p.length; i++) {
        var c = p[i];
        if (nodes[u].kids[c] == null) { nodes.push({ id: nodes.length, ch: c, depth: nodes[u].depth + 1, parent: u, kids: {}, fail: 0, out: -1, word: -1, str: nodes[u].str + c }); nodes[u].kids[c] = nodes.length - 1; }
        u = nodes[u].kids[c];
      }
      nodes[u].word = pi;
    });
    var queue = Object.keys(nodes[0].kids).sort().map(function (c) { return nodes[0].kids[c]; });
    while (queue.length) {
      var u = queue.shift();
      Object.keys(nodes[u].kids).sort().forEach(function (c) {
        var v = nodes[u].kids[c], f = nodes[u].fail;
        while (f !== 0 && nodes[f].kids[c] == null) f = nodes[f].fail;
        var t = nodes[f].kids[c];
        nodes[v].fail = (t == null || t === v) ? 0 : t;
        var fv = nodes[v].fail;
        nodes[v].out = nodes[fv].word >= 0 ? fv : nodes[fv].out;
        queue.push(v);
      });
    }
    return nodes;
  }
  function acGoto(nodes, u, c) { while (u !== 0 && nodes[u].kids[c] == null) u = nodes[u].fail; return nodes[u].kids[c] == null ? 0 : nodes[u].kids[c]; }

  /* Tiny regex engine: literals, . | ( ) * + ? and {n}. Compiled to a program as in Thompson's paper. */
  function reParse(src) {
    var pos = 0;
    function alt() { var xs = [cat()]; while (src[pos] === '|') { pos++; xs.push(cat()); } return xs.length === 1 ? xs[0] : { t: 'alt', xs: xs }; }
    function cat() { var xs = []; while (pos < src.length && src[pos] !== '|' && src[pos] !== ')') xs.push(rep()); return { t: 'cat', xs: xs }; }
    function rep() {
      var x = atom();
      while (pos < src.length) {
        var c = src[pos];
        if (c === '*' || c === '+' || c === '?') {
          pos++;
          if (c !== '?' && nullable(x)) throw new Error('A repeated part that can match nothing, such as (a*)*, is not supported by this small engine.');
          x = { t: c, x: x };
        } else if (c === '{') {
          var mm = /^\{(\d+)\}/.exec(src.slice(pos));
          if (!mm) throw new Error('Write a count as {3}.');
          var nn = +mm[1];
          if (nn < 1 || nn > 12) throw new Error('A count must be between 1 and 12.');
          pos += mm[0].length;
          var xs = []; for (var i = 0; i < nn; i++) xs.push(x);
          x = { t: 'cat', xs: xs };
        } else break;
      }
      return x;
    }
    function atom() {
      if (pos >= src.length) throw new Error('The pattern ends too early.');
      var c = src[pos++];
      if (c === '(') { var x = alt(); if (src[pos] !== ')') throw new Error('A ( has no matching ).'); pos++; return x; }
      if (c === '.') return { t: 'any' };
      if ('*+?{}'.indexOf(c) >= 0) throw new Error('"' + c + '" has nothing before it to repeat.');
      if ('[]\\^$'.indexOf(c) >= 0) throw new Error('This small engine does not support "' + c + '". Use letters, . | ( ) * + ? and {n}.');
      return { t: 'chr', c: c };
    }
    function nullable(n) {
      if (n.t === 'chr' || n.t === 'any') return false;
      if (n.t === 'cat') return n.xs.every(nullable);
      if (n.t === 'alt') return n.xs.some(nullable);
      if (n.t === '+') return nullable(n.x);
      return true;
    }
    if (!src.length) throw new Error('Type a pattern.');
    var ast = alt();
    if (pos < src.length) throw new Error('Unexpected "' + src[pos] + '" at position ' + pos + '.');
    return ast;
  }
  function reCompile(ast) {
    var prog = [];
    function emit(op, a, b) { prog.push({ op: op, a: a, b: b }); return prog.length - 1; }
    (function gen(n) {
      if (n.t === 'chr') emit('char', n.c);
      else if (n.t === 'any') emit('any');
      else if (n.t === 'cat') n.xs.forEach(gen);
      else if (n.t === 'alt') {
        var jmps = [];
        for (var i = 0; i < n.xs.length - 1; i++) {
          var s = emit('split'); prog[s].a = prog.length; gen(n.xs[i]); jmps.push(emit('jmp')); prog[s].b = prog.length;
        }
        gen(n.xs[n.xs.length - 1]);
        jmps.forEach(function (j) { prog[j].a = prog.length; });
      } else if (n.t === '*') { var s1 = emit('split'); prog[s1].a = prog.length; gen(n.x); emit('jmp', s1); prog[s1].b = prog.length; }
      else if (n.t === '+') { var st = prog.length; gen(n.x); emit('split', st, prog.length + 1); }
      else if (n.t === '?') { var s2 = emit('split'); prog[s2].a = prog.length; gen(n.x); prog[s2].b = prog.length; }
    })(ast);
    emit('match');
    return prog;
  }
  /* Backtracking, the way java.util.regex, Python's re and JavaScript engines work: try the first
     branch of every choice, and come back for the second only when the first fails. Whole-text match. */
  function reBacktrack(prog, text, cap) {
    var stack = [0, 0], steps = 0, n = text.length;
    while (stack.length) {
      var i = stack.pop(), pc = stack.pop();
      for (;;) {
        if (++steps > cap) return { steps: cap, result: null };
        var ins = prog[pc];
        if (ins.op === 'char') { if (i < n && text[i] === ins.a) { pc++; i++; continue; } break; }
        if (ins.op === 'any') { if (i < n) { pc++; i++; continue; } break; }
        if (ins.op === 'jmp') { pc = ins.a; continue; }
        if (ins.op === 'split') { stack.push(ins.b, i); pc = ins.a; continue; }
        if (i === n) return { steps: steps, result: true };
        break;
      }
    }
    return { steps: steps, result: false };
  }
  /* Thompson's simulation: keep the SET of instructions that could be current; each one is
     visited at most once per text position, so the work is at most (program size) x (text length). */
  function reNfa(prog, text) {
    var steps = 0, mark = new Array(prog.length).fill(-1), cur = [];
    function add(list, pc, gen) {
      if (mark[pc] === gen) return;
      mark[pc] = gen; steps++;
      var ins = prog[pc];
      if (ins.op === 'jmp') add(list, ins.a, gen);
      else if (ins.op === 'split') { add(list, ins.a, gen); add(list, ins.b, gen); }
      else list.push(pc);
    }
    add(cur, 0, 0);
    for (var i = 0; i < text.length; i++) {
      var nxt = [], c = text[i];
      for (var j = 0; j < cur.length; j++) { var ins = prog[cur[j]]; if (ins.op === 'any' || (ins.op === 'char' && ins.a === c)) add(nxt, cur[j] + 1, i + 1); }
      cur = nxt;
      if (!cur.length) return { steps: steps, result: false };
    }
    return { steps: steps, result: cur.some(function (pc) { return prog[pc].op === 'match'; }) };
  }

  /* SimHash with 64-bit arithmetic (BigInt), the same steps as SimHash.java */
  var M64 = (1n << 64n) - 1n;
  function hash64(s) {
    var h = 0xcbf29ce484222325n;
    for (var i = 0; i < s.length; i++) { h ^= BigInt(s.charCodeAt(i)); h = (h * 0x100000001b3n) & M64; }
    h ^= h >> 33n; h = (h * 0xff51afd7ed558ccdn) & M64; h ^= h >> 33n; h = (h * 0xc4ceb9fe1a85ec53n) & M64; h ^= h >> 33n;
    return h;
  }
  function simhash(text) {
    var w = text.toLowerCase().split(/[^a-z0-9]+/);
    while (w.length && w[w.length - 1] === '') w.pop();
    var weight = {}, keys = [];
    for (var i = 0; i + 1 < w.length; i++) { var f = w[i] + ' ' + w[i + 1]; if (!(f in weight)) { weight[f] = 0; keys.push(f); } weight[f]++; }
    if (w.length === 1 && w[0]) { weight[w[0]] = 1; keys.push(w[0]); }
    var votes = new Array(64).fill(0);
    keys.forEach(function (f) {
      var h = hash64(f), wt = weight[f];
      for (var bit = 0; bit < 64; bit++) votes[bit] += ((h >> BigInt(bit)) & 1n) ? wt : -wt;
    });
    return { votes: votes, bits: votes.map(function (v) { return v > 0 ? 1 : 0; }), features: keys };
  }

  /* ==================================================================
     1. Myers diff on the edit graph
     ================================================================== */
  DSA.viz('p35-myers', function (body, k) {
    css();
    var A = 'ABCABBA', B = 'CBABAC';
    var svg = k.s('svg', { viewBox: '0 0 440 330', role: 'img', 'aria-label': 'Edit graph: old text across the top, new text down the side' });
    var vars = k.vars(), ops = k.h('div', { class: 'p35-ops' }), err = k.h('div', { class: 'p35-err' });
    var fa = k.input({ label: 'old text (up to 8)', value: A, width: 130, on: function (v) { A = v; rebuild(); } });
    var fb = k.input({ label: 'new text (up to 8)', value: B, width: 130, on: function (v) { B = v; rebuild(); } });
    var abRow = k.tools(fa, fb);
    k.explain('Old and new text', 'The two words to compare, up to 8 letters each. Every equal letter pair adds a free dashed diagonal, so similar words finish in few rounds (small d) and the purple path keeps many letters; words with no letter in common need d = old length + new length, every letter deleted and inserted.', abRow);
    body.appendChild(abRow);
    body.appendChild(err);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(ops);
    var player = k.player({ frames: [], draw: draw, interval: 1000 });
    body.appendChild(k.legend([['frontier', 'explored in an earlier round'], ['active', 'this step'], ['path', 'the shortest edit script']]));

    var geo;
    function px(x) { return geo.x0 + x * geo.c; }
    function py(y) { return geo.y0 + y * geo.c; }
    function rebuild() {
      var bad = A.length > 8 || B.length > 8;
      fa.bad(A.length > 8); fb.bad(B.length > 8);
      err.textContent = bad ? 'Keep each text to 8 characters or fewer, so the grid fits a phone screen.' : '';
      if (bad) return;
      var a = A.split(''), b = B.split(''), n = a.length, m = b.length;
      var c = Math.min(46, Math.floor(360 / Math.max(n, m, 1)));
      geo = { a: a, b: b, n: n, m: m, c: c, x0: 52, y0: 46 };
      svg.setAttribute('viewBox', '0 0 440 ' + (geo.y0 + m * c + 26));
      var frames = [], segs = [];
      frames.push({ segs: [], note: 'Each column is a letter of the old text and each row a letter of the new text. A point (x, y) means x old letters and y new letters have been dealt with. Moving <b>right</b> deletes an old letter, moving <b>down</b> inserts a new letter, and a dashed <b>diagonal</b> (where the two letters are equal) keeps a letter for free. The shortest edit script is the path from the top-left corner to the bottom-right corner with the fewest right and down moves.', vars: { 'old n': n, 'new m': m } });
      var res = myers(a, b, null, function (st) {
        var seg = { d: st.d, k: st.k, from: st.from, mid: st.mid, to: st.to };
        if (st.to[0] > n || st.to[1] > m) {
          frames.push({ segs: segs.slice(), note: 'Round <b>d = ' + st.d + '</b>, diagonal <b>k = ' + st.k + '</b>: the move would leave the grid (' + (st.to[0] > n ? 'x = ' + st.to[0] + ' is past the last old letter' : 'y = ' + st.to[1] + ' is past the last new letter') + '). A path that leaves the grid can never come back to the corner, so nothing is drawn. The code still stores the number; it is harmless.', vars: { d: st.d, k: st.k } });
          return;
        }
        segs.push(seg);
        var snake = st.to[0] - st.mid[0], vs = [];
        for (var kk = -st.d; kk <= st.d; kk += 2) if (kk <= st.k) vs.push(kk + ':' + st.v[st.off + kk]);
        var txt;
        if (st.d === 0) txt = 'Round <b>d = 0</b>: no edits allowed yet. From the corner, follow equal letters down the diagonal for free: ' + (snake ? snake + ' step' + (snake > 1 ? 's' : '') + ', to (' + st.to + ').' : 'none, because ' + (n && m ? q(a[0]) + ' and ' + q(b[0]) + ' differ.' : 'one text is empty.'));
        else {
          txt = 'Round <b>d = ' + st.d + '</b>, diagonal <b>k = ' + st.k + '</b> (the points where x − y = ' + st.k + '). ';
          txt += st.down
            ? 'Start from where diagonal ' + (st.k + 1) + ' got to, (' + st.from + '), and step <b>down</b>: insert ' + q(b[st.mid[1] - 1]) + '. '
            : 'Start from where diagonal ' + (st.k - 1) + ' got to, (' + st.from + '), and step <b>right</b>: delete ' + q(a[st.mid[0] - 1]) + '. ';
          if (st.k !== -st.d && st.k !== st.d) txt += 'Of the two neighbours, that one had got further along the old text, so it is the better start. ';
          txt += snake ? 'Then slide ' + snake + ' diagonal step' + (snake > 1 ? 's' : '') + ' for free, to (' + st.to + ').' : 'No free diagonal follows.';
        }
        frames.push({ segs: segs.slice(), cur: seg, note: txt, vars: { d: st.d, k: st.k, 'furthest x per diagonal': vs.join('  ') } });
      });
      var path = [], x = 0, y = 0;
      path.push([0, 0]);
      res.ops.forEach(function (o) { if (o[0] === '=') { x++; y++; } else if (o[0] === '-') x++; else y++; path.push([x, y]); });
      frames.push({ segs: segs.slice(), path: path, ops: res.ops, note: 'Round d = ' + res.d + ' reached the bottom-right corner, so <b>' + res.d + ' edit' + (res.d === 1 ? '' : 's') + '</b> is the minimum. Myers kept a copy of the furthest points from every round. Walking those copies backwards from the corner recovers the path (purple). The script below reads it from the top: ' + (n + m - res.d) / 2 + ' letters kept, ' + res.ops.filter(function (o) { return o[0] === '-'; }).length + ' deleted, ' + res.ops.filter(function (o) { return o[0] === '+'; }).length + ' inserted.', vars: { 'edits D': res.d, 'kept (LCS length)': (n + m - res.d) / 2, 'points explored': segs.length } });
      player.set(frames);
    }
    function draw(f) {
      if (!geo) return;
      var a = geo.a, b = geo.b, n = geo.n, m = geo.m, c = geo.c, x, y;
      svg.textContent = '';
      for (x = 0; x <= n; x++) svg.appendChild(k.s('path', { class: 'p35-gridl', d: 'M' + px(x) + ',' + py(0) + ' V' + py(m) }));
      for (y = 0; y <= m; y++) svg.appendChild(k.s('path', { class: 'p35-gridl', d: 'M' + px(0) + ',' + py(y) + ' H' + px(n) }));
      for (x = 0; x < n; x++) for (y = 0; y < m; y++) if (a[x] === b[y]) svg.appendChild(k.s('path', { class: 'p35-diag', d: 'M' + px(x) + ',' + py(y) + ' L' + px(x + 1) + ',' + py(y + 1) }));
      a.forEach(function (ch, i) { svg.appendChild(k.s('text', { class: 'p35-mono', x: px(i + 0.5), y: geo.y0 - 16, text: show(ch) })); });
      b.forEach(function (ch, i) { svg.appendChild(k.s('text', { class: 'p35-mono', x: geo.x0 - 18, y: py(i + 0.5), text: show(ch) })); });
      svg.appendChild(k.s('text', { class: 'p35-txt', x: px(0), y: 14, text: 'old → (right = delete)' }));
      svg.appendChild(k.s('text', { class: 'p35-txt', x: 4, y: py(m) + 18, text: 'new ↓ (down = insert)' }));
      function seg(sg, cls) {
        var d = '';
        if (sg.from) d += 'M' + px(sg.from[0]) + ',' + py(sg.from[1]) + ' L' + px(sg.mid[0]) + ',' + py(sg.mid[1]);
        else d += 'M' + px(sg.mid[0]) + ',' + py(sg.mid[1]);
        d += ' L' + px(sg.to[0]) + ',' + py(sg.to[1]);
        svg.appendChild(k.s('path', { class: 'p35-seg' + (cls ? ' ' + cls : ''), d: d }));
      }
      (f.segs || []).forEach(function (sg) { if (sg !== f.cur) seg(sg); });
      if (f.path) svg.appendChild(k.s('path', { class: 'p35-seg path', d: f.path.map(function (p, i) { return (i ? 'L' : 'M') + px(p[0]) + ',' + py(p[1]); }).join(' ') }));
      if (f.cur) seg(f.cur, 'act');
      (f.segs || []).forEach(function (sg) { svg.appendChild(k.s('circle', { class: 'p35-pt' + (sg === f.cur ? ' act' : ''), cx: px(sg.to[0]), cy: py(sg.to[1]), r: sg === f.cur ? 6 : 4.5 })); });
      svg.appendChild(k.s('circle', { class: 'p35-pt path', cx: px(0), cy: py(0), r: 5 }));
      svg.appendChild(k.s('circle', { class: 'p35-pt path', cx: px(n), cy: py(m), r: 5 }));
      vars.set(f.vars || {});
      ops.textContent = '';
      if (f.ops) f.ops.forEach(function (o) {
        ops.appendChild(k.h('span', { class: 'p35-op ' + (o[0] === '=' ? '' : o[0] === '-' ? 'del' : 'ins'), text: (o[0] === '=' ? '  ' : o[0] + ' ') + show(o[0] === '+' ? b[o[1]] : a[o[1]]) }));
      });
    }
    rebuild();
  });

  /* ==================================================================
     2. Myers against patience diff, on lines
     ================================================================== */
  DSA.viz('p35-diffcmp', function (body, k) {
    css();
    var PRE = {
      move: ['void load() {\n  log(x);\n}\n\nvoid save() {\n  log(x);\n  return 1;\n}\n\nvoid init() {\n  x = 0;\n}',
             'void save() {\n  log(x);\n  return 1;\n}\n\nvoid load() {\n  log(x);\n}\n\nvoid init() {\n  x = 0;\n}'],
      add: ['int a() {\n  return 1;\n}\n\nint b() {\n  return 2;\n}',
            'int a() {\n  return 1;\n}\n\nint c() {\n  log();\n  return 3;\n}\n\nint b() {\n  return 2;\n}'],
      edit: ['for (i = 0; i < n; i++) {\n  sum += a[i];\n}\nreturn sum;', 'for (i = 0; i < n; i++) {\n  sum += a[i] * w[i];\n}\nreturn sum;']
    };
    var oldT = PRE.move[0], newT = PRE.move[1];
    var taA = textarea(k, oldT, 'old version', function (v) { oldT = v; render(); });
    var taB = textarea(k, newT, 'new version', function (v) { newT = v; render(); });
    body.appendChild(k.tools(k.seg([['move', 'Move a function'], ['add', 'Add a function'], ['edit', 'Edit one line']], 'move', function (v) {
      oldT = PRE[v][0]; newT = PRE[v][1]; taA.ta.value = oldT; taB.ta.value = newT; render();
    }, { name: 'Example', help: 'Loads an old and a new version. <b>Move a function</b> makes Myers split the change into 4 hunks, because it matches shared lines such as <code>}</code> and <code>log(x);</code> across different functions; patience needs 2 more edits but shows 2 clean hunks. <b>Add a function</b> and <b>Edit one line</b> give the same diff from both, the usual case.' })));
    var taRow = k.row(taA, taB);
    k.explain('Old and new version', 'Edit either side; both diffs update as you type. Lines that appear exactly once in each version become patience anchors (purple bar). Repeat a line such as <code>log(x);</code> and it stops being an anchor, so patience has less to pin.', taRow);
    body.appendChild(taRow);
    var pM = k.h('div', { class: 'p35-dp' }), pP = k.h('div', { class: 'p35-dp' });
    body.appendChild(k.h('div', { class: 'viz-row', style: { marginTop: '12px' } }, pM, pP));
    var out = note(k);
    body.appendChild(out);
    body.appendChild(k.legend([['bad', 'deleted line'], ['done', 'inserted line'], ['path', 'patience anchor: a line found exactly once in each version']]));
    function panel(el, title, ops, a, b) {
      el.textContent = '';
      el.appendChild(k.h('div', { class: 'p35-dh' }, k.h('span', title), k.h('span', k.h('b', String(edits(ops))), ' edits in ', k.h('b', String(hunks(ops))), ' hunk' + (hunks(ops) === 1 ? '' : 's'))));
      ops.forEach(function (o) {
        var line = o[0] === '+' ? b[o[1]] : a[o[1]];
        el.appendChild(k.h('div', { class: 'p35-dl ' + (o[0] === '=' ? 'eq' : o[0] === '-' ? 'del' : 'ins') + (o[3] ? ' anc' : ''), text: (o[0] === '=' ? ' ' : o[0]) + ' ' + line }));
      });
    }
    function render() {
      var a = oldT.split('\n').slice(0, 40), b = newT.split('\n').slice(0, 40);
      var m = myers(a, b).ops, p = patience(a, b);
      panel(pM, 'Myers (Git default)', m, a, b);
      panel(pP, 'Patience', p, a, b);
      var em = edits(m), ep = edits(p), hm = hunks(m), hp = hunks(p);
      out.firstChild.innerHTML = (em === ep && hm === hp && JSON.stringify(m) === JSON.stringify(p.map(function (o) { return o.slice(0, 3); })))
        ? 'Both algorithms give the same diff here. That is the usual case: a small edit has only one sensible answer.'
        : 'Myers found <b>' + em + ' edits</b>, the fewest possible. ' + (hm > hp ? 'To get there it matched lines such as <code>}</code>, blank lines or a repeated body line across different functions, which cut the change into ' + hm + ' hunks. ' : '') +
          'Patience first pinned the lines that appear exactly once in each version (purple bar) and only diffed between them. It needed <b>' + ep + ' edits</b>' + (ep > em ? ', more than Myers' : '') + ', in ' + hp + ' hunk' + (hp === 1 ? '' : 's') + '. ' + (hp < hm ? 'A reviewer reads it as one block that moved.' : '');
    }
    render();
  });

  /* ==================================================================
     3. rsync: weak rolling checksum + strong hash, block matching
     ================================================================== */
  DSA.viz('p35-rsync', function (body, k) {
    css();
    var PRE = {
      insert: ['the quick brown fox jumps', 'the quick red brown fox jumps', 4],
      collide: ['xxxbbbyyy', 'xxxadayyy', 3],
      prepend: ['hello world, hello sun', 'oh, hello world, hello sun', 5]
    };
    var oldT = PRE.insert[0], newT = PRE.insert[1], B = PRE.insert[2];
    var fo = k.input({ label: 'old file (receiver has it)', value: oldT, width: 200, on: function (v) { oldT = v; rebuild(); } });
    var fn = k.input({ label: 'new file (sender has it)', value: newT, width: 200, on: function (v) { newT = v; rebuild(); } });
    body.appendChild(k.tools(k.seg([['insert', 'Insert a word'], ['prepend', 'Add at the front'], ['collide', 'Weak checksum collision']], 'insert', function (v) {
      oldT = PRE[v][0]; newT = PRE[v][1]; B = PRE[v][2]; fo.input.value = oldT; fn.input.value = newT; rebuild();
    }, { name: 'Example', help: 'Loads a pair of files. <b>Insert a word</b> and <b>Add at the front</b> shift everything after the edit, yet the sliding window still finds the old blocks at their new offsets. <b>Weak checksum collision</b> has a window whose cheap (a, b) matches a block while the text differs, so the strong hash rejects it (red).' })));
    var fileRow = k.tools(fo, fn);
    k.explain('Old and new file', 'Your own pair of files, 1 to 40 characters each, cut into blocks of the size the example set (3 to 5 characters). A shared run of at least one whole block travels as a "copy #" reference wherever it moved to; everything else goes as literal bytes.', fileRow);
    body.appendChild(fileRow);
    var err = k.h('div', { class: 'p35-err' });
    body.appendChild(err);
    var blocks = k.h('div', { class: 'p35-blocks' });
    var row = charRow(k, true), ops = k.h('div', { class: 'p35-ops' }), vars = k.vars();
    body.appendChild(k.stage(
      k.h('div', { class: 'p35-lab', style: { marginTop: 0 }, text: 'old file, cut into blocks: the receiver sends each block\'s weak (a, b) and strong hash' }), blocks,
      k.h('div', { class: 'p35-lab', text: 'new file: the sender slides a window of ' + 'one block' + ' over it' }), row.el,
      k.h('div', { class: 'p35-lab', text: 'what travels back to the receiver' }), ops));
    body.appendChild(vars.el);
    var player = k.player({ frames: [], draw: draw, interval: 1000 });
    body.appendChild(k.legend([['active', 'window being checked'], ['done', 'covered by a copied block'], ['compare', 'sent as a literal byte'], ['path', 'block found'], ['bad', 'weak match, strong mismatch']]));
    var blockEls = [];

    function rebuild() {
      var bad = !oldT.length || !newT.length || oldT.length > 40 || newT.length > 40;
      fo.bad(!oldT.length || oldT.length > 40); fn.bad(!newT.length || newT.length > 40);
      err.textContent = bad ? 'Give each file 1 to 40 characters.' : '';
      if (bad) return;
      var sigs = {}, list = [];
      blocks.textContent = ''; blockEls = [];
      for (var j = 0; (j + 1) * B <= oldT.length; j++) {
        var s = oldT.substr(j * B, B), w = weak(oldT, j * B, B), sg = { j: j, s: s, w: w, h: strong(s) };
        list.push(sg); (sigs[w.a + ',' + w.b] = sigs[w.a + ',' + w.b] || []).push(sg);
        var el = k.h('div', { class: 'p35-blk' }, k.h('b', { text: s.replace(/ /g, '␣') }), '#' + j + ' a=' + w.a + ' b=' + w.b);
        blockEls.push(el); blocks.appendChild(el);
      }
      var tailOld = oldT.length - list.length * B;
      if (tailOld) blocks.appendChild(k.h('div', { class: 'p35-blk', style: { opacity: .6 } }, k.h('b', { text: oldT.slice(list.length * B).replace(/ /g, '␣') }), 'short tail: no hash'));
      var frames = [], i = 0, fresh = true, cur = null, emitted = [], state = {}, lit = '', litBytes = 0, copies = 0;
      function flush() { if (lit) { emitted.push({ t: 'lit', s: lit }); lit = ''; } }
      function snap(o) {
        o.state = Object.assign({}, state); o.ops = emitted.slice(); if (lit) o.ops.push({ t: 'lit', s: lit });
        o.vars = Object.assign({ 'window at': o.i == null ? '–' : o.i, 'literal bytes': litBytes, 'block refs': copies }, o.vars || {});
        frames.push(o);
      }
      snap({ note: 'The receiver has the old file. It cut it into ' + list.length + ' blocks of ' + B + ' and sent two checksums per block: a cheap <b>weak</b> one (a, b) and a <b>strong</b> one. Now the sender, who has the new file, looks for those blocks at <b>every</b> offset, not only at multiples of ' + B + '.' });
      while (i + B <= newT.length) {
        var calc = '';
        if (fresh) { cur = weak(newT, i, B); fresh = false; calc = 'Computed from scratch: a = ' + cur.a + ', b = ' + cur.b + '. '; }
        var hit = sigs[cur.a + ',' + cur.b], match = -1, collide = -1, sh = null;
        if (hit) { sh = strong(newT.substr(i, B)); hit.forEach(function (c) { if (match < 0 && c.h === sh) match = c.j; }); if (match < 0) collide = hit[0].j; }
        if (match >= 0) {
          flush(); emitted.push({ t: 'cp', j: match }); copies++;
          for (var t = i; t < i + B; t++) state[t] = 'done';
          snap({ i: i, win: [i, i + B - 1], blk: match, note: calc + 'Window "' + esc(newT.substr(i, B)) + '" has weak (' + cur.a + ', ' + cur.b + '), and block #' + match + ' has the same. Only now does the sender pay for the strong hash, and it agrees too (' + sh + '). Send "copy block #' + match + '" and jump ' + B + ' characters ahead.', vars: { a: cur.a, b: cur.b } });
          i += B; fresh = true;
        } else {
          var out = newT[i], inn = newT[i + B], before = { a: cur.a, b: cur.b };
          state[i] = 'compare'; lit += out; litBytes++;
          var txt = calc;
          if (collide >= 0) txt += 'Weak checksum (' + cur.a + ', ' + cur.b + ') matches block #' + collide + ', "' + esc(list[collide].s) + '", but the strong hash differs (' + sh + ' against ' + list[collide].h + '). A <b>false alarm</b>, caught. ';
          else txt += 'No block has weak (' + cur.a + ', ' + cur.b + '): a hash-table miss, no strong hash computed. ';
          txt += 'Send ' + q(out) + ' as a literal byte. ';
          if (inn != null) {
            var o = out.charCodeAt(0), n2 = inn.charCodeAt(0);
            cur = { a: ((cur.a - o + n2) % 65536 + 65536) % 65536 };
            cur.b = ((before.b - B * o + cur.a) % 65536 + 65536) % 65536;
            txt += 'Slide one step in O(1): drop ' + q(out) + ' (' + o + '), take ' + q(inn) + ' (' + n2 + '). a = ' + before.a + ' − ' + o + ' + ' + n2 + ' = ' + cur.a + '. b = ' + before.b + ' − ' + B + ' × ' + o + ' + ' + cur.a + ' = ' + cur.b + '.';
          }
          snap({ i: i, win: [i, i + B - 1], blk: collide >= 0 ? collide : null, bad: collide >= 0, note: txt, vars: { a: before.a, b: before.b } });
          i++;
        }
      }
      if (i < newT.length) { for (var r = i; r < newT.length; r++) { state[r] = 'compare'; litBytes++; } lit += newT.slice(i); }
      flush();
      var total = litBytes + copies * 4;
      snap({ note: (i < newT.length ? 'The last ' + (newT.length - i) + ' character' + (newT.length - i > 1 ? 's are' : ' is') + ' shorter than a block and go' + (newT.length - i > 1 ? '' : 'es') + ' as literals. ' : '') + 'Done. The sender sent <b>' + litBytes + ' literal bytes</b> and <b>' + copies + ' block reference' + (copies === 1 ? '' : 's') + '</b> in place of all ' + newT.length + ' characters. The receiver rebuilds the new file from its own old blocks. On a real 1 GB file with blocks of about 30 KB, the same idea sends a few kilobytes for a small edit.', vars: { 'sent instead of the file': '≈ ' + total + ' of ' + newT.length + ' bytes' } });
      player.set(frames);
    }
    function draw(f) {
      row.set(newT, function (p) {
        if (f.win && p >= f.win[0] && p <= f.win[1]) return f.blk != null && !f.bad ? 'path' : 'win';
        return f.state[p] || null;
      });
      blockEls.forEach(function (el, j) { el.className = 'p35-blk' + (f.blk === j ? (f.bad ? ' s-bad' : ' s-path') : f.ops.some(function (o) { return o.t === 'cp' && o.j === j; }) ? ' s-done' : ''); });
      ops.textContent = '';
      if (!f.ops.length) ops.appendChild(k.h('span', { class: 'p35-op', text: 'nothing yet' }));
      f.ops.forEach(function (o) { ops.appendChild(k.h('span', { class: 'p35-op ' + (o.t === 'cp' ? 'cp' : 'lit'), text: o.t === 'cp' ? 'copy #' + o.j : 'send "' + o.s + '"' })); });
      vars.set(f.vars);
    }
    rebuild();
  });

  /* ==================================================================
     4. Fixed-size chunks against content-defined chunks
     ================================================================== */
  DSA.viz('p35-cdc', function (body, k) {
    css();
    var LEN = 6000, rnd = k.rng(35), base = [], gear = [], i;
    for (i = 0; i < LEN; i++) base.push(Math.floor(rnd() * 256));
    for (i = 0; i < 256; i++) gear.push(Math.floor(rnd() * 4294967296) >>> 0);
    var avg = 256, at = 20, mode = 'ins1';   /* average chunk size, fixed */
    var W = 440, X0 = 10, X1 = 430;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 196', role: 'img', 'aria-label': 'Chunks before and after an edit, for fixed-size and content-defined chunking' });
    var mF = meter(k, 'fixed-size: chunks to upload', 'var(--v-bad)'), mC = meter(k, 'content-defined: chunks to upload', 'var(--v-bad)');
    var out = note(k);
    body.appendChild(k.tools(
      k.seg([['ins1', 'Insert 1 byte'], ['ins40', 'Insert 40 bytes'], ['del30', 'Delete 30 bytes'], ['none', 'No edit']], mode, function (v) { mode = v; render(); }, { name: 'Edit',
        help: 'What happens to the file. Any insert or delete, even of 1 byte, turns every fixed-size chunk after it red, because all later boundaries shift. Content-defined chunks turn red only at the edit, because their boundaries are set by the bytes, which did not change. <b>No edit</b> is the baseline: nothing to upload.' }),
      k.slider({ label: 'edit position', name: 'Edit position', min: 0, max: 100, value: at, width: 140, fmt: function (v) { return v + '%'; }, on: function (v) { at = v; render(); },
        help: 'Where in the file the edit lands. Move it left and the fixed-size count climbs, because more chunks lie after the edit; the content-defined count stays at 1 or 2 wherever you put it.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.h('div', { class: 'p35-meters' }, mF.el, mC.el));
    body.appendChild(out);
    body.appendChild(k.legend([[null, 'chunk of the old file'], ['done', 'same chunk found again: not uploaded'], ['bad', 'new chunk: uploaded']]));
    function strip(y, chunks, len, cls) {
      chunks.forEach(function (c) {
        var x = X0 + c.s / len * (X1 - X0), w = Math.max(0.8, (c.e - c.s) / len * (X1 - X0) - 0.6);
        svg.appendChild(k.s('rect', { class: 'p35-chunk ' + (typeof cls === 'function' ? cls(c) : cls), x: x, y: y, width: w, height: 18, rx: 2 }));
      });
    }
    function render() {
      var pos = Math.round(at / 100 * (LEN - 40)), data = base.slice();
      if (mode === 'ins1') data.splice(pos, 0, 7);
      else if (mode === 'ins40') { var ins = []; for (var t = 0; t < 40; t++) ins.push((t * 37 + 11) & 255); data.splice.apply(data, [pos, 0].concat(ins)); }
      else if (mode === 'del30') data.splice(pos, 30);
      var fOld = chunkKeys(base, fixedCuts(base.length, avg)), fNew = chunkKeys(data, fixedCuts(data.length, avg));
      var cOld = chunkKeys(base, cdcCuts(base, avg, gear)), cNew = chunkKeys(data, cdcCuts(data, avg, gear));
      function have(list) { var s = {}; list.forEach(function (c) { s[c.key] = 1; }); return s; }
      var hf = have(fOld), hc = have(cOld);
      var newF = fNew.filter(function (c) { return !hf[c.key]; }), newC = cNew.filter(function (c) { return !hc[c.key]; });
      var len = Math.max(base.length, data.length);
      svg.textContent = '';
      svg.appendChild(k.s('text', { class: 'p35-txt ink', x: X0, y: 14, text: 'Fixed-size chunks (every ' + avg + ' bytes)' }));
      svg.appendChild(k.s('text', { class: 'p35-txt', x: X0, y: 32, text: 'before' }));
      strip(36, fOld, len, 'old');
      svg.appendChild(k.s('text', { class: 'p35-txt', x: X0, y: 70, text: 'after' }));
      strip(74, fNew, len, function (c) { return hf[c.key] ? 'same' : 'new'; });
      svg.appendChild(k.s('text', { class: 'p35-txt ink', x: X0, y: 114, text: 'Content-defined chunks (average about ' + avg + ' bytes)' }));
      svg.appendChild(k.s('text', { class: 'p35-txt', x: X0, y: 132, text: 'before' }));
      strip(136, cOld, len, 'old');
      svg.appendChild(k.s('text', { class: 'p35-txt', x: X0, y: 170, text: 'after' }));
      strip(174, cNew, len, function (c) { return hc[c.key] ? 'same' : 'new'; });
      if (mode !== 'none') { var ex = X0 + pos / len * (X1 - X0); svg.appendChild(k.s('path', { class: 'p35-edit', d: 'M' + ex + ',20 V194' })); }
      mF.set(newF.length / fNew.length * 100, newF.length + ' of ' + fNew.length);
      mC.set(newC.length / cNew.length * 100, newC.length + ' of ' + cNew.length);
      out.firstChild.innerHTML = mode === 'none'
        ? 'No edit: every chunk is found again with both methods. Pick an edit to see the difference.'
        : 'The edit sits ' + at + '% of the way into a ' + commas(LEN) + '-byte file. With fixed-size chunks, every boundary after the edit moves by the same amount, so <b>' + newF.length + ' chunks</b> look new and must be uploaded again. Content-defined chunking places a boundary wherever the rolling hash of the last 32 bytes has its top bits all zero, so the boundaries move with the content and line up again just after the edit: only <b>' + newC.length + ' chunk' + (newC.length === 1 ? '' : 's') + '</b> changed.';
    }
    render();
  });

  /* ==================================================================
     5. Aho-Corasick: failure links, output links, full table
     ================================================================== */
  DSA.viz('p35-ac', function (body, k) {
    css();
    var patsStr = 'he, she, his, hers', text = 'ushers said his hen', mode = 'links';
    var fp = k.input({ label: 'patterns (comma separated, up to 6)', name: 'Patterns', value: patsStr, width: 200, on: function (v) { patsStr = v; rebuild(); },
      help: 'The words to find, built into one trie. A pattern that ends inside a longer one (<code>he</code> in <code>she</code>) gets a dotted output link, so both are reported at the same position; patterns that share a prefix share the start of a branch.' });
    var ft = k.input({ label: 'text (up to 24 characters)', name: 'Text', value: text, width: 200, on: function (v) { text = v; rebuild(); },
      help: 'The text being scanned. It is read once from left to right, one trie step per character, however many patterns there are.' });
    body.appendChild(k.tools(fp, ft));
    body.appendChild(k.tools(k.seg([['links', 'Follow failure links'], ['table', 'Precomputed full table']], mode, function (v) { mode = v; rebuild(); }, { name: 'Mismatch handling',
      help: 'What happens when the next character has no trie edge. <b>Follow failure links</b> walks the dashed links back to the longest suffix that is still a prefix, sometimes several in a row. <b>Precomputed full table</b> stores the answer for every state and character, so every character is exactly one step, at the cost of more memory.' })));
    var err = k.h('div', { class: 'p35-err' });
    body.appendChild(err);
    var svg = k.s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'The pattern trie with failure links and output links' });
    var row = charRow(k, true), found = k.h('div', { class: 'p35-ops' }), vars = k.vars();
    body.appendChild(k.stage(svg, k.h('div', { class: 'p35-lab', text: 'text, read once from left to right' }), row.el, found));
    body.appendChild(vars.el);
    var player = k.player({ frames: [], draw: draw, interval: 1000 });
    body.appendChild(k.legend([['active', 'current node / letter'], ['frontier', 'failure link (dashed)'], ['path', 'output link (dotted) and matches'], ['done', 'a pattern ends here (ring)']]));
    var nodes = [], pos = [], pats = [], mid = 'p35m' + Math.floor(Math.random() * 1e9);

    function layout() {
      var leaf = 0, maxD = 0;
      (function walk(u) {
        var ks = Object.keys(nodes[u].kids).sort();
        maxD = Math.max(maxD, nodes[u].depth);
        if (!ks.length) { pos[u] = { x: leaf++ }; return; }
        ks.forEach(function (c) { walk(nodes[u].kids[c]); });
        var xs = ks.map(function (c) { return pos[nodes[u].kids[c]].x; });
        pos[u] = { x: (xs[0] + xs[xs.length - 1]) / 2 };
      })(0);
      var dx = Math.min(64, 380 / Math.max(1, leaf - 1)), dy = Math.min(52, 250 / Math.max(1, maxD));
      var w = (leaf - 1) * dx, x0 = (440 - w) / 2;
      nodes.forEach(function (n, u) { pos[u] = { x: leaf === 1 ? 220 : x0 + pos[u].x * dx, y: 26 + n.depth * dy }; });
      svg.setAttribute('viewBox', '0 0 440 ' + (26 + maxD * dy + 26));
    }
    function rebuild() {
      var ps = patsStr.split(/\s*,\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
      var uniq = []; ps.forEach(function (p) { if (uniq.indexOf(p) < 0) uniq.push(p); });
      var bad = !uniq.length || uniq.length > 6 || uniq.some(function (p) { return p.length > 6; }), badT = !text.length || text.length > 24;
      fp.bad(bad); ft.bad(badT);
      err.textContent = bad ? 'Give 1 to 6 patterns of at most 6 characters each.' : badT ? 'Give a text of 1 to 24 characters.' : '';
      if (bad || badT) return;
      pats = uniq; nodes = acBuild(pats); pos = []; layout();
      var frames = [], u = 0, steps = 0, hops = 0, outHops = 0, matches = [];
      function nm(v) { return v === 0 ? 'the root' : '"' + esc(nodes[v].str) + '"'; }
      function push(o) { o.matches = matches.slice(); o.vars = { 'letters read': o.i == null ? 0 : o.i + 1, 'trie steps': steps, 'failure hops': hops, 'output-link hops': outHops, matches: matches.length }; frames.push(o); }
      var nFail = nodes.filter(function (n, v) { return v && n.fail; }).length, nOut = nodes.filter(function (n) { return n.out > 0; }).length;
      push({ cur: 0, note: 'The ' + pats.length + ' patterns share one trie of ' + nodes.length + ' nodes. Dashed arrows are <b>failure links</b> (' + nFail + ' drawn, the rest point to the root). Dotted arrows are <b>output links</b> (' + nOut + '): from a node they lead straight to the nearest shorter pattern that also ends here, skipping failure-link nodes where no pattern ends.' + (mode === 'table' ? ' In this mode every (node, letter) move was worked out in advance, so a scan never follows a failure link.' : '') });
      for (var i = 0; i < text.length; i++) {
        var c = text[i], from = u;
        if (mode === 'links') {
          while (u !== 0 && nodes[u].kids[c] == null) {
            var was = u; u = nodes[u].fail; hops++;
            push({ i: i, cur: u, prev: was, hop: was, note: 'Reading ' + q(c) + ': ' + nm(was) + ' has no child ' + q(c) + '. Follow its failure link to ' + nm(u) + ', the longest ending of "' + esc(nodes[was].str) + '" that is still the start of some pattern. The text position does not move back.' });
          }
          u = nodes[u].kids[c] == null ? 0 : nodes[u].kids[c];
        } else u = acGoto(nodes, u, c);
        steps++;
        var rep = [], walk = [], v = nodes[u].word >= 0 ? u : nodes[u].out;
        if (nodes[u].word < 0 && nodes[u].out > 0) { walk.push(u); outHops++; }
        for (; v > 0; v = nodes[v].out) {
          rep.push(v); matches.push({ s: i + 1 - nodes[v].str.length, e: i, p: nodes[v].str });
          if (nodes[v].out > 0) { walk.push(v); outHops++; }
        }
        var txt = 'Read ' + q(c) + ' (position ' + i + '): ' + (mode === 'table' ? 'one table lookup moves from ' + nm(from) + ' to ' + nm(u) + '. ' : (u === 0 ? 'no node has a child ' + q(c) + ' here, so stay at the root. ' : 'step down to ' + nm(u) + '. '));
        if (rep.length) txt += 'Report ' + rep.map(function (r) { return '<b>' + esc(nodes[r].str) + '</b>'; }).join(' and ') + ' ending here' + (walk.length ? ', following ' + walk.length + ' output link' + (walk.length > 1 ? 's' : '') + ' to find the shorter one' + (rep.length > 2 ? 's' : '') : '') + '.';
        else txt += 'No pattern ends here, and the output link is empty, so there is nothing to check.';
        push({ i: i, cur: u, rep: rep, walk: walk, note: txt });
      }
      var naive = 0;
      pats.forEach(function (p) { for (var s = 0; s + p.length <= text.length; s++) { for (var j = 0; j < p.length; j++) { naive++; if (text[s + j] !== p[j]) break; } } });
      var cells = nodes.length * 256;
      push({ i: text.length - 1, cur: u, end: true, note: 'Done: <b>' + matches.length + ' match' + (matches.length === 1 ? '' : 'es') + '</b> in one pass. The scan cost ' + steps + ' trie steps' + (mode === 'links' ? ' + ' + hops + ' failure hops (never more hops than letters read)' : '') + ' + ' + outHops + ' output-link hops. Running a separate search for each pattern took ' + naive + ' character comparisons on this text, and that number grows with every pattern you add; the single pass does not.' + (mode === 'table' ? ' The price of the full table: ' + nodes.length + ' nodes × 256 possible bytes = ' + commas(cells) + ' entries, against ' + (nodes.length - 1) + ' trie edges plus one link per node.' : '') });
      player.set(frames);
    }
    function curve(a, b, cls, marker, bend) {
      var A = pos[a], Bp = pos[b], mx = (A.x + Bp.x) / 2, my = (A.y + Bp.y) / 2, dx = Bp.x - A.x, dy = Bp.y - A.y, d = Math.hypot(dx, dy) || 1;
      var cx = mx - dy / d * bend, cy = my + dx / d * bend;
      var ux = Bp.x - cx, uy = Bp.y - cy, ul = Math.hypot(ux, uy) || 1, ex = Bp.x - ux / ul * 17, ey = Bp.y - uy / ul * 17;
      var sx0 = A.x - (A.x - cx) / (Math.hypot(A.x - cx, A.y - cy) || 1) * 16, sy0 = A.y - (A.y - cy) / (Math.hypot(A.x - cx, A.y - cy) || 1) * 16;
      return k.s('path', { class: cls, d: 'M' + sx0 + ',' + sy0 + ' Q' + cx + ',' + cy + ' ' + ex + ',' + ey, 'marker-end': 'url(#' + marker + ')' });
    }
    function draw(f) {
      svg.textContent = '';
      arrowDefs(k, svg, [[mid + 'f', 'p35-ah'], [mid + 'o', 'p35-ahp'], [mid + 'a', 'p35-aha']]);
      nodes.forEach(function (n, v) { if (v) svg.appendChild(k.s('path', { class: 'p35-edge', d: 'M' + pos[n.parent].x + ',' + pos[n.parent].y + ' L' + pos[v].x + ',' + pos[v].y })); });
      nodes.forEach(function (n, v) {
        if (v && n.fail) { var on = f.hop === v; svg.appendChild(curve(v, n.fail, 'p35-fail' + (on ? ' on' : ''), on ? mid + 'a' : mid + 'f', 34)); }
      });
      nodes.forEach(function (n, v) {
        if (n.out > 0) { var on = f.walk && f.walk.indexOf(v) >= 0; svg.appendChild(curve(v, n.out, 'p35-outl' + (on ? ' on' : ''), on ? mid + 'a' : mid + 'o', -30)); }
      });
      nodes.forEach(function (n, v) {
        var st = v === f.cur ? ' s-active' : (f.rep && f.rep.indexOf(v) >= 0) ? ' s-path' : v === f.prev ? ' s-compare' : '';
        var g = k.s('g', { class: 'g-node' + st, transform: 'translate(' + pos[v].x + ',' + pos[v].y + ')' }, k.s('circle', { r: 14 }), k.s('text', { text: v ? n.ch : '•' }));
        svg.appendChild(g);
        if (n.word >= 0) svg.appendChild(k.s('circle', { class: 'p35-term', cx: pos[v].x, cy: pos[v].y, r: 18 }));
      });
      row.set(text, function (p) {
        if (p === f.i && !f.end) return 'active';
        var cov = f.matches.some(function (m) { return p >= m.s && p <= m.e; });
        var now = f.rep && f.matches.some(function (m, mi) { return mi >= f.matches.length - f.rep.length && p >= m.s && p <= m.e; });
        return now ? 'path' : cov ? 'hit' : f.i != null && p < f.i ? 'read' : null;
      });
      found.textContent = '';
      f.matches.forEach(function (m) { found.appendChild(k.h('span', { class: 'p35-op m', text: m.p + ' @ ' + m.s + '–' + m.e })); });
      vars.set(f.vars);
    }
    rebuild();
  });

  /* ==================================================================
     6. Catastrophic backtracking: a step counter you can blow up
     ================================================================== */
  DSA.viz('p35-redos', function (body, k) {
    css();
    var pat = '(a+)+b', n = 12, tail = '!', CAP = 1000000, NMAX = 30, prog = null;
    var segP = k.seg([['(a+)+b', '(a+)+b'], ['(a|aa)+b', '(a|aa)+b'], ['a*a*a*b', 'a*a*a*b'], ['(.*a){8}', '(.*a){8}'], ['a+b', 'a+b']], pat, function (v) { pat = v; rebuild(); }, { name: 'Pattern',
      help: 'The regex both engines run. The first four can split a run of a\'s in many ways (a repeat inside a repeat, overlapping choices, stars side by side), so the red backtracking line climbs steeply. <b>a+b</b> has only one way, so both lines stay low and straight.' });
    var sN = k.slider({ label: 'number of a\'s n =', name: 'n', min: 1, max: NMAX, value: n, width: 170, on: function (v) { n = v; render(); },
      help: 'How many a\'s come before the last character. With <code>(a+)+b</code> each extra a roughly doubles the backtracking steps, until it gives up at a million; the green NFA line grows by a fixed amount per a, because it tracks every possible position at once.' });
    body.appendChild(k.tools(segP));
    body.appendChild(k.tools(sN, k.seg([['!', 'text ends in !'], ['b', 'text ends in b']], tail, function (v) { tail = v; rebuild(); }, { name: 'Last character',
      help: 'With <b>!</b> the text almost matches and then fails, so the backtracker must try every split before it can say no. With <b>b</b> the first three patterns match, the backtracker\'s first guess succeeds, and the red line falls to the green one or below: the danger is the input that fails. <code>(.*a){8}</code> stays slow either way, because it never needs the last character.' })));
    var err = k.h('div', { class: 'p35-err' });
    body.appendChild(err);
    var W = 440, H = 250, X0 = 52, X1 = 428, Y0 = 18, Y1 = 206;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Steps taken by a backtracking matcher and by an NFA simulation, against input length' });
    var mB = meter(k, 'backtracking: steps (log scale)', 'var(--v-bad)'), mN = meter(k, 'Thompson NFA: steps (log scale)', 'var(--v-done)');
    var vars = k.vars(), out = note(k), codeBox = k.h('div');
    body.appendChild(k.stage(svg));
    body.appendChild(k.h('div', { class: 'p35-meters' }, mB.el, mN.el));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.h('div', { class: 'p35-lab', text: 'the compiled program both engines run' }));
    body.appendChild(codeBox);
    body.appendChild(k.legend([['bad', 'backtracking (java.util.regex style, no shortcuts)'], ['done', 'Thompson NFA simulation (RE2 style)']]));
    var series = [];
    function ly(v) { return Y1 - Math.log10(Math.max(1, v)) / 6 * (Y1 - Y0); }
    function lx(i) { return X0 + (i - 1) / (NMAX - 1) * (X1 - X0); }
    function rebuild() {
      try { prog = reCompile(reParse(pat)); err.textContent = ''; }
      catch (e) { prog = null; err.textContent = e.message; return; }
            series = []; var capped = false;
      for (var i = 1; i <= NMAX; i++) {
        var t = 'a'.repeat(i) + tail;
        var bt = capped ? { steps: CAP, result: null } : reBacktrack(prog, t, CAP);
        if (bt.result === null) capped = true;
        series.push({ n: i, bt: bt, nfa: reNfa(prog, t) });
      }
      codeBox.textContent = '';
      var lines = prog.map(function (ins, i) {
        return (i < 10 ? ' ' : '') + i + '  ' + (ins.op === 'char' ? 'char ' + ins.a : ins.op === 'split' ? 'split ' + ins.a + ', ' + ins.b + (ins.b === i + 1 || ins.a < i ? '' : '') : ins.op === 'jmp' ? 'jmp ' + ins.a : ins.op);
      });
      if (lines.length > 14) lines = lines.slice(0, 13).concat(['... ' + (prog.length - 13) + ' more']);
      codeBox.appendChild(k.code(lines.join('\n')).el);
      render();
    }
    function render() {
      if (!prog) return;
      var s = series[n - 1];
      svg.textContent = '';
      [1, 100, 10000, 1000000].forEach(function (v, i) {
        svg.appendChild(k.s('path', { class: 'p35-grid2', d: 'M' + X0 + ',' + ly(v) + ' H' + X1 }));
        svg.appendChild(k.s('text', { class: 'p35-txt', x: X0 - 6, y: ly(v) + 4, 'text-anchor': 'end', text: ['1', '100', '10k', '1M'][i] }));
      });
      svg.appendChild(k.s('path', { class: 'p35-axis', d: 'M' + X0 + ',' + Y0 + ' V' + Y1 + ' H' + X1 }));
      [1, 10, 20, 30].forEach(function (v) { svg.appendChild(k.s('text', { class: 'p35-txt', x: lx(v), y: Y1 + 16, 'text-anchor': 'middle', text: String(v) })); });
      svg.appendChild(k.s('text', { class: 'p35-txt', x: X1, y: Y1 + 34, 'text-anchor': 'end', text: 'n = number of a\'s in the text' }));
      svg.appendChild(k.s('text', { class: 'p35-txt', x: X0 + 4, y: Y0 - 4, text: 'steps' }));
      var dB = '', dN = '', capAt = null;
      series.forEach(function (p, i) {
        if (p.bt.result === null) { if (capAt == null) capAt = p.n; }
        else dB += (dB ? 'L' : 'M') + lx(p.n) + ',' + ly(p.bt.steps);
        dN += (i ? 'L' : 'M') + lx(p.n) + ',' + ly(p.nfa.steps);
      });
      svg.appendChild(k.s('path', { class: 'p35-cbt', d: dB }));
      svg.appendChild(k.s('path', { class: 'p35-cnfa', d: dN }));
      if (capAt != null) {
        svg.appendChild(k.s('path', { class: 'p35-cbt', 'stroke-dasharray': '4 4', d: 'M' + lx(capAt) + ',' + ly(CAP) + ' H' + X1 }));
        svg.appendChild(k.s('text', { class: 'p35-txt ink', x: Math.min(lx(capAt), X1 - 150), y: ly(CAP) - 8, text: 'gave up at 1,000,000 steps' }));
      }
      svg.appendChild(k.s('path', { d: 'M' + lx(n) + ',' + Y0 + ' V' + Y1, stroke: 'var(--v-active)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
      if (s.bt.result !== null) svg.appendChild(k.s('circle', { cx: lx(n), cy: ly(s.bt.steps), r: 5.5, fill: 'var(--v-bad)', stroke: 'var(--v-stage)', 'stroke-width': 1.5 }));
      svg.appendChild(k.s('circle', { cx: lx(n), cy: ly(s.nfa.steps), r: 5.5, fill: 'var(--v-done)', stroke: 'var(--v-stage)', 'stroke-width': 1.5 }));
      var capped = s.bt.result === null;
      mB.set(Math.log10(Math.max(1, s.bt.steps)) / 6 * 100, capped ? 'over 1,000,000' : commas(s.bt.steps));
      mN.set(Math.log10(Math.max(1, s.nfa.steps)) / 6 * 100, commas(s.nfa.steps));
      var prevS = n > 1 ? series[n - 2].bt : null;
      vars.set({ text: (n <= 12 ? 'a'.repeat(n) : 'a×' + n) + tail, 'matches?': s.nfa.result ? 'yes' : 'no', 'program size': prog.length + ' instructions', 'NFA limit (size × (n+2))': commas(prog.length * (n + 2)) });
      var grow = prevS && prevS.result !== null && !capped && prevS.steps > 0 ? s.bt.steps / prevS.steps : null;
      out.firstChild.innerHTML = capped
        ? 'The backtracker <b>gave up after a million steps</b> on a text of only ' + (n + 1) + ' characters. It must try every way of splitting the a\'s between the nested repeats before it can say "no match", and that number explodes. The NFA simulation answered in <b>' + commas(s.nfa.steps) + ' steps</b>, because it never visits the same instruction twice at one text position.'
        : 'Text of ' + (n + 1) + ' characters: backtracking took <b>' + commas(s.bt.steps) + ' steps</b>' + (grow && grow > 1.05 ? ', ' + grow.toFixed(grow < 10 ? 2 : 0) + ' times as many as with one a fewer' : '') + '; the NFA took <b>' + commas(s.nfa.steps) + '</b>. ' + (s.nfa.result ? 'The text matches, so the backtracker\'s first guesses succeed early. The danger is a text that almost matches and then fails.' : s.bt.steps > 50 * s.nfa.steps ? 'Drag n to the right: the red line climbs straight on a log scale, which means exponential or high-power growth.' : 'For this pattern both grow in a straight line with n. No two paths through the pattern can consume the same a, so there is nothing to retry.');
    }
    rebuild();
  });

  /* ==================================================================
     7. SimHash: near-duplicate fingerprints
     ================================================================== */
  DSA.viz('p35-simhash', function (body, k) {
    css();
    var S1 = 'Engineers restarted the payment service at noon after the database failover finished.';
    var S2 = 'Latency returned to normal within four minutes and no orders were lost during the incident.';
    var S3 = 'The team will publish a full review on Friday with the timeline, the root cause and the follow up work.';
    var BASE = [S1, S2, S3].join(' ');
    var PRE = {
      word: [BASE, BASE.replace('four minutes', 'five minutes')],
      order: [BASE, [S2, S1, S3].join(' ')],
      other: [BASE, 'The library opens a new reading room on the second floor next month. It has quiet desks, long tables for group work and shelves for the local history collection. Volunteers will run free tours every Saturday morning until the end of spring.']
    };
    var tA = PRE.word[0], tB = PRE.word[1], K = 3;
    var fA = k.input({ label: 'text A', value: tA, width: 260, on: function (v) { tA = v; render(); } });
    var fB = k.input({ label: 'text B', value: tB, width: 260, on: function (v) { tB = v; render(); } });
    body.appendChild(k.tools(k.seg([['word', 'One word changed'], ['order', 'Sentences swapped'], ['other', 'Unrelated text']], 'word', function (v) {
      tA = PRE[v][0]; tB = PRE[v][1]; fA.input.value = tA; fB.input.value = tB; render();
    }, { name: 'Example', help: 'Loads a pair of texts. <b>One word changed</b> and <b>Sentences swapped</b> keep almost all word pairs, so only a few bits flip (red) and they count as near-duplicates. <b>Unrelated text</b> shares almost no word pairs, so its bits vote independently and about half of the 64 differ (33 here). Each bit is a coin toss, so another unrelated pair could land anywhere from about 24 to 40.' })));
    var abRow = k.tools(fA, fB);
    k.explain('Text A and text B', 'Edit either text. Each changed word changes the two word pairs it belongs to, which moves a few bit votes; only bits whose vote was close flip. The texts count as near-duplicates when 3 bits or fewer differ.', abRow);
    body.appendChild(abRow);
    var W = 440, X0 = 44, BW = 6.0, svg = k.s('svg', { viewBox: '0 0 ' + W + ' 238', role: 'img', 'aria-label': 'Votes per bit for text A, then the 64-bit fingerprints of A and B and the bits that differ' });
    var vars = k.vars(), out = note(k);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'bit is 1'], [null, 'bit is 0'], ['bad', 'the two fingerprints differ here']]));
    function bx(i) { return X0 + i * BW; }
    function render() {
      var a = simhash(tA), b = simhash(tB), diff = 0, i;
      for (i = 0; i < 64; i++) if (a.bits[i] !== b.bits[i]) diff++;
      svg.textContent = '';
      svg.appendChild(k.s('text', { class: 'p35-txt ink', x: 4, y: 14, text: 'Votes from text A\'s ' + a.features.length + ' word pairs, one bar per bit' }));
      var mx = Math.max.apply(null, a.votes.map(Math.abs).concat([1])), mid = 70;
      svg.appendChild(k.s('path', { class: 'p35-axis', d: 'M' + X0 + ',' + mid + ' H' + bx(64) }));
      a.votes.forEach(function (v, j) { var hgt = Math.abs(v) / mx * 44; svg.appendChild(k.s('rect', { class: 'p35-vote' + (v > 0 ? '' : ' neg'), x: bx(j) + 0.5, y: v > 0 ? mid - hgt : mid, width: BW - 1, height: Math.max(0.5, hgt) })); });
      svg.appendChild(k.s('text', { class: 'p35-txt', x: 4, y: mid - 30, text: '+' }));
      svg.appendChild(k.s('text', { class: 'p35-txt', x: 4, y: mid + 38, text: '−' }));
      function bits(y, arr, label, cls) {
        svg.appendChild(k.s('text', { class: 'p35-txt ink', x: 4, y: y + 12, text: label }));
        arr.forEach(function (v, j) { svg.appendChild(k.s('rect', { class: 'p35-bit' + cls(v, j), x: bx(j) + 0.4, y: y, width: BW - 0.8, height: 16, rx: 1.5 })); });
      }
      svg.appendChild(k.s('text', { class: 'p35-txt ink', x: 4, y: 140, text: 'Fingerprints: a bit is 1 where the votes were positive' }));
      bits(150, a.bits, 'A', function (v) { return v ? ' on' : ''; });
      bits(172, b.bits, 'B', function (v) { return v ? ' on' : ''; });
      bits(202, a.bits, 'XOR', function (v, j) { return v !== b.bits[j] ? ' bad' : ''; });
      svg.appendChild(k.s('text', { class: 'p35-txt', x: X0, y: 234, text: 'bit 0' }));
      svg.appendChild(k.s('text', { class: 'p35-txt', x: bx(64), y: 234, 'text-anchor': 'end', text: 'bit 63' }));
      var sa = {}, inter = 0, uni = 0;
      a.features.forEach(function (f) { sa[f] = 1; uni++; });
      b.features.forEach(function (f) { if (sa[f]) inter++; else uni++; });
      var jac = uni ? inter / uni : 1;
      vars.set({ 'bits that differ': diff + ' of 64', 'shared word pairs (Jaccard)': jac.toFixed(2), verdict: diff <= K ? 'near-duplicate' : 'different' });
      out.firstChild.innerHTML = 'Each word pair of a text is hashed to 64 bits, and it votes +1 on every bit where its hash has a 1 and −1 where it has a 0. A fingerprint bit is 1 where the total is positive. ' +
        (diff <= K ? '<b>' + diff + ' bit' + (diff === 1 ? '' : 's') + ' differ</b>: the texts share ' + Math.round(jac * 100) + '% of their word pairs, so most votes are the same and only bits with a close vote flipped. Within the threshold of ' + K + ', this counts as a near-duplicate.'
          : '<b>' + diff + ' bits differ</b> (unrelated texts land near 32, half of 64). The texts share ' + Math.round(jac * 100) + '% of their word pairs. Above the threshold of ' + K + ', they count as different documents.');
    }
    render();
  });

  if (typeof module === 'object' && module.exports) module.exports = { myers: myers, patience: patience, weak: weak, cdcCuts: cdcCuts, acBuild: acBuild, acGoto: acGoto, reParse: reParse, reCompile: reCompile, reBacktrack: reBacktrack, reNfa: reNfa, simhash: simhash };
})();
