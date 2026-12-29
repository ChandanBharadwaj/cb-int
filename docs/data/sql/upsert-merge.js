IA.register({
  track: 'sql',
  slug: 'upsert-merge',
  title: 'Upsert: ON CONFLICT, MERGE & RETURNING',
  tagline: '<code>INSERT … ON CONFLICT</code> inserts a row or updates the existing one in <b>one atomic step</b>, guarded by a unique index. <code>MERGE</code> looks similar, but it decides from its snapshot (the rows visible at statement start). Under concurrency it can still fail with unique_violation (23505).',
  tldr: {
    problem: 'App code that does “check if it exists, then insert or update” has a race. Two requests both see “not there” and both insert. With a unique constraint, one fails with unique_violation (23505). Without one, you get duplicate rows.',
    model: 'ON CONFLICT does a <b>speculative insert</b> (a tentative insert it can back out). It probes the unique index, then inserts. If another transaction is inserting the same key, it <b>waits for that one to finish</b>. If that one commits, it takes the conflict path (update or skip). The unique index is the referee.',
    hook: '“Why does <code>ON CONFLICT DO NOTHING RETURNING id</code> sometimes return nothing?” Because nothing was inserted, so there is no row to return.',
    facts: [
      { v: '1 index', l: 'ON CONFLICT needs a unique index or constraint that matches the conflict target exactly: same columns, and the same WHERE for a partial index' },
      { v: 'PG15', l: '<code>MERGE</code> arrived. PG17 added <code>RETURNING</code> with <code>merge_action()</code>, plus <code>WHEN NOT MATCHED BY SOURCE</code>' },
      { v: 'gaps', l: 'every insert attempt calls <code>nextval()</code> before the conflict check, so each conflict uses up (burns) a sequence value' }
    ]
  },
  intro: {
    what: 'Often you want to “save this row”: add it if it is new, change it if it already exists. That is an <b>upsert</b> (update + insert). Postgres does it in <b>one statement</b>. So two users clicking at the same moment can’t create two copies.',
    analogy: { icon: '🎟️', title: 'A cloakroom with numbered hooks', text: 'Each coat goes on the hook with its ticket number. If the hook is empty, you hang the coat (insert). If a coat is already there, you swap it or leave it (update or do nothing). Two attendants can’t hang different coats on hook 7 at once, because the hook itself enforces the rule. In Postgres the hook is the <b>unique index</b>.' },
    steps: [
      { t: 'The naive way races', d: 'Your app runs a SELECT, then an INSERT if nothing came back. Between the two, another request can insert the same key.' },
      { t: 'Declare what “the same” means', d: 'A unique index (or a PRIMARY KEY or UNIQUE constraint) defines what counts as a duplicate.', code: 'CREATE UNIQUE INDEX ON counters (key);' },
      { t: 'Upsert in one statement', d: '<code>EXCLUDED</code> is the row you tried to insert. <code>counters.hits</code> is the value already stored.', code: 'INSERT INTO counters (key, hits) VALUES (\'home\', 1)\nON CONFLICT (key)\nDO UPDATE SET hits = counters.hits + EXCLUDED.hits;' },
      { t: 'Or skip duplicates', d: '<code>DO NOTHING</code> ignores the conflicting row. This suits idempotent event ingestion.', code: 'INSERT INTO events (id, payload) VALUES ($1, $2)\nON CONFLICT (id) DO NOTHING;' }
    ],
    terms: [
      ['upsert', 'Insert a row, or update it if a row with the same key already exists.'],
      ['unique index', 'An index that refuses two rows with the same key value. It defines what a “conflict” is.'],
      ['conflict target', 'The <code>(columns)</code> or <code>ON CONSTRAINT name</code> after ON CONFLICT. It names the uniqueness rule that decides a conflict.'],
      ['EXCLUDED', 'A pseudo-table (a name Postgres provides, not a real table) holding the row you proposed to insert.'],
      ['MERGE', 'SQL-standard statement (PG15+). It joins a source to a target table and runs a WHEN MATCHED or WHEN NOT MATCHED action per row.']
    ]
  },
  visual: {
    title: 'Two requests upsert the same key at the same instant',
    caption: 'Pick a statement and whether the key already exists, then press Play. Watch which session waits for which, what the second session ends up doing, and how many sequence values are used up.'
  },
  playground: {
    setup: `
CREATE TABLE counters (key text PRIMARY KEY, hits int NOT NULL DEFAULT 0);
CREATE TABLE users (id bigserial PRIMARY KEY, email text NOT NULL UNIQUE, name text);
CREATE TABLE inventory (sku text PRIMARY KEY, qty int NOT NULL, price numeric(10,2));
INSERT INTO counters VALUES ('home', 5);
INSERT INTO users (email, name) VALUES ('a@x.io', 'Asha'), ('b@x.io', 'Ben');
INSERT INTO inventory VALUES ('A1', 10, 9.99), ('B2', 0, 4.50);`,
    presets: [
      { label: 'DO UPDATE + EXCLUDED', sql: `INSERT INTO counters (key, hits) VALUES ('home', 1), ('about', 1)
ON CONFLICT (key) DO UPDATE SET hits = counters.hits + EXCLUDED.hits
RETURNING key, hits, (xmax = 0) AS inserted;`, note: '<code>xmax = 0</code> is an unofficial trick. <code>xmax</code> is a hidden system column: 0 on a fresh insert, the locking transaction id on an update. PG18+ has a supported way: <code>RETURNING old.*, new.*</code>, where <code>old IS NULL</code> means inserted.' },
      { label: 'DO NOTHING + RETURNING', sql: `-- duplicate: returns 0 rows, not the existing id
INSERT INTO users (email, name) VALUES ('a@x.io', 'Dup')
ON CONFLICT (email) DO NOTHING RETURNING id;

-- get-or-create in one round trip
WITH ins AS (
  INSERT INTO users (email, name) VALUES ('a@x.io', 'Dup')
  ON CONFLICT (email) DO NOTHING RETURNING id
)
SELECT id FROM ins
UNION ALL
SELECT id FROM users WHERE email = 'a@x.io' AND NOT EXISTS (SELECT 1 FROM ins);`, note: 'The CTE (Common Table Expression, a <code>WITH</code> query) version still has a small race: a concurrent delete between its two parts. Many teams use <code>DO UPDATE SET email = EXCLUDED.email</code> to always get a row back. The cost is one dead tuple (obsolete row version) per call.' },
      { label: 'DO UPDATE … WHERE', sql: `-- skip no-op writes: no new tuple version, no WAL, no trigger
INSERT INTO users (email, name) VALUES ('a@x.io', 'Asha'), ('b@x.io', 'Benjamin')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
WHERE users.name IS DISTINCT FROM EXCLUDED.name
RETURNING email, name;`, note: 'Only Ben comes back. Asha’s row matched the conflict but failed the WHERE. Postgres locked it but did not update it.' },
      { label: 'Sequence gaps', sql: `DELETE FROM users WHERE email = 'c@x.io';   -- re-runnable
INSERT INTO users (email) VALUES ('a@x.io') ON CONFLICT DO NOTHING;
INSERT INTO users (email) VALUES ('b@x.io') ON CONFLICT DO NOTHING;
INSERT INTO users (email) VALUES ('c@x.io') RETURNING id;   -- 5, not 3
SELECT id, email FROM users ORDER BY id;`, note: 'On a fresh database, the two skipped inserts still used up ids 3 and 4. Gaps are normal and harmless. Never rely on ids having no gaps.' },
      { label: 'MERGE … RETURNING (PG17)', sql: `MERGE INTO inventory i
USING (VALUES ('A1', 5), ('C3', 7)) AS s(sku, qty)
ON i.sku = s.sku
WHEN MATCHED THEN UPDATE SET qty = i.qty + s.qty
WHEN NOT MATCHED THEN INSERT (sku, qty, price) VALUES (s.sku, s.qty, 0)
RETURNING merge_action(), i.*;`, note: '<code>merge_action()</code> reports INSERT, UPDATE or DELETE for each row. MERGE can also DELETE, which ON CONFLICT cannot.' },
      { label: 'Error cases', sql: `-- same key twice in one statement
INSERT INTO counters (key, hits) VALUES ('x', 1), ('x', 2)
ON CONFLICT (key) DO UPDATE SET hits = EXCLUDED.hits;`, note: 'Result: “ON CONFLICT DO UPDATE command cannot affect row a second time”. De-duplicate the input first, for example with DISTINCT ON. A conflict target with no matching unique index also fails: “there is no unique or exclusion constraint matching the ON CONFLICT specification”.' }
    ]
  },
  gotchas: [
    { trap: 'No matching unique index', code: `INSERT INTO users (email) VALUES ('a@x.io')\nON CONFLICT (lower(email)) DO NOTHING;   -- ERROR unless that exact unique index exists`, why: 'Postgres matches the conflict target against existing unique indexes (inference). The expression, the columns and any partial-index predicate must all match.', fix: 'Create the index first: <code>CREATE UNIQUE INDEX ON users (lower(email))</code>. For a partial index, repeat its predicate: <code>ON CONFLICT (sku) WHERE active</code>.' },
    { trap: 'RETURNING with DO NOTHING returns no row', why: 'Postgres does not return skipped rows. Object-Relational Mapper (ORM) code that expects one id back gets null or throws.', fix: 'Use the CTE get-or-create. Or use <code>DO UPDATE SET col = EXCLUDED.col</code>: it always returns the row, but writes a new tuple version.' },
    { trap: 'MERGE is not a race-free upsert', code: `MERGE INTO t USING src ON t.k = src.k\nWHEN NOT MATCHED THEN INSERT …   -- concurrent run → 23505`, why: 'MERGE picks MATCHED or NOT MATCHED from its snapshot. Another transaction may insert the same key in the meantime. The INSERT then hits the unique index and fails with unique_violation (23505). MERGE does not switch to the MATCHED branch (still true in PG19).', fix: '<ul><li>For single-row “insert or update” under concurrency, use ON CONFLICT.</li><li>Use MERGE for batch sync where you can retry.</li><li>Or serialize writers with an advisory lock (an app-chosen lock on a number).</li></ul>' },
    { trap: 'Same key twice in one batch', why: 'DO UPDATE refuses to touch a row that the same statement already inserted or updated. The error is “cannot affect row a second time”.', fix: 'De-duplicate the batch before inserting: <code>SELECT DISTINCT ON (key) … ORDER BY key, ts DESC</code>.' },
    { trap: 'No-op updates still cost', why: 'DO UPDATE writes a new tuple version even when the values are identical. That costs Write-Ahead Log (WAL), bloat and trigger calls. It also adds index entries unless it is a Heap-Only Tuple (HOT) update.', fix: 'Skip unchanged rows: add <code>WHERE t.col IS DISTINCT FROM EXCLUDED.col</code>.' },
    { trap: 'Only one conflict target', why: 'ON CONFLICT arbitrates on one unique index. A clash on a <i>different</i> unique index still raises unique_violation (23505). Example: you target email, but username collides.', fix: 'Design one natural key per upsert path. <code>ON CONFLICT DO NOTHING</code> with no target covers all unique indexes, but this form exists only for DO NOTHING.' },
    { trap: 'Deadlocks in multi-row upserts', why: 'Two batches upsert the same keys in different orders, so each can wait for a row the other holds. Postgres aborts one with deadlock_detected (40P01).', fix: 'Sort each batch by the conflict key before sending it.' }
  ],
  scenarios: [
    { title: 'Black Friday: 0.3% of add-to-cart calls fail with 23505',
      symptom: 'The cart service uses MERGE to “add or increment” a cart line. Under load, a small fraction of requests fail with <code>duplicate key value violates unique constraint "cart_lines_pkey"</code>: unique_violation (23505).',
      diagnose: `SELECT query, calls FROM pg_stat_statements WHERE query ILIKE 'merge into cart_lines%';\n-- app logs: SQLState 23505 only on double-clicks / retries`,
      cause: 'Two requests for the same (cart, sku) both see NOT MATCHED in their snapshots. The second INSERT waits for the first to commit. Then it fails on the unique index, because MERGE does not re-check.',
      fix: 'Switch the single-row path to ON CONFLICT. It waits for the first insert, then takes the update path.',
      fixCode: `INSERT INTO cart_lines (cart_id, sku, qty) VALUES ($1, $2, $3)\nON CONFLICT (cart_id, sku)\nDO UPDATE SET qty = cart_lines.qty + EXCLUDED.qty;` },
    { title: 'Order ids jumped from 1.2M to 9.8M in a week',
      symptom: 'Support tickets reference “order #9,8xx,xxx”. Finance asks whether 8M orders were lost.',
      diagnose: `SELECT last_value FROM orders_id_seq;\nSELECT count(*), max(id) FROM orders;   -- count far below max`,
      cause: 'An idempotent ingestion job re-sends every event with <code>ON CONFLICT DO NOTHING</code>. Each attempt evaluates the <code>DEFAULT nextval()</code> before the conflict check. So every duplicate uses up an id.',
      fix: '<ul><li>Accept the gaps; they are normal.</li><li>Or filter out known keys first.</li><li>Or use a natural key or UUID for the idempotency table.</li><li>Check that <code>int4</code> ids won’t overflow (~2.1 billion). Switch to bigint early.</li></ul>',
      fixCode: `INSERT INTO orders (ext_id, …)\nSELECT $1, … WHERE NOT EXISTS (SELECT 1 FROM orders WHERE ext_id = $1)\nON CONFLICT (ext_id) DO NOTHING;   -- cheap pre-check, ON CONFLICT still guards the race` },
    { title: 'Nightly sync bloats a 40 GB table to 110 GB',
      symptom: 'A product-catalog sync upserts all 30M rows every night. Disk usage grows, and autovacuum runs constantly.',
      diagnose: `SELECT n_tup_upd, n_tup_hot_upd, n_dead_tup FROM pg_stat_user_tables WHERE relname = 'products';`,
      cause: '<code>DO UPDATE</code> without a WHERE rewrites every row, even unchanged ones. That leaves 30M dead tuples per night. Most updates are not HOT, because an indexed column is in the SET list.',
      fix: 'Only update rows whose values changed.',
      fixCode: `ON CONFLICT (sku) DO UPDATE SET price = EXCLUDED.price, name = EXCLUDED.name\nWHERE (products.price, products.name) IS DISTINCT FROM (EXCLUDED.price, EXCLUDED.name);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Email a@x.io already exists. How many rows come back?', code: `INSERT INTO users (email, name) VALUES ('a@x.io', 'X')\nON CONFLICT (email) DO NOTHING RETURNING id;`, options: ['0', '1 (id 1)', '1 (new id 3)', 'Error'], answer: 0, explain: 'DO NOTHING skipped the row, so RETURNING has nothing to return: <b>0 rows</b>.' },
    { kind: 'predict', q: 'counters has (home, 5). What does this return?', code: `INSERT INTO counters (key, hits) VALUES ('home', 1)\nON CONFLICT (key) DO UPDATE SET hits = EXCLUDED.hits + 1\nRETURNING hits;`, options: ['7', '6', '2', '1'], answer: 2, explain: '<code>EXCLUDED.hits</code> is the proposed value (1), not the stored one. 1 + 1 = <b>2</b>. To increment, write <code>counters.hits + EXCLUDED.hits</code>.' },
    { kind: 'predict', q: 'What happens?', code: `INSERT INTO counters (key, hits) VALUES ('x', 1), ('x', 2)\nON CONFLICT (key) DO UPDATE SET hits = EXCLUDED.hits\nRETURNING *;`, options: ['1 row, hits 2', '2 rows', '1 row, hits 1', 'Error'], answer: 3, explain: 'Postgres raises “ON CONFLICT DO UPDATE command cannot affect row a second time”. The second ‘x’ would update the row that the first ‘x’ inserted in the same statement.' },
    { kind: 'predict', q: 'users has ids 1, 2 (bigserial). What id does c@x.io get?', code: `INSERT INTO users (email) VALUES ('a@x.io') ON CONFLICT DO NOTHING;\nINSERT INTO users (email) VALUES ('c@x.io') RETURNING id;`, options: ['3', '4', '5', 'Error'], answer: 1, explain: 'The skipped insert still evaluated <code>nextval()</code> and used up id 3. So c@x.io gets <b>4</b>.' },
    { kind: 'predict', q: 'PG17. Which actions does RETURNING report, in order?', code: `MERGE INTO inventory i\nUSING (VALUES ('B2', 3), ('Z9', 1)) s(sku, qty) ON i.sku = s.sku\nWHEN MATCHED AND i.qty = 0 THEN DELETE\nWHEN MATCHED THEN UPDATE SET qty = i.qty + s.qty\nWHEN NOT MATCHED THEN INSERT (sku, qty) VALUES (s.sku, s.qty)\nRETURNING merge_action(), s.sku;`, options: ['UPDATE, INSERT', 'DELETE, INSERT', 'INSERT only', 'Error: DELETE not allowed'], answer: 1, explain: 'B2 has qty 0, so the first matching WHEN clause (DELETE) wins. Z9 has no match, so it is inserted. Postgres tries WHEN clauses in order and uses the first one whose condition passes.' },
    { kind: 'concept', q: 'Two sessions run the same MERGE … WHEN NOT MATCHED THEN INSERT for a new key at the same time, in Read Committed (RC). What does the second one get?', options: ['It updates the row instead', 'It silently skips', 'A unique_violation (23505) error', 'A serialization failure only in SERIALIZABLE'], answer: 2, explain: 'It waits for the first session to commit. Then its INSERT fails on the unique index with unique_violation (23505). ON CONFLICT would have taken the update path instead.' }
  ],
  interview: [
    { q: 'How does INSERT … ON CONFLICT stay correct under concurrency?', a: '<p>It uses <b>speculative insertion</b>:</p><ul><li>Probe the unique index for a conflicting key.</li><li>If there is none, insert the row (heap tuple) and index entry, tagged with a speculative token so both can be backed out.</li><li>If another inserter of the same key is still in progress, wait for it to finish.</li><li>If a conflict appears, Postgres “kills” the speculative insert and takes the DO UPDATE or DO NOTHING path.</li></ul><p>DO UPDATE locks the conflicting row first. So it always works on the latest committed version, even in Read Committed (RC).</p>', fu: 'Can it still deadlock? (Yes: multi-row batches that lock the same keys in different orders.)', lvl: 'deep' },
    { q: 'What is EXCLUDED, and how do you reference the existing row?', a: '<p><code>EXCLUDED</code> is the proposed row, after any BEFORE INSERT triggers have changed it. You reference the existing row by the table name or alias: <code>SET hits = t.hits + EXCLUDED.hits</code>.</p>', lvl: 'core' },
    { q: 'Why is MERGE not a drop-in replacement for ON CONFLICT?', a: '<p>MERGE joins source to target using its snapshot and picks a branch for each row. In Read Committed (RC), a target row another transaction is inserting is invisible. So NOT MATCHED → INSERT → unique_violation (23505). Concurrent <i>updates</i> of matched rows are handled: MERGE re-checks the new row version (EvalPlanQual). Use MERGE for batch sync (insert, update and delete in one pass) where you can retry errors.</p>', fu: 'What changed in PG17 and PG18? (PG17: RETURNING with merge_action(), WHEN NOT MATCHED BY SOURCE, MERGE on updatable views. PG18: <code>old</code> and <code>new</code> row values in RETURNING. PG19 adds ON CONFLICT DO SELECT.)', lvl: 'deep' },
    { q: 'Why do upserts leave gaps in sequences?', a: '<p>Postgres evaluates column defaults, including <code>nextval()</code>, when it builds the candidate row. That happens before the conflict check. Sequences are non-transactional, so a used value is never given back. Gaps also come from rollbacks and from the per-session sequence cache.</p>', lvl: 'core' },
    { q: 'You need “get or create” that returns the id. Options?', a: '<ul><li><b>CTE</b>: <code>INSERT … DO NOTHING RETURNING id</code>, then UNION ALL a SELECT of the existing row. If another transaction commits the same key while this one waits, both halves can come back empty (the new row is not in this statement’s snapshot). Retry in that case.</li><li><b>PG19+</b>: <code>ON CONFLICT … DO SELECT RETURNING id</code> returns the existing row without writing.</li><li><b>DO UPDATE</b>: <code>DO UPDATE SET k = EXCLUDED.k RETURNING id</code> always returns a row, but writes a dead tuple each call.</li><li><b>SELECT first</b>, then upsert only on a miss. Fastest when most calls find the row.</li></ul>', lvl: 'core' },
    { q: 'How do you upsert against a partial unique index?', a: '<p>Repeat the index predicate in the conflict target so inference matches it: <code>ON CONFLICT (sku) WHERE active DO UPDATE …</code>. <code>ON CONFLICT ON CONSTRAINT</code> works only for constraints. A partial unique index can’t be a constraint.</p>', lvl: 'deep' },
    { q: 'Does ON CONFLICT DO UPDATE fire triggers?', a: '<ul><li>BEFORE INSERT row triggers always fire. They shape EXCLUDED.</li><li>If the conflict path runs, BEFORE UPDATE and AFTER UPDATE row triggers fire for that row.</li><li>Otherwise AFTER INSERT fires.</li><li>Statement-level INSERT and UPDATE triggers both fire.</li></ul>', lvl: 'deep' },
    { q: 'How do you bulk upsert 1M rows efficiently?', a: '<ul><li>COPY the rows into an unlogged or temp staging table.</li><li>De-duplicate them (DISTINCT ON).</li><li>Run one <code>INSERT … SELECT … ORDER BY key ON CONFLICT … WHERE IS DISTINCT FROM</code>.</li><li>Do it in chunks of 10–50k rows to limit lock time and bursts of WAL.</li></ul>', lvl: 'core' },
    { q: 'Does an upsert that takes the DO NOTHING path lock anything?', a: '<p>It waits for in-progress inserters of the same key. It takes no row lock on the existing row. DO UPDATE does take a row lock (like SELECT FOR UPDATE), even when its WHERE then skips the update.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Spring JDBC upsert', lang: 'java', code: `@Repository
class CounterRepo {
  private final JdbcTemplate jdbc;
  CounterRepo(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  int increment(String key, int by) {
    return jdbc.queryForObject("""
        INSERT INTO counters (key, hits) VALUES (?, ?)
        ON CONFLICT (key) DO UPDATE SET hits = counters.hits + EXCLUDED.hits
        RETURNING hits""", Integer.class, key, by);
  }
}`, note: 'JPA <code>save()</code> on an entity with an assigned id runs a SELECT, then an INSERT or UPDATE. Two requests can race between them. Use a native query for a real upsert.' },
    { title: 'JPA native upsert, batch-sorted', lang: 'java', code: `@Modifying
@Query(value = """
    INSERT INTO cart_lines (cart_id, sku, qty) VALUES (:cart, :sku, :qty)
    ON CONFLICT (cart_id, sku) DO UPDATE SET qty = cart_lines.qty + EXCLUDED.qty
    """, nativeQuery = true)
void addLine(@Param("cart") long cart, @Param("sku") String sku, @Param("qty") int qty);

// batches: sort by the conflict key to avoid deadlocks
lines.sort(Comparator.comparing(Line::cartId).thenComparing(Line::sku));`, note: 'With Hibernate <code>@GeneratedValue(SEQUENCE)</code> and pooled optimizers, Hibernate reserves ids in blocks up front. Unused ids become gaps, by design.' }
  ]
});
