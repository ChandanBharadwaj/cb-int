/* Widgets for pages/13-tries.html
   p13-grow    a trie the reader grows: insert, search, delete, with a verdict for word / prefix only / not found
   p13-auto    autocomplete: type a prefix, the subtree lights up, completions ranked by per-node counts
   p13-wild    wildcard search: the DFS that branches at every dot, traced on the reader's words and pattern
   p13-radix   the same words as a plain trie and as a radix tree, with node counts; click a chunk to see what it replaced
   p13-ac      Aho-Corasick: a pattern trie with failure links scanning a text once
   p13-xor     a trie over bits: the greedy walk that finds the best XOR partner
   All of them draw with trieView(), a small tree drawer built on k.s (nodes glide, new nodes grow out of their parent). */

(function () {
  'use strict';

  if (!document.getElementById('p13-style')) {
    var st = document.createElement('style');
    st.id = 'p13-style';
    st.textContent =
      '.p13-ring{fill:none;stroke:var(--text-soft);stroke-width:1.7;transition:opacity .3s}' +
      '.p13-fl path{fill:none;stroke:var(--l,var(--text-soft));stroke-width:1.5;stroke-dasharray:5 4;opacity:.7;transition:stroke .3s}' +
      '.p13-fl polygon{fill:var(--l,var(--text-soft));opacity:.85;transition:fill .3s}' +
      '.p13-fl.s-active path{stroke-width:3.2;opacity:1}' +
      '.p13-sub{font:650 12px var(--mono);fill:var(--text-soft);text-anchor:middle;dominant-baseline:central}' +
      '.p13-verdict{display:flex;flex-wrap:wrap;gap:8px;min-height:32px;margin:10px 0 0}' +
      '.p13-pill{font:600 .82rem var(--mono);color:var(--text);background:var(--bg-card);border:1.5px solid var(--border);border-radius:99px;padding:4px 12px;max-width:100%;overflow-wrap:anywhere}' +
      '.p13-pill.yes{border-color:var(--v-done)}.p13-pill.yes b{color:var(--green)}' +
      '.p13-pill.no{border-color:var(--v-bad)}.p13-pill.no b{color:var(--red)}' +
      '.p13-box{display:flex;flex-direction:column;gap:8px;min-width:0}' +
      '.p13-drop{border:1px solid var(--border-strong);border-radius:12px;background:var(--bg-card);overflow:hidden}' +
      '.p13-opt{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;align-items:baseline;width:100%;padding:9px 12px;border:0;border-bottom:1px solid var(--border);background:none;text-align:left;font:500 .95rem var(--mono);color:var(--text);cursor:pointer}' +
      '.p13-opt:hover{background:var(--bg-inset)}' +
      '.p13-opt b{color:var(--accent-ink)}' +
      '.p13-opt small{font:600 .76rem var(--mono);color:var(--text-soft)}' +
      '.p13-opt .viz-meter{grid-column:1/-1;height:6px}' +
      '.p13-more{padding:8px 12px;font-size:.8rem;line-height:1.4;color:var(--text-soft)}' +
      '.p13-m{margin:8px 0 0}' +
      '.p13-m .row{display:flex;justify-content:space-between;gap:10px;font:600 .8rem var(--mono);color:var(--text-soft);margin-bottom:3px}' +
      '.p13-m .row b{color:var(--text)}' +
      '.p13-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
      '.p13-chips .viz-btn{height:32px;font-family:var(--mono)}' +
      '.p13-cap{font:750 .7rem var(--sans);text-transform:uppercase;letter-spacing:.08em;color:var(--text-soft);margin:0 0 6px;text-align:center}';
    document.head.appendChild(st);
  }

  /* ---------- a trie, as the page's Java builds it ---------- */
  function mk() { return { kids: {}, end: false, n: 0 }; }
  function insert(root, w, weight) {
    var cur = root; cur.n += weight || 1;
    for (var i = 0; i < w.length; i++) {
      if (!cur.kids[w[i]]) cur.kids[w[i]] = mk();
      cur = cur.kids[w[i]]; cur.n += weight || 1;
    }
    cur.end = true;
    return cur;
  }
  function keys(node) { return Object.keys(node.kids).sort(); }
  function size(node) { var c = 0; keys(node).forEach(function (ch) { c += 1 + size(node.kids[ch]); }); return c; }
  /* an immutable picture of the trie: { id, label, end, n, kids: [...] }; id is 'r' + the prefix */
  function snap(node, id, label) {
    return { id: id, label: label, end: node.end, n: node.n, kids: keys(node).map(function (c) { return snap(node.kids[c], id + c, c); }) };
  }
  function nodeName(id) { return id === 'r' ? 'the root' : 'the node for "' + id.slice(1) + '"'; }
  function parseWords(str, minN, maxN, maxLen) {
    var parts = String(str).toLowerCase().split(/[\s,]+/).filter(Boolean), seen = {}, out = [];
    for (var i = 0; i < parts.length; i++) {
      if (!/^[a-z]+$/.test(parts[i]) || parts[i].length > maxLen) return null;
      if (!seen[parts[i]]) { seen[parts[i]] = 1; out.push(parts[i]); }
    }
    return out.length >= minN && out.length <= maxN ? out : null;
  }

  /* ---------- the drawer ----------
     view.draw(tree, { node: { id: state }, edge: { childId: state }, badge: { id: text }, sub: { id: text },
                       links: [{ a, b, state }] })
     A node is a rounded box (a circle when the label is one letter). A double outline marks "a word ends here".
     Positions are tweened, so a node that moves glides and a new node grows out of its parent.               */
  function trieView(k, o) {
    o = o || {};
    var WMAX = o.w || 440, WMIN = Math.min(o.minW || 300, WMAX), W = WMAX, R = o.r || 15, DY = o.dy || 48, PX = o.padX || 28, PT = o.padT || 26, MAXDX = o.maxDx || 64, MIND = o.minDepth || 3, CH = o.ch || 7.7;
    var svg = k.s('svg', { viewBox: '0 0 ' + W + ' 120', role: 'img', 'aria-label': o.label || 'trie' });
    var gE = k.s('g'), gL = k.s('g'), gN = k.s('g');
    var rootTxt = k.s('text', { class: 'p13-sub', text: 'root', style: { textAnchor: 'end' } });
    svg.appendChild(gE); svg.appendChild(gL); svg.appendChild(gN); svg.appendChild(rootTxt);
    var N = {}, L = {}, raf = 0, t0 = 0, first = true, click = null, DUR = 420;

    function layout(tree) {
      var list = [], leaf = 0, deep = 0;
      (function walk(n, d, parent) {
        var rec = { id: n.id, n: n, d: d, pid: parent ? parent.id : null };
        list.push(rec); deep = Math.max(deep, d);
        if (!n.kids.length) rec.u = leaf++;
        else { var us = n.kids.map(function (c) { return walk(c, d + 1, rec).u; }); rec.u = (us[0] + us[us.length - 1]) / 2; }
        return rec;
      })(tree, 0, null);
      W = Math.max(WMIN, Math.min(WMAX, Math.ceil((leaf - 1) * MAXDX + 2 * PX)));
      var dx = leaf > 1 ? Math.min(MAXDX, (W - 2 * PX) / (leaf - 1)) : 0, x0 = (W - dx * (leaf - 1)) / 2;
      list.forEach(function (rec) { rec.x = x0 + rec.u * dx; rec.y = PT + rec.d * DY; });
      return { list: list, h: PT + Math.max(deep, MIND) * DY + R + 22 };
    }
    function make(id) {
      var m = { id: id };
      m.ring = k.s('rect', { class: 'p13-ring' });
      m.shape = k.s('rect');
      m.txt = k.s('text');
      m.core = k.s('g', { class: 'g-node' }, m.shape, m.txt);
      m.sub = k.s('text', { class: 'p13-sub', y: R + 12 });
      m.badgeR = k.s('rect', { height: 18, rx: 9, y: -9 });
      m.badgeT = k.s('text');
      m.badge = k.s('g', { class: 'g-badge' }, m.badgeR, m.badgeT);
      m.wrap = k.s('g', null, m.ring, m.core, m.sub, m.badge);
      m.wrap.addEventListener('click', function () { if (click) click(id); });
      gN.appendChild(m.wrap);
      return m;
    }
    function place(e) {
      Object.keys(N).forEach(function (id) {
        var m = N[id];
        m.cx = m.fx + (m.tx - m.fx) * e; m.cy = m.fy + (m.ty - m.fy) * e;
        m.wrap.setAttribute('transform', 'translate(' + m.cx.toFixed(1) + ',' + m.cy.toFixed(1) + ')');
        if (m.fresh) { m.wrap.style.opacity = e; if (m.edge) m.edge.style.opacity = e; if (e >= 1) { m.fresh = false; m.wrap.style.opacity = ''; if (m.edge) m.edge.style.opacity = ''; } }
      });
      Object.keys(N).forEach(function (id) {
        var m = N[id], p = m.pid && N[m.pid];
        if (m.edge && p) { m.edge.setAttribute('x1', p.cx.toFixed(1)); m.edge.setAttribute('y1', p.cy.toFixed(1)); m.edge.setAttribute('x2', m.cx.toFixed(1)); m.edge.setAttribute('y2', m.cy.toFixed(1)); }
      });
      if (N.r) { rootTxt.setAttribute('x', (N.r.cx - R - 7).toFixed(1)); rootTxt.setAttribute('y', N.r.cy.toFixed(1)); }
      Object.keys(L).forEach(function (key) {
        var l = L[key], A = N[l.a], B = N[l.b]; if (!A || !B) return;
        var dx = B.cx - A.cx, dy = B.cy - A.cy, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
        var x1 = A.cx + ux * (R + 2), y1 = A.cy + uy * (R + 2), x2 = B.cx - ux * (R + 6), y2 = B.cy - uy * (R + 6);
        var c = (dx > 0 ? -1 : 1) * Math.min(26, d * 0.22), mx = (x1 + x2) / 2 - uy * c, my = (y1 + y2) / 2 + ux * c;
        l.path.setAttribute('d', 'M' + x1.toFixed(1) + ',' + y1.toFixed(1) + ' Q' + mx.toFixed(1) + ',' + my.toFixed(1) + ' ' + x2.toFixed(1) + ',' + y2.toFixed(1));
        var ax = x2 - mx, ay = y2 - my, al = Math.sqrt(ax * ax + ay * ay) || 1; ax /= al; ay /= al;
        l.head.setAttribute('points', [x2 + ax * 5, y2 + ay * 5, x2 - ax * 4 - ay * 4.5, y2 - ay * 4 + ax * 4.5, x2 - ax * 4 + ay * 4.5, y2 - ay * 4 - ax * 4.5].map(function (v) { return v.toFixed(1); }).join(' '));
      });
    }
    function tick(now) {
      raf = 0;
      var t = Math.min(1, (now - t0) / DUR);
      place(1 - Math.pow(1 - t, 3));
      if (t < 1) raf = requestAnimationFrame(tick);
    }
    function draw(tree, s) {
      s = s || {};
      var ns = s.node || {}, es = s.edge || {}, bd = s.badge || {}, sb = s.sub || {}, lay = layout(tree), seen = {};
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + lay.h);
      svg.style.maxWidth = Math.min(640, Math.round(W * 1.5)) + 'px';
      lay.list.forEach(function (rec) {
        var id = rec.id, m = N[id], lab = rec.n.label == null ? '' : String(rec.n.label);
        seen[id] = 1;
        if (!m) {
          m = N[id] = make(id);
          var p = rec.pid && N[rec.pid];
          m.cx = p ? p.cx : rec.x; m.cy = p ? p.cy : rec.y; m.fresh = !first;
        }
        m.tx = rec.x; m.ty = rec.y;
        if (rec.pid !== m.pid) {
          m.pid = rec.pid;
          if (rec.pid && !m.edge) { m.edge = k.s('line', { class: 'g-edge' }); gE.appendChild(m.edge); }
        }
        var w = Math.max(2 * R, lab.length * CH + (o.pad || 14)), stt = ns[id];
        m.shape.setAttribute('x', -w / 2); m.shape.setAttribute('y', -R); m.shape.setAttribute('width', w); m.shape.setAttribute('height', 2 * R); m.shape.setAttribute('rx', R);
        m.ring.setAttribute('x', -w / 2 - 4); m.ring.setAttribute('y', -R - 4); m.ring.setAttribute('width', w + 8); m.ring.setAttribute('height', 2 * R + 8); m.ring.setAttribute('rx', R + 4);
        m.ring.style.opacity = rec.n.end ? (stt === 'dim' ? 0.3 : 1) : 0;
        if (m.txt.textContent !== lab) m.txt.textContent = lab;
        if (o.font) m.txt.style.fontSize = o.font + 'px';
        m.core.setAttribute('class', 'g-node' + (click ? ' click' : '') + (stt ? ' s-' + stt : ''));
        if (m.edge) { var est = es[id] || (stt === 'dim' ? 'dim' : null); m.edge.setAttribute('class', 'g-edge' + (est ? ' s-' + est : '')); }
        m.sub.textContent = sb[id] == null ? '' : sb[id];
        if (bd[id] == null) m.badge.style.display = 'none';
        else {
          var t = String(bd[id]), bw = Math.max(20, t.length * 7 + 9);
          m.badge.style.display = ''; m.badge.style.opacity = stt === 'dim' ? 0.35 : 1;
          m.badgeR.setAttribute('width', bw); m.badgeR.setAttribute('x', -bw / 2); m.badgeT.textContent = t;
          m.badge.setAttribute('transform', 'translate(' + (w / 2 + 5) + ',' + (-R - 1) + ')');
        }
      });
      Object.keys(N).forEach(function (id) { if (!seen[id]) { N[id].wrap.remove(); if (N[id].edge) N[id].edge.remove(); delete N[id]; } });
      var want = {};
      (s.links || []).forEach(function (l) {
        var key = l.a + '>' + l.b; want[key] = 1;
        if (!L[key]) { var path = k.s('path'), head = k.s('polygon'); L[key] = { a: l.a, b: l.b, path: path, head: head, g: k.s('g', null, path, head) }; gL.appendChild(L[key].g); }
        L[key].g.setAttribute('class', 'p13-fl' + (l.state ? ' s-' + l.state : ''));
      });
      Object.keys(L).forEach(function (key) { if (!want[key]) { L[key].g.remove(); delete L[key]; } });
      Object.keys(N).forEach(function (id) { N[id].fx = N[id].cx; N[id].fy = N[id].cy; });
      if (first || k.reduced) { first = false; place(1); }
      else { t0 = performance.now(); if (!raf) raf = requestAnimationFrame(tick); }
    }
    return { el: svg, draw: draw, onNode: function (fn) { click = fn; } };
  }

  /* ============ 1. Grow a trie: insert, search, delete ============ */
  DSA.viz('p13-grow', function (body, k) {
    var MAXW = 8, root, words;
    var view = trieView(k, { label: 'the trie so far', minDepth: 3, dy: 46 });
    var vars = k.vars();
    var verdict = k.h('div', { class: 'p13-verdict' });
    function q(s) { return '<b>"' + s + '"</b>'; }
    function frame(o) {
      o.tree = snap(root, 'r', ''); o.words = words.slice(); o.nodes = size(root);
      o.letters = words.reduce(function (a, w) { return a + w.length; }, 0);
      return o;
    }
    function under(node, pre, out) { if (node.end) out.push(pre); keys(node).forEach(function (c) { under(node.kids[c], pre + c, out); }); return out; }
    function ids(node, id, out) { keys(node).forEach(function (c) { out.push(id + c); ids(node.kids[c], id + c, out); }); return out; }

    function fInsert(w, f) {
      var cur = root, id = 'r', kind = {}, made = 0, had = words.indexOf(w) >= 0;
      function st(now) { var m = {}; Object.keys(kind).forEach(function (x) { m[x] = kind[x]; }); if (now) m[now] = 'active'; return m; }
      f.push(frame({ node: { r: 'active' }, note: 'Insert ' + q(w) + '. Every walk starts at the root. The root stands for the empty prefix: no letters read yet.' }));
      for (var i = 0; i < w.length; i++) {
        var c = w[i], from = nodeName(id), existed = !!cur.kids[c];
        if (!existed) { cur.kids[c] = mk(); made++; }
        kind[id] = kind[id] || 'frontier';
        cur = cur.kids[c]; id += c; kind[id] = existed ? 'frontier' : 'done';
        f.push(frame({ node: st(id), note: existed
          ? 'Letter <b>' + c + '</b>: ' + from + ' already has a child <b>' + c + '</b>, made by an earlier word. Step into it. No new node is needed, so the prefix "' + w.slice(0, i + 1) + '" is stored once and shared.'
          : 'Letter <b>' + c + '</b>: ' + from + ' has no child <b>' + c + '</b> yet. Create a node for it and step in.' }));
      }
      var note;
      if (had) note = q(w) + ' was stored already. Its last node carries the end-of-word mark, so nothing changes.';
      else {
        cur.end = true; words.push(w);
        note = 'All ' + w.length + ' letters are placed. Mark the last node as an <b>end of word</b> (the double outline). Without the mark, the trie could not tell the word "' + w + '" from a prefix that only passes through. This insert made ' + made + ' new node' + (made === 1 ? '' : 's') + ' and reused ' + (w.length - made) + '.';
      }
      f.push(frame({ node: st(null), note: note }));
    }
    function fSearch(w, f) {
      var cur = root, id = 'r', path = ['r'], m, i;
      f.push(frame({ node: { r: 'active' }, note: 'Look up ' + q(w) + '. Start at the root and follow one child per letter.' }));
      for (i = 0; i < w.length; i++) {
        var c = w[i];
        if (!cur.kids[c]) {
          m = {}; path.forEach(function (x) { m[x] = 'bad'; });
          f.push(frame({ node: m, verdict: { w: w, search: false, starts: false },
            note: 'Letter <b>' + c + '</b>: ' + nodeName(id) + ' has no child <b>' + c + '</b>. The walk falls off the trie after ' + i + ' of ' + w.length + ' letters. No stored word starts with "' + w.slice(0, i + 1) + '", so both answers are <b>false</b>.' }));
          return;
        }
        cur = cur.kids[c]; id += c; path.push(id);
        m = {}; path.forEach(function (x) { m[x] = 'frontier'; }); m[id] = 'active';
        f.push(frame({ node: m, note: 'Letter <b>' + c + '</b>: a child exists, so step down. The path so far spells "' + w.slice(0, i + 1) + '".' }));
      }
      m = {};
      if (cur.end) {
        path.forEach(function (x) { m[x] = 'path'; });
        f.push(frame({ node: m, verdict: { w: w, search: true, starts: true },
          note: 'All ' + w.length + ' letters are used and the walk stops on a node with the double outline. ' + q(w) + ' is a <b>stored word</b>. The path exists, so startsWith is true as well.' }));
      } else {
        path.forEach(function (x) { m[x] = 'compare'; });
        ids(cur, id, []).forEach(function (x) { m[x] = 'frontier'; });
        var below = under(cur, w, []);
        f.push(frame({ node: m, verdict: { w: w, search: false, starts: true },
          note: 'All ' + w.length + ' letters are used, but this node has no double outline. No stored word is exactly "' + w + '", so search is <b>false</b>. The path exists, so startsWith is <b>true</b>. Every word that starts with "' + w + '" hangs below this node: ' + below.join(', ') + '.' }));
      }
    }
    function fDelete(w, f) {
      var cur = root, id = 'r', stack = [{ node: root, id: 'r' }], m, i;
      f.push(frame({ node: { r: 'active' }, note: 'Delete ' + q(w) + '. First walk down to its last node, the same walk as a search.' }));
      for (i = 0; i < w.length; i++) {
        if (!cur.kids[w[i]]) {
          m = {}; stack.forEach(function (x) { m[x.id] = 'bad'; });
          f.push(frame({ node: m, note: nodeName(id).replace(/^t/, 'T') + ' has no child <b>' + w[i] + '</b>. "' + w + '" is not in the trie, so there is nothing to delete.' }));
          return;
        }
        cur = cur.kids[w[i]]; id += w[i]; stack.push({ node: cur, id: id });
      }
      m = {}; stack.forEach(function (x) { m[x.id] = 'frontier'; }); m[id] = 'active';
      if (!cur.end) {
        stack.forEach(function (x) { m[x.id] = 'compare'; });
        f.push(frame({ node: m, note: 'The path for "' + w + '" exists, but no word ends here. It is only a prefix of other words. Nothing is deleted. Removing these nodes would destroy the words below them.' }));
        return;
      }
      cur.end = false; words.splice(words.indexOf(w), 1);
      f.push(frame({ node: m, note: 'Step 1: clear the end-of-word mark on the last node. "' + w + '" is no longer a word. Step 2: walk back up and remove every node that nothing else needs.' }));
      for (i = w.length; i >= 1; i--) {
        var nd = stack[i].node, nk = keys(nd).length;
        m = {}; for (var j = 0; j < i; j++) m[stack[j].id] = 'frontier';
        if (nd.end || nk) {
          m[stack[i].id] = 'done';
          f.push(frame({ node: m, note: nodeName(stack[i].id).replace(/^t/, 'T') + ' ' + (nk ? 'still has ' + nk + ' child' + (nk === 1 ? '' : 'ren') + ', so other words pass through it' : 'ends the word "' + stack[i].id.slice(1) + '"') + '. Keep it and stop. Everything above it is needed too.' }));
          break;
        }
        m[stack[i].id] = 'bad';
        f.push(frame({ node: m, note: nodeName(stack[i].id).replace(/^t/, 'T') + ' has no children and ends no word. No stored word uses it, so remove it and check its parent.' }));
        delete stack[i - 1].node.kids[w[i - 1]];
      }
      f.push(frame({ node: {}, note: 'Done. Delete is one walk down and at most one walk back up: O(L) for a word of L letters, like insert and search.' }));
    }
    function intro() {
      root = mk(); words = [];
      var f = [];
      ['car', 'cat', 'code'].forEach(function (w) { fInsert(w, f); });
      f.push(frame({ node: { rc: 'frontier', rca: 'frontier' }, note: 'Three words with 10 letters between them fit in ' + size(root) + ' nodes, because <b>c</b> and <b>ca</b> are stored once. Now type your own word and press Insert, Search or Delete. Try searching "ca", "cat" and "cab".' }));
      return f;
    }
    function draw(fr) {
      view.draw(fr.tree, { node: fr.node || {} });
      vars.set({ 'words stored': fr.words.length ? fr.words.join(', ') : 'none', 'letters in those words': fr.letters, 'nodes below the root': fr.nodes });
      verdict.textContent = '';
      if (fr.verdict) {
        var v = fr.verdict;
        verdict.appendChild(k.h('span', { class: 'p13-pill ' + (v.search ? 'yes' : 'no'), html: 'search("' + v.w + '") = <b>' + v.search + '</b>' }));
        verdict.appendChild(k.h('span', { class: 'p13-pill ' + (v.starts ? 'yes' : 'no'), html: 'startsWith("' + v.w + '") = <b>' + v.starts + '</b>' }));
        verdict.appendChild(k.h('span', { class: 'p13-pill', text: v.search ? 'a stored word' : v.starts ? 'a prefix only' : 'not found' }));
      }
    }
    function say(msg) { player.set([frame({ node: {}, note: msg })]); }
    function run(kind) {
      var w = field.input.value.trim().toLowerCase(), ok = /^[a-z]{1,7}$/.test(w);
      field.bad(!ok);
      if (!ok) return say('Type one word of 1 to 7 letters, a to z only.');
      if (kind === 'insert' && words.length >= MAXW && words.indexOf(w) < 0) return say('This drawing holds ' + MAXW + ' words. Delete one or press Reset, then insert again.');
      var f = [];
      (kind === 'insert' ? fInsert : kind === 'search' ? fSearch : fDelete)(w, f);
      player.set(f);
      if (k.reduced) player.go(f.length - 1); else player.play();
    }
    var field = k.input({ label: 'word (1 to 7 letters)', value: 'cart', width: 150, on: function (v) { field.bad(!/^[a-z]{1,7}$/.test(v.trim().toLowerCase())); } });
    var opRow = k.tools(field,
      k.button('Insert', function () { run('insert'); }, 'primary'),
      k.button('Search', function () { run('search'); }),
      k.button('Delete', function () { run('delete'); }),
      k.button('Reset', function () { field.bad(false); player.set(intro()); }));
    k.explain('Word and Insert / Search / Delete', 'Each one walks down from the root, one letter per step. <b>Insert</b> reuses the nodes that are already there and adds new ones only where the word leaves the trie, so <code>cart</code> adds just one node after <code>car</code>. <b>Search</b> says whether the word is stored or is only a prefix. <b>Delete</b> clears the end mark and removes nodes no other word needs.', opRow);
    body.appendChild(opRow);
    body.appendChild(k.stage(view.el));
    body.appendChild(vars.el);
    body.appendChild(verdict);
    body.appendChild(k.legend([['active', 'where the walk is now'], ['frontier', 'already there (shared)'], ['done', 'made or kept by this step'], ['path', 'stored word found'], ['compare', 'prefix only'], ['bad', 'fell off, or being removed']]));
    var player = k.player({ frames: intro(), draw: draw, interval: 1300 });
  });

  /* ============ 2. Autocomplete: the subtree under a prefix, ranked by counts ============ */
  DSA.viz('p13-auto', function (body, k) {
    var START = { car: 40, card: 25, care: 12, cat: 30, cod: 5, code: 22, cook: 9, cow: 8 };
    var data, root, tree, lastPick = null;
    var view = trieView(k, { label: 'trie of past searches with a count on every node', minDepth: 4, dy: 52, padT: 34 });
    var vars = k.vars();
    var note = k.h('div', { class: 'viz-note' }, k.h('div'));
    var drop = k.h('div', { class: 'p13-drop' });
    function rebuild() {
      root = mk();
      Object.keys(data).forEach(function (w) { insert(root, w, data[w]); });
      tree = snap(root, 'r', '');
    }
    function render() {
      var raw = field.input.value.trim().toLowerCase(), ok = /^[a-z]{0,6}$/.test(raw);
      field.bad(!ok);
      var p = ok ? raw : '', cur = root, id = 'r', path = ['r'], i, ns = {}, bd = {};
      (function all(n) { ns[n.id] = 'dim'; bd[n.id] = n.n; n.kids.forEach(all); })(tree);
      for (i = 0; i < p.length; i++) {
        if (!cur.kids[p[i]]) break;
        cur = cur.kids[p[i]]; id += p[i]; path.push(id);
      }
      drop.textContent = '';
      if (!ok) {
        note.firstChild.innerHTML = 'Type up to 6 letters, a to z only.';
        drop.appendChild(k.h('div', { class: 'p13-more', text: 'Nothing to show.' }));
        view.draw(tree, { node: ns, badge: bd }); vars.set({});
        return;
      }
      if (i < p.length) {
        path.forEach(function (x) { ns[x] = 'compare'; }); ns[id] = 'bad';
        view.draw(tree, { node: ns, badge: bd });
        drop.appendChild(k.h('div', { class: 'p13-more', text: 'No suggestions.' }));
        vars.set({ 'steps taken': i, 'words under the prefix': 0 });
        note.firstChild.innerHTML = 'The walk stops at ' + nodeName(id) + ': it has no child <b>' + p[i] + '</b>. No past search starts with "' + p.slice(0, i + 1) + '", so the box is empty after only ' + i + ' step' + (i === 1 ? '' : 's') + '. The other ' + (Object.keys(data).length) + ' words were never looked at.';
        return;
      }
      var found = [], sub = 0;
      (function walk(n, nid, pre) {
        sub++; ns[nid] = 'frontier';
        if (n.end) found.push({ w: pre, id: nid, c: data[pre] });
        keys(n).forEach(function (c) { walk(n.kids[c], nid + c, pre + c); });
      })(cur, id, p);
      found.sort(function (a, b) { return (b.c - a.c) || (a.w < b.w ? -1 : 1); });
      path.forEach(function (x) { ns[x] = 'compare'; }); ns[id] = 'active';
      var top = found.slice(0, 3), max = Math.max.apply(null, found.map(function (x) { return x.c; }).concat([1]));
      top.forEach(function (x) { if (x.id !== id) ns[x.id] = 'path'; });
      view.draw(tree, { node: ns, badge: bd });
      top.forEach(function (x) {
        drop.appendChild(k.h('button', { type: 'button', class: 'p13-opt', 'aria-label': 'Pick ' + x.w, onclick: function () { data[x.w] += 10; lastPick = x.w; rebuild(); render(); } },
          k.h('span', k.h('b', { text: p }), x.w.slice(p.length)),
          k.h('small', { text: x.c + ' searches' }),
          k.h('div', { class: 'viz-meter', style: { '--pct': Math.round(x.c / max * 100) + '%', '--mc': 'var(--v-path)' } }, k.h('i'))));
      });
      if (found.length > 3) drop.appendChild(k.h('div', { class: 'p13-more', text: 'Not shown (ranked lower): ' + found.slice(3).map(function (x) { return x.w + ' ' + x.c; }).join(', ') }));
      vars.set({ 'steps to reach the prefix': p.length, 'nodes under it': sub, 'words under it': found.length, 'searches under it (its count)': cur.n });
      var msg = (p ? 'Walking <b>' + p.split('').join(' → ') + '</b> takes ' + p.length + ' step' + (p.length === 1 ? '' : 's') + ', however many words are stored. ' : 'With nothing typed you are at the root, and every word is a candidate. ')
        + 'The ' + found.length + ' word' + (found.length === 1 ? '' : 's') + ' below that node ' + (found.length === 1 ? 'is' : 'are') + ' the only possible completions. Collecting them visits ' + sub + ' node' + (sub === 1 ? '' : 's') + '; the box keeps the top 3 by search count.';
      if (lastPick) { msg = 'You picked <b>' + lastPick + '</b>: 10 more searches were added to every node on its path, so the counts above it grew. ' + msg; lastPick = null; }
      note.firstChild.innerHTML = msg;
    }
    var field = k.input({ label: 'search box: type a prefix', name: 'Search box', value: 'co', grow: false,
      help: 'The prefix to complete. Each letter moves one step down the trie, and only the words in the subtree below that node can be suggested. Type <code>ca</code> and the cow words drop out; type <code>cx</code> and the walk stops at once with no suggestions.' });
    field.input.addEventListener('input', render);
    field.input.setAttribute('maxlength', '8');
    body.appendChild(k.tools(k.button('Reset', function () { data = k.clone(START); rebuild(); render(); })));
    body.appendChild(k.row(k.stage(view.el), k.h('div', { class: 'p13-box' }, field, drop, k.h('div', { class: 'p13-more', style: { padding: '0 2px' }, text: 'Click a suggestion to search it 10 more times and watch the counts and the order change.' }))));
    body.appendChild(vars.el);
    body.appendChild(note);
    body.appendChild(k.legend([['compare', 'path of the typed prefix'], ['active', 'node of the prefix'], ['frontier', 'its subtree: every completion'], ['path', 'the 3 suggestions shown']]));
    data = k.clone(START); rebuild(); render();
  });

  /* ============ 3. Wildcard search: DFS that branches at each dot ============ */
  DSA.viz('p13-wild', function (body, k) {
    var words = ['bed', 'bid', 'dad', 'dot', 'mad'], pat = '.a.';
    var view = trieView(k, { label: 'trie searched with a wildcard pattern', minDepth: 3, dy: 52 });
    var tape = k.tape({ name: 'pattern (a dot matches any one letter)' });
    var vars = k.vars();

    function build() {
      var root = mk(); words.forEach(function (w) { insert(root, w); });
      var tree = snap(root, 'r', ''), f = [], calls = 0, state = {}, hit = null;
      function push(i, cur, curState, note) {
        var node = k.clone(state); if (cur) node[cur] = curState || 'active';
        f.push({ tree: tree, node: node, i: i, calls: calls, note: note });
      }
      function dfs(node, id, i) {
        calls++;
        var here = nodeName(id), Here = here.replace(/^t/, 'T');
        if (i === pat.length) {
          if (node.end) { hit = id.slice(1); state[id] = 'path'; push(i, null, null, 'All ' + pat.length + ' pattern characters are used up, and a word ends at ' + here + ' (double outline). <b>"' + hit + '" matches.</b> Every waiting call returns true at once.'); return true; }
          state[id] = 'bad'; push(i, null, null, 'All ' + pat.length + ' pattern characters are used up, but no word ends at ' + here + '. This branch fails.'); return false;
        }
        var ch = pat[i];
        if (ch === '.') {
          var ks = keys(node);
          if (!ks.length) { state[id] = 'bad'; push(i, null, null, 'Position ' + i + ' is a dot, which needs one more letter, but ' + here + ' has no children. This branch fails.'); return false; }
          state[id] = 'frontier';
          push(i, id, 'active', 'Position ' + i + ' is a <b>dot</b>. It stands for any one letter, so the search must try every child of ' + here + ' in turn: ' + ks.join(', ') + '. That is up to ' + ks.length + ' recursive call' + (ks.length === 1 ? '' : 's') + ' instead of one.');
          for (var j = 0; j < ks.length; j++) {
            if (dfs(node.kids[ks[j]], id + ks[j], i + 1)) { state[id] = 'path'; return true; }
            if (j + 1 < ks.length) push(i, id, 'active', 'Child <b>' + ks[j] + '</b> led nowhere. Back at ' + here + ', the dot now tries the next child: <b>' + ks[j + 1] + '</b>.');
          }
          state[id] = 'bad';
          push(i, null, null, 'Every child of ' + here + ' failed, so the dot at position ' + i + ' cannot be matched from here.');
          return false;
        }
        if (!node.kids[ch]) { state[id] = 'bad'; push(i, null, null, 'Position ' + i + ' is the letter <b>' + ch + '</b>. ' + Here + ' has no child ' + ch + ', so this branch fails after one check.'); return false; }
        state[id] = 'frontier';
        push(i, id, 'active', 'Position ' + i + ' is the letter <b>' + ch + '</b>. ' + Here + ' has that child, so follow that one branch. A plain letter never fans out.');
        var ok = dfs(node.kids[ch], id + ch, i + 1);
        state[id] = ok ? 'path' : 'bad';
        return ok;
      }
      f.push({ tree: tree, node: { r: 'active' }, i: 0, calls: 0, note: 'Search for <b>"' + pat + '"</b> in ' + words.length + ' stored words. The search carries two things down the trie: a position in the pattern and a node.' });
      var res = dfs(root, 'r', 0);
      f.push({ tree: tree, node: k.clone(state), i: pat.length, calls: calls, res: res, note: res
        ? 'search("' + pat + '") returns <b>true</b>: it matched "' + hit + '" after ' + calls + ' calls and stopped at the first match. Red nodes are branches it tried and gave up.'
        : 'search("' + pat + '") returns <b>false</b> after ' + calls + ' calls. Every branch was tried and none ended on a word at the right depth.' });
      return f;
    }
    function draw(fr) {
      tape.set({ items: pat.split(''), cls: pat.split('').map(function (_, i) { return i < fr.i ? 'frontier' : i === fr.i ? 'active' : null; }), ptrs: { i: fr.i } });
      view.draw(fr.tree, { node: fr.node });
      vars.set({ 'calls so far': fr.calls, 'pattern position i': fr.i >= pat.length ? 'end' : fr.i, result: fr.res == null ? 'searching' : fr.res });
    }
    function setPat(v) { v = v.trim().toLowerCase(); var ok = /^[a-z.]{1,5}$/.test(v); inP.bad(!ok); if (ok) { pat = v; player.set(build()); } }
    var inP = k.input({ label: 'pattern (1 to 5 of a-z or .)', name: 'Pattern', value: pat, width: 150,
      help: 'What to look for in the stored words bed, bid, dad, dot, mad. A letter follows one branch. A dot tries every child, so each dot can multiply the calls, most of all when nothing matches.', on: setPat });
    var presets = k.h('div', { class: 'p13-chips' }, ['.a.', 'b.d', '...', '..x'].map(function (p) {
      return k.button(p, function () { inP.input.value = p; setPat(p); });
    }));
    k.explain('Example patterns', '<b>b.d</b> fixes the first letter, so only the b branch is searched. <b>...</b> matches any 3-letter word and stops at the first one. <b>..x</b> is the worst case: no word ends in x, so every branch is tried before the search can return false.', presets);
    body.appendChild(k.tools(inP, presets));
    body.appendChild(k.stage(tape.el, view.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'node being expanded'], ['frontier', 'on the current path, waiting for a call to return'], ['bad', 'tried and failed'], ['path', 'the match']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ============ 4. Plain trie against radix tree ============ */
  DSA.viz('p13-radix', function (body, k) {
    var SETS = { stems: 'tea team test toast toaster', chains: 'import imports banana', none: 'ant bee cow dog' };
    var words = SETS.stems.split(' '), sel = null;
    var plain = trieView(k, { w: 360, r: 12, dy: 35, padX: 22, padT: 22, maxDx: 54, minDepth: 5, label: 'plain trie: one node per letter' });
    var radix = trieView(k, { w: 372, r: 13, dy: 54, padX: 40, padT: 22, maxDx: 86, minDepth: 3, font: 12.5, ch: 7.5, pad: 10, label: 'radix tree: one node per decision' });
    var note = k.h('div', { class: 'viz-note' }, k.h('div'));
    function meter(label, color) {
      var val = k.h('b'), m = k.h('div', { class: 'viz-meter', style: { '--mc': color } }, k.h('i'));
      return { el: k.h('div', { class: 'p13-m' }, k.h('div', { class: 'row' }, k.h('span', { text: label }), val), m), set: function (v, max) { val.textContent = v; m.style.setProperty('--pct', (v / max * 100) + '%'); } };
    }
    var mP = meter('plain trie nodes (one per letter position)', 'var(--v-compare)');
    var mR = meter('radix tree nodes', 'var(--v-done)');
    var mB = meter('limit for a radix tree: 2n − 1', 'var(--v-idle-line)');
    var root, ptree, rtree, info;

    function rsnap(node, id, label) {
      return { id: id, label: label, end: node.end, kids: keys(node).map(function (c) {
        var n = node.kids[c], lab = c, cid = id + c;
        while (!n.end && keys(n).length === 1) { var c2 = keys(n)[0]; n = n.kids[c2]; lab += c2; cid += c2; }
        return rsnap(n, cid, lab);
      }) };
    }
    function rebuild() {
      root = mk(); words.forEach(function (w) { insert(root, w); });
      ptree = snap(root, 'r', ''); rtree = rsnap(root, 'r', '');
      info = {}; var best = null;
      (function walk(n) { if (n.id !== 'r') { info[n.id] = n; if (!best || n.label.length > best.label.length) best = n; } n.kids.forEach(walk); })(rtree);
      sel = best ? best.id : null;
    }
    function render() {
      var pn = {}, rn = {}, nR = Object.keys(info).length, nP = size(root), n = words.length, bound = 2 * n - 1, max = Math.max(nP, bound);
      if (sel && info[sel]) {
        var nd = info[sel], lab = nd.label, base = sel.slice(0, sel.length - lab.length);
        rn[sel] = 'active';
        for (var j = 1; j <= lab.length; j++) pn[base + lab.slice(0, j)] = 'active';
        var why = nd.kids.length > 1 ? 'the path splits ' + nd.kids.length + ' ways after it' : nd.kids.length === 1 ? 'a word ends on it' : 'it is the end of a word with nothing below';
        note.firstChild.innerHTML = lab.length > 1
          ? 'The radix node <b>"' + lab + '"</b> stands for ' + lab.length + ' plain nodes: ' + lab.split('').join(', ') + '. All but the last have exactly one child and end no word. There is no choice to make on the way, so the chain is stored as one labelled edge. It stops at "' + lab[lab.length - 1] + '" because ' + why + '.'
          : 'The radix node <b>"' + lab + '"</b> is a single letter, the same as in the plain trie. It cannot merge with what follows because ' + why + '.';
      }
      plain.draw(ptree, { node: pn });
      radix.draw(rtree, { node: rn });
      mP.set(nP, max); mR.set(nR, max); mB.set(bound, max);
    }
    function setWords(v) { var a = parseWords(v, 2, 5, 7); field.bad(!a); if (a) { words = a; rebuild(); render(); } }
    var field = k.input({ label: 'words (2 to 5, up to 7 letters each)', name: 'Words', value: words.join(' '), width: 250,
      help: 'Your own words, drawn both ways. A long word that shares nothing with the others, like <code>zebra</code>, costs the plain trie 5 nodes and the radix tree one.', on: function (v) { setWords(v); } });
    var seg = k.seg([['stems', 'shared stems'], ['chains', 'long chains'], ['none', 'nothing shared']], 'stems', function (v) { field.input.value = SETS[v]; setWords(SETS[v]); }, { name: 'Example word sets',
      help: '<b>long chains</b> saves the most: runs of letters with no branching collapse into one radix node. <b>shared stems</b> saves the least, because every place where words split needs its own node in both trees.' });
    radix.onNode(function (id) { if (id !== 'r' && info[id]) { sel = id; render(); } });
    body.appendChild(k.tools(field, seg));
    body.appendChild(k.row(
      k.h('div', null, k.h('div', { class: 'p13-cap', text: 'Plain trie' }), k.stage(plain.el)),
      k.h('div', null, k.h('div', { class: 'p13-cap', text: 'Radix tree (click a node)' }), k.stage(radix.el))));
    body.appendChild(mP.el); body.appendChild(mR.el); body.appendChild(mB.el);
    body.appendChild(note);
    rebuild(); render();
  });

  /* ============ 5. Aho-Corasick: one pass over the text for every pattern ============ */
  DSA.viz('p13-ac', function (body, k) {
    var pats = ['he', 'she', 'his', 'hers'], text = 'ushers';
    var view = trieView(k, { label: 'pattern trie with failure links', minDepth: 4, dy: 50 });
    var tape = k.tape({ name: 'text, read once from left to right' });
    var vars = k.vars();
    function nm(id) { return id === 'r' ? 'the root' : '"' + id.slice(1) + '"'; }

    function build() {
      var root = mk(), all = [], links = [], f = [], i;
      root.id = 'r'; root.out = []; root.fail = root;
      pats.forEach(function (w) {
        var cur = root;
        for (var j = 0; j < w.length; j++) {
          if (!cur.kids[w[j]]) { cur.kids[w[j]] = mk(); cur.kids[w[j]].id = cur.id + w[j]; }
          cur = cur.kids[w[j]];
        }
        cur.end = true;
      });
      /* failure links, breadth first: a child's link is found by following its parent's links */
      var queue = keys(root).map(function (c) { var v = root.kids[c]; v.fail = root; v.out = v.end ? [v.id.slice(1)] : []; return v; });
      while (queue.length) {
        var u = queue.shift(); all.push(u);
        keys(u).forEach(function (c) {
          var v = u.kids[c], fl = u.fail;
          while (fl !== root && !fl.kids[c]) fl = fl.fail;
          v.fail = fl.kids[c] && fl.kids[c] !== v ? fl.kids[c] : root;
          v.out = (v.end ? [v.id.slice(1)] : []).concat(v.fail.out);
          queue.push(v);
        });
      }
      all.forEach(function (v) { if (v.fail !== root) links.push({ a: v.id, b: v.fail.id }); });
      var tree = snap(root, 'r', ''), cur = root, hops = 0, found = [];
      function push(o) { o.tree = tree; o.links = links; o.hops = hops; o.found = found.slice(); f.push(o); }
      push({ at: -1, cur: 'r', note: 'The patterns ' + pats.join(', ') + ' sit in one trie. Each dashed arrow is a <b>failure link</b>: it points to the longest ending of that node\'s string that is also a path from the root. Links that point to the root are not drawn (' + (all.length - links.length) + ' of ' + all.length + ' here).' });
      for (i = 0; i < text.length; i++) {
        var c = text[i];
        while (cur !== root && !cur.kids[c]) {
          var from = cur; cur = cur.fail; hops++;
          push({ at: i, cur: cur.id, hop: cur === root ? null : from.id + '>' + cur.id, was: from.id,
            note: 'Reading <b>' + c + '</b>: ' + nm(from.id) + ' has no child ' + c + '. Follow its failure link to ' + nm(cur.id) + '. ' + (cur === root ? 'Nothing read so far can start a pattern any more.' : 'The text is not re-read: ' + nm(cur.id) + ' is the longest ending of ' + nm(from.id) + ' that could still grow into a pattern.') });
        }
        if (cur.kids[c]) {
          cur = cur.kids[c];
          push({ at: i, cur: cur.id, note: 'Reading <b>' + c + '</b>: follow the child edge. The automaton sits at ' + nm(cur.id) + ', which means the last ' + (cur.id.length - 1) + ' letter' + (cur.id.length === 2 ? '' : 's') + ' of the text so far ' + (cur.id.length === 2 ? 'is' : 'are') + ' the start of a pattern.' });
        } else push({ at: i, cur: 'r', note: 'Reading <b>' + c + '</b>: the root has no child ' + c + '. No pattern starts with ' + c + ', so stay at the root.' });
        if (cur.out.length) {
          var now = cur.out.map(function (p) { return { p: p, s: i - p.length + 1, e: i }; });
          now.forEach(function (m) { found.push(m); });
          push({ at: i, cur: cur.id, match: now, note: 'Match: ' + now.map(function (m) { return '<b>' + m.p + '</b> at positions ' + m.s + ' to ' + m.e; }).join(', and ') + '.' + (now.length > 1 || !cur.end ? ' The failure chain from ' + nm(cur.id) + ' passes through a node where a shorter pattern ends, so that one is reported in the same step.' : '') });
        }
      }
      push({ at: text.length, cur: cur.id, fin: true, note: 'End of text. ' + text.length + ' letters were read once each, with ' + hops + ' failure hop' + (hops === 1 ? '' : 's') + ' in total, and ' + found.length + ' match' + (found.length === 1 ? ' was' : 'es were') + ' found. A hop only happens after an earlier step went one level deeper, so hops can never outnumber letters.' });
      return f;
    }
    function draw(fr) {
      var ns = {}, best = null;
      ns[fr.cur] = 'active';
      if (fr.was) ns[fr.was] = 'compare';
      if (fr.match) { fr.match.forEach(function (m) { if (!best || m.p.length > best.p.length) best = m; var id = 'r' + m.p; ns[id] = 'path'; }); }
      view.draw(fr.tree, { node: ns, links: fr.links.map(function (l) { return { a: l.a, b: l.b, state: fr.hop === l.a + '>' + l.b ? 'active' : null }; }) });
      tape.set({ items: text.split(''),
        cls: text.split('').map(function (_, i) { return best && i >= best.s && i <= best.e ? 'path' : i === fr.at ? 'active' : i < fr.at ? 'frontier' : null; }),
        win: best ? [best.s, best.e] : null, ptrs: { i: fr.at } });
      vars.set({ 'automaton is at': fr.cur === 'r' ? 'root' : '"' + fr.cur.slice(1) + '"', 'failure hops': fr.hops,
        matches: fr.found.length ? fr.found.map(function (m) { return m.p + '@' + m.s; }).join(', ') : 'none yet' });
    }
    var inT = k.input({ label: 'text (1 to 12 letters)', name: 'Text', value: text, width: 170,
      help: 'The text read once, left to right. Each letter costs one step down or a few failure hops, never a restart, so the work grows with the text length, not with the number of patterns.', on: function (v) {
      v = v.trim().toLowerCase(); var ok = /^[a-z]{1,12}$/.test(v); inT.bad(!ok); if (ok) { text = v; player.set(build()); }
    } });
    var inP = k.input({ label: 'patterns (2 to 4, up to 5 letters each)', name: 'Patterns', value: pats.join(' '), width: 230,
      help: 'The words to find, built into one trie with failure links. When the next letter has no child, a dashed failure link jumps to the longest ending of what was read that is also the start of a pattern. Patterns that share endings, like <code>she</code> and <code>he</code>, are found in the same pass.', on: function (v) {
      var a = parseWords(v, 2, 4, 5); inP.bad(!a); if (a) { pats = a; player.set(build()); }
    } });
    body.appendChild(k.tools(inT, inP));
    body.appendChild(k.stage(tape.el, view.el));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'current node, or the failure link just taken'], ['compare', 'node just left'], ['frontier', 'text already read'], ['path', 'a pattern that ends here']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });

  /* ============ 6. A trie over bits: best XOR partner ============ */
  DSA.viz('p13-xor', function (body, k) {
    var B = 5, nums = [3, 10, 5, 25, 2, 8], x = 5;
    var view = trieView(k, { label: 'binary trie of the numbers', minDepth: 5, dy: 44, r: 13, maxDx: 58 });
    var grid = k.grid({ rows: 3, cols: B, rowHead: ['x', 'partner', 'x XOR partner'], colHead: ['16', '8', '4', '2', '1'], corner: 'bit worth' });
    var vars = k.vars();
    var chips = k.h('div', { class: 'p13-chips' });
    function bits(v) { var s = ''; for (var b = B - 1; b >= 0; b--) s += (v >> b) & 1; return s; }

    function build() {
      var root = mk(), sub = {}, f = [], best = { v: -1 };
      nums.forEach(function (v) { insert(root, bits(v)); sub['r' + bits(v)] = v; });
      nums.forEach(function (a) { nums.forEach(function (b) { if ((a ^ b) > best.v) best = { v: a ^ b, a: a, b: b }; }); });
      var tree = snap(root, 'r', ''), cur = root, id = 'r', st = {}, part = '', xr = 0;
      function push(col, note, fin) { var node = k.clone(st); if (!fin) node[id] = 'active'; f.push({ tree: tree, sub: sub, node: node, col: col, part: part, xr: xr, best: best, fin: fin, note: note }); }
      push(-1, 'Each number is stored as ' + B + ' bits, most valuable bit first, so a number is a path of ' + B + ' nodes. To find the partner that gives <b>x = ' + x + '</b> (' + bits(x) + ') the largest XOR, walk down and ask for the <b>opposite</b> bit at every level.');
      for (var b = B - 1; b >= 0; b--) {
        var bit = (x >> b) & 1, want = 1 - bit, worth = 1 << b;
        if (cur.kids[want]) {
          cur = cur.kids[want]; id += want; part += want; xr |= worth; st[id] = 'done';
          push(B - 1 - b, 'Bit worth ' + worth + ': x has <b>' + bit + '</b>, so a partner with <b>' + want + '</b> here makes the XOR bit 1. That child exists, so take it. The XOR gains ' + worth + ' and is now ' + xr + '.');
        } else {
          cur = cur.kids[bit]; id += bit; part += bit; st[id] = 'compare';
          push(B - 1 - b, 'Bit worth ' + worth + ': x has <b>' + bit + '</b> and wants a ' + want + ', but no number left on this path has ' + want + ' here. Take the ' + bit + ' child. This XOR bit stays 0.');
        }
      }
      var p = parseInt(part, 2);
      push(B, 'The path spells ' + part + ' = <b>' + p + '</b>, and ' + x + ' XOR ' + p + ' = <b>' + xr + '</b>. Nothing stored does better with ' + x + ': winning a bit worth 16 beats losing 8 + 4 + 2 + 1 = 15, so the choice at each level is safe. Run this ' + B + '-step walk for every number and keep the largest: ' + best.a + ' XOR ' + best.b + ' = ' + best.v + '.', true);
      return f;
    }
    function draw(fr) {
      view.draw(fr.tree, { node: fr.node, sub: fr.sub });
      var xb = bits(x);
      grid.set({
        v: function (r, c) { return r === 0 ? xb[c] : c < fr.part.length ? (r === 1 ? fr.part[c] : (xb[c] === fr.part[c] ? 0 : 1)) : null; },
        cls: function (r, c) {
          if (c >= fr.part.length && r > 0) return 'empty';
          if (r === 2) return xb[c] !== fr.part[c] ? 'done' : 'compare';
          return c === fr.col ? 'active' : null;
        }
      });
      vars.set({ x: x, 'partner so far': fr.part || '–', 'XOR so far': fr.xr, 'best pair overall': fr.best.a + ' XOR ' + fr.best.b + ' = ' + fr.best.v });
    }
    function mkChips() {
      chips.textContent = '';
      chips.appendChild(k.h('span', { class: 'p13-cap', style: { margin: '0 4px 0 0' }, text: 'x =' }));
      nums.forEach(function (v) {
        chips.appendChild(k.button(String(v), function () { x = v; mkChips(); player.set(build()); }, v === x ? 'on' : ''));
      });
    }
    var inN = k.input({ label: 'numbers (2 to 6, each 0 to 31)', name: 'Numbers', value: nums.join(' '), width: 220,
      help: 'The numbers stored in the trie, 5 bits each. Numbers with the same top bits share the top of their paths. Type <code>0 31</code> and the walk gets the opposite bit at every level, for the largest possible XOR, 31.', on: function (v) {
      var a = k.ints(v, { min: 0, max: 31, minLen: 2, maxLen: 6 }); inN.bad(!a);
      if (a) { nums = a.filter(function (y, i) { return a.indexOf(y) === i; }); if (nums.indexOf(x) < 0) x = nums[0]; mkChips(); player.set(build()); }
    } });
    mkChips();
    k.explain('x =', 'Picks which stored number looks for its best partner. The walk takes the opposite bit at each level when that child exists. When it does not, the bit is forced, shown in the compare colour, and that XOR bit stays 0.', chips);
    body.appendChild(k.tools(inN, chips));
    body.appendChild(k.row(k.stage(view.el), k.h('div', null, grid.el, vars.el)));
    body.appendChild(k.legend([['active', 'current node / bit'], ['done', 'got the opposite bit: XOR bit is 1'], ['compare', 'forced to take the same bit: XOR bit is 0']]));
    var player = k.player({ frames: build(), draw: draw, interval: 1500 });
  });
})();
