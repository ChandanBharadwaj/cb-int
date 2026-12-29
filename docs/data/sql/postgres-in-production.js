IA.register({
  track: 'sql',
  slug: 'postgres-in-production',
  title: 'Postgres in production',
  tagline: 'What changes when real traffic arrives. Migrations must not hold locks for long. Connection pools should be <b>smaller</b> than you think. Replicas lag behind. A short list of system views tells you what is slow.',
  tldr: {
    problem: 'Most Postgres outages are self-inflicted:<ul><li>a migration locks a hot table;</li><li>connection pools open 2,000 connections;</li><li>the app reads stale data from a lagging replica;</li><li>one query pattern uses all the CPU.</li></ul>',
    model: 'Every schema change must work with <b>both</b> the old and new app version running. You add the new shape, move to it, then remove the old (expand → migrate → contract). Strong locks may last only milliseconds, enforced with <code>lock_timeout</code>. Each connection is a server process, so keep a few busy ones. Measure with <code>pg_stat_statements</code> before tuning anything.',
    hook: '“The migration passed in staging.” But staging had no long-running queries and no 400M-row table.',
    facts: [
      { v: 'PG11+', l: '<code>ADD COLUMN … DEFAULT</code> with a constant only changes the catalog: no table rewrite' },
      { v: 'cores × 2', l: 'roughly how many <i>active</i> connections a database server can use well. HikariCP’s default pool is 10' },
      { v: 'NOT VALID', l: 'add a foreign key (FK) or CHECK instantly, then <code>VALIDATE</code> it under a lock that doesn’t block writes' }
    ]
  },
  intro: {
    what: 'Running Postgres for a live app means four jobs. You change the schema <b>while the app keeps running</b>. You share a limited number of database connections between many app servers. You may read from copies of the database (replicas). And you find which queries cost the most. This page covers habits that keep them from causing outages.',
    analogy: { icon: '🛠️', title: 'Renovating a shop that never closes', text: 'You can’t close the shop to move a wall. So you build the new wall first and move the shelves over a few at a time. You remove the old wall only when nobody uses it any more. And you never block the entrance for more than a moment.' },
    steps: [
      { t: 'Migrations run against live traffic', d: 'Tools like Flyway or Liquibase apply SQL files on deploy. Some statements lock the whole table while they run.' },
      { t: 'Keep locks short', d: 'Set a lock timeout, so a stuck migration gives up instead of freezing the app. Use the CONCURRENTLY or NOT VALID variants, which avoid long blocking locks.', code: "SET lock_timeout = '3s';\nALTER TABLE orders ADD COLUMN note text;\n-- in its own migration, without lock_timeout:\nCREATE INDEX CONCURRENTLY orders_created_idx ON orders (created_at);" },
      { t: 'Use a connection pool', d: 'Opening a Postgres connection starts a new server process (slow). Apps keep a small pool of open connections and reuse them (HikariCP in Spring Boot).' },
      { t: 'Measure, then fix', d: 'The <code>pg_stat_statements</code> extension records the total time spent per query shape. Sort by it to find what to optimize first.', code: 'SELECT query, calls, total_exec_time\nFROM pg_stat_statements\nORDER BY total_exec_time DESC LIMIT 10;' }
    ],
    terms: [
      ['migration', 'A versioned script that changes the schema (V42__add_column.sql).'],
      ['rolling deploy', 'Replacing app servers one by one, so old and new versions run at the same time.'],
      ['connection pool', 'A set of open DB connections an app reuses (HikariCP).'],
      ['replica', 'A read-only copy of the database. The primary streams its change log, the write-ahead log (WAL), to keep it up to date.'],
      ['replication lag', 'How far behind the primary a replica is.'],
      ['major upgrade', 'Moving to a new major version, often with pg_upgrade. PG18’s pg_upgrade keeps planner statistics, so queries plan well right away instead of after a full ANALYZE.'],
      ['OAuth login (PG18+)', 'Postgres 18 can authenticate clients with OAuth 2.0 bearer tokens (method <code>oauth</code> in pg_hba.conf). A validator module checks the tokens.']
    ]
  },
  visual: {
    title: 'Zero-downtime migrations during a rolling deploy',
    caption: 'Pick a change and an approach. A pod turns red when the schema and its app version disagree, or when a lock blocks its queries. Watch the error counter.'
  },
  extras: [
    { id: 'postgres-in-production-pool', title: 'Connection math: pods × pool size', label: 'Pooling', caption: 'Autoscaling multiplies connections. See what fits, and what PgBouncer’s transaction mode breaks.' },
    { id: 'postgres-in-production-replica', title: 'Replica lag and read-your-writes', label: 'Replicas', caption: 'A user writes, then reads from a replica that is 300 ms behind. Compare three routing strategies.' }
  ],
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int, total numeric, note text);
INSERT INTO customers SELECT g, 'c' || g FROM generate_series(1, 100) g;
INSERT INTO orders SELECT g, 1 + g % 100, g % 500, NULL FROM generate_series(1, 20000) g;`,
    presets: [
      { label: 'ADD COLUMN: rewrite or not?', sql: `SELECT 'before' AS step, pg_relation_filenode('orders') AS filenode;\nALTER TABLE orders ADD COLUMN region text NOT NULL DEFAULT 'eu';      -- constant: metadata only\nSELECT 'const default' AS step, pg_relation_filenode('orders');\nALTER TABLE orders ADD COLUMN token uuid NOT NULL DEFAULT gen_random_uuid();  -- volatile: rewrite\nSELECT 'volatile default' AS step, pg_relation_filenode('orders');`, note: 'A new filenode (the table’s data file) means Postgres rewrote the whole table under ACCESS EXCLUSIVE, the strongest lock. Since PG11, a constant default is stored once in <code>pg_attribute.attmissingval</code>.' },
      { label: 'NOT VALID → VALIDATE', sql: `ALTER TABLE orders ADD CONSTRAINT orders_customer_fk\n  FOREIGN KEY (customer_id) REFERENCES customers(id) NOT VALID;\nALTER TABLE orders ADD CONSTRAINT orders_total_nonneg CHECK (total >= 0) NOT VALID;\nSELECT conname, convalidated FROM pg_constraint\nWHERE conrelid = 'orders'::regclass AND contype IN ('f','c');\nALTER TABLE orders VALIDATE CONSTRAINT orders_customer_fk;\nALTER TABLE orders VALIDATE CONSTRAINT orders_total_nonneg;\nSELECT conname, convalidated FROM pg_constraint\nWHERE conrelid = 'orders'::regclass AND contype IN ('f','c');`, note: 'Step 1 is instant, and Postgres enforces it for new rows. Step 2 scans the table, but its SHARE UPDATE EXCLUSIVE lock lets writes continue. In production, run each step in its own transaction.' },
      { label: 'SET NOT NULL without a long lock', sql: `UPDATE orders SET note = '' WHERE note IS NULL;   -- backfill (batch it in prod)\nALTER TABLE orders ADD CONSTRAINT orders_note_nn CHECK (note IS NOT NULL) NOT VALID;\nALTER TABLE orders VALIDATE CONSTRAINT orders_note_nn;\nALTER TABLE orders ALTER COLUMN note SET NOT NULL;  -- PG12+: uses the valid CHECK, no scan\nALTER TABLE orders DROP CONSTRAINT orders_note_nn;\nSELECT attname, attnotnull FROM pg_attribute WHERE attrelid = 'orders'::regclass AND attname = 'note';`, note: 'SET NOT NULL normally scans the whole table under ACCESS EXCLUSIVE. With a validated CHECK, it can skip the scan.' },
      { label: 'Type change = rewrite', sql: `SELECT pg_relation_filenode('orders') AS before;\nALTER TABLE orders ALTER COLUMN id TYPE bigint;\nSELECT pg_relation_filenode('orders') AS after;`, note: 'int → bigint rewrites the table and its indexes under ACCESS EXCLUSIVE. On a big table, use expand/contract: add a new bigint column, write both columns, backfill in batches, then swap. Some changes are free, e.g. varchar(50) → varchar(100) or → text.' },
      { label: 'Batched backfill', sql: `-- one batch; the app or a script loops until 0 rows\nWITH batch AS (\n  SELECT id FROM orders\n  WHERE note IS NULL\n  ORDER BY id LIMIT 5000\n)\nUPDATE orders o SET note = 'migrated'\nFROM batch WHERE o.id = batch.id;\nSELECT count(*) FILTER (WHERE note IS NULL) AS remaining FROM orders;`, note: 'Each batch is a short transaction. Row locks are held briefly, autovacuum keeps up, and replicas don’t fall behind. Sleep between batches if replication lag grows.' },
      { label: 'Timeouts, scoped', sql: `BEGIN;\nSET LOCAL lock_timeout = '3s';\nSET LOCAL statement_timeout = '5min';\nSELECT name, setting FROM pg_settings WHERE name IN ('lock_timeout','statement_timeout');\nCOMMIT;\nSELECT name, setting FROM pg_settings WHERE name IN ('lock_timeout','statement_timeout');`, note: '<code>SET LOCAL</code> ends with the transaction, so it is safe with poolers. Set defaults per role with <code>ALTER ROLE app SET statement_timeout = \'30s\'</code>.' }
    ]
  },
  gotchas: [
    { trap: 'DDL without lock_timeout', why: 'Even a 1 ms ALTER must wait for ACCESS EXCLUSIVE until every running query on the table finishes. Meanwhile, every new query queues behind the ALTER. See <a href="locking.html">Locking</a>.', fix: 'Put <code>SET lock_timeout = \'3s\'</code> at the top of every migration that takes a strong lock. Leave it off for <code>CREATE INDEX CONCURRENTLY</code>: that waits for old transactions without blocking anyone, and a timeout would leave an INVALID index behind. Add automatic retries in the deploy pipeline.' },
    { trap: 'CREATE INDEX CONCURRENTLY inside a transaction', code: `-- Flyway wraps each migration in a transaction by default\nCREATE INDEX CONCURRENTLY ...;\n-- ERROR: CREATE INDEX CONCURRENTLY cannot run inside a transaction block`, why: 'CONCURRENTLY commits internally between its phases, so it can’t run inside your transaction.', fix: '<ul><li>Flyway: put it in its own migration with <code>executeInTransaction=false</code> (script config).</li><li>Liquibase: set <code>runInTransaction="false"</code>.</li><li>Afterwards, check that <code>indisvalid</code> is true.</li></ul>' },
    { trap: 'Huge pools “for safety”', why: 'When autoscaling adds pods, pods × pool size can exceed max_connections. Many active backends (server processes) on few cores also lower throughput. Each backend uses memory too, up to work_mem per sort or hash step.', fix: '<ul><li>Start with a small Hikari pool (10).</li><li>Measure <code>hikaricp_connections_pending</code>.</li><li>Put PgBouncer in front if pods × pool gets large.</li></ul>' },
    { trap: 'PgBouncer transaction mode + session features', why: 'Each transaction may run on a different server connection. Session state (SET, prepared statements, advisory locks, LISTEN, temp tables) leaks to other clients or vanishes.', fix: '<ul><li>Use <code>SET LOCAL</code> or <code>set_config(…, true)</code>.</li><li>Use transaction-level advisory locks (<code>pg_advisory_xact_lock</code>).</li><li>Use PgBouncer 1.21+ with <code>max_prepared_statements</code>, or pgJDBC <code>prepareThreshold=0</code>.</li></ul>' },
    { trap: 'Read-after-write on a replica', why: 'Asynchronous replicas lag behind the primary. A user who saved a moment ago can read the old value.', fix: 'Route a user’s reads to the primary for a short window after a write. Or wait until the replica has replayed the write’s log sequence number (LSN). In Spring, <code>@Transactional(readOnly = true)</code> plus a routing DataSource is a common way to send reads to replicas.' },
    { trap: 'Replica queries cancelled “due to conflict with recovery”', why: 'VACUUM on the primary removes old row versions that a long replica query still needs. The replica pauses replay, then cancels the query after <code>max_standby_streaming_delay</code> (default 30 s).', fix: 'Raise the delay on a reporting replica. Or enable <code>hot_standby_feedback</code>, which costs dead-row bloat on the primary. See <a href="mvcc-vacuum.html">MVCC & VACUUM</a>.' },
    { trap: 'No statement_timeout for the app role', why: 'One runaway query, such as a missing WHERE in an admin tool, can run for hours. It holds a connection and an old snapshot (which blocks VACUUM cleanup).', fix: 'Run <code>ALTER ROLE app SET statement_timeout = \'30s\'</code>. Batch jobs use their own role with a larger value.' }
  ],
  scenarios: [
    { title: 'Black Friday: “FATAL: sorry, too many clients already”',
      symptom: 'The Kubernetes Horizontal Pod Autoscaler (HPA) scaled the checkout service from 10 to 45 pods. New pods crashed and restarted in a loop. Existing pods slowed down.',
      diagnose: `SELECT count(*), state FROM pg_stat_activity GROUP BY state;\nSHOW max_connections;\nSELECT usename, application_name, count(*) FROM pg_stat_activity GROUP BY 1, 2 ORDER BY 3 DESC;`,
      cause: '45 pods × <code>maximumPoolSize = 20</code> = 900 connections, against <code>max_connections = 500</code>. Most were idle, but each one held a backend process.',
      fix: '<ul><li>Smaller pools: 8 per pod.</li><li>PgBouncer in transaction mode in front of Postgres.</li><li>A max-replicas limit on the HPA, derived from the connection budget.</li></ul>',
      fixCode: `spring.datasource.hikari.maximum-pool-size=8\nspring.datasource.hikari.connection-timeout=2000\n# pgbouncer.ini\npool_mode = transaction\ndefault_pool_size = 40\nmax_prepared_statements = 200` },
    { title: 'CPU at 95% with no slow query in the logs',
      symptom: '<code>log_min_duration_statement = 1s</code> logged nothing. Yet the database CPU sat at 95%, and 99th-percentile (p99) latency doubled.',
      diagnose: `SELECT queryid, calls, round(total_exec_time) AS total_ms,\n       round(mean_exec_time::numeric, 2) AS mean_ms, rows,\n       round(100 * total_exec_time / sum(total_exec_time) OVER (), 1) AS pct,\n       left(query, 80)\nFROM pg_stat_statements\nORDER BY total_exec_time DESC LIMIT 10;`,
      cause: 'A new feature loaded order lines one by one: one query for the order, then one per line (the N+1 pattern). That 4 ms query ran 9 million times an hour and took 61% of total database time. No single execution was slow.',
      fix: '<ul><li>Sort by <b>total</b> time, not mean.</li><li>Fix the N+1 with a join fetch or batch fetching.</li><li>Reset stats after deploys (<code>pg_stat_statements_reset()</code>) to compare before and after.</li></ul>',
      fixCode: `spring.jpa.properties.hibernate.default_batch_fetch_size=100` },
    { title: 'Duplicate payments after moving reads to a replica',
      symptom: 'Tickets say: “I paid, but the order said unpaid, so I paid again.” They started the week reads moved to a replica.',
      diagnose: `-- on the primary\nSELECT application_name, replay_lag FROM pg_stat_replication;\n-- on the replica\nSELECT now() - pg_last_xact_replay_timestamp() AS lag;`,
      cause: 'The order page read from the replica right after the payment write. Lag was normally 20 ms, but during nightly batch jobs it spiked to 8 s.',
      fix: 'Guarantee read-your-writes: after a write, route that user’s reads to the primary for 10 s. Also make the payment endpoint safe to repeat (idempotent) with an idempotency key and a unique constraint. Then a double click can’t charge twice.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Does adding a NOT NULL column with a constant default rewrite the table?', code: `CREATE TEMP TABLE f AS SELECT pg_relation_filenode('orders') AS before;\nALTER TABLE orders ADD COLUMN region text NOT NULL DEFAULT 'eu';\nSELECT before = pg_relation_filenode('orders') AS same_file FROM f;`, options: ['true: metadata-only, no rewrite', 'false: the table was rewritten', 'Error: a NOT NULL column needs a backfill first', 'NULL'], answer: 0, explain: 'Since PG11, Postgres stores a constant default once in the catalog and returns it for old rows. Result: <b>same file, no rewrite</b>. A volatile default (one that changes per call), such as <code>gen_random_uuid()</code>, still rewrites the table.' },
    { kind: 'predict', q: 'How many constraints are still unvalidated at the end?', code: `ALTER TABLE orders ADD CONSTRAINT fk_c FOREIGN KEY (customer_id) REFERENCES customers(id) NOT VALID;\nALTER TABLE orders ADD CONSTRAINT ck_t CHECK (total >= 0) NOT VALID;\nALTER TABLE orders VALIDATE CONSTRAINT ck_t;\nSELECT conname FROM pg_constraint\nWHERE conrelid = 'orders'::regclass AND NOT convalidated;`, options: ['0', '1 (fk_c)', '1 (ck_t)', '2'], answer: 1, explain: 'Only ck_t was validated. <b>fk_c</b> is enforced for new rows, but stays marked NOT VALID until you validate it.' },
    { kind: 'predict', q: 'After the transaction, what is lock_timeout?', code: `BEGIN;\nSET LOCAL lock_timeout = '3s';\nCOMMIT;\nSELECT current_setting('lock_timeout') AS lt;`, options: ['3s', '0', '3000', 'Error: SET LOCAL outside a function'], answer: 1, explain: '<code>SET LOCAL</code> lasts only until the end of the transaction. The setting is back to the default <b>0</b> (no timeout). That is why it is safe with connection pools.' },
    { kind: 'concept', q: '30 pods, Hikari maximumPoolSize 20, Postgres max_connections 300. What happens when all pods are busy?', options: ['Hikari queues requests; all fine', '600 connections are attempted; about half the pods fail to connect', 'Postgres queues extra connections', 'PgBouncer is started automatically'], answer: 1, explain: '30 × 20 = 600, which is more than 300. Postgres refuses connections beyond max_connections with <code>too many clients already</code>. It does not queue them.' },
    { kind: 'concept', q: 'You must rename a column that a service with rolling deploys uses. What is the safest plan?', options: ['RENAME COLUMN in the same deploy', 'Add new column → dual-write → backfill → read new → drop old', 'Create a view with the old name and drop the column', 'Use a SERIALIZABLE transaction'], answer: 1, explain: '<b>Expand/contract</b>: every intermediate schema works with both the old and the new app version. So mixed versions during a rollout, and rollbacks, are safe.' },
    { kind: 'concept', q: 'pg_stat_statements: which column finds the query that costs the most overall?', options: ['mean_exec_time', 'max_exec_time', 'total_exec_time', 'rows'], answer: 2, explain: '<b>total_exec_time</b> = calls × mean time. A 2 ms query called 10M times costs far more than a 10 s report that runs once a day.' }
  ],
  interview: [
    { q: 'Walk through a zero-downtime column rename.', a: '<ol><li>Expand: add the new column (a catalog-only change).</li><li>Deploy code that writes both columns and reads the old one.</li><li>Backfill old rows in batches.</li><li>Deploy code that reads the new column and still writes both.</li><li>Deploy code that stops writing the old column.</li><li>Contract: drop the old column.</li></ol><p>Each schema state works with the app versions on either side of it, so rolling deploys and rollbacks work. Every schema change (DDL) runs with lock_timeout.</p>', lvl: 'core' },
    { q: 'Which ALTER TABLE operations rewrite the table?', a: '<ul><li><b>Rewrites:</b> changing a column to a type with a different on-disk format (int → bigint, text → int), adding a column with a <i>volatile</i> default, <code>SET … TABLESPACE</code>, VACUUM FULL and CLUSTER.</li><li><b>Catalog-only:</b> ADD COLUMN (nullable, or with a constant default on PG11+), DROP COLUMN, widening varchar or varchar → text, RENAME.</li><li><b>Long scan, no rewrite:</b> ADD CONSTRAINT without NOT VALID, and SET NOT NULL without a valid CHECK.</li></ul>', lvl: 'deep' },
    { q: 'How do you size a HikariCP pool?', a: '<p>Start small. HikariCP’s guidance is <code>connections ≈ (core_count × 2) + effective_spindle_count</code>. That number is for the whole <b>database</b>, shared by all app instances, so divide it by the number of pods. Watch pending threads and connection acquire time. Set <code>connectionTimeout</code> low (2–5 s) so overload fails fast. Set <code>maxLifetime</code> a bit below any network or database idle cutoff.</p>', fu: 'Why can a bigger pool make things slower? (More processes fight for CPU, locks and cache on the database server.)', lvl: 'core' },
    { q: 'What breaks under PgBouncer transaction pooling?', a: '<p>Anything tied to a session breaks:</p><ul><li>SET without LOCAL;</li><li>session advisory locks;</li><li>LISTEN (NOTIFY works);</li><li>temp tables across transactions;</li><li>WITH HOLD cursors;</li><li>server-side prepared statements, unless you use PgBouncer 1.21+ with <code>max_prepared_statements</code> or JDBC <code>prepareThreshold=0</code>.</li></ul><p>Long transactions still pin a server connection.</p>', lvl: 'deep' },
    { q: 'How do you safely add a foreign key to a 1 TB table?', a: '<ol><li>Index the referencing column first, with CONCURRENTLY. Without it, every delete on the parent scans the child table.</li><li>Run <code>ADD CONSTRAINT … NOT VALID</code>. It takes a brief SHARE ROW EXCLUSIVE lock on both tables and doesn’t scan.</li><li>Run <code>VALIDATE CONSTRAINT</code> in a separate transaction. It takes SHARE UPDATE EXCLUSIVE on the referencing table, so writes continue.</li></ol>', lvl: 'core' },
    { q: 'How do you handle read-your-writes with read replicas?', a: '<ul><li><b>Sticky primary:</b> after a write, send that user’s reads to the primary for a short window.</li><li><b>LSN tracking:</b> store <code>pg_current_wal_lsn()</code> after the write. Read from a replica only once its <code>pg_last_wal_replay_lsn()</code> has passed that log position.</li><li><b>Synchronous replication</b> with <code>synchronous_commit = remote_apply</code>. Every write then waits for the replica, which adds latency.</li><li>Read critical flows from the primary.</li></ul>', lvl: 'deep' },
    { q: 'How do you triage “the database is slow”?', a: '<ol><li><code>pg_stat_activity</code>: what runs now, and what waits (wait_event)? Is anything blocked (<code>pg_blocking_pids</code>)?</li><li><code>pg_stat_statements</code>, sorted by total_exec_time and by calls.</li><li>EXPLAIN (ANALYZE, BUFFERS) on the top offenders.</li><li>System: CPU, disk I/O, connections, replication lag, autovacuum activity, checkpoints. On PG18, <code>io_method</code> sets how Postgres does asynchronous I/O (default <code>worker</code>; <code>io_uring</code> on Linux). It speeds up sequential scans, bitmap heap scans and VACUUM.</li></ol><p>Fix the biggest total first.</p>', lvl: 'core' },
    { q: 'statement_timeout vs lock_timeout vs idle_in_transaction_session_timeout?', a: '<ul><li><b>statement_timeout</b> cancels any statement that runs too long, waiting included.</li><li><b>lock_timeout</b> cancels a statement that waits too long for a lock. Use it for DDL.</li><li><b>idle_in_transaction_session_timeout</b> ends sessions that sit idle inside an open transaction.</li><li><b>transaction_timeout</b> (PG17+) limits whole transactions.</li></ul><p>Set them per role or database, and override with SET LOCAL.</p>', lvl: 'core' },
    { q: 'How do Flyway or Liquibase fit into zero-downtime deploys?', a: '<p>They apply versioned migrations at startup or in a pipeline step. For zero downtime:</p><ul><li>Run migrations <i>before</i> the new app version starts.</li><li>Keep them backward compatible (expand only), and contract in a later release.</li><li>Mark CONCURRENTLY migrations non-transactional.</li><li>Use one migration per risky statement, so a retry repeats only that statement.</li><li>Run migrations as a separate job. Otherwise 40 pods race to migrate on startup.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Hikari settings that matter', lang: 'properties', code: `spring.datasource.hikari.maximum-pool-size=10
spring.datasource.hikari.minimum-idle=10              # fixed-size pool
spring.datasource.hikari.connection-timeout=3000      # fail fast under overload
spring.datasource.hikari.max-lifetime=1740000         # < any idle cutoff in between
spring.datasource.hikari.leak-detection-threshold=20000
spring.datasource.hikari.data-source-properties.ApplicationName=checkout
# only without PgBouncer transaction mode; behind it, use ALTER ROLE app SET statement_timeout
spring.datasource.hikari.connection-init-sql=SET statement_timeout = '30s'` },
    { title: 'Flyway: a non-transactional CONCURRENTLY migration', lang: 'sql', code: `-- V57__orders_created_idx.sql
-- V57__orders_created_idx.sql.conf contains:  executeInTransaction=false
SET lock_timeout = 0;   -- a timeout while it waits for old transactions would leave an INVALID index
CREATE INDEX CONCURRENTLY IF NOT EXISTS orders_created_idx ON orders (created_at);`, note: 'If the build fails, an INVALID index may remain. On a re-run, <code>IF NOT EXISTS</code> would then skip it silently. Check <code>pg_index.indisvalid</code> in a follow-up step.' },
    { title: 'Routing reads to a replica in Spring', lang: 'java', code: `class RoutingDataSource extends AbstractRoutingDataSource {
    @Override protected Object determineCurrentLookupKey() {
        return TransactionSynchronizationManager.isCurrentTransactionReadOnly()
            && !RecentWriteTracker.wroteRecently()          // read-your-writes window
            ? "replica" : "primary";
    }
}
// wrap it in LazyConnectionDataSourceProxy so the read-only flag is known
// before the connection is fetched` }
  ]
});
