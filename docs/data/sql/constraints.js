IA.register({
  track: 'sql',
  slug: 'constraints',
  title: 'Constraints, deferrable & exclusion',
  tagline: 'Constraints are rules the database enforces for <b>every</b> writer, every time, even when requests run concurrently. Postgres has six: PRIMARY KEY, UNIQUE, FOREIGN KEY, CHECK, NOT NULL and EXCLUDE. Your Java validation is a hint. Constraints are the law.',
  tldr: {
    problem: 'Duplicate users from a double-click. Orphaned order items. Negative stock. Double-booked rooms. Each is a race condition or a bypass that checks in application code can’t stop.',
    model: 'Postgres checks each constraint when a row is written. A deferred constraint waits until the end of the statement or until COMMIT. UNIQUE, PRIMARY KEY (PK) and EXCLUDE each use an index, which also makes concurrent inserts of the same key wait for each other. A FOREIGN KEY (FK) is a built-in trigger that looks up the other table.',
    hook: '“We check if the email exists before inserting. How did we get two?” Two requests ran the check at the same moment, and both saw no row. Only a UNIQUE index closes that race.',
    facts: [
      { v: 'no auto index', l: 'Postgres indexes the referenced key (PK or UNIQUE) but <b>not</b> the referencing FK column. Index it yourself' },
      { v: 'NOT VALID', l: 'adds a CHECK or FK without scanning old rows. A later <code>VALIDATE CONSTRAINT</code> takes a weaker lock' },
      { v: 'EXCLUDE', l: 'extends UNIQUE to any operator: “no two bookings of the same room may overlap”' }
    ]
  },
  intro: {
    what: 'A <b>constraint</b> is a rule attached to a table. The database refuses any INSERT, UPDATE or DELETE that would break it, whichever program sent it. Typical rules: each id is unique, every order points at a real customer, a price is never negative.',
    analogy: { icon: '🚧', title: 'Guard rails, not road signs', text: 'A road sign (validation in your app) asks drivers to behave. A guard rail (a constraint) physically stops the car. It stops drivers who never saw the sign too: a script, a second service, or two requests at the same instant.' },
    steps: [
      { t: 'Identity: PRIMARY KEY and UNIQUE', d: 'No two rows may have the same key.', code: 'CREATE TABLE users (\n  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  email text NOT NULL UNIQUE\n);' },
      { t: 'Relationships: FOREIGN KEY', d: 'A child row must point at an existing parent row. You choose what happens when someone deletes the parent.', code: 'customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE RESTRICT' },
      { t: 'Business rules: CHECK', d: 'Any true/false expression over the row’s own columns.', code: 'price numeric(10,2) CHECK (price >= 0)' },
      { t: 'Try to break it', d: 'The database returns an error and changes nothing.', code: "INSERT INTO users (email) VALUES ('a@x.io'), ('a@x.io');\n-- ERROR: duplicate key value violates unique constraint" }
    ],
    terms: [
      ['PRIMARY KEY', 'The row’s identifier: unique and NOT NULL. One per table.'],
      ['UNIQUE', 'No duplicate values. NULLs don’t count as duplicates, unless you declare NULLS NOT DISTINCT (PG15+).'],
      ['FOREIGN KEY', 'Column(s) whose values must match a key in another table.'],
      ['CHECK', 'A condition that no row may make false.'],
      ['CASCADE', 'An FK action: deleting a parent also deletes its children.'],
      ['deferrable', 'A constraint that can be checked at COMMIT instead of after each statement.']
    ]
  },
  visual: {
    title: 'What a DELETE does through foreign keys',
    caption: 'Choose the ON DELETE action for each foreign key, then press Play to delete one customer. CASCADE deletes the children, level by level. RESTRICT and NO ACTION abort the whole statement.'
  },
  extras: [
    { id: 'constraints-exclusion', title: 'Exclusion constraint: no double booking', label: 'No overlap', caption: 'Pick a booking to insert. The constraint rejects a booking for the same room with an overlapping time range, even when two inserts run at once.' }
  ],
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers(id) ON DELETE CASCADE,
  amount numeric(10,2) NOT NULL CHECK (amount > 0));
CREATE TABLE order_items (id int PRIMARY KEY, order_id int NOT NULL REFERENCES orders(id) ON DELETE CASCADE, sku text NOT NULL, qty int NOT NULL CHECK (qty > 0));
CREATE INDEX ON orders (customer_id); CREATE INDEX ON order_items (order_id);
INSERT INTO customers VALUES (1,'asha@x.io','Asha'),(2,'ben@x.io','Ben'),(3,'chen@x.io','Chen');
INSERT INTO orders VALUES (101,1,250),(102,1,80),(103,2,40),(104,3,99);
INSERT INTO order_items VALUES (1,101,'TEA',2),(2,101,'MUG',1),(3,102,'POT',1),(4,103,'TEA',1),(5,104,'CUP',4);
CREATE TABLE seats (id int PRIMARY KEY, pos int UNIQUE DEFERRABLE INITIALLY DEFERRED);
INSERT INTO seats VALUES (1,1),(2,2),(3,3);
-- browser build has no btree_gist, so room equality uses a one-element int range
CREATE TABLE bookings (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY, room int NOT NULL, during tstzrange NOT NULL,
  EXCLUDE USING gist (int4range(room, room, '[]') WITH =, during WITH &&));
INSERT INTO bookings (room, during) VALUES (1,'[2026-03-02 09:00Z,2026-03-02 10:30Z)'),(2,'[2026-03-02 10:00Z,2026-03-02 12:00Z)');`,
    presets: [
      { label: 'CASCADE ripple', sql: `DELETE FROM customers WHERE id = 1;\nSELECT (SELECT count(*) FROM orders) AS orders_left, (SELECT count(*) FROM order_items) AS items_left;`, note: 'One DELETE removed 1 customer, 2 orders and 3 items.' },
      { label: 'CHECK + NOT VALID', sql: `-- legacy rows break the new rule\nALTER TABLE order_items DROP CONSTRAINT order_items_qty_check;\nUPDATE order_items SET qty = 0 WHERE id = 5;\nALTER TABLE order_items ADD CONSTRAINT qty_max CHECK (qty BETWEEN 1 AND 100) NOT VALID;   -- ok: old rows not checked\nINSERT INTO order_items VALUES (6, 103, 'MUG', 0);                                       -- rejected: new rows are`, note: 'NOT VALID enforces the rule on new writes at once. Fix the old row, then run <code>ALTER TABLE order_items VALIDATE CONSTRAINT qty_max;</code>' },
      { label: 'Deferred UNIQUE swap', sql: `BEGIN;\nUPDATE seats SET pos = pos + 1;          -- 1→2 collides mid-statement if not deferrable\nUPDATE seats SET pos = 1 WHERE id = 3;   -- wrap the last one around\nCOMMIT;\nSELECT * FROM seats ORDER BY id;`, note: 'The unique check waits until COMMIT, so temporary duplicates are allowed inside the transaction.' },
      { label: 'Immediate UNIQUE', sql: `CREATE TABLE seats2 (id int PRIMARY KEY, pos int UNIQUE);\nINSERT INTO seats2 VALUES (1,1),(2,2),(3,3);\nUPDATE seats2 SET pos = 4 - pos;    -- reversing order: 1↔3`, note: 'Postgres checks a non-deferrable UNIQUE row by row. Whether a swap fails depends on the order it updates the rows. Declare the constraint DEFERRABLE.' },
      { label: 'Exclusion: overlap', sql: `INSERT INTO bookings (room, during) VALUES (1, '[2026-03-02 10:30Z, 2026-03-02 11:00Z)');  -- touches: ok\nINSERT INTO bookings (room, during) VALUES (2, '[2026-03-02 11:30Z, 2026-03-02 13:00Z)');  -- overlaps: error`, note: 'Half-open ranges <code>[)</code> include the start but not the end, so back-to-back bookings are legal.' },
      { label: 'Find unindexed FKs', sql: `SELECT c.conrelid::regclass AS tbl, a.attname AS fk_col,\n       EXISTS (SELECT 1 FROM pg_index i WHERE i.indrelid = c.conrelid AND i.indkey[0] = c.conkey[1]) AS has_index\nFROM pg_constraint c\nJOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]\nWHERE c.contype = 'f' ORDER BY 1;`, note: 'This checks only the first FK column. That is enough for single-column FKs.' }
    ]
  },
  gotchas: [
    { trap: 'Foreign key columns are not indexed automatically', code: `DELETE FROM customers WHERE id = 1;   -- seq scan of orders for EVERY deleted customer`, why: 'Each delete of a parent, or update of its key, looks up matching rows in the child table. Without an index, that lookup reads the whole child table (a sequential scan), once per parent row, while holding locks.', fix: 'Run <code>CREATE INDEX CONCURRENTLY ON orders (customer_id);</code> for every FK whose parent rows get deleted or updated.' },
    { trap: 'CASCADE deletes far more than you think', why: 'A chain of ON DELETE CASCADE can wipe a whole subtree (customer → orders → items → shipments → events) in one statement. That statement holds locks for a long time and writes a large volume of write-ahead log (WAL).', fix: '<ul><li>Use CASCADE for true ownership (order → order_items).</li><li>Use RESTRICT for references to things with their own lifecycle.</li><li>Soft-delete parents that have history.</li></ul>' },
    { trap: 'Adding a constraint locks and scans the table', code: `ALTER TABLE orders ADD CONSTRAINT amount_pos CHECK (amount > 0);   -- full scan under ACCESS EXCLUSIVE`, why: 'Postgres checks every existing row, which takes as long as a full table scan. During that scan, writes are blocked. For a CHECK, reads are blocked too.', fix: '<ul><li>Set a short <code>lock_timeout</code> first.</li><li>Run <code>ADD CONSTRAINT … NOT VALID</code>, which is instant.</li><li>Run <code>VALIDATE CONSTRAINT</code>. It takes only a SHARE UPDATE EXCLUSIVE lock (plus ROW SHARE on the referenced table for an FK), which doesn’t block normal reads or writes.</li></ul>' },
    { trap: 'UNIQUE is checked per row, not per statement', code: `UPDATE seats SET pos = pos + 1;   -- may fail on a temporary duplicate`, why: 'Postgres checks a non-deferrable unique constraint as it updates each row. The result depends on the physical order in which rows get updated.', fix: 'Declare the constraint <code>DEFERRABLE</code> (optionally <code>INITIALLY DEFERRED</code>), or run <code>SET CONSTRAINTS … DEFERRED</code> in the transaction. Catch: <code>ON CONFLICT</code> can’t use a deferrable unique constraint as its arbiter (the constraint that decides what counts as a conflict).' },
    { trap: 'CHECK can’t look at other rows or tables', code: `CHECK (amount <= (SELECT credit FROM customers ...))   -- not allowed`, why: 'A CHECK must be a fixed condition on the current row. Postgres rejects subqueries. If you hide one in a function, the constraint isn’t rechecked when the other table changes, so it silently becomes wrong.', fix: 'Use an FK, an exclusion constraint, a trigger that takes the right locks, or SERIALIZABLE transactions.' },
    { trap: 'RESTRICT vs NO ACTION are almost the same', why: 'Both fail if children exist. NO ACTION (the default) checks at the end of the statement, and you can defer it to COMMIT. RESTRICT checks immediately and can’t be deferred.', fix: 'Keep NO ACTION unless you specifically want to forbid deferral. Know which one your ORM (object-relational mapper) generates.' },
    { trap: 'Exclusion with “=” needs btree_gist', why: 'An exclusion constraint on ranges uses a GiST (Generalized Search Tree) index. GiST has no built-in operator class (the set of operators an index type supports for a data type) for <code>int = int</code> or <code>text = text</code>.', fix: 'Run <code>CREATE EXTENSION btree_gist;</code>, then <code>EXCLUDE USING gist (room_id WITH =, during WITH &amp;&amp;)</code>.' }
  ],
  scenarios: [
    { title: 'Deleting one tenant took the site down for 6 minutes',
      symptom: 'A support script deleted one tenant. Every request that touched orders blocked, then timed out.',
      diagnose: `SELECT relname, seq_scan, idx_scan FROM pg_stat_user_tables WHERE relname IN ('orders','order_items');\n-- seq_scan jumps during the delete`,
      cause: 'An ON DELETE CASCADE chain ran through tables with unindexed FK columns. Each deleted parent caused a full scan of the child table, while the delete held row locks.',
      fix: '<ul><li>Index all FK columns.</li><li>Delete in batches.</li><li>Prefer soft deletes for tenants.</li></ul>',
      fixCode: `CREATE INDEX CONCURRENTLY ON orders (tenant_id);\nCREATE INDEX CONCURRENTLY ON order_items (order_id);` },
    { title: 'Migration blocked all writes during deploy',
      symptom: '<code>ALTER TABLE payments ADD CONSTRAINT … FOREIGN KEY</code> waited behind a long transaction. Every later query on the table then waited behind the ALTER.',
      diagnose: `SELECT pid, wait_event_type, wait_event, left(query,60)\nFROM pg_stat_activity WHERE wait_event_type = 'Lock';`,
      cause: 'Adding a validated FK scans the table under a lock that blocks writes. While the ALTER waits for that lock, every query that arrives after it waits in the lock queue too.',
      fix: 'Set a short <code>lock_timeout</code> and add the FK as NOT VALID. Then run VALIDATE as a separate step.',
      fixCode: `SET lock_timeout = '3s';\nALTER TABLE payments ADD CONSTRAINT payments_order_fk\n  FOREIGN KEY (order_id) REFERENCES orders(id) NOT VALID;\nALTER TABLE payments VALIDATE CONSTRAINT payments_order_fk;` },
    { title: 'Two guests booked the same room',
      symptom: 'Overlapping bookings exist, although the service checks availability first.',
      diagnose: `SELECT a.id, b.id FROM bookings a JOIN bookings b\n  ON a.room = b.room AND a.id < b.id AND a.during && b.during;`,
      cause: 'A check-then-insert race. Under Read Committed, each transaction sees only data committed before its query started. Both saw the room free, and both inserted.',
      fix: 'Add an exclusion constraint, so the database rejects the second insert atomically. Catch exclusion_violation (23P01) and show “already booked”.',
      fixCode: `CREATE EXTENSION IF NOT EXISTS btree_gist;\nALTER TABLE bookings ADD CONSTRAINT no_overlap\n  EXCLUDE USING gist (room WITH =, during WITH &&);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many order_items are left?', code: `DELETE FROM customers WHERE id = 1;\nSELECT count(*) FROM order_items;`, options: ['5', '3', '2', 'error'], answer: 2, explain: 'Customer 1 owns orders 101 and 102, which own items 1, 2 and 3. All of them cascade away. 5 − 3 = <b>2</b>.' },
    { kind: 'predict', q: 'What happens?', code: `INSERT INTO orders VALUES (105, 99, 10);`, options: ['inserted', 'FK violation', 'CHECK violation', 'NOT NULL violation'], answer: 1, explain: 'Customer 99 doesn’t exist.' },
    { kind: 'predict', q: 'What happens?', code: `INSERT INTO orders VALUES (105, NULL, 10);\nSELECT count(*) FROM orders;`, options: ['FK violation', '5', '4', 'NOT NULL violation'], answer: 1, explain: 'Postgres doesn’t check a NULL foreign key (the default MATCH SIMPLE rule). customer_id has no NOT NULL, so the row is accepted: <b>5</b>.' },
    { kind: 'predict', q: 'Does the CHECK accept a NULL qty?', code: `ALTER TABLE order_items ALTER COLUMN qty DROP NOT NULL;\nINSERT INTO order_items VALUES (6, 103, 'MUG', NULL);\nSELECT count(*) FROM order_items;`, options: ['CHECK violation', '6', '5', 'FK violation'], answer: 1, explain: '<code>NULL &gt; 0</code> is UNKNOWN, and a CHECK rejects only FALSE. The row is accepted: <b>6</b>.' },
    { kind: 'predict', q: 'After this transaction, what is seat 3’s pos?', code: `BEGIN;\nUPDATE seats SET pos = pos + 1;\nUPDATE seats SET pos = 1 WHERE id = 3;\nCOMMIT;\nSELECT pos FROM seats WHERE id = 3;`, options: ['1', '3', '4', 'error: duplicate key'], answer: 0, explain: 'The constraint is INITIALLY DEFERRED, so the temporary duplicate is fine. At COMMIT the positions are 2, 3, 1. Seat 3 has <b>1</b>.' },
    { kind: 'predict', q: 'How many rows does bookings hold after this?', code: `INSERT INTO bookings (room, during) VALUES (1, '[2026-03-02 10:30Z, 2026-03-02 11:00Z)');\nINSERT INTO bookings (room, during) VALUES (2, '[2026-03-02 08:00Z, 2026-03-02 10:00Z)');\nSELECT count(*) FROM bookings;`, options: ['2', '3', '4', 'error'], answer: 2, explain: 'The ranges are half-open. Room 1 at 10:30 touches the 09:00–10:30 booking but doesn’t overlap it. The new room 2 booking ends at 10:00, exactly when the existing one starts. Both are accepted: <b>4</b>.' }
  ],
  interview: [
    { q: 'Why enforce uniqueness in the database rather than checking in the service?', a: '<p>Check-then-insert races: two transactions both see “no row”, and both insert. With a unique index, the second insert waits for the first. It then fails, or succeeds if the first rolled back. The index also protects against other writers. Use <code>INSERT … ON CONFLICT</code> for idempotent writes.</p>', lvl: 'core' },
    { q: 'Explain the FK ON DELETE options.', a: '<ul><li><b>NO ACTION</b> (default): error if children exist. Checked at statement end; deferrable.</li><li><b>RESTRICT:</b> the same, but checked immediately and not deferrable.</li><li><b>CASCADE:</b> delete the children.</li><li><b>SET NULL / SET DEFAULT:</b> rewrite the FK column. PG15+ can limit this to some columns of a composite FK.</li></ul>', lvl: 'core' },
    { q: 'How are foreign keys implemented in Postgres, and what does that cost?', a: '<p>As internal constraint triggers. Inserting a child looks up the parent’s unique index and takes a <code>FOR KEY SHARE</code> lock on the parent row. Deleting a parent, or updating its key, looks up the children. Without an index on the FK column, that is a sequential scan per parent row.</p>', fu: 'Why FOR KEY SHARE and not FOR SHARE? (So updates to the parent’s non-key columns aren’t blocked.)', lvl: 'deep' },
    { q: 'How do you add a constraint to a 500 GB table without downtime?', a: '<ul><li>Set <code>lock_timeout</code>.</li><li><code>ADD CONSTRAINT … NOT VALID</code>. This needs a brief lock (ACCESS EXCLUSIVE for CHECK, SHARE ROW EXCLUSIVE for FK) and no scan.</li><li><code>VALIDATE CONSTRAINT</code>. It scans under a lock that allows reads and writes.</li><li>For UNIQUE: <code>CREATE UNIQUE INDEX CONCURRENTLY</code>, then <code>ADD CONSTRAINT … UNIQUE USING INDEX</code>.</li></ul>', fu: 'And NOT NULL? (PG12+: if a validated <code>CHECK (col IS NOT NULL)</code> exists, SET NOT NULL skips the scan. PG18 adds NOT VALID for NOT NULL.)', lvl: 'deep' },
    { q: 'What is a deferrable constraint and when do you need one?', a: '<p>A constraint checked at COMMIT, if declared INITIALLY DEFERRED or after <code>SET CONSTRAINTS … DEFERRED</code>. You need one to swap or reorder values under UNIQUE. You also need one for cyclic FKs, where one transaction inserts both rows. The cost: ON CONFLICT can’t use a deferrable unique index as its arbiter. The planner also can’t rely on it for some optimizations, such as removing an unneeded join.</p>', lvl: 'deep' },
    { q: 'What is an exclusion constraint? Give a real example.', a: '<p>A generalization of UNIQUE: no two rows may match on all the listed operator comparisons. Classic example: <code>EXCLUDE USING gist (room_id WITH =, during WITH &amp;&amp;)</code> forbids overlapping bookings of one room. A GiST or SP-GiST (space-partitioned GiST) index backs it, and it is safe under concurrent inserts.</p>', lvl: 'core' },
    { q: 'Can a CHECK constraint reference another table?', a: '<p>Not with a subquery. Wrapping the lookup in a function passes the syntax check but is wrong. Postgres rechecks the constraint only when this row changes, so it silently goes stale. Restores from pg_dump can also fail. Use FKs, triggers with locking, or exclusion constraints.</p>', lvl: 'core' },
    { q: 'How should the application handle constraint violations?', a: '<p>Map each SQLSTATE (the standard 5-character error code) to a response:</p><ul><li>unique_violation (23505) → 409 Conflict.</li><li>foreign_key_violation (23503) → 422 or 409.</li><li>check_violation (23514) → 422.</li><li>exclusion_violation (23P01) → 409.</li></ul><p>Use the constraint name to build a precise message. Don’t retry these blindly: they are not transient.</p>', lvl: 'core' },
    { q: 'Does a primary key have to be a surrogate id?', a: '<p>No. Natural keys are fine when they are stable, for example ISO country codes or a composite (order_id, line_no). Surrogate bigint or UUID keys suit entities whose natural attributes can change. Then also add UNIQUE constraints on the natural key.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Translate constraint violations in Spring', lang: 'java', code: `try {
  userRepo.saveAndFlush(user);             // flush so the INSERT runs here, not at commit
} catch (DataIntegrityViolationException e) {
  if (e.getMostSpecificCause() instanceof PSQLException p
      && "23505".equals(p.getSQLState())
      && "users_email_key".equals(p.getServerErrorMessage().getConstraint())) {
    throw new EmailTakenException(user.getEmail());
  }
  throw e;
}` , note: 'Bean Validation (<code>@Email @NotNull</code>) gives friendly early errors. The UNIQUE constraint is what actually prevents duplicates.' },
    { title: 'JPA cascade ≠ database cascade', lang: 'java', code: `@OneToMany(mappedBy = "order", cascade = CascadeType.REMOVE)   // Hibernate loads and deletes each child: N statements
List<OrderItem> items;

@OnDelete(action = OnDeleteAction.CASCADE)   // Hibernate: generate ON DELETE CASCADE in DDL, one statement in the DB
@ManyToOne(fetch = FetchType.LAZY) Order order;` }
  ]
});
