IA.register({
  track: 'sql',
  slug: 'schema-design',
  title: 'Schema design, tenancy & IDs',
  tagline: 'Normalize so every fact lives in <b>one place</b>. Then copy data (denormalize) only where a measured, hot read needs it. Add soft deletes that keep uniqueness working, a multi-customer (tenancy) model that scales, and primary keys that keep indexes compact.',
  tldr: {
    problem: 'The schema is the hardest thing to change later. Duplicated facts drift apart. Soft-deleted users can’t sign up again. Random UUID keys bloat indexes. A tenancy model chosen for 10 customers breaks down at 10,000.',
    model: 'Third normal form (3NF) means every non-key column depends on <b>the key, the whole key, and nothing but the key</b>.<ul><li>1NF: one value per cell, no lists.</li><li>2NF: no column depends on only part of a multi-column key.</li><li>3NF: no column depends on another non-key column.</li></ul>Constraints (primary key, foreign key, UNIQUE, CHECK, NOT NULL) make Postgres enforce that model. Denormalization is a cache you must keep correct.',
    hook: '“A user deleted their account, signed up again, and got <i>duplicate key value violates unique constraint</i>.” A soft delete needs a <b>partial</b> unique index (one covering only some rows).',
    facts: [
      { v: '8 vs 16 B', l: 'bigint vs uuid key size. Every secondary index and foreign key column pays it again' },
      { v: 'PG18', l: 'built-in <code>uuidv7()</code>: time-ordered UUIDs that insert like a sequence' },
      { v: 'WHERE deleted_at IS NULL', l: 'the partial unique index condition that makes soft deletes work' }
    ]
  },
  intro: {
    what: 'Schema design means deciding <b>which tables exist, which columns they have, and which rules (constraints) protect them</b>. The main idea is <b>normalization</b>: store each fact once, and link tables by keys. Then come practical choices. How do you “delete” rows? How do you keep customers’ data apart? What kind of id do you use?',
    analogy: { icon: '🗂️', title: 'A well-run filing cabinet', text: 'Each customer has one card with their address. Order slips carry the customer number instead of a copy of the address. When the customer moves, you change one card, and every order shows the new address.' },
    steps: [
      { t: 'One value per cell (first normal form, 1NF)', d: 'A column must not hold a list like “kettle, mug”. Use a child table with one row per item.' },
      { t: 'Facts depend on the key (2NF, 3NF)', d: 'A product’s name belongs in <code>products</code>, not in every order line. A customer’s city belongs in <code>customers</code>, not in every order.' },
      { t: 'Let the database enforce rules', d: 'Primary keys, foreign keys, NOT NULL, UNIQUE and CHECK constraints reject bad data at insert or update time.', code: 'CREATE TABLE orders (\n  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  customer_id bigint NOT NULL REFERENCES customers(id),\n  status      text   NOT NULL CHECK (status IN (\'new\',\'paid\',\'shipped\')),\n  created_at  timestamptz NOT NULL DEFAULT now()\n);' },
      { t: 'Denormalize only with a reason', d: 'Storing a derived copy, like an order total, speeds up reads. But now you must keep the copy in sync. Do it when a hot query needs it, not by default.' }
    ],
    terms: [
      ['normalization', 'Splitting tables so each fact is stored once.'],
      ['update anomaly', 'A fact stored twice gets updated in only one place. The data now contradicts itself.'],
      ['surrogate key', 'An artificial id (identity column, UUID) used instead of a real-world value like an email.'],
      ['soft delete', 'Marking a row deleted (<code>deleted_at</code>) instead of removing it.'],
      ['tenant', 'One customer organization in a software-as-a-service (SaaS) product. It shares the database with other tenants.']
    ]
  },
  visual: {
    title: 'Normalize a spreadsheet, step by step',
    caption: 'Watch the columns move as each normal form removes one kind of duplication. The counters show how many rows change when one customer moves, and how many joins an order page needs.'
  },
  extras: [
    { id: 'schema-design-tenancy', title: 'Multi-tenancy: shared + RLS vs schema vs database per tenant', label: 'Multi-tenancy', caption: 'Set your tenant count and isolation needs. The table highlights the usual best fit. RLS = Row-Level Security.' },
    { id: 'schema-design-ids', title: 'Primary keys: where do new rows land in the index?', label: 'IDs', caption: 'Sequential keys always land on the rightmost leaf page of the index. Random UUIDv4 keys land on pages all over it.' }
  ],
  playground: {
    setup: `
CREATE ROLE app_user;
CREATE TABLE customers (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, city text);
CREATE TABLE users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL,
  deleted_at timestamptz
);
CREATE UNIQUE INDEX users_email_live ON users (email) WHERE deleted_at IS NULL;
INSERT INTO users (email, deleted_at) VALUES ('asha@x.io', now() - interval '3 days'), ('ben@x.io', NULL);
CREATE TABLE invoices (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tenant_id int NOT NULL, amount numeric NOT NULL);
INSERT INTO invoices (tenant_id, amount) VALUES (1, 100), (1, 250), (2, 999);
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoices USING (tenant_id = current_setting('app.tenant_id')::int);
GRANT SELECT ON invoices TO app_user;
CREATE TYPE order_status AS ENUM ('new', 'paid', 'shipped');
CREATE TABLE order_status_lookup (code text PRIMARY KEY, label text NOT NULL, sort int NOT NULL);
INSERT INTO order_status_lookup VALUES ('new','New',1),('paid','Paid',2),('shipped','Shipped',3);`,
    presets: [
      { label: 'Soft delete + partial unique', sql: `-- asha@x.io was soft-deleted 3 days ago; she signs up again:\nINSERT INTO users (email) VALUES ('asha@x.io')\nON CONFLICT (email) WHERE deleted_at IS NULL DO NOTHING\nRETURNING id, email;\n-- ben@x.io is live; a duplicate is rejected (0 rows):\nINSERT INTO users (email) VALUES ('ben@x.io')\nON CONFLICT (email) WHERE deleted_at IS NULL DO NOTHING\nRETURNING id, email;\nSELECT * FROM users ORDER BY id;`, note: 'Uniqueness applies only to live rows. With a plain <code>UNIQUE (email)</code>, the re-signup would fail. The ON CONFLICT target needs the same <code>WHERE</code> as the partial index.' },
      { label: 'RLS per tenant', sql: `SET app.tenant_id = '1';\nSET ROLE app_user;\nSELECT * FROM invoices;            -- only tenant 1\nSELECT sum(amount) FROM invoices;  -- no WHERE needed\nRESET ROLE;\nSELECT count(*) AS as_owner FROM invoices;  -- superuser/owner bypasses RLS`, note: 'Row-Level Security (RLS) filters rows by policy. The table owner and superusers bypass it unless you add <code>FORCE ROW LEVEL SECURITY</code>. So the app must connect as a non-owner role.' },
      { label: 'UUIDv7 vs v4', sql: `SELECT uuidv7() AS v7, uuid_extract_timestamp(uuidv7()) AS v7_time,\n       gen_random_uuid() AS v4, uuid_extract_version(gen_random_uuid()) AS v4_version;\nSELECT pg_column_size(1::bigint) AS bigint_bytes, pg_column_size(gen_random_uuid()) AS uuid_bytes;`, note: '<code>uuidv7()</code> is built in from PG18, and this playground runs PG18. <code>uuid_extract_timestamp</code> exists since PG17. On PG16/17, generate v7 in the app.' },
      { label: 'Enum vs lookup table', sql: `ALTER TYPE order_status ADD VALUE IF NOT EXISTS 'cancelled' BEFORE 'shipped';\nSELECT 'paid'::order_status < 'shipped'::order_status AS sorts_by_declaration;\nSELECT code, label FROM order_status_lookup ORDER BY sort;\n-- then run this on its own (a new enum value can't be used in the transaction that added it):\n-- SELECT unnest(enum_range(NULL::order_status));`, note: 'An enum value takes 4 bytes and sorts in declaration order. You can add values but not remove them. A lookup table can hold labels and flags, and plain INSERT/UPDATE can edit it. The cost is a foreign key and maybe a join.' },
      { label: 'Audit columns trigger', sql: `CREATE TABLE IF NOT EXISTS notes (\n  id int PRIMARY KEY, body text,\n  created_at timestamptz NOT NULL DEFAULT now(),\n  updated_at timestamptz NOT NULL DEFAULT now());\nCREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$\nBEGIN NEW.updated_at := clock_timestamp(); RETURN NEW; END $$;\nCREATE OR REPLACE TRIGGER notes_touch BEFORE UPDATE ON notes\n  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();\nINSERT INTO notes (id, body) VALUES (1, 'v1') ON CONFLICT (id) DO NOTHING;\nUPDATE notes SET body = 'v2' WHERE id = 1;\nSELECT id, body, updated_at > created_at AS touched FROM notes;`, note: '<code>now()</code> returns the transaction start time. Inside one transaction, created_at and updated_at would be equal. So the trigger uses <code>clock_timestamp()</code> (the actual current time).' }
    ]
  },
  gotchas: [
    { trap: 'Soft delete + plain UNIQUE', code: `CREATE TABLE users (email text UNIQUE, deleted_at timestamptz);\n-- re-signup after soft delete → duplicate key`, why: 'The soft-deleted row still holds the email, so the new row violates the unique constraint.', fix: 'Use a partial unique index: <code>CREATE UNIQUE INDEX ON users (email) WHERE deleted_at IS NULL</code>. Also add a view or a default scope (<code>@SQLRestriction("deleted_at is null")</code>) so queries can’t forget the filter.' },
    { trap: 'Soft deletes and foreign keys', why: 'A soft-deleted parent still satisfies a foreign key (FK), and ON DELETE CASCADE never fires. Child rows of “deleted” customers stay live.', fix: 'Decide per relationship. Either cascade the soft delete in the service code, or move rows to an <code>_archive</code> table and hard-delete them.' },
    { trap: 'Random UUIDv4 primary keys on big, insert-heavy tables', why: 'Each insert hits a random leaf page of the primary key (PK) index. Once the index is bigger than RAM, many inserts need a disk read first. More pages get dirtied, so more full-page images go to the write-ahead log (WAL).', fix: 'Use a bigint identity, a UUIDv7, or another time-ordered id. PG18 has <code>uuidv7()</code> built in; before that, generate it in the app.' },
    { trap: 'Missing tenant_id in indexes and unique constraints', why: 'With shared tables, <code>UNIQUE (invoice_no)</code> applies across all tenants. Indexes that don’t start with tenant_id also scan other tenants’ rows.', fix: '<ul><li>Lead with tenant_id: <code>UNIQUE (tenant_id, invoice_no)</code>.</li><li>Same for indexes: <code>INDEX (tenant_id, created_at)</code>.</li><li>Include tenant_id in composite FKs, so a row can’t reference another tenant’s row.</li></ul>' },
    { trap: 'Enum values can’t be removed', why: '<code>ALTER TYPE … ADD VALUE</code> works, and since PG12 even inside a transaction. The new value can’t be used until commit, though. Removing a value means recreating the type.', fix: 'Use enums for small, stable sets, like the states of a status machine. Use a lookup table or a CHECK constraint for lists the business owns.' },
    { trap: 'Denormalized copies drift', why: 'One code path updates a cached <code>orders.total</code>, another forgets. The total stays wrong, and nothing reports it.', fix: '<ul><li>Maintain it in one place: a trigger, or the same transaction as the source change.</li><li>Or derive it: a generated column or a materialized view. PG18 adds virtual (computed-on-read) generated columns and makes them the default; write STORED to index one.</li><li>Add a periodic query that checks the copy against the source.</li></ul>' },
    { trap: 'timestamp without time zone for audit columns', why: 'It stores wall-clock time with no zone. Servers or JVMs in different zones then write values that can’t be compared.', fix: 'Use <code>timestamptz</code> for every point in time. See <a href="types-of-data.html">Types of data</a>.' }
  ],
  scenarios: [
    { title: 'Insert latency triples as the events table passes 300 GB',
      symptom: 'The 99th-percentile (p99) latency of <code>INSERT INTO events</code> rose from 2 ms to 20 ms over a few months. WAL volume per insert grew. The PK index outgrew RAM.',
      diagnose: `SELECT relname, pg_size_pretty(pg_relation_size(indexrelid)) AS size, idx_scan\nFROM pg_stat_user_indexes WHERE relname = 'events';\nSELECT blks_read, blks_hit FROM pg_stat_database WHERE datname = current_database();`,
      cause: 'The primary key defaults to <code>gen_random_uuid()</code>. Every insert needs a random leaf page of a 40 GB index, and most of those pages are not cached.<ul><li>Many inserts wait for a random disk read.</li><li>Page splits leave pages half-full.</li><li>Each newly dirtied page adds a full-page image to WAL.</li></ul>',
      fix: 'New tables use a time-ordered key. For the existing table, add a bigint identity or UUIDv7 column and make it the primary key. Keep the v4 column with its unique index only while clients still use it. That index still takes random inserts, so drop it when you can.',
      fixCode: `CREATE TABLE events (\n  id uuid PRIMARY KEY DEFAULT uuidv7(),   -- PG18+\n  ...\n);` },
    { title: 'Tenant A saw tenant B’s invoices',
      symptom: 'A support ticket arrives with a screenshot of another company’s invoice. A new endpoint used a repository method that forgot the tenant filter.',
      diagnose: `SELECT relname, relrowsecurity, relforcerowsecurity\nFROM pg_class WHERE relname IN ('invoices','customers','orders');`,
      cause: 'Isolation depended on every query remembering <code>WHERE tenant_id = ?</code>. There was no Row-Level Security (RLS), and the app connected as the table owner.',
      fix: '<ul><li>Enable RLS with a policy on every tenant table.</li><li>Connect as a role that doesn’t own the tables.</li><li>Set the tenant per transaction with <code>set_config(…, true)</code>. The <code>true</code> makes it transaction-local, so a pooled connection can’t carry it to the next request.</li></ul>',
      fixCode: `ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;\nALTER TABLE invoices FORCE ROW LEVEL SECURITY;\nCREATE POLICY tenant_isolation ON invoices\n  USING (tenant_id = current_setting('app.tenant_id')::int);\n-- per transaction, from the app:\nSELECT set_config('app.tenant_id', '42', true);` },
    { title: 'Schema-per-tenant: the migration that ran on 2,812 of 3,000 schemas',
      symptom: 'A Flyway run failed partway through. 188 tenants are still on the old schema version, and the app crashes for them.',
      diagnose: `SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'tenant_%';\nSELECT count(*) FROM pg_class;   -- millions of catalog rows`,
      cause: 'N schemas means N separate migrations, with no way to apply them all-or-nothing. The system catalog also grows huge, slowing pg_dump and planning.',
      fix: 'Short term: make migrations safe to re-run (idempotent), keep a version table per schema, and add a re-runner. Long term: consolidate into shared tables with tenant_id + RLS.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'asha@x.io is soft-deleted and ben@x.io is live. How many rows does the last query return?', code: `INSERT INTO users (email) VALUES ('asha@x.io'), ('ben@x.io')\nON CONFLICT (email) WHERE deleted_at IS NULL DO NOTHING;\nSELECT email FROM users WHERE deleted_at IS NULL ORDER BY email;`, options: ['1', '2', '3', 'Error: duplicate key'], answer: 1, explain: 'Asha’s new row is allowed, because the partial index ignores her deleted row. Ben’s duplicate is skipped. The live rows are asha@x.io (new) and ben@x.io: <b>2</b>.' },
    { kind: 'predict', q: 'As app_user with tenant 1, what does this return?', code: `SET app.tenant_id = '1';\nSET ROLE app_user;\nSELECT count(*), sum(amount) FROM invoices;`, options: ['3, 1349', '2, 350', '1, 999', '0, NULL'], answer: 1, explain: 'The policy hides tenant 2’s row, so you get <b>2 rows, 350</b>. As the owner or a superuser, you would see all 3.' },
    { kind: 'predict', q: 'Run as one batch (one transaction). What happens?', code: `ALTER TYPE order_status ADD VALUE 'cancelled' BEFORE 'shipped';\nSELECT 'cancelled'::order_status < 'shipped'::order_status AS lt;`, options: ['lt = true', 'lt = false', 'Error: enum types are closed', 'Error: the new value can’t be used in the same transaction'], answer: 3, explain: 'PG12+ allows <code>ADD VALUE</code> inside a transaction block. But the new value can’t be used until that transaction commits: <code>ERROR: unsafe use of new value "cancelled"</code>. Migration tools that wrap each file in a transaction hit this. After commit, the answer would be true (declaration order).' },
    { kind: 'concept', q: 'Table <code>order_lines(order_id, product_id, product_name, qty)</code> with key (order_id, product_id). Which normal form does product_name violate?', options: ['1NF', '2NF', '3NF', 'None'], answer: 1, explain: 'product_name depends on only <i>part</i> of the composite key, namely product_id. That partial dependency violates <b>2NF</b>.' },
    { kind: 'concept', q: 'An insert-heavy table will hold 2 billion rows. App servers must generate ids without a database round trip. Best key?', options: ['UUIDv4', 'UUIDv7 / Snowflake-style', 'serial (int4)', 'Natural key: email'], answer: 1, explain: 'You need app-generated and time-ordered: <b>UUIDv7</b> (16 B) or a Snowflake-style bigint (8 B). v4 is random, so inserts scatter across the index. serial is generated by the database, and int4 overflows at 2.1 billion.' },
    { kind: 'concept', q: 'Is storing <code>unit_price</code> on order_items (copied from products.price) a normalization violation?', options: ['Yes: duplicate of products.price', 'No: it is a different fact (the price at the time of sale)', 'Only in 3NF', 'Only if price is indexed'], answer: 1, explain: 'The product price changes over time. The price of a past sale must not. It is a <b>different fact</b>, so it belongs on the order line.' }
  ],
  interview: [
    { q: 'Explain 1NF, 2NF and 3NF with one example.', a: '<ul><li><b>1NF</b>: one atomic value per cell and no repeating groups. Example: no “items” list column.</li><li><b>2NF</b>: no non-key column depends on only part of a composite key. Example: product_name on order_lines depends only on product_id.</li><li><b>3NF</b>: no non-key column depends on another non-key column. Example: city depends on the customer, not on the order.</li></ul><p>Boyce-Codd normal form (BCNF) tightens 3NF for tables with overlapping candidate keys.</p>', lvl: 'core' },
    { q: 'When do you denormalize, and how do you keep it correct?', a: '<p>Denormalize when a measured, hot read pays for joins or aggregates on every request. Typical cases: counters, totals, “latest status”, search documents.</p><p>Keep it correct with a single writer in the same transaction, triggers, generated columns, or materialized views refreshed CONCURRENTLY. Then add reconciliation checks. For heavy analytics, a separate read model (Command Query Responsibility Segregation, CQRS, or a warehouse) beats denormalizing the transactional database.</p>', lvl: 'core' },
    { q: 'Soft deletes: pros, cons, and how to implement them properly.', a: '<p><b>Pros:</b> undo, audit, and references keep working. <b>Cons:</b></p><ul><li>Every query must filter.</li><li>Plain unique constraints break.</li><li>FK cascades don’t fire.</li><li>Tables bloat.</li><li>GDPR (EU privacy law) erasure still needs a hard delete.</li></ul><p><b>Implementation:</b> a <code>deleted_at timestamptz</code> column and partial unique indexes. Add partial indexes for hot queries (<code>WHERE deleted_at IS NULL</code>), a default scope in the object-relational mapper (ORM), and a purge job. Often an archive table is cleaner.</p>', lvl: 'core' },
    { q: 'Compare multi-tenancy models in Postgres.', a: '<ul><li><b>Shared tables + tenant_id (+ RLS):</b> scales to many tenants with one migration. Without RLS, one missed filter leaks data. Busy tenants slow others (noisy neighbors).</li><li><b>Schema per tenant:</b> separate namespaces, but the catalog bloats and you run N migrations. Practical up to hundreds or low thousands of tenants.</li><li><b>Database per tenant:</b> strongest isolation and easy per-tenant restore. But you run N pools and N migrations, which gets expensive at scale.</li><li><b>Hybrid:</b> shared tables, with big tenants moved to their own partition or shard.</li></ul>', fu: 'How do you pass the tenant to RLS through a connection pool? (Call set_config(\'app.tenant_id\', x, true) in each transaction.)', lvl: 'deep' },
    { q: 'bigserial vs UUIDv4 vs UUIDv7 vs Snowflake?', a: '<ul><li><b>bigint identity:</b> 8 B, sequential, generated by the database, guessable.</li><li><b>UUIDv4:</b> 16 B, random, generated anywhere. Inserts scatter across the index.</li><li><b>UUIDv7:</b> 16 B, time-ordered, generated anywhere. Built in as <code>uuidv7()</code> from PG18. It reveals the creation time.</li><li><b>Snowflake:</b> 8 B, roughly time-ordered, generated in the app. You must assign machine ids.</li></ul><p>Prefer identity over <code>serial</code>: it is SQL standard and has cleaner permissions.</p>', lvl: 'core' },
    { q: 'Postgres enum vs lookup table vs CHECK constraint?', a: '<ul><li><b>Enum:</b> compact, typed and ordered. Adding values is easy; removing them is hard.</li><li><b>Lookup table + FK:</b> editable at runtime, can carry metadata, works across systems.</li><li><b>CHECK on text:</b> simple. To change it, add the new CHECK as <code>NOT VALID</code>, then VALIDATE it.</li></ul><p>Choose by who owns the list: the code (enum or CHECK) or the business (table).</p>', lvl: 'core' },
    { q: 'Which audit columns do you add, and how do you fill them?', a: '<p>Add <code>created_at</code> and <code>updated_at</code>, both <code>timestamptz NOT NULL</code>. Maybe add <code>created_by</code> and <code>updated_by</code>. Fill updated_at with a trigger using <code>clock_timestamp()</code>. Alternatives are JPA <code>@CreationTimestamp</code> and <code>@UpdateTimestamp</code>, or Spring Data auditing. For full history, use a history table filled by triggers, temporal tables, or change data capture (CDC) with Debezium.</p>', lvl: 'core' },
    { q: 'Natural keys vs surrogate keys?', a: '<p>Natural keys (email, ISBN) change and get reused. Wide keys also get copied into every FK that points at them. Use a surrogate PK, and enforce the natural key with a UNIQUE constraint. Exceptions: small, stable code tables (ISO country codes) and join tables (a composite PK of two FKs).</p>', lvl: 'core' },
    { q: 'How do you model a polymorphic association (comments on posts OR photos)?', a: '<p>Avoid <code>(commentable_type, commentable_id)</code>: an FK can’t point at two tables, so nothing stops orphan ids. Options:</p><ul><li>Separate nullable FK columns plus <code>CHECK (num_nonnulls(post_id, photo_id) = 1)</code>.</li><li>Separate join tables, one per target.</li><li>A common parent (supertype) table that both posts and photos reference.</li></ul>', lvl: 'deep' }
  ],
  code: [
    { title: 'JPA: soft delete + auditing (Hibernate 6.3+)', lang: 'java', code: `@Entity
@SQLDelete(sql = "update users set deleted_at = now() where id = ?")
@SQLRestriction("deleted_at is null")              // Hibernate 6.3+, replaces @Where
@EntityListeners(AuditingEntityListener.class)
class User {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    String email;
    Instant deletedAt;
    @CreatedDate Instant createdAt;
    @LastModifiedDate Instant updatedAt;
}` , note: 'You still create the partial unique index in the migration. JPA annotations can’t express it.' },
    { title: 'Tenant context per transaction for RLS', lang: 'java', code: `@Transactional
public List<Invoice> invoices() {
    jdbc.queryForObject("select set_config('app.tenant_id', ?, true)",
        String.class, TenantContext.current().toString());   // true = local to this tx
    return repo.findAll();                                   // RLS filters
}` , note: 'Transaction-local settings are safe with Hikari and with PgBouncer transaction mode. A plain <code>SET</code> would stay on the connection for the next borrower.' }
  ]
});
