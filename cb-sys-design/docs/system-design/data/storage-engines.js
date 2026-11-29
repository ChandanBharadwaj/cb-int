SD.register({
  slug: 'storage-engines',
  domain: 9,
  title: 'Storage Engines: B-Tree vs LSM-Tree',
  examples: 'Postgres, InnoDB, RocksDB, Cassandra',
  tagline: 'Two ways to keep sorted data on disk. A <b>B-tree updates pages in place</b> and reads fast. An <b>LSM-tree only appends and merges later</b>, so it writes fast.',
  tldr: {
    problem: 'A database must find any key quickly and survive a crash, on a disk where sequential writes are cheap and scattered small writes are expensive.',
    idea: '<b>B-tree</b>: a sorted tree of fixed-size pages, changed in place, protected by a write-ahead log. <b>LSM-tree</b>: buffer writes in memory, flush them as immutable sorted files, and <b>compact</b> those files in the background.',
    insight: 'You cannot minimise <b>read, write and space amplification</b> all at once. A B-tree pays on writes. Levelled LSM pays on compaction writes. Size-tiered LSM pays on reads and space. "SQL vs NoSQL" is mostly this choice wearing a different label.',
    numbers: [
      { v: '8 KB', l: 'default Postgres page size (Postgres docs)' },
      { v: '×10', l: 'default size ratio between LSM levels (RocksDB)' },
      { v: '~50%', l: 'storage saved moving InnoDB → MyRocks (Facebook, 2017)' }
    ]
  },

  intro: {
    what: 'A storage engine is the part of a database that puts data on disk and finds it again. The SQL layer above it decides <i>what</i> to read and write. The engine decides <b>how the bytes are arranged</b>, and that arrangement makes the database good at reads, at writes, or at saving space.',
    analogy: {
      icon: '🗂️',
      title: 'A filing cabinet versus an inbox tray',
      text: 'A B-tree is a filing cabinet with labelled drawers. To change a record you walk to the right drawer and edit the sheet in place: finding is quick, every change is a walk. An LSM-tree is an inbox tray. New notes go on top, instantly. When the tray is full you sort it into a binder, and now and then you merge binders into bigger ones. Writing is quick, but a search may have to look in several binders. In both cases a small notebook (the log) records each change first, so nothing is lost if the power fails.'
    },
    problem: 'Imagine a table with a billion rows that gets ten thousand small updates per second, spread randomly across keys. Memory holds only a fraction of it. <b>Do you pay the disk cost when you write, or when you read?</b> Every engine picks a point on that line.',
    story: [
      {
        stage: 'naive',
        title: 'Append every write to one file',
        text: 'The simplest engine is a <b>log</b>: add each <code>key = value</code> to the end of a file. Writes are as fast as a disk can go, because appending is sequential. Reading means scanning the file for the last value of the key.',
        scene: {
          nodes: [
            { id: 'app', label: 'Database', sub: 'put / get', kind: 'service', at: [210, 0] },
            { id: 'log', label: 'Log file', sub: 'append only', kind: 'queue', at: [210, 120] }
          ],
          edges: [{ from: 'app', to: 'log', bidi: true }],
          flow: ['app>log'],
          badges: { log: ['fast writes', 'ok'] }
        }
      },
      {
        stage: 'breaks',
        title: 'Reads scan everything and the file never shrinks',
        text: 'A lookup reads the <b>whole file</b>, which gets slower every day. Old versions of a key are never removed, so the disk fills up. Sorting the file would fix reads, but then every insert in the middle means rewriting it.',
        scene: {
          nodes: [
            { id: 'app', label: 'Database', sub: 'get(key)', kind: 'service', at: [210, 0] },
            { id: 'log', label: 'Log file', sub: '500 GB, unsorted', kind: 'queue', at: [210, 120] }
          ],
          edges: [{ from: 'app', to: 'log', bidi: true }],
          flow: ['app>log', 'log>app'],
          err: ['log'],
          badges: { log: ['full scan', 'err'], app: ['seconds per read', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Keep the log, add a sorted structure',
        text: 'Both real designs keep a small log for crash safety. A <b>B-tree</b> keeps sorted <b>pages</b> and edits the right page in place. An <b>LSM-tree</b> sorts recent writes in memory, writes them out as sorted files, and <b>merges</b> files in the background.',
        scene: {
          nodes: [
            { id: 'app', label: 'Database', sub: 'put / get', kind: 'service', at: [210, 0] },
            { id: 'log', label: 'Write-ahead log', sub: 'crash safety', kind: 'queue', at: [210, 110] },
            { id: 'bt', label: 'B-tree pages', sub: 'edit in place', kind: 'store', at: [70, 220] },
            { id: 'mem', label: 'Memtable', sub: 'sorted, in RAM', kind: 'cache', at: [210, 220] },
            { id: 'sst', label: 'Sorted files', sub: 'merged later', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'app', to: 'log' }, { from: 'log', to: 'bt', dashed: true }, { from: 'log', to: 'mem', dashed: true }, { from: 'mem', to: 'sst' }],
          flow: ['app>log', ['log>bt', 'log>mem'], 'mem>sst'],
          ok: ['bt', 'sst'],
          badges: { bt: ['fast reads', 'ok'], sst: ['fast writes', 'ok'] }
        }
      }
    ],
    usedBy: ['Postgres and MySQL InnoDB (B-tree)', 'SQLite (B-tree)', 'RocksDB and LevelDB (LSM)', 'Cassandra and ScyllaDB (LSM)', 'CockroachDB via Pebble (LSM)', 'HBase and Bigtable (LSM)'],
    whenToUse: [
      'Reach for a <b>B-tree engine</b> when reads and range scans dominate and you want steady, predictable latency',
      'Reach for an <b>LSM engine</b> when the write rate is high, the data is much bigger than memory, or disk space on flash is the main cost',
      'Use this reasoning whenever you justify a database choice, instead of saying "SQL" or "NoSQL"'
    ],
    whenNot: [
      'Do not equate SQL with B-trees: <a href="distributed-sql.html">Distributed SQL</a> systems such as CockroachDB run SQL on an LSM engine',
      'If the whole dataset fits in memory, the engine rarely decides anything. Look at replication and the data model instead (see <a href="kv-store.html">Distributed Key-Value Store</a>)',
      'For analytics that scan whole columns, neither wins. That is columnar storage, a different design'
    ],
    glossary: [
      { term: 'Page', def: 'A fixed-size block (8 KB in Postgres, 16 KB in InnoDB) that a B-tree engine reads and writes as one unit.' },
      { term: 'Write-ahead log (WAL)', def: 'An append-only file where every change is recorded before it is applied, so it can be replayed after a crash.' },
      { term: 'Memtable', def: 'The in-memory sorted buffer where an LSM-tree puts new writes.' },
      { term: 'SSTable', def: 'Sorted String Table: an immutable file of key-value pairs sorted by key.' },
      { term: 'Compaction', def: 'Merging SSTables into fewer, larger ones and dropping overwritten or deleted entries.' },
      { term: 'Bloom filter', def: 'A small bit array that can say "this key is definitely not in this file", which saves a disk read.' },
      { term: 'Tombstone', def: 'A marker written to record a delete, because an immutable file cannot be edited.' },
      { term: 'Amplification', def: 'How much more work the disk does than the user asked for: bytes written, pages read, or bytes stored.' }
    ]
  },

  requirements: {
    functional: [
      'Put, get and delete a key',
      'Range scan in key order',
      'Atomic, durable commits',
      'Recover to a consistent state after a crash',
      'Reclaim space from old versions and deletes',
      'Consistent snapshots for readers during writes'
    ],
    nonFunctional: [
      'Point reads in about one disk read when data is not cached',
      'Writes limited by sequential disk speed, not seek count',
      'Space overhead well under 2× the live data',
      'Stable tail latency during background work',
      'Checksums on every page or block',
      'Fast restart: bounded log replay'
    ],
    outOfScope: ['Replication and consensus (see Distributed Key-Value Store)', 'Query planning and SQL', 'Columnar and in-memory-only engines', 'Distributed transactions (see Distributed SQL)']
  },

  calculator: {
    inputs: [
      { id: 'wps', label: 'Writes per second', min: 100, max: 500000, value: 20000, log: true },
      { id: 'row', label: 'Bytes per row', min: 50, max: 4000, step: 50, value: 200, fmt: 'bytes' },
      { id: 'data', label: 'Dataset size', min: 1e9, max: 1e13, value: 5e11, log: true, fmt: 'bytes' },
      { id: 't', label: 'LSM size ratio between levels (T)', min: 2, max: 20, value: 10 },
      { id: 'bits', label: 'Bloom filter bits per key', min: 0, max: 20, value: 10 }
    ],
    outputs: [
      { label: 'LSM levels (64 MB memtable)', f: (v) => Math.max(1, Math.ceil(Math.log(v.data / 64e6) / Math.log(v.t))) },
      { label: 'Write amp, levelled (≈ levels × T ÷ 2)', fmt: 'raw', f: (v) => '≈ ' + Math.round(Math.max(1, Math.ceil(Math.log(v.data / 64e6) / Math.log(v.t))) * v.t / 2 + 1) + '×' },
      { label: 'Write amp, size-tiered (≈ levels)', fmt: 'raw', f: (v) => '≈ ' + (Math.max(1, Math.ceil(Math.log(v.data / 64e6) / Math.log(v.t))) + 1) + '×' },
      { label: 'Disk writes with levelled compaction', fmt: 'bytesps', f: (v) => v.wps * v.row * (Math.max(1, Math.ceil(Math.log(v.data / 64e6) / Math.log(v.t))) * v.t / 2 + 1) },
      { label: 'Bloom false-positive rate (0.6185^bits)', fmt: 'pct', f: (v) => Math.pow(0.6185, v.bits) },
      { label: 'B-tree height (8 KB pages, ~300 keys/page)', f: (v) => Math.max(1, Math.ceil(Math.log(v.data / v.row) / Math.log(300))) }
    ],
    note: 'The amplification formulas are standard <em>estimates</em>; real engines land lower with tuning. Two things to notice: a B-tree over billions of rows is only <b>4–5 levels</b> deep, and 10 Bloom bits per key already cut useless file reads to about <b>1%</b>.'
  },

  api: [
    { m: 'RPC', p: 'put(key, value)', d: 'B-tree: log, then change the leaf page in memory. LSM: log, then insert into the memtable. Neither touches data files on the commit path.' },
    { m: 'RPC', p: 'get(key)', d: 'B-tree: walk root → leaf, one page per level. LSM: memtable first, then SSTables from newest to oldest, skipping files whose Bloom filter says no.' },
    { m: 'RPC', p: 'scan(start, end)', d: 'B-tree: find the first leaf and follow sibling links. LSM: a merge iterator over the memtable and <i>every</i> overlapping file; Bloom filters do not help here.' },
    { m: 'RPC', p: 'delete(key)', d: 'B-tree: mark the entry dead on its page. LSM: write a <b>tombstone</b>; the data really disappears only when compaction reaches the oldest level.' },
    { m: 'SQL', p: 'CHECKPOINT / flush', d: 'B-tree: write all dirty pages so the log before this point can be recycled. LSM: turn the memtable into an SSTable for the same reason.' }
  ],
  dataModel: [
    { name: 'B-tree page', store: 'Fixed-size block in a data file', fields: [['page LSN + checksum', 'header', 'pk'], ['item pointers', 'offsets, sorted by key', 'idx'], ['tuples', 'key + value / row pointer'], ['free space', 'fill factor leaves room'], ['sibling link', 'next leaf, for scans']], note: 'The page LSN says how much of the WAL is already applied to this page. Recovery uses it to skip changes.' },
    { name: 'SSTable file', store: 'Immutable file, written once', fields: [['data blocks', 'sorted key-value pairs, compressed'], ['index block', 'first key of each block', 'idx'], ['filter block', 'Bloom filter over all keys', 'idx'], ['footer / properties', 'min key, max key, sequence range', 'pk']], note: 'Never edited after it is written. That makes it easy to checksum, compress, cache and copy.' },
    { name: 'WAL record', store: 'Append-only log segment', fields: [['LSN', 'position in the log', 'pk'], ['transaction id', 'who made the change'], ['payload', 'page change or key-value'], ['CRC', 'detects a torn tail']], note: 'Both engines need it. An LSM-tree without a WAL would lose the memtable on a crash.' }
  ],

  architecture: {
    title: 'Two engines side by side (B-tree on top, LSM below)',
    nodes: [
      { id: 'cli', label: 'Query layer', sub: 'SQL / KV API', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Parses and plans the query, then calls the storage engine with put, get and scan.' },
      { id: 'eng', label: 'Storage API', sub: 'put · get · scan', kind: 'service', wide: [280, 220], tall: [210, 105], tip: 'The narrow interface between the database and its engine. MySQL and MongoDB can swap engines behind it.' },
      { id: 'wal', label: 'Write-ahead log', sub: 'sequential append', kind: 'queue', wide: [470, 220], tall: [210, 210], tip: 'Every change goes here first and is flushed at commit. Used by both engines.' },
      { id: 'bp', label: 'Buffer pool', sub: 'cached pages', kind: 'cache', wide: [470, 60], tall: [70, 210], tip: 'B-tree: pages held in memory (shared_buffers in Postgres, the buffer pool in InnoDB). Changes make a page "dirty".' },
      { id: 'pg', label: 'B-tree pages', sub: 'updated in place', kind: 'store', wide: [660, 60], tall: [70, 315], tip: 'Fixed-size pages in data files. Each key lives in exactly one place.' },
      { id: 'ck', label: 'Checkpoint + vacuum', sub: 'flush · reclaim', kind: 'compute', wide: [850, 60], tall: [70, 420], tip: 'Background work of a B-tree engine: write dirty pages, recycle the log, remove dead row versions.' },
      { id: 'mem', label: 'Memtable', sub: 'sorted, in RAM', kind: 'cache', wide: [470, 380], tall: [350, 210], tip: 'LSM: a skip list or similar. When full it becomes immutable and is flushed.' },
      { id: 'l0', label: 'L0 SSTables', sub: 'fresh, overlapping', kind: 'store', wide: [660, 380], tall: [350, 315], tip: 'Each flush creates one file. Files in L0 can overlap in key range, so a read may check all of them.' },
      { id: 'bf', label: 'Filters + cache', sub: 'Bloom · block cache', kind: 'cache', wide: [660, 220], tall: [210, 315], tip: 'A Bloom filter per file answers "definitely not here". The block cache holds recently read blocks.' },
      { id: 'cp', label: 'Compaction', sub: 'merge sorted files', kind: 'compute', wide: [850, 220], tall: [210, 420], tip: 'Merges files, keeps the newest version of each key, and drops tombstones at the bottom. This is where LSM pays for its cheap writes.' },
      { id: 'ln', label: 'L1 … Ln', sub: 'sorted, non-overlapping', kind: 'store', wide: [850, 380], tall: [350, 420], tip: 'With levelled compaction each deeper level is about 10× larger and holds one sorted run, so a read checks at most one file per level.' }
    ],
    edges: [
      { from: 'cli', to: 'eng' },
      { from: 'eng', to: 'wal' },
      { from: 'eng', to: 'bp' },
      { from: 'bp', to: 'pg', bidi: true },
      { from: 'ck', to: 'pg' },
      { from: 'eng', to: 'mem' },
      { from: 'mem', to: 'l0', label: 'flush' },
      { from: 'mem', to: 'bf', dashed: true },
      { from: 'bf', to: 'l0', dashed: true },
      { from: 'l0', to: 'cp' },
      { from: 'cp', to: 'ln' }
    ]
  },

  scenarios: [
    {
      id: 'btw', title: 'B-tree: update a row', tone: 'info',
      steps: [
        { text: 'The engine walks the tree in the buffer pool: root, inner page, leaf. Upper levels are almost always cached.', flow: ['cli>eng', 'eng>bp'], hidden: ['mem', 'l0', 'bf', 'cp', 'ln'], badges: { bp: '3 levels' } },
        { text: 'If the leaf is not in memory it is read from disk: <b>one random read</b>. The change is applied to the page in memory, which is now <b>dirty</b>.', flow: ['bp>pg', 'pg>bp'], hidden: ['mem', 'l0', 'bf', 'cp', 'ln'], badges: { bp: ['dirty page', 'warn'] } },
        { text: 'A <b>WAL record</b> describing the change is appended and flushed. That flush is the commit. The data file has not been touched yet.', flow: ['eng>wal'], hidden: ['mem', 'l0', 'bf', 'cp', 'ln'], ok: ['wal'], badges: { wal: ['fsync = durable', 'ok'] }, tone: 'ok' },
        { text: 'Later a <b>checkpoint</b> writes the whole dirty page back to its place. A 100-byte change can cost an 8 KB page write: that is B-tree write amplification.', flow: ['bp>pg'], hidden: ['mem', 'l0', 'bf', 'cp', 'ln'], nodes: ['ck'], badges: { pg: '8 KB written' } },
        { text: 'If the leaf was full, it <b>splits</b> into two half-full pages and the parent gets a new entry. Splits are why B-tree pages sit around two-thirds full on average.', nodes: ['pg', 'bp'], hidden: ['mem', 'l0', 'bf', 'cp', 'ln'], warn: ['pg'], badges: { pg: ['page split', 'warn'] }, tone: 'warn' }
      ]
    },
    {
      id: 'lsmw', title: 'LSM: write, flush, compact', tone: 'ok',
      steps: [
        { text: 'Append to the WAL, insert into the memtable, done. <b>No data file is read or modified</b>, so a write costs the same whether the key is new or old.', flow: ['cli>eng', ['eng>wal', 'eng>mem']], hidden: ['bp', 'pg', 'ck'], ok: ['mem'], tone: 'ok' },
        { text: 'The memtable fills up. It is frozen and written out as one <b>sorted, immutable SSTable</b> in level 0. This is a single sequential write. The matching WAL can now be deleted.', flow: ['mem>l0'], hidden: ['bp', 'pg', 'ck'], badges: { l0: '+1 file' } },
        { text: 'Too many L0 files slow reads, so <b>compaction</b> merge-sorts them with the overlapping files of L1 and writes new files. Old versions of a key are dropped.', flow: ['l0>cp', 'cp>ln'], hidden: ['bp', 'pg', 'ck'], badges: { cp: 'merge sort' } },
        { text: 'When L1 exceeds its size target, some of it is merged into L2, and so on. Each byte is rewritten about once per level or more. That is LSM <b>write amplification</b>, paid in the background.', flow: ['cp>ln'], hidden: ['bp', 'pg', 'ck'], warn: ['cp'], badges: { ln: 'L1 → L2 → L3' } }
      ]
    },
    {
      id: 'read', title: 'Point read on each engine', tone: 'info',
      steps: [
        { text: '<b>B-tree</b>: one path from root to leaf. With upper levels cached this is 0 or 1 disk reads, every time. Each key has one home.', flow: ['cli>eng', 'eng>bp', 'bp>pg'], ok: ['pg'], hidden: ['mem', 'l0', 'bf', 'cp', 'ln'], badges: { pg: ['≤ 1 read', 'ok'] }, tone: 'ok' },
        { text: '<b>LSM</b>: the newest data wins, so look in the memtable first.', flow: ['cli>eng', 'eng>mem'], hidden: ['bp', 'pg', 'ck'], badges: { mem: 'miss' } },
        { text: 'Then check files from newest to oldest. For each candidate the <b>Bloom filter</b> is asked first. "Definitely not here" skips the file without touching the disk.', flow: ['mem>bf'], hidden: ['bp', 'pg', 'ck'], badges: { bf: '4 files skipped' } },
        { text: 'One filter says "maybe". The engine reads that file\'s index and one data block. With filters, a hit usually costs about <b>one read</b>; a false positive costs an extra wasted one.', flow: ['bf>l0', 'l0>ln'], hidden: ['bp', 'pg', 'ck'], ok: ['ln'], badges: { ln: ['found in L2', 'ok'] }, tone: 'ok' },
        { text: 'A <b>range scan</b> gets no help from Bloom filters. It must merge the memtable, every L0 file and one run per level. This is where B-trees stay ahead.', flow: [['mem>l0', 'l0>ln']], hidden: ['bp', 'pg', 'ck'], warn: ['l0', 'ln'], badges: { l0: ['merge all runs', 'warn'] }, tone: 'warn' }
      ]
    },
    {
      id: 'stall', title: 'Write burst: compaction falls behind', tone: 'warn',
      steps: [
        { text: 'A bulk load writes much faster than usual. Memtables flush one after another and L0 files pile up.', flow: ['cli>eng', 'eng>mem', 'mem>l0'], hidden: ['bp', 'pg', 'ck'], warn: ['l0'], badges: { l0: ['20 files', 'warn'] }, tone: 'warn' },
        { text: 'Compaction cannot merge as fast as files arrive. Reads now check many overlapping files, and disk usage climbs because old versions are not being dropped.', flow: ['l0>cp'], hidden: ['bp', 'pg', 'ck'], err: ['cp'], badges: { cp: ['compaction debt', 'err'] }, tone: 'err' },
        { text: 'The engine protects itself: it <b>slows writes</b>, then <b>stops them</b>, until the backlog shrinks. Clients see latency spikes. RocksDB calls this a write stall.', nodes: ['eng', 'mem'], hidden: ['bp', 'pg', 'ck'], err: ['eng'], badges: { eng: ['write stall', 'err'] }, tone: 'err' },
        { text: 'Fixes: rate-limit bulk loads, give compaction more threads and I/O, use a bigger memtable, or switch that table to size-tiered or time-window compaction, which rewrites less.', nodes: ['cp', 'ln'], hidden: ['bp', 'pg', 'ck'], ok: ['cp'], tone: 'ok' }
      ]
    },
    {
      id: 'crash', title: 'Crash in the middle of a write', tone: 'err',
      steps: [
        { text: 'Power fails. Everything in memory is gone: dirty B-tree pages in the buffer pool, and the LSM memtable.', nodes: ['bp', 'mem'], err: ['bp', 'mem'], badges: { bp: ['lost', 'err'], mem: ['lost', 'err'] }, tone: 'err' },
        { text: 'On restart both engines <b>replay the WAL</b> from the last checkpoint or flush. The B-tree re-applies page changes; the LSM rebuilds its memtable.', flow: [['wal>bp', 'wal>mem']], ok: ['wal'], badges: { wal: 'replay' } },
        { text: 'A B-tree has an extra danger: a <b>torn page</b>, half old and half new. Postgres logs a full copy of a page on its first change after a checkpoint; InnoDB writes pages to a doublewrite area first.', nodes: ['pg', 'wal'], warn: ['pg'], badges: { pg: ['torn 8 KB page', 'warn'] }, tone: 'warn' },
        { text: 'SSTables are never modified, so they cannot be torn. A half-written new file is simply deleted, because the manifest never recorded it.', nodes: ['l0', 'ln'], ok: ['l0', 'ln'], tone: 'ok' },
        { text: 'Recovery time depends on how much log must be replayed. That is why checkpoints and memtable flushes are also there to <b>bound restart time</b>.', nodes: ['wal', 'ck'], ok: ['wal'], tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Pick an engine and a workload. The diagram shows only the parts that engine uses. Numbers are illustrative and follow the usual textbook estimates.',
    controls: [
      { id: 'engine', label: 'Engine', type: 'seg', value: 'btree', options: [
        { v: 'btree', l: 'B-tree' }, { v: 'level', l: 'LSM levelled' }, { v: 'tier', l: 'LSM size-tiered' }] },
      { id: 'wf', label: 'Share of operations that are writes', type: 'range', min: 5, max: 95, step: 5, value: 30, unit: '%' },
      { id: 'ratio', label: 'Data size ÷ memory', type: 'range', min: 1, max: 100, step: 1, value: 20, unit: '×' },
      { id: 'pat', label: 'Write pattern', type: 'seg', value: 'rand', options: [
        { v: 'rand', l: 'Random keys' }, { v: 'app', l: 'Time-ordered appends' }] }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      const bt = s.engine === 'btree', lv = s.engine === 'level', app = s.pat === 'app';
      const levels = Math.max(2, Math.round(2 + Math.log10(s.ratio)));
      const wa = app ? (bt ? 3 : 3) : bt ? Math.round(2 + Math.min(30, 3 * Math.sqrt(s.ratio))) : lv ? 2 + 5 * levels : 2 + levels;
      const runs = bt ? 1 : lv ? levels + 2 : levels * 4;
      const readTxt = bt ? (s.ratio <= 1 ? '0 disk reads, all cached' : '≤ 1–2 page reads, always') : lv ? '≈ 1 read + ' + runs + ' filter checks' : '≈ 1–2 reads + ' + runs + ' filter checks';
      const readS = bt ? 0.95 : lv ? 0.75 : 0.5;
      const scanTxt = bt ? 'follow leaf links' : 'merge ' + runs + ' sorted runs';
      const scanS = bt ? 0.95 : lv ? 0.6 : 0.3;
      const space = bt ? (app ? 1.15 : 1.45) : lv ? 1.11 : 2.0;
      const wThr = bt ? (app ? 0.8 : c01(1 - s.ratio / 60)) : lv ? (app ? 0.95 : 0.75) : 0.95;
      const wHeavy = s.wf >= 60, rHeavy = s.wf <= 25;
      const stab = bt ? ['steady; checkpoint and vacuum bumps', 0.85] : lv ? (wHeavy && !app ? ['compaction debt possible under bursts', 0.5] : ['steady background compaction', 0.7]) : ['large merges, needs ~2× disk headroom', 0.4];
      const fit = c01((1 - s.wf / 100) * (0.55 * readS + 0.45 * scanS) + (s.wf / 100) * (0.7 * wThr + 0.3 * c01(1 - wa / 35)));
      const metrics = [
        { k: 'Write amplification', v: '≈ ' + wa + '×', s: c01(1 - wa / 35), hint: bt ? 'whole page per small change' : app ? 'files moved, not rewritten' : lv ? levels + ' levels × ~5 rewrites' : levels + ' tiers, one rewrite each' },
        { k: 'Point read (uncached)', v: readTxt, s: readS },
        { k: 'Range scan', v: scanTxt, s: scanS },
        { k: 'Space amplification', v: '≈ ' + space.toFixed(2) + '×', s: c01(1.2 - (space - 1)), hint: bt ? 'half-empty pages, dead rows' : lv ? '~90% of data in last level' : 'duplicates until merged' },
        { k: 'Write throughput', v: wThr > 0.85 ? 'sequential I/O only' : wThr > 0.55 ? 'good' : wThr > 0.3 ? 'limited by random page I/O' : 'poor: every write misses cache', s: wThr },
        { k: 'Latency stability', v: stab[0], s: stab[1] },
        { k: 'Fit for this workload', v: Math.round(fit * 100) + ' / 100', s: fit, hint: s.wf + '% writes' }
      ];
      const notes = [];
      if (bt && !app && s.ratio > 10) notes.push('Random keys on a tree much bigger than memory: each write first <b>reads</b> a leaf from disk, then dirties a whole page. This is the workload LSM-trees were invented for.');
      if (bt && app) notes.push('Time-ordered inserts always hit the <b>right-most leaf</b>, which stays cached. A B-tree handles this well (watch for contention on that one page).');
      if (bt) notes.push('In Postgres an UPDATE writes a new row version. If no indexed column changed and the page has room it is a <b>HOT update</b> and indexes are not touched; otherwise every index gets a new entry.');
      if (lv) notes.push('Levelled compaction keeps one sorted run per level, so reads and space are good. The price is rewriting data about <b>T ÷ 2 times per level</b>.');
      if (s.engine === 'tier') notes.push('Size-tiered compaction merges files of similar size. Fewest rewrites, but several overlapping runs per tier, and a big merge needs free space for its whole output.');
      if (!bt && app) notes.push('Non-overlapping, time-ordered files can be <b>moved</b> to the next level without rewriting, and whole expired files can be dropped (time-window compaction).');
      if (!bt && s.wf < 60) notes.push('Bloom filters only help <b>point</b> lookups. Scans and "does any key with this prefix exist" still touch every run.');
      let verdict;
      if (bt && wHeavy && !app && s.ratio > 10) verdict = '⚠ <b>B-tree under random write pressure.</b> It works, but the disk does far more writing than the application asked for. An LSM engine fits this better.';
      else if (s.engine === 'tier' && rHeavy) verdict = '⚠ <b>Size-tiered on a read-heavy workload.</b> Too many runs to check. Use levelled compaction or a B-tree.';
      else if (bt && rHeavy) verdict = '✅ <b>Classic OLTP fit.</b> Predictable reads, cheap range scans, one home per key.';
      else if (lv && !rHeavy) verdict = '✅ <b>Levelled LSM is the balanced choice</b> for write-heavy data that is still read by key: bounded read cost, low space overhead.';
      else if (s.engine === 'tier' && (wHeavy || app)) verdict = '✅ <b>Size-tiered suits ingest-heavy data</b> (logs, events, time series) where writes dominate and disk headroom is available.';
      else if (lv && rHeavy) verdict = '👍 <b>Works, but you pay compaction for writes you barely have.</b> A B-tree would give steadier reads and scans.';
      else verdict = '👍 Workable. Check which amplification you are paying for.';
      return {
        metrics, verdict, notes,
        labels: { cp: { label: 'Compaction', sub: lv ? 'levelled · T = 10' : 'size-tiered' }, ln: lv ? { label: 'L1 … L' + levels, sub: 'one sorted run each' } : { label: 'Tiers 1 … ' + levels, sub: 'overlapping runs' }, l0: lv ? { label: 'L0 SSTables', sub: 'fresh, overlapping' } : { label: 'Tier 0', sub: 'fresh flushes' } },
        hide: bt ? ['mem', 'l0', 'bf', 'cp', 'ln'] : ['bp', 'pg', 'ck'],
        flow: bt ? ['cli>eng', 'eng>wal', 'eng>bp', 'bp>pg'] : ['cli>eng', ['eng>wal', 'eng>mem'], 'mem>l0', 'l0>cp', 'cp>ln'],
        warn: [].concat(bt && wa > 15 ? ['pg'] : [], !bt && stab[1] <= 0.5 ? ['cp'] : []),
        ok: fit > 0.75 ? [bt ? 'pg' : 'ln'] : [],
        badges: bt ? { pg: ['WA ≈ ' + wa + '×', wa > 15 ? 'warn' : 'info'] } : { cp: ['WA ≈ ' + wa + '×', wa > 15 ? 'warn' : 'info'], bf: [runs + ' runs', runs > 8 ? 'warn' : 'info'] }
      };
    }
  },

  widget: {
    title: 'A working LSM-tree',
    caption: 'A real, tiny LSM-tree over keys 0–99. The memtable holds 4 keys. Each bar is an SSTable drawn across the key range it covers. <b>Put</b> keys and watch flushes and compactions, switch between <b>levelled</b> and <b>size-tiered</b>, and <b>get</b> a key to see which files the Bloom filters let you skip.'
  },

  realWorld: {
    intro: 'The LSM idea is from the 1990s; flash storage and write-heavy services made it mainstream. The B-tree has not gone away, and several teams have published what moving between the two actually changed.',
    timeline: [
      { when: '1996', who: 'O\'Neil, Cheng, Gawlick, O\'Neil', title: 'The LSM-tree paper', text: 'Describes a structure for files with a <b>high rate of inserts</b>: a small in-memory component (C0) and a larger on-disk one (C1), with a <b>rolling merge</b> that moves entries from memory to disk in sequential batches.', src: 0 },
      { when: '2015', who: 'RocksDB', title: 'Level targets that grow by a fixed multiplier', text: 'RocksDB\'s levelled compaction gives each level a target size that grows by the same multiplier, for example 1 GB, 10 GB, 100 GB with a multiplier of 10. Dynamic level sizing derives the targets from the size of the last level to keep space overhead low.', src: 1 },
      { when: '2016', who: 'Uber', title: 'B-tree details that hurt: Postgres to MySQL', text: 'Uber wrote that in Postgres (9.2 at the time) indexes point at the physical row location, so an update that creates a new row version had to update <b>all</b> indexes, and that this write amplification also flowed into replication. InnoDB\'s secondary indexes point at the primary key instead. Postgres developers published rebuttals, and HOT updates reduce the effect.', src: 2 },
      { when: '2016–17', who: 'Facebook', title: 'MyRocks: an LSM engine under MySQL', text: 'Facebook built MyRocks (RocksDB as a MySQL engine) because InnoDB used too much space and wrote too much on flash. After migrating the social-graph database tier in 2017 they reported <b>cutting storage usage in half</b>, while keeping SQL and replication.', src: 3 },
      { when: '2017', who: 'Facebook (CIDR paper)', title: 'You cannot win all three', text: 'The RocksDB space-optimisation paper states the trade-off directly: it is not possible to reduce space, read and write amplification at the same time, so the engine is tuned for space first on flash.', src: 4 },
      { when: '2020', who: 'Cockroach Labs', title: 'Pebble: an LSM written for a SQL database', text: 'CockroachDB replaced RocksDB with Pebble, a RocksDB-inspired engine in Go that implements only what CockroachDB needs. It became the default in v20.2. A distributed <b>SQL</b> database running on an <b>LSM</b> engine.', src: 5 },
      { when: '2023', who: 'Discord', title: 'When compaction and the runtime fight you', text: 'Discord described its Cassandra message cluster growing to 177 nodes with unpredictable latency, including falling behind on compactions, and moving to ScyllaDB, where the cluster shrank to 72 nodes. Same LSM design, different implementation.', src: 6 }
    ],
    lessons: [
      'Choose by <b>workload shape</b> (write rate, read pattern, data vs memory), not by the SQL or NoSQL label.',
      'LSM does not remove write cost. It moves it to <b>background compaction</b>, which needs spare I/O and monitoring.',
      'B-tree costs hide in <b>secondary indexes, page splits and dead row versions</b>.',
      'On flash, space amplification is money. LSM with compression often wins there.',
      'Measure all three amplifications on your own data before migrating.'
    ],
    sources: [
      { title: 'The log-structured merge-tree (LSM-tree)', url: 'https://link.springer.com/article/10.1007/s002360050048', pub: 'Acta Informatica 33, 1996' },
      { title: 'Dynamic Level Size for Level-Based Compaction', url: 'https://rocksdb.org/blog/2015/07/23/dynamic-level.html', pub: 'RocksDB blog, 2015' },
      { title: 'Why Uber Engineering Switched from Postgres to MySQL', url: 'https://www.uber.com/blog/postgres-to-mysql-migration/', pub: 'Uber Engineering, 2016' },
      { title: 'Migrating a database from InnoDB to MyRocks', url: 'https://engineering.fb.com/2017/09/25/core-data/migrating-a-database-from-innodb-to-myrocks/', pub: 'Engineering at Meta, 2017' },
      { title: 'Optimizing Space Amplification in RocksDB', url: 'https://cidrdb.org/cidr2017/papers/p82-dong-cidr17.pdf', pub: 'CIDR 2017' },
      { title: 'Introducing Pebble: A RocksDB-inspired key-value store written in Go', url: 'https://www.cockroachlabs.com/blog/pebble-rocksdb-kv-store/', pub: 'Cockroach Labs, 2020' },
      { title: 'How Discord Stores Trillions of Messages', url: 'https://discord.com/blog/how-discord-stores-trillions-of-messages', pub: 'Discord, 2023' },
      { title: 'MyRocks: A space- and write-optimized MySQL database', url: 'https://engineering.fb.com/2016/08/31/core-data/myrocks-a-space-and-write-optimized-mysql-database/', pub: 'Engineering at Meta, 2016' }
    ]
  },

  tradeoffs: {
    headers: ['Aspect', 'B-tree (Postgres, InnoDB)', 'LSM-tree (RocksDB, Cassandra)', 'Pick when…'],
    rows: [
      ['Write path', 'Log, then change a page in place. Random I/O when the page is not cached', 'Log, then memory. Disk writes are sequential and batched', 'LSM for sustained high write rates on data larger than memory'],
      ['Point read', 'One root-to-leaf path. Very predictable', 'Memtable plus several files; Bloom filters skip most', 'B-tree when tail latency of reads matters most'],
      ['Range scan', 'Follow linked leaves', 'Merge every overlapping run', 'B-tree for scan-heavy queries'],
      ['Space', 'Partly empty pages and dead versions; compresses less well', 'Compact and compresses well; <i>size-tiered</i> needs spare disk for merges', 'LSM (levelled) when storage cost dominates'],
      ['Background work', 'Checkpoints, vacuum or purge', 'Compaction, which competes with foreground I/O', 'B-tree for the calmest operations; LSM if you can monitor compaction'],
      ['Deletes', 'Mark dead, reclaim later', 'Tombstones that linger until compaction reaches the bottom', 'Avoid queue-like delete-heavy tables on LSM'],
      ['Levelled vs size-tiered', '<b>Levelled</b>: one run per level, low read and space cost, most rewriting', '<b>Size-tiered</b>: least rewriting, more runs to read, more space', 'Levelled for read-mostly tables; tiered or time-window for ingest']
    ]
  },
  failures: [
    { f: 'Compaction falls behind (LSM)', detect: 'Pending compaction bytes, L0 file count, write-stall counters', fix: 'Throttle bulk writes, add compaction threads and I/O budget, bigger memtables, or a cheaper compaction strategy for that table.' },
    { f: 'Tombstone pile-up (LSM)', detect: 'Slow scans, "tombstones scanned" warnings', fix: 'Do not model queues as delete-heavy tables; use TTL with time-window compaction so whole files expire.' },
    { f: 'Table and index bloat (Postgres B-tree)', detect: 'Dead tuple counts, table size growing with flat row count', fix: 'Tune autovacuum, end long transactions that hold back cleanup, lower fill factor on hot tables to enable HOT updates.' },
    { f: 'Torn page after a crash (B-tree)', detect: 'Page checksum failure', fix: 'Keep full-page writes (Postgres) or the doublewrite buffer (InnoDB) on. Restore the page from the log.' },
    { f: 'Disk full during a large merge', detect: 'Free space below the size of the largest compaction', fix: 'Keep headroom (size-tiered can need up to the size of the data being merged), or use levelled compaction.' },
    { f: 'Checkpoint or flush I/O spike', detect: 'Periodic latency spikes that line up with checkpoints', fix: 'Spread checkpoints over time, raise the WAL size limit, rate-limit background I/O.' },
    { f: 'Silent corruption of a block', detect: 'Checksum mismatch on read or scrub', fix: 'Checksums on every page and block, and repair from a replica.' }
  ],

  interview: [
    { q: 'Explain B-tree vs LSM-tree in a minute.', a: '<p>A <b>B-tree</b> keeps data in fixed-size sorted pages and <b>updates them in place</b>. A lookup follows one path from root to leaf, so reads and range scans are fast and predictable. Writes can cause random I/O and rewrite a whole page for a small change.</p><p>An <b>LSM-tree</b> never updates in place. Writes go to an in-memory <b>memtable</b>, which is flushed as immutable sorted files (<b>SSTables</b>). Background <b>compaction</b> merges them. Writes are sequential and cheap. Reads may check several files, helped by Bloom filters.</p><p>Both use a write-ahead log for durability.</p>', lvl: 'core' },
    { q: 'Why are LSM writes faster?', a: '<p>Three reasons:</p><ul><li>A write never <b>reads</b> from disk first. A B-tree must load the leaf page to change it.</li><li>All disk writes are <b>sequential</b>: the log, the flush, the compaction output.</li><li>Writes are <b>batched</b>: thousands of keys are written in one flush.</li></ul><p>The cost is not gone. It is deferred to compaction and spread over time.</p>', lvl: 'core' },
    { q: 'What are read, write and space amplification?', a: '<p><b>Write amplification</b>: bytes written to disk ÷ bytes the user wrote. <b>Read amplification</b>: disk reads (or files checked) per query. <b>Space amplification</b>: bytes on disk ÷ live data.</p><p>You can lower two at the cost of the third. B-tree: low read, higher write and space. Levelled LSM: low space and read, high write. Size-tiered LSM: low write, higher read and space. This is often called the RUM trade-off (read, update, memory).</p>', lvl: 'core' },
    { q: 'Levelled vs size-tiered compaction?', a: '<p><b>Levelled</b>: each level is one sorted run about T times bigger than the one above (T is usually 10). Merging a file from level n rewrites the overlapping files in level n+1. A read checks at most one file per level; space overhead is around 10%. Write amplification is highest.</p><p><b>Size-tiered</b>: when several files of similar size exist, merge them into one bigger file. Each byte is rewritten about once per tier, so writes are cheapest. But a key can be in several files of a tier, reads check more files, and a big merge needs lots of free disk.</p>', fu: 'What about time-series data? (Time-window compaction: group files by time bucket, never merge across buckets, drop whole expired files.)', lvl: 'core' },
    { q: 'What does a Bloom filter do in an LSM-tree, and what does it not do?', a: '<p>Each SSTable has a Bloom filter over its keys. Before reading a file the engine asks the filter. "No" is always right, so the file is skipped with no I/O. "Maybe" can be wrong: with about 10 bits per key roughly 1% of the time.</p><p>It does <b>not</b> help range scans or prefix queries (unless a prefix filter is configured), and it costs memory: 10 bits × number of keys.</p>', lvl: 'core' },
    { q: 'Why do both engines need a write-ahead log?', a: '<p>Both keep recent changes in memory: dirty pages in a buffer pool, or the memtable. A crash would lose them. Appending to a log and flushing it at commit makes the change durable with one sequential write.</p><p>The log is also what replication ships (Postgres streaming replication sends WAL), and it bounds recovery: after a checkpoint or flush, older log can be deleted.</p>', lvl: 'core' },
    { q: 'How does a delete work in an LSM-tree, and what can go wrong?', a: '<p>Files are immutable, so a delete writes a <b>tombstone</b>. Reads that see the tombstone treat the key as gone. The tombstone and the old data are physically removed only when compaction merges them at the bottom level.</p><p>Problems: scans must step over many tombstones (queue-like tables are a known anti-pattern), space is not freed quickly, and in a replicated store a tombstone removed before a lagging replica has seen it lets the deleted data <b>come back</b>. Cassandra keeps tombstones for a grace period for that reason.</p>', lvl: 'deep' },
    { q: 'What happens in Postgres when you UPDATE one column of a row?', a: '<p>Postgres does not overwrite the row. It writes a <b>new row version</b> in the heap and marks the old one dead (that is how MVCC readers keep a consistent snapshot).</p><ul><li>If no indexed column changed and the page has free space, it is a <b>HOT update</b>: no index is touched.</li><li>Otherwise every index gets a new entry pointing at the new version.</li><li><b>Vacuum</b> later removes dead versions.</li></ul><p>InnoDB instead updates the row in place in its clustered index and keeps the old version in an undo log; secondary indexes point to the primary key.</p>', lvl: 'deep' },
    { q: 'Is "SQL = B-tree, NoSQL = LSM" correct?', a: '<p>No. The query language and the engine are separate layers.</p><ul><li>SQL on LSM: MyRocks, CockroachDB (Pebble), TiDB (RocksDB), YugabyteDB.</li><li>NoSQL on B-tree: MongoDB\'s default WiredTiger engine, and DynamoDB\'s storage nodes as described in its 2022 paper.</li></ul><p>What usually goes together is the <i>workload</i>: systems built for huge write volumes and simple key access chose LSM. So argue from the workload, then name the engine.</p>', lvl: 'core' },
    { q: 'What is a write stall and how do you avoid it?', a: '<p>If writes arrive faster than compaction can merge, level-0 files and pending compaction bytes grow. Reads slow down and disk fills. The engine then <b>throttles and finally blocks writes</b> until compaction catches up.</p><p>Avoid it by leaving I/O headroom for compaction, rate-limiting bulk loads, sizing memtables and L0 triggers sensibly, and alerting on pending compaction bytes rather than waiting for latency to show it.</p>', lvl: 'deep' },
    { q: 'You are designing a chat message store with heavy writes and reads of recent messages. Which engine?', a: '<p>An <b>LSM</b> store partitioned by channel and time bucket. Writes are append-like, so files barely overlap and compaction is cheap. Recent messages are in the memtable or the newest files. Old buckets are never rewritten.</p><p>Call out the risks: deletes and edits create tombstones, and very large channels create hot partitions. If the product needs rich queries over messages, add a search index instead of scanning.</p>', fu: 'And a ledger with strict transactions and many range queries? (A B-tree engine such as Postgres.)', lvl: 'deep' },
    { q: 'Why do B-trees still dominate transactional databases?', a: '<p>Each key lives in <b>exactly one place</b>, which makes locking, unique constraints and foreign-key checks simple and cheap. Reads and scans have steady latency with no background merge competing for I/O. And decades of tuning exist for them.</p><p>Many workloads are read-heavy with data that mostly fits in memory, where the B-tree\'s write cost never becomes the bottleneck.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Spring Boot 3: an embedded RocksDB (LSM) with levelled compaction', lang: 'java',
      code: `// build.gradle: implementation 'org.rocksdb:rocksdbjni:11.8.1'
@Configuration
public class RocksConfig {
  static { RocksDB.loadLibrary(); }

  @Bean(destroyMethod = "close")
  public RocksDB rocksDb(Environment env) throws RocksDBException {
    String path = env.getRequiredProperty("app.rocks.path");
    BlockBasedTableConfig table = new BlockBasedTableConfig()
        .setFilterPolicy(new BloomFilter(10, false))     // 10 bits/key, about 1% false positives
        .setBlockCache(new LRUCache(512 * SizeUnit.MB))
        .setCacheIndexAndFilterBlocks(true);
    Options options = new Options()
        .setCreateIfMissing(true)
        .setWriteBufferSize(64 * SizeUnit.MB)            // memtable size
        .setMaxWriteBufferNumber(3)
        .setCompactionStyle(CompactionStyle.LEVEL)       // or UNIVERSAL (size-tiered)
        .setLevelCompactionDynamicLevelBytes(true)
        .setMaxBytesForLevelMultiplier(10)               // T: each level 10x the previous
        .setLevel0FileNumCompactionTrigger(4)
        .setCompressionType(CompressionType.LZ4_COMPRESSION)
        .setBottommostCompressionType(CompressionType.ZSTD_COMPRESSION)
        .setTableFormatConfig(table);
    return RocksDB.open(options, path);
  }
}

@Service
public class EventStore {
  private final RocksDB db;
  public EventStore(RocksDB db) { this.db = db; }

  public void put(String key, byte[] value) throws RocksDBException {
    db.put(key.getBytes(StandardCharsets.UTF_8), value);   // WAL + memtable only
  }
  public Optional<byte[]> get(String key) throws RocksDBException {
    return Optional.ofNullable(db.get(key.getBytes(StandardCharsets.UTF_8)));
  }
  public String compactionDebt() throws RocksDBException {  // alert on this
    return db.getProperty("rocksdb.estimate-pending-compaction-bytes");
  }
}`,
      note: 'A <code>put</code> returns after the WAL append and memtable insert; flushes and compactions run on background threads. RocksDB is also the engine inside Kafka Streams state stores and TiKV. Check the current <code>rocksdbjni</code> version before copying the dependency line.'
    },
    {
      title: 'Postgres: look inside the B-tree and measure its costs', lang: 'sql',
      code: `CREATE EXTENSION IF NOT EXISTS pageinspect;
CREATE EXTENSION IF NOT EXISTS pgstattuple;

-- Height of the tree: "level" 2 means root -> inner -> leaf (3 page reads)
SELECT level, fastroot FROM bt_metap('orders_pkey');

-- How full are the leaves? Fragmentation from page splits shows up here
SELECT tree_level, leaf_pages, avg_leaf_density, leaf_fragmentation
  FROM pgstatindex('orders_pkey');

-- Leave 15% free space per heap page so updates can stay on the same page (HOT)
ALTER TABLE orders SET (fillfactor = 85);

-- What share of updates avoided touching any index?
SELECT relname, n_tup_upd, n_tup_hot_upd,
       round(100.0 * n_tup_hot_upd / nullif(n_tup_upd, 0), 1) AS hot_pct,
       n_dead_tup
  FROM pg_stat_user_tables
 WHERE relname = 'orders';

-- WAL volume, including full-page images written after each checkpoint
SELECT wal_records, wal_fpi, pg_size_pretty(wal_bytes) AS wal_size
  FROM pg_stat_wal;`,
      note: '<code>pg_stat_wal</code> exists from Postgres 14. A high <code>wal_fpi</code> count means checkpoints are frequent and each first touch of a page logs the full 8 KB.'
    },
    {
      title: 'Cassandra: pick a compaction strategy per table', lang: 'sql',
      code: `-- Read-mostly lookups by key: levelled keeps one run per level
CREATE TABLE user_profile (
  user_id bigint PRIMARY KEY,
  name text, settings text
) WITH compaction = {'class': 'LeveledCompactionStrategy'}
  AND bloom_filter_fp_chance = 0.01;

-- Time series with TTL: files grouped by day, whole files expire
CREATE TABLE sensor_reading (
  sensor_id bigint, day date, ts timestamp, value double,
  PRIMARY KEY ((sensor_id, day), ts)
) WITH CLUSTERING ORDER BY (ts DESC)
  AND default_time_to_live = 2592000
  AND compaction = {'class': 'TimeWindowCompactionStrategy',
                    'compaction_window_unit': 'DAYS',
                    'compaction_window_size': 1};

-- Write-heavy, rarely read: size-tiered rewrites the least
ALTER TABLE audit_log
  WITH compaction = {'class': 'SizeTieredCompactionStrategy', 'min_threshold': 4};`,
      note: 'CQL shown with SQL highlighting. Cassandra 5 adds <code>UnifiedCompactionStrategy</code>, which can behave as levelled or tiered through one scaling parameter.'
    }
  ],

  related: ['kv-store', 'distributed-sql', 'relational-db-scaling', 'global-secondary-index', 'distributed-cache', 'load-balancer']
});
