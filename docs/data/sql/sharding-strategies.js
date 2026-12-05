IA.register({
  track: 'sql',
  slug: 'sharding-strategies',
  title: 'Sharding & consistent hashing',
  tagline: 'Sharding splits one logical table across many database servers. Two choices decide how well it works: the <b>shard key</b> and the <b>placement scheme</b> (range, hash, directory, consistent hashing). They decide whether load spreads evenly, whether a query hits one shard or all of them, and how much data moves when you add a node.',
  tldr: {
    problem: 'One primary server can no longer absorb the writes or hold the data. Sharding fixes that. But a poor shard key creates overloaded (hot) shards, queries that must ask every shard, and slow cross-shard transactions. And naive <code>hash % N</code> placement moves almost every row when N changes.',
    model: 'Route each row by its shard key. <b>Range</b>: each shard owns a contiguous key interval; good for scans, but new keys pile onto the last shard. <b>Hash</b>: even spread, no range scans. <b>Directory</b>: a lookup table maps key → shard; flexible, but one extra hop. <b>Consistent hashing</b> places nodes and keys on a ring, so adding a node moves only ~1/N of keys. <b>Virtual nodes</b> even out the spread.',
    hook: 'Choose the shard key so the hottest queries and transactions touch <b>one shard</b>. Usually that is the tenant or the root entity that owns the data (customer_id, account_id).',
    facts: [
      { v: '~1/N', l: 'share of keys that move when you add the N-th node with consistent hashing (vs ~(N−1)/N with hash mod N)' },
      { v: '16,384', l: 'hash slots in Redis Cluster. Keys map to slots (CRC16 mod 16384), and slots map to nodes.' },
      { v: '32', l: 'default <code>citus.shard_count</code> per distributed table in Citus' }
    ]
  },
  intro: {
    what: '<b>Sharding</b> splits a table’s rows across several independent database servers (shards). Each row lives on exactly one shard, chosen by a <b>shard key</b> such as <code>customer_id</code>. A query that includes the key goes to one shard. A query without it must ask all of them.',
    analogy: { icon: '🏬', title: 'Bank branches', text: 'A bank with too many customers for one branch opens several. Customers A–F go to branch 1 (range). Or a formula on the account number picks the branch (hash). Or a front desk keeps a lookup book (directory). The hard part is moving customers when a new branch opens.' },
    steps: [
      { t: 'Pick a shard key', d: 'It needs many distinct values (high cardinality), it appears in most queries, and it spreads load. Tenant id or customer id is typical.' },
      { t: 'Pick a placement scheme', d: 'Range: each shard owns a key interval. Hash: hash(key) picks the shard. Directory: a lookup table maps key → shard.' },
      { t: 'Route queries', d: 'A router sends queries that carry the key to one shard and fans out the rest. The router can be your app, a proxy (Vitess VTGate) or a coordinator node (Citus).', code: "-- single shard\nSELECT * FROM orders WHERE customer_id = 42;\n-- every shard (scatter-gather)\nSELECT count(*) FROM orders WHERE status = 'open';" },
      { t: 'Plan for growth', d: 'Adding shards means moving data. Consistent hashing, or many small fixed slots, keeps the moved fraction small.' }
    ],
    widget: 'sharding-strategies-intro',
    terms: [
      ['shard', 'One server (or replica set) that owns a subset of the rows.'],
      ['shard key', 'The column whose value decides which shard owns a row.'],
      ['hot key', 'A single key that receives a far larger share of traffic than others.'],
      ['scatter-gather', 'A query sent to every shard, whose results the router then merges.'],
      ['vnode', 'Virtual node: one physical node placed at many points on the hash ring.'],
      ['resharding', 'Changing the number of shards, or moving key ranges between them.']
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
      { label: 'Rows per hash partition', sql: `SELECT tableoid::regclass AS shard, count(*) AS rows,\n       count(DISTINCT customer_id) AS customers\nFROM orders GROUP BY 1 ORDER BY 1;`, note: 'Hash partitioning spreads 200 customers roughly evenly. Each partition stands in for a shard on another server. Citus does the same across nodes.' },
      { label: 'Single-shard vs scatter', sql: `EXPLAIN (COSTS OFF) SELECT * FROM orders WHERE customer_id = 42;\nEXPLAIN (COSTS OFF) SELECT * FROM orders WHERE total > 90;`, note: 'With the key, the planner skips all but one partition (partition pruning). Without it, Postgres scans every partition. In a sharded cluster, that is a fan-out to every node.' },
      { label: 'mod N reshuffle', sql: `-- how many customers change bucket going from 4 to 5 buckets with hash % N?\nSELECT count(*) FILTER (WHERE abs(hashint4(c)) % 4 <> abs(hashint4(c)) % 5) AS moved,\n       count(*) AS total\nFROM generate_series(1, 200) c;`, note: 'About 80% move. That is why systems use consistent hashing, or many fixed slots (Redis’s 16,384, Citus shards) that move whole between nodes.' }
    ]
  },
  gotchas: [
    { trap: 'Range-sharding on an ever-increasing key', code: 'shard by created_at  /  shard by auto-increment id', why: 'Every new write lands in the last range. One shard takes all inserts while the rest sit idle. Systems that split ranges automatically (HBase, Spanner, CockroachDB) keep splitting the tail, and the newest split is hot again.', fix: 'Shard by hash, or by a high-cardinality key like tenant_id. If you must range-shard by time, prefix the key with a hash bucket.' },
    { trap: 'Using <code>hash(key) % N</code> directly', why: 'Changing N remaps about (N−1)/N of all keys. Going from 4 to 5 shards moves ~80%. So a resize migrates nearly the whole dataset, and every cache starts cold.', fix: 'Use consistent hashing with vnodes. Or create many fixed logical shards (slots), map them to physical nodes in a directory, and move whole slots.' },
    { trap: 'Assuming hashing removes hot keys', why: 'Hashing spreads <i>keys</i>, not <i>traffic</i>. One celebrity account or flash-sale product still lands on one shard.', fix: '<ul><li>Cache the hot key.</li><li>Split its writes over sub-keys (key#0..key#k) and sum them on read.</li><li>Move big tenants to dedicated shards through a directory.</li></ul>' },
    { trap: 'Cross-shard joins and transactions as an afterthought', why: 'Joining tables sharded on different keys turns into a network shuffle. A transaction across shards needs two-phase commit (2PC). 2PC adds round trips and blocks if the coordinator fails. Without it, the commit is not atomic: Vitess defaults to best-effort multi-shard commits.', fix: '<ul><li>Shard related tables on the same key (co-location): Citus <code>colocate_with</code>, or Vitess with the same keyspace and vindex.</li><li>Copy small reference tables to every shard.</li><li>Use sagas and the outbox pattern for workflows that span aggregates.</li></ul>' },
    { trap: 'Global unique constraints and sequences', why: 'Each shard enforces uniqueness only for its own rows. A <code>UNIQUE(email)</code> that omits the shard key cannot be enforced across shards. Per-shard sequences produce the same id on different shards.', fix: '<ul><li>Include the shard key in unique constraints.</li><li>For global uniqueness, keep a lookup table (a Vitess lookup vindex).</li><li>Generate ids without coordination: UUIDv7 or Snowflake-style ids.</li></ul>' },
    { trap: 'Sharding too early', why: 'Sharding adds permanent cost: routing, rebalancing, cross-shard queries and harder operations. A single Postgres primary with read replicas, partitioning and a bigger machine often lasts far longer than teams expect.', fix: 'First use up vertical scaling, indexing, replicas, caching and archiving. Meanwhile, give tables a tenant-shaped key so sharding stays possible later (see <a href="partitioning.html">partitioning</a>).' }
  ],
  scenarios: [
    { title: 'One shard at 95% CPU, others at 20%', symptom: 'After an enterprise customer goes live, one Citus worker node is saturated.', diagnose: "-- per-shard query stats\n-- one tenant_id generates 60% of all load", cause: 'Hash sharding by tenant puts the whole huge tenant on one shard.', fix: 'Move that tenant to its own shard, then to its own node.', fixCode: "-- Citus: give tenant 42 its own shard, then move it to a fresh node\nSELECT isolate_tenant_to_new_shard('orders', 42, cascade_option => 'CASCADE');\nSELECT citus_move_shard_placement(<shardid>, 'w1', 5432, 'w9', 5432);", lang: 'sql' },
    { title: 'Cache hit rate collapses after adding a cache node', symptom: 'Adding a 5th Memcached node made database load jump 5×.', cause: 'The client picked nodes with <code>hash(key) % N</code>. ~80% of keys now map to a different node, so their lookups miss.', fix: 'Use a consistent-hashing client (ketama) with vnodes, so only ~1/5 of keys move. See <a href="../../cb-sys-design/system-design/systems/distributed-cache.html">distributed cache</a>.' },
    { title: 'Reporting query takes the cluster down', symptom: 'A dashboard query without the shard key times out. While it runs, p99 latency rises on every shard.', cause: 'Scatter-gather: every shard runs the full scan, and the coordinator merges and sorts all results.', fix: '<ul><li>Send analytics to a replica or a warehouse fed by change data capture (CDC).</li><li>Add the shard key to transactional queries.</li><li>Pre-aggregate report data.</li></ul>' }
  ],
  puzzles: [
    { kind: 'Numbers', q: 'With <code>hash(k) % N</code>, roughly what fraction of keys move when going from 9 to 10 nodes?', options: ['~10%', '~50%', '~90%', '0%'], answer: 2, explain: 'A key stays only if hash mod 9 equals hash mod 10, which happens for about 1 key in 10. So ~90% move. Consistent hashing moves ~10%.' },
    { kind: 'Concept', q: 'What problem do virtual nodes mainly solve?', options: ['Hot keys', 'Uneven arc sizes (load imbalance) and spreading a failed node’s load over many nodes', 'Cross-shard joins', 'Replication lag'], answer: 1, explain: 'With one point per node, arc sizes vary a lot. Many vnodes per node average out ownership. When a node leaves, its keys spread over many successors instead of one.' },
    { kind: 'Trade-off', q: 'Which scheme supports efficient range scans on the shard key?', options: ['Hash', 'Consistent hashing', 'Range', 'Random'], answer: 2, explain: 'Only range sharding keeps adjacent keys together. Hashing scatters them.' },
    { kind: 'Design', q: 'A multi-tenant software-as-a-service (SaaS) app: most queries stay within one tenant. Best shard key?', options: ['order_id', 'created_at', 'tenant_id', 'country'], answer: 2, explain: 'Queries and transactions for one tenant hit one shard. Tables co-located by tenant_id can join locally. Watch for very large (“whale”) tenants.' },
    { kind: 'Concept', q: 'Redis Cluster maps keys to 16,384 slots. Why not hash keys directly to nodes?', options: ['Slots are faster to hash', 'Resharding moves whole slots between nodes, and the slot → node map is a small directory every client can cache', 'Redis has a 16,384 node limit', 'To support range scans'], answer: 1, explain: 'Fixed logical partitions plus a small directory make rebalancing cheap and gradual. No key is ever rehashed.' },
    { kind: 'Concept', q: 'Two tables are sharded by different keys and you join them on a non-shard column. What happens?', options: ['Local join on each shard', 'Data must be repartitioned or broadcast across the network (or the join is rejected)', 'The join is automatically co-located', 'Nothing special'], answer: 1, explain: 'Distributed engines either reshuffle or broadcast rows over the network, or refuse the query. Vitess may reject cross-shard joins it does not support.' }
  ],
  interview: [
    { q: 'Compare range, hash and directory sharding.', a: '<ul><li><b>Range</b>: ordered intervals. Gives range scans and locality. Sequential keys create a hot shard. Splits move whole ranges.</li><li><b>Hash</b>: even spread, no range scans. Resizing is painful with mod N.</li><li><b>Directory</b>: a lookup table maps key → shard. Allows any placement (isolate whales, move tenants). Costs an extra lookup and a component you must keep available and cached.</li></ul>', lvl: 'core' },
    { q: 'Explain consistent hashing.', a: '<p>Hash nodes and keys onto the same ring (e.g. 0..2³²). A key belongs to the first node clockwise. A new node takes over only the arc between it and its predecessor (~1/N of keys). A removed node hands its arc to its successor. Virtual nodes (many points per node) balance the load. They also spread a failed node’s keys over many peers. Dynamo, Cassandra (tokens and vnodes) and memcached ketama clients use it.</p>', fu: 'What are jump consistent hashing and rendezvous hashing? (Alternatives that need no stored ring and balance better.)', lvl: 'core' },
    { q: 'How do you pick a shard key?', a: '<ul><li>High cardinality and even traffic.</li><li>Present in the hottest queries.</li><li>Aligned with transaction boundaries, so most transactions stay on one shard.</li></ul><p>Usually that is the tenant or aggregate root. Avoid ever-increasing keys for range sharding, and low-cardinality keys (country, status).</p>', lvl: 'core' },
    { q: 'How do you handle a hot key?', a: '<ul><li>Cache it, and merge concurrent misses into one backend request (request coalescing).</li><li>Replicate it for reads.</li><li>Split writes over sub-keys (counter#0..#k) and sum them on read.</li><li>Move the tenant to a dedicated shard through a directory.</li><li>Rate-limit abusive clients.</li></ul>', lvl: 'deep' },
    { q: 'How do you reshard without downtime?', a: '<ul><li>Provision the target shards and copy a snapshot.</li><li>Stream changes (logical replication, binlog or CDC) until the copy catches up.</li><li>Verify with row counts and checksums.</li><li>Block writes briefly, or flip a routing switch, and cut routing over.</li><li>Keep the source for rollback, then clean up.</li></ul><p>Vitess <code>Reshard</code>/<code>MoveTables</code> workflows and Citus shard moves (via logical replication) automate this.</p>', lvl: 'deep' },
    { q: 'How are cross-shard transactions handled?', a: '<ul><li>Avoid them: co-locate data on the shard key.</li><li>Two-phase commit (2PC): Citus uses it for multi-node writes. Vitess offers a <code>TWOPC</code> mode but defaults to best-effort multi-shard commits.</li><li>Sagas with compensating steps, plus the outbox pattern.</li></ul><p>Distributed SQL (Spanner, CockroachDB, YugabyteDB) handles it natively with consensus, at a latency cost (see <a href="distributed-sql.html">distributed SQL</a>).</p>', lvl: 'deep' },
    { q: 'What do Citus and Vitess do?', a: '<ul><li><b>Citus</b> (Postgres extension): a coordinator splits distributed tables into hash shards on worker nodes. It co-locates tables by distribution column, copies reference tables to every node, and pushes queries and joins down to workers.</li><li><b>Vitess</b> (MySQL): VTGate routes queries to MySQL shards managed by VTTablet. It uses VSchema “vindexes” (hash, lookup, etc.) to find the shard, and supports online resharding.</li></ul><p>Both make a sharded fleet look like one logical database to the app.</p>', lvl: 'core' },
    { q: 'Partitioning vs sharding?', a: '<p>Partitioning splits a table into pieces <i>within one server</i> (Postgres declarative partitioning), for pruning and maintenance. Sharding puts pieces on <i>different servers</i> to scale write throughput and storage. Sharding is horizontal partitioning across machines.</p>', lvl: 'core' },
    { q: 'How do you enforce global uniqueness (e.g. email) in a sharded system?', a: '<p>Either make the unique key the shard key, or keep a separate lookup table sharded by email (a Vitess lookup vindex). The app writes it in the same workflow, which means a cross-shard write. Generate primary keys without coordination (UUIDv7, Snowflake ids).</p>', lvl: 'deep' }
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
    () -> tx.execute(s -> orderService.place(customerId, cart)));`, note: 'Set the routing key before the transaction opens a connection. A workflow across shards needs sagas or 2PC, not one @Transactional.' },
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
}`, note: 'Libraries: Guava <code>Hashing.consistentHash</code> implements jump hashing (bucket-count based). Jedis and Lettuce cluster clients use Redis slots.' }
  ]
});
