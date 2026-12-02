IA.register({
  track: 'kafka',
  slug: 'replication-isr',
  title: 'Replication & ISR',
  tagline: 'Every partition has one <b>leader</b> and some <b>followers</b> that copy its log. The <b>in-sync replica set (ISR)</b> is the list of copies that are caught up. A write is <b>committed</b> when every ISR member has it, and the <b>high watermark</b> marks that point. <code>acks=all</code> plus <code>min.insync.replicas</code> decides how many copies must exist before the producer hears “OK”.',
  tldr: {
    problem: 'Acknowledged writes vanish after a broker dies, producers start failing with <code>NotEnoughReplicasException</code> during a rolling restart, or consumers sit idle even though the leader has new records.',
    model: 'Followers <b>fetch</b> from the leader like consumers. Each replica has a <b>log end offset (LEO)</b>. The leader keeps followers that caught up within <code>replica.lag.time.max.ms</code> in the ISR, and moves the <b>high watermark (HW)</b> to the smallest LEO in the ISR. Consumers only read below the HW. Only an ISR member can become leader, unless you enable <b>unclean</b> election.',
    hook: '“Is <code>acks=all</code> enough to never lose data?” No. If the ISR has shrunk to the leader alone, <code>acks=all</code> means “one copy”. You need <code>min.insync.replicas=2</code> (with RF=3) so the broker <b>refuses</b> writes it cannot replicate.',
    facts: [
      { v: '30 s', l: 'default <code>replica.lag.time.max.ms</code> (since Kafka 2.5; it was 10 s): a follower that has not caught up within this window is dropped from the ISR' },
      { v: '1', l: 'default <code>min.insync.replicas</code>: with the default, <code>acks=all</code> can be satisfied by the leader alone. Set 2 for RF=3' },
      { v: 'false', l: 'default <code>unclean.leader.election.enable</code> since Kafka 0.11: an out-of-sync replica never becomes leader, so the partition stays offline instead of losing data' }
    ]
  },
  intro: {
    what: 'Kafka keeps several copies (<b>replicas</b>) of each partition on different brokers. One copy is the <b>leader</b>: every write and (by default) every read goes to it. The others are <b>followers</b> that keep copying the leader’s log. If the leader’s broker dies, a follower that was fully caught up takes over, so nothing that was acknowledged is lost.',
    analogy: { icon: '📝', title: 'A teacher and note-takers', text: 'The teacher (leader) writes on the board. Students (followers) copy it into their notebooks. The teacher only says “that line is final” (high watermark) once every attentive student (the ISR) has copied it. A student who dozes off is no longer counted as attentive. If the teacher leaves, an attentive student takes over, so no final line goes missing.' },
    steps: [
      { t: 'Replication factor', d: 'A topic with <code>replication.factor=3</code> has three copies of every partition, on three different brokers.', code: 'kafka-topics.sh --create --topic orders --partitions 6 \\\n  --replication-factor 3 --bootstrap-server localhost:9092', lang: 'bash' },
      { t: 'Leader takes writes', d: 'The producer sends to the leader, which appends to its log. Its log end offset (LEO) moves forward.' },
      { t: 'Followers fetch', d: 'Followers send fetch requests to the leader, append what they get, and report their own LEO.' },
      { t: 'High watermark = committed', d: 'When all in-sync replicas have a record, the leader moves the high watermark past it. Consumers can read it now.' },
      { t: 'Slow follower leaves the ISR', d: 'A follower that falls behind for more than 30 s is removed from the ISR, so it no longer holds up the high watermark.' },
      { t: 'Leader fails', d: 'The controller picks a new leader from the ISR. Committed records are on every ISR member, so they survive.' },
      { t: 'Go deeper', d: 'The producer side of <code>acks</code> is in <a href="producers.html">Producers</a>; who elects leaders is in <a href="kraft.html">KRaft</a>. For the system-design view see <a href="../../cb-sys-design/system-design/systems/kafka-internals.html">Kafka internals</a>, and for Spring settings <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.' }
    ],
    widget: 'replication-isr-intro',
    terms: [
      ['replica', 'One copy of a partition, stored on one broker.'],
      ['ISR', 'In-sync replicas: the leader plus followers that are caught up.'],
      ['LEO', 'Log end offset: the offset the next record will get on that replica.'],
      ['high watermark', 'Offset up to which every ISR member has the data. Consumers read only below it.'],
      ['acks', 'Producer setting: how many acknowledgements to wait for (0, 1 or all).'],
      ['min.insync.replicas', 'With acks=all, the minimum ISR size needed for the broker to accept a write.']
    ]
  },
  visual: {
    title: 'Three replicas: LEO, high watermark and the ISR',
    caption: 'Pick a scenario and press Play. Solid cells are below the <b>high watermark</b> (committed, visible to consumers). Outlined cells are written but not yet committed. Watch a slow follower drop out of the ISR, and what a leader failure does to uncommitted records.'
  },
  gotchas: [
    { trap: '<code>acks=all</code> with the default <code>min.insync.replicas=1</code>', code: `# topic: replication.factor=3, min.insync.replicas=1 (broker default)
# two followers fall behind and leave the ISR
# ISR = [leader]  → acks=all is satisfied by one copy
# leader's disk dies → acknowledged writes are gone`, lang: 'bash', why: '<code>acks=all</code> means “all replicas <i>currently in the ISR</i>”, not “all replicas”. When the ISR shrinks to the leader, one copy is enough.', fix: 'Set <code>min.insync.replicas=2</code> on the topic or broker with RF=3. The broker then rejects writes with <code>NOT_ENOUGH_REPLICAS</code> when only one copy is in sync: you trade availability for durability.' },
    { trap: 'RF=3 and <code>min.insync.replicas=3</code>', why: 'Any single broker restart (a rolling upgrade, a GC pause) drops the ISR to 2 and every <code>acks=all</code> producer fails until it rejoins.', fix: 'Use <code>min.insync.replicas = RF − 1</code>: RF=3 with 2 tolerates one broker down for writes and one more for reads without losing committed data.' },
    { trap: 'Expecting <code>min.insync.replicas</code> to protect <code>acks=1</code> producers', why: 'The setting is checked only for <code>acks=all</code>. With <code>acks=1</code> the leader acknowledges after its own append; if it fails before followers copy the record, the record is lost when a follower becomes leader and the old leader truncates its log.', fix: 'Use <code>acks=all</code> (the default since Kafka clients 3.0, together with idempotence). Check older clients and frameworks that pin <code>acks=1</code>.' },
    { trap: 'Turning on <code>unclean.leader.election.enable</code> to “fix” an offline partition', code: `kafka-configs.sh --bootstrap-server localhost:9092 --alter \\
  --entity-type topics --entity-name orders \\
  --add-config unclean.leader.election.enable=true`, lang: 'bash', why: 'An out-of-sync replica becomes leader. Everything it never received is gone, and the returning old leader truncates its log to match. Consumers may have already read those records (offsets get reused for different data).', fix: 'Prefer waiting for an ISR member to come back. If availability must win, do it consciously per topic (metrics, logs), and record which offset range was lost. <code>kafka-leader-election.sh --election-type unclean</code> does a one-off unclean election.' },
    { trap: 'Reading “the follower has the data” as “consumers can see it”', why: 'Consumers can only fetch up to the high watermark. A record on the leader but not yet on every ISR member is invisible, which looks like consumer lag when one follower is slow but still in the ISR.', fix: 'Watch replica fetch latency and the ISR. A follower that is slow but inside the 30 s window holds the HW back; fix its disk or network, or move the replica.' },
    { trap: 'All replicas in one rack or availability zone', why: 'Without <code>broker.rack</code>, Kafka places replicas without regard to zones. An AZ outage can take every copy of a partition.', fix: 'Set <code>broker.rack</code> on each broker: replica assignment then spreads replicas across racks. Since 2.4 (KIP-392), consumers can also fetch from the nearest replica with <code>client.rack</code> and <code>replica.selector.class=org.apache.kafka.common.replica.RackAwareReplicaSelector</code>, saving cross-AZ traffic.' }
  ],
  scenarios: [
    { title: 'Rolling restart breaks every producer', symptom: 'During a broker upgrade, producers log <code>NotEnoughReplicasException</code> for minutes and the order service returns 500s.', diagnose: '<code>kafka-topics.sh --describe --under-min-isr-partitions</code> lists the affected partitions. The topic had RF=2 and <code>min.insync.replicas=2</code>.', cause: 'With RF=2 and min ISR 2, restarting either broker leaves one in-sync copy, below the minimum, so the broker rejects every <code>acks=all</code> write.', fix: 'Use RF=3 with <code>min.insync.replicas=2</code>. Restart one broker at a time and wait until <code>UnderReplicatedPartitions</code> is 0 before the next one.', fixCode: `kafka-topics.sh --bootstrap-server kafka:9092 --describe --under-replicated-partitions
kafka-topics.sh --bootstrap-server kafka:9092 --describe --under-min-isr-partitions
# both empty → safe to restart the next broker`, lang: 'bash' },
    { title: 'Acknowledged payments disappear after a broker crash', symptom: 'The payment service logged a successful send for offsets 5120–5180. After the leader broker’s host died, consumers never saw them.', diagnose: 'Producer config showed <code>acks=1</code>, set years ago for latency. The new leader’s log ended at 5119.', cause: 'With <code>acks=1</code> the leader acknowledged before followers fetched. The new leader (an ISR member that had not yet copied those records) is correct by protocol: the records were never committed.', fix: 'Switch to <code>acks=all</code> + <code>enable.idempotence=true</code> (client defaults since 3.0) and <code>min.insync.replicas=2</code>. Latency rose by about one replication round-trip.', fixCode: `spring:
  kafka:
    producer:
      acks: all
      properties:
        enable.idempotence: true
        delivery.timeout.ms: 120000`, lang: 'yaml' },
    { title: 'ISR flapping on one broker', symptom: 'Alerts fire for <code>IsrShrinksPerSec</code> and <code>IsrExpandsPerSec</code> every few minutes, always involving broker 4.', diagnose: 'Broker 4 shows long GC pauses and a saturated disk. Its fetcher threads fall behind on hot partitions, then catch up.', cause: 'The follower repeatedly lags beyond <code>replica.lag.time.max.ms</code>, gets removed, catches up and is re-added. Each shrink also risks <code>min.insync.replicas</code> violations.', fix: 'Fix the root cause (heap, disk, noisy neighbour), raise <code>num.replica.fetchers</code> if CPU allows, and rebalance leaders and replicas away from the broker meanwhile.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'The leader computes the high watermark as the smallest LEO among ISR members. What does this print?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        Map<String, Long> leo = new LinkedHashMap<>();
        leo.put("b1", 10L); leo.put("b2", 8L); leo.put("b3", 5L);
        Set<String> isr = new LinkedHashSet<>(List.of("b1", "b2", "b3"));
        System.out.print(hw(leo, isr) + " ");
        isr.remove("b3");            // b3 lagged longer than replica.lag.time.max.ms
        System.out.println(hw(leo, isr));
    }
    static long hw(Map<String, Long> leo, Set<String> isr) {
        return isr.stream().mapToLong(leo::get).min().orElseThrow();
    }
}`, options: ['5 8', '10 10', '8 8', '5 5'], answer: 0, run: true, expect: '5 8', explain: 'With all three in the ISR, the slowest (b3, LEO 5) holds the HW at 5. Removing b3 from the ISR lets the HW jump to b2’s LEO, <b>8</b>. That is exactly why slow followers are dropped: so they stop blocking commits.' },
    { kind: 'predict', q: 'RF=3, <code>min.insync.replicas=2</code>. Four writes arrive while the ISR size is 3, 2, 1, 2. How many are accepted for <code>acks=all</code> and for <code>acks=1</code>?', code: `public class Main {
    public static void main(String[] a) {
        int minIsr = 2;
        int[] isrSizes = {3, 2, 1, 2};
        int ok = 0, rejected = 0, okAcks1 = 0;
        for (int isr : isrSizes) {
            if (isr >= minIsr) ok++; else rejected++;   // acks=all checks min.insync.replicas
            okAcks1++;                                  // acks=1 does not
        }
        System.out.println("all:" + ok + "/" + rejected + " one:" + okAcks1);
    }
}`, options: ['all:3/1 one:4', 'all:4/0 one:4', 'all:3/1 one:3', 'all:2/2 one:4'], answer: 0, run: true, expect: 'all:3/1 one:4', explain: 'The min-ISR check applies only to <code>acks=all</code> producers: the write during ISR=1 fails with <code>NOT_ENOUGH_REPLICAS</code> (retriable). <code>acks=1</code> writes all succeed, including the one that exists on a single disk.' },
    { kind: 'concept', q: 'A follower is up and fetching but is 2 minutes behind on a hot partition. Default settings. What is its state?', options: ['In the ISR, holding back the high watermark', 'Out of the ISR; the HW advances without it', 'In the ISR; the producer waits for it with acks=1', 'Removed from the replica list'], answer: 1, explain: 'A follower stays in the ISR only if it has fully caught up within <code>replica.lag.time.max.ms</code> (30 s). It is still a replica and keeps fetching; it rejoins the ISR when it catches up.' },
    { kind: 'concept', q: 'The leader appended offsets 100–104, followers have up to 101, the HW is 102. The leader crashes and an ISR follower with LEO 102 becomes leader. What happens to 102–104?', options: ['Lost; the old leader truncates them when it returns, and the producer retries if it never got an ack', 'Kept: the old leader re-sends them', 'Copied from the old leader’s disk by the controller', 'Consumers saw them, so they are kept'], answer: 0, explain: 'Records above the HW were never committed, so no <code>acks=all</code> producer got an ack for them. Consumers never saw them either (they read below the HW). The returning broker truncates to the leader-epoch boundary and re-fetches.' },
    { kind: 'concept', q: 'Why did Kafka (KIP-101, 0.11) switch follower truncation from the high watermark to <b>leader epochs</b>?', options: ['HW-based truncation could lose committed data or make replicas diverge after quick successive failures', 'To make fetches faster', 'To remove ZooKeeper', 'To allow more partitions'], answer: 0, explain: 'A follower learns the HW one fetch late. Truncating to its own stale HW after a restart could throw away committed records, or leave two replicas with different data at the same offset. A leader epoch (generation number) plus the start offset of each epoch lets a follower ask the leader exactly where its log diverges.' },
    { kind: 'concept', q: 'RF=3, <code>min.insync.replicas=2</code>, <code>unclean.leader.election.enable=false</code>. Two brokers holding replicas of partition P go down. What do producers and consumers see?', options: ['Producers with acks=all fail; consumers can still read committed data from the remaining leader if it is in the ISR', 'Everything keeps working', 'Both fail immediately', 'Producers succeed, consumers fail'], answer: 0, explain: 'If the surviving replica is the in-sync leader, reads continue up to the HW but <code>acks=all</code> writes are rejected because ISR (1) &lt; 2. If the survivor was out of sync, the partition is offline until an ISR member returns.' }
  ],
  interview: [
    { q: 'Explain leader, follower and ISR.', a: '<p>Each partition has <code>replication.factor</code> replicas on different brokers. One is the leader and handles produce (and by default fetch) requests. Followers fetch from the leader and append the same records at the same offsets. The <b>ISR</b> is the leader plus followers that caught up to the leader’s LEO within <code>replica.lag.time.max.ms</code>. The controller stores the ISR in metadata; only ISR members are eligible to become leader (with clean election).</p>', lvl: 'core' },
    { q: 'What is the high watermark and how does it differ from the LEO?', a: '<p><b>LEO</b> is per replica: the offset of the next record it will append. The <b>high watermark</b> is per partition: the minimum LEO across the ISR, tracked by the leader and passed to followers in fetch responses. Records below the HW are committed: they are on every ISR member and visible to consumers. With transactions, <code>read_committed</code> consumers are further limited by the <b>last stable offset</b> (LSO).</p>', lvl: 'core' },
    { q: 'How do acks and min.insync.replicas work together?', a: '<ul><li><code>acks=0</code>: no wait. <code>acks=1</code>: leader appended. <code>acks=all</code> (<code>-1</code>): every current ISR member has it, i.e. the HW passed it.</li><li><code>min.insync.replicas</code> is checked for <code>acks=all</code> only: if ISR size &lt; min, the broker rejects with <code>NOT_ENOUGH_REPLICAS</code>.</li><li>RF=3, min ISR=2, acks=all: survives one broker loss with no data loss and continued writes.</li></ul>', fu: 'What if the ISR shrinks after the record is appended but before the ack? The leader can return <code>NOT_ENOUGH_REPLICAS_AFTER_APPEND</code>: the record is in the log but the producer sees an error and retries, which idempotence dedupes.', lvl: 'core' },
    { q: 'What is unclean leader election and when would you enable it?', a: '<p>Electing a replica that is not in the ISR when no ISR member is alive. The partition comes back online, but records the new leader never received are lost, and other replicas truncate to match. It is off by default since 0.11. Enable it only for topics where availability matters more than completeness (metrics, logs), and preferably per topic.</p>', lvl: 'core' },
    { q: 'What are leader epochs and what problem do they solve?', a: '<p>Each leader change increments the partition’s <b>leader epoch</b>; each replica keeps a checkpoint of (epoch → start offset). After a restart, a follower sends <code>OffsetsForLeaderEpoch</code> to the leader to find where its log diverged, then truncates exactly there. Before KIP-101 it truncated to its own (possibly stale) HW, which could lose committed data or leave replicas with different records at the same offset. Epochs also fence zombie leaders: requests with an old epoch are rejected.</p>', lvl: 'deep' },
    { q: 'Why does a slow follower get removed from the ISR instead of slowing everyone down?', a: '<p>The HW is the minimum LEO of the ISR, so one slow member would stall commits and every <code>acks=all</code> producer. Removing it after <code>replica.lag.time.max.ms</code> lets commits continue on the remaining members. Since Kafka 0.9, only time lag counts (the message-count setting <code>replica.lag.max.messages</code> was removed) because count-based lag flapped under bursts.</p>', lvl: 'core' },
    { q: 'How does Kafka choose a new leader when a broker fails?', a: '<p>The active controller (KRaft quorum leader in 4.x) notices the broker’s session expired, and for each partition it led picks the first live replica in the assignment order that is also in the ISR, bumps the leader epoch and writes the change to the metadata log. Brokers learn the new leader from metadata; clients get <code>NOT_LEADER_OR_FOLLOWER</code> and refresh metadata. Later, <b>preferred leader election</b> (auto by default, <code>auto.leader.rebalance.enable</code>) moves leadership back to the first replica in the list to balance load.</p>', lvl: 'deep' },
    { q: 'How do you make replication rack/AZ aware?', a: '<p>Set <code>broker.rack</code> on every broker. Rack-aware assignment places a partition’s replicas in different racks when possible. Since 2.4 (KIP-392), consumers with <code>client.rack</code> can read from a follower in their zone if the broker uses <code>RackAwareReplicaSelector</code>, which cuts cross-AZ transfer cost. Followers still only serve data up to the HW.</p>', lvl: 'deep' },
    { q: 'Which metrics tell you replication is unhealthy?', a: '<ul><li><code>UnderReplicatedPartitions</code> &gt; 0: some replica is out of the ISR.</li><li><code>UnderMinIsrPartitionCount</code> &gt; 0: <code>acks=all</code> writes are failing.</li><li><code>OfflinePartitionsCount</code> &gt; 0: no leader at all.</li><li><code>IsrShrinksPerSec</code> / <code>IsrExpandsPerSec</code>: flapping.</li><li>Replica fetcher lag and request latency per broker.</li></ul>', lvl: 'core' },
    { q: 'What is KIP-966 (Eligible Leader Replicas) about?', a: '<p>With clean election, a replica removed from the ISR is not eligible even if it actually has every committed record (for example, it fell out of the ISR <i>after</i> the HW stopped moving because writes were rejected for min-ISR). KIP-966 tracks an <b>ELR</b> set: replicas that are guaranteed to have all data up to the HW, so they can become leader safely. It arrived in the Kafka 4.x line (KRaft only); check your version’s release notes before relying on it.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Durable producer (Java client)', lang: 'java', code: `Properties p = new Properties();
p.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, "kafka-1:9092,kafka-2:9092");
p.put(ProducerConfig.ACKS_CONFIG, "all");                     // default since 3.0
p.put(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG, true);        // default since 3.0
p.put(ProducerConfig.DELIVERY_TIMEOUT_MS_CONFIG, 120_000);    // total time incl. retries
p.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
p.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);

