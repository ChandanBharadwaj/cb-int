/* Widgets for pages/26-lru-cache.html
   p26-classes   the class diagram of the cache library (k.classDiagram); tap a class for its job
   p26-play      a cache playground: capacity, LRU or LFU, get or put, keys A to F; shows the map,
                 the recency list or the use-count buckets, hits and misses, and which key is
                 evicted and why. Changing the policy or the capacity replays the same requests.
   p26-flows     three key flows as a sequence diagram (k.sequence + k.player): a hit; a miss that
                 loads, evicts and tells the listener; a read of an expired entry
   p26-ttl       a TTL timeline with a clock slider: five entries with their own TTLs, reads you add,
                 lazy expiry on read only, or lazy plus a sweep every 15 seconds
   p26-states    the life of one entry (k.stateMachine + k.stateButtons): Loading, Present, Expired, Gone
   p26-stampede  100 requests miss one key at once: naive (every miss loads) against one future per
                 key (one load, everyone waits for it), played in 25 ms steps
   p26-ext       the class diagram with "what changes?" for five extensions
   The rules match code/26-lru-cache/LocalCache.java and code-py/26-lru-cache/local_cache.py:
   evict before inserting a new key, LFU ties go to the key that reached the count first, an entry
   is expired at exactly its deadline, and a put on an existing key counts as a use. */

(function () {
  if (document.getElementById('p26-style')) return;
  var st = document.createElement('style');
  st.id = 'p26-style';
  st.textContent =
    '.p26-sub{font:700 .72rem var(--sans);text-transform:uppercase;letter-spacing:.05em;color:var(--text-soft);margin:10px 0 4px}' +
    '.p26-sub code{text-transform:none;font-size:.8rem}' +
    '.p26-keys{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;width:100%}' +
    '.p26-keys button{border:1.5px solid var(--border-strong);background:var(--bg-inset);color:var(--text);border-radius:9px;padding:6px 0;font:700 .9rem var(--mono);cursor:pointer;min-width:0}' +
    '.p26-keys button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}' +
    '.p26-map{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-height:1.9em;font:600 .82rem var(--mono)}' +
    '.p26-map span{border:1.5px solid var(--l,var(--border-strong));background:color-mix(in srgb,var(--f,var(--bg-inset)) 18%,var(--bg-inset));border-radius:7px;padding:1px 7px}' +
    '.p26-map em{font-style:normal;color:var(--text-soft);font-family:var(--sans);font-weight:600}' +
    /* svg pieces */
    '.p26-node{fill:color-mix(in srgb,var(--f,var(--v-idle)) 22%,var(--bg-card));stroke:var(--l,var(--border-strong));stroke-width:1.8}' +
    '.p26-node.ghost{stroke-dasharray:5 3;fill:var(--bg-inset)}' +
    '.p26-k{fill:var(--text);font:800 19px var(--mono)}' +
    '.p26-v{fill:var(--text-soft);font:600 14px var(--mono)}' +
    '.p26-lbl{fill:var(--text-soft);font:700 14px var(--sans)}' +
    '.p26-lblb{fill:var(--text);font:700 15px var(--sans)}' +
    '.p26-arrow{stroke:var(--text-soft);stroke-width:1.5;fill:none}' +
    '.p26-head{fill:var(--text-soft)}' +
    '.p26-tag{font:700 14px var(--sans);fill:var(--l,var(--text-soft))}' +
    /* ttl */
    '.p26-axis{stroke:var(--border-strong);stroke-width:1.5}' +
    '.p26-tick{fill:var(--text-soft);font:600 12px var(--sans)}' +
    '.p26-live{fill:color-mix(in srgb,var(--v-active) 30%,var(--bg-card));stroke:var(--v-active);stroke-width:1.5}' +
    '.p26-dead{fill:url(#p26-hatch);stroke:var(--v-bad);stroke-width:1.5;stroke-dasharray:4 2}' +
    '.p26-hatchl{stroke:color-mix(in srgb,var(--v-bad) 55%,transparent);stroke-width:2}' +
    '.p26-now{stroke:var(--accent);stroke-width:2.5}' +
    '.p26-sweep{stroke:var(--v-compare);stroke-width:1.6;stroke-dasharray:3 3}' +
    '.p26-sweepl{fill:var(--text-soft);font:700 11.5px var(--sans)}' +
    '.p26-dot{stroke:var(--bg-card);stroke-width:1.5;fill:var(--l,var(--text))}' +
    '.p26-row{fill:var(--text);font:800 13px var(--mono)}' +
    '.p26-ttlt{fill:var(--text-soft);font:600 11.5px var(--sans)}' +
    /* stampede */
    '.p26-req{fill:var(--bg-inset);stroke:var(--border);stroke-width:1}' +
    '.p26-req.s-active,.p26-req.s-frontier,.p26-req.s-done,.p26-req.s-path{fill:var(--f);stroke:var(--l)}' +
    '.p26-db{fill:color-mix(in srgb,var(--v-compare) calc(var(--load,0) * 1%),var(--bg-card));stroke:var(--v-compare);stroke-width:2}' +
    '.p26-dbt{fill:var(--text);font:800 26px var(--sans)}' +
    '.p26-dbs{fill:var(--text-soft);font:700 12px var(--sans)}' +
    '.p26-log{margin:6px 0 0;padding-left:1.2em;font-size:.88rem;line-height:1.5}' +
    '.p26-log li.future{color:var(--text-soft);opacity:.6}';
  document.head.appendChild(st);
})();

function p26Note(k) {
  var note = k.h('div', { class: 'viz-note', 'aria-live': 'polite' }, k.h('div'));
  note.say = function (html) { note.firstChild.innerHTML = html; };
  return note;
}
function p26Text(k, svg, cls, x, y, s, anchor) {
  var t = k.s('text', { class: cls, x: x, y: y, 'text-anchor': anchor || 'middle' });
  t.textContent = s; svg.appendChild(t); return t;
}

