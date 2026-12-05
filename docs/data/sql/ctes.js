IA.register({
  track: 'sql',
  slug: 'ctes',
  title: 'CTEs: materialized vs inlined',
  tagline: 'A Common Table Expression (CTE) is a <b>named subquery</b>. Since Postgres 12 (PG12), the planner usually treats it exactly like one. The bugs come from the exceptions: materialization, data-modifying CTEs, and one shared snapshot.',
  tldr: {
    problem: 'Teams wrote CTEs for readability and got queries ~1000× slower, because before PG12 every CTE was materialized. Others relied on that as a planner hint, and their plans changed after upgrading. Data-modifying CTEs add a third trap: all sub-statements run against one snapshot, so a later step can’t see rows an earlier step changed.',
    model: 'PG12+: the planner inlines a CTE if it is non-recursive, has no side effects, and is referenced <b>once</b>. Otherwise the CTE is computed once and stored as a temporary result, which the planner cannot push filters into (an optimization fence). <code>MATERIALIZED</code> and <code>NOT MATERIALIZED</code> override the default. All sub-statements of one WITH share <b>one snapshot</b> (one fixed view of the data).',
    hook: 'In <code>WITH d AS (DELETE FROM t … RETURNING *) SELECT count(*) FROM t</code>, the count still includes the deleted rows.',
    facts: [
      { v: 'PG12', l: 'CTE inlining arrived. Before that, every CTE was an optimization fence' },
      { v: '1 snapshot', l: 'shared by every sub-statement of a WITH. Rows pass between them only through RETURNING' },
      { v: 'exactly once', l: 'a data-modifying CTE runs to completion even if nothing reads its output' }
    ]
  },
  intro: {
    what: 'A <b>CTE</b> (Common Table Expression) is written as <code>WITH name AS (…)</code>. It gives a subquery a name, so the main query can use it like a table. It exists only while that one statement runs. Its main job is to make long queries readable, one named step at a time.',
    analogy: { icon: '📝', title: 'Scratch notes before the final answer', text: 'On a long math problem, you write “let A = …” and “let B = A × 2” on scratch paper. The final line then uses A and B. A CTE is that scratch line: a named intermediate result that Postgres throws away when the statement ends.' },
    steps: [
      { t: 'Name a subquery', d: '<code>WITH totals AS (…)</code> defines it.', code: 'WITH totals AS (\n  SELECT customer_id, sum(amount) AS total\n  FROM orders GROUP BY customer_id)\nSELECT * FROM totals WHERE total > 100;' },
      { t: 'Chain them', d: 'Separate CTEs with commas. A later CTE can read an earlier one.', code: 'WITH a AS (…), b AS (SELECT … FROM a)\nSELECT … FROM b;' },
      { t: 'It only lives for one statement', d: 'It is not a temp table and not a view. The next query can’t see it.' },
      { t: 'It can also change data', d: '<code>WITH moved AS (DELETE … RETURNING *) INSERT INTO archive SELECT * FROM moved;</code> moves rows in one statement. Either all of it happens or none of it does (atomic).' }
    ],
    widget: 'ctes-intro',
    terms: [
      ['CTE', 'Common Table Expression: a named subquery defined with WITH.'],
      ['inlining', 'The planner pastes the CTE into the main query, so it can optimize the whole query at once.'],
      ['materialize', 'Compute the CTE once and store its rows in a tuplestore (a temporary row buffer that spills to disk). A “CTE Scan” reads them back.'],
      ['optimization fence', 'A boundary the planner won’t push filters or joins across.'],
      ['RETURNING', 'Makes INSERT, UPDATE or DELETE output the rows it changed.']
    ]
  },
  visual: {
    title: 'Pushed down or blocked?',
    caption: 'One query, six variants. Watch whether <code>customer_id = 42</code> reaches the index scan (inlined) or stops at the CTE boundary (materialized). The stats show the rows each path reads.'
  },
  extras: [
    { id: 'ctes-snapshot', title: 'Data-modifying CTEs share one snapshot', label: 'snapshot', caption: 'Move old orders to an archive in one statement. Watch what each part can and can’t see.' }
  ],
  playground: {
    setup: `
CREATE TABLE orders (id int PRIMARY KEY, customer_id int, amount int, created date);
INSERT INTO orders SELECT g, g % 2000, (g * 37) % 500, date '2024-01-01' - (g % 700) FROM generate_series(1, 40000) g;
CREATE INDEX orders_customer_idx ON orders (customer_id);
CREATE TABLE archive (LIKE orders);
ANALYZE orders;`,
    presets: [
      { label: 'Readable chain', sql: `WITH totals AS (\n  SELECT customer_id, sum(amount) AS total FROM orders GROUP BY customer_id\n), ranked AS (\n  SELECT *, rank() OVER (ORDER BY total DESC) AS rnk FROM totals\n)\nSELECT * FROM ranked WHERE rnk <= 3 ORDER BY rnk;` },
      { label: 'Inlined (PG12+)', sql: `EXPLAIN (COSTS OFF)\nWITH o AS (SELECT * FROM orders)\nSELECT * FROM o WHERE customer_id = 42;`, note: 'The plan has no CTE Scan. The filter (predicate) became an index condition.' },
      { label: 'MATERIALIZED fence', sql: `EXPLAIN (COSTS OFF)\nWITH o AS MATERIALIZED (SELECT * FROM orders)\nSELECT * FROM o WHERE customer_id = 42;`, note: 'CTE Scan over a sequential scan (Seq Scan). Postgres materializes all 40,000 rows, then filters them.' },
      { label: 'Used twice', sql: `EXPLAIN (COSTS OFF)\nWITH o AS (SELECT * FROM orders)\nSELECT count(*) FROM o a JOIN o b USING (customer_id) WHERE a.customer_id = 42;\n\nEXPLAIN (COSTS OFF)\nWITH o AS NOT MATERIALIZED (SELECT * FROM orders)\nSELECT count(*) FROM o a JOIN o b USING (customer_id) WHERE a.customer_id = 42;`, note: 'By default, two references mean the CTE is materialized. With NOT MATERIALIZED, the planner inlines it into both references, and the predicate reaches both sides.' },
      { label: 'Move rows atomically', sql: `WITH moved AS (\n  DELETE FROM orders WHERE created < date '2022-03-01' RETURNING *\n), ins AS (\n  INSERT INTO archive SELECT * FROM moved RETURNING id\n)\nSELECT (SELECT count(*) FROM orders)  AS orders_seen_in_stmt,\n       (SELECT count(*) FROM ins)     AS archived;\n\nSELECT (SELECT count(*) FROM orders) AS orders_after,\n       (SELECT count(*) FROM archive) AS archive_after;`, note: 'Inside the statement, orders still counts 40,000, because every part reads one snapshot. The second statement sees the result.' },
      { label: 'Volatile → not inlined', sql: `WITH r AS (SELECT random() AS v)\nSELECT (SELECT v FROM r) = (SELECT v FROM r) AS same_value;\n\nWITH r AS NOT MATERIALIZED (SELECT random() AS v)\nSELECT (SELECT v FROM r) = (SELECT v FROM r) AS same_value;`, note: 'Both return true. A volatile function, like random(), can return a new value on each call. Postgres never inlines a CTE that contains one, even with NOT MATERIALIZED. It runs once, so both reads agree.' }
    ]
  },
  gotchas: [
    { trap: 'Upgrading to PG12 changed plans', why: 'Some code used CTEs as a planner hint (“compute this first”). PG12 removed that fence. Many queries got much faster. A few got slower, because the planner now picked a worse join order.', fix: 'Where you wanted the fence, write <code>AS MATERIALIZED</code> explicitly. Before upgrading, compare EXPLAIN output for your most frequent queries.' },
    { trap: 'Writing CTEs for readability on PG11 and older', why: 'PG11 and older materialize every CTE. Filters in the outer query never reach the scan inside the CTE.', fix: 'On old versions, use subqueries on performance-critical paths. On PG12+, CTEs are fine.' },
    { trap: 'Expecting a later sub-statement to see an earlier one’s changes', code: `WITH u AS (UPDATE stock SET qty = qty - 1 WHERE id = 7)\nSELECT qty FROM stock WHERE id = 7;   -- old qty!`, why: 'All sub-statements read the same snapshot, taken when the statement starts. The SELECT sees the table as it was before the UPDATE.', fix: 'Return what you need with <code>RETURNING</code>. Read it from the CTE, not from the table.' },
    { trap: 'Modifying the same row twice in one statement', why: 'If two sub-statements update one row, only one change takes effect. You can’t reliably predict which one. Postgres raises no error.', fix: 'Write the statement so it touches each row once, or split it into two statements.' },
    { trap: 'A very large materialized CTE spills to disk', why: 'A CTE referenced twice (or marked MATERIALIZED) stores all its rows in a tuplestore. Past <code>work_mem</code> (the per-operation memory limit), the rows go to temp files. The tuplestore has no indexes, so the outer query scans all of it.', fix: '<ul><li>Filter inside the CTE.</li><li>Use NOT MATERIALIZED if recomputing is cheaper.</li><li>Use a real temp table, add an index, and run ANALYZE.</li></ul>' },
    { trap: 'A data-modifying CTE that nobody reads still runs', why: 'Postgres runs it exactly once, to completion, whether or not the outer query references it. A plain SELECT CTE that nobody reads is skipped.', fix: 'This is useful for “do X and Y atomically”. Don’t put a DELETE in a CTE you only “might” use.' }
  ],
  scenarios: [
    { title: 'Customer page: 8 ms in staging, 14 s in production',
      symptom: 'A query written as a chain of CTEs took 8 ms on a tiny staging database and 14 s in production. Production ran PG11.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS)\nWITH o AS (SELECT * FROM orders) SELECT * FROM o WHERE customer_id = $1;\n-- CTE Scan on o  (rows=12)  Filter: customer_id = $1  Rows Removed: 48M\n--   -> Seq Scan on orders`,
      cause: 'Before PG12, every CTE was a fence. The customer filter couldn’t reach the index. Postgres materialized 48M rows on every request.',
      fix: 'Rewrite the CTE as a subquery. Or upgrade to PG12+, which inlines it automatically.',
      fixCode: `SELECT * FROM (SELECT * FROM orders) o WHERE customer_id = $1;` },
    { title: 'After the PG14 upgrade a batch report went from 2 min to 50 min',
      symptom: 'The SQL did not change. The new plan joined a 30M-row table first.',
      diagnose: `EXPLAIN WITH small AS (SELECT … complex filters …) SELECT … FROM small JOIN big …;\n-- the CTE is gone from the plan: it was inlined and the row estimate is 1, actual 400k`,
      cause: 'The author relied on the old fence to force “compute this first”. Once the CTE was inlined, the planner misjudged how many rows the filters keep (a bad selectivity estimate). It expected 1 row, got 400k, and ran a nested loop over them.',
      fix: 'Restore the fence explicitly with MATERIALIZED. Then fix the estimate: add extended statistics on the correlated columns.',
      fixCode: `WITH small AS MATERIALIZED (SELECT …)\n…;\nCREATE STATISTICS s_dep (dependencies) ON country, region FROM big;` },
    { title: 'Inventory went negative after a “single-statement” reservation',
      symptom: 'A CTE decremented stock. A second sub-statement checked <code>qty &gt;= 0</code> before inserting the reservation. Stock still went below zero.',
      diagnose: `WITH dec AS (UPDATE stock SET qty = qty - $2 WHERE sku = $1)\nINSERT INTO reservations SELECT … WHERE (SELECT qty FROM stock WHERE sku = $1) >= 0;`,
      cause: 'The check read the snapshot from before the UPDATE, so it always saw the old quantity.',
      fix: 'Put the condition in the UPDATE itself and chain on RETURNING. If the UPDATE returns zero rows, there was not enough stock.',
      fixCode: `WITH dec AS (\n  UPDATE stock SET qty = qty - $2\n  WHERE sku = $1 AND qty >= $2\n  RETURNING sku)\nINSERT INTO reservations (sku, n) SELECT sku, $2 FROM dec;` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does <code>orders_seen</code> return? (orders has 40,000 rows; customer 1 has 20.)', code: `WITH d AS (DELETE FROM orders WHERE customer_id = 1 RETURNING 1)\nSELECT (SELECT count(*) FROM orders) AS orders_seen, (SELECT count(*) FROM d) AS deleted;`, options: ['39,980', '40,000', '20', 'Error'], answer: 1, explain: 'Every part of the statement uses one snapshot, so the outer SELECT can’t see the DELETE: <b>40,000</b> (and deleted = 20).' },
    { kind: 'predict', q: 'Nothing reads <code>d</code>. How many rows does customer 2 have afterwards?', code: `WITH d AS (DELETE FROM orders WHERE customer_id = 2 RETURNING *)\nSELECT 1;\nSELECT count(*) FROM orders WHERE customer_id = 2;`, options: ['20', '0', 'Error: unused CTE', 'Depends on the planner'], answer: 1, explain: 'Data-modifying CTEs always run to completion, whether or not anything reads them: <b>0</b>.' },
    { kind: 'predict', q: 'Result?', code: `WITH r AS (SELECT random() AS v)\nSELECT (SELECT v FROM r) = (SELECT v FROM r) AS same;`, options: ['true', 'false', 'NULL', 'random'], answer: 0, explain: 'Postgres never inlines a CTE with a volatile function. random() runs once, and both reads see the same value: <b>true</b>.' },
    { kind: 'predict', q: 'And with NOT MATERIALIZED?', code: `WITH r AS NOT MATERIALIZED (SELECT random() AS v)\nSELECT (SELECT v FROM r) = (SELECT v FROM r) AS same;`, options: ['true', 'false (almost always)', 'Error', 'NULL'], answer: 0, explain: 'Still <b>true</b>. The planner never inlines a CTE that contains volatile functions. NOT MATERIALIZED does not override that rule. It only overrides the “referenced more than once” rule.' },
    { kind: 'concept', q: 'On PG18, <code>WITH o AS (SELECT * FROM orders) SELECT * FROM o a JOIN o b ON …</code>. What does the planner do with o by default?', options: ['Inline into both references', 'Materialize once and scan the tuplestore twice', 'Error: CTE referenced twice', 'Create a temp table with indexes'], answer: 1, explain: 'A CTE referenced more than once is materialized by default. Use NOT MATERIALIZED to inline it.' },
    { kind: 'concept', q: 'Two sub-statements in one WITH both UPDATE row id = 7. What happens?', options: ['Both apply in textual order', 'Error: row modified twice', 'Only one takes effect, which one is not reliably predictable', 'Deadlock'], answer: 2, explain: 'The Postgres docs call this unsupported. One modification wins, and no error is raised.' }
  ],
  interview: [
    { q: 'What changed for CTEs in Postgres 12?', a: '<p>Before 12, Postgres materialized every CTE, so each one was an optimization fence. From 12, the planner inlines a CTE as a subquery if it is non-recursive, has no side effects, and is referenced once. <code>MATERIALIZED</code> and <code>NOT MATERIALIZED</code> let you choose explicitly.</p>', fu: 'When would you still want MATERIALIZED? (An expensive CTE used several times, or to stop the planner from pushing a predicate in and picking a bad plan.)', lvl: 'core' },
    { q: 'When is a CTE never inlined?', a: '<ul><li>Recursive CTEs.</li><li>Data-modifying CTEs (INSERT, UPDATE, DELETE).</li><li>CTEs containing volatile functions, even with NOT MATERIALIZED.</li><li>CTEs referenced more than once, unless marked NOT MATERIALIZED.</li><li>CTEs marked MATERIALIZED.</li></ul>', lvl: 'core' },
    { q: 'Explain the snapshot semantics of data-modifying CTEs.', a: '<ul><li>All sub-statements and the main query use one snapshot, taken when the statement starts.</li><li>None of them can see the others’ changes to the tables. The only way to pass rows is the RETURNING output.</li><li>They run concurrently, so the order of their changes is unpredictable.</li><li>The whole statement is atomic: all of it commits, or none of it.</li></ul>', lvl: 'deep' },
    { q: 'How would you move rows from one table to another atomically?', a: '<p><code>WITH moved AS (DELETE FROM t WHERE … RETURNING *) INSERT INTO archive SELECT * FROM moved;</code> It is one statement with one snapshot, and it is all or nothing.</p><p>For millions of rows, work in batches. Put a LIMIT inside an <code>id IN (SELECT … LIMIT n)</code> subquery (or on <code>ctid</code>, the row’s physical address). Each transaction stays short, and Write-Ahead Log (WAL) bursts stay small.</p>', lvl: 'core' },
    { q: 'CTE vs temp table vs view?', a: '<ul><li><b>CTE</b>: lives for one statement. If materialized, it has no indexes and no column statistics, so the planner falls back to default estimates.</li><li><b>Temp table</b>: lives for the session. You can index it and ANALYZE it. Each create and drop writes to the system catalogs (catalog churn).</li><li><b>View</b>: a stored, named query that the planner always inlines.</li></ul><p>Pick a temp table when an intermediate result is large and several statements reuse it.</p>', lvl: 'deep' },
    { q: 'Is a CTE’s result cached between statements?', a: '<p>No. It exists only for the statement that defines it.</p>', lvl: 'core' },
    { q: 'Why might inlining make a query slower?', a: '<p>Inlining lets the planner reorder joins and push predicates into the CTE. With bad row estimates (from correlated columns or functions), it may choose a nested loop over a large input. The fence used to keep that input isolated. Fix the estimates first. Use MATERIALIZED as a targeted override.</p>', lvl: 'deep' },
    { q: 'Can the main query of a WITH be an UPDATE?', a: '<p>Yes. WITH can come before SELECT, INSERT, UPDATE, DELETE and (PG15+) MERGE. Data-modifying CTEs must be at the top level, not inside a subquery.</p>', lvl: 'core' },
    { q: 'How do you see whether a CTE was inlined?', a: '<p>Run EXPLAIN. An inlined CTE leaves no trace in the plan. A materialized one shows a <code>CTE o</code> subplan plus <code>CTE Scan on o</code> nodes.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Archive in one round trip (Spring Data)', lang: 'java', code: `@Modifying
@Transactional
@Query(value = """
  WITH moved AS (
    DELETE FROM orders WHERE id IN (
      SELECT id FROM orders WHERE created < :cutoff ORDER BY id LIMIT :batch)
    RETURNING *)
  INSERT INTO archive SELECT * FROM moved""", nativeQuery = true)
int archiveBatch(@Param("cutoff") LocalDate cutoff, @Param("batch") int batch);

// caller: while (repo.archiveBatch(cutoff, 5_000) > 0) { }  // each call = its own short transaction`, note: 'The returned int is the INSERT’s row count. Loop with small batches. A long transaction stops VACUUM from cleaning up dead rows.' },
    { title: 'Reserve stock without a read-check race', lang: 'java', code: `Integer reserved = jdbc.query("""
    WITH dec AS (
      UPDATE stock SET qty = qty - ? WHERE sku = ? AND qty >= ? RETURNING sku)
    INSERT INTO reservations (sku, n, order_id)
    SELECT sku, ?, ? FROM dec RETURNING 1""",
  rs -> rs.next() ? 1 : 0, n, sku, n, n, orderId);
if (reserved == 0) throw new OutOfStockException(sku);` }
  ]
});
