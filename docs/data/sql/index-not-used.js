IA.register({
  track: 'sql',
  slug: 'index-not-used',
  title: 'Why isn’t my index used?',
  tagline: 'The planner uses an index only if two checks pass. It <b>can</b>: the condition matches the indexed expression, its operator class (the set of operators an index can answer) and its collation (text sort order). And it <b>wants to</b>: its row estimate says the index beats reading the whole table (a seq scan). Every “ignored index” fails one of the two.',
  tldr: {
    problem: 'An index exists, but EXPLAIN says Seq Scan and the query takes seconds. Or it was fast yesterday, and nothing in the code changed.',
    model: 'Two gates. <b>Matchability</b>: the condition has the form <code>indexed_expr operator constant</code>. The column is untouched, the operator belongs to the index’s operator class (opclass), and the collation is the same. <b>Cost</b>: the planner compares the estimated cost of an index scan (random page reads for each matching row) with reading the whole table sequentially. Stale statistics, skew and generic plans distort that estimate.',
    hook: '“The column is a bigint and we pass a Long. Why the seq scan?” Hibernate actually bound a BigDecimal. Postgres ran <code>(id)::numeric = $1</code>, and a cast on the column hides it from the index.',
    facts: [
      { v: '~5–10%', l: 'rough selectivity (share of rows matched) above which a seq scan tends to beat an index scan. The real cut-off depends on physical row order, row width, cache and page-cost settings' },
      { v: '5', l: 'executions of a prepared statement before Postgres considers a generic plan. pgJDBC (the Postgres JDBC driver) also defaults to a prepare threshold of 5' },
      { v: 'can vs want', l: 'turning off seq scans in a session is a test, not a fix. If the index is still not used, the planner <i>can’t</i> use it' }
    ]
  },
  intro: {
    what: 'Postgres does not use an index only because one exists. The <b>planner</b> first checks whether the index can answer the condition at all. Then it estimates whether the index is faster than reading the whole table. <code>EXPLAIN</code> shows you its decision.',
    analogy: { icon: '🗺️', title: 'A book index vs reading the book', text: 'To find every page that mentions “the”, you read the whole book: the index would send you to nearly every page anyway. And the index lists words alphabetically. If you look for “words ending in -ing”, that order can’t help at all.' },
    steps: [
      { t: 'Ask Postgres what it will do', d: 'EXPLAIN shows the plan. EXPLAIN ANALYZE also runs the query and shows the real row counts.', code: 'EXPLAIN ANALYZE\nSELECT * FROM users\nWHERE email = \'a@x.io\';' },
      { t: 'Leave the column bare', d: 'Wrapping the column in a function or cast hides it from the index.', code: '-- no:  WHERE lower(email) = …\n-- yes: an index ON (lower(email))' },
      { t: 'Compare estimate vs actual', d: 'In EXPLAIN ANALYZE, compare <code>rows=</code> (the estimate) with <code>actual rows=</code>. A large gap means the statistics are wrong.' },
      { t: 'Refresh statistics', d: 'Autovacuum (the background maintenance process) refreshes them automatically. After a bulk load, run ANALYZE yourself.', code: 'ANALYZE users;' }
    ],
    terms: [
      ['planner', 'The part of Postgres that picks how to run a query, based on estimated cost.'],
      ['selectivity', 'The fraction of rows a condition keeps. A low fraction means the condition is selective, so an index is more likely to help.'],
      ['statistics', 'Per-column summaries that ANALYZE builds from a sample: most common values, a histogram, and the number of distinct values (n_distinct).'],
      ['sargable', 'Short for “search-argument-able”: a condition an index can use. The column is bare, the operator fits the index, and a constant is on the other side.'],
      ['generic plan', 'A plan for a prepared statement, built without the parameter values and reused for every value.']
    ]
  },
  visual: {
    title: 'The “why is my index ignored?” checker',
    caption: 'Pick a symptom, then press Play to watch the planner’s two gates. Switch to “fixed” to see what changes. Each case has a matching playground preset that you can run on a real database.'
  },
  playground: {
    setup: `
CREATE TABLE users (id bigint PRIMARY KEY, email text NOT NULL, country text NOT NULL,
                    phone text, status text NOT NULL, created_at timestamptz NOT NULL);
INSERT INTO users
SELECT g, 'user' || g || CASE WHEN g % 3 = 0 THEN '@gmail.com' ELSE '@corp.io' END,
       (ARRAY['US','DE','IN'])[1 + g % 3], '+1555' || lpad(g::text, 7, '0'),
       CASE WHEN g % 500 = 0 THEN 'pending' ELSE 'active' END,
       timestamptz '2025-01-01' + g * interval '10 minutes'
FROM generate_series(1, 50000) g;
CREATE INDEX u_email   ON users (email);
CREATE INDEX u_phone   ON users (phone);
CREATE INDEX u_created ON users (created_at);
CREATE INDEX u_status  ON users (status);
CREATE INDEX u_pending ON users (created_at) WHERE status = 'pending';
CREATE TABLE tiny (id int PRIMARY KEY, name text);
INSERT INTO tiny SELECT g, 'n' || g FROM generate_series(1, 10) g;
ANALYZE users; ANALYZE tiny;`,
    presets: [
      { label: 'Function / cast on column', sql: `EXPLAIN (COSTS OFF) SELECT * FROM users WHERE created_at::date = '2025-03-01';
EXPLAIN (COSTS OFF) SELECT * FROM users
WHERE created_at >= '2025-03-01' AND created_at < '2025-03-02';`, note: 'Rewrite the cast as a half-open range on the bare column. Also, <code>::date</code> of a timestamptz depends on the session TimeZone.' },
      { label: 'Type mismatch', sql: `EXPLAIN (COSTS OFF) SELECT * FROM users WHERE id = 42.0;     -- numeric literal
EXPLAIN (COSTS OFF) SELECT * FROM users WHERE id = 42;       -- integer: fine`, note: 'Postgres runs <code>(id)::numeric = 42.0</code>. It casts the <b>column</b> to numeric, because the index’s operator family (its group of compatible opclasses) has no bigint = numeric operator. From Java, this happens when you bind a BigDecimal.' },
      { label: 'Leading wildcard', sql: `EXPLAIN (COSTS OFF) SELECT * FROM users WHERE email LIKE '%@gmail.com';
EXPLAIN (COSTS OFF) SELECT * FROM users WHERE email LIKE 'user42@%';
DROP INDEX IF EXISTS u_rev;
CREATE INDEX u_rev ON users (reverse(email) text_pattern_ops);
EXPLAIN (COSTS OFF) SELECT * FROM users WHERE reverse(email) LIKE reverse('%@gmail.com');`, note: 'A pattern anchored on the left becomes an index range (<code>&gt;= \'user42@\' AND &lt; \'user42A\'</code>). This database uses the C collation (plain byte order), so a plain B-tree supports it. Under en_US.UTF-8 you need <code>text_pattern_ops</code>. For <code>%x%</code>, use a trigram index from the pg_trgm extension.' },
      { label: 'Low selectivity / small table', sql: `EXPLAIN (COSTS OFF) SELECT * FROM users WHERE status = 'active';    -- 99.8% of rows
EXPLAIN (COSTS OFF) SELECT * FROM users WHERE status = 'pending';   -- 0.2%
EXPLAIN (COSTS OFF) SELECT * FROM tiny WHERE id = 3;                -- 1 page`, note: 'Same index, opposite choices. A seq scan of a 1-page table is one page read. The index path needs at least two.' },
      { label: 'OR conditions', sql: `EXPLAIN (COSTS OFF) SELECT * FROM users
WHERE email = 'user42@corp.io' OR phone = '+15550000042';
EXPLAIN (COSTS OFF) SELECT * FROM users
WHERE email = 'user42@corp.io' OR lower(country) = 'de';`, note: 'Each OR branch needs its own usable index (combined by BitmapOr). If one branch has no usable index, the whole condition becomes a filter on a seq scan. Fix that branch, or split the query into a UNION ALL.' },
      { label: 'Stale stats', sql: `DROP TABLE IF EXISTS ev;
CREATE TABLE ev (id int, status text);
CREATE INDEX ON ev (status);
ANALYZE ev;                        -- stats taken while empty
INSERT INTO ev SELECT g, CASE WHEN g % 1000 = 0 THEN 'pending' ELSE 'done' END
FROM generate_series(1, 100000) g;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF) SELECT * FROM ev WHERE status = 'done';`, note: 'The planner does not know that 99.9% of rows are “done”, so it picks a bitmap index scan. Run <code>ANALYZE ev;</code> on its own, then this EXPLAIN again: the plan switches to a seq scan. PGlite has no autovacuum, so the statistics stay stale until you do.' },
      { label: 'Generic plan + partial index', sql: `DEALLOCATE ALL;
PREPARE q(text) AS SELECT id FROM users WHERE status = $1 AND created_at > '2025-06-01';
SET plan_cache_mode = force_custom_plan;
EXPLAIN (COSTS OFF) EXECUTE q('pending');
SET plan_cache_mode = force_generic_plan;
EXPLAIN (COSTS OFF) EXECUTE q('pending');
RESET plan_cache_mode;`, note: 'Custom plan: the planner sees <code>\'pending\'</code> and uses the partial index <code>u_pending</code> (an index on only the rows that match its WHERE clause). Generic plan: <code>$1</code> could be any value. The planner can’t prove the partial index applies, so it falls back to <code>u_status</code>.' }
    ]
  },
  gotchas: [
    { trap: 'Function or cast on the indexed column', code: `WHERE date(created_at) = '2025-03-01'\nWHERE lower(email) = $1\nWHERE id::text = $1`, why: 'The index stores <code>created_at</code>, not <code>date(created_at)</code>. The planner matches an index only on the exact expression it was built on.', fix: 'Move the work to the constant side, e.g. a range on the bare column. Or create an expression index (an index on the computed value) on exactly that expression.' },
    { trap: 'Parameter type differs from the column', why: 'When no index operator fits both types, Postgres casts the column side. Examples: bigint vs numeric, or a text column vs a value bound as another type.', fix: 'Bind the Java type that matches the column (Long, not BigDecimal). In EXPLAIN Filter lines, look for <code>(col)::numeric</code> or <code>(col)::text</code>.' },
    { trap: 'LIKE prefix under a non-C collation', code: `CREATE INDEX ON users (email);           -- en_US.UTF-8\nWHERE email LIKE 'user42@%'               -- can't use it`, why: 'Linguistic collations (language-aware sort orders such as en_US) don’t sort byte by byte. So the strings that share a prefix are not one contiguous range in the index.', fix: 'Add <code>CREATE INDEX ON users (email text_pattern_ops)</code>, or use <code>COLLATE "C"</code> (byte order). Keep the normal index too if you need <code>&lt;</code> or ORDER BY in the locale order.' },
    { trap: 'Low selectivity', why: 'Fetching 30% of rows through an index means a random read of most table pages (the heap). That is slower than one sequential pass.', fix: 'This is correct behavior. If the query needs only a few columns, a covering index can still win: an index-only scan answers from the index alone. Otherwise accept the seq scan or narrow the query.' },
    { trap: 'Stale or missing statistics', why: 'After bulk loads, big deletes, or on new partitions, the planner works from old numbers. It also treats correlated columns (city, zip) as independent.', fix: '<ul><li>Run <code>ANALYZE</code> after bulk changes.</li><li>Raise <code>default_statistics_target</code>, or one column’s target with <code>SET STATISTICS</code>.</li><li>Use <code>CREATE STATISTICS</code> (PG10+) for correlated columns.</li></ul>' },
    { trap: 'Generic plans for skewed data', why: 'After 5 executions, a prepared statement may switch to a generic plan. Postgres does this if the generic plan’s estimated cost isn’t worse than the average custom plan. A generic plan can’t use partial indexes keyed on the parameter, and it ignores differences between values.', fix: 'Set <code>plan_cache_mode = force_custom_plan</code> (PG12+) for that role or statement. If the value never changes, write it as a literal instead of a parameter.' },
    { trap: 'Planner cost settings tuned for spinning disks', why: 'The default <code>random_page_cost = 4</code> assumes a random page read costs 4× a sequential one. On solid-state drives (SSD, NVMe) with a warm cache, the ratio is closer to 1.1–1.5. So the planner overprices index scans.', fix: 'Set <code>random_page_cost</code> and <code>effective_cache_size</code> (how much data the OS and Postgres can cache) to match your hardware. Test on a replica first.' }
  ],
  scenarios: [
    { title: 'Order lookup went from 1 ms to 4 s after a “harmless” DTO refactor',
      symptom: 'The 99th-percentile latency (p99) of <code>GET /orders/{id}</code> jumped. The new data transfer object (DTO) passes the id as a <code>BigDecimal</code>.',
      diagnose: `-- auto_explain logs this plan:\nSeq Scan on orders  Filter: ((id)::numeric = $1)`,
      cause: 'pgJDBC binds a BigDecimal as numeric. No index operator compares bigint with numeric, so Postgres casts the column and scans every row.',
      fix: 'Bind a <code>Long</code>. Add a test that checks the plan (or the parameter type) of hot queries.',
      fixCode: `-- what you want to see\nIndex Scan using orders_pkey on orders  Index Cond: (id = $1)` },
    { title: 'Queue worker latency spikes at the 10th poll',
      symptom: 'The first nine polls take 0.3 ms. From the tenth on, each takes 900 ms. Restarting the worker makes the next nine polls fast again.',
      diagnose: `SELECT generic_plans, custom_plans FROM pg_prepared_statements;   -- in that session\n-- EXPLAIN EXECUTE shows: Index Cond: created_at > …  Filter: (status = $1)`,
      cause: 'From the 5th execution (<code>prepareThreshold</code>), pgJDBC uses a server-side prepared statement. Postgres planned that statement 5 times with the real value, then chose a generic plan. That plan can’t use the partial index <code>WHERE status = \'pending\'</code>.',
      fix: 'Put the literal in the SQL, because the status is constant for this query. Or set <code>plan_cache_mode = force_custom_plan</code> for the worker role.',
      fixCode: `ALTER ROLE queue_worker SET plan_cache_mode = force_custom_plan;\n-- or: WHERE status = 'pending' (literal) AND run_at <= now()` },
    { title: 'Nightly report flips to a 40-minute nested loop',
      symptom: 'After a large import, a report that took 2 minutes picks a nested loop with an index scan on the inner side. It now runs for 40 minutes.',
      diagnose: `EXPLAIN (ANALYZE) …\n-- Index Scan on events (rows=12) (actual rows=1840000 loops=310)\nSELECT last_analyze, last_autoanalyze, n_mod_since_analyze FROM pg_stat_user_tables WHERE relname = 'events';`,
      cause: 'The import added 8 M rows, and autoanalyze (autovacuum’s automatic ANALYZE) had not run yet. So the planner estimated 12 rows per loop instead of 1.8 M.',
      fix: 'Run <code>ANALYZE</code> as the last step of every bulk load. Lower <code>autovacuum_analyze_scale_factor</code> for that table.' },
    { title: 'Login by email does a seq scan on 30M users',
      symptom: 'The login query <code>WHERE lower(email) = lower(?)</code> is slow. There is a unique index on <code>email</code>.',
      diagnose: `EXPLAIN SELECT id FROM users WHERE lower(email) = lower('A@x.io');\n-- Seq Scan  Filter: (lower(email) = 'a@x.io')`,
      cause: 'The index is on <code>email</code>, but the query filters on <code>lower(email)</code>.',
      fix: '<ul><li>Create a unique expression index on <code>lower(email)</code>. It also stops two case variants of one address from both registering.</li><li>Or store emails already lowercased.</li><li>Or use a citext (case-insensitive text) column.</li></ul>',
      fixCode: `CREATE UNIQUE INDEX CONCURRENTLY users_email_lower_uq\n  ON users (lower(email));` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Which plan?', code: `EXPLAIN (COSTS OFF) SELECT * FROM users WHERE id = 42.0;`, options: ['Index Scan using users_pkey', 'Seq Scan with (id)::numeric = 42.0', 'Bitmap Index Scan', 'Error: type mismatch'], answer: 1, explain: '<code>42.0</code> is a numeric literal. Postgres converts the bigint column to numeric, so the index on <code>id</code> can’t be used.' },
    { kind: 'predict', q: 'status = \'active\' matches 99.8% of rows, and there is an index on status. Plan?', code: `EXPLAIN (COSTS OFF) SELECT * FROM users WHERE status = 'active';`, options: ['Index Scan using u_status', 'Bitmap Heap Scan', 'Seq Scan', 'Index Only Scan'], answer: 2, explain: 'Reading nearly every row through an index costs more than one sequential pass. The planner’s choice is correct.' },
    { kind: 'predict', q: 'Two indexed columns joined with OR. Plan?', code: `EXPLAIN (COSTS OFF) SELECT * FROM users\nWHERE email = 'user42@corp.io' OR phone = '+15550000042';`, options: ['Seq Scan', 'BitmapOr of two Bitmap Index Scans', 'Index Scan using u_email only', 'Error'], answer: 1, explain: 'Each branch has a usable index, so Postgres combines two bitmaps with BitmapOr. Make one branch unindexable (e.g. <code>lower(country) = …</code>) and the plan falls back to a seq scan.' },
    { kind: 'predict', q: 'With a generic plan, which index does this use?', code: `PREPARE q(text) AS SELECT id FROM users WHERE status = $1 AND created_at > '2025-06-01';\nSET plan_cache_mode = force_generic_plan;\nEXPLAIN (COSTS OFF) EXECUTE q('pending');`, options: ['u_pending (partial)', 'u_status, then Filter on created_at', 'u_created only', 'Seq Scan'], answer: 1, explain: 'To use the partial index, the planner must prove <code>status = \'pending\'</code>. It can’t prove that for <code>$1</code>. So it uses <code>u_status</code> (Index Cond <code>status = $1</code>) and filters on created_at. A custom plan uses the small <code>u_pending</code> instead.' },
    { kind: 'predict', q: 'A 10-row table with a primary key. Plan for id = 3?', code: `EXPLAIN (COSTS OFF) SELECT * FROM tiny WHERE id = 3;`, options: ['Index Scan using tiny_pkey', 'Seq Scan', 'Bitmap Heap Scan', 'Index Only Scan'], answer: 1, explain: 'The whole table fits in one page. One page read is cheaper than walking the index and then reading the table page.' },
    { kind: 'concept', q: 'You run <code>SET enable_seqscan = off</code> and EXPLAIN still shows a Seq Scan. What does that tell you?', options: ['Stats are stale', 'The index can’t be used for this predicate at all', 'The table is too small', 'random_page_cost is too high'], answer: 1, explain: 'With seq scans disabled, the planner picks any usable index. (PG18+ counts disabled nodes; older versions add a huge cost.) If it still picks a seq scan, the condition can’t match: a cast, function, operator, collation or wildcard problem.' }
  ],
  interview: [
    { q: 'An index exists but EXPLAIN shows a Seq Scan. Walk me through your diagnosis.', a: '<ol><li><b>Can it match?</b> <code>SET enable_seqscan = off</code> separates “can’t” from “won’t”. In the Filter line, look for:<ul><li>a cast or function on the column;</li><li>an operator outside the opclass (e.g. <code>-&gt;&gt;</code> against a Generalized Inverted Index, GIN);</li><li>LIKE with a leading wildcard, or under a non-C collation;</li><li>an OR with an unindexable branch;</li><li>a partial-index predicate that the query doesn’t imply;</li><li>a multicolumn index whose leading column isn’t constrained (PG18+ can sometimes skip-scan it if that column has few distinct values).</li></ul></li><li><b>If it can:</b> compare estimated and actual rows with EXPLAIN (ANALYZE, BUFFERS). Look for stale statistics, correlated columns, skew and generic plans.</li><li><b>Then</b> check the cost settings (random_page_cost, effective_cache_size) and the table size.</li></ol>', lvl: 'core' },
    { q: 'Why does a cast on the column prevent index use, but a cast on the constant doesn’t?', a: '<p>An index stores the column’s values, sorted by the rules of its opclass. <code>col::numeric</code> is a different expression, and no index exists on it. A cast on the constant is computed once at plan time, which leaves <code>col op const</code>. Types in the same operator family compare without a cast (int4 vs int8, date vs timestamp). bigint vs numeric doesn’t.</p>', lvl: 'deep' },
    { q: 'When is a seq scan the right choice even with a good index?', a: '<p>When a large fraction of rows qualifies, when the table is tiny, or when the query needs most pages anyway. Sequential reads are cheaper per page, and there is no index to walk. For moderate selectivity, a bitmap heap scan is the middle ground. It reads the matching table pages in physical order.</p>', lvl: 'core' },
    { q: 'Explain custom vs generic plans and how they slow down Java apps.', a: '<p>For a prepared statement, Postgres plans the first 5 executions with the actual values (custom plans). After that, it may cache a generic plan if its estimated cost isn’t higher than the average custom plan. A generic plan can’t use per-value statistics or partial indexes tied to the parameter. pgJDBC switches to server-side prepares after <code>prepareThreshold</code> (default 5) uses. So “slow after a few calls” is the typical sign. Fix it with <code>plan_cache_mode</code> (PG12+), or use literals for constant conditions.</p>', fu: 'How do you see which plan a session uses? (PG14+: the generic_plans and custom_plans columns of pg_prepared_statements. Or run EXPLAIN EXECUTE.)', lvl: 'deep' },
    { q: 'How do OR conditions interact with indexes?', a: '<p>Postgres can combine one index per OR branch with a BitmapOr. If any branch has no usable index, it must seq scan. Two rewrites help. Use UNION (UNION ALL only if no row can match both branches). Or, for one column, use <code>IN (…)</code>: it becomes <code>= ANY(array)</code>, a single index condition.</p>', lvl: 'core' },
    { q: 'What do you check when estimates are off by 100×?', a: '<ul><li>The last analyze time and <code>n_mod_since_analyze</code> (rows changed since then).</li><li>The statistics target of skewed columns.</li><li>Correlated conditions: extended statistics (dependencies, ndistinct, mcv).</li><li>Expressions without statistics: add an expression index, or expression statistics (PG14+).</li><li>Functions declared with a wrong ROWS estimate or volatility.</li><li>Parameters in generic plans.</li></ul>', lvl: 'deep' },
    { q: 'Why can a LIKE \'abc%\' fail to use a B-tree index?', a: '<p>Under a non-C collation, the index order isn’t byte order. So the strings that share a prefix aren’t one contiguous range. Use an index with <code>text_pattern_ops</code> (or <code>varchar_pattern_ops</code>), or <code>COLLATE "C"</code>. Also, in a generic plan the planner can’t tell that a parameterized pattern is anchored on the left.</p>', lvl: 'core' },
    { q: 'How does random_page_cost change plans?', a: '<p>It is the planner’s cost of reading one page out of order, relative to a sequential read (default 4.0, vs seq_page_cost 1.0). On SSDs, lowering it to ~1.1 makes index and bitmap scans look cheaper. The planner then picks them for larger fractions of the table. Set it together with <code>effective_cache_size</code> to match reality, per tablespace if storage differs.</p>', lvl: 'deep' },
    { q: 'How would you catch “index not used” regressions before production?', a: '<ul><li>Production-sized data in staging.</li><li><code>auto_explain</code> with <code>log_min_duration</code>, which logs the plans of slow queries.</li><li><code>pg_stat_statements</code> compared release by release.</li><li>Integration tests that EXPLAIN critical queries and assert on the plan node or the <code>Index Cond</code>.</li><li>A check that parameters are bound with the column’s type.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Bind the right type (Spring Data JPA)', lang: 'java', code: `// BAD: BigDecimal param against a bigint column → (id)::numeric = $1 → seq scan
@Query(value = "SELECT * FROM orders WHERE id = :id", nativeQuery = true)
Optional<Order> find(@Param("id") BigDecimal id);

// GOOD
@Query(value = "SELECT * FROM orders WHERE id = :id", nativeQuery = true)
Optional<Order> find(@Param("id") Long id);`, note: 'The same trap applies to a <code>String</code> bound to a <code>uuid</code> or <code>int</code> column. Without the <code>stringtype=unspecified</code> setting, you get an error or a cast.' },
    { title: 'Generic-plan control in Hikari / pgJDBC', lang: 'java', code: `HikariConfig cfg = new HikariConfig();
cfg.setJdbcUrl("jdbc:postgresql://db/app?prepareThreshold=5");
// per-connection override for skew-sensitive workloads (PG12+)
cfg.setConnectionInitSql("SET plan_cache_mode = force_custom_plan");

// or only for one role:
// ALTER ROLE queue_worker SET plan_cache_mode = force_custom_plan;`, note: '<code>prepareThreshold=0</code> turns off server-side prepares entirely, so Postgres re-plans every statement at some CPU cost. With PgBouncer in transaction mode, also check its prepared-statement support (1.21+).' },
    { title: 'Assert the plan in an integration test', lang: 'java', code: `@Test
void orderLookupUsesPrimaryKey() {
  String plan = jdbc.queryForList(
      "EXPLAIN (FORMAT TEXT) SELECT * FROM orders WHERE id = ?", String.class, 42L)
    .stream().collect(Collectors.joining("\\n"));
  assertThat(plan).contains("Index Scan using orders_pkey");
}` }
  ]
});
