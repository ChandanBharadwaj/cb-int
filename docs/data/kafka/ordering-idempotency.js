IA.register({
  track: 'kafka',
  slug: 'ordering-idempotency',
  title: 'Ordering & idempotent consumers',
  tagline: 'Kafka orders records <b>only within a partition</b>. Choose the record <b>key</b> so that everything that must stay in order (one order, one account) lands in the same partition, keep producer retries from reordering it, and process each key on one thread. Then assume every record can arrive <b>twice</b> and make the consumer <b>idempotent</b>.',
  tldr: {
    problem: '“OrderShipped” processed before “OrderCreated”, balances off by a duplicated deposit, one bad record blocking a partition for hours, or ordering that breaks the day someone adds partitions.',
    model: 'Order exists per partition, and the default partitioner maps a key to a partition with <code>murmur2(key) % partitions</code>. Producer retries could reorder batches with several requests in flight; the idempotent producer (default since 3.0) prevents that. On the consumer side, ordering survives only if records of one key are handled sequentially. Duplicates come from producer resends, consumer replays and rebalances, so consumers dedupe by a <b>unique event id</b> or apply <b>upserts</b> / version checks.',
    hook: '“How do you get global ordering in Kafka?” One partition, so one consumer: no parallelism. The real answer is to find the <b>smallest unit that needs ordering</b> (usually an entity id) and use it as the key.',
    facts: [
      { v: '1', l: 'partition is the unit of ordering: across partitions, there is no order at all' },
      { v: '5', l: 'max <code>max.in.flight.requests.per.connection</code> that still keeps order with idempotence; without idempotence you need 1 to avoid retry reordering' },
      { v: '2.4', l: 'Kafka 2.4 (KIP-480) made null-key records use the <b>sticky</b> partitioner; 3.3 (KIP-794) improved it. Keyed records still hash' }
    ]
  },
  intro: {
    what: 'A topic is split into partitions, and Kafka keeps records in order only inside one partition. Records with the same <b>key</b> go to the same partition, so if you key by order id, all events of one order stay in order. Records can also be delivered more than once, so the consumer should be able to see the same record twice without harm.',
    analogy: { icon: '🏦', title: 'Bank counters', text: 'Customers are sent to counters by the first letter of their name (the key). Each counter serves its queue in order, so one customer’s deposits and withdrawals happen in the right order. Different counters run in parallel; nobody knows whether Ana at counter 1 came before Ben at counter 2, and nobody needs to. If a receipt is lost and a customer repeats a deposit, the clerk checks the receipt number before crediting it again.' },
    steps: [
      { t: 'Key by the thing that needs order', d: 'All events for one order share a key, so they share a partition.', code: 'producer.send(new ProducerRecord<>("orders", order.id(), event));' },
      { t: 'Keep retries in order', d: 'Leave <code>enable.idempotence=true</code> (default since 3.0). Then up to 5 requests can be in flight without reordering on retry.' },
      { t: 'Consume one key at a time', d: 'One consumer thread per partition keeps order. If you add a thread pool, route by key so a key always goes to the same worker.' },
      { t: 'Expect duplicates', d: 'Rebalances and crashes replay records. Store processed event ids (unique constraint) or make writes upserts.' },
      { t: 'Handle poison pills', d: 'A record that always fails must go to a dead-letter topic, otherwise its partition stops.' },
      { t: 'Go deeper', d: 'Crash points and transactions: <a href="delivery-semantics.html">Delivery semantics</a>. Keys and partitioners: <a href="producers.html">Producers</a>. Assignment: <a href="consumer-groups.html">Consumer groups</a>. Spring retries and DLT: <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.' }
    ],
    widget: 'ordering-idempotency-intro',
    terms: [
      ['key', 'The value Kafka hashes to choose a partition. Same key → same partition (while the partition count is unchanged).'],
      ['in-flight requests', 'Produce requests sent but not yet acknowledged on one connection.'],
      ['idempotent consumer', 'A consumer for which processing the same record twice has the same effect as once.'],
      ['dedup table', 'A table of processed event ids with a unique constraint.'],
      ['poison pill', 'A record that fails every time it is processed.'],
      ['DLT', 'Dead-letter topic: where records go after processing gives up.']
    ]
  },
  visual: {
    title: 'Ordering per key across partitions, with retries',
    caption: 'Events for orders A, B and C are produced in sequence (A1, A2, A3…). Choose how they are keyed, whether a retry can reorder batches, and how the consumer runs. The right panel checks each order’s events: ✓ in order, ✗ out of order.'
  },
  gotchas: [
    { trap: 'Null keys for events that must stay in order', code: `kafka.send("orders", null, new OrderShipped(orderId));   // sticky/round-robin partition`, why: 'Without a key, records are spread over partitions (sticky partitioner since 2.4). OrderCreated and OrderShipped for the same order can end up in different partitions and be consumed in either order.', fix: 'Key by the aggregate id. Use null keys only for events with no ordering needs.' },
    { trap: 'Adding partitions to a keyed topic', code: `kafka-topics.sh --alter --topic orders --partitions 24   # was 12`, lang: 'bash', why: 'The key → partition mapping is <code>hash % partitions</code>. After the change most keys map elsewhere; new events for an order go to a new partition while older ones may still be unconsumed in the old one, so order breaks at the switchover. Kafka never moves existing records.', fix: 'Over-provision partitions at creation. If you must grow, drain producers or migrate to a new topic with the new count, or accept a reordering window and make consumers tolerant (version checks).' },
    { trap: 'Turning off idempotence with in-flight > 1', code: `enable.idempotence=false
max.in.flight.requests.per.connection=5
retries=2147483647`, lang: 'bash', why: 'If batch 1 fails transiently and batch 2 succeeds, the retried batch 1 is appended after batch 2: reordered (and possibly duplicated).', fix: 'Keep idempotence on (default since 3.0; it needs <code>acks=all</code> and in-flight ≤ 5). If you must disable it, set <code>max.in.flight.requests.per.connection=1</code>.' },
    { trap: 'Handing records to a thread pool', code: `for (var r : consumer.poll(d)) pool.submit(() -> handle(r));`, why: 'Two events of the same key can run concurrently on different threads and finish in either order. Offsets may also be committed for records still running.', fix: 'Partition work by key: <code>workers[floorMod(key.hashCode(), n)]</code> with one queue per worker, and commit only contiguous completed offsets. Confluent’s Parallel Consumer library implements key-ordered parallelism.' },
    { trap: 'Non-blocking retry topics for ordered events', why: 'With retry topics (Spring <code>@RetryableTopic</code>), a failing record leaves the partition and later records of the same key are processed first.', fix: 'For ordered streams use blocking retries (the partition waits), then a DLT; or park the whole key (stop processing later events of that key until the failed one is resolved).' },
    { trap: 'Deduplicating with an in-memory set', why: 'The set is lost on restart and not shared between instances, exactly when replays happen (crashes, rebalances).', fix: 'Persist processed ids in the same database transaction as the effect, with a unique constraint, and expire old ids after a window longer than any possible replay.' }
  ],
  scenarios: [
    { title: 'Shipments processed before orders exist', symptom: 'The fulfilment service logs “unknown order” for ~0.5% of OrderShipped events, mostly during traffic peaks.', diagnose: 'The producer sent with key = <code>eventId</code> (random UUID) “to spread load”. Events of one order landed in different partitions with different lag.', cause: 'Ordering exists only per partition. With a random key, an order’s events have no ordering relation.', fix: 'Key by <code>orderId</code>. Check partition skew afterwards (a few very large customers may need a compound key like <code>tenant:orderId</code>).', fixCode: `kafkaTemplate.send("order-events", event.orderId(), event);` },
    { title: 'Double-credited deposits after a rebalance', symptom: 'Finance reconciliation finds deposits credited twice, clustered around consumer deploys.', diagnose: 'Consumer logs show the same offsets processed by two members during a rebalance; the handler did <code>UPDATE account SET balance = balance + :amount</code>.', cause: 'At-least-once delivery plus a non-idempotent increment. Records processed but not committed before the partition moved were replayed by the new owner.', fix: 'Insert the event id into <code>processed_event</code> in the same transaction as the balance update; skip if it already exists. Use the cooperative sticky assignor and graceful shutdown to make replays rarer, but never rely on it.', fixCode: `BEGIN;
INSERT INTO processed_event(event_id) VALUES (:eventId)
  ON CONFLICT DO NOTHING;              -- 0 rows → duplicate, ROLLBACK and skip
UPDATE account SET balance = balance + :amount WHERE id = :accountId;
COMMIT;`, lang: 'sql' },
    { title: 'One partition stuck for six hours', symptom: 'Lag on partition 7 grows without bound; all others are near zero.', diagnose: 'The consumer log repeats the same deserialization exception for offset 88,121,904 every second.', cause: 'A <b>poison pill</b>: a record written with an old schema. The error handler retried it forever, blocking the partition.', fix: 'Use <code>ErrorHandlingDeserializer</code> so deserialization errors reach the error handler, classify them as not retryable, and send them to a DLT. Alert on “same offset retried N times”.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Three batches are in flight; batch B1 fails once with a transient error. Compare the log order without and with idempotence (simplified model).', code: `import java.util.*;

public class Main {
    static List<String> send(boolean idempotent) {
        List<String> log = new ArrayList<>();
        Deque<String> retry = new ArrayDeque<>();
        boolean b1Failed = false;
        for (String b : new String[]{"B1", "B2", "B3"}) {       // all in flight at once
            if (b.equals("B1") && !b1Failed) { b1Failed = true; retry.add(b); continue; }
            if (idempotent && !retry.isEmpty()) { retry.add(b); continue; }  // sequence gap: rejected, re-sent in order
            log.add(b);
        }
        log.addAll(retry);
        return log;
    }

    public static void main(String[] a) {
        System.out.println(send(false) + " " + send(true));
    }
}`, options: ['[B2, B3, B1] [B1, B2, B3]', '[B1, B2, B3] [B1, B2, B3]', '[B2, B3, B1] [B2, B3, B1]', '[B1, B2, B3] [B2, B3, B1]'], answer: 0, run: true, expect: '[B2, B3, B1] [B1, B2, B3]', explain: 'Without idempotence the broker appends whatever arrives, so the retried B1 lands last. With idempotence, B2 and B3 carry sequence numbers that leave a gap while B1 is missing; the broker rejects them with <code>OUT_OF_ORDER_SEQUENCE_NUMBER</code> and the producer re-sends in sequence order.' },
    { kind: 'predict', q: 'Using a simplified partitioner (<code>hashCode % n</code>; Kafka really uses murmur2), where do two keys go when a topic grows from 6 to 8 partitions?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        StringJoiner out = new StringJoiner(" ");
        for (String k : new String[]{"cust-17", "cust-42"})
            out.add(k + ":" + Math.floorMod(k.hashCode(), 6) + "->" + Math.floorMod(k.hashCode(), 8));
        System.out.println(out);
    }
}`, options: ['cust-17:2->0 cust-42:0->0', 'cust-17:2->2 cust-42:0->0', 'cust-17:2->0 cust-42:0->4', 'cust-17:5->7 cust-42:0->0'], answer: 0, run: true, expect: 'cust-17:2->0 cust-42:0->0', explain: 'cust-17 moves from partition 2 to 0: its new events land in a different partition than its old, possibly unconsumed ones, so its order can break. cust-42 happens to stay. Adding partitions remaps many keys; Kafka never moves the existing records.' },
    { kind: 'predict', q: 'Events arrive with one duplicate (e2 replayed after a rebalance). What are the balances for a naive consumer and a deduplicating one?', code: `import java.util.*;

public class Main {
    record Event(String id, int amount) {}

    public static void main(String[] a) {
        List<Event> in = List.of(new Event("e1", 100), new Event("e2", 50),
                                 new Event("e2", 50), new Event("e3", -30));
        int naive = 0, dedup = 0;
        Set<String> seen = new HashSet<>();          // in production: a table with a unique key
        for (Event e : in) {
            naive += e.amount();
            if (seen.add(e.id())) dedup += e.amount();
        }
        System.out.println("naive=" + naive + " dedup=" + dedup);
    }
}`, options: ['naive=170 dedup=120', 'naive=120 dedup=120', 'naive=170 dedup=170', 'naive=120 dedup=70'], answer: 0, run: true, expect: 'naive=170 dedup=120', explain: '<code>Set.add</code> returns false for an id already seen, so the replayed e2 is skipped. In production the “set” must be durable and updated in the same transaction as the balance, e.g. an insert with <code>ON CONFLICT DO NOTHING</code>.' },
    { kind: 'concept', q: 'A topic has 12 partitions; events are keyed by customer id. Which guarantee holds?', options: ['Events of one customer are consumed in the order they were produced (one producer, idempotence on, no partition change)', 'All events are consumed in global production order', 'Events of different customers are consumed in production order', 'Order holds even after adding partitions'], answer: 0, explain: 'Same key → same partition → same order, as long as the partition count is stable and the producer does not reorder. There is no ordering between partitions. Two different producers writing the same key also have no defined order between them.' },
    { kind: 'concept', q: 'Which consumer design keeps per-key order but processes a single partition with 8 threads?', options: ['Dispatch each record to worker floorMod(hash(key), 8), each worker with its own FIFO queue; commit the lowest contiguous completed offset', 'Submit each record to a shared thread pool', 'Use 8 consumers in the same group on one partition', 'Set max.poll.records=8'], answer: 0, explain: 'A partition can be assigned to only one consumer in a group, so parallelism inside it needs key-based routing. Committing must wait for every earlier offset to finish, otherwise a crash loses in-progress records.' },
    { kind: 'concept', q: 'Which write is naturally idempotent?', options: ['UPSERT customer SET email = :email, version = :v WHERE version < :v', 'UPDATE account SET balance = balance + :amount', 'INSERT INTO payment VALUES (gen_random_uuid(), :amount)', 'Sending an email'], answer: 0, explain: 'Setting a value to a target state, guarded by a version, gives the same result when applied twice and also rejects older events that arrive late. Increments, inserts with fresh ids and emails all repeat their effect.' }
  ],
  interview: [
    { q: 'What ordering guarantees does Kafka give?', a: '<p>Records in one partition are stored and delivered in append order. There is no order across partitions. For one producer writing one partition, append order equals send order if retries cannot reorder (idempotence on, or in-flight = 1). Records with the same key go to the same partition while the partition count is unchanged.</p>', lvl: 'core' },
    { q: 'How do you choose a partition key?', a: '<p>Use the smallest entity whose events must be ordered: order id, account id, device id. Check cardinality and skew: a key with a huge share of traffic (a big tenant) makes a hot partition, so consider a compound key if ordering allows. Avoid random keys (no ordering) and low-cardinality keys like country (skew, limited parallelism).</p>', lvl: 'core' },
    { q: 'How can producer retries reorder messages and how does idempotence fix it?', a: '<p>With several in-flight requests, batch 1 may fail and be retried after batch 2 was appended. The idempotent producer numbers batches per partition; the broker accepts only the next expected sequence and rejects a gap with <code>OUT_OF_ORDER_SEQUENCE_NUMBER</code>, so the producer re-sends in order. This works for up to 5 in-flight requests because the broker tracks the last 5 batches.</p>', lvl: 'core' },
    { q: 'Where do duplicates come from in a Kafka system?', a: '<ul><li>Producer: application-level resends after a timeout or crash (idempotence only covers internal retries in one session).</li><li>Consumer: crash or rebalance between processing and offset commit.</li><li>Upstream: an outbox relay that published but failed to mark the row as sent.</li><li>Replays: resetting offsets on purpose.</li></ul>', lvl: 'core' },
    { q: 'How do you implement an idempotent consumer?', a: '<p>Give each event a unique id at the source. In the consumer’s DB transaction, insert the id into a dedup table with a unique constraint (<code>ON CONFLICT DO NOTHING</code>) and apply the effect only if the insert succeeded. Alternatives: natural idempotency (upsert target state, “set status = SHIPPED”), version/sequence checks per entity (ignore events with version ≤ stored), and idempotency keys for external APIs. Expire dedup rows after a window longer than any replay.</p>', lvl: 'core' },
    { q: 'How do you scale processing beyond the partition count while keeping order?', a: '<p>Inside a consumer, route records by key to N single-threaded workers (key-ordered parallelism), track per-partition completion, and commit the highest offset below which everything is done. Libraries: Confluent Parallel Consumer. Or increase partitions up front, since the consumer group can never use more consumers than partitions.</p>', lvl: 'deep' },
    { q: 'What do you do with a poison pill?', a: '<p>Distinguish retryable errors (timeouts, downstream 503) from non-retryable ones (deserialization, validation). Retry the first with back-off; send the second to a dead-letter topic with headers describing the error, then move on. For strictly ordered streams, decide whether later events of that key may proceed or must be parked until the bad one is fixed. Monitor DLT volume and provide a replay tool.</p>', lvl: 'core' },
    { q: 'How do you handle out-of-order events that arrive anyway?', a: '<p>Carry a per-entity version or sequence number in the event. The consumer stores the last applied version and ignores older ones (or buffers until the gap is filled). For state-transfer events (full state), last-version-wins is enough; for deltas you need gap detection.</p>', fu: 'Why not use the Kafka timestamp? Producer clocks differ and timestamps are not unique; a monotonic per-entity version is reliable.', lvl: 'deep' },
    { q: 'Does exactly-once in Kafka remove the need for idempotent consumers?', a: '<p>Only for pipelines where all inputs, state and outputs are in Kafka (consume-transform-produce with transactions, Kafka Streams with <code>exactly_once_v2</code>). Any side effect outside Kafka (DB, HTTP, email) can still be repeated when a transaction aborts and the input is replayed.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Key-ordered parallel worker pool', lang: 'java', code: `final int N = 8;
ExecutorService[] workers = new ExecutorService[N];
for (int i = 0; i < N; i++) workers[i] = Executors.newSingleThreadExecutor();

for (ConsumerRecord<String, Event> r : consumer.poll(Duration.ofMillis(200))) {
  int w = Math.floorMod(r.key().hashCode(), N);       // same key → same worker → same order
  workers[w].submit(() -> { handle(r.value()); tracker.done(r); });
}
// commit only offsets below which every record is done
consumer.commitAsync(tracker.safeOffsets(), null);` },
    { title: 'Idempotent handler (Spring + JDBC)', lang: 'java', code: `@KafkaListener(topics = "account-events")
@Transactional
public void on(DepositMade e) {
  boolean first = jdbc.update("""
      INSERT INTO processed_event(event_id, processed_at) VALUES (?, now())
      ON CONFLICT (event_id) DO NOTHING""", e.eventId()) == 1;
  if (!first) return;                                     // duplicate delivery
  jdbc.update("UPDATE account SET balance = balance + ? WHERE id = ?", e.amount(), e.accountId());
}` },
    { title: 'Ordered producer and blocking retries', lang: 'yaml', code: `spring:
  kafka:
    producer:
      acks: all
      properties:
        enable.idempotence: true                  # default since Kafka clients 3.0
        max.in.flight.requests.per.connection: 5  # ≤ 5 keeps order with idempotence
    consumer:
      value-deserializer: org.springframework.kafka.support.serializer.ErrorHandlingDeserializer
      properties:
        spring.deserializer.value.delegate.class: org.springframework.kafka.support.serializer.JsonDeserializer
# Blocking retries (DefaultErrorHandler + DeadLetterPublishingRecoverer) keep partition order;
# @RetryableTopic does not.` },
    { title: 'CLI: check where keys land', lang: 'bash', code: `# Print partition and key of each record
kafka-console-consumer.sh --bootstrap-server kafka:9092 --topic order-events \\
  --from-beginning --property print.partition=true --property print.key=true \\
  --property print.offset=true --max-messages 20

# Produce keyed test records (key:value)
kafka-console-producer.sh --bootstrap-server kafka:9092 --topic order-events \\
  --property parse.key=true --property key.separator=:` }
  ]
});
