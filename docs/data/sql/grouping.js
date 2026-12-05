IA.register({
  track: 'sql',
  slug: 'grouping',
  title: 'GROUP BY, HAVING & grouping sets',
  tagline: '<code>GROUP BY</code> sorts rows into <b>buckets</b> and collapses each bucket to one row. <code>WHERE</code> removes rows <i>before</i> bucketing. <code>HAVING</code> removes buckets <i>after</i>. With <code>FILTER</code>, <code>ROLLUP</code> and <code>GROUPING()</code>, one query can replace five.',
  tldr: {
    problem: 'Reports need totals per group, subtotals, conditional counts and “groups with more than X”. A naive version glues several queries with UNION, piles up CASE expressions, or puts a row filter in HAVING instead of WHERE.',
    model: 'Postgres evaluates clauses in this order: <code>FROM → WHERE → GROUP BY → aggregates → HAVING → SELECT → ORDER BY</code>. Each aggregate sees only its bucket’s rows that passed WHERE and its own FILTER. Grouping sets compute several GROUP BYs in one pass. <code>GROUPING()</code> marks which rows are subtotals.',
    hook: 'A finance export showed a “NULL region” row that was really the grand total. Someone added it to the regions, and the board deck double-counted revenue.',
    facts: [
      { v: 'WHERE < HAVING', l: 'WHERE filters rows before grouping and can use indexes. HAVING filters groups after aggregation' },
      { v: 'GROUPING() = 1', l: 'means “this NULL is a subtotal placeholder”. 0 means the NULL is real data' },
      { v: 'PG9.1+', l: 'lets you select any column of a table when its primary key is in GROUP BY (functional dependency)' }
    ]
  },
  intro: {
    what: '<code>GROUP BY region</code> puts all rows with the same region into one bucket. An aggregate function such as <code>count(*)</code>, <code>sum(amount)</code> or <code>avg(amount)</code> then turns each bucket into one number. The result has <b>one row per bucket</b>, so its grain (what one row means) is one region.',
    analogy: { icon: '🪙', title: 'Sorting coins into jars', text: 'You pour a bag of coins on the table and drop each coin into a jar by country. Then you count each jar. Throwing out foreign tokens <i>before</i> sorting is WHERE. Setting aside jars with fewer than 10 coins <i>after</i> counting is HAVING.' },
    steps: [
      { t: 'Pick the bucket key', d: 'Each distinct value of the GROUP BY columns becomes one output row.', code: 'SELECT region, count(*), sum(amount)\nFROM sales\nGROUP BY region;' },
      { t: 'Filter rows first: WHERE', d: 'Only paid sales go into the buckets.', code: "WHERE status = 'paid'" },
      { t: 'Filter buckets after: HAVING', d: 'Keep only regions whose total is above 100. HAVING can use aggregates. WHERE cannot.', code: 'HAVING sum(amount) > 100' },
      { t: 'Only keys or aggregates in SELECT', d: 'Each output row stands for a whole bucket. So a plain column must be in GROUP BY, or be determined by a grouped key. Otherwise Postgres raises an error.' }
    ],
    widget: 'grouping-intro',
    terms: [
      ['aggregate', 'A function that turns many rows into one value: count, sum, avg, min, max, string_agg…'],
      ['group / bucket', 'All rows that share the same GROUP BY values.'],
      ['HAVING', 'A filter on groups. Postgres applies it after aggregation.'],
      ['FILTER (WHERE …)', 'Limits the rows one aggregate sees: <code>count(*) FILTER (WHERE status = \'paid\')</code>.'],
      ['ROLLUP', 'Adds subtotal rows and a grand-total row to a GROUP BY.']
    ]
  },
  visual: {
    title: 'Watch rows fall into buckets',
    caption: 'Each step routes one sales row. WHERE may reject it; otherwise it drops into its region’s bucket. Then the aggregates run, HAVING removes buckets, and ROLLUP adds a grand-total row. Watch for two different NULLs: a real “unknown region” bucket, and the total row.'
  },
  playground: {
    setup: `
CREATE TABLE sales (id int PRIMARY KEY, region text, product text, amount numeric NOT NULL, status text NOT NULL);
INSERT INTO sales VALUES
 (1,'EU','pen',50,'paid'),(2,'US','pen',120,'paid'),(3,'EU','ink',30,'refunded'),(4,NULL,'pen',40,'paid'),
 (5,'US','mug',20,'paid'),(6,'EU','mug',90,'paid'),(7,NULL,'ink',15,'refunded'),(8,'US','ink',60,'refunded');
CREATE TABLE customers (id int PRIMARY KEY, name text, city text);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int REFERENCES customers(id), amount numeric);
INSERT INTO customers VALUES (1,'Asha','Pune'),(2,'Ben','Austin');
INSERT INTO orders VALUES (1,1,10),(2,1,20),(3,2,5);`,
    presets: [
      { label: 'WHERE vs HAVING', sql: `SELECT region, count(*) AS n, sum(amount) AS total\nFROM sales\nWHERE status = 'paid'          -- rows, before grouping\nGROUP BY region\nHAVING sum(amount) > 100       -- groups, after aggregation\nORDER BY region NULLS LAST;`, note: 'Paid totals: EU 140, US 140, NULL 40. HAVING keeps EU and US.' },
      { label: 'FILTER', sql: `SELECT region,\n       count(*)                                     AS all_rows,\n       count(*)    FILTER (WHERE status = 'paid')     AS paid_n,\n       sum(amount) FILTER (WHERE status = 'refunded') AS refunded\nFROM sales\nGROUP BY region\nORDER BY region NULLS LAST;`, note: 'Several conditional aggregates in one pass over the table. If a FILTER matches no rows, <code>count</code> returns 0 but <code>sum</code> returns NULL.' },
      { label: 'ROLLUP + GROUPING()', sql: `SELECT region, product, sum(amount) AS total,\n       GROUPING(region, product) AS g      -- bitmask: 0 detail, 1 subtotal, 3 grand total\nFROM sales\nGROUP BY ROLLUP (region, product)\nORDER BY region NULLS LAST, product NULLS LAST, g;`, note: 'Find the two kinds of NULL region. Rows with g = 0 or 1 are real data (unknown region). The row with g = 3 is the grand total.' },
      { label: 'GROUPING SETS / CUBE', sql: `SELECT CASE WHEN GROUPING(region) = 1 THEN '(all)' ELSE coalesce(region, '(unknown)') END AS region,\n       CASE WHEN GROUPING(product) = 1 THEN '(all)' ELSE product END AS product,\n       sum(amount) AS total\nFROM sales\nGROUP BY GROUPING SETS ((region), (product), ())\nORDER BY 1, 2;`, note: 'Totals per region, per product, and overall, in one query. <code>CUBE (region, product)</code> would also add every region-product combination.' },
      { label: 'PK dependency', sql: `-- name and city are not in GROUP BY, but c.id is the primary key (PK): allowed (PG9.1+)\nSELECT c.id, c.name, c.city, sum(o.amount) AS spent\nFROM customers c JOIN orders o ON o.customer_id = c.id\nGROUP BY c.id\nORDER BY c.id;`, note: 'Try <code>GROUP BY c.name</code> instead. Postgres raises an error: city must appear in GROUP BY.' },
      { label: 'Ordered string_agg', sql: `SELECT region,\n       string_agg(product, ', ' ORDER BY amount DESC) AS by_amount,\n       array_agg(DISTINCT product ORDER BY product)    AS distinct_products\nFROM sales\nGROUP BY region\nORDER BY region NULLS LAST;`, note: 'Without ORDER BY inside the aggregate, the element order is unspecified. It can change when the plan changes.' }
    ]
  },
  gotchas: [
    { trap: 'HAVING used as WHERE', code: `GROUP BY region HAVING region <> 'EU'`, why: 'It works. The planner even moves simple non-aggregate HAVING conditions into WHERE. But a reader assumes HAVING filters groups, so the intent is hidden. Conditions on rows belong in WHERE.', fix: 'Use HAVING only for conditions on aggregates.' },
    { trap: 'Subtotal NULL vs data NULL', why: 'ROLLUP, CUBE and GROUPING SETS put NULL in each column that a row totals over. If the data also has NULLs, the two look identical. Code like <code>coalesce(region, \'Total\')</code> then labels unknown regions as “Total”.', fix: 'Detect subtotal rows with <code>GROUPING(col) = 1</code>. Never rely on IS NULL for that.' },
    { trap: 'sum() over zero rows is NULL, not 0', code: `sum(amount) FILTER (WHERE status = 'void')  -- NULL`, why: 'For empty input, count returns 0, but sum, avg, min, max and the other common aggregates return NULL. Your Java code then receives a null BigDecimal.', fix: '<code>coalesce(sum(amount), 0)</code>.' },
    { trap: 'Non-grouped column in SELECT', code: `SELECT region, product, sum(amount) FROM sales GROUP BY region;  -- ERROR`, why: 'Postgres refuses to pick an arbitrary product per region. MySQL without the ONLY_FULL_GROUP_BY mode picks one without warning. The exception: columns of a table whose primary key (PK) is grouped.', fix: 'Add the column to GROUP BY, wrap it in an aggregate, or group by the PK.' },
    { trap: 'string_agg / array_agg order is not guaranteed', why: 'Without ORDER BY inside the aggregate, elements arrive in whatever order the plan reads them. A parallel plan or a new index changes the string. That breaks caches, snapshot tests and diffs.', fix: '<code>string_agg(x, \',\' ORDER BY x)</code>.' },
    { trap: 'count(col) vs count(*)', why: '<code>count(col)</code> skips NULLs, and so does <code>count(DISTINCT col)</code>. <code>GROUP BY col</code>, by contrast, puts all NULLs into one group.', fix: 'Choose on purpose: <code>count(*)</code> counts rows, <code>count(col)</code> counts non-null values.' },
    { trap: 'GROUP BY 1, 2 by position', why: 'The numbers refer to SELECT-list positions. If someone inserts a column at the start of SELECT, the query groups by the wrong column and may still run.', fix: 'Use column names in application code. Positions are fine in ad-hoc queries.' }
  ],
  scenarios: [
    { title: 'Board deck revenue counted the grand total twice',
      symptom: 'The regional revenue on a slide added up to twice the company total. One region was labeled “Unknown”.',
      diagnose: `SELECT region, GROUPING(region) AS g, sum(amount)\nFROM sales GROUP BY ROLLUP (region);\n-- two rows with region NULL: g=0 (real unknown) and g=1 (grand total)`,
      cause: 'The export mapped every NULL region to “Unknown”, including the ROLLUP grand total. The spreadsheet then summed all rows.',
      fix: 'Label rows with GROUPING(). Mark subtotal rows in a separate column, or filter them out of exports that people will sum.',
      fixCode: `SELECT CASE WHEN GROUPING(region) = 1 THEN 'TOTAL'\n            ELSE coalesce(region, 'Unknown') END AS region_label,\n       sum(amount)\nFROM sales GROUP BY ROLLUP (region);` },
    { title: 'Daily stats query: 14 s → 300 ms by moving one line',
      symptom: 'A “paid orders per merchant yesterday” job scanned months of data.',
      diagnose: `EXPLAIN SELECT merchant_id, count(*) FROM orders\nGROUP BY merchant_id, created_at::date\nHAVING created_at::date = current_date - 1;\n-- Seq Scan, HashAggregate over 90M rows`,
      cause: 'The filter sat in HAVING, on <code>created_at::date</code>. Postgres does move this non-aggregate condition into WHERE. But the condition is on a cast expression, so the plain index on <code>created_at</code> doesn’t apply. Postgres scanned months of rows to find one day.',
      fix: 'Filter rows in WHERE with a sargable range on the indexed column. Sargable means the condition compares the bare column, so an index can serve it.',
      fixCode: `SELECT merchant_id, count(*) FROM orders\nWHERE created_at >= current_date - 1 AND created_at < current_date\nGROUP BY merchant_id;` },
    { title: 'Cache churn from string_agg',
      symptom: 'An ETag (an HTTP cache-validation hash) was computed from a <code>string_agg(tag, \',\')</code> column. It changed on every deploy and invalidated content delivery network (CDN) caches for 2M product pages.',
      diagnose: `SELECT product_id, string_agg(tag, ',') FROM product_tags GROUP BY 1 LIMIT 5;\n-- order differs between runs after a new index / parallel plan`,
      cause: 'Without ORDER BY inside the call, the aggregate’s input order is undefined.',
      fix: 'Add ORDER BY inside the aggregate.',
      fixCode: `string_agg(tag, ',' ORDER BY tag)` }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many rows?', code: `SELECT region, sum(amount) FROM sales\nWHERE status = 'paid'\nGROUP BY region\nHAVING sum(amount) > 100;`, options: ['1', '2', '3', '4'], answer: 1, explain: 'Paid totals: EU 50+90 = 140, US 120+20 = 140, NULL 40. HAVING keeps <b>2</b>.' },
    { kind: 'predict', q: 'Now with no WHERE and no HAVING. How many groups?', code: `SELECT region, count(*) FROM sales GROUP BY region;`, options: ['2', '3', '4', '8'], answer: 1, explain: 'EU, US and one group for NULL: <b>3</b>. GROUP BY puts all NULLs together.' },
    { kind: 'predict', q: 'How many rows does ROLLUP produce here?', code: `SELECT region, sum(amount) FROM sales\nGROUP BY ROLLUP (region);`, options: ['3', '4', '5', '6'], answer: 1, explain: '3 region groups (EU, US, NULL) plus 1 grand total = <b>4</b>. Two of them show region NULL.' },
    { kind: 'predict', q: 'The only EU mug sale is paid. What is the result?', code: `SELECT sum(amount) FILTER (WHERE status = 'refunded') AS r\nFROM sales WHERE region = 'EU' AND product = 'mug';`, options: ['0', 'NULL', '90', 'ERROR'], answer: 1, explain: 'The only EU mug row is paid, so the filtered input is empty. sum returns <b>NULL</b>; count would return 0.' },
    { kind: 'bug', q: 'What happens?', code: `SELECT c.name, c.city, sum(o.amount)\nFROM customers c JOIN orders o ON o.customer_id = c.id\nGROUP BY c.name;`, options: ['Works', 'ERROR: c.city must appear in GROUP BY', 'Returns NULL city', 'Picks an arbitrary city'], answer: 1, explain: 'Functional dependency applies only when the <b>primary key</b> is grouped. <code>name</code> isn’t a key, so Postgres raises an <b>ERROR</b>. <code>GROUP BY c.id</code> would work.' },
    { kind: 'predict', q: 'What is the result?', code: `SELECT string_agg(product, ',' ORDER BY amount DESC)\nFROM sales WHERE region = 'US';`, options: ['pen,ink,mug', 'ink,mug,pen', 'pen,mug,ink', 'mug,ink,pen'], answer: 0, explain: 'US rows: pen 120, mug 20, ink 60. Sorted by amount, descending: <b>pen,ink,mug</b>.' }
  ],
  interview: [
    { q: 'What is the logical order of evaluation in a SELECT with GROUP BY?', a: '<p>FROM/JOIN → WHERE → GROUP BY → aggregates → HAVING → window functions → SELECT list → DISTINCT → ORDER BY → LIMIT.</p><p>So WHERE can’t reference aggregates or SELECT-list aliases. HAVING can reference aggregates.</p>', fu: 'Can ORDER BY use a SELECT alias? (Yes. In Postgres GROUP BY can too, but WHERE and HAVING can’t.)', lvl: 'core' },
    { q: 'WHERE vs HAVING: when does it matter for performance?', a: '<p>WHERE removes rows before aggregation and can use indexes. HAVING runs only after every group is built. Postgres moves HAVING conditions that contain no aggregates into WHERE when it can (not with grouping sets). Don’t rely on that: write row filters in WHERE.</p>', lvl: 'core' },
    { q: 'Explain FILTER vs CASE inside aggregates.', a: '<p><code>count(*) FILTER (WHERE paid)</code> gives the same result as <code>count(CASE WHEN paid THEN 1 END)</code>. It also matches <code>sum(CASE WHEN paid THEN 1 ELSE 0 END)</code>, except on empty input, where sum returns NULL.</p><p>FILTER has three advantages:</p><ul><li>it is easier to read;</li><li>it works with any aggregate, including <code>array_agg</code> and ordered-set aggregates (like <code>percentile_cont</code>);</li><li>it is SQL standard (PG9.4+).</li></ul>', lvl: 'core' },
    { q: 'What are GROUPING SETS, ROLLUP and CUBE, and how are they executed?', a: '<ul><li><b>GROUPING SETS</b> lists several groupings that one query computes.</li><li><code>ROLLUP(a,b)</code> means the sets (a,b), (a) and ().</li><li><code>CUBE(a,b)</code> means all 4 subsets.</li></ul><p>Postgres can serve several sets from one sort order (GroupAggregate or MixedAggregate). Since PG10 it can also hash several sets at once. A UNION ALL of separate GROUP BYs would scan the table once per set, so grouping sets are much cheaper.</p>', lvl: 'deep' },
    { q: 'How do you tell a subtotal NULL from a data NULL?', a: '<p><code>GROUPING(col)</code> returns 1 when the row totals over col, so its NULL is a placeholder. It returns 0 when col holds a real grouping value. With several arguments it returns a bitmask (one bit per column). For example, <code>GROUPING(region, product)</code> = 3 on the grand-total row.</p>', lvl: 'core' },
    { q: 'Why can you select c.name when grouping by c.id?', a: '<p>Since Postgres (PG) 9.1, if GROUP BY contains a table’s primary key, all of that table’s columns are functionally dependent on it. That means each key value fixes one value for every column, so Postgres allows them in SELECT.</p><ul><li>It works only for the primary key, not for unique indexes or other keys.</li><li>It works only for base tables, not views or subqueries.</li><li>A view that relies on it blocks dropping that primary key.</li></ul>', lvl: 'deep' },
    { q: 'HashAggregate vs GroupAggregate?', a: '<ul><li><b>HashAggregate</b> builds a hash table of groups. It needs no sort, and its memory grows with the number of groups. Since PG13 it spills to disk instead of exceeding its memory limit.</li><li><b>GroupAggregate</b> needs input sorted by the group keys, from an index or a Sort node. It streams with constant memory.</li></ul><p>The planner picks one by the estimated group count. A bad n_distinct estimate (the planner’s guess of distinct values) can make a hash aggregate spill heavily.</p>', lvl: 'deep' },
    { q: 'How do you make string_agg deterministic?', a: '<p>Put ORDER BY inside the call: <code>string_agg(x, \',\' ORDER BY x)</code>. Without it, the order depends on the plan. Since PG16 the planner can also pre-sort the input for ordered aggregates when that is cheaper.</p>', lvl: 'core' },
    { q: 'What does count(DISTINCT x) cost, and what are the alternatives?', a: '<p>Postgres sorts each group’s values to remove duplicates. It does not hash them, and it can’t parallelize a DISTINCT aggregate, so this can be slow.</p><p>Alternatives:</p><ul><li>group by (key, x) in a subquery, then count;</li><li>for dashboards, an approximate count with a HyperLogLog extension (a small sketch that estimates distinct counts).</li></ul>', lvl: 'deep' }
  ],
  code: [
    { title: 'Spring Data: aggregate projection with FILTER (native)', lang: 'java', code: `public interface RegionStats { String getRegion(); long getPaidCount(); BigDecimal getRefunded(); boolean isTotal(); }

@Query(value = """
  SELECT region,
         count(*) FILTER (WHERE status = 'paid')                      AS paidCount,
         coalesce(sum(amount) FILTER (WHERE status = 'refunded'), 0)  AS refunded,
         GROUPING(region) = 1                                         AS total
  FROM sales
  GROUP BY ROLLUP (region)""", nativeQuery = true)
List<RegionStats> regionStats();`, note: 'Return the <code>total</code> flag, so the client doesn’t have to guess from a null region.' },
    { title: 'JPQL: GROUP BY entity', lang: 'java', code: `// Hibernate expands "group by c" to all of c's columns (or its id where allowed)
@Query("select c, sum(o.amount) from Customer c join c.orders o group by c")
List<Object[]> spendPerCustomer();` }
  ]
});
