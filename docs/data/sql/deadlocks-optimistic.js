IA.register({
  track: 'sql',
  slug: 'deadlocks-optimistic',
  title: 'Deadlocks, optimistic & pessimistic locking',
  tagline: 'A deadlock is a <b>cycle of transactions, each waiting for the next</b> (a cycle in the wait-for graph). Postgres detects it after <code>deadlock_timeout</code> and aborts one transaction. A consistent lock order prevents it. Retrying the whole transaction survives it. A <b>version column</b> often avoids row locks altogether.',
  tldr: {
    problem: 'Under load you see sporadic <code>ERROR: deadlock detected</code>. Some updates vanish without any error (lost updates). Pessimistic locks hold database connections while a user sits on a form.',
    model: 'T1 holds row A and waits for row B. T2 holds B and waits for A. After <code>deadlock_timeout</code> (default 1 s), the waiting backend (the server process for that connection) checks who waits for whom. It finds the cycle and aborts its own transaction with error code (SQLSTATE) deadlock_detected (<code>40P01</code>). The other transaction proceeds.',
    hook: '“Two transfers in opposite directions deadlock 30 times a day.” Lock the accounts in id order, and a cycle can no longer form.',
    facts: [
      { v: '1 s', l: 'default <code>deadlock_timeout</code>: how long a backend waits on a lock before it runs the costly cycle check' },
      { v: '40P01 / 40001', l: 'deadlock_detected and serialization_failure. Both mean “retry the whole transaction”' },
      { v: 'UPDATE 0', l: 'what a version-checked UPDATE reports when someone else saved first. The Jakarta Persistence API (JPA) throws on it' }
    ]
  },
  intro: {
    what: 'A <b>deadlock</b> happens when two transactions each hold a lock the other needs. Both would wait forever. Postgres notices the cycle and cancels one of them. A separate problem is two users overwriting each other’s changes. There are two ways to stop that. <b>Pessimistic</b> locking locks the row while you work on it. <b>Optimistic</b> locking takes no lock and checks at save time that nobody changed the row.',
    analogy: { icon: '🚗', title: 'Two cars on a narrow bridge', text: 'Each car has driven half-way and needs the other to back up. Nobody moves until someone (Postgres) tells one car to reverse. The prevention is a rule: the car from the north always goes first. Optimistic locking is like editing a shared document offline. When you save, you get “this file changed since you opened it”.' },
    steps: [
      { t: 'Locks pile up one statement at a time', d: 'Each UPDATE locks the rows it changes. The transaction keeps every lock until COMMIT or ROLLBACK.' },
      { t: 'Opposite order can form a cycle', d: 'T1 updates row 1, then row 2. T2 updates row 2, then row 1. If their statements interleave, each waits for the other.', code: "-- T1: UPDATE accounts ... WHERE id = 1;  then id = 2\n-- T2: UPDATE accounts ... WHERE id = 2;  then id = 1" },
      { t: 'Postgres breaks the cycle', d: 'After 1 s of waiting, a backend looks for a cycle. If it finds one, it aborts its own transaction with “deadlock detected”. Your code should retry that transaction.' },
      { t: 'Optimistic: a version column', d: 'Add a <code>version int</code> column. Every update says “only if the version is still the one I read” and increments it. If 0 rows are updated, someone else saved first.', code: 'UPDATE product SET stock = 7, version = version + 1\nWHERE id = 7 AND version = 7;' }
    ],
    terms: [
      ['deadlock', 'Two or more transactions waiting for each other in a cycle.'],
      ['wait-for graph', 'A map of which transaction waits for which. A deadlock is a cycle in it.'],
      ['deadlock_timeout', 'How long a backend waits on a lock before it checks for a cycle (default 1 s).'],
      ['pessimistic lock', 'Lock the row first (SELECT … FOR UPDATE), then change it.'],
      ['optimistic lock', 'Take no lock. At write time, a version check detects that someone else changed the row.'],
      ['lost update', 'Two read-modify-write cycles overlap. The second write silently overwrites the first.']
    ]
  },
  visual: {
    title: 'Watch a deadlock form and get broken',
    caption: 'A solid arrow means a transaction holds a row lock. A dashed arrow means it waits for one. Compare opposite lock order, the same with an app retry, and a consistent lock order.'
  },
  extras: [
    { id: 'deadlocks-optimistic-occ', title: 'Lost update vs optimistic vs pessimistic', label: 'Optimistic vs pessimistic', caption: 'Two clerks sell the same product at the same time. Two of the three strategies end with the correct stock.' }
  ],
  playground: {
    setup: `
CREATE TABLE accounts (id int PRIMARY KEY, owner text NOT NULL, bal numeric NOT NULL CHECK (bal >= 0));
CREATE TABLE product (id int PRIMARY KEY, name text NOT NULL, stock int NOT NULL, version int NOT NULL DEFAULT 0);
INSERT INTO accounts VALUES (1,'asha',500),(2,'ben',300),(3,'chen',100);
INSERT INTO product VALUES (7,'kettle',10,7);`,
    presets: [
      { label: 'Optimistic save', sql: `-- Alice read version 7; she saves:\nUPDATE product SET stock = 7, version = version + 1\nWHERE id = 7 AND version = 7\nRETURNING *;\n-- Bob also read version 7; he saves:\nUPDATE product SET stock = 8, version = version + 1\nWHERE id = 7 AND version = 7\nRETURNING *;`, note: 'The second UPDATE returns 0 rows. Optimistic locking rests on that count: JPA checks it and throws <code>OptimisticLockException</code>.' },
      { label: 'Atomic update (no explicit lock)', sql: `UPDATE product SET stock = stock - 3 WHERE id = 7 AND stock >= 3 RETURNING stock;\nUPDATE product SET stock = stock - 2 WHERE id = 7 AND stock >= 2 RETURNING stock;`, note: 'For a single row, doing the arithmetic in SQL prevents lost updates without explicit locks. If two run at once, the second waits for the row lock, then re-reads the committed row.' },
      { label: 'Lock in a consistent order', sql: `BEGIN;\n-- transfer 2 → 1: lock BOTH rows first, lowest id first\nSELECT id, bal FROM accounts WHERE id IN (2, 1) ORDER BY id FOR UPDATE;\nUPDATE accounts SET bal = bal - 50 WHERE id = 2;\nUPDATE accounts SET bal = bal + 50 WHERE id = 1;\nSELECT id, bal FROM accounts ORDER BY id;\nCOMMIT;`, note: 'With <code>ORDER BY id FOR UPDATE</code> every transfer takes its locks in the same order, so no cycle can form.' },
      { label: 'What I’m waiting on', sql: `BEGIN;\nUPDATE accounts SET bal = bal + 1 WHERE id = 1;\nSELECT locktype, transactionid, mode, granted\nFROM pg_locks WHERE pid = pg_backend_pid() AND locktype IN ('transactionid','virtualxid');\nROLLBACK;`, note: 'Each writer holds an ExclusiveLock on its own transaction id. A blocked writer requests a <b>ShareLock on the other writer’s transaction id</b> and waits. Deadlock reports print exactly this lock.' },
      { label: 'Timeouts', sql: `SELECT name, setting, unit FROM pg_settings\nWHERE name IN ('deadlock_timeout','lock_timeout','log_lock_waits')\nORDER BY name;`, note: '<code>log_lock_waits = on</code> logs every lock wait longer than <code>deadlock_timeout</code>. It costs little and shows near misses. It is on by default from PG19.' }
    ]
  },
  gotchas: [
    { trap: 'Retrying only the failed statement', why: 'After deadlock_detected (40P01), Postgres has aborted the whole transaction. Every later statement fails with “current transaction is aborted”. Your earlier reads may also be stale.', fix: 'Retry the <b>entire</b> transaction from the start. Add a small random back-off and cap the number of attempts.' },
    { trap: 'Lowering deadlock_timeout to “detect faster”', why: 'The check runs for every lock wait that outlasts the timeout. It briefly locks the whole lock manager. A low value turns ordinary short waits into CPU spikes.', fix: '<ul><li>Keep it around 1 s.</li><li>Fix the lock order instead.</li><li>Raise it if many waits legitimately last longer.</li></ul>' },
    { trap: 'Hidden lock order: batch UPDATE without ORDER BY', code: `UPDATE stock SET qty = qty - 1\nWHERE sku = ANY($1);  -- row order depends on the plan`, why: 'A multi-row UPDATE locks rows in whatever order its scan returns them. Two batches with overlapping SKUs (stock-keeping units) can lock them in opposite orders and deadlock.', fix: 'First lock the rows in a defined order with <code>SELECT … WHERE sku = ANY($1) ORDER BY sku FOR UPDATE</code>. Then run the update.' },
    { trap: 'Deadlocks through foreign keys and unique indexes', why: 'Inserting a child row takes a KEY SHARE lock on its parent row (the foreign key check). Two inserts of the same unique key also wait for each other. So a cycle can involve rows your SQL never named.', fix: 'Read the server log. For every process in the cycle, it prints the query and the lock it waited for.' },
    { trap: '@Version without retry = errors for users', why: 'Optimistic locking only <i>detects</i> a conflict; it doesn’t prevent one. On a heavily contended row, such as a hot counter, most writes fail.', fix: 'Retry automatically when a program, not a person, made the update. For hot rows, use an atomic SQL update or a pessimistic lock.' },
    { trap: 'PESSIMISTIC_WRITE across user think time', why: 'Holding FOR UPDATE while a person edits a form keeps a database connection busy for minutes. It also blocks every other writer, including child-row inserts.', fix: 'Use pessimistic locks only inside short, server-side transactions. Across HTTP requests, use <code>@Version</code> or ETags (entity tags: version stamps in HTTP headers).' }
  ],
  scenarios: [
    { title: '“deadlock detected” 40 times an hour after launching P2P transfers',
      symptom: 'Some peer-to-peer (P2P) transfers fail with HTTP 500 errors. Only two users paying each other at the same moment are affected.',
      diagnose: `-- postgresql.log\n-- ERROR: deadlock detected\n-- DETAIL: Process 4711 waits for ShareLock on transaction 9001; blocked by process 4712.\n--         Process 4712 waits for ShareLock on transaction 9000; blocked by process 4711.\nSELECT deadlocks FROM pg_stat_database WHERE datname = current_database();`,
      cause: 'The service debited the sender first, then credited the receiver. A→B and B→A in parallel lock the same two rows in opposite orders.',
      fix: 'Lock both rows in id order first, then apply both changes. Keep a retry on deadlock_detected (40P01) as a safety net.',
      fixCode: `SELECT id FROM accounts WHERE id IN (:from, :to) ORDER BY id FOR UPDATE;\nUPDATE accounts SET bal = bal - :amt WHERE id = :from;\nUPDATE accounts SET bal = bal + :amt WHERE id = :to;` },
    { title: 'Inventory drifts: warehouse counts never match the DB',
      symptom: 'Recorded stock creeps above the real count. No errors in the logs.',
      diagnose: `-- code review: read-modify-write in Java\nProduct p = repo.findById(id);  p.setStock(p.getStock() - qty);  repo.save(p);`,
      cause: 'Two concurrent orders read the same stock value. Each wrote back its own result, so one decrement vanished (a lost update). The table had no version column, and the code took no lock.',
      fix: 'Add <code>@Version</code> plus a retry. Or replace the read-modify-write with an atomic SQL decrement that also refuses to go below zero.',
      fixCode: `UPDATE product SET stock = stock - :qty\nWHERE id = :id AND stock >= :qty;   -- 0 rows → out of stock` },
    { title: 'Optimistic lock storm on a “views” counter',
      symptom: 'After adding @Version to <code>Article</code>, 70% of view-count increments fail at peak with ObjectOptimistic<wbr>LockingFailureException.',
      diagnose: `SELECT calls, mean_exec_time, query FROM pg_stat_statements\nWHERE query LIKE 'update article%' ORDER BY calls DESC;`,
      cause: 'Optimistic locking works worst on a hot row with many writers per second. Nearly every writer loses the race, retries, and loses again.',
      fix: 'Move the counter out of the versioned entity and increment it atomically in SQL. Or buffer increments and flush them in batches.',
      fixCode: `@Modifying @Query("update Article a set a.views = a.views + 1 where a.id = :id")\nint incrementViews(@Param("id") long id);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Alice has already saved with version 7. Then Bob runs this. How many rows come back?', code: `UPDATE product SET stock = 7, version = version + 1 WHERE id = 7 AND version = 7;\nUPDATE product SET stock = 8, version = version + 1 WHERE id = 7 AND version = 7 RETURNING *;`, options: ['0', '1', '2', 'Error: deadlock'], answer: 0, explain: 'The first statement moved the version to 8. Bob’s <code>AND version = 7</code> now matches nothing, so <b>0 rows</b> come back. JPA turns that count into <code>OptimisticLockException</code>.' },
    { kind: 'predict', q: 'Final stock?', code: `UPDATE product SET stock = stock - 3 WHERE id = 7 AND stock >= 3;\nUPDATE product SET stock = stock - 9 WHERE id = 7 AND stock >= 9;\nSELECT stock FROM product WHERE id = 7;`, options: ['-2', '1', '7', '10'], answer: 2, explain: '10 − 3 = 7. The second UPDATE needs stock ≥ 9, so it matches 0 rows. Stock stays at <b>7</b>. The <code>stock >= n</code> condition is what prevents overselling.' },
    { kind: 'concept', q: 'T1 locks A and waits for B. T2 locks B and then requests A. deadlock_timeout is 1 s. Which transaction normally gets the error?', options: ['Always the younger transaction', 'Always the one that did less work', 'The waiting backend whose timer fires and finds the cycle', 'Both are rolled back'], answer: 2, explain: 'Postgres doesn’t pick a victim by age or cost. The backend whose <code>deadlock_timeout</code> expires while the cycle exists runs the check. It then aborts <b>its own</b> transaction.' },
    { kind: 'concept', q: 'Which change makes a two-row transfer deadlock-free?', options: ['SERIALIZABLE isolation', 'Lower deadlock_timeout', 'Lock both rows in ascending id order first', 'Add a version column'], answer: 2, explain: 'If every transaction locks in the same global order, a cycle can’t form. SERIALIZABLE adds a different failure, serialization_failure (40001). A version column doesn’t stop the row locks that the UPDATEs take.' },
    { kind: 'concept', q: 'Which approach fits an admin form that users keep open for 5 minutes?', options: ['PESSIMISTIC_WRITE during the edit', 'Optimistic @Version + “changed by someone else” message', 'SERIALIZABLE transaction around the form', 'Advisory lock per user'], answer: 1, explain: 'Long think time plus low contention means <b>optimistic</b> locking. A pessimistic lock would hold a connection and block other writers for minutes.' },
    { kind: 'concept', q: 'Your retry handler catches a deadlock. What should it re-run?', options: ['Only the failed statement', 'The whole transaction, after a short random back-off', 'Nothing: Postgres already retried', 'The failed statement with NOWAIT'], answer: 1, explain: 'Postgres has aborted the transaction, and its earlier reads may be stale. Re-run <b>the whole unit of work</b>. Add a random delay (jitter) so the two transactions don’t collide again.' }
  ],
  interview: [
    { q: 'How does Postgres detect deadlocks?', a: '<p>Lazily. A backend first waits for <code>deadlock_timeout</code>. Then it builds the wait-for graph and looks for a cycle that includes itself. If the cycle only comes from wait-queue order (soft edges), Postgres may fix it by reordering the queue. Otherwise the backend aborts its own transaction with deadlock_detected (40P01). Checking only after a timeout keeps short waits, the common case, cheap.</p>', fu: 'Can a deadlock involve advisory locks (locks your app takes on its own numbers)? (Yes. They are heavyweight locks in the same graph.)', lvl: 'deep' },
    { q: 'How do you prevent deadlocks in application code?', a: '<ul><li>Take locks in one consistent global order: sort ids, and lock parents before children.</li><li>Lock everything up front with one <code>SELECT … ORDER BY id FOR UPDATE</code>.</li><li>Keep transactions short.</li><li>Avoid unordered bulk updates.</li><li>Always retry deadlock_detected (40P01). Some cycles, through foreign keys or unique checks, are hard to rule out.</li></ul>', lvl: 'core' },
    { q: 'Optimistic vs pessimistic locking: when do you use each?', a: '<p><b>Optimistic</b> locking (a version column) fits low contention, long think time and stateless HTTP (ETags with If-Match). It takes no database locks, so conflicts turn into retries or user messages.</p><p><b>Pessimistic</b> locking (FOR UPDATE) fits high contention on a few rows and short server-side transactions. It also fits when a retry is expensive or has side effects.</p><p>For simple counters, an atomic SQL update beats both.</p>', lvl: 'core' },
    { q: 'How does JPA @Version work, exactly?', a: '<p>Hibernate adds <code>AND version = ?</code> to every UPDATE and DELETE. It also sets <code>version = version + 1</code>. If the JDBC update count is 0, it throws <code>Optimistic<wbr>LockException</code> (Hibernate: Stale<wbr>ObjectState<wbr>Exception). Spring translates that to <code>ObjectOptimistic<wbr>LockingFailureException</code>. Timestamp versions exist, but integers are safer.</p>', fu: 'What does LockModeType.<wbr>OPTIMISTIC_<wbr>FORCE_<wbr>INCREMENT do? (It bumps the version even if the entity didn’t change. Use it on aggregate roots.)', lvl: 'core' },
    { q: 'Do you get lost updates in READ COMMITTED with a plain UPDATE … SET x = x + 1?', a: '<p>No. A single-row UPDATE that computes from the current value first waits for the row lock. Then it re-evaluates on the newest committed version of the row. Lost updates come from code that reads in the app and writes back a value computed from that stale read.</p>', lvl: 'core' },
    { q: 'What SQL does a JPA PESSIMISTIC_WRITE lock run in Postgres, and how do you add a timeout?', a: '<p>It runs <code>SELECT … FOR UPDATE</code>. The hint <code>jakarta.persistence.lock.timeout</code> controls waiting. A value of 0 gives NOWAIT, and -2 gives SKIP LOCKED (Hibernate). Hibernate 7.1+ applies other values with <code>SET LOCAL lock_timeout</code>. Older versions ignore them on Postgres, so set <code>lock_timeout</code> yourself. On timeout, JPA throws PessimisticLockException or LockTimeoutException. Spring translates them to CannotAcquireLockException.</p>', lvl: 'deep' },
    { q: 'Design a retry policy for transactional work.', a: '<ul><li>Retry on deadlock_detected (40P01), serialization_failure (40001) and optimistic-lock failures.</li><li>Never retry on constraint violations. They fail the same way again.</li><li>Re-run the whole transaction with exponential back-off plus jitter, capped at 3–5 attempts.</li><li>Make the work safe to repeat (idempotent): no emails or HTTP calls inside the transaction. Use an outbox table.</li><li>Put the retry <i>outside</i> <code>@Transactional</code>. Otherwise each retry runs inside the already-aborted transaction.</li></ul>', lvl: 'deep' },
    { q: 'Can a single UPDATE statement deadlock with another single UPDATE?', a: '<p>Yes. Two multi-row UPDATEs can lock overlapping rows in different orders. That happens when they use different plans, or when the rows sit in a different physical order. Pre-lock rows in sorted order, or keep batches disjoint.</p>', lvl: 'deep' },
    { q: 'How do you monitor deadlocks in production?', a: '<ul><li><code>pg_stat_database.deadlocks</code> as a counter metric.</li><li>The server log, with full details of every process in the cycle.</li><li><code>log_lock_waits = on</code> to log near misses.</li><li>Application metrics for retries, broken down by SQLSTATE.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring Retry outside the transaction', lang: 'java', code: `@Service
class TransferFacade {
    private final TransferService tx;

    @Retryable(retryFor = { CannotAcquireLockException.class,          // 40P01, lock timeouts
                            PessimisticLockingFailureException.class,
                            ObjectOptimisticLockingFailureException.class },
               maxAttempts = 4,
               backoff = @Backoff(delay = 30, multiplier = 2, random = true))
    public void transfer(long from, long to, BigDecimal amt) {
        tx.transfer(from, to, amt);   // @Transactional lives on TransferService
    }
}`, note: 'Proxy order matters. @Retryable must wrap @Transactional, so each attempt runs in a fresh transaction.' },
    { title: 'Ordered pessimistic locking in JPA', lang: 'java', code: `@Lock(LockModeType.PESSIMISTIC_WRITE)
@QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "2000"))
@Query("select a from Account a where a.id in :ids order by a.id")
List<Account> lockInOrder(@Param("ids") Collection<Long> ids);

@Transactional
public void transfer(long from, long to, BigDecimal amt) {
    var byId = lockInOrder(List.of(from, to)).stream()
        .collect(toMap(Account::getId, a -> a));
    byId.get(from).debit(amt);
    byId.get(to).credit(amt);
}` },
    { title: 'Optimistic entity', lang: 'java', code: `@Entity
class Product {
    @Id Long id;
    int stock;
    @Version int version;     // Hibernate: ... WHERE id = ? AND version = ?
}` }
  ]
});
