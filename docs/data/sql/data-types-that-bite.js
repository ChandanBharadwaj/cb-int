IA.register({
  track: 'sql',
  slug: 'data-types-that-bite',
  title: 'Data types that bite',
  tagline: 'A wrong column type doesn’t fail on day one. It fails later: at month-end close (<code>float</code> money), at the first daylight saving time (DST) switch (<code>timestamp</code>), or when id 2,147,483,648 arrives (<code>serial</code>). Here are the six that cause the most trouble.',
  tldr: {
    problem: 'Teams pick column types once, in a migration nobody reviews, and the types outlive three app rewrites. Changing a type later rewrites the table under a lock that blocks reads and writes.',
    model: 'Use <b>numeric</b> for money, <b>timestamptz</b> for moments, <b>text</b> (plus a CHECK) for strings, <b>jsonb</b> for documents and <b>bigint identity</b> for keys. Avoid <code>money</code>, plain <code>timestamp</code> for events, and <code>serial</code>.',
    hook: '“Why does the report say the order was placed at 03:00?” Someone stored a moment in <code>timestamp without time zone</code>.',
    facts: [
      { v: '0.1 + 0.2 ≠ 0.3', l: 'in float8. Postgres 12+ prints <code>0.30000000000000004</code>. With numeric the sum is exactly 0.3' },
      { v: '8 bytes, no zone', l: 'what timestamptz stores: one instant in Coordinated Universal Time (UTC). A zone applies only on input and output' },
      { v: '2.1 billion', l: 'the maximum of <code>int</code> and <code>serial</code> (2,147,483,647). Busy tables reach it. Use <code>bigint</code>' }
    ]
  },
  intro: {
    what: 'Every column has a <b>data type</b>. It decides which values the column accepts and how they behave in math, sorting and comparisons. Some types look alike but behave very differently. A <i>float</i> is approximate; a <i>numeric</i> is exact. A <i>timestamp</i> may or may not know its time zone.',
    analogy: { icon: '📏', title: 'Measuring cups', text: 'A kitchen scale (numeric) gives the exact grams. A cup measure (float) is quick but approximate: fine for flour, wrong for medicine. Picking a column type means picking the measuring tool before you know what you will measure.' },
    steps: [
      { t: 'Money: numeric, never float', d: 'A float is binary and cannot hold 0.1 exactly. The small errors add up.', code: 'SELECT 0.1::float8 + 0.2::float8 AS f,\n       0.1::numeric + 0.2::numeric AS n;' },
      { t: 'Moments: timestamptz', d: 'It stores one absolute instant. Postgres shows it in your session’s time zone.', code: "SELECT now()::timestamptz;   -- e.g. 2026-01-15 14:00:00+00" },
      { t: 'Strings: text', d: 'In Postgres, <code>text</code> and <code>varchar(n)</code> have the same speed and storage. The <code>n</code> is only a length check.' },
      { t: 'Ids: bigint identity', d: 'The SQL-standard way to number rows automatically (Postgres 10+, written PG10+).', code: 'CREATE TABLE t (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY);' }
    ],
    terms: [
      ['numeric(p, s)', 'An exact decimal with p digits in total and s digits after the point.'],
      ['float8 / double precision', 'A binary floating-point number: fast but approximate.'],
      ['timestamptz', 'Timestamp with time zone. Stores an absolute moment as UTC.'],
      ['timestamp', 'Timestamp without time zone. Stores a wall-clock reading with no zone attached.'],
      ['identity column', 'A column filled from a sequence (a counter object). The SQL-standard replacement for serial.'],
      ['jsonb', 'JSON that Postgres parses once and stores in a binary form. You can index it.']
    ]
  },
  visual: {
    title: 'One 09:00, two column types, two time zones',
    caption: 'Pick the writer’s and reader’s session time zones, then press Play. timestamptz keeps the instant. timestamp keeps only a clock reading, so the reader can’t tell which moment it meant.'
  },
  extras: [
    { id: 'data-types-that-bite-float', title: 'numeric vs float: watch the drift', label: 'Float drift', caption: 'Add 0.1 many times. The exact decimal stays exact. The double picks up a small rounding error on every addition.' }
  ],
  playground: {
    setup: `
CREATE TABLE prices (id int PRIMARY KEY, f float8, n numeric(12,2), m money);
INSERT INTO prices VALUES (1, 0.1, 0.1, 0.1), (2, 0.2, 0.2, 0.2);
CREATE TABLE events (id int PRIMARY KEY, at_tz timestamptz, at_local timestamp);
SET TimeZone = 'America/New_York';
INSERT INTO events VALUES (1, '2026-01-15 09:00', '2026-01-15 09:00');
SET TimeZone = 'UTC';
CREATE TABLE s_old (id serial PRIMARY KEY, v text);
CREATE TABLE s_new (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, v text);
CREATE TABLE docs (j json, jb jsonb);
INSERT INTO docs VALUES ('{"b":1, "a":2, "a":3}', '{"b":1, "a":2, "a":3}');`,
    presets: [
      { label: 'float vs numeric', sql: `SELECT sum(f) AS float_sum, sum(n) AS numeric_sum,\n       sum(f) = 0.3 AS float_eq, sum(n) = 0.3 AS numeric_eq\nFROM prices;`, note: 'The float8 sum is 0.30000000000000004, so it does not equal 0.3.' },
      { label: 'timestamptz shift', sql: `SET TimeZone = 'Asia/Kolkata';\nSELECT at_tz::text, at_local::text FROM events;\nSET TimeZone = 'UTC';\nSELECT at_tz::text, at_local::text FROM events;`, note: 'Written in New York at 09:00. timestamptz shows 19:30+05:30 in Kolkata and 14:00+00 in UTC. timestamp shows 09:00 everywhere.' },
      { label: 'AT TIME ZONE', sql: `SELECT (at_tz AT TIME ZONE 'Europe/Berlin')::text AS berlin_wallclock,   -- → timestamp\n       (at_local AT TIME ZONE 'America/New_York')::text AS as_instant    -- → timestamptz\nFROM events;`, note: '<code>AT TIME ZONE</code> converts between the two types, in opposite directions.' },
      { label: 'varchar(n) vs text', sql: `CREATE TABLE v (a varchar(5), b text CHECK (length(b) <= 5));\nINSERT INTO v VALUES ('hello', 'hello');\nSELECT pg_column_size(a) AS a_bytes, pg_column_size(b) AS b_bytes FROM v;\nINSERT INTO v VALUES ('hello!', 'x');`, note: 'Both use the same storage. Input that is too long fails with “value too long for type character varying(5)”.' },
      { label: 'money', sql: `SELECT m, m * 3 AS triple, m / 3 AS third, sum(m) OVER () AS total\nFROM prices;`, note: 'The output format depends on the <code>lc_monetary</code> setting. A database holds one currency. Dividing by an integer truncates to the cent.' },
      { label: 'serial vs identity', sql: `INSERT INTO s_old (id, v) VALUES (1, 'manual');      -- allowed: sequence not advanced\nINSERT INTO s_old (v) VALUES ('auto');               -- duplicate key! seq gives 1\n`, note: 'serial lets you skip the sequence, so a later insert collides with your id. Try the same on s_new: <code>GENERATED ALWAYS</code> rejects an explicit id unless you write <code>OVERRIDING SYSTEM VALUE</code>.' },
      { label: 'json vs jsonb', sql: `SELECT j::text, jb::text, j->>'a' AS json_a, jb->>'a' AS jsonb_a FROM docs;`, note: 'json keeps the original text, key order and duplicates. jsonb normalizes and keeps the last duplicate key.' }
    ]
  },
  gotchas: [
    { trap: 'Money in float / double', code: `SELECT 0.1::float8 + 0.2::float8;   -- 0.30000000000000004`, why: 'Binary floating point can’t represent most decimal fractions exactly. Sums drift, equality checks fail, and layers that round separately disagree by a cent.', fix: '<ul><li>In Postgres, use <code>numeric(12,2)</code> or integer cents in a <code>bigint</code>.</li><li>In Java, use <code>BigDecimal</code>.</li><li>Use float only for measurements where approximation is fine.</li></ul>' },
    { trap: 'timestamp for moments in time', code: `created_at timestamp DEFAULT now()   -- now() converted to the SESSION zone, then the zone discarded`, why: 'The stored value depends on the <code>TimeZone</code> of whichever session wrote it. Servers, JDBC (Java Database Connectivity) drivers and cron jobs often differ. DST makes some local times happen twice and others never.', fix: 'Use <code>timestamptz</code> for events. If you need to show the user’s own local time, keep their zone in a separate column.' },
    { trap: '“timestamptz stores the time zone”', why: 'It doesn’t. It stores a UTC instant. The <code>+05:30</code> in the output is the reader’s session zone, not the writer’s.', fix: 'If you need the original zone or offset, store it in another column, for example a <code>text</code> zone name from the IANA time zone database such as <code>Europe/Berlin</code>.' },
    { trap: 'varchar(n) as a performance optimization', why: 'In Postgres, <code>text</code>, <code>varchar</code> and <code>varchar(n)</code> have identical storage and speed. <code>char(n)</code> pads values with spaces and is usually slower. The length limit is a business rule, and changing it needs a migration.', fix: '<ul><li>Use <code>text</code>.</li><li>For a limit, add <code>CHECK (length(x) &lt;= n)</code>. It is easy to change, and <code>NOT VALID</code> skips checking old rows.</li><li>Raising a varchar(n) limit, or switching to text, doesn’t rewrite the table. Lowering it does.</li></ul>' },
    { trap: 'The money type', why: '<ul><li>Its output and parsing depend on the <code>lc_monetary</code> locale setting.</li><li>It holds one currency and a fixed number of decimal places.</li><li>A dump can restore wrong values under a different locale.</li></ul>', fix: 'Use <code>numeric</code> plus a currency column (<code>char(3)</code> holding the ISO 4217 code, such as EUR).' },
    { trap: 'serial: int overflow and sequence ownership surprises', code: `id serial   -- int4: dies at 2,147,483,647`, why: '<ul><li><code>serial</code> is a 4-byte <code>int</code>, so it runs out at 2,147,483,647.</li><li>Its sequence is a separate object, so grants and dumps can drift.</li><li>Explicit ids skip the sequence, and later generated ids collide with them.</li></ul>', fix: 'Use <code>bigint GENERATED ALWAYS AS IDENTITY</code> (PG10+). Identity columns and sequences both leave gaps when a transaction rolls back. Never rely on ids being contiguous.' },
    { trap: 'json instead of jsonb', why: '<ul><li><code>json</code> re-parses the text on every access.</li><li>It can’t use a GIN (Generalized Inverted Index) index.</li><li>It has no equality operator, so DISTINCT and GROUP BY fail on it.</li></ul>', fix: 'Use <code>jsonb</code>, unless you must keep the exact input text (for signatures, or an audit log of raw payloads).' }
  ],
  scenarios: [
    { title: 'Inserts start failing: “integer out of range” at 3 a.m.',
      symptom: 'Every insert into <code>events</code> fails with <code>nextval: reached maximum value of sequence</code> or “integer out of range”.',
      diagnose: `SELECT last_value, (SELECT max_value FROM pg_sequences WHERE sequencename = 'events_id_seq')\nFROM events_id_seq;`,
      cause: 'A <code>serial</code> (4-byte int) key reached 2,147,483,647 after years of growth. Gaps from rollbacks and caching made it come sooner.',
      fix: '<ul><li>Short term: no clean fix. A stopgap restarts the sequence at negative values, buying 2.1 billion more ids if no code assumes ids are positive.</li><li>Long term: add a bigint column, backfill in batches, then swap. A plain <code>ALTER COLUMN TYPE bigint</code> rewrites the table under an ACCESS EXCLUSIVE lock, blocking all reads and writes.</li><li>Monitor sequence usage.</li></ul>',
      fixCode: `SELECT schemaname, sequencename, last_value::numeric / max_value AS used\nFROM pg_sequences ORDER BY used DESC NULLS LAST LIMIT 10;` },
    { title: 'Orders show up on the wrong day in the EU report',
      symptom: 'Orders placed at 23:30 in Berlin land on the next or previous day, depending on who runs the report.',
      diagnose: `SELECT current_setting('TimeZone');\nSELECT data_type FROM information_schema.columns WHERE table_name='orders' AND column_name='created_at';`,
      cause: 'The column is <code>timestamp</code>. App servers in different zones wrote their local wall-clock times. <code>date_trunc(\'day\', …)</code> then grouped those times inconsistently.',
      fix: 'Convert the column to timestamptz. Interpret existing values in the zone they were written in. Then group by day in an explicit zone.',
      fixCode: `ALTER TABLE orders ALTER COLUMN created_at TYPE timestamptz\n  USING created_at AT TIME ZONE 'UTC';   -- the zone the old values were written in\nSELECT date_trunc('day', created_at, 'Europe/Berlin'), count(*) FROM orders GROUP BY 1;  -- 3-arg date_trunc: PG12+` },
    { title: 'Ledger off by €0.01 after a currency conversion',
      symptom: 'Daily reconciliation finds sums one cent off from the payment provider’s.',
      diagnose: `SELECT id, amount, amount::numeric(12,2) FROM ledger WHERE amount <> round(amount::numeric, 2);`,
      cause: 'Conversion rates and amounts were stored as <code>double precision</code>. Summing thousands of rounded doubles drifted by a cent.',
      fix: '<ul><li>Store amounts as <code>numeric(12,2)</code> and rates as <code>numeric(18,8)</code>.</li><li>Round once, at one defined point.</li><li>Use the rounding rule finance specifies (banker’s rounding or half-up).</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this return?', code: `SELECT 0.1::float8 + 0.2::float8 = 0.3::float8 AS f, 0.1 + 0.2 = 0.3 AS n;`, options: ['true, true', 'false, true', 'false, false', 'true, false'], answer: 1, explain: 'Postgres types untyped literals like <code>0.1</code> as numeric, so the second sum is exact. The float8 sum is 0.30000000000000004.' },
    { kind: 'predict', q: 'The row was written in New York at 09:00. What hour does the reader see for <code>at_tz</code>?', code: `SET TimeZone = 'Asia/Kolkata';\nSELECT extract(hour FROM at_tz) AS h_tz, extract(hour FROM at_local) AS h_local FROM events;`, options: ['9 and 9', '19 and 9', '14 and 9', '19 and 19'], answer: 1, explain: '09:00 in New York (EST, UTC−5) is 14:00 UTC, which is 19:30 in Kolkata (IST, UTC+5:30). timestamp has no zone, so it stays 9.' },
    { kind: 'predict', q: 'What happens?', code: `INSERT INTO s_new (id, v) VALUES (10, 'x');`, options: ['inserted with id 10', 'inserted with id 1', 'ERROR: cannot insert a non-DEFAULT value into column "id"', 'ERROR: duplicate key'], answer: 2, explain: '<code>GENERATED ALWAYS</code> rejects explicit values unless you add <code>OVERRIDING SYSTEM VALUE</code>.' },
    { kind: 'predict', q: 'What does this return?', code: `SELECT '{"a":1,"a":2}'::json ->> 'a' AS j, '{"a":1,"a":2}'::jsonb ->> 'a' AS jb;`, options: ['1, 1', '2, 2', '1, 2', '2, 1'], answer: 1, explain: 'Both return the last duplicate. jsonb stores only the last key. json keeps both, but <code>-&gt;&gt;</code> picks the last match. Print the whole value to see the difference.' },
    { kind: 'predict', q: 'What is stored?', code: `CREATE TABLE r (x numeric(6,2));\nINSERT INTO r VALUES (1.005), (2.675);\nSELECT x FROM r;`, options: ['1.00, 2.67', '1.01, 2.68', '1.00, 2.68', '1.005, 2.675'], answer: 1, explain: 'numeric rounds exactly, with ties going away from zero: <b>1.01, 2.68</b>. In float8, 2.675 is really 2.67499999…, so it would round down.' },
    { kind: 'predict', q: 'How many bytes does each stored value take?', code: `CREATE TABLE cs (v varchar(10), t text, c char(10));\nINSERT INTO cs VALUES ('hello', 'hello', 'hello');\nSELECT pg_column_size(v) AS v, pg_column_size(t) AS t, pg_column_size(c) AS c FROM cs;`, options: ['6, 6, 11', '10, 5, 10', '5, 5, 5', '9, 9, 14'], answer: 0, explain: 'varchar and text each take a 1-byte length header plus 5 bytes. char(10) pads the value to 10 characters, so it takes 11 bytes.' }
  ],
  interview: [
    { q: 'Why not use double precision for money?', a: '<p>A double (IEEE 754 floating point) stores binary fractions. In base 2, 0.1 repeats forever, so Postgres stores an approximation. The errors add up across sums and conversions. Use <code>numeric</code> (exact, any precision, slower) or integer minor units such as cents in a <code>bigint</code>.</p>', fu: 'When is numeric too slow? (Heavy analytics over billions of rows. Then use integer cents.)', lvl: 'core' },
    { q: 'What exactly does timestamptz store?', a: '<p>A 64-bit count of microseconds since 2000-01-01 UTC. On input, Postgres reads a value without an explicit offset in the session <code>TimeZone</code>. On output, it converts the value to the session <code>TimeZone</code>. No zone is stored.</p>', lvl: 'core' },
    { q: 'When is timestamp without time zone correct?', a: '<p>For wall-clock values not tied to one instant:</p><ul><li>“The store opens at 09:00 local.”</li><li>A calendar date and time, such as a birthday.</li><li>A future appointment in a zone whose rules may change. Store local time plus the IANA zone name, and compute the instant late.</li></ul>', lvl: 'deep' },
    { q: 'How do JDBC and Java types map to these?', a: '<p>Map <code>OffsetDateTime</code>/<code>Instant</code> to timestamptz and <code>LocalDateTime</code> to timestamp. The Postgres JDBC driver (pgJDBC) supports <code>setObject(i, OffsetDateTime)</code> and <code>getObject(i, OffsetDateTime.class)</code>, which returns the value in UTC. Set <code>hibernate.jdbc.time_zone=UTC</code> to avoid conversions through the JVM’s default zone.</p>', lvl: 'deep' },
    { q: 'text vs varchar(n) vs char(n) in Postgres?', a: '<p>text and varchar share the same variable-length storage format (varlena). varchar(n) only adds a length check. char(n) pads values with spaces, ignores trailing spaces when comparing, and is usually slower. Prefer text with a CHECK constraint.</p>', lvl: 'core' },
    { q: 'serial vs identity?', a: '<p>serial is a shorthand for an int column, a sequence, a <code>DEFAULT nextval(…)</code> and an ownership link. Identity (PG10+) is SQL standard and belongs to the column, so permissions and dumps behave. <code>GENERATED ALWAYS</code> blocks accidental manual ids. Neither is transactional: rollbacks leave gaps.</p>', lvl: 'core' },
    { q: 'How do you change a column type on a large table with low downtime?', a: '<p><code>ALTER COLUMN TYPE</code> usually rewrites the table and its indexes under an ACCESS EXCLUSIVE lock. Binary-compatible changes (varchar(n) to text, a larger n) skip the rewrite. For a big table:</p><ul><li>Add a new column and write to both (trigger or app).</li><li>Backfill in batches.</li><li>Build indexes <code>CONCURRENTLY</code>.</li><li>Swap in a short transaction.</li></ul>', lvl: 'deep' },
    { q: 'json vs jsonb, and when json?', a: '<ul><li><b>jsonb:</b> parsed binary. Drops duplicate keys, whitespace and key order. Has GIN indexes, equality and containment operators.</li><li><b>json:</b> exact input text. Cheaper to write, re-parsed on every access.</li></ul><p>Use json only when the exact text matters.</p>', lvl: 'core' },
    { q: 'What surprises are there with interval arithmetic?', a: '<p>Months have no fixed length: <code>\'2026-01-31\'::date + interval \'1 month\'</code> gives 2026-02-28. Adding <code>\'1 day\'</code> to a timestamptz across a DST switch keeps the local clock time, so the step is 23 or 25 hours. Adding <code>\'24 hours\'</code> adds exactly 24 hours.</p>', lvl: 'deep' },
    { q: 'Why might a UUID primary key be a type that bites?', a: '<p>Random UUIDv4 keys (universally unique identifiers) land at random spots in the B-tree. Inserts touch many pages, so cache hit rates drop and the write-ahead log (WAL) grows with full-page writes. Time-ordered UUIDv7 or bigint identity avoid this. PG18 has a native <code>uuidv7()</code>; before that, generate it in the app.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Entity types that don’t bite', lang: 'java', code: `@Entity
public class Order {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY)    // bigint identity column
  private Long id;
  @Column(precision = 12, scale = 2) private BigDecimal amount;   // numeric(12,2)
  private Instant createdAt;                                      // timestamptz
  @JdbcTypeCode(SqlTypes.JSON) private Map<String, Object> attrs; // jsonb
}
// application.yml
// spring.jpa.properties.hibernate.jdbc.time_zone: UTC`, note: 'For batch inserts, prefer <code>SEQUENCE</code> with a pooled optimizer: IDENTITY turns off Hibernate’s JDBC insert batching.' },
    { title: 'Reading timestamptz with JDBC', lang: 'java', code: `try (PreparedStatement ps = conn.prepareStatement("select created_at from orders where id = ?")) {
  ps.setLong(1, 42);
  ResultSet rs = ps.executeQuery(); rs.next();
  OffsetDateTime t = rs.getObject(1, OffsetDateTime.class);   // UTC offset from pgJDBC
  Instant i = t.toInstant();
}` }
  ]
});
