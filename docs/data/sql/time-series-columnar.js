IA.register({
  track: 'sql',
  slug: 'time-series-columnar',
  title: 'Time-series & columnar stores',
  tagline: 'Time-series data is mostly appended, queried by time range and aggregated. Two tools fit it well. <b>TimescaleDB</b> is Postgres plus automatic time chunks, compression and incrementally refreshed rollups. <b>ClickHouse</b> is a columnar engine (MergeTree) that reads only the columns a query needs, sorted and compressed.',
  tldr: {
    problem: 'A metrics table grows by billions of rows. “Average CPU per host per hour, last 30 days” reads huge row-oriented tables, and the indexes keep growing. Deleting old data with <code>DELETE</code> leaves millions of dead rows for VACUUM to clean up.',
    model: '<ul><li>Partition by <b>time</b>. Queries then touch only recent chunks, and retention drops whole chunks.</li><li>Store old data <b>column by column</b>. An aggregate then reads two columns, not forty, and similar values compress 10× or more.</li><li>Precompute <b>rollups</b> (pre-aggregated summaries), so dashboards never touch raw data.</li></ul>',
    hook: 'A row store reads <b>every byte of every row</b> it touches. A column store reads only the columns in the query, already compressed. That is why ClickHouse answers aggregates in milliseconds, yet is a poor fit for “update order 42”.',
    facts: [
      { v: '7 days', l: 'default TimescaleDB chunk_time_interval for a hypertable. Tune it so recent chunks and their indexes fit in memory' },
      { v: '8192', l: 'rows per granule (ClickHouse’s default index_granularity). The sparse primary index stores one entry (mark) per granule' },
      { v: '~1/s', l: 'recommended ClickHouse INSERT rate per table, in large batches (≥ 1000 rows). Each INSERT creates a new part that must be merged' }
    ]
  },
  intro: {
    what: '<b>Time-series</b> data is a stream of timestamped measurements: CPU usage, sensor readings, stock prices, page views. You add new rows constantly and almost never change old ones. Questions cover time ranges (“last hour”, “per day this month”). <b>Columnar</b> storage keeps each column’s values together on disk, instead of each row’s values. An aggregate then reads only the columns it uses, which makes it cheap.',
    analogy: { icon: '🗄️', title: 'Filing cabinet by month, ledger by column', text: 'Put each month’s paperwork in its own drawer (time chunks). To find March you open one drawer. To throw out last year you empty whole drawers. Now also copy every form’s “amount” onto one long tape (a column). Adding up amounts means reading one tape, not every form.' },
    steps: [
      { t: 'Partition by time', d: 'A TimescaleDB hypertable splits data into time chunks automatically. Plain Postgres can do the same with range partitioning.', code: "SELECT create_hypertable('metrics', by_range('ts', INTERVAL '1 day'));" },
      { t: 'Query a time range', d: 'The planner skips chunks outside the range. Timescale calls this chunk exclusion; Postgres calls it partition pruning.' },
      { t: 'Store old data by column', d: 'Timescale compression and ClickHouse MergeTree store each column separately, compressed. An aggregate reads only the columns it needs.' },
      { t: 'Roll up', d: 'Precompute per-minute or per-hour aggregates and serve dashboards from them. Timescale uses continuous aggregates; ClickHouse and Postgres use materialized views.', code: "SELECT date_trunc('hour', ts), host, avg(cpu)\nFROM metrics GROUP BY 1, 2;" },
      { t: 'Drop old data cheaply', d: 'Retention drops whole chunks or partitions. Unlike DELETE, this is near-instant and leaves nothing for VACUUM.' }
    ],
    widget: 'time-series-columnar-intro',
    terms: [
      ['hypertable', 'A TimescaleDB table that is split into time chunks automatically.'],
      ['chunk', 'One child table that holds one time range of a hypertable (optionally also split by another column, such as device).'],
      ['continuous aggregate', 'A Timescale materialized view over time buckets. It refreshes only the buckets whose raw data changed.'],
      ['MergeTree', 'The main ClickHouse table engine. It stores sorted parts that never change and merges them in the background.'],
      ['sparse primary index', 'One index entry per granule (block of 8192 rows), not per row. It is tiny, fits in memory and narrows reads to matching granules.'],
      ['cardinality', 'Here: the number of distinct series, i.e. unique host × metric × label combinations.']
    ]
  },
  visual: {
    title: 'Row store vs column store: bytes read',
    caption: 'Pick a query and a layout. The grid is a table with 8 columns. Highlighted cells are the bytes read from disk. Toggle compression to see sorted, similar column values shrink.'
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
      { label: 'Hourly rollup', sql: `SELECT date_trunc('hour', ts) AS hour, host,\n       round(avg(cpu)::numeric, 1) AS avg_cpu, round(max(cpu)::numeric, 1) AS max_cpu\nFROM metrics\nWHERE ts >= '2026-01-03 00:00+00' AND ts < '2026-01-03 04:00+00'\nGROUP BY 1, 2 ORDER BY 1, 2;`, note: '<code>date_trunc</code> rounds to the hour. Timescale’s <code>time_bucket</code> also supports any width, such as 15 minutes, and offsets.' },
      { label: 'Partition pruning', sql: `EXPLAIN SELECT avg(cpu) FROM metrics\nWHERE ts >= '2026-01-03 00:00+00';`, note: 'Only <code>metrics_d3</code> appears in the plan. Timescale chunk exclusion works the same way.' },
      { label: 'BRIN size vs B-tree', sql: `CREATE INDEX metrics_d3_ts_btree ON metrics_d3 (ts);\nSELECT c.relname, pg_size_pretty(pg_relation_size(c.oid)) AS size\nFROM pg_class c\nWHERE c.relname LIKE 'metrics_d%ts%' ORDER BY 1;`, note: 'A BRIN (Block Range Index) stores the min and max per block range (128 pages by default). It is tiny, and it works because time-series rows arrive in time order. Like the ClickHouse sparse index, it narrows reads to ranges.' },
      { label: '15-minute buckets', sql: `SELECT to_timestamp(floor(extract(epoch FROM ts) / 900) * 900) AS bucket,\n       count(*) AS n, round(avg(cpu)::numeric, 1) AS avg_cpu\nFROM metrics\nWHERE host = 'h1' AND ts >= '2026-01-02 00:00+00' AND ts < '2026-01-02 02:00+00'\nGROUP BY 1 ORDER BY 1;`, note: 'Any bucket width in plain SQL. PG14+ also has <code>date_bin</code> for this.' },
      { label: 'Downsample + retention', sql: `CREATE TABLE metrics_1h AS\nSELECT date_trunc('hour', ts) AS hour, host, avg(cpu) AS avg_cpu, max(cpu) AS max_cpu, count(*) AS n\nFROM metrics GROUP BY 1, 2;\n\n-- retention: drop a whole partition, not DELETE\nDROP TABLE metrics_d1;\nSELECT (SELECT count(*) FROM metrics) AS raw_rows, (SELECT count(*) FROM metrics_1h) AS hourly_rows;`, note: 'Raw minute data remains for 2 days. Hourly rollups keep all 3 days in 1/60th of the rows. Store <code>count</code> (and sums) so you can re-aggregate rollups correctly.' }
    ]
  },
  gotchas: [
    { trap: 'Averaging averages when re-rolling', code: "-- daily from hourly: WRONG if hours have different counts\nSELECT date_trunc('day', hour), avg(avg_cpu) FROM metrics_1h GROUP BY 1;", lang: 'sql', why: 'An hour with 10 samples then counts as much as an hour with 3600. Stored percentiles cannot be combined into a correct percentile at all.', fix: '<ul><li>Store <code>sum</code> and <code>count</code>, then compute avg = Σsum / Σcount.</li><li>Store min and max.</li><li>For percentiles, store mergeable sketches (compact summaries that can be combined): Timescale <code>percentile_agg</code>/UddSketch, or ClickHouse <code>quantileState</code> in AggregatingMergeTree.</li></ul>' },
    { trap: 'High-cardinality labels', why: 'Putting <code>user_id</code>, <code>request_id</code> or a full URL into series labels multiplies the number of distinct series. Series-oriented databases (Prometheus, InfluxDB 1.x/2.x) index every series. Memory and index size grow with each new series, and compression gets much worse.', fix: 'Keep labels to small, fixed sets (host, region, status class). Put unbounded identifiers in logs, traces or a columnar store. ClickHouse handles high-cardinality columns well, but not at the front of ORDER BY.' },
    { trap: 'Single-row inserts into ClickHouse', why: 'Each INSERT creates a new <b>part</b> on disk. Thousands of small inserts per second create parts faster than merges combine them. Inserts then fail with “Too many parts”.', fix: '<ul><li>Batch inserts: thousands to hundreds of thousands of rows, about one INSERT per second.</li><li>Or insert through a Buffer or Kafka engine table.</li><li>Or set <code>async_insert=1</code> so the server batches for you.</li></ul>' },
    { trap: 'Choosing ClickHouse ORDER BY like an OLTP primary key', why: 'The ORDER BY (sorting key) decides the physical order on disk, the sparse index and compression. Putting a unique id first scatters similar values, and range filters can no longer skip granules. ORDER BY is <b>not</b> a uniqueness constraint.', fix: 'Put filter columns with few distinct values first, then time: <code>ORDER BY (tenant_id, metric, ts)</code>. Deduplicate with ReplacingMergeTree (eventually, at merge time) or with <code>FINAL</code>, which costs query time.' },
    { trap: 'Updating compressed chunks', why: 'Timescale compression turns a chunk into columnar batches of up to 1000 rows. Updating or deleting rows there costs much more than on raw rows. Before 2.11 it was not supported at all. (Since 2.18 Timescale calls this the columnstore; the compression API still works.)', fix: 'Compress only chunks older than the window in which late data still arrives (<code>add_compression_policy(..., INTERVAL \'7 days\')</code>). Set <code>segmentby</code> to the column you filter by (e.g. device_id) and <code>orderby</code> to ts DESC.' },
    { trap: 'Retention with DELETE', why: 'In Postgres, <code>DELETE FROM metrics WHERE ts &lt; now() - interval \'90 days\'</code> frees no space right away. It leaves millions of dead rows, writes write-ahead log (WAL) and creates VACUUM work. In ClickHouse, a DELETE mutation rewrites whole parts.', fix: 'Drop whole partitions or chunks: <code>drop_chunks</code>, <code>add_retention_policy</code>, or <code>DROP TABLE</code> on a partition. In ClickHouse, use <code>TTL ts + INTERVAL 90 DAY</code> with monthly partitions.' }
  ],
  scenarios: [
    { title: 'Grafana dashboards time out after a year of growth',
      symptom: 'A 30-day CPU panel takes 40 s. The raw metrics table is 3 TB.',
      diagnose: 'EXPLAIN shows a scan of 30 days of raw 10-second samples on every refresh, for every viewer.',
      cause: 'Dashboards aggregate raw data on every load. No rollups exist.',
      fix: 'Create continuous aggregates at 1-minute and 1-hour granularity, each with a refresh policy. Point long-range panels at the hourly view. To include the newest, not-yet-refreshed data, turn on real-time aggregation (<code>materialized_only = false</code>); it is off by default since 2.13.',
      fixCode: `CREATE MATERIALIZED VIEW cpu_1h WITH (timescaledb.continuous) AS
SELECT time_bucket('1 hour', ts) AS bucket, host,
       avg(cpu) AS avg_cpu, max(cpu) AS max_cpu, count(*) AS n
FROM metrics GROUP BY bucket, host;

SELECT add_continuous_aggregate_policy('cpu_1h',
  start_offset => INTERVAL '3 days', end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '30 minutes');`, lang: 'sql' },
    { title: 'ClickHouse: “Too many parts” during a traffic spike',
      symptom: 'Inserts fail with <code>TOO_MANY_PARTS</code>. Merges run at full capacity.',
      cause: 'Each of 200 app pods inserted every event on its own. Each INSERT created a part. Merges could not keep up, and the partition hit its part limit.',
      fix: '<ul><li>Route events through Kafka, into a Kafka engine table plus a materialized view, which inserts large batches.</li><li>Or enable <code>async_insert</code>.</li><li>Check that PARTITION BY is coarse (month or day), not per hour or per tenant.</li></ul>' },
    { title: 'The time-series DB runs out of memory after adding a label',
      symptom: 'After a deploy adds a metric with a <code>customer_id</code> label, memory doubles and ingestion slows.',
      cause: 'Series count (cardinality) exploded. 200 metrics × 50 hosts was 10k series. Multiplying by 80k customers gives hundreds of millions.',
      fix: 'Remove the label. Aggregate per customer in the application, or in a columnar store where customer_id is a column, not part of a series key.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Table with 40 columns, 1 billion rows. Query: <code>SELECT avg(cpu) WHERE ts &gt; now() - interval \'1 day\'</code>. Roughly what fraction of the table’s bytes does a column store read compared to a row store that has to scan the whole time range?', options: ['The same', 'About 2/40 of the columns, before compression', 'About 1/2', 'Only the index'], answer: 1, explain: 'A column store reads only <code>ts</code> and <code>cpu</code>. If the data is sorted by time, it also skips granules outside the day. Compression shrinks the bytes further.' },
    { kind: 'concept', q: 'What does the ClickHouse sparse primary index store?', options: ['One entry per row', 'The first sorting-key value of every granule (default 8192 rows)', 'A hash of every row', 'A B-tree of all unique keys'], answer: 1, explain: 'It stores one mark per granule. A range query binary-searches the marks and reads only candidate granules. The index is small enough to stay in memory.' },
    { kind: 'concept', q: 'You need daily averages from a stored hourly rollup (avg_cpu, n). Which is correct?', options: ['avg(avg_cpu)', 'sum(avg_cpu * n) / sum(n)', 'max(avg_cpu)', 'median(avg_cpu)'], answer: 1, explain: 'Weight each hour by its count. Better: store sum and count directly.' },
    { kind: 'predict', q: 'Partitions: metrics_d1 (Jan 1), d2 (Jan 2), d3 (Jan 3). How many are scanned?', code: `EXPLAIN SELECT avg(cpu) FROM metrics\nWHERE ts >= '2026-01-02 12:00+00' AND ts < '2026-01-03 06:00+00';`, options: ['1', '2', '3', '0, it uses BRIN only'], answer: 1, explain: 'The range covers part of Jan 2 and part of Jan 3, so d2 and d3 are scanned. The planner prunes d1 at plan time.' },
    { kind: 'concept', q: 'Why does ORDER BY (metric, host, ts) usually compress better than ORDER BY (ts, metric, host) in ClickHouse?', options: ['It does not matter', 'Rows of the same series sit together, so neighbouring values are similar (long runs, small deltas)', 'ts cannot be compressed', 'Because primary keys must start with a string'], answer: 1, explain: 'Codecs such as Delta, DoubleDelta, Gorilla, LZ4 and ZSTD compress runs of similar values best. Sorting by time first interleaves all series, so neighboring values differ.' },
    { kind: 'concept', q: 'TimescaleDB retention policy drops data older than 90 days. What does it do physically?', options: ['DELETE rows, then VACUUM', 'Drops entire chunks whose time range is fully older than 90 days', 'Compresses the rows', 'Moves rows to S3'], answer: 1, explain: 'It calls <code>drop_chunks</code>, which drops each chunk as a table and leaves no dead rows. A chunk that is partly newer than the cutoff stays until all of it has expired.' },
    { kind: 'concept', q: 'Which workload is the poorest fit for ClickHouse?', options: ['Billions of log lines, aggregated by minute', 'Product analytics funnels', 'Frequent single-row updates of order status with transactions', 'Append-only metrics'], answer: 2, explain: 'ClickHouse updates are mutations that rewrite parts, or delete/replace workarounds. It has no multi-statement transactions for online transaction processing (OLTP). Keep that workload in Postgres; see <a href="oltp-vs-olap.html">OLTP vs OLAP</a>.' }
  ],
  interview: [
    { q: 'Why are column stores fast for analytics?', a: '<ul><li>They read only the columns a query uses, so I/O scales with the columns used.</li><li>A column holds one type of data, so it compresses well (run-length, delta, dictionary, LZ4/ZSTD): 5–20× is typical.</li><li>Vectorized execution processes batches of values with SIMD (one CPU instruction on many values).</li><li>Sparse and min/max indexes skip whole blocks.</li></ul><p>The cost: a single-row insert or update touches every column file. Column stores need batched appends.</p>', lvl: 'core' },
    { q: 'Explain a TimescaleDB hypertable.', a: '<p>A hypertable is a parent table that Timescale splits into <b>chunks</b> by a time column (and optionally by a second column). Inserts create chunks as needed. The planner skips chunks outside the query range. For <code>now()</code>-relative filters it skips them at execution time.</p><ul><li>Size chunks so the active chunk and its indexes fit in memory (default 7 days).</li><li>Retention drops whole chunks.</li><li>Compression turns old chunks into columnar form.</li></ul>', lvl: 'core' },
    { q: 'How does Timescale compression work?', a: '<p>Within each chunk, Timescale groups rows by the <code>segmentby</code> columns and sorts them by <code>orderby</code>. It stores them in batches of up to 1000 rows. In each batch, every column becomes an array compressed with a type-specific algorithm: delta-of-delta for timestamps, Gorilla for floats, dictionary, LZ4.</p><p>Typical savings are 90%+. Queries that filter on <code>segmentby</code> skip whole batches. Updates on compressed data cost more. Since 2.18 this storage is branded the columnstore (Hypercore).</p>', lvl: 'deep' },
    { q: 'What is a continuous aggregate?', a: '<p>A materialized view over <code>time_bucket</code> that Timescale refreshes incrementally. On a policy schedule, it recomputes only the buckets whose raw data was added or changed.</p><ul><li>Real-time mode combines the stored buckets with a live aggregate of the newest, not-yet-refreshed rows. It is off by default since 2.13 (<code>materialized_only = false</code> turns it on).</li><li>Hierarchical continuous aggregates (2.9+) build hourly on top of per-minute ones.</li></ul>', lvl: 'core' },
    { q: 'Describe ClickHouse MergeTree.', a: '<p>Each INSERT writes a sorted <b>part</b> that never changes: one file per column, plus marks. Background merges combine parts, as in a log-structured merge tree (LSM). The <code>ORDER BY</code> key sets the sort order. The sparse primary index stores a mark per granule (8192 rows), so queries read only matching granules. <code>PARTITION BY</code> (usually month) groups parts for TTL and drops.</p><p>Variants: ReplacingMergeTree (dedupes on merge), SummingMergeTree, AggregatingMergeTree (stores aggregate states).</p>', fu: 'Is the primary key unique? (No. ClickHouse does not enforce uniqueness. Use ReplacingMergeTree with FINAL or argMax queries.)', lvl: 'deep' },
    { q: 'How do you choose the ClickHouse ORDER BY?', a: '<p>Put first the columns most queries filter on with equality. Order them from few distinct values to many, then add the time column. Example: <code>(tenant_id, event_type, toDate(ts), ts)</code>. This skips the most granules and compresses best.</p><ul><li>For other filters, add data-skipping indexes (minmax, set, bloom_filter).</li><li>For other sort orders, add projections or materialized views.</li></ul>', lvl: 'deep' },
    { q: 'What is downsampling and how do you design retention tiers?', a: '<p>Downsampling means replacing raw points with coarser summaries. A typical tier plan:</p><ul><li>raw data for a short time (e.g. 7–30 days);</li><li>1-minute rollups for months;</li><li>1-hour rollups for years.</li></ul><p>Store mergeable aggregates (sum, count, min, max, sketches), so each coarser tier is computed correctly from the finer one. Apply retention per tier by dropping chunks or partitions, or with TTL.</p>', lvl: 'core' },
    { q: 'What is cardinality and why does it matter?', a: '<p>Cardinality is the number of distinct series (metric × label combinations). Series-oriented stores (Prometheus, the InfluxDB 1.x/2.x TSM engine) keep index entries and buffers per series in memory. Unbounded labels (user id, trace id) make memory grow until the process runs out. Columnar stores tolerate high-cardinality <i>columns</i>. They still compress and skip poorly if those columns lead the sort key.</p>', lvl: 'core' },
    { q: 'Plain Postgres for time series: what do you use?', a: '<ul><li>Declarative range partitioning by time (PG10+), with partition pruning.</li><li>BRIN indexes on the time column: tiny, and effective when rows arrive in time order.</li><li><code>date_trunc</code> or <code>date_bin</code> (PG14+) for buckets.</li><li>Materialized views for rollups (full refresh only).</li><li>Dropping partitions for retention.</li></ul><p>pg_partman automates partition creation. See <a href="partitioning.html">partitioning</a>.</p>', lvl: 'core' },
    { q: 'TimescaleDB or ClickHouse?', a: '<p><b>Timescale</b> is Postgres. You keep joins with relational data, transactions, updates and existing tooling. With compression it handles tens of TB.</p><p><b>ClickHouse</b> is a separate columnar engine for online analytical processing (OLAP). It scans billions of rows much faster, ingests fast with batching and compresses very well. It is weak at updates, and dedup happens only eventually. Joins need care: the default hash join holds the right-hand table in memory (grace hash join can spill to disk).</p><p>Many systems use Postgres for OLTP and stream changes to ClickHouse for analytics; see <a href="oltp-vs-olap.html">OLTP vs OLAP</a>.</p>', lvl: 'deep' }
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