/* ================= class diagrams ================= */
var P26_ROLE = {
  Cache: ['Cache&lt;K, V&gt;', 'The <b>interface</b> application code sees: <code>getIfPresent</code>, <code>get(key, loader)</code>, <code>put</code>, <code>invalidate</code>, <code>size</code>, <code>cleanUp</code> and <code>stats</code>. Callers never name the implementation, so a striped or a remote cache can stand in without changing them.', ['Local', 'Stats']],
  Local: ['LocalCache', 'The implementation. It owns a hash map from key to <b>Entry</b> and one <b>EvictionPolicy</b>, both guarded by one lock. It asks the <b>ExpiryPolicy</b> how long a new value lives and the <b>Clock</b> what time it is. Loads run outside the lock, one per key. Removals are collected under the lock and told to the <b>RemovalListener</b> after it is released.', ['Cache', 'Entry', 'Evict', 'Exp', 'Clock', 'Listen', 'Loader']],
  Entry: ['Entry&lt;V&gt;', 'A <b>record</b>: the value and <code>expiresAt</code>, the time after which it is not served. An entry has no "expired" flag: expired means <code>now &gt;= expiresAt</code>, worked out on each read.', ['Local']],
  Stats: ['CacheStats', 'A <b>record</b> snapshot of the counters: hits, misses, loads, load failures, evictions, expirations, and <code>hitRate()</code>. The counters are <code>LongAdder</code>s, cheap to bump from many threads.', ['Cache']],
  Evict: ['EvictionPolicy&lt;K&gt;', 'A <b>strategy</b> that decides which key goes when the cache is full. It hears about every insert, access and removal, and answers <code>victim()</code>. It tracks keys only; it never sees a value. All its methods run under the cache\'s lock, so it needs no locking of its own.', ['Local', 'Lru', 'Lfu', 'Fifo']],
  Lru: ['LruPolicy', 'Least recently used. A <code>LinkedHashSet</code> in use order: an access removes the key and adds it again at the newest end, both O(1). The victim is the first key. (DSA page 24 builds the same list by hand.)', ['Evict']],
  Lfu: ['LfuPolicy', 'Least frequently used. A count per key, a bucket of keys per count (oldest first) and the lowest count present. An access moves a key up one bucket. The victim is the oldest key in the lowest bucket. (DSA page 31 has the O(1) proof.)', ['Evict']],
  Fifo: ['FifoPolicy', 'First in, first out. Same list as LRU, but an access changes nothing. Cheap and fair, and blind to popularity.', ['Evict']],
  Exp: ['ExpiryPolicy&lt;K, V&gt;', 'A <b>strategy</b> for "how long may this value be served?". <code>afterWrite(10 min)</code> gives every entry the same TTL; a lambda can give each key its own, such as 60 seconds for one-time codes.', ['Local']],
  Clock: ['Clock', 'Where "now" comes from. Production passes a monotonic clock (<code>System.nanoTime</code>), which never jumps back when the wall clock is changed. Tests pass a <code>FakeClock</code> and move it forward by hand, so a 10-minute TTL is tested in a millisecond.', ['Local']],
  Listen: ['RemovalListener', 'The <b>observer</b>: told about every removal with its cause: EXPLICIT (invalidate), REPLACED (put over a value), EXPIRED, SIZE (evicted). Called after the lock is released, so a slow listener cannot stall the cache.', ['Local']],
  Loader: ['CacheLoader', 'How to fetch a missing value: usually a database or service call. <code>get(key, loader)</code> calls it on a miss, at most once per key at a time; everyone else who misses that key waits for the same result.', ['Local']]
};

function p26CoreClasses() {
  return [
    { id: 'Cache', name: 'Cache', kind: 'interface', methods: ['+ get(key)', '+ put(k, v)', '+ stats()'], x: 200, y: 50 },
    { id: 'Loader', name: 'CacheLoader', kind: 'interface', methods: ['+ load(k): V'], x: 75, y: 190 },
    { id: 'Local', name: 'LocalCache', fields: ['- map: K → Entry', '- lock'], x: 220, y: 190 },
    { id: 'Entry', name: 'Entry', kind: 'record', fields: ['- value', '- expiresAt'], x: 375, y: 190 },
    { id: 'Evict', name: 'EvictionPolicy', kind: 'interface', methods: ['+ onAccess(k)', '+ victim(): K'], x: 215, y: 345 },
    { id: 'Exp', name: 'ExpiryPolicy', kind: 'interface', methods: ['+ ttl(k, v)'], x: 370, y: 295 }
  ];
}
function p26CoreRelations() {
  return [
    { from: 'Local', to: 'Cache', type: 'implements' },
    { from: 'Local', to: 'Loader', type: 'dependency' },
    { from: 'Local', to: 'Entry', type: 'composition', toMult: '*' },
    { from: 'Local', to: 'Exp', type: 'association', directed: true },
    { from: 'Local', to: 'Evict', type: 'association', directed: true }
  ];
}

DSA.viz('p26-classes', function (body, k) {
  var classes = p26CoreClasses().concat([
    { id: 'Stats', name: 'CacheStats', kind: 'record', fields: ['- hits, misses'], x: 62, y: 50 },
    { id: 'Listen', name: 'RemovalListener', kind: 'interface', methods: ['+ onRemoval(k, cause)'], x: 360, y: 50 },
    { id: 'Clock', name: 'Clock', kind: 'interface', methods: ['+ millis()'], x: 70, y: 295 },
    { id: 'Lru', name: 'LruPolicy', x: 95, y: 465 },
    { id: 'Lfu', name: 'LfuPolicy', x: 220, y: 515 },
    { id: 'Fifo', name: 'FifoPolicy', x: 345, y: 465 }
  ]);
  var rels = p26CoreRelations().concat([
    { from: 'Cache', to: 'Stats', type: 'dependency' },
    { from: 'Local', to: 'Listen', type: 'association', directed: true },
    { from: 'Local', to: 'Clock', type: 'association', directed: true },
    { from: 'Lru', to: 'Evict', type: 'implements' },
    { from: 'Lfu', to: 'Evict', type: 'implements' },
    { from: 'Fifo', to: 'Evict', type: 'implements' }
  ]);
  var cd = k.classDiagram({ label: 'cache library classes', classes: classes, relations: rels, maxBox: 210 });
  var note = p26Note(k);
  cd.onClass(function (id) {
    var r = P26_ROLE[id], m = {};
    Object.keys(P26_ROLE).forEach(function (x) { m[x] = 'dim'; });
    r[2].forEach(function (x) { m[x] = 'compare'; });
    m[id] = 'active';
    cd.set(m);
    note.say('<b>' + r[0] + '.</b> ' + r[1]);
  });
  k.explain('Tap a class', 'Lights up that class and the classes it works with most, and the caption says what the class is responsible for. On a phone the boxes show names only; the members are in the caption and on hover.', null);
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'the class you tapped'], ['compare', 'works with it'], ['dim', 'other classes']]));
  body.appendChild(note);
  cd.set({});
  note.say('Twelve classes. <b>LocalCache</b> implements the <b>Cache</b> interface and owns its <b>Entries</b> (filled diamond). It is built with an <b>EvictionPolicy</b> strategy (LRU, LFU or FIFO), an <b>ExpiryPolicy</b>, a <b>Clock</b> and a <b>RemovalListener</b>. A <b>CacheLoader</b> is passed to <code>get</code> (dashed arrow: used, not kept). Tap a class.');
});

