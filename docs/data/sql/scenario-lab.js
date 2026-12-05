IA.register({
  track: 'sql',
  slug: 'scenario-lab',
  title: 'Scenario lab: 12 real systems',
  tagline: 'Twelve systems that architects get asked about in interviews and design reviews. For each one, <b>guess first</b>. Then compare with the pick, the deciding numbers, the alternatives that lose, and <b>what breaks at 10×</b>.',
  tldr: {
    problem: 'Knowing what each database does is not the same as choosing one under constraints. Interviews test whether you can tie a choice to <i>numbers</i> and name what fails next.',
    model: '<ol><li>Read the brief and pull out the hard numbers: writes/s, size, regions, latency, consistency.</li><li>Find the one requirement that forces a choice.</li><li>Pick the simplest store that meets it.</li><li>Name the rejected options and the bottleneck at 10× load.</li></ol>',
    hook: 'Half of the twelve end up on Postgres or a Postgres extension. For the others, one number decides: a write rate, a hop count, a region-outage rule, or a scan size.',
    facts: [
      { v: '12', l: 'scenarios, from payments to RAG memory' },
      { v: '1', l: 'requirement usually decides each scenario. Find it before you name products.' },
      { v: '10×', l: 'growth question: what breaks first, and what would you change?' }
    ]
  },
  intro: {
    what: 'This page is practice. Each card describes a real kind of system with a few numbers. You choose the database you would use as the <b>main store</b>. Then you reveal how an experienced architect would choose, and why. There is rarely one perfect answer. There is usually one <b>best-justified</b> answer.',
    analogy: { icon: '🩺', title: 'Like a doctor’s differential diagnosis', text: 'A doctor lists possible causes, then uses one or two test results to rule most of them out. An architect lists possible stores, then uses one or two numbers to rule most of them out: write rate, number of regions, query shape.' },
    steps: [
      { t: 'Read the numbers', d: 'Writes per second, data size, number of regions, latency target, and how strict consistency must be.' },
      { t: 'Find the dominant query', d: 'Lookup by key? Search with typos? Hops through a graph? Aggregates over billions of rows? Nearest vectors?' },
      { t: 'Start with Postgres', d: 'Ask: does any number or query break it? If not, Postgres is the pick, maybe with an extension.' },
      { t: 'Name the next failure', d: 'Say what breaks at 10× and how you would respond. This separates a senior answer from a list of products.' }
    ],
    terms: [
      ['primary store', 'The source of truth for the data.'],
      ['secondary store', 'A derived copy (cache, search index, graph, warehouse) that you can rebuild from the primary store.'],
      ['last-writer-wins (LWW)', 'A conflict rule in multi-region stores: the write with the later timestamp wins, and the other write is lost.'],
      ['hot partition / hotspot', 'One key or range that gets far more traffic than the others.'],
      ['10× test', 'Asking what fails first if load or data grows tenfold.']
    ]
  },
  visual: {
    title: 'Guess, then reveal',
    caption: 'Pick a scenario card, read the brief and choose your guess. Then press Play to reveal the pick, the reasoning, the rejected alternatives and what breaks at 10×. Green marks the pick. Amber marks a defensible alternative.'
  },
  extras: [
    { id: 'scenario-lab-matrix', title: 'All twelve at a glance', label: 'Cheat sheet', caption: 'Answers stay hidden until you show them. Click a header to sort. Filter by whether the main store is Postgres-based or a specialist.' }
  ],
  gotchas: [
    { trap: 'Naming products before requirements', why: 'Opening with “we’ll use Kafka, Cassandra and Elasticsearch” tells the interviewer you are matching patterns, not designing.', fix: 'Restate the numbers and the dominant query first, then pick. Say “Postgres unless…” and finish the sentence.' },
    { trap: 'Ignoring the write rate vs read rate split', why: 'Scaling reads is cheap: add replicas and caches. Scaling writes beyond one server is what forces sharding or a different store.', fix: 'Always estimate reads/s and writes/s separately.' },
    { trap: 'Treating “global” as one requirement', why: 'Global reads, global writes, and data residency (data must stay in a country) lead to different designs.', fix: 'Ask which one it is. Most “global” apps need regional reads and a home region per user.' },
    { trap: 'Forgetting how the secondary store is fed', why: 'If you add Redis, Elasticsearch or a graph database without saying how it stays in sync, you skip the hardest part.', fix: 'Say: “Fed from Postgres by Change Data Capture (CDC) or an outbox. Consumers are idempotent, so replays are safe. The store can be rebuilt.”' },
    { trap: 'No 10× answer', why: 'Every design has a next bottleneck. If you do not name it, the interviewer assumes you never stress-tested the design.', fix: 'For each pick, name the first limit (hot key, partition size, memory, scan cost) and your response.' }
  ],
  scenarios: [
    { title: 'Design review: “we chose Cassandra for the ledger”',
      symptom: 'A team proposes Cassandra for a payments ledger “because it scales”. Expected volume: 800 transfers/s.',
      cause: 'A transfer changes several rows atomically and must keep rules such as “no negative balance”. Cassandra’s lightweight transactions cover one partition only and cost several round trips. Rules that span accounts would move into application code.',
      fix: 'Use Postgres with a double-entry, append-only ledger. 800 transfers/s fits one server easily. Write down the numbers that would justify revisiting: sustained write rate, multi-region writes.' },
    { title: 'Incident: leaderboard rank page times out at peak',
      symptom: '“Your rank” runs <code>SELECT count(*) FROM scores WHERE score &gt; $1</code> on every page view. The 99th-percentile (p99) latency is 4 s in the evening.',
      cause: 'Each request counts millions of rows to rank one player. An index helps, but the work still grows with the number of better players.',
      fix: 'Keep scores in Postgres. Mirror them into a Redis sorted set (<code>ZADD</code>, <code>ZREVRANK</code>). If Redis loses data, rebuild it from Postgres.' },
    { title: 'Incident: RAG returns another tenant’s document',
      symptom: 'A Retrieval-Augmented Generation (RAG) assistant quoted a document the user should not see.',
      cause: 'Vectors lived in a separate vector store. Permissions were copied there when documents were ingested. Nothing updated them when access was revoked.',
      fix: 'Move the vectors to pgvector, next to the access-control tables, and filter in the same query. Or sync permission changes with CDC, and add tests that check revocation.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Which single number most often decides between Postgres and a partitioned NoSQL store?', options: ['Total number of tables', 'Sustained write rate (and whether writes must be accepted in several regions)', 'Number of developers', 'Average row size'], answer: 1, explain: 'Reads scale with replicas and caches. Writes beyond one primary, or in several regions at once, force partitioning or consensus replication.' },
    { kind: 'concept', q: 'A leaderboard needs “rank of any player” at 30k updates/s. Best design?', options: ['Postgres ORDER BY with OFFSET', 'Redis sorted set for ranking, Postgres for durable scores', 'Cassandra table ordered by score', 'Elasticsearch sort'], answer: 1, explain: 'Sorted sets answer rank and range queries in O(log N), in memory. Keep the durable scores in Postgres so Redis can be rebuilt.' },
    { kind: 'concept', q: 'For the fraud graph, why not recursive CTEs in Postgres?', options: ['Postgres has no recursion', '4-hop traversals over a billion edges explode intermediate results; a graph store follows adjacency directly', 'CTEs can’t use indexes', 'Graph DBs are always faster'], answer: 1, explain: 'Recursive Common Table Expressions (CTEs) are fine for shallow traversals. Deep paths of unknown length over huge graphs are where graph databases earn their place.' },
    { kind: 'concept', q: 'Global user profiles must keep accepting writes during a region outage, and rare conflicting edits may be resolved by last-writer-wins. Best fit?', options: ['Single-primary Postgres', 'DynamoDB global tables or Cassandra', 'Neo4j', 'A columnar warehouse'], answer: 1, explain: 'Multi-leader key-value stores accept local writes in each region and replicate in the background. The brief says last-writer-wins (LWW) is acceptable.' },
    { kind: 'concept', q: 'Multi-tenant SaaS with 8,000 tenants. Which isolation model scales best operationally?', options: ['Database per tenant', 'Schema per tenant', 'Shared schema with tenant_id + RLS (Citus later)', 'One Postgres cluster per tenant'], answer: 2, explain: 'A shared schema keeps one migration path and one connection pool. Row-level security (RLS) adds a safety net. Distribute by tenant_id when one server is no longer enough.' },
    { kind: 'concept', q: 'Audit log with 7-year retention and tamper evidence. Which design fits?', options: ['Elasticsearch index with ILM', 'Append-only partitioned Postgres table, UPDATE/DELETE revoked, old partitions exported to locked object storage', 'Redis streams', 'A mutable table with an updated_at column'], answer: 1, explain: 'Insert-only plus partitioning keeps recent data fast and the archive cheap. Retention locks on object storage satisfy compliance for older years.' }
  ],
  interview: [
    { q: 'Walk me through how you would answer “design the storage for a chat app”.', a: '<p>First clarify:</p><ul><li>scale: daily active users (DAU), messages/s, retention</li><li>read patterns: latest N per channel, search, unread counts</li><li>consistency: ordering within a channel</li><li>geography</li></ul><p>At moderate scale: Postgres with a <code>(channel_id, id DESC)</code> index and partitioning. At very high write rates: a wide-column store with partition key <code>(channel_id, bucket)</code>, sorted by message id. Add search through CDC, and Redis for presence and unread counts. Name the 10× risks: huge channels, tombstones, and fan-out to many readers.</p>', lvl: 'core' },
    { q: 'How do you justify picking Postgres in an interview without sounding unambitious?', a: '<p>Tie it to numbers: “A peak of 2,000 writes/s and 500 GB fit one tuned primary with headroom. We need multi-row transactions and ad-hoc queries.” Then show you know the limits: “If writes pass ~X, or we need multi-region writes, we move to Citus or distributed SQL. Search moves to Elasticsearch, fed by CDC, at Y queries per second.” That shows judgment, not timidity.</p>', lvl: 'core' },
    { q: 'What is the 10× question and how do you answer it?', a: '<p>Multiply the key dimension (writes, data, tenants, queries per second) by 10. Find the first component to max out: a hot key, a partition size, memory for an index, scan cost, connection count. Then give your response: shard, bucket by time, cache, pre-aggregate, move to a specialist store, or change the requirement.</p>', lvl: 'core' },
    { q: 'When does a cache become a second store you must design carefully?', a: '<p>When it holds data that is hard to rebuild (leaderboards, counters, sessions), or when stale reads cost the business money. Then you need what a database needs:</p><ul><li>persistence settings</li><li>a rebuild path from the primary</li><li>rules for when entries are invalidated</li><li>capacity planning</li></ul>', lvl: 'deep' },
    { q: 'IoT telemetry: TimescaleDB or ClickHouse?', a: '<p><b>TimescaleDB</b> when you want Postgres: joins with device metadata, transactions, one stack to operate. It suits operational queries on recent data, up to roughly tens of thousands of rows/s per server with batching.</p><p><b>ClickHouse</b> when analytics over billions of rows dominates, and you accept a separate system where updates work differently.</p><p>Many teams use both: TimescaleDB (or Postgres) for operations, ClickHouse for analytics, both fed by Kafka.</p>', lvl: 'deep' },
    { q: 'Product search: why feed Elasticsearch via CDC instead of writing to it from the service?', a: '<p>A dual write can fail halfway: one store gets the change, the other does not. Nothing makes the two writes atomic. CDC reads committed changes from the database log, in order, so the index converges to the database. Consumers upsert by id with a version number, so a replayed event does no harm. You can always reindex from the source.</p>', lvl: 'core' },
    { q: 'For RAG, what changes your mind from pgvector to a dedicated vector DB?', a: '<p>Measured limits, such as:</p><ul><li>more vectors (or dimensions) than fit one server’s memory with acceptable index build times</li><li>more queries per second than replicas can serve</li><li>recall or latency targets that tuning cannot meet</li><li>required features, e.g. built-in hybrid ranking or isolation for very many tenants</li></ul><p>Against it: a second store, permission sync, and keeping deletes consistent.</p>', lvl: 'deep' },
    { q: 'Global profile store: DynamoDB global tables vs distributed SQL?', a: '<p><b>Global tables</b>: local reads and writes in every region, replication in the background, last-writer-wins (LWW) on conflicts, very simple operations, access by key only. Since 2025 an opt-in multi-region strong-consistency mode exists, with slower writes.</p><p><b>Distributed SQL</b>: strong consistency and full SQL. Writes wait for a majority across regions, unless each row has a home region.</p><p>Choose by two questions: may a concurrent edit be lost, and how long may a write take?</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Leaderboard: Postgres truth + Redis rank (Spring)', lang: 'java', code: `@Transactional
public void recordScore(long playerId, long matchId, int score) {
  matchRepo.save(new MatchResult(matchId, playerId, score));          // durable truth
  int best = scoreRepo.upsertBest(playerId, score);                    // INSERT ... ON CONFLICT DO UPDATE
  // after commit: update the derived ranking
  TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
    @Override public void afterCommit() {
      redis.opsForZSet().add("lb:season:42", String.valueOf(playerId), best);
    }
  });
}

public Long rankOf(long playerId) {             // 0-based rank, highest score first
  return redis.opsForZSet().reverseRank("lb:season:42", String.valueOf(playerId));
}`, note: 'If Redis loses data, rebuild the sorted set from the <code>best_score</code> table. An afterCommit update is lost if the app crashes right after commit. For a stronger guarantee, publish the update through an outbox.' }
  ]
});
