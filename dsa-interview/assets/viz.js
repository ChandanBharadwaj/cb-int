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

    /* ---------- text that stays readable on a phone (used by the UML primitives) ----------
       A drawing shrinks with the screen, so a 12-unit label in a 440-unit viewBox is about
       8 px on a phone. k.classDiagram, k.sequence and k.stateMachine therefore redraw
       themselves whenever their on-screen scale changes and size every label (and every
       box around a label) with fs(n): the font size, in viewBox units, that keeps n-unit
       text at least MIN_TEXT_PX on screen. Boxes grow with their text instead of app.js
       enlarging the text inside a box that is too small.                                  */
    var MIN_TEXT_PX = 11.5, CH = 0.6; // CH: width of one monospace character, in ems
    function tw(t, f) { return String(t).length * f * CH; }
    function cut(t, f, maxW) { t = String(t); var n = Math.max(2, Math.floor(maxW / (f * CH))); return t.length <= n ? t : t.slice(0, n - 1) + '…'; }
    function unit(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy) || 1; return { x: dx / d, y: dy / d }; }
    /* point where the ray from the centre of box b towards (tx, ty) leaves the box */
    function rim(b, tx, ty) {
      var dx = tx - b.x, dy = ty - b.y; if (!dx && !dy) return { x: b.x, y: b.y };
      var t = Math.min(dx ? (b.w / 2) / Math.abs(dx) : Infinity, dy ? (b.h / 2) / Math.abs(dy) : Infinity);
      return { x: b.x + dx * t, y: b.y + dy * t };
    }
    /* label: <text> with an inline size; too-long text is cut with … and keeps the full text in a <title> */
    function stext(parent, str, x, y, f, cls, anchor, maxW) {
      str = String(str);
      var shown = maxW ? cut(str, f, maxW) : str;
      var t = s('text', { x: x, y: y, class: cls, 'text-anchor': anchor || 'middle', style: 'font-size:' + f + 'px' });
      if (shown !== str) t.appendChild(s('title', { text: str }));
      t.appendChild(document.createTextNode(shown));
      parent.appendChild(t);
      return t;
    }
    k._fit = function (svg, vbW, render) {
      var key = null;
      function run() {
        var w = svg.isConnected ? svg.getBoundingClientRect().width : 0;
        if (!w) { var vw = window.innerWidth || 1280; w = vw < 700 ? vw - 98 : Math.min(640, vw * 0.6); } // a guess until it is on screen
        var sc = w / vbW, kk = Math.ceil(Math.max(12, MIN_TEXT_PX / sc) * 4) + ':' + (w < 520 ? 1 : 0);
        if (kk === key) return; key = kk;
        render({ px: w, scale: sc, fs: function (n) { return Math.ceil(Math.max(n, MIN_TEXT_PX / sc) * 10) / 10; } });
      }
      run();
      if ('ResizeObserver' in window) new ResizeObserver(run).observe(svg);
      return run;
    };

    /* ---------- UML class diagram ----------
       k.classDiagram({ classes, relations, width = 440, layout, cols, compact = 'auto', maxBox, label })
         class    { id, name, kind: 'class'|'interface'|'abstract'|'enum'|'record',
                    fields: ['- id: String'], methods: ['+ park(v): Ticket'], x, y }
                  x, y = CENTRE of the box in viewBox units (like k.graph nodes). Leave room:
                  boxes size themselves from their longest line (monospace estimate), capped at
                  maxBox (default 42% of width); longer lines end in … and show in full on hover.
                  layout: 'grid' (or any class without x/y) places every box in rows, cols per row.
         relation { from, to, type, label, fromMult, toMult, id, directed, via: 'straight'|'hv'|'vh' }
                  inherits / implements : from = child, to = parent  (hollow triangle at to;
                                          solid line / dashed line)
                  composition           : from = whole, to = part    (filled diamond at from)
                  aggregation           : from = whole, to = part    (hollow diamond at from)
                  association           : plain line; directed: true adds an open arrow at to
                  dependency            : from uses to               (dashed, open arrow at to)
                  Edges run border to border; when a straight edge would cross another box the
                  kit tries an elbow (vh, then hv). via forces a route.
         compact  true: name boxes only (stereotype + name). 'auto' (default): compact when the
                  drawing is under 520 px wide on screen AND its 12-unit text would have to grow
                  to stay readable, which is every phone. Members are still in the hover title.
                  false: always full; then plan the layout for the text growing (about 1.4x).
       Returns { el, svg, set(states), highlight(ids, state, rest), onClass(fn), compact() }
         set({ Lot: 'active', EVSpot: 'done', Ticket: 'dim', 'EVSpot-Charger': 'done' })
           replaces all states. Classes get s-<state>; 'gone' hides a class (keep it in the
           layout and reveal it later). A relation takes its own key (id, or 'from-to') if
           given, else: gone/dim if an end is gone/dim, else the from-state when both ends
           have a state, else nothing.
         highlight(['Lot', 'Level'], 'active', 'dim') = those get 'active', every other class 'dim'. */
    k.classDiagram = function (o) {
      var W = o.width || 440, LH = 1.3;
      var STEREO = { interface: '«interface»', abstract: '«abstract»', enum: '«enum»', record: '«record»' };
      var svg = s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': o.label || 'class diagram', class: 'uml' });
      var gR = s('g'), gB = s('g');
      svg.appendChild(gR); svg.appendChild(gB);
      var classes = o.classes || [], rels = o.relations || [], st = {}, B = {}, R = [], click = null, compact = false;

      function route(A, Z, via) {
        var others = Object.keys(B).filter(function (id) { return B[id] !== A && B[id] !== Z; }).map(function (id) {
          var b = B[id]; return { x0: b.x - b.w / 2 - 3, x1: b.x + b.w / 2 + 3, y0: b.y - b.h / 2 - 3, y1: b.y + b.h / 2 + 3 };
        });
        function hits(p, q, rc) { // Liang-Barsky: does segment p-q cross rectangle rc?
          var t0 = 0, t1 = 1, dx = q.x - p.x, dy = q.y - p.y, P = [-dx, dx, -dy, dy], Q = [p.x - rc.x0, rc.x1 - p.x, p.y - rc.y0, rc.y1 - p.y];
          for (var i = 0; i < 4; i++) {
            if (P[i] === 0) { if (Q[i] < 0) return false; continue; }
            var t = Q[i] / P[i];
            if (P[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
          }
          return t0 < t1;
        }
        function clear(pts) { for (var i = 0; i + 1 < pts.length; i++) for (var j = 0; j < others.length; j++) if (hits(pts[i], pts[i + 1], others[j])) return false; return true; }
        var sx = Math.sign(Z.x - A.x) || 1, sy = Math.sign(Z.y - A.y) || 1, straight;
        var ox0 = Math.max(A.x - A.w / 2, Z.x - Z.w / 2), ox1 = Math.min(A.x + A.w / 2, Z.x + Z.w / 2);
        var oy0 = Math.max(A.y - A.h / 2, Z.y - Z.h / 2), oy1 = Math.min(A.y + A.h / 2, Z.y + Z.h / 2);
        if (ox1 - ox0 > 24) { var mx = (ox0 + ox1) / 2; straight = [{ x: mx, y: A.y + sy * A.h / 2 }, { x: mx, y: Z.y - sy * Z.h / 2 }]; }
        else if (oy1 - oy0 > 16) { var my = (oy0 + oy1) / 2; straight = [{ x: A.x + sx * A.w / 2, y: my }, { x: Z.x - sx * Z.w / 2, y: my }]; }
        else straight = [rim(A, Z.x, Z.y), rim(Z, A.x, A.y)];
        var cand = {
          straight: straight,
          vh: Math.abs(Z.y - A.y) > A.h / 2 + 10 && Math.abs(Z.x - A.x) > Z.w / 2 + 10 ? [{ x: A.x, y: A.y + sy * A.h / 2 }, { x: A.x, y: Z.y }, { x: Z.x - sx * Z.w / 2, y: Z.y }] : null,
          hv: Math.abs(Z.x - A.x) > A.w / 2 + 10 && Math.abs(Z.y - A.y) > Z.h / 2 + 10 ? [{ x: A.x + sx * A.w / 2, y: A.y }, { x: Z.x, y: A.y }, { x: Z.x, y: Z.y - sy * Z.h / 2 }] : null
        };
        if (via && cand[via]) return cand[via];
        var order = ['straight', 'vh', 'hv'];
        for (var i = 0; i < order.length; i++) if (cand[order[i]] && clear(cand[order[i]])) return cand[order[i]];
        return straight;
      }
      /* UML end shapes; d = unit vector pointing into the box at E. Returns how far the line must stop short. */
      function end(g, kind, E, d, z) {
        if (!kind) return 0;
        var nx = -d.y, ny = d.x;
        function P(a, b) { return (E.x - d.x * a + nx * b).toFixed(1) + ',' + (E.y - d.y * a + ny * b).toFixed(1); }
        if (kind === 'tri') { g.appendChild(s('path', { class: 'uml-end hollow', d: 'M' + P(0, 0) + 'L' + P(14 * z, 8 * z) + 'L' + P(14 * z, -8 * z) + 'Z' })); return 14 * z; }
        if (kind === 'open') { g.appendChild(s('path', { class: 'uml-end open', d: 'M' + P(11 * z, 6.5 * z) + 'L' + P(0, 0) + 'L' + P(11 * z, -6.5 * z) })); return 0; }
        g.appendChild(s('path', { class: 'uml-end ' + (kind === 'dia' ? 'solid' : 'hollow'), d: 'M' + P(0, 0) + 'L' + P(10 * z, 6.5 * z) + 'L' + P(20 * z, 0) + 'L' + P(10 * z, -6.5 * z) + 'Z' }));
        return 20 * z;
      }

      function render(ctx) {
        compact = o.compact === true || (o.compact !== false && ctx.px < 520 && ctx.fs(12) > 12);
        var fN = ctx.fs(13), fM = ctx.fs(12), padX = Math.max(8, fM * 0.6), padY = 4, z = fM / 12;
        var cap = o.maxBox || Math.round(W * 0.42);
        gR.textContent = ''; gB.textContent = ''; B = {}; R = [];
        classes.forEach(function (c) {
          var stereo = STEREO[c.kind], fields = compact ? [] : (c.fields || []), methods = compact ? [] : (c.methods || []);
          var need = Math.max(tw(c.name, fN), stereo ? tw(stereo, fM) : 0);
          fields.concat(methods).forEach(function (l) { need = Math.max(need, tw(l, fM)); });
          var w = Math.min(cap, Math.max(o.minBox || 76, need + 2 * padX));
          var hh = (stereo ? fM * LH : 0) + fN * LH + 2 * padY;
          var hf = fields.length ? fields.length * fM * LH + 2 * padY : 0, hm = methods.length ? methods.length * fM * LH + 2 * padY : 0;
          B[c.id] = { c: c, stereo: stereo, fields: fields, methods: methods, w: w, hh: hh, hf: hf, hm: hm, h: hh + hf + hm, x: c.x, y: c.y };
        });
        if (o.layout === 'grid' || classes.some(function (c) { return c.x == null || c.y == null; })) {
          var maxW = Math.max.apply(null, classes.map(function (c) { return B[c.id].w; }).concat([1]));
          var cols = o.cols || Math.max(1, Math.floor((W + 24) / (maxW + 24))), y = 8;
          for (var r0 = 0; r0 * cols < classes.length; r0++) {
            var row = classes.slice(r0 * cols, r0 * cols + cols), rh = Math.max.apply(null, row.map(function (c) { return B[c.id].h; }));
            row.forEach(function (c, i) { B[c.id].x = (i + 0.5) * W / cols; B[c.id].y = y + rh / 2; });
            y += rh + 44;
          }
        }
        var minY = 0, maxY = 0;
        classes.forEach(function (c) {
          var b = B[c.id];
          b.x = k.clamp(b.x, b.w / 2 + 2, W - b.w / 2 - 2);
          minY = Math.min(minY, b.y - b.h / 2 - 4); maxY = Math.max(maxY, b.y + b.h / 2 + 4);
          var x0 = b.x - b.w / 2, y0 = b.y - b.h / 2, rr = 5, x1 = x0 + b.w;
          var g = s('g', { class: 'uml-box' });
          g.appendChild(s('title', { text: [(b.stereo ? b.stereo + ' ' : '') + c.name].concat(c.fields || [], c.methods || []).join('\n') }));
          g.appendChild(s('rect', { class: 'uml-body', x: x0, y: y0, width: b.w, height: b.h, rx: rr }));
          g.appendChild(s('path', { class: 'uml-head', d: 'M' + x0 + ',' + (y0 + b.hh) + 'V' + (y0 + rr) + 'Q' + x0 + ',' + y0 + ' ' + (x0 + rr) + ',' + y0 + 'H' + (x1 - rr) + 'Q' + x1 + ',' + y0 + ' ' + x1 + ',' + (y0 + rr) + 'V' + (y0 + b.hh) + 'Z' }));
          if (b.hf || b.hm) g.appendChild(s('line', { class: 'uml-sep', x1: x0, x2: x1, y1: y0 + b.hh, y2: y0 + b.hh }));
          if (b.hf && b.hm) g.appendChild(s('line', { class: 'uml-sep', x1: x0, x2: x1, y1: y0 + b.hh + b.hf, y2: y0 + b.hh + b.hf }));
          g.appendChild(s('rect', { class: 'uml-frame', x: x0, y: y0, width: b.w, height: b.h, rx: rr }));
          var ty = y0 + padY, inner = b.w - 2 * padX;
          if (b.stereo) { stext(g, b.stereo, b.x, ty + fM * LH / 2, fM, 'uml-st', 'middle', inner); ty += fM * LH; }
          stext(g, c.name, b.x, ty + fN * LH / 2, fN, 'uml-name' + (c.kind === 'abstract' ? ' it' : ''), 'middle', inner);
          ty = y0 + b.hh + padY;
          b.fields.forEach(function (l) { stext(g, l, x0 + padX, ty + fM * LH / 2, fM, 'uml-mem', 'start', inner); ty += fM * LH; });
          if (b.hf) ty += 2 * padY;
          b.methods.forEach(function (l) { stext(g, l, x0 + padX, ty + fM * LH / 2, fM, 'uml-mem', 'start', inner); ty += fM * LH; });
          g.addEventListener('click', function () { click && click(c.id); });
          b.g = g; gB.appendChild(g);
        });
        rels.forEach(function (r) {
          var A = B[r.from], Z = B[r.to]; if (!A || !Z || A === Z) return;
          var pts = route(A, Z, r.via), n = pts.length, g = s('g', { class: 'uml-rel' });
          var E0 = { x: pts[0].x, y: pts[0].y }, E1 = { x: pts[n - 1].x, y: pts[n - 1].y };
          var d0 = unit(pts[1].x, pts[1].y, E0.x, E0.y), d1 = unit(pts[n - 2].x, pts[n - 2].y, E1.x, E1.y);
          var ty = r.type || 'association';
          var atTo = ty === 'inherits' || ty === 'implements' ? 'tri' : ty === 'dependency' || (ty === 'association' && r.directed) ? 'open' : null;
          var atFrom = ty === 'composition' ? 'dia' : ty === 'aggregation' ? 'odia' : null;
          var line = s('path', { class: 'uml-line' + (ty === 'implements' || ty === 'dependency' ? ' dash' : '') });
          g.appendChild(line);
          var b1 = end(g, atTo, E1, d1, z), b0 = end(g, atFrom, E0, d0, z);
          var p = pts.map(function (q) { return { x: q.x, y: q.y }; });
          p[0] = { x: E0.x - d0.x * b0, y: E0.y - d0.y * b0 }; p[n - 1] = { x: E1.x - d1.x * b1, y: E1.y - d1.y * b1 };
          line.setAttribute('d', 'M' + p.map(function (q) { return q.x.toFixed(1) + ',' + q.y.toFixed(1); }).join('L'));
          gR.insertBefore(g, null);
          function mult(txt, E, d, headLen) {
            if (txt == null || txt === '') return;
            var w = tw(txt, fM), nx = -d.y, ny = d.x;
            var along = headLen + Math.abs(d.x) * (w / 2 + 4) + Math.abs(d.y) * (fM * 0.6 + 3);
            var side = Math.abs(nx) * (w / 2 + 6) + Math.abs(ny) * (fM * 0.6 + 6);
            stext(g, txt, E.x - d.x * along + nx * side, E.y - d.y * along + ny * side, fM, 'uml-lbl', 'middle');
          }
          mult(r.fromMult, E0, d0, b0 ? b0 * 0.5 : 0);
          mult(r.toMult, E1, d1, b1 ? b1 * 0.5 : 0);
          if (r.label) { // midpoint by length along the route
            var segs = [], tot = 0;
            for (var i = 0; i + 1 < n; i++) { var L = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); segs.push(L); tot += L; }
            var half = tot / 2, j = 0; while (j < segs.length - 1 && half > segs[j]) { half -= segs[j]; j++; }
            var t = segs[j] ? half / segs[j] : 0.5, mx = pts[j].x + (pts[j + 1].x - pts[j].x) * t, my = pts[j].y + (pts[j + 1].y - pts[j].y) * t;
            var lw = Math.min(tw(r.label, fM), W * 0.5);
            stext(g, r.label, k.clamp(mx, lw / 2 + 2, W - lw / 2 - 2), my, fM, 'uml-lbl', 'middle', W * 0.5);
          }
          R.push({ r: r, g: g, key: r.id || (r.from + '-' + r.to) });
        });
        svg.setAttribute('viewBox', '0 ' + minY.toFixed(1) + ' ' + W + ' ' + (maxY - minY).toFixed(1));
        paint();
      }
      function paint() {
        classes.forEach(function (c) { if (B[c.id]) setState(B[c.id].g, 'uml-box' + (click ? ' click' : ''), st[c.id]); });
        R.forEach(function (x) {
          var a = st[x.r.from], b = st[x.r.to], v = st[x.key];
          if (v == null) v = a === 'gone' || b === 'gone' ? 'gone' : a === 'dim' || b === 'dim' ? 'dim' : (a && b ? a : null);
          setState(x.g, 'uml-rel', v);
        });
      }
      k._fit(svg, W, render);
      return {
        el: svg, svg: svg,
        set: function (map) { st = Object.assign({}, map || {}); paint(); },
        highlight: function (ids, state, rest) {
          var m = {}; ids = [].concat(ids || []);
          classes.forEach(function (c) { if (ids.indexOf(c.id) >= 0) m[c.id] = state || 'active'; else if (rest) m[c.id] = rest; });
          st = m; paint();
        },
        onClass: function (fn) { click = fn; paint(); },
        compact: function () { return compact; }
      };
    };

    /* ---------- UML sequence diagram ----------
       k.sequence({ actors: [{ id, name, short }], messages: [{ from, to, text, kind, note }], width = 440, future, label })
         kind  'call' (default; solid line, filled head; opens an activation bar on `to`)
               'return' (dashed line, open head; closes the latest bar of `from`)
               'async' (solid line, open head; no bar)
               'self' (or from === to: a loop back into the same lifeline)
         The first sender's bar is open from the start.
         future 'hide' (default): messages after i are not drawn; 'dim': drawn faded.
       Returns { el, svg, show(i) }: messages 0..i drawn, message i in s-active, and the two
         actors it connects marked s-active. show(-1) shows only the actors.
       Phone: up to 5 actors in the default 440 width. Actor names wrap onto two lines
         (at spaces or camelCase), about 7 characters per line at 5 actors; a name that
         still does not fit uses actor.short if given, else it is cut with … (full name on
         hover). Message text is cut to about two columns (about 14 characters at 5 actors,
         25 at 3). More than 5 actors: widen the viewBox and accept smaller boxes, or split
         the diagram.
       k.sequencePlayer(spec, { interval, intro }) adds the diagram (in a k.stage) and a
         k.player whose frame i shows message i; the caption is message.note, or a plain
         sentence built from the message. Returns { seq, player }.                          */
    k.sequence = function (o) {
      var W = o.width || 440, A = o.actors || [], M = o.messages || [], n = Math.max(1, A.length), idx = {}, cur = -1;
      A.forEach(function (a, i) { idx[a.id] = i; });
      var svg = s('svg', { viewBox: '0 0 ' + W + ' 100', role: 'img', 'aria-label': o.label || 'sequence diagram', class: 'sq' });
      var bars = [], stack = {}, heads = [], rows = [], msgEls = [], barEls = [], lay = null;
      A.forEach(function (a) { stack[a.id] = []; });
      function isSelf(m) { return m.kind === 'self' || m.from === m.to; }
      if (M.length && stack[M[0].from]) { var root = { a: M[0].from, s: -1, e: M.length - 1, d: 0 }; bars.push(root); stack[M[0].from].push(root); }
      M.forEach(function (m, j) {
        var kd = m.kind || 'call';
        if (!stack[m.from] || !stack[m.to]) return;
        if (isSelf(m)) bars.push({ a: m.from, s: j, e: j, d: stack[m.from].length, self: true });
        else if (kd === 'call') { var b = { a: m.to, s: j, e: M.length - 1, d: stack[m.to].length }; bars.push(b); stack[m.to].push(b); }
        else if (kd === 'return' && stack[m.from].length) stack[m.from].pop().e = j;
      });
      function wrap(t, f, maxW) {
        t = String(t); if (tw(t, f) <= maxW) return [t];
        var best = null;
        for (var p = 1; p < t.length; p++) {
          if (t[p] === ' ' || (/[a-z0-9]/.test(t[p - 1]) && /[A-Z]/.test(t[p]))) {
            var a = t.slice(0, p).trim(), b = t.slice(p).trim(), sc = Math.max(a.length, b.length);
            if (!best || sc < best.sc) best = { sc: sc, l: [a, b] };
          }
        }
        return (best ? best.l : [t]).map(function (x) { return cut(x, f, maxW); });
      }
      function depthAt(a, j) { var d = -1; bars.forEach(function (b) { if (b.a === a && b.s <= j && j <= b.e) d = Math.max(d, b.d); }); return d; }
      function render(ctx) {
        var f = ctx.fs(12), m = 3, colW = (W - 2 * m) / n, bw = Math.max(10, f * 0.75), z = f / 12;
        var xs = A.map(function (a, i) { return m + colW * (i + 0.5); });
        svg.textContent = ''; heads = []; rows = []; msgEls = []; barEls = [];
        var names = A.map(function (a) { var l = wrap(a.name, f, colW - 12); return a.short && l.join('').indexOf('…') >= 0 ? wrap(a.short, f, colW - 12) : l; }), nl = Math.max.apply(null, names.map(function (l) { return l.length; }).concat([1]));
        var headH = nl * f * 1.25 + 12, top = 2, y = top + headH + 10;
        M.forEach(function (msg) {
          var self = isSelf(msg), ly = y + f * 0.6, ay = y + f * 1.2 + 6;
          rows.push({ ly: ly, ay: ay, self: self });
          y = ay + (self ? 16 : 0) + 10;
        });
        var H = y + 4, gL = s('g'), gBar = s('g'), gM = s('g');
        A.forEach(function (a, i) {
          gL.appendChild(s('line', { class: 'sq-life', x1: xs[i], x2: xs[i], y1: top + headH, y2: H }));
          var g = s('g', { class: 'sq-head' });
          g.appendChild(s('title', { text: a.name }));
          g.appendChild(s('rect', { x: xs[i] - colW / 2 + 4, y: top, width: colW - 8, height: headH, rx: 7 }));
          names[i].forEach(function (ln, r) { stext(g, ln, xs[i], top + 6 + f * 1.25 * (r + 0.5) + (nl - names[i].length) * f * 0.625, f, 'sq-name', 'middle'); });
          heads.push(g); gL.appendChild(g);
        });
        bars.forEach(function (b) {
          var i = idx[b.a]; if (i == null) return;
          var r = s('rect', { class: 'sq-bar', x: xs[i] - bw / 2 + b.d * bw * 0.55, width: bw, rx: 2 });
          barEls.push({ b: b, el: r }); gBar.appendChild(r);
        });
        M.forEach(function (msg, j) {
          var g = s('g', { class: 'sq-msg' }), R0 = rows[j], i0 = idx[msg.from], i1 = idx[msg.to], kd = msg.kind || 'call';
          msgEls.push(g); gM.appendChild(g);
          if (i0 == null || i1 == null) return;
          function off(a) { var d = depthAt(a, j); return d < 0 ? 0 : bw / 2 + d * bw * 0.55; }
          var head = kd === 'call' || R0.self ? 'solid' : 'open', y0 = R0.ay, tip, dir, x0, lx, maxW;
          if (R0.self) {
            x0 = xs[i0] + off(msg.from); var loop = 26 * z;
            g.appendChild(s('path', { class: 'sq-line', d: 'M' + x0 + ',' + (y0 - 4) + 'H' + (x0 + loop) + 'V' + (y0 + 14) + 'H' + (x0 + 9 * z) }));
            tip = { x: x0, y: y0 + 14 }; dir = -1;
            maxW = colW * 1.8; lx = null; // left edge sits just right of the bar
          } else {
            dir = xs[i1] > xs[i0] ? 1 : -1;
            x0 = xs[i0] + dir * off(msg.from); var x1 = xs[i1] - dir * off(msg.to);
            g.appendChild(s('path', { class: 'sq-line' + (kd === 'return' ? ' dash' : ''), d: 'M' + x0 + ',' + y0 + 'H' + (x1 - dir * (head === 'solid' ? 9 * z : 0)) }));
            tip = { x: x1, y: y0 };
            maxW = Math.min(W - 2 * m, Math.max(Math.abs(x1 - x0) + colW * 0.6, colW * 1.7)); lx = (x0 + x1) / 2;
          }
          var hx = tip.x - dir * 10 * z;
          g.appendChild(s('path', { class: 'sq-end ' + head, d: 'M' + hx + ',' + (tip.y - 5.5 * z) + 'L' + tip.x + ',' + tip.y + 'L' + hx + ',' + (tip.y + 5.5 * z) + (head === 'solid' ? 'Z' : '') }));
          var lw = Math.min(tw(msg.text, f), maxW);
          if (lx == null) lx = x0 + 3 + lw / 2;
          stext(g, msg.text, k.clamp(lx, lw / 2 + m, W - m - lw / 2), R0.ly, f, 'sq-txt', 'middle', maxW);
        });
        svg.appendChild(gL); svg.appendChild(gBar); svg.appendChild(gM);
        svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H.toFixed(1));
        lay = { top: top, headH: headH };
        paint();
      }
      function paint() {
        if (!lay) return;
        var m0 = M[cur];
        heads.forEach(function (g, i) { setState(g, 'sq-head', m0 && (idx[m0.from] === i || idx[m0.to] === i) ? 'active' : null); });
        msgEls.forEach(function (g, j) { g.setAttribute('class', 'sq-msg' + (j === cur ? ' s-active' : j > cur ? (o.future === 'dim' ? ' s-dim' : ' sq-hide') : '')); });
        barEls.forEach(function (x) {
          var b = x.b, show = b.s <= cur || o.future === 'dim';
          var last = o.future === 'dim' ? b.e : Math.min(b.e, cur);
          var y0 = b.s < 0 ? lay.top + lay.headH + 4 : rows[b.s].ay - 6;
          var y1 = last < 0 ? y0 + 8 : rows[last].ay + (rows[last].self ? 20 : 6) + (b.e > last ? 8 : 0);
          x.el.style.display = show ? '' : 'none';
          x.el.setAttribute('y', y0); x.el.setAttribute('height', Math.max(6, y1 - y0));
          x.el.setAttribute('class', 'sq-bar' + (o.future === 'dim' && b.s > cur ? ' s-dim' : ''));
        });
      }
      k._fit(svg, W, render);
      return {
        el: svg, svg: svg,
        show: function (i) { cur = Math.max(-1, Math.min(M.length - 1, i)); paint(); return M[cur]; }
      };
    };
    k.sequencePlayer = function (spec, opt) {
      opt = opt || {};
      var seq = k.sequence(spec), nm = {};
      (spec.actors || []).forEach(function (a) { nm[a.id] = a.name; });
      function say(m) {
        var a = '<b>' + esc(nm[m.from]) + '</b>', b = '<b>' + esc(nm[m.to]) + '</b>', t = '<code>' + esc(m.text) + '</code>', kd = m.kind || 'call';
        if (m.kind === 'self' || m.from === m.to) return a + ' calls its own ' + t + '.';
        if (kd === 'return') return a + ' returns ' + t + ' to ' + b + '.';
        if (kd === 'async') return a + ' sends ' + t + ' to ' + b + ' and does not wait for an answer.';
        return a + ' calls ' + t + ' on ' + b + ' and waits.';
      }
      body.appendChild(k.stage(seq.el));
      var frames = (spec.messages || []).map(function (m, i) { return { i: i, note: m.note || say(m) }; });
      if (opt.intro) frames.unshift({ i: -1, note: opt.intro });
      var player = k.player({ frames: frames, draw: function (fr) { seq.show(fr.i); }, interval: opt.interval || 1500 });
      return { seq: seq, player: player };
    };

    /* ---------- state machine ----------
       k.stateMachine({ states: [{ id, name, x, y, initial, final }],
                        transitions: [{ from, to, event, guard, guardText, action, note, side }],
                        current, width = 440, label })
         x, y   CENTRE of the state box, viewBox units. Boxes size themselves from the name.
         initial  draws the start dot (left of the box, or above when there is no room).
         final    draws a double border, and the state shows as s-done when reached.
         guard  a string (shown as [guard], always passes) or fn(arg, sm) → true/false;
                give a function a guardText to show. action(arg, sm) runs when it fires.
         Two transitions between the same pair curve apart; a self-loop sits on `side`
         ('top' | 'bottom' | 'right' | 'left'; default top, then bottom, ...). Labels read
         "event [guard]" and sit beside their arrow, away from the middle of the drawing.
       Returns { el, svg, fire(event, arg), current(), name(id), reset(), on(fn), legal() }
         fire → { ok: true, from, to, event, transition } and the machine moves (a dot runs
                along the arrow unless k.reduced), or
                { ok: false, from, event, reason: 'No "pay" transition from Idle' } and the
                current state flashes s-bad. A failing guard gives reason 'Guard [..] is false in X'.
         on(fn) fn(result) after every fire, and fn({ reset: true, ok: true, to }) after reset().
         legal() events that have a transition out of the current state.
         Arrows leaving the current state are drawn at full strength; the rest are faded.
       k.stateButtons(sm, events, { name, help, say(res), intro, reset = true })
         events: ['coin', ['select', 'Select'], ...]. Builds ONE explained row of event buttons
         (one entry in "What the controls do", so it counts as one control) plus a Reset,
         and a caption that reports every result, refusals included.
         Returns { row, note }: append row above the stage and note below it.             */
    k.stateMachine = function (o) {
      var W = o.width || 440, SS = o.states || [], TT = (o.transitions || []).map(function (t, i) { return Object.assign({ _i: i }, t); });
      var byId = {}; SS.forEach(function (x) { byId[x.id] = x; });
      var init = (SS.filter(function (x) { return x.initial; })[0] || SS[0] || {}).id;
      var start = o.current || init, cur = start, shown = start, last = null, bad = false, badT = 0, anim = 0, fns = [];
      var svg = s('svg', { viewBox: '0 0 ' + W + ' 200', role: 'img', 'aria-label': o.label || 'state machine', class: 'sm' });
      var G = {}, E = [], token = s('circle', { class: 'sm-token', r: 6, style: 'display:none' });
      function gtext(t) { var g = typeof t.guard === 'string' ? t.guard : (t.guardText || ''); return String(g).replace(/^\s*\[|\]\s*$/g, ''); }
      function ltext(t) { var g = gtext(t); return t.event + (g ? ' [' + g + ']' : ''); }
      function nm(id) { return byId[id] ? byId[id].name : id; }
      function render(ctx) {
        var fS = ctx.fs(13), fE = ctx.fs(12), z = fE / 12, minY = 0, maxY = 0;
        anim++; token.style.display = 'none'; shown = cur;
        svg.textContent = ''; G = {}; E = [];
        var gE = s('g'), gS = s('g'), gT = s('g');
        function grow(y0, y1) { minY = Math.min(minY, y0); maxY = Math.max(maxY, y1); }
        SS.forEach(function (x) {
          var w = Math.max(fS * 4.2, tw(x.name, fS) + fS * 1.8), h = fS * 1.3 + 16;
          G[x.id] = { x: k.clamp(x.x, w / 2 + 4, W - w / 2 - 4), y: x.y, w: w, h: h };
        });
        var cx0 = 0, cy0 = 0; SS.forEach(function (x) { cx0 += G[x.id].x / SS.length; cy0 += G[x.id].y / SS.length; });
        var pairs = {}, selfN = {};
        TT.forEach(function (t) { if (t.from !== t.to) { var kk = [t.from, t.to].sort().join('\u0001'); (pairs[kk] = pairs[kk] || []).push(t); } });
        TT.forEach(function (t) {
          var A = G[t.from], Z = G[t.to]; if (!A || !Z) return;
          var g = s('g', { class: 'sm-edge' }), path = s('path', { class: 'sm-line' }), txt = ltext(t), lw = tw(txt, fE), P1, dir, d, lx, ly;
          g.appendChild(path);
          if (t.from === t.to) {
            var kq = selfN[t.from] || 0; selfN[t.from] = kq + 1;
            var side = t.side || ['top', 'bottom', 'right', 'left'][kq % 4], a = Math.min(16, A.w * 0.2), Lh = 34 * z;
            var sg = side === 'top' || side === 'left' ? -1 : 1, vert = side === 'top' || side === 'bottom', P0, C0, C1;
            if (vert) {
              var ey = A.y + sg * A.h / 2;
              P0 = { x: A.x - a, y: ey }; P1 = { x: A.x + a, y: ey }; C0 = { x: A.x - a - 24 * z, y: ey + sg * Lh * 1.33 }; C1 = { x: A.x + a + 24 * z, y: ey + sg * Lh * 1.33 };
              lx = A.x; ly = ey + sg * (Lh + fE * 0.75);
              grow(Math.min(ly - fE, ey), Math.max(ly + fE, ey));
            } else {
              var ex = A.x + sg * A.w / 2;
              P0 = { x: ex, y: A.y - a * 0.6 }; P1 = { x: ex, y: A.y + a * 0.6 }; C0 = { x: ex + sg * Lh * 1.33, y: A.y - a - 18 * z }; C1 = { x: ex + sg * Lh * 1.33, y: A.y + a + 18 * z };
              lx = ex + sg * (Lh + 6 + lw / 2); ly = A.y;
            }
            d = unit(C1.x, C1.y, P1.x, P1.y);
            var back = 10 * z, Q1 = { x: P1.x - d.x * back, y: P1.y - d.y * back };
            path.setAttribute('d', 'M' + P0.x + ',' + P0.y + 'C' + C0.x + ',' + C0.y + ' ' + C1.x + ',' + C1.y + ' ' + Q1.x + ',' + Q1.y);
          } else {
            var pk = [t.from, t.to].sort(), grp = pairs[pk.join('\u0001')], j = grp.indexOf(t), p = G[pk[0]], q = G[pk[1]];
            var u = unit(p.x, p.y, q.x, q.y), nx = -u.y, ny = u.x, sep = Math.max(30, fE * 2.6), offv = (j - (grp.length - 1) / 2) * sep;
            var mx = (A.x + Z.x) / 2, my = (A.y + Z.y) / 2, C = { x: mx + nx * offv * 2, y: my + ny * offv * 2 };
            var P0b = offv ? rim(A, C.x, C.y) : rim(A, Z.x, Z.y);
            P1 = offv ? rim(Z, C.x, C.y) : rim(Z, A.x, A.y);
            d = offv ? unit(C.x, C.y, P1.x, P1.y) : unit(P0b.x, P0b.y, P1.x, P1.y);
            var back2 = 10 * z, E1 = { x: P1.x - d.x * back2, y: P1.y - d.y * back2 };
            path.setAttribute('d', 'M' + P0b.x + ',' + P0b.y + (offv ? 'Q' + C.x + ',' + C.y + ' ' : 'L') + E1.x + ',' + E1.y);
            var apx = offv ? (P0b.x + 2 * C.x + P1.x) / 4 : (P0b.x + P1.x) / 2, apy = offv ? (P0b.y + 2 * C.y + P1.y) / 4 : (P0b.y + P1.y) / 2;
            var sgn = offv ? Math.sign(offv) : ((nx * (apx - cx0) + ny * (apy - cy0)) >= 0 ? 1 : -1);
            var ox = nx * sgn, oy = ny * sgn, dist = Math.abs(ox) * (lw / 2 + 5) + Math.abs(oy) * (fE * 0.6 + 4);
            lx = apx + ox * dist; ly = apy + oy * dist;
          }
          var hx = P1.x - d.x * 11 * z, hy = P1.y - d.y * 11 * z;
          g.appendChild(s('path', { class: 'sm-end', d: 'M' + P1.x + ',' + P1.y + 'L' + (hx - d.y * 5.5 * z) + ',' + (hy + d.x * 5.5 * z) + 'L' + (hx + d.y * 5.5 * z) + ',' + (hy - d.x * 5.5 * z) + 'Z' }));
          lx = k.clamp(lx, lw / 2 + 2, W - lw / 2 - 2);
          stext(gT, txt, lx, ly, fE, 'sm-lbl', 'middle').__edge = g;
          grow(ly - fE, ly + fE);
          E.push({ t: t, g: g, path: path, lbl: gT.lastChild });
          gE.appendChild(g);
        });
        SS.forEach(function (x) {
          var b = G[x.id], g = s('g', { class: 'sm-state' }), x0 = b.x - b.w / 2, y0 = b.y - b.h / 2;
          g.appendChild(s('rect', { class: 'sm-box', x: x0, y: y0, width: b.w, height: b.h, rx: 12 }));
          if (x.final) g.appendChild(s('rect', { class: 'sm-ring', x: x0 + 4, y: y0 + 4, width: b.w - 8, height: b.h - 8, rx: 9 }));
          stext(g, x.name, b.x, b.y, fS, 'sm-name', 'middle');
          grow(y0 - 4, y0 + b.h + 4);
          if (x.id === init) {
            var left = x0 - 36 * z > 6, dot = left ? { x: x0 - 30 * z, y: b.y } : { x: b.x, y: y0 - 30 * z };
            var tip = left ? { x: x0, y: b.y } : { x: b.x, y: y0 }, dd = unit(dot.x, dot.y, tip.x, tip.y), hx2 = tip.x - dd.x * 10 * z, hy2 = tip.y - dd.y * 10 * z;
            gS.appendChild(s('circle', { class: 'sm-init', cx: dot.x, cy: dot.y, r: 6 * z }));
            gS.appendChild(s('path', { class: 'sm-initline', d: 'M' + dot.x + ',' + dot.y + 'L' + hx2 + ',' + hy2 }));
            gS.appendChild(s('path', { class: 'sm-init', d: 'M' + tip.x + ',' + tip.y + 'L' + (hx2 - dd.y * 5 * z) + ',' + (hy2 + dd.x * 5 * z) + 'L' + (hx2 + dd.y * 5 * z) + ',' + (hy2 - dd.x * 5 * z) + 'Z' }));
            grow(dot.y - 8, dot.y + 8);
          }
          b.g = g; gS.appendChild(g);
        });
        token.setAttribute('r', 6 * z);
        svg.appendChild(gE); svg.appendChild(gS); svg.appendChild(gT); svg.appendChild(token);
        svg.setAttribute('viewBox', '0 ' + minY.toFixed(1) + ' ' + W + ' ' + (maxY - minY).toFixed(1));
        paint();
      }
      function paint() {
        SS.forEach(function (x) {
          var on = x.id === shown, v = on ? (bad ? 'bad' : x.final ? 'done' : 'active') : null;
          if (G[x.id]) setState(G[x.id].g, 'sm-state' + (on && bad && !reduced ? ' shake' : ''), v);
        });
        E.forEach(function (e) {
          var live = e.t.from === shown ? ' live' : '';
          setState(e.g, 'sm-edge' + live, e.t._i === last ? 'active' : null);
          setState(e.lbl, 'sm-lbl' + live, e.t._i === last ? 'active' : null);
        });
      }
      function travel(e, done) {
        var id = ++anim;
        if (reduced || !e.path.getTotalLength) { done(); return; }
        var L = e.path.getTotalLength(), t0 = null;
        token.style.display = '';
        function step(now) {
          if (id !== anim) return;
          if (t0 == null) t0 = now;
          var p = Math.min(1, (now - t0) / 480), ez = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, pt = e.path.getPointAtLength(L * ez);
          token.setAttribute('cx', pt.x); token.setAttribute('cy', pt.y);
          if (p < 1) requestAnimationFrame(step); else { token.style.display = 'none'; done(); }
        }
        requestAnimationFrame(step);
      }
      var api = {
        el: svg, svg: svg,
        current: function () { return cur; },
        name: nm,
        legal: function () { var out = []; TT.forEach(function (t) { if (t.from === cur && out.indexOf(t.event) < 0) out.push(t.event); }); return out; },
        on: function (fn) { fns.push(fn); },
        fire: function (event, arg) {
          var from = cur, cands = TT.filter(function (t) { return t.from === cur && t.event === event; }), res;
          var t = cands.filter(function (c) { return typeof c.guard !== 'function' || c.guard(arg, api); })[0];
          if (!cands.length) res = { ok: false, from: from, event: event, reason: 'No "' + event + '" transition from ' + nm(from) };
          else if (!t) res = { ok: false, from: from, event: event, reason: 'Guard [' + gtext(cands[0]) + '] is false in ' + nm(from) };
          if (res) {
            anim++; token.style.display = 'none'; shown = cur;
            bad = true; paint(); clearTimeout(badT);
            badT = setTimeout(function () { bad = false; paint(); }, 900);
          } else {
            if (t.action) t.action(arg, api);
            cur = t.to; last = t._i; bad = false; clearTimeout(badT);
            res = { ok: true, from: from, to: cur, event: event, transition: t };
            var e = E.filter(function (x) { return x.t === t; })[0];
            shown = from; paint();
            if (e) travel(e, function () { shown = cur; paint(); }); else { shown = cur; paint(); }
          }
          fns.forEach(function (fn) { fn(res); });
          return res;
        },
        reset: function () {
          anim++; token.style.display = 'none'; clearTimeout(badT); bad = false;
          cur = shown = start; last = null; paint();
          var res = { reset: true, ok: true, to: cur };
          fns.forEach(function (fn) { fn(res); });
          return res;
        }
      };
      k._fit(svg, W, render);
      return api;
    };
    k.stateButtons = function (sm, events, opt) {
      opt = opt || {};
      var note = h('div', { class: 'viz-note', 'aria-live': 'polite' }, h('div')), row = k.tools(), labels = {};
      events.forEach(function (ev) {
        var id = Array.isArray(ev) ? ev[0] : ev, label = Array.isArray(ev) ? ev[1] : ev; labels[id] = label;
        row.appendChild(h('button', { type: 'button', class: 'viz-btn', text: label, onclick: function () { sm.fire(id, opt.arg ? opt.arg(id) : undefined); } }));
      });
      if (opt.reset !== false) row.appendChild(h('button', { type: 'button', class: 'viz-btn', text: 'Reset', onclick: function () { sm.reset(); } }));
      k.explain(opt.name || 'Event buttons', opt.help || 'Each button sends that event to the machine. If the current state has an arrow for it, the machine follows the arrow; if not, the state flashes red and the caption says why the event was refused. Reset goes back to the start.', row);
      function legal() { var l = sm.legal().map(function (e) { return '<b>' + esc(labels[e] || e) + '</b>'; }); return l.length ? 'Allowed here: ' + l.join(', ') + '.' : 'No event leaves this state.'; }
      function say(res) {
        var custom = opt.say && opt.say(res);
        if (custom) return custom;
        if (res.reset) return opt.intro || 'The machine is in <b>' + esc(sm.name(res.to)) + '</b>. ' + legal();
        var t = res.transition;
        if (res.ok) return '<b>' + esc(labels[res.event] || res.event) + '</b>: ' + esc(sm.name(res.from)) + ' → <b>' + esc(sm.name(res.to)) + '</b>.' + (t && t.note ? ' ' + t.note : '') + ' ' + legal();
        return '<b>Refused.</b> ' + esc(res.reason) + ', so the machine stays where it is. ' + legal();
      }
      sm.on(function (res) { note.firstChild.innerHTML = say(res); });
      note.firstChild.innerHTML = say({ reset: true, ok: true, to: sm.current() });
      return { row: row, note: note };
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
