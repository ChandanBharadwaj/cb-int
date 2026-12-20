/* Widgets for pages/31-caching-eviction.html
   p31-race      one request stream replayed through FIFO, LRU, CLOCK, LFU, W-TinyLFU and Belady's optimum
   p31-lru       LRU as hash map + linked list, stepped over the reader's own key sequence
   p31-clock     CLOCK face: reference bits and a sweeping hand, driven by tapping keys
   p31-duel      TinyLFU admission: frequency sketch, window, main region, newcomer against victim
   p31-stampede  timeline of a hot key expiring: no protection, single flight, early refresh      */
(function () {
  'use strict';

  function h32(str, seed) {
    var x = (2166136261 ^ (seed || 0)) >>> 0;
    for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
    x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
    return x >>> 0;
  }
  function pct(x) { return (x * 100).toFixed(1) + '%'; }
  function css() {
    if (document.getElementById('p31-style')) return;
    var st = document.createElement('style');
    st.id = 'p31-style';
    st.textContent =
      '.p31-regions{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0 4px}' +
      '.p31-region{border:1.5px dashed var(--border-strong);border-radius:12px;padding:8px 10px 10px;min-width:0}' +
      '.p31-region.grow{flex:1 1 200px}' +
      '.p31-region .t{font-size:.7rem;font-weight:750;text-transform:uppercase;letter-spacing:.07em;color:var(--text-soft);margin-bottom:6px}' +
      '.p31-chip{display:inline-grid;place-items:center;min-width:38px;height:34px;padding:0 6px;border-radius:9px;background:var(--f,var(--v-idle));color:var(--i,var(--v-idle-ink));border:1.6px solid var(--l,var(--v-idle-line));font:700 .9rem var(--mono);margin:0 6px 0 0;transition:background .3s}' +
      '.p31-chip.none{background:none;border-style:dashed;color:var(--text-soft);font-weight:500}' +
      '.p31-duel{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;margin:10px 0 0}' +
      '.p31-side{border:1.6px solid var(--l,var(--border));border-radius:12px;padding:8px 10px;background:var(--bg-card);min-width:0}' +
      '.p31-side .r{font-size:.7rem;font-weight:750;text-transform:uppercase;letter-spacing:.06em;color:var(--text-soft)}' +
      '.p31-side .n{font:700 1.05rem var(--mono);color:var(--text);margin:2px 0 6px}' +
      '.p31-side .n span{font:500 .8rem var(--sans);color:var(--text-soft)}' +
      '.p31-vs{font:700 .8rem var(--mono);color:var(--text-soft)}' +
      '.p31-keys{display:flex;flex-wrap:wrap;gap:6px}' +
      '.p31-keys .viz-btn{min-width:38px;padding:0 8px;font-family:var(--mono)}';
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------
     1. The race: one stream, six policies
     ------------------------------------------------------------------ */
  DSA.viz('p31-race', function (body, k) {
    var N = 3000, U = 400, pattern = 'skew', cap = 30, res = null, progress = N, playing = false;
    var ORDER = ['fifo', 'lru', 'clock', 'lfu', 'tiny', 'opt'];
    var NAME = { fifo: 'FIFO', lru: 'LRU', clock: 'CLOCK', lfu: 'LFU', tiny: 'W-TinyLFU', opt: 'Optimal' };

    function trace() {
      var rnd = k.rng(3131), cdf = [], sum = 0, out = [], scan = 5000, r;
      for (r = 0; r < U; r++) { sum += 1 / (r + 1); cdf.push(sum); }
      for (var i = 0; i < N; i++) {
        if (pattern === 'scan' && i >= N * 0.4 && i < N * 0.55) { out.push(scan++); continue; }
        var u = rnd() * sum, lo = 0, hi = U - 1;
        while (lo < hi) { var mid = (lo + hi) >> 1; if (cdf[mid] < u) lo = mid + 1; else hi = mid; }
        out.push(pattern === 'shift' ? (lo + Math.floor(i / 750) * 97) % U : lo);
      }
      return out;
    }
    var POLICY = {
      fifo: function (t, c) {
        var q = [], set = new Set();
        return t.map(function (key) {
          if (set.has(key)) return 1;
          if (q.length === c) set.delete(q.shift());
          q.push(key); set.add(key); return 0;
        });
      },
      lru: function (t, c) {
        var m = new Map();
        return t.map(function (key) {
          if (m.has(key)) { m.delete(key); m.set(key, 1); return 1; }
          if (m.size === c) m.delete(m.keys().next().value);
          m.set(key, 1); return 0;
        });
      },
      clock: function (t, c) {
        var keys = [], used = [], slot = new Map(), hand = 0;
        return t.map(function (key) {
          if (slot.has(key)) { used[slot.get(key)] = 1; return 1; }
          var s;
          if (keys.length < c) s = keys.length;
          else {
            while (used[hand]) { used[hand] = 0; hand = (hand + 1) % c; }
            s = hand; slot.delete(keys[s]); hand = (hand + 1) % c;
          }
          keys[s] = key; used[s] = 0; slot.set(key, s); return 0;
        });
      },
      lfu: function (t, c) {
        var m = new Map();
        return t.map(function (key) {
          if (m.has(key)) { m.set(key, m.get(key) + 1); return 1; }
          if (m.size === c) {
            var worst = null, wf = Infinity;
            m.forEach(function (f, kk) { if (f < wf) { wf = f; worst = kk; } });
            m.delete(worst);
          }
          m.set(key, 1); return 0;
        });
      },
      tiny: function (t, c) {
        var win = new Map(), prob = new Map(), prot = new Map(), freq = new Map(), adds = 0;
        var mainCap = c - 1, protCap = Math.max(1, Math.floor(mainCap * 0.8));
        function oldest(m) { return m.keys().next().value; }
        function est(key) { return freq.get(key) || 0; }
        return t.map(function (key) {
          freq.set(key, Math.min(15, est(key) + 1));
          if (++adds >= c * 10) { adds = 0; freq.forEach(function (f, kk) { if (f >> 1) freq.set(kk, f >> 1); else freq.delete(kk); }); }
          if (win.has(key)) { win.delete(key); win.set(key, 1); return 1; }
          if (prot.has(key)) { prot.delete(key); prot.set(key, 1); return 1; }
          if (prob.has(key)) {
            prob.delete(key); prot.set(key, 1);
            if (prot.size > protCap) { var o = oldest(prot); prot.delete(o); prob.set(o, 1); }
            return 1;
          }
          win.set(key, 1);
          if (win.size > 1) {
            var cand = oldest(win); win.delete(cand);
            if (prob.size + prot.size < mainCap) prob.set(cand, 1);
            else {
              var from = prob.size ? prob : prot, victim = oldest(from);
              if (est(cand) > est(victim)) { from.delete(victim); prob.set(cand, 1); }
            }
          }
          return 0;
        });
      },
      opt: function (t, c) {
        var next = new Array(t.length), last = new Map(), i;
        for (i = t.length - 1; i >= 0; i--) { next[i] = last.has(t[i]) ? last.get(t[i]) : Infinity; last.set(t[i], i); }
        var m = new Map();   /* key -> index of its next use */
        return t.map(function (key, idx) {
          if (m.has(key)) { m.set(key, next[idx]); return 1; }
          if (next[idx] === Infinity) return 0;   /* never used again: not worth a slot */
          if (m.size === c) {
            var far = null, fn = next[idx];
            m.forEach(function (n, kk) { if (n > fn) { fn = n; far = kk; } });
            if (far === null) return 0;
            m.delete(far);
          }
          m.set(key, next[idx]); return 0;
        });
      }
    };
    function compute() {
      var t = trace();
      res = {};
      ORDER.forEach(function (id) {
        var hits = POLICY[id](t, cap), cum = [0];
        for (var i = 0; i < hits.length; i++) cum.push(cum[i] + hits[i]);
        res[id] = cum;
      });
    }

    var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'hit rate of six eviction policies on the same requests' });
    var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    var ROW = 35, TOP = 36, BX = 92, BW = 150, SX = 300, SW = 134, WIN = 200;

    function draw() {
      svg.textContent = '';
      var p = Math.max(1, Math.floor(progress)), rate = {}, best = null;
      ORDER.forEach(function (id) { rate[id] = res[id][p] / p; if (id !== 'opt' && (best === null || rate[id] > rate[best])) best = id; });
      svg.appendChild(k.s('text', { x: BX + BW / 2, y: 12, class: 'g-wt', style: { fontSize: '12px' }, text: 'hit rate so far' }));
      svg.appendChild(k.s('text', { x: SX + SW / 2, y: 12, class: 'g-wt', style: { fontSize: '12px' }, text: 'last ' + WIN + ' requests' }));
      ORDER.forEach(function (id, r) {
        var y = TOP + r * ROW, st = id === 'opt' ? 'path' : id === best ? 'done' : 'frontier';
        svg.appendChild(k.s('text', { x: 4, y: y, class: 'g-wt', style: { fontSize: '13px', textAnchor: 'start', fill: 'var(--text)' }, text: NAME[id] }));
        svg.appendChild(k.s('rect', { x: BX, y: y - 9, width: BW, height: 18, rx: 5, fill: 'var(--bg-inset)' }));
        svg.appendChild(k.s('g', { class: 'g-node s-' + st }, k.s('rect', { x: BX, y: y - 9, width: Math.max(2, BW * rate[id]), height: 18, rx: 5 })));
        svg.appendChild(k.s('text', { x: BX + BW + 6, y: y, class: 'g-wt', style: { fontSize: '13px', textAnchor: 'start', fill: 'var(--text)' }, text: pct(rate[id]) }));
        /* sparkline */
        svg.appendChild(k.s('rect', { x: SX, y: y - 13, width: SW, height: 26, rx: 4, fill: 'var(--bg-inset)' }));
        if (pattern === 'scan') svg.appendChild(k.s('rect', { x: SX + SW * 0.4, y: y - 13, width: SW * 0.15, height: 26, fill: 'var(--v-bad)', opacity: 0.22 }));
        if (pattern === 'shift') [0.25, 0.5, 0.75].forEach(function (f) {
          svg.appendChild(k.s('line', { x1: SX + SW * f, x2: SX + SW * f, y1: y - 13, y2: y + 13, stroke: 'var(--v-bad)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
        });
        var d = '', cum = res[id];
        for (var q = WIN; q <= p; q += 40) {
          var v = (cum[q] - cum[q - WIN]) / WIN;
          d += (d ? ' L' : 'M') + (SX + SW * q / N).toFixed(1) + ',' + (y + 11 - 22 * v).toFixed(1);
        }
        if (d) svg.appendChild(k.s('path', { d: d, class: 'g-edge s-' + st, style: { strokeWidth: '2px' } }));
      });
      svg.appendChild(k.s('text', { x: SX, y: 244, class: 'g-wt', style: { fontSize: '12px', textAnchor: 'start' }, text: 'request 1' }));
      svg.appendChild(k.s('text', { x: SX + SW, y: 244, class: 'g-wt', style: { fontSize: '12px', textAnchor: 'end' }, text: N.toLocaleString('en-US') }));
      if (p < N) { note.firstChild.innerHTML = 'Replaying request <b>' + p.toLocaleString('en-US') + '</b> of ' + N.toLocaleString('en-US') + ' through all six caches, each holding ' + cap + ' entries.'; return; }
      var why = pattern === 'skew'
        ? 'A few keys get most of the requests. <b>FIFO</b> (' + pct(rate.fifo) + ') ignores hits, so it throws popular keys out on schedule. The policies that track use keep them. No policy can pass <b>Optimal</b> (' + pct(rate.opt) + '), which reads the future.'
        : pattern === 'scan'
          ? 'The shaded band is a scan: ' + Math.round(N * 0.15) + ' keys, each read once. <b>LRU</b> (' + pct(rate.lru) + ') lets every one of them push out a popular key, so its line falls to zero and has to climb back. <b>W-TinyLFU</b> (' + pct(rate.tiny) + ') refuses to admit keys it has seen only once.'
          : 'At each dashed line a different set of keys becomes popular. <b>LFU</b> (' + pct(rate.lfu) + ') has no ageing here, so it keeps the old favourites, whose counts are high, and rejects the new ones. <b>LRU</b> (' + pct(rate.lru) + ') adapts within a few requests.';
      note.firstChild.innerHTML = 'Best real policy on this stream: <b>' + NAME[best] + '</b> at ' + pct(rate[best]) + '. ' + why;
    }
    function restart() { compute(); if (k.reduced) { progress = N; playing = false; } else { progress = 1; playing = true; } draw(); }

    body.appendChild(k.tools(
      k.seg([['skew', 'Skewed'], ['scan', 'Skewed + scan'], ['shift', 'Shifting hot set']], pattern, function (v) { pattern = v; restart(); },
        { name: 'Traffic pattern', help: 'Picks the request stream and replays it. <b>Skewed</b>: a few keys get most requests, so every policy that tracks use beats FIFO. <b>Skewed + scan</b> adds 450 one-off keys in the middle (shaded). Every line drops to zero there, since a key read once can never hit. Afterwards W-TinyLFU is straight back to its old rate, because it refused to admit the scan keys, while LRU let them evict its popular keys and climbs back slowly. <b>Shifting hot set</b> changes the popular keys 3 times (dashed lines): plain LFU clings to the old favourites and falls behind.' }),
      k.slider({ label: 'cache size (entries)', name: 'Cache size', min: 5, max: 120, step: 5, value: cap, on: function (v) { cap = v; compute(); progress = N; playing = false; draw(); },
        help: 'How many of the 400 keys each cache can hold. Every bar grows with it. On the skewed stream FIFO trails W-TinyLFU by about 16 points at 30 entries but only 9 at 120, because a big cache keeps the popular keys whatever the policy; the choice matters most when space is tight.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(note);
    body.appendChild(k.legend([['done', 'best real policy'], ['frontier', 'other policies'], ['path', 'optimal: needs to know the future'], ['bad', 'scan, or hot set changes']]));
    compute(); draw();
    k.loop(function (dt) {
      if (!playing) return;
      progress = Math.min(N, progress + dt * N / 4000);
      if (progress >= N) playing = false;
      draw();
    });
  });

  /* ------------------------------------------------------------------
     2. LRU stepper: hash map on top, linked list below
     ------------------------------------------------------------------ */
  DSA.viz('p31-lru', function (body, k) {
    var seq = ['A', 'B', 'C', 'A', 'D', 'B', 'E', 'A'], cap = 3;
    var tape = k.tape({ name: 'requests', index: false });
    var vars = k.vars();
    var NW = 66, NH = 40, GAP = 34, LY = 128;
    var mid = 'p31ar' + Math.floor(Math.random() * 1e6);
    var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'LRU cache: hash map pointing into a doubly linked list' });
    var defs = k.s('defs', k.s('marker', { id: mid, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, markerUnits: 'userSpaceOnUse', orient: 'auto' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'g-arrow' })));
    var gStatic = k.s('g'), gLines = k.s('g'), gNodes = k.s('g'), gMap = k.s('g');
    svg.appendChild(defs); svg.appendChild(gStatic); svg.appendChild(gLines); svg.appendChild(gNodes); svg.appendChild(gMap);
    var els = {};
    function sx(s) { var total = cap * NW + (cap - 1) * GAP; return (440 - total) / 2 + s * (NW + GAP); }

    function build() {
      var f = [], list = [], hits = 0, misses = 0, marks = [];
      function snap(i, note, o) {
        o = o || {};
        var nodes = (o.nodes || list.map(function (key, s) { return { key: key, slot: s }; }));
        f.push({ i: i, nodes: nodes, chain: o.chain || nodes.filter(function (n) { return !n.lift && !n.gone; }).map(function (n) { return n.slot; }),
          st: o.st || {}, look: o.look, hits: hits, misses: misses, marks: marks.slice(), note: note });
      }
      snap(-1, 'The cache is empty and can hold <b>' + cap + '</b> entries. The list is kept in order of last use: newest at the head (left), oldest at the tail (right).');
      seq.forEach(function (key, i) {
        var at = list.indexOf(key), st = {};
        if (at >= 0) {
          hits++; marks[i] = 'done';
          st[key] = 'compare';
          snap(i, 'get(<b>' + key + '</b>): the hash map has ' + key + ' and hands back a reference to its node. That is one lookup. Nobody walks the list.', { st: st, look: key });
          if (at === 0) { st = {}; st[key] = 'active'; snap(i, key + ' is already at the head, so nothing has to move. <b>Hit</b>.', { st: st }); return; }
          st = {}; st[key] = 'active';
          snap(i, 'Unlink ' + key + ': its two neighbours are pointed at each other (<code>prev.next = next; next.prev = prev</code>). Two pointer writes.', {
            st: st, nodes: list.map(function (kk, s) { return { key: kk, slot: s, lift: kk === key }; }) });
          list.splice(at, 1); list.unshift(key);
          snap(i, 'Link ' + key + ' in at the head. It is now the most recently used, and ' + list[list.length - 1] + ' is next in line to be evicted. <b>Hit</b>.', { st: st });
        } else {
          misses++; marks[i] = 'bad';
          snap(i, 'get(<b>' + key + '</b>): the hash map has no entry for ' + key + '. <b>Miss</b>. Load the value from the slow source, then put it in the cache.');
          var goneNode = null;
          if (list.length === cap) {
            var old = list[list.length - 1]; st[old] = 'bad';
            snap(i, 'The cache is full. The tail node, <b>' + old + '</b>, was used longest ago, so it is the victim. The node stores its own key, which is how the map entry for ' + old + ' can be removed too.', { st: st });
            list.pop(); goneNode = old;
          }
          list.unshift(key); st = {}; st[key] = 'active';
          var nodes = list.map(function (kk, s) { return { key: kk, slot: s }; });
          if (goneNode) nodes.push({ key: goneNode, slot: cap - 1, gone: true });
          snap(i, 'put(<b>' + key + '</b>): a new node is linked in at the head and the map gets an entry pointing at it.' + (goneNode ? ' ' + goneNode + ' is gone.' : ''), { st: st, nodes: nodes });
        }
      });
      snap(seq.length, 'Done: <b>' + hits + '</b> hits and <b>' + misses + '</b> misses. Every step above was a fixed number of pointer writes plus one hash lookup, so get and put are both O(1).');
      return f;
    }

    function draw(fr) {
      tape.set({ items: seq.map(function (v, i) { return { id: 'r' + i, v: v }; }),
        cls: seq.map(function (_, i) { return i === fr.i ? (fr.marks[i] || 'active') + ' lift' : i < fr.i ? fr.marks[i] : null; }),
        ptrs: fr.i >= 0 && fr.i < seq.length ? { now: fr.i } : {} });
      vars.set({ capacity: cap, hits: fr.hits, misses: fr.misses });
      gStatic.textContent = ''; gLines.textContent = ''; gMap.textContent = '';
      gStatic.appendChild(k.s('text', { x: 4, y: 12, class: 'g-wt', style: { fontSize: '12px', textAnchor: 'start' }, text: 'HashMap: key → node' }));
      gStatic.appendChild(k.s('text', { x: sx(0) + NW / 2, y: 188, class: 'g-wt', style: { fontSize: '12px' }, text: 'head: newest' }));
      gStatic.appendChild(k.s('text', { x: sx(cap - 1) + NW / 2, y: 188, class: 'g-wt', style: { fontSize: '12px' }, text: 'tail: evict next' }));
      for (var s = 0; s < cap; s++) gStatic.appendChild(k.s('rect', { x: sx(s), y: LY, width: NW, height: NH, rx: 9, fill: 'none', stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
      var seen = {}, posOf = {};
      fr.nodes.forEach(function (n) {
        seen[n.key] = 1;
        var g = els[n.key];
        if (!g) {
          g = els[n.key] = k.s('g', { class: 'g-node viz-glide' }, k.s('rect', { x: 0, y: 0, width: NW, height: NH, rx: 9 }), k.s('text', { x: NW / 2, y: NH / 2, text: n.key }));
          g.style.transform = 'translate(' + sx(0) + 'px,' + (LY - 50) + 'px)';
          g.style.opacity = 0;
          gNodes.appendChild(g);
          void g.getBoundingClientRect();
        }
        var x = sx(n.slot), y = LY - (n.lift ? 50 : 0) + (n.gone ? 30 : 0);
        g.setAttribute('class', 'g-node viz-glide' + (fr.st[n.key] ? ' s-' + fr.st[n.key] : ''));
        g.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        g.style.opacity = n.gone ? 0 : 1;
        if (!n.gone) posOf[n.key] = { x: x, y: y };
      });
      Object.keys(els).forEach(function (key) { if (!seen[key]) { els[key].remove(); delete els[key]; } });
      /* list arrows between consecutive linked slots */
      for (var c = 0; c + 1 < fr.chain.length; c++) {
        var a = sx(fr.chain[c]) + NW + 2, b = sx(fr.chain[c + 1]) - 2, far = fr.chain[c + 1] - fr.chain[c] > 1;
        gLines.appendChild(k.s('path', { class: 'g-edge' + (far ? ' s-active' : ''), d: 'M' + a + ',' + (LY + 13) + ' L' + b + ',' + (LY + 13), 'marker-end': 'url(#' + mid + ')' }));
        gLines.appendChild(k.s('path', { class: 'g-edge' + (far ? ' s-active' : ''), d: 'M' + b + ',' + (LY + 27) + ' L' + a + ',' + (LY + 27), 'marker-end': 'url(#' + mid + ')' }));
      }
      /* map entries, sorted by key, each with a pointer to its node */
      var keys = Object.keys(posOf).sort(), MW = 46, MG = 18, total = keys.length * MW + Math.max(0, keys.length - 1) * MG;
      keys.forEach(function (key, n) {
        var x = (440 - total) / 2 + n * (MW + MG), hot = fr.look === key, p = posOf[key];
        gLines.appendChild(k.s('path', { class: 'g-edge' + (hot ? ' s-compare' : ' s-dim'), style: hot ? null : { opacity: '.45' }, d: 'M' + (x + MW / 2) + ',50 L' + (p.x + NW / 2) + ',' + (p.y - 2) }));
        gMap.appendChild(k.s('g', { class: 'g-node' + (hot ? ' s-compare' : '') }, k.s('rect', { x: x, y: 22, width: MW, height: 28, rx: 7 }), k.s('text', { x: x + MW / 2, y: 36, text: key })));
      });
      if (!keys.length) gMap.appendChild(k.s('text', { x: 220, y: 38, class: 'g-wt', style: { fontSize: '12px' }, text: '(empty)' }));
    }

    var inSeq = k.input({ label: 'keys to request (2-12 letters or digits)', name: 'Keys to request', value: seq.join(' '), width: 230,
      help: 'The requests, in order. Repeat a key soon after it was used and it is a hit that moves its node to the front. A key unused for a while drifts to the back, and the next miss evicts it.', on: function (v) {
      var parts = String(v).trim().toUpperCase().split(/[\s,]+/).filter(Boolean);
      var ok = parts.length >= 2 && parts.length <= 12 && parts.every(function (p) { return /^[A-Z0-9]$/.test(p); });
      inSeq.bad(!ok);
      if (ok) { seq = parts; player.set(build()); }
    } });
    body.appendChild(k.tools(inSeq, k.slider({ label: 'capacity', name: 'Capacity', min: 2, max: 4, value: cap, width: 110, on: function (v) { cap = v; player.set(build()); },
      help: 'How many nodes the list may hold. Lower it to 2 and the same requests give more misses, because a key is evicted before it comes back.' })));
    body.appendChild(tape.el);
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['compare', 'found through the map'], ['active', 'node being moved or added'], ['bad', 'miss, or the evicted node'], ['done', 'hit']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ------------------------------------------------------------------
     3. CLOCK face
     ------------------------------------------------------------------ */
  DSA.viz('p31-clock', function (body, k) {
    css();
    var N = 8, CX = 220, CY = 150, R = 106, KEYS = 'ABCDEFGHIJKL'.split('');
    var keys, bits, hand, turns, hits, misses, timers = [];
    var svg = k.s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'CLOCK cache: eight slots in a circle with a hand' });
    var handEl = k.s('g', { class: 'viz-glide', style: { transformOrigin: CX + 'px ' + CY + 'px' } },
      k.s('line', { x1: CX, y1: CY, x2: CX, y2: CY - 66, stroke: 'var(--accent)', 'stroke-width': 5, 'stroke-linecap': 'round' }),
      k.s('path', { d: 'M' + (CX - 9) + ',' + (CY - 62) + ' L' + CX + ',' + (CY - 80) + ' L' + (CX + 9) + ',' + (CY - 62) + ' z', fill: 'var(--accent)' }));
    var gSlots = k.s('g');
    svg.appendChild(k.s('circle', { cx: CX, cy: CY, r: R, fill: 'none', stroke: 'var(--border)', 'stroke-width': 1.5, 'stroke-dasharray': '4 5' }));
    svg.appendChild(handEl);
    svg.appendChild(k.s('circle', { cx: CX, cy: CY, r: 8, fill: 'var(--accent)' }));
    svg.appendChild(gSlots);
    var slotEls = [];
    for (var i = 0; i < N; i++) {
      var ang = (-90 + i * 360 / N) * Math.PI / 180, x = CX + R * Math.cos(ang), y = CY + R * Math.sin(ang);
      var tk = k.s('text', { x: x, y: y - 8, style: { fontSize: '16px' } }), tb = k.s('text', { x: x, y: y + 11, style: { fontSize: '12px', fontWeight: '600' } });
      var g = k.s('g', { class: 'g-node' }, k.s('circle', { cx: x, cy: y, r: 28 }), tk, tb);
      g.tk = tk; g.tb = tb; slotEls.push(g); gSlots.appendChild(g);
    }
    var vars = k.vars();
    var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function show(sn) {
      for (var s = 0; s < N; s++) {
        var st = sn.hl[s] || (sn.bits[s] ? 'frontier' : '');
        slotEls[s].setAttribute('class', 'g-node' + (st ? ' s-' + st : ''));
        slotEls[s].tk.textContent = sn.keys[s];
        slotEls[s].tb.textContent = 'bit ' + sn.bits[s];
      }
      handEl.style.transform = 'rotate(' + (sn.turns * 360 / N) + 'deg)';
      vars.set({ hits: sn.hits, misses: sn.misses, 'hand at slot': sn.turns % N });
      note.firstChild.innerHTML = sn.note;
    }
    function request(key) {
      var steps = [];
      function snap(noteHtml, hl) { steps.push({ keys: keys.slice(), bits: bits.slice(), turns: turns, hits: hits, misses: misses, hl: hl || {}, note: noteHtml }); }
      var at = keys.indexOf(key), hl = {};
      if (at >= 0) {
        hits++; bits[at] = 1; hl[at] = 'done';
        snap('<b>' + key + '</b> is cached in slot ' + at + ': a <b>hit</b>. The only work is setting its bit to 1. The hand does not move and nothing is re-linked.', hl);
        return steps;
      }
      misses++;
      snap('<b>' + key + '</b> is not cached: a <b>miss</b>. The cache is full, so the hand starts sweeping from slot ' + hand + ' to find a victim.');
      var passed = 0;
      while (bits[hand]) {
        hl = {}; hl[hand] = 'compare'; bits[hand] = 0; passed++;
        snap('Slot ' + hand + ' holds <b>' + keys[hand] + '</b> with bit 1: it was used since the hand last came by. It gets a second chance. Clear the bit to 0 and move on.', hl);
        hand = (hand + 1) % N; turns++;
      }
      var old = keys[hand]; hl = {}; hl[hand] = 'bad';
      snap('Slot ' + hand + ' holds <b>' + old + '</b> with bit 0: nobody used it for a whole lap of the hand. This is the victim.', hl);
      keys[hand] = key; bits[hand] = 0; hl = {}; hl[hand] = 'active';
      var slot = hand; hand = (hand + 1) % N; turns++;
      snap('<b>' + key + '</b> replaces ' + old + ' in slot ' + slot + ' with bit 0, and the hand steps past it. The sweep cleared ' + passed + ' bit' + (passed === 1 ? '' : 's') + ' on the way.', hl);
      return steps;
    }
    function play(steps) {
      timers.forEach(clearTimeout); timers = [];
      if (k.reduced) { show(steps[steps.length - 1]); return; }
      steps.forEach(function (sn, n) { if (n === 0) show(sn); else timers.push(setTimeout(function () { show(sn); }, n * 900)); });
    }
    function reset() {
      keys = KEYS.slice(0, N); bits = [1, 1, 0, 1, 0, 0, 1, 0]; hand = 0; turns = 0; hits = 0; misses = 0;
    }
    var keyRow = k.h('div', { class: 'p31-keys' }, KEYS.map(function (key) { return k.button(key, function () { play(request(key)); }); }));
    k.explain('Request a key', 'A key in the circle is a hit: its bit becomes 1 and nothing else moves. A key not in the circle is a miss: the hand sweeps, clearing each bit 1 it passes (a second chance), and evicts the first key whose bit is already 0.', keyRow);
    body.appendChild(k.label('Request a key'));
    body.appendChild(keyRow);
    body.appendChild(k.tools(
      k.button('Reset', function () { reset(); var s = request('I'); play([s[s.length - 1]]); })));
    keyRow.style.marginBottom = '10px';
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['frontier', 'bit 1: used since the last sweep'], ['compare', 'bit cleared: second chance'], ['bad', 'bit 0: evicted'], ['active', 'new key'], ['done', 'hit']]));
    reset();
    var first = request('I');
    show(first[first.length - 1]);
  });

  /* ------------------------------------------------------------------
     4. TinyLFU admission duel
     ------------------------------------------------------------------ */
  DSA.viz('p31-duel', function (body, k) {
    css();
    var ROWS = 4, COLS = 8, MAIN = 4, SAMPLE = 40, KEYS = 'ABCDEFGH'.split('');
    var sk, win, main, adds, scanN, hits, misses;
    var grid = k.grid({ rows: ROWS, cols: COLS, rowHead: ['row 1', 'row 2', 'row 3', 'row 4'] });
    var regions = k.h('div', { class: 'p31-regions' });
    var duelBox = k.h('div');
    var vars = k.vars();
    var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function slot(key, r) { return h32(String(key), r * 131 + 7) % COLS; }
    function est(key) { var m = 15; for (var r = 0; r < ROWS; r++) m = Math.min(m, sk[r][slot(key, r)]); return m; }
    function halve() { for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) sk[r][c] >>= 1; adds = 0; }
    function request(key) {
      var out = { key: key, halved: false };
      for (var r = 0; r < ROWS; r++) { var c = slot(key, r); if (sk[r][c] < 15) sk[r][c]++; }
      if (++adds >= SAMPLE) { halve(); out.halved = true; }
      if (win.indexOf(key) >= 0) { hits++; out.hit = 'window'; return out; }
      var at = main.indexOf(key);
      if (at >= 0) { hits++; main.splice(at, 1); main.push(key); out.hit = 'main'; return out; }
      misses++;
      win.push(key);
      if (win.length > 1) {
        var cand = win.shift();
        if (main.length < MAIN) { main.push(cand); out.free = cand; }
        else {
          var victim = main[0], ec = est(cand), ev = est(victim);
          out.duel = { cand: cand, victim: victim, ec: ec, ev: ev, won: ec > ev };
          if (ec > ev) { main.shift(); main.push(cand); }
        }
      }
      return out;
    }
    function chip(key, st) { return k.h('span', { class: 'p31-chip' + (st ? ' s-' + st : ''), text: key }); }
    function side(role, key, e, st, verdict) {
      return k.h('div', { class: 'p31-side s-' + st },
        k.h('div', { class: 'r', text: role }),
        k.h('div', { class: 'n' }, key + ' ', k.h('span', { text: 'estimate ' + e })),
        k.h('div', { class: 'viz-meter', style: { '--pct': (e / 15 * 100) + '%', '--mc': 'var(--v-' + st + ')' } }, k.h('i')),
        k.h('div', { class: 'r', style: { marginTop: '6px' }, text: verdict }));
    }
    function render(out, html) {
      var d = out && out.duel, a = {}, b = {};
      if (d) { for (var r = 0; r < ROWS; r++) { a[r + ',' + slot(d.cand, r)] = 1; b[r + ',' + slot(d.victim, r)] = 1; } }
      else if (out && out.key != null) for (var r2 = 0; r2 < ROWS; r2++) a[r2 + ',' + slot(out.key, r2)] = 1;
      grid.set({ v: sk, cls: function (rr, cc) { var kk = rr + ',' + cc; return a[kk] && b[kk] ? 'path' : a[kk] ? 'active' : b[kk] ? 'compare' : null; } });
      regions.textContent = '';
      regions.appendChild(k.h('div', { class: 'p31-region' }, k.h('div', { class: 't', text: 'window: 1 slot' }),
        win.length ? win.map(function (key) { return chip(key, out && out.key === key ? 'active' : null); }) : k.h('span', { class: 'p31-chip none', text: '–' })));
      regions.appendChild(k.h('div', { class: 'p31-region grow' }, k.h('div', { class: 't', text: 'main region: ' + MAIN + ' slots, oldest first' }),
        main.map(function (key, n) { return chip(key, d && key === d.victim ? 'compare' : d && d.won && key === d.cand ? 'active' : out && out.hit === 'main' && key === out.key ? 'done' : out && out.free === key ? 'active' : null); })));
      duelBox.textContent = '';
      if (d) duelBox.appendChild(k.h('div', { class: 'p31-duel' },
        side('pushed out of the window', d.cand, d.ec, d.won ? 'active' : 'bad', d.won ? 'admitted' : 'dropped'),
        k.h('div', { class: 'p31-vs', text: 'vs' }),
        side('main region victim', d.victim, d.ev, d.won ? 'bad' : 'compare', d.won ? 'evicted' : 'stays')));
      vars.set({ hits: hits, misses: misses, 'requests until counters are halved': SAMPLE - adds });
      note.firstChild.innerHTML = html;
    }
    function explain(out) {
      var key = k.esc(out.key), pre = out.halved ? 'The sketch reached ' + SAMPLE + ' additions, so every counter was halved first. ' : '';
      if (out.hit) return pre + '<b>' + key + '</b> is in the ' + (out.hit === 'window' ? 'window' : 'main region') + ': a <b>hit</b>. Its four counters went up by one, and its estimate is now ' + est(out.key) + ' (the smallest of the four).';
      var s = pre + '<b>' + key + '</b> is not cached: a <b>miss</b>. Its counters go up, and it enters the window without any test. ';
      if (out.free) return s + 'That pushes <b>' + out.free + '</b> out of the window. The main region still has a free slot, so ' + out.free + ' moves in.';
      if (!out.duel) return s + 'The window was empty, so nothing else happens.';
      var d = out.duel;
      return s + 'That pushes <b>' + k.esc(d.cand) + '</b> out of the window, and the main region is full. The duel: ' + k.esc(d.cand) + ' has an estimated count of ' + d.ec + ', the oldest main entry <b>' + d.victim + '</b> has ' + d.ev + '. ' +
        (d.won ? k.esc(d.cand) + ' has been asked for more often, so it takes the place of ' + d.victim + '.' : k.esc(d.cand) + ' is not ahead, so it is dropped and ' + d.victim + ' stays. A tie goes to the entry already inside.');
    }
    function reset() {
      sk = []; for (var r = 0; r < ROWS; r++) sk.push(new Array(COLS).fill(0));
      win = []; main = []; adds = 0; scanN = 0; hits = 0; misses = 0;
      'AAAAAABBBBBCCCCDDDE'.split('').forEach(request);
    }
    body.appendChild(k.label('Request a key'));
    var keyRow = k.h('div', { class: 'p31-keys', style: { marginBottom: '10px' } }, KEYS.map(function (key) { return k.button(key, function () { var o = request(key); render(o, explain(o)); }); }));
    k.explain('Request a key', 'Adds 1 to the key\'s four counters. A miss enters the window. When a later miss pushes it out, it must duel the oldest key of the main region, and only the one with the higher estimated count stays. Tap a new key several times, then another new key, and watch the duel.', keyRow);
    body.appendChild(keyRow);
    body.appendChild(k.tools(
      k.button('Scan: 6 keys never seen before', function () {
        var lost = 0, wonN = 0, last;
        for (var n = 0; n < 6; n++) { last = request('s' + (++scanN)); if (last.duel) { if (last.duel.won) wonN++; else lost++; } }
        render(last, 'Six new keys arrived, each requested once. Each passed through the window and then had to duel: <b>' + lost + '</b> lost and were dropped' + (wonN ? ', ' + wonN + ' won' : '') + '. The main region still holds <b>' + main.join(', ') + '</b>. An LRU cache of 5 would now hold only scan keys.');
      }, null, 'Requests 6 brand-new keys once each, like a one-off report. Each has a low estimated count, so it loses its duel and the popular keys stay in the main region, where plain LRU would have evicted them all.'),
      k.button('Halve the counters now', function () { halve(); render(null, 'Every counter was divided by 2 (rounded down). This is the ageing step. A key that was popular an hour ago loses half its lead each time, so a new favourite can overtake it.'); }, null,
        'Divides every counter by 2, the ageing step the sketch also runs by itself after a set number of additions. Old favourites lose half their lead, so a key that is popular now needs fewer taps to win a duel.'),
      k.button('Reset', function () { reset(); var o = request('F'); render(o, explain(o)); })));
    body.appendChild(k.label('Frequency sketch: 4 rows × 8 counters, each capped at 15'));
    body.appendChild(grid.el);
    body.appendChild(regions);
    body.appendChild(duelBox);
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['active', 'newcomer and its counters'], ['compare', 'victim and its counters'], ['path', 'counter shared by both'], ['bad', 'loser'], ['done', 'hit']]));
    reset();
    var o = request('F');
    render(o, explain(o));
  });

  /* ------------------------------------------------------------------
     5. Stampede timeline
     ------------------------------------------------------------------ */
  DSA.viz('p31-stampede', function (body, k) {
    var mode = 'none', rate = 30, base = 200, T = 1000, EXP = 300, X0 = 34, X1 = 432;
    var svg = k.s('svg', { viewBox: '0 0 440 300', role: 'img', 'aria-label': 'timeline of requests around the moment a cached key expires' });
    var vars = k.vars();
    var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function X(t) { return X0 + (X1 - X0) * Math.min(t, T) / T; }

    function sim() {
      var gap = 1000 / rate, reqs = [], t, fill = Infinity, ends = [];
      for (t = gap / 2; t < T; t += gap) reqs.push({ t: t });
      if (mode === 'early') {
        var who = 0;
        reqs.forEach(function (r, i) { if (r.t <= EXP - base) who = i; });
        reqs.forEach(function (r, i) { r.kind = i === who ? 'load' : 'hit'; r.end = i === who ? r.t + base : r.t; });
        return { reqs: reqs, fill: null, refresh: [reqs[who].t, reqs[who].end] };
      }
      reqs.forEach(function (r) {
        if (r.t < EXP || r.t >= fill) { r.kind = 'hit'; r.end = r.t; return; }
        if (mode === 'single' && fill < Infinity) { r.kind = 'wait'; r.end = fill; return; }
        var running = ends.filter(function (e) { return e > r.t; }).length;
        r.kind = 'load'; r.end = r.t + base * (1 + 0.25 * running);
        ends.push(r.end); fill = Math.min(fill, r.end);
      });
      return { reqs: reqs, fill: fill };
    }
    function draw() {
      var S = sim(), reqs = S.reqs, n = reqs.length, rowH = Math.min(9, 196 / n), y0 = 62;
      svg.textContent = '';
      svg.appendChild(k.s('text', { x: X0, y: 10, class: 'g-wt', style: { fontSize: '12px', textAnchor: 'start' }, text: 'value in the cache' }));
      function band(a, b, st, label) {
        if (b - a <= 0) return;
        svg.appendChild(k.s('g', { class: 'g-node s-' + st }, k.s('rect', { x: X(a), y: 20, width: X(b) - X(a), height: 20, rx: 5 }),
          X(b) - X(a) > 46 ? k.s('text', { x: (X(a) + X(b)) / 2, y: 30, style: { fontSize: '12px' }, text: label }) : null));
      }
      if (mode === 'early') { band(0, S.refresh[1], 'done', 'fresh'); band(S.refresh[1], T, 'done', 'refreshed'); }
      else { band(0, EXP, 'done', 'fresh'); band(EXP, Math.min(S.fill, T), 'bad', 'empty'); band(S.fill, T, 'done', 'fresh'); }
      svg.appendChild(k.s('line', { x1: X(EXP), x2: X(EXP), y1: 16, y2: 262, stroke: 'var(--text-soft)', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }));
      svg.appendChild(k.s('text', { x: X(EXP) + 5, y: 52, class: 'g-wt', style: { fontSize: '12px', textAnchor: 'start' }, text: mode === 'early' ? 'old expiry time' : 'the key expires' }));
      svg.appendChild(k.s('text', { x: 12, y: 160, class: 'g-wt', style: { fontSize: '12px' }, transform: 'rotate(-90 12 160)', text: 'requests, in order of arrival' }));
      var col = { hit: 'var(--v-done)', load: 'var(--v-bad)', wait: 'var(--v-frontier)' };
      reqs.forEach(function (r, i) {
        var y = y0 + i * rowH, w = Math.max(4, X(r.end) - X(r.t));
        svg.appendChild(k.s('rect', { x: X(r.t), y: y, width: w, height: Math.max(2.5, rowH - 1.5), rx: 1.5, fill: col[r.kind] }));
      });
      svg.appendChild(k.s('line', { x1: X0, x2: X1, y1: 264, y2: 264, class: 'g-edge' }));
      [0, 250, 500, 750, 1000].forEach(function (ms) {
        svg.appendChild(k.s('line', { x1: X(ms), x2: X(ms), y1: 264, y2: 269, class: 'g-edge' }));
        svg.appendChild(k.s('text', { x: X(ms), y: 281, class: 'g-wt', style: { fontSize: '12px', textAnchor: ms === 1000 ? 'end' : ms === 0 ? 'start' : 'middle' }, text: ms + ' ms' }));
      });
      var loads = reqs.filter(function (r) { return r.kind === 'load'; }), waits = reqs.filter(function (r) { return r.kind === 'wait'; });
      var peak = 0, slow = 0;
      loads.forEach(function (r) { peak = Math.max(peak, loads.filter(function (o) { return o.t <= r.t && o.end > r.t; }).length); });
      reqs.forEach(function (r) { slow = Math.max(slow, r.end - r.t); });
      vars.set({ 'database queries': loads.length, 'most queries at once': peak, 'slowest response': Math.round(slow) + ' ms' });
      note.firstChild.innerHTML = mode === 'none'
        ? 'The key expires at ' + EXP + ' ms. Until one query finishes and refills the cache, every request finds it empty and starts its own copy of the same query: <b>' + loads.length + '</b> of them. Each extra query slows the database, so the last one takes <b>' + Math.round(slow) + ' ms</b> instead of ' + base + ' ms.'
        : mode === 'single'
          ? 'The first request to miss runs the query. The <b>' + waits.length + '</b> requests that arrive while it runs wait for that one answer. The database sees <b>1</b> query, and nobody waits longer than ' + base + ' ms.'
          : 'One request shortly before the expiry time decides to refresh early. It pays ' + base + ' ms. Everyone else keeps getting the old value, which is still valid, so the cache is never empty and nobody else waits.';
    }
    body.appendChild(k.tools(
      k.seg([['none', 'No protection'], ['single', 'Single flight'], ['early', 'Early refresh']], mode, function (v) { mode = v; draw(); },
        { name: 'Protection', help: '<b>No protection</b>: every request that finds the key missing runs its own query. <b>Single flight</b>: the first miss runs the query and the rest wait for its answer, so the database sees 1 query. <b>Early refresh</b>: one request refreshes the value just before it expires, so the cache is never empty and nobody waits.' }),
      k.slider({ label: 'requests per second for this key', name: 'Requests per second', min: 10, max: 40, step: 5, value: rate, on: function (v) { rate = v; draw(); },
        help: 'Traffic on the hot key; the database query takes 200 ms. Under No protection, raise it and the red bars multiply: about rate × 0.2 s requests arrive before the first query refills the cache, and each extra query slows the others. The other two modes still send 1 query.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['done', 'answered from the cache'], ['bad', 'runs its own database query'], ['frontier', 'waits for another request\'s query']]));
    draw();
  });
})();
