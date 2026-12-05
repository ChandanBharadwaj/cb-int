IA.register({
  track: 'sql',
  slug: 'pagination',
  title: 'Pagination: OFFSET vs keyset',
  tagline: '<code>OFFSET 100000</code> means “read 100,000 rows and throw them away”. Keyset (seek) pagination remembers <b>where you stopped</b>. It jumps there through the index, so page 5,000 costs the same as page 1.',
  tldr: {
    problem: 'Deep pages get slower in proportion to the page number. While users scroll, new rows shift every page, so rows repeat or are silently skipped.',
    model: 'OFFSET counts rows from the start on every request. Keyset filters with <code>WHERE (created_at, id) &lt; (:last_ts, :last_id)</code>. A composite B-tree index (one sorted index over several columns) then <b>seeks</b> straight to the next row.',
    hook: '“Why does page 1 take 2 ms and page 4,000 take 3 s with the same LIMIT 25?” LIMIT caps the rows returned, not the work. Postgres still produces OFFSET + LIMIT rows.',
    facts: [
      { v: 'O(offset)', l: 'rows produced and then discarded for every OFFSET page, even with a perfect index' },
      { v: '(a, b) < (x, y)', l: 'a row-value comparison becomes one index condition on <code>(a, b)</code>. The handwritten <code>a &lt; x AND b &lt; y</code> is wrong' },
      { v: 'count(*)', l: 'an exact total needs a full index or table scan, often more expensive than the page itself' }
    ]
  },
  intro: {
    what: 'Apps rarely show all rows at once. They show <b>pages</b> of, say, 20. The easy way is “skip 40, take 20” (<code>OFFSET 40 LIMIT 20</code>). The faster way is “give me 20 rows older than the last one I saw” (<b>keyset</b> pagination).',
    analogy: { icon: '📖', title: 'A bookmark vs counting pages', text: 'OFFSET is like reopening a book and counting 300 pages from the front each time you want to continue. Keyset is a bookmark: you open straight at it. If someone glues a new page in at the front, the counting lands one page off. The bookmark stays put.' },
    steps: [
      { t: 'Always sort by something unique', d: 'Pages are stable only if the order is total (no two rows tie). Add the primary key as a tie-breaker.', code: 'ORDER BY created_at DESC, id DESC' },
      { t: 'OFFSET paging', d: 'Simple, and it supports “jump to page 7”. But each deeper page is slower.', code: 'SELECT * FROM posts\nORDER BY created_at DESC, id DESC\nLIMIT 20 OFFSET 40;   -- page 3' },
      { t: 'Keyset paging', d: 'Send the last row’s sort values back as the cursor.', code: 'SELECT * FROM posts\nWHERE (created_at, id) < ($1, $2)\nORDER BY created_at DESC, id DESC\nLIMIT 20;' },
      { t: 'Back it with an index', d: 'The index must match the ORDER BY columns. Then Postgres can seek to the cursor and read rows in order.', code: 'CREATE INDEX ON posts (created_at, id);' }
    ],
    terms: [
      ['LIMIT / OFFSET', 'LIMIT returns at most N rows. OFFSET skips the first M rows of the sorted result.'],
      ['keyset (seek) pagination', 'Filter by “after the last row seen” instead of skipping a count of rows.'],
      ['seek', 'One descent of the B-tree, root to leaf, to land on a given key instead of scanning from the start.'],
      ['cursor token', 'An opaque string (often base64-encoded JSON) holding the last row’s sort values. The client sends it back for the next page.'],
      ['tie-breaker', 'A unique column added to ORDER BY so no two rows compare equal.'],
      ['composite index', 'An index on several columns in a fixed order, e.g. <code>(created_at, id)</code>.']
    ]
  },
  visual: {
    title: 'Watch rows being read, discarded and returned',
    caption: 'Each box is an index entry in sort order, newest first. Grey boxes were read and thrown away. Green boxes were returned. Try a deep page, then try a new post arriving between page 1 and page 2.'
  },
  playground: {
    setup: `
CREATE TABLE posts (id int PRIMARY KEY, created_at timestamptz NOT NULL, title text);
-- 10,000 posts, two per minute (so created_at has ties)
INSERT INTO posts
SELECT i, timestamptz '2026-01-01 00:00+00' + ((i + 1) / 2) * interval '1 minute', 'post ' || i
FROM generate_series(1, 10000) i;
CREATE INDEX posts_created_id ON posts (created_at, id);
ANALYZE posts;`,
    presets: [
      { label: 'OFFSET deep page', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT * FROM posts
ORDER BY created_at DESC, id DESC
LIMIT 10 OFFSET 9000;`, note: 'The index scan produces <b>9,010 rows</b> so the Limit step can drop 9,000 of them. The work grows with the page number.' },
      { label: 'Keyset seek', sql: `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT * FROM posts
WHERE (created_at, id) < ('2026-01-01 00:50+00', 100)
ORDER BY created_at DESC, id DESC
LIMIT 10;`, note: 'Look for <code>Index Cond: (ROW(created_at, id) &lt; ROW(…))</code>: one seek, then 10 rows. It reads a handful of buffers (8 KB pages), however deep the page is.' },
      { label: 'Keyset page', sql: `-- page 1
SELECT id, created_at FROM posts ORDER BY created_at DESC, id DESC LIMIT 5;
-- page 2: cursor = last row of page 1 (created_at, id)
SELECT id, created_at FROM posts
WHERE (created_at, id) < ('2026-01-04 11:18+00', 9996)
ORDER BY created_at DESC, id DESC LIMIT 5;` },
      { label: 'OFFSET + concurrent insert', sql: `DELETE FROM posts WHERE id = 10001;   -- makes the preset re-runnable
-- page 1
SELECT id FROM posts ORDER BY created_at DESC, id DESC LIMIT 5 OFFSET 0;
-- meanwhile a new post arrives
INSERT INTO posts VALUES (10001, '2026-02-01', 'breaking news');
-- page 2
SELECT id FROM posts ORDER BY created_at DESC, id DESC LIMIT 5 OFFSET 5;`, note: 'id 9996 was the last row of page 1. Now it is also the first row of page 2: a <b>duplicate</b>. A delete would instead make one row vanish between pages.' },
      { label: 'Wrong cursor predicate', sql: `-- WRONG: separate comparisons skip rows that tie on created_at
SELECT id FROM posts
WHERE created_at <= '2026-01-01 00:50+00' AND id < 100
ORDER BY created_at DESC, id DESC LIMIT 3;
-- WRONG too
SELECT id FROM posts
WHERE created_at < '2026-01-01 00:50+00' AND id < 100
ORDER BY created_at DESC, id DESC LIMIT 3;
-- RIGHT
SELECT id FROM posts
WHERE (created_at, id) < ('2026-01-01 00:50+00', 100)
ORDER BY created_at DESC, id DESC LIMIT 3;`, note: 'The second query skips id 99, which shares a minute with id 100. The first works here only because ids happen to grow with time. The row comparison is the safe form.' },
      { label: 'Total count cost', sql: `EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF) SELECT count(*) FROM posts;
-- cheap estimate instead
SELECT reltuples::bigint AS approx_rows FROM pg_class WHERE relname = 'posts';`, note: 'An exact count reads every row (or every index entry). For “about 10k results”, the planner’s estimate costs nothing.' }
    ]
  },
  gotchas: [
    { trap: 'Non-unique ORDER BY', code: `ORDER BY created_at DESC LIMIT 20 OFFSET 20   -- ties can swap between pages`, why: 'Rows with equal sort keys have no defined order. A different plan (or a parallel scan) can return them in a different order on each page. Rows then repeat or disappear.', fix: 'Always append a unique column: <code>ORDER BY created_at DESC, id DESC</code>.' },
    { trap: 'a &lt; x AND b &lt; y is not “after (x, y)”', why: 'It drops every row with <code>a = x</code>. It also drops rows with <code>a &lt; x</code> but a larger b.', fix: 'Use the row comparison <code>(a, b) &lt; (x, y)</code>. Postgres turns it into a single index condition.' },
    { trap: 'Mixed sort directions', code: `ORDER BY score DESC, id ASC   -- (score, id) < (…) no longer matches`, why: 'A row comparison applies one direction to all columns.', fix: 'Expand it by hand: <code>score &lt; :s OR (score = :s AND id &gt; :id)</code>. Index it as <code>(score DESC, id ASC)</code>. Or negate a numeric column so both directions agree.' },
    { trap: 'OFFSET looks fine in dev', why: 'With 500 rows every page is instant. In production, crawlers and “last page” buttons request OFFSET 200000.', fix: 'Cap OFFSET (e.g. at 1,000), or switch to keyset. Test with production-sized data.' },
    { trap: 'Total count on every request', why: '<code>SELECT count(*)</code> with the same filters can cost more than the page query. And it runs on every page view.', fix: '<ul><li>Show “more results” instead of a total.</li><li>Cache the count.</li><li>Or use the planner’s estimate (<code>EXPLAIN</code> rows or <code>reltuples</code>).</li></ul>' },
    { trap: 'Cursors that expose internals', why: 'A raw <code>?after_id=123</code> lets clients craft their own values. It also ties clients to your sort order.', fix: 'Encode the sort tuple, the sort name and a version in an opaque, signed base64 token.' },
    { trap: 'Nullable sort column', why: 'NULLs sort last in ASC and first in DESC. And <code>(NULL, id) &lt; (…)</code> evaluates to NULL, not true. So those rows never appear in later pages.', fix: 'Make the column NOT NULL, or COALESCE it in both the index and the query.' }
  ],
  scenarios: [
    { title: 'Search API p99 goes from 40 ms to 9 s after a crawler finds it',
      symptom: 'CPU on the primary is pinned at 100%. <code>pg_stat_statements</code> (per-query statistics) shows one query with a huge <code>shared_blks_hit</code> (pages read from cache) per call.',
      diagnose: `SELECT query, calls, mean_exec_time, shared_blks_hit / calls AS blks_per_call\nFROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 5;\n-- access log: ?page=48211`,
      cause: 'A bot walks <code>?page=1..50000</code>. Each deep page is OFFSET n×25. So one request reads and discards up to 1.2M index entries and table rows.',
      fix: '<ul><li>Switch the API to keyset cursors.</li><li>Keep page numbers only for the first ~40 pages, for humans.</li><li>Rate-limit deep pages.</li></ul>',
      fixCode: `SELECT * FROM products\nWHERE category_id = $1 AND (created_at, id) < ($2, $3)\nORDER BY created_at DESC, id DESC LIMIT 25;\n-- index: (category_id, created_at, id)` },
    { title: 'Export job emits 0.4% duplicate rows and misses others',
      symptom: 'A nightly CSV export pages through <code>orders</code> with OFFSET while the shop is live. Finance finds duplicates, and some orders are missing.',
      diagnose: `SELECT order_id, count(*) FROM export_rows GROUP BY 1 HAVING count(*) > 1;`,
      cause: 'Each page is a separate query with its own snapshot (view of committed data). Rows inserted or deleted ahead of the current position shift every later page.',
      fix: '<ul><li>Use keyset over an immutable unique key (<code>id</code>).</li><li>Or export in one Repeatable Read (RR) transaction, so every page sees the same snapshot.</li><li>Or stream everything with <code>COPY (SELECT …) TO STDOUT</code>.</li></ul>',
      fixCode: `SELECT * FROM orders WHERE id > $1 ORDER BY id LIMIT 10000;   -- loop with last id` },
    { title: 'Admin grid takes 6 s even on page 1',
      symptom: 'A Spring Data endpoint returning <code>Page&lt;Order&gt;</code> is slow on every page, including the first.',
      diagnose: `-- Hibernate SQL log: two statements per request\nselect … from orders where status=? order by … limit ?;\nselect count(o.id) from orders o where status=?;   -- 5.8 s`,
      cause: '<code>Page</code> always runs a count query too. With a non-selective filter (one that matches most rows), that count scans millions of rows.',
      fix: 'Return <code>Slice</code> instead: it fetches size+1 rows to detect “has next”, with no count. Or return <code>Window</code> with a keyset <code>ScrollPosition</code>.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Page 1 has been shown. A new post arrives. Which id appears on both page 1 and page 2?', code: `SELECT id FROM posts ORDER BY created_at DESC, id DESC LIMIT 5 OFFSET 0;   -- 10000..9996\nINSERT INTO posts VALUES (10001, '2026-02-01', 'new');\nSELECT id FROM posts ORDER BY created_at DESC, id DESC LIMIT 5 OFFSET 5;`, options: ['10001', '9996', '9995', 'None'], answer: 1, explain: 'Every row shifted down one place. So the last row of page 1 (<b>9996</b>) is now row 6, the first row of page 2. Post 10001 is never seen unless the user goes back.' },
    { kind: 'bug', q: 'The cursor is (00:50, id 100). Ids 99 and 100 share that minute. What is the first row returned?', code: `SELECT id FROM posts\nWHERE created_at < '2026-01-01 00:50+00' AND id < 100\nORDER BY created_at DESC, id DESC LIMIT 1;`, options: ['99', '98', '100', 'No rows'], answer: 1, explain: 'Row 99 has <code>created_at = 00:50</code>, which fails the strict <code>&lt;</code>. It is skipped forever, and you get <b>98</b>. The row comparison <code>(created_at, id) &lt; (…, 100)</code> returns 99.' },
    { kind: 'predict', q: 'With the index on (created_at, id), roughly how many rows does the index scan produce?', code: `SELECT * FROM posts ORDER BY created_at DESC, id DESC\nLIMIT 10 OFFSET 5000;`, options: ['10', '5,000', '5,010', '10,000'], answer: 2, explain: 'The Limit step needs OFFSET + LIMIT = <b>5,010</b> rows from the scan below it. The index avoids a sort, not the scanning.' },
    { kind: 'concept', q: 'Which index lets this keyset query seek and avoid a sort?', code: `WHERE tenant_id = $1 AND (created_at, id) < ($2, $3)\nORDER BY created_at DESC, id DESC LIMIT 20`, options: ['(created_at, id)', '(tenant_id, created_at, id)', '(id, created_at, tenant_id)', '(created_at, id, tenant_id)'], answer: 1, explain: 'Put the equality column first, then the sort columns in order. The scan is then one contiguous range inside one tenant, read backward.' },
    { kind: 'concept', q: 'Spring Data: which return type avoids the extra count query but still tells you whether there is a next page?', options: ['Page&lt;T&gt;', 'List&lt;T&gt;', 'Slice&lt;T&gt;', 'Stream&lt;T&gt;'], answer: 2, explain: '<code>Slice</code> fetches <code>size + 1</code> rows to compute <code>hasNext()</code>. <code>Page</code> adds a count query. List has no paging metadata.' },
    { kind: 'concept', q: 'What can keyset pagination NOT do cheaply?', options: ['Next page', 'Previous page', 'Jump to page 731', 'Stable results under inserts'], answer: 2, explain: '“Previous” is the same query with the comparison and ORDER BY reversed. Jumping to an arbitrary page number needs the count of rows before it. That is what OFFSET does.' }
  ],
  interview: [
    { q: 'Why is OFFSET slow even with an index?', a: '<p>The executor’s Limit node pulls OFFSET + LIMIT rows from the node below it and discards the first OFFSET. The index provides the order for free. But every skipped row is still read, passed up, and checked for visibility (whether this transaction may see it). That check needs a table fetch, unless an index-only scan hits an all-visible page. Cost grows linearly with the offset.</p>', lvl: 'core' },
    { q: 'Write a keyset query for “newest first” with a stable tie-breaker.', a: '<p><code>WHERE (created_at, id) &lt; ($1, $2) ORDER BY created_at DESC, id DESC LIMIT n</code>. Back it with an index on <code>(created_at, id)</code>, scanned backward. The cursor is the last row’s <code>(created_at, id)</code>.</p>', fu: 'What if the sort is score DESC, id ASC? (Expand to the OR form, and index (score DESC, id).)', lvl: 'core' },
    { q: 'What are the consistency problems with OFFSET under concurrent writes?', a: '<p>Each page is a separate query with its own snapshot.</p><ul><li>Inserts before the current position push rows down, so rows repeat.</li><li>Deletes pull rows up, so rows are skipped.</li><li>Keyset is anchored to a value, so it never repeats rows. But rows inserted <i>behind</i> the cursor aren’t seen until you restart.</li></ul>', lvl: 'core' },
    { q: 'How do you design a cursor token?', a: '<ul><li>Serialize the sort-key tuple, the sort name and a hash of the filters.</li><li>Encode it as base64url. Optionally sign it with an HMAC (a keyed hash).</li><li>Reject tokens whose filters don’t match the request.</li><li>Don’t expose raw SQL values. Version the format so you can change sorts later.</li></ul>', lvl: 'deep' },
    { q: 'How do you show a total count without killing the database?', a: '<ul><li>Don’t show one: use infinite scroll or a “more” button.</li><li>Cap it: <code>SELECT count(*) FROM (SELECT 1 … LIMIT 1001) s</code> → “1000+”.</li><li>Use <code>EXPLAIN</code> estimates or <code>reltuples</code>.</li><li>Maintain counters.</li></ul><p>Under Multi-Version Concurrency Control (MVCC), exact <code>count(*)</code> has no shortcut: each row must be checked for visibility.</p>', lvl: 'deep' },
    { q: 'Page vs Slice vs Window in Spring Data?', a: '<ul><li><code>Page</code>: content plus total count (an extra count query).</li><li><code>Slice</code>: content plus hasNext (fetches size+1).</li><li><code>Window</code> (Spring Data 3.1+): a scrolling API with <code>ScrollPosition.offset()</code> or <code>ScrollPosition.keyset()</code>. For keyset, it builds the seek predicate from the last entity’s sort properties.</li></ul>', lvl: 'core' },
    { q: 'Does the row comparison (a, b) &lt; (x, y) use the index?', a: '<p>Yes. For a B-tree on <code>(a, b)</code> it becomes a single <code>Index Cond: ROW(a, b) &lt; ROW(x, y)</code>. That is a seek to the boundary, then a range scan. The OR expansion means the same thing, but the planner has a harder time turning it into a single range.</p>', lvl: 'deep' },
    { q: 'How would you paginate a 500M-row table for a backfill job?', a: '<p>Use keyset on the primary key: <code>WHERE id &gt; $last ORDER BY id LIMIT 5000</code>. Commit per batch, and pause between batches to respect replication lag. Never use OFFSET. For very hot tables, consider ctid (physical row address) range scans: TID Range Scan, PG14+.</p>', lvl: 'deep' },
    { q: 'What about server-side cursors (DECLARE CURSOR) for paging?', a: '<p>A cursor without WITH HOLD lives inside a transaction. Paging with it holds that transaction and its snapshot open across user think time. That can hold back the xmin horizon (the oldest row version VACUUM must keep), so VACUUM can’t remove dead rows. Under PgBouncer transaction pooling they fail outright: the next request may land on another server connection. Use them inside a single batch job, not for web paging.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Spring Data Window with keyset scrolling', lang: 'java', code: `interface PostRepo extends JpaRepository<Post, Long> {
  Window<Post> findFirst20ByOrderByCreatedAtDescIdDesc(ScrollPosition position);
}

// first page
Window<Post> w = repo.findFirst20ByOrderByCreatedAtDescIdDesc(ScrollPosition.keyset());
// next page: position built from the last element's sort keys
if (w.hasNext()) {
  Window<Post> next = repo.findFirst20ByOrderByCreatedAtDescIdDesc(w.positionAt(w.size() - 1));
}`, note: 'Spring Data 3.1+. For a REST API, serialize <code>KeysetScrollPosition.getKeys()</code> into your cursor token.' },
    { title: 'Slice instead of Page', lang: 'java', code: `Slice<Order> findByStatus(String status, Pageable p);   // no count query

// Page<Order> findByStatus(...) would also run:
//   select count(o) from Order o where o.status = ?` },
    { title: 'Plain JDBC keyset', lang: 'java', code: `String sql = """
    SELECT id, created_at, title FROM posts
    WHERE (created_at, id) < (?, ?)
    ORDER BY created_at DESC, id DESC
    LIMIT ?""";
List<Post> page = jdbc.query(sql, mapper, cursor.ts(), cursor.id(), size);` }
  ]
});
