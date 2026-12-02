IA.register({
  track: 'sql',
  slug: 'lsm-vs-btree',
  title: 'LSM trees vs B-trees',
  tagline: 'Two ways to keep sorted data on disk. A <b>B-tree</b> updates pages in place (Postgres, InnoDB). An <b>LSM tree</b> buffers writes in memory, flushes immutable sorted files and merges them later (RocksDB, Cassandra, ScyllaDB, LevelDB). The trade is between <b>read, write and space amplification</b>.',
  tldr: {
    problem: 'Write-heavy workloads (events, metrics, messaging) saturate a B-tree with random page writes, while LSM stores surprise teams with read latency spikes, compaction storms and tombstone pile-ups.',
    model: 'LSM: append to a <b>WAL</b>, insert into a sorted <b>memtable</b>, flush it as an immutable <b>SSTable</b>, and let background <b>compaction</b> merge files. Reads check memtable then SSTables newest-first, skipping files with <b>bloom filters</b>. B-tree: find the leaf page and modify it in place (plus WAL).',
    hook: 'You can minimise at most two of read, write and space amplification (the RUM conjecture). Leveled compaction buys reads and space with writes; size-tiered buys writes with reads and space.',
    facts: [
      { v: '~10×', l: 'typical per-level fan-out in leveled compaction (RocksDB <code>max_bytes_for_level_multiplier</code> default 10): write amp can reach 10–30×' },
      { v: '~1%', l: 'false-positive rate of a bloom filter with ~10 bits per key (RocksDB’s classic setting)' },
      { v: '10 days', l: 'Cassandra default <code>gc_grace_seconds</code> (864000): tombstones are kept at least this long' }
    ]
  },
  intro: {
    what: 'A database must keep data sorted on disk so it can find keys fast. A <b>B-tree</b> keeps one big sorted structure and edits it in place. An <b>LSM tree</b> (log-structured merge tree) never edits files: it collects writes in memory, writes them out as a new sorted file, and merges files in the background.',
    analogy: { icon: '📥', title: 'Inbox vs filing cabinet', text: 'A B-tree clerk files every letter in the right folder immediately: slow to receive, easy to find. An LSM clerk tosses letters into a dated inbox tray and, at quiet times, merges trays into sorted boxes: receiving is instant, but finding a letter may mean checking several trays.' },
    steps: [
      { t: 'Write to the log', d: 'Every write is appended to the write-ahead log (WAL / commit log) for durability. Sequential I/O only.' },
      { t: 'Insert into the memtable', d: 'An in-memory sorted structure (often a skip list). The write is now acknowledged.' },
      { t: 'Flush to an SSTable', d: 'When the memtable is full it is written to disk as an immutable Sorted String Table with an index and a bloom filter.' },
      { t: 'Compact in the background', d: 'Overlapping SSTables are merged; newer versions win; deleted keys (tombstones) are eventually dropped.' },
      { t: 'Read newest-first', d: 'Check the memtable, then SSTables from newest to oldest. Bloom filters skip files that certainly do not hold the key.' }
    ],
    widget: 'lsm-vs-btree-intro',
    terms: [
      ['memtable', 'In-memory sorted buffer of recent writes.'],
      ['SSTable', 'Sorted String Table: an immutable on-disk file of sorted key/value pairs.'],
      ['compaction', 'Background merge of SSTables that removes overwritten and deleted entries.'],
      ['tombstone', 'A marker meaning “this key is deleted”, needed because files are immutable.'],
      ['bloom filter', 'A compact bitset that answers “definitely not here” or “maybe here”.'],
      ['write amplification', 'Bytes written to disk ÷ bytes written by the application.']
    ]
  },
  visual: {
    title: 'Write path and compaction, with amplification counters',
    caption: 'Step through writes: WAL → memtable → flush → SSTables → compaction. Switch between <b>size-tiered</b> and <b>leveled</b> compaction and watch write, read and space amplification change. Compare with a B-tree doing the same writes.'
  },
  gotchas: [
    { trap: 'Assuming deletes free space immediately', why: 'In an LSM tree a delete <i>writes</i> a tombstone. Space is reclaimed only when compaction merges the tombstone with every older version, and (in Cassandra) only after <code>gc_grace_seconds</code>. Mass deletes temporarily <i>increase</i> disk usage.', fix: 'Prefer TTLs with time-window compaction for expiring data, or drop whole tables/partitions. Monitor tombstone counts per read.' },
    { trap: 'Queue-like tables in Cassandra', code: "-- read the oldest pending job, then delete it\nSELECT * FROM jobs WHERE q = 'email' LIMIT 1;\nDELETE FROM jobs WHERE q = 'email' AND id = ?;", lang: 'sql', why: 'Each read scans through every tombstone left by previous deletes in the partition. Cassandra warns at 1,000 and aborts at 100,000 tombstones per query by default (<code>tombstone_warn_threshold</code> / <code>tombstone_failure_threshold</code>).', fix: 'Use a real queue (Kafka, SQS) or bucket the partition key by time so old buckets are never read.' },
    { trap: 'Bloom filters help range scans', why: 'A bloom filter answers “is key k possibly in this file?”. A range scan must consult every SSTable whose key range overlaps, bloom or not. (RocksDB prefix bloom filters help only for prefix-bounded scans.)', fix: 'For range-heavy reads prefer leveled compaction (one file per level overlaps a key) or a B-tree store.' },
    { trap: 'Picking size-tiered compaction for a read-heavy, update-heavy table', why: 'Size-tiered leaves many overlapping SSTables, so one key can live in many files (high read amp) and needs up to ~2× free disk during a big merge (high space amp).', fix: 'Leveled (LCS) for read-heavy or update-heavy workloads; size-tiered (STCS) for write-heavy, append-mostly data; TWCS for time-series with TTL.' },
    { trap: '“LSM is always faster for writes”', why: 'Ingest is fast until compaction cannot keep up. Then the store applies <b>write stalls</b> (RocksDB slows/stops writes when L0 file count or pending compaction bytes cross thresholds). Sustained throughput is bounded by compaction bandwidth, i.e. by write amplification.', fix: 'Benchmark sustained (hours-long) load, not bursts; budget disk bandwidth for compaction; tune L0 triggers and rate limiters.' },
    { trap: 'Thinking Postgres is “a B-tree database” for the table too', why: 'Postgres tables are unordered heaps; B-trees are secondary indexes pointing at heap tuples (see <a href="btree-internals.html">B-tree internals</a>). MVCC writes a new tuple version per update, so Postgres also has write amplification: every index gets a new entry unless the update is HOT.', fix: 'Keep indexes lean; leave fillfactor headroom for HOT updates on hot tables.' }
  ],
  scenarios: [
    { title: 'Read latency p99 creeping up on a Cassandra table', symptom: 'p99 reads went from 5 ms to 80 ms over weeks; writes fine.', diagnose: '<code>nodetool tablehistograms</code> shows SSTables per read climbing to 12+; table uses STCS with frequent overwrites of the same keys.', cause: 'Size-tiered compaction leaves a key’s versions spread over many SSTables; each read merges them.', fix: 'Switch to LeveledCompactionStrategy (expect higher write I/O during the conversion) and ensure enough compaction throughput.', fixCode: "ALTER TABLE profiles\n  WITH compaction = {'class': 'LeveledCompactionStrategy', 'sstable_size_in_mb': 160};", lang: 'sql' },
    { title: 'Disk full after a cleanup job', symptom: 'A job deleted 40% of rows; a day later disks hit 95% and nodes went down.', cause: 'Deletes wrote tombstones (more data), and the large compaction to purge them needed temporary space for the merged output. Data cannot be purged until <code>gc_grace_seconds</code> passes anyway.', fix: 'Keep ≥ 50% free disk with STCS; delete via TTL or by dropping time-bucketed tables; run deletes gradually and watch pending compactions.' },
    { title: 'RocksDB-backed service stalls under ingest', symptom: 'Kafka Streams state store (RocksDB) shows periodic multi-second write pauses.', diagnose: 'RocksDB LOG shows “Stalling writes because we have N level-0 files”.', cause: 'Flushes produce L0 files faster than compaction merges them into L1.', fix: 'Raise background compaction threads, enlarge memtable/write buffers, and consider a custom <code>RocksDBConfigSetter</code>. Throttle input if disk bandwidth is the limit.' }
  ],
  puzzles: [
    { kind: 'Concept', q: 'A key was written in SSTable 3 and later updated in SSTable 7. A read checks which value first?', options: ['SSTable 3, the oldest', 'The memtable, then SSTable 7', 'Both in parallel, highest timestamp at the end', 'The bloom filter of SSTable 3'], answer: 1, explain: 'Reads go newest-first: memtable, then SSTables from newest to oldest. The first hit wins (Cassandra additionally reconciles by cell timestamp across replicas).' },
    { kind: 'Concept', q: 'A bloom filter for an SSTable says “maybe present”. What can be concluded?', options: ['The key is in the file', 'The key is not in the file', 'Nothing certain: the file must be checked', 'The key was deleted'], answer: 2, explain: 'Bloom filters have false positives but no false negatives. “No” is certain; “maybe” requires reading the file’s index/block.' },
    { kind: 'Trade-off', q: 'Which compaction strategy typically has the lowest write amplification?', options: ['Leveled', 'Size-tiered', 'They are identical', 'Neither: B-trees do'], answer: 1, explain: 'Size-tiered rewrites each byte roughly once per tier (log of data size / flush size), while leveled rewrites data ~fan-out times per level.' },
    { kind: 'Concept', q: 'Why does an LSM tree need tombstones at all?', options: ['To lock rows', 'SSTables are immutable, so older copies of the key still exist in other files and must be shadowed', 'For replication only', 'To make bloom filters work'], answer: 1, explain: 'Without a tombstone, a read would find the older value in an older SSTable and resurrect it.' },
    { kind: 'Numbers', q: 'Leveled compaction, fan-out 10, 4 levels below L0. Roughly what write amplification should you expect?', options: ['~1×', '~4×', '~10–40×', '~1000×'], answer: 2, explain: 'Each byte is rewritten ~fan-out times per level it passes through (in the worst case), so 10 × a few levels ≈ tens. Measured RocksDB numbers are often 10–30×.' },
    { kind: 'Trade-off', q: 'Which workload most clearly favours a B-tree engine over an LSM engine?', options: ['Append-only event ingestion', 'Read-heavy point and range lookups with moderate updates', 'Time-series with TTL', 'High-volume counters'], answer: 1, explain: 'B-trees give one predictable path per lookup and cheap range scans over linked leaves, at the cost of random-write I/O.' },
    { kind: 'Concept', q: 'In Cassandra, why must tombstones survive for <code>gc_grace_seconds</code>?', options: ['To speed up reads', 'So a replica that missed the delete gets it via repair before the tombstone is purged; otherwise the deleted data could reappear', 'Because SSTables are fixed size', 'For bloom filters'], answer: 1, explain: 'If a tombstone is purged before a down replica is repaired, that replica’s old value is “resurrected” on the next repair/read. Run repair more often than gc_grace.' }
  ],
  interview: [
    { q: 'Explain the LSM write path.', a: '<p>Append to WAL/commit log (durability) → insert into memtable (sorted, in memory) → ack. When the memtable fills, it becomes immutable and is flushed as an SSTable with its own sparse index and bloom filter. Background compaction merges SSTables, keeps the newest version per key and drops expired tombstones.</p>', lvl: 'core' },
    { q: 'Define read, write and space amplification.', a: '<ul><li><b>Write amp</b>: bytes written to storage ÷ bytes written by the user (compaction rewrites inflate it).</li><li><b>Read amp</b>: I/Os (or files checked) per logical read.</li><li><b>Space amp</b>: bytes on disk ÷ size of live data (stale versions, tombstones, merge headroom).</li></ul><p>RUM conjecture: you can optimise two at the expense of the third.</p>', lvl: 'core' },
    { q: 'Size-tiered vs leveled compaction?', a: '<p><b>Size-tiered</b>: merge N similar-sized SSTables into one bigger one. Low write amp, but a key may live in many files (read amp) and merges need temporary space (space amp up to ~2×). <b>Leveled</b>: each level is a set of non-overlapping SSTables ~10× bigger than the previous; at most one file per level holds a key. Low read and space amp (~1.1×), high write amp. Cassandra also has TWCS (time windows) and, in 5.0+, UCS (unified compaction) which can be tuned between the two.</p>', lvl: 'deep' },
    { q: 'How do bloom filters work and what do they cost?', a: '<p>k hash functions set k bits per key in an m-bit array. A lookup checks the k bits: any zero → definitely absent. With ~10 bits/key and optimal k the false-positive rate is ~1%. Cost is memory (bits/key × keys) and they don’t help range scans.</p>', lvl: 'core' },
    { q: 'Why are LSM writes fast and B-tree writes slower?', a: '<p>LSM writes are sequential (log append + sorted flush) and batch many keys per I/O. A B-tree update modifies a random leaf page; with a cold cache that is a random read plus later a random page write, and page splits. The B-tree pays at write time; the LSM pays later during compaction and at read time.</p>', lvl: 'core' },
    { q: 'What is a tombstone and what problems do they cause?', a: '<p>A deletion marker written because files are immutable. Problems: reads must skip them (slow partitions, Cassandra’s tombstone thresholds), they occupy space until compaction purges them, and purging too early (before repair) resurrects data.</p>', fu: 'How do you design a Cassandra table to avoid tombstone-heavy reads? (Time-bucketed partitions, TTL + TWCS, never “queue” patterns.)', lvl: 'deep' },
    { q: 'Which databases use which structure?', a: '<p>B-tree family: Postgres (heap + B-tree indexes), MySQL InnoDB (clustered B+tree), Oracle, SQL Server, SQLite. LSM: RocksDB (and things built on it: MyRocks, CockroachDB before Pebble, TiKV, Kafka Streams state), LevelDB, Cassandra, ScyllaDB, HBase, Bigtable; CockroachDB uses Pebble (an LSM in Go).</p>', lvl: 'core' },
    { q: 'How does a range scan work on an LSM tree?', a: '<p>Open an iterator on the memtable and on every SSTable whose key range overlaps, then do a k-way merge, taking the newest version per key and hiding tombstones. Leveled compaction limits this to roughly one file per level.</p>', lvl: 'deep' },
    { q: 'What is a write stall?', a: '<p>Back-pressure when compaction falls behind: too many L0 files or too many pending compaction bytes make RocksDB slow down or stop writes. It reveals that sustained write throughput is bounded by disk bandwidth ÷ write amplification.</p>', lvl: 'deep' },
    { q: 'When would you pick Postgres over an LSM store, and vice versa?', a: '<p>Postgres: transactional workloads, joins, secondary indexes, read-mostly or balanced load, rich queries. LSM store: very high sustained write rates, time-series/event data with TTL, large datasets on SSD where space efficiency (compression of immutable files) matters, and a query pattern known up front.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Kafka Streams: tune the RocksDB state store', lang: 'java', code: `public class BoundedRocksDb implements RocksDBConfigSetter {
  @Override
  public void setConfig(String store, Options options, Map<String, Object> configs) {
    BlockBasedTableConfig table = (BlockBasedTableConfig) options.tableFormatConfig();
    table.setFilterPolicy(new BloomFilter(10));       // ~1% false positives
    options.setTableFormatConfig(table);
    options.setCompactionStyle(CompactionStyle.LEVEL); // lower read/space amp
    options.setMaxWriteBufferNumber(3);                // memtables before stall
    options.setWriteBufferSize(32 * 1024 * 1024L);
  }
  @Override public void close(String store, Options options) { }
}

// application.yml (Spring Kafka)
// spring.kafka.streams.properties.rocksdb.config.setter: com.acme.BoundedRocksDb`, note: 'Kafka Streams uses RocksDB for local state; these knobs trade memory and write amplification for read latency.' },
    { title: 'Spring Data Cassandra: TTL instead of deletes', lang: 'java', code: `@Table("sensor_reading")
public class Reading {
  @PrimaryKeyColumn(name = "sensor_day", type = PARTITIONED) String sensorDay; // sensor#2026-12-02
  @PrimaryKeyColumn(name = "ts", type = CLUSTERED, ordering = DESCENDING) Instant ts;
  double value;
}

cassandraTemplate.insert(reading, InsertOptions.builder().ttl(Duration.ofDays(30)).build());
// Table: compaction = TimeWindowCompactionStrategy, 1-day windows.
// Whole expired SSTables are dropped, no tombstone scans.`, note: 'Time-bucketed partitions + TTL + TWCS avoid tombstone-heavy reads.' }
  ]
});
