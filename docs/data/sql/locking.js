IA.register({
  track: 'sql',
  slug: 'locking',
  title: 'Locks, SKIP LOCKED & lock queues',
  tagline: 'In Postgres, readers and writers don’t block each other, thanks to Multi-Version Concurrency Control (MVCC). Locks handle the rest: <b>8 table lock modes</b> and <b>4 row lock modes</b>. Waiters line up first-in, first-out (FIFO). That queue can turn a 1 ms migration into a 10-minute outage.',
  tldr: {
    problem: 'A harmless-looking <code>ALTER TABLE</code> freezes the whole app. A job queue with 20 workers processes one job at a time. Nobody can say which session blocks which.',
    model: 'Every statement takes a table lock. SELECT takes the weakest mode (ACCESS SHARE); most ALTER TABLE forms take the strongest (ACCESS EXCLUSIVE). Writes also take <b>row locks</b>, stored in the row’s header on disk. A request waits in the queue if it conflicts with a held lock <i>or with an earlier waiter</i>.',
    hook: '“ADD COLUMN with a constant default is instant since PG11, so why did prod hang?” It is instant only <b>once it has the lock</b>. Waiting for the lock is the outage. A volatile default such as <code>random()</code> or <code>clock_timestamp()</code> still rewrites the whole table.',
    facts: [
      { v: '8 + 4', l: 'table lock modes + row lock modes. Know by heart how ACCESS SHARE, ROW EXCLUSIVE and ACCESS EXCLUSIVE conflict.' },
      { v: '0 = ∞', l: 'default <code>lock_timeout</code>. A schema change (DDL) waits forever, and every later query queues behind it.' },
      { v: 'KEY SHARE', l: 'the row lock a foreign key (FK) check takes on the parent row. Normal UPDATEs of the parent don’t conflict with it.' }
    ]
  },
  intro: {
    what: 'When two sessions want to change the same thing at once, one has to wait. A <b>lock</b> is a “reserved” sign. A session takes it, does its work, and releases it at <b>COMMIT or ROLLBACK</b>. Postgres takes most locks automatically. You rarely write <code>LOCK</code> yourself. You do need to know which statements take which locks.',
    analogy: { icon: '🚻', title: 'One key for the washroom', text: 'Many people can look at the washroom door at once (reads). Only one can hold the key (a write). Suppose someone is already waiting for the key. Everyone who arrives later lines up behind them, even people who only wanted to glance in. That line is the lock queue.' },
    steps: [
      { t: 'Reads don’t block writes', d: 'With MVCC, an UPDATE writes a new version of the row. A SELECT reads the old version instead of waiting. So a SELECT and an UPDATE on the same row both run.' },
      { t: 'Writes to the same row do', d: 'If two UPDATEs hit the same row, the second waits until the first commits or rolls back.', code: "-- session 1\nBEGIN; UPDATE accounts SET bal = bal - 10 WHERE id = 1;\n-- session 2 (waits here)\nUPDATE accounts SET bal = bal + 5 WHERE id = 1;" },
      { t: 'Locks last until the transaction ends', d: 'A lock is not released when the statement ends. A long transaction holds its locks for its whole life.' },
      { t: 'You can see them', d: 'The <code>pg_locks</code> view lists every lock, held or awaited.', code: "SELECT locktype, relation::regclass, mode, granted\nFROM pg_locks WHERE pid = pg_backend_pid();" }
    ],
    terms: [
      ['table lock', 'A lock on a whole table, in one of 8 modes. Even SELECT takes the weakest (ACCESS SHARE).'],
      ['row lock', 'A lock on one row. UPDATE, DELETE and <code>SELECT … FOR UPDATE</code> or <code>FOR SHARE</code> take one.'],
      ['conflict', 'Two lock modes that different sessions can’t hold at the same time. The second session waits.'],
      ['lock queue', 'Waiting requests, served in arrival order.'],
      ['lock_timeout', 'How long a statement may wait for a lock before it fails. 0 means forever.']
    ]
  },
  visual: {
    title: 'The lock queue incident',
    caption: 'A long report holds ACCESS SHARE. A deploy runs <code>ALTER TABLE</code>. Watch what happens to the 1 ms queries that arrive after it. Then replay it with <code>lock_timeout</code> or with <code>CREATE INDEX CONCURRENTLY</code>.'
  },
  extras: [
    { id: 'locking-matrix', title: 'Lock conflict matrix', label: 'Matrix', caption: 'Pick what session 1 holds and what session 2 wants, or click a cell. Switch to row locks to see why foreign key checks use KEY SHARE.' },
    { id: 'locking-queue', title: 'Job queue: FOR UPDATE vs NOWAIT vs SKIP LOCKED', label: 'SKIP LOCKED', caption: 'Three workers poll one table. Only SKIP LOCKED lets them work in parallel.' }
  ],
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int NOT NULL REFERENCES customers(id), total numeric NOT NULL);
CREATE TABLE jobs (id int PRIMARY KEY, status text NOT NULL DEFAULT 'ready', payload text);
INSERT INTO customers VALUES (1,'Asha'),(2,'Ben');
INSERT INTO orders VALUES (10,1,99),(11,2,40);
INSERT INTO jobs (id, payload) SELECT g, 'job ' || g FROM generate_series(1,6) g;`,
    presets: [
      { label: 'Locks my UPDATE takes', sql: `BEGIN;\nUPDATE orders SET total = total + 1 WHERE id = 10;\nSELECT locktype, relation::regclass AS rel, mode, granted\nFROM pg_locks WHERE pid = pg_backend_pid() AND locktype IN ('relation','transactionid')\nORDER BY 1, 2;\nROLLBACK;`, note: 'You get ROW EXCLUSIVE on the table and on each index. You also hold an ExclusiveLock on your own transaction ID (xid). Other sessions that hit your row wait on that xid lock.' },
      { label: 'ALTER vs CREATE INDEX', sql: `BEGIN;\nALTER TABLE orders ADD COLUMN note text;\nSELECT 'ALTER ADD COLUMN' AS stmt, mode FROM pg_locks WHERE relation = 'orders'::regclass AND pid = pg_backend_pid();\nROLLBACK;\nBEGIN;\nCREATE INDEX ON orders (total);\nSELECT 'CREATE INDEX' AS stmt, mode FROM pg_locks WHERE relation = 'orders'::regclass AND pid = pg_backend_pid();\nROLLBACK;`, note: 'ACCESS EXCLUSIVE blocks even SELECT. SHARE blocks writes but allows reads. CONCURRENTLY can’t run inside a transaction block, so this preset can’t show it.' },
      { label: 'FK check = KEY SHARE', sql: `BEGIN;\nINSERT INTO orders VALUES (12, 1, 10);\nSELECT xmax <> '0' AS parent_row_locked, name FROM customers WHERE id = 1;\nSELECT locktype, relation::regclass, mode FROM pg_locks\nWHERE pid = pg_backend_pid() AND relation = 'customers'::regclass;\nROLLBACK;`, note: 'The foreign key trigger runs <code>SELECT 1 FROM customers WHERE id = 1 FOR KEY SHARE</code>. The parent row’s xmax header field now records your lock. A concurrent <code>UPDATE customers SET name = …</code> takes NO KEY UPDATE, which is compatible.' },
      { label: 'SKIP LOCKED claim', sql: `BEGIN;\nSELECT id, payload FROM jobs\nWHERE status = 'ready'\nORDER BY id LIMIT 2\nFOR UPDATE SKIP LOCKED;\nUPDATE jobs SET status = 'running' WHERE id IN (1, 2);\nSELECT id, status FROM jobs ORDER BY id;\nROLLBACK;`, note: 'One session can’t show the skipping, but this is the exact pattern. A second worker would get jobs 3 and 4.' },
      { label: 'Advisory locks', sql: `SELECT pg_try_advisory_lock(42) AS first, pg_try_advisory_lock(42) AS again;  -- re-entrant\nSELECT locktype, objid, mode FROM pg_locks WHERE locktype = 'advisory';\nSELECT pg_advisory_unlock(42) AS u1, pg_advisory_unlock(42) AS u2, pg_advisory_unlock(42) AS u3;\nBEGIN;\nSELECT pg_advisory_xact_lock(hashtext('nightly-billing'));  -- freed at COMMIT\nSELECT objid, mode FROM pg_locks WHERE locktype = 'advisory';\nCOMMIT;`, note: 'An advisory lock is a lock on a number your app picks. Session-level ones stack: two locks need two unlocks, and the third unlock returns false. Prefer the <code>_xact_</code> variants, which release at COMMIT. Session locks can leak through a transaction-mode pool (see <a href="connection-pooling.html">Connection pooling</a>, session state).' },
      { label: 'lock_timeout', sql: `SET lock_timeout = '2s';\nSHOW lock_timeout;\nSELECT name, setting, unit FROM pg_settings\nWHERE name IN ('lock_timeout','deadlock_timeout','statement_timeout','idle_in_transaction_session_timeout');`, note: 'In a migration, put <code>SET lock_timeout</code> at the top. Let the migration tool retry on failure.' }
    ]
  },
  gotchas: [
    { trap: 'The lock queue: a waiting DDL blocks everyone behind it', code: `-- S1: long SELECT (ACCESS SHARE)\n-- S2: ALTER TABLE orders ... (wants ACCESS EXCLUSIVE, waits)\n-- S3: SELECT * FROM orders WHERE id = 1   ← waits behind S2!`, why: 'Postgres serves lock requests in arrival order. S3’s ACCESS SHARE conflicts with S2’s <i>pending</i> ACCESS EXCLUSIVE, so S3 can’t overtake. Every query on the table now waits until S1 finishes.', fix: '<ul><li>Run <code>SET lock_timeout = \'2s\'</code> before DDL.</li><li>Retry with back-off when the timeout fires.</li><li>Check for long-running transactions first.</li></ul>' },
    { trap: 'SELECT … FOR UPDATE on a parent locks out FK inserts', why: 'Every child INSERT takes FOR KEY SHARE on the parent row. FOR UPDATE conflicts with it. So locking an account as a precaution makes every insert that references it wait.', fix: 'Use <code>FOR NO KEY UPDATE</code> when you won’t change the key or delete the row. A plain UPDATE that doesn’t touch key columns already takes this mode.' },
    { trap: 'Plain FOR UPDATE in a queue = convoy', why: 'All workers run the same <code>ORDER BY id LIMIT 1</code>, so all of them wait on the same row. When the first worker commits, the others re-check that row, find it done, and move on to the next row. Again only one of them gets it, and the rest wait. The workers move in single file (a convoy).', fix: 'Use <code>FOR UPDATE SKIP LOCKED</code>. For high volume, consider partitioned queues or a dedicated message broker.' },
    { trap: 'Session-level advisory locks leak through pools', why: '<code>pg_advisory_lock</code> lives until unlock or disconnect, not until COMMIT. With HikariCP, the connection goes back to the pool still holding the lock. With PgBouncer in transaction mode, the unlock may run on a different server process (backend). The lock then stays held. <a href="connection-pooling.html">Connection pooling</a> covers this session-state problem.', fix: 'Use <code>pg_advisory_xact_lock</code> or <code>pg_try_advisory_xact_lock</code>. Postgres releases them at COMMIT.' },
    { trap: 'Lock-holding transactions include idle ones', code: `SELECT pid, state, wait_event_type, pg_blocking_pids(pid), left(query, 50)\nFROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;`, why: 'The blocker is often <i>idle in transaction</i>. Its last query finished long ago, but it still holds its locks until the transaction ends.', fix: 'Set <code>idle_in_transaction_session_timeout</code>. Follow <code>pg_blocking_pids()</code> up the chain to the root blocker.' },
    { trap: 'Lock escalation doesn’t exist in Postgres', why: 'SQL Server converts many row locks into one table lock (escalation). Postgres never does. Its row locks live in the row header on disk, not in memory. So locking a million rows costs the lock manager nothing. It does write to every page it locks.', fix: 'Don’t design around escalation. Do watch <code>max_locks_per_transaction</code> when one transaction touches thousands of partitions.' }
  ],
  scenarios: [
    { title: 'A Flyway migration took the site down for 11 minutes',
      symptom: 'Deploy at 14:02. All API latency went to 30 s. HikariCP logged “Connection is not available”. Liveness probes restarted the pods. The migration was <code>ALTER TABLE orders ADD COLUMN gift_note text</code>.',
      diagnose: `SELECT pid, state, wait_event_type, wait_event,\n       pg_blocking_pids(pid) AS blocked_by,\n       now() - query_start AS waiting, left(query, 60)\nFROM pg_stat_activity\nWHERE datname = current_database() AND state <> 'idle'\nORDER BY query_start;`,
      cause: 'A business intelligence (BI) export had been running for 9 minutes, holding ACCESS SHARE. The ALTER queued for ACCESS EXCLUSIVE. Every later query on <code>orders</code> queued behind the ALTER.',
      fix: '<ul><li>Every migration starts with a lock_timeout and is retried.</li><li>The deploy pipeline first checks for transactions older than N minutes.</li><li>Long reports run on a replica.</li></ul>',
      fixCode: `-- V42__add_gift_note.sql\nSET lock_timeout = '3s';\nALTER TABLE orders ADD COLUMN gift_note text;` },
    { title: 'Twenty workers, one job per second',
      symptom: 'Scaling the workers from 2 to 20 pods didn’t raise throughput. Most workers showed <code>wait_event = tuple</code> (queued for one row). One showed <code>transactionid</code> (first in that queue, waiting for the lock holder’s transaction).',
      diagnose: `SELECT wait_event_type, wait_event, count(*)\nFROM pg_stat_activity WHERE application_name = 'worker'\nGROUP BY 1, 2;`,
      cause: 'The claim query was <code>SELECT … ORDER BY created_at LIMIT 1 FOR UPDATE</code>. Every worker targeted the same oldest row.',
      fix: '<ul><li>Add SKIP LOCKED.</li><li>Claim jobs in batches.</li><li>Index the WHERE condition.</li></ul>',
      fixCode: `WITH next AS (\n  SELECT id FROM jobs WHERE status = 'ready'\n  ORDER BY created_at LIMIT 10\n  FOR UPDATE SKIP LOCKED)\nUPDATE jobs j SET status = 'running', started_at = now()\nFROM next WHERE j.id = next.id\nRETURNING j.*;` },
    { title: 'Checkout inserts stall whenever support edits an account',
      symptom: 'The 99th-percentile latency (p99) of <code>INSERT INTO orders</code> spikes to seconds. The bursts match back-office activity.',
      diagnose: `SELECT l.mode, l.granted, a.query\nFROM pg_locks l JOIN pg_stat_activity a USING (pid)\nWHERE l.locktype = 'tuple' OR NOT l.granted;`,
      cause: 'The admin screen loads the customer with <code>@Lock(PESSIMISTIC_WRITE)</code>, which runs FOR UPDATE. It keeps the transaction open while the agent types. FOR UPDATE conflicts with the foreign key check’s FOR KEY SHARE.',
      fix: 'Use optimistic locking (@Version) for the admin edit. At minimum, use FOR NO KEY UPDATE and a short transaction.',
      fixCode: `SELECT * FROM customers WHERE id = $1 FOR NO KEY UPDATE;  -- compatible with KEY SHARE` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Which lock mode does a plain UPDATE take on the table?', code: `BEGIN;\nUPDATE orders SET total = 0 WHERE id = 10;\nSELECT mode FROM pg_locks\nWHERE relation = 'orders'::regclass AND pid = pg_backend_pid();`, options: ['RowShareLock', 'RowExclusiveLock', 'ExclusiveLock', 'AccessExclusiveLock'], answer: 1, explain: '<b>RowExclusiveLock</b> (ROW EXCLUSIVE). Despite the name, it conflicts only with SHARE and stronger modes. So many writers can run at once. Row locks handle conflicts on individual rows.' },
    { kind: 'predict', q: 'And CREATE INDEX (without CONCURRENTLY)?', code: `BEGIN;\nCREATE INDEX ON orders (total);\nSELECT mode FROM pg_locks\nWHERE relation = 'orders'::regclass AND pid = pg_backend_pid();`, options: ['ShareLock', 'ShareUpdateExclusiveLock', 'AccessExclusiveLock', 'RowExclusiveLock'], answer: 0, explain: '<b>ShareLock</b>. Reads continue, but writes wait for the whole build. CONCURRENTLY takes SHARE UPDATE EXCLUSIVE instead, which lets writes through.' },
    { kind: 'predict', q: 'One session, same key, two different modes:', code: `SELECT pg_try_advisory_lock_shared(1) AS shared,\n       pg_try_advisory_lock(1)        AS exclusive;`, options: ['true, false', 'true, true', 'false, false', 'Error: deadlock'], answer: 1, explain: 'A session never conflicts with its own locks: <b>true, true</b>. Conflicts are only between different sessions.' },
    { kind: 'concept', q: 'S1 runs a long SELECT. S2 issues ALTER TABLE on the same table and waits. S3 then runs a SELECT. What happens to S3?', options: ['Runs: SELECT is compatible with SELECT', 'Waits behind S2', 'Fails immediately', 'Cancels S2'], answer: 1, explain: 'S3’s ACCESS SHARE conflicts with S2’s queued ACCESS EXCLUSIVE. The queue is first-come, first-served, so S3 <b>waits behind S2</b>.' },
    { kind: 'concept', q: 'T1: <code>UPDATE customers SET name = \'X\' WHERE id = 1</code> (not committed). T2: <code>INSERT INTO orders (…, customer_id) VALUES (…, 1)</code>. Does T2 wait?', options: ['Yes: the parent row is locked', 'No: NO KEY UPDATE and KEY SHARE are compatible', 'Only at SERIALIZABLE', 'Yes, until the FK is revalidated'], answer: 1, explain: 'The UPDATE doesn’t touch the key, so it takes FOR NO KEY UPDATE. The foreign key check takes FOR KEY SHARE. The two are <b>compatible</b> (since PG 9.3).' },
    { kind: 'concept', q: 'Which claim query lets 10 workers process different jobs in parallel?', options: ['SELECT … FOR UPDATE', 'SELECT … FOR SHARE', 'SELECT … FOR UPDATE NOWAIT', 'SELECT … FOR UPDATE SKIP LOCKED'], answer: 3, explain: '<b>SKIP LOCKED</b> ignores rows another transaction has locked. NOWAIT raises an error instead of waiting. In a queue, that only produces failed polls.' }
  ],
  interview: [
    { q: 'Why can SELECT and UPDATE run concurrently on the same row in Postgres?', a: '<p>Because of MVCC. The UPDATE writes a new row version. The SELECT reads the version its snapshot allows. SELECT takes only ACCESS SHARE on the table and no row lock. Only ACCESS EXCLUSIVE locks block a plain SELECT: most DDL, TRUNCATE and VACUUM FULL.</p>', lvl: 'core' },
    { q: 'Explain the lock queue problem with ALTER TABLE and how you avoid it.', a: '<p>An ALTER waiting for ACCESS EXCLUSIVE sits in the queue. Every later request conflicts with it, so all of them queue behind it. That happens even when they are compatible with the current holder.</p><ul><li>Set <code>lock_timeout</code> and retry.</li><li>Check for long-running transactions before DDL.</li><li>Use lock-friendly variants: CONCURRENTLY, or NOT VALID followed by VALIDATE.</li></ul>', fu: 'Why doesn’t Postgres let the SELECTs jump the queue? (Starvation: with a steady stream of SELECTs, the ALTER might never run.)', lvl: 'core' },
    { q: 'List the row lock modes and say when each is taken.', a: '<ul><li><b>FOR UPDATE</b>: DELETE, an UPDATE that changes key columns, or an explicit request.</li><li><b>FOR NO KEY UPDATE</b>: all other UPDATEs.</li><li><b>FOR SHARE</b>: explicit requests only.</li><li><b>FOR KEY SHARE</b>: foreign key checks.</li></ul><p>KEY SHARE conflicts only with FOR UPDATE. That is what lets child inserts and parent updates run together.</p>', lvl: 'deep' },
    { q: 'Where are row locks stored and why does it matter?', a: '<p>In the row’s header on disk. The xmax field holds the locker’s transaction ID (xid), and flag bits mark it as lock-only. With several lockers, xmax points to a MultiXact: a shared ID that stands for a group of transactions. So there is no memory limit and no escalation. But locking writes to pages, creating write-ahead log (WAL) records and dirty buffers. MultiXact IDs also need their own vacuum and freeze maintenance.</p>', lvl: 'deep' },
    { q: 'How do you find who is blocking whom?', a: '<p>Join <code>pg_blocking_pids(pid)</code> with <code>pg_stat_activity</code>, and follow the chain to the root blocker. Check the root’s <code>state</code> (often idle in transaction), <code>xact_start</code> and <code>query</code>. Then run <code>pg_cancel_backend</code> to cancel its query, or <code>pg_terminate_backend</code> to end its session. Set <code>log_lock_waits = on</code> (the default from PG19) to log waits longer than deadlock_timeout (default 1 s).</p>', lvl: 'core' },
    { q: 'SKIP LOCKED vs NOWAIT: when do you use each?', a: '<p>SKIP LOCKED: work queues, where any free row is as good as another. NOWAIT: interactive screens (“someone else is editing this record”), where you want an immediate error instead of a hang. Neither suits reports: SKIP LOCKED silently leaves out locked rows.</p>', lvl: 'core' },
    { q: 'What are advisory locks good for, and what are the pitfalls?', a: '<p>They are application-defined mutexes keyed by a bigint (or two ints). Uses: “only one instance runs the billing job”, or one-at-a-time access to an external resource.</p><ul><li>Session-level locks outlive the transaction. They leak through connection pools and misbehave under PgBouncer transaction mode (see <a href="connection-pooling.html">Connection pooling</a> on session state).</li><li>Keys collide if you hash strings carelessly.</li><li>Prefer <code>pg_try_advisory_xact_lock</code>.</li></ul>', lvl: 'core' },
    { q: 'Which ALTER TABLE forms avoid ACCESS EXCLUSIVE?', a: '<p>Most forms take ACCESS EXCLUSIVE, if only briefly. Lighter ones:</p><ul><li><code>VALIDATE CONSTRAINT</code> and <code>SET STATISTICS</code>: SHARE UPDATE EXCLUSIVE.</li><li><code>ADD FOREIGN KEY</code>: SHARE ROW EXCLUSIVE on both tables.</li><li><code>ATTACH PARTITION</code>: SHARE UPDATE EXCLUSIVE on the parent (PG12+).</li></ul><p>Even a brief ACCESS EXCLUSIVE needs lock_timeout, because of the queue.</p>', lvl: 'deep' },
    { q: 'What does max_locks_per_transaction limit?', a: '<p>It sizes the shared lock table, which holds heavyweight locks on tables and other objects. The table has roughly <code>max_locks_per_transaction × (max_connections + max_prepared_transactions)</code> slots. The per-transaction default is 64, or 128 from PG19. A query touching thousands of partitions, or a pg_dump of a huge schema, can hit “out of shared memory”. Row locks don’t count.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Spring: SKIP LOCKED claim with a native query', lang: 'java', code: `@Transactional
@Query(value = """
    SELECT * FROM jobs WHERE status = 'ready'
    ORDER BY created_at LIMIT :n
    FOR UPDATE SKIP LOCKED""", nativeQuery = true)
List<Job> claim(@Param("n") int n);

// JPA alternative: hint -2 = SKIP_LOCKED (Hibernate)
@Lock(LockModeType.PESSIMISTIC_WRITE)
@QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))
List<Job> findTop10ByStatusOrderByCreatedAt(String status);` },
    { title: 'Run a scheduled job on one instance only', lang: 'java', code: `@Transactional
public void nightlyBilling() {
    Boolean got = jdbc.queryForObject(
        "SELECT pg_try_advisory_xact_lock(hashtext('nightly-billing'))", Boolean.class);
    if (!Boolean.TRUE.equals(got)) return;   // another pod is running it
    billingService.run();                     // lock released at commit
}`, note: 'ShedLock does the same job with a lock table. If you use advisory locks, prefer the xact variant.' }
  ]
});
