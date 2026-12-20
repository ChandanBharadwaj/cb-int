/* ============================================================
   DSA Runbook — viz kit
   A toolbox, not a template. Each widget decides its own picture;
   the kit supplies a frame player, a few well-made primitives
   (tape, bars, graph, tree, grid, code panel, variable chips) and
   input controls. Full guide: tools/AUTHORING.md.

   Page:    <figure class="viz" data-viz="merge" data-title="Merge two sorted halves"
                    data-hint="optional one-line instruction"></figure>
   Widget:  DSA.viz('merge', function (body, k) { ... });
   ============================================================ */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var registry = {};
  var uid = 0;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- element helpers ---------- */
  function fill(node, attrs, kids, svg) {
    if (attrs) Object.keys(attrs).forEach(function (a) {
      var v = attrs[a];
      if (v == null || v === false) return;
      if (a === 'class') node.setAttribute('class', v);
      else if (a === 'text') node.textContent = v;
      else if (a === 'html') node.innerHTML = v;
      else if (a === 'style' && typeof v === 'object') Object.keys(v).forEach(function (p) {
        if (p.slice(0, 2) === '--') node.style.setProperty(p, v[p]); else node.style[p] = v[p];
      });
      else if (a.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(a.slice(2), v);
      else node.setAttribute(a, v);
    });
    (kids || []).forEach(function add(c) {
      if (c == null || c === false) return;
      if (Array.isArray(c)) return c.forEach(add);
      node.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
    });
    return node;
  }
  function isAttrs(x) { return x && typeof x === 'object' && !x.nodeType && !Array.isArray(x); }
  function h(tag, attrs) {
    var kids = [].slice.call(arguments, isAttrs(attrs) ? 2 : 1);
    return fill(document.createElement(tag), isAttrs(attrs) ? attrs : null, kids);
  }
  function s(tag, attrs) {
    var kids = [].slice.call(arguments, isAttrs(attrs) ? 2 : 1);
    return fill(document.createElementNS(NS, tag), isAttrs(attrs) ? attrs : null, kids);
  }
  function setState(el, base, st) { el.setAttribute('class', base + (st ? ' ' + String(st).split(/\s+/).map(function (x) { return 's-' + x; }).join(' ') : '')); }
  function clone(x) { return typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  var ICON = {
    play: '<svg viewBox="0 0 16 16"><path d="M4 2.5v11l9-5.5z"/></svg>',
    pause: '<svg viewBox="0 0 16 16"><path d="M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z"/></svg>',
    prev: '<svg viewBox="0 0 16 16"><path d="M11 2.5v11L4 8z"/></svg>',
    next: '<svg viewBox="0 0 16 16"><path d="M5 2.5v11L12 8z"/></svg>',
    reset: '<svg viewBox="0 0 16 16"><path d="M8 3a5 5 0 1 1-4.6 3H1.8A6.5 6.5 0 1 0 8 1.5V0L4.5 2.6 8 5.2z"/></svg>'
  };

  /* ---------- per-figure kit ---------- */
  function makeKit(fig, body) {
    var k = { h: h, s: s, clone: clone, esc: esc, reduced: reduced, fig: fig };
    var visible = true, loops = [], players = [];

    k.css = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
    k.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    k.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

    /* seeded random so a widget shows the same thing on every visit */
    k.rng = function (seed) {
      var t = (seed || 1) >>> 0;
      return function () { t += 0x6D2B79F5; var r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
    };
    k.randInts = function (n, lo, hi, rnd) { rnd = rnd || Math.random; var a = []; for (var i = 0; i < n; i++) a.push(lo + Math.floor(rnd() * (hi - lo + 1))); return a; };
    /* "5, 2 9" -> [5,2,9]; null when the text is not a valid list */
    k.ints = function (str, o) {
      o = o || {};
      var parts = String(str).split(/[\s,]+/).filter(Boolean);
      if (parts.length < (o.minLen || 1) || parts.length > (o.maxLen || 12)) return null;
      var out = [];
      for (var i = 0; i < parts.length; i++) {
        if (!/^-?\d+$/.test(parts[i])) return null;
        var v = +parts[i];
        if (v < (o.min == null ? -99 : o.min) || v > (o.max == null ? 99 : o.max)) return null;
        out.push(v);
      }
      return out;
    };

    /* ---------- layout ---------- */
    k.stage = function () { return fill(h('div', { class: 'viz-stage' }), null, [].slice.call(arguments)); };
    k.row = function () { return fill(h('div', { class: 'viz-row' }), null, [].slice.call(arguments)); };
    k.split = function (a, b) { return h('div', { class: 'viz-split' }, a, b); };
    k.label = function (t) { return h('div', { class: 'viz-label', text: t }); };
    k.legend = function (items) {
      return h('div', { class: 'viz-legend' }, items.map(function (it) {
        return h('span', h('i', { class: it[0] ? 's-' + it[0] : '' }), it[1]);
      }));
    };

    /* ---------- controls ---------- */
    /* Every reader-facing control carries a `help` text: what it changes, what to
       watch, and why that happens. The kit lists them under the widget in
       "What the controls do". k.explain(name, text) adds an entry for a custom control. */
    k._guide = [];
    k.explain = function (name, text, el) { if (!text) return; if (!k._guide.some(function (g) { return g[0] === String(name); })) k._guide.push([String(name), text]); if (el && el.setAttribute) el.setAttribute('data-help', ''); };
    k.tools = function () { return fill(h('div', { class: 'viz-tools' }), null, [].slice.call(arguments)); };
    k.button = function (label, fn, cls, help) {
      var b = h('button', { type: 'button', class: 'viz-btn' + (cls ? ' ' + cls : ''), onclick: fn, html: label });
      if (help) k.explain(b.textContent.trim(), help, b);
      return b;
    };
    k.input = function (o) {
      var inp = h('input', { type: 'text', value: o.value == null ? '' : o.value, placeholder: o.placeholder, spellcheck: 'false', autocomplete: 'off', 'aria-label': o.label });
      var fire = function () { o.on && o.on(inp.value, inp); };
      inp.addEventListener('change', fire);
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { inp.blur(); } });
      var f = h('label', { class: 'viz-field', style: { flex: o.grow === false ? '0 0 auto' : '1 1 ' + (o.width || 160) + 'px' } }, o.label, inp);
      k.explain(o.name || o.label, o.help, f);
      f.input = inp;
      f.bad = function (yes) { inp.style.borderColor = yes ? 'var(--red)' : ''; };
      return f;
    };
    k.slider = function (o) {
      var fmt = o.fmt || function (v) { return v; };
      var val = h('span', { class: 'val', text: fmt(o.value) });
      var inp = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value, 'aria-label': o.label });
      inp.addEventListener('input', function () { val.textContent = fmt(+inp.value); o.on && o.on(+inp.value); });
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); });
      var f = h('label', { class: 'viz-field', style: { flex: '1 1 ' + (o.width || 150) + 'px' } }, h('span', o.label + ' ', val), inp);
      k.explain(o.name || String(o.label).replace(/\s*[=:]\s*$/, ''), o.help, f);
      f.input = inp;
      f.set = function (v) { inp.value = v; val.textContent = fmt(+v); };
      return f;
    };
    /* opt: { name, help } — name defaults to the option labels joined with " / " */
    k.seg = function (options, value, on, opt) {
      var wrap = h('div', { class: 'viz-seg', role: 'group' });
      if (opt && opt.help) k.explain(opt.name || options.map(function (op) { return Array.isArray(op) ? op[1] : op; }).join(' / '), opt.help, wrap);
      options.forEach(function (op) {
        var v = Array.isArray(op) ? op[0] : op, label = Array.isArray(op) ? op[1] : op;
        var b = h('button', { type: 'button', text: label, class: v === value ? 'on' : '' });
        b.addEventListener('click', function () {
          [].forEach.call(wrap.children, function (c) { c.classList.remove('on'); });
          b.classList.add('on'); wrap.value = v; on && on(v);
        });
        wrap.appendChild(b);
      });
      wrap.value = value;
      /* set(v): select a button from code, without firing `on` */
      wrap.set = function (v) { [].forEach.call(wrap.children, function (c, i) { var ov = Array.isArray(options[i]) ? options[i][0] : options[i]; c.classList.toggle('on', ov === v); }); wrap.value = v; };
      return wrap;
    };

    /* ---------- variable chips ---------- */
    /* k.vars({ flash: false }) turns the change flash off, e.g. for live simulations */
    k.vars = function (opt) {
      var el = h('div', { class: 'vars' }), chips = {}, last = {}, flash = !(opt && opt.flash === false);
      return {
        el: el,
        set: function (obj) {
          Object.keys(chips).forEach(function (name) { if (!(name in obj)) { chips[name].remove(); delete chips[name]; delete last[name]; } });
          Object.keys(obj).forEach(function (name) {
            var v = String(obj[name]);
            if (!chips[name]) { chips[name] = h('span', { class: 'var' }, name, h('b')); el.appendChild(chips[name]); }
            if (last[name] !== v) {
              chips[name].lastChild.textContent = v;
              if (last[name] !== undefined && flash && !reduced) { chips[name].classList.remove('flash'); void chips[name].offsetWidth; chips[name].classList.add('flash'); }
              last[name] = v;
            }
          });
        }
      };
    };

    /* ---------- code panel with a moving marker ---------- */
    k.code = function (src) {
      var lines = String(src).replace(/^\n+|\s+$/g, '').split('\n');
      var hl = window.DSAHighlight || esc;
      var el = h('div', { class: 'codepanel' }, lines.map(function (ln) { return h('div', { html: hl(ln) || ' ' }); }));
      return {
        el: el,
        /* 1-based line number, an array of them, or null */
        line: function (n) {
          var on = n == null ? [] : [].concat(n);
          [].forEach.call(el.children, function (d, i) { d.classList.toggle('on', on.indexOf(i + 1) !== -1); });
        }
      };
    };

    /* ---------- tape: an array as cells (or bars) that glide when they move ----------
       o: { n, name, index (default true), ptrs: false to drop the pointer row, bars, max, ptrRows (default 1) }
       set({ items, cls, ptrs, win })
         items  [v, ...] or [{ id, v, label }]  array order = position; give ids so a
                swapped item glides to its new slot instead of just changing text
         cls    by position: ['active', null, 'done dim'] or { 2: 'active' }
                states: active compare done frontier path bad dim lift gone
         ptrs   { i: 3, j: { at: 5, color: 'var(--v-done)' } }  off-range hides it
         win    [from, to] inclusive bracket, or null                              */
    k.tape = function (o) {
      o = o || {};
      var cellsEl = h('div', { class: 'tape-cells' });
      var win = h('div', { class: 'tape-win off' });
      var idx = h('div', { class: 'tape-idx' });
      var ptrsEl = h('div', { class: 'tape-ptrs' });
      var track = h('div', { class: 'tape-track' }, cellsEl, o.index === false ? null : idx, o.ptrs === false ? null : ptrsEl);
      cellsEl.appendChild(win);
      var el = h('div', { class: 'tape' + (o.bars ? ' bars' : '') }, o.name ? h('div', { class: 'tape-name', text: o.name }) : null, track);
      var cells = {}, ptrs = {}, nNow = -1;
      ptrsEl.style.height = (22 * (o.ptrRows || 1) + 16) + 'px';
      function setN(n) {
        if (n === nNow) return; nNow = n;
        el.style.setProperty('--n', Math.max(n, o.minN || 1));
        idx.textContent = '';
        for (var i = 0; i < n; i++) idx.appendChild(h('span', { text: (o.indexFrom || 0) + i }));
      }
      var api = {
        el: el,
        set: function (st) {
          var items = (st.items || []).map(function (it, i) { return (it && typeof it === 'object') ? it : { id: 'p' + i, v: it }; });
          setN(o.n || items.length);
          var max = o.max || Math.max.apply(null, items.map(function (it) { return typeof it.v === 'number' ? Math.abs(it.v) : 1; }).concat([1]));
          var seen = {};
          items.forEach(function (it, p) {
            var id = it.id == null ? 'p' + p : it.id; seen[id] = 1;
            var c = cells[id];
            if (!c) { c = cells[id] = h('div', { class: 'tape-cell' }, h('div')); c.style.setProperty('--p', p); cellsEl.appendChild(c); }
            c.style.setProperty('--p', p);
            var txt = it.label != null ? it.label : (it.v == null ? '' : it.v);
            if (c.firstChild.textContent !== String(txt)) c.firstChild.textContent = txt;
            if (o.bars) c.style.setProperty('--h', Math.max(12, Math.round(Math.abs(it.v) / max * 100)) + '%');
            var cl = st.cls ? (Array.isArray(st.cls) ? st.cls[p] : st.cls[p]) : null;
            setState(c, 'tape-cell', cl);
          });
          Object.keys(cells).forEach(function (id) { if (!seen[id]) { cells[id].remove(); delete cells[id]; } });

          if (st.win && st.win[1] >= st.win[0]) {
            win.classList.remove('off');
            win.style.setProperty('--a', st.win[0]); win.style.setProperty('--w', st.win[1] - st.win[0] + 1);
          } else win.classList.add('off');

          var want = st.ptrs || {}, at = {};
          function hide(pe) { pe.classList.add('off'); pe.style.setProperty('--p', 0); } // park hidden pointers inside the tape
          Object.keys(ptrs).forEach(function (name) { if (!(name in want)) hide(ptrs[name]); });
          Object.keys(want).forEach(function (name) {
            var spec = want[name], pos = (spec && typeof spec === 'object') ? spec.at : spec;
            var pe = ptrs[name];
            if (!pe) { pe = ptrs[name] = h('div', { class: 'tape-ptr', text: name }); ptrsEl.appendChild(pe); }
            if (pos == null || pos < 0 || pos >= nNow) { hide(pe); return; }
            pe.classList.remove('off');
            pe.style.setProperty('--p', pos);
            pe.style.setProperty('--dy', ((at[pos] = (at[pos] || 0) + 1) - 1) * 22 + 'px');
            if (spec && spec.color) pe.style.setProperty('--pc', spec.color); else pe.style.removeProperty('--pc');
          });
          var rows = Math.max.apply(null, Object.keys(at).map(function (p) { return at[p]; }).concat([o.ptrRows || 1]));
          ptrsEl.style.height = (22 * rows + 16) + 'px';
        }
      };
      return api;
    };
    k.bars = function (o) { o = o || {}; o.bars = true; return k.tape(o); };

    /* ---------- graph (also draws trees) ----------
       o: { w, h, nodes: [{ id, x, y, label }], edges: [[a, b, weight?]], directed, r (node radius) }
       set({ node: { A: 'active' }, edge: { 'A-B': 'done' }, badge: { A: '7' }, label: { A: 'x' }, pulse: ['A-B'] })
       reshape({ nodes, edges })  move/add/remove nodes (they glide), redraw edges
       onNode(fn)                 fn(id) when a node is clicked                         */
    k.graph = function (o) {
      var r = o.r || 20, mid = 'ar' + (++uid);
      var svg = s('svg', { viewBox: '0 0 ' + o.w + ' ' + o.h, role: 'img', 'aria-label': o.label || 'diagram' },
        s('defs', s('marker', { id: mid, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 10, markerHeight: 10, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' },
          s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'g-arrow' }))));
      var gE = s('g'), gN = s('g'), gB = s('g');
      svg.appendChild(gE); svg.appendChild(gN); svg.appendChild(gB);
      var N = {}, E = {}, pos = {}, click = null, directed = !!o.directed;
      function ekey(a, b) { return E[a + '-' + b] ? a + '-' + b : (!directed && E[b + '-' + a] ? b + '-' + a : null); }
      function place(e) {
        var A = pos[e.a], B = pos[e.b]; if (!A || !B) return;
        var dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
        var x1 = A.x + ux * r, y1 = A.y + uy * r, x2 = B.x - ux * (r + (directed ? 3 : 0)), y2 = B.y - uy * (r + (directed ? 3 : 0));
        var c = e.curve || 0, mx = (x1 + x2) / 2 - uy * c, my = (y1 + y2) / 2 + ux * c;
        e.line.setAttribute('d', c ? 'M' + x1 + ',' + y1 + ' Q' + mx + ',' + my + ' ' + x2 + ',' + y2 : 'M' + x1 + ',' + y1 + ' L' + x2 + ',' + y2);
        if (e.wt) { e.wt.setAttribute('x', (x1 + x2) / 2 - uy * (c / 2 + (c ? 0 : 11))); e.wt.setAttribute('y', (y1 + y2) / 2 + ux * (c / 2 + (c ? 0 : 11))); }
      }
      function build(nodes, edges) {
        var seen = {};
        nodes.forEach(function (n) {
          seen[n.id] = 1; pos[n.id] = { x: n.x, y: n.y };
          var g = N[n.id];
          if (!g) {
            var txt = s('text', { text: n.label == null ? n.id : n.label });
            g = N[n.id] = s('g', { class: 'g-node' }, s('circle', { r: n.r || r }), txt);
            g.txt = txt; g.style.transition = reduced ? 'none' : 'transform .45s cubic-bezier(.3,1.1,.4,1), opacity .3s';
            g.addEventListener('click', function () { click && click(n.id); });
            gN.appendChild(g);
          } else if (n.label != null) g.txt.textContent = n.label;
          g.style.transform = 'translate(' + n.x + 'px,' + n.y + 'px)';
        });
        Object.keys(N).forEach(function (id) { if (!seen[id]) { N[id].remove(); delete N[id]; delete pos[id]; } });
        gE.textContent = ''; E = {};
        edges.forEach(function (ed) {
          var e = Array.isArray(ed) ? { a: ed[0], b: ed[1], w: ed[2], curve: ed[3] } : ed;
          e.line = s('path', { class: 'g-edge', 'marker-end': directed ? 'url(#' + mid + ')' : null });
          gE.appendChild(e.line);
          if (e.w != null) { e.wt = s('text', { class: 'g-wt', text: e.w }); gE.appendChild(e.wt); }
          E[e.a + '-' + e.b] = e; place(e);
        });
      }
      build(o.nodes, o.edges || []);
      var badges = {};
      return {
        el: svg, pos: pos,
        onNode: function (fn) { click = fn; Object.keys(N).forEach(function (id) { N[id].classList.add('click'); }); },
        reshape: function (g) { build(g.nodes, g.edges || []); },
        set: function (st) {
          st = st || {};
          var ns = st.node || {}, es = st.edge || {}, ps = st.pulse || [], lb = st.label || {}, bd = st.badge || {};
          Object.keys(N).forEach(function (id) {
            setState(N[id], 'g-node' + (click ? ' click' : ''), ns[id]);
            if (id in lb) N[id].txt.textContent = lb[id];
          });
          var est = {};
          Object.keys(es).forEach(function (key) { var p = key.split('-'), kk = ekey(p[0], p[1]); if (kk) est[kk] = es[key]; });
          var pl = {};
          ps.forEach(function (key) { var p = key.split('-'), kk = ekey(p[0], p[1]); if (kk) pl[kk] = 1; });
          Object.keys(E).forEach(function (kk) { setState(E[kk].line, 'g-edge' + (pl[kk] && !reduced ? ' pulse' : ''), est[kk]); });
          Object.keys(badges).forEach(function (id) { if (!(id in bd) || !pos[id]) { badges[id].remove(); delete badges[id]; } });
          Object.keys(bd).forEach(function (id) {
            if (!pos[id]) return;
            var b = badges[id], t = String(bd[id]), w = Math.max(22, t.length * 7.4 + 10);
            if (!b) { b = badges[id] = s('g', { class: 'g-badge' }, s('rect', { height: 18, rx: 9 }), s('text', { y: 9 })); gB.appendChild(b); }
            b.firstChild.setAttribute('width', w); b.firstChild.setAttribute('x', -w / 2);
            b.lastChild.textContent = t;
            b.setAttribute('transform', 'translate(' + pos[id].x + ',' + (pos[id].y - r - 15) + ')');
          });
        }
      };
    };

    /* Tidy layout for a binary tree.
       spec: level-order array ([5,3,8,null,4]; node ids are array indexes, so heap math works)
             or nested { v, id?, l, r }.
       returns { nodes, edges, w, h } ready for k.graph / graph.reshape                       */
    k.treeLayout = function (spec, o) {
      o = o || {};
      var dx = o.dx || 46, dy = o.dy || 62, pad = o.pad || 30, nodes = [], edges = [], col = 0, depthMax = 0;
      function fromArr(i) { return (i < spec.length && spec[i] != null) ? { id: String(i), v: spec[i], l: fromArr(2 * i + 1), r: fromArr(2 * i + 2) } : null; }
      var root = Array.isArray(spec) ? fromArr(0) : spec, auto = 0;
      (function walk(n, d, parent) {
        if (!n) return;
        if (n.id == null) n.id = 'n' + (auto++);
        walk(n.l, d + 1, n);
        nodes.push({ id: String(n.id), label: n.label != null ? n.label : n.v, x: pad + col++ * dx, y: pad + d * dy });
        depthMax = Math.max(depthMax, d);
        if (parent) edges.push([String(parent.id), String(n.id)]);
        walk(n.r, d + 1, n);
      })(root, 0, null);
      return { nodes: nodes, edges: edges, w: Math.max(o.minW || 0, pad * 2 + Math.max(0, col - 1) * dx), h: pad * 2 + depthMax * dy };
    };
    k.tree = function (spec, o) {
      var L = k.treeLayout(spec, o);
      return k.graph({ w: L.w, h: L.h, nodes: L.nodes, edges: L.edges, r: (o && o.r) || 18, directed: false });
    };

    /* ---------- grid: DP tables, matrices, boards ----------
       o: { rows, cols, rowHead: [], colHead: [], corner }
       set({ v: [[...]] | fn(r, c), cls: { 'r,c': 'active' } | fn(r, c) })
       states as tape, plus: empty (not filled yet), wall                               */
    k.grid = function (o) {
      var tb = h('table', { class: 'vgrid' + (o.cls ? ' ' + o.cls : '') }), cells = [];
      if (o.colHead) tb.appendChild(h('tr', o.rowHead ? h('th', { text: o.corner || '' }) : null, o.colHead.map(function (t) { return h('th', { text: t }); })));
      for (var r0 = 0; r0 < o.rows; r0++) {
        var tr = h('tr', o.rowHead ? h('th', { text: o.rowHead[r0] == null ? '' : o.rowHead[r0] }) : null); cells.push([]);
        for (var c0 = 0; c0 < o.cols; c0++) {
          var d = h('div'), td = h('td', d);
          (function (rr, cc) { td.addEventListener('click', function () { api.click && api.click(rr, cc); }); })(r0, c0);
          tr.appendChild(td); cells[r0].push(d);
        }
        tb.appendChild(tr);
      }
      var api = {
        el: h('div', { style: { overflowX: 'auto' } }, tb), cells: cells, click: null,
        set: function (st) {
          for (var r1 = 0; r1 < o.rows; r1++) for (var c1 = 0; c1 < o.cols; c1++) {
            var v = typeof st.v === 'function' ? st.v(r1, c1) : (st.v && st.v[r1] ? st.v[r1][c1] : null);
            var cl = typeof st.cls === 'function' ? st.cls(r1, c1) : (st.cls ? st.cls[r1 + ',' + c1] : null);
            var d1 = cells[r1][c1], t = v == null ? '' : String(v);
            if (d1.textContent !== t) d1.textContent = t;
            if (v == null && !cl) cl = 'empty';
            setState(d1, '', cl);
          }
        }
      };
      return api;
    };

    /* ---------- frame player ----------
       k.player({ frames, draw(frame, i, frames, say), interval, autoplay })
       A frame is any object; frame.note (HTML) becomes the caption.
       Or call say(html) inside draw to write the caption from what draw computed;
       it wins over frame.note.
       Build frames by running the real algorithm and pushing a snapshot per step.
       Returns { set(frames), go(i), i }.                                              */
    k.player = function (o) {
      var frames = o.frames || [], i = 0, timer = null, speed = 1;
      var note = h('div', { class: 'viz-note', 'aria-live': 'polite' }, h('div'));
      var bPlay = k.button('', toggle, 'primary');
      var bPrev = k.button(ICON.prev, function () { stop(); go(i - 1); }); bPrev.setAttribute('aria-label', 'Step back');
      var bNext = k.button(ICON.next, function () { stop(); go(i + 1); }); bNext.setAttribute('aria-label', 'Step forward');
      var bReset = k.button(ICON.reset, function () { stop(); go(0); }); bReset.setAttribute('aria-label', 'Restart');
      var bSpeed = k.button('1×', function () { speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; bSpeed.textContent = speed + '×'; if (timer) { stop(); play(); } });
      bSpeed.setAttribute('aria-label', 'Playback speed');
      var scrub = h('input', { type: 'range', class: 'viz-scrub', min: 0, max: 0, step: 1, value: 0, 'aria-label': 'Scrub through the steps' });
      scrub.addEventListener('input', function () { stop(); go(+scrub.value); });
      scrub.addEventListener('keydown', function (e) { e.stopPropagation(); });
      var count = h('span', { class: 'viz-count' });
      var bar = h('div', { class: 'viz-bar' }, bPlay, bPrev, bNext, bReset, scrub, bSpeed, count);
      body.appendChild(note); fig.appendChild(bar);

      function label() { bPlay.innerHTML = timer ? ICON.pause + 'Pause' : (i >= frames.length - 1 && frames.length > 1 ? ICON.reset + 'Replay' : ICON.play + 'Play'); }
      function go(n) {
        if (!frames.length) return;
        i = Math.max(0, Math.min(frames.length - 1, n));
        var f = frames[i];
        var said = null;
        try { o.draw(f, i, frames, function (html) { said = html; }); } catch (err) { console.error('viz "' + fig.dataset.viz + '" draw failed at frame ' + i, err); }
        note.firstChild.innerHTML = said != null ? said : (f && f.note) || '';
        scrub.max = Math.max(0, frames.length - 1); scrub.value = i;
        count.textContent = (i + 1) + ' / ' + frames.length;
        bPrev.disabled = i === 0; bNext.disabled = i >= frames.length - 1;
        label(); api.i = i;
      }
      function stop() { if (timer) { clearInterval(timer); timer = null; } label(); }
      function play() {
        if (i >= frames.length - 1) go(0);
        timer = setInterval(function () { if (i >= frames.length - 1) stop(); else go(i + 1); }, (o.interval || 1100) / speed);
        label();
      }
      function toggle() { if (timer) stop(); else play(); }
      var api = {
        i: 0, note: note, bar: bar,
        set: function (fr) { stop(); frames = fr || []; go(0); },
        go: function (n) { stop(); go(n); },
        play: play, stop: stop, toggle: toggle,
        step: function (d) { stop(); go(i + d); },
        get length() { return frames.length; }
      };
      players.push(api);
      go(0);
      if (o.autoplay && !reduced) setTimeout(function () { if (visible && !timer) play(); }, 500);
      return api;
    };

    /* ---------- continuous simulations ----------
       k.loop(fn(dtMs, tMs)) runs every animation frame while the figure is on screen.
       Returns { stop(), start() }.                                                    */
    k.loop = function (fn) {
      var on = true, raf = 0, last = 0, t = 0;
      function tick(now) {
        raf = 0;
        if (!on || !visible) return;
        var dt = last ? Math.min(100, now - last) : 16; last = now; t += dt;
        fn(dt, t);
        raf = requestAnimationFrame(tick);
      }
      var L = { start: function () { on = true; last = 0; if (!raf && visible) raf = requestAnimationFrame(tick); }, stop: function () { on = false; }, wake: function () { last = 0; if (on && !raf) raf = requestAnimationFrame(tick); } };
      loops.push(L); L.start();
      return L;
    };

    k._visible = function (v) {
      visible = v;
      if (v) loops.forEach(function (L) { L.wake(); });
      else players.forEach(function (p) { p.stop(); });
    };
    k._key = function (e) {
      var p = players[0]; if (!p) return;
      if (e.key === 'ArrowRight') { p.step(1); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { p.step(-1); e.preventDefault(); }
      else if (e.key === ' ') { p.toggle(); e.preventDefault(); }
      else if (e.key === 'Home') { p.go(0); e.preventDefault(); }
    };
    return k;
  }

  /* ---------- mounting ---------- */
  function mount(fig) {
    if (fig.dataset.ready) return;
    var fn = registry[fig.dataset.viz];
    if (!fn) return;
    fig.dataset.ready = '1';
    fig.tabIndex = 0;
    var head = h('div', { class: 'viz-head' },
      h('span', { class: 'viz-title', text: fig.dataset.title || '' }),
      h('span', { class: 'viz-tag', text: fig.dataset.tag || 'interactive' }),
      fig.dataset.hint ? h('div', { class: 'viz-hint', text: fig.dataset.hint }) : null);
    var body = h('div', { class: 'viz-body' });
    fig.textContent = '';
    fig.appendChild(head); fig.appendChild(body);
    var kit = makeKit(fig, body);
    try { fn(body, kit); }
    catch (err) {
      fig.dataset.ready = 'error';
      body.appendChild(h('p', { class: 'muted small', text: 'This visual failed to load.' }));
      console.error('viz "' + fig.dataset.viz + '" failed', err);
    }
    if (kit._guide.length) {
      body.appendChild(h('details', { class: 'viz-guide', open: '' },
        h('summary', 'What the controls do'),
        h('dl', kit._guide.map(function (g) { return [h('dt', { text: g[0] }), h('dd', { html: g[1] })]; }))));
    }
    fig.addEventListener('keydown', kit._key);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { kit._visible(es[es.length - 1].isIntersecting); }).observe(fig);
  }
  function mountAll() { [].forEach.call(document.querySelectorAll('figure.viz[data-viz]'), mount); }
  function lazy() {
    var figs = document.querySelectorAll('figure.viz[data-viz]');
    if (!('IntersectionObserver' in window)) return mountAll();
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); mount(en.target); } });
    }, { rootMargin: '500px 0px' });
    [].forEach.call(figs, function (f) { io.observe(f); });
  }

  window.DSA = {
    viz: function (id, fn) { if (registry[id]) console.error('duplicate viz id: ' + id); registry[id] = fn; },
    mountAll: mountAll,
    ids: function () { return Object.keys(registry); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lazy); else lazy();
})();
