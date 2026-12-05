IA.register({
  track: 'sql',
  slug: 'index-types',
  title: 'Index types: GIN, GiST, BRIN, hash, partial, expression',
  tagline: 'A B-tree answers <code>=</code>, <code>&lt;</code>, <code>BETWEEN</code> and ORDER BY. Other questions need a different index type (<b>access method</b>): “contains”, “overlaps”, “near”, “matches words”, or “in this huge append-only time range”. Partial and expression indexes then let you index <i>exactly</i> what the query asks for.',
  tldr: {
    problem: 'A B-tree on a jsonb, array or tsvector column can’t serve <code>@&gt;</code> or <code>@@</code>. A 40 GB B-tree on a log table’s timestamp costs more disk and write time than it saves. An index on <code>email</code> does nothing for <code>lower(email) = ?</code>.',
    model: '<b>The operator in your WHERE decides the index type.</b><ul><li>GIN: an inverted index, mapping each element to its rows.</li><li>GiST: a tree of bounding boxes, for overlap and nearest.</li><li>BRIN: min/max per block of pages; tiny, but needs rows stored in column order.</li><li>Hash: equality only.</li><li>Partial: an index with a WHERE. Expression: an index on a computed value.</li></ul>',
    hook: '“We added a GIN index on attrs, but the query still does a sequential (seq) scan.” It used <code>attrs-&gt;&gt;\'color\' = \'red\'</code>, which no GIN operator class supports. <code>attrs @&gt; \'{"color":"red"}\'</code> can use the index.',
    facts: [
      { v: '~90×', l: 'smaller in the playground: BRIN takes 24 kB and a B-tree ~2 MB on the same timestamp. The gap grows with the table' },
      { v: 'operator class', l: 'decides which operators an index supports. Examples: <code>jsonb_ops</code>, <code>jsonb_path_ops</code>, <code>text_pattern_ops</code>' },
      { v: 'PG10', l: 'hash indexes became crash-safe (written to the write-ahead log, WAL). Before PG10 a crash could corrupt them' }
    ]
  },
  intro: {
    what: 'Postgres has several kinds of index, each built for a different kind of question. The default B-tree handles “equal to” and “between”. Others answer “does this list contain X?”, “do these time ranges overlap?” or “which rows are near this point?”.',
    analogy: { icon: '🧰', title: 'Different finding aids', text: 'A dictionary (B-tree) finds a word by alphabetical order. A cookbook’s ingredient index (GIN) lists every recipe that uses each ingredient. A map grid (GiST) tells you which squares a region touches. A box label like “2019–2020 receipts” (BRIN) only says what range the box might hold, but it’s tiny.' },
    steps: [
      { t: 'Look at the operator', d: '<code>=</code> or <code>&lt;</code> → B-tree. <code>@&gt;</code>, <code>?</code>, <code>@@</code> → GIN. <code>&amp;&amp;</code>, <code>&lt;-&gt;</code> → GiST.', code: 'WHERE tags @> ARRAY[\'sql\']' },
      { t: 'Pick the access method', d: 'Name the index type with USING.', code: 'CREATE INDEX ON posts\n  USING gin (tags);' },
      { t: 'Index only some rows', d: 'A partial index holds only the rows that match its WHERE.', code: 'CREATE INDEX ON jobs (run_at)\n  WHERE status = \'pending\';' },
      { t: 'Index a computed value', d: 'The query must use exactly the same expression.', code: 'CREATE INDEX ON users\n  (lower(email));' }
    ],
    terms: [
      ['access method', 'The index type: btree, hash, gin, gist, spgist or brin.'],
      ['operator class (opclass)', 'Declares which operators and data type an index supports, e.g. <code>jsonb_path_ops</code>.'],
      ['inverted index', 'Maps each element (word, array item, JSON key or value) to the list of rows that contain it.'],
      ['lossy', 'The index returns candidate rows or whole pages. Postgres must recheck each candidate against the real row.'],
      ['correlation', 'How closely the rows’ physical order on disk matches a column’s sort order, from -1 to 1 (<code>pg_stats.correlation</code>).']
    ]
  },
  visual: {
    title: 'How each index type answers a query',
    caption: 'Pick an index type and press Play. Each has a different shape: posting lists, bounding boxes, block-range summaries or hash buckets. Try BRIN on sorted and on shuffled data.'
  },
  extras: [
    { id: 'index-types-matrix', title: 'Which index supports what?', label: 'Comparison matrix', caption: 'Click what your query needs. The matrix highlights the index types that can serve it.' }
  ],
  playground: {
    setup: `
CREATE TABLE products (id int PRIMARY KEY, attrs jsonb, tags text[], descr text, email text, status text);
INSERT INTO products
SELECT g,
  jsonb_build_object('color', (ARRAY['red','blue','green'])[1 + g % 3], 'size', g % 5),
  ARRAY['t' || (g % 20), 't' || (g % 7)],
  'item ' || g || ' ' || (ARRAY['steel','wooden','plastic'])[1 + g % 3] || ' chair',
  'User' || g || '@Example.com',
  CASE WHEN g % 100 = 0 THEN 'pending' ELSE 'done' END
FROM generate_series(1, 20000) g;
CREATE INDEX p_attrs   ON products USING gin (attrs jsonb_path_ops);
CREATE INDEX p_tags    ON products USING gin (tags);
CREATE INDEX p_fts     ON products USING gin (to_tsvector('english', descr));
CREATE INDEX p_pending ON products (id) WHERE status = 'pending';
CREATE INDEX p_email   ON products (lower(email));
CREATE INDEX p_hash    ON products USING hash (email);
CREATE TABLE bookings (id int PRIMARY KEY, room int, during tstzrange,
  EXCLUDE USING gist (during WITH &&));
CREATE TABLE metrics (ts timestamptz, v float8);
INSERT INTO metrics SELECT timestamptz '2026-01-01' + g * interval '1 second', random()
FROM generate_series(1, 100000) g;
CREATE INDEX m_brin ON metrics USING brin (ts);
ANALYZE products; ANALYZE metrics;`,
    presets: [
      { label: 'GIN: jsonb / array / FTS', sql: `EXPLAIN (COSTS OFF) SELECT id FROM products WHERE attrs @> '{"color":"red","size":3}';
EXPLAIN (COSTS OFF) SELECT id FROM products WHERE tags @> ARRAY['t3'];
EXPLAIN (COSTS OFF) SELECT id FROM products
WHERE to_tsvector('english', descr) @@ to_tsquery('english', 'wooden & chairs');`, note: 'All three use a Bitmap Index Scan on a GIN index. Full-text search (FTS) reduced “chairs” to its stem, “chair”.' },
      { label: 'GIN: wrong operator', sql: `EXPLAIN (COSTS OFF) SELECT id FROM products WHERE attrs ->> 'color' = 'red';
EXPLAIN (COSTS OFF) SELECT id FROM products WHERE attrs @> '{"color":"red"}';`, note: '<code>-&gt;&gt;</code> returns text and isn’t a GIN operator, so Postgres does a seq scan. Containment (<code>@&gt;</code>) uses the index.' },
      { label: 'GiST: exclusion', sql: `DELETE FROM bookings;
INSERT INTO bookings VALUES (1, 1, '[2026-05-01 10:00, 2026-05-01 11:00)');
INSERT INTO bookings VALUES (2, 1, '[2026-05-01 10:30, 2026-05-01 12:00)');`, note: 'The second insert fails: “conflicting key value violates exclusion constraint”. A unique index can’t express “no overlap”, but a GiST exclusion constraint can. To check overlap per room, add <code>room WITH =</code>, which needs the btree_gist extension.' },
      { label: 'GiST: nearest neighbour', sql: `DROP TABLE IF EXISTS pts;
CREATE TABLE pts (id int, p point);
INSERT INTO pts SELECT g, point(g % 100, g / 100) FROM generate_series(1, 10000) g;
CREATE INDEX ON pts USING gist (p);
ANALYZE pts;
EXPLAIN (COSTS OFF) SELECT id FROM pts ORDER BY p <-> point(50, 50) LIMIT 3;
SELECT id, p FROM pts ORDER BY p <-> point(50.2, 50.1) LIMIT 3;`, note: '<code>ORDER BY p &lt;-&gt; …</code> is a k-nearest-neighbor (KNN) search. The index returns rows in distance order, so Postgres never sorts 10,000 distances.' },
      { label: 'BRIN vs B-tree', sql: `DROP INDEX IF EXISTS m_bt;
CREATE INDEX m_bt ON metrics (ts);
SELECT pg_size_pretty(pg_relation_size('m_brin')) AS brin, pg_size_pretty(pg_relation_size('m_bt')) AS btree;
DROP INDEX m_bt;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT count(*) FROM metrics WHERE ts >= '2026-01-01 10:00' AND ts < '2026-01-01 10:10';`, note: '24 kB vs ~2 MB. The BRIN plan is lossy: it reads whole block ranges. Look for <b>Heap Blocks: lossy=128</b> and many <i>Rows Removed by Index Recheck</i>.' },
      { label: 'Partial, expression, hash', sql: `EXPLAIN (COSTS OFF) SELECT id FROM products WHERE status = 'pending';
EXPLAIN (COSTS OFF) SELECT id FROM products WHERE lower(email) = 'user42@example.com';
EXPLAIN (COSTS OFF) SELECT id FROM products WHERE email = 'User42@Example.com';
SELECT pg_size_pretty(pg_relation_size('p_pending')) AS partial,
       pg_size_pretty(pg_relation_size('p_email'))   AS expr_btree,
       pg_size_pretty(pg_relation_size('p_hash'))    AS hash;`, note: 'The partial index holds only the 200 pending rows, so it takes 16 kB. Each query uses the index whose definition it matches exactly.' }
    ]
  },
  gotchas: [
    { trap: 'Operator doesn’t match the opclass', code: `CREATE INDEX ON t USING gin (attrs jsonb_path_ops);\nSELECT … WHERE attrs ? 'color';   -- ? not supported by jsonb_path_ops`, why: '<code>jsonb_path_ops</code> supports only <code>@&gt;</code>, <code>@?</code> and <code>@@</code>. In exchange it is smaller and faster for containment. The default <code>jsonb_ops</code> also supports the key-exists operators <code>?</code>, <code>?|</code>, <code>?&amp;</code>.', fix: 'Choose the opclass that supports your operators. For <code>attrs-&gt;&gt;\'k\' = v</code>, add an expression B-tree on <code>(attrs-&gt;&gt;\'k\')</code>.' },
    { trap: 'GIN write cost', why: 'One row with 50 tags inserts 50 index entries. The <code>fastupdate</code> option parks new entries in a pending list. Later, one unlucky insert or a vacuum merges the whole list, and that statement takes much longer.', fix: '<ul><li>Tune <code>gin_pending_list_limit</code>.</li><li>Turn <code>fastupdate</code> off for steady latency.</li><li>Avoid GIN on tables with very frequent writes.</li></ul>' },
    { trap: 'BRIN on uncorrelated data', why: 'Updates, backfills and out-of-order inserts break the physical column order. Then every block range spans the whole value range, and the index matches every range.', fix: '<ul><li>Check that <code>pg_stats.correlation</code> is close to ±1.</li><li>Use BRIN only for append-only data.</li><li>For a few outliers, consider <code>minmax_multi_ops</code> (PG14+), which stores several min/max intervals per range.</li></ul>' },
    { trap: 'Partial index predicate not implied', code: `CREATE INDEX ON jobs (run_at) WHERE status = 'pending';\nSELECT … WHERE status = $1;   -- generic plan: can't prove $1 = 'pending'`, why: 'The planner must prove that the query’s WHERE implies the index’s WHERE. A generic plan is built once and reused for any parameter value. With <code>$1</code> unknown, the proof fails.', fix: 'Write the literal in the query (<code>status = \'pending\'</code>). Or force per-value (custom) plans with <code>plan_cache_mode = force_custom_plan</code>.' },
    { trap: 'Expression mismatch', why: 'Postgres won’t use an index on <code>lower(email)</code> for <code>email ILIKE …</code> or <code>upper(email) = …</code>. The expression must match exactly, including casts.', fix: 'Write the query with the indexed expression everywhere. Or use a case-insensitive <code>citext</code> column or a nondeterministic collation.' },
    { trap: 'Hash index expectations', why: 'A hash index supports equality only. It has no ranges, no ORDER BY, no UNIQUE, no multi-column indexes and no index-only scans. For short keys it is rarely smaller than a B-tree.', fix: 'Consider it for long keys (URLs, tokens) that you only look up by equality, on PG10+. Otherwise use a B-tree.' }
  ],
  scenarios: [
    { title: 'Product search seq-scans 40M rows despite a GIN index',
      symptom: 'A filter API runs <code>WHERE attrs-&gt;&gt;\'brand\' = $1 AND attrs-&gt;&gt;\'color\' = $2</code>. The 95th-percentile latency (p95) is 4 s. The team added <code>USING gin (attrs)</code> last sprint.',
      diagnose: `EXPLAIN SELECT … WHERE attrs->>'brand' = 'acme';\n-- Seq Scan on products  Filter: ((attrs ->> 'brand') = 'acme')`,
      cause: '<code>-&gt;&gt;</code> followed by <code>=</code> is not an operator GIN can index. GIN on jsonb supports containment and key existence.',
      fix: 'Rewrite the filter as containment: one GIN probe handles both keys. Or add expression B-trees for the 2–3 most-queried keys.',
      fixCode: `WHERE attrs @> jsonb_build_object('brand', $1, 'color', $2)` },
    { title: 'Double-booked meeting rooms',
      symptom: 'Two teams booked Room 4 at overlapping times, even though the app checks for overlaps before inserting.',
      diagnose: `SELECT a.id, b.id FROM bookings a JOIN bookings b\n  ON a.room = b.room AND a.id < b.id AND a.during && b.during;`,
      cause: 'A check-then-insert race: both transactions checked at the same time, and neither saw the other’s row. A unique index can’t express “ranges must not overlap”.',
      fix: 'Add an exclusion constraint. The database then rejects any overlapping insert, even under concurrency.',
      fixCode: `CREATE EXTENSION btree_gist;\nALTER TABLE bookings ADD CONSTRAINT no_overlap\n  EXCLUDE USING gist (room WITH =, during WITH &&);` },
    { title: 'The 600 GB log table whose indexes were bigger than its data',
      symptom: 'An append-only <code>events</code> table has a 380 GB heap and a 240 GB B-tree on <code>created_at</code>. Disk alerts fire weekly.',
      diagnose: `SELECT correlation FROM pg_stats WHERE tablename = 'events' AND attname = 'created_at';   -- 0.9999`,
      cause: 'Time-ordered inserts leave the heap physically sorted by time, which is exactly what BRIN needs. The B-tree stored one entry per row, but reports scan whole hours, not single rows.',
      fix: 'Replace it with BRIN (tens of MB). Keep a B-tree only if you need single-row lookups by exact time. Partition by month so old data can be dropped cheaply.',
      fixCode: `CREATE INDEX CONCURRENTLY events_created_brin ON events\n  USING brin (created_at) WITH (pages_per_range = 64);\nDROP INDEX CONCURRENTLY events_created_at_idx;` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Does this use the jsonb_path_ops GIN index p_attrs?', code: `EXPLAIN (COSTS OFF)\nSELECT id FROM products WHERE attrs @> '{"color":"red","size":3}';`, options: ['Yes, Bitmap Index Scan on p_attrs', 'No, Seq Scan', 'Index Only Scan on p_attrs', 'Error: opclass'], answer: 0, explain: 'Containment is what <code>jsonb_path_ops</code> is for. GIN never does index-only scans. It always rechecks rows through a bitmap heap scan.' },
    { kind: 'predict', q: 'What happens on the second INSERT?', code: `INSERT INTO bookings VALUES (1, 1, '[2026-05-01 10:00, 2026-05-01 11:00)');\nINSERT INTO bookings VALUES (2, 1, '[2026-05-01 11:00, 2026-05-01 12:00)');\nSELECT count(*) FROM bookings;`, options: ['Exclusion violation', 'Both inserted (count 2)', 'Only first (count 1)', 'Syntax error'], answer: 1, explain: 'Half-open ranges include the start but not the end. <code>[10:00, 11:00)</code> and <code>[11:00, 12:00)</code> don’t overlap, so both rows are allowed: count <b>2</b>. That’s why <code>[)</code> is the right default for time slots.' },
    { kind: 'predict', q: 'Which index does this use?', code: `EXPLAIN (COSTS OFF)\nSELECT id FROM products WHERE email = 'User42@Example.com';`, options: ['p_email (lower(email))', 'p_hash', 'Seq Scan', 'p_pending'], answer: 1, explain: 'The expression index only matches <code>lower(email)</code>. The hash index on <code>email</code> serves plain equality.' },
    { kind: 'predict', q: 'Can the partial index p_pending (WHERE status = \'pending\') serve this?', code: `EXPLAIN (COSTS OFF)\nSELECT id FROM products WHERE status = 'done' AND id < 50;`, options: ['Yes', 'No: the query doesn’t imply the index predicate', 'Only with enable_seqscan off', 'Only on PG18'], answer: 1, explain: 'The index contains only pending rows, so it can’t answer anything about “done” rows. The planner uses the primary key instead.' },
    { kind: 'concept', q: 'You need <code>WHERE name ILIKE \'%smith%\'</code> to be fast. Which index?', options: ['B-tree on name', 'B-tree with text_pattern_ops', 'GIN with pg_trgm (gin_trgm_ops)', 'Hash'], answer: 2, explain: 'A leading wildcard needs a trigram index (the pg_trgm extension, with GIN or GiST). It indexes every 3-character chunk of the text. text_pattern_ops only helps patterns anchored at the start, like LIKE \'smith%\'.' },
    { kind: 'concept', q: 'A BRIN index on <code>created_at</code> suddenly matches almost every block range after a backfill of last year’s data. Why?', options: ['BRIN needs REINDEX daily', 'Physical order no longer correlates with created_at', 'BRIN doesn’t support timestamptz', 'pages_per_range is too small'], answer: 1, explain: 'Backfilled rows landed in new pages at the end of the table. Those ranges now have a min and max a year apart. Use <code>minmax_multi_ops</code> (PG14+), or keep backfills in their own partition.' }
  ],
  interview: [
    { q: 'How does a GIN index work, and what is it good at?', a: '<p>GIN (Generalized Inverted Index) is a B-tree of keys. Keys are array elements, jsonb keys, values or paths, or lexemes (normalized words). Each key points to a posting list (or posting tree) of row addresses (TIDs).</p><p>A query extracts keys from the search value and fetches their posting lists. It combines them with AND/OR, then rechecks the rows. GIN suits multi-valued columns: arrays, jsonb containment, full-text search and trigrams. Reads are fast. Writes are expensive; the fastupdate pending list softens that.</p>', fu: 'jsonb_ops vs jsonb_path_ops? (jsonb_ops stores separate entries for keys and values and supports <code>?</code>. jsonb_path_ops stores one hash of path plus value: smaller, containment and jsonpath only.)', lvl: 'deep' },
    { q: 'What is GiST and when do you use it?', a: '<p>GiST (Generalized Search Tree) is a balanced tree. Each internal entry holds a predicate that covers its subtree, such as a bounding box or the union of ranges. Subtrees may overlap, so a search descends into every child whose predicate fits the query.</p><p>It supports overlap, containment and nearest-neighbor ordering (<code>&lt;-&gt;</code>). Typical uses: ranges, geometry (PostGIS), exclusion constraints and trigram similarity.</p>', lvl: 'core' },
    { q: 'Explain BRIN and its prerequisites.', a: '<p>BRIN (Block Range Index) stores one summary, by default min and max, per block range. A block range is <code>pages_per_range</code> heap pages (default 128). A query marks the ranges that might match. Postgres then reads every page in them (a lossy bitmap) and rechecks each row.</p><p>BRIN is tiny and cheap to maintain. It helps only when the column follows the physical row order, as in append-only time series. VACUUM summarizes new ranges, or <code>autosummarize</code> does it as soon as a range fills.</p>', lvl: 'core' },
    { q: 'When would you use a hash index?', a: '<p>For equality-only lookups on wide keys (long URLs, tokens), on PG10+ where hash indexes are WAL-logged. The index stores 4-byte hash codes, so it can be smaller than a B-tree on long text. It has no uniqueness, ordering, ranges, multi-column support or index-only scans.</p>', lvl: 'core' },
    { q: 'Give a production use of a partial index.', a: '<p>A queue table where 99.9% of rows are done: <code>CREATE INDEX ON jobs (run_at) WHERE status = \'pending\'</code>. It is small, stays in cache, and is cheap to maintain because done rows aren’t in it.</p><p>Partial unique indexes enforce rules like “one active subscription per user”: a unique index on <code>(user_id) WHERE active</code>.</p>', fu: 'Why might it not be used from JDBC? (A generic plan with a parameter for status can’t prove the index predicate.)', lvl: 'core' },
    { q: 'What is an expression index, and what are its pitfalls?', a: '<p>An index on the result of an expression, e.g. <code>lower(email)</code> or <code>(attrs-&gt;&gt;\'sku\')</code>. The function must be IMMUTABLE: same input, same output, forever. The query must use the same expression, casts and collation included. ANALYZE also gathers statistics on the expression, which can fix bad row estimates.</p>', lvl: 'core' },
    { q: 'How do you choose between GIN and GiST for full-text or trigram search?', a: '<ul><li><b>GIN</b>: faster lookups, slower updates, larger.</li><li><b>GiST</b>: stores lossy signatures (compact summaries that need a recheck). Smaller and faster to update. Supports ordering by similarity (<code>&lt;-&gt;</code> with pg_trgm).</li></ul><p>Use GIN for search that is mostly read. Use GiST for frequently updated data or nearest-match ranking.</p>', lvl: 'deep' },
    { q: 'What is SP-GiST?', a: '<p>Space-Partitioned GiST supports unbalanced trees: quadtrees, k-d trees and radix tries. It suits points, IP ranges (inet) and text prefix searches over unevenly spread data. Unlike GiST, its partitions don’t overlap.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Spring Data: jsonb containment that hits GIN', lang: 'java', code: `@Query(value = """
    SELECT * FROM products
    WHERE attrs @> CAST(:filter AS jsonb)
    LIMIT 50""", nativeQuery = true)
List<Product> findByAttrs(@Param("filter") String filterJson);

// call with: findByAttrs("{\\"brand\\":\\"acme\\",\\"color\\":\\"red\\"}")
// NOT: WHERE attrs->>'brand' = :brand  (no GIN support)` },
    { title: 'Exclusion constraint in a Flyway migration', lang: 'sql', code: `-- V42__no_double_booking.sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (room_id WITH =, during WITH &&);
-- violation surfaces in Spring as DataIntegrityViolationException (exclusion_violation, SQLSTATE 23P01)` }
  ]
});
