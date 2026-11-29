SD.register({
  slug: 'replication-models',
  domain: 9,
  title: 'Replication Models: Single-Leader, Multi-Leader, Leaderless',
  examples: 'Postgres, MySQL, Cassandra, DynamoDB, CouchDB',
  tagline: 'Three ways to keep copies of data in sync. The real question is <b>who may accept a write</b>, and <b>how many copies must confirm it</b> before you say "done".',
  tldr: {
    problem: 'One database server is a single point of failure and a read bottleneck. Copies fix both, but copies drift apart, and a crash or a network split can lose or fork writes.',
    idea: '<b>Single-leader</b>: one node orders all writes, followers copy its log. <b>Multi-leader</b>: several nodes accept writes and exchange them later. <b>Leaderless</b>: the client writes to W of N replicas and reads from R; if <b>R + W &gt; N</b> the two sets overlap.',
    insight: 'Every model trades the same three things: <b>write latency</b> (how many acks you wait for), <b>availability in a partition</b> (who can still write), and <b>conflicts</b> (what happens when two writers race).',
    numbers: [
      { v: 'R + W > N', l: 'quorum overlap rule (Dynamo paper, 2007)' },
      { v: 'N = 3', l: 'common replica count; tolerates 1 node down at quorum (rule of thumb)' },
      { v: '43 s', l: 'network cut that forked GitHub\'s MySQL writes across coasts (GitHub, 2018)' }
    ]
  },

  intro: {
    what: '<b>Replication</b> means keeping a copy of the same data on several machines. Each copy is a <b>replica</b>. A <b>replication model</b> is the rule for who may accept writes and how the change reaches the other replicas.',
    analogy: {
      icon: '📒',
      title: 'One ledger, many photocopies',
      text: 'A shop keeps one master ledger. One clerk (the <b>leader</b>) writes every sale in it and sends photocopies of new pages to branch offices (the <b>followers</b>). Branches can answer questions but may hold yesterday\'s copy. If two branches were each allowed to write sales (<b>multi-leader</b>), they would need a rule for merging pages that disagree. The analogy breaks in one place: real replicas copy a log of changes, not whole pages.'
    },
    problem: 'You run Postgres on one server. Reads grow, so you add a copy and send reads there. A user changes their address, refreshes, and sees the old one, because the copy is a second behind. Then the main server dies before shipping its last writes. <b>How many copies must confirm a write, and which copy may a read trust?</b>',
    story: [
      {
        stage: 'naive',
        title: 'One leader, copies sent later',
        text: 'The app writes to the <b>leader</b>. The leader commits and replies at once, then streams its change log to two followers. Reads go to the followers. Writes are fast and reads scale out.',
        scene: {
          nodes: [
            { id: 'app', label: 'App', sub: 'writes + reads', kind: 'client', at: [210, 0] },
            { id: 'l', label: 'Leader', sub: 'commits, replies', kind: 'store', at: [70, 110] },
            { id: 'f1', label: 'Follower 1', sub: 'async copy', kind: 'store', at: [210, 220] },
            { id: 'f2', label: 'Follower 2', sub: 'async copy', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'app', to: 'l' }, { from: 'l', to: 'f1' }, { from: 'l', to: 'f2' }, { from: 'app', to: 'f2' }],
          flow: ['app>l', ['l>f1', 'l>f2'], 'app>f2']
        }
      },
      {
        stage: 'breaks',
        title: 'Stale reads, then lost writes',
        text: 'A follower runs a little behind, so a user <b>reads their own write and it is missing</b>. Worse, the leader crashes with writes the followers never got. A follower is promoted and those acknowledged writes are <b>gone</b>.',
        scene: {
          nodes: [
            { id: 'app', label: 'App', sub: 'writes + reads', kind: 'client', at: [210, 0] },
            { id: 'l', label: 'Leader', sub: 'crashed', kind: 'store', at: [70, 110] },
            { id: 'f1', label: 'Follower 1', sub: 'promoted', kind: 'store', at: [210, 220] },
            { id: 'f2', label: 'Follower 2', sub: '1 s behind', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'app', to: 'l' }, { from: 'l', to: 'f1' }, { from: 'l', to: 'f2' }, { from: 'app', to: 'f2' }],
          flow: ['app>f2'],
          err: ['l'], warn: ['f2', 'f1'],
          badges: { l: ['down', 'err'], f2: ['stale read', 'warn'], f1: ['last writes lost', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Decide how many copies must confirm',
        text: 'Make a write wait until <b>enough replicas</b> have it, and make a read ask <b>enough replicas</b> that it must meet at least one of them. With 3 copies, 2 for writes and 2 for reads always overlap, so no confirmed write is missed.',
        scene: {
          nodes: [
            { id: 'app', label: 'App', sub: 'W = 2, R = 2', kind: 'client', at: [210, 0] },
            { id: 'l', label: 'Replica A', sub: 'has write', kind: 'store', at: [70, 110] },
            { id: 'f1', label: 'Replica B', sub: 'has write', kind: 'store', at: [210, 220] },
            { id: 'f2', label: 'Replica C', sub: 'behind', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'app', to: 'l' }, { from: 'app', to: 'f1' }, { from: 'app', to: 'f2' }],
          flow: [['app>l', 'app>f1'], ['app>f1', 'app>f2']],
          ok: ['l', 'f1'],
          badges: { f1: ['overlap ✓', 'ok'], app: ['fresh read', 'ok'] }
        }
      }
    ],
    usedBy: ['PostgreSQL streaming replication', 'MySQL replication', 'Apache Cassandra', 'Amazon DynamoDB', 'Apache CouchDB', 'Riak'],
    whenToUse: [
      'You need the data to survive the loss of a machine or a whole data centre',
      'Reads far outnumber writes and one server cannot serve them all',
      'Users in several regions need a nearby copy to read (and maybe write)'
    ],
    whenNot: [
      'Your real problem is write volume on one node: split the data first (see <a href="relational-db-scaling.html">Scaling a Relational Database</a>)',
      'You need multi-row transactions across regions with strict order: use consensus (see <a href="distributed-sql.html">Distributed SQL</a>)',
      'A nightly backup meets your recovery goals: replicas are not backups, they copy your mistakes too'
    ],
    glossary: [
      { term: 'Leader (primary)', def: 'The replica that accepts writes and decides their order.' },
      { term: 'Follower (replica, standby)', def: 'A replica that applies the leader\'s change log and can serve reads.' },
      { term: 'Replication lag', def: 'How far a follower is behind the leader, in time or in log position.' },
      { term: 'Failover', def: 'Promoting a follower to leader after the old leader fails.' },
      { term: 'Quorum', def: 'The minimum number of replicas that must answer for an operation to count.' },
      { term: 'Read repair', def: 'During a read, writing the newest value back to replicas that returned an old one.' },
      { term: 'Hinted handoff', def: 'A stand-in node holds a write for a down replica and delivers it when that replica returns.' },
      { term: 'CRDT', def: 'Conflict-free replicated data type: a data structure whose concurrent updates always merge to the same result.' }
    ]
  },

  requirements: {
    functional: [
      'Every acknowledged write reaches all replicas eventually',
      'Reads can be served by replicas, not only the writer',
      'A failed leader or replica is replaced without manual data surgery',
      'Concurrent writes to the same key are detected or merged by a known rule',
      'A user sees their own writes (read-your-writes) where the product needs it',
      'Replicas that were down catch up automatically'
    ],
    nonFunctional: [
      'Zero acknowledged writes lost on a single node failure (RPO = 0) where required',
      'Failover in seconds to tens of seconds (RTO)',
      'Write p99 stays within one replica round trip when waiting for acks',
      'Lag visible as a metric (seconds and log position) with alerts',
      'Survive a network partition with a documented behaviour per side',
      'No split brain: never two leaders accepting writes for one key range'
    ],
    outOfScope: ['Sharding / partitioning the key space (see Distributed Key-Value Store)', 'Distributed transactions and consensus internals (see Distributed SQL)', 'Region routing and traffic steering (see Multi-Region Active-Active)', 'Backups and point-in-time restore']
  },

  calculator: (function () {
  // P(at least k of n independent nodes up), each up with probability q
  function rmAtLeast(n, k, q) { let s = 0, c = 1; for (let i = 0; i <= n; i++) { if (i > 0) c = c * (n - i + 1) / i; if (i >= k) s += c * Math.pow(q, i) * Math.pow(1 - q, n - i); } return s; }
  return {
    inputs: [
      { id: 'n', label: 'Replicas per key (N)', min: 1, max: 7, value: 3 },
      { id: 'w', label: 'Write acks required (W)', min: 1, max: 7, value: 2 },
      { id: 'r', label: 'Read replies required (R)', min: 1, max: 7, value: 2 },
      { id: 'p', label: 'Chance a given node is down (%)', min: 0.1, max: 20, step: 0.1, value: 1, unit: '%' },
      { id: 'lag', label: 'Async replication lag', min: 1, max: 5000, value: 200, unit: 'ms', log: true },
      { id: 'wps', label: 'Writes per second', min: 10, max: 200000, value: 5000, log: true }
    ],
    outputs: [
      { label: 'Read and write sets overlap? (R + W > N)', fmt: 'raw', f: (v) => { const n = v.n, w = Math.min(v.w, n), r = Math.min(v.r, n); return r + w > n ? 'yes: ' + (r + w) + ' > ' + n : 'no: ' + (r + w) + ' ≤ ' + n + ' (stale reads possible)'; } },
      { label: 'Nodes that can fail, writes still succeed', fmt: 'raw', f: (v) => Math.max(0, v.n - Math.min(v.w, v.n)) },
      { label: 'Write availability (≥ W of N up)', fmt: 'pct', f: (v) => rmAtLeast(v.n, Math.min(v.w, v.n), 1 - v.p / 100) },
      { label: 'Read availability (≥ R of N up)', fmt: 'pct', f: (v) => rmAtLeast(v.n, Math.min(v.r, v.n), 1 - v.p / 100) },
      { label: 'Writes exposed if an async leader dies', fmt: 'num', f: (v) => Math.round(v.wps * v.lag / 1000) },
      { label: 'Write fan-out (copies sent per second)', fmt: 'num', f: (v) => v.wps * v.n }
    ],
    note: 'Availability assumes nodes fail <em>independently</em>, which real racks and zones do not; treat it as an upper bound. "Writes exposed" is the lag window times the write rate: the writes a promoted async follower would not have. W and R are capped at N.'
  };
  })(),

  api: [
    { m: 'SQL', p: 'synchronous_standby_names = \'ANY 1 (a, b)\'', d: 'Postgres quorum commit: a commit waits until <b>any one</b> of the listed standbys has the WAL. Postgres 10+.' },
    { m: 'SQL', p: 'SET synchronous_commit = remote_apply', d: 'Per transaction: also wait until the standby has <b>applied</b> the change, so a read on that standby sees it.' },
    { m: 'RPC', p: 'write(key, value, ctx, W)', d: 'Leaderless write. <code>ctx</code> is the version context from the last read, so the store can tell an update from a concurrent write.' },
    { m: 'RPC', p: 'read(key, R) → [values], ctx', d: 'Leaderless read. May return several <b>siblings</b> when writes were concurrent; the client merges and writes back.' },
    { m: 'SQL', p: 'CONSISTENCY LOCAL_QUORUM', d: 'Cassandra (cqlsh): wait for a majority of replicas in the local data centre, for reads and writes.' },
    { m: 'GET', p: '/orders/42 (X-Min-LSN: 0/3000148)', d: 'App-level read-your-writes: the client sends the log position of its last write; a replica serves only if it has replayed past it.' }
  ],
  dataModel: [
    { name: 'replication log (WAL)', store: 'Leader, streamed to followers', fields: [['lsn', 'pg_lsn', 'pk'], ['xid', 'int'], ['change', 'page / row bytes'], ['commit_ts', 'ts']], note: 'Followers apply it in order. Lag = leader LSN − follower replay LSN.' },
    { name: 'item (leaderless)', store: 'Each of N replicas', fields: [['key', 'bytes', 'pk'], ['value', 'bytes'], ['version_vector', 'map node→counter'], ['ts', 'timestamp']], note: 'Version vectors detect concurrent writes; the timestamp is only for last-write-wins.' },
    { name: 'hints', store: 'Stand-in node, local', fields: [['target_node', 'id', 'pk'], ['key', 'bytes', 'sk'], ['mutation', 'bytes'], ['created_at', 'ts', 'idx']], note: 'Replayed when the target is back. Expire after a window (Cassandra: max_hint_window), so repair is still needed.' }
  ],

  architecture: {
    title: 'Three replication models side by side',
    nodes: [
      { id: 'app', label: 'App servers', sub: 'Spring Boot', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Your service. It decides where reads go and which consistency level to ask for.' },
      { id: 'rt', label: 'Driver / router', sub: 'routes reads, writes', kind: 'edge', wide: [270, 220], tall: [210, 105], tip: 'A JDBC routing DataSource, a proxy like PgBouncer/HAProxy, or a Cassandra driver choosing a coordinator.' },
      { id: 'L', label: 'Leader', sub: 'orders all writes', kind: 'store', wide: [470, 110], tall: [70, 215], tip: 'Single-leader: the only node that accepts writes. Streams its WAL to followers.' },
      { id: 'F1', label: 'Sync follower', sub: 'acks before commit', kind: 'store', wide: [690, 60], tall: [70, 325], tip: 'The leader waits for this follower before it reports commit. Zero loss if this one is promoted.' },
      { id: 'F2', label: 'Async follower', sub: 'may lag', kind: 'store', wide: [690, 165], tall: [350, 215], tip: 'Gets the log later. Serves reads that tolerate lag.' },
      { id: 'L2', label: 'Leader (EU)', sub: 'multi-leader peer', kind: 'store', wide: [890, 110], tall: [350, 105], tip: 'Multi-leader: a second leader in another region. Both accept writes and exchange them asynchronously.' },
      { id: 'co', label: 'Coordinator', sub: 'any node · N=3', kind: 'service', wide: [470, 330], tall: [210, 325], tip: 'Leaderless: the node that receives a request sends it to the N replicas for the key and waits for W (or R) replies.' },
      { id: 'n1', label: 'Replica A', sub: 'preference list', kind: 'store', wide: [690, 280], tall: [70, 435], tip: 'One of the N nodes that own this key on the hash ring.' },
      { id: 'n2', label: 'Replica B', sub: 'preference list', kind: 'store', wide: [690, 385], tall: [210, 435], tip: 'One of the N nodes that own this key.' },
      { id: 'n3', label: 'Replica C', sub: 'preference list', kind: 'store', wide: [690, 490], tall: [350, 435], tip: 'One of the N nodes that own this key.' },
      { id: 'D', label: 'Stand-in node', sub: 'holds hints', kind: 'store', wide: [470, 490], tall: [350, 325], tip: 'Sloppy quorum: when an owner is down, the next healthy node accepts the write with a hint and hands it off later.' }
    ],
    edges: [
      { from: 'app', to: 'rt', bidi: true },
      { from: 'rt', to: 'L' },
      { from: 'rt', to: 'F2', label: 'reads' },
      { from: 'L', to: 'F1', label: 'sync' },
      { from: 'L', to: 'F2', dashed: true, label: 'async' },
      { from: 'L', to: 'L2', bidi: true, dashed: true },
      { from: 'rt', to: 'co' },
      { from: 'co', to: 'n1' },
      { from: 'co', to: 'n2' },
      { from: 'co', to: 'n3' },
      { from: 'co', to: 'D', dashed: true },
      { from: 'D', to: 'n3', dashed: true, label: 'handoff' },
      { from: 'n1', to: 'n2', bidi: true, dashed: true },
      { from: 'n2', to: 'n3', bidi: true, dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'write', title: 'Single-leader write (sync + async)', tone: 'info',
      steps: [
        { text: 'The app sends <code>UPDATE</code>. The router knows only the <b>leader</b> takes writes.', flow: ['app>rt', 'rt>L'] },
        { text: 'The leader writes the change to its <b>WAL</b> and ships it to both followers.', flow: [['L>F1', 'L>F2']], badges: { L: 'LSN 0/3A0' } },
        { text: 'The <b>sync follower</b> confirms it has the WAL on disk. Only now does the leader report commit. The async one may still be behind.', nodes: ['F1'], ok: ['F1'], warn: ['F2'], badges: { F1: ['flushed ✓', 'ok'], F2: ['200 ms behind', 'warn'] } },
        { text: 'Cost: every commit now waits one round trip to the sync follower. Gain: if the leader dies, F1 has every committed write.', flow: ['rt>app'], tone: 'ok' }
      ]
    },
    {
      id: 'lag', title: 'Read scale-out: lag breaks read-your-writes', tone: 'warn',
      steps: [
        { text: 'Peak traffic. Reads are moved to followers, and the async follower falls <b>2 s behind</b> while it replays a heavy batch.', flow: ['rt>F2'], warn: ['F2'], badges: { F2: ['lag 2 s', 'warn'] }, tone: 'warn' },
        { text: 'A user saves a new address. The write commits on the leader.', flow: ['app>rt', 'rt>L'], badges: { L: 'addr = new' } },
        { text: 'They refresh. The read goes to F2, which still has the old address. This breaks <b>read-your-writes</b>.', flow: ['app>rt', 'rt>F2'], err: ['F2'], badges: { F2: ['addr = old', 'err'] }, tone: 'err' },
        { text: 'A second refresh hits a fresher replica, then F2 again: time seems to go backwards. That is a <b>monotonic reads</b> violation.', flow: ['rt>F2'], warn: ['F2'], badges: { F2: ['older again', 'warn'] } },
        { text: 'Fixes: read from the leader for a short window after a write, pin a user to one replica, or pass the write\'s <b>LSN</b> and wait until the replica has replayed it.', nodes: ['L', 'F2'], ok: ['L'], tone: 'ok' }
      ]
    },
    {
      id: 'failover', title: 'Leader dies: failover and split brain', tone: 'err',
      steps: [
        { text: 'The leader stops answering. Health checks fail for a few seconds.', nodes: ['L'], err: ['L'], badges: { L: ['down', 'err'] }, tone: 'err' },
        { text: 'The failover manager (Patroni, orchestrator, RDS) promotes the follower with the <b>most recent log</b>. If only async followers exist, writes in the lag window are lost.', nodes: ['F1'], ok: ['F1'], labels: { F1: { label: 'New leader', sub: 'promoted' } }, badges: { F1: ['promoted', 'ok'] } },
        { text: 'The router repoints writes. The other follower now follows the new leader.', flow: ['app>rt', 'rt>F1'], hidden: [], badges: { F1: 'writes ✓' } },
        { text: 'Danger: the old leader was only <b>slow</b>, not dead. It comes back and still thinks it is leader. Two leaders accept writes: <b>split brain</b>.', nodes: ['L', 'F1'], err: ['L', 'F1'], badges: { L: ['I am leader', 'err'] }, tone: 'err' },
        { text: 'Defence: <b>fencing</b>. Each new leader gets a higher term or epoch number, and the old one is cut off (STONITH, revoked lease) before the new one takes writes.', nodes: ['L'], ok: ['F1'], badges: { L: ['fenced', 'warn'] }, tone: 'ok' }
      ]
    },
    {
      id: 'multi', title: 'Multi-leader: two regions edit the same row', tone: 'warn',
      steps: [
        { text: 'Users in the US write to the US leader, users in the EU to the EU leader. Each region gets <b>local write latency</b>.', flow: ['rt>L'], nodes: ['L2'], badges: { L: 'US', L2: 'EU' } },
        { text: 'At the same moment, the US sets <code>title = "A"</code> and the EU sets <code>title = "B"</code> on the same row. Both commit locally.', nodes: ['L', 'L2'], warn: ['L', 'L2'], badges: { L: ['title=A', 'warn'], L2: ['title=B', 'warn'] } },
        { text: 'The leaders exchange changes asynchronously and find a <b>write conflict</b>.', flow: [['L>L2', 'L2>L']], tone: 'warn' },
        { text: '<b>Last-write-wins</b> keeps the higher timestamp and silently drops the other write. Alternatives: a <b>CRDT</b> that merges (counters, sets), or keep both and let the <b>app merge</b>.', nodes: ['L', 'L2'], ok: ['L', 'L2'], badges: { L: ['title=B', 'ok'], L2: ['A dropped', 'warn'] }, tone: 'ok' }
      ]
    },
    {
      id: 'quorum', title: 'Leaderless: node down, sloppy quorum, repair', tone: 'err',
      steps: [
        { text: 'N = 3, W = 2, R = 2. Replica C is unreachable. The coordinator sends the write to A, B and C.', flow: ['rt>co', ['co>n1', 'co>n2', 'co>n3']], err: ['n3'], badges: { n3: ['down', 'err'] }, tone: 'err' },
        { text: 'A and B ack: W = 2 is met, so the write succeeds. With a <b>sloppy quorum</b> the coordinator also gives C\'s copy to a stand-in node with a <b>hint</b>.', flow: ['co>D'], ok: ['n1', 'n2'], badges: { n1: ['v2 ✓', 'ok'], n2: ['v2 ✓', 'ok'], D: 'hint for C' } },
        { text: 'C returns. The stand-in replays the hint: <b>hinted handoff</b>.', flow: ['D>n3'], ok: ['n3'], badges: { n3: ['v2 ✓', 'ok'] } },
        { text: 'If a hint was lost, a read with R = 2 that hits B and C sees v2 and v1. It returns v2 and writes v2 back to C: <b>read repair</b>.', flow: ['co>n2', 'co>n3', 'co>n3'], badges: { n3: 'repaired' } },
        { text: 'Keys nobody reads are fixed by <b>anti-entropy</b>: replicas compare Merkle trees in the background and exchange only the ranges that differ.', flow: [['n1>n2', 'n2>n3']], ok: ['n1', 'n2', 'n3'], tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Pick a model, how many acks a write waits for, where reads go, the distance between replicas, and whether the network is split. Unused parts of the diagram disappear.',
    controls: [
      { id: 'model', label: 'Replication model', type: 'seg', value: 'single', options: [
        { v: 'single', l: 'Single-leader' }, { v: 'multi', l: 'Multi-leader' }, { v: 'leaderless', l: 'Leaderless' }] },
      { id: 'ack', label: 'Write waits for', type: 'seg', value: 'async', options: [
        { v: 'async', l: 'One node (async)', hint: 'W = 1' }, { v: 'quorum', l: 'Quorum', hint: 'W = 2 of 3' }, { v: 'all', l: 'All replicas', hint: 'W = 3' }] },
      { id: 'reads', label: 'Reads go to', type: 'seg', value: 'replica', options: [
        { v: 'replica', l: 'Nearest replica (R = 1)' }, { v: 'strong', l: 'Leader / quorum (R = 2)' }] },
      { id: 'rtt', label: 'Round trip between replicas', type: 'range', min: 1, max: 150, step: 1, value: 2, unit: 'ms', kind: 'ms' },
      { id: 'part', label: 'Network', type: 'seg', value: 'ok', options: [
        { v: 'ok', l: 'Healthy' }, { v: 'split', l: 'Partition: 1 replica cut off' }] }
    ],
    evaluate(s) {
      const m = s.model, split = s.part === 'split', rtt = s.rtt;
      const W = { async: 1, quorum: 2, all: 3 }[s.ack];
      const R = s.reads === 'replica' ? 1 : 2;
      // write latency (illustrative): local commit ~1 ms plus the slowest ack we wait for
      let lat;
      if (m === 'multi') lat = 1 + (W === 1 ? 0 : W === 2 ? 1 : 2);           // acks only inside the local region
      else lat = W === 1 ? 1 : W === 2 ? 1 + rtt : 1 + rtt * 1.3;              // slowest of 2 is a bit worse
      let stale, staleS;
      if (m === 'single') {
        if (s.reads === 'strong') { stale = 'none (leader)'; staleS = 0.95; }
        else if (W === 3) { stale = 'low (needs remote_apply)'; staleS = 0.75; }
        else if (W === 2) { stale = 'possible on the async one'; staleS = 0.5; }
        else { stale = 'likely under lag'; staleS = 0.25; }
      } else if (m === 'multi') {
        stale = s.reads === 'strong' ? 'other region\'s writes late' : 'likely, cross-region lag'; staleS = s.reads === 'strong' ? 0.45 : 0.25;
      } else {
        const ov = R + W > 3;
        stale = ov ? 'R+W = ' + (R + W) + ' > 3: overlap' : 'R+W = ' + (R + W) + ' ≤ 3: stale possible'; staleS = ov ? 0.85 : 0.3;
      }
      const rpo = m === 'leaderless' ? (W === 1 ? 'write on 1 node can be lost' : '0 if ≤ ' + (W - 1) + ' node(s) die') :
        m === 'multi' ? 'region loss drops unshipped writes' : (W === 1 ? 'lag window lost on failover' : '0 (promote a synced follower)');
      const rpoS = (m !== 'multi' && W > 1) ? 0.9 : m === 'multi' ? 0.35 : 0.25;
      let avail, availS;
      if (!split) { avail = m === 'single' && W === 3 ? 'any follower failure blocks writes' : 'all sides up'; availS = m === 'single' && W === 3 ? 0.4 : 0.9; }
      else if (m === 'single') { avail = W === 3 ? 'writes BLOCKED (sync follower cut off)' : 'leader side only'; availS = W === 3 ? 0.05 : 0.55; }
      else if (m === 'multi') { avail = 'both sides keep writing'; availS = 0.95; }
      else { avail = W === 1 ? 'both sides write (diverge)' : W === 2 ? 'majority side; minority needs sloppy quorum' : 'writes fail (only 2 of 3 reachable)'; availS = W === 1 ? 0.95 : W === 2 ? 0.6 : 0.05; }
      const conflict = m === 'single' ? 'none: one writer orders all' : m === 'multi' ? 'yes: LWW, CRDT or app merge' : (split && W === 1 ? 'yes: siblings / LWW' : 'concurrent writes → siblings');
      const conflictS = m === 'single' ? 0.95 : m === 'multi' ? 0.25 : (split && W === 1 ? 0.25 : 0.55);
      const ops = { single: 'failover + fencing', multi: 'conflict rules per table', leaderless: 'repair jobs, tuning R/W' }[m];
      const metrics = [
        { k: 'Write latency', v: '≈ ' + Math.round(lat) + ' ms', s: Math.max(0.05, 1 - lat / 160), hint: 'illustrative' },
        { k: 'Stale-read risk', v: stale, s: staleS },
        { k: 'Data loss on node loss', v: rpo, s: rpoS },
        { k: 'Writes during partition', v: avail, s: availS },
        { k: 'Write conflicts', v: conflict, s: conflictS },
        { k: 'Main ops burden', v: ops, s: { single: 0.7, multi: 0.35, leaderless: 0.5 }[m] }
      ];
      const notes = [];
      if (m === 'single' && W === 2) notes.push('Postgres: <code>synchronous_standby_names = \'ANY 1 (a, b)\'</code>. A commit waits for the faster of two standbys, so one slow standby does not stall writes.');
      if (m === 'single' && W === 3) notes.push('Waiting for <b>every</b> follower means any one slow or dead follower stops all writes. Almost nobody runs this; use a quorum instead.');
      if (m === 'single' && s.reads === 'replica') notes.push('Replica reads need a read-your-writes plan: route to the leader just after a write, or compare LSNs.');
      if (m === 'multi') notes.push('Multi-leader suits data that rarely collides: per-user rows, per-region tenants, offline clients. Avoid it for counters and balances unless you use a CRDT.');
      if (m === 'leaderless') notes.push('R = ' + R + ', W = ' + W + ', N = 3. Even with R + W &gt; N, sloppy quorums and concurrent writes can still return stale or conflicting values; this is not linearizable.');
      if (split && m === 'leaderless' && W >= 2) notes.push('With a <b>sloppy quorum</b> the minority side can still reach W by writing to stand-in nodes. Availability goes up, but R + W &gt; N no longer guarantees overlap.');
      if (rtt > 40 && m !== 'multi' && W > 1) notes.push('At ' + rtt + ' ms between replicas every write pays a cross-region round trip. This is why cross-region replication is usually async.');
      let verdict;
      if (split && m === 'single' && W === 3) verdict = '❌ <b>Writes are blocked.</b> The leader waits for a follower it cannot reach.';
      else if (split && m === 'leaderless' && W === 3) verdict = '❌ <b>W = N cannot be met</b> with a replica cut off. Lower W or allow a sloppy quorum.';
      else if (m === 'single' && W === 1 && s.reads === 'replica') verdict = '⚠ <b>Fast but leaky:</b> stale reads under lag and lost writes on failover. Fine for caches and feeds, not for money.';
      else if (m === 'multi') verdict = split ? '⚠ <b>Both sides keep writing</b>, and you will reconcile conflicts when the link heals. Plan the merge rule per table.' : '👍 <b>Local writes in every region</b>, paid for with conflict handling. Use it when writers rarely touch the same rows.';
      else if (m === 'leaderless' && R + W > 3) verdict = '✅ <b>Dynamo-style quorum</b>: no failover step, tolerates ' + (3 - W) + ' slow or dead node(s) for writes, and reads overlap the last write.';
      else if (m === 'leaderless') verdict = '⚠ <b>R + W ≤ N</b>: fastest settings, but a read can miss the latest write. OK for metrics and logs.';
      else if (m === 'single' && W === 2) verdict = '✅ <b>The safe default for most OLTP apps:</b> one leader, quorum-sync standbys, automatic failover with fencing.';
      else verdict = '👍 Workable. Check the meters for the trade-off you are paying for.';
      const hide = m === 'single' ? ['L2', 'co', 'n1', 'n2', 'n3', 'D'] : m === 'multi' ? ['co', 'n1', 'n2', 'n3', 'D'] : ['L', 'F1', 'F2', 'L2'];
      const flow = m === 'leaderless' ? ['app>rt', 'rt>co', ['co>n1', 'co>n2', 'co>n3']].concat(split && W >= 2 ? ['co>D'] : [])
        : ['app>rt', 'rt>L', m === 'multi' ? 'L>L2' : ['L>F1', 'L>F2']];
      const labels = {
        F1: { label: W >= 2 ? 'Sync follower' : 'Async follower', sub: W >= 2 ? 'acks before commit' : 'may lag' },
        F2: { label: W === 3 ? 'Sync follower' : 'Async follower', sub: W === 3 ? 'acks before commit' : 'may lag' },
        co: { label: 'Coordinator', sub: 'W=' + W + ' R=' + R + ' N=3' }
      };
      const err = [], warn = [];
      if (split) { if (m === 'leaderless') err.push('n3'); else if (m === 'multi') warn.push('L2'); else err.push('F2'); }
      return {
        metrics, verdict, notes, labels, hide, flow, err, warn,
        ok: m === 'single' && W >= 2 ? ['F1'] : [],
        badges: split ? (m === 'leaderless' ? { n3: ['cut off', 'err'] } : m === 'multi' ? { L2: ['cut off', 'warn'] } : { F2: ['cut off', 'err'] }) : {}
      };
    }
  },

  widget: {
    title: 'Quorum simulator: N, R, W, crashes and a partition',
    caption: 'Five nodes; the first <b>N</b> own the key. <b>Tap a node</b> to crash or restore it. Write and read from client A or B, then split the network. Watch for <b>stale</b> reads and <b>conflicting siblings</b>, and fix them with read repair, hinted handoff and anti-entropy.'
  },

  realWorld: {
    intro: 'The three models come from real systems. These are the papers, docs and incident reports that defined them.',
    timeline: [
      { when: '2007', who: 'Amazon', title: 'Dynamo: leaderless, sloppy quorums', text: 'The Dynamo paper (SOSP 2007) describes a store tuned for writes that never fail: N replicas per key, configurable <b>R and W</b>, a <b>sloppy quorum</b> over the first N healthy nodes, <b>hinted handoff</b>, Merkle-tree anti-entropy and vector clocks to detect conflicts. Cassandra and Riak followed this design.', src: 0 },
      { when: '2011', who: 'INRIA', title: 'CRDTs formalised', text: 'Shapiro, Preguiça, Baquero and Zawirski define <b>conflict-free replicated data types</b> and the conditions under which concurrent updates always converge (strong eventual consistency), in state-based and operation-based forms.', src: 1 },
      { when: '2017', who: 'PostgreSQL', title: 'Quorum commit in Postgres 10', text: 'Postgres 9.6 allowed several synchronous standbys by priority; version 10 added <code>ANY num_sync (…)</code>, so a commit waits for <b>any</b> k standbys. This brings quorum-style acks to a single-leader database.', src: 2 },
      { when: '2018', who: 'GitHub', title: 'A 43-second partition forks MySQL', text: 'A <b>43-second</b> loss of connectivity let orchestrator promote primaries on the US West Coast. Writes had landed in both data centres, so failing back was unsafe. GitHub chose data integrity and ran degraded for about a day, then planned to stop cross-region promotion.', src: 3 },
      { when: '2022', who: 'AWS', title: 'DynamoDB is not Dynamo', text: 'The USENIX ATC 2022 paper explains that DynamoDB partitions are replicated with <b>Multi-Paxos</b>: an elected leader per replication group, writes acknowledged after a quorum persists the log, and strongly consistent reads served by the leader.', src: 4 },
      { when: 'current', who: 'AWS', title: 'Global tables use last-writer-wins', text: 'For multi-Region (multi-leader) global tables, concurrent updates to an item are resolved by the latest internal timestamp per item; the losing write is discarded. AWS advises designing writes so this is safe.', src: 5 },
      { when: 'current', who: 'Apache Cassandra', title: 'Hints are best effort', text: 'Cassandra docs list three ways replicas converge: <b>hints</b>, <b>read repair</b> and <b>anti-entropy repair</b>. Hints alone do not guarantee consistency, so regular repair is still required.', src: 6 }
    ],
    lessons: [
      'Decide <b>who may write</b> first; everything else (latency, conflicts, failover) follows from it.',
      'Async replication means "acknowledged" is not "durable". Know your lag window and its RPO.',
      'Automatic failover needs <b>fencing</b>, and cross-region failover needs extra care (GitHub 2018).',
      'Last-write-wins is a choice to lose data. Use it only where losing a concurrent write is fine.',
      'Quorums need background repair; hints and read repair alone leave cold keys stale.'
    ],
    sources: [
      { title: 'Dynamo: Amazon\'s Highly Available Key-value Store (SOSP 2007)', url: 'https://www.cs.princeton.edu/courses/archive/fall15/cos518/papers/dynamo.pdf', pub: 'DeCandia et al., 2007 (course mirror)' },
      { title: 'Conflict-free Replicated Data Types', url: 'https://hal.archives-ouvertes.fr/inria-00609399v1', pub: 'Shapiro et al., INRIA RR-7687 / SSS 2011' },
      { title: 'PostgreSQL: Replication settings (synchronous_standby_names)', url: 'https://www.postgresql.org/docs/17/runtime-config-replication.html', pub: 'PostgreSQL documentation' },
      { title: 'October 21 post-incident analysis', url: 'https://github.blog/2018-10-30-oct21-post-incident-analysis/', pub: 'GitHub Blog, 2018' },
      { title: 'Amazon DynamoDB: A Scalable, Predictably Performant, and Fully Managed NoSQL Database Service', url: 'https://www.usenix.org/conference/atc22/presentation/elhemali', pub: 'USENIX ATC 2022' },
      { title: 'How DynamoDB global tables work', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html', pub: 'AWS documentation' },
      { title: 'Hints (Cassandra 4.0 operating guide)', url: 'https://cassandra.apache.org/doc/4.0/cassandra/operating/hints.html', pub: 'Apache Cassandra documentation' }
    ]
  },

  tradeoffs: {
    headers: ['Concern', 'Single-leader', 'Multi-leader', 'Leaderless'],
    rows: [
      ['Who accepts writes', 'One leader', 'One leader per region / site', 'Any replica (coordinator)'],
      ['Write latency', 'Local, plus one round trip if sync', '<b>Local</b> in every region', 'Slowest of W replicas'],
      ['Conflicts', '<b>None</b>: one order', 'Yes: LWW, CRDT or app merge', 'Yes on concurrent writes: siblings or LWW'],
      ['Node / leader failure', 'Failover step (seconds), fencing needed', 'Other leaders keep going', '<b>No failover</b>: just fewer acks'],
      ['Network partition', 'Side without leader cannot write', 'Both sides write, reconcile later', 'Side with ≥ W replicas writes; sloppy quorum lets more'],
      ['Default for', 'OLTP: Postgres, MySQL, most apps', 'Multi-region writes, offline clients (CouchDB)', 'High-write, always-on KV (Cassandra, Riak)']
    ]
  },
  failures: [
    { f: 'Async leader dies with unshipped writes', detect: 'Gap between old leader LSN and promoted follower LSN', fix: 'Quorum-sync at least one standby; promote the most advanced follower.' },
    { f: 'Split brain after failover', detect: 'Two nodes report themselves writable; term/epoch mismatch', fix: 'Fencing tokens, leases, STONITH; let only a consensus-backed manager (Patroni + etcd) promote.' },
    { f: 'Replication lag spikes', detect: '<code>pg_stat_replication.replay_lag</code>, Cassandra pending hints', fix: 'Route lag-sensitive reads to the leader; throttle bulk jobs; alert on seconds and bytes behind.' },
    { f: 'Silent data loss from LWW', detect: 'Clock skew alarms; audit of overwritten versions', fix: 'Use version vectors or CRDTs for shared items; LWW only for idempotent, single-writer data.' },
    { f: 'Sync standby down stalls commits', detect: 'Commits hang waiting on <code>SyncRep</code>', fix: '<code>ANY 1 (a, b)</code> with two candidates, never a single required standby.' },
    { f: 'Cold keys never converge', detect: 'Repair reports mismatched Merkle ranges', fix: 'Run anti-entropy repair within the hint window (Cassandra: before gc_grace_seconds) on a schedule.' }
  ],

  interview: [
    { q: 'Compare single-leader, multi-leader and leaderless replication in one minute.', a: '<ul><li><b>Single-leader</b>: one node orders writes, followers copy the log. No conflicts, but a failover step and a write bottleneck.</li><li><b>Multi-leader</b>: several leaders (often one per region) accept writes and sync asynchronously. Local writes, but conflicts.</li><li><b>Leaderless</b>: clients write to W and read from R of N replicas. No failover, tunable, but conflicts and repair work.</li></ul>', lvl: 'core' },
    { q: 'Synchronous vs asynchronous replication: what do you choose?', a: '<p>Fully sync to every follower makes any slow follower block writes. Fully async can lose the lag window on failover.</p><p>The usual answer is <b>semi-sync / quorum</b>: wait for one (or a majority) of the standbys, e.g. Postgres <code>ANY 1 (a, b)</code>. You get RPO = 0 for one failure and one round trip of latency.</p>', fu: 'What does synchronous_commit = remote_apply add? (The standby has applied the change, so reads there see it.)', lvl: 'core' },
    { q: 'A user updates their profile and the page shows the old value. Why, and how do you fix it?', a: '<p>The read hit a lagging async follower: a <b>read-your-writes</b> violation.</p><ul><li>Read from the leader for a few seconds after the user writes.</li><li>Track the write\'s LSN and read only from a replica that has replayed past it.</li><li>Pin the user\'s session to one replica (also gives <b>monotonic reads</b>).</li></ul>', lvl: 'core' },
    { q: 'Explain R + W > N. Does it make the system linearizable?', a: '<p>If every write reaches W replicas and every read asks R, and R + W &gt; N, the two sets share at least one node, so a read sees the latest <b>completed</b> write.</p><p>It is <b>not</b> linearizable: with sloppy quorums the sets may not overlap, concurrent writes race, a write that failed on some nodes may be partly visible, and LWW clocks can reorder. Linearizability needs consensus or extra steps like synchronous read repair.</p>', lvl: 'deep' },
    { q: 'What are sloppy quorums and hinted handoff?', a: '<p>When some of the N owners are unreachable, a <b>sloppy quorum</b> accepts the write on the next healthy nodes on the ring so W is still met. Those stand-ins keep a <b>hint</b> and hand the data back when the owner returns.</p><p>It raises write availability but breaks the overlap guarantee until handoff completes.</p>', lvl: 'core' },
    { q: 'How do replicas that missed writes catch up in a leaderless store?', a: '<ul><li><b>Hinted handoff</b> for short outages.</li><li><b>Read repair</b>: a read that sees differing versions writes the newest back.</li><li><b>Anti-entropy</b>: background comparison of Merkle trees, syncing only differing ranges. Needed for keys nobody reads.</li></ul>', lvl: 'core' },
    { q: 'Two regions edit the same document concurrently. What are your options?', a: '<ul><li><b>Last-write-wins</b>: simple, but drops one edit and depends on clocks.</li><li><b>CRDTs</b>: data types (counters, OR-sets, sequence CRDTs for text) whose merges always converge.</li><li><b>App merge</b>: keep both versions (siblings) and resolve with domain logic or ask the user.</li><li><b>Avoid it</b>: route each record\'s writes to a home region.</li></ul>', lvl: 'core' },
    { q: 'How do you detect that two writes were concurrent rather than one replacing the other?', a: '<p>Use <b>version vectors</b> (one counter per replica or writer). If vector A ≥ B in every entry, A replaced B. If each is greater in some entry, they are <b>concurrent</b> and must be merged. Timestamps cannot tell the difference.</p>', lvl: 'deep' },
    { q: 'What is split brain and how do you prevent it?', a: '<p>Two nodes both act as leader and accept writes, usually after a failover where the old leader was only slow or partitioned.</p><p>Prevent it with a <b>consensus-based</b> failover manager (Patroni with etcd, Raft), <b>fencing tokens / epochs</b> checked by storage, leases with timeouts, and STONITH to power off the old leader.</p>', lvl: 'deep' },
    { q: 'How does each model behave in a network partition?', a: '<ul><li><b>Single-leader</b>: the side with the leader writes; the other side can serve stale reads only. A failover manager may promote on the majority side.</li><li><b>Multi-leader</b>: both sides keep writing and reconcile later.</li><li><b>Leaderless</b>: a side with ≥ W reachable owners writes; with sloppy quorum even a minority side can.</li></ul>', fu: 'Map this to CAP: leader-based with sync quorum leans CP; multi-leader and sloppy quorums lean AP.', lvl: 'core' },
    { q: 'Is DynamoDB a leaderless Dynamo-style store?', a: '<p>No. The 2022 DynamoDB paper describes <b>Multi-Paxos replication groups</b> with an elected leader per partition. Strongly consistent reads go to the leader. Global tables add <b>multi-leader</b> replication across regions with last-writer-wins.</p>', lvl: 'deep' },
    { q: 'Which model would you pick for a payments ledger, a shopping cart, and a metrics store?', a: '<ul><li><b>Ledger</b>: single-leader (or consensus) with quorum-sync standbys. No conflicts allowed.</li><li><b>Cart</b>: leaderless or multi-leader with a merge (union of items), as in the Dynamo paper.</li><li><b>Metrics</b>: leaderless with low R and W; a missed point is acceptable.</li></ul>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Spring Boot 3: route reads to a replica, keep read-your-writes', lang: 'java',
      code: `public class ReplicaRoutingDataSource extends AbstractRoutingDataSource {
  @Override
  protected Object determineCurrentLookupKey() {
    boolean readOnly = TransactionSynchronizationManager.isCurrentTransactionReadOnly();
    // RecentWrites: request-scoped flag set from a cookie for ~5 s after a write
    return (readOnly && !RecentWrites.current()) ? "replica" : "primary";
  }
}

@Configuration
class DataSourceConfig {
  @Bean
  @Primary
  DataSource dataSource(@Qualifier("primaryDs") DataSource primary,
                        @Qualifier("replicaDs") DataSource replica) {
    var routing = new ReplicaRoutingDataSource();
    routing.setTargetDataSources(Map.of("primary", primary, "replica", replica));
    routing.setDefaultTargetDataSource(primary);
    routing.afterPropertiesSet();
    // Lazy proxy: the connection is fetched after @Transactional sets readOnly
    return new LazyConnectionDataSourceProxy(routing);
  }
}

@Service
class ProfileService {
  private final ProfileRepository repo;
  ProfileService(ProfileRepository repo) { this.repo = repo; }

  @Transactional(readOnly = true)          // eligible for the replica
  public Profile get(long id) { return repo.findById(id).orElseThrow(); }

  @Transactional                           // always the primary
  public Profile update(long id, String address) {
    Profile p = repo.findById(id).orElseThrow();
    p.setAddress(address);
    RecentWrites.markNow();               // next reads for ~5 s go to primary
    return p;
  }
}`,
      note: 'Without <code>LazyConnectionDataSourceProxy</code> the JPA transaction manager grabs a connection before the read-only flag is set, and every query goes to the default (primary). <code>RecentWrites</code> is your own small helper backed by a cookie or session.'
    },
    {
      title: 'Postgres: quorum commit and an LSN check', lang: 'sql',
      code: `-- On the primary: a commit waits for ANY one of two standbys
ALTER SYSTEM SET synchronous_standby_names = 'ANY 1 (replica_a, replica_b)';
ALTER SYSTEM SET synchronous_commit = 'on';   -- 'remote_apply' = visible on standby
SELECT pg_reload_conf();

-- Who is in sync, and how far behind?
SELECT application_name, state, sync_state,   -- sync_state = 'quorum'
       write_lag, flush_lag, replay_lag
  FROM pg_stat_replication;

-- Read-your-writes by log position
-- 1) after the write, on the primary:
SELECT pg_current_wal_lsn();                   -- e.g. 0/3000148, return to client
-- 2) before the read, on a standby:
SELECT pg_last_wal_replay_lsn() >= '0/3000148'::pg_lsn AS caught_up;
-- false => read from the primary (or wait briefly)`
    },
    {
      title: 'Python: Cassandra consistency levels (R and W)', lang: 'python',
      code: `from cassandra import ConsistencyLevel
from cassandra.cluster import Cluster
from cassandra.query import SimpleStatement

# keyspace with N = 3 per data centre:
# CREATE KEYSPACE shop WITH replication =
#   {'class': 'NetworkTopologyStrategy', 'dc1': 3};
session = Cluster(["10.0.0.11", "10.0.0.12"]).connect("shop")

add_item = SimpleStatement(
    "UPDATE carts SET items = items + %s WHERE user_id = %s",
    consistency_level=ConsistencyLevel.LOCAL_QUORUM,   # W = 2 of 3
)
read_cart = SimpleStatement(
    "SELECT items FROM carts WHERE user_id = %s",
    consistency_level=ConsistencyLevel.LOCAL_QUORUM,   # R = 2 of 3, R + W > N
)

session.execute(add_item, ({"sku-42"}, "u1"))
row = session.execute(read_cart, ("u1",)).one()
print(row.items if row else set())

# A set column merges concurrent adds cell by cell, so two clients adding
# different items do not overwrite each other (unlike one JSON blob column).`
    }
  ],

  related: ['kv-store', 'distributed-sql', 'multi-region', 'relational-db-scaling', 'kafka-internals', 'replication-models']
});