DSA.viz('p26-ext', function (body, k) {
  var classes = p26CoreClasses().concat([
    { id: 'Two', name: 'TwoLevelCache', fields: ['- near: LocalCache', '- far: RemoteCache'], x: 95, y: -150 },
    { id: 'Rem', name: 'RemoteCache', fields: ['- client'], x: 330, y: -150 },
    { id: 'Wei', name: 'Weigher', kind: 'interface', methods: ['+ weigh(k, v)'], x: 65, y: -20 },
    { id: 'Ex', name: 'Executor', kind: 'interface', methods: ['+ execute(task)'], x: 370, y: -20 },
    { id: 'Wr', name: 'CacheWriter', kind: 'interface', methods: ['+ write(k, v)', '+ delete(k)'], x: 65, y: 430 },
    { id: 'Lfu', name: 'LfuPolicy', x: 190, y: 480 },
    { id: 'Lru', name: 'LruPolicy', x: 345, y: 450 }
  ]);
  var rels = p26CoreRelations().concat([
    { from: 'Two', to: 'Cache', type: 'implements' },
    { from: 'Rem', to: 'Cache', type: 'implements' },
    { from: 'Local', to: 'Wei', type: 'association', directed: true },
    { from: 'Local', to: 'Ex', type: 'association', directed: true },
    { from: 'Local', to: 'Wr', type: 'association', directed: true },
    { from: 'Lfu', to: 'Evict', type: 'implements' },
    { from: 'Lru', to: 'Evict', type: 'implements' }
  ]);
  var cd = k.classDiagram({ label: 'cache library classes with extensions', classes: classes, relations: rels, maxBox: 210 });
  var CORE = ['Cache', 'Loader', 'Local', 'Entry', 'Exp', 'Evict', 'Lru'], EXT = ['Lfu', 'Wei', 'Ex', 'Wr', 'Two', 'Rem'];
  var CASES = {
    now: { changed: [], added: [], say: 'The core of the library with LRU. Pick an extension: purple boxes must change, green boxes are new, faded boxes stay as they are. Fewer purple boxes means a cheaper feature. Statistics, the clock and the listener are left out here, because no extension changes them.' },
    lfu: { changed: [], added: ['Lfu'], say: '<b>Switch LRU to LFU.</b> New: <b>LfuPolicy</b>, one more implementation of <b>EvictionPolicy</b>. Changed: no existing class. The only line that differs is in the code that builds the cache: <code>.policy(LfuPolicy::new)</code>. This is what the strategy pattern buys: a new rule is an added class, not an edit.' },
    bytes: { changed: ['Local', 'Entry'], added: ['Wei'], say: '<b>Size by bytes, not by count.</b> New: a <b>Weigher</b> that says how heavy each value is (for example, the length of a byte array). Changed: <b>Entry</b> stores its weight, and <b>LocalCache</b> keeps a running total and evicts <em>while</em> the total is above the limit, which may take several victims for one big value. A value heavier than the whole limit is refused. <b>EvictionPolicy</b> does not change: it still answers "who goes next?".' },
    refresh: { changed: ['Local', 'Entry', 'Loader'], added: ['Ex'], say: '<b>Refresh ahead.</b> New: an <b>Executor</b> (a thread pool) to run reloads in the background. Changed: <b>Entry</b> remembers when it was written; on a hit older than the refresh time, <b>LocalCache</b> returns the current value at once and starts one background reload for that key (the same one-load-per-key rule); <b>CacheLoader</b> may get a <code>reload(key, old)</code> method. Readers of a hot key never wait for a load.' },
    write: { changed: ['Local'], added: ['Wr'], say: '<b>Write-through or write-behind.</b> New: a <b>CacheWriter</b>, which stores a value in the database. Changed: <b>LocalCache</b>.put. Write-through calls the writer first and caches only if it succeeds, so the cache never holds a value the database refused. Write-behind caches at once and puts the write on a queue that a background thread drains in batches: faster, but a crash loses the queued writes.' },
    dist: { changed: [], added: ['Two', 'Rem'], say: '<b>Several servers share one cache.</b> New: a <b>RemoteCache</b> that implements <b>Cache</b> with a client for Redis or memcached, and a <b>TwoLevelCache</b> (a decorator) that asks a small local cache first and the remote one on a miss. Changed: nothing in the core, because callers only know the <b>Cache</b> interface. Invalidation across servers, partitioning and replication are system-design questions: the Design Atlas page on caching takes over from here.' }
  };
  var note = p26Note(k);
  function show(key) {
    var c = CASES[key], m = {};
    CORE.forEach(function (id) { m[id] = key === 'now' ? null : 'dim'; });
    EXT.forEach(function (id) { m[id] = 'gone'; });
    c.changed.forEach(function (id) { m[id] = 'active'; });
    c.added.forEach(function (id) { m[id] = 'done'; });
    cd.set(m);
    note.say(c.say);
  }
  body.appendChild(k.tools(k.seg([['now', 'Today'], ['lfu', 'LRU → LFU'], ['bytes', 'Size by bytes'], ['refresh', 'Refresh ahead'], ['write', 'Write-through'], ['dist', 'Distributed']], 'now', show, {
    name: 'Today / extensions',
    help: 'Picks one extension an interviewer asks for. New classes appear in green, classes whose code must change turn purple, and untouched ones fade, so you can count what the feature costs before writing it.'
  })));
  body.appendChild(k.stage(cd.el));
  body.appendChild(k.legend([['active', 'changes'], ['done', 'new'], ['dim', 'untouched']]));
  body.appendChild(note);
  show('now');
});

/* ================= the playground ================= */
/* The same rules as LocalCache + LruPolicy / LfuPolicy, without expiry. Returns a fresh model. */
function p26Model(policy, cap) {
  var m = { policy: policy, cap: cap, map: {}, order: [], count: {}, buckets: {}, min: 0, hits: 0, misses: 0, loads: 0, evictions: 0, ver: {} };
  function bucket(c) { return m.buckets[c] || (m.buckets[c] = []); }
  function leave(key, c) { var b = m.buckets[c]; b.splice(b.indexOf(key), 1); if (!b.length) delete m.buckets[c]; }
  m.size = function () { return Object.keys(m.map).length; };
  m.access = function (key) {
    if (policy === 'LRU') { m.order.splice(m.order.indexOf(key), 1); m.order.push(key); return; }
    var c = m.count[key]; leave(key, c);
    if (c === m.min && !m.buckets[c]) m.min = c + 1;
    m.count[key] = c + 1; bucket(c + 1).push(key);
  };
  m.insert = function (key) {
    if (policy === 'LRU') { m.order.push(key); return; }
    m.count[key] = 1; bucket(1).push(key); m.min = 1;
  };
  m.victim = function () { return policy === 'LRU' ? m.order[0] : m.buckets[m.min][0]; };
  m.remove = function (key) {
    delete m.map[key];
    if (policy === 'LRU') { m.order.splice(m.order.indexOf(key), 1); return; }
    var c = m.count[key]; delete m.count[key]; leave(key, c);
    if (c === m.min && !m.buckets[c]) { var ks = Object.keys(m.buckets).map(Number); m.min = ks.length ? Math.min.apply(null, ks) : 0; }
  };
  /* op: { op: 'get'|'put', key } → what happened */
  m.run = function (r) {
    var key = r.key, res = { op: r.op, key: key, hit: false, evicted: null, why: '' };
    if (r.op === 'get' && m.map[key] != null) { m.hits++; m.access(key); res.hit = true; res.value = m.map[key]; return res; }
    if (r.op === 'get') { m.misses++; m.loads++; }
    if (r.op === 'put' && m.map[key] != null) { m.ver[key]++; m.map[key] = key.toLowerCase() + m.ver[key]; m.access(key); res.replaced = true; res.value = m.map[key]; return res; }
    if (m.size() >= m.cap) {
      var v = m.victim();
      res.evicted = v;
      res.why = policy === 'LRU' ? v + ' was used longest ago (the oldest end of the list)'
        : v + ' has the lowest use count (' + m.count[v] + ')' + (m.buckets[m.min].length > 1 ? ', and of the keys with that count it got there first' : '');
      m.remove(v); m.evictions++;
    }
    m.ver[key] = (m.ver[key] || 0) + 1;
    m.map[key] = key.toLowerCase() + m.ver[key];
    m.insert(key);
    res.value = m.map[key];
    return res;
  };
  return m;
}

