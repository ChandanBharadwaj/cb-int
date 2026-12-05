IA.register({
  track: 'sql',
  slug: 'sql-vs-nosql',
  title: 'SQL vs NoSQL: the families',
  tagline: '“NoSQL” is not one thing. It is <b>seven families</b>, each built around one way of reading data: documents, keys, wide partitions, graphs, search terms, time and vectors. Each has a typical use case and a <b>typical failure</b>. Postgres covers part of each.',
  tldr: {
    problem: 'Teams adopt a NoSQL store for its strength. Then they meet its weak spot in production: an overloaded (hot) partition, a query no table was designed for, stale reads, or a search index used as the only copy of the data.',
    model: 'Every family gives up general-purpose querying to make one kind of read very fast. You get that speed only if your <b>queries match the data model</b> you designed up front. Postgres gives up some peak speed for flexibility, and extensions close part of the gap (JSONB, tsvector, pgvector, TimescaleDB).',
    hook: 'Relational design says: model the data first, then write the queries. Cassandra and DynamoDB reverse it: <b>list the queries first, then design one table per query</b>.',
    facts: [
      { v: '7', l: 'families: document, key-value, wide-column, graph, search, time-series, vector' },
      { v: '1 s', l: 'default Elasticsearch refresh interval. A new document is not searchable until the next refresh.' },
      { v: '16 MB', l: 'maximum MongoDB document size. An array that keeps growing eventually hits it.' }
    ]
  },
  intro: {
    what: '<b>SQL databases</b> store data in tables with a fixed schema. You can ask almost any question by joining tables. <b>NoSQL</b> is an umbrella name for databases that store data in other shapes: JSON documents, key → value pairs, graphs, search indexes, and more. Each shape is very fast for <i>one kind of question</i> and awkward for others.',
    analogy: { icon: '🗂️', title: 'Different filing systems', text: 'A spreadsheet (SQL) can be sorted and filtered any way you like. A folder per customer (document) is great when you always open one customer. A coat-check ticket (key-value) gets your coat instantly, but only if you have the ticket. A corkboard with strings (graph) shows who knows whom. A book’s index (search) finds pages by word.' },
    steps: [
      { t: 'Start from the question', d: 'What will the app ask most often? Examples: “get order 42”, “find products matching red shoes”, “friends of friends”, “average temperature per hour”, “documents similar to this one”.' },
      { t: 'Each family has one fast path', d: 'Document: fetch a whole object. Key-value: get by key. Wide-column: read one partition in sorted order. Graph: hop along edges. Search: look up words. Time-series: scan a time range. Vector: find the nearest neighbors.' },
      { t: 'Each has a typical failure', d: 'A question the model was not designed for is slow or impossible. Example: a key-value store asked for “all orders over $100” reads every item.' },
      { t: 'Postgres can do much of this', d: 'JSONB (binary JSON) for documents, tsvector for search, recursive Common Table Expressions (CTEs) for graphs, partitioning or TimescaleDB for time series, pgvector for vectors. Specialist stores win past a certain scale.', code:"SELECT doc->>'name' FROM product\nWHERE doc @> '{\"attrs\":{\"color\":\"red\"}}';" },
      { t: 'Go deeper', d: 'Each family has its own page:<a href="lsm-vs-btree.html">LSM trees</a>, <a href="wide-column-modeling.html">Cassandra &amp; DynamoDB modeling</a>, <a href="quorum-tunable-consistency.html">quorums</a>, <a href="redis-internals.html">Redis</a>, <a href="document-modeling-mongodb.html">MongoDB</a>, <a href="search-engines.html">search engines</a> and <a href="time-series-columnar.html">time-series &amp; columnar stores</a>.' }
    ],
    widget: 'sql-vs-nosql-intro',
    terms: [
      ['schema', 'The agreed shape of the data: which fields exist and their types.'],
      ['partition key', 'The field a distributed store hashes to decide which server holds an item.'],
      ['inverted index', 'A map from each word to the list of documents that contain it, like the index at the back of a book.'],
      ['eventual consistency', 'Copies of the data may disagree for a short time. If writes stop, they converge to the same value.'],
      ['embedding', 'A list of numbers (a vector) that represents the meaning of a text or image. Similar meanings sit close together.']
    ]
  },
  visual: {
    title: 'Seven families, one at a time',
    caption: 'Pick a family and press Play. Each walk-through shows the typical use case, the data model, how reads and writes work, the strength and the <b>typical failure</b>. The last step shows how far Postgres gets with the same job.'
  },
  extras: [
    { id: 'sql-vs-nosql-matrix', title: 'Postgres can do much of this, until it can’t', label: 'Postgres coverage', caption: 'For each family: the Postgres feature that covers it, and the point where a specialist store starts to win. Click a header to sort, or type to filter.' }
  ],
  playground: {
    setup: `
CREATE TABLE product (id int PRIMARY KEY, doc jsonb NOT NULL);
CREATE INDEX product_doc_gin ON product USING gin (doc jsonb_path_ops);
INSERT INTO product VALUES
 (1,'{"name":"Trail running shoe","brand":"Kite","price":120,"tags":["shoe","running"],"attrs":{"color":"red","size":[41,42,43]}}'),
 (2,'{"name":"Road runner shoe","brand":"Kite","price":95,"tags":["shoe","running"],"attrs":{"color":"blue"}}'),
 (3,'{"name":"Wool hiking sock","brand":"Fjell","price":15,"tags":["sock"],"attrs":{"color":"red","material":"wool"}}'),
 (4,'{"name":"Rain jacket","brand":"Fjell","price":180,"tags":["jacket"],"attrs":{"color":"green","waterproof":true}}');
CREATE TABLE article (id int PRIMARY KEY, body text,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', body)) STORED);
CREATE INDEX article_tsv ON article USING gin (tsv);
INSERT INTO article (id, body) VALUES (1,'How to choose running shoes for trails'),(2,'Runners guide: road shoes compared'),
 (3,'Keeping your feet dry while hiking'),(4,'The history of the marathon run');
CREATE TABLE follows (src text, dst text, PRIMARY KEY (src, dst));
INSERT INTO follows VALUES ('ana','ben'),('ben','cy'),('cy','dee'),('ana','cy'),('dee','eli'),('eli','ana');
CREATE TABLE reading (device int, ts timestamptz, temp numeric);
INSERT INTO reading SELECT d, timestamptz '2026-01-01 00:00+00' + g * interval '10 minutes', 20 + (g % 7) + d
FROM generate_series(1,3) d, generate_series(0,143) g;
CREATE TABLE kv (k text PRIMARY KEY, v text) PARTITION BY HASH (k);
CREATE TABLE kv_p0 PARTITION OF kv FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE kv_p1 PARTITION OF kv FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE kv_p2 PARTITION OF kv FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE kv_p3 PARTITION OF kv FOR VALUES WITH (MODULUS 4, REMAINDER 3);
INSERT INTO kv SELECT 'user#' || g, 'profile ' || g FROM generate_series(1,20) g;`,
    presets: [
      { label: 'Document (JSONB)', sql: `SELECT id, doc->>'name' AS name, doc->'attrs' AS attrs\nFROM product\nWHERE doc @> '{"attrs":{"color":"red"}}'\nORDER BY id;`, note: 'The containment operator <code>@&gt;</code> can use the GIN (Generalized Inverted Index) index. You get documents without a fixed schema, still inside a transactional database.' },
      { label: 'JSONB index plan', sql: `SET enable_seqscan = off;   -- tiny table: force the index to show it\nEXPLAIN SELECT id FROM product WHERE doc @> '{"brand":"Kite"}';`, note: 'A GIN index built with <code>jsonb_path_ops</code> answers containment queries. It does not help a range filter such as <code>doc-&gt;&gt;\'price\' &gt; \'100\'</code>. Use an index on that expression (an expression index) instead.' },
      { label: 'Search (tsvector)', sql: `SELECT id, body, ts_rank(tsv, q) AS rank\nFROM article, websearch_to_tsquery('english', 'running shoes') q\nWHERE tsv @@ q\nORDER BY rank DESC;`, note: 'Stemming cuts words to a root form: “running” becomes “run”. “Runners” stems to “runner”, so article 2 does not match. Fine-grained relevance tuning beyond this is where Elasticsearch earns its place.' },
      { label: 'Graph (recursive CTE)', sql: `-- who can ana reach within 3 hops?\nWITH RECURSIVE reach(who, depth, path) AS (\n  SELECT dst, 1, ARRAY['ana', dst] FROM follows WHERE src = 'ana'\n  UNION ALL\n  SELECT f.dst, r.depth + 1, r.path || f.dst\n  FROM reach r JOIN follows f ON f.src = r.who\n  WHERE r.depth < 3 AND NOT f.dst = ANY (r.path)\n)\nSELECT who, min(depth) AS hops FROM reach GROUP BY who ORDER BY 2, 1;`, note: 'Works well for shallow traversals with a depth limit. Each hop is one index join. For deep paths of unknown length over millions of edges, a graph database is faster.' },
      { label: 'Time series', sql: `SELECT device, date_trunc('hour', ts) AS hour,\n       round(avg(temp), 2) AS avg_temp, max(temp)\nFROM reading\nWHERE ts >= '2026-01-01 20:00+00'\nGROUP BY 1, 2 ORDER BY 1, 2;`, note: 'Plain SQL groups rows into hourly buckets. TimescaleDB adds automatic time partitioning into chunks, the <code>time_bucket</code> function, compression and continuous aggregates.' },
      { label: 'Key-value partitions', sql: `-- hash partitioning: which partition holds each key?\nSELECT tableoid::regclass AS partition, count(*) FROM kv GROUP BY 1 ORDER BY 1;\nSELECT tableoid::regclass AS partition, k FROM kv WHERE k = 'user#7';`, note: 'DynamoDB and Cassandra use the same idea: hash(partition key) picks the partition. Here the 20 keys spread 4/7/6/3. If one key gets all the traffic, its partition is hot, however many partitions exist.' }
    ]
  },
  gotchas: [
    { trap: 'Embedding everything in one document', why: 'Copying customer data into every order duplicates it, and the copies drift apart when the customer changes. An array with no size limit (comments, events) grows on every write. The document eventually hits the 16 MB limit, and each update rewrites an ever bigger document.', fix: 'Embed what is read together and stays small. Reference what is shared or keeps growing. The same rule applies to JSONB: Postgres stores large values out of line (TOAST) and rewrites the whole value on every update.' },
    { trap: 'A partition key with few distinct values in DynamoDB or Cassandra', why: 'Keys like <code>status</code> or <code>date</code> have few distinct values (low cardinality). They send most traffic to a few partitions. Each partition has its own throughput limit, so requests get throttled while most capacity sits unused.', fix: 'Use keys with many distinct values (high cardinality), such as user id or device id. For a write-heavy key, add a numeric suffix (write sharding) and read across all suffixes.' },
    { trap: 'Designing Cassandra tables like relational tables', why: 'Cassandra has no joins. Filtering on a non-key column needs <code>ALLOW FILTERING</code>, a scan on every node, or a secondary index. Even Storage-Attached Indexes (SAI, Cassandra 5.0+) query every node when no partition key is given.', fix: 'Model query-first: one table per query, and write the same data to each table that needs it. Put a time bucket in the partition key to cap partition size.' },
    { trap: 'Using Elasticsearch as the system of record', why: 'New documents become searchable only after a refresh. Changing a field type in the mapping (the index schema) often needs a full reindex. There are no multi-document transactions. You must be able to rebuild the index from elsewhere.', fix: 'Keep the authoritative data in a database. Feed the index with Change Data Capture (CDC) or an outbox table. Use index aliases to switch to a rebuilt index without downtime.' },
    { trap: 'Picking a graph database because the data is connected', why: 'Almost all data is “connected”. Graph databases are fast at following many hops. They are slower at large aggregates (sums and counts over the whole graph) and harder to split across servers.', fix: 'Choose a graph database when the main query follows paths of unknown depth: fraud rings, recommendations, network paths. Recursive CTEs in SQL cover shallow hierarchies.' },
    { trap: 'Forgetting that vector search is approximate', why: 'Approximate Nearest Neighbor (ANN) indexes such as HNSW and IVFFlat give up some recall (the share of true nearest neighbors returned) for speed. A strict filter (tenant, permission) runs after the index search. The query can return fewer than the k rows you asked for.', fix: '<ul><li>Measure recall against an exact search.</li><li>Tune <code>hnsw.ef_search</code> (candidates examined).</li><li>On pgvector 0.8+, enable iterative index scans for filtered queries.</li><li>Partition by tenant if a filter keeps few rows.</li></ul>' },
    { trap: 'Deletes are not free in LSM stores', why: 'Log-Structured Merge (LSM) stores like Cassandra write a delete marker (a <b>tombstone</b>). Reads skip tombstones until compaction removes them. A queue pattern (insert, read, delete) piles them up until reads time out.', fix: 'Avoid queue patterns on Cassandra. Expire rows with a time-to-live (TTL), with time-window compaction and time-bucketed partitions.' }
  ],
  scenarios: [
    { title: 'Black Friday: DynamoDB throttles while capacity is 70% unused',
      symptom: '<code>ProvisionedThroughputExceededException</code> errors spike for one flash-sale product. Other products are fine.',
      cause: 'The partition key was <code>product_id</code>. The flash-sale item’s counter and all its orders landed in one partition. That partition hit its own throughput limit.',
      fix: '<ul><li>Split the hot key into N keys (<code>product_id#0..N</code>) and add them up on read.</li><li>Move the counter to a sharded counter or to Redis.</li><li>Key orders by order id.</li></ul>' },
    { title: 'Customer updated their email; search still shows the old one for days',
      symptom: 'Support search in Elasticsearch (ES) shows different data from the app.',
      cause: 'The app wrote to Postgres and to Elasticsearch as two separate steps (a dual write). The ES write failed during a cluster restart. Nothing retried it.',
      fix: 'Feed Elasticsearch from Postgres with Debezium Change Data Capture (CDC) or an outbox. Make each write an idempotent upsert by id and version, so replays are safe. Run a periodic reconciliation job.' },
    { title: 'Cassandra reads time out on the “inbox” table',
      symptom: 'Reading a user’s unread messages takes seconds. Logs warn about scanning thousands of tombstones.',
      cause: 'The app deleted each message after it was read (a queue pattern). Each delete wrote a tombstone, a delete marker. Reads must skip every tombstone until compaction removes it.',
      fix: '<ul><li>Put a time bucket in the partition key and give rows a time-to-live (TTL).</li><li>Read only the latest buckets.</li><li>Use time-window compaction.</li></ul>Or keep the inbox in Postgres if volume allows.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many products does this return?', code: `SELECT id FROM product\nWHERE doc @> '{"attrs":{"color":"red"}}';`, options: ['1', '2', '3', '0 (nested keys are not matched)'], answer: 1, explain: 'Containment matches nested objects too. Products 1 (shoe) and 3 (sock) both have <code>attrs.color = red</code>, so the answer is <b>2</b>.' },
    { kind: 'predict', q: 'Which articles match the stemmed term “run”?', code: `SELECT id FROM article\nWHERE tsv @@ to_tsquery('english', 'run')\nORDER BY id;`, options: ['1 and 4', '1, 2 and 4', 'Only 4', 'All four'], answer: 0, explain: '“running” stems to <code>run</code> (article 1), and article 4 contains “run”. “Runners” stems to <code>runner</code>, so article 2 does <b>not</b> match.' },
    { kind: 'predict', q: 'Minimum number of hops from ana to eli?', code: `WITH RECURSIVE reach(who, depth, path) AS (\n  SELECT dst, 1, ARRAY['ana', dst] FROM follows WHERE src = 'ana'\n  UNION ALL\n  SELECT f.dst, r.depth + 1, r.path || f.dst\n  FROM reach r JOIN follows f ON f.src = r.who\n  WHERE r.depth < 3 AND NOT f.dst = ANY (r.path))\nSELECT min(depth) FROM reach WHERE who = 'eli';`, options: ['2', '3', '4', 'unreachable'], answer: 1, explain: 'ana follows cy directly. The shortest path is ana → cy → dee → eli: <b>3</b> hops.' },
    { kind: 'concept', q: 'A chat app stores messages in Cassandra with partition key <code>channel_id</code>. Popular channels get slow over months. Why?', options: ['Cassandra cannot store text', 'Partitions grow forever. The fix is a time bucket in the key: (channel_id, day)', 'It needs more secondary indexes', 'Clustering order must be random'], answer: 1, explain: 'A partition lives on one set of replicas, so its size must stay capped. A time bucket keeps partitions small, and recent messages still come from one partition.' },
    { kind: 'concept', q: 'Why is Elasticsearch “eventually consistent” for search right after a write?', options: ['It replicates asynchronously to S3', 'New documents become searchable only after a refresh creates a new segment (default 1 s)', 'It uses last-writer-wins', 'It caches all queries for a minute'], answer: 1, explain: 'Indexing writes to an in-memory buffer. A refresh turns it into a searchable segment. A GET by id sees the document at once; a search sees it only after the refresh.' },
    { kind: 'concept', q: 'You need semantic search over 5 million chunks, filtered by tenant and permissions, already on Postgres. Best first choice?', options: ['A dedicated vector DB with permissions copied over', 'pgvector with HNSW, the filters in the same query, recall measured', 'Elasticsearch keyword search', 'Store vectors in Redis'], answer: 1, explain: 'Five million vectors fit pgvector on a mid-sized server, and you keep ACID and permission joins. Move to a dedicated store only when measured size or queries per second require it.' }
  ],
  interview: [
    { q: 'When would you choose a document store over Postgres JSONB?', a: '<p>Choose a document store when:</p><ul><li>each request reads or writes one self-contained document</li><li>joins across documents are rare</li><li>the team already runs MongoDB well</li><li>you want its built-in sharding and drivers</li></ul><p>JSONB is enough when documents sit next to relational data and you want constraints and joins. MongoDB has multi-document transactions (4.0+, sharded 4.2+), but its design favors one-document updates.</p>', lvl: 'core' },
    { q: 'Explain partition key design in DynamoDB and the hot-partition problem.', a: '<p>DynamoDB places items by a hash of the partition key. Each partition has a throughput limit. A key with skewed traffic overloads one partition: one celebrity user, one flash-sale product, “today’s date”. To avoid it:</p><ul><li>choose high-cardinality keys that match how you read</li><li>add a suffix to hot keys (write sharding)</li><li>use the sort key for range queries in a partition</li></ul><p>Adaptive capacity helps, but does not lift the per-key limit.</p>', fu: 'How would you model “orders by customer” and “orders by status”? (A base table keyed by customer. A Global Secondary Index (GSI) keyed by status, with a shard suffix.)', lvl: 'deep' },
    { q: 'Why does Cassandra write so fast, and what does it cost on reads?', a: '<p>Cassandra appends each write to a commit log and a sorted in-memory table (the memtable). It later flushes the memtable to an immutable disk file (an SSTable). This is a Log-Structured Merge (LSM) tree: sequential writes, no read before write.</p><p>Reads pay instead. A read may merge several SSTables and skip tombstones. Bloom filters, caches and compaction reduce that work. Consistency is set per query (ONE, QUORUM, ALL).</p>', lvl: 'deep' },
    { q: 'What is query-first modelling?', a: '<p>First list every query the application will run. Then design one table per query. Its partition key matches the query’s equality filter. Its clustering columns (the sort order inside a partition) match the query’s sort order. You denormalize: the same data is written to several tables. This is the opposite of relational modeling, which normalizes first.</p>', lvl: 'core' },
    { q: 'What makes a graph database faster for traversals?', a: '<p>Native graph stores like Neo4j store relationships as direct references between nodes (index-free adjacency). Each hop follows a pointer instead of an index lookup and a join. Cost grows with the part of the graph touched, not the total size.</p><p>Weak spots: whole-graph aggregates, supernodes with millions of edges, and sharding across servers.</p>', lvl: 'core' },
    { q: 'Why shouldn’t Elasticsearch be the primary database?', a: '<ul><li>No multi-document transactions.</li><li>New writes are searchable only after a refresh.</li><li>Mapping changes often need a reindex.</li><li>Older versions could lose acknowledged writes in some failures.</li></ul><p>Treat it as a derived index you can rebuild from the system of record. Feed it with Change Data Capture (CDC) or an outbox, using versioned, idempotent upserts.</p>', lvl: 'core' },
    { q: 'pgvector or a dedicated vector database?', a: '<p>pgvector keeps vectors next to your data: ACID, joins and filters in one query, one store to operate, HNSW and IVFFlat indexes. It fits most Retrieval-Augmented Generation (RAG) and recommendation workloads up to tens of millions of vectors per server, depending on dimensions and memory.</p><p>A dedicated vector database pays off for:</p><ul><li>very large collections</li><li>very high queries per second (QPS)</li><li>special features, such as built-in hybrid ranking</li></ul><p>The team must accept a second store and a sync path.</p>', lvl: 'deep' },
    { q: 'What does TimescaleDB add over plain Postgres partitioning?', a: '<ul><li>Hypertables that split into time chunks automatically.</li><li>Chunk exclusion: queries skip chunks outside the time range.</li><li><code>time_bucket</code>.</li><li>Columnar compression of old chunks.</li><li>Continuous aggregates: incrementally refreshed rollups.</li><li>Retention policies that drop whole chunks.</li></ul><p>It stays a Postgres extension, so SQL and joins still work. Compression and continuous aggregates use the Timescale License, so many managed Postgres services lack them.</p>', lvl: 'core' },
    { q: 'Where does “Postgres can do it all” stop?', a: '<ul><li>Write throughput beyond one primary (needs sharding).</li><li>Multi-region writes during partitions.</li><li>Relevance search with facets, synonyms and typo tolerance at large scale.</li><li>Billions of vectors, or very high vector-search queries per second.</li><li>Deep traversals over huge graphs.</li><li>Petabyte analytics (columnar warehouses).</li></ul>', lvl: 'core' }
  ],
  code: [
    { title: 'JSONB in JPA (Hibernate 6)', lang: 'java', code: `@Entity
public class Product {
  @Id Long id;

  @JdbcTypeCode(SqlTypes.JSON)        // Hibernate 6 maps this to jsonb on Postgres
  @Column(columnDefinition = "jsonb")
  private Map<String, Object> doc;
}

// Containment query via native SQL (uses the GIN index)
@Query(value = "select * from product where doc @> cast(:filter as jsonb)", nativeQuery = true)
List<Product> findByDoc(@Param("filter") String jsonFilter);
// findByDoc("{\\"attrs\\":{\\"color\\":\\"red\\"}}")`, note: 'Keep stable fields that you filter on often as real columns. Use JSONB for the long tail of rarely used attributes.' }
  ]
});
