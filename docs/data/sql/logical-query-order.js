IA.register({
  track: 'sql',
  slug: 'logical-query-order',
  title: 'Logical query processing order',
  tagline: 'You write <code>SELECT</code> first, but Postgres evaluates it <b>sixth</b>: FROM → JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT. This order explains alias errors and aggregate errors. It also explains why LIMIT without ORDER BY returns arbitrary rows.',
  tldr: {
    problem: 'Errors like “column total does not exist”, “aggregate functions are not allowed in WHERE” and “must appear in the GROUP BY clause” have one cause. So does paging that skips rows. The writer read the SQL top to bottom.',
    model: 'Each clause takes a set of rows (a relation) and returns a new one. A clause sees only names created by clauses <b>before</b> it in logical order. SELECT creates the aliases. So only DISTINCT and ORDER BY can use them, plus GROUP BY as a Postgres extension.',
    hook: '“Why does <code>ORDER BY total</code> work but <code>WHERE total &gt; 50</code> fail?” Because WHERE runs before SELECT names the column.',
    facts: [
      { v: '6th', l: 'position of SELECT in the logical order. Window functions run between HAVING and DISTINCT' },
      { v: 'logical ≠ physical', l: 'the planner may reorder work, as long as the result is the same. It pushes filters into scans and stops early for LIMIT' },
      { v: 'bare alias only', l: '<code>ORDER BY total</code> works, but <code>ORDER BY total + 1</code> fails. Inside an expression, ORDER BY sees only input columns' }
    ]
  },
  intro: {
    what: 'A SQL query is a recipe made of clauses. The database doesn’t run them in the order you type them. First it gathers the rows (FROM, JOIN) and filters them (WHERE). Then it groups them (GROUP BY, HAVING) and picks the columns to show (SELECT). Last, it sorts and cuts the list (ORDER BY, LIMIT).',
    analogy: { icon: '🍳', title: 'A recipe card', text: 'The card’s title says “Pancakes for 2” (SELECT). But you can’t plate pancakes before you fetch the ingredients (FROM), throw out the bad eggs (WHERE) and mix them in batches (GROUP BY). The name on top is the last thing that becomes real.' },
    steps: [
      { t: 'Gather: FROM and JOIN', d: 'Build one big set of rows from your tables.', code: 'FROM orders o\nJOIN customers c ON c.id = o.customer_id' },
      { t: 'Filter rows: WHERE', d: 'Drop the individual rows you don’t want.', code: "WHERE o.status = 'paid'" },
      { t: 'Group and filter groups: GROUP BY, HAVING', d: 'Collapse rows into groups and compute totals. Then drop whole groups.', code: 'GROUP BY c.city\nHAVING SUM(o.amount) > 50' },
      { t: 'Shape, sort, cut: SELECT, ORDER BY, LIMIT', d: 'Pick and name the output columns. Sort them, and keep the top few.', code: 'SELECT c.city, SUM(o.amount) AS total\n...\nORDER BY total DESC\nLIMIT 2' }
    ],
    terms: [
      ['clause', 'One part of a query: FROM, WHERE, GROUP BY…'],
      ['alias', 'A new name: <code>SUM(amount) AS total</code> or <code>orders o</code>.'],
      ['aggregate', 'A function over many rows: SUM, COUNT, AVG, MAX.'],
      ['group', 'A set of rows sharing the GROUP BY value, reduced to one output row.'],
      ['HAVING', 'A WHERE for groups, applied after aggregation.']
    ]
  },
  visual: {
    title: 'Rows flowing through the clauses',
    caption: 'Press Play to watch 9 orders shrink to 2 result rows. A struck-through row is removed at that step. Try the alias variants of the filter to see exactly where they fail.'
  },
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL, city text NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers(id), amount numeric(10,2) NOT NULL, status text NOT NULL);
INSERT INTO customers VALUES (1,'Asha','Pune'),(2,'Ben','Austin'),(3,'Chen','Pune'),(4,'Dina','Oslo'),(5,'Eve','Lima');
INSERT INTO orders VALUES (101,1,250,'paid'),(102,1,80,'refunded'),(103,2,40,'paid'),(104,NULL,99,'paid'),
 (105,3,120,'paid'),(106,4,30,'paid'),(107,2,90,'paid'),(108,4,20,'refunded'),(109,5,60,'paid');`,
    presets: [
      { label: 'Full pipeline', sql: `SELECT DISTINCT c.city, SUM(o.amount) AS total\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.city\nHAVING SUM(o.amount) > 50\nORDER BY total DESC\nLIMIT 2;`, note: 'Same query as the animation: Pune 370, Austin 130.' },
      { label: 'Alias in WHERE ✗', sql: `SELECT id, amount * 1.18 AS gross\nFROM orders\nWHERE gross > 100;`, note: 'ERROR: column "gross" does not exist. To fix it, repeat the expression, or wrap the query in a subquery or LATERAL join.' },
      { label: 'Alias via LATERAL ✓', sql: `SELECT o.id, x.gross\nFROM orders o\nCROSS JOIN LATERAL (SELECT o.amount * 1.18 AS gross) x\nWHERE x.gross > 100\nORDER BY x.gross DESC;`, note: 'LATERAL computes the expression in FROM, so WHERE can see it. You name it once and use it everywhere.' },
      { label: 'Alias in ORDER BY rules', sql: `SELECT id, amount AS a FROM orders ORDER BY a DESC LIMIT 3;     -- ok\nSELECT id, amount AS a FROM orders ORDER BY a + 0 DESC LIMIT 3; -- error`, note: 'A bare output name works. Inside an expression, ORDER BY looks up input columns only.' },
      { label: 'GROUP BY alias (PG ext.)', sql: `SELECT upper(c.city) AS city_u, count(*)\nFROM orders o JOIN customers c ON c.id = o.customer_id\nGROUP BY city_u ORDER BY 1;`, note: 'Postgres (PG) allows output names and column positions in GROUP BY. Standard SQL does not.' },
      { label: 'Window after HAVING', sql: `SELECT c.city, SUM(o.amount) AS total,\n       rank() OVER (ORDER BY SUM(o.amount) DESC) AS rnk\nFROM orders o JOIN customers c ON c.id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.city\nHAVING SUM(o.amount) > 50;`, note: 'HAVING removes Oslo before rank() runs. So the ranks are 1, 2, 3 among the remaining cities.' }
    ]
  },
  gotchas: [
    { trap: 'Select alias in WHERE or HAVING', code: `SELECT amount * 1.18 AS gross FROM orders\nWHERE gross > 100;       -- column "gross" does not exist`, why: 'Postgres evaluates WHERE and HAVING before SELECT creates the name. Unlike MySQL, Postgres doesn’t allow output aliases in HAVING.', fix: '<ul><li>Repeat the expression.</li><li>Use a subquery or a Common Table Expression (CTE, a <code>WITH</code> query).</li><li>Compute it in <code>CROSS JOIN LATERAL (SELECT … AS gross)</code>.</li></ul>' },
    { trap: 'Aggregates in WHERE', code: `WHERE SUM(amount) > 50   -- aggregate functions are not allowed in WHERE`, why: 'WHERE looks at one row at a time. When it runs, the groups don’t exist yet.', fix: 'Put row filters in WHERE and group filters in HAVING. Prefer WHERE whenever possible, because it leaves fewer rows to aggregate.' },
    { trap: 'Alias inside an ORDER BY expression', code: `SELECT amount AS a FROM orders ORDER BY a + 0;  -- column "a" does not exist`, why: 'ORDER BY accepts a bare output column name or a column position. Inside an expression, Postgres resolves names against input columns only.', fix: 'Repeat the expression, use the column position (<code>ORDER BY 1</code>), or wrap the query in a subquery.' },
    { trap: 'Ambiguous names: GROUP BY and ORDER BY resolve differently', code: `SELECT upper(city) AS city FROM customers GROUP BY city ORDER BY city;`, why: 'Here <code>city</code> is both an input column and an output alias. GROUP BY picks the <b>input</b> column, while ORDER BY picks the <b>output</b> column. So the query can group by one thing and sort by another.', fix: 'Never give an expression the alias of an existing input column.' },
    { trap: 'LIMIT without ORDER BY', why: 'Logically, rows have no order before ORDER BY. Physically, the order changes with the plan, with parallel workers, and when two sequential scans share one pass over a table (synchronized scans).', fix: 'When paging, always ORDER BY a unique key. Add <code>id</code> as a tie-breaker.' },
    { trap: 'SELECT DISTINCT with ORDER BY on a hidden column', code: `SELECT DISTINCT city FROM customers ORDER BY name;`, why: 'Postgres raises “for SELECT DISTINCT, ORDER BY expressions must appear in select list”. After DISTINCT, one city row stands for many names. So “sort by name” has no single answer.', fix: '<ul><li>Add the column to SELECT.</li><li>Or aggregate it: <code>ORDER BY min(name)</code> with GROUP BY.</li><li>Or use <code>DISTINCT ON</code>.</li></ul>' },
    { trap: 'Expecting a WHERE filter to run before a function in SELECT', code: `SELECT 1 / x FROM t WHERE x <> 0;   -- usually fine\nSELECT CASE WHEN x <> 0 THEN 1 / x END ...;  -- the guaranteed-safe form`, why: 'Logical order defines what the result means. It does not fix the order in which each expression is evaluated. The planner can inline, push down or reorder filter conditions. It can also compute constant expressions early, at planning time.', fix: 'Guard risky expressions with CASE. The Postgres docs name CASE as the way to control evaluation order. Two caveats: constant subexpressions may still be folded at planning time, and aggregates inside CASE are computed first.' }
  ],
  scenarios: [
    { title: 'Infinite scroll shows duplicate and missing products',
      symptom: 'Users see the same product on pages 2 and 3, and some products never appear.',
      diagnose: `SELECT id, price FROM products ORDER BY price LIMIT 20 OFFSET 40;\n-- many products share the same price`,
      cause: 'ORDER BY price isn’t unique. Rows with equal prices can come back in a different order on each query. So the OFFSET windows overlap.',
      fix: 'Add a unique key as the last sort column. Prefer keyset pagination: filter on the last key you saw instead of using OFFSET.',
      fixCode: `SELECT id, price FROM products\nWHERE (price, id) > ($1, $2)\nORDER BY price, id\nLIMIT 20;` },
    { title: 'Monthly revenue report is 20× too slow',
      symptom: 'A report filters out cancelled orders with HAVING and takes minutes.',
      diagnose: `EXPLAIN SELECT customer_id, sum(amount)\nFROM orders GROUP BY customer_id, status\nHAVING status <> 'cancelled';`,
      cause: 'The author wrote a row-level filter as HAVING. HAVING can only see grouped columns, so <code>status</code> had to join the GROUP BY. Postgres can move a simple HAVING condition on a grouped column into WHERE. But the extra GROUP BY column still changes the grouping itself.',
      fix: 'Filter rows in WHERE, before grouping. Keep HAVING for conditions on aggregates.',
      fixCode: `SELECT customer_id, sum(amount)\nFROM orders\nWHERE status <> 'cancelled'\nGROUP BY customer_id;` },
    { title: 'Dashboard “top cities” changes between refreshes',
      symptom: 'The top-3 list reshuffles even though no data changed.',
      diagnose: `SELECT city, count(*) FROM customers GROUP BY city LIMIT 3;   -- no ORDER BY`,
      cause: 'The query has LIMIT without ORDER BY. Postgres often groups with a hash table (a HashAggregate node). Its output order depends on hashing and memory, and can differ across plans and versions.',
      fix: 'ORDER BY the measure, plus a tie-breaker.',
      fixCode: `ORDER BY count(*) DESC, city\nLIMIT 3` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What happens?', code: `SELECT id, amount * 2 AS dbl FROM orders WHERE dbl > 200;`, options: ['2 rows', '3 rows', 'ERROR: column "dbl" does not exist', 'ERROR: syntax error'], answer: 2, explain: 'Postgres evaluates WHERE before SELECT defines <code>dbl</code>.' },
    { kind: 'predict', q: 'How many rows?', code: `SELECT c.city, SUM(o.amount) AS total\nFROM orders o JOIN customers c ON c.id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.city\nHAVING SUM(o.amount) > 50;`, options: ['2', '3', '4', '5'], answer: 1, explain: 'Paid totals: Pune 370, Austin 130, Lima 60, Oslo 30. HAVING &gt; 50 keeps <b>3</b>.' },
    { kind: 'predict', q: 'Does this run, and how many rows?', code: `SELECT status, count(*) AS n FROM orders GROUP BY status ORDER BY n DESC;`, options: ['ERROR: column "n" does not exist', '2 rows', '9 rows', '1 row'], answer: 1, explain: 'ORDER BY runs after SELECT, so the bare alias <code>n</code> works. paid 7, refunded 2: <b>2 rows</b>.' },
    { kind: 'predict', q: 'What happens?', code: `SELECT status, count(*) AS n FROM orders GROUP BY status ORDER BY n * -1;`, options: ['2 rows, ascending by n', '2 rows, descending by n', 'ERROR: column "n" does not exist', 'ERROR: aggregate in ORDER BY'], answer: 2, explain: 'ORDER BY recognizes an alias only as a bare name. Inside an expression, Postgres looks <code>n</code> up as an input column, and there is none.' },
    { kind: 'predict', q: 'Which city does this return?', code: `SELECT c.city, SUM(o.amount) AS total,\n       rank() OVER (ORDER BY SUM(o.amount)) AS r\nFROM orders o JOIN customers c ON c.id = o.customer_id\nWHERE o.status = 'paid'\nGROUP BY c.city HAVING SUM(o.amount) > 50\nORDER BY r LIMIT 1;`, options: ['Oslo', 'Lima', 'Austin', 'Pune'], answer: 1, explain: 'Window functions run after HAVING, so Oslo (30) is already gone. The smallest remaining total is Lima (60).' },
    { kind: 'predict', q: 'How many rows does this return? (order 104 has customer_id NULL)', code: `SELECT DISTINCT c.city\nFROM orders o LEFT JOIN customers c ON c.id = o.customer_id;`, options: ['4', '5', '6', '9'], answer: 1, explain: 'Four named cities (Pune, Austin, Oslo, Lima), plus one NULL from guest order 104. DISTINCT treats NULLs as equal to each other, so they collapse into one row: <b>5</b>.' }
  ],
  interview: [
    { q: 'Give the logical order of a SELECT and use it to explain one common error.', a: '<p>FROM/JOIN → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT/OFFSET.</p><p>Example: <code>WHERE total &gt; 50</code> fails. <code>total</code> is defined in SELECT, which hasn’t run yet.</p>', fu: 'Where do window functions fit, and why can’t you filter on them in WHERE?', lvl: 'core' },
    { q: 'Why can ORDER BY use a select alias but not WHERE?', a: '<p>ORDER BY runs after SELECT, on the output rows. For a bare name in ORDER BY, Postgres checks output columns first, then input columns. For an expression in ORDER BY, it checks input columns only. So <code>ORDER BY alias + 1</code> fails.</p>', lvl: 'core' },
    { q: 'WHERE vs HAVING: when does it matter for performance?', a: '<p>WHERE filters before grouping. Fewer rows get aggregated, and indexes can help. HAVING filters after grouping. Postgres moves HAVING conditions that contain no aggregates into WHERE automatically. It does so only when the result can’t change, so not with grouping sets, for example.</p>', lvl: 'deep' },
    { q: 'Does the database execute clauses in logical order?', a: '<p>No. Logical order defines the result. Any plan that gives the same result is allowed. The planner can:</p><ul><li>push filter conditions into scans and below joins</li><li>reorder joins</li><li>read an index to get rows already sorted</li><li>use a top-N heapsort for ORDER BY + LIMIT, keeping only the best N rows in memory</li><li>stop a scan early</li></ul>', lvl: 'core' },
    { q: 'How do you reuse a computed expression in WHERE without repeating it?', a: '<ul><li>Wrap the query in a subquery.</li><li>Or use a CTE. Since PG12, Postgres inlines a CTE that is referenced once, unless you mark it MATERIALIZED.</li><li>Or use <code>CROSS JOIN LATERAL (SELECT expr AS name)</code>, so the name exists in FROM.</li></ul>', lvl: 'core' },
    { q: 'What does “must appear in the GROUP BY clause or be used in an aggregate function” mean?', a: '<p>After GROUP BY, each output row stands for a group. A column you didn’t group by may hold many values in one group, so SELECT can’t pick one. One exception: if you group by a table’s primary key, PG9.1+ allows the table’s other columns. Each of them has exactly one value per key (it is functionally dependent on the key).</p>', lvl: 'deep' },
    { q: 'Where does DISTINCT ON fit, and what does it need?', a: '<p>It runs at the DISTINCT step. It keeps the first row of each group of the ON expressions, and ORDER BY defines “first”. The ORDER BY must start with the DISTINCT ON expressions. The classic use is the latest row per key.</p>', lvl: 'deep' },
    { q: 'Why is OFFSET pagination both slow and unstable?', a: '<p>Slow: OFFSET still produces the skipped rows and then throws them away, so cost grows with the page number. Unstable: without a unique sort order, rows can move between pages. Keyset pagination (<code>WHERE (k, id) &gt; ($1, $2) ORDER BY k, id LIMIT n</code>) is stable and can use an index.</p>', lvl: 'core' },
    { q: 'In which clause are set operations (UNION) applied relative to ORDER BY and LIMIT?', a: '<p>Each SELECT branch runs its own pipeline up to DISTINCT. Then UNION, INTERSECT or EXCEPT combines the branches. A trailing ORDER BY or LIMIT applies to the combined result. To sort or limit one branch, put it in parentheses.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'JPQL follows the same order', lang: 'java', code: `// JPQL (Jakarta Persistence Query Language) too: SELECT aliases work in ORDER BY, not in WHERE/HAVING
@Query("select c.city as city, sum(o.amount) as total from Order o join o.customer c " +
       "where o.status = 'PAID' group by c.city having sum(o.amount) > :min order by total desc")
List<CityTotal> topCities(@Param("min") BigDecimal min, Pageable page);  // Pageable adds LIMIT/OFFSET`, note: 'If you pass a <code>Sort</code> in Pageable, end it with a unique column. Otherwise pages can overlap.' },
    { title: 'Keyset pagination with JdbcTemplate', lang: 'java', code: `List<Product> next = jdbc.query("""
    select id, price, name from products
    where (price, id) > (?, ?)
    order by price, id
    limit ?""", mapper, lastPrice, lastId, 20);` }
  ]
});