DSA.viz('p26-play', function (body, k) {
  var KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
  var policy = 'LRU', cap = 4, op = 'get', hist = [], m, last = null;
  var svg = k.s('svg', { viewBox: '0 0 440 210', role: 'img', 'aria-label': 'cache contents in eviction order' });
  var mapEl = k.h('div', { class: 'p26-map' });
  var vars = k.vars();
  var note = p26Note(k);
  function replay() {
    m = p26Model(policy, cap); last = null;
    hist.forEach(function (r) { last = m.run(r); });
  }
  function node(x, y, key, st, sub) {
    var g = k.s('g', { class: st ? 's-' + st : '' });
    g.appendChild(k.s('rect', { class: 'p26-node' + (st === 'bad' ? ' ghost' : ''), x: x - 29, y: y - 26, width: 58, height: 52, rx: 9 }));
    p26Text(k, g, 'p26-k', x, y - 1, key);
    p26Text(k, g, 'p26-v', x, y + 18, sub);
    svg.appendChild(g);
  }
  function arrow(x1, x2, y) {
    svg.appendChild(k.s('line', { class: 'p26-arrow', x1: x1, x2: x2 - 6, y1: y, y2: y }));
    svg.appendChild(k.s('path', { class: 'p26-head', d: 'M' + x2 + ',' + y + 'l-7,-4v8z' }));
  }
  function stateOf(key, victim) {
    if (last && key === last.key) return last.hit || last.replaced ? 'active' : 'done';
    if (key === victim) return 'frontier';
    return null;
  }
  function draw() {
    svg.textContent = '';
    var victim = m.size() >= m.cap && m.size() ? m.victim() : null;
    var H;
    if (policy === 'LRU') {
      var step = Math.min(84, 370 / Math.max(1, cap - 1)), x0 = 36;
      p26Text(k, svg, 'p26-lblb', 6, 22, 'Recency list', 'start');
      p26Text(k, svg, 'p26-lbl', 6, 44, 'oldest use (goes next) → newest', 'start');
      for (var i = 0; i < cap; i++) {
        var x = x0 + i * step, key = m.order[i];
        if (key) node(x, 100, key, stateOf(key, victim), m.map[key]);
        else svg.appendChild(k.s('rect', { class: 'p26-node ghost', x: x - 29, y: 74, width: 58, height: 52, rx: 9, opacity: 0.45 }));
        if (i > 0 && key) arrow(x - step + 30, x - 30, 100);
      }
      if (victim) p26Text(k, svg, 'p26-tag', x0 - 29, 148, 'next victim', 'start').setAttribute('class', 'p26-tag s-frontier');
      H = 172;
    } else {
      p26Text(k, svg, 'p26-lblb', 6, 22, 'Keys grouped by use count', 'start');
      p26Text(k, svg, 'p26-lbl', 6, 44, 'lowest count first; oldest first', 'start');
      var counts = Object.keys(m.buckets).map(Number).sort(function (a, b) { return a - b; });
      var y = 92;
      if (!counts.length) { p26Text(k, svg, 'p26-lbl', 6, 92, '(empty)', 'start'); y += 62; }
      counts.forEach(function (c) {
        var nb = m.buckets[c].length, sp = Math.min(76, nb > 1 ? 330 / (nb - 1) : 76);
        p26Text(k, svg, 'p26-lblb', 6, y + 6, '×' + c, 'start');
        m.buckets[c].forEach(function (key, j) {
          var x = 76 + j * sp;
          node(x, y, key, stateOf(key, victim), m.map[key]);
          if (j > 0 && sp > 66) arrow(x - sp + 30, x - 30, y);
        });
        if (c === m.min && victim && nb < 5) p26Text(k, svg, 'p26-tag s-frontier', 76 + (nb - 1) * sp + 36, y + 6, '← min', 'start');
        y += 62;
      });
      H = y - 22;
    }
    if (last && last.evicted) {
      p26Text(k, svg, 'p26-lbl', 6, H + 32, 'evicted', 'start');
      node(110, H + 27, last.evicted, 'bad', 'gone');
      H += 58;
    }
    svg.setAttribute('viewBox', '0 0 440 ' + Math.max(150, H + 4));
    mapEl.innerHTML = '<em>map:</em> ' + (m.size() ? Object.keys(m.map).sort().map(function (key) {
      var st = stateOf(key, victim);
      return '<span' + (st ? ' class="s-' + st + '"' : '') + '>' + key + ' → ' + m.map[key] + (policy === 'LFU' ? ' ×' + m.count[key] : '') + '</span>';
    }).join('') : '<em>empty</em>');
    var total = m.hits + m.misses;
    vars.set({ size: m.size() + ' / ' + cap, hits: m.hits, misses: m.misses, 'hit rate': total ? Math.round(100 * m.hits / total) + '%' : 'n/a', loads: m.loads, evictions: m.evictions });
    var say;
    if (!last) say = hist.length ? '' : 'The cache is empty. Press <b>A B C D</b> to fill it, then <b>A A E C D F</b>. On the last step LRU throws out A, the key used most. Then switch to LFU: the same requests are replayed, and A stays.';
    else {
      var r = last;
      if (r.op === 'get' && r.hit) say = '<b>get(' + r.key + ')</b> hit: ' + r.value + ' comes from memory. ' + (policy === 'LRU' ? r.key + ' moves to the newest end of the list. A read changes the list, which is why an LRU read needs the write lock.' : r.key + '\'s count goes up to ' + m.count[r.key] + ', so it moves up one group.');
      else if (r.op === 'put' && r.replaced) say = '<b>put(' + r.key + ')</b> replaces the value with ' + r.value + '. No eviction: the key was already there. It counts as a use, and the removal listener hears REPLACED.';
      else {
        say = (r.op === 'get' ? '<b>get(' + r.key + ')</b> missed, so the loader fetched ' + r.value + ' from the slow source. ' : '<b>put(' + r.key + ')</b> stores ' + r.value + '. ');
        say += r.evicted ? 'The cache was full (' + cap + '), so before inserting it evicted <b>' + r.evicted + '</b>: ' + r.why + '.' : 'There was room, so nothing was evicted.';
        if (r.evicted && policy === 'LFU') say += ' A new key starts at count 1, the lowest, so evicting first keeps the newcomer from being its own victim.';
      }
      if (hist.length > 1 && replayed) say = 'Replayed your ' + hist.length + ' requests with <b>' + policy + '</b> and capacity ' + cap + '. Last step: ' + say;
    }
    replayed = false;
    note.say(say);
  }
  var replayed = false;
  var polSeg = k.seg([['LRU', 'LRU'], ['LFU', 'LFU']], policy, function (v) { policy = v; replay(); replayed = true; draw(); }, {
    name: 'LRU / LFU',
    help: 'Picks the eviction policy and replays every request so far under it. LRU evicts the key used longest ago; LFU evicts the key used least often. Compare which key each one throws out for the same requests.'
  });
  var opSeg = k.seg([['get', 'get (load on miss)'], ['put', 'put']], op, function (v) { op = v; }, {
    name: 'get / put',
    help: 'Chooses what the key buttons do. get reads the key and, on a miss, loads it from the slow source and stores it. put writes a new value (a1, a2, …): on a new key it may evict; on a key already there it replaces the value and counts as a use.'
  });
  var capS = k.slider({ label: 'Capacity', min: 2, max: 6, value: cap, on: function (v) { cap = v; replay(); replayed = true; draw(); },
    help: 'Sets how many entries fit and replays your requests with the new size. A smaller cache evicts sooner and its hit rate drops.' });
  var keyRow = k.h('div', { class: 'p26-keys' });
  KEYS.forEach(function (key) {
    keyRow.appendChild(k.h('button', { type: 'button', text: key, 'aria-label': 'request key ' + key, onclick: function () {
      var r = { op: op, key: key };
      hist.push(r); last = m.run(r); draw();
    } }));
  });
  k.explain('Key buttons A to F', 'Sends get or put for that key. The picture shows the order the policy keeps (the list for LRU, the count groups for LFU), the key you touched in purple (a hit or a replace) or green (newly stored), the next victim in blue, and an evicted key in red.', keyRow);
  var reset = k.button('Reset', function () { hist = []; replay(); draw(); });
  body.appendChild(k.tools(polSeg, opSeg, reset));
  body.appendChild(k.tools(capS));
  body.appendChild(keyRow);
  body.appendChild(k.stage(svg));
  body.appendChild(k.h('div', { class: 'p26-sub', text: 'The hash map: key → value' + '' }));
  body.appendChild(mapEl);
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.legend([['active', 'hit or replaced'], ['done', 'just stored'], ['frontier', 'next victim'], ['bad', 'evicted']]));
  replay(); draw();
});

