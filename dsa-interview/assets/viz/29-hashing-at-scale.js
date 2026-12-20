/* Widgets for pages/29-hashing-at-scale.html
   p29-hashmap     java.util.HashMap you can fill: hash bits -> bucket, resize as a split, treeify
   p29-avalanche   one changed letter: how many hash bits flip, for three hash functions
   p29-probe       linear probing against Robin Hood on the same keys (played trace)
   p29-cuckoo      cuckoo hashing: two tables, visible kick chains, a loop that fails
   p29-ring        consistent-hash ring: servers, virtual nodes, replicas, keys moved vs mod N
   p29-rendezvous  rendezvous hashing as a score table; take a server down                  */
(function () {
  'use strict';

  /* ---------- hash functions used by the widgets ---------- */
  /* exactly java.lang.String.hashCode(): h = 31 * h + c, in 32-bit arithmetic */
  function javaHash(str) { var h = 0; for (var i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0; return h; }
  /* MurmurHash3's 32-bit finishing mix */
  function fmix32(x) { x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return x | 0; }
  /* FNV-1a then the finishing mix: a well-spread 32-bit hash for the ring and score widgets */
  function h32(str, seed) {
    var x = (2166136261 ^ (seed || 0)) >>> 0;
    for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
    return fmix32(x) >>> 0;
  }
  function cleanKey(v, max) { return String(v).trim().replace(/[^\x21-\x7e]/g, '').slice(0, max || 10); }
  function pl(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function log2(n) { var b = 0; while ((1 << b) < n) b++; return b; }

  if (!document.getElementById('p29-style')) {
    var st = document.createElement('style');
    st.id = 'p29-style';
    st.textContent = [
      '.p29-pipe{display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 14px;align-items:center;font-size:.84rem;margin:0 0 12px}',
      '.p29-pipe .l{color:var(--text-soft);font-weight:650}',
      '.p29-pipe .l code{font-size:.8rem}',
      '.p29-bits{font:600 12.5px var(--mono);white-space:nowrap;color:var(--text-soft)}',
      '.p29-bits span{margin-right:5px}',
      '.p29-bits b{color:var(--accent-ink);font-weight:800;text-decoration:underline;text-underline-offset:3px}',
      '.p29-bits i{font-style:normal;background:var(--v-compare);color:var(--v-compare-ink);border-radius:3px}',
      '.p29-bits u{text-decoration:none;background:var(--v-bad);color:var(--v-bad-ink);border-radius:2px}',
      '.p29-bits em{font-style:normal;color:var(--text);margin-left:6px;font-family:var(--sans);font-weight:650}',
      '.p29-chain{display:flex;flex-wrap:wrap;gap:6px 4px;align-items:center;min-height:50px}',
      '.p29-ent{border:1.5px solid var(--v-idle-line);background:var(--v-idle);color:var(--v-idle-ink);border-radius:9px;padding:4px 8px;font:700 13px var(--mono);text-align:center}',
      '.p29-ent small{display:block;font:600 11px var(--mono);color:var(--text-soft);margin-top:1px}',
      '.p29-ent.new{border-color:var(--v-active);box-shadow:0 0 0 3px color-mix(in srgb,var(--v-active) 22%,transparent)}',
      '.p29-ent.hi{border-color:var(--v-compare)}',
      '.p29-arrow{color:var(--text-soft);font-weight:700}',
      '.p29-empty{color:var(--text-soft);font-size:.86rem}',
      '.p29-ava{display:grid;gap:12px;margin:0 0 4px}',
      '.p29-ava .fn{border:1px solid var(--border);border-radius:12px;padding:10px 12px;background:var(--v-stage)}',
      '.p29-ava .t{font-weight:700;font-size:.88rem;margin-bottom:6px}',
      '.p29-ava .t span{font-weight:500;color:var(--text-soft)}',
      '.p29-ava .r{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}',
      '.p29-ava .r > span:first-child{font:600 12px var(--mono);color:var(--text-soft);min-width:5.2em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:7em}',
      '.p29-ava .m{display:flex;gap:10px;align-items:center;margin-top:8px;font-size:.82rem;color:var(--text-soft)}',
      '.p29-ava .m .viz-meter{flex:1 1 80px;max-width:220px;position:relative;overflow:visible}',
      '.p29-ava .m .viz-meter:after{content:"";position:absolute;left:50%;top:-3px;bottom:-3px;width:2px;background:var(--text)}',
      '.p29-ava .m b{color:var(--text)}',
      '.p29-panel{display:flex;flex-direction:column;gap:6px;justify-content:center}',
      '.p29-load{display:grid;grid-template-columns:auto minmax(0,1fr) 3.4em auto;gap:7px 8px;align-items:center;font-size:.84rem}',
      '.p29-chip{width:24px;height:24px;border-radius:7px;display:inline-flex;align-items:center;justify-content:center;font:700 12.5px var(--mono);background:var(--c);color:var(--ci)}',
      '.p29-bar{position:relative}',
      '.p29-bar .viz-meter{height:12px}',
      '.p29-bar .ideal{position:absolute;top:-3px;bottom:-3px;width:2px;background:var(--text);left:var(--at)}',
      '.p29-num{font:650 12.5px var(--mono);text-align:right}',
      '.p29-x{border:1px solid var(--border-strong);background:var(--bg-card);color:var(--text-soft);border-radius:7px;width:26px;height:24px;cursor:pointer;font:700 13px var(--sans);line-height:1}',
      '.p29-x:hover{border-color:var(--v-bad);color:var(--v-bad)}',
      '.p29-x:disabled{opacity:.3;cursor:default}',
      '.p29-moved{display:grid;grid-template-columns:auto minmax(0,1fr) 3.4em;gap:6px 8px;align-items:center;font-size:.84rem}',
      '.p29-moved .viz-meter{height:12px}',
      '.p29-sub{font-size:.8rem;color:var(--text-soft);margin:2px 0}',
      '.p29-sub b{color:var(--text)}',
      '@media (max-width:520px){.p29-pipe{grid-template-columns:minmax(0,1fr);gap:1px}.p29-pipe .l{margin-top:6px}.p29-bits{font-size:12px}.p29-bits span{margin-right:4px}.p29-ava .r{gap:0 10px}.p29-ava .r > span:first-child{flex-basis:100%;max-width:none;margin-top:5px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* 32 bits as text in four groups of eight.
     o.low: underline this many low bits. o.mark: bit number to box. o.diff: mask of bits to flag. o.from: show only the low `from` bits */
  function bitsHtml(h, o) {
    o = o || {};
    var out = '', n = o.from || 32;
    for (var b = n - 1; b >= 0; b--) {
      var ch = (h >>> b) & 1, t = String(ch);
      if (o.diff != null && ((o.diff >>> b) & 1)) t = '<u>' + ch + '</u>';
      else if (o.mark === b) t = '<i>' + ch + '</i>';
      else if (o.low && b < o.low) t = '<b>' + ch + '</b>';
      if (b % 8 === 7 || b === n - 1) out += '<span>';
      out += t;
      if (b % 8 === 0) out += '</span>';
    }
    return out;
  }

  /* ------------------------------------------------------------------
     1. java.util.HashMap: type keys, watch the bits pick a bucket, resize, treeify
     ------------------------------------------------------------------ */
  DSA.viz('p29-hashmap', function (body, k) {
    var MAXCAP = 128;
    var cap, table, tree, size, last, sel, movedHi, note = '';
    var POOL = ['kafka', 'redis', 'spark', 'flink', 'nginx', 'mysql', 'mongo', 'solr', 'envoy', 'etcd', 'consul', 'vault', 'presto', 'druid', 'hbase', 'hive', 'pulsar', 'trino', 'celery', 'istio'];
    var rnd = k.rng(29);
    /* "Aa", "BB" and "C#" all have String.hashCode() 2112, so any same-length mix of them collides */
    var FAMILY = [];
    ['Aa', 'BB', 'C#'].forEach(function (a) { ['Aa', 'BB', 'C#'].forEach(function (b) { ['Aa', 'BB', 'C#'].forEach(function (c) { FAMILY.push(a + b + c); }); }); });
    FAMILY = FAMILY.slice(0, 12);

    function reset() { cap = 16; table = []; for (var i = 0; i < cap; i++) table.push([]); tree = {}; size = 0; last = null; sel = 0; movedHi = {}; }
    function spread(key) { var h0 = javaHash(key); return { h0: h0, h: (h0 ^ (h0 >>> 16)) | 0 }; }
    function resize() {
      var old = table, oc = cap, nt = [], ntree = {}, moved = 0, stayed = 0;
      cap = oc * 2; movedHi = {};
      for (var i = 0; i < cap; i++) nt.push([]);
      for (var j = 0; j < oc; j++) {
        old[j].forEach(function (e) {                      // one more bit of the hash decides: stay at j, or go to j + oc
          if (e.h & oc) { nt[j + oc].push(e); movedHi[e.key] = 1; moved++; } else { nt[j].push(e); stayed++; }
        });
        if (tree[j]) { if (nt[j].length > 6) ntree[j] = 1; if (nt[j + oc].length > 6) ntree[j + oc] = 1; }
      }
      table = nt; tree = ntree;
      return { moved: moved, stayed: stayed, from: oc };
    }
    function longest() { return table.reduce(function (m, b) { return Math.max(m, b.length); }, 0); }

    function put(key, quiet) {
      var s = spread(key), idx = s.h & (cap - 1), b = table[idx];
      var kq = '<b>' + k.esc(key) + '</b>';
      if (b.some(function (e) { return e.key === key; })) {
        last = { key: key, h0: s.h0, h: s.h, fresh: false }; sel = idx; movedHi = {};
        note = kq + ' is already in bucket ' + idx + '. HashMap walks that bucket, finds the key with <code>equals()</code> and overwrites its value. Nothing moves.';
        return true;
      }
      if (cap === MAXCAP && size + 1 > 0.75 * cap) {
        note = 'This widget stops at ' + MAXCAP + ' buckets. A real HashMap keeps doubling, up to 2³⁰ buckets. Press Reset to go again.';
        return false;
      }
      movedHi = {};
      b.push({ key: key, h: s.h, h0: s.h0 });
      size++;
      var msg, n = b.length;
      if (tree[idx]) msg = kq + ' goes to bucket ' + idx + ', which is already a tree. It is inserted in sorted position, about ' + (Math.floor(Math.log2(n)) + 1) + ' comparisons deep.';
      else if (n > 8 && cap < 64) {
        var r1 = resize();
        msg = kq + ' is entry number ' + n + ' in bucket ' + idx + '. A chain longer than 8 normally becomes a tree, but Java does that only when the table has 64 buckets or more. With ' + r1.from + ' buckets it <b>doubles the table to ' + cap + '</b> instead, hoping the chain splits. ' +
          (table[s.h & (cap - 1)].length === n ? 'It did not split: these keys have identical hash codes, so every bit agrees and they stay together.' : 'The chain split in two.');
      } else if (n > 8) {
        tree[idx] = 1;
        msg = kq + ' is entry number ' + n + ' in bucket ' + idx + ', and the table has ' + cap + ' buckets. Java now <b>turns this chain into a red-black tree</b>. Finding a key in it takes at most ' + (Math.floor(Math.log2(n)) + 1) + ' comparisons instead of up to ' + n + '.';
      } else msg = kq + ' goes to bucket ' + idx + '. ' + (n === 1 ? 'The bucket was empty, so a lookup finds it in one step.' : 'It joins the end of a chain of ' + n + '. A lookup for it compares up to ' + n + ' keys.');
      if (size > 0.75 * cap && cap < MAXCAP) {
        var was = cap, r2 = resize();
        msg += ' That made ' + size + ' entries, more than 0.75 × ' + was + ' = ' + (0.75 * was) + ', so <b>the table doubled to ' + cap + ' buckets</b>. Each old bucket j was dealt out between j and j + ' + was + ' by one more bit of the hash: ' + pl(r2.moved, 'entry', 'entries') + ' moved (amber), ' + r2.stayed + ' stayed.';
      }
      last = { key: key, h0: s.h0, h: s.h, fresh: true }; sel = s.h & (cap - 1);
      if (!quiet) note = msg;
      return true;
    }

    var pipe = k.h('div', { class: 'p29-pipe' });
    var svg = k.s('svg', { viewBox: '0 0 440 168', role: 'img', 'aria-label': 'hash table buckets and how many entries each holds' });
    var detailTitle = k.label('');
    var detail = k.h('div');
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function renderPipe() {
      pipe.textContent = '';
      if (!last) { pipe.appendChild(k.h('div', { class: 'p29-empty', text: 'The table is empty. Put a key in.' })); return; }
      var nb = log2(cap), idx = last.h & (cap - 1);
      function row(label, html) { pipe.appendChild(k.h('div', { class: 'l', html: label })); pipe.appendChild(k.h('div', { class: 'p29-bits', html: html })); }
      row('<code>"' + k.esc(last.key) + '".hashCode()</code>', bitsHtml(last.h0));
      row('<code>h ^ (h &gt;&gt;&gt; 16)</code> folds the top half in', bitsHtml(last.h, { low: nb }));
      row('<code>&amp; (' + cap + ' − 1)</code> keeps the last ' + nb + ' bits', bitsHtml(idx, { low: nb, from: 8 }) + '<em>= bucket ' + idx + '</em>');
    }
    function renderStrip() {
      svg.textContent = '';
      var x0 = 4, cw = 432 / cap, rowH = 9, maxRows = 13, rowsShown = Math.max(4, Math.min(maxRows, longest())), base = 14 + rowsShown * rowH + 4;
      svg.setAttribute('viewBox', '0 0 440 ' + (base + 36));
      for (var j = 0; j < cap; j++) {
        var b = table[j], x = x0 + j * cw, isSel = j === sel;
        svg.appendChild(k.s('rect', { x: x + (cw > 6 ? 1 : 0.3), y: base, width: cw - (cw > 6 ? 2 : 0.6), height: 13, rx: Math.min(3, cw / 3),
          fill: isSel ? 'var(--v-active)' : 'var(--v-idle)', stroke: isSel ? 'var(--v-active)' : 'var(--v-idle-line)', 'stroke-width': cw > 6 ? 1 : 0.4 }));
        for (var n = 0; n < Math.min(b.length, maxRows); n++) {
          var e = b[n];
          var c = (last && last.fresh && e.key === last.key) ? '--v-active' : movedHi[e.key] ? '--v-compare' : tree[j] ? '--v-path' : '--v-frontier';
          svg.appendChild(k.s('rect', { x: x + (cw > 6 ? 2 : 0.5), y: base - 3 - (n + 1) * rowH + 1.5, width: cw - (cw > 6 ? 4 : 1), height: rowH - 1.5, rx: Math.min(2.5, cw / 4), fill: 'var(' + c + ')' }));
        }
        if (b.length > maxRows) svg.appendChild(k.s('text', { x: x + cw / 2, y: 7, class: 'g-wt', style: { fontSize: '12px' }, text: '+' + (b.length - maxRows) }));
        var every = cap <= 16 ? 1 : cap <= 32 ? 4 : cap <= 64 ? 8 : 16;
        if (j % every === 0 || j === cap - 1) svg.appendChild(k.s('text', { x: x + cw / 2, y: base + 26, class: 'g-wt', style: { fontSize: '12px' }, text: j }));
        (function (jj) {
          svg.appendChild(k.s('rect', { x: x, y: 0, width: cw, height: base + 36, fill: 'transparent', style: { cursor: 'pointer' }, onclick: function () { sel = jj; render(); } }));
        })(j);
      }
    }
    function renderDetail() {
      var b = table[sel], nb = log2(cap);
      detail.textContent = '';
      detailTitle.textContent = 'Bucket ' + sel + ': ' + (b.length ? pl(b.length, 'entry', 'entries') + (tree[sel] ? ', stored as a balanced tree' : b.length > 1 ? ', a linked list walked from the left' : '') : 'empty') + (b.length ? '. Under each key: the low 8 bits of its hash.' : '. Tap any column above to look inside it.');
      if (!b.length) { detail.appendChild(k.h('div', { class: 'p29-chain' }, k.h('span', { class: 'p29-empty', text: 'null (no node here yet)' }))); return; }
      if (!tree[sel]) {
        var chain = k.h('div', { class: 'p29-chain' });
        b.forEach(function (e, i) {
          if (i) chain.appendChild(k.h('span', { class: 'p29-arrow', text: '→' }));
          chain.appendChild(k.h('div', { class: 'p29-ent' + (last && last.fresh && e.key === last.key ? ' new' : movedHi[e.key] ? ' hi' : '') }, e.key,
            k.h('small', { class: 'p29-bits', html: bitsHtml(e.h & 255, { low: nb, mark: nb < 8 ? nb : -1, from: 8 }) })));
        });
        detail.appendChild(chain);
        return;
      }
      /* Java orders a tree bucket by hash, then by compareTo for Comparable keys. Drawn here as a balanced tree, root on the left. */
      var sorted = b.slice().sort(function (p, q) { return p.h !== q.h ? (p.h < q.h ? -1 : 1) : (p.key < q.key ? -1 : p.key > q.key ? 1 : 0); });
      var rows = [], edges = [];
      (function lay(lo, hi, depth, parent) {
        if (lo > hi) return;
        var mid = (lo + hi) >> 1, me = { e: sorted[mid], depth: depth, row: mid };
        rows.push(me); if (parent) edges.push([parent, me]);
        lay(lo, mid - 1, depth + 1, me); lay(mid + 1, hi, depth + 1, me);
      })(0, sorted.length - 1, 0, null);
      var H = sorted.length * 22 + 8, tsvg = k.s('svg', { viewBox: '0 0 440 ' + H, role: 'img', 'aria-label': 'bucket stored as a balanced tree' });
      function nx(d) { return 44 + d * 92; } function ny(r) { return 15 + r * 22; }
      edges.forEach(function (ed) {
        tsvg.appendChild(k.s('path', { class: 'g-edge', d: 'M' + (nx(ed[0].depth) + 36) + ',' + ny(ed[0].row) + ' H' + (nx(ed[1].depth) - 52) + ' V' + ny(ed[1].row) + ' H' + (nx(ed[1].depth) - 38) }));
      });
      rows.forEach(function (n) {
        var isNew = last && last.fresh && n.e.key === last.key;
        tsvg.appendChild(k.s('g', { class: 'g-node ' + (isNew ? 's-active' : 's-path') },
          k.s('rect', { x: nx(n.depth) - 36, y: ny(n.row) - 9.5, width: 72, height: 19, rx: 6 }),
          k.s('text', { x: nx(n.depth), y: ny(n.row), style: { fontSize: '12.5px' }, text: n.e.key.length > 8 ? n.e.key.slice(0, 7) + '…' : n.e.key })));
      });
      detail.appendChild(k.stage(tsvg));
    }
    function render() {
      renderPipe(); renderStrip(); renderDetail();
      vars.set({ entries: size, buckets: cap, 'grows when entries pass': 0.75 * cap, 'longest chain': longest() });
      out.firstChild.innerHTML = note;
    }

    var field = k.input({ label: 'key (any text)', name: 'Key', value: 'kotlin', width: 130,
      help: 'Any text up to 10 characters; press <b>Put</b> or Enter to store it. The strip above follows its bits: <code>hashCode()</code>, the fold that mixes the high bits down, then the low bits that pick the bucket.' });
    function putTyped() {
      var key = cleanKey(field.input.value, 10);
      field.bad(!key);
      if (!key) { note = 'Type a key first: 1 to 10 letters, digits or symbols.'; render(); return; }
      put(key); render();
    }
    field.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') putTyped(); });
    body.appendChild(k.tools(field,
      k.button('Put', putTyped, 'primary', 'Stores the typed key. A new key joins the end of its bucket\'s chain; a key already present just gets its value overwritten.'),
      k.button('Put 4 random keys', function () {
        var added = [], msgs = [];
        for (var t = 0; t < 80 && added.length < 4; t++) {
          var w = POOL[Math.floor(rnd() * POOL.length)] + (rnd() < 0.35 ? '' : Math.floor(rnd() * 90 + 10));
          if (table.some(function (b) { return b.some(function (e) { return e.key === w; }); })) continue;
          var capBefore = cap;
          if (!put(w, true)) break;
          added.push(w);
          if (cap !== capBefore) msgs.push('Adding <b>' + w + '</b> made ' + size + ' entries, more than 0.75 × ' + capBefore + ', so the table doubled to ' + cap + ' buckets. Entries that moved up by ' + capBefore + ' are amber.');
        }
        if (added.length) note = 'Added ' + added.map(function (w) { return '<b>' + w + '</b>'; }).join(', ') + '. ' + (msgs.length ? msgs[msgs.length - 1] : 'Their hash bits scattered them over the table. No resize was needed yet.');
        render();
      }, null, 'Stores 4 more keys. Watch "entries" pass 0.75 × buckets: the table then doubles, and each entry either stays or moves up by the old size (marked), because one more hash bit now picks the bucket.'),
      k.button('Put a colliding key', function () {
        var next = FAMILY.filter(function (w) { return !table.some(function (b) { return b.some(function (e) { return e.key === w; }); }); })[0];
        if (!next) { note = 'All 12 colliding keys are in. They share one hash code (' + javaHash(FAMILY[0]) + '), so they share one bucket in a table of any size. Only the tree keeps lookups fast.'; render(); return; }
        field.input.value = next; put(next); render();
      }, null, 'Stores a key like <code>AaBBC#</code> whose <code>hashCode()</code> is the same as the others\' (2112 for each 2-character piece), so all land in one bucket whatever the table size. Press it until the chain passes 8 and the bucket turns into a tree, because a long list would make lookups O(n).'),
      k.button('Reset', function () { reset(); seed(); render(); })));
    k.explain('Tap a column', 'Opens that bucket below: its chain of keys from left to right, or its tree, with the low bits of each key\'s hash that sent it there.');
    body.appendChild(pipe);
    body.appendChild(k.stage(svg));
    body.appendChild(detailTitle);
    body.appendChild(detail);
    body.appendChild(vars.el);
    body.appendChild(out);
    body.appendChild(k.legend([['active', 'the key you just put'], ['frontier', 'stored entry'], ['compare', 'moved up in the last resize'], ['path', 'bucket stored as a tree']]));
    function seed() {
      ['kafka', 'redis', 'spark', 'flink', 'nginx', 'mysql', 'mongo', 'solr'].forEach(function (w) { put(w, true); });
      put('envoy');
      note = 'Nine keys are in a table of 16 buckets. Follow the bits for <b>envoy</b>: its hash code, the fold, then the last 4 bits pick the bucket. Put more keys and watch for the table doubling at 13 entries.';
    }
    reset(); seed(); render();
  });

  /* ------------------------------------------------------------------
     2. Avalanche: change one letter, count the hash bits that flip
     ------------------------------------------------------------------ */
  DSA.viz('p29-avalanche', function (body, k) {
    var A = 'user1', B = 'user2';
    var FNS = [
      { name: 'Add up the characters', sub: 'a toy hash', f: function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h + s.charCodeAt(i)) | 0; return h; } },
      { name: 'h = 31 · h + c', sub: 'Java\'s String.hashCode()', f: javaHash },
      { name: 'The same, then a finishing mix', sub: 'the last step of MurmurHash3', f: function (s) { return fmix32(javaHash(s)); } }
    ];
    var grid = k.h('div', { class: 'p29-ava' });
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function pop(x) { var n = 0; x >>>= 0; while (x) { n += x & 1; x >>>= 1; } return n; }
    function render() {
      grid.textContent = '';
      var res = FNS.map(function (fn) {
        var ha = fn.f(A), hb = fn.f(B), diff = (ha ^ hb) | 0, n = pop(diff), ba = ha & 15, bb = hb & 15;
        grid.appendChild(k.h('div', { class: 'fn' },
          k.h('div', { class: 't', html: k.esc(fn.name) + ' <span>(' + k.esc(fn.sub) + ')</span>' }),
          k.h('div', { class: 'r' }, k.h('span', { text: '"' + A + '"' }), k.h('span', { class: 'p29-bits', html: bitsHtml(ha, { diff: diff }) })),
          k.h('div', { class: 'r' }, k.h('span', { text: '"' + B + '"' }), k.h('span', { class: 'p29-bits', html: bitsHtml(hb, { diff: diff }) })),
          k.h('div', { class: 'm' }, k.h('div', { class: 'viz-meter', style: { '--pct': (n / 32 * 100) + '%', '--mc': n >= 11 && n <= 21 ? 'var(--v-done)' : 'var(--v-bad)' } }, k.h('i')),
            k.h('span', { html: '<b>' + n + ' of 32</b> bits differ · buckets ' + ba + ' and ' + bb + ' of 16' }))));
        return { n: n, same: ba === bb };
      });
      var msg;
      if (A === B) msg = 'The two keys are equal, so every hash function gives the same number. Equal keys must always hash equally. Change one of them.';
      else if (res[0].n === 0) msg = 'These two keys contain the same characters in a different order. Adding characters ignores order, so the toy hash gives the <b>same number</b>: a guaranteed collision. Multiplying by 31 fixes that, and the finishing mix spreads the difference over all 32 bits.';
      else msg = 'This change in the key flips <b>' + pl(res[0].n, 'bit', 'bits') + '</b> of the toy hash and <b>' + pl(res[1].n, 'bit', 'bits') + '</b> of <code>hashCode()</code>, mostly at the low end. After the finishing mix <b>' + res[2].n + '</b> bits differ. A good hash flips about half (16, the black tick), so near-identical keys land in unrelated buckets.';
      out.firstChild.innerHTML = msg;
    }
    function field(label, get, set, help) {
      var f = k.input({ label: label, name: label.charAt(0).toUpperCase() + label.slice(1), help: help, value: get(), width: 120, on: function (v) { var c = cleanKey(v, 9); f.bad(!c); if (c) { set(c); f.input.value = c; render(); } } });
      return f;
    }
    var fa = field('first key', function () { return A; }, function (v) { A = v; }, 'Any text up to 9 characters. Each row shows its 32-bit hash under three hash functions, with the bits that differ from the second key in red.');
    var fb = field('second key', function () { return B; }, function (v) { B = v; }, 'Type a key close to the first one. The toy sum and <code>hashCode()</code> change only a few low bits, while the finishing mix changes about 16 of 32, because it spreads every input bit over the whole number.');
    function setB(v) { B = v; fb.input.value = v; fb.bad(false); render(); }
    var pair = k.h('span', { style: { display: 'contents' } },
      k.button('Change the last character', function () {
        var c = A.charCodeAt(A.length - 1), b = B === A || B.slice(0, -1) !== A.slice(0, -1) ? c : B.charCodeAt(B.length - 1);
        var nxt = b + 1 > 126 ? 48 : b + 1; if (nxt === c) nxt = nxt + 1 > 126 ? 48 : nxt + 1;
        setB(A.slice(0, -1) + String.fromCharCode(nxt));
      }),
      k.button('Swap two characters', function () {
        var i = -1;
        for (var j = A.length - 1; j > 0; j--) if (A[j] !== A[j - 1]) { i = j; break; }
        if (i < 0) { out.firstChild.innerHTML = 'The first key needs two different characters next to each other before a swap changes it.'; return; }
        setB(A.slice(0, i - 1) + A[i] + A[i - 1] + A.slice(i + 1));
      }));
    body.appendChild(k.tools(fa, fb, pair));
    k.explain('Change and Swap buttons', 'Both set the second key from the first. <b>Change the last character</b> makes the smallest possible change: only a few bits of the first two hashes flip. <b>Swap two characters</b> keeps the same letters, so the toy sum gives the same number (a sure collision), while <code>hashCode()</code> differs because it multiplies by 31 at each step.', pair);
    body.appendChild(grid);
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     3. Linear probing against Robin Hood, same keys, same order
     ------------------------------------------------------------------ */
  DSA.viz('p29-probe', function (body, k) {
    var M = 10, keys = [13, 23, 4, 33, 14, 43, 5, 24];
    var X0 = 20, CW = 40, ROWS = { L: 80, R: 222 }, HAND = 40;
    var svg = k.s('svg', { viewBox: '0 0 440 278', role: 'img', 'aria-label': 'two open-addressing tables' });
    var slotEls = { L: [], R: [] }, tokens = {}, layer = k.s('g'), heads = {};
    ['L', 'R'].forEach(function (t) {
      heads[t] = k.s('text', { x: X0, y: ROWS[t] - 66, style: { font: '700 13px var(--sans)', fill: 'var(--text)' } });
      svg.appendChild(heads[t]);
      for (var i = 0; i < M; i++) {
        var r = k.s('rect', { x: X0 + i * CW + 1.5, y: ROWS[t] - 17, width: CW - 3, height: 34, rx: 7, fill: 'none', stroke: 'var(--v-idle-line)', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' });
        slotEls[t].push(r); svg.appendChild(r);
        svg.appendChild(k.s('text', { x: X0 + i * CW + CW / 2, y: ROWS[t] + 44, class: 'g-wt', style: { fontSize: '12px' }, text: i }));
      }
    });
    svg.appendChild(layer);
    var vars = k.vars();
    function home(key) { return key % M; }
    function dist(key, slot) { return (slot - home(key) + M) % M; }
    function stats(t) { var mx = 0, sum = 0, n = 0; t.forEach(function (key, i) { if (key != null) { var d = dist(key, i); mx = Math.max(mx, d); sum += d; n++; } }); return { max: mx, sum: sum, n: n }; }

    function build() {
      var lin = new Array(M).fill(null), rh = new Array(M).fill(null), f = [];
      function snap(note, o) { o = o || {}; f.push({ lin: lin.slice(), rh: rh.slice(), lh: o.lh || null, rhh: o.rhh || null, lhl: o.lhl || {}, rhl: o.rhl || {}, note: note }); }
      snap('Two empty tables with ' + M + ' slots each. A key\'s <b>home slot</b> is its last digit (key mod ' + M + '). If the home is taken, both tables try the next slot to the right, wrapping round at the end. They differ only in who gets a contested slot.');
      keys.forEach(function (key) {
        /* linear probing: walk right to the first empty slot */
        var i = home(key), path = [], lhl = {};
        while (lin[i] != null) { path.push(i); lhl[i] = 'compare'; i = (i + 1) % M; }
        lin[i] = key; lhl[i] = 'active';
        var linMsg = '<b>Linear:</b> ' + key + ' starts at home slot ' + home(key) + '. ' + (path.length ? 'Slot' + (path.length > 1 ? 's ' : ' ') + path.join(', ') + (path.length > 1 ? ' are' : ' is') + ' taken, so it settles in slot ' + i + ', <b>+' + path.length + '</b> from home.' : 'It is free, so it stays there: +0.');
        /* Robin Hood: same walk, but the entry further from home takes the slot */
        var cur = key, d = 0, j = home(key), steals = [], rhl = {};
        while (rh[j] != null) {
          var there = dist(rh[j], j);
          if (there < d) { steals.push({ slot: j, inKey: cur, outKey: rh[j], dIn: d, dOut: there }); var t = rh[j]; rh[j] = cur; cur = t; d = there; }
          j = (j + 1) % M; d++;
        }
        var endSlot = j, endKey = cur;
        rh[j] = cur;
        if (!steals.length) {
          rhl = k.clone(lhl);
          snap(linMsg + ' <b>Robin Hood:</b> nobody on the way was closer to home than ' + key + ', so it does exactly the same.', { lhl: lhl, rhl: rhl });
          return;
        }
        /* replay the steals one frame at a time */
        var work = f[f.length - 1].rh.slice();
        var saved = rh; rh = work;
        snap(linMsg + ' Now watch Robin Hood place the same key.', { lhl: lhl, rhh: { key: key, at: home(key) } });
        steals.forEach(function (s, n) {
          work[s.slot] = s.inKey;
          var hl = {}; hl[s.slot] = 'active';
          snap('<b>Robin Hood:</b> ' + s.inKey + ' has reached slot ' + s.slot + ', +' + s.dIn + ' from home. The key living there, ' + s.outKey + ', is only +' + s.dOut + ' from its home. The one further from home wins: <b>' + s.inKey + ' takes the slot and ' + s.outKey + ' must move on</b>.', { rhl: hl, rhh: { key: s.outKey, at: s.slot, bad: true } });
        });
        work[endSlot] = endKey;
        var hl2 = {}; hl2[endSlot] = 'active';
        rh = saved;
        snap('<b>Robin Hood:</b> ' + endKey + ' walks on to the first free slot, ' + endSlot + ', and ends +' + dist(endKey, endSlot) + ' from home. The extra distance was shared out instead of landing on one key.', { rhl: hl2 });
      });
      var a = stats(lin), b = stats(rh);
      snap('All ' + keys.length + ' keys are in. The <b>same slots</b> are full in both tables, and the distances add up to the same total (' + a.sum + '). ' +
        (b.max < a.max ? 'But the worst key is +' + a.max + ' from home with plain linear probing and only <b>+' + b.max + '</b> with Robin Hood. Lookups for the unlucky keys got faster.' : 'For these keys no entry was ever closer to home than the newcomer, so the two tables are identical. Try keys such as 13 23 4 33 14.'));
      /* a lookup that misses: pick the absent key where Robin Hood saves the most */
      var best = null;
      for (var q = 0; q < 100; q++) {
        if (keys.indexOf(q) >= 0) continue;
        var lp = [], i2 = home(q); while (lin[i2] != null) { lp.push(i2); i2 = (i2 + 1) % M; } lp.push(i2);
        var rp = [], j2 = home(q), d2 = 0; while (rh[j2] != null && dist(rh[j2], j2) >= d2) { rp.push(j2); j2 = (j2 + 1) % M; d2++; } rp.push(j2);
        if (!best || lp.length - rp.length > best.lp.length - best.rp.length) best = { q: q, lp: lp, rp: rp, stopFull: rh[j2] != null, at: j2 };
      }
      var lhl2 = {}, rhl2 = {};
      best.lp.forEach(function (s, n) { lhl2[s] = n === best.lp.length - 1 ? 'bad' : 'compare'; });
      best.rp.forEach(function (s, n) { rhl2[s] = n === best.rp.length - 1 ? 'bad' : 'compare'; });
      snap('Now look up <b>' + best.q + '</b>, which is not stored. Linear probing has to read from slot ' + home(best.q) + ' to the first empty slot: <b>' + pl(best.lp.length, 'slot', 'slots') + '</b>. Robin Hood reads <b>' + best.rp.length + '</b>' +
        (best.rp.length < best.lp.length ? ': the key in slot ' + best.at + ' is closer to its home than ' + best.q + ' would be by then, so ' + best.q + ' would have taken that slot if it existed. A miss can stop early.' : ' as well. With these keys no entry on the way is closer to home than the search has walked, so there is nothing to cut short.'),
        { lhl: lhl2, rhl: rhl2, lh: { key: best.q, at: home(best.q), ghost: true }, rhh: { key: best.q, at: home(best.q), ghost: true } });
      return f;
    }

    function token(id) {
      var g = tokens[id];
      if (!g) {
        g = tokens[id] = k.s('g', { class: 'g-node viz-glide' }, k.s('rect', { x: -CW / 2 + 3, y: -15, width: CW - 6, height: 30, rx: 7 }), k.s('text', { y: 0, style: { fontSize: '14px' } }), k.s('text', { y: 27, class: 'g-wt', style: { fontSize: '12px' } }));
        layer.appendChild(g);
      }
      return g;
    }
    function draw(fr) {
      var seen = {};
      [['L', fr.lin, fr.lhl, fr.lh], ['R', fr.rh, fr.rhl, fr.rhh]].forEach(function (row) {
        var t = row[0], tab = row[1], hl = row[2], hand = row[3];
        tab.forEach(function (key, i) {
          var st = hl[i];
          slotEls[t][i].setAttribute('stroke', st === 'compare' ? 'var(--v-compare)' : st === 'bad' ? 'var(--v-bad)' : 'var(--v-idle-line)');
          slotEls[t][i].setAttribute('stroke-width', st ? 2.6 : 1.4);
          if (key == null) return;
          var id = t + key, g = token(id), d = dist(key, i); seen[id] = 1;
          g.style.transform = 'translate(' + (X0 + i * CW + CW / 2) + 'px,' + ROWS[t] + 'px)';
          g.setAttribute('class', 'g-node viz-glide ' + (st === 'active' ? 's-active' : st === 'compare' ? 's-compare' : d === 0 ? 's-done' : 's-frontier'));
          g.children[1].textContent = key; g.children[2].textContent = '+' + d;
        });
        if (hand) {
          var hid = t + hand.key, hg = token(hid); seen[hid] = 1;
          hg.style.transform = 'translate(' + (X0 + hand.at * CW + CW / 2) + 'px,' + (ROWS[t] - HAND) + 'px)';
          hg.setAttribute('class', 'g-node viz-glide ' + (hand.bad ? 's-bad' : hand.ghost ? '' : 's-active'));
          hg.children[1].textContent = hand.key; hg.children[2].textContent = hand.ghost ? '' : '';
        }
        var s = stats(tab);
        heads[t].textContent = (t === 'L' ? 'Linear probing: first come, first served' : 'Robin Hood: furthest from home wins');
      });
      Object.keys(tokens).forEach(function (id) { if (!seen[id]) { tokens[id].remove(); delete tokens[id]; } });
      var a = stats(fr.lin), b = stats(fr.rh);
      vars.set({ 'linear: worst distance': '+' + a.max, 'Robin Hood: worst distance': '+' + b.max, 'average distance (both)': a.n ? '+' + (a.sum / a.n).toFixed(2) : '+0' });
    }

    var player;
    var field = k.input({ label: 'keys in arrival order (4-9 different numbers, 0-99)', name: 'Keys', width: 250,
      help: 'Both tables get these keys in this order; a key\'s home slot is key mod 10. Try <code>3 4 5 6 13 23 33 43</code>: the late keys with last digit 3 pile up behind a full run. Linear probing leaves the last one +7 from home; Robin Hood gets the worst down to +4 with the same average, because a key far from home takes the slot of one closer to its own.', value: keys.join(' '), on: function (v) {
      var a = k.ints(v, { min: 0, max: 99, minLen: 4, maxLen: 9 });
      if (a) a = a.filter(function (x, i) { return a.indexOf(x) === i; });
      var ok = a && a.length >= 4; field.bad(!ok);
      if (ok) { keys = a; player.set(build()); }
    } });
    var rnd = k.rng(2029);
    body.appendChild(k.tools(field, k.button('Random', function () {
      var a = [];
      while (a.length < 8) { var x = Math.floor(rnd() * 60); if (a.indexOf(x) < 0) a.push(x); }
      keys = a; field.input.value = a.join(' '); field.bad(false); player.set(build());
    })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['done', 'in its home slot (+0)'], ['frontier', 'pushed right (+distance)'], ['compare', 'slot read on the way'], ['active', 'just placed'], ['bad', 'lost its slot, or where a search gives up']]));
    player = k.player({ frames: build(), draw: draw, interval: 1700 });
  });

  /* ------------------------------------------------------------------
     4. Cuckoo hashing: two tables, kick chains you can watch
     ------------------------------------------------------------------ */
  DSA.viz('p29-cuckoo', function (body, k) {
    var N = 8, MAXK = 8, t1, t2, lastKicks = 0;
    var X0 = 28, CW = 48, Y1 = 62, Y2 = 180, HX = 220, HY = 121;
    function h1(x) { return x % N; }
    function h2(x) { return Math.floor(x / N) % N; }
    function cx(i) { return X0 + i * CW + CW / 2; }
    var svg = k.s('svg', { viewBox: '0 0 440 240', role: 'img', 'aria-label': 'two cuckoo hash tables' });
    var slotEls = { 1: [], 2: [] }, lines = k.s('g'), layer = k.s('g'), tokens = {};
    svg.appendChild(k.s('text', { x: X0, y: 14, style: { font: '700 13px var(--sans)', fill: 'var(--text)' }, text: 'Table 1: slot = key mod 8' }));
    svg.appendChild(k.s('text', { x: X0, y: 232, style: { font: '700 13px var(--sans)', fill: 'var(--text)' }, text: 'Table 2: slot = (key ÷ 8) mod 8' }));
    [[1, Y1, -27], [2, Y2, 29]].forEach(function (row) {
      for (var i = 0; i < N; i++) {
        var r = k.s('rect', { x: X0 + i * CW + 2, y: row[1] - 18, width: CW - 4, height: 36, rx: 8, fill: 'none', stroke: 'var(--v-idle-line)', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' });
        slotEls[row[0]].push(r); svg.appendChild(r);
        svg.appendChild(k.s('text', { x: cx(i), y: row[1] + row[2], class: 'g-wt', style: { fontSize: '12px' }, text: i }));
      }
    });
    svg.appendChild(lines); svg.appendChild(layer);
    var vars = k.vars();

    function place(key) {            // instant insert used to set up a table; returns false on a loop
      var a = t1.slice(), b = t2.slice(), cur = key;
      for (var n = 0; n < MAXK; n++) {
        var i = h1(cur), e = t1[i]; t1[i] = cur; if (e == null) return true;
        var j = h2(e), e2 = t2[j]; t2[j] = e; if (e2 == null) return true;
        cur = e2;
      }
      t1 = a; t2 = b; return false;
    }
    function where(key) { return t1[h1(key)] === key ? 1 : t2[h2(key)] === key ? 2 : 0; }
    function count() { return t1.concat(t2).filter(function (x) { return x != null; }).length; }
    function slotText(x) { return 'table 1 slot ' + x + ' mod 8 = <b>' + h1(x) + '</b> and table 2 slot (' + x + ' ÷ 8) mod 8 = ' + Math.floor(x / N) + ' mod 8 = <b>' + h2(x) + '</b>'; }

    function insertFrames(key) {
      var f = [], a0 = t1.slice(), b0 = t2.slice(), kicks = 0, cur = key, moved = {};
      function snap(note, o) { o = o || {}; f.push({ t1: t1.slice(), t2: t2.slice(), hand: o.hand == null ? null : o.hand, hl: o.hl || {}, kicks: kicks, aim: o.aim || 0, note: note }); }
      snap('Insert <b>' + key + '</b>. It has exactly two possible slots: ' + slotText(key) + '. It tries table 1 first.', { hand: key, aim: 1 });
      var ok = false;
      while (kicks < MAXK) {
        var i = h1(cur), e = t1[i]; t1[i] = cur; moved[cur] = 1;
        var hl = {}; hl['1-' + i] = 'active';
        if (e == null) { snap('Table 1 slot ' + i + ' is free, so <b>' + cur + '</b> lands there.', { hl: hl }); ok = true; break; }
        kicks++;
        snap('Table 1 slot ' + i + ' holds ' + e + '. <b>' + cur + ' takes the slot anyway and kicks ' + e + ' out.</b> ' + e + ' may only go to its other slot, in table 2: (' + e + ' ÷ 8) mod 8 = ' + h2(e) + '.', { hl: hl, hand: e, aim: 2 });
        var j = h2(e), e2 = t2[j]; t2[j] = e; moved[e] = 1;
        var hl2 = {}; hl2['2-' + j] = 'active';
        if (e2 == null) { snap('Table 2 slot ' + j + ' is free, so <b>' + e + '</b> lands there.', { hl: hl2 }); ok = true; break; }
        kicks++;
        snap('Table 2 slot ' + j + ' holds ' + e2 + '. <b>' + e + ' takes it and kicks ' + e2 + ' out</b>, back to its slot in table 1: ' + e2 + ' mod 8 = ' + h1(e2) + '.', { hl: hl2, hand: e2, aim: 1 });
        cur = e2;
      }
      if (ok) {
        var done = {};
        Object.keys(moved).forEach(function (x) { var w = where(+x); if (w) done[w + '-' + (w === 1 ? h1(+x) : h2(+x))] = 'done'; });
        lastKicks = kicks;
        snap((kicks ? 'Done after ' + pl(kicks, 'kick', 'kicks') + '. The green keys moved.' : 'Done with no kicks: the first slot was free.') + ' Every key still sits in one of its own two slots, so any lookup reads <b>at most 2 slots</b>, however full the table is.', { hl: done });
      } else {
        t1 = a0; t2 = b0; lastKicks = kicks;
        snap('<b>' + MAXK + ' kicks and still no free slot.</b> The keys are chasing each other round a loop: more keys want these slots than there are slots. A real table now picks two new hash functions and re-inserts everything, or grows. This widget puts the old table back and leaves ' + key + ' out.', {});
      }
      return f;
    }
    function lookupFrames(key) {
      var f = [], i = h1(key), j = h2(key);
      function snap(note, hl) { f.push({ t1: t1.slice(), t2: t2.slice(), hand: null, hl: hl || {}, kicks: lastKicks, note: note }); }
      var both = {}; both['1-' + i] = 'compare'; both['2-' + j] = 'compare';
      snap('Look up <b>' + key + '</b>. Only two slots can hold it: ' + slotText(key) + '. Nothing else in either table needs to be read.', both);
      var a = {}; a['1-' + i] = t1[i] === key ? 'done' : 'bad';
      if (t1[i] === key) { snap('Read 1: table 1 slot ' + i + ' holds ' + key + '. <b>Found</b> after one read.', a); snap('A hit costs 1 or 2 reads. There is no chain to walk and no run of slots to scan.', a); return f; }
      snap('Read 1: table 1 slot ' + i + ' holds ' + (t1[i] == null ? 'nothing' : t1[i]) + ', not ' + key + '.', a);
      a['2-' + j] = t2[j] === key ? 'done' : 'bad';
      snap(t2[j] === key ? 'Read 2: table 2 slot ' + j + ' holds ' + key + '. <b>Found</b> after two reads, the worst case.' : 'Read 2: table 2 slot ' + j + ' holds ' + (t2[j] == null ? 'nothing' : t2[j]) + '. So <b>' + key + ' is not stored</b>, proved by two reads.', a);
      return f;
    }

    function token(id) {
      var g = tokens[id];
      if (!g) {
        g = tokens[id] = k.s('g', { class: 'g-node viz-glide' }, k.s('rect', { x: -CW / 2 + 5, y: -15, width: CW - 10, height: 30, rx: 7 }), k.s('text', { y: 0, style: { fontSize: '14px' } }));
        layer.appendChild(g);
      }
      return g;
    }
    function draw(fr) {
      var seen = {};
      [[1, fr.t1, Y1], [2, fr.t2, Y2]].forEach(function (row) {
        row[1].forEach(function (key, i) {
          var st = fr.hl[row[0] + '-' + i];
          slotEls[row[0]][i].setAttribute('stroke', st === 'compare' ? 'var(--v-compare)' : st === 'bad' ? 'var(--v-bad)' : 'var(--v-idle-line)');
          slotEls[row[0]][i].setAttribute('stroke-width', st === 'compare' || st === 'bad' ? 2.8 : 1.4);
          if (key == null) return;
          var g = token(key); seen[key] = 1;
          g.style.transform = 'translate(' + cx(i) + 'px,' + row[2] + 'px)';
          g.setAttribute('class', 'g-node viz-glide ' + (st ? 's-' + st : 's-frontier'));
          g.children[1].textContent = key;
        });
      });
      lines.textContent = '';
      if (fr.hand != null) {
        var hg = token(fr.hand); seen[fr.hand] = 1;
        hg.style.transform = 'translate(' + HX + 'px,' + HY + 'px)';
        hg.setAttribute('class', 'g-node viz-glide s-bad');
        hg.children[1].textContent = fr.hand;
        var xa = cx(h1(fr.hand)), xb = cx(h2(fr.hand));
        lines.appendChild(k.s('path', { class: 'g-edge' + (fr.aim === 1 ? ' s-active' : ''), 'stroke-dasharray': fr.aim === 1 ? null : '5 4', d: 'M' + HX + ',' + (HY - 16) + ' C' + HX + ',' + (HY - 34) + ' ' + xa + ',' + (Y1 + 40) + ' ' + xa + ',' + (Y1 + 20) }));
        lines.appendChild(k.s('path', { class: 'g-edge' + (fr.aim === 2 ? ' s-active' : ''), 'stroke-dasharray': fr.aim === 2 ? null : '5 4', d: 'M' + HX + ',' + (HY + 16) + ' C' + HX + ',' + (HY + 34) + ' ' + xb + ',' + (Y2 - 40) + ' ' + xb + ',' + (Y2 - 20) }));
      }
      Object.keys(tokens).forEach(function (id) { if (!seen[id]) { tokens[id].remove(); delete tokens[id]; } });
      var c = fr.t1.concat(fr.t2).filter(function (x) { return x != null; }).length + (fr.hand != null ? 1 : 0);
      vars.set({ 'keys stored': c + ' of 16 slots', 'kicks in this insert': fr.kicks, 'slots read per lookup': 'at most 2' });
    }

    function fresh(list) { t1 = new Array(N).fill(null); t2 = new Array(N).fill(null); list.forEach(place); lastKicks = 0; }
    var player, field;
    function typed() {
      var a = k.ints(field.input.value, { min: 0, max: 99, minLen: 1, maxLen: 1 });
      field.bad(!a);
      return a ? a[0] : null;
    }
    function insert() {
      var key = typed(); if (key == null) return;
      if (where(key)) { player.set(lookupFrames(key)); player.note.firstChild.innerHTML = '<b>' + key + '</b> is already stored (in table ' + where(key) + '). A map holds each key once. Step through to see how the lookup found it.'; return; }
      player.set(insertFrames(key)); if (!k.reduced) player.play();
    }
    field = k.input({ label: 'key (0-99)', name: 'Key', value: '51', width: 90,
      help: 'The key for the two buttons next to it. Its two possible slots are key mod 8 in table 1 and (key ÷ 8) mod 8 in table 2.' });
    field.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') insert(); });
    var ops = k.h('span', { style: { display: 'contents' } },
      k.button('Insert', insert, 'primary'),
      k.button('Look up', function () { var key = typed(); if (key == null) return; player.set(lookupFrames(key)); if (!k.reduced) player.play(); }));
    k.explain('Insert and Look up', '<b>Insert</b> puts the key in its table 1 slot; if that is taken, the old key is kicked to its other slot, which may kick another, and so on. <b>Look up</b> reads only the key\'s two slots, never more, because a key is always in one of them. That is the hard limit on a lookup.', ops);
    body.appendChild(k.tools(field, ops,
      k.button('Force a loop', function () {
        /* 20, 84, 28 and 92 all want table 1 slot 4, and only table 2 slots 2 and 3: four keys, three slots */
        fresh([20, 84, 28]); field.input.value = '92'; field.bad(false);
        player.set(insertFrames(92)); if (!k.reduced) player.play();
      }, null, 'Sets up 20, 84 and 28, then inserts 92. All four keys need table 1 slot 4 or table 2 slots 2 and 3: four keys, three slots. The kicks go round in a circle until the limit of 8, which is when a real table rehashes or grows.'),
      k.button('Reset', function () { fresh(START); field.input.value = '51'; field.bad(false); player.set(insertFrames(51)); })));
    body.appendChild(k.stage(svg));
    body.appendChild(vars.el);
    body.appendChild(k.legend([['frontier', 'stored key'], ['bad', 'key in hand, looking for a slot'], ['active', 'just took this slot'], ['done', 'moved during this insert'], ['compare', 'slot a lookup reads']]));
    var START = [3, 19, 11, 30, 44, 9, 1];
    fresh(START);
    player = k.player({ frames: insertFrames(51), draw: draw, interval: 1800 });
  });

  /* ------------------------------------------------------------------
     5. Consistent-hash ring: servers, virtual nodes, replicas, keys moved
     ------------------------------------------------------------------ */
  DSA.viz('p29-ring', function (body, k) {
    var ALL = ['A', 'B', 'C', 'D', 'E', 'F'];
    var COL = { A: 'active', B: 'done', C: 'compare', D: 'path', E: 'frontier', F: 'bad' };
    var servers = ['A', 'B', 'C', 'D'], vExp = 0, R = 1, PROBE = 'user:42';
    var lastOp = { type: 'add', server: 'D', before: ['A', 'B', 'C'], after: ['A', 'B', 'C', 'D'] };
    var NK = 4000, keyH = [], TWO32 = 4294967296;
    for (var i = 0; i < NK; i++) keyH.push(h32('key-' + i, 7));
    function points(list, v) {
      var p = [];
      list.forEach(function (s) { for (var n = 0; n < v; n++) p.push({ pos: h32(s + '#' + n, 4), s: s }); });
      p.sort(function (a, b) { return a.pos - b.pos; });
      return p;
    }
    /* index of the first point at or after h, wrapping to 0: TreeMap.ceilingEntry in the Java version */
    function ownerIdx(p, h) { var lo = 0, hi = p.length; while (lo < hi) { var m = (lo + hi) >> 1; if (p[m].pos < h) lo = m + 1; else hi = m; } return lo === p.length ? 0 : lo; }
    function col(s) { return 'var(--v-' + COL[s] + ')'; }

    var CX = 150, CY = 150, RAD = 108;
    var svg = k.s('svg', { viewBox: '0 0 300 300', role: 'img', 'aria-label': 'consistent hash ring', style: { maxWidth: '380px' } });
    var panel = k.h('div', { class: 'p29-panel' });
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function xy(a, r) { return [CX + r * Math.sin(a), CY - r * Math.cos(a)]; }
    function ang(pos) { return pos / TWO32 * 2 * Math.PI; }
    function arc(a0, a1, r) {
      if (a1 <= a0) a1 += 2 * Math.PI;
      if (a1 - a0 > 2 * Math.PI - 1e-6) a1 = a0 + 2 * Math.PI - 1e-4;
      var p0 = xy(a0, r), p1 = xy(a1, r);
      return 'M' + p0[0].toFixed(2) + ',' + p0[1].toFixed(2) + ' A' + r + ',' + r + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + p1[0].toFixed(2) + ',' + p1[1].toFixed(2);
    }

    function render() {
      var V = 1 << vExp, pts = points(servers, V), n = servers.length;
      svg.textContent = '';
      /* ownership arcs: the stretch that ends at a point belongs to that point's server */
      pts.forEach(function (p, i) {
        var prev = pts[(i + pts.length - 1) % pts.length];
        svg.appendChild(k.s('path', { d: arc(ang(prev.pos), ang(p.pos), RAD), fill: 'none', stroke: col(p.s), 'stroke-width': 17 }));
      });
      /* what the last change moved: compare ownership before and after along the whole circle */
      var before = points(lastOp.before, V), after = points(lastOp.after, V);
      var cuts = before.concat(after).map(function (p) { return p.pos; }).sort(function (a, b) { return a - b; });
      cuts.forEach(function (c, i) {
        var nx = cuts[(i + 1) % cuts.length], len = (nx - c + TWO32) % TWO32;
        if (!len) return;
        var mid = (c + len / 2) % TWO32;
        if (before[ownerIdx(before, mid)].s !== after[ownerIdx(after, mid)].s) svg.appendChild(k.s('path', { d: arc(ang(c), ang(nx), RAD + 14), fill: 'none', stroke: 'var(--text)', 'stroke-width': 4 }));
      });
      if (pts.length <= 12) pts.forEach(function (p) {
        var q = xy(ang(p.pos), RAD);
        svg.appendChild(k.s('circle', { cx: q[0], cy: q[1], r: 11, fill: col(p.s), stroke: 'var(--v-stage)', 'stroke-width': 2 }));
        svg.appendChild(k.s('text', { x: q[0], y: q[1], style: { font: '700 12.5px var(--mono)', fill: 'var(--v-' + COL[p.s] + '-ink)', textAnchor: 'middle', dominantBaseline: 'central' }, text: p.s }));
      });
      svg.appendChild(k.s('text', { x: CX, y: 12, class: 'g-wt', style: { fontSize: '12px' }, text: 'hash 0' }));
      svg.appendChild(k.s('path', { d: 'M' + CX + ',' + (CY - RAD - 9) + ' V' + (CY - RAD + 9), stroke: 'var(--text)', 'stroke-width': 1.5 }));
      /* the probe key: walk clockwise to the first point, then on to R different servers */
      var kh = h32(PROBE, 7), start = ownerIdx(pts, kh), reps = [], skipped = 0, marks = [];
      for (var t = 0; t < pts.length && reps.length < Math.min(R, n); t++) {
        var p = pts[(start + t) % pts.length];
        if (reps.indexOf(p.s) < 0) { reps.push(p.s); marks.push(p); } else skipped++;
      }
      var ka = ang(kh), kq = xy(ka, RAD - 26), endA = ang(marks[marks.length - 1].pos);
      svg.appendChild(k.s('path', { d: arc(ka, endA, RAD - 26), fill: 'none', stroke: 'var(--text)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      marks.forEach(function (m, i2) {
        var q = xy(ang(m.pos), RAD - 26);
        svg.appendChild(k.s('circle', { cx: q[0], cy: q[1], r: 8.5, fill: col(m.s), stroke: 'var(--text)', 'stroke-width': 1.6 }));
        svg.appendChild(k.s('text', { x: q[0], y: q[1], style: { font: '700 12px var(--mono)', fill: 'var(--v-' + COL[m.s] + '-ink)', textAnchor: 'middle', dominantBaseline: 'central' }, text: i2 + 1 }));
      });
      svg.appendChild(k.s('circle', { cx: kq[0], cy: kq[1], r: 5.5, fill: 'var(--text)', stroke: 'var(--v-stage)', 'stroke-width': 2 }));
      svg.appendChild(k.s('text', { x: CX, y: CY - 14, style: { font: '700 14px var(--mono)', fill: 'var(--text)', textAnchor: 'middle' }, text: PROBE }));
      svg.appendChild(k.s('text', { x: CX, y: CY + 8, style: { font: '600 13px var(--sans)', fill: 'var(--text-soft)', textAnchor: 'middle' }, text: 'stored on' }));
      svg.appendChild(k.s('text', { x: CX, y: CY + 30, style: { font: '700 16px var(--mono)', fill: 'var(--text)', textAnchor: 'middle' }, text: reps.join(' → ') }));

      /* loads, measured on 4,000 sample keys */
      var load = {}; servers.forEach(function (s) { load[s] = 0; });
      keyH.forEach(function (h) { load[pts[ownerIdx(pts, h)].s]++; });
      var ideal = 1 / n, maxShare = 0;
      servers.forEach(function (s) { maxShare = Math.max(maxShare, load[s] / NK); });
      var scale = Math.max(maxShare, ideal * 2);
      panel.textContent = '';
      panel.appendChild(k.label('Share of 4,000 keys per server (tick = equal share, ' + (ideal * 100).toFixed(1) + '%)'));
      var lg = k.h('div', { class: 'p29-load' });
      servers.forEach(function (s) {
        var share = load[s] / NK;
        var x = k.h('button', { type: 'button', class: 'p29-x', text: '×', 'aria-label': 'Remove server ' + s, title: 'Remove server ' + s, onclick: function () { change('remove', s); } });
        if (n <= 2) x.disabled = true;
        lg.appendChild(k.h('span', { class: 'p29-chip', style: { '--c': col(s), '--ci': 'var(--v-' + COL[s] + '-ink)' }, text: s }));
        lg.appendChild(k.h('div', { class: 'p29-bar' }, k.h('div', { class: 'viz-meter', style: { '--pct': (share / scale * 100) + '%', '--mc': col(s) } }, k.h('i')), k.h('span', { class: 'ideal', style: { '--at': (ideal / scale * 100) + '%' } })));
        lg.appendChild(k.h('span', { class: 'p29-num', text: (share * 100).toFixed(1) + '%' }));
        lg.appendChild(x);
      });
      panel.appendChild(lg);
      panel.appendChild(k.h('div', { class: 'p29-sub', html: 'Busiest server carries <b>' + (maxShare / ideal).toFixed(2) + '×</b> the equal share.' }));

      var ringMoved = 0, modMoved = 0, nb = lastOp.before.length, na = lastOp.after.length;
      keyH.forEach(function (h) {
        if (before[ownerIdx(before, h)].s !== after[ownerIdx(after, h)].s) ringMoved++;
        if (lastOp.before[h % nb] !== lastOp.after[h % na]) modMoved++;
      });
      var idealMove = 1 / Math.max(nb, na);
      panel.appendChild(k.label('Keys that changed server when ' + lastOp.server + ' was ' + (lastOp.type === 'add' ? 'added' : 'removed') + ' (' + nb + ' → ' + na + ' servers)'));
      var mg = k.h('div', { class: 'p29-moved' });
      [['ring', ringMoved / NK, 'var(--v-done)'], ['hash mod N', modMoved / NK, 'var(--v-bad)']].forEach(function (r) {
        mg.appendChild(k.h('span', { text: r[0] }));
        mg.appendChild(k.h('div', { class: 'p29-bar' }, k.h('div', { class: 'viz-meter', style: { '--pct': (r[1] * 100) + '%', '--mc': r[2] } }, k.h('i')), k.h('span', { class: 'ideal', style: { '--at': (idealMove * 100) + '%' } })));
        mg.appendChild(k.h('span', { class: 'p29-num', text: (r[1] * 100).toFixed(1) + '%' }));
      });
      panel.appendChild(mg);
      panel.appendChild(k.h('div', { class: 'p29-sub', html: 'The least any scheme can move is 1/' + Math.max(nb, na) + ' = <b>' + (idealMove * 100).toFixed(1) + '%</b> (tick). The thin outer band on the ring marks the stretches that changed owner.' }));

      var msg = '<b>' + PROBE + '</b> hashes to the black dot. Walking clockwise, the first server point it meets belongs to <b>' + reps[0] + '</b>' +
        (reps.length > 1 ? ', and the walk continues to ' + reps.slice(1).join(' and ') + ' for the other ' + pl(reps.length - 1, 'copy', 'copies') + (skipped ? ', skipping ' + pl(skipped, 'point', 'points') + ' of servers it already has' : '') : '') + '. ';
      msg += V === 1 ? 'With <b>1 point per server</b> the arcs are whatever the hash happened to give, so loads are uneven. Drag the slider.'
        : V < 16 ? 'With ' + V + ' points per server the arcs are smaller and each server owns several, so the luck starts to average out.'
        : 'With ' + V + ' points per server each one owns many small arcs all round the circle, so loads are close to equal, and a server that leaves hands its keys to all the others, not to one neighbour.';
      out.firstChild.innerHTML = msg;
      addBtn.disabled = n >= ALL.length;
    }
    function change(type, s) {
      var before = servers.slice();
      if (type === 'add') { s = ALL.filter(function (x) { return servers.indexOf(x) < 0; })[0]; if (!s) return; servers = servers.concat([s]).sort(); }
      else { if (servers.length <= 2) return; servers = servers.filter(function (x) { return x !== s; }); }
      lastOp = { type: type, server: s, before: before, after: servers.slice() };
      render();
    }
    var addBtn = k.button('Add a server', function () { change('add'); }, 'primary',
      'Puts the next server (up to F) on the ring. Only the keys on the stretches it takes over move, all to the new server, so the "ring" bar stays near the 1/N tick while "hash mod N" moves most keys.');
    body.appendChild(k.tools(addBtn,
      k.slider({ label: 'points per server:', name: 'Points per server', min: 0, max: 7, value: vExp, width: 170, fmt: function (v) { return 1 << v; }, on: function (v) { vExp = v; render(); },
        help: 'How many times each server is placed on the ring (virtual nodes). At 1 the arcs are uneven and one server may carry twice its share; raise it to 128 and the load bars line up with the tick, because many small arcs average out.' }),
      k.h('label', { class: 'viz-field', style: { flex: '0 0 auto' } }, 'copies of each key', k.seg([[1, '1'], [2, '2'], [3, '3']], R, function (v) { R = v; render(); },
        { name: 'Copies of each key', help: 'How many servers store the key <b>user:42</b>. The dashed walk goes on clockwise past the first owner and takes the next <b>different</b> servers, skipping more points of a server it already has, because two copies on one machine protect nothing.' }))));
    k.explain('× next to a server', 'Removes that server (at least 2 stay). Its keys go to the next points clockwise; with many points per server those are many different servers, so no single neighbour takes the whole load.');
    body.appendChild(k.row(k.stage(svg), panel));
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     6. Rendezvous hashing: every (key, server) pair gets a score; highest wins
     ------------------------------------------------------------------ */
  DSA.viz('p29-rendezvous', function (body, k) {
    var SERVERS = ['cache-A', 'cache-B', 'cache-C', 'cache-D', 'cache-E'];
    var keys = ['u17', 'u42', 'cart9', 'img3', 's88', 'feed'];
    var up = [true, true, true, true, true], prevOwner = null, lastToggle = null;
    var holder = k.h('div'), grid;
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function score(key, s) { return h32(key + '|' + s, 3) % 1000; }
    function owners() {
      return keys.map(function (key) {
        var best = -1, bi = -1;
        SERVERS.forEach(function (s, i) { if (!up[i]) return; var sc = score(key, s); if (sc > best) { best = sc; bi = i; } });
        return bi;
      });
    }
    function mk() {
      grid = k.grid({ rows: SERVERS.length + 1, cols: keys.length, rowHead: SERVERS.map(function (s) { return s.slice(6); }).concat(['owner']), colHead: keys, corner: 'server' });
      grid.click = function (r) { if (r < SERVERS.length) toggle(r); };
      holder.textContent = ''; holder.appendChild(grid.el);
    }
    function render(msg) {
      var own = owners(), changed = [];
      if (prevOwner) own.forEach(function (o, c) { if (o !== prevOwner[c]) changed.push(c); });
      grid.set({
        v: function (r, c) { return r < SERVERS.length ? score(keys[c], SERVERS[r]) : SERVERS[own[c]].slice(6); },
        cls: function (r, c) {
          if (r === SERVERS.length) return changed.indexOf(c) >= 0 ? 'active' : 'done';
          if (!up[r]) return 'dim';
          if (own[c] === r) return changed.indexOf(c) >= 0 ? 'active' : 'done';
          return null;
        }
      });
      btns.forEach(function (b, i) { b.classList.toggle('on', up[i]); b.textContent = SERVERS[i].slice(6) + (up[i] ? ' up' : ' down'); });
      if (msg) { out.firstChild.innerHTML = msg; return; }
      if (lastToggle == null) { out.firstChild.innerHTML = 'Each cell is <code>hash(key, server)</code>, shown as a number from 0 to 999. Read down a column: the highest score owns that key (green). Take a server down and see which columns change.'; return; }
      var s = SERVERS[lastToggle], names = changed.map(function (c) { return '<b>' + k.esc(keys[c]) + '</b>'; }).join(', ');
      out.firstChild.innerHTML = !up[lastToggle]
        ? '<b>' + s + ' went down.</b> ' + (changed.length ? 'Only the ' + pl(changed.length, 'key', 'keys') + ' it owned moved (' + names + '), each to the next-highest score in its own column, so they spread over the survivors. ' : 'It owned none of these keys, so nothing moved. ') + 'The other ' + pl(keys.length - changed.length, 'column', 'columns') + ' did not change: their winner is still up.'
        : '<b>' + s + ' came back.</b> ' + (changed.length ? 'It wins back exactly the ' + pl(changed.length, 'key', 'keys') + ' where its score is the highest (' + names + '). ' : 'It has the top score for none of these keys, so nothing moved. ') + 'No scores were recomputed or stored: the table is just the hash function.';
    }
    function toggle(i) {
      if (up[i] && up.filter(Boolean).length <= 1) { render('At least one server has to stay up.'); return; }
      prevOwner = owners(); up[i] = !up[i]; lastToggle = i; render();
    }
    var btns = SERVERS.map(function (s, i) { return k.button('', function () { toggle(i); }); });
    var btnRow = k.h('span', { style: { display: 'contents' } }, btns);
    k.explain('Server buttons', 'Each takes that server down or brings it back; clicking its row in the table does the same. Down: only the columns it owned change owner, each to its own next-highest score, so its keys spread over the survivors. Back up: it wins back exactly those keys, because the scores never change.', btnRow);
    body.appendChild(k.tools(btnRow));
    mk();
    body.appendChild(k.stage(holder));
    body.appendChild(out);
    body.appendChild(k.legend([['done', 'highest score in the column: the owner'], ['active', 'owner changed by your last click'], ['dim', 'server is down']]));
    render();
  });
})();
