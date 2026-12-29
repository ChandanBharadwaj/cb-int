(function () {
  const dur = (s) => {
    if (!isFinite(s)) return '∞';
    if (s < 90) return Math.round(s) + ' s';
    if (s < 5400) return Math.round(s / 60) + ' min';
    if (s < 172800) return (s / 3600).toFixed(1) + ' h';
    return (s / 86400).toFixed(1) + ' days';
  };
  // effective rows/s of a batched backfill: workers × batch / batch time, minus the share of time spent throttled
  const rate = (v) => v.workers * v.batch / (v.batchMs / 1000) * (1 - v.throttle / 100);

  SD.register({
    slug: 'zero-downtime-migrations',
    domain: 4,
    title: 'Zero-Downtime State Migrations',
    examples: 'Expand/contract, gh-ost, pg_repack',
    tagline: 'Change the shape of a database table, or move billions of rows, <b>while users keep working</b>. Add the new shape first (expand), copy the old rows in small, paced batches that remember their position, switch reads and writes behind on/off switches, and only then remove the old shape (contract). Never let one schema-change statement lock a busy table.',
    tldr: {
      problem: 'Changing a table looks like one line of SQL. Statements that change the shape of a table are called <b>data definition language (DDL)</b>, for example <code>ALTER TABLE</code>. On a busy table, one such statement can take the strongest lock Postgres has (<b>ACCESS EXCLUSIVE</b>, which blocks even plain reads), make every other query wait in line behind it, rewrite gigabytes of data, and leave the old and the new version of the application disagreeing about the columns. Stopping the application for a "maintenance window" is not possible for a product that runs 24 hours a day.',
      idea: '<b>Expand → migrate → contract</b>, also called parallel change. <b>Expand:</b> add the new column or table next to the old one, in a way old code does not notice. <b>Migrate:</b> deploy code that works with both shapes, then <b>backfill</b> (copy the rows that already exist) in small batches, each saved on its own, with a <b>checkpoint</b> that records how far the copy has got. Slow the copy down when the read replicas (the read-only copies of the database) fall behind. Check the result, then switch reads and writes. <b>Contract:</b> remove the old shape in a later release.',
      insight: 'Zero downtime is not one trick. It is <b>many small steps that can each be undone</b>. Every step has a limit on how long it may wait for a lock (<code>lock_timeout</code>), a limit on the load it may add (throttling) and a way back. Most outages come from <b>queries queueing behind a lock</b>, not from the copy being slow.',
      numbers: [
        { v: '3 phases', l: 'expand · migrate · contract (Parallel Change, martinfowler.com bliki)' },
        { v: 'PG 11', l: 'since PostgreSQL (PG) version 11, ADD COLUMN with a constant default no longer rewrites the table (2018 release notes)' },
        { v: '~15 s', l: 'API downtime GoCardless traced to a lock queue during a planned migration' }
      ]
    },

    intro: {
      what: 'A relational database (DB) such as Postgres stores rows in tables, and every table has a fixed shape: its columns and their types. That shape is the <b>schema</b>. Changing it (add a column, rename one, split a table, move data to another database) is called a <b>migration</b>. The SQL statements that change a schema are called <b>data definition language (DDL)</b>; <code>ALTER TABLE</code> is the usual one.<br><br>On a live system a migration has three dangers. The first is <b>locks</b>. To change a table, Postgres must briefly lock it. Most schema changes need the strongest lock, <b>ACCESS EXCLUSIVE</b>, which blocks every other query on the table, even a plain read. The change itself is often instant, but the lock request must wait until every transaction that is using the table has finished. While it waits, <b>every new query lines up behind it</b>. This line is the <b>lock queue</b>, and it can freeze a table for minutes.<br><br>The second danger is <b>two versions of the code</b>. Servers are updated one at a time (a <b>rolling deploy</b>), so for some minutes old and new code run side by side. If the new schema only fits the new code, the old servers crash.<br><br>The third danger is <b>the rows that already exist</b>. Filling a new column for 800 million old rows is called a <b>backfill</b>. Doing it in one giant <code>UPDATE</code> holds locks on every row for a long time and floods the replicas. A <b>replica</b> is a read-only copy that follows the main database (the <b>primary</b>) by replaying its <b>write-ahead log (WAL)</b>, the list of every change. When writes arrive faster than a replica can replay them, it falls behind. That delay is <b>replica lag</b>, and users who read from the replica see old data.<br><br>A <b>zero-downtime migration</b> avoids all three with one pattern: <b>expand, migrate, contract</b>. First add the new shape next to the old one. Then move code and data over in small steps, so old and new code both work at every moment. Copy old rows in small batches, save the position after each batch (a <b>checkpoint</b>), and slow down when replicas lag (<b>throttling</b>). Only when nothing uses the old shape do you remove it.<br><br>Why it matters: each step is small and can be undone, so a mistake costs a minute and a flag flip, not an outage and a restore from backup.',
      analogy: {
        icon: '🛣️',
        title: 'Rebuilding a motorway without closing it',
        text: 'Engineers first build the new lanes next to the old ones (expand). Traffic keeps flowing on the old lanes while the new ones are paved section by section, at night, when traffic is light (throttled backfill). Then cones shift cars over a lane at a time (switch reads and writes), and only when nobody uses the old lanes are they torn up (contract). The analogy breaks in one place: in a database, both "lanes" must hold the <b>same cars</b> at the same time, so you also need to keep them in sync.'
      },
      problem: 'A team wants to rename the column <code>users.name</code> to <code>full_name</code>. They run one statement, <code>ALTER TABLE users RENAME COLUMN name TO full_name</code>, and start deploying the new code. Two things go wrong.<br><br><b>1. Old code breaks.</b> The deploy replaces 10 servers one at a time. For a few minutes, some servers still run the old code, which asks for a column called <code>name</code>. That column no longer exists, so every request on those servers fails.<br><br><b>2. The table freezes.</b> A slow report had a transaction open on <code>users</code> for 3 minutes. The <code>ALTER</code> needs an exclusive lock, so it waits for the report. Every login that arrives after the <code>ALTER</code> must wait behind it. Within seconds 3,000 queries are waiting, the connection pool is full, and the site is down, although the rename itself would take a few milliseconds.<br><br>So the question is: <b>how do you change the shape of live data without stopping the app or breaking the version that is still running?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One ALTER in a maintenance window',
          text: 'Announce downtime at 2 a.m. and stop the app. Run <code>ALTER TABLE</code> and one <code>UPDATE</code> of every row, deploy the new code, start the app. This is simple and honest. <b>This works until</b> the table is too big to finish in the window, or the business cannot stop at all.',
          scene: {
            nodes: [
              { id: 'app', label: 'App v1 → v2', sub: 'stopped', kind: 'service', at: [70, 0] },
              { id: 'ddl', label: 'ALTER TABLE', sub: '+ UPDATE all rows', kind: 'policy', at: [350, 0] },
              { id: 'db', label: 'orders', sub: '800 M rows', kind: 'store', at: [210, 110] }
            ],
            edges: [{ from: 'app', to: 'db', dashed: true }, { from: 'ddl', to: 'db' }],
            flow: ['ddl>db'],
            badges: { app: ['down 2 h', 'warn'] }
          }
        },
        {
          stage: 'breaks',
          title: 'The table is locked and the queue explodes',
          text: 'A product that runs 24 hours a day cannot stop, so the <code>ALTER</code> runs on the live table. It waits for a long transaction, and every new query queues <b>behind it</b>. Connection pools fill and the API times out. Servers still on the old code also ask for a column that no longer exists. <b>This is the problem:</b> one statement blocks the whole table, and the schema fits only one of the two code versions that are running.',
          scene: {
            nodes: [
              { id: 'app', label: 'App v1 + v2', sub: 'rolling deploy', kind: 'service', at: [70, 0] },
              { id: 'ddl', label: 'ALTER TABLE', sub: 'wants EXCLUSIVE', kind: 'policy', at: [350, 0] },
              { id: 'q', label: 'Lock queue', sub: '3,000 waiting', kind: 'queue', at: [210, 110] },
              { id: 'db', label: 'orders', sub: 'report txn open', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'app', to: 'q' }, { from: 'ddl', to: 'q' }, { from: 'q', to: 'db' }],
            flow: [['app>q', 'ddl>q']],
            err: ['q', 'app'],
            badges: { q: ['pile-up', 'err'], app: ['timeouts', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Expand, backfill in batches, contract later',
          text: 'Add the new column in a step that only changes the table description (<b>metadata-only</b>), with a short <code>lock_timeout</code> so it gives up quickly if it cannot get the lock. Ship code that writes both columns. A worker copies old rows <b>in small batches</b>, saves its position in a checkpoint table and slows down when replicas lag. Drop the old column in a later release. <b>This is the fix because</b> no step holds a long lock, old and new code both work throughout, and every step can be undone. <b>Choose the simple window</b> only for a small table when the business agrees to stop.',
          scene: {
            nodes: [
              { id: 'app', label: 'App v2', sub: 'writes both', kind: 'service', at: [70, 0] },
              { id: 'ddl', label: 'Backfill worker', sub: '5k rows / batch', kind: 'compute', at: [350, 0] },
              { id: 'db', label: 'orders', sub: '+ full_name', kind: 'store', at: [210, 110] },
              { id: 'ck', label: 'Checkpoint', sub: 'last id 41.2 M', kind: 'store', at: [350, 220] }
            ],
            edges: [{ from: 'app', to: 'db' }, { from: 'ddl', to: 'db' }, { from: 'ddl', to: 'ck' }],
            flow: [['app>db', 'ddl>db'], 'ddl>ck'],
            ok: ['db', 'ddl'],
            badges: { db: ['no downtime', 'ok'] }
          }
        }
      ],
      usedBy: ['GitHub (gh-ost for MySQL)', 'Stripe (dual-write online migrations)', 'Figma (Postgres horizontal sharding)', 'GoCardless (Postgres lock_timeout practice)', 'Percona Toolkit users (pt-online-schema-change)', 'Flyway and Liquibase users'],
      whenToUse: [
        'The product runs <b>24 hours a day</b>, and a maintenance window would break a service level objective (SLO), meaning a promised target such as 99.9% uptime, or a contract',
        'Tables are large or hot enough that a rewrite or a long lock is visible to users',
        'You deploy with <b>rolling</b> or blue/green releases, so two app versions run at once'
      ],
      whenNot: [
        'The table is tiny and the change is metadata-only: just run it, with a <code>lock_timeout</code>',
        'An agreed maintenance window exists and costs less than the extra engineering',
        'You are replacing a whole system, not a schema: start with the <a href="strangler-fig.html">Strangler Fig</a> and <a href="cdc-pipelines.html">change data capture (CDC)</a>'
      ],
      glossary: [
        { term: 'Schema / migration', def: 'The schema is the shape of the data: tables, columns, types, indexes. A migration is a change to it, or a move of data from one shape or store to another.' },
        { term: 'DDL (data definition language)', def: 'The SQL statements that change a schema, such as CREATE TABLE, ALTER TABLE and DROP COLUMN. Ordinary reads and writes of rows are not DDL.' },
        { term: 'Expand / contract (parallel change)', def: 'Add the new shape next to the old one, move code and data to it, then remove the old shape in a separate, later step.' },
        { term: 'ACCESS EXCLUSIVE lock', def: 'The strongest Postgres table lock. While it is held, or waited for, no other query can use the table, not even a plain SELECT.' },
        { term: 'Lock queue', def: 'The line of lock requests waiting on a table. A strong request that is waiting makes every later request wait behind it, even weak ones.' },
        { term: 'lock_timeout', def: 'A Postgres setting that cancels a statement if it has waited longer than the limit to get a lock. It turns a long freeze into a quick, retryable failure.' },
        { term: 'Metadata-only change', def: 'A schema change that only edits the description of the table and does not touch the rows, so it finishes in milliseconds.' },
        { term: 'Rolling deploy', def: 'Replacing servers with the new version one at a time, so the old and the new version run side by side for a while.' },
        { term: 'Backfill', def: 'Filling a new column or table for rows that existed before the change, usually in batches.' },
        { term: 'Keyset pagination', def: 'Walking through a table with "primary key greater than the last one seen". It stays fast however far you are, unlike OFFSET, which re-reads all skipped rows.' },
        { term: 'Checkpoint table', def: 'A small table that records how far each migration job (or tenant) has got, so the job can continue from there after a crash.' },
        { term: 'Replica lag / WAL', def: 'A replica follows the primary by replaying its write-ahead log (WAL), the list of all changes. Replica lag is how many seconds the replica is behind.' },
        { term: 'Throttle', def: 'To slow a job down on purpose, here by pausing between batches while replicas are behind or live traffic is slow.' },
        { term: 'Feature flag', def: 'An on/off switch in configuration that changes what the code does (for example "read the new column") without a new deploy, so it can be flipped back in seconds.' },
        { term: 'Dual write / shadow read', def: 'Dual write: the app writes to the old and the new store at once. Shadow read: the app reads both, returns the old answer and records any difference, before the new store is trusted.' },
        { term: 'Tenant / wave', def: 'A tenant is one customer whose rows are kept apart from others. A wave is a group of tenants migrated at the same time; waves start small and grow.' },
        { term: 'p99 latency', def: 'The 99th percentile of response time: 99% of requests are faster than this, the slowest 1% are slower.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Backward compatible at every step</b>: version N and version N+1 of the app both work against the schema',
        '<b>Separate schema changes from code deploys</b>: expand before the code needs it, contract after nothing uses it',
        '<b>Bounded locks</b>: every DDL statement runs with <code>lock_timeout</code> and is retried; it never waits without a limit',
        '<b>Small committed batches</b>: backfill by keyset pagination, commit (save) after each batch, record progress in a checkpoint',
        '<b>Throttle on the real bottleneck</b>: replica lag, the rate of write-ahead log (WAL) produced, and the 99th percentile (p99) latency of live traffic',
        '<b>Verify before switching</b>: row counts, checksums or shadow reads prove the new shape is right'
      ],
      nonFunctional: [
        'Zero downtime that users can see; no query waits for a lock longer than about 2 s on busy tables (<em>rule of thumb</em>)',
        'p99 latency of live traffic stays within +10–20% while the backfill runs (<em>example budget</em>)',
        'Replica lag stays below what users tolerate when they read their own change back, e.g. &lt; 1–5 s',
        'After a crash the job resumes from the last checkpoint and loses at most one batch per worker',
        'Every step can be undone until contract; a read or write switch can be reversed in minutes',
        'Progress and estimated time left visible per table, partition or tenant'
      ],
      outOfScope: [
        '<b>Rename-in-place</b>: <code>RENAME COLUMN</code> while old code still reads the old name',
        '<b>One giant UPDATE</b>: one transaction for all rows, a huge burst of WAL, row locks held for a long time, and dead row versions that bloat the table',
        '<b>OFFSET pagination</b> for backfills: each batch gets slower than the last',
        '<b>Dual writes without verification</b>: two stores that drift silently',
        '<b>Contract in the same release as expand</b>: no way back once the old column is gone'
      ]
    },

    calculator: {
      intro: 'This models a <b>backfill</b>: a job that fills a new column for rows that already exist, a batch at a time. You set how many rows there are, how many rows go into one batch, how long one batch takes, and how many workers run in parallel. The results show how long the whole job runs and whether the <b>read replicas can keep up</b> with the writes it produces. Look at "Risk that replicas fall behind": you want it to say low. With the starting values it says high, because 4 workers × 5,000 rows every 250 ms is 80,000 rows per second, more than the 60,000 a replica can replay. Try this: lower the workers to 2. The risk drops to medium and the job takes twice as long. That is the trade this page is about.',
      inputs: [
        { id: 'rows', label: 'Rows to backfill', help: 'How many existing rows need the new value. More rows mean a longer job.', min: 1e6, max: 1e10, value: 8e8, log: true, fmt: 'num' },
        { id: 'batch', label: 'Batch size (rows saved per commit)', help: 'Rows updated in one small transaction. Bigger is faster overall, but holds row locks longer and loses more work in a crash.', min: 100, max: 100000, value: 5000, log: true, fmt: 'num' },
        { id: 'batchMs', label: 'Time per batch', help: 'How long one batch takes to update and commit. Measure a few real batches; it grows with the batch size and the number of indexes.', min: 20, max: 5000, value: 250, unit: 'ms', log: true },
        { id: 'workers', label: 'Workers running in parallel (one per tenant or partition)', help: 'How many batches run at the same time. More workers finish sooner and put more load on the database and its replicas.', min: 1, max: 32, value: 4 },
        { id: 'throttle', label: 'Share of time paused (waiting for replicas)', help: 'Throttling pauses the job while replicas are behind. A higher share protects users and makes the job longer.', min: 0, max: 90, value: 20, unit: '%' },
        { id: 'replica', label: 'What a replica can replay (rows per second of this change)', help: 'The write rate a read replica can keep up with. Above this rate the replica falls further and further behind. Higher is better.', min: 5000, max: 500000, value: 60000, log: true, fmt: 'num' }
      ],
      outputs: [
        { label: 'Real backfill speed', help: 'Rows per second after the pauses are counted. Higher finishes sooner.', fmt: 'raw', f: (v) => Math.round(rate(v)).toLocaleString('en-US') + ' rows/s' },
        { label: 'Total time for the job', help: 'Rows ÷ real speed. Hours or days is normal and acceptable, because users are not affected.', fmt: 'raw', f: (v) => dur(v.rows / rate(v)) },
        { label: 'Number of batches (= checkpoint saves)', help: 'Each batch saves its position once. A very high number means the per-batch overhead dominates; use bigger batches.', fmt: 'num', f: (v) => Math.ceil(v.rows / v.batch) },
        { label: 'Write rate while running, compared with what a replica can replay', help: 'Below 100% the replica keeps up. Above 100% it falls behind for as long as the job runs. Lower is safer.', fmt: 'raw', f: (v) => { const r = v.workers * v.batch / (v.batchMs / 1000); return Math.round(100 * r / v.replica) + '% of replica capacity'; } },
        { label: 'Risk that replicas fall behind', help: 'Low is what you want. High means users reading from replicas see old data; fix it with fewer workers, smaller batches or more throttling.', fmt: 'raw', f: (v) => { const r = v.workers * v.batch / (v.batchMs / 1000); const x = r / v.replica; if (x <= 0.6) return 'low: replay keeps up'; if (x <= 1) return 'medium: little headroom'; return 'high: lag grows ≈ ' + Math.round((x - 1) * 3600 / x) + ' s per hour running'; } },
        { label: 'Work repeated after a crash (at most 1 batch per worker)', help: 'Only the batch that was not yet committed is redone. Lower is better; smaller batches lose less.', fmt: 'raw', f: (v) => (v.workers * v.batch).toLocaleString('en-US') + ' rows' }
      ],
      note: '<b>How the numbers are worked out.</b> Speed = workers × batch size ÷ time per batch × (1 − share of time paused). Total time = rows ÷ speed. The replica comparison uses the speed while running (without the pauses) against the replay rate you set. This is <em>simplified</em>: real replay speed depends on how much write-ahead log each row produces, how many indexes are touched and the replica hardware. Time per batch grows with batch size and with the number of indexes, so measure a few batches first. <b>What to notice.</b> Big batches finish sooner, but they hold row locks longer and send bigger bursts to the replicas. <b>More workers multiply both the speed and the lag.</b> Throttling turns a lag problem into a longer run, which is almost always the right trade.'
    },

    api: [
      { m: 'SQL', p: 'V42__expand_add_full_name.sql', d: 'The expand step only: <code>SET lock_timeout</code>, <code>ADD COLUMN</code> (nullable or with a constant default), <code>CREATE INDEX CONCURRENTLY</code> (builds the index without blocking writes), constraints added as <code>NOT VALID</code> (checked for new rows now, for old rows later). No data change and no drop.' },
      { m: 'SQL', p: 'migration_checkpoint table', d: 'One row per job and per tenant or partition: last key done, rows done, state, attempts, last error. The backfill reads it to resume, and the dashboard reads it to show progress and time left.' },
      { m: 'POLICY', p: 'Rules for safe schema changes (checked automatically)', d: 'A linter in the build pipeline, called continuous integration (CI), rejects: <code>RENAME</code> or <code>DROP</code> of columns still in use, index builds without <code>CONCURRENTLY</code>, <code>ADD CONSTRAINT</code> without <code>NOT VALID</code> on big tables, and migrations without <code>lock_timeout</code>.' },
      { m: 'YAML', p: 'Flyway / Liquibase config', d: 'Flyway and Liquibase are tools that run numbered migration scripts in order. The scripts are kept in Git and run before the app starts (or as a separate job). Contract scripts live in a <b>later</b> version, after the code that stops using the old shape has shipped.' },
      { m: 'ADR', p: 'ADR: move subscriptions to their own table', d: 'An architecture decision record (ADR) for the move. It lists the phases (dual write → backfill → shadow read → switch reads → switch writes → delete), how much agreement is needed before switching, throttle limits, the way back for each phase, the owner and the end date.' },
      { m: 'SLO', p: 'Migration guard rails', d: 'Limits that protect the service level objectives: pause when replica lag is above N seconds, when live p99 latency is above its budget, or when the error rate rises. Resume automatically when healthy; alert if paused longer than X minutes.' }
    ],
    dataModel: [
      { name: 'migration_checkpoint', store: 'Postgres (same DB)', fields: [['job', 'text', 'pk'], ['tenant_id', 'bigint', 'pk'], ['last_id', 'bigint'], ['rows_done', 'bigint'], ['state', 'PENDING|RUNNING|DONE|FAILED|PAUSED', 'idx'], ['attempts', 'int'], ['last_error', 'text'], ['updated_at', 'timestamptz']], note: 'Updated in the <b>same transaction</b> as each batch, so the checkpoint can never be ahead of or behind the data.' },
      { name: 'orders (during expand)', store: 'Postgres', fields: [['id', 'bigint', 'pk'], ['tenant_id', 'bigint', 'idx'], ['name', 'text (old, still written)'], ['full_name', 'text (new, nullable)'], ['status', 'text'], ['created_at', 'timestamptz']], note: 'Both columns exist. App v2 writes both; the backfill fills <code>full_name</code> for old rows; a later release drops <code>name</code>.' },
      { name: 'migration_wave', store: 'Postgres (control plane)', fields: [['wave', 'int', 'pk'], ['tenant_ids', 'bigint[]'], ['max_parallel', 'int'], ['started_at', 'timestamptz'], ['finished_at', 'timestamptz']], note: 'Small pilot wave first (internal tenants), then larger waves. A wave only starts when the previous one is DONE and verified.' },
      { name: 'shadow_mismatch', store: 'Postgres / logs', fields: [['id', 'bigint identity', 'pk'], ['entity_id', 'bigint', 'idx'], ['old_value', 'jsonb'], ['new_value', 'jsonb'], ['seen_at', 'timestamptz', 'idx']], note: 'Written when a shadow read of the new store disagrees with the old one. Must trend to zero before switching reads.' }
    ],

    architecture: {
      title: 'Online migration: expand, backfill, verify, switch',
      nodes: [
        { id: 'users', label: 'Live traffic', sub: 'reads + writes 24×7', kind: 'client', wide: [100, 60], tall: [70, 0], tip: 'Users never stop. Every step must keep their p99 within budget.' },
        { id: 'migr', label: 'Migration runner', sub: 'Flyway · lock_timeout', kind: 'policy', wide: [500, 60], tall: [210, 0], tip: 'Runs versioned DDL in order. Each statement gets a short lock_timeout and is retried with backoff instead of waiting forever.' },
        { id: 'lagmon', label: 'Lag / p99 monitor', sub: 'throttle signal', kind: 'policy', wide: [880, 60], tall: [350, 105], tip: 'Watches replica replay lag and live latency. Tells the backfill to slow down or pause.' },
        { id: 'app', label: 'App v1 + v2', sub: 'both shapes work', kind: 'service', wide: [100, 170], tall: [70, 105], tip: 'During a rolling deploy both versions run. v2 writes the old and new shape (dual write) behind a flag.' },
        { id: 'lockq', label: 'Lock queue', sub: 'per table', kind: 'queue', wide: [310, 170], tall: [210, 105], tip: 'Postgres grants locks in order. A waiting ACCESS EXCLUSIVE request blocks every later request on that table, even plain reads.' },
        { id: 'primary', label: 'Primary DB', sub: 'orders (old + new)', kind: 'store', wide: [520, 170], tall: [210, 210], tip: 'Holds both shapes during the migration. Metadata-only DDL is instant; batches are small transactions.' },
        { id: 'replica', label: 'Read replica', sub: 'replays WAL', kind: 'store', wide: [760, 170], tall: [350, 210], tip: 'Replays the primary\'s write-ahead log. A burst of backfill writes shows up here as replay lag and stale reads.' },
        { id: 'worker', label: 'Backfill workers', sub: 'keyset · N per wave', kind: 'compute', wide: [310, 280], tall: [70, 210], tip: 'A stored procedure with COMMIT per batch, or a Java/Python job. One worker per tenant or partition in a wave.' },
        { id: 'ckpt', label: 'Checkpoint table', sub: 'last_id per tenant', kind: 'store', wide: [100, 390], tall: [70, 315], tip: 'Updated in the same transaction as each batch. Pause, crash or deploy: the job resumes exactly where it stopped.' },
        { id: 'newstore', label: 'New shape / store', sub: 'column · table · shard', kind: 'store', wide: [760, 280], tall: [210, 315], tip: 'The target: a new column, a new table, or a different database or shard.' },
        { id: 'verify', label: 'Shadow verifier', sub: 'compare old vs new', kind: 'compute', wide: [760, 390], tall: [350, 315], tip: 'Reads both shapes (Scientist-style or batch checksums) and records mismatches before reads are switched.' }
      ],
      edges: [
        { from: 'users', to: 'app' },
        { from: 'app', to: 'lockq' },
        { from: 'migr', to: 'lockq' },
        { from: 'lockq', to: 'primary' },
        { from: 'primary', to: 'replica' },
        { from: 'worker', to: 'primary' },
        { from: 'worker', to: 'ckpt' },
        { from: 'replica', to: 'lagmon' },
        { from: 'lagmon', to: 'worker', dashed: true, bend: 0.25 },
        { from: 'app', to: 'newstore', dashed: true, bend: 0.3 },
        { from: 'primary', to: 'newstore' },
        { from: 'primary', to: 'verify', dashed: true },
        { from: 'newstore', to: 'verify', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'expand', title: 'Renaming a column safely in five releases', tone: 'info',
        steps: [
          { text: '<b>Release 1 (expand).</b> Add the new column next to the old one: <code>ADD COLUMN full_name text</code>, with <code>lock_timeout = 2s</code>. This only changes the table description, so the lock is held for milliseconds and no rows are rewritten. Old code does not know the column exists and keeps working. <b>This is the correct first step.</b>', status: 'correct', flow: ['migr>lockq', 'lockq>primary'], badges: { migr: 'V42 expand', primary: ['+ full_name', 'ok'] } },
          { text: '<b>Release 2.</b> The app now writes <b>both</b> <code>name</code> and <code>full_name</code>, and still reads <code>name</code>. During the rolling deploy, servers on version 1 and version 2 run side by side, and both work, because the old column is still there and still correct.', status: 'correct', flow: ['users>app', 'app>lockq', 'lockq>primary'], badges: { app: 'write both' } },
          { text: '<b>Backfill.</b> New rows now get <code>full_name</code>, but old rows have it empty. Workers copy <code>name → full_name</code> for the old rows, a few thousand per transaction, walking through the table by primary key.', flow: ['worker>primary', 'worker>ckpt'], badges: { worker: 'id > 41,200,000', ckpt: 'saved' } },
          { text: '<b>Verify, then Release 3.</b> Check that <code>count(*) WHERE full_name IS NULL</code> is 0 and that a sample of rows matches. Only then does the app read <code>full_name</code>, behind a feature flag (an on/off switch). If something is wrong, flip the flag back; nothing is lost.', status: 'correct', flow: [['primary>verify', 'newstore>verify']], ok: ['verify'], badges: { verify: ['0 mismatches', 'ok'] } },
          { text: '<b>Release 4 (contract)</b> stops writing <code>name</code>. <b>Release 5</b> drops the column. Each phase was shipped on its own, so each could be undone on its own. Only the final drop cannot be undone, which is why it comes last and alone.', status: 'correct', flow: ['migr>lockq', 'lockq>primary'], badges: { migr: 'V47 contract' }, tone: 'ok' },
          { text: '<b>Choose expand / contract</b> for any change that old code would not survive: rename, type change, split or merge of columns, a new required column. It costs several releases and some temporary code. <b>Do not use it</b> for a change old code never notices, such as adding a nullable column: just run that one statement with a <code>lock_timeout</code>.', status: 'choose', nodes: ['migr', 'app', 'primary'], badges: { migr: ['expand → contract', 'info'] } }
        ]
      },
      {
        id: 'pileup', title: 'One ALTER with no time limit freezes the table', tone: 'err',
        steps: [
          { text: 'An analyst is running a report. Its transaction has been open on <code>orders</code> for 3 minutes. It holds only the weakest lock, <b>ACCESS SHARE</b> (the lock every read takes), which blocks nobody. On its own this is harmless.', flow: ['users>app', 'app>lockq', 'lockq>primary'], badges: { primary: 'report txn 3 min' } },
          { text: 'A migration runs <code>ALTER TABLE orders ADD COLUMN …</code> with no time limit. It needs <b>ACCESS EXCLUSIVE</b>, the strongest lock, which cannot be given while the report holds its lock. So the <code>ALTER</code> waits.', status: 'problem', flow: ['migr>lockq'], warn: ['lockq'], badges: { lockq: ['ALTER waiting', 'warn'] }, tone: 'warn' },
          { text: 'Postgres hands out locks in the order they were asked for. Every new <code>SELECT</code> on <code>orders</code> conflicts with the waiting exclusive request, so it must queue <b>behind the ALTER</b>. Thousands of queries pile up, the connection pool runs out, and the table is down for everyone. <b>This is the wrong outcome:</b> a change that takes milliseconds has caused an outage, only because it waited without a limit.', status: 'wrong', flow: ['users>app', 'app>lockq'], err: ['lockq', 'app'], badges: { lockq: ['3,000 queued', 'err'], app: ['pool exhausted', 'err'] }, tone: 'err' },
          { text: '<b>The fix:</b> run <code>SET lock_timeout = \'2s\'</code> first. The <code>ALTER</code> now gives up after 2 seconds, the queue behind it clears, and the migration tries again a little later, waiting longer between tries (backoff). On the third try the report has finished and the change goes through in milliseconds.', status: 'fix', flow: ['migr>lockq', 'lockq>primary'], ok: ['lockq'], badges: { migr: ['retry #3 ok', 'ok'] }, tone: 'ok' },
          { text: '<b>Always set <code>lock_timeout</code></b> on every schema change on a table that serves live traffic; there is no case where waiting without a limit is the better choice. Also switch on <code>log_lock_waits</code> so slow lock waits are logged, and end or avoid long transactions before you run DDL.', status: 'choose', nodes: ['migr', 'lockq'], badges: { migr: ['lock_timeout always', 'info'] } }
        ]
      },
      {
        id: 'backfill', title: 'Copying 800 million rows without slowing users', tone: 'warn',
        steps: [
          { text: 'Each worker asks for the next <b>5,000</b> rows with <code>WHERE id &gt; :last ORDER BY id LIMIT 5000</code> (keyset pagination), updates them, writes its position to the checkpoint table and <b>commits</b>. Small transactions hold row locks for a moment only. <b>This is the right shape for a backfill.</b>', status: 'correct', flow: ['worker>primary', 'worker>ckpt'], badges: { worker: '4 workers' } },
          { text: 'Someone raises the job to eight workers at full speed. They now write faster than the read replica can replay. The replica falls <b>40 seconds</b> behind, and users whose reads go to replicas see orders as they were 40 seconds ago. <b>This is the problem with an unpaced backfill.</b>', status: 'problem', flow: ['worker>primary', 'primary>replica'], warn: ['replica'], badges: { replica: ['lag 40 s', 'warn'] }, tone: 'warn' },
          { text: '<b>The fix is throttling.</b> A monitor sees the lag go above the 2-second budget and tells the workers to <b>sleep</b> between batches. They start again when the lag is under 0.5 seconds. The two different limits (stop at 2 s, restart at 0.5 s) stop the job from flickering on and off. The schema tools gh-ost and pt-online-schema-change throttle on lag in the same way.', status: 'fix', flow: ['primary>replica', 'replica>lagmon', 'lagmon>worker'], badges: { lagmon: 'pause', worker: ['throttled', 'info'] } },
          { text: 'The steady result: lag under 1 second, live p99 latency 8% higher, and the job takes about 30% longer. <b>That is the trade:</b> a slower backfill in exchange for users who notice nothing.', status: 'tradeoff', nodes: ['replica', 'worker'], ok: ['replica'], badges: { replica: ['lag 0.6 s', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose small batches (about 1,000 to 10,000 rows) with throttling on</b> for any backfill on a live database. A backfill has no deadline that matters to users, so slow and boring is the goal. <b>Go faster</b> (more workers, no throttle) only on a database with no live traffic and no replicas that serve reads.', status: 'choose', nodes: ['worker', 'lagmon', 'replica'], badges: { worker: ['small + throttled', 'info'] } }
        ]
      },
      {
        id: 'waves', title: 'Customer by customer: a failure and a clean restart', tone: 'warn',
        steps: [
          { text: 'The data belongs to many customers (<b>tenants</b>). The job migrates them in groups called <b>waves</b>. Wave 1 is a <b>pilot</b>: 3 internal tenants, one worker each (one <code>CALL backfill_tenant(t)</code> per tenant). If something is wrong, it hits your own staff first and not paying customers. <b>Starting small is correct.</b>', status: 'correct', flow: ['worker>primary', 'worker>ckpt'], badges: { worker: 'wave 1 · 3 tenants' } },
          { text: 'Wave 3 runs 8 tenants in parallel. Tenant 1207 fails on one row with bad old data: <code>check constraint violated</code>. Because each batch is its own transaction, only the current batch of that one tenant is rolled back (undone).', status: 'problem', flow: ['worker>primary'], err: ['worker'], badges: { worker: ['tenant 1207 FAILED', 'err'] }, tone: 'err' },
          { text: 'The checkpoint for tenant 1207 still says <code>last_id = 88,500</code>. It was saved in the same transaction as the last good batch, so it always matches the data exactly. The other 7 tenants keep going. <b>One failure stays small.</b>', status: 'correct', flow: ['worker>ckpt'], badges: { ckpt: '1207: 88,500 · FAILED' } },
          { text: 'The team fixes the rule for the bad row and retries. The job continues <b>from 88,500</b>, not from zero. Every batch is also <b>idempotent</b> (running it twice gives the same result) because it only touches rows <code>WHERE full_name IS NULL</code>, so repeating a batch is safe.', status: 'fix', flow: ['ckpt>worker', 'worker>primary'], ok: ['worker'], badges: { worker: ['resumed', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose waves with a checkpoint per tenant</b> whenever the data can be split by customer, region or partition: a failure is contained, the job can be paused for a deploy, and you can show progress. <b>For one small table</b> a single job with one checkpoint is enough.', status: 'choose', nodes: ['worker', 'ckpt'], badges: { ckpt: ['resume, never restart', 'info'] } }
        ]
      },
      {
        id: 'dual', title: 'Moving data to a new table or database in four steps', tone: 'ok',
        steps: [
          { text: 'Sometimes the target is not a new column but a new table or a different database. Stripe described a four-step pattern for this. <b>Step 1, dual write:</b> the app writes every new change to both the old and the new store, while a backfill copies the history.', flow: ['users>app', ['app>lockq', 'app>newstore'], 'worker>newstore'], badges: { app: 'dual write' } },
          { text: '<b>Step 2, change reads.</b> At first the app reads from both stores, returns the old answer to the user, and records any difference. This is a <b>shadow read</b>. Two writes are not one atomic step, so some differences are expected at this stage: here 0.02% of reads differ.', status: 'problem', flow: [['primary>verify', 'newstore>verify']], badges: { verify: 'diff 0.02%' } },
          { text: 'The team fixes the causes until there are zero differences for several days. Only then are reads served from the new store, behind a flag that can be flipped back. <b>This is correct:</b> the switch is made on evidence, not on hope.', status: 'correct', nodes: ['newstore', 'verify'], ok: ['verify'], badges: { verify: ['0 diffs · 7 days', 'ok'] } },
          { text: '<b>Step 3, change writes:</b> write to the new store only. Keep copying back to the old store for a while if you still want a way back. <b>Step 4, delete</b> the old data once nothing reads it.', status: 'correct', flow: ['app>newstore'], ok: ['newstore'], badges: { newstore: ['source of truth', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose dual write with shadow reads</b> when data moves to a new table, a new database or a new shard (a slice of the data on its own server). It is the most work of all the options. <b>Never</b> dual write without comparing the two stores: they drift apart and nothing tells you.', status: 'choose', nodes: ['app', 'newstore', 'verify'], badges: { verify: ['compare before switching', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask two questions about the change. <b>Would the old code break on the new shape?</b> And <b>do existing rows have to be rewritten or moved?</b> The answers pick one of four approaches. Whatever you pick, every schema statement gets a <code>lock_timeout</code>.', status: 'choose', nodes: ['migr', 'lockq'], badges: { migr: ['lock_timeout always', 'info'] } },
          { text: '<b>Old code breaks, or old rows need a new value</b> (rename, new required column, split a column): choose <b>expand / contract with a throttled backfill</b>. This is the default answer and the one to give in an interview.', status: 'correct', flow: ['worker>primary', 'worker>ckpt', 'primary>replica', 'replica>lagmon', 'lagmon>worker'], ok: ['worker', 'replica'], badges: { worker: ['batches + checkpoint', 'ok'] }, tone: 'ok' },
          { text: '<b>The whole table must be rebuilt</b> (change a column type, remove wasted space): choose an <b>online schema-change tool</b>, such as gh-ost for MySQL or pg_repack for Postgres. It builds a copy of the table in the background and swaps it in. Plan for about twice the disk space and a short lock at the swap.', status: 'correct', nodes: ['worker', 'newstore', 'primary'], ok: ['newstore'], badges: { newstore: ['copy, then swap', 'ok'] }, tone: 'ok' },
          { text: '<b>The data moves to a new table, database or shard:</b> choose <b>dual write + backfill + shadow reads</b>, and switch reads before writes.', status: 'correct', flow: [['app>lockq', 'app>newstore'], ['primary>verify', 'newstore>verify']], ok: ['verify'], badges: { verify: ['0 differences first', 'ok'] }, tone: 'ok' },
          { text: '<b>One big ALTER in a maintenance window</b> is fine only for a small table, or when the business has agreed to stop and the work surely fits the window. <b>Never:</b> rename or drop a column in the same release that changes the code, run one giant <code>UPDATE</code> on a live table, or run DDL without a lock time limit.', status: 'wrong', nodes: ['migr', 'lockq', 'app'], err: ['lockq'], badges: { lockq: ['no unbounded waits', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You must change a table with 800 million rows on a busy primary database that has read replicas. Choose an approach, then tune the copy job: how many rows per batch, how many workers, and whether it slows down when replicas fall behind. Read the diagram, the meters and the verdict. On every meter a <b>long green bar is good</b> and a short red bar is bad. Durations and percentages are <em>illustrative</em> and use the same model as the calculator above.',
      meterHelp: {
        'Downtime': 'How long users cannot use the application. "None" is best.',
        'Duration': 'How long the whole migration runs. Shorter is nicer, but a long run is harmless when users are not affected.',
        'p99 impact on live traffic': 'How much slower the slowest 1% of user requests become while the migration runs (p99 is the 99th percentile). Lower is better.',
        'Replica lag': 'How many seconds the read replicas are behind the primary. Lower is better; "growing" means users reading from replicas see older and older data.',
        'Rollback ease': 'How easily you can undo the change if something goes wrong. A longer bar means an easier way back.',
        'Risk': 'The main thing that can go wrong with these settings. A longer bar means lower risk.'
      },
      controls: [
        { id: 'approach', label: 'How the change is made', hint: 'The overall method. It decides whether users see downtime and how easy it is to go back.', type: 'seg', value: 'expand', options: [
          { v: 'big', l: 'One big ALTER in a maintenance window', hint: 'Stop the app, run the change and one UPDATE of all rows, start the app. Simplest. Needs hours of planned downtime, and the only way back is restoring a backup.' }, { v: 'expand', l: 'Expand / contract + backfill', hint: 'Add the new shape, copy old rows in batches, switch behind a flag, remove the old shape later. No downtime and easy to undo. Costs several releases.' }, { v: 'tool', l: 'Online tool (gh-ost, pg_repack)', hint: 'A tool builds a changed copy of the whole table in the background and swaps it in. Good when the table must be rewritten. Needs about twice the disk space and a short lock at the swap.' }, { v: 'dual', l: 'Dual write to a new store', hint: 'The app writes to the old and the new table or database while a backfill copies history, then reads and writes are switched. Right for moving data elsewhere. The two stores can drift apart unless you compare them.' }] },
        { id: 'batch', label: 'Batch size (rows per commit)', hint: 'How many rows the copy job updates in one small transaction. Small batches are gentle but slow; very large ones hold row locks longer and send big bursts to replicas. 1,000 to 10,000 is a common choice.', type: 'range', min: 500, max: 100000, step: 500, value: 5000, kind: 'num' },
        { id: 'par', label: 'Workers running in parallel', hint: 'How many copy jobs run at once. More workers finish sooner, and they multiply the load on the primary and the lag on replicas.', type: 'range', min: 1, max: 16, step: 1, value: 4, kind: 'num' },
        { id: 'throttle', label: 'Slow down when replicas fall behind (throttle)', hint: 'Whether the copy job pauses when read replicas are behind.', type: 'seg', value: 'on', options: [{ v: 'on', l: 'On', hint: 'The job pauses between batches while replicas are behind. Users keep seeing fresh data. The job takes longer.' }, { v: 'off', l: 'Off', hint: 'The job runs at full speed. Fastest. If it writes faster than replicas can replay, they fall further behind for as long as it runs.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const A = s.approach, big = A === 'big', thr = s.throttle === 'on';
        const ROWS = 8e8, REPLAY = 60000;
        const bms = 20 + s.batch * 0.045;                      // ms per batch, grows with size (estimate)
        const raw = s.par * s.batch / (bms / 1000);              // rows/s at full speed
        const over = raw / REPLAY;
        const eff = thr ? Math.min(raw, REPLAY * 0.8) : raw;     // throttle caps to ~80% of replay
        const toolF = A === 'tool' ? 0.7 : 1;                    // tools copy the whole table + apply binlog / triggers
        const secs = big ? 3 * 3600 : ROWS / (eff * toolF) * (A === 'dual' ? 1.3 : 1);
        const hours = secs / 3600;
        const lagS = big ? 0 : thr ? Math.min(1, over) * 0.8 : Math.max(0, (over - 1)) * 120;
        const lockMs = s.batch * 0.045;                          // row locks held per batch
        let p99 = big ? 0 : 6 + 3.2 * Math.pow(s.par, 0.8) * Math.pow(s.batch / 5000, 0.6) * (thr ? 0.7 : 1.15);
        if (A === 'tool') p99 += 4;
        const downtime = big ? '≈ 3 h planned window' : (A === 'tool' ? 'seconds (final swap lock)' : 'none (lock waits ≤ 2 s)');

        const metrics = [
          { k: 'Downtime', v: downtime, s: big ? 0.05 : A === 'tool' ? 0.8 : 0.93 },
          { k: 'Duration', v: hours < 1 ? Math.round(hours * 60) + ' min' : hours < 48 ? hours.toFixed(1) + ' h' : (hours / 24).toFixed(1) + ' days', s: clamp(1 - Math.log10(Math.max(1, hours)) / 2.4), hint: 'illustrative' },
          { k: 'p99 impact on live traffic', v: big ? 'n/a (app is down)' : '+' + Math.round(p99) + '%', s: big ? 0.1 : clamp(1 - p99 / 60) },
          { k: 'Replica lag', v: big ? 'n/a' : lagS < 1.5 ? '≈ ' + lagS.toFixed(1) + ' s' : '≈ ' + Math.round(lagS) + ' s and growing', s: big ? 0.5 : clamp(1 - lagS / 30) },
          { k: 'Rollback ease', v: { big: 'restore from backup', expand: 'flag flip until contract', tool: 'drop ghost table before swap', dual: 'flip reads/writes back' }[A], s: { big: 0.12, expand: 0.85, tool: 0.6, dual: 0.75 }[A] },
          { k: 'Risk', v: big ? 'all-or-nothing, window overrun' : (!thr && over > 1) ? 'lag + stale reads' : s.batch > 40000 ? 'long row locks per batch' : A === 'dual' ? 'drift without verification' : 'low', s: clamp(big ? 0.15 : 0.85 - (!thr && over > 1 ? 0.45 : 0) - (s.batch > 40000 ? 0.25 : 0) - (A === 'dual' ? 0.15 : 0)) }
        ];

        const notes = [];
        if (big) notes.push('A window works only if the business can stop. On a large table, <code>ALTER</code> plus a full <code>UPDATE</code> can overrun it, and rollback means restoring a backup.');
        if (A === 'expand') notes.push('Postgres 11+ adds a column with a constant default without rewriting the table, so the expand step is metadata-only; the cost moves to the <b>backfill</b>, which you control.');
        if (A === 'tool') notes.push('gh-ost copies rows into a ghost table and tails the binlog (no triggers); pt-online-schema-change uses triggers; pg_repack rebuilds a Postgres table online. All need a short exclusive lock to swap, and about 2× the table\'s disk space.');
        if (A === 'dual') notes.push('Dual write suits a <b>new table or store</b> (Stripe\'s four steps). Two writes are not atomic, so add shadow reads and reconciliation before switching.');
        if (!big && !thr && over > 1) notes.push('Write rate is ≈ ' + over.toFixed(1) + '× what the replica can replay: lag grows for as long as the job runs. Turn throttling on or reduce workers.');
        if (!big && s.batch > 40000) notes.push('Batches of ' + s.batch.toLocaleString('en-US') + ' rows hold row locks for ~' + Math.round(lockMs) + ' ms each and make large WAL bursts. 1k–10k rows per commit is a common <em>rule of thumb</em>.');
        if (!big && s.batch < 1500) notes.push('Tiny batches mean one commit and one checkpoint write per few hundred rows: the overhead dominates and the job crawls.');
        if (!big && s.par > 8) notes.push('Many workers multiply speed <b>and</b> contention. Run them in waves and raise parallelism only while p99 and lag stay inside budget.');

        let verdict;
        if (big) verdict = '❌ <b>Bad for a product that must stay up.</b> A big ALTER in a maintenance window is simple, but it needs hours of downtime, can run past the window, and the only way back is restoring a backup. Acceptable only for a small table when the business agrees to stop. <b>To fix it:</b> choose "Expand / contract + backfill".';
        else if (!thr && over > 1) verdict = '⚠ <b>Bad for any system that reads from replicas.</b> The backfill writes faster than replicas can replay, so they fall further behind every minute: users see old data, and switching to a replica after a crash would lose more. <b>To fix it:</b> turn the throttle on, or lower the workers or the batch size.';
        else if (s.batch > 40000) verdict = '⚠ <b>Batches are too large for a live table.</b> The job looks fast, but each batch holds row locks for a long time and sends a large burst of changes, which slows live requests. <b>To fix it:</b> lower the batch size to about 1,000 to 10,000 rows.';
        else if (A === 'expand' && thr) verdict = '✅ <b>Good for almost every change on a live table.</b> This is the textbook answer: an instant expand step, a paced backfill in small batches with checkpoints, a switch behind a flag, and contract later. No downtime and easy to undo. Say this in the interview. The cost: several releases and a long-running job.';
        else if (A === 'tool') verdict = '👍 <b>Good when the whole table must be rewritten</b> (a column type change, removing wasted space), where expand / contract would be awkward. Plan for the short lock at the swap and about twice the disk space. <b>For a simple new column,</b> expand / contract is lighter.';
        else if (A === 'dual') verdict = '👍 <b>Good for moving data to a new table or database.</b> It is safe only if shadow reads prove that both sides match before you switch. <b>Too much work</b> for a change inside one table: use expand / contract there.';
        else verdict = '👍 <b>Workable for a live table, with one weak spot.</b> Find the shortest bar above: that is where an incident would come from. <b>To fix it:</b> turn the throttle on, which is the usual fix.';

        const hide = [];
        if (big) hide.push('worker', 'ckpt', 'lagmon', 'verify', 'newstore');
        if (A === 'tool') hide.push('verify');
        if (!thr) hide.push('lagmon');
        const flow = big ? ['migr>lockq', 'lockq>primary'] : ['users>app', 'app>lockq', 'lockq>primary', 'worker>primary', 'worker>ckpt', 'primary>replica'];
        if (!big && thr) flow.push('replica>lagmon', 'lagmon>worker');
        if (A === 'dual') flow.push('app>newstore', ['primary>verify', 'newstore>verify']);
        if (A === 'expand') flow.push('primary>newstore');
        const badges = {
          worker: ['×' + s.par + ' · ' + (s.batch >= 1000 ? Math.round(s.batch / 1000) + 'k' : s.batch) + '/batch', 'info'],
          replica: big ? ['offline', 'info'] : [lagS < 1.5 ? 'lag ' + lagS.toFixed(1) + ' s' : 'lag ' + Math.round(lagS) + ' s', lagS < 1.5 ? 'ok' : 'err']
        };
        if (big) badges.app = ['DOWN', 'err'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), hide, flow, badges,
          labels: {
            worker: { label: A === 'tool' ? 'gh-ost / pg_repack' : 'Backfill workers', sub: A === 'tool' ? 'row copy + log apply' : 'keyset · ' + s.par + ' per wave' },
            newstore: { label: A === 'dual' ? 'New store' : A === 'tool' ? 'Ghost table' : 'New column', sub: A === 'dual' ? 'table · shard' : A === 'tool' ? 'swapped at the end' : 'full_name' }
          },
          err: big ? ['app'] : (!thr && over > 1 ? ['replica'] : []),
          warn: s.batch > 40000 ? ['primary'] : [],
          ok: !big && thr ? ['replica'] : []
        };
      }
    },

    widget: {
      title: 'Wave scheduler: tenants, throttling, checkpoints',
      caption: 'Each tile is one customer (<b>tenant</b>) whose rows must be migrated. The fill of a tile shows how far its copy has got and been saved (its <b>checkpoint</b>). The chart below shows how slow the slowest 1% of live user requests are (p99 latency); the dashed line is the 100 ms target. Try this order. Press <b>Start</b> and watch tenants finish in groups (waves) while the chart stays under the line. Tenant t1206 has a bad row: it fails once and continues from its checkpoint, not from zero. Press <b>Pause</b>, then <b>Resume</b>: nothing is lost. Now <b>Reset</b>, choose 50k rows and 8 workers, switch <b>Slow down on lag</b> off and start: the replica lag turns red. Switch it on again and the lag recovers. Last, choose <b>One big ALTER</b> and start: every request waits in the lock queue and the chart goes off the scale. The log says after each event whether it is right or a problem.'
    },

    realWorld: {
      intro: 'The techniques are old and well documented. The best evidence comes from teams that published what went wrong.',
      timeline: [
        { when: '2014', who: 'Danilo Sato · martinfowler.com', title: 'Parallel Change (expand and contract)', text: 'The bliki describes splitting a backward-incompatible change into <b>expand, migrate and contract</b>, notes that each phase can be released on its own (useful for continuous delivery), and applies it to database refactoring, where migrate is the transition period between old and new schema. It warns that skipping contract can leave you worse off than before.', src: 0 },
        { when: '2016', who: 'GitHub', title: 'gh-ost: triggerless online schema migration', text: 'GitHub argued that trigger-based tools such as pt-online-schema-change cause load and locking problems on busy MySQL masters, and built gh-ost: it copies rows into a ghost table and applies ongoing changes by <b>reading the binary log</b>, with pause, dynamic reconfiguration and throttling on load and <b>replication lag</b>.', src: 1 },
        { when: '2017', who: 'Stripe', title: 'Online migrations at scale', text: 'Jacqueline Xu describes moving subscriptions out of the Customer record with a <b>four-step dual-writing pattern</b>: dual write, change reads (using Scientist to compare both), change writes, delete the old data.', src: 2 },
        { when: '2018', who: 'PostgreSQL 11', title: 'Fast ADD COLUMN and procedures with COMMIT', text: 'The release removed the table rewrite for <code>ADD COLUMN</code> with a non-null default in most cases, and added <code>CREATE PROCEDURE</code> with <b>transaction control</b>, so a PL/pgSQL procedure can COMMIT after each batch.', src: 3 },
        { when: '2019–2024', who: 'GoCardless', title: 'Zero-downtime Postgres migrations: the hard parts', text: 'GoCardless took about <b>15 seconds</b> of unexpected API downtime during a planned migration and traced it to the <b>lock queue</b>: a waiting lock blocks every conflicting request behind it. The follow-up centres on <code>lock_timeout</code> to cap that wait.', src: 5 },
        { when: 'ongoing', who: 'reorg/pg_repack', title: 'Online table rebuilds for Postgres', text: 'pg_repack rebuilds a table (like VACUUM FULL or CLUSTER) without holding an exclusive lock during the copy, taking a <b>brief lock to swap</b> at the end. It needs about twice the table\'s disk space and a primary key or unique NOT NULL index.', src: 7 },
        { when: '2022–2024', who: 'Figma', title: 'Horizontal sharding of Postgres', text: 'After vertical partitioning, some Figma tables reached several terabytes and billions of rows. The team built horizontal sharding on RDS Postgres with a <b>DBProxy</b> router, rolled out <b>logical sharding</b> before physical moves, and said the first table took roughly nine months end to end.', src: 8 }
      ],
      lessons: [
        'Most migration outages are <b>lock queues</b>, not slow copies: always set <code>lock_timeout</code> and retry.',
        'Separate <b>expand</b> and <b>contract</b> into different releases so two app versions can coexist.',
        'Backfill in small, committed, <b>checkpointed</b> batches and throttle on replica lag.',
        '<b>Verify</b> (counts, checksums, shadow reads) before switching reads; keep a way back until contract.',
        'Do a <b>logical</b> switch before a physical move (Figma) and pilot on a small wave first.'
      ],
      sources: [
        { title: 'Parallel Change', url: 'https://www.martinfowler.com/bliki/ParallelChange.html', pub: 'Danilo Sato, martinfowler.com bliki (2014)' },
        { title: 'gh-ost: GitHub\'s online schema migration tool for MySQL', url: 'https://github.blog/engineering/databases/gh-ost-github-s-online-migration-tool-for-mysql/', pub: 'GitHub Engineering, 2016' },
        { title: 'Online migrations at scale', url: 'https://stripe.com/se/blog/online-migrations', pub: 'Stripe blog (Jacqueline Xu), 2017' },
        { title: 'PostgreSQL 11 Release Notes', url: 'https://www.postgresql.org/docs/release/11.0/', pub: 'PostgreSQL Global Development Group, 2018' },
        { title: 'Explicit Locking', url: 'https://postgresql.org/docs/18/explicit-locking.html', pub: 'PostgreSQL documentation' },
        { title: 'Zero-downtime Postgres migrations: the hard parts', url: 'https://gocardless.com/blog/zero-downtime-postgres-migrations-the-hard-parts/', pub: 'GoCardless Engineering' },
        { title: 'Zero-downtime Postgres migrations: a little help', url: 'https://gocardless.com/blog/zero-downtime-postgres-migrations-a-little-help', pub: 'GoCardless Engineering' },
        { title: 'pg_repack: reorganize tables with minimal locks', url: 'https://www.pgxn.org/dist/pg_repack/doc/pg_repack.html', pub: 'reorg/pg_repack documentation (PGXN)' },
        { title: 'How Figma\'s Databases Team Lived to Tell the Scale', url: 'https://www.figma.com/blog/how-figmas-databases-team-lived-to-tell-the-scale/', pub: 'Figma blog (Sammy Steele), 2024' },
        { title: 'gh-ost repository', url: 'https://github.com/github/gh-ost', pub: 'GitHub (MIT licence)' },
        { title: 'pt-online-schema-change', url: 'https://man.archlinux.org/man/pt-online-schema-change.1p.en', pub: 'Percona Toolkit manual page' },
        { title: 'API expand-contract', url: 'https://www.thoughtworks.com/radar/techniques/api-expand-contract', pub: 'Thoughtworks Technology Radar, 2021' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['How the change is made', '<b>Expand / contract</b> across app releases', '<b>Online tool</b> (gh-ost, pt-online-schema-change, pg_repack) that rewrites the table', 'Expand / contract for adding and renaming. A tool for type changes, or rebuilds the database cannot do in place.'],
        ['What runs the backfill', '<b>Stored procedure</b> with a COMMIT after each batch (PostgreSQL 11 and later)', '<b>Worker in the app</b> (Java or Python) with metrics and throttling', 'A procedure for simple SQL changes close to the data. A worker when you need lag checks, calls to other systems or fine control.'],
        ['Batch size', '<b>Small</b> (1k–5k rows): short locks, small bursts of write-ahead log (WAL)', '<b>Large</b> (50k+ rows): fewer commits, faster on paper', 'Start small. Measure the batch time, and grow only while the 99th-percentile (p99) latency and the replica lag stay within budget.'],
        ['How many workers', '<b>One worker</b>: easy to reason about', '<b>Waves of N</b> tenants or partitions at once', 'Waves when the table is huge and splits naturally by tenant or partition. Run a small pilot wave first.'],
        ['Moving to a new store', '<b>Dual write + backfill</b>', '<b>Change data capture (CDC)</b> from the old store', 'Dual write when the app owns both writes and you can verify them. CDC when you want one writer and fewer code paths.'],
        ['When to contract', '<b>Soon</b>: less code that handles both shapes', '<b>After a settling period</b>: rollback stays possible', 'Contract after at least one release cycle with zero reads of the old shape.']
      ]
    },
    failures: [
      { f: 'Queries pile up behind a schema change (DDL)', detect: 'A spike of waiting sessions in <code>pg_locks</code> or <code>pg_stat_activity</code>, a full connection pool, and timeouts on one table.', fix: 'Set a <code>lock_timeout</code> of a few seconds and retry with growing pauses (backoff). No long transactions while data definition language (DDL) statements run. Turn on <code>log_lock_waits</code>.' },
      { f: 'Old code meets the new schema', detect: 'Errors such as "column does not exist" during a rolling deploy.', fix: 'Expand before the code needs it, contract after nothing uses the old shape. Never rename or drop in the same release as the code change.' },
      { f: 'The backfill overloads the replicas', detect: 'Replica replay lag keeps rising. Users read old data, and switching to a replica after a crash would lose more.', fix: 'Throttle on lag, with separate pause and resume limits so the job does not flicker. Use fewer workers and smaller batches. Run outside peak hours.' },
      { f: 'The backfill keeps getting slower (OFFSET paging)', detect: 'Each batch takes longer than the one before.', fix: 'Use keyset pagination on an indexed key: <code>WHERE id &gt; :last ORDER BY id LIMIT n</code>.' },
      { f: 'An invalid index is left behind after a failed CONCURRENTLY build', detect: '<code>pg_index.indisvalid = false</code>', fix: 'Drop it with <code>DROP INDEX CONCURRENTLY</code> and build it again. Check validity after every concurrent build.' },
      { f: 'The job restarts from zero after a crash', detect: 'Progress resets and work is done twice.', fix: 'Save the checkpoint in the same transaction as the batch. Make each batch idempotent, so running it again is harmless.' },
      { f: 'Dual writes drift apart', detect: 'Shadow reads find mismatches, or nightly checksums differ.', fix: 'Verify before switching reads. Run a comparison job. Where possible, prefer one writer plus change data capture (CDC).' }
    ],

    interview: [
      { q: 'What is expand/contract (parallel change), and why does it give zero downtime?', a: '<p>Danilo Sato described it on Martin Fowler\'s bliki. Split a change that old code would not survive into three phases: <b>expand</b> (add the new shape next to the old one), <b>migrate</b> (move code and data over) and <b>contract</b> (remove the old shape). Each phase can be deployed on its own.</p><p>It gives zero downtime because at every moment both app version N and version N+1 work against the schema. So rolling deploys and rollbacks are safe. A common misreading is that it is only a database trick. It applies to application programming interfaces (APIs) and code too.</p>', fu: 'Walk through renaming a column with it.', lvl: 'core' },
      { q: 'Why can a "fast" ALTER TABLE take an API down in Postgres?', a: '<p>Many ALTERs need an <b>ACCESS EXCLUSIVE</b> lock, the strongest lock, which conflicts with everything, including a plain SELECT. If a long transaction holds even a weak lock on the table, the ALTER has to wait. Postgres then queues every later conflicting request <b>behind the waiting ALTER</b>. So a change that only edits the table description can block the table for as long as the long transaction runs, and the application programming interface (API) on top times out.</p><p>The fix: <code>SET lock_timeout</code> to a few seconds, retry with growing pauses (backoff), avoid long transactions, and monitor lock waits. GoCardless documented exactly this outage.</p>', lvl: 'core' },
      { q: 'lock_timeout vs statement_timeout?', a: '<p><code>lock_timeout</code> cancels a statement that <b>waits for a lock</b> longer than the limit. It protects other sessions from queueing behind your schema change. <code>statement_timeout</code> cancels a statement that <b>runs</b> too long in total, including any lock wait.</p><p>For migrations, set a short <code>lock_timeout</code> (for example 2–5 s) on the session that runs the data definition language (DDL), and a <code>statement_timeout</code> sized to the step. A <code>CREATE INDEX CONCURRENTLY</code> or a <code>VALIDATE</code> may rightly run for hours.</p>', lvl: 'core' },
      { q: 'How do you add a NOT NULL foreign key column to a 1 TB table safely in Postgres?', a: '<ol><li><code>ADD COLUMN customer_id bigint</code>: nullable, so it only changes the table description (metadata-only).</li><li>Deploy code that writes it for new rows.</li><li>Backfill the old rows in keyset batches, throttled.</li><li><code>CREATE INDEX CONCURRENTLY</code> on it, which does not block writes.</li><li><code>ADD CONSTRAINT … FOREIGN KEY … NOT VALID</code>, then <code>VALIDATE CONSTRAINT</code>. Validation takes a weaker lock and does not block writes.</li><li>For NOT NULL: add <code>CHECK (customer_id IS NOT NULL) NOT VALID</code>, validate it, then <code>SET NOT NULL</code>. From PostgreSQL 12, the valid check lets Postgres skip the full scan.</li></ol>', lvl: 'deep' },
      { q: 'Design a backfill for 2 billion rows. What does each batch look like?', a: '<p>Use keyset pagination on the primary key: <code>WHERE id &gt; :last AND id &lt;= :last + n</code> (or <code>ORDER BY id LIMIT n</code>). Update only rows that still need it, so the batch is idempotent. Write the <b>checkpoint in the same transaction</b>, then COMMIT.</p><p>Size batches by time (for example about 100–500 ms), not by rows. Throttle on replica lag and on the 99th-percentile (p99) latency of live traffic. Run several workers, split by partition or tenant. Show progress and the estimated time left (ETA). Never run one giant UPDATE: it holds locks, bloats the table and floods the write-ahead log (WAL).</p>', fu: 'Why not OFFSET?', lvl: 'core' },
      { q: 'Why use a stored procedure with COMMIT inside it, and what are the limits?', a: '<p>Since PostgreSQL 11, a procedure started with a top-level <code>CALL</code> can <code>COMMIT</code>. So one call can process many batches as separate transactions, close to the data, with no network round trips.</p><p>The limits: it cannot COMMIT when called inside an outer transaction block or from a function. It is harder to monitor than an app worker. Throttling on replica lag needs a query against <code>pg_stat_replication</code> plus <code>pg_sleep</code>. Many teams use one procedure call per tenant and an app scheduler for the waves.</p>', lvl: 'deep' },
      { q: 'How do you migrate thousands of tenants in parallel without hurting live traffic?', a: '<p>Use <b>waves</b>. Start with a pilot wave of internal or small tenants. Then run larger waves of N tenants in parallel, and raise N only while the 99th-percentile (p99) latency and the replica lag stay within budget.</p><p>A <b>checkpoint row per tenant</b> makes pausing, crashing and retrying cheap. Failed tenants are kept apart, retried with growing pauses, and do not block the wave forever. Track waves and tenants in a control table, so the plan is visible and can resume.</p>', lvl: 'deep' },
      { q: 'gh-ost vs pt-online-schema-change vs pg_repack?', a: '<p>All three build a copy of the table and swap it in. <b>pt-online-schema-change</b> (Percona, MySQL) keeps the copy in step with <b>triggers</b>. <b>gh-ost</b> (GitHub, MySQL) uses <b>no triggers</b>: it reads the binary log instead. That puts less load on the main server and lets it pause and throttle cleanly. <b>pg_repack</b> (Postgres) rebuilds a table or index online to remove wasted space (bloat), with a brief lock at the swap.</p><p>All need about twice the disk space and a short lock at the switch. In Postgres many changes need no tool at all, because they only change the table description.</p>', lvl: 'core' },
      { q: 'You need to move a table to a new store (or shard). Walk me through it.', a: '<p>Stripe\'s four steps. <b>Dual write</b>, plus a backfill of the history. <b>Change reads</b>, with a shadow comparison, until there are zero mismatches. <b>Change writes</b> to the new store. <b>Delete</b> the old data. Put each switch behind a flag. The alternative is one writer plus <a href="cdc-pipelines.html">change data capture (CDC)</a> into the new store, which avoids dual writes that are not atomic.</p><p>Figma first did a <b>logical</b> shard: it routed queries as if the data were sharded, before moving any data. That made the physical move less risky.</p>', lvl: 'deep' },
      { q: 'How do you roll back a migration halfway?', a: '<p>Design the rollback for each phase. Until contract, the old shape is still complete, so rollback means flipping the read or write flag back. A backfill is paused, not undone: the new column is simply ignored. After contract there is no cheap way back. That is why contract waits for a settling period and goes in a separate release. With schema tools, abort before the swap and drop the copy (ghost) table.</p>', lvl: 'core' },
      { q: 'How do Flyway or Liquibase fit into zero-downtime deploys?', a: '<p>They number migrations, run them in order and record which ones ran. Zero downtime comes from <b>what</b> each version contains. Expand scripts ship with or before the code that needs them; contract scripts go in a later version.</p><p>Long backfills do not belong in a migration that runs at startup and blocks the app from starting: run them as separate jobs. Set <code>lock_timeout</code> in each script. Keep <code>CREATE INDEX CONCURRENTLY</code> outside a transaction (Flyway can run a script without one).</p>', lvl: 'core' },
      { q: 'Your team wants a 4-hour maintenance window for a big schema change. How do you convince them otherwise?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience. EU = European Union; US = United States.</em><br><b>Situation</b>: a 900 M-row orders table needed a new tenant key, and the plan was a Saturday window. <b>Task</b>: avoid downtime for EU and US customers. <b>Action</b>: I showed that the window could overrun (a test UPDATE on a copy took 6 h) and that the only rollback was a restore. I proposed expand/contract: a metadata-only ADD COLUMN with lock_timeout, dual write behind a flag, a throttled keyset backfill per tenant with checkpoints, and a pilot wave first. <b>Result</b>: done over 4 days, with the 99th-percentile (p99) latency up 7%, no downtime, and one tenant retried from its checkpoint after bad legacy data.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Postgres: expand with lock_timeout, CONCURRENTLY and NOT VALID', lang: 'sql',
        code: `-- V42__expand_orders_customer.sql  (Postgres 15+)
-- Run outside a transaction block: CREATE INDEX CONCURRENTLY requires it.
SET lock_timeout = '2s';          -- give up fast instead of queueing everyone
SET statement_timeout = '15s';

-- 1. Metadata-only: nullable column, no table rewrite
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_id bigint;
-- (PG 11+: a constant DEFAULT would also avoid a rewrite)

-- 2. Index without blocking writes (takes SHARE UPDATE EXCLUSIVE)
SET statement_timeout = 0;        -- may run for a long time
SET lock_timeout = 0;             -- it waits for older transactions to end, but blocks no
                                  -- reads or writes meanwhile; a timeout here would leave
                                  -- an INVALID index that IF NOT EXISTS skips on a retry
CREATE INDEX CONCURRENTLY IF NOT EXISTS orders_customer_id_idx
  ON orders (customer_id);

-- 3. Constraints enforced for new rows only; no full scan under a strong lock
SET lock_timeout = '2s';
SET statement_timeout = '15s';
ALTER TABLE orders
  ADD CONSTRAINT orders_customer_fk FOREIGN KEY (customer_id)
  REFERENCES customers (id) NOT VALID;
ALTER TABLE orders
  ADD CONSTRAINT orders_customer_nn CHECK (customer_id IS NOT NULL) NOT VALID;

-- ---- later, AFTER the backfill (separate migration) ----
-- VALIDATE scans the table but does not block reads or writes on orders.
SET statement_timeout = 0;
ALTER TABLE orders VALIDATE CONSTRAINT orders_customer_fk;
ALTER TABLE orders VALIDATE CONSTRAINT orders_customer_nn;
-- PG 12+: a valid CHECK lets SET NOT NULL skip its own scan
ALTER TABLE orders ALTER COLUMN customer_id SET NOT NULL;
ALTER TABLE orders DROP CONSTRAINT orders_customer_nn;

-- If a CONCURRENTLY build failed, it leaves an INVALID index. Drop it before a retry:
-- SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;`,
        note: 'The migration runner should retry a statement that fails with <code>lock_not_available</code> (SQLSTATE 55P03) after a short backoff. The index build is the exception: check <code>indisvalid</code> and drop a failed index first. The FK check during VALIDATE takes ROW SHARE on <code>customers</code>, which is also weak.'
      },
      {
        title: 'Postgres: per-tenant backfill PROCEDURE with COMMIT per batch and a checkpoint', lang: 'sql',
        code: `CREATE TABLE IF NOT EXISTS migration_checkpoint (
  job text, tenant_id bigint, last_id bigint NOT NULL DEFAULT 0,
  rows_done bigint NOT NULL DEFAULT 0, state text NOT NULL DEFAULT 'RUNNING',
  attempts int NOT NULL DEFAULT 0, last_error text, updated_at timestamptz DEFAULT now(),
  PRIMARY KEY (job, tenant_id));

CREATE OR REPLACE PROCEDURE backfill_customer_id(p_tenant bigint, p_batch int DEFAULT 5000,
                                                 p_max_lag interval DEFAULT '2 s')
LANGUAGE plpgsql AS $$
DECLARE v_last bigint; v_max bigint; v_n bigint;
BEGIN
  INSERT INTO migration_checkpoint (job, tenant_id) VALUES ('customer_id', p_tenant)
    ON CONFLICT (job, tenant_id) DO UPDATE SET attempts = migration_checkpoint.attempts + 1,
                                               state = 'RUNNING';
  SELECT last_id INTO v_last FROM migration_checkpoint
   WHERE job = 'customer_id' AND tenant_id = p_tenant;
  COMMIT;
  LOOP
    -- keyset: the next p_batch ids of this tenant after the checkpoint
    SELECT max(id) INTO v_max FROM (
      SELECT id FROM orders WHERE tenant_id = p_tenant AND id > v_last
      ORDER BY id LIMIT p_batch) s;
    EXIT WHEN v_max IS NULL;
    UPDATE orders o SET customer_id = a.customer_id
      FROM accounts a
     WHERE o.tenant_id = p_tenant AND o.id > v_last AND o.id <= v_max
       AND a.id = o.account_id AND o.customer_id IS NULL;     -- idempotent
    GET DIAGNOSTICS v_n = ROW_COUNT;
    UPDATE migration_checkpoint SET last_id = v_max, rows_done = rows_done + v_n, updated_at = now()
     WHERE job = 'customer_id' AND tenant_id = p_tenant;
    COMMIT;                                   -- batch + checkpoint are atomic (PG 11+)
    v_last := v_max;
    -- throttle: wait while any replica is behind (pg_stat_replication, PG 10+)
    WHILE (SELECT coalesce(max(replay_lag), '0') FROM pg_stat_replication) > p_max_lag LOOP
      PERFORM pg_sleep(0.5);
    END LOOP;
  END LOOP;
  UPDATE migration_checkpoint SET state = 'DONE', updated_at = now()
   WHERE job = 'customer_id' AND tenant_id = p_tenant;
  COMMIT;
END $$;
-- CALL backfill_customer_id(1207);   -- top-level CALL, not inside BEGIN … COMMIT`,
        note: 'An index on <code>(tenant_id, id)</code> keeps each keyset step cheap. If a batch fails, the error aborts the call and the checkpoint still holds the last committed id; a scheduler marks the tenant FAILED, records the error and retries with backoff. <code>replay_lag</code> can read stale when the primary is idle; that only makes the throttle more cautious.'
      },
      {
        title: 'Java 21: wave scheduler with per-tenant retries', lang: 'java',
        code: `// Spring Boot 3, JdbcTemplate. Runs N tenants per wave; a failed tenant is retried
// and resumes from its checkpoint because the procedure reads migration_checkpoint.
@Component
public class WaveScheduler {
  private static final Logger log = LoggerFactory.getLogger(WaveScheduler.class);
  private final JdbcTemplate jdbc;
  public WaveScheduler(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  public void run(List<Long> tenants, int parallel, int maxAttempts) throws InterruptedException {
    for (List<Long> wave : partition(tenants, parallel)) {
      try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
        for (long t : wave) pool.submit(() -> migrateTenant(t, maxAttempts));
      } // close() waits for the whole wave to finish
      if (isPaused()) { log.info("paused after wave; resume re-runs from checkpoints"); return; }
    }
  }

  private void migrateTenant(long tenant, int maxAttempts) {
    for (int attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // autocommit connection, so the procedure is allowed to COMMIT per batch
        jdbc.execute("CALL backfill_customer_id(" + tenant + ", 5000, interval '2 s')");
        return;
      } catch (DataAccessException e) {
        jdbc.update("UPDATE migration_checkpoint SET state='FAILED', last_error=? " +
                    "WHERE job='customer_id' AND tenant_id=?", e.getMessage(), tenant);
        log.warn("tenant {} attempt {} failed: {}", tenant, attempt, e.getMessage());
        sleep(Duration.ofSeconds((long) Math.pow(2, attempt)));
      }
    }
  }

  private boolean isPaused() {
    return Boolean.TRUE.equals(jdbc.queryForObject(
        "SELECT paused FROM migration_control WHERE job='customer_id'", Boolean.class));
  }
  private static <T> List<List<T>> partition(List<T> l, int n) {
    List<List<T>> out = new ArrayList<>();
    for (int i = 0; i < l.size(); i += n) out.add(l.subList(i, Math.min(l.size(), i + n)));
    return out;
  }
  private static void sleep(Duration d) {
    try { Thread.sleep(d); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); }
  }
}`,
        note: 'The tenant id is a <code>long</code>, so concatenating it is safe; never concatenate strings into SQL. Do not call this from a <code>@Transactional</code> method: the procedure must be a top-level CALL to COMMIT. Flyway runs the expand script before the app starts; this job runs separately.'
      }
    ],

    related: ['strangler-fig', 'cdc-pipelines', 'deployment-strategies', 'consistency-models', 'sd:distributed-sql', 'sd:payment-gateway']
  });
})();
