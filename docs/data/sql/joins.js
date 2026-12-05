IA.register({
  track: 'sql',
  slug: 'joins',
  title: 'Joins, visualized',
  tagline: 'A join is a <b>loop over pairs of rows</b> that keeps each pair whose condition (the predicate) is true. It isn’t a Venn diagram. Seen as a loop, four things make sense: outer joins, NULL padding, row multiplication (fan-out) and the <code>ON</code> vs <code>WHERE</code> trap.',
  tldr: {
    problem: 'Most join bugs aren’t syntax errors. The query runs fine and returns the <i>wrong number of rows</i>. Customers go missing, revenue doubles, or orphan rows vanish.',
    model: 'Think of two nested loops. For each left row, check each right row, and keep the pair if <code>ON</code> is true. An outer join then <b>adds back</b> each unmatched row, with NULLs in the other side’s columns. <code>WHERE</code> runs <b>after</b> all of that.',
    hook: '“Why did my LEFT JOIN turn into an INNER JOIN?” A WHERE condition on the right table throws away the NULL-padded rows.',
    facts: [
      { v: '|L|×|R|', l: 'rows a CROSS JOIN produces (left count × right count). Every other join keeps a subset, and outer joins add NULL-padded rows' },
      { v: 'NULL ≠ NULL', l: 'NULL keys never match with <code>=</code>. A guest order with <code>customer_id NULL</code> appears only through a RIGHT or FULL join' },
      { v: '≤ 1×', l: 'rows per left row from a semi-join (EXISTS). An inner join can return many' }
    ]
  },
  intro: {
    what: 'A database stores information in <b>tables</b>, which look like spreadsheets with rows and columns. To avoid repeating data, related information lives in <b>separate tables</b>: customers in one, their orders in another. A <b>JOIN</b> puts them back together for one query. It matches rows that share a value, here the customer’s id.',
    analogy: { icon: '🧩', title: 'Matching two lists by an ID', text: 'You have a class list (student id, name) and an exam-results list (student id, score). To print “name + score”, you take each student and find the results with the same id. Then you write each pair down. That lookup-and-pair is a join. The <i>join types</i> differ in what happens to students who skipped the exam.' },
    steps: [
      { t: 'Why split data at all?', d: 'Suppose every order row also stored the customer’s name and city. Changing one city would then mean updating hundreds of rows. So we store each customer once, and orders point to it.' },
      { t: 'The link column', d: '<code>orders.customer_id</code> holds the <code>id</code> of a row in <code>customers</code>. This is a <b>foreign key</b>: a pointer from one table to another.' },
      { t: 'Join = pair rows where the link matches', d: 'The <code>ON</code> clause says which pairs to keep.', code: 'SELECT c.name, o.amount\nFROM customers c\nJOIN orders o ON o.customer_id = c.id;' },
      { t: 'What about rows with no partner?', d: 'Some customers have no orders, and some orders have no customer. <b>INNER</b> drops both. <b>LEFT</b> keeps the left table’s unmatched rows. <b>FULL</b> keeps unmatched rows from both. The database fills the missing side with <code>NULL</code>.' }
    ],
    widget: 'joins-intro',
    terms: [
      ['table / row / column', 'A grid of data. One row is one thing (a customer). One column is one attribute (name).'],
      ['primary key', 'The column that uniquely identifies a row, e.g. <code>customers.id</code>.'],
      ['foreign key', 'A column that points at another table’s primary key, e.g. <code>orders.customer_id</code>.'],
      ['NULL', 'A marker that means “no value” or “unknown”. It is not zero and not an empty string.'],
      ['alias (c, o)', 'A short nickname for a table inside one query: <code>customers c</code>.']
    ]
  },
  visual: {
    title: 'Watch the join loop',
    caption: 'Pick a join type and where the <code>status = \'paid\'</code> filter goes, then press Play. Lines show matches. Grey rows are padded with NULLs. Struck-through rows were removed by WHERE.'
  },
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL, city text);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers(id), amount numeric(10,2), status text);
CREATE TABLE shipments (id int PRIMARY KEY, order_id int REFERENCES orders(id), carrier text);
INSERT INTO customers VALUES (1,'Asha','Pune'),(2,'Ben','Austin'),(3,'Chen',NULL),(4,'Dina','Pune');
INSERT INTO orders VALUES (101,1,250,'paid'),(102,1,80,'refunded'),(103,2,40,'paid'),(104,NULL,99,'paid');
INSERT INTO shipments VALUES (1,101,'DHL'),(2,101,'FedEx'),(3,103,'UPS');`,
    presets: [
      { label: 'INNER', sql: `SELECT c.name, o.id AS order_id, o.amount\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nORDER BY c.name, o.id;`, note: 'Chen and Dina have no orders, so they disappear. Guest order 104 has no customer, so it disappears too.' },
      { label: 'LEFT', sql: `SELECT c.name, o.id AS order_id, o.amount\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nORDER BY c.name, o.id;`, note: 'Every customer is kept. Unmatched customers get NULLs in the orders columns.' },
      { label: 'ON vs WHERE', sql: `-- filter in ON: still a LEFT JOIN\nSELECT c.name, o.id FROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'\nORDER BY 1,2;\n\n-- filter in WHERE: silently an INNER JOIN\nSELECT c.name, o.id FROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid'\nORDER BY 1,2;`, note: 'Compare the two results: 4 rows vs 2.' },
      { label: 'FULL + COALESCE', sql: `SELECT COALESCE(c.name,'(guest)') AS who, o.id AS order_id\nFROM customers c\nFULL JOIN orders o ON o.customer_id = c.id\nORDER BY 1,2;` },
      { label: 'Fan-out bug', sql: `-- revenue per customer, "just add carrier info"\nSELECT c.name, SUM(o.amount) AS revenue\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nLEFT JOIN shipments s ON s.order_id = o.id\nGROUP BY c.name ORDER BY 1;`, note: 'Asha shows 580, but her real revenue is 330. Order 101 has 2 shipments, so the join counts it twice.' },
      { label: 'Anti-join', sql: `-- customers with no orders: three ways\nSELECT name FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);\nSELECT c.name FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL;\nSELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders);  -- 0 rows! why?`, note: 'The last query returns 0 rows. Hint: order 104 has <code>customer_id NULL</code>.' }
    ]
  },
  gotchas: [
    { trap: 'WHERE on the right table kills a LEFT JOIN', code: `LEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid'   -- NULL = 'paid' → unknown → row dropped`, why: 'WHERE runs after the join. In a padded row, <code>o.status</code> is NULL. The comparison then returns <i>unknown</i>, and WHERE drops the row.', fix: 'Move the condition into <code>ON</code>. If you really want unmatched customers plus paid orders, write <code>WHERE o.status = \'paid\' OR o.id IS NULL</code>.' },
    { trap: 'COUNT(*) counts the NULL-padded row', code: `SELECT c.name, COUNT(*)      -- Chen: 1  ✗\n              , COUNT(o.id)   -- Chen: 0  ✓\nFROM customers c LEFT JOIN orders o ON ...`, why: 'An unmatched customer still produces one padded row, and <code>COUNT(*)</code> counts rows.', fix: 'Count a right-side column that is never NULL in real rows: <code>COUNT(o.id)</code>. COUNT of a column skips NULLs.' },
    { trap: 'Fan-out: a second 1-to-many join multiplies sums', why: 'Joining orders to shipments repeats each order once per shipment, so <code>SUM(amount)</code> counts it several times. DISTINCT doesn’t reliably fix it, because two different orders can have equal amounts.', fix: 'Aggregate each child table first (in a subquery or LATERAL), then join. See <a href="join-fan-out.html">Join fan-out</a>.' },
    { trap: 'NULL keys never match', why: '<code>NULL = NULL</code> is unknown, not true. Rows with NULL foreign keys show up only through RIGHT or FULL joins.', fix: 'Use <code>IS NOT DISTINCT FROM</code> when NULL should match NULL. It can prevent index use, so measure first.' },
    { trap: 'NATURAL JOIN / USING drift', why: '<code>NATURAL</code> joins on <i>every</i> column with the same name. If someone adds <code>updated_at</code> to both tables, the join also requires equal <code>updated_at</code>, and most rows stop matching.', fix: 'Never use NATURAL in application code. Write <code>USING (id)</code> only when you own both schemas. Otherwise write an explicit ON.' },
    { trap: 'Join order in the text ≠ execution order', why: 'The planner reorders inner joins freely, up to <code>join_collapse_limit</code> (default 8) tables. Outer joins restrict which orders it may choose.', fix: 'Write joins for readability. Use EXPLAIN to see what actually runs. See <a href="join-algorithms.html">Join algorithms</a>.' }
  ],
  scenarios: [
    { title: 'Dashboard says 1,240 active customers. CRM says 1,900.',
      symptom: 'A “customers and their last paid order” report silently drops every customer who hasn’t paid yet. The CRM (customer relationship management) system counts them.',
      diagnose: `SELECT c.id, o.id\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nWHERE o.status = 'paid';   -- the culprit`,
      cause: 'The filter on the right table is in WHERE, so the LEFT JOIN behaves like an INNER JOIN.',
      fix: 'Move the filter into ON. Add a test that compares the report’s row count with <code>SELECT count(*) FROM customers</code>.',
      fixCode: `LEFT JOIN orders o\n  ON o.customer_id = c.id AND o.status = 'paid'` },
    { title: 'Finance: revenue up 38% after the “shipping columns” release',
      symptom: 'Sales didn’t change. Monthly revenue jumped on the day someone added a join to <code>shipments</code> for a new column.',
      diagnose: `SELECT o.id, count(*) FROM orders o\nJOIN shipments s ON s.order_id = o.id\nGROUP BY o.id HAVING count(*) > 1;   -- split shipments`,
      cause: 'An order split into N shipments appears N times after the join, so <code>SUM(o.amount)</code> counts it N times.',
      fix: 'Aggregate the child table before joining, or use LATERAL to return one row per order. Add a data test: the SUM before and after the join must match.',
      fixCode: `LEFT JOIN LATERAL (\n  SELECT string_agg(carrier, ',') carriers\n  FROM shipments s WHERE s.order_id = o.id\n) s ON true` },
    { title: '“Customers without orders” email went to nobody',
      symptom: 'A re-engagement campaign selected 0 recipients the day a guest-checkout feature shipped.',
      diagnose: `SELECT count(*) FROM orders WHERE customer_id IS NULL;  -- > 0 since guest checkout`,
      cause: 'The query used <code>id NOT IN (SELECT customer_id …)</code>. One NULL in the subquery makes every comparison <i>unknown</i>, so no row qualifies.',
      fix: 'Use <code>NOT EXISTS</code>. It handles NULLs correctly, and Postgres can plan it as a hash anti join (a hash join that keeps only rows with no match).',
      fixCode: `WHERE NOT EXISTS (\n  SELECT 1 FROM orders o WHERE o.customer_id = c.id)` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Using the seed data (4 customers, orders 101–104 with 104 a guest order), how many rows does this return?', code: `SELECT * FROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id;`, options: ['3', '4', '5', '6'], answer: 2, explain: 'Asha matches 2 orders and Ben matches 1. Chen and Dina get one padded row each: 2+1+1+1 = <b>5</b>. Guest order 104 is on the right side and matches nobody, so a LEFT JOIN drops it.' },
    { kind: 'predict', q: 'And FULL JOIN on the same data?', code: `SELECT * FROM customers c\nFULL JOIN orders o ON o.customer_id = c.id;`, options: ['5', '6', '7', '8'], answer: 1, explain: 'The 5 rows from the LEFT JOIN, plus orphan order 104 with NULL customer columns = <b>6</b>.' },
    { kind: 'predict', q: 'How many rows?', code: `SELECT * FROM customers c\nLEFT JOIN orders o ON c.city = 'Pune';`, options: ['4', '6', '10', '16'], answer: 2, explain: 'The ON clause doesn’t mention orders, so each Pune customer (Asha, Dina) pairs with all 4 orders: 8 rows. Ben and Chen get one padded row each: <b>10</b>. In a LEFT JOIN, ON decides matches. It never removes left rows.' },
    { kind: 'bug', q: 'Which result does this return for Chen (no orders)?', code: `SELECT c.name, COUNT(*) AS n\nFROM customers c LEFT JOIN orders o ON o.customer_id = c.id\nGROUP BY c.name;`, options: ['n = 0', 'n = 1', 'Chen is missing', 'n = NULL'], answer: 1, explain: 'Chen still gets one padded row, so <code>COUNT(*)</code> = 1. Use <code>COUNT(o.id)</code> to get 0.' },
    { kind: 'predict', q: 'Rows returned?', code: `SELECT name FROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders);`, options: ['0', '2 (Chen, Dina)', '3', 'Error'], answer: 0, explain: 'Order 104 has a NULL customer_id. <code>3 NOT IN (1,1,2,NULL)</code> evaluates to unknown, because 3 might equal the unknown value. No row passes: <b>0 rows</b>.' },
    { kind: 'predict', q: 'Asha’s revenue from the fan-out preset (2 shipments on order 101)?', code: `SELECT SUM(o.amount) FROM customers c\nJOIN orders o ON o.customer_id = c.id\nLEFT JOIN shipments s ON s.order_id = o.id\nWHERE c.name = 'Asha';`, options: ['330', '580', '660', '250'], answer: 1, explain: 'Order 101 (250) appears twice (DHL, FedEx) and order 102 (80) appears once: 250+250+80 = <b>580</b>.' }
  ],
  interview: [
    { q: 'Explain the difference between a predicate in ON and in WHERE for a LEFT JOIN.', a: '<p>ON decides which right rows <i>match</i>. An unmatched left row is still kept, padded with NULLs. WHERE filters the <i>joined result</i>. A WHERE condition on the right table discards the padded rows, so the query acts like an INNER JOIN. For an INNER JOIN the two placements are equivalent, and the planner treats them the same.</p>', fu: 'Is there any join type where ON and WHERE are equivalent? (Inner and cross joins.)', lvl: 'core' },
    { q: 'Why do Venn diagrams mislead people about joins?', a: '<p>Venn diagrams show overlap between sets of <i>identical elements</i>. A join pairs rows from two different tables using any condition. It can multiply rows (1-to-many). Each result row has the columns of both inputs. INTERSECT and EXCEPT are the true Venn operations.</p>', lvl: 'core' },
    { q: 'How would you find customers with no orders? Which way is best in Postgres?', a: '<ul><li><code>NOT EXISTS</code>, planned as a <b>Hash Anti Join</b>.</li><li><code>LEFT JOIN … WHERE o.customer_id IS NULL</code>. Testing a <i>different</i> right-side column, such as <code>o.id IS NULL</code>, may plan as a Hash Right Join plus a Filter instead of an anti join. See <a href="semi-anti-joins.html">Semi & anti joins</a>.</li><li>Avoid <code>NOT IN</code> over a nullable subquery. One NULL makes it return nothing. Postgres also can’t plan it as an anti join, so it runs a hashed or plain SubPlan (a subquery evaluated per row).</li></ul>', fu: 'What changes if orders.customer_id is NOT NULL? (NOT IN returns the right rows, but Postgres still doesn’t plan it as an anti join.)', lvl: 'deep' },
    { q: 'A query joins orders to two child tables and SUMs revenue. Results are too high. Diagnose it.', a: '<p>Fan-out. Joining two independent 1-to-many child tables gives, per parent, (rows in child A) × (rows in child B). Fix it by aggregating each child separately before joining, or with LATERAL subqueries. <code>SUM(DISTINCT)</code> is wrong, because two different orders can have the same amount.</p>', lvl: 'core' },
    { q: 'When does the planner refuse to reorder joins?', a: '<ul><li>Outer joins can’t be regrouped freely (they aren’t associative). Postgres reorders them only where algebraic rules prove the result is the same.</li><li>Explicit JOINs beyond <code>join_collapse_limit</code> (default 8) stay in written order. So do FROM lists beyond <code>from_collapse_limit</code> (default 8).</li><li>At <code>geqo_threshold</code> (12 tables), the genetic query optimizer (GEQO) takes over. It searches orders randomly instead of exhaustively.</li></ul>', lvl: 'deep' },
    { q: 'What is a semi-join, and why can it be faster than an inner join plus DISTINCT?', a: '<p>A semi-join returns each left row <b>at most once</b> if any match exists. It stops looking at the first match. An inner join plus DISTINCT produces every match, then sorts or hashes them to remove duplicates. That costs more CPU and memory.</p>', lvl: 'core' },
    { q: 'How do you match rows where both keys can be NULL?', a: '<p><code>ON a.k IS NOT DISTINCT FROM b.k</code>. It cannot use hash or merge joins in older versions, and it often can’t use a plain index. Alternatives: <code>COALESCE(a.k, sentinel) = COALESCE(b.k, sentinel)</code> with an expression index, or a schema with no NULL keys.</p>', lvl: 'deep' },
    { q: 'What does a self-join look like in practice?', a: '<p>A self-join joins a table to itself. Common uses:</p><ul><li>One level of a hierarchy (employee → manager).</li><li>Pair comparisons. <code>a.id &lt; b.id</code> skips self-pairs and mirrored duplicates.</li><li>Comparing each row to its predecessor. Window functions such as <code>LAG</code> usually do this more cheaply.</li></ul>', lvl: 'core' },
    { q: 'What does a CROSS JOIN with a small table give you in real work?', a: '<p>It generates combinations. Examples: every store × every day (from <code>generate_series</code>), so a LEFT JOIN to sales can fill days with no sales. Or every user × every feature flag. It is cheap when one side is tiny.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'JPA fetch join duplicates', lang: 'java', code: `// Hibernate 5: returns one Customer per ORDER row (fan-out)
@Query("select c from Customer c join fetch c.orders")
List<Customer> findAllWithOrders();

// fix (Hibernate 5): DISTINCT in JPQL; Hibernate 6 de-duplicates entities automatically
@Query("select distinct c from Customer c join fetch c.orders")
List<Customer> findAllWithOrdersDistinct();`, note: 'Never <code>join fetch</code> two collections (bags, meaning unordered lists) at once. You get a MultipleBagFetchException, or every combination of rows from both (a Cartesian product).' },
    { title: 'LEFT JOIN with a Spring Data projection', lang: 'java', code: `public interface CustomerOrderCount { String getName(); long getOrders(); }

// count(o.id), not count(*): customers with no paid orders must count 0, not 1
@Query("""
  select c.name as name, count(o.id) as orders
  from Customer c left join c.orders o on o.status = 'paid'
  group by c.name""")
List<CustomerOrderCount> paidOrderCounts();` }
  ]
});
