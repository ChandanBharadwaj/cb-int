IA.register({
  track: 'sql',
  slug: 'mvcc-vacuum',
  title: 'MVCC, VACUUM, bloat & wraparound',
  tagline: 'Postgres never updates a row in place. Every UPDATE writes a <b>new version</b>. Each reader’s snapshot picks the version it is allowed to see. VACUUM is the garbage collector for old versions. Anything that keeps an old snapshot alive stops it.',
  tldr: {
    problem: 'Tables and indexes grow 10× while the row count stays flat. Queries slow down. In the worst case, the database stops accepting writes to avoid <b>transaction ID wraparound</b>: the 32-bit ID counter running out.',
    model: 'Each row version (tuple) carries two transaction IDs (xids). <code>xmin</code> is the xid that created it. <code>xmax</code> is the xid that deleted or replaced it. A snapshot says which xids count as committed. A version is dead once no snapshot can still see it. Only then can VACUUM reclaim it.',
    hook: '“Autovacuum runs all the time, but the table keeps growing.” Something is pinning the <b>xmin horizon</b>, the oldest xid any session may still need. Typical culprits: an idle-in-transaction session, a long report, or a replication slot.',
    facts: [
      { v: 'UPDATE = INSERT + DELETE', l: 'a new tuple at a new physical address (<code>ctid</code>). The old tuple gets <code>xmax</code> set. Even <code>SET x = x</code> does this.' },
      { v: '50 + 20%', l: 'default autovacuum trigger: <code>autovacuum_vacuum_threshold</code> + <code>scale_factor</code> × rows. On a 100M-row table, that is 20M dead tuples.' },
      { v: '2³¹', l: 'xids count as “the past” at any moment. Old rows must be frozen (marked as older than every xid). Autovacuum forces this at an age of 200M.' }
    ]
  },
  intro: {
    what: 'Many people read and write the same table at once. Postgres doesn’t make readers wait for writers. Instead, it keeps <b>several versions</b> of a row. A writer adds a new version. A reader keeps looking at the version that was current when it started. This is Multi-Version Concurrency Control (<b>MVCC</b>). Old versions pile up, so a background job, <b>VACUUM</b>, removes versions nobody can see any more.',
    analogy: { icon: '📝', title: 'A ledger written in pen', text: 'You never erase a line in a paper ledger. To change an entry, you strike it through, note who struck it, and write a new line. Each reader views the ledger “as of” the moment they opened it. They ignore lines added later. Once nobody reads an old page any more, a clerk can recycle the struck-through lines. That clerk is VACUUM.' },
    steps: [
      { t: 'Every row has hidden columns', d: 'You can select them. <code>xmin</code> is the transaction that created this version. <code>xmax</code> is the one that deleted it (0 means still alive). <code>ctid</code> is its physical address: (page, slot).', code: 'SELECT xmin, xmax, ctid, * FROM accounts;' },
      { t: 'UPDATE writes a new version', d: 'The old version gets <code>xmax</code> set. A new version appears at a new <code>ctid</code>. Run the query before and after an UPDATE and watch the ctid move.', code: "UPDATE accounts SET balance = balance + 10 WHERE id = 1;" },
      { t: 'Readers see a snapshot', d: 'A transaction sees only versions created by transactions that had committed when its snapshot was taken. So a long-running reader can keep seeing the <i>old</i> balance. Others already see the new one.' },
      { t: 'VACUUM cleans up', d: 'Versions that no running transaction can see are “dead”. Autovacuum, the background VACUUM, removes them so the space can be reused. A transaction left open for hours stops that cleanup for the whole database.' }
    ],
    terms: [
      ['tuple', 'One physical version of a row on disk.'],
      ['xid', 'Transaction ID: a 32-bit counter. Each transaction that writes gets one.'],
      ['snapshot', 'The record of which xids count as committed for this query or transaction.'],
      ['dead tuple', 'A version no running transaction can see. It still takes space until VACUUM runs.'],
      ['bloat', 'Space in tables and indexes taken up by dead tuples or empty slots.'],
      ['xmin horizon', 'The oldest xid any session might still need. VACUUM can’t remove anything newer.']
    ]
  },
  visual: {
    title: 'Watch row versions pile up, and VACUUM try to clean them',
    caption: 'Session B updates one row twice while session A reads it. Try the toggles: switch A between READ COMMITTED and REPEATABLE READ, or index <code>bal</code>, which disables Heap-Only Tuple (HOT) updates. You can also leave A idle in transaction, or run VACUUM FULL. The ✓ columns show which version each snapshot sees.'
  },
  extras: [
    { id: 'mvcc-vacuum-xid', title: 'XID wraparound: a 32-bit counter on a circle', label: 'Wraparound', caption: 'Press Play to use up xids. With freezing allowed, the old row is frozen and survives the wrap. With freezing blocked, watch the failsafe, then the warnings, then the write outage.' },
    { id: 'mvcc-vacuum-autovac', title: 'When will autovacuum actually start?', label: 'Thresholds', caption: 'The default scale factor works for small tables. On big tables, it lets millions of dead tuples pile up first. Pick a size and a churn rate.' }
  ],
  playground: {
    setup: `
CREATE TABLE acct (id int PRIMARY KEY, owner text NOT NULL, bal int NOT NULL);
INSERT INTO acct VALUES (1,'asha',100),(2,'ben',200),(3,'chen',300);`,
    presets: [
      { label: 'xmin / xmax / ctid', sql: `SELECT xmin, xmax, ctid, * FROM acct ORDER BY id;`, note: 'One transaction inserted all three rows, so they share an xmin. xmax 0 means never deleted. ctid is (page, slot).' },
      { label: 'UPDATE moves ctid', sql: `SELECT ctid, xmin FROM acct WHERE id = 1;\nUPDATE acct SET bal = bal + 10 WHERE id = 1;\nSELECT ctid, xmin FROM acct WHERE id = 1;\nUPDATE acct SET bal = bal WHERE id = 1;   -- a no-op value change\nSELECT ctid, xmin FROM acct WHERE id = 1;`, note: 'Each UPDATE creates a new tuple at a new ctid, even one that changes nothing. The playground runs a batch as one implicit transaction, so xmin stays the same here. Run the statements one by one to see it change.' },
      { label: 'Inside my transaction', sql: `BEGIN;\nUPDATE acct SET bal = 0 WHERE id = 2;\nSELECT pg_current_xact_id() AS my_xid, xmin, xmax, ctid, * FROM acct WHERE id = 2;\nROLLBACK;`, note: 'The new version’s xmin is your own xid, so you can see it even though it isn’t committed.' },
      { label: 'Rollback leaves xmax', sql: `BEGIN;\nDELETE FROM acct WHERE id = 3;\nROLLBACK;\nSELECT xmin, xmax, ctid, * FROM acct WHERE id = 3;`, note: 'xmax is non-zero, but the row is visible. The deleting xid aborted, and the commit log (pg_xact) says so. Rollback is instant because there is nothing to undo.' },
      { label: 'FOR UPDATE writes xmax', sql: `BEGIN;\nSELECT * FROM acct WHERE id = 1 FOR UPDATE;\nSELECT xmax, pg_current_xact_id() AS me FROM acct WHERE id = 1;\nCOMMIT;`, note: 'Postgres stores row locks in the tuple header (xmax plus flag bits), not in a lock table. That is why <code>SELECT … FOR UPDATE</code> modifies pages and needs an xid.' },
      { label: 'Freeze & age', sql: `SELECT relname, age(relfrozenxid) AS xid_age FROM pg_class WHERE relname = 'acct';\nSELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC;\n-- now replace everything with:  VACUUM (FREEZE) acct;  run it, then run this again`, note: 'VACUUM can’t run inside a multi-statement batch, so run it on its own. After a freeze, the table’s age drops to ~0. In production, alert when <code>age(datfrozenxid)</code> passes ~500M.' }
    ]
  },
  gotchas: [
    { trap: 'Idle in transaction pins the horizon for the whole cluster', code: `SELECT pid, state, now() - xact_start AS age, backend_xmin, left(query, 60)\nFROM pg_stat_activity\nWHERE backend_xmin IS NOT NULL\nORDER BY age(backend_xmin) DESC;`, why: 'VACUUM can’t remove a version that any snapshot might still need, in <i>any</i> table of the database. One forgotten session holding a snapshot stops cleanup everywhere.', fix: 'Set <code>idle_in_transaction_session_timeout</code> (for example 60s) and <code>transaction_timeout</code> (PG17+). Never make HTTP calls inside <code>@Transactional</code>.' },
    { trap: 'Other things also hold the horizon back', why: '<ul><li>A replication slot whose consumer is gone.</li><li><code>hot_standby_feedback = on</code> plus a long query on a replica.</li><li>An orphaned prepared transaction (<code>pg_prepared_xacts</code>).</li><li>A long-running statement in any session.</li></ul>', fix: 'Monitor <code>pg_replication_slots</code> (<code>xmin</code>, <code>catalog_xmin</code>, retained write-ahead log) and <code>pg_prepared_xacts</code>. Set <code>max_slot_wal_keep_size</code> to cap the write-ahead log (WAL) a slot can retain.' },
    { trap: 'VACUUM doesn’t shrink the file', why: 'Plain VACUUM marks space as reusable inside the table, in the free space map (FSM). It gives space back to the operating system only when the pages at the end of the file are completely empty.', fix: 'To shrink the file, use <code>pg_repack</code> or <code>pg_squeeze</code>, which work online. <code>VACUUM FULL</code> rewrites the table under an ACCESS EXCLUSIVE lock: no reads and no writes until it finishes.' },
    { trap: 'An index on updated_at kills HOT', code: `-- every UPDATE touches updated_at → indexed column changed → no HOT\nCREATE INDEX ON orders (updated_at);`, why: 'A HOT update adds no new index entries, and its old versions are cleaned up cheaply on the page. It needs two conditions. <b>No indexed column</b> changes. The new version fits on the same page.', fix: '<ul><li>Index frequently changing columns only when you need to.</li><li>Lower <code>fillfactor</code> (for example 80–90) on heavily updated tables, so pages keep free space.</li><li>Check <code>n_tup_hot_upd / n_tup_upd</code> in pg_stat_user_tables.</li></ul>' },
    { trap: 'Default scale_factor on a huge table', why: '20% of 500M rows is 100M dead tuples before autovacuum even starts. Then it does one very long run. PG18 adds <code>autovacuum_vacuum_max_threshold</code> (default 100M), which caps the trigger but is still high.', fix: 'Per table, run <code>ALTER TABLE t SET (autovacuum_vacuum_scale_factor = 0.01)</code>. Or set it to 0 plus a fixed threshold. Raise <code>autovacuum_vacuum_cost_limit</code> so autovacuum can keep up.' },
    { trap: 'Autovacuum cancels itself on lock conflicts, except anti-wraparound', why: 'A normal autovacuum cancels itself if someone needs a conflicting lock, such as a migration. An anti-wraparound vacuum does not. Your schema change (DDL) waits behind it instead.', fix: 'Run migrations with <code>lock_timeout</code>. If a “to prevent wraparound” vacuum blocks you, let it finish. It is preventing a write outage.' },
    { trap: 'COUNT(*) and the visibility map', why: 'The visibility map is a per-table bitmap: one flag per page that says “every row here is visible to everyone”. An index-only scan can skip the table data (the heap) only for pages flagged this way. On a rarely vacuumed table, it falls back to heap fetches.', fix: 'Since PG13, inserts alone also trigger autovacuum, which keeps the visibility map current on insert-heavy tables. Check <code>Heap Fetches</code> in EXPLAIN ANALYZE.' }
  ],
  scenarios: [
    { title: 'The job queue table grew from 200 MB to 40 GB with 5,000 live rows',
      symptom: 'Polling <code>SELECT … FROM jobs WHERE status = \'ready\' LIMIT 10</code> went from 1 ms to 900 ms. Autovacuum logs show it runs every minute but removes almost nothing: “tuples: 0 removed, 3,800,000 dead but not yet removable”.',
      diagnose: `SELECT pid, usename, application_name, state,\n       now() - xact_start AS xact_age, backend_xmin\nFROM pg_stat_activity\nWHERE backend_xmin IS NOT NULL\nORDER BY age(backend_xmin) DESC LIMIT 5;\n-- also: SELECT slot_name, active, xmin FROM pg_replication_slots;`,
      cause: 'A reporting tool opened a REPEATABLE READ transaction at 02:00. It then sat <b>idle in transaction</b> for 9 hours. Every job row that died since then was still “possibly visible” to it.',
      fix: 'Terminate the session, then let VACUUM catch up. VACUUM reclaims space inside the file. Run pg_repack to shrink the file itself. Prevent a repeat with timeouts and a monitoring alert on the age of <code>backend_xmin</code>.',
      fixCode: `SELECT pg_terminate_backend(12345);\nALTER ROLE reporting SET idle_in_transaction_session_timeout = '5min';\nALTER DATABASE app SET idle_in_transaction_session_timeout = '60s';` },
    { title: 'Writes fail at 03:00: “database is not accepting commands that assign new transaction IDs”',
      symptom: 'Every INSERT and UPDATE fails. Reads work. For weeks, the logs had warned “database must be vacuumed within N transactions”. No alert fired on it.',
      diagnose: `SELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC;\nSELECT c.oid::regclass, age(c.relfrozenxid), pg_size_pretty(pg_total_relation_size(c.oid))\nFROM pg_class c WHERE c.relkind IN ('r','t','m')\nORDER BY 2 DESC LIMIT 10;\nSELECT slot_name, active, xmin, catalog_xmin FROM pg_replication_slots;`,
      cause: 'A replication slot from a retired change data capture (CDC) connector kept <code>xmin</code> old for months. No vacuum could freeze past it. The age crept up to the hard stop at 2³¹ − 3M (PG14+).',
      fix: 'Drop the dead slot, then VACUUM the oldest tables first. On PG14+, do this in normal multi-user mode. Single-user mode is no longer recommended. Afterwards, alert at age > 500M and on inactive slots.',
      fixCode: `SELECT pg_drop_replication_slot('debezium_old');\nVACUUM (FREEZE, VERBOSE) big_events;   -- oldest first\n-- monitoring query: age(datfrozenxid) > 500000000 → page someone` },
    { title: 'Index size triples after adding “last_seen_at”',
      symptom: 'A sessions table with 2M rows gets 3,000 updates per second. A release indexed <code>last_seen_at</code>. Afterwards, write latency doubled and all its indexes ballooned.',
      diagnose: `SELECT relname, n_tup_upd, n_tup_hot_upd,\n       round(100.0 * n_tup_hot_upd / nullif(n_tup_upd, 0), 1) AS hot_pct\nFROM pg_stat_user_tables WHERE relname = 'sessions';`,
      cause: 'Before the release, about 95% of updates were HOT. Every update changes <code>last_seen_at</code>, so indexing it made HOT impossible. Each update now inserts into <b>every</b> index of the table.',
      fix: 'Drop the index, or index a coarser value that rarely changes. Set fillfactor so new versions fit on the same page.',
      fixCode: `DROP INDEX CONCURRENTLY sessions_last_seen_at_idx;\nALTER TABLE sessions SET (fillfactor = 85);  -- applies to newly written pages` }
  ],
  puzzles: [
    { kind: 'predict', q: 'The seed rows sit at ctid (0,1)…(0,3). What is the ctid of row 1 after this no-op update?', code: `UPDATE acct SET bal = bal WHERE id = 1;\nSELECT ctid FROM acct WHERE id = 1;`, options: ['(0,1): nothing changed', '(0,4)', '(1,1)', 'Error: no change'], answer: 1, explain: 'Postgres writes a new version for every updated row, even when no value changes. It goes into the next free slot on the same page: <b>(0,4)</b>. Add <code>WHERE bal IS DISTINCT FROM …</code> to skip no-op writes.' },
    { kind: 'predict', q: 'What does the last query show?', code: `BEGIN;\nDELETE FROM acct WHERE id = 2;\nROLLBACK;\nSELECT xmax <> '0' AS xmax_set, bal FROM acct WHERE id = 2;`, options: ['No rows: it was deleted', 'xmax_set = false, 200', 'xmax_set = true, 200', 'Error'], answer: 2, explain: 'The DELETE stamped its xid into xmax. ROLLBACK doesn’t touch the tuple. It only records “aborted” in the commit log. Readers check the log and ignore the xmax: <b>true, 200</b>.' },
    { kind: 'predict', q: 'Is the row locked by me according to the tuple header?', code: `BEGIN;\nSELECT * FROM acct WHERE id = 1 FOR UPDATE;\nSELECT xmax::text = pg_current_xact_id()::text AS locked_by_me FROM acct WHERE id = 1;`, options: ['true', 'false: row locks live in pg_locks', 'NULL', 'Error: no xid assigned'], answer: 0, explain: 'Postgres writes row locks into the tuple. <code>xmax</code> holds the locker’s xid, and flag bits (infomask) say “lock only”. Taking the lock forces Postgres to assign an xid. Result: <b>true</b>.' },
    { kind: 'concept', q: 'Default settings, a 50M-row table. Roughly how many dead tuples before autovacuum starts vacuuming it?', options: ['50', '1,000,050', '10,000,050', '25,000,000'], answer: 2, explain: '50 + 0.2 × 50,000,000 = <b>10,000,050</b>. That is why big tables need their own <code>autovacuum_vacuum_scale_factor</code>.' },
    { kind: 'concept', q: 'Which of these does NOT hold back VACUUM’s xmin horizon?', options: ['A REPEATABLE READ transaction idle for an hour', 'An inactive logical replication slot', 'A replica with hot_standby_feedback = on running a 2-hour query', 'A pooled connection that is idle (not in a transaction)'], answer: 3, explain: 'A connection that is idle <i>outside</i> a transaction holds no snapshot and no xid. The other three all keep old versions alive.' },
    { kind: 'concept', q: 'An UPDATE changes only <code>status</code>, which is not indexed, and the page has free space. What happens to the table’s 4 indexes?', options: ['Each gets a new entry', 'Only the primary key gets a new entry', 'Nothing: it is a HOT update', 'They are marked invalid until VACUUM'], answer: 2, explain: 'A <b>heap-only tuple</b> (HOT) update. The new version is chained from the old one on the same page. The indexes keep pointing at the chain’s first version.' }
  ],
  interview: [
    { q: 'Explain how Postgres decides whether a row version is visible to a query.', a: '<p>Each tuple has <code>xmin</code> and <code>xmax</code>. The snapshot holds its own <code>xmin</code> (oldest still-running xid), <code>xmax</code> (first not-yet-assigned xid) and the list of in-progress xids. A version is visible when both hold:</p><ul><li>its xmin committed and is “in the past” for the snapshot;</li><li>its xmax is 0, aborted, still running, or “in the future”.</li></ul><p>Commit status comes from the commit log, pg_xact. Postgres caches it in the tuple as hint bits.</p>', fu: 'Why does the first SELECT after a big bulk load write to disk? (It sets hint bits.)', lvl: 'deep' },
    { q: 'READ COMMITTED vs REPEATABLE READ in MVCC terms?', a: '<p>READ COMMITTED takes a new snapshot for <b>each statement</b>. REPEATABLE READ takes one at the first statement and keeps it for the whole transaction. So REPEATABLE READ never sees later commits. It is also why a long REPEATABLE READ transaction pins the horizon. See <a href="isolation-levels.html">Isolation levels</a>.</p>', lvl: 'core' },
    { q: 'What does VACUUM do, and how is VACUUM FULL different?', a: '<p>VACUUM does four jobs:</p><ul><li>removes dead tuples and their index entries;</li><li>records free space in the FSM;</li><li>updates the visibility map;</li><li>freezes old tuples.</li></ul><p>It takes a SHARE UPDATE EXCLUSIVE lock, so reads and writes go on. VACUUM FULL rewrites the table and all indexes into new files under ACCESS EXCLUSIVE, which blocks everything. It needs disk space for a full copy. The online alternative is pg_repack.</p>', lvl: 'core' },
    { q: 'What is a HOT update and how do you get more of them?', a: '<p>A heap-only tuple update. Suppose no indexed column changes and the new version fits on the same page. Then Postgres chains it from the old version and adds no index entries. Normal page reads can prune old chain members, without VACUUM. To get more HOT updates, don’t index frequently changing columns, and lower <code>fillfactor</code>. Measure with <code>n_tup_hot_upd</code>.</p>', fu: 'Does a HOT update on a BRIN-indexed column still count as HOT? (PG16+: yes, summarizing indexes don’t block HOT.)', lvl: 'deep' },
    { q: 'Autovacuum runs constantly but bloat grows. Walk through your diagnosis.', a: '<ol><li>Check whether tuples are “dead but not yet removable” (VACUUM VERBOSE, <code>log_autovacuum_min_duration</code>).</li><li>If yes, find the horizon holder: <code>pg_stat_activity.backend_xmin</code>, <code>pg_replication_slots</code>, <code>pg_prepared_xacts</code>, replica feedback.</li><li>If no, autovacuum can’t keep up. Lower the scale factor. Raise <code>autovacuum_vacuum_cost_limit</code> and the number of workers.</li></ol>', lvl: 'deep' },
    { q: 'What is transaction ID wraparound and how does Postgres prevent it?', a: '<p>xids are 32-bit and compared modulo 2³². So at any moment only about 2.1B of them are “in the past”. Old tuples must be <b>frozen</b> (marked as older than everything) before they fall into the future half. Autovacuum forces an aggressive freeze when <code>age(relfrozenxid)</code> passes <code>autovacuum_freeze_max_age</code> (200M). PG14+ adds a failsafe at 1.6B: vacuum stops throttling itself and skips index cleanup to finish faster. With 3M xids left, Postgres refuses to assign new ones.</p>', fu: 'Do read-only transactions consume xids? (No. Only those that write or lock rows get an xid.)', lvl: 'core' },
    { q: 'Why can a SELECT FOR UPDATE cause bloat-like I/O?', a: '<p>Postgres stores row locks in the tuple header (xmax plus infomask flag bits). So locking a row modifies its page and writes WAL. With several lockers (FOR SHARE), Postgres creates a <b>MultiXact</b>: one ID that stands for a group of transactions. MultiXacts have their own ID space, which needs its own wraparound and freeze maintenance.</p>', lvl: 'deep' },
    { q: 'Why don’t indexes store visibility information?', a: '<p>Index entries point to heap tuples (by ctid) but carry no xmin or xmax. Storing them would mean updating every index on each row change. So Postgres must check the heap. The exception is an index-only scan: it skips the heap for pages the visibility map marks all-visible. That is one reason regular vacuuming matters for read performance.</p>', lvl: 'core' },
    { q: 'How do you reclaim 300 GB of bloat on a 24/7 table?', a: '<p>Use <code>pg_repack</code> or pg_squeeze. It builds a copy online, using a trigger to log concurrent changes. Then it swaps the files under a brief ACCESS EXCLUSIVE lock. It needs free disk space equal to the table plus its indexes. For bloated indexes alone, use <code>REINDEX INDEX CONCURRENTLY</code> (PG12+). Fix the cause first, or the bloat comes back.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'The classic horizon-pinner in Spring', lang: 'java', code: `@Transactional          // a snapshot is taken at the first query and held
public void syncCustomer(long id) {
    Customer c = repo.findById(id).orElseThrow();   // snapshot here
    Profile p = crmClient.fetch(c.getExternalId());  // 30 s HTTP call, session "idle in transaction"
    c.apply(p);
}

// Better: do the remote call outside the transaction
public void syncCustomer(long id) {
    String ext = tx.execute(s -> repo.findById(id).orElseThrow().getExternalId());
    Profile p = crmClient.fetch(ext);
    tx.executeWithoutResult(s -> repo.findById(id).orElseThrow().apply(p));
}`, note: 'HikariCP’s <code>leakDetectionThreshold</code> logs connections held longer than N ms. Use it to find these.' },
    { title: 'Server-side guard rails', lang: 'sql', code: `ALTER DATABASE app SET idle_in_transaction_session_timeout = '60s';
ALTER DATABASE app SET transaction_timeout = '10min';          -- PG17+
ALTER SYSTEM SET log_autovacuum_min_duration = '1s';
ALTER TABLE orders SET (autovacuum_vacuum_scale_factor = 0.02,
                        autovacuum_vacuum_cost_limit = 2000);` }
  ]
});
