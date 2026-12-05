IA.register({
  track: 'sql',
  slug: 'why-sql',
  title: 'What SQL is & why it lasts',
  tagline: 'SQL is <b>declarative</b>. You describe the result, and the database’s <b>planner</b> chooses how to get it. That idea, built on the relational model, is why a query written in 1995 still runs well on today’s data.',
  tldr: {
    problem: 'Developers who treat SQL as “a loop over a table” fight the optimizer and fetch everything into Java. Then they rebuild joins, constraints and transactions by hand.',
    model: 'Data lives in <b>relations</b>: tables of typed rows. A query is an expression over relations. The parser reads it, and the planner uses statistics to pick a plan. The executor runs that plan inside a transaction.',
    hook: '“Same query, 1000× faster after CREATE INDEX, and I didn’t change a line.” That is what declarative buys you.',
    facts: [
      { v: '1970', l: 'year of Codd’s relational model paper. IBM built SQL in the 1970s, and it became an ANSI standard in 1986' },
      { v: '4 families', l: 'DDL (shape), DML (rows), DCL (permissions), TCL (transactions)' },
      { v: 'free', l: 'every Postgres table comes with ACID transactions, constraints, concurrency control and a cost-based optimizer' }
    ]
  },
  intro: {
    what: '<b>SQL</b> (Structured Query Language) is how you talk to a relational database. You describe <i>what</i> data you want, such as “customers in Pune, sorted by name”. The database works out <i>how</i> to find it quickly.',
    analogy: { icon: '🚕', title: 'A taxi, not a map', text: 'With a map, you plan every turn yourself (imperative code). With a taxi, you give the address, and the driver picks the route from live traffic (the planner and its statistics). When a new road opens, your instruction stays the same.' },
    steps: [
      { t: 'Tables hold facts', d: 'Each row is one fact. Each column has a type.', code: 'CREATE TABLE customers (id int PRIMARY KEY, name text, city text);' },
      { t: 'Ask for a result', d: 'No loops. You describe the rows you want.', code: "SELECT name FROM customers WHERE city = 'Pune' ORDER BY name;" },
      { t: 'The planner chooses how', d: '<code>EXPLAIN</code> shows the plan the planner chose: a full scan, an index, a join method, and so on.', code: "EXPLAIN SELECT name FROM customers WHERE city = 'Pune';" },
      { t: 'Change data safely', d: 'A transaction groups changes, so either all of them happen or none does.', code: "BEGIN;\nUPDATE customers SET city = 'Mumbai' WHERE id = 1;\nCOMMIT;" }
    ],
    terms: [
      ['declarative', 'You say what result you want, not the steps to get it.'],
      ['relation', 'The formal name for a table: a set of rows with the same columns.'],
      ['planner / optimizer', 'The part of the database that picks the cheapest way to run a query.'],
      ['transaction', 'A group of statements that succeed or fail together.'],
      ['constraint', 'A rule the database enforces, such as NOT NULL or UNIQUE.'],
      ['EXPLAIN', 'Shows the plan the database will use for a query.']
    ]
  },
  visual: {
    title: 'You say WHAT, the planner picks HOW',
    caption: 'Change the table size, the index and the filter, then press Play. The SQL stays the same. The plan changes.'
  },
  extras: [
    { id: 'why-sql-model', title: 'The relational model in one picture', label: 'Model', caption: 'Relations, tuples (rows), attributes (columns), keys, and the four families of SQL statements.' }
  ],
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL, email text UNIQUE, city text NOT NULL);
INSERT INTO customers SELECT g, 'cust' || g, 'c' || g || '@x.io',
  CASE WHEN g % 1000 = 0 THEN 'Pune' WHEN g % 5 < 2 THEN 'Mumbai' ELSE 'Delhi' END
FROM generate_series(1, 20000) g;
CREATE TABLE orders (id int PRIMARY KEY, customer_id int NOT NULL REFERENCES customers(id), amount numeric(10,2) CHECK (amount > 0));
INSERT INTO orders SELECT g, (g * 7) % 20000 + 1, (g % 90) + 10 FROM generate_series(1, 30000) g;
ANALYZE;`,
    presets: [
      { label: 'Plan: no index', sql: `EXPLAIN SELECT name FROM customers WHERE city = 'Pune';`, note: 'Without an index, a sequential scan (Seq Scan) of every row is the only option.' },
      { label: 'Same query + index', sql: `CREATE INDEX ON customers (city);\nANALYZE customers;\nEXPLAIN SELECT name FROM customers WHERE city = 'Pune';\nEXPLAIN SELECT name FROM customers WHERE city = 'Delhi';`, note: 'Rare value (0.1% of rows): a bitmap index scan. Common value (60%): still a Seq Scan. Same SQL text.' },
      { label: 'DDL is transactional', sql: `BEGIN;\nALTER TABLE customers ADD COLUMN vip boolean DEFAULT false;\nROLLBACK;\nSELECT column_name FROM information_schema.columns WHERE table_name = 'customers' ORDER BY ordinal_position;`, note: 'The column is gone. Postgres can roll back schema changes.' },
      { label: 'Constraints for free', sql: `INSERT INTO orders VALUES (99999, 424242, 10);`, note: 'Postgres raises foreign_key_violation (23503): customer 424242 doesn’t exist.' },
      { label: 'Join, declaratively', sql: `EXPLAIN SELECT c.city, sum(o.amount)\nFROM customers c JOIN orders o ON o.customer_id = c.id\nGROUP BY c.city;`, note: 'You didn’t choose between a hash join and a nested loop. The planner did.' },
      { label: 'DCL', sql: `CREATE ROLE analyst;\nGRANT SELECT ON orders TO analyst;\nSELECT grantee, privilege_type FROM information_schema.role_table_grants WHERE table_name = 'orders' AND grantee = 'analyst';` }
    ]
  },
  gotchas: [
    { trap: 'Writing SQL as a loop in Java', code: `for (Customer c : repo.findAll())          // 20,000 rows over the wire\n  if (c.getCity().equals("Pune")) result.add(c);`, why: 'Every row crosses the network. No index is used. Memory use grows with the table.', fix: 'Push filters, joins and aggregates into SQL. Fetch only the result.' },
    { trap: 'Expecting an order without ORDER BY', why: 'A relation is a set, so its rows have no order. Without ORDER BY, Postgres returns rows in whatever order the plan produces. That order changes with the plan, with parallel workers, and with synchronized scans.', fix: 'Add ORDER BY whenever order matters, including for pagination.' },
    { trap: 'Hints and “forcing” plans', why: 'Postgres has no built-in optimizer hints. When the planner picks a bad plan, the usual cause is stale statistics or a missing index.', fix: '<ul><li>Run <code>ANALYZE</code>.</li><li>Check <code>EXPLAIN (ANALYZE, BUFFERS)</code>.</li><li>Fix the row estimates or the indexes.</li></ul>Extensions such as pg_hint_plan exist, but use them as a last resort.' },
    { trap: 'Assuming “SQL” means the same everywhere', why: 'Each database speaks its own dialect. They differ on <code>LIMIT</code> vs <code>FETCH FIRST</code>, upsert syntax, boolean types and the case of identifiers.', fix: 'Learn standard SQL plus your engine’s extensions. Postgres converts unquoted identifiers to lower case.' },
    { trap: 'TRUNCATE is not a fast DELETE', why: '<ul><li>It takes an ACCESS EXCLUSIVE lock, which blocks even reads.</li><li>It doesn’t fire row-level DELETE triggers.</li><li>It fails on tables that foreign keys reference, unless you add CASCADE.</li></ul>', fix: 'Use it for staging tables. In Postgres, TRUNCATE is transactional and can be rolled back.' }
  ],
  scenarios: [
    { title: 'Report got 50× slower overnight, no deploy',
      symptom: 'A query that took 40 ms now takes 2 s. The SQL didn’t change.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS) SELECT ...;\nSELECT relname, last_analyze, last_autoanalyze FROM pg_stat_user_tables;`,
      cause: 'A bulk load changed the data distribution, and the statistics were stale. The planner misestimated row counts and picked a nested loop.',
      fix: 'Run ANALYZE after bulk loads. Autovacuum analyzes the table eventually, but not right away.',
      fixCode: `ANALYZE orders;` },
    { title: 'Service OOM after a customer grew to 2M rows',
      symptom: 'An endpoint loads <code>findAll()</code> and filters in Java. It worked in testing. Now it dies with an OutOfMemoryError (OOM).',
      diagnose: `SELECT count(*) FROM orders WHERE customer_id = 42;  -- now millions`,
      cause: 'The app filters in its own code. It fetches every row and builds an entity object for each one.',
      fix: 'Express the filter and the aggregate in SQL. Page through large results.',
      fixCode: `SELECT date_trunc('day', created_at), sum(amount)\nFROM orders WHERE customer_id = $1 GROUP BY 1;` }
  ],
  puzzles: [
    { kind: 'predict', q: 'After this script, how many columns does <code>customers</code> have?', code: `BEGIN;\nALTER TABLE customers ADD COLUMN vip boolean;\nROLLBACK;\nSELECT count(*) FROM information_schema.columns WHERE table_name = 'customers';`, options: ['3', '4', '5', 'error'], answer: 1, explain: 'DDL is transactional in Postgres, so ROLLBACK undoes the ADD COLUMN. That leaves id, name, email and city: <b>4</b>.' },
    { kind: 'predict', q: 'What happens?', code: `INSERT INTO orders VALUES (99999, 1, 0);`, options: ['inserted', 'FK violation', 'CHECK violation', 'NOT NULL violation'], answer: 2, explain: 'Customer 1 exists, but <code>amount &gt; 0</code> fails. Postgres raises check_violation (23514).' },
    { kind: 'predict', q: 'How many customers live in Pune?', code: `SELECT count(*) FROM customers WHERE city = 'Pune';`, options: ['2', '20', '200', '8000'], answer: 1, explain: 'Every 1000th id lives in Pune: 20000 / 1000 = <b>20</b>.' },
    { kind: 'concept', q: 'Which family does <code>GRANT</code> belong to?', options: ['DDL', 'DML', 'DCL', 'TCL'], answer: 2, explain: 'Data Control Language (DCL): GRANT and REVOKE.' },
    { kind: 'concept', q: 'You add an index and the same query becomes faster. Which property of SQL made that possible?', options: ['It is compiled', 'It is declarative: the planner chooses access paths', 'It caches results', 'Indexes rewrite the SQL'], answer: 1, explain: 'The query states only the result. So the planner is free to use the new index.' }
  ],
  interview: [
    { q: 'What does “declarative” mean for SQL, and why does it matter?', a: '<p>The query specifies the result set, not the algorithm. From statistics, the optimizer picks how to read each table (the access path), the join order and the join algorithms. Data growth, a new index or an upgrade can improve plans with no code change.</p>', lvl: 'core' },
    { q: 'Summarize the relational model.', a: '<p>Data is stored as relations: sets of tuples (rows) over typed attributes (columns). Keys identify tuples, and foreign keys link them. Operators such as select, project, join, union and difference take relations and return relations. So you can compose queries from smaller ones.</p>', fu: 'How does SQL differ from the pure model? (Tables can hold duplicate rows, so they are bags, not sets. SQL has NULLs and three-valued logic. Results can be ordered.)', lvl: 'core' },
    { q: 'Name the SQL sub-languages with examples.', a: '<ul><li>Data Definition Language (DDL): CREATE, ALTER, DROP.</li><li>Data Manipulation Language (DML): SELECT, INSERT, UPDATE, DELETE, MERGE (MERGE is PG15+).</li><li>Data Control Language (DCL): GRANT, REVOKE.</li><li>Transaction Control Language (TCL): BEGIN, COMMIT, ROLLBACK, SAVEPOINT.</li></ul>', lvl: 'core' },
    { q: 'What do you get “for free” from a relational database?', a: '<ul><li>ACID transactions (Atomic, Consistent, Isolated, Durable)</li><li>concurrency control: Multi-Version Concurrency Control (MVCC) in Postgres</li><li>declarative constraints: primary key, foreign key, UNIQUE, CHECK, exclusion</li><li>a cost-based optimizer</li><li>crash recovery via the Write-Ahead Log (WAL)</li><li>replication and permissions</li></ul>', lvl: 'core' },
    { q: 'Walk through what happens when Postgres runs a SELECT.', a: '<ol><li>The parser turns the text into a parse tree.</li><li>The analyzer resolves names and types.</li><li>The rewriter applies rules and expands views.</li><li>The planner lists possible plans and costs each one from statistics.</li><li>The executor runs the plan tree inside the transaction’s snapshot. Each node pulls rows from its children.</li></ol>', lvl: 'deep' },
    { q: 'Is DDL transactional in Postgres?', a: '<p>Yes, nearly all of it. You can ALTER several tables in one transaction and roll them all back. Some commands can’t run inside a transaction block, such as <code>CREATE INDEX CONCURRENTLY</code>, <code>CREATE DATABASE</code> and <code>VACUUM</code>.</p>', lvl: 'deep' },
    { q: 'Why has SQL outlived many “SQL killers”?', a: '<p>The declarative interface separates applications from storage, so engines can improve underneath them. SQL is standardized. And most NoSQL systems eventually added SQL-like query languages.</p>', lvl: 'core' },
    { q: 'How does the planner know how many rows a filter returns?', a: '<p>ANALYZE samples each column and stores statistics in <code>pg_statistic</code> (view: <code>pg_stats</code>): the NULL fraction, distinct count, most common values and a histogram. Extended statistics (<code>CREATE STATISTICS</code>) also capture correlations between columns.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Push work into SQL', lang: 'java', code: `// imperative: fetch all rows, filter in Java
List<Customer> pune = repo.findAll().stream()
    .filter(c -> c.getCity().equals("Pune")).toList();

// declarative: the DB filters and can use an index
List<Customer> pune2 = repo.findByCityOrderByName("Pune");   // Spring Data derives the SQL` }
  ]
});
