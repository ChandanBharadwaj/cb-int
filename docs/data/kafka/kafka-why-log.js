IA.register({
  track: 'kafka',
  slug: 'kafka-why-log',
  title: 'Why a log? Kafka vs a queue',
  lang: 'java',
  tagline: 'A queue hands each message to one worker and forgets it. Kafka writes every event to an <b>append-only log</b>, keeps it for days, and lets any number of consumers read it <b>at their own position</b>. Replay, fan-out and ordering fall out of that one decision.',
  tldr: {
    problem: 'With a classic queue, a new consumer cannot see yesterday’s events, a bug in a consumer cannot be fixed by re-reading, and every extra subscriber needs its own copy of every message.',
    model: 'A topic is a set of <b>append-only, ordered logs</b> (partitions). Producers append to the end. Each record gets an <b>offset</b>. Consumers <b>pull</b> and remember the next offset to read; the broker deletes data by <b>retention</b>, not by consumption.',
    hook: 'Reading does not remove anything. A consumer is just a number (its offset), so adding a consumer is free and replay is “set the number back”.',
    facts: [
      { v: '7 days', l: 'default retention (<code>log.retention.hours=168</code>), regardless of whether anyone read the data' },
      { v: 'O(1)', l: 'append and sequential read: the broker never searches or deletes individual messages' },
      { v: '1 int', l: 'per consumer group per partition is all the broker stores about a consumer: its committed offset' }
    ]
  },
  intro: {
    what: '<b>Apache Kafka</b> is a distributed <b>event log</b>. Services write events (“order placed”, “payment captured”) to a <b>topic</b>, and other services read them. Unlike a to-do queue, events are not deleted when read: they stay for a configured time, so many readers can process the same events independently, and a reader can go back and read them again.',
    analogy: { icon: '📒', title: 'A ship’s logbook vs a ticket dispenser', text: 'A ticket dispenser (queue) gives each ticket to one person and it is gone. A logbook (Kafka) is written line after line; anyone can read it, each with a bookmark at their own page. Tearing out old pages happens on a schedule (retention), not when someone has read them.' },
    steps: [
      { t: 'Producers append', d: 'Each new event goes to the end of the log and gets the next number, its offset.' },
      { t: 'Consumers pull', d: 'A consumer asks “give me records from offset 42”. The broker does not push; slow consumers just fall behind.' },
      { t: 'Each consumer keeps a bookmark', d: 'The committed offset. Billing can be at 1,000 while analytics is at 200.' },
      { t: 'Retention deletes, not reading', d: 'Old segments are deleted after a time or size limit (or compacted by key).', code: 'kafka-configs.sh --alter --entity-type topics --entity-name orders \\\n  --add-config retention.ms=604800000', lang: 'bash' },
      { t: 'Replay = move the bookmark back', d: 'Fix a bug, reset the offset, reprocess.' }
    ],
    widget: 'kafka-why-log-intro',
    terms: [
      ['topic', 'A named stream of events, e.g. <code>orders</code>. Split into partitions.'],
      ['offset', 'The position of a record in a partition: 0, 1, 2… Never reused.'],
      ['consumer group', 'A set of consumers sharing the work of reading a topic, with one shared bookmark per partition.'],
      ['retention', 'How long (or how much) data the broker keeps before deleting old segments.'],
      ['pull model', 'Consumers request data at their own pace; the broker does not track who has seen what beyond offsets.']
    ]
  },
  visual: {
    title: 'One log, many readers',
    caption: 'Producers append; two consumer groups read the same partition at their own offsets. Press <b>Retention</b> to delete the oldest segment and <b>Replay</b> to rewind a group. Nothing is removed when it is read.'
  },
  gotchas: [
    { trap: 'Treating Kafka as a per-message work queue', why: 'A consumer group has no per-message ack or redelivery. A consumer commits an <i>offset</i>, which acknowledges everything before it. One poison message blocks the partition behind it.', fix: 'Design for per-partition progress: retry topics or a dead-letter topic for failures (see <a href="../spring/kafka-messaging.html">Kafka with Spring</a>). Share groups (KIP-932, production-ready since Kafka 4.2) add queue-style consumption.' },
    { trap: 'Expecting a global order across the topic', why: 'Order is guaranteed only <b>within a partition</b>. Two events for the same order in different partitions can be processed in any order.', fix: 'Use a key (e.g. <code>orderId</code>) so all events of one entity go to the same partition.' },
    { trap: 'Assuming retention waits for slow consumers', code: 'retention.ms=86400000  # 1 day\n# consumer down for 2 days', lang: 'bash', why: 'Retention is time/size based. If a consumer is offline longer than retention, its committed offset points at deleted data. With <code>auto.offset.reset=latest</code> (default) it silently skips to the end.', fix: 'Size retention for your worst outage plus margin, alert on lag in time units, and choose <code>auto.offset.reset</code> deliberately.' },
    { trap: 'Expecting a “delete message” API for one event', why: 'Records are immutable. You cannot delete offset 1234; segments are deleted whole. (GDPR erasure needs compaction with a tombstone, crypto-shredding, or <code>kafka-delete-records</code> which deletes everything before an offset.)', fix: 'Design erasure up front: keyed compacted topics with tombstones, or encrypt personal data with per-user keys.' },
    { trap: 'Expecting log compaction to keep history', why: '<code>cleanup.policy=compact</code> keeps only the <b>latest value per key</b>. It is a table snapshot, not an audit log.', fix: 'Use delete retention for event history, compaction for “current state” topics (changelogs, CDC snapshots).' }
  ],
  scenarios: [
    { title: 'New analytics service needs last week’s orders',
      symptom: 'A team builds a recommendation service and needs historical events. With RabbitMQ, the events were consumed and gone.',
      fix: 'On Kafka, the new service joins with a <b>new group id</b> and <code>auto.offset.reset=earliest</code>: it reads the full retained history without affecting other consumers. For longer history, use tiered storage or a compacted topic.',
      fixCode: 'kafka-console-consumer.sh --bootstrap-server b1:9092 \\\n  --topic orders --group reco-v1 --from-beginning', lang: 'bash' },
    { title: 'A bug corrupted three hours of projections',
      symptom: 'A deploy wrote wrong totals to the read model between 09:00 and 12:00.',
      cause: 'Logic bug in the consumer; the events themselves are correct.',
      fix: 'Deploy the fix, stop the group, reset offsets to 09:00 and let it reprocess. The consumer must be idempotent (upserts) because records after 09:00 are processed twice.',
      fixCode: 'kafka-consumer-groups.sh --bootstrap-server b1:9092 --group projections \\\n  --topic orders --reset-offsets --to-datetime 2026-11-30T09:00:00.000 --execute', lang: 'bash' },
    { title: 'Consumer was down over a long weekend and “lost” events',
      symptom: 'After restart, the consumer starts at the latest offset; Friday–Sunday events never processed.',
      cause: 'Retention was 2 days. Its committed offset was older than the log start offset, so <code>auto.offset.reset=latest</code> applied.',
      fix: 'Longer retention, lag alerting in minutes not records, and <code>auto.offset.reset=earliest</code> (or <code>none</code> to fail loudly).' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Two consumer groups read the same log. What does this print?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    List<String> log = new ArrayList<>(List.of("e0", "e1", "e2", "e3"));
    Map<String, Integer> offset = new HashMap<>(Map.of("billing", 0, "search", 0));
    StringBuilder out = new StringBuilder();
    int b = offset.get("billing");
    for (int i = 0; i < 3; i++) out.append(log.get(b++));
    offset.put("billing", b);
    out.append(" ").append(log.get(offset.get("search")));
    System.out.println(out + " " + log.size() + " " + offset.get("billing"));
  }
}`, options: ['e0e1e2 e3 1 3', 'e0e1e2 e0 4 3', 'e0e1e2 e0 4 2', 'e0e1e2 e3 4 3'], answer: 1, explain: 'Reading does not remove records (size stays 4) and each group has its own offset: search still starts at e0. Billing’s offset is the <b>next</b> record to read: 3.', run: true, expect: 'e0e1e2 e0 4 3' },
    { kind: 'predict', q: 'A queue vs a log, each with two readers. What is printed?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    Deque<Integer> queue = new ArrayDeque<>(List.of(1, 2, 3, 4));
    int w1 = 0, w2 = 0;
    while (!queue.isEmpty()) { queue.poll(); w1++; if (!queue.isEmpty()) { queue.poll(); w2++; } }

    List<Integer> log = List.of(1, 2, 3, 4);
    int g1 = 0, g2 = 0;
    for (int off = 0; off < log.size(); off++) g1++;
    for (int off = 0; off < log.size(); off++) g2++;
    System.out.println("queue " + (w1 + w2) + " log " + (g1 + g2));
  }
}`, options: ['queue 4 log 4', 'queue 8 log 8', 'queue 4 log 8', 'queue 8 log 4'], answer: 2, explain: 'Workers on a queue share the messages: 4 deliveries in total. Two groups on a log each read everything: 8. (Two consumers in the <i>same</i> group would share partitions like queue workers.)', run: true, expect: 'queue 4 log 8' },
    { kind: 'predict', q: 'Retention deleted old segments while the consumer was away. Where does it resume?', code: `public class Main {
  public static void main(String[] a) {
    long logStart = 0, logEnd = 10, committed = 3;
    String reset = "earliest";
    logStart = 6;                         // retention deleted offsets 0..5
    long next = committed;
    if (committed < logStart || committed > logEnd) {
      next = reset.equals("earliest") ? logStart : logEnd;
    }
    System.out.println("resume at " + next + ", skipped " + (next - committed));
  }
}`, options: ['resume at 3, skipped 0', 'resume at 6, skipped 3', 'resume at 10, skipped 7', 'resume at 0, skipped -3'], answer: 1, explain: 'Offset 3 is out of range, so <code>auto.offset.reset</code> applies. <code>earliest</code> jumps to the log start (6): records 3–5 are gone. With the default <code>latest</code> it would skip to 10.', run: true, expect: 'resume at 6, skipped 3' },
    { kind: 'concept', q: 'Why does Kafka use a pull model rather than pushing to consumers?', options: ['Push is impossible over TCP', 'Consumers control their pace and batch size; a slow consumer only builds lag instead of being overwhelmed', 'Pull is lower latency in all cases', 'Brokers have no network threads'], answer: 1, explain: 'Pull gives natural back-pressure and lets consumers fetch large batches. Long polling (<code>fetch.max.wait.ms</code>) keeps latency low when idle.' },
    { kind: 'concept', q: 'What does the broker store per consumer group?', options: ['Which messages each consumer has acked', 'A committed offset per partition (in <code>__consumer_offsets</code>)', 'A copy of every message', 'Nothing'], answer: 1, explain: 'One number per group per partition, stored in the internal compacted topic <code>__consumer_offsets</code>. That is why many groups are cheap.' },
    { kind: 'concept', q: 'Which use case fits a classic queue (e.g. SQS) better than Kafka?', options: ['Event sourcing', 'Replaying a week of events', 'Independent per-message retries with visibility timeouts, without caring about order', 'Fan-out to 10 services'], answer: 2, explain: 'Per-message ack/redelivery is what queues are built for. Kafka’s offset model makes that awkward; share groups (production-ready since 4.2) narrow the gap with per-record acks.' }
  ],
  interview: [
    { q: 'What is the difference between Kafka and a traditional message queue?', a: '<p>A queue deletes a message once a consumer acks it; each message goes to one consumer. Kafka keeps an append-only log for a retention period; consumers track offsets and can re-read. Consequences: cheap fan-out (many groups), replay, per-partition ordering, but no per-message ack or priority, and work distribution limited by partition count.</p>', lvl: 'core' },
    { q: 'Why is Kafka fast?', a: '<ul><li>Sequential appends and reads on disk, heavy use of the OS page cache.</li><li>Batching end to end (producer batches stored and sent as-is).</li><li>Zero-copy <code>sendfile</code> from page cache to socket (without TLS).</li><li>No per-message bookkeeping: consumers are offsets.</li><li>Partitions spread load across brokers and disks.</li></ul>', lvl: 'core' },
    { q: 'What is an offset and who stores it?', a: '<p>A monotonically increasing position of a record within a partition. The consumer group commits “the next offset to read” per partition to the broker’s <code>__consumer_offsets</code> topic (or the app stores offsets itself, e.g. in the same DB transaction as its output).</p>', lvl: 'core' },
    { q: 'How do retention and compaction differ?', a: '<p><code>cleanup.policy=delete</code> drops whole segments older than <code>retention.ms</code> or beyond <code>retention.bytes</code>. <code>compact</code> keeps the latest record per key (and removes keys with tombstones after <code>delete.retention.ms</code>). They can be combined (<code>compact,delete</code>).</p>', lvl: 'core' },
    { q: 'How would you reprocess data after a consumer bug?', a: '<p>Stop the group, <code>kafka-consumer-groups.sh --reset-offsets --to-datetime</code> (or <code>--shift-by</code>, <code>--to-offset</code>), restart. Alternatively deploy a new group id. The consumer must be idempotent since it will see some records twice.</p>', lvl: 'core' },
    { q: 'What happens when a consumer’s committed offset has been deleted by retention?', a: '<p>The fetch returns <code>OFFSET_OUT_OF_RANGE</code> and <code>auto.offset.reset</code> decides: <code>latest</code> (default) skips to the end, <code>earliest</code> to the log start, <code>none</code> throws. Silent data loss is the default, so monitor lag in time.</p>', lvl: 'deep' },
    { q: 'When is Kafka the wrong tool?', a: '<p>Low-volume task queues with per-message retry and delay, request/reply RPC, priority queues, complex routing (RabbitMQ exchanges), or when you need to delete individual messages. Also when ops cost outweighs benefit for a small system.</p>', lvl: 'core' },
    { q: 'How do you get “queue semantics” from Kafka?', a: '<p>Put workers in one consumer group: each partition goes to one consumer, so each record is processed once by the group. Parallelism is capped by partitions. Share groups (KIP-932: early access in 4.0, production-ready in 4.2) add per-record acks and remove the partition cap.</p>', lvl: 'deep' },
    { q: 'Why is “the log” a good integration backbone?', a: '<p>It decouples producers from consumers in time and number, gives every consumer the same ordered history, and makes state rebuildable (event sourcing, CDC, materialized views). See the <a href="../../cb-sys-design/system-design/systems/kafka-internals.html">Kafka internals design page</a>.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Minimal Java consumer', lang: 'java', code: `Properties p = new Properties();
p.put("bootstrap.servers", "b1:9092");
p.put("group.id", "billing");
p.put("auto.offset.reset", "earliest");   // default is latest
p.put("key.deserializer", StringDeserializer.class.getName());
p.put("value.deserializer", StringDeserializer.class.getName());

try (var c = new KafkaConsumer<String, String>(p)) {
  c.subscribe(List.of("orders"));
  while (true) {
    for (var r : c.poll(Duration.ofMillis(500)))
      System.out.printf("p%d@%d %s%n", r.partition(), r.offset(), r.value());
  }
}` },
    { title: 'Spring Boot consumer', lang: 'yaml', code: `spring:
  kafka:
    bootstrap-servers: b1:9092
    consumer:
      group-id: billing
      auto-offset-reset: earliest`, note: 'Listener containers, ack modes and error handling: <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.' },
    { title: 'CLI: inspect and replay', lang: 'bash', code: `kafka-topics.sh --bootstrap-server b1:9092 --create --topic orders \\
  --partitions 6 --replication-factor 3 --config retention.ms=604800000
kafka-console-producer.sh --bootstrap-server b1:9092 --topic orders
kafka-consumer-groups.sh --bootstrap-server b1:9092 --describe --group billing
kafka-consumer-groups.sh --bootstrap-server b1:9092 --group billing --topic orders \\
  --reset-offsets --to-earliest --execute` }
  ]
});
