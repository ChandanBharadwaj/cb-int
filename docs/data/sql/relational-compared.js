IA.register({
  track: 'sql',
  slug: 'relational-compared',
  title: 'Postgres vs MySQL vs Oracle vs SQL Server',
  tagline: 'All four speak SQL and pass ACID tests (atomicity, consistency, isolation, durability). They differ in <b>where rows live</b> (heap vs clustered index) and <b>where old row versions live</b> (table vs undo log). Licensing, replication and ecosystem differ too. These differences decide which incidents you will have.',
  tldr: {
    problem: 'Feature lists miss what actually goes wrong in production. Postgres tables bloat with old row versions. InnoDB and Oracle grow undo logs instead. Primary key design matters more in some engines. Replication and the license bill differ too.',
    model: 'Postgres: an unordered <b>heap</b>, plus indexes that point at physical row addresses (tuple IDs, TIDs). Old versions stay <b>in the table</b> until VACUUM cleans them up. InnoDB: the table <b>is</b> a B-tree on the primary key (PK). Secondary indexes point at the PK, and old versions go to an <b>undo log</b>. Oracle: heap by default, with old versions in undo. SQL Server: clustered index by default, with optional row versioning.',
    hook: '“Why is a UUID primary key worse in MySQL than in Postgres?” Because InnoDB stores rows in PK order, so random keys insert all over the table. It also copies the PK into every secondary index.',
    facts: [
      { v: '2', l: 'B-tree descents for an InnoDB secondary-index lookup: first the secondary index, then the clustered PK index. A covering index skips the second' },
      { v: 'RC', l: 'Read Committed (RC) is the default isolation level in Postgres, Oracle and SQL Server. InnoDB defaults to Repeatable Read' },
      { v: '$0', l: 'license cost for Postgres (PostgreSQL License) and MySQL Community (GPLv2). Oracle and SQL Server charge per core or per user, plus paid options' }
    ]
  },
  intro: {
    what: 'A <b>relational database</b> stores data in tables and answers SQL queries. The four most widely used are <b>PostgreSQL</b>, <b>MySQL</b> (with its InnoDB storage engine), <b>Oracle Database</b> and <b>Microsoft SQL Server</b>. For everyday SQL they look almost the same. Under the hood, they store rows and old row versions differently. They are also licensed and operated very differently.',
    analogy: { icon: '📚', title: 'Two ways to shelve books', text: 'A <b>heap</b> is a library that puts each new book wherever there is space. Its card catalog says “shelf 3, slot 7”. A <b>clustered index</b> is a library that keeps books sorted by ID on the shelves. Its title catalog says “ID 42”, and you then search the sorted shelves for 42.' },
    steps: [
      { t: 'Same SQL on the surface', d: 'Tables, joins, transactions and indexes work in all four. Dialects differ in details: upsert syntax, identity columns, date functions. (MySQL 8.0.20+ prefers a row alias over <code>VALUES()</code>.)', code: "-- Postgres\nINSERT INTO t VALUES (1,'a') ON CONFLICT (id) DO UPDATE SET v = EXCLUDED.v;\n-- MySQL\nINSERT INTO t VALUES (1,'a') ON DUPLICATE KEY UPDATE v = VALUES(v);" },
      { t: 'Where rows live', d: 'Postgres, and Oracle by default, put rows in an unordered <b>heap</b>. InnoDB, and SQL Server by default, keep the table sorted by its primary key. That layout is a <b>clustered index</b>.' },
      { t: 'Where old versions live', d: 'All four can let readers see a consistent snapshot while others write. This is multi-version concurrency control (MVCC). Postgres keeps old versions <b>in the table</b>. InnoDB and Oracle keep them in an <b>undo log</b>. SQL Server needs row versioning turned on for this.' },
      { t: 'Cost and ecosystem', d: 'Postgres is free and very extensible. MySQL Community is free, and Oracle sells an Enterprise edition. Oracle Database and SQL Server are commercial, with strong tooling and paid options.' }
    ],
    widget: 'relational-compared-intro',
    terms: [
      ['heap', 'Table storage with no order. Rows go wherever there is free space; indexes point at their physical location.'],
      ['clustered index', 'The table itself is a B-tree sorted by a key (usually the PK). The leaf pages hold the full rows.'],
      ['TID / ROWID', 'A physical row address (page, slot). Postgres calls it a TID, shown as <code>ctid</code>. Oracle calls it ROWID.'],
      ['MVCC', 'Multi-version concurrency control: readers see a snapshot of old versions instead of waiting for writers.'],
      ['undo log', 'A separate area that stores “before images” of changed rows, so old snapshots can be rebuilt.'],
      ['VACUUM', 'Postgres’s cleanup of dead row versions left in the table after UPDATE and DELETE.']
    ]
  },
  visual: {
    title: 'Same query, different engines',
    caption: 'Pick an engine and a scenario. <b>Secondary-index lookup</b> compares a heap with row addresses against a clustered PK. <b>UPDATE + old snapshot</b> shows where the old version goes and what cleans it up.'
  },
  extras: [
    { id: 'relational-compared-matrix', title: 'Comparison matrix', label: 'Matrix', caption: 'Filter by area or search. Only well-established facts are listed. Check current editions and pricing before a real decision.' }
  ],
  playground: {
    setup: `
CREATE TABLE acct (id int PRIMARY KEY, owner text, balance int) WITH (fillfactor = 100);
INSERT INTO acct VALUES (3,'Chen',100),(1,'Asha',100),(5,'Eve',100),(2,'Ben',100),(4,'Dina',100);`,
    presets: [
      { label: 'Heap order', sql: `-- rows sit in insertion order, not PK order\nSELECT ctid, id, owner FROM acct;`, note: '<code>ctid</code> is the row’s physical address: (page, slot). Postgres stores rows in a heap. Without ORDER BY, you get whatever order the scan finds.' },
      { label: 'UPDATE = new tuple', sql: `SELECT ctid, xmin, id, balance FROM acct WHERE id = 1;\nUPDATE acct SET balance = 80 WHERE id = 1;\nSELECT ctid, xmin, id, balance FROM acct WHERE id = 1;`, note: 'The ctid changes. The UPDATE wrote a new version, and the old one is now dead until VACUUM removes it. <code>xmin</code> is the ID of the transaction that created a version. InnoDB would instead update the row in place and copy the old value to undo.' },
      { label: 'Every update adds a version', sql: `UPDATE acct SET balance = balance - 1 WHERE id = 2;\nUPDATE acct SET balance = balance - 1 WHERE id = 2;\nUPDATE acct SET balance = balance - 1 WHERE id = 2;\nSELECT ctid, id, balance FROM acct ORDER BY id;`, note: 'Three updates of one row create three new tuples (row versions): slot numbers keep growing. A hot row updated thousands of times per second is why VACUUM tuning matters.' },
      { label: 'Index-only scan', sql: `SET enable_seqscan = off;\nEXPLAIN SELECT id FROM acct WHERE id = 3;`, note: 'Postgres can answer from the index alone when the visibility map marks the page all-visible. That map is a per-table bitmap of pages whose rows all transactions can see. InnoDB gets the same effect when a secondary index covers all needed columns.' },
      { label: 'CLUSTER (one-time)', sql: `CLUSTER acct USING acct_pkey;\nSELECT ctid, id FROM acct;`, note: '<code>CLUSTER</code> rewrites the table in PK order once. Postgres does not maintain that order: new rows go into free space again. So this is not a clustered index.' },
      { label: 'Default isolation', sql: `SHOW default_transaction_isolation;`, note: 'Postgres, Oracle and SQL Server default to READ COMMITTED. MySQL InnoDB defaults to REPEATABLE READ.' }
    ]
  },
  gotchas: [
    { trap: 'Random UUID primary keys in InnoDB', why: 'InnoDB stores rows in PK order, so random keys insert all over the clustered tree. That causes page splits (a full page is cut in two) and poor cache use. The PK is also copied into every secondary index, so a 16-byte key (or a 36-character string) makes them all larger.', fix: 'Use a BIGINT auto-increment key, or a time-ordered UUID (UUIDv7) stored as BINARY(16). Postgres suffers less (indexes point at heap addresses), but random keys still scatter the PK B-tree. PG18 adds a built-in <code>uuidv7()</code> function.' },
    { trap: 'Long transactions: bloat in Postgres, undo growth in InnoDB/Oracle', why: 'Every engine must keep old versions while an old snapshot might need them. Postgres keeps dead tuples in the table that VACUUM cannot remove. InnoDB grows its undo history. Oracle may fail queries with ORA-01555 (“snapshot too old”).', fix: 'Alert on transaction age in every engine: <code>pg_stat_activity.xact_start</code> in Postgres, history list length in InnoDB. In Postgres, also set <code>idle_in_transaction_session_timeout</code>.' },
    { trap: 'Assuming REPEATABLE READ means the same thing everywhere', why: 'InnoDB Repeatable Read (RR) uses a snapshot for plain reads. But <b>locking reads</b> (SELECT … FOR UPDATE) and UPDATE see the latest committed row. InnoDB also takes gap locks, which lock the space between index entries. Postgres RR is snapshot isolation. On conflicting updates it raises serialization_failure (40001), and the app must retry.', fix: 'Test your concurrency patterns on the target engine. Do not port isolation assumptions.' },
    { trap: 'SQL Server readers blocking writers', why: 'In the on-premises product, the default READ COMMITTED makes readers take shared locks. So reports can block updates. Row versioning is opt-in there (Azure SQL Database turns it on by default).', fix: 'Enable <code>READ_COMMITTED_SNAPSHOT</code> (Read Committed Snapshot Isolation, RCSI). Old versions then go to the version store: in tempdb, or in the database itself with Accelerated Database Recovery (ADR).' },
    { trap: 'License costs that scale with cores', why: 'Oracle and SQL Server Enterprise are licensed per core or per processor. Features such as partitioning, Real Application Clusters (RAC) or advanced compression can be separately priced options. Bigger hardware raises the bill.', fix: 'Model the license cost per environment (prod, disaster recovery, staging) before choosing. Check which options you actually need.' },
    { trap: 'Expecting MySQL-style multi-primary out of the box in Postgres', why: 'Core Postgres has physical streaming replication, with one writable primary, and logical replication (PG10+). It has no built-in conflict resolution for several writable primaries.', fix: 'Use one primary plus standbys, managed by Patroni or a cloud service. If you truly need writes in several regions, look at distributed SQL.' }
  ],
  scenarios: [
    { title: 'InnoDB insert throughput halves after switching to UUID keys',
      symptom: 'After a move from BIGINT to <code>CHAR(36)</code> UUID primary keys, insert latency doubled and the buffer pool hit rate dropped. Secondary indexes grew 3×.',
      cause: 'Random PKs split clustered-index pages all over the tree. And InnoDB stores the 36-byte PK in every secondary index entry.',
      fix: 'Switch to a time-ordered key (UUIDv7 or a sequence), stored as <code>BINARY(16)</code> or BIGINT. If you need unguessable IDs, keep a random public ID in a separate unique column.' },
    { title: 'Postgres table grows to 10× its live size',
      symptom: 'A queue table with 2 GB of live data takes 20 GB on disk. Sequential scans slow down. Autovacuum runs constantly but never catches up.',
      diagnose: `SELECT pid, xact_start, state, left(query, 60)\nFROM pg_stat_activity\nWHERE xact_start < now() - interval '10 minutes';`,
      cause: 'A reporting session held a transaction open for hours. VACUUM cannot remove dead tuples that its snapshot might still need. So every update added bloat that could not be cleaned.',
      fix: '<ul><li>End the long transaction, and set <code>idle_in_transaction_session_timeout</code>.</li><li>Move reporting to a replica (with <code>hot_standby_feedback</code> on, the bloat moves back to the primary).</li><li>Reclaim space with pg_repack, which rewrites the table online.</li></ul>',
      fixCode: `ALTER SYSTEM SET idle_in_transaction_session_timeout = '5min';\nSELECT pg_reload_conf();` },
    { title: 'Oracle nightly report fails with ORA-01555',
      symptom: 'On busy nights, a 3-hour report fails near the end with “snapshot too old”.',
      cause: 'The report rebuilds old rows from before-images in undo. Heavy writes had already overwritten that undo.',
      fix: '<ul><li>Increase undo retention and undo size, or guarantee retention.</li><li>Make the report faster.</li><li>Or run it on a standby or reporting copy.</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'With the seed data, what is the ctid of Asha’s row (id 1) after this UPDATE?', code: `UPDATE acct SET balance = 80 WHERE id = 1;\nSELECT ctid FROM acct WHERE id = 1;`, options: ['(0,2)', '(0,6)', '(0,1)', '(1,1)'], answer: 1, explain: 'Five rows fill slots 1–5 of page 0. Asha was inserted second, at (0,2). The update writes a new tuple in the next free slot on the same page: <b>(0,6)</b>.' },
    { kind: 'predict', q: 'Without ORDER BY, which id comes first?', code: `SELECT id FROM acct LIMIT 1;`, options: ['1 (lowest PK)', '3 (first inserted)', '5 (highest PK)', 'Random each time'], answer: 1, explain: 'Postgres stores rows in a heap. A sequential scan reads page 0 slot 1 first, which holds the first inserted row: <b>3</b>. (In InnoDB, a full scan follows the clustered PK order.) Never rely on either order: use ORDER BY.' },
    { kind: 'concept', q: 'In InnoDB, a secondary index on <code>email</code> stores which pointer in its leaves?', options: ['A physical page/slot address', 'The primary key value', 'A hash of the row', 'Nothing; it holds the full row'], answer: 1, explain: 'InnoDB secondary indexes store the PK value. A lookup descends the secondary index, then the clustered PK index. In exchange, rows can move during page splits without any secondary index changing.' },
    { kind: 'concept', q: 'Where does Postgres keep the old version of a row after an UPDATE?', options: ['In an undo log', 'In the table heap, as a dead tuple', 'In WAL only', 'In tempdb'], answer: 1, explain: 'Postgres writes a new tuple and keeps the old one in the heap until VACUUM removes it. That is why bloat and VACUUM tuning are Postgres-specific skills.' },
    { kind: 'concept', q: 'A company needs one database for a regulated bank core with existing Oracle DBAs and RAC licenses. Migrating to Postgres saves license fees. Strongest reason to stay for now?', options: ['Postgres is slower', 'The team’s operational expertise and existing HA design (RAC, Data Guard) are proven; migration risk outweighs savings in the short term', 'Postgres has no transactions', 'Oracle is the only one with SQL'], answer: 1, explain: 'Team skill and migration risk are real requirements. A good answer includes a plan: move new, lower-risk services to Postgres first, and build expertise there.' },
    { kind: 'concept', q: 'Which change most reduces InnoDB secondary-index size?', options: ['Adding more secondary indexes', 'Changing the PK from CHAR(36) UUID to BIGINT', 'Using REPEATABLE READ', 'Increasing the buffer pool'], answer: 1, explain: 'Every secondary index entry contains the PK. Shrinking the PK from 36 bytes to 8 bytes shrinks every secondary index.' }
  ],
  interview: [
    { q: 'Explain heap tables vs clustered indexes, and what it means for PK design.', a: '<ul><li><b>Heap</b> (Postgres, Oracle default): rows go anywhere. Every index points at a physical address (TID or ROWID). The PK index is just another index.</li><li><b>Clustered</b> (InnoDB always, SQL Server by default): the table is the PK B-tree. Secondary indexes store the PK.</li></ul><p>So in InnoDB the PK should be <b>small and increasing</b>, and range scans on the PK are very cheap. In Postgres, an update that moves a row must update every index, unless it is a Heap-Only Tuple (HOT) update. PK choice affects fewer things there.</p>', fu: 'How does SQL Server handle a table without a clustered index? (It is a heap. Nonclustered indexes then point at a row identifier, the RID.)', lvl: 'core' },
    { q: 'Compare MVCC in Postgres and InnoDB. Which operational problems does each create?', a: '<p><b>Postgres</b>: UPDATE writes a new tuple, and old ones stay in the heap until VACUUM. Problems: table and index bloat, autovacuum tuning, and transaction ID wraparound. Transaction IDs are 32-bit, so old rows must be “frozen” before the counter wraps.</p><p><b>InnoDB and Oracle</b>: update in place, and copy the before-image to undo. Problems: undo history grows with long transactions, and reads slow down as they walk version chains. Oracle can raise ORA-01555.</p><p>Long-running transactions hurt both designs.</p>', lvl: 'deep' },
    { q: 'What are HOT updates and why do they matter?', a: '<p>A Heap-Only Tuple (HOT) update happens when no indexed column changes and the new version fits on the same page. Postgres then links the new version from the old one and adds no index entries. That cuts index writes and bloat. A lower <code>fillfactor</code> leaves free room on each page, which makes HOT more likely for frequently updated tables.</p>', lvl: 'deep' },
    { q: 'Compare the replication options.', a: '<ul><li><b>Postgres</b>: physical streaming (async or sync) for high availability and read replicas. Logical replication (PG10+) for selected tables, upgrades and change data capture. Failover via Patroni or managed services.</li><li><b>MySQL</b>: binlog replication (async or semi-sync) with global transaction IDs (GTIDs). Group Replication / InnoDB Cluster for automated failover.</li><li><b>Oracle</b>: Data Guard (physical standby; reads on it need the paid Active Data Guard). GoldenGate (logical). RAC is a shared-disk cluster, not geo-replication.</li><li><b>SQL Server</b>: Always On Availability Groups, log shipping, transactional replication.</li></ul>', lvl: 'core' },
    { q: 'When would you pick each of the four?', a: '<ul><li><b>Postgres</b>: the default for new systems. It is free and extensible (PostGIS, pgvector, TimescaleDB, Citus), has strong SQL, and every cloud offers it.</li><li><b>MySQL</b>: an existing MySQL estate or expertise, simple high-volume OLTP, mature tooling (Vitess for sharding).</li><li><b>Oracle</b>: an existing enterprise estate, RAC or Data Guard requirements, vendor apps certified only on Oracle, a team of Oracle DBAs.</li><li><b>SQL Server</b>: Microsoft and .NET shops, tight integration with Windows and Active Directory, the Microsoft BI tools, Azure.</li></ul>', lvl: 'core' },
    { q: 'Why is the Postgres extension ecosystem an architectural advantage?', a: '<p>Extensions add types, index methods and functions inside the same transactional engine. Examples: PostGIS (geospatial), pgvector (vectors), pg_trgm (fuzzy text), TimescaleDB (time series), Citus (sharding), pg_partman, pg_stat_statements. So you can often avoid a second store and its sync problems. Check which extensions your managed provider supports.</p>', lvl: 'core' },
    { q: 'How does licensing affect architecture?', a: '<p>Per-core licenses push teams onto a few big servers. They also discourage replicas, since each standby may need a license, depending on use. Free engines make read replicas, test environments and per-service databases cheap. Include disaster recovery, staging and paid options in the cost model.</p>', lvl: 'deep' },
    { q: 'What is the InnoDB “double lookup”, and how do you avoid it?', a: '<p>A secondary-index lookup returns a PK. Finding the row then needs a second descent, through the clustered index. A <b>covering index</b> avoids it. InnoDB secondary indexes already include the PK columns. So an index on <code>(email)</code> covers <code>SELECT id FROM users WHERE email=?</code>. For wider queries, add the other needed columns to the index.</p>', lvl: 'deep' },
    { q: 'You are migrating from MySQL to Postgres. What breaks?', a: '<ul><li>Default isolation changes from Repeatable Read to Read Committed.</li><li>String comparisons differ in case sensitivity and collation.</li><li><code>ON DUPLICATE KEY</code> becomes <code>ON CONFLICT</code>.</li><li>AUTO_INCREMENT becomes identity columns or sequences.</li><li>Postgres rejects zero dates and implicit type conversions that MySQL allows. GROUP BY rules differ.</li><li>Operations change: VACUUM, and connection pooling with PgBouncer, because Postgres uses a process per connection.</li></ul>', lvl: 'deep' }
  ],
  code: [
    { title: 'PK strategy that works on both engines', lang: 'java', code: `@Entity
@Table(name = "orders")
public class Order {
  // Sequence-based BIGINT: compact and increasing -> good for InnoDB's clustered index,
  // and lets Hibernate batch inserts in Postgres (IDENTITY disables JDBC insert batching).
  @Id
  @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "order_seq")
  @SequenceGenerator(name = "order_seq", sequenceName = "order_seq", allocationSize = 50)
  private Long id;

  // Public, unguessable id kept separate from the clustered key
  @Column(name = "public_id", nullable = false, unique = true, updatable = false)
  private UUID publicId = UUID.randomUUID();
}`, note: 'MySQL has no sequences, so Hibernate emulates <code>SEQUENCE</code> with a table, which contends under concurrent inserts. On MySQL, use IDENTITY (AUTO_INCREMENT) instead: it is also small and increasing.' }
  ]
});
