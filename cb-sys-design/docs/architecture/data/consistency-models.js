SD.register({
  slug: 'consistency-models',
  domain: 1,
  title: 'Consistency Models & Isolation',
  examples: 'Jepsen, Postgres SSI',
  tagline: 'A consistency model is a <b>contract about which histories are allowed</b>: what a read may return while other clients write. Stronger contracts forbid more anomalies, and cost <b>latency, aborts and retries</b>.',
  tldr: {
    problem: 'Two requests change the same data at the same moment. Or a read goes to a copy of the database that is a few hundred milliseconds behind. Without a clear rule you get <b>lost updates, double bookings and "my change vanished"</b>, and nobody can say whether the database or the code is wrong.',
    idea: 'Name the guarantee you need. For one value kept on several copies (replicas), from strongest to weakest: <b>linearizable</b> (behaves like one copy, every read sees the latest write) → <b>sequential</b> → <b>causal</b> → <b>session guarantees</b> (such as "you always see your own writes") → <b>eventual</b> (the copies agree some time later). For transactions (groups of statements that succeed or fail together), the <b>isolation level</b> runs from <b>serializable</b> (as if transactions ran one at a time) → <b>snapshot isolation / repeatable read</b> (each transaction sees one frozen picture of the data) → <b>read committed</b> (each statement sees the latest saved data). Each level is defined by the <b>anomalies</b> (wrong outcomes) it forbids (Berenson et al. 1995, Adya 1999).',
    insight: 'Postgres defaults to <b>Read Committed</b>, which allows lost updates and write skew. Its REPEATABLE READ is <b>snapshot isolation (SI)</b>. Its SERIALIZABLE is <b>serializable snapshot isolation (SSI)</b>: it cancels a transaction that would break the one-at-a-time illusion, with the SQL error code (SQLSTATE) <code>40001</code>, so you <b>must retry</b>. In an interview, name the anomaly, the level that stops it, and the cheaper targeted fix: a row lock (<code>FOR UPDATE</code>), a database constraint, or a version column.',
    numbers: [
      { v: 'READ COMMITTED', l: 'Postgres default isolation level; allows lost update, write skew and phantoms' },
      { v: '40001', l: 'the SQL error code (SQLSTATE) serialization_failure: Postgres docs say retry the whole transaction' },
      { v: '< 7%', l: 'throughput cost of serializable snapshot isolation (SSI) vs snapshot isolation on the benchmarks in Ports & Grittner (VLDB 2012)' }
    ]
  },

  intro: {
    what: 'A database serves many requests at the same time. A request usually runs a <b>transaction</b>: a group of statements that either all take effect (<b>commit</b>) or all are undone (<b>abort</b>). The database does not run transactions one after another, because that would be slow. It lets their steps <b>interleave</b>: a step of A, then a step of B, then A again.<br><br>Interleaving can produce a result that could never happen if the transactions ran one at a time. Such a wrong result is called an <b>anomaly</b>. The common ones have names. A <b>lost update</b>: two transactions read the same value and both write back, so one change disappears. A <b>write skew</b>: two transactions check the same rule, then change <i>different</i> rows, and together they break the rule. A <b>phantom</b>: a new row appears that would have changed a check another transaction already made.<br><br>An <b>isolation level</b> is a setting on a transaction that says which anomalies the database must prevent. Postgres has three that matter:<br>• <b>Read Committed</b> (the default): each statement sees the latest committed data. It allows all three anomalies above.<br>• <b>Repeatable Read</b>: the whole transaction reads from one <b>snapshot</b>, a frozen picture of the data taken when it starts. In Postgres this is <b>snapshot isolation (SI)</b>. It stops lost updates but allows write skew.<br>• <b>Serializable</b>: the result always equals <i>some</i> one-at-a-time order. No anomalies. Postgres does it with <b>serializable snapshot isolation (SSI)</b>: it watches what each transaction reads and writes, and aborts one when the pattern is dangerous.<br><br>A <b>consistency model</b> is the same kind of promise for data that is copied to several machines (<b>replicas</b>). The strongest is <b>linearizable</b>: the system behaves as if there were one copy, and every read returns the latest completed write. The weakest common one is <b>eventual</b>: the copies agree some time after writes stop, and a read before that may be old. In between sit <b>session guarantees</b> such as <b>read-your-writes</b>: you, at least, always see your own changes.<br><br>The main idea: <b>a stronger promise is never free.</b> To keep it the database must make someone <b>wait</b> (a lock), <b>abort and retry</b> (a serialization failure), or <b>read from a slower place</b> (the main copy instead of a nearby replica). So you do not pick "the strongest everywhere". You name the anomaly that would hurt, then pick the cheapest tool that prevents it.<br><br>This matters because the default is weak and the bugs are invisible in testing. Every statement is correct on its own. The error only appears when two requests overlap, which means under load, in production.',
    analogy: {
      icon: '📝',
      title: 'A shared whiteboard in an office',
      text: 'Everyone edits one whiteboard. The strictest rule is <b>one marker</b>: people queue, and everyone sees each change the moment it is made (linearizable, serializable). A looser rule lets people copy the board to their notebook and work from the copy (a <b>snapshot</b>), which is faster but two people can each erase a line based on an old copy. Photos of the board sent to other floors arrive late (<b>replicas</b>), so someone there may act on yesterday\'s plan. The analogy is loose in one way: a database can detect many conflicts after the fact and undo one transaction, which an office cannot.'
    },
    problem: 'A hospital rota has one rule: <b>at least one doctor must be on call</b>. Tonight two are on call, Alice and Bob. Two nurses open the rota at the same moment.<br><br>Nurse 1 counts the doctors on call and sees <b>2</b>, so she lets Alice go home. Nurse 2 counts at the same time, also sees <b>2</b>, and lets Bob go home. Each update changes a <b>different row</b> (Alice\'s row, Bob\'s row), so the database sees no conflict and saves both.<br><br>The rota now shows <b>0 doctors on call</b>. Every statement was correct. Each nurse checked the rule. Only the interleaving was wrong: if they had gone one after the other, the second nurse would have counted 1 and stopped. This is a write skew, and the Postgres default lets it happen. So the real questions are: <b>which interleavings must the database refuse, and what does refusing cost?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Read, decide in code, write',
        text: 'The app reads a value (<code>stock = 1</code>), decides in Java ("1 is more than 0, so sell"), and writes the result back (<code>stock = 0</code>). With one user at a time this is correct, so it passes every unit test. <b>This works until two requests arrive at the same moment.</b>',
        scene: {
          nodes: [
            { id: 'a', label: 'Request A', sub: 'stock check', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'Order service', sub: 'read → decide → write', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Postgres', sub: 'stock = 1', kind: 'store', at: [350, 0] }
          ],
          edges: [{ from: 'a', to: 'app' }, { from: 'app', to: 'db', bidi: true }],
          flow: ['a>app', 'app>db', 'db>app'],
          ok: ['db']
        }
      },
      {
        stage: 'breaks',
        title: 'Two requests overlap',
        text: 'Two requests read <b>stock = 1</b> at the same time. Both decide "in stock", and both write <b>stock = 0</b>. Under the default <b>Read Committed</b> level both commit with no error. <b>This is the problem: one item, two orders.</b> It is called a <b>lost update</b>, because the second write silently replaced the first instead of building on it.',
        scene: {
          nodes: [
            { id: 'a', label: 'Request A', sub: 'reads 1', kind: 'client', at: [70, 0] },
            { id: 'b', label: 'Request B', sub: 'reads 1', kind: 'client', at: [70, 220] },
            { id: 'app', label: 'Order service', sub: 'two threads', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Postgres', sub: 'READ COMMITTED', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'app', to: 'db', bidi: true }],
          flow: [['a>app', 'b>app'], 'app>db'],
          err: ['db'],
          badges: { db: ['sold twice', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Name the anomaly, then block it',
        text: 'Make the second request see the first one\'s result. Three ways: lock the row while deciding (<code>SELECT … FOR UPDATE</code>), check a <b>version</b> number when writing, or run the transaction as <b>SERIALIZABLE</b> and retry the one the database aborts. <b>This is the fix because</b> request B now reads <b>stock = 0</b> and reports "out of stock". Choose the lock when conflicts are common, the version check when they are rare, and SERIALIZABLE when the rule spans several rows.',
        scene: {
          nodes: [
            { id: 'a', label: 'Request A', sub: 'commits', kind: 'client', at: [70, 0] },
            { id: 'b', label: 'Request B', sub: 'retries', kind: 'client', at: [70, 220] },
            { id: 'app', label: 'Order service', sub: 'retry on 40001', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Postgres', sub: 'SERIALIZABLE', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'app', to: 'db', bidi: true }],
          flow: ['a>app', 'app>db', 'b>app', 'app>db'],
          ok: ['db', 'a'],
          warn: ['b'],
          badges: { db: ['1 sold ✓', 'ok'], b: ['out of stock', 'warn'] }
        }
      }
    ],
    usedBy: ['PostgreSQL (SSI since 9.1)', 'Google Spanner', 'CockroachDB', 'Amazon DynamoDB', 'MySQL InnoDB', 'Jepsen test suite'],
    whenToUse: [
      'Any read-modify-write on shared data (read a value, compute, write it back): balances, stock, seats, quotas, unique slots',
      'You add read replicas or caches and must say which reads may be stale (out of date) and by how much',
      'You review a design or incident and need a precise name for "it went wrong only under load"'
    ],
    whenNot: [
      'Single-writer data, append-only logs, or idempotent overwrites where the last value is always correct',
      'Choosing what replicas do during a network partition (see <a href="cap-pacelc.html">CAP &amp; PACELC</a>)',
      'Making nodes agree on a leader or an order of commands (see <a href="consensus-theory.html">Consensus &amp; Impossibility Results</a>)'
    ],
    glossary: [
      { term: 'Transaction', def: 'A group of statements that the database treats as one unit: all of them take effect (commit) or none do (abort / rollback).' },
      { term: 'Anomaly', def: 'A wrong result that can only happen because two transactions overlapped. It could not happen if they ran one after the other.' },
      { term: 'Isolation level', def: 'A setting on a transaction that says which anomalies the database must prevent. Stronger levels prevent more and cost more waiting or retries.' },
      { term: 'Read Committed (RC)', def: 'The Postgres default level. Each statement sees the latest committed data. Allows lost update, write skew and phantoms.' },
      { term: 'Snapshot isolation (SI)', def: 'Each transaction reads from a snapshot taken at its start; of two concurrent writers to the same row, the first committer wins. Postgres calls this level REPEATABLE READ (RR).' },
      { term: 'Serializable', def: 'The result of running transactions together equals some one-at-a-time order of them; that order need not match real time.' },
      { term: 'Serializable snapshot isolation (SSI)', def: 'How Postgres implements SERIALIZABLE: snapshot isolation plus tracking of who read what. It aborts one transaction when the pattern could break the one-at-a-time result.' },
      { term: 'Linearizable', def: 'Every operation seems to take effect at one instant between its start and its end, as if on a single copy (Herlihy & Wing, 1990).' },
      { term: 'Lost update', def: 'Two transactions read the same value and both write back a result, so one change silently disappears.' },
      { term: 'Write skew', def: 'Two transactions read an overlapping set, then write different rows, together breaking a rule that each one checked.' },
      { term: 'Phantom', def: 'A row that matches a search appears or disappears because another transaction inserted or deleted it.' },
      { term: 'Row lock / FOR UPDATE', def: 'A lock on one row. <code>SELECT … FOR UPDATE</code> takes it at read time, so other transactions that want the same row wait until you commit. This is pessimistic locking.' },
      { term: 'Optimistic locking (version column)', def: 'No lock is taken. Each row has a version number, and the write says "only if the version is still the one I read". If someone else changed the row, zero rows are updated and you retry.' },
      { term: 'Atomic update', def: 'One statement that reads and writes in a single step, such as <code>UPDATE … SET stock = stock - 1 WHERE stock &gt; 0</code>. No other transaction can slip in between.' },
      { term: '40001 / 40P01', def: 'Postgres error codes (SQLSTATE). 40001 = serialization failure: the database aborted your transaction to keep its promise. 40P01 = deadlock: two transactions each waited for a lock the other held. Both mean "retry the whole transaction".' },
      { term: 'Replica and replica lag', def: 'A replica is a copy of the database that receives changes from the main copy (the primary). Lag is how far behind it is, usually milliseconds to seconds.' },
      { term: 'Read-your-writes', def: 'A session guarantee: after you write, your own later reads show that write (Terry et al., 1994).' },
      { term: 'MVCC', def: 'Multi-version concurrency control: the database keeps old row versions so readers do not block writers.' },
      { term: 'WAL and LSN', def: 'The write-ahead log (WAL) is the ordered list of changes that the primary writes first and replicas replay. A log sequence number (LSN) is a position in that log, so it tells you how far a replica has caught up.' },
      { term: 'Hot row', def: 'A row that very many transactions want to change at the same time, such as the stock count in a flash sale.' },
      { term: 'Goodput', def: 'Useful throughput: transactions per second that actually commit, not counting the ones that abort and are retried.' }
    ]
  },

  requirements: {
    functional: [
      'State the <b>model per operation</b>: which reads may be stale, which writes must be serializable, which can be eventual',
      'Define levels by <b>anomalies forbidden</b> (dirty read, lost update, write skew, phantom), not by vendor names',
      'Every <b>read-modify-write</b> on shared data uses a lock, a version check, an atomic SQL update or SERIALIZABLE',
      'Treat <code>40001</code> and deadlocks as <b>normal outcomes</b>: retry the whole transaction, with a bounded budget',
      'Push invariants (rules that must always hold) into the database where possible: <b>unique and exclusion constraints, CHECK constraints</b>',
      'Route reads deliberately: <b>primary</b> for read-your-writes, replicas with a stated <b>staleness bound</b> (a limit on how old the data may be) otherwise'
    ],
    nonFunctional: [
      'Money and stock: <b>zero</b> lost updates or double bookings, verified by concurrency tests',
      'Serialization retries <b>&lt; 1%</b> of transactions at peak load (<em>rule of thumb</em>; alert above it)',
      'Retry budget: at most <b>3 attempts</b> with jittered backoff (a short random wait that grows each time), then a clean error',
      'Replica staleness under 1 s for 99% of reads (written <b>p99 &lt; 1 s</b>; p99 is the 99th percentile), with read-your-writes for the writer\'s own session',
      'Lock waits <b>p99 &lt; 50 ms</b> on hot rows; transactions short, no network calls inside them',
      'Isolation level and routing <b>documented per endpoint</b> and checked in code review'
    ],
    outOfScope: [
      '<b>"We use transactions, so we are safe"</b>: Read Committed transactions still lose updates',
      '<b>Assuming REPEATABLE READ means the same everywhere</b>: Postgres is snapshot isolation, MySQL InnoDB differs, and the SQL standard (ANSI SQL, from the American National Standards Institute (ANSI)) describes a lock-based level',
      '<b>SERIALIZABLE without a retry loop</b>: the first busy day turns 40001 errors into user-facing 500s',
      '<b>Check-then-insert for uniqueness</b> instead of a unique or exclusion constraint',
      '<b>Reading from a replica right after a write</b> in the same user flow'
    ]
  },

  calculator: {
    intro: 'This models two separate risks for a busy database. <b>Risk 1, stale reads:</b> a user saves something, then reads it back from a replica that has not received the change yet. It depends on the <b>replica lag</b> (how far behind the copy is) and on how soon the user reads again. <b>Risk 2, conflicts:</b> two transactions touch the same row at the same time, so one must abort and retry. It depends on how many transactions run at once and how many <b>hot rows</b> they fight over. Look at the conflict chance: under 1% is cheap, above 10% is a hot spot. Try lowering "hot rows" from 1,000 to 10 and watch the retries explode.',
    inputs: [
      { id: 'lag', label: 'Replica lag (typical)', help: 'How far behind the read copy is, in the typical (median) case. Lower is better.', min: 1, max: 5000, value: 200, unit: 'ms', log: true },
      { id: 'gap', label: 'Average time from a user\'s write to their next read', help: 'For example, save a profile and the page reloads 1.5 s later. A shorter gap means the replica has less time to catch up.', min: 50, max: 60000, value: 1500, unit: 'ms', log: true },
      { id: 'rep', label: 'Share of reads sent to replicas', help: 'The rest go to the primary, which is always up to date. More replica reads means less load on the primary and more stale reads.', min: 0, max: 100, value: 80, unit: '%' },
      { id: 'tps', label: 'Transactions per second on the busy rows', help: 'How many transactions per second touch the contended data.', min: 1, max: 20000, value: 500, log: true },
      { id: 'dur', label: 'How long one transaction runs', help: 'From BEGIN to COMMIT. Shorter transactions overlap with fewer others, so they conflict less.', min: 1, max: 2000, value: 20, unit: 'ms', log: true },
      { id: 'hot', label: 'Number of hot rows they compete for', help: 'The rows these transactions update. Fewer rows means more transactions hit the same one. 1 is a single stock counter.', min: 1, max: 100000, value: 1000, log: true }
    ],
    outputs: [
      { label: 'Chance a user does not see their own write', help: 'Chance that the follow-up read lands on a replica that is still behind (a read-your-writes violation). Lower is better.', fmt: 'pct', f: (v) => (v.rep / 100) * (1 - Math.exp(-v.lag / v.gap)) * 100 },
      { label: 'Transactions running at the same moment', help: 'Rate times duration (Little\'s law). The more that overlap, the more can collide.', fmt: 'raw', f: (v) => (v.tps * v.dur / 1000).toFixed(1) },
      { label: 'Chance a transaction conflicts and aborts', help: 'Chance that another running transaction touches the same row, so one is aborted under snapshot isolation or SERIALIZABLE. Lower is better.', fmt: 'pct', f: (v) => { const k = v.tps * v.dur / 1000; return (1 - Math.exp(-2 * k / v.hot)) * 100; } },
      { label: 'Average attempts per transaction', help: '1.000× means almost no retries. 2× means every transaction runs twice on average, doubling the database work.', fmt: 'raw', f: (v) => { const k = v.tps * v.dur / 1000, p = Math.min(0.99, 1 - Math.exp(-2 * k / v.hot)); return (1 / (1 - p)).toFixed(3) + '×'; } },
      { label: 'Retries per second', help: 'Extra transactions the database runs only because of aborts. Lower is better.', fmt: 'raw', f: (v) => { const k = v.tps * v.dur / 1000, p = Math.min(0.99, 1 - Math.exp(-2 * k / v.hot)); return SD.fmt.num(Math.round(v.tps * p / (1 - p))) + ' /s'; } },
      { label: 'Verdict', help: 'Whether running these transactions as SERIALIZABLE is affordable, and what to do if not.', fmt: 'raw', f: (v) => { const k = v.tps * v.dur / 1000, p = 1 - Math.exp(-2 * k / v.hot); return p < 0.01 ? 'SERIALIZABLE is cheap here' : p < 0.1 ? 'SERIALIZABLE fine with a retry loop' : 'Hot spot: shorten transactions or use FOR UPDATE / atomic SQL'; } }
    ],
    note: '<b>How the numbers are worked out.</b> Stale reads: the follow-up read goes to a replica with the share you set, and it arrives before the replica has caught up with probability <code>1 − e^(−lag/gap)</code> (an <em>estimate</em> that assumes the gaps vary randomly). Conflicts: each transaction touches one hot row picked at random and overlaps with <code>k = rate × duration</code> others, so the chance is about <code>1 − e^(−2k/rows)</code>. This is a <em>rule-of-thumb</em> upper bound for two writers on one row. Real numbers can be worse: SERIALIZABLE in Postgres also aborts on some read-write patterns that were in fact harmless (false positives), and a few very popular keys concentrate the load. Measure with <code>pg_stat_database.xact_rollback</code> and your own retry counter. <b>What to notice:</b> the isolation level is rarely the expensive part. The cost comes from many transactions wanting the same few rows, and shortening the transaction or spreading the rows cuts it directly.'
  },

  api: [
    { m: 'ADR', p: 'ADR-021: isolation and routing per use case', d: 'An architecture decision record (ADR) is a short note that records one design decision and why. This one says: default <b>READ COMMITTED</b> + atomic SQL; <b>SERIALIZABLE + retry</b> for booking and transfers; replica reads only for catalog and reports, with a 1 s staleness bound. It lists the anomaly each choice prevents.' },
    { m: 'SQL', p: 'Constraints that encode invariants', d: '<code>UNIQUE (seat_id, show_id)</code>, <code>EXCLUDE USING gist (room WITH =, during WITH &amp;&amp;)</code>, <code>CHECK (balance &gt;= 0)</code>. A constraint is a rule the database itself checks on every write, at every isolation level. It is the cheapest way to make a rule safe.' },
    { m: 'POLICY', p: 'Retry contract', d: 'Retry on <code>40001</code> (serialization failure) and <code>40P01</code> (deadlock) only, whole transaction, max 3 attempts, exponential backoff with jitter, idempotency key on the request (so a repeated request is not applied twice). Never retry inside the transaction.' },
    { m: 'HTTP', p: 'PUT /orders/{id} + If-Match', d: 'Optimistic locking at the API: the client sends back the <code>ETag</code> (a tag that identifies the row version it read). If the row has changed since, the server returns <b>412 Precondition Failed</b> instead of overwriting.' },
    { m: 'DOC', p: 'Read-routing matrix', d: 'For each endpoint: primary, replica, or "primary for N s after this session wrote" (read-your-writes). Names the <b>session guarantee</b> each route provides.' },
    { m: 'SLO', p: 'Contention SLO', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here: serialization failures &lt; 1% of transactions; lock wait p99 &lt; 50 ms; replica <code>replay_lag</code> p99 &lt; 1 s.' }
  ],

  dataModel: [
    { name: 'doctors (write-skew demo)', store: 'Postgres', fields: [['id', 'bigint', 'pk'], ['shift_id', 'bigint', 'idx'], ['name', 'text'], ['on_call', 'boolean']], note: 'Invariant: at least one doctor per shift has <code>on_call = true</code>. No single row encodes it, so row locks on the updated row do not protect it.' },
    { name: 'account (optimistic)', store: 'Postgres via JPA', fields: [['id', 'bigint', 'pk'], ['balance_cents', 'bigint'], ['version', 'bigint'], ['updated_at', 'timestamptz']], note: '<code>UPDATE … SET balance_cents = ?, version = version + 1 WHERE id = ? AND version = ?</code>. Zero rows updated means someone else won: reload and retry.' },
    { name: 'booking (phantom-safe)', store: 'Postgres', fields: [['id', 'bigint', 'pk'], ['room_id', 'bigint', 'idx'], ['during', 'tstzrange', 'idx'], ['user_id', 'bigint']], note: 'An <code>EXCLUDE USING gist</code> constraint rejects overlapping ranges even when both inserts run concurrently under Read Committed.' },
    { name: 'session_write_marker', store: 'Redis / cookie', fields: [['session_id', 'text', 'pk'], ['last_commit_lsn', 'pg_lsn'], ['expires_at', 'timestamp']], note: 'Read-your-writes on replicas: route to a replica only if its <code>pg_last_wal_replay_lsn()</code> ≥ the session\'s last commit LSN.' }
  ],

  architecture: {
    title: 'Two clients, one primary, an async replica, and the isolation machinery',
    nodes: [
      { id: 'cliA', label: 'Client A', sub: 'nurse 1 / buyer 1', kind: 'client', wide: [150, 0], tall: [70, 0], tip: 'One concurrent request. Its operations interleave with Client B\'s.' },
      { id: 'cliB', label: 'Client B', sub: 'nurse 2 / buyer 2', kind: 'client', wide: [450, 0], tall: [350, 0], tip: 'The other concurrent request.' },
      { id: 'iso', label: 'Isolation policy', sub: 'per transaction', kind: 'policy', wide: [800, 0], tall: [210, 0], tip: 'The isolation level: Read Committed, Repeatable Read (snapshot isolation) or Serializable. Chosen per transaction with SET TRANSACTION ISOLATION LEVEL, or @Transactional(isolation = ...) in Spring.' },
      { id: 'app', label: 'Order service', sub: '@Transactional', kind: 'service', wide: [300, 125], tall: [210, 105], tip: 'Opens the transaction, runs read → decide → write, commits. The bug usually lives here, in the decide step.' },
      { id: 'router', label: 'Read router', sub: 'primary or replica', kind: 'edge', wide: [600, 125], tall: [350, 105], tip: 'Sends writes and fresh reads to the primary, other reads to replicas. Read-your-writes needs a rule here.' },
      { id: 'retry', label: 'Retry loop', sub: 'on error 40001 / 40P01', kind: 'compute', wide: [150, 250], tall: [70, 105], tip: 'Re-runs the whole transaction after a serialization failure or deadlock, with backoff and a small budget.' },
      { id: 'primary', label: 'Postgres primary', sub: 'row versions · row locks', kind: 'store', wide: [450, 250], tall: [210, 210], tip: 'The main copy. Serves all writes. Each transaction reads a snapshot; two writers to the same row cannot run together: the second waits for the first one\'s row lock.' },
      { id: 'replica', label: 'Read replica', sub: 'async · lag ~ms–s', kind: 'store', wide: [800, 250], tall: [350, 210], tip: 'A copy that replays the primary\'s write-ahead log (WAL) a little later. Reads here can be stale (out of date). It accepts no writes.' },
      { id: 'mvcc', label: 'Row versions', sub: 'snapshots (MVCC)', kind: 'cache', wide: [300, 375], tall: [70, 210], tip: 'Multi-version concurrency control (MVCC): the database keeps old versions of each row, so a reader can see the data as it was at its snapshot. Read Committed takes a new snapshot per statement; Repeatable Read and Serializable keep one snapshot for the whole transaction.' },
      { id: 'ssi', label: 'Serializable check', sub: 'tracks reads and writes', kind: 'compute', wide: [600, 375], tall: [210, 315], tip: 'Only at SERIALIZABLE. This is serializable snapshot isolation (SSI): Postgres records what each transaction read (it calls these records SIREAD locks; they block nobody). When one transaction reads data that another changes, and the pattern could break the one-at-a-time result, it aborts one of them.' }
    ],
    edges: [
      { from: 'cliA', to: 'app' },
      { from: 'cliB', to: 'app' },
      { from: 'iso', to: 'app', dashed: true },
      { from: 'app', to: 'router', bidi: true },
      { from: 'app', to: 'retry', bidi: true },
      { from: 'router', to: 'primary', bidi: true },
      { from: 'router', to: 'replica', bidi: true },
      { from: 'primary', to: 'replica', label: 'changes, later' },
      { from: 'primary', to: 'mvcc', bidi: true },
      { from: 'primary', to: 'ssi', bidi: true }
    ]
  },

  scenarios: [
    {
      id: 'lost', title: 'Two buyers, one item: the lost update', tone: 'err',
      steps: [
        { text: 'One item is left: <code>stock = 1</code>. Both clients buy it at the same moment. Each transaction runs <code>SELECT stock FROM item WHERE id = 7</code> and reads <b>1</b>. The isolation level is the Postgres default, <b>Read Committed</b>.', flow: [['cliA>app', 'cliB>app'], 'app>router', 'router>primary', 'primary>mvcc'], badges: { primary: 'stock = 1' } },
        { text: 'Each decides in Java: <code>1 &gt; 0</code>, so sell. A writes <code>stock = 0</code> and takes the <b>row lock</b>: until A commits, nobody else may change this row.', flow: ['app>router', 'router>primary'], badges: { primary: ['A locks row', 'info'] } },
        { text: 'B\'s <code>UPDATE … SET stock = 0</code> <b>waits</b> for A\'s row lock. A commits. Read Committed then lets B continue, and B writes the <b>0 it computed earlier</b> from the old value 1. B never looks at the row again.', status: 'problem', flow: ['router>primary'], warn: ['primary'], badges: { primary: ['B waited, then wrote', 'warn'] }, tone: 'warn' },
        { text: 'Both commit: <b>two orders, one item</b>. No error was raised, because Read Committed does not forbid lost updates. <b>This is wrong</b>, and nothing in the logs shows it.', status: 'wrong', nodes: ['cliA', 'cliB', 'primary'], err: ['primary'], badges: { primary: ['sold twice', 'err'] }, tone: 'err' },
        { text: 'Four fixes, each makes B see A\'s result. (1) One atomic statement: <code>UPDATE … SET stock = stock - 1 WHERE stock &gt; 0</code>. (2) Lock at read time: <code>SELECT … FOR UPDATE</code>. (3) A <b>version column</b> checked on write. (4) REPEATABLE READ, where B is aborted with error <code>40001</code> and retried.', status: 'fix', nodes: ['iso', 'app'], ok: ['app'], badges: { iso: ['pick one', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose the atomic statement</b> whenever the change fits in one SQL statement: it is the cheapest and never aborts. <b>Choose the lock or the version column</b> when Java code must decide between the read and the write. <b>Never</b> leave "read, decide, write" unprotected on shared data.', status: 'choose', nodes: ['iso'], badges: { iso: ['atomic SQL first', 'info'] } }
      ]
    },
    {
      id: 'skew', title: 'Two nurses, two rows: write skew', tone: 'warn',
      steps: [
        { text: 'The rota rule: at least one doctor on call. Alice and Bob are on call. Nurses A and B both run <code>SELECT count(*) … WHERE on_call</code> and see <b>2</b>.', flow: [['cliA>app', 'cliB>app'], 'app>router', 'router>primary'], badges: { primary: 'on call = 2' } },
        { text: 'A sets <b>Alice</b> off call. B sets <b>Bob</b> off call. These are <b>different rows</b>, so neither waits for the other\'s row lock, and the "first committer wins" rule of snapshot isolation does not apply.', status: 'problem', flow: ['router>primary', 'primary>mvcc'], badges: { mvcc: 'two new versions' } },
        { text: 'Under <b>REPEATABLE READ</b> (snapshot isolation in Postgres) both commit. Nobody is on call. <b>This is wrong.</b> It is called <b>write skew</b> (listed as anomaly "A5B" in Berenson et al.). Each transaction was correct on its own snapshot.', status: 'wrong', nodes: ['primary'], err: ['primary'], badges: { primary: ['on call = 0', 'err'] }, tone: 'err' },
        { text: 'Now run both as <b>SERIALIZABLE</b>. Postgres tracks what each transaction read. It notices that A read a row B then changed (Bob), and B read a row A then changed (Alice). Each depends on the other: a <b>cycle of read-write dependencies</b>. No one-at-a-time order could give this result.', status: 'fix', flow: ['primary>ssi', 'ssi>primary'], warn: ['ssi'], badges: { ssi: ['A ⇄ B read-write', 'warn'] }, tone: 'warn' },
        { text: 'A commits first. B\'s COMMIT fails with <code>40001 could not serialize access</code>. The retry loop runs B again from the start. B now counts <b>1</b> on call and refuses to send Bob home. <b>This is correct.</b>', status: 'correct', flow: ['primary>app', 'app>retry', 'retry>app', 'app>router', 'router>primary'], ok: ['retry', 'primary'], badges: { retry: ['retry 1 ✓', 'ok'], primary: ['on call = 1', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose SERIALIZABLE with a retry loop</b> when a rule spans several rows and few transactions compete. <b>Choose a lock on a shared parent row</b> (the shift) when you must stay on Read Committed. Row locks on the rows you update are <b>not enough</b>: the two nurses updated different rows.', status: 'choose', nodes: ['iso', 'ssi'], badges: { iso: ['SERIALIZABLE + retry', 'info'] } }
      ]
    },
    {
      id: 'stale', title: 'Old data from a replica: "my change vanished"', tone: 'warn',
      steps: [
        { text: 'Client A renames its profile from Ann to Anna. The write commits on the <b>primary</b>, the main copy that takes all writes.', status: 'correct', flow: ['cliA>app', 'app>router', 'router>primary'], ok: ['primary'], badges: { primary: ['name = Anna', 'ok'] } },
        { text: 'The page reloads. The router sends this read to the <b>replica</b>, a copy that receives changes a little later. The replica has not yet replayed that change from the primary\'s write-ahead log (WAL), so it answers with the old name.', status: 'problem', flow: ['app>router', 'router>replica'], warn: ['replica'], badges: { replica: ['name = Ann (old)', 'warn'] }, tone: 'warn' },
        { text: 'The user sees the old name and edits again. <b>This is wrong for the person who just saved.</b> A stronger isolation level would <b>not</b> help: the transaction was fine. What is missing is a replication guarantee called <b>read-your-writes</b>.', status: 'wrong', nodes: ['iso', 'replica'], err: ['cliA'], badges: { cliA: ['"my change vanished"', 'err'] }, tone: 'err' },
        { text: 'The fix is in the router. Either send this session to the primary for a few seconds after it writes, or remember the write\'s position in the log (its log sequence number, LSN) and use a replica only once it has replayed past that position.', status: 'fix', flow: ['primary>replica', 'app>router', 'router>primary'], ok: ['router', 'cliA'], badges: { router: ['sticky to primary', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose replica reads</b> for pages where data a second old is harmless: catalogue, search, reports, other people\'s profiles. <b>Choose the primary (or the wait-for-replica rule)</b> for anything a user reads right after they changed it.', status: 'choose', nodes: ['router'], badges: { router: ['route per read', 'info'] } }
      ]
    },
    {
      id: 'pess', title: 'Lock first, or check at the end?', tone: 'info',
      steps: [
        { text: '<b>Pessimistic locking</b> assumes a conflict will happen. <code>SELECT … FOR UPDATE</code> locks the row at read time. B\'s locking read <b>waits</b> until A commits, then sees A\'s new value. The lost update cannot happen.', status: 'correct', flow: ['cliA>app', 'app>router', 'router>primary', 'cliB>app'], badges: { primary: ['B waits on lock', 'info'] } },
        { text: 'The cost: everyone queues for the lock, so waits grow under load. And if two transactions lock the same rows in a different order, each waits for the other forever. This is a <b>deadlock</b>; Postgres detects it and aborts one with error <code>40P01</code>.', status: 'tradeoff', nodes: ['primary'], warn: ['primary'], badges: { primary: ['lock waits', 'warn'] } },
        { text: '<b>Optimistic locking</b> assumes a conflict is unlikely. Read without locks, then write with <code>UPDATE … WHERE id = ? AND version = 4</code>. If 0 rows change, someone else got there first. The Java Persistence API (JPA) throws <code>OptimisticLockException</code>, and you reload and retry.', status: 'correct', flow: ['app>router', 'router>primary', 'primary>app', 'app>retry'], badges: { retry: 'reload + retry' } },
        { text: 'The cost: the loser\'s work is thrown away and done again. With many conflicts, most attempts are wasted.', status: 'tradeoff', nodes: ['app', 'retry'], warn: ['retry'], badges: { retry: ['wasted work', 'warn'] } },
        { text: '<b>Choose pessimistic</b> (<code>FOR UPDATE</code>) when conflicts are <b>frequent</b> and the transaction is short. <b>Choose optimistic</b> (version column, or HTTP <code>If-Match</code>) when conflicts are <b>rare</b>, or when a person thinks between the read and the write. <b>Never</b> hold a database lock while a user is looking at a form.', status: 'choose', nodes: ['app', 'retry'], ok: ['app', 'retry'], badges: { app: ['no lock across think time', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'hot', title: 'Flash sale: the strongest level on one busy row', tone: 'warn',
      steps: [
        { text: 'A flash sale. 2,000 transactions per second all touch the same <b>stock row</b>, and each runs about 20 ms. So about 40 are running at any moment, all wanting one row. Such a row is called a <b>hot row</b>.', status: 'problem', flow: [['cliA>app', 'cliB>app'], 'app>router', 'router>primary'], warn: ['primary'], badges: { primary: ['~40 at once', 'warn'] }, tone: 'warn' },
        { text: 'At SERIALIZABLE nearly every pair conflicts. Most transactions abort with <code>40001</code>. Each retry adds more load, which causes more aborts. This is a <b>retry storm</b>, and the number of transactions that actually commit (the goodput) falls. <b>The data stays correct, but the service is too slow to use.</b>', status: 'wrong', flow: ['primary>app', 'app>retry', 'retry>app', 'app>router', 'router>primary'], err: ['retry', 'primary'], badges: { retry: ['retry storm', 'err'] }, tone: 'err' },
        { text: 'Fix the way the row is accessed, not the level. One atomic statement, <code>UPDATE … WHERE stock &gt; 0 RETURNING</code>, makes the transactions queue briefly on the row lock. Each takes its turn, sees the latest stock, and none aborts.', status: 'fix', flow: ['app>router', 'router>primary'], ok: ['primary'], badges: { primary: ['1 statement, no retry', 'ok'] } },
        { text: 'If one row is still too busy, split the stock into <b>N buckets</b> (several rows that each hold part of the stock), or take reservations through a queue.', status: 'fix', nodes: ['primary'], ok: ['primary'], badges: { primary: ['N stock buckets', 'ok'] } },
        { text: '<b>Choose atomic SQL on Read Committed</b> for hot single-row counters. <b>Keep SERIALIZABLE</b> for rules that span several rows on data with little contention. One service normally uses both.', status: 'choose', nodes: ['iso', 'primary'], ok: ['iso'], badges: { iso: ['level per use case', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Start from the default, <b>Read Committed</b>, and ask of every write: <b>does it read a value, decide, and write back?</b> If yes, it needs one of the protections below. If no (a plain insert, or an overwrite where the last value is always right), the default is enough.', status: 'choose', nodes: ['iso'], badges: { iso: ['per transaction', 'info'] } },
        { text: '<b>The change fits one statement</b> (decrement stock, add to a balance): choose an <b>atomic UPDATE</b> with a <code>WHERE</code> condition, or a <b>constraint</b> (unique, exclusion, CHECK). Cheapest, no retries, works at every level.', status: 'correct', flow: ['cliA>app', 'app>router', 'router>primary'], ok: ['primary'], badges: { primary: ['atomic SQL / constraint', 'ok'] }, tone: 'ok' },
        { text: '<b>Code must decide between read and write, on one row</b>: choose <code>SELECT … FOR UPDATE</code> when conflicts are frequent, a <b>version column</b> when they are rare or a user thinks in between.', status: 'correct', nodes: ['app', 'retry', 'primary'], ok: ['app'], badges: { app: ['lock or version', 'ok'] }, tone: 'ok' },
        { text: '<b>The rule spans several rows</b> ("at least one on call", "total of two accounts stays positive"): choose <b>SERIALIZABLE with a retry loop</b>, as long as contention is low. On a hot row, go back to atomic SQL.', status: 'correct', flow: ['primary>ssi', 'primary>app', 'app>retry'], ok: ['ssi', 'retry'], badges: { ssi: ['SERIALIZABLE', 'ok'], retry: ['retry on 40001', 'ok'] }, tone: 'ok' },
        { text: '<b>Reads</b> are a separate choice. Read from a <b>replica</b> when slightly old data is harmless. Read from the <b>primary</b> right after the same user wrote.', status: 'correct', flow: ['app>router', 'router>replica'], ok: ['router'], badges: { router: ['fresh read → primary', 'ok'], replica: ['browse, reports', 'info'] }, tone: 'ok' },
        { text: '<b>Never</b>: "we use transactions, so we are safe"; SERIALIZABLE without a retry loop; check-then-insert for uniqueness in place of a constraint; a stronger isolation level to cure a stale replica read.', status: 'wrong', nodes: ['iso', 'replica'], err: ['iso'], badges: { iso: ['name the anomaly', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are configuring a booking service on Postgres with one replica that receives changes a moment late. Pick one option in each row: the isolation level, how the code does "read, decide, write", where reads go, and how many requests compete for the same rows. Then read the meters and the verdict. A green bar is good and a red bar is bad. The numbers are <em>illustrative</em>, derived from the mechanisms on this page, not measured.',
    diagram: null,
    meterHelp: {
      'Lost-update risk': 'Can two requests read the same value and both write back, so one change disappears (for example, the last item sold twice)? "Prevented" is best.',
      'Write-skew / phantom risk': 'Can two requests each check a rule, change different rows, and break the rule together (for example, nobody left on call, or a room booked twice)? "Prevented" is best.',
      'Stale-read risk': 'Can a read return old data, in particular can a user fail to see their own change? "None" is best.',
      'Abort / retry rate': 'Share of transactions the database cancels so that they must run again. Lower is better; above 20% the service spends most of its time redoing work.',
      'Typical latency (incl. retries)': 'Time for a typical (median) transaction, counting the time spent on attempts that were aborted and on waiting for locks. Lower is better.',
      'Useful throughput (goodput)': 'Transactions per second that actually commit. Higher is better.'
    },
    controls: [
      { id: 'iso', label: 'Isolation level', hint: 'How much the database protects a transaction from others that run at the same time.', type: 'seg', value: 'rc', options: [
        { v: 'rc', l: 'READ COMMITTED', hint: 'The Postgres default. Each statement sees the latest committed data. Never aborts for conflicts, but allows lost updates and write skew unless the code protects itself.' }, { v: 'rr', l: 'REPEATABLE READ (snapshot)', hint: 'The transaction reads one frozen snapshot. Two writers to the same row: the second is aborted (40001). Stops lost updates, still allows write skew.' }, { v: 'ser', l: 'SERIALIZABLE', hint: 'The result always equals some one-at-a-time order. Stops every anomaly. Costs a few percent and aborts (40001) that you must retry.' }] },
      { id: 'rmw', label: 'How the code reads, decides and writes', hint: 'The pattern used when new data depends on old data, such as "if stock is above 0, sell one".', type: 'seg', value: 'naive', options: [
        { v: 'naive', l: 'Read, decide, write', hint: 'A SELECT, then Java logic, then an UPDATE, with no protection. Simple, and unsafe when two requests overlap.' }, { v: 'lock', l: 'SELECT … FOR UPDATE', hint: 'Lock the row when reading it (pessimistic). Others wait their turn. Safe for one row; slow when many requests queue for it.' }, { v: 'opt', l: '@Version (optimistic)', hint: 'No lock. The write succeeds only if the row version is unchanged; otherwise retry. Cheap when conflicts are rare, wasteful when they are common.' }, { v: 'atomic', l: 'Atomic SQL + constraint', hint: 'One statement does the check and the change, and a database constraint guards the rule. Fastest and safest when the logic fits in SQL.' }] },
      { id: 'route', label: 'Where reads go', hint: 'The primary is always up to date. A replica takes load off it but is a moment behind.', type: 'seg', value: 'primary', options: [
        { v: 'primary', l: 'All reads on primary', hint: 'Every read is current. The primary carries all the load, so total capacity is lower.' }, { v: 'replica', l: 'Reads on replica', hint: 'Reads are spread out and cheap, but can be old. A user may not see what they just saved.' }, { v: 'ryw', l: 'Replica + read-your-writes', hint: 'Reads use the replica, except that a user who just wrote is sent to the primary for a short time. Other users may still see data up to about 1 s old.' }] },
      { id: 'cont', label: 'How many requests compete for the same rows', hint: 'Contention: the chance that two transactions want the same row at the same time.', type: 'seg', value: 'low', options: [
        { v: 'low', l: 'Low (many rows)', hint: 'Requests are spread over many rows, such as different users\' accounts. Conflicts are rare (about 1%).' }, { v: 'high', l: 'Hot rows (flash sale)', hint: 'Most requests want the same few rows, such as one stock counter. Conflicts are the normal case.' }] }
    ],
    evaluate(s) {
      const hot = s.cont === 'high';
      const isoRank = { rc: 0, rr: 1, ser: 2 }[s.iso];
      // lost update risk
      let lu, luS;
      if (s.rmw === 'atomic' || s.rmw === 'lock' || s.rmw === 'opt') { lu = 'prevented by ' + { atomic: 'atomic SQL', lock: 'row lock', opt: 'version check' }[s.rmw]; luS = 0.95; }
      else if (isoRank >= 1) { lu = 'prevented: second writer aborted (40001)'; luS = 0.9; }
      else { lu = hot ? 'high: concurrent writers overwrite each other' : 'possible when two requests overlap'; luS = hot ? 0.05 : 0.3; }
      // write skew / phantom risk (multi-row invariants)
      let ws, wsS;
      if (s.iso === 'ser') { ws = 'prevented by SERIALIZABLE'; wsS = 0.95; }
      else if (s.rmw === 'atomic') { ws = 'prevented only where a constraint encodes the rule'; wsS = 0.7; }
      else if (s.rmw === 'lock') { ws = 'existing rows locked; new rows (phantoms) still possible'; wsS = 0.5; }
      else { ws = 'possible: ' + (s.iso === 'rr' ? 'snapshot isolation allows write skew' : 'Read Committed allows it'); wsS = 0.2; }
      // staleness
      const stale = s.route === 'primary' ? ['none: one copy', 0.95] : s.route === 'ryw' ? ['others may lag ≤ 1 s; your own writes visible', 0.75] : ['your own write may be missing', 0.2];
      // abort / retry rate
      const conflict = hot ? 0.6 : 0.01;
      let abort;
      if (s.rmw === 'atomic') abort = s.iso === 'ser' ? conflict * 0.3 : 0;
      else if (s.rmw === 'lock') abort = s.iso === 'rc' ? 0 : conflict * 0.8;
      else if (s.rmw === 'opt') abort = conflict;
      else abort = s.iso === 'rc' ? 0 : conflict * (s.iso === 'ser' ? 1.1 : 1);
      abort = Math.min(0.85, abort);
      // latency and throughput
      let lat = 4;
      if (s.rmw === 'lock') lat += hot ? 30 : 0.5;
      if (s.rmw === 'atomic') lat += hot ? 8 : 0;
      if (s.iso === 'ser') lat += 0.5;
      lat = lat / (1 - abort);
      if (s.route !== 'primary') lat *= 0.9;
      const base = hot ? 3000 : 20000;
      let tput = base * (1 - abort) * (s.rmw === 'lock' && hot ? 0.5 : 1) * (s.iso === 'ser' ? 0.93 : 1) * (s.route === 'primary' ? 0.8 : 1);
      const pct = (x) => (x * 100 < 1 && x > 0 ? (x * 100).toFixed(1) : Math.round(x * 100)) + '%';
      const metrics = [
        { k: 'Lost-update risk', v: lu, s: luS },
        { k: 'Write-skew / phantom risk', v: ws, s: wsS },
        { k: 'Stale-read risk', v: stale[0], s: stale[1] },
        { k: 'Abort / retry rate', v: pct(abort) + ' of transactions', s: abort < 0.02 ? 0.95 : abort < 0.2 ? 0.55 : 0.1, hint: s.rmw === 'opt' ? 'OptimisticLockException' : 'errors 40001 / 40P01' },
        { k: 'Typical latency (incl. retries)', v: '≈ ' + lat.toFixed(1) + ' ms', s: lat < 6 ? 0.95 : lat < 15 ? 0.6 : 0.2 },
        { k: 'Useful throughput (goodput)', v: '≈ ' + SD.fmt.num(Math.round(tput)) + ' transactions/s', s: Math.min(1, tput / 18000) + 0.05, hint: 'illustrative' }
      ];
      const notes = [];
      if (s.iso === 'rr') notes.push('Postgres REPEATABLE READ is <b>snapshot isolation</b>. Compared with the REPEATABLE READ of the SQL standard, it is stronger on phantoms and weaker on write skew. Jepsen notes that the two levels cannot be ranked against each other.');
      if (s.iso === 'ser') notes.push('Postgres SERIALIZABLE (serializable snapshot isolation) keeps "readers never block writers", but aborts on dangerous read-write patterns, including some that were in fact harmless (<b>false positives</b>). A retry loop is mandatory.');
      if (s.iso === 'rc' && s.rmw === 'naive') notes.push('This is the <b>Postgres default</b> and the most common source of oversold stock in code reviews.');
      if (s.rmw === 'lock') notes.push('<code>FOR UPDATE</code> locks rows that exist. It cannot lock a <b>row that is not there yet</b>, so "check that no booking exists, then insert one" still double-books.');
      if (s.rmw === 'opt' && hot) notes.push('Optimistic locking under contention means most attempts are <b>wasted work</b>. Switch to a lock or an atomic statement for hot rows.');
      if (s.route === 'replica') notes.push('A replica that lags breaks <b>read-your-writes</b> (you may not see your own change) and <b>monotonic reads</b> (two reads may hit replicas at different lag, so data can seem to go back in time).');
      if (s.route !== 'primary' && s.iso === 'ser') notes.push('A replica can run SERIALIZABLE only for <b>read-only, deferrable</b> transactions; the serializable read-write transactions still go to the primary.');
      let verdict;
      if (luS >= 0.9 && wsS >= 0.9 && stale[1] >= 0.75 && abort < 0.2) verdict = '✅ <b>Good for bookings, transfers and other rules that must never break.</b> Lost updates and write skew are prevented, users see their own writes, and retries are rare. The cost is a retry loop in the code and a few percent of throughput.';
      else if (luS < 0.5) verdict = '❌ <b>Bad for any shared counter, balance or stock: lost updates are possible.</b> Two buyers can both take the last item, with no error. <b>To fix it:</b> change the code style to FOR UPDATE, @Version or atomic SQL, or raise the isolation level to REPEATABLE READ or SERIALIZABLE.';
      else if (abort >= 0.2) verdict = '⚠ <b>Correct data, but too slow to use under this load.</b> ' + pct(abort) + ' of transactions abort on the hot rows and must be redone. <b>To fix it:</b> use atomic SQL (it queues on the row lock and does not abort), or split the hot row into several.';
      else if (wsS < 0.5) verdict = '⚠ <b>Good for single-row changes, bad for rules that span several rows.</b> Write skew can still break a rule such as "at least one doctor on call". <b>To fix it:</b> set the isolation level to SERIALIZABLE, or express the rule as a database constraint.';
      else if (stale[1] < 0.5) verdict = '⚠ <b>The writes are safe, the reads are not.</b> A user can save a change and not see it on the next page, because the replica is behind. Fine for reports and browsing; bad for "edit, then view". <b>To fix it:</b> choose "Replica + read-your-writes" or read from the primary.';
      else verdict = '👍 <b>Reasonable for most services.</b> The main anomalies are covered. Check the yellow meters for what is left, and write that remaining gap down in the design record.';
      return {
        metrics, verdict, notes,
        flow: ['cliA>app', 'app>router', s.route === 'primary' ? 'router>primary' : 'router>replica'].concat(s.iso === 'ser' ? ['primary>ssi'] : ['primary>mvcc']),
        labels: {
          iso: { label: { rc: 'READ COMMITTED', rr: 'REPEATABLE READ', ser: 'SERIALIZABLE' }[s.iso], sub: { rc: 'snapshot per statement', rr: 'snapshot isolation', ser: 'aborts on conflict' }[s.iso] },
          app: { label: 'Order service', sub: { naive: 'read → decide → write', lock: 'SELECT … FOR UPDATE', opt: '@Version check', atomic: 'UPDATE … WHERE' }[s.rmw] },
          router: { label: 'Read router', sub: { primary: 'all → primary', replica: 'reads → replica', ryw: 'primary after own write' }[s.route] }
        },
        hide: s.iso === 'ser' ? [] : ['ssi'],
        hot: hot ? ['primary'] : [],
        warn: (abort >= 0.2 ? ['retry'] : []).concat(stale[1] < 0.5 ? ['replica'] : []),
        err: luS < 0.5 ? ['primary'] : [],
        ok: s.iso === 'ser' ? ['ssi'] : [],
        badges: { retry: [pct(abort) + ' retry', abort >= 0.2 ? 'err' : abort > 0.02 ? 'warn' : 'ok'], replica: [s.route === 'primary' ? 'unused' : stale[1] < 0.5 ? 'stale reads' : 'bounded', s.route === 'replica' ? 'warn' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Interleave two transactions and run them as Postgres would',
    caption: 'Two clients, A and B, each run a short transaction. The boxes are their statements, top to bottom in time order. A small simulator runs them the way Postgres would: snapshots, row locks that make a statement wait, and aborts with error <code>40001</code>. Try this order: pick <b>Lost update</b>, keep the level at <b>READ COMMITTED</b>, and press <b>Next step</b> until the end. The outcome line turns red: one item was sold twice. Now switch the level to <b>REPEATABLE READ</b> and run again: B is aborted and the data stays right. Go back to READ COMMITTED and turn <b>Fix</b> on to see the cheaper, targeted remedy. Then try <b>Write skew</b>: only <b>SERIALIZABLE</b> (or the fix) stops it. The panel under the timeline compares all three levels at once and says which is safe. <b>Stale replica read</b> shows a problem that no isolation level cures.'
  },

  realWorld: {
    intro: 'Forty years of definitions, a famous critique of the SQL standard, and test suites that showed vendors\' labels do not mean what you think.',
    timeline: [
      { when: '1979', who: 'Leslie Lamport', title: 'Sequential consistency', text: 'For multiprocessors: the result must be as if all operations ran in <b>some sequential order</b>, with each processor\'s operations in program order. Real time is not required.', src: 0 },
      { when: '1990', who: 'Maurice Herlihy & Jeannette Wing', title: 'Linearizability', text: 'Each operation appears to take effect <b>instantaneously between its invocation and response</b>. Unlike sequential consistency it respects real time and is <b>local</b>: per-object linearizability composes.', src: 1 },
      { when: '1994', who: 'Terry et al. (Xerox PARC, Bayou)', title: 'Session guarantees', text: 'Four guarantees on top of weakly consistent replicas: <b>read your writes, monotonic reads, writes follow reads, monotonic writes</b>, keeping read-any/write-any replication.', src: 2 },
      { when: '1995', who: 'Berenson, Bernstein, Gray, Melton, O\'Neil, O\'Neil', title: 'A Critique of ANSI SQL Isolation Levels', text: 'The SQL-92 definitions, based on three phenomena, are ambiguous and miss real levels. Adds <b>dirty write, lost update, read skew, write skew</b>, and defines <b>snapshot isolation</b>, which avoids the ANSI anomalies yet is not serializable.', src: 3 },
      { when: '1999', who: 'Atul Adya (MIT, PhD thesis)', title: 'Implementation-independent definitions', text: 'Defines isolation levels as forbidden cycles in a <b>dependency graph</b> (G0, G1, G2…), so optimistic and multi-version systems can be judged too. Jepsen\'s checkers use these names.', src: 4 },
      { when: '2008', who: 'Werner Vogels (Amazon)', title: 'Eventually Consistent, Revisited', text: 'If no new updates arrive, all reads eventually return the last value. Names <b>read-your-writes</b> and <b>monotonic reads</b> as the most desirable client-side extras.', src: 5 },
      { when: '2008', who: 'Cahill, Röhm & Fekete', title: 'Serializable Snapshot Isolation', text: 'Detect SI anomalies at runtime by tracking <b>read-write dependencies</b>; abort when two consecutive ones meet at a transaction. Readers still do not block writers.', src: 6 },
      { when: '2012', who: 'Dan Ports & Kevin Grittner', title: 'SSI in PostgreSQL 9.1', text: 'The first SSI in a production release. On their benchmarks SSI costs <b>under 7%</b> versus snapshot isolation and beats two-phase locking on read-heavy workloads; adds a read-only optimisation.', src: 7 },
      { when: '2014', who: 'Martin Kleppmann', title: 'Hermitage', text: 'A test suite that runs the anomaly histories against real databases. It shows that a level\'s <b>name</b> (e.g. REPEATABLE READ) means different things in Postgres, MySQL, Oracle and SQL Server.', src: 8 },
      { when: '2017', who: 'Todd Warszawski & Peter Bailis (Stanford)', title: 'ACIDRain', text: 'Concurrency attacks via normal APIs on 12 self-hosted e-commerce apps: <b>22 vulnerabilities</b> in apps spanning over 2M websites, e.g. overspending gift cards, caused by weak isolation and badly scoped transactions.', src: 9 },
      { when: '2020', who: 'Kyle Kingsbury (Jepsen)', title: 'PostgreSQL 12.3', text: 'Found <b>G2-item</b> anomalies under SERIALIZABLE in normal operation, a bug fixed by the Postgres team; and documents that Postgres REPEATABLE READ is snapshot isolation, which allows G2-item.', src: 10 },
      { when: 'today', who: 'Jepsen', title: 'The consistency map', text: 'One diagram of models and implications, from strict serializable down to read uncommitted and eventual, coloured by which can stay <b>totally available</b> during partitions.', src: 11 }
    ],
    lessons: [
      'Vendor level names are not specs. Ask <b>which anomalies</b> are forbidden, and test with Hermitage-style histories.',
      'The default (Read Committed) allows <b>lost updates and write skew</b>. Every read-modify-write needs an explicit answer.',
      'SERIALIZABLE in Postgres is affordable on low contention, but only with a <b>retry loop</b> around the whole transaction.',
      'Replica reads are a <b>separate</b> axis: session guarantees, not isolation levels, decide whether users see their own writes.'
    ],
    sources: [
      { title: 'How to Make a Multiprocessor Computer That Correctly Executes Multiprocess Programs', url: 'https://www.microsoft.com/en-us/research/?p=338381', pub: 'Leslie Lamport, IEEE Trans. Computers, 1979' },
      { title: 'Linearizability: A Correctness Condition for Concurrent Objects', url: 'https://www.cs.columbia.edu/~wing/publications/HerlihyWing90.pdf', pub: 'Herlihy & Wing, ACM TOPLAS, 1990' },
      { title: 'Session Guarantees for Weakly Consistent Replicated Data', url: 'https://cs.utexas.edu/users/lorenzo/corsi/cs380d/papers/SessionGuaranteesBayou.pdf', pub: 'Terry et al., PDIS 1994' },
      { title: 'A Critique of ANSI SQL Isolation Levels', url: 'https://www.microsoft.com/en-us/research/?p=152222', pub: 'Berenson et al., SIGMOD 1995' },
      { title: 'Weak Consistency: A Generalized Theory and Optimistic Implementations for Distributed Transactions', url: 'https://dspace.mit.edu/handle/1721.1/149899', pub: 'Atul Adya, MIT PhD thesis, 1999' },
      { title: 'Eventually Consistent - Revisited', url: 'https://www.allthingsdistributed.com/2008/12/eventually_consistent.html', pub: 'Werner Vogels, 2008' },
      { title: 'Serializable Isolation for Snapshot Databases', url: 'https://courses.cs.washington.edu/courses/csep544/09sp/resources/fekete-sigmod2008.pdf', pub: 'Cahill, Röhm & Fekete, SIGMOD 2008' },
      { title: 'Serializable Snapshot Isolation in PostgreSQL', url: 'https://arxiv.org/abs/1208.4179', pub: 'Ports & Grittner, VLDB 2012' },
      { title: 'Hermitage: Testing the "I" in ACID', url: 'https://martin.kleppmann.com/2014/11/25/hermitage-testing-the-i-in-acid.html', pub: 'Martin Kleppmann, 2014' },
      { title: 'ACIDRain: Concurrency-Related Attacks on Database-Backed Web Applications', url: 'https://blog.acolyer.org/2017/08/07/acidrain-concurrency-related-attacks-on-database-backed-web-applications/', pub: 'Warszawski & Bailis, SIGMOD 2017 (summary by A. Colyer)' },
      { title: 'Jepsen: PostgreSQL 12.3', url: 'https://jepsen.io/analyses/postgresql-12.3', pub: 'Kyle Kingsbury, 2020' },
      { title: 'Consistency Models', url: 'https://jepsen.io/consistency', pub: 'Jepsen' },
      { title: 'Serialization Failure Handling', url: 'https://www.postgresql.org/docs/16/mvcc-serialization-failure-handling.html', pub: 'PostgreSQL documentation' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Isolation level', '<b>READ COMMITTED</b>: no aborts on read-write patterns, anomalies possible', '<b>SERIALIZABLE</b>: no anomalies; a few percent slower, and some transactions fail with error 40001 and must be retried', 'SERIALIZABLE for rules that span several rows on low-contention data; Read Committed + targeted fixes for hot paths'],
      ['Read-modify-write', '<b>Pessimistic</b> <code>FOR UPDATE</code>: waits, no wasted work', '<b>Optimistic</b> version check: no locks, retry on conflict', 'Pessimistic when conflicts are frequent; optimistic when rare or across user think time'],
      ['Invariant enforcement', '<b>Constraint</b> (unique, exclusion, check)', '<b>Application check</b> inside a transaction', 'Always prefer a constraint when the rule fits one; it holds at every level'],
      ['One snapshot or one per statement', '<b>Repeatable Read (snapshot isolation)</b>: stable reads for reports, first-updater-wins', '<b>Read Committed</b>: each statement sees latest commits', 'Snapshot isolation for consistent multi-query reads; remember it still allows write skew'],
      ['Read routing', '<b>Primary</b>: linearizable for single rows, more primary load', '<b>Replica</b>: scales reads, stale by the lag', 'Replicas for browse and reports; primary, or wait until the replica has caught up, for read-after-write'],
      ['Distributed store', '<b>Strict serializable</b> (Spanner); CockroachDB is serializable, slightly weaker on real-time order', '<b>Eventual + session guarantees</b> (Dynamo-style)', 'Strict for money and identity; eventual for feeds, counters, carts with merge']
    ]
  },
  failures: [
    { f: 'Lost update on read-modify-write', detect: 'Counts or balances drift from the ledger; concurrency test with 2 threads reproduces it', fix: 'Atomic <code>UPDATE … SET x = x - 1 WHERE x &gt; 0</code>, <code>FOR UPDATE</code>, <code>@Version</code>, or REPEATABLE READ with retry.' },
    { f: 'Write skew breaks a multi-row rule', detect: 'Invariant check job finds "zero on call", overdrawn joint accounts', fix: 'SERIALIZABLE for that transaction, lock a parent row (the shift) <code>FOR UPDATE</code>, or materialise the rule as a constrained row.' },
    { f: 'Double booking via phantom insert', detect: 'Overlapping bookings for the same room and time', fix: '<code>EXCLUDE USING gist</code> constraint, a unique slot row, or SERIALIZABLE (it also tracks the search condition you read, so it notices the new row).' },
    { f: 'Serialization failure (error 40001) shown to users as HTTP 500', detect: 'Error logs with "could not serialize access"; spikes at peak', fix: 'Retry the whole transaction (not one statement) with jittered backoff; make the handler idempotent.' },
    { f: 'Retry storm on a hot row', detect: 'Rollback rate &gt; 10%, latency rising with load, high processor load on the primary', fix: 'Atomic statements, shorter transactions, split the counter, queue the writes; cap retries.' },
    { f: 'Deadlocks from inconsistent lock order', detect: '<code>40P01 deadlock detected</code> in logs', fix: 'Lock rows in a fixed order (e.g. by id), keep transactions short, retry on error 40P01.' },
    { f: 'Read-your-writes broken by replicas', detect: 'Users report changes disappearing; reads within seconds of writes hit replicas', fix: 'Send the session\'s reads to the primary for a short time after a write, or wait until the replica\'s replayed log position (LSN) has reached the position of the commit.' }
  ],

  interview: [
    { q: 'Linearizability vs serializability: what is the difference?', a: '<p><b>Linearizability</b> (Herlihy &amp; Wing 1990) is about <b>single operations on single objects</b>: each takes effect at one instant between its start and end, so it respects <b>real time</b>.</p><p><b>Serializability</b> is about <b>transactions over many objects</b>: the outcome equals <i>some</i> serial order, which may not match real time (a transaction may appear to run "in the past").</p><p>Both together is <b>strict serializability</b> (Spanner calls it external consistency). Do not mix up the C in CAP (the consistency, availability, partition-tolerance theorem), which means linearizability, with the C in ACID (atomicity, consistency, isolation, durability), which means application invariants.</p>', lvl: 'core' },
    { q: 'Walk down the replication consistency ladder.', a: '<ul><li><b>Linearizable</b>: one-copy illusion with real-time order.</li><li><b>Sequential</b> (Lamport 1979): one total order consistent with each client\'s program order, not real time.</li><li><b>Causal</b>: operations that are causally related are seen in the same order by everyone; concurrent ones may differ.</li><li><b>Session guarantees</b> (Terry 1994): read-your-writes, monotonic reads, monotonic writes, writes-follow-reads.</li><li><b>Eventual</b>: if writes stop, replicas converge.</li></ul><p>Causal and weaker can stay available in a partition; sequential and stronger cannot be totally available (Jepsen map).</p>', lvl: 'core' },
    { q: 'Name the anomalies and which isolation levels prevent them.', a: '<ul><li><b>Dirty read</b>: prevented from Read Committed up (Postgres never shows uncommitted data; its READ UNCOMMITTED behaves as Read Committed, RC).</li><li><b>Non-repeatable read / read skew</b>: prevented by Repeatable Read (RR) and snapshot isolation (SI).</li><li><b>Lost update</b>: allowed by RC; prevented by SI (first-updater-wins → 40001) and locking RR.</li><li><b>Phantom</b>: allowed by RR as the ANSI SQL standard defines it; Postgres RR (SI) does not show phantoms in re-reads.</li><li><b>Write skew</b>: allowed by SI; prevented only by Serializable.</li></ul><p>Source of these names: Berenson et al. 1995, formalised by Adya 1999.</p>', lvl: 'core' },
    { q: 'Explain write skew with an example and how you would prevent it.', a: '<p>Two doctors on call; rule "at least one". Two transactions each count 2, each turns <b>a different doctor</b> off, both commit. No row was written twice, so snapshot isolation\'s first-updater-wins rule does not fire.</p><p>Prevent it with <b>SERIALIZABLE</b> (Postgres runs it as serializable snapshot isolation (SSI), which aborts one with error 40001), or lock the shared parent row (<code>SELECT … FROM shift WHERE id = ? FOR UPDATE</code>) so the checks serialise, or materialise the rule as a row or constraint.</p>', fu: 'Why does FOR UPDATE on the doctor rows you read work for this case but not for "no overlapping bookings"? (The rows exist; for bookings, the conflicting row does not exist yet.)', lvl: 'core' },
    { q: 'What do Postgres REPEATABLE READ and SERIALIZABLE actually implement?', a: '<p><b>REPEATABLE READ</b> is <b>snapshot isolation</b>: one snapshot per transaction; a write to a row changed by a concurrent committed transaction fails with <code>40001</code>. It forbids phantoms in re-reads (stronger than the ANSI SQL standard requires) but allows write skew.</p><p><b>SERIALIZABLE</b> (since 9.1) is <b>serializable snapshot isolation (SSI)</b> (Cahill et al. 2008; Ports &amp; Grittner 2012): snapshot isolation (SI) plus SIREAD (predicate) locks that track read-write dependencies, aborting a transaction that would complete a dangerous structure. No blocking between readers and writers; some false-positive aborts.</p>', lvl: 'deep' },
    { q: 'SELECT … FOR UPDATE or optimistic versioning: how do you choose?', a: '<ul><li><b>FOR UPDATE</b>: locks at read time; others wait. Best when conflicts are <b>frequent</b> and the transaction is short. Risks: lock waits, deadlocks (lock in a fixed order).</li><li><b>Optimistic</b> (<code>@Version</code>, <code>WHERE version = ?</code>, HTTP <code>If-Match</code>): no locks; the loser gets 0 rows / <code>OptimisticLockException</code> and retries. Best when conflicts are <b>rare</b> or the read and the write are separated by user think time.</li><li>Best of all, when possible: one <b>atomic statement</b> (<code>UPDATE … SET stock = stock - 1 WHERE stock &gt; 0</code>).</li></ul>', lvl: 'core' },
    { q: 'How do you write a correct retry for serialization failures in Spring?', a: '<p>Retry <b>outside</b> the transaction boundary: the retrying method calls a separate <code>@Transactional(isolation = SERIALIZABLE)</code> bean method, so each attempt is a new transaction with a new snapshot. Retry on SQLSTATE <code>40001</code> (Spring translates both into subclasses of <code>PessimisticLockingFailureException</code>, under <code>ConcurrencyFailureException</code>) and <code>40P01</code>, with jittered backoff and 3–5 attempts.</p><p>Re-run <b>all</b> the logic that chose values, per the Postgres docs. Make external side effects (emails, payments) happen after commit or be idempotent.</p>', lvl: 'deep' },
    { q: 'A user updates their profile and the page shows the old value. Diagnose.', a: '<p>Almost certainly a <b>read-your-writes</b> violation: the write went to the primary, the follow-up read to an <b>async replica</b> that had not replayed the write-ahead log (WAL) yet. Isolation level is irrelevant; this is a replication guarantee.</p><p>Fixes: route the session to the primary for a window after a write; or store the commit log sequence number (LSN) and only use a replica whose <code>pg_last_wal_replay_lsn()</code> has passed it; or <code>synchronous_commit = remote_apply</code> on a standby for that flow.</p>', lvl: 'core' },
    { q: 'Is "eventual consistency" ever the right choice for a payment system?', a: '<p>For the <b>ledger and balance check</b>, no: a double spend cannot be merged away. Use a serializable transaction or a single-row atomic conditional update, plus idempotency keys.</p><p>Around it, yes: notifications, analytics, search indexes and the "recent transactions" view can be eventually consistent if they are <b>derived from</b> the ledger (through an outbox, or change data capture (CDC)) and the user interface (UI) states it.</p>', lvl: 'core' },
    { q: 'You inherit a booking service with occasional double bookings. What do you do?', a: '<ol><li><b>Reproduce</b> with a two-thread test or a Hermitage-style script to name the anomaly (likely check-then-insert phantom under Read Committed (RC)).</li><li><b>Fix at the database</b>: an <code>EXCLUDE USING gist (room_id WITH =, during WITH &amp;&amp;)</code> constraint; handle the violation as "slot taken".</li><li>Where no constraint fits, run that transaction SERIALIZABLE with a retry loop.</li><li><b>Clean up</b> existing duplicates, add an invariant check job and an alert.</li></ol>', lvl: 'deep' },
    { q: 'Why can serializable throughput collapse, and what do you do about it?', a: '<p>Abort probability grows with <b>concurrent transactions × rows touched / hot rows</b>. On a hot row, most transactions abort, retries add load, and goodput falls (a retry storm).</p><p>Shorten transactions, avoid network calls inside them, use atomic statements that <b>queue on the row lock</b> instead of aborting, split counters into buckets, and cap retries. Mark long read-only reports <code>READ ONLY DEFERRABLE</code> so serializable snapshot isolation (SSI) never aborts them.</p>', lvl: 'deep' },
    { q: 'How would you convince a team to move a flow from READ COMMITTED to SERIALIZABLE?', a: '<p>Show the bug, not the theory: a <b>two-transaction script</b> that breaks the invariant under Read Committed (RC), and the same script failing safely under SERIALIZABLE. Quote the cost: Ports &amp; Grittner measured under 7% overhead versus snapshot isolation (SI) on their benchmarks, then <b>measure ours</b> with a load test, tracking the 40001 rate.</p><p>Limit the blast radius: only the flows with multi-row invariants, a shared retry helper, a metric and an architecture decision record (ADR). Keep RC + atomic SQL for hot counters.</p>', fu: 'What would make you roll back? (Retry rate above the service level objective (SLO), or 99th-percentile (p99) latency regressions on the flow.)', lvl: 'core' }
  ],

  code: [
    {
      title: 'Spring Boot 3: SERIALIZABLE with retry on 40001', lang: 'java',
      code: `// Retry lives OUTSIDE the transaction: every attempt gets a fresh snapshot.
@Service
public class ShiftService {
  private final ShiftTx tx;
  public ShiftService(ShiftTx tx) { this.tx = tx; }

  public void goOffCall(long shiftId, long doctorId) {
    for (int attempt = 1; ; attempt++) {
      try {
        tx.goOffCall(shiftId, doctorId);
        return;
      } catch (ConcurrencyFailureException e) {   // 40001 / 40P01 map here
        if (attempt == 3) throw e;
        long backoff = (long) (Math.pow(2, attempt) * 10 * (0.5 + Math.random()));
        try { Thread.sleep(backoff); } catch (InterruptedException ie) {
          Thread.currentThread().interrupt(); throw e;
        }
      }
    }
  }
}

@Component
class ShiftTx {
  private final JdbcTemplate jdbc;
  ShiftTx(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  @Transactional(isolation = Isolation.SERIALIZABLE)
  public void goOffCall(long shiftId, long doctorId) {
    Integer onCall = jdbc.queryForObject(
        "SELECT count(*) FROM doctors WHERE shift_id = ? AND on_call", Integer.class, shiftId);
    if (onCall == null || onCall < 2) throw new IllegalStateException("last doctor on call");
    jdbc.update("UPDATE doctors SET on_call = false WHERE id = ? AND shift_id = ?", doctorId, shiftId);
  }
}`,
      note: 'Spring translates Postgres <code>40001</code> and <code>40P01</code> into subclasses of <code>PessimisticLockingFailureException</code>, itself a <code>ConcurrencyFailureException</code>. The transactional method is on a separate bean so the Spring proxy applies. Spring Retry\'s <code>@Retryable</code> does the same, provided it wraps the <code>@Transactional</code> call from outside.'
    },
    {
      title: 'Postgres: reproduce write skew, then fix it', lang: 'sql',
      code: `CREATE TABLE doctors (id int PRIMARY KEY, shift_id int, name text, on_call bool);
INSERT INTO doctors VALUES (1, 1, 'alice', true), (2, 1, 'bob', true);

-- Session A                                   -- Session B
BEGIN ISOLATION LEVEL REPEATABLE READ;         BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM doctors                   SELECT count(*) FROM doctors
 WHERE shift_id = 1 AND on_call;  -- 2          WHERE shift_id = 1 AND on_call;  -- 2
UPDATE doctors SET on_call = false             UPDATE doctors SET on_call = false
 WHERE id = 1;                                  WHERE id = 2;
COMMIT;                                        COMMIT;   -- succeeds: nobody on call

-- Same script with BEGIN ISOLATION LEVEL SERIALIZABLE:
--   Session B's COMMIT fails:
--   ERROR: could not serialize access due to read/write dependencies
--          among transactions   (SQLSTATE 40001)

-- Targeted fix at READ COMMITTED: serialise on the parent row
BEGIN;
SELECT 1 FROM shifts WHERE id = 1 FOR UPDATE;   -- B waits here until A commits
SELECT count(*) FROM doctors WHERE shift_id = 1 AND on_call;
UPDATE doctors SET on_call = false WHERE id = 2;
COMMIT;

-- Phantom-proof bookings: no lock needed, the constraint decides
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE booking (id bigserial PRIMARY KEY, room_id int, during tstzrange,
  EXCLUDE USING gist (room_id WITH =, during WITH &&));`,
      note: 'Run the two columns in two psql sessions, statement by statement. The SERIALIZABLE error may also appear on the second UPDATE instead of COMMIT, depending on timing. The <code>shifts</code> table is assumed to exist with one row per shift.'
    },
    {
      title: 'JPA: optimistic locking with @Version', lang: 'java',
      code: `@Entity
public class Account {
  @Id private Long id;
  private long balanceCents;
  @Version private long version;        // JPA adds "AND version = ?" to every UPDATE

  public void withdraw(long cents) {
    if (cents > balanceCents) throw new IllegalStateException("insufficient funds");
    balanceCents -= cents;
  }
}

public interface AccountRepo extends JpaRepository<Account, Long> {}

@Service
public class WithdrawService {
  private final AccountRepo repo;
  public WithdrawService(AccountRepo repo) { this.repo = repo; }

  @Retryable(retryFor = ObjectOptimisticLockingFailureException.class,
             maxAttempts = 3, backoff = @Backoff(delay = 20, multiplier = 2, random = true))
  @Transactional
  public void withdraw(long accountId, long cents) {
    Account a = repo.findById(accountId).orElseThrow();
    a.withdraw(cents);
    // flush at commit: UPDATE account SET balance_cents=?, version=version+1
    //                  WHERE id=? AND version=?   -> 0 rows => exception, retry
  }
}`,
      note: 'Requires <code>spring-retry</code> and <code>@EnableRetry</code>. <code>@EnableRetry</code> orders its advice just before the transaction advice by default, so each attempt starts a new transaction and re-reads the row. Works at READ COMMITTED: the version check, not the isolation level, prevents the lost update.'
    }
  ],

  related: ['cap-pacelc', 'consensus-theory', 'sd:distributed-sql', 'sd:kv-store', 'sd:payment-gateway', 'sd:ticket-booking']
});
