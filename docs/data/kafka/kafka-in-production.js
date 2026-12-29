IA.register({
  track: 'kafka',
  slug: 'kafka-in-production',
  title: 'Kafka in production',
  tagline: 'Most Kafka incidents are the same handful: <b>lag</b> that grows because consumers cannot keep up, <b>skewed keys</b> that overload one partition, <b>rebalance storms</b>, poison messages blocking a partition, <b>disks filling</b>, and <b>under-replicated partitions</b>. Size partitions up front, watch the right metrics, and make retries non-blocking.',
  tldr: {
    problem: 'Kafka is easy to start and hard to run: partition counts cannot shrink, one hot key defeats any number of consumers, and a slow handler can trigger an endless cycle of rebalances.',
    model: 'Throughput scales with <b>partitions</b>, and a group can use at most one consumer per partition. <b>Lag</b> = log-end offset − committed offset, per partition; its <b>trend</b> matters more than its size. Health = no under-replicated or offline partitions, exactly one active controller, request handlers not saturated, disks below watermark.',
    hook: '“Add more consumers” only helps while <b>consumers &lt; partitions</b> and the load is evenly keyed. Beyond that, extra pods sit idle.',
    facts: [
      { v: '5 min', l: 'default <code>max.poll.interval.ms</code>: a consumer that does not call poll() within it is kicked out of the group' },
      { v: '7 days', l: 'default topic retention (<code>log.retention.hours=168</code>); size-based retention is unlimited by default' },
      { v: '0', l: 'healthy value of <code>UnderReplicatedPartitions</code> and <code>OfflinePartitionsCount</code>; <code>ActiveControllerCount</code> must sum to 1' }
    ]
  },
  intro: {
    what: 'Running Kafka in production means keeping three things healthy: the <b>brokers</b> (disks, replication, controller), the <b>producers</b> (keys spread evenly, quotas) and the <b>consumers</b> (keeping up, not rebalancing all the time, handling bad messages). The single most watched number is <b>consumer lag</b>: how far behind the newest message each consumer group is.',
    analogy: { icon: '🛒', title: 'Supermarket checkouts', text: 'Partitions are checkout lanes and consumers are cashiers. More cashiers than lanes does nothing. If everyone with a full trolley (a hot key) queues in lane 3, lane 3 is slow no matter how many cashiers you hire. The queue length is lag.' },
    steps: [
      { t: 'Size partitions', d: 'Partitions ≈ max(target throughput ÷ per-partition producer throughput, target ÷ per-consumer throughput), with headroom. You can add partitions later but never remove them, and adding them moves keys.' },
      { t: 'Watch lag', d: 'Per group and partition. Growing lag = consumers slower than producers.', code: 'kafka-consumer-groups.sh --bootstrap-server kafka:9092 \\\n  --describe --group billing', lang: 'bash' },
      { t: 'Don’t block on failures', d: 'A poison message retried forever stops its partition. Send it to a retry topic or a dead-letter topic and move on.' },
      { t: 'Watch the brokers', d: 'Under-replicated partitions, disk usage, request latency, controller count, network/handler idle ratios.' }
    ],
    widget: 'kafka-in-production-intro',
    terms: [
      ['consumer lag', 'Messages in a partition not yet processed by a group: log-end offset − committed offset.'],
      ['hot partition', 'One partition receiving much more data than others, usually from a skewed key.'],
      ['rebalance', 'The group redistributing partitions among consumers when one joins, leaves or times out.'],
      ['ISR', 'In-sync replicas: replicas fully caught up with the leader.'],
      ['under-replicated', 'A partition whose ISR is smaller than its replication factor.'],
      ['DLT / DLQ', 'Dead-letter topic: where messages go after retries are exhausted.']
    ]
  },
  visual: {
    title: 'Lag dashboard: can more consumers catch up?',
    caption: 'A topic with 6 partitions. Each consumer handles a fixed rate. Raise the producer rate above what the group can process and watch lag grow; add consumers to catch up. Past 6 consumers the extras sit <b>idle</b>. Turn on the hot key to see one partition lag no matter what.'
  },
  gotchas: [
    { trap: 'Adding partitions to a keyed topic', code: `kafka-topics.sh --bootstrap-server kafka:9092 \\
  --alter --topic orders --partitions 24   # was 12`, why: 'The default partitioner maps a key with <code>murmur2(key) % partitions</code>. Changing the count moves most keys to a different partition; for a while, new events for a key are in a new partition while old ones are still unprocessed in the old one, breaking per-key ordering. State stores and co-partitioned joins break too. Partitions can never be reduced.', fix: 'Over-provision partitions at creation for 1–2 years of growth. If you must grow, drain consumers first or migrate to a new topic.', lang: 'bash' },
    { trap: 'Slow handler → rebalance storm', why: 'If processing one batch of <code>max.poll.records</code> (default 500) takes longer than <code>max.poll.interval.ms</code> (default 5 min), the consumer leaves the group, partitions are reassigned, the same batch is reprocessed elsewhere, and the cycle repeats.', fix: 'Lower <code>max.poll.records</code>, raise <code>max.poll.interval.ms</code>, move slow work off the poll thread. Use the cooperative-sticky assignor or the new consumer group protocol (KIP-848, GA in Kafka 4.0, <code>group.protocol=consumer</code>) and static membership (<code>group.instance.id</code>) for rolling restarts.' },
    { trap: 'Blocking retries on a poison message', why: 'A message that always fails (bad payload, missing reference) retried in place blocks every later message in its partition. Lag on one partition climbs while others are fine.', fix: 'Non-blocking retries: on failure publish to retry topics such as <code>orders-retry-1000</code>, <code>orders-retry-4000</code>… with growing delays, then <code>orders-dlt</code> (Spring Kafka <code>@RetryableTopic</code>). Note that retried messages lose ordering relative to their key.' },
    { trap: 'Null or low-cardinality keys', why: 'One tenant producing 80% of traffic, or keys like <code>country</code> with 5 values, put most data on a few partitions. Consumers for those partitions lag; others idle.', fix: 'Key by a high-cardinality id. If one key is truly hot and ordering allows, salt it (<code>tenant-a#0..7</code>) and merge downstream.' },
    { trap: 'acks / min.insync.replicas mismatch', why: 'With replication factor 3 but <code>min.insync.replicas=1</code>, an <code>acks=all</code> write is acknowledged by the leader alone if followers fell out of the ISR; losing that broker loses the data. With <code>min.insync.replicas=3</code>, a single broker outage stops all writes.', fix: 'RF=3, <code>min.insync.replicas=2</code>, producer <code>acks=all</code> (default since Kafka 3.0, with idempotence on).' },
    { trap: 'Disk full takes the broker offline', why: 'When a log directory cannot be written, the broker marks it offline; with a single log dir the broker shuts down. Its partitions move to other brokers, which then fill faster: a cascade.', fix: 'Alert at 70–80% disk. Set retention by time <i>and</i> bytes (<code>retention.bytes</code> is per partition). Use tiered storage (3.6+, production-ready in 3.9) for long retention. Rebalance partitions with Cruise Control.' }
  ],
  scenarios: [
    { title: 'Lag grows every evening', symptom: 'Group <code>notifications</code> lag goes from 0 to 2 M between 18:00 and 21:00, then drains overnight. 12 partitions, 12 pods.', diagnose: 'kafka-consumer-groups.sh --describe --group notifications\n# all 12 partitions lagging evenly; pods at 100% CPU', cause: 'Peak producer rate exceeds what 12 consumers can process, and they already equal the partition count, so autoscaling pods to 20 did nothing.', fix: 'Short term: speed up processing (batching, async I/O). Long term: move to a new topic with 48 partitions, or process in parallel per key within a consumer. Scale on lag (KEDA) up to the partition count.', lang: 'bash' },
    { title: 'One partition stuck for hours', symptom: 'Partition 7 lag climbs; all other partitions are at 0. The consumer logs the same exception every few seconds.', cause: 'A malformed message at offset 81 233 throws on every attempt; the default error handler retried it in place forever (infinite back-off configuration).', fix: 'Configure a bounded <code>DefaultErrorHandler</code> with <code>DeadLetterPublishingRecoverer</code>, or <code>@RetryableTopic</code>. Make deserialization errors non-retryable (<code>ErrorHandlingDeserializer</code>).' },
    { title: 'UnderReplicatedPartitions > 0 after a deploy', symptom: 'Alert: 340 under-replicated partitions; producer latency for <code>acks=all</code> up 10×.', cause: 'A broker restarted with a cold page cache and is replicating many partitions at once; replication is throttled by network and disk. If it persists after catch-up, look for a slow disk or a broker hitting <code>num.replica.fetchers</code> limits.', fix: 'Let it catch up; roll brokers one at a time, waiting for URP = 0 before the next. Check disk latency and ISR shrink/expand rates. Use replication throttles during reassignments.' },
    { title: 'Noisy neighbour saturates the cluster', symptom: 'All producers see higher latency; one batch-import job writes 400 MB/s.', fix: 'Apply client quotas so one client id or user cannot starve others.', fixCode: 'kafka-configs.sh --bootstrap-server kafka:9092 --alter \\\n  --add-config producer_byte_rate=52428800 \\\n  --entity-type clients --entity-name bulk-importer', lang: 'bash' }
  ],
  puzzles: [
    { kind: 'concept', q: 'A topic has 6 partitions and the group runs 10 consumers. Lag keeps growing. What does adding 5 more consumers do?', options: ['Halves the lag', 'Nothing: 4 consumers are already idle', 'Triggers more partitions automatically', 'Doubles broker load'], answer: 1, explain: 'One consumer per partition per group. With 6 partitions, at most 6 consumers work; the rest idle. Speed up processing or add partitions.' },
    { kind: 'predict', q: 'Keys are hashed into 3 partitions (simplified with <code>String.hashCode</code>). What is the load per partition?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        String[] keys = {"tenant-a", "tenant-b", "tenant-c", "tenant-a", "tenant-a", "tenant-a", "tenant-d", "tenant-a"};
        int partitions = 3;
        int[] load = new int[partitions];
        for (String k : keys) load[Math.floorMod(k.hashCode(), partitions)]++;
        System.out.println(Arrays.toString(load));
    }
}`, options: ['[3, 3, 2]', '[6, 1, 1]', '[5, 2, 1]', '[1, 1, 6]'], answer: 1, run: true, expect: '[6, 1, 1]', explain: 'Same key → same partition. tenant-a (5 events) and tenant-d hash to partition 0: <b>[6, 1, 1]</b>. One hot key overloads one partition however many consumers you run. (Kafka uses murmur2, not hashCode, but the effect is the same.)' },
    { kind: 'predict', q: 'Producer 1 200 msg/s, consumers 1 000 msg/s for 10 minutes. Then consumers are scaled to 1 500 msg/s. What is printed?', code: `public class Main {
    public static void main(String[] a) {
        long produce = 1_200, consume = 1_000, seconds = 600;
        long lag = (produce - consume) * seconds;
        long newConsume = 1_500;
        long drainSeconds = lag / (newConsume - produce);
        System.out.println("lag=" + lag + " drain=" + drainSeconds + "s");
    }
}`, options: ['lag=120000 drain=240s', 'lag=120000 drain=400s', 'lag=720000 drain=480s', 'lag=200 drain=1s'], answer: 1, run: true, expect: 'lag=120000 drain=400s', explain: 'Lag grows at 200 msg/s for 600 s = 120 000. After scaling, it shrinks only at the <b>difference</b> 1 500 − 1 200 = 300 msg/s: 400 s. Producers keep producing while you drain.' },
    { kind: 'concept', q: 'Which broker metric signals a replica fell behind its leader?', options: ['BytesInPerSec', 'UnderReplicatedPartitions', 'RequestHandlerAvgIdlePercent', 'records-lag-max'], answer: 1, explain: '<code>kafka.server:type=ReplicaManager,name=UnderReplicatedPartitions</code> counts partitions whose ISR is smaller than the replica set. Also watch <code>UnderMinIsrPartitionCount</code>: those reject <code>acks=all</code> writes.' },
    { kind: 'concept', q: 'Why does Burrow evaluate lag over a window instead of alerting on a threshold?', options: ['Thresholds are not supported by Kafka', 'A large but shrinking lag is fine; a small lag whose committed offset stops moving is a stalled consumer', 'Burrow cannot read offsets', 'To reduce broker load'], answer: 1, explain: 'Burrow looks at committed offsets and lag over a sliding window: OK, WARN (lag increasing), STALL (offsets not moving while lag > 0), STOP. Size alone misleads for bursty topics.' },
    { kind: 'concept', q: 'What do non-blocking retry topics trade away?', options: ['Throughput', 'Per-key ordering: the retried message is processed after later messages for the same key', 'At-least-once delivery', 'Consumer group semantics'], answer: 1, explain: 'The main topic keeps flowing while the failed record waits in <code>-retry-N</code>. If ordering per key matters, use blocking retries with a bounded back-off, or park all later messages of that key.' }
  ],
  interview: [
    { q: 'How do you choose the number of partitions?', a: '<p>Measure per-partition throughput for producer (p) and consumer (c). Partitions ≥ max(T/p, T/c) for target T, plus headroom for growth, since keyed topics are hard to expand. Also: partitions bound consumer parallelism; too many partitions cost broker memory, file handles, longer leader elections and end-to-end latency. KRaft clusters handle far more partitions than ZooKeeper ones, but per-broker counts in the low thousands are still a sensible target.</p>', lvl: 'core' },
    { q: 'What is consumer lag and how do you monitor it?', a: '<p>Per partition: log-end offset − committed offset of the group. Tools: <code>kafka-consumer-groups.sh --describe</code>, consumer metric <code>records-lag-max</code>, Burrow (window-based status), exporters (kafka-lag-exporter, Kafka Exporter) into Prometheus. Alert on lag <i>trend</i> and time lag (seconds behind), not a raw count.</p>', lvl: 'core' },
    { q: 'What causes rebalance storms and how do you prevent them?', a: '<ul><li>Processing exceeds <code>max.poll.interval.ms</code>.</li><li>Missed heartbeats (<code>session.timeout.ms</code>, 45 s default since 3.0) from GC pauses.</li><li>Rolling deploys with dynamic membership.</li></ul><p>Fix: smaller batches, static membership, cooperative-sticky assignor (incremental rebalancing) or the KIP-848 consumer protocol in 4.0 where the broker computes assignments incrementally.</p>', lvl: 'core' },
    { q: 'How do you handle poison messages?', a: '<p>Bound retries and dead-letter: Spring Kafka <code>DefaultErrorHandler</code> + <code>DeadLetterPublishingRecoverer</code> (blocking, ordered) or <code>@RetryableTopic</code> (non-blocking retry topics). Make deserialization failures non-retryable with <code>ErrorHandlingDeserializer</code>. Monitor DLT volume and have a replay tool.</p>', lvl: 'core' },
    { q: 'Which broker metrics do you alert on?', a: '<ul><li><code>UnderReplicatedPartitions</code>, <code>UnderMinIsrPartitionCount</code>, <code>OfflinePartitionsCount</code> &gt; 0.</li><li><code>ActiveControllerCount</code> sum ≠ 1.</li><li><code>RequestHandlerAvgIdlePercent</code>, <code>NetworkProcessorAvgIdlePercent</code> low (&lt; 0.3).</li><li>Produce/fetch request latency (p99), ISR shrink rate, disk usage, unclean leader elections.</li></ul>', lvl: 'deep' },
    { q: 'What happens when a broker’s disk fills up?', a: '<p>Writes to that log directory fail; the directory is marked offline (JBOD) or the broker shuts down. Leadership moves to other replicas, adding load to brokers that may be close to full. Prevent: alerts, retention by bytes, tiered storage, balanced partition placement, quotas on noisy producers.</p>', lvl: 'core' },
    { q: 'Explain quotas.', a: '<p>Brokers can throttle per user and/or client id: <code>producer_byte_rate</code>, <code>consumer_byte_rate</code> and <code>request_percentage</code> (CPU share of request handlers). Throttled clients get a delay in the response instead of an error. Set with <code>kafka-configs.sh --entity-type users|clients</code>.</p>', lvl: 'deep' },
    { q: 'How do you upgrade a Kafka cluster safely?', a: '<p>Rolling restart one broker at a time, waiting for URP = 0 between brokers. Clients are compatible across versions via API versioning. Kafka 4.0 removed ZooKeeper: migrate to KRaft on 3.x (3.9 is the bridge release) before upgrading to 4.x. Finalise feature/metadata versions only after all brokers run the new version, since that step cannot be rolled back.</p>', lvl: 'deep' },
    { q: 'How do keys cause skew and how do you fix it?', a: '<p>The default partitioner sends the same key to the same partition. A low-cardinality or heavy-hitter key overloads one partition: one consumer at 100% while others idle, lag on one partition. Fix with a higher-cardinality key, key salting (if per-key ordering can be relaxed or reassembled), or a custom partitioner for known hot keys.</p>', lvl: 'core' },
    { q: 'Producer durability settings for production?', a: '<p><code>acks=all</code>, <code>enable.idempotence=true</code> (both default since 3.0), <code>max.in.flight.requests.per.connection ≤ 5</code> (ordering preserved with idempotence), <code>delivery.timeout.ms</code> generous, topic RF=3 with <code>min.insync.replicas=2</code>, <code>unclean.leader.election.enable=false</code>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Spring Kafka: non-blocking retries + DLT', lang: 'java', code: `@Component
class OrderListener {
  @RetryableTopic(
      attempts = "4",                                   // 1 try + 3 retries
      backoff = @Backoff(delay = 1_000, multiplier = 4), // 1s, 4s, 16s
      exclude = { DeserializationException.class, ValidationException.class },
      dltStrategy = DltStrategy.FAIL_ON_ERROR)
  @KafkaListener(topics = "orders", groupId = "fulfilment")
  void on(OrderPlaced e) {
    fulfilment.handle(e);                              // throws -> orders-retry-1000 ...
  }

  @DltHandler
  void dlt(OrderPlaced e, @Header(KafkaHeaders.EXCEPTION_MESSAGE) String err) {
    alerts.deadLetter(e.orderId(), err);               // orders-dlt
  }
}`, note: 'By default retry topics are named after the delay in ms: here <code>orders-retry-1000</code>, <code>-retry-4000</code>, <code>-retry-16000</code>. Set <code>topicSuffixingStrategy = SUFFIX_WITH_INDEX_VALUE</code> for <code>-retry-0</code>, <code>-retry-1</code>… In Boot 4 write <code>backOff = @BackOff(…)</code> from Spring Kafka instead of Spring Retry’s <code>@Backoff</code>.' },
    { title: 'Consumer settings that avoid rebalance storms', lang: 'yaml', code: `spring:
  kafka:
    consumer:
      group-id: fulfilment
      max-poll-records: 100                 # smaller batches finish within the poll interval
      properties:
        max.poll.interval.ms: 300000
        session.timeout.ms: 45000
        partition.assignment.strategy: org.apache.kafka.clients.consumer.CooperativeStickyAssignor
        group.instance.id: \${HOSTNAME}      # static membership: restarts don't rebalance
    listener:
      concurrency: 6                        # <= partition count; more threads would idle` },
    { title: 'Operational commands', lang: 'bash', code: `# lag per partition (CURRENT-OFFSET, LOG-END-OFFSET, LAG)
kafka-consumer-groups.sh --bootstrap-server kafka:9092 --describe --group fulfilment

# skip a poison message: move the group past it (group must be stopped)
kafka-consumer-groups.sh --bootstrap-server kafka:9092 --group fulfilment \\
  --topic orders:7 --reset-offsets --to-offset 81234 --execute

# partitions with missing replicas / below min ISR
kafka-topics.sh --bootstrap-server kafka:9092 --describe --under-replicated-partitions
kafka-topics.sh --bootstrap-server kafka:9092 --describe --under-min-isr-partitions

# disk per broker / log dir
kafka-log-dirs.sh --bootstrap-server kafka:9092 --describe --broker-list 1,2,3` }
  ]
});