/* ================= key flows ================= */
DSA.viz('p26-flows', function (body, k) {
  var ACTORS = [
    { id: 'app', name: 'Application', short: 'App' },
    { id: 'c', name: 'LocalCache', short: 'Cache' },
    { id: 'p', name: 'EvictionPolicy', short: 'Policy' },
    { id: 'l', name: 'CacheLoader', short: 'Loader' },
    { id: 'r', name: 'RemovalListener', short: 'Listener' }
  ];
  var FLOWS = {
    hit: [
      { from: 'app', to: 'c', text: 'get(A, loader)', note: 'The application asks for user A. The cache takes its lock and looks A up in the hash map: O(1).' },
      { from: 'c', to: 'c', text: 'now < expiresAt', kind: 'self', note: 'A is there. The entry\'s deadline is compared with the injected clock: still fresh, so this is a <b>hit</b>.' },
      { from: 'c', to: 'p', text: 'onAccess(A)', note: 'The policy hears about the use. LRU moves A to the newest end of its list; LFU moves A up one count. This is a write, even though the caller only reads.' },
      { from: 'p', to: 'c', text: 'ok', kind: 'return', note: 'O(1) either way. The cache adds 1 to the hit counter and releases the lock.' },
      { from: 'c', to: 'app', text: 'a1', kind: 'return', note: 'The value comes back from memory. The loader was never called.' }
    ],
    miss: [
      { from: 'app', to: 'c', text: 'get(D, loader)', note: 'The cache holds A, B and C (capacity 3, LRU, B used longest ago). The application asks for D.' },
      { from: 'c', to: 'c', text: 'miss, unlock', kind: 'self', note: 'D is not in the map: a <b>miss</b>. The cache counts it and releases the lock <b>before</b> loading, so other keys are served while D loads.' },
      { from: 'c', to: 'c', text: 'future for D', kind: 'self', note: 'It puts a new future for D in the in-flight map with <code>putIfAbsent</code>. It wins, so it is the one loader. A second thread that misses D now finds this future and waits on it.' },
      { from: 'c', to: 'l', text: 'load(D)', note: 'The slow call: a database query of, say, 50 ms. No cache lock is held.' },
      { from: 'l', to: 'c', text: 'd1', kind: 'return', note: 'The loader returns the value. A loader that returns null means "no such user", and nothing is stored.' },
      { from: 'c', to: 'c', text: 'lock; full', kind: 'self', note: 'put(D): lock again. The map holds 3 of 3, so one key must go <b>before</b> D goes in.' },
      { from: 'c', to: 'p', text: 'victim()', note: 'The cache does not decide who goes: it asks the policy.' },
      { from: 'p', to: 'c', text: 'B', kind: 'return', note: 'LRU answers B, the key at the oldest end of the list.' },
      { from: 'c', to: 'c', text: '-B +D, unlock', kind: 'self', note: 'B leaves the map and the policy; D goes in, with <code>expiresAt = now + TTL</code>. The removal is written to a local list, the lock is released, and the future is completed so waiters get d1.' },
      { from: 'c', to: 'r', text: 'B, SIZE', kind: 'async', note: 'Only now, with no lock held, the listener hears "B removed, cause SIZE". A slow listener (a log write, a metric) cannot block other threads.' },
      { from: 'c', to: 'app', text: 'd1', kind: 'return', note: 'The caller gets d1. Stats: one miss, one load, one eviction.' }
    ],
    expired: [
      { from: 'app', to: 'c', text: 'get(A, loader)', note: 'A was written 10 minutes and 3 seconds ago with a 10-minute TTL. Nobody has read it since, so it is still in the map.' },
      { from: 'c', to: 'c', text: 'now ≥ expiresAt', kind: 'self', note: '<b>Lazy expiry</b>: the deadline is checked on this read and has passed. The stale value must not be served.' },
      { from: 'c', to: 'p', text: 'onRemove(A)', note: 'A is removed from the map and from the policy, and the expirations counter goes up. The read counts as a miss.' },
      { from: 'p', to: 'c', text: 'ok', kind: 'return', note: 'The lock is released.' },
      { from: 'c', to: 'r', text: 'A, EXPIRED', kind: 'async', note: 'The listener hears "A removed, cause EXPIRED", after the lock is released.' },
      { from: 'c', to: 'l', text: 'load(A)', note: 'It is now an ordinary miss: one load for A, with the same one-loader-per-key rule.' },
      { from: 'l', to: 'c', text: 'a2', kind: 'return', note: 'The fresh value. It is stored with a new deadline, 10 minutes from now.' },
      { from: 'c', to: 'app', text: 'a2', kind: 'return', note: 'The caller never sees the stale a1. A key that is never read again would stay in memory until the sweep finds it.' }
    ]
  };
  var INTRO = {
    hit: 'A hit: A is in the cache and fresh. Press play, or step with the arrows.',
    miss: 'A miss on a full cache: load D, evict B, tell the listener.',
    expired: 'An expired read: A is still stored, but its TTL has passed.'
  };
  var holder = k.h('div'), seq = null;
  body.appendChild(k.tools(k.seg([['hit', 'Hit'], ['miss', 'Miss, load, evict'], ['expired', 'Expired read']], 'hit', function (v) { load(v); }, {
    name: 'Hit / Miss, load, evict / Expired read',
    help: 'Picks which flow the diagram plays. All three start with the same get call; compare where they split: fresh entry, missing entry, or an entry that is stored but past its deadline.'
  })));
  body.appendChild(k.stage(holder));
  var player = k.player({ frames: [], interval: 1700, draw: function (f) { seq.show(f.i); } });
  function load(key) {
    seq = k.sequence({ label: 'cache flow', actors: ACTORS, messages: FLOWS[key] });
    holder.textContent = ''; holder.appendChild(seq.el);
    player.set([{ i: -1, note: INTRO[key] }].concat(FLOWS[key].map(function (m, i) { return { i: i, note: m.note }; })));
  }
  load('hit');
});

