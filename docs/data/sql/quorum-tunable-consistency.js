IA.register({
  track: 'sql',
  slug: 'quorum-tunable-consistency',
  title: 'Quorums & tunable consistency',
  tagline: 'Leaderless stores keep <b>N</b> copies of each key, wait for <b>W</b> of them to acknowledge a write and ask <b>R</b> of them on a read. If <b>R + W &gt; N</b>, every read set overlaps every write set — and you choose that trade-off per query.',
  tldr: {
    problem: 'Teams use Cassandra or DynamoDB defaults (ONE, eventually consistent reads) and are surprised by stale reads, lost “read-your-writes”, or a whole region failing because they used QUORUM across data centres.',
    model: 'Each key has N replicas. A write succeeds after W acks, a read merges answers from R replicas and returns the newest timestamp. With <b>R + W &gt; N</b> at least one replica in the read set saw the latest acknowledged write. Repair mechanisms (hinted handoff, read repair, Merkle-tree anti-entropy) make the rest converge.',
    hook: 'Quorum overlap is not linearizability. Concurrent writes, last-write-wins clocks and failed partial writes still produce anomalies; for compare-and-set you need <b>Paxos (LWT)</b> or a conditional write.',
    facts: [
      { v: 'R+W>N', l: 'overlap condition: e.g. N=3, R=W=2 (QUORUM/QUORUM)' },
      { v: '⌊RF/2⌋+1', l: 'Cassandra QUORUM size; LOCAL_QUORUM counts only replicas in the local DC' },
      { v: '2×', l: 'DynamoDB strongly consistent read cost vs an eventually consistent read (1 RCU vs 0.5 per 4 KB)' }
    ]
  },
  intro: {
    what: 'Databases like Cassandra, ScyllaDB and Riak have no single leader per key. Every key is copied to <b>N</b> servers (the replication factor). When you write, the coordinator sends the write to all N and waits until <b>W</b> confirm. When you read, it asks <b>R</b> of them and returns the newest value. Small R and W are fast and available; large R and W are consistent. You choose per request.',
    analogy: { icon: '🗳️', title: 'Asking enough witnesses', text: 'Five clerks each keep a copy of the ledger. You tell your change to at least three of them before leaving. Later someone asks any three clerks: at least one of them heard your change, and they pick the newest entry. Ask only one clerk and you might pick one who was at lunch.' },
    steps: [
      { t: 'N copies per key', d: 'Replication factor 3 means three nodes own each partition, chosen by the token ring (and per data centre with NetworkTopologyStrategy).' },
      { t: 'Write to W', d: 'All replicas are sent the write; the client is acknowledged after W succeed. The rest still apply it (or get a hint later).' },
      { t: 'Read from R', d: 'The coordinator asks R replicas (one full read, the others digests). If they disagree, it picks the newest timestamp and repairs the stale ones.' },
      { t: 'Check the overlap', d: 'If R + W > N, any read set shares at least one node with any write set, so a completed write is visible to later reads.', code: "-- cqlsh\nCONSISTENCY LOCAL_QUORUM;\nINSERT INTO accounts (id, email) VALUES (42, 'a@x.io');\nSELECT email FROM accounts WHERE id = 42;", lang: 'text' },
      { t: 'Background repair', d: 'Hinted handoff, read repair and scheduled anti-entropy (Merkle trees) bring lagging replicas up to date.' }
    ],
    widget: 'quorum-tunable-consistency-intro',
    terms: [
      ['N / RF', 'Replication factor: copies per key.'],
      ['W, R', 'Acks required for a write; replicas consulted on a read.'],
      ['coordinator', 'The node that receives the client request and talks to the replicas.'],
      ['hinted handoff', 'The coordinator stores a write for a down replica and replays it when it comes back.'],
      ['read repair', 'Fixing stale replicas discovered during a read.'],
      ['LWT', 'Lightweight transaction: a Paxos round for compare-and-set (<code>IF NOT EXISTS</code>, <code>IF col = ?</code>).']
    ]
  },
  visual: {
    title: 'N / R / W: do the read and write sets overlap?',
    caption: 'Move the sliders. The write lands on W replicas (worst case: the first W), the read asks R replicas (worst case: the last R). Green nodes are in both sets. Mark replicas as down to see which levels can still succeed.'
  },
  gotchas: [
    { trap: 'Writing at ONE and reading at ONE, then expecting read-your-writes', why: 'With N=3, R=W=1 gives R+W=2 ≤ 3: the read may hit a replica the write has not reached yet. Behind a load balancer the next request often goes to a different coordinator.', fix: 'Use LOCAL_QUORUM for both (2+2 > 3), or W=ALL with R=ONE if writes are rare and you accept write unavailability on any replica failure.' },
    { trap: 'QUORUM in a multi-DC cluster', why: 'QUORUM is computed over the <b>total</b> RF across all data centres (RF 3+3 → 4 replicas). Every request waits for a remote DC, adding WAN latency, and a DC outage can make QUORUM unavailable.', fix: 'Use LOCAL_QUORUM for normal traffic: consistent within the DC, no cross-DC wait. Use EACH_QUORUM for writes that must be durable in every DC.' },
    { trap: 'Assuming hinted handoff makes a write “count”', why: 'In Cassandra, hints do not count toward the consistency level (except CL ANY). Hints are only kept for <code>max_hint_window</code> (default 3 h); a node down longer misses writes until repair. The Dynamo paper’s sloppy quorum, which does count writes on substitute nodes, weakens the R+W>N guarantee.', fix: 'Run <code>nodetool repair</code> (incremental or via Reaper) after long outages and at least once per <code>gc_grace_seconds</code> (default 10 days).' },
    { trap: 'Skipping repair and resurrecting deleted data', why: 'A delete is a tombstone. If a replica misses it and the tombstone is purged after <code>gc_grace_seconds</code>, the stale replica still holds the old value and later repair copies it back: a zombie row.', fix: 'Complete a full repair cycle within <code>gc_grace_seconds</code>; never lower it below your repair interval.' },
    { trap: 'Treating QUORUM as a transaction', why: 'Two clients doing read-check-write at QUORUM race: both read “balance 100”, both write. With last-write-wins on timestamps one update is silently lost; clock skew between clients can even let an older write win.', fix: 'Use LWT (<code>UPDATE … IF balance = 100</code>) which runs Paxos at SERIAL / LOCAL_SERIAL, or DynamoDB conditional writes / transactions. Expect LWT to be several times slower.' },
    { trap: 'Strong reads from a DynamoDB GSI or a global table replica', why: 'DynamoDB <code>ConsistentRead=true</code> is supported on base tables and LSIs in the same region. GSIs and DynamoDB Streams are eventually consistent, and global tables replicate asynchronously across regions by default (last writer wins).', fix: 'Read from the base table when you need read-after-write; route a user’s reads and writes to one region, or use multi-Region strong consistency for global tables where available and justified.' }
  ],
  scenarios: [
    { title: 'Password reset link says “invalid token” right after it was issued',
      symptom: 'About 1 in 50 resets fail immediately but work on retry a second later.',
      diagnose: 'The service writes the token at CL ONE and the verify endpoint reads at CL ONE; the two requests often hit different coordinators.',
      cause: 'R + W = 2 ≤ RF 3. The read reached a replica the write had not yet applied (it was under load).',
      fix: 'Use LOCAL_QUORUM for both statements on that table (configure per statement, not globally, to keep cheap reads elsewhere).',
      fixCode: `SimpleStatement st = SimpleStatement.newInstance(
    "SELECT user_id FROM reset_tokens WHERE token = ?", token)
  .setConsistencyLevel(DefaultConsistencyLevel.LOCAL_QUORUM);
session.execute(st);`, lang: 'java' },
    { title: 'One region down takes the whole app down',
      symptom: 'An outage in eu-west makes requests in us-east fail with <code>UnavailableException: Cannot achieve consistency level QUORUM</code>.',
      cause: 'Keyspace RF was {us-east: 3, eu-west: 3}; the app used QUORUM, which needs 4 of 6 replicas. With eu-west gone only 3 are reachable.',
      fix: 'Switch to LOCAL_QUORUM (2 of 3 in the local DC) and pin each app instance’s driver to its local DC (<code>basic.load-balancing-policy.local-datacenter</code>).' },
    { title: 'Deleted users reappear after a node rebuild',
      symptom: 'GDPR-deleted rows come back weeks later.',
      cause: 'Repairs had been failing silently for a month. A replica that missed the deletes kept the data after the tombstones were purged (past <code>gc_grace_seconds</code>); the next repair streamed the live data back.',
      fix: 'Alert on repair completion per table, run Cassandra Reaper on a schedule shorter than <code>gc_grace_seconds</code>, and re-issue deletes after the incident.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'N = 3. Which (R, W) pairs guarantee that a read sees the latest acknowledged write (ignoring concurrent writes)?', options: ['(1, 1)', '(1, 2)', '(2, 2) and (1, 3)', 'Only (3, 3)'], answer: 2, explain: 'R + W must exceed N: 2+2 = 4 > 3 and 1+3 = 4 > 3. (1,2) gives 3, not &gt; 3.' },
    { kind: 'concept', q: 'Keyspace RF = {dc1: 3, dc2: 3}. How many replica acks does QUORUM need?', options: ['2', '3', '4', '6'], answer: 2, explain: 'QUORUM = ⌊6/2⌋ + 1 = 4, across both DCs. LOCAL_QUORUM would need ⌊3/2⌋ + 1 = 2 in the local DC.' },
    { kind: 'concept', q: 'N = 3, W = 3 (ALL), R = 1. One replica goes down. What fails?', options: ['Reads', 'Writes', 'Both', 'Neither'], answer: 1, explain: 'W=ALL needs every replica, so writes fail with Unavailable. Reads at ONE still succeed and are consistent because every acked write reached all 3.' },
    { kind: 'concept', q: 'What does a Merkle tree let two replicas do during anti-entropy repair?', options: ['Encrypt the stream', 'Compare hashes of token ranges top-down and stream only the ranges that differ', 'Elect a leader', 'Order writes by vector clock'], answer: 1, explain: 'Each leaf hashes a token sub-range; parents hash their children. Equal roots mean equal data; otherwise descend only into differing subtrees.' },
    { kind: 'concept', q: 'Why is <code>INSERT … IF NOT EXISTS</code> slower than a plain insert in Cassandra?', options: ['It writes to every DC synchronously', 'It runs a Paxos round (prepare/promise, read, propose/accept, commit) among replicas', 'It disables the memtable', 'It forces CL ALL'], answer: 1, explain: 'LWTs use Paxos at SERIAL or LOCAL_SERIAL, with several round trips (Cassandra 5.0 ships an improved Paxos v2 that reduces them). Use them only for compare-and-set.' },
    { kind: 'concept', q: 'DynamoDB: a <code>GetItem</code> with <code>ConsistentRead=true</code> on a 6 KB item costs how many RCU?', options: ['0.5', '1', '2', '6'], answer: 2, explain: 'Reads are billed in 4 KB units, rounded up: 6 KB → 2 units. Strongly consistent = 1 RCU per unit → 2 RCU (eventually consistent would be 1).' },
    { kind: 'concept', q: 'With sloppy quorum (Dynamo-style), why can R + W &gt; N still return stale data?', options: ['Because R is ignored', 'Writes may be acked by substitute nodes outside the key’s N home replicas, so the read set need not overlap them', 'Because of Merkle trees', 'It cannot'], answer: 1, explain: 'During failures, hinted writes land on other nodes. Until hinted handoff returns them home, a read of the home replicas can miss the write.' }
  ],
  interview: [
    { q: 'Explain R + W > N.', a: '<p>Each key has N replicas. If a write is acknowledged by W and a read consults R, then when R + W &gt; N the two sets must share at least one replica (pigeonhole), so the read sees the latest acknowledged write and returns it by timestamp. Typical: N=3, R=W=2. R=1, W=N optimises reads; W=1, R=N optimises writes.</p>', lvl: 'core' },
    { q: 'Does R + W > N give linearizability?', a: '<p>No. Anomalies remain: concurrent writes resolved by last-write-wins (with clock skew); a write that failed after reaching fewer than W replicas may still be read later (not rolled back); sloppy quorums; and a read that sees a new value on one replica followed by a read that does not, unless read repair is blocking (Cassandra does blocking read repair to give monotonic quorum reads). For linearizable compare-and-set use Paxos/LWT or a leader-based store.</p>', lvl: 'deep' },
    { q: 'Compare Cassandra consistency levels ONE, QUORUM, LOCAL_QUORUM, EACH_QUORUM and ALL.', a: '<ul><li><b>ONE</b>: one replica; fastest, most available, weakest.</li><li><b>QUORUM</b>: majority of all replicas across DCs; cross-DC latency.</li><li><b>LOCAL_QUORUM</b>: majority in the coordinator’s DC; the usual default for multi-DC.</li><li><b>EACH_QUORUM</b>: a quorum in every DC (writes).</li><li><b>ALL</b>: every replica; any failure makes it unavailable.</li></ul><p>Plus SERIAL / LOCAL_SERIAL for the Paxos phase of LWTs, and ANY (writes only, a hint is enough).</p>', lvl: 'core' },
    { q: 'What are hinted handoff, read repair and anti-entropy repair?', a: '<ul><li><b>Hinted handoff</b>: the coordinator stores writes for a down replica and replays them when it returns (within <code>max_hint_window</code>).</li><li><b>Read repair</b>: on a read at CL &gt; ONE, digest mismatches trigger a full read and the newest version is written back to the stale replicas in the read set. (Cassandra 4.0 removed the probabilistic background <code>read_repair_chance</code>.)</li><li><b>Anti-entropy</b>: <code>nodetool repair</code> builds Merkle trees per token range, compares them across replicas and streams differences. It is the only mechanism that fixes data nobody reads.</li></ul>', lvl: 'core' },
    { q: 'What is a sloppy quorum?', a: '<p>From Amazon’s Dynamo paper: when home replicas are unreachable, writes go to the next healthy nodes on the ring with a hint, and those count toward W. It increases write availability but means R + W &gt; N no longer guarantees overlap with the home replicas until handoff completes. Cassandra does not count hints toward the consistency level (only CL ANY accepts a hint).</p>', lvl: 'deep' },
    { q: 'How do lightweight transactions work in Cassandra?', a: '<p>An LWT (<code>IF NOT EXISTS</code>, <code>IF col = ?</code>) runs a Paxos round among the partition’s replicas: prepare/promise, read the current value, propose/accept, then commit. A quorum at SERIAL (or LOCAL_SERIAL) must agree. It gives linearizable compare-and-set on one partition, at several times the latency. Mixing LWT and non-LWT writes to the same cells breaks its guarantees. Cassandra 5.0 adds Paxos v2 with fewer round trips.</p>', fu: 'When would you avoid LWTs? (High-contention keys: contention causes retries and timeouts; use a different design or a leader-based store.)', lvl: 'deep' },
    { q: 'DynamoDB consistency options?', a: '<p>Reads are eventually consistent by default (0.5 RCU per 4 KB). <code>ConsistentRead=true</code> returns the latest committed write on base tables and LSIs (1 RCU per 4 KB, not supported on GSIs). Writes are durable across three AZs before acknowledgement. Conditional writes give compare-and-set on one item; <code>TransactWriteItems</code>/<code>TransactGetItems</code> give ACID across up to 100 items at 2× cost. Global tables replicate asynchronously by default.</p>', lvl: 'core' },
    { q: 'How would you pick consistency levels for a social app on Cassandra?', a: '<p>Profile and auth data: LOCAL_QUORUM read and write (read-your-writes in the DC). Feeds and counters of likes: ONE / LOCAL_ONE, staleness is fine. Username uniqueness: LWT <code>IF NOT EXISTS</code> at LOCAL_SERIAL. Writes that must survive a DC loss: EACH_QUORUM. Set per statement, not one global default.</p>', lvl: 'core' },
    { q: 'How do quorum systems relate to CAP and PACELC?', a: '<p>Under a partition, a coordinator that cannot reach W or R replicas must refuse (consistent, unavailable) or the client must lower the level (available, possibly stale). Without a partition, higher R/W costs latency: the PACELC “else latency vs consistency” choice, made per request. See <a href="distributed-sql.html">distributed SQL</a> for the leader-based alternative.</p>', lvl: 'deep' },
    { q: 'Why does Cassandra need gc_grace_seconds, and how does it relate to repair?', a: '<p>Tombstones must live long enough to reach every replica, otherwise a replica that missed the delete would resurrect the data. <code>gc_grace_seconds</code> (default 864000 s = 10 days) is how long tombstones are kept before compaction may purge them. Every replica must be repaired within that window.</p>', lvl: 'deep' }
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
--      False | asha |       7     <- someone else won`, note: '<code>CONSISTENCY</code> and <code>SERIAL CONSISTENCY</code> are cqlsh commands; drivers set them per statement.' },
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
if (!rs.wasApplied()) throw new UsernameTakenException(name);`, note: 'In Spring Data Cassandra, <code>@Consistency(DefaultConsistencyLevel.LOCAL_QUORUM)</code> on a repository method or <code>InsertOptions.builder().consistencyLevel(…)</code> do the same.' },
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
    .build());   // throws ConditionalCheckFailedException if it would go negative`, note: 'For multi-item atomicity use <code>TransactWriteItems</code>. Storage internals: <a href="lsm-vs-btree.html">LSM vs B-tree</a> and <a href="../../cb-sys-design/system-design/systems/storage-engines.html">storage engines</a>.' }
  ]
});
