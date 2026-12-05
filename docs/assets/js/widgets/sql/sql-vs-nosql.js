/* SQL vs NoSQL: pick a family, step through use case → model → read/write path → strength → failure mode → Postgres equivalent. */
IA.widget('sql-vs-nosql', (root, ctx) => {
  const { el, sleep, reduced } = ctx;
  if (!document.getElementById('w-svn-style')) document.head.append(el('style', { id: 'w-svn-style', html: `
.w-svn-lanes { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; }
.w-svn-lane { border: 1px solid var(--border); border-radius: 12px; padding: 8px; background: var(--surface-2); min-width: 0; }
.w-svn-lane h5 { margin: 0 0 6px; font-size: 12.5px; font-family: var(--mono); }
.w-svn-it { border: 1px solid var(--border); background: var(--surface); border-radius: 8px; padding: 5px 7px; font-family: var(--mono); font-size: 11.5px; margin-bottom: 5px; transition: all .3s; word-break: break-word; white-space: pre-wrap; }
.w-svn-it.hot { border-color: var(--accent); background: var(--accent-soft); }
.w-svn-it.new { border-color: var(--ok); animation: capin .35s ease both; }
.w-svn-it.bad { border-color: var(--err); background: color-mix(in srgb, var(--err) 12%, var(--surface)); }
.w-svn-it.dim { opacity: .4; }
.w-svn-phase { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 0; }
.w-svn-phase span { font-size: 12px; padding: 2px 8px; border-radius: 99px; border: 1px solid var(--border); color: var(--text-3); }
.w-svn-phase span.on { border-color: var(--accent); color: var(--accent); font-weight: 600; }
.w-svn-phase span.fail.on { border-color: var(--err); color: var(--err); }
` }));
  // ops: h=[keys] highlight, a=[lane,key,text,cls] add, c=[key,cls] add class, t=[key,text] set text
  const F = {
    doc: { name: 'Document · MongoDB', lanes: [['col', 'orders collection', [['d1', '{_id: 42,\n customer: {id: 7, name: "Asha"},\n items: [{sku: "A1", qty: 2}],\n total: 250}']]], ['idx', 'indexes', [['x1', '_id (default)'], ['x2', 'customer.id']]]],
      steps: [
        ['Use case: a product catalog or order history, where each request reads or writes <b>one whole aggregate</b>.', {}],
        ['Model: the order and its line items are one JSON (BSON) document. No join is needed to load it.', { h: ['d1'] }],
        ['Read/write path: <code>findOne({_id: 42})</code> fetches everything in one lookup. An update to one document is atomic.', { h: ['d1', 'x1'] }],
        ['Strength: flexible schema, a direct mapping to objects in code, and built-in sharding by a shard key.', { h: ['x2'] }],
        ['<b>Failure mode</b>: Asha’s name is copied into every order. When she changes it, thousands of documents are stale. Arrays that keep growing push documents toward the 16 MB limit.', { a: ['col', 'd2', '{_id: 43, customer: {id: 7, name: "Asha"} …}', 'bad'], c: ['d1', 'bad'] }],
        ['Postgres: a <code>jsonb</code> column with a GIN index covers flexible attributes, while customers stay a normal table joined by id.', { a: ['idx', 'pg', 'PG: orders.doc jsonb + GIN', 'new'] }]
      ] },
    kv: { name: 'Key-value · Redis, DynamoDB', lanes: [['p0', 'partition A', [['k1', 'user#1 → {…}'], ['k2', 'user#4 → {…}']]], ['p1', 'partition B', [['k3', 'user#2 → {…}'], ['k4', 'product#99 → {…}']]], ['p2', 'partition C', [['k5', 'user#3 → {…}']]]],
      steps: [
        ['Use case: sessions, carts, user profiles, rate limits, feature flags. Each is always read by a known key.', {}],
        ['Model: <code>hash(partition key)</code> picks the partition. DynamoDB adds a sort key for ordered items within a partition.', { h: ['k1', 'k3', 'k5'] }],
        ['Read path: <code>GET user#2</code> goes straight to partition B: constant time, no planner. Redis keeps it in memory for sub-millisecond reads.', { h: ['k3'] }],
        ['Strength: predictable latency at almost any scale, if every query is by key.', {}],
        ['<b>Failure mode: hot partition.</b> A flash sale sends all traffic to <code>product#99</code>. Partition B hits its per-partition limit and rejects requests (throttles), while A and C sit idle. A query by anything but the key needs a full scan or a secondary index.', { c: ['k4', 'bad'], h: [] }],
        ['Postgres: a primary-key lookup is also O(log n) and fast, and hash partitioning exists. Redis still wins for sub-millisecond reads of hot keys at very high request rates.', { a: ['p2', 'pg', 'PG: PK B-tree, PARTITION BY HASH', 'new'] }]
      ] },
    wide: { name: 'Wide-column · Cassandra', lanes: [['q', 'queries first', [['q1', 'Q1: messages in a channel,\n newest first']]], ['mem', 'write path', [['cl', 'commit log (append)'], ['mt', 'memtable (sorted, in RAM)']]], ['ss', 'SSTables on disk', [['s1', 'SSTable 1'], ['s2', 'SSTable 2']]]],
      steps: [
        ['Use case: very high write rates with known queries, such as chat messages, events and IoT data, across data centers.', { h: ['q1'] }],
        ['Query-first model: table <code>messages_by_channel</code>, partition key <code>(channel_id, day)</code>, clustering key <code>ts DESC</code>. One table per query, so the same data is stored several times.', { h: ['q1'], a: ['q', 'q2', 'PRIMARY KEY ((channel_id, day), ts)', 'new'] }],
        ['Write path, a Log-Structured Merge (LSM) tree: append to the commit log and insert into the in-memory memtable. Nothing is read before the write, so writes are fast. Full memtables flush to immutable disk files (SSTables).', { h: ['cl', 'mt'], a: ['ss', 's3', 'SSTable 3 (flushed)', 'new'] }],
        ['Read path: merge the memtable and several SSTables for that partition. Bloom filters let reads skip most SSTables. Compaction merges SSTables in the background.', { h: ['mt', 's1', 's2', 's3'] }],
        ['<b>Failure mode</b>: a query you did not model (“all messages containing ‘refund’”) needs <code>ALLOW FILTERING</code>, a scan of the whole cluster. Deletes leave markers (tombstones) that slow reads. Partitions without a time bucket grow forever.', { a: ['q', 'q3', 'Q2 (not modelled): by keyword?', 'bad'] }],
        ['Postgres: a B-tree on <code>(channel_id, ts DESC)</code> serves Q1, and ad-hoc queries still work. It stops at the write rate one primary server can sustain.', { a: ['ss', 'pg', 'PG: index (channel_id, ts DESC)', 'new'] }]
      ] },
    graph: { name: 'Graph · Neo4j', lanes: [['n', 'nodes', [['a', '(ana:Person)'], ['b', '(ben:Person)'], ['c', '(cy:Person)'], ['d', '(acct:Account)']]], ['e', 'relationships', [['r1', 'ana -[:FOLLOWS]-> ben'], ['r2', 'ben -[:FOLLOWS]-> cy'], ['r3', 'cy -[:OWNS]-> acct'], ['r4', 'ana -[:OWNS]-> acct']]]],
      steps: [
        ['Use case: fraud rings, recommendations, network and permission paths. These are questions about <b>how things connect</b>, at unknown depth.', {}],
        ['Model: nodes and typed relationships, both with properties. Each node stores direct references to its relationships.', { h: ['a', 'r1', 'r4'] }],
        ['Traversal: <code>MATCH (a:Person {name:"ana"})-[:FOLLOWS*1..3]->(p)</code> hops by following pointers. Cost depends on the edges touched, not the total graph size.', { h: ['a', 'r1', 'b', 'r2', 'c'] }],
        ['Strength: “two people who share an account and are within 3 hops” is a short query and fast, where SQL needs repeated self-joins.', { h: ['r3', 'r4', 'd'] }],
        ['<b>Failure mode</b>: a supernode (a celebrity with millions of followers, or a shared default device id) makes every traversal through it explode. Large aggregates and splitting the graph across servers are also weak points.', { a: ['n', 'sn', '(celebrity) 3M edges', 'bad'] }],
        ['Postgres: an edges table plus <code>WITH RECURSIVE</code> handles shallow, bounded traversals. Deep paths of unknown length over large graphs favor a graph database.', { a: ['e', 'pg', 'PG: follows(src,dst) + recursive CTE', 'new'] }]
      ] },
    search: { name: 'Search · Elasticsearch', lanes: [['docs', 'documents', [['d1', '1: "red running shoe"'], ['d2', '2: "blue running jacket"'], ['d3', '3: "red wool sock"']]], ['inv', 'inverted index', [['t1', 'red → 1, 3'], ['t2', 'run → 1, 2'], ['t3', 'shoe → 1']]], ['seg', 'refresh', [['rf', 'buffer → segment every 1 s']]]],
      steps: [
        ['Use case: product search and log search. Results tolerate typos, are ranked by relevance and come with facet counts.', {}],
        ['Model: an analyzer splits text into words and cuts them to a root form (stemming). The <b>inverted index</b> maps each term to the list of documents that contain it (a postings list).', { h: ['t1', 't2', 't3'] }],
        ['Query “red running”: look up both postings lists and combine them. Score each hit with BM25, a standard relevance formula, and return the top hits. Doc 1 matches both terms, so it ranks first.', { h: ['t1', 't2', 'd1'] }],
        ['Near-real-time: a new document sits in a buffer until the next <b>refresh</b> (default 1 s) makes it searchable. Search results lag writes by up to one refresh.', { a: ['docs', 'd4', '4: "red trail shoe" (not yet searchable)', 'hot'], h: ['rf'] }],
        ['<b>Failure mode</b>: used as the primary database. It has no multi-document transactions. Mapping changes need a reindex. A lost write cannot be recovered from anywhere else.', { c: ['d4', 'bad'] }],
        ['Postgres: <code>tsvector</code> + GIN gives stemming and ranking; <code>pg_trgm</code> gives fuzzy matching. Elasticsearch wins on relevance tuning, facets and scale. Feed it from the database with Change Data Capture (CDC).', { a: ['inv', 'pg', 'PG: tsvector + GIN, pg_trgm', 'new'] }]
      ] },
    ts: { name: 'Time-series · TimescaleDB', lanes: [['hyper', 'hypertable readings', [['c1', 'chunk Jan 01 (compressed)'], ['c2', 'chunk Jan 02 (compressed)'], ['c3', 'chunk Jan 03 (hot)']]], ['agg', 'continuous aggregate', [['ca', 'hourly avg per device']]]],
      steps: [
        ['Use case: metrics, IoT telemetry, prices. Rows are mostly appended, carry a timestamp and are queried by time range.', {}],
        ['Model: a hypertable is automatically split into time <b>chunks</b> (child tables). New rows land in the latest chunk.', { h: ['c3'] }],
        ['Query “last 6 hours”: chunk exclusion skips old chunks entirely, so only the hot chunk is read.', { h: ['c3'], c: ['c1', 'dim'] }],
        ['Strength: old chunks are compressed in a columnar layout. Retention drops whole chunks, which is cheap. Continuous aggregates keep rollups up to date.', { h: ['c1', 'c2', 'ca'] }],
        ['<b>Failure mode</b>: a query without a time filter scans every chunk. Millions of distinct series, and frequent updates to compressed chunks, are also costly.', { c: ['c1', 'bad'], a: ['hyper', 'q', 'SELECT … WHERE device = 7 (no time filter)', 'bad'] }],
        ['It <i>is</i> Postgres (an extension). Without it: native range partitioning, BRIN (block range) indexes and materialized views. ClickHouse wins for huge analytic scans.', { a: ['agg', 'pg', 'PG: PARTITION BY RANGE (ts), BRIN', 'new'] }]
      ] },
    vec: { name: 'Vector · pgvector vs dedicated', lanes: [['emb', 'embeddings', [['e1', 'chunk 1 → [0.12, -0.4, …]'], ['e2', 'chunk 2 → [0.10, -0.38, …]'], ['e3', 'chunk 3 → [-0.9, 0.2, …]']]], ['hnsw', 'HNSW graph', [['l2', 'layer 2: few nodes'], ['l1', 'layer 1'], ['l0', 'layer 0: all nodes']]]],
      steps: [
        ['Use case: semantic search, retrieval for Retrieval-Augmented Generation (RAG), recommendations, deduplication. The question is “find items <b>similar</b> to this”.', {}],
        ['Model: a machine-learning model turns text into an embedding vector. Similar meaning gives a small distance (cosine, L2 or inner product).', { h: ['e1', 'e2'] }],
        ['Query: an HNSW (Hierarchical Navigable Small World) index enters at the top layer. It walks toward the query vector layer by layer and returns approximate nearest neighbors fast.', { h: ['l2', 'l1', 'l0'] }],
        ['Strength: millisecond nearest-neighbor (k-NN) search over millions of vectors. The answer is <b>approximate</b>. How many true neighbors it finds (recall) depends on index settings.', { h: ['e1', 'e2', 'l0'] }],
        ['<b>Failure mode</b>: filters. “Top 10 similar, but only tenant 7” filters the index result afterwards, so you may get 2 rows instead of 10. Changing the embedding model also means re-embedding everything.', { a: ['emb', 'f', 'WHERE tenant = 7 → only 2 of 10 left', 'bad'] }],
        ['pgvector keeps vectors next to the rows: filters, joins, ACID and one backup. A dedicated vector database suits very large collections or query rates beyond one server. The cost is a sync path between two stores.', { a: ['hnsw', 'pg', 'PG: vector(1536) + HNSW index', 'new'] }]
      ] }
  };
  const PH = ['use case', 'model', 'access path', 'strength', 'failure mode', 'in Postgres'];
  let fam = 'doc', gen = 0, k = 0, running = false, speed = 2400;
  const mkSeg = (label, items, cur, on) => { const s = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    items.forEach(([v, l]) => { const b = el('button', { text: l, class: v === cur ? 'on' : '' }); b.addEventListener('click', () => { [...s.children].forEach((x) => x.classList.toggle('on', x === b)); on(v); }); s.append(b); }); return s; };
  const stage = el('div', { class: 'w-svn-lanes' });
  const phase = el('div', { class: 'w-svn-phase' });
  const bPlay = el('button', { class: 'btn primary', text: '▶ Play' }), bStep = el('button', { class: 'btn', text: 'Step ›' }), bReset = el('button', { class: 'btn', text: '↺ Reset' });
  const cap = el('div', { class: 'caption', 'aria-live': 'polite' }, el('div', { class: 't' }));
  root.append(el('div', { class: 'w-controls' }, mkSeg('Family', Object.entries(F).map(([v, f]) => [v, f.name.split(' · ')[0]]), fam, (v) => { fam = v; reset(); })),
    el('div', { class: 'w-stage' }, el('div', { class: 'kicker', text: '' }), stage, phase),
    el('div', { class: 'w-controls', style: { marginTop: '8px' } }, bPlay, bStep, bReset, el('span', { class: 'tiny', text: 'speed' }), mkSeg('Speed', [[3600, 'Slow'], [2400, 'Normal'], [1100, 'Fast']], 2400, (v) => { speed = v; })), cap);
  const kick = root.querySelector('.w-stage .kicker');
  const items = {}; const lanes = {}; let phs = [];
  function draw() {
    stage.innerHTML = ''; for (const x in items) delete items[x]; const f = F[fam]; kick.textContent = f.name;
    f.lanes.forEach(([id, t, list]) => { const L = el('div', { class: 'w-svn-lane' }, el('h5', { text: t })); list.forEach(([key, txt]) => { items[key] = el('div', { class: 'w-svn-it', text: txt }); L.append(items[key]); }); lanes[id] = L; stage.append(L); });
    phase.innerHTML = ''; phs = PH.map((p, i) => el('span', { class: i === 4 ? 'fail' : '', text: p })); phase.append(...phs);
  }
  function apply(o) {
    Object.values(items).forEach((n) => n.classList.remove('hot'));
    if (o.a) { const [ln, key, txt, cls] = o.a; items[key] = el('div', { class: 'w-svn-it ' + (cls || 'new'), text: txt }); lanes[ln].append(items[key]); }
    if (o.c) items[o.c[0]].classList.add(o.c[1]);
    (o.h || []).forEach((x) => items[x] && items[x].classList.add('hot'));
  }
  const say = (t) => { cap.firstChild.innerHTML = t; };
  function reset() { gen++; running = false; bPlay.textContent = '▶ Play'; k = 0; bStep.disabled = false; draw(); say('Press Play or Step to walk through this family. The red step is its typical failure.'); }
  function step() { const S = F[fam].steps; if (k >= S.length) return false; const [t, o] = S[k]; apply(o); phs.forEach((p, i) => p.classList.toggle('on', i === k)); say(t); k++; if (k >= S.length) bStep.disabled = true; return true; }
  bStep.addEventListener('click', () => { running = false; bPlay.textContent = '▶ Play'; step(); });
  bReset.addEventListener('click', reset);
  bPlay.addEventListener('click', async () => {
    if (running) { running = false; bPlay.textContent = '▶ Play'; return; }
    if (k >= F[fam].steps.length) reset();
    running = true; bPlay.textContent = '⏸ Pause'; const g = gen;
    while (running && g === gen && step()) await sleep(reduced ? 600 : speed);
    if (g === gen) { running = false; bPlay.textContent = '▶ Play'; }
  });
  reset();
});
