IA.register({
  track: 'sql',
  slug: 'lateral-top-n',
  title: 'LATERAL joins & top-N per group',
  tagline: '<code>LATERAL</code> is a <b>for-each loop</b> in SQL. For every row on the left, Postgres runs the subquery, and the subquery may refer to that row. Add <code>ORDER BY … LIMIT n</code> and the right index. Then “latest 3 orders per customer” costs 3 index reads per customer, instead of a sort of the whole table.',
  tldr: {
    problem: '“Latest N per group” is one of the most common queries in any app: the last 5 messages per chat, or the newest price per product (SKU, stock keeping unit). The obvious window-function version sorts every row in the table to keep a handful.',
    model: 'Postgres runs <code>FROM customers c CROSS JOIN LATERAL (SELECT … WHERE o.customer_id = c.id ORDER BY created_at DESC LIMIT 3)</code> as a Nested Loop. Its inner side is a <code>Limit → Index Scan</code> that receives <code>c.id</code> as a parameter. Cost ≈ customers × (one index lookup + N rows).',
    hook: 'An inbox query took 4 s with ROW_NUMBER over 30 million messages. It took 6 ms with LATERAL plus an index on <code>(thread_id, created_at DESC)</code>. Same result (illustrative numbers).',
    facts: [
      { v: 'O(G·N)', l: 'rows read by LATERAL + LIMIT with a matching index (G groups, N per group). ROW_NUMBER reads O(total rows)' },
      { v: 'ON true', l: 'is required syntax for <code>LEFT JOIN LATERAL</code>. It keeps outer rows whose subquery returns nothing' },
      { v: 'PG15+', l: 'a window “Run Condition” stops output once rn ≤ N fails. The window node (WindowAgg) still reads every input row' }
    ]
  },
  intro: {
    what: 'Normally each item in <code>FROM</code> is independent: a subquery there can’t see the other tables. <code>LATERAL</code> lifts that rule. A LATERAL subquery can use columns from the tables listed <b>before</b> it. So it runs once <b>per row</b> of those tables, like the body of a for-each loop.',
    analogy: { icon: '📬', title: 'Checking each mailbox', text: 'You walk down a row of mailboxes (customers). At each one you take out the <i>3 newest letters</i> (orders) and move on. You never pile the whole street’s letters on one table and sort them. The letters in each box are already stacked newest-on-top (the index), so you grab the top 3.' },
    steps: [
      { t: 'The problem', d: '“For each customer, their 2 latest orders.” <code>GROUP BY</code> can’t return 2 rows per group. A plain subquery in FROM can’t see <code>c.id</code>.' },
      { t: 'LATERAL = for each row', d: 'The subquery refers to <code>c.id</code>, so Postgres evaluates it once per customer.', code: 'SELECT c.name, o.id, o.created_at\nFROM customers c\nCROSS JOIN LATERAL (\n  SELECT * FROM orders o\n  WHERE o.customer_id = c.id\n  ORDER BY o.created_at DESC\n  LIMIT 2) o;' },
      { t: 'Keep customers with no orders', d: 'CROSS JOIN LATERAL drops a customer whose subquery returns nothing. <code>LEFT JOIN LATERAL (…) o ON true</code> keeps that customer, with NULLs.' },
      { t: 'Make it fast', d: 'With an index whose order matches the subquery, each loop reads exactly 2 entries and stops.', code: 'CREATE INDEX ON orders (customer_id, created_at DESC);' }
    ],
    widget: 'lateral-top-n-intro',
    terms: [
      ['LATERAL', 'A FROM item that may reference columns of earlier FROM items. Postgres evaluates it once per outer row.'],
      ['top-N per group', 'The first N rows of each group in some order, e.g. the latest 3 orders per customer.'],
      ['ON true', 'A join condition that is always true. The LATERAL subquery already does the matching.'],
      ['composite index', 'An index on several columns, sorted by the first column, then by the second, and so on: <code>(customer_id, created_at DESC)</code>.'],
      ['Nested Loop', 'A plan node. For each outer row, it runs the inner plan with that row’s values as parameters.']
    ]
  },
  visual: {
    title: 'Watch the loop: one subquery per customer',
    caption: 'For each customer, the LATERAL subquery runs with that customer’s <code>c.id</code>. Toggle the index to compare “read N entries and stop” with “scan everything, sort, keep N”. Toggle <code>LEFT JOIN … ON true</code> to keep Chen, who has no orders. Watch the <b>rows read</b> counter.'
  },
  extras: [
    { id: 'lateral-top-n-compare', title: 'Three ways to do top-N per group', label: 'compare', caption: 'Pick N and the data shape. The table estimates the rows each approach reads and sorts. The numbers model the plan shapes Postgres produces (checked with EXPLAIN ANALYZE in the playground). They are not a benchmark.' }
  ],
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int NOT NULL REFERENCES customers(id), created_at date NOT NULL, amount int);
INSERT INTO customers VALUES (1,'Asha'),(2,'Ben'),(3,'Chen'),(4,'Dina');
INSERT INTO orders VALUES
 (101,1,'2026-01-05',250),(102,1,'2026-02-11',80),(103,1,'2026-03-02',40),(104,1,'2026-03-02',15),
 (105,2,'2026-01-20',60),(106,2,'2026-02-28',90),
 (107,4,'2026-02-01',30),(108,4,'2026-02-15',70),(109,4,'2026-03-09',20);
CREATE INDEX orders_cust_created ON orders (customer_id, created_at DESC);
-- bigger copy for EXPLAIN
CREATE TABLE bc AS SELECT g AS id FROM generate_series(1,500) g;
CREATE TABLE bo AS SELECT g AS id, g % 500 + 1 AS customer_id, timestamptz '2026-01-01' + g * interval '1 minute' AS created_at FROM generate_series(1,20000) g;
ANALYZE;`,
    presets: [
      { label: 'LATERAL top-2', sql: `SELECT c.name, o.id, o.created_at\nFROM customers c\nCROSS JOIN LATERAL (\n  SELECT id, created_at FROM orders o\n  WHERE o.customer_id = c.id\n  ORDER BY created_at DESC, id DESC   -- tiebreaker!\n  LIMIT 2) o\nORDER BY c.name, o.created_at DESC;`, note: 'Chen has no orders and disappears. Asha’s orders 103 and 104 share a date, so the <code>id</code> tiebreaker decides.' },
      { label: 'LEFT … ON true', sql: `SELECT c.name, o.id, o.created_at\nFROM customers c\nLEFT JOIN LATERAL (\n  SELECT id, created_at FROM orders o\n  WHERE o.customer_id = c.id\n  ORDER BY created_at DESC, id DESC LIMIT 2) o ON true\nORDER BY c.name, o.created_at DESC;`, note: 'Chen is back, with NULLs. LEFT JOIN requires a join condition, so you write <code>ON true</code>.' },
      { label: 'ROW_NUMBER', sql: `SELECT name, id, created_at FROM (\n  SELECT c.name, o.id, o.created_at,\n         row_number() OVER (PARTITION BY o.customer_id\n                            ORDER BY o.created_at DESC, o.id DESC) AS rn\n  FROM customers c JOIN orders o ON o.customer_id = c.id) t\nWHERE rn <= 2\nORDER BY name, created_at DESC;`, note: 'Same rows. This version numbers every order first, then filters. See <a href="window-ranking.html">Window functions</a>.' },
      { label: 'DISTINCT ON (top-1)', sql: `SELECT DISTINCT ON (o.customer_id) c.name, o.id, o.created_at\nFROM orders o JOIN customers c ON c.id = o.customer_id\nORDER BY o.customer_id, o.created_at DESC, o.id DESC;`, note: 'A Postgres-only shortcut for N = 1. The ORDER BY must start with the DISTINCT ON expressions.' },
      { label: 'EXPLAIN plans', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)\nSELECT c.id, o.* FROM bc c\nCROSS JOIN LATERAL (SELECT * FROM bo WHERE bo.customer_id = c.id\n                    ORDER BY created_at DESC LIMIT 3) o;\n\nCREATE INDEX ON bo (customer_id, created_at DESC);\nANALYZE bo;\nEXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)\nSELECT c.id, o.* FROM bc c\nCROSS JOIN LATERAL (SELECT * FROM bo WHERE bo.customer_id = c.id\n                    ORDER BY created_at DESC LIMIT 3) o;`, note: 'Before: <code>Limit → Sort → Seq Scan (loops=500)</code>, so Postgres scans the whole table 500 times. After: <code>Limit → Index Scan (loops=500, rows=3)</code>.' },
      { label: 'LATERAL + function', sql: `-- functions in FROM are implicitly LATERAL\nSELECT c.name, d::date AS day\nFROM customers c,\n     generate_series(date '2026-03-01', date '2026-03-03', interval '1 day') d\nWHERE c.id <= 2\nORDER BY 1, 2;`, note: '<code>generate_series(…)</code> could also use <code>c</code>’s columns without the LATERAL keyword.' }
    ]
  },
  gotchas: [
    { trap: 'CROSS JOIN LATERAL silently drops groups with no rows', why: 'If the subquery returns 0 rows for a customer, there is nothing to pair with. The customer vanishes, exactly as in an inner join.', fix: 'Write <code>LEFT JOIN LATERAL (…) x ON true</code>.' },
    { trap: 'Index column order doesn’t match the subquery', code: `CREATE INDEX ON orders (created_at DESC, customer_id);  -- wrong way round`, why: 'The loop needs “equality on customer_id, then ordered by created_at”. Only <code>(customer_id, created_at DESC)</code> gives an index range already in that order. Only then can Limit stop after N entries.', fix: 'Put the equality columns first, then the ORDER BY columns in the same directions. All directions reversed also works, because a B-tree index can scan backwards.' },
    { trap: 'No tiebreaker: “latest 2” changes between runs', code: `ORDER BY created_at DESC LIMIT 2   -- two orders on the same date`, why: 'Postgres returns tied rows in whatever order the plan produces. A different plan (index vs sort), or a VACUUM that moves rows, can pick a different row.', fix: 'Add a unique column as a tiebreaker, <code>ORDER BY created_at DESC, id DESC</code>, and include it in the index.' },
    { trap: 'LATERAL over a huge outer side with no index', why: 'Without a matching index, each loop scans and sorts the child table. Total work is groups × table size, which is <i>worse</i> than ROW_NUMBER.', fix: 'Check EXPLAIN for <code>Limit → Index Scan</code> inside the Nested Loop. If you can’t add the index, use ROW_NUMBER.' },
    { trap: 'ROW_NUMBER filter in the same SELECT', code: `SELECT *, row_number() OVER (…) rn FROM orders WHERE rn <= 3;  -- ERROR`, why: 'Postgres computes window functions after WHERE, so <code>rn</code> doesn’t exist yet when WHERE runs.', fix: 'Wrap the query in a subquery or a CTE (common table expression), and filter outside it.' },
    { trap: 'DISTINCT ON with an ORDER BY that doesn’t lead with its keys', code: `SELECT DISTINCT ON (customer_id) * FROM orders ORDER BY created_at DESC;  -- ERROR`, why: 'DISTINCT ON keeps the first row of each group, in ORDER BY order. So ORDER BY must start with the DISTINCT ON expressions.', fix: 'Write <code>ORDER BY customer_id, created_at DESC, id DESC</code>. If you need another final order, re-sort in an outer query.' }
  ],
  scenarios: [
    { title: 'Inbox endpoint: p95 4.2 s on “latest message per thread”',
      symptom: 'The mobile inbox lists a user’s 50 threads, each with its newest message. The 95th-percentile latency (p95) grew in step with the total message count, not with the number of threads shown.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS)\nSELECT * FROM (\n  SELECT m.*, row_number() OVER (PARTITION BY thread_id ORDER BY created_at DESC) rn\n  FROM messages m WHERE thread_id = ANY($1)) t WHERE rn = 1;\n-- WindowAgg ← Sort ← Bitmap Heap Scan: rows=180,000 to keep 50`,
      cause: 'ROW_NUMBER must read and sort every message of every thread before it can filter to rn = 1.',
      fix: 'Use LATERAL with LIMIT 1 over the thread list, plus an index on <code>(thread_id, created_at DESC)</code>. That is 50 index lookups and 50 rows read: 6 ms.',
      fixCode: `SELECT t.id, m.*\nFROM unnest($1::bigint[]) AS t(id)\nCROSS JOIN LATERAL (\n  SELECT * FROM messages m\n  WHERE m.thread_id = t.id\n  ORDER BY created_at DESC, id DESC LIMIT 1) m;\n\nCREATE INDEX CONCURRENTLY ON messages (thread_id, created_at DESC, id DESC);` },
    { title: 'Customer list missing 18% of accounts after a refactor',
      symptom: 'The admin “customers with last order” page lost every customer who had never ordered. It happened right after a rewrite with LATERAL.',
      diagnose: `SELECT count(*) FROM customers c\nWHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);  -- 18%`,
      cause: '<code>CROSS JOIN LATERAL</code> behaves like an inner join. An empty subquery drops the outer row.',
      fix: 'Use <code>LEFT JOIN LATERAL … ON true</code>. Add a test that the page’s row count equals <code>count(*) FROM customers</code>.',
      fixCode: `FROM customers c\nLEFT JOIN LATERAL (\n  SELECT id, created_at FROM orders o\n  WHERE o.customer_id = c.id\n  ORDER BY created_at DESC, id DESC LIMIT 1) last_o ON true` },
    { title: '“Latest price” flips between two values',
      symptom: 'A pricing API returned different prices for the same SKU on consecutive calls. After a bulk import, two price rows had the same <code>valid_from</code>.',
      diagnose: `SELECT sku, valid_from, count(*) FROM prices\nGROUP BY 1, 2 HAVING count(*) > 1;`,
      cause: 'The query used <code>ORDER BY valid_from DESC LIMIT 1</code>, and two rows tied. Parallel plans, and switches between an index scan and a sequential scan, returned different rows.',
      fix: 'Add a deterministic tiebreaker. If ties are invalid data, also add a unique constraint on <code>(sku, valid_from)</code>.',
      fixCode: `ORDER BY valid_from DESC, id DESC LIMIT 1;\nALTER TABLE prices ADD CONSTRAINT prices_sku_from_uq UNIQUE (sku, valid_from);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many rows? (Chen has no orders; Asha 4, Ben 2, Dina 3.)', code: `SELECT c.name, o.id FROM customers c\nCROSS JOIN LATERAL (\n  SELECT id FROM orders o WHERE o.customer_id = c.id\n  ORDER BY created_at DESC, id DESC LIMIT 2) o;`, options: ['6', '7', '8', '9'], answer: 0, explain: 'Asha 2 + Ben 2 + Dina 2 = <b>6</b>. Chen’s subquery is empty, so CROSS JOIN drops him.' },
    { kind: 'predict', q: 'Same, but LEFT JOIN LATERAL … ON true and LIMIT 3?', code: `SELECT c.name, o.id FROM customers c\nLEFT JOIN LATERAL (\n  SELECT id FROM orders o WHERE o.customer_id = c.id\n  ORDER BY created_at DESC, id DESC LIMIT 3) o ON true;`, options: ['8', '9', '10', '12'], answer: 1, explain: 'Asha 3 + Ben 2 (he has only 2) + Chen 1 padded row + Dina 3 = <b>9</b>.' },
    { kind: 'predict', q: 'Which order id is Asha’s “latest” here? (103 and 104 are both 2026-03-02.)', code: `SELECT o.id FROM customers c\nCROSS JOIN LATERAL (\n  SELECT id FROM orders o WHERE o.customer_id = c.id\n  ORDER BY created_at DESC, id ASC LIMIT 1) o\nWHERE c.name = 'Asha';`, options: ['102', '103', '104', 'Random'], answer: 1, explain: '<code>id ASC</code> breaks the tie on the date, so <b>103</b>. Without the tiebreaker, the answer would depend on the plan.' },
    { kind: 'bug', q: 'What happens?', code: `SELECT id, row_number() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn\nFROM orders WHERE rn <= 2;`, options: ['Top 2 per customer', 'All rows', 'ERROR: column "rn" does not exist', 'Top 2 overall'], answer: 2, explain: 'Postgres evaluates WHERE before window functions, so the alias doesn’t exist yet: <b>ERROR</b>. Filter in an outer query.' },
    { kind: 'predict', q: 'Rows returned?', code: `SELECT DISTINCT ON (customer_id) customer_id, id\nFROM orders\nORDER BY customer_id, created_at DESC, id DESC;`, options: ['3', '4', '9', 'ERROR'], answer: 0, explain: 'One row per customer that has orders: Asha, Ben, Dina = <b>3</b>.' },
    { kind: 'concept', q: 'With an index on <code>(customer_id, created_at DESC)</code>, 1M customers and 200M orders, roughly how many index entries does LATERAL … LIMIT 3 read?', options: ['~3M', '~200M', '~1M', '~600M'], answer: 0, explain: 'One index lookup (a descent from the root) per customer, then 3 entries: about <b>3M</b>, plus the descents. ROW_NUMBER would read all 200M.' }
  ],
  interview: [
    { q: 'What does LATERAL do, and how is it executed?', a: '<p>It lets a FROM item reference columns of earlier FROM items. Its meaning is a for-each: evaluate the subquery once per outer row. The planner usually runs it as a <b>Nested Loop</b> whose inner plan takes the outer row’s values as parameters. The planner can flatten a simple LATERAL subquery, with no LIMIT or aggregates, into an ordinary join.</p>', lvl: 'core' },
    { q: 'Compare LATERAL + LIMIT, ROW_NUMBER, and DISTINCT ON for top-N per group.', a: '<ul><li><b>LATERAL:</b> O(groups × N) with a matching index. Best when there are few groups relative to rows, or you need only some groups.</li><li><b>ROW_NUMBER:</b> reads and sorts all rows, or reads them in index order. Best when you need most rows anyway, or N is large.</li><li><b>DISTINCT ON:</b> N = 1 only, Postgres-specific, reads all rows in order. Concise, and fine for small tables.</li></ul>', fu: 'When is ROW_NUMBER faster? (When there are about as many groups as rows, e.g. most customers have 1–2 orders. Then millions of index lookups cost more than one sequential scan and sort.)', lvl: 'core' },
    { q: 'Why does the index have to be (customer_id, created_at DESC) and not (created_at, customer_id)?', a: '<p>The inner query is “equality on customer_id, ordered by created_at, stop after N”. A B-tree on <code>(customer_id, created_at)</code> stores each customer’s entries next to each other, already sorted, so Limit stops after N. With created_at first, one customer’s rows are scattered across the whole index. A B-tree can scan backwards, so ASC works too. Mixed directions (<code>a ASC, b DESC</code>) must match the index exactly or be fully reversed.</p>', lvl: 'deep' },
    { q: 'What is the ROW_NUMBER “Run Condition” in PG15+?', a: '<p>Some window functions only grow within a partition (they are monotonic): row_number, rank, dense_rank, count. With an outer filter such as <code>rn &lt;= 3</code>, the WindowAgg node stops outputting rows once the condition turns false. Without PARTITION BY it can stop entirely. With PARTITION BY it still reads every input row to reach the next partition. It saves work above the window node, not the scan or sort below it.</p>', lvl: 'deep' },
    { q: 'Why is LEFT JOIN LATERAL written with ON true?', a: '<p>The grammar requires a join condition for LEFT JOIN. The link to the outer row already lives inside the subquery, so the condition is always true. The LEFT JOIN keeps outer rows whose subquery is empty, padded with NULLs.</p>', lvl: 'core' },
    { q: 'Give non-top-N uses of LATERAL.', a: '<ul><li>Calling a set-returning function per row, such as <code>jsonb_array_elements(t.payload)</code>. Functions in FROM are implicitly lateral.</li><li>Computing several derived columns once and reusing them.</li><li>Nearest neighbor: <code>ORDER BY geom &lt;-&gt; t.geom LIMIT 1</code>.</li><li>Aggregating one child table per parent, to avoid fan-out.</li></ul>', lvl: 'core' },
    { q: 'How does LATERAL help with join fan-out?', a: '<p>Joining a parent to two independent child tables multiplies rows. <code>LEFT JOIN LATERAL (SELECT sum(x) FROM child1 WHERE child1.pid = p.id) a ON true</code> aggregates each child per parent before combining. Each child then contributes exactly one row per parent. See <a href="join-fan-out.html">Join fan-out</a>.</p>', lvl: 'deep' },
    { q: 'When would LATERAL be slower than the alternative?', a: '<ul><li>Without a supporting index: each loop sorts the child table.</li><li>When the outer side has millions of rows and you need most of each group anyway. Millions of random index lookups then cost more than one sequential scan and sort.</li><li>When the planner misestimates the outer row count. It may pick a nested loop where a hash join plus a window function would be faster.</li></ul>', lvl: 'deep' },
    { q: 'How do you make top-N deterministic?', a: '<p>Make the ORDER BY total, so no two rows tie: append a unique column (<code>id</code>). Put it in the index too. The index scan then returns rows in final order without an extra sort.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring Data native query: latest N per customer', lang: 'java', code: `public interface LastOrder { Long getCustomerId(); Long getOrderId(); Instant getCreatedAt(); }

@Query(value = """
  SELECT c.id AS customerId, o.id AS orderId, o.created_at AS createdAt
  FROM unnest(CAST(:ids AS bigint[])) AS c(id)
  LEFT JOIN LATERAL (
    SELECT id, created_at FROM orders o
    WHERE o.customer_id = c.id
    ORDER BY created_at DESC, id DESC
    LIMIT :n) o ON true
  """, nativeQuery = true)
List<LastOrder> lastOrders(@Param("ids") Long[] ids, @Param("n") int n);`, note: 'JPQL (the JPA query language) has no LATERAL, so use a native query. Recent Hibernate 6 versions support <code>join lateral</code> in HQL (Hibernate Query Language). Check your version.' },
    { title: 'Flyway migration for the index', lang: 'sql', code: `-- V42__orders_customer_created_idx.sql
-- CONCURRENTLY can't run inside a transaction block:
-- make sure your migration tool runs this script outside one.
CREATE INDEX CONCURRENTLY IF NOT EXISTS orders_customer_created_idx
  ON orders (customer_id, created_at DESC, id DESC);` }
  ]
});
