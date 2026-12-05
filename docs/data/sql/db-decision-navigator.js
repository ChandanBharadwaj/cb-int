IA.register({
  track: 'sql',
  slug: 'db-decision-navigator',
  title: 'Decision navigator: which database?',
  tagline: 'Picking a database is a <b>search for forcing requirements</b>. Start with Postgres. Then ask, one question at a time, <i>which requirement Postgres cannot meet</i>. If none, you are done.',
  tldr: {
    problem: 'Teams often pick a data store because it is fashionable, or because of the last outage they read about. Then they pay for years: sync jobs between stores, extra on-call rotations and lost transactions.',
    model: 'Default to one relational primary. Add or switch stores only when a <b>named, measured requirement</b> forces it: write rate, geography, access pattern or data size. Write down what would change your mind.',
    hook: '“Why not MongoDB, Cassandra or a vector database?” Answer with a question: which requirement does Postgres fail, at what number? If you cannot name the number, keep Postgres.',
    facts: [
      { v: '1', l: 'store is the cheapest number of stores. Each extra one adds a sync path, a backup plan and an on-call rotation' },
      { v: 'CDC', l: 'change data capture: how secondary stores (search, warehouse, cache) should usually be fed. It reads the primary’s log, instead of the app writing to two places' },
      { v: 'undo?', l: 'is the architect’s key question: how hard is this to reverse? A cache is easy to remove. Migrating a primary store takes quarters' }
    ]
  },
  intro: {
    what: 'Applications keep their data in a <b>database</b>. There are many kinds: relational (tables and SQL), document, key-value, search, graph, analytics and more. Each kind is very good at some jobs and poor at others. Choosing one means matching <b>what your app needs to do with data</b> to what the database does well.',
    analogy: { icon: '🧰', title: 'A general-purpose toolbox, and specialist tools', text: 'A good multi-tool handles most jobs around the house. You buy a specialist tool, such as a tile cutter, only when a job comes up that the multi-tool really cannot do. Postgres is the multi-tool. Each specialist store is bought for one job, and each one must be stored, maintained and learned.' },
    steps: [
      { t: 'Describe the workload', d: 'Is it many small reads and writes from users? That is online transaction processing (<b>OLTP</b>). Is it big scans and aggregates for reports? That is online analytical processing (<b>OLAP</b>). Or is it both?' },
      { t: 'Write down the hard numbers', d: 'Writes per second, total data size, how many regions must accept writes, and the latency budget. Vague words like “huge” do not count.' },
      { t: 'List the access patterns', d: 'List how the app finds data: lookup by key, ad-hoc filters, full-text search, graph hops, “find similar” (vector search), time ranges. Each one may or may not need a special index or store.' },
      { t: 'Look for a forcing requirement', d: 'Start with Postgres. Switch or add a store only when one requirement clearly breaks it. Record why, and what would make you undo the choice.' },
      { t: 'Go deeper', d: 'After you pick a store, read how it works inside: <a href="sharding-strategies.html">sharding</a>, <a href="wide-column-modeling.html">wide-column modeling</a>, <a href="redis-internals.html">Redis</a>, <a href="search-engines.html">search</a>, <a href="time-series-columnar.html">time-series</a> and <a href="caching-architecture.html">caching patterns</a>.' }
    ],
    widget: 'db-decision-navigator-intro',
    terms: [
      ['OLTP', 'Online transaction processing: many short reads and writes, each touching a few rows (orders, logins).'],
      ['OLAP', 'Online analytical processing: few queries, each scanning millions of rows to aggregate (reports, dashboards).'],
      ['primary store', 'The source of truth. If it says the order exists, it exists.'],
      ['secondary store', 'A derived copy built for one access pattern (search index, cache, warehouse). You can rebuild it from the primary.'],
      ['forcing requirement', 'A measured need the current choice cannot meet, e.g. “writes must be accepted in 3 regions during a region outage”.'],
      ['ADR', 'Architecture Decision Record: a short document that states a decision, its reasons and its trade-offs.']
    ]
  },
  visual: {
    title: 'Walk the decision tree',
    caption: 'Answer the questions, then press Play. Each step checks whether your answer <b>forces</b> a move away from the Postgres default. The panel at the bottom shows the recommendation, the trade-offs and what would change it.'
  },
  extras: [
    { id: 'db-decision-navigator-forcing', title: 'Forcing-function table', label: 'Forcing table', caption: 'Roughly where a single Postgres server stops, and what teams usually add next. Filter by access pattern, or sort by any column. The thresholds are rules of thumb, not hard limits. Measure your own workload.' }
  ],
  gotchas: [
    { trap: '“We might need web scale” as a requirement', why: 'A distributed store chosen for a future that may never come costs you joins, transactions and ad-hoc queries today. Those are exactly what you need while you search for product-market fit.', fix: 'Write down the actual number (for example, 3k writes/s at peak) and the growth that would break the design. Revisit the choice when you reach 30–50% of that limit.' },
    { trap: 'Picking a store per microservice by taste', why: 'Five services with five different engines means five runbooks for backups, upgrades and failover. The team ends up expert in none of them.', fix: 'Adopt a small <b>paved road</b>: a short list of approved stores, for example Postgres, Redis and one warehouse. Any exception needs a written forcing requirement.' },
    { trap: 'Treating a search index or cache as the source of truth', why: 'Elasticsearch and Redis can lose acknowledged writes in some failure modes. They are built to be rebuilt from another source. If they hold the only copy, there is nothing to rebuild from.', fix: 'Keep the truth in the primary. Feed derived stores from CDC or a transactional outbox (an events table written in the same transaction), so you can always rebuild them.' },
    { trap: 'Benchmarking with the wrong shape', why: 'A key-value benchmark says nothing about a workload that is 30% ad-hoc filters and joins. Vendor benchmarks show the vendor’s best case.', fix: 'Replay your own query mix on the candidate at 2–3× expected peak. The top 20 queries from pg_stat_statements are a good start.' },
    { trap: 'Ignoring the ops budget', why: 'A self-managed Cassandra or Elasticsearch cluster needs people who understand compaction, repairs, shard sizing and Java heap tuning.', fix: 'Count the operations cost as a requirement. For a small team, a managed service, or staying on one engine, is often the right answer.' },
    { trap: 'Not writing down “what would change my mind”', why: 'Without exit criteria, nobody revisits the decision. Or the team revisits it on a whim after every incident.', fix: 'End every database Architecture Decision Record (ADR) with 2–3 measurable triggers, for example “p99 write latency > 50 ms at peak after tuning”.' }
  ],
  scenarios: [
    { title: 'Startup moved to a NoSQL store for scale; month 6: reporting is impossible',
      symptom: 'Finance needs “revenue by plan by month, excluding refunds”. Each report is a custom batch job that scans every document.',
      cause: 'The team chose the store for a write rate of about 200 writes/s, which a single Postgres handles easily. The real access pattern was ad-hoc questions. The new store handles joins and ad-hoc aggregates poorly.',
      fix: '<ul><li>Move the system of record back to Postgres: dual-write, backfill, compare reads from both (shadow-read), then cut over.</li><li>Use CDC into a warehouse for reporting.</li><li>Record the measured write rate in the ADR.</li></ul>' },
    { title: 'Three stores, one customer record, three different answers',
      symptom: 'Support sees a customer’s new email in the app. Search and the CRM export still show the old one, sometimes for days.',
      cause: 'The service writes to Postgres, Elasticsearch and a Redis cache separately (dual writes). Nobody retries the partial failures, so the copies drift apart.',
      fix: '<ul><li>Make Postgres the only write target.</li><li>Publish changes through a transactional outbox or Debezium CDC, with idempotent consumers.</li><li>Add a nightly reconciliation count.</li></ul><p>See <a href="polyglot-persistence.html">Polyglot persistence</a>.</p>' },
    { title: 'Multi-region “active-active” on a single-primary Postgres',
      symptom: 'EU users see 180 ms extra latency on every write. A US region outage stopped writes for everyone for 20 minutes.',
      cause: 'The requirement “accept writes in both regions during a region outage” was real, but nobody wrote it down. So the design used a single primary with cross-region replicas.',
      fix: 'Either relax the requirement: EU writes go to the US, and failover takes minutes. Or move the affected data to a distributed SQL store with regional placement. See <a href="distributed-sql.html">Distributed SQL</a>.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'A B2B SaaS app: 400 writes/s at peak, 300 GB, one region, lots of ad-hoc admin filters, a search box over names. Best primary?', options: ['MongoDB', 'PostgreSQL, using pg_trgm/tsvector for the search box', 'Cassandra', 'Elasticsearch as the primary'], answer: 1, explain: 'Nothing here forces a move. 400 writes/s and 300 GB fit comfortably on one Postgres node. A name search box fits trigram indexes (matching on three-letter chunks) or full-text indexes. Elasticsearch is not built to be a system of record.' },
    { kind: 'concept', q: 'Which requirement is a <b>true forcing function</b> away from a single-primary Postgres?', options: ['“We want to be able to scale”', 'Writes must succeed in two regions while the network between them is partitioned', 'The team prefers JSON', 'Data will reach 200 GB next year'], answer: 1, explain: 'A single primary cannot accept writes on both sides of a partition. You need a multi-leader design or a consensus-based distributed database, plus the latency that comes with it. The other options are preferences, or sizes Postgres handles.' },
    { kind: 'concept', q: 'Product wants semantic search over 2 million support articles. You already run Postgres. First move?', options: ['Add a dedicated vector database', 'Add pgvector with an HNSW index and measure recall and latency', 'Move everything to Elasticsearch', 'Store embeddings in Redis'], answer: 1, explain: '2M vectors is well within what pgvector handles on one node. An HNSW index (a graph-based index for approximate nearest-neighbor search) keeps lookups fast. You also keep transactional filters (tenant, permissions) in the same query. A dedicated vector database is justified by much larger sets, very high queries per second (QPS), or features you measured you need.' },
    { kind: 'concept', q: 'The ops team is two people, with no database administrator (DBA). Which choice adds the most operational risk?', options: ['Managed Postgres with a read replica', 'Self-managed Cassandra + self-managed Elasticsearch', 'Managed Postgres + managed Redis', 'Postgres + a managed warehouse'], answer: 1, explain: 'Each self-managed distributed store needs its own expertise: repairs, compaction, shard sizing, Java heap tuning. The operations budget is a real requirement.' },
    { kind: 'concept', q: 'Dashboards run GROUP BY over 2 billion events, and they slow down the OLTP database. Best fix?', options: ['Add more indexes on the OLTP tables', 'Stream changes via CDC to a columnar store and point dashboards there', 'Switch the OLTP database to MongoDB', 'Run dashboards less often'], answer: 1, explain: 'Large aggregates are an OLAP access pattern. A columnar engine stores each column separately, so it scans only the needed columns, compressed. And the OLTP primary stops paying for reporting.' },
    { kind: 'concept', q: 'What belongs in the “what would change my mind” section of a database ADR?', options: ['A list of competitor databases', 'Measurable triggers, e.g. sustained 20k writes/s or a multi-region write requirement', 'The vendor’s benchmark results', 'Nothing; decisions should be final'], answer: 1, explain: 'Exit criteria must be measurable. Then the team revisits the decision at the right time, not on instinct.' }
  ],
  interview: [
    { q: 'Walk me through how you would choose a database for a new system.', a: '<p>Start from the <b>access patterns and numbers</b>, not from products:</p><ul><li>workload type (OLTP, OLAP or mixed)</li><li>consistency needs per entity</li><li>data shape</li><li>write rate, data size and growth</li><li>where in the world writes come from</li><li>latency budget</li><li>team skills</li></ul><p>Default to a relational primary, usually Postgres, and test each requirement against it. Move or add a store only for a forcing requirement. Record the trade-offs and exit criteria in an ADR.</p>', fu: 'What if the interviewer says “assume 1M writes per second”? (Ask what kind of writes, what consistency and what reads. Then pick a partitioned store with a partition key designed for the access pattern.)', lvl: 'core' },
    { q: 'Why is “start with Postgres” a reasonable default, and when is it wrong?', a: '<p>Postgres covers transactions, constraints, joins, ad-hoc SQL, JSONB, full-text search, geospatial data (PostGIS), vectors (pgvector) and time series (partitioning or TimescaleDB). It has mature tooling, and every major cloud offers it as a managed service.</p><p>The default is wrong when a requirement breaks a single primary:</p><ul><li>multi-region writes during network partitions</li><li>sustained write rates beyond one tuned node</li><li>petabyte-scale analytics</li><li>a dominant access pattern that a specialist does much better, such as deep graph traversal or relevance-ranked search at scale</li></ul>', lvl: 'core' },
    { q: 'How do you size whether one Postgres node is enough?', a: '<p>Measure, don’t guess.</p><ul><li>Estimate peak writes/s, rows per write, and write-ahead log (WAL) volume per second.</li><li>Compare the working set (the data touched often) against RAM, and note the largest tables.</li><li>Load-test the top queries from <code>pg_stat_statements</code> at 2–3× peak.</li></ul><p>Before you consider sharding, try vertical headroom (a bigger instance), read replicas for reads, and partitioning for very large tables.</p>', lvl: 'deep' },
    { q: 'What is the difference between a primary and a secondary store, and why does it matter?', a: '<p>The primary is the source of truth, protected by transactions and backups. A secondary (search index, cache, warehouse, vector index) is <b>derived</b>, and you must be able to rebuild it from the primary. That decides three things: the sync design (CDC or outbox from the primary), backup priorities, and which store wins when they disagree.</p>', lvl: 'core' },
    { q: 'A PM asks for MongoDB “because our data is JSON”. How do you respond?', a: '<p>Ask what queries the data must answer and what must be atomic. MongoDB can be fine if documents are self-contained and rarely joined, and the team knows it well. But JSON alone is not a forcing requirement. Postgres JSONB with GIN indexes (inverted indexes over keys and values) stores and queries JSON. It also keeps relational joins and constraints for the parts that need them.</p>', lvl: 'core' },
    { q: 'How do you factor team skills and ops budget into the decision?', a: '<p>Treat them as a hard requirement with a cost. Each engine needs skills for upgrades, backup and restore, failover, monitoring and capacity planning. A small team should prefer managed services and fewer engines. A store the team cannot restore from backup is a liability, whatever its benchmark says.</p>', lvl: 'core' },
    { q: 'How do you make a database decision reversible?', a: '<ul><li>Put data access behind repositories or a service boundary.</li><li>Keep the schema and events documented.</li><li>Feed secondaries from CDC, so you can swap them.</li><li>For the primary, keep a migration path ready: logical replication, or a playbook of dual-write, backfill, shadow-read, then cutover.</li><li>Use stable IDs that do not depend on one engine.</li></ul>', lvl: 'deep' },
    { q: 'Name three signals that it is time to add a second store.', a: '<ul><li>A query class dominates load, and indexes or replicas cannot fix it. Examples: 10-billion-row aggregates, relevance-ranked fuzzy search.</li><li>A latency target that a cache meets far more cheaply, such as sub-millisecond reads of hot keys at very high QPS.</li><li>An isolation need: analytics must not affect OLTP, so analytics moves to a separate store.</li></ul>', lvl: 'deep' },
    { q: 'What goes into a database ADR?', a: '<ul><li>context and numbers</li><li>options considered</li><li>the decision</li><li>consequences, positive and negative</li><li>operational plan: backups, failover, owners</li><li>sync strategy for derived stores</li><li><b>exit criteria</b></li></ul><p>Keep it to one page, and link the load-test results.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Keep the store swappable: a port in Spring', lang: 'java', code: `// Domain code depends on this port, not on JPA or a vendor SDK.
public interface ProductSearch {
  List<ProductHit> search(String query, long tenantId, int limit);
}

// v1: Postgres full-text, same transaction boundary as the catalog
@Repository
class PgProductSearch implements ProductSearch {
  private final JdbcTemplate jdbc;
  PgProductSearch(JdbcTemplate jdbc) { this.jdbc = jdbc; }
  public List<ProductHit> search(String q, long tenantId, int limit) {
    return jdbc.query("""
      SELECT id, name, ts_rank(tsv, websearch_to_tsquery('english', ?)) AS r
      FROM product
      WHERE tenant_id = ? AND tsv @@ websearch_to_tsquery('english', ?)
      ORDER BY r DESC LIMIT ?""",
      (rs, i) -> new ProductHit(rs.getLong("id"), rs.getString("name")),
      q, tenantId, q, limit);
  }
}
// v2 (only if a forcing requirement appears): an Elasticsearch adapter fed by CDC.`, note: 'The port (an interface owned by your domain code) turns adding a specialist store into an adapter change, not a rewrite.' }
  ]
});
