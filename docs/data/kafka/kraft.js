IA.register({
  track: 'kafka',
  slug: 'kraft',
  title: 'KRaft: metadata without ZooKeeper',
  tagline: 'Since Kafka 4.0 the cluster’s metadata (topics, partitions, leaders, ISRs, configs, ACLs) lives in a <b>replicated log</b>, <code>__cluster_metadata</code>, managed by a small <b>quorum of controllers</b> using a Raft-based protocol (<b>KRaft</b>). One controller is the <b>active</b> leader; brokers simply replay the log. ZooKeeper is gone.',
  tldr: {
    problem: 'Old clusters needed a second distributed system (ZooKeeper) to run, controller failover took tens of seconds on big clusters because the new controller reloaded all state, and partition counts were capped in the low hundreds of thousands.',
    model: 'Controllers form a Raft quorum (usually 3 or 5). The quorum leader is the <b>active controller</b>: it decides leader elections and config changes and appends them as records to the metadata log. A record is committed when a <b>majority</b> of voters has it. Brokers fetch the log as <b>observers</b> and apply it to their in-memory metadata image. Failover is fast because standby controllers already have the whole log.',
    hook: '“How many controller failures can a 3-node quorum survive?” One. A majority (2 of 3) is needed to elect a leader and commit records. Four controllers still survive only one: use odd numbers.',
    facts: [
      { v: '4.0', l: 'Kafka 4.0 (March 2025) removed ZooKeeper mode entirely. KRaft was production-ready in 3.3; ZooKeeper was deprecated in 3.5' },
      { v: '3.9', l: 'last bridge release: migrate ZooKeeper clusters to KRaft on 3.x (ideally 3.9), then upgrade to 4.x. 3.9 also added dynamic controller quorums (KIP-853)' },
      { v: '⌊(n−1)/2⌋', l: 'controller failures a quorum of n voters tolerates: 3 → 1, 5 → 2' }
    ]
  },
  intro: {
    what: 'A Kafka cluster needs one place that knows the truth about it: which topics exist, which broker leads each partition, who is in sync. Before 4.0 that was ZooKeeper, a separate system. With <b>KRaft</b>, a few Kafka nodes in the <b>controller</b> role keep this information in their own replicated log and agree on it by voting. The other nodes (<b>brokers</b>) read that log to stay up to date.',
    analogy: { icon: '🏛️', title: 'A committee with minutes', text: 'Three committee members (controllers) elect a chair (active controller). Only the chair writes decisions into the minutes (metadata log), and a decision counts once most members have copied it. Everyone else in the company (brokers) reads the minutes to know the rules. If the chair leaves, the others already have the minutes and simply elect a new chair.' },
    steps: [
      { t: 'Assign roles', d: 'Each node has <code>process.roles</code>: <code>controller</code>, <code>broker</code> or both (combined, for dev or small clusters).', code: 'process.roles=controller\nnode.id=1\ncontroller.quorum.bootstrap.servers=c1:9093,c2:9093,c3:9093', lang: 'bash' },
      { t: 'Elect a leader', d: 'Controllers vote. The one with the most up-to-date log and a majority of votes becomes the active controller for a new <b>epoch</b>.' },
      { t: 'Write metadata records', d: 'The active controller appends records such as <code>TopicRecord</code>, <code>PartitionRecord</code> and <code>PartitionChangeRecord</code> (new leader/ISR).' },
      { t: 'Commit by majority', d: 'Followers fetch the records. Once a majority has them, they are committed.' },
      { t: 'Brokers follow the log', d: 'Brokers fetch committed records and update their view: new topics, new leaders. They also heartbeat to the active controller.' },
      { t: 'Go deeper', d: 'What the controller decides about leaders and ISRs is in <a href="replication-isr.html">Replication &amp; ISR</a>. System-design view: <a href="../../cb-sys-design/system-design/systems/kafka-internals.html">Kafka internals</a>.' }
    ],
    widget: 'kraft-intro',
    terms: [
      ['controller', 'A node that manages cluster metadata. One of them is active (the leader) at a time.'],
      ['quorum', 'The set of voting controllers. A majority must agree for an election or a commit.'],
      ['metadata log', '<code>__cluster_metadata</code>: a single-partition log of every metadata change.'],
      ['epoch', 'Election term number. Each new leader gets a higher epoch; old leaders are fenced.'],
      ['observer', 'A broker that reads the metadata log but does not vote.'],
      ['snapshot', 'A compact image of the metadata at some offset, so the log can be truncated.']
    ]
  },
  visual: {
    title: 'A controller quorum electing a leader and replicating metadata',
    caption: 'Three controllers and three brokers. Press Play to watch an election, then metadata records being appended, committed by majority and replayed by brokers. Switch to <b>Failover</b> to kill the active controller.'
  },
  gotchas: [
    { trap: 'Running an even number of controllers', why: 'A quorum of 4 needs 3 for a majority, so it still survives only one failure, just like 3, while adding another voter to every commit.', fix: 'Use 3 controllers (tolerates 1 failure) or 5 (tolerates 2). Spread them across racks/AZs.' },
    { trap: 'Combined mode (<code>process.roles=broker,controller</code>) in large production clusters', why: 'Broker load (GC pauses, disk saturation, a flood of fetches) slows the controller, which can delay elections and metadata propagation for the whole cluster. Controllers and brokers also cannot be scaled or restarted independently.', fix: 'Use dedicated controller nodes in production; they need little CPU, memory and disk. Combined mode is fine for development and small clusters.' },
    { trap: 'Upgrading a ZooKeeper cluster straight to 4.0', why: 'Kafka 4.0 brokers cannot run in ZooKeeper mode and cannot read ZooKeeper metadata. There is no migration code in 4.x.', fix: 'Upgrade to a 3.x release with migration support (3.9 is the last and recommended bridge), migrate to KRaft there, finalize, then upgrade to 4.x.' },
    { trap: 'Formatting storage with a new cluster id', code: `kafka-storage.sh format -t $(kafka-storage.sh random-uuid) -c server.properties
# on a node that already belongs to a cluster → it can no longer join it`, lang: 'bash', why: 'In KRaft every node’s <code>meta.properties</code> carries the <code>cluster.id</code>, written once by <code>kafka-storage.sh format</code>. A node with a different id refuses to join.', fix: 'Generate the cluster id once, store it with your deployment config, and format every node with the same <code>-t</code> value. Never reformat a node that holds data unless you mean to wipe it.' },
    { trap: 'Assuming the controller is on the data path', why: 'Produce and fetch go to partition leaders on brokers; the controller only handles metadata. A controller outage does not stop existing traffic, but no new leaders can be elected, topics cannot be created and ISR changes stall.', fix: 'Alert on “no active controller” and on metadata lag (<code>kafka-metadata-quorum.sh describe --replication</code>), not just on broker health.' }
  ],
  scenarios: [
    { title: 'Topic creation hangs, then fails', symptom: '<code>kafka-topics.sh --create</code> times out; producers to existing topics keep working.', diagnose: '<code>kafka-metadata-quorum.sh describe --status</code> shows <code>LeaderId: -1</code>; two of three controllers are down after a zone outage.', cause: 'Only one of three voters is alive: no majority, so no active controller can be elected. Existing partitions keep serving because their leaders are on brokers.', fix: 'Restore a second controller. Place the three controllers in three different zones so one zone outage leaves two.', fixCode: `kafka-metadata-quorum.sh --bootstrap-controller c1:9093 describe --status
# ClusterId: ... LeaderId: -1  LeaderEpoch: 41  HighWatermark: 918231
# CurrentVoters: [1,2,3]`, lang: 'bash' },
    { title: 'Brokers fenced during a long GC pause', symptom: 'A broker’s partitions suddenly get new leaders; the broker log shows it was fenced, then unfenced 20 s later.', diagnose: 'Broker GC logs show a 12 s stop-the-world pause. <code>broker.session.timeout.ms</code> is 9 s (default).', cause: 'The broker missed heartbeats to the active controller for longer than the session timeout, so the controller fenced it and moved leadership away.', fix: 'Fix the pause (heap sizing, GC choice) first. Raising <code>broker.session.timeout.ms</code> trades faster failure detection for fewer false fencings.' },
    { title: 'ZooKeeper to KRaft migration on 3.9', symptom: 'The platform team must reach Kafka 4.x but the cluster still uses ZooKeeper.', diagnose: 'Brokers are on 3.6 in ZooKeeper mode with ~40k partitions.', cause: 'ZooKeeper mode was removed in 4.0, so the cluster must change its metadata system before upgrading.', fix: 'Upgrade to 3.9. Deploy 3 KRaft controllers with <code>zookeeper.metadata.migration.enable=true</code> (they copy metadata from ZooKeeper). Roll brokers with migration enabled (dual-write mode), then roll them again as pure KRaft brokers, then remove ZooKeeper settings from the controllers (finalize). Rollback is possible only before finalizing.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'How many voter failures can quorums of 1, 3, 4 and 5 controllers tolerate while still electing a leader?', code: `import java.util.*;

public class Main {
    public static void main(String[] a) {
        StringJoiner out = new StringJoiner(" ");
        for (int n : new int[]{1, 3, 4, 5}) {
            int majority = n / 2 + 1;
            out.add(n + ":" + (n - majority));
        }
        System.out.println(out);
    }
}`, options: ['1:0 3:1 4:1 5:2', '1:0 3:1 4:2 5:2', '1:1 3:2 4:3 5:4', '1:0 3:2 4:2 5:3'], answer: 0, run: true, expect: '1:0 3:1 4:1 5:2', explain: 'A majority is ⌊n/2⌋+1. Four voters need 3, so they tolerate only 1 failure, the same as 3 voters. Odd sizes give the best fault tolerance per node.' },
    { kind: 'predict', q: 'Raft vote rule: a voter grants its vote only if the candidate’s log is at least as up to date: higher last epoch wins; on equal epochs, the higher (or equal) end offset wins. Candidate c2 has (epoch 5, offset 120). Does it win with 3 voters?', code: `public class Main {
    record Log(int epoch, long offset) {}

    static boolean grants(Log voter, Log cand) {
        if (cand.epoch() != voter.epoch()) return cand.epoch() > voter.epoch();
        return cand.offset() >= voter.offset();
    }

    public static void main(String[] a) {
        Log c2 = new Log(5, 120);
        Log c1 = new Log(5, 130), c3 = new Log(4, 200);
        int votes = 1;                       // votes for itself
        if (grants(c1, c2)) votes++;
        if (grants(c3, c2)) votes++;
        System.out.println("votes=" + votes + " leader=" + (votes >= 2));
    }
}`, options: ['votes=2 leader=true', 'votes=1 leader=false', 'votes=3 leader=true', 'votes=2 leader=false'], answer: 0, run: true, expect: 'votes=2 leader=true', explain: 'c1 refuses: same epoch but c1 has more records (130 &gt; 120). c3 grants: its last epoch (4) is older, even though its offset is higher. With its own vote, c2 has 2 of 3, a majority. Epoch beats offset; that is what keeps a stale log from winning.' },
    { kind: 'concept', q: 'Why is KRaft controller failover much faster than ZooKeeper-mode failover?', options: ['Standby controllers already hold the metadata log in memory; the new leader does not have to load all state from ZooKeeper', 'Raft elections need no votes', 'Brokers elect the controller', 'Metadata is stored in each topic'], answer: 0, explain: 'In ZooKeeper mode a newly elected controller read every partition’s state from ZooKeeper before acting, which took tens of seconds on large clusters. KRaft standbys are hot: they replicate the log continuously.' },
    { kind: 'concept', q: 'Where do brokers learn that partition orders-3 has a new leader?', options: ['By fetching PartitionChangeRecord from the metadata log as observers', 'From ZooKeeper watches', 'From a broadcast UpdateMetadata RPC from every controller', 'From the producer'], answer: 0, explain: 'Brokers continuously fetch <code>__cluster_metadata</code> from the active controller and apply records to their metadata image. Clients then learn it from a broker’s Metadata response.' },
    { kind: 'concept', q: 'Which statement about <code>__cluster_metadata</code> is right?', options: ['A single-partition log replicated by the controller quorum, periodically snapshotted', 'A compacted topic with one partition per broker', 'A ZooKeeper znode', 'A topic consumers can read with a normal consumer group'], answer: 0, explain: 'It is one partition, replicated with KRaft’s own Raft implementation (not ISR replication). Snapshots bound replay time and let old segments be deleted. It is internal: tools like <code>kafka-metadata-shell.sh</code> read it.' },
    { kind: 'concept', q: 'The active controller is partitioned from the other two controllers but can still reach brokers. What happens?', options: ['The other two elect a new leader in a higher epoch; the old one cannot commit anything and is fenced by the epoch', 'Two active controllers commit conflicting records', 'The cluster stops', 'Brokers vote to break the tie'], answer: 0, explain: 'The isolated leader cannot reach a majority, so nothing it appends is committed. The majority side elects a new leader with a higher epoch; requests carrying the old epoch are rejected.' }
  ],
  interview: [
    { q: 'What is KRaft and why did Kafka replace ZooKeeper?', a: '<p>KRaft (KIP-500) stores cluster metadata in an internal Raft-replicated log managed by Kafka controller nodes. Reasons: one system to deploy, secure and monitor instead of two; metadata as an event log (brokers replay deltas instead of receiving full updates); much faster controller failover; and support for millions of partitions. Production-ready in 3.3, ZooKeeper deprecated in 3.5, removed in 4.0.</p>', lvl: 'core' },
    { q: 'How does the controller quorum work?', a: '<p>Voters (controllers) elect a leader using Raft rules: a candidate increments the epoch, asks for votes, and wins with a majority; voters grant votes only to candidates whose log is at least as up to date. The leader appends metadata records; followers <b>fetch</b> (pull, unlike classic Raft push) and the leader advances the high watermark when a majority has the records. Committed records are applied by every controller and broker.</p>', lvl: 'core' },
    { q: 'Combined vs dedicated controllers?', a: '<p><b>Combined</b> (<code>process.roles=broker,controller</code>): fewer machines, fine for dev and small clusters. <b>Dedicated</b>: controllers isolated from data-path load, independent scaling and restarts, recommended for production. Controllers are lightweight: modest CPU and heap, a small disk for the metadata log and snapshots.</p>', lvl: 'core' },
    { q: 'Walk through a controller failover.', a: '<ol><li>Followers stop receiving fetch responses from the leader within <code>controller.quorum.fetch.timeout.ms</code> (2 s).</li><li>One becomes a candidate with epoch+1 after a randomized election timeout and requests votes.</li><li>With a majority it becomes leader and appends a leader-change record.</li><li>Brokers discover the new leader and start heartbeating and fetching from it.</li></ol><p>Because standbys are already up to date, this takes about a second or two.</p>', lvl: 'deep' },
    { q: 'What happens when a broker fails in KRaft?', a: '<p>Brokers send heartbeats to the active controller (<code>broker.heartbeat.interval.ms</code> 2 s). If none arrives within <code>broker.session.timeout.ms</code> (9 s), the controller <b>fences</b> the broker, and for each partition it led writes a <code>PartitionChangeRecord</code> with a new leader from the ISR and a bumped leader epoch. Brokers apply the record; clients refresh metadata on <code>NOT_LEADER_OR_FOLLOWER</code>.</p>', lvl: 'core' },
    { q: 'How do you migrate from ZooKeeper to KRaft?', a: '<ol><li>Upgrade the ZooKeeper cluster to a migration-capable 3.x (3.9 recommended).</li><li>Provision KRaft controllers with <code>zookeeper.metadata.migration.enable=true</code> and ZooKeeper connection settings; they copy all metadata.</li><li>Roll brokers with migration enabled: the controller now drives them and dual-writes metadata to ZooKeeper.</li><li>Roll brokers as KRaft brokers (remove ZooKeeper settings).</li><li>Finalize: restart controllers without migration settings. ZooKeeper can be decommissioned; rollback is no longer possible.</li></ol>', lvl: 'deep' },
    { q: 'Static vs dynamic controller quorum?', a: '<p>Originally the voter set was fixed by <code>controller.quorum.voters</code> on every node, so changing controllers was hard. Kafka 3.9 (KIP-853) adds <b>dynamic quorums</b>: nodes bootstrap with <code>controller.quorum.bootstrap.servers</code>, and voters can be added or removed with <code>kafka-metadata-quorum.sh add-controller</code> / <code>remove-controller</code>.</p>', lvl: 'deep' },
    { q: 'How do snapshots fit in?', a: '<p>The metadata log would grow forever. Each controller and broker periodically writes a <b>snapshot</b> of the metadata image at some committed offset; older log segments can then be deleted. A new or far-behind node fetches the latest snapshot and then the log after it.</p>', lvl: 'deep' },
    { q: 'Is KRaft the same Raft as in etcd?', a: '<p>Same core ideas (terms/epochs, majority votes, log matching), with Kafka-specific differences: replication is <b>pull-based</b> via Fetch (reusing Kafka’s log and fetch machinery), there is a pre-vote phase in newer versions to avoid disruptive elections, and non-voting <b>observers</b> (brokers) read the same log.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'Dedicated controller (server.properties)', lang: 'bash', code: `# controller node
process.roles=controller
node.id=1
controller.listener.names=CONTROLLER
listeners=CONTROLLER://c1:9093
controller.quorum.bootstrap.servers=c1:9093,c2:9093,c3:9093   # 3.9+ (older: controller.quorum.voters=1@c1:9093,...)
log.dirs=/var/lib/kafka/metadata

# broker node
process.roles=broker
node.id=101
listeners=PLAINTEXT://b1:9092
controller.listener.names=CONTROLLER
controller.quorum.bootstrap.servers=c1:9093,c2:9093,c3:9093` },
    { title: 'Format and inspect the quorum', lang: 'bash', code: `CLUSTER_ID=$(kafka-storage.sh random-uuid)            # once per cluster, keep it
# controllers: same voter list on every one; each D is a kafka-storage.sh random-uuid you generate once
kafka-storage.sh format -t "$CLUSTER_ID" -c controller.properties \\
  --initial-controllers "1@c1:9093:$D1,2@c2:9093:$D2,3@c3:9093:$D3"    # single-node dev: --standalone
# brokers
kafka-storage.sh format -t "$CLUSTER_ID" -c broker.properties

kafka-metadata-quorum.sh --bootstrap-controller c1:9093 describe --status
kafka-metadata-quorum.sh --bootstrap-controller c1:9093 describe --replication
# NodeId LogEndOffset Lag LastFetchTimestamp Status
# 1      918231       0   ...                Leader
# 2      918231       0   ...                Follower
# 101    918229       2   ...                Observer

kafka-metadata-shell.sh --snapshot /var/lib/kafka/metadata/__cluster_metadata-0/00000000000000918000-0000000041.checkpoint` },
    { title: 'Admin client: who is the active controller?', lang: 'java', code: `try (Admin admin = Admin.create(Map.of(
        AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, "b1:9092"))) {
  var quorum = admin.describeMetadataQuorum().quorumInfo().get();
  System.out.println("leader=" + quorum.leaderId() + " epoch=" + quorum.leaderEpoch()
      + " hw=" + quorum.highWatermark());
  quorum.voters().forEach(v ->
      System.out.println(v.replicaId() + " leo=" + v.logEndOffset()));
}` },
    { title: 'Docker Compose dev node (combined mode)', lang: 'yaml', code: `services:
  kafka:
    image: apache/kafka:4.0.0
    environment:
      KAFKA_NODE_ID: 1
      KAFKA_PROCESS_ROLES: broker,controller       # combined: dev only
      KAFKA_LISTENERS: PLAINTEXT://:9092,CONTROLLER://:9093
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
      KAFKA_CONTROLLER_LISTENER_NAMES: CONTROLLER
      KAFKA_CONTROLLER_QUORUM_VOTERS: 1@localhost:9093
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
    ports: ["9092:9092"]` }
  ]
});
