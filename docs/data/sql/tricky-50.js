IA.register({
  track: 'sql',
  slug: 'tricky-50',
  title: 'The Tricky 50 (timed)',
  tagline: 'Fifty hard questions from every SQL topic, against the clock: “what does this return?”, “which plan?”, “who waits?”. Each one is a trap that has caused a real bug. Every answer was checked against real Postgres.',
  tldr: {
    problem: 'Senior SQL interviews rarely ask you to write a query from scratch. They show you one and ask what it returns, why it is slow, or what happens when two sessions run it at once.',
    model: 'Almost every trick is one of five things:<ul><li><b>three-valued logic</b> (NULL);</li><li><b>row multiplication</b> (joins);</li><li><b>evaluation order</b> (WHERE → GROUP BY → HAVING → window → ORDER BY → LIMIT);</li><li><b>snapshots and locks</b> (Multi-Version Concurrency Control, MVCC);</li><li><b>types</b> (implicit casts, rounding, overflow).</li></ul>',
    hook: '<code>WHERE id NOT IN (SELECT customer_id FROM orders)</code> returns no rows once a single order has a NULL customer. If you can explain why in one sentence, start the drill.',
    facts: [
      { v: '50', l: 'questions: NULL, joins, aggregates, windows, CTEs (WITH queries), indexes, types, MVCC & locking' },
      { v: '60 s', l: 'per question by default. Slow (90 s) and Fast (30 s) modes are available' },
      { v: '39', l: 'of them include SQL, each checked against a real Postgres (PGlite, the PG18 engine running in the browser)' }
    ]
  },
  intro: {
    what: 'This page is a <b>drill</b>, not a lesson. Each question shows a short query or a two-session situation, a timer and four answers. Answer in your head, as you would in an interview, then read the explanation. At the end you see your score per topic and a review of every miss.',
    analogy: { icon: '⏱️', title: 'Chess puzzles for SQL', text: 'Chess players improve by solving positions quickly, not by reading about openings. Each question here is a “position”: a small query where the obvious answer is wrong for a specific reason.' },
    steps: [
      { t: 'Read the query in execution order', d: 'Postgres logically runs FROM and JOINs first, then WHERE, GROUP BY, HAVING, window functions, SELECT, DISTINCT, ORDER BY and LIMIT. Most surprises come from a wrong guess about this order.', code: 'FROM → WHERE → GROUP BY → HAVING → WINDOW → SELECT → DISTINCT → ORDER BY → LIMIT' },
      { t: 'Hunt for NULLs', d: 'Any comparison with NULL gives unknown, and WHERE keeps only rows that are true. Aggregates skip NULLs, except <code>count(*)</code>.' },
      { t: 'Count rows before you add them', d: 'For joins, first ask “how many rows does each row match?”. One-to-many joins repeat the parent row. Outer joins add rows filled with NULLs.' },
      { t: 'For concurrency, draw a timeline', d: 'Draw two columns, one per session, with one statement per line. Then ask: which snapshot does each read use? Which lock does each write wait for?' }
    ],
    terms: [
      ['three-valued logic', 'A SQL condition is true, false or unknown (NULL).'],
      ['fan-out', 'A join repeating a row once per matching child row.'],
      ['frame', 'The set of rows a window function looks at for the current row.'],
      ['snapshot', 'The set of committed transactions whose changes a query can see.'],
      ['implicit cast', 'A type conversion Postgres adds for you. Sometimes it converts the indexed column, so the index no longer applies.']
    ]
  },
  visual: {
    title: 'The drill',
    caption: 'Pick a topic (or All), the number of questions and the time per question, then press Start. A skip counts as a miss. The end screen lists your misses with explanations.'
  },
  playground: {
    setup: `
CREATE TABLE customers (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE orders (id int PRIMARY KEY, customer_id int, amount numeric, status text);
INSERT INTO customers VALUES (1,'Asha'),(2,'Ben'),(3,'Chen');
INSERT INTO orders VALUES (101,1,250,'paid'),(102,1,80,'void'),(103,2,40,'paid'),(104,NULL,99,'paid');`,
    presets: [
      { label: 'NOT IN vs NOT EXISTS', sql: `SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM orders);\nSELECT name FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);`, note: 'Order 104 has a NULL customer_id. The first query returns 0 rows. The second returns Chen.' },
      { label: 'Evaluation order', sql: `SELECT customer_id, count(*) AS n,\n       rank() OVER (ORDER BY count(*) DESC) AS rk\nFROM orders\nWHERE status = 'paid'\nGROUP BY customer_id\nHAVING count(*) >= 1\nORDER BY rk\nLIMIT 2;`, note: 'WHERE filters rows. GROUP BY makes groups, and HAVING filters them. The window function then ranks the groups. ORDER BY and LIMIT run last.' },
      { label: 'Frames and peers', sql: `SELECT x,\n  sum(x) OVER (ORDER BY x)                                      AS range_default,\n  sum(x) OVER (ORDER BY x ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS rows_frame,\n  last_value(x) OVER (ORDER BY x)                                AS last_default\nFROM (VALUES (1), (2), (2), (3)) t(x);`, note: 'With ORDER BY, the default frame (the rows a window function sees) is RANGE … CURRENT ROW. It includes peers: rows with an equal value.' },
      { label: 'Types that bite', sql: `SELECT 7 / 2 AS int_div, -7 / 2 AS neg,\n       0.1::float8 + 0.2 = 0.3 AS float_eq,\n       round(2.5::numeric) AS round_numeric, round(2.5::float8) AS round_float,\n       '10' < '9' AS text_cmp,\n       ('2024-01-31'::date + interval '1 month')::date AS plus_month;` }
    ]
  },
  gotchas: [
    { trap: 'Answering from another database’s rules', why: 'MySQL sorts NULLs first in ASC order. SQL Server escalates row locks to table locks. Oracle treats \'\' as NULL. Postgres does none of these.', fix: 'Say “in Postgres” and give the Postgres behavior. Mention the difference if you know it.' },
    { trap: 'Guessing plans without the data', why: 'Which plan wins depends on row counts, statistics and settings. An interviewer asking “which plan?” wants your reasoning.', fix: 'Say what would make each plan cheaper, then pick. Factors: selectivity (the share of rows that match), correlation (how well physical order follows the index), LIMIT, and whether an index-only scan is possible.' },
    { trap: 'Forgetting that the batch is one transaction', why: 'Many tools, including this site’s playground, send several statements in one message. Postgres runs such a batch as one implicit transaction. So <code>now()</code>, rollbacks and VACUUM behave differently than in an autocommit psql session.', fix: 'When the question involves transactions, write BEGIN and COMMIT explicitly, and reason statement by statement.' }
  ],
  interview: [
    { q: 'How do you approach a “what does this query return?” question?', a: '<p>Talk through it out loud, in execution order:</p><ul><li>FROM and JOINs: how many rows? Any fan-out or NULL padding?</li><li>WHERE: any comparisons with NULL?</li><li>Grouping, then window functions (frame, peers).</li><li>ORDER BY and LIMIT.</li></ul><p>Write down the row count after each step. Interviewers grade the reasoning more than the final number.</p>', lvl: 'core' },
    { q: 'How do you reason about a two-session concurrency question?', a: '<p>Draw a timeline with one column per session. For each statement, note two things:</p><ul><li>The snapshot it uses. READ COMMITTED takes a new one per statement. REPEATABLE READ and SERIALIZABLE keep one per transaction.</li><li>The locks it takes or waits for.</li></ul><p>Then check three things: re-checks of the WHERE after a lock wait (EvalPlanQual), serialization failures, and lock cycles (deadlocks). See <a href="locking.html">Locking</a> and <a href="mvcc-vacuum.html">MVCC</a>.</p>', lvl: 'core' },
    { q: 'You don’t know the answer. What do you say?', a: '<p>Narrow it down: “It is either X or Y, depending on whether the default frame includes peers. I believe it is RANGE, so X. I would verify with a two-line test.” For a senior engineer, showing how you would check it in a minute (psql, EXPLAIN) is a good answer.</p>', lvl: 'core' },
    { q: 'Which three trick categories cause the most production bugs?', a: '<ol><li>NULL semantics: NOT IN with NULLs, <code>&lt;&gt;</code> dropping NULL rows, SUM over no rows returning NULL.</li><li>Join fan-out inflating aggregates.</li><li>Implicit casts and functions on indexed columns. They stop the index from being used, with no warning: <code>id = 5.0</code>, <code>lower(email)</code>, timestamptz vs date.</li></ol>', lvl: 'deep' },
    { q: 'How do you check a tricky claim quickly during a real review?', a: '<ul><li>For results: a self-contained query with <code>VALUES</code> or <code>generate_series</code>. No tables needed.</li><li>For plans: create a temp table with realistic row counts, run <code>ANALYZE</code>, then <code>EXPLAIN (ANALYZE, BUFFERS)</code>.</li><li>For concurrency: two psql sessions side by side, with explicit BEGIN.</li></ul>', lvl: 'core' }
  ]
});
