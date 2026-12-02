IA.register({
  track: 'sql',
  slug: 'search-engines',
  title: 'Search engines: Elasticsearch/OpenSearch',
  tagline: 'A search engine is an <b>inverted index</b>: analyzed terms → posting lists of documents, scored with <b>BM25</b>, stored in immutable Lucene <b>segments</b>. It is near-real-time, sharded at creation, and always a <b>derived copy</b> of data that lives somewhere else.',
  tldr: {
    problem: 'Users want typo-tolerant, relevance-ranked text search with facets over millions of documents. <code>LIKE \'%shoe%\'</code> scans every row and has no notion of “best match”.',
    model: 'At index time an <b>analyzer</b> turns text into terms; each term points to the documents that contain it. At query time the same analyzer runs on the query, posting lists are combined, and BM25 ranks the hits. Writes become searchable only after a <b>refresh</b>.',
    hook: 'Elasticsearch is a <b>read model</b>, not a database: feed it from Postgres via CDC or an outbox, make writes idempotent by id + version, and be able to rebuild it from scratch behind an alias.',
    facts: [
      { v: '1 s', l: 'default index.refresh_interval: new documents become searchable at the next refresh (only on indices searched in the last 30 s by default)' },
      { v: '10 000', l: 'default index.max_result_window: from + size beyond this is rejected; use search_after with a point-in-time' },
      { v: '1000', l: 'default index.mapping.total_fields.limit: dynamic mapping of arbitrary keys hits it (mapping explosion)' }
    ]
  },
  intro: {
    what: 'A <b>search engine</b> like Elasticsearch or OpenSearch (both built on the Lucene library) answers “which documents best match these words?”. Instead of reading every document, it builds an <b>inverted index</b> up front: for each word, the list of documents that contain it. A query looks up a few short lists instead of scanning everything, then sorts the matches by a relevance score.',
    analogy: { icon: '📚', title: 'The index at the back of a book', text: 'To find “photosynthesis” you do not read the whole book. You look it up in the index, which lists pages 12, 47 and 203. A search engine builds that index for every word of every document, and also counts how often and where each word appears so it can rank pages.' },
    steps: [
      { t: 'Analyze the text', d: 'A tokenizer splits text into words; filters lowercase them, drop stop words and stem them (“Running” → “run”).' },
      { t: 'Build posting lists', d: 'For each term, store the IDs of documents containing it, plus term frequency and positions (for phrase queries).' },
      { t: 'Query', d: 'The query text goes through the same analyzer. The engine reads each term’s posting list and combines them (AND/OR).', code: 'GET products/_search\n{ "query": { "match": { "title": "red running shoes" } } }', lang: 'json' },
      { t: 'Rank', d: 'BM25 gives each match a score: rare terms count more, repeated terms count with diminishing returns, long fields are penalised slightly.' },
      { t: 'Stay in sync', d: 'The real data lives in Postgres. Changes flow into the index through CDC or an outbox; you can rebuild the index at any time.' }
    ],
    widget: 'search-engines-intro',
    terms: [
      ['inverted index', 'Map from term → list of documents (postings) containing it.'],
      ['analyzer', 'Character filters + one tokenizer + token filters that turn text into terms, at index and query time.'],
      ['BM25', 'The default relevance formula in Lucene since 6.0 (Elasticsearch 5.0): TF with saturation × IDF, normalised by field length.'],
      ['segment', 'An immutable mini-index on disk. Lucene searches all segments and merges small ones in the background.'],
      ['refresh', 'Opens the in-memory buffer as a new searchable segment (default every 1 s). Not the same as a durable flush.'],
      ['shard', 'A single Lucene index; an Elasticsearch index is split into N primary shards, each with replicas.']
    ]
  },
  visual: {
    title: 'From text to ranked hits',
    caption: 'Edit the documents and the query. Watch the analyzer produce terms, the inverted index build posting lists, and the matching documents light up, ranked by a simplified BM25 (k1 = 1.2, b = 0.75).'
  },
  extras: [
    { id: 'search-engines-nrt', title: 'Refresh, flush and merge', label: 'Near-real-time', caption: 'Index documents and step through what happens: the in-memory buffer and translog, a refresh that makes a segment searchable, a flush (Lucene commit) for durability, and a merge that collapses small segments and purges deleted docs.' }
  ],
  playground: {
    setup: `
CREATE TABLE product (id int PRIMARY KEY, title text NOT NULL, body text,
  tsv tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', coalesce(body, '')), 'B')) STORED);
CREATE INDEX product_tsv ON product USING gin (tsv);
INSERT INTO product (id, title, body) VALUES
 (1, 'Red trail running shoe', 'Grippy sole for muddy trails. Runs true to size.'),
 (2, 'Blue road running shoe', 'Light cushioned shoe for road runners.'),
 (3, 'Red wool sock', 'Warm sock for hiking boots.'),
 (4, 'Rain jacket', 'Waterproof shell, packs into its own pocket. Great for running in rain.'),
 (5, 'Running belt', 'Holds a phone and keys while you run.');`,
    presets: [
      { label: 'Analyzer output', sql: `SELECT to_tsvector('english', 'The Runners were running quickly to the shoes') AS terms;`, note: 'Postgres’s english config lowercases, drops stop words and stems with Snowball: the same idea as an Elasticsearch <code>english</code> analyzer.' },
      { label: 'Ranked search', sql: `SELECT id, title, round(ts_rank_cd(tsv, q)::numeric, 3) AS rank\nFROM product, websearch_to_tsquery('english', 'red running shoe') q\nWHERE tsv @@ q\nORDER BY rank DESC;`, note: 'websearch_to_tsquery ANDs the terms. Weights A (title) and B (body) act like field boosts. ts_rank is not BM25: it has no IDF across the corpus.' },
      { label: 'OR query', sql: `SELECT id, title, round(ts_rank(tsv, q)::numeric, 3) AS rank\nFROM product, to_tsquery('english', 'red | run | shoe') q\nWHERE tsv @@ q\nORDER BY rank DESC, id;`, note: 'Like a <code>match</code> query with the default <code>operator: or</code>: any term matches, more matching terms rank higher.' },
      { label: 'GIN plan', sql: `SET enable_seqscan = off;\nEXPLAIN SELECT id FROM product WHERE tsv @@ to_tsquery('english', 'run & shoe');`, note: 'GIN is Postgres’s inverted index: one entry per lexeme pointing to the rows that contain it.' },
      { label: 'Keyset “search_after”', sql: `WITH hits AS (\n  SELECT id, title, ts_rank(tsv, to_tsquery('english','run | shoe')) AS r FROM product\n  WHERE tsv @@ to_tsquery('english','run | shoe')),\npage1 AS (SELECT * FROM hits ORDER BY r DESC, id DESC LIMIT 2)\n-- page 2: continue after the (rank, id) of page 1's last hit\nSELECT h.* FROM hits h, (SELECT r, id FROM page1 ORDER BY r, id LIMIT 1) last\nWHERE (h.r, h.id) < (last.r, last.id)\nORDER BY h.r DESC, h.id DESC LIMIT 2;`, note: 'Deep pagination by a sort key plus a tiebreaker: the same idea as Elasticsearch <code>search_after</code>, instead of large OFFSET / from.' }
    ]
  },
  gotchas: [
    { trap: 'Expecting read-your-writes from _search', code: 'PUT products/_doc/42 { "title": "red shoe" }\nGET products/_search { "query": { "match": { "title": "red" } } }   // may miss 42', lang: 'json', why: 'Indexing writes to an in-memory buffer and the translog. A document is visible to search only after the next <b>refresh</b> (default 1 s). <code>GET /_doc/42</code> by id is real-time; search is not.', fix: 'Accept near-real-time in the UI (optimistic display), or use <code>?refresh=wait_for</code> on the write that must be visible. Never <code>refresh=true</code> on every write: it creates tiny segments and kills indexing throughput.' },
    { trap: 'Choosing the primary shard count casually', why: 'Documents are routed by <code>hash(_routing) % number_of_primary_shards</code>, so the primary count is fixed at index creation. Too few: shards grow huge and slow to recover. Too many: every search fans out to many tiny shards and the cluster state bloats.', fix: 'Aim for shards of roughly 10–50 GB. Use <code>_split</code>/<code>_shrink</code> (with constraints) or reindex into a new index behind an <b>alias</b>. For logs, use rollover / data streams so each new index can pick a new count. Replicas can be changed any time.' },
    { trap: 'Dynamic mapping of user-supplied keys', code: '{ "attrs": { "color_8812": "red", "sku_meta_99312": "x", ... } }', lang: 'json', why: 'Every new key becomes a field in the mapping, stored in cluster state. Thousands of fields slow the master and every node; at 1000 fields (default limit) indexing fails: a <b>mapping explosion</b>.', fix: 'Set <code>dynamic: strict</code> or <code>false</code> for open-ended objects, model attributes as <code>nested</code> key/value pairs, or use the <code>flattened</code> field type.' },
    { trap: 'Deep pagination with from + size', why: 'Each shard must collect and sort <code>from + size</code> hits and send them to the coordinator. Page 5000 of 20 costs 100 000 hits per shard. Beyond <code>index.max_result_window</code> (10 000) the request is rejected.', fix: 'Use <code>search_after</code> with a sort tiebreaker and a <b>point-in-time</b> (PIT) for consistent paging. Use the scroll API only for legacy bulk export; prefer PIT + search_after.' },
    { trap: 'Changing a field’s mapping in place', why: 'Existing segments were built with the old type and analyzer. You can add fields, but you cannot change a field’s type or analyzer on existing data.', fix: 'Create a new index with the new mapping, <code>_reindex</code> (or replay from the source of truth), then atomically swap the alias. Always read and write through aliases.' },
    { trap: 'Dual writes from the application', why: '“Save to Postgres, then index to Elasticsearch” loses updates when the second call fails, and races reorder updates so an old version overwrites a new one.', fix: 'Feed the index from the database: <b>CDC</b> (Debezium reading the WAL) or a transactional <b>outbox</b>. Use the row version as an <code>external</code> version so stale updates are rejected. Reconcile periodically.' },
    { trap: 'Expecting exact counts and joins', why: '<code>hits.total</code> is a lower bound past 10 000 by default (<code>track_total_hits</code>); terms aggregations across shards are approximate; there are no general joins.', fix: 'Denormalize what you search on into each document. Set <code>track_total_hits: true</code> only when the exact count matters. Run exact analytics in the database or warehouse.' }
  ],
  scenarios: [
    { title: 'Indexing throughput collapses after a “fix” for stale search',
      symptom: 'After a release, bulk indexing went from 20k docs/s to 800 docs/s and segment count per shard exploded. CPU is busy merging.',
      diagnose: '<code>GET _cat/segments</code> shows thousands of tiny segments; the client now sends <code>?refresh=true</code> on every write.',
      cause: 'A developer added <code>refresh=true</code> so that a newly created item would show in the list. Each request forced a refresh, creating a tiny segment that merges then had to clean up.',
      fix: 'Remove forced refresh; use <code>refresh=wait_for</code> only on the single user-facing write, or show the new item optimistically in the UI. For backfills, set <code>refresh_interval: -1</code> and replicas to 0, then restore.',
      fixCode: 'PUT products/_settings\n{ "index": { "refresh_interval": "-1", "number_of_replicas": 0 } }\n// ... bulk load ...\nPUT products/_settings\n{ "index": { "refresh_interval": "1s", "number_of_replicas": 1 } }', lang: 'json' },
    { title: 'Search shows prices from yesterday for some products',
      symptom: 'About 0.1% of products show a stale price in search results but the correct one on the product page.',
      cause: 'The service updated Postgres and then called Elasticsearch. During a rolling cluster restart some index calls timed out and were not retried. Elsewhere, two near-simultaneous updates arrived out of order.',
      fix: 'Replace dual writes with an outbox table written in the same transaction, relayed to a consumer that does idempotent upserts with <code>version_type=external</code> (row version). Add a nightly reconciliation comparing <code>updated_at</code> per id.' },
    { title: 'A cluster that will not stay green',
      symptom: 'Master nodes are slow, cluster-state updates take seconds, and new indices sometimes fail to create.',
      diagnose: 'One daily log index has 5 primaries × 1 replica, kept 400 days: 4000 shards, most under 100 MB. Another index has 12 000 dynamically mapped fields.',
      cause: 'Over-sharding plus a mapping explosion: every shard and field costs heap and cluster-state size.',
      fix: 'Move logs to data streams with ILM rollover by size (e.g. 50 GB) and fewer primaries; shrink/force-merge old indices; set <code>dynamic: false</code> on the free-form object and move it to a <code>flattened</code> field.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A standard analyzer (lowercase, no stemming) indexes “Running Shoes”. Which query term matches?', options: ['“running”', '“run”', '“Shoe”', '“runningshoes”'], answer: 0, explain: 'The standard analyzer tokenizes and lowercases: <code>running</code>, <code>shoes</code>. Without a stemmer, “run” and “shoe” are different terms. “Shoe” would be lowercased to “shoe”, which still does not equal “shoes”.' },
    { kind: 'concept', q: 'You index a document and immediately run <code>GET index/_doc/42</code> and a <code>match</code> search for it. What happens with default settings?', options: ['Both find it', 'GET finds it; the search may not until the next refresh', 'Neither finds it until a flush', 'The search finds it; GET may not'], answer: 1, explain: 'Realtime GET reads from the translog/forces a refresh of that doc; search sees only refreshed segments (default every 1 s).' },
    { kind: 'concept', q: 'In BM25, a term that appears in 90% of documents contributes…', options: ['A lot, because it matches often', 'Very little, because its IDF is low', 'Nothing: BM25 ignores frequent terms', 'An error unless it is a stop word'], answer: 1, explain: 'IDF = ln(1 + (N − n + 0.5)/(n + 0.5)) is small when n ≈ N. Rare terms carry most of the score.' },
    { kind: 'concept', q: 'An index was created with 3 primary shards and now holds 900 GB. What is the clean way to get 12 primaries?', options: ['PUT _settings { number_of_shards: 12 }', '_split to 12 (a multiple of 3, index made read-only first), or create a new index, reindex and swap the alias', 'Increase replicas to 4', 'Restart the cluster with a new default'], answer: 1, explain: 'Primary count is fixed because routing is hash % primaries. <code>_split</code> works only to a multiple of the current count (3 → 6, 9, 12 …) and needs a read-only source; reindex behind an alias is the general answer and also lets you fix mappings.' },
    { kind: 'concept', q: 'What does a refresh do that a flush does not, and vice versa?', options: ['Refresh makes new docs searchable (new segment in the filesystem cache); flush performs a Lucene commit (fsync) and trims the translog', 'They are the same thing', 'Refresh fsyncs to disk; flush makes docs searchable', 'Flush deletes old segments; refresh compresses them'], answer: 0, explain: 'Durability between flushes comes from the translog (fsynced per request by default). Refresh is about visibility, flush about durability and translog size.' },
    { kind: 'predict', q: 'Docs: 1 “red shoe”, 2 “red red red sock”, 3 “blue shoe”. Query “red shoe” (OR). Which ranks first under BM25?', options: ['Doc 1', 'Doc 2', 'Doc 3', 'They tie'], answer: 0, explain: 'Doc 1 matches both terms. Doc 2 has “red” three times, but TF saturates (k1) so it cannot beat a document matching two terms of similar IDF.' },
    { kind: 'concept', q: 'Why do deleted documents still take disk space for a while?', options: ['Elasticsearch never deletes', 'Segments are immutable: a delete only marks the doc in a .liv bitmap; space is reclaimed when the segment is merged', 'Replicas keep copies forever', 'The translog keeps them'], answer: 1, explain: 'Updates are delete + reindex. Merges rewrite segments without deleted docs; that is why update-heavy indices need merge headroom.' },
    { kind: 'concept', q: 'Where should the canonical copy of a product’s price live?', options: ['Elasticsearch, since search reads it most', 'Postgres (system of record); Elasticsearch holds a derived copy fed by CDC/outbox', 'Both, written by the app in parallel', 'Redis'], answer: 1, explain: 'The search index must be rebuildable. One writer of truth, one-way propagation, idempotent versioned upserts.' }
  ],
  interview: [
    { q: 'Explain an inverted index and how a query uses it.', a: '<p>For each analyzed term, Lucene stores a sorted posting list of document IDs, with term frequencies and positions, plus a term dictionary (an FST) to find the term quickly. A query analyzes its text the same way, fetches posting lists, and intersects (AND) or unions (OR) them using skip lists; positions enable phrase and proximity queries. Scoring runs only on candidate docs.</p>', lvl: 'core' },
    { q: 'What is an analyzer and why must index-time and query-time analysis agree?', a: '<p>An analyzer is char filters → one tokenizer → token filters (lowercase, stop, stemmer, synonyms, ASCII folding). If documents are stemmed (“running” → “run”) but the query is not, the query term “running” matches nothing. Use <code>search_analyzer</code> only deliberately (e.g. edge-ngrams at index time for autocomplete, plain at query time). Use the <code>_analyze</code> API to debug.</p>', lvl: 'core' },
    { q: 'Describe BM25.', a: '<p>score = Σ over query terms of IDF(t) · tf·(k1+1) / (tf + k1·(1 − b + b·|d|/avgdl)). IDF rewards rare terms; k1 (default 1.2) makes term frequency saturate; b (0.75) normalizes by field length so a match in a short title counts more than in a long body. Unlike classic TF-IDF, repeating a word cannot increase the score without bound.</p>', fu: 'Why can scores differ between shards? (IDF is computed per shard by default; <code>dfs_query_then_fetch</code> computes global stats at extra cost.)', lvl: 'deep' },
    { q: 'What do refresh, flush and merge do?', a: '<ul><li><b>Refresh</b> (default 1 s): writes the in-memory buffer as a new segment and opens it for search. Visibility.</li><li><b>Flush</b>: Lucene commit, fsyncs segments, starts a new translog generation. Durability and translog size.</li><li><b>Merge</b>: background merging of small segments into bigger ones, dropping deleted docs.</li></ul><p>Acknowledged writes are durable before a flush because the translog is fsynced per request (<code>index.translog.durability: request</code>).</p>', lvl: 'deep' },
    { q: 'Why is the number of primary shards fixed, and how do you change it?', a: '<p>Routing is <code>shard = hash(_routing) % number_of_primary_shards</code>; changing the divisor would move almost every document. Options: <code>_split</code> to a multiple, <code>_shrink</code> to a factor, or create a new index and <code>_reindex</code>, then swap an alias atomically. For time-based data, rollover creates new indices so the count can change going forward.</p>', lvl: 'core' },
    { q: 'How do primary and replica shards handle a write?', a: '<p>The coordinating node routes the doc to the primary shard, which validates and indexes it, then forwards to in-sync replicas in parallel; it acknowledges after the in-sync copies respond. Replicas serve reads too, adding search throughput and failover. Sequence numbers and primary terms let replicas recover by replaying missed operations.</p>', lvl: 'deep' },
    { q: 'How would you keep Elasticsearch in sync with Postgres?', a: '<p>Never dual-write from the app. Options: Debezium CDC from the WAL → Kafka → indexer; or a transactional outbox table relayed to a consumer. The indexer builds a denormalized document and upserts it with <code>version_type=external</code> using the row version so out-of-order events cannot regress data. Deletes become delete events. Keep a full reindex path (snapshot + catch-up from a CDC offset) and reconcile periodically.</p>', lvl: 'core' },
    { q: 'How do you paginate deep results?', a: '<p>from+size costs O(from+size) per shard and is capped by <code>max_result_window</code> (10 000). Use <code>search_after</code> with the last hit’s sort values and a unique tiebreaker, under a <b>point-in-time</b> (ES 7.10+) so the view is consistent while paging. Scroll is for bulk export and is discouraged for user paging.</p>', lvl: 'core' },
    { q: 'What is a mapping explosion and how do you prevent it?', a: '<p>Dynamic mapping turns every new JSON key into a field in the cluster state. User-defined keys (attributes, labels, headers) can create tens of thousands of fields, slowing the master and hitting <code>index.mapping.total_fields.limit</code> (1000). Prevent with <code>dynamic: strict/false</code>, <code>flattened</code> fields, or key/value <code>nested</code> documents.</p>', lvl: 'core' },
    { q: 'When is Postgres full-text search enough?', a: '<p><code>tsvector</code> + GIN gives stemming, boolean and phrase queries, weights and <code>ts_rank</code>; <code>pg_trgm</code> adds fuzzy/typo matching. It is transactional and needs no sync. It lacks BM25 with corpus IDF, rich analyzers per language, faceting at scale, highlighting quality, and horizontal scale. Start in Postgres; move when relevance tuning, facets or volume demand it. See <a href="jsonb-full-text-search.html">JSONB &amp; full-text search</a>.</p>', lvl: 'core' },
    { q: 'Elasticsearch vs OpenSearch?', a: '<p>OpenSearch is the AWS-led fork of Elasticsearch 7.10.2 (2021) after Elastic’s licence change; both are Lucene-based and share core concepts (shards, analyzers, BM25, refresh). APIs have diverged in newer features (security, vector search, ML). Elasticsearch added an AGPL option in 2024. For system design see <a href="../../cb-sys-design/system-design/systems/search-engine.html">the search-engine design page</a>.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Index with mapping + alias', lang: 'json', code: `PUT products_v2
{
  "settings": {
    "number_of_shards": 3, "number_of_replicas": 1,
    "refresh_interval": "1s",
    "analysis": { "analyzer": { "en": { "type": "standard", "stopwords": "_english_" } } }
  },
  "mappings": {
    "dynamic": "strict",
    "properties": {
      "id":      { "type": "keyword" },
      "title":   { "type": "text", "analyzer": "english", "fields": { "raw": { "type": "keyword" } } },
      "price":   { "type": "scaled_float", "scaling_factor": 100 },
      "attrs":   { "type": "flattened" },
      "version": { "type": "long" }
    }
  }
}

POST _aliases
{ "actions": [
  { "remove": { "index": "products_v1", "alias": "products" } },
  { "add":    { "index": "products_v2", "alias": "products" } } ] }`, note: 'Applications only ever talk to the alias <code>products</code>; reindexing is an atomic alias swap.' },
    { title: 'search_after + PIT', lang: 'json', code: `POST products/_pit?keep_alive=1m

GET _search
{
  "size": 20,
  "pit": { "id": "<pit id>", "keep_alive": "1m" },
  "query": { "match": { "title": "red running shoe" } },
  "sort": [ { "_score": "desc" }, { "id": "asc" } ],
  "search_after": [ 7.42, "p-1932" ]
}` },
    { title: 'Outbox consumer (Java)', lang: 'java', code: `// Consumes ProductChanged events (from an outbox or Debezium) and upserts idempotently.
void handle(ProductChanged e) throws IOException {
  if (e.deleted()) {
    es.delete(d -> d.index("products").id(e.id())
        .versionType(VersionType.External).version(e.version()));
    return;
  }
  ProductDoc doc = assemble(e.id());           // denormalize from Postgres
  es.index(i -> i.index("products").id(e.id())
      .versionType(VersionType.External)        // reject stale, out-of-order updates
      .version(e.version())
      .document(doc));
}
// A 409 version_conflict means a newer version is already indexed: safe to ignore.` },
    { title: 'Postgres equivalent', lang: 'sql', code: `ALTER TABLE product ADD COLUMN tsv tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('english', title), 'A') ||
  setweight(to_tsvector('english', coalesce(body, '')), 'B')) STORED;
CREATE INDEX ON product USING gin (tsv);

SELECT id, title, ts_rank_cd(tsv, q) AS rank
FROM product, websearch_to_tsquery('english', 'red running shoe') q
WHERE tsv @@ q
ORDER BY rank DESC
LIMIT 20;` }
  ]
});