try (var producer = new KafkaProducer<String, String>(p)) {
  producer.send(new ProducerRecord<>("payments", id, json), (md, ex) -> {
    if (ex instanceof NotEnoughReplicasException) log.warn("ISR below min, retrying");
    else if (ex != null) log.error("send failed after retries", ex);
  });
}`, note: '<code>NotEnoughReplicasException</code> is retriable: the producer keeps retrying until <code>delivery.timeout.ms</code> expires.' },
    { title: 'Topic with RF=3, min ISR 2 (Spring Boot)', lang: 'java', code: `@Bean
NewTopic payments() {
  return TopicBuilder.name("payments")
      .partitions(12)
      .replicas(3)
      .config(TopicConfig.MIN_IN_SYNC_REPLICAS_CONFIG, "2")
      .config(TopicConfig.UNCLEAN_LEADER_ELECTION_ENABLE_CONFIG, "false")
      .build();
}` },
    { title: 'application.yml', lang: 'yaml', code: `spring:
  kafka:
    producer:
      acks: all
      retries: 2147483647           # bounded by delivery.timeout.ms
      properties:
        enable.idempotence: true
    consumer:
      properties:
        client.rack: eu-west-1a     # fetch from the closest replica (KIP-392)` },
    { title: 'CLI: inspect and repair', lang: 'bash', code: `# Leader, replicas and ISR of every partition
kafka-topics.sh --bootstrap-server kafka:9092 --describe --topic payments
# Topic: payments Partition: 0 Leader: 1 Replicas: 1,2,3 Isr: 1,3

kafka-topics.sh --bootstrap-server kafka:9092 --describe --under-min-isr-partitions

# Move leadership back to preferred replicas
kafka-leader-election.sh --bootstrap-server kafka:9092 \\
  --election-type preferred --all-topic-partitions

kafka-configs.sh --bootstrap-server kafka:9092 --alter \\
  --entity-type topics --entity-name payments --add-config min.insync.replicas=2` }
  ]
});
