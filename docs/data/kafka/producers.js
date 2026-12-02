IA.register({
  track: 'kafka',
  slug: 'producers',
  title: 'Producers',
  lang: 'java',
  tagline: '<code>send()</code> does not send. It serializes, picks a partition and drops the record into a per-partition <b>batch</b>; a background sender ships batches when they are full or <code>linger.ms</code> runs out, and <code>acks</code> decides when the broker says “done”. Durability, latency, ordering and duplicates are all producer settings.',
  tldr: {
    problem: 'Lost events with <code>acks=1</code> during a leader failover, reordered events after retries, duplicates after timeouts, and tiny one-record requests that melt brokers.',
    model: '<b>Accumulator → sender → broker</b>. Batches per partition fill until <code>batch.size</code> bytes or <code>linger.ms</code>. <code>acks=all</code> waits for all in-sync replicas. The <b>idempotent producer</b> (default since 3.0) tags batches with producer id + sequence so retries can’t duplicate or reorder.',
    hook: 'Defaults since Kafka 3.0 are safe: <code>acks=all</code>, <code>enable.idempotence=true</code>. Tuning is mostly <code>linger.ms</code>, <code>batch.size</code> and compression for throughput.',
    facts: [
      { v: 'acks=all', l: 'default since 3.0 (was <code>1</code>); durable only together with <code>min.insync.replicas≥2</code> on the topic' },
      { v: '5 ms', l: '<code>linger.ms</code> default since Kafka 4.0 (KIP-1030); it was 0 before' },
      { v: '16 KB', l: '<code>batch.size</code> default per partition; <code>buffer.memory</code> 32 MB total' }
    ]
  },
  intro: {
    what: 'A <b>producer</b> is the client that writes records to Kafka. To be fast, it doesn’t send each record on its own: it groups records going to the same partition into <b>batches</b> and sends a batch per request. To be safe, it waits for the broker to <b>acknowledge</b> the write, and retries if something fails.',
    analogy: { icon: '🚐', title: 'A delivery van', text: 'The van (batch) leaves when it is full (<code>batch.size</code>) or after waiting a few minutes for more parcels (<code>linger.ms</code>). <code>acks</code> is the delivery receipt: none, the front desk signed, or every branch office got a copy.' },
    steps: [
      { t: 'send() is asynchronous', d: 'It returns a Future immediately. The record is in memory, not on the broker yet.', code: 'producer.send(new ProducerRecord<>("orders", orderId, json),\n    (md, ex) -> { if (ex != null) log.error("lost", ex); });' },
      { t: 'Batching', d: 'Records for the same partition share a batch; the batch is compressed as a whole.' },
      { t: 'acks', d: '0 = don’t wait. 1 = the leader wrote it. all = every in-sync replica has it.' },
      { t: 'Retries', d: 'Transient errors are retried until <code>delivery.timeout.ms</code> (2 min). Idempotence makes retries safe.' }
    ],
    widget: 'producers-intro',
    terms: [
      ['batch', 'A group of records for one partition sent and stored together.'],
      ['linger.ms', 'How long the producer waits for more records before sending a non-full batch.'],
      ['acks', 'How many replicas must confirm a write before the producer treats it as successful.'],
      ['ISR', 'In-sync replicas: followers that are caught up with the leader.'],
      ['idempotent producer', 'Producer that numbers its batches so the broker can drop duplicates from retries.']
    ]
  },
  visual: {
    title: 'Batching and acks on a timeline',
    caption: 'Ten records arrive over 40 ms. Change <code>linger.ms</code> and <code>acks</code> and press Play: fewer, fuller batches cost a little latency; <code>acks=all</code> adds a replication round trip but survives a leader crash.'
  },
  gotchas: [
    { trap: 'Fire-and-forget without a callback', code: 'producer.send(record); // Future ignored', why: 'Errors (serialization, record too large, timeout after <code>delivery.timeout.ms</code>) are reported only through the Future or callback. Ignoring them loses data silently.', fix: 'Always pass a callback or check the Future; on failure, alert and/or write to a fallback (outbox).' },
    { trap: 'acks=all with min.insync.replicas=1', why: '“All in-sync replicas” can be just the leader if followers fell out of the ISR. The leader then dies and the write is gone, even with <code>acks=all</code>.', fix: 'Replication factor 3, <code>min.insync.replicas=2</code>, <code>acks=all</code>. Writes fail with <code>NotEnoughReplicas</code> instead of being acknowledged unsafely.' },
    { trap: 'Disabling idempotence and keeping in-flight > 1', code: 'enable.idempotence=false\nmax.in.flight.requests.per.connection=5\nretries=2147483647', why: 'If batch 1 fails and batch 2 succeeds, the retry of batch 1 lands after batch 2: reordered within the partition. A timed-out but written batch is also duplicated.', fix: 'Keep idempotence on (default since 3.0; it requires <code>acks=all</code>, <code>retries>0</code>, <code>max.in.flight≤5</code>). If you can’t, set in-flight to 1.' },
    { trap: 'Thinking the idempotent producer gives exactly-once end to end', why: 'It dedups retries of <i>one producer session</i> into one partition. A restarted app gets a new producer id; an app that calls <code>send()</code> twice for the same business event writes twice.', fix: 'Use transactions (<code>transactional.id</code>) for read-process-write, and idempotent consumers with business keys for everything else.' },
    { trap: 'Blocking in the callback', why: 'Callbacks run on the single producer I/O thread. A slow DB call there stalls all sends.', fix: 'Hand work off to another executor; keep callbacks tiny.' },
    { trap: 'send() blocking “randomly”', why: '<code>send()</code> blocks up to <code>max.block.ms</code> (60 s) when fetching metadata or when <code>buffer.memory</code> is full because brokers are slow. Calling it on a request thread stalls the app.', fix: 'Size <code>buffer.memory</code>, lower <code>max.block.ms</code>, and treat <code>TimeoutException</code> from send as backpressure.' }
  ],
  scenarios: [
    { title: 'Events lost during a broker restart',
      symptom: 'After a rolling restart, a few hundred acknowledged events are missing from the topic.',
      cause: 'Old client config with <code>acks=1</code>: the leader acknowledged, then was shut down before followers fetched the data. A follower became leader without those records.',
      fix: '<code>acks=all</code> + <code>min.insync.replicas=2</code> + RF=3, and <code>unclean.leader.election.enable=false</code> (default).' },
    { title: 'Broker CPU high, throughput low',
      symptom: 'Brokers handle 80k requests/s but only 20 MB/s; producer metrics show <code>batch-size-avg</code> ≈ 300 bytes.',
      cause: '<code>linger.ms=0</code> (pre-4.0 default) with low per-partition rate: nearly every record went in its own request.',
      fix: '<code>linger.ms=10–50</code>, <code>batch.size=64–256 KB</code>, <code>compression.type=lz4</code> or <code>zstd</code>. Watch <code>record-queue-time-avg</code> and <code>request-latency-avg</code>.',
      fixCode: 'linger.ms=20\nbatch.size=131072\ncompression.type=zstd', lang: 'text' },
    { title: 'Duplicate payment events after timeouts',
      symptom: 'Consumers see the same payment event twice, a few seconds apart, during broker slowness.',
      cause: 'The app caught a timeout from <code>send().get()</code> and called <code>send()</code> again. The first write had actually succeeded. Idempotence only covers the producer’s internal retries.',
      fix: 'Let the producer retry internally (don’t re-send on timeout), include an event id, and dedup in consumers.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Idempotence off, three batches in flight, b1 fails once and is retried. Final partition order?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    List<String> log = new ArrayList<>();
    Deque<String> inFlight = new ArrayDeque<>(List.of("b1", "b2", "b3"));
    Set<String> failOnce = new HashSet<>(Set.of("b1"));
    Deque<String> retry = new ArrayDeque<>();
    while (!inFlight.isEmpty()) {
      String b = inFlight.poll();
      if (failOnce.remove(b)) retry.add(b); else log.add(b);
    }
    log.addAll(retry);
    System.out.println(log);
  }
}`, options: ['[b1, b2, b3]', '[b2, b3, b1]', '[b2, b3]', '[b1, b1, b2, b3]'], answer: 1, explain: 'b2 and b3 were already in flight and succeeded; b1’s retry is appended after them. The idempotent producer prevents this: the broker rejects b2 with <code>OutOfOrderSequence</code> until b1 arrives, and the client re-sends in order.', run: true, expect: '[b2, b3, b1]' },
    { kind: 'predict', q: 'The ack for sequence 1 is lost and the producer retries it. What does each broker log hold?', code: `import java.util.*;

public class Main {
  static List<Integer> log = new ArrayList<>();
  static int lastSeq = -1;

  static void append(int seq, boolean idempotent) {
    if (idempotent && seq <= lastSeq) return;   // duplicate: ack, don't append
    log.add(seq);
    lastSeq = Math.max(lastSeq, seq);
  }

  public static void main(String[] a) {
    List<String> out = new ArrayList<>();
    for (boolean idem : new boolean[] {false, true}) {
      log.clear(); lastSeq = -1;
      for (int s : new int[] {0, 1, 1, 2}) append(s, idem);
      out.add(idem + "=" + log);
    }
    System.out.println(String.join(" ", out));
  }
}`, options: ['false=[0, 1, 2] true=[0, 1, 2]', 'false=[0, 1, 1, 2] true=[0, 1, 2]', 'false=[0, 1, 1, 2] true=[0, 1, 1, 2]', 'false=[0, 2] true=[0, 1, 2]'], answer: 1, explain: 'The broker keeps the last sequence numbers per producer id and partition (last 5 batches) and drops a retried duplicate. Without idempotence, the retry is a second copy.', run: true, expect: 'false=[0, 1, 1, 2] true=[0, 1, 2]' },
    { kind: 'predict', q: 'A simplified sticky partitioner: null-key records fill a batch of 3 on one partition, then move on. Where do 7 records go?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    int partitions = 3, batchSize = 3, current = 0, inBatch = 0;
    List<Integer> placed = new ArrayList<>();
    for (int i = 0; i < 7; i++) {
      if (inBatch == batchSize) { current = (current + 1) % partitions; inBatch = 0; }
      placed.add(current);
      inBatch++;
    }
    System.out.println(placed);
  }
}`, options: ['[0, 1, 2, 0, 1, 2, 0]', '[0, 0, 0, 1, 1, 1, 2]', '[0, 0, 0, 0, 0, 0, 0]', '[2, 2, 2, 1, 1, 1, 0]'], answer: 1, explain: 'Sticky partitioning (KIP-480) fills one batch before switching, giving fewer, larger requests than per-record round-robin. The real one picks the next partition randomly, weighted by broker load since 3.3.', run: true, expect: '[0, 0, 0, 1, 1, 1, 2]' },
    { kind: 'concept', q: 'RF=3, <code>min.insync.replicas=2</code>, <code>acks=all</code>. Two brokers of the partition are down. What happens to sends?', options: ['They succeed on the leader', 'They fail with NotEnoughReplicas (retried until delivery.timeout.ms)', 'They are buffered on the broker', 'They go to another partition'], answer: 1, explain: 'The ISR has 1 member, below the minimum of 2, so the leader refuses the write. Availability is traded for durability.' },
    { kind: 'concept', q: 'A batch is sent when…', options: ['Only when batch.size is reached', 'Only after linger.ms', 'When it reaches batch.size, or linger.ms elapses, or flush()/close() is called, or memory is short', 'After every send()'], answer: 2, explain: 'Whichever happens first. With <code>linger.ms=0</code> (pre-4.0) batching still happens while earlier requests are in flight.' },
    { kind: 'concept', q: 'Where is compression applied?', options: ['Per record on the producer', 'Per batch on the producer; the broker stores the batch as is (unless topic compression differs)', 'Only on the broker', 'On the consumer'], answer: 1, explain: 'Bigger batches compress better. If the topic sets a different <code>compression.type</code>, the broker recompresses, costing CPU.' },
    { kind: 'concept', q: 'Which setting does NOT let the idempotent producer stay enabled?', options: ['acks=all', 'max.in.flight.requests.per.connection=5', 'acks=1', 'retries=Integer.MAX_VALUE'], answer: 2, explain: 'Idempotence requires <code>acks=all</code>. Since 3.2, conflicting settings silently disable the default idempotence instead of failing (explicitly enabling it with acks=1 throws).' }
  ],
  interview: [
    { q: 'Explain acks=0, 1 and all.', a: '<ul><li><b>0</b>: no response; lowest latency; loss on any failure; no retries possible.</li><li><b>1</b>: leader wrote to its log (page cache); lost if the leader dies before followers copy it.</li><li><b>all</b> (-1): all current ISR members have it; with <code>min.insync.replicas=2</code> survives one broker loss. Default since 3.0.</li></ul>', lvl: 'core' },
    { q: 'What do batch.size and linger.ms do?', a: '<p><code>batch.size</code> (16 KB) is the max bytes per partition batch; <code>linger.ms</code> is how long to wait for a batch to fill. Default linger is 5 ms since Kafka 4.0 (0 before). Bigger batches mean fewer requests, better compression and higher throughput at a few ms of latency.</p>', lvl: 'core' },
    { q: 'How does the idempotent producer work?', a: '<p>The broker assigns a producer id (PID) and epoch; the producer numbers batches per partition. The broker remembers the last 5 batch sequences per PID/partition and drops duplicates, rejecting gaps (<code>OutOfOrderSequenceException</code>). That is why <code>max.in.flight ≤ 5</code> keeps order. Enabled by default since 3.0.</p>', lvl: 'deep' },
    { q: 'How can retries reorder messages?', a: '<p>With several requests in flight, a failed earlier batch can be retried after a later one succeeded. Fix: idempotence (sequence numbers enforce order) or <code>max.in.flight=1</code> (lower throughput).</p>', lvl: 'core' },
    { q: 'Which compression codec would you use?', a: '<p><code>lz4</code> for low CPU and good speed, <code>zstd</code> for best ratio (often the best overall for text/JSON), <code>snappy</code> legacy-friendly, <code>gzip</code> high CPU. Compression is per batch, so it improves with linger and batch size. Avoid broker-side recompression by keeping topic <code>compression.type=producer</code>.</p>', lvl: 'core' },
    { q: 'What timeouts govern a send?', a: '<p><code>max.block.ms</code> (blocking in <code>send()</code> for metadata/buffer), <code>request.timeout.ms</code> (one request), <code>delivery.timeout.ms</code> (total time including retries and linger, default 120 s). <code>retries</code> defaults to MAX_INT; the delivery timeout is the real bound.</p>', lvl: 'deep' },
    { q: 'What is the sticky partitioner?', a: '<p>For records without a key, the producer sticks to one partition until the batch is sent, then switches (KIP-480, 2.4). This replaced round-robin, which created many small batches. Since 3.3, the built-in logic (KIP-794) favours less loaded brokers.</p>', lvl: 'core' },
    { q: 'When do you need a transactional producer?', a: '<p>When writing to several partitions/topics atomically, or in consume-transform-produce loops where output and input offsets must commit together (<code>sendOffsetsToTransaction</code>). Consumers must use <code>isolation.level=read_committed</code>.</p>', lvl: 'deep' },
    { q: 'Is a KafkaProducer thread-safe? How many should an app have?', a: '<p>Yes. One shared instance per configuration is usually best: it batches across threads. Transactional producers are the exception, one per transactional id. For Spring details see <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Java producer (durable, high throughput)', lang: 'java', code: `Properties p = new Properties();
p.put("bootstrap.servers", "b1:9092,b2:9092");
p.put("key.serializer", StringSerializer.class.getName());
p.put("value.serializer", StringSerializer.class.getName());
p.put("acks", "all");                    // default since 3.0
p.put("enable.idempotence", "true");     // default since 3.0
p.put("linger.ms", "20");                // default 5 since 4.0
p.put("batch.size", String.valueOf(128 * 1024));
p.put("compression.type", "zstd");
p.put("delivery.timeout.ms", "120000");

try (var producer = new KafkaProducer<String, String>(p)) {
  producer.send(new ProducerRecord<>("orders", order.id(), json), (md, ex) -> {
    if (ex != null) failures.increment();      // keep it cheap: I/O thread
  });
}` },
    { title: 'Spring Boot', lang: 'yaml', code: `spring:
  kafka:
    producer:
      acks: all
      batch-size: 131072
      compression-type: zstd
      properties:
        linger.ms: 20
        enable.idempotence: true
        delivery.timeout.ms: 120000` },
    { title: 'CLI: perf test and topic durability', lang: 'bash', code: `kafka-producer-perf-test.sh --topic orders --num-records 1000000 \\
  --record-size 512 --throughput -1 \\
  --producer-props bootstrap.servers=b1:9092 acks=all linger.ms=20 compression.type=zstd
kafka-configs.sh --bootstrap-server b1:9092 --alter --entity-type topics \\
  --entity-name orders --add-config min.insync.replicas=2` }
  ]
});