/* ================= TTL timeline ================= */
DSA.viz('p26-ttl', function (body, k) {
  var ENT = [
    { key: 'A', w: 0, ttl: 10 },
    { key: 'B', w: 4, ttl: 20 },
    { key: 'C', w: 12, ttl: 8 },
    { key: 'D', w: 18, ttl: 30 },
    { key: 'E', w: 30, ttl: 10 }
  ];
  var T = 60, SWEEP = 15, X0 = 40, X1 = 426, now = 0, mode = 'lazy', reads = [];
  function x(t) { return X0 + (X1 - X0) * t / T; }
  function sweeps() { var s = []; if (mode === 'sweep') for (var t = SWEEP; t <= T; t += SWEEP) s.push(t); return s; }
  /* when is an entry removed? the first read at or after its deadline, or the first sweep */
  function removedAt(e) {
    var exp = e.w + e.ttl, cands = [];
    reads.forEach(function (r) { if (r.key === e.key && r.t >= exp) cands.push(r.t); });
    sweeps().forEach(function (s) { if (s >= exp) cands.push(s); });
    return cands.length ? Math.min.apply(null, cands) : Infinity;
  }
  function readResult(r) {
    var e = ENT.filter(function (q) { return q.key === r.key; })[0];
    if (r.t < e.w) return 'miss (not written yet)';
    if (r.t < e.w + e.ttl) return 'hit';
    return removedAt(e) < r.t ? 'miss (already removed)' : 'miss (expired: removed now)';
  }
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'timeline of five cache entries and their TTLs' });
  var vars = k.vars();
  var log = k.h('ol', { class: 'p26-log' });
  var note = p26Note(k);
  function draw() {
    svg.textContent = '';
    var defs = k.s('defs'), pat = k.s('pattern', { id: 'p26-hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    pat.appendChild(k.s('line', { class: 'p26-hatchl', x1: 0, y1: 0, x2: 0, y2: 6 }));
    defs.appendChild(pat); svg.appendChild(defs);
    var AY = 212, stored = 0, dead = 0, live = 0;
    svg.appendChild(k.s('line', { class: 'p26-axis', x1: X0, x2: X1, y1: AY, y2: AY }));
    [0, 15, 30, 45, 60].forEach(function (t) {
      svg.appendChild(k.s('line', { class: 'p26-axis', x1: x(t), x2: x(t), y1: AY, y2: AY + 5 }));
      p26Text(k, svg, 'p26-tick', x(t), AY + 20, t + ' s', t === 0 ? 'start' : t === T ? 'end' : 'middle');
    });
    sweeps().forEach(function (s) {
      svg.appendChild(k.s('line', { class: 'p26-sweep', x1: x(s), x2: x(s), y1: 6, y2: AY }));
    });
    if (mode === 'sweep') p26Text(k, svg, 'p26-sweepl', x(SWEEP) + 3, 14, 'sweep every 15 s', 'start');
    ENT.forEach(function (e, i) {
      var y = 30 + i * 38, exp = e.w + e.ttl, rem = removedAt(e);
      p26Text(k, svg, 'p26-row', 12, y + 5, e.key, 'start');
      if (now > e.w) {
        var liveEnd = Math.min(now, exp);
        svg.appendChild(k.s('rect', { class: 'p26-live', x: x(e.w), y: y - 9, width: Math.max(2, x(liveEnd) - x(e.w)), height: 18, rx: 4 }));
        if (now > exp) {
          var deadEnd = Math.min(now, rem);
          if (deadEnd > exp) svg.appendChild(k.s('rect', { class: 'p26-dead', x: x(exp), y: y - 9, width: x(deadEnd) - x(exp), height: 18, rx: 4 }));
        }
      }
      if (now >= e.w) p26Text(k, svg, 'p26-ttlt', x(e.w) + 4, y - 13, 'TTL ' + e.ttl + ' s', 'start');
      if (now >= e.w && now < rem) { stored++; if (now >= exp) dead++; else live++; }
    });
    reads.forEach(function (r) {
      var i = ENT.map(function (e) { return e.key; }).indexOf(r.key), y = 30 + i * 38;
      if (r.t > now) return;
      var res = readResult(r);
      svg.appendChild(k.s('circle', { class: 'p26-dot s-' + (res === 'hit' ? 'done' : 'bad'), cx: x(r.t), cy: y, r: 6.5 }));
    });
    svg.appendChild(k.s('line', { class: 'p26-now viz-glide', x1: x(now), x2: x(now), y1: 6, y2: AY + 4 }));
    vars.set({ now: now + ' s', 'stored entries': stored, 'fresh': live, 'expired but still stored': dead, 'reads': reads.filter(function (r) { return r.t <= now; }).length });
    log.textContent = '';
    var evs = [];
    ENT.forEach(function (e) {
      evs.push({ t: e.w, s: 'put(' + e.key + ') with TTL ' + e.ttl + ' s: expires at ' + (e.w + e.ttl) + ' s.' });
      var rem = removedAt(e);
      if (rem < Infinity) evs.push({ t: rem, s: e.key + ' removed (EXPIRED) by ' + (reads.some(function (r) { return r.key === e.key && r.t === rem; }) ? 'a read' : 'the sweep') + ', ' + (rem - e.w - e.ttl) + ' s after its deadline.' });
    });
    reads.forEach(function (r) { evs.push({ t: r.t, s: 'get(' + r.key + '): ' + readResult(r) + '.' }); });
    evs.sort(function (a, b) { return a.t - b.t; });
    evs.forEach(function (ev) { log.appendChild(k.h('li', { class: ev.t <= now ? '' : 'future', html: '<b>' + ev.t + ' s</b> ' + ev.s })); });
    var say;
    if (dead) say = 'At ' + now + ' s, <b>' + dead + '</b> entr' + (dead === 1 ? 'y has' : 'ies have') + ' passed the deadline but still use memory (hatched red). ' + (mode === 'lazy' ? 'With lazy expiry only, an expired entry leaves only when someone reads it. Press its <b>get</b> button, or switch on the sweep.' : 'The next sweep removes ' + (dead === 1 ? 'it' : 'them') + ', or a read does it sooner.');
    else if (mode === 'lazy' && now >= 50) say = 'Lazy expiry removed only what was read. Entries nobody reads again would sit in memory for ever: that is why a cache also sweeps.';
    else say = 'Drag <b>Now</b> to move the clock. Purple bars are entries that are fresh and served; a hatched red bar is an entry past its deadline that is still in memory.';
    note.say(say);
  }
  var sNow = k.slider({ label: 'Now', min: 0, max: T, value: now, fmt: function (v) { return v + ' s'; }, on: function (v) { now = v; draw(); },
    help: 'Moves the clock from 0 to 60 seconds. Bars grow as time passes; past an entry\'s deadline the bar turns hatched red while the entry is still stored. The log greys out what has not happened yet.' });
  var mSeg = k.seg([['lazy', 'Lazy only'], ['sweep', 'Lazy + sweep every 15 s']], mode, function (v) { mode = v; draw(); }, {
    name: 'Lazy only / Lazy + sweep',
    help: 'Lazy only: an expired entry is removed when someone reads it, never otherwise. Lazy + sweep: a background task also calls cleanUp every 15 seconds (the dashed amber lines), so expired entries never stay more than 15 seconds.'
  });
  var readRow = k.tools();
  ENT.forEach(function (e) {
    readRow.appendChild(k.button('get(' + e.key + ')', function () {
      reads = reads.filter(function (r) { return !(r.key === e.key && r.t === now); });
      reads.push({ key: e.key, t: now }); draw();
    }));
  });
  readRow.appendChild(k.button('Reset', function () { reads = []; now = 0; sNow.set(0); draw(); }));
  k.explain('get(A) to get(E)', 'Reads that key at the current time (the dot on its row). Before the deadline it is a hit (green). At or after the deadline it is a miss (red), and if the entry was still stored the read removes it: that is lazy expiry. Reset clears your reads.', readRow);
  body.appendChild(k.tools(sNow));
  body.appendChild(k.tools(mSeg));
  body.appendChild(readRow);
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  body.appendChild(note);
  body.appendChild(k.h('div', { class: 'p26-sub', text: 'What happens, in time order' }));
  body.appendChild(log);
  body.appendChild(k.legend([['active', 'fresh, served'], ['bad', 'expired, still stored / a miss'], ['done', 'a hit'], ['compare', 'sweep']]));
  draw();
});

