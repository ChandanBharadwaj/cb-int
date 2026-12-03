(function () {
  // One saga step: each attempt fails with p; a share `perm` of failures is a business rejection (no retry).
  // Transient failures are retried up to r times.
  function step(v) {
    const p = v.fail / 100, perm = v.perm / 100, r = Math.round(v.retries);
    const b = p * (1 - perm);                               // transient failure per attempt
    let succ = 0, att = 0;
    for (let k = 0; k <= r; k++) { const reach = Math.pow(b, k); succ += reach * (1 - p); att += reach; }
    return { S: succ, F: 1 - succ, attempts: att, b };
  }
  function saga(v) {
    const n = Math.round(v.steps), s = step(v);
    let comp = 0, failed = 0;
    for (let i = 1; i <= n; i++) { const pf = Math.pow(s.S, i - 1) * s.F; failed += pf; comp += pf * (i - 1); }
    return { n, s, ok: Math.pow(s.S, n), failed, comp };
  }
  const per = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 1 ? x.toFixed(1) : x.toFixed(2));

  SD.register({
    slug: 'event-driven-sagas',
    domain: 5,
    title: 'Event-Driven Architecture & Sagas',
    examples: 'Temporal, Camunda, outbox',
    tagline: 'Keep an order consistent across Order, Payment, Inventory and Shipping <b>without a distributed transaction</b>: local commits, events published through an <b>outbox</b>, idempotent consumers, and <b>compensations</b> that undo the earlier steps when a later one fails.',
    tldr: {
      problem: 'In a microservice system each service has its own database. One business action, such as "place order", has to change several of those databases. A normal database transaction covers only one database. If you just make the changes one after another and something fails in the middle, you get a <b>charged card with no stock</b>, and nothing puts it right.',
      idea: 'Model the action as a <b>saga</b>: a list of small steps, where each step is a normal transaction inside one service (a <b>local transaction</b>). Each step also has an undo action, called a <b>compensating transaction</b> (for example, a refund undoes a charge). After a step commits, the service announces it with an <b>event</b>, a message that says "this happened". The event is saved through a <b>transactional outbox</b> so it cannot be lost. Receivers are <b>idempotent</b>, which means handling the same message twice has the same effect as handling it once. If a later step fails, the saga runs the undo actions of the earlier steps in reverse order.',
      insight: 'Database transactions promise four things, known as <b>ACID</b>: <b>A</b>tomicity (all or nothing), <b>C</b>onsistency (rules stay true), <b>I</b>solation (nobody sees half-finished work) and <b>D</b>urability (saved data stays saved). A saga gives you <b>A, C and D but not I</b>: other requests can see the half-finished order. So the design work is: order the steps so the one that cannot be undone (the <b>pivot</b>) comes late, mark unfinished data with a status such as <code>PENDING</code> (a <b>semantic lock</b>), and choose who drives the steps: the services themselves (<b>choreography</b>) or one coordinator (<b>orchestration</b>).',
      numbers: [
        { v: '1987', l: 'Garcia-Molina & Salem publish "Sagas" (ACM SIGMOD)' },
        { v: '4 patterns', l: 'Fowler (2017): notification, state transfer, event sourcing, CQRS (command query responsibility segregation: separate models for writes and reads)' },
        { v: '0.99⁵ ≈ 95%', l: 'five 99% steps with no retries: 1 order in 20 needs compensating (math)' }
      ]
    },

    intro: {
      what: 'Start with one database. When you change several rows inside a <b>transaction</b>, the database promises all-or-nothing: either every change is saved, or none is. If the program crashes halfway, the database <b>rolls back</b> (erases) the half-done work. Developers rely on this every day.<br><br>Now split the system into <b>microservices</b>: small services that each own their own database. Placing an order touches four of them: Order, Payment, Inventory and Shipping. There is no single database any more, so there is no single transaction, and no automatic rollback across services. A protocol called <b>two-phase commit (2PC)</b> can lock all the databases and commit them together, but it stops everything whenever one participant is down, and message brokers and outside payment providers do not take part in it.<br><br>An <b>event-driven architecture</b> is one way services talk. Instead of calling another service and waiting for the answer, a service publishes an <b>event</b>: a small message that states a fact in the past tense, such as <code>OrderCreated</code>. The event goes to a <b>message broker</b> (for example Apache Kafka), a server that stores messages and delivers them to every service that asked for them. The sender does not wait and does not know who listens.<br><br>A <b>saga</b> is how such services finish one business action together. Each service does its own small transaction and publishes an event. If a later step fails, the earlier steps are not rolled back, because they are already saved. They are <b>undone by new actions</b>: a refund for the charge, a release for the reserved stock. Each undo action is called a <b>compensating transaction</b>.<br><br>Three more ideas make a saga safe. The <b>transactional outbox</b> saves the event in the same database transaction as the data change, so a crash cannot lose it. The <b>idempotent consumer</b> remembers which messages it has already handled, because brokers sometimes deliver a message twice. And you choose between <b>choreography</b> (services react to each other\'s events) and <b>orchestration</b> (one coordinator tells each service what to do).<br><br>Why it matters: without a saga, any crash or "out of stock" in the middle leaves money taken and nothing shipped. With a saga, every order ends in one of two clean states: fully done, or fully undone. The price is that the result is not instant, and for a few seconds other requests can see an order that is still <code>PENDING</code>.',
      analogy: {
        icon: '✈️',
        title: 'Booking a trip with separate agencies',
        text: 'You book a flight, then a hotel, then a car, each with a different company. Nobody can lock all three at once. If the car is unavailable, you do not "roll back" the flight: you <b>cancel</b> it, maybe paying a fee. The cancellation is a new action with its own record. That is a compensating transaction. Unlike the trip, software can retry automatically and must cope with hearing the same confirmation twice.'
      },
      problem: 'A customer orders one pair of headphones for <b>$40</b>. It is order number 42. The shop\'s Order service does three things in a row: it saves the order, asks Payment to charge the card, then asks Inventory to reserve the item.<br><br>Payment charges $40 and saves that in its own database. Then Inventory answers <b>"out of stock"</b>. Or the Order service crashes before it even asks.<br><br>The result: the customer paid $40 for an order that will never ship. Payment\'s database says "charged". Inventory\'s database says "nothing reserved". The order row says "pending". <b>No single database knows that anything is wrong</b>, so nothing fixes it. If the customer clicks Buy again, they may be charged a second time.<br><br>The question this page answers is: <b>how do you keep several services correct for one action when you cannot put them in one transaction?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Call each service in a row',
          text: 'The Order service calls Payment, then Inventory, then Shipping over HTTP, one after another, and writes "confirmed" at the end. It reads like normal code. <b>This works until</b> one call fails after an earlier one has already saved its change, or the Order service crashes between two calls.',
          scene: {
            nodes: [
              { id: 'o', label: 'Order svc', sub: 'calls in a row', kind: 'service', at: [210, 0] },
              { id: 'p', label: 'Payment', sub: 'charge card', kind: 'service', at: [70, 110] },
              { id: 'i', label: 'Inventory', sub: 'reserve item', kind: 'service', at: [210, 110] },
              { id: 's', label: 'Shipping', sub: 'book courier', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 'o', to: 'p' }, { from: 'o', to: 'i' }, { from: 'o', to: 's' }],
            flow: ['o>p', 'o>i', 'o>s'],
            badges: { o: ['sync chain', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Step 2 fails after step 1 was saved',
          text: 'Payment saved the $40 charge in its own database. Then Inventory is out of stock, or the Order service crashes before calling it. <b>This is the problem:</b> there is no rollback across services, so the customer is <b>charged with no order</b>, no database knows it, and a retry might charge them twice.',
          scene: {
            nodes: [
              { id: 'o', label: 'Order svc', sub: 'crashed', kind: 'service', at: [210, 0] },
              { id: 'p', label: 'Payment', sub: 'charged $40', kind: 'service', at: [70, 110] },
              { id: 'i', label: 'Inventory', sub: 'out of stock', kind: 'service', at: [210, 110] },
              { id: 's', label: 'Shipping', sub: 'never called', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 'o', to: 'p' }, { from: 'o', to: 'i' }, { from: 'o', to: 's', dashed: true }],
            flow: ['o>p', 'o>i'],
            err: ['i', 'o'], warn: ['p'],
            badges: { p: ['money taken', 'warn'], i: ['✖', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Local saves + events + undo actions',
          text: 'Each service saves its own step and publishes an event through an <b>outbox</b>, so the event survives a crash. When Inventory says no, the saga runs the <b>compensation</b> (the undo action) for every step already done, in reverse: refund the payment, cancel the order. <b>This is the fix because</b> every order now ends either fully done or fully undone, even after a crash. It is not instant: the customer sees "pending" for a moment. <b>Choose otherwise</b> when all the data sits in one database: then one normal transaction is simpler and stronger.',
          scene: {
            nodes: [
              { id: 'o', label: 'Order svc', sub: 'PENDING → CANCELLED', kind: 'service', at: [210, 0] },
              { id: 'b', label: 'Event broker', sub: 'outbox → Kafka', kind: 'queue', at: [210, 110] },
              { id: 'p', label: 'Payment', sub: 'refund issued', kind: 'service', at: [70, 220] },
              { id: 'i', label: 'Inventory', sub: 'out of stock', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'o', to: 'b', bidi: true }, { from: 'b', to: 'p', bidi: true }, { from: 'b', to: 'i', bidi: true }],
            flow: ['o>b', 'b>p', 'b>i', 'i>b', 'b>p', 'b>o'],
            ok: ['p', 'o'], warn: ['i'],
            badges: { p: ['refunded', 'ok'], o: ['consistent', 'ok'] }
          }
        }
      ],
      usedBy: ['Uber (Cadence workflow engine)', 'Netflix (Conductor orchestrator)', 'Temporal (fork of Cadence)', 'AWS Step Functions saga samples', 'Debezium outbox event router', 'Camunda BPMN compensation events'],
      whenToUse: [
        'One business action spans <b>several services that each own their data</b>',
        'The action can be undone by a <b>business-level counter-action</b> (refund, release, cancel)',
        'Users can tolerate <b>seconds of "pending"</b> before the final result'
      ],
      whenNot: [
        'All the data lives in one database: just use a <b>local ACID transaction</b>',
        'Steps cannot be compensated and must be invisible until done (e.g. a ledger transfer between two accounts): keep them in <b>one service</b> (see <a href="consistency-models.html">consistency models</a>)',
        'Your service boundaries are wrong and every action needs four services: <a href="ddd.html">redraw the bounded contexts</a> first'
      ],
      glossary: [
        { term: 'Local transaction', def: 'A normal all-or-nothing database transaction inside one service and one database (DB).' },
        { term: 'ACID', def: 'The four promises of a database transaction: Atomicity (all or nothing), Consistency (rules stay true), Isolation (others do not see half-finished work), Durability (saved data stays saved).' },
        { term: 'Event vs command vs query', def: 'An event says something happened (past tense, many listeners); a command asks one receiver to do something; a query asks for data and changes nothing.' },
        { term: 'Message broker', def: 'A server, such as Apache Kafka, that stores messages and delivers them to the services that subscribed. Sender and receiver never talk directly.' },
        { term: 'Saga', def: 'A sequence of local transactions where each step has a compensating transaction that undoes its business effect if a later step fails.' },
        { term: 'Compensating transaction', def: 'A new, forward action that cancels the business effect of an earlier saved step, such as a refund. It does not erase history: both the charge and the refund stay on record.' },
        { term: 'Pivot transaction', def: 'The go/no-go step of a saga: once it is saved, the saga must run to the end. Steps before it can be undone; steps after it are retried until they succeed.' },
        { term: 'Semantic lock', def: 'A status such as PENDING written on a record to tell other requests "a saga is still working on this; wait or refuse".' },
        { term: 'Two-phase commit (2PC) and XA', def: 'A protocol where a coordinator first asks every database "can you commit?" and then tells all of them to commit. XA (eXtended Architecture) is the standard interface for it. Each database holds its locks until the coordinator decides.' },
        { term: 'Dual write', def: 'Saving to the database and sending to the broker as two separate steps. A crash between them leaves one done and the other not.' },
        { term: 'Transactional outbox', def: 'Writing the event to an outbox table in the same database transaction as the business change, then publishing it from there.' },
        { term: 'Change data capture (CDC)', def: 'A tool (such as Debezium) that reads the database\'s own change log and turns every saved row into a message.' },
        { term: 'Write-ahead log (WAL)', def: 'The file where a database records every change before applying it. CDC tools read it.' },
        { term: 'At-least-once delivery', def: 'The broker guarantees a message arrives, but it may arrive more than once, for example after a receiver restarts.' },
        { term: 'Idempotent consumer', def: 'A receiver that records which message ids it has processed so a redelivered message has no extra effect.' },
        { term: 'Inbox (processed-messages table)', def: 'The table an idempotent consumer uses to remember handled message ids.' },
        { term: 'Choreography vs orchestration', def: 'Services react to each other\'s events, or a central coordinator tells each service what to do next.' },
        { term: 'Business rejection vs transient failure', def: 'A business rejection is a real "no" (card declined, out of stock): retrying will not change it. A transient failure is a short technical fault (timeout, restart): retrying usually works.' },
        { term: 'Poison message', def: 'A message that fails every time it is processed, for example because its data is malformed.' },
        { term: 'Dead-letter queue (DLQ)', def: 'A side queue for messages that keep failing (poison messages) so they stop blocking the ones behind them.' },
        { term: 'BPMN', def: 'Business Process Model and Notation: a standard way to draw a business process as a diagram that a workflow engine can run.' },
        { term: 'Payment service provider (PSP)', def: 'The outside company that actually charges the card.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Local transactions only</b>: each service commits to its own database; no cross-service locks',
        '<b>Every step has a compensation</b> (an undo action), or is the pivot, or comes after the pivot and can be retried until it succeeds',
        '<b>The data change and its event are saved together</b>: use an outbox or change data capture (CDC), never "commit, then send"',
        '<b>Idempotent handlers</b>: at-least-once delivery means every message may arrive twice',
        '<b>Order per entity</b>: all events for one order use the same key, so the broker keeps them in one partition (one ordered lane) and they are processed in sequence',
        '<b>Countermeasures for missing isolation</b>: semantic locks, commutative updates (updates that give the same result in any order), re-reading values before overwriting'
      ],
      nonFunctional: [
        'No lost events: an outbox row is published in under 1 s for 99% of events (written <b>outbox lag p99 &lt; 1 s</b>; p99 is the 99th percentile) (<em>example target</em>)',
        'Zero double effects from duplicates (charges, emails) under redelivery tests',
        'Every saga ends in a final state (done or compensated) within a deadline, e.g. 15 min',
        'Stuck or failed sagas visible on one dashboard, alert on age &gt; deadline',
        'The dead-letter queue (DLQ) alerts when it holds more than 0 messages and is drained or replayed within a working day',
        'Event schemas backward compatible; breaking changes go to a new event type or version'
      ],
      outOfScope: [
        '<b>Dual write</b>: commit to the database, then publish to Kafka from the same code path',
        '<b>Two-phase commit (2PC/XA) across microservices</b>: it blocks, and it ties the availability of all participants together',
        '<b>Event soup</b>: dozens of choreographed events nobody can trace end to end',
        '<b>Passive-aggressive events</b>: an "event" that is really a command the sender expects someone to obey',
        '<b>Compensation as rollback</b>: assuming you can erase an email or a shipped parcel'
      ]
    },

    calculator: {
      intro: 'This models how often an order saga fails and how much undo work that creates. A saga has several <b>steps</b>, one per service. Each attempt at a step can fail. Some failures are <b>transient</b> (a timeout): they are retried and usually pass. Others are <b>business rejections</b> (card declined, out of stock): retrying cannot help, so the saga must undo the earlier steps. Watch <b>Failed sagas per day</b>: that is how many orders need compensations. Try this: raise <b>Retries</b> from 0 to 3 and see failures drop sharply. Then raise the <b>share of business rejections</b> and see that retries stop helping.',
      inputs: [
        { id: 'steps', label: 'Steps in the saga (services touched)', help: 'How many services must each save something for one order. More steps mean more chances to fail.', min: 2, max: 10, value: 4 },
        { id: 'fail', label: 'Chance one attempt at a step fails', help: 'Out of 100 attempts at one step, how many fail for any reason. Lower is better.', min: 0.1, max: 20, value: 2, step: 0.1, unit: '%', log: true },
        { id: 'perm', label: 'Share of failures that are a real "no" (cannot be retried)', help: 'Business rejections such as card declined or out of stock. The rest are short technical faults that a retry can fix.', min: 0, max: 100, value: 25, unit: '%' },
        { id: 'retries', label: 'Retries per step after a technical fault', help: 'How many extra attempts a step gets after a timeout or restart. More retries hide more technical faults but add load and delay.', min: 0, max: 8, value: 3 },
        { id: 'lat', label: 'Time one step takes (service work)', help: 'How long one service needs to do its part, without waiting or retries.', min: 5, max: 2000, value: 80, unit: 'ms', log: true },
        { id: 'orders', label: 'Sagas started per day', help: 'How many orders (sagas) begin each day.', min: 1000, max: 50000000, value: 1000000, log: true, fmt: 'num' }
      ],
      outputs: [
        { label: 'Chance a saga finishes with no undo', help: 'Share of orders where every step succeeds. Higher is better.', fmt: 'pct', f: (v) => saga(v).ok },
        { label: 'Failed sagas per day (each must be undone)', help: 'Orders where some step failed for good. Each one needs compensations. Lower is better.', fmt: 'raw', f: (v) => per(saga(v).failed * v.orders) + ' / day' },
        { label: 'Undo actions (compensations) per day', help: 'Total refunds, releases and cancels the system must run. A saga that fails at step 3 needs 2 of them. Lower is better.', fmt: 'raw', f: (v) => per(saga(v).comp * v.orders) + ' / day' },
        { label: 'Time for a whole order: no failures · with average retries', help: 'First number: every step works first time. Second number: the average once retry waits are added. Lower is better.', fmt: 'raw', f: (v) => {
          const x = saga(v), hop = 15, back = 200;
          const happy = x.n * (v.lat + hop);
          let extra = 0; for (let k = 1; k <= Math.round(v.retries); k++) extra += Math.pow(x.s.b, k) * (v.lat + hop + back * Math.pow(2, k - 1));
          return Math.round(happy) + ' ms · ' + Math.round(happy + x.n * extra) + ' ms';
        } },
        { label: 'Messages per order: orchestration · choreography', help: 'How many messages cross the broker for one order. A coordinator (orchestration) sends a command and gets a reply per step, so it needs about twice as many. Fewer is cheaper.', fmt: 'raw', f: (v) => { const n = Math.round(v.steps), a = step(v).attempts; return Math.round(2 * n * a * 10) / 10 + ' · ' + Math.round((n + 1) * a * 10) / 10; } },
        { label: 'Retry attempts per day (extra load on services)', help: 'Extra calls the services must handle because of retries. Lower is better.', fmt: 'raw', f: (v) => per((step(v).attempts - 1) * Math.round(v.steps) * v.orders) + ' / day' }
      ],
      note: '<b>How the numbers are worked out.</b> Each failure is assumed to be independent of the others. A technical fault is retried; a business rejection (card declined, out of stock) ends the step at once. A saga that fails at step <i>i</i> runs <i>i − 1</i> undo actions, because the failed step itself saved nothing. The time adds 15 ms per step for the trip through the outbox and the broker, and each retry waits twice as long as the one before, starting at 200 ms (this is called exponential backoff). Both figures are <em>estimates</em>. With orchestration each step costs a command and a reply; with choreography each step costs one event, plus the first one. <b>What to notice:</b> retries hide almost all technical faults, but a business rejection cannot be retried away. <b>That is why compensations exist.</b>'
    },

    api: [
      { m: 'EVENT', p: 'OrderCreated v1 (CloudEvents envelope)', d: 'An event message in the CloudEvents format (a common set of header fields for events). <code>specversion</code>, <code>id</code> (used to detect duplicates), <code>source</code>, <code>type</code> = <code>com.shop.order.created.v1</code>, <code>subject</code> = order id (also the partition key, so events for one order stay in order), <code>time</code>, <code>data</code>. Past tense, never changed after sending, owned by the Order team.' },
      { m: 'EVENT', p: 'ReserveStock (command message)', d: 'A command: it tells <b>one receiver</b> to do something. Fields: <code>orderId</code>, <code>sku</code>, <code>qty</code>, <code>replyTo</code>, <code>sagaId</code>. Inventory answers <code>StockReserved</code> or <code>StockRejected</code>.' },
      { m: 'YAML', p: 'asyncapi.yaml (AsyncAPI 3.0)', d: 'A file that lists every topic (channel), who sends and receives on it, and the shape of each message, with owners. It generates docs and contract tests. It does for events what OpenAPI does for HTTP APIs.' },
      { m: 'ADR', p: 'ADR-047: Checkout saga orchestrated in Temporal', d: 'An architecture decision record (ADR): a short note of a decision and its reasons. This one lists the steps in order, the <b>pivot</b> (payment capture), each compensation, the semantic lock states, timeouts, what goes to a human queue, and why not choreography or two-phase commit.' },
      { m: 'POLICY', p: 'Schema evolution rules', d: 'How a message format may change. Add optional fields only; never rename or change a type; consumers ignore unknown fields; a breaking change becomes a new <code>type</code> ending in <code>.v2</code>, and both are published during migration. A schema registry (a service that stores message formats) enforces this with its <code>BACKWARD</code> compatibility check.' },
      { m: 'SLO', p: 'Saga health', d: 'A service level objective (SLO) is a measurable target you promise to keep. Outbox lag p99 &lt; 1 s; 99.9% of sagas reach a final state within 15 min; dead-letter queue empty at end of day; compensation failure rate tracked separately.' }
    ],

    dataModel: [
      { name: 'outbox', store: 'Postgres (same DB as orders)', fields: [['id', 'uuid', 'pk'], ['aggregate_type', 'text'], ['aggregate_id', 'text', 'idx'], ['type', 'text'], ['payload', 'jsonb'], ['created_at', 'timestamptz']], note: 'Inserted in the same transaction as the order row. Debezium\'s outbox event router reads it from the WAL: <code>aggregate_type</code> picks the topic, <code>aggregate_id</code> becomes the Kafka key.' },
      { name: 'processed_messages (inbox)', store: 'Postgres (each consumer\'s DB)', fields: [['consumer', 'text', 'pk'], ['message_id', 'uuid', 'pk'], ['processed_at', 'timestamptz', 'idx']], note: 'Insert-on-conflict-do-nothing in the same transaction as the side effect. If the insert affects 0 rows, the message is a duplicate: skip it. Purge after the broker\'s max redelivery window.' },
      { name: 'saga_instance', store: 'Postgres or workflow engine', fields: [['saga_id', 'uuid', 'pk'], ['order_id', 'uuid', 'idx'], ['state', 'STARTED|PAYMENT_OK|STOCK_OK|DONE|COMPENSATING|COMPENSATED|FAILED'], ['step', 'smallint'], ['deadline', 'timestamptz', 'idx'], ['version', 'int']], note: 'Only for a hand-rolled orchestrator. Temporal or Step Functions keep this history for you.' },
      { name: 'orders', store: 'Postgres', fields: [['id', 'uuid', 'pk'], ['status', 'PENDING|APPROVED|REJECTED|CANCELLED'], ['customer_id', 'uuid', 'idx'], ['total', 'numeric(12,2)'], ['version', 'int']], note: '<code>PENDING</code> is a <b>semantic lock</b>: other actions (cancel, edit) check it and wait or refuse until the saga ends.' }
    ],

    architecture: {
      title: 'Order saga: outbox, broker, orchestrator, idempotent consumers',
      nodes: [
        { id: 'client', label: 'Client', sub: 'POST /orders', kind: 'client', wide: [90, 110], tall: [70, 0], tip: 'Gets 202 Accepted and an order id with status PENDING, then polls or receives a push when the saga ends.' },
        { id: 'order', label: 'Order service', sub: 'starts the saga', kind: 'service', wide: [280, 110], tall: [210, 0], tip: 'Writes the order as PENDING and the OrderCreated event to the outbox in one local transaction.' },
        { id: 'orch', label: 'Saga orchestrator', sub: 'Temporal · Step Fns', kind: 'compute', wide: [490, 0], tall: [350, 0], tip: 'In orchestration, a durable workflow sends each command, waits for the reply, and runs compensations in reverse on failure. In choreography this box does not exist.' },
        { id: 'odb', label: 'Orders DB', sub: 'orders + outbox', kind: 'store', wide: [280, 230], tall: [210, 105], tip: 'The business row and the outbox row commit together, so an event exists if and only if the change happened.' },
        { id: 'relay', label: 'Outbox relay', sub: 'Debezium CDC', kind: 'compute', wide: [280, 340], tall: [70, 210], tip: 'Tails the WAL (or polls the outbox) and publishes rows to Kafka. May publish a row twice after a crash, so consumers must be idempotent.' },
        { id: 'broker', label: 'Kafka', sub: 'topic per aggregate', kind: 'queue', wide: [490, 230], tall: [210, 210], tip: 'Events keyed by order id go to the same partition, so they stay in order for that order. Delivery is at-least-once.' },
        { id: 'dlq', label: 'Dead-letter topic', sub: 'poison messages', kind: 'queue', wide: [490, 340], tall: [350, 210], tip: 'After N failed attempts a message is parked here with the error, so the partition keeps moving. Alert on depth; fix and replay.' },
        { id: 'pay', label: 'Payment', sub: 'charge · refund', kind: 'service', wide: [700, 110], tall: [70, 315], tip: 'Charges the card. Compensation: refund. In the animations it runs before Inventory, so an out-of-stock answer needs a refund. The better order (used in the code sample) reserves stock first and makes the payment capture the pivot: once it succeeds, later steps are retried until they succeed.' },
        { id: 'inv', label: 'Inventory', sub: 'reserve · release', kind: 'service', wide: [700, 230], tall: [210, 315], tip: 'Reserves stock. Compensation: release the reservation. Business rejection: out of stock.' },
        { id: 'ship', label: 'Shipping', sub: 'book · cancel', kind: 'service', wide: [700, 340], tall: [350, 315], tip: 'Books a courier. After the pivot, so it is retried rather than compensated.' },
        { id: 'inbox', label: 'Processed msgs', sub: 'per-consumer inbox', kind: 'store', wide: [900, 230], tall: [210, 420], tip: 'Each consumer records message ids it handled, in the same transaction as its effect, so duplicates are skipped.' }
      ],
      edges: [
        { from: 'client', to: 'order' },
        { from: 'order', to: 'odb' },
        { from: 'odb', to: 'relay' },
        { from: 'relay', to: 'broker' },
        { from: 'order', to: 'orch', dashed: true },
        { from: 'orch', to: 'broker', bidi: true, bend: 0.25 },
        { from: 'broker', to: 'pay', bidi: true },
        { from: 'broker', to: 'inv', bidi: true },
        { from: 'broker', to: 'ship', bidi: true },
        { from: 'broker', to: 'dlq', dashed: true },
        { from: 'pay', to: 'inbox', dashed: true },
        { from: 'inv', to: 'inbox', dashed: true },
        { from: 'ship', to: 'inbox', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'happy', title: 'Everything works: services react to events (choreography)', tone: 'ok',
        steps: [
          { text: 'A customer orders headphones for $40. The Order service saves the order with status <b>PENDING</b> ("not finished yet") and, in the <b>same</b> database transaction, saves an <code>OrderCreated</code> row in its <b>outbox</b> table. The customer gets the answer <b>202 Accepted</b>: "we have your order and are working on it".', status: 'correct', flow: ['client>order', 'order>odb'], badges: { order: 'PENDING' } },
          { text: 'The <b>relay</b> is a small program that reads new outbox rows from the database\'s change log (the write-ahead log, WAL) and publishes them to Kafka, the message broker. It uses the order id as the message key. Kafka keeps all messages with the same key in one ordered lane (a partition), so events for order 42 arrive in the order they happened.', status: 'correct', flow: ['odb>relay', 'relay>broker'], badges: { broker: 'key = order-42' } },
          { text: 'Payment receives <code>OrderCreated</code> and charges the card. It notes the message id in its <b>inbox</b> table, so it will recognise a repeat. Then it publishes <code>PaymentCaptured</code> through its own outbox.', status: 'correct', flow: ['broker>pay', 'pay>inbox', 'pay>broker'], ok: ['pay'], badges: { pay: ['captured', 'ok'] } },
          { text: 'Inventory reacts to <code>PaymentCaptured</code> and reserves the item. Shipping reacts to <code>StockReserved</code> and books a courier. No service calls another one directly. Each only listens for events. This style is called <b>choreography</b>.', flow: ['broker>inv', 'inv>broker', 'broker>ship', 'ship>broker'], ok: ['inv', 'ship'] },
          { text: 'The Order service receives <code>ShipmentBooked</code> and changes the order to <b>APPROVED</b>. The PENDING marker is gone, so other requests may now edit or cancel the order normally.', status: 'correct', flow: ['broker>order'], ok: ['order'], badges: { order: ['APPROVED', 'ok'] }, tone: 'ok' },
          { text: '<b>The result is right:</b> four databases changed, with no lock across services and no lost message. <b>Choose choreography</b> when the flow has only 2 to 4 steps and few teams own it. Its weak point: the full flow is written down nowhere, so with many steps it becomes hard to follow. Then choose an orchestrator (next scenario).', status: 'choose', nodes: ['broker', 'order'], badges: { broker: ['2–4 steps: fine', 'info'] } }
        ]
      },
      {
        id: 'compensate', title: 'Out of stock: undoing the earlier steps', tone: 'err',
        steps: [
          { text: 'The same order, but this time one coordinator drives it. It is called an <b>orchestrator</b>: a program that sends each service a command, waits for the reply and remembers how far the saga has got. It sends <code>CapturePayment</code>. Payment charges $40 and replies "done".', status: 'correct', flow: ['order>orch', 'orch>broker', 'broker>pay', 'pay>broker', 'broker>orch'], ok: ['pay'], badges: { orch: 'step 1 ✓' } },
          { text: 'It sends <code>ReserveStock</code>. Inventory answers <code>StockRejected</code>: out of stock. This is a <b>business rejection</b>, a real "no". Retrying will not make stock appear. The customer has now paid $40 for something the shop cannot send.', status: 'problem', flow: ['orch>broker', 'broker>inv', 'inv>broker', 'broker>orch'], err: ['inv'], badges: { inv: ['out of stock', 'err'] }, tone: 'err' },
          { text: 'The orchestrator goes back through the finished steps <b>in reverse order</b> and sends each one its undo command. Here that is <code>RefundPayment</code>. A refund is a new transaction, not an erase: the customer\'s statement shows a charge and then a refund.', status: 'fix', flow: ['orch>broker', 'broker>pay'], warn: ['pay'], badges: { pay: ['refund', 'warn'], orch: 'compensating' }, tone: 'warn' },
          { text: 'The undo action must be safe to repeat (<b>idempotent</b>). If the refund call times out, the orchestrator sends it again until it succeeds, and Payment must not refund twice. An undo that can never succeed (the provider rejects the refund) goes to a queue for a person to handle.', status: 'correct', flow: ['pay>inbox', 'pay>broker', 'broker>orch'], ok: ['pay'], badges: { pay: ['refunded', 'ok'] } },
          { text: 'Last, the order becomes <b>REJECTED</b> and the customer is told. Every service agrees again. It took a few seconds, and during that time the order was visibly PENDING. This is called <b>eventual consistency</b>.', status: 'correct', flow: ['orch>order', 'order>odb'], ok: ['order'], badges: { order: ['REJECTED', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the right behaviour</b> for a business "no": undo, do not retry. <b>A better step order</b> is to reserve stock first and charge second. Then "out of stock" stops the saga before any money moves, and no refund is needed. <b>Choose an orchestrator</b> when the flow is long, changes often, or you must be able to see where every order is.', status: 'choose', nodes: ['orch', 'inv', 'pay'], badges: { orch: ['likely "no" first', 'info'] } }
        ]
      },
      {
        id: 'dualwrite', title: 'Save, then send: the lost event (dual write)', tone: 'err',
        steps: [
          { text: 'Here there is no outbox. The Order service saves the order in its database and <b>then</b> calls <code>kafkaTemplate.send()</code> to publish the event. These are two separate systems with no shared transaction. This is called a <b>dual write</b>.', status: 'problem', flow: ['client>order', 'order>odb'], hidden: ['relay'], badges: { order: 'commit, then send' } },
          { text: 'The service is stopped between the two steps, for example by a deploy or because it ran out of memory. The order row exists. The event was never sent. Payment never hears about the order, so it stays <b>PENDING forever</b>.', status: 'wrong', nodes: ['order', 'broker'], hidden: ['relay'], err: ['order'], badges: { broker: ['no event', 'err'] }, tone: 'err' },
          { text: 'Swapping the two steps is just as bad. Send first, then the database save fails: Payment charges the card for an order that does not exist.', status: 'wrong', nodes: ['broker', 'pay'], hidden: ['relay'], warn: ['pay'], badges: { pay: ['ghost order', 'warn'] }, tone: 'warn' },
          { text: 'The fix: write the event as a row in the <b>outbox table, in the same transaction</b> as the order. The database saves both rows or neither. The relay publishes the row afterwards, and after a crash it simply continues where it stopped.', status: 'fix', flow: ['order>odb', 'odb>relay', 'relay>broker'], ok: ['odb', 'relay'], badges: { odb: ['atomic', 'ok'] }, tone: 'ok' },
          { text: '<b>Never use a dual write</b> for an event that other services depend on. <b>Always use an outbox.</b> Choose a relay that polls the table when volume is low (simplest), and one that reads the change log (change data capture, CDC) when you need lower delay or less database load. One cost remains: the relay may publish a row twice, so receivers must be idempotent (next scenario).', status: 'choose', nodes: ['odb', 'relay'], ok: ['odb', 'relay'], badges: { relay: ['always outbox', 'ok'] } }
        ]
      },
      {
        id: 'dupe', title: 'The same message arrives twice', tone: 'warn',
        steps: [
          { text: 'Payment handles <code>OrderCreated</code> and charges the card. Then it crashes before it tells Kafka "I am done with this message". (That note is called committing the <b>offset</b>, its position in the stream.)', status: 'problem', flow: ['broker>pay'], warn: ['pay'], badges: { pay: 'charged, offset not committed' } },
          { text: 'After the restart Kafka delivers the same message again, because it never heard that it was handled. This is normal and is called <b>at-least-once delivery</b>. A broker cannot promise "exactly once" for work that also touches a database or an outside system.', status: 'tradeoff', flow: ['broker>pay'], warn: ['pay'], badges: { pay: ['same msg again', 'warn'] }, tone: 'warn' },
          { text: 'With no protection, Payment charges <b>twice</b>: $80 instead of $40. That is wrong. The fix is the <b>inbox</b>: Payment inserts <code>(consumer, message_id)</code> in the same transaction as the charge record. On the repeat, the insert finds the id already there, so Payment skips the message.', status: 'fix', flow: ['pay>inbox'], ok: ['pay', 'inbox'], badges: { inbox: ['duplicate → skip', 'ok'] }, tone: 'ok' },
          { text: 'Calls to outside systems need the same protection. Payment passes the message id to the payment service provider (PSP), the company that charges the card, as an <b>idempotency key</b>. If Payment retries after a timeout, the provider sees the same key and does not charge again.', status: 'fix', nodes: ['pay'], badges: { pay: ['Idempotency-Key', 'info'] } },
          { text: '<b>Every receiver must be idempotent. This is not optional.</b> Choose an inbox table for effects that add up or cannot be repeated (charges, emails, counters). Choose natural idempotency (for example "set status = PAID", which gives the same result twice) when the operation allows it, because it needs no extra table.', status: 'choose', nodes: ['pay', 'inbox'], ok: ['inbox'], badges: { inbox: ['always dedupe', 'ok'] } }
        ]
      },
      {
        id: 'poison', title: 'Busy day: one bad message blocks the rest', tone: 'warn',
        steps: [
          { text: 'A sale day brings 20 times the normal orders. Messages are spread over many partitions by order id, so many copies of each service can work in parallel while each single order still sees its events in order.', status: 'correct', flow: ['relay>broker', ['broker>pay', 'broker>inv']], hot: ['broker'], badges: { broker: ['20× traffic', 'warn'] } },
          { text: 'One event has a malformed address. Shipping throws an error on it every time. A message that always fails is called a <b>poison message</b>. Kafka keeps delivering it again, and every order behind it in that partition <b>waits</b>.', status: 'problem', flow: ['broker>ship'], err: ['ship'], badges: { ship: ['poison msg', 'err'] }, tone: 'err' },
          { text: 'After 5 attempts, with a growing wait between them, Shipping moves the message to a side topic called the <b>dead-letter queue (DLQ)</b>, together with the error. It then marks the message as handled and moves on. The other orders flow again.', status: 'fix', flow: ['broker>dlq'], warn: ['dlq'], badges: { dlq: ['1 parked', 'warn'] }, tone: 'warn' },
          { text: 'The saga for that one order is now stuck, so the orchestrator\'s <b>deadline</b> fires and raises an alert. A person fixes the address and replays the message from the dead-letter queue. Every other order kept moving.', status: 'correct', flow: ['dlq>broker', 'broker>ship'], ok: ['ship'], badges: { ship: ['replayed', 'ok'] }, tone: 'ok' },
          { text: '<b>Use both tools, each for its own kind of failure.</b> Retries with a dead-letter queue are right for technical faults and bad messages. They are <b>wrong on their own</b> for a business "no", because nothing undoes the earlier steps: that needs compensations. Always alert when the dead-letter queue is not empty, or parked orders are forgotten.', status: 'choose', nodes: ['dlq', 'orch'], badges: { dlq: ['alert if > 0', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'First ask: <b>does all the data live in one database?</b> If yes, use one normal transaction and stop here. A saga is only for an action that spans services with separate databases.', status: 'choose', nodes: ['order', 'odb'], ok: ['odb'], badges: { odb: ['one database: plain transaction', 'info'] } },
          { text: '<b>Who drives the steps?</b> Choose <b>choreography</b> (services react to events) for 2 to 4 steps owned by few teams. Choose <b>orchestration</b> (one coordinator) when the flow is long, has deadlines, changes often, or support staff must see where each order is.', status: 'choose', nodes: ['orch', 'broker'], ok: ['orch'], badges: { orch: ['long flows', 'ok'], broker: ['short flows', 'info'] } },
          { text: '<b>How do events leave a service?</b> Always through an <b>outbox</b>. Start with a relay that polls the table. Move to change data capture (CDC) when delay or database load matters.', status: 'correct', flow: ['order>odb', 'odb>relay', 'relay>broker'], ok: ['odb', 'relay'], badges: { relay: ['outbox', 'ok'] }, tone: 'ok' },
          { text: '<b>How do you handle failure?</b> Retry technical faults first. Park messages that always fail in the dead-letter queue. On a business "no", or when the deadline passes, run the compensations in reverse. Put the step most likely to say no early, and the step that cannot be undone (the pivot) late.', status: 'correct', nodes: ['dlq', 'pay', 'inv', 'inbox'], ok: ['inbox'], badges: { dlq: ['technical faults', 'info'], inv: ['likely "no": early', 'info'] }, tone: 'ok' },
          { text: '<b>Never:</b> a dual write (save, then send); a receiver that is not idempotent; two-phase commit across microservices; or a saga with no compensations. The first two lose or repeat effects, the third stops everything when one service is down, and the last leaves orders half done.', status: 'wrong', nodes: ['order', 'pay'], err: ['order'], badges: { order: ['no dual write', 'err'], pay: ['no double charge', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are designing the order saga for a shop: Order, Payment, Inventory and Shipping. Each row is one real design decision. Pick one option per row, then read the diagram, the meters and the verdict below. On every meter a <b>longer, greener bar is better</b>. The values are <em>illustrative</em> judgements for a 4-step saga at about 100 orders per second, not measurements.',
      meterHelp: {
        'Consistency risk': 'How likely it is that an effect is lost or happens twice (a missing event, a double charge, an order left half done). A longer bar means lower risk, which is better.',
        'Coupling': 'How much the services depend on each other being up and on knowing about each other. A longer bar means looser coupling, which is better.',
        'Observability': 'How easily you can answer "where is order 42 and why is it stuck?". A longer bar means easier, which is better.',
        'Latency': 'How long one order takes from start to finish. A longer bar means faster, which is better.',
        'Availability under failure': 'Whether orders can still be accepted and finished later when one service is down. A longer bar is better.',
        'Build & run complexity': 'How much there is to build and operate. A longer bar means simpler, which is better.'
      },
      controls: [
        { id: 'coord', label: 'Who drives the steps', hint: 'How each service learns that it is its turn.', type: 'seg', value: 'orch', options: [
          { v: 'choreo', l: 'Choreography (events)', hint: 'Each service reacts to the previous service\'s event. No central part and loose coupling, but the whole flow is written down nowhere, so it is hard to trace.' },
          { v: 'orch', l: 'Orchestration (workflow)', hint: 'One coordinator sends a command to each service and keeps the saga\'s state. Easy to see and change; the coordinator must know every step.' },
          { v: 'tpc', l: 'Two-phase commit (2PC / XA)', hint: 'Lock all databases and commit them together. Strongest guarantee on paper, but everything waits when one participant or the coordinator is down.' }] },
        { id: 'pub', label: 'How an event leaves a service', hint: 'How the data change and its message are kept together.', type: 'seg', value: 'cdc', options: [
          { v: 'dual', l: 'Dual write (save, then send)', hint: 'Save to the database, then send to the broker as a second step. Fastest and simplest, but a crash between the two loses the event.' },
          { v: 'outbox', l: 'Outbox, polled', hint: 'Save the event as a row in the same transaction. A job queries the table every so often and publishes new rows. Safe and simple; adds the polling wait and some database load.' },
          { v: 'cdc', l: 'Outbox, read from the change log (CDC)', hint: 'Same outbox row, but a change data capture (CDC) tool such as Debezium reads it from the database log. Safe and low delay; one more tool to run.' }] },
        { id: 'idem', label: 'How receivers handle a repeated message', hint: 'Brokers can deliver the same message twice. This is what the receiver does about it.', type: 'seg', value: 'inbox', options: [
          { v: 'none', l: 'Nothing', hint: 'Handle every delivery as new. No extra work, but a redelivery repeats the effect, such as a second charge.' },
          { v: 'inbox', l: 'Table of handled message ids (inbox)', hint: 'Record each message id in the same transaction as the effect and skip ids already seen. Works for any effect; costs one extra table and insert.' },
          { v: 'natural', l: 'Operations that are safe to repeat', hint: 'Use writes that give the same result twice, such as "set status = PAID" or insert-or-update by key. Cheapest, but counters and outside calls usually cannot be written this way.' }] },
        { id: 'fail', label: 'What happens when a step fails', hint: 'The plan for technical faults and for a business "no".', type: 'seg', value: 'both', options: [
          { v: 'dlq', l: 'Retry, then dead-letter queue (DLQ)', hint: 'Try again a few times, then park the message in the dead-letter queue. Good for technical faults; does nothing to undo earlier steps after a business "no".' },
          { v: 'comp', l: 'Undo at once (compensate only)', hint: 'Run the undo actions on the first failure. Handles a business "no", but also refunds orders that a single retry would have saved.' },
          { v: 'both', l: 'Retry first, then undo', hint: 'Retry technical faults; run the undo actions on a business "no" or when the deadline passes. The most to build, and the correct behaviour.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const C = s.coord, P = s.pub, I = s.idem, F = s.fail, tpc = C === 'tpc';
        let cons = tpc ? 0.9 : 0.75;
        cons += { dual: -0.4, outbox: 0, cdc: 0.05 }[P] * (tpc ? 0.3 : 1);
        cons += { none: -0.3, inbox: 0.1, natural: 0.05 }[I];
        if (!tpc) cons += { dlq: -0.25, comp: -0.05, both: 0.1 }[F];
        const coup = { choreo: [0.75, 'low: services only know events'], orch: [0.6, 'medium: orchestrator knows every step'], tpc: [0.12, 'very high: all must be up and lock together'] }[C];
        let obs = { choreo: 0.3, orch: 0.88, tpc: 0.55 }[C] + (F === 'dlq' ? -0.08 : 0);
        let lat = { choreo: 0.7, orch: 0.62, tpc: 0.3 }[C] + { dual: 0.05, outbox: -0.12, cdc: -0.03 }[P];
        const latV = tpc ? '2 round trips + locks held' : P === 'outbox' ? '+ polling wait per step' : P === 'cdc' ? '+ ~10–100 ms per step' : 'fastest, but loses events';
        let avail = tpc ? 0.2 : 0.8 + (C === 'orch' ? -0.05 : 0) + (P === 'dual' ? 0 : 0.05);
        let cx = { choreo: 0.55, orch: 0.65, tpc: 0.4 }[C] + { dual: 0.15, outbox: 0, cdc: -0.12 }[P] + { none: 0.1, inbox: -0.05, natural: 0 }[I] + { dlq: 0.05, comp: -0.05, both: -0.1 }[F];
        const metrics = [
          { k: 'Consistency risk', v: cons >= 0.8 ? 'low: no lost or double effects' : cons >= 0.55 ? 'medium: gaps to cover' : 'high: lost or duplicated effects', s: clamp(cons) },
          { k: 'Coupling', v: coup[1], s: coup[0] },
          { k: 'Observability', v: obs >= 0.8 ? 'one history per saga' : obs >= 0.5 ? 'coordinator logs only' : 'must join traces from every service', s: clamp(obs) },
          { k: 'Latency', v: latV, s: clamp(lat) },
          { k: 'Availability under failure', v: tpc ? 'blocked if any participant or coordinator is down' : 'steps queue and resume', s: clamp(avail) },
          { k: 'Build & run complexity', v: cx >= 0.55 ? 'moderate' : cx >= 0.3 ? 'significant' : 'high', s: clamp(cx), hint: 'shorter bar = harder' }
        ];
        const notes = [];
        if (tpc) notes.push('Two-phase commit is a <b>blocking</b> protocol: a participant that voted yes holds its locks until the coordinator says commit or abort. Kafka, most NoSQL stores and HTTP APIs do not take part in XA at all.');
        if (C === 'choreo') notes.push('Choreography is simple for 2–4 steps. Beyond that the flow exists only in people\'s heads; that is the problem orchestrators such as Netflix Conductor were built to solve.');
        if (C === 'orch') notes.push('A durable workflow engine (Temporal, Step Functions, Camunda) saves each step, so the saga survives crashes and you can ask where every order is.');
        if (P === 'dual') notes.push('A crash between the database commit and the publish <b>loses the event</b>. Retrying the publish can still fail, and nothing notices the gap.');
        if (P === 'outbox') notes.push('Polling is easy to start with, but it adds the polling wait to every step and puts query load on the main database.');
        if (P === 'cdc') notes.push('Reading the change log (Debezium) publishes in commit order with little delay, but the relay can still send a row twice: receivers must be idempotent.');
        if (I === 'none') notes.push('At-least-once delivery plus handlers that are not idempotent = <b>double charges</b> after any receiver restart.');
        if (I === 'natural') notes.push('Natural idempotency (insert-or-update by order id, "set status = X") is the cheapest when the effect allows it; counters and outside calls usually do not.');
        if (F === 'dlq' && !tpc) notes.push('Retry plus a dead-letter queue handles technical faults and poison messages, but a <b>business rejection</b> (out of stock) leaves earlier steps saved: money taken, nothing shipped.');
        if (F === 'comp' && !tpc) notes.push('Undoing on the first timeout refunds orders that would have succeeded a second later. Retry technical faults first.');
        let verdict;
        if (tpc) verdict = '❌ <b>Bad for microservices.</b> Two-phase commit is correct on paper, but it locks every participant and stops all orders when one service is down. It is fine inside one database. <b>To fix it:</b> choose choreography or orchestration.';
        else if (P === 'dual' || I === 'none') verdict = '❌ <b>Bad for any real traffic: effects will be lost or repeated.</b> ' + (P === 'dual' ? 'A crash between save and send loses the event, so orders stay pending forever. ' : '') + (I === 'none' ? 'A redelivered message charges the card twice. ' : '') + '<b>To fix it:</b> ' + (P === 'dual' ? 'publish through an outbox' : '') + (P === 'dual' && I === 'none' ? ' and ' : '') + (I === 'none' ? 'make receivers idempotent (inbox table or repeat-safe operations)' : '') + '.';
        else if (F === 'dlq') verdict = '⚠ <b>Incomplete: fine for technical faults, wrong for a business "no".</b> When Inventory says out of stock, the charge stays and nothing ships. <b>To fix it:</b> choose "Retry first, then undo", and give every step before the pivot an undo action.';
        else if (C === 'orch' && F === 'both') verdict = '✅ <b>Good for business-critical flows such as checkout.</b> Events cannot be lost, repeats are harmless, technical faults are retried, a business "no" is undone in reverse, and one place shows every saga. The cost: a workflow engine to run, and seconds of "pending" for the customer.';
        else if (C === 'choreo' && F === 'both') verdict = '👍 <b>Good for a short flow (2 to 4 steps) owned by few teams.</b> Safe and loosely coupled. The weak point is tracing a stuck order. <b>As the flow grows:</b> add tracing, then move to orchestration.';
        else verdict = '👍 <b>Workable, with one gap.</b> Undoing on the first failure refunds orders that a retry would have saved. <b>To improve it:</b> choose "Retry first, then undo". Then check the shortest meter: it shows where the next incident will come from.';
        const hide = [];
        if (C !== 'orch') hide.push('orch');
        if (P === 'dual') hide.push('relay');
        if (I === 'none') hide.push('inbox');
        if (F === 'comp') hide.push('dlq');
        const flow = ['client>order', 'order>odb'];
        if (P !== 'dual') flow.push('odb>relay', 'relay>broker');
        if (C === 'orch') flow.push('order>orch', 'orch>broker');
        flow.push('broker>pay', 'broker>inv', 'broker>ship');
        if (I !== 'none') flow.push(['pay>inbox', 'inv>inbox']);
        const labels = {
          relay: { label: 'Outbox relay', sub: P === 'cdc' ? 'Debezium CDC' : 'polling publisher' },
          broker: tpc ? { label: 'XA coordinator', sub: 'prepare → commit' } : { label: 'Kafka', sub: 'topic per aggregate' },
          inbox: { label: I === 'natural' ? 'Upsert by key' : 'Processed msgs', sub: I === 'natural' ? 'naturally idempotent' : 'per-consumer inbox' }
        };
        const badges = {};
        if (P === 'dual') badges.order = ['commit + send', 'err'];
        if (tpc) badges.broker = ['locks held', 'err'];
        if (I === 'none') badges.pay = ['double charge?', 'err'];
        if (C === 'orch') badges.orch = ['durable history', 'ok'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: (P === 'dual' ? ['order'] : []).concat(tpc ? ['broker'] : []),
          warn: I === 'none' ? ['pay'] : [],
          ok: !tpc && P !== 'dual' && I !== 'none' ? ['odb'] : [],
          hot: C === 'choreo' ? ['broker'] : []
        };
      }
    },

    widget: {
      title: 'Order saga lab: fail a step, lose an event, deliver twice',
      caption: 'Four services handle one $40 order: Order → Payment → Inventory → Shipping. The bar they all connect to is the message broker (or the coordinator, in the orchestration view). Try this order. <b>1.</b> Press <b>Run saga</b> with no failure: every step turns green. <b>2.</b> Set <b>Fail</b> to "at Inventory" and run again: watch the undo actions (compensations) travel back in reverse and the charge get refunded. That is the correct result. <b>3.</b> Choose <b>Save, then send</b> and turn on <b>Crash after save</b>: the event is lost and the order is stuck, which is wrong. Switch back to <b>Outbox</b> and the same crash does no harm. <b>4.</b> Turn on <b>Deliver twice</b> and turn <b>Skip repeats</b> off: the customer is charged $80. Turn it on again to see the repeat skipped. The log under the picture says after every run whether the result is right or wrong, and what fixes it.'
    },

    realWorld: {
      intro: 'The idea is older than microservices: a 1987 database paper. What changed is that each service now owns a database, so the saga became the default way to span them.',
      timeline: [
        { when: '1987', who: 'Garcia-Molina & Salem', title: 'Sagas (ACM SIGMOD)', text: 'Defined a <b>saga</b> as a long-lived transaction written as a sequence of transactions T1…Tn, each with a compensating transaction Ci, so that the system guarantees either T1…Tn or T1…Tj, Cj…C1. The aim was to avoid holding locks for a long time; sagas give up isolation to get there.', src: 0 },
        { when: '2007', who: 'Pat Helland', title: 'Life beyond Distributed Transactions', text: 'A CIDR position paper arguing that systems which scale almost-infinitely cannot rely on distributed transactions, and that applications must instead manage uncertainty between <b>entities</b> with messages and business-level workflows.', src: 1 },
        { when: '2016', who: 'Netflix', title: 'Conductor open-sourced', text: 'Netflix released Conductor, a JSON-DSL microservices orchestrator InfoQ reported it had run in production for about a year. It is an early example of choosing a central <b>orchestrator</b> over peer-to-peer choreography for long business flows.', src: 2 },
        { when: '2017', who: 'Martin Fowler', title: 'What do you mean by "Event-Driven"?', text: 'After a Thoughtworks workshop, Fowler separated four patterns that all get called event-driven: <b>event notification</b>, <b>event-carried state transfer</b>, <b>event sourcing</b> and <b>CQRS</b>. Each has different coupling and failure trade-offs.', src: 3 },
        { when: '2017 → 2019', who: 'Uber → Temporal', title: 'Cadence, then Temporal', text: 'Maxim Fateev and Samar Abbas built <b>Cadence</b> at Uber (open-sourced 2017) to run durable workflows; they founded Temporal in 2019 to continue it as a fork. Its Java SDK ships a <code>Saga</code> helper that records compensations and runs them in reverse.', src: 4 },
        { when: '2018 →', who: 'Chris Richardson', title: 'microservices.io saga & outbox patterns', text: 'Catalogued saga coordination (choreography vs orchestration), the <b>transactional outbox</b> (with polling publisher or log tailing) and the countermeasures for lack of isolation: <b>semantic lock</b>, commutative updates, pessimistic view, reread value, version file, by value.', src: 5 },
        { when: '2019 · 2024', who: 'CNCF', title: 'CloudEvents 1.0, graduated 2024', text: 'CloudEvents, a common envelope for event metadata (<code>id</code>, <code>source</code>, <code>type</code>, <code>time</code>…), reached 1.0 in October 2019 and became a CNCF Graduated project in January 2024.', src: 8 },
        { when: '2023', who: 'AsyncAPI Initiative', title: 'AsyncAPI 3.0', text: 'The OpenAPI-style spec for message-driven APIs released 3.0 in December 2023, separating operations from channels and adding request-reply.', src: 9 },
        { when: 'today', who: 'Debezium · AWS · Camunda', title: 'Off-the-shelf building blocks', text: 'Debezium\'s <b>outbox event router</b> turns outbox rows into Kafka events keyed by aggregate id. AWS publishes a Step Functions saga sample with compensating Lambdas; Camunda models compensation as BPMN compensation events.', src: 7 }
      ],
      lessons: [
        'A saga is <b>ACD without I</b>: design for other requests seeing half-finished state.',
        'Never <b>dual write</b>: outbox or CDC so state change and event are atomic.',
        'Assume <b>at-least-once</b>: every consumer and every compensation must be idempotent.',
        'Put the <b>pivot</b> late and make everything after it retriable.',
        'Choreography for a few steps; an <b>orchestrator</b> once the flow needs to be seen and changed.'
      ],
      sources: [
        { title: 'Sagas (SIGMOD 1987)', url: 'https://bibtex.github.io/SIGMOD-1987-Garcia-MolinaS.html', pub: 'Hector Garcia-Molina, Kenneth Salem, ACM SIGMOD 1987' },
        { title: 'Life beyond Distributed Transactions: an Apostate\'s Opinion', url: 'https://ics.uci.edu/~cs223/papers/cidr07p15', pub: 'Pat Helland, CIDR 2007' },
        { title: 'Netflix open sources microservices orchestration engine (Conductor)', url: 'https://www.infoq.com/news/2016/12/netflix-conductor', pub: 'InfoQ, December 2016' },
        { title: 'What do you mean by "Event-Driven"?', url: 'https://www.martinfowler.com/articles/201701-event-driven.html', pub: 'Martin Fowler, February 2017' },
        { title: 'Building resilient Workflows: from Azure to Cadence to Temporal', url: 'https://temporal.io/blog/building-resilient-workflows-from-azure-to-cadence-to-temporal', pub: 'Temporal blog' },
        { title: 'Pattern: Saga', url: 'https://microservices.io/patterns/data/saga', pub: 'Chris Richardson, microservices.io' },
        { title: 'Pattern: Transactional outbox', url: 'https://microservices.io/patterns/data/transactional-outbox', pub: 'Chris Richardson, microservices.io' },
        { title: 'Outbox Event Router', url: 'https://debezium.io/documentation/reference/2.4/transformations/outbox-event-router.html', pub: 'Debezium documentation' },
        { title: 'CNCF announces the graduation of CloudEvents', url: 'https://cncf.io/announcements/2024/01/25/cloud-native-computing-foundation-announces-the-graduation-of-cloudevents', pub: 'CNCF, January 2024' },
        { title: 'AsyncAPI 3.0.0 Release Notes', url: 'https://www.asyncapi.com/blog/release-notes-3.0.0', pub: 'AsyncAPI Initiative, 2023' },
        { title: 'Conducting Better Business with Uber\'s Open Source Orchestration Tool, Cadence', url: 'https://www.uber.com/blog/open-source-orchestration-tool-cadence-overview', pub: 'Uber Engineering, 2019' },
        { title: 'Saga Pattern (Temporal design patterns)', url: 'https://docs.temporal.io/design-patterns/saga-pattern', pub: 'Temporal documentation' },
        { title: 'Implement the serverless saga pattern by using AWS Step Functions', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/patterns/implement-the-serverless-saga-pattern-by-using-aws-step-functions', pub: 'AWS Prescriptive Guidance' },
        { title: 'Saga orchestration and choreography patterns', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/saga.html', pub: 'AWS Prescriptive Guidance' },
        { title: 'BPMN and microservices orchestration, part 2: graphical models', url: 'https://camunda.com/blog/2018/08/bpmn-microservices-orchestration-part-2-graphical-models/', pub: 'Camunda blog, 2018' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Who drives the steps', '<b>Choreography</b>: services react to each other\'s events. There is no central part.', '<b>Orchestration</b>: one workflow sends commands and keeps the saga\'s state.', 'Choreography for 2 to 4 steps owned by few teams. Orchestration when the flow is long, changes often or must be easy to see.'],
        ['Keeping services consistent', '<b>Saga</b>: local saves plus undo actions. Services agree after a few seconds (eventual consistency).', '<b>Two-phase commit (2PC / XA)</b>: all or nothing and hidden from others, but everyone waits if one part is down.', 'Two-phase commit only inside one database cluster, or one vendor that supports it. Sagas between services.'],
        ['How events are published', '<b>Polled outbox</b>: a job reads the outbox table. Simple, and works on any SQL database.', '<b>Outbox read by change data capture (CDC)</b>, for example Debezium: low delay, keeps commit order, no polling load.', 'Start with polling at low volume. Move to change data capture when delay or database load matters.'],
        ['What an event carries', '<b>Event notification</b>: a small event. The receiver calls back for the data.', '<b>Event-carried state transfer</b>: the event holds the data receivers need.', 'Notification when the data is sensitive or large. State transfer to cut call-backs and the need for the sender to be up.'],
        ['Handling repeated messages', '<b>Inbox table</b>: a table of handled message ids. Works for any effect.', '<b>Naturally repeat-safe operations</b>: insert-or-update, conditional updates, idempotency keys.', 'Repeat-safe operations when the operation allows it. An inbox for counters, emails and other side effects.'],
        ['When a step fails', '<b>Retry, then dead-letter queue (DLQ)</b>: for short technical faults and messages that always fail.', '<b>Compensate</b> (run undo actions): for a business "no" before the pivot.', 'Use both. Retry with growing waits first. Compensate on a business "no" or when the deadline passes.']
      ]
    },
    failures: [
      { f: 'Event lost by a dual write (save, then send)', detect: 'Orders stay PENDING. A reconciliation job finds order rows with no matching event.', fix: 'Use a transactional outbox (polled or read by change data capture). Add a sweeper job that alerts on orders PENDING longer than the saga deadline.' },
      { f: 'Effect repeated because a message was delivered twice', detect: 'Duplicate charges or emails after a receiver restarts or Kafka moves partitions between receivers (a rebalance).', fix: 'Write to an inbox table in the same transaction as the effect. Send idempotency keys on calls to outside systems. Test by replaying a topic.' },
      { f: 'A message that always fails (poison message) blocks a partition', detect: 'Consumer lag (messages waiting to be read) grows on one partition only. The same message position (offset) fails again and again.', fix: 'Retry a limited number of times with growing waits. Then move the message to the dead-letter queue (DLQ) with its error. Alert when the queue is not empty, and have a tool to replay it.' },
      { f: 'An undo action fails or is impossible', detect: 'Sagas stay in COMPENSATING. The payment service provider (PSP) rejects refunds.', fix: 'Make undo actions safe to retry and safe to repeat. Send ones that fail for good to a queue for a person. Move steps that cannot be undone after the pivot.' },
      { f: 'Other requests see half-finished data (no isolation)', detect: 'A cancel or edit hits an order in the middle of its saga. Stock is oversold between reserve and release.', fix: 'Semantic locks (PENDING states), updates that work in any order, re-reading values before the pivot, and version checks.' },
      { f: 'Events arrive in the wrong order', detect: 'OrderCancelled is processed before OrderCreated, and the order\'s state flips back.', fix: 'Use the order id as the partition key. Put a version number in each event and ignore older ones. Do not process one key in parallel.' },
      { f: 'A message format change breaks receivers', detect: 'Receivers fail to read (deserialise) messages after a sender deploys.', fix: 'Run a schema registry with the BACKWARD compatibility check in continuous integration (CI). Only add fields. Use a new versioned event type for breaking changes.' }
    ],

    interview: [
      { q: 'What is the difference between an event, a command and a query?', a: '<p>An <b>event</b> states a fact in the past tense (<code>OrderPlaced</code>); the sender does not know or care who listens, and there can be many listeners. A <b>command</b> asks one specific receiver to do something (<code>ReserveStock</code>) and can be rejected. A <b>query</b> asks for data and has no side effects.</p><p>A common smell is the "passive-aggressive event": an event the sender actually needs a specific service to act on. That is a command and should be modelled as one.</p>', lvl: 'core' },
      { q: 'Fowler lists several meanings of "event-driven". What are they and why does it matter?', a: '<ul><li><b>Event notification</b>: a small event says something changed; consumers call back for details. Low coupling, but the overall flow is hard to see.</li><li><b>Event-carried state transfer</b>: the event carries the data, so consumers keep a local copy and need no callback. Better availability, but data is duplicated and eventually consistent.</li><li><b>Event sourcing</b>: the event log is the source of truth; state is rebuilt by replaying it.</li><li><b>Command query responsibility segregation (CQRS)</b>: separate models for writes and reads, often fed by events.</li></ul><p>They matter because "we are going event-driven" can mean any of these, with very different costs.</p>', lvl: 'core' },
      { q: 'What is a saga, and who defined it?', a: '<p>Hector Garcia-Molina and Kenneth Salem defined it in a paper at ACM SIGMOD in <b>1987</b>. A saga is a long-lived transaction split into a sequence of smaller transactions T1…Tn. Each one has a <b>compensating transaction</b> Ci that undoes it. The system guarantees one of two outcomes: all of T1…Tn run, or T1…Tj run and then Cj…C1 undo them in reverse.</p><p>In microservices each Ti is a local transaction in one service. A common mistake is to treat compensation as a rollback. It is a <b>new business action</b> (refund, release), and other requests can see the in-between states.</p>', fu: 'Which of the four ACID properties (atomicity, consistency, isolation, durability) does a saga give up?', lvl: 'core' },
      { q: 'Why not use two-phase commit across the services?', a: '<ul><li>Two-phase commit (2PC) is <b>blocking</b>. After voting yes, a participant holds its locks until the coordinator decides. If the coordinator dies, everyone waits.</li><li>Availability multiplies: every participant must be up for any transaction to commit.</li><li>Most of the stack cannot take part in XA (eXtended Architecture, the standard 2PC interface) at all: Kafka, many NoSQL (non-relational) stores, and outside HTTP APIs such as a payment provider.</li><li>Locks held across services cut throughput, and they tie teams\' deploys together.</li></ul><p>Keep ACID transactions (all-or-nothing, isolated database transactions) inside one service. Use sagas between services.</p>', lvl: 'core' },
      { q: 'Choreography or orchestration: how do you choose?', a: '<p><b>Choreography</b>: each service listens for events and emits its own. There is no single point of control and coupling is low, so it suits 2 to 4 steps. The downsides: the flow is written down nowhere, services start to depend on each other in circles, and debugging means stitching traces together.</p><p><b>Orchestration</b>: a coordinator (Temporal, Step Functions, Camunda) sends commands and keeps the saga\'s state. The flow is explicit, easy to test and easy to watch. The cost is one component that knows every step. I default to orchestration for anything business-critical with more than a few steps or with deadlines, and choreography for loose fan-out such as "notify analytics".</p>', lvl: 'core' },
      { q: 'Explain the transactional outbox. What problem does it solve and what does it not solve?', a: '<p>Problem: the <b>dual write</b>. Committing to the database and publishing to Kafka touch two systems. A crash between them loses events, or sends events for changes that never happened.</p><p>Fix: insert the event into an <code>outbox</code> table <b>in the same local transaction</b> as the business change. A relay publishes it afterwards. The relay either polls the table or tails the database log with Debezium (change data capture, CDC).</p><p>It does <b>not</b> give exactly-once delivery: the relay can publish a row twice after a crash. Consumers still need to be idempotent. The inbox pattern is the mirror image on the consumer side.</p><p>This page covers writing the outbox row. How the rows reach Kafka (a relay or Debezium\'s outbox router, replication slots and their risks) is covered in <a href="cdc-pipelines.html">Change Data Capture</a>.</p>', fu: 'Polling relay vs change data capture (CDC) relay: what are the trade-offs?', lvl: 'core' },
      { q: 'How do you make a consumer idempotent?', a: '<ul><li><b>Natural idempotency</b>: upsert by key, conditional update (<code>WHERE status = \'PENDING\'</code>), "set" rather than "add".</li><li><b>Inbox / processed-messages table</b>: insert <code>(consumer, message_id)</code> with ON CONFLICT DO NOTHING, in the same transaction as the effect. If 0 rows were inserted, the message is a duplicate.</li><li><b>Idempotency keys</b> for side effects in outside systems. For example, pass the message id to the payment service provider (PSP).</li></ul><p>The id must stay the same across redeliveries. Use the event id set by the sender, not the broker offset (the message\'s position in the stream).</p>', lvl: 'deep' },
      { q: 'Sagas lack isolation. What anomalies happen and how do you counter them?', a: '<p>Without isolation you get three anomalies. <b>Lost updates</b>: one saga overwrites another\'s change. <b>Dirty reads</b>: another saga sees a reservation that will later be undone. <b>Fuzzy reads</b>: two reads in one saga see different values.</p><p>Countermeasures (catalogued by Richardson, after Lars Frank\'s work): <b>semantic lock</b> (a <code>PENDING</code> flag that other requests respect); <b>commutative updates</b> (debit and credit that give the same result in any order); <b>pessimistic view</b> (reorder steps to reduce risk); <b>reread value</b> before overwriting; <b>version file</b> (record operations so they can be reordered); and <b>by value</b> (pick the mechanism by business risk).</p>', lvl: 'deep' },
      { q: 'What is the pivot transaction and how does it shape step order?', a: '<p>Richardson splits saga steps into <b>compensatable</b> transactions (before the pivot, can be undone), the <b>pivot</b> (the go/no-go point), and <b>retriable</b> transactions (after the pivot, guaranteed to succeed eventually).</p><p>Design rule: put steps that are likely to be rejected and easy to undo <b>first</b> (validate, reserve stock), the irreversible or costly one as the pivot (capture payment), and only steps that cannot fail for business reasons after it (send email, book shipping with retries).</p>', lvl: 'deep' },
      { q: 'How do you keep events in order, and what do you do with a poison message?', a: '<p>Kafka orders messages <b>within a partition</b>. Key events by aggregate id (order id), so all events for one order are processed in sequence; carry a version so a consumer can ignore stale events.</p><p>A <b>poison message</b> fails every time and blocks its partition. Retry a limited number of times with growing waits (backoff). Then publish it to a <b>dead-letter topic</b> with the error and the original headers, commit the offset and continue. Alert on the depth of the dead-letter queue (DLQ) and have a tool to replay it. Note the trade-off: dead-lettering one event can break ordering for that key, so the saga deadline must catch it.</p>', lvl: 'deep' },
      { q: 'How do you evolve event schemas without breaking consumers?', a: '<ul><li>Use a schema registry (a service that stores message formats: Avro, Protobuf or JSON Schema) with a compatibility mode, usually <b>BACKWARD</b>, checked in continuous integration (CI).</li><li>Add optional fields only. Receivers must ignore fields they do not know (the tolerant reader rule).</li><li>A breaking change gets a new event type or version (<code>order.created.v2</code>). Publish both during the migration, and retire v1 when no receiver reads it.</li><li>Standardise the envelope with <b>CloudEvents</b> and document topics with <b>AsyncAPI</b>.</li></ul>', lvl: 'core' },
      { q: 'Your teams built a choreographed checkout with 9 services and nobody can explain a stuck order. How do you lead the change?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: checkout spanned 9 services via events; about 40 orders a day ended stuck and support needed two engineers to trace each. <b>Task</b>: make the flow visible and recoverable without a big rewrite. <b>Action</b>: mapped the real flow in an event-storming workshop with every team. Wrote an architecture decision record (ADR) proposing one orchestrated workflow (Temporal) for the core payment, stock and shipping saga, while keeping fan-out notifications choreographed. Added an outbox and an inbox to the three services that did dual writes. Introduced a saga deadline alert and a replay tool for the dead-letter queue (DLQ). Migrated behind a feature flag, one region at a time. <b>Result</b>: stuck orders dropped to a few per week, each with a full history in the workflow UI, and mean time to resolve went from hours to minutes.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Spring Boot: order + outbox row in one @Transactional', lang: 'java',
        code: `// Spring Boot 3.3+, Java 21, Spring Data JPA, Postgres 15+
// CREATE TABLE outbox (id uuid PRIMARY KEY, aggregate_type text NOT NULL,
//   aggregate_id text NOT NULL, type text NOT NULL, payload jsonb NOT NULL,
//   created_at timestamptz NOT NULL DEFAULT now());
@Entity @Table(name = "outbox")
public class OutboxEvent {
  @Id UUID id;
  String aggregateType, aggregateId, type;
  @JdbcTypeCode(SqlTypes.JSON) String payload;
  Instant createdAt;
  protected OutboxEvent() {}
  OutboxEvent(String aggType, String aggId, String type, String payload) {
    this.id = UUID.randomUUID(); this.aggregateType = aggType; this.aggregateId = aggId;
    this.type = type; this.payload = payload; this.createdAt = Instant.now();
  }
}

public record OrderCreated(UUID orderId, UUID customerId, BigDecimal total) {}

@Service
public class OrderService {
  private final OrderRepository orders;
  private final OutboxRepository outbox;   // JpaRepository<OutboxEvent, UUID>
  private final ObjectMapper json;
  public OrderService(OrderRepository o, OutboxRepository ob, ObjectMapper j) {
    this.orders = o; this.outbox = ob; this.json = j;
  }

  @Transactional   // one local transaction: both rows commit, or neither does
  public UUID placeOrder(PlaceOrder cmd) throws JsonProcessingException {
    Order order = orders.save(Order.pending(cmd.customerId(), cmd.total()));
    var event = new OrderCreated(order.getId(), cmd.customerId(), cmd.total());
    outbox.save(new OutboxEvent("order", order.getId().toString(),
        "com.shop.order.created.v1", json.writeValueAsString(event)));
    return order.getId();  // no kafkaTemplate.send() here: Debezium publishes the row
  }
}`,
        note: 'Debezium\'s <code>EventRouter</code> SMT reads the outbox from the WAL, routes by <code>aggregate_type</code> and uses <code>aggregate_id</code> as the Kafka key, so events for one order stay ordered. Delete old outbox rows on a schedule (or delete right after insert: CDC still sees the INSERT).'
      },
      {
        title: 'Spring Kafka: idempotent consumer with a processed_messages table', lang: 'java',
        code: `// CREATE TABLE processed_messages (consumer text, message_id uuid,
//   processed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (consumer, message_id));
@Component
public class PaymentConsumer {
  private static final String ME = "payment-service";
  private final JdbcClient jdbc;
  private final PaymentService payments;
  public PaymentConsumer(JdbcClient jdbc, PaymentService payments) {
    this.jdbc = jdbc; this.payments = payments;
  }

  @KafkaListener(topics = "outbox.event.order", groupId = "payment-service")
  @Transactional  // DB transaction; the offset is committed after the method returns
  public void on(@Payload OrderCreated evt, @Header("id") String messageId) {
    int inserted = jdbc.sql("""
        INSERT INTO processed_messages (consumer, message_id) VALUES (?, ?)
        ON CONFLICT DO NOTHING""")
        .params(ME, UUID.fromString(messageId)).update();
    if (inserted == 0) return;                      // duplicate delivery: already done

    // The PSP call uses messageId as its idempotency key, so a retry is safe too.
    payments.capture(evt.orderId(), evt.total(), messageId);
    // capture() writes the payment row + a PaymentCaptured outbox row in this txn.
  }
}

@Configuration
class KafkaErrorConfig {
  @Bean DefaultErrorHandler errorHandler(KafkaTemplate<Object, Object> template) {
    var recoverer = new DeadLetterPublishingRecoverer(template);   // -> <topic>-dlt
    var backoff = new ExponentialBackOffWithMaxRetries(4);
    backoff.setInitialInterval(500); backoff.setMultiplier(2.0);
    var handler = new DefaultErrorHandler(recoverer, backoff);
    handler.addNotRetryableExceptions(DeserializationException.class);  // poison: DLT now
    return handler;
  }
}`,
        note: 'Debezium puts the outbox row id in the <code>id</code> header by default, giving a stable dedupe key across redeliveries. If the external call succeeds but the DB transaction rolls back, the idempotency key at the PSP prevents a second charge on retry.'
      },
      {
        title: 'Temporal Java: orchestrated order saga with compensation', lang: 'java',
        code: `// io.temporal:temporal-sdk 1.2x, Java 21
@WorkflowInterface
public interface OrderSaga { @WorkflowMethod OrderResult run(OrderRequest req); }

public class OrderSagaImpl implements OrderSaga {
  private final OrderActivities acts = Workflow.newActivityStub(OrderActivities.class,
      ActivityOptions.newBuilder()
          .setStartToCloseTimeout(Duration.ofSeconds(30))
          .setRetryOptions(RetryOptions.newBuilder()
              .setMaximumAttempts(5)
              .setDoNotRetry(OutOfStockException.class.getName(),
                             CardDeclinedException.class.getName())
              .build())
          .build());
  // After the pivot: no business "no" is possible, so retry until it succeeds.
  private final OrderActivities afterPivot = Workflow.newActivityStub(OrderActivities.class,
      ActivityOptions.newBuilder()
          .setStartToCloseTimeout(Duration.ofSeconds(30))
          .setRetryOptions(RetryOptions.newBuilder().setMaximumAttempts(0).build()) // 0 = unlimited
          .build());

  @Override
  public OrderResult run(OrderRequest req) {
    Saga saga = new Saga(new Saga.Options.Builder().setParallelCompensation(false).build());
    try {
      // Register each compensation before its step; compensations must tolerate
      // being called for a step that never actually took effect.
      saga.addCompensation(acts::releaseStock, req.orderId());
      acts.reserveStock(req.orderId(), req.items());      // compensatable

      saga.addCompensation(acts::refundPayment, req.orderId());
      acts.capturePayment(req.orderId(), req.total());    // pivot
    } catch (ActivityFailure e) {
      Workflow.newDetachedCancellationScope(saga::compensate).run(); // reverse order
      acts.markRejected(req.orderId(), e.getCause().getMessage());
      return OrderResult.rejected(req.orderId());
    }
    afterPivot.bookShipment(req.orderId(), req.address()); // retriable, never compensated
    afterPivot.markApproved(req.orderId());
    return OrderResult.approved(req.orderId());
  }
}`,
        note: 'Temporal persists every step in the workflow history, so a worker crash resumes where it stopped and compensations run in reverse order of registration. Activities must still be idempotent: Temporal guarantees at-least-once activity execution. Steps after the pivot use a second stub with unlimited retries, so a shipping hiccup is retried rather than compensated.'
      }
    ],

    related: ['ddd', 'cdc-pipelines', 'data-architecture', 'consistency-models', 'api-design', 'sd:ecommerce-orders', 'sd:message-queue', 'sd:payment-gateway']
  });
})();
