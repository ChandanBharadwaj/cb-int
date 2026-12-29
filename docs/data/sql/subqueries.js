IA.register({
  track: 'sql',
  slug: 'subqueries',
  title: 'Subqueries & correlation',
  tagline: 'A subquery is a query used as a value, a list or a table inside another query. In production, one question matters: <b>how many times does it run?</b> It may run once, once per outer row, or not at all, because the planner rewrote it into a join.',
  tldr: {
    problem: 'A harmless-looking <code>(SELECT … WHERE x.id = o.id)</code> in the SELECT list runs once per row, so a million rows means a million runs. A scalar subquery that “always returns one row” returns two after a data fix. The query then fails with an error, and the endpoint goes down.',
    model: '<ul><li><b>Uncorrelated</b> (doesn’t use outer columns): runs once (InitPlan), or once into a hash table (hashed SubPlan).</li><li><b>Correlated</b> (uses outer columns): re-runs per outer row (SubPlan), unless the planner <b>pulls it up</b> (rewrites it) into a join.</li><li>EXISTS and IN usually become semi joins. Scalar subqueries and NOT IN do not.</li></ul>',
    hook: '“Why does EXPLAIN show <code>SubPlan 1 … loops=840000</code>?” Because Postgres ran a correlated scalar subquery once per row.',
    facts: [
      { v: '> 1 row', l: 'from a scalar subquery is a runtime ERROR. 0 rows silently becomes NULL' },
      { v: 'semi join', l: 'what EXISTS and IN (subquery) usually become. NOT IN never becomes an anti join (through PG18)' },
      { v: 'NULL', l: 'what <code>x = ANY(…)</code> returns when nothing matches but the list holds a NULL' }
    ]
  },
  intro: {
    what: 'A <b>subquery</b> is a SELECT in parentheses inside another query. The inner query answers a small question, like “what’s the average order?” or “which customers had refunds?”. The outer query uses that answer as a value, a list to check against, or a temporary table.',
    analogy: { icon: '🪆', title: 'Asking a colleague mid-task', text: 'You’re filtering a list and need the average. You ask a colleague once and reuse the answer: uncorrelated. Now suppose you ask “what’s the average <i>for this customer</i>?” for every row. The colleague answers again each time: correlated.' },
    steps: [
      { t: 'A subquery as a value', d: 'It returns exactly one row and one column.', code: 'SELECT id FROM orders\nWHERE amount > (SELECT avg(amount) FROM orders);' },
      { t: 'A subquery as a list', d: 'Use <code>IN</code> or <code>EXISTS</code> to test membership.', code: 'SELECT * FROM orders o\nWHERE EXISTS (SELECT 1 FROM refunds r WHERE r.order_id = o.id);' },
      { t: 'A subquery as a table', d: 'Put it in FROM and give it an alias.', code: 'SELECT * FROM (SELECT customer_id, sum(amount) s\n              FROM orders GROUP BY 1) t WHERE s > 100;' },
      { t: 'Correlated = refers to the outer row', d: '<code>o.customer_id</code> inside the parentheses ties the inner query to the current outer row. So Postgres evaluates it again for each outer row, unless the planner can rewrite it.' }
    ],
    widget: 'subqueries-intro',
    terms: [
      ['scalar subquery', 'Returns one value (one row, one column). You can use it anywhere an expression fits.'],
      ['correlated', 'References columns of the outer query. In principle, it is re-evaluated for each outer row.'],
      ['InitPlan', 'EXPLAIN node for an uncorrelated subquery that runs once.'],
      ['SubPlan', 'EXPLAIN node for a subquery evaluated per row. A “hashed SubPlan” runs once into a hash table instead.'],
      ['semi join', 'A join that keeps each outer row once if any match exists. EXISTS becomes this. An anti join is the reverse: it keeps rows with no match.']
    ]
  },
  visual: {
    title: 'How often does the inner query run?',
    caption: 'Pick a query shape and press Play. Watch the counter of inner executions. Switch to “imagine 1,000,000” to see what the same shape costs at production scale.'
  },
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text);
INSERT INTO customers SELECT g, 'c' || g FROM generate_series(1, 1000) g;
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers, amount int);
INSERT INTO orders SELECT g, 1 + g % 1000, (g * 7919) % 997 FROM generate_series(1, 20000) g;
CREATE INDEX ON orders (customer_id);
CREATE TABLE refunds (order_id int, reason text);
INSERT INTO refunds SELECT g, 'damaged' FROM generate_series(1, 20000, 97) g;
INSERT INTO refunds VALUES (NULL, 'manual adjustment');
ANALYZE;`,
    presets: [
      { label: 'Uncorrelated → InitPlan', sql: `EXPLAIN (COSTS OFF)\nSELECT id FROM orders WHERE amount > (SELECT avg(amount) FROM orders);`, note: 'The InitPlan runs once. Its result becomes a parameter, <code>$0</code> (shown as <code>(InitPlan 1).col1</code> in PG17+).' },
      { label: 'Correlated → SubPlan', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)\nSELECT id FROM orders o\nWHERE amount > (SELECT avg(amount) FROM orders o2 WHERE o2.customer_id = o.customer_id);`, note: 'Look at <code>loops=</code> under SubPlan. It shows one execution per outer row (20,000).' },
      { label: 'Rewrite: window', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)\nSELECT id FROM (\n  SELECT id, amount, avg(amount) OVER (PARTITION BY customer_id) AS cust_avg\n  FROM orders) s\nWHERE amount > cust_avg;`, note: 'One pass over the rows in customer order (from an index here, otherwise one sort). Same result as the correlated version.' },
      { label: 'N+1 in SELECT', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)\nSELECT c.id,\n  (SELECT count(*) FROM orders o WHERE o.customer_id = c.id) AS n_orders,\n  (SELECT max(amount) FROM orders o WHERE o.customer_id = c.id) AS max_amt\nFROM customers c;`, note: 'Two SubPlans × 1,000 customers = 2,000 index lookups. A LEFT JOIN to a GROUP BY (or a LATERAL join) does it in one pass.' },
      { label: 'Decorrelation', sql: `EXPLAIN (COSTS OFF)\nSELECT count(*) FROM orders o WHERE EXISTS (SELECT 1 FROM refunds r WHERE r.order_id = o.id);\n\nEXPLAIN (COSTS OFF)\nSELECT count(*) FROM orders o WHERE o.id IN (SELECT order_id FROM refunds);\n\nEXPLAIN (COSTS OFF)\nSELECT count(*) FROM orders o WHERE o.id NOT IN (SELECT order_id FROM refunds);`, note: 'EXISTS and IN become a semi join (or a join on a de-duplicated inner side). NOT IN becomes a hashed SubPlan, never an anti join.' },
      { label: 'ANY / ALL with NULL', sql: `SELECT 3 = ANY (ARRAY[1,2,NULL])    AS any_no_match,\n       1 = ANY (ARRAY[1,NULL])      AS any_match,\n       3 <> ALL (ARRAY[1,2,NULL])   AS all_with_null,\n       3 > ALL ('{}'::int[])        AS all_empty,\n       3 = ANY ('{}'::int[])        AS any_empty;`, note: 'A match makes ANY true, whatever NULLs the list holds. No match plus a NULL gives NULL. ALL over an empty set is true.' }
    ]
  },
  gotchas: [
    { trap: 'Scalar subquery returns more than one row', code: `SELECT o.id, (SELECT r.reason FROM refunds r WHERE r.order_id = o.id)\nFROM orders o;\n-- ERROR: more than one row returned by a subquery used as an expression`, why: 'It works for months, until the first order gets a second refund. Postgres raises the error at runtime, only when it reaches such a row.', fix: '<p>Say which row or value you want:</p><ul><li><code>max(…)</code> or <code>string_agg(…)</code></li><li><code>ORDER BY … LIMIT 1</code></li><li>a LATERAL join</li></ul><p>If it really must be one row, enforce that with a UNIQUE constraint.</p>' },
    { trap: 'A scalar subquery in SELECT is a hidden N+1', why: 'N+1 means one query for the list, plus one more per row. Each correlated scalar subquery runs once per output row. Postgres (through PG18) doesn’t rewrite scalar subqueries into joins (decorrelate them).', fix: 'LEFT JOIN a pre-aggregated subquery. Or use <code>LEFT JOIN LATERAL (…) ON true</code>, which computes several columns in one go.' },
    { trap: 'NOT IN with a NULL in the subquery', code: `WHERE id NOT IN (SELECT order_id FROM refunds)  -- one NULL → 0 rows`, why: '<code>x &lt;&gt; ALL (list with NULL)</code> is NULL, never true. The planner also can’t turn it into an anti join.', fix: 'Use <code>NOT EXISTS</code>. It handles NULLs correctly and becomes an anti join (often a Hash Anti Join).' },
    { trap: 'Correlated subquery referencing the wrong table', code: `SELECT * FROM orders o\nWHERE customer_id IN (SELECT customer_id FROM refunds);  -- refunds has no customer_id!`, why: 'If an unqualified column doesn’t exist in the inner table, Postgres resolves it to the <b>outer</b> table. The predicate becomes <code>o.customer_id IN (o.customer_id, …)</code>. That is true for every row, as long as refunds has at least one row.', fix: 'Always qualify columns inside subqueries. Writing <code>r.customer_id</code> would have raised an error.' },
    { trap: 'Zero rows → NULL, silently', why: 'A scalar subquery that finds nothing returns NULL. <code>amount &gt; NULL</code> is unknown, so WHERE drops the row without any error.', fix: 'Use COALESCE where a default makes sense. Test the empty case.' },
    { trap: 'IN (subquery) vs = ANY(array) are planned differently', why: '<code>IN (SELECT …)</code> can become a semi join. <code>= ANY($1::int[])</code> with a bound array is a filter or index condition on a fixed list, not a join.', fix: 'To pass a large id list from Java, use <code>= ANY(?)</code> with one array parameter. It beats an IN list with 5,000 placeholders: one cached plan, and no huge statement text to parse.' }
  ],
  scenarios: [
    { title: 'Order history endpoint: p99 from 40 ms to 9 s after a feature',
      symptom: 'A feature added a column, “last refund reason”, to the order list query. Requests for big customers started timing out.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS) SELECT o.*,\n  (SELECT reason FROM refunds r WHERE r.order_id = o.id ORDER BY created DESC LIMIT 1)\nFROM orders o WHERE o.customer_id = $1;\n-- SubPlan 1 (actual rows=1 loops=84000)  -> Seq Scan on refunds`,
      cause: 'A correlated scalar subquery ran once per order, and <code>refunds.order_id</code> had no index. That meant 84,000 sequential scans.',
      fix: 'Add the index. Move the lookup into a LATERAL join, so the per-row work is visible in the query and in review.',
      fixCode: `CREATE INDEX CONCURRENTLY ON refunds (order_id, created DESC);\nSELECT o.*, r.reason FROM orders o\nLEFT JOIN LATERAL (SELECT reason FROM refunds r WHERE r.order_id = o.id\n                   ORDER BY created DESC LIMIT 1) r ON true\nWHERE o.customer_id = $1;` },
    { title: 'Invoice PDF job crashed on one customer',
      symptom: '<code>ERROR: more than one row returned by a subquery used as an expression</code>. It hit only one tenant, after an address-import script ran.',
      diagnose: `SELECT customer_id, count(*) FROM addresses\nWHERE kind = 'billing' GROUP BY 1 HAVING count(*) > 1;`,
      cause: 'The query assumed one billing address per customer: <code>(SELECT line1 FROM addresses WHERE customer_id = c.id AND kind = \'billing\')</code>. The import created duplicates, and nothing enforced uniqueness.',
      fix: 'Clean up the duplicates, then enforce the assumption in the schema.',
      fixCode: `CREATE UNIQUE INDEX one_billing_address ON addresses (customer_id) WHERE kind = 'billing';` },
    { title: 'Bulk “delete orphaned files” deleted every file',
      symptom: 'A cleanup job removed all rows from <code>files</code>, not only the orphans.',
      diagnose: `DELETE FROM files WHERE id IN (SELECT id FROM attachments);\n-- attachments has file_id, not id: "id" resolved to files.id`,
      cause: 'The unqualified inner column resolved to the outer table. So the subquery returned <code>files.id</code> for every row of attachments. The test was always true while attachments had any rows. (The logic was also inverted: “IN” instead of “NOT EXISTS”.)',
      fix: '<ul><li>Qualify every column in subqueries.</li><li>Run destructive jobs as SELECT count(*) first.</li><li>Use NOT EXISTS to find “orphans”.</li></ul>',
      fixCode: `DELETE FROM files f\nWHERE NOT EXISTS (SELECT 1 FROM attachments a WHERE a.file_id = f.id);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'refunds holds one row per refunded order, plus one manual row whose order_id is NULL. Result?', code: `SELECT count(*) FROM orders WHERE id NOT IN (SELECT order_id FROM refunds);`, options: ['19,793', '20,000', '0', 'Error'], answer: 2, explain: 'One NULL in the list makes <code>NOT IN</code> unknown for every id that isn’t found. WHERE drops unknown rows: <b>0</b>.' },
    { kind: 'predict', q: 'And with NOT EXISTS?', code: `SELECT count(*) FROM orders o\nWHERE NOT EXISTS (SELECT 1 FROM refunds r WHERE r.order_id = o.id);`, options: ['19,793', '20,000', '0', '19,794'], answer: 0, explain: '207 orders have a refund (1, 98, 195, …), so <b>19,793</b> don’t. The NULL row matches nothing and does no harm.' },
    { kind: 'bug', q: 'Add a second refund for order 1, then run this. What happens?', code: `INSERT INTO refunds VALUES (1, 'again');\nSELECT o.id, (SELECT reason FROM refunds r WHERE r.order_id = o.id) AS reason\nFROM orders o WHERE o.id <= 2;`, options: ['2 rows, reason for order 1 is arbitrary', '3 rows', 'ERROR: more than one row returned by a subquery', 'reason is NULL'], answer: 2, explain: 'A scalar subquery must return at most one row. Order 1 now has two refunds, so the query fails with a runtime <b>error</b>.' },
    { kind: 'predict', q: 'Result?', code: `SELECT 3 = ANY (ARRAY[1, 2, NULL]) AS a, 3 > ALL ('{}'::int[]) AS b;`, options: ['false, false', 'NULL, true', 'false, true', 'NULL, NULL'], answer: 1, explain: 'No match, but a NULL is present, gives <b>NULL</b>. ALL over an empty set is <b>true</b>, because no element fails the test.' },
    { kind: 'predict', q: 'What do these scalar subqueries return for a customer id that has no orders?', code: `SELECT (SELECT max(amount) FROM orders WHERE customer_id = -1) AS a,\n       (SELECT amount FROM orders WHERE customer_id = -1) AS b;`, options: ['0 and 0', 'NULL and NULL', 'NULL and ERROR', '0 and NULL'], answer: 1, explain: '<code>max</code> over no rows is NULL. A scalar subquery that returns no rows is also NULL: <b>NULL, NULL</b>.' },
    { kind: 'concept', q: 'Which of these does Postgres 18 typically turn into a join?', options: ['WHERE x > (SELECT avg(…) … correlated)', 'WHERE EXISTS (SELECT 1 … correlated)', 'SELECT (SELECT count(*) … correlated)', 'WHERE id NOT IN (SELECT …)'], answer: 1, explain: 'The planner pulls EXISTS (and IN) subqueries up into semi joins. Correlated scalar subqueries and NOT IN stay SubPlans.' }
  ],
  interview: [
    { q: 'Correlated vs uncorrelated subquery?', a: '<ul><li><b>Uncorrelated</b>: independent of the outer row. Postgres runs it once (InitPlan), or once into a hash table (hashed SubPlan).</li><li><b>Correlated</b>: references outer columns. Its meaning is “evaluate per row”. Postgres does run it per row, unless the planner pulls it up into a join.</li></ul>', lvl: 'core' },
    { q: 'Which subqueries does Postgres decorrelate?', a: '<ul><li>EXISTS and <code>IN (SELECT …)</code> subqueries in WHERE or ON become semi joins, when the subquery is simple enough. NOT EXISTS becomes an anti join. Correlated IN is pulled up only from PG17.</li><li>Scalar subqueries (in SELECT, or compared with &gt; or =) stay SubPlans.</li><li>NOT IN is never an anti join through PG18, because a NULL in the list changes its result. PG19 can use one when it proves there are no NULLs.</li></ul>', fu: 'How do you spot it? (EXPLAIN: “SubPlan” vs “Semi Join”.)', lvl: 'deep' },
    { q: 'What happens if a scalar subquery returns 2 rows? 0 rows?', a: '<p>2 rows: a runtime error, “more than one row returned by a subquery used as an expression”. 0 rows: NULL. Both depend on the data, so tests with tidy data won’t catch them.</p>', lvl: 'core' },
    { q: 'Why is a subquery in the SELECT list dangerous?', a: '<p>It runs once per output row. That is an ORM-style N+1 inside one statement, so Application Performance Monitoring (APM) tools see a single query. It is fine for 20 rows with an index. For 100k rows, or without an index, it can take seconds. A LEFT JOIN to an aggregate, or a LATERAL join, does a single pass.</p>', lvl: 'core' },
    { q: 'Explain ANY/ALL with NULLs.', a: '<ul><li><code>x = ANY(S)</code>: true if any element equals x. Otherwise NULL if S contains a NULL. Otherwise false.</li><li><code>x &lt;&gt; ALL(S)</code>: false if any element equals x. Otherwise NULL if S contains a NULL. Otherwise true.</li><li><code>NOT IN</code> is the same as <code>&lt;&gt; ALL</code>.</li><li>Empty S: ANY gives false, ALL gives true.</li></ul>', lvl: 'core' },
    { q: 'IN vs EXISTS in Postgres: is one faster?', a: '<p>For positive checks, both usually become the same semi join. The difference is in negative checks:</p><ul><li>NOT EXISTS becomes an anti join and handles NULLs correctly.</li><li>NOT IN becomes a hashed SubPlan, and one NULL in the list returns zero rows. If the hash table won’t fit in <code>work_mem</code> (the per-operation memory limit), the planner picks a plain SubPlan, which is slow.</li></ul>', lvl: 'core' },
    { q: 'How would you rewrite a correlated aggregate subquery?', a: '<ul><li>A window function (<code>avg(x) OVER (PARTITION BY k)</code>) when you compare a row to its group.</li><li>A join to a <code>GROUP BY</code> derived table.</li><li>A LATERAL join when you need the top N per row.</li></ul>', lvl: 'core' },
    { q: 'What’s the outer-reference trap in subqueries?', a: '<p>If an unqualified column is missing from the inner tables, Postgres resolves it to an outer table. The subquery silently becomes correlated, and the condition is often always true. Qualify every column inside subqueries.</p>', lvl: 'deep' },
    { q: 'What’s a hashed SubPlan?', a: '<p>Take an uncorrelated <code>IN</code> or <code>NOT IN</code> that wasn’t pulled up. Postgres runs the subquery once and stores the results in an in-memory hash table. Then it probes the table once per outer row. If the planner estimates the result won’t fit in <code>work_mem</code> (times <code>hash_mem_multiplier</code>, PG13+), it picks a plain SubPlan instead. That plan rescans the whole subquery for every outer row.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'JPQL subquery vs a join fetch', lang: 'java', code: `// generates a correlated scalar subquery per Customer row
@Query("""
  select new com.acme.CustomerStats(c.id,
      (select count(o) from Order o where o.customer = c))
  from Customer c""")
List<CustomerStats> statsSlow();

// one pass: left join + group by
@Query("""
  select new com.acme.CustomerStats(c.id, count(o))
  from Customer c left join c.orders o group by c.id""")
List<CustomerStats> statsFast();` },
    { title: 'Large id lists: one array parameter', lang: 'java', code: `// instead of IN (?, ?, ..., ?) with 5,000 placeholders:
List<Order> rows = jdbc.query(
    "SELECT * FROM orders WHERE id = ANY (?)",
    ps -> ps.setArray(1, ps.getConnection().createArrayOf("int8", ids.toArray())),
    orderMapper);`, note: 'One statement text means one cached prepared plan. It also avoids the wire protocol’s limit of 65,535 parameters per statement.' }
  ]
});