/* ================= the life of one entry ================= */
DSA.viz('p26-states', function (body, k) {
  var sm = k.stateMachine({
    label: 'life of one cache entry',
    states: [
      { id: 'load', name: 'Loading', x: 85, y: 60, initial: true },
      { id: 'pres', name: 'Present', x: 345, y: 60 },
      { id: 'exp', name: 'Expired', x: 345, y: 250 },
      { id: 'gone', name: 'Gone', x: 85, y: 250, final: true }
    ],
    transitions: [
      { from: 'load', to: 'pres', event: 'loaded', note: 'The loader returned a value. It is stored with expiresAt = now + TTL, and every thread waiting on the future gets it.' },
      { from: 'load', to: 'gone', event: 'load failed', note: 'The loader threw (or returned null). Nothing is stored, the waiters get the same exception, and the next get tries again.' },
      { from: 'pres', to: 'pres', event: 'put', side: 'top', note: 'A new value replaces the old one and the TTL starts again. The listener hears REPLACED.' },
      { from: 'pres', to: 'exp', event: 'TTL passes', note: 'Nobody did anything: the clock passed expiresAt. The entry is still in the map and still uses memory, but it will never be served.' },
      { from: 'exp', to: 'gone', event: 'read / sweep', note: 'A read found it (lazy expiry) or the sweep did. It leaves the map and the policy; the listener hears EXPIRED.' },
      { from: 'exp', to: 'pres', event: 'put', note: 'A write over an expired entry stores the new value with a fresh deadline. The listener hears EXPIRED for the old value.' },
      { from: 'pres', to: 'gone', event: 'evict', note: 'The cache was full and the policy chose this key. The listener hears SIZE.' },
      { from: 'pres', to: 'gone', event: 'invalidate', note: 'Application code removed it, for example because the database row changed. The listener hears EXPLICIT.' }
    ]
  });
  var sb = k.stateButtons(sm, [['loaded', 'Loaded'], ['load failed', 'Load fails'], ['put', 'put'], ['TTL passes', 'TTL passes'], ['read / sweep', 'Read or sweep'], ['evict', 'Evict'], ['invalidate', 'Invalidate']], {
    name: 'Event buttons',
    help: 'Sends that event to one entry. If the entry\'s state has an arrow for it, it follows the arrow; if not, the state flashes red and the caption says why. Try TTL passes while Loading, or Evict on an expired entry.',
    say: function (res) {
      if (res.reset) return 'A get missed key <b>U42</b>, so its entry starts as <b>Loading</b>: a future in the in-flight map, not yet in the cache map. Press <b>Loaded</b>, then <b>TTL passes</b>.';
      if (!res.ok && res.event === 'TTL passes' && res.from === 'load') return '<b>Refused.</b> A loading entry has no deadline yet: the TTL starts when the value is stored.';
      if (!res.ok && res.event === 'evict' && res.from === 'exp') return '<b>Refused in this model.</b> An expired entry is not a candidate for eviction here: the next read or sweep removes it. (A cache could also prefer expired entries as victims; Guava and Caffeine do their expiry clean-up during normal reads and writes.)';
      if (!res.ok) return '<b>Refused.</b> ' + res.reason + '.';
      return null;
    }
  });
  body.appendChild(sb.row);
  body.appendChild(k.stage(sm.el));
  body.appendChild(sb.note);
  body.appendChild(k.legend([['active', 'current state'], ['bad', 'event refused'], ['done', 'final: gone']]));
});

