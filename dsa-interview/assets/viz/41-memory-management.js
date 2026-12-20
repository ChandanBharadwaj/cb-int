/* Widgets for pages/41-memory-management.html
   p41-layout  what one Java object costs: header, fields, alignment padding; presets and the reader's own fields;
               default, big heap (8-byte references) and compact headers (hands-on)
   p41-free    a free-list allocator on a 24-unit strip: allocate with first, next or best fit, tap blocks to free
               them, watch holes appear and coalesce; external fragmentation meter (hands-on, trade-off)
   p41-buddy   binary buddy allocator over 64 units on the reader's own script of allocs and frees: split, XOR buddy,
               merge, per-order free lists (played, own input)
   p41-rc      reference counting on an object graph: tap a reference to cut it, counts drop, frees cascade,
               a cycle leaks; weak back reference; a cycle collector pass (hands-on)
   p41-trace   tracing GC on an editable object graph with its heap underneath: mark-sweep, mark-compact (LISP2)
               and Cheney copying between two semispaces (played, own input)
   p41-gen     a generational heap running live: eden, two survivor spaces, old; 200 MB/s allocation; eden size and
               survival rate sliders; pause timeline (simulation, trade-off)
   p41-tri     tri-colour concurrent marking stepped by hand, a mutator store that hides a white object,
               and the insertion and SATB barriers that prevent the loss (hands-on)
   p41-g1      G1's region heap: eden, survivor, old and humongous regions; young and mixed collections that pick
               the regions with the most garbage; humongous allocation failing on fragmentation (hands-on)
   p41-budget  a container memory budget: heap percentage and threads, with fixed direct memory and metaspace, against the
               container limit (trade-off sliders) */
