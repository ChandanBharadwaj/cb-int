IA.register({
  track: 'sql',
  slug: 'sharding-strategies',
  title: 'Sharding & consistent hashing',
  tagline: 'Sharding splits one logical table across many database servers. The <b>shard key</b> and the <b>placement scheme</b> (range, hash, directory, consistent hashing) decide whether load spreads evenly, whether queries hit one shard or all of them, and how much data moves when you add a node.',
  tldr: {
    problem: 'One primary can no longer absorb the writes or hold the data. Sharding fixes that, but a poor shard key creates hot shards, scatter-gather queries and painful cross-shard transactions, and naive <code>hash % N</code> placement moves almost every row when N changes.',
    model: 'Route each row by its shard key: <b>range</b> (contiguous key intervals, good for scans, prone to hot tails), <b>hash</b> (even spread, no range scans), or a <b>directory</b> lookup (flexible, extra hop). <b>Consistent hashing</b> places nodes and keys on a ring so adding a node moves only ~1/N of keys; <b>virtual nodes</b> smooth the spread.',
    hook: 'Choose the shard key so the hottest queries and transactions touch <b>one shard</b>: usually the tenant or the aggregate root (customer_id, account_id).',
    facts: [
      { v: '~1/N', l: 'share of keys that move when adding the N-th node with consistent hashing (vs ~(N−1)/N with hash mod N)' },
      { v: '16,384', l: 'hash slots in Redis Cluster: keys map to slots (CRC16 mod 16384), slots map to nodes' },
      { v: '32', l: 'default <code>citus.shard_count</code> per distributed table in Citus' }
    ]
  },
  intro: {
    what: '<b>Sharding</b> means splitting a table’s rows across several independent database servers (shards). Each row goes to exactly one shard, chosen by a <b>shard key</b> such as <code>customer_id</code>. Queries that include the key go to one shard; queries without it must ask all of them.',
    analogy: { icon: '🏬', title: 'Bank branches', text: 'A bank with too many customers for one branch opens several. Customers A–F go to branch 1 (range), or a formula on the account number picks the branch (hash), or a front desk keeps a lookup book (directory). Moving customers when a new branch opens is the hard part.' },
    steps: [
      { t: 'Pick a shard key', d: 'High cardinality, present in most queries, and spreads load. Tenant id or customer id is typical.' },
      { t: 'Pick a placement scheme', d: 'Range: key intervals per shard. Hash: hash(key) decides. Directory: a lookup table maps key → shard.' },
      { t: 'Route queries', d: 'A router (application, proxy like Vitess VTGate, or coordinator like Citus) sends key-bearing queries to one shard and fans out the rest.', code: "-- single shard\nSELECT * FROM orders WHERE customer_id = 42;\n-- every shard (scatter-gather)\nSELECT count(*) FROM orders WHERE status = 'open';" },
      { t: 'Plan for growth', d: 'Adding shards must move data. Consistent hashing or many small fixed slots/shards keep the moved fraction small.' }
    ],
    widget: 'sharding-strategies-intro',
    terms: [
      ['shard', 'One server (or replica set) that owns a subset of the rows.'],
      ['shard key', 'The column whose value decides which shard owns a row.'],
      ['hot key', 'A single key receiving a disproportionate share of traffic.'],
      ['scatter-gather', 'A query sent to all shards whose results are merged.'],
      ['vnode', 'Virtual node: one physical node appears at many points on the hash ring.'],
      ['resharding', 'Changing the number of shards or moving key ranges between them.']
    ]
  },
  visual: {
    title: 'Hash ring: add and remove nodes',
    caption: 'Keys (dots) belong to the first node clockwise. Add or remove a node and see which keys move. The counter compares consistent hashing with <code>hash % N</code>. Turn on virtual nodes to even out the load.'
  },
  playground: {
    setup: `
CREATE TABLE orders (id bigint, customer_id int, total numeric) PARTITION BY HASH (customer_id);
CREATE TABLE orders_p0 PARTITION OF orders FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE orders_p1 PARTITION OF orders FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE orders_p2 PARTITION OF orders FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE orders_p3 PARTITION OF orders FOR VALUES WITH (MODULUS 4, REMAINDER 3);
INSERT INTO orders SELECT g, 1 + (g % 200), (g % 97) FROM generate_series(1, 2000) g;`,
    presets: [
      { label: 'Rows per hash partition', sql: `SELECT tableoid::regclass AS shard, count(*) AS rows,\n       count(DISTINCT customer_id) AS customers\nFROM orders GROUP BY 1 ORDER BY 1;`, note: 'Hash partitioning spreads 200 customers roughly evenly. Each partition stands in for a shard on another server (Citus does exactly this across nodes).' },
      { label: 'Single-shard vs scatter', sql: `EXPLAIN (COSTS OFF) SELECT * FROM orders WHERE customer_id = 42;\nEXPLAIN (COSTS OFF) SELECT * FROM orders WHERE total > 90;`, note: 'With the key, pruning leaves one partition. Without it, every partition is scanned: in a sharded cluster that is a fan-out to every node.' },
      { label: 'mod N reshuffle', sql: `-- how many customers change bucket going from 4 to 5 buckets with hash % N?\nSELECT count(*) FILTER (WHERE abs(hashint4(c)) % 4 <> abs(hashint4(c)) % 5) AS moved,\n       count(*) AS total\nFROM generate_series(1, 200) c;`, note: 'About 80% move: that is why systems use consistent hashing, or many fixed slots (Redis 16,384, Citus shards) that are moved whole between nodes.' }
    ]
  },
  gotchas: [
    { trap: 'Range-sharding on a monotonically increasing key', code: 'shard by created_at  /  shard by auto-increment id', why: 'All new writes land on the last range: one hot shard while the rest idle. Range splits (HBase, Spanner, CockroachDB) keep chasing the tail.', fix: 'Shard by hash, or by a high-cardinality key like tenant_id; if you must range-shard by time, prefix with a hash bucket.' },
    { trap: 'Using <code>hash(key) % N</code> directly', why: 'Changing N remaps about (N−1)/N of all keys (going 4 → 5 moves ~80%), so a resize means migrating nearly the whole dataset and cold caches.', fix: 'Consistent hashing with vnodes, or a fixed large number of logical shards/slots mapped to physical nodes via a directory; move whole slots.' },
    { trap: 'Assuming hashing removes hot keys', why: 'Hashing spreads <i>keys</i>, not <i>traffic</i>. One celebrity account or flash-sale SKU still lands on one shard.', fix: 'Cache the hot key, split it (key#0..key#k write sharding with read aggregation), or isolate big tenants on dedicated shards via a directory.' },
    { trap: 'Cross-shard joins and transactions as an afterthought', why: 'A join between tables sharded on different keys becomes a network shuffle; a transaction across shards needs 2PC (slower, blocking on coordinator failure) or isn’t atomic at all (Vitess defaults to best-effort multi-shard commits).', fix: 'Co-locate related tables on the same key (Citus <code>colocate_with</code>, Vitess same keyspace + vindex), replicate small reference tables to every shard, use sagas/outbox for cross-aggregate workflows.' },
    { trap: 'Global unique constraints and sequences', why: 'Each shard enforces uniqueness only locally. A UNIQUE(email) not including the shard key can’t be enforced across shards; per-shard sequences collide.', fix: 'Include the shard key in unique constraints, use a lookup table/vindex for global uniqueness, and generate ids with UUIDv7/Snowflake-style ids.' },
    { trap: 'Sharding too early', why: 'Sharding adds routing, rebalancing, cross-shard query and operational cost forever. A single Postgres primary with read replicas, partitioning and a bigger box often lasts far longer than expected.', fix: 'Exhaust vertical scaling, indexing, replicas, caching and archival first; design a tenant-shaped key now so sharding later is possible (see <a href="partitioning.html">partitioning</a>).' }
  ],
  scenarios: [
    { title: 'One shard at 95% CPU, others at 20%', symptom: 'After launching an enterprise customer, one Citus worker is saturated.', diagnose: 'Per-shard query stats show one tenant_id generating 60% of load.', cause: 'Hash sharding by tenant puts the whole huge tenant on one shard.', fix: 'Isolate the tenant onto its own shard/node.', fixCode: "-- Citus: give tenant 42 its own shard, then move it to a fresh node\nSELECT isolate_tenant_to_new_shard('orders', 42, cascade_option => 'CASCADE');\nSELECT citus_move_shard_placement(<shardid>, 'w1', 5432, 'w9', 5432);", lang: 'sql' },
    { title: 'Cache hit rate collapses after adding a cache node', symptom: 'Adding a 5th Memcached node made DB load spike 5×.', cause: 'Client used <code>hash(key) % N</code>: ~80% of keys now map to a different node and miss.', fix: 'Use a consistent-hashing client (ketama) with vnodes; only ~1/5 of keys move. See <a href="../../cb-sys-design/system-design/systems/distributed-cache.html">distributed cache</a>.' },
    { title: 'Reporting query takes the cluster down', symptom: 'A dashboard query without the shard key times out and raises p99 on every shard.', cause: 'Scatter-gather: every shard runs the scan and the coordinator merges and sorts all results.', fix: 'Route analytics to a replica or a warehouse fed by CDC; add the shard key to OLTP queries; pre-aggregate.' }
  ],
  puzzles: [
    { kind: 'Numbers', q: 'With <code>hash(k) % N</code>, roughly what fraction of keys move when going from 9 to 10 nodes?', options: ['~10%', '~50%', '~90%', '0%'], answer: 2, explain: 'A key stays only if hash mod 9 = hash mod 10, about 1 in 10. So ~90% move. Consistent hashing moves ~10%.' },
    { kind: 'Concept', q: 'What problem do virtual nodes mainly solve?', options: ['Hot keys', 'Uneven arc sizes (load imbalance) and spreading a failed node’s load over many nodes', 'Cross-shard joins', 'Replication lag'], answer: 1, explain: 'With few points per node, arcs vary a lot. Many vnodes per node average out ownership and let a leaving node’s keys spread to many successors.' },
    { kind: 'Trade-off', q: 'Which scheme supports efficient range scans on the shard key?', options: ['Hash', 'Consistent hashing', 'Range', 'Random'], answer: 2, explain: 'Only range sharding keeps adjacent keys together; hashing destroys order.' },
    { kind: 'Design', q: 'A multi-tenant SaaS: most queries are within one tenant. Best shard key?', options: ['order_id', 'created_at', 'tenant_id', 'country'], answer: 2, explain: 'Tenant-scoped queries and transactions hit one shard; tables co-located by tenant_id can join locally. Watch for whale tenants.' },
    { kind: 'Concept', q: 'Redis Cluster maps keys to 16,384 slots. Why not hash keys directly to nodes?', options: ['Slots are faster to hash', 'Resharding moves whole slots between nodes, and the slot → node map is a small directory every client can cache', 'Redis has a 16,384 node limit', 'To support range scans'], answer: 1, explain: 'Fixed logical partitions + a directory = cheap, incremental rebalancing without rehashing keys.' },
    { kind: 'Concept', q: 'Two tables are sharded by different keys and you join them on a non-shard column. What happens?', options: ['Local join on each shard', 'Data must be repartitioned or broadcast across the network (or the join is rejected)', 'The join is automatically co-located', 'Nothing special'], answer: 1, explain: 'Distributed engines either shuffle/broadcast rows or refuse (Vitess may reject unsupported cross-shard joins).' }
  ],
  interview: [
    { q: 'Compare range, hash and directory sharding.', a: '<ul><li><b>Range</b>: ordered intervals; range scans and locality; hot spots with sequential keys; splits move ranges.</li><li><b>Hash</b>: even spread; no range scans; resizing is painful with mod N.</li><li><b>Directory</b>: lookup table key → shard; arbitrary placement (isolate whales, move tenants); extra lookup and a component to keep available and cached.</li></ul>', lvl: 'core' },
    { q: 'Explain consistent hashing.', a: '<p>Hash nodes and keys onto the same ring (e.g. 0..2³²). A key belongs to the first node clockwise. Adding a node takes over only the arc between it and its predecessor (~1/N of keys); removing one hands its arc to its successor. Virtual nodes (many points per node) balance load and spread a failed node’s keys over many peers. Used by Dynamo, Cassandra (tokens/vnodes), memcached ketama clients.</p>', fu: 'What is jump consistent hash or rendezvous hashing? (Alternatives with no ring storage / better balance.)', lvl: 'core' },
    { q: 'How do you pick a shard key?', a: '<p>High cardinality, even traffic, present in the hottest queries, and aligned with transaction boundaries so most transactions are single-shard. Usually the tenant or aggregate root. Avoid monotonic keys for range sharding and low-cardinality keys (country, status).</p>', lvl: 'core' },
    { q: 'How do you handle a hot key?', a: '<p>Cache it (with request coalescing), replicate it for reads, split writes into sub-keys (counter#0..#k) and aggregate on read, or move the tenant to a dedicated shard via a directory. Rate-limit pathological clients.</p>', lvl: 'deep' },
    { q: 'How do you reshard without downtime?', a: '<p>Typical sequence: provision target shards → copy a snapshot → stream changes (logical replication / binlog / CDC) until caught up → verify (row counts, checksums) → briefly block writes or use a routing switch → cut over routing → keep the source for rollback → clean up. Vitess <code>Reshard</code>/<code>MoveTables</code> workflows and Citus shard moves (logical replication) automate this.</p>', lvl: 'deep' },
    { q: 'How are cross-shard transactions handled?', a: '<p>Options: avoid them by co-locating on the shard key; two-phase commit (Citus uses 2PC for multi-node writes; Vitess offers a <code>TWOPC</code> mode but defaults to best-effort multi-shard commits); or sagas with compensations plus the outbox pattern. Distributed SQL (Spanner, CockroachDB, YugabyteDB) does it natively with consensus, at latency cost (see <a href="distributed-sql.html">distributed SQL</a>).</p>', lvl: 'deep' },
    { q: 'What do Citus and Vitess do?', a: '<p><b>Citus</b> (Postgres extension): a coordinator splits distributed tables into hash shards on worker nodes, co-locates tables by distribution column, replicates reference tables, and pushes down queries/joins. <b>Vitess</b> (MySQL): VTGate routes queries using VSchema “vindexes” (hash, lookup, etc.) to VTTablet-managed MySQL shards; supports online resharding workflows. Both turn a sharded fleet into one logical database for the app.</p>', lvl: 'core' },
    { q: 'Partitioning vs sharding?', a: '<p>Partitioning splits a table into pieces <i>within one server</i> (Postgres declarative partitioning) for pruning and maintenance. Sharding puts pieces on <i>different servers</i> to scale write throughput and storage. Sharding is horizontal partitioning across machines.</p>', lvl: 'core' },
    { q: 'How do you enforce global uniqueness (e.g. email) in a sharded system?', a: '<p>Either make the unique key the shard key, or keep a separate lookup table sharded by email (Vitess lookup vindex) written in the same workflow, accepting a cross-shard write. Generate primary keys without coordination (UUIDv7, Snowflake ids).</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Spring: route by shard key', lang: 'java', code: `public class ShardRoutingDataSource extends AbstractRoutingDataSource {
  private static final ThreadLocal<Integer> SHARD = new ThreadLocal<>();
  public static <T> T onShardFor(long customerId, Supplier<T> work) {
    SHARD.set(ring.nodeFor(customerId));   // consistent-hash ring or directory lookup
    try { return work.get(); } finally { SHARD.remove(); }
  }
  @Override protected Object determineCurrentLookupKey() { return SHARD.get(); }
}

// usage: one customer = one shard = one local transaction
ShardRoutingDataSource.onShardFor(customerId,
    () -> tx.execute(s -> orderService.place(customerId, cart)));`, note: 'Set the routing key before the transaction opens a connection. Multi-shard workflows need sagas or 2PC, not one @Transactional.' },
    { title: 'Consistent hash ring with vnodes', lang: 'java', code: `class HashRing {
  private final TreeMap<Long, String> ring = new TreeMap<>();
  private final int vnodes;
  HashRing(int vnodes) { this.vnodes = vnodes; }

  void add(String node)    { for (int i = 0; i < vnodes; i++) ring.put(hash(node + "#" + i), node); }
  void remove(String node) { for (int i = 0; i < vnodes; i++) ring.remove(hash(node + "#" + i)); }

  String nodeFor(String key) {
    var e = ring.ceilingEntry(hash(key));          // first point clockwise
    return (e != null ? e : ring.firstEntry()).getValue();
  }
  private static long hash(String s) {             // use Murmur3/xxHash in production
    return Integer.toUnsignedLong(s.hashCode() * 0x9E3779B1);
  }
}`, note: 'Libraries: Guava Hashing.consistentHash (jump hash, bucket-count based), Jedis/Lettuce cluster clients use Redis slots.' }
  ]
});
