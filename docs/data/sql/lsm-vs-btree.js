IA.register({
  track: 'sql',
  slug: 'lsm-vs-btree',
  title: 'LSM trees vs B-trees',
  tagline: 'Two ways to keep sorted data on disk. A <b>B-tree</b> edits pages in place (Postgres, MySQL InnoDB). A <b>log-structured merge (LSM) tree</b> collects writes in memory, writes them out as new sorted files and merges those files later (RocksDB, Cassandra, ScyllaDB, LevelDB). The trade is between <b>read, write and space amplification</b>.',
  tldr: {
    problem: 'Write-heavy workloads (events, metrics, messaging) overload a B-tree with random page writes. LSM stores avoid that, but bring read latency spikes, disk-saturating background merges (compaction storms) and slow reads over piles of delete markers (tombstones).',
    model: 'LSM: append each write to a <b>write-ahead log (WAL)</b> and insert it into a sorted in-memory buffer (the <b>memtable</b>). A full memtable becomes an immutable sorted file on disk (an <b>SSTable</b>). Background <b>compaction</b> merges those files. A read checks the memtable, then SSTables newest-first, and skips files whose <b>bloom filter</b> rules the key out. B-tree: find the leaf page and edit it in place (plus a WAL record).',
    hook: 'You can keep at most two of read, write and space amplification low (the RUM conjecture: Read, Update, Memory). Leveled compaction buys cheap reads and space with extra rewrites. Size-tiered buys cheap writes with costlier reads and more disk.',
    facts: [
      { v: '~10×', l: 'typical size ratio between levels in leveled compaction (RocksDB <code>max_bytes_for_level_multiplier</code> defaults to 10). Write amplification can reach 10–30×.' },
      { v: '~1%', l: 'false-positive rate of a bloom filter with ~10 bits per key (RocksDB’s classic setting)' },
      { v: '10 days', l: 'Cassandra’s default <code>gc_grace_seconds</code> (864000). Tombstones stay on disk at least this long.' }
    ]
  },
  intro: {
    what: 'A database keeps data sorted on disk so it can find keys fast. A <b>B-tree</b> keeps one large sorted structure and edits it in place. A <b>log-structured merge (LSM) tree</b> never edits a file once written. It collects writes in memory, writes them out as a new sorted file and merges files in the background.',
    analogy: { icon: '📥', title: 'Inbox vs filing cabinet', text: 'A B-tree clerk files every letter in the right folder at once: slow to receive, easy to find. An LSM clerk drops letters into a dated inbox tray. At quiet times, the clerk merges trays into sorted boxes. Receiving is instant, but finding a letter may mean checking several trays.' },
    steps: [
      { t: 'Write to the log', d: 'Every write is first appended to the write-ahead log (WAL), called the commit log in Cassandra. Appends are sequential I/O only.' },
      { t: 'Insert into the memtable', d: 'The write goes into the memtable, an in-memory sorted structure (often a skip list). The database now acknowledges the write.' },
      { t: 'Flush to an SSTable', d: 'When the memtable fills, the database writes it to disk as a Sorted String Table (SSTable). The file never changes and carries its own index and bloom filter.' },
      { t: 'Compact in the background', d: 'Compaction merges overlapping SSTables into new ones. The newest version of each key wins. Deletion markers (tombstones) are dropped once that is safe.' },
      { t: 'Read newest-first', d: 'A read checks the memtable, then SSTables from newest to oldest. Bloom filters let it skip files that certainly do not hold the key.' }
    ],
    widget: 'lsm-vs-btree-intro',
    terms: [
      ['memtable', 'An in-memory sorted buffer of recent writes.'],
      ['SSTable', 'Sorted String Table: an immutable on-disk file of sorted key/value pairs.'],
      ['compaction', 'A background merge of SSTables that removes overwritten and deleted entries.'],
      ['tombstone', 'A marker meaning “this key is deleted”. LSM trees need it because files are never edited.'],
      ['bloom filter', 'A compact bit array that answers “definitely not here” or “maybe here” for a key.'],
      ['write amplification', 'Bytes the database writes to disk ÷ bytes your app wrote.']
    ]
  },
  visual: {
    title: 'Write path and compaction, with amplification counters',
    caption: 'Step through writes: WAL → memtable → flush → SSTables → compaction. Switch between <b>size-tiered</b> and <b>leveled</b> compaction and watch the amplification counters change. Compare with a B-tree doing the same writes.'
  },
  gotchas: [
    { trap: 'Assuming deletes free space immediately', why: 'In an LSM tree, a delete <i>writes</i> a new record: a tombstone. Space comes back only when compaction merges the tombstone with every older version of the key. Cassandra also waits until <code>gc_grace_seconds</code> has passed. So a mass delete first <i>increases</i> disk usage.', fix: '<ul><li>For data that expires, set a time-to-live (TTL) and use time-window compaction.</li><li>Drop whole tables or partitions instead of deleting rows.</li><li>Monitor how many tombstones each read scans.</li></ul>' },
    { trap: 'Queue-like tables in Cassandra', code: "-- read the oldest pending job, then delete it\nSELECT * FROM jobs WHERE q = 'email' LIMIT 1;\nDELETE FROM jobs WHERE q = 'email' AND id = ?;", lang: 'sql', why: 'Each read scans past every tombstone that earlier deletes left in the partition. By default, Cassandra warns at 1,000 tombstones per query and aborts at 100,000 (<code>tombstone_warn_threshold</code>, <code>tombstone_failure_threshold</code>).', fix: 'Use a real queue (Kafka, SQS). Or add a time bucket to the partition key, so reads never touch old buckets.' },
    { trap: 'Expecting bloom filters to speed up range scans', why: 'A bloom filter answers only “could key k be in this file?”. A range scan must read every SSTable whose key range overlaps. RocksDB prefix bloom filters help only for scans inside one key prefix.', fix: 'For range-heavy reads, use leveled compaction (at most one file per level overlaps a key) or a B-tree store.' },
    { trap: 'Picking size-tiered compaction for a read-heavy, update-heavy table', why: 'Size-tiered compaction leaves many overlapping SSTables, so one key can sit in many files (high read amplification). A large merge needs up to ~2× the table’s size in free disk (high space amplification).', fix: '<ul><li>Leveled Compaction Strategy (LCS): read-heavy or update-heavy tables.</li><li>Size-Tiered Compaction Strategy (STCS): write-heavy, mostly-append data.</li><li>Time-Window Compaction Strategy (TWCS): time series with a TTL.</li></ul>' },
    { trap: '“LSM is always faster for writes”', why: 'Ingest stays fast only while compaction keeps up. Then come <b>write stalls</b>: RocksDB slows or stops writes once pending compaction bytes or the count of L0 files (fresh flushes) cross a threshold. Sustained throughput is capped by compaction bandwidth, that is, by write amplification.', fix: '<ul><li>Benchmark sustained, hours-long load, not short bursts.</li><li>Reserve disk bandwidth for compaction.</li><li>Tune the L0 triggers and the rate limiter.</li></ul>' },
    { trap: 'Thinking Postgres is “a B-tree database” for the table too', why: 'A Postgres table is an unordered heap. B-trees are secondary indexes pointing at heap rows (see <a href="btree-internals.html">B-tree internals</a>). Multi-Version Concurrency Control (MVCC) writes a new row version per update, and every index gets a new entry. So Postgres has write amplification too. Only a Heap-Only Tuple (HOT) update avoids it: same page, no indexed column changed.', fix: 'Keep indexes few. On hot tables, lower <code>fillfactor</code> to leave free space on each page, so updates can stay HOT.' }
  ],
  scenarios: [
    { title: 'Read latency p99 creeping up on a Cassandra table', symptom: 'p99 read latency rose from 5 ms to 80 ms over several weeks. Writes stayed fast.', diagnose: "nodetool tablehistograms ks profiles\n-- SSTables per read: climbing to 12+\n-- table uses STCS, and the same keys are overwritten often", cause: 'Size-tiered compaction spreads a key’s versions over many SSTables. Each read must merge all of them.', fix: 'Switch to LeveledCompactionStrategy (LCS). Expect extra write I/O during the conversion, and make sure compaction throughput can keep up.', fixCode: "ALTER TABLE profiles\n  WITH compaction = {'class': 'LeveledCompactionStrategy', 'sstable_size_in_mb': 160};", lang: 'sql' },
    { title: 'Disk full after a cleanup job', symptom: 'A job deleted 40% of rows. A day later, disks hit 95% full and nodes went down.', cause: 'Each delete wrote a tombstone: more data, not less. Purging them needs a large compaction, which needs free space for its output. And nothing is purged before <code>gc_grace_seconds</code> passes.', fix: '<ul><li>With STCS, keep at least 50% of disk free.</li><li>Delete through TTLs, or drop time-bucketed tables.</li><li>Run large deletes gradually and watch pending compactions.</li></ul>' },
    { title: 'RocksDB-backed service stalls under ingest', symptom: 'A Kafka Streams state store (backed by RocksDB) pauses writes for several seconds at a time.', diagnose: '-- RocksDB LOG file:\n-- "Stalling writes because we have N level-0 files"', cause: 'Memtable flushes create L0 files faster than compaction merges them into L1.', fix: '<ul><li>Add background compaction threads.</li><li>Enlarge the memtables (write buffers), for example in a custom <code>RocksDBConfigSetter</code>.</li><li>If disk bandwidth is the limit, throttle the input.</li></ul>' }
  ],
  puzzles: [
    { kind: 'Concept', q: 'A key was written in SSTable 3 and later updated in SSTable 7. A read checks which value first?', options: ['SSTable 3, the oldest', 'The memtable, then SSTable 7', 'Both in parallel, highest timestamp at the end', 'The bloom filter of SSTable 3'], answer: 1, explain: 'Reads go newest-first: the memtable, then SSTables from newest to oldest. The first hit wins (Cassandra instead merges all matches by write timestamp). Cassandra also compares cell timestamps to pick the winner across replicas.' },
    { kind: 'Concept', q: 'A bloom filter for an SSTable says “maybe present”. What can be concluded?', options: ['The key is in the file', 'The key is not in the file', 'Nothing certain: the file must be checked', 'The key was deleted'], answer: 2, explain: 'Bloom filters can give false positives but never false negatives. “No” is certain. “Maybe” means the reader must check the file’s index and data block.' },
    { kind: 'Trade-off', q: 'Which compaction strategy typically has the lowest write amplification?', options: ['Leveled', 'Size-tiered', 'They are identical', 'Neither: B-trees do'], answer: 1, explain: 'Size-tiered rewrites each byte about once per tier (log of data size ÷ flush size). Leveled rewrites data up to ~fan-out times per level (fan-out: size ratio between levels).' },
    { kind: 'Concept', q: 'Why does an LSM tree need tombstones at all?', options: ['To lock rows', 'SSTables are immutable, so older copies of the key still exist in other files and must be shadowed', 'For replication only', 'To make bloom filters work'], answer: 1, explain: 'Older copies of the key stay in older files. Without a tombstone, a read would find the older value and bring the deleted key back.' },
    { kind: 'Numbers', q: 'Leveled compaction, fan-out 10, 4 levels below L0. Roughly what write amplification should you expect?', options: ['~1×', '~4×', '~10–40×', '~1000×'], answer: 2, explain: 'In the worst case, each byte is rewritten ~fan-out times at each level it passes through. 10 × a few levels gives tens. Measured RocksDB numbers are often 10–30×.' },
    { kind: 'Trade-off', q: 'Which workload most strongly favors a B-tree engine over an LSM engine?', options: ['Append-only event ingestion', 'Read-heavy point and range lookups with moderate updates', 'Time-series with TTL', 'High-volume counters'], answer: 1, explain: 'A B-tree gives one predictable path per lookup, and range scans walk linked leaf pages cheaply. The cost is random-write I/O on updates.' },
    { kind: 'Concept', q: 'In Cassandra, why must tombstones survive for <code>gc_grace_seconds</code>?', options: ['To speed up reads', 'So a replica that missed the delete receives it through repair first. Otherwise the deleted data could reappear.', 'Because SSTables are fixed size', 'For bloom filters'], answer: 1, explain: 'If a replica missed the delete and the tombstone is purged before repair reaches it, its old value comes back (“resurrects”) on the next repair or read. Run repair more often than <code>gc_grace_seconds</code>.' }
  ],
  interview: [
    { q: 'Explain the LSM write path.', a: '<ul><li>Append the write to the WAL (commit log) for durability.</li><li>Insert it into the memtable, which is sorted and in memory.</li><li>Acknowledge the write.</li></ul><p>A full memtable becomes read-only and is flushed as an SSTable with its own sparse index and bloom filter. Background compaction merges SSTables, keeps the newest version per key and drops old-enough tombstones.</p>', lvl: 'core' },
    { q: 'Define read, write and space amplification.', a: '<ul><li><b>Write amplification</b>: bytes written to storage ÷ bytes the user wrote (compaction inflates it).</li><li><b>Read amplification</b>: I/Os (or files checked) per logical read.</li><li><b>Space amplification</b>: bytes on disk ÷ live data size (stale versions, tombstones, merge headroom).</li></ul><p>The RUM conjecture (Read, Update, Memory): you can optimize two at the expense of the third.</p>', lvl: 'core' },
    { q: 'Size-tiered vs leveled compaction?', a: '<ul><li><b>Size-tiered</b>: merge N SSTables of similar size into one bigger file. Write amplification is low. But a key may sit in many files (read amplification), and merges need temporary space (space amplification up to ~2×).</li><li><b>Leveled</b>: each level holds non-overlapping SSTables and is ~10× bigger than the one above. At most one file per level holds a given key. Read and space amplification are low (~1.1× space). Write amplification is high.</li><li>Cassandra also has TWCS for time windows. Cassandra 5.0+ adds the Unified Compaction Strategy (UCS), which you can tune anywhere between the two.</li></ul>', lvl: 'deep' },
    { q: 'How do bloom filters work and what do they cost?', a: '<p>A bloom filter is an m-bit array plus k hash functions. Adding a key sets k bits. A lookup checks those k bits: any zero means the key is definitely absent. With ~10 bits per key and the best k, the false-positive rate is ~1%. They cost memory (bits per key × keys) and do not help range scans.</p>', lvl: 'core' },
    { q: 'Why are LSM writes fast and B-tree writes slower?', a: '<p>LSM writes are sequential: a log append plus a sorted flush, with many keys per I/O. A B-tree update changes a random leaf page: with a cold cache, a random read now, a random write later, sometimes a page split. The B-tree pays at write time. The LSM tree pays later, during compaction and at read time.</p>', lvl: 'core' },
    { q: 'What is a tombstone and what problems do they cause?', a: '<p>A deletion marker, written because old files cannot be edited. Problems:</p><ul><li>Reads must skip over them, which slows partitions with many deletes. Cassandra enforces per-query tombstone thresholds.</li><li>They use disk until compaction purges them.</li><li>Purging them too early, before repair, brings deleted data back.</li></ul>', fu: 'How do you design a Cassandra table to avoid tombstone-heavy reads? (Time-bucketed partitions, TTL with TWCS, and no “queue” tables.)', lvl: 'deep' },
    { q: 'Which databases use which structure?', a: '<ul><li><b>B-tree family</b>: Postgres (heap + B-tree indexes), MySQL InnoDB (clustered B+tree), Oracle, SQL Server, SQLite.</li><li><b>LSM</b>: RocksDB and systems built on it (MyRocks, TiKV, Kafka Streams state stores), LevelDB, Cassandra, ScyllaDB, HBase, Bigtable.</li><li>CockroachDB switched from RocksDB to Pebble, an LSM engine written in Go, in v20.2.</li></ul>', lvl: 'core' },
    { q: 'How does a range scan work on an LSM tree?', a: '<p>The store opens an iterator on the memtable and each overlapping SSTable, then merges them in key order (a k-way merge). It keeps the newest version per key and hides tombstones. Leveled compaction limits this to about one file per level.</p>', lvl: 'deep' },
    { q: 'What is a write stall?', a: '<p>A write stall is back-pressure when compaction falls behind. Too many L0 files, or too many pending compaction bytes, make RocksDB slow down or stop writes. It shows that sustained write throughput is bounded by disk bandwidth ÷ write amplification.</p>', lvl: 'deep' },
    { q: 'When would you pick Postgres over an LSM store, and vice versa?', a: '<ul><li><b>Postgres</b>: transactional workloads, joins, secondary indexes, read-mostly or balanced load, rich queries.</li><li><b>LSM store</b>: very high sustained write rates, time-series or event data with TTLs, and large datasets on SSD where compressed immutable files save space. Query patterns should be known up front.</li></ul>', lvl: 'core' }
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
// spring.kafka.streams.properties.rocksdb.config.setter: com.acme.BoundedRocksDb`, note: 'Kafka Streams keeps local state in RocksDB. These settings trade memory and write amplification for lower read latency.' },
    { title: 'Spring Data Cassandra: TTL instead of deletes', lang: 'java', code: `@Table("sensor_reading")
public class Reading {
  @PrimaryKeyColumn(name = "sensor_day", type = PARTITIONED) String sensorDay; // sensor#2026-12-02
  @PrimaryKeyColumn(name = "ts", type = CLUSTERED, ordering = DESCENDING) Instant ts;
  double value;
}

cassandraTemplate.insert(reading, InsertOptions.builder().ttl(Duration.ofDays(30)).build());
// Table: compaction = TimeWindowCompactionStrategy, 1-day windows.
// Whole expired SSTables are dropped, no tombstone scans.`, note: 'Time-bucketed partitions, TTLs and TWCS together avoid tombstone-heavy reads.' }
  ]
});
