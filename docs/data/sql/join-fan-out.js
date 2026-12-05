IA.register({
  track: 'sql',
  slug: 'join-fan-out',
  title: 'Join fan-out & double counting',
  tagline: 'Join a parent row to a child table that has N matching rows, and the parent appears <b>N times</b>. Join a second, unrelated child with M rows, and it appears <b>N×M times</b>. Every SUM or COUNT over parent columns is now multiplied, and Postgres raises no error.',
  tldr: {
    problem: 'This is the most common silent bug in reporting SQL. A join changes the <b>grain</b> (what one row means) of the result, and revenue, counts and averages come out inflated.',
    model: 'Each join multiplies a row by the number of matches for its key. Postgres computes aggregates <i>after</i> all joins, so it sums a parent value once per child combination. The fix: <b>aggregate each child to the parent’s grain first</b>, then join one-to-one (1:1).',
    hook: 'A dashboard showed $2.4M revenue for a $1.1M month. It started the day someone added “number of items” to the query.',
    facts: [
      { v: 'N × M', l: 'rows per parent when you join two unrelated one-to-many children (3 items × 2 payments = 6 rows)' },
      { v: 'DISTINCT', l: 'repairs COUNT, but <code>SUM(DISTINCT amount)</code> drops real values that happen to be equal. It hides the bug instead of fixing it' },
      { v: '1 row', l: 'per key after pre-aggregation. If you join on a unique key, the grain cannot grow' }
    ]
  },
  intro: {
    what: 'When you join an order to its items, you get <b>one row per item</b>. Postgres copies the order’s columns (like its total) onto each of those rows. That is correct and expected. The bug appears when you <b>add up</b> the copied column: the order total is counted once per item.',
    analogy: { icon: '🧾', title: 'Photocopied receipts', text: 'A $100 receipt lists 3 items. To file each item, you photocopy the receipt 3 times. The folder now holds 3 copies of “$100”. If the accountant sums the folder, the shop seems to have made $300. Each copy is fine. Summing them is the mistake.' },
    steps: [
      { t: 'Grain = what one row means', d: 'In <code>orders</code>, one row is one order. In <code>order_items</code>, one row is one item. After the join, the result takes the <b>finer</b> grain: one row per item.' },
      { t: 'Parent columns repeat', d: 'Order 1 has 3 items, so its <code>total = 100</code> appears on 3 rows.', code: 'SELECT o.id, o.total, i.sku\nFROM orders o\nJOIN order_items i ON i.order_id = o.id;' },
      { t: 'Aggregates count the copies', d: '<code>SUM(o.total)</code> over those rows gives 300, not 100. Joining a second child table (payments) multiplies the rows again.' },
      { t: 'Fix: aggregate first, then join', d: 'Reduce each child to one row per order before you join it.', code: 'SELECT o.id, o.total, i.n_items\nFROM orders o\nJOIN (SELECT order_id, count(*) AS n_items\n      FROM order_items GROUP BY order_id) i\n  ON i.order_id = o.id;' }
    ],
    widget: 'join-fan-out-intro',
    terms: [
      ['grain', 'What one row means: one order, one item, or one payment.'],
      ['fan-out', 'A join that produces several rows for each left row (a one-to-many match).'],
      ['double counting', 'Summing a value that a fan-out copied onto several rows.'],
      ['bridge table', 'A table that links two others many-to-many, e.g. <code>product_tags(product_id, tag_id)</code>.'],
      ['pre-aggregation', 'Grouping a child table by the parent’s key before you join it.']
    ]
  },
  visual: {
    title: 'Watch rows multiply: 1 → N → N×M',
    caption: 'Three orders, their items and their payments. Pick a query shape and step through each order. Watch the row count. Compare each total with the truth (paid = 200, items = 6). Red means wrong.'
  },
  playground: {
    setup: `
CREATE TABLE orders (id int PRIMARY KEY, customer text, total numeric NOT NULL);
CREATE TABLE order_items (id int PRIMARY KEY, order_id int REFERENCES orders(id), sku text, qty int);
CREATE TABLE payments (id int PRIMARY KEY, order_id int REFERENCES orders(id), amount numeric);
INSERT INTO orders VALUES (1,'Asha',100),(2,'Ben',50),(3,'Chen',50);
INSERT INTO order_items VALUES (1,1,'pen',1),(2,1,'ink',2),(3,1,'pad',1),(4,2,'mug',1),(5,3,'cap',1),(6,3,'hat',1);
INSERT INTO payments VALUES (1,1,60),(2,1,40),(3,2,50),(4,3,50);
-- many-to-many
CREATE TABLE products (id int PRIMARY KEY, name text, price numeric);
CREATE TABLE tags (id int PRIMARY KEY, name text);
CREATE TABLE product_tags (product_id int REFERENCES products(id), tag_id int REFERENCES tags(id), PRIMARY KEY (product_id, tag_id));
INSERT INTO products VALUES (1,'kettle',40),(2,'toaster',30);
INSERT INTO tags VALUES (1,'kitchen'),(2,'sale'),(3,'gift');
INSERT INTO product_tags VALUES (1,1),(1,2),(1,3),(2,1);`,
    presets: [
      { label: 'One child: right rows, wrong SUM', sql: `SELECT sum(o.total) AS revenue, count(*) AS rows\nFROM orders o\nJOIN order_items i ON i.order_id = o.id;`, note: 'Real revenue is 200, but this returns 450. Order 1 (3 items) is counted 3 times. Order 3 (2 items) is counted twice.' },
      { label: 'Two children: N × M', sql: `SELECT o.id, count(*) AS rows,\n       sum(p.amount) AS paid_wrong, count(i.id) AS items_wrong\nFROM orders o\nJOIN order_items i ON i.order_id = o.id\nJOIN payments p    ON p.order_id = o.id\nGROUP BY o.id ORDER BY o.id;`, note: 'Order 1: 3 items × 2 payments = 6 rows. Paid shows 300 instead of 100. Items shows 6 instead of 3.' },
      { label: 'DISTINCT cover-up', sql: `SELECT count(DISTINCT i.id)     AS items_ok,\n       sum(DISTINCT p.amount)   AS paid_still_wrong,\n       sum(p.amount)            AS paid_inflated\nFROM orders o\nJOIN order_items i ON i.order_id = o.id\nJOIN payments p    ON p.order_id = o.id;`, note: 'COUNT(DISTINCT id) is right (6). SUM(DISTINCT amount) returns 150: the 50 payments on orders 2 and 3 merge into one.' },
      { label: 'Fix: pre-aggregate', sql: `SELECT o.id, o.total, i.n_items, p.paid\nFROM orders o\nLEFT JOIN (SELECT order_id, count(*) AS n_items FROM order_items GROUP BY order_id) i ON i.order_id = o.id\nLEFT JOIN (SELECT order_id, sum(amount) AS paid FROM payments GROUP BY order_id) p ON p.order_id = o.id\nORDER BY o.id;`, note: 'One row per order, and every number is correct. Each derived table (a subquery in FROM) is unique on order_id, so each join is 1:1.' },
      { label: 'Fix: LATERAL / scalar', sql: `SELECT o.id, o.total,\n       (SELECT count(*) FROM order_items i WHERE i.order_id = o.id) AS n_items,\n       pay.paid\nFROM orders o\nLEFT JOIN LATERAL (SELECT sum(amount) AS paid FROM payments p WHERE p.order_id = o.id) pay ON true\nORDER BY o.id;`, note: 'Postgres runs each subquery once per order. That suits queries over a few parents. See <a href="lateral-top-n.html">LATERAL</a>.' },
      { label: 'Bridge table', sql: `-- "revenue by product" after tags were added to the report\nSELECT sum(p.price) AS catalogue_value FROM products p;\n\nSELECT sum(p.price) AS inflated\nFROM products p\nJOIN product_tags pt ON pt.product_id = p.id;\n\n-- fix: filter with EXISTS instead of joining\nSELECT sum(p.price) AS kitchen_value FROM products p\nWHERE EXISTS (SELECT 1 FROM product_tags pt JOIN tags t ON t.id = pt.tag_id\n              WHERE pt.product_id = p.id AND t.name IN ('kitchen','sale'));`, note: 'The total goes from 70 to 150 because the kettle has 3 tags. EXISTS filters products without multiplying rows.' },
      { label: 'Data test', sql: `-- 1) grain check: must return 0 rows\nSELECT order_id, count(*) FROM (\n  SELECT o.id AS order_id FROM orders o\n  JOIN order_items i ON i.order_id = o.id) t\nGROUP BY order_id HAVING count(*) > 1;\n\n-- 2) conservation check: totals must match\nSELECT (SELECT sum(total) FROM orders) AS source,\n       (SELECT sum(o.total) FROM orders o JOIN order_items i ON i.order_id = o.id) AS after_join;`, note: 'Test 1 finds orders 1 and 3. Test 2 shows 200 vs 450. Run checks like these in continuous integration (CI): dbt <code>unique</code> tests, or a JUnit test against Testcontainers.' }
    ]
  },
  gotchas: [
    { trap: 'Adding “one more column” from a child table', why: 'A report aggregated per order gets a new join to a one-to-many table, for one extra column. The grain changes to one row per child, and every existing measure inflates.', fix: 'Before you add a join, write down the grain of the result. If the new table is finer, pre-aggregate it or use a scalar subquery (a subquery that returns one value).' },
    { trap: 'COUNT(DISTINCT) as a fix', code: `SELECT count(DISTINCT i.id), sum(p.amount)  -- count fixed, sum still N×`, why: 'It hides the multiplication, but only for counts. It also costs extra work: Postgres sorts the input of each DISTINCT aggregate. The real bug stays in place.', fix: 'Fix the grain. Use COUNT(DISTINCT) only when you need a distinct count for its own sake.' },
    { trap: 'SUM(DISTINCT) drops real values', why: 'Two separate payments of 50 are both real money. <code>SUM(DISTINCT amount)</code> counts 50 once.', fix: 'Never use SUM(DISTINCT) to undo fan-out.' },
    { trap: 'AVG over fanned-out rows is weighted', why: '<code>AVG(o.total)</code> after joining items weights each order by its item count. Large baskets pull the average toward their totals. The result still looks plausible, so nobody questions it.', fix: 'Compute AVG at the parent grain. Aggregate the children first.' },
    { trap: 'Joining on a non-unique “lookup” table', code: `JOIN exchange_rates r ON r.currency = o.currency   -- one row per day!`, why: 'A table you assumed had 1 row per key actually holds history, versions or soft-deleted duplicates. Each extra row multiplies the parent.', fix: 'Join on the full unique key (<code>currency, rate_date</code>). Enforce that key with a UNIQUE constraint.' },
    { trap: 'LEFT JOIN doesn’t prevent fan-out', why: 'LEFT JOIN only guarantees at least one row per left row. It still emits one row per match.', fix: 'To get at most one match, join to a unique key or use <code>LATERAL … LIMIT 1</code>.' },
    { trap: 'ORM fetch joins of two collections', why: 'An Object-Relational Mapper (ORM) can load <code>order.items</code> and <code>order.payments</code> in one query. That query is the same N×M product. You get very large result sets, duplicated entities, or Hibernate’s MultipleBagFetchException.', fix: 'Fetch one collection per query, or use <code>@BatchSize</code> or subselect fetching.' }
  ],
  scenarios: [
    { title: 'Revenue dashboard doubled overnight',
      symptom: 'Monthly revenue showed $2.4M instead of about $1.1M. The day before, a release had added “items per order” to the dashboard query.',
      diagnose: `SELECT (SELECT sum(total) FROM orders WHERE created_at >= '2026-10-01') AS truth,\n       (SELECT sum(o.total) FROM orders o JOIN order_items i ON i.order_id = o.id\n        WHERE o.created_at >= '2026-10-01') AS dashboard;`,
      cause: 'The new <code>JOIN order_items</code> changed the grain from one row per order to one row per item. The average basket held about 2.2 items, so revenue was multiplied by about 2.2.',
      fix: 'Pre-aggregate items to one row per order. Add a conservation test: dashboard revenue must equal <code>sum(orders.total)</code>.',
      fixCode: `SELECT date_trunc('month', o.created_at) AS m, sum(o.total) AS revenue, sum(i.n) AS items\nFROM orders o\nLEFT JOIN (SELECT order_id, count(*) n FROM order_items GROUP BY 1) i ON i.order_id = o.id\nGROUP BY 1;` },
    { title: 'Commission payouts 3× too high for some reps',
      symptom: 'Sales reps whose territories overlapped received triple commission. Finance noticed only after the payout.',
      diagnose: `SELECT rep_id, count(*) FROM rep_territories GROUP BY rep_id HAVING count(*) > 1;`,
      cause: '<code>rep_territories</code> is a many-to-many bridge. A deal in a region covered by 3 territory rows was joined 3 times before <code>SUM(deal.amount)</code> ran.',
      fix: 'Reduce the bridge to one row per deal before aggregating. Either choose the owning territory, or use EXISTS when the bridge only filters.',
      fixCode: `SELECT d.rep_id, sum(d.amount)\nFROM deals d\nWHERE EXISTS (SELECT 1 FROM rep_territories rt\n              WHERE rt.rep_id = d.rep_id AND rt.region = d.region)\nGROUP BY d.rep_id;` },
    { title: 'API timeout: 40 orders turned into 1.2M rows',
      symptom: 'An order-detail endpoint timed out for business (B2B) customers. It used a Jakarta Persistence (JPA) entity graph that loaded items, payments and shipments together.',
      diagnose: `-- Hibernate SQL log: one SELECT with three LEFT JOINs\n-- rows ≈ Σ(items × payments × shipments) per order`,
      cause: 'Hibernate fetched three unrelated collections in one query. For one large order that meant 300 items × 20 payments × 200 shipments = 1.2M rows.',
      fix: 'Fetch the root first, then each collection separately (<code>@BatchSize</code> or <code>FetchMode.SUBSELECT</code>). Or use Data Transfer Object (DTO) projections over pre-aggregated SQL.',
      fixCode: `@OneToMany(mappedBy = "order")\n@BatchSize(size = 50)\nprivate Set<Payment> payments;` }
  ],
  puzzles: [
    { kind: 'predict', q: 'True revenue is 200. Orders have 3, 1 and 2 items. What does this return?', code: `SELECT sum(o.total) FROM orders o\nJOIN order_items i ON i.order_id = o.id;`, options: ['200', '300', '450', '600'], answer: 2, explain: '100×3 + 50×1 + 50×2 = <b>450</b>.' },
    { kind: 'predict', q: 'How many rows? (items per order: 3/1/2, payments: 2/1/1)', code: `SELECT * FROM orders o\nJOIN order_items i ON i.order_id = o.id\nJOIN payments p ON p.order_id = o.id;`, options: ['6', '7', '9', '10'], answer: 2, explain: 'Each order gives N×M rows: 3×2 + 1×1 + 2×1 = <b>9</b>.' },
    { kind: 'predict', q: 'The DISTINCT cover-up. Real payments total 200. What is the result?', code: `SELECT sum(DISTINCT p.amount) FROM orders o\nJOIN order_items i ON i.order_id = o.id\nJOIN payments p ON p.order_id = o.id;`, options: ['150', '200', '300', '450'], answer: 0, explain: 'The distinct amounts are 60, 40 and 50, so the sum is <b>150</b>. The two real payments of 50 merge into one.' },
    { kind: 'predict', q: 'Pre-aggregated: how many rows?', code: `SELECT o.id, i.n, p.paid FROM orders o\nJOIN (SELECT order_id, count(*) n FROM order_items GROUP BY 1) i ON i.order_id = o.id\nJOIN (SELECT order_id, sum(amount) paid FROM payments GROUP BY 1) p ON p.order_id = o.id;`, options: ['3', '6', '9', '4'], answer: 0, explain: 'Each derived table has one row per order_id, so every join is 1:1. The result has <b>3</b> rows.' },
    { kind: 'predict', q: 'Bridge table: the kettle (40) has 3 tags and the toaster (30) has 1. What is the result?', code: `SELECT sum(p.price) FROM products p\nJOIN product_tags pt ON pt.product_id = p.id;`, options: ['70', '110', '150', '160'], answer: 2, explain: '40×3 + 30×1 = <b>150</b>.' },
    { kind: 'predict', q: 'The true average order total is 66.67. What does AVG return after joining items?', code: `SELECT round(avg(o.total), 2) FROM orders o\nJOIN order_items i ON i.order_id = o.id;`, options: ['66.67', '50.00', '75.00', '100.00'], answer: 2, explain: 'The rows hold 100, 100, 100, 50, 50, 50, so the average is 450/6 = <b>75.00</b>. The 3-item order counts 3 times and pulls the average up from 66.67.' }
  ],
  interview: [
    { q: 'What is join fan-out, and how do you recognize it?', a: '<p>Fan-out is a join where one key matches several rows on the other side. The result’s grain (what one row means) becomes finer than the input’s.</p><p>Symptoms:</p><ul><li>totals larger than the source table’s totals;</li><li>more rows than there are parents;</li><li>suspiciously round multiples of the expected value.</li></ul><p>To detect it, compare <code>count(*)</code> with <code>count(DISTINCT parent_id)</code>, or compare a <code>sum</code> before and after the join.</p>', lvl: 'core' },
    { q: 'Why do two one-to-many joins multiply rather than add?', a: '<p>Items and payments have no relationship to each other, only to the order. So the join pairs every item of an order with every payment of that order. That produces all N×M combinations: a cross product (every pairing) per key.</p>', lvl: 'core' },
    { q: 'What are the correct fixes, and when do you pick each?', a: '<ul><li><b>Pre-aggregate</b> each child in a derived table or common table expression (CTE), grouped by the parent key, then join. Best for set-based reports.</li><li><b>LATERAL or scalar subqueries</b> per parent. Best for a few parents, with an index on the child’s foreign key (FK).</li><li><b>EXISTS</b> when the child only filters the parents.</li><li><b>Window functions</b> when you need child rows and a parent total side by side.</li></ul>', lvl: 'core' },
    { q: 'Why does COUNT(DISTINCT) only hide the bug, and why is SUM(DISTINCT) wrong?', a: '<p><code>COUNT(DISTINCT child.id)</code> returns the right count because ids are unique. But the query still produces N×M rows. Postgres also has to sort them per group, and every other measure stays wrong.</p><p><code>SUM(DISTINCT amount)</code> removes duplicate <i>values</i>, not duplicate rows. Two real payments with the same amount count once.</p>', lvl: 'core' },
    { q: 'How would you write a data test that catches fan-out?', a: '<ul><li><b>Grain test:</b> the model’s declared key must be unique. <code>GROUP BY key HAVING count(*) &gt; 1</code> must return 0 rows (dbt: <code>unique</code>).</li><li><b>Conservation test:</b> a measure summed in the model equals the same measure in the source, under the same filter.</li><li><b>Row-count test:</b> a model at parent grain has exactly as many rows as the parent table.</li></ul>', lvl: 'deep' },
    { q: 'How do you handle many-to-many relationships in reports?', a: '<p>First decide the grain of the result.</p><ul><li>To filter (“products tagged sale”), use EXISTS.</li><li>To attribute (“revenue per tag”), accept that a product counts toward several tags. Tag totals then won’t add up to the grand total.</li><li>Or allocate weights, e.g. 1 / number of tags per product.</li></ul><p>Never sum a product-level measure over a bridge join and call it the total.</p>', lvl: 'deep' },
    { q: 'Can the planner warn you about fan-out?', a: '<p>No. The SQL is valid, so there is nothing to warn about. EXPLAIN only gives a hint: a join node whose estimated row count exceeds its outer input. Unique constraints let you prove that a join is 1:1. Postgres can also remove a LEFT JOIN completely when the inner side is unique and none of its columns are used.</p>', fu: 'What is join removal? (Postgres drops a LEFT JOIN to a unique key from the plan when the query uses none of its columns.)', lvl: 'deep' },
    { q: 'How does fan-out show up in JPA / Hibernate?', a: '<ul><li>A fetch join of a collection repeats the root entity once per child. Hibernate 5 needs <code>distinct</code> to remove the copies; Hibernate 6 removes them automatically.</li><li>Fetching two bag collections (unordered <code>List</code>s) in one query throws MultipleBagFetchException. Two <code>Set</code>s are allowed, but still load the full cross product.</li><li>Pagination combined with a collection fetch join runs in memory, and Hibernate logs warning HHH90003004.</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring Data: pre-aggregated DTO projection', lang: 'java', code: `public record OrderSummary(long id, BigDecimal total, long items, BigDecimal paid) {}

@Query(value = """
  SELECT o.id, o.total,
         coalesce(i.n, 0)    AS items,
         coalesce(p.paid, 0) AS paid
  FROM orders o
  LEFT JOIN (SELECT order_id, count(*) n FROM order_items GROUP BY order_id) i ON i.order_id = o.id
  LEFT JOIN (SELECT order_id, sum(amount) paid FROM payments GROUP BY order_id) p ON p.order_id = o.id
  WHERE o.customer_id = :customerId""", nativeQuery = true)
List<OrderSummary> summaries(@Param("customerId") long customerId);` },
    { title: 'JUnit + Testcontainers: conservation test', lang: 'java', code: `@Test
void reportDoesNotInflateRevenue() {
  BigDecimal source = jdbc.queryForObject("SELECT coalesce(sum(total),0) FROM orders", BigDecimal.class);
  BigDecimal report = jdbc.queryForObject("SELECT coalesce(sum(revenue),0) FROM monthly_revenue_v", BigDecimal.class);
  assertThat(report).isEqualByComparingTo(source);
}` }
  ]
});
