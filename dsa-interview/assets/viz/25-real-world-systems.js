/* Widgets for pages/25-real-world-systems.html
   p25-tail     tail latency: 200 simulated requests, each waiting for its slowest backend call
   p25-request  one search request through six hops; every hop runs its real algorithm and keeps state
   p25-funnel   the recommender from MiniRecommender.java on a watch grid the reader edits
   p25-merkle   Git-style content addressing: edit a file, watch which hashes change
   p25-ring     adding a server: hash mod n against a consistent-hash ring, measured on 10,000 keys
   p25-route    Dijkstra against A* on a city grid the reader edits (slow roads, walls)
   p25-fanout   B+ tree levels from page size, key size and row count (Postgres page layout)
   p25-pymk     people you may know: two-hop BFS with mutual-friend counts
   p25-kafka    keyed events into partitions; consumer-group assignment and repartitioning */
(function () {
  'use strict';

  /* FNV-1a, then the murmur3 finishing mix. A stand-in for the real hashes (murmur2, SHA-1). */
  function h32(str, seed) {
    var x = (2166136261 ^ (seed || 0)) >>> 0;
    for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
    x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
    return x >>> 0;
  }
  function hex(x) { return ('0000000' + (x >>> 0).toString(16)).slice(-8); }
  function pct(p) { var v = p * 100; return (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)) + '%'; }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
  function style() {
    if (document.getElementById('p25-style')) return;
    var st = document.createElement('style'); st.id = 'p25-style';
    st.textContent =
      '.p25-rows{display:grid;gap:7px;margin-top:12px}' +
      '.p25-row{display:grid;grid-template-columns:52px minmax(40px,1fr) 22px minmax(96px,auto);gap:8px;align-items:center;font:650 .82rem var(--mono);color:var(--text)}' +
      '.p25-row .p25-tag{font:600 .74rem var(--sans);color:var(--text-soft)}' +
      '.p25-row.p25-off{opacity:.42}' +
      '.p25-status{font-size:.84rem;color:var(--text-soft);margin:-4px 0 10px}' +
      '.p25-hop{cursor:pointer}' +
      '.p25-out{font:650 12px var(--mono);fill:var(--text)}' +
      '.p25-algo{font:500 12px var(--sans);fill:var(--text-soft)}' +
      '.p25-cap{font:650 12px var(--sans);fill:var(--text-soft)}';
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------
     1. Tail latency: a request is as slow as its slowest call
     ------------------------------------------------------------------ */
  DSA.viz('p25-tail', function (body, k) {
    var N = 10, P = 0.01, seed = 25, COLS = 25, TOTAL = 200;   /* each call is slow 1% of the time */
    var svg = k.s('svg', { viewBox: '0 0 440 148', role: 'img', 'aria-label': '200 requests, the slow ones marked' });
    var cells = [];
    for (var i = 0; i < TOTAL; i++) {
      var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: 8 + (i % COLS) * 17, y: 8 + Math.floor(i / COLS) * 17, width: 14, height: 14, rx: 3 }));
      cells.push(g); svg.appendChild(g);
    }
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function render() {
      var rnd = k.rng(seed), slow = 0;
      for (var r = 0; r < TOTAL; r++) {
        var bad = false;
        for (var c = 0; c < N; c++) if (rnd() < P) bad = true;
        if (bad) slow++;
        cells[r].setAttribute('class', 'g-node' + (bad ? ' s-bad' : ' s-done'));
      }
      var exp = 1 - Math.pow(1 - P, N);
      vars.set({ 'calls per request': N, 'one call is slow': pct(P), '1 − (1 − p)^N': pct(exp), 'slow in this sample': slow + ' of ' + TOTAL });
      out.firstChild.innerHTML = 'One call is slow ' + pct(P) + ' of the time. A request that makes <b>' + N + '</b> ' + (N === 1 ? 'call' : 'calls') +
        ' is fast only when every one of them is fast: ' + (1 - P) + (N === 1 ? '' : '<sup>' + N + '</sup>') + ' = ' + pct(1 - exp) +
        '. So about <b>' + pct(exp) + '</b> of requests are slow. In this sample of 200, ' + slow + ' were.' +
        (exp > 0.5 ? ' The rare case is now the normal case.' : '');
    }
    body.appendChild(k.tools(
      k.slider({ label: 'backend calls per request', name: 'Backend calls per request', min: 1, max: 100, value: N, width: 200,
        help: 'How many backend calls one page load waits for; each call is slow 1% of the time. Raise it and red squares spread: at 1 call about 1% of requests are slow, at 10 about 10%, at 100 about 63%, because one slow call is enough to make the whole request slow.', on: function (v) { N = v; render(); } })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['done', 'request where every call was fast'], ['bad', 'request that hit at least one slow call']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     2. One request, six hops. Each hop is a small real implementation with state
        that survives between requests, so a second request hits the cache and a
        burst runs the token bucket dry.
     ------------------------------------------------------------------ */
  DSA.viz('p25-request', function (body, k) {
    style();
    var DOCS = [
      [1, 'red running shoes'], [2, 'blue running shorts'], [3, 'red rain jacket'], [4, 'trail running shoes'],
      [5, 'blue denim jacket'], [6, 'leather office shoes'], [7, 'red wool scarf'], [8, 'waterproof trail jacket']
    ];
    var TITLE = {}, index = {};
    DOCS.forEach(function (d) { TITLE[d[0]] = d[1]; d[1].split(' ').forEach(function (t) { (index[t] = index[t] || []).push(d[0]); }); });
    var HOPS = [
      { name: 'Load balancer', algo: 'power of two choices', href: '32-rate-limiting-scheduling.html#balancing', page: '32 · Rate limiting and scheduling' },
      { name: 'Rate limiter', algo: 'token bucket', href: '32-rate-limiting-scheduling.html#token-bucket', page: '32 · Rate limiting and scheduling' },
      { name: 'Cache', algo: 'LRU eviction', href: '31-caching-eviction.html#lru', page: '31 · Caching and eviction' },
      { name: 'Search index', algo: 'inverted index + two pointers', href: '33-search-engines.html#boolean', page: '33 · Search engines' },
      { name: 'Storage engine', algo: 'B+ tree, one node per page', href: '30-storage-engines.html#btree', page: '30 · Storage engines' },
      { name: 'Event log', algo: 'partitioned log, replicated', href: '39-distributed-algorithms.html', page: '39 · Distributed algorithms' }
    ];
    var CAP = 4, RATE = 0.5, CACHE = 3, PARTS = 3;
    var rnd = k.rng(2025);
    var S = { clock: 0, load: [3, 5, 2, 6], buckets: {}, cache: new Map(), offsets: [41, 17, 63], user: 'ana', query: 'red shoes' };

    function intersect(a, b) {
      var i = 0, j = 0, out = [], cmp = 0;
      while (i < a.length && j < b.length) { cmp++; if (a[i] === b[j]) { out.push(a[i]); i++; j++; } else if (a[i] < b[j]) i++; else j++; }
      return { out: out, cmp: cmp };
    }
    /* A three-level B+ tree over ids 1..8: root -> I1 | I2 -> four leaves of two rows each. */
    function path(id) { return ['root', id < 5 ? 'I1' : 'I2', 'L' + Math.ceil(id / 2)]; }
    function terms(q) { return String(q).toLowerCase().split(/[^a-z]+/).filter(Boolean); }
    function link(h) { return ' <span class="muted">Deeper: <a href="' + h.href + '">' + h.page + '</a>.</span>'; }
    function refill(user) {
      var b = S.buckets[user] || (S.buckets[user] = { tokens: CAP, last: S.clock });
      b.tokens = Math.min(CAP, b.tokens + (S.clock - b.last) * RATE); b.last = S.clock;
      return b;
    }
    function cacheKeys() { var a = []; S.cache.forEach(function (_, key) { a.push(key); }); return a.length ? a.join(' | ') : '(empty)'; }

    function send() {
      var user = S.user, ts = terms(S.query), key = ts.join(' '), R = [], chips = [], c = {};
      function hop(st, out, note) { R.push({ st: st, out: out, note: note + link(HOPS[R.length]) }); chips.push(k.clone(c)); }
      function skip(why) { R.push({ st: 'dim', out: 'skipped', note: '<b>' + HOPS[R.length].name + ': not reached.</b> ' + why + link(HOPS[R.length]) }); chips.push(k.clone(c)); }
      S.clock += 1;
      for (var s = 0; s < 4; s++) S.load[s] = k.clamp(S.load[s] + Math.floor(rnd() * 5) - 2, 0, 9);
      c['clock'] = S.clock + ' s';

      /* hop 1: power of two choices */
      var a = Math.floor(rnd() * 4), b = (a + 1 + Math.floor(rnd() * 3)) % 4;
      var pick = S.load[a] <= S.load[b] ? a : b, other = pick === a ? b : a, was = S.load.slice();
      S.load[pick]++;
      c['open requests on app-1..4'] = S.load.join(' · ');
      hop('done', '→ app-' + (pick + 1) + ' (' + was[pick] + ' open vs ' + was[other] + ')',
        '<b>Load balancer.</b> It picks two of the four app servers at random: app-' + (a + 1) + ' with ' + was[a] + ' open requests and app-' + (b + 1) + ' with ' + was[b] +
        '. The request goes to the less busy one, <b>app-' + (pick + 1) + '</b>. Two random looks are enough to avoid the worst server, and no global scan is needed.');

      /* hop 2: token bucket */
      var bk = refill(user), had = bk.tokens, ok = had >= 1;
      if (ok) bk.tokens = had - 1;
      c['tokens for ' + user] = bk.tokens.toFixed(1) + ' of ' + CAP;
      if (ok) hop('done', 'allowed, ' + bk.tokens.toFixed(1) + ' of ' + CAP + ' tokens left',
        '<b>Rate limiter.</b> ' + user + '\'s bucket held ' + had.toFixed(1) + ' tokens (it refills ' + RATE + ' per second, up to ' + CAP + '). A request costs 1 token, so this one passes and ' + bk.tokens.toFixed(1) + ' remain.');
      else hop('bad', '429 Too Many Requests',
        '<b>Rate limiter.</b> ' + user + '\'s bucket holds only ' + had.toFixed(1) + ' tokens and a request costs 1. The service answers <b>429 Too Many Requests</b> without doing any more work. Press "Wait 10 s" to let the bucket refill.');

      var ids = null, hit = false;
      if (!ok) {
        for (var z = 2; z < 6; z++) skip('The rate limiter rejected the request at hop 2, so no cache, index, database or log work was spent on it.');
      } else {
        /* hop 3: LRU cache (a Map keeps insertion order; re-inserting a key makes it the newest) */
        hit = S.cache.has(key);
        var cacheNote, cacheOut, lists = null, cmpTotal = 0, pages = {}, evicted = null;
        if (hit) { ids = S.cache.get(key); S.cache.delete(key); S.cache.set(key, ids); }
        else {
          /* hop 4: postings lists, shortest first, intersected with two pointers */
          lists = ts.map(function (t) { return { t: t, ids: index[t] || [] }; }).sort(function (x, y) { return x.ids.length - y.ids.length; });
          ids = lists[0].ids.slice();
          for (var q = 1; q < lists.length; q++) { var r = intersect(ids, lists[q].ids); ids = r.out; cmpTotal += r.cmp; }
          ids.forEach(function (id) { path(id).forEach(function (p) { pages[p] = 1; }); });
          S.cache.set(key, ids);
          if (S.cache.size > CACHE) { evicted = S.cache.keys().next().value; S.cache.delete(evicted); }
        }
        c['cache, oldest → newest'] = cacheKeys();
        if (hit) hop('done', 'HIT: skip the next two hops',
          '<b>Cache: hit.</b> The key "' + k.esc(key) + '" is stored with its answer (' + plural(ids.length, 'product') + '). The service returns it and marks the key as most recently used. The index and the database are not touched.');
        else hop('frontier', 'MISS: ask the index',
          '<b>Cache: miss.</b> No entry for "' + k.esc(key) + '". The request continues. On the way back the answer is stored' +
          (evicted != null ? ', and because the cache holds only ' + CACHE + ' entries, the one used longest ago ("' + k.esc(evicted) + '") is evicted.' : '.'));

        if (hit) { skip('The cache answered at hop 3.'); skip('The cache answered at hop 3.'); }
        else {
          var listTxt = lists.map(function (l) { return k.esc(l.t) + ' → [' + l.ids.join(', ') + ']'; }).join('; ');
          hop('done', plural(lists.length, 'list') + ', ' + plural(cmpTotal, 'compare') + ' → ' + plural(ids.length, 'doc'),
            '<b>Search index.</b> It keeps, for every word, the sorted list of product ids that contain it: ' + listTxt + '. ' +
            (lists.length === 1 ? 'One word, so its list is the answer: ' : 'Two pointers walk the sorted lists together and keep the ids present in all of them. That took ' + plural(cmpTotal, 'comparison') + ': ') +
            '<b>[' + ids.join(', ') + ']</b>' + (ids.length ? '.' : ' (no product has every word).'));
          if (!ids.length) skip('The index found no matching ids, so there are no rows to fetch.');
          else {
            var np = Object.keys(pages).length;
            hop('done', plural(ids.length, 'row') + ', ' + plural(np, 'page read'),
              '<b>Storage engine.</b> The database finds each id in the primary-key B+ tree by walking root → inner node → leaf. ' +
              ids.slice(0, 3).map(function (id) { return 'Row ' + id + ': ' + path(id).join(' → '); }).join('. ') + (ids.length > 3 ? '. And so on' : '') +
              '. Shared upper pages are read once, so ' + plural(ids.length, 'row') + ' cost ' + plural(np, 'page read') + ' here. A table of a billion rows needs only one or two more levels.');
          }
        }
        /* hop 6: keyed append to a partitioned, replicated log */
        var p = h32(user) % PARTS, off = S.offsets[p]++;
        c['log end offsets p0..p2'] = S.offsets.join(' · ');
        hop('done', 'partition ' + p + ', offset ' + off,
          '<b>Event log.</b> The service records a "search performed" event. hash("' + user + '") mod ' + PARTS + ' = <b>partition ' + p + '</b>, so every event for ' + user +
          ' lands in the same partition, in order. It is appended at offset ' + off + ', and follower brokers copy it before the write counts as safe.');
      }

      var frames = [{ cur: -1, R: R, chips: { clock: S.clock + ' s' },
        note: '<b>' + user + '</b> sends <code>GET /search?q=' + k.esc(ts.join('+')) + '</code>. Press Play, or click any box, to see what each hop does with this request.' }];
      for (var f = 0; f < 6; f++) frames.push({ cur: f, R: R, chips: chips[f], note: R[f].note });
      var worked = R.filter(function (x) { return x.st !== 'dim'; }).length;
      frames.push({ cur: 6, R: R, chips: chips[5],
        note: !ok ? '<b>Response: 429.</b> Only 2 of the 6 hops did any work. Rejecting early is the point of a rate limiter: a refused request costs almost nothing.'
          : '<b>Response: 200 with ' + plural(ids.length, 'product') + '</b>' + (ids.length ? ' (' + ids.slice(0, 2).map(function (id) { return TITLE[id]; }).join(', ') + (ids.length > 2 ? ', …' : '') + ')' : '') +
            '. ' + worked + ' of 6 hops did work' + (hit ? ', because the cache answered.' : '.') + ' Send the same query again to see a cache hit, or send several quickly to empty the bucket.' });
      return frames;
    }

    /* drawing */
    var svg = k.s('svg', { viewBox: '0 0 400 312', role: 'img', 'aria-label': 'six hops of a request' });
    var boxes = [], outs = [];
    HOPS.forEach(function (h, j) {
      var y = 8 + j * 50;
      if (j < 5) svg.appendChild(k.s('path', { class: 'g-edge', d: 'M72,' + (y + 36) + ' V' + (y + 50) }));
      var g = k.s('g', { class: 'g-node p25-hop', onclick: function () { player.go(j + 1); } },
        k.s('rect', { x: 8, y: y, width: 128, height: 36, rx: 9 }),
        k.s('text', { x: 72, y: y + 18, text: h.name, style: { fontSize: '13px' } }));
      var o = k.s('text', { x: 146, y: y + 28, class: 'p25-out' });
      svg.appendChild(g); svg.appendChild(k.s('text', { x: 146, y: y + 12, class: 'p25-algo', text: h.algo })); svg.appendChild(o);
      boxes.push(g); outs.push(o);
    });
    var vars = k.vars();
    var status = k.h('div', { class: 'p25-status' });
    function showStatus() {
      var b = refill(S.user);
      status.textContent = 'Simulated clock: ' + S.clock + ' s. ' + S.user + ' has ' + b.tokens.toFixed(1) + ' of ' + CAP + ' tokens. Cache: ' + cacheKeys() + '.';
    }
    function draw(fr) {
      HOPS.forEach(function (_, j) {
        var r = fr.R[j], st = j < fr.cur ? r.st : j === fr.cur ? (r.st === 'dim' || r.st === 'bad' ? r.st : 'active') : null;
        if (st === 'frontier' && j < fr.cur) st = 'frontier';
        boxes[j].setAttribute('class', 'g-node p25-hop' + (st ? ' s-' + st : ''));
        outs[j].textContent = j <= fr.cur ? r.out : '';
        outs[j].style.opacity = r.st === 'dim' ? 0.45 : 1;
      });
      vars.set(fr.chips);
    }
    function go(autoplay) { var fr = send(); player.set(fr); showStatus(); if (autoplay && !k.reduced) player.play(); }
    var field = k.input({ label: 'search for (1-3 words)', name: 'Search for', value: S.query, width: 170,
      help: 'The words to search the 8 products for, for example <code>red shoes</code> or <code>trail jacket</code>. The index keeps a sorted id list per word and walks them together, so more words means fewer matches. A word no product has gives 0 results and skips the database.', on: function (v) {
      var ts = terms(v), good = ts.length >= 1 && ts.length <= 3 && ts.every(function (t) { return t.length <= 12; });
      field.bad(!good); if (good) S.query = v;
    } });
    body.appendChild(k.tools(field,
      k.button('Send request', function () {
        var ts = terms(field.input.value), good = ts.length >= 1 && ts.length <= 3 && ts.every(function (t) { return t.length <= 12; });
        field.bad(!good); if (!good) return;
        S.query = field.input.value; go(true);
      }, 'primary', 'Sends the search as user ana and plays the six hops. Each send moves the clock 1 s and costs 1 token. The same words a second time are a cache hit, so the index and database are skipped. Send six or seven times in a row and the bucket runs dry: from then on every other request gets 429 at hop 2, because the bucket refills only half a token per send.'),
      k.button('Wait 10 s', function () { S.clock += 10; showStatus(); }, null, 'Moves the simulated clock 10 s with no requests. The token bucket refills at 0.5 tokens a second, so it is full again (4 tokens) and the next send passes the rate limiter.')));
    k.explain('Click a hop box', 'Jumps to that hop and shows what it did with this request: which server was picked, how many tokens were left, whether the cache hit, and so on.');
    body.appendChild(status);
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['active', 'hop you are looking at'], ['done', 'did its work'], ['frontier', 'cache miss'], ['bad', 'rejected']]));
    body.appendChild(vars.el);
    var player = k.player({ frames: send(), draw: draw, interval: 2600 });
    showStatus();
  });

  /* ------------------------------------------------------------------
     3. The recommendation funnel: count co-watches, drop seen, keep the top k in a heap.
        Same algorithm as code/25-real-world-systems/MiniRecommender.java.
     ------------------------------------------------------------------ */
  DSA.viz('p25-funnel', function (body, k) {
    style();
    var USERS = ['ana', 'ben', 'cy', 'dee'], ITEMS = ['Dune', 'Alien', 'Heat', 'Up', 'Jaws', 'Coco'];
    var START = [[1, 1, 0, 0, 0, 0], [1, 1, 1, 0, 1, 0], [1, 0, 1, 1, 0, 0], [0, 1, 0, 1, 1, 1]];
    var W = k.clone(START), u = 0, K = 2;   /* always recommend the top 2 */
    var grid = k.grid({ rows: USERS.length, cols: ITEMS.length, rowHead: USERS, colHead: ITEMS });
    var rowsEl = k.h('div', { class: 'p25-rows' }), rows = [];
    ITEMS.forEach(function (name) {
      var meter = k.h('div', { class: 'viz-meter' }, k.h('i')), num = k.h('span'), tag = k.h('span', { class: 'p25-tag' });
      var el = k.h('div', { class: 'p25-row' }, k.h('span', { text: name }), meter, num, tag);
      rows.push({ el: el, meter: meter, num: num, tag: tag }); rowsEl.appendChild(el);
    });
    var vars = k.vars();

    function co(a, b) { var n = 0; for (var r = 0; r < USERS.length; r++) if (W[r][a] && W[r][b]) n++; return n; }
    function cmp(x, y) { return x[1] === y[1] ? (x[0] < y[0] ? 1 : -1) : x[1] - y[1]; }   /* same order as the Java comparator */
    function build() {
      var f = [], me = USERS[u], seen = [], score = {}, heap = [], out = {};
      ITEMS.forEach(function (_, c) { if (W[u][c]) seen.push(c); });
      function snap(note, focus, result) { f.push({ score: k.clone(score), heap: heap.slice(), out: k.clone(out), focus: focus == null ? -1 : focus, result: result || null, note: note }); }
      snap('<b>' + me + '</b> has watched ' + (seen.length ? seen.map(function (c) { return ITEMS[c]; }).join(', ') : 'nothing yet') + '. Goal: the best ' + plural(K, 'title') + ' ' + me + ' has not seen. The catalogue here has 6 titles. A real one has millions, which is why the work is split into stages.');
      if (!seen.length) {
        snap('<b>Stage 1, candidates.</b> The method starts from what the user watched. With no history there is nothing to start from. This is the <b>cold start</b> problem.');
        snap('No candidates, so no recommendations. Real services fall back to popular or trending titles for a new user. Click a cell in ' + me + '\'s row to add a watch.', null, []);
        return f;
      }
      seen.forEach(function (sIdx) {
        var add = [], skip = [];
        ITEMS.forEach(function (name, c) {
          if (c === sIdx) return; var n = co(sIdx, c); if (!n) return;
          if (W[u][c]) skip.push(name + ' ×' + n); else { score[name] = (score[name] || 0) + n; add.push(name + ' ×' + n); }
        });
        snap('<b>Stage 1, candidates.</b> People who watched <b>' + ITEMS[sIdx] + '</b> also watched: ' + (add.length ? add.join(', ') + '. Add those counts to the scores.' : 'nothing ' + me + ' has not seen.') +
          (skip.length ? ' <b>Stage 2, filter:</b> ' + skip.join(', ') + ' is ignored, because ' + me + ' has already watched it.' : ''), sIdx);
      });
      var cand = ITEMS.filter(function (n) { return score[n] > 0; });
      if (!cand.length) { snap('Nobody else shares a title with ' + me + ', so there are no candidates. Add watches to the grid.', null, []); snap('Done: nothing to recommend yet.', null, []); return f; }
      cand.forEach(function (name) {
        heap.push([name, score[name]]); heap.sort(cmp);
        if (heap.length <= K) snap('<b>Stage 3, top ' + K + '.</b> Offer <b>' + name + '</b> (score ' + score[name] + ') to a min-heap that may hold ' + plural(K, 'entry').replace('entrys', 'entries') + '. There is room, so it stays.');
        else {
          var worst = heap.shift(); out[worst[0]] = 1;
          snap('<b>Stage 3, top ' + K + '.</b> Offer <b>' + name + '</b> (score ' + score[name] + '). The heap now holds ' + (K + 1) + ', one too many, so remove its smallest: <b>' + worst[0] + '</b> (score ' + worst[1] + ')' +
            (worst[0] === name ? '. The newcomer itself was the weakest.' : '. Each offer costs O(log k), because the heap never grows past k + 1 entries.'));
        }
      });
      var res = heap.slice().reverse().map(function (e) { return e[0]; });
      snap('<b>Result for ' + me + ': ' + res.join(', ') + '.</b> Pop the heap and reverse it to get best first. ' + cand.length + ' candidates went through a heap of size ' + K + ', never a full sort.', null, res);
      return f;
    }
    function draw(fr) {
      grid.set({
        v: function (r, c) { return W[r][c] ? '●' : null; },
        cls: function (r, c) {
          if (!W[r][c]) return null;
          if (r === u) return fr.focus === c ? 'compare' : 'active';
          if (fr.focus >= 0 && W[r][fr.focus]) return c === fr.focus ? 'compare' : 'frontier';
          return null;
        }
      });
      var max = 1; ITEMS.forEach(function (n) { max = Math.max(max, fr.score[n] || 0); });
      var inHeap = {}; fr.heap.forEach(function (e) { inHeap[e[0]] = 1; });
      ITEMS.forEach(function (name, c) {
        var r = rows[c], sc = fr.score[name] || 0, seen = !!W[u][c], rank = fr.result ? fr.result.indexOf(name) : -1;
        r.el.className = 'p25-row' + (seen || (!sc && !seen) ? ' p25-off' : '');
        r.meter.style.setProperty('--pct', (sc / max * 100) + '%');
        r.meter.style.setProperty('--mc', rank >= 0 ? 'var(--v-done)' : fr.out[name] ? 'var(--v-bad)' : inHeap[name] ? 'var(--v-active)' : 'var(--v-frontier)');
        r.num.textContent = seen ? '' : sc;
        r.tag.textContent = seen ? 'already watched' : rank >= 0 ? 'recommended #' + (rank + 1) : fr.out[name] ? 'pushed out of heap' : inHeap[name] ? 'in the heap' : sc ? 'candidate' : 'no signal';
      });
      vars.set({ user: USERS[u], k: K, 'heap (smallest first)': fr.heap.length ? fr.heap.map(function (e) { return e[0] + ' ' + e[1]; }).join(', ') : '(empty)' });
    }
    grid.click = function (r, c) { W[r][c] = W[r][c] ? 0 : 1; player.set(build()); };
    var seg = k.seg(USERS.map(function (n, i) { return [i, n]; }), u, function (v) { u = v; player.set(build()); }, { name: 'User',
      help: 'Whose recommendations to compute. Each title in that user\'s row adds what its other viewers also watched, then titles the user has seen are dropped. ben has seen 4 of the 6 titles, so only 2 are left to rank.' });
    body.appendChild(k.tools(seg,
      k.button('Reset', function () { W = k.clone(START); player.set(build()); })));
    k.explain('Click a grid cell', 'Adds or removes one watch and recomputes. Clear every cell in the chosen user\'s row and you get the cold start case: no history, so no candidates at all.');
    body.appendChild(k.stage(grid.el));
    body.appendChild(k.legend([['active', 'watched by the chosen user'], ['compare', 'title being expanded'], ['frontier', 'what its other watchers saw']]));
    body.appendChild(rowsEl);
    body.appendChild(vars.el);
    var player = k.player({ frames: build(), draw: draw, interval: 2200 });
  });

  /* ------------------------------------------------------------------
     4. Content addressing: name every object by the hash of its bytes
     ------------------------------------------------------------------ */
  DSA.viz('p25-merkle', function (body, k) {
    style();
    var files = [{ name: 'README.md', text: 'hello' }, { name: 'App.java', text: 'class App {}' }, { name: 'pom.xml', text: '<project/>' }];
    var store = {}, head = null, last = null, commits = 0;
    function snap() {
      var blobs = files.map(function (f) { return hex(h32('blob ' + f.text)); });
      var tree = hex(h32('tree ' + files.map(function (f, i) { return f.name + ' ' + blobs[i]; }).join('\n')));
      return { blobs: blobs, tree: tree, commit: hex(h32('commit ' + tree + ' parent ' + (head || 'none'))) };
    }
    function put(id) { if (store[id]) return 0; store[id] = 1; return 1; }
    var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'commit, tree and three file objects with their hashes' });
    function box(x, y, w, label) {
      var t1 = k.s('text', { x: x + w / 2, y: y + 13, text: label, style: { fontSize: '12px', fontWeight: 600 } });
      var t2 = k.s('text', { x: x + w / 2, y: y + 30, style: { fontSize: '13px' } });
      var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: x, y: y, width: w, height: 42, rx: 9 }), t1, t2);
      return { g: g, hash: t2 };
    }
    var eCT = k.s('path', { class: 'g-edge', d: 'M220,50 V78' }), eTB = [73, 220, 367].map(function (x) { return k.s('path', { class: 'g-edge', d: 'M220,120 C220,136 ' + x + ',132 ' + x + ',148' }); });
    svg.appendChild(eCT); eTB.forEach(function (e) { svg.appendChild(e); });
    var bC = box(140, 8, 160, 'commit'), bT = box(140, 78, 160, 'tree (the folder)');
    var bB = files.map(function (f, i) { return box(8 + i * 147, 148, 130, f.name); });
    var parentTxt = k.s('text', { x: 310, y: 32, class: 'p25-algo' });
    [bC, bT].concat(bB).forEach(function (b) { svg.appendChild(b.g); }); svg.appendChild(parentTxt);
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function render(msg) {
      var s = snap(), dirty = !last || s.tree !== last.tree;
      bB.forEach(function (b, i) {
        var ch = !last || s.blobs[i] !== last.blobs[i];
        b.hash.textContent = s.blobs[i]; b.g.setAttribute('class', 'g-node s-' + (ch ? 'active' : 'done'));
        eTB[i].setAttribute('class', 'g-edge' + (ch ? ' s-active' : ''));
      });
      bT.hash.textContent = s.tree; bT.g.setAttribute('class', 'g-node s-' + (dirty ? 'active' : 'done'));
      bC.hash.textContent = dirty ? s.commit : last.commit; bC.g.setAttribute('class', 'g-node s-' + (dirty ? 'active' : 'done'));
      eCT.setAttribute('class', 'g-edge' + (dirty ? ' s-active' : ''));
      parentTxt.textContent = dirty && head ? 'parent ' + head : '';
      vars.set({ commits: commits, 'objects in the store': Object.keys(store).length, 'if each commit copied everything': commits * 5 });
      if (msg) { out.firstChild.innerHTML = msg; return; }
      var changed = files.filter(function (f, i) { return last && s.blobs[i] !== last.blobs[i]; }).map(function (f) { return f.name; });
      out.firstChild.innerHTML = !changed.length
        ? 'The files match the last commit, so every hash is the same as before. Same bytes, same name: if you undo an edit, the old hash comes back.'
        : 'You changed <b>' + changed.join(' and ') + '</b>. Its hash is new, so the tree that lists it has a new hash, so the next commit has a new hash. ' +
          (3 - changed.length ? 'The other ' + plural(3 - changed.length, 'file') + ' kept the same hash: the store already has that object and will not save it again.' : 'Nothing can be reused this time.');
    }
    function commit() {
      var s = snap(), added = 0;
      s.blobs.forEach(function (b) { added += put(b); }); added += put(s.tree); added += put(s.commit);
      head = s.commit; last = s; commits++;
      return added;
    }
    function field(i) {
      var f = k.input({ label: files[i].name + ' contains', name: 'README.md contents', value: files[i].text, width: 150,
        help: 'Type into the file. Every letter changes its hash, and so the tree\'s hash and the commit\'s hash, while App.java and pom.xml keep theirs. Type the old text back and the old hash returns, because the name depends only on the bytes.' });
      f.input.maxLength = 28;
      f.input.addEventListener('input', function () { files[i].text = f.input.value; render(); });
      return f;
    }
    body.appendChild(k.tools(field(0), k.button('Commit', function () {
      var n = commit();
      render('Commit <b>' + head + '</b> stored ' + plural(n, 'new object') + ' and reused ' + (5 - n) + ' that were already there. After ' + plural(commits, 'commit') +
        ' the store holds ' + Object.keys(store).length + ' objects. Copying all three files, the tree and the commit every time would have needed ' + commits * 5 + '.');
    }, 'primary', 'Saves the current files as a commit. Only objects with a new hash are stored: after one edit to README.md that is 3 (the file, the tree, the commit) and the other 2 files are reused. Commit again with no edit and the tree is reused too.')));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['done', 'same hash as the last commit: already stored'], ['active', 'new hash: a new object']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    commit();
    render('This is commit <b>' + head + '</b>: 5 objects, each named by a hash of its own bytes (shortened here to 8 hex digits). Edit a file and watch which names change.');
  });

  /* ------------------------------------------------------------------
     5. Adding one server: how many keys change owner?
     ------------------------------------------------------------------ */
  DSA.viz('p25-ring', function (body, k) {
    style();
    var n = 4, V = 100, SHOW = 40, BIG = 10000;
    var svg = k.s('svg', { viewBox: '0 0 440 162', role: 'img', 'aria-label': 'which of 40 sample keys change server' });
    var capA = k.s('text', { x: 10, y: 13, class: 'p25-cap' }), capB = k.s('text', { x: 10, y: 95, class: 'p25-cap' });
    svg.appendChild(capA); svg.appendChild(capB);
    function mkRow(y0) {
      var a = [];
      for (var i = 0; i < SHOW; i++) {
        var x = 10 + (i % 20) * 21, y = y0 + Math.floor(i / 20) * 26, t = k.s('text', { x: x + 9.5, y: y + 11, style: { fontSize: '12px' } });
        var g = k.s('g', { class: 'g-node' }, k.s('rect', { x: x, y: y, width: 19, height: 22, rx: 5 }), t);
        svg.appendChild(g); a.push({ g: g, t: t });
      }
      return a;
    }
    var rowA = mkRow(20), rowB = mkRow(102);
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));

    function ring(servers) {
      var pts = [];
      for (var s = 0; s < servers; s++) for (var i = 0; i < V; i++) pts.push([h32('server-' + s + '#' + i), s]);
      return pts.sort(function (a, b) { return a[0] - b[0]; });
    }
    /* first point at or after h, wrapping to the start: TreeMap.ceilingEntry, then firstEntry */
    function owner(pts, h) {
      var lo = 0, hi = pts.length;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (pts[mid][0] >= h) hi = mid; else lo = mid + 1; }
      return pts[lo === pts.length ? 0 : lo][1];
    }
    function render() {
      var r1 = ring(n), r2 = ring(n + 1), movedMod = 0, movedRing = 0, share = new Array(n + 1).fill(0);
      for (var i = 0; i < BIG; i++) {
        var h = h32('user:' + i, 7), m1 = h % n, m2 = h % (n + 1), o1 = owner(r1, h), o2 = owner(r2, h);
        if (m1 !== m2) movedMod++;
        if (o1 !== o2) movedRing++;
        share[o2]++;
        if (i < SHOW) {
          rowA[i].t.textContent = m2 + 1; rowA[i].g.setAttribute('class', 'g-node' + (m1 !== m2 ? ' s-bad' : ''));
          rowB[i].t.textContent = o2 + 1; rowB[i].g.setAttribute('class', 'g-node' + (o1 !== o2 ? ' s-bad' : ''));
        }
      }
      var top = Math.max.apply(null, share) / BIG, fair = 1 / (n + 1);
      capA.textContent = 'hash mod n: owner of 40 keys after server ' + (n + 1) + ' joins';
      capB.textContent = 'hash ring: owner of the same 40 keys';
      vars.set({ 'moved with hash mod n': pct(movedMod / BIG), 'moved with the ring': pct(movedRing / BIG), 'least possible, 1/(n+1)': pct(fair), 'busiest server on the ring': pct(top) + ' (fair share ' + pct(fair) + ')' });
      out.firstChild.innerHTML = 'Going from <b>' + n + '</b> to <b>' + (n + 1) + '</b> servers, measured on 10,000 keys. With <code>hash % n</code>, ' + pct(movedMod / BIG) +
        ' of the keys now belong to a different server, so most of a cache would go cold at once. On the ring, ' + pct(movedRing / BIG) + ' move, and they all move to the new server. ' +
        (V < 10 ? 'With only ' + plural(V, 'point') + ' per server the arcs are uneven: the busiest server holds ' + pct(top) + ' of the keys. Raise the points per server to even it out.'
                : 'With ' + V + ' points per server the busiest one holds ' + pct(top) + ', close to the fair share of ' + pct(fair) + '.');
    }
    body.appendChild(k.tools(
      k.slider({ label: 'servers before the change', name: 'Servers before the change', min: 2, max: 9, value: n, width: 170,
        help: 'How many servers there are before one more joins. With <code>hash % n</code> about n out of n + 1 keys move (80% going from 4 to 5), because almost every remainder changes. On the ring only about 1 in n + 1 moves: just the keys the new server takes over.', on: function (v) { n = v; render(); } }),
      k.slider({ label: 'ring points per server', name: 'Ring points per server', min: 1, max: 200, value: V, width: 170,
        help: 'How many places each server takes on the ring. With 1 point the arcs between servers have random lengths, so one server can hold far more than its share. With 100 or more, the many small arcs average out and the busiest server sits close to the fair share.', on: function (v) { V = v; render(); } })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['', 'key stayed on its server (number = owner)'], ['bad', 'key moved to a different server']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     6. Route search on a city grid: Dijkstra against A*, same priority queue,
        different priority. Click cells to add slow roads and walls.
     ------------------------------------------------------------------ */
  DSA.viz('p25-route', function (body, k) {
    var R = 6, C = 8, S = [2, 0], G = [3, 7], COLS = 'ABCDEFGH';
    var START = [
      '........',
      '...#....',
      '...#.~~.',
      '...#.~~.',
      '........',
      '..~~~...'];
    var cell, algo = 'astar';
    function load() { cell = START.map(function (row) { return row.split(''); }); }
    load();
    function nm(r, c) { return COLS[c] + (r + 1); }
    function cost(r, c) { return cell[r][c] === '~' ? 3 : 1; }
    function hman(r, c) { return Math.abs(r - G[0]) + Math.abs(c - G[1]); }

    /* One search. Lazy-deletion priority queue, exactly as in a Java PriorityQueue-based Dijkstra. */
    function run(kind, record) {
      var useH = kind === 'astar', dist = {}, prev = {}, done = {}, pq = [], frames = [], pops = 0;
      function key(r, c) { return r * C + c; }
      function prio(e) { return e.g + (useH ? hman(e.r, e.c) : 0); }
      function better(a, b) { var fa = prio(a), fb = prio(b); return fa !== fb ? fa < fb : a.g !== b.g ? a.g > b.g : a.id < b.id; }
      function frontierSet() { var f = {}; pq.forEach(function (e) { if (!done[key(e.r, e.c)] && dist[key(e.r, e.c)] === e.g) f[key(e.r, e.c)] = 1; }); return f; }
      function snap(cur, note, path) { if (record) frames.push({ cur: cur, done: k.clone(done), front: frontierSet(), dist: k.clone(dist), path: path || null, pops: pops, note: note }); }
      dist[key(S[0], S[1])] = 0; pq.push({ r: S[0], c: S[1], g: 0, id: 0 });
      var idc = 1;
      snap(-1, (useH ? '<b>A*</b>' : '<b>Dijkstra</b>') + ' starts at <b>' + nm(S[0], S[1]) + '</b> with cost 0. The goal is <b>' + nm(G[0], G[1]) + '</b>. ' +
        (useH ? 'The queue is ordered by cost so far <i>plus</i> a guess of what is left: the number of blocks to the goal, ignoring walls.' : 'The queue is ordered by cost so far and nothing else, so the search spreads out evenly in every direction.'));
      while (pq.length) {
        var bi = 0; for (var i = 1; i < pq.length; i++) if (better(pq[i], pq[bi])) bi = i;
        var e = pq.splice(bi, 1)[0], kk = key(e.r, e.c);
        if (done[kk] || e.g > dist[kk]) continue;   /* stale entry: a cheaper way was found later */
        done[kk] = 1; pops++;
        if (e.r === G[0] && e.c === G[1]) {
          var path = [], at = kk; while (at != null) { path.push(at); at = prev[at]; }
          snap(kk, '<b>' + nm(e.r, e.c) + ' is the goal</b>, reached with cost ' + e.g + '. It came off the queue, so no cheaper route exists. Follow the "came from" links back to the start to get the route.', path);
          return { frames: frames, pops: pops, cost: e.g, found: true };
        }
        var added = [];
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
          var r = e.r + d[0], c = e.c + d[1];
          if (r < 0 || r >= R || c < 0 || c >= C || cell[r][c] === '#') return;
          var nk = key(r, c), ng = e.g + cost(r, c);
          if (done[nk] || (dist[nk] != null && dist[nk] <= ng)) return;
          dist[nk] = ng; prev[nk] = kk; pq.push({ r: r, c: c, g: ng, id: idc++ });
          added.push(nm(r, c) + ' (' + ng + ')');
        });
        snap(kk, 'Take <b>' + nm(e.r, e.c) + '</b> from the queue: cost so far ' + e.g + (useH ? ', guess ' + hman(e.r, e.c) + ' blocks left, priority ' + (e.g + hman(e.r, e.c)) : '') +
          '. It is the lowest priority waiting, so its cost is final. ' + (added.length ? 'New or cheaper neighbours go into the queue: ' + added.join(', ') + '.' : 'No neighbour gets a cheaper cost from here.'));
      }
      snap(-1, 'The queue is empty and the goal was never reached: walls cut it off. Click a wall to open it.');
      return { frames: frames, pops: pops, cost: null, found: false };
    }

    var grid = k.grid({ rows: R, cols: C, rowHead: ['1', '2', '3', '4', '5', '6'], colHead: COLS.split(''), cls: 'wall' });
    var vars = k.vars();
    var other = { pops: 0 };
    function draw(fr) {
      var onPath = {}; (fr.path || []).forEach(function (x) { onPath[x] = 1; });
      grid.set({
        v: function (r, c) {
          var kk = r * C + c;
          if (r === S[0] && c === S[1]) return 'S';
          if (r === G[0] && c === G[1]) return 'G';
          if (cell[r][c] === '#') return '';
          if (fr.done[kk] || fr.front[kk]) return fr.dist[kk];
          return cell[r][c] === '~' ? '3' : '';
        },
        cls: function (r, c) {
          var kk = r * C + c;
          if (cell[r][c] === '#') return 'wall';
          if (onPath[kk]) return 'path';
          if (kk === fr.cur) return 'active';
          if (fr.done[kk]) return 'done';
          if (fr.front[kk]) return 'frontier';
          return null;
        }
      });
      vars.set({ 'cells taken from the queue': fr.pops, 'waiting in the queue': Object.keys(fr.front).length, 'the other algorithm needs': other.pops + ' cells' });
    }
    function rebuild() {
      var me = run(algo, true), them = run(algo === 'astar' ? 'dijkstra' : 'astar', false);
      other = them;
      var fr = me.frames;
      if (me.found) {
        var last = fr[fr.length - 1];
        last.note += ' Route cost <b>' + me.cost + '</b>. ' + (algo === 'astar' ? 'A*' : 'Dijkstra') + ' took <b>' + me.pops + '</b> cells off the queue; ' +
          (algo === 'astar' ? 'Dijkstra' : 'A*') + ' needs <b>' + them.pops + '</b> for the same route cost.';
      }
      player.set(fr);
    }
    grid.click = function (r, c) {
      if ((r === S[0] && c === S[1]) || (r === G[0] && c === G[1])) return;
      cell[r][c] = cell[r][c] === '.' ? '~' : cell[r][c] === '~' ? '#' : '.';
      rebuild();
    };
    body.appendChild(k.tools(
      k.seg([['dijkstra', 'Dijkstra'], ['astar', 'A* (with a guess)']], algo, function (v) { algo = v; rebuild(); }, { name: 'Algorithm',
        help: '<b>Dijkstra</b> orders the queue by cost so far, so it spreads in every direction. <b>A*</b> adds a guess of the blocks left to the goal, so it leans toward G. Both find the same route cost; compare the "cells taken from the queue" count.' }),
      k.button('Reset', function () { load(); rebuild(); })));
    k.explain('Click a cell', 'Cycles it: open → slow road (cost 3) → wall → open. Walls and slow roads change the route and the counts. A*\'s guess ignores them, yet both always agree on the route cost, because the guess never overestimates: every step costs at least 1.');
    body.appendChild(k.stage(grid.el));
    body.appendChild(k.legend([['active', 'just taken from the queue'], ['done', 'cost is final'], ['frontier', 'waiting in the queue'], ['path', 'the route']]));
    body.appendChild(vars.el);
    var player = k.player({ frames: [{ cur: -1, done: {}, front: {}, dist: {}, pops: 0, note: '' }], draw: draw, interval: 700 });
    rebuild();
  });

  /* ------------------------------------------------------------------
     7. Why a database index is only 3 or 4 levels deep: B+ tree fan-out.
     ------------------------------------------------------------------ */
  DSA.viz('p25-fanout', function (body, k) {
    style();
    var page = 8192, key = 8, exp = 9;   /* 8 KB pages, as in Postgres */
    var KEYS = [[4, 'int (4 B)'], [8, 'bigint (8 B)'], [16, 'uuid (16 B)'], [32, 'text, 32 B']];
    var svg = k.s('svg', { viewBox: '0 0 440 290', role: 'img', 'aria-label': 'levels of a B+ tree index and pages per level' });
    var gLv = k.s('g'); svg.appendChild(gLv);
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function align8(x) { return Math.ceil(x / 8) * 8; }
    function big(n) {
      if (n >= 1e12) return (n / 1e12).toFixed(n >= 1e13 ? 0 : 1).replace(/\.0$/, '') + ' trillion';
      if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + ' billion';
      if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + ' million';
      return Math.round(n).toLocaleString('en-US');
    }
    function render() {
      var rows = Math.pow(10, exp);
      /* Postgres-like layout: 24 B page header + 16 B special space; each entry is an 8 B tuple header
         plus the key, rounded up to 8 B, plus a 4 B line pointer. Leaves are filled to 90%. */
      var entry = align8(8 + key + (key > 16 ? 1 : 0)) + 4, usable = page - 40;
      var fan = Math.floor(usable / entry), leafCap = Math.floor(fan * 0.9);
      var levels = [], n = Math.ceil(rows / leafCap);
      levels.unshift(n);
      while (n > 1) { n = Math.ceil(n / fan); levels.unshift(n); }
      var H = levels.length, bin = Math.ceil(Math.log2(rows + 1));
      gLv.textContent = '';
      levels.forEach(function (cnt, i) {
        var y = 10 + i * 40, leaf = i === H - 1, show = Math.min(cnt, 10);
        gLv.appendChild(k.s('text', { x: 4, y: y + 19, class: 'p25-cap', text: leaf ? 'leaves' : i === 0 ? 'root' : 'level ' + i }));
        for (var j = 0; j < show; j++) {
          gLv.appendChild(k.s('g', { class: 'g-node' + (j === 0 ? ' s-path' : i < 2 ? ' s-done' : '') },
            k.s('rect', { x: 66 + j * 22, y: y + 6, width: 18, height: 20, rx: 4 })));
        }
        gLv.appendChild(k.s('text', { x: 66 + show * 22 + (cnt > show ? 4 : 0), y: y + 21, class: 'p25-out', text: (cnt > show ? '… ' : '') + big(cnt) + (cnt === 1 ? ' page' : ' pages') }));
      });
      var by = 10 + H * 40 + 14, maxW = 300;
      gLv.appendChild(k.s('text', { x: 4, y: by, class: 'p25-cap', text: 'nodes visited to find one row' }));
      [[bin, 'binary tree', ''], [H, 'B+ tree', 's-path']].forEach(function (b, i) {
        var w = Math.max(6, b[0] / Math.max(bin, H) * maxW), y = by + 10 + i * 30;
        gLv.appendChild(k.s('g', { class: 'g-node ' + b[2] }, k.s('rect', { x: 92, y: y, width: w, height: 20, rx: 5 })));
        gLv.appendChild(k.s('text', { x: 4, y: y + 15, class: 'p25-algo', text: b[1] }));
        gLv.appendChild(k.s('text', { x: 98 + w, y: y + 15, class: 'p25-out', text: String(b[0]) }));
      });
      svg.setAttribute('viewBox', '0 0 440 ' + (by + 72));
      vars.set({ 'bytes per entry': entry, 'fan-out (children per page)': fan, 'rows per leaf (90% full)': leafCap, levels: H });
      out.firstChild.innerHTML = (page === 8192 ? 'An ' : 'A ') + page / 1024 + ' KB page holds about <b>' + fan + '</b> entries of ' + entry + ' bytes, so every level multiplies the reach by ' + fan +
        '. ' + big(rows) + ' rows need only <b>' + H + ' levels</b>: one page read per level. A binary tree would need ' + bin + ' levels, and each would be a separate read. ' +
        'The root and the next level (green) are used by every lookup, so they stay in memory, and a lookup costs ' + (H <= 2 ? 'no' : Math.max(0, H - 2) === 1 ? 'one' : String(H - 2)) + ' disk read' + (H - 2 === 1 ? '' : 's') + ' at most.';
    }
    body.appendChild(k.tools(
      k.seg(KEYS, key, function (v) { key = v; render(); }, { name: 'Key type',
        help: 'The size of the indexed column. A bigger key means fewer entries per 8 KB page, so a smaller fan-out: 407 per page for an int or a bigint (both round up to the same 8-byte slot), 291 for a uuid, 156 for 32 bytes of text. At a billion rows that costs at most one extra level.' }),
      k.slider({ label: 'rows in the table:', name: 'Rows in the table', min: 3, max: 12, value: exp, width: 170, fmt: function (v) { return big(Math.pow(10, v)); },
        help: 'How many rows the index covers. Each notch is ten times more rows, yet the B+ tree adds a level only every few notches, because each level multiplies the reach by the fan-out. The binary tree grows by about 3.3 levels per notch.', on: function (v) { exp = v; render(); } })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['path', 'the pages one lookup reads (one per level)'], ['done', 'top levels: hot, kept in memory']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });

  /* ------------------------------------------------------------------
     8. People you may know: two hops of BFS and a count of mutual friends.
     ------------------------------------------------------------------ */
  DSA.viz('p25-pymk', function (body, k) {
    var NODES = [
      { id: 'Ana', x: 60, y: 60 }, { id: 'Ben', x: 170, y: 40 }, { id: 'Cy', x: 120, y: 140 }, { id: 'Dee', x: 40, y: 200 },
      { id: 'Eve', x: 270, y: 90 }, { id: 'Fin', x: 300, y: 30 }, { id: 'Gus', x: 180, y: 220 }, { id: 'Hal', x: 400, y: 120 },
      { id: 'Ivy', x: 300, y: 180 }, { id: 'Jo', x: 400, y: 230 }];
    var EDGES = [['Ana', 'Ben'], ['Ana', 'Cy'], ['Ana', 'Dee'], ['Ben', 'Cy'], ['Ben', 'Eve'], ['Ben', 'Fin'], ['Cy', 'Eve'], ['Cy', 'Gus'],
      ['Dee', 'Gus'], ['Eve', 'Ivy'], ['Fin', 'Hal'], ['Fin', 'Eve'], ['Gus', 'Ivy'], ['Hal', 'Jo'], ['Ivy', 'Jo'], ['Dee', 'Cy']];
    var adj = {}; NODES.forEach(function (n) { adj[n.id] = []; });
    EDGES.forEach(function (e) { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    Object.keys(adj).forEach(function (a) { adj[a].sort(); });
    var me = 'Ana';
    var g = k.graph({ w: 440, h: 260, nodes: NODES, edges: EDGES, r: 19, label: 'a friend graph' });
    var vars = k.vars();
    function build() {
      var fr = [], friends = adj[me], isF = {}, mutual = {}, order = [];
      friends.forEach(function (f) { isF[f] = 1; });
      function snap(note, focus, edges, top) {
        var node = {}, edge = {}, badge = {};
        NODES.forEach(function (n) { node[n.id] = n.id === me ? 'active' : isF[n.id] ? 'done' : mutual[n.id] ? 'frontier' : 'dim'; });
        if (focus) node[focus] = 'compare';
        (top || []).forEach(function (t) { node[t] = 'path'; });
        (edges || []).forEach(function (e) { edge[e] = 'compare'; });
        friends.forEach(function (f) { edge[me + '-' + f] = 'done'; });
        Object.keys(mutual).forEach(function (x) { badge[x] = mutual[x] + ' mutual'; });
        fr.push({ node: node, edge: edge, badge: badge, note: note, mutual: k.clone(mutual), top: top || [] });
      }
      fr.push({ node: (function () { var o = {}; o[me] = 'active'; return o; })(), edge: {}, badge: {}, mutual: {}, top: [],
        note: 'You are <b>' + me + '</b>. Goal: suggest people ' + me + ' is not friends with yet, best first. The search starts at ' + me + ' and goes out two hops, no further.' });
      snap('<b>Hop 1.</b> ' + me + '\'s friends are ' + friends.join(', ') + '. They are already friends, so none of them is a suggestion. Each one is a doorway to hop 2.');
      friends.forEach(function (f) {
        var got = [];
        adj[f].forEach(function (x) {
          if (x === me || isF[x]) return;
          if (!mutual[x]) order.push(x);
          mutual[x] = (mutual[x] || 0) + 1; got.push(x);
        });
        snap('<b>Hop 2 through ' + f + '.</b> ' + f + '\'s friends: ' + adj[f].join(', ') + '. ' +
          (got.length ? 'Skip ' + me + ' and people already in the friend list. Add 1 to the mutual-friend count of ' + got.join(', ') + '.' : 'All of them are ' + me + ' or ' + me + '\'s friends already, so nothing is counted.'),
          f, adj[f].map(function (x) { return f + '-' + x; }));
      });
      var ranked = order.slice().sort(function (a, b) { return mutual[b] - mutual[a] || (a < b ? -1 : 1); });
      var top = ranked.slice(0, 2);
      snap(ranked.length ? '<b>Rank by mutual friends.</b> ' + ranked.map(function (x) { return x + ' ' + mutual[x]; }).join(', ') + '. Suggest <b>' + top.join(' and ') + '</b>. ' +
        'Everyone more than two hops away was never touched: that is why the search stops at hop 2.' : 'Nobody is two hops away, so there is nothing to suggest.', null, null, top);
      return fr;
    }
    function draw(f) { g.set({ node: f.node, edge: f.edge, badge: f.badge }); vars.set({ you: me, 'mutual-friend counts': Object.keys(f.mutual).length ? Object.keys(f.mutual).map(function (x) { return x + ' ' + f.mutual[x]; }).join(', ') : '(none yet)' }); }
    g.onNode(function (id) { me = id; player.set(build()); });
    k.explain('Click a person', 'Makes that person "you" and restarts the search from them. The suggestions are always people exactly two hops away who are not already friends, ranked by how many friends you share.');
    body.appendChild(k.stage(g.el));
    body.appendChild(k.legend([['active', 'you'], ['done', 'friends (hop 1)'], ['compare', 'friend being expanded'], ['frontier', 'friend of a friend'], ['path', 'suggested']]));
    body.appendChild(vars.el);
    var player = k.player({ frames: build(), draw: draw, interval: 1800 });
  });

  /* ------------------------------------------------------------------
     9. Kafka: a key picks a partition; order holds inside a partition only.
     ------------------------------------------------------------------ */
  DSA.viz('p25-kafka', function (body, k) {
    style();
    var keys = ['ana', 'ben', 'ana', 'cy', 'ben', 'ana', 'dee', 'cy', 'eli', 'ana'], P = 3, CONS = 2, lastP = 3;
    var svg = k.s('svg', { viewBox: '0 0 440 200', role: 'img', 'aria-label': 'events placed into partitions by key' });
    var vars = k.vars();
    var out = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
    function part(key, n) { return h32(key, 3) % n; }
    function render(changedP) {
      svg.textContent = '';
      var lanes = []; for (var p = 0; p < P; p++) lanes.push([]);
      keys.forEach(function (key, i) { lanes[part(key, P)].push({ key: key, n: i + 1 }); });
      /* range assignment: partitions in order, split as evenly as possible across the consumers */
      var owner = [], per = Math.floor(P / CONS), extra = P % CONS, at = 0;
      for (var c = 0; c < CONS; c++) { var take = per + (c < extra ? 1 : 0); for (var t = 0; t < take; t++) owner[at++] = c; }
      var y0 = 8, LH = 52;
      lanes.forEach(function (lane, p) {
        var y = y0 + p * LH;
        svg.appendChild(k.s('text', { x: 4, y: y + 20, class: 'p25-out', text: 'p' + p }));
        svg.appendChild(k.s('text', { x: 4, y: y + 36, class: 'p25-algo', text: 'c' + (owner[p] + 1) }));
        svg.appendChild(k.s('path', { class: 'g-edge', d: 'M30,' + (y + 44) + ' H436' }));
        lane.forEach(function (ev, j) {
          var x = 32 + j * 34;
          svg.appendChild(k.s('g', { class: 'g-node' + (ev.key === keys[0] ? ' s-active' : '') },
            k.s('rect', { x: x, y: y + 4, width: 31, height: 24, rx: 5 }),
            k.s('text', { x: x + 15.5, y: y + 16, text: ev.key, style: { fontSize: '12px' } })));
          svg.appendChild(k.s('text', { x: x + 15.5, y: y + 41, class: 'p25-algo', 'text-anchor': 'middle', text: 'e' + ev.n }));
        });
      });
      var cy = y0 + P * LH + 14, idle = [];
      for (var c2 = 0; c2 < CONS; c2++) if (owner.indexOf(c2) === -1) idle.push('c' + (c2 + 1));
      svg.appendChild(k.s('text', { x: 4, y: cy, class: 'p25-cap', text: idle.length ? 'idle consumers (no partition left): ' + idle.join(', ') : 'every consumer has at least one partition' }));
      svg.setAttribute('viewBox', '0 0 440 ' + (cy + 8));
      var first = keys[0], mine = [];
      keys.forEach(function (key, i) { if (key === first) mine.push('e' + (i + 1)); });
      var distinct = keys.filter(function (x, i) { return keys.indexOf(x) === i; });
      var moved = changedP ? distinct.filter(function (x) { return part(x, P) !== part(x, changedP); }) : [];
      var chips = { events: keys.length, partitions: P, consumers: CONS }; chips['partition of "' + first + '"'] = 'p' + part(first, P); vars.set(chips);
      out.firstChild.innerHTML = 'Each event goes to partition <code>hash(key) % ' + P + '</code>. All ' + plural(mine.length, 'event') + ' for <b>' + k.esc(first) + '</b> (' + mine.join(', ') +
        ') sit in <b>p' + part(first, P) + '</b>, in the order they were sent, so one consumer sees them in order. Events in different partitions have no order between them. ' +
        (idle.length ? 'There are more consumers than partitions, so ' + idle.join(', ') + ' get' + (idle.length === 1 ? 's' : '') + ' nothing: partitions cap how far a consumer group can scale. ' : '') +
        (changedP ? 'You changed the partition count from ' + changedP + ' to ' + P + ': ' + (moved.length ? plural(moved.length, 'key') + ' (' + moved.map(k.esc).join(', ') + ') now map to a different partition, so new events for them land apart from their old ones and per-key order across the change is lost.' : 'by luck no key moved this time, but in general most keys do.') : '');
    }
    var field = k.input({ label: 'event keys, in send order', name: 'Event keys', value: keys.join(' '), width: 230,
      help: 'Up to 12 keys of 1 to 3 letters, such as user names. Events with the same key always land in the same partition, in send order. The events for the first key are highlighted, so you can follow them.', on: function (v) {
      var ts = String(v).toLowerCase().split(/[\s,]+/).filter(Boolean), good = ts.length >= 1 && ts.length <= 12 && ts.every(function (t) { return /^[a-z0-9]{1,3}$/.test(t); });
      field.bad(!good); if (good) { keys = ts; render(); }
    } });
    body.appendChild(k.tools(field,
      k.seg([[2, '2 partitions'], [3, '3'], [4, '4']], P, function (v) { lastP = P; P = v; render(lastP); }, { name: 'Partitions',
        help: 'How many lanes the topic has. Change it and <code>hash(key) % partitions</code> changes, so some keys move to another lane: their new events no longer queue behind their old ones. The note lists which keys moved.' }),
      k.slider({ label: 'consumers in the group:', name: 'Consumers in the group', min: 1, max: 5, value: CONS, width: 140,
        help: 'How many readers share the topic. Each partition goes to exactly one consumer, so with more consumers than partitions the extra ones sit idle (shown under the lanes). Partitions cap how far the group can scale.', on: function (v) { CONS = v; render(); } })));
    body.appendChild(k.stage(svg));
    body.appendChild(k.legend([['active', 'events with the same key as the first event'], ['', 'other events (e = send order)']]));
    body.appendChild(vars.el);
    body.appendChild(out);
    render();
  });
})();
