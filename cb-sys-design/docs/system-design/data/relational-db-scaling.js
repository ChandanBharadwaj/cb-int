SD.register({
  slug: 'relational-db-scaling',
  domain: 9,
  title: 'Scaling a Relational Database',
  examples: 'Postgres, PgBouncer, Vitess, Citus, Notion, Figma',
  tagline: 'One Postgres goes a long way. Climb the ladder <b>one rung at a time</b>: fix queries, pool connections, add replicas, partition, split, and only then <b>shard</b>.',
  tldr: {
    problem: 'A single database server has limits: CPU, memory, disk, connections, and one machine that takes every write. As traffic grows, each limit is hit in turn.',
    idea: 'Use the <b>cheapest fix that removes the current bottleneck</b>. Reads scale with replicas and caches. Connections scale with a pooler. Only <b>write volume and data size</b> force you to split data across primaries.',
    insight: 'Every rung costs something. Replicas cost <i>freshness</i>. Partitioning constrains your keys. Sharding costs <i>joins, transactions and unique constraints</i> across shards. Name the cost before you take the step.',
    numbers: [
      { v: '1 primary', l: 'unsharded Postgres with ~50 read replicas behind ChatGPT (OpenAI, 2026)' },
      { v: '480 → 32', l: 'logical shards on physical databases (Notion, 2021)' },
      { v: '41 · 13 · 10', l: 'ID bits: time · logical shard · sequence (Instagram, 2012)' }
    ]
  },

  intro: {
    what: 'A relational database such as Postgres stores rows in tables and lets you query them with SQL. <b>Scaling</b> it means keeping it fast and available as data, traffic and the number of app servers grow. There is a standard order of steps, from cheap to expensive.',
    analogy: {
      icon: '🏪',
      title: 'A shop that keeps getting busier',
      text: 'First you tidy the shelves so staff find things faster (indexes). Then you add a queue so customers do not all crowd the till (connection pooling). Then you hire assistants who answer questions from a copy of the catalogue (read replicas). Only when one till cannot ring up all the sales do you open branches, each with its own customers (shards). The analogy breaks in one place: the assistants\' catalogue copy is always slightly out of date.'
    },
    problem: 'Your app starts with one database. A year later a slow report locks the checkout, a deploy opens too many connections, and the biggest table no longer fits in memory. <b>Which limit did you hit, and what is the smallest change that removes it?</b> Jumping straight to sharding solves the wrong problem at ten times the cost.',
    story: [
      {
        stage: 'naive',
        title: 'One database does everything',
        text: 'Every app server opens connections to <b>one Postgres</b>. It handles reads, writes, reports and background jobs. This is the right design at the start: one place for the data, real transactions, simple backups.',
        scene: {
          nodes: [
            { id: 'app', label: 'App servers', sub: 'reads + writes', kind: 'service', at: [210, 0] },
            { id: 'db', label: 'Postgres', sub: 'one server', kind: 'store', at: [210, 120] }
          ],
          edges: [{ from: 'app', to: 'db', bidi: true }],
          flow: ['app>db', 'db>app']
        }
      },
      {
        stage: 'breaks',
        title: 'Three different limits, one server',
        text: 'More app servers mean <b>more connections</b>, and each Postgres connection is a whole process. Reads compete with writes for CPU and memory. The biggest table and its indexes outgrow RAM, so every query hits the disk.',
        scene: {
          nodes: [
            { id: 'app', label: 'App ×200', sub: '4,000 connections', kind: 'service', at: [70, 0] },
            { id: 'rep', label: 'Reports', sub: 'slow scans', kind: 'compute', at: [350, 0] },
            { id: 'db', label: 'Postgres', sub: 'CPU 100%', kind: 'store', at: [210, 120] }
          ],
          edges: [{ from: 'app', to: 'db' }, { from: 'rep', to: 'db' }],
          flow: [['app>db', 'rep>db'], ['app>db', 'rep>db']],
          err: ['db'],
          badges: { db: ['too many clients', 'err'], app: ['timeouts', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Remove one bottleneck at a time',
        text: 'A <b>connection pooler</b> shares a few real connections between many clients. <b>Read replicas</b> take the reads. When one machine cannot take all the <b>writes</b>, split the data by a key into <b>shards</b>, each with its own primary.',
        scene: {
          nodes: [
            { id: 'app', label: 'App ×200', sub: 'small pools', kind: 'service', at: [210, 0] },
            { id: 'pool', label: 'Pooler', sub: '4,000 → 60 conns', kind: 'edge', at: [210, 110] },
            { id: 'db', label: 'Primary A', sub: 'tenants 1–500', kind: 'store', at: [70, 220] },
            { id: 'r', label: 'Replicas', sub: 'reads', kind: 'store', at: [210, 220] },
            { id: 'db2', label: 'Primary B', sub: 'tenants 501+', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'app', to: 'pool' }, { from: 'pool', to: 'db' }, { from: 'pool', to: 'r' }, { from: 'pool', to: 'db2' }, { from: 'db', to: 'r', dashed: true }],
          flow: ['app>pool', ['pool>db', 'pool>r', 'pool>db2']],
          ok: ['db', 'r', 'db2'],
          badges: { pool: ['60 conns', 'ok'] }
        }
      }
    ],
    usedBy: ['Notion (sharded Postgres)', 'Figma (sharded Postgres)', 'Instagram (sharded Postgres)', 'OpenAI (one primary, many replicas)', 'YouTube and Slack (Vitess on MySQL)', 'Citus users on Azure'],
    whenToUse: [
      'You already run Postgres or MySQL and the workload is growing past what one comfortable server gives you',
      'You need to keep SQL, joins and transactions for most queries',
      'Most queries are naturally scoped to one <b>tenant, user or workspace</b>, which gives you a clean shard key later'
    ],
    whenNot: [
      'You are starting fresh and already know you need multi-region writes with strong consistency: look at <a href="distributed-sql.html">Distributed SQL</a>',
      'The data is simple key lookups at huge write rates: a <a href="kv-store.html">Distributed Key-Value Store</a> fits better',
      'The real problem is repeated identical reads: add a <a href="distributed-cache.html">cache</a> before touching the database layout'
    ],
    glossary: [
      { term: 'Primary', def: 'The one server that accepts writes for a set of data.' },
      { term: 'Read replica', def: 'A copy of the primary that replays its changes and serves read-only queries.' },
      { term: 'Replication lag', def: 'How far a replica is behind the primary, in time or in bytes of log.' },
      { term: 'Connection pooler', def: 'A proxy that lets many client connections share a small number of real database connections.' },
      { term: 'Partitioning', def: 'Splitting one big table into smaller tables on the same server, by a rule such as month.' },
      { term: 'Functional split', def: 'Moving a group of related tables (for example billing) to its own database server.' },
      { term: 'Shard', def: 'One database server (plus replicas) that holds a slice of the rows, chosen by a shard key.' },
      { term: 'Shard key', def: 'The column whose value decides which shard a row lives on, such as tenant id.' }
    ]
  },

  requirements: {
    functional: [
      'Serve transactional reads and writes with SQL',
      'Keep joins and multi-row transactions inside one tenant',
      'Let a user read their own write straight away',
      'Add capacity (replicas, partitions, shards) without downtime',
      'Run schema changes online',
      'Feed analytics without loading the primary'
    ],
    nonFunctional: [
      'p99 query latency in single-digit to low tens of ms',
      'Bounded, monitored replication lag',
      'Failover of a primary in under a minute',
      'No lost committed writes (or a stated RPO)',
      'Database connections stay well under <code>max_connections</code>',
      'One hot tenant must not take everyone down'
    ],
    outOfScope: ['Multi-region writes (see Multi-Region Active-Active)', 'The internals of consensus databases (see Distributed SQL)', 'Cache design (see Caching Patterns)', 'Global secondary indexes (see that page)']
  },

  calculator: {
    inputs: [
      { id: 'wps', label: 'Writes per second (peak)', min: 100, max: 200000, value: 4000, log: true },
      { id: 'rps', label: 'Reads per second (peak)', min: 100, max: 2000000, value: 40000, log: true },
      { id: 'row', label: 'Bytes per row incl. indexes', min: 100, max: 4000, step: 50, value: 600, fmt: 'bytes' },
      { id: 'pods', label: 'App instances', min: 2, max: 1000, value: 60, log: true },
      { id: 'pool', label: 'HikariCP pool size per instance', min: 2, max: 50, value: 10 },
      { id: 'qms', label: 'Average query time', min: 1, max: 50, value: 4, unit: 'ms' }
    ],
    outputs: [
      { label: 'New data per day (avg = peak ÷ 3)', fmt: 'bytes', f: (v) => (v.wps / 3) * v.row * 86400 },
      { label: 'Data after 3 years', fmt: 'bytes', f: (v) => (v.wps / 3) * v.row * 86400 * 365 * 3 },
      { label: 'Connections the apps open', f: (v) => v.pods * v.pool },
      { label: 'Connections actually busy (rate × time)', f: (v) => Math.ceil((v.wps + v.rps) * v.qms / 1000) },
      { label: 'Read replicas (16 cores, 60% busy)', f: (v) => Math.ceil((v.rps * v.qms / 1000) / (16 * 0.6)) },
      { label: 'Shards (10K writes/s or 2 TB each)', f: (v) => Math.max(1, Math.ceil(v.wps / 10000), Math.ceil(((v.wps / 3) * v.row * 86400 * 365 * 3) / 2e12)) }
    ],
    note: 'Per-node ceilings (10K writes/s, 2 TB, 16 cores) are <em>estimates</em> for sizing practice, not Postgres limits. Compare "connections the apps open" with "connections actually busy". The gap is why a <b>pooler</b> works: most connections sit idle.'
  },

  api: [
    { m: 'SQL', p: 'SELECT … WHERE tenant_id = $1', d: 'A <b>single-shard query</b>. The router hashes the shard key and sends it to one shard. Aim for nearly all traffic to look like this.' },
    { m: 'SQL', p: 'CREATE TABLE … PARTITION BY RANGE (created_at)', d: 'Declarative partitioning on one server. Queries that filter on the key skip the other partitions (<i>partition pruning</i>).' },
    { m: 'SQL', p: 'SELECT create_distributed_table(\'orders\', \'tenant_id\')', d: 'Citus: turn a table into a sharded table. Tables sharing the key are <i>co-located</i>, so joins on it stay local.' },
    { m: 'RPC', p: 'ShardMap.lookup(tenant_id)', d: 'Returns <code>{logical_shard, primary, replicas, state}</code>. Cached in every app instance and refreshed on change.' },
    { m: 'SQL', p: 'SHOW POOLS', d: 'PgBouncer admin console. Watch <code>cl_waiting</code>: clients queued for a server connection.' },
    { m: 'SQL', p: 'SELECT replay_lag FROM pg_stat_replication', d: 'Run on the primary. One row per replica with how far behind it is.' }
  ],
  dataModel: [
    { name: 'orders', store: 'Postgres · sharded by tenant_id · partitioned by month', fields: [['tenant_id', 'bigint', 'pk'], ['order_id', 'bigint (time + shard + seq)', 'pk'], ['created_at', 'timestamptz', 'pk'], ['status', 'text'], ['total_cents', 'bigint']], note: 'The shard key and the partition key are both part of the primary key. Postgres requires the partition key in every unique index.' },
    { name: 'logical_shard_map', store: 'Config store (etcd / small Postgres)', fields: [['logical_shard', 'int 0–479', 'pk'], ['physical_db', 'text', 'idx'], ['state', 'serving | copying | read_only'], ['version', 'int']], note: 'Rows hash to a fixed logical shard. Only this small table changes when capacity is added.' },
    { name: 'reshard_job', store: 'Postgres (control plane)', fields: [['job_id', 'uuid', 'pk'], ['logical_shard', 'int', 'idx'], ['source_db, target_db', 'text'], ['phase', 'copy | catch_up | verify | cutover'], ['copied_lsn', 'pg_lsn']], note: 'A checkpoint, so a failed move can resume or roll back.' }
  ],

  architecture: {
    title: 'A scaled-out Postgres',
    nodes: [
      { id: 'app', label: 'App servers', sub: 'Spring Boot · HikariCP', kind: 'service', wide: [90, 220], tall: [210, 0], tip: 'Stateless instances. Each keeps a small HikariCP pool. Many instances × pool size is what exhausts the database.' },
      { id: 'cache', label: 'Cache', sub: 'Redis · hot reads', kind: 'cache', wide: [280, 60], tall: [70, 105], tip: 'Takes repeated reads away from the database. Details on the Caching Patterns page.' },
      { id: 'pool', label: 'PgBouncer', sub: 'transaction pooling', kind: 'edge', wide: [280, 220], tall: [210, 105], tip: 'Holds thousands of cheap client connections and lends a real server connection only for the length of one transaction.' },
      { id: 'bill', label: 'Billing DB', sub: 'functional split', kind: 'store', wide: [470, 380], tall: [350, 105], tip: 'A group of tables moved to its own server. It removes load, but you can no longer join or transact across the split.' },
      { id: 'router', label: 'Shard router', sub: 'key → shard · r/w split', kind: 'edge', wide: [470, 220], tall: [210, 210], tip: 'Maps the shard key to a shard using a cached shard map, and sends reads to replicas. In practice: an app library, Vitess VTGate, or the Citus coordinator.' },
      { id: 'p1', label: 'Shard 1 primary', sub: 'monthly partitions', kind: 'store', wide: [660, 60], tall: [70, 315], tip: 'Takes all writes for its slice of tenants. Big tables are partitioned by month so old data can be dropped cheaply.' },
      { id: 'r1', label: 'Shard 1 replicas', sub: 'streaming · async', kind: 'store', wide: [850, 60], tall: [70, 210], tip: 'Replay the primary\'s write-ahead log. Serve reads and stand by for failover. Async means they can be slightly behind.' },
      { id: 'p2', label: 'Shard 2 primary', sub: 'monthly partitions', kind: 'store', wide: [660, 380], tall: [350, 315], tip: 'A separate Postgres with the same schema and a different slice of tenants.' },
      { id: 'r2', label: 'Shard 2 replicas', sub: 'streaming · async', kind: 'store', wide: [850, 380], tall: [350, 210], tip: 'Same role as shard 1 replicas.' },
      { id: 'cdc', label: 'Change stream', sub: 'logical decoding', kind: 'queue', wide: [660, 220], tall: [210, 315], tip: 'Each shard publishes its row changes (for example Debezium to Kafka). This is how data leaves the shards without scatter queries.' },
      { id: 'wh', label: 'Warehouse', sub: 'cross-shard analytics', kind: 'compute', wide: [850, 220], tall: [210, 420], tip: 'Reports and cross-tenant queries run here on a merged copy, not on the primaries.' }
    ],
    edges: [
      { from: 'app', to: 'cache', dashed: true },
      { from: 'app', to: 'pool' },
      { from: 'pool', to: 'router' },
      { from: 'pool', to: 'bill' },
      { from: 'router', to: 'p1' },
      { from: 'router', to: 'p2' },
      { from: 'router', to: 'r1', dashed: true },
      { from: 'router', to: 'r2', dashed: true },
      { from: 'p1', to: 'r1', label: 'WAL' },
      { from: 'p2', to: 'r2', label: 'WAL' },
      { from: 'p1', to: 'cdc' },
      { from: 'p2', to: 'cdc' },
      { from: 'cdc', to: 'wh' }
    ]
  },

  scenarios: [
    {
      id: 'write', title: 'A single-shard write', tone: 'ok',
      steps: [
        { text: 'The app borrows a connection from its <b>HikariCP</b> pool and starts a transaction. PgBouncer assigns one real server connection for just this transaction.', flow: ['app>pool'], badges: { pool: 'txn mode' } },
        { text: 'The router hashes <code>tenant_id</code> to a <b>logical shard</b>, looks up which physical database owns it in its cached map, and forwards the statement.', flow: ['pool>router'], badges: { router: 'tenant 42 → L137 → shard 1' } },
        { text: 'The primary appends the change to its <b>write-ahead log (WAL)</b>, flushes it, and commits. Insert lands in this month\'s partition, so the hot index stays small.', flow: ['router>p1'], badges: { p1: ['committed', 'ok'] }, tone: 'ok' },
        { text: 'The WAL streams to the replicas, which replay it a moment later. The same changes are decoded into the change stream for analytics.', flow: [['p1>r1', 'p1>cdc'], 'cdc>wh'] }
      ]
    },
    {
      id: 'lag', title: 'Read-your-writes vs replica lag', tone: 'warn',
      steps: [
        { text: 'A user saves a new address. The write commits on the primary.', flow: ['app>pool', 'pool>router', 'router>p1'], badges: { p1: 'LSN 0/5A10' } },
        { text: 'The page reloads 20 ms later. The read goes to a replica that has not replayed that change yet. The user sees the <b>old address</b>.', flow: ['app>pool', 'pool>router', 'router>r1'], warn: ['r1'], badges: { r1: ['at LSN 0/59F0', 'warn'] }, tone: 'warn' },
        { text: 'Fix 1, <b>pin to primary</b>: after a write, send that user\'s reads to the primary for a few seconds (a cookie or session flag).', flow: ['app>pool', 'pool>router', 'router>p1'], ok: ['p1'], badges: { router: 'pinned 5 s' }, tone: 'ok' },
        { text: 'Fix 2, <b>LSN token</b>: return the commit position to the client. A replica serves the read only if its replay position has reached it, otherwise the router falls back to the primary.', flow: ['router>r1'], ok: ['r1'], badges: { r1: ['replayed ≥ 0/5A10', 'ok'] }, tone: 'ok' },
        { text: 'Fix 3 for the few flows that cannot tolerate staleness: <b>synchronous replication</b> with <code>synchronous_commit = remote_apply</code>. Every commit then waits for the replica, so writes get slower.', nodes: ['p1', 'r1'], badges: { p1: ['+ commit latency', 'warn'] } }
      ]
    },
    {
      id: 'storm', title: 'Connection storm on deploy', tone: 'err',
      steps: [
        { text: 'A rolling deploy runs old and new instances together. 200 instances × a pool of 20 try to hold <b>4,000 connections</b>.', nodes: ['app'], warn: ['app'], badges: { app: ['4,000 conns', 'warn'] }, tone: 'warn' },
        { text: 'Without a pooler each connection is a Postgres <b>backend process</b>. The server hits <code>max_connections</code> and rejects new clients with "too many clients already".', flow: ['app>pool', 'pool>router', 'router>p1'], err: ['p1'], hidden: [], badges: { p1: ['FATAL: too many clients', 'err'] }, tone: 'err' },
        { text: 'With <b>PgBouncer in transaction mode</b> the 4,000 client connections are cheap sockets. Only about 60 server connections exist, and each is lent out per transaction.', flow: ['app>pool'], ok: ['pool'], badges: { pool: ['4,000 → 60', 'ok'] }, tone: 'ok' },
        { text: 'Bursts wait in PgBouncer\'s queue for a few milliseconds instead of crashing the database. Also <b>shrink the app pools</b>: a small pool with a short timeout fails fast and protects everyone.', flow: ['pool>router', 'router>p1'], ok: ['p1'], badges: { p1: ['60 busy backends', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'hot', title: 'Scale: a cross-shard query and a huge tenant', tone: 'warn',
      steps: [
        { text: 'An admin page asks for "the 50 newest orders across all tenants". The filter has <b>no shard key</b>, so the router cannot pick one shard.', flow: ['app>pool', 'pool>router'], warn: ['router'], badges: { router: ['no shard key', 'warn'] }, tone: 'warn' },
        { text: '<b>Scatter-gather</b>: the router asks every shard for its top 50, then merges and sorts. Latency is the slowest shard, and one slow shard slows every such query.', flow: [['router>p1', 'router>p2']], warn: ['p1', 'p2'], badges: { router: 'merge 2 × 50' }, tone: 'warn' },
        { text: 'Move this class of query off the shards. The change stream keeps a <b>warehouse</b> (or a search index) up to date, and reports run there.', flow: [['p1>cdc', 'p2>cdc'], 'cdc>wh'], ok: ['wh'], tone: 'ok' },
        { text: 'One tenant grows to 30% of shard 2. Its queries make neighbours slow. Because rows map to <b>logical shards</b>, you can move just that tenant\'s logical shard to a dedicated database.', nodes: ['p2', 'router'], warn: ['p2'], badges: { p2: ['hot tenant', 'warn'], router: 'L412 → shard 9' } }
      ]
    },
    {
      id: 'reshard', title: 'Resharding without downtime', tone: 'info',
      steps: [
        { text: 'Shard 1 is at 80% disk. The plan: move half of its logical shards to a new database. The <b>hash of a row never changes</b>; only the map from logical shard to database does.', nodes: ['p1', 'router'], badges: { p1: ['80% full', 'warn'] } },
        { text: '<b>Copy</b>: logical replication streams the chosen logical shards to the new database while shard 1 keeps serving traffic.', flow: ['p1>p2'], badges: { p2: 'copying…' }, labels: { p2: { label: 'New shard', sub: 'target of the move' } } },
        { text: '<b>Verify</b>: when the target has caught up, compare row counts and checksums. Optionally send shadow reads to both and compare the answers.', nodes: ['p1', 'p2'], badges: { p2: ['in sync', 'ok'] }, labels: { p2: { label: 'New shard', sub: 'target of the move' } } },
        { text: '<b>Cut over</b>: briefly block writes for those logical shards, wait for the last changes, bump the shard map version, and unblock. Routers reload the map. The pause is seconds.', flow: ['pool>router', 'router>p2'], ok: ['p2', 'router'], badges: { router: ['map v8', 'ok'] }, labels: { p2: { label: 'New shard', sub: 'now serving' } }, tone: 'ok' },
        { text: 'Keep the old copy for a while as a rollback path, then delete it. Never delete first.', nodes: ['p1'], ok: ['p1'], tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Set a workload, then climb the ladder. Each control is one rung. The capacity numbers are illustrative: about 15K simple writes/s and 30K simple reads/s per node.',
    controls: [
      { id: 'w', label: 'Writes per second', type: 'range', min: 2, max: 5.3, step: 0.1, value: 3.5, fmt: (v) => SD.fmt.num(Math.round(Math.pow(10, v))) + '/s' },
      { id: 'r', label: 'Reads per second', type: 'range', min: 2.5, max: 6, step: 0.1, value: 4.5, fmt: (v) => SD.fmt.num(Math.round(Math.pow(10, v))) + '/s' },
      { id: 'pool', label: 'Connections', type: 'seg', value: 'hikari', options: [
        { v: 'none', l: 'One per thread' }, { v: 'hikari', l: 'HikariCP (10/pod)' }, { v: 'bouncer', l: '+ PgBouncer' }] },
      { id: 'rep', label: 'Read replicas per primary', type: 'range', min: 0, max: 8, step: 1, value: 0 },
      { id: 'layout', label: 'Data layout', type: 'seg', value: 'single', options: [
        { v: 'single', l: 'Plain tables' }, { v: 'part', l: 'Partitioned' }, { v: 'split', l: 'Functional split' }, { v: 'shard', l: '8 shards' }] }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      const wps = Math.pow(10, s.w), rps = Math.pow(10, s.r);
      const WCAP = 15000, RCAP = 30000;
      const shards = s.layout === 'shard' ? 8 : 1;
      const wPri = wps * (s.layout === 'split' ? 0.6 : 1) / shards;
      const rPer = rps * (s.layout === 'split' ? 0.7 : 1) / shards;
      const wUtil = wPri / WCAP;
      const rCap = s.rep ? s.rep * RCAP * (1 - 0.4 * c01(wUtil)) : Math.max(0, 1 - wUtil) * RCAP;
      const rUtil = rCap > 0 ? rPer / rCap : 99;
      const pods = Math.max(4, Math.ceil((wps + rps) / 1500));
      const client = pods * (s.pool === 'none' ? 200 : 10);
      const server = s.pool === 'bouncer' ? Math.min(client, 60) : client;
      const lag = !s.rep ? ['no replicas, always fresh', 1] : wUtil < 0.5 ? ['milliseconds', 0.8] : wUtil < 0.9 ? ['can reach seconds', 0.45] : ['replicas fall behind', 0.1];
      const cross = { single: ['none: any join works', 1], part: ['none, but queries need the partition key', 0.85], split: ['no joins or transactions across the split', 0.55], shard: ['scatter-gather, no cross-shard FK or UNIQUE', 0.25] }[s.layout];
      const maint = { single: wps > 3000 ? ['one huge table: slow vacuum, index > RAM', 0.25] : ['fine at this size', 0.75], part: ['vacuum per partition, drop old months', 0.9], split: ['smaller, but still unpartitioned', 0.55], shard: ['each shard is small again', 0.8] }[s.layout];
      const ops = 1 + (s.pool === 'bouncer' ? 1 : 0) + (s.rep ? 1 : 0) + { single: 0, part: 1, split: 2, shard: 5 }[s.layout];
      const metrics = [
        { k: 'Primary write load', v: Math.round(wUtil * 100) + '% of one node', s: c01(1.15 - wUtil), hint: SD.fmt.num(Math.round(wPri)) + ' writes/s per primary' },
        { k: 'Read load', v: rUtil > 5 ? 'overloaded' : Math.round(rUtil * 100) + '% of read capacity', s: c01(1.15 - rUtil), hint: s.rep ? s.rep + ' replica(s) per primary' : 'reads share the primary' },
        { k: 'Connections per Postgres', v: SD.fmt.num(server) + (s.pool === 'bouncer' ? ' (from ' + SD.fmt.num(client) + ' clients)' : ''), s: server <= 200 ? 0.9 : server <= 500 ? 0.5 : 0.1, hint: pods + ' app instances' },
        { k: 'Replica staleness', v: lag[0], s: lag[1] },
        { k: 'Cross-data queries', v: cross[0], s: cross[1] },
        { k: 'Maintenance', v: maint[0], s: maint[1] },
        { k: 'Ops complexity', v: ['', 'minimal', 'low', 'moderate', 'moderate', 'high', 'high', 'very high', 'very high'][ops] || 'very high', s: c01(1 - (ops - 1) / 7) }
      ];
      const notes = [];
      if (s.pool === 'none') notes.push('One connection per request thread means ' + SD.fmt.num(client) + ' Postgres processes. Each costs memory and adds contention even when idle.');
      if (s.pool === 'bouncer') notes.push('Transaction pooling breaks session state: <code>SET</code>, session advisory locks and <code>LISTEN</code>. Prepared statements work from PgBouncer 1.21 with <code>max_prepared_statements</code>.');
      if (s.rep && wUtil > 1) notes.push('<b>Replicas do not add write capacity.</b> Every replica replays every write.');
      if (s.rep) notes.push('Reads from replicas can be stale. Pin a user to the primary right after their own write.');
      if (s.layout === 'part') notes.push('Partitioning keeps indexes small and makes retention a <code>DROP</code>. It does <b>not</b> add CPU or write capacity: it is still one server.');
      if (s.layout === 'split') notes.push('Illustrative: the split moves 40% of writes to the billing database. It is a one-off gain; the biggest table still lives on one primary.');
      if (s.layout === 'shard') notes.push('Cross-shard lookups by a non-key column need a <a href="global-secondary-index.html">global secondary index</a> or a scatter query.');
      let verdict;
      if (server > 500) verdict = '❌ <b>Connection exhaustion.</b> ' + SD.fmt.num(server) + ' backends is far past a healthy <code>max_connections</code>. Shrink pools and add PgBouncer before anything else.';
      else if (wUtil > 1 && s.layout === 'shard') verdict = '❌ <b>Even 8 shards are saturated.</b> Add shards, or reconsider the storage model for this write rate.';
      else if (wUtil > 1) verdict = '❌ <b>The primary cannot keep up with writes.</b> Replicas and pooling will not help. Split a domain out or shard.';
      else if (rUtil > 1) verdict = '⚠ <b>Reads are overloaded.</b> Add replicas or a cache. This does not need sharding.';
      else if (s.layout === 'shard' && wps / WCAP < 0.5) verdict = '⚠ <b>Sharded too early.</b> One primary would carry these writes. You are paying the cross-shard costs for nothing.';
      else if (wUtil > 0.75) verdict = '⚠ <b>Little write headroom.</b> Plan the next rung now; migrations take months.';
      else if (maint[1] < 0.3) verdict = '👍 <b>Capacity is fine, the table is not.</b> Partition by time so vacuum and indexes stay manageable.';
      else verdict = '✅ <b>Right-sized.</b> The cheapest rung that removes the current bottleneck.';
      const sh = s.layout === 'shard';
      const flow = ['app>pool', 'pool>router'].concat(sh ? [['router>p1', 'router>p2']] : ['router>p1']).concat(s.rep ? [sh ? ['router>r1', 'router>r2'] : 'router>r1'] : []).concat(s.layout === 'split' ? ['pool>bill'] : []);
      return {
        metrics, verdict, notes, flow,
        labels: {
          pool: s.pool === 'bouncer' ? { label: 'PgBouncer', sub: 'transaction pooling' } : s.pool === 'hikari' ? { label: 'HikariCP only', sub: '10 conns per pod' } : { label: 'No pooling', sub: '1 conn per thread' },
          router: sh ? { label: 'Shard router', sub: 'key → 1 of 8 shards' } : { label: 'Routing DataSource', sub: s.rep ? 'writes → primary' : 'everything → primary' },
          p1: { label: sh ? 'Shard 1 primary' : 'Primary', sub: s.layout === 'part' || sh ? 'monthly partitions' : 'plain tables' },
          r1: { label: sh ? 'Shard 1 replicas' : 'Replicas', sub: '× ' + s.rep + ' · async' },
          r2: { label: 'Shard 2…8 replicas', sub: '× ' + s.rep + ' each' },
          p2: { label: 'Shards 2…8', sub: 'same schema' }
        },
        hide: [].concat(s.rep ? [] : ['r1', 'r2'], sh ? [] : ['p2', 'r2', 'cdc', 'wh'], s.layout === 'split' ? [] : ['bill']),
        err: [].concat(wUtil > 1 || server > 500 ? ['p1'] : []),
        warn: [].concat(rUtil > 1 ? [s.rep ? 'r1' : 'p1'] : [], lag[1] < 0.5 ? ['r1'] : []),
        ok: wUtil <= 0.75 && rUtil <= 1 && server <= 500 ? ['p1'] : [],
        badges: { p1: [SD.fmt.num(Math.round(wPri)) + ' w/s', wUtil > 1 ? 'err' : 'info'], pool: [SD.fmt.num(server) + ' conns', server > 500 ? 'err' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Shard key and resharding simulator',
    caption: 'Orders from 40 tenants (a few are much bigger than the rest) are routed to shards with a real hash. Change the <b>shard key</b> and the <b>mapping</b>, then <b>add a shard</b> and see how many rows have to move, and how many shards one tenant\'s query touches.'
  },

  realWorld: {
    intro: 'Teams that published their path mostly tell the same story: stay on one primary as long as you can, then shard by the natural tenant key with many logical shards.',
    timeline: [
      { when: '2010', who: 'YouTube', title: 'Vitess starts as a connection pooler', text: 'Vitess was created in 2010 for YouTube\'s MySQL scaling problems. Its first job was <b>pooling connections</b> and protecting MySQL from bad queries; sharding features came on top of that proxy layer.', src: 0 },
      { when: '2012', who: 'Instagram', title: 'Thousands of logical shards as Postgres schemas', text: 'Instagram mapped <b>several thousand logical shards</b> to far fewer physical Postgres servers. Each logical shard is a Postgres <b>schema</b>. Their 64-bit IDs pack <b>41 bits of time, 13 bits of logical shard and 10 bits of sequence</b>, so an ID alone tells you where the row lives.', src: 1 },
      { when: '2021', who: 'Notion', title: 'Sharding the Postgres monolith', text: 'Notion moved its block table and related tables from one Postgres to a sharded fleet, with application-level routing and a short scheduled maintenance window. They considered Citus and Vitess but chose to own the routing. Notion describes <b>480 logical shards on 32 physical databases</b>, partitioned by workspace.', src: 2 },
      { when: '2023', who: 'Notion', title: 'The great re-shard', text: 'Two years later the shards themselves were running hot. Because data was already in logical shards, Notion added physical capacity again by remapping them, this time with no downtime.', src: 3 },
      { when: '2020–24', who: 'Figma', title: 'Vertical partitioning first, then horizontal sharding', text: 'In 2020 Figma ran on a single Postgres on a very large AWS instance. They added caching, read replicas and <b>vertically partitioned</b> groups of tables into separate databases, and only later built horizontal sharding with an in-house proxy (DBProxy), starting with <b>logical sharding</b> on one database before splitting physically.', src: 4 },
      { when: '2026', who: 'OpenAI', title: 'One primary, many replicas', text: 'OpenAI describes serving ChatGPT from an <b>unsharded Postgres with a single primary</b> and nearly 50 read replicas. Reads are pushed to replicas, write-heavy workloads are moved to other systems, and the single writer is named as the main risk.', src: 5 }
    ],
    lessons: [
      'Reads are the easy part. <b>Write volume and table size</b> are what finally force sharding.',
      'Choose a shard key that most queries already carry (tenant, workspace, user).',
      'Use <b>many logical shards</b> from day one so growth is a remap, not a rehash.',
      'Split by function before splitting by row: it is cheaper and buys time.',
      'Start before the database is on fire. Every published migration took months.'
    ],
    sources: [
      { title: 'History', url: 'https://vitess.io/docs/overview/history/', pub: 'Vitess documentation' },
      { title: 'Sharding & IDs at Instagram', url: 'https://instagram-engineering.com/1cf5a71e5a5c', pub: 'Instagram Engineering, 2012' },
      { title: 'Herding elephants: lessons learned from sharding Postgres at Notion', url: 'https://www.notion.com/blog/sharding-postgres-at-notion', pub: 'Notion, 2021' },
      { title: 'The Great Re-shard: adding Postgres capacity (again) with zero downtime', url: 'https://www.notion.com/blog/the-great-re-shard', pub: 'Notion, 2023' },
      { title: 'How Figma\'s Databases Team Lived to Tell the Scale', url: 'https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/', pub: 'Figma blog, March 2024' },
      { title: 'Scaling PostgreSQL to power 800 million ChatGPT users', url: 'https://openai.com/index/scaling-postgresql/', pub: 'OpenAI, 2026' },
      { title: 'About Pool Sizing', url: 'https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing', pub: 'HikariCP wiki' }
    ]
  },

  tradeoffs: {
    headers: ['Rung', 'What it fixes', 'What it costs', 'Take it when…'],
    rows: [
      ['<b>Indexes and query fixes</b>', 'Slow queries, full scans, N+1 patterns', 'Each index slows writes and uses memory', 'Always first. Read <code>pg_stat_statements</code> and <code>EXPLAIN (ANALYZE, BUFFERS)</code>'],
      ['<b>Connection pooling</b>', 'Too many backends, connection storms', 'Transaction mode loses session state', 'More than a few hundred client connections'],
      ['<b>Bigger machine</b>', 'CPU, RAM, IOPS', 'Money; a hard ceiling; longer failovers and restores', 'Still cheap relative to engineer time'],
      ['<b>Read replicas</b>', 'Read load, analytics, failover target', 'Stale reads; no extra write capacity', 'Reads dominate and some staleness is fine'],
      ['<b>Partitioning</b>', 'Huge tables: vacuum, index size, retention', 'Partition key in every unique index; planning overhead with thousands of partitions', 'A time-series-like table passes ~100 GB'],
      ['<b>Sharding</b>', 'Write throughput and total data size', 'No cross-shard joins, FKs, unique constraints or simple transactions; resharding; many databases to run', 'One primary is out of headroom after all of the above']
    ]
  },
  failures: [
    { f: 'Replica lag grows without bound', detect: '<code>replay_lag</code> in <code>pg_stat_replication</code>; age of last replayed transaction', fix: 'Remove lagging replicas from the read pool, find the long query or burst blocking replay, and fall back to the primary for fresh reads.' },
    { f: 'Primary dies', detect: 'Health checks from a failover manager (Patroni, cloud control plane)', fix: 'Promote the most advanced replica and repoint the router. With async replication the last few commits can be lost; state that RPO.' },
    { f: 'Connection exhaustion', detect: '"too many clients" errors; PgBouncer <code>cl_waiting</code> rising', fix: 'Pooler in transaction mode, small app pools, short connection timeout, and a statement timeout so slow queries release connections.' },
    { f: 'Hot shard or noisy tenant', detect: 'Per-shard CPU and per-tenant query time', fix: 'Move the tenant\'s logical shard to its own database; add per-tenant rate limits.' },
    { f: 'Reshard cutover goes wrong', detect: 'Checksum mismatch; error rate after map version bump', fix: 'Keep the source copy and roll the shard map back one version. Delete old data only after a soak period.' },
    { f: 'Schema change locks a big table', detect: 'Lock waits piling up behind an <code>ALTER TABLE</code>', fix: 'Set <code>lock_timeout</code>, use <code>CREATE INDEX CONCURRENTLY</code>, add columns without rewrites, and roll changes shard by shard.' },
    { f: 'Transaction ID wraparound pressure', detect: '<code>age(datfrozenxid)</code> climbing; autovacuum never finishing', fix: 'Partition so vacuum works on small tables, tune autovacuum, and kill long-running transactions.' }
  ],

  interview: [
    { q: 'Your Postgres is slow. What do you do before adding hardware?', a: '<p>Find <b>which resource</b> is saturated. Look at <code>pg_stat_statements</code> for the queries with the most total time, and run <code>EXPLAIN (ANALYZE, BUFFERS)</code> on them.</p><p>Typical wins: a missing or wrong composite index, an N+1 query pattern from the ORM, <code>SELECT *</code> on wide rows, and long transactions that block vacuum. These are often 10× improvements for no new infrastructure.</p>', lvl: 'core' },
    { q: 'Why does Postgres need a connection pooler when the app already has HikariCP?', a: '<p>HikariCP pools <b>inside one JVM</b>. With 200 instances × 20 connections you still open 4,000 server connections, and each is an operating-system process in Postgres.</p><p><b>PgBouncer</b> sits in front of the database and multiplexes all of those onto a few dozen real connections. In <b>transaction mode</b> a server connection is lent out only for the length of a transaction.</p>', fu: 'What breaks in transaction mode? (Session state: SET, session advisory locks, LISTEN/NOTIFY, WITH HOLD cursors.)', lvl: 'core' },
    { q: 'How do you size a HikariCP pool?', a: '<p><b>Small.</b> A database can only run about as many queries at once as it has cores (plus some for I/O waits). More connections just queue inside the database and add contention.</p><p>The HikariCP wiki quotes the PostgreSQL project\'s starting point: <code>connections = (cores × 2) + effective spindles</code> for the <i>whole database</i>, not per app instance. Divide that budget across instances, or let PgBouncer enforce it. Set a short <code>connectionTimeout</code> so callers fail fast.</p>', lvl: 'core' },
    { q: 'Do read replicas help a write-heavy workload?', a: '<p><b>No.</b> Every replica must replay every write, so replicas have the same write load as the primary. They add read capacity and a failover target.</p><p>For write throughput you need fewer writes per primary: batch them, move a domain to another database, or shard.</p>', lvl: 'core' },
    { q: 'How do you give users read-your-writes with async replicas?', a: '<ul><li><b>Pin to primary</b> for a few seconds after a user writes.</li><li><b>LSN token</b>: return the commit LSN, and only read from a replica whose <code>pg_last_wal_replay_lsn()</code> has reached it.</li><li><b>Read critical data from the primary</b> always (balances, permissions).</li><li><b>Synchronous replication</b> with <code>remote_apply</code> for the rare case where every reader must see every commit; it slows writes.</li></ul>', lvl: 'core' },
    { q: 'Partitioning vs sharding: what is the difference?', a: '<p><b>Partitioning</b> splits a table into smaller tables on the <b>same server</b>. It helps maintenance, index size and retention, and queries that filter on the partition key. It adds no CPU or write capacity.</p><p><b>Sharding</b> spreads rows across <b>different servers</b>, each with its own primary. It adds write capacity and storage, and takes away cross-shard joins, foreign keys and simple transactions.</p>', lvl: 'core' },
    { q: 'How do you choose a shard key?', a: '<p>Three tests:</p><ul><li><b>Present in most queries</b>, so they hit one shard.</li><li><b>High cardinality and even spread</b>, so no shard is much bigger.</li><li><b>Keeps transactions together</b>: rows you update together share the key.</li></ul><p>For B2B that is usually <code>tenant_id</code>; for consumer apps <code>user_id</code>. Avoid timestamps and auto-increment ids as hash-less range keys: all new writes land on the last shard.</p>', fu: 'What if one tenant is 30% of the data? (Give it a dedicated shard, or sub-shard that tenant by a second key.)', lvl: 'core' },
    { q: 'Why "logical shards", and why is hash mod N a trap?', a: '<p>With <code>hash(key) % N</code>, changing N from 4 to 5 changes the answer for about 80% of keys, so almost all rows must move.</p><p>Instead hash into a <b>fixed, large number of logical shards</b> (hundreds or thousands) and keep a small table mapping logical shard → physical database. Growing means moving whole logical shards and editing the map. The row\'s hash never changes. Instagram and Notion both describe this design. Consistent hashing reaches the same goal a different way.</p>', lvl: 'deep' },
    { q: 'How do you run a query that has no shard key?', a: '<p>Options, from best to worst:</p><ul><li><b>Don\'t</b>: serve it from a warehouse or search index fed by change data capture.</li><li>Keep a <b>lookup table / <a href="global-secondary-index.html">global secondary index</a></b> from the other column to the shard key.</li><li><b>Scatter-gather</b>: query all shards and merge. Fine for rare admin queries, dangerous on a hot path because latency and availability follow the worst shard.</li></ul>', lvl: 'deep' },
    { q: 'How do you do a transaction across two shards?', a: '<p>First try to avoid it by co-locating the rows under one shard key. If you cannot:</p><ul><li><b>Saga</b>: local transactions plus compensating actions, driven by an outbox. Most common in practice.</li><li><b>Two-phase commit</b> (<code>PREPARE TRANSACTION</code>): atomic, but a crashed coordinator leaves locks held, and it gives no consistent snapshot across shards.</li></ul><p>If you need many of these, a <a href="distributed-sql.html">distributed SQL</a> database does it for you.</p>', lvl: 'deep' },
    { q: 'Walk me through splitting a shard with no downtime.', a: '<ol><li><b>Copy</b> the logical shards to the target with logical replication while the source serves traffic.</li><li><b>Catch up</b> until lag is near zero.</li><li><b>Verify</b> counts and checksums; optionally shadow-read.</li><li><b>Cut over</b>: block writes for those logical shards for a moment, drain the last changes, bump the shard-map version, unblock.</li><li><b>Keep the source</b> as a rollback path, then clean up.</li></ol><p>Vitess and Citus automate these same steps.</p>', lvl: 'deep' },
    { q: 'Build it yourself, Citus, Vitess, or a distributed SQL database?', a: '<p><b>App-level sharding</b>: full control, no new database, but you own routing, resharding and tooling (Notion, Figma, Instagram).</p><p><b>Citus</b>: a Postgres extension; a coordinator plans distributed queries over worker nodes. Good for multi-tenant SaaS on Postgres.</p><p><b>Vitess</b>: the equivalent for MySQL, with a proxy (VTGate) and online resharding.</p><p><b><a href="distributed-sql.html">Distributed SQL</a></b>: automatic range splitting and cross-range transactions, at the cost of higher per-query latency and a different operational model.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Spring Boot 3: route read-only transactions to a replica', lang: 'java',
      code: `public class ReplicaRoutingDataSource extends AbstractRoutingDataSource {
  /** Set by a web filter when this user wrote in the last few seconds. */
  public static final ThreadLocal<Boolean> PIN_PRIMARY = ThreadLocal.withInitial(() -> false);

  @Override
  protected Object determineCurrentLookupKey() {
    boolean readOnly = TransactionSynchronizationManager.isCurrentTransactionReadOnly();
    return (readOnly && !PIN_PRIMARY.get()) ? "replica" : "primary";
  }
}

@Configuration
class DataSourceConfig {
  @Bean @ConfigurationProperties("app.datasource.primary")
  HikariDataSource primaryDs() { return new HikariDataSource(); }

  @Bean @ConfigurationProperties("app.datasource.replica")
  HikariDataSource replicaDs() { return new HikariDataSource(); }

  @Bean @Primary
  DataSource dataSource(@Qualifier("primaryDs") DataSource primary,
                        @Qualifier("replicaDs") DataSource replica) {
    var routing = new ReplicaRoutingDataSource();
    routing.setTargetDataSources(Map.of("primary", primary, "replica", replica));
    routing.setDefaultTargetDataSource(primary);
    routing.afterPropertiesSet();
    // Lazy proxy: the physical connection is fetched at the first statement,
    // after @Transactional(readOnly = true) has been recorded.
    return new LazyConnectionDataSourceProxy(routing);
  }
}

@Service
class OrderQueries {
  private final OrderRepository repo;
  OrderQueries(OrderRepository repo) { this.repo = repo; }

  @Transactional(readOnly = true)          // goes to the replica
  public List<Order> recent(long tenantId) { return repo.findRecent(tenantId); }
}`,
      note: 'Without <code>LazyConnectionDataSourceProxy</code> the connection is chosen before the read-only flag is set, and everything goes to the primary. Hikari properties bound this way use <code>jdbc-url</code>, not <code>url</code>. Clear <code>PIN_PRIMARY</code> in a <code>finally</code> block in the filter.'
    },
    {
      title: 'Postgres: partition by month, then distribute by tenant (Citus)', lang: 'sql',
      code: `CREATE TABLE orders (
  tenant_id   bigint      NOT NULL,
  order_id    bigint      NOT NULL,
  created_at  timestamptz NOT NULL,
  status      text        NOT NULL,
  total_cents bigint      NOT NULL,
  -- every unique index must contain the partition key (and the shard key)
  PRIMARY KEY (tenant_id, order_id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE orders_2026_11 PARTITION OF orders
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE orders_2026_12 PARTITION OF orders
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

CREATE INDEX ON orders (tenant_id, created_at DESC);  -- created on each partition

-- Pruning: only orders_2026_11 is scanned
EXPLAIN (COSTS OFF)
SELECT * FROM orders
 WHERE tenant_id = 42
   AND created_at >= '2026-11-10' AND created_at < '2026-11-17';

-- Retention, once a month ages out: a metadata change, not a billion-row DELETE
ALTER TABLE orders DETACH PARTITION orders_2026_11 CONCURRENTLY;
DROP TABLE orders_2026_11;

-- Later, with the Citus extension: shard the same table by tenant
SELECT create_distributed_table('orders', 'tenant_id');`,
      note: '<code>DETACH PARTITION … CONCURRENTLY</code> needs Postgres 14+ and cannot run inside a transaction block. Create next month\'s partition ahead of time (a scheduled job or <code>pg_partman</code>), or inserts will fail.'
    },
    {
      title: 'Pooling: HikariCP in the app, PgBouncer in front of Postgres', lang: 'yaml',
      code: `# application.yml: a small pool that fails fast
spring:
  datasource:
    url: jdbc:postgresql://pgbouncer.internal:6432/shop
    hikari:
      maximum-pool-size: 10       # per instance; 60 instances = 600 client conns
      minimum-idle: 10            # fixed-size pool, no churn
      connection-timeout: 2000    # ms to wait for a connection, then throw
      max-lifetime: 1500000       # 25 min, below any proxy or firewall idle limit
      keepalive-time: 120000

# pgbouncer.ini (shown here as comments)
#   [databases]
#   shop = host=pg-primary.internal port=5432 dbname=shop
#   [pgbouncer]
#   pool_mode = transaction
#   max_client_conn = 5000        ; cheap client sockets
#   default_pool_size = 40        ; real server connections per db/user pair
#   reserve_pool_size = 10
#   max_prepared_statements = 200 ; PgBouncer 1.21+: prepared statements in txn mode
#   server_idle_timeout = 300
#   query_wait_timeout = 5        ; seconds a client may queue`,
      note: 'With PgBouncer older than 1.21, add <code>prepareThreshold=0</code> to the JDBC URL so the driver does not create server-side prepared statements.'
    }
  ],

  related: ['distributed-sql', 'kv-store', 'global-secondary-index', 'distributed-cache', 'multi-region', 'storage-engines', 'load-balancer']
});
