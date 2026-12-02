IA.register({
  track: 'kafka',
  slug: 'kafka-streams',
  title: 'Kafka Streams',
  tagline: 'A Java <b>library</b>, not a cluster: your app reads topics, transforms, joins and aggregates them, and writes topics back. State lives in local <b>RocksDB</b> stores backed by compacted <b>changelog topics</b>, so a crashed instance rebuilds and another one takes over its tasks.',
  tldr: {
    problem: 'Counting, joining and windowing events by hand with a consumer loop means re-implementing state, fault tolerance, repartitioning and exactly-once yourself, usually badly.',
    model: 'A topology of <b>KStream</b> (every record is an event), <b>KTable</b> (latest value per key, an upsert changelog) and <b>GlobalKTable</b> (a full copy on every instance). Each input partition becomes a <b>task</b>; stateful tasks own a local store plus a changelog topic. Re-keying inserts a <b>repartition topic</b>.',
    hook: '<b>Stream–table duality</b>: a table is the latest value per key of a stream, and a stream is the change log of a table. Every stateful operator turns one into the other.',
    facts: [
      { v: '1 task', l: 'per input partition (of each sub-topology): the unit of parallelism; instances × threads beyond the task count sit idle' },
      { v: '100 ms', l: '<code>commit.interval.ms</code> under exactly-once (30 s under at-least-once)' },
      { v: '0', l: 'default <code>num.standby.replicas</code>: a failover restores state from the changelog unless you add standbys' }
    ]
  },
  intro: {
    what: 'Kafka Streams is a library you add to a normal Java app. You describe a <b>topology</b>: read a topic, filter, map, group, count, join, window, write to another topic. The library runs it on as many instances as you start, splits work by partition, keeps running totals in a local database, and backs that database up to Kafka.',
    analogy: { icon: '🧾', title: 'Bank statement vs balance', text: 'The statement is the list of every transaction (a stream). Your balance is the latest result per account (a table). You can always rebuild the balance by replaying the statement, and every balance change is itself a line on a statement.' },
    steps: [
      { t: 'KStream: every record counts', d: 'Clicks, payments, sensor readings. Two records with the same key are two events.' },
      { t: 'KTable: latest per key', d: 'User profile, account balance. A new record for a key replaces the old one; a <code>null</code> value deletes it.' },
      { t: 'Stateful ops need a store', d: '<code>count</code>, <code>aggregate</code>, <code>reduce</code>, joins and windows keep state in a local RocksDB store, mirrored to a compacted changelog topic.', code: 'builder.stream("clicks")\n  .groupByKey()\n  .count(Materialized.as("click-counts"))\n  .toStream().to("click-counts-out");' },
      { t: 'Windows bucket time', d: 'Tumbling (fixed, no overlap), hopping (fixed, overlapping), session (gaps of inactivity). A <b>grace</b> period decides how late a record may arrive.' }
    ],
    widget: 'kafka-streams-intro',
    terms: [
      ['topology', 'The graph of processing steps: sources, processors, state stores, sinks.'],
      ['task', 'A unit of work bound to one partition of the input topics; tasks are spread over instances and threads.'],
      ['state store', 'Local key-value store (RocksDB by default) used by stateful operators.'],
      ['changelog topic', 'Compacted topic receiving every store update; used to restore the store on another instance.'],
      ['repartition topic', 'Internal topic the library writes to and reads from when you change the key before a stateful step.'],
      ['grace period', 'How long after a window ends late records are still accepted.']
    ]
  },
  visual: {
    title: 'Windowed aggregation with late records',
    caption: 'Records (key <code>A</code>) arrive in processing order with their own event time. Choose a window type and a grace period, then Play. Watch which windows each record joins, when a window <b>closes</b> (stream time ≥ end + grace) and which late records are <b>dropped</b>.'
  },
  gotchas: [
    { trap: 'Re-keying silently creates a repartition topic', code: `orders.selectKey((k, v) -> v.customerId())
      .groupByKey()
      .count();   // -> app-KSTREAM-KEY-SELECT-0000000002-repartition`, why: 'After a key change, records for one key are spread across partitions, so Streams writes them to an internal repartition topic keyed by the new key and reads them back. That doubles traffic and adds latency, and auto-generated names change if you edit the topology, breaking upgrades.', fix: 'Key data correctly at the producer when you can. Name operators (<code>Grouped.as("by-customer")</code>, <code>Materialized.as(...)</code>) so internal topic names are stable.' },
    { trap: 'Joining topics that are not co-partitioned', why: 'KStream–KStream and KStream–KTable joins require both inputs to have the <b>same number of partitions</b> and the same partitioner, so key K is in partition p on both sides. Otherwise Streams throws a <code>TopologyException</code> at startup or (with custom partitioners) silently misses matches.', fix: 'Repartition one side with <code>repartition(Repartitioned.numberOfPartitions(n))</code>, or use a <b>GlobalKTable</b> for small reference data: it is fully replicated, so no co-partitioning is needed.' },
    { trap: 'Expecting one final result per window', why: 'Windowed aggregations emit an updated result for every input record (subject to record caches). Downstream sees <code>count=1</code>, <code>count=2</code>, … for the same window.', fix: 'Treat the output as a KTable (upserts by windowed key), or use <code>.suppress(Suppressed.untilWindowCloses(unbounded()))</code> (or emit-strategy <code>onWindowClose</code>, 3.3+) to emit once after window end + grace.' },
    { trap: 'Grace too short drops late data', code: `TimeWindows.ofSizeWithNoGrace(Duration.ofMinutes(5))`, why: 'A record whose window end + grace is already before stream time is dropped and counted in the <code>dropped-records</code> metric. With no grace, any out-of-order record crossing a window boundary is lost.', fix: 'Choose grace from the measured lateness of your producers: <code>TimeWindows.ofSizeAndGrace(size, Duration.ofMinutes(2))</code>. Before 3.0 the default grace was 24 h; since 3.0 you must pick explicitly.' },
    { trap: 'Long restores after a rebalance', why: 'With no standby replicas, a task moving to another instance must replay its whole changelog into RocksDB before processing. Big stores mean minutes of downtime per partition.', fix: 'Set <code>num.standby.replicas=1</code> for warm copies, use a persistent volume for <code>state.dir</code> so restarts reuse local state, and use static membership (<code>group.instance.id</code>) to avoid rebalances on rolling restarts.' },
    { trap: 'Exactly-once covers Kafka only', why: '<code>exactly_once_v2</code> makes consume → process → produce → offset commit atomic <i>within Kafka</i>. A side effect inside <code>foreach</code> (HTTP call, DB write) can still run twice after a failure.', fix: 'Keep side effects out of the topology: write results to a topic and let a sink connector or idempotent consumer apply them.' }
  ],
  scenarios: [
    { title: 'Instance restart takes 25 minutes', symptom: 'After each deploy, consumer lag spikes and the app is unavailable for ~25 minutes per instance.', diagnose: 'Logs show tasks in RESTORING; restore-consumer metrics show millions of records replayed from <code>app-orders-store-changelog</code>.', cause: 'Pods use ephemeral disk, so every restart rebuilds RocksDB from the changelog. No standbys; dynamic membership triggers a rebalance on each restart.', fix: 'StatefulSet with persistent volumes for <code>state.dir</code>, <code>num.standby.replicas=1</code>, and <code>group.instance.id</code> per pod with a session timeout longer than a restart.', fixCode: "num.standby.replicas: 1\nstate.dir: /var/lib/kstreams\ngroup.instance.id: ${HOSTNAME}" , lang: 'yaml' },
    { title: 'Join returns almost nothing', symptom: 'An orders KStream joined with a customers KTable matches only ~1/3 of orders.', cause: 'The customers topic was produced by a non-Java client with a different partitioner (not murmur2), so the same customer id lives in different partition numbers on the two topics.', fix: 'Produce both topics with the same partitioner, or repartition one side through Streams, or load customers into a GlobalKTable.' },
    { title: 'Daily totals undercount', symptom: 'Tumbling 1-day window totals are 0.5% below the billing system.', cause: 'Mobile clients upload buffered events hours later; with <code>ofSizeWithNoGrace</code> those records arrive after the window closed and are dropped (see the <code>dropped-records</code> sensor).', fix: 'Add a grace period matching the lateness SLA and emit final results with suppress; reconcile anything later in batch.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Input topic has 6 partitions. You run 4 instances with 2 stream threads each. How many threads do work for a single sub-topology?', options: ['8', '6', '4', '2'], answer: 1, explain: 'One task per input partition: 6 tasks over 8 threads, so 2 threads are idle.' },
    { kind: 'concept', q: 'A topic of user profile updates keyed by userId. Which abstraction fits, and what does a <code>null</code> value mean?', options: ['KStream; null is skipped', 'KTable; null is a tombstone that deletes the key', 'GlobalKTable; null throws', 'KStream; null resets the count'], answer: 1, explain: 'Latest value per key = KTable. A null value is a delete (tombstone), mirroring log compaction.' },
    { kind: 'predict', q: 'Tumbling 10-second windows (start = ts − ts % size). Events for key A at these timestamps (ms). What is printed?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        long size = 10_000;
        long[] ts = {1_000, 9_999, 10_000, 15_000, 31_000};
        Map<Long, Integer> counts = new TreeMap<>();
        for (long t : ts) counts.merge(t - t % size, 1, Integer::sum);
        System.out.println(counts);
    }
}`, options: ['{0=2, 10000=2, 30000=1}', '{0=3, 10000=1, 30000=1}', '{0=2, 10000=2, 20000=0, 30000=1}', '{1000=1, 9999=1, 10000=1, 15000=1, 31000=1}'], answer: 0, run: true, expect: '{0=2, 10000=2, 30000=1}', explain: 'Windows are [start, start+size): 10 000 starts a new window. Empty windows are never created. <b>{0=2, 10000=2, 30000=1}</b>.' },
    { kind: 'predict', q: 'Hopping windows: size 10 s, advance 5 s. How many windows contain a record at t = 12 000 ms?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        long size = 10_000, advance = 5_000, t = 12_000;
        List<Long> starts = new ArrayList<>();
        for (long s = t - t % advance; s > t - size; s -= advance)
            if (s >= 0) starts.add(s);
        Collections.sort(starts);
        System.out.println(starts.size() + " " + starts);
    }
}`, options: ['1 [10000]', '2 [5000, 10000]', '3 [0, 5000, 10000]', '2 [10000, 15000]'], answer: 1, run: true, expect: '2 [5000, 10000]', explain: 'Windows [5000, 15000) and [10000, 20000) both contain 12 000: each record lands in size / advance = <b>2</b> windows.' },
    { kind: 'concept', q: 'Session window with inactivity gap 5 min. Events for one key at 10:00, 10:03, 10:20, then a late one at 10:10 (within grace). How many sessions result?', options: ['3', '2', '1', '4'], answer: 0, explain: '10:00 and 10:03 merge (gap 3 min). 10:10 is 7 min after 10:03 and 10 min before 10:20, both more than 5 min, so it stays alone. Sessions: [10:00–10:03], [10:10], [10:20] = <b>3</b>. A late record at 10:07 would instead extend the first session to 10:07.' },
    { kind: 'concept', q: 'What does <code>processing.guarantee=exactly_once_v2</code> require and do?', options: ['Any broker; dedupes on consumer side', 'Brokers 2.5+; one transactional producer per stream thread commits outputs, changelog writes and input offsets atomically', 'Brokers 3.0+; disables changelogs', 'It makes external DB writes exactly-once'], answer: 1, explain: 'EOS v2 (KIP-447) uses one producer per thread instead of per task, needs brokers ≥ 2.5, and atomically commits output, state changelog and consumed offsets. Downstream consumers must use <code>isolation.level=read_committed</code>.' },
    { kind: 'concept', q: 'When is a GlobalKTable the right choice?', options: ['High-volume event stream', 'Small, slowly changing reference data you join against without co-partitioning', 'Any table above 1 TB', 'Windowed aggregation'], answer: 1, explain: 'Each instance reads <b>all</b> partitions of the topic into a local store, so a KStream can join on any key (even a derived one). The cost: every instance stores the full table.' }
  ],
  interview: [
    { q: 'KStream vs KTable vs GlobalKTable?', a: '<ul><li><b>KStream</b>: an unbounded sequence of independent events (insert semantics).</li><li><b>KTable</b>: changelog of a table; latest value per key (upsert), null = delete. Partitioned: each instance holds only its partitions.</li><li><b>GlobalKTable</b>: like a KTable but every instance holds the full data; joins need no co-partitioning and can use a foreign key extracted from the stream value.</li></ul>', lvl: 'core' },
    { q: 'How is state made fault-tolerant?', a: '<p>Each stateful task has a local RocksDB (or in-memory) store. Every update is also written to a compacted <b>changelog topic</b> (<code>&lt;application.id&gt;-&lt;store&gt;-changelog</code>). When a task moves, the new owner replays the changelog to rebuild the store. Standby replicas keep a warm copy on another instance to make failover fast.</p>', lvl: 'core' },
    { q: 'What is a repartition topic and when is it created?', a: '<p>When a key-changing operation (<code>selectKey</code>, <code>map</code>, <code>groupBy</code>) is followed by a stateful one (aggregation, join), records must be redistributed so all records for a key reach the same task. Streams writes them to <code>&lt;application.id&gt;-…-repartition</code> and reads them back. Costs: extra network/disk, latency, and a sub-topology boundary.</p>', lvl: 'core' },
    { q: 'Explain the window types.', a: '<ul><li><b>Tumbling</b>: fixed size, no overlap, each record in exactly one window.</li><li><b>Hopping</b>: fixed size, advance &lt; size, so windows overlap; a record falls into size/advance windows.</li><li><b>Sliding</b> (2.7+): windows defined by records within a max time difference, used for joins and sliding aggregations.</li><li><b>Session</b>: per key, dynamically sized by an inactivity gap; late records can merge sessions.</li></ul>', lvl: 'core' },
    { q: 'What are stream time and grace?', a: '<p>Stream time is the highest record timestamp seen so far by a task. A window closes when stream time passes its end + grace. Records arriving for a closed window are dropped. Stream time only advances with new data, so a quiet partition can keep windows open (and suppressed results unemitted).</p>', fu: 'Why might suppress never emit in a test? (No new records to advance stream time.)', lvl: 'deep' },
    { q: 'How does exactly-once work in Kafka Streams?', a: '<p>Each thread uses a transactional producer. Within one transaction it writes output records, changelog updates and the consumed input offsets (<code>sendOffsetsToTransaction</code>); commit makes them visible atomically. On failure the transaction aborts and the task restarts from the last committed offsets with state restored from the changelog. v2 (KIP-447) uses one producer per thread instead of per task, scaling better; needs brokers 2.5+.</p>', lvl: 'deep' },
    { q: 'How do you scale a Kafka Streams app?', a: '<p>Start more instances or threads with the same <code>application.id</code>; tasks rebalance across them. Max parallelism = number of input partitions per sub-topology. To go beyond, increase partitions (which re-shuffles keys and is disruptive for stateful apps) or repartition to a topic with more partitions.</p>', lvl: 'core' },
    { q: 'How do you query state from outside (interactive queries)?', a: '<p><code>streams.store(StoreQueryParameters.fromNameAndType("counts", QueryableStoreTypes.keyValueStore()))</code> reads the local store. Because state is partitioned, use <code>streams.queryMetadataForKey(...)</code> to find which instance owns a key and forward the request (e.g. via REST) there. Standbys can serve stale reads if enabled.</p>', lvl: 'deep' },
    { q: 'Kafka Streams vs Flink?', a: '<p>Streams: a library, no cluster, Kafka-in Kafka-out, simple deployment as normal apps, scaling tied to partitions. Flink: a separate cluster with a job manager, many sources/sinks, richer event-time and windowing, large state with checkpoints to object storage, SQL. Choose Streams for Kafka-centric microservices; Flink for heavy, multi-source analytics.</p>', lvl: 'core' },
    { q: 'What breaks when you change a running stateful topology?', a: '<p>Auto-generated processor and store names (<code>KSTREAM-AGGREGATE-0000000003</code>) shift when operators are added, so new internal topic names no longer match old state. Name every stateful operator and repartition explicitly. Changing the key or window size of a store needs a new application id or a reset (<code>kafka-streams-application-reset</code>).</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Windowed count with grace and suppress', lang: 'java', code: `StreamsBuilder b = new StreamsBuilder();
b.stream("page-views", Consumed.with(Serdes.String(), viewSerde))
 .groupByKey(Grouped.as("views-by-page"))
 .windowedBy(TimeWindows.ofSizeAndGrace(Duration.ofMinutes(5), Duration.ofMinutes(1)))
 .count(Materialized.as("views-5m"))                 // RocksDB + changelog
 .suppress(Suppressed.untilWindowCloses(Suppressed.BufferConfig.unbounded()))
 .toStream()
 .map((w, n) -> KeyValue.pair(w.key() + "@" + w.window().startTime(), n))
 .to("views-5m-final", Produced.with(Serdes.String(), Serdes.Long()));

KStream<String, Order> orders = b.stream("orders");
GlobalKTable<String, Product> products = b.globalTable("products");
orders.join(products, (orderId, o) -> o.productId(),   // foreign key, no co-partitioning
            (o, p) -> o.withPrice(p.price()))
      .to("orders-priced");` },
    { title: 'Spring Boot configuration', lang: 'yaml', code: `spring:
  kafka:
    bootstrap-servers: kafka:9092
    streams:
      application-id: pageview-agg        # consumer group + internal topic prefix
      replication-factor: 3               # for changelog/repartition topics
      state-dir: /var/lib/kstreams
      properties:
        processing.guarantee: exactly_once_v2
        num.stream.threads: 2
        num.standby.replicas: 1
        default.key.serde: org.apache.kafka.common.serialization.Serdes$StringSerde`, note: 'Use <code>@EnableKafkaStreams</code> and a <code>@Bean KStream&lt;…&gt;</code> that receives the <code>StreamsBuilder</code>.' },
    { title: 'Inspect internal topics and reset', lang: 'bash', code: `# changelog + repartition topics created by the app
kafka-topics.sh --bootstrap-server kafka:9092 --list | grep '^pageview-agg-'

# reprocess from scratch (stop all instances first)
kafka-streams-application-reset.sh --bootstrap-server kafka:9092 \\
  --application-id pageview-agg --input-topics page-views --to-earliest
# then delete local state (KafkaStreams#cleanUp or rm -rf state.dir)` }
  ]
});
