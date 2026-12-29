IA.register({
  track: 'sql',
  slug: 'btree-internals',
  title: 'B-tree internals & covering indexes',
  tagline: 'A B-tree is a <b>sorted list of keys split into 8 KB pages</b>, with a few levels of signpost pages on top. A lookup walks down from root to internal page to leaf. A range scan then walks <b>sideways along links between leaves</b>. In a multi-column index, column order decides which conditions can shorten that walk.',
  tldr: {
    problem: 'Teams add indexes by guesswork: <code>(created_at, tenant_id)</code> when queries filter <code>tenant_id = ?</code> first. Or a DESC sort the index can’t serve. Or an “index-only” scan that still reads the table for every row.',
    model: 'Entries are sorted by the first column, then by the second within ties, and so on. A condition shortens the scan only while every column to its left is fixed by <b>equality</b>. After the first range column, later columns only filter the entries already being read.',
    hook: '“The index has both columns, so why does it read 40,000 entries to return 12 rows?” Because the range column comes first.',
    facts: [
      { v: '3–4 levels', l: 'cover hundreds of millions of rows, because each signpost page holds hundreds of pointers to child pages' },
      { v: 'PG13', l: 'B-tree deduplication stores a repeated key once, with a list of row pointers. Indexes on columns with few distinct values shrink 2–3×' },
      { v: 'PG18', l: 'skip scan: Postgres can use an index even when its first column has no condition. It probes each distinct first-column value' }
    ]
  },
  intro: {
    what: 'An index is a separate, <b>sorted</b> copy of one or more columns, with a pointer to each row. Because it is sorted, Postgres can jump to a value instead of reading every row. It works like looking up a word in a dictionary.',
    analogy: { icon: '📚', title: 'A library’s signposts', text: 'The entrance sign says “A–F left, G–P middle, Q–Z right”. In the aisle, a shelf label says “Ga–Gl”. Books on each shelf are in order, and shelves connect end to end. To grab every book from “Go” to “Ha”, you walk along the shelves without returning to the entrance.' },
    steps: [
      { t: 'Create one', d: 'Postgres builds a B-tree unless you name another index type.', code: 'CREATE INDEX ON orders (customer_id);' },
      { t: 'Point lookup', d: 'Postgres reads root, internal and leaf pages (3–4 page reads). Then it reads the row from the table (the heap).', code: 'SELECT * FROM orders\nWHERE customer_id = 42;' },
      { t: 'Range scan', d: 'Postgres finds the first matching entry. Then it walks the linked leaf pages in order.', code: 'WHERE created_at >= now() - interval \'1 day\'' },
      { t: 'Several columns', d: 'Entries sort by the first column, then the second. Put equality columns first and the range column last.', code: 'CREATE INDEX ON orders\n  (tenant_id, created_at);' }
    ],
    terms: [
      ['root / internal / leaf page', 'The top signpost page, the middle signpost pages, and the bottom pages that hold every key with its row pointer.'],
      ['heap', 'The table’s own data file, where full rows live in no particular order.'],
      ['TID', 'Tuple ID: the heap address (block number, slot) a leaf entry points to. It is the same value as a row’s <code>ctid</code>.'],
      ['leftmost prefix', 'The leading columns of a multi-column (composite) index that a query fixes with equality.'],
      ['visibility map', 'One bit per heap page that says “every row here is visible to all transactions” (all-visible). VACUUM sets it; any change clears it.'],
      ['index-only scan', 'Answering a query from the index alone. It needs every referenced column in the index and the heap page marked all-visible.'],
      ['INCLUDE', 'Extra payload columns stored only in leaf entries (PG11+). They are not part of the sort key.']
    ]
  },
  visual: {
    title: 'Walk the tree',
    caption: 'Pick a query. Highlighted pages are the ones Postgres reads. Green keys matched; grey keys were read and rejected. The multi-column modes use an index on <code>(tenant, day)</code>, or on the wrong order <code>(day, tenant)</code>.'
  },
  playground: {
    setup: `
CREATE TABLE orders (id int PRIMARY KEY, tenant_id int NOT NULL, status text NOT NULL,
                     created_at timestamptz NOT NULL, total numeric);
INSERT INTO orders
SELECT g, g % 50, (ARRAY['new','paid','shipped','void'])[1 + g % 4],
       timestamptz '2026-01-01' + g * interval '5 minutes', (g % 1000)
FROM generate_series(1, 20000) g;
CREATE INDEX o_t_s_c ON orders (tenant_id, status, created_at);
CREATE INDEX o_cov   ON orders (tenant_id, created_at) INCLUDE (total);
ANALYZE orders;`,
    presets: [
      { label: 'Leftmost prefix', sql: `EXPLAIN (COSTS OFF) SELECT id FROM orders
WHERE tenant_id = 7 AND status = 'paid' AND created_at >= '2026-03-01';
EXPLAIN (COSTS OFF) SELECT id FROM orders
WHERE created_at >= '2026-03-01' AND created_at < '2026-03-02';`, note: 'In the first query, all three columns bound the scan. The second has no condition on the leading columns: before PG18, a sequential (seq) scan. PG18 may skip-scan each (tenant, status) pair. Add ANALYZE to see <i>Index Searches</i>.' },
      { label: 'Skip scan (PG18)', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT id FROM orders WHERE status = 'paid' AND created_at >= '2026-02-15';`, note: 'No condition on the leading <code>tenant_id</code>, yet Postgres uses the index: <b>Index Searches: ~50</b>, one descent per tenant. Before PG18 this needed a full index scan or a seq scan.' },
      { label: 'VACUUM first', sql: `VACUUM orders;`, note: 'VACUUM can’t run inside a multi-statement batch, so it has its own preset. It sets the visibility-map bits that index-only scans need.' },
      { label: 'Index-only + heap fetches', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT created_at, total FROM orders
WHERE tenant_id = 3 AND created_at < '2026-02-01';`, note: 'After the VACUUM preset this shows <b>Heap Fetches: 0</b>. Run the next preset and come back: heap fetches jump, because updated pages are no longer all-visible.' },
      { label: 'Dirty the pages', sql: `UPDATE orders SET total = total + 1 WHERE tenant_id = 3;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT created_at, total FROM orders
WHERE tenant_id = 3 AND created_at < '2026-02-01';`, note: 'The plan still says “Index Only Scan”, but every entry now needs a heap visit to check visibility. Same plan name, much higher cost.' },
      { label: 'Dedup + DESC/NULLS', sql: `DROP INDEX IF EXISTS st_dedup, st_nodedup;
CREATE INDEX st_dedup   ON orders (status);
CREATE INDEX st_nodedup ON orders (status) WITH (deduplicate_items = off);
SELECT pg_size_pretty(pg_relation_size('st_dedup'))   AS dedup,
       pg_size_pretty(pg_relation_size('st_nodedup')) AS no_dedup;
EXPLAIN (COSTS OFF) SELECT id FROM orders WHERE tenant_id = 7 ORDER BY created_at DESC LIMIT 5;
EXPLAIN (COSTS OFF) SELECT id FROM orders WHERE tenant_id = 7 ORDER BY created_at DESC NULLS LAST LIMIT 5;`, note: 'With 4 distinct values, dedup gives roughly a third of the size. DESC is a backward scan. DESC <b>NULLS LAST</b> doesn’t match the index order (ASC NULLS LAST read backward is DESC NULLS FIRST), so Postgres sorts.' }
    ]
  },
  gotchas: [
    { trap: 'Range column first', code: `CREATE INDEX ON events (created_at, tenant_id);\n-- WHERE tenant_id = 7 AND created_at > now() - '7 days'`, why: 'The scan reads every tenant’s entries for 7 days. Postgres checks <code>tenant_id</code> per entry instead of using it to shorten the range.', fix: 'Put equality columns first and the range column last: <code>(tenant_id, created_at)</code>.' },
    { trap: '“Index Only Scan” with huge Heap Fetches', why: 'The page’s visibility-map bit is not set: the page changed recently or was never vacuumed. So Postgres visits the heap for each entry.', fix: 'Make autovacuum (background VACUUM) run more often on insert- or update-heavy tables. PG13+ also triggers it on inserts (<code>autovacuum_vacuum_insert_threshold</code>).' },
    { trap: 'Mixed sort directions', code: `ORDER BY tenant_id ASC, created_at DESC   -- index (tenant_id, created_at)`, why: 'Postgres reads an index forward or backward, which flips all columns at once. A mixed order needs a Sort. PG13+ can use an Incremental Sort, which sorts only within groups already in order.', fix: 'Create the index with matching directions: <code>(tenant_id, created_at DESC)</code>.' },
    { trap: 'NULLS FIRST/LAST mismatch', why: 'The default order is ASC NULLS LAST. Read backward, that is DESC NULLS FIRST. <code>ORDER BY x DESC NULLS LAST</code> matches neither direction, so Postgres sorts.', fix: 'Index <code>(x DESC NULLS LAST)</code>. Or declare the column NOT NULL and drop the NULLS clause.' },
    { trap: 'Random UUID keys', why: 'Version 4 (random) UUIDs land at random leaf positions. Pages split everywhere and end up 50–70% full, and the cache holds fewer of the pages inserts touch. Sequential keys split only the rightmost page.', fix: 'Use a bigint identity or time-ordered UUIDs (UUIDv7). PG18 has a built-in <code>uuidv7()</code> function.' },
    { trap: 'Too many overlapping indexes', why: 'With <code>(a)</code>, <code>(a, b)</code> and <code>(a, b, c)</code>, every write updates all three. Each indexed column also blocks Heap-Only Tuple (HOT) updates, the cheap update path that skips index maintenance.', fix: 'Keep the widest index that serves your queries. Before dropping the others, check that <code>pg_stat_user_indexes.idx_scan = 0</code>.' }
  ],
  scenarios: [
    { title: 'Tenant dashboard: 2 s for 20 rows',
      symptom: 'A multi-tenant SaaS query <code>WHERE tenant_id = $1 AND created_at &gt; now() - interval \'30 days\' ORDER BY created_at DESC LIMIT 20</code> is slow for small tenants.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS) …;\n-- Index Scan Backward using events_created_tenant\n--   Index Cond: ((created_at > ...) AND (tenant_id = 42))   actual rows=20\n--   Buffers: shared hit=1650          ← 1,650 pages read for 20 rows`,
      cause: 'The index is <code>(created_at, tenant_id)</code>. The scan walks all tenants’ recent entries, newest first. It discards other tenants’ rows until it has found 20 for tenant 42.',
      fix: 'Index <code>(tenant_id, created_at)</code>. Postgres then descends once to tenant 42’s newest entry, reads 20 entries and stops.',
      fixCode: `CREATE INDEX CONCURRENTLY events_tenant_created\n  ON events (tenant_id, created_at);\nDROP INDEX CONCURRENTLY events_created_tenant;` },
    { title: 'Insert throughput halves after switching ids to UUID',
      symptom: 'The team moved primary keys from bigint to <code>gen_random_uuid()</code>. Write-ahead log (WAL) volume doubled, and the primary key index is 2× the expected size.',
      diagnose: `SELECT pg_size_pretty(pg_relation_size('orders_pkey'));\nSELECT * FROM pg_stat_wal;   -- wal_fpi (full-page images) up`,
      cause: 'Random keys touch random leaf pages, so pages split constantly and stay half empty. After each checkpoint, the first change to a page writes the whole 8 KB page to WAL (a full-page image). Random keys touch far more pages, so far more full-page images.',
      fix: 'Use time-ordered keys: UUIDv7, ULID or bigint. New entries then go to the rightmost leaf, which Postgres caches so it can skip the descent (fastpath).' },
    { title: 'Index-only scan regresses every afternoon',
      symptom: 'A report served by a covering index (one holding every column the query needs) takes 30 ms in the morning and 4 s by 3 p.m.',
      diagnose: `EXPLAIN (ANALYZE) …   -- Heap Fetches: 2,800,000\nSELECT last_autovacuum, n_ins_since_vacuum FROM pg_stat_user_tables WHERE relname = 'events';`,
      cause: 'Inserts and updates all day clear visibility-map bits. Autovacuum only runs at night. The planner still picks an index-only scan, but every row needs a heap visit.',
      fix: 'Tune autovacuum per table so it runs often enough to keep the visibility map current.',
      fixCode: `ALTER TABLE events SET (\n  autovacuum_vacuum_insert_scale_factor = 0.01,\n  autovacuum_vacuum_scale_factor = 0.02);` }
  ],
  puzzles: [
    { kind: 'concept', q: 'The index is on (tenant_id, status, created_at). Which set of conditions lets ALL three columns shorten the scan?', options: ['tenant_id = 7 AND created_at &gt; X', 'tenant_id = 7 AND status = \'paid\' AND created_at &gt; X', 'status = \'paid\' AND created_at &gt; X', 'tenant_id &gt; 7 AND status = \'paid\''], answer: 1, explain: 'A column shortens the scan only while every column to its left has an equality condition. In A, status has no condition, so created_at is only a filter on tenant 7’s entries. In D, the range on tenant_id ends the narrowing.' },
    { kind: 'concept', q: 'You ran <code>VACUUM orders</code>, then <code>UPDATE orders SET total = total + 1 WHERE tenant_id = 3</code>. Now <code>SELECT created_at, total … WHERE tenant_id = 3</code> uses the covering index o_cov. What does EXPLAIN ANALYZE show? (Try it with the presets.)', options: ['Seq Scan', 'Index Only Scan, Heap Fetches 0', 'Index Only Scan, Heap Fetches &gt; 0', 'Error'], answer: 2, explain: 'It is still an Index Only Scan, because total is an INCLUDE column. But the updated pages lost their all-visible bit. So Postgres checks every entry against the heap.' },
    { kind: 'predict', q: 'Does this use a backward index scan or a sort?', code: `EXPLAIN (COSTS OFF)\nSELECT id FROM orders WHERE tenant_id = 7\nORDER BY created_at DESC NULLS LAST LIMIT 5;`, options: ['Index Scan Backward, no sort', 'Sort on top of an index scan', 'Seq Scan + Sort only', 'Error'], answer: 1, explain: 'Read backward, the index gives DESC NULLS FIRST. NULLS LAST doesn’t match, so a <b>Sort</b> appears. Here it sits on top of a bitmap scan for tenant 7.' },
    { kind: 'predict', q: 'What is the ratio of index sizes without and with deduplication, on a status column with 4 values (20k rows)?', code: `CREATE INDEX a ON orders (status);\nCREATE INDEX b ON orders (status) WITH (deduplicate_items = off);\nSELECT pg_relation_size('b') / pg_relation_size('a') AS ratio;`, options: ['1', '~3', '~10', '~50'], answer: 1, explain: 'About <b>3×</b>. With deduplication, each distinct key is stored once in a posting list (the key plus many 6-byte TIDs). Without it, every row gets a full index entry.' },
    { kind: 'concept', q: 'What does INCLUDE (total) change compared with (tenant_id, created_at, total)?', options: ['Nothing', 'total is in leaf pages only and not part of the sort/uniqueness', 'total becomes searchable', 'The index becomes a hash index'], answer: 1, explain: 'INCLUDE columns are payload. They enable index-only scans. They are not stored in internal pages. Postgres can’t use them to bound the scan (the <i>Index Cond</i> in EXPLAIN), and they don’t count toward UNIQUE.' },
    { kind: 'concept', q: 'Why does a range scan never climb back to the root to reach the next leaf?', options: ['Leaves are contiguous on disk', 'Each leaf has a right-sibling link', 'The planner preloads all leaves', 'Internal pages are cached'], answer: 1, explain: 'Postgres uses Lehman–Yao B-link trees. Every page links to its right neighbor and stores a high key (the upper bound for that page). Scans walk sideways and stay correct during concurrent splits.' }
  ],
  interview: [
    { q: 'Walk through a B-tree lookup in Postgres.', a: '<ul><li>Read the metapage (the index’s first page) to find the root.</li><li>Binary-search the root for the child pointer (downlink); repeat in each internal page.</li><li>In the leaf, binary-search for the first match.</li><li>Read each match’s heap row at its TID (skipped by an index-only scan on all-visible pages).</li><li>A range scan follows right-sibling links until an entry passes the upper bound.</li></ul>', lvl: 'core' },
    { q: 'Explain the leftmost-prefix rule precisely.', a: '<p>Conditions with <code>=</code> (or IN) on leading columns narrow the scan. The first column with a range condition still narrows it, by setting the start and stop points. Columns after it are only checked as filters on the entries in that range.</p><p>A column with no condition stops the narrowing for every column after it. The exception is PG18 skip scan: it probes each distinct value of the unconstrained leading columns. That works well when those columns have few distinct values.</p>', fu: 'How do you order (status, tenant_id, created_at)? (Equality columns first. Usually the most selective, the one that filters out the most rows, goes first, unless another query needs a different prefix. The range column goes last.)', lvl: 'deep' },
    { q: 'What makes an index-only scan actually index-only?', a: '<p>Every column the query references must be in the index, as a key or INCLUDE column. And the heap page must be marked all-visible in the visibility map. Otherwise Postgres fetches the heap row to check visibility. The <code>Heap Fetches</code> line in EXPLAIN ANALYZE shows how often that happened.</p>', lvl: 'core' },
    { q: 'What happens on a page split?', a: '<p>When a leaf is full, Postgres first tries to make room:</p><ul><li>It deletes entries for dead rows. PG14+ bottom-up deletion targets old row versions left by updates.</li><li>It deduplicates repeated keys (PG13+).</li></ul><p>If the page is still full, Postgres splits it. It moves about half the entries to a new right page (far fewer when inserting at the rightmost page). It sets the sibling links and high key, then adds a downlink to the parent, which may split in turn. A root split adds a level.</p>', lvl: 'deep' },
    { q: 'What is B-tree deduplication?', a: '<p>PG13+ merges duplicate keys into one posting-list entry: the key plus a sorted array of TIDs. Postgres does this lazily, only when a page would otherwise split. It shrinks indexes on columns with few distinct values, and indexes full of old row versions kept by Multi-Version Concurrency Control (MVCC). Unique indexes use it for those versions too.</p><p>It is unavailable for indexes with INCLUDE columns and for some types: numeric, jsonb, float4/float8, and nondeterministic collations.</p>', lvl: 'deep' },
    { q: 'Why can an index on (a, b) serve ORDER BY a DESC, b DESC but not a DESC, b ASC?', a: '<p>A backward scan reverses all columns at once. Mixed directions need an index declared <code>(a DESC, b ASC)</code> (or its exact reverse), or a Sort step. PG13+ Incremental Sort lowers that cost when the leading column is already in order.</p>', lvl: 'core' },
    { q: 'B-tree fillfactor: when should you change it?', a: '<p>Fillfactor is how full Postgres packs leaf pages during a build or a rightmost split. The B-tree default is 90.</p><ul><li>Always-increasing keys (identity, timestamps) can use 100: only the rightmost page gets inserts.</li><li>Random inserts, or updates of indexed values, benefit from 70–80. The free space delays splits.</li></ul>', lvl: 'deep' },
    { q: 'How do you find unused or duplicate indexes?', a: '<ul><li>Check <code>pg_stat_user_indexes.idx_scan</code> on every replica, since the last stats reset.</li><li>Compare <code>indkey</code> in <code>pg_index</code> to find indexes that are a prefix of another.</li><li>Keep indexes that back constraints.</li><li>Drop the rest with <code>DROP INDEX CONCURRENTLY</code>.</li></ul>', lvl: 'core' },
    { q: 'Why can an index bloat even without deletes?', a: '<ul><li>Every non-HOT update adds a new index entry. The old entry stays until VACUUM removes it.</li><li>Splits caused by random keys leave half-full pages.</li><li>VACUUM recycles empty pages but never merges half-full ones.</li></ul><p><code>REINDEX CONCURRENTLY</code> (PG12+) rebuilds the index without blocking writes.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'JPA: declare the composite index in the right order', lang: 'java', code: `@Entity
@Table(name = "events", indexes = {
  // equality column first, range/sort column last
  @Index(name = "events_tenant_created", columnList = "tenant_id, created_at DESC")
})
class Event {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
  @Column(name = "tenant_id") long tenantId;
  @Column(name = "created_at") Instant createdAt;
}

// served by one descent + LIMIT
List<Event> findTop20ByTenantIdOrderByCreatedAtDesc(long tenantId);`, note: 'Hibernate creates <code>@Index</code> only when it generates the schema. In production, create indexes in Flyway or Liquibase migrations with <code>CONCURRENTLY</code>, which must run outside a transaction.' }
  ]
});
