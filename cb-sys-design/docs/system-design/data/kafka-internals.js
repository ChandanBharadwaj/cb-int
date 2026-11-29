SD.register({
  slug: 'kafka-internals',
  domain: 1,
  title: 'Kafka Internals',
  examples: 'Apache Kafka, Redpanda, LinkedIn, Confluent',
  tagline: 'What happens inside the broker: <b>append-only partition logs</b>, a leader with an <b>in-sync replica set</b>, consumers that own <b>offsets</b>, and a transaction protocol that is exactly-once <b>only inside Kafka</b>.',
  tldr: {
    problem: 'You already use Kafka as "a durable queue". Interviews go one level down: where does a record live, when is it safe, who decides which consumer reads which partition, and what does "exactly-once" really promise?',
    idea: 'A topic is a set of <b>partitions</b>. Each partition is an append-only file sequence, replicated to followers. A record is <b>committed</b> once every in-sync replica has it. Consumers only store a number per partition: the <b>offset</b> of the next record to read.',
    insight: 'Every guarantee is a setting on one of three hops. <b>Producer → log</b>: <code>acks</code> + idempotence. <b>Log → replicas</b>: ISR + <code>min.insync.replicas</code>. <b>Log → consumer</b>: when you commit the offset. Transactions tie the first and third hop together, but only for Kafka-to-Kafka work.',
    numbers: [
      { v: '1 GiB', l: 'default segment file size, <code>log.segment.bytes</code> (Kafka default)' },
      { v: '45 s', l: 'default consumer session timeout in the classic protocol (Kafka default since 3.0)' },
      { v: '4.0', l: 'first Kafka release with no ZooKeeper; KRaft only (Apache Kafka, 2025)' }
    ]
  },

  intro: {
    what: 'Kafka is a <b>distributed log</b>. Producers append records to the end of a file-like sequence, and consumers read that sequence in order at their own pace. This page looks <b>inside</b> the broker (one Kafka server): how the log is stored, copied to other brokers and shared out between consumers. For the higher-level design of a queue, see <a href="message-queue.html">Distributed Message Queue</a>.',
    analogy: {
      icon: '📒',
      title: 'A ledger with numbered lines and photocopies',
      text: 'A clerk writes every entry on the next free line of a ledger and never erases anything. Each line has a number. Two assistants keep photocopies up to date, and an entry only counts once the copies have it. Readers do not take pages away; each reader keeps a <b>bookmark</b> with the next line number to read. Kafka is many such ledgers (partitions) side by side. The analogy breaks in one place: old pages are eventually thrown away or summarised, so the ledger is not kept forever by default.'
    },
    problem: 'A payment event is acknowledged, then the broker that stored it dies. Is the event gone? A consumer crashes halfway through a batch. Does the next consumer skip records or repeat them? <b>Where exactly is each record, and who has promised what about it?</b> You cannot answer that from the "durable queue" picture alone.',
    story: [
      {
        stage: 'naive',
        title: 'One log file on one broker',
        text: 'One server appends every record to a single file. One reader walks through it and remembers how far it got. Order is perfect and the code is tiny.',
        scene: {
          nodes: [
            { id: 'p', label: 'Producer', sub: 'append', kind: 'client', at: [70, 0] },
            { id: 'b1', label: 'Broker 1', sub: 'one log file', kind: 'queue', at: [210, 0] },
            { id: 'c1', label: 'Reader', sub: 'bookmark = 41', kind: 'client', at: [350, 0] }
          ],
          edges: [{ from: 'p', to: 'b1' }, { from: 'b1', to: 'c1' }],
          flow: ['p>b1', 'b1>c1']
        }
      },
      {
        stage: 'breaks',
        title: 'One disk, one reader, one point of failure',
        text: 'The broker dies and every record that was only on its disk is gone. Before that, a single reader could not keep up, and adding a second reader to the same file breaks the order or repeats work.',
        scene: {
          nodes: [
            { id: 'p', label: 'Producer', sub: 'acked, then lost', kind: 'client', at: [70, 0] },
            { id: 'b1', label: 'Broker 1', sub: 'disk failed', kind: 'queue', at: [210, 0] },
            { id: 'c1', label: 'Reader', sub: 'far behind', kind: 'client', at: [350, 0] }
          ],
          edges: [{ from: 'p', to: 'b1' }, { from: 'b1', to: 'c1' }],
          flow: ['p>b1'],
          err: ['b1'], warn: ['c1'],
          badges: { b1: ['down', 'err'], c1: ['lag grows', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Split into partitions, copy each one, share them out',
        text: 'Cut the log into <b>partitions</b> so several brokers and several readers can work in parallel. Give each partition a <b>leader</b> and followers that copy it. Let a <b>consumer group</b> hand each partition to exactly one reader, which stores its bookmark in Kafka.',
        scene: {
          nodes: [
            { id: 'p', label: 'Producer', sub: 'hash(key)', kind: 'client', at: [210, 0] },
            { id: 'b1', label: 'Broker 1', sub: 'P0 leader', kind: 'queue', at: [70, 110] },
            { id: 'b2', label: 'Broker 2', sub: 'P1 leader', kind: 'queue', at: [210, 110] },
            { id: 'b3', label: 'Broker 3', sub: 'copies of both', kind: 'queue', at: [350, 110] },
            { id: 'c1', label: 'Consumer A', sub: 'owns P0', kind: 'client', at: [70, 220] },
            { id: 'c2', label: 'Consumer B', sub: 'owns P1', kind: 'client', at: [210, 220] }
          ],
          edges: [{ from: 'p', to: 'b1' }, { from: 'p', to: 'b2' }, { from: 'b2', to: 'b3' }, { from: 'b1', to: 'c1' }, { from: 'b2', to: 'c2' }],
          flow: [['p>b1', 'p>b2'], 'b2>b3', ['b1>c1', 'b2>c2']],
          ok: ['b1', 'b2', 'b3'],
          badges: { b3: ['in sync', 'ok'] }
        }
      }
    ],
    usedBy: ['LinkedIn', 'Confluent Cloud', 'Uber', 'Netflix', 'Redpanda (Kafka-compatible)', 'Amazon MSK'],
    whenToUse: [
      'You need to reason about <b>durability and ordering</b> settings, not just call <code>send()</code>',
      'You are sizing partitions, tuning consumer groups, or debugging lag and rebalances',
      'You must explain what exactly-once covers before promising it to another team'
    ],
    whenNot: [
      'You only need the big picture of queues and logs: start with <a href="message-queue.html">Distributed Message Queue</a>',
      'You need per-message acknowledgement and no ordering: a classic work queue (or Kafka share groups) fits better',
      'You need to look records up by key: use a database such as a <a href="kv-store.html">key-value store</a>; a log is read in order'
    ],
    glossary: [
      { term: 'Partition', def: 'One ordered, append-only log; a topic is a set of partitions and order is only guaranteed inside one.' },
      { term: 'Offset', def: 'The position of a record in its partition, a number that only grows.' },
      { term: 'Segment', def: 'One file of a partition log; old segments are deleted or compacted as a whole.' },
      { term: 'ISR (in-sync replicas)', def: 'The replicas of a partition that are caught up with the leader; only they may become leader.' },
      { term: 'High watermark', def: 'The highest offset copied to all in-sync replicas; consumers can only read up to it.' },
      { term: 'Consumer group', def: 'A set of consumers that share a topic; each partition is read by exactly one member.' },
      { term: 'Rebalance', def: 'Moving partitions between group members when one joins, leaves or stops responding.' },
      { term: 'KRaft', def: 'Kafka\'s own Raft-based controller quorum that stores cluster metadata; it replaced ZooKeeper.' }
    ]
  },

  requirements: {
    functional: [
      'Append records to a partition and assign each an offset',
      'Route a keyed record to the same partition every time',
      'Replicate each partition to followers and elect a new leader on failure',
      'Let a consumer group split partitions between members and rebalance',
      'Store committed offsets so a restarted consumer resumes',
      'Expire data by time/size, or compact it to the latest value per key'
    ],
    nonFunctional: [
      'An acknowledged record survives the loss of any single broker (RF = 3, min ISR = 2)',
      'Strict order inside a partition, even with producer retries',
      'Sequential disk I/O only; reads of recent data served from RAM',
      'Leader failover in seconds, without losing committed records',
      'Rebalance without stopping consumers that keep their partitions',
      'No duplicates and no gaps for Kafka-to-Kafka pipelines when transactions are on'
    ],
    outOfScope: ['Queue-vs-log trade-offs (see Distributed Message Queue)', 'Kafka Streams and ksqlDB operators', 'Schema Registry and serialization formats', 'Cross-cluster mirroring']
  },

  calculator: {
    inputs: [
      { id: 'rate', label: 'Records per second (average)', min: 1000, max: 5000000, value: 100000, log: true },
      { id: 'size', label: 'Average record size (before compression)', min: 100, max: 10000, step: 100, value: 1000, fmt: 'bytes' },
      { id: 'comp', label: 'Compression ratio (zstd / lz4)', min: 1, max: 8, step: 0.5, value: 3, unit: '×' },
      { id: 'rf', label: 'Replication factor', min: 1, max: 5, value: 3 },
      { id: 'ret', label: 'Retention', min: 1, max: 30, value: 7, unit: 'days' },
      { id: 'cons', label: 'Records one consumer can process per second', min: 100, max: 100000, value: 5000, log: true }
    ],
    outputs: [
      { label: 'Bytes written to leaders', fmt: 'bytesps', f: (v) => v.rate * v.size / v.comp },
      { label: 'Replication traffic between brokers', fmt: 'bytesps', f: (v) => (v.rate * v.size / v.comp) * (v.rf - 1) },
      { label: 'Disk for the retention window (all replicas)', fmt: 'bytes', f: (v) => (v.rate * v.size / v.comp) * 86400 * v.ret * v.rf },
      { label: 'Minimum partitions so consumers keep up (×1.5 headroom)', f: (v) => Math.ceil(v.rate / v.cons * 1.5) },
      { label: 'Page cache to hold the last 60 s (per replica set)', fmt: 'bytes', f: (v) => (v.rate * v.size / v.comp) * 60 * v.rf },
      { label: '1 GiB segments rolled per day (all partitions, leaders)', f: (v) => Math.ceil((v.rate * v.size / v.comp) * 86400 / 1073741824) }
    ],
    note: 'All inputs are <em>estimates</em> for sizing practice. The partition count is a floor set by consumer speed: one partition is read by one member of a group, so <b>partitions cap consumer parallelism</b>. Compression is applied per batch by the producer, and brokers store the batch as sent.'
  },

  api: [
    { m: 'RPC', p: 'Produce(topic, partition, batch, acks)', d: 'Sent to the partition <b>leader</b>. The batch header carries <code>producerId</code>, <code>epoch</code> and <code>baseSequence</code>, which the leader uses to drop duplicates.' },
    { m: 'RPC', p: 'Fetch(topic, partition, offset, maxBytes)', d: 'Used by consumers <b>and</b> by follower replicas. The broker waits up to <code>fetch.max.wait.ms</code> for <code>fetch.min.bytes</code> (long poll).' },
    { m: 'RPC', p: 'ConsumerGroupHeartbeat(group, member, epoch)', d: 'The new group protocol (KIP-848): the member reports what it owns, the coordinator answers with what it should own.' },
    { m: 'RPC', p: 'OffsetCommit(group, topic, partition, offset)', d: 'Appends a record to the compacted <code>__consumer_offsets</code> topic. The offset is the <b>next</b> record to read.' },
    { m: 'RPC', p: 'InitProducerId · AddPartitionsToTxn · EndTxn', d: 'Transaction calls to the transaction coordinator. <code>InitProducerId</code> bumps the epoch and fences older producers with the same <code>transactional.id</code>.' },
    { m: 'RPC', p: 'Metadata(topics)', d: 'Any broker answers: which broker leads each partition. Clients cache it and refresh on <code>NOT_LEADER_OR_FOLLOWER</code>.' }
  ],
  dataModel: [
    { name: 'record batch', store: 'Segment file (.log)', fields: [['baseOffset', 'int64', 'pk'], ['partitionLeaderEpoch', 'int32'], ['producerId, producerEpoch', 'int64, int16'], ['baseSequence', 'int32'], ['attributes', 'compression · txn · control'], ['records[]', 'key, value, headers, ts delta']], note: 'The unit of I/O. Brokers append and serve whole batches without unpacking them.' },
    { name: 'partition directory', store: 'Broker disk: orders-0/', fields: [['00000000000000042000.log', 'batches', 'pk'], ['…042000.index', 'offset → file position', 'idx'], ['…042000.timeindex', 'timestamp → offset', 'idx'], ['leader-epoch-checkpoint', 'epoch → start offset']], note: 'File names are the first offset in the segment. Indexes are <b>sparse</b> (one entry about every 4 KiB) and memory-mapped.' },
    { name: '__consumer_offsets', store: 'Compacted internal topic (50 partitions by default)', fields: [['group, topic, partition', 'key', 'pk'], ['offset', 'int64'], ['leaderEpoch', 'int32'], ['commitTimestamp', 'int64']], note: 'The broker that leads partition <code>hash(group.id) % 50</code> is that group\'s <b>coordinator</b>.' },
    { name: 'PartitionRecord', store: 'KRaft metadata log (__cluster_metadata)', fields: [['topicId, partitionId', 'uuid, int32', 'pk'], ['leader', 'broker id'], ['leaderEpoch', 'int32'], ['isr', 'broker ids'], ['replicas', 'broker ids']], note: 'Every leader or ISR change is a record in the controllers\' Raft log. Brokers replay it to learn the cluster state.' }
  ],

  architecture: {
    title: 'One partition inside a Kafka cluster',
    nodes: [
      { id: 'ctl', label: 'KRaft controllers', sub: 'metadata Raft quorum', kind: 'compute', wide: [90, 110], tall: [350, 0], tip: 'Three or five controller nodes keep cluster metadata (topics, leaders, ISR) in a Raft log. One is the active controller and elects partition leaders.' },
      { id: 'prod', label: 'Producer', sub: 'batch · idempotent', kind: 'client', wide: [90, 220], tall: [70, 0], tip: 'Buffers records per partition, sends batches to the leader, and tags each batch with a producer id and sequence number.' },
      { id: 'tc', label: 'Txn coordinator', sub: '__transaction_state', kind: 'service', wide: [90, 330], tall: [70, 105], tip: 'A broker role. It stores transaction state in an internal topic, fences old producer epochs and writes commit/abort markers.' },
      { id: 'b2', label: 'Broker 2', sub: 'follower · in ISR', kind: 'queue', wide: [310, 110], tall: [70, 210], tip: 'Followers pull from the leader with the same Fetch request consumers use.' },
      { id: 'b1', label: 'Broker 1', sub: 'leader of orders-0', kind: 'queue', wide: [310, 220], tall: [210, 105], tip: 'All produce requests for this partition go here. It tracks how far each follower has fetched and advances the high watermark.' },
      { id: 'b3', label: 'Broker 3', sub: 'follower · in ISR', kind: 'queue', wide: [310, 330], tall: [350, 210], tip: 'A follower that falls more than replica.lag.time.max.ms (30 s default) behind is removed from the ISR.' },
      { id: 'pc', label: 'Page cache', sub: 'OS memory', kind: 'cache', wide: [515, 220], tall: [210, 315], tip: 'Kafka writes to the file system and lets the kernel cache it. Recent data is served from RAM; Kafka keeps no cache of its own on the heap.' },
      { id: 'seg', label: 'Segment files', sub: '.log · .index', kind: 'store', wide: [515, 330], tall: [70, 315], tip: 'The partition on disk: a list of segment files plus sparse offset and time indexes. Only the last (active) segment is written.' },
      { id: 'gc', label: 'Group coordinator', sub: '__consumer_offsets', kind: 'service', wide: [715, 0], tall: [210, 525], tip: 'A broker role. Tracks group members, decides or relays the partition assignment and stores committed offsets.' },
      { id: 'c1', label: 'Consumer A', sub: 'owns P0, P1', kind: 'client', wide: [910, 110], tall: [105, 420], tip: 'Pulls batches from partition leaders, processes them, then commits the next offset to read.' },
      { id: 'c2', label: 'Consumer B', sub: 'owns P2, P3', kind: 'client', wide: [910, 330], tall: [315, 420], tip: 'Another member of the same group. It never reads a partition that A owns.' }
    ],
    edges: [
      { from: 'prod', to: 'b1', label: 'produce' },
      { from: 'prod', to: 'tc', dashed: true },
      { from: 'tc', to: 'b1', dashed: true },
      { from: 'ctl', to: 'b1', bidi: true, dashed: true },
      { from: 'b1', to: 'b2', label: 'fetch' },
      { from: 'b1', to: 'b3' },
      { from: 'b1', to: 'pc' },
      { from: 'pc', to: 'seg' },
      { from: 'pc', to: 'c1', label: 'sendfile' },
      { from: 'pc', to: 'c2' },
      { from: 'c1', to: 'gc', bidi: true },
      { from: 'c2', to: 'gc', bidi: true }
    ]
  },

  scenarios: [
    {
      id: 'produce', title: 'Produce a keyed batch', tone: 'info',
      steps: [
        { text: 'The producer hashes the key: <code>murmur2(key) % partitions</code>. Same key, same partition, so one customer\'s events stay in order. Records wait up to <code>linger.ms</code> to fill a batch.', nodes: ['prod'], badges: { prod: 'key → P0' } },
        { text: 'The batch goes to the <b>leader</b> with a producer id and sequence number. The leader appends it to the active segment. That is a write into the <b>page cache</b>, not an fsync.', flow: ['prod>b1', 'b1>pc'], badges: { b1: 'offset 42–57' } },
        { text: 'Followers <b>pull</b> the new batch with Fetch. Each fetch tells the leader how far that follower has got.', flow: [['b1>b2', 'b1>b3']], badges: { b2: 'LEO 58', b3: 'LEO 58' } },
        { text: 'When every in-sync replica has the batch, the leader moves the <b>high watermark</b> to 58 and answers <code>acks=all</code>. Only now can consumers see these records.', flow: ['b1>prod'], ok: ['b1', 'b2', 'b3'], badges: { b1: ['HW 58', 'ok'] }, tone: 'ok' },
        { text: 'If the ack is lost and the producer retries, the leader sees a sequence number it already has and drops the copy. That is the <b>idempotent producer</b>.', flow: ['prod>b1'], badges: { b1: ['duplicate dropped', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'consume', title: 'Fetch, process, commit', tone: 'ok',
      steps: [
        { text: 'Consumer A asks the leader for records from its position. The broker answers with whole batches up to the high watermark.', flow: ['c1>pc'], badges: { c1: 'pos 40' } },
        { text: '<b>Zero-copy:</b> the kernel moves bytes from the page cache straight to the socket with <code>sendfile</code>. They never enter the JVM heap. (With TLS this shortcut is lost, because the broker must encrypt.)', flow: ['pc>c1'], badges: { pc: 'RAM hit' }, tone: 'ok' },
        { text: 'The application processes the records, then commits offset <b>58</b>: "the next record I need is 58". The coordinator appends that to <code>__consumer_offsets</code>.', flow: ['c1>gc'], badges: { gc: 'committed 58' }, tone: 'ok' },
        { text: 'A crash <b>after processing but before commit</b> means the next owner starts at the old offset and repeats the work. That is <b>at-least-once</b>, the normal Kafka default.', nodes: ['c1', 'gc'], warn: ['c1'], badges: { c1: ['crash', 'warn'], gc: 'still 40' }, tone: 'warn' }
      ]
    },
    {
      id: 'rebalance', title: 'A consumer joins: rebalance', tone: 'warn',
      steps: [
        { text: 'Consumer B starts and joins the group. The coordinator must move some partitions from A to B.', flow: ['c2>gc'], badges: { gc: 'new member' } },
        { text: '<b>Eager</b> (old default): every member gives up <b>all</b> partitions, then the group reassigns. Nobody consumes during that window.', nodes: ['c1', 'c2', 'gc'], warn: ['c1', 'c2'], badges: { c1: ['revoked all', 'warn'], c2: ['waiting', 'warn'] }, tone: 'warn' },
        { text: '<b>Cooperative</b> (KIP-429): members keep what they own. Only partitions that change owner are revoked, in a second short round. A keeps P0 and P1 the whole time.', flow: ['gc>c1', 'gc>c2'], ok: ['c1'], badges: { c1: ['keeps P0, P1', 'ok'], c2: 'gets P2, P3' }, tone: 'ok' },
        { text: '<b>New protocol</b> (KIP-848, GA in Kafka 4.0): the coordinator computes the assignment itself and tells each member through heartbeats. There is no group-wide stop.', flow: [['gc>c1', 'gc>c2']], ok: ['gc'], badges: { gc: ['epoch 7', 'ok'] }, tone: 'ok' },
        { text: '<b>Static membership</b> (<code>group.instance.id</code>): a member that restarts within the session timeout gets its old partitions back with no rebalance. Useful for rolling deploys.', nodes: ['c1', 'gc'], ok: ['c1'], tone: 'ok' }
      ]
    },
    {
      id: 'catchup', title: 'Scale: a lagging reader evicts the cache', tone: 'warn',
      steps: [
        { text: 'Normally consumers read data that was written seconds ago. It is still in the <b>page cache</b>, so the disks see almost no reads.', flow: ['prod>b1', 'b1>pc', 'pc>c1'], ok: ['pc'], badges: { pc: ['RAM hit', 'ok'] } },
        { text: 'Consumer B was down for hours. It now reads <b>old segments</b>, which must come from disk.', flow: ['seg>pc', 'pc>c2'], warn: ['seg', 'c2'], badges: { c2: ['lag 40M', 'warn'], seg: ['disk reads', 'warn'] }, tone: 'warn' },
        { text: 'Those old pages push recent pages out of the cache. Now follower fetches and other consumers also hit disk, and produce latency with <code>acks=all</code> rises.', nodes: ['pc', 'b1', 'b2', 'b3'], warn: ['pc', 'b1'], badges: { pc: ['evictions', 'warn'], b1: ['p99 ↑', 'warn'] }, tone: 'warn' },
        { text: 'Fixes: give brokers RAM for the hot window, throttle the catch-up client with <b>quotas</b>, and move old segments to object storage with <b>tiered storage</b> so backfills do not touch broker disks.', nodes: ['pc', 'seg', 'c2'], ok: ['pc'], badges: { c2: ['quota', 'info'] }, tone: 'ok' }
      ]
    },
    {
      id: 'leader', title: 'Leader dies while the ISR is small', tone: 'err',
      steps: [
        { text: 'Broker 3 is slow and falls out of the ISR. Later broker 2 restarts for a patch. The ISR is now <b>only the leader</b>.', nodes: ['b1', 'b2', 'b3'], warn: ['b2', 'b3'], badges: { b1: ['ISR = {1}', 'warn'] }, tone: 'warn' },
        { text: 'With <code>min.insync.replicas=2</code> the leader now <b>rejects</b> <code>acks=all</code> writes with <code>NotEnoughReplicas</code>. With min ISR = 1 it would keep accepting them on a single copy.', flow: ['prod>b1'], err: ['prod'], badges: { prod: ['NotEnoughReplicas', 'err'] }, tone: 'err' },
        { text: 'Broker 1 dies. The controller looks for a new leader <b>in the ISR</b> and finds nobody alive. The partition goes offline.', flow: ['ctl>b1'], err: ['b1'], badges: { b1: ['down', 'err'], ctl: ['no ISR member', 'err'] }, tone: 'err' },
        { text: '<b>Unclean election</b> (off by default since 0.11) would promote broker 2 anyway. The partition comes back, but records broker 2 never fetched are <b>gone</b>, and consumers may see offsets go backwards.', flow: ['ctl>b2'], warn: ['b2'], badges: { b2: ['leader, missing data', 'warn'] }, tone: 'warn' },
        { text: 'With the default, Kafka waits for an in-sync replica to return, then followers truncate to the new leader\'s log and catch up. Safe, but unavailable until then.', flow: ['ctl>b1', ['b1>b2', 'b1>b3']], ok: ['b1', 'b2', 'b3'], badges: { b1: ['back, leader', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'txn', title: 'Transaction: read, process, write', tone: 'info',
      steps: [
        { text: 'A stream job reads <code>orders</code>, and writes <code>priced-orders</code>. On start it calls <code>initTransactions()</code>. The coordinator bumps the <b>epoch</b> for its <code>transactional.id</code>, which fences any zombie instance.', flow: ['prod>tc'], badges: { tc: 'epoch 5' } },
        { text: 'Inside a transaction it sends output records <b>and</b> its input offsets (<code>sendOffsetsToTransaction</code>). Both are just appends to logs.', flow: ['prod>b1', 'b1>pc'], badges: { b1: 'open txn' } },
        { text: 'On commit the coordinator writes a <b>commit marker</b> into every partition touched, including <code>__consumer_offsets</code>. Outputs and offsets become visible together, or not at all.', flow: ['prod>tc', 'tc>b1'], ok: ['b1'], badges: { b1: ['COMMIT marker', 'ok'] }, tone: 'ok' },
        { text: 'Consumers with <code>isolation.level=read_committed</code> only read up to the <b>last stable offset</b>, so they never see records from open or aborted transactions.', flow: ['pc>c1'], badges: { c1: 'read_committed' }, tone: 'ok' },
        { text: 'What this does <b>not</b> cover: a database write, an email or an HTTP call made while processing. Those sit outside the transaction and need idempotency keys or an outbox.', nodes: ['c1'], warn: ['c1'], badges: { c1: ['side effects: at-least-once', 'warn'] }, tone: 'warn' }
      ]
    }
  ],

  knobs: {
    intro: 'Three hops, one setting each: producer → leader (<b>acks</b>), leader → followers (<b>min ISR</b>, <b>unclean election</b>), log → consumer (<b>when you commit</b>). The topic has 3 replicas.',
    controls: [
      { id: 'acks', label: 'Producer acks', type: 'seg', value: 'all', options: [{ v: '0', l: 'acks=0' }, { v: '1', l: 'acks=1' }, { v: 'all', l: 'acks=all' }] },
      { id: 'minisr', label: 'min.insync.replicas (RF = 3)', type: 'seg', value: 2, options: [{ v: 1, l: '1' }, { v: 2, l: '2' }, { v: 3, l: '3' }] },
      { id: 'unclean', label: 'Unclean leader election', type: 'seg', value: 'off', options: [{ v: 'off', l: 'Off (default)' }, { v: 'on', l: 'On' }] },
      { id: 'commit', label: 'Consumer commits offsets…', type: 'seg', value: 'after', options: [{ v: 'before', l: 'Before processing' }, { v: 'after', l: 'After processing' }, { v: 'txn', l: 'In a transaction' }] },
      { id: 'linger', label: 'linger.ms', type: 'range', min: 0, max: 100, step: 5, value: 5, unit: 'ms' }
    ],
    evaluate(s) {
      const all = s.acks === 'all', txn = s.commit === 'txn';
      const idem = all; // idempotence needs acks=all
      const lat = 2 + s.linger + (all ? 3 : s.acks === '1' ? 1 : 0) + (txn ? 2 : 0);
      const perBatch = Math.max(1, Math.min(80, Math.round(1 + s.linger * 4)));
      let loss, lossS;
      if (s.acks === '0') { loss = 'yes: anything not yet on the leader, silently'; lossS = 0.08; }
      else if (s.acks === '1') { loss = 'yes: acked records the followers had not fetched'; lossS = 0.3; }
      else if (s.minisr === 1) { loss = 'possible: ISR may shrink to the leader alone'; lossS = 0.45; }
      else { loss = 'none unless ' + s.minisr + ' replicas are lost together'; lossS = s.minisr === 3 ? 0.97 : 0.9; }
      if (s.unclean === 'on') { loss = 'yes: an out-of-sync replica can become leader'; lossS = Math.min(lossS, 0.2); }
      const tolerate = all ? 3 - s.minisr : 2;
      const avail = s.unclean === 'on' ? 'writable while any replica is alive' : tolerate === 0 ? 'one broker down blocks writes' : 'survives ' + tolerate + ' broker' + (tolerate > 1 ? 's' : '') + ' down';
      const availS = s.unclean === 'on' ? 0.95 : [0.12, 0.7, 0.9][tolerate];
      const dup = txn ? 'none inside Kafka' : s.commit === 'before' ? (idem ? 'none' : 'producer retries may duplicate') : 'yes: after a crash or rebalance';
      const dupS = txn ? 0.92 : s.commit === 'before' ? (idem ? 0.9 : 0.55) : (idem ? 0.5 : 0.35);
      const skip = s.commit === 'before' ? 'yes: crash after commit, before processing' : 'none';
      const metrics = [
        { k: 'Produce latency', v: '≈ ' + lat + ' ms', s: lat <= 12 ? 0.9 : lat <= 40 ? 0.65 : 0.35, hint: 'illustrative' },
        { k: 'Records per batch', v: '≈ ' + perBatch, s: perBatch >= 40 ? 0.9 : perBatch >= 15 ? 0.7 : 0.35, hint: 'illustrative' },
        { k: 'Loss when a leader dies', v: loss, s: lossS },
        { k: 'Write availability', v: avail, s: availS },
        { k: 'Duplicates downstream', v: dup, s: dupS },
        { k: 'Skipped records', v: skip, s: s.commit === 'before' ? 0.15 : 0.92 },
        { k: 'Moving parts', v: txn ? 'transactional.id, coordinator, markers' : 'plain producer + consumer', s: txn ? 0.45 : 0.85 }
      ];
      const notes = [];
      if (!all) notes.push('The idempotent producer requires <code>acks=all</code>. Without it a retried batch can be written twice or out of order.');
      if (!all && s.minisr > 1) notes.push('<code>min.insync.replicas</code> is only checked for <code>acks=all</code> requests, so it does nothing here.');
      if (all && s.minisr === 3) notes.push('min ISR = RF means a single rolling restart stops all writes to the topic.');
      if (all && s.minisr === 1) notes.push('<code>acks=all</code> means "all <i>in-sync</i> replicas". If the ISR is only the leader, one copy is enough for an ack.');
      if (s.unclean === 'on') notes.push('Unclean election trades committed data for availability. It suits metrics or logs, not money.');
      if (s.commit === 'after') notes.push('At-least-once: make the handler idempotent (unique key + upsert) so a replay is harmless.');
      if (txn) notes.push('Exactly-once holds for records and offsets inside Kafka. A database row written by the handler still needs its own idempotency.');
      if (s.linger === 0) notes.push('<code>linger.ms=0</code> sends as soon as possible. Under load batches still form, but at low traffic you send one record per request.');
      if (s.linger >= 50) notes.push('A long linger adds that delay to every record at low traffic. Use it for bulk pipelines, not request paths.');
      let verdict;
      if (s.acks === '0') verdict = '❌ <b>Fire-and-forget.</b> Records can vanish with no error. Acceptable only for samples you can lose.';
      else if (all && s.unclean === 'on') verdict = '⚠ <b>Contradictory.</b> You pay for <code>acks=all</code>, then allow an election that throws committed records away.';
      else if (all && s.minisr === 3) verdict = '⚠ <b>Too strict.</b> Any single broker restart blocks producers. Use min ISR = 2 with RF = 3.';
      else if (s.commit === 'before') verdict = '⚠ <b>At-most-once.</b> A crash between commit and processing silently skips records.';
      else if (all && s.minisr === 2 && txn) verdict = '✅ <b>Exactly-once for Kafka-to-Kafka.</b> Durable writes plus atomic "output + offsets". Say clearly that external side effects are not covered.';
      else if (all && s.minisr === 2) verdict = '✅ <b>The standard durable setup:</b> RF 3, min ISR 2, acks=all, commit after processing, idempotent handler.';
      else if (all) verdict = '⚠ <b>Looks durable, is not.</b> With min ISR = 1 an ack can mean "written to one broker".';
      else verdict = '👍 <b>Fast and mostly safe.</b> Fine for telemetry; a leader crash can lose the last acknowledged records.';
      return {
        metrics, verdict, notes,
        labels: { b1: { label: 'Broker 1', sub: 'leader · acks=' + s.acks }, c1: { label: 'Consumer A', sub: txn ? 'read_committed' : 'commit ' + s.commit } },
        flow: ['prod>b1'].concat(all ? [['b1>b2', 'b1>b3']] : []).concat(txn ? ['prod>tc', 'tc>b1'] : []).concat(['b1>pc', 'pc>c1', 'c1>gc']),
        hot: txn ? ['tc'] : [],
        warn: (s.unclean === 'on' ? ['ctl'] : []).concat(all && s.minisr === 3 ? ['b1'] : []),
        err: s.acks === '0' ? ['prod'] : [],
        badges: { b1: ['min ISR ' + s.minisr + (all ? '' : ' (ignored)'), all ? 'info' : 'warn'] }
      };
    }
  },

  widget: {
    title: 'Keys, partitions, offsets and a rebalancing consumer group',
    caption: 'A producer hashes keys with Kafka\'s <b>murmur2</b> onto 4 partitions. Each bar shows <b style="color:var(--ok)">committed</b>, <b style="color:var(--warn)">processed but not committed</b> and <b style="color:var(--accent)">lag</b>. Add, remove or crash consumers and compare <b>eager</b> with <b>cooperative</b> rebalancing. A crash replays the orange part: those are your duplicates.'
  },

  realWorld: {
    intro: 'Most of what interviews ask is in the Kafka design document and a handful of KIPs (Kafka Improvement Proposals). The protocol has changed a lot since 2019.',
    timeline: [
      { when: 'Design', who: 'Apache Kafka', title: 'Page cache and sendfile instead of a broker cache', text: 'The design document explains that Kafka writes to the file system and relies on the OS <b>page cache</b>, and sends data to consumers with the <b>sendfile</b> system call. With caught-up consumers the disks see almost no reads.', src: 0 },
      { when: '2017', who: 'Apache Kafka 0.11', title: 'Unclean election off by default', text: 'When all in-sync replicas are gone Kafka must choose: wait for one to return, or elect an out-of-sync replica and lose data. Since 0.11.0.0 the default is to <b>wait for a consistent replica</b>.', src: 0 },
      { when: '2019', who: 'Apache Kafka 2.4', title: 'Cooperative rebalancing and static membership', text: 'KIP-429 added the <b>incremental (cooperative)</b> consumer rebalance protocol and KIP-345 added <b>static membership</b>, both listed for release 2.4.0. Confluent\'s consumer documentation notes that all members of a group should use the same protocol.', src: 1 },
      { when: '2025', who: 'Apache Kafka 4.0', title: 'ZooKeeper removed; KIP-848 generally available', text: 'Kafka 4.0 is the first major release that runs <b>entirely without ZooKeeper</b>; clusters must be on KRaft before upgrading. The next-generation consumer rebalance protocol (KIP-848) is GA: enabled on brokers by default, and consumers opt in with <code>group.protocol=consumer</code>.', src: 2 },
      { when: '2025', who: 'Apache Kafka 4.0–4.1', title: 'Eligible Leader Replicas', text: 'KIP-966 addresses the "last replica standing" case, where an unclean shutdown of the last ISR member can lose committed data. It was a preview in 4.0, and the 4.1 upgrade notes say ELR is <b>enabled by default on new clusters</b>.', src: 4 },
      { when: '2026', who: 'Apache Kafka 4.2', title: 'Queues for Kafka production-ready', text: '<b>Share groups</b> (KIP-932) let several consumers read the same partition with per-record acknowledgement. The 4.2.0 announcement calls them production-ready. The upgrade notes recommend them where records are processed one at a time, not as an ordered stream.', src: 6 }
    ],
    lessons: [
      'State durability as a triple: <b>replication factor, min ISR, acks</b>. Any one alone means little.',
      '<code>acks=all</code> means all <b>in-sync</b> replicas, which can be just the leader. <code>min.insync.replicas</code> is what gives it teeth.',
      'Rebalances are the main source of consumer pauses and duplicates. Know which protocol your clients use.',
      'Exactly-once is a property of a <b>Kafka-to-Kafka</b> read-process-write loop. Anything outside Kafka still needs idempotency.'
    ],
    sources: [
      { title: 'Kafka documentation: Design', url: 'https://kafka.apache.org/44/design/design/', pub: 'Apache Kafka docs' },
      { title: 'Kafka Improvement Proposals', url: 'https://cwiki.apache.org/confluence/display/KAFKA/Kafka+Improvement+Proposals', pub: 'Apache Kafka wiki' },
      { title: 'Apache Kafka 4.0.0 Release Announcement', url: 'https://kafka.apache.org/blog/2025/03/18/apache-kafka-4.0.0-release-announcement/', pub: 'Apache Kafka, 2025' },
      { title: 'KIP-848: The Next Generation of the Consumer Rebalance Protocol', url: 'https://cwiki.apache.org/confluence/x/HhD1D', pub: 'Apache Kafka wiki' },
      { title: 'KIP-966: Eligible Leader Replicas', url: 'https://cwiki.apache.org/confluence/spaces/KAFKA/pages/263426970/KIP-966+Eligible+Leader+Replicas', pub: 'Apache Kafka wiki' },
      { title: 'Upgrading', url: 'https://kafka.apache.org/41/getting-started/upgrade/', pub: 'Apache Kafka 4.1 documentation' },
      { title: 'Apache Kafka 4.2.0 Release Announcement', url: 'https://kafka.apache.org/blog/2026/02/17/apache-kafka-4.2.0-release-announcement/', pub: 'Apache Kafka, 2026' },
      { title: 'Topic Configs', url: 'https://kafka.apache.org/41/configuration/topic-configs/', pub: 'Apache Kafka 4.1 documentation' },
      { title: 'Kafka Consumer for Confluent Platform', url: 'https://docs.confluent.io/platform/current/clients/consumer.html', pub: 'Confluent documentation' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Producer acks', '<b>acks=1</b>: leader only, lowest latency', '<b>acks=all</b> + min ISR 2: survives a broker loss', 'acks=all by default (it has been the client default since 3.0); acks=1 for lossy telemetry'],
      ['Empty ISR', '<b>Wait</b> for an in-sync replica: no loss, partition offline', '<b>Unclean election</b>: back fast, may lose committed records', 'Wait for anything you cannot replay; unclean only for disposable data'],
      ['Rebalance protocol', '<b>Classic</b> eager / cooperative: assignment computed by a client', '<b>KIP-848</b>: computed by the broker, incremental', 'KIP-848 on Kafka 4.x clients; cooperative-sticky where you are still on the classic protocol'],
      ['Delivery', '<b>At-least-once</b> + idempotent handler', '<b>Transactions</b> (exactly-once in Kafka)', 'Transactions for consume-transform-produce; idempotent handler whenever a database or API is involved'],
      ['Cleanup policy', '<b>delete</b>: drop segments older than retention', '<b>compact</b>: keep the latest record per key', 'delete for events; compact for "current state per key" such as offsets or changelogs'],
      ['Partition count', '<b>Few</b>: less metadata, faster failover', '<b>Many</b>: more consumer parallelism', 'Size for peak consumer throughput with headroom; adding partitions later changes key → partition mapping']
    ]
  },
  failures: [
    { f: 'Leader broker dies', detect: 'Controller misses broker heartbeats; clients get <code>NOT_LEADER_OR_FOLLOWER</code>', fix: 'Controller elects a new leader from the ISR; clients refresh metadata and retry. Idempotence removes the duplicates from those retries.' },
    { f: 'ISR shrinks below min ISR', detect: '<code>UnderMinIsrPartitionCount</code> > 0; producers see <code>NotEnoughReplicasException</code>', fix: 'Fix the slow or dead follower. Do not lower min ISR to "make the errors go away".' },
    { f: 'Rebalance storm', detect: 'Group stuck in rebalancing; lag saw-tooths; <code>CommitFailedException</code>', fix: 'Handler is slower than <code>max.poll.interval.ms</code>: lower <code>max.poll.records</code> or raise the interval. Use static membership and cooperative or KIP-848 assignment.' },
    { f: 'Zombie producer after a pause', detect: '<code>ProducerFencedException</code> on the old instance', fix: 'Working as intended: the newer epoch wins. Close the fenced producer; never catch and continue.' },
    { f: 'Hung transaction blocks readers', detect: 'Last stable offset stops moving; read_committed consumers stall with lag', fix: 'The coordinator aborts it after <code>transaction.timeout.ms</code> (60 s default). Keep transactions short.' },
    { f: 'Compacted topic keeps growing', detect: 'Log cleaner lag; disk usage climbs on a compact topic', fix: 'Check cleaner threads and <code>min.cleanable.dirty.ratio</code>; send tombstones (null value) for deleted keys.' },
    { f: 'Consumer reads from disk, cache evicted', detect: 'Broker disk read I/O and produce p99 rise together', fix: 'Client quotas for backfills, more RAM for the hot window, tiered storage for old segments.' }
  ],

  interview: [
    { q: 'What is the difference between the log end offset and the high watermark?', a: '<p>The <b>log end offset (LEO)</b> is the next offset a replica will write. Each replica has its own.</p><p>The <b>high watermark (HW)</b> is the highest offset that <b>every in-sync replica</b> has. Records below it are <i>committed</i>. Consumers can only fetch up to the HW, so they never read a record that could disappear in a leader change.</p>', fu: 'What is the last stable offset? (The HW, capped at the first offset of the oldest open transaction; read_committed consumers stop there.)', lvl: 'core' },
    { q: 'What exactly does acks=all guarantee?', a: '<p>The leader answers only after all <b>current in-sync replicas</b> have the batch. It does <b>not</b> mean all replicas.</p><p>If the ISR has shrunk to the leader alone, one copy is enough. <code>min.insync.replicas=2</code> closes that hole: the leader rejects the write with <code>NotEnoughReplicas</code> when the ISR is smaller.</p><p>Standard answer: <b>RF 3, min ISR 2, acks=all</b> tolerates one broker failure with no loss and no downtime.</p>', lvl: 'core' },
    { q: 'How does a replica fall out of the ISR and get back in?', a: '<p>Followers pull from the leader. If a follower has not caught up to the leader\'s log end within <code>replica.lag.time.max.ms</code> (30 s by default), the leader removes it from the ISR and records the change through the controller.</p><p>It rejoins when it has fetched up to the leader\'s log end again. The criterion is <b>time</b>, not a number of messages.</p>', lvl: 'core' },
    { q: 'How does the idempotent producer remove duplicates?', a: '<p>The broker gives each producer a <b>producer id</b> and epoch. The producer numbers batches per partition with a <b>sequence number</b>.</p><p>The leader remembers the last sequences per producer and partition. A retry with a sequence it already has is acknowledged but not written again. A gap is rejected with <code>OutOfOrderSequence</code>.</p><p>This also keeps order with up to 5 in-flight requests. It covers one producer session; across restarts you need a <code>transactional.id</code>.</p>', lvl: 'core' },
    { q: 'How are records assigned to partitions? What happens when you add partitions?', a: '<p>With a key: <code>murmur2(keyBytes) % numPartitions</code> in the Java client. Without a key: the <b>sticky partitioner</b> fills one batch for one partition, then switches, which gives larger batches than round-robin.</p><p>Adding partitions changes the modulus, so existing keys move to other partitions and <b>per-key ordering breaks</b> across the change. Plan the count up front, or migrate to a new topic.</p>', fu: 'What is a hot partition and how do you fix it? (One heavy key; split the key, or handle that key on a dedicated topic.)', lvl: 'core' },
    { q: 'Compare eager, cooperative and the new KIP-848 rebalance.', a: '<ul><li><b>Eager:</b> every member revokes everything, then rejoins. Stop-the-world for the group.</li><li><b>Cooperative (KIP-429):</b> members keep their partitions; only those that must move are revoked, in a follow-up round. Still coordinated by a client-side assignor.</li><li><b>KIP-848:</b> the <b>group coordinator</b> computes the target assignment and reconciles each member through heartbeats. No global synchronization barrier, and a slow member does not block the others.</li></ul><p>In Kafka 4.0 KIP-848 is GA; clients opt in with <code>group.protocol=consumer</code>.</p>', lvl: 'deep' },
    { q: 'What triggers a rebalance, and how do you reduce them?', a: '<p>Triggers: a member joins or leaves, misses heartbeats for <code>session.timeout.ms</code>, or takes longer than <code>max.poll.interval.ms</code> between polls; also topic or partition changes.</p><p>Reduce them with: <b>static membership</b> (<code>group.instance.id</code>) for restarts, smaller <code>max.poll.records</code> or async hand-off for slow handlers, and an incremental protocol so the ones that remain are cheap.</p>', lvl: 'core' },
    { q: 'What does exactly-once in Kafka cover, and what does it not?', a: '<p>It covers a <b>read-process-write</b> loop where input and output are both Kafka. The producer writes output records and the consumer offsets in <b>one transaction</b>. Either both become visible to <code>read_committed</code> readers or neither does, and a restarted instance fences the old one by epoch.</p><p>It does <b>not</b> cover side effects outside Kafka: a row in Postgres, an email, a call to a payment API. For those, use an idempotent write (unique key + upsert), store the offset in the same database transaction, or use an outbox.</p>', fu: 'So is the record processed exactly once? (No: it may be processed several times; its <i>effects in Kafka</i> are applied once.)', lvl: 'core' },
    { q: 'Why is Kafka fast on spinning disks and modest hardware?', a: '<ul><li><b>Sequential I/O:</b> only appends and range reads.</li><li><b>Page cache:</b> the OS caches the files; the JVM heap stays small.</li><li><b>Zero-copy:</b> <code>sendfile</code> moves bytes from cache to socket without copying through user space (not with TLS).</li><li><b>Batching end to end:</b> the producer batches and compresses; the broker stores and serves the same bytes.</li><li><b>Sparse indexes:</b> an offset lookup is a binary search in a small memory-mapped index, then a short scan.</li></ul>', lvl: 'core' },
    { q: 'Retention versus compaction: when do you use each?', a: '<p><b>Retention</b> (<code>cleanup.policy=delete</code>) drops whole segments older than <code>retention.ms</code> or beyond <code>retention.bytes</code>. Use it for events.</p><p><b>Compaction</b> keeps at least the <b>latest record per key</b> and removes older ones in the background. A record with a null value (a <b>tombstone</b>) deletes the key and is itself removed later. Use it for "current state", such as <code>__consumer_offsets</code> or a table changelog.</p><p>Compaction never touches the active segment and does not change offsets, so offsets have gaps afterwards.</p>', lvl: 'core' },
    { q: 'What did KRaft change compared with ZooKeeper?', a: '<p>Metadata (topics, partition leaders, ISR, configs) moved from ZooKeeper into a <b>Raft-replicated log inside Kafka</b>, managed by a small quorum of controller nodes. Brokers follow that log instead of receiving pushes from one controller.</p><p>Results: one system to run and secure, faster controller failover because standby controllers already hold the state, and support for many more partitions. Since Kafka 4.0 ZooKeeper mode no longer exists.</p>', lvl: 'deep' },
    { q: 'A consumer group has growing lag on one partition only. How do you debug it?', a: '<ol><li>Check key distribution: one <b>hot key</b> sends most traffic to one partition. More consumers will not help, because one partition has one reader.</li><li>Check for a <b>poison record</b>: the same offset failing and being retried.</li><li>Check the owner: a slow instance, long GC pauses, or repeated rebalances.</li></ol><p>Fixes: change the key or salt it, process that partition\'s records in parallel by sub-key inside the consumer, send poison records to a dead-letter topic.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Spring Kafka: exactly-once read-process-write', lang: 'java',
      code: `// Spring Boot 3 + spring-kafka. With spring.kafka.producer.transaction-id-prefix set,
// Boot creates a KafkaTransactionManager and the listener container uses it.
@Configuration
class Topics {
  @Bean
  NewTopic pricedOrders() {
    return TopicBuilder.name("priced-orders")
        .partitions(12)
        .replicas(3)
        .config(TopicConfig.MIN_IN_SYNC_REPLICAS_CONFIG, "2")
        .build();
  }
}

@Component
class PricingListener {
  private final KafkaTemplate<String, PricedOrder> template;
  private final PricingService pricing;

  PricingListener(KafkaTemplate<String, PricedOrder> template, PricingService pricing) {
    this.template = template;
    this.pricing = pricing;
  }

  // The container begins a Kafka transaction before calling this method.
  // After it returns, the container sends the consumed offsets to the same
  // transaction and commits. An exception aborts: no output, no offset move.
  @KafkaListener(topics = "orders", groupId = "pricing")
  void onOrder(ConsumerRecord<String, Order> rec) {
    PricedOrder out = pricing.price(rec.value());   // pure computation
    template.send("priced-orders", rec.key(), out); // same key => same partition
  }
}`,
      note: 'The output and the offset commit are atomic. If <code>pricing.price</code> also wrote to Postgres, that write would <b>not</b> be part of the Kafka transaction.'
    },
    {
      title: 'application.yml: the settings behind the guarantees', lang: 'yaml',
      code: `spring:
  kafka:
    bootstrap-servers: broker-1:9092,broker-2:9092,broker-3:9092
    producer:
      acks: all                       # wait for all in-sync replicas
      transaction-id-prefix: pricing-tx-
      compression-type: zstd
      properties:
        enable.idempotence: true      # default since Kafka 3.0
        linger.ms: 10                 # trade a little latency for bigger batches
        delivery.timeout.ms: 120000   # total time for retries
    consumer:
      group-id: pricing
      enable-auto-commit: false       # offsets go through the transaction
      isolation-level: read_committed # skip open and aborted transactions
      auto-offset-reset: earliest
      max-poll-records: 200
      properties:
        group.protocol: consumer      # KIP-848 protocol (Kafka 4.0+ brokers)
        group.instance.id: pricing-0  # static membership: set a stable id per pod
        max.poll.interval.ms: 300000`,
      note: 'On the classic protocol, replace <code>group.protocol</code> with <code>partition.assignment.strategy: org.apache.kafka.clients.consumer.CooperativeStickyAssignor</code>.'
    },
    {
      title: 'Python: the transaction loop spelled out (confluent-kafka)', lang: 'python',
      code: `from confluent_kafka import Consumer, Producer, KafkaException
from pricing import price                  # your own pure function: bytes -> bytes

consumer = Consumer({
    "bootstrap.servers": "broker-1:9092",
    "group.id": "pricing",
    "enable.auto.commit": False,
    "isolation.level": "read_committed",
    "auto.offset.reset": "earliest",
})
producer = Producer({
    "bootstrap.servers": "broker-1:9092",
    "transactional.id": "pricing-tx-0",   # stable per instance
})
consumer.subscribe(["orders"])
producer.init_transactions()              # bumps the epoch, fences zombies

while True:
    msg = consumer.poll(1.0)
    if msg is None or msg.error():
        continue
    producer.begin_transaction()
    try:
        producer.produce("priced-orders", key=msg.key(), value=price(msg.value()))
        producer.send_offsets_to_transaction(
            consumer.position(consumer.assignment()),
            consumer.consumer_group_metadata(),
        )
        producer.commit_transaction()     # markers written to all partitions
    except KafkaException:
        producer.abort_transaction()      # then seek back and retry the record
        raise`
    }
  ],

  related: ['kafka-internals', 'message-queue', 'event-ingestion', 'stream-analytics', 'kv-store', 'ad-click-aggregation']
});
