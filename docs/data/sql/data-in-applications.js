IA.register({
  track: 'sql',
  slug: 'data-in-applications',
  title: 'How applications see data',
  tagline: 'One order takes three forms. It is an <b>object</b> in your Java code, <b>JSON</b> on the wire, and a <b>row</b> in Postgres. Libraries translate between these forms, and each translation can drop types or precision.',
  tldr: {
    problem: 'Beginners picture “the data” as one thing. In a real app, the same order exists as a Java object, a JSON document and table rows. Each form has its own types and rules.',
    model: '<b>Object</b>: typed, in memory, gone when the process stops. <b>JSON</b>: plain text with few types, used for transport. <b>Rows</b>: typed columns, durable, shared by every service. An <b>Object-Relational Mapper (ORM)</b> such as Hibernate maps an entity class to a table.',
    hook: '“Why did 19.99 become 19.989999?” Somewhere between the object and the row, the value passed through a <code>double</code>.',
    facts: [
      { v: '1 entity ↔ 1 table', l: 'the basic mapping in Jakarta Persistence (JPA). A field maps to a column. A <code>List</code> usually maps to a second table' },
      { v: 'JSON has 1 number type', l: 'so money and big ids need care. A JSON number carries no precision or type' },
      { v: 'jsonb', l: 'lets Postgres store a whole document in one column, then index and query inside it' }
    ]
  },
  intro: {
    what: 'An application keeps data in three places. While code runs, the data is an <b>object</b> in memory. When it travels between services, it is <b>JSON</b> text. When it must survive a restart, it is a <b>row</b> in a database table. Libraries convert between the three forms for you.',
    analogy: { icon: '📦', title: 'A parcel on its journey', text: 'You pack an item (the object). You write a shipping label anyone can read (JSON). The warehouse files the parcel on a labelled shelf (the table row). Same item, three forms, each suited to its job.' },
    steps: [
      { t: 'In memory: an object', d: 'Your Java class has typed fields. The object disappears when the process stops.' },
      { t: 'On the wire: JSON', d: 'The Jackson library turns the object into text. Another service or a browser can then read it.' },
      { t: 'On disk: a row', d: 'The ORM writes an INSERT statement. Each field becomes a column with a SQL type.', code: "INSERT INTO orders (id, customer, total)\nVALUES (42, 'Asha', 19.99);" },
      { t: 'Back again', d: 'Reading reverses the trip: row, then entity object, then JSON response.', code: 'SELECT id, customer, total FROM orders WHERE id = 42;' }
    ],
    terms: [
      ['object / entity', 'An instance of a class in memory. A JPA <i>entity</i> is a class mapped to a table.'],
      ['JSON', 'JavaScript Object Notation, a text format for data: <code>{"id": 42}</code>. REST APIs use it.'],
      ['serialize', 'Turn an object into bytes or text. Deserialize turns them back into an object.'],
      ['ORM', 'Object-Relational Mapper, e.g. Hibernate. It turns objects into SQL and rows into objects.'],
      ['row / column', 'A row is one record in a table. A column is one typed attribute of that record.'],
      ['JSONB', 'A Postgres type that stores JSON parsed into a binary form that can be indexed.']
    ]
  },
  visual: {
    title: 'Follow one Order through the stack',
    caption: 'Press Play to watch the same order become JSON, then SQL, then rows. Switch between storing it as <b>columns + a child table</b> or as <b>one JSONB document</b>.'
  },
  playground: {
    setup: `
CREATE TABLE orders (id bigint PRIMARY KEY, customer text NOT NULL, total numeric(10,2) NOT NULL,
  status text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE order_items (order_id bigint REFERENCES orders(id), sku text, qty int CHECK (qty > 0));
CREATE TABLE order_docs (id bigint PRIMARY KEY, doc jsonb NOT NULL);
INSERT INTO orders VALUES (42,'Asha',19.99,'PAID','2026-03-01 09:30Z'),(43,'Ben',5.00,'NEW','2026-03-02 10:00Z');
INSERT INTO order_items VALUES (42,'TEA',2),(42,'MUG',1),(43,'TEA',1);
INSERT INTO order_docs VALUES
 (42,'{"customer":"Asha","total":19.99,"status":"PAID","items":[{"sku":"TEA","qty":2},{"sku":"MUG","qty":1}]}'),
 (43,'{"customer":"Ben","total":5.00,"status":"NEW","items":[{"sku":"TEA","qty":1}]}');`,
    presets: [
      { label: 'Columns', sql: `SELECT o.id, o.customer, o.total, i.sku, i.qty\nFROM orders o JOIN order_items i ON i.order_id = o.id\nORDER BY o.id, i.sku;`, note: 'The relational form: one row per item. The join repeats the order’s columns on each item row.' },
      { label: 'JSONB document', sql: `SELECT id, doc->>'customer' AS customer, (doc->>'total')::numeric AS total,\n       jsonb_array_length(doc->'items') AS n_items\nFROM order_docs ORDER BY id;`, note: '<code>-&gt;&gt;</code> returns text, so you cast it to a number yourself.' },
      { label: 'Row → JSON', sql: `-- what a REST endpoint could return, built by Postgres itself\nSELECT jsonb_build_object('id', o.id, 'customer', o.customer, 'total', o.total,\n  'items', (SELECT jsonb_agg(jsonb_build_object('sku', sku, 'qty', qty)) FROM order_items WHERE order_id = o.id)) AS body\nFROM orders o WHERE o.id = 42;` },
      { label: 'Types protect you', sql: `INSERT INTO orders (id, customer, total, status) VALUES (44, 'Chen', 'abc', 'NEW');`, note: 'Typed columns reject bad values. Postgres raises “invalid input syntax for type numeric”.' },
      { label: 'JSONB accepts anything', sql: `INSERT INTO order_docs VALUES (44, '{"customer":"Chen","total":"abc"}');\nSELECT id, doc->>'total' AS total FROM order_docs ORDER BY id;`, note: 'Postgres checks no schema inside the document. “abc” goes in without an error.' },
      { label: 'Query inside JSONB', sql: `SELECT id FROM order_docs WHERE doc @> '{"status":"PAID"}';\nSELECT id FROM order_docs WHERE doc->'items' @> '[{"sku":"MUG"}]';`, note: '<code>@&gt;</code> means “contains”. A Generalized Inverted Index (GIN) on <code>doc</code> can serve it.' }
    ]
  },
  gotchas: [
    { trap: 'Money stored as double', code: `// Java\ndouble total = 0.1 + 0.2;   // 0.30000000000000004`, why: 'Binary floating point cannot represent most decimal fractions exactly. Many JSON parsers read numbers as <code>double</code> by default.', fix: 'Use <code>BigDecimal</code> in Java and <code>numeric</code> in Postgres. Where it matters, enable Jackson’s <code>USE_BIG_DECIMAL_FOR_FLOATS</code> setting.' },
    { trap: 'Field names drift between layers', why: 'The field is <code>createdAt</code> in Java and JSON, but <code>created_at</code> in SQL. You configure Hibernate’s naming strategy and Jackson’s naming strategy separately.', fix: 'Pick one convention per layer and set it once. Spring Boot maps fields to snake_case columns by default. Write a test for the JSON contract.' },
    { trap: 'Timestamps without a time zone', why: '<code>LocalDateTime</code> has no zone. Saved into a <code>timestamp</code> (without time zone) column, its meaning depends on each server’s settings.', fix: 'Use <code>Instant</code> or <code>OffsetDateTime</code> with <code>timestamptz</code>. See <a href="data-types-that-bite.html">Data types that bite</a>.' },
    { trap: 'JSONB as a way to skip schema design', code: `INSERT INTO order_docs VALUES (44, '{"total":"abc"}');  -- accepted`, why: 'Postgres checks only that the text is valid JSON. Misspelled keys and wrong value types are stored without an error.', fix: '<ul><li>Use columns for fields you filter, join or constrain.</li><li>Use JSONB for attributes that truly vary per row.</li><li>Add CHECK constraints for the keys you rely on.</li></ul>' },
    { trap: 'Lazy collections and N+1 queries', why: 'A lazy <code>@OneToMany</code> loads its rows only on first access. Serializing such entities fires one extra SELECT per order (the N+1 problem). Outside a transaction it throws a LazyInitializationException instead.', fix: 'Return Data Transfer Objects (DTOs), not entities, from controllers. Load what you need with a fetch join or an entity graph.' }
  ],
  scenarios: [
    { title: 'Invoices off by one cent',
      symptom: 'A few invoice totals in the database differ by 0.01 from the amounts the checkout page showed.',
      diagnose: `SELECT id, total FROM orders WHERE total <> round(total, 2);  -- or compare to the payment provider`,
      cause: 'A DTO declared <code>double total</code>. The app summed values as doubles, then rounded them on the way into a <code>numeric</code> column.',
      fix: '<ul><li>Change the DTO and the entity to <code>BigDecimal</code>.</li><li>Keep the column as <code>numeric(12,2)</code>.</li><li>Reject JSON input that is not a valid decimal.</li></ul>',
      fixCode: `ALTER TABLE orders ALTER COLUMN total TYPE numeric(12,2);` },
    { title: 'Report can’t filter by status: it lives in a JSON blob',
      symptom: 'A dashboard query on <code>order_docs</code> takes seconds. It lists some orders twice, once under “Paid” and once under “paid”.',
      diagnose: `SELECT doc->>'status', count(*) FROM order_docs GROUP BY 1;`,
      cause: 'Status lived only inside JSONB, with no constraint and no index. Different services wrote different spellings.',
      fix: '<ul><li>Promote frequently queried fields to real columns, or to a generated column.</li><li>Constrain them.</li><li>Index them.</li></ul>',
      fixCode: `ALTER TABLE order_docs\n  ADD COLUMN status text GENERATED ALWAYS AS (upper(doc->>'status')) STORED;\nCREATE INDEX ON order_docs (status);` }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many rows does this return?', code: `SELECT o.id, i.sku FROM orders o JOIN order_items i ON i.order_id = o.id;`, options: ['2', '3', '4', '6'], answer: 1, explain: 'The join returns one row per item. Order 42 has 2 items and order 43 has 1, so <b>3</b>.' },
    { kind: 'predict', q: 'What does <code>-&gt;&gt;</code> return here?', code: `SELECT pg_typeof(doc->>'total') FROM order_docs WHERE id = 42;`, options: ['numeric', 'jsonb', 'text', 'double precision'], answer: 2, explain: '<code>-&gt;&gt;</code> always returns <b>text</b>, and <code>-&gt;</code> returns jsonb. Cast to numeric yourself.' },
    { kind: 'predict', q: 'What happens?', code: `INSERT INTO order_docs VALUES (99, '{"total": "abc"}');\nSELECT count(*) FROM order_docs;`, options: ['Error: invalid numeric', 'count = 3', 'count = 2', 'Error: missing customer'], answer: 1, explain: 'JSONB checks only that the text is valid JSON. The insert succeeds, so the count is <b>3</b>.' },
    { kind: 'predict', q: 'Which ids match?', code: `SELECT id FROM order_docs WHERE doc->'items' @> '[{"sku":"TEA"}]' ORDER BY id;`, options: ['42 only', '43 only', '42 and 43', 'none'], answer: 2, explain: 'Both orders have a TEA item. On arrays, <code>@&gt;</code> checks that some element contains the given object.' },
    { kind: 'concept', q: 'In JPA, a <code>@OneToMany List&lt;Item&gt;</code> is usually stored as…', options: ['an array column in orders', 'a separate table with a foreign key to orders', 'a JSON string column', 'it isn’t stored'], answer: 1, explain: 'The usual mapping is a child table (<code>order_items</code>) whose <code>order_id</code> points to the parent. A one-way mapping without <code>mappedBy</code> or <code>@JoinColumn</code> uses a join table instead.' }
  ],
  interview: [
    { q: 'What is an ORM and what problem does it solve?', a: '<p>An Object-Relational Mapper (ORM) maps classes to tables and objects to rows. It generates SQL for create, read, update and delete (CRUD). It also tracks changes and writes modified (“dirty”) entities back on flush. It removes boilerplate Java Database Connectivity (JDBC) code. You still need to understand the SQL it generates.</p>', fu: 'What is the “object-relational impedance mismatch”?', lvl: 'core' },
    { q: 'How does a Java type map to a Postgres type?', a: '<p>Typical mappings:</p><ul><li><code>Long</code>→<code>bigint</code></li><li><code>String</code>→<code>text</code> or <code>varchar</code></li><li><code>BigDecimal</code>→<code>numeric</code></li><li><code>Instant</code> or <code>OffsetDateTime</code>→<code>timestamptz</code></li><li><code>boolean</code>→<code>boolean</code>, and <code>UUID</code>→<code>uuid</code></li><li>an enum→<code>text</code> with <code>@Enumerated(STRING)</code></li></ul>', lvl: 'core' },
    { q: 'Why is <code>@Enumerated(ORDINAL)</code> dangerous?', a: '<p>It stores the enum’s position (0, 1, 2). If someone reorders the constants or inserts a new one, every stored row now means a different value, and nothing fails. Use <code>STRING</code>, plus a CHECK constraint or a lookup table.</p>', lvl: 'core' },
    { q: 'When would you store an entity as JSONB instead of columns?', a: '<p>When attributes vary per row (product specs, payment provider payloads), the app reads them as a whole, and you never join or constrain them. Keep identifiers, foreign keys and anything you filter or aggregate on as columns.</p>', fu: 'How do you index a JSONB field? (A GIN index on the column serves containment queries. A B-tree expression index on <code>(doc-&gt;&gt;\'key\')</code> serves equality on one key.)', lvl: 'core' },
    { q: 'Should controllers return JPA entities as JSON?', a: '<p>Better not:</p><ul><li>It couples the API to the database schema.</li><li>It can trigger lazy loading: N+1 queries or a LazyInitializationException.</li><li>It may leak fields you never meant to expose.</li></ul><p>Map to DTOs or use Spring Data projections.</p>', lvl: 'core' },
    { q: 'What is lost when an object becomes JSON?', a: '<ul><li>Types: JSON has one number type and no date or decimal type.</li><li>Identity: two references to the same object become two separate copies.</li><li>Precision: JavaScript clients lose exactness for integers above 2<sup>53</sup>. Send big ids as strings.</li></ul>', lvl: 'deep' },
    { q: 'JSON vs JSONB in Postgres in one sentence?', a: '<p><code>json</code> stores the exact input text, including whitespace, key order and duplicate keys. <code>jsonb</code> stores a parsed binary form that is faster to query and can be indexed, but it reorders keys and keeps only the last duplicate key.</p>', lvl: 'core' },
    { q: 'Where should validation live: Java or the database?', a: '<p>Both. Bean Validation in Java returns friendly errors early. Database constraints (NOT NULL, CHECK, foreign key, UNIQUE) are the last line of defense. Other writers, scripts and race conditions all bypass the application’s checks.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Entity with columns and a child table', lang: 'java', code: `@Entity @Table(name = "orders")
public class Order {
  @Id private Long id;
  private String customer;
  @Column(precision = 10, scale = 2) private BigDecimal total;
  @Enumerated(EnumType.STRING) private Status status;
  private Instant createdAt;                       // -> created_at timestamptz
  @OneToMany(mappedBy = "order", cascade = CascadeType.ALL)
  private List<OrderItem> items = new ArrayList<>();
}` },
    { title: 'Same order as a JSONB column (Hibernate 6)', lang: 'java', code: `@Entity @Table(name = "order_docs")
public class OrderDoc {
  @Id private Long id;
  @JdbcTypeCode(SqlTypes.JSON)              // maps to jsonb on Postgres
  private OrderPayload doc;                 // a plain record, serialized by Jackson
}
public record OrderPayload(String customer, BigDecimal total, String status, List<Item> items) {}`, note: 'Hibernate 5 needs a library such as hypersistence-utils for this mapping.' }
  ]
});
