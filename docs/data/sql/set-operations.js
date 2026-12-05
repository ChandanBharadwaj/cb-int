IA.register({
  track: 'sql',
  slug: 'set-operations',
  title: 'UNION, INTERSECT, EXCEPT',
  tagline: 'Set operations stack two result sets <b>vertically</b>, row under row. Joins combine tables side by side. Without <code>ALL</code>, every set operation also <b>removes duplicate rows</b>. That extra hash or sort is the most common hidden cost in reporting SQL, and a common cause of silently lost rows.',
  tldr: {
    problem: 'People write UNION out of habit. It merges identical rows without warning, so two real $20 payments become one. It also adds a hash or sort over the full result. EXCEPT hides differences in row counts that a reconciliation needed to see.',
    model: '<code>UNION ALL</code> = an Append node, nothing else. <code>UNION</code> = Append + HashAggregate (or Sort + Unique). <code>INTERSECT</code> / <code>EXCEPT</code> = a SetOp node. It counts each distinct row on the left (l) and right (r), then emits 1, min(l,r) or max(l−r,0) copies.',
    hook: '“Revenue in the warehouse is 0.4% lower than in Stripe.” The cause: a UNION of the card and wallet payment tables merged rows that were identical but both real.',
    facts: [
      { v: 'NULL = NULL', l: 'in set operations, rows are compared as “not distinct”, so two NULL rows count as duplicates. A join with <code>=</code> never matches NULL' },
      { v: 'min / max(l−r, 0)', l: 'copies of a row that INTERSECT ALL / EXCEPT ALL output, given l copies on the left and r on the right' },
      { v: 'INTERSECT first', l: 'it binds tighter than UNION and EXCEPT. Those two are evaluated left to right' }
    ]
  },
  intro: {
    what: 'A set operation combines the results of two queries with the <b>same columns</b> into one list. <code>UNION</code> returns rows from either query. <code>INTERSECT</code> returns rows in both. <code>EXCEPT</code> returns rows in the first but not in the second. By default each one also removes duplicate rows. Add <code>ALL</code> to keep them.',
    analogy: { icon: '🗂️', title: 'Two guest lists', text: 'You and a friend each wrote a party guest list. Stapling the pages together is <b>UNION ALL</b>: some names appear twice. Crossing out repeats is <b>UNION</b>. Keeping only names on both lists is <b>INTERSECT</b>. Keeping names only on your list is <b>EXCEPT</b>.' },
    steps: [
      { t: 'Stack two queries', d: 'Both queries must return the same number of columns, with compatible types. The column names come from the first query.', code: 'SELECT email FROM customers\nUNION ALL\nSELECT email FROM newsletter_signups;' },
      { t: 'Remove duplicates (or not)', d: '<code>UNION</code> removes duplicate rows from the combined result. <code>UNION ALL</code> keeps every row and costs less.' },
      { t: 'Both / only-left', d: '<code>INTERSECT</code> keeps rows that appear in both queries. <code>EXCEPT</code> keeps rows from the first query that are missing from the second.', code: 'SELECT email FROM customers\nEXCEPT\nSELECT email FROM unsubscribed;' },
      { t: 'Sort the whole thing once', d: 'One <code>ORDER BY</code> at the very end sorts the combined result.' }
    ],
    widget: 'set-operations-intro',
    terms: [
      ['UNION', 'Rows from either query, duplicates removed.'],
      ['UNION ALL', 'Rows from both queries, all kept. No extra work.'],
      ['INTERSECT', 'Rows present in both queries.'],
      ['EXCEPT', 'Rows in the first query but not the second (Oracle calls it MINUS).'],
      ['duplicate row', 'Two rows whose values are equal in every column. In set operations, NULL counts as equal to NULL.']
    ]
  },
  visual: {
    title: 'Watch duplicate removal: a hash table of counters',
    caption: 'Postgres hashes each input row into a table. The table counts how often each distinct value came from the left (A) and right (B) query. Pick an operation to see which rows come out, and how many copies. <code>UNION ALL</code> skips the table entirely.'
  },
  playground: {
    setup: `
CREATE TABLE a (x int);
CREATE TABLE b (x int);
INSERT INTO a VALUES (1),(1),(1),(2),(2),(3),(NULL);
INSERT INTO b VALUES (1),(1),(2),(NULL),(4);
CREATE TABLE card_payments   (id int, customer_id int, amount numeric, paid_on date);
CREATE TABLE wallet_payments (id int, customer_id int, amount numeric, paid_on date);
INSERT INTO card_payments   VALUES (1, 7, 20, '2026-03-01'), (2, 8, 15, '2026-03-01');
INSERT INTO wallet_payments VALUES (1, 7, 20, '2026-03-01'), (2, 9, 30, '2026-03-02');`,
    presets: [
      { label: 'UNION vs ALL', sql: `SELECT x FROM a UNION ALL SELECT x FROM b ORDER BY x;   -- 12 rows\nSELECT x FROM a UNION     SELECT x FROM b ORDER BY x;   -- 5 rows, one NULL`, note: 'Both NULLs merge into one row, because set operations treat NULLs as equal.' },
      { label: 'INTERSECT [ALL]', sql: `SELECT x FROM a INTERSECT     SELECT x FROM b ORDER BY x;\nSELECT x FROM a INTERSECT ALL SELECT x FROM b ORDER BY x;`, note: 'The value 1 appears 3× in a and 2× in b, so INTERSECT ALL emits min(3,2) = 2 copies.' },
      { label: 'EXCEPT [ALL]', sql: `SELECT x FROM a EXCEPT     SELECT x FROM b ORDER BY x;\nSELECT x FROM a EXCEPT ALL SELECT x FROM b ORDER BY x;`, note: 'EXCEPT returns only 3. EXCEPT ALL returns 1, 2 and 3: one copy of 1 survives (3−2), and one copy of 2 (2−1).' },
      { label: 'Silent data loss', sql: `-- two real $20 payments by customer 7 on the same day, from two channels\nSELECT customer_id, amount, paid_on FROM card_payments\nUNION\nSELECT customer_id, amount, paid_on FROM wallet_payments;\n\nSELECT sum(amount) FROM (\n  SELECT customer_id, amount, paid_on FROM card_payments\n  UNION ALL\n  SELECT customer_id, amount, paid_on FROM wallet_payments) t;`, note: 'UNION returns 3 rows (sum 65), but the real total is 85. Add a source column, or use UNION ALL.' },
      { label: 'Plan shapes', sql: `EXPLAIN (COSTS OFF) SELECT x FROM a UNION ALL SELECT x FROM b;\nEXPLAIN (COSTS OFF) SELECT x FROM a UNION     SELECT x FROM b;\nEXPLAIN (COSTS OFF) SELECT x FROM a EXCEPT ALL SELECT x FROM b;`, note: 'The three plans: Append; HashAggregate over Append; HashSetOp Except All.' },
      { label: 'ORDER BY / LIMIT per branch', sql: `-- latest 1 from EACH table: parenthesize the branches\n(SELECT 'card' AS src, id, paid_on FROM card_payments ORDER BY paid_on DESC, id DESC LIMIT 1)\nUNION ALL\n(SELECT 'wallet', id, paid_on FROM wallet_payments ORDER BY paid_on DESC, id DESC LIMIT 1)\nORDER BY src;`, note: 'Without the parentheses, ORDER BY and LIMIT apply to the whole union. You would get 1 row in total.' }
    ]
  },
  gotchas: [
    { trap: 'UNION by habit', why: 'UNION adds a HashAggregate (or Sort + Unique) over the full result, which can spill to disk. It also merges rows that were meant to stay separate, without any warning.', fix: 'Default to <code>UNION ALL</code>. Use UNION only when you have a reason to remove duplicates, and write that reason in a comment.' },
    { trap: 'Branches look different, but rows are identical', code: `SELECT customer_id, amount FROM card_payments\nUNION\nSELECT customer_id, amount FROM wallet_payments;`, why: 'Duplicate removal compares only the selected columns. Two different payments with the same customer and amount merge into one.', fix: 'Add a discriminator column (<code>\'card\' AS src</code>) or the primary key. Or use UNION ALL.' },
    { trap: 'ORDER BY / LIMIT bind to the whole result', code: `SELECT … FROM t1 ORDER BY ts DESC LIMIT 10\nUNION ALL\nSELECT … FROM t2;   -- syntax error`, why: 'Inside a set operation, a branch can have its own ORDER BY or LIMIT only in parentheses. An ORDER BY at the end sorts the combined result.', fix: 'Write <code>(SELECT … ORDER BY … LIMIT 10) UNION ALL (SELECT …)</code>.' },
    { trap: 'Columns match by position, not by name', code: `SELECT id, email FROM a\nUNION ALL\nSELECT email, id FROM b;   -- error, or silent garbage if types match`, why: 'Postgres matches columns by position. The names come from the first branch. If two swapped columns have the same type, Postgres combines them without complaint.', fix: 'List the columns explicitly, in the same order, in every branch. Never use <code>SELECT *</code> in a union.' },
    { trap: 'Type resolution surprises', why: 'Each output column gets one common type, chosen by the same rules as CASE. <code>1 UNION 2.5</code> becomes numeric. An untyped <code>NULL UNION NULL</code> becomes text. <code>int UNION text</code> raises an error. Postgres resolves branches in pairs, from the left.', fix: 'Cast explicitly in the first branch: <code>NULL::bigint</code>, <code>\'x\'::text</code>.' },
    { trap: 'ORDER BY on an expression', code: `SELECT x FROM a UNION SELECT x FROM b ORDER BY x + 0;  -- ERROR`, why: 'The ORDER BY of a set operation can reference only output column names or positions. Expressions are not allowed.', fix: 'Wrap the union: <code>SELECT * FROM (… UNION …) u ORDER BY x + 0</code>.' },
    { trap: 'Mixing UNION and INTERSECT without parentheses', why: 'INTERSECT binds tighter, so <code>A UNION B INTERSECT C</code> means <code>A UNION (B INTERSECT C)</code>. UNION and EXCEPT are evaluated left to right.', fix: 'Always add parentheses when you mix set operations.' }
  ],
  scenarios: [
    { title: 'Warehouse revenue 0.4% below Stripe',
      symptom: 'Finance found that a daily revenue model always came out slightly low. The gaps clustered on promotion days.',
      diagnose: `SELECT customer_id, amount, paid_on, count(*)\nFROM (SELECT customer_id, amount, paid_on FROM card_payments\n      UNION ALL\n      SELECT customer_id, amount, paid_on FROM wallet_payments) t\nGROUP BY 1, 2, 3 HAVING count(*) > 1;`,
      cause: 'The model used UNION. On promotion days, one customer could pay the same promo price on the same day through both channels. Those rows were identical, so UNION merged them.',
      fix: 'Use UNION ALL plus a <code>source</code> column. Add a data test: the row count after the union must equal the sum of the branch row counts.',
      fixCode: `SELECT 'card' AS source, id, customer_id, amount, paid_on FROM card_payments\nUNION ALL\nSELECT 'wallet', id, customer_id, amount, paid_on FROM wallet_payments;` },
    { title: 'Nightly export started writing 60 GB of temp files',
      symptom: 'An audit-log export of four monthly partitions slowed from 3 to 40 minutes. Disk-space alerts fired on the primary.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS) SELECT … UNION SELECT … UNION …;\n-- HashAggregate  Batches: 512  Disk Usage: 61,000,000kB`,
      cause: 'The query ran UNION over 900M log rows whose ids were already unique. The duplicate-removal hash table spilled to disk in hundreds of batches.',
      fix: 'Switch to UNION ALL. The plan becomes a streaming Append that needs no extra memory and writes no temp files. Also set <code>temp_file_limit</code> to cap the temp space one runaway query can use.',
      fixCode: `SELECT * FROM audit_2026_01\nUNION ALL SELECT * FROM audit_2026_02\nUNION ALL SELECT * FROM audit_2026_03;` },
    { title: 'Reconciliation said “all good” while 1,200 rows were missing',
      symptom: 'A migration check, <code>SELECT … FROM old EXCEPT SELECT … FROM new</code>, returned 0 rows. Yet the row counts differed by 1,200.',
      diagnose: `SELECT (SELECT count(*) FROM old) AS old_n, (SELECT count(*) FROM new) AS new_n;`,
      cause: 'EXCEPT compares distinct rows only. The old table had no primary key and held duplicate rows. The migration copied each of them only once.',
      fix: 'Run EXCEPT ALL in both directions, which compares multisets (sets that keep duplicates). Compare row counts too.',
      fixCode: `(SELECT * FROM old EXCEPT ALL SELECT * FROM new)\nUNION ALL\n(SELECT * FROM new EXCEPT ALL SELECT * FROM old);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'a = {1,1,1,2,2,3,NULL}, b = {1,1,2,NULL,4}. How many rows?', code: `SELECT x FROM a UNION SELECT x FROM b;`, options: ['4', '5', '6', '12'], answer: 1, explain: 'The distinct values are 1, 2, 3, 4 and <b>one</b> NULL, because set operations treat NULLs as duplicates. Total: <b>5</b>.' },
    { kind: 'predict', q: 'How many rows?', code: `SELECT x FROM a INTERSECT ALL SELECT x FROM b;`, options: ['3', '4', '5', '6'], answer: 1, explain: 'Take the minimum count per value. 1 → min(3,2) = 2. 2 → min(2,1) = 1. NULL → min(1,1) = 1. 3 and 4 → 0. Total: <b>4</b>.' },
    { kind: 'predict', q: 'How many rows?', code: `SELECT x FROM a EXCEPT SELECT x FROM b;`, options: ['0', '1', '3', '4'], answer: 1, explain: 'The only distinct value of a that is missing from b is 3, so the result has <b>1</b> row. EXCEPT ALL would give 3 rows (1, 2, 3).' },
    { kind: 'predict', q: 'What is the result?', code: `SELECT 1 UNION SELECT 2 INTERSECT SELECT 3;`, options: ['empty', '1', '1, 2', '1, 2, 3'], answer: 1, explain: 'INTERSECT binds tighter, so this is <code>1 UNION (2 INTERSECT 3)</code>. That is 1 UNION ∅ = <b>1</b>.' },
    { kind: 'predict', q: 'What type is v?', code: `SELECT pg_typeof(v) FROM (SELECT NULL AS v UNION SELECT NULL) t;`, options: ['unknown', 'text', 'int', 'ERROR'], answer: 1, explain: 'Untyped literals in a set operation resolve to <b>text</b>. The query returns one row, because the duplicate NULL is removed.' },
    { kind: 'bug', q: 'What happens?', code: `SELECT x FROM a UNION SELECT x FROM b ORDER BY x + 0;`, options: ['Sorted by x', 'Unsorted', 'ERROR', 'Sorted, NULL first'], answer: 2, explain: '<b>ERROR</b>: invalid UNION/INTERSECT/EXCEPT ORDER BY clause. Only output column names or positions are allowed. Wrap the union in a subquery.' }
  ],
  interview: [
    { q: 'UNION vs UNION ALL: semantics and cost?', a: '<p>UNION ALL concatenates the inputs. Postgres uses an Append node, which streams rows and needs no extra memory.</p><p>UNION also removes duplicate rows across the whole result, using Append + HashAggregate or Sort + Unique. That has three costs:</p><ul><li>memory proportional to the number of distinct rows;</li><li>possible spills to temp files;</li><li>usually no output until all input has been read.</li></ul>', fu: 'Does UNION remove duplicates that existed within a single branch? (Yes. It removes duplicates from the combined result.)', lvl: 'core' },
    { q: 'How are NULLs treated by set operations, and why is that different from joins?', a: '<p>Set operations compare rows with “IS NOT DISTINCT FROM” semantics, so NULL matches NULL. Joins use <code>=</code>, where NULL matches nothing. So <code>SELECT NULL INTERSECT SELECT NULL</code> returns one row. A join on NULL keys returns no rows.</p>', lvl: 'core' },
    { q: 'Explain INTERSECT ALL and EXCEPT ALL in terms of counts.', a: '<p>Take each distinct row, with l copies on the left and r on the right. INTERSECT ALL emits min(l, r) copies. EXCEPT ALL emits max(l − r, 0) copies. The plain versions emit 1 copy if that number is above 0. Postgres implements this with a SetOp node, hashed or sorted, that keeps two counters per group.</p>', lvl: 'core' },
    { q: 'How would you compare two tables for exact equality, including duplicates?', a: '<p><code>(A EXCEPT ALL B) UNION ALL (B EXCEPT ALL A)</code> must return no rows. Plain EXCEPT ignores how many copies of a row exist. For big tables, first compare <code>count(*)</code> and an order-independent hash, e.g. <code>sum(hashtext(t::text)::bigint)</code>.</p>', lvl: 'deep' },
    { q: 'Can a UNION be pushed down into partitions or use indexes?', a: '<ul><li>Postgres plans each branch on its own, so each branch can use its own indexes.</li><li>Outer WHERE conditions on a <code>UNION ALL</code> subquery are pushed down into the branches. For UNION, they are pushed down too when that is safe.</li><li>ORDER BY + LIMIT over UNION ALL can use a Merge Append of index-ordered branches and stop early.</li><li>Before PG17, UNION could not stream like that. PG17+ can feed presorted branches through Merge Append + Unique.</li></ul>', lvl: 'deep' },
    { q: 'How are output column names and types decided?', a: '<p>Names come from the first branch. Postgres resolves each column’s type across branches with the same rules as CASE:</p><ul><li>find a common type in the same type category;</li><li>prefer that category’s preferred type (e.g. numeric for int + numeric);</li><li>fail if the categories differ (int vs text).</li></ul><p>Untyped literals become text.</p>', lvl: 'core' },
    { q: 'What is the precedence of set operators?', a: '<p>INTERSECT binds tighter than UNION and EXCEPT. UNION and EXCEPT have equal precedence and are evaluated left to right. So <code>A EXCEPT B UNION C</code> means <code>(A EXCEPT B) UNION C</code>.</p>', lvl: 'core' },
    { q: 'When would you choose EXCEPT over NOT EXISTS?', a: '<p>EXCEPT compares whole rows across all columns and treats NULL as equal to NULL. That suits reconciliations.</p><p>NOT EXISTS lets you choose the join key and return other columns of the outer row. It can also use indexes for a selective anti join (a join that keeps rows with no match). For “ids in A but not in B”, NOT EXISTS with indexes is usually faster.</p>', lvl: 'deep' },
    { q: 'Why does UNION sometimes appear as Sort + Unique and sometimes as HashAggregate?', a: '<p>The planner estimates the cost of both. It picks hashing when the estimated distinct rows fit in <code>work_mem × hash_mem_multiplier</code> (default 2.0 since PG15). It picks sorting when they don’t fit, or when sorted output helps a later ORDER BY. A bad estimate of the distinct count can pick a hash that then spills to disk.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'JPA: UNION in JPQL / HQL', lang: 'java', code: `// Hibernate 6 HQL supports union / intersect / except (JPA 3.2 standardizes them)
@Query("""
  select p.customerId as customerId, p.amount as amount from CardPayment p
  union all
  select w.customerId, w.amount from WalletPayment w""")
List<PaymentView> allPayments();`, note: 'On Hibernate 5 or older Jakarta Persistence (JPA) providers, use a native query or a database view.' },
    { title: 'Data test (any test framework)', lang: 'sql', code: `-- union must not lose rows: fails if counts differ
SELECT (SELECT count(*) FROM card_payments) + (SELECT count(*) FROM wallet_payments)
     = (SELECT count(*) FROM all_payments_v) AS ok;` }
  ]
});
