IA.register({
  track: 'kafka',
  slug: 'outbox-cdc-debezium',
  title: 'Transactional outbox & CDC with Debezium',
  tagline: 'Writing to the database <i>and</i> to Kafka is two systems with no shared transaction. The <b>outbox pattern</b> writes the event into the same database transaction as the business row, and <b>change data capture</b> (Debezium reading the Postgres WAL) ships it to Kafka. At-least-once end to end, so consumers must be idempotent.',
  tldr: {
    problem: 'A service saves an order and then calls <code>kafkaTemplate.send()</code>. A crash, timeout or rollback between the two leaves the database and the event stream disagreeing: orders without events, or events for orders that never committed.',
    model: 'Make the database the single source of truth: insert the business row <b>and</b> an outbox row in one local transaction. A separate relay (a polling publisher, or Debezium tailing the WAL through a <b>logical replication slot</b>) publishes outbox rows to Kafka after commit. Delivery is at-least-once, so consumers dedupe by event id.',
    hook: 'You cannot make two systems commit atomically without 2PC, so <b>don’t write to two systems</b>. Write to one, and derive the other from its log.',
    facts: [
      { v: 'pgoutput', l: 'built-in Postgres (10+) logical decoding plugin to use with Debezium. Set <code>plugin.name</code> yourself: Debezium’s default is <code>decoderbufs</code>, a separate extension. Needs <code>wal_level = logical</code>' },
      { v: '∞ WAL', l: 'a replication slot keeps every WAL segment its consumer has not confirmed; a stopped connector can fill the primary’s disk (cap with <code>max_slot_wal_keep_size</code>, PG13+)' },
      { v: '≥1×', l: 'Debezium delivery guarantee: after a crash it replays from the last committed offset, so duplicates happen' }
    ]
  },
  intro: {
    what: 'Many services need to <b>save something</b> and <b>tell other services about it</b>. Doing those as two separate writes is called a <b>dual write</b>, and it breaks whenever one half succeeds and the other fails. The <b>transactional outbox</b> stores the message in an <code>outbox</code> table in the same transaction as the data. Something else then reads that table and publishes to Kafka. <b>CDC</b> (change data capture) does that reading from the database’s own change log instead of by polling.',
    analogy: { icon: '📮', title: 'The office out-tray', text: 'You don’t run to the post office in the middle of signing a contract. You sign it and drop the letter in the out-tray on the same desk, in one motion. The mail clerk empties the tray later. If the clerk is sick, letters wait in the tray; none are lost and none are sent for contracts you tore up.' },
    steps: [
      { t: 'The dual-write problem', d: 'Commit to the DB, then send to Kafka. Crash in between: data saved, no event. Send first, then the DB rolls back: event for something that never happened.' },
      { t: 'Write the event to an outbox table', d: 'Same database, same transaction as the business row. Either both exist or neither does.', code: "BEGIN;\nINSERT INTO orders(id, status) VALUES ('o-42', 'PLACED');\nINSERT INTO outbox(id, aggregatetype, aggregateid, type, payload)\n  VALUES (gen_random_uuid(), 'order', 'o-42', 'OrderPlaced', '{\"total\":250}');\nCOMMIT;", lang: 'sql' },
      { t: 'A relay publishes the outbox', d: 'Either a job polls <code>SELECT … FROM outbox WHERE published = false</code>, or Debezium reads committed inserts from the write-ahead log (WAL) and produces them to a topic.' },
      { t: 'Consumers dedupe', d: 'The relay can publish the same event twice after a crash. Each consumer records processed event ids and skips repeats.' }
    ],
    widget: 'outbox-cdc-debezium-intro',
    terms: [
      ['dual write', 'Writing the same fact to two systems (DB and broker) without a shared transaction.'],
      ['outbox table', 'A table holding events to publish, written in the same transaction as the business change.'],
      ['WAL', 'Write-ahead log: Postgres records every change here before applying it; replicas and CDC read it.'],
      ['replication slot', 'A server-side bookmark of how far a consumer has read the WAL. Postgres keeps WAL until the slot’s consumer confirms it.'],
      ['CDC', 'Change data capture: streaming row-level inserts/updates/deletes out of a database’s log.'],
      ['idempotent consumer', 'A consumer that gives the same result if it processes the same message twice.']
    ]
  },
  visual: {
    title: 'Dual write vs outbox + CDC, with crash points',
    caption: 'Pick a design and a crash point, then press Play. Watch where the event is lost, duplicated or merely delayed. In the outbox design, a crash can only <b>delay</b> or <b>duplicate</b>, never lose or invent an event.'
  },
  gotchas: [
    { trap: 'Publishing inside the @Transactional method', code: `@Transactional
public void place(Order o) {
  repo.save(o);
  kafka.send("orders", o.id(), toEvent(o)); // sent before commit
}                                          // commit may still fail`, why: 'The send happens before the DB commit. If the commit fails (constraint, deadlock, connection loss), consumers already saw an event for an order that does not exist. Spring’s Kafka transaction synchronisation only narrows the window; it is still two commits.', fix: 'Insert an outbox row in the transaction and let a relay publish it. If you must stay on dual writes, publish from <code>@TransactionalEventListener(phase = AFTER_COMMIT)</code> and accept possible loss on crash.' },
    { trap: 'An abandoned replication slot fills the disk', code: `SELECT slot_name, active,
  pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn)) AS retained
FROM pg_replication_slots;
-- debezium | f | 412 GB`, why: 'Postgres must keep every WAL segment the slot has not confirmed. If the connector is stopped, deleted or stuck, WAL grows until the primary runs out of disk and stops accepting writes.', fix: 'Alert on retained WAL per slot. Set <code>max_slot_wal_keep_size</code> (PG13+) so Postgres invalidates the slot instead of dying (then re-snapshot). Drop slots of decommissioned connectors.', lang: 'sql' },
    { trap: 'Quiet tables never advance the slot', why: 'Debezium confirms an LSN only when it processes an event from a captured table. If the outbox is idle but other tables (or other databases on the server) are busy, the WAL position moves while the slot stays behind, so WAL accumulates.', fix: 'Enable <code>heartbeat.interval.ms</code> and a <code>heartbeat.action.query</code> that writes to a small heartbeat table included in the publication.' },
    { trap: 'Assuming exactly-once from Debezium', why: 'The connector stores its source offset (the LSN) in Kafka Connect’s offsets topic, which is committed periodically. After a crash it resumes from the last stored offset and republishes events it had already produced.', fix: 'Give every outbox row a unique id, put it in a header (the outbox router does), and make consumers idempotent: an <code>INSERT … ON CONFLICT DO NOTHING</code> into a processed-events table in the same transaction as the side effect.' },
    { trap: 'Unbounded outbox growth', why: 'With CDC, nothing reads the outbox table after insert. It grows forever and bloats backups.', fix: 'Delete the row in the same transaction right after inserting it (the INSERT is still in the WAL, so Debezium still sees it), or purge old rows on a schedule.' },
    { trap: 'Wrong partition key breaks ordering', why: 'If outbox events are keyed randomly, <code>OrderPlaced</code> and <code>OrderCancelled</code> for the same order land on different partitions and can be consumed out of order.', fix: 'Key by the aggregate id. The Debezium outbox event router uses <code>aggregateid</code> as the record key by default.' }
  ],
  scenarios: [
    { title: 'Primary disk at 95% on a Sunday', symptom: 'Postgres primary disk grows ~20 GB/hour; no change in traffic. <code>pg_wal</code> is huge.', diagnose: "SELECT slot_name, active, wal_status,\n  pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn))\nFROM pg_replication_slots;", cause: 'The Debezium connector failed on Friday (a schema change it could not parse) and its task sat in FAILED state. The slot was inactive but still held WAL from Friday.', fix: 'Fix and restart the connector so it consumes and confirms. If disk is critical, drop the slot and re-snapshot later. Prevent it: alert on retained WAL and connector task state, set <code>max_slot_wal_keep_size</code>.', fixCode: "ALTER SYSTEM SET max_slot_wal_keep_size = '50GB';\nSELECT pg_reload_conf();" },
    { title: 'Customers charged twice', symptom: 'After a Kafka Connect worker restart, the payments service processed ~300 <code>OrderPlaced</code> events a second time.', cause: 'Debezium resumed from its last committed offset and republished events. The consumer was not idempotent.', fix: 'Store processed event ids (from the outbox <code>id</code> header) in a table with a unique key, inside the same DB transaction as the charge. Skip if the insert conflicts.', fixCode: "INSERT INTO processed_event(event_id) VALUES (:id)\nON CONFLICT DO NOTHING;   -- 0 rows => already handled, skip" },
    { title: 'Events missing after failover', symptom: 'After a Postgres failover to a replica, the connector errors with “replication slot does not exist” or resumes and some events never arrive.', cause: 'Before PG17, logical slots live only on the primary and are not replicated. The new primary has no slot, so changes committed between the failover and the new slot are not captured.', fix: 'On PG17+, create the slot with <code>failover = true</code> and enable <code>sync_replication_slots</code> on the standby. Otherwise re-snapshot after failover, or use a managed service’s slot failover. See <a href="../sql/replication-failover.html">replication & failover</a>.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Service code: <code>repo.save(order); kafka.send(event);</code> inside one <code>@Transactional</code>. The DB commit fails after the send. What do consumers see?', options: ['Nothing: Spring rolls back the send', 'An event for an order that does not exist', 'The event later, once the retry commits', 'A duplicate event'], answer: 1, explain: 'A plain <code>send()</code> is not part of the DB transaction. Kafka already has the record; consumers process an event for a phantom order.' },
    { kind: 'concept', q: 'The Debezium connector has been stopped for three days. What happens on the Postgres primary?', options: ['Nothing; Debezium catches up from Kafka', 'WAL accumulates in pg_wal because the slot pins it', 'The slot is dropped automatically after 24 h', 'Writes block immediately'], answer: 1, explain: 'A slot guarantees its consumer can resume, so Postgres retains WAL from the slot’s <code>restart_lsn</code>. Without <code>max_slot_wal_keep_size</code> (PG13+, default -1 = unlimited) it grows until disk is full.' },
    { kind: 'concept', q: 'Polling publisher vs CDC: which statement is true?', options: ['Polling cannot preserve per-aggregate order', 'CDC adds no load to the DB', 'Polling needs no extra infrastructure but adds query load and latency; CDC reads the WAL with low latency but needs a slot, Connect and monitoring', 'Both give exactly-once delivery'], answer: 2, explain: 'Polling is just SQL on a schedule: simple, but it adds latency and load. CDC streams committed changes in commit order but brings operational weight (slot, connector, WAL retention).' },
    { kind: 'predict', q: 'A consumer receives event ids in this order (at-least-once redelivery). It dedupes with a set. What does it print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<String> delivered = List.of("e1", "e2", "e2", "e3", "e1", "e4");
        Set<String> processed = new HashSet<>();
        int charged = 0;
        for (String id : delivered) {
            if (processed.add(id)) charged++;
        }
        System.out.println(charged + " of " + delivered.size());
    }
}`, options: ['6 of 6', '4 of 6', '3 of 6', '5 of 6'], answer: 1, run: true, expect: '4 of 6', explain: '<code>Set.add</code> returns <code>false</code> for an id already present, so e2 and e1 repeats are skipped: <b>4 of 6</b>. In production the “set” is a table with a unique key, written in the same transaction as the side effect.' },
    { kind: 'predict', q: 'A polling relay publishes, then marks rows as published. It crashes after publishing row 2 but before marking it. After restart, what is published in total?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<Integer> outbox = List.of(1, 2, 3);
        Set<Integer> marked = new HashSet<>();
        List<Integer> sent = new ArrayList<>();
        // run 1: crash after sending 2, before marking it
        for (int id : outbox) {
            sent.add(id);
            if (id == 2) break;   // crash
            marked.add(id);
        }
        // run 2: resume from unmarked rows
        for (int id : outbox) {
            if (marked.contains(id)) continue;
            sent.add(id);
            marked.add(id);
        }
        System.out.println(sent);
    }
}`, options: ['[1, 2, 3]', '[1, 2, 2, 3]', '[1, 3]', '[1, 2, 3, 3]'], answer: 1, run: true, expect: '[1, 2, 2, 3]', explain: 'Publish-then-mark means a crash between the two republishes that row: <b>[1, 2, 2, 3]</b>. Mark-then-publish would lose it instead. Choose duplicates and dedupe downstream.' },
    { kind: 'concept', q: 'The Debezium outbox event router (<code>io.debezium.transforms.outbox.EventRouter</code>) with defaults routes a row with <code>aggregatetype = \'order\'</code> to which topic, with which key?', options: ['<code>dbserver.public.outbox</code>, key = id', '<code>outbox.event.order</code>, key = aggregateid', '<code>order</code>, key = type', '<code>outbox.order</code>, no key'], answer: 1, explain: 'The default <code>route.topic.replacement</code> is <code>outbox.event.${routedByValue}</code>, routed by <code>aggregatetype</code>, and the record key is <code>aggregateid</code>, keeping all events of one aggregate in order on one partition.' },
    { kind: 'concept', q: 'You delete the outbox row in the same transaction right after inserting it. Does Debezium still publish the event?', options: ['No, the row never existed at commit', 'Yes, the INSERT is in the WAL; the router ignores the DELETE', 'Only if REPLICA IDENTITY FULL', 'Only with the polling publisher'], answer: 1, explain: 'Logical decoding streams every committed change, including an insert followed by a delete. The outbox router publishes the insert and skips the delete, so the table stays empty.' }
  ],
  interview: [
    { q: 'What is the dual-write problem and why can’t retries fix it?', a: '<p>Two independent systems (DB, broker) are written in sequence with no shared transaction. A crash between the writes, or a commit that fails after the send, leaves them inconsistent. Retries help with transient failures of one write but not with a process that dies between them, or a send that succeeded for a transaction that then rolled back.</p>', lvl: 'core' },
    { q: 'Explain the transactional outbox pattern.', a: '<p>In the same local DB transaction as the business change, insert an event row into an <code>outbox</code> table. Atomicity is now guaranteed by one database. A relay then reads committed outbox rows and publishes them to Kafka, retrying until it succeeds. The result is at-least-once publication in commit order per aggregate.</p>', fu: 'What does the outbox table look like? (id, aggregatetype, aggregateid, type, payload, timestamp)', lvl: 'core' },
    { q: 'Polling publisher vs log-based CDC?', a: '<ul><li><b>Polling</b>: <code>SELECT … FOR UPDATE SKIP LOCKED</code> unpublished rows, send, mark. Simple, no new infra; adds query load, latency = poll interval, and ordering across concurrent pollers needs care.</li><li><b>CDC</b> (Debezium): reads committed changes from the WAL. Low latency, no polling load, commit order preserved. Costs: Kafka Connect, a replication slot to monitor, WAL retention risk, schema-change handling.</li></ul>', lvl: 'core' },
    { q: 'How does Debezium read from Postgres?', a: '<p>It uses logical decoding: <code>wal_level = logical</code>, a <b>publication</b> naming the tables, and a <b>logical replication slot</b> using the <code>pgoutput</code> plugin. On first start it can take a consistent snapshot, then streams changes from the slot. It reports the LSN it has processed back to Postgres (confirmed_flush_lsn) and stores its own offset in Kafka Connect’s offsets topic.</p>', lvl: 'deep' },
    { q: 'What is the operational risk of replication slots?', a: '<p>A slot pins WAL from its restart_lsn. If the consumer stops or lags, WAL accumulates on the primary and can fill the disk, taking the database down. Mitigate with alerts on retained bytes and slot <code>active</code>, <code>max_slot_wal_keep_size</code> (PG13+) to invalidate runaway slots, heartbeats for idle tables, and dropping unused slots.</p>', lvl: 'core' },
    { q: 'What happens to logical slots on failover?', a: '<p>Before PG17 they exist only on the primary: after promotion the standby has no slot, and changes may be missed until a new slot and snapshot. PG17 adds failover slots (<code>failover</code> option plus <code>sync_replication_slots</code> on the standby). Managed services offer their own options. Plan for a re-snapshot either way.</p>', lvl: 'deep' },
    { q: 'Why must consumers be idempotent even with the outbox?', a: '<p>Every relay is at-least-once: the polling publisher can crash after sending and before marking; Debezium resumes from its last committed offset. Consumers record processed event ids (unique key) in the same transaction as their side effect, or make the side effect naturally idempotent (upsert, set state to X).</p>', lvl: 'core' },
    { q: 'How do you preserve ordering per entity end to end?', a: '<p>WAL order is commit order. Use the aggregate id as the Kafka key so all events of one entity hit one partition; consumers process a partition sequentially. Avoid parallel processing within a key, and keep retries for one key ordered (blocking retry, or park the whole key).</p>', lvl: 'deep' },
    { q: 'Can Kafka transactions replace the outbox?', a: '<p>No. Kafka transactions make writes across Kafka partitions (and consumer offsets) atomic. They do not include your Postgres transaction. Chaining them is still two commits; only XA/2PC would join them, which Kafka does not support as a resource manager in practice.</p>', lvl: 'deep' },
    { q: 'Outbox vs event sourcing?', a: '<p>Outbox: state tables remain the source of truth; events are a by-product published reliably. Event sourcing: the event log <i>is</i> the source of truth and state is derived from it. Outbox is a much smaller change for an existing CRUD service.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring: write row + outbox in one transaction', lang: 'java', code: `@Service
class OrderService {
  private final OrderRepository orders;
  private final OutboxRepository outbox;
  private final ObjectMapper json;

  @Transactional
  public void place(PlaceOrder cmd) throws JsonProcessingException {
    Order o = orders.save(Order.placed(cmd));
    outbox.save(new OutboxEvent(
        UUID.randomUUID(),          // id: consumers dedupe on this
        "order",                    // aggregatetype -> topic outbox.event.order
        o.getId().toString(),       // aggregateid  -> record key (ordering)
        "OrderPlaced",              // type -> header
        json.writeValueAsString(new OrderPlaced(o.getId(), o.getTotal()))));
  }                                  // one commit: both rows or neither
}`, note: 'No Kafka client in this service at all. Debezium (or a poller) does the publishing.' },
    { title: 'Debezium Postgres connector with the outbox router', lang: 'js', code: `{
  "name": "orders-outbox",
  "config": {
    "connector.class": "io.debezium.connector.postgresql.PostgresConnector",
    "plugin.name": "pgoutput",
    "database.hostname": "orders-db", "database.port": "5432",
    "database.user": "debezium", "database.password": "\${file:/secrets/db:password}",
    "database.dbname": "orders",
    "topic.prefix": "orders",
    "table.include.list": "public.outbox",
    "slot.name": "orders_outbox",
    "publication.autocreate.mode": "filtered",
    "heartbeat.interval.ms": "10000",
    "transforms": "outbox",
    "transforms.outbox.type": "io.debezium.transforms.outbox.EventRouter",
    "transforms.outbox.table.fields.additional.placement": "type:header:eventType"
  }
}`, note: 'Defaults route to <code>outbox.event.&lt;aggregatetype&gt;</code> keyed by <code>aggregateid</code>; the outbox <code>id</code> is added as the <code>id</code> header.' },
    { title: 'Postgres settings and slot monitoring', lang: 'bash', code: `# postgresql.conf
wal_level = logical
max_replication_slots = 10
max_wal_senders = 10
max_slot_wal_keep_size = 50GB      # PG13+: invalidate a runaway slot instead of filling disk

# how much WAL each slot is holding
psql -c "SELECT slot_name, active, wal_status,
  pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained
  FROM pg_replication_slots;"

# connector health (Kafka Connect REST)
curl -s localhost:8083/connectors/orders-outbox/status | jq '.tasks[].state'` },
    { title: 'Idempotent consumer (Spring Kafka)', lang: 'java', code: `@KafkaListener(topics = "outbox.event.order", groupId = "payments")
@Transactional
public void on(@Payload String payload, @Header("id") String eventId) {
  int inserted = jdbc.update(
      "INSERT INTO processed_event(event_id) VALUES (?) ON CONFLICT DO NOTHING", eventId);
  if (inserted == 0) return;          // duplicate delivery: already handled
  payments.charge(parse(payload));    // same DB transaction as the dedupe row
}`, note: 'See <a href="../spring/kafka-messaging.html">Kafka with Spring</a> for ack modes and error handling.' }
  ]
});
