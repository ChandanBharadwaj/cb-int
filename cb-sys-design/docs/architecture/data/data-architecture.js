(function () {
  // Replay model (estimates): one projector applies ~50k events/s; an aggregate load costs ~20 µs per event read + one round trip.
  const PROJ_RATE = 50000, PER_EVENT_MS = 0.02, RTT_MS = 1;
  const dur = (s) => (s < 1 ? Math.round(s * 1000) + ' ms' : s < 120 ? s.toFixed(1) + ' s' : s < 7200 ? (s / 60).toFixed(1) + ' min' : s < 172800 ? (s / 3600).toFixed(1) + ' h' : (s / 86400).toFixed(1) + ' days');
  const total = (v) => v.perDay * 365 * v.years;

  SD.register({
    slug: 'data-architecture',
    domain: 4,
    title: 'Data Architecture: Mesh, Lake, CQRS, ES',
    examples: 'Data mesh, lakehouse, Axon',
    tagline: 'Two questions that are often mixed up. <b>Where does the data for reports and analysis live, and who owns it?</b> (a warehouse, a lake, a lakehouse or a mesh). And <b>how does the running application store its own data?</b> (rows that are updated in place, separate read tables, or a log of every change). Decide each one separately.',
    tldr: {
      problem: 'One database cannot serve every need. The order service wants fast, correct writes. Finance wants five years of history joined across ten systems. Data scientists want the raw files. A central data team becomes the bottleneck, and the tables behind the application are shaped for saving data, not for the questions people ask.',
      idea: '<b>Separate operational data</b> (what runs the business now) <b>from analytical data</b> (history for reports). Move data from one to the other with events or with <b>change data capture (CDC)</b>, which copies every database change as it happens. For analytics: store the raw data cheaply and clean it in layers (called bronze, silver and gold), and decide whether a central team or the <b>business teams themselves</b> own the datasets (the second is a <b>data mesh</b>). For the application: use <b>Command Query Responsibility Segregation (CQRS)</b>, separate models for writing and reading, when the two need different shapes. Use <b>event sourcing (ES)</b>, storing every change as an event, only where the history itself has business value.',
      insight: 'These are decisions about <b>organisation and consistency</b> that carry technology names. A data mesh fails when business teams cannot own data. Event sourcing fails when nobody needs the history, yet everybody pays for event versions, rebuilt read tables and reads that lag behind writes.',
      numbers: [
        { v: '2005', l: 'Fowler describes Event Sourcing (in his "eaaDev" notes); his bliki article on CQRS follows in 2011' },
        { v: '4', l: 'data mesh principles (Dehghani, martinfowler.com, Dec 2020)' },
        { v: '3 layers', l: 'bronze · silver · gold: raw, cleaned, ready for reports. Called the medallion layout (Databricks docs; best practice, not a rule)' }
      ]
    },

    intro: {
      what: '<b>Data architecture</b> decides where data is stored, in what shape, who owns it and how it moves. Every company has two kinds of data work. <b>Operational</b> data runs the business right now: place this order, withdraw 50 euros. It needs many small, fast, correct reads and writes. This kind of work is called online transaction processing (OLTP). <b>Analytical</b> data answers questions over history: revenue by region, which accounts look like fraud. It needs a few very large reads over years of data.<br><br>If both run on one database, they get in each other\'s way. So the first rule is to <b>separate them</b> and copy data from the operational side to the analytical side. Two common ways to copy: the application publishes <b>events</b> (records of what happened), or a tool reads the database\'s log of changes. The second is <b>change data capture (CDC)</b>.<br><br>On the analytical side there are four options:<br>• A <b>data warehouse</b> is a database built for reports. Data is cleaned and given a fixed structure before it is loaded. A central team runs it.<br>• A <b>data lake</b> is cheap file storage that holds raw files in any format. Structure is applied only when you read.<br>• A <b>lakehouse</b> is a lake plus a <b>table format</b> (Delta Lake, Iceberg, Hudi): software that makes the files behave like database tables, with safe all-or-nothing updates and a fixed structure.<br>• A <b>data mesh</b> is not a storage technology. It is a way to organise ownership: each business team publishes its own data as a <b>data product</b>, and a platform team gives them the tools.<br><br>On the operational side there are three options:<br>• <b>CRUD</b> (create, read, update, delete): one row per thing, updated in place. The old value is gone.<br>• <b>CQRS</b> (Command Query Responsibility Segregation): one model for changing data and separate <b>read models</b>, tables shaped for each screen.<br>• <b>Event sourcing (ES)</b>: never update. Store every change as an event that cannot be altered ("50 withdrawn"), and work out the current state by replaying the events. A read table built from events is a <b>projection</b>.<br><br>Why this matters: each step to the right gives you more (history, speed for reads, team independence) and costs more (delay between a write and what readers see, more parts to run). The skill is to choose the simplest option that meets the need, separately for each side.',
      analogy: {
        icon: '🏦',
        title: 'A bank ledger and the monthly reports',
        text: 'A bank never overwrites your balance: it writes every deposit and withdrawal into a ledger, and the balance is just the sum. That is <b>event sourcing</b>. The statement, the fraud dashboard and the branch report are different views computed from that ledger: <b>projections</b>, separated from writes as in <b>CQRS</b>. Head office gathers all branch ledgers into one archive for analysts: the warehouse or lake. The analogy stops at speed: a real bank batch runs nightly, while software projections update in milliseconds to seconds.'
      },
      problem: 'A financial technology company keeps one Postgres database for everything.<br><br>• At month-end, analysts run large report queries on it. Payments slow down: the slowest 1% of requests (the 99th percentile, p99) take five times longer.<br>• The fraud team asks "what did this account look like on 3 March?". Nobody can answer, because each row was overwritten with its latest value.<br>• A central data team of six people owns 400 data pipelines and has a 3-month backlog. Every new report waits in their queue.<br><br>These are three different problems: one database doing two kinds of work, history being thrown away, and one team owning all the data. The question this page answers is: <b>how do you shape and own data so that the application stays fast and correct, while reports stay fresh and trusted?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One database for everything',
          text: 'The application writes rows and updates them in place. Reports, dashboards and machine-learning (ML) jobs all read the same <b>production database</b>. It is simple, and every reader sees the latest data. <b>This works until the reports get heavy or the company grows beyond a few teams</b>, and for a small product it is the right choice.',
          scene: {
            nodes: [
              { id: 'app', label: 'App', sub: 'UPDATE in place', kind: 'service', at: [70, 0] },
              { id: 'bi', label: 'Reports + ML', sub: 'heavy scans', kind: 'client', at: [350, 0] },
              { id: 'db', label: 'Prod DB', sub: 'current rows only', kind: 'store', at: [210, 110] }
            ],
            edges: [{ from: 'app', to: 'db' }, { from: 'bi', to: 'db' }],
            flow: ['app>db', 'bi>db'],
            badges: { db: ['one copy', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Scans hurt writes, history is gone, one team is the bottleneck',
          text: 'Month-end report queries slow down payments. Rows that were overwritten cannot answer "what was true then?". Every new report waits in the queue of the <b>central data team</b>, who move data they do not understand. <b>This is the problem:</b> one database does two jobs, history is lost, and one team is the bottleneck for everyone.',
          scene: {
            nodes: [
              { id: 'app', label: 'App', sub: 'p99 x5', kind: 'service', at: [70, 0] },
              { id: 'bi', label: 'Reports + ML', sub: 'waiting', kind: 'client', at: [350, 0] },
              { id: 'db', label: 'Prod DB', sub: 'history lost', kind: 'store', at: [210, 110] },
              { id: 'team', label: 'Data team', sub: '3-month backlog', kind: 'team', at: [350, 220] }
            ],
            edges: [{ from: 'app', to: 'db' }, { from: 'bi', to: 'db' }, { from: 'team', to: 'db', dashed: true }],
            flow: ['bi>db', 'app>db'],
            err: ['db'], warn: ['team', 'app'],
            badges: { db: ['contention', 'err'], team: ['bottleneck', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Events out, layered analytics, owned products',
          text: 'The application records <b>events</b> (or a tool streams its database changes, called change data capture, CDC). Read models answer the application\'s own queries. A <b>lakehouse</b> stores the same events raw (bronze), cleans them (silver) and shapes them for reports (gold), and the <b>team that knows the data</b> owns it from end to end. <b>This is the fix because</b> reports no longer touch the production database, history is kept, and no central queue is in the way. The cost: reports are slightly behind, and there is more to run. <b>Choose less</b> for a small product: a read-only copy of the database plus a managed warehouse is enough.',
          scene: {
            nodes: [
              { id: 'app', label: 'App', sub: 'append events', kind: 'service', at: [70, 0] },
              { id: 'db', label: 'Event store', sub: 'source of truth', kind: 'store', at: [70, 110] },
              { id: 'rm', label: 'Read model', sub: 'balance view', kind: 'cache', at: [210, 110] },
              { id: 'lh', label: 'Lakehouse', sub: 'bronze→gold', kind: 'store', at: [350, 110] },
              { id: 'bi', label: 'Reports + ML', sub: 'own copy', kind: 'client', at: [350, 220] }
            ],
            edges: [{ from: 'app', to: 'db' }, { from: 'db', to: 'rm' }, { from: 'db', to: 'lh', bend: 0.3 }, { from: 'lh', to: 'bi' }],
            flow: ['app>db', ['db>rm', 'db>lh'], 'lh>bi'],
            ok: ['db', 'lh'],
            badges: { lh: ['no prod load', 'ok'] }
          }
        }
      ],
      usedBy: ['Databricks (Delta Lake, lakehouse)', 'Netflix (created Apache Iceberg)', 'Uber (created Apache Hudi)', 'Zalando (data mesh talks)', 'Intuit (data mesh strategy)', 'Axon Framework and EventStoreDB users (event sourcing)'],
      whenToUse: [
        'Analytics needs history and joins across systems that production databases should not serve',
        'Many domains produce data and a central team cannot understand or keep up with all of it',
        'The <b>history is the product</b> (ledgers, audit, insurance claims) or reads and writes need very different models'
      ],
      whenNot: [
        'A small product with one team: a read replica plus a managed warehouse is enough',
        'Plain forms that only create, read, update and delete records (CRUD), with no need for an audit trail: event sourcing adds event versions, projections and delay for nothing',
        'Domain teams lack data skills and platform support: a mesh then becomes many small swamps (see <a href="conways-law.html">Conway\'s Law</a>)'
      ],
      glossary: [
        { term: 'Operational vs analytical data', def: 'Operational data runs the business now, with many small reads and writes (online transaction processing, OLTP). Analytical data is history used for reports, with few very large reads.' },
        { term: 'Data warehouse', def: 'A database built for reports. Data is cleaned and given a fixed structure before loading (schema-on-write). Two classic designs: one tidy company-wide core (Inmon), or star schemas (Kimball). A company-wide one is an enterprise data warehouse (EDW).' },
        { term: 'Star schema', def: 'A report-friendly layout: one central table of events to count, called facts (transactions), surrounded by tables that describe them, called dimensions (account, date, merchant).' },
        { term: 'Data lake', def: 'Cheap file storage holding raw files of any format. A structure is applied only when the data is read (schema-on-read).' },
        { term: 'Data swamp', def: 'A data lake that nobody owns or documents, so nobody can find or trust anything in it.' },
        { term: 'Lakehouse', def: 'A lake whose files are managed by an open table format (Delta Lake, Iceberg, Hudi). The format adds all-or-nothing updates, a fixed structure and the ability to read the data as it was at an earlier time (time travel).' },
        { term: 'Medallion layers (bronze, silver, gold)', def: 'Three stages of cleaning. Bronze: raw data exactly as received. Silver: cleaned, de-duplicated, with proper types. Gold: shaped for a specific report or use.' },
        { term: 'Data mesh', def: 'A way to organise data ownership, with four principles: each business area owns its data, data is treated as a product, a shared self-service platform, and common rules agreed by all and enforced automatically (federated governance).' },
        { term: 'Data product', def: 'A dataset that a team publishes with an owner, a documented structure, quality guarantees and documentation, so others can use it without asking.' },
        { term: 'Change data capture (CDC)', def: 'Reading every saved change from a database\'s log and sending it to other systems, in order.' },
        { term: 'ETL (extract, transform, load)', def: 'The classic pipeline: take data out of a source, reshape it, and load it into the warehouse.' },
        { term: 'CRUD', def: 'Create, read, update, delete: storing one row per thing and overwriting it when it changes.' },
        { term: 'CQRS', def: 'Command Query Responsibility Segregation: use one model to change data and a different model to read it. A command is a request to change something; a query only reads.' },
        { term: 'Event sourcing (ES)', def: 'Storing every state change as an event that is never altered, and working out the current state by replaying the events.' },
        { term: 'Aggregate / stream', def: 'An aggregate is one object whose rules are checked as a unit, such as one bank account. Its stream is the ordered list of all its events.' },
        { term: 'Projection (read model)', def: 'A read table built by applying events in order, such as a balance table or a monthly statement. The program that builds it is a projector.' },
        { term: 'Snapshot', def: 'A saved copy of an aggregate\'s state at some event number, so that loading it reads only the events after that point.' },
        { term: 'Rehydrate', def: 'To rebuild the current state of an aggregate by reading its snapshot and events.' },
        { term: 'Eventual consistency', def: 'Readers may see a slightly old value for a short time after a write, and catch up soon after.' },
        { term: 'Optimistic concurrency', def: 'No lock is taken. Each write says which version it expects; if someone else wrote first, the write is rejected and retried.' },
        { term: 'Upcasting', def: 'Converting an old event version to the current shape as it is read, without rewriting the stored events.' },
        { term: 'PII, GDPR, crypto-shredding', def: 'Personally identifiable information (PII) is data about a person. The General Data Protection Regulation (GDPR) is the European law that lets a person demand its deletion. Crypto-shredding meets that demand in a log that cannot be changed: encrypt each person\'s data with its own key and delete the key.' },
        { term: 'ACID, BI, ACL', def: 'ACID (atomic, consistent, isolated, durable) names the guarantees of a database transaction. Business intelligence (BI) means reports and dashboards. An access control list (ACL) says who may read what.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Separate operational and analytical data</b>: different kinds of work, different stores, and explicit flows between them',
        '<b>One writer per fact</b>: each piece of data has exactly one owning system; everything else is a copy',
        '<b>Keep the raw input unchanged</b>: keep what arrived (the bronze layer or the event log), so anything built from it can be computed again',
        '<b>Data as a product</b>: owned, documented, versioned, with measured targets for quality and freshness called service level objectives (SLOs)',
        '<b>Models fit the question</b>: a write model that protects the business rules, and read models and star schemas for queries',
        '<b>Governance as code</b>: who may access data, how it is classified and how long it is kept are enforced by the platform, not by wiki pages'
      ],
      nonFunctional: [
        'Analytical queries never touch the primary database of the application, the online transaction processing (OLTP) database (DB): 0 report queries on the write path',
        'Freshness: read models are seconds behind for the application, and cleaned (silver) data is &lt; 1 h behind for most analytics (<em>typical targets</em>)',
        'Any projection or gold table can be rebuilt from the raw data within an agreed time (e.g. &lt; 4 h)',
        'Time to a new trusted dataset: days, not a quarter in a central queue',
        'Every dataset has a named owner and lineage back to its source',
        'Personal data can be erased within the legal deadline, even from logs that cannot be changed',
      ],
      outOfScope: [
        '<b>Data swamp</b>: a lake with no owners, no defined structure and no catalog (a searchable list of what data exists)',
        '<b>Event sourcing everywhere</b>: applied to every data-entry screen, not only the few areas that need history',
        '<b>Mesh as a rename</b>: the central team still does all the work, and is now called "platform"',
        '<b>Events as a shared database</b>: other services read your internal event format as if it were your public interface',
        '<b>Reports on the primary</b>: analytics queries that scan the application\'s own database'
      ]
    },

    calculator: {
      intro: 'This models the cost of <b>event sourcing</b>: storing every change as an event and never deleting any. You set how many events arrive, how big they are and how long you keep them. The outputs show how much storage that needs and how long two operations take. <b>Loading one aggregate</b> means reading the events of one object, such as one account, to work out its current state. <b>Rebuilding a projection</b> means reading <i>every</i> event of the whole system to refill one read table. A <b>snapshot</b> is a saved copy of an object\'s state, so a load reads only the events after it. With the defaults a load drops from about 41 ms to 6 ms with snapshots, but rebuilding one projection still takes about 2 days. Try this: change <b>Take a snapshot every N events</b> and see that the rebuild time does not move at all.',
      inputs: [
        { id: 'perDay', label: 'Events stored per day', help: 'How many state changes (deposits, orders, clicks) the system records each day. More events means more storage and longer rebuilds.', min: 10000, max: 500000000, value: 5000000, log: true, fmt: 'num' },
        { id: 'size', label: 'Average size of one event', help: 'The data of the event plus its technical details (id, time, version), in bytes (B). Smaller is cheaper.', min: 100, max: 10000, value: 600, unit: 'B', log: true },
        { id: 'years', label: 'Years of events you keep', help: 'Event sourcing normally keeps everything, because the events are the source of truth. Longer history means more storage and slower rebuilds.', min: 1, max: 10, value: 5, unit: 'yr' },
        { id: 'stream', label: 'Events per object over its lifetime', help: 'How many events one object collects, for example one bank account. The list of events for one object is its stream. Shorter streams load faster.', min: 10, max: 100000, value: 2000, log: true, fmt: 'num' },
        { id: 'snap', label: 'Take a snapshot every N events', help: 'How often the current state of an object is saved, so a load can start there and read only newer events. A smaller N gives faster loads and stores more snapshots.', min: 10, max: 10000, value: 200, log: true, fmt: 'num' },
        { id: 'proj', label: 'Read tables built from events (projections)', help: 'How many separate read tables are filled from the events, such as a balance table and a monthly statement.', min: 1, max: 30, value: 6 }
      ],
      outputs: [
        { label: 'Total events stored', help: 'Events per day × 365 × years kept.', fmt: 'num', f: (v) => total(v) },
        { label: 'Storage needed for the events (with indexes)', help: 'Total events × event size × 1.5, where the extra half is an estimate for indexes. Lower is cheaper.', fmt: 'bytes', f: (v) => total(v) * v.size * 1.5 },
        { label: 'Time to load one object: without vs with snapshots', help: 'How many events are read (ev) and how long it takes to rebuild the state of one object. Lower is better. This is where snapshots help.', fmt: 'raw', f: (v) => { const a = v.stream * PER_EVENT_MS + RTT_MS, b = Math.min(v.stream, v.snap) * PER_EVENT_MS + 2 * RTT_MS; return v.stream.toLocaleString() + ' ev ≈ ' + dur(a / 1000) + ' vs ≤ ' + Math.min(v.stream, v.snap).toLocaleString() + ' ev ≈ ' + dur(b / 1000); } },
        { label: 'Time to rebuild one read table from the first event', help: 'Needed when you add a new read table or fix a bug in one. Every stored event is read again. Lower is better; snapshots do not shorten it.', fmt: 'raw', f: (v) => dur(total(v) / PROJ_RATE) },
        { label: 'Time to rebuild all read tables (one after another · all at once)', help: 'The first value rebuilds them in turn, the second runs them side by side. Running them in parallel is the simple way to save time.', fmt: 'raw', f: (v) => dur(total(v) * v.proj / PROJ_RATE) + ' · ' + dur(total(v) / PROJ_RATE) },
        { label: 'Storage for snapshots (latest one per object)', help: 'One snapshot per object, estimated at about 4 times the size of an event. Small compared with the events themselves.', fmt: 'bytes', f: (v) => (v.stream >= v.snap ? total(v) / v.stream * v.size * 4 : 0) }
      ],
      note: '<b>How the numbers are worked out.</b> The speeds are <em>estimates</em>: one projector applies about 50,000 simple events per second, reading one event while loading an aggregate takes about 20 microseconds (µs), and one network round trip takes 1 ms. Measure your own. <b>What to notice:</b> snapshots shorten the loading of one aggregate, not the rebuilding of a projection. A new or repaired projection must read every event since the first one (or since its own saved position), so its rebuild time grows with the total history. That is why teams keep projections cheap, rebuild them in parallel or from a lakehouse copy, and keep streams short, for example by closing the books and starting a new stream each period.',
    },

    api: [
      { m: 'ADR', p: 'ADR-014: Event-source the Ledger, CRUD elsewhere', d: 'An architecture decision record (ADR) is a short note on one design decision. This one says which parts of the business use event sourcing and why (audit, questions about the past), which stay CRUD, how events reach analytics (an outbox table or change data capture), and how personal data is erased.' },
      { m: 'EVENT', p: 'ledger.MoneyWithdrawn v2', d: 'The format of one event: <code>accountId</code>, <code>amountCents</code>, <code>currency</code>, <code>occurredAt</code>, plus technical details (what caused it, which request it belongs to, its format version). Named in the past tense, in business words. Fields are only ever added.' },
      { m: 'SQL', p: 'events (stream_id, version) UNIQUE', d: 'A table that is only ever appended to. The unique key gives <b>optimistic concurrency</b>: two writers that both expect the same version cannot both append.' },
      { m: 'YAML', p: 'Data product contract: ledger.daily_balances', d: 'Owning team, structure, freshness target (e.g. ready by 06:00 Coordinated Universal Time (UTC)), quality checks, classification (personally identifiable information, PII), access rules and how long an old version stays available. It lives in Git with the code that produces the data.' },
      { m: 'POLICY', p: 'Federated governance rules', d: 'Global rules that every data product must meet, enforced by the platform: naming, PII tagging, encryption, retention, and ids that match across products. The business teams decide everything else.' },
      { m: 'DOC', p: 'Medallion layer conventions', d: 'Bronze: raw, append-only, as received. Silver: de-duplicated, properly typed, with matching keys, merged into the current state. Gold: business totals and star schemas for each use.' }
    ],
    dataModel: [
      { name: 'events', store: 'Postgres (event store)', fields: [['global_position', 'bigint identity', 'pk'], ['stream_id', 'uuid', 'idx'], ['version', 'int'], ['event_type', 'text'], ['schema_version', 'smallint'], ['payload', 'jsonb'], ['recorded_at', 'timestamptz']], note: 'UNIQUE (stream_id, version) is the concurrency guard. Never UPDATE or DELETE rows (except erasure tooling).' },
      { name: 'snapshots', store: 'Postgres', fields: [['stream_id', 'uuid', 'pk'], ['version', 'int'], ['state', 'jsonb'], ['state_schema', 'smallint']], note: 'A cache of folded state. Safe to delete at any time; rebuilt from events.' },
      { name: 'projection_checkpoint', store: 'Postgres (read DB)', fields: [['projection', 'text', 'pk'], ['position', 'bigint'], ['updated_at', 'timestamptz']], note: 'Written in the same transaction as the read-model update, so a projector restarts exactly where it stopped.' },
      { name: 'silver.accounts', store: 'Delta Lake / Iceberg', fields: [['account_id', 'string', 'pk'], ['balance_cents', 'bigint'], ['status', 'string'], ['source_version', 'bigint'], ['_ingested_at', 'timestamp']], note: 'Current state merged from bronze events or CDC. source_version makes the MERGE idempotent and order-safe.' }
    ],

    architecture: {
      title: 'Operational CQRS + ES feeding a lakehouse',
      nodes: [
        { id: 'client', label: 'Clients', sub: 'app · partners', kind: 'client', wide: [90, 60], tall: [70, 0], tip: 'Send commands (withdraw 50) and queries (show balance) to different endpoints.' },
        { id: 'cmd', label: 'Command API', sub: 'validate intent', kind: 'edge', wide: [280, 60], tall: [210, 0], tip: 'Accepts commands, loads the aggregate, and returns success or a business error. No reads for screens here.' },
        { id: 'agg', label: 'Account aggregate', sub: 'rehydrate · decide', kind: 'service', wide: [470, 60], tall: [350, 0], tip: 'Rebuilds state from snapshot + events, checks invariants (no overdraft, not closed) and emits new events.' },
        { id: 'es', label: 'Event store', sub: 'append-only log', kind: 'store', wide: [660, 60], tall: [350, 105], tip: 'Postgres table, EventStoreDB/KurrentDB or Axon Server. Source of truth. (stream_id, version) unique.' },
        { id: 'bus', label: 'Event feed', sub: 'subscription · Kafka', kind: 'queue', wide: [850, 60], tall: [210, 105], tip: 'Projectors and downstream consumers tail the log by global position. Published integration events can differ from internal ones.' },
        { id: 'proj', label: 'Projectors', sub: 'balance · statement', kind: 'compute', wide: [660, 170], tall: [210, 210], tip: 'Fold events into read models and store a checkpoint. Idempotent, rebuildable from event 0.' },
        { id: 'read', label: 'Read models', sub: 'Postgres · Redis · ES', kind: 'cache', wide: [470, 170], tall: [70, 210], tip: 'Denormalised views shaped for each screen. Eventually consistent with the event store.' },
        { id: 'query', label: 'Query API', sub: 'read-only', kind: 'edge', wide: [280, 170], tall: [70, 105], tip: 'Serves screens from read models. Can return the version it reflects so clients can wait for their own write.' },
        { id: 'bronze', label: 'Bronze', sub: 'raw events · Delta', kind: 'store', wide: [850, 300], tall: [350, 210], tip: 'Raw, append-only copy of every event as received. Cheap object storage plus an open table format.' },
        { id: 'silver', label: 'Silver', sub: 'clean · MERGE state', kind: 'store', wide: [660, 300], tall: [350, 315], tip: 'Deduplicated, typed and conformed. Current state per entity via MERGE.' },
        { id: 'gold', label: 'Gold', sub: 'facts · dimensions', kind: 'store', wide: [470, 300], tall: [210, 315], tip: 'Business-level aggregates and star schemas (Kimball) per use case.' },
        { id: 'bi', label: 'BI · ML · domains', sub: 'consumers', kind: 'client', wide: [280, 300], tall: [70, 315], tip: 'Dashboards, notebooks, feature stores and other domains consuming data products.' },
        { id: 'gov', label: 'Governance', sub: 'catalog · PII · ACL', kind: 'policy', wide: [560, 410], tall: [210, 420], tip: 'Catalog, lineage, classification and access policy applied by the platform (e.g. Unity Catalog, Polaris, OpenMetadata).' }
      ],
      edges: [
        { from: 'client', to: 'cmd' },
        { from: 'cmd', to: 'agg' },
        { from: 'agg', to: 'es', bidi: true },
        { from: 'es', to: 'bus' },
        { from: 'bus', to: 'proj' },
        { from: 'proj', to: 'read' },
        { from: 'query', to: 'read' },
        { from: 'client', to: 'query' },
        { from: 'bus', to: 'bronze' },
        { from: 'bronze', to: 'silver' },
        { from: 'silver', to: 'gold' },
        { from: 'gold', to: 'bi' },
        { from: 'gov', to: 'silver', dashed: true },
        { from: 'gov', to: 'gold', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'write', title: 'Saving a change as an event (write side)', tone: 'info',
        steps: [
          { text: 'A client sends the command <code>Withdraw(acct-7, 50.00)</code> to the <b>Command API</b>. A command is a request to change something. It may be refused.', flow: ['client>cmd'], badges: { cmd: 'Withdraw 50' } },
          { text: 'The account object (the aggregate) must first know its current state. It loads its latest <b>snapshot</b>, a saved state at version 400, plus the 12 events after it, and applies them: balance 120.00, account open. Without the snapshot it would read all 412 events.', status: 'correct', flow: ['cmd>agg', 'agg>es'], badges: { agg: 'v412 · 120.00' } },
          { text: 'The business rules pass: there is enough money and the account is not closed. The aggregate produces the event <code>MoneyWithdrawn v2</code>. An event is a fact in the past tense. It can no longer be refused.', status: 'correct', nodes: ['agg'], ok: ['agg'], badges: { agg: ['MoneyWithdrawn', 'ok'] } },
          { text: 'The event is appended with <b>expected version 412</b> and becomes version 413. A unique key on (stream_id, version) guarantees that only one writer can add version 413. No row is ever updated, so nothing is lost.', status: 'correct', flow: ['agg>es'], ok: ['es'], badges: { es: ['v413 appended', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose event sourcing</b> where the history is itself valuable: ledgers, audit trails, insurance claims, anything where "what was true on 3 March?" must be answered. <b>Choose plain rows (CRUD)</b> for everything else: it is simpler, and readers see each write at once.', status: 'choose', nodes: ['es', 'agg'], badges: { es: ['history = value?', 'info'] } }
        ]
      },
      {
        id: 'read', title: 'Reading: fast tables that are a moment behind', tone: 'warn',
        steps: [
          { text: 'Programs called <b>projectors</b> follow the event log in order. The balance projector updates its row <b>and</b> saves its position in the log in one transaction, so after a restart it continues exactly where it stopped.', status: 'correct', flow: ['es>bus', 'bus>proj', 'proj>read'], badges: { proj: 'pos 9,812,331' } },
          { text: 'The same event also feeds a monthly-statement table and a fraud-score table. Each read model has the shape its screen needs and can live in a different store. This is the benefit of separating reads from writes (CQRS).', status: 'correct', flow: ['bus>proj', 'proj>read'], badges: { read: '3 views' } },
          { text: 'Right after the withdrawal, the client asks for the balance and sees <b>120.00</b>, not 70.00. The projector is 300 ms behind. This is <b>eventual consistency</b>, and it is the price of the separation.', status: 'problem', flow: ['client>query', 'query>read'], warn: ['read'], badges: { read: ['stale 300 ms', 'warn'] }, tone: 'warn' },
          { text: 'Two fixes. The command returns the new version (413), and the query waits until the read model has reached it. Or the screen shows the expected result at once and confirms it later. Do not read the event log directly to draw screens: it is not shaped for that.', status: 'fix', flow: ['client>query', 'query>read'], ok: ['read'], badges: { query: ['wait ≥ v413', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose separate read models (CQRS)</b> when reads and writes need very different shapes or volumes, and a short delay is acceptable. <b>Stay with one model</b> when users must always see their own write at once and the queries are simple.', status: 'choose', nodes: ['read', 'query'], badges: { read: ['a moment behind', 'info'] } }
        ]
      },
      {
        id: 'conflict', title: 'Two withdrawals at the same moment', tone: 'warn',
        steps: [
          { text: 'Two requests withdraw 100.00 from the same account at the same moment. Both load version 413 with a balance of 120.00.', flow: [['client>cmd', 'cmd>agg']], badges: { agg: '2 × v413' } },
          { text: 'Each one checks the rule alone and decides that 100.00 can be paid out. Both try to append version 414. If both succeeded, 200.00 would leave an account that held 120.00.', status: 'problem', flow: ['agg>es'], warn: ['agg'], badges: { agg: ['both OK?', 'warn'] } },
          { text: 'The first insert wins. The second breaks the rule <b>UNIQUE (stream_id, version)</b> and fails with database error 23505. The account is not overdrawn, and no lock was held while deciding. This is <b>optimistic concurrency</b>.', status: 'fix', nodes: ['es'], err: ['agg'], ok: ['es'], badges: { es: ['23505 conflict', 'err'] }, tone: 'warn' },
          { text: 'The losing request loads again (version 414, balance 20.00), runs the command again and now refuses it with <b>InsufficientFunds</b>. The retry is safe because the decision is made again on fresh state.', status: 'correct', flow: ['cmd>agg', 'agg>es'], ok: ['agg'], badges: { agg: ['rejected', 'ok'] }, tone: 'ok' },
          { text: '<b>Optimistic concurrency is the right choice</b> when conflicts on one object are rare, as for a bank account. <b>It is the wrong choice</b> for one object that hundreds of writers hit every second: split that object into smaller ones, or queue the writes.', status: 'choose', nodes: ['es'], badges: { es: ['version check', 'ok'] } }
        ]
      },
      {
        id: 'bug', title: 'A bug in a read table: rebuild it from history', tone: 'err',
        steps: [
          { text: 'A release changes the statement projector, and it starts counting reversed payments twice. The statements of 40,000 accounts are wrong.', status: 'problem', nodes: ['proj', 'read'], err: ['proj', 'read'], badges: { read: ['wrong totals', 'err'] }, tone: 'err' },
          { text: 'With rows updated in place, the correct values would now be overwritten and lost. Here the <b>events are untouched</b>. The bug lives only in a table that was computed from them.', status: 'correct', nodes: ['es'], ok: ['es'], badges: { es: ['truth intact', 'ok'] } },
          { text: 'Deploy the fix as a <b>new projection</b> (statement_v2) that reads the log again from position 0, next to the old one. This takes 2.4 hours, because every event is read. Snapshots do not help here.', status: 'tradeoff', flow: ['es>bus', 'bus>proj', 'proj>read'], badges: { proj: ['replay 2.4 h', 'warn'] }, tone: 'warn' },
          { text: 'An old event format appears during the replay: <code>Deposited v1</code>, with the amount stored as text. An <b>upcaster</b> converts it to version 2 as it is read, so the projectors only need to know the current format. Stored events are never rewritten.', status: 'fix', nodes: ['bus'], badges: { bus: 'upcast v1→v2' } },
          { text: 'When statement_v2 has caught up, point the Query API at it and delete the old table. Users see correct statements, and there was no downtime.', status: 'fix', flow: ['query>read'], ok: ['read', 'proj'], badges: { query: ['→ statement_v2', 'ok'] }, tone: 'ok' },
          { text: '<b>Being able to rebuild is the main payoff of keeping every event.</b> The cost: rebuild time grows with history, and every old event format must stay readable forever. Accept that cost only where wrong derived data must be repairable.', status: 'choose', nodes: ['es', 'proj'], badges: { proj: ['rebuildable', 'ok'] } }
        ]
      },
      {
        id: 'lake', title: 'Feeding the reports: raw, cleaned, ready', tone: 'info',
        steps: [
          { text: 'Every event is also copied, unchanged, into the <b>bronze</b> layer of the lakehouse. It is only ever appended to and is split into folders by date. Storage is cheap, and keeping the raw data means anything can be computed again later.', status: 'correct', flow: ['es>bus', 'bus>bronze'], badges: { bronze: '5M ev/day' } },
          { text: 'A continuous job removes duplicates, fixes the types and merges the current state of each account into the <b>silver</b> layer, using the table command <code>MERGE</code> (insert or update in one step). A version column makes repeated or late events harmless.', status: 'correct', flow: ['bronze>silver'], badges: { silver: 'MERGE by version' } },
          { text: 'The <b>gold</b> layer holds a <b>star schema</b> (the Kimball design): a table of transactions surrounded by tables for account, date and merchant. Analysts and machine-learning jobs read here. They never touch the event store, so reports cannot slow down payments.', status: 'fix', flow: ['silver>gold', 'gold>bi'], ok: ['gold'], badges: { gold: 'star schema' } },
          { text: 'Governance marks the bank account number (<code>iban</code>) as personally identifiable information (PII) and hides it in gold for most roles. The platform applies the rule, so every team gets it without extra work.', status: 'correct', flow: ['gov>silver', 'gov>gold'], badges: { gov: ['PII masked', 'ok'] }, tone: 'ok' },
          { text: 'A customer demands that their data be erased, a right under the General Data Protection Regulation (GDPR). Silver and gold can be rewritten (<code>DELETE</code>, then <code>VACUUM</code> to remove the old files). The event log cannot be changed. The answer is <b>crypto-shredding</b>: encrypt each customer\'s data with its own key and delete the key. Or keep personal data out of events from the start.', status: 'tradeoff', nodes: ['es', 'bronze'], warn: ['es', 'bronze'], badges: { es: ['GDPR vs immutable', 'warn'] }, tone: 'warn' },
          { text: '<b>Choose a lakehouse with these three layers</b> as the default for analytics. <b>A managed warehouse alone is enough</b> for a small company with a few sources. <b>Never let reports query the production database</b> once they are heavy enough to slow it down.', status: 'choose', nodes: ['bronze', 'silver', 'gold'], badges: { gold: ['reports read here', 'ok'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Make <b>two separate decisions</b>: how the application stores its data, and where analytical data lives. Start each one with the simplest option and move up only when you can name the problem that forces you to.', status: 'choose', nodes: ['es', 'silver'], badges: { es: ['decision 1', 'info'], silver: ['decision 2', 'info'] } },
          { text: '<b>Application data, default:</b> plain rows updated in place (CRUD), with change data capture to send changes to analytics. Simple, and readers see every write at once.', status: 'correct', flow: ['client>cmd', 'cmd>agg', 'agg>es', 'es>bus'], ok: ['es'], badges: { es: ['rows + CDC', 'ok'] }, tone: 'ok' },
          { text: '<b>Add separate read models (CQRS)</b> for the parts where reads and writes need different shapes or volumes. <b>Add event sourcing</b> only for the parts where the history is the product: ledgers, audit, claims.', status: 'correct', flow: ['bus>proj', 'proj>read', 'query>read'], ok: ['read'], tone: 'ok' },
          { text: '<b>Analytical data, small company (1–3 teams):</b> a read-only copy of the database plus a managed warehouse. <b>Most others:</b> a lakehouse with bronze, silver and gold layers, run by a central team.', status: 'correct', flow: ['bus>bronze', 'bronze>silver', 'silver>gold', 'gold>bi'], ok: ['bronze', 'silver', 'gold'], tone: 'ok' },
          { text: '<b>Many teams (about 50 or more)</b>, and the central data team is the bottleneck: move to a <b>data mesh</b>. Each business team owns its data products, on a shared platform, with rules enforced automatically.', status: 'choose', flow: [['gov>silver', 'gov>gold']], nodes: ['gov'], ok: ['gov'], badges: { gov: ['rules as code', 'ok'] } },
          { text: '<b>Never</b>: heavy reports on the production database; a lake with no owners or catalog; event sourcing for every screen; or a data mesh for three teams.', status: 'wrong', nodes: ['bi', 'es', 'gov'], err: ['bi'], badges: { bi: ['not on prod', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'Three decisions that are often bundled together and should be made separately: where analytical data lives, how the application stores its own data, and how large the organisation is. Pick one option per row, then read the diagram, the meters and the verdict below it. On every meter a long green bar is good and a short red bar is bad. The scores are <em>illustrative</em>. They follow the trade-offs described by Dehghani, by the lakehouse paper from the Conference on Innovative Data Systems Research (CIDR) in 2021, and by Fowler\'s warnings about CQRS.',
      meterHelp: {
        'Time to insight': 'How long it takes from "we need a new trusted dataset" to analysts being able to use it. Shorter is better; a long green bar means days, not months.',
        'Governance & trust': 'How well the data is owned, documented, protected and checked, so people can rely on it. Higher is better.',
        'Cost efficiency': 'How much value you get for the money spent on storage, platforms and people. A long green bar means cheap, which is good.',
        'Team autonomy': 'How far a product team can publish and change its own data without waiting for a central team. Higher is better.',
        'Complexity (inverse)': 'How hard the whole setup is to build and run. The bar is inverted: a long green bar means it is manageable, a short red bar means very complex.',
        'Consistency lag': 'How far reads are behind the latest write, first inside the application and then in analytics. A long green bar means a short delay, which is good.'
      },
      controls: [
        { id: 'ana', label: 'Where analytical data lives and who owns it', hint: 'Analytical data is the history used for reports, dashboards and machine learning.', type: 'seg', value: 'lakehouse', options: [
          { v: 'dw', l: 'Central warehouse', hint: 'A database built for reports, run by one central team. Data is cleaned and structured before loading (extract, transform, load: ETL). Highly trusted. Every new source waits in that team\'s queue, and data arrives in nightly or hourly batches.' }, { v: 'lake', l: 'Data lake', hint: 'Cheap storage for raw files in any format. Fast and cheap to fill. Without owners, a fixed structure and a catalog, nobody can trust or find anything: a "data swamp".' }, { v: 'lakehouse', l: 'Lakehouse', hint: 'A lake plus a table format (Delta, Iceberg, Hudi) that adds safe updates and a fixed structure. One copy serves reports and machine learning. Still run by a central team unless you add team ownership.' }, { v: 'mesh', l: 'Data mesh', hint: 'Each business team owns and publishes its own data products, on a shared platform with common rules. It removes the central bottleneck. It needs skilled teams and a platform, which is too much for a small company.' }] },
        { id: 'write', label: 'How the application stores its own data', hint: 'The operational side: the database behind the running application.', type: 'seg', value: 'cqrs', options: [
          { v: 'crud', l: 'CRUD + CDC', hint: 'Rows updated in place (create, read, update, delete), with change data capture (CDC) streaming every change to analytics. The simplest option, and readers see each write at once. Old values are overwritten.' }, { v: 'cqrs', l: 'CQRS (read models)', hint: 'Command Query Responsibility Segregation: a normal write database plus separate read tables shaped for each screen. Fast, simple queries. Read tables are a moment behind, and there is more to run.' }, { v: 'es', l: 'CQRS + event sourcing', hint: 'Every change is stored as an event that is never altered; state and read tables are computed from the events. Full history, an audit trail and rebuildable tables. The most complex option: event versions, snapshots, long rebuilds, and erasing personal data is hard.' }] },
        { id: 'org', label: 'Organisation size', hint: 'How many teams produce and use data. The best answer changes with size, because a central team does not scale with the number of teams.', type: 'seg', value: 'mid', options: [
          { v: 'small', l: '1–3 teams', hint: 'One team can know all the data. Central ownership works well, and anything heavier is overhead.' }, { v: 'mid', l: '10–30 teams', hint: 'A central data team starts to queue requests. A lakehouse still works, and the wait is growing.' }, { v: 'large', l: '50+ teams', hint: 'No central team can understand every dataset. Ownership has to move to the teams that produce the data.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0.04, Math.min(0.96, x));
        const A = s.ana, W = s.write, O = s.org;
        const big = O === 'large', small = O === 'small';
        // time to insight: central bottleneck grows with org size; mesh needs maturity
        let tti = { dw: 0.6, lake: 0.55, lakehouse: 0.72, mesh: 0.6 }[A];
        if (A === 'dw' || A === 'lakehouse') tti -= big ? 0.3 : O === 'mid' ? 0.08 : -0.1;
        if (A === 'mesh') tti += big ? 0.25 : small ? -0.3 : 0.05;
        if (A === 'lake') tti -= 0.1;
        if (W === 'es') tti += 0.05;
        let gov = { dw: 0.85, lake: 0.25, lakehouse: 0.7, mesh: big ? 0.65 : 0.4 }[A];
        let cost = { dw: 0.4, lake: 0.8, lakehouse: 0.72, mesh: small ? 0.2 : 0.5 }[A] - (W === 'es' ? 0.12 : W === 'cqrs' ? 0.05 : 0);
        let auto = { dw: 0.2, lake: 0.45, lakehouse: 0.4, mesh: 0.92 }[A];
        let cplx = { dw: 0.75, lake: 0.6, lakehouse: 0.6, mesh: small ? 0.15 : 0.35 }[A] - { crud: 0, cqrs: 0.15, es: 0.38 }[W];
        const lag = { crud: [0.85, 'ms (same DB) · CDC to analytics s–min'], cqrs: [0.6, 'read models 100 ms – s behind'], es: [0.5, 'projections 100 ms – s; rebuilds take hours'] }[W];
        const anaLag = { dw: 'nightly / hourly batch', lake: 'raw in minutes, trusted later', lakehouse: 'streaming silver in minutes', mesh: 'per product SLO' }[A];
        const metrics = [
          { k: 'Time to insight', v: tti >= 0.7 ? 'days' : tti >= 0.45 ? 'weeks' : 'months (queue)', s: c(tti) },
          { k: 'Governance & trust', v: gov >= 0.75 ? 'strong, central' : gov >= 0.55 ? 'good, platform-enforced' : 'weak: swamp risk', s: c(gov) },
          { k: 'Cost efficiency', v: cost >= 0.65 ? 'low: object storage' : cost >= 0.4 ? 'moderate' : 'high: duplicated platforms', s: c(cost) },
          { k: 'Team autonomy', v: auto >= 0.8 ? 'domains own data' : auto >= 0.4 ? 'self-serve, central model' : 'central team decides', s: c(auto) },
          { k: 'Complexity (inverse)', v: cplx >= 0.6 ? 'manageable' : cplx >= 0.3 ? 'significant' : 'very high', s: c(cplx) },
          { k: 'Consistency lag', v: lag[1] + ' · ' + anaLag, s: c(lag[0] - (A === 'dw' ? 0.15 : 0)) }
        ];
        const notes = [];
        if (A === 'dw') notes.push('Two classic designs: Inmon (one tidy company-wide core with smaller report databases, called marts, on top) or Kimball (star schemas that share common dimension tables). Strong trust, but every new source waits for the <b>central team</b>' + (big ? ', which at 50+ teams becomes the bottleneck.' : '.'));
        if (A === 'lake') notes.push('Cheap storage, with structure applied only at read time. But without safe updates, owners and a catalog the lake drifts into a <b>swamp</b>. The CIDR 2021 paper lists stale and unreliable data as the classic pain of running a lake and a warehouse side by side.');
        if (A === 'lakehouse') notes.push('Open table formats (Delta, Iceberg, Hudi) add all-or-nothing updates (the ACID guarantees of a database), an enforced structure and time travel to plain files, so one copy serves reports and machine learning. Organisationally it is still <b>central</b> unless you add ownership by the business teams.');
        if (A === 'mesh') notes.push(small ? 'A data mesh for 1–3 teams is overhead: four principles, a platform and shared governance for a handful of datasets. <b>Dehghani herself frames it for scale and complexity.</b>' : 'A mesh is a <b>way of working</b>, not a product: business teams own data products, a platform team makes that cheap, and global rules are enforced as code. It usually runs <i>on</i> a lakehouse.');
        if (W === 'cqrs') notes.push('CQRS without event sourcing: the write database stays normal, and read models are fed by an outbox table or by CDC. Fowler warns that CQRS adds risky complexity for most systems: use it only in the parts that need it.');
        if (W === 'es') notes.push('Event sourcing buys an audit trail, questions about the past and rebuildable views. It costs <b>event versioning</b>, snapshots, projection rebuilds and extra work to erase personal data. Greg Young advised against building a whole system this way.');
        if (W === 'crud') notes.push('CRUD plus CDC (or an outbox table) is the default: simple writes that readers see at once, with changes streamed to analytics. See <a href="cdc-pipelines.html">CDC pipelines</a>.');
        let verdict;
        if (A === 'mesh' && small) verdict = '❌ <b>Bad for a small organisation.</b> A data mesh solves the problem of a central team that cannot keep up with many teams. With 1–3 teams you do not have that problem, and you pay for a platform and coordination anyway. <b>To fix it:</b> choose "Lakehouse" with one team.';
        else if (A === 'lake' && !small) verdict = '⚠ <b>Risky at this size.</b> A raw lake shared by many teams, with no owners and no fixed structure, becomes a swamp that nobody trusts. <b>To fix it:</b> choose "Lakehouse": the same cheap storage plus a table format, cleaning layers and a catalog.';
        else if (A === 'dw' && big) verdict = '⚠ <b>Trusted but slow for 50+ teams.</b> The data is reliable, but every request waits in the central team\'s queue, so new datasets take months. <b>To fix it:</b> move ownership to the business teams ("Data mesh").';
        else if (W === 'es' && small) verdict = '⚠ <b>Heavy for a small team.</b> Event sourcing is justified only if the history is the product (a ledger, an audit trail). <b>Otherwise, to fix it:</b> choose "CRUD + CDC".';
        else if (A === 'mesh' && big) verdict = '✅ <b>Good for a large organisation with many data-producing teams.</b> Each team owns its data products on a shared lakehouse platform, with rules enforced as code. The cost: every team needs data skills, and a platform team is required. In an interview, say that the organisation demanded it, not the technology.';
        else if (A === 'lakehouse') verdict = '✅ <b>Good for most companies: the common default today.</b> Cheap storage, trusted tables, one copy for reports and machine learning.' + (W === 'crud' ? '' : ' Keep CQRS and event sourcing to the parts of the system that really need them.') + (big ? ' At 50+ teams, expect the central team to become a queue: plan for ownership by the business teams.' : '');
        else verdict = '👍 <b>Workable for this organisation size, with a weak spot.</b> Look for the shortest bar: that is the point you will have to defend in a design review. <b>To fix it:</b> move toward the usual safe default, "Lakehouse" with "CRUD + CDC".';
        const labels = {
          bronze: A === 'dw' ? { label: 'Staging', sub: 'ETL landing' } : A === 'mesh' ? { label: 'Domain raw', sub: 'owned by Ledger team' } : { label: 'Bronze', sub: A === 'lake' ? 'raw files · Parquet' : 'raw events · Delta' },
          silver: A === 'dw' ? { label: 'EDW core', sub: A === 'dw' ? 'Inmon 3NF / Kimball' : '' } : A === 'lake' ? { label: 'Curated zone', sub: 'schema-on-read' } : A === 'mesh' ? { label: 'Data product', sub: 'contract · SLO' } : { label: 'Silver', sub: 'clean · MERGE state' },
          gold: A === 'dw' ? { label: 'Data marts', sub: 'star schemas' } : A === 'mesh' ? { label: 'Consumer products', sub: 'aggregates per domain' } : { label: 'Gold', sub: 'facts · dimensions' },
          gov: A === 'mesh' ? { label: 'Federated gov.', sub: 'policy as code' } : A === 'lake' ? { label: 'Catalog?', sub: 'often missing' } : { label: 'Governance', sub: 'central catalog · ACL' },
          es: W === 'es' ? { label: 'Event store', sub: 'append-only log' } : { label: 'OLTP DB', sub: W === 'cqrs' ? 'rows + outbox' : 'rows · UPDATE' },
          bus: W === 'crud' ? { label: 'CDC stream', sub: 'Debezium · Kafka' } : { label: 'Event feed', sub: W === 'es' ? 'subscription · Kafka' : 'outbox · Kafka' }
        };
        const hide = W === 'crud' ? ['proj', 'read'] : [];
        const flow = ['client>cmd', 'cmd>agg', 'agg>es', 'es>bus'];
        if (W !== 'crud') flow.push('bus>proj', 'proj>read', 'client>query', 'query>read');
        flow.push('bus>bronze', 'bronze>silver', 'silver>gold', 'gold>bi');
        if (A !== 'lake') flow.push(['gov>silver', 'gov>gold']);
        const badges = { silver: [anaLag, A === 'dw' ? 'warn' : 'info'] };
        if (W === 'es') badges.es = ['replay = truth', 'ok'];
        if (A === 'dw' && big) badges.gold = ['central queue', 'warn'];
        if (A === 'mesh') badges.silver = ['owned by domain', 'ok'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          warn: A === 'lake' ? ['gov', 'silver'] : A === 'dw' && big ? ['gold'] : [],
          err: A === 'mesh' && small ? ['gov'] : [],
          ok: A === 'lakehouse' || (A === 'mesh' && big) ? ['silver'] : [],
          hot: W === 'es' ? ['es'] : []
        };
      }
    },

    widget: {
      title: 'Event-sourced bank account: append, replay, snapshot, upcast',
      caption: 'This is one bank account stored with <b>event sourcing</b>. Each cell is one event that can never be changed: <b>D</b> for a deposit, <b>W</b> for a withdrawal. The balance is not stored anywhere; it is worked out from the events. Try this order: press <b>+ Deposit</b> and <b>− Withdraw</b>, then try to withdraw more than the balance and see it refused. Press <b>+20 random events</b>, then <b>Load the account</b> with snapshots on and off, and compare how many events are read. Press <b>Rebuild read tables</b> and notice that it always reads every event. Last, turn the <b>upcaster</b> off and rebuild: the replay breaks at the old-format event (the dashed cell), and turning the upcaster back on fixes it. The log says after each action whether the result is right or a problem, and why.'
    },

    realWorld: {
      intro: 'Most of the vocabulary comes from a handful of primary sources. Read them before quoting them: several are often misread.',
      timeline: [
        { when: '1990s', who: 'Bill Inmon · Ralph Kimball', title: 'Two schools of the data warehouse', text: 'Inmon: a top-down, normalised (3NF) enterprise warehouse as the single source of truth, with departmental marts derived from it. Kimball: bottom-up <b>dimensional models</b> (facts surrounded by dimensions) per business process, integrated through <b>conformed dimensions</b> on a bus matrix. Most real warehouses mix both.', src: 11 },
        { when: '2005', who: 'Martin Fowler', title: 'Event Sourcing (eaaDev)', text: 'Fowler describes capturing <b>all changes to application state as a sequence of events</b>, using the ledger example: record "add $10", not "set balance to $110". He notes such systems were then fairly rare in enterprise applications.', src: 0 },
        { when: '2010–2011', who: 'Greg Young · Fowler', title: 'CQRS named', text: 'Greg Young popularised Command Query Responsibility Segregation, building on Bertrand Meyer\'s command-query separation. Fowler\'s 2011 bliki entry credits Young and warns that for most systems CQRS adds <b>risky complexity</b>; use it only on parts of a system.', src: 1 },
        { when: '2014 · 2016', who: 'Greg Young', title: '"Not a top-level architecture"', text: 'Young: you can use CQRS without event sourcing, but event sourcing practically requires CQRS. At DDD Europe 2016 he warned against building a <b>whole system</b> on event sourcing; apply it inside the bounded contexts that need it.', src: 2 },
        { when: '2016–2017', who: 'Uber · Netflix', title: 'Hudi and Iceberg: transactions on the lake', text: 'Uber built Hudi to apply <b>updates and deletes</b> to ride data in HDFS without rewriting whole partitions. Netflix created Iceberg to fix Hive tables (atomic commits, schema evolution, hidden partitioning). Both became Apache projects; Databricks open-sourced Delta Lake in 2019.', src: 7 },
        { when: '2017+', who: 'Greg Young', title: 'Versioning in an Event Sourced System', text: 'Free Leanpub book on the hardest part of ES: changing events that are already stored. Covers type-based versioning, weak schemas, <b>upcasting</b> and copy-transform streams, and argues strongly against editing stored events.', src: 3 },
        { when: 'May 2019', who: 'Zhamak Dehghani', title: 'From a monolithic data lake to a data mesh', text: 'The Thoughtworks article that started the movement: centralised, domain-agnostic data platforms with hyper-specialised teams do not scale; apply <b>domain-driven ownership</b> and platform thinking to analytical data.', src: 4 },
        { when: 'Dec 2020', who: 'Zhamak Dehghani', title: 'Data Mesh Principles and Logical Architecture', text: 'Four principles: <b>domain-oriented decentralised data ownership</b>, <b>data as a product</b>, <b>self-serve data infrastructure as a platform</b>, and <b>federated computational governance</b>. Data products should be discoverable, addressable, trustworthy, self-describing, interoperable and secure.', src: 5 },
        { when: 'Jan 2021', who: 'Armbrust, Ghodsi, Xin, Zaharia', title: 'Lakehouse paper (CIDR 2021)', text: 'Argues the two-tier lake + warehouse architecture will wither, replaced by <b>lakehouses</b> on open formats such as Parquet with a transactional metadata layer, citing staleness, reliability, cost and lock-in. Reports TPC-DS results competitive with cloud warehouses.', src: 6 },
        { when: '2020–2021', who: 'Zalando · Intuit', title: 'Mesh in practice', text: 'Zalando (Max Schultze, Arif Wider) described moving from a central lake to domain-owned data with a shared platform, calling it a journey still far from an end state. Intuit published its data mesh strategy around data products with clear owners.', src: 9 },
        { when: 'today', who: 'Databricks', title: 'Medallion architecture', text: 'Bronze (raw), silver (validated), gold (enriched). Databricks docs call it a <b>recommended best practice, not a requirement</b>, and advise building silver from bronze rather than writing directly from ingestion.', src: 8 }
      ],
      lessons: [
        'Separate <b>operational</b> and <b>analytical</b> data; connect them with events or CDC, never with report queries.',
        'Keep <b>raw, immutable input</b> (bronze or the event log): it turns bugs into rebuilds instead of data loss.',
        'Data mesh is an <b>organisational</b> change on top of a platform, not a product you install.',
        'Use CQRS and event sourcing <b>per bounded context</b>, where history or read/write asymmetry pays for the complexity.',
        'Plan <b>event versioning and erasure</b> on day one; both are painful to retrofit.'
      ],
      sources: [
        { title: 'Event Sourcing', url: 'https://martinfowler.com/eaaDev/EventSourcing.html', pub: 'Martin Fowler, 2005' },
        { title: 'CQRS', url: 'https://www.martinfowler.com/bliki/CQRS.html', pub: 'Martin Fowler, bliki, 2011' },
        { title: 'Transcript of Greg Young\'s talk at Code on the Beach 2014: CQRS and Event Sourcing', url: 'https://kurrent.io/blog/transcript-of-greg-youngs-talk-at-code-on-the-beach-2014-cqrs-and-event-sourcing', pub: 'Kurrent (Event Store) blog' },
        { title: 'Versioning in an Event Sourced System', url: 'https://leanpub.com/esversioning', pub: 'Greg Young, Leanpub' },
        { title: 'Data mesh: the beginning, revisited', url: 'https://www.nextdata.com/our-pov/data-mesh-the-beginning-revisited', pub: 'Nextdata (Zhamak Dehghani)' },
        { title: 'Data Mesh Principles and Logical Architecture', url: 'https://martinfowler.com/articles/data-mesh-principles.html', pub: 'Zhamak Dehghani, martinfowler.com, Dec 2020' },
        { title: 'Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics', url: 'https://vldb.org/cidrdb/2021/lakehouse-a-new-generation-of-open-platforms-that-unify-data-warehousing-and-advanced-analytics.html', pub: 'Armbrust et al., CIDR 2021' },
        { title: 'Apache Hudi at Uber', url: 'https://www.uber.com/blog/apache-hudi-at-uber', pub: 'Uber Engineering' },
        { title: 'What is the medallion lakehouse architecture?', url: 'https://docs.databricks.com/aws/en/lakehouse/medallion.html', pub: 'Databricks documentation' },
        { title: 'Data Mesh in Practice: How Europe\'s Leading Online Platform for Fashion Goes Beyond the Data Lake', url: 'https://www.slideshare.net/slideshow/data-mesh-in-practice-how-europes-leading-online-platform-for-fashion-goes-beyond-the-data-lake-236728093/236728093', pub: 'Max Schultze, Arif Wider (Zalando, Thoughtworks), 2020' },
        { title: 'Intuit\'s Data Mesh Strategy', url: 'https://medium.com/intuit-engineering/intuits-data-mesh-strategy-778e3edaa017', pub: 'Tristan Baker, Intuit Engineering, 2021' },
        { title: 'Kimball vs Inmon', url: 'https://keboola.com/blog/kimball-vs-inmon', pub: 'Keboola (secondary summary)' },
        { title: 'Event sourcing as an anti-pattern? (Greg Young, DDD Europe 2016)', url: 'https://www.infoq.com/news/2016/04/event-sourcing-anti-pattern', pub: 'InfoQ, 2016' },
        { title: 'The difference between Hudi and Iceberg', url: 'https://www.starburst.io/blog/hudi-vs-iceberg/', pub: 'Starburst' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['How to model the warehouse', '<b>Inmon</b>: one tidy, normalised company-wide core, with report databases (marts) built from it', '<b>Kimball</b>: star schemas per business process that share common dimension tables', 'Kimball to deliver reports and dashboards (business intelligence, BI) fast. An Inmon-style core when many sources must first agree on one truth. Most teams mix both.'],
        ['Transform before or after loading', '<b>Extract, transform, load (ETL)</b>: reshape the data before loading it', '<b>Extract, load, transform (ELT)</b>: load the raw data, then reshape it inside the warehouse or lakehouse (dbt, Spark)', 'ELT by default: storage is cheap and the raw data can be processed again. ETL when data must be masked or reduced before it lands.'],
        ['Lake vs lakehouse', '<b>Lake</b>: plain files, structure applied only when read', '<b>Lakehouse</b>: files plus Delta, Iceberg or Hudi (all-or-nothing updates, time travel)', 'Almost always a lakehouse today. A raw lake only as a landing area.'],
        ['Central team vs mesh', '<b>Central team</b> owns all pipelines and models', '<b>Data mesh</b>: business teams own data products on a shared platform', 'A mesh when there are many business areas, a long central queue, and teams able to own data. Central when the company is small or new to data.'],
        ['How the application stores data', '<b>CRUD + change data capture (CDC)</b>: one model, readers see every write at once', '<b>CQRS (+ event sourcing)</b>: separate write and read models, events as the source of truth', 'Event sourcing where audit, questions about the past or rebuildable views are central (ledger, claims). CQRS for views that are read far more than written. CRUD everywhere else.'],
        ['One store or many (polyglot persistence)', '<b>One database</b> for all models', '<b>A store per read model</b> (Postgres, Elasticsearch, Redis)', 'Add a store only when a kind of query needs it. Each one is another thing to run and keep in step.']
      ]
    },
    failures: [
      { f: 'Data swamp', detect: 'Datasets have no owner, no defined structure and no lineage (record of where they came from). Analysts copy files to their laptops.', fix: 'Use an open table format and the bronze, silver and gold layers. Add a catalog in which every dataset must have an owner and a classification. Delete what nobody claims.' },
      { f: 'Data mesh in name only', detect: 'Business teams have no data engineers. The "platform" team still writes every pipeline.', fix: 'Fund data roles inside the business teams. Make the platform self-service (templates, contracts, quality checks). Start with 2–3 willing teams.' },
      { f: 'An event format change breaks replay', detect: 'Rebuilding a projection or loading an aggregate fails on old events, with errors when reading them.', fix: 'Put a format version on every event and only add fields. Use upcasters when reading. Test replays over production-like history in continuous integration (CI), the automatic build.' },
      { f: 'Users do not see their own change', detect: 'Users see an old balance right after an action. Support tickets about "missing" changes.', fix: 'Return the new version and wait until the read model reaches it, or show the expected result at once in the screen, or read the aggregate directly for that one screen.' },
      { f: 'Rebuilding a projection takes days', detect: 'Fixing one view needs a replay of several days, so the team avoids adding new read models.', fix: 'Run projectors in parallel. Keep handlers cheap and safe to repeat. Keep streams short (close the books each period). Rebuild from the lakehouse copy.' },
      { f: 'Internal events used as a public interface', detect: 'Other teams break when you rename a field in a domain event.', fix: 'Publish separate, versioned <b>integration events</b> or data products. Keep internal events private to the bounded context.' },
      { f: 'Personal data cannot be erased (GDPR)', detect: 'Personally identifiable information (PII) sits inside events that cannot be changed, and in bronze files, with no way to delete it. The General Data Protection Regulation (GDPR) requires that you can.', fix: 'Keep PII in a separate store that can be erased, referenced by ID. Or crypto-shred: encrypt each person\'s data with its own key and delete the key. In Delta or Iceberg tables, use DELETE and then VACUUM.' }
    ],

    interview: [
      { q: 'What is the difference between a data warehouse, a data lake and a lakehouse?', a: '<p>A <b>warehouse</b> stores cleaned, structured data. The structure is fixed before loading (schema-on-write), and it is tuned for SQL and for reports and dashboards (business intelligence, BI). It is modelled the Inmon or the Kimball way. A <b>lake</b> stores raw files of any type cheaply, and applies structure only when read (schema-on-read). It is good for machine learning (ML) and as a landing area, but it easily turns into a swamp.</p><p>A <b>lakehouse</b> (Armbrust et al., at the CIDR 2021 conference) puts a transactional metadata layer (Delta Lake, Iceberg, Hudi) over open files. That layer adds ACID guarantees (atomic, consistent, isolated, durable updates), an enforced structure and time travel, so one copy serves both BI and ML. It removes the copy from lake to warehouse, and the staleness that copy caused.</p>', fu: 'What does the table format actually store to give you ACID?', lvl: 'core' },
      { q: 'Inmon vs Kimball: explain both and which you would choose.', a: '<p><b>Inmon</b> is top-down. A normalised company-wide warehouse (third normal form, 3NF: no data stored twice) is the single integrated truth. Report-friendly marts are derived from it. <b>Kimball</b> is bottom-up. Each business process gets a dimensional model: a fact table surrounded by dimension tables. The models are tied together by <b>conformed dimensions</b>, dimension tables that all of them share.</p><p>I would usually build Kimball-style gold models on a lakehouse. The cleaned, conformed silver layer then plays a role similar to Inmon\'s integrated core.</p>', lvl: 'core' },
      { q: 'What is data mesh? State the four principles precisely.', a: '<p>Zhamak Dehghani described it in a Thoughtworks article in 2019, and stated the principles on martinfowler.com in Dec 2020: <ol><li><b>Domain-oriented decentralised data ownership</b> and architecture: each business area owns its data</li><li><b>Data as a product</b></li><li><b>Self-serve data infrastructure as a platform</b></li><li><b>Federated computational governance</b>: shared rules, agreed together and enforced by code</li></ol></p><p>A common misreading: it is not a technology, and not "every team runs its own stack". It is a way of organising work, usually on a shared lakehouse platform.</p>', fu: 'What makes a dataset a product rather than a table?', lvl: 'core' },
      { q: 'When does data mesh fail?', a: '<ul><li>The organisation is small, so the cost of coordination is larger than the central bottleneck it removes.</li><li>The business teams have no data skills or no reason to care. "Ownership" is just a label.</li><li>There is no self-service platform, so each team builds its own pipelines and costs explode.</li><li>There are no global rules (shared IDs, handling of personally identifiable information (PII), quality), so data products cannot be joined. You get many small swamps.</li></ul><p>I would start with 2–3 willing teams and a thin platform, and measure the time it takes to get a new trusted dataset.</p>', lvl: 'deep' },
      { q: 'ETL vs ELT, and what is the medallion architecture?', a: '<p><b>Extract, transform, load (ETL)</b> reshapes data before loading it. <b>Extract, load, transform (ELT)</b> loads the raw data and reshapes it inside the warehouse or lakehouse. ELT is now the default, because storage is cheap and the raw data can be processed again.</p><p><b>Medallion</b> is the Databricks name for a way to organise ELT in three layers: <b>bronze</b> (raw), <b>silver</b> (checked and conformed), <b>gold</b> (business-level totals). Databricks calls it a best practice, not a requirement.</p>', lvl: 'core' },
      { q: 'Explain CQRS. Is it the same as event sourcing?', a: '<p>Command Query Responsibility Segregation (CQRS) was popularised by Greg Young, building on Meyer\'s command-query separation. It uses <b>one model to change data</b> and <b>another to read it</b>. The read side can be denormalised views (data copied into the shape each screen needs), even in other stores.</p><p>It is <b>not</b> event sourcing. You can feed read models from a normal database through an outbox table or change data capture (CDC). Event sourcing almost always needs CQRS, because querying an event log directly is impractical. Fowler warns that CQRS adds risky complexity for most systems, so apply it per bounded context.</p>', lvl: 'core' },
      { q: 'How does event sourcing work, and how do you handle concurrency?', a: '<p>Each aggregate has a <b>stream</b> of events that are never changed. To handle a command, you load the stream (a snapshot plus the later events) and fold it into the current state. Then you check the business rules (invariants) and append the new events.</p><p>Concurrency: append with an <b>expected version</b>. In Postgres a <code>UNIQUE (stream_id, version)</code> constraint makes the second writer fail. It then reloads and decides again. No locks are held while deciding.</p>', fu: 'How would a projector tail a Postgres event table without missing rows from slow transactions?', lvl: 'core' },
      { q: 'What are snapshots for, and what do they not solve?', a: '<p>A snapshot stores the folded state of an aggregate at version N. A load then reads only the events after N. It is a <b>performance cache</b>: you can delete it and rebuild it.</p><p>It does not speed up <b>projection rebuilds</b>, which must read every event from position 0. Snapshots also need versions: a change to the state\'s structure makes old snapshots useless. Often the better fix is shorter streams, for example closing an account period and starting a new stream.</p>', lvl: 'deep' },
      { q: 'How do you version events? What is upcasting?', a: '<p>Stored events never change. The options, from Greg Young\'s book on versioning: new event types; <b>weak schemas</b>, where readers tolerate unknown fields and fields are only added; <b>upcasters</b>, which convert old versions to the current shape as they are read; and, as a last resort, a <b>copy-and-transform</b> into a new stream.</p><p>Upcasting keeps handlers simple, because they only know the latest version. Test it by replaying production-like history in continuous integration (CI).</p>', lvl: 'deep' },
      { q: 'Event sourcing and GDPR erasure: how do you reconcile them?', a: '<p>The General Data Protection Regulation (GDPR) gives people a right to have their data erased, and an event log cannot be changed. Two options. <b>Keep personally identifiable information (PII) out of events</b>: store a reference to a separate PII store that can be erased. Or use <b>crypto-shredding</b>: encrypt personal fields with one key per person and delete the key. Projections and lakehouse tables can be rewritten (DELETE then VACUUM in Delta, expire snapshots in Iceberg). Check with your legal team whether shredding counts as erasure in your case.</p>', lvl: 'deep' },
      { q: 'When would you NOT use event sourcing or CQRS?', a: '<p>(CQRS: Command Query Responsibility Segregation, separate models for writing and reading.)</p><ul><li>Plain create, read, update, delete (CRUD) forms, with no audit need and no questions about the past.</li><li>A team new to it, on a deadline: versioning, projections and eventual consistency take a long time to learn.</li><li>Where users must see their own write at once everywhere, and you cannot design the screens around a delay.</li></ul><p>Default: CRUD plus an outbox table or change data capture (CDC). Use event sourcing for ledgers, claims, bookings and workflows where the history itself is valuable.</p>', lvl: 'core' },
      { q: 'Your VP wants to "adopt data mesh" next quarter. How do you respond?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience. VP = vice president.</em><br><b>Situation</b>: 25 product teams, and a 6-person central data team with a 3-month backlog. <b>Task</b>: decide whether a data mesh fits. <b>Action</b>: I measured the backlog and the time to a new dataset (11 weeks median), and checked which teams had data skills. I proposed a pilot: 2 teams publish data products, each backed by a contract, on the existing lakehouse. The central team becomes a platform team, and 5 global policies are automated. <b>Result</b>: each pilot product shipped in 3 weeks. We expanded one team at a time instead of a big-bang reorganisation.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Postgres event store with optimistic concurrency', lang: 'sql',
        code: `CREATE TABLE events (
  global_position bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stream_id      uuid        NOT NULL,
  version        int         NOT NULL CHECK (version > 0),
  event_type     text        NOT NULL,          -- 'MoneyWithdrawn'
  schema_version smallint    NOT NULL DEFAULT 1,
  payload        jsonb       NOT NULL,
  metadata       jsonb       NOT NULL DEFAULT '{}',  -- correlation, causation
  tx_id          xid8        NOT NULL DEFAULT pg_current_xact_id(),
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_stream_version UNIQUE (stream_id, version)
);

CREATE TABLE snapshots (
  stream_id uuid PRIMARY KEY, version int NOT NULL,
  state_schema smallint NOT NULL, state jsonb NOT NULL
);

-- Append: the caller read version 412 and appends 413.
-- A concurrent writer that also read 412 gets SQLSTATE 23505 and must retry.
INSERT INTO events (stream_id, version, event_type, schema_version, payload)
VALUES ($1, 413, 'MoneyWithdrawn', 2,
        '{"amountCents": 5000, "currency": "EUR"}');

-- Load an aggregate: snapshot first, then only the newer events.
SELECT version, event_type, schema_version, payload
  FROM events
 WHERE stream_id = $1 AND version > $2      -- $2 = snapshot version or 0
 ORDER BY version;

-- Tail for projectors. Identity values are assigned before commit, so a
-- slow transaction can commit a lower position later. Only read rows from
-- transactions older than every in-flight one.
SELECT global_position, stream_id, event_type, schema_version, payload
  FROM events
 WHERE global_position > $1                 -- projector checkpoint
   AND tx_id < pg_snapshot_xmin(pg_current_snapshot())
 ORDER BY global_position
 LIMIT 500;`,
        note: 'Postgres 13+ (<code>xid8</code>, <code>pg_current_xact_id</code>). The unique constraint is the whole concurrency story. The <code>xmin</code> filter prevents projectors from skipping events committed out of position order.'
      },
      {
        title: 'Java 21: aggregate rehydration, upcasting and a projection', lang: 'java',
        code: `sealed interface AccountEvent permits Opened, Deposited, Withdrawn, Closed {}
record Opened(String owner) implements AccountEvent {}
record Deposited(long amountCents, String currency) implements AccountEvent {}
record Withdrawn(long amountCents, String currency) implements AccountEvent {}
record Closed() implements AccountEvent {}

final class Account {
  private long balance; private boolean closed; private int version;

  static Account rehydrate(Snapshot snap, List<AccountEvent> newer) {
    Account a = new Account();
    if (snap != null) { a.balance = snap.balance(); a.closed = snap.closed(); a.version = snap.version(); }
    newer.forEach(a::apply);
    return a;
  }

  private void apply(AccountEvent e) {
    switch (e) {                                   // exhaustive over the sealed type
      case Opened o    -> { }
      case Deposited d -> balance += d.amountCents();
      case Withdrawn w -> balance -= w.amountCents();
      case Closed c    -> closed = true;
    }
    version++;
  }

  /** Decide: returns new events, never mutates storage. */
  List<AccountEvent> withdraw(long cents) {
    if (closed) throw new IllegalStateException("account closed");
    if (cents > balance) throw new InsufficientFunds(balance, cents);
    return List.of(new Withdrawn(cents, "EUR"));
  }
  int version() { return version; }
}

/** Upcaster: v1 stored {"amount":"12.50"} as a decimal string, no currency. */
static AccountEvent upcast(String type, int schemaVersion, JsonNode p) {
  if (type.equals("Deposited") && schemaVersion == 1)
    return new Deposited(new BigDecimal(p.get("amount").asText()).movePointRight(2)
        .longValueExact(), "EUR");
  return JSON.treeToValue(p, TYPES.get(type));     // current version
}

/** Projection: monthly statement, idempotent via checkpoint in the same tx. */
@Transactional
void on(long position, UUID account, YearMonth month, AccountEvent e) {
  long delta = switch (e) {
    case Deposited d -> d.amountCents();
    case Withdrawn w -> -w.amountCents();
    default -> 0L;
  };
  jdbc.sql("""
      INSERT INTO statement (account_id, month, net_cents) VALUES (?, ?, ?)
      ON CONFLICT (account_id, month) DO UPDATE SET net_cents = statement.net_cents + EXCLUDED.net_cents""")
    .params(account, month.toString(), delta).update();
  jdbc.sql("UPDATE projection_checkpoint SET position = ? WHERE projection = 'statement'")
    .params(position).update();
}`,
        note: 'Java 21 pattern matching for switch over a sealed interface; <code>jdbc</code> is Spring 6.1\'s <code>JdbcClient</code>. <code>Snapshot</code>, <code>InsufficientFunds</code>, <code>JSON</code> and <code>TYPES</code> are assumed helpers. The repository appends with the expected version and maps a <code>DuplicateKeyException</code> to a concurrency retry.'
      },
      {
        title: 'PySpark + Delta Lake: MERGE bronze changes into a silver table', lang: 'python',
        code: `# Python 3.11, PySpark 3.5, delta-spark 3.x
from delta.tables import DeltaTable
from pyspark.sql import DataFrame, Window, functions as F

def upsert_accounts(batch: DataFrame, batch_id: int) -> None:
    # Keep only the newest change per account inside this micro-batch.
    newest = Window.partitionBy("account_id").orderBy(F.col("source_version").desc())
    latest = (batch
              .dropDuplicates(["account_id", "source_version"])
              .withColumn("rn", F.row_number().over(newest))
              .filter("rn = 1").drop("rn")
              .withColumn("_ingested_at", F.current_timestamp()))

    silver = DeltaTable.forName(spark, "silver.accounts")
    (silver.alias("t")
        .merge(latest.alias("s"), "t.account_id = s.account_id")
        # Older or replayed changes never overwrite newer state.
        .whenMatchedDelete(condition="s.op = 'd' AND s.source_version > t.source_version")
        .whenMatchedUpdate(
            condition="s.op <> 'd' AND s.source_version > t.source_version",
            set={c: f"s.{c}" for c in
                 ["balance_cents", "status", "source_version", "_ingested_at"]})
        .whenNotMatchedInsert(
            condition="s.op <> 'd'",
            values={c: f"s.{c}" for c in
                    ["account_id", "balance_cents", "status", "source_version", "_ingested_at"]})
        .execute())

(spark.readStream.table("bronze.account_changes")      # raw, append-only
      .writeStream
      .foreachBatch(upsert_accounts)
      .option("checkpointLocation", "s3://lake/_chk/silver_accounts")
      .trigger(availableNow=True)                       # run as an incremental batch
      .start())`,
        note: 'The <code>source_version</code> guard makes the MERGE idempotent: replaying bronze or receiving late events cannot move silver backwards. Iceberg supports the same logic with Spark SQL <code>MERGE INTO</code>.'
      }
    ],

    related: ['cdc-pipelines', 'ddd', 'event-driven-sagas', 'consistency-models', 'sd:stream-analytics', 'sd:ad-click-aggregation']
  });
})();
