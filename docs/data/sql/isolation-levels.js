IA.register({
  track: 'sql',
  slug: 'isolation-levels',
  title: 'Isolation levels & anomalies',
  tagline: 'Two transactions run at the same time. What may each one see of the other? Postgres answers with <b>snapshots</b>: frozen views of which changes are visible (Multi-Version Concurrency Control, MVCC). READ COMMITTED (RC) takes a new snapshot for every statement. REPEATABLE READ (RR) keeps one snapshot for the whole transaction. SERIALIZABLE also tracks conflicts and <b>aborts</b> one transaction rather than let an anomaly through.',
  tldr: {
    problem: 'Two requests run the same “check, then write” code at the same moment. Both checks pass. Both writes succeed. The rule the check protected is now broken: stock goes negative, nobody is on call, or money is counted twice.',
    model: 'Every read uses a <b>snapshot</b>: a record of which transactions had committed when it was taken. RC takes one per statement. RR and SERIALIZABLE take one per transaction. Writers lock the rows they change. SERIALIZABLE uses Serializable Snapshot Isolation (SSI): it also tracks who read what another transaction wrote. When those dependencies could form a cycle, it fails one transaction with serialization_failure (<code>40001</code>).',
    hook: 'Postgres’ REPEATABLE READ prevents phantoms (new rows appearing in a repeated query), although the SQL standard allows them. It still allows <b>write skew</b> (two transactions change different rows and together break a rule). Only SERIALIZABLE prevents that.',
    facts: [
      { v: 'READ COMMITTED', l: 'the default level. <code>READ UNCOMMITTED</code> is accepted but behaves exactly like READ COMMITTED. You never see uncommitted data (no dirty reads).' },
      { v: '40001', l: '<code>serialization_failure</code>. A normal outcome at RR and SERIALIZABLE. Your application must <b>retry the whole transaction</b>.' },
      { v: 'SSI', l: 'Serializable Snapshot Isolation (PG 9.1+). Reads never block. Postgres detects conflicts and aborts one transaction.' }
    ]
  },
  intro: {
    what: 'A <b>transaction</b> groups statements so they all succeed or all fail together. Many transactions run at once, and they can interfere: one may read data another is changing. The <b>isolation level</b> decides how much each transaction is shielded from the others. Stronger isolation means fewer surprises. The price: some transactions fail with an error and must be retried.',
    analogy: { icon: '📸', title: 'Working from a photo of the whiteboard', text: 'READ COMMITTED: before each question, you glance at the whiteboard again. Your answers can change between questions. REPEATABLE READ: you photograph the board when you start and answer everything from the photo. SERIALIZABLE: the photo, plus a referee. The referee cancels your work if the others’ changes would have altered your decisions.' },
    steps: [
      { t: 'Start a transaction with a level', d: 'If you don’t specify one, you get READ COMMITTED.', code: 'BEGIN ISOLATION LEVEL REPEATABLE READ;\n-- … statements …\nCOMMIT;' },
      { t: 'Know the anomalies', d: '<b>Non-repeatable read</b>: the same row, read twice, gives different values. <b>Phantom</b>: the same query, run twice, returns new rows. <b>Lost update</b>: two transactions read a value and both write it back. The second write erases the first. <b>Write skew</b>: two transactions each check a rule, then change different rows. Together they break the rule.' },
      { t: 'Stronger levels can fail', d: 'At REPEATABLE READ and SERIALIZABLE, Postgres may stop a transaction with <code>ERROR: could not serialize access …</code>. Its SQLSTATE (standard error code) is serialization_failure (40001). This is not a bug. Run the whole transaction again.' },
      { t: 'Or lock explicitly', d: 'At READ COMMITTED, atomic updates or row locks prevent many of these problems.', code: 'UPDATE items SET stock = stock - 1\nWHERE id = 1 AND stock > 0;     -- atomic, no lost update' }
    ],
    terms: [
      ['snapshot', 'A record of which transactions had committed when it was taken. A statement or transaction sees only their changes.'],
      ['MVCC', 'Multi-Version Concurrency Control. An UPDATE writes a new version of the row instead of overwriting it. Readers keep seeing the old version, so readers never block writers.'],
      ['row lock', 'Taken by UPDATE, DELETE and <code>SELECT … FOR UPDATE</code>. A second writer to the same row waits until the first commits or rolls back.'],
      ['serialization failure', 'Error 40001. Postgres aborted the transaction so the result stays equal to running the transactions one at a time. Retry it.'],
      ['write skew', 'Two transactions read overlapping data, then write different rows. Each is fine alone. Together they break a rule.']
    ]
  },
  visual: {
    title: 'Two transactions, side by side',
    caption: 'Pick an anomaly and an isolation level, then press Play. Time flows downward. T1 is on the left, T2 on the right. Red marks the anomaly. Orange marks a wait for a row lock. A red error box marks a serialization failure (40001).'
  },
  extras: [
    { id: 'isolation-levels-matrix', title: 'Which anomalies can happen where?', label: 'Matrix', caption: 'The Postgres answer. It differs from the SQL standard table in two cells. Click a cell to replay that combination in the timeline above.' }
  ],
  playground: {
    setup: `
CREATE TABLE accounts (id int PRIMARY KEY, owner text NOT NULL, balance numeric(10,2) NOT NULL CHECK (balance >= 0));
CREATE TABLE items (id int PRIMARY KEY, name text NOT NULL, stock int NOT NULL);
CREATE TABLE doctors (name text PRIMARY KEY, on_call boolean NOT NULL);
INSERT INTO accounts VALUES (1, 'Asha', 100), (2, 'Ben', 100);
INSERT INTO items VALUES (1, 'keyboard', 10);
INSERT INTO doctors VALUES ('alice', true), ('bob', true);`,
    presets: [
      { label: 'Levels', sql: `SHOW default_transaction_isolation;\nBEGIN ISOLATION LEVEL READ UNCOMMITTED;\nSHOW transaction_isolation;   -- accepted, but behaves as READ COMMITTED\nCOMMIT;`, note: 'The playground is one session, so it can’t show two transactions racing. The animation above does that. Here you can inspect the mechanics.' },
      { label: 'Row versions', sql: `SELECT xmin, xmax, * FROM accounts;\nUPDATE accounts SET balance = balance - 10 WHERE id = 1;\nSELECT xmin, xmax, * FROM accounts;`, note: 'The UPDATE wrote a <b>new version</b> of Asha’s row. Its <code>xmin</code> is the ID of the transaction that created it. <code>xmax</code> is the ID of the transaction that deleted or locked it (0 if none). Snapshots decide which version each reader sees.' },
      { label: 'Snapshot', sql: `BEGIN ISOLATION LEVEL REPEATABLE READ;\nSELECT * FROM accounts;                 -- the snapshot is taken here, not at BEGIN\nSELECT pg_current_snapshot() AS snapshot, pg_current_xact_id() AS my_xid;\nCOMMIT;`, note: 'The snapshot prints as <code>xmin:xmax:xip_list</code>. <b>xmin</b>: every transaction below this ID has finished, so you see its changes if it committed. <b>xmax</b>: transactions from this ID upward started after the snapshot, so they are invisible. <b>xip_list</b>: transactions still in progress when the snapshot was taken. Their changes are invisible too.' },
      { label: 'Atomic update', sql: `-- read-modify-write in the app can lose updates; this cannot\nUPDATE items SET stock = stock - 1\nWHERE id = 1 AND stock > 0\nRETURNING stock;`, note: 'The UPDATE locks the row, then re-checks <code>stock &gt; 0</code> on the latest version. That makes it safe at READ COMMITTED.' },
      { label: 'FOR UPDATE', sql: `BEGIN;\nSELECT * FROM items WHERE id = 1 FOR UPDATE;\nSELECT locktype, mode, granted FROM pg_locks WHERE relation = 'items'::regclass;\nCOMMIT;`, note: 'Only a table-level <code>RowShareLock</code> appears. Postgres stores the row lock in the row’s header (its xmax field), not in pg_locks. So millions of row locks cost no shared memory.' },
      { label: 'SSI locks', sql: `BEGIN ISOLATION LEVEL SERIALIZABLE;\nSELECT count(*) FROM doctors WHERE on_call;        -- seq scan\nSELECT * FROM doctors WHERE name = 'alice';        -- index lookup\nSELECT locktype, relation::regclass, page, tuple, mode\nFROM pg_locks WHERE mode = 'SIReadLock';\nCOMMIT;`, note: 'SERIALIZABLE records what you <i>read</i> as SIReadLocks: markers of what was read that never block anyone (predicate locks). The sequential scan (seq scan) locked the whole <code>doctors</code> table. That is coarse and causes more false conflicts. The index lookup added only a page lock on <code>doctors_pkey</code>. Its tuple lock is already covered by the table lock. Delete the count(*) line to see a tuple lock.' }
    ]
  },
  gotchas: [
    { trap: 'Read-modify-write in Java', code: `int stock = jdbc.queryForObject("SELECT stock FROM items WHERE id = 1", Integer.class);\njdbc.update("UPDATE items SET stock = ? WHERE id = 1", stock - 1);  // lost update at RC`, why: 'Two requests both read 10 and both write 9. At READ COMMITTED, the second UPDATE waits for the first to commit. Then it overwrites the first result, and one sale disappears.', fix: '<ul><li>Decrement in SQL: <code>SET stock = stock - 1</code>.</li><li>Lock the row first with <code>SELECT … FOR UPDATE</code>.</li><li>Use optimistic locking (<code>@Version</code>): the write fails if the row changed since you read it.</li><li>Use REPEATABLE READ with retries.</li></ul>' },
    { trap: 'Assuming REPEATABLE READ is serializable', why: 'Postgres’ RR is snapshot isolation. It prevents non-repeatable reads and phantoms. It prevents lost updates only by failing the second writer with serialization_failure (40001), which you must retry. MySQL’s REPEATABLE READ lets that second write overwrite instead. <b>Write skew</b> still happens at RR: both transactions read the same rows, then update different ones.', fix: 'Use SERIALIZABLE for rules that span several rows. Or turn the conflict into a row conflict (materialize it). Lock one shared row (<code>SELECT … FOR UPDATE</code> on the shift), or add a constraint.' },
    { trap: 'No retry loop', why: 'At RR and SERIALIZABLE, 40001 is a normal outcome when transactions overlap. Without a retry, users see HTTP 500 errors at the busiest moments.', fix: 'Retry the <b>whole</b> transaction, from BEGIN, a few times with random jitter. Retry only serialization_failure (40001) and deadlock_detected (40P01). Never retry arbitrary errors.' },
    { trap: 'Retrying inside the transaction', why: 'After 40001, Postgres has aborted the transaction. Every further statement fails with “current transaction is aborted”. So catching the exception inside a <code>@Transactional</code> method and retrying one statement cannot work.', fix: 'Put the retry <b>outside</b> the transaction boundary. The retry interceptor must wrap the transactional proxy.' },
    { trap: 'The RR snapshot starts at the first query, not at BEGIN', code: `BEGIN ISOLATION LEVEL REPEATABLE READ;\n-- (other transactions commit here: visible!)\nSELECT …;  -- snapshot taken now`, why: 'Other transactions can commit between BEGIN and your first statement. Their changes are visible to you.', fix: 'To pin the snapshot point, run a statement right after BEGIN. To share one exact snapshot between sessions, export and import it with <code>pg_export_snapshot()</code>.' },
    { trap: 'SERIALIZABLE on a replica, or mixed levels', why: 'SSI only protects transactions that all run at SERIALIZABLE. A READ COMMITTED writer can still create an anomaly that the serializable transactions never notice. Hot standbys (read-only replicas) don’t support SERIALIZABLE at all. There the strongest level is REPEATABLE READ.', fix: 'Run every transaction that touches the invariant at SERIALIZABLE. For reports on replicas, use REPEATABLE READ.' },
    { trap: 'Long serializable transactions', why: 'SSI keeps predicate locks and conflict data until every overlapping transaction finishes. One long transaction raises false-positive aborts for everyone. It can also exhaust <code>max_pred_locks_per_transaction</code>.', fix: 'Keep serializable transactions short. Mark read-only ones <code>READ ONLY</code>. Long reports can use <code>SERIALIZABLE READ ONLY DEFERRABLE</code>. It waits for a safe snapshot, then never fails.' }
  ],
  scenarios: [
    { title: 'On-call schedule: nobody on call on Saturday night',
      symptom: 'The rule: at least one doctor on call per shift. Two doctors requested leave at the same moment. Both requests were approved, and the shift was left empty.',
      diagnose: `-- each request ran:\nSELECT count(*) FROM shifts WHERE shift_id = 42 AND on_call;   -- 2, so I may leave\nUPDATE shifts SET on_call = false WHERE shift_id = 42 AND doctor = :me;`,
      cause: 'Classic <b>write skew</b>. Both transactions counted 2 doctors. They updated <i>different</i> rows, so no row lock conflicted. This happens at READ COMMITTED <i>and</i> REPEATABLE READ.',
      fix: 'Run the request at SERIALIZABLE and retry on 40001. Or lock the shift row first, so the two requests run one after the other.',
      fixCode: `BEGIN;\nSELECT 1 FROM shift_slots WHERE id = 42 FOR UPDATE;   -- one shared row to lock\nSELECT count(*) FROM shifts WHERE shift_id = 42 AND on_call;\nUPDATE shifts SET on_call = false WHERE shift_id = 42 AND doctor = :me;\nCOMMIT;` },
    { title: 'Flash sale oversold 340 units',
      symptom: 'Stock was 1,000, but orders show 1,340 sold. The code checked stock before writing.',
      diagnose: `-- Hibernate: load entity, check, set, flush\nitem = em.find(Item.class, id);\nif (item.getStock() > 0) item.setStock(item.getStock() - 1);\n-- UPDATE items SET stock = ? WHERE id = ?   (value computed in Java)`,
      cause: 'Lost updates at READ COMMITTED. Concurrent requests read the same stock. Each one wrote “stock − 1”, computed from that same stale value.',
      fix: 'Make the decrement atomic and conditional, then check the affected row count. Or add <code>@Version</code> for optimistic locking with retries.',
      fixCode: `@Modifying\n@Query("update Item i set i.stock = i.stock - 1 where i.id = :id and i.stock > 0")\nint decrement(@Param("id") long id);   // 0 rows = sold out` },
    { title: 'Moving to SERIALIZABLE: error rate jumps to 4%',
      symptom: 'After switching the payment service to SERIALIZABLE to fix a write-skew bug, 4% of requests fail with <code>could not serialize access due to read/write dependencies among transactions</code>.',
      diagnose: `-- count SQLSTATE 40001 in the application logs / metrics (log_line_prefix with %e shows it in the server log)\nEXPLAIN SELECT … ;   -- Seq Scan → relation-level SIReadLock`,
      cause: 'There was no retry. The queries also used sequential scans. A sequential scan takes a predicate lock on the whole table. So almost any concurrent write looked like a conflict.',
      fix: '<ul><li>Wrap the transaction in a retry loop: 3 to 5 attempts with jitter.</li><li>Add indexes, so reads take fine-grained tuple or page locks.</li><li>Keep transactions short.</li></ul>The failure rate dropped to 0.05%, and every retry succeeded.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does SHOW print, and how does this transaction actually behave?', code: `BEGIN ISOLATION LEVEL READ UNCOMMITTED;\nSHOW transaction_isolation;`, options: ['read uncommitted, and it can see uncommitted rows', 'read uncommitted, but it behaves exactly like READ COMMITTED', 'read committed', 'ERROR: unsupported isolation level'], answer: 1, explain: 'Postgres accepts the name and reports it. The implementation is READ COMMITTED. MVCC never lets a statement see another transaction’s uncommitted rows.' },
    { kind: 'concept', q: 'At REPEATABLE READ, T1 counts 2 on-call doctors, T2 inserts a third one and commits, then T1 counts again. What does T1 see?', options: ['3 (a phantom)', '2', 'T1 gets 40001', 'T1 waits for T2'], answer: 1, explain: 'T1 reads from the snapshot taken at its first query, so the new row is invisible: <b>2</b>. The SQL standard allows phantoms at RR. Postgres does not.' },
    { kind: 'concept', q: 'At REPEATABLE READ, both transactions read stock = 10. T1 updates it to 9 and commits. Then T2 runs <code>UPDATE items SET stock = 9 WHERE id = 1</code>. What happens to T2?', options: ['It overwrites with 9 (lost update)', 'It sees 9 and writes 8', 'ERROR: could not serialize access due to concurrent update', 'It waits forever'], answer: 2, explain: 'T2 tries to update a row that changed after T2’s snapshot was taken. At RR that fails with serialization_failure (<b>40001</b>), and T2 must retry. At READ COMMITTED, T2 would overwrite it (a lost update). So would MySQL’s REPEATABLE READ.' },
    { kind: 'concept', q: 'Write skew with the on-call doctors: at which levels can both transactions commit and leave nobody on call?', options: ['READ COMMITTED only', 'READ COMMITTED and REPEATABLE READ', 'All three levels', 'None: row locks prevent it'], answer: 1, explain: 'The two transactions update <i>different</i> rows, so no row lock conflicts. Snapshot isolation (RR) does not detect this pattern. Only <b>SERIALIZABLE</b> aborts one of them.' },
    { kind: 'predict', q: 'Inside a transaction, after <code>SELECT … FOR UPDATE</code> on one row of items, which lock rows on <code>items</code> appear in pg_locks?', code: `BEGIN;\nSELECT * FROM items WHERE id = 1 FOR UPDATE;\nSELECT locktype, mode, granted FROM pg_locks WHERE relation = 'items'::regclass;`, options: ['A tuple lock with mode ExclusiveLock', 'Only a relation-level RowShareLock', 'A relation-level AccessExclusiveLock', 'No rows'], answer: 1, explain: 'Postgres records row locks in the row’s header (xmax plus flag bits), not in the shared lock table. So pg_locks shows only <b>RowShareLock</b> on the table. A tuple lock appears briefly, and only while another session <i>waits</i> for the row.' },
    { kind: 'predict', q: 'At SERIALIZABLE, what SIReadLock does a sequential-scan count(*) on doctors take?', code: `BEGIN ISOLATION LEVEL SERIALIZABLE;\nSELECT count(*) FROM doctors WHERE on_call;\nSELECT locktype, relation::regclass, mode FROM pg_locks WHERE mode = 'SIReadLock';`, options: ['None: reads take no locks', 'One tuple lock per row read', 'One relation-level lock on doctors', 'A page lock per page'], answer: 2, explain: 'A sequential scan reads the whole table, so SSI records a <b>relation-level</b> predicate lock. Any concurrent write to the table then counts as a potential conflict. Index scans lock only the tuples and index pages they touch.' }
  ],
  interview: [
    { q: 'Which anomalies does each isolation level prevent in Postgres?', a: '<ul><li><b>READ COMMITTED</b>: no dirty reads. Non-repeatable reads, phantoms, lost updates (read-modify-write in the app) and write skew can all happen.</li><li><b>REPEATABLE READ</b> (snapshot isolation): also no non-repeatable reads and no phantoms. A second writer to the same row fails with 40001 and must retry, so no update is lost. (MySQL’s REPEATABLE READ lets that write overwrite instead.) Write skew can happen.</li><li><b>SERIALIZABLE</b> (SSI): no anomalies. One transaction fails with 40001 instead.</li></ul>', fu: 'How does this differ from the SQL standard table? (The standard allows phantoms at RR, but Postgres prevents them. Postgres has no real READ UNCOMMITTED.)', lvl: 'core' },
    { q: 'How does READ COMMITTED handle an UPDATE that finds its row locked by another transaction?', a: '<p>It waits. When the other transaction commits, Postgres re-reads the <b>latest</b> version of the row. It re-evaluates the WHERE clause on that version (a recheck called EvalPlanQual). If the row still matches, the update applies to that version. That is why <code>SET stock = stock - 1 WHERE stock &gt; 0</code> is safe. Writing a value computed in the application is not.</p>', fu: 'What surprising result can that re-check give? (Postgres re-checks only the rows it found at first. Rows that newly match the WHERE are missed.)', lvl: 'deep' },
    { q: 'Explain snapshot isolation and write skew with an example.', a: '<p>Each transaction sees one consistent snapshot. It fails only when it writes a row that a concurrent transaction also wrote. Write skew example: Alice and Bob are both on call. Each transaction checks “count ≥ 2”, then takes its doctor off call. They write different rows, so there is no write-write conflict. Both commit. The rule spans rows, so snapshot isolation can’t see the problem.</p>', lvl: 'core' },
    { q: 'How does SSI work in Postgres?', a: '<p>SERIALIZABLE runs on snapshot isolation. It also records reads as <b>SIReadLocks</b>: predicate locks on tuples, pages or whole tables that never block anyone. Suppose a write touches something a concurrent transaction read. Postgres records a read-write antidependency (“I wrote what you read”). A transaction with both an incoming and an outgoing dependency forms a “dangerous structure”. If the conditions for a cycle are met, Postgres aborts one transaction with 40001. Reads never block. False positives happen, so retries are required.</p>', fu: 'Why does a sequential scan increase false positives? (It locks the whole relation.)', lvl: 'deep' },
    { q: 'How do you implement retries for serialization failures in Spring?', a: '<p>The retry must wrap the transaction, so each attempt starts a new transaction. Put Spring Retry’s <code>@Retryable</code> on a method that calls the <code>@Transactional</code> method. (Spring Framework 7 also has a built-in <code>@Retryable</code>.) Or order the advice so retry is outermost. Retry on <code>ConcurrencyFailureException</code> and its subtypes. Spring translates SQLSTATE 40001 and 40P01 into these. Use 3 to 5 attempts with backoff and jitter. Trigger side effects (emails, Kafka sends) only after commit.</p>', lvl: 'core' },
    { q: 'Optimistic locking (@Version) vs SERIALIZABLE vs SELECT FOR UPDATE: when to use which?', a: '<ul><li><b>@Version</b> (optimistic locking): one entity, rare conflicts, long think time between read and write (HTTP round trips).</li><li><b>FOR UPDATE</b>: short critical sections where you know exactly which rows to lock. Callers wait in line. Two transactions that lock rows in different orders can deadlock.</li><li><b>SERIALIZABLE</b>: rules across many rows or ranges, where you can’t easily name the rows to lock. The cost is retries.</li></ul>', lvl: 'core' },
    { q: 'What is SERIALIZABLE READ ONLY DEFERRABLE?', a: '<p>A read-only serializable transaction that first waits for a “safe” snapshot: one that cannot take part in a serialization anomaly. After that it runs without SSI overhead and never fails with 40001. Good for long reports and pg_dump (<code>--serializable-deferrable</code>).</p>', lvl: 'deep' },
    { q: 'Why can’t a hot standby run SERIALIZABLE?', a: '<p>SSI must see what every concurrent transaction read. The primary doesn’t know what queries on a standby read. So standbys support up to REPEATABLE READ. Asking for SERIALIZABLE on a standby raises an error.</p>', lvl: 'deep' },
    { q: 'Does REPEATABLE READ make a long report consistent? What does it cost?', a: '<p>Yes. Every query in the transaction sees the same snapshot, so totals across tables add up. The cost: the snapshot holds back the xmin horizon (the oldest transaction any session may still need). VACUUM cannot remove dead rows newer than that point, so tables bloat during a long report. Run it on a replica, or keep it short.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Retry a SERIALIZABLE transaction (Spring Retry)', lang: 'java', code: `@Service
public class LeaveService {
  private final LeaveTx tx;   // separate bean, so retry wraps the transactional proxy

  @Retryable(retryFor = ConcurrencyFailureException.class,    // 40001 / 40P01 after translation
             maxAttempts = 5, backoff = @Backoff(delay = 20, multiplier = 2, random = true))
  public void requestLeave(long shiftId, String doctor) { tx.requestLeave(shiftId, doctor); }
}

@Service
class LeaveTx {
  @Transactional(isolation = Isolation.SERIALIZABLE)
  public void requestLeave(long shiftId, String doctor) {
    int onCall = repo.countOnCall(shiftId);
    if (onCall < 2) throw new BusinessException("last doctor on call");
    repo.goOffCall(shiftId, doctor);
  }
}`, note: 'Each attempt is a fresh transaction. Don’t send emails or events inside it. Publish them after commit, for example with <code>@TransactionalEventListener</code>.' },
    { title: 'Plain JDBC retry loop', lang: 'java', code: `for (int attempt = 1; ; attempt++) {
  try (Connection c = ds.getConnection()) {
    c.setAutoCommit(false);
    c.setTransactionIsolation(Connection.TRANSACTION_SERIALIZABLE);
    doWork(c);
    c.commit();
    return;
  } catch (SQLException e) {
    boolean retryable = "40001".equals(e.getSQLState()) || "40P01".equals(e.getSQLState());
    if (!retryable || attempt == 5) throw e;
    Thread.sleep(ThreadLocalRandom.current().nextLong(10, 20L << attempt));   // jittered backoff
  }
}`, note: 'Closing the connection without a commit returns it to HikariCP. The pool rolls back the aborted transaction. The error can also come from <code>commit()</code> itself.' }
  ]
});
