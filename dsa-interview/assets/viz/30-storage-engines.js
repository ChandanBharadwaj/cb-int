/* Widgets for pages/30-storage-engines.html
   p30-height  rows, key size and page size -> fan-out, tree levels, what fits in RAM
   p30-bplus   a B+ tree the reader inserts into, searches and range-scans (page splits glide apart)
   p30-wal     write, crash and recover, with and without a write-ahead log
   p30-lsm     live LSM tree on a key axis: flushes, leveled or size-tiered compaction, three amplifications
   p30-skip    skip list: search path that drops lanes, insert with coin flips                          */
(function () {
  'use strict';

  if (!document.getElementById('p30-style')) {
    var st = document.createElement('style');
    st.id = 'p30-style';
    st.textContent = [
      '.p30-page{fill:color-mix(in srgb,var(--l,var(--v-idle-line)) 16%,var(--v-stage));stroke:var(--l,var(--v-idle-line));stroke-width:1.6;transition:fill .3s,stroke .3s}',
      '.p30-inner .g-node rect{fill:var(--f,transparent);stroke-dasharray:3 2}',
      '.p30-cap{font:650 12px var(--sans);fill:var(--text-soft)}',
      '.p30-capb{font:700 12.5px var(--sans);fill:var(--text)}',
      '.p30-zone{fill:color-mix(in srgb,var(--zc,var(--v-idle-line)) 9%,transparent);stroke:var(--zc,var(--v-idle-line));stroke-width:1.4;stroke-dasharray:6 4}',
      '.p30-slot{fill:none;stroke:var(--v-idle-line);stroke-width:1;stroke-dasharray:3 3;opacity:.7}',
      '.p30-file{fill:color-mix(in srgb,var(--l,var(--v-idle-line)) 14%,transparent);stroke:var(--l,var(--text-soft));stroke-width:1.5;transition:stroke .25s,fill .25s}',
      '.p30-file.s-dim{stroke-dasharray:3 3;opacity:.55}',
      '.p30-ent{fill:var(--v-idle);stroke:var(--v-idle-line);stroke-width:1}',
      '.p30-ent.live{fill:var(--v-frontier);stroke:var(--v-frontier)}',
      '.p30-ent.tomb{fill:var(--v-bad);stroke:var(--v-bad)}',
      '.p30-ent.tomb.old{fill:transparent}',
      '.p30-probe{stroke:var(--v-path);stroke-width:2;stroke-dasharray:4 3}',
      '.p30-gauges{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px}',
      '.p30-gauge{background:var(--bg-card);border:1px solid var(--border);border-radius:12px;padding:10px 12px}',
      '.p30-gauge span{display:block;font-size:.7rem;font-weight:750;text-transform:uppercase;letter-spacing:.07em;color:var(--text-soft)}',
      '.p30-gauge b{display:block;font:700 1.35rem var(--mono);color:var(--text);margin:2px 0 6px}',
      '.p30-gauge small{display:block;font-size:.78rem;color:var(--text-soft);margin-top:6px;line-height:1.35}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function big(n) {
    if (n < 1e4) return commas(n);
    var u = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
    for (var i = 0; i < u.length; i++) if (n >= u[i][0]) { var v = n / u[i][0]; return (v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).toString().replace(/\.0+$/, '') + ' ' + u[i][1]; }
    return commas(n);
  }
  function bytes(b) {
    var u = ['bytes', 'KB', 'MB', 'GB', 'TB', 'PB'], i = 0;
    while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
    return (b >= 100 || i === 0 ? Math.round(b) : b >= 10 ? b.toFixed(1) : b.toFixed(2)) + ' ' + u[i];
  }
  function ms(t) { return t >= 1000 ? (t / 1000).toFixed(1) + ' s' : t >= 10 ? Math.round(t) + ' ms' : t.toFixed(1) + ' ms'; }
  function noteBox(k) { return k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div')); }

  /* ------------------------------------------------------------------
     1. Fan-out and height: why a billion rows is four page reads
     ------------------------------------------------------------------ */
  DSA.viz('p30-height', function (body, k) {
    var NS = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12];
    var KEYB = [4, 8, 16, 36, 64, 128, 256];
    var KEYNAME = { 4: '4 bytes (int)', 8: '8 bytes (bigint)', 16: '16 bytes (uuid)', 36: '36 bytes (uuid as text)', 64: '64 bytes (an email)', 128: '128 bytes', 256: '256 bytes (a URL)' };
    var ni = 6, ki = 1, page = 8192;                    /* 8 KB pages, the PostgreSQL default */
    var svg = k.s('svg', { viewBox: '0 0 440 240', role: 'img', 'aria-label': 'Tree levels for a binary tree and a B+ tree' });
    var vars = k.vars(), out = noteBox(k);

    function render() {
      var n = NS[ni], keyB = KEYB[ki];
      /* rough model: an index entry is the key plus about 12 bytes of pointer and header; pages kept 90% full */
      var f = Math.max(2, Math.floor(page * 0.9 / (keyB + 12)));
      var pages = [], p = Math.ceil(n / f);
      pages.push(p);
      while (p > 1) { p = Math.ceil(p / f); pages.push(p); }
      pages.reverse();
      var lv = pages.length, bin = Math.ceil(Math.log(n + 1) / Math.LN2);
      var inner = 0; for (var i = 0; i < lv - 1; i++) inner += pages[i];

      svg.textContent = '';
      var bw = Math.min(13, 420 / bin);
      function strip(y, count, color, label) {
        svg.appendChild(k.s('text', { x: 10, y: y, class: 'p30-capb', text: label }));
        for (var j = 0; j < count; j++) svg.appendChild(k.s('rect', { x: 10 + j * bw, y: y + 7, width: Math.max(2, bw - 2), height: 13, rx: 3, fill: color }));
      }
      strip(14, bin, 'var(--v-bad)', 'Balanced binary tree: ' + bin + ' levels = ' + bin + ' page reads');
      strip(58, lv, 'var(--v-done)', 'B+ tree, ' + commas(f) + ' keys per page: ' + lv + (lv === 1 ? ' level = 1 page read' : ' levels = ' + lv + ' page reads'));
      var y0 = 104, maxLog = Math.max(1, Math.log10(pages[lv - 1]));
      svg.appendChild(k.s('text', { x: 10, y: y0 - 6, class: 'p30-cap', text: 'What the B+ tree looks like, level by level' }));
      for (i = 0; i < lv; i++) {
        var w = 14 + 226 * Math.log10(pages[i]) / maxLog, leaf = i === lv - 1, y = y0 + i * 27;
        svg.appendChild(k.s('rect', { x: 315 - w / 2, y: y, width: w, height: 21, rx: 6, fill: leaf ? 'var(--v-idle)' : 'var(--v-frontier)', stroke: leaf ? 'var(--v-idle-line)' : 'var(--v-frontier)', 'stroke-width': 1.2 }));
        var name = lv === 1 ? 'one leaf page holds it all' : i === 0 ? 'root · 1 page' : (leaf ? 'leaves · ' : 'level ' + (i + 1) + ' · ') + big(pages[i]) + ' pages';
        svg.appendChild(k.s('text', { x: 10, y: y + 15, class: 'p30-capb', text: name }));
      }
      svg.setAttribute('viewBox', '0 0 440 ' + (y0 + lv * 27 + 4));

      vars.set({
        'keys per page (fan-out)': commas(f),
        'levels above the leaves': lv - 1,
        'size of those levels': lv === 1 ? 'none' : bytes(inner * page),
        'size of the leaf level': bytes(pages[lv - 1] * page)
      });
      var cold = 'With every page on a spinning disk (about 10 ms per random read), one lookup takes about <b>' + ms(lv * 10) + '</b> in the B+ tree and <b>' + ms(bin * 10) + '</b> in the binary tree.';
      var warm = lv === 1 ? ' The whole index is one page.' : inner * page > 64 * 1073741824 ? ' Here the blue levels take <b>' + bytes(inner * page) + '</b>, too much to keep in memory, so several of those page reads really do hit the disk. Wide keys make an index both larger and slower.' : ' The blue levels take only <b>' + bytes(inner * page) + '</b>, so they stay cached in memory. A lookup then needs about <b>one</b> real disk read: the leaf.';
      out.firstChild.innerHTML = '<b>' + big(n) + ' rows.</b> ' + cold + warm;
    }

    body.appendChild(k.tools(
      k.slider({ label: 'rows:', name: 'Rows', min: 0, max: NS.length - 1, value: ni, width: 170, fmt: function (v) { return big(NS[v]); }, on: function (v) { ni = v; render(); },
        help: 'How many rows the index covers. Each 10× more rows adds about 3 to 4 levels to the binary tree, but the B+ tree gains a level only when the rows pass another multiple of its fan-out, so a trillion rows still need only 5 page reads.' }),
      k.slider({ label: 'key size:', name: 'Key size', min: 0, max: KEYB.length - 1, value: ki, width: 170, fmt: function (v) { return KEYNAME[KEYB[v]]; }, on: function (v) { ki = v; render(); },
        help: 'How wide each indexed key is, on 8 KB pages. A wider key fits fewer times on a page, so the fan-out falls, the tree can gain a level and the inner levels grow too large to cache: going from a bigint to a URL drops the fan-out from 368 to 27 and takes a billion rows from 4 levels to 7.' })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['frontier', 'inner levels: signposts only, small enough to cache in RAM'], ['', 'leaf level: the index entries, on disk']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     2. B+ tree: insert with page splits, search, range scan along the leaf chain
     ------------------------------------------------------------------ */
  DSA.viz('p30-bplus', function (body, k) {
    var CW = 22, PAD = 4, NH = 30, GAP = 12, LY = 60, W = 440, MAXW = 434;
    var START = [5, 12, 20, 27, 33, 41, 48, 56, 63];
    var order = 4, root, nid = 0;                       /* order 4: at most 3 keys per page */

    function mk(leaf) { return { id: 'n' + (++nid), leaf: leaf, keys: [], kids: [], next: null }; }
    function childIndex(n, key) { var i = 0; while (i < n.keys.length && key >= n.keys[i]) i++; return i; }
    function height() { var h = 1, n = root; while (!n.leaf) { n = n.kids[0]; h++; } return h; }
    function snap() {
      var nodes = [], leaves = [];
      (function walk(n, d) {
        nodes.push({ id: n.id, leaf: n.leaf, keys: n.keys.slice(), kids: n.kids.map(function (c) { return c.id; }), depth: d });
        if (n.leaf) leaves.push(n.id); else n.kids.forEach(function (c) { walk(c, d + 1); });
      })(root, 0);
      return { nodes: nodes, leaves: leaves, rootId: root.id };
    }
    function cloneTree() {
      var prev = null;
      return (function cp(n) {
        var c = { id: n.id, leaf: n.leaf, keys: n.keys.slice(), kids: [], next: null };
        if (n.leaf) { if (prev) prev.next = c; prev = c; } else c.kids = n.kids.map(cp);
        return c;
      })(root);
    }
    function layout(sn) {
      var by = {}, pos = {}, x = 0, maxD = 0;
      sn.nodes.forEach(function (n) { by[n.id] = n; });
      sn.leaves.forEach(function (id) { var w = Math.max(1, by[id].keys.length) * CW + PAD * 2; pos[id] = { x: x, w: w }; x += w + GAP; });
      var total = x - GAP;
      (function place(id) {
        var n = by[id]; maxD = Math.max(maxD, n.depth);
        if (!n.leaf) {
          n.kids.forEach(place);
          var a = pos[n.kids[0]], b = pos[n.kids[n.kids.length - 1]], w = Math.max(1, n.keys.length) * CW + PAD * 2;
          pos[id] = { x: (a.x + a.w / 2 + b.x + b.w / 2) / 2 - w / 2, w: w };
        }
        pos[id].y = 8 + n.depth * LY;
      })(sn.rootId);
      var off = (W - total) / 2;
      Object.keys(pos).forEach(function (id) { pos[id].x += off; });
      return { pos: pos, total: total, depth: maxD, by: by };
    }
    function show(n) { return '[' + n.keys.join(' | ') + ']'; }
    function ord(i) { return ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][i] || (i + 1) + 'th'; }
    function routeNote(n, key, ci) {
      var why = ci === 0 ? key + ' is smaller than ' + n.keys[0]
        : ci === n.keys.length ? key + ' is at least ' + n.keys[ci - 1]
        : key + ' is at least ' + n.keys[ci - 1] + ' and smaller than ' + n.keys[ci];
      return 'Read page ' + show(n) + '. ' + why + ', so follow its <b>' + ord(ci) + '</b> pointer down.';
    }
    /* Walk from the root to the leaf for `key`, recording one frame per page read. */
    function descend(key, f) {
      var n = root, path = [];
      while (!n.leaf) {
        var ci = childIndex(n, key), ns = {}, es = {};
        ns[n.id] = 'compare'; es[n.id + '-' + n.kids[ci].id] = 'active';
        f.push({ sn: snap(), node: ns, edge: es, note: routeNote(n, key, ci) });
        path.push(n); n = n.kids[ci];
      }
      return { leaf: n, path: path };
    }

    function fInsert(key) {
      var f = [], d = descend(key, f), n = d.leaf, path = d.path, ns = {}, ks = {}, changed = 1;
      if (n.keys.indexOf(key) >= 0) {
        ns[n.id] = 'done'; ks[n.id] = {}; ks[n.id][key] = 'path';
        f.push({ sn: snap(), node: ns, key: ks, note: '<b>' + key + '</b> is already in this leaf. This tree keeps one entry per key, so nothing changes.' });
        return f;
      }
      var i = 0; while (i < n.keys.length && n.keys[i] < key) i++;
      n.keys.splice(i, 0, key);
      ks[n.id] = {}; ks[n.id][key] = 'active';
      if (n.keys.length < order) {
        ns[n.id] = 'active';
        f.push({ sn: snap(), node: ns, key: ks, note: 'Reached the leaf. Put <b>' + key + '</b> in its sorted place. The page now holds ' + n.keys.length + ' of ' + (order - 1) + ' keys, so there was room. One page changed and the insert is finished.' });
        return f;
      }
      ns[n.id] = 'bad';
      f.push({ sn: snap(), node: ns, key: ks, note: 'Put <b>' + key + '</b> in its sorted place. The leaf now holds ' + n.keys.length + ' keys, but a page has room for ' + (order - 1) + '. The page is over-full, so it must <b>split</b>.' });
      var node = n;
      while (node.keys.length >= order) {
        var mid = node.keys.length >> 1, right = mk(node.leaf), sep, wasLeaf = node.leaf;
        if (node.leaf) { right.keys = node.keys.splice(mid); sep = right.keys[0]; right.next = node.next; node.next = right; }
        else { sep = node.keys[mid]; right.keys = node.keys.splice(mid + 1); node.keys.pop(); right.kids = node.kids.splice(mid + 1); }
        changed += 2;
        var parent = path.pop(), grew = false;
        if (!parent) { parent = mk(false); parent.kids = [node]; root = parent; grew = true; }
        var ci = parent.kids.indexOf(node);
        parent.keys.splice(ci, 0, sep); parent.kids.splice(ci + 1, 0, right);
        var from = {}; from[right.id] = node.id; if (grew) from[parent.id] = node.id;
        var full = parent.keys.length >= order;
        ns = {}; ns[node.id] = 'done'; ns[right.id] = 'done'; ns[parent.id] = full ? 'bad' : 'active';
        ks = {}; ks[parent.id] = {}; ks[parent.id][sep] = 'active';
        var note = wasLeaf
          ? 'Split the leaf in half: ' + show(node) + ' stays, ' + show(right) + ' moves to a new page. The first key of the new page, <b>' + sep + '</b>, is <b>copied</b> up as a signpost. It also stays in the leaf, because leaves hold the real entries.'
          : 'Split the inner page: ' + show(node) + ' stays, ' + show(right) + ' moves to a new page. The middle key <b>' + sep + '</b> <b>moves</b> up. Inner pages only route, so it does not need to stay below.';
        if (grew) note += ' The page that split was the root, so a new root is created above it. This is the only way the tree gets taller, which is why every leaf is always at the same depth.';
        else if (full) note += ' Now the parent is over-full too, so the split continues one level up.';
        f.push({ sn: snap(), node: ns, key: ks, from: from, note: note });
        node = parent;
      }
      f.push({ sn: snap(), node: {}, note: 'Done. Inserting <b>' + key + '</b> wrote ' + changed + ' pages. The tree is ' + height() + ' level' + (height() > 1 ? 's' : '') + ' tall, so any lookup reads ' + height() + ' page' + (height() > 1 ? 's' : '') + '.' });
      return f;
    }
    function fSearch(key) {
      var f = [], d = descend(key, f), n = d.leaf, ns = {}, ks = {}, hit = n.keys.indexOf(key) >= 0;
      ns[n.id] = hit ? 'done' : 'bad';
      if (hit) { ks[n.id] = {}; ks[n.id][key] = 'path'; }
      f.push({ sn: snap(), node: ns, key: ks, note: (hit ? 'Found <b>' + key + '</b> in leaf ' + show(n) + '.' : '<b>' + key + '</b> is not in leaf ' + show(n) + ', and this is the only leaf that could hold it. So it is not in the tree.') +
        ' The search read ' + height() + ' page' + (height() > 1 ? 's' : '') + ': one per level, whatever the key.' });
      return f;
    }
    function fRange(lo, hi) {
      var f = [], d = descend(lo, f), leaf = d.leaf, got = [], ks = {}, ns = {}, links = 0, stop = false;
      while (leaf && !stop) {
        ks[leaf.id] = {};
        var here = [];
        for (var i = 0; i < leaf.keys.length; i++) {
          var key = leaf.keys[i];
          if (key > hi) { stop = true; ks[leaf.id][key] = 'bad'; break; }
          if (key >= lo) { ks[leaf.id][key] = 'path'; got.push(key); here.push(key); }
        }
        var st = {}; Object.keys(ns).forEach(function (id) { st[id] = 'done'; }); st[leaf.id] = 'active'; ns[leaf.id] = 1;
        var last = stop || !leaf.next;
        var lk = {}; if (!last) lk[leaf.id] = 'active';
        f.push({ sn: snap(), node: st, key: k.clone(ks), link: lk, note:
          'Leaf ' + show(leaf) + ': ' + (here.length ? 'take ' + here.join(', ') + '.' : 'nothing in range here.') +
          (stop ? ' The next key is larger than ' + hi + ', so the scan stops.' : leaf.next ? ' Not past ' + hi + ' yet, so follow the link to the next leaf. No trip back to the root.' : ' This is the last leaf.') });
        if (!last) links++;
        leaf = stop ? null : leaf.next;
      }
      var fin = {}; Object.keys(ns).forEach(function (id) { fin[id] = 'done'; });
      f.push({ sn: snap(), node: fin, key: k.clone(ks), note: 'Range ' + lo + ' to ' + hi + ' returned <b>' + (got.length ? got.join(', ') : 'nothing') + '</b>, already sorted. Cost: one descent of ' + height() + ' page' + (height() > 1 ? 's' : '') + ', then ' + links + ' leaf link' + (links === 1 ? '' : 's') + '.' });
      return f;
    }
    function fits(frames) { return frames.every(function (fr) { return layout(fr.sn).total <= MAXW; }); }
    function fresh(keys) { nid = 0; root = mk(true); keys.forEach(function (key) { fInsert(key); }); }

    /* ---- drawing: nodes tween between layouts so a split is seen to pull apart ---- */
    var svg = k.s('svg', { viewBox: '0 0 440 190', role: 'img', 'aria-label': 'B+ tree' });
    svg.appendChild(k.s('defs', k.s('marker', { id: 'p30lk', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, markerUnits: 'userSpaceOnUse', orient: 'auto' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'g-arrow' }))));
    var gE = k.s('g'), gN = k.s('g'), capLeaf = k.s('text', { class: 'p30-cap', 'text-anchor': 'middle', x: 220 });
    svg.appendChild(gE); svg.appendChild(gN); svg.appendChild(capLeaf);
    var cur = {}, raf = 0;
    function place(P, fr, L) {
      gE.textContent = '';
      fr.sn.nodes.forEach(function (n) {
        var p = P[n.id], el = gN.querySelector('[data-id="' + n.id + '"]');
        if (el) el.setAttribute('transform', 'translate(' + p.x + ',' + p.y + ')');
        n.kids.forEach(function (cid, i) {
          var c = P[cid], x1 = p.x + (n.keys.length ? PAD + i * CW : p.w / 2), y1 = p.y + NH, x2 = c.x + c.w / 2, y2 = c.y;
          var st = fr.edge && fr.edge[n.id + '-' + cid];
          gE.appendChild(k.s('path', { class: 'g-edge' + (st ? ' s-' + st : ''), d: 'M' + x1 + ',' + y1 + ' C' + x1 + ',' + (y1 + 18) + ' ' + x2 + ',' + (y2 - 18) + ' ' + x2 + ',' + y2 }));
        });
      });
      for (var i = 0; i + 1 < fr.sn.leaves.length; i++) {
        var a = P[fr.sn.leaves[i]], b = P[fr.sn.leaves[i + 1]], ls = fr.link && fr.link[fr.sn.leaves[i]];
        gE.appendChild(k.s('path', { class: 'g-edge' + (ls ? ' s-' + ls : ''), d: 'M' + (a.x + a.w) + ',' + (a.y + NH / 2) + ' L' + (b.x - 1) + ',' + (b.y + NH / 2), 'marker-end': 'url(#p30lk)' }));
      }
    }
    function draw(fr) {
      var L = layout(fr.sn), target = L.pos, levels = Math.max(2, L.depth);
      svg.setAttribute('viewBox', '0 0 440 ' + (8 + levels * LY + NH + 24));
      capLeaf.setAttribute('y', 8 + L.depth * LY + NH + 16);
      capLeaf.textContent = L.depth === 0 ? 'one leaf page is the whole tree' : 'leaf pages, linked left to right →';
      gN.textContent = '';
      fr.sn.nodes.forEach(function (n) {
        var w = target[n.id].w, stt = fr.node && fr.node[n.id], kst = (fr.key && fr.key[n.id]) || {};
        var g = k.s('g', { 'data-id': n.id, class: n.leaf ? 'p30-leaf' : 'p30-inner' });
        g.appendChild(k.s('rect', { class: 'p30-page' + (stt ? ' s-' + stt : ''), x: 0, y: 0, width: w, height: NH, rx: 7 }));
        n.keys.forEach(function (key, i) {
          g.appendChild(k.s('g', { class: 'g-node' + (kst[key] ? ' s-' + kst[key] : '') },
            k.s('rect', { x: PAD + i * CW + 1, y: PAD, width: CW - 2, height: NH - 2 * PAD, rx: 4 }),
            k.s('text', { x: PAD + i * CW + CW / 2, y: NH / 2, style: { fontSize: '13px' }, text: key })));
        });
        gN.appendChild(g);
      });
      var start = {};
      Object.keys(target).forEach(function (id) { start[id] = cur[id] || (fr.from && cur[fr.from[id]]) || target[id]; });
      if (raf) cancelAnimationFrame(raf);
      var t0 = 0, DUR = 420;
      function frame(now) {
        if (!t0) t0 = now;
        var t = k.reduced ? 1 : Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - t, 3), P = {};
        Object.keys(target).forEach(function (id) {
          P[id] = { x: start[id].x + (target[id].x - start[id].x) * e, y: start[id].y + (target[id].y - start[id].y) * e, w: target[id].w };
        });
        cur = P; place(P, fr, L);
        raf = t < 1 ? requestAnimationFrame(frame) : 0;
      }
      var same = Object.keys(target).every(function (id) { return start[id].x === target[id].x && start[id].y === target[id].y; });
      if (same || k.reduced) { cur = k.clone(target); place(target, fr, L); raf = 0; } else { cur = start; place(start, fr, L); raf = requestAnimationFrame(frame); }
    }

    /* ---- controls ---- */
    function readKey(fld) { var a = k.ints(fld.input.value, { min: 1, max: 99, maxLen: 1 }); fld.bad(!a); return a ? a[0] : null; }
    function run(frames) { player.set(frames); if (frames.length > 1) player.play(); }
    function say(msg) { player.set([{ sn: snap(), node: {}, note: msg }]); }
    function insert() {
      var key = readKey(inKey); if (key == null) return;
      var backup = cloneTree(), keepId = nid, frames = fInsert(key);
      if (!fits(frames)) { root = backup; nid = keepId; say('The picture is full: adding <b>' + key + '</b> would need more pages than fit on this drawing. Press <b>Reset</b>. (A real tree keeps growing: only the drawing has a limit.)'); return; }
      run(frames);
    }
    var inKey = k.input({ label: 'key (1-99)', name: 'Key', value: '64', width: 90, grow: false,
      help: 'The key for <b>Insert</b> and <b>Search</b>. Keys that land in a full leaf force a split: try 64, 65 and 66 in turn.' });
    var inLo = k.input({ label: 'from', value: '18', width: 70, grow: false });
    var inHi = k.input({ label: 'to', value: '50', width: 70, grow: false });
    inKey.input.style.width = '76px'; inLo.input.style.width = '64px'; inHi.input.style.width = '64px';
    var ops = k.h('span', { style: { display: 'contents' } },
      k.button('Insert', insert, 'primary'),
      k.button('Search', function () { var key = readKey(inKey); if (key != null) run(fSearch(key)); }));
    k.explain('Insert and Search', 'Both walk from the root to one leaf, reading one page per level. <b>Insert</b> then adds the key there; a leaf with more than 3 keys splits in two and pushes a signpost key up, and a split root makes the tree one level taller. <b>Search</b> stops at the leaf: found or not.', ops);
    var range = k.h('span', { style: { display: 'contents' } }, inLo, inHi,
      k.button('Range scan', function () {
        var lo = readKey(inLo), hi = readKey(inHi); if (lo == null || hi == null) return;
        if (lo > hi) { inHi.bad(true); return; }
        run(fRange(lo, hi));
      }));
    k.explain('Range scan from … to', 'Finds the leaf for <b>from</b> like a search, then walks right along the leaf chain until it passes <b>to</b>, never going back up the tree. That chain is why a B+ tree answers "all keys between 18 and 50" with one descent plus the leaves it needs.', range);
    body.appendChild(k.tools(inKey, ops));
    body.appendChild(k.tools(range,
      k.button('Reset', function () { fresh(START); say('Back to 9 keys. Insert <b>45</b> to see a leaf split.'); inKey.input.value = '45'; })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['compare', 'page being read'], ['active', 'key or page just written'], ['bad', 'over-full page'], ['done', 'result of a split'], ['path', 'keys returned']]));
    fresh(START);
    var intro = { sn: snap(), node: {}, note: 'Nine keys in a B+ tree where a page holds at most 3 keys. Dashed keys in the top page are signposts. Solid keys in the leaves are the real entries. Press <b>Play</b> to insert 45 and watch a leaf split.' };
    var player = k.player({ frames: [intro].concat(fInsert(45)), draw: draw, interval: 1900 });
  });

  /* ------------------------------------------------------------------
     3. Write-ahead log: write, crash, recover
     ------------------------------------------------------------------ */
  DSA.viz('p30-wal', function (body, k) {
    var LETTERS = 'abcdefgh', MEMCAP = 5, WALCAP = 8;
    var walOn = true, mem, wal, ssts, truth, up, acked, lost, counter, rnd, busy = false, hot = {};
    var svg = k.s('svg', { viewBox: '0 0 440 246', role: 'img', 'aria-label': 'Memory and disk state of a storage engine' });
    var vars = k.vars(), out = noteBox(k);

    function reset() { mem = {}; wal = []; ssts = []; truth = {}; up = true; acked = 0; lost = 0; counter = 0; rnd = k.rng(11); hot = {}; }
    function visible(key) {
      if (key in mem) return mem[key];
      for (var i = 0; i < ssts.length; i++) if (key in ssts[i]) return ssts[i][key];
      return undefined;
    }
    function flush(why) {
      if (!Object.keys(mem).length) return '';
      ssts.unshift(mem); mem = {}; wal = [];
      var msg = why + ' The memtable is written to disk as one sorted file' + (walOn ? ', and the log is cleared: everything in it is now safe in that file.' : '.');
      if (ssts.length > 3) {
        var a = ssts.pop(), b = ssts.pop(), m = {};
        Object.keys(a).forEach(function (x) { m[x] = a[x]; }); Object.keys(b).forEach(function (x) { m[x] = b[x]; });
        ssts.push(m);
        msg += ' The two oldest files were merged into one (compaction).';
      }
      return msg;
    }
    function write() {
      if (busy) return;
      if (!up) { out.firstChild.innerHTML = 'The process is down. Press <b>Restart and recover</b> first.'; return; }
      var val = ++counter, key = LETTERS[(val * 3 + (rnd() < 0.35 ? 5 : 0)) % LETTERS.length];
      hot = {};
      if (walOn) { wal.push({ k: key, v: val }); hot.wal = wal.length - 1; }
      mem[key] = val; truth[key] = val; acked++; hot.mem = key;
      var msg = walOn
        ? 'Write <b>' + key + '=' + val + '</b>. Step 1: append it to the log on disk. Step 2: put it in the memtable in RAM. Only then is the client told "saved".'
        : 'Write <b>' + key + '=' + val + '</b>. With no log, it goes only into RAM, and the client is told "saved" anyway.';
      if (Object.keys(mem).length >= MEMCAP) msg += ' ' + flush('The memtable is full.');
      else if (wal.length >= WALCAP) msg += ' ' + flush('The log reached its size limit.');
      out.firstChild.innerHTML = msg; render();
    }
    function crash(torn) {
      if (busy) return;
      if (!up) { out.firstChild.innerHTML = 'It is already down. Press <b>Restart and recover</b>.'; return; }
      hot = {};
      var msg = '';
      if (torn) {
        var val = ++counter, key = LETTERS[(val * 3 + (rnd() < 0.35 ? 5 : 0)) % LETTERS.length];
        if (walOn) { wal.push({ k: key, v: val, torn: true }); hot.wal = wal.length - 1; }
        msg = 'The power failed halfway through writing <b>' + key + '=' + val + '</b>' + (walOn ? ': the log ends with half a record' : '') + '. The client never got "saved" for it. ';
      }
      var n = Object.keys(mem).length;
      mem = {}; up = false;
      out.firstChild.innerHTML = msg + '<b>Crash.</b> Everything in RAM is gone: ' + n + ' memtable entr' + (n === 1 ? 'y' : 'ies') + '. Only the disk is left. Press <b>Restart and recover</b>.';
      render();
    }
    function finishRecovery(replayed, tornSeen) {
      var gone = [];
      Object.keys(truth).forEach(function (key) { if (visible(key) !== truth[key]) gone.push(key + '=' + truth[key]); });
      lost += gone.length;
      truth = {};
      LETTERS.split('').forEach(function (key) { var v = visible(key); if (v !== undefined) truth[key] = v; });
      var msg = walOn ? 'Restarted. Replayed <b>' + replayed + '</b> log record' + (replayed === 1 ? '' : 's') + ' in order to rebuild the memtable.' : 'Restarted. There is no log to replay, so the memtable starts empty.';
      if (tornSeen) msg += ' The last record failed its checksum (it was cut short), so it was thrown away. That write was never acknowledged, so nothing promised is missing.';
      msg += gone.length ? ' <b>Lost ' + gone.length + ' acknowledged write' + (gone.length === 1 ? '' : 's') + ':</b> ' + gone.join(', ') + '. The clients were told these were saved.' : ' Every acknowledged write is back.';
      out.firstChild.innerHTML = msg; busy = false; render();
    }
    function recover() {
      if (busy) return;
      if (up) { out.firstChild.innerHTML = 'The process is running. Press <b>Crash</b> first to see what recovery does.'; return; }
      up = true; hot = {};
      var recs = walOn ? wal.slice() : [], tornSeen = false, i = 0;
      if (recs.length && recs[recs.length - 1].torn) { tornSeen = true; recs.pop(); wal.pop(); }
      if (k.reduced || !recs.length) { recs.forEach(function (r) { mem[r.k] = r.v; }); finishRecovery(recs.length, tornSeen); return; }
      busy = true;
      (function step() {
        if (i >= recs.length) { hot = {}; finishRecovery(recs.length, tornSeen); return; }
        var r = recs[i]; mem[r.k] = r.v; hot = { wal: i, mem: r.k };
        out.firstChild.innerHTML = 'Replaying log record ' + (i + 1) + ' of ' + recs.length + ': <b>' + r.k + '=' + r.v + '</b>.';
        render(); i++;
        setTimeout(step, 380);
      })();
    }
    function cell(x, y, w, text, state) {
      return k.s('g', { class: 'g-node' + (state ? ' s-' + state : '') },
        k.s('rect', { x: x, y: y, width: w, height: 28, rx: 6 }),
        k.s('text', { x: x + w / 2, y: y + 14, style: { fontSize: '13px' }, text: text }));
    }
    function render() {
      svg.textContent = '';
      svg.appendChild(k.s('rect', { class: 'p30-zone', x: 4, y: 4, width: 432, height: 76, rx: 12, style: { '--zc': up ? 'var(--v-frontier)' : 'var(--v-bad)' } }));
      svg.appendChild(k.s('text', { class: 'p30-capb', x: 14, y: 21, text: up ? 'RAM · fast, but gone after a crash' : 'RAM · power lost, nothing left' }));
      svg.appendChild(k.s('text', { class: 'p30-cap', x: 426, y: 21, 'text-anchor': 'end', text: 'memtable (sorted)' }));
      var mk = Object.keys(mem).sort();
      mk.forEach(function (key, i) { svg.appendChild(cell(14 + i * 52, 34, 48, key + '=' + mem[key], hot.mem === key ? 'active' : 'frontier')); });
      if (!mk.length) svg.appendChild(k.s('text', { class: 'p30-cap', x: 220, y: 52, 'text-anchor': 'middle', text: up ? 'empty' : '✕ ✕ ✕' }));

      svg.appendChild(k.s('rect', { class: 'p30-zone', x: 4, y: 90, width: 432, height: 152, rx: 12, style: { '--zc': 'var(--v-done)' } }));
      svg.appendChild(k.s('text', { class: 'p30-capb', x: 14, y: 107, text: 'Disk · survives a crash' }));
      svg.appendChild(k.s('text', { class: 'p30-cap', x: 14, y: 127, text: walOn ? 'write-ahead log: appended in arrival order →' : 'write-ahead log: switched off' }));
      wal.forEach(function (r, i) {
        svg.appendChild(cell(14 + i * 52, 134, 48, r.torn ? r.k + '=…' : r.k + '=' + r.v, r.torn ? 'bad' : hot.wal === i ? 'active' : 'compare'));
      });
      svg.appendChild(k.s('text', { class: 'p30-cap', x: 14, y: 185, text: 'sorted files (newest first)' }));
      ssts.forEach(function (t, i) {
        var keys = Object.keys(t).sort();
        svg.appendChild(cell(14 + i * 140, 192, 132, keys.join(' '), 'done'));
      });
      if (!ssts.length) svg.appendChild(k.s('text', { class: 'p30-cap', x: 220, y: 210, 'text-anchor': 'middle', text: 'none yet: the memtable has not been flushed' }));
      vars.set({ 'writes acknowledged': acked, 'acknowledged writes lost': lost, 'log records waiting': walOn ? wal.length : 'no log' });
    }
    var seg = k.seg([[true, 'With a log'], [false, 'No log']], true, function (v) { walOn = v; reset(); out.firstChild.innerHTML = v ? 'The log is on. Write a few keys, crash, and recover: nothing acknowledged is lost.' : 'The log is off. Write a few keys, then crash: whatever was only in RAM is gone for good.'; render(); },
      { name: 'With a log / No log', help: 'Starts again with the write-ahead log on or off. With <b>No log</b>, write, crash and recover: every write that was only in the memtable is lost, though the client was told it was saved. With the log, recovery replays it and loses nothing.' });
    var life = k.h('span', { style: { display: 'contents' } },
      k.button('Write a key', write, 'primary'),
      k.button('Crash', function () { crash(false); }),
      k.button('Crash mid-write', function () { crash(true); }),
      k.button('Restart and recover', recover));
    k.explain('Write, Crash and Restart', '<b>Write a key</b> appends a record to the log on disk, then updates the memtable in RAM, then answers "saved". Once the memtable holds 5 keys it is flushed to a sorted file and the log is cleared. <b>Crash</b> wipes RAM. <b>Crash mid-write</b> also leaves half a record at the end of the log. <b>Restart and recover</b> replays the log in order and drops a half record, because its checksum fails and it was never acknowledged.', life);
    body.appendChild(k.tools(life, seg));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['frontier', 'in the memtable'], ['compare', 'log record'], ['done', 'flushed sorted file'], ['bad', 'half-written record']]));
    reset();
    for (var i = 0; i < 3; i++) write();
    out.firstChild.innerHTML = 'Three writes are in. Each one is in two places: the log on disk and the memtable in RAM. Press <b>Crash</b>, then <b>Restart and recover</b>.';
    hot = {}; render();
  });

  /* ------------------------------------------------------------------
     4. LSM tree, live: every file drawn on the key axis
     ------------------------------------------------------------------ */
  DSA.viz('p30-lsm', function (body, k) {
    var KEYS = 32, MEMCAP = 4, FILECAP = 4, X0 = 20, CW = 12.5, L0TRIG = 3, CAP = [0, 2, 4];
    var policy = 'leveled', rnd, seq, mem, L, runs, truth, stat, pending, flash, probe, fid, ptr, running = false, acc = 0;
    var svg = k.s('svg', { viewBox: '0 0 440 260', role: 'img', 'aria-label': 'LSM tree files drawn along the key range' });
    var gauges = k.h('div', { class: 'p30-gauges' }), out = noteBox(k);

    function reset() { rnd = k.rng(30); seq = 0; mem = []; L = [[], [], [], []]; runs = []; truth = {}; stat = { user: 0, disk: 0 }; pending = null; flash = {}; probe = null; fid = 0; ptr = [0, -1, -1]; }
    function bloomPos(key, bits) { var o = []; for (var i = 0; i < 3; i++) { var x = Math.imul(key * 2 + 1, 0x9E3779B1) ^ Math.imul(i + 1, 0x85EBCA6B); x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 13; o.push((x >>> 0) % bits); } return o; }
    function mkFile(entries, tier) {
      entries.sort(function (a, b) { return a.k - b.k; });
      var bits = Math.max(16, entries.length * 10), bloom = new Array(bits).fill(0);
      entries.forEach(function (e) { bloomPos(e.k, bits).forEach(function (p) { bloom[p] = 1; }); });
      return { id: ++fid, e: entries, min: entries[0].k, max: entries[entries.length - 1].k, bloom: bloom, tier: tier || 0 };
    }
    function mayContain(f, key) { return bloomPos(key, f.bloom.length).every(function (p) { return f.bloom[p]; }); }
    function files() { return policy === 'leveled' ? [].concat(L[0], L[1], L[2], L[3]) : runs; }
    function write() {
      var live = Object.keys(truth), del = rnd() < 0.14 && live.length > 6, key;
      if (del) { key = +live[Math.floor(rnd() * live.length)]; delete truth[key]; }
      else { key = Math.floor(rnd() * KEYS); truth[key] = 1; }
      seq++; stat.user++;
      mem = mem.filter(function (e) { return e.k !== key; });
      mem.push({ k: key, s: seq, del: del });
      return { key: key, del: del };
    }
    function flush() {
      var f = mkFile(mem.slice(), 0); mem = [];
      stat.disk += f.e.length;
      if (policy === 'leveled') L[0].unshift(f); else runs.unshift(f);
      return f;
    }
    function mergeEntries(list, drop) {
      var all = [];
      list.forEach(function (f) { all = all.concat(f.e); });
      all.sort(function (a, b) { return a.k - b.k || b.s - a.s; });
      var o = [], last = -1;
      all.forEach(function (e) { if (e.k === last) return; last = e.k; if (e.del && drop) return; o.push(e); });
      return o;
    }
    function plan() {
      var i, ov;
      if (policy === 'leveled') {
        if (L[0].length >= L0TRIG) {
          var lo = Math.min.apply(null, L[0].map(function (f) { return f.min; })), hi = Math.max.apply(null, L[0].map(function (f) { return f.max; }));
          ov = L[1].filter(function (f) { return f.max >= lo && f.min <= hi; });
          return { inputs: L[0].concat(ov), from: 0, to: 1, why: 'L0 has ' + L[0].length + ' files, which is its limit. Their key ranges overlap, so all of them are merged with the ' + ov.length + ' overlapping file' + (ov.length === 1 ? '' : 's') + ' of L1.' };
        }
        for (i = 1; i <= 2; i++) if (L[i].length > CAP[i]) {
          var pick = null;
          L[i].forEach(function (f) { if (!pick && f.min > ptr[i]) pick = f; });
          pick = pick || L[i][0]; ptr[i] = pick.max;
          ov = L[i + 1].filter(function (f) { return f.max >= pick.min && f.min <= pick.max; });
          return { inputs: [pick].concat(ov), from: i, to: i + 1, why: 'L' + i + ' holds ' + L[i].length + ' files and its limit is ' + CAP[i] + '. One file (keys ' + pick.min + ' to ' + pick.max + ') is pushed down and merged with the ' + ov.length + ' file' + (ov.length === 1 ? '' : 's') + ' of L' + (i + 1) + ' whose ranges overlap it.' };
        }
        return null;
      }
      for (var t = 0; t <= 2; t++) {
        var same = runs.filter(function (r) { return r.tier === t; });
        if (same.length >= 4) return { inputs: same, tier: t, to: Math.min(2, t + 1), why: 'Tier ' + t + ' has 4 runs of similar size. They are merged into one bigger run' + (t < 2 ? ' in tier ' + (t + 1) : '') + '. Nothing in the other tiers is touched.' };
      }
      return null;
    }
    function apply(p) {
      var drop, o, made = [], before = 0;
      p.inputs.forEach(function (f) { before += f.e.length; });
      if (policy === 'leveled') {
        drop = true;
        for (var j = p.to + 1; j <= 3; j++) if (L[j].length) drop = false;
        o = mergeEntries(p.inputs, drop);
        [p.from, p.to].forEach(function (lv) { L[lv] = L[lv].filter(function (f) { return p.inputs.indexOf(f) < 0; }); });
        for (var i = 0; i < o.length; i += FILECAP) made.push(mkFile(o.slice(i, i + FILECAP)));
        L[p.to] = L[p.to].concat(made).sort(function (a, b) { return a.min - b.min; });
      } else {
        drop = !runs.some(function (r) { return r.tier > p.tier; });
        o = mergeEntries(p.inputs, drop);
        runs = runs.filter(function (r) { return p.inputs.indexOf(r) < 0; });
        if (o.length) { made.push(mkFile(o, p.to)); runs.push(made[0]); }
        runs.sort(function (a, b) { return a.tier - b.tier || b.id - a.id; });
      }
      stat.disk += o.length;
      return { made: made, before: before, after: o.length, drop: drop };
    }
    function settle() { var p; while ((p = plan())) apply(p); }
    function fast(n) { for (var i = 0; i < n; i++) { write(); if (mem.length >= MEMCAP) flush(); settle(); } pending = null; flash = {}; probe = null; }

    /* one visible step: finish a compaction, start one, or take one write */
    function step() {
      flash = {}; probe = null;
      var msg;
      if (pending) {
        var r = apply(pending);
        r.made.forEach(function (f) { flash[f.id] = 'done'; });
        msg = 'Merge done: ' + r.before + ' entries went in, <b>' + r.after + '</b> came out' + (r.before > r.after ? ' (' + (r.before - r.after) + ' stale version' + (r.before - r.after === 1 ? '' : 's') + ' or tombstone' + (r.before - r.after === 1 ? '' : 's') + ' dropped)' : '') + '. All ' + r.after + ' were written to disk again. That rewriting is write amplification.';
        pending = null;
      } else if ((pending = plan())) {
        pending.inputs.forEach(function (f) { flash[f.id] = 'compare'; });
        msg = '<b>Compaction.</b> ' + pending.why;
      } else {
        var w = write();
        msg = w.del ? 'Delete key <b>' + w.key + '</b>: a tombstone goes into the memtable. The old value is still in a file below until a compaction removes both.' : 'Write key <b>' + w.key + '</b> into the memtable. Any older version in the files below is now stale, but nobody goes back to change those files.';
        if (mem.length >= MEMCAP) { var f = flush(); flash[f.id] = 'active'; msg += ' The memtable is full, so it is <b>flushed</b>: written in one sequential pass as a new sorted file' + (policy === 'leveled' ? ' in L0.' : ' in tier 0.'); }
      }
      out.firstChild.innerHTML = msg; render();
    }
    function read(key) {
      flash = {}; pending = null;
      var trace = [], hit = null, i, e;
      for (i = 0; i < mem.length; i++) if (mem[i].k === key) hit = { where: 'the memtable', e: mem[i] };
      var cand = files().filter(function (f) { return f.min <= key && key <= f.max; }), skipped = 0, opened = 0, wasted = 0;
      for (i = 0; i < cand.length && !hit; i++) {
        var f = cand[i];
        if (!mayContain(f, key)) { flash[f.id] = 'dim'; skipped++; continue; }
        opened++;
        e = null; f.e.forEach(function (x) { if (x.k === key) e = x; });
        if (e) { flash[f.id] = 'path'; hit = { where: 'a file', e: e }; } else { flash[f.id] = 'bad'; wasted++; }
      }
      probe = key;
      var msg = '<b>Read key ' + key + '.</b> ';
      if (hit && hit.where === 'the memtable') msg += 'It is in the memtable, the newest data, so no file is opened.';
      else {
        msg += 'Not in the memtable. ' + cand.length + ' file' + (cand.length === 1 ? ' has' : 's have') + ' a key range that covers ' + key + '. Checked newest first: Bloom filters ruled out <b>' + skipped + '</b> without a disk read, and <b>' + opened + '</b> ' + (opened === 1 ? 'was' : 'were') + ' opened' + (wasted ? ' (' + wasted + ' for nothing: a Bloom false positive)' : '') + '.';
      }
      msg += hit ? (hit.e.del ? ' The newest entry is a <b>tombstone</b>, so the answer is "not found". The search stops there and never sees the older value below.' : ' Found. Older versions further down are never looked at.') : ' No file has it: "not found".';
      out.firstChild.innerHTML = msg; render();
    }

    function render() {
      svg.textContent = '';
      var newest = {};
      mem.concat.apply(mem, files().map(function (f) { return f.e; })).forEach(function (e) { if (!(e.k in newest) || e.s > newest[e.k]) newest[e.k] = e.s; });
      var y = 2;
      function label(t) { svg.appendChild(k.s('text', { class: 'p30-cap', x: X0, y: y + 11, text: t })); y += 16; }
      function ents(list, yy) {
        list.forEach(function (e) {
          var cls = e.del ? 'tomb' + (e.s === newest[e.k] ? '' : ' old') : (e.s === newest[e.k] ? 'live' : '');
          svg.appendChild(k.s('rect', { class: 'p30-ent ' + cls, x: X0 + e.k * CW + 1.5, y: yy + 3, width: CW - 3, height: 9, rx: 2 }));
        });
      }
      function lane(list, isMem) {
        svg.appendChild(k.s('rect', { class: 'p30-slot', x: X0 - 2, y: y, width: KEYS * CW + 4, height: 15, rx: 4 }));
        if (isMem) ents(list, y);
        else list.forEach(function (f) {
          svg.appendChild(k.s('rect', { class: 'p30-file' + (flash[f.id] ? ' s-' + flash[f.id] : ''), x: X0 + f.min * CW - 0.5, y: y, width: (f.max - f.min + 1) * CW + 1, height: 15, rx: 4 }));
          ents(f.e, y);
        });
        y += 18;
      }
      label('memtable · in RAM · ' + mem.length + ' of ' + MEMCAP + ' entries');
      lane(mem, true); y += 4;
      var i;
      if (policy === 'leveled') {
        label('L0 · fresh flushes · key ranges overlap');
        for (i = 0; i < L0TRIG; i++) lane(L[0][i] ? [L[0][i]] : []);
        y += 4;
        ['L1 · at most 2 files · no overlap', 'L2 · at most 4 files · no overlap', 'L3 · everything else · no overlap'].forEach(function (t, n) { label(t); lane(L[n + 1]); y += 4; });
      } else {
        ['tier 0 · fresh flushes', 'tier 1 · each run is 4 flushes merged', 'tier 2 · the biggest runs'].forEach(function (t, n) {
          label(t);
          var rs = runs.filter(function (r) { return r.tier === n; });
          for (i = 0; i < 4; i++) lane(rs[i] ? [rs[i]] : []);
          y += 4;
        });
      }
      [0, 8, 16, 24, 31].forEach(function (key) { svg.appendChild(k.s('text', { class: 'g-wt', style: { fontSize: '12px' }, x: X0 + key * CW + CW / 2, y: y + 8, text: key })); });
      svg.appendChild(k.s('text', { class: 'p30-cap', x: X0 + 12 * CW, y: y + 12, 'text-anchor': 'middle', text: 'key →' }));
      if (probe != null) svg.appendChild(k.s('line', { class: 'p30-probe', x1: X0 + probe * CW + CW / 2, x2: X0 + probe * CW + CW / 2, y1: 16, y2: y - 2 }));
      svg.setAttribute('viewBox', '0 0 440 ' + (y + 20));

      var fl = files(), stored = 0, tombs = 0;
      fl.forEach(function (f) { stored += f.e.length; f.e.forEach(function (e) { if (e.del) tombs++; }); });
      var live = Object.keys(truth).length;
      var wa = stat.user ? stat.disk / stat.user : 0, sa = live ? stored / live : 0;
      var worst = policy === 'leveled' ? L[0].length + (L[1].length ? 1 : 0) + (L[2].length ? 1 : 0) + (L[3].length ? 1 : 0) : runs.length;
      gauges.textContent = '';
      function gauge(name, val, pct, color, sub) {
        gauges.appendChild(k.h('div', { class: 'p30-gauge' }, k.h('span', { text: name }), k.h('b', { text: val }),
          k.h('div', { class: 'viz-meter', style: { '--pct': Math.min(100, pct) + '%', '--mc': color } }, k.h('i')), k.h('small', { text: sub })));
      }
      gauge('Write amplification', wa.toFixed(1) + '×', wa / 8 * 100, 'var(--v-compare)', stat.user + ' entries written by you, ' + stat.disk + ' written to disk by flushes and merges');
      /* read amplification = files whose key range covers a key, averaged over the 32 keys (what a read checks before Bloom filters) */
      var cover = 0;
      for (var key = 0; key < KEYS; key++) fl.forEach(function (f) { if (f.min <= key && key <= f.max) cover++; });
      var ra = cover / KEYS;
      gauge('Read amplification', ra.toFixed(1) + ' files', ra / 8 * 100, 'var(--v-path)', policy === 'leveled'
        ? 'files whose key range covers a key, averaged over the 32 keys; at most ' + worst + ': each L0 file plus one per deeper level'
        : 'files whose key range covers a key, averaged over the 32 keys; the ' + runs.length + ' runs overlap, so most keys are inside most of them');
      gauge('Space amplification', sa.toFixed(1) + '×', sa / 4 * 100, 'var(--v-bad)', stored + ' entries on disk for ' + live + ' live keys' + (tombs ? ', ' + tombs + ' of them tombstones' : ''));
    }

    var runBtn = k.button('Run', function () { running = !running; runBtn.textContent = running ? 'Pause' : 'Run'; }, 'primary',
      'Takes one step every 0.65 s (press again to pause): a write of a random key (some are deletes), or one stage of a merge. When the memtable holds 4 entries it is flushed to a new file, and a level or tier that gets too full is merged into the next.');
    var inKey = k.input({ label: 'key (0-31)', value: '13', grow: false });
    inKey.input.style.width = '76px';
    var seg = k.seg([['leveled', 'Leveled'], ['tiered', 'Size-tiered']], policy, function (v) {
      policy = v; reset(); fast(60);
      out.firstChild.innerHTML = (v === 'leveled'
        ? '<b>Leveled compaction.</b> Below L0 each level is one sorted run cut into files that do not overlap. Reads check few places and little space is wasted, but entries are rewritten every time they move down a level.'
        : '<b>Size-tiered compaction.</b> Runs are merged only when 4 of similar size pile up. Each entry is rewritten rarely, but runs overlap, so reads check more of them and stale versions (grey) sit around longer.') + ' The same 60 writes were replayed.';
      render();
    }, { name: 'Leveled / Size-tiered', help: 'The compaction style; the same 60 writes are replayed. <b>Leveled</b> keeps each level below L0 free of overlap, so a read checks at most one file per deeper level and little space is wasted, but entries are rewritten more often (higher write amplification). <b>Size-tiered</b> merges only when 4 similar runs pile up, so write amplification is lower, but up to 3 runs wait in each tier and they overlap: a read checks more files (higher read amplification) and stale versions stay longer (higher space amplification).' });
    var readRow = k.h('span', { style: { display: 'contents' } }, inKey,
      k.button('Read this key', function () { var a = k.ints(inKey.input.value, { min: 0, max: KEYS - 1, maxLen: 1 }); inKey.bad(!a); if (a) read(a[0]); }));
    k.explain('Read this key', 'Looks up a key from 0 to 31, newest data first: the memtable, then each file whose key range covers it. A file\'s Bloom filter can rule it out without a disk read (dimmed); the first hit wins, even if it is a tombstone, so older versions below are never read.', readRow);
    body.appendChild(k.tools(runBtn,
      k.button('Write 100 at once', function () { fast(100); out.firstChild.innerHTML = 'Wrote 100 more entries and ran every compaction they triggered. Compare the three numbers, then switch the compaction style: the same writes are replayed.'; render(); }, null,
        'Writes 100 entries at once and runs every flush and merge they trigger. Use it to see the three amplification numbers settle, then switch the compaction style to compare.'),
      seg));
    body.appendChild(k.tools(readRow,
      k.button('Reset', function () { reset(); out.firstChild.innerHTML = 'Empty store. Press <b>Run</b> and watch the memtable fill and flush.'; render(); })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['frontier', 'newest version of a key'], ['', 'stale version: wasted space'], ['bad', 'tombstone (delete marker)'], ['compare', 'files being merged'], ['done', 'merge output'], ['path', 'read: found here']]));
    body.appendChild(gauges);
    body.appendChild(out);
    reset(); fast(60);
    out.firstChild.innerHTML = 'Each row of the picture is one sorted file, drawn over the keys it covers. 60 writes have already happened. Press <b>Run</b> to keep writing, or read a key to see which files are checked.';
    render();
    k.loop(function (dt) { if (!running) { acc = 0; return; } acc += dt; if (acc >= 650) { acc = 0; step(); } });
  });

  /* ------------------------------------------------------------------
     5. Skip list: express lanes built by coin flips
     ------------------------------------------------------------------ */
  DSA.viz('p30-skip', function (body, k) {
    var MAXH = 4, MAXN = 10, START = [3, 7, 12, 18, 21, 26, 33, 40];
    var nodes, rnd, seed = 5;
    function flipHeight() { var h = 1; while (h < MAXH && rnd() < 0.5) h++; return h; }
    function fresh() {
      /* pick a seed whose towers make a readable picture: one tall tower, a few middle ones */
      for (;; seed++) {
        rnd = k.rng(seed);
        nodes = START.map(function (key) { return { key: key, h: flipHeight() }; });
        var tall = nodes.filter(function (n) { return n.h >= 3; }).length, mid = nodes.filter(function (n) { return n.h >= 2; }).length;
        if (tall >= 1 && tall <= 2 && mid >= 3 && mid <= 5 && (nodes[3].h >= 3 || nodes[4].h >= 3) && nodes[0].h === 1) break;
      }
    }
    function nextIn(list, i, lane) { for (var j = i + 1; j < list.length; j++) if (list[j].h > lane) return j; return -1; }
    function top(list) { return Math.max.apply(null, list.map(function (n) { return n.h; }).concat([1])) - 1; }
    function name(list, i) { return i < 0 ? 'the head' : String(list[i].key); }

    /* The real search loop. Pushes one frame per comparison. Returns where each lane was left. */
    function walk(list, key, f) {
      var x = -1, trail = [], update = [], steps = 0;
      for (var lane = top(list); lane >= 0; lane--) {
        for (;;) {
          var j = nextIn(list, x, lane);
          trail.push([x, lane]); steps++;
          if (j >= 0 && list[j].key < key) {
            f.push({ list: list, cur: [x, lane], look: [j, lane], trail: trail.slice(), steps: steps, note: 'Lane ' + lane + ', standing on ' + name(list, x) + '. The next key in this lane is <b>' + list[j].key + '</b>. It is smaller than ' + key + ', so move right. Every key skipped by this jump is too small.' });
            x = j;
          } else {
            f.push({ list: list, cur: [x, lane], look: j >= 0 ? [j, lane] : null, trail: trail.slice(), steps: steps, note: 'Lane ' + lane + ', standing on ' + name(list, x) + '. ' + (j >= 0 ? 'The next key is <b>' + list[j].key + '</b>, which is not smaller than ' + key : 'This lane ends here') + (lane > 0 ? ', so drop down one lane.' : ', and this is the bottom lane. The search stops.') });
            update[lane] = x; break;
          }
        }
      }
      return { x: x, trail: trail, update: update, steps: steps };
    }
    function fSearch(key) {
      var f = [], list = nodes.slice(), w = walk(list, key, f), j = nextIn(list, w.x, 0), hit = j >= 0 && list[j].key === key;
      var plain = 0; while (plain < list.length && list[plain].key < key) plain++;
      f.push({ list: list, trail: w.trail, found: hit ? j : null, miss: !hit, steps: w.steps, plain: plain + 1, note: (hit ? 'The node after the stopping point is <b>' + key + '</b>: found.' : 'The node after the stopping point is ' + (j >= 0 ? list[j].key : 'the end of the list') + ', not ' + key + '. So <b>' + key + '</b> is not in the list.') +
        ' The search took ' + w.steps + ' steps. Walking the bottom lane alone would take ' + (plain + 1) + '. With 8 keys the gap is small. With a million keys it is about 40 steps against half a million.' });
      return f;
    }
    function fInsert(key) {
      var f = [], list = nodes.slice(), w = walk(list, key, f), j = nextIn(list, w.x, 0);
      if (j >= 0 && list[j].key === key) { f.push({ list: list, trail: w.trail, found: j, steps: w.steps, note: '<b>' + key + '</b> is already in the list, so only its value would be replaced.' }); return f; }
      var at = 0; while (at < list.length && list[at].key < key) at++;
      var h = 1, flips = [];
      function withNode() { var l = list.slice(); l.splice(at, 0, { key: key, h: h, fresh: true }); return l; }
      f.push({ list: withNode(), fresh: at, steps: w.steps, note: 'The search stopped just before where <b>' + key + '</b> belongs. Every new node starts with height 1: it is always in the bottom lane.' });
      while (h < MAXH) {
        var heads = rnd() < 0.5; flips.push(heads ? 'heads' : 'tails');
        if (!heads) { f.push({ list: withNode(), fresh: at, steps: w.steps, note: 'Coin flip ' + flips.length + ': <b>tails</b>. Stop growing. Final height: ' + h + '. Half of all nodes stop at height 1, a quarter at 2, an eighth at 3.' }); break; }
        h++;
        f.push({ list: withNode(), fresh: at, steps: w.steps, note: 'Coin flip ' + flips.length + ': <b>heads</b>. The tower grows to height ' + h + (h === MAXH ? ', the cap for this picture.' : '. Flip again.') });
      }
      nodes.splice(at, 0, { key: key, h: h });
      f.push({ list: nodes.slice(), fresh: at, linked: true, steps: w.steps, note: 'Link <b>' + key + '</b> into lane' + (h > 1 ? 's 0 to ' + (h - 1) : ' 0') + '. In each of those lanes, the node where the search dropped down now points to ' + key + ', and ' + key + ' points to what came next. ' + (2 * h) + ' pointers changed. No other node moved, and nothing was rebalanced.' });
      return f;
    }

    var svg = k.s('svg', { viewBox: '0 0 440 150', role: 'img', 'aria-label': 'Skip list' });
    svg.appendChild(k.s('defs', k.s('marker', { id: 'p30sk', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, markerUnits: 'userSpaceOnUse', orient: 'auto' }, k.s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'g-arrow' }))));
    var g = k.s('g'); svg.appendChild(g);
    var vars = k.vars();
    function draw(fr) {
      g.textContent = '';
      var list = fr.list, cols = list.length + 1, pitch = Math.min(44, 432 / cols), cw = pitch - 10, x0 = (440 - cols * pitch) / 2 + 5;
      function cx(i) { return x0 + (i + 1) * pitch; }
      function cy(lane) { return 8 + (MAXH - 1 - lane) * 31; }
      var topLane = top(list), on = {};
      (fr.trail || []).forEach(function (t) { on[t[0] + ',' + t[1]] = 'path'; });
      if (fr.cur) on[fr.cur[0] + ',' + fr.cur[1]] = 'active';
      if (fr.look) on[fr.look[0] + ',' + fr.look[1]] = 'compare';
      for (var lane = 0; lane < MAXH; lane++) {
        var prev = -1;
        for (var i = -1; i < list.length; i++) {
          var hgt = i < 0 ? MAXH : list[i].h;
          if (hgt <= lane) continue;
          if (i >= 0) {
            if (lane <= topLane || true) g.appendChild(k.s('path', { class: 'g-edge', d: 'M' + (cx(prev) + cw) + ',' + (cy(lane) + 11) + ' L' + (cx(i) - 1) + ',' + (cy(lane) + 11), 'marker-end': 'url(#p30sk)' }));
          }
          var st = on[i + ',' + lane];
          if (i >= 0 && fr.found === i) st = 'done';
          if (i >= 0 && fr.fresh === i && list[i].fresh) st = 'active';
          if (i >= 0 && fr.fresh === i && fr.linked) st = 'done';
          if (i < 0 && lane > topLane && !st) st = 'dim';
          g.appendChild(k.s('g', { class: 'g-node' + (st ? ' s-' + st : '') },
            k.s('rect', { x: cx(i), y: cy(lane), width: cw, height: 22, rx: 5 }),
            k.s('text', { x: cx(i) + cw / 2, y: cy(lane) + 11, style: { fontSize: '13px' }, text: i < 0 ? 'L' + lane : list[i].key })));
          prev = i;
        }
      }
      g.appendChild(k.s('text', { class: 'p30-cap', x: cx(-1) + cw / 2, y: 143, 'text-anchor': 'middle', text: 'head' }));
      g.appendChild(k.s('text', { class: 'p30-cap', x: 436, y: 143, 'text-anchor': 'end', text: 'lane 0 (bottom) holds every key, in order' }));
      var v = { 'keys': list.length, 'lanes in use': topLane + 1 };
      if (fr.steps != null) v['steps so far'] = fr.steps;
      if (fr.plain != null) v['steps in a plain linked list'] = fr.plain;
      vars.set(v);
    }
    function readKey() { var a = k.ints(inKey.input.value, { min: 1, max: 99, maxLen: 1 }); inKey.bad(!a); return a ? a[0] : null; }
    function run(frames) { player.set(frames); if (frames.length > 1) player.play(); }
    var inKey = k.input({ label: 'key (1-99)', name: 'Key', value: '26', grow: false, help: 'The key for <b>Search</b> and <b>Insert</b>. The picture holds up to 10 keys.' });
    inKey.input.style.width = '76px';
    var ops = k.h('span', { style: { display: 'contents' } },
      k.button('Search', function () { var key = readKey(); if (key != null) run(fSearch(key)); }, 'primary'),
      k.button('Insert', function () {
        var key = readKey(); if (key == null) return;
        var exists = nodes.some(function (n) { return n.key === key; });
        if (!exists && nodes.length >= MAXN) { player.set([{ list: nodes.slice(), note: 'The picture holds at most ' + MAXN + ' keys. Press <b>Reset</b> to start again.' }]); return; }
        run(fInsert(key));
      }));
    k.explain('Search and Insert', '<b>Search</b> starts in the top lane, moves right while the next key is smaller, and drops a lane when it is not; compare its step count with the plain list\'s. <b>Insert</b> runs the same search, then flips a coin: each heads makes the new tower one lane taller, so half the nodes stay at height 1.', ops);
    body.appendChild(k.tools(inKey, ops,
      k.button('Flip all coins again', function () {
        var keys = nodes.map(function (n) { return n.key; });
        nodes = keys.map(function (key) { return { key: key, h: flipHeight() }; });
        player.set([{ list: nodes.slice(), note: 'Same keys, new coin flips, a different shape. The keys do not decide the shape, only the coins do. So no order of inserts, even sorted, can force a bad shape.' }]);
      }, null, 'Gives every key a new height from fresh coin flips. The shape changes but the keys do not, because only the coins decide it: no order of inserts, even sorted, can force a bad shape.'),
      k.button('Reset', function () { seed = 5; fresh(); player.set(fSearch(26)); })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['active', 'standing here'], ['compare', 'key being compared'], ['path', 'search path so far'], ['done', 'found / linked in']]));
    fresh();
    var player = k.player({ frames: fSearch(26), draw: draw, interval: 1500 });
  });
})();
