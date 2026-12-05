IA.register({
  track: 'sql',
  slug: 'window-ranking',
  title: 'Window functions I: ranking',
  tagline: 'A window function computes a value <b>across related rows</b> and keeps every row. GROUP BY collapses rows; <code>OVER (PARTITION BY … ORDER BY …)</code> doesn’t. The ranking functions differ only in how they treat <b>ties</b>, and most ranking bugs come from that difference.',
  tldr: {
    problem: '“Top 3 per department”, “rank sellers” and “remove duplicates but keep the latest row” are everyday tasks. Teams get them wrong in three ways: the wrong ranking function, a filter in the wrong place, or no tiebreaker. Without a tiebreaker, results change from run to run.',
    model: 'Postgres splits rows into <b>partitions</b> and sorts each one by the window’s ORDER BY. Then each row gets a number from its position: <code>ROW_NUMBER</code> 1,2,3,4 · <code>RANK</code> 1,1,3,4 · <code>DENSE_RANK</code> 1,1,2,3. This happens <b>after</b> WHERE, GROUP BY and HAVING.',
    hook: 'A deduplication job used <code>ROW_NUMBER() OVER (PARTITION BY email ORDER BY updated_at)</code>. Two rows shared an updated_at, so each run deleted a different “duplicate”.',
    facts: [
      { v: 'rows in = rows out', l: 'window functions never remove or merge rows. To filter on their result, you need an outer query' },
      { v: '1,1,3 vs 1,1,2', l: 'RANK leaves gaps after ties, DENSE_RANK doesn’t, and ROW_NUMBER breaks ties in an arbitrary order' },
      { v: 'PG15+', l: 'Run Condition: an outer <code>WHERE rn &lt;= N</code> lets the WindowAgg node stop emitting rows early' }
    ]
  },
  intro: {
    what: 'Sometimes you want a per-group result <b>next to each row</b>, not one row per group. For example: “each employee, with their salary rank inside their department”. A <b>window function</b> does that. It looks at a “window” of related rows (the department), but every employee stays in the result.',
    analogy: { icon: '🏅', title: 'Race results per age group', text: 'Every runner stays on the results sheet. Within each age group (the partition), runners are sorted by time (ORDER BY) and get a place number. Now two runners finish with the same time. Do they share 1st place? Is the next runner 2nd or 3rd? That is the difference between RANK, DENSE_RANK and ROW_NUMBER.' },
    steps: [
      { t: 'GROUP BY collapses', d: '<code>SELECT dept, max(salary) … GROUP BY dept</code> returns 3 rows for 3 departments. The employee names are gone.' },
      { t: 'OVER keeps rows', d: 'A window computes per department too, but every employee stays and gets a number.', code: 'SELECT name, dept, salary,\n  rank() OVER (PARTITION BY dept\n               ORDER BY salary DESC) AS r\nFROM employees;' },
      { t: 'PARTITION BY = per group', d: 'Numbering restarts at 1 in each department. Without PARTITION BY, the whole table is one partition.' },
      { t: 'Filtering needs a wrapper', d: 'You can’t write <code>WHERE r = 1</code> in the same SELECT, because Postgres computes windows after WHERE.', code: 'SELECT * FROM (\n  SELECT …, rank() OVER (…) AS r FROM employees\n) t WHERE r = 1;' }
    ],
    widget: 'window-ranking-intro',
    terms: [
      ['window function', 'A function computed over a set of rows related to the current row, written with <code>OVER (…)</code>.'],
      ['partition', 'The group of rows a window looks at (<code>PARTITION BY dept</code>).'],
      ['ROW_NUMBER', '1, 2, 3… with no shared numbers. Tied rows get distinct numbers in an arbitrary order.'],
      ['RANK / DENSE_RANK', 'Tied rows share a number. RANK then skips numbers; DENSE_RANK doesn’t.'],
      ['NTILE(n)', 'Splits each partition into n buckets of nearly equal size, numbered 1 to n.']
    ]
  },
  visual: {
    title: 'Partition, sort, number: three ranking functions side by side',
    caption: 'Step through it. Postgres splits the rows into department partitions, sorts each by salary, then numbers one row at a time. Ties are highlighted. Remove the tiebreaker to see ROW_NUMBER become non-deterministic (different on each run). Remove PARTITION BY to rank the whole company. The row count never changes.'
  },
  playground: {
    setup: `
CREATE TABLE employees (id int PRIMARY KEY, name text NOT NULL, dept text NOT NULL, salary int NOT NULL);
INSERT INTO employees VALUES
 (1,'Ana','eng',120),(2,'Bo','eng',120),(3,'Cy','eng',100),(4,'Di','eng',90),
 (5,'Ed','ops',80),(6,'Fi','ops',75),(7,'Gu','ops',75),(8,'Hal','sales',70);
CREATE TABLE big_emp AS SELECT g AS id, 'd' || (g % 50) AS dept, (g * 7919) % 100000 AS salary FROM generate_series(1, 50000) g;
ANALYZE;`,
    presets: [
      { label: 'Side by side', sql: `SELECT dept, name, salary,\n       row_number() OVER (PARTITION BY dept ORDER BY salary DESC, id) AS rn,\n       rank()       OVER w AS rnk,\n       dense_rank() OVER w AS drnk,\n       ntile(2)     OVER (PARTITION BY dept ORDER BY salary DESC, id) AS half\nFROM employees\nWINDOW w AS (PARTITION BY dept ORDER BY salary DESC)   -- named window\nORDER BY dept, salary DESC, id;`, note: '8 rows in, 8 rows out. eng: rn 1,2,3,4 · rank 1,1,3,4 · dense 1,1,2,3. RANK and DENSE_RANK use <code>w</code>, which has no id. A tiebreaker would remove the ties they exist to show.' },
      { label: 'vs GROUP BY', sql: `SELECT dept, max(salary) AS top_salary, count(*) AS n\nFROM employees GROUP BY dept ORDER BY dept;\n\nSELECT dept, name, salary,\n       max(salary) OVER (PARTITION BY dept) AS top_salary,\n       count(*)    OVER (PARTITION BY dept) AS n\nFROM employees ORDER BY dept, salary DESC;`, note: '3 rows vs 8 rows. The aggregates are the same, but the window version keeps every employee.' },
      { label: 'Top-N per dept', sql: `-- top 2 earners per department, ties included\nSELECT dept, name, salary, r FROM (\n  SELECT e.*, dense_rank() OVER (PARTITION BY dept ORDER BY salary DESC) AS r\n  FROM employees e) t\nWHERE r <= 2\nORDER BY dept, r, name;`, note: 'eng returns 3 people: Ana and Bo tie for 1st, and Cy is 2nd. ROW_NUMBER would return exactly 2 per department, and which tied person it drops would be arbitrary.' },
      { label: 'Filter: why a subquery', sql: `-- evaluation order: FROM → WHERE → GROUP BY → HAVING → WINDOW → SELECT → ORDER BY\nSELECT name, salary, rank() OVER (ORDER BY salary DESC) AS r\nFROM employees\nWHERE dept = 'eng'      -- runs FIRST: ranks only eng\nORDER BY r;`, note: 'WHERE removes rows before ranking, so Ana is rank 1 among eng only. To rank company-wide and then show eng, rank in a subquery and filter outside it.' },
      { label: 'Run Condition (PG15+)', sql: `EXPLAIN (COSTS OFF)\nSELECT * FROM (\n  SELECT id, dept, row_number() OVER (PARTITION BY dept ORDER BY salary DESC, id) AS rn\n  FROM big_emp) t\nWHERE rn <= 3;`, note: 'Look for <code>Run Condition: (row_number() OVER w1 &lt;= 3)</code>. WindowAgg stops emitting rows after 3 per partition. The Sort below it still processes all 50,000 rows.' },
      { label: 'Remove duplicates, keep latest', sql: `CREATE TEMP TABLE contacts (id int, email text, updated_at date);\nINSERT INTO contacts VALUES (1,'a@x.io','2026-01-01'),(2,'a@x.io','2026-02-01'),(3,'a@x.io','2026-02-01'),(4,'b@x.io','2026-01-05');\n\nSELECT id, email, updated_at FROM (\n  SELECT c.*, row_number() OVER (PARTITION BY email\n                                 ORDER BY updated_at DESC, id DESC) AS rn  -- tiebreaker!\n  FROM contacts c) t\nWHERE rn = 1 ORDER BY email;`, note: 'ids 2 and 3 tie on updated_at. Without <code>id DESC</code>, the plan decides which one survives.' }
    ]
  },
  gotchas: [
    { trap: 'Filtering on the window result in WHERE', code: `SELECT *, row_number() OVER (…) AS rn FROM t WHERE rn = 1;  -- ERROR`, why: 'WHERE runs before window functions, so <code>rn</code> doesn’t exist yet. Window functions are not allowed in WHERE at all.', fix: 'Wrap the query in a subquery or common table expression (CTE), then filter. Postgres has no QUALIFY clause.' },
    { trap: 'ROW_NUMBER without a tiebreaker', code: `row_number() OVER (PARTITION BY email ORDER BY updated_at DESC)`, why: 'Rows that tie on the ORDER BY get numbers in whatever order the sort delivers them. That order can change with parallel workers, a different work_mem (the memory limit for a sort), a new index, or new data.', fix: 'Append a unique column: <code>ORDER BY updated_at DESC, id DESC</code>.' },
    { trap: 'ROW_NUMBER when you meant RANK', why: '“Top 3 salaries” with ROW_NUMBER drops one of two people tied at #3. RANK keeps both, so it may return 4 rows. DENSE_RANK returns everyone with one of the top 3 <i>salary values</i>.', fix: 'Decide what a tie means for the business, then choose the function that matches.' },
    { trap: 'WHERE changes what gets ranked', why: 'Rows that WHERE removes never enter the window. “Ana’s rank in the company” with <code>WHERE dept = \'eng\'</code> gives her rank within eng.', fix: 'Rank in an inner query over the full set. Filter in the outer query.' },
    { trap: 'Window ORDER BY doesn’t order the output', why: '<code>OVER (ORDER BY …)</code> only defines the numbering. Only the query’s own ORDER BY guarantees the final row order.', fix: 'Always add an outer ORDER BY.' },
    { trap: 'NTILE buckets are by row count, not by value', why: '<code>ntile(4)</code> on 10 rows gives bucket sizes 3,3,2,2. Tied values can land in different buckets.', fix: 'For value-based quantiles, use <code>percentile_cont</code> or <code>percent_rank()</code>, or define buckets with explicit thresholds.' }
  ],
  scenarios: [
    { title: 'Deduplication job deleted a different row every night',
      symptom: 'A nightly “keep the newest contact per email” job changed the downstream customer relationship management (CRM) system every day, even when no contacts had changed.',
      diagnose: `SELECT email, updated_at, count(*) FROM contacts\nGROUP BY 1, 2 HAVING count(*) > 1;   -- 31,000 ties on the same timestamp (bulk import)`,
      cause: 'The job used <code>row_number() OVER (PARTITION BY email ORDER BY updated_at DESC)</code>, and many rows tied. A parallel sort returned tied rows in a different order on each run, so a different row got rn = 1.',
      fix: 'Add a unique tiebreaker and make the rule explicit, e.g. “the highest id wins”.',
      fixCode: `DELETE FROM contacts c USING (\n  SELECT id, row_number() OVER (PARTITION BY email\n                                ORDER BY updated_at DESC, id DESC) rn\n  FROM contacts) d\nWHERE c.id = d.id AND d.rn > 1;` },
    { title: '“Top 10 sellers” leaderboard showed 9 names',
      symptom: 'A sales contest page sometimes showed only 9 winners. Two reps with equal revenue complained that they kept swapping in and out.',
      diagnose: `SELECT revenue, count(*) FROM monthly_sales GROUP BY revenue HAVING count(*) > 1;`,
      cause: 'The server used <code>rank() … WHERE r &lt;= 10</code>. The frontend then took exactly 10 rows, sorted by name. With a tie at #9, the ranks were 9, 9 and 11, so the cut fell inside the tie.',
      fix: 'Agree on a rule, e.g. tied reps share a place. Apply it with RANK or DENSE_RANK on the server only. Show ties explicitly on the page.',
      fixCode: `SELECT * FROM (\n  SELECT rep, revenue, rank() OVER (ORDER BY revenue DESC) AS place\n  FROM monthly_sales) t\nWHERE place <= 10\nORDER BY place, rep;` },
    { title: 'Ranking query spilled 8 GB to disk',
      symptom: 'An hourly “top 5 products per category” job got 20× slower as the catalog grew.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS) …\n-- WindowAgg ← Sort (external merge Disk: 8,100,000kB) ← Seq Scan products_events`,
      cause: 'ROW_NUMBER needs every row sorted by (category, score). The sort of 200M rows spilled to disk, yet the job kept only 5 × 4,000 rows.',
      fix: 'With few partitions and a small N, loop over the category list with LATERAL + LIMIT. Add an index on <code>(category_id, score DESC)</code>. See <a href="lateral-top-n.html">LATERAL top-N</a>.',
      fixCode: `SELECT c.id, p.*\nFROM categories c\nCROSS JOIN LATERAL (\n  SELECT * FROM products p WHERE p.category_id = c.id\n  ORDER BY score DESC, id LIMIT 5) p;` }
  ],
  puzzles: [
    { kind: 'predict', q: 'eng salaries are 120, 120, 100, 90. What does RANK give Cy (100)?', code: `SELECT rank() OVER (ORDER BY salary DESC)\nFROM employees WHERE dept = 'eng' AND name = 'Cy';`, options: ['2', '3', '1', '4'], answer: 2, explain: 'Trick question. WHERE runs first, so Cy is the only row ranked: <b>1</b>. In the full eng partition, Cy would be rank 3.' },
    { kind: 'predict', q: 'Now ranked over all of eng. What is Cy’s DENSE_RANK?', code: `SELECT r FROM (\n  SELECT name, dense_rank() OVER (ORDER BY salary DESC) r\n  FROM employees WHERE dept = 'eng') t\nWHERE name = 'Cy';`, options: ['2', '3', '1', '4'], answer: 0, explain: 'The two 120s share rank 1. The next distinct value gets <b>2</b>. RANK would give 3.' },
    { kind: 'predict', q: 'How many rows?', code: `SELECT dept, name, rank() OVER (PARTITION BY dept ORDER BY salary DESC)\nFROM employees;`, options: ['3', '8', '4', '1'], answer: 1, explain: 'Window functions keep every row: <b>8</b>.' },
    { kind: 'predict', q: 'Top 2 per department by RANK. How many rows?', code: `SELECT * FROM (\n  SELECT name, dept, rank() OVER (PARTITION BY dept ORDER BY salary DESC) r\n  FROM employees) t\nWHERE r <= 2;`, options: ['5', '6', '7', '4'], answer: 1, explain: 'eng: Ana and Bo (both 1) → 2 rows. ops: Ed 1, Fi 2, Gu 2 → 3 rows. sales: Hal → 1 row. Total: <b>6</b>.' },
    { kind: 'predict', q: 'NTILE(3) over eng (4 rows). What are the bucket sizes?', code: `SELECT ntile(3) OVER (ORDER BY salary DESC, id) AS b\nFROM employees WHERE dept = 'eng';`, options: ['2,1,1', '1,1,2', '2,2,0', '1,2,1'], answer: 0, explain: '4 rows into 3 buckets: the first bucket gets the extra row, so sizes are <b>2,1,1</b> (values 1,1,2,3).' },
    { kind: 'bug', q: 'What happens?', code: `SELECT name, row_number() OVER (ORDER BY salary DESC) AS rn\nFROM employees\nWHERE row_number() OVER (ORDER BY salary DESC) = 1;`, options: ['Returns Ana', 'Returns Ana or Bo', 'ERROR: window functions are not allowed in WHERE', 'Returns 0 rows'], answer: 2, explain: '<b>ERROR</b>. Postgres computes windows after WHERE. Use a subquery.' }
  ],
  interview: [
    { q: 'Window function vs GROUP BY: what is the fundamental difference?', a: '<p>GROUP BY collapses each group into one row, so non-grouped columns are lost. A window function computes a value for each row over a related set of rows (its partition and frame), and keeps every row.</p><p>You can mix both. Postgres evaluates windows after GROUP BY, over the grouped rows, e.g. <code>rank() OVER (ORDER BY sum(amount) DESC)</code>.</p>', lvl: 'core' },
    { q: 'ROW_NUMBER vs RANK vs DENSE_RANK on 100, 100, 90?', a: '<ul><li>ROW_NUMBER: 1, 2, 3. The tie is broken in an arbitrary order.</li><li>RANK: 1, 1, 3. The gap equals the number of extra tied rows.</li><li>DENSE_RANK: 1, 1, 2. No gaps.</li></ul><p>RANK answers “how many rows are strictly ahead of me, plus 1”. DENSE_RANK answers “how many distinct values are ahead of me, plus 1”.</p>', lvl: 'core' },
    { q: 'Why can’t you filter on a window function in WHERE, and how do you work around it?', a: '<p>The logical evaluation order is FROM → WHERE → GROUP BY → HAVING → window → SELECT → DISTINCT → ORDER BY → LIMIT. WHERE decides which rows exist before windows are computed over them. Wrap the query in a subquery or CTE and filter outside. Some databases offer a QUALIFY clause for this; Postgres doesn’t.</p>', lvl: 'core' },
    { q: 'Is ROW_NUMBER deterministic?', a: '<p>Only if the window ORDER BY is unique within each partition. Otherwise tied rows get numbers in whatever order the sort delivers them. Postgres’s sort isn’t stable (it doesn’t keep the input order of ties), and parallel plans change the order rows arrive in. Add a unique tiebreaker.</p>', lvl: 'core' },
    { q: 'How does Postgres execute a window function?', a: '<p>It uses a WindowAgg node over input sorted by the PARTITION BY and ORDER BY columns. The sorted input comes from a Sort, an Incremental Sort, or an index scan that already returns that order. Several windows with compatible orderings share one sort. WindowAgg works one partition at a time. It buffers rows as the frame requires, in a tuplestore (a row buffer that can spill to disk).</p>', fu: 'How do you avoid the sort? (Create an index on (dept, salary DESC) that the planner can use to supply the order.)', lvl: 'deep' },
    { q: 'What did PG15 change for ranking queries?', a: '<p>PG15 added the Run Condition. It applies to monotonic functions, whose value only grows within a partition (row_number, rank, dense_rank, count…). With an outer filter like <code>rn &lt;= 3</code>, the planner pushes that condition into WindowAgg. WindowAgg then stops emitting rows for a partition once the condition is false. Without PARTITION BY, it can stop the whole scan. PG15 also made in-memory sorts faster, which helps WindowAgg input.</p>', lvl: 'deep' },
    { q: 'Top-N per group: ROW_NUMBER or LATERAL?', a: '<p>ROW_NUMBER reads and sorts every row. It suits small partitions, or cases where you need most rows. LATERAL + LIMIT, with an index on (group, order key), reads only N index entries per group. It suits a few groups over a large table. See <a href="lateral-top-n.html">LATERAL top-N</a>.</p>', lvl: 'deep' },
    { q: 'What does NTILE do with uneven sizes and ties?', a: '<p>It deals rows into n buckets by position. Bucket sizes differ by at most one, and the earlier buckets get the extra rows. It ignores values, so tied rows can land in different buckets. For value-based quartiles, use <code>percentile_cont</code> or <code>width_bucket</code>.</p>', lvl: 'core' },
    { q: 'Write “second-highest salary per department”, handling ties.', a: '<p><code>SELECT dept, salary FROM (SELECT dept, salary, dense_rank() OVER (PARTITION BY dept ORDER BY salary DESC) r FROM employees) t WHERE r = 2</code>. DENSE_RANK makes r = 2 mean “the second distinct value”. Add DISTINCT if you want the value only once per department.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring Data: top-N per group (native)', lang: 'java', code: `public interface TopEarner { String getDept(); String getName(); int getSalary(); int getPlace(); }

@Query(value = """
  SELECT dept, name, salary, place FROM (
    SELECT e.dept, e.name, e.salary,
           dense_rank() OVER (PARTITION BY e.dept ORDER BY e.salary DESC) AS place
    FROM employees e) t
  WHERE place <= :n
  ORDER BY dept, place, name""", nativeQuery = true)
List<TopEarner> topEarners(@Param("n") int n);`, note: 'Hibernate 6 HQL supports window functions too, but a native query keeps the SQL easy to read and review.' },
    { title: 'Deterministic dedupe in a migration', lang: 'sql', code: `DELETE FROM contacts c USING (
  SELECT id, row_number() OVER (PARTITION BY lower(email)
                                ORDER BY updated_at DESC, id DESC) AS rn
  FROM contacts) d
WHERE c.id = d.id AND d.rn > 1;
CREATE UNIQUE INDEX CONCURRENTLY contacts_email_uq ON contacts (lower(email));` }
  ]
});
