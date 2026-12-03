(function () {
  const ms = (x) => (x >= 10000 ? (x / 1000).toFixed(0) + ' s' : x >= 1000 ? (x / 1000).toFixed(1) + ' s' : Math.round(x) + ' ms');
  const big = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(0) : x.toFixed(1));
  const SNAP = 100;   // snapshot interval used by the calculator

  SD.register({
    slug: 'ms-data',
    domain: 10,
    title: 'Data in Microservices: Database per Service, CQRS & Event Sourcing',
    examples: 'Axon, EventStoreDB, Debezium',
    tagline: 'Each service <b>owns its data</b> and nobody else touches its tables. That removes hidden coupling, and it also removes <b>joins and transactions across services</b>. API composition, CQRS read models and, sometimes, event sourcing are what replace them.',
    tldr: {
      problem: 'A <b>schema</b> is the list of tables and columns in a database. When several services read and write the same tables, the schema becomes a shared interface that nobody designed: one team renames a column and another team\'s service breaks while running. Give each service a private database and that coupling goes. But two useful tools go with it: the SQL <b>join</b> (one query that combines rows from two tables) and the single <b>ACID transaction</b> (a group of changes that all happen or none do; ACID stands for atomicity, consistency, isolation, durability).',
      idea: '<b>Database per service</b>: data is reachable only through the API of the service that owns it, or through the events that service publishes. For a query that needs data from several services, use <b>API composition</b> (call each owner and combine the answers in memory) or a <b>read model</b>: a separate copy of the data, shaped for that query and kept up to date from events. Using one model for writing and a different one for reading is called <b>CQRS</b>, Command Query Responsibility Segregation. <b>Event sourcing</b> goes one step further and stores the events themselves as the source of truth. It is for the few places that need the full history.',
      insight: 'Every pattern here gives up <b>one always-consistent picture of all the data</b> to gain <b>teams that can change things independently</b>. So the real design work is to decide, for each query and each business rule, <b>how out of date (stale) it may be</b>, and to keep every rule that must be true at every instant <b>inside one service</b>.',
      numbers: [
        { v: '2006', l: 'Werner Vogels, in ACM Queue, a magazine of the Association for Computing Machinery (ACM): at Amazon no direct database access is allowed from outside a service' },
        { v: '2005', l: 'Martin Fowler documents the Event Sourcing pattern (December 2005)' },
        { v: '1 + N', l: 'calls to show N rows when the data is fetched one row at a time instead of in one batch: 1 call for the list, then 1 per row (math)' }
      ]
    },

    intro: {
      what: 'A <b>microservice</b> system splits one application into small programs called <b>services</b>, for example Orders and Customers, each owned by one team. Every service has to store data. In a single shared database two things are easy. A <b>join</b> is one query that combines rows from two tables, such as orders with customer names. A <b>transaction</b> is a group of changes that either all happen or none do.<br><br><b>Database per service</b> means each service keeps its data private. Other services may not read or write its tables. They can only call its API or listen to its <b>events</b>. An event is a message that says "this happened", for example <code>OrderPlaced</code>. Now each team can change its tables without breaking anyone.<br><br>The price: there is no join and no transaction across two services any more. Two patterns replace the join. <b>API composition</b> calls each service that owns part of the answer and combines the results in memory. A <b>read model</b> is a ready-made copy of the combined data, stored in the shape the screen needs. A small program called a <b>projector</b> listens to events and keeps that copy up to date.<br><br><b>CQRS</b> stands for Command Query Responsibility Segregation. A <b>command</b> changes data ("place order"). A <b>query</b> reads data ("show my orders"). CQRS means using one model for commands (the write model) and a separate read model for queries. The read model is updated a moment after the write, so it can be slightly behind. This is called <b>eventual consistency</b>: the copies agree once all events are processed.<br><br><b>Event sourcing</b> changes how the write side stores data. Instead of keeping only the current row, it stores every change as an event in a list that is only ever added to. The current state is worked out by applying the events in order.<br><br>Why it matters: these patterns decide whether your teams can deploy alone, how fresh each screen is, and which business rules can still be guaranteed. Choosing wrongly gives you either a system nobody can change or data that users cannot trust.',
      analogy: {
        icon: '🏥',
        title: 'Hospital departments and their files',
        text: 'The lab, the pharmacy and billing each keep their own files. Nobody walks into the lab and edits its records; they send a request and get a result. To see everything about one patient, a nurse either asks each department (composition) or reads a <b>summary sheet</b> that is updated whenever a department reports something (a read model). The summary is quick to read and can be a few minutes behind. Unlike paper files, the software copy is rebuilt automatically from the reports if it is ever lost.'
      },
      problem: 'An Orders service and a Customers service share one database. A reporting feature in Orders joins straight into the <code>customers</code> table to read the <code>name</code> column. Months later the Customers team splits <code>name</code> into two columns. Their own tests pass and they deploy. The Orders query now fails in production with <code>column "name" not found</code>. Nobody knew Orders was reading that table.<br><br>So you split the database, and that failure cannot happen again. But now the screen "show my last 50 orders with the customer\'s name and tier" has no join to use. The simple replacement asks Orders for the 50 orders and then calls Customers once for each one: <b>1 + 50 = 51 network calls</b> for one screen.<br><br>The question is: <b>how do services keep their data private and still answer queries, and keep facts consistent, across them?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Split the code, share the database',
          text: 'The team splits the <b>monolith</b> (the single large application) into an Orders service and a Customers service, but leaves one database. Each service still joins any table it likes. Transactions and reports keep working with no new code. <b>This works until</b> one team changes a table that the other team quietly depends on.',
          scene: {
            nodes: [
              { id: 'ord', label: 'Orders', sub: 'joins customers', kind: 'service', at: [70, 0] },
              { id: 'cust', label: 'Customers', sub: 'owns customers', kind: 'service', at: [350, 0] },
              { id: 'db', label: 'Shared DB', sub: 'all tables', kind: 'store', at: [210, 110] }
            ],
            edges: [{ from: 'ord', to: 'db' }, { from: 'cust', to: 'db' }],
            flow: [['ord>db', 'cust>db']],
            badges: { db: ['one schema', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'The schema is now a hidden shared API',
          text: 'Customers renames a column and deploys. Orders, which nobody thought to check, fails while running. A slow report in one service locks rows the other needs. Neither team can change or scale its tables alone. <b>This is the problem:</b> the code is split but the data is not, so the services still have to be changed and released together. This is called a <b>distributed monolith</b>.',
          scene: {
            nodes: [
              { id: 'ord', label: 'Orders', sub: 'query fails', kind: 'service', at: [70, 0] },
              { id: 'cust', label: 'Customers', sub: 'renamed a column', kind: 'service', at: [350, 0] },
              { id: 'db', label: 'Shared DB', sub: 'locks + coupling', kind: 'store', at: [210, 110] }
            ],
            edges: [{ from: 'ord', to: 'db' }, { from: 'cust', to: 'db' }],
            flow: ['cust>db', 'ord>db'],
            err: ['ord'], warn: ['db'],
            badges: { ord: ['column not found', 'err'], db: ['who uses this?', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Private data, public events, a view for queries',
          text: 'Each service gets its own database. Orders never reads customer tables; it calls the Customers API or listens to its events. For the "orders with customer details" screen, a small <b>read model</b> subscribes to events from both services and keeps a ready-made copy. <b>This is the fix because</b> the only things services share are APIs and events, which are designed and versioned on purpose. The cost is that the copy is slightly behind, and you measure that delay. <b>Choose a single shared database instead</b> when one team owns everything and deploys it as one unit.',
          scene: {
            nodes: [
              { id: 'ord', label: 'Orders', sub: 'own DB', kind: 'service', at: [70, 0] },
              { id: 'cust', label: 'Customers', sub: 'own DB', kind: 'service', at: [350, 0] },
              { id: 'bus', label: 'Events', sub: 'Kafka', kind: 'queue', at: [210, 110] },
              { id: 'view', label: 'Order history', sub: 'read model', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'ord', to: 'bus' }, { from: 'cust', to: 'bus' }, { from: 'bus', to: 'view' }],
            flow: [['ord>bus', 'cust>bus'], 'bus>view'],
            ok: ['view', 'ord', 'cust'],
            badges: { view: ['one local query', 'ok'] }
          }
        }
      ],
      usedBy: ['Amazon (services own their data, per Werner Vogels)', 'Debezium (change data capture feeding read models)', 'Axon Framework (CQRS and event sourcing on the Java Virtual Machine (JVM))', 'KurrentDB, formerly EventStoreDB (event store)', 'Kafka with Elasticsearch or Postgres read models'],
      whenToUse: [
        'Several teams need to <b>change and deploy their schemas independently</b>',
        'A screen or report needs data from several services and can be <b>a second or two behind</b> (read model), or is small enough to join through APIs (composition)',
        'A domain needs a <b>complete, replayable history</b> of what happened, such as a ledger or an audit trail (event sourcing)'
      ],
      whenNot: [
        'One team, one deployable: a single database with clear modules is simpler and gives you joins and transactions for free (see <a href="ms-monolith-vs-microservices.html">monolith vs microservices</a>)',
        'Two services that must always change in the same transaction: the <a href="ms-service-boundaries.html">boundary is wrong</a>; merge them instead of adding machinery',
        'Plain create-read-update-delete data with no audit need: do not event-source it. Company-wide analytics belong in a <a href="data-architecture.html">warehouse or lake</a>, not in service read models'
      ],
      glossary: [
        { term: 'Schema', def: 'The definition of the tables and columns in a database.' },
        { term: 'Join', def: 'One SQL query that combines rows from two tables, such as orders with customer names. It only works inside one database.' },
        { term: 'ACID transaction', def: 'A group of changes that all happen or none do, and that other users never see half-done. ACID stands for atomicity, consistency, isolation, durability.' },
        { term: 'Database per service', def: 'Each service has private storage that only it reads and writes; others go through its API or events.' },
        { term: 'Event', def: 'A message that records something that happened, such as OrderPlaced. Other services can subscribe to it.' },
        { term: 'API composition', def: 'Answering a query by calling each service that owns part of the data and joining the results in memory.' },
        { term: 'N+1 calls', def: 'Fetching a list with 1 call and then making 1 more call for each of its N rows. The fix is one batch call for all rows.' },
        { term: 'CQRS', def: 'Command Query Responsibility Segregation: a write model that handles changes (commands) and a separate read model shaped for queries.' },
        { term: 'Read model (projection)', def: 'A query-shaped copy of data, built and kept up to date by consuming events. The program that does this is the projector.' },
        { term: 'Lag (staleness)', def: 'The time between a write and the moment the read model shows it. During that time a read is out of date (stale).' },
        { term: 'Event sourcing', def: 'Storing every state change as an append-only event and deriving current state by replaying them.' },
        { term: 'Aggregate', def: 'A cluster of data that is always changed together in one transaction, such as an order with its lines.' },
        { term: 'Snapshot', def: 'A saved copy of an aggregate\'s state at some version, so loading it replays only the events after that.' },
        { term: 'Optimistic concurrency', def: 'Each write states the version it expects. If someone else wrote first, the write is rejected and must be retried, so nothing is overwritten.' },
        { term: 'Outbox and change data capture (CDC)', def: 'Two ways to publish an event for every committed change without losing any: write the event in the same transaction (outbox), or read the changes from the database log (CDC).' },
        { term: 'Dual write', def: 'Saving to the database and then sending an event as two separate steps. A crash between them loses the event.' },
        { term: 'Saga', def: 'A business process across services made of local transactions linked by events, with undo steps if a later step fails.' },
        { term: 'Eventual consistency', def: 'Copies of data may differ for a short time but converge once all events are processed.' }
      ]
    },

    requirements: {
      functional: [
        '<b>One owner per piece of data</b>: only the owning service writes it, and only through its own code',
        '<b>No reading other services\' tables</b>: integrate through APIs and published events',
        '<b>Transactions stay inside one service</b>; rules that must hold instantly live in one aggregate',
        '<b>Published events are a contract</b>, versioned separately from the private schema',
        '<b>Read models are disposable</b>: they can always be rebuilt from the events',
        '<b>Projections are idempotent and ordered per key</b>: applying the same event twice gives the same result as once, because every event is delivered at least once and may arrive twice'
      ],
      nonFunctional: [
        'A service can change its schema and deploy with no other team involved',
        'Read-model lag measured and alerted, e.g. under 2 s for 99% of events (written p99 &lt; 2 s; p99 is the 99th percentile) (<em>example target</em>)',
        'Cross-service list queries answer in one local read (read model) or a bounded number of batched calls',
        'A noisy query in one service cannot slow another service\'s writes',
        'A read model can be rebuilt from scratch within a known time, e.g. under an hour (<em>example target</em>)',
        'Personal data can be erased in every copy, including read models and event stores'
      ],
      outOfScope: [
        '<b>Shared database</b>: several services reading and writing the same tables',
        '<b>Integration by reporting query</b>: "just this one join" into another service\'s schema',
        '<b>Distributed transactions</b> (one transaction that spans several databases) across service databases to keep the old consistency',
        '<b>Event sourcing everything</b>, including plain create, read, update, delete (CRUD) data nobody needs history for',
        '<b>Read model as source of truth</b>: writing business decisions against a lagging copy'
      ]
    },

    calculator: {
      intro: 'This compares three ways to show one list screen whose data lives in several services, for example "my orders with customer name and tier". <b>Row by row</b> makes one call per row. <b>Batched</b> makes one call per service. A <b>read model</b> reads one ready-made copy, which can be slightly old. Look at the first three results: fewer calls and less waiting are better, and the read model pays with staleness. Try this: raise "Rows on the page" and watch the row-by-row cost grow while the other two stay flat. The last two inputs are about event sourcing: how many events must be replayed to load one object, and how fast the stored events grow.',
      inputs: [
        { id: 'n', label: 'Services whose data one query needs', help: 'How many different services own a part of the answer. Each extra service means extra calls.', min: 2, max: 8, value: 3 },
        { id: 'rows', label: 'Rows on the page', help: 'How many items the screen lists. Row-by-row fetching makes more calls for every extra row.', min: 1, max: 500, value: 50, log: true },
        { id: 'lat', label: 'Time for one call to a service', help: 'How long one network call to another service takes (its latency). Lower is better.', min: 2, max: 200, value: 20, unit: 'ms', log: true },
        { id: 'wps', label: 'Writes (events) per second', help: 'How many changes the system saves each second. Each one produces an event the read model must apply.', min: 1, max: 50000, value: 200, log: true, fmt: 'num' },
        { id: 'lag', label: 'Read-model delay (from write to visible)', help: 'How long after a write the read model shows it. Lower is fresher.', min: 10, max: 60000, value: 500, unit: 'ms', log: true },
        { id: 'ev', label: 'Events stored for one long-lived object (aggregate)', help: 'With event sourcing, an object such as an account is a list of events. This is how long that list has grown.', min: 10, max: 100000, value: 2000, log: true, fmt: 'num' }
      ],
      outputs: [
        { label: 'Fetching row by row (N+1): calls · waiting time', help: 'One call for the list, then one call per row to each other service, one after another. Bad: it grows with the page size.', fmt: 'raw', f: (v) => { const c = 1 + Math.round(v.rows) * (Math.round(v.n) - 1); return big(c) + ' calls · ' + ms(c * v.lat); } },
        { label: 'Fetching in batches, in parallel: calls · waiting time', help: 'One call for the list, then one batch call to each other service at the same time. Good for short lists: it does not grow with the page size.', fmt: 'raw', f: (v) => Math.round(v.n) + ' calls · ' + ms(2 * v.lat) },
        { label: 'Read model: calls · how old the data can be', help: 'One query against the ready-made copy, with no calls to other services. The price is that the data can be this far out of date.', fmt: 'raw', f: (v) => '1 local query · up to ' + ms(v.lag) },
        { label: 'Changes not yet visible in the read model at any moment', help: 'Writes per second × delay. These changes are saved but a reader of the read model cannot see them yet. Lower is better.', fmt: 'raw', f: (v) => big(v.wps * v.lag / 1000) + ' events' },
        { label: 'Events replayed to load the object: no snapshot · snapshot every ' + SNAP, help: 'Without a snapshot every event is read on each load. With a saved copy (snapshot) every ' + SNAP + ' events, at most ' + SNAP + ' are read. Lower is faster.', fmt: 'raw', f: (v) => big(v.ev) + ' · ≤ ' + Math.min(SNAP, Math.round(v.ev)) },
        { label: 'Event store growth per day (1 KB per event)', help: 'Events are never deleted, so storage only grows. This is the amount added each day.', fmt: 'raw', f: (v) => { const gb = v.wps * 86400 / 1e6; return gb >= 1 ? gb.toFixed(1) + ' GB' : (gb * 1000).toFixed(0) + ' MB'; } }
      ],
      note: '<b>How the numbers are worked out.</b> Row by row: one call for the list, then one call per row to each other service, assumed to run one after another. Batched: one list call, then one batch call to each other service in parallel, so about two call times in total. The read model answers from its own store, but shows data as old as the delay. "Not yet visible" is write rate × delay (this relation is known as Little\'s law). The 1 KB event size and the snapshot interval of ' + SNAP + ' are <em>estimates</em>. <b>What to notice:</b> with the starting values, row by row needs 101 calls and about 2 s, batching needs 3 calls and about 40 ms, and the read model needs one query but is up to 500 ms old. Batching is the cheap fix; the read model is for queries batching cannot answer.'
    },

    api: [
      { m: 'POLICY', p: 'Data ownership rule', d: 'Each table, topic and bucket has exactly one owning service. Only that service\'s database user has access. Cross-service access is by API or event; there are no shared credentials and no cross-schema grants.' },
      { m: 'EVENT', p: 'customer.updated.v1 (published contract)', d: 'A <b>public</b> event, designed for consumers: <code>customerId</code>, <code>name</code>, <code>tier</code>, <code>version</code>, <code>occurredAt</code>. It is not a dump of the private row, so the table can change without breaking anyone.' },
      { m: 'RPC', p: 'CustomerService.BatchGetCustomers(ids)', d: 'A remote procedure call (RPC) that reads many customers at once, so composition costs one call per service, not one per row. Returns only fields the owner is willing to support as API.' },
      { m: 'GET', p: '/order-history?customerId=…&status=…&sort=…', d: 'Served by the query side from the read model. The response carries <code>asOfVersion</code> or a timestamp, so clients can tell how fresh it is and wait for their own write.' },
      { m: 'SQL', p: 'events (stream_id, version, type, payload)', d: 'The append-only table of an event-sourced service. <code>UNIQUE (stream_id, version)</code> gives optimistic concurrency: two writers cannot both append version 8, so the second one is rejected and must retry.' },
      { m: 'ADR', p: 'ADR: order history served from a CQRS read model', d: 'An architecture decision record (ADR) that states: why composition was not enough (sorting and filtering across services), the accepted staleness, how the view is rebuilt, who owns it, and the explicit rule that no write decision reads from it.' }
    ],
    dataModel: [
      { name: 'orders (write model, private)', store: 'Postgres, owned by Order service', fields: [['id', 'uuid', 'pk'], ['customer_id', 'uuid', 'idx'], ['status', 'text'], ['total', 'numeric(12,2)'], ['version', 'int']], note: '<code>customer_id</code> is a plain id, <b>not a foreign key</b>: the customers table is in another database. Referential integrity across services is a business process, not a constraint.' },
      { name: 'order_history_view (read model)', store: 'Postgres or Elasticsearch, owned by the query side', fields: [['order_id', 'uuid', 'pk'], ['customer_id', 'uuid', 'idx'], ['customer_name', 'text'], ['customer_tier', 'text', 'idx'], ['status', 'text', 'idx'], ['total', 'numeric(12,2)'], ['placed_at', 'timestamptz', 'idx'], ['order_version', 'int']], note: 'Denormalised on purpose: one row answers the screen. Customer fields are copied from customer events. Rebuildable at any time.' },
      { name: 'events (event store)', store: 'Postgres or KurrentDB, only for event-sourced services', fields: [['stream_id', 'uuid', 'pk'], ['version', 'int', 'pk'], ['type', 'text'], ['payload', 'jsonb'], ['global_seq', 'bigint', 'idx'], ['recorded_at', 'timestamptz']], note: 'Append-only; never updated. Current state = fold of the stream. A separate <code>snapshots (stream_id, version, state)</code> table shortens loading.' },
      { name: 'projection_checkpoint', store: 'Same database as the read model', fields: [['projector', 'text', 'pk'], ['partition', 'int', 'pk'], ['position', 'bigint'], ['updated_at', 'timestamptz']], note: 'Updated in the same transaction as the view rows, so a crash never applies an event twice or skips one. Reset it to zero to rebuild.' }
    ],

    architecture: {
      title: 'Private databases, composition for simple reads, a read model for the rest',
      nodes: [
        { id: 'client', label: 'Client', sub: 'web · mobile', kind: 'client', wide: [90, 170], tall: [210, 0], tip: 'Sends commands (place order) and queries (show my order history).' },
        { id: 'comp', label: 'Gateway / BFF', sub: 'API composer', kind: 'edge', wide: [290, 50], tall: [70, 105], tip: 'A gateway, or a backend for frontend (BFF): a gateway built for one client app. Routes commands to the owning service. For small queries it calls each owner and joins the results in memory.' },
        { id: 'qry', label: 'Query service', sub: 'reads the view', kind: 'service', wide: [290, 300], tall: [350, 105], tip: 'Serves list, search and filter queries from the read model. Contains no business rules and never writes domain data.' },
        { id: 'ord', label: 'Order service', sub: 'write model', kind: 'service', wide: [490, 50], tall: [70, 210], tip: 'Owns orders. Validates commands and commits them in a local transaction, together with the events to publish.' },
        { id: 'cust', label: 'Customer service', sub: 'owns customers', kind: 'service', wide: [490, 170], tall: [210, 210], tip: 'Owns customer data. Others get it through its API or its published events, never from its tables.' },
        { id: 'view', label: 'Order history view', sub: 'read model', kind: 'store', wide: [490, 300], tall: [350, 210], tip: 'A denormalised, query-shaped copy: orders with customer name and tier. Eventually consistent and rebuildable.' },
        { id: 'odb', label: 'Orders DB', sub: 'private', kind: 'store', wide: [690, 50], tall: [70, 315], tip: 'Only the Order service has credentials. Holds current state, or the event stream if the service is event-sourced.' },
        { id: 'cdb', label: 'Customers DB', sub: 'private', kind: 'store', wide: [690, 170], tall: [210, 315], tip: 'Only the Customer service has credentials. A different engine is fine: each service picks what fits.' },
        { id: 'proj', label: 'Projector', sub: 'idempotent consumer', kind: 'compute', wide: [690, 300], tall: [350, 315], tip: 'Consumes events in order per key and upserts view rows, storing its checkpoint in the same transaction.' },
        { id: 'cdc', label: 'Outbox / CDC relay', sub: 'Debezium', kind: 'compute', wide: [890, 110], tall: [70, 420], tip: 'Publishes each committed change as an event, so the state change and the event cannot diverge. Explained on the CDC page.' },
        { id: 'bus', label: 'Kafka', sub: 'events, keyed by id', kind: 'queue', wide: [890, 300], tall: [350, 420], tip: 'Carries the published events. Keyed by aggregate id so events for one order or customer stay in order.' }
      ],
      edges: [
        { from: 'client', to: 'comp' }, { from: 'client', to: 'qry' },
        { from: 'comp', to: 'ord' }, { from: 'comp', to: 'cust' },
        { from: 'ord', to: 'odb' }, { from: 'cust', to: 'cdb' },
        { from: 'odb', to: 'cdc', dashed: true }, { from: 'cdb', to: 'cdc', dashed: true },
        { from: 'cdc', to: 'bus' }, { from: 'bus', to: 'proj' }, { from: 'proj', to: 'view' },
        { from: 'qry', to: 'view' }
      ]
    },

    scenarios: [
      {
        id: 'cqrs', title: 'Write in one place, read from a copy (CQRS)', tone: 'ok',
        steps: [
          { text: 'A customer places an order. This is a <b>command</b>: a request that changes data. It goes to the <b>Order service</b>, the only writer of order data. The service checks the order and saves it in one local transaction in its private database (DB).', status: 'correct', flow: ['client>comp', 'comp>ord', 'ord>odb'], badges: { odb: 'COMMIT' } },
          { text: 'The saved change is published as an <code>OrderPlaced</code> <b>event</b>, a message that tells other parts of the system what happened. A relay reads committed changes and sends them to Kafka, a message log. This technique is called an outbox or change data capture (CDC), and it guarantees that no saved change is left without its event. Details are on the <a href="cdc-pipelines.html">CDC page</a>.', status: 'correct', flow: ['odb>cdc', 'cdc>bus'], badges: { bus: 'OrderPlaced v1' } },
          { text: 'The <b>projector</b> receives the event and inserts or updates (upserts) one row in the order history view. It already knows the customer\'s name and tier from earlier <code>CustomerUpdated</code> events. The view is the <b>read model</b>: a copy built for this one screen.', status: 'correct', flow: ['bus>proj', 'proj>view'], ok: ['view'], badges: { view: ['row upserted', 'ok'] } },
          { text: 'The history screen is one indexed read of the view: filter by status, sort by date, show the customer tier. No call goes to Orders or Customers when the screen loads, so it is fast and it works even if those services are down.', status: 'correct', flow: ['client>qry', 'qry>view'], ok: ['qry'], badges: { qry: ['1 local query', 'ok'] }, tone: 'ok' },
          { text: '<b>The result:</b> fast queries of any shape, and services that do not depend on each other at read time. The price is one more data store to run, and a view that is a moment behind the write. <b>Choose a read model</b> when a screen must filter, sort or search across the data of several services. <b>Do not choose it</b> for a simple detail page; the next scenario shows the cheaper option.', status: 'choose', nodes: ['view', 'qry'], badges: { view: ['fast, slightly behind', 'info'] } }
        ]
      },
      {
        id: 'compose', title: 'Simpler option: ask each service and combine (API composition)', tone: 'warn',
        steps: [
          { text: 'The simpler option has no read model. A <b>composer</b> in the gateway asks each owner for its part and joins the answers in memory. It starts by asking the Order service for the customer\'s last 50 orders.', flow: ['client>comp', 'comp>ord', 'ord>odb'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'] },
          { text: 'Then it needs the customer details. The naive loop calls the Customer service once per order: 1 + 50 calls. This is the <b>N+1 problem</b>, and it is wrong: under load it multiplies the traffic, and the slowest call decides how long the user waits.', status: 'wrong', flow: ['comp>cust', 'comp>cust', 'comp>cust'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], err: ['cust'], badges: { cust: ['50 calls / request', 'err'] }, tone: 'err' },
          { text: 'The fix is to batch: one <code>BatchGetCustomers(ids)</code> call with all the ids, then join in memory. Two calls in total, whatever the page size. For a detail page or a short list, composition is the right, cheap answer.', status: 'fix', flow: ['comp>cust', 'cust>cdb'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], ok: ['comp'], badges: { comp: ['2 calls', 'ok'] }, tone: 'ok' },
          { text: 'Composition has a limit. Take "orders of <b>gold-tier</b> customers, sorted by total". The filter (tier) is in one service and the sort (total) is in another. The composer would have to fetch everything from both and sort it in memory. That query needs a <b>read model</b>.', status: 'problem', nodes: ['comp', 'ord', 'cust'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], warn: ['comp'], badges: { comp: ['in-memory join too big', 'warn'] }, tone: 'warn' },
          { text: '<b>Choose API composition</b> for lookups by id and short lists: it needs no new store and the data is always current. Always batch the calls. <b>Choose a read model</b> when the query filters in one service and sorts or searches in another, or when the page is large.', status: 'choose', nodes: ['comp'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], badges: { comp: ['short lists: compose', 'info'] } }
        ]
      },
      {
        id: 'shared', title: 'The tempting shortcut: read another service\'s tables', tone: 'err',
        steps: [
          { text: 'A deadline is close. Instead of calling the Customer API, the Order service is given a read-only login to the customers database and joins directly. It works and it is fast. It is also the start of a problem.', status: 'problem', flow: ['comp>ord', 'ord>cdb'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], warn: ['ord'], badges: { ord: ['SELECT … JOIN customers', 'warn'] }, tone: 'warn' },
          { text: 'Months later the Customers team splits <code>name</code> into two columns. Their own tests pass. They deploy. They did not know anyone else read that table.', flow: ['cust>cdb'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], badges: { cdb: 'schema changed' } },
          { text: 'The Order service\'s query now fails in production. This is wrong, and nobody did anything unusual: the private tables had become a <b>public interface with no contract, no version and no agreement from the owner</b>.', status: 'wrong', flow: ['ord>cdb'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], err: ['ord'], badges: { ord: ['column "name" not found', 'err'] }, tone: 'err' },
          { text: 'The fix: remove the login. Orders gets customer data from the Customer API or from <code>customer.updated</code> events. Both are designed and versioned on purpose, so they stay stable. The table is free to change again.', status: 'fix', flow: ['comp>cust', 'cust>cdb'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], ok: ['cust', 'cdb'], badges: { cdb: ['private again', 'ok'] }, tone: 'ok' },
          { text: '<b>Never let one service read or write another service\'s tables</b>, not even "just this one report". Sharing tables is right only <b>inside</b> one service, or in a single application owned by one team. Enforce the rule with a separate database login per service.', status: 'choose', nodes: ['ord', 'cdb'], hidden: ['qry', 'view', 'proj', 'bus', 'cdc'], badges: { cdb: ['one owner only', 'info'] } }
        ]
      },
      {
        id: 'ryw', title: 'I saved it, but I cannot see it (stale read after a write)', tone: 'warn',
        steps: [
          { text: 'A customer places an order and the app opens "My orders" at once. The write is saved in the Orders database as version 12.', status: 'correct', flow: ['client>comp', 'comp>ord', 'ord>odb'], badges: { odb: 'v12 committed' } },
          { text: 'The read goes to the view, but the event has not arrived there yet. The new order is <b>not in the list</b>. The customer thinks it failed and orders again. This is the problem: the user cannot read their own write.', status: 'problem', flow: ['client>qry', 'qry>view'], warn: ['view'], badges: { view: ['still at v11', 'warn'] }, tone: 'warn' },
          { text: 'A moment later the projector catches up. Nothing was lost; the read was just too early. This is the visible cost of eventual consistency.', status: 'tradeoff', flow: ['odb>cdc', 'cdc>bus', 'bus>proj', 'proj>view'], ok: ['view'], badges: { view: ['v12', 'ok'] } },
          { text: 'The fix is to design for it. Three ways: the write returns its version (12) and the query waits a moment until the view has reached it; or the app shows the new order straight from the write response; or that user\'s next read goes to the write side.', status: 'fix', flow: ['client>qry', 'qry>view'], ok: ['qry'], badges: { qry: ['wait for ≥ v12', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose "read from the write side"</b> when the user looks at the one thing they just changed. <b>Choose "wait for the version"</b> when a list must include the new item. <b>Never</b> make a business decision, such as "is there enough credit?", from the read model: it may be behind.', status: 'choose', nodes: ['qry', 'view', 'ord'], badges: { view: ['display only', 'info'] } }
        ]
      },
      {
        id: 'es', title: 'Event sourcing: store every change, not just the result', tone: 'info',
        steps: [
          { text: 'In an event-sourced Order service there is no <code>orders</code> row to update. A command is checked against the current state, and then an event is <b>appended</b> (added at the end) to that order\'s list of events, its <b>stream</b>. Old events are never changed.', flow: ['client>comp', 'comp>ord', 'ord>odb'], labels: { odb: { label: 'Event store', sub: 'append-only streams' } }, badges: { odb: 'append v8 (expect v7)' } },
          { text: 'Two requests change the same order at the same moment. Both read version 7 and try to append version 8. The store accepts one. The other gets a <b>version conflict</b>, reloads and decides again. This is correct: nothing is silently overwritten. It is called optimistic concurrency.', status: 'correct', flow: [['comp>ord', 'comp>ord'], 'ord>odb'], labels: { odb: { label: 'Event store', sub: 'append-only streams' } }, warn: ['ord'], badges: { odb: ['v8 exists: conflict', 'warn'] }, tone: 'warn' },
          { text: 'To load an order, the service reads its events and applies them one by one to get the current state. This is called a <b>fold</b>. A long stream would be slow to read, so the service saves a <b>snapshot</b> (the state at some version) and reads only the events after it.', status: 'fix', flow: ['odb>ord'], labels: { odb: { label: 'Event store', sub: 'append-only streams' } }, badges: { ord: 'snapshot v2000 + 14 events' } },
          { text: 'A cost: you cannot ask an event store for "all open orders over $100". It can only return one stream by its id. Every other query needs a read model built by a projector. So event sourcing <b>requires</b> CQRS. The reverse is not true: CQRS works fine without event sourcing.', status: 'tradeoff', flow: ['odb>cdc', 'cdc>bus', 'bus>proj', 'proj>view'], labels: { odb: { label: 'Event store', sub: 'append-only streams' } }, ok: ['view'] },
          { text: 'The gain: a new read model, or a repaired projector bug, is a <b>replay</b> of all events from the first one. The costs: old event formats must be supported for ever, deleting personal data is harder because events are never changed, and the team has more to learn.', status: 'tradeoff', flow: ['bus>proj', 'proj>view'], labels: { odb: { label: 'Event store', sub: 'append-only streams' } }, hot: ['proj'], badges: { proj: ['replay from 0', 'info'] } },
          { text: '<b>Choose event sourcing</b> only for the parts where the history itself is valuable: a ledger, an audit trail, anything where you must show what the state was at a past time. <b>Store only the current state</b> everywhere else. Never event-source a whole company\'s data because one part needs it.', status: 'choose', nodes: ['odb', 'ord'], labels: { odb: { label: 'Event store', sub: 'append-only streams' } }, badges: { odb: ['only where history matters', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'There are four separate decisions: who owns the data, how to query across services, how the write side stores data, and where a rule that spans two services lives. For each, ask: <b>how out of date may this be, and who must be able to change it alone?</b>', status: 'choose', nodes: ['ord', 'cust', 'odb', 'cdb'], badges: { odb: ['private', 'info'], cdb: ['private', 'info'] } },
          { text: '<b>Ownership:</b> choose a database (or at least a private schema and login) per service as soon as teams deploy independently. Choose one shared database only for a single application owned by one team.', status: 'correct', flow: ['ord>odb', 'cust>cdb'], ok: ['odb', 'cdb'], badges: { odb: ['Orders only', 'ok'], cdb: ['Customers only', 'ok'] }, tone: 'ok' },
          { text: '<b>Queries across services:</b> choose API composition with batch calls for lookups and short lists. Choose a read model when the query filters, sorts or searches across services, and when the screen may be a second or two behind.', status: 'correct', flow: ['client>comp', ['comp>ord', 'comp>cust'], 'client>qry', 'qry>view'], ok: ['comp', 'view'], badges: { comp: ['short lists', 'ok'], view: ['filter + sort', 'ok'] }, tone: 'ok' },
          { text: '<b>Storage on the write side:</b> choose current state plus published events (through an outbox or CDC) by default. Choose event sourcing only for ledgers, audit-heavy data or data where past states matter.', status: 'correct', flow: ['ord>odb', 'odb>cdc', 'cdc>bus'], ok: ['cdc'], badges: { cdc: ['no lost events', 'ok'] }, tone: 'ok' },
          { text: '<b>A rule across two services:</b> if it must be true at every instant, move both pieces of data into one service. If a short delay is acceptable, use events and a saga. A transaction across two service databases is rarely the right answer.', status: 'correct', nodes: ['ord', 'cust', 'bus'], ok: ['ord'], badges: { ord: ['instant rules live here', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> two services writing the same tables; "just one join" into another service\'s schema; a business decision read from a lagging read model; an event sent as a separate step after the save (a dual write); event sourcing for plain data that nobody needs the history of.', status: 'wrong', nodes: ['ord', 'cdb', 'view'], err: ['cdb'], badges: { cdb: ['no foreign readers', 'err'], view: ['never decide from it', 'warn'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are deciding how an Orders service and a Customers service store and share data. Each row is one real decision. Pick one option in each row, then read the diagram, the meters and the verdict. A long green bar is good and a short red bar is bad. Some combinations do not work at all, and the verdict says why. The meter values are <em>illustrative</em> judgements, not measurements.',
      meterHelp: {
        'Team autonomy': 'How freely each team can change its tables and deploy without asking the other. Higher is better.',
        'Query latency': 'How quickly the "orders with customer details" query is answered. A longer bar means faster.',
        'Read freshness': 'How current the data in that query is. A longer bar means fresher.',
        'Write consistency': 'How reliably a change that involves both services ends up correct everywhere. Higher is better.',
        'Fault isolation': 'Whether a failure or a heavy query in one service leaves the other unharmed. Higher is better.',
        'History & audit': 'How much of the past you can look up or replay. Higher is better where history matters.',
        'Build & run complexity': 'How much there is to build and operate. A shorter bar means harder.'
      },
      controls: [
        { id: 'own', label: 'Who owns the data', hint: 'Whether the two services share tables or each has private storage.', type: 'seg', value: 'perdb', options: [
          { v: 'shared', l: 'Shared tables', hint: 'Both services read and write the same tables. Joins and transactions are free. Any table change can break the other team.' },
          { v: 'schema', l: 'Schema per service, one server', hint: 'Each service has its own private set of tables on one shared database server. Cheap first step. A server failure or upgrade still hits both.' },
          { v: 'perdb', l: 'Database per service', hint: 'Each service has its own database. Full independence and isolation. No joins or transactions between them, and more to run.' }] },
        { id: 'query', label: 'How to query across both services', hint: 'How the screen "orders with customer name and tier" gets its data.', type: 'seg', value: 'compose', options: [
          { v: 'join', l: 'SQL join across schemas', hint: 'One query joins both services\' tables. Fast and always current. It ties the two teams together, and is impossible with separate databases.' },
          { v: 'compose', l: 'API composition', hint: 'Call each service and combine the answers in memory. No new store, current data. Limited to lookups and short lists.' },
          { v: 'cqrs', l: 'CQRS read model', hint: 'A ready-made copy, built from events, answers the query. Any query shape, fast. Slightly behind, and one more store to run.' }] },
        { id: 'persist', label: 'What the write side stores', hint: 'How the Order service keeps its own data and tells others about changes.', type: 'seg', value: 'outbox', options: [
          { v: 'state', l: 'Current state only', hint: 'Just the latest rows. Simplest. No reliable stream of changes for others to follow.' },
          { v: 'outbox', l: 'State + published events', hint: 'The latest rows, plus an event for every change, published without loss through an outbox or change data capture. The usual choice.' },
          { v: 'es', l: 'Event sourcing', hint: 'The events are the stored data; the state is worked out from them. Full history and replay. Much more to build and learn.' }] },
        { id: 'cons', label: 'A rule that spans both services', hint: 'For example "an order may not exceed the customer\'s credit limit". Where is it enforced?', type: 'seg', value: 'saga', options: [
          { v: 'tpc', l: 'Distributed transaction', hint: 'One transaction across both databases (two-phase commit, 2PC). All or nothing, but it blocks whenever either database is down.' },
          { v: 'saga', l: 'Events / saga (eventual)', hint: 'Each service does its own local transaction and they coordinate through events. Stays available. The rule holds after a short delay, not instantly.' },
          { v: 'merge', l: 'Move it into one service', hint: 'Put both pieces of data in one service so one local transaction covers the rule. Simplest and always correct. Only works if the data belongs together.' }] }
      ],
      evaluate(s) {
        const O = s.own, Q = s.query, P = s.persist, C = s.cons;
        const clamp = (x) => Math.max(0.04, Math.min(0.96, x));
        const impossible = O === 'perdb' && Q === 'join';
        let auto = { shared: 0.12, schema: 0.62, perdb: 0.92 }[O];
        if (Q === 'join' && O !== 'shared') auto -= 0.35;
        const autoV = O === 'shared' ? 'any schema change can break another team' : Q === 'join' ? 'cross-schema joins tie releases together' : O === 'schema' ? 'private schemas; shared server and upgrades' : 'each team changes its schema alone';
        const ql = { join: [0.92, 'one SQL join'], compose: [0.58, 'a few batched calls + in-memory join'], cqrs: [0.92, 'one local indexed read'] }[Q];
        const noFeed = Q === 'cqrs' && P === 'state';
        const fresh = Q === 'join' ? [0.95, 'always current'] : Q === 'compose' ? [0.82, 'current per service, not one snapshot'] : noFeed ? [0.3, 'no reliable feed: the view can drift for good'] : [0.55, 'behind by the projection lag'];
        let wr;
        if (C === 'merge') wr = [0.93, 'one local ACID transaction'];
        else if (C === 'tpc') wr = [0.45, 'atomic, but blocks if any party is down'];
        else if (O === 'shared') wr = [0.6, 'events on top of a shared DB: two truths'];
        else wr = P === 'state' ? [0.28, 'dual write: events can be lost'] : [0.8, 'eventual; events cannot be lost'];
        let iso = { shared: 0.18, schema: 0.45, perdb: 0.9 }[O];
        if (C === 'tpc') iso *= 0.55;
        const isoV = C === 'tpc' ? 'a commit needs every database up' : O === 'shared' ? 'one hot query or lock hurts everyone' : O === 'schema' ? 'shared server: noisy neighbours' : 'a failure stays in its service';
        const cx = { shared: 0, schema: 0.05, perdb: 0.15 }[O] + { join: 0, compose: 0.07, cqrs: 0.2 }[Q] + { state: 0, outbox: 0.1, es: 0.32 }[P] + { tpc: 0.2, saga: 0.15, merge: 0 }[C];
        const hist = { state: [0.25, 'current state only'], outbox: [0.55, 'events published, state is the truth'], es: [0.95, 'full history, replayable'] }[P];
        const metrics = [
          { k: 'Team autonomy', v: autoV, s: clamp(auto) },
          { k: 'Query latency', v: impossible ? 'not possible: no shared SQL engine' : ql[1], s: impossible ? 0.04 : ql[0] },
          { k: 'Read freshness', v: impossible ? '—' : fresh[1], s: impossible ? 0.04 : fresh[0] },
          { k: 'Write consistency', v: wr[1], s: wr[0] },
          { k: 'Fault isolation', v: isoV, s: clamp(iso) },
          { k: 'History & audit', v: hist[1], s: hist[0] },
          { k: 'Build & run complexity', v: cx < 0.25 ? 'low' : cx < 0.5 ? 'moderate' : 'high', s: clamp(1 - cx), hint: 'lower bar = harder' }
        ];
        const notes = [];
        if (O === 'shared') notes.push('A shared database is fine <b>inside</b> one service or a modular monolith. Between services it makes the schema an API nobody agreed to.');
        if (O === 'schema') notes.push('Schema per service on one server is a sound first step: enforce it with separate database users and no cross-schema grants.');
        if (Q === 'join' && !impossible) notes.push('Every cross-schema join is a dependency the owning team cannot see. Replace each with an API call or an event subscription.');
        if (Q === 'compose') notes.push('Composition suits lookups and short lists. It cannot filter in one service and sort in another without fetching everything.');
        if (Q === 'cqrs') notes.push('A read model is another datastore to run, monitor for lag and rebuild. Add it for a query that needs it, not for every entity.');
        if (noFeed) notes.push('A read model needs a reliable stream of changes. With "Current state only", add an outbox or change data capture (CDC) first, or the view silently misses updates.');
        if (P === 'es') notes.push('Event sourcing makes history the source of truth. It also means versioning events for ever and building a projection for every query, so use it per aggregate, not per company.');
        if (C === 'tpc') notes.push('Distributed transactions need every participant to be up, and they hold locks in both services while they run. Sagas are covered on the <a href="event-driven-sagas.html">events and sagas page</a>.');
        if (C === 'merge') notes.push('If a rule must hold in the same instant across two services, the simplest correct design is one service owning both pieces of data.');
        let verdict;
        if (impossible) verdict = '❌ <b>This cannot work.</b> Separate databases have no common SQL engine, so there is nothing to run the join in. <b>To fix it:</b> choose "API composition" or "CQRS read model" for the query.';
        else if (O === 'shared') verdict = '⚠ <b>Bad for services owned by different teams.</b> With shared tables the services are split in code but tied together in data, so a table change in one can break the other. This is the usual cause of a distributed monolith. It is fine inside one service. <b>To fix it:</b> choose "Schema per service" as a first step, then "Database per service".';
        else if (Q === 'join') verdict = '⚠ <b>Bad: the join cancels the private schemas.</b> The server is shared, and now the two teams must coordinate their table changes as well. <b>To fix it:</b> replace the join with "API composition" or a "CQRS read model".';
        else if (C === 'tpc') verdict = '⚠ <b>Risky for services that must stay available.</b> A distributed transaction can only commit when every database is up, so one outage blocks both services. <b>To fix it:</b> move the rule into one service, or use events and a saga.';
        else if (noFeed) verdict = '⚠ <b>Bad: the read model has nothing reliable feeding it.</b> With "Current state only" there is no stream of changes, so the copy can miss updates and stay wrong for good. <b>To fix it:</b> choose "State + published events".';
        else if (C === 'saga' && P === 'state') verdict = '⚠ <b>Bad for any rule that relies on those events.</b> Saving the state and then sending the event are two separate steps (a dual write). A crash between them loses the event, and the other service never hears about the change. <b>To fix it:</b> choose "State + published events".';
        else if (P === 'es') verdict = Q === 'cqrs' ? '👍 <b>Good for data where the history is the product</b>, such as ledgers and audit trails. Event sourcing with read models gives full history and replay. It is too heavy for ordinary data, so keep it to the parts that need it.' : '⚠ <b>Incomplete.</b> An event store can only return one stream by its id, so with event sourcing and no read model you cannot run list or search queries. <b>To fix it:</b> choose "CQRS read model" for the query.';
        else if (C === 'merge') verdict = '✅ <b>Good, and the simplest correct design.</b> Each service has private data, and the rule that must be true at every instant lives inside one service, covered by one local transaction. Choose this whenever the two pieces of data really belong together.';
        else if (Q === 'cqrs') verdict = '✅ <b>Good for screens that filter, sort or search across services.</b> Teams are independent, queries are fast, and the delay of the read model is known and measured. The cost is one more store to run. Not needed for simple lookups.';
        else verdict = O === 'schema' ? '👍 <b>Good as a first step.</b> Private schemas on one server, connected through APIs and events. The teams are already independent in their tables. Move to separate servers when load grows or when one server failure hitting both services is no longer acceptable.' : '✅ <b>Good default for most microservice systems.</b> A database per service, API composition for simple reads, and events for everything that follows a write. Add a read model only when a query needs it.';
        const hide = [];
        const ev = Q === 'cqrs' || P !== 'state';
        if (Q !== 'cqrs') hide.push('qry', 'view', 'proj');
        if (!ev) hide.push('cdc', 'bus');
        if (O === 'shared') hide.push('cdb');
        const cdbN = O === 'shared' ? 'odb' : 'cdb';
        let flow = ['client>comp', 'comp>ord', 'ord>odb'];
        if (Q === 'join' && !impossible) flow.push('ord>' + cdbN);
        if (Q === 'compose') flow.push('comp>cust', 'cust>' + cdbN);
        if (ev) flow.push('odb>cdc', 'cdc>bus');
        if (Q === 'cqrs') flow.push('bus>proj', 'proj>view', 'client>qry', 'qry>view');
        const labels = {
          odb: O === 'shared' ? { label: 'Shared DB', sub: 'orders + customers' } : P === 'es' ? { label: 'Event store', sub: 'append-only streams' } : { label: 'Orders DB', sub: O === 'schema' ? 'schema: orders' : 'private' },
          cdb: { label: 'Customers DB', sub: O === 'schema' ? 'schema: customers' : 'private' },
          cdc: P === 'state' ? { label: 'Dual write', sub: 'commit, then send' } : { label: 'Outbox / CDC relay', sub: 'Debezium' }
        };
        const badges = {};
        if (O === 'shared') badges.odb = ['two writers', 'err'];
        if (Q === 'join' && O === 'schema') badges.ord = ['joins customers.*', 'err'];
        if (impossible) badges.ord = ['no way to join', 'err'];
        if (noFeed || (P === 'state' && ev)) badges.cdc = ['can lose events', 'err'];
        if (Q === 'cqrs' && !noFeed) badges.view = ['lags by ms–s', 'info'];
        if (C === 'tpc' && O !== 'shared') badges.cdb = ['locked in 2PC', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: (O === 'shared' ? ['odb'] : []).concat(impossible || (Q === 'join' && O === 'schema') ? ['ord'] : []),
          warn: C === 'tpc' ? ['odb', 'cdb'] : [],
          ok: Q === 'cqrs' && !noFeed ? ['view'] : [],
          hot: []
        };
      }
    },

    widget: {
      title: 'Event-sourced cart with a lagging read model',
      caption: 'One shopping cart, stored with event sourcing. The top rows are its <b>event stream</b>: every button press that passes the rules adds one event, and nothing is ever changed. The left box is the <b>write model</b>: the current cart, worked out by applying all events in order (a fold). The right box is the <b>read model</b>: a copy that a <b>projector</b> updates after a delay. An event marked "pending" is saved but not yet in the copy. Try this order: add two items and press <b>Read the read model</b> at once. The answer is out of date: that is the cost of a read model. Wait, read again, and it is correct. Then press <b>Two writers at once</b>: one write is rejected with a version conflict, which is the correct result because nothing is overwritten. Then <b>Pause projector</b>, add items, and <b>Rebuild read model</b>: the copy is thrown away and rebuilt from the events, which shows that the events are the truth. The log says after each action whether the result is right or a problem.'
    },

    realWorld: {
      intro: 'The rule "a service owns its data" is older than the word microservices. The patterns for living with it were named between 2005 and 2015.',
      timeline: [
        { when: '2005', who: 'Pat Helland', title: 'Data on the Outside versus Data on the Inside', text: 'A CIDR paper arguing that data kept inside a service is different in essential ways from data sent between services. Inside data is private and encapsulated; outside data is immutable messages. His example: banks do not give ATMs a database connection.', src: 7 },
        { when: 'Dec 2005', who: 'Martin Fowler', title: 'Event Sourcing', text: 'Fowler describes capturing every change to application state as an event, so state can be rebuilt by starting blank and re-applying the events. He names version control as a common example of the idea.', src: 4 },
        { when: '2006', who: 'Werner Vogels (Amazon)', title: 'No direct database access', text: 'In an ACM Queue interview with Jim Gray, Vogels says service orientation at Amazon means encapsulating data with the business logic that operates on it: no direct database access is allowed from outside the service, and there is no data sharing among services.', src: 6 },
        { when: '2011', who: 'Martin Fowler', title: 'CQRS', text: 'Fowler describes CQRS as a pattern he first heard from Greg Young: separate models for updating and for reading. He points readers to Udi Dahan as another advocate and presents it as fitting only some parts of some systems.', src: 5 },
        { when: 'ongoing', who: 'Chris Richardson', title: 'Database per service vs shared database', text: 'microservices.io documents both. Database per service keeps persistent data private to the service; its listed drawbacks are transactions and queries that span services. Private tables or a schema per service are the lowest-overhead ways to do it.', src: 0 },
        { when: 'ongoing', who: 'Chris Richardson', title: 'API composition and CQRS for queries', text: 'With private databases, queries that join data from several services are no longer simple. API composition is the simple answer; the CQRS pattern keeps a view updated from events, at the cost of replication lag and eventually consistent views.', src: 3 },
        { when: '2015', who: 'Martin Kleppmann', title: 'Turning the database inside out', text: 'A talk first given at Strange Loop 2014: treat the log of changes as the primary thing and build caches, indexes and read views as derived data by processing that log, with Kafka and Samza as the example.', src: 8 },
        { when: '2019', who: 'Chris Kiehl', title: 'Event Sourcing is Hard', text: 'A practitioner\'s account of the drawbacks that event-sourcing introductions tend to leave out. Worth reading before choosing it for a whole system.', src: 9 },
        { when: 'today', who: 'Kurrent · Axon', title: 'Event stores with optimistic concurrency and snapshots', text: 'KurrentDB (formerly EventStoreDB) clients append with an expected stream revision and reject the write if another writer got there first. Axon Framework documents snapshot policies that bound how many events are read to load an entity.', src: 10 }
      ],
      lessons: [
        'A database shared between services is an <b>API with no contract</b>. Make the contract explicit: an endpoint or an event.',
        'Keep everything that must be <b>consistent in the same instant</b> inside one service and one transaction.',
        'Use <b>composition first</b>; add a read model when a query needs filtering or sorting across services.',
        'A read model is <b>derived and disposable</b>. Never make write decisions from it.',
        '<b>Event sourcing is a per-aggregate choice</b> for domains where history is the product, not a system-wide style.'
      ],
      sources: [
        { title: 'Pattern: Database per service', url: 'https://microservices.io/patterns/data/database-per-service', pub: 'Chris Richardson, microservices.io' },
        { title: 'Pattern: Shared database', url: 'https://microservices.io/patterns/data/shared-database.html', pub: 'Chris Richardson, microservices.io' },
        { title: 'Pattern: API Composition', url: 'https://microservices.io/patterns/data/api-composition.html', pub: 'Chris Richardson, microservices.io' },
        { title: 'Pattern: Command Query Responsibility Segregation (CQRS)', url: 'https://microservices.io/patterns/data/cqrs.html', pub: 'Chris Richardson, microservices.io' },
        { title: 'Event Sourcing', url: 'https://martinfowler.com/eaaDev/EventSourcing.html', pub: 'Martin Fowler, December 2005' },
        { title: 'CQRS', url: 'https://www.martinfowler.com/bliki/CQRS.html', pub: 'Martin Fowler, July 2011' },
        { title: 'A Conversation with Werner Vogels', url: 'https://queue.acm.org/detail.cfm?id=1142065', pub: 'ACM Queue, 2006' },
        { title: 'Data on the Outside versus Data on the Inside', url: 'https://www.cidrdb.org/cidr2005/papers/P12.pdf', pub: 'Pat Helland, CIDR 2005' },
        { title: 'Turning the database inside-out with Apache Samza', url: 'https://martin.kleppmann.com/2015/03/04/turning-the-database-inside-out.html', pub: 'Martin Kleppmann, March 2015' },
        { title: 'Don\'t Let the Internet Dupe You, Event Sourcing is Hard', url: 'https://chriskiehl.com/article/event-sourcing-is-hard', pub: 'Chris Kiehl, 2019' },
        { title: 'Appending events (expected revision)', url: 'https://docs.kurrent.io/clients/java/v1.0/appending-events', pub: 'Kurrent documentation' },
        { title: 'Snapshotting', url: 'https://docs.axoniq.io/axon-framework-reference/5.2/tuning/snapshotting/', pub: 'Axon Framework reference' },
        { title: 'Database-per-service pattern', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/modernization-data-persistence/database-per-service.html', pub: 'AWS Prescriptive Guidance' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Ownership', '<b>Shared database</b>: joins and ACID transactions for free; every team depends on the same tables', '<b>Database per service</b>: independent change; no joins or cross-service transactions', 'Shared only inside one service or monolith; per service once teams deploy independently'],
        ['Isolation level', '<b>Schema or tables per service</b> on one server: cheap, shared failure and upgrades', '<b>Server per service</b>: full isolation, more to run', 'Start with schemas and separate logins; move to separate servers when load is high, when one failure must not hit both services, or when a service needs a different kind of database'],
        ['Cross-service query', '<b>API composition</b>: no new store, always current; limited joins, and a risk of one call per row (N+1)', '<b>CQRS read model</b>: any query shape, fast; stale, one more store', 'Composition for lookups and short lists; read model for filter, sort or search across services'],
        ['Needing another service\'s data often', '<b>Call its API</b> each time: fresh, but your service fails when the other one is down', '<b>Keep a local copy</b> from its events: available, eventually consistent', 'Call for rarely needed or sensitive data; copy for data needed on every request'],
        ['How the write side stores data', '<b>Current state</b>, plus events sent through an outbox: familiar, easy to query', '<b>Event sourcing</b>: full history and replay; old event formats and a read model per query must be maintained for ever', 'State by default; event sourcing for ledgers, audit-heavy data, or data where you must know the state at a past time'],
        ['Showing users their own change (read-your-writes)', '<b>Read from the write side</b> for the user\'s own change', '<b>Wait for the view</b> to reach the write\'s version', 'Write side when the user looks at the one item they changed; wait for the version when a list must include the new item']
      ]
    },
    failures: [
      { f: 'Shared database between services', detect: 'A schema migration in one service breaks another; more than one service\'s credentials can write a table', fix: 'Give each table one owner and each service its own database user. Replace reads of other services\' tables with API calls or local copies fed by events. Then split the schemas.' },
      { f: 'N+1 API composition', detect: 'Calls per request grow with page size; request traces show long rows of identical calls', fix: 'Add batch endpoints, make the calls in parallel and cap the page size. Move heavy queries to a read model.' },
      { f: 'Stale read after write', detect: 'Users report "my change is missing", and then it appears; users submit the same thing twice', fix: 'Return the write version and wait for it in the query, read own writes from the write side, or update the UI from the write response.' },
      { f: 'Projection lag grows without bound', detect: 'Consumer lag and view age climb; view row counts fall behind the source', fix: 'Alert on lag, add consumers (one per partition of the event log), make the event handlers cheap and safe to run twice (idempotent), and write rows in batches.' },
      { f: 'Read model drifts from the truth', detect: 'Reconciliation finds rows that differ from the owning service', fix: 'Feed from an outbox or change data capture (never a dual write), apply events by version, compare the copy with the owning service regularly (reconciliation), and rebuild by replay when needed.' },
      { f: 'Event schema change breaks replay', detect: 'Rebuilding a projection fails on old events', fix: 'Only add fields, never remove or rename them; convert old events to the new format when reading them (upcasting); replay a sample of real history in the continuous integration (CI) build.' },
      { f: 'Personal data in an immutable log', detect: 'An erasure request cannot be met because events are append-only', fix: 'Keep personal data out of events (reference by id) or encrypt per person and delete the key; see <a href="data-privacy.html">data privacy</a>.' }
    ],

    interview: [
      { q: 'Why should each microservice have its own database?', a: '<p>Because a shared database is <b>hidden coupling</b>. If two services read the same tables, the schema is an API between them with no contract, no versioning and no visibility of who depends on what. One team cannot change a column, pick a different engine, or scale its storage alone, and a heavy query in one service can lock or slow the other.</p><p>Private data makes the dependency explicit: other services use an API or an event the owner has agreed to support. "Database per service" does not have to mean a server each: private tables or a schema per service with separate credentials is enough to start.</p>', lvl: 'core' },
      { q: 'What do you lose with database per service, and what replaces it?', a: '<ul><li><b>Joins across services</b> → API composition, or a CQRS read model.</li><li><b>ACID transactions across services</b> (all-or-nothing changes; ACID stands for atomicity, consistency, isolation, durability) → keep the rule in one service, or use a saga (local steps linked by events, each with an undo step) with eventual consistency.</li><li><b>Foreign keys across services</b> → ids without constraints, plus events to react to deletes.</li><li><b>One consistent snapshot for reports</b> → events or change data capture (CDC) into a warehouse.</li></ul><p>These costs are the reason to draw boundaries so that most transactions and queries stay <b>inside</b> one service.</p>', lvl: 'core' },
      { q: 'API composition vs a CQRS read model: how do you choose?', a: '<p><b>API composition:</b> the caller queries each owning service and joins in memory. Nothing new to run and data is current. It fits lookups by id and short lists. It struggles when you must filter by one service\'s data and sort by another\'s, or page through a large join.</p><p><b>CQRS read model:</b> a separate store, shaped for the query, updated from events. Any filter or sort is one local read and it works while the owning services are down. Costs: it is stale by the projection lag and it is one more thing to operate.</p><p>I start with composition and add a read model for the specific queries that need it.</p>', fu: 'How do you handle the N+1 problem in composition?', lvl: 'core' },
      { q: 'What exactly is CQRS? Does it require event sourcing or two databases?', a: '<p>CQRS, Command Query Responsibility Segregation, means using a <b>different model for writes than for reads</b>. Martin Fowler describes it (2011) as a pattern he first heard from Greg Young.</p><p>It does <b>not</b> require event sourcing, and in its simplest form not even two databases: separate read and write classes over one database is already CQRS. In microservices it usually means a separate read store fed by events. The reverse dependency does hold: <b>event sourcing practically requires CQRS</b>, because an event store can only be read by stream.</p>', lvl: 'core' },
      { q: 'What is event sourcing?', a: '<p>Instead of storing current state and overwriting it, you store <b>every state change as an immutable event</b> in an append-only stream per aggregate. Current state is computed by applying the events one by one, in order (a fold). Fowler documented the pattern in 2005.</p><p>What you get: a complete audit trail, the ability to rebuild any read model or answer "what did this look like last Tuesday", and a natural source of events for other services. Writes use optimistic concurrency: append version n+1 only if the stream is still at n.</p>', fu: 'How do you load an aggregate with 100,000 events?', lvl: 'core' },
      { q: 'When would you NOT use event sourcing?', a: '<ul><li><b>Plain create, read, update, delete (CRUD) data</b> where nobody asks about history: you pay for versioning and projections and get nothing back.</li><li>When the team is new to it and the domain is not yet understood: early event designs are usually wrong, and events are for ever.</li><li>When most access is <b>one-off (ad hoc) queries</b>: every one needs a projection.</li><li>When <b>erasing personal data</b> is frequent and the log would contain it.</li><li>As a <b>system-wide architecture</b>. It is a persistence choice for specific aggregates such as ledgers, orders with disputes, or anything audited.</li></ul><p>An outbox that publishes events from ordinary state gives most of the integration benefit at a fraction of the cost.</p>', lvl: 'core' },
      { q: 'Is publishing events from a service the same as event sourcing?', a: '<p>No. <b>Event-driven integration</b> means a service publishes events so others can react; its own source of truth can still be ordinary tables. <b>Event sourcing</b> means the service\'s own source of truth is the event log.</p><p>They also differ in audience: integration events are a <b>public contract</b>, coarse and stable. Event-sourcing events are <b>private</b> and fine-grained. Exposing internal events directly couples consumers to your internals; publish a separate, designed event instead.</p>', lvl: 'deep' },
      { q: 'A user saves a change and the next screen does not show it. What is happening and how do you fix it?', a: '<p>The write went to the write model; the screen read a read model that had not yet processed the event. That is <b>eventual consistency</b> showing through, not data loss.</p><ul><li>Return the new <b>version</b> from the write; the query waits (with a short timeout) until the view has reached it.</li><li>Serve the user\'s <b>own</b> just-written entity from the write side.</li><li>Update the UI from the <b>write response</b> without re-reading.</li><li>Measure and alert on projection lag so "a moment" stays a moment.</li></ul>', lvl: 'core' },
      { q: 'How do you keep data consistent across services without a distributed transaction?', a: '<ol><li><b>Avoid the need:</b> put data that must change together in one service and one aggregate.</li><li>Where it truly spans services, accept <b>eventual consistency</b>: each service commits locally and publishes an event; the next reacts; failures are undone by compensating actions (undo steps). That is a saga, covered on the <a href="event-driven-sagas.html">events and sagas page</a>.</li><li>Make the publish <b>atomic with the commit</b> using an outbox or change data capture (CDC), covered on the <a href="cdc-pipelines.html">CDC page</a>.</li><li>Make every consumer <b>idempotent</b>, and run <b>reconciliation</b> jobs to catch what slips through.</li></ol><p>I avoid two-phase commit between services: it couples their availability and holds locks across the network.</p>', lvl: 'core' },
      { q: 'How do you rebuild or change a read model in production?', a: '<p>Because the view is derived, I build the new one <b>beside</b> the old one: create the new table or index, start a second projector from position zero, let it replay until its lag is near zero, compare counts or samples with the old view, then switch the query service over and drop the old one.</p><p>Requirements: events retained long enough (or a snapshot topic / an export from the owner to bootstrap), idempotent projection, and old event versions still readable. Knowing the rebuild time in advance is part of the design.</p>', lvl: 'deep' },
      { q: 'How do you get reporting and analytics when the data is spread over many service databases?', a: '<p>Not by letting the reporting tool query each service\'s database: that is the shared-database problem again. Each service publishes its changes, through events or change data capture (CDC), into an analytical store: a warehouse or lake. Reports join there, on a copy designed for it.</p><p>The owning team stays responsible for the meaning and quality of what it publishes, ideally under a data contract. See <a href="data-architecture.html">data architecture</a> and <a href="cdc-pipelines.html">CDC pipelines</a>.</p>', lvl: 'deep' },
      { q: 'A team wants a "temporary" read-only login to another service\'s database to hit a deadline. You are the architect. What do you do?', a: '<p><em>Sample story with illustrative details. Use your own.</em><br><b>Situation:</b> the Orders team needed customer tier on an order export in two weeks; the Customer API did not expose it; a database login would take an hour. <b>Task:</b> meet the date without creating a hidden dependency. <b>Action:</b> I did not just refuse. I showed both teams a past incident where a column change broke an unknown reader, then offered two real options: the Customers team adds the field to its batch API (two days), or publishes it on the existing <code>customer.updated</code> event. I also agreed a rule in an architecture decision record (ADR): no database credentials across services, and exceptions carry an expiry date and an owner. The Customers team chose the API change and Orders consumed it. <b>Result:</b> the export shipped on time, and the next team with the same need reused the batch endpoint instead of asking for a login.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Postgres: an event store with optimistic concurrency', lang: 'sql',
        code: `-- Postgres 15+. One stream per aggregate; (stream_id, version) is the concurrency check.
CREATE TABLE events (
  stream_id   uuid        NOT NULL,
  version     int         NOT NULL,
  type        text        NOT NULL,
  payload     jsonb       NOT NULL,
  global_seq  bigint      GENERATED ALWAYS AS IDENTITY,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (stream_id, version)
);
CREATE TABLE snapshots (
  stream_id uuid PRIMARY KEY,
  version   int   NOT NULL,
  state     jsonb NOT NULL
);

-- Append: the command handler loaded the stream at version 7, so it writes version 8.
INSERT INTO events (stream_id, version, type, payload)
VALUES ($1, 8, 'ItemAdded', $2);
-- A unique violation (SQLSTATE 23505) means another writer appended version 8 first:
-- reload the stream, re-check the business rule, try again with version 9.

-- Load: latest snapshot, then only the events after it.
SELECT version, state FROM snapshots WHERE stream_id = $1;
SELECT version, type, payload
FROM events
WHERE stream_id = $1 AND version > $2      -- $2 = snapshot version, or 0
ORDER BY version;`,
        note: 'There is no <code>UPDATE</code> and no <code>DELETE</code>. The primary key is the whole concurrency mechanism: no locks are held between reading and appending. Do not have projectors poll by <code>global_seq</code>: identity values are assigned before commit, so a slow transaction can commit a lower number after a higher one was already read. Feed projectors through an outbox or CDC instead.'
      },
      {
        title: 'Spring Boot: idempotent projector for the read model', lang: 'java',
        code: `// Spring Boot 3.3+, Java 21, spring-kafka, JdbcClient. Events keyed by orderId.
public sealed interface OrderEvent permits OrderPlaced, OrderStatusChanged {}
public record OrderPlaced(UUID orderId, UUID customerId, BigDecimal total,
                          Instant placedAt, int version) implements OrderEvent {}
public record OrderStatusChanged(UUID orderId, String status, int version) implements OrderEvent {}

@Component
class OrderHistoryProjector {
  private final JdbcClient jdbc;
  OrderHistoryProjector(JdbcClient jdbc) { this.jdbc = jdbc; }

  @KafkaListener(topics = "orders.events", groupId = "order-history-view")
  @Transactional
  public void on(OrderEvent event) {
    switch (event) {
      case OrderPlaced e -> jdbc.sql("""
          INSERT INTO order_history_view
            (order_id, customer_id, customer_name, customer_tier, status, total, placed_at, order_version)
          SELECT :id, c.customer_id, c.name, c.tier, 'PLACED', :total, :placedAt, :v
          FROM customer_copy c WHERE c.customer_id = :customer
          ON CONFLICT (order_id) DO NOTHING""")          // redelivery: row already there
          .param("id", e.orderId()).param("customer", e.customerId())
          .param("total", e.total()).param("placedAt", Timestamp.from(e.placedAt()))
          .param("v", e.version()).update();
      case OrderStatusChanged e -> jdbc.sql("""
          UPDATE order_history_view SET status = :status, order_version = :v
          WHERE order_id = :id AND order_version < :v""") // stale or duplicate: 0 rows, no harm
          .param("status", e.status()).param("v", e.version())
          .param("id", e.orderId()).update();
    }
  }
}`,
        note: 'Both statements are safe to run twice, which at-least-once delivery requires. <code>customer_copy</code> is a small local table the same projector keeps from <code>customer.updated</code> events, so building a row needs no call to the Customer service. In real code handle the order event arriving before the customer event (insert with nulls and fill in later).'
      },
      {
        title: 'Python: an event-sourced aggregate with a snapshot', lang: 'python',
        code: `# Python 3.11+. State is never stored directly: it is the fold of the events.
from dataclasses import dataclass, field, replace

@dataclass(frozen=True)
class Cart:
    items: dict[str, int] = field(default_factory=dict)   # sku -> quantity
    checked_out: bool = False
    version: int = 0

def apply(cart: Cart, event: dict) -> Cart:
    """Pure function: (state, event) -> new state. No validation, no I/O."""
    items = dict(cart.items)
    match event["type"]:
        case "ItemAdded":
            items[event["sku"]] = items.get(event["sku"], 0) + event["qty"]
        case "ItemRemoved":
            items.pop(event["sku"], None)
        case "CheckedOut":
            return replace(cart, checked_out=True, version=cart.version + 1)
    return replace(cart, items=items, version=cart.version + 1)

def load(store, cart_id: str) -> Cart:
    cart = store.latest_snapshot(cart_id) or Cart()          # skip old history
    for event in store.read(cart_id, after_version=cart.version):
        cart = apply(cart, event)
    return cart

def add_item(store, cart_id: str, sku: str, qty: int) -> None:
    cart = load(store, cart_id)
    if cart.checked_out:                                     # business rule, checked on
        raise ValueError("cart is already checked out")      # the write model only
    event = {"type": "ItemAdded", "sku": sku, "qty": qty}
    # Raises a conflict if the stream is no longer at cart.version (someone else wrote).
    store.append(cart_id, expected_version=cart.version, events=[event])
    if (cart.version + 1) % 100 == 0:
        store.save_snapshot(cart_id, apply(cart, event))`,
        note: 'Commands decide and emit events; <code>apply</code> only replays them, so it must never reject an event that is already stored. The snapshot is an optimisation and can be deleted at any time. <code>store</code> stands for an event store client: the SQL above, KurrentDB or Axon Server.'
      }
    ],

    related: ['event-driven-sagas', 'cdc-pipelines', 'data-architecture', 'ddd', 'ms-service-boundaries', 'ms-edge-bff', 'sd:ecommerce-orders']
  });
})();
