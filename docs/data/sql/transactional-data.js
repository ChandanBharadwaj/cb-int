IA.register({
  track: 'sql',
  slug: 'transactional-data',
  title: 'Transactional vs analytical vs event data',
  tagline: 'One checkout creates three kinds of data. <b>Current state</b> must be correct right now (transactional, or OLTP). An <b>append-only record</b> logs what happened (events). <b>History</b> gets scanned and summed later (analytical, or OLAP).',
  tldr: {
    problem: 'A month-end revenue report run on the Postgres that takes payments slows checkout down. Updating past events in place destroys the audit trail. Each workload needs data in a different shape.',
    model: '<b>Online Transaction Processing (OLTP)</b>: many tiny reads and writes by key, inside ACID transactions, on the latest state. <b>Events</b>: facts that never change, appended in order. <b>Online Analytical Processing (OLAP)</b>: a few huge read queries that aggregate columns over history.',
    hook: '“Why not query production for the dashboard?” Because a 40-second scan competes with 2 ms checkouts for the same CPU, disk I/O and cache.',
    facts: [
      { v: 'ms vs s', l: 'typical OLTP query time vs analytical query time' },
      { v: 'UPDATE vs INSERT-only', l: 'OLTP overwrites current state. An event log only appends' },
      { v: 'row vs column', l: 'OLTP stores each row’s values together. Analytical engines often store each column together, so a scan reads less' }
    ]
  },
  intro: {
    what: 'Data has different <b>jobs</b>. Some records answer “what is true right now?” (stock left, account balance). Some answer “what happened, in order?” (an event log). Some answer “what are the trends?” (sales per month over two years).',
    analogy: { icon: '🏪', title: 'A shop', text: 'The till shows today’s balance and updates on every sale (transactional). The receipt roll records every sale and is never erased (events). The accountant’s yearly spreadsheet adds up all the receipts to spot trends (analytical).' },
    steps: [
      { t: 'Transactional: keep current state correct', d: 'Small writes inside a transaction. Either every write happens, or none does.', code: "BEGIN;\nUPDATE stock SET qty = qty - 1 WHERE sku = 'TEAPOT';\nINSERT INTO orders VALUES (77, 'Asha', 24.00);\nCOMMIT;" },
      { t: 'Events: record what happened', d: 'Only INSERT. Never UPDATE or DELETE a past event.', code: "INSERT INTO events (type, payload)\nVALUES ('OrderPlaced', '{\"id\":77}');" },
      { t: 'Analytical: summarize history', d: 'Read many rows, return a few numbers.', code: "SELECT date_trunc('month', ts), sum(amount)\nFROM sales GROUP BY 1;" },
      { t: 'Often different systems', d: 'Postgres for OLTP, Kafka for events, and a data warehouse (BigQuery, Snowflake, ClickHouse) for analytics. At small scale, Postgres can do all three.' }
    ],
    terms: [
      ['OLTP', 'Online Transaction Processing: the app’s day-to-day reads and writes.'],
      ['OLAP', 'Online Analytical Processing: reports and aggregates over history.'],
      ['ACID', 'Atomic, Consistent, Isolated, Durable: the four guarantees of a transaction.'],
      ['event', 'A record that something happened, with a timestamp. Nobody changes it afterwards.'],
      ['append-only', 'New data goes at the end. Old entries are never changed.'],
      ['ETL / ELT', 'Extract, Transform, Load (or Load, then Transform): copying data from OLTP and events into the analytical store.']
    ]
  },
  visual: {
    title: 'One checkout, three lanes',
    caption: 'Press Play to watch a checkout write OLTP rows, publish events and land in the warehouse. Switch to “payment fails” to see the rollback.'
  },
  playground: {
    setup: `
CREATE TABLE stock (sku text PRIMARY KEY, qty int NOT NULL CHECK (qty >= 0));
CREATE TABLE orders (id int PRIMARY KEY, customer text, amount numeric(10,2), ts timestamptz);
CREATE TABLE events (seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, type text NOT NULL,
  payload jsonb NOT NULL, ts timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION no_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'events are append-only'; END $$;
CREATE TRIGGER events_immutable BEFORE UPDATE OR DELETE ON events FOR EACH ROW EXECUTE FUNCTION no_change();
INSERT INTO stock VALUES ('TEAPOT', 1), ('MUG', 10);
INSERT INTO orders SELECT g, 'c' || (g % 7), (g % 50) + 5, '2026-01-01'::timestamptz + g * interval '7 hours' FROM generate_series(1, 500) g;
INSERT INTO events (type, payload) VALUES ('OrderPlaced','{"id":499}'),('OrderPlaced','{"id":500}');`,
    presets: [
      { label: 'OLTP checkout', sql: `BEGIN;\nUPDATE stock SET qty = qty - 1 WHERE sku = 'TEAPOT';\nINSERT INTO orders VALUES (501, 'Asha', 24.00, now());\nINSERT INTO events (type, payload) VALUES ('OrderPlaced', '{"id":501}');\nCOMMIT;\nSELECT * FROM stock ORDER BY sku;`, note: 'Three small writes, one atomic unit.' },
      { label: 'Rollback on failure', sql: `-- the block is one atomic unit: an error undoes all of it\nDO $$ BEGIN\n  UPDATE stock SET qty = qty - 1 WHERE sku = 'TEAPOT';   -- ok: 1 -> 0\n  INSERT INTO orders VALUES (502, 'Ben', 24.00, now());\n  UPDATE stock SET qty = qty - 1 WHERE sku = 'TEAPOT';   -- sold out: CHECK fails\nEXCEPTION WHEN check_violation THEN RAISE NOTICE 'rolled back';\nEND $$;\nSELECT (SELECT qty FROM stock WHERE sku = 'TEAPOT') AS teapot_qty,\n       (SELECT count(*) FROM orders WHERE id = 502) AS order_502;`, note: 'Stock is back to 1, and order 502 doesn’t exist. Postgres rolled back the first update and the insert too.' },
      { label: 'Events are immutable', sql: `UPDATE events SET type = 'OrderCancelled' WHERE seq = 1;`, note: 'A trigger blocks the update. To cancel an order, append a new event instead.' },
      { label: 'Append, then replay', sql: `INSERT INTO events (type, payload) VALUES ('OrderCancelled', '{"id":500}');\nSELECT seq, type, payload FROM events ORDER BY seq;`, note: 'To get current state, apply every event in order, oldest first.' },
      { label: 'OLAP aggregate', sql: `SELECT date_trunc('month', ts) AS month, count(*) AS orders, sum(amount) AS revenue\nFROM orders GROUP BY 1 ORDER BY 1;`, note: 'Reads every row, returns a handful.' },
      { label: 'Plans differ', sql: `EXPLAIN SELECT * FROM orders WHERE id = 42;\nEXPLAIN SELECT sum(amount) FROM orders;`, note: 'The first plan is an index lookup. The second is a full scan plus an aggregate.' }
    ]
  },
  gotchas: [
    { trap: 'Analytics on the primary', why: 'Long scans compete with checkout for disk I/O and CPU, and push hot pages out of the operating system’s file cache. They also hold back VACUUM: Postgres can’t remove old row versions that a running query may still need.', fix: 'Run reports on a read replica or a warehouse. Set a <code>statement_timeout</code> for reporting roles.' },
    { trap: 'Publishing events outside the transaction', code: `orderRepo.save(order);\nkafka.send("OrderPlaced", order);   // if COMMIT then fails, the event is already out`, why: 'The database write and the publish go to two separate systems. One can succeed while the other fails (the dual-write problem).', fix: 'Use the transactional outbox pattern. Insert the event row in the same transaction. A relay publishes it afterwards, by polling or by change data capture (CDC) with Debezium.' },
    { trap: '“Fixing” an event in place', why: 'Consumers already processed the old version. Replaying the log now gives different results from what actually happened.', fix: 'Append a correcting event (e.g. <code>OrderAmended</code>). Treat the log as immutable.' },
    { trap: 'Current-state tables lose history', why: '<code>UPDATE stock SET qty = 4</code> overwrites the 5. Nobody can later ask “what was stock on Tuesday?”.', fix: 'Keep history where you need it:<ul><li>an events table</li><li>an audit table filled by a trigger</li><li>a temporal design with <code>valid_from</code>/<code>valid_to</code> columns</li></ul>' },
    { trap: 'Events are not exactly-once', why: 'Relays and consumers retry after failures. So the same event can arrive twice.', fix: 'Give every event an id. Make consumers idempotent, meaning a repeat has no extra effect: <code>INSERT … ON CONFLICT DO NOTHING</code> on the event id.' }
  ],
  scenarios: [
    { title: 'Checkout p99 jumps to 3 s every Monday at 09:00',
      symptom: 'The 99th-percentile (p99) checkout latency spikes at the same time as the weekly finance report.',
      diagnose: `SELECT pid, now() - query_start AS runtime, left(query, 60)\nFROM pg_stat_activity WHERE state = 'active' ORDER BY runtime DESC;`,
      cause: 'A 12-minute analytical query on the primary saturates disk I/O. It also pushes the index pages checkout needs out of the operating system’s cache.',
      fix: 'Move reporting to a replica or the warehouse. Cap the reporting role’s query time.',
      fixCode: `ALTER ROLE reporting SET statement_timeout = '30s';` },
    { title: 'Warehouse shows orders that customers never received',
      symptom: 'Analytics counts 0.3% more orders than the orders table holds.',
      diagnose: `-- events with no matching committed order\nSELECT e.payload->>'id' FROM events e\nLEFT JOIN orders o ON o.id = (e.payload->>'id')::int\nWHERE e.type = 'OrderPlaced' AND o.id IS NULL;`,
      cause: 'The service sent to Kafka before COMMIT. Failed transactions still produced events.',
      fix: 'Use a transactional outbox. Write the event in the same transaction, and publish only committed rows.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'After this script (seed has TEAPOT qty 1), what is TEAPOT’s qty?', code: `DO $$ BEGIN\n  UPDATE stock SET qty = qty - 1 WHERE sku = 'TEAPOT';\n  UPDATE stock SET qty = qty - 1 WHERE sku = 'TEAPOT';\nEXCEPTION WHEN check_violation THEN NULL; END $$;\nSELECT qty FROM stock WHERE sku = 'TEAPOT';`, options: ['-1', '0', '1', 'error'], answer: 2, explain: 'The exception handler rolls back <b>everything</b> in the block, including the first update that succeeded. qty stays <b>1</b>.' },
    { kind: 'predict', q: 'What happens?', code: `DELETE FROM events WHERE seq = 2;`, options: ['1 row deleted', '0 rows deleted', 'error: events are append-only', 'error: FK violation'], answer: 2, explain: 'The BEFORE DELETE trigger raises an exception.' },
    { kind: 'predict', q: 'How many rows does the monthly report return? (500 orders, one every 7 hours from 1 Jan 2026)', code: `SELECT date_trunc('month', ts), count(*) FROM orders GROUP BY 1;`, options: ['3', '4', '5', '12'], answer: 2, explain: '500 × 7 h = 3500 h ≈ 146 days. That runs from January to late May: <b>5</b> months.' },
    { kind: 'concept', q: 'Which is the classic OLTP query?', options: ['SUM(amount) per month over 3 years', 'SELECT * FROM orders WHERE id = 42', 'COUNT(DISTINCT customer) per region', 'Rebuild balances from all events'], answer: 1, explain: 'OLTP means lookups of single rows by key, plus small writes.' },
    { kind: 'concept', q: 'Why use a transactional outbox?', options: ['to make Kafka faster', 'so an event is published if and only if the DB transaction commits', 'to avoid indexes', 'to compress events'], answer: 1, explain: 'It replaces two separate writes with one database write. A relay then publishes asynchronously.' }
  ],
  interview: [
    { q: 'Compare OLTP and OLAP workloads.', a: '<p>OLTP:</p><ul><li>many users, short transactions</li><li>reads and writes of single rows through an index</li><li>a normalized schema holding the latest state</li></ul><p>OLAP:</p><ul><li>few users running long read-only queries</li><li>full scans and aggregates over history</li><li>denormalized star schemas, often in columnar storage</li></ul>', lvl: 'core' },
    { q: 'What does ACID mean, concretely, in Postgres?', a: '<ul><li>Atomicity: a transaction commits or rolls back as a whole.</li><li>Consistency: constraints hold after every commit.</li><li>Isolation: each transaction reads from a snapshot (Multi-Version Concurrency Control, MVCC). The default level is Read Committed.</li><li>Durability: COMMIT returns only after the Write-Ahead Log (WAL) record is flushed to disk, with <code>synchronous_commit = on</code>.</li></ul>', lvl: 'core' },
    { q: 'What is event data and why is it append-only?', a: '<p>Event data records facts about things that happened (OrderPlaced). Since events never change, you get an audit trail. Consumers can replay the log, and caching and replication stay simple. A correction is a new event.</p>', lvl: 'core' },
    { q: 'Explain the dual-write problem and the outbox pattern.', a: '<p>If you write to the database and to a message broker separately, a partial failure leaves them inconsistent. The outbox stores events in a table, in the same transaction as the business data. A relay publishes committed rows and marks them sent. The relay is either a poller or change data capture (CDC) via logical decoding. Delivery is at-least-once, so consumers must be idempotent.</p>', lvl: 'deep' },
    { q: 'Why do columnar stores win for analytics?', a: '<ul><li>A query that reads 3 of 40 columns reads only those 3 from disk.</li><li>Values from one column compress well.</li><li>Vectorized execution processes values in batches.</li></ul><p>A row store reads whole rows.</p>', lvl: 'core' },
    { q: 'How can a long report on the primary hurt OLTP beyond CPU?', a: '<p>It holds an old snapshot. VACUUM can’t remove dead row versions (dead tuples) that this snapshot might still see, so tables and indexes bloat. On a hot-standby replica, recovery conflicts can cancel the query. Turning on <code>hot_standby_feedback</code> avoids the cancels, but moves the bloat to the primary.</p>', lvl: 'deep' },
    { q: 'Event sourcing vs storing current state: trade-offs?', a: '<p>Event sourcing gives full history and replay. The costs:</p><ul><li>Reads need projections: current state materialized from the events.</li><li>Changing the schema of past events is hard.</li><li>Queries over current state need a separate model.</li></ul><p>Many systems store current state and also emit events.</p>', lvl: 'deep' },
    { q: 'Can Postgres handle analytics?', a: '<p>At moderate volumes, yes. It has parallel query, Block Range Indexes (BRIN) for time-ordered data, partitioning and materialized views. At large scale, teams add a columnar warehouse or a columnar extension such as Citus columnar.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Transactional outbox in Spring', lang: 'java', code: `@Transactional
public void checkout(Cart cart) {
  Order o = orders.save(Order.from(cart));             // OLTP write
  stock.decrement(cart.sku(), 1);                      // same transaction
  outbox.save(new OutboxEvent("OrderPlaced", o.getId(), json(o)));  // event row, same TX
}   // commit: all three, or none

@Scheduled(fixedDelay = 500)
void relay() { outbox.findUnsent(100).forEach(e -> { kafka.send(e.topic(), e.payload()); e.markSent(); }); }`, note: 'Delivery is at-least-once, so consumers drop duplicates by event id.' }
  ]
});