/* ================= stampede ================= */
DSA.viz('p26-stampede', function (body, k) {
  var mode = 'naive', N = 100, LOAD = 200, SPREAD = 250, STEP = 25, END = 500;
  function arrive(i) { return Math.round(i * SPREAD / N); }
  /* run the real rules: returns per-request { at, start (own load start or -1), done } and loads */
  function simulate() {
    var req = [], loads = [], cachedAt = Infinity, shared = null;
    for (var i = 0; i < N; i++) {
      var t = arrive(i), r = { at: t };
      if (t >= cachedAt) { r.hit = true; r.done = t; }
      else if (mode === 'naive') { r.own = true; r.start = t; r.done = t + LOAD; loads.push(t); cachedAt = Math.min(cachedAt, t + LOAD); }
      else if (!shared) { shared = { start: t, done: t + LOAD }; r.own = true; r.start = t; r.done = shared.done; loads.push(t); cachedAt = shared.done; }
      else { r.wait = true; r.done = shared.done; }
      req.push(r);
    }
    return { req: req, loads: loads };
  }
  var svg = k.s('svg', { viewBox: '0 0 440 250', role: 'img', 'aria-label': 'requests and database queries' });
  var vars = k.vars({ flash: false });
  function build() {
    var sim = simulate(), frames = [];
    for (var t = 0; t <= END; t += STEP) {
      var st = sim.req.map(function (r) {
        if (t < r.at) return null;
        if (t >= r.done) return r.hit ? 'path' : 'done';
        return r.own ? 'active' : 'frontier';
      });
      var running = sim.req.filter(function (r) { return r.own && t >= r.start && t < r.done; }).length;
      var started = sim.loads.filter(function (s) { return s <= t; }).length;
      var waiting = st.filter(function (s) { return s === 'frontier'; }).length;
      var served = st.filter(function (s) { return s === 'done' || s === 'path'; }).length;
      var arrived = st.filter(function (s) { return s; }).length;
      var note;
      if (t === 0) note = 'The cached home page expired a moment ago. ' + N + ' requests for it arrive over the next ' + SPREAD + ' ms. The database query takes ' + LOAD + ' ms.';
      else if (mode === 'naive' && t < LOAD) note = 'Every request so far missed, and each started <b>its own</b> query: ' + started + ' copies of the same query are running. Nothing is in the cache until the first one finishes at ' + LOAD + ' ms.';
      else if (mode === 'naive' && t < LOAD + SPREAD) note = 'The first query finished at ' + LOAD + ' ms and stored the page, so later requests hit (pink). But ' + running + ' queries started earlier are still running, and their results are thrown away or overwrite each other.';
      else if (mode === 'naive') note = 'Done: <b>' + sim.loads.length + ' queries</b> for one value. Under real load each copy also makes the others slower, which keeps the cache empty for longer.';
      else if (t < LOAD) note = 'The first request won <code>putIfAbsent</code> and runs the only query. Every later miss found its future in the in-flight map and is <b>waiting</b> on it (blue): ' + waiting + ' waiting, 1 query.';
      else note = 'The one query finished at ' + LOAD + ' ms: the value is stored and the future is completed, so all ' + (sim.req.filter(function (r) { return r.wait; }).length) + ' waiters got it at once. Later requests hit. <b>1 query</b> in total.';
      frames.push({ t: t, st: st, running: running, started: started, waiting: waiting, served: served, arrived: arrived, note: note });
    }
    player.set(frames);
  }
  function draw(f) {
    svg.textContent = '';
    var cols = 10, size = 18, gap = 4, gx = 12, gy = 30;
    p26Text(k, svg, 'p26-lblb', gx, 18, N + ' requests', 'start');
    f.st.forEach(function (s, i) {
      var c = i % cols, r = Math.floor(i / cols);
      svg.appendChild(k.s('rect', { class: 'p26-req' + (s ? ' s-' + s : ''), x: gx + c * (size + gap), y: gy + r * (size + gap), width: size, height: size, rx: 4 }));
    });
    var bx = 268, by = 40, bw = 160, bh = 120;
    p26Text(k, svg, 'p26-lblb', bx + bw / 2, 18, 'Database', 'middle');
    var db = k.s('rect', { class: 'p26-db', x: bx, y: by, width: bw, height: bh, rx: 12 });
    db.style.setProperty('--load', Math.min(80, f.running * 4 + (f.running ? 10 : 0)));
    svg.appendChild(db);
    p26Text(k, svg, 'p26-dbt', bx + bw / 2, by + 52, String(f.running));
    p26Text(k, svg, 'p26-dbs', bx + bw / 2, by + 74, 'queries running');
    p26Text(k, svg, 'p26-dbs', bx + bw / 2, by + 98, f.started + ' started so far');
    p26Text(k, svg, 'p26-lblb', bx + bw / 2, 196, 't = ' + f.t + ' ms', 'middle');
    vars.set({ time: f.t + ' ms', arrived: f.arrived, 'queries started': f.started, waiting: f.waiting, served: f.served });
  }
  var player;
  body.appendChild(k.tools(k.seg([['naive', 'Naive: every miss loads'], ['future', 'One future per key']], mode, function (v) { mode = v; build(); }, {
    name: 'Naive / One future per key',
    help: 'Naive: each request that misses calls the database itself. One future per key: the first miss starts the load and stores a future; later misses wait on that future. Watch the "queries started" counter.'
  })));
  var nS = k.slider({ label: 'Requests', min: 10, max: 100, step: 10, value: N, on: function (v) { N = v; build(); },
    help: 'How many requests arrive in the first 250 ms. Naive loads grow with it (about 80% of them miss before the first query ends); with one future per key the count stays at 1.' });
  body.appendChild(k.tools(nS));
  body.appendChild(k.stage(svg));
  body.appendChild(vars.el);
  player = k.player({ frames: [], interval: 650, draw: draw });
  body.appendChild(k.legend([['active', 'running its own query'], ['frontier', 'waiting on the shared future'], ['done', 'served by a load'], ['path', 'served from the cache (hit)']]));
  build();
});
