SD.register({
  slug: 'disaster-recovery',
  domain: 8,
  title: 'Disaster Recovery: RTO & RPO',
  examples: 'AWS DR strategies, Patroni',
  tagline: 'Decide, for each service, how long it may be down (the recovery time objective, <b>RTO</b>) and how much recent data it may lose (the recovery point objective, <b>RPO</b>). Then buy exactly that much standby capacity, replication and practice, and prove it with drills.',
  tldr: {
    problem: 'A whole region, a data centre or a database can disappear: a fire, a bad network change, an engineer deleting the wrong directory, ransomware (malware that encrypts your data and demands payment). Without a plan, the recovery time is "whenever we figure it out" and the data loss is "whatever the last backup that actually works happens to contain".',
    idea: 'Two numbers define the goal. The <b>recovery time objective (RTO)</b> is how long the service may be down. The <b>recovery point objective (RPO)</b> is how much recent data you may lose, measured in time. Run a <b>business impact analysis</b> (what does an hour of downtime or of lost data cost?), sort services into tiers by importance, and give each tier an RTO and an RPO. Then pick the cheapest of the four strategies described by Amazon Web Services (AWS) that meets them: <b>backup &amp; restore, pilot light, warm standby, multi-site active/active</b>. Choose synchronous or asynchronous replication to match the RPO, and run <b>drills</b> that measure the real numbers.',
    insight: 'RPO is decided by <b>how data gets to the other site</b>: the backup interval, how often the write-ahead log (WAL), the record a database keeps of every change, is shipped, or the replication lag. RTO is decided by <b>what is already running there</b> and how fast traffic moves: detection, the decision, scale-up, and the switch of the service name in DNS. A backup you have never restored is a hope, not an RPO.',
    numbers: [
      { v: '1 s / < 1 min', l: 'RPO / RTO AWS advertises for Aurora Global Database; the user guide says RPO is "measured in seconds" and RTO "in the order of minutes"' },
      { v: '~6 h', l: 'database changes GitLab.com lost on 31 Jan 2017 when its backups turned out not to work (GitLab postmortem)' },
      { v: '7 h', l: 'Route 53 APIs impaired in us-east-1 on 7 Dec 2021 (07:30–14:30 PST); existing DNS answers kept working (AWS summary)' }
    ]
  },

  intro: {
    what: 'Most systems already survive small failures. If one server dies, another takes over. This is <b>high availability</b>. A <b>disaster</b> is a failure too big for that: a whole region (a group of data centres in one area) goes offline, or the data itself is deleted or corrupted. <b>Disaster recovery (DR)</b> is the plan and the machinery for bringing a service back after such an event.<br><br>DR is measured by two numbers.<br>• <b>Recovery time objective (RTO)</b>: the longest the service may be unavailable. "RTO 15 minutes" means users must be served again within 15 minutes of the failure.<br>• <b>Recovery point objective (RPO)</b>: how much recent data you may lose, measured in time. "RPO 1 minute" means that after recovery at most the last minute of writes may be missing.<br><br>RPO depends on <b>how fresh the copy in the other place is</b>. A nightly backup can be up to a day old. A database can also send every change to a second database as it happens. This is <b>replication</b>, and the second database is a <b>standby</b>. In Postgres the stream of changes is the write-ahead log (WAL). With <b>asynchronous</b> replication the main database (the <b>primary</b>) does not wait for the standby, so the standby is a moment behind. That gap is the <b>replication lag</b>, and the writes inside it are lost in a disaster. With <b>synchronous</b> replication every write waits until the standby has it, so nothing is lost, but every write is slower.<br><br>RTO depends on <b>what is already running in the other place</b>. There are four standard strategies, from cheapest and slowest to dearest and fastest:<br>• <b>Backup &amp; restore</b>: only backups exist elsewhere. You create servers and restore.<br>• <b>Pilot light</b>: the data is replicated live, but the application servers are switched off.<br>• <b>Warm standby</b>: a small working copy of the whole system runs all the time and is scaled up when needed.<br>• <b>Active/active</b>: both regions serve users all the time.<br><br>Two more things decide whether the plan works. Moving to the other region is a <b>failover</b>: something must <b>detect</b> the disaster, someone must <b>decide</b> to switch, and user traffic must move, usually by changing where the service name points in DNS. And the plan must be <b>practised</b> in drills, because a backup or a set of instructions that was never tested often fails on the day.<br><br>This matters because both numbers cost money. A faster recovery needs more servers standing by. A smaller data loss needs slower or more complex replication. The job is to buy what each service needs, and no more.',
    analogy: {
      icon: '🏠',
      title: 'House insurance and a spare key',
      text: 'If your house burns down, two questions matter: how long until you have somewhere to live (RTO), and which belongings are gone for good (RPO). A photo album copied to a relative\'s house last Christmas means you lose everything since Christmas. A furnished flat kept ready across town means you move in tonight, but you pay rent on it every month. DR is choosing how much of that rent to pay. The analogy breaks in one place: a house fire is obvious, but in IT you must first <b>detect and decide</b> that it is a disaster, and that often takes longer than the recovery itself.'
    },
    problem: 'A team runs one Postgres database in one region. A scheduled job copies the whole database every night (a dump) to storage in the same cloud account. Then the region has a long outage.<br><br><b>What they expected:</b> restore the copy from last night somewhere else, and lose at most one day of data.<br><b>What happens:</b> the dump job had been failing silently for weeks, so the newest usable copy is far older than a day. The account that holds the backups is the one that is down. And nobody has ever timed a restore. Their real RPO is days, and their real RTO is unknown.<br><br>The question this answers is: <b>how much downtime and data loss can each service afford, and what is the cheapest setup that provably delivers that?</b>',
    story: [
      {
        stage: 'naive',
        title: 'One region, a nightly backup',
        text: 'Everything runs in one region. A scheduled job dumps the database to object storage in the same account every night. It looks safe: there is a backup. <b>This works until</b> the region itself fails, or the backup job quietly stops working.',
        scene: {
          nodes: [
            { id: 'users', label: 'Users', sub: 'orders', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'App', sub: 'region A', kind: 'service', at: [210, 0] },
            { id: 'db', label: 'Postgres', sub: 'single primary', kind: 'store', at: [210, 110] },
            { id: 'bak', label: 'Nightly dump', sub: 'same account', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'users', to: 'app' }, { from: 'app', to: 'db' }, { from: 'db', to: 'bak' }],
          flow: ['users>app', 'app>db', 'db>bak']
        }
      },
      {
        stage: 'breaks',
        title: 'Region down, backup useless',
        text: 'The region fails. The backups sit inside the same <b>blast radius</b> (the area one failure can take out). The last good dump is <b>days old</b> because the job failed silently, and nobody has ever timed a restore. RPO: days. RTO: unknown. <b>This is the problem:</b> a backup that shares the fate of production, and was never tested, protects nothing.',
        scene: {
          nodes: [
            { id: 'users', label: 'Users', sub: 'errors', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'App', sub: 'region A down', kind: 'service', at: [210, 0] },
            { id: 'db', label: 'Postgres', sub: 'unreachable', kind: 'store', at: [210, 110] },
            { id: 'bak', label: 'Nightly dump', sub: 'last ok: 9 d ago', kind: 'store', at: [350, 110] }
          ],
          edges: [{ from: 'users', to: 'app' }, { from: 'app', to: 'db' }, { from: 'db', to: 'bak' }],
          flow: ['users>app'],
          err: ['app', 'db'], warn: ['bak'],
          badges: { app: ['down', 'err'], bak: ['never tested', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'A tested copy somewhere else',
        text: 'Stream the database to a <b>standby in a second region</b>. Archive the write-ahead log (WAL) to <b>immutable</b> storage (it cannot be changed or deleted) in another account. Point users at whichever region is healthy. Drill it, so the RTO and RPO are <b>measured</b>, not assumed. <b>This is the fix because</b> a fresh copy and a working system already exist outside the failed region. <b>Choose otherwise</b> for services that hold no data and can be rebuilt from code: a redeploy is their whole plan, and a standby would be wasted money.',
        scene: {
          nodes: [
            { id: 'users', label: 'Users', sub: 'orders', kind: 'client', at: [70, 0] },
            { id: 'dns', label: 'DNS failover', sub: 'health checks', kind: 'edge', at: [210, 0] },
            { id: 'app', label: 'App', sub: 'region A', kind: 'service', at: [70, 110] },
            { id: 'appb', label: 'App', sub: 'region B (warm)', kind: 'service', at: [350, 110] },
            { id: 'db', label: 'Primary', sub: 'region A', kind: 'store', at: [70, 220] },
            { id: 'dbb', label: 'Standby', sub: 'region B', kind: 'store', at: [350, 220] },
            { id: 'bak', label: 'WAL archive', sub: 'immutable', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'users', to: 'dns' }, { from: 'dns', to: 'app' }, { from: 'dns', to: 'appb' }, { from: 'app', to: 'db' }, { from: 'appb', to: 'dbb' }, { from: 'db', to: 'bak' }, { from: 'bak', to: 'dbb' }],
          flow: ['users>dns', 'dns>app', 'app>db', ['db>bak', 'bak>dbb']],
          ok: ['dbb', 'bak'],
          badges: { dbb: ['lag 1 s', 'ok'] }
        }
      }
    ],
    usedBy: ['AWS (DR whitepaper, Elastic Disaster Recovery)', 'Amazon Aurora Global Database', 'Patroni (Zalando, open source)', 'pgBackRest and WAL-G users', 'Google Cloud Spanner multi-region', 'GitLab.com (after its 2017 incident)'],
    whenToUse: [
      'Any service whose loss for hours or whose data loss would hurt revenue, safety or legal obligations',
      'Regulated workloads (finance, health) where an auditor will ask for documented and tested RTO / RPO',
      'Stateful systems: databases, queues and object stores, where redundancy inside one site does not protect against deletion, corruption or a site loss'
    ],
    whenNot: [
      'Stateless, rebuildable services: infrastructure as code plus a redeploy is the DR plan, no standby needed',
      'Protecting against the failure of a single server or zone: that is high availability, covered by <a href="reliability-math.html">Reliability Math</a> and by running in several availability zones (AZs), the separate data centres inside one region',
      'Proving the system really survives failures day to day: that is <a href="chaos-engineering.html">Chaos Engineering</a>; DR is the plan it tests'
    ],
    glossary: [
      { term: 'DR', def: 'Disaster recovery: the plan and the machinery for bringing a service back after a failure too large for normal redundancy, such as losing a whole region.' },
      { term: 'RTO', def: 'Recovery time objective: the maximum acceptable time between the disruption and the service being usable again.' },
      { term: 'RPO', def: 'Recovery point objective: the maximum acceptable amount of data loss, measured as time before the disruption.' },
      { term: 'Business impact analysis', def: 'A review that estimates what each hour of downtime and each hour of lost data costs for each service, and sets RTO / RPO from that.' },
      { term: 'Primary and standby', def: 'The primary is the database that accepts writes. A standby is a second database that receives a copy of every change and can take over.' },
      { term: 'Replication lag', def: 'How far the standby is behind the primary with asynchronous replication. Writes inside the lag are lost if the primary is destroyed.' },
      { term: 'WAL (write-ahead log)', def: 'The ordered record of every change a database makes. It is streamed to standbys and archived so changes can be replayed.' },
      { term: 'Failover and failback', def: 'Failover: switching users to the recovery site. Failback: moving back to the original site once it is repaired.' },
      { term: 'Backup & restore', def: 'A DR strategy where only backups are kept in the recovery region; servers are created and data restored after the disaster.' },
      { term: 'Pilot light', def: 'A DR strategy where data is replicated live but application servers in the recovery region are off until needed.' },
      { term: 'Warm standby', def: 'A scaled-down but fully working copy of the system in the recovery region, scaled up on failover.' },
      { term: 'Active/active', def: 'A DR strategy where two or more regions serve users at the same time, so losing one only removes capacity.' },
      { term: 'PITR', def: 'Point-in-time recovery: restore a base backup, then replay the archived write-ahead log (WAL) up to a chosen moment.' },
      { term: 'Blast radius', def: 'Everything that one failure, one mistake or one stolen credential can damage at once.' },
      { term: 'Immutable copy', def: 'A backup that cannot be changed or deleted for a set time, even by an administrator. Also called write once, read many (WORM).' },
      { term: 'Split brain', def: 'Two nodes both believe they are the primary and accept writes, so the data diverges.' },
      { term: 'Fencing', def: 'Forcibly stopping the old primary (or cutting it off) so it cannot accept writes after a failover.' },
      { term: 'Control plane and data plane', def: 'The control plane is the management interface that creates and changes resources. The data plane is the running system that serves requests. In a regional outage the control plane often fails first.' },
      { term: 'TTL', def: 'Time to live: how long a value stays valid. For DNS, how long clients may remember an answer; for a leader lock, how long it lasts without renewal.' },
      { term: 'Runbook and drill', def: 'A runbook is the written step-by-step procedure. A drill is a rehearsal of it, with the real times measured.' }
    ]
  },

  requirements: {
    functional: [
      'Set <b>RTO and RPO for each service tier</b> from a business impact analysis, not one number for the whole company',
      'Keep at least one copy of the data <b>outside the blast radius</b>: in another region and another account, ideally immutable (it cannot be changed or deleted)',
      'Pick the <b>cheapest strategy that meets the tier</b>: backup &amp; restore, pilot light, warm standby or active/active',
      'Match replication to RPO: <b>synchronous</b> for RPO 0, <b>asynchronous</b> when seconds of loss are acceptable',
      'Make failover a <b>data-plane action</b>: something the running systems can do without the management interface (control plane) of the failed region',
      'Write <b>runbooks</b> (step-by-step instructions), rehearse them in drills, and record the measured RTO / RPO'
    ],
    nonFunctional: [
      'Tier 0 (payments, login): RTO ≤ 15 min, RPO ≤ 1 min or 0 (<em>typical targets</em>)',
      'Tier 1 (core features): RTO ≤ 1–4 h, RPO ≤ 15 min (<em>typical</em>)',
      'Tier 2 (internal, analytics): RTO ≤ 24 h, RPO ≤ 24 h (<em>typical</em>)',
      'A restore test of every critical database at least <b>monthly</b>, with the duration measured',
      'An alert on replication lag well below the RPO (e.g. alert at 25% of RPO)',
      'A time to live (TTL) of ≤ 60 s on the DNS records used for failover. The TTL is how long clients may remember an answer, so they follow within about a minute'
    ],
    outOfScope: [
      '<b>Untested backups</b>: a job that "succeeds" without anyone ever restoring its output',
      '<b>Backups in the same account and region</b> as production: one credential or one fire takes both',
      '<b>Replication as backup</b>: a mistaken <code>DROP TABLE</code> is copied to the standby in milliseconds',
      '<b>Automated failover without fencing</b> (making sure the old primary can no longer accept writes): a recipe for two primaries, called split brain',
      '<b>One RTO for everything</b>: either far too expensive or far too weak for the critical paths'
    ]
  },

  calculator: {
    intro: 'This estimates the two recovery numbers for one database. For <b>RPO</b> it multiplies the write rate by the window of data that has not yet reached the other site: the replication lag, or the time since the last backup. For <b>RTO</b> it adds up the steps of each of the four strategies. Look at how far apart the four RTO lines are, and how much of each is detection and decision time. Try this: move <b>Time to detect and decide</b> from 15 to 60 minutes. Three of the strategies become much slower, while active/active does not change, because it does not wait for a person.',
    inputs: [
      { id: 'wps', label: 'Writes per second (committed transactions)', help: 'How many transactions the database commits each second. More writes mean more data lost for every second of gap.', min: 1, max: 50000, value: 500, log: true, unit: 'tx/s' },
      { id: 'lag', label: 'Replication lag (asynchronous)', help: 'How far the standby is behind the primary. Everything written inside this gap is lost if the primary region dies. Lower is better.', min: 0, max: 60, step: 0.5, value: 2, unit: 's' },
      { id: 'bk', label: 'Time between backups or log uploads', help: 'How often a backup or a piece of the write-ahead log is copied to the other site. With backups only, you can lose up to this much. Lower is better.', min: 1, max: 1440, value: 60, log: true, unit: 'min' },
      { id: 'size', label: 'Database size', help: 'How much data must be copied back in a restore. Larger means a longer restore.', min: 10, max: 20000, value: 500, log: true, unit: 'GB' },
      { id: 'tput', label: 'Restore speed', help: 'How fast data can be copied back from the backup. Higher is better.', min: 20, max: 2000, value: 200, log: true, unit: 'MB/s' },
      { id: 'detect', label: 'Time to detect and decide', help: 'From the failure until someone declares a disaster and starts the failover. Lower is better. Often the largest part of the RTO.', min: 1, max: 120, value: 15, unit: 'min' }
    ],
    outputs: [
      { label: 'Data lost with an asynchronous standby (RPO)', help: 'Transactions committed on the primary that had not reached the standby: write rate × lag. Lower is better.', f: (v) => '≈ ' + Math.round(v.wps * v.lag).toLocaleString('en-US') + ' tx (' + v.lag + ' s)' },
      { label: 'Data lost with backups only (RPO, worst case)', help: 'Transactions since the last backup or log upload, if the failure comes just before the next one. Lower is better.', f: (v) => '≈ ' + Math.round(v.wps * v.bk * 60).toLocaleString('en-US') + ' tx (' + (v.bk < 120 ? v.bk + ' min' : (v.bk / 60).toFixed(1) + ' h') + ')' },
      { label: 'Downtime with backup & restore (RTO) · cost ≈ 1.1×', help: 'Detect and decide + 30 min to create servers + the restore (size ÷ speed) + 1 min for DNS. Lower is better. Cost is compared with running one region.', fmt: 'ms', f: (v) => (v.detect + 30 + 1) * 60e3 + v.size * 1024 / v.tput * 1e3 },
      { label: 'Downtime with pilot light (RTO) · cost ≈ 1.2–1.4×', help: 'Detect and decide + 20 min to start the application servers + 1 min to promote the standby + 1 min for DNS. Lower is better.', fmt: 'ms', f: (v) => (v.detect + 20 + 1 + 1) * 60e3 },
      { label: 'Downtime with warm standby (RTO) · cost ≈ 1.5–1.8×', help: 'Detect and decide + 5 min to scale up + 1 min to promote the standby + 1 min for DNS. Lower is better.', fmt: 'ms', f: (v) => (v.detect + 5 + 1 + 1) * 60e3 },
      { label: 'Downtime with active/active (RTO) · cost ≈ 2×+', help: 'Automatic detection (about 1–2 min) + 1 min for DNS. Nobody has to decide, so it is the fastest and the most expensive.', fmt: 'ms', f: (v) => (Math.min(v.detect, 2) + 1) * 60e3 }
    ],
    note: '<b>How the numbers are worked out.</b> RPO = write rate × the window of data not yet in the other site (the replication lag, or the time since the last backup or log upload). Restore time = size ÷ restore speed. This ignores replaying the write-ahead log, which can add as much again. Creating servers (30 min), scale-up (20 or 5 min), promoting the standby (1 min), the DNS switch (1 min at a TTL of 60 s) and all cost multipliers are <em>estimates and rules of thumb</em>; replace them with numbers from your own drills. <b>What to notice:</b> detection and decision is often the biggest part. A person deciding to declare a disaster can take longer than the failover itself. For multiplying availabilities see <a href="reliability-math.html">Reliability Math</a>.'
  },

  api: [
    { m: 'DOC', p: 'Business impact analysis', d: 'For each service: the revenue and contract cost of an hour of downtime, the cost of each hour of lost data, legal duties, dependencies. The result is a <b>tier</b> and an agreed <b>RTO / RPO</b>, signed by the business owner.' },
    { m: 'POLICY', p: 'DR tier policy', d: 'Definitions of tiers 0–3, the strategy each tier must use (e.g. tier 0 = warm standby or active/active), how long backups are kept, the rules for immutable copies and separate accounts, and how often to drill.' },
    { m: 'DOC', p: 'Failover runbook', d: 'Who may declare a disaster, the exact steps (fence the old primary, promote the standby, switch DNS or the global load balancer, scale up), checks that it worked, message templates, and the <b>failback</b> procedure (moving back) with data reconciliation.' },
    { m: 'YAML', p: 'patroni.yml / Postgres config', d: '<code>synchronous_standby_names</code>, <code>archive_command</code> to pgBackRest / WAL-G, <code>maximum_lag_on_failover</code>, the watchdog, and the addresses of the distributed configuration store (DCS) that holds the leader lock. Reviewed like code.' },
    { m: 'SLO', p: 'DR objectives register', d: 'A register of service level objectives (SLOs) for recovery. Measured, not promised: the date of the last drill, the measured RTO and RPO, the replication lag that 99% of samples stay under (p99), and the last successful restore test. Shown red when older than the policy allows.' },
    { m: 'DOC', p: 'Game day / drill report', d: 'A game day is a planned practice of a failure. The report holds the scenario, a timeline with timestamps, the measured RTO / RPO against the target, what surprised the team, and the runbook fixes with their owners.' }
  ],
  dataModel: [
    { name: 'service_tier', store: 'Postgres (service catalog)', fields: [['service', 'text', 'pk'], ['tier', 'smallint'], ['rto_target', 'interval'], ['rpo_target', 'interval'], ['strategy', 'enum(backup, pilot, warm, active)'], ['owner_team', 'text', 'fk']], note: 'Result of the business impact analysis; drives monitoring thresholds and drill cadence.' },
    { name: 'backup_run', store: 'Postgres', fields: [['backup_id', 'text', 'pk'], ['service', 'text', 'fk'], ['type', 'enum(full, diff, incr, wal)'], ['started_at', 'timestamptz', 'idx'], ['bytes', 'bigint'], ['location', 'text'], ['immutable_until', 'timestamptz'], ['verified', 'boolean']], note: 'A backup counts towards RPO only once <code>verified</code> is true from a restore test.' },
    { name: 'dr_drill', store: 'Postgres', fields: [['drill_id', 'uuid', 'pk'], ['service', 'text', 'fk'], ['scenario', 'text'], ['declared_at', 'timestamptz'], ['serving_at', 'timestamptz'], ['last_txn_lost_at', 'timestamptz'], ['measured_rto', 'interval'], ['measured_rpo', 'interval']], note: 'Measured RTO = serving_at − declared (or failure) time; measured RPO = failure time − last recovered commit.' },
    { name: 'reconciliation_item', store: 'Postgres', fields: [['item_id', 'bigserial', 'pk'], ['drill_or_incident', 'uuid', 'fk'], ['table_name', 'text'], ['pk_value', 'text'], ['old_primary_row', 'jsonb'], ['new_primary_row', 'jsonb'], ['resolution', 'text']], note: 'Writes found on the old primary after failback that never reached the new one; each needs a decision (replay, merge, refund, discard).' }
  ],

  architecture: {
    title: 'Two-region DR for a Postgres-backed service',
    nodes: [
      { id: 'users', label: 'Users', sub: 'web + mobile', kind: 'client', wide: [90, 0], tall: [70, 0], tip: 'Clients resolve the service name; how fast they follow a failover depends on DNS TTL and on client-side caching.' },
      { id: 'dns', label: 'DNS / global LB', sub: 'failover records', kind: 'edge', wide: [290, 0], tall: [210, 0], tip: 'DNS failover records with health checks, or a global load balancer (LB). Keep the time to live (TTL) low (e.g. 60 s), and make the switch something you can do even when the cloud management interface (the control plane) is impaired.' },
      { id: 'health', label: 'Health checks', sub: 'probes both regions', kind: 'compute', wide: [490, 0], tall: [210, 105], tip: 'External probes from several locations. Detection time = probe interval × failure threshold, plus the time a human takes to declare a disaster if failover is manual.' },
      { id: 'oncall', label: 'Incident cmdr', sub: 'runbook', kind: 'person', wide: [690, 0], tall: [350, 0], tip: 'Declares the disaster, runs the runbook, owns the decision to fail over and later to fail back.' },
      { id: 'appA', label: 'App region A', sub: 'primary, full size', kind: 'service', wide: [290, 110], tall: [70, 105], tip: 'Serves all traffic in active/passive setups.' },
      { id: 'appB', label: 'App region B', sub: 'warm: 25% size', kind: 'service', wide: [690, 110], tall: [350, 105], tip: 'Off (pilot light), small (warm standby) or full size (active/active). The time to scale up is part of the RTO.' },
      { id: 'dcs', label: 'etcd / DCS', sub: 'Patroni leader lock', kind: 'policy', wide: [890, 110], tall: [210, 210], tip: 'The distributed configuration store (DCS), here etcd, holds the leader key with a TTL, so the key expires unless it is renewed. Only the node holding it may run as primary; a primary that cannot renew it demotes itself.' },
      { id: 'dbA', label: 'Postgres primary', sub: 'region A', kind: 'store', wide: [290, 220], tall: [70, 210], tip: 'Streams WAL to the standby and archives WAL segments to object storage.' },
      { id: 'dbB', label: 'Postgres standby', sub: 'region B, hot', kind: 'store', wide: [690, 220], tall: [350, 210], tip: 'Asynchronous: RPO = the lag. Synchronous (synchronous_standby_names): RPO 0, but every commit waits for one round trip to the other region.' },
      { id: 'backup', label: 'Backup repo', sub: 'pgBackRest / WAL-G', kind: 'store', wide: [490, 330], tall: [210, 315], tip: 'Full and incremental backups plus a continuous archive of the write-ahead log (WAL). Together they allow point-in-time recovery (PITR) to just before a bad DELETE.' },
      { id: 'vault', label: 'Immutable copy', sub: 'other account, locked', kind: 'store', wide: [890, 330], tall: [350, 315], tip: 'Object Lock, also called write once, read many (WORM), in a separate account with separate credentials: ransomware or a compromised administrator cannot delete it.' }
    ],
    edges: [
      { from: 'users', to: 'dns' },
      { from: 'dns', to: 'appA' },
      { from: 'dns', to: 'appB', dashed: true },
      { from: 'health', to: 'dns' },
      { from: 'health', to: 'oncall' },
      { from: 'appA', to: 'dbA' },
      { from: 'appB', to: 'dbB' },
      { from: 'dbA', to: 'dbB', label: 'WAL stream', bend: 0.25 },
      { from: 'dbA', to: 'backup' },
      { from: 'backup', to: 'vault' },
      { from: 'backup', to: 'dbB', dashed: true },
      { from: 'dcs', to: 'dbB', dashed: true },
      { from: 'oncall', to: 'dcs', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'steady', title: 'Normal day: how data reaches region B', tone: 'info',
      steps: [
        { text: 'Users look up the service name in DNS. The failover record points at <b>region A</b>, with a time to live (TTL) of 60 s: clients may remember the answer for one minute.', flow: ['users>dns', 'dns>appA', 'appA>dbA'] },
        { text: 'Each commit is written to the <b>write-ahead log (WAL)</b> of the primary and streamed to the standby in region B. Replication is asynchronous: the commit returns before B has it. Commits stay fast, and whatever is inside the lag is lost in a disaster. So <b>RPO = replication lag</b>.', status: 'tradeoff', flow: ['dbA>dbB'], badges: { dbB: 'lag 0.8 s' } },
        { text: 'At the same time, WAL segments and nightly full backups go to the <b>backup repository</b>, which copies them to an <b>immutable</b> bucket in another account. Nobody can change or delete them until the lock expires.', status: 'correct', flow: ['dbA>backup', 'backup>vault'], ok: ['vault'], badges: { vault: ['locked 35 d', 'ok'] } },
        { text: 'Health checks probe both regions every 10 s. Region B runs a small <b>warm</b> application tier that receives synthetic (test) traffic all the time, so it is known to work.', status: 'correct', flow: [['health>dns', 'health>oncall']], badges: { appB: 'warm 25%' }, tone: 'ok' },
        { text: '<b>This is a sound normal state:</b> a live standby against losing the region, plus backups outside the blast radius against deleted or corrupted data. You need both, because each covers a failure the other cannot. <b>Choose synchronous replication</b> instead only where losing even a second of writes is unacceptable.', status: 'choose', nodes: ['dbB', 'vault'], ok: ['dbB', 'vault'] }
      ]
    },
    {
      id: 'regionloss', title: 'Region A is lost: failover to the warm standby', tone: 'err',
      steps: [
        { text: 'Region A fails. Users see errors. The health checks fail 3 times in a row: about <b>30 s</b> to detect it.', status: 'problem', flow: ['users>dns', 'dns>appA'], err: ['appA', 'dbA'], badges: { appA: ['down', 'err'] }, tone: 'err' },
        { text: 'The policy for this tier says a person declares the disaster. The incident commander confirms with a second signal and starts the runbook: about <b>10 min</b> of decision time, often the biggest part. A person is slower, but does not fail over on a false alarm.', status: 'tradeoff', flow: ['health>oncall'], warn: ['oncall'], badges: { oncall: ['declare DR', 'warn'] } },
        { text: '<b>Fence first:</b> make sure the old primary can no longer accept writes. Here it loses the leader lock in the distributed configuration store (DCS), because it cannot renew it from the dead region. Only then is the standby promoted to primary. Transactions inside the lag window are <b>lost</b>.', status: 'fix', flow: ['oncall>dcs', 'dcs>dbB'], ok: ['dbB'], badges: { dbB: ['promoted', 'ok'], dbA: ['~1 s of writes lost', 'err'] } },
        { text: 'The application tier in B scales from 25% to 100%. This needs the <b>control plane</b> (the cloud management interface) to have capacity during the outage. Keeping the full capacity running in advance, called static stability, removes that dependency and costs more.', status: 'tradeoff', nodes: ['appB'], warn: ['appB'], badges: { appB: ['scaling 25→100%', 'warn'] }, tone: 'warn' },
        { text: 'DNS switches to region B. Clients follow as their remembered answers expire (TTL 60 s). Measured RTO ≈ detect + decide + promote + scale + DNS ≈ <b>20 min</b>.', status: 'correct', flow: ['users>dns', 'dns>appB', 'appB>dbB'], ok: ['appB', 'dns'], badges: { dns: ['→ region B', 'ok'] }, tone: 'ok' },
        { text: '<b>Result: about 20 minutes down and about 1 second of writes lost.</b> That is right for core features (tier 1). <b>Choose active/active</b> when minutes of downtime are unacceptable, and <b>backup &amp; restore</b> when hours are fine. To shorten this RTO, work on the largest parts first: the human decision and the scale-up.', status: 'choose', nodes: ['appB', 'dbB', 'oncall'], badges: { appB: ['RTO ≈ 20 min', 'info'], dbB: ['RPO ≈ 1 s', 'info'] } }
      ]
    },
    {
      id: 'deletion', title: 'A person deletes data: replication does not help', tone: 'err',
      steps: [
        { text: 'An engineer runs a destructive command against the <b>primary</b> by mistake. It commits at 17:20.', status: 'problem', flow: ['appA>dbA'], err: ['dbA'], badges: { dbA: ['data deleted', 'err'] }, tone: 'err' },
        { text: 'Replication does its job perfectly: the deletion reaches the standby in under a second. Failing over would not help, because both copies are now wrong. <b>Replicas protect against site loss, not against mistakes.</b>', status: 'wrong', flow: ['dbA>dbB'], err: ['dbB'], badges: { dbB: ['also deleted', 'err'] } },
        { text: 'Recovery comes from the <b>backup repository</b>: restore the full backup from last night, then replay the archived WAL with <code>recovery_target_time = 17:19:59</code>, one second before the mistake. This is <b>point-in-time recovery (PITR)</b>.', status: 'fix', flow: ['backup>dbB'], nodes: ['backup'], badges: { backup: 'base + WAL' } },
        { text: 'If the repository was wiped too (same credentials), the <b>immutable copy</b> in another account still has it. RPO ≈ 1 s before the mistake. RTO = restore time + replay time, known from the monthly restore tests.', status: 'correct', flow: ['vault>backup', 'backup>dbB'], ok: ['dbB', 'vault'], badges: { dbB: ['restored to 17:19:59', 'ok'] }, tone: 'ok' },
        { text: '<b>A standby is never a backup.</b> Use replication against losing a site. Use backups with an archived log against mistakes, bugs and ransomware. Keep one copy that the production credentials cannot delete.', status: 'choose', nodes: ['backup', 'vault'], badges: { backup: ['for mistakes', 'info'], dbB: ['for site loss', 'info'] } }
      ]
    },
    {
      id: 'splitbrain', title: 'Network cut between regions: two primaries (split brain)', tone: 'warn',
      steps: [
        { text: 'The link between the regions breaks, but region A is <b>still alive</b> and serving some users. Region B can no longer see the primary, and cannot tell a dead region from a cut link.', status: 'problem', flow: ['users>dns', 'dns>appA', 'appA>dbA'], warn: ['dbA'], badges: { dbA: ['isolated', 'warn'] }, tone: 'warn' },
        { text: 'Without fencing, B promotes itself, while some clients with old DNS answers keep writing to A. There are now <b>two primaries</b>, and orders written on the two sides diverge. This is <b>split brain</b>, and it is the wrong outcome.', status: 'wrong', flow: [['appA>dbA', 'appB>dbB']], err: ['dbA', 'dbB'], badges: { dbA: ['primary?', 'err'], dbB: ['primary?', 'err'] }, tone: 'err' },
        { text: 'With Patroni (a tool that manages Postgres failover), A must keep renewing its <b>leader key</b> in the DCS. It cannot reach a majority of the DCS, so it <b>demotes itself</b> before the key expires. A watchdog restarts the machine if Patroni hangs.', status: 'fix', flow: ['dcs>dbB'], ok: ['dbB'], warn: ['dbA'], badges: { dbA: ['demoted (read-only)', 'warn'] } },
        { text: 'Only then is B promoted. Place the DCS members in <b>three</b> locations (A, B and a tie-breaker), so that a majority exists on one side of any single network cut.', status: 'correct', nodes: ['dcs', 'dbB'], ok: ['dcs', 'dbB'], badges: { dcs: ['quorum 2 of 3', 'ok'] }, tone: 'ok' },
        { text: '<b>Never promote a standby before the old primary is fenced.</b> Choose automatic failover only with a leader lock, a watchdog and a third location for the tie-break. Without those, choose a manual decision: it is slower, but a person can first check that the old primary has really stopped.', status: 'choose', nodes: ['dcs', 'oncall'], badges: { dcs: ['fence, then promote', 'info'] } }
      ]
    },
    {
      id: 'failback', title: 'At scale: moving back and reconciling', tone: 'warn',
      steps: [
        { text: 'Region A is back after 6 hours. Region B has taken <b>millions of writes</b> since the failover. The old primary also holds about 1 s of writes that never reached B. The two databases have diverged.', status: 'problem', nodes: ['dbA', 'dbB'], warn: ['dbA'], badges: { dbA: ['diverged', 'warn'], dbB: ['primary', 'ok'] }, tone: 'warn' },
        { text: 'Do not just restart A as primary. <b>Extract the orphaned writes</b> (the WAL after the point where the two diverged) into a reconciliation table. Then rebuild A as a standby of B with <code>pg_rewind</code> or a fresh base backup.', status: 'fix', flow: ['dbB>dbA'], badges: { dbA: 'pg_rewind' } },
        { text: 'The business owner decides each orphan: replay it, merge it, refund the customer, or discard it. IDs that are never reused, such as universally unique identifiers (UUIDs) or sequences with a region prefix, make this safe.', status: 'tradeoff', nodes: ['oncall'], badges: { oncall: '312 rows to review' } },
        { text: 'Failback is a <b>planned switchover</b> in a quiet hour: stop new writes, wait for the lag to reach 0, promote A, switch DNS. A controlled switchover has RPO 0, because you wait for replication to catch up.', status: 'correct', flow: ['dbB>dbA', 'dns>appA'], ok: ['dbA', 'appA'], badges: { dbA: ['primary again', 'ok'] }, tone: 'ok' },
        { text: '<b>Failback is a planned job, not an emergency.</b> Rebuild the old primary as a standby, settle the orphaned writes with the business, then switch at a quiet time. <b>Wrong:</b> restarting the old primary as a writer, which leaves two versions of the data.', status: 'choose', nodes: ['dbA', 'dbB'], badges: { dbA: ['standby first', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Start from the business impact analysis: what does one hour of downtime cost, and what does one hour of lost data cost? Then pick the cheapest setup that meets both numbers, separately for each tier of service.', status: 'choose', nodes: ['oncall'], badges: { oncall: ['per tier', 'info'] } },
        { text: '<b>Backup &amp; restore:</b> choose it for internal tools and analytics (tier 2 and below), where an RTO of hours is fine. It is the cheapest. Do not rely on it alone for payments or login.', status: 'correct', nodes: ['backup', 'vault'], ok: ['backup', 'vault'], badges: { backup: ['RTO hours', 'info'] }, tone: 'ok' },
        { text: '<b>Pilot light or warm standby:</b> choose one for core features (tier 1). Pilot light is cheaper, and its application servers must start first. Warm standby costs more, recovers in minutes, and you know it works because it takes test traffic.', status: 'correct', nodes: ['appB', 'dbB'], ok: ['appB', 'dbB'], badges: { appB: ['RTO minutes', 'ok'] }, tone: 'ok' },
        { text: '<b>Active/active:</b> choose it only for services that cannot be down for minutes (tier 0) and whose data can be split between regions without conflicts. It has the highest cost and complexity.', status: 'tradeoff', nodes: ['appA', 'appB'], ok: ['appA', 'appB'], badges: { appB: ['about 2× cost', 'warn'] } },
        { text: '<b>Replication:</b> choose asynchronous with a lag alert for most data. Choose synchronous for money and ledgers, and accept slower commits. <b>Failover decision:</b> automatic inside a region; a person between regions, unless the RTO forbids it.', status: 'correct', nodes: ['dbA', 'dbB', 'dcs'], ok: ['dbA', 'dbB'] },
        { text: '<b>Never:</b> backups nobody has restored; backups in the same account as production; a standby treated as a backup; automatic failover without fencing; one RTO for every service.', status: 'wrong', nodes: ['backup', 'dcs'], err: ['backup'], badges: { backup: ['untested = no backup', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are designing recovery for the two-region service in the diagram. Pick one option in each row, then read the meters and the verdict below them. A green bar is good and a red bar is bad. The four strategies come from the AWS disaster recovery whitepaper, and the replication modes from Postgres and Patroni. The meter values are <em>illustrative estimates</em> that follow the reasoning on this page; measure your own in drills.',
    diagram: null,
    meterHelp: {
      'Downtime (RTO, estimate)': 'How long users are without the service after region A fails. Lower is better.',
      'Data lost (RPO)': 'How much of the most recent writes is missing after recovery. Lower is better; 0 is best.',
      'Commit latency added': 'Extra time every write takes on a normal day because it waits for another copy. Lower is better.',
      'Cost vs one region': 'Running cost compared with a single region (1×). Lower is better.',
      'Complexity': 'How much there is to build, operate and get wrong. Lower is better.',
      'Split-brain risk': 'The chance that two databases both accept writes as primary, so the data diverges. Lower is better.',
      'Confidence it works': 'How sure you can be that the plan works on the day, based on how recently it was practised. Higher is better.'
    },
    controls: [
      { id: 'strategy', label: 'What already runs in region B (DR strategy)', hint: 'More running in the second region means a faster recovery and a higher bill.', type: 'seg', value: 'warm', options: [
        { v: 'backup', l: 'Backup & restore', hint: 'Only backups are kept in region B. Cheapest. Recovery takes hours: you create servers and restore the data.' },
        { v: 'pilot', l: 'Pilot light', hint: 'The database is replicated live, but the application servers are off. Cheap. Recovery waits for the servers to start.' },
        { v: 'warm', l: 'Warm standby', hint: 'A small working copy of everything runs all the time and is scaled up. Recovery in minutes. Costs more.' },
        { v: 'active', l: 'Active/active', hint: 'Both regions serve users at full size. The fastest recovery and the most expensive; writes in two places can conflict.' }] },
      { id: 'repl', label: 'How the database copies writes to region B', hint: 'Whether a write waits for the copy decides how much data a disaster can lose.', type: 'seg', value: 'async', options: [
        { v: 'async', l: 'Asynchronous', hint: 'A write does not wait for the standby. Fast. The last moments of writes can be lost (RPO = the lag).' },
        { v: 'quorum', l: 'Wait for the first of 2 standbys', hint: 'A write waits for whichever of a local and a remote standby confirms first, usually the local one (a semi-synchronous quorum). No loss if one server dies; losing the whole region can still lose the lag.' },
        { v: 'sync', l: 'Synchronous to region B', hint: 'Every write waits for region B. Nothing is lost (RPO 0), but each commit is slower by one round trip, and writes stop if B cannot be reached.' }] },
      { id: 'failover', label: 'Who decides to fail over', hint: 'Switching regions by mistake is costly, so the question is who is trusted to decide.', type: 'seg', value: 'manual', options: [
        { v: 'manual', l: 'A person (runbook)', hint: 'An incident commander confirms the disaster and runs the steps. Slower, with fewer false alarms.' },
        { v: 'auto', l: 'Automatic', hint: 'Health checks and a leader lock switch without waiting for anyone. Faster, but a network cut can produce two primaries unless the old one is fenced.' }] },
      { id: 'drill', label: 'How often recovery is practised (drills)', hint: 'A drill is a rehearsal of the failover or the restore, with the real times measured.', type: 'seg', value: 'quarter', options: [
        { v: 'never', l: 'Never', hint: 'The plan has never been run. Nobody knows whether it works.' }, { v: 'year', l: 'Yearly', hint: 'Once a year. The runbook is probably out of date by the time it is needed.' }, { v: 'quarter', l: 'Quarterly', hint: 'Every three months. Good confidence for a moderate effort.' }, { v: 'month', l: 'Monthly', hint: 'Every month. The highest confidence and a practised team; it costs engineering time.' }] }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const fmtMin = (m) => m < 1 ? Math.round(m * 60) + ' s' : m < 120 ? Math.round(m) + ' min' : (m / 60).toFixed(1) + ' h';
      const base = { backup: { rto: 240, cost: 1.1, cx: 0.25 }, pilot: { rto: 35, cost: 1.3, cx: 0.45 }, warm: { rto: 12, cost: 1.6, cx: 0.55 }, active: { rto: 1.5, cost: 2.1, cx: 0.85 } }[s.strategy];
      let rto = base.rto + (s.failover === 'manual' ? 15 : 1);
      if (s.drill === 'never') rto *= 2.5; else if (s.drill === 'year') rto *= 1.5; else if (s.drill === 'month') rto *= 0.9;
      // RPO in seconds
      let rpoS;
      if (s.strategy === 'backup') rpoS = 15 * 60; // WAL push / snapshot interval (estimate)
      else rpoS = s.repl === 'async' ? 2 : 0;
      const quorumNote = s.repl === 'quorum' && s.strategy !== 'backup';
      let cost = base.cost + (s.repl === 'sync' ? 0.1 : s.repl === 'quorum' ? 0.15 : 0) + (s.drill === 'month' ? 0.05 : 0);
      let cx = base.cx + (s.failover === 'auto' ? 0.15 : 0) + (s.repl !== 'async' ? 0.1 : 0);
      if (s.strategy === 'active' && s.repl === 'async') cx += 0.05;
      let sb = 0.1;
      if (s.failover === 'auto') sb += 0.35;
      if (s.strategy === 'active') sb += 0.3;
      if (s.repl === 'sync') sb -= 0.1;
      if (s.strategy === 'backup') sb = 0.05;
      const conf = { never: 0.1, year: 0.45, quarter: 0.75, month: 0.9 }[s.drill];
      const latency = s.strategy === 'backup' ? 0 : s.repl === 'sync' ? 70 : s.repl === 'quorum' ? 2 : 0;
      const metrics = [
        { k: 'Downtime (RTO, estimate)', v: '≈ ' + fmtMin(rto), s: clamp(1 - Math.log10(Math.max(rto, 1)) / Math.log10(1000)) },
        { k: 'Data lost (RPO)', v: rpoS === 0 ? (s.repl === 'quorum' ? '0 if one server dies; losing region A can still lose the lag' : '0 (committed = replicated)') : rpoS < 60 ? '≈ ' + rpoS + ' s of writes' : '≈ ' + Math.round(rpoS / 60) + ' min of writes', s: rpoS === 0 ? 1 : clamp(1 - Math.log10(rpoS + 1) / 3.2) },
        { k: 'Commit latency added', v: latency ? '+' + latency + ' ms per commit' : 'none', s: clamp(1 - latency / 100), hint: latency === 70 ? 'one round trip between regions' : '' },
        { k: 'Cost vs one region', v: '≈ ' + cost.toFixed(1) + '×', s: clamp(1 - (cost - 1) / 1.3), hint: 'rule of thumb' },
        { k: 'Complexity', v: cx > 0.8 ? 'high' : cx > 0.5 ? 'medium' : 'low', s: clamp(1 - cx) },
        { k: 'Split-brain risk', v: sb > 0.5 ? 'high without fencing' : sb > 0.25 ? 'moderate: needs fencing' : 'low', s: clamp(1 - sb) },
        { k: 'Confidence it works', v: { never: 'untested', year: 'stale', quarter: 'good', month: 'high' }[s.drill], s: conf }
      ];
      const notes = [];
      if (s.strategy === 'backup') notes.push('Backup &amp; restore: the RPO is the time between backups or log uploads, and the RTO is mostly <b>creating servers + the restore</b> (size ÷ speed). It is the cheapest, and the AWS whitepaper notes it is the usual starting point.');
      if (s.strategy === 'pilot') notes.push('Pilot light: the database is replicated live, but the application servers must be <b>started</b>. That needs the cloud control plane (its management interface) to work during a regional event.');
      if (s.strategy === 'warm') notes.push('Warm standby: a small but working copy that takes test traffic, so you know it works. Scale-up is the main RTO cost.');
      if (s.strategy === 'active') notes.push('Active/active: both regions take writes, so you need <b>conflict handling</b> (each user or region owns its own data, or a database that stays consistent across regions) and capacity for 100% of the traffic in each region.');
      if (s.repl === 'sync' && s.strategy !== 'backup') notes.push('Synchronous replication to a remote region gives RPO 0, but every commit waits for one round trip between the regions (≈ 70 ms is an <em>illustrative</em> figure for the US east and west coasts), and writes <b>stop</b> if the standby cannot be reached, unless you allow a fallback.');
      if (quorumNote) notes.push('<code>synchronous_standby_names = \'ANY 1 (local, remote)\'</code>: commits wait for whichever standby answers first, usually the local one. RPO 0 when one <b>server</b> is lost, but losing the whole region can still lose the lag window to region B.');
      if (s.repl !== 'async' && s.strategy === 'backup') notes.push('The replication mode has no effect with backup &amp; restore: there is no live standby.');
      if (s.failover === 'auto') notes.push('Automated failover needs <b>fencing</b> (a leader lock that expires, in the distributed configuration store, and a watchdog) and a quorum placed in three locations. Otherwise a network cut can produce two primaries.');
      if (s.drill === 'never') notes.push('Never drilled: GitLab in 2017 discovered during the incident that its backup procedures did not work. Assume the RTO is unknown.');
      let verdict;
      if (s.drill === 'never') verdict = '❌ <b>Bad for every service: untested recovery is a hope, not a plan.</b> Whatever the design, nobody knows whether it works. <b>To fix it:</b> run a restore test and a failover drill before you quote any RTO, then keep drilling at least quarterly.';
      else if (s.strategy === 'active' && s.repl === 'async' && s.failover === 'auto') verdict = '⚠ <b>Risky for data that must not be lost or duplicated.</b> Active/active with asynchronous writes loses writes or produces conflicts on failover. <b>To fix it:</b> give each key (for example each user) one owning region, or use a database designed to reach agreement across regions.';
      else if (s.strategy === 'backup' && s.drill !== 'year') verdict = '👍 <b>Good for internal tools and analytics (tier 2–3).</b> Cheap and simple, as long as the business owner accepts hours of downtime and minutes of lost data. <b>Bad for payments or login:</b> choose warm standby there.';
      else if (s.strategy === 'warm' || s.strategy === 'pilot') verdict = '✅ <b>Good for core features (tier 1): the usual best value.</b> The AWS whitepaper notes that pilot light or warm standby often meet both the RTO and the cost criteria.' + (s.drill === 'year' ? ' <b>To improve it:</b> drill more often than yearly, or the runbook goes out of date.' : '');
      else if (s.strategy === 'active') verdict = '👍 <b>Good only for services that cannot be down for minutes (tier 0).</b> The lowest RTO, with the highest cost and complexity. <b>For anything less critical:</b> choose warm standby and save the money.';
      else verdict = '⚠ <b>Weak: with yearly drills the runbook is probably out of date.</b> <b>To fix it:</b> drill at least quarterly before you trust the RTO.';
      const off = s.strategy === 'backup';
      return {
        metrics, verdict, notes,
        labels: {
          appB: { label: 'App region B', sub: { backup: 'not deployed', pilot: 'off (0 instances)', warm: 'warm: 25% size', active: 'active: 100%' }[s.strategy] },
          dbB: { label: off ? 'Restore target' : 'Postgres standby', sub: off ? 'from backup' : s.repl === 'sync' ? 'sync (RPO 0)' : s.repl === 'quorum' ? 'quorum member' : 'async, lag ~2 s' },
          oncall: { label: s.failover === 'manual' ? 'Incident cmdr' : 'Automation', sub: s.failover === 'manual' ? 'declares DR' : 'Patroni + health checks' }
        },
        flow: s.strategy === 'active' ? ['users>dns', ['dns>appA', 'dns>appB'], ['appA>dbA', 'appB>dbB'], 'dbA>dbB'] : off ? ['users>dns', 'dns>appA', 'appA>dbA', 'dbA>backup', 'backup>vault'] : ['users>dns', 'dns>appA', 'appA>dbA', 'dbA>dbB', 'dbA>backup'],
        warn: s.failover === 'auto' && s.strategy !== 'backup' ? ['dcs'] : [],
        err: s.drill === 'never' ? ['oncall'] : [],
        ok: s.drill === 'month' ? ['vault'] : [],
        badges: { dbB: [off ? 'RPO ' + fmtMin(rpoS / 60) : rpoS === 0 ? 'RPO 0' : 'RPO ~2 s', rpoS === 0 ? 'ok' : 'warn'], appB: ['RTO ' + fmtMin(rto), rto < 30 ? 'ok' : rto < 120 ? 'warn' : 'err'] }
      };
    }
  },

  widget: {
    title: 'Fail a region: watch the RTO and RPO clocks',
    caption: 'Two regions. The application and its Postgres primary run in <b>region A</b>; region B holds whatever the chosen strategy keeps there. The dots moving between the databases are writes being replicated. Two clocks measure the result: <b>RTO</b>, the time users are without service, and <b>RPO</b>, the committed transactions that are lost. Try this order: keep <b>Warm standby</b> with asynchronous replication and press <b>Fail region A</b>. The RTO clock runs through detection, the decision, scale-up and the DNS switch, and the writes still on their way turn red: they are <b>lost</b>. Then choose <b>synchronous</b> replication and fail the region again: nothing is lost, at the price of slower commits. Compare <b>Backup &amp; restore</b> (hours, cheapest) with <b>Active/active</b> (minutes, dearest). Last, press <b>Fail back</b> to see the orphaned writes reconciled. The log says after each run what kind of service that result is acceptable for. Phase durations are <em>illustrative estimates</em>; the bars show relative cost.'
  },

  realWorld: {
    intro: 'The vocabulary comes from AWS and the Postgres ecosystem; the lessons come from public postmortems. Numbers are quoted from the linked sources.',
    timeline: [
      { when: 'current', who: 'AWS (DR whitepaper)', title: 'Four strategies on a cost / RTO curve', text: 'AWS\'s whitepaper "Disaster Recovery of Workloads on AWS" describes <b>backup &amp; restore, pilot light, warm standby and multi-site active/active</b>, from cheapest and slowest to most expensive with the lowest RTO and RPO, and recommends the more active ones when a disaster could take out a whole Region.', src: 0 },
      { when: 'current', who: 'AWS (DR whitepaper)', title: 'Pick by RTO and cost together', text: 'The business continuity section notes that pilot light or warm standby often meet both the RTO and the cost criteria, while the other two are either too slow or too costly for most workloads.', src: 1 },
      { when: 'Jan 2017', who: 'GitLab.com', title: 'Database deleted, backups did not work', text: 'While fixing replication, an engineer removed about <b>300 GB</b> of data from the primary. The daily <code>pg_dump</code> uploads to S3 had been failing because of a Postgres <b>version mismatch</b>, so the bucket was empty. GitLab restored from a staging snapshot and lost database changes made between <b>17:20 and 00:00 UTC</b>.', src: 2 },
      { when: 'Feb 2017', who: 'GitLab.com', title: 'Public write-up and follow-ups', text: 'GitLab documented the incident in public as it happened and listed which of its backup and replication mechanisms had failed, then tracked every follow-up in a public issue. It is the canonical lesson that <b>backups must be restore-tested</b>.', src: 3 },
      { when: 'Mar 2021', who: 'OVHcloud', title: 'Strasbourg fire destroys SBG2', text: 'A fire in the early hours of 10 March 2021 destroyed the SBG2 data centre and damaged SBG1; the rest of the Strasbourg campus was shut down. Any backup kept <b>on the same campus</b> shared the fate of production.', src: 4 },
      { when: 'Mar 2022', who: 'OVHcloud (fire report)', title: 'What the investigation found', text: 'The fire service report found SBG2 had <b>no automatic fire extinguishing system</b> and no electrical cut-off. Physical site design is part of every provider\'s blast radius, which is why off-site copies matter.', src: 5 },
      { when: 'Dec 2021', who: 'AWS us-east-1', title: 'Control planes fail, data planes keep going', text: 'Network congestion on AWS\'s internal network impaired EC2 APIs and other services. <b>Route 53 APIs were impaired from 7:30 AM to 2:30 PM PST</b>, so customers could not change DNS records, but existing records kept answering. Failover that needs a DNS <i>change</i> or new instances during a regional event can fail.', src: 6 },
      { when: 'current', who: 'AWS (fault isolation)', title: 'Static stability', text: 'AWS recommends pre-provisioning capacity rather than relying on a control plane to launch replacements during a failure. For DR: prefer warm standby with capacity already running, and failover mechanisms that are <b>data-plane</b> actions.', src: 7 },
      { when: 'current', who: 'Amazon Aurora', title: 'Global Database: seconds, not zero', text: 'AWS markets an effective <b>RPO of 1 second and RTO under 1 minute</b>. The user guide is more careful: a cross-Region failover has a non-zero RPO "measured in seconds", and RTO can be "in the order of minutes".', src: 8 },
      { when: 'current', who: 'Patroni (open source)', title: 'Bounded data loss on automatic failover', text: 'Patroni\'s <code>maximum_lag_on_failover</code> limits how far behind a replica may be and still be promoted; <code>synchronous_mode</code> ensures committed transactions are not lost on failover, at the cost of write availability when no sync standby is available.', src: 10 }
    ],
    lessons: [
      'Set RTO and RPO <b>per tier</b> from business impact, and get the owner to sign them.',
      'Replicas protect against site loss; only <b>backups with PITR</b> protect against deletion and corruption.',
      'Keep a copy in <b>another account, another region, immutable</b>.',
      'Make failover a <b>data-plane</b> action with capacity already running; control planes are often impaired during big events.',
      '<b>Drill it.</b> The measured RTO is the only real one.'
    ],
    sources: [
      { title: 'Disaster recovery options in the cloud', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html', pub: 'AWS whitepaper: Disaster Recovery of Workloads on AWS' },
      { title: 'Business Continuity Plan (BCP)', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/business-continuity-plan-bcp.html', pub: 'AWS whitepaper: Disaster Recovery of Workloads on AWS' },
      { title: 'Postmortem of database outage of January 31', url: 'https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/', pub: 'GitLab blog, 10 Feb 2017' },
      { title: 'GitLab.com database incident', url: 'https://about.gitlab.com/2017/02/01/gitlab-dot-com-database-incident/', pub: 'GitLab blog, 1 Feb 2017' },
      { title: 'OVH data centre in Strasbourg on fire', url: 'https://www.theregister.com/2021/03/10/ovh_strasbourg_fire/', pub: 'The Register, 10 Mar 2021' },
      { title: 'OVHcloud fire report', url: 'https://www.theregister.com/2022/03/22/ovhcloud_fire_datacenter_report/', pub: 'The Register, 22 Mar 2022' },
      { title: 'Summary of the AWS Service Event in the Northern Virginia (US-EAST-1) Region', url: 'https://aws.amazon.com/message/12721/', pub: 'AWS, December 2021' },
      { title: 'Static stability', url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/static-stability.html', pub: 'AWS whitepaper: AWS Fault Isolation Boundaries' },
      { title: 'Amazon Aurora Global Database', url: 'https://aws.amazon.com/rds/aurora/global-database/', pub: 'AWS product page' },
      { title: 'Using switchover or failover in an Amazon Aurora global database', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html', pub: 'Amazon Aurora User Guide' },
      { title: 'Replication modes', url: 'https://patroni.readthedocs.io/en/latest/replication_modes.html', pub: 'Patroni documentation' },
      { title: 'Dynamic configuration settings', url: 'https://patroni.readthedocs.io/en/latest/dynamic_configuration.html', pub: 'Patroni documentation' },
      { title: 'Continuous Archiving and Point-in-Time Recovery (PITR)', url: 'https://access.crunchydata.com/documentation/postgresql15/15.2/continuous-archiving.html', pub: 'PostgreSQL 15 documentation (Crunchy Data mirror)' },
      { title: 'Write Ahead Log: synchronous_standby_names', url: 'https://www.postgresql.org/docs/current/interactive/runtime-config-wal.html', pub: 'PostgreSQL documentation' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Strategy', '<b>Backup &amp; restore / pilot light</b>: cheap, a recovery time (RTO) of hours, or tens of minutes', '<b>Warm standby / active-active</b>: RTO of minutes, 1.5–2×+ the cost (<em>estimate</em>)', 'Decide from the business impact analysis: the cost of an hour down against the yearly cost of the standby'],
      ['Replication', '<b>Asynchronous</b>: no extra commit latency; data lost (RPO) = the lag, in seconds', '<b>Synchronous</b>: RPO 0; every commit pays one round-trip time (RTT) between regions, and writes stall if the standby is gone', 'Synchronous for money and ledgers in nearby regions; asynchronous with lag alerts for most data'],
      ['Failover trigger', '<b>Manual</b>: a person confirms; fewer false failovers', '<b>Automated</b>: faster, but needs fencing and a quorum (a majority vote) spread over 3 sites', 'Automate inside a region (Patroni across zones); keep failover between regions a human decision unless the RTO demands otherwise'],
      ['Traffic switch', '<b>DNS failover</b>: simple; clients follow when the time to live (TTL) expires, and some cache for longer', '<b>Global anycast load balancer</b> (one address served from many places): almost instant, but one more critical dependency', 'DNS with a TTL of 60 s for most; a global load balancer when seconds matter'],
      ['Writes in several regions', '<b>Single writer + standby</b>: no conflicts, but a failover is needed', '<b>Several writers</b>: data split by key, or a database that reaches agreement across regions (consensus), such as Spanner or distributed SQL', 'Several writers only when an RTO near 0 is a hard need and the data model allows splitting'],
      ['Backups', '<b>Snapshots in the same account</b>: fast restores', '<b>Immutable copies in another account</b>: survive ransomware and a compromised administrator', 'Both: local for speed, immutable remote for survival (the 3-2-1 rule: three copies, two kinds of storage, one off-site)']
    ]
  },
  failures: [
    { f: 'Backups that were never restored', detect: 'There is no record of a restore test in the last month. The backup job "succeeds" with tiny output files.', fix: 'An automated restore test starts a database from the backup, runs checks and records the measured recovery time. Alert when the test is missing or slow.' },
    { f: 'Backups inside the blast radius (the area one failure can take out)', detect: 'The backup bucket is in the same region, account or campus as production. The same administrator credentials can delete both.', fix: 'The 3-2-1 rule: three copies, two kinds of storage, one off-site. Plus an immutable copy (Object Lock, also called write once, read many (WORM)) in a separate account.' },
    { f: 'Replication mistaken for backup', detect: 'The plan has a standby but no point-in-time recovery (PITR). A bad migration would be copied to the standby at once.', fix: 'Continuous archiving of the write-ahead log (WAL) with pgBackRest or WAL-G, kept long enough to notice the mistake.' },
    { f: 'Split brain (two primaries) after an automated failover', detect: 'Two nodes report <code>pg_is_in_recovery() = false</code>. Both take writes, and IDs conflict.', fix: 'A leader lock with a time to live (TTL) in the distributed configuration store (DCS), a watchdog, a quorum in three locations, and fencing of the old primary before promotion.' },
    { f: 'Failover depends on a broken control plane (the management interface of the cloud)', detect: 'The drill only works when all cloud APIs are healthy. The runbook says "launch instances" or "edit DNS record".', fix: 'Static stability: capacity that is already running, DNS records with health checks that switch without API calls, and routing controls that work through the data plane.' },
    { f: 'DNS TTL and client caching longer than the RTO', detect: 'Traffic still reaches the dead region minutes after the switch. Java virtual machines (JVMs) or mobile clients cache DNS answers.', fix: 'TTL ≤ 60 s on failover records, set the JVM setting <code>networkaddress.cache.ttl</code>, and make clients look the name up again when they retry.' },
    { f: 'Failback without reconciliation', detect: 'The old primary was restarted as a writer. Customers report missing or duplicate orders.', fix: 'Rebuild the old primary as a standby (<code>pg_rewind</code>), export the orphaned writes, reconcile them with the business, then do a planned switchover.' }
  ],
  interview: [
    { q: 'Define RTO and RPO, and give an example where they differ a lot.', a: '<p><b>RTO</b> (recovery time objective) is the maximum acceptable time until the service is usable again. <b>RPO</b> (recovery point objective) is the maximum acceptable data loss, measured as time before the disruption.</p><p>They are independent. A search index can have RTO 15 min but RPO 24 h (rebuild from source). A payments ledger may accept RTO 1 h but needs RPO 0. A common misreading is that RPO is "how old the backup is": it is the <b>worst-case</b> gap, so with daily backups RPO is 24 h, not "last night".</p>', lvl: 'core' },
    { q: 'Walk through the four AWS DR strategies.', a: '<ul><li><b>Backup &amp; restore</b>: only data in the recovery region; rebuild infrastructure from code and restore. Recovery time objective (RTO): hours. Recovery point objective (RPO): the backup interval. Cheapest.</li><li><b>Pilot light</b>: data replicated live, core infrastructure defined, app servers off. RTO tens of minutes.</li><li><b>Warm standby</b>: a scaled-down working copy taking test traffic. RTO minutes, mainly scale-up.</li><li><b>Multi-site active/active</b>: both regions serve production. RTO near zero, the highest cost, and you need a plan for writes in two regions at once.</li></ul><p>Choose the cheapest one that meets the tier\'s RTO/RPO.</p>', lvl: 'core' },
    { q: 'How do you set RTO and RPO for a company with 80 services?', a: '<p>Run a <b>business impact analysis</b> with the owners: cost per hour of downtime (revenue, credits owed under the service level agreement (SLA), regulatory fines), cost of lost data, dependencies. Group services into <b>tiers</b> (for example tier 0: payments, login; tier 3: internal reporting), with one strategy per tier and one recovery time objective (RTO) and recovery point objective (RPO) per tier.</p><p>Watch dependencies: a tier 0 service that calls a tier 2 service is really tier 2. Then compare the yearly cost of the standby with expected loss (probability × impact) and get the owner to sign.</p>', lvl: 'core' },
    { q: 'Synchronous vs asynchronous replication: what does each mean for RPO and latency?', a: '<p><b>Async</b>: the primary commits locally and ships its write-ahead log (WAL) afterwards. No added latency. The recovery point objective (RPO) is the replication lag: usually under a second, more under load.</p><p><b>Sync</b>: the commit waits until a standby confirms it has the WAL (<code>synchronous_commit = on</code> waits for flush, <code>remote_apply</code> for replay). RPO 0 for that standby, but each commit pays the round trip, and if no sync standby is available writes block.</p><p>A middle ground is a <b>quorum</b>: <code>ANY 1 (local, remote)</code> waits for whichever answers first.</p>', fu: 'Does sync replication protect against a DROP TABLE? (No: it replicates the mistake. You need point-in-time recovery, PITR.)', lvl: 'core' },
    { q: 'What is point-in-time recovery and how is it implemented in Postgres?', a: '<p>Take a <b>base backup</b> and archive every segment of the write-ahead log (WAL) continuously (<code>archive_command</code>, usually via pgBackRest or WAL-G). To recover, restore the base backup, create <code>recovery.signal</code>, set <code>restore_command</code> and <code>recovery_target_time</code>, and Postgres replays WAL up to that moment.</p><p>The recovery point objective (RPO) is how much WAL had not been archived yet: minutes, or seconds with <code>archive_timeout</code> or streaming to the repo. The recovery time objective (RTO) is restore time plus replay time, which you only know by testing.</p>', lvl: 'core' },
    { q: 'What is split brain and how does Patroni prevent it?', a: '<p>Split brain is two primaries accepting writes after a network partition (the two sides cannot reach each other). Patroni keeps a <b>leader key with a time to live (TTL)</b> in a consensus store (etcd, Consul, ZooKeeper), so the key expires unless renewed. The primary must renew it every loop; if it cannot, it demotes itself before the TTL expires. Only a node that acquires the key can promote.</p><p>Add a <b>watchdog</b> so a hung Patroni process causes a reboot, place the members of that store, the distributed configuration store (DCS), in <b>three</b> failure domains, and fence the old primary (stop it, cut its network, or revoke its storage) before trusting the new one.</p>', lvl: 'deep' },
    { q: 'Your DR plan fails over by updating a DNS record. What can go wrong?', a: '<ul><li>The DNS <b>control plane</b> may be impaired during the same event: in AWS\'s December 2021 us-east-1 event, Route 53 APIs were impaired for about 7 hours while existing records kept answering. Prefer health-checked failover records that flip on their own.</li><li><b>Times to live (TTLs)</b> and client caches (the Java virtual machine (JVM), mobile apps, corporate resolvers) delay the switch beyond the TTL.</li><li>Detection itself: health checks must test the real dependency path, not a static page.</li></ul>', lvl: 'deep' },
    { q: 'Why is replication not a backup? Use a real incident.', a: '<p>Replication copies every change, including the wrong ones, within seconds. In the GitLab.com incident of January 2017 an engineer deleted the data directory on the primary while working on replication; the daily <code>pg_dump</code> had been failing due to a version mismatch, and GitLab ended up restoring a staging snapshot and lost roughly six hours of changes.</p><p>Lessons: keep backups that allow point-in-time recovery (PITR), store them outside the blast radius, and <b>restore-test them automatically</b>.</p>', lvl: 'core' },
    { q: 'How would you design failback after a regional failover?', a: '<ol><li>Do not restart the old primary as a writer: it may hold writes that never reached the new one.</li><li>Extract the orphaned changes (from the write-ahead log (WAL) or logical decoding) into a reconciliation table.</li><li>Rebuild the old site as a standby of the new primary (<code>pg_rewind</code> or new base backup).</li><li>Reconcile the orphans with the business owner.</li><li>Do a <b>planned switchover</b> in a quiet window: drain, wait for lag 0, promote, flip traffic. Planned switchovers have a recovery point objective (RPO) of 0.</li></ol>', lvl: 'deep' },
    { q: 'When would you choose active/active over warm standby?', a: '<p>Only when a recovery time objective (RTO) of minutes is unacceptable <b>and</b> the data model allows it: writes partitioned by key (each user has a home region), or a database built for multi-region consensus. Cost is roughly 2× or more and every feature must handle multi-region semantics (see <a href="cap-pacelc.html">CAP / PACELC</a>).</p><p>For most systems, warm standby with a 15–30 min RTO is far cheaper and simpler, and the remaining risk is managed with drills.</p>', lvl: 'deep' },
    { q: 'Tell me about a time you improved a team\'s disaster recovery.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><p><b>Situation:</b> Our order service had a documented recovery time objective (RTO) of 1 h, but nobody had ever failed over; backups ran nightly to the same account.</p><p><b>Task:</b> Prove or fix the RTO before a regulatory audit.</p><p><b>Action:</b> I ran a game day in staging: the restore took 3 h 40 min, mostly replay of the write-ahead log (WAL), and two runbook steps referenced deleted scripts. We added a Patroni standby in a second region, cross-account immutable backups with pgBackRest, and a weekly automated restore test that reports the measured RTO.</p><p><b>Result:</b> The next quarterly drill measured RTO 22 min and a recovery point (RPO) of about 2 s; the audit passed and the drill is now a standing quarterly event.</p>', lvl: 'core' },
    { q: 'How do you convince leadership to pay for warm standby?', a: '<p>Turn it into money and risk they own: <b>cost per hour down</b> × realistic outage duration with today\'s plan (measured, from a drill) vs the yearly cost of the standby. Show the tiers, so only tier 0–1 pay for it. Cite public incidents (OVHcloud 2021, AWS us-east-1 2021) as plausibility, not fear.</p><p>Offer options with an explicit recovery time objective (RTO), recovery point objective (RPO) and cost, and let the business owner choose and sign. Then commit to drills so the money buys a measured result.</p>', lvl: 'core' }
  ],
  code: [
    {
      title: 'Patroni + Postgres: quorum sync, WAL archiving with pgBackRest', lang: 'yaml',
      code: `# patroni.yml (excerpt) — one cluster spanning two regions
scope: orders
name: pg-a1
etcd3:
  hosts: etcd-a:2379,etcd-b:2379,etcd-c:2379   # 3 sites: A, B, tie-breaker
bootstrap:
  dcs:
    ttl: 30                       # leader lock lifetime (s)
    loop_wait: 10
    retry_timeout: 10             # loop_wait + 2*retry_timeout <= ttl
    maximum_lag_on_failover: 1048576   # don't promote a replica > 1 MiB behind
    synchronous_mode: true        # only a sync standby may be auto-promoted
    synchronous_node_count: 1
    postgresql:
      use_pg_rewind: true
      parameters:
        wal_level: replica
        synchronous_commit: "on"
        archive_mode: "on"
        archive_command: "pgbackrest --stanza=orders archive-push %p"
        archive_timeout: 60       # force a segment switch at least every 60 s
        max_wal_senders: 10
postgresql:
  recovery_conf:
    restore_command: "pgbackrest --stanza=orders archive-get %f %p"
watchdog:
  mode: required                  # refuse to lead without /dev/watchdog
  device: /dev/watchdog
  safety_margin: 5
# Without Patroni, the plain-Postgres equivalent of quorum commit is:
#   synchronous_standby_names = 'ANY 1 (pg_a2, pg_b1)'`,
      note: 'With <code>synchronous_mode</code>, Patroni manages <code>synchronous_standby_names</code> itself. Use <code>synchronous_node_count</code> and a local + remote standby to get quorum behaviour. Put the pgBackRest repository in another region and account, with object lock enabled on the bucket.'
    },
    {
      title: 'Point-in-time recovery to just before a bad DELETE', lang: 'bash',
      code: `#!/usr/bin/env bash
# Restore the 'orders' cluster on a fresh host to 17:19:59 UTC (Postgres 15+).
set -euo pipefail
PGDATA=/var/lib/postgresql/15/main
TARGET="2026-11-10 17:19:59+00"

systemctl stop postgresql
rm -rf "\${PGDATA:?}"/*

# 1. Restore the newest base backup taken before TARGET and write the
#    recovery settings (restore_command, recovery_target_time) for us.
pgbackrest --stanza=orders --delta \\
  --type=time --target="$TARGET" --target-action=promote \\
  --target-exclusive restore

# pgBackRest writes to postgresql.auto.conf and creates recovery.signal:
#   restore_command = 'pgbackrest --stanza=orders archive-get %f "%p"'
#   recovery_target_time = '2026-11-10 17:19:59+00'
#   recovery_target_action = 'promote'

# 2. Start: Postgres replays archived WAL up to TARGET, then promotes.
systemctl start postgresql
until psql -Atqc "select not pg_is_in_recovery()" | grep -q t; do sleep 5; done

# 3. Verify before sending traffic.
psql -Atc "select max(created_at) from orders"   # should be <= TARGET`,
      note: '<code>--target-exclusive</code> stops just before the target time, so the 17:20 deletion is not replayed. With WAL-G the steps are <code>wal-g backup-fetch $PGDATA LATEST</code>, then set <code>restore_command = \'wal-g wal-fetch %f %p\'</code> and <code>recovery_target_time</code> yourself and <code>touch recovery.signal</code>.'
    },
    {
      title: 'Python: automated restore test that reports measured RTO', lang: 'python',
      code: `import subprocess, time, json

STANZA, TARGET_RTO_S = "orders", 30 * 60

def run(cmd: str) -> str:
    return subprocess.run(cmd, shell=True, check=True,
                          capture_output=True, text=True).stdout.strip()

def restore_test() -> dict:
    t0 = time.monotonic()
    run("systemctl stop postgresql && rm -rf /var/lib/postgresql/15/main/*")
    run(f"pgbackrest --stanza={STANZA} --delta --type=default restore")
    t_restored = time.monotonic()
    run("systemctl start postgresql")
    while run("psql -Atqc 'select pg_is_in_recovery()'") != "f":
        time.sleep(5)                       # WAL replay to end of archive
    t_ready = time.monotonic()
    age = float(run("psql -Atqc \\"select extract(epoch from now() - max(created_at)) from orders\\""))
    rows = int(run("psql -Atqc 'select count(*) from orders'"))
    rto = t_ready - t0
    return {"measured_rto_s": round(rto), "restore_s": round(t_restored - t0),
            "replay_s": round(t_ready - t_restored), "rows": rows,
            "newest_row_age_s": round(age),
            "pass": rto <= TARGET_RTO_S and rows > 0}

if __name__ == "__main__":
    report = restore_test()
    print(json.dumps(report))               # ship to the dr_drill table / metrics
    raise SystemExit(0 if report["pass"] else 1)`,
      note: 'Run it on an isolated host on a schedule (e.g. weekly). <code>newest_row_age_s</code> approximates the RPO of the backup chain at test time. Alert if the job fails, is missing, or the measured RTO trends towards the target.'
    },
    {
      title: 'Spring Boot: read-only switch for a failover', lang: 'java',
      code: `// Degraded mode during a regional failover: serve reads from the promoted replica,
// reject writes with 503 until the new primary is verified.
// Expose it: management.endpoints.web.exposure.include=health,drmode (admin-only)
@Component
@Endpoint(id = "drmode")                 // GET / POST /actuator/drmode {"readOnly": true}
class DrModeEndpoint {
  private final AtomicBoolean readOnly = new AtomicBoolean(false);

  @ReadOperation
  Map<String, Object> mode() { return Map.of("readOnly", readOnly.get()); }

  @WriteOperation
  Map<String, Object> set(boolean readOnly) {
    this.readOnly.set(readOnly);
    return mode();
  }

  boolean isReadOnly() { return readOnly.get(); }
}

@Component
class ReadOnlyFilter extends OncePerRequestFilter {
  private final DrModeEndpoint dr;
  ReadOnlyFilter(DrModeEndpoint dr) { this.dr = dr; }

  @Override
  protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    boolean write = !HttpMethod.GET.matches(req.getMethod()) && !HttpMethod.HEAD.matches(req.getMethod());
    if (dr.isReadOnly() && write && !req.getRequestURI().startsWith("/actuator")) {
      res.setStatus(HttpStatus.SERVICE_UNAVAILABLE.value());
      res.setHeader(HttpHeaders.RETRY_AFTER, "120");
      res.setContentType("text/plain");
      res.getWriter().write("Read-only during failover, please retry later");
      return;
    }
    chain.doFilter(req, res);
  }
}`,
      note: 'Flip the switch from the runbook (or the failover script) before promoting the standby, and back after verification. Also set the read replica connection read-only so a missed path fails loudly.'
    }
  ],

  related: ['reliability-math', 'chaos-engineering', 'incident-management', 'slo-error-budgets', 'cap-pacelc', 'sd:distributed-sql', 'sd:object-storage']
});
