IA.register({
  track: 'sql',
  slug: 'oltp-vs-olap',
  title: 'OLTP vs OLAP: rows vs columns',
  tagline: 'A transactional (OLTP) engine stores each <b>row</b> together, so fetching one order reads one page. An analytical (OLAP) engine stores each <b>column</b> together. <code>SUM(amount)</code> over a billion rows then reads only the compressed amount column, in large batches. Same SQL, opposite layouts on disk.',
  tldr: {
    problem: 'Dashboards that aggregate billions of rows run on the transactional Postgres. They read every column of every row. They push the frequently used pages out of memory, and checkout slows down.',
    model: '<b>Row store</b>: a page holds whole rows. Reading or updating one row is cheap. Scanning one column wastes I/O on all the others. <b>Column store</b>: a block holds one column’s values. Queries read only the columns they need. Similar values sit together, so they compress well and are processed in batches. Copy data from OLTP to OLAP with Change Data Capture (CDC) or batch ETL (extract, transform, load).',
    hook: '“Why is our 40-column fact table so slow in Postgres when the query touches only 3 columns?” Because a Postgres table page (heap page) holds whole rows. You read all 40 columns to use 3.',
    facts: [
      { v: '1/N', l: 'of the bytes a column store reads when a query touches 1 of N columns, before compression' },
      { v: '~24 B', l: 'Postgres row (tuple) header. Even a one-column table is far bigger than a packed column.' },
      { v: 'CDC', l: 'Change Data Capture streams changes from the write-ahead log (WAL) with seconds of lag. Batch ETL lags by hours.' }
    ]
  },
  intro: {
    what: 'Databases serve two very different jobs. <b>OLTP</b> (Online Transaction Processing) handles many small requests: “show order 42”, “add this item to the cart”. <b>OLAP</b> (Online Analytical Processing) handles few huge questions: “revenue per region per month for 3 years”. Each job needs a different layout on disk. So analytics usually moves to a separate <b>columnar</b> database.',
    analogy: { icon: '🧾', title: 'Receipts vs a ledger column', text: 'A pile of receipts (rows) is perfect when a customer asks about <i>their</i> purchase: grab one receipt. To total all sales, you must pick up every receipt and read one number from each. A ledger with an “amount” column (columnar) lets you run a finger down one column. Repeated values are easy to abbreviate.' },
    steps: [
      { t: 'Row storage (OLTP)', d: 'Each row’s values sit together on a page. Reading or updating one row touches one page.' },
      { t: 'Column storage (OLAP)', d: 'All values of one column sit together. Summing one column reads only that column.' },
      { t: 'Compression and vectors', d: 'A column holds similar values (many “EU”s), so it compresses well. The engine processes values in batches of about a thousand per step (vectorized execution).', code: "SELECT region, sum(amount)\nFROM sales\nWHERE created_at >= '2026-01-01'\nGROUP BY region;" },
      { t: 'Keep them separate', d: 'Postgres stays the system of record. A pipeline copies changes to the warehouse, by <b>CDC</b> (streaming) or <b>batch ETL</b> (nightly).' }
    ],
    widget: 'oltp-vs-olap-intro',
    terms: [
      ['OLTP', 'Online Transaction Processing: many small, concurrent transactions that read or write a few rows each.'],
      ['OLAP', 'Online Analytical Processing: queries that scan and aggregate many rows, usually few columns.'],
      ['columnar storage', 'Storing each column’s values together, instead of each row’s.'],
      ['vectorized execution', 'Processing a batch of values (e.g. 1,024) per operator call. This uses CPU caches and SIMD (one instruction, many values) well.'],
      ['CDC', 'Change Data Capture: reading inserts, updates and deletes from the database log and streaming them elsewhere.']
    ]
  },
  visual: {
    title: 'Read one row vs aggregate one column',
    caption: 'Choose a layout and a query, then press Play. Highlighted blocks are read from disk. The counters compare values read with values the query needed.'
  },
  extras: [
    { id: 'oltp-vs-olap-pipeline', title: 'Getting data out of Postgres: CDC vs batch ETL', label: 'CDC vs ETL', caption: 'Simulate a day of changes. Compare how fresh the copy is, the load on the primary, and what happens to deletes and to updates between runs.' },
    { id: 'oltp-vs-olap-matrix', title: 'Where the OLAP engines sit', label: 'Engines', caption: 'Where each engine fits, not a ranking. Filter by deployment model, or click a header to sort.' }
  ],
  playground: {
    setup: `
CREATE TABLE sales (id bigint PRIMARY KEY, created_at timestamptz NOT NULL, region text,
  customer_note text, sku text, qty int, amount numeric(10,2));
INSERT INTO sales
SELECT g, timestamptz '2026-01-01 00:00+00' + g * interval '1 minute', (ARRAY['EU','US','APAC'])[1 + g % 3],
       repeat('note ', 20), 'SKU-' || (g % 500), 1 + g % 5, (g % 1000) / 10.0
FROM generate_series(1, 50000) g;
-- a poor man's "column": the amount values alone
CREATE TABLE sales_amount_col AS SELECT amount FROM sales;
ANALYZE;`,
    presets: [
      { label: 'Row width', sql: `SELECT avg(pg_column_size(s.*))::int AS bytes_per_row,\n       avg(pg_column_size(amount))::int AS bytes_of_amount\nFROM sales s;`, note: 'Each row is ~164 bytes, but SUM(amount) needs ~7 of them. A row store reads all 164.' },
      { label: 'Aggregate: pages read', sql: `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)\nSELECT sum(amount) FROM sales;`, note: '<code>shared hit=1064</code>: Postgres reads every page of the table to sum one column.' },
      { label: 'Simulated column', sql: `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)\nSELECT sum(amount) FROM sales_amount_col;`, note: 'Only 256 pages, about 4× fewer. This is still not truly columnar: each value carries a ~24-byte row header. A real column store packs and compresses the values, often another 10× smaller.' },
      { label: 'Table sizes', sql: `SELECT relname, relpages, pg_size_pretty(pg_relation_size(oid)) AS size\nFROM pg_class WHERE relname IN ('sales', 'sales_amount_col')\nORDER BY relpages DESC;` },
      { label: 'BRIN for time', sql: `CREATE INDEX sales_brin ON sales USING brin (created_at);\nSELECT pg_size_pretty(pg_relation_size('sales_brin')) AS brin_size,\n       pg_size_pretty(pg_relation_size('sales_pkey')) AS btree_pk_size;`, note: 'A BRIN (Block Range INdex) stores the min and max per range of pages. For append-only, time-ordered data it is tiny (a few pages), and time filters skip whole page ranges. It helps you stay on Postgres longer.' },
      { label: 'Rollup (mat. view)', sql: `CREATE MATERIALIZED VIEW daily AS\nSELECT date_trunc('day', created_at) AS day, region, sum(amount) AS revenue, count(*) AS n\nFROM sales GROUP BY 1, 2;\nSELECT * FROM daily ORDER BY day, region LIMIT 6;`, note: 'Pre-aggregated totals: dashboards read 105 rows instead of 50,000. Refresh with <code>REFRESH MATERIALIZED VIEW CONCURRENTLY</code>, which needs a unique index on the view.' }
    ]
  },
  gotchas: [
    { trap: 'Running BI on the OLTP primary', why: 'Large scans take CPU and I/O from checkout. They push hot pages out of the OS cache. Long queries hold an old snapshot, so VACUUM cannot remove dead rows.', fix: 'First step: send reports to a read replica. Watch <code>hot_standby_feedback</code> and replication conflicts there. Next step: stream changes with CDC into a columnar store.' },
    { trap: 'SELECT * on a columnar warehouse', why: 'Column stores do work, and often bill, per column read. BigQuery on-demand pricing charges by bytes scanned. <code>SELECT *</code> reads every column and throws away the main advantage.', fix: 'Select only the columns you need. Use partitioning and clustering keys so filters skip data.' },
    { trap: 'Single-row updates and deletes in OLAP engines', why: 'Column stores keep data in large immutable chunks (parts, or micro-partitions in Snowflake). Updating one row rewrites or marks a whole chunk. Classic ClickHouse updates (mutations) run asynchronously and rewrite whole parts.', fix: '<ul><li>Model data as append-only: events or row versions.</li><li>Use table engines built for upserts, e.g. ClickHouse ReplacingMergeTree, which removes duplicates only at merge time.</li><li>Apply changes in batched merges.</li></ul>' },
    { trap: 'Batch ETL with “updated_at > last_run”', why: '<ul><li>It misses hard deletes: a deleted row has no <code>updated_at</code> to find.</li><li>It misses rows where the app forgot to set <code>updated_at</code>.</li><li>It misses transactions that commit after the run but carry an older timestamp.</li></ul>', fix: 'Prefer log-based CDC (Postgres logical decoding, Debezium). It sees every committed insert, update and delete, in commit order.' },
    { trap: 'Forgetting the replication slot', why: 'A logical replication slot is a bookmark in the write-ahead log (WAL). Postgres keeps all WAL after it until the consumer confirms it. If the CDC connector is down for days, WAL fills the primary’s disk and writes stop.', fix: '<ul><li>Monitor retained WAL per slot in <code>pg_replication_slots</code>.</li><li>Cap it with <code>max_slot_wal_keep_size</code> (PG13+).</li><li>PG18+: <code>idle_replication_slot_timeout</code> invalidates idle slots.</li><li>Drop abandoned slots.</li></ul>' },
    { trap: 'Believing HTAP removes the need to separate workloads', why: 'Hybrid Transactional/Analytical Processing (HTAP) systems serve both jobs, but still share CPU, memory and I/O. An analytics burst can still slow transactions. The analytic copy may lag or differ slightly from the transactional data.', fix: 'Check how the system isolates the two loads: separate replicas or resource groups. Measure 99th-percentile (p99) transaction latency under analytic load before you rely on it.' }
  ],
  scenarios: [
    { title: 'Monday 9 a.m.: checkout latency triples when dashboards refresh',
      symptom: 'Checkout 99th-percentile (p99) latency goes from 40 ms to 150 ms each time the business intelligence (BI) tool refreshes 30 dashboards.',
      diagnose: `SELECT pid, now() - query_start AS runtime, left(query, 80)\nFROM pg_stat_activity\nWHERE state = 'active' AND backend_type = 'client backend'\nORDER BY runtime DESC LIMIT 10;`,
      cause: 'Dashboards run full-table aggregates on the primary. They compete with checkout for I/O and push its frequently used pages out of memory.',
      fix: 'Route BI queries to a replica now. Then stream changes to a columnar warehouse (Debezium → Kafka → ClickHouse or BigQuery) and point the dashboards there.' },
    { title: 'Primary disk full on Sunday night',
      symptom: 'The transactional database stopped accepting writes. The <code>pg_wal</code> directory is 400 GB.',
      diagnose: `SELECT slot_name, active,\n  pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained\nFROM pg_replication_slots;`,
      cause: 'The Debezium connector had been failing since Friday. Its logical replication slot kept every write-ahead log (WAL) file since then.',
      fix: 'Restore the connector, or drop the slot and take a fresh snapshot. Set <code>max_slot_wal_keep_size</code> and alert on retained WAL.',
      fixCode: `ALTER SYSTEM SET max_slot_wal_keep_size = '50GB';\nSELECT pg_reload_conf();` },
    { title: 'Warehouse revenue is higher than the ledger',
      symptom: 'Finance totals in the warehouse exceed Postgres by 0.3%.',
      cause: 'The nightly ETL copied rows whose <code>updated_at</code> changed. Canceled orders were deleted outright (hard-deleted) in Postgres. The deletes never reached the warehouse.',
      fix: 'Switch to CDC, where deletes arrive as events. Or mark rows as deleted instead of removing them (soft deletes). Add a daily job that compares counts and sums per day in both stores.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many 8 KB pages does Postgres read for <code>SUM(amount)</code> over the seed <code>sales</code> table?', code: `SELECT relpages FROM pg_class WHERE relname = 'sales';`, options: ['~256 (just the amount data)', '1064 (the whole table)', '1', '50000'], answer: 1, explain: 'A sequential scan reads every table page: <b>1064</b>. A row store cannot read only the amount column.' },
    { kind: 'predict', q: 'How many rows does the daily-per-region rollup contain? (50,000 minutes ≈ 34.7 days, 3 regions)', code: `SELECT count(*) FROM (\n  SELECT date_trunc('day', created_at), region\n  FROM sales GROUP BY 1, 2) t;`, options: ['35', '102', '105', '50000'], answer: 2, explain: '35 distinct days (the last one partial) × 3 regions = <b>105</b> rows. Dashboards on the rollup read 105 rows instead of 50,000.' },
    { kind: 'concept', q: 'Why do columns compress better than rows?', options: ['Columns are always numbers', 'Values in one column share type and often repeat or are sorted, so dictionary, run-length and delta encodings work well', 'Column stores use a better zip library', 'They don’t; rows compress better'], answer: 1, explain: 'Data of one type that repeats compresses well. “EU, EU, EU, US…” becomes a dictionary plus run lengths. Sorted timestamps become small differences (deltas).' },
    { kind: 'concept', q: 'Which query is a column store <b>worst</b> at, relative to a row store?', options: ['SELECT region, sum(amount) … GROUP BY region', 'SELECT * FROM orders WHERE id = 42, plus updating it', 'SELECT count(*) WHERE created_at > …', 'SELECT avg(price) FROM products'], answer: 1, explain: 'Fetching one full row reads a block from every column file and reassembles the row. Updating it rewrites immutable column blocks.' },
    { kind: 'concept', q: 'Your team uses a nightly ETL with <code>WHERE updated_at > :last_run</code>. What can it miss?', options: ['Nothing if updated_at is indexed', 'Hard deletes, and rows from transactions that committed after the run but carry an earlier timestamp', 'Inserts', 'Only rows with NULL amount'], answer: 1, explain: 'The app sets the timestamp when it writes the row, not at commit. Log-based CDC reads committed changes in commit order, deletes included.' },
    { kind: 'concept', q: 'A 200 GB analytics dataset, 3 analysts, ad-hoc queries on laptops and in notebooks. Simplest good option?', options: ['A 20-node Redshift cluster', 'DuckDB over Parquet exports (or a small managed warehouse)', 'Run it on the OLTP primary', 'Cassandra'], answer: 1, explain: 'DuckDB is a columnar engine that runs inside your process. There are no servers, and it handles hundreds of GB fast on one machine. Move to a managed warehouse when users and data size grow.' }
  ],
  interview: [
    { q: 'Explain why columnar storage is faster for analytics.', a: '<ul><li><b>I/O</b>: the query reads only the columns it uses.</li><li><b>Compression</b>: similar values compress 5–10× or more. Less I/O, and more data fits in memory.</li><li><b>Skipping</b>: each block stores its min and max (a zone map), so the engine skips blocks that cannot match.</li><li><b>Vectorized execution</b>: operators process batches of values in tight, cache-friendly loops with SIMD, not one row at a time.</li></ul>', lvl: 'core' },
    { q: 'Position ClickHouse, Snowflake, BigQuery, Redshift and DuckDB.', a: '<ul><li><b>ClickHouse</b>: open-source columnar engine, self-hosted or cloud. Very fast scans and real-time ingest with the MergeTree table engines. Updates are costly.</li><li><b>Snowflake</b>: managed warehouse on several clouds. Storage is separate from compute (virtual warehouses).</li><li><b>BigQuery</b>: serverless on Google Cloud. Pay per bytes scanned, or for reserved capacity (slots).</li><li><b>Redshift</b>: AWS warehouse, provisioned or serverless, with a SQL dialect derived from Postgres.</li><li><b>DuckDB</b>: embedded columnar engine that runs inside your process. Great for local analysis and Parquet files.</li></ul>', lvl: 'core' },
    { q: 'CDC vs batch ETL: trade-offs?', a: '<p><b>CDC</b> (logical decoding, Debezium):</p><ul><li>seconds of lag</li><li>captures every change, deletes included</li><li>low load on the primary (reads the WAL)</li><li>needs a running pipeline, slot monitoring, schema-change handling</li></ul><p><b>Batch ETL</b>:</p><ul><li>simple and cheap, hours of lag</li><li>table scans load the primary</li><li>misses deletes unless soft-deleted</li><li>sees only the state at each run</li></ul><p>Many teams stream CDC into a lake or warehouse and transform the data there in batches (ELT).</p>', lvl: 'core' },
    { q: 'How does Postgres logical replication/decoding work for CDC?', a: '<p>Set <code>wal_level = logical</code>. A <b>replication slot</b> then uses an output plugin (pgoutput, which Debezium uses) to decode committed changes from the WAL, in commit order. A publication chooses which tables to include. The slot keeps WAL until the consumer confirms a log position (LSN, Log Sequence Number). <code>REPLICA IDENTITY</code> decides which old-row values appear in UPDATE and DELETE events. The default is the primary key.</p>', fu: 'What happens to the slot on failover? (Before PG17, logical slots did not move to the standby. PG17 adds slot synchronization for failover.)', lvl: 'deep' },
    { q: 'What is HTAP, and what are the caveats?', a: '<p>Hybrid Transactional/Analytical Processing: one system serves both jobs. It often pairs a row store with a columnar replica or index, e.g. TiDB with TiFlash, SingleStore, or AlloyDB’s columnar engine.</p><p>Caveats: the two loads compete for resources, the analytic copy may lag, and you pay in cost and lock-in. It removes pipelines, but you must still isolate the loads and measure transaction latency under analytic load.</p>', lvl: 'deep' },
    { q: 'How far can you push analytics inside Postgres?', a: '<ul><li>partitioning by time</li><li>BRIN indexes</li><li>materialized views or rollup tables</li><li>parallel query</li><li>read replicas to keep reports off the primary</li><li>extensions: TimescaleDB compression and continuous aggregates, or columnar engines such as pg_duckdb</li></ul><p>This works well into hundreds of GB with simple dashboards. It struggles with ad-hoc scans over billions of rows and with many heavy queries at once.</p>', lvl: 'core' },
    { q: 'Why does a columnar engine dislike single-row updates?', a: '<p>The engine stores data in large, compressed, immutable segments sorted by a key. To change one row, it rewrites the segment, or records a delete mask plus a new version and merges them later. These engines are built for bulk appends and batch merges.</p>', lvl: 'deep' },
    { q: 'Design the path from Postgres to a dashboard with < 1 minute freshness.', a: '<ol><li>Postgres: logical decoding, with a publication on the needed tables.</li><li>Debezium reads the changes.</li><li>Kafka: one topic per table, keyed by primary key.</li><li>A sink writes to ClickHouse, or a warehouse with streaming ingest. It upserts or removes duplicates by primary key plus LSN.</li></ol><p>Add a schema registry, slot-lag alerts, a dead-letter queue and a daily reconciliation job.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Debezium Postgres connector (Kafka Connect)', lang: 'json', code: `{
  "name": "orders-cdc",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "plugin.name": "pgoutput",
    "database.hostname": "pg-primary",
    "database.dbname": "shop",
    "database.user": "cdc_user",
    "database.password": "\${file:/secrets/pg.properties:password}",
    "topic.prefix": "shop",
    "slot.name": "orders_cdc",
    "publication.name": "orders_pub",
    "table.include.list": "public.orders,public.order_items",
    "snapshot.mode": "initial"
  }
}`, note: 'Create the publication yourself (<code>CREATE PUBLICATION orders_pub FOR TABLE orders, order_items</code>). Alert on the WAL the slot retains.' },
    { title: 'Keep reports off the primary (Spring)', lang: 'java', code: `// Route read-only report queries to a replica DataSource
public class RoutingDataSource extends AbstractRoutingDataSource {
  @Override protected Object determineCurrentLookupKey() {
    return TransactionSynchronizationManager.isCurrentTransactionReadOnly() ? "replica" : "primary";
  }
}

@Transactional(readOnly = true)   // goes to the replica
public List<RegionRevenue> revenueByRegion(LocalDate from) { ... }`, note: 'Wrap the routing DataSource in <code>LazyConnectionDataSourceProxy</code>, so the read-only flag is set before a connection is fetched. Since Spring 6.1.2 it can also route read-only work itself (<code>setReadOnlyDataSource</code>).' }
  ]
});
