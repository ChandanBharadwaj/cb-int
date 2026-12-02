IA.register({
  track: 'sql',
  slug: 'time-series-columnar',
  title: 'Time-series & columnar stores',
  tagline: 'Time-series data is append-mostly, queried by time range and aggregated. Two tools fit it: <b>TimescaleDB</b> (Postgres + automatic time chunks, compression, continuous aggregates) and <b>ClickHouse</b> (a columnar MergeTree engine that reads only the columns a query needs, sorted and compressed).',
  tldr: {
    problem: 'A metrics table grows by billions of rows. “Average CPU per host per hour, last 30 days” scans huge row-oriented heaps, indexes bloat, and deleting old data with <code>DELETE</code> generates vacuum storms.',
    model: 'Partition by <b>time</b> so queries touch only recent chunks and retention drops whole chunks. Store old data <b>column by column</b> so an aggregate reads two columns, not forty, and similar values compress 10× or more. Precompute <b>rollups</b> so dashboards never touch raw data.',
    hook: 'A row store reads <b>every byte of every row</b> it touches; a column store reads only the columns in the query, already compressed. That is why ClickHouse answers aggregates in milliseconds and is still a poor fit for “update order 42”.',
    facts: [
      { v: '7 days', l: 'default TimescaleDB chunk_time_interval for a hypertable (tune so recent chunks + indexes fit in memory)' },
      { v: '8192', l: 'rows per granule: ClickHouse’s default index_granularity; the sparse primary index stores one mark per granule' },
      { v: '~1/s', l: 'recommended ClickHouse INSERT rate per table: large batches (≥ 1000 rows), because each INSERT creates a new part to merge' }
    ]
  },
  intro: {
    what: '<b>Time-series</b> data is a stream of measurements with a timestamp: CPU usage, sensor readings, stock prices, page views. You add new rows constantly, almost never change old ones, and ask questions over time ranges (“last hour”, “per day this month”). <b>Columnar</b> storage keeps each column’s values together on disk, instead of each row’s values together, which makes those aggregate questions very cheap.',
    analogy: { icon: '🗄️', title: 'Filing cabinet by month, ledger by column', text: 'Put each month’s paperwork in its own drawer (time chunks): to find March you open one drawer, and to throw out last year you empty whole drawers. Then, instead of copying every form, write all the “amount” fields on one long tape (a column): adding up amounts means reading one tape, not every form.' },
    steps: [
      { t: 'Partition by time', d: 'TimescaleDB hypertables split data into chunks by time automatically; plain Postgres can use range partitioning.', code: "SELECT create_hypertable('metrics', by_range('ts', INTERVAL '1 day'));" },
      { t: 'Query a time range', d: 'The planner skips chunks outside the range (chunk exclusion / partition pruning).' },
      { t: 'Store old data by column', d: 'Timescale compression and ClickHouse MergeTree keep each column separately, compressed. An aggregate reads only the columns it needs.' },
      { t: 'Roll up', d: 'Precompute per-minute or per-hour aggregates (continuous aggregates, materialized views) and serve dashboards from them.', code: "SELECT date_trunc('hour', ts), host, avg(cpu)\nFROM metrics GROUP BY 1, 2;" },
      { t: 'Drop old data cheaply', d: 'Retention drops whole chunks/partitions: instant, no vacuum, unlike DELETE.' }
    ],
    widget: 'time-series-columnar-intro',
    terms: [
      ['hypertable', 'A TimescaleDB table that is automatically partitioned into time chunks.'],
      ['chunk', 'One child table holding a time range (and optionally a space partition) of a hypertable.'],
      ['continuous aggregate', 'A Timescale materialized view over time buckets that refreshes incrementally.'],
      ['MergeTree', 'ClickHouse’s main table engine: immutable sorted parts, merged in the background.'],
      ['sparse primary index', 'One index entry per granule (8192 rows), not per row: tiny, fits in memory, narrows reads to granules.'],
      ['cardinality', 'The number of distinct series (e.g. unique host × metric × label combinations).']
    ]
  },
  visual: {
    title: 'Row store vs column store: bytes read',
    caption: 'Pick a query and a layout. The grid is a table of 8 columns; highlighted cells are the bytes read from disk. Toggle compression to see how sorted, similar column values shrink.'
  },
  playground: {
    setup: `
CREATE TABLE metrics (ts timestamptz NOT NULL, host text NOT NULL, cpu double precision, mem double precision, region text)
  PARTITION BY RANGE (ts);
CREATE TABLE metrics_d1 PARTITION OF metrics FOR VALUES FROM ('2026-01-01') TO ('2026-01-02');
CREATE TABLE metrics_d2 PARTITION OF metrics FOR VALUES FROM ('2026-01-02') TO ('2026-01-03');
CREATE TABLE metrics_d3 PARTITION OF metrics FOR VALUES FROM ('2026-01-03') TO ('2026-01-04');
INSERT INTO metrics
SELECT timestamptz '2026-01-01 00:00+00' + g * interval '1 minute', 'h' || h,
       20 + 30 * random() + h, 40 + 10 * random(), CASE WHEN h <= 2 THEN 'eu' ELSE 'us' END
FROM generate_series(0, 3 * 1440 - 1) g, generate_series(1, 4) h;
CREATE INDEX metrics_ts_brin ON metrics USING brin (ts);
ANALYZE metrics;`,
    presets: [
      { label: 'Hourly rollup', sql: `SELECT date_trunc('hour', ts) AS hour, host,\n       round(avg(cpu)::numeric, 1) AS avg_cpu, round(max(cpu)::numeric, 1) AS max_cpu\nFROM metrics\nWHERE ts >= '2026-01-03 00:00+00' AND ts < '2026-01-03 04:00+00'\nGROUP BY 1, 2 ORDER BY 1, 2;`, note: '<code>date_trunc</code> buckets; Timescale’s <code>time_bucket</code> also supports arbitrary widths like 15 minutes and offsets.' },
      { label: 'Partition pruning', sql: `EXPLAIN SELECT avg(cpu) FROM metrics\nWHERE ts >= '2026-01-03 00:00+00';`, note: 'Only <code>metrics_d3</code> appears in the plan: the same idea as Timescale chunk exclusion.' },
      { label: 'BRIN size vs B-tree', sql: `CREATE INDEX metrics_d3_ts_btree ON metrics_d3 (ts);\nSELECT c.relname, pg_size_pretty(pg_relation_size(c.oid)) AS size\nFROM pg_class c\nWHERE c.relname LIKE 'metrics_d%ts%' ORDER BY 1;`, note: 'BRIN stores min/max per block range (128 pages by default): tiny, and effective because time-series rows arrive in time order. Like ClickHouse’s sparse index, it narrows reads to ranges.' },
      { label: '15-minute buckets', sql: `SELECT to_timestamp(floor(extract(epoch FROM ts) / 900) * 900) AS bucket,\n       count(*) AS n, round(avg(cpu)::numeric, 1) AS avg_cpu\nFROM metrics\nWHERE host = 'h1' AND ts >= '2026-01-02 00:00+00' AND ts < '2026-01-02 02:00+00'\nGROUP BY 1 ORDER BY 1;`, note: 'Arbitrary bucket widths in plain SQL (PG14+ also has <code>date_bin</code>).' },
      { label: 'Downsample + retention', sql: `CREATE TABLE metrics_1h AS\nSELECT date_trunc('hour', ts) AS hour, host, avg(cpu) AS avg_cpu, max(cpu) AS max_cpu, count(*) AS n\nFROM metrics GROUP BY 1, 2;\n\n-- retention: drop a whole partition, not DELETE\nDROP TABLE metrics_d1;\nSELECT (SELECT count(*) FROM metrics) AS raw_rows, (SELECT count(*) FROM metrics_1h) AS hourly_rows;`, note: 'Raw minute data for 2 days remains; hourly rollups keep all 3 days in 1/60th of the rows. Store <code>count</code> (and sums) so rollups can be re-aggregated correctly.' }
    ]
  },
  gotchas: [
    { trap: 'Averaging averages when re-rolling', code: "-- daily from hourly: WRONG if hours have different counts\nSELECT date_trunc('day', hour), avg(avg_cpu) FROM metrics_1h GROUP BY 1;", lang: 'sql', why: 'An hour with 10 samples weighs the same as one with 3600. Percentiles cannot be combined at all from stored percentiles.', fix: 'Store <code>sum</code> and <code>count</code> (avg = Σsum / Σcount), min/max, and mergeable sketches for percentiles (Timescale <code>percentile_agg</code>/uddsketch, ClickHouse <code>quantileState</code> in AggregatingMergeTree).' },
    { trap: 'High-cardinality labels', why: 'Putting <code>user_id</code>, <code>request_id</code> or a full URL into series labels multiplies distinct series. Time-series databases (Prometheus, InfluxDB) index every series; memory and index size explode, compression ratio collapses.', fix: 'Keep labels bounded (host, region, status class). Put unbounded identifiers in logs/traces or a columnar store (ClickHouse handles high cardinality in columns well, but not in ORDER BY prefixes).' },
    { trap: 'Single-row inserts into ClickHouse', why: 'Each INSERT creates a new <b>part</b> on disk. Thousands of small inserts per second create parts faster than merges combine them, ending in “Too many parts” errors.', fix: 'Batch inserts (thousands to hundreds of thousands of rows, about one per second), use a Buffer/Kafka engine, or <code>async_insert=1</code> to let the server batch.' },
    { trap: 'Choosing ClickHouse ORDER BY like an OLTP primary key', why: 'The ORDER BY (sorting key) decides physical order, the sparse index and compression. A unique id first scatters similar values and makes range filters useless; it is <b>not</b> a uniqueness constraint.', fix: 'Order by low-cardinality filter columns first, then time: <code>ORDER BY (tenant_id, metric, ts)</code>. Deduplicate with ReplacingMergeTree (eventually, at merge time) or <code>FINAL</code> at query cost.' },
    { trap: 'Updating compressed chunks', why: 'Timescale compression turns a chunk into columnar batches (up to 1000 rows per segment); updates and deletes there are much more expensive than on raw rows (and before 2.11 were not supported at all).', fix: 'Compress only chunks past the late-arrival window (<code>add_compression_policy(..., INTERVAL \'7 days\')</code>). Choose <code>segmentby</code> = the column you filter by (e.g. device_id) and <code>orderby</code> = ts DESC.' },
    { trap: 'Retention with DELETE', why: '<code>DELETE FROM metrics WHERE ts &lt; now() - interval \'90 days\'</code> rewrites nothing but leaves millions of dead tuples, WAL and vacuum work; in ClickHouse a mutation rewrites whole parts.', fix: 'Drop whole partitions/chunks (<code>drop_chunks</code>, <code>add_retention_policy</code>, <code>DROP TABLE</code> partition) or use ClickHouse <code>TTL ts + INTERVAL 90 DAY</code> with partitions by month.' }
  ],
  scenarios: [
    { title: 'Grafana dashboards time out after a year of growth',
      symptom: 'A 30-day CPU panel takes 40 s; the raw metrics table is 3 TB.',
      diagnose: 'EXPLAIN shows a scan of 30 days of raw 10-second samples for every refresh, from every viewer.',
      cause: 'Dashboards aggregate raw data on every load. No rollups exist.',
      fix: 'Create a continuous aggregate at 1-minute and 1-hour granularity with a refresh policy, and point long-range panels at the hourly view. Real-time aggregation unions the not-yet-materialized tail.',
      fixCode: `CREATE MATERIALIZED VIEW cpu_1h WITH (timescaledb.continuous) AS
SELECT time_bucket('1 hour', ts) AS bucket, host,
       avg(cpu) AS avg_cpu, max(cpu) AS max_cpu, count(*) AS n
FROM metrics GROUP BY bucket, host;

SELECT add_continuous_aggregate_policy('cpu_1h',
  start_offset => INTERVAL '3 days', end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '30 minutes');`, lang: 'sql' },
    { title: 'ClickHouse: “Too many parts” during a traffic spike',
      symptom: 'Inserts fail with <code>TOO_MANY_PARTS</code>; merges are maxed out.',
      cause: 'Each of 200 app pods inserted every event individually. Each INSERT created a part; merges could not keep up and the per-partition part limit was hit.',
      fix: 'Route events through Kafka and a Kafka engine table + materialized view (large batches), or enable <code>async_insert</code>. Also check PARTITION BY is coarse (month/day), not per hour or per tenant.' },
    { title: 'The time-series DB runs out of memory after adding a label',
      symptom: 'After deploying a metric with a <code>customer_id</code> label, memory doubles and ingestion slows.',
      cause: 'Cardinality: 200 metrics × 50 hosts was 10k series; × 80k customers is hundreds of millions.',
      fix: 'Remove the label; aggregate per customer in the application or in a columnar store where customer_id is a column, not a series key.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Table with 40 columns, 1 billion rows. Query: <code>SELECT avg(cpu) WHERE ts &gt; now() - interval \'1 day\'</code>. Roughly what fraction of the table’s bytes does a column store read compared to a row store that has to scan the whole time range?', options: ['The same', 'About 2/40 of the columns, before compression', 'About 1/2', 'Only the index'], answer: 1, explain: 'A column store reads only <code>ts</code> and <code>cpu</code>; sorted by time it also skips granules outside the day. Compression shrinks that further.' },
    { kind: 'concept', q: 'What does the ClickHouse sparse primary index store?', options: ['One entry per row', 'The first sorting-key value of every granule (default 8192 rows)', 'A hash of every row', 'A B-tree of all unique keys'], answer: 1, explain: 'Marks every granule; a range query binary-searches marks and reads only candidate granules. Small enough to stay in memory.' },
    { kind: 'concept', q: 'You need daily averages from a stored hourly rollup (avg_cpu, n). Which is correct?', options: ['avg(avg_cpu)', 'sum(avg_cpu * n) / sum(n)', 'max(avg_cpu)', 'median(avg_cpu)'], answer: 1, explain: 'Weight by count, or better store sum and count directly.' },
    { kind: 'predict', q: 'Partitions: metrics_d1 (Jan 1), d2 (Jan 2), d3 (Jan 3). How many are scanned?', code: `EXPLAIN SELECT avg(cpu) FROM metrics\nWHERE ts >= '2026-01-02 12:00+00' AND ts < '2026-01-03 06:00+00';`, options: ['1', '2', '3', '0, it uses BRIN only'], answer: 1, explain: 'The range spans part of Jan 2 and part of Jan 3: d2 and d3. d1 is pruned at plan time.' },
    { kind: 'concept', q: 'Why does ORDER BY (metric, host, ts) usually compress better than ORDER BY (ts, metric, host) in ClickHouse?', options: ['It does not matter', 'Rows of the same series sit together, so neighbouring values are similar (long runs, small deltas)', 'ts cannot be compressed', 'Because primary keys must start with a string'], answer: 1, explain: 'Codecs like Delta/DoubleDelta/Gorilla and LZ4/ZSTD love runs of similar values. Interleaving all series by time destroys that locality.' },
    { kind: 'concept', q: 'TimescaleDB retention policy drops data older than 90 days. What does it do physically?', options: ['DELETE rows, then VACUUM', 'Drops entire chunks whose time range is fully older than 90 days', 'Compresses the rows', 'Moves rows to S3'], answer: 1, explain: '<code>drop_chunks</code>: a metadata operation per chunk, no dead tuples. A chunk partially newer than the cutoff is kept until fully expired.' },
    { kind: 'concept', q: 'Which workload is the poorest fit for ClickHouse?', options: ['Billions of log lines, aggregated by minute', 'Product analytics funnels', 'Frequent single-row updates of order status with transactions', 'Append-only metrics'], answer: 2, explain: 'Updates are mutations (rewrite parts) or lightweight-delete/replace patterns, and there are no multi-statement OLTP transactions. Keep that in Postgres; see <a href="oltp-vs-olap.html">OLTP vs OLAP</a>.' }
  ],
  interview: [
    { q: 'Why are column stores fast for analytics?', a: '<ul><li>Read only referenced columns (I/O ∝ columns used).</li><li>Columns of one type compress very well (run-length, delta, dictionary, LZ4/ZSTD): 5–20× typical.</li><li>Vectorized execution processes batches of values with SIMD.</li><li>Sparse indexes / min-max skip whole blocks.</li></ul><p>Cost: a single-row insert or update touches every column file, so they want batched appends.</p>', lvl: 'core' },
    { q: 'Explain a TimescaleDB hypertable.', a: '<p>A parent table that Timescale partitions into <b>chunks</b> by a time column (and optionally a space column). Chunks are created on insert; the planner excludes chunks outside the query range (also at execution time for <code>now()</code>-relative predicates). Size chunks so the active chunk and its indexes fit in memory (default 7 days). Retention drops whole chunks; compression turns old chunks into columnar form.</p>', lvl: 'core' },
    { q: 'How does Timescale compression work?', a: '<p>Per chunk, rows are grouped by <code>segmentby</code> columns and ordered by <code>orderby</code>, then stored as batches of up to 1000 rows where each column is an array compressed with a type-specific algorithm (delta-of-delta, Gorilla for floats, dictionary, LZ4). Typical savings are 90%+. Queries filtering on <code>segmentby</code> skip batches; updates on compressed data are costlier.</p>', lvl: 'deep' },
    { q: 'What is a continuous aggregate?', a: '<p>A materialized view over <code>time_bucket</code> that Timescale refreshes incrementally: only buckets invalidated by new or changed raw data are recomputed, on a policy schedule. Real-time mode unions materialized buckets with a live aggregate of the not-yet-materialized tail. Hierarchical caggs (2.9+) build hourly on top of minutely.</p>', lvl: 'core' },
    { q: 'Describe ClickHouse MergeTree.', a: '<p>Each INSERT writes an immutable, sorted <b>part</b> (one file per column plus marks). Background merges combine parts, like an LSM. The <code>ORDER BY</code> key defines sort order; the sparse primary index stores a mark per granule (8192 rows) so queries read only matching granules. <code>PARTITION BY</code> (usually month) groups parts for TTL and drops. Variants: ReplacingMergeTree (dedupe on merge), SummingMergeTree, AggregatingMergeTree (store aggregate states).</p>', fu: 'Is the primary key unique? (No. Uniqueness is not enforced; use ReplacingMergeTree and FINAL or argMax queries.)', lvl: 'deep' },
    { q: 'How do you choose the ClickHouse ORDER BY?', a: '<p>Put the columns most queries filter on with equality first, low cardinality before high, then the time column. E.g. <code>(tenant_id, event_type, toDate(ts), ts)</code>. This maximizes granule skipping and compression. Add data-skipping indexes (minmax, set, bloom_filter) for secondary filters; projections or materialized views for other sort orders.</p>', lvl: 'deep' },
    { q: 'What is downsampling and how do you design retention tiers?', a: '<p>Keep raw data briefly (e.g. 7–30 days), 1-minute rollups for months, 1-hour rollups for years. Store mergeable aggregates (sum, count, min, max, sketches) so coarser tiers derive correctly from finer ones. Apply retention by dropping chunks/partitions or TTL per tier.</p>', lvl: 'core' },
    { q: 'What is cardinality and why does it matter?', a: '<p>The number of distinct series (metric × label combinations). Series-oriented stores (Prometheus, InfluxDB TSM) keep per-series index entries and buffers in memory, so unbounded labels (user id, trace id) blow up memory. Columnar stores tolerate high-cardinality <i>columns</i> but still suffer if those columns lead the sort key.</p>', lvl: 'core' },
    { q: 'Plain Postgres for time series: what do you use?', a: '<p>Declarative range partitioning by time (PG10+, with pruning), BRIN indexes on the time column (tiny, effective for append order), <code>date_trunc</code>/<code>date_bin</code> (PG14+) buckets, materialized views for rollups (full refresh only), and dropping partitions for retention. Tools like pg_partman automate partition creation. See <a href="partitioning.html">partitioning</a>.</p>', lvl: 'core' },
    { q: 'TimescaleDB or ClickHouse?', a: '<p><b>Timescale</b>: it is Postgres. Joins with relational data, transactions, updates, existing tooling; good to tens of TB with compression. <b>ClickHouse</b>: a separate columnar OLAP engine; much faster scans over billions of rows, high ingest with batching, excellent compression; weak at updates, joins are limited by memory, eventual dedup. Many systems use Postgres for OLTP and stream to ClickHouse for analytics; see <a href="oltp-vs-olap.html">OLTP vs OLAP</a>.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'TimescaleDB setup', lang: 'sql', code: `CREATE TABLE metrics (ts timestamptz NOT NULL, device_id int NOT NULL, cpu double precision, mem double precision);
SELECT create_hypertable('metrics', by_range('ts', INTERVAL '1 day'));   -- Timescale 2.13+ syntax

ALTER TABLE metrics SET (timescaledb.compress,
  timescaledb.compress_segmentby = 'device_id',
  timescaledb.compress_orderby   = 'ts DESC');
SELECT add_compression_policy('metrics', INTERVAL '7 days');
SELECT add_retention_policy('metrics',  INTERVAL '90 days');

SELECT time_bucket('15 minutes', ts) AS b, device_id, avg(cpu)
FROM metrics WHERE ts > now() - INTERVAL '6 hours'
GROUP BY b, device_id ORDER BY b;` },
    { title: 'ClickHouse MergeTree', lang: 'sql', code: `CREATE TABLE events
(
  tenant_id  UInt32,
  event_type LowCardinality(String),
  ts         DateTime64(3) CODEC(DoubleDelta, ZSTD),
  user_id    UInt64,
  value      Float64 CODEC(Gorilla, ZSTD)
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(ts)
ORDER BY (tenant_id, event_type, ts)
TTL toDateTime(ts) + INTERVAL 180 DAY;

-- rollup maintained on insert
CREATE MATERIALIZED VIEW events_1h ENGINE = AggregatingMergeTree
ORDER BY (tenant_id, event_type, hour) AS
SELECT tenant_id, event_type, toStartOfHour(ts) AS hour,
       countState() AS n, avgState(value) AS avg_v, quantileState(0.95)(value) AS p95
FROM events GROUP BY tenant_id, event_type, hour;
-- query with countMerge(n), avgMerge(avg_v), quantileMerge(0.95)(p95)` },
    { title: 'Batched inserts (Java, JDBC)', lang: 'java', code: `// ClickHouse: never insert row by row. Buffer and flush in large batches.
try (PreparedStatement ps = conn.prepareStatement(
        "INSERT INTO events (tenant_id, event_type, ts, user_id, value) VALUES (?, ?, ?, ?, ?)")) {
  for (Event e : buffer) {                 // e.g. 50_000 events or 1 s, whichever first
    ps.setInt(1, e.tenant()); ps.setString(2, e.type());
    ps.setTimestamp(3, Timestamp.from(e.ts())); ps.setLong(4, e.user()); ps.setDouble(5, e.value());
    ps.addBatch();
  }
  ps.executeBatch();                        // one INSERT → one part
}` }
  ]
});
