IA.register({
  track: 'sql',
  slug: 'jsonb-full-text-search',
  title: 'JSONB & full-text search',
  tagline: 'Two features that let Postgres stand in for a document store and a search engine. Both run on the same index type, <b>GIN</b>, and both stop working well at a point you can predict.',
  tldr: {
    problem: 'Some data has no fixed shape (attributes, payloads, settings), and users want to search text by words, not by <code>LIKE \'%…%\'</code>. Adding MongoDB and Elasticsearch for that doubles the systems you run.',
    model: '<b>jsonb</b> is a parsed binary tree you can query with operators. <b>tsvector</b> is a sorted list of normalized words. A <b>GIN</b> index turns either into “item → rows containing it”. The index helps only for the operators its class supports: <code>@&gt;</code> yes, <code>-&gt;&gt; … =</code> no.',
    hook: '“We indexed the JSONB column with GIN and the query is still a sequential scan.” The query used <code>attrs-&gt;&gt;\'brand\' = \'Acme\'</code>. GIN answers <code>attrs @&gt; \'{"brand":"Acme"}\'</code>.',
    facts: [
      { v: '@>', l: 'containment: the one JSONB operator both GIN operator classes support' },
      { v: 'PG12+', l: 'generated columns and SQL/JSON path. A stored <code>tsvector</code> column replaces the old trigger' },
      { v: 'no IDF', l: '<code>ts_rank</code> scores from term frequency, positions and weights. It does not use corpus-wide statistics' }
    ]
  },
  intro: {
    what: '<b>JSONB</b> lets a column hold a whole JSON document and still be queried and indexed. <b>Full-text search</b> turns text into normalized words (“Running” → <code>run</code>) so a search for “run” finds it. They look unrelated, but they share the same machinery: a GIN index that maps each small piece (a key, a value, a word) to the rows that contain it.',
    analogy: { icon: '📇', title: 'The index at the back of a book', text: 'A book’s index lists each term with the pages it appears on. To find pages about both “vacuum” and “bloat”, you look up both terms and keep the page numbers that appear in both lists. GIN is that index: terms are JSON keys and values, or word stems, and pages are rows.' },
    steps: [
      { t: 'Store a document', d: 'Use <code>jsonb</code>, not <code>json</code>, unless you only store and return the text unchanged.', code: "CREATE TABLE products (\n  id int PRIMARY KEY,\n  name text NOT NULL,\n  attrs jsonb NOT NULL\n);" },
      { t: 'Read from it', d: '<code>-&gt;</code> returns jsonb, <code>-&gt;&gt;</code> returns text, <code>@&gt;</code> asks “does it contain this?”.', code: "SELECT name, attrs->>'color' AS color\nFROM products\nWHERE attrs @> '{\"brand\": \"Acme\"}';" },
      { t: 'Index it', d: 'A GIN index serves containment. A B-tree on an expression serves equality and ranges on one key.', code: "CREATE INDEX products_attrs_gin ON products USING gin (attrs jsonb_path_ops);\nCREATE INDEX products_brand_idx ON products ((attrs->>'brand'));" },
      { t: 'Search text by words', d: 'Keep a <code>tsvector</code> next to the text and index it. <code>@@</code> matches it against a query.', code: "ALTER TABLE articles ADD COLUMN tsv tsvector\n  GENERATED ALWAYS AS (to_tsvector('english', title || ' ' || body)) STORED;\nCREATE INDEX articles_tsv_gin ON articles USING gin (tsv);\nSELECT title FROM articles\nWHERE tsv @@ websearch_to_tsquery('english', 'gin index');" }
    ],
    terms: [
      ['jsonb', 'JSON stored in a decomposed binary form: no duplicate keys, no key order, fast access, indexable.'],
      ['containment (@>)', 'True when the left document includes the structure and values of the right one.'],
      ['GIN', 'Generalized inverted index: each item (key, value, lexeme) maps to the rows that contain it.'],
      ['tsvector', 'A document reduced to sorted lexemes with positions: <code>\'fox\':2 \'run\':4</code>.'],
      ['tsquery', 'A search expression over lexemes with <code>&amp;</code>, <code>|</code>, <code>!</code> and <code>&lt;-&gt;</code> (followed by).'],
      ['lexeme', 'A normalized word: lower-cased, stemmed, stop words removed, according to a text search configuration.']
    ]
  },
  visual: {
    title: 'What a GIN index stores, and how a query uses it',
    caption: 'Step through <b>jsonb_ops</b>, then <b>jsonb_path_ops</b>, and watch what happens to row 4. Then switch to <b>tsvector</b> and see why “runner” does not match “running”.'
  },
  playground: {
    setup: `
CREATE TABLE products (id int PRIMARY KEY, name text NOT NULL, attrs jsonb NOT NULL);
INSERT INTO products VALUES
 (1, 'Trail shoe',  '{"brand":"Acme","color":"red","sizes":[41,42,43],"specs":{"weight":280,"waterproof":true}}'),
 (2, 'Road shoe',   '{"brand":"Acme","color":"blue","sizes":[42,44],"specs":{"weight":210}}'),
 (3, 'Rain jacket', '{"brand":"Borealis","color":"red","tags":["outdoor","rain"],"specs":{"waterproof":true}}'),
 (4, 'Wool socks',  '{"brand":"Borealis","color":null,"tags":["outdoor"]}');
INSERT INTO products
SELECT g, 'item ' || g,
       jsonb_build_object('brand', 'b' || (g % 50), 'color', (ARRAY['red','blue','green'])[1 + g % 3], 'stock', g % 100)
FROM generate_series(5, 20000) g;
ANALYZE products;
CREATE TABLE articles (
  id int PRIMARY KEY, title text NOT NULL, body text NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', body), 'B')) STORED);
INSERT INTO articles (id, title, body) VALUES
 (1, 'Tuning autovacuum for busy tables', 'Autovacuum removes dead tuples. Tune the scale factor on large tables so vacuum runs before bloat builds up.'),
 (2, 'Understanding GIN indexes', 'A GIN index maps each key to the rows that contain it. It powers JSONB containment and full text search.'),
 (3, 'Full text search basics', 'Postgres search uses tsvector and tsquery. Index the tsvector with GIN and rank results with ts_rank.'),
 (4, 'Connection pooling with PgBouncer', 'Transaction pooling lets many clients share a few server connections. Session features need care.'),
 (5, 'Search engines compared', 'When relevance tuning, typo tolerance and facets matter, a dedicated search engine can beat database search.');
CREATE INDEX articles_tsv_gin ON articles USING gin (tsv);`,
    presets: [
      { label: 'json vs jsonb', sql: `SELECT '{"b": 1,   "a": 2, "a": 3}'::json::text  AS as_json,\n       '{"b": 1,   "a": 2, "a": 3}'::jsonb::text AS as_jsonb;\nSELECT pg_typeof('{"a":1}'::jsonb -> 'a')  AS arrow,\n       pg_typeof('{"a":1}'::jsonb ->> 'a') AS arrow_text;`, note: '<code>json</code> keeps the text as typed: whitespace, key order and duplicate keys. <code>jsonb</code> parses it: the last duplicate wins and keys are reordered. Only jsonb has containment and GIN operator classes.' },
      { label: '-> vs ->> and the two NULLs', sql: `SELECT id,\n       attrs -> 'color'           AS as_jsonb,\n       attrs ->> 'color'          AS as_text,\n       attrs -> 'color' IS NULL   AS arrow_is_null,\n       attrs ->> 'color' IS NULL  AS text_is_null,\n       attrs #>> '{specs,weight}' AS weight\nFROM products WHERE id <= 4 ORDER BY id;`, note: 'Row 4 has <code>"color": null</code>: a JSON null, which is a value. <code>-&gt;</code> returns it as jsonb (not SQL NULL); <code>-&gt;&gt;</code> turns it into SQL NULL. Row 3 has no weight: a missing key gives SQL NULL either way.' },
      { label: 'Containment and existence', sql: `SELECT id, name FROM products WHERE attrs @> '{"specs": {"waterproof": true}}';\nSELECT id, name FROM products WHERE attrs @> '{"sizes": [42]}';\nSELECT id, name FROM products WHERE attrs ? 'tags' AND id <= 4;`, note: '<code>@&gt;</code> matches nested structure, and an array contains another if all its elements are present (order and duplicates ignored). <code>?</code> tests for a top-level key.' },
      { label: 'Which queries use the GIN index?', sql: `CREATE INDEX IF NOT EXISTS products_attrs_gin ON products USING gin (attrs);\nEXPLAIN SELECT * FROM products WHERE attrs @> '{"brand": "Acme"}';\nEXPLAIN SELECT * FROM products WHERE attrs ->> 'brand' = 'Acme';\nCREATE INDEX IF NOT EXISTS products_brand_idx ON products ((attrs ->> 'brand'));\nANALYZE products;\nEXPLAIN SELECT * FROM products WHERE attrs ->> 'brand' = 'Acme';`, note: 'First plan: Bitmap Index Scan on the GIN index. Second: Seq Scan, because <code>-&gt;&gt; … =</code> is not a GIN operator. Third: the expression B-tree is used, and ANALYZE now also has statistics for that expression.' },
      { label: 'jsonb_ops vs jsonb_path_ops: size', sql: `CREATE INDEX IF NOT EXISTS gin_default ON products USING gin (attrs);\nCREATE INDEX IF NOT EXISTS gin_path ON products USING gin (attrs jsonb_path_ops);\nSELECT relname, pg_size_pretty(pg_relation_size(oid)) AS size\nFROM pg_class WHERE relname IN ('gin_default', 'gin_path') ORDER BY relname;`, note: '<code>jsonb_path_ops</code> stores one hash per value instead of separate items for keys and values. It supports <code>@&gt;</code>, <code>@?</code> and <code>@@</code>, but not <code>?</code>, <code>?|</code>, <code>?&amp;</code>.' },
      { label: 'Updating inside a document', sql: `UPDATE products SET attrs = jsonb_set(attrs, '{specs,weight}', '295') WHERE id = 1;\nUPDATE products SET attrs = attrs || '{"color": "black", "sale": true}' WHERE id = 2;\nUPDATE products SET attrs = attrs - 'tags' #- '{specs,waterproof}' WHERE id = 3;\nSELECT id, attrs::text FROM products WHERE id <= 3 ORDER BY id;`, note: 'There is no in-place edit: each UPDATE writes a complete new row version with the whole document, however small the change.' },
      { label: 'Text → lexemes', sql: `SELECT to_tsvector('english', 'The foxes were running quickly')::text AS english,\n       to_tsvector('simple',  'The foxes were running quickly')::text AS simple;\nSELECT to_tsquery('english', 'running & !cats')::text AS tsquery,\n       websearch_to_tsquery('english', '"full text" search -mysql')::text AS websearch;`, note: 'The <code>english</code> configuration removes stop words and stems. <code>simple</code> only lower-cases. <code>websearch_to_tsquery</code> (PG11+) accepts what users type and never raises a syntax error.' },
      { label: 'Match, rank, highlight', sql: `SELECT id, title,\n       round(ts_rank(tsv, q)::numeric, 3) AS rank,\n       ts_headline('english', body, q, 'MaxWords=12, MinWords=6') AS snippet\nFROM articles, websearch_to_tsquery('english', 'search index') AS q\nWHERE tsv @@ q\nORDER BY rank DESC;`, note: 'Title lexemes carry weight A and body lexemes weight B, so title matches rank higher. <code>ts_headline</code> re-parses the original text, so call it only for the rows you display.' },
      { label: 'GIN on the tsvector column', sql: `SET enable_seqscan = off;   -- 5 rows: the planner would rightly prefer a seq scan\nEXPLAIN SELECT title FROM articles WHERE tsv @@ to_tsquery('english', 'pool:* & connection');\nSELECT title FROM articles WHERE tsv @@ to_tsquery('english', 'pool:* & connection');\nSELECT title FROM articles WHERE tsv @@ phraseto_tsquery('english', 'full text search');`, note: '<code>pool:*</code> is a prefix match. <code>phraseto_tsquery</code> requires the words next to each other, in order (<code>&lt;-&gt;</code>).' }
    ]
  },
  gotchas: [
    { trap: 'A GIN index that the query cannot use', code: `CREATE INDEX ON products USING gin (attrs);\n-- seq scan\nSELECT * FROM products WHERE attrs ->> 'brand' = 'Acme';\n-- index scan\nSELECT * FROM products WHERE attrs @> '{"brand": "Acme"}';`, why: 'GIN on jsonb supports <code>@&gt;</code>, the jsonpath operators <code>@?</code> / <code>@@</code>, and (default class only) <code>?</code>, <code>?|</code>, <code>?&amp;</code>. Extracting a value and comparing it is not one of them.', fix: 'Rewrite to containment, or add a B-tree expression index on <code>(attrs-&gt;&gt;\'brand\')</code>. The query must repeat the indexed expression exactly. See <a href="index-not-used.html">Why isn’t my index used?</a>' },
    { trap: 'Comparing numbers as text', code: `SELECT '{"qty": "10"}'::jsonb ->> 'qty' > '9';          -- false\nSELECT ('{"qty": 10}'::jsonb ->> 'qty')::int > 9;       -- true`, why: '<code>-&gt;&gt;</code> always returns text, so <code>&gt;</code> compares strings: "10" sorts before "9".', fix: 'Cast: <code>(attrs-&gt;&gt;\'qty\')::int</code>, and index that same cast expression. A value that is not numeric then raises an error, which is one more reason to promote such keys to real columns.' },
    { trap: 'The <code>?</code> operator in JDBC', code: `// pgJDBC reads ? as a parameter placeholder\njdbc.query("SELECT id FROM products WHERE attrs ? 'tags'", …);      // fails\njdbc.query("SELECT id FROM products WHERE attrs ?? 'tags'", …);     // escaped`, lang: 'java', why: 'In a JDBC statement, <code>?</code> marks a bind parameter. The JSONB operators <code>?</code>, <code>?|</code> and <code>?&amp;</code> collide with it.', fix: 'Write <code>??</code> in pgJDBC, call the underlying function (<code>jsonb_exists(attrs, \'tags\')</code>, which cannot use the GIN index), or express it as containment or jsonpath.' },
    { trap: 'Estimates inside JSONB are guesses', why: 'ANALYZE collects statistics per column, not per key. The planner has no histogram for <code>attrs-&gt;&gt;\'brand\'</code>, so row estimates for conditions inside a document are often far off, and a bad estimate can pick a nested loop over a huge intermediate result. See <a href="statistics.html">Statistics & bad estimates</a>.', fix: 'An expression index gives the planner statistics on that expression. For keys you filter and join on all the time, a real (or generated) column is better.' },
    { trap: 'Big documents, small updates', why: 'Changing one key writes a new row version containing the whole document. Values over roughly 2 kB are compressed and moved to TOAST, and reading a single key means fetching and decompressing all of it. See <a href="heap-pages-toast.html">Heap pages & TOAST</a>.', fix: 'Keep hot, frequently updated fields (counters, status, timestamps) in normal columns. Keep the JSONB for the cold, variable part.' },
    { trap: 'to_tsvector without a configuration', code: `-- rejected in a generated column or index: not immutable\nto_tsvector(title)\n-- fine\nto_tsvector('english', title)`, why: 'The one-argument form reads <code>default_text_search_config</code> at run time, so it is not immutable. It also means the index and the query may use different stemmers on different sessions, and then nothing matches.', fix: 'Always pass the configuration, in the column definition <b>and</b> in the query. In PG18+, write <code>STORED</code> explicitly: that release added virtual generated columns and made them the default.' },
    { trap: 'Ranking a very common word', why: 'The GIN index finds matching rows quickly, but <code>ts_rank</code> needs each row’s tsvector. Sorting 800,000 matches by rank means reading 800,000 rows to return 20.', fix: 'Narrow first (tenant, date, category), cap the candidate set, or accept that relevance-ranked search over a large corpus is where a search engine earns its keep.' }
  ],
  scenarios: [
    { title: '“Flexible attributes” turned every product filter into a seq scan',
      symptom: 'The catalogue page filters by brand and colour. At 50,000 products it was fine. At 6 million, p95 is 4 seconds and the database CPU is saturated.',
      diagnose: `EXPLAIN (ANALYZE, BUFFERS)\nSELECT id, name FROM products\nWHERE attrs ->> 'brand' = 'Acme' AND attrs ->> 'color' = 'red'\nLIMIT 50;\n-- Seq Scan on products … Rows Removed by Filter: 5.9M`,
      cause: 'There was a GIN index on <code>attrs</code>, but the ORM generated <code>-&gt;&gt; … =</code> predicates, which GIN does not support. Every request parsed millions of documents.',
      fix: 'Brand and colour are present on every product and filtered constantly: promote them. A stored generated column keeps the JSON as the source of truth while giving a typed, indexable column with statistics.',
      fixCode: `ALTER TABLE products\n  ADD COLUMN brand text GENERATED ALWAYS AS (attrs ->> 'brand') STORED,\n  ADD COLUMN color text GENERATED ALWAYS AS (attrs ->> 'color') STORED;   -- rewrites the table: plan it\nCREATE INDEX CONCURRENTLY products_brand_color_idx ON products (brand, color);\n-- the rare, long-tail attributes keep using containment\nCREATE INDEX CONCURRENTLY products_attrs_gin ON products USING gin (attrs jsonb_path_ops);` },
    { title: 'Search box built on ILIKE',
      symptom: '<code>WHERE body ILIKE \'%refund policy%\'</code> takes 9 seconds on 3 million support articles, finds “refund policy” but not “refunds” or “policy on refunds”, and returns results in no useful order.',
      diagnose: `EXPLAIN ANALYZE SELECT id FROM articles WHERE body ILIKE '%refund policy%';\n-- Seq Scan: a leading wildcard cannot use a B-tree`,
      cause: 'Substring matching is not word search. It has no stemming, no word boundaries, no ranking, and with a leading <code>%</code> no ordinary index.',
      fix: 'Add a stored tsvector with weights, a GIN index, and query with <code>websearch_to_tsquery</code>. For typo tolerance or substring matching on short fields (names, SKUs), add a <code>pg_trgm</code> GIN index next to it.',
      fixCode: `ALTER TABLE articles ADD COLUMN tsv tsvector GENERATED ALWAYS AS (\n  setweight(to_tsvector('english', coalesce(title, '')), 'A') ||\n  setweight(to_tsvector('english', coalesce(body,  '')), 'B')) STORED;\nCREATE INDEX CONCURRENTLY articles_tsv_gin ON articles USING gin (tsv);\n\nSELECT id, title, ts_rank(tsv, q) AS rank\nFROM articles, websearch_to_tsquery('english', $1) AS q\nWHERE tsv @@ q\nORDER BY rank DESC\nLIMIT 20;` },
    { title: 'Insert latency spikes every few minutes on an event table',
      symptom: 'Inserts into a table with a GIN index on a JSONB payload take 1 ms, except that every few minutes one insert takes over a second.',
      diagnose: `SELECT relname, reloptions FROM pg_class WHERE relname = 'events_payload_gin';\nSHOW gin_pending_list_limit;   -- 4MB by default`,
      cause: 'GIN <code>fastupdate</code> (on by default) appends new entries to a pending list instead of updating the index tree for each one. When the list reaches <code>gin_pending_list_limit</code>, the unlucky inserting backend merges the whole list into the index.',
      fix: 'Let autovacuum flush the list before it fills (a lower <code>autovacuum_vacuum_insert_scale_factor</code> on that table), reduce the limit for smaller, more frequent merges, or turn <code>fastupdate</code> off and pay a steady, higher cost per insert. Also ask whether the whole payload needs a GIN index at all.',
      fixCode: `ALTER INDEX events_payload_gin SET (fastupdate = off);\n-- or keep it and make the merges smaller\nALTER INDEX events_payload_gin SET (gin_pending_list_limit = 1024);   -- kB` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does jsonb do with duplicate keys?', code: `SELECT '{"a": 1, "b": 2, "a": 3}'::jsonb::text AS doc;`, options: ['{"a": 1, "b": 2, "a": 3}', '{"a": 3, "b": 2}', '{"a": 1, "b": 2}', 'Error: duplicate key "a"'], answer: 1, explain: '<code>jsonb</code> keeps one value per key and <b>the last one wins</b>. The <code>json</code> type would return the text unchanged, duplicates included.' },
    { kind: 'predict', q: 'True or false?', code: `SELECT '{"qty": "10"}'::jsonb ->> 'qty' > '9' AS r;`, options: ['true', 'false', 'NULL', 'Error: operator does not exist'], answer: 1, explain: '<code>-&gt;&gt;</code> returns <b>text</b>, so this is a string comparison, and "10" sorts before "9". Cast to a number before comparing.' },
    { kind: 'predict', q: 'A JSON null is not an SQL NULL. What are the two columns?', code: `SELECT '{"a": null}'::jsonb ->  'a' IS NULL AS arrow,\n       '{"a": null}'::jsonb ->> 'a' IS NULL AS arrow_text;`, options: ['true, true', 'false, true', 'false, false', 'true, false'], answer: 1, explain: '<code>-&gt;</code> returns the jsonb value <code>null</code>, which is a real value: <b>false</b>. <code>-&gt;&gt;</code> converts a JSON null to SQL NULL: <b>true</b>. To tell “missing key” from “null value”, use <code>?</code> or <code>jsonb_typeof</code>.' },
    { kind: 'predict', q: 'Does the document contain the pattern?', code: `SELECT '{"tags": ["a", "b", "c"]}'::jsonb @> '{"tags": ["c", "a"]}' AS r;`, options: ['true', 'false: the order differs', 'false: the array lengths differ', 'NULL'], answer: 0, explain: 'Array containment asks whether every element on the right appears somewhere on the left. <b>Order and count do not matter.</b>' },
    { kind: 'concept', q: 'A table has only <code>CREATE INDEX ON products USING gin (attrs jsonb_path_ops)</code>. Which query can use it?', options: ["WHERE attrs ? 'brand'", "WHERE attrs ->> 'brand' = 'Acme'", "WHERE attrs @> '{\"brand\": \"Acme\"}'", "WHERE attrs -> 'specs' ->> 'weight' = '280'"], answer: 2, explain: '<code>jsonb_path_ops</code> supports <code>@&gt;</code> (and jsonpath <code>@?</code>, <code>@@</code>). Key existence needs the default <code>jsonb_ops</code>. Extract-and-compare needs a B-tree expression index.' },
    { kind: 'predict', q: 'What does the english configuration produce?', code: `SELECT to_tsvector('english', 'The foxes were running quickly')::text AS v;`, options: ["'the':1 'foxes':2 'were':3 'running':4 'quickly':5", "'fox':2 'quick':5 'run':4", "'fox':1 'run':2 'quick':3", "'foxes':2 'quickly':5 'running':4"], answer: 1, explain: 'Stop words (“the”, “were”) are dropped, the rest are stemmed, and lexemes are stored <b>sorted</b>, each with its original word position.' },
    { kind: 'predict', q: 'Two matches, two configurations. What are a and b?', code: `SELECT to_tsvector('english', 'PostgreSQL indexing') @@ to_tsquery('english', 'index & !mysql') AS a,\n       to_tsvector('simple',  'PostgreSQL indexing') @@ to_tsquery('simple',  'index')          AS b;`, options: ['true, true', 'true, false', 'false, true', 'false, false'], answer: 1, explain: 'With <code>english</code>, “indexing” is stemmed to <code>index</code> and there is no “mysql”: <b>true</b>. With <code>simple</code> nothing is stemmed, so the document holds <code>indexing</code>, which is not <code>index</code>: <b>false</b>. Document and query must use the same configuration.' },
    { kind: 'concept', q: 'When should a JSONB key become a real column?', options: ['Never: mixing models is an anti-pattern', 'When it appears in most rows and is used in WHERE, JOIN, ORDER BY or constraints', 'Only when the document exceeds 1 GB', 'When the key name is longer than 63 characters'], answer: 1, explain: 'Columns give you types, NOT NULL / FK / UNIQUE constraints, per-column statistics, cheap updates and ordinary B-tree indexes. JSONB is for the sparse, variable remainder.' }
  ],
  interview: [
    { q: 'json vs jsonb: what is the difference and which do you pick?', a: '<p><code>json</code> stores the input text and re-parses it on every access. It preserves whitespace, key order and duplicate keys. <code>jsonb</code> stores a parsed binary form: slightly slower to write, much faster to query, with containment and existence operators and GIN support. Pick <b>jsonb</b> unless you only log payloads and must return them byte-for-byte.</p>', lvl: 'core' },
    { q: 'Which operators matter, and which can be indexed?', a: '<ul><li><code>-&gt;</code> (jsonb) and <code>-&gt;&gt;</code> (text) by key or array index; <code>#&gt;</code> / <code>#&gt;&gt;</code> by path. PG14+ also allows subscripts: <code>attrs[\'brand\']</code>.</li><li><code>@&gt;</code> containment; <code>?</code>, <code>?|</code>, <code>?&amp;</code> key existence; <code>@?</code> and <code>@@</code> for SQL/JSON path expressions (PG12+).</li><li><code>||</code>, <code>-</code>, <code>#-</code>, <code>jsonb_set</code> to modify.</li></ul><p>GIN serves containment, existence and jsonpath. Extract-and-compare needs a B-tree on the same expression.</p>', lvl: 'core' },
    { q: 'jsonb_ops vs jsonb_path_ops?', a: '<p><b>jsonb_ops</b> (default) indexes every key and every value as separate items. It supports <code>@&gt;</code>, <code>?</code>, <code>?|</code>, <code>?&amp;</code>, <code>@?</code>, <code>@@</code>, and is larger. A containment search finds rows that have all the pieces and then rechecks them.</p><p><b>jsonb_path_ops</b> indexes one hash per value, built from the value and the keys leading to it. It supports only <code>@&gt;</code>, <code>@?</code>, <code>@@</code>, but is smaller and more selective. It produces no entries for empty structures such as <code>{"a": {}}</code>, so a search for one scans the whole index. Use it when containment is all you need.</p>', fu: 'Why does GIN recheck rows? (The index is lossy about which value belongs to which key, and hashes can collide.)', lvl: 'deep' },
    { q: 'How do you decide between JSONB and columns?', a: '<p>Columns for anything with a known shape that you filter, join, sort, constrain or update often. JSONB for genuinely variable or sparse attributes, third-party payloads, and settings read as a whole. A common shape is “fixed columns plus one <code>attrs jsonb</code>”. When a key becomes hot, promote it, often as a stored generated column so the JSON stays the single source.</p><p>The costs of leaving it in JSONB: no types or constraints, no statistics, whole-document rewrites on update, and TOAST overhead on read.</p>', lvl: 'core' },
    { q: 'How does Postgres full-text search work end to end?', a: '<p>A <b>text search configuration</b> (for example <code>english</code>) parses text into tokens, drops stop words and stems the rest into lexemes. <code>to_tsvector</code> produces the document side, with positions and optional weights A–D. <code>to_tsquery</code> / <code>plainto_tsquery</code> / <code>phraseto_tsquery</code> / <code>websearch_to_tsquery</code> produce the query side. <code>@@</code> matches them, a GIN index on the tsvector makes that fast, and <code>ts_rank</code> or <code>ts_rank_cd</code> orders the matches.</p>', lvl: 'core' },
    { q: 'Why store the tsvector in a generated column?', a: '<p>Computing <code>to_tsvector</code> per row at query time is slow, and an expression index alone still forces the expression to be recomputed for rechecks and ranking. A stored generated column (PG12+) is maintained by Postgres on every write, cannot drift from the text, and is what you index and rank on. Before PG12 this was a trigger. The expression must be immutable, so use the two-argument <code>to_tsvector(\'english\', …)</code> and wrap nullable inputs in <code>coalesce</code>.</p>', lvl: 'core' },
    { q: 'How good is ts_rank, and what are its limits?', a: '<p><code>ts_rank</code> scores by how often the query lexemes occur; <code>ts_rank_cd</code> also rewards terms that are close together. Both honour the A–D weights and optional length normalization. Neither uses corpus statistics: a rare word and a common word count the same, unlike BM25. And ranking must fetch the tsvector of <b>every</b> matching row, so cost grows with the number of matches, not with the page size.</p>', fu: 'How do you add typo tolerance? (The <code>pg_trgm</code> extension: trigram similarity with a GIN or GiST index.)', lvl: 'deep' },
    { q: 'When do you move search to Elasticsearch or OpenSearch?', a: '<p>Stay in Postgres when search is a feature, the corpus is modest, and transactional consistency with the data matters: no sync pipeline, no second system.</p><p>Move when you need relevance tuning (BM25, boosting, learning to rank), typo tolerance and synonyms as first-class features, per-language analyzers across many languages, facets and aggregations over large result sets, or when search traffic must scale independently of the OLTP database. The price is an indexing pipeline (outbox or CDC), eventual consistency and another cluster. See <a href="polyglot-persistence.html">Polyglot persistence</a>.</p>', lvl: 'core' },
    { q: 'What does a GIN index cost on the write path?', a: '<p>One row produces many index entries, so inserts and updates are more expensive than with a B-tree. <code>fastupdate</code> buffers new entries in a pending list and merges them later (at vacuum, or when the list reaches <code>gin_pending_list_limit</code>), which smooths the average and creates occasional slow writes. Searches must also scan the pending list. Any UPDATE that changes the indexed document re-indexes it. See <a href="index-types.html">GIN, GiST, BRIN</a>.</p>', lvl: 'deep' },
    { q: 'How would you query JSON arrays of objects efficiently?', a: '<p>Containment handles the common case and can use GIN: <code>attrs @&gt; \'{"items": [{"sku": "A1"}]}\'</code>. For conditions such as “an item with qty &gt; 5”, use a jsonpath predicate, <code>attrs @? \'$.items[*] ? (@.qty &gt; 5)\'</code>; GIN can only help with its equality parts. To join or aggregate over the elements, expand them with <code>jsonb_array_elements</code> or <code>jsonb_to_recordset</code> (PG17+ also has <code>JSON_TABLE</code>). If you do that on every request, the array wants to be a child table.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Hibernate 6: mapping a jsonb column', lang: 'java', code: `@Entity
@Table(name = "products")
public class Product {
    @Id Long id;
    String name;

    @JdbcTypeCode(SqlTypes.JSON)          // Hibernate 6 / Spring Boot 3: serialized with Jackson
    @Column(columnDefinition = "jsonb")
    Map<String, Object> attrs;

    @Column(insertable = false, updatable = false)   // generated column: read-only for the app
    String brand;
}`, note: 'Hibernate cannot detect a change deep inside a mutable map reliably: replace the value rather than mutating it. Every change sends the whole document.' },
    { title: 'Containment from Java, without the ? trap', lang: 'java', code: `public List<Long> findByAttributes(Map<String, Object> filter) throws JsonProcessingException {
    String json = objectMapper.writeValueAsString(filter);        // {"brand":"Acme","color":"red"}
    return jdbc.queryForList(
        "SELECT id FROM products WHERE attrs @> ?::jsonb ORDER BY id LIMIT 100",
        Long.class, json);
}

// key existence: escape the operator for pgJDBC
jdbc.queryForList("SELECT id FROM products WHERE attrs ?? 'tags'", Long.class);`, note: 'One GIN index answers any combination of attributes, which is the real strength of <code>@&gt;</code> for long-tail filters.' },
    { title: 'Search endpoint: weights, rank, snippet', lang: 'sql', code: `-- $1 = the user's text, $2 = page size
WITH q AS (SELECT websearch_to_tsquery('english', $1) AS query),
hits AS (
  SELECT a.id, a.title, a.body, ts_rank_cd(a.tsv, q.query) AS rank
  FROM articles a, q
  WHERE a.tsv @@ q.query
  ORDER BY rank DESC, a.id
  LIMIT $2
)
SELECT id, title, rank,
       ts_headline('english', body, (SELECT query FROM q),
                   'MaxFragments=2, MaxWords=18, MinWords=8') AS snippet
FROM hits
ORDER BY rank DESC, id;`, note: 'Rank and limit first, then build headlines for the page only. The tie-breaker on <code>id</code> keeps paging stable.' },
    { title: 'Promote a hot key with a generated column', lang: 'sql', code: `ALTER TABLE products
  ADD COLUMN stock int GENERATED ALWAYS AS ((attrs ->> 'stock')::int) STORED;
CREATE INDEX CONCURRENTLY products_stock_idx ON products (stock);

-- lighter alternative: no new column, no table rewrite
CREATE INDEX CONCURRENTLY products_stock_expr_idx ON products (((attrs ->> 'stock')::int));
SELECT id FROM products WHERE (attrs ->> 'stock')::int < 5;    -- must repeat the expression`, note: 'Adding a stored generated column rewrites the table under an ACCESS EXCLUSIVE lock. On a large table, prefer the expression index or an expand/backfill migration (see <a href="postgres-in-production.html">Postgres in production</a>).' }
  ]
});
