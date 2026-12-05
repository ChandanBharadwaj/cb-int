IA.register({
  track: 'sql',
  slug: 'partitioning',
  title: 'Table partitioning & pruning',
  tagline: 'A partitioned table is a <b>router</b> in front of ordinary tables. Each row goes to the one partition whose bounds match its key. Queries that filter on the key skip the other partitions. Old data leaves with a <code>DROP TABLE</code> instead of a giant <code>DELETE</code>.',
  tldr: {
    problem: 'A 4 TB events table. Deleting last year’s rows takes days and leaves the table full of dead rows. Vacuum never finishes. Every index is too big to stay in memory.',
    model: 'The parent table stores no rows. <code>PARTITION BY RANGE / LIST / HASH (key)</code> routes each row to a child table (a partition). The planner skips partitions that cannot match (<b>pruning</b>), either while planning or while executing.',
    hook: 'Partitioning only helps queries that filter on the partition key. A query that doesn’t now scans 365 tables instead of one.',
    facts: [
      { v: 'PG10 / 11', l: 'PG10 added declarative range and list partitioning. PG11 added hash, the default partition, partitioned indexes and execution-time pruning.' },
      { v: 'key ⊂ UNIQUE', l: 'a primary key or unique constraint on a partitioned table must include every partition-key column.' },
      { v: 'PG14', l: '<code>DETACH PARTITION … CONCURRENTLY</code>: detach a partition without blocking queries on the parent.' }
    ]
  },
  intro: {
    what: 'When a table gets very large, you can split it into smaller tables called <b>partitions</b>, for example one per month. You still query the parent table as if it were one table. Postgres sends each inserted row to the right partition. When your query says which months it needs, Postgres reads only those.',
    analogy: { icon: '🗄️', title: 'A filing cabinet with a drawer per month', text: 'Invoices go into the drawer of their month. To find March invoices, you open one drawer, not the whole cabinet. To throw away 2019, you remove those drawers. You don’t pull out every sheet one by one.' },
    steps: [
      { t: 'Create the parent', d: 'Choose a partition key and a method. The parent holds no rows itself.', code: "CREATE TABLE events (id bigint, created_at timestamptz NOT NULL, kind text)\nPARTITION BY RANGE (created_at);" },
      { t: 'Create the partitions', d: 'Each partition is a normal table with bounds. The lower bound is included. The upper bound is excluded.', code: "CREATE TABLE events_2025_03 PARTITION OF events\n  FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');" },
      { t: 'Insert and query the parent', d: 'Postgres routes rows automatically. A WHERE clause on <code>created_at</code> lets Postgres skip the other months (pruning).', code: "SELECT count(*) FROM events\nWHERE created_at >= '2025-03-05' AND created_at < '2025-03-06';" },
      { t: 'Remove old data instantly', d: 'Dropping a partition deletes its rows without scanning them. It leaves no dead rows for vacuum to clean up.', code: 'ALTER TABLE events DETACH PARTITION events_2024_01;\nDROP TABLE events_2024_01;' }
    ],
    terms: [
      ['partition key', 'The column(s) whose value decides which partition a row goes to.'],
      ['range / list / hash', 'Partition by value ranges (dates), by explicit lists (regions), or by a hash of the key (an even spread).'],
      ['partition pruning', 'The planner skips partitions that cannot contain matching rows.'],
      ['default partition', 'Catches rows that fit no other partition.'],
      ['attach / detach', 'Turn an existing table into a partition, or a partition back into a standalone table.']
    ]
  },
  visual: {
    title: 'Watch rows being routed',
    caption: 'Pick a partitioning method and press Play. Each inserted row goes to exactly one partition. Then a query runs, and pruned partitions turn gray. Toggle the default partition to see where an out-of-range row lands.'
  },
  extras: [
    { id: 'partitioning-pruning', title: 'Pruning explorer', label: 'Interactive', caption: 'Pick a WHERE clause on the monthly <code>events</code> table. See which partitions are scanned. See whether pruning happens when the plan is made or when it runs. The plans match the playground.' }
  ],
  playground: {
    setup: `
CREATE TABLE events (id bigint GENERATED ALWAYS AS IDENTITY, tenant_id int NOT NULL,
  created_at timestamptz NOT NULL, kind text NOT NULL, payload text) PARTITION BY RANGE (created_at);
CREATE TABLE events_2025_01 PARTITION OF events FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE events_2025_02 PARTITION OF events FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE events_2025_03 PARTITION OF events FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE events_2025_04 PARTITION OF events FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE events_default PARTITION OF events DEFAULT;
CREATE INDEX ON events (tenant_id, created_at);           -- cascades to every partition
INSERT INTO events (tenant_id, created_at, kind)
SELECT 1 + g % 50, timestamptz '2025-01-01' + (g % 120) * interval '1 day' + (g % 1440) * interval '1 minute',
       (ARRAY['click','view','buy'])[1 + g % 3]
FROM generate_series(1, 20000) g;
CREATE TABLE customers (id int NOT NULL, region text NOT NULL, name text) PARTITION BY LIST (region);
CREATE TABLE customers_eu PARTITION OF customers FOR VALUES IN ('DE','FR','NL');
CREATE TABLE customers_us PARTITION OF customers FOR VALUES IN ('US','CA');
CREATE TABLE sessions (id bigint NOT NULL, user_id int NOT NULL) PARTITION BY HASH (user_id);
CREATE TABLE sessions_p0 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE sessions_p1 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE sessions_p2 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE sessions_p3 PARTITION OF sessions FOR VALUES WITH (MODULUS 4, REMAINDER 3);
INSERT INTO sessions SELECT g, g FROM generate_series(1, 1000) g;
ANALYZE events; ANALYZE sessions;`,
    presets: [
      { label: 'Routing', sql: `SELECT tableoid::regclass AS partition, count(*) FROM events GROUP BY 1 ORDER BY 1;\nSELECT tableoid::regclass AS partition, count(*) FROM sessions GROUP BY 1 ORDER BY 1;`, note: '<code>tableoid::regclass</code> shows which partition each row physically lives in. The hash partitions hold roughly equal counts.' },
      { label: 'At plan time', sql: `EXPLAIN (COSTS OFF)\nSELECT count(*) FROM events\nWHERE created_at >= '2025-03-05' AND created_at < '2025-03-06';`, note: 'Only <code>events_2025_03</code> appears in the plan. The planner removed the other four.' },
      { label: 'At execution', sql: `-- the value is unknown until execution (subquery / parameter)\nEXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)\nSELECT count(*) FROM events\nWHERE created_at >= (SELECT timestamptz '2025-04-10');`, note: 'All partitions are in the plan, but three show <code>(never executed)</code>. The executor pruned them at run time.' },
      { label: 'Key in a function', sql: `EXPLAIN (COSTS OFF)\nSELECT count(*) FROM events\nWHERE date_trunc('month', created_at) = '2025-03-01';`, note: 'A function around the key hides it from the pruning logic, so all five partitions are scanned. Write a range on the bare column instead.' },
      { label: 'Attach / detach', sql: `-- prepare May off-line, with a CHECK so ATTACH can skip the validation scan\nCREATE TABLE events_2025_05 (LIKE events INCLUDING DEFAULTS);\nALTER TABLE events_2025_05 ADD CONSTRAINT may_chk\n  CHECK (created_at >= '2025-05-01' AND created_at < '2025-06-01');\nALTER TABLE events ATTACH PARTITION events_2025_05\n  FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');\n-- retention: January leaves in milliseconds\nALTER TABLE events DETACH PARTITION events_2025_01;\nDROP TABLE events_2025_01;\nSELECT tableoid::regclass AS partition, count(*) FROM events GROUP BY 1 ORDER BY 1;`, note: 'In production, use <code>DETACH PARTITION … CONCURRENTLY</code> (PG14+). It can’t run inside a transaction block, and this playground runs everything in one transaction.' },
      { label: 'Partitioned index', sql: `SELECT tablename, indexname FROM pg_indexes\nWHERE tablename LIKE 'events%' ORDER BY 1;`, note: 'One <code>CREATE INDEX</code> on the parent created a matching index on every partition. Future partitions get one too.' }
    ]
  },
  gotchas: [
    { trap: 'Queries without the partition key', why: 'Without a filter on the key, nothing can be pruned. The query reads every partition and every partition’s index. That means more planning time, more locks, and one index lookup per partition.', fix: 'Choose the key that most queries filter on, often time or tenant. If most lookups are by id, partitioning by time makes each lookup search every partition’s index.' },
    { trap: 'Unique constraints must include the key', code: `ALTER TABLE events ADD PRIMARY KEY (id);\n-- ERROR: unique constraint on partitioned table must include all partitioning columns`, why: 'Each partition enforces uniqueness only with its own index. Postgres has no global index spanning all partitions. So it can guarantee uniqueness only if equal keys always land in the same partition.', fix: 'Use <code>PRIMARY KEY (id, created_at)</code>. If <code>id</code> alone must be globally unique, rely on a sequence or a UUID (universally unique identifier) generator. Or keep a separate lookup table.' },
    { trap: 'Rows piling up in the default partition', why: 'If next month’s partition was never created, its rows go to the default. Creating that partition later fails with <code>updated partition constraint for default partition would be violated</code>. Attaching any partition also has to scan the default.', fix: '<ul><li>Create partitions ahead of time, with pg_partman or a scheduled job.</li><li>Alert when the default partition is non-empty.</li><li>Or have no default partition at all, so a missing partition fails loudly. Many teams do this.</li></ul>' },
    { trap: 'CREATE INDEX CONCURRENTLY on the parent', why: 'Postgres doesn’t support it on a partitioned table (still true in PG18). A plain CREATE INDEX on the parent blocks writes on all partitions until it finishes.', fix: '<ol><li>Create the parent index with <code>ON ONLY</code>. It starts invalid.</li><li>Build each partition’s index <code>CONCURRENTLY</code>.</li><li>Run <code>ALTER INDEX parent_idx ATTACH PARTITION child_idx</code> for each one.</li></ol>When all are attached, the parent index becomes valid.' },
    { trap: 'Thousands of partitions', why: 'The planner has to consider partitions, and Postgres locks every partition a query touches. Each backend has a few cheap “fast-path” lock slots (16 before PG18; PG18 sizes them from <code>max_locks_per_transaction</code>). Beyond those, locks go through the shared lock manager. Under high concurrency, that shows up as <code>LWLock: LockManager</code> waits (a lightweight internal lock).', fix: 'Keep partition counts in the hundreds, not tens of thousands. Make sure hot queries prune to a few partitions. Daily partitions for 10 years is usually a mistake. Monthly is often plenty.' },
    { trap: 'Expecting the parent to be analyzed', why: 'Autovacuum analyzes the partitions, but never the partitioned parent. So the planner’s row estimates for queries that span many partitions can be far off.', fix: 'Run <code>ANALYZE events</code> on the parent periodically. See <a href="statistics.html">Statistics</a>.' },
    { trap: 'DETACH CONCURRENTLY limits', why: 'It cannot run inside a transaction block. It is not allowed when the table has a default partition. If it is interrupted, the partition is left in a “detach pending” state.', fix: 'Run it from a migration step outside a transaction. If it was interrupted, complete it with <code>ALTER TABLE … DETACH PARTITION … FINALIZE</code>.' }
  ],
  scenarios: [
    { title: 'Nightly retention DELETE takes 9 hours and bloats the table',
      symptom: '<code>DELETE FROM audit_log WHERE created_at &lt; now() - interval \'90 days\'</code> runs for hours. Replicas lag. The table never shrinks.',
      diagnose: `SELECT n_dead_tup, last_autovacuum FROM pg_stat_user_tables WHERE relname = 'audit_log';\nSELECT pg_size_pretty(pg_total_relation_size('audit_log'));`,
      cause: 'Deleting 300 M rows writes a write-ahead log (WAL) record for every row. It leaves dead rows that vacuum must clean. Replicas must replay all of it. The space is reused, but not returned to the operating system.',
      fix: 'Convert to monthly range partitions. Retention becomes a catalog-only operation: detach and drop the oldest partition.',
      fixCode: `ALTER TABLE audit_log DETACH PARTITION audit_log_2025_01 CONCURRENTLY;\nDROP TABLE audit_log_2025_01;   -- instant, no dead tuples, almost no WAL` },
    { title: 'Inserts fail on the 1st of the month at 00:00',
      symptom: 'At midnight on the 1st, every insert fails with <code>no partition of relation "events" found for row</code>.',
      diagnose: `SELECT c.relname, pg_get_expr(c.relpartbound, c.oid)\nFROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid\nWHERE i.inhparent = 'events'::regclass ORDER BY 1 DESC LIMIT 3;`,
      cause: 'The cron job that creates next month’s partition had been failing silently for weeks. There was no default partition to catch the rows.',
      fix: 'Create partitions several periods ahead (pg_partman <code>premake</code>). Monitor how many future partitions exist.',
      fixCode: `-- alert if fewer than 2 future partitions exist\nSELECT count(*) FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid\nWHERE i.inhparent = 'events'::regclass\n  AND c.relname > 'events_' || to_char(now(), 'YYYY_MM');` },
    { title: 'Latency doubles after moving to daily partitions',
      symptom: 'The team switched from monthly to daily partitions, 2,000 of them. Under load, the 99th-percentile (p99) latency of simple lookups doubled.',
      diagnose: `SELECT wait_event_type, wait_event, count(*) FROM pg_stat_activity\nWHERE state = 'active' GROUP BY 1, 2 ORDER BY 3 DESC;\n-- LWLock | LockManager | 140`,
      cause: 'The lookup query filtered by <code>user_id</code>, not by date. So it could not prune, and it had to lock all 2,000 partitions and their indexes. That is far more locks than the fast-path slots hold. So the backends queued on the shared lock manager.',
      fix: '<ul><li>Go back to fewer partitions.</li><li>Add the date to hot queries, or partition by a key the hot path uses.</li><li>Watch planning time in EXPLAIN too.</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many partitions does the plan scan?', code: `EXPLAIN (COSTS OFF)\nSELECT count(*) FROM events\nWHERE created_at >= '2025-03-05' AND created_at < '2025-03-06';`, options: ['1', '2', '4', '5 (all)'], answer: 0, explain: 'The range fits entirely in March, so plan-time pruning leaves only <b>events_2025_03</b>.' },
    { kind: 'predict', q: 'And with <code>date_trunc</code> around the key?', code: `EXPLAIN (COSTS OFF)\nSELECT count(*) FROM events\nWHERE date_trunc('month', created_at) = '2025-03-01';`, options: ['1', '2', '4', '5 (all)'], answer: 3, explain: 'Pruning works on the bare key column. With a function around it, Postgres cannot tell which partitions to skip. So it scans <b>all 5</b>.' },
    { kind: 'bug', q: 'What happens?', code: `ALTER TABLE events ADD PRIMARY KEY (id);`, options: ['A global primary key is created', 'A primary key is created on each partition only', 'ERROR: unique constraint must include all partitioning columns', 'It succeeds, but only for future partitions'], answer: 2, explain: 'Postgres has no global indexes. So it can enforce uniqueness across partitions only if the key includes <code>created_at</code>. Use <code>PRIMARY KEY (id, created_at)</code>.' },
    { kind: 'bug', q: 'A row for July landed in the default partition. Now you create July’s partition. What happens?', code: `INSERT INTO events (tenant_id, created_at, kind) VALUES (1, '2025-07-04', 'click');\nCREATE TABLE events_2025_07 PARTITION OF events\n  FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');`, options: ['The row moves to events_2025_07 automatically', 'The partition is created; the row stays in the default', 'ERROR: updated partition constraint for default partition would be violated', 'The row is deleted'], answer: 2, explain: 'Once July has its own partition, the default may no longer hold July rows. Postgres checks this and refuses. Fix: move the rows out of the default first. In one transaction: detach the default, create July, re-insert the rows, re-attach the default.' },
    { kind: 'predict', q: 'In the run-time pruning example, how many partitions show “never executed”?', code: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)\nSELECT count(*) FROM events\nWHERE created_at >= (SELECT timestamptz '2025-04-10');`, options: ['0', '1', '3', '4'], answer: 2, explain: 'The value is only known at run time. Then the executor skips January, February and March: <b>3</b> “never executed”. It scans April, and also the default partition, which could hold any later date.' },
    { kind: 'concept', q: 'Why is <code>DROP TABLE</code> of a partition better than <code>DELETE</code> for retention?', options: ['DROP keeps the data in a backup', 'DROP removes the files at once: no per-row WAL, no dead tuples, no vacuum', 'DELETE cannot use indexes on partitioned tables', 'DROP is the only way to free disk space with partitions'], answer: 1, explain: 'DELETE touches every row. That means a WAL record per row, dead tuples, vacuum work and replica lag. Dropping a partition removes its files in one catalog operation.' }
  ],
  interview: [
    { q: 'When would you partition a table, and when not?', a: '<p><b>Yes</b>:</p><ul><li>very large tables where most queries filter on a natural key (time, tenant);</li><li>retention by dropping old data;</li><li>keeping hot indexes small;</li><li>spreading maintenance, since vacuum runs on each partition separately.</li></ul><p><b>No</b>: “the table is big” alone. If queries don’t filter on the key, partitioning adds planning and locking overhead. You also lose unique constraints that span the whole table.</p>', lvl: 'core' },
    { q: 'Range vs list vs hash: give an example of each.', a: '<ul><li><b>Range</b>: <code>created_at</code> by month. Supports retention and time-window queries.</li><li><b>List</b>: <code>region IN (\'EU\')</code>, or one partition per large tenant.</li><li><b>Hash</b>: <code>user_id</code> MODULUS 16, to spread write load and keep each partition’s vacuum small. No retention benefit, and it prunes only on equality.</li></ul>', lvl: 'core' },
    { q: 'Explain plan-time vs execution-time partition pruning.', a: '<p>Plan-time pruning uses constants in the WHERE clause. Pruned partitions don’t appear in the plan. Execution-time pruning (PG11+) handles values known only later:</p><ul><li>parameters of a generic (reusable) plan: pruned when the executor starts, shown as <code>Subplans Removed: N</code>;</li><li>subquery results or nested-loop parameters: shown as <code>(never executed)</code>.</li></ul>', fu: 'Why does this matter for JDBC? (Prepared statements may switch to a generic plan. Run-time pruning keeps them efficient.)', lvl: 'deep' },
    { q: 'Why must a unique constraint include the partition key?', a: '<p>Postgres has no global indexes. Each partition’s unique index sees only its own rows. Including the key guarantees that two equal values always land in the same partition. There, the local index can catch the duplicate.</p>', lvl: 'core' },
    { q: 'How do you add an index to a huge partitioned table without blocking writes?', a: '<ol><li><code>CREATE INDEX idx ON ONLY parent (…)</code>: creates an invalid, empty parent index.</li><li>For each partition: <code>CREATE INDEX CONCURRENTLY … ON partition (…)</code>.</li><li><code>ALTER INDEX idx ATTACH PARTITION partition_idx</code> for each.</li></ol><p>Once every partition is attached, the parent index becomes valid automatically.</p>', lvl: 'deep' },
    { q: 'What does ATTACH PARTITION lock and scan?', a: '<p>Since PG12, it takes <code>SHARE UPDATE EXCLUSIVE</code> on the parent. So queries and writes (INSERT, UPDATE, DELETE) on other partitions continue. It locks the new table with ACCESS EXCLUSIVE. It scans the table to validate the bounds, unless an existing <code>CHECK</code> constraint already proves them. If there is a default partition, Postgres scans it too, to make sure it holds no rows for the new range.</p>', lvl: 'deep' },
    { q: 'What happens when an UPDATE changes the partition key?', a: '<p>Since PG11, Postgres moves the row: it deletes it from the old partition and inserts it into the new one. A concurrent update of the same row then fails with serialization_failure (40001), because the row moved to another partition. Avoid updating the key. Treat it as immutable.</p>', lvl: 'deep' },
    { q: 'What is partition-wise join or aggregate?', a: '<p>Suppose two tables are partitioned identically and joined on the key. Then Postgres can join each matching pair of partitions separately. The setting is <code>enable_partitionwise_join</code>. It is off by default because it raises planning cost. Partition-wise aggregation works the same way for a GROUP BY that includes the key (<code>enable_partitionwise_aggregate</code>, also off by default).</p>', lvl: 'deep' },
    { q: 'How do you migrate an existing large table to partitioning?', a: '<p>A common path:</p><ol><li>Create the partitioned table.</li><li>Attach the old table as one big “legacy” partition. First add a matching CHECK constraint with NOT VALID, then VALIDATE it, so ATTACH can skip its scan.</li><li>Route new data to new partitions.</li><li>Move or age out the legacy data over time.</li></ol><p>Alternatively, use logical replication into a new partitioned table, then cut over.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'JPA entity on a partitioned table: composite key', lang: 'java', code: `@Entity @Table(name = "events") @IdClass(EventId.class)
public class Event {
  @Id @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "events_seq")
  @SequenceGenerator(name = "events_seq", sequenceName = "events_id_seq", allocationSize = 50)
  private Long id;
  @Id private OffsetDateTime createdAt;   // part of the PK because it is the partition key
  private int tenantId;
  private String kind;
}
public record EventId(Long id, OffsetDateTime createdAt) implements Serializable {}

// Always include the key so the query prunes:
@Query("select e from Event e where e.tenantId = :t and e.createdAt >= :from and e.createdAt < :to")
List<Event> window(int t, OffsetDateTime from, OffsetDateTime to);`, note: '<code>findById(id)</code> alone cannot prune, so it searches every partition’s index. Design repositories around the partition key.' },
    { title: 'Scheduled partition maintenance (Spring @Scheduled)', lang: 'java', code: `@Scheduled(cron = "0 15 3 * * *")       // daily; idempotent
public void maintainPartitions() {
  YearMonth next = YearMonth.now(ZoneOffset.UTC).plusMonths(2);
  String name = "events_" + next.format(DateTimeFormatter.ofPattern("yyyy_MM"));
  jdbc.execute("CREATE TABLE IF NOT EXISTS " + name + " PARTITION OF events FOR VALUES FROM ('"
      + next.atDay(1) + "') TO ('" + next.plusMonths(1).atDay(1) + "')");
  // retention: detach + drop partitions older than 13 months (DETACH … CONCURRENTLY outside a tx)
}`, note: 'Or use pg_partman with pg_cron. Either way, alert when fewer than N future partitions exist.' }
  ]
});
