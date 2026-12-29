IA.register({
  track: 'sql',
  slug: 'semi-anti-joins',
  title: 'Semi & anti joins: EXISTS, IN, NOT IN',
  tagline: '“Does a match exist?” is a different question from “give me the matches”. A <b>semi join</b> keeps each left row once and <b>stops at the first match</b>. An <b>anti join</b> keeps the rows with no match. <code>NOT IN</code> looks like an anti join, but one NULL in its list makes it return nothing.',
  tldr: {
    problem: 'Queries often filter on whether related rows exist: customers who ordered, users with no login, products (SKUs, stock keeping units) never sold. Written the wrong way, such a filter can:<ul><li>duplicate rows,</li><li>return nothing because of a single NULL,</li><li>or run a subquery once per row.</li></ul>',
    model: 'For each outer row, Postgres looks for a match on the inner side (it probes). <b>Semi</b>: output the row at the first match and stop looking. <b>Anti</b>: output it only if the probe finds nothing. <code>NOT IN</code> is not an anti join. It means <code>x &lt;&gt; ALL(list)</code>, evaluated with true, false and unknown (three-valued logic).',
    hook: '“The re-engagement campaign selected 0 users.” One guest order had <code>customer_id NULL</code>. That made <code>id NOT IN (SELECT customer_id …)</code> unknown for every customer.',
    facts: [
      { v: '≤ 1 row', l: 'per outer row from EXISTS or IN. A JOIN outputs one row per match, so it can multiply rows' },
      { v: '1 NULL', l: 'in a NOT IN subquery makes the condition unknown or false for every row. You get 0 rows' },
      { v: 'SubPlan', l: 'is how NOT IN runs (never as an anti join through PG18; PG19 can when no NULLs are possible). Postgres hashes it only if the subquery result fits in hash memory (<code>work_mem</code> × <code>hash_mem_multiplier</code>)' }
    ]
  },
  intro: {
    what: 'Often you don’t want data <i>from</i> another table. You only want to know whether a related row <b>exists</b>. “Customers who placed at least one order” is a <b>semi join</b>. “Customers who never ordered” is an <b>anti join</b>. SQL offers several ways to write each. They look interchangeable, but they handle duplicates and NULLs differently.',
    analogy: { icon: '🎟️', title: 'The guest list at the door', text: 'A bouncer checks each person against the list. As soon as he finds the name, he lets them in. He doesn’t read the rest of the list. If the name appears twice, he still lets the person in only once. That is EXISTS. Now imagine one line on the list is smudged and unreadable. “Is this person <i>not</i> on the list?” He can no longer be sure for anyone. That is NOT IN with a NULL.' },
    steps: [
      { t: 'EXISTS asks a yes/no question', d: 'Conceptually, the subquery runs once per customer. Its SELECT list doesn’t matter. Only whether any row comes back matters.', code: 'SELECT name FROM customers c\nWHERE EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id);' },
      { t: 'IN does the same with a list', d: '<code>id IN (SELECT customer_id FROM orders)</code> keeps a customer if its id appears in the list. A duplicate in the list doesn’t duplicate the customer.' },
      { t: 'NOT EXISTS = “no partner at all”', d: 'Negate it to find customers without orders. This is the safe way to write an anti join.', code: 'WHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id)' },
      { t: 'Beware NOT IN', d: 'If the list contains a NULL, <code>3 NOT IN (1, 2, NULL)</code> is <b>unknown</b>, not true. WHERE filters the row out. Use NOT EXISTS.' }
    ],
    widget: 'semi-anti-joins-intro',
    terms: [
      ['semi join', 'Keeps a left row once if at least one match exists. Never multiplies rows.'],
      ['anti join', 'Keeps a left row only if no match exists.'],
      ['correlated subquery', 'A subquery that refers to a column of the outer row (<code>o.customer_id = c.id</code>).'],
      ['three-valued logic', 'SQL conditions can be true, false or <b>unknown</b>. Any comparison with NULL is unknown. WHERE keeps only true.'],
      ['SubPlan', 'A subquery the planner could not turn into a join. Postgres runs it separately, either once per outer row or once into a hash table.']
    ]
  },
  visual: {
    title: 'Watch the probe: early exit, and the NOT IN NULL trap',
    caption: 'Pick a query form, and whether a guest order with <code>customer_id NULL</code> exists. Each step compares one customer with one order. Green = true, grey = false, amber = <b>unknown</b>. Faded orders were never examined, because the probe stopped at the first match. The plan box shows the plan node Postgres actually uses.'
  },
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers(id), amount numeric(10,2));
INSERT INTO customers VALUES (1,'Asha'),(2,'Ben'),(3,'Chen'),(4,'Dina');
INSERT INTO orders VALUES (101,1,250),(102,2,40),(103,1,80),(104,NULL,99);  -- 104 = guest checkout
-- bigger pair for EXPLAIN
CREATE TABLE big_c AS SELECT g AS id FROM generate_series(1,20000) g;
CREATE TABLE big_o AS SELECT g AS id, CASE WHEN g % 50 = 0 THEN NULL ELSE (g*7) % 25000 END AS customer_id FROM generate_series(1,40000) g;
ANALYZE;`,
    presets: [
      { label: 'EXISTS vs JOIN', sql: `-- semi join: Asha once\nSELECT c.name FROM customers c\nWHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)\nORDER BY 1;\n\n-- inner join: Asha twice (2 orders)\nSELECT c.name FROM customers c JOIN orders o ON o.customer_id = c.id\nORDER BY 1;`, note: '2 rows vs 3 rows. EXISTS and IN never duplicate the outer row.' },
      { label: 'NOT IN trap', sql: `SELECT name FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders);   -- 0 rows!\n\nSELECT 3 NOT IN (1, 2, NULL) AS three_not_in;     -- NULL (unknown)`, note: 'Chen and Dina have no orders, yet 0 rows come back. The guest order’s NULL makes every NOT IN test unknown.' },
      { label: 'Safe anti joins', sql: `SELECT name FROM customers c\nWHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)\nORDER BY 1;\n\nSELECT c.name FROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL\nORDER BY 1;\n\nSELECT name FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders WHERE customer_id IS NOT NULL)\nORDER BY 1;`, note: 'All three return Chen and Dina. Only the first two can run as an anti join.' },
      { label: 'Plan shapes', sql: `EXPLAIN (COSTS OFF) SELECT * FROM big_c c WHERE EXISTS (SELECT 1 FROM big_o o WHERE o.customer_id = c.id);\nEXPLAIN (COSTS OFF) SELECT * FROM big_c c WHERE NOT EXISTS (SELECT 1 FROM big_o o WHERE o.customer_id = c.id);\nEXPLAIN (COSTS OFF) SELECT * FROM big_c c WHERE id NOT IN (SELECT customer_id FROM big_o);`, note: 'You get a Hash (Right) Semi Join, then a Hash (Right) Anti Join, then a Seq Scan with a <code>hashed SubPlan</code> filter. PG17+ prints that filter as <code>NOT (ANY (id = (hashed SubPlan 1).col1))</code>. PG16 prints <code>NOT (hashed SubPlan 1)</code>.' },
      { label: 'NOT IN spills', sql: `SET work_mem = '64kB';\nEXPLAIN (COSTS OFF)\nSELECT * FROM big_c c WHERE id NOT IN (SELECT customer_id FROM big_o);\nRESET work_mem;`, note: 'The word <code>hashed</code> disappears. Postgres stores the subquery result (materializes it) and scans it <i>once per outer row</i>. Work grows as outer rows × subquery rows, O(N×M).' },
      { label: 'Empty list', sql: `SELECT NULL::int NOT IN (SELECT customer_id FROM orders WHERE false) AS null_not_in_empty,\n       NULL::int IN (1, 2)                                     AS null_in_list,\n       EXISTS (SELECT count(*) FROM orders WHERE false)          AS exists_count;`, note: 'NOT IN over an empty set is true, even for NULL. EXISTS over an aggregate is always true, because an aggregate always returns one row.' }
    ]
  },
  gotchas: [
    { trap: 'NOT IN with a nullable subquery', code: `WHERE id NOT IN (SELECT customer_id FROM orders)\n-- one NULL customer_id → 0 rows, forever`, why: '<code>x NOT IN (a, b, NULL)</code> means <code>x&lt;&gt;a AND x&lt;&gt;b AND x&lt;&gt;NULL</code>. The last term is unknown, so the whole expression is false or unknown. It is never true.', fix: 'Use <code>NOT EXISTS</code>. If you must keep NOT IN, add <code>WHERE customer_id IS NOT NULL</code> inside the subquery.' },
    { trap: 'NOT IN is not an anti join (before PG19)', why: 'Because of how NOT IN treats NULLs, the planner can’t turn it into an anti join (true through PG18), even when the column is NOT NULL. PG19 (November 2026) does convert it when it can prove that no NULLs are present. It runs as a <code>hashed SubPlan</code>. If the subquery result doesn’t fit in hash memory, it runs as a plain SubPlan, rescanned for every outer row.', fix: 'Write NOT EXISTS. Postgres can then use a hash, merge or nested-loop anti join, plus index lookups.' },
    { trap: 'LEFT JOIN … IS NULL on the wrong column', code: `LEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.amount IS NULL   -- also matches real orders with NULL amount!`, why: 'You must test a column that is never NULL in a real match. Even then, through PG18 only a column from the join condition (<code>o.customer_id</code>) gets an anti join. <code>o.id IS NULL</code> returns the right rows but runs as a join plus a Filter. PG19 recognizes more of these cases.', fix: 'Prefer NOT EXISTS. It states the intent, and it always gets the anti join.' },
    { trap: 'EXISTS around an aggregate is always true', code: `WHERE EXISTS (SELECT count(*) FROM orders o WHERE o.customer_id = c.id)`, why: 'An aggregate without GROUP BY always returns exactly one row, here with count = 0. So EXISTS is true for every customer.', fix: 'Drop the aggregate. Use <code>(SELECT count(*) …) &gt; 0</code> only if you really need the count.' },
    { trap: 'JOIN + DISTINCT to emulate a semi join', why: 'The join produces every match (Asha × 1,000 orders). DISTINCT then sorts or hashes them all to remove the copies. DISTINCT also merges outer rows that are legitimately equal.', fix: 'Use EXISTS or IN. The semi join stops at the first match.' },
    { trap: 'EXISTS under OR is not pulled up', code: `WHERE c.vip OR EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)`, why: 'Only EXISTS or IN at the top level of WHERE (joined by AND) become semi joins. Under OR they stay SubPlans. Often that is a <code>hashed SubPlan</code>; sometimes it runs once per row.', fix: 'Split it into a <code>UNION</code> of two queries. Or check EXPLAIN and keep the hashed SubPlan if it is cheap.' },
    { trap: 'Unqualified column in a subquery binds to the outer table', code: `SELECT * FROM customers\nWHERE id IN (SELECT id FROM orders_archive);  -- meant customer_id`, why: 'If the inner table has no such column, Postgres resolves the name from the <i>outer</i> query. You silently get a correlated subquery that is always true (always false with NOT IN).', fix: 'Always qualify columns in subqueries: <code>SELECT oa.customer_id FROM orders_archive oa</code>.' }
  ],
  scenarios: [
    { title: 'Win-back campaign mailed nobody',
      symptom: 'The nightly “customers with no orders in 90 days” job selected 0 rows, starting the day guest checkout shipped. No error appeared anywhere.',
      diagnose: `SELECT count(*) FROM orders\nWHERE customer_id IS NULL AND created_at > now() - interval '90 days';  -- > 0`,
      cause: 'The job used <code>WHERE id NOT IN (SELECT customer_id FROM orders WHERE …)</code>. The first guest order put a NULL in the list, so the test became unknown for every row.',
      fix: 'Rewrite it as NOT EXISTS. Add a data test that alerts when a “should never be empty” job returns 0 rows.',
      fixCode: `SELECT c.id FROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.id\n    AND o.created_at > now() - interval '90 days');` },
    { title: 'Purge job went from 4 seconds to 9 hours',
      symptom: 'A cleanup, <code>DELETE FROM files WHERE id NOT IN (SELECT file_id FROM attachments)</code>, ran fine for a year. Then it suddenly kept one CPU core at 100% all night.',
      diagnose: `EXPLAIN DELETE FROM files WHERE id NOT IN (SELECT file_id FROM attachments);\n-- before: Filter: (NOT (hashed SubPlan 1))\n-- after:  Filter: (NOT (SubPlan 1))  ->  Materialize`,
      cause: '<code>attachments</code> grew past what fits in hash memory (<code>work_mem</code> × <code>hash_mem_multiplier</code>). The planner dropped the hash. It now rescans the stored subquery result for each of the 3 million files: O(N×M).',
      fix: 'Rewrite it as NOT EXISTS. That runs as a Hash Anti Join, which can spill to disk in batches. Raising <code>work_mem</code> only delays the problem to a larger table size.',
      fixCode: `DELETE FROM files f\nWHERE NOT EXISTS (\n  SELECT 1 FROM attachments a WHERE a.file_id = f.id);` },
    { title: 'Report doubles after a “simplification”',
      symptom: 'A refactor replaced <code>WHERE id IN (SELECT user_id FROM logins WHERE …)</code> with a JOIN “for performance”. Active-user counts went up 6×.',
      diagnose: `SELECT user_id, count(*) FROM logins\nWHERE ts > now() - interval '30 days'\nGROUP BY 1 HAVING count(*) > 1 LIMIT 5;`,
      cause: 'A join outputs one row per login. IN is a semi join, so it outputs each user at most once.',
      fix: 'Go back to EXISTS or IN. Postgres already plans it as a semi join, or removes duplicates from the inner side first, so it was never slower.',
      fixCode: `SELECT count(*) FROM users u\nWHERE EXISTS (SELECT 1 FROM logins l\n  WHERE l.user_id = u.id AND l.ts > now() - interval '30 days');` }
  ],
  puzzles: [
    { kind: 'predict', q: 'With guest order 104 (customer_id NULL) in the table, how many rows?', code: `SELECT name FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders);`, options: ['0', '2 (Chen, Dina)', '4', 'ERROR'], answer: 0, explain: 'For Chen: <code>3&lt;&gt;1 AND 3&lt;&gt;2 AND 3&lt;&gt;1 AND 3&lt;&gt;NULL</code> = true AND … AND unknown = <b>unknown</b>. WHERE drops unknown rows, so you get <b>0 rows</b>.' },
    { kind: 'predict', q: 'Asha has 2 orders. How many rows?', code: `SELECT name FROM customers\nWHERE id IN (SELECT customer_id FROM orders);`, options: ['2', '3', '4', '0, because of the NULL'], answer: 0, explain: 'IN is a semi join, so it returns Asha and Ben once each. The NULL only breaks the <i>negated</i> form: <code>1 IN (1, NULL)</code> is true.' },
    { kind: 'predict', q: 'How many customers does this return?', code: `SELECT name FROM customers c\nWHERE EXISTS (SELECT count(*) FROM orders o WHERE o.customer_id = c.id);`, options: ['2', '4', '0', 'ERROR'], answer: 1, explain: 'An aggregate always returns one row, even when <code>count = 0</code>. So EXISTS is true for all <b>4</b>.' },
    { kind: 'predict', q: 'What does this return?', code: `SELECT NULL::int NOT IN (SELECT customer_id FROM orders WHERE false) AS r;`, options: ['NULL', 'true', 'false', 'ERROR'], answer: 1, explain: '<code>x &lt;&gt; ALL(empty set)</code> is <b>true</b>, because there is no comparison to fail. That holds even when x is NULL. The left NULL matters only if at least one comparison happens.' },
    { kind: 'predict', q: 'Someone meant <code>customer_id</code> but typed <code>id</code>. How many rows?', code: `SELECT name FROM customers\nWHERE id IN (SELECT id FROM orders);`, options: ['0', '2', '4', 'ERROR'], answer: 0, explain: 'Here <code>id</code> resolves to <code>orders.id</code> (101–104), and no customer has those ids: <b>0 rows</b>. If orders had no <code>id</code> column, it would bind to the outer <code>customers.id</code> and return all 4. Always qualify column names.' },
    { kind: 'predict', q: 'Customers without orders, written as LEFT JOIN. Rows?', code: `SELECT c.name FROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.id IS NULL;`, options: ['0', '2', '3', '4'], answer: 1, explain: 'Chen and Dina get NULL-padded rows, so <b>2</b>. The guest order’s NULL matches no customer, so here it does no harm, unlike with NOT IN.' }
  ],
  interview: [
    { q: 'EXISTS vs IN vs JOIN: when do they give different results?', a: '<p>EXISTS and IN (with a subquery) are both semi joins: each outer row appears at most once. A JOIN outputs one row per match. In their positive forms, EXISTS and IN are equivalent, and the planner treats them alike. They differ when negated. NOT IN follows three-valued logic, so a NULL breaks it. NOT EXISTS has no such problem.</p>', fu: 'Is IN with a literal list a semi join? (No. It becomes <code>= ANY(ARRAY[…])</code>, a plain filter.)', lvl: 'core' },
    { q: 'Explain exactly why NOT IN returns no rows when the subquery contains NULL.', a: '<p><code>x NOT IN (S)</code> is <code>x &lt;&gt; ALL(S)</code>, an AND over every element. A comparison with NULL is unknown. <code>true AND unknown</code> is unknown, and <code>false AND unknown</code> is false. So the result is never true, and WHERE keeps only true rows. Edge case: if S is empty, the result is true for every x, including NULL.</p>', lvl: 'core' },
    { q: 'Why can’t Postgres (through PG18) plan NOT IN as an anti join, even when the column is NOT NULL?', a: '<p>An anti join returns the outer row when no match exists. NOT IN must instead return unknown (drop the row) in two cases: the outer value is NULL and the set is non-empty, or the set contains NULL. Through PG18, the planner doesn’t try to prove both sides can’t be NULL (PG19 does, and then uses an anti join). So NOT IN stays an <code>ANY</code> SubPlan. Postgres hashes it if the result fits in hash memory. Otherwise it stores the result and rescans it per row.</p>', fu: 'What does the plan look like when it doesn’t fit? (<code>Filter: (NOT (SubPlan 1))</code> over a Materialize node.)', lvl: 'deep' },
    { q: 'What plan shapes can a semi join take?', a: '<ul><li>Hash Semi Join.</li><li>Merge Semi Join.</li><li>Nested Loop Semi Join, often with an inner index scan that stops at the first hit.</li><li>“Unique-ify, then join”: a HashAggregate or Unique node removes duplicates from the inner side, then a regular inner join runs. This lets the planner put the small, de-duplicated input on either side of the join.</li></ul>', lvl: 'deep' },
    { q: 'What is a “Hash Right Anti Join”?', a: '<p>In PG16+, Postgres can build the hash table on the <i>outer</i> side (the side whose rows it keeps). It probes that table with the inner side and marks each matched entry. At the end it outputs the unmarked entries. The planner picks this when the outer side is the smaller one.</p>', lvl: 'deep' },
    { q: 'When is LEFT JOIN … WHERE x IS NULL planned as an anti join?', a: '<p>When the planner can prove that x is NULL only in padded rows. Through PG18, that means x appears in a strict join condition (one that is never true when its input is NULL), e.g. <code>o.customer_id</code> from <code>ON o.customer_id = c.id</code>. Testing the primary key (<code>o.id IS NULL</code>) returns the right rows. But it runs as a Hash Join plus a Filter, so it builds every match first. PG19 converts more LEFT JOINs. NOT EXISTS always gets the anti join.</p>', lvl: 'deep' },
    { q: 'Where does the semi join’s “early exit” really save work?', a: '<p>In a nested loop with an inner index scan, the probe stops after the first index hit. It doesn’t walk every matching row. In a hash semi join, the probe of a hash bucket stops at the first match. With 1,000 orders per customer, the JOIN + DISTINCT alternative reads 999 extra rows per customer and then throws them away.</p>', lvl: 'core' },
    { q: 'Correlated subquery in WHERE: is it always executed once per row?', a: '<p>No. The planner rewrites EXISTS and IN at the top level of an AND list into semi or anti joins (it pulls them up). These stay SubPlans:</p><ul><li>subqueries under OR,</li><li>subqueries in the SELECT list,</li><li>subqueries with constructs that block pull-up (LIMIT with OFFSET, volatile functions, some aggregates).</li></ul><p>A SubPlan may be hashed (an uncorrelated ANY) or run once per row.</p>', lvl: 'deep' },
    { q: 'How would you write “users with no login in 30 days” for a 100M-row logins table?', a: '<p>Use <code>NOT EXISTS (SELECT 1 FROM logins l WHERE l.user_id = u.id AND l.ts &gt; now() - interval \'30 days\')</code> with an index on <code>(user_id, ts)</code>. Postgres can then run a nested-loop anti join, whose index probe stops at the first recent login. If it must scan most users anyway, it picks a hash anti join instead.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring Data: NOT IN with a collection parameter', lang: 'java', code: `// DANGER: a null element makes the predicate unknown for every row,
// and an empty collection renders differently across Hibernate versions.
@Query("select u from User u where u.id not in :ids")
List<User> findAllExcept(@Param("ids") Collection<Long> ids);

// Safer for "not referenced by another table": NOT EXISTS in JPQL
@Query("""
  select u from User u
  where not exists (select 1 from Login l where l.user = u and l.ts > :since)""")
List<User> inactiveSince(@Param("since") Instant since);`, note: 'Handle empty collections in the service layer. For large id sets from Java, pass an array. <code>WHERE id &lt;&gt; ALL(?::bigint[])</code> keeps one prepared-statement text for any list size.' },
    { title: 'JDBC: one plan shape for any list size', lang: 'java', code: `try (var ps = conn.prepareStatement(
    "SELECT id, name FROM customers WHERE id = ANY(?)")) {
  ps.setArray(1, conn.createArrayOf("int4", ids.toArray()));
  try (var rs = ps.executeQuery()) { /* ... */ }
}`, note: 'An IN list with N placeholders produces a different statement text for every N. Each one is prepared and cached separately.' }
  ]
});
