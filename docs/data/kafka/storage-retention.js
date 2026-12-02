IA.register({
  track: 'kafka',
  slug: 'storage-retention',
  title: 'Storage, segments & retention',
  tagline: 'A partition on disk is a folder of <b>segments</b>: a <code>.log</code> file plus a sparse <code>.index</code> and <code>.timeindex</code>. Retention never deletes single records: it drops <b>whole closed segments</b> by age or size (<code>delete</code>), or rewrites them keeping the latest value per key (<code>compact</code>). Reads are served from the <b>page cache</b> with zero-copy, and since Kafka 3.9 old segments can move to object storage (<b>tiered storage</b>).',
  tldr: {
    problem: 'Disks fill up although retention is “7 days”, old data does not disappear from a low-traffic topic, a compacted topic still returns deleted keys, or a consumer that was offline for a week restarts at the wrong offset.',
    model: 'Writes append to the <b>active segment</b>. It rolls when it reaches <code>segment.bytes</code> (1 GiB) or <code>segment.ms</code> (7 days). A background thread deletes or compacts <b>closed</b> segments only. <code>retention.ms</code> is checked against the <b>newest</b> timestamp in each segment; <code>retention.bytes</code> is <b>per partition</b>. Compaction keeps the last record per key and leaves <b>tombstones</b> (null values) for <code>delete.retention.ms</code> so consumers see the delete.',
    hook: '“Kafka keeps data for 7 days” is only roughly true: a record lives until its whole segment is eligible, so a quiet partition can hold data for <code>segment.ms</code> + <code>retention.ms</code>, i.e. up to ~14 days by default.',
    facts: [
      { v: '1 GiB / 7 d', l: 'default segment roll: <code>segment.bytes</code> 1 GiB, <code>segment.ms</code> 7 days, whichever comes first' },
      { v: '7 d', l: 'default <code>retention.ms</code>; <code>retention.bytes</code> defaults to −1 (no size limit) and applies per partition, not per topic' },
      { v: '3.9', l: 'tiered storage (KIP-405) is production-ready (GA) in Kafka 3.9; early access since 3.6. Not supported for compacted topics' }
    ]
  },
  intro: {
    what: 'Kafka keeps every partition as files on the broker’s disk. New records are always added to the end of the newest file. When that file is big or old enough, Kafka starts a new one. Old files are deleted after the retention time, or, on <b>compacted</b> topics, rewritten so that only the newest value of each key remains.',
    analogy: { icon: '📒', title: 'A stack of notebooks', text: 'You write in one notebook until it is full, then start a new one. Every week you throw away notebooks whose last page is older than a week, never single pages. A compacted topic is like an address book: when someone moves you cross out the old address and keep only the newest one; when they leave, you write “gone” and remove the entry later.' },
    steps: [
      { t: 'Append to the active segment', d: 'Each partition directory holds files named by their first offset. Only the newest one is written to.', code: 'orders-3/\n  00000000000000000000.log  .index  .timeindex\n  00000000000000512031.log  .index  .timeindex   ← active', lang: 'text' },
      { t: 'Roll', d: 'When the active segment reaches 1 GiB or 7 days, it is closed and a new one starts.' },
      { t: 'Find an offset fast', d: 'The <code>.index</code> maps some offsets to file positions (an entry every ~4 KB). Kafka picks the segment by base offset, binary-searches the index, then scans a little.' },
      { t: 'Delete by age or size', d: '<code>cleanup.policy=delete</code>: a closed segment is removed when its newest record is older than <code>retention.ms</code>, or when the partition is over <code>retention.bytes</code>.' },
      { t: 'Or compact by key', d: '<code>cleanup.policy=compact</code>: the log cleaner rewrites closed segments keeping only the latest record per key. A null value (tombstone) deletes the key.' },
      { t: 'Go deeper', d: 'Why a log at all: <a href="kafka-why-log.html">Why a log?</a> Compacted topics as state: <a href="outbox-cdc-debezium.html">Outbox &amp; CDC</a>. Broker internals: <a href="../../cb-sys-design/system-design/systems/kafka-internals.html">Kafka internals</a>.' }
    ],
    widget: 'storage-retention-intro',
    terms: [
      ['segment', 'One file of a partition’s log (plus its index files). Named after its first (base) offset.'],
      ['active segment', 'The newest segment, the only one being written. Never deleted or compacted.'],
      ['log start offset', 'The first offset still available. Older offsets have been deleted.'],
      ['compaction', 'Keeping only the newest record for each key.'],
      ['tombstone', 'A record with a key and a null value: “this key is deleted”.'],
      ['page cache', 'The OS keeps recently used file data in RAM. Kafka relies on it instead of its own cache.']
    ]
  },
  visual: {
    title: 'Segments roll, then get deleted or compacted',
    caption: 'Choose <b>delete</b> or <b>compact</b> and press Play. Each box is a segment file; the dashed one is the active segment. Watch which records survive, and note that the active segment is never touched.'
  },
  gotchas: [
    { trap: 'Expecting records to disappear exactly at <code>retention.ms</code>', why: 'Retention removes whole segments, and only closed ones. A low-traffic partition may keep one active segment for <code>segment.ms</code> (7 days) before it rolls, then another 7 days until its newest record expires. The cleanup thread also only runs every <code>log.retention.check.interval.ms</code> (5 min).', fix: 'If you need tighter deletion (e.g. GDPR-driven 24 h), lower <code>segment.ms</code> on that topic too. Never treat Kafka retention as a precise delete guarantee.' },
    { trap: 'Reading <code>retention.bytes</code> as a topic limit', code: `# 50 partitions × RF 3 × retention.bytes=10 GiB
# = up to 1.5 TiB on disk, not 10 GiB`, lang: 'bash', why: 'The limit applies <b>per partition replica</b>, and the active segment is extra. Total disk = partitions × RF × (retention.bytes + segment.bytes) roughly.', fix: 'Size disks from that formula plus headroom; alert on disk usage, not only on retention.' },
    { trap: 'Tombstones that “come back” for slow consumers', why: 'A tombstone is removed after <code>delete.retention.ms</code> (default 1 day) once its segment is cleaned. A consumer rebuilding state from offset 0 that reads the old value but starts after the tombstone was removed never learns about the delete.', fix: 'Make <code>delete.retention.ms</code> longer than the longest time a consumer can take to bootstrap or be offline. Use <code>compact,delete</code> only when old keys may legitimately disappear.' },
    { trap: 'Assuming a compacted topic has exactly one record per key', why: 'The active segment is never compacted, and the cleaner only runs when the dirty ratio exceeds <code>min.cleanable.dirty.ratio</code> (0.5). Consumers see many versions of a key.', fix: 'Consumers of compacted topics must be “last write wins” (upsert into a map or table). Use <code>max.compaction.lag.ms</code> to bound how long a dirty record can stay uncompacted, and <code>min.compaction.lag.ms</code> to guarantee a minimum time before compaction.' },
    { trap: 'Producing null keys to a compacted topic', code: `producer.send(new ProducerRecord<>("customers", null, json));
// broker: CorruptRecordException: Compacted topic cannot accept message without key`, why: 'Compaction is per key; a record without a key has nothing to be compacted against, so the broker rejects it.', fix: 'Always set a key (the entity id) on compacted topics.' },
    { trap: 'Counting on zero-copy with TLS', why: 'Zero-copy (<code>sendfile</code> via <code>FileChannel.transferTo</code>) moves bytes from the page cache to the socket without user-space copies. With TLS, the broker must encrypt in the JVM, so data is copied into the heap first. CPU usage rises noticeably.', fix: 'Budget CPU for TLS. Keep consumers near the tail so reads hit the page cache, and leave plenty of RAM to the OS (a 6 GB heap on a 64 GB broker is typical).' },
    { trap: 'Expecting tiered storage to work for every topic', why: 'Tiered storage (KIP-405, GA in 3.9) needs a <code>RemoteStorageManager</code> plugin and works only for <code>cleanup.policy=delete</code> topics. Compacted topics stay local. Reads of old data are slower (fetched from object storage).', fix: 'Enable per topic with <code>remote.storage.enable=true</code> and keep a short <code>local.retention.ms</code> for hot reads. Test catch-up reads from the remote tier before relying on it.' }
  ],
  scenarios: [
    { title: 'Disk full on a broker despite 3-day retention', symptom: 'One broker reaches 95% disk; topic retention is 3 days, but the oldest segment of a few partitions is 9 days old.', diagnose: 'The big partitions belong to a topic with low traffic per partition but large messages. <code>kafka-log-dirs.sh --describe</code> shows each partition with one huge active segment.', cause: 'Each partition received too little data to reach 1 GiB, so segments only rolled after <code>segment.ms</code> = 7 days. The data could not be deleted until rolled and expired.', fix: 'Set <code>segment.ms</code> (e.g. 1 day) on the topic. Segments now roll daily and expire on time.', fixCode: `kafka-configs.sh --bootstrap-server kafka:9092 --alter \\
  --entity-type topics --entity-name audit-events \\
  --add-config segment.ms=86400000,retention.ms=259200000`, lang: 'bash' },
    { title: 'Consumer restarts from the beginning after a long outage', symptom: 'A batch consumer was off for 10 days. On restart it reprocessed (or skipped) a huge amount of data and alarms fired.', diagnose: 'Logs show <code>OffsetOutOfRange</code> then “Resetting offset … to earliest”. The committed offset was below the log start offset. Group offsets themselves expire after <code>offsets.retention.minutes</code> (7 days) for empty groups.', cause: 'Retention had deleted the segments containing the committed offset, so the consumer applied <code>auto.offset.reset</code>.', fix: 'Decide the reset policy explicitly per consumer, monitor lag in time (not just offsets), and keep retention longer than the maximum expected downtime.' },
    { title: 'Compacted “customers” topic is 400 GB and growing', symptom: 'A compacted topic that should hold ~5M current customers keeps growing; the log cleaner metrics show it is not running.', diagnose: 'Broker log: <code>[kafka-log-cleaner-thread-0]: Error due to … OutOfMemoryError</code>. The cleaner thread died.', cause: 'One partition had a huge number of distinct keys, the cleaner’s dedupe buffer could not fit them and the thread died, so no compaction happened on that broker any more.', fix: 'Increase <code>log.cleaner.dedupe.buffer.size</code>, restart the broker to revive the cleaner, and alert on the <code>time-since-last-run-ms</code> and <code>max-dirty-percent</code> cleaner metrics.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A simplified log cleaner keeps the newest offset per key. A null value is a tombstone. What does this print (before and after the tombstone expires)?', code: `import java.util.*;

public class Main {
    record Rec(long offset, String key, String value) {}

    public static void main(String[] a) {
        List<Rec> log = List.of(new Rec(0, "k1", "a"), new Rec(1, "k2", "b"),
            new Rec(2, "k1", "c"), new Rec(3, "k3", null), new Rec(4, "k2", "d"));
        Map<String, Rec> latest = new HashMap<>();
        for (Rec r : log) latest.put(r.key(), r);
        List<Long> kept = latest.values().stream().map(Rec::offset).sorted().toList();
        List<Long> later = latest.values().stream().filter(r -> r.value() != null)
            .map(Rec::offset).sorted().toList();     // after delete.retention.ms
        System.out.println(kept + " " + later);
    }
}`, options: ['[2, 3, 4] [2, 4]', '[0, 1, 2, 3, 4] [2, 4]', '[2, 4] [2, 4]', '[0, 1, 3] [0, 1]'], answer: 0, run: true, expect: '[2, 3, 4] [2, 4]', explain: 'Compaction keeps the newest record per key with its <b>original offset</b>: k1@2, k3@3 (the tombstone), k2@4. Offsets are never renumbered, so the log has gaps. After <code>delete.retention.ms</code> the tombstone itself is removed: [2, 4].' },
    { kind: 'predict', q: 'Segments have base offsets 0, 500 and 1200. Kafka finds the segment for an offset with a floor lookup on base offsets. Which file holds offset 1199?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        TreeMap<Long, String> segments = new TreeMap<>();
        for (long base : new long[]{0, 500, 1200})
            segments.put(base, String.format("%020d.log", base));
        System.out.println(segments.floorEntry(1199L).getValue());
    }
}`, options: ['00000000000000000500.log', '00000000000000001200.log', '00000000000000000000.log', '1199.log'], answer: 0, run: true, expect: '00000000000000000500.log', explain: 'Segment files are named by their base offset, zero-padded to 20 digits. The broker keeps them in a skip-list map and takes the greatest base ≤ the target: 500. Inside it, the sparse <code>.index</code> gives a nearby file position.' },
    { kind: 'predict', q: 'Size-based retention: four closed 100 MB segments plus a 30 MB active segment, <code>retention.bytes</code> = 250 MB. Kafka deletes the oldest segments only while the partition stays at or above the limit after the deletion. What remains?', code: `public class Main {
    public static void main(String[] a) {
        long[] closed = {100, 100, 100, 100};   // MB, oldest first
        long active = 30, retention = 250;
        long size = active; for (long s : closed) size += s;
        long excess = size - retention;
        int deleted = 0;
        for (long s : closed) {
            if (excess - s < 0) break;          // deleting would drop below the limit
            excess -= s; size -= s; deleted++;
        }
        System.out.println("deleted=" + deleted + " size=" + size);
    }
}`, options: ['deleted=1 size=330', 'deleted=2 size=230', 'deleted=4 size=30', 'deleted=0 size=430'], answer: 0, run: true, expect: 'deleted=1 size=330', explain: 'The excess is 180 MB. Deleting the first segment (100) leaves 80 of excess; deleting another 100 would go under the limit, so it stops. The partition stays <b>above</b> <code>retention.bytes</code>: the limit is approximate, by whole segments.' },
    { kind: 'concept', q: '<code>retention.ms</code> = 7 days, low traffic: the active segment holds records from the last 6 days. When is the oldest of them deleted?', options: ['Not before the segment rolls (segment.ms, default 7 days) and its newest record is 7 days old', 'In 1 day', 'Immediately when the oldest record turns 7 days old', 'Never'], answer: 0, explain: 'The active segment is never deleted. After it rolls, retention looks at the <b>largest timestamp</b> in the segment, so the oldest record can live for almost <code>segment.ms + retention.ms</code>.' },
    { kind: 'concept', q: 'Why does Kafka rely on the OS page cache instead of an in-JVM cache?', options: ['Avoids double caching and GC pressure, survives broker restarts warm, and enables zero-copy sendfile to sockets', 'The JVM cannot allocate more than 4 GB', 'Page cache is persistent across reboots', 'It is required by Raft'], answer: 0, explain: 'Data written is already in the page cache; tail readers get it from RAM. Keeping it out of the heap avoids GC pauses and a second copy, and <code>FileChannel.transferTo</code> can send it to the network without copying into user space (when TLS is off).' },
    { kind: 'concept', q: 'Which statement about tiered storage (Kafka 3.9) is right?', options: ['Closed segments are copied to remote storage; local disk keeps only local.retention.ms/bytes of recent data', 'Active segments are written directly to S3', 'It works for compacted topics', 'Consumers must use a different API to read old data'], answer: 0, explain: 'A <code>RemoteLogManager</code> copies rolled segments (with indexes) to remote storage via a plugin. Brokers serve old offsets by fetching from the remote tier transparently. Compacted topics are not supported.' }
  ],
  interview: [
    { q: 'How is a partition stored on disk?', a: '<p>A directory per partition replica (<code>topic-N</code>) with segments. Each segment: a <code>.log</code> of record batches, an <code>.index</code> (relative offset → file position, sparse, one entry every <code>index.interval.bytes</code> = 4 KB), a <code>.timeindex</code> (timestamp → offset), and sometimes <code>.txnindex</code> (aborted transactions). Plus <code>leader-epoch-checkpoint</code> and producer-state <code>.snapshot</code> files. Files are named after the base offset.</p>', lvl: 'core' },
    { q: 'How does a fetch at offset X find the bytes?', a: '<p>Floor lookup on segment base offsets (a skip-list map) to choose the segment, binary search in its memory-mapped <code>.index</code> for the largest entry ≤ X, then a short sequential scan of the <code>.log</code> from that position. <code>offsetsForTimes</code> uses the <code>.timeindex</code> the same way.</p>', lvl: 'core' },
    { q: 'Explain delete vs compact retention.', a: '<ul><li><b>delete</b>: drop closed segments when their newest timestamp is older than <code>retention.ms</code> or when the partition exceeds <code>retention.bytes</code>. Good for event streams.</li><li><b>compact</b>: the log cleaner keeps the latest record per key in closed segments, preserving offsets. Good for changelogs and “current state” topics (<code>__consumer_offsets</code>, Kafka Streams changelogs, CDC tables).</li><li><b>compact,delete</b>: both: latest per key, but nothing older than retention.</li></ul>', lvl: 'core' },
    { q: 'How do tombstones work and what is delete.retention.ms?', a: '<p>A tombstone is a record with a key and a null value. Compaction removes older values of that key, and the tombstone itself stays for at least <code>delete.retention.ms</code> (default 1 day) after its segment was cleaned so consumers have time to read it. After that it is removed too. Consumers that need to see every delete must catch up within that window.</p>', lvl: 'core' },
    { q: 'What controls when compaction runs?', a: '<p>The cleaner picks the partition with the highest <b>dirty ratio</b> (uncleaned bytes / total) above <code>min.cleanable.dirty.ratio</code> (0.5). <code>min.compaction.lag.ms</code> (default 0) keeps recent records uncompacted for a minimum time, so consumers can see intermediate values; <code>max.compaction.lag.ms</code> forces compaction of records older than that even below the ratio (useful for GDPR deletes). The active segment is never cleaned.</p>', lvl: 'deep' },
    { q: 'Why is Kafka fast on spinning disks and SSDs alike?', a: '<p>Sequential appends and sequential reads, batching (record batches are compressed once by the producer and stored and sent as-is), reliance on the page cache, and zero-copy <code>sendfile</code> from page cache to socket. Random I/O is rare: only lagging consumers reading old data hit the disk.</p>', fu: 'What breaks zero-copy? TLS (encryption happens in user space) and down-conversion for very old clients.', lvl: 'core' },
    { q: 'What is tiered storage and why use it?', a: '<p>KIP-405 (early access 3.6, GA 3.9): rolled segments are copied to a remote store (S3, GCS, HDFS) through a pluggable <code>RemoteStorageManager</code>, and deleted locally after <code>local.retention.ms</code>/<code>bytes</code>. Total retention (<code>retention.ms</code>) can be months without big broker disks, and brokers become lighter to replace or rebalance because less data is local. Trade-offs: slower historical reads, a plugin to operate, and no support for compacted topics.</p>', lvl: 'deep' },
    { q: 'How do you size disk for a topic?', a: '<p>Per broker: Σ over hosted partition replicas of (min(ingress × retention.ms, retention.bytes) + one active segment), with headroom (~30–40%) for spikes and reassignments. Ingress per partition = topic ingress / partitions, multiplied by RF across the cluster. Compression ratio on the producer matters.</p>', lvl: 'deep' },
    { q: 'A consumer’s committed offset is older than the log start offset. What happens?', a: '<p>The fetch returns <code>OFFSET_OUT_OF_RANGE</code>; the consumer applies <code>auto.offset.reset</code>: <code>earliest</code> (from the log start, skipping the deleted gap), <code>latest</code>, or <code>none</code> (throw). Data in the gap is gone.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Compacted topic (Spring Boot)', lang: 'java', code: `@Bean
NewTopic customers() {
  return TopicBuilder.name("customers").partitions(12).replicas(3)
      .compact()                                               // cleanup.policy=compact
      .config(TopicConfig.DELETE_RETENTION_MS_CONFIG, "604800000")    // keep tombstones 7 d
      .config(TopicConfig.MIN_COMPACTION_LAG_MS_CONFIG, "3600000")    // 1 h before compaction
      .config(TopicConfig.SEGMENT_MS_CONFIG, "86400000")              // roll daily
      .build();
}

// delete a customer: send a tombstone
kafkaTemplate.send("customers", customerId, null);` },
    { title: 'Admin client: read and change retention', lang: 'java', code: `try (Admin admin = Admin.create(Map.of("bootstrap.servers", "kafka:9092"))) {
  var res = new ConfigResource(ConfigResource.Type.TOPIC, "orders");
  admin.incrementalAlterConfigs(Map.of(res, List.of(
      new AlterConfigOp(new ConfigEntry("retention.ms", "259200000"), AlterConfigOp.OpType.SET),
      new AlterConfigOp(new ConfigEntry("segment.ms", "86400000"), AlterConfigOp.OpType.SET))))
    .all().get();
  System.out.println(admin.describeConfigs(List.of(res)).all().get().get(res).get("retention.ms"));
}` },
    { title: 'Tiered storage (broker + topic)', lang: 'yaml', code: `# server.properties (Kafka 3.9+)
remote.log.storage.system.enable: true
remote.log.storage.manager.class.name: com.example.S3RemoteStorageManager   # plugin
remote.log.metadata.manager.class.name: org.apache.kafka.server.log.remote.metadata.storage.TopicBasedRemoteLogMetadataManager

# topic configs
remote.storage.enable: true
retention.ms: 7776000000        # 90 days in total
local.retention.ms: 86400000    # 1 day on broker disks` },
    { title: 'CLI: look inside segments', lang: 'bash', code: `# Disk usage per partition
kafka-log-dirs.sh --bootstrap-server kafka:9092 --describe --topic-list orders

# Dump records and index entries of one segment
kafka-dump-log.sh --files /var/lib/kafka/orders-3/00000000000000512031.log --print-data-log
kafka-dump-log.sh --files /var/lib/kafka/orders-3/00000000000000512031.index

# Earliest and latest offsets (log start / end)
kafka-get-offsets.sh --bootstrap-server kafka:9092 --topic orders --time earliest
kafka-get-offsets.sh --bootstrap-server kafka:9092 --topic orders --time latest` }
  ]
});
