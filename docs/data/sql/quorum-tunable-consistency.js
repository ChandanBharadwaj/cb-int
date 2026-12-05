IA.register({
  track: 'sql',
  slug: 'quorum-tunable-consistency',
  title: 'Quorums & tunable consistency',
  tagline: 'Leaderless stores keep <b>N</b> copies of each key. A write waits for <b>W</b> of them to confirm, and a read asks <b>R</b> of them. If <b>R + W &gt; N</b>, every read set overlaps every write set. You choose that trade-off per query.',
  tldr: {
    problem: 'Teams keep the Cassandra or DynamoDB defaults (level ONE, eventually consistent reads). Then they meet stale reads and users who do not see their own writes. Or a whole region fails because they used QUORUM across data centers (DCs).',
    model: 'Each key has N replicas. A write succeeds after W acknowledgments (acks). A read merges answers from R replicas and returns the one with the newest timestamp. With <b>R + W &gt; N</b>, at least one replica in the read set saw the latest acknowledged write. Repair mechanisms bring the other replicas up to date: hinted handoff, read repair and Merkle-tree anti-entropy.',
    hook: 'Quorum overlap is not linearizability (every read seeing the single latest value, as if there were one copy). Concurrent writes, last-write-wins clocks and failed partial writes still produce anomalies. For compare-and-set you need <b>Paxos (LWT)</b> or a conditional write.',
    facts: [
      { v: 'R+W>N', l: 'overlap condition, e.g. N=3 with R=W=2 (QUORUM reads and writes)' },
      { v: '⌊RF/2⌋+1', l: 'Cassandra QUORUM size (RF: replication factor). LOCAL_QUORUM counts only replicas in the local DC.' },
      { v: '2×', l: 'cost of a DynamoDB strongly consistent read vs an eventually consistent one (1 RCU vs 0.5 per 4 KB)' }
    ]
  },
  intro: {
    what: 'Databases like Cassandra, ScyllaDB and Riak have no single leader per key. Every key is copied to <b>N</b> servers (the replication factor). On a write, the node handling the request (the coordinator) sends the write to all N and waits until <b>W</b> confirm. On a read, it asks <b>R</b> of them and returns the newest value. Small R and W are fast and stay available when nodes fail. Large R and W are consistent. You choose per request.',
    analogy: { icon: '🗳️', title: 'Asking enough witnesses', text: 'Five clerks each keep a copy of the ledger. You tell your change to at least three of them before leaving. Later, someone asks any three clerks. At least one of them heard your change, and they pick the newest entry. Ask only one clerk, and you might pick one who was at lunch.' },
    steps: [
      { t: 'N copies per key', d: 'Replication factor 3 means three nodes own each partition. The token ring picks them, per data center when you use NetworkTopologyStrategy.' },
      { t: 'Write to W', d: 'The coordinator sends the write to all replicas and acknowledges the client after W succeed. The rest still apply it, or receive it later as a hint.' },
      { t: 'Read from R', d: 'The coordinator asks R replicas: one for the full row, the others for a hash of it (a digest). If they disagree, it picks the newest timestamp and repairs the stale replicas.' },
      { t: 'Check the overlap', d: 'If R + W > N, any read set shares at least one node with any write set. So later reads see a completed write.', code: "-- cqlsh\nCONSISTENCY LOCAL_QUORUM;\nINSERT INTO accounts (id, email) VALUES (42, 'a@x.io');\nSELECT email FROM accounts WHERE id = 42;", lang: 'text' },
      { t: 'Background repair', d: 'Hinted handoff, read repair and scheduled anti-entropy repair (with Merkle trees) bring lagging replicas up to date.' }
    ],
    widget: 'quorum-tunable-consistency-intro',
    terms: [
      ['N / RF', 'Replication factor: copies per key.'],
      ['W, R', 'Acks required for a write; replicas consulted on a read.'],
      ['coordinator', 'The node that receives the client request and talks to the replicas.'],
      ['hinted handoff', 'The coordinator stores a write for a down replica and replays it when the replica comes back.'],
      ['read repair', 'Fixing stale replicas that a read discovers.'],
      ['LWT', 'Lightweight transaction: a Paxos consensus round for compare-and-set (<code>IF NOT EXISTS</code>, <code>IF col = ?</code>).']
    ]
  },
  visual: {
    title: 'N / R / W: do the read and write sets overlap?',
    caption: 'Move the sliders. The write lands on W replicas (worst case: the first W). The read asks R replicas (worst case: the last R). Green nodes are in both sets. Mark replicas as down to see which levels can still succeed.'
  },
  gotchas: [
    { trap: 'Writing at ONE and reading at ONE, then expecting read-your-writes', why: 'With N=3, R=W=1 gives R+W = 2 ≤ 3. The read may hit a replica the write has not reached yet. Behind a load balancer, the next request often goes to a different coordinator.', fix: 'Use LOCAL_QUORUM for both (2 + 2 > 3). Or, if writes are rare, use W=ALL with R=ONE, and accept that writes fail whenever any replica is down.' },
    { trap: 'QUORUM in a multi-DC cluster', why: 'Cassandra computes QUORUM over the <b>total</b> RF across all data centers: RF 3+3 needs 4 replicas. Every request then waits for a remote DC, which adds wide-area network latency. A DC outage can make QUORUM unavailable everywhere.', fix: 'Use LOCAL_QUORUM for normal traffic: consistent within the DC, with no cross-DC wait. Use EACH_QUORUM for writes that must be durable in every DC.' },
    { trap: 'Assuming hinted handoff makes a write “count”', why: '<ul><li>In Cassandra, hints do not count toward the consistency level (CL), except at CL ANY.</li><li>Hints are kept only for <code>max_hint_window</code> (default 3 h). A node down longer misses writes until repair.</li><li>The Dynamo paper’s sloppy quorum does count writes on substitute nodes, which weakens the R+W>N guarantee.</li></ul>', fix: 'Run <code>nodetool repair</code> (incremental, or through Reaper) after long outages. Also run it at least once per <code>gc_grace_seconds</code> (default 10 days).' },
    { trap: 'Skipping repair and resurrecting deleted data', why: 'A delete writes a tombstone (delete marker). Suppose a replica misses it, and the tombstone is purged after <code>gc_grace_seconds</code>. The stale replica still holds the old value, and the next repair copies it back: a “zombie” row.', fix: 'Complete a full repair cycle within <code>gc_grace_seconds</code>. Never set it below your repair interval.' },
    { trap: 'Treating QUORUM as a transaction', why: 'Two clients doing read-check-write at QUORUM race. Both read “balance 100”, and both write. With last-write-wins on timestamps, one update is silently lost. Clock skew between clients can even let the older write win.', fix: 'Use an LWT (<code>UPDATE … IF balance = 100</code>), which runs Paxos at SERIAL or LOCAL_SERIAL. Or use DynamoDB conditional writes or transactions. Expect an LWT to be several times slower.' },
    { trap: 'Strong reads from a DynamoDB GSI or a global table replica', why: 'DynamoDB supports <code>ConsistentRead=true</code> on base tables and Local Secondary Indexes (LSIs) in the same region. Global Secondary Indexes (GSIs) and DynamoDB Streams are eventually consistent. Global tables replicate asynchronously across regions by default, and the last writer wins.', fix: 'Read from the base table when you need read-after-write. Route each user’s reads and writes to one region. Or, where it is justified, use multi-Region strong consistency (MRSC) for global tables (GA 2025).' }
  ],
  scenarios: [
    { title: 'Password reset link says “invalid token” right after it was issued',
      symptom: 'About 1 in 50 resets fail at once but work on a retry a second later.',
      diagnose: '-- issue endpoint:  INSERT reset_tokens at CL ONE\n-- verify endpoint: SELECT reset_tokens at CL ONE\n-- the two requests often reach different coordinators',
      cause: 'R + W = 2 ≤ RF 3. The read reached a replica that had not applied the write yet, because it was under load.',
      fix: 'Use LOCAL_QUORUM for both statements on that table. Set it per statement, not globally, so cheap reads elsewhere stay cheap.',
      fixCode: `SimpleStatement st = SimpleStatement.newInstance(
    "SELECT user_id FROM reset_tokens WHERE token = ?", token)
  .setConsistencyLevel(DefaultConsistencyLevel.LOCAL_QUORUM);
session.execute(st);`, lang: 'java' },
    { title: 'One region down takes the whole app down',
      symptom: 'An outage in eu-west makes requests in us-east fail with <code>UnavailableException: Cannot achieve consistency level QUORUM</code>.',
      cause: 'The keyspace RF was {us-east: 3, eu-west: 3}, and the app used QUORUM, which needs 4 of 6 replicas. With eu-west gone, only 3 are reachable.',
      fix: 'Switch to LOCAL_QUORUM (2 of 3 in the local DC). Pin each app instance’s driver to its local DC (<code>basic.load-balancing-policy.local-datacenter</code>).' },
    { title: 'Deleted users reappear after a node rebuild',
      symptom: 'Rows deleted for GDPR (EU privacy law) requests come back weeks later.',
      cause: 'Repairs had failed silently for a month. A replica that missed the deletes kept the data after the tombstones were purged (past <code>gc_grace_seconds</code>). The next repair streamed that data back to the other replicas.',
      fix: '<ul><li>Alert on repair completion per table.</li><li>Run Cassandra Reaper on a schedule shorter than <code>gc_grace_seconds</code>.</li><li>Re-issue the deletes after the incident.</li></ul>' }
  ],
  puzzles: [
    { kind: 'concept', q: 'N = 3. Which (R, W) pairs guarantee that a read sees the latest acknowledged write (ignoring concurrent writes)?', options: ['(1, 1)', '(1, 2)', '(2, 2) and (1, 3)', 'Only (3, 3)'], answer: 2, explain: 'R + W must exceed N: 2+2 = 4 > 3 and 1+3 = 4 > 3. The pair (1, 2) gives 3, which is not &gt; 3.' },
    { kind: 'concept', q: 'Keyspace RF = {dc1: 3, dc2: 3}. How many replica acks does QUORUM need?', options: ['2', '3', '4', '6'], answer: 2, explain: 'QUORUM = ⌊6/2⌋ + 1 = 4, counted across both DCs. LOCAL_QUORUM would need ⌊3/2⌋ + 1 = 2 in the local DC.' },
    { kind: 'concept', q: 'N = 3, W = 3 (ALL), R = 1. One replica goes down. What fails?', options: ['Reads', 'Writes', 'Both', 'Neither'], answer: 1, explain: 'W=ALL needs every replica, so writes fail with an Unavailable error. Reads at ONE still succeed. They are also consistent, because every acked write reached all 3 replicas.' },
    { kind: 'concept', q: 'What does a Merkle tree let two replicas do during anti-entropy repair?', options: ['Encrypt the stream', 'Compare hashes of token ranges top-down and stream only the ranges that differ', 'Elect a leader', 'Order writes by vector clock'], answer: 1, explain: 'Each leaf hashes a small token range, and each parent hashes its children. Equal roots mean equal data. Otherwise, the replicas descend only into the subtrees that differ.' },
    { kind: 'concept', q: 'Why is <code>INSERT … IF NOT EXISTS</code> slower than a plain insert in Cassandra?', options: ['It writes to every DC synchronously', 'It runs a Paxos round (prepare/promise, read, propose/accept, commit) among replicas', 'It disables the memtable', 'It forces CL ALL'], answer: 1, explain: 'LWTs run Paxos at SERIAL or LOCAL_SERIAL, with several round trips. Cassandra 4.1+ offers Paxos v2 (<code>paxos_variant: v2</code>), which needs fewer. Use LWTs only for compare-and-set.' },
    { kind: 'concept', q: 'DynamoDB: a <code>GetItem</code> with <code>ConsistentRead=true</code> on a 6 KB item costs how many RCU?', options: ['0.5', '1', '2', '6'], answer: 2, explain: 'DynamoDB bills reads in 4 KB units, rounded up, so 6 KB is 2 units. A strongly consistent read costs 1 read capacity unit (RCU) per unit, so 2 RCU. An eventually consistent read would cost 1.' },
    { kind: 'concept', q: 'With sloppy quorum (Dynamo-style), why can R + W &gt; N still return stale data?', options: ['Because R is ignored', 'Writes may be acked by substitute nodes outside the key’s N home replicas, so the read set need not overlap them', 'Because of Merkle trees', 'It cannot'], answer: 1, explain: 'During failures, hinted writes land on other nodes. Until hinted handoff moves them to the home replicas, a read of the home replicas can miss the write.' }
  ],
  interview: [
    { q: 'Explain R + W > N.', a: '<p>Each key has N replicas. A write is acknowledged by W of them, and a read consults R. When R + W &gt; N, the two sets must share at least one replica (pigeonhole principle). So the read sees the latest acknowledged write and returns it by timestamp. Typical: N=3, R=W=2. R=1 with W=N optimizes reads. W=1 with R=N optimizes writes.</p>', lvl: 'core' },
    { q: 'Does R + W > N give linearizability?', a: '<p>No. Anomalies remain:</p><ul><li>Last-write-wins resolves concurrent writes, and clock skew can pick the wrong winner.</li><li>A write that failed after reaching fewer than W replicas is not rolled back, so later reads may see it.</li><li>Sloppy quorums break the overlap.</li><li>One read may see a new value and a later read may not, unless read repair blocks the read. Cassandra does blocking read repair to keep quorum reads monotonic.</li></ul><p>For linearizable compare-and-set, use Paxos/LWT or a leader-based store.</p>', lvl: 'deep' },
    { q: 'Compare Cassandra consistency levels ONE, QUORUM, LOCAL_QUORUM, EACH_QUORUM and ALL.', a: '<ul><li><b>ONE</b>: one replica. Fastest and most available, but weakest.</li><li><b>QUORUM</b>: a majority of all replicas across DCs. Pays cross-DC latency.</li><li><b>LOCAL_QUORUM</b>: a majority in the coordinator’s DC. The usual default for multi-DC.</li><li><b>EACH_QUORUM</b>: a quorum in every DC (for writes).</li><li><b>ALL</b>: every replica. Any failure makes it unavailable.</li></ul><p>Also SERIAL / LOCAL_SERIAL for the Paxos phase of LWTs, and ANY (writes only: a stored hint is enough).</p>', lvl: 'core' },
    { q: 'What are hinted handoff, read repair and anti-entropy repair?', a: '<ul><li><b>Hinted handoff</b>: the coordinator stores writes for a down replica and replays them when it returns, within <code>max_hint_window</code>.</li><li><b>Read repair</b>: on a read above CL ONE, a digest mismatch triggers a full read. The coordinator writes the newest version back to stale replicas in the read set. (Cassandra 4.0 removed the random background <code>read_repair_chance</code>.)</li><li><b>Anti-entropy</b>: <code>nodetool repair</code> builds Merkle trees per token range, compares them across replicas and streams the differences. Only this fixes data that nobody reads.</li></ul>', lvl: 'core' },
    { q: 'What is a sloppy quorum?', a: '<p>It comes from Amazon’s Dynamo paper. When home replicas are unreachable, writes go to the next healthy nodes on the ring with a hint, and those writes count toward W. Write availability goes up. But R + W &gt; N no longer guarantees overlap with the home replicas until handoff completes. Cassandra does not count hints toward the consistency level; only CL ANY accepts a hint.</p>', lvl: 'deep' },
    { q: 'How do lightweight transactions work in Cassandra?', a: '<p>An LWT (<code>IF NOT EXISTS</code>, <code>IF col = ?</code>) runs a Paxos round among the partition’s replicas: prepare/promise, read the current value, propose/accept, then commit. A quorum at SERIAL (or LOCAL_SERIAL) must agree. The result is linearizable compare-and-set on one partition, at several times the latency. Mixing LWT and non-LWT writes to the same cells breaks the guarantee. Cassandra 4.1+ offers Paxos v2, with fewer round trips.</p>', fu: 'When would you avoid LWTs? (On high-contention keys: contention causes retries and timeouts. Use a different design or a leader-based store.)', lvl: 'deep' },
    { q: 'DynamoDB consistency options?', a: '<ul><li>Reads are eventually consistent by default (0.5 RCU per 4 KB).</li><li><code>ConsistentRead=true</code> returns the latest committed write on base tables and LSIs (1 RCU per 4 KB). GSIs do not support it.</li><li>DynamoDB keeps three replicas in three Availability Zones (AZs). It acknowledges a write once two of them have persisted it.</li><li>Conditional writes give compare-and-set on one item.</li><li><code>TransactWriteItems</code>/<code>TransactGetItems</code> give ACID (atomic, consistent, isolated, durable) across up to 100 items, at 2× cost.</li><li>Global tables replicate asynchronously by default. Multi-Region strong consistency (MRSC) is an option since 2025.</li></ul>', lvl: 'core' },
    { q: 'How would you pick consistency levels for a social app on Cassandra?', a: '<ul><li>Profile and auth data: LOCAL_QUORUM reads and writes, for read-your-writes within the DC.</li><li>Feeds and like counters: ONE / LOCAL_ONE. Some staleness is fine.</li><li>Username uniqueness: LWT <code>IF NOT EXISTS</code> at LOCAL_SERIAL.</li><li>Writes that must survive losing a DC: EACH_QUORUM.</li></ul><p>Set levels per statement, not as one global default.</p>', lvl: 'core' },
    { q: 'How do quorum systems relate to CAP and PACELC?', a: '<p>CAP: during a network partition, a store picks consistency or availability. If the coordinator cannot reach W or R replicas, it must refuse (consistent, unavailable), or the client lowers the level (available, possibly stale). PACELC adds: Else, with no partition, pick latency or consistency. Higher R/W costs latency, and quorum stores let you make that choice per request. See <a href="distributed-sql.html">distributed SQL</a> for the leader-based alternative.</p>', lvl: 'deep' },
    { q: 'Why does Cassandra need gc_grace_seconds, and how does it relate to repair?', a: '<p>Tombstones must live long enough to reach every replica. Otherwise, a replica that missed the delete would resurrect the data. <code>gc_grace_seconds</code> (default 864000 s = 10 days) is how long tombstones stay before compaction may purge them. Every replica must be repaired within that window.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'CQL: consistency per request and LWT', lang: 'text', code: `-- keyspace with 3 replicas in each DC
CREATE KEYSPACE app WITH replication =
  {'class': 'NetworkTopologyStrategy', 'dc1': 3, 'dc2': 3};

CONSISTENCY LOCAL_QUORUM;      -- 2 of 3 in the local DC
UPDATE app.users SET email = 'a@x.io' WHERE id = 42;
SELECT email FROM app.users WHERE id = 42;   -- sees the update (2 + 2 > 3)

-- compare-and-set via Paxos
SERIAL CONSISTENCY LOCAL_SERIAL;
INSERT INTO app.usernames (name, user_id) VALUES ('asha', 42) IF NOT EXISTS;
--  [applied] | name | user_id
--      False | asha |       7     <- someone else won`, note: '<code>CONSISTENCY</code> and <code>SERIAL CONSISTENCY</code> are cqlsh commands. Drivers set them per statement.' },
    { title: 'DataStax Java driver 4.x', lang: 'java', code: `// application.conf: basic.load-balancing-policy.local-datacenter = dc1
//                   basic.request.consistency = LOCAL_QUORUM
CqlSession session = CqlSession.builder().build();

// override per statement: cheap, possibly stale read
session.execute(SimpleStatement.newInstance("SELECT likes FROM posts WHERE id = ?", id)
    .setConsistencyLevel(DefaultConsistencyLevel.LOCAL_ONE));

// LWT
ResultSet rs = session.execute(SimpleStatement.newInstance(
        "INSERT INTO usernames (name, user_id) VALUES (?, ?) IF NOT EXISTS", name, userId)
    .setSerialConsistencyLevel(DefaultConsistencyLevel.LOCAL_SERIAL));
if (!rs.wasApplied()) throw new UsernameTakenException(name);`, note: 'In Spring Data Cassandra, two options do the same: <code>@Consistency(DefaultConsistencyLevel.LOCAL_QUORUM)</code> on a repository method, or <code>InsertOptions.builder().consistencyLevel(…)</code>.' },
    { title: 'DynamoDB SDK v2: strong read and conditional write', lang: 'java', code: `GetItemResponse r = ddb.getItem(GetItemRequest.builder()
    .tableName("accounts")
    .key(Map.of("pk", AttributeValue.fromS("ACC#42")))
    .consistentRead(true)              // latest committed value, 2× RCU
    .build());

ddb.updateItem(UpdateItemRequest.builder()
    .tableName("accounts")
    .key(Map.of("pk", AttributeValue.fromS("ACC#42")))
    .updateExpression("SET balance = balance - :amt")
    .conditionExpression("balance >= :amt")   // compare-and-set on one item
    .expressionAttributeValues(Map.of(":amt", AttributeValue.fromN("30")))
    .build());   // throws ConditionalCheckFailedException if it would go negative`, note: 'For atomicity across items, use <code>TransactWriteItems</code>. Storage internals: <a href="lsm-vs-btree.html">LSM vs B-tree</a> and <a href="../../cb-sys-design/system-design/systems/storage-engines.html">storage engines</a>.' }
  ]
});