(function () {
  'use strict';

  function css() {
    if (document.getElementById('p41-style')) return;
    var st = document.createElement('style');
    st.id = 'p41-style';
    st.textContent = [
      '.p41-t{font:600 12px var(--sans);fill:var(--text-soft)}',
      '.p41-t.ink{fill:var(--text)}',
      '.p41-t.b{font-weight:800;fill:var(--text)}',
      '.p41-c{text-anchor:middle;dominant-baseline:central}',
      '.p41-m{font:600 12px var(--mono);fill:var(--text)}',
      '.p41-m.soft{fill:var(--text-soft)}',
      '.p41-cell{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.5;transition:fill .3s,stroke .3s,opacity .3s}',
      '.p41-cell.s-dim{opacity:.35}',
      '.p41-cell.free{fill:var(--bg-inset);stroke:var(--border-strong);stroke-dasharray:4 3}',
      '.p41-cell.pad{fill:var(--bg-inset);stroke:var(--border);stroke-dasharray:3 3}',
      '.p41-cell.hdr{fill:color-mix(in srgb,var(--v-compare) 30%,var(--bg-card));stroke:var(--v-compare)}',
      '.p41-ct{font:700 12px var(--mono);fill:var(--i,var(--v-idle-ink));text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p41-ct.soft{fill:var(--text-soft)}',
      '.p41-edge{stroke:var(--svg-stroke);stroke-width:1.8;fill:none;transition:stroke .3s,opacity .3s}',
      '.p41-head{fill:var(--svg-stroke);transition:fill .3s,opacity .3s}',
      '.p41-edge.s-active{stroke:var(--v-active);stroke-width:2.6}.p41-head.s-active{fill:var(--v-active)}',
      '.p41-edge.s-done{stroke:var(--v-done);stroke-width:2.6}.p41-head.s-done{fill:var(--v-done)}',
      '.p41-edge.s-bad{stroke:var(--v-bad);stroke-width:2.6}.p41-head.s-bad{fill:var(--v-bad)}',
      '.p41-edge.s-compare{stroke:var(--v-compare);stroke-width:2.6}.p41-head.s-compare{fill:var(--v-compare)}',
      '.p41-edge.s-dim,.p41-head.s-dim{opacity:.2}',
      '.p41-edge.weak{stroke-dasharray:6 4}',
      '.p41-hit{stroke:transparent;stroke-width:18;fill:none;cursor:pointer}',
      '.p41-edge,.p41-head{pointer-events:none}',
      '.p41-hit:hover + .p41-edge{stroke:var(--v-bad);opacity:.8}',
      '.p41-last{font:600 .8rem var(--mono);color:var(--text-soft);margin:6px 2px 0;min-height:1.2em}',
      '.p41-node{cursor:default}.p41-node.click{cursor:pointer}',
      '.p41-node circle,.p41-node rect{fill:var(--f,var(--v-idle));stroke:var(--l,var(--v-idle-line));stroke-width:1.6;transition:fill .3s,stroke .3s,opacity .3s}',
      '.p41-node text{fill:var(--i,var(--v-idle-ink));font:700 13px var(--mono);text-anchor:middle;dominant-baseline:central;pointer-events:none}',
      '.p41-node.s-dim{opacity:.3}',
      '.p41-node.root rect{fill:var(--bg-card);stroke:var(--accent);stroke-width:2}',
      '.p41-node.root text{fill:var(--text);font:700 12px var(--sans)}',
      '.p41-badge rect{fill:var(--bg-card);stroke:var(--border-strong)}',
      '.p41-badge.s-bad rect{stroke:var(--v-bad);fill:color-mix(in srgb,var(--v-bad) 15%,var(--bg-card))}',
      '.p41-badge.s-done rect{stroke:var(--v-done)}',
      '.p41-badge text{font:700 12px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central}',
      '.p41-ptr{fill:var(--accent)}',
      '.p41-ptrt{font:800 12px var(--sans);fill:var(--accent);text-anchor:middle}',
      '.p41-meters{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 14px;margin:10px 0 0}',
      '.p41-meters > div{font:600 .8rem var(--sans);color:var(--text-soft)}',
      '.p41-meters b{color:var(--text);font-family:var(--mono)}',
      '.p41-meters .viz-meter{margin-top:4px}',
      '.p41-chips{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 0;min-height:26px;align-items:center;font:600 .78rem var(--sans);color:var(--text-soft)}',
      '.p41-chips span{font:600 .76rem var(--mono);padding:2px 7px;border-radius:7px;background:var(--bg-inset);border:1px solid var(--border);color:var(--text)}',
      '.p41-chips span.hot{border-color:var(--v-active);background:color-mix(in srgb,var(--v-active) 14%,var(--bg-card))}',
      '.p41-g{transition:transform .5s cubic-bezier(.3,1.1,.4,1),opacity .3s}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function narrow() { return (window.innerWidth || 1000) < 560; }
  function note(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }
  function cls(base, st) { return base + (st ? ' ' + String(st).split(/\s+/).map(function (x) { return x === 'free' || x === 'pad' || x === 'hdr' || x === 'weak' || x === 'click' || x === 'root' ? x : 's-' + x; }).join(' ') : ''); }
  function meter(k, label) {
    var val = k.h('b'), bar = k.h('div', { class: 'viz-meter' }, k.h('i'));
    var el = k.h('div', k.h('span', label + ' '), val, bar);
    return { el: el, set: function (txt, pct, color) { val.textContent = txt; bar.style.setProperty('--pct', Math.max(0, Math.min(100, pct)) + '%'); bar.style.setProperty('--mc', color || 'var(--accent)'); } };
  }
  /* geometry of an arrow from circle (x1,y1,r1) to circle (x2,y2,r2), optional curve */
  function arrowGeo(x1, y1, r1, x2, y2, r2, curve) {
    var dx = x2 - x1, dy = y2 - y1, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
    var c = curve || 0;
    var mx = (x1 + x2) / 2 - uy * c, my = (y1 + y2) / 2 + ux * c;
    var sx, sy, ex, ey, ang;
    if (c) {
      var a1 = Math.atan2(my - y1, mx - x1), a2 = Math.atan2(y2 - my, x2 - mx);
      sx = x1 + Math.cos(a1) * r1; sy = y1 + Math.sin(a1) * r1;
      ex = x2 - Math.cos(a2) * (r2 + 2); ey = y2 - Math.sin(a2) * (r2 + 2); ang = a2;
      return { d: 'M' + sx + ',' + sy + ' Q' + mx + ',' + my + ' ' + ex + ',' + ey, ex: ex, ey: ey, ang: ang, mx: (sx + 2 * mx + ex) / 4, my: (sy + 2 * my + ey) / 4 };
    }
    sx = x1 + ux * r1; sy = y1 + uy * r1; ex = x2 - ux * (r2 + 2); ey = y2 - uy * (r2 + 2); ang = Math.atan2(uy, ux);
    return { d: 'M' + sx + ',' + sy + ' L' + ex + ',' + ey, ex: ex, ey: ey, ang: ang, mx: (sx + ex) / 2, my: (sy + ey) / 2 };
  }
  function headD(g) {
    var L = 9, W = 4.5, c = Math.cos(g.ang), s = Math.sin(g.ang);
    var bx = g.ex - c * L, by = g.ey - s * L;
    return 'M' + (g.ex + c * 1.5) + ',' + (g.ey + s * 1.5) + ' L' + (bx - s * W) + ',' + (by + c * W) + ' L' + (bx + s * W) + ',' + (by - c * W) + 'z';
  }
  function badge(k, x, y, t, st) {
    var w = Math.max(22, String(t).length * 7.4 + 10);
    return k.s('g', { class: cls('p41-badge', st), transform: 'translate(' + x + ',' + y + ')' },
      k.s('rect', { x: -w / 2, y: -9, width: w, height: 18, rx: 9 }), k.s('text', { text: t }));
  }

  /* ==================================================================
     1. What one object costs
     ================================================================== */
  DSA.viz('p41-layout', function (body, k) {
    css();
    var PRESETS = {
      object: { name: 'new Object()', f: [] },
      integer: { name: 'Integer', f: [['value', 'int']] },
      long: { name: 'Long', f: [['value', 'long']] },
      node: { name: 'ListNode', f: [['val', 'int'], ['next', 'ref']] },
      hmnode: { name: 'HashMap.Node', f: [['hash', 'int'], ['key', 'ref'], ['value', 'ref'], ['next', 'ref']] },
      string: { name: 'String', f: [['value', 'ref'], ['hash', 'int'], ['coder', 'byte'], ['zero', 'bool']] },
      point: { name: 'record Point(long x, long y)', f: [['x', 'long'], ['y', 'long']] }
    };
    var MODES = {
      def: { hdr: 12, ref: 4, label: 'default heap under 32 GB' },
      big: { hdr: 12, ref: 8, label: 'heap of 32 GB or more, or ZGC' },
      compact: { hdr: 8, ref: 4, label: 'compact headers (Java 25, opt-in)' }
    };
    var preset = 'node', mode = 'def', fields = PRESETS.node.f.slice(), custom = 0;
    var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'Bytes of one object, 8 per row: header, fields and padding' });
    var vars = k.vars(), out = note(k);
    var pSeg = k.seg([['object', 'Object'], ['integer', 'Integer'], ['long', 'Long'], ['node', 'ListNode'], ['hmnode', 'HashMap.Node'], ['string', 'String']], preset, function (v) { preset = v; fields = PRESETS[v].f.slice(); custom = 0; draw(); }, { name: 'Class',
      help: 'Loads the fields of a real JDK class. Compare the "object size" chip with the "field data" chip: an <code>Integer</code> holds 4 bytes of data in a 16-byte object, because every object pays for a header and is rounded up to a multiple of 8.' });
    var mSeg = k.seg([['def', 'Heap < 32 GB'], ['big', 'Heap ≥ 32 GB'], ['compact', 'Compact headers']], mode, function (v) { mode = v; draw(); }, { name: 'Heap setting',
      help: 'Changes the sizes the JVM uses. Below 32 GB references are compressed to 4 bytes; at 32 GB or more they take 8, so <code>HashMap.Node</code> grows from 32 to 40 bytes. <b>Compact headers</b> (Java 25, opt-in) shrink the header from 12 to 8 bytes: <code>Long</code>, <code>ListNode</code> and <code>HashMap.Node</code> each drop by 8 bytes, while <code>Integer</code> stays at 16 because of the rounding.' });
    function add(type) { return function () { if (fields.length >= 6) { out.firstChild.innerHTML = 'Six fields is the most this drawing shows. Press Clear to start again.'; return; } custom++; pSeg.set(null); preset = null; fields.push(['f' + (fields.length + 1), type]); draw(); }; }
    body.appendChild(k.tools(pSeg));
    body.appendChild(k.tools(mSeg));
    var fRow = k.tools(k.button('+ long', add('long')), k.button('+ int', add('int')), k.button('+ reference', add('ref')), k.button('+ byte', add('byte')), k.button('Clear fields', function () { fields = []; pSeg.set(null); preset = null; draw(); }));
    k.explain('Field buttons', 'Build your own class, up to 6 fields; <b>Clear fields</b> starts from an empty one. The JVM places big fields first, so a <code>byte</code> added after a <code>long</code> can slip into a gap instead of growing the object. Watch the padding chip: one more <code>int</code> can cost 0 bytes or 8.', fRow);
    body.appendChild(fRow);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['compare', 'header'], ['frontier', 'field data'], ['', 'padding (dashed)']]));

    function sizeOf(t, M) { return t === 'long' ? 8 : t === 'int' ? 4 : t === 'ref' ? M.ref : 1; }
    function layout(M) {
      var used = [], placed = [];
      for (var i = 0; i < M.hdr; i++) used[i] = 1;
      var order = fields.map(function (f, i) { return { name: f[0], type: f[1], size: sizeOf(f[1], M), i: i }; });
      order.sort(function (a, b) { return b.size - a.size || ((a.type === 'ref') - (b.type === 'ref')) || a.i - b.i; });
      order.forEach(function (f) {
        for (var off = M.hdr; ; off++) {
          if (off % f.size) continue;
          var ok = true;
          for (var j = off; j < off + f.size; j++) if (used[j]) { ok = false; break; }
          if (!ok) continue;
          for (j = off; j < off + f.size; j++) used[j] = 1;
          placed.push({ name: f.name, type: f.type, size: f.size, off: off });
          break;
        }
      });
      var end = used.length;
      var total = Math.max(16, (end + 7) & ~7);
      if (M.hdr === 8 && !fields.length) total = 8;
      return { placed: placed, used: used, total: total, end: end };
    }
    function draw() {
      var M = MODES[mode], L = layout(M), rows = L.total / 8, nw = narrow(), CW = nw ? 36 : 46, X0 = nw ? 40 : 60, RH = 34, Y0 = 8;
      svg.setAttribute('viewBox', '0 0 ' + (nw ? 334 : 440) + ' ' + (Y0 + rows * RH + 22));
      svg.textContent = '';
      for (var r = 0; r < rows; r++) svg.appendChild(k.s('text', { class: 'p41-m soft', x: X0 - 10, y: Y0 + r * RH + RH / 2, 'text-anchor': 'end', 'dominant-baseline': 'central', text: '+' + r * 8 }));
      function rect(off, size, cl, label) {
        var r0 = Math.floor(off / 8), c0 = off % 8;
        var g = k.s('g', { class: cls('', cl.indexOf('s:') === 0 ? cl.slice(2) : null) });
        g.appendChild(k.s('rect', { class: cl.indexOf('s:') === 0 ? 'p41-cell' : 'p41-cell ' + cl, x: X0 + c0 * CW + 1.5, y: Y0 + r0 * RH + 2, width: size * CW - 3, height: RH - 4, rx: 6 }));
        if (label) g.appendChild(k.s('text', { class: 'p41-ct' + (cl === 'pad' ? ' soft' : ''), x: X0 + c0 * CW + size * CW / 2, y: Y0 + r0 * RH + RH / 2, text: label }));
        svg.appendChild(g);
      }
      if (M.hdr === 12) { rect(0, 8, 'hdr', nw ? 'mark word: hash, lock, age' : 'mark word: hash, lock, GC age'); rect(8, 4, 'hdr', 'class'); }
      else rect(0, 8, 'hdr', 'header (mark + class)');
      L.placed.forEach(function (p) { rect(p.off, p.size, 's:frontier', p.size === 1 ? p.name.slice(0, 4) : p.name + (p.size >= 4 ? ' ' + (p.type === 'ref' ? 'ref' : p.type) : '')); });
      for (var b = M.hdr; b < L.total; b++) {
        if (L.used[b]) continue;
        var e = b; while (e < L.total && !L.used[e] && (e === b || e % 8)) e++;
        rect(b, e - b, 'pad', e - b >= 2 ? 'pad' : '');
        b = e - 1;
      }
      var data = L.placed.reduce(function (s, p) { return s + p.size; }, 0), pad = L.total - M.hdr - data;
      svg.appendChild(k.s('text', { class: 'p41-t', x: X0, y: Y0 + rows * RH + 14, text: nw ? 'one row = 8 bytes' : 'each row is 8 bytes; objects start at multiples of 8' }));
      vars.set({ 'object size': L.total + ' bytes', header: M.hdr, 'field data': data, padding: pad });
      var name = preset ? PRESETS[preset].name : 'your class';
      var big = L.placed.filter(function (p) { return p.size === 8; });
      var gap = M.hdr === 12 && big.length && !L.placed.some(function (p) { return p.off === 12; });
      out.firstChild.innerHTML = '<b>' + k.esc(name) + '</b> with ' + M.label + ': ' + M.hdr + ' bytes of header, ' + data + ' bytes of fields' +
        (pad ? ' and ' + pad + ' bytes of padding' : '') + ' make <b>' + L.total + ' bytes</b>. ' +
        (gap ? 'An 8-byte field must start at a multiple of 8, so it cannot use bytes 12 to 15; they stay empty. ' : '') +
        (data ? 'Only ' + Math.round(100 * data / L.total) + '% of the object is your data.' : 'An object with no fields still costs a header, rounded up to a multiple of 8.');
    }
    draw();
  });

  /* ==================================================================
     2. Free list and fragmentation
     ================================================================== */
  DSA.viz('p41-free', function (body, k) {
    css();
    var N = 24, CW = 17.5, X0 = 10, policy = 'first', want = 4, blocks, nextName, rover, fails, last, hot;
    var svg = k.s('svg', { viewBox: '0 0 440 128', role: 'img', 'aria-label': 'A strip of 24 memory units split into used and free blocks' });
    var out = note(k), listEl = k.h('div', { class: 'p41-chips' });
    var mFrag = meter(k, 'external fragmentation'), mUse = meter(k, 'memory in use');
    var size = k.slider({ label: 'request size', name: 'Request size', min: 1, max: 9, value: want, width: 140, on: function (v) { want = v; },
      help: 'How many units the next Allocate asks for. Set 9 at the start: 14 units are free, but the biggest hole is 5, so the request fails. That gap between free total and largest hole is external fragmentation.' });
    var seg = k.seg([['first', 'First fit'], ['next', 'Next fit'], ['best', 'Best fit']], policy, function (v) { policy = v; describe('Policy is now <b>' + label(v) + '</b>. ' + explain(v)); }, { name: 'Policy',
      help: 'Which hole a request takes. <b>First fit</b>: the first big enough hole from address 0. <b>Next fit</b>: the first one after the last allocation (the arrow). <b>Best fit</b>: the smallest hole that fits, which leaves the big holes whole for longer. Press Reset after switching to compare them from the same start.' });
    k.explain('Tap a block', 'Frees that block. If a neighbour is already a hole, the two merge into one (coalescing), and the fragmentation meter drops; free the block between two holes and all three join.');
    body.appendChild(k.tools(seg));
    body.appendChild(k.tools(size, k.button('Allocate', function () { alloc(want, true); }, 'primary', 'Asks the allocator for the request size, using the chosen policy. The note says which hole it chose and how many it looked at; any leftover stays on the free list as a smaller hole.'), k.button('Reset', reset)));
    body.appendChild(k.stage(svg));
    body.appendChild(listEl);
    body.appendChild(k.h('div', { class: 'p41-meters' }, mUse.el, mFrag.el));
    body.appendChild(out);
    body.appendChild(k.legend([['frontier', 'in use (tap to free)'], ['active', 'just allocated'], ['', 'free hole (dashed)'], ['bad', 'request that failed']]));

    function label(v) { return v === 'first' ? 'first fit' : v === 'next' ? 'next fit' : 'best fit'; }
    function explain(v) {
      return v === 'first' ? 'It walks the free list from the lowest address and takes the first hole that is big enough.'
        : v === 'next' ? 'It starts each search where the last one stopped, so allocations spread across memory.'
        : 'It looks at every hole and takes the smallest one that is big enough, leaving big holes intact for longer.';
    }
    function describe(h) { out.firstChild.innerHTML = h; }
    function holes() { return blocks.filter(function (b) { return !b.name; }); }
    function reset() {
      blocks = [{ start: 0, size: N, name: null }]; nextName = 0; rover = 0; fails = 0; last = null; hot = null;
      [3, 4, 2, 5, 3, 2].forEach(function (s) { alloc(s, false); });
      free(blocks[1], false); free(blocks[3], false);   // B and D
      hot = null; last = null;
      render();
      describe('Six blocks were allocated (A to F), then B and D were freed. The free list now links three holes in address order. Pick a size and press Allocate, or tap a block to free it.');
    }
    function alloc(n, talk) {
      var hs = holes(), pick = null, looked = 0;
      if (policy === 'first') { for (var i = 0; i < hs.length; i++) { looked++; if (hs[i].size >= n) { pick = hs[i]; break; } } }
      else if (policy === 'next') {
        var order = hs.filter(function (h) { return h.start >= rover; }).concat(hs.filter(function (h) { return h.start < rover; }));
        for (i = 0; i < order.length; i++) { looked++; if (order[i].size >= n) { pick = order[i]; break; } }
      } else hs.forEach(function (h) { looked++; if (h.size >= n && (!pick || h.size < pick.size)) pick = h; });
      var name = String.fromCharCode(65 + (nextName % 26));
      if (!pick) {
        fails++; last = { fail: n };
        var tot = hs.reduce(function (s, h) { return s + h.size; }, 0), big = hs.reduce(function (m, h) { return Math.max(m, h.size); }, 0);
        if (talk) { render(); describe('<b>Request for ' + n + ' failed.</b> ' + tot + ' units are free in total, but the biggest hole is ' + big + '. The memory exists; it is just in pieces. This is <dfn>external fragmentation</dfn>. Free a neighbour of a hole so they merge, or try another policy from Reset.'); }
        return null;
      }
      nextName++;
      var idx = blocks.indexOf(pick), blk = { start: pick.start, size: n, name: name };
      if (pick.size === n) blocks.splice(idx, 1, blk);
      else { blocks.splice(idx, 1, blk, { start: pick.start + n, size: pick.size - n, name: null }); }
      rover = blk.start + n; hot = blk; last = null;
      if (talk) { render(); describe('<b>' + name + '</b> (' + n + ' units) goes at address ' + blk.start + ': ' + label(policy) + ' looked at ' + looked + ' hole' + (looked > 1 ? 's' : '') + ' and chose the one of ' + pick.size + '.' + (pick.size > n ? ' The leftover ' + (pick.size - n) + ' units stay on the free list as a smaller hole.' : ' It fitted exactly, so that hole leaves the list.')); }
      return blk;
    }
    function free(b, talk) {
      var i = blocks.indexOf(b), merged = [];
      b.name = null;
      var nb = blocks[i + 1];
      if (nb && !nb.name) { b.size += nb.size; blocks.splice(i + 1, 1); merged.push('the hole after it'); }
      var pb = blocks[i - 1];
      if (pb && !pb.name) { pb.size += b.size; blocks.splice(i, 1); merged.push('the hole before it'); b = pb; }
      hot = null; last = null;
      if (talk) { render(); return merged; }
      return merged;
    }
    function render() {
      svg.textContent = '';
      var y = 30, H = 40;
      svg.appendChild(k.s('text', { class: 'p41-t', x: X0, y: 16, text: 'memory, ' + N + ' units' }));
      blocks.forEach(function (b) {
        var x = X0 + b.start * CW, w = b.size * CW;
        var st = b.name ? (b === hot ? 'active' : 'frontier') : null;
        var g = k.s('g', { class: b.name ? 'p41-node click' : 'p41-node' });
        g.appendChild(k.s('rect', { class: cls('p41-cell', b.name ? st : 'free'), x: x + 1.5, y: y, width: w - 3, height: H, rx: 6 }));
        g.appendChild(k.s('text', { class: 'p41-ct' + (b.name ? '' : ' soft'), x: x + w / 2, y: y + H / 2, text: b.name ? (w > 40 ? b.name + b.size : b.name) : (w > 28 ? b.size : '') }));
        if (b.name) { g.setAttribute('class', cls('p41-node click', st)); g.addEventListener('click', function () { var nm = b.name, sz = b.size; var m = free(b, true); describe('Freed <b>' + nm + '</b> (' + sz + ' units). ' + (m.length ? 'It merged with ' + m.join(' and ') + ': <dfn>coalescing</dfn>. Without it, two small neighbouring holes could never serve one big request.' : 'Its neighbours are in use, so it becomes a hole on its own.')); }); }
        svg.appendChild(g);
      });
      for (var a = 0; a <= N; a += 4) svg.appendChild(k.s('text', { class: 'p41-m soft', x: X0 + a * CW, y: y + H + 16, 'text-anchor': a === 0 ? 'start' : a === N ? 'end' : 'middle', text: a }));
      if (last && last.fail) svg.appendChild(k.s('text', { class: 'p41-t b', x: 430, y: 16, 'text-anchor': 'end', style: { fill: 'var(--v-bad)' }, text: 'request for ' + last.fail + ' failed' }));
      if (policy === 'next') {
        var rx = X0 + Math.min(rover, N) * CW;
        svg.appendChild(k.s('path', { class: 'p41-ptr', d: 'M' + rx + ',' + (y + H + 22) + ' l-6,10 h12z' }));
        svg.appendChild(k.s('text', { class: 'p41-ptrt', x: rx, y: y + H + 46, text: 'next search starts here' }));
        svg.setAttribute('viewBox', '0 0 440 ' + (y + H + 54));
      } else svg.setAttribute('viewBox', '0 0 440 ' + (y + H + 26));
      var hs = holes(), tot = hs.reduce(function (s, h) { return s + h.size; }, 0), big = hs.reduce(function (m, h) { return Math.max(m, h.size); }, 0);
      listEl.textContent = '';
      listEl.appendChild(k.h('b', { style: { marginRight: '4px' } }, 'free list:'));
      if (!hs.length) listEl.appendChild(k.h('span', 'empty'));
      hs.forEach(function (h, i) { if (i) listEl.appendChild(document.createTextNode('→')); listEl.appendChild(k.h('span', '@' + h.start + ' size ' + h.size)); });
      var frag = tot ? 1 - big / tot : 0;
      mUse.set((N - tot) + ' / ' + N + ' units', 100 * (N - tot) / N);
      mFrag.set(Math.round(frag * 100) + '%, largest ' + big + ' of ' + tot + ' free', frag * 100, frag > 0.5 ? 'var(--v-bad)' : frag > 0.25 ? 'var(--v-compare)' : 'var(--v-done)');
    }
    reset();
  });

  /* ==================================================================
     3. Buddy allocator
     ================================================================== */
  DSA.viz('p41-buddy', function (body, k) {
    css();
    var MAXO = 6, N = 64, W = narrow() ? 336 : 440, CW = (W - 24) / 64, X0 = 12, script = '12 5 20 7 -B -D -A -C';
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 236', role: 'img', 'aria-label': 'A 64-unit memory split into power-of-two blocks, with one free list per block size' });
    var vars = k.vars();
    function parse(txt) {
      var toks = String(txt).trim().split(/[\s,]+/).filter(Boolean), ops = [], live = {}, n = 0;
      if (!toks.length || toks.length > 12) return null;
      for (var i = 0; i < toks.length; i++) {
        var t = toks[i].toUpperCase();
        if (/^\d+$/.test(t)) { var v = +t; if (v < 1 || v > 64 || n >= 26) return null; var nm = String.fromCharCode(65 + n++); ops.push({ op: 'alloc', n: v, name: nm }); live[nm] = 1; }
        else if (/^-[A-Z]$/.test(t)) { var f = t.slice(1); if (!live[f]) return null; delete live[f]; ops.push({ op: 'free', name: f }); }
        else return null;
      }
      return ops;
    }
    function orderFor(n) { var k2 = 0; while ((1 << k2) < n) k2++; return k2; }
    function build(ops) {
      var free = [], owner = {}, frames = [], asked = 0, given = 0;
      for (var o = 0; o <= MAXO; o++) free.push([]);
      free[MAXO].push(0);
      function blocksNow() {
        var bl = [];
        free.forEach(function (lst, o) { lst.forEach(function (a) { bl.push({ start: a, size: 1 << o, name: null }); }); });
        Object.keys(owner).forEach(function (nm) { var w = owner[nm]; bl.push({ start: w.addr, size: 1 << w.order, name: nm, n: w.n }); });
        return bl.sort(function (a, b) { return a.start - b.start; });
      }
      function snap(note, hot, buddy, listHot) {
        frames.push({ blocks: blocksNow(), free: free.map(function (l) { return l.slice().sort(function (a, b) { return a - b; }); }), hot: hot, buddy: buddy, listHot: listHot, asked: asked, given: given, note: note });
      }
      snap('All 64 units start as one free block of order 6 (2<sup>6</sup> = 64). Each request is rounded up to a power of two; each block starts at a multiple of its own size.');
      ops.forEach(function (op) {
        if (op.op === 'alloc') {
          var want = orderFor(op.n), kk = want;
          while (kk <= MAXO && !free[kk].length) kk++;
          if (kk > MAXO) { snap('<b>' + op.name + '</b> asks for ' + op.n + ', rounded up to ' + (1 << want) + '. No list from ' + (1 << want) + ' upward has a free block, so the request <b>fails</b>, even if smaller blocks add up to enough.', null, null, want); return; }
          free[kk].sort(function (a, b) { return a - b; });
          var addr = free[kk].shift();
          snap('<b>' + op.name + '</b> asks for ' + op.n + ' units, rounded up to ' + (1 << want) + (kk > want ? '. The smallest free block that is big enough has ' + (1 << kk) + ' units, at address ' + addr + '. Take it off its list.' : '. The ' + (1 << want) + '-unit list has a block at ' + addr + '. Take it.'), { start: addr, size: 1 << kk }, null, kk);
          while (kk > want) {
            kk--;
            free[kk].push(addr + (1 << kk));
            snap('Split it in half. The upper half, ' + (addr + (1 << kk)) + ' to ' + (addr + (2 << kk) - 1) + ', goes on the ' + (1 << kk) + '-unit list; keep splitting the lower half.', { start: addr, size: 1 << kk }, { start: addr + (1 << kk), size: 1 << kk }, kk);
          }
          owner[op.name] = { addr: addr, order: want, n: op.n }; asked += op.n; given += 1 << want;
          snap('<b>' + op.name + '</b> gets ' + addr + ' to ' + (addr + (1 << want) - 1) + ': ' + (1 << want) + ' units for a request of ' + op.n + (op.n < (1 << want) ? '. The ' + ((1 << want) - op.n) + ' unused units inside the block are <dfn>internal fragmentation</dfn>.' : ', an exact fit.'), { start: addr, size: 1 << want, name: op.name });
        } else {
          var w = owner[op.name], a = w.addr, o2 = w.order;
          delete owner[op.name]; asked -= w.n; given -= 1 << o2;
          var bud = a ^ (1 << o2);
          snap('Free <b>' + op.name + '</b> at ' + a + ', size ' + (1 << o2) + '. Its buddy is at ' + a + ' XOR ' + (1 << o2) + ' = <b>' + bud + '</b>: the other half of the block they were split from.', { start: a, size: 1 << o2 }, { start: bud, size: 1 << o2 }, o2);
          while (o2 < MAXO) {
            bud = a ^ (1 << o2);
            var j = free[o2].indexOf(bud);
            if (j < 0) { snap('The buddy at ' + bud + ' is not a free ' + (1 << o2) + '-unit block (it is in use, or split). Stop: put ' + a + ' on the ' + (1 << o2) + '-unit list.', { start: a, size: 1 << o2 }, { start: bud, size: 1 << o2 }, o2); break; }
            free[o2].splice(j, 1);
            var m = Math.min(a, bud);
            snap('The buddy at ' + bud + ' is free too. Merge them into one ' + (2 << o2) + '-unit block at ' + m + ', then check that block\'s buddy at ' + m + ' XOR ' + (2 << o2) + ' = ' + (o2 + 1 < MAXO ? (m ^ (2 << o2)) : '(none: this is the whole memory)') + '.', { start: m, size: 2 << o2 }, null, o2 + 1);
            a = m; o2++;
          }
          free[o2].push(a);
          snap('Block ' + a + ' (' + (1 << o2) + ' units) is on the free list. ' + (o2 === MAXO ? 'Everything merged back into the single 64-unit block.' : ''), { start: a, size: 1 << o2 }, null, o2);
        }
      });
      return frames;
    }
    function draw(fr) {
      svg.textContent = '';
      var y = 26, H = 40;
      svg.appendChild(k.s('text', { class: 'p41-t', x: X0, y: 15, text: 'memory, 64 units' }));
      fr.blocks.forEach(function (b) {
        var x = X0 + b.start * CW, w = b.size * CW;
        var st = b.name ? 'frontier' : 'free';
        if (fr.hot && fr.hot.start === b.start && fr.hot.size === b.size) st = b.name ? 'done' : 'free';
        if (b.name && b.n < b.size) {
          svg.appendChild(k.s('rect', { class: 'p41-cell pad', x: x + 1, y: y, width: w - 2, height: H, rx: 4 }));
          svg.appendChild(k.s('rect', { class: cls('p41-cell', st), x: x + 1, y: y, width: Math.max(3, (w - 2) * b.n / b.size), height: H, rx: 4 }));
        } else svg.appendChild(k.s('rect', { class: cls('p41-cell', st), x: x + 1, y: y, width: w - 2, height: H, rx: 4 }));
        if (w >= 13) svg.appendChild(k.s('text', { class: 'p41-ct' + (b.name ? '' : ' soft'), x: x + w / 2, y: y + H / 2, text: b.name ? (w >= 70 ? b.name + ' ' + b.n + '/' + b.size : b.name) : (w >= 26 ? b.size : '') }));
      });
      function outline(bk, color) { if (!bk) return; svg.appendChild(k.s('rect', { x: X0 + bk.start * CW - 1, y: y - 3, width: bk.size * CW + 2, height: H + 6, rx: 6, fill: 'none', stroke: color, 'stroke-width': 3 })); }
      outline(fr.hot, 'var(--v-active)'); outline(fr.buddy, 'var(--v-compare)');
      [0, 16, 32, 48, 64].forEach(function (a) { svg.appendChild(k.s('text', { class: 'p41-m soft', x: X0 + a * CW, y: y + H + 15, 'text-anchor': a === 0 ? 'start' : a === 64 ? 'end' : 'middle', text: a })); });
      var ly = y + H + 38;
      svg.appendChild(k.s('text', { class: 'p41-t b', x: X0, y: ly, text: 'free lists, one per block size' }));
      for (var o = MAXO; o >= 0; o--) {
        var yy = ly + 20 + (MAXO - o) * 19, hotL = fr.listHot === o;
        svg.appendChild(k.s('rect', { x: X0, y: yy - 12, width: W - 24, height: 17, rx: 4, fill: hotL ? 'color-mix(in srgb, var(--v-active) 16%, transparent)' : 'none' }));
        svg.appendChild(k.s('text', { class: 'p41-m' + (hotL ? '' : ' soft'), x: X0 + 4, y: yy, text: 'size ' + (1 << o) }));
        svg.appendChild(k.s('text', { class: 'p41-m', x: X0 + 74, y: yy, text: fr.free[o].length ? fr.free[o].map(function (a) { return '@' + a; }).join('  ') : '·' }));
      }
      vars.set({ 'units asked for': fr.asked, 'units handed out': fr.given, 'wasted inside blocks': fr.given - fr.asked });
    }
    var inp = k.input({ label: 'allocate sizes, free with -A', name: 'Script', value: script, width: 240, on: function (v) {
      var ops = parse(v); inp.bad(!ops); if (ops) player.set(build(ops));
    }, help: 'A list of steps: a number allocates that many units (rounded up to a power of two, named A, B, C… in order), and <code>-B</code> frees block B. Try <code>3 3 3 -A -B</code>: A and B are buddies, so freeing both merges them back into one block of 8. <code>33 33</code> fails, because 33 rounds up to 64.' });
    body.appendChild(k.tools(inp));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'block being worked on (outline)'], ['compare', 'its buddy (outline)'], ['frontier', 'allocated; dashed tail unused'], ['', 'free (dashed)']]));
    var player = k.player({ frames: build(parse(script)), draw: draw, interval: 1500 });
  });

  /* a small object-graph drawer shared by the reference-counting, tracing and tri-colour widgets.
     nodes: { id, x, y, root?, label? }   edges: { a, b, curve?, weak? }   key of an edge: 'A>B' */
  function objGraph(k, o) {
    var R = o.r || 17, g = k.s('g'), gE = k.s('g'), gN = k.s('g'), gB = k.s('g'), pos = {}, E = {}, N = {};
    g.appendChild(gE); g.appendChild(gN); g.appendChild(gB);
    o.nodes.forEach(function (n) {
      pos[n.id] = n;
      var el;
      if (n.root) el = k.s('g', { class: 'p41-node root' }, k.s('rect', { x: n.x - 26, y: n.y - 13, width: 52, height: 26, rx: 6 }), k.s('text', { x: n.x, y: n.y, text: n.label || n.id }));
      else el = k.s('g', { class: 'p41-node' }, k.s('circle', { cx: n.x, cy: n.y, r: R }), k.s('text', { x: n.x, y: n.y, text: n.label || n.id }));
      N[n.id] = el; gN.appendChild(el);
    });
    function rOf(n) { return n.root ? 27 : R; }
    o.edges.forEach(function (e) {
      var A = pos[e.a], B = pos[e.b], geo = arrowGeo(A.x, A.y, rOf(A), B.x, B.y, rOf(B), e.curve);
      var hit = k.s('path', { class: 'p41-hit', d: geo.d }), line = k.s('path', { class: 'p41-edge', d: geo.d }), head = k.s('path', { class: 'p41-head', d: headD(geo) });
      var key = e.a + '>' + e.b, eg = k.s('g', hit, line, head);
      if (o.onEdge) hit.addEventListener('click', function () { o.onEdge(key); });
      else hit.style.display = 'none';
      E[key] = { g: eg, line: line, head: head, geo: geo, weak: !!e.weak };
      gE.appendChild(eg);
    });
    return {
      el: g, pos: pos,
      set: function (st) {
        st = st || {};
        var ns = st.node || {}, es = st.edge || {}, hid = st.hidden || {}, bd = st.badge || {}, wk = st.weak || {};
        Object.keys(N).forEach(function (id) { var base = 'p41-node' + (pos[id].root ? ' root' : '') + (o.onNode ? ' click' : ''); N[id].setAttribute('class', cls(base, ns[id])); });
        Object.keys(E).forEach(function (key) {
          var e = E[key], s = es[key], weak = key in wk ? wk[key] : e.weak;
          e.g.style.display = hid[key] ? 'none' : '';
          e.line.setAttribute('class', cls('p41-edge' + (weak ? ' weak' : ''), s));
          e.head.setAttribute('class', cls('p41-head', s));
        });
        gB.textContent = '';
        Object.keys(bd).forEach(function (id) { var b = bd[id], p = pos[id]; if (b == null) return; gB.appendChild(badge(k, p.x + (p.root ? 0 : 0), p.y - R - 12, Array.isArray(b) ? b[0] : b, Array.isArray(b) ? b[1] : null)); });
      },
      node: function (id) { return N[id]; }
    };
  }

  /* ==================================================================
     4. Reference counting
     ================================================================== */
  DSA.viz('p41-rc', function (body, k) {
    css();
    var NODES = [
      { id: 'main', x: 34, y: 84, root: true, label: 'local' }, { id: 'stat', x: 34, y: 200, root: true, label: 'static' },
      { id: 'A', x: 125, y: 84 }, { id: 'B', x: 215, y: 44 }, { id: 'C', x: 215, y: 126 }, { id: 'D', x: 320, y: 84 }, { id: 'H', x: 405, y: 84 },
      { id: 'E', x: 140, y: 200 }, { id: 'F', x: 255, y: 200 }, { id: 'G', x: 365, y: 200 }
    ];
    var EDGES = [
      { a: 'main', b: 'A' }, { a: 'A', b: 'B' }, { a: 'A', b: 'C' }, { a: 'B', b: 'D' }, { a: 'C', b: 'D' }, { a: 'D', b: 'H' },
      { a: 'stat', b: 'E' }, { a: 'E', b: 'F' }, { a: 'F', b: 'G' }, { a: 'G', b: 'E', curve: -30 }
    ];
    var weakBack = false, cut, count, freed, busy = false, edgeSt = {};
    var svg = k.s('svg', { viewBox: '0 0 440 246', role: 'img', 'aria-label': 'Two roots and eight objects with reference counts; tap an arrow to remove that reference' });
    var out = note(k), vars = k.vars();
    var G = objGraph(k, { nodes: NODES, edges: EDGES, onEdge: function (key) { if (!busy) cutEdge(key); } });
    svg.appendChild(G.el);
    var seg = k.seg([['strong', 'G → E is strong'], ['weak', 'G → E is weak']], 'strong', function (v) { weakBack = v === 'weak'; reset(); }, { name: 'Back reference',
      help: 'The kind of the arrow from G back to E. <b>Strong</b> counts toward E, so cutting static → E leaves E, F and G holding each other at count 1: a leak. <b>Weak</b> does not count, so the same cut drops E to 0 and the whole cycle is freed in a cascade.' });
    k.explain('Tap an arrow', 'Removes that reference and lowers the target\'s count by 1. An object that reaches 0 is freed at once and its own arrows are removed too, so frees can cascade along a chain.');
    body.appendChild(k.tools(seg, k.button('Run cycle collector', cycleCollect, null, 'A separate pass, like CPython\'s <code>gc</code> module, that finds objects no root can reach although their counts are above 0, and frees them. It only has work to do after you cut static → E with a strong back reference.'), k.button('Reset', reset)));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([[null, 'live, badge = reference count'], ['bad', 'leaked: unreachable, count above 0'], ['dim', 'freed']]));

    function isWeak(key) { return weakBack && key === 'G>E'; }
    function live(key) { return !cut[key]; }
    function reset() {
      cut = {}; count = {}; freed = {}; edgeSt = {};
      NODES.forEach(function (n) { if (!n.root) count[n.id] = 0; });
      EDGES.forEach(function (e) { if (!isWeak(e.a + '>' + e.b)) count[e.b]++; });
      draw();
      out.firstChild.innerHTML = 'Each badge is the object\'s <dfn>reference count</dfn>: how many references point at it. D has 2 (from B and C). E has 2 (the static field and G). Tap the arrow from <b>local</b> to A, as if the method returned.' + (weakBack ? ' The dashed arrow G → E is <b>weak</b>: it lets G reach E but does not add to E\'s count.' : '');
    }
    function reachable() {
      var seen = {}, st = ['main', 'stat'];
      while (st.length) { var x = st.pop(); if (seen[x]) continue; seen[x] = 1; EDGES.forEach(function (e) { if (e.a === x && live(e.a + '>' + e.b) && !freed[e.b]) st.push(e.b); }); }
      return seen;
    }
    function draw() {
      var reach = reachable(), ns = {}, bd = {}, hid = {}, leaked = 0, nLive = 0;
      NODES.forEach(function (n) {
        if (n.root) return;
        if (freed[n.id]) { ns[n.id] = 'dim'; return; }
        nLive++;
        var lk = !reach[n.id];
        if (lk) leaked++;
        ns[n.id] = lk ? 'bad' : null;
        bd[n.id] = [String(count[n.id]), lk ? 'bad' : null];
      });
      EDGES.forEach(function (e) { var key = e.a + '>' + e.b; if (cut[key] || freed[e.a]) hid[key] = 1; });
      var wk = {}; wk['G>E'] = weakBack;
      G.set({ node: ns, badge: bd, hidden: hid, edge: edgeSt, weak: wk });
      vars.set({ 'live objects': nLive, freed: Object.keys(freed).length, leaked: leaked });
    }
    async function cutEdge(key) {
      if (cut[key]) return;
      busy = true;
      var parts = key.split('>'), to = parts[1], log = [];
      cut[key] = 1;
      var queue = [];
      if (!isWeak(key)) queue.push(to);
      while (queue.length) {
        var x = queue.shift();
        if (freed[x]) continue;
        count[x]--;
        edgeSt = {};
        if (count[x] > 0) { log.push(x + ' drops to ' + count[x]); draw(); if (!k.reduced) await k.sleep(350); continue; }
        log.push(x + ' drops to 0 and is freed');
        draw();
        if (!k.reduced) await k.sleep(380);
        freed[x] = 1;
        EDGES.forEach(function (e) { var kk = e.a + '>' + e.b; if (e.a === x && !cut[kk]) { cut[kk] = 1; if (!isWeak(kk)) queue.push(e.b); } });
        draw();
        if (!k.reduced) await k.sleep(300);
      }
      draw();
      var reach = reachable(), leak = NODES.filter(function (n) { return !n.root && !freed[n.id] && !reach[n.id]; }).map(function (n) { return n.id; });
      var msg = 'Removed ' + ({ main: 'local', stat: 'static' }[parts[0]] || parts[0]) + ' → ' + to + (isWeak(key) ? ', a weak reference, so no count changes.' : '. ' + log.join('; ') + '.');
      if (leak.length) msg += ' <b>Leak:</b> ' + leak.join(', ') + ' can no longer be reached from any root, but each still has a count above 0 because they point at each other. Reference counting alone will never free them. Try <b>Run cycle collector</b>, or Reset with G → E weak.';
      else if (log.some(function (l) { return /freed/.test(l); })) msg += ' Each object was freed the moment its count hit 0, and freeing it released its own references: a <dfn>cascade</dfn>. No pause, no collector thread.';
      if (weakBack && freed.E) msg += ' G\'s weak reference to E now reads as empty: in Rust <code>upgrade()</code> returns <code>None</code>, in Swift a weak var becomes <code>nil</code>.';
      out.firstChild.innerHTML = msg;
      busy = false;
    }
    async function cycleCollect() {
      if (busy) return;
      var reach = reachable(), leak = NODES.filter(function (n) { return !n.root && !freed[n.id] && !reach[n.id]; }).map(function (n) { return n.id; });
      if (!leak.length) { out.firstChild.innerHTML = 'The cycle collector finds nothing to do: every object with a count above 0 can still be reached from a root. Cut the static → E reference first.'; return; }
      busy = true;
      leak.forEach(function (id) { freed[id] = 1; EDGES.forEach(function (e) { if (e.a === id) cut[e.a + '>' + e.b] = 1; }); });
      draw();
      out.firstChild.innerHTML = 'The cycle collector freed ' + leak.join(', ') + '. CPython\'s <code>gc</code> module works this way: for a group of container objects it subtracts the references that come from inside the group (<dfn>trial deletion</dfn>). Objects whose whole count is explained by the group are unreachable from outside, so they are garbage. This costs a pass over objects, which is the price reference counting tried to avoid.';
      busy = false;
    }
    reset();
  });

  /* ==================================================================
     5. Tracing: mark-sweep, mark-compact, copying
     ================================================================== */
  DSA.viz('p41-trace', function (body, k) {
    css();
    var NODES = [
      { id: 'stack', x: 32, y: 50, root: true }, { id: 'static', x: 32, y: 165, root: true },
      { id: 'A', x: 112, y: 50 }, { id: 'B', x: 202, y: 50 }, { id: 'E', x: 292, y: 50 }, { id: 'F', x: 392, y: 50 },
      { id: 'C', x: 202, y: 125 }, { id: 'G', x: 392, y: 132 },
      { id: 'D', x: 112, y: 165 }, { id: 'H', x: 202, y: 196 }, { id: 'I', x: 292, y: 165 }, { id: 'J', x: 392, y: 200 }
    ];
    var EDGES = [
      { a: 'stack', b: 'A' }, { a: 'static', b: 'D' },
      { a: 'A', b: 'B' }, { a: 'A', b: 'C' }, { a: 'B', b: 'E', curve: 12 }, { a: 'E', b: 'B', curve: 12 }, { a: 'C', b: 'E' },
      { a: 'D', b: 'H' }, { a: 'H', b: 'C' }, { a: 'F', b: 'G', curve: 14 }, { a: 'G', b: 'F', curve: 14 }, { a: 'G', b: 'E' }, { a: 'I', b: 'J' }
    ];
    var LAYOUT = [['A', 2], ['F', 1], ['B', 1], ['G', 2], ['C', 2], ['I', 1], ['E', 2], ['J', 1], ['D', 2], ['H', 1]];
    var SEMI = 16, CW = 26, X0 = 12, mode = 'ms', cut = {};
    var OBJ = LAYOUT.map(function (p) { return p[0]; });
    var SIZE = {}; LAYOUT.forEach(function (p) { SIZE[p[0]] = p[1]; });
    var svg = k.s('svg', { viewBox: '0 0 440 320', role: 'img', 'aria-label': 'An object graph with two roots, and the same objects laid out in heap memory below it' });
    var G = objGraph(k, { nodes: NODES, edges: EDGES, onEdge: function (key) { cut[key] = 1; player.set(build()); } });
    svg.appendChild(G.el);
    var rows = k.s('g'); svg.appendChild(rows);
    var chips = k.h('div', { class: 'p41-chips' }), vars = k.vars();
    var seg = k.seg([['ms', 'Mark-sweep'], ['mc', 'Mark-compact'], ['cp', 'Copying']], mode, function (v) { mode = v; player.set(build()); }, { name: 'Collector',
      help: 'All three first find the objects reachable from the roots; they differ in what happens to memory. <b>Mark-sweep</b> frees the garbage in place and leaves holes. <b>Mark-compact</b> slides the live objects to the front. <b>Copying</b> copies them into the other half of memory, which leaves no holes but needs twice the space.' });
    k.explain('Tap an arrow', 'Cuts that reference, including those from the stack and static roots, and replays the collection. Everything that is now unreachable is marked garbage, however many references it still has, because tracing only asks what the roots can reach.');
    body.appendChild(k.tools(seg, k.button('Restore references', function () { cut = {}; player.set(build()); }, null, 'Puts back every arrow you cut, so you can try another cut on the full graph.')));
    body.appendChild(k.stage(svg));
    body.appendChild(chips);
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'found, not scanned yet (grey)'], ['active', 'being scanned'], ['done', 'marked or copied (black)'], ['bad', 'garbage']]));

    function alive(e) { return !cut[e.a + '>' + e.b]; }
    function kids(x) { return EDGES.filter(function (e) { return e.a === x && alive(e); }).map(function (e) { return e.b; }); }
    function layout() { var a = 0, out = []; LAYOUT.forEach(function (p) { out.push({ id: p[0], start: a, size: p[1] }); a += p[1]; }); out.push({ id: null, start: a, size: SEMI - a }); return out; }
    function list(a) { return a.length ? a.join(', ') : 'nothing'; }

    function build() {
      var frames = [], ns = {}, bd = {}, es = {}, rowA = layout().map(function (b) { return { id: b.id, start: b.start, size: b.size, st: null, label: null }; }), rowB = mode === 'cp' ? [] : null, ptrs = [], chipL = '', chipV = [];
      function snap(note, v) {
        frames.push({ ns: k.clone(ns), bd: k.clone(bd), es: k.clone(es), rowA: k.clone(rowA), rowB: rowB ? k.clone(rowB) : null, ptrs: k.clone(ptrs), chipL: chipL, chipV: chipV.slice(), vars: v || {}, note: note });
        es = {};
      }
      function blk(row, id) { for (var i = 0; i < row.length; i++) if (row[i].id === id) return row[i]; return null; }
      var rootT = EDGES.filter(function (e) { return (e.a === 'stack' || e.a === 'static') && alive(e); }).map(function (e) { return e.b; });
      var marked = {}, nMarked = 0;

      if (mode !== 'cp') {
        var stack = rootT.slice().reverse();
        stack.forEach(function (x) { ns[x] = 'frontier'; });
        chipL = 'mark stack (top last):'; chipV = stack.slice();
        snap('<b>Mark phase.</b> The collector stops the program and starts at the <dfn>roots</dfn>: local variables on thread stacks and static fields. ' + (rootT.length ? 'Push what they point at (' + list(rootT) + ') on the mark stack.' : 'Every root reference has been cut, so nothing is reachable.'));
        while (stack.length) {
          var x = stack.pop(); chipV = stack.slice();
          if (marked[x]) { snap('Pop <b>' + x + '</b>: already marked, reached earlier through another path. Skip it. This check is what stops a cycle such as B ⇄ E from looping forever.'); continue; }
          marked[x] = 1; nMarked++;
          var ch = kids(x), push = ch.filter(function (c) { return !marked[c]; });
          ns[x] = 'active';
          ch.forEach(function (c) { es[x + '>' + c] = 'active'; });
          for (var i = ch.length - 1; i >= 0; i--) if (!marked[ch[i]]) { stack.push(ch[i]); ns[ch[i]] = 'frontier'; }
          chipV = stack.slice();
          var bA = blk(rowA, x); bA.st = 'done';
          snap('Pop <b>' + x + '</b> and mark it (a bit in its header). ' + (ch.length ? 'It points at ' + list(ch) + (push.length ? '; push ' + list(push) + '.' : ', all marked already.') : 'It has no references.'), { marked: nMarked });
          ns[x] = 'done';
        }
        var garbage = OBJ.filter(function (o) { return !marked[o]; });
        garbage.forEach(function (o) { ns[o] = 'bad'; blk(rowA, o).st = 'bad'; });
        chipV = [];
        snap('The stack is empty, so marking is done: ' + nMarked + ' objects are marked. <b>' + list(garbage) + '</b> ' + (garbage.length === 1 ? 'is' : 'are') + ' garbage.' + (garbage.indexOf('G') >= 0 && !cut['G>E'] ? ' G points at E, but nothing reachable points at G, so that arrow keeps nothing alive. The F ⇄ G cycle is collected too, unlike with reference counting.' : ''), { marked: nMarked, garbage: garbage.length });

        if (mode === 'ms') {
          chipL = ''; ptrs = [];
          var freedCells = 0;
          for (var bi = 0; bi < rowA.length; bi++) {
            var b = rowA[bi];
            ptrs = [{ row: 0, at: b.start, name: 'sweep' }];
            if (b.id && !marked[b.id]) {
              snap('Sweep reaches <b>' + b.id + '</b> at address ' + b.start + '. It is not marked, so its ' + b.size + ' cell' + (b.size > 1 ? 's go' : ' goes') + ' back on the free list.', { 'cells freed': freedCells });
              freedCells += b.size; ns[b.id] = 'dim'; b.id = null; b.st = null;
            } else if (b.id) { b.st = null; continue; }
            var prev = rowA[bi - 1];
            if (prev && !prev.id) { prev.size += b.size; rowA.splice(bi, 1); bi--; snap('The new free block touches the free block before it, so they <dfn>coalesce</dfn> into one hole of ' + prev.size + ' cells.', { 'cells freed': freedCells }); }
          }
          ptrs = [];
          var holes = rowA.filter(function (b) { return !b.id; }), tot = holes.reduce(function (s, h) { return s + h.size; }, 0), big = holes.reduce(function (m, h) { return Math.max(m, h.size); }, 0);
          OBJ.forEach(function (o) { if (marked[o]) ns[o] = null; });
          snap('Sweep done. Live objects stayed exactly where they were. ' + tot + ' cells are free in ' + holes.length + ' hole' + (holes.length === 1 ? '' : 's') + ' (sizes ' + holes.map(function (h) { return h.size; }).join(', ') + '). A request for ' + (big + 1) + ' cells would fail although ' + tot + ' are free: mark-sweep leaves the heap <dfn>fragmented</dfn>.', { 'cells free': tot, 'largest hole': big });
        } else {
          var to = 0, fwd = {};
          chipL = ''; chipV = [];
          for (var bj = 0; bj < rowA.length; bj++) {
            var c = rowA[bj];
            if (!c.id || !marked[c.id]) continue;
            fwd[c.id] = to; ptrs = [{ row: 0, at: to, name: 'to' }];
            bd[c.id] = '→' + to; c.label = c.size > 1 ? c.id + '→' + to : null;
            snap('<b>Pass 1: compute new addresses.</b> Walk the heap in address order. ' + c.id + ' is live; it will move to address <b>' + to + '</b>, the next free spot at the bottom. Record that as its <dfn>forwarding address</dfn>.');
            to += c.size;
          }
          ptrs = [];
          EDGES.forEach(function (e) { if (alive(e) && (e.a === 'stack' || e.a === 'static' || marked[e.a])) es[e.a + '>' + e.b] = 'compare'; });
          snap('<b>Pass 2: update references.</b> Every root and every field of every live object is rewritten to hold the forwarding address of its target. Nothing has moved yet, so the old copies are still readable.');
          rowA = rowA.filter(function (b) { return b.id && marked[b.id]; }).map(function (b) { b.st = 'done'; b.label = null; return b; });
          var order = rowA.slice().sort(function (a, b) { return a.start - b.start; });
          OBJ.forEach(function (o) { if (!marked[o]) ns[o] = 'dim'; });
          order.forEach(function (b) {
            var from = b.start; b.start = fwd[b.id]; b.st = 'active';
            snap('<b>Pass 3: move.</b> Slide ' + b.id + ' from address ' + from + ' down to ' + b.start + (from === b.start ? ' (it is already there)' : '') + '. Going in address order means a move never overwrites an object that has not moved yet.');
            b.st = 'done';
          });
          var used = to;
          rowA.push({ id: null, start: used, size: SEMI - used, st: null });
          bd = {};
          OBJ.forEach(function (o) { if (marked[o]) ns[o] = null; });
          snap('Compaction done. Live objects fill addresses 0 to ' + (used - 1) + ' and the free space is <b>one block of ' + (SEMI - used) + ' cells</b>. Allocation can go back to bumping a pointer. The cost: three passes over the heap, and every reference rewritten.', { 'live cells': used, 'free block': SEMI - used });
        }
        return frames;
      }

      /* Cheney copying */
      var fwd2 = {}, free = 0, scan = 0, nCopied = 0;
      chipL = 'to-space between scan and free (the queue):';
      function copy(x) {
        fwd2[x] = SEMI + free;
        rowB.push({ id: x, start: free, size: SIZE[x], st: 'frontier' });
        var ob = blk(rowA, x); ob.st = 'dim'; ob.label = SIZE[x] > 1 ? x + '→' + (SEMI + free) : null;
        bd[x] = '@' + (SEMI + free);
        free += SIZE[x]; nCopied++; ns[x] = 'frontier';
      }
      function queue() { return rowB.filter(function (b) { return b.start >= scan && b.start < free; }).map(function (b) { return b.id; }); }
      function setP() { ptrs = [{ row: 1, at: scan, name: 'scan' }, { row: 1, at: free, name: 'free' }]; chipV = queue(); }
      setP();
      snap('<b>Copying collection.</b> The heap is two halves. Objects were allocated in from-space (top row); to-space (bottom row) is empty. Only reachable objects will be copied; nothing is done to garbage.');
      rootT.forEach(function (r) {
        var root = EDGES.filter(function (e) { return e.b === r && (e.a === 'stack' || e.a === 'static'); })[0].a;
        es[root + '>' + r] = 'active';
        if (fwd2[r] == null) { copy(r); setP(); snap('The <b>' + root + '</b> root points at ' + r + '. Copy ' + r + ' to to-space address ' + fwd2[r] + ', write that new address into its old header as a forwarding address, and update the root.', { copied: nCopied }); }
        else snap('The <b>' + root + '</b> root points at ' + r + ', which is already copied. Update the root to the forwarding address ' + fwd2[r] + '.', { copied: nCopied });
      });
      while (scan < free) {
        var cur = rowB.filter(function (b) { return b.start === scan; })[0];
        ns[cur.id] = 'active'; cur.st = 'active';
        var ch2 = kids(cur.id), done = [], made = [];
        ch2.forEach(function (c2) { es[cur.id + '>' + c2] = 'active'; if (fwd2[c2] == null) { copy(c2); made.push(c2); } else done.push(c2); });
        setP();
        snap('<b>scan</b> reaches ' + cur.id + '. ' + (ch2.length ? (made.length ? 'Its fields point at ' + list(made) + ', not copied yet: copy ' + (made.length > 1 ? 'them' : 'it') + ' to the free end, which moves <b>free</b> along. ' : '') + (done.length ? list(done) + ' ' + (done.length > 1 ? 'are' : 'is') + ' already copied: just replace the field with the forwarding address. ' : '') : 'It has no references. ') + 'This is a breadth-first search, and to-space itself is the queue.', { copied: nCopied });
        ns[cur.id] = 'done'; cur.st = 'done';
        scan += cur.size;
      }
      setP();
      var garb2 = OBJ.filter(function (o) { return fwd2[o] == null; });
      garb2.forEach(function (o) { ns[o] = 'bad'; blk(rowA, o).st = 'bad'; });
      snap('<b>scan</b> caught up with <b>free</b>: everything reachable has been copied, packed together in breadth-first order. ' + list(garb2) + ' ' + (garb2.length === 1 ? 'was' : 'were') + ' never touched. The work was proportional to the ' + nCopied + ' live objects, not to the size of the heap.', { copied: nCopied, garbage: garb2.length });
      rowA = [{ id: null, start: 0, size: SEMI, st: null }];
      garb2.forEach(function (o) { ns[o] = 'dim'; });
      OBJ.forEach(function (o) { if (fwd2[o] != null) ns[o] = null; });
      ptrs = [{ row: 1, at: free, name: 'free' }]; chipV = [];
      chipL = '';
      snap('<b>Flip.</b> The whole old half is free in one piece; it becomes the next to-space. New objects are bump-allocated after the survivors, from address ' + (SEMI + free) + '. The price: half of the memory sits empty at all times.', { 'live cells': free, 'free cells': SEMI - free });
      return frames;
    }

    var gRows = {};
    function drawRow(row, data, y, base) {
      var seen = {};
      data.forEach(function (b) {
        var key = row + ':' + (b.id || 'free@' + b.start);
        seen[key] = 1;
        var g = gRows[key];
        if (!g) {
          g = gRows[key] = k.s('g', { class: 'p41-g' }, k.s('rect', { y: y, height: 34, rx: 5 }), k.s('text', { y: y + 17 }));
          rows.appendChild(g);
        }
        g.style.transform = 'translate(' + (X0 + b.start * CW) + 'px,0px)';
        var r = g.firstChild, t = g.lastChild;
        r.setAttribute('x', 1.5); r.setAttribute('width', b.size * CW - 3);
        r.setAttribute('class', b.id ? cls('p41-cell', b.st) : 'p41-cell free');
        t.setAttribute('x', b.size * CW / 2);
        t.setAttribute('class', 'p41-ct' + (b.id ? '' : ' soft'));
        t.textContent = b.id ? (b.label || b.id) : (b.size * CW >= 40 ? 'free ' + b.size : '');
      });
      return seen;
    }
    function draw(fr) {
      var two = !!fr.rowB, H = two ? 412 : 318;
      svg.setAttribute('viewBox', '0 0 440 ' + H);
      G.set({ node: fr.ns, badge: fr.bd, edge: fr.es, hidden: cut });
      [].slice.call(rows.querySelectorAll('.p41-lab')).forEach(function (n) { n.remove(); });
      var seen = drawRow('a', fr.rowA, 246, 0);
      if (two) { var s2 = drawRow('b', fr.rowB, 338, SEMI); Object.keys(s2).forEach(function (kk) { seen[kk] = 1; }); }
      Object.keys(gRows).forEach(function (kk) { if (!seen[kk]) { gRows[kk].remove(); delete gRows[kk]; } });
      function lab(x, y, t, c, anchor) { rows.appendChild(k.s('text', { class: 'p41-lab ' + (c || 'p41-t'), x: x, y: y, 'text-anchor': anchor || 'start', text: t })); }
      lab(X0, 238, two ? 'from-space: addresses 0 to 15' : 'heap: addresses 0 to 15', 'p41-t b');
      if (two) lab(X0, 330, 'to-space: addresses 16 to 31', 'p41-t b');
      var used = {};
      fr.ptrs.forEach(function (p) {
        var x = X0 + p.at * CW, y = p.row ? 374 : 282, slot = used[p.row + ':' + p.at] = (used[p.row + ':' + p.at] || 0) + 1;
        rows.appendChild(k.s('path', { class: 'p41-ptr p41-lab', d: 'M' + x + ',' + (y + 2) + ' l-6,10 h12z' }));
        lab(Math.min(420, Math.max(20, x)), y + 26 + (slot - 1) * 16, p.name, 'p41-ptrt', 'middle');
      });
      chips.textContent = '';
      if (fr.chipL) { chips.appendChild(k.h('b', { style: { marginRight: '4px' } }, fr.chipL)); if (!fr.chipV.length) chips.appendChild(k.h('span', 'empty')); fr.chipV.forEach(function (v, i) { chips.appendChild(k.h('span', { class: i === fr.chipV.length - 1 && mode !== 'cp' ? 'hot' : (i === 0 && mode === 'cp' ? 'hot' : '') }, v)); }); }
      vars.set(fr.vars);
    }
    var player = k.player({ frames: build(), draw: draw, interval: 1300 });
  });

  /* ==================================================================
     6. A generational heap, running
     ================================================================== */
  DSA.viz('p41-gen', function (body, k) {
    css();
    var RATE = 200, edenCap = 256, surv = 5, T = 6, OLDCAP = 1024, BASE = 300;   // the app allocates 200 MB/s
    var S = { t: 0, eden: 0, ages: [], act: 0, oldExtra: 0, minor: 0, full: 0, paused: 0, promoted: [], events: [], last: null };
    for (var i = 0; i <= T; i++) S.ages.push(0);
    var svg = k.s('svg', { viewBox: '0 0 440 236', role: 'img', 'aria-label': 'Eden, two survivor spaces and the old generation filling over time, with a timeline of pauses' });
    var mProm = meter(k, 'promoted to old'), mPause = meter(k, 'time spent paused'), mOld = meter(k, 'old generation'), mMinor = meter(k, 'young GCs');
    body.appendChild(k.tools(
      k.slider({ label: 'eden MB', name: 'Eden size', min: 64, max: 512, step: 32, value: edenCap, width: 140, on: function (v) { edenCap = v; S.eden = Math.min(S.eden, v); },
        help: 'The size of eden; each survivor space is 1/8 of it. A bigger eden fills less often, so young GCs are rarer, and objects get more time to die before they are copied. It also gives survivors more room, so fewer are promoted early.' }),
      k.slider({ label: 'survive a GC %', name: 'Survive a GC', min: 2, max: 40, value: surv, width: 140, on: function (v) { surv = v; },
        help: 'The share of eden still alive at a young GC. At a few percent the survivors fit in a survivor space and old stays flat. Raise it to 30% and they overflow, objects are promoted early, old fills and full GCs (red bars) appear, because young collection only pays off when most objects die young.' })));
    body.appendChild(k.tools(k.button('Reset', function () { S.t = 0; S.eden = 0; S.ages = S.ages.map(function () { return 0; }); S.oldExtra = 0; S.minor = 0; S.full = 0; S.paused = 0; S.promoted = []; S.events = []; S.last = null; })));
    var lastEl = k.h('div', { class: 'p41-last' });
    body.appendChild(k.stage(svg));
    body.appendChild(lastEl);
    body.appendChild(k.h('div', { class: 'p41-meters' }, mMinor.el, mPause.el, mProm.el, mOld.el));
    var out = note(k); body.appendChild(out);
    body.appendChild(k.legend([['frontier', 'eden (new objects)'], ['compare', 'survivors, aging'], ['done', 'old: long-lived'], ['path', 'old: promoted, may be dead'], ['bad', 'full GC pause']]));
    out.firstChild.innerHTML = 'Eden fills at 200 MB/s, the app\'s allocation rate. When it is full, a <b>young GC</b> copies the few live objects into the empty survivor space and empties eden. An object that survives ' + T + ' young GCs (in this model) is promoted to the old generation. Push the survival rate up and watch promotion, and then full GCs, appear.';

    var el = {};
    function rect(x, y, w, h, c) { var r = k.s('rect', { x: x, y: y, width: w, height: h, rx: 5, class: c }); svg.appendChild(r); return r; }
    function txt(x, y, t, c, a) { var e = k.s('text', { x: x, y: y, class: c || 'p41-t', 'text-anchor': a || 'start', text: t }); svg.appendChild(e); return e; }
    txt(12, 14, 'young generation', 'p41-t b');
    rect(12, 22, 290, 34, 'p41-cell free'); el.eden = rect(12, 22, 0, 34, 'p41-cell s-frontier'); el.edenT = txt(20, 44, '', 'p41-m');
    el.s = [0, 1].map(function (j) { var x = 312 + j * 60; rect(x, 22, 54, 34, 'p41-cell free'); return { bar: rect(x, 22, 0, 34, 'p41-cell s-compare'), lab: txt(x + 27, 70, 'S' + j, 'p41-t', 'middle') }; });
    txt(12, 92, 'old generation, 1024 MB', 'p41-t b');
    rect(12, 100, 416, 30, 'p41-cell free'); el.oldBase = rect(12, 100, 0, 30, 'p41-cell s-done'); el.oldEx = rect(12, 100, 0, 30, 'p41-cell s-path');
    svg.appendChild(k.s('line', { x1: 12 + 416 * 0.9, x2: 12 + 416 * 0.9, y1: 96, y2: 134, stroke: 'var(--v-bad)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
    txt(12 + 416 * 0.9 - 4, 146, 'full GC at 90%', 'p41-t', 'end');
    txt(12, 168, 'pauses, last 20 seconds (taller = longer)', 'p41-t b');
    svg.appendChild(k.s('line', { x1: 12, x2: 428, y1: 226, y2: 226, class: 'p41-edge' }));
    el.tl = k.s('g'); svg.appendChild(el.tl);

    function minorGC() {
      var live = S.eden * surv / 100, kept = [0, live], promo = 0;
      for (var a = 1; a <= T; a++) { var s2 = S.ages[a] * 0.5; if (a + 1 > T) promo += s2; else kept[a + 1] = s2; }
      for (a = 0; a <= T; a++) if (kept[a] == null) kept[a] = 0;
      var cap = edenCap / 8, tot = kept.reduce(function (x, y) { return x + y; }, 0), over = 0;
      if (tot > cap) { over = tot - cap; var need = over; for (a = T; a >= 1 && need > 0; a--) { var take = Math.min(kept[a], need); kept[a] -= take; need -= take; } promo += over; }
      var copied = kept.reduce(function (x, y) { return x + y; }, 0) + promo;
      var pause = 1 + copied * 0.4;
      S.ages = kept; S.act = 1 - S.act; S.eden = 0; S.minor++; S.oldExtra += promo; S.paused += pause;
      S.promoted.push({ t: S.t, mb: promo });
      S.events.push({ t: S.t, ms: pause, full: false });
      S.last = 'young GC copied ' + copied.toFixed(0) + ' MB: ' + pause.toFixed(1) + ' ms' + (over > 0 ? ' (survivor space overflowed)' : '');
      if (over > 0) out.firstChild.innerHTML = 'The survivors (' + tot.toFixed(0) + ' MB) did not fit in a survivor space of ' + cap.toFixed(0) + ' MB, so ' + over.toFixed(0) + ' MB went straight to the old generation. This is <dfn>premature promotion</dfn>: objects that may die soon now fill the old generation, which only a much more expensive collection can clean.';
      if (BASE + S.oldExtra > OLDCAP * 0.9) {
        S.oldExtra *= 0.25;
        var fp = (BASE + S.oldExtra) * 0.6 + 20;
        S.full++; S.paused += fp; S.events.push({ t: S.t, ms: fp, full: true });
        S.last = 'full GC: ' + fp.toFixed(0) + ' ms';
        out.firstChild.innerHTML = 'The old generation passed 90%, so the collector ran a <b>full GC</b> over the whole heap: ' + fp.toFixed(0) + ' ms in this model, far longer than a young GC, because it must trace every live object in the old generation. Most of the promoted data had died by now, which is exactly the waste premature promotion causes.';
      }
    }
    var nextPaint = 0;
    k.loop(function (dt) {
      S.t += dt;
      S.eden += RATE * dt / 1000;
      if (S.eden >= edenCap) minorGC();
      if (S.t < nextPaint) return;
      nextPaint = S.t + 50;
      el.eden.setAttribute('width', 290 * Math.min(1, S.eden / edenCap));
      el.edenT.textContent = 'eden ' + Math.round(S.eden) + ' / ' + edenCap + ' MB';
      var cap = edenCap / 8, tot = S.ages.reduce(function (x, y) { return x + y; }, 0);
      el.s.forEach(function (s, j) { s.bar.setAttribute('width', j === S.act ? 54 * Math.min(1, tot / cap) : 0); s.lab.textContent = 'S' + j + (j === S.act ? ': ' + Math.round(tot) + ' MB' : ''); });
      el.oldBase.setAttribute('width', 416 * BASE / OLDCAP);
      el.oldEx.setAttribute('x', 12 + 416 * BASE / OLDCAP); el.oldEx.setAttribute('width', 416 * Math.min(OLDCAP - BASE, S.oldExtra) / OLDCAP);
      el.tl.textContent = '';
      S.events = S.events.filter(function (e) { return S.t - e.t < 20000; });
      S.events.forEach(function (e) {
        var x = 428 - (S.t - e.t) / 20000 * 416, h = Math.min(48, 4 + Math.log2(1 + e.ms) * 5.5);
        el.tl.appendChild(k.s('rect', { x: x - 2, y: 226 - h, width: 4, height: h, rx: 1.5, fill: e.full ? 'var(--v-bad)' : 'var(--v-active)' }));
      });
      lastEl.textContent = S.last ? 'last pause: ' + S.last : 'no pause yet';
      S.promoted = S.promoted.filter(function (p) { return S.t - p.t < 10000; });
      var pr = S.promoted.reduce(function (s, p) { return s + p.mb; }, 0) / Math.min(10, Math.max(1, S.t / 1000));
      mProm.set(pr.toFixed(1) + ' MB/s', pr / 20 * 100, pr > 10 ? 'var(--v-bad)' : pr > 2 ? 'var(--v-compare)' : 'var(--v-done)');
      var share = S.t ? S.paused / S.t * 100 : 0;
      mPause.set(share.toFixed(2) + '%', share * 10, share > 5 ? 'var(--v-bad)' : 'var(--v-active)');
      var oldPct = (BASE + S.oldExtra) / OLDCAP * 100;
      mOld.set(Math.round(BASE + S.oldExtra) + ' / ' + OLDCAP + ' MB', oldPct, oldPct > 80 ? 'var(--v-bad)' : 'var(--v-done)');
      mMinor.set(S.minor + ' (full: ' + S.full + ')', Math.min(100, S.minor), 'var(--v-active)');
    });
  });

  /* ==================================================================
     7. Tri-colour marking and write barriers
     ================================================================== */
  DSA.viz('p41-tri', function (body, k) {
    css();
    var NODES = [
      { id: 'root', x: 34, y: 112, root: true }, { id: 'A', x: 112, y: 112 }, { id: 'B', x: 205, y: 48 }, { id: 'C', x: 305, y: 72 }, { id: 'F', x: 400, y: 72 },
      { id: 'D', x: 205, y: 176 }, { id: 'E', x: 305, y: 176 }, { id: 'G', x: 400, y: 176 }
    ];
    var EDGES = [{ a: 'root', b: 'A' }, { a: 'A', b: 'B' }, { a: 'A', b: 'D' }, { a: 'B', b: 'C' }, { a: 'C', b: 'F' }, { a: 'D', b: 'E' }, { a: 'G', b: 'E' }, { a: 'A', b: 'C', curve: 8 }];
    var barrier = 'none', col, grey, edges, moved, swept;
    var svg = k.s('svg', { viewBox: '0 0 440 214', role: 'img', 'aria-label': 'An object graph being marked white, grey and black, with a mutator that moves a reference' });
    var G = objGraph(k, { nodes: NODES, edges: EDGES });
    svg.appendChild(G.el);
    var out = note(k), chips = k.h('div', { class: 'p41-chips' });
    var seg = k.seg([['none', 'No barrier'], ['ins', 'Insertion barrier'], ['satb', 'SATB barrier']], barrier, function (v) { barrier = v; reset(); }, { name: 'Barrier',
      help: 'Code the JVM runs on every reference store while marking is on. With <b>No barrier</b> the mutator\'s move hides C and the sweep frees it while A still uses it. The <b>insertion barrier</b> shades C grey when A stores it; the <b>SATB barrier</b> shades C grey when B\'s reference to it is overwritten. Either way C survives.' });
    var bStep = k.button('Mark one step', step, 'primary'), bMove = k.button('Mutator: A takes C, B drops it', move), bFin = k.button('Finish and sweep', finish);
    var acts = k.tools(bStep, bMove, bFin, k.button('Reset', reset));
    k.explain('Mark, Mutator, Finish', '<b>Mark one step</b> scans the next grey object and turns it black. <b>Mutator</b> runs the program\'s store: A now points at C and B no longer does. <b>Finish and sweep</b> marks the rest and frees every white object. Press them in that order, once each, to see an object lost or saved.', acts);
    body.appendChild(k.tools(seg));
    body.appendChild(acts);
    body.appendChild(k.stage(svg));
    body.appendChild(chips);
    body.appendChild(out);
    body.appendChild(k.legend([[null, 'white: not reached'], ['frontier', 'grey: reached, fields not scanned'], ['done', 'black: scanned'], ['bad', 'freed while still in use']]));

    function reset() {
      col = {}; NODES.forEach(function (n) { if (!n.root) col[n.id] = 'white'; });
      edges = { 'root>A': 1, 'A>B': 1, 'A>D': 1, 'B>C': 1, 'C>F': 1, 'D>E': 1, 'G>E': 1 };
      col.A = 'grey'; grey = ['A']; moved = false; swept = null;
      draw(null);
      out.firstChild.innerHTML = 'Marking has just started: the root\'s target A is <b>grey</b>. The program (the <dfn>mutator</dfn>) keeps running while the collector marks. Press <b>Mark one step</b> once, so A is black, B is grey and C is still white. Then let the mutator move the reference to C.' + (barrier === 'none' ? '' : barrier === 'ins' ? ' The <b>insertion barrier</b> runs on every reference store.' : ' The <b>SATB barrier</b> runs before every reference overwrite.');
    }
    function kids(x) { return Object.keys(edges).filter(function (e) { return edges[e] && e.split('>')[0] === x; }).map(function (e) { return e.split('>')[1]; }); }
    function draw(active, extra) {
      var ns = {}, hid = {}, es = extra || {};
      Object.keys(col).forEach(function (id) { ns[id] = col[id] === 'grey' ? 'frontier' : col[id] === 'black' ? 'done' : null; });
      if (active) ns[active] = 'active';
      if (swept) Object.keys(swept).forEach(function (id) { ns[id] = swept[id]; });
      EDGES.forEach(function (e) { var kk = e.a + '>' + e.b; if (!edges[kk]) hid[kk] = 1; });
      G.set({ node: ns, hidden: hid, edge: es });
      chips.textContent = '';
      chips.appendChild(k.h('b', { style: { marginRight: '4px' } }, 'grey worklist:'));
      if (!grey.length) chips.appendChild(k.h('span', 'empty'));
      grey.forEach(function (g, i) { chips.appendChild(k.h('span', { class: i === 0 ? 'hot' : '' }, g)); });
      bStep.disabled = !grey.length || !!swept; bFin.disabled = !!swept; bMove.disabled = moved || !!swept;
    }
    function shade(x) { if (col[x] === 'white') { col[x] = 'grey'; grey.push(x); return true; } return false; }
    function step() {
      if (!grey.length) return;
      var x = grey.shift(), ch = kids(x), news = ch.filter(function (c) { return col[c] === 'white'; });
      ch.forEach(shade); col[x] = 'black';
      var es = {}; ch.forEach(function (c) { es[x + '>' + c] = 'active'; });
      draw(x, es);
      out.firstChild.innerHTML = 'Scan <b>' + x + '</b>: ' + (ch.length ? 'it points at ' + ch.join(', ') + (news.length ? '; shade the white one' + (news.length > 1 ? 's' : '') + ' (' + news.join(', ') + ') grey.' : ', none of them white.') : 'no references.') + ' ' + x + ' is now <b>black</b>: the collector will not look at it again in this cycle.' +
        (x === 'A' && !moved ? ' Now A is black, B is grey and C is white: try the mutator move.' : '') + (!grey.length ? ' No grey objects remain: press Finish and sweep.' : '');
    }
    function move() {
      if (moved) return;
      moved = true;
      var cWas = col.C, aWas = col.A, msg = '';
      edges['A>C'] = 1;
      msg = 'The mutator runs <code>a.next = b.next; b.next = null;</code>. First it stores a reference to C into A' + (aWas === 'black' ? ', which is <b>black</b>' : '') + '. ';
      if (barrier === 'ins' && col.C === 'white') { shade('C'); msg += 'The <b>insertion barrier</b> sees a reference to a white object being stored and shades C grey. '; }
      edges['B>C'] = 0;
      msg += 'Then it clears B\'s reference to C. ';
      if (barrier === 'satb' && col.C === 'white') { shade('C'); msg += 'The <b>SATB barrier</b> sees the old value C being overwritten and shades it grey, keeping the snapshot taken when marking began. '; }
      if (cWas !== 'white') msg += 'C was already ' + cWas + ', so the collector had found it: nothing can go wrong now. Reset and move earlier to see the problem.';
      else if (col.C === 'white' && aWas === 'black') msg += '<b>Danger.</b> C is white. The only object that points at it is A, and A is black, so the collector will never scan A again. Both conditions for losing an object now hold: a black object points at a white one, and no grey object can reach it. Press Finish and sweep.';
      else if (col.C === 'white') msg += 'A is not black yet, so the collector will still scan A and find C.';
      else msg += 'C is grey, so it will be scanned and kept.';
      draw(null, { 'A>C': 'compare' });
      out.firstChild.innerHTML = msg;
    }
    function finish() {
      var n = 0;
      while (grey.length) { var x = grey.shift(); kids(x).forEach(shade); col[x] = 'black'; n++; }
      var reach = {}, st = ['A'];
      while (st.length) { var y = st.pop(); if (reach[y]) continue; reach[y] = 1; kids(y).forEach(function (c) { st.push(c); }); }
      swept = {};
      var lost = [], garbage = [];
      Object.keys(col).forEach(function (id) { if (col[id] === 'white') { if (reach[id]) { swept[id] = 'bad'; lost.push(id); } else { swept[id] = 'dim'; garbage.push(id); } } });
      draw(null);
      out.firstChild.innerHTML = 'Marking finished (' + n + ' more step' + (n === 1 ? '' : 's') + '), and the sweep frees every white object. ' + (garbage.length ? list(garbage) + ' ' + (garbage.length > 1 ? 'were' : 'was') + ' real garbage. ' : '') +
        (lost.length ? '<b>' + list(lost) + ' ' + (lost.length > 1 ? 'were' : 'was') + ' freed while A still points at C.</b> The next read of <code>a.next</code> uses freed memory: a crash or silent corruption. This is why every concurrent collector needs a barrier. Switch to the insertion or SATB barrier and repeat.' : (moved ? 'Nothing reachable was lost.' + (barrier !== 'none' ? ' The barrier shaded C grey at the moment of the move, so the collector scanned it.' : '') : 'The mutator did nothing this time, so marking was exact.'));
    }
    function list(a) { return a.join(', '); }
    reset();
  });

  /* ==================================================================
     8. G1: a heap of regions
     ================================================================== */
  DSA.viz('p41-g1', function (body, k) {
    css();
    var COLS = 8, NR = 48, RMB = 2, YOUNG = 8, BUDGET = 4, R, rnd, lastPause = 0, gcs = 0;
    var svg = k.s('svg', { viewBox: '0 0 440 330', role: 'img', 'aria-label': 'A G1 heap of 48 regions, each eden, survivor, old, humongous or free' });
    var out = note(k), vars = k.vars();
    body.appendChild(k.tools(
      k.button('Run the app', allocate, 'primary', 'Allocates into up to 3 more eden regions. When eden reaches 8 regions a young GC runs: it copies the few live objects into survivor regions and frees all of eden at once.'),
      k.button('Allocate a 5 MB array', humongous, null, 'An array bigger than half a 2 MB region is humongous: it needs 3 free regions in a row. Press it 6 times from the start: the sixth fails with 15 regions still free, because no 3 of them are next to each other.'),
      k.button('Mark, then mixed GC', mixed, null, 'Marking measures the live data in each old region (the % label). The mixed GC then collects the 4 old regions with the least live data, garbage first, and packs their survivors into fewer regions.'),
      k.button('Reset', reset)));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['frontier', 'E: eden'], ['compare', 'S: survivor'], ['done', 'O: old (fill = live data)'], ['path', 'H: humongous'], ['active', 'chosen for collection']]));

    function reset() {
      rnd = k.rng(41); R = []; gcs = 0; lastPause = 0;
      for (var i = 0; i < NR; i++) R.push({ t: 'F', live: 0 });
      var olds = [2, 3, 5, 9, 10, 12, 17, 18, 20, 21, 26, 28, 33, 35, 38, 41];
      olds.forEach(function (i, j) { R[i] = { t: 'O', live: [92, 30, 75, 15, 88, 55, 20, 95, 40, 70, 10, 85, 60, 25, 90, 45][j] }; });
      R[14] = { t: 'H', live: 100, start: true }; R[15] = { t: 'H', live: 100 };
      draw(); out.firstChild.innerHTML = 'The heap is 48 regions of ' + RMB + ' MB. A region has no fixed role: any free region can become eden, survivor, old or part of a humongous object. Press <b>Run the app</b> to fill eden regions.';
    }
    function free() { var a = []; R.forEach(function (r, i) { if (r.t === 'F') a.push(i); }); return a; }
    function count(t) { return R.filter(function (r) { return r.t === t; }).length; }
    function take(t, live) { var f = free(); if (!f.length) return -1; var i = f[0]; R[i] = { t: t, live: live }; return i; }
    function allocate() {
      var added = 0;
      for (var j = 0; j < 3; j++) { if (count('E') >= YOUNG) break; if (take('E', 100) >= 0) added++; }
      if (count('E') >= YOUNG) { draw(); young(); return; }
      draw();
      out.firstChild.innerHTML = added ? 'The app allocated into ' + added + ' fresh eden region' + (added > 1 ? 's' : '') + '. When eden reaches ' + YOUNG + ' regions (G1 sizes this to meet its pause goal), a young collection starts.' : 'No free region left for eden. A real JVM would now run a full GC.';
    }
    function young() {
      var hot = {};
      R.forEach(function (r, i) { if (r.t === 'E' || r.t === 'S') hot[i] = 1; });
      draw(hot);
      var liveE = 0, liveS = 0;
      R.forEach(function (r, i) {
        if (r.t === 'E') { liveE += 8 + rnd() * 10; R[i] = { t: 'F', live: 0 }; }
        else if (r.t === 'S') { liveS += r.live * 0.5; R[i] = { t: 'F', live: 0 }; }
      });
      R.forEach(function (r) { if (r.t === 'O') r.live = Math.max(5, r.live - rnd() * 12); });
      var sRegions = Math.max(1, Math.ceil(liveE / 100)), per = liveE / sRegions, promoted = Math.ceil(liveS / 100);
      for (var j = 0; j < sRegions; j++) take('S', Math.round(per));
      for (j = 0; j < promoted; j++) take('O', Math.round(liveS / promoted));
      gcs++; lastPause = Math.round(2 + (liveE + liveS) * 0.08 * RMB);
      setTimeout(function () { draw(); }, k.reduced ? 0 : 450);
      out.firstChild.innerHTML = '<b>Young GC.</b> All eden and survivor regions form the <dfn>collection set</dfn>. Their live objects (about ' + Math.round(liveE / 100 * RMB * 10) / 10 + ' MB from eden) are copied into ' + sRegions + ' new survivor region' + (sRegions > 1 ? 's' : '') + (promoted ? ' and older survivors into ' + promoted + ' old region' + (promoted > 1 ? 's' : '') : '') + '; the evacuated regions become free whole. Old regions were not touched, but some of their objects died meanwhile.';
    }
    function mixed() {
      var olds = [];
      R.forEach(function (r, i) { if (r.t === 'O') olds.push(i); });
      if (!olds.length) { out.firstChild.innerHTML = 'There are no old regions to collect.'; return; }
      olds.sort(function (a, b) { return R[a].live - R[b].live; });
      var pick = olds.slice(0, BUDGET), hot = {}, live = 0;
      pick.forEach(function (i) { hot[i] = 1; live += R[i].live; });
      draw(hot);
      out.firstChild.innerHTML = '<b>Concurrent marking</b> ran while the app kept going and measured how much live data each old region holds. Sort old regions by garbage and take the ' + pick.length + ' with the most (live ' + pick.map(function (i) { return Math.round(R[i].live) + '%'; }).join(', ') + '): <dfn>garbage first</dfn>, which gives G1 its name.';
      setTimeout(function () {
        pick.forEach(function (i) { R[i] = { t: 'F', live: 0 }; });
        var need = Math.ceil(live / 100);
        for (var j = 0; j < need; j++) take('O', Math.round(live / need));
        gcs++; lastPause = Math.round(2 + live * 0.08 * RMB);
        draw();
        out.firstChild.innerHTML += ' Their live data, ' + Math.round(live / 100 * RMB * 10) / 10 + ' MB, now fits in ' + need + ' region' + (need === 1 ? '' : 's') + ', so ' + (pick.length - need) + ' region' + (pick.length - need === 1 ? ' was' : 's were') + ' freed. This model always takes 4. A bigger number frees more per pause but makes that pause longer; G1 picks the number from its pause goal (<code>-XX:MaxGCPauseMillis</code>, 200 ms by default).';
      }, k.reduced ? 0 : 900);
    }
    function humongous() {
      var need = Math.ceil(5 / RMB), run = -1;
      for (var i = 0; i + need <= NR && run < 0; i++) {
        var ok = true; for (var j = i; j < i + need; j++) if (R[j].t !== 'F') { ok = false; break; }
        if (ok) run = i;
      }
      var f = free().length;
      if (run < 0) { out.firstChild.innerHTML = '<b>No room.</b> A 5 MB array is <dfn>humongous</dfn> (at least half a region), so it needs ' + need + ' free regions <em>next to each other</em>. There are ' + f + ' free regions, but no ' + need + ' in a row. G1 must collect first, and if that does not help, it falls back to a full GC. Run a mixed GC and try again.'; draw(); return; }
      for (j = run; j < run + need; j++) R[j] = { t: 'H', live: 100, start: j === run };
      draw();
      out.firstChild.innerHTML = 'A 5 MB array is <dfn>humongous</dfn>: bigger than half a ' + RMB + ' MB region. It goes straight into ' + need + ' contiguous free regions (' + run + ' to ' + (run + need - 1) + '), never into eden, and is never copied. The unused part of the last region is wasted until the array dies.';
    }
    function draw(hot) {
      hot = hot || {};
      svg.textContent = '';
      var W = 52, GAP = 2, X0 = 8, Y0 = 6;
      R.forEach(function (r, i) {
        var x = X0 + (i % COLS) * (W + GAP), y = Y0 + Math.floor(i / COLS) * (W + GAP);
        var st = r.t === 'E' ? 'frontier' : r.t === 'S' ? 'compare' : r.t === 'H' ? 'path' : null;
        if (hot[i]) st = 'active';
        if (r.t === 'O' && !hot[i]) {
          svg.appendChild(k.s('rect', { class: 'p41-cell free', x: x, y: y, width: W, height: W, rx: 6, style: { strokeDasharray: 'none', stroke: 'var(--v-done)' } }));
          var h = (W - 4) * r.live / 100;
          svg.appendChild(k.s('rect', { class: 'p41-cell s-done', x: x + 2, y: y + W - 2 - h, width: W - 4, height: h, rx: 4, style: { opacity: 0.75 } }));
        } else svg.appendChild(k.s('rect', { class: cls('p41-cell', r.t === 'F' && !hot[i] ? 'free' : st), x: x, y: y, width: W, height: W, rx: 6 }));
        var lab = r.t === 'F' ? '' : r.t === 'O' ? Math.round(r.live) + '%' : r.t === 'H' ? (r.start ? 'H' : 'H+') : r.t;
        if (lab) svg.appendChild(k.s('text', { class: 'p41-ct', x: x + W / 2, y: y + W / 2, text: lab, style: r.t === 'O' && !hot[i] ? { fill: 'var(--text)' } : null }));
      });
      vars.set({ free: count('F'), eden: count('E'), survivor: count('S'), old: count('O'), humongous: count('H'), 'last pause (model)': gcs ? lastPause + ' ms' : 'none' });
    }
    reset();
  });

  /* ==================================================================
     9. Container memory budget
     ================================================================== */
  DSA.viz('p41-budget', function (body, k) {
    css();
    var lim = 2048, pct = 60, threads = 200, DIRECT = 64, META = 128;   // 64 MB of direct buffers, 128 MB of metaspace
    var svg = k.s('svg', { viewBox: '0 0 440 140', role: 'img', 'aria-label': 'A stacked bar of JVM memory parts against the container limit' });
    var out = note(k), vars = k.vars();
    var mb = function (v) { return v >= 1024 ? (v / 1024).toFixed(v % 1024 ? 1 : 0) + ' GB' : v + ' MB'; };
    body.appendChild(k.tools(
      k.slider({ label: 'container limit', name: 'Container limit', min: 512, max: 8192, step: 256, value: lim, fmt: mb, width: 150, on: function (v) { lim = v; draw(); },
        help: 'The memory the container may use before the kernel kills it. The heap grows with it, but most of the rest does not, so a small container like 1 GB has little headroom left at the same percentage.' }),
      k.slider({ label: 'MaxRAMPercentage', min: 25, max: 95, step: 5, value: pct, fmt: function (v) { return v + '%'; }, width: 150, on: function (v) { pct = v; draw(); },
        help: 'The share of the limit the JVM uses as maximum heap (-Xmx). Raise it and the heap bar grows while the other parts stay the same size, so headroom shrinks and then goes negative: the process is over the limit with a heap that is not even full.' }),
      k.slider({ label: 'threads', name: 'Threads', min: 50, max: 1000, step: 50, value: threads, width: 130, on: function (v) { threads = v; draw(); },
        help: 'Platform threads, each with up to 1 MB of stack outside the heap. Raise it to 800 and the stacks bar alone takes 800 MB, so a heap size that fitted before no longer does.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['frontier', 'heap'], ['compare', 'GC data'], ['done', 'metaspace, code'], ['path', 'thread stacks'], ['active', 'direct buffers'], [null, 'other native']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    function draw() {
      var heap = Math.floor(lim * pct / 100), gc = Math.round(heap * 0.05), code = 64, stacks = threads, other = 60;
      var parts = [['heap', heap, 'frontier'], ['GC data', gc, 'compare'], ['metaspace', META, 'done'], ['code', code, 'done'], ['stacks', stacks, 'path'], ['direct', DIRECT, 'active'], ['other', other, null]];
      var total = parts.reduce(function (s, p) { return s + p[1]; }, 0), scale = 416 / Math.max(lim, total) , x = 12;
      svg.textContent = '';
      svg.appendChild(k.s('text', { class: 'p41-t b', x: 12, y: 16, text: 'what the JVM process uses, left to right' }));
      parts.forEach(function (p, i) {
        var w = p[1] * scale;
        svg.appendChild(k.s('rect', { class: cls('p41-cell', p[2]), x: x, y: 28, width: Math.max(0, w - 1), height: 40, rx: 3 }));
        if (w > 46) svg.appendChild(k.s('text', { class: 'p41-ct', x: x + w / 2, y: 48, text: p[0] }));
        x += w;
      });
      var lx = 12 + lim * scale, over = total > lim;
      svg.appendChild(k.s('line', { x1: lx, x2: lx, y1: 22, y2: 92, stroke: over ? 'var(--v-bad)' : 'var(--text)', 'stroke-width': 2.5 }));
      svg.appendChild(k.s('text', { class: 'p41-t b', x: Math.min(lx, 428), y: 108, 'text-anchor': lx > 300 ? 'end' : 'start', style: over ? { fill: 'var(--v-bad)' } : null, text: 'container limit ' + mb(lim) }));
      svg.appendChild(k.s('text', { class: 'p41-t', x: 12, y: 130, text: 'heap ' + mb(heap) + ' + everything else ' + mb(total - heap) + ' = ' + mb(total) }));
      vars.set({ '-Xmx': mb(heap), 'non-heap': mb(total - heap), headroom: over ? '−' + mb(total - lim) : mb(lim - total) });
      out.firstChild.innerHTML = (over ? '<b>Over the limit by ' + mb(total - lim) + '.</b> Under load the kernel\'s OOM killer ends the process (exit code 137, <code>OOMKilled</code> in Kubernetes). Java never throws <code>OutOfMemoryError</code> for this, because the heap itself was not full. Lower the percentage or the thread count, or raise the limit.'
        : total > lim * 0.9 ? '<b>Tight:</b> less than 10% headroom. A traffic spike that starts more threads or buffers can push the process over the limit.'
        : '<b>Fits</b> with ' + mb(lim - total) + ' to spare.') +
        ' Parts besides the heap: metaspace (class metadata), code cache (JIT-compiled code), up to 1 MB of stack per platform thread, direct <code>ByteBuffer</code>s, GC bookkeeping and native libraries. The GC data, code and other sizes here are rough planning figures, not measurements: use <code>-XX:NativeMemoryTracking=summary</code> to see your own.';
    }
    draw();
  });
})();
