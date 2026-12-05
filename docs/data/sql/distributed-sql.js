IA.register({
  track: 'sql',
  slug: 'distributed-sql',
  title: 'Distributed SQL: when one primary isn’t enough',
  tagline: 'CockroachDB, Spanner and YugabyteDB copy every slice of data to several servers and make them vote (<b>consensus</b>). Writes survive the loss of a region. The price: every commit waits for a <b>round trip to a majority</b>. Aurora and Citus solve different problems. Most teams need read replicas and partitioning first.',
  tldr: {
    problem: '“We need to scale” leads teams to distributed SQL. They get 50–200 ms commits, new failure modes and a bigger bill. Often their write rate fits on one Postgres server.',
    model: 'The database splits data into ranges (CockroachDB) or tablets (YugabyteDB). Each range has 3–5 copies (replicas) that run a consensus protocol, Raft or Paxos. One replica is the leader. A write commits once a <b>majority</b> of replicas has it in their log. Commit latency = client→leader time + leader→nearest majority time. During a network split, the minority side stops accepting writes: it picks consistency over availability (CP). Even with no split, you pay latency for consistency (PACELC).',
    hook: '“Aurora is distributed, so it scales writes, right?” No. Aurora distributes <b>storage</b>: 6 copies over 3 Availability Zones (AZs, separate data centers in one region). There is still one writer instance.',
    facts: [
      { v: '2/3', l: 'replicas must save a write before it commits. With replicas in 3 regions, the commit waits for the region nearest the leader.' },
      { v: '1', l: 'writer instance in an Aurora cluster. Storage is shared and replicated, but writes are not split across servers.' },
      { v: '6', l: 'copies of Aurora data across 3 AZs. A write needs 4 of the 6 to confirm.' }
    ]
  },
  intro: {
    what: 'A normal database runs on one main server (the <b>primary</b>) that handles all writes. <b>Distributed SQL</b> databases spread the data over many servers, often in several regions. They keep several copies of each piece. They still speak SQL and support transactions, so the app sees “one database”. The catch: several machines must agree on every write before it is confirmed.',
    analogy: { icon: '🗳️', title: 'A committee that must vote', text: 'One manager (a single primary) approves requests instantly. If the manager is off sick, nothing gets approved. A committee of three in different cities keeps working when one member is unreachable. But every approval needs at least two votes, and the phone calls between cities take time.' },
    steps: [
      { t: 'Split the data', d: 'The database cuts each table into ranges of keys. Different ranges live on different servers, so writes spread out.' },
      { t: 'Copy each range', d: 'Each range has 3 (or 5) copies. One copy is the <b>leader</b> that orders the writes.' },
      { t: 'Vote on each write', d: 'The leader sends the write to the other copies. It waits until a <b>majority</b> (2 of 3) has stored it. Then the write is committed. This is the Raft consensus protocol.' },
      { t: 'Pay for distance', d: 'If the copies sit in different regions, each vote crosses an ocean and adds 70–200 ms. So multi-region writes are slower, and you place data near its users.' },
      { t: 'Go deeper', d: 'More on how data is split and copied: <a href="sharding-strategies.html">sharding &amp; consistent hashing</a> and <a href="quorum-tunable-consistency.html">quorums &amp; tunable consistency</a>.' }
    ],
    widget: 'distributed-sql-intro',
    terms: [
      ['replica', 'A copy of the data on another server.'],
      ['consensus (Raft / Paxos)', 'A protocol that makes replicas agree on the order of writes. It works as long as a majority is reachable.'],
      ['leader / leaseholder', 'The replica that orders writes for a range. In CockroachDB, the leaseholder also serves consistent reads.'],
      ['partition (network)', 'Servers that are running but cannot reach each other.'],
      ['shard', 'One piece of a table that was split across servers.']
    ]
  },
  visual: {
    title: 'A Raft write across regions',
    caption: 'Choose where the client is, where the range’s leader is, and where the replicas sit. Press Play to watch the write travel, the majority vote, and the latency add up. Round-trip times (RTTs) between regions are illustrative.'
  },
  extras: [
    { id: 'distributed-sql-pacelc', title: 'CAP and PACELC, visually', label: 'CAP / PACELC', caption: 'Cut the link between regions (a partition) and choose how the system behaves. Then heal the link and see the everyday trade-off: latency vs consistency.' },
    { id: 'distributed-sql-matrix', title: 'Which “distributed” is it?', label: 'Products', caption: 'Five products that people often group together, though they solve different problems. The first row is the baseline to compare against. Filter, or click a header to sort.' }
  ],
  playground: {
    setup: `
-- Citus-style idea in plain Postgres: hash "shards" by tenant, range partitions by time
CREATE TABLE orders (tenant_id int NOT NULL, id bigint NOT NULL, created_at date NOT NULL, amount numeric,
  PRIMARY KEY (tenant_id, id)) PARTITION BY HASH (tenant_id);
CREATE TABLE orders_s0 PARTITION OF orders FOR VALUES WITH (MODULUS 3, REMAINDER 0);
CREATE TABLE orders_s1 PARTITION OF orders FOR VALUES WITH (MODULUS 3, REMAINDER 1);
CREATE TABLE orders_s2 PARTITION OF orders FOR VALUES WITH (MODULUS 3, REMAINDER 2);
INSERT INTO orders SELECT 1 + g % 6, g, date '2026-01-01' + (g % 90), (g * 7) % 500 FROM generate_series(1, 600) g;
CREATE TABLE events (id bigint, at timestamptz NOT NULL, kind text) PARTITION BY RANGE (at);
CREATE TABLE events_2026_01 PARTITION OF events FOR VALUES FROM ('2026-01-01 00:00+00') TO ('2026-02-01 00:00+00');
CREATE TABLE events_2026_02 PARTITION OF events FOR VALUES FROM ('2026-02-01 00:00+00') TO ('2026-03-01 00:00+00');
CREATE TABLE events_2026_03 PARTITION OF events FOR VALUES FROM ('2026-03-01 00:00+00') TO ('2026-04-01 00:00+00');
INSERT INTO events SELECT g, timestamptz '2026-01-01 00:00+00' + g * interval '2 hours', 'click' FROM generate_series(0, 1000) g;
ANALYZE;`,
    presets: [
      { label: 'Where tenants live', sql: `SELECT tableoid::regclass AS shard, count(*), array_agg(DISTINCT tenant_id) AS tenants\nFROM orders GROUP BY 1 ORDER BY 1;`, note: 'With few keys, hash placement is uneven: one “shard” holds 3 tenants and 300 rows. Citus does the same across servers, with many more shards (32 by default).' },
      { label: 'Single-shard query', sql: `EXPLAIN (COSTS OFF)\nSELECT sum(amount) FROM orders WHERE tenant_id = 4;`, note: 'The WHERE clause filters on the distribution key, so Postgres scans only one partition. Citus would route this query to one worker server.' },
      { label: 'Fan-out query', sql: `EXPLAIN (COSTS OFF)\nSELECT sum(amount) FROM orders WHERE created_at >= '2026-03-01';`, note: 'There is no tenant filter, so Postgres scans every partition. In a sharded cluster, the query goes to every server and the results are merged (scatter-gather).' },
      { label: 'Time partitions', sql: `EXPLAIN (COSTS OFF)\nSELECT count(*) FROM events\nWHERE at >= '2026-02-10 00:00+00' AND at < '2026-02-20 00:00+00';`, note: 'With range partitions on time, Postgres scans only February. Partitioning on one server often removes the pressure to shard.' },
      { label: 'Archive a month', sql: `ALTER TABLE events DETACH PARTITION events_2026_01;\nSELECT count(*) FROM events;`, note: 'Detach (or drop) a whole partition to remove old data without a huge DELETE. No dead rows are left behind, so VACUUM has no extra work.' }
    ]
  },
  gotchas: [
    { trap: 'Expecting single-region latency from a multi-region cluster', why: 'With replicas in three regions, every write waits for the leader plus at least one other region. Reads from the leaseholder are fast only for clients near it.', fix: 'Use the locality features to keep each user’s data in the user’s region:<ul><li>CockroachDB <code>REGIONAL BY ROW</code> and <code>GLOBAL</code> tables</li><li>Spanner leader placement</li><li>YugabyteDB tablespaces</li></ul>' },
    { trap: 'Calling Aurora “horizontally scalable writes”', why: 'Standard Aurora has one writer instance. Its new idea is the storage layer: a log-based store copied 6 ways across 3 Availability Zones (AZs). Reads scale out with up to 15 replicas. Writes do not.', fix: 'To scale writes for Postgres on AWS, consider sharding (Citus, or Aurora PostgreSQL Limitless Database) or distributed SQL such as Aurora DSQL (GA 2025). Aurora Global Database adds read replicas in other regions, not writers.' },
    { trap: 'Picking a bad distribution key in Citus', why: 'Citus places rows by a distribution column. If common queries do not filter on it, every query goes to all workers. Joins between tables distributed on different keys must move rows between servers.', fix: '<ul><li>Distribute by the tenant or entity id that most queries use.</li><li>Distribute related tables on the same key, so their shards sit together (co-location).</li><li>Make small shared tables reference tables, copied to every server.</li></ul>' },
    { trap: 'Assuming Postgres-compatible means Postgres', why: 'CockroachDB and YugabyteDB speak the Postgres wire protocol. They differ in default isolation level, supported extensions, sequences, schema-change (DDL) behavior and performance.', fix: 'Run your ORM and migration tool against the target early. Prefer UUIDs or hash-sharded keys over sequential keys, which send all inserts to one range.' },
    { trap: 'Sequential primary keys on a range-partitioned store', why: 'Ever-increasing keys send every insert to the last range. One leader takes all the writes while the others idle (a hotspot).', fix: 'In CockroachDB or YugabyteDB, use random UUIDs or hash-sharded indexes. In Spanner, avoid key prefixes that always increase.' },
    { trap: 'Retry storms under serializable isolation', why: 'CockroachDB defaults to SERIALIZABLE isolation. When transactions conflict, it aborts one with serialization_failure (40001), a retryable error. Apps that do not retry show these errors to users.', fix: '<ul><li>Wrap each transaction in a retry loop with backoff.</li><li>Keep transactions short.</li><li>Reduce contention on hot rows.</li><li>Use READ COMMITTED (24.1+) where serializable is not needed.</li></ul>' }
  ],
  scenarios: [
    { title: 'Checkout p99 jumped from 15 ms to 220 ms after “going multi-region”',
      symptom: 'Every write from Europe and Asia became slow after the cluster spread over us-east, eu-west and ap-south. The 99th-percentile (p99) latency rose ~15x.',
      cause: 'All tables kept the default placement, so the range leaders stayed in us-east. EU and Asia clients paid a cross-ocean round trip to reach the leader. Then the leader waited for a second region to vote.',
      fix: 'Make user-owned tables <code>REGIONAL BY ROW</code>, which puts each row’s leader in the user’s home region. Make reference data <code>GLOBAL</code>. Transactions that span regions stay slow.',
      fixCode: `ALTER DATABASE shop SET PRIMARY REGION "us-east1";\nALTER DATABASE shop ADD REGION "europe-west1";\nALTER TABLE carts SET LOCALITY REGIONAL BY ROW;` },
    { title: 'A region outage: writes kept working in two regions, failed in one',
      symptom: 'During a network partition, users routed to ap-south saw errors on every write. Writes in us-east and eu-west continued.',
      cause: 'This is consistency-first (CP) behavior working as designed. ap-south was on the minority side and could not reach a Raft majority. It refused writes rather than let its data diverge.',
      fix: 'The database needs no fix. Make clients fail over to a healthy region. Decide per table whether the business prefers availability (which needs a different store) or consistency.' },
    { title: 'Team migrated to distributed SQL for 2,000 writes/s',
      symptom: 'Costs tripled and latency doubled. The team spends whole sprints on retry handling and hot ranges.',
      cause: 'Nobody measured the requirement that forced the move. 2,000 writes/s fits on one tuned Postgres primary. The read load needed replicas, and the biggest table needed partitioning.',
      fix: 'Write the requirement down with numbers. Move back to Postgres with read replicas and partitioning. Or keep distributed SQL only for data that needs writes in several regions.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'With the seed data, which partition holds tenant 3?', code: `SELECT DISTINCT tableoid::regclass\nFROM orders WHERE tenant_id = 3;`, options: ['orders_s0', 'orders_s1', 'orders_s2', 'all three'], answer: 1, explain: 'Hash partitioning puts all rows of one key in one partition. Tenant 3 is in <b>orders_s1</b>, alone, as the “Where tenants live” preset shows.' },
    { kind: 'predict', q: 'How many events remain visible after detaching January?', code: `ALTER TABLE events DETACH PARTITION events_2026_01;\nSELECT count(*) FROM events;`, options: ['1001', '629', '372', '0'], answer: 1, explain: 'There are 1001 events, 372 of them in January. The detached table still exists, but it is no longer part of <code>events</code>. 1001 − 372 = <b>629</b>.' },
    { kind: 'concept', q: 'Replicas sit in us-east (leader), eu-west and ap-south. Round trip (RTT) leader→eu = 75 ms, leader→ap = 190 ms. The client is next to the leader. Roughly how long until commit?', options: ['~1 ms', '~75 ms', '~190 ms', '~265 ms'], answer: 1, explain: 'A majority of 3 is the leader plus one follower. The leader waits only for the fastest follower (eu-west): <b>~75 ms</b> plus local work.' },
    { kind: 'concept', q: 'Under CAP, what does a CP system do on the minority side of a partition?', options: ['Accepts writes and merges them later', 'Refuses writes (and consistent reads) until it can reach a majority', 'Switches to eventual consistency automatically', 'Shuts down the majority side'], answer: 1, explain: 'A consistency-first (CP) system commits nothing without a majority. Availability-first (AP) systems keep accepting writes on both sides and reconcile later, for example with last-writer-wins.' },
    { kind: 'concept', q: 'Aurora PostgreSQL vs CockroachDB: which statement is right?', options: ['Both shard writes across nodes', 'Aurora has one writer with shared replicated storage; CockroachDB spreads ranges with Raft leaders on many nodes', 'Aurora uses Raft across regions', 'CockroachDB has a single writer'], answer: 1, explain: 'Aurora distributes storage, not the server that runs writes. CockroachDB spreads both data and range leaders across nodes.' },
    { kind: 'concept', q: 'Which requirement truly needs distributed SQL rather than Postgres + replicas + partitioning?', options: ['Reads from three continents with low latency', 'A 3 TB table', 'Strongly consistent writes accepted in several regions, surviving a region loss without data loss', '5,000 writes/s'], answer: 2, explain: 'Global reads need regional replicas. Big tables need partitioning. 5,000 writes/s fit on one server. Only strongly consistent writes in several regions, surviving a network split, force consensus replication.' }
  ],
  interview: [
    { q: 'Explain how a write commits in CockroachDB or YugabyteDB.', a: '<ol><li>The key’s range (tablet) has a Raft group, typically 3 replicas.</li><li>The node the client talks to (the gateway) routes the write to the range’s leader (leaseholder).</li><li>The leader appends the write to its log and sends it to the followers.</li><li>Once a majority has saved it, the entry is committed and applied. The client gets an acknowledgment.</li></ol><p>A multi-range transaction also writes a transaction record and provisional writes (intents), resolved at commit: two-phase commit on top of Raft.</p>', fu: 'Why 3 or 5 replicas and not 4? (4 survives the same single failure as 3, but needs 3 votes.)', lvl: 'core' },
    { q: 'What is PACELC and why is it more useful than CAP?', a: '<p>CAP only describes behavior during a network Partition: choose Availability or Consistency. PACELC adds: <b>E</b>lse (no partition), choose <b>L</b>atency or <b>C</b>onsistency. Distributed SQL is PC/EC: it waits for a majority even when nothing is broken. Dynamo-style stores are typically PA/EL: fast local writes, reconciled later. PACELC describes the everyday cost, not only the rare outage.</p>', lvl: 'core' },
    { q: 'How does Spanner provide external consistency?', a: '<p>External consistency means commit order matches real-time order. Spanner runs Paxos per split and uses TrueTime, a clock API backed by GPS and atomic clocks with a bounded error. A transaction picks a commit timestamp, then waits out the clock error (“commit wait”) before releasing its result.</p><p>CockroachDB instead uses hybrid logical clocks with a maximum clock offset. A read that hits an uncertain timestamp restarts.</p>', lvl: 'deep' },
    { q: 'Aurora: what is distributed and what is not?', a: '<p><b>Distributed:</b> storage, a log-based service. 10 GB segments, 6 copies across 3 Availability Zones (AZs), write quorum 4 of 6, read quorum 3 of 6. The writer ships only redo log records.</p><p><b>Not distributed:</b> compute. One writer plus up to 15 readers share the storage volume. Failover is fast and replica lag is low, but writes do not scale out. Global Database adds readers in other regions, typically under 1 s behind.</p><p>For write scale-out AWS offers Limitless Database (sharding) and Aurora DSQL (distributed SQL).</p>', lvl: 'deep' },
    { q: 'When would you choose Citus?', a: '<p>Choose Citus for multi-tenant SaaS or real-time analytics where almost every query filters on one key (tenant_id, device_id). You stay on Postgres, with its extensions and tools.</p><ul><li>Distributed tables are sharded by that key.</li><li>Tables sharded on the same key join locally (co-location).</li><li>Reference tables are copied to every node.</li></ul><p>Weak spot: queries and transactions that span many shards.</p>', lvl: 'core' },
    { q: 'You are asked to “make the database global”. What do you ask first?', a: '<ul><li>Is it global <b>reads</b> or global <b>writes</b>?</li><li>For a region loss, how much data may we lose (Recovery Point Objective, RPO) and how long may we be down (Recovery Time Objective, RTO)?</li><li>Which data must be strongly consistent across regions, and which can be regional or eventual?</li><li>Data residency (GDPR) constraints?</li><li>Latency budget per operation?</li></ul><p>Most answers lead to regional replicas plus a home region per user, not consensus writes everywhere.</p>', lvl: 'core' },
    { q: 'How do you reduce latency in a multi-region distributed SQL deployment?', a: '<ul><li>Place leaders near the writers: regional-by-row tables, or leader preferences per partition.</li><li>Use global tables for reference data that is mostly read.</li><li>Read from a nearby follower (follower or bounded-staleness reads) where slightly stale data is fine.</li><li>Keep each transaction inside one region.</li><li>Batch writes.</li></ul>', lvl: 'deep' },
    { q: 'What changes for an application moving from Postgres to CockroachDB?', a: '<ul><li>SERIALIZABLE is the default, so the client must retry on serialization_failure (40001). READ COMMITTED exists since 24.1.</li><li>Primary keys change: avoid sequences, use UUIDs or hash-sharded keys.</li><li>Some Postgres features and extensions are missing.</li><li>EXPLAIN output differs.</li><li>Schema changes run online but asynchronously.</li><li>Latency depends on where the data is placed.</li></ul>', lvl: 'deep' },
    { q: 'Read replicas + partitioning: how far do they get you?', a: '<p>Very far.</p><ul><li>Replicas scale reads and keep analytics off the primary.</li><li>Partitioning keeps big tables manageable: queries skip partitions, old data drops cheaply, indexes stay smaller.</li><li>A bigger server (vertical scaling) handles a lot of writes.</li></ul><p>What they do not give you: more than one writer. Or writes that survive a region loss with zero data loss and automatic failover to another region.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Retry loop for serializable conflicts (Spring)', lang: 'java', code: `@Retryable(
  retryFor = { TransientDataAccessException.class },   // SQLSTATE 40001 maps to a transient exception
  maxAttempts = 5,
  backoff = @Backoff(delay = 20, multiplier = 2, random = true))
@Transactional
public void transfer(UUID from, UUID to, BigDecimal amt) {
  accounts.debit(from, amt);
  accounts.credit(to, amt);
}
// The retry must wrap the WHOLE transaction: put @Retryable on an outer bean
// method (or order the advisors) so each attempt starts a fresh transaction.`, note: 'Needed for CockroachDB (SERIALIZABLE by default), and for Postgres when you use SERIALIZABLE. Uses Spring Retry. Spring Framework 7+ has its own <code>@Retryable</code> with different attributes.' }
  ]
});
