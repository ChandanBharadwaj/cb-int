IA.register({
  track: 'sql',
  slug: 'types-of-data',
  title: 'Structured vs semi vs unstructured',
  tagline: 'Data comes with <b>more or less shape</b>. A table row has a fixed shape. A JSON payload brings its own. A PDF has none you can query. Postgres handles all three: <b>columns</b>, <b>jsonb</b>, and <b>text/bytea</b> or a pointer to object storage.',
  tldr: {
    problem: 'Teams pick storage by habit: everything in JSON blobs, or PDFs in <code>bytea</code> columns. The shape of the data should drive the choice.',
    model: '<b>Structured</b>: the database checks the shape when you write (schema-on-write). <b>Semi-structured</b>: the keys travel with the data, and readers interpret them (schema-on-read). <b>Unstructured</b>: no fields at all. You search the content or extract meaning from it.',
    hook: '“Can Postgres store JSON?” Yes, and it can index it. “Should it store 2 GB videos?” No. Store it in Amazon S3 and keep a row with its S3 key.',
    facts: [
      { v: 'jsonb', l: 'binary JSON with Generalized Inverted Index (GIN) support and containment queries (<code>@&gt;</code>)' },
      { v: '1 GB', l: 'max size of a single field value (text, bytea, jsonb) in Postgres. Practical limits are far lower' },
      { v: 'tsvector', l: 'built-in full-text search for free text. No extra search system needed at modest volumes' }
    ]
  },
  intro: {
    what: 'Some data fits neatly into a grid of rows and columns (<b>structured</b>). Some labels its own fields, but the fields vary from record to record, like JSON (<b>semi-structured</b>). Some is only content, like a photo or an email body (<b>unstructured</b>).',
    analogy: { icon: '🗄️', title: 'A form, a sticky note, a photo', text: 'A filled-in tax form has fixed boxes (structured). A sticky note with “milk: 2, eggs: 12” has labels but no fixed layout (semi-structured). A photo of the fridge holds the information, but has no boxes at all (unstructured).' },
    steps: [
      { t: 'Structured: columns', d: 'You declare the shape first. The database rejects anything that doesn’t fit.', code: 'CREATE TABLE orders (id int, total numeric(10,2), status text);' },
      { t: 'Semi-structured: JSON', d: 'Each record carries its own keys. You decide how to read them later.', code: "SELECT doc->>'carrier' FROM shipments_raw;" },
      { t: 'Unstructured: files and free text', d: 'Keep big files outside the database. Store a row that describes each file.', code: "INSERT INTO files (key, mime, bytes)\nVALUES ('s3://inv/42.pdf','application/pdf',184320);" },
      { t: 'Pick per field, not per app', d: 'One table can mix all three: typed columns, a jsonb column for extras, and a link to a file.' }
    ],
    terms: [
      ['schema', 'The declared shape of data: column names and types.'],
      ['schema-on-write', 'The database checks the shape when data is written (relational tables).'],
      ['schema-on-read', 'The reader applies a shape when it reads the data (JSON, data lakes).'],
      ['jsonb', 'Postgres type for JSON stored in a binary form that can be indexed.'],
      ['bytea', 'Postgres type for raw bytes (“byte array”).'],
      ['object storage', 'A service like Amazon S3 that stores files under a key.']
    ]
  },
  visual: {
    title: 'Sort the shop’s data',
    caption: 'Press Play to drop seven real samples into the three buckets. Switch the lens to see how Postgres would store each one.'
  },
  extras: [
    { id: 'types-of-data-matrix', title: 'Comparison matrix', label: 'Compare', caption: 'Examples, schema style, typical stores and query style, side by side.' }
  ],
  playground: {
    setup: `
CREATE TABLE products (id int PRIMARY KEY, name text NOT NULL, price numeric(10,2) NOT NULL CHECK (price >= 0),
  attrs jsonb NOT NULL DEFAULT '{}', manual_key text);
CREATE TABLE reviews (id int PRIMARY KEY, product_id int REFERENCES products(id), body text NOT NULL);
INSERT INTO products VALUES
 (1,'Teapot',24.00,'{"color":"blue","capacity_ml":900}','s3://manuals/teapot.pdf'),
 (2,'Mug',8.50,'{"color":"white","dishwasher_safe":true}',NULL),
 (3,'Tea sampler',15.00,'{"teas":["sencha","assam","earl grey"]}',NULL);
INSERT INTO reviews VALUES (1,1,'Lovely teapot, pours without dripping'),(2,2,'Mug arrived chipped, please help'),
 (3,2,'Great mug, keeps tea hot'),(4,3,'The assam is strong and malty');`,
    presets: [
      { label: 'Structured', sql: `SELECT name, price FROM products WHERE price < 20 ORDER BY price;`, note: 'Typed columns: comparisons and sorting work with no casts.' },
      { label: 'Semi: JSON keys', sql: `SELECT name, attrs->>'color' AS color, attrs ? 'dishwasher_safe' AS has_flag\nFROM products ORDER BY id;`, note: 'A missing key returns NULL. Nothing forces every product to have a color.' },
      { label: 'Semi: containment', sql: `SELECT name FROM products WHERE attrs @> '{"color":"white"}';\nSELECT name FROM products WHERE attrs->'teas' ? 'assam';` },
      { label: 'Unstructured: full-text', sql: `SELECT id, body FROM reviews\nWHERE to_tsvector('english', body) @@ to_tsquery('english', 'chip | broken');`, note: 'Stemming reduces “chipped” to “chip”, so the query matches it.' },
      { label: 'Schema-on-write', sql: `INSERT INTO products (id, name, price) VALUES (4, 'Kettle', -5);`, note: 'The CHECK constraint rejects it. A JSON blob would accept it.' },
      { label: 'File as metadata row', sql: `SELECT name, manual_key, manual_key IS NOT NULL AS has_manual FROM products ORDER BY id;`, note: 'The PDF lives in object storage. The row only stores where to find it.' }
    ]
  },
  gotchas: [
    { trap: 'Big files in bytea', why: 'Every MB lands in the table’s out-of-line storage (TOAST), in the Write-Ahead Log (WAL), on every replica and in every backup. Reading one row can pull megabytes over the network.', fix: 'Store files in object storage. Keep the key, size, checksum and MIME type in a row.' },
    { trap: 'JSONB for everything', why: 'Inside a document there are no column types, no NOT NULL and no foreign keys. The planner keeps no statistics per key, so its row-count estimates are guesses.', fix: 'Use columns for fields you filter, join, constrain or aggregate. Use JSONB for the rest, which truly varies.' },
    { trap: 'json vs jsonb confusion', code: `SELECT '{"a":1,"a":2}'::json, '{"a":1,"a":2}'::jsonb;`, why: '<code>json</code> keeps the exact text, including duplicate keys. <code>jsonb</code> keeps only the last duplicate key and reorders keys.', fix: 'Use <code>jsonb</code> unless you must preserve the original text byte for byte.' },
    { trap: '“Schemaless” still has a schema', why: 'The code that reads the data assumes certain keys and types. When a writer changes the format, readers fail at runtime instead of the INSERT failing.', fix: 'Version your payloads. Validate on write, with JSON Schema in the app or CHECK constraints such as <code>attrs ? \'color\'</code>.' },
    { trap: 'Full-text search with LIKE', code: `WHERE body LIKE '%chip%'`, why: '<ul><li>A leading wildcard can’t use a B-tree index, so Postgres scans every row.</li><li>LIKE knows nothing about words: <code>%cat%</code> also matches “category”.</li><li>It can’t rank results by relevance.</li></ul>', fix: 'Use <code>tsvector</code> with a GIN index. For substring search, use the <code>pg_trgm</code> extension (trigram matching).' }
  ],
  scenarios: [
    { title: 'Nightly backup grew from 40 GB to 600 GB',
      symptom: 'Backups and replica rebuilds now take hours. Storage costs spike.',
      diagnose: `SELECT relname, pg_size_pretty(pg_total_relation_size(oid))\nFROM pg_class WHERE relkind = 'r'\nORDER BY pg_total_relation_size(oid) DESC LIMIT 5;`,
      cause: 'A feature stored uploaded invoice PDFs in a <code>bytea</code> column.',
      fix: '<ul><li>Move the files to object storage.</li><li>Keep a metadata row per file.</li><li>Backfill the keys in batches.</li></ul>',
      fixCode: `ALTER TABLE invoices ADD COLUMN file_key text;\n-- app uploads blobs, sets file_key, then:\nALTER TABLE invoices DROP COLUMN pdf;   -- disk space returns only after a table rewrite: VACUUM FULL or pg_repack` },
    { title: 'Search for a product attribute takes 4 s',
      symptom: 'Filtering by <code>attrs-&gt;&gt;\'color\'</code> on 20 M products runs a sequential scan, reading every row.',
      diagnose: `EXPLAIN SELECT id FROM products WHERE attrs->>'color' = 'blue';`,
      cause: 'No index matches the expression. A GIN index on <code>attrs</code> doesn’t serve equality on <code>-&gt;&gt;</code>.',
      fix: 'Either query with containment (<code>@&gt;</code>) so the GIN index applies, or add an expression index on the key.',
      fixCode: `CREATE INDEX ON products USING gin (attrs jsonb_path_ops);  -- for attrs @> '{"color":"blue"}'\nCREATE INDEX ON products ((attrs->>'color'));             -- for attrs->>'color' = 'blue'` }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many rows?', code: `SELECT name FROM products WHERE attrs->>'color' IS NULL;`, options: ['0', '1', '2', '3'], answer: 1, explain: 'Only the Tea sampler has no <code>color</code> key, so <b>1</b>. A missing key returns NULL.' },
    { kind: 'predict', q: 'What does this return?', code: `SELECT '{"a":1,"a":2}'::jsonb ->> 'a' AS v;`, options: ['1', '2', 'error: duplicate key', '[1,2]'], answer: 1, explain: 'jsonb keeps the <b>last</b> value for a duplicate key: <b>2</b>.' },
    { kind: 'predict', q: 'How many reviews match?', code: `SELECT count(*) FROM reviews\nWHERE to_tsvector('english', body) @@ to_tsquery('english', 'mug');`, options: ['0', '1', '2', '3'], answer: 2, explain: 'Reviews 2 and 3 contain “Mug” or “mug”: <b>2</b>. Full-text search lowercases words before matching, so case doesn’t matter.' },
    { kind: 'predict', q: 'What happens?', code: `INSERT INTO products (id, name, price, attrs) VALUES (5, 'Spoon', 2, '{"color": 7}');\nSELECT count(*) FROM products;`, options: ['error: color must be text', 'count = 4', 'count = 3', 'error: CHECK violation'], answer: 1, explain: 'Nothing constrains the types inside the JSON. Postgres accepts the row: <b>4</b>.' },
    { kind: 'concept', q: 'Schema-on-read means…', options: ['the DB validates data on INSERT', 'the reader decides how to interpret fields at query time', 'there is no way to query it', 'the schema is stored in a separate table'], answer: 1, explain: 'Data is stored as it arrives. The reader applies a structure at query time.' }
  ],
  interview: [
    { q: 'Define structured, semi-structured and unstructured data with examples.', a: '<ul><li>Structured: fixed columns and types (an orders table).</li><li>Semi-structured: records that name their own fields, with a shape that varies (JSON events, logs).</li><li>Unstructured: content without fields (images, PDFs, free text).</li></ul>', lvl: 'core' },
    { q: 'Schema-on-write vs schema-on-read: trade-offs?', a: '<p>Schema-on-write catches bad data at INSERT time. The planner and indexes can rely on the types. But every schema change needs a migration.</p><p>Schema-on-read accepts any data quickly. But every reader must handle every variant, and errors show up late, at read time.</p>', lvl: 'core' },
    { q: 'When is Postgres jsonb a good choice?', a: '<ul><li>Attributes that vary per row (product specs).</li><li>Third-party payloads you want to keep whole.</li><li>Sparse optional fields.</li></ul><p>Keep keys you filter or join on as columns, or index them with an expression index.</p>', fu: 'GIN <code>jsonb_ops</code> vs <code>jsonb_path_ops</code>? (<code>jsonb_path_ops</code> is smaller and faster for <code>@&gt;</code>, but doesn’t support the key-exists operators such as <code>?</code>.)', lvl: 'core' },
    { q: 'Where would you store user-uploaded images?', a: '<p>In object storage, with a row holding the key, size, MIME type, checksum and owner. The database stays small and backups stay fast. A content delivery network (CDN) can serve the files.</p>', lvl: 'core' },
    { q: 'How does Postgres store large values internally?', a: '<p>Postgres compresses values over roughly 2 KB and/or moves them into a side table. This is TOAST (The Oversized-Attribute Storage Technique). A single field can be up to 1 GB. Big values still cost Write-Ahead Log (WAL), replication and backup bandwidth.</p>', lvl: 'deep' },
    { q: 'Can you enforce a schema on jsonb?', a: '<p>Partly:</p><ul><li><code>CHECK (attrs ? \'color\')</code> requires a key.</li><li><code>CHECK (jsonb_typeof(attrs-&gt;\'price\') = \'number\')</code> requires a type.</li><li>A generated column that casts a key rejects the row when the cast fails.</li></ul><p>Full JSON Schema validation needs an extension or the application.</p>', lvl: 'deep' },
    { q: 'What is full-text search in Postgres?', a: '<ul><li><code>to_tsvector</code> turns text into normalized word stems (lexemes).</li><li><code>to_tsquery</code> builds a query, and <code>@@</code> tests for a match.</li><li>A GIN index makes the match fast.</li><li><code>ts_rank</code> orders results by relevance.</li></ul>', lvl: 'core' },
    { q: 'Is a data lake “unstructured”?', a: '<p>Not necessarily. A data lake usually holds structured files (Parquet) and semi-structured files (JSON), with the schema applied on read. It also holds some truly unstructured blobs.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Mixed entity: columns + jsonb + file key', lang: 'java', code: `@Entity
public class Product {
  @Id Long id;
  @Column(nullable = false) String name;            // structured
  @Column(nullable = false) BigDecimal price;        // structured
  @JdbcTypeCode(SqlTypes.JSON) Map<String, Object> attrs; // semi-structured (jsonb)
  String manualKey;                                  // key of the unstructured file stored in S3
}` }
  ]
});
