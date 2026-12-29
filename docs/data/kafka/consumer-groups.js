IA.register({
  track: 'kafka',
  slug: 'consumer-groups',
  title: 'Consumer groups & rebalancing',
  lang: 'java',
  tagline: 'A consumer group splits a topic’s partitions among its members, and a <b>rebalance</b> re-splits them whenever members join, leave or time out. Eager rebalances stop the world; <b>cooperative sticky</b> moves only what must move; <b>static membership</b> avoids rebalances on restarts; and Kafka 4.0’s <b>new consumer protocol (KIP-848)</b> moves assignment to the broker.',
  tldr: {
    problem: 'Every deploy triggers rebalance storms, consumers get kicked out for slow processing and re-process batches, and lag grows while the group spends minutes “rebalancing”.',
    model: 'Each partition → exactly one member of the group. Membership is kept alive by heartbeats (<code>session.timeout.ms</code>) and by calling <code>poll()</code> often enough (<code>max.poll.interval.ms</code>). Any membership change triggers a rebalance.',
    hook: 'Use <code>CooperativeStickyAssignor</code> (or <code>group.protocol=consumer</code> on 4.0+), set <code>group.instance.id</code> for stateful pods, and keep per-poll work well under <code>max.poll.interval.ms</code>.',
    facts: [
      { v: '45 s', l: '<code>session.timeout.ms</code> default since 3.0 (was 10 s): heartbeat silence before a member is evicted' },
      { v: '5 min', l: '<code>max.poll.interval.ms</code> default: max gap between <code>poll()</code> calls before the member leaves the group' },
      { v: '4.0', l: 'KIP-848 consumer rebalance protocol GA (<code>group.protocol=consumer</code>): broker-side, incremental assignment' }
    ]
  },
  intro: {
    what: 'Consumers that share a <b>group.id</b> form a <b>consumer group</b> and share the work: each partition of the topic is read by exactly one of them. If a consumer joins or crashes, the group <b>rebalances</b>: partitions are redistributed. Different groups are independent; each gets every record.',
    analogy: { icon: '🍕', title: 'Sharing pizza slices', text: 'Six slices (partitions), friends at the table (consumers). When a friend arrives, the eager way is everyone puts their slices back and the host deals again. The cooperative way: two people each hand one slice to the newcomer and keep eating.' },
    steps: [
      { t: 'Join', d: 'Consumers with the same <code>group.id</code> register with the group coordinator broker.' },
      { t: 'Assign', d: 'An assignor (range, round-robin, sticky, cooperative-sticky, or the broker with KIP-848) maps partitions to members.' },
      { t: 'Stay alive', d: 'Heartbeats prove the process is up; calling <code>poll()</code> often proves it is making progress.' },
      { t: 'Rebalance', d: 'Join, leave, crash, timeout or partition-count change → reassignment. Commit offsets for partitions you lose.', code: 'consumer.subscribe(List.of("orders"), new ConsumerRebalanceListener() {\n  public void onPartitionsRevoked(Collection<TopicPartition> p) { consumer.commitSync(); }\n  public void onPartitionsAssigned(Collection<TopicPartition> p) { }\n});' }
    ],
    widget: 'consumer-groups-intro',
    terms: [
      ['group coordinator', 'The broker that manages a group’s membership and stores its offsets.'],
      ['assignor', 'The strategy that decides which member gets which partitions.'],
      ['rebalance', 'Redistribution of partitions after membership changes.'],
      ['static membership', 'A member with a fixed <code>group.instance.id</code>; a quick restart keeps its partitions without a rebalance.'],
      ['lag', 'How far the group is behind the end of the log, per partition.']
    ]
  },
  visual: {
    title: 'Rebalance: eager vs cooperative',
    caption: 'Six partitions, a group of consumers. Add or remove a consumer and compare <b>eager</b> (everyone revokes everything, processing stops) with <b>cooperative sticky</b> (only the moved partitions pause).'
  },
  gotchas: [
    { trap: 'Slow processing kicks the consumer out', code: 'max.poll.records=500\n# 500 records × 700 ms = 350 s > max.poll.interval.ms (300 s)', lang: 'text', why: 'Heartbeats come from a background thread, so the member looks alive, but if <code>poll()</code> isn’t called within <code>max.poll.interval.ms</code> the client leaves the group. Its commit then fails (<code>CommitFailedException</code>), the batch is re-processed elsewhere, and the cycle repeats.', fix: 'Lower <code>max.poll.records</code>, raise <code>max.poll.interval.ms</code> for genuinely slow work, or hand work to a pool with pause()/resume().' },
    { trap: 'Rolling deploy = N rebalances', why: 'With eager assignors each pod stop and start triggers a full stop-the-world rebalance. 20 pods → 40 rebalances.', fix: 'CooperativeStickyAssignor (incremental) and static membership (<code>group.instance.id</code> = pod name, with session timeout longer than the restart).' },
    { trap: 'Not committing on revocation', why: 'Partitions taken away mid-batch are picked up by another member from the last committed offset: everything since is processed twice.', fix: 'Commit synchronously in <code>onPartitionsRevoked</code> (Spring does this for you in its container) and make handlers idempotent.' },
    { trap: 'More consumers than partitions', why: 'Extra members get nothing. Teams scale pods to fix lag and see no change.', fix: 'Scale up to the partition count; beyond that, add partitions (beware key remapping) or parallelize within a consumer.' },
    { trap: 'Static membership with a short session timeout', why: 'With <code>group.instance.id</code>, a leaving member does not send LeaveGroup; the group waits <code>session.timeout.ms</code>. Too short and a restart still rebalances; too long and a really dead pod’s partitions stall that long.', fix: 'Set session timeout slightly above the typical restart time (e.g. 60–120 s) and accept that stall for real failures.' },
    { trap: 'Switching assignor in one deploy', why: 'Moving from eager (range) to cooperative directly: members with different protocols can’t agree, and the group fails to form.', fix: 'Two rolling bounces: first list both (<code>cooperative-sticky, range</code>), then remove <code>range</code>.' }
  ],
  scenarios: [
    { title: 'Rebalance storm: the group never makes progress',
      symptom: 'Logs repeat “Attempt to heartbeat failed since group is rebalancing” and <code>CommitFailedException</code>; lag only rises.',
      diagnose: 'Processing time per poll (batch of 500 calling a slow API) exceeds <code>max.poll.interval.ms</code>. Each member drops out in turn.',
      cause: 'Poll loop too slow, not a broker problem.',
      fix: '<code>max.poll.records=50</code>, time-box external calls, and alert on <code>time-between-poll-max</code>.',
      fixCode: 'max.poll.records=50\nmax.poll.interval.ms=600000', lang: 'text' },
    { title: 'Kafka Streams app rebuilds state on every deploy',
      symptom: 'Each rolling restart triggers restores of large state stores from changelog topics, taking 20 minutes.',
      cause: 'Dynamic membership: each restart moves tasks to other instances, which restore their state.',
      fix: 'Static membership (<code>group.instance.id</code>) plus <code>session.timeout.ms</code> above restart time; standby replicas (<code>num.standby.replicas=1</code>).' },
    { title: 'Upgrading to Kafka 4.0 clients',
      symptom: 'Team wants shorter rebalances on a 200-member group.',
      fix: 'With 4.0 brokers and clients, set <code>group.protocol=consumer</code> (KIP-848). The broker computes assignments incrementally (<code>group.remote.assignor</code> uniform/range); there is no global sync barrier, and client-side <code>partition.assignment.strategy</code> no longer applies. Migrate online with a rolling bounce, or convert the group while it is empty.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Two topics with 3 partitions each, two consumers. Range vs round-robin?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    String[] consumers = {"c0", "c1"};
    String[] topics = {"a", "b"};
    Map<String, Integer> range = new TreeMap<>(), rr = new TreeMap<>();
    for (String t : topics) {                       // range: per topic, contiguous ranges
      int n = 3, per = n / consumers.length, extra = n % consumers.length;
      for (int i = 0; i < consumers.length; i++)
        range.merge(consumers[i], per + (i < extra ? 1 : 0), Integer::sum);
    }
    int i = 0;                                      // round-robin over all partitions
    for (String t : topics) for (int p = 0; p < 3; p++) rr.merge(consumers[i++ % 2], 1, Integer::sum);
    System.out.println("range " + range + " roundrobin " + rr);
  }
}`, options: ['range {c0=3, c1=3} roundrobin {c0=3, c1=3}', 'range {c0=4, c1=2} roundrobin {c0=3, c1=3}', 'range {c0=2, c1=4} roundrobin {c0=4, c1=2}', 'range {c0=6, c1=0} roundrobin {c0=3, c1=3}'], answer: 1, explain: 'Range assigns per topic, and the first consumer gets the remainder <i>for every topic</i>: c0 gets 2+2. It is the default first assignor in Java clients because it co-partitions topics for joins.', run: true, expect: 'range {c0=4, c1=2} roundrobin {c0=3, c1=3}' },
    { kind: 'predict', q: 'c2 joins a group where c0 owns [0,1,2] and c1 owns [3,4,5]. How many partitions are revoked?', code: `import java.util.*;

public class Main {
  public static void main(String[] a) {
    Map<String, List<Integer>> owned = new LinkedHashMap<>();
    owned.put("c0", new ArrayList<>(List.of(0, 1, 2)));
    owned.put("c1", new ArrayList<>(List.of(3, 4, 5)));
    owned.put("c2", new ArrayList<>());
    int target = 6 / owned.size();
    int eager = 0;
    for (var l : owned.values()) eager += l.size();       // eager: everyone revokes all
    int coop = 0;
    List<Integer> moved = new ArrayList<>();
    for (var l : owned.values())
      while (l.size() > target) { moved.add(l.remove(l.size() - 1)); coop++; }
    owned.get("c2").addAll(moved);
    System.out.println("eager=" + eager + " cooperative=" + coop + " " + owned);
  }
}`, options: ['eager=6 cooperative=6 {c0=[0, 1], c1=[3, 4], c2=[2, 5]}', 'eager=6 cooperative=2 {c0=[0, 1], c1=[3, 4], c2=[2, 5]}', 'eager=2 cooperative=2 {c0=[0, 1], c1=[3, 4], c2=[2, 5]}', 'eager=6 cooperative=2 {c0=[0, 1, 2], c1=[3, 4, 5], c2=[]}'], answer: 1, explain: 'Eager: all 6 partitions stop while the group re-forms. Cooperative sticky: only the 2 partitions that move are revoked (in a second round they are assigned to c2); the other 4 keep processing.', run: true, expect: 'eager=6 cooperative=2 {c0=[0, 1], c1=[3, 4], c2=[2, 5]}' },
    { kind: 'predict', q: 'Is this consumer still in the group after the batch?', code: `public class Main {
  public static void main(String[] a) {
    int maxPollRecords = 500;
    long perRecordMs = 700, maxPollIntervalMs = 300_000, sincePoll = 0;
    for (int i = 0; i < maxPollRecords; i++) sincePoll += perRecordMs;
    System.out.println(sincePoll > maxPollIntervalMs
        ? "left group: " + sincePoll / 1000 + " s between polls"
        : "ok: " + sincePoll / 1000 + " s");
  }
}`, options: ['ok: 350 s', 'left group: 350 s between polls', 'ok: 300 s', 'left group: 500 s between polls'], answer: 1, explain: '350 s > 300 s default. The client proactively leaves, the batch is re-delivered to another member, and its own commit fails.', run: true, expect: 'left group: 350 s between polls' },
    { kind: 'concept', q: 'Which timeout detects a crashed (hard-killed) consumer process?', options: ['max.poll.interval.ms', 'session.timeout.ms (missed heartbeats)', 'request.timeout.ms', 'fetch.max.wait.ms'], answer: 1, explain: 'A dead process sends no heartbeats; after <code>session.timeout.ms</code> (45 s default) the coordinator evicts it. A live but stuck poll loop is caught by <code>max.poll.interval.ms</code>.' },
    { kind: 'concept', q: 'Partition end offsets [120, 95, 300], committed [120, 80, 150]. Total lag?', options: ['0', '15', '165', '515'], answer: 2, explain: '0 + 15 + 150 = 165. Look per partition: p2 has almost all of it, a hint of a hot key or a stuck consumer.' },
    { kind: 'concept', q: 'A pod with <code>group.instance.id=pod-3</code> restarts in 20 s; <code>session.timeout.ms=60000</code>. What happens?', options: ['Full rebalance twice', 'No rebalance: it rejoins with the same id and gets its partitions back', 'Its partitions are deleted', 'The group is blocked forever'], answer: 1, explain: 'Static members don’t send LeaveGroup on shutdown; within the session timeout they rejoin with the same assignment. Their partitions are unprocessed for those 20 s.' }
  ],
  interview: [
    { q: 'What triggers a rebalance?', a: '<ul><li>A member joins or leaves (LeaveGroup on close).</li><li>Session timeout (no heartbeats).</li><li><code>max.poll.interval.ms</code> exceeded.</li><li>Subscription changes: new topic matching a pattern, partitions added.</li></ul>', lvl: 'core' },
    { q: 'Eager vs cooperative rebalancing?', a: '<p>Eager (range, round-robin, sticky): every member revokes all partitions, then the group re-assigns: stop-the-world. Cooperative (<code>CooperativeStickyAssignor</code>, 2.4+): members keep what they own; only partitions that must move are revoked, then assigned in a follow-up round. Processing continues on unaffected partitions.</p>', lvl: 'core' },
    { q: 'What is static membership?', a: '<p><code>group.instance.id</code> gives a member a persistent identity (KIP-345, 2.3+). A restart within <code>session.timeout.ms</code> rejoins without a rebalance and gets the same partitions, good for stateful consumers and Streams. Trade-off: a truly dead member is detected only after the session timeout.</p>', lvl: 'core' },
    { q: 'What changed with KIP-848 in Kafka 4.0?', a: '<p>A new group protocol (<code>group.protocol=consumer</code>, GA in 4.0). The group coordinator on the broker computes assignments (server-side assignors <code>uniform</code>/<code>range</code>), and members converge incrementally via heartbeats. No global JoinGroup/SyncGroup barrier, so one slow member doesn’t stall everyone; rebalances are faster and less disruptive. The classic protocol remains the default for clients.</p>', lvl: 'deep' },
    { q: 'session.timeout.ms vs heartbeat.interval.ms vs max.poll.interval.ms?', a: '<p>Heartbeats are sent every <code>heartbeat.interval.ms</code> (3 s) by a background thread; missing them for <code>session.timeout.ms</code> (45 s) evicts a dead process. <code>max.poll.interval.ms</code> (5 min) catches a live process whose poll loop is stuck or too slow.</p>', lvl: 'core' },
    { q: 'How do you avoid duplicates during a rebalance?', a: '<p>Commit processed offsets in <code>onPartitionsRevoked</code>; with cooperative rebalancing only the revoked partitions need it. Still design for at-least-once: idempotent writes or dedup by event id. For exactly-once read-process-write use transactions with <code>sendOffsetsToTransaction</code> (group metadata fencing since 2.5).</p>', lvl: 'deep' },
    { q: 'How do you monitor consumer groups?', a: '<p>Per-partition lag (offset and time), rebalance rate and duration, <code>time-between-poll-max</code>, commit failures, members with no assignment. Tools: <code>kafka-consumer-groups.sh --describe --members --verbose</code>, Burrow, Prometheus exporters.</p>', lvl: 'core' },
    { q: 'Range vs round-robin vs sticky assignors?', a: '<p>Range: per topic, contiguous ranges; co-partitions topics (same partition numbers go to the same consumer) but can be unbalanced across many topics. Round-robin: even across all partitions. Sticky: balanced and preserves previous assignment to reduce movement. Cooperative sticky: sticky + incremental protocol. The Java default list is <code>[range, cooperative-sticky]</code> (3.0+), which allows upgrading to cooperative by removing range.</p>', lvl: 'deep' },
    { q: 'A group has high lag on only one partition. What do you check?', a: '<p>Hot key (bytes-in per partition), a poison record causing retries on that partition, the owning consumer being slow (GC, a bad host), or a long-running record blocking the partition. Lag on all partitions points instead to under-provisioned consumers or a slow downstream. See also <a href="../../cb-sys-design/system-design/systems/kafka-internals.html">Kafka internals</a>.</p>', lvl: 'deep' },
    { q: 'How does Spring Kafka handle concurrency and rebalances?', a: '<p><code>concurrency</code> on the listener container creates N consumers in the group; the container commits on revocation and pauses/resumes for back-off. Details in <a href="../spring/kafka-messaging.html">Kafka with Spring</a>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Java consumer tuned for rebalances', lang: 'java', code: `Properties p = new Properties();
p.put("bootstrap.servers", "b1:9092");
p.put("group.id", "billing");
p.put("group.instance.id", System.getenv("HOSTNAME"));      // static membership
p.put("session.timeout.ms", "60000");
p.put("partition.assignment.strategy", CooperativeStickyAssignor.class.getName());
p.put("max.poll.records", "100");
p.put("max.poll.interval.ms", "300000");
// Kafka 4.0+ brokers and clients instead:
// p.put("group.protocol", "consumer");   // KIP-848: remove session.timeout.ms and partition.assignment.strategy,
//                                        // clients 4.x refuse to start if they are set (the broker owns them)
p.put("enable.auto.commit", "false");` },
    { title: 'Spring Boot', lang: 'yaml', code: `spring:
  kafka:
    consumer:
      group-id: billing
      max-poll-records: 100
      properties:
        partition.assignment.strategy: org.apache.kafka.clients.consumer.CooperativeStickyAssignor
        group.instance.id: \${HOSTNAME}
        session.timeout.ms: 60000
    listener:
      concurrency: 3      # 3 consumers in this pod` },
    { title: 'CLI: members, assignment and lag', lang: 'bash', code: `kafka-consumer-groups.sh --bootstrap-server b1:9092 --describe --group billing
kafka-consumer-groups.sh --bootstrap-server b1:9092 --describe --group billing --members --verbose
kafka-consumer-groups.sh --bootstrap-server b1:9092 --describe --group billing --state
# Kafka 4.0: list groups by protocol type
kafka-groups.sh --bootstrap-server b1:9092 --list --consumer` }
  ]
});
