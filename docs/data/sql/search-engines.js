IA.register({
  track: 'sql',
  slug: 'search-engines',
  title: 'Search engines: Elasticsearch/OpenSearch',
  tagline: 'A search engine is built on an <b>inverted index</b>: for each word, the list of documents that contain it. It ranks matches with <b>BM25</b> and stores data in Lucene <b>segments</b> that never change once written. New writes show up after about a second. The shard count is fixed when the index is created. And the index is always a <b>derived copy</b> of data that lives somewhere else.',
  tldr: {
    problem: 'Users want text search over millions of documents that tolerates typos, ranks the best match first and shows facets (counts per category). <code>LIKE \'%shoe%\'</code> reads every row and has no idea which match is best.',
    model: 'When you index a document, an <b>analyzer</b> turns its text into terms. Each term points to the documents that contain it. At query time the same analyzer runs on the query. The engine combines the matching document lists, and BM25 ranks the hits. A write becomes searchable only after the next <b>refresh</b>.',
    hook: 'Elasticsearch is a <b>read model</b>, not your database. Feed it from Postgres through change data capture (CDC) or an outbox. Make writes idempotent with id + version. Be able to rebuild it from scratch behind an alias.',
    facts: [
      { v: '1 s', l: 'default index.refresh_interval. New documents become searchable at the next refresh. If you never set it, idle indices (no search in 30 s) skip refreshes' },
      { v: '10 000', l: 'default index.max_result_window. Requests with from + size above it are rejected. Use search_after with a point-in-time instead' },
      { v: '1000', l: 'default index.mapping.total_fields.limit. Auto-adding a field for every new JSON key hits it (a mapping explosion)' }
    ]
  },
  intro: {
    what: 'A <b>search engine</b> such as Elasticsearch or OpenSearch answers “which documents best match these words?”. Both are built on the Lucene library. Instead of reading every document per query, the engine builds an <b>inverted index</b> up front: for each word, the list of documents that contain it. A query reads a few short lists, then sorts the matches by a relevance score.',
    analogy: { icon: '📚', title: 'The index at the back of a book', text: 'To find “photosynthesis” you do not read the whole book. You look it up in the index, which lists pages 12, 47 and 203. A search engine builds that index for every word of every document. It also records how often and where each word appears, so it can rank the pages.' },
    steps: [
      { t: 'Analyze the text', d: 'A tokenizer splits text into words. Filters then lowercase them, drop stop words (“the”, “a”) and reduce them to a root form, called stemming (“Running” → “run”).' },
      { t: 'Build posting lists', d: 'For each term, the engine stores the IDs of the documents that contain it (a posting list). It also stores how often the term appears in each (term frequency) and where (positions, used by phrase queries).' },
      { t: 'Query', d: 'The query goes through the same analyzer. The engine reads each term’s posting list and combines them with AND or OR.', code: 'GET products/_search\n{ "query": { "match": { "title": "red running shoes" } } }', lang: 'json' },
      { t: 'Rank', d: 'BM25 (Best Matching 25) gives each match a score. Rare terms count more. Each repeat of a term adds less than the last. Long fields score slightly lower.' },
      { t: 'Stay in sync', d: 'The real data lives in Postgres. Changes flow into the index through change data capture (CDC) or an outbox table. You can rebuild the index at any time.' }
    ],
    widget: 'search-engines-intro',
    terms: [
      ['inverted index', 'A map from each term to the list of documents that contain it (its postings).'],
      ['analyzer', 'Character filters, then one tokenizer, then token filters. Together they turn text into terms, at index time and at query time.'],
      ['BM25', 'The default relevance formula since Lucene 6.0 (Elasticsearch 5.0). It multiplies term frequency (TF, capped by saturation) by inverse document frequency (IDF, high for rare terms), adjusted for field length.'],
      ['segment', 'A mini-index on disk that never changes once written. Lucene searches all segments and merges small ones in the background.'],
      ['refresh', 'Turns the in-memory buffer into a new searchable segment (default every 1 s). It does not make data durable; a flush does.'],
      ['shard', 'One Lucene index. An Elasticsearch index is split into N primary shards, and each primary can have replica copies.']
    ]
  },
  visual: {
    title: 'From text to ranked hits',
    caption: 'Edit the documents and the query. The analyzer produces terms, and the inverted index builds a posting list per term. Matching documents light up, ranked by a simplified BM25 (k1 = 1.2, b = 0.75).'
  },
  extras: [
    { id: 'search-engines-nrt', title: 'Refresh, flush and merge', label: 'Near-real-time', caption: 'Index documents and step through what happens. <ul><li>New docs go to an in-memory buffer and the translog (a write-ahead log).</li><li>A refresh makes a segment searchable.</li><li>A flush (Lucene commit) makes segments durable.</li><li>A merge combines small segments and drops deleted docs.</li></ul>' }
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
      { label: 'Analyzer output', sql: `SELECT to_tsvector('english', 'The Runners were running quickly to the shoes') AS terms;`, note: 'The Postgres <code>english</code> config lowercases, drops stop words and stems with the Snowball stemmer. An Elasticsearch <code>english</code> analyzer does the same.' },
      { label: 'Ranked search', sql: `SELECT id, title, round(ts_rank_cd(tsv, q)::numeric, 3) AS rank\nFROM product, websearch_to_tsquery('english', 'red running shoe') q\nWHERE tsv @@ q\nORDER BY rank DESC;`, note: '<code>websearch_to_tsquery</code> ANDs the terms. Weights A (title) and B (body) act like field boosts. <code>ts_rank</code> is not BM25: it does not weigh terms by how rare they are across all documents (no IDF).' },
      { label: 'OR query', sql: `SELECT id, title, round(ts_rank(tsv, q)::numeric, 3) AS rank\nFROM product, to_tsquery('english', 'red | run | shoe') q\nWHERE tsv @@ q\nORDER BY rank DESC, id;`, note: 'Like a <code>match</code> query with the default <code>operator: or</code>. Any term matches, and documents with more matching terms rank higher.' },
      { label: 'GIN plan', sql: `SET enable_seqscan = off;\nEXPLAIN SELECT id FROM product WHERE tsv @@ to_tsquery('english', 'run & shoe');`, note: 'GIN (Generalized Inverted Index) is the Postgres inverted index. It has one entry per lexeme (normalized word), pointing to the rows that contain it.' },
      { label: 'Keyset “search_after”', sql: `WITH hits AS (\n  SELECT id, title, ts_rank(tsv, to_tsquery('english','run | shoe')) AS r FROM product\n  WHERE tsv @@ to_tsquery('english','run | shoe')),\npage1 AS (SELECT * FROM hits ORDER BY r DESC, id DESC LIMIT 2)\n-- page 2: continue after the (rank, id) of page 1's last hit\nSELECT h.* FROM hits h, (SELECT r, id FROM page1 ORDER BY r, id LIMIT 1) last\nWHERE (h.r, h.id) < (last.r, last.id)\nORDER BY h.r DESC, h.id DESC LIMIT 2;`, note: 'Page by the last sort key plus a tiebreaker, instead of a large OFFSET or <code>from</code>. Elasticsearch <code>search_after</code> works the same way.' }
    ]
  },
  gotchas: [
    { trap: 'Expecting read-your-writes from _search', code: 'PUT products/_doc/42 { "title": "red shoe" }\nGET products/_search { "query": { "match": { "title": "red" } } }   // may miss 42', lang: 'json', why: 'Indexing writes to an in-memory buffer and the translog. Search sees the document only after the next <b>refresh</b> (default 1 s). <code>GET /_doc/42</code> by id is real-time. Search is not.', fix: '<ul><li>Accept the delay and show the new item optimistically in the UI.</li><li>Or add <code>?refresh=wait_for</code> to the one write that must be visible.</li><li>Never send <code>refresh=true</code> on every write. Each one creates a tiny segment, and indexing throughput drops sharply.</li></ul>' },
    { trap: 'Choosing the primary shard count casually', why: 'Elasticsearch picks a document’s shard with <code>hash(_routing) % number_of_primary_shards</code>. So the primary count is fixed when you create the index. Too few, and shards grow huge and take long to recover. Too many, and every search fans out to many tiny shards, and the cluster state grows.', fix: '<ul><li>Aim for shards of roughly 10–50 GB.</li><li>Use <code>_split</code>/<code>_shrink</code> (with limits), or reindex into a new index behind an <b>alias</b>.</li><li>For logs, use rollover or data streams, so each new index can pick a new count.</li><li>You can change the replica count at any time.</li></ul>' },
    { trap: 'Dynamic mapping of user-supplied keys', code: '{ "attrs": { "color_8812": "red", "sku_meta_99312": "x", ... } }', lang: 'json', why: 'Every new key becomes a field in the mapping (the index schema), which lives in the cluster state. Thousands of fields slow the master node and every other node. At 1000 fields (the default limit) indexing fails. This is a <b>mapping explosion</b>.', fix: '<ul><li>Set <code>dynamic: strict</code> or <code>false</code> on open-ended objects.</li><li>Or model attributes as <code>nested</code> key/value pairs.</li><li>Or use the <code>flattened</code> field type.</li></ul>' },
    { trap: 'Deep pagination with from + size', why: 'Each shard must collect and sort <code>from + size</code> hits and send them to the coordinating node. Page 5000 at 20 per page costs 100 000 hits per shard. Above <code>index.max_result_window</code> (10 000) the request is rejected.', fix: 'Use <code>search_after</code> with a sort tiebreaker and a <b>point-in-time</b> (PIT), a frozen view of the index, so pages stay consistent. The scroll API is legacy; prefer PIT + <code>search_after</code> even for bulk export.' },
    { trap: 'Changing a field’s mapping in place', why: 'Existing segments were built with the old type and analyzer. You can add fields, but you cannot change a field’s type or analyzer on existing data.', fix: 'Create a new index with the new mapping. Fill it with <code>_reindex</code> or by replaying from the source of truth. Then swap the alias atomically. Always read and write through aliases.' },
    { trap: 'Dual writes from the application', why: '“Save to Postgres, then index to Elasticsearch” loses the update when the second call fails. Two concurrent updates can also arrive out of order, so an old version overwrites a new one.', fix: '<ul><li>Feed the index from the database: <b>CDC</b> (Debezium reading the write-ahead log, WAL) or a transactional <b>outbox</b>.</li><li>Pass the row version as an <code>external</code> version, so Elasticsearch rejects stale updates.</li><li>Reconcile on a schedule.</li></ul>' },
    { trap: 'Expecting exact counts and joins', why: '<ul><li>Past 10 000, <code>hits.total</code> is only a lower bound by default (<code>track_total_hits</code>).</li><li>Terms aggregations across shards are approximate.</li><li>There are no general joins.</li></ul>', fix: 'Copy the fields you search on into each document (denormalize). Set <code>track_total_hits: true</code> only when the exact count matters. Run exact analytics in the database or warehouse.' }
  ],
  scenarios: [
    { title: 'Indexing throughput collapses after a “fix” for stale search',
      symptom: 'After a release, bulk indexing fell from 20k docs/s to 800 docs/s. The segment count per shard jumped into the thousands, and the CPU is busy merging.',
      diagnose: '<code>GET _cat/segments</code> shows thousands of tiny segments. The client now sends <code>?refresh=true</code> on every write.',
      cause: 'A developer added <code>refresh=true</code> so a newly created item would show up in the list. Each request forced a refresh and created a tiny segment. Background merges then had to combine them all.',
      fix: '<ul><li>Remove the forced refresh.</li><li>Use <code>refresh=wait_for</code> only on the one user-facing write, or show the new item optimistically in the UI.</li><li>For backfills, set <code>refresh_interval: -1</code> and replicas to 0, then restore both.</li></ul>',
      fixCode: 'PUT products/_settings\n{ "index": { "refresh_interval": "-1", "number_of_replicas": 0 } }\n// ... bulk load ...\nPUT products/_settings\n{ "index": { "refresh_interval": "1s", "number_of_replicas": 1 } }', lang: 'json' },
    { title: 'Search shows prices from yesterday for some products',
      symptom: 'About 0.1% of products show a stale price in search results, but the correct one on the product page.',
      cause: 'The service updated Postgres, then called Elasticsearch. During a rolling cluster restart, some index calls timed out, and nobody retried them. Elsewhere, two near-simultaneous updates arrived out of order.',
      fix: 'Replace the dual write with an outbox table, written in the same transaction as the data. A relay sends outbox rows to a consumer. The consumer upserts idempotently with <code>version_type=external</code>, using the row version. A nightly job compares <code>updated_at</code> per id and fixes drift.' },
    { title: 'A cluster that will not stay green',
      symptom: 'Master nodes are slow, and cluster-state updates take seconds. Creating a new index sometimes fails.',
      diagnose: 'A daily log index has 5 primaries × 1 replica, kept 400 days: 4000 shards, most under 100 MB. Another index has 12 000 auto-mapped fields.',
      cause: 'Too many shards plus a mapping explosion. Every shard and every field costs heap memory and cluster-state size.',
      fix: '<ul><li>Move logs to data streams. Use index lifecycle management (ILM) to roll over by size (e.g. 50 GB), with fewer primaries.</li><li>Shrink and force-merge old indices.</li><li>Set <code>dynamic: false</code> on the free-form object, and move it to a <code>flattened</code> field.</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A standard analyzer (lowercase, no stemming) indexes “Running Shoes”. Which query term matches?', options: ['“running”', '“run”', '“Shoe”', '“runningshoes”'], answer: 0, explain: 'The standard analyzer splits and lowercases the text into <code>running</code> and <code>shoes</code>. Without a stemmer, “run” and “shoe” are different terms. The query “Shoe” is lowercased to “shoe”, which still does not equal “shoes”.' },
    { kind: 'concept', q: 'You index a document and immediately run <code>GET index/_doc/42</code> and a <code>match</code> search for it. What happens with default settings?', options: ['Both find it', 'GET finds it; the search may not until the next refresh', 'Neither finds it until a flush', 'The search finds it; GET may not'], answer: 1, explain: 'GET by id is real-time: it returns the latest version even before a refresh. Search sees only refreshed segments, and a refresh runs every 1 s by default.' },
    { kind: 'concept', q: 'In BM25, a term that appears in 90% of documents contributes…', options: ['A lot, because it matches often', 'Very little, because its IDF is low', 'Nothing: BM25 ignores frequent terms', 'An error unless it is a stop word'], answer: 1, explain: 'Inverse document frequency is IDF = ln(1 + (N − n + 0.5)/(n + 0.5)), where N is all documents and n those with the term. It is small when n ≈ N. Rare terms carry most of the score.' },
    { kind: 'concept', q: 'An index was created with 3 primary shards and now holds 900 GB. What is the clean way to get 12 primaries?', options: ['PUT _settings { number_of_shards: 12 }', '_split to 12 (a multiple of 3, index made read-only first), or create a new index, reindex and swap the alias', 'Increase replicas to 4', 'Restart the cluster with a new default'], answer: 1, explain: 'The primary count is fixed because routing uses hash % primaries. <code>_split</code> works only to a multiple of the current count (3 → 6, 9, 12 …), and the source must be read-only first. Reindexing behind an alias works in every case and also lets you fix mappings.' },
    { kind: 'concept', q: 'What does a refresh do that a flush does not, and vice versa?', options: ['Refresh makes new docs searchable (new segment in the filesystem cache); flush performs a Lucene commit (fsync) and trims the translog', 'They are the same thing', 'Refresh fsyncs to disk; flush makes docs searchable', 'Flush deletes old segments; refresh compresses them'], answer: 0, explain: 'Between flushes, the translog provides durability; by default it is fsynced on every request. Refresh controls visibility. Flush controls durability and translog size.' },
    { kind: 'predict', q: 'Docs: 1 “red shoe”, 2 “red red red sock”, 3 “blue shoe”. Query “red shoe” (OR). Which ranks first under BM25?', options: ['Doc 1', 'Doc 2', 'Doc 3', 'They tie'], answer: 0, explain: 'Doc 1 matches both terms. Doc 2 has “red” three times, but term frequency saturates (the k1 parameter). So it cannot beat a document that matches two terms of similar rarity.' },
    { kind: 'concept', q: 'Why do deleted documents still take disk space for a while?', options: ['Elasticsearch never deletes', 'Segments are immutable: a delete only marks the doc in a .liv bitmap; space is reclaimed when the segment is merged', 'Replicas keep copies forever', 'The translog keeps them'], answer: 1, explain: 'An update is a delete plus a new index operation. Merges rewrite segments without the deleted docs. So update-heavy indices need spare disk and I/O for merging.' },
    { kind: 'concept', q: 'Where should the canonical copy of a product’s price live?', options: ['Elasticsearch, since search reads it most', 'Postgres (system of record); Elasticsearch holds a derived copy fed by CDC/outbox', 'Both, written by the app in parallel', 'Redis'], answer: 1, explain: 'You must be able to rebuild the search index. Keep one source of truth, send changes one way, and upsert idempotently with versions.' }
  ],
  interview: [
    { q: 'Explain an inverted index and how a query uses it.', a: '<p>For each analyzed term, Lucene stores a sorted posting list of document IDs, with term frequencies and positions. A term dictionary, stored as a compact finite-state transducer (FST), finds each term quickly.</p><p>A query analyzes its text the same way and fetches the posting lists. It intersects them (AND) or unions them (OR), using skip lists to jump ahead. Positions allow phrase and proximity queries. Scoring runs only on the candidate documents.</p>', lvl: 'core' },
    { q: 'What is an analyzer and why must index-time and query-time analysis agree?', a: '<p>An analyzer runs character filters, then one tokenizer, then token filters (lowercase, stop words, stemmer, synonyms, ASCII folding). Say documents are stemmed (“running” → “run”) but the query is not. Then the query term “running” matches nothing.</p><p>Set a different <code>search_analyzer</code> only on purpose. Example: edge n-grams (word prefixes) at index time for autocomplete, plain terms at query time. Debug with the <code>_analyze</code> API.</p>', lvl: 'core' },
    { q: 'Describe BM25.', a: '<p>score = Σ over query terms of IDF(t) · tf·(k1+1) / (tf + k1·(1 − b + b·|d|/avgdl)).</p><ul><li>IDF (inverse document frequency) rewards rare terms.</li><li>k1 (default 1.2) makes term frequency (tf) saturate.</li><li>b (default 0.75) adjusts for field length, so a match in a short title counts more than one in a long body.</li></ul><p>Unlike classic TF-IDF, repeating a word cannot raise the score without limit.</p>', fu: 'Why can scores differ between shards? (Each shard computes IDF from its own documents by default. <code>dfs_query_then_fetch</code> gathers global statistics first, at extra cost.)', lvl: 'deep' },
    { q: 'What do refresh, flush and merge do?', a: '<ul><li><b>Refresh</b> (default every 1 s) writes the in-memory buffer as a new segment and opens it for search. It controls visibility.</li><li><b>Flush</b> is a Lucene commit. It fsyncs segments to disk and starts a new translog generation. It controls durability and translog size.</li><li><b>Merge</b> runs in the background. It combines small segments into bigger ones and drops deleted docs.</li></ul><p>A confirmed write is durable even before a flush. The translog is fsynced on every request (<code>index.translog.durability: request</code>).</p>', lvl: 'deep' },
    { q: 'Why is the number of primary shards fixed, and how do you change it?', a: '<p>Routing is <code>shard = hash(_routing) % number_of_primary_shards</code>. Changing the divisor would move almost every document. Options:</p><ul><li><code>_split</code> to a multiple of the current count.</li><li><code>_shrink</code> to a factor of it.</li><li>Create a new index, <code>_reindex</code> into it, then swap an alias atomically.</li></ul><p>For time-based data, rollover creates new indices, so the count can change from then on.</p>', lvl: 'core' },
    { q: 'How do primary and replica shards handle a write?', a: '<p>The coordinating node routes the doc to its primary shard. The primary validates and indexes it, then forwards it to all in-sync replicas in parallel. It confirms the write once those copies respond.</p><p>Replicas also serve searches, which adds throughput and allows failover. Each operation carries a sequence number and primary term, so a lagging replica can recover by replaying only what it missed.</p>', lvl: 'deep' },
    { q: 'How would you keep Elasticsearch in sync with Postgres?', a: '<p>Never write to both from the app (dual write). Two safe feeds:</p><ul><li>Change data capture (CDC): Debezium reads the write-ahead log (WAL) → Kafka → indexer.</li><li>A transactional outbox table, relayed to a consumer.</li></ul><p>The indexer builds a denormalized document and upserts it with <code>version_type=external</code>, using the row version. Out-of-order events then cannot overwrite newer data. Deletes become delete events. Keep a full reindex path (snapshot, then catch up from a CDC offset), and reconcile on a schedule.</p>', lvl: 'core' },
    { q: 'How do you paginate deep results?', a: '<p>from + size costs O(from + size) per shard, and <code>max_result_window</code> caps it at 10 000. Instead, use <code>search_after</code> with the last hit’s sort values and a unique tiebreaker. Run it under a <b>point-in-time</b> (PIT, Elasticsearch 7.10+), so the view stays consistent while paging. Scroll is a legacy bulk-export API; do not use it for user paging.</p>', lvl: 'core' },
    { q: 'What is a mapping explosion and how do you prevent it?', a: '<p>Dynamic mapping turns every new JSON key into a field in the cluster state. User-defined keys (attributes, labels, headers) can create tens of thousands of fields. That slows the master node and hits <code>index.mapping.total_fields.limit</code> (1000). Prevent it with <code>dynamic: strict</code> or <code>false</code>, <code>flattened</code> fields, or key/value <code>nested</code> documents.</p>', lvl: 'core' },
    { q: 'When is Postgres full-text search enough?', a: '<p><code>tsvector</code> with a GIN index gives stemming, boolean and phrase queries, weights and <code>ts_rank</code>. <code>pg_trgm</code> adds fuzzy, typo-tolerant matching. It is transactional and needs no sync.</p><p>It lacks BM25 with corpus-wide IDF, rich per-language analyzers, facets at scale, good highlighting and horizontal scale. Start in Postgres. Move when relevance tuning, facets or volume demand it. See <a href="jsonb-full-text-search.html">JSONB &amp; full-text search</a>.</p>', lvl: 'core' },
    { q: 'Elasticsearch vs OpenSearch?', a: '<p>In 2021 Elastic moved Elasticsearch from Apache 2.0 to the SSPL and Elastic License. AWS then forked Elasticsearch 7.10.2 as OpenSearch. Since 2024 the OpenSearch Software Foundation (part of the Linux Foundation) governs it. Also in 2024, Elastic added the AGPL as an open-source license option.</p><p>Both are Lucene-based and share core concepts: shards, analyzers, BM25, refresh. Their APIs differ in newer features (security, vector search, ML). Current majors: Elasticsearch 9.x and OpenSearch 3.x, both on Lucene 10. For system design see <a href="../../cb-sys-design/system-design/systems/search-engine.html">the search-engine design page</a>.</p>', lvl: 'deep' }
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
  { "add":    { "index": "products_v2", "alias": "products" } } ] }`, note: 'Applications only ever talk to the alias <code>products</code>. A reindex ends with an atomic alias swap.' },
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
