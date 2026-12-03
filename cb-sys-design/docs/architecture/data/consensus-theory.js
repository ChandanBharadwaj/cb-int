SD.register({
  slug: 'consensus-theory',
  domain: 1,
  title: 'Consensus & Impossibility Results',
  examples: 'FLP, Two Generals, Raft',
  tagline: 'Machines that talk over an unreliable network <b>can never be certain</b> what the others know. Majorities, terms, leases and fencing tokens turn that impossibility into systems that are <b>always safe and usually live</b>.',
  tldr: {
    problem: 'Several machines must agree on one thing: who is leader, which write came first, whether a transfer committed. Messages get lost or delayed, and a crashed machine looks exactly like a <b>slow</b> one. How do they agree without ever being <b>wrong</b>?',
    idea: 'Agreeing on one value among several machines is called <b>consensus</b>. The <b>FLP</b> result is named after its authors, <b>F</b>ischer, <b>L</b>ynch and <b>P</b>aterson (1985). It proves that on a network with no limit on message delay (an <b>asynchronous</b> network), no fixed-rule protocol can promise both that all machines agree <i>and</i> that they always finish, if even one machine may crash. Real systems therefore keep <b>safety always</b> (never two different decisions) by requiring a <b>majority</b> to approve everything and by numbering each leadership period (a <b>term</b>). They get <b>liveness</b> (a decision is eventually reached) <b>only when the network behaves</b>, using timeouts and randomised election timers. <b>Paxos</b> and <b>Raft</b> are the two best-known algorithms built this way.',
    insight: 'In the interview, separate <b>safety</b> (never two different decisions) from <b>liveness</b> (eventually decide). Say <b>2f + 1</b> machines to survive f crashed ones, <b>3f + 1</b> to survive f that lie, and that any two majorities <b>overlap</b> in at least one machine. A <b>lease</b> is a lock that expires by itself. A lease without a <b>fencing token</b> (a number the storage checks, so an old holder is rejected) is a bug waiting for a long pause, such as a garbage-collection (GC) pause where the program freezes to free memory.',
    numbers: [
      { v: '2f + 1', l: 'nodes to survive f crash failures with majority quorums (3 nodes → 1 failure, 5 → 2)' },
      { v: '3f + 1', l: 'nodes to survive f Byzantine nodes (nodes that lie or send conflicting messages), with oral messages (Lamport, Shostak, Pease 1982)' },
      { v: '5', l: 'typical replicas in a Google Chubby cell (Burrows, OSDI 2006)' }
    ]
  },

  intro: {
    what: 'To survive a machine failure you run the same service on several machines. These machines (called <b>nodes</b>) then have to <b>agree</b> on things: which of them is the leader, what the next entry in their shared log is, who holds a lock. Getting several nodes to settle on one value, even when some crash, is called <b>consensus</b>.<br><br>It is hard because nodes can only send each other messages, and a network can delay or lose any message for any length of time. Such a network is called <b>asynchronous</b>. When node A hears nothing from node B, it cannot know whether B has crashed, B is slow, or the message is just late. All A can do is wait for a while and then guess. That wait is a <b>timeout</b>, and a timeout is a guess, not a fact.<br><br>The <b>impossibility results</b> are proofs of what cannot be done here. The <b>Two Generals</b> problem shows that two parties who talk over a link that can lose messages can never both be <i>certain</i> they agreed, because the last confirmation might be the one that was lost. The <b>FLP</b> result (Fischer, Lynch and Paterson, 1985) shows that in an asynchronous network no algorithm can guarantee that the nodes always reach a decision, if even one node may crash.<br><br>So engineers split the goal in two. <b>Safety</b> means nothing wrong ever happens: no two nodes decide different values. <b>Liveness</b> means something good eventually happens: a decision is reached. FLP says you cannot guarantee both at all times. Real systems choose: <b>safety always</b>, and liveness only while the network is behaving reasonably (messages arrive within some bound, which is called <b>partial synchrony</b>).<br><br>The tool that gives safety is the <b>majority</b>. Nothing counts as decided until more than half of the nodes have stored it. Any two majorities share at least one node, so two conflicting decisions can never both be approved. A group of nodes large enough to decide is called a <b>quorum</b>. With <b>2f + 1</b> nodes you can lose f of them and still have a majority: 3 nodes survive 1 failure, 5 survive 2. One node acts as <b>leader</b> and proposes entries. Each leadership period has a number, the <b>term</b>, which goes up at every election, and messages from an older term are ignored. <b>Raft</b> and <b>Paxos</b> are algorithms that work this way.<br><br>One gap remains. A leader that was replaced while it was paused does not know it was replaced, and may keep acting. So every permission is a <b>lease</b> (it expires by itself), and every write carries a <b>fencing token</b>: a number that grows with each new leader or lock holder, which the storage checks so that it rejects the old one. This matters because the systems that many others depend on, such as etcd under Kubernetes and Apache ZooKeeper, are built from exactly these pieces.',
    analogy: {
      icon: '🗳️',
      title: 'A committee that votes by post',
      text: 'Five board members must approve decisions, but they only communicate by letter, and letters can arrive late or never. A decision counts once <b>three of five</b> sign it, because any two groups of three share at least one member who would notice a contradiction. A chair runs the votes; if the chair goes silent for too long, someone calls an election for a new <b>term</b>, and letters from an older term are ignored. The analogy breaks in one way: real machines cannot tell a late letter from a lost one, which is why timeouts are guesses, not facts.'
    },
    problem: 'You run two copies of a job scheduler, a primary and a backup, so one can take over if the other dies. The backup checks the primary every second (a <b>heartbeat</b>) and takes over after 3 missed checks.<br><br>One night the primary freezes for <b>20 seconds</b> in a long garbage-collection pause. It has not crashed; it is just not running. After 3 seconds the backup sees silence, decides the primary is dead, and starts running jobs. At second 20 the primary wakes up. It does not know any time has passed, so it carries on running jobs too.<br><br>Now there are <b>two leaders</b>. <b>Every job runs twice</b>, and 500 invoices go out twice. A longer timeout does not fix it: with 30 seconds the same thing happens on a 40-second pause, and real failovers become slower. So the real question is: <b>how do machines that cannot see each other agree on exactly one leader, and how do you stop the old one from doing damage when it wakes up?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Primary and backup with a heartbeat',
        text: 'The backup pings the primary every second. If three pings go unanswered, it <b>promotes itself</b> to primary. Simple, and it is correct when the primary has really crashed. <b>This works until the primary is only slow or cut off, not dead.</b>',
        scene: {
          nodes: [
            { id: 'p', label: 'Primary', sub: 'runs jobs', kind: 'service', at: [70, 0] },
            { id: 'b', label: 'Backup', sub: 'pings primary', kind: 'service', at: [350, 0] },
            { id: 'db', label: 'Database', sub: 'invoices', kind: 'store', at: [210, 110] }
          ],
          edges: [{ from: 'b', to: 'p', dashed: true }, { from: 'p', to: 'db' }, { from: 'b', to: 'db' }],
          flow: ['b>p', 'p>db'],
          ok: ['p']
        }
      },
      {
        stage: 'breaks',
        title: 'Slow looks exactly like dead',
        text: 'The primary pauses for 20 seconds, so the pings time out. The backup promotes itself. The primary wakes up still believing it is the leader. <b>This is the problem: two leaders write to the database at once</b>, which is called <b>split brain</b>. No timeout value fixes it, because a pause can always be longer than the timeout.',
        scene: {
          nodes: [
            { id: 'p', label: 'Primary', sub: 'paused 20 s', kind: 'service', at: [70, 0] },
            { id: 'b', label: 'Backup', sub: 'now "primary"', kind: 'service', at: [350, 0] },
            { id: 'db', label: 'Database', sub: 'invoices', kind: 'store', at: [210, 110] }
          ],
          edges: [{ from: 'b', to: 'p', dashed: true }, { from: 'p', to: 'db' }, { from: 'b', to: 'db' }],
          flow: [['p>db', 'b>db']],
          err: ['p', 'b', 'db'],
          badges: { db: ['sent twice', 'err'], p: ['still leader?', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Majority vote, terms, and a fencing token',
        text: 'Use <b>three or five</b> voters in place of two. A node becomes leader only with votes from a <b>majority</b>, and each election raises the <b>term</b> number. The new leader writes with token 34, and the database <b>rejects</b> the old leader\'s writes that carry token 33. <b>This is the fix because</b> two majorities always share a voter, so two leaders cannot be elected in one term, and the old leader is stopped at the database even if it never learns it was replaced. Choose 3 voters for most services and 5 when you must survive two failures. Skip consensus for data that can be merged later, such as a shopping cart.',
        scene: {
          nodes: [
            { id: 'p', label: 'Old leader', sub: 'token 33', kind: 'service', at: [70, 0] },
            { id: 'b', label: 'New leader', sub: 'token 34', kind: 'service', at: [350, 0] },
            { id: 'v', label: 'Voters ×3', sub: 'majority = 2', kind: 'compute', at: [350, 110] },
            { id: 'db', label: 'Database', sub: 'checks token', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'v', to: 'b' }, { from: 'p', to: 'db' }, { from: 'b', to: 'db' }],
          flow: ['v>b', 'b>db', 'p>db'],
          ok: ['b', 'db', 'v'],
          warn: ['p'],
          badges: { db: ['33 < 34: reject', 'ok'] }
        }
      }
    ],
    usedBy: ['etcd (Kubernetes)', 'Apache ZooKeeper', 'Kafka KRaft', 'HashiCorp Consul', 'Google Chubby and Spanner', 'CockroachDB'],
    whenToUse: [
      'Several nodes must agree on a single leader, owner, lock holder or configuration',
      'You need a replicated log or state machine with no lost acknowledged writes (a write the client was told succeeded)',
      'You must explain why the system needs 3 or 5 nodes and what happens when a zone or region fails'
    ],
    whenNot: [
      'Data where conflicts can be merged later (carts, counters, presence): let every copy accept writes and merge them with conflict-free replicated data types (CRDTs) (see <a href="cap-pacelc.html">CAP &amp; PACELC</a>)',
      'Choosing a consistency or isolation level for application queries (see <a href="consistency-models.html">Consistency Models &amp; Isolation</a>)',
      'High-throughput data paths: run consensus on metadata and leadership, not on every event (see <a href="../../system-design/systems/message-queue.html">Message Queue</a>)'
    ],
    glossary: [
      { term: 'Node', def: 'One machine (or process) in the group that takes part in the agreement.' },
      { term: 'Consensus', def: 'Processes propose values and all correct ones decide the same value, which one of them proposed, and eventually decide.' },
      { term: 'Asynchronous network', def: 'A network with no upper limit on how long a message can take. A late message and a lost message look the same to the receiver.' },
      { term: 'FLP', def: 'The Fischer, Lynch and Paterson result (1985): in an asynchronous network, no deterministic protocol can guarantee that consensus always finishes if even one process may crash.' },
      { term: 'Partial synchrony', def: 'The realistic middle ground: the network is sometimes slow or broken, but eventually messages arrive within some bound for long enough to make progress.' },
      { term: 'Safety vs liveness', def: 'Safety: nothing bad ever happens (no two decisions). Liveness: something good eventually happens (a decision is reached).' },
      { term: 'Quorum', def: 'A set of nodes large enough that any two such sets share at least one node, e.g. a majority.' },
      { term: 'Leader, follower, candidate', def: 'The three roles in Raft. The leader accepts writes and sends them to the followers. A follower that hears nothing from a leader for too long becomes a candidate and asks for votes.' },
      { term: 'Term (epoch, ballot)', def: 'A number that increases with every election; messages from an older term are rejected.' },
      { term: 'Log and state machine', def: 'The log is the ordered list of commands every node stores. The state machine is the data you get by applying those commands in order. Same log, same order, same result on every node.' },
      { term: 'Commit index', def: 'The highest log entry known to be stored on a majority, and therefore safe to apply.' },
      { term: 'Heartbeat and election timeout', def: 'The leader sends a small message (heartbeat) at a fixed interval to show it is alive. A follower that receives none for the election timeout starts an election.' },
      { term: 'Split brain', def: 'Two nodes both believe they are the leader and both act on it.' },
      { term: 'Crash fault vs Byzantine fault', def: 'A crashed node stops and says nothing. A Byzantine node keeps talking but lies or sends different things to different nodes (a bug or an attacker). Byzantine faults need 3f + 1 nodes.' },
      { term: 'Lease', def: 'Permission that expires after a fixed time, so a silent holder loses it without having to be told.' },
      { term: 'Fencing token', def: 'A number that increases each time a lock is granted; the resource rejects writes with an older number.' },
      { term: 'fsync', def: 'The operating-system call that forces data onto the disk, so it survives a power loss. A node must do this before it confirms an entry.' },
      { term: 'Round-trip time (RTT)', def: 'The time for a message to reach another node and for the reply to come back.' },
      { term: 'Idempotent', def: 'Doing an operation twice has the same effect as doing it once.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Safety is never traded.</b> Two nodes must never decide different values, however bad the network gets',
      '<b>Liveness is conditional.</b> Progress is guaranteed only when a majority is up and messages arrive within a bound for long enough (partial synchrony)',
      'Every decision needs a <b>quorum</b>, and any two quorums must <b>intersect</b> (a majority; or, for reads, the copies a read asks (R) plus the copies a write waits for (W) must exceed the total (N): R + W &gt; N)',
      'Every leadership change raises the <b>term</b>; messages from an old term are rejected everywhere, including at the storage layer (<b>fencing</b>)',
      'An entry is <b>committed</b> only when stored on a majority; only committed entries are applied or acknowledged',
      'Delivery is <b>at least once</b> (a message may arrive twice); effects become exactly once through <b>idempotent</b> processing at the endpoint (the end-to-end argument)'
    ],
    nonFunctional: [
      'Survive <b>f</b> simultaneous node failures with <b>2f + 1</b> nodes (crash) or <b>3f + 1</b> (Byzantine)',
      'Failover (a new leader serving writes) in <b>&lt; 1 to 10 s</b>: election timeout plus one vote round (<em>rule of thumb</em>)',
      'Commit latency ≈ <b>one round trip</b> to the fastest majority plus the disk write (fsync): about 2 ms across zones, about one round-trip time (RTT) across regions (<em>estimate</em>)',
      '<b>Zero</b> acknowledged writes lost on leader failover. The data you may lose in a failover is the recovery point objective (RPO); here RPO = 0',
      'Lease-based reads only with a stated <b>clock-drift bound</b> (how far two machine clocks may differ) and a lease shorter than the election timeout',
      'Duplicate-delivery side effects: <b>0</b> (a table of already-processed message ids, or an idempotency key, on every consumer)'
    ],
    outOfScope: [
      '<b>Two-node clusters</b> with "the survivor takes over": a network cut gives you two leaders or no leader',
      '<b>Distributed locks without fencing</b>: a paused holder writes after its lease expired',
      '<b>Even-sized clusters</b> (4, 6) that cost one more node without tolerating one more failure',
      '<b>"Exactly-once delivery"</b> claimed by middleware while the consumer has non-idempotent side effects',
      '<b>Consensus on the data path</b> for every event when a partitioned log or a single-writer design would do'
    ]
  },

  calculator: {
    intro: 'This models one group of nodes that decide by majority, such as an etcd or ZooKeeper cluster. <b>Cluster size</b> is how many nodes vote. A decision needs a <b>majority</b> (more than half). Set how many nodes are down and see whether the group can still <b>commit</b> (accept a write), how long a write takes, and how long it takes to replace a dead leader. Look at "failures tolerated" and "time without a majority per year". Then try 4 nodes against 3: you pay for one more machine and tolerate the same single failure.',
    inputs: [
      { id: 'n', label: 'Cluster size N (voting nodes)', help: 'How many nodes take part in votes. Odd numbers (3, 5, 7) are the useful ones.', min: 1, max: 9, value: 5 },
      { id: 'down', label: 'Nodes currently down', help: 'Nodes that have crashed or cannot be reached right now.', min: 0, max: 8, value: 1 },
      { id: 'rtt', label: 'Round trip from the leader to the followers', help: 'Time for a message to reach a follower and for its reply to return. About 1 to 2 ms between zones of one region, tens of ms between regions. Lower is better.', min: 0.2, max: 200, value: 2, step: 0.1, unit: 'ms', log: true },
      { id: 'et', label: 'Election timeout (base)', help: 'How long a follower waits without hearing from the leader before it starts an election. Shorter means faster recovery but more false alarms.', min: 50, max: 5000, value: 1000, unit: 'ms', log: true },
      { id: 'p', label: 'Availability of one node', help: 'Share of the time a single node is up. 99.5% means it is down about 44 hours a year.', min: 90, max: 99.99, value: 99.5, step: 0.01, unit: '%' }
    ],
    outputs: [
      { label: 'Majority (quorum) size', help: 'How many nodes must store an entry before it counts as decided: more than half.', fmt: 'raw', f: (v) => Math.floor(v.n / 2) + 1 + ' of ' + v.n },
      { label: 'Failures tolerated: crash · Byzantine', help: 'How many nodes may fail while the group keeps working. "Crash" = nodes that stop. "Byzantine" = nodes that lie, which needs 3f + 1 nodes. Higher is better.', fmt: 'raw', f: (v) => Math.floor((v.n - 1) / 2) + ' crash · ' + Math.floor((v.n - 1) / 3) + ' Byzantine (needs 3f + 1)' },
      { label: 'Can it accept a write right now?', help: 'Yes while the nodes that are up still form a majority. No means the group stops accepting writes rather than risk two different decisions.', fmt: 'raw', f: (v) => { const up = v.n - Math.min(v.down, v.n), m = Math.floor(v.n / 2) + 1; return up >= m ? 'yes: ' + up + ' up ≥ ' + m + ' needed (' + (up - m) + ' more may fail)' : 'NO: ' + up + ' up < ' + m + ' needed, cluster is read-only or down'; } },
      { label: 'Time to commit a write', help: 'One round trip to the fastest majority plus a disk write (fsync). Lower is better.', fmt: 'raw', f: (v) => { const up = v.n - Math.min(v.down, v.n), m = Math.floor(v.n / 2) + 1; return up < m ? 'blocked' : v.n === 1 ? '≈ 1 ms (fsync only)' : '≈ ' + SD.fmt.dur(v.rtt + 2); } },
      { label: 'Time to replace a dead leader', help: 'During this time no writes are accepted. It is about one to two election timeouts. Lower is better.', fmt: 'raw', f: (v) => v.n < 3 ? 'none: no majority without the leader' : '≈ ' + SD.fmt.dur(v.et + v.rtt) + ' to ' + SD.fmt.dur(2 * v.et + 2 * v.rtt) },
      { label: 'Share of time a majority is up', help: 'Chance that enough nodes are up to decide, if nodes fail independently. Higher is better; the bracket shows the expected time per year without a majority.', fmt: 'raw', f: (v) => { const n = v.n, m = Math.floor(n / 2) + 1, p = v.p / 100; let s = 0; const C = (a, b) => { let r = 1; for (let i = 1; i <= b; i++) r = r * (a - b + i) / i; return r; }; for (let k = m; k <= n; k++) s += C(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k); const mins = (1 - s) * 525600; return (s * 100).toFixed(s > 0.99999 ? 6 : 4) + '% (' + (mins < 1 ? (mins * 60).toFixed(1) + ' s' : SD.fmt.num(Math.round(mins)) + ' min') + ' without quorum per year)'; } }
    ],
    note: '<b>How the numbers are worked out.</b> The majority is half of N rounded down, plus one (⌊N/2⌋ + 1). The share of time a majority is up is the chance that at least that many nodes are up at once, assuming nodes fail <b>independently</b> of each other. Real failures are often linked (a whole zone, a bad deployment), so spread the nodes across zones. The commit time assumes about 2 ms for the disk write and the same round trip to every follower (<em>estimate</em>). The time to replace a leader follows Raft: a follower waits a random time between T and 2T, then one round of votes. <b>What to notice:</b> an even size buys nothing. With N = 4 the majority is 3, so only 1 failure is tolerated, the same as N = 3, and with more machines that can fail the availability is lower.'
  },

  api: [
    { m: 'ADR', p: 'ADR-031: coordination service and cluster size', d: 'An architecture decision record (ADR) is a short note that records one design decision and why. This one explains why <b>etcd with 5 voters across 3 zones</b>: it tolerates 2 node failures or the loss of 1 zone; a commit takes about 2 ms; and it says what is <i>not</i> stored there (no bulk data). It records the fault model (nodes crash, they do not lie) and the read mode chosen.' },
    { m: 'POLICY', p: 'Lock usage policy', d: 'Every distributed lock is a <b>lease</b> with a time to live (TTL), after which it expires by itself. Every protected write carries the <b>fencing token</b> (the lock revision number), and resources reject lower tokens. A lock that only saves duplicate work may skip fencing; a lock that protects correctness may not.' },
    { m: 'YAML', p: 'Raft timing config', d: 'Heartbeat interval and election timeout, e.g. etcd <code>heartbeat-interval: 100</code>, <code>election-timeout: 1000</code> (ms). Rule of thumb: timeout ≈ 10× heartbeat, and well above the round-trip time of the slowest 1% of messages (the 99th percentile, p99).' },
    { m: 'SQL', p: 'processed_message dedup table', d: 'A table of message ids that were already handled, with primary key <code>(consumer, message_id)</code>, written in the <b>same transaction</b> as the side effect. A message that arrives twice is then applied once.' },
    { m: 'DOC', p: 'Quorum-loss runbook', d: 'How to detect that the majority is lost, why you must <b>not</b> force a new cluster from a minority while the majority may still be alive, and the disaster-recovery steps (restore from snapshot, re-seed members).' },
    { m: 'SLO', p: 'Coordination SLOs', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here: <code>leader_changes_total</code> &lt; 1/day, <code>wal_fsync_duration p99 &lt; 10 ms</code>, proposals committed p99 &lt; 25 ms, and an alert on <code>has_leader == 0</code>.' }
  ],

  dataModel: [
    { name: 'raft_persistent_state', store: 'Each node, fsynced before replying', fields: [['current_term', 'uint64'], ['voted_for', 'node_id | null'], ['log[i].term', 'uint64', 'pk'], ['log[i].command', 'bytes']], note: 'Must be on stable storage before answering a vote or append, or a restarted node could vote twice in one term.' },
    { name: 'raft_volatile_state', store: 'Memory (leader adds nextIndex/matchIndex)', fields: [['commit_index', 'uint64'], ['last_applied', 'uint64'], ['next_index[peer]', 'uint64'], ['match_index[peer]', 'uint64']], note: 'commit_index advances when a majority\'s match_index ≥ N and log[N].term == current_term.' },
    { name: 'fenced_resource', store: 'Postgres (the protected resource)', fields: [['id', 'text', 'pk'], ['fence_token', 'bigint'], ['payload', 'jsonb'], ['updated_at', 'timestamptz']], note: 'Writes only apply if their token ≥ the stored one; a zombie holder\'s writes match 0 rows.' },
    { name: 'processed_message', store: 'Postgres (consumer side)', fields: [['consumer', 'text', 'pk'], ['message_id', 'uuid', 'pk'], ['processed_at', 'timestamptz', 'idx']], note: 'Insert-or-skip in the same transaction as the effect. Prune rows older than the broker\'s maximum redelivery window.' }
  ],

  architecture: {
    title: 'A 5-node Raft group, a lock lease, and a fenced resource',
    nodes: [
      { id: 'wa', label: 'Worker A', sub: 'holds lock · token 34', kind: 'service', wide: [150, 0], tall: [70, 420], tip: 'Acquired the lock through the cluster; every write it sends carries fencing token 34.' },
      { id: 'timer', label: 'Election timer', sub: 'random 150–300 ms', kind: 'policy', wide: [500, 0], tall: [210, 0], tip: 'Each follower waits a random time without hearing from a leader, then starts an election. Because the times differ, two nodes rarely ask for votes at the same moment. Timeouts are how real systems get around the FLP result: they make progress whenever the network is behaving.' },
      { id: 'cli', label: 'Client', sub: 'writes / reads', kind: 'client', wide: [850, 0], tall: [350, 0], tip: 'Sends commands to the leader. Followers redirect it.' },
      { id: 'lead', label: 'n1 · Leader', sub: 'term 7', kind: 'compute', wide: [500, 125], tall: [210, 210], tip: 'Adds the command to its log, sends it to the followers (the AppendEntries message), counts it as committed once a majority (3 of 5) has stored it, then applies it and answers the client.' },
      { id: 'sm', label: 'State machine', sub: 'applies committed entries', kind: 'store', wide: [850, 125], tall: [210, 315], tip: 'The actual data, built by applying the log entries in order. Every node applies the same committed entries in the same order, so all copies end up with the same data.' },
      { id: 'n2', label: 'n2 · Follower', sub: 'zone a', kind: 'compute', wide: [125, 250], tall: [70, 105], tip: 'Accepts a new entry from the leader only if the entry just before it matches its own log. This keeps every follower log identical to the leader log.' },
      { id: 'n3', label: 'n3 · Follower', sub: 'zone b', kind: 'compute', wide: [375, 250], tall: [350, 105], tip: 'Grants at most one vote per term, only to a candidate whose log is at least as up to date.' },
      { id: 'n4', label: 'n4 · Follower', sub: 'zone b', kind: 'compute', wide: [625, 250], tall: [70, 315], tip: 'Any 3 of the 5 nodes form a majority (a quorum), and any two majorities share at least one node.' },
      { id: 'n5', label: 'n5 · Follower', sub: 'zone c', kind: 'compute', wide: [875, 250], tall: [350, 315], tip: 'Can be down or partitioned and the group still commits.' },
      { id: 'res', label: 'Storage', sub: 'rejects token < max', kind: 'store', wide: [500, 375], tall: [210, 420], tip: 'The resource the lock protects. It checks the fencing token on every write and rejects any token lower than the highest it has seen. This is where safety is finally enforced.' },
      { id: 'wb', label: 'Worker B', sub: 'zombie · token 33', kind: 'service', wide: [850, 375], tall: [350, 420], tip: 'Its lease ran out while it was frozen in a garbage-collection (GC) pause, but it does not know yet. Its writes carry the old token. Such a holder is called a zombie.' }
    ],
    edges: [
      { from: 'cli', to: 'lead', bidi: true },
      { from: 'timer', to: 'lead', dashed: true },
      { from: 'lead', to: 'sm' },
      { from: 'lead', to: 'n2', bidi: true },
      { from: 'lead', to: 'n3', bidi: true },
      { from: 'lead', to: 'n4', bidi: true },
      { from: 'lead', to: 'n5', bidi: true },
      { from: 'wa', to: 'lead', dashed: true, label: 'lease' },
      { from: 'wa', to: 'res', bend: 0.25 },
      { from: 'wb', to: 'res' }
    ]
  },

  scenarios: [
    {
      id: 'commit', title: 'Normal day: how one write becomes "decided"', tone: 'info',
      steps: [
        { text: 'Five nodes, n1 to n5. n1 is the <b>leader</b> in term 7; the others are <b>followers</b>. The client sends <code>SET x = 5</code> to the leader. n1 adds it to its own log as <b>entry 42</b>. It is stored on one node only, so it is <b>not yet decided</b>.', flow: ['cli>lead'], badges: { lead: 'log[42] = x:5' } },
        { text: 'n1 sends the entry to all four followers at once. In Raft this message is called <b>AppendEntries</b>. It also names the entry just before (index 41, term 7), so a follower can check that its log matches the leader\'s up to that point.', flow: [['lead>n2', 'lead>n3', 'lead>n4', 'lead>n5']] },
        { text: 'n2 and n3 find that their entry 41 matches. They add entry 42, force it to disk (fsync) and confirm. With n1 itself that makes <b>3 of 5</b>: a majority. n4 and n5 are slower, and nobody waits for them.', status: 'correct', flow: [['n2>lead', 'n3>lead']], ok: ['lead', 'n2', 'n3'], badges: { n2: ['confirmed', 'ok'], n3: ['confirmed', 'ok'] } },
        { text: 'Entry 42 is now <b>committed</b>: n1 moves its commit index to 42, applies the command to its data (the <b>state machine</b>) and answers the client. The next heartbeat tells the followers that 42 is committed, so they apply it too.', status: 'correct', flow: ['lead>sm', 'lead>cli'], ok: ['sm'], badges: { sm: ['x = 5', 'ok'] }, tone: 'ok' },
        { text: '<b>This is the rule that makes everything else safe:</b> answer the client only after a majority has the entry on disk. Any future majority then contains at least one node that has it. <b>Never</b> answer after the leader alone has written: if the leader dies, that write is gone.', status: 'choose', nodes: ['lead', 'n2', 'n3'], ok: ['lead', 'n2', 'n3'], badges: { lead: ['3 of 5 ✓', 'ok'] } }
      ]
    },
    {
      id: 'crash', title: 'The leader dies: electing a new one', tone: 'err',
      steps: [
        { text: 'n1 crashes. The followers stop receiving heartbeats. Nobody is told that n1 is dead; each follower only sees <b>silence</b>, and silence could also mean "slow". This is the FLP problem in practice.', status: 'problem', err: ['lead'], badges: { lead: ['crashed', 'err'] }, tone: 'err' },
        { text: 'Each follower waits a slightly different, random time. n3\'s timer runs out first. It becomes a <b>candidate</b>, raises the term to <b>8</b>, votes for itself and asks everyone for a vote (a <b>RequestVote</b> message). The random timers make it unlikely that two nodes ask at the same moment and split the votes.', flow: [['n3>n2', 'n3>n4', 'n3>n5']], nodes: ['timer'], warn: ['n3'], badges: { n3: ['candidate, term 8', 'warn'] } },
        { text: 'n2 and n4 have not voted in term 8, and n3\'s log is <b>at least as up to date</b> as theirs, so they vote yes. A node gives only one vote per term. 3 of 5 votes: n3 is the leader of term 8.', status: 'correct', flow: [['n2>n3', 'n4>n3']], ok: ['n3', 'n2', 'n4'], badges: { n3: ['leader, term 8', 'ok'] } },
        { text: 'Why no confirmed write is lost: every committed entry is on a majority. A candidate needs votes from a majority, and nodes refuse a candidate whose log is behind theirs. The two majorities share a node, so <b>the winner always has every committed entry</b>.', status: 'correct', nodes: ['n3', 'sm'], ok: ['n3'], tone: 'ok' },
        { text: 'n1 restarts and still thinks the term is 7. The first message from n3 carries term 8, which is higher, so n1 <b>steps down</b> to follower. Entries n1 had not committed are replaced by the new leader\'s log. That is safe: no client was ever told they succeeded.', status: 'fix', nodes: ['lead', 'n3'], warn: ['lead'], badges: { lead: ['follower, term 8', 'warn'] } },
        { text: '<b>The result is right:</b> one leader per term, and no confirmed write lost. The cost is a short gap with no leader (about one election timeout) in which writes wait. <b>Choose a short timeout</b> (about 1 s) on a fast local network for quick recovery; <b>choose a longer one</b> when links or disks are slow, or healthy leaders get replaced by mistake.', status: 'choose', nodes: ['timer'], badges: { timer: ['timeout = trade-off', 'info'] } }
      ]
    },
    {
      id: 'partition', title: 'Network cut: the old leader is on the small side', tone: 'warn',
      steps: [
        { text: 'A network cut leaves n1 and n2 on one side and n3, n4, n5 on the other. All five are running. n1 still believes it is the leader of term 7.', status: 'problem', nodes: ['lead', 'n2'], warn: ['lead', 'n2'], badges: { lead: ['small side', 'warn'] }, tone: 'warn' },
        { text: 'A client write reaches n1. n1 adds it to its log and sends it to n2, but <b>2 of 5</b> is not a majority. The entry is never committed and the client gets a <b>timeout</b>. This is annoying for that client and <b>correct</b>: n1 must not confirm something the other side knows nothing about.', status: 'tradeoff', flow: ['cli>lead', 'lead>n2', 'n2>lead'], err: ['cli'], badges: { cli: ['timeout', 'err'] }, tone: 'err' },
        { text: 'On the larger side, n4 stops hearing from a leader, starts an election and wins term 8 with votes from n3 and n5. It <b>commits new writes</b>. The system stays available to every client that can reach the larger side.', status: 'correct', flow: [['n4>n3', 'n4>n5']], ok: ['n3', 'n4', 'n5'], badges: { n4: ['leader, term 8', 'ok'] } },
        { text: 'The cut heals. n1 sees term 8, steps down, and its uncommitted entry is <b>discarded</b>. Safety held: for a moment two nodes called themselves leader, but only one of them could reach a majority, so only one could commit.', status: 'correct', nodes: ['lead'], ok: ['lead'], badges: { lead: ['entry dropped', 'info'] }, tone: 'ok' },
        { text: 'One danger remains: <b>reads</b>. If n1 had answered reads from its own copy during the cut, it would have returned old data. So a leader either confirms with a majority before each read, or relies on a <b>lease</b> that runs out before the other side can elect a new leader. <b>Choose majority-confirmed reads</b> when a stale answer causes a wrong decision; <b>choose lease reads</b> when you trust the machine clocks and want speed.', status: 'choose', nodes: ['lead', 'timer'], badges: { lead: ['no local reads in a cut', 'info'] } }
      ]
    },
    {
      id: 'fence', title: 'A paused worker wakes up: the fencing token', tone: 'err',
      steps: [
        { text: 'Worker B takes a lock from the cluster so that only one worker writes to storage. The lock is a <b>lease</b> of 10 s, and it comes with <b>token 33</b>. B starts writing, then freezes for <b>20 s</b> in a garbage-collection pause.', status: 'problem', nodes: ['wb'], warn: ['wb'], badges: { wb: ['paused', 'warn'] } },
        { text: 'After 10 s the lease runs out in the cluster. Worker A takes the lock and gets <b>token 34</b>. (In etcd the token is the revision number of the lock key, which only ever grows.) A writes to storage, and storage remembers 34 as the highest token seen.', status: 'correct', flow: ['wa>lead', 'lead>wa', 'wa>res'], ok: ['wa', 'res'], badges: { res: ['highest = 34', 'ok'] } },
        { text: 'Worker B wakes up. It has no idea that 20 s passed, so it still believes it holds the lock, and it sends its delayed write with token 33. If storage accepts it, B <b>overwrites A\'s data</b>. The lock service did nothing wrong, and the data is still corrupt.', status: 'wrong', flow: ['wb>res'], err: ['wb'], badges: { wb: ['token 33', 'err'] }, tone: 'err' },
        { text: 'With fencing, storage compares the tokens: <b>33 is less than 34, reject</b>. B\'s write fails and B learns it lost the lock. Safety is enforced at the resource that is being protected, not in the lock service.', status: 'fix', nodes: ['res'], ok: ['res'], err: ['wb'], badges: { res: ['33 < 34: reject', 'ok'] }, tone: 'ok' },
        { text: '<b>Always use a fencing token</b> when the lock protects correctness: money, files, anything two writers would corrupt. <b>You may skip it</b> only when the lock merely avoids duplicate effort, such as two workers building the same cache entry. A lock with a timeout and no token is <b>never</b> enough for correctness.', status: 'choose', nodes: ['res', 'wa'], badges: { res: ['check token on every write', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Under pressure: three regions and a slow disk', tone: 'warn',
      steps: [
        { text: 'The team spreads the 5 nodes over <b>3 regions</b> so the group survives the loss of a whole region. Now a majority always includes a node in another region, so every write waits for <b>one cross-region round trip</b>, about 60 ms here.', status: 'tradeoff', flow: ['cli>lead', ['lead>n4', 'lead>n5'], 'n4>lead'], warn: ['lead'], badges: { lead: ['+60 ms per write', 'warn'] }, tone: 'warn' },
        { text: 'A follower\'s disk becomes slow: its disk writes (fsync) take 500 ms in the slowest 1% of cases (written p99 = 500 ms). With 5 nodes the leader needs only the <b>2 fastest followers</b>, so commit time hardly changes. A majority hides one slow member.', status: 'correct', nodes: ['n5'], warn: ['n5'], badges: { n5: ['slow disk', 'warn'] } },
        { text: 'If the <b>leader\'s</b> disk is slow, it is a different story. Its heartbeats arrive late, followers think it is dead, and elections happen again and again. Each election is a gap with no writes. Watch the <code>leader_changes</code> counter.', status: 'problem', nodes: ['lead', 'timer'], err: ['lead'], badges: { timer: ['repeated elections', 'err'] }, tone: 'err' },
        { text: 'Fixes: set the election timeout well above the slowest normal round trip plus disk write; give the nodes fast dedicated disks; place the leader near the clients; serve reads from a lease or from followers; and store only <b>small, important data</b> (metadata) in the group.', status: 'fix', nodes: ['lead', 'sm'], ok: ['lead', 'sm'], badges: { sm: ['metadata only', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose 3 zones in one region</b> for most services: commits in about 2 ms, and one zone can fail. <b>Choose 3 regions</b> only when losing a whole region must not stop you and writes are few. <b>Never</b> put every event of a busy data stream through consensus; use it for who-is-leader and configuration.', status: 'choose', nodes: ['lead'], badges: { lead: ['zones first', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'First ask: <b>do the nodes really have to agree on one value?</b> Yes for a leader, a lock, a configuration, an ordered log. No for data that can be merged later (carts, counters): that does not need consensus at all.', status: 'choose', nodes: ['lead', 'sm'], badges: { sm: ['one agreed log', 'info'] } },
        { text: '<b>How many nodes:</b> choose <b>3</b> for most services (survives 1 failure, fastest and cheapest). Choose <b>5</b> when you must survive 2 failures, for example one node down for maintenance while another fails.', status: 'correct', nodes: ['lead', 'n2', 'n3', 'n4', 'n5'], ok: ['lead', 'n2', 'n3'], badges: { lead: ['3 or 5', 'ok'] }, tone: 'ok' },
        { text: '<b>Never 2, and never an even number.</b> Two nodes cannot tell "the other is dead" from "the link is cut", so you get two leaders or none. Four nodes need a majority of 3 and survive 1 failure, exactly like three.', status: 'wrong', nodes: ['n4'], err: ['n4'], badges: { n4: ['4th node adds no safety', 'err'] }, tone: 'err' },
        { text: '<b>Which kind of failure:</b> choose a crash-tolerant algorithm (Raft, Paxos; 2f + 1 nodes) inside one organisation. Choose a Byzantine-tolerant one (3f + 1 nodes, more message rounds) only when the nodes belong to parties that do not trust each other.', status: 'correct', nodes: ['timer', 'lead'], badges: { timer: ['crash model', 'ok'] }, tone: 'ok' },
        { text: '<b>How to read:</b> choose reads confirmed by a majority when a stale answer causes a wrong decision. Choose lease reads for speed when clocks are reliable. Choose follower reads for dashboards and cached configuration, where data a moment old is harmless.', status: 'correct', flow: ['cli>lead', 'lead>cli'], ok: ['lead'], badges: { lead: ['read mode per use', 'ok'] }, tone: 'ok' },
        { text: '<b>Always</b>: a fencing token on every write that a lock protects, and idempotent consumers, because a message can arrive twice. <b>Never</b> rely on a timeout alone to decide that the old leader has stopped.', status: 'correct', flow: ['wa>res', 'wb>res'], ok: ['res', 'wa'], err: ['wb'], badges: { res: ['rejects old token', 'ok'], wb: ['old token', 'err'] }, tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'You are setting up a small group of nodes that other systems rely on for agreement: who is leader, who holds a lock, what the configuration is (think etcd or ZooKeeper). Pick one option in each row, then read the meters and the verdict. A green bar is good and a red bar is bad. Latencies are <em>illustrative</em>: 0.5 ms within a zone, about 1.5 ms between zones, about 60 ms between regions. A <b>zone</b> is one data centre; a <b>region</b> is a group of zones in one geographic area.',
    diagram: null,
    meterHelp: {
      'Failures tolerated': 'How many nodes can fail while the group still reaches a majority and keeps working. Higher is better.',
      'Survives': 'The largest thing that can fail without stopping the group: single nodes, a whole zone (data centre) or a whole region.',
      'Write latency': 'Time until a write is stored on a majority and confirmed. Lower is better.',
      'Read latency': 'Time to answer a read. Lower is better.',
      'Cost (relative)': 'Rough running cost compared with one node in one zone. Lower is better.',
      'Stale-read risk': 'Can a read return data that is no longer the latest? "None" is best.'
    },
    controls: [
      { id: 'n', label: 'Cluster size (voting nodes)', hint: 'How many nodes take part in every decision. A decision needs more than half of them.', type: 'seg', value: '5', options: [
        { v: '3', l: '3 nodes', hint: 'Majority is 2. Survives 1 failure. Cheapest and fastest; the usual choice.' }, { v: '4', l: '4 nodes', hint: 'Majority is 3. Still survives only 1 failure, with one more machine to pay for and to break.' }, { v: '5', l: '5 nodes', hint: 'Majority is 3. Survives 2 failures, for example one node in maintenance and one crash.' }, { v: '7', l: '7 nodes', hint: 'Majority is 4. Survives 3 failures. Each write goes to more nodes, so it costs more and gains little for most systems.' }] },
      { id: 'fault', label: 'Kind of failure to survive', hint: 'What a broken node is assumed to do.', type: 'seg', value: 'crash', options: [
        { v: 'crash', l: 'Crash (Raft / Paxos)', hint: 'A failed node stops and stays silent. Needs 2f + 1 nodes for f failures and one message round per write. Right inside one organisation.' }, { v: 'byz', l: 'Byzantine (PBFT-style)', hint: 'A failed node may lie or send conflicting messages. Needs 3f + 1 nodes, signed messages and three rounds per write, as in Practical Byzantine Fault Tolerance (PBFT). For parties that do not trust each other.' }] },
      { id: 'dep', label: 'Where the nodes run', hint: 'Spreading nodes out survives bigger outages and makes every write slower.', type: 'seg', value: 'az3', options: [
        { v: 'az1', l: '1 zone', hint: 'All nodes in one data centre. Fastest. If that data centre fails, the whole group is gone.' }, { v: 'az3', l: '3 zones, 1 region', hint: 'Three data centres about 1.5 ms apart. Survives one of them failing, with almost no extra delay.' }, { v: 'r3', l: '3 regions', hint: 'Three geographic areas about 60 ms apart. Survives the loss of a region, but every write waits for a long-distance round trip.' }] },
      { id: 'read', label: 'How reads are answered', hint: 'A trade between a guaranteed-current answer and a fast one.', type: 'seg', value: 'leader', options: [
        { v: 'leader', l: 'Leader, confirmed (ReadIndex)', hint: 'Before answering, the leader checks with a majority that it is still the leader (Raft calls this ReadIndex). Always current; costs one extra round trip.' }, { v: 'lease', l: 'Leader lease read', hint: 'The leader answers from its own copy while its time-limited lease is valid. Fast. Can be stale if machine clocks drift or the leader is paused.' }, { v: 'follower', l: 'Follower read', hint: 'Any nearby follower answers from its own copy. Fastest and spreads the load. May be slightly behind the leader.' }] }
    ],
    evaluate(s) {
      const N = +s.n, byz = s.fault === 'byz';
      const f = byz ? Math.floor((N - 1) / 3) : Math.floor((N - 1) / 2);
      const rtt = { az1: 0.5, az3: 1.5, r3: 60 }[s.dep];
      const fsync = 2;
      const wl = byz ? 3 * rtt + fsync : rtt + fsync;                 // PBFT: pre-prepare, prepare, commit rounds
      const remote = s.dep === 'r3' ? (2 / 3) * rtt : 0;               // avg client→leader extra in 3 regions
      const rl = s.read === 'follower' ? 0.5 : s.read === 'lease' ? 0.5 + remote : 0.5 + rtt + remote;
      const cost = N * (byz ? 1.3 : 1) * (s.dep === 'r3' ? 1.6 : s.dep === 'az3' ? 1.1 : 1);
      const ms = (x) => x < 10 ? x.toFixed(1) + ' ms' : Math.round(x) + ' ms';
      const survive = s.dep === 'az1' ? 'nodes only, not a zone' : s.dep === 'az3' ? (N >= 3 && f >= Math.ceil(N / 3) ? 'one zone' : 'nodes; a zone only if ≤ ' + f + ' nodes in it') : (f >= Math.ceil(N / 3) ? 'one region' : 'nodes; not every region');
      const zoneOk = s.dep !== 'az1' && f >= Math.ceil(N / 3);
      let riskV, riskS;
      if (s.read === 'leader') { riskV = 'none: leadership is confirmed on each read (linearizable)'; riskS = 0.95; }
      else if (s.read === 'lease') { riskV = 'stale only if clock drift exceeds the allowed margin'; riskS = s.dep === 'r3' ? 0.55 : 0.7; }
      else { riskV = 'yes: a follower can be behind the leader'; riskS = 0.35; }
      const metrics = [
        { k: 'Failures tolerated', v: f + ' ' + (byz ? 'Byzantine' : 'crash') + ' of ' + N, s: Math.min(1, f / 3), hint: byz ? 'N ≥ 3f + 1' : 'N ≥ 2f + 1' },
        { k: 'Survives', v: survive, s: zoneOk ? (s.dep === 'r3' ? 1 : 0.8) : 0.3 },
        { k: 'Write latency', v: '≈ ' + ms(wl), s: wl < 5 ? 0.95 : wl < 30 ? 0.6 : 0.2, hint: byz ? '3 message rounds' : '1 round trip to a majority + disk write' },
        { k: 'Read latency', v: '≈ ' + ms(rl), s: rl < 3 ? 0.95 : rl < 30 ? 0.6 : 0.25 },
        { k: 'Cost (relative)', v: cost.toFixed(1) + '×', s: Math.max(0.05, 1 - cost / 15) },
        { k: 'Stale-read risk', v: riskV, s: riskS }
      ];
      const notes = [];
      if (N % 2 === 0) notes.push('<b>Even size:</b> ' + N + ' nodes need a majority of ' + (N / 2 + 1) + ' and tolerate only ' + f + ' crash, the same as ' + (N - 1) + ' nodes, with more machines that can fail.');
      if (byz) notes.push('Byzantine tolerance needs <b>3f + 1</b> nodes, signed messages and more rounds. Worth it across parties that <b>do not trust each other</b> (blockchains). Rarely worth it inside one company: identical copies of the same software tend to hit the same bug together, and extra copies do not help against that.');
      if (s.read === 'lease') notes.push('Lease reads skip the confirmation round: the leader answers from its own copy while its lease is valid, assuming the machine clocks differ by less than the safety margin. A leader that was paused, or whose clock is off, can serve <b>stale</b> data.');
      if (s.read === 'follower') notes.push('Follower reads are local and cheap but can be behind the leader (<b>replication lag</b>). Fine for cached configuration and dashboards; wrong for "check, then act" decisions.');
      if (s.dep === 'r3') notes.push('Across regions, each write pays about <b>one cross-region round trip</b>. Spanner and CockroachDB accept this and keep reads local with leases or reads that may be a bounded amount out of date.');
      if (s.dep === 'az1') notes.push('One zone is fast, but an outage of that zone takes the <b>whole majority</b> with it.');
      let verdict;
      if (N % 2 === 0) verdict = '⚠ <b>Bad value: an even cluster.</b> You pay for ' + N + ' nodes and tolerate only ' + f + ' failure' + (f === 1 ? '' : 's') + ', the same as ' + (N - 1) + ' nodes would. <b>To fix it:</b> use ' + (N - 1) + ' nodes (cheaper, same safety) or ' + (N + 1) + ' (one more failure tolerated).';
      else if (byz && s.dep !== 'r3') verdict = '⚠ <b>More than you need inside one organisation.</b> Byzantine tolerance triples the message rounds per write and raises the cost, to guard against nodes that lie. It is right for parties that do not trust each other. <b>To fix it:</b> choose the crash model, and add checksums and fencing tokens.';
      else if (s.dep === 'az1') verdict = '⚠ <b>Fast but fragile.</b> Good for a test setup or data you can rebuild. It survives ' + f + ' node failure' + (f === 1 ? '' : 's') + ', but one data-centre outage stops everything. <b>To fix it:</b> spread the nodes over 3 zones; the extra delay is about 1 ms.';
      else if (s.read === 'follower') verdict = '👍 <b>Good for dashboards, service discovery and cached configuration.</b> Reads are cheap and local, but can be slightly old. <b>Bad for "check, then act"</b> (locks, leader checks): send those reads to the leader.';
      else if (s.dep === 'r3' && s.read === 'leader') verdict = '👍 <b>Good when losing a whole region must not stop you and every read must be current.</b> The cost: every write and every read crosses a long-distance link (about 60 ms or more). <b>To make reads faster:</b> use lease reads near the leader.';
      else if (N === 3 && s.dep === 'az3') verdict = '✅ <b>Good: the standard choice for most services.</b> 3 nodes in 3 zones survive the loss of one zone, and a write commits in about ' + ms(wl) + '.';
      else verdict = (zoneOk ? '✅ <b>Good for a critical coordination service.</b> ' : '⚠ <b>Weaker than it looks.</b> ') + N + ' nodes tolerate ' + f + ' failure' + (f === 1 ? '' : 's') + (zoneOk ? ', and the loss of one ' + (s.dep === 'r3' ? 'region' : 'zone') + ' is survivable.' : '. Look at the "Survives" meter: with this size and failure model, losing a whole ' + (s.dep === 'r3' ? 'region' : 'zone') + ' can still stop the group. <b>To fix it:</b> add nodes, or choose the crash model if every node belongs to you.') + (N > 3 ? ' The cost is more machines than the 3-node default.' : ' The cost is a long-distance round trip on every write.');
      const hide = N === 3 ? ['n4', 'n5'] : N === 4 ? ['n5'] : [];
      return {
        metrics, verdict, notes, hide,
        flow: s.read === 'follower' ? ['cli>lead', ['lead>n2', 'lead>n3'], 'n2>lead', 'lead>cli'] : ['cli>lead', ['lead>n2', 'lead>n3'], 'n3>lead', 'lead>sm', 'lead>cli'],
        labels: {
          lead: { label: 'n1 · Leader', sub: byz ? 'primary · 3 rounds' : 'majority ' + (Math.floor(N / 2) + 1) + ' of ' + N },
          n5: { label: 'n5 · Follower', sub: N === 7 ? '+ n6, n7' : 'zone c' },
          timer: { label: byz ? 'View change' : 'Election timer', sub: byz ? 'needs 2f + 1 votes' : 'random 150–300 ms' }
        },
        ok: s.read === 'leader' ? ['lead'] : [],
        warn: (s.read !== 'leader' ? ['sm'] : []).concat(N % 2 === 0 ? ['n4'] : []),
        badges: { lead: [s.read === 'leader' ? 'confirmed read' : s.read === 'lease' ? 'lease read' : 'writes only', 'info'], cli: ['tolerates ' + f, f >= 2 ? 'ok' : 'warn'] }
      };
    }
  },

  widget: {
    title: 'Raft on five nodes: kill, partition, watch the terms',
    caption: 'Five nodes run the Raft algorithm for real. The circles on the left are the nodes: 👑 marks the leader, <b>T</b> is the term number. The grid on the right is each node\'s log; a solid cell is <b>committed</b> (stored on a majority, so it is safe), a faded cell is not yet. Try this order. (1) Press <b>Client write</b> a few times and watch the cells turn solid on all nodes. (2) Tap the leader to crash it: after a short silence another node wins a <b>new term</b>, and no committed entry is lost. That is the right result. (3) Tap two more nodes: with only 2 of 5 alive there is no majority, and new writes can no longer be committed. That is also right: stopping is safer than deciding without a majority. Revive them. (4) Press <b>Partition</b> and write: the side with 3 nodes commits, the side with 2 cannot. Heal it and see the small side throw away its uncommitted entry. The log under the picture says after each event whether it is safe. At the bottom, the sliders check when two quorums are forced to overlap.'
  },

  realWorld: {
    intro: 'Fifty years from thought experiment to the control plane of every Kubernetes cluster: the proofs set the limits, the systems learned to live inside them.',
    timeline: [
      { when: '1975–78', who: 'Akkoyunlu, Ekanadham &amp; Huber; Jim Gray', title: 'Two Generals', text: 'Two parties over a lossy channel can never both be <b>certain</b> they agree: the last messenger might always be lost. Gray named it in his 1978 "Notes on Data Base Operating Systems". The practical lesson: acknowledgements and retries, not certainty.', src: 0 },
      { when: '1982', who: 'Lamport, Shostak &amp; Pease (SRI)', title: 'The Byzantine Generals Problem', text: 'With only oral messages, agreement is possible <b>if and only if more than two-thirds</b> of the generals are loyal (n ≥ 3f + 1). With unforgeable signed messages, any number of traitors can be tolerated.', src: 1 },
      { when: '1984', who: 'Saltzer, Reed &amp; Clark (MIT)', title: 'End-to-end arguments', text: 'Functions like reliable delivery and duplicate suppression can only be <b>completely and correctly</b> implemented at the endpoints; lower layers can only help performance. The root of "exactly-once = at-least-once + idempotency".', src: 4 },
      { when: '1985', who: 'Fischer, Lynch &amp; Paterson', title: 'FLP impossibility (JACM)', text: 'In a fully asynchronous system, <b>every</b> consensus protocol has a possible non-terminating run, even with only one faulty process, because a crashed process cannot be told apart from a slow one.', src: 2 },
      { when: '1988', who: 'Dwork, Lynch &amp; Stockmeyer', title: 'Partial synchrony', text: 'Models between synchronous and asynchronous, such as bounds that only hold <b>after some unknown time</b>, in which consensus <i>is</i> solvable: safe always, live once the network settles. Dijkstra Prize 2007.', src: 3 },
      { when: '1994–97', who: 'L Peter Deutsch, James Gosling (Sun)', title: 'Fallacies of distributed computing', text: 'The network is reliable, latency is zero, bandwidth is infinite, the network is secure, topology doesn\'t change, there is one administrator, transport cost is zero, the network is homogeneous. Accounts of who wrote the first four differ.', src: 6 },
      { when: '2001', who: 'Leslie Lamport', title: 'Paxos Made Simple', text: 'Re-explains the Part-Time Parliament algorithm in plain English: proposers, acceptors and learners; a value is chosen once a <b>majority of acceptors</b> accept the same numbered proposal.', src: 5 },
      { when: '2006', who: 'Google (Mike Burrows)', title: 'Chubby lock service', text: 'A Paxos-replicated lock service, typically <b>5 replicas</b>, used by GFS and Bigtable to elect masters. Google chose a lock service over a Paxos library so teams could use familiar locks. Inspired ZooKeeper.', src: 7 },
      { when: '2014', who: 'Diego Ongaro &amp; John Ousterhout (Stanford)', title: 'Raft (USENIX ATC, Best Paper)', text: 'Same guarantees as Multi-Paxos, structured for understandability: separate <b>leader election, log replication and safety</b>. A user study found students learned it more easily than Paxos.', src: 8 },
      { when: '2016', who: 'Martin Kleppmann', title: 'How to do distributed locking', text: 'A client can pause after acquiring a lock and write after its lease expired. Fix: a <b>fencing token</b> that increases on every grant, checked by the storage (token 33 rejected after 34). Redlock produces no such token.', src: 9 },
      { when: '2019', who: 'Amazon Builders\' Library', title: 'Leader election in distributed systems', text: '<b>Leases</b> are the most widely used leader-election mechanism at Amazon. The hard part is making sure the leader only does work <b>while it still holds</b> the lease; clocks are not trusted for ordering.', src: 10 },
      { when: '2019–25', who: 'Apache Kafka', title: 'KIP-500: KRaft replaces ZooKeeper', text: 'Kafka moves cluster metadata into an internal log managed by a <b>Raft quorum of controllers</b> inside Kafka, removing the external ZooKeeper ensemble.', src: 11 },
      { when: 'today', who: 'etcd', title: 'Locks are an optimisation', text: 'etcd\'s concurrency API returns a lock key tied to a lease and warns that the lock API <b>cannot be used as a mutual exclusion mechanism by itself</b>: guard writes with the key\'s revision.', src: 12 }
    ],
    lessons: [
      'You cannot buy certainty from the network. Design for <b>safety always, liveness usually</b>.',
      'Use <b>odd</b> clusters of 3 or 5, spread across failure domains; 7 only when you must survive 3 failures.',
      'A lock or lease without a <b>fencing check at the resource</b> is only an efficiency hint.',
      'Exactly-once is an <b>end-to-end</b> property: at-least-once delivery plus idempotent, transactional processing.'
    ],
    sources: [
      { title: 'Two Generals (lecture notes)', url: 'https://cs.yale.edu/homes/aspnes/pinewiki/TwoGenerals.html', pub: 'James Aspnes, Yale' },
      { title: 'The Byzantine Generals Problem', url: 'https://www.microsoft.com/en-us/research/publication/byzantine-generals-problem/', pub: 'Lamport, Shostak & Pease, ACM TOPLAS 1982' },
      { title: 'Impossibility of Distributed Consensus with One Faulty Process', url: 'https://groups.csail.mit.edu/tds/papers/Lynch/jacm85.pdf', pub: 'Fischer, Lynch & Paterson, JACM 1985' },
      { title: 'Consensus in the Presence of Partial Synchrony', url: 'https://groups.csail.mit.edu/tds/papers/Lynch/jacm88.pdf', pub: 'Dwork, Lynch & Stockmeyer, JACM 1988' },
      { title: 'End-to-End Arguments in System Design', url: 'https://www.cs.princeton.edu/courses/archive/fall15/cos518/papers/endtoend.pdf', pub: 'Saltzer, Reed & Clark, ACM TOCS 1984' },
      { title: 'Paxos Made Simple', url: 'https://pdos.csail.mit.edu/archive/6.824-2012/papers/paxos-simple.pdf', pub: 'Leslie Lamport, 2001' },
      { title: 'Fallacies of Distributed Computing Explained', url: 'https://lasr.cs.ucla.edu/classes/188_winter15/readings/fallacies.pdf', pub: 'Arnon Rotem-Gal-Oz' },
      { title: 'The Chubby lock service for loosely-coupled distributed systems', url: 'https://static.usenix.org/event/osdi06/tech/full_papers/burrows/burrows_html/index.html', pub: 'Mike Burrows, OSDI 2006' },
      { title: 'In Search of an Understandable Consensus Algorithm', url: 'https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro', pub: 'Ongaro & Ousterhout, USENIX ATC 2014' },
      { title: 'How to do distributed locking', url: 'https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html', pub: 'Martin Kleppmann, 2016' },
      { title: 'Leader election in distributed systems', url: 'https://aws.amazon.com/builders-library/leader-election-in-distributed-systems/', pub: 'Amazon Builders\' Library' },
      { title: 'KIP-500: Replace ZooKeeper with a Self-Managed Metadata Quorum', url: 'https://cwiki.apache.org/confluence/display/KAFKA/KIP-500%3A+Replace+ZooKeeper+with+a+Self-Managed+Metadata+Quorum', pub: 'Apache Kafka' },
      { title: 'etcd concurrency API reference', url: 'https://etcd.io/docs/v3.4/dev-guide/api_concurrency_reference_v3/', pub: 'etcd documentation' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Cluster size', '<b>3 nodes</b>: tolerates 1, cheapest, fastest quorum', '<b>5 nodes</b>: tolerates 2 (or 1 during maintenance)', '3 for most services; 5 when you patch nodes routinely or need to survive a zone plus a node'],
      ['Fault model', '<b>Crash-fault</b> (Raft, Paxos): 2f + 1 nodes to survive f crashes, 1 round', '<b>Byzantine</b> (nodes may lie; Practical Byzantine Fault Tolerance (PBFT), Tendermint): 3f + 1 nodes, signatures, more rounds', 'Byzantine only across organisations that distrust each other'],
      ['Reads', '<b>Leader, confirmed by a majority (ReadIndex)</b>: always current (linearizable), +1 heartbeat round', '<b>Lease or follower reads</b>: local, depend on clocks or accept lag', 'Lease reads with tight clocks; follower reads for caches and dashboards'],
      ['Leadership', '<b>Consensus service</b> (etcd, ZooKeeper, Consul)', '<b>Lease in a database row</b> (conditional update with expiry)', 'A database lease is fine if the resource checks a fencing token; otherwise use the consensus service'],
      ['Placement', '<b>3 zones, 1 region</b>: ~1–2 ms commit', '<b>3 regions</b>: survives a region, about one long-distance round trip per commit', 'Multi-region when region loss is in scope and writes are few'],
      ['Duplicates', '<b>Middleware "exactly-once"</b> (Kafka transactions)', '<b>Idempotent consumer</b> (deduplication table, idempotency keys)', 'Middleware covers Kafka-to-Kafka; any external side effect still needs idempotency']
    ]
  },
  failures: [
    { f: 'Split brain: two nodes act as leader', detect: 'Two nodes report leader; writes with two different terms in one time window; divergent data', fix: 'Majority-quorum election with terms; leases shorter than election timeout; fencing tokens checked by every resource.' },
    { f: 'Zombie lock holder (still acting after its lease ran out) after a garbage-collection pause', detect: 'Writes from a worker whose lease expired; token gaps or regressions in the resource\'s log', fix: 'Fencing token (lock revision) on every write; resource rejects lower tokens; keep critical sections short.' },
    { f: 'Election churn (leader flapping)', detect: '<code>leader_changes_total</code> rising; slow disk writes (fsync) or slow round trips in the worst 1% of cases; client timeouts in bursts', fix: 'Election timeout much larger than the heartbeat interval and the slowest normal round trip; dedicated fast disks for the log; make sure the nodes are not starved of processor time; enable pre-vote (a node first asks whether it could win before it raises the term).' },
    { f: 'Quorum lost', detect: 'No leader; proposals time out; <code>has_leader == 0</code>', fix: 'Restore failed members first. Forcing a new cluster from a minority can lose committed writes: only as documented disaster recovery.' },
    { f: 'Lease read returns stale data', detect: 'A correctness test (Jepsen-style linearizability checker) finds stale reads after clock jumps or virtual-machine pauses', fix: 'Clocks that never go backwards (monotonic clocks), a safety margin for clock drift in the lease length, or majority-confirmed reads (ReadIndex) for critical reads.' },
    { f: 'Duplicate side effects from redelivery', detect: 'Double charges or emails after consumer restarts or rebalances', fix: 'Idempotent consumer: a deduplication table written in the same transaction as the effect; idempotency keys on outbound calls.' },
    { f: 'Even or two-node cluster', detect: 'Design review: "what happens if the link between the two drops?"', fix: 'Use an odd number of voters; add a witness (a small extra voter that only breaks ties) in a third location that fails independently.' }
  ],

  interview: [
    { q: 'What does the FLP (Fischer, Lynch, Paterson) result say, and why do Raft and Paxos still work?', a: '<p>Fischer, Lynch and Paterson (Journal of the ACM, 1985): in a <b>fully asynchronous</b> system, where message delays have no bound, no <b>deterministic</b> consensus protocol can guarantee termination if even <b>one</b> process may crash. A slow process is indistinguishable from a dead one, so an adversarial schedule can keep the protocol undecided forever.</p><p>It does <b>not</b> say consensus is impossible in practice. Real systems escape by weakening an assumption:</p><ul><li><b>Partial synchrony</b> (Dwork, Lynch, Stockmeyer 1988): safety always, liveness once delays are bounded. Raft and Paxos are always safe and make progress when the network behaves.</li><li><b>Timeouts</b> as failure detectors (may be wrong, cost only liveness).</li><li><b>Randomisation</b>: Raft\'s random election timeouts, Ben-Or style protocols terminate with probability 1.</li></ul>', fu: 'Is FLP about safety or liveness? (Liveness: you can always be safe; you cannot always guarantee progress.)', lvl: 'core' },
    { q: 'Why do we need 2f + 1 nodes for crash faults but 3f + 1 for Byzantine faults?', a: '<p><b>Crash</b>: you must make progress while f nodes are silent, so a quorum is at most N − f. Two quorums must intersect: 2(N − f) &gt; N, so <b>N ≥ 2f + 1</b>. The overlap node is honest, so it carries the latest decision.</p><p><b>Byzantine</b>: the overlap might itself be a liar. Two quorums of N − f must overlap in at least <b>f + 1</b> nodes so at least one honest node is shared: 2(N − f) − N ≥ f + 1, giving <b>N ≥ 3f + 1</b>. Lamport, Shostak and Pease (1982) proved this bound for oral messages; with signatures the agreement bound changes, but practical Byzantine fault-tolerant (BFT) state machine replication still uses 3f + 1.</p>', lvl: 'core' },
    { q: 'Explain the Two Generals problem and what it teaches system designers.', a: '<p>Two generals must attack at the same time and can only communicate by messengers who may be captured. However many acknowledgements they exchange, the sender of the <b>last</b> message cannot know it arrived, so neither can be certain. No finite protocol gives common knowledge over a lossy link.</p><p>Lessons: you cannot get exactly-once <b>delivery</b>; you get at-most-once or at-least-once. So you design <b>retries + idempotency</b>, timeouts with explicit unknown outcomes ("did my payment go through?"), and reconciliation. It is also why two-phase commit can block.</p>', lvl: 'core' },
    { q: 'Walk me through Raft: election, terms, log replication and commit.', a: '<ul><li><b>Terms</b>: logical clock; each term has at most one leader. Any message with a higher term makes the receiver a follower.</li><li><b>Election</b>: a follower that hears nothing for a randomised timeout becomes candidate, increments its term, votes for itself and sends RequestVote. A node grants one vote per term, only if the candidate\'s log is <b>at least as up to date</b> (last term, then length). Majority wins.</li><li><b>Replication</b>: the leader appends commands and sends AppendEntries with <code>prevLogIndex/prevLogTerm</code>; followers reject on mismatch and the leader backs up <code>nextIndex</code> until logs match (log matching property).</li><li><b>Commit</b>: an entry is committed once stored on a majority <b>and</b> it is from the leader\'s current term (older entries commit indirectly). Then it is applied to the state machine and the client is answered.</li></ul>', fu: 'Why the current-term rule? (Figure 8 of the Raft paper: an old-term entry on a majority can still be overwritten by a later leader.)', lvl: 'deep' },
    { q: 'How do Paxos and Raft relate?', a: '<p>Both are crash-fault-tolerant majority-quorum protocols with the same core idea: a numbered round (ballot / term), a promise from a majority not to accept older rounds, and adopting any value that might already be chosen. <b>Multi-Paxos</b> with a stable leader is essentially what Raft specifies.</p><p>Raft\'s differences are for understandability: a strong leader, logs that only flow leader → follower, no holes in the log, and election restricted to up-to-date candidates, so the new leader never needs to fetch missing entries. Ongaro and Ousterhout (2014) report it is as efficient as Paxos.</p>', lvl: 'deep' },
    { q: 'What is a fencing token, and why is a lease alone not enough?', a: '<p>A lease is a lock with an expiry. The holder can be paused (a garbage-collection (GC) pause, a virtual-machine (VM) migration, a page fault) <b>after</b> checking it still holds the lease and <b>before</b> writing. By the time the write lands, the lease has expired and someone else holds the lock.</p><p>A <b>fencing token</b> is a number that increases on every grant (ZooKeeper zxid, etcd revision of the lock key, a database sequence). Every write carries it, and the <b>resource</b> rejects tokens lower than the highest it has seen (Kleppmann 2016). Safety is enforced at the endpoint, not in the lock service.</p>', fu: 'What if the resource cannot check tokens? (Make the operation idempotent or conditional, e.g. compare-and-set on a version.)', lvl: 'core' },
    { q: 'Your quorum store has N = 5. Which R and W give strong reads, and what do R + W > N and W > N/2 each guarantee?', a: '<p><b>R + W &gt; N</b> means every read set intersects every write set, so a read sees at least one copy of the latest acknowledged write (e.g. W = 3, R = 3, or W = 4, R = 2).</p><p><b>W &gt; N/2</b> means two write quorums intersect, so two concurrent writes cannot both succeed on disjoint sets without seeing each other. You need both for a sensible register, and still need a version or term to pick the latest. Quorum overlap alone is not linearizability (no read repair, sloppy quorums, last-write-wins (LWW) conflict handling): consensus adds the ordering.</p>', lvl: 'core' },
    { q: 'What does "exactly-once" really mean in Kafka or any queue?', a: '<p>Delivery over an unreliable network is at-most-once or <b>at-least-once</b> (Two Generals). "Exactly-once" is about <b>effects</b>: at-least-once delivery plus <b>idempotent or transactional</b> processing.</p><ul><li>Kafka: the idempotent producer drops duplicate retries by producer id + sequence; transactions commit output records and consumer offsets atomically, read with <code>read_committed</code>. That covers Kafka-to-Kafka.</li><li>Any external effect (database write, email, payment) needs the consumer to dedup: a <code>processed_message</code> row in the same database transaction, or an idempotency key sent to the downstream API.</li></ul><p>This is the <b>end-to-end argument</b> (Saltzer, Reed, Clark 1984): only the endpoint can do it completely.</p>', lvl: 'core' },
    { q: 'Name the fallacies of distributed computing and one design consequence of each you have seen.', a: '<ul><li><b>Reliable network</b> → retries, idempotency, timeouts.</li><li><b>Zero latency</b> → batch, avoid chatty calls, put the leader near writers.</li><li><b>Infinite bandwidth</b> → snapshots and log compaction in Raft.</li><li><b>Secure network</b> → mutual TLS (mTLS) between peers, so both sides prove who they are.</li><li><b>Topology does not change</b> → membership changes (joint consensus), service discovery.</li><li><b>One administrator</b> → versioned configs, safe rollouts.</li><li><b>Transport cost is zero</b> → cross-zone traffic bills.</li><li><b>Homogeneous network</b> → mixed maximum packet sizes (MTUs), network address translation (NAT), different clocks.</li></ul><p>Attributed to L Peter Deutsch and colleagues at Sun (1994), with the eighth added by James Gosling around 1997.</p>', lvl: 'core' },
    { q: 'Design: leader election for a cron scheduler that must never run a job twice.', a: '<ul><li>Elect with an <b>etcd lease</b> (time to live (TTL) of ~10 s, refreshed every 3 s) or a Kubernetes Lease object.</li><li>Use the lock key\'s <b>revision as fencing token</b>; every job run inserts <code>(job_id, scheduled_at)</code> with the token into Postgres, with a unique key and a token check.</li><li>Leader steps down if it cannot refresh before TTL − margin, and checks lease validity before each run.</li><li>Jobs are <b>idempotent</b> by <code>(job_id, scheduled_at)</code>, so a duplicate attempt is a no-op even if fencing is bypassed.</li><li>Run 3 scheduler replicas across zones; failover ≈ TTL + election, well under a minute.</li></ul>', fu: 'What if etcd is unavailable? (No new leader: jobs pause. That is the consistency-over-availability (CP) choice. Document it.)', lvl: 'deep' },
    { q: 'Tell me about a time a coordination bug caused duplicate or lost work. What did you change?', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><p><b>Situation:</b> Our invoice batch ran on two instances with a Redis lock (time to live (TTL) of 30 s). After a Java virtual machine (JVM) upgrade, a 40 s garbage-collection (GC) pause let the second instance take the lock, and 1,200 customers got duplicate invoices.</p><p><b>Task:</b> As tech lead I owned the fix and the post-incident review.</p><p><b>Action:</b> I showed the timeline (lock expired mid-batch) and argued the lock was only an efficiency hint. We moved to an etcd lease with the <b>revision as fencing token</b>, added a unique <code>(customer_id, period)</code> constraint plus token check on the invoice table, and made sending emails consume from an outbox keyed by invoice id.</p><p><b>Result:</b> Zero duplicates in the next 18 months, including two forced failovers in game days; the pattern became our standard for any singleton job.</p>', lvl: 'core' },
    { q: 'How would you convince a team to run 3 etcd nodes across zones instead of 2 "for cost"?', a: '<p>Frame it as a failure the team will actually see. With <b>2 nodes</b>, majority is 2, so losing <b>either</b> node stops writes: availability is worse than one node. With 3 across 3 zones, majority is 2, one node or one zone can fail, and the third node costs a small virtual machine (VM).</p><p>Show the numbers: with 99.5% nodes, the 3-node quorum is up ~99.99%; the 2-node one ~99.0%. Write it in an architecture decision record (ADR) with the fault model and the failover test you will run.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Java + Postgres: reject writes from a zombie lock holder', lang: 'java',
      code: `// Spring Boot 3, Java 21, Postgres 15+
// CREATE TABLE fenced_resource (
//   id text PRIMARY KEY, fence_token bigint NOT NULL,
//   payload jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
public class FencedWriter {
  private final JdbcTemplate jdbc;
  public FencedWriter(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  /** token = lock revision from etcd/ZooKeeper; grows on every grant. */
  @Transactional
  public void write(String id, long token, String json) {
    int rows = jdbc.update("""
        INSERT INTO fenced_resource (id, fence_token, payload)
        VALUES (?, ?, ?::jsonb)
        ON CONFLICT (id) DO UPDATE
           SET fence_token = EXCLUDED.fence_token,
               payload     = EXCLUDED.payload,
               updated_at  = now()
         WHERE fenced_resource.fence_token <= EXCLUDED.fence_token
        """, id, token, json);
    if (rows == 0) {
      // a newer holder has written: we lost the lock while paused
      throw new StaleLockException(id, token);
    }
  }

  public static class StaleLockException extends RuntimeException {
    public StaleLockException(String id, long token) {
      super("fencing token " + token + " is stale for " + id);
    }
  }
}`,
      note: 'The check runs <b>inside the resource</b>, atomically with the write: Postgres serialises the upsert on the row, so a token-33 write after a token-34 write updates 0 rows. <code>&lt;=</code> lets the current holder write repeatedly.'
    },
    {
      title: 'Python: etcd lease lock that hands out a fencing token', lang: 'python',
      code: `# pip install etcd3  (python-etcd3, etcd v3 gRPC API)
import etcd3

client = etcd3.client(host="etcd", port=2379)
KEY = "/locks/invoice-batch"

def acquire(owner: str, ttl: int = 10):
    lease = client.lease(ttl)                      # expires unless refreshed
    ok, _ = client.transaction(
        compare=[client.transactions.create(KEY) == 0],   # key absent
        success=[client.transactions.put(KEY, owner, lease)],
        failure=[],
    )
    if not ok:
        lease.revoke()
        return None
    _, meta = client.get(KEY)
    token = meta.create_revision    # cluster-wide, strictly increasing
    return lease, token

def run_batch(owner: str) -> None:
    got = acquire(owner)
    if got is None:
        return                      # someone else is leader
    lease, token = got
    try:
        for chunk in range(10):
            lease.refresh()         # keep alive; a pause can still outlive it
            write_with_token(chunk, token)   # e.g. FencedWriter.write(...)
    finally:
        lease.revoke()              # release early; TTL is the safety net`,
      note: 'When the lease expires, etcd deletes the key, so the next <code>put</code> gets a larger <code>create_revision</code>. etcd\'s docs warn the lock alone is not mutual exclusion: the token check at the resource is what makes it safe. The python-etcd3 client is lightly maintained; in Java, jetcd\'s <code>Lock</code> client returns the lock key, whose revision serves the same purpose.'
    },
    {
      title: 'Postgres: idempotent consumer (at-least-once in, exactly-once effect)', lang: 'sql',
      code: `CREATE TABLE processed_message (
  consumer     text        NOT NULL,
  message_id   uuid        NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer, message_id)
);

-- Per message, in ONE transaction; ack the broker only after COMMIT.
-- $1 = message_id, $2 = amount_cents, $3 = account_id
BEGIN;
WITH claim AS (
  INSERT INTO processed_message (consumer, message_id)
  VALUES ('billing', $1)
  ON CONFLICT DO NOTHING          -- a redelivery inserts nothing
  RETURNING message_id
)
UPDATE account
   SET balance_cents = balance_cents - $2
 WHERE id = $3
   AND EXISTS (SELECT 1 FROM claim);  -- effect only on first delivery
COMMIT;

-- Housekeeping: keep rows longer than the broker's max redelivery window
DELETE FROM processed_message
 WHERE processed_at < now() - interval '14 days';`,
      note: 'If the consumer crashes after COMMIT but before acking, the broker redelivers; the insert conflicts, <code>claim</code> is empty and the update touches 0 rows. Concurrent duplicates block on the primary key until the first commits, then skip.'
    }
  ],

  related: ['cap-pacelc', 'consistency-models', 'reliability-math', 'sd:lock-manager', 'sd:distributed-sql', 'sd:kv-store', 'sd:message-queue']
});
