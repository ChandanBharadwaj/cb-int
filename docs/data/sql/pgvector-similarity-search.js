IA.register({
  track: 'sql',
  slug: 'pgvector-similarity-search',
  title: 'pgvector & similarity search',
  tagline: 'Store embeddings in the database you already run. An <code>ORDER BY … LIMIT</code> finds the nearest vectors. The index makes that fast by being <b>approximate</b>: it may skip some true matches. That one fact explains most of the surprises.',
  tldr: {
    problem: 'Semantic search and retrieval-augmented generation (RAG) need “the 10 rows whose embedding is closest to this one”. Comparing against every row is exact, but cost grows with row count. Approximate indexes are fast but can silently skip true neighbors. A WHERE clause makes that worse.',
    model: 'You need a <code>vector(n)</code> column and a distance operator in <code>ORDER BY</code>. Without an index, Postgres scans exactly: 100% recall. With <b>HNSW</b> (a graph you walk) or <b>IVFFlat</b> (clusters you probe), you tune a setting that trades <b>recall</b> for speed. Filters run <b>after</b> the index scan.',
    hook: '“Why does my top-10 query return 3 rows?” Before pgvector 1.0, because the index offered 40 candidates and your WHERE clause rejected 37 of them.',
    facts: [
      { v: '16 / 64 / 40', l: 'HNSW defaults: <code>m</code>, <code>ef_construction</code> and <code>hnsw.ef_search</code>' },
      { v: 'probes = √lists', l: 'IVFFlat default since pgvector 1.0 (December 2026). Before 1.0 the default was 1: Postgres searched only one list' },
      { v: '2,000', l: 'max dimensions an index on <code>vector</code> supports. <code>halfvec</code> (half precision) goes to 4,000' }
    ]
  },
  intro: {
    what: 'An <b>embedding</b> is a list of numbers (say 1,536 of them) that a model produces for a text or an image. Similar things get nearby lists. <b>pgvector</b> is a Postgres extension that stores these lists in a column. It finds the nearest ones with normal SQL. They sit next to your relational data, with the same transactions, joins and backups.',
    analogy: { icon: '📚', title: 'Finding similar books in a library', text: 'Exact search: walk past every shelf and compare each book with yours. IVFFlat: the library is sorted into sections. You check the one or two sections that look closest, and you miss a perfect match shelved next door. HNSW: every book has a note listing a few similar books. You follow the notes until nothing closer turns up.' },
    steps: [
      { t: 'Enable the extension, add a column', d: 'The dimension (list length) must match the embedding model you use.', code: "CREATE EXTENSION vector;\nCREATE TABLE docs (\n  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  tenant_id int NOT NULL,\n  body text NOT NULL,\n  embedding vector(1536)\n);" },
      { t: 'Query by distance', d: '<code>&lt;=&gt;</code> is cosine distance, based on the angle between vectors. Smaller means more similar. With no index this is an exact scan.', code: "SELECT id, body, embedding <=> $1 AS distance\nFROM docs\nORDER BY embedding <=> $1\nLIMIT 10;" },
      { t: 'Add an approximate index when it gets slow', d: 'The index’s operator class (which distance it is built for) must match the operator in your query.', code: "CREATE INDEX docs_embedding_hnsw ON docs\n  USING hnsw (embedding vector_cosine_ops);" },
      { t: 'Tune recall per query', d: 'A higher value searches more of the graph. Recall improves, and the query gets slower.', code: "BEGIN;\nSET LOCAL hnsw.ef_search = 100;\nSELECT id FROM docs ORDER BY embedding <=> $1 LIMIT 10;\nCOMMIT;" }
    ],
    terms: [
      ['embedding', 'A fixed-length array of floats that represents meaning. You can’t compare vectors from different models.'],
      ['distance operator', '<code>&lt;-&gt;</code> L2 (straight-line) distance, <code>&lt;=&gt;</code> cosine distance, <code>&lt;#&gt;</code> negative inner product, <code>&lt;+&gt;</code> L1 (sum of absolute differences).'],
      ['ANN', 'Approximate nearest neighbor: an index that returns most, not all, of the true nearest rows.'],
      ['recall', 'The share of the true k nearest rows (top-k) that the index actually returned. 9 of 10 is 90% recall.'],
      ['HNSW', 'Hierarchical Navigable Small World: a layered graph of vectors. A search walks the graph toward the query.'],
      ['IVFFlat', 'Inverted file with flat storage. k-means clustering picks center points (centroids), and each vector goes into the list of its nearest center.']
    ]
  },
  visual: {
    title: 'Exact vs IVFFlat vs HNSW on the same query',
    caption: 'Pick a method and press Play. Green rings are returned rows. Red rings are true neighbors that the search missed. Then switch on the WHERE filter and run HNSW again. Count the rows that come back.'
  },
  gotchas: [
    { trap: 'The filter that eats your results', code: `-- before pgvector 1.0: asks for 10, often returns fewer\nSELECT id FROM docs\nWHERE tenant_id = 42\nORDER BY embedding <=> $1\nLIMIT 10;`, why: 'With an approximate index, Postgres applies the WHERE clause <b>after</b> the index scan. The pgvector README gives the arithmetic. Say a condition matches 10% of rows, and HNSW uses the default <code>ef_search</code> of 40. The query returns about 4 rows on average. pgvector 1.0 turned iterative scans on by default for HNSW, so it keeps scanning. IVFFlat and older versions still need the fix.', fix: '<ul><li>pgvector 0.8+: <code>SET hnsw.iterative_scan = strict_order</code> (or <code>relaxed_order</code>). The scan continues until enough rows pass.</li><li>Make the filter part of the index: a partial index for a few values, partitioning for many.</li><li>If the filter matches few rows, use a B-tree on it plus an exact sort. That is faster and exact.</li></ul>' },
    { trap: 'An ORDER BY the index cannot serve', code: `-- seq scan: expression and direction do not match the index\nSELECT id FROM docs ORDER BY 1 - (embedding <=> $1) DESC LIMIT 10;\n-- index scan\nSELECT id, 1 - (embedding <=> $1) AS similarity\nFROM docs ORDER BY embedding <=> $1 LIMIT 10;`, why: 'Postgres uses the index only for <code>ORDER BY column &lt;op&gt; value</code>, ascending, with a <code>LIMIT</code>. Wrap the distance in arithmetic, sort DESC or leave out the LIMIT, and you get an exact scan.', fix: 'Order by the bare distance. Compute similarity in the SELECT list. Check the plan with <a href="explain.html">EXPLAIN</a>.' },
    { trap: 'Operator class and operator disagree', code: `CREATE INDEX ON docs USING hnsw (embedding vector_l2_ops);\nSELECT id FROM docs ORDER BY embedding <=> $1 LIMIT 10;   -- cosine: index ignored`, why: 'Each index is built for one distance. <code>vector_l2_ops</code> serves <code>&lt;-&gt;</code>, <code>vector_cosine_ops</code> serves <code>&lt;=&gt;</code>, <code>vector_ip_ops</code> serves <code>&lt;#&gt;</code>.', fix: 'Pick the distance your embedding model is meant for and use it in both places.' },
    { trap: '<code>&lt;#&gt;</code> is the <i>negative</i> inner product', why: 'Postgres index scans return rows only in ascending order. So pgvector negates the inner product, and a larger similarity becomes a more negative number.', fix: 'Multiply by -1 when you display it: <code>(embedding &lt;#&gt; $1) * -1</code>. Keep the bare operator in ORDER BY.' },
    { trap: 'IVFFlat created on an empty table', why: 'The centroids come from k-means over the rows that exist at build time. With little or no data, the centroids are meaningless. Recall stays poor as the table fills.', fix: 'Load data first, then create the index. Rebuild it if the data distribution shifts a lot. HNSW has no training step, so you can create it on an empty table.' },
    { trap: 'Building HNSW with default memory', why: 'The build is much faster while the graph fits in <code>maintenance_work_mem</code>. Once it no longer fits, Postgres prints a notice: “hnsw graph no longer fits into maintenance_work_mem after N tuples”. The rest of the build then slows down sharply.', fix: 'For the build session, raise <code>maintenance_work_mem</code> (leave enough memory for the server) and <code>max_parallel_maintenance_workers</code>. For a bulk load, insert first and index afterwards.' },
    { trap: 'Mixing embedding models in one column', why: 'Distances between vectors from different models, or different versions of one model, mean nothing. That holds even when the dimensions match.', fix: 'Store the model name with each row, or use one column per model. Changing models means re-embedding everything:<ul><li>add a new column;</li><li>backfill it in batches;</li><li>build its index concurrently;</li><li>switch reads to it.</li></ul>' }
  ],
  scenarios: [
    { title: 'RAG answers got worse for small tenants',
      symptom: 'A multi-tenant assistant asks for the 8 most relevant text chunks per question. Large customers are fine. Small customers get 0–2 chunks, and the model starts making up answers.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS)\nSELECT id FROM chunks\nWHERE tenant_id = 4711\nORDER BY embedding <=> $1 LIMIT 8;\n-- Index Scan using chunks_embedding_hnsw …  Rows Removed by Filter: 38  actual rows=2`,
      cause: 'One HNSW index covers all tenants, and iterative scans were off (the default before pgvector 1.0). It returned its ~40 nearest candidates across <b>everyone’s</b> data. The tenant filter then threw almost all of them away. A small tenant owns a tiny share of the rows, so few candidates survive.',
      fix: '<ul><li>Immediate fix: turn on iterative scans.</li><li>Structural fix: list-partition by tenant, so each partition gets its own index. Or use partial indexes for the largest tenants.</li><li>For tiny tenants, an exact scan through a <code>tenant_id</code> B-tree is fast and has perfect recall.</li></ul>',
      fixCode: `-- pgvector 0.8+, per transaction (the default since 1.0)\nSET LOCAL hnsw.iterative_scan = strict_order;\n\n-- structural: one index per tenant partition\nCREATE TABLE chunks (\n  id bigint, tenant_id int NOT NULL, body text, embedding vector(1536)\n) PARTITION BY LIST (tenant_id);` },
    { title: 'p99 went from 15 ms to 2 s as the table grew',
      symptom: 'Vector search was fast for months. After the corpus tripled, latency became erratic. It was worst right after deploys and restarts. CPU is low and disk reads are high.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS)\nSELECT id FROM docs ORDER BY embedding <=> $1 LIMIT 10;\n-- Buffers: shared hit=212 read=1840   ← most pages came from disk\nSELECT pg_size_pretty(pg_relation_size('docs_embedding_hnsw'));`,
      cause: 'An HNSW search hops between random pages of the index. While the index fit in memory, each hop was a cache hit. Once it outgrew RAM, any hop could be a disk read.',
      fix: 'Make the index smaller or the memory bigger:<ul><li>Index a half-precision cast (<code>halfvec</code>: 2 bytes per dimension instead of 4).</li><li>Use an embedding with fewer dimensions.</li><li>Move to a larger instance.</li></ul>Measure recall again after any change.',
      fixCode: `-- pgvector 0.7+: index half-precision values, keep the full column\nCREATE INDEX CONCURRENTLY docs_embedding_half ON docs\n  USING hnsw ((embedding::halfvec(1536)) halfvec_cosine_ops);\n\nSELECT id FROM docs\nORDER BY embedding::halfvec(1536) <=> $1::halfvec(1536) LIMIT 10;` },
    { title: 'A 5-million-row backfill that would not finish',
      symptom: 'An embedding backfill started at 2,000 rows/s and dropped below 100 rows/s. Write-ahead log (WAL) volume was huge, and the replicas fell behind.',
      cause: 'The HNSW index already existed. Postgres had to place every inserted vector in the graph. Each row cost a graph search plus link updates, all written to WAL.',
      fix: 'Drop the index and load the data. Then build the index once, with generous <code>maintenance_work_mem</code> and parallel workers. On a live table, build the new index with <code>CONCURRENTLY</code>.',
      fixCode: `SET maintenance_work_mem = '8GB';\nSET max_parallel_maintenance_workers = 7;   -- plus the leader\nCREATE INDEX CONCURRENTLY docs_embedding_hnsw ON docs\n  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);\n-- watch progress\nSELECT phase, round(100.0 * blocks_done / nullif(blocks_total, 0), 1) AS "%"\nFROM pg_stat_progress_create_index;` }
  ],
  puzzles: [
    { kind: 'concept', q: 'pgvector 0.8 (before 1.0), an HNSW index with default settings. 5% of rows have <code>status = \'published\'</code>. Roughly how many rows does this return?', code: `SELECT id FROM docs\nWHERE status = 'published'\nORDER BY embedding <=> $1\nLIMIT 10;`, options: ['Always 10', 'About 2', '0, because the index cannot be combined with WHERE', 'All published rows'], answer: 1, explain: 'The index hands back about 40 candidates (<code>ef_search</code>), and the filter runs afterwards. 5% of 40 is about 2. Fix it with iterative scans (0.8+), a partial index <code>WHERE status = \'published\'</code>, or a higher <code>ef_search</code>. Since pgvector 1.0, iterative scans are on by default for HNSW, and you would get 10.' },
    { kind: 'concept', q: 'Which query can use <code>USING hnsw (embedding vector_cosine_ops)</code>?', options: ['ORDER BY embedding <-> $1 LIMIT 5', 'ORDER BY embedding <=> $1 LIMIT 5', 'ORDER BY 1 - (embedding <=> $1) DESC LIMIT 5', 'WHERE embedding <=> $1 < 0.2 (no ORDER BY)'], answer: 1, explain: 'The operator must match the operator class (cosine is <code>&lt;=&gt;</code>). The query must order by the bare distance, ascending, with a LIMIT. A distance threshold alone does not use the index. Combine it with ORDER BY and LIMIT.' },
    { kind: 'concept', q: 'An IVFFlat index has <code>lists = 1000</code>. What does <code>SET ivfflat.probes = 1000</code> give you?', options: ['An error: probes must be below lists', 'Exact nearest-neighbor results, at roughly full-scan cost', 'The same recall as probes = 1', 'A rebuilt index'], answer: 1, explain: 'Probing every list compares the query with every vector, so the result is exact. The README notes that the planner then won’t use the index at all. Values between probes = 1 and probes = lists trade speed for recall.' },
    { kind: 'concept', q: 'Your embeddings are normalized to length 1. Which operators give the <b>same ranking</b>?', options: ['Only <=> and <->', 'Only <=> and <#>', '<->, <=> and <#> all rank identically', 'None of them agree'], answer: 2, explain: 'For vectors of length 1 (unit vectors), cosine distance, inner product and Euclidean (L2) distance always move together. So they produce the same order. The README recommends inner product (<code>&lt;#&gt;</code>) for normalized vectors, because it is the cheapest to compute.' },
    { kind: 'concept', q: 'What does this return?', code: `SELECT '[1,2,3]'::vector <#> '[1,2,3]'::vector;`, options: ['14', '-14', '0', '1'], answer: 1, explain: 'The inner product is 1 + 4 + 9 = 14. <code>&lt;#&gt;</code> returns its <b>negative</b>, so index scans can run in ascending order.' },
    { kind: 'concept', q: '1 million rows of <code>vector(1536)</code>. How much space do the raw vectors take?', options: ['About 190 MB', 'About 1.5 GB', 'About 6 GB', 'About 48 GB'], answer: 2, explain: 'A vector takes 4 × dimensions + 8 bytes: 6,152 bytes each, so about 6.2 GB for a million. The HNSW index stores the vectors again, plus the graph links. <code>halfvec</code> halves the vector size.' },
    { kind: 'concept', q: 'Which statement about HNSW vs IVFFlat in pgvector is correct?', options: ['IVFFlat has the better speed–recall trade-off but builds slowly', 'HNSW builds slower and uses more memory, but has the better speed–recall trade-off and needs no training data', 'Both need data in the table before the index is created', 'HNSW is exact, IVFFlat is approximate'], answer: 1, explain: 'That is the README’s own summary. IVFFlat builds faster and smaller. But it needs representative data for its k-means step, and it usually reaches lower recall at the same speed. Both are approximate.' }
  ],
  interview: [
    { q: 'How does a nearest-neighbor query work in pgvector with and without an index?', a: '<p>Without an index, Postgres computes the distance for every row that passes the WHERE clause. Then it keeps the N closest (a top-N sort). The result is exact, and cost grows linearly with row count.</p><p>With an HNSW or IVFFlat index, <code>ORDER BY embedding &lt;op&gt; $1 LIMIT k</code> becomes an index scan. It returns rows in approximate distance order. It is much faster and may miss some true neighbors.</p>', lvl: 'core' },
    { q: 'HNSW vs IVFFlat: how do you choose?', a: '<ul><li><b>HNSW</b>: a multi-layer graph. Faster queries at a given recall, no training step, and it handles inserts well. It is slower to build and larger. Settings: <code>m</code> (16) and <code>ef_construction</code> (64) at build time, <code>hnsw.ef_search</code> (40) at query time.</li><li><b>IVFFlat</b>: k-means lists. It builds fast and small. But it needs data first, and recall drifts as data changes. Settings: <code>lists</code> (README: rows/1000 up to 1M rows, √rows above) and <code>ivfflat.probes</code> (default √lists since 1.0, 1 before).</li></ul><p>Default to HNSW. Consider IVFFlat when build time or index size matters most and the data rarely changes.</p>', fu: 'What do m and ef_construction change? (<code>m</code> sets links per node; <code>ef_construction</code> widens the build-time search. Higher values give better recall, a slower build and a bigger index.)', lvl: 'core' },
    { q: 'Explain the filtering problem and the ways around it.', a: '<p>The approximate index knows nothing about your WHERE clause. It returns its nearest candidates, and the filter discards rows that don’t match. So you can get fewer than <code>LIMIT</code> rows. The survivors are also not guaranteed to be the true nearest matching rows.</p><ul><li><b>Iterative index scans</b> (0.8+; on by default for HNSW since 1.0): keep scanning until enough rows pass. <code>hnsw.max_scan_tuples</code> or <code>ivfflat.max_probes</code> caps the work.</li><li><b>Partial index</b> per value when there are few values.</li><li><b>Partitioning</b> when there are many (tenants).</li><li><b>Exact search</b> through a B-tree when the filter matches few rows. The planner picks this itself if its row estimate is good.</li></ul>', lvl: 'deep' },
    { q: 'How do you measure recall?', a: '<p>Run a sample of real queries twice. Run them once exactly: inside a transaction, with <code>SET LOCAL enable_indexscan = off</code>. Run them once through the index. Recall@k is the overlap of the two id lists divided by k, averaged over the sample.</p><p>Track it next to latency. Measure again after you change parameters, the embedding model or the data volume. Without this, recall loss is invisible, because nothing raises an error.</p>', lvl: 'core' },
    { q: 'Which distance should you use?', a: '<p>Use the one the embedding model was trained for, usually cosine. For normalized vectors, cosine, inner product and L2 give the same ranking, and inner product is cheapest. The index operator class has to match the operator in the query. pgvector also has L1 (<code>&lt;+&gt;</code>), and Hamming and Jaccard distance for <code>bit</code> vectors.</p>', lvl: 'core' },
    { q: 'How do you size memory for vector search?', a: '<p>A <code>vector(n)</code> value takes 4n + 8 bytes. A <code>halfvec</code> takes 2n + 8. An HNSW search touches random index pages, so latency stays good only while the index is mostly cached.</p><ul><li>Estimate the index size: at least the vectors it holds, plus links. Compare it with RAM.</li><li>Check <code>shared read</code> in <code>EXPLAIN (ANALYZE, BUFFERS)</code>.</li><li>Levers: fewer dimensions; <code>halfvec</code> or binary-quantized expression indexes (1 bit per dimension); partitioning so hot partitions stay cached; more memory.</li><li>Builds also want a large <code>maintenance_work_mem</code>.</li></ul>', lvl: 'deep' },
    { q: 'What is hybrid search and how do you do it in Postgres?', a: '<p>Vector search finds meaning but is weak on exact tokens: product codes, names, error numbers. Keyword search is the opposite. Hybrid search runs both and merges the two ranked lists.</p><p>In Postgres, write one common table expression (CTE) ordered by vector distance. Write another using <code>tsvector @@ tsquery</code> with <code>ts_rank_cd</code>. Then merge them with <b>Reciprocal Rank Fusion</b> (RRF: score = Σ 1 / (k + rank)), or run a re-ranking model on the union. The keyword side is covered in <a href="jsonb-full-text-search.html">JSONB & full-text search</a>.</p>', lvl: 'deep' },
    { q: 'What happens to the index on INSERT, UPDATE and DELETE?', a: '<ul><li><b>HNSW inserts</b> place the new vector in the graph. Each costs a search plus link updates, so heavy writes are noticeably slower than with a B-tree.</li><li><b>Deletes and updates</b> leave dead entries that VACUUM removes. Vacuuming an HNSW index is slow.</li><li><b>IVFFlat inserts</b> append to the nearest list. But the centroids are never recomputed, so recall drifts until you <code>REINDEX</code>.</li></ul><p>All of it is WAL-logged and replicated like any other index.</p>', lvl: 'deep' },
    { q: 'When is a dedicated vector database the better choice?', a: '<p>Stay in Postgres when vectors live next to relational data, you need transactions and joins, and the index fits on one node: one system to run, back up and secure.</p><p>Look at a dedicated engine when:</p><ul><li>the vectors far exceed one machine’s memory and need sharding;</li><li>most queries are heavily filtered vector searches at high queries per second (QPS);</li><li>you need built-in quantization (compressed vectors) and tiered storage to control cost;</li><li>search load must not compete with transactional (OLTP) traffic.</li></ul><p>Check the requirement with numbers first: row count × dimensions, QPS, the recall target and the write rate. See <a href="polyglot-persistence.html">Polyglot persistence</a> for the cost of a second store.</p>', lvl: 'core' },
    { q: 'The embedding model has 3,072 dimensions. Can you index it?', a: '<p>Not as <code>vector</code>: HNSW and IVFFlat indexes support up to 2,000 dimensions for that type. Options:</p><ul><li>Index a <code>halfvec</code> cast (up to 4,000 dimensions) with an expression index.</li><li>Ask the model for a shorter embedding, if it supports that.</li><li>Use binary quantization (<code>bit</code>, up to 64,000 dimensions), then re-rank on the full vectors.</li></ul><p>The column itself can store the full vector without an index.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Schema, indexes, tuning', lang: 'sql', code: `CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE docs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id int NOT NULL,
  model text NOT NULL,                    -- which embedding model produced the vector
  body text NOT NULL,
  embedding vector(1536)
);

-- HNSW: defaults shown explicitly
CREATE INDEX docs_embedding_hnsw ON docs
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- IVFFlat alternative: create AFTER loading data
-- CREATE INDEX ON docs USING ivfflat (embedding vector_cosine_ops) WITH (lists = 1000);

-- partial index for one hot filter value
CREATE INDEX docs_embedding_t42 ON docs
  USING hnsw (embedding vector_cosine_ops) WHERE tenant_id = 42;

-- per-transaction recall knobs
BEGIN;
SET LOCAL hnsw.ef_search = 100;                 -- default 40
SET LOCAL hnsw.iterative_scan = strict_order;   -- pgvector 0.8+; the default since 1.0
SELECT id, embedding <=> $1 AS distance
FROM docs WHERE tenant_id = 7
ORDER BY embedding <=> $1 LIMIT 10;
COMMIT;`, note: 'Not runnable in the browser playground: PGlite on this site loads without the <code>vector</code> extension.' },
    { title: 'Hybrid search with Reciprocal Rank Fusion', lang: 'sql', code: `WITH semantic AS (
  SELECT id, row_number() OVER (ORDER BY embedding <=> $1) AS r
  FROM docs
  ORDER BY embedding <=> $1
  LIMIT 20
),
keyword AS (
  SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM docs, websearch_to_tsquery('english', $2) AS q
  WHERE tsv @@ q
  ORDER BY ts_rank_cd(tsv, q) DESC
  LIMIT 20
)
SELECT id,
       coalesce(1.0 / (60 + s.r), 0) + coalesce(1.0 / (60 + k.r), 0) AS rrf_score
FROM semantic s
FULL OUTER JOIN keyword k USING (id)
ORDER BY rrf_score DESC
LIMIT 10;`, note: '<code>$1</code> is the query embedding and <code>$2</code> the user’s text. <code>tsv</code> is a stored <code>tsvector</code> column with a GIN index. 60 is the usual RRF constant. Fusing ranks avoids comparing two scores on different scales.' },
    { title: 'Spring: query with JdbcTemplate', lang: 'java', code: `public record Hit(long id, String body, double distance) {}

@Transactional(readOnly = true)
public List<Hit> search(int tenantId, float[] queryEmbedding, int k) {
    // SET LOCAL needs a transaction; it is undone at commit, so it is pool-safe
    jdbc.execute("SET LOCAL hnsw.ef_search = 100");
    String vec = Arrays.toString(queryEmbedding);          // "[0.12, -0.03, ...]" is valid vector input
    return jdbc.query("""
        SELECT id, body, embedding <=> ?::vector AS distance
        FROM docs
        WHERE tenant_id = ?
        ORDER BY embedding <=> ?::vector
        LIMIT ?
        """,
        (rs, i) -> new Hit(rs.getLong("id"), rs.getString("body"), rs.getDouble("distance")),
        vec, tenantId, vec, k);
}`, note: 'Passing the vector as text with a cast works with any driver. Call the embedding API <b>outside</b> the transaction. Otherwise a slow HTTP call holds a pooled connection the whole time (see <a href="connection-pooling.html">Connection pooling</a>).' },
    { title: 'Measuring recall@10', lang: 'sql', code: `-- 1) exact answer for one sample query: planner may not use the vector index
BEGIN;
SET LOCAL enable_indexscan = off;
SELECT id FROM docs ORDER BY embedding <=> $1 LIMIT 10;
COMMIT;

-- 2) the same query through the index, with the settings production uses
BEGIN;
SET LOCAL hnsw.ef_search = 40;
SELECT id FROM docs ORDER BY embedding <=> $1 LIMIT 10;
COMMIT;

-- recall@10 = (ids present in both lists) / 10, computed in the test harness`, note: 'Average this over a few hundred real queries. Plot it against latency for several <code>ef_search</code> values. Pick the point where more recall starts to cost much more latency.' }
  ]
});
