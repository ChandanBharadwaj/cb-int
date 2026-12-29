IA.register({
  track: 'sql',
  slug: 'polyglot-persistence',
  title: 'Polyglot persistence & migrations',
  tagline: 'Adding Redis, Elasticsearch or a warehouse is easy. Keeping it <b>in sync</b> is the real work. Writing to both stores from the app (dual writes) lets them drift apart. A <b>transactional outbox</b> or <b>Change Data Capture (CDC)</b>, plus consumers that tolerate repeats (<b>idempotent consumers</b>), keeps them agreeing. Leaving a store needs its own playbook.',
  tldr: {
    problem: 'Every extra store creates a consistency problem: two systems, and no transaction that covers both. Teams discover it months later, as “search shows the old price” or “the cache never updates”.',
    model: 'One store is the <b>source of truth</b>. The others are derived copies. Changes flow from the truth through a durable log: an outbox table, or the write-ahead log (WAL) read by CDC. The log delivers each change at least once, sometimes twice. Consumers apply changes <b>idempotently</b>: they skip event ids they have seen, or upsert only if the change is newer.',
    hook: '“Why not write to Postgres and then to Kafka?” Because a crash between the two loses the event forever, and nothing detects the loss.',
    facts: [
      { v: '0', l: 'atomic transactions span Postgres and Kafka, Redis or Elasticsearch. A dual write always has a window where a crash splits the stores.' },
      { v: '≥ 1', l: 'deliveries per event (at-least-once): that is what outbox and CDC guarantee. Consumers must handle duplicates.' },
      { v: '5', l: 'phases of a zero-downtime migration: dual-write, backfill, shadow reads, cutover, decommission' }
    ]
  },
  intro: {
    what: '<b>Polyglot persistence</b> means using more than one kind of database in one system: Postgres for orders, Redis as a cache, Elasticsearch for search, a warehouse for reports. Each is good at its job. But the same fact, say a product’s price, now lives in several places. You must keep those copies agreeing.',
    analogy: { icon: '📇', title: 'One address book, several copies', text: 'You keep your master address book at home, with copies in your car and at work. If you update the home copy and forget the others, a friend’s old address lingers. The safe method: write every change in a change log at home. Each copy replays the log and skips changes it already has.' },
    steps: [
      { t: 'Ask if you need it', d: 'A second store must earn its place with a measured need: search relevance, sub-millisecond cache reads, analytics kept off the primary. Each store adds syncing, backups, on-call duty and cost.' },
      { t: 'Pick one source of truth', d: 'Usually Postgres. The other stores are copies that can be rebuilt from it.' },
      { t: 'Publish changes durably', d: 'Write the change and an “event” row in the same transaction (the outbox). Or read changes from the database log (CDC).', code: "BEGIN;\nINSERT INTO orders VALUES (42, 'Ben', 80);\nINSERT INTO outbox (aggregate_id, event_type, payload)\n  VALUES (42, 'OrderPlaced', '{\"id\":42}');\nCOMMIT;" },
      { t: 'Apply changes safely', d: 'Consumers may see an event twice. They record which events they processed, or apply a change only if it is newer.' }
    ],
    widget: 'polyglot-persistence-intro',
    terms: [
      ['dual write', 'The application writes the same change to two systems, one after the other, with no shared transaction.'],
      ['transactional outbox', 'A table written in the same transaction as the business change. A separate process (the relay) publishes its rows later.'],
      ['CDC', 'Change Data Capture: streaming committed changes from the database log (Debezium, Postgres logical decoding).'],
      ['idempotent', 'Applying the same message twice has the same effect as applying it once.'],
      ['cache-aside', 'The app reads the cache first. On a miss, it reads the database and fills the cache.']
    ]
  },
  visual: {
    title: 'Keeping two stores in sync',
    caption: 'Choose a pattern and a failure, then press Play. With a <b>dual write</b>, the stores disagree after a crash. With an <b>outbox</b> or <b>CDC</b>, they end up agreeing, as long as the consumer is idempotent.'
  },
  extras: [
    { id: 'polyglot-persistence-cache', title: 'Cache-aside with Redis', label: 'Cache-aside', caption: 'Read and update to see cache hits, misses and invalidation. Then play the classic race that leaves an old value in the cache.' },
    { id: 'polyglot-persistence-migrate', title: 'Migrating off a database with zero downtime', label: 'Migration', caption: 'Dual-write → backfill → shadow reads → cutover → decommission. Every step has a way back.' }
  ],
  playground: {
    setup: `
CREATE TABLE orders (id bigint PRIMARY KEY, customer text NOT NULL, total numeric(10,2) NOT NULL,
  status text NOT NULL DEFAULT 'placed');
CREATE TABLE outbox (id bigserial PRIMARY KEY, aggregate_id bigint NOT NULL, event_type text NOT NULL,
  payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz);
CREATE INDEX outbox_unsent ON outbox (id) WHERE sent_at IS NULL;
CREATE TABLE processed_events (event_id bigint PRIMARY KEY, processed_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE search_doc (order_id bigint PRIMARY KEY, body text, version bigint NOT NULL);
BEGIN;
INSERT INTO orders VALUES (41, 'Asha', 120.00);
INSERT INTO outbox (aggregate_id, event_type, payload) VALUES (41, 'OrderPlaced', '{"id":41,"total":120}');
COMMIT;`,
    presets: [
      { label: 'Outbox write', sql: `BEGIN;\nINSERT INTO orders VALUES (42, 'Ben', 80.00);\nINSERT INTO outbox (aggregate_id, event_type, payload)\n  VALUES (42, 'OrderPlaced', jsonb_build_object('id', 42, 'total', 80));\nCOMMIT;\nSELECT o.id, x.id AS event_id, x.event_type, x.sent_at\nFROM orders o JOIN outbox x ON x.aggregate_id = o.id ORDER BY o.id;`, note: 'The order and its event commit together. One never exists without the other.' },
      { label: 'Rollback = no event', sql: `BEGIN;\nINSERT INTO orders VALUES (43, 'Chen', 50.00);\nINSERT INTO outbox (aggregate_id, event_type, payload) VALUES (43, 'OrderPlaced', '{"id":43}');\nROLLBACK;\nSELECT (SELECT count(*) FROM orders) AS orders, (SELECT count(*) FROM outbox) AS events;`, note: 'No event is published for an order that never existed. A dual write to Kafka cannot guarantee this.' },
      { label: 'Relay: claim a batch', sql: `-- one relay worker claims unsent events; others skip locked rows\nWITH batch AS (\n  SELECT id FROM outbox WHERE sent_at IS NULL\n  ORDER BY id LIMIT 10\n  FOR UPDATE SKIP LOCKED)\nUPDATE outbox o SET sent_at = now()\nFROM batch WHERE o.id = batch.id\nRETURNING o.id, o.event_type, o.payload;`, note: 'In real code, publish first, then mark the row sent. A crash in between publishes the event again on restart, so delivery is at-least-once.' },
      { label: 'Idempotent consumer', sql: `-- the same event id arrives twice\nINSERT INTO processed_events (event_id) VALUES (1) ON CONFLICT DO NOTHING RETURNING event_id;\nINSERT INTO processed_events (event_id) VALUES (1) ON CONFLICT DO NOTHING RETURNING event_id;\nSELECT count(*) FROM processed_events;`, note: 'The second insert returns no row. That tells the consumer “already processed, skip”. Run it in the same transaction as the side effect.' },
      { label: 'Upsert if newer', sql: `-- version 5 arrives, then a late, older version 3\nINSERT INTO search_doc VALUES (41, 'Asha 120', 5)\nON CONFLICT (order_id) DO UPDATE SET body = EXCLUDED.body, version = EXCLUDED.version\nWHERE search_doc.version < EXCLUDED.version;\nINSERT INTO search_doc VALUES (41, 'Asha 100 (old)', 3)\nON CONFLICT (order_id) DO UPDATE SET body = EXCLUDED.body, version = EXCLUDED.version\nWHERE search_doc.version < EXCLUDED.version;\nSELECT * FROM search_doc;`, note: 'Late and duplicate events do no harm: the upsert ignores the older version. CDC consumers often use the source log position (LSN, Log Sequence Number) as the version.' },
      { label: 'CDC prerequisite', sql: `SHOW wal_level;`, note: 'Logical decoding (used by Debezium and logical replication) needs <code>wal_level = logical</code>. The default is <code>replica</code>, and changing it needs a server restart. On PG19+, <code>replica</code> is enough: Postgres enables logical decoding when it is needed.' }
    ]
  },
  gotchas: [
    { trap: 'Dual writes from the application', code: `orderRepo.save(order);          // commits\nkafka.send("orders", event);    // crash here = event lost forever`, why: 'No transaction spans Postgres and Kafka (or Redis, or Elasticsearch). A crash, timeout or deploy between the two writes leaves the stores disagreeing. Nothing repairs it.', fix: 'Use a transactional outbox, or CDC from the database log. For critical data, add reconciliation jobs that compare the stores.' },
    { trap: 'Publishing from inside the DB transaction', why: 'If you send to Kafka before COMMIT, consumers may act on an order that is then rolled back. Waiting for Kafka also keeps the transaction open, so its locks are held longer.', fix: 'Write only the outbox row inside the transaction. A relay publishes after commit. An <code>afterCommit</code> hook is enough for best-effort, non-critical events.' },
    { trap: 'Consumers that are not idempotent', why: 'Outbox relays and CDC connectors deliver some events again after a crash. A consumer that is not idempotent charges, emails or counts twice.', fix: 'Record each event id in a <code>processed_events</code> table, inside the consumer’s transaction, and skip ids already there. Or upsert with a version check.' },
    { trap: 'Cache invalidation by “update cache on write”', why: 'Two concurrent writers can set the cache in the opposite order from their database commits. The older value stays cached.', fix: '<ul><li>Delete the key on write (cache-aside).</li><li>Use a short time-to-live (TTL).</li><li>Store a version with the value.</li><li>Or invalidate from CDC events, which arrive in commit order.</li></ul>' },
    { trap: 'Outbox table never cleaned', why: 'An outbox that only grows becomes a large table full of dead rows that is written constantly. The relay’s query slows down.', fix: '<ul><li>Index only the unsent rows (a partial index).</li><li>Delete sent rows, or partition the table and drop old partitions.</li><li>Keep sent rows a short time for debugging.</li></ul>' },
    { trap: 'Big-bang migration to a new store', why: 'A weekend cutover with no comparison phase finds mapping bugs in production, with no way back.', fix: '<ol><li>Write to both stores (dual-write).</li><li>Copy the history (backfill).</li><li>Read from both and compare (shadow reads).</li><li>Move reads over gradually behind a feature flag.</li><li>Keep syncing back to the old store, so you can roll back.</li></ol>' }
  ],
  scenarios: [
    { title: 'Search shows deleted products for days',
      symptom: 'Products that merchants removed still appear in search results. Clicking them gives a 404.',
      cause: 'The service deleted the row in Postgres, then called Elasticsearch (ES). During an ES rolling restart, those calls failed. The service only logged the errors.',
      fix: 'Feed the index with Debezium CDC, where deletes arrive as events, or with an outbox. Apply idempotent upserts and deletes by id. Add a nightly job that compares ids in Postgres and the index.' },
    { title: 'Customers charged twice after a deploy',
      symptom: 'About 40 customers received two payment captures during a deploy window.',
      diagnose: `SELECT aggregate_id, count(*)\nFROM outbox WHERE event_type = 'CapturePayment'\nGROUP BY 1 HAVING count(*) > 1;   -- one event each: the duplicate was a redelivery`,
      cause: 'The outbox relay published a batch, then was killed before it marked the rows sent. On restart, it published them again. The payment consumer was not idempotent.',
      fix: 'Record processed event ids in the consumer’s transaction. Pass the event id to the payment provider as an idempotency key, so the provider ignores a repeated capture.',
      fixCode: `INSERT INTO processed_events (event_id) VALUES ($1)\nON CONFLICT DO NOTHING RETURNING event_id;  -- no row returned → skip` },
    { title: 'Stale prices in the cache after a flash-sale update',
      symptom: 'Some product pages showed the old price for 10 minutes after a price change.',
      cause: 'The classic cache-aside race:<ol><li>A reader missed the cache and read the old price, then paused.</li><li>The writer updated the database and deleted the key.</li><li>The reader resumed and cached the old price with a 10-minute time-to-live (TTL).</li></ol>',
      fix: '<ul><li>Use a shorter TTL for prices.</li><li>Invalidate from CDC events, in commit order.</li><li>Or store a version with the value and set it only if newer.</li></ul>' }
  ],
  puzzles: [
    { kind: 'predict', q: 'After the rollback, how many outbox events exist (the seed already has order 41 and its event)?', code: `BEGIN;\nINSERT INTO orders VALUES (43, 'Chen', 50.00);\nINSERT INTO outbox (aggregate_id, event_type, payload) VALUES (43, 'OrderPlaced', '{"id":43}');\nROLLBACK;\nSELECT count(*) FROM outbox;`, options: ['0', '1', '2', 'Error'], answer: 1, explain: 'The rolled-back event disappears with its order. Only the seed event for order 41 remains: <b>1</b>.' },
    { kind: 'predict', q: 'Event 1 is delivered twice. How many rows are in processed_events afterwards?', code: `INSERT INTO processed_events (event_id) VALUES (1) ON CONFLICT DO NOTHING;\nINSERT INTO processed_events (event_id) VALUES (1) ON CONFLICT DO NOTHING;\nSELECT count(*) FROM processed_events;`, options: ['0', '1', '2', 'Error on the second insert'], answer: 1, explain: 'The primary key plus <code>ON CONFLICT DO NOTHING</code> turns the second delivery into a no-op: <b>1</b> row.' },
    { kind: 'predict', q: 'Version 5 arrives, then a late version 3 of the same document. What does search_doc hold?', code: `INSERT INTO search_doc VALUES (41, 'v5', 5)\nON CONFLICT (order_id) DO UPDATE SET body = EXCLUDED.body, version = EXCLUDED.version\nWHERE search_doc.version < EXCLUDED.version;\nINSERT INTO search_doc VALUES (41, 'v3', 3)\nON CONFLICT (order_id) DO UPDATE SET body = EXCLUDED.body, version = EXCLUDED.version\nWHERE search_doc.version < EXCLUDED.version;\nSELECT body FROM search_doc;`, options: ['v3', 'v5', 'both rows', 'nothing'], answer: 1, explain: 'The conditional upsert ignores the older version: <b>v5</b> stays.' },
    { kind: 'concept', q: 'Why does the transactional outbox avoid the dual-write problem?', options: ['Kafka joins the Postgres transaction', 'The event is written in the same local transaction as the change; publishing happens later from a durable record', 'It uses two-phase commit', 'It disables retries'], answer: 1, explain: 'Atomicity comes from one database transaction. The relay retries publishing from the outbox until it succeeds (at-least-once).' },
    { kind: 'concept', q: 'Outbox vs CDC on the business tables: a main reason to prefer the outbox?', options: ['It is faster', 'You publish explicit domain events with a stable contract, instead of exposing table structure', 'It needs no database', 'CDC cannot see deletes'], answer: 1, explain: 'CDC on raw tables ties consumers to your table layout. Many teams combine both: CDC reads the outbox table, using Debezium’s outbox event router.' },
    { kind: 'concept', q: 'In a zero-downtime migration, what is the purpose of shadow reads?', options: ['To warm the cache', 'To compare results from the new store with the old one on real traffic before users depend on it', 'To double read capacity', 'To delete old data'], answer: 1, explain: 'Shadow reads find mapping and meaning bugs safely. Users still get the old store’s answer, while mismatches are logged and fixed.' }
  ],
  interview: [
    { q: 'What is the dual-write problem and how do you solve it?', a: '<p>The app writes to two systems (database plus broker, cache or index) with no shared transaction. A failure between the writes leaves them inconsistent. Swapping the order only changes which inconsistency you get.</p><p>Solutions: a <b>transactional outbox</b> (an event row in the same database transaction, relayed later), or <b>CDC</b> from the database log. Both deliver at-least-once, so consumers must be idempotent. Two-phase commit (2PC/XA) across different kinds of systems is rarely available or worth it.</p>', lvl: 'core' },
    { q: 'How do you implement the outbox relay?', a: '<p>Two options:</p><ul><li><b>Polling</b>: claim rows with <code>SELECT … WHERE sent_at IS NULL ORDER BY id LIMIT n FOR UPDATE SKIP LOCKED</code>, publish them, mark them sent.</li><li><b>CDC on the outbox table</b> (Debezium’s outbox event router). No polling, and events keep commit order.</li></ul><p>Either way, handle:</p><ul><li>ordering per aggregate: partition Kafka by aggregate id</li><li>cleanup of sent rows</li><li>monitoring of the oldest unsent event</li></ul>', fu: 'How do you keep per-aggregate ordering with multiple relay workers? (Split the work by aggregate id, or use a single CDC stream.)', lvl: 'deep' },
    { q: 'What makes a consumer idempotent?', a: '<ul><li>A table of processed event ids, inserted in the same transaction as the effect.</li><li>Operations that are idempotent by nature: upserts, “set status = shipped”, updates conditional on a version.</li><li>Idempotency keys passed to external APIs, such as payments.</li></ul><p>“Exactly once” end to end really means at-least-once delivery plus idempotent processing.</p>', lvl: 'core' },
    { q: 'Explain cache-aside and its consistency risks.', a: '<p><b>Read</b>: try the cache. On a miss, read the database and set the cache with a time-to-live (TTL). <b>Write</b>: update the database, then delete the key.</p><p>Risks:</p><ul><li>A read-miss racing a write can cache old data until the TTL expires.</li><li>Deleting the key before the database commit lets a reader cache the old value again.</li><li>When a popular key expires, many requests hit the database at once (a thundering herd). Merge the duplicate requests, or refresh before expiry.</li></ul><p>The TTL caps how stale data can get. Invalidation driven by CDC shortens it further.</p>', lvl: 'core' },
    { q: 'When should you add a second store, and what does it cost?', a: '<p>Add one when the primary cannot meet a measured requirement: relevance search at scale, sub-millisecond hot reads, analytics kept off the primary, deep graph traversals, huge vector sets.</p><p>Costs:</p><ul><li>a sync pipeline and its failure modes</li><li>stale reads that users can see</li><li>another backup, restore, upgrade and on-call path</li><li>security and access control, duplicated</li><li>team expertise</li></ul>', lvl: 'core' },
    { q: 'Describe a zero-downtime migration from MongoDB to Postgres.', a: '<ol><li><b>Dual-write</b>: new writes also reach Postgres, through CDC from MongoDB change streams or asynchronously from the app. MongoDB stays the source of truth.</li><li><b>Backfill</b> the history idempotently, resolving conflicts by version.</li><li><b>Shadow reads</b>: read both, serve MongoDB’s answer, and fix differences until mismatches are near 0.</li><li><b>Cutover</b>: move reads gradually behind a flag. Then make Postgres the source of truth, with reverse sync to MongoDB for rollback.</li><li><b>Decommission</b> MongoDB after a period of stable running.</li></ol>', lvl: 'deep' },
    { q: 'How do you detect that two stores have drifted?', a: '<ul><li>Run reconciliation jobs: compare counts and checksums per slice (per day, per tenant), compare id lists, and compare a sample of full records.</li><li>Track pipeline lag: the oldest unsent outbox event, and replication slot lag for CDC.</li><li>Alert when mismatches grow.</li><li>Keep a tool that re-syncs a range.</li></ul>', lvl: 'deep' },
    { q: 'Outbox or CDC: which do you choose?', a: '<p><b>Outbox</b>: explicit, versioned domain events, and it works with any broker. It costs an extra insert per transaction, plus a relay.</p><p><b>CDC on business tables</b>: no app changes, and it captures every write, manual fixes included. But it exposes your table layout and needs logical decoding (replication slots, <code>wal_level = logical</code>).</p><p>A common middle way: write an outbox table and stream it with Debezium.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Outbox in Spring: one transaction, two inserts', lang: 'java', code: `@Transactional
public Order placeOrder(PlaceOrder cmd) {
  Order order = orders.save(Order.from(cmd));
  outbox.save(new OutboxEvent(
      order.getId(), "OrderPlaced",
      json.writeValueAsString(new OrderPlaced(order.getId(), order.getTotal()))));
  return order;   // both rows commit together, or neither does
}

// Relay (could also be Debezium reading the outbox table)
@Scheduled(fixedDelay = 500)
@Transactional
public void relay() {
  List<OutboxEvent> batch = outbox.claimBatch(100);   // FOR UPDATE SKIP LOCKED
  for (OutboxEvent e : batch) {
    kafka.send("orders", String.valueOf(e.getAggregateId()), e.getPayload()).get(); // wait for ack
    e.markSent();
  }
}`, note: 'A crash after <code>send</code> and before commit publishes the batch again on the next run. Consumers must be idempotent.' },
    { title: 'Idempotent consumer', lang: 'java', code: `@KafkaListener(topics = "orders")
@Transactional
public void on(ConsumerRecord<String, String> rec) {
  long eventId = Long.parseLong(new String(rec.headers().lastHeader("event_id").value()));
  int inserted = jdbc.update(
      "INSERT INTO processed_events(event_id) VALUES (?) ON CONFLICT DO NOTHING", eventId);
  if (inserted == 0) return;          // duplicate delivery: already applied
  searchDocs.upsert(parse(rec.value()));
}` }
  ]
});
