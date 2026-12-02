IA.register({
  track: 'kafka',
  slug: 'topics-partitions-offsets',
  title: 'Topics, partitions & offsets',
  lang: 'java',
  tagline: 'A topic is split into <b>partitions</b>: the unit of ordering, parallelism and storage. The record key picks the partition (<code>murmur2(key) % partitions</code>), each partition numbers its records with <b>offsets</b>, and consumers <b>commit</b> the next offset to read. Most production surprises start in one of those three sentences.',
  tldr: {
    problem: 'Events for one customer are processed out of order, adding partitions reshuffles keys, and auto-commit loses or duplicates records after a crash.',
    model: 'Order exists <b>per partition</b> only. Same key → same partition, <i>as long as the partition count doesn’t change</i>. A committed offset means “everything before this is done”.',
    hook: 'Pick the partition count for your peak consumer parallelism up front, choose keys that spread load, and commit only after processing.',
    facts: [
      { v: 'murmur2', l: 'hash the default partitioner applies to the serialized key; <code>null</code> keys use the sticky partitioner' },
      { v: '5 s', l: '<code>auto.commit.interval.ms</code> default with <code>enable.auto.commit=true</code>' },
      { v: '1:1', l: 'max useful consumers per partition within one group; extra consumers sit idle' }
    ]
  },
  intro: {
    what: 'A <b>topic</b> (like <code>orders</code>) is divided into <b>partitions</b>, each an independent ordered log stored on a broker. When you send a record with a <b>key</b>, Kafka hashes the key to choose the partition, so all records with that key line up in one place, in order. Each record gets an <b>offset</b>, its position in that partition. Consumers save (<b>commit</b>) the offset they have reached so they can continue after a restart.',
    analogy: { icon: '🏦', title: 'Bank counters with numbered tickets', text: 'Customers are sent to a counter by the first letter of their surname (key → partition). Each counter calls its own numbers 0, 1, 2… (offsets). Your requests are handled in order at your counter, but there is no order between counters. Open a new counter and the letter ranges change.' },
    steps: [
      { t: 'Key → partition', d: 'Hash of the key modulo the number of partitions. No key: the producer fills one partition’s batch, then moves on (sticky).' },
      { t: 'Offset per partition', d: 'Partition 0 and partition 1 each start at offset 0. An offset alone doesn’t identify a record; (topic, partition, offset) does.' },
      { t: 'Consume and commit', d: 'After processing, the consumer commits offset+1, the next record it wants.', code: 'consumer.commitSync(Map.of(tp, new OffsetAndMetadata(last + 1)));' },
      { t: 'Partitions = parallelism', d: 'Within a group, one partition is read by one consumer. 6 partitions → at most 6 busy consumers.' }
    ],
    widget: 'topics-partitions-offsets-intro',
    terms: [
      ['partition', 'An ordered, append-only log; a topic has one or more. Replicated across brokers.'],
      ['key', 'Optional bytes on a record used to choose the partition and for compaction.'],
      ['offset', 'Position of a record within one partition.'],
      ['committed offset', 'The next offset a group will read after a restart, stored in <code>__consumer_offsets</code>.'],
      ['log end offset', 'The offset the next appended record will get. Lag = log end − committed.']
    ]
  },
  visual: {
    title: 'Where does each key land?',
    caption: 'Keys are hashed with Kafka’s real murmur2. Type a key to see its partition, then switch the partition count: the <b style="color:var(--err)">red</b> keys moved, which breaks per-key ordering for in-flight data.'
  },
  gotchas: [
    { trap: 'Increasing partitions on a keyed topic', code: 'kafka-topics.sh --alter --topic orders --partitions 12', lang: 'bash', why: 'The mapping is <code>hash % n</code>. Changing n sends most keys to a new partition, while their older events remain in the old one. A consumer can process a new event for order 42 before an old one still queued elsewhere. Partitions can never be decreased.', fix: 'Over-provision partitions at creation for expected peak (e.g. 12–48 rather than 3). If you must grow, create a new topic and migrate, or drain producers first.' },
    { trap: 'Hot partitions from skewed keys', why: 'A key like <code>tenantId</code> where one tenant is 60% of traffic puts 60% on one partition and one consumer. Adding partitions does not help.', fix: 'Use a finer key (<code>tenantId:orderId</code>) if per-tenant ordering is not needed, or salt the hot key. Monitor per-partition bytes-in and lag.' },
    { trap: 'Auto commit with async processing', code: 'props.put("enable.auto.commit", "true");\nfor (var r : consumer.poll(d)) executor.submit(() -> handle(r));', why: 'Auto commit runs inside <code>poll()</code> and commits the position of everything <i>returned</i> by the previous poll, processed or not. A crash loses the records still in the executor.', fix: 'Process synchronously before the next poll, or disable auto commit and commit offsets yourself after processing completes (per partition, in order).' },
    { trap: 'Committing the offset of the last record instead of +1', why: 'The committed offset is the <b>next</b> record to read. Committing <code>r.offset()</code> re-delivers the last record after every restart.', fix: 'Commit <code>r.offset() + 1</code>, or use <code>commitSync()</code> with no arguments, which commits the current positions.' },
    { trap: 'Expecting offsets to be contiguous', why: 'Transaction markers, compaction and aborted transactional records leave gaps. Code that computes “count = end − start” or expects offset+1 to exist is wrong.', fix: 'Treat offsets as opaque, increasing positions. Count records you actually receive.' },
    { trap: 'Same key, different serializer', why: 'The partitioner hashes the <b>serialized</b> bytes. A Java <code>Long</code> 42 and the String <code>"42"</code> hash differently, and so do non-Java clients with another partitioner (librdkafka defaults to CRC32-based <code>consistent_random</code>).', fix: 'Agree on the key type and format across producers. Set librdkafka <code>partitioner=murmur2_random</code> to match Java.' }
  ],
  scenarios: [
    { title: 'Refund processed before the payment it refunds',
      symptom: 'Ledger shows a refund for an order with no captured payment; minutes later the payment appears.',
      cause: 'The producer used no key, so <code>PaymentCaptured</code> and <code>RefundIssued</code> for the same order landed in different partitions, consumed by different consumers at different speeds.',
      fix: 'Key every event by the aggregate id (<code>orderId</code>). Ordering only exists within a partition.' },
    { title: 'Scaling consumers did nothing',
      symptom: 'Lag keeps growing; ops scale the deployment from 4 to 12 pods but throughput stays flat.',
      diagnose: '<code>kafka-consumer-groups.sh --describe</code> shows 4 partitions and 8 consumers with no assignment.',
      cause: 'The topic has 4 partitions. One partition is consumed by at most one member of a group.',
      fix: 'Create the topic with more partitions (planning for key remapping), or parallelize inside each consumer (e.g. Confluent parallel-consumer keyed by record key).' },
    { title: 'Duplicate emails after every deploy',
      symptom: 'Each rolling deploy re-sends a few hundred notification emails.',
      cause: 'Offsets were committed every 5 s (auto commit). On shutdown, records processed since the last commit were re-delivered to the new owner.',
      fix: 'Commit on partition revocation (<code>ConsumerRebalanceListener.onPartitionsRevoked</code>) and on shutdown, and make the email send idempotent with a dedup key (event id) stored in the DB.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Kafka’s murmur2 partitioner, 1,000 keys, the topic goes from 6 to 8 partitions. How many keys move?', code: `import java.nio.charset.StandardCharsets;
public class Main {
  static int murmur2(byte[] d) {
    int len = d.length, m = 0x5bd1e995, r = 24, h = 0x9747b28c ^ len;
    int len4 = len / 4;
    for (int i = 0; i < len4; i++) {
      int i4 = i * 4;
      int k = (d[i4] & 0xff) + ((d[i4 + 1] & 0xff) << 8) + ((d[i4 + 2] & 0xff) << 16) + ((d[i4 + 3] & 0xff) << 24);
      k *= m; k ^= k >>> r; k *= m; h *= m; h ^= k;
    }
    switch (len % 4) {
      case 3: h ^= (d[(len & ~3) + 2] & 0xff) << 16;
      case 2: h ^= (d[(len & ~3) + 1] & 0xff) << 8;
      case 1: h ^= d[len & ~3] & 0xff; h *= m;
    }
    h ^= h >>> 13; h *= m; h ^= h >>> 15;
    return h;
  }
  static int partition(String key, int n) {
    return (murmur2(key.getBytes(StandardCharsets.UTF_8)) & 0x7fffffff) % n;
  }
  public static void main(String[] a) {
    int moved = 0;
    for (int i = 0; i < 1000; i++) {
      String k = "user-" + i;
      if (partition(k, 6) != partition(k, 8)) moved++;
    }
    System.out.println(moved);
  }
}`, options: ['0: hashing is stable', 'about 250 (only the new partitions take keys)', '744', '1000'], answer: 2, explain: 'Modulo hashing is not consistent hashing. A key stays only if <code>h % 6 == h % 8</code>, which holds for about a quarter of hashes. Here <b>744</b> of 1,000 keys move.', run: true, expect: '744' },
    { kind: 'predict', q: 'The consumer processes offsets 0–2 of a 5-record batch, then crashes before committing. What has been processed after restart?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    int committed = 0;
    List<Integer> processed = new ArrayList<>();
    for (int off = committed; off < committed + 5; off++) {   // run 1
      if (off == 3) break;                                     // crash
      processed.add(off);
    }
    for (int off = committed; off < committed + 5; off++) processed.add(off);  // run 2
    committed += 5;
    System.out.println(processed + " committed=" + committed);
  }
}`, options: ['[0, 1, 2, 3, 4] committed=5', '[0, 1, 2, 0, 1, 2, 3, 4] committed=5', '[0, 1, 2] committed=3', '[3, 4] committed=5'], answer: 1, explain: 'Commit-after-processing is <b>at-least-once</b>: 0–2 are processed twice. Make handlers idempotent.', run: true, expect: '[0, 1, 2, 0, 1, 2, 3, 4] committed=5' },
    { kind: 'predict', q: 'Auto commit with records handed to an async worker. What is lost?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    long committed = 0, position;
    Deque<Long> worker = new ArrayDeque<>();
    for (long o = 0; o < 5; o++) worker.add(o);   // poll() returned 0..4, handed to an executor
    position = 5;
    List<Long> done = new ArrayList<>();
    for (int i = 0; i < 3; i++) done.add(worker.poll());
    committed = position;                          // next poll(): auto-commit of position
    // process crashes: the executor's queue is gone
    System.out.println("restart at " + committed + ", lost " + worker);
  }
}`, options: ['restart at 3, lost []', 'restart at 5, lost [3, 4]', 'restart at 0, lost []', 'restart at 5, lost []'], answer: 1, explain: 'Auto commit commits what <code>poll()</code> returned, not what you finished. With async processing it becomes <b>at-most-once</b>: 3 and 4 are never processed.', run: true, expect: 'restart at 5, lost [3, 4]' },
    { kind: 'concept', q: 'A topic has 6 partitions; a group has 8 consumers. How many consumers receive records?', options: ['8', '6', '1', '4'], answer: 1, explain: 'Each partition is assigned to exactly one member of a group; two consumers stay idle (hot standbys).' },
    { kind: 'concept', q: 'You commit offset 100 for partition 3. What does it mean?', options: ['Record 100 was processed', 'Records up to 99 are processed; 100 is the next to read', 'The group has read 100 records in total', 'Partition 3 has 100 records'], answer: 1, explain: 'A committed offset is the position to resume from.' },
    { kind: 'concept', q: 'Records are sent with <code>key = null</code> on Kafka 3.x+. How are they spread?', options: ['Round-robin, one record per partition', 'Sticky: fill a batch for one partition, then switch', 'All to partition 0', 'By record value hash'], answer: 1, explain: 'Since 2.4 (KIP-480) the sticky partitioner improves batching; since 3.3 (KIP-794) the choice also adapts to broker load.' }
  ],
  interview: [
    { q: 'How do you choose the number of partitions?', a: '<p>From target throughput (≈ max(throughput / per-partition producer rate, throughput / per-partition consumer rate)) and the max consumer parallelism you will need, with headroom because increasing later remaps keys. Costs of too many: more files and replication work per broker, longer leader elections, more memory in clients. Tens to low hundreds per topic is typical; KRaft clusters handle far more partitions overall than ZooKeeper did.</p>', lvl: 'core' },
    { q: 'How does Kafka guarantee ordering?', a: '<p>Only within a partition: records are appended and read in offset order. To order all events of an entity, key them by its id. Producer retries can still reorder unless the idempotent producer is on (default since 3.0) with <code>max.in.flight.requests.per.connection ≤ 5</code>.</p>', lvl: 'core' },
    { q: 'What happens to key ordering when you add partitions?', a: '<p>New records for a key may go to a different partition while older ones are still unconsumed in the old one, so consumers can see them out of order. Existing data is not moved. Partitions cannot be reduced.</p>', lvl: 'core' },
    { q: 'Explain the default partitioner.', a: '<ul><li>Explicit partition on the record: used as is.</li><li>Key present: <code>toPositive(murmur2(keyBytes)) % numPartitions</code>.</li><li>No key: sticky partitioning (KIP-480), adaptive to broker latency since 3.3 (KIP-794); <code>partitioner.ignore.keys</code> can force this for keyed records.</li></ul>', lvl: 'deep' },
    { q: 'Auto commit vs manual commit?', a: '<p>Auto commit (every 5 s inside <code>poll()</code>) is at-least-once if you process synchronously within the poll loop, but at-most-once if processing is async, and it duplicates up to 5 s of work on a crash. Manual <code>commitSync</code>/<code>commitAsync</code> after processing gives control; commit on revocation during rebalances.</p>', lvl: 'core' },
    { q: 'Where are offsets stored, and can you store them elsewhere?', a: '<p>By default in <code>__consumer_offsets</code>, a compacted internal topic keyed by (group, topic, partition). You can store them in your own DB in the same transaction as your output and <code>seek()</code> on assignment: exactly-once relative to that DB.</p>', lvl: 'deep' },
    { q: 'What is consumer lag and how do you measure it?', a: '<p>Log end offset minus committed offset, per partition. Measure with <code>kafka-consumer-groups.sh --describe</code>, Burrow, or the consumer’s <code>records-lag-max</code> metric. Alert on lag converted to time (how old is the oldest unprocessed record), not raw count.</p>', lvl: 'core' },
    { q: 'Why might offsets have gaps?', a: '<p>Transactional producers write commit/abort markers that take an offset; aborted records are skipped by read_committed consumers; compaction removes records. Code must not assume offset+1 exists.</p>', lvl: 'deep' },
    { q: 'How do you parallelize beyond the partition count?', a: '<p>Process records from one partition concurrently while preserving per-key order (Confluent parallel-consumer, or a key-hashed worker pool), and commit only the contiguous processed prefix. Or Kafka 4.x share groups. Detail on Spring options: <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Manual commit after processing', lang: 'java', code: `props.put("enable.auto.commit", "false");
try (var c = new KafkaConsumer<String, String>(props)) {
  c.subscribe(List.of("orders"));
  while (running) {
    var recs = c.poll(Duration.ofMillis(500));
    for (var tp : recs.partitions()) {
      var list = recs.records(tp);
      for (var r : list) handle(r);              // idempotent
      long next = list.get(list.size() - 1).offset() + 1;
      c.commitSync(Map.of(tp, new OffsetAndMetadata(next)));
    }
  }
}` },
    { title: 'Spring Boot', lang: 'yaml', code: `spring:
  kafka:
    consumer:
      enable-auto-commit: false
    listener:
      ack-mode: record        # or batch (the default)
    admin:
      auto-create: true` , note: 'Spring commits for you according to <code>ack-mode</code>; see <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.' },
    { title: 'CLI', lang: 'bash', code: `kafka-topics.sh --bootstrap-server b1:9092 --describe --topic orders
kafka-get-offsets.sh --bootstrap-server b1:9092 --topic orders   # log end offsets (3.x+)
kafka-consumer-groups.sh --bootstrap-server b1:9092 --describe --group billing
# TOPIC  PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG  CONSUMER-ID ...` }
  ]
});
