IA.register({
  track: 'kafka',
  slug: 'delivery-semantics',
  title: 'Delivery semantics & exactly-once',
  tagline: 'Whether a crash loses or duplicates a record depends on <b>when you commit the offset relative to doing the work</b>. Commit first: <b>at most once</b>. Work first: <b>at least once</b>. Kafka’s <b>idempotent producer</b> and <b>transactions</b> give <b>exactly once</b>, but only for Kafka-to-Kafka pipelines. Any external side effect (a DB row, an email, a payment) still needs its own idempotency.',
  tldr: {
    problem: 'Duplicate charges after a consumer restart, events that silently vanish when a pod is killed, or a team that turned on “exactly-once” and still sends two emails.',
    model: 'Three layers. <b>Producer → broker</b>: idempotence (producer id + sequence number per partition) removes duplicates from retries. <b>Read-process-write in Kafka</b>: a transaction writes output records <i>and</i> the consumer offsets atomically; <code>read_committed</code> consumers never see aborted output. <b>Kafka → outside world</b>: no Kafka feature helps; use an idempotent consumer (dedupe by event id, upserts) or an outbox.',
    hook: '“Is exactly-once delivery possible?” Exactly-once <i>delivery</i> over an unreliable network is not. Exactly-once <b>processing</b> (the effect happens once) is, by combining retries (at least once) with deduplication or atomic commits.',
    facts: [
      { v: '3.0', l: 'Kafka clients 3.0 made <code>enable.idempotence=true</code> and <code>acks=all</code> the producer defaults' },
      { v: '≤ 5', l: '<code>max.in.flight.requests.per.connection</code> allowed with idempotence: the broker remembers the last 5 batches per producer and partition to detect duplicates and gaps' },
      { v: '60 s', l: 'default <code>transaction.timeout.ms</code>: a transaction open longer is aborted by the coordinator, and it holds back <code>read_committed</code> consumers (the LSO) until then' }
    ]
  },
  intro: {
    what: 'A consumer reads a record, does something with it, and records its progress (commits the offset). A crash can happen between any two of these steps. Depending on the order, the record is then either <b>skipped</b> (lost) or <b>processed again</b> (duplicated). Kafka has features that make the Kafka part exactly-once, but your own side effects must handle repeats.',
    analogy: { icon: '✉️', title: 'Ticking off a to-do list', text: 'You tick “pay the electricity bill” and then pay it: if you are interrupted in between, the bill is never paid (at most once). You pay and then tick it: if interrupted, you might pay twice (at least once). Exactly once means paying and ticking in one atomic step, or having a bank that rejects a second payment with the same reference.' },
    steps: [
      { t: 'At most once', d: 'Commit the offset, then process. A crash after the commit skips the record.', code: 'consumer.commitSync();\nprocess(records);     // crash here → lost' },
      { t: 'At least once (the usual choice)', d: 'Process, then commit. A crash before the commit replays the record.', code: 'process(records);     // crash here → replayed\nconsumer.commitSync();' },
      { t: 'Idempotent producer', d: 'The broker drops duplicate batches caused by producer retries, using a producer id and a sequence number. On by default since 3.0.' },
      { t: 'Transactions', d: 'A producer with a <code>transactional.id</code> writes output records and the consumer offsets in one atomic transaction. Readers with <code>isolation.level=read_committed</code> see all of it or nothing.' },
      { t: 'Outside Kafka, dedupe', d: 'A database write or HTTP call is not part of a Kafka transaction. Store processed event ids or use upserts, so a replay changes nothing.' },
      { t: 'Go deeper', d: 'Dedup tables and ordering: <a href="ordering-idempotency.html">Ordering &amp; idempotent consumers</a>. Reliable publishing from a DB: <a href="outbox-cdc-debezium.html">Outbox &amp; CDC</a>. Spring config: <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.' }
    ],
    widget: 'delivery-semantics-intro',
    terms: [
      ['commit', 'Saving “I have processed up to offset N” for a consumer group.'],
      ['idempotent', 'Doing it twice has the same effect as doing it once.'],
      ['PID / sequence', 'Producer id and a per-partition counter the broker uses to spot duplicate retries.'],
      ['transactional.id', 'A stable name for a transactional producer, so a restarted instance fences its old self.'],
      ['read_committed', 'Consumer setting: skip records of aborted transactions and wait for open ones.'],
      ['zombie', 'An old instance that is still running (e.g. after a long pause) and keeps writing.']
    ]
  },
  visual: {
    title: 'Crash points: where duplicates and losses come from',
    caption: 'Choose a processing strategy and a crash point, then press Run. The consumer processes offsets 0–4 and crashes once while handling offset 2. The bottom row shows the <b>effects</b> downstream: red = duplicate, dashed = lost.'
  },
  gotchas: [
    { trap: 'Auto-commit with asynchronous processing', code: `props.put("enable.auto.commit", "true");   // commits on poll() every 5 s
for (var r : consumer.poll(d)) executor.submit(() -> handle(r));`, why: 'Auto-commit commits the offsets returned by the previous <code>poll()</code>, regardless of whether your worker threads finished. A crash loses records that were committed but not yet handled: at most once, by accident.', fix: 'Commit only offsets whose processing is complete (manual commit after the work, or Spring’s container ack modes). With a thread pool, track completion per partition before committing.' },
    { trap: 'Believing Kafka transactions cover your database', code: `@Transactional("kafkaTransactionManager")
void on(Order o) {
  repo.save(o);                 // NOT rolled back by the Kafka transaction
  kafka.send("invoices", o.id(), invoice(o));
}`, why: 'A Kafka transaction makes Kafka writes (records + offsets) atomic. A DB commit is a separate resource; there is no two-phase commit with Kafka. If the Kafka transaction aborts and the record is replayed, the DB write happens twice.', fix: 'Make the DB write idempotent (dedupe table keyed by event id, upsert) or write the result and the “processed” marker in the same DB transaction and publish via an outbox.' },
    { trap: 'Forgetting <code>isolation.level=read_committed</code> downstream', why: 'The default is <code>read_uncommitted</code>: consumers see records from transactions that later abort, which defeats exactly-once.', fix: 'Set <code>isolation.level=read_committed</code> on every consumer of transactional output. Expect slightly higher end-to-end latency: records become visible only after the commit marker.' },
    { trap: 'A new random <code>transactional.id</code> per instance start', why: 'Zombie fencing works by reusing the same id: <code>initTransactions()</code> bumps the epoch, and the old instance gets <code>ProducerFencedException</code>. With a fresh UUID each start, a paused old instance keeps writing.', fix: 'Derive the id from something stable (e.g. the pod ordinal). Since KIP-447 (Kafka 2.5) one transactional producer per instance is enough, because offsets carry the consumer group metadata for fencing.' },
    { trap: 'Relying on idempotence across producer restarts', why: 'Idempotence dedupes retries within one producer session (one PID). If the app crashes and resends the same business event, it gets a new PID and the broker stores it again.', fix: 'Use a <code>transactional.id</code> for a stable identity, or dedupe on the consumer side with a business event id.' },
    { trap: 'Long-running transactions', why: 'An open transaction holds the <b>last stable offset</b>. <code>read_committed</code> consumers cannot read past it on that partition, so one stuck producer stalls every downstream reader for up to <code>transaction.timeout.ms</code>.', fix: 'Keep transactions short (one poll batch), keep <code>transaction.timeout.ms</code> modest, and alert on consumer lag growing while the partition’s end offset moves.' }
  ],
  scenarios: [
    { title: 'Customers charged twice after a deploy', symptom: 'After every rolling deploy, a handful of payments are captured twice.', diagnose: 'The payment consumer calls the PSP, then the container commits the batch. Logs show the same offsets processed by the old and the new pod.', cause: 'At-least-once delivery: the old pod processed records, was stopped before committing, and the new owner of the partition replayed them. The PSP call had no idempotency key.', fix: 'Send the event id as the PSP idempotency key and record processed ids in the DB with a unique constraint. Also shut down gracefully so the container commits before leaving the group.', fixCode: `INSERT INTO processed_event (event_id) VALUES (:id)
ON CONFLICT (event_id) DO NOTHING;   -- 0 rows → already handled, skip`, lang: 'sql' },
    { title: 'Aggregates are off after a broker failover', symptom: 'A stream job that sums orders per minute reports slightly higher totals after a broker restarted.', diagnose: 'The job’s consumers used the default <code>read_uncommitted</code> while the upstream producer used transactions; aborted batches were included.', cause: 'The upstream producer’s transaction was aborted during failover and retried. Consumers had already counted the aborted records.', fix: 'Set <code>isolation.level=read_committed</code> on the job’s consumers (or <code>processing.guarantee=exactly_once_v2</code> in Kafka Streams, which also sets it).' },
    { title: 'Consumers stuck although messages keep arriving', symptom: 'Lag on one partition climbs for 60 s, then drops to zero at once. Other partitions are fine.', diagnose: 'A transactional producer instance hung mid-transaction (GC pause). The partition’s LSO stayed at the transaction’s first offset.', cause: '<code>read_committed</code> consumers cannot read beyond the LSO. The coordinator aborted the transaction after <code>transaction.timeout.ms</code> (60 s), releasing the partition.', fix: 'Shorter transactions and timeout, and investigate the producer pause. <code>kafka-transactions.sh list</code> / <code>describe</code> show open transactions; <code>abort</code> can end a hanging one.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'The consumer crashes once while handling offset 2, <i>between</i> the two steps. Which offsets get processed for commit-first and for process-first?', code: `import java.util.*;

public class Main {
    static List<Integer> run(boolean commitFirst) {
        List<Integer> processed = new ArrayList<>();
        int committed = 0;                    // next offset to read
        boolean crashed = false;
        for (int attempt = 0; attempt < 2; attempt++) {
            for (int off = committed; off < 5; off++) {
                if (commitFirst) committed = off + 1; else processed.add(off);
                if (off == 2 && !crashed) { crashed = true; break; }   // crash
                if (commitFirst) processed.add(off); else committed = off + 1;
            }
        }
        return processed;
    }

    public static void main(String[] a) {
        System.out.println(run(true) + " " + run(false));
    }
}`, options: ['[0, 1, 3, 4] [0, 1, 2, 2, 3, 4]', '[0, 1, 2, 3, 4] [0, 1, 2, 3, 4]', '[0, 1, 2, 2, 3, 4] [0, 1, 3, 4]', '[0, 1, 3, 4] [0, 1, 3, 4]'], answer: 0, run: true, expect: '[0, 1, 3, 4] [0, 1, 2, 2, 3, 4]', explain: 'Commit-first moved the offset past 2 before doing the work: after the restart, 2 is never processed (<b>at most once</b>). Process-first did the work but not the commit: 2 is processed again (<b>at least once</b>).' },
    { kind: 'predict', q: 'A simplified broker checks producer sequence numbers for one partition. The ack for seq 1 was lost, so the producer retried it; later a batch arrives with seq 4. What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        List<String> log = new ArrayList<>();
        int lastSeq = -1;
        int[] sends = {0, 1, 1, 2, 4};
        StringJoiner out = new StringJoiner(" ");
        for (int seq : sends) {
            if (seq <= lastSeq) out.add("dup" + seq);               // already written: ack, don't append
            else if (seq != lastSeq + 1) out.add("oos" + seq);      // gap: OutOfOrderSequence
            else { log.add("m" + seq); lastSeq = seq; out.add("ok" + seq); }
        }
        System.out.println(out + " | log=" + log);
    }
}`, options: ['ok0 ok1 dup1 ok2 oos4 | log=[m0, m1, m2]', 'ok0 ok1 ok1 ok2 ok4 | log=[m0, m1, m1, m2, m4]', 'ok0 ok1 dup1 ok2 ok4 | log=[m0, m1, m2, m4]', 'ok0 oos1 ok2 | log=[m0, m2]'], answer: 0, run: true, expect: 'ok0 ok1 dup1 ok2 oos4 | log=[m0, m1, m2]', explain: 'The retried seq 1 is recognised as a duplicate and acknowledged without being appended again. Seq 4 after 2 means seq 3 is missing, so the broker rejects it instead of creating a gap. (The real broker caches metadata of the last 5 batches per producer and partition.)' },
    { kind: 'predict', q: 'A transactional consume-transform-produce job writes outputs for offsets 0–2 and calls <code>sendOffsetsToTransaction</code>, then crashes before <code>commitTransaction()</code>. A <code>read_committed</code> consumer of the output topic sees…', options: ['Nothing from that transaction; after restart the job reprocesses 0–2 and commits once', 'Outputs for 0–2 twice', 'Outputs for 0–2 once, and input offsets are committed', 'An exception'], answer: 0, explain: 'The transaction is aborted (by the restarted instance’s <code>initTransactions()</code> or by the timeout). Its output records stay in the log but are skipped by <code>read_committed</code> consumers, and the input offsets were not committed, so processing restarts at 0.' },
    { kind: 'concept', q: 'Which pipeline is exactly-once end to end with Kafka features alone?', options: ['Kafka topic → Kafka Streams (exactly_once_v2) → Kafka topic, read with read_committed', 'Kafka → consumer → Postgres INSERT', 'Kafka → consumer → send email', 'REST API → producer with idempotence → Kafka, with client retries on timeout'], answer: 0, explain: 'Only when input, state and output are all in Kafka can one transaction cover them. The REST case fails because a client retry after a timeout creates a new send that idempotence does not recognise; DB and email need consumer-side idempotency.' },
    { kind: 'concept', q: 'Two instances of a transactional producer use the same <code>transactional.id</code>. The old one was paused by GC, the new one called <code>initTransactions()</code>. What happens when the old one resumes and sends?', options: ['It gets ProducerFencedException: its epoch is older', 'Both write and duplicates appear', 'The new one is fenced', 'The broker merges their transactions'], answer: 0, explain: 'The transaction coordinator bumped the producer epoch for that id. Requests with the old epoch are rejected, so the zombie cannot commit anything.' },
    { kind: 'concept', q: 'What does <code>sendOffsetsToTransaction(offsets, consumer.groupMetadata())</code> do?', options: ['Adds the consumer group’s offset commit to the producer’s transaction, so it commits or aborts with the output records', 'Commits offsets immediately', 'Sends offsets to the output topic', 'Pauses the consumer'], answer: 0, explain: 'The offsets are written to <code>__consumer_offsets</code> as part of the transaction. Passing the group metadata (generation, member id, KIP-447) lets the coordinator fence a consumer that has lost its partitions.' }
  ],
  interview: [
    { q: 'Define at-most-once, at-least-once and exactly-once in Kafka terms.', a: '<ul><li><b>At most once</b>: commit offsets before processing (or <code>acks=0</code> without retries). Crashes lose records, never duplicate.</li><li><b>At least once</b>: process, then commit; producer retries. Crashes duplicate, never lose. The default you should design for.</li><li><b>Exactly once</b>: each record’s effect appears once. In Kafka: idempotent producer + transactions + <code>read_committed</code>, for Kafka-to-Kafka. Elsewhere: at least once + idempotent processing.</li></ul>', lvl: 'core' },
    { q: 'How does the idempotent producer work?', a: '<p>On init the producer gets a <b>producer id (PID)</b> and epoch. Every batch carries a per-partition <b>sequence number</b>. The partition leader stores the last sequence numbers (for the last 5 batches) per PID: a batch with an already-seen sequence is acknowledged without being appended; one with a gap is rejected with <code>OutOfOrderSequenceException</code>. This removes duplicates and reordering caused by retries, with up to 5 in-flight requests. It is on by default since Kafka clients 3.0 (if <code>acks=all</code> and retries are allowed).</p>', lvl: 'core' },
    { q: 'Walk through a Kafka transaction.', a: '<ol><li><code>initTransactions()</code>: the producer finds its <b>transaction coordinator</b> (a broker, chosen by hashing <code>transactional.id</code> to a partition of <code>__transaction_state</code>), gets the PID and bumps the epoch, fencing older instances and aborting their open transaction.</li><li><code>beginTransaction()</code>, then sends: partitions are registered with the coordinator.</li><li><code>sendOffsetsToTransaction()</code>: consumer offsets join the transaction.</li><li><code>commitTransaction()</code>: the coordinator writes PREPARE_COMMIT, then writes <b>COMMIT markers</b> into every involved partition (including <code>__consumer_offsets</code>), then COMPLETE_COMMIT.</li></ol>', lvl: 'deep' },
    { q: 'What do read_committed consumers do differently?', a: '<p>They fetch only up to the <b>last stable offset</b> (LSO): the first offset of the earliest still-open transaction. Records of aborted transactions are filtered out using the abort index (<code>.txnindex</code>). Control records (markers) are never returned to the application. Non-transactional records are visible as usual.</p>', lvl: 'core' },
    { q: 'Why does EOS stop at Kafka’s boundary?', a: '<p>Atomicity is achieved by writing markers into Kafka partitions that Kafka controls. A database, a REST API or an email server cannot participate in that commit, and Kafka does not do XA/2PC. If processing writes to a DB and the Kafka transaction aborts, the record is replayed and the DB write happens again.</p><p>Solutions: idempotent writes (upsert by key, dedupe table with the event id in the same DB transaction), storing offsets in the DB together with the result and seeking on startup, or the outbox pattern for the reverse direction.</p>', lvl: 'core' },
    { q: 'How would you build exactly-once Kafka → Postgres?', a: '<p>Option 1: in one DB transaction, apply the change and insert the event id into <code>processed_event</code> (unique). Replays hit the constraint and are skipped; commit the Kafka offset afterwards (at least once is fine). Option 2: store the partition offsets in a DB table in the same transaction as the results; on startup/assignment, <code>seek()</code> to the stored offsets and never rely on Kafka commits. Both make the DB the source of truth for “done”.</p>', lvl: 'deep' },
    { q: 'What is zombie fencing and why does it matter?', a: '<p>A zombie is an old instance that still thinks it owns work (after a GC pause or network partition) while a replacement already took over. Without fencing both write, producing duplicates. Kafka fences producers by <b>epoch</b> per <code>transactional.id</code>, and since KIP-447 (2.5) fences consumers in transactions by the group <b>generation</b> passed with <code>groupMetadata()</code>.</p>', lvl: 'deep' },
    { q: 'What does processing.guarantee=exactly_once_v2 do in Kafka Streams?', a: '<p>Each stream thread uses one transactional producer: output records, changelog writes for state stores and input offset commits go into one transaction per commit interval. Consumers are set to <code>read_committed</code>. On failure, the task restores state from the changelog to the last committed point. <code>exactly_once_v2</code> (Streams 3.0; formerly <code>exactly_once_beta</code>) needs brokers 2.5+ and replaced the per-task producer of v1, which was removed in 4.0.</p>', lvl: 'deep' },
    { q: 'What does a transaction cost?', a: '<p>Extra round-trips to the coordinator per transaction, commit markers in every partition touched, and higher end-to-end latency (records are visible only after commit, so latency ≈ commit interval). Throughput impact is small with large transactions and grows as transactions get smaller. Open transactions hold the LSO for every <code>read_committed</code> reader.</p>', lvl: 'core' },
    { q: 'Can idempotence alone give exactly-once?', a: '<p>Only for one producer session writing to Kafka: it prevents duplicates from internal retries. It does not cover application-level resends (e.g. after a crash or a timeout where your code calls <code>send</code> again), writes to several partitions atomically, or the consumer side.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Consume-transform-produce with transactions', lang: 'java', code: `producer.initTransactions();                               // fences older instances
while (running) {
  ConsumerRecords<String, String> recs = consumer.poll(Duration.ofMillis(200));
  if (recs.isEmpty()) continue;
  producer.beginTransaction();
  try {
    Map<TopicPartition, OffsetAndMetadata> offsets = new HashMap<>();
    for (var r : recs) {
      producer.send(new ProducerRecord<>("invoices", r.key(), toInvoice(r.value())));
      offsets.put(new TopicPartition(r.topic(), r.partition()), new OffsetAndMetadata(r.offset() + 1));
    }
    producer.sendOffsetsToTransaction(offsets, consumer.groupMetadata());
    producer.commitTransaction();
  } catch (ProducerFencedException e) {
    producer.close(); throw e;                               // a newer instance took over
  } catch (KafkaException e) {
    producer.abortTransaction();
    rewindToLastCommitted(consumer);                         // seek back and retry the batch
  }
}`, note: 'Consumer config: <code>enable.auto.commit=false</code>, <code>isolation.level=read_committed</code>. Producer: <code>transactional.id</code> stable per instance.' },
    { title: 'Spring Boot: transactional listener', lang: 'yaml', code: `spring:
  kafka:
    producer:
      transaction-id-prefix: invoicer-\${HOSTNAME}-   # enables KafkaTransactionManager
      acks: all
    consumer:
      enable-auto-commit: false
      isolation-level: read_committed
    listener:
      ack-mode: record
# The listener container starts a Kafka transaction per delivery;
# KafkaTemplate.send() inside the listener joins it, and offsets
# are sent to the same transaction.` },
    { title: 'Idempotent DB consumer', lang: 'java', code: `@KafkaListener(topics = "payments")
@Transactional                                   // DB transaction, not Kafka
public void on(PaymentRequested e) {
  int fresh = jdbc.update("""
      INSERT INTO processed_event(event_id) VALUES (?)
      ON CONFLICT (event_id) DO NOTHING""", e.eventId());
  if (fresh == 0) return;                        // replay: already applied
  ledger.debit(e.accountId(), e.amount());
  psp.capture(e.paymentId(), e.amount(), /* idempotency key */ e.eventId());
}` },
    { title: 'CLI: inspect transactions', lang: 'bash', code: `kafka-transactions.sh --bootstrap-server kafka:9092 list
kafka-transactions.sh --bootstrap-server kafka:9092 describe --transactional-id invoicer-0
# find transactions blocking the LSO on a partition
kafka-transactions.sh --bootstrap-server kafka:9092 find-hanging --broker-id 1

kafka-console-consumer.sh --bootstrap-server kafka:9092 --topic invoices \\
  --isolation-level read_committed --from-beginning` }
  ]
});
