(function () {
  const GB = 1024 ** 3;
  const dur = (sec) => {
    if (!isFinite(sec)) return 'never (consumer slower than writes)';
    if (sec < 90) return Math.round(sec) + ' s';
    if (sec < 5400) return Math.round(sec / 60) + ' min';
    if (sec < 172800) return (sec / 3600).toFixed(1) + ' h';
    return (sec / 86400).toFixed(1) + ' days';
  };
  const bytes = (b) => (b >= GB * 1024 ? (b / GB / 1024).toFixed(1) + ' TB' : b >= GB ? (b / GB).toFixed(1) + ' GB' : (b / 1024 ** 2).toFixed(0) + ' MB');
  // WAL bytes per captured row change: row image + record headers + index/full-page-write overhead. ~2.5x is an estimate.
  const walPerRow = (v) => v.row * 2.5;
  // Debezium JSON/Avro envelope: after image + key + source block; before image only with REPLICA IDENTITY FULL. Estimate.
  const evtBytes = (v) => v.row * 1.3 + 300;

  const D = {
    slug: 'cdc-pipelines',
    domain: 4,
    title: 'Change Data Capture & Change Data Feed',
    examples: 'Debezium, Delta CDF, outbox',
    tagline: 'Read the list of changes the database already keeps (its <b>commit log</b>) and turn every saved insert, update and delete into an ordered event. Caches, search indexes, warehouses and other services then stay in step with the database <b>without the application writing to each of them</b>.',
    tldr: {
      problem: 'Most systems keep the same data in several places: the main database (Postgres), a cache (Redis), a search index (Elasticsearch), an analytics store and other services. The simple way to keep them equal is to write to each one from application code. That is a <b>dual write</b>, and it is not atomic (not all-or-nothing): a crash or a race between two requests leaves the copies disagreeing, and nothing reports it.',
      idea: '<b>Change data capture (CDC)</b> means: the application writes only to the database, and every change is then copied out of the log the database already keeps. Postgres records each change in its <b>write-ahead log (WAL)</b> before it touches the data files. A connector such as <b>Debezium</b> reads that log through a <b>replication slot</b> (a bookmark that Postgres keeps for the reader). It first copies the rows that already exist (a <b>snapshot</b>), then sends each committed change, in order, to <b>Kafka</b> (a durable, replayable message log). Each consumer, called a <b>sink</b>, applies the changes to its own store. A <b>change data feed (CDF)</b> is the same idea for Delta Lake tables. For events you design yourself, insert them into an <b>outbox table</b> in the same transaction as the business change.',
      insight: 'CDC delivers each change <b>at least once</b> (never lost, sometimes repeated) and <b>in order per key</b> (all changes to one row arrive in sequence). So correctness depends on <b>idempotent</b> sinks: applying the same change twice gives the same result as applying it once, usually by checking a version number. Safety depends on <b>watching the slot</b>: when the connector stops reading, Postgres keeps WAL until the disk is full.',
      numbers: [
        { v: '2015', l: 'Kleppmann: "why dual writes are a bad idea" (Craft Conference talk)' },
        { v: 'PG 13', l: 'PostgreSQL (PG) version 13 adds max_slot_wal_keep_size, a limit on the WAL a slot may hold (2020)' },
        { v: '4', l: 'values of _change_type in the Delta change data feed: insert, update_preimage (row before), update_postimage (row after), delete' }
      ]
    },

    intro: {
      what: 'Most applications keep their data in one main database, for example Postgres. It is called the <b>system of record</b>: the copy everyone treats as the truth. One database is not good at everything, so teams copy the data into other stores: a <b>cache</b> such as Redis for fast reads, a <b>search index</b> such as Elasticsearch for text search, a warehouse or lakehouse for analytics. Every copy has to follow the main database, or users see different answers in different places.<br><br>The database already keeps a complete list of its changes. Before Postgres changes a data file, it appends the change to the <b>write-ahead log (WAL)</b>. The WAL is an append-only file: every insert, update and delete is in it, in the order the transactions were committed (saved for good). It exists so the database can recover after a crash and feed its replicas.<br><br><b>Change data capture (CDC)</b> reads that log and publishes it. A <b>connector</b> (the best-known one is Debezium) asks Postgres to translate the WAL into row-level changes such as "order 42: status went from NEW to PAID". This translation is called <b>logical decoding</b>. The connector sends each change as an event to <b>Kafka</b>, a message log that stores events on disk and lets many readers consume them at their own pace. Each reader that writes into another store is called a <b>sink</b>.<br><br>Three details make this safe. First, the <b>replication slot</b>: a bookmark inside Postgres that remembers how far the connector has read. A position in the WAL is called a <b>log sequence number (LSN)</b>. Postgres will not delete WAL after the bookmark, so nothing is lost if the connector is down for a while. Second, the <b>snapshot</b>: the log only holds recent changes, so the connector first copies the rows that already exist. Third, delivery is <b>at least once</b>: after a crash some events are sent again, so every sink must be <b>idempotent</b>, meaning a repeated event changes nothing.<br><br>Two relatives of CDC appear on this page. A <b>transactional outbox</b> is a table where your code inserts an event (for example <code>OrderPlaced</code>) in the same transaction as the business change, and CDC publishes it. A <b>change data feed (CDF)</b> is the same idea inside a lakehouse: a Delta Lake table records which rows changed in each table version, so later jobs process only those rows.<br><br>Why it matters: the application writes once, to one place. Every other copy is derived from the log, so the copies cannot quietly drift apart because one code path forgot an update.',
      analogy: {
        icon: '📒',
        title: 'Copying a ship\'s logbook instead of asking the crew',
        text: 'A ship keeps a logbook: every event is written down, in order, before anything else happens. To keep a second chart in sync you could ask each sailor to also tell you what they did (and some will forget), or you could copy new logbook lines every few minutes. CDC copies the logbook. One difference: the database keeps old log pages only while some reader still needs them, so a reader that stops reading makes the logbook pile up.'
      },
      problem: 'A shop changes the price of product 42 from <b>25</b> to <b>30</b>. The code saves the new price in Postgres, then writes it to Redis, then to Elasticsearch. One day the Postgres commit succeeds, the Redis write succeeds, and the call to Elasticsearch times out.<br><br><b>Result:</b> Postgres says 30, Redis says 30, search still says 25. Customers see 25 in search and are charged 30 at checkout. No error is logged that anyone looks at, and no alert fires. The copies stay different until someone edits the product again.<br><br>Retrying does not fully fix it: a second request can change the price to 28 while the retry is still on its way, and the late retry then overwrites the newer value in search. A nightly job that copies rows by their <code>updated_at</code> time is hours late and never sees deleted rows.<br><br>So the question is: <b>how do you keep every copy in step with the database without trusting every code path to update every copy?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Write to every store from the app',
          text: 'The service saves the row in Postgres, then updates the cache, then the search index: three separate writes for one change. It is easy to write and it works in the demo, so most teams start here, or with a nightly job that copies changed rows by <code>updated_at</code>. <b>This works until</b> one of the three writes fails or two requests overlap: nothing ties the three writes together.',
          scene: {
            nodes: [
              { id: 'app', label: 'Product svc', sub: 'writes 3 times', kind: 'service', at: [210, 0] },
              { id: 'db', label: 'Postgres', sub: 'price = 25', kind: 'store', at: [70, 110] },
              { id: 'c', label: 'Redis', sub: 'price = 25', kind: 'cache', at: [210, 220] },
              { id: 's', label: 'Search', sub: 'price = 25', kind: 'store', at: [350, 110] }
            ],
            edges: [{ from: 'app', to: 'db' }, { from: 'app', to: 'c' }, { from: 'app', to: 's' }],
            flow: ['app>db', 'app>c', 'app>s']
          }
        },
        {
          stage: 'breaks',
          title: 'Half the writes fail, silently',
          text: 'The database commit succeeds, the search call times out, and a retry from another request overtakes it. Postgres and Redis say 30, search says 25. <b>This is the problem:</b> the three writes are not one atomic step, so the stores <b>disagree</b> and no error tells you. A polling job has its own gaps: it misses <b>deletes</b> and any update that did not touch <code>updated_at</code>.',
          scene: {
            nodes: [
              { id: 'app', label: 'Product svc', sub: 'crashed mid-way', kind: 'service', at: [210, 0] },
              { id: 'db', label: 'Postgres', sub: 'price = 30', kind: 'store', at: [70, 110] },
              { id: 'c', label: 'Redis', sub: 'price = 30', kind: 'cache', at: [210, 220] },
              { id: 's', label: 'Search', sub: 'price = 25', kind: 'store', at: [350, 110] }
            ],
            edges: [{ from: 'app', to: 'db' }, { from: 'app', to: 'c' }, { from: 'app', to: 's', dashed: true }],
            flow: ['app>db', 'app>c', 'app>s'],
            err: ['s'], warn: ['app'],
            badges: { s: ['stale 💥', 'err'], app: ['timeout', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'One writer, the log feeds the rest',
          text: 'The service writes <b>only</b> to Postgres. A connector reads the commit log (the WAL) and publishes each change to Kafka. Cache and search consume the stream and apply each change <b>by key and version</b>, so a repeated event is harmless. <b>This is the fix because</b> there is one writer and one ordered list of changes, so every copy ends up with the same value. <b>Choose something simpler</b> (a nightly export) when you have one consumer that can be hours behind.',
          scene: {
            nodes: [
              { id: 'app', label: 'Product svc', sub: 'writes once', kind: 'service', at: [70, 0] },
              { id: 'db', label: 'Postgres', sub: 'WAL = the log', kind: 'store', at: [210, 0] },
              { id: 'k', label: 'Debezium→Kafka', sub: 'ordered per key', kind: 'queue', at: [210, 110] },
              { id: 'c', label: 'Redis', sub: 'upsert v7', kind: 'cache', at: [70, 220] },
              { id: 's', label: 'Search', sub: 'upsert v7', kind: 'store', at: [350, 220] }
            ],
            edges: [{ from: 'app', to: 'db' }, { from: 'db', to: 'k' }, { from: 'k', to: 'c' }, { from: 'k', to: 's' }],
            flow: ['app>db', 'db>k', ['k>c', 'k>s']],
            ok: ['c', 's', 'k'],
            badges: { s: ['in sync', 'ok'] }
          }
        }
      ],
      usedBy: ['Netflix (DBLog)', 'Airbnb (SpinalTap)', 'Shopify (Longboat, query-based)', 'Debezium on Kafka Connect', 'Databricks / Delta Lake change data feed', 'AWS DMS and Google Datastream'],
      whenToUse: [
        'Several read models (cache, search, analytics) must follow one <b>system of record</b>',
        'You need <b>deletes</b> and every intermediate change, not just a nightly snapshot',
        'A service must publish events <b>atomically</b> with its own write (the outbox pattern)'
      ],
      whenNot: [
        'One consumer that tolerates hours of staleness: a nightly export is simpler',
        'The other system should own the data: move ownership instead (see <a href="strangler-fig.html">Strangler Fig</a>)',
        'You need a cross-service business transaction: CDC moves facts, it does not coordinate them (see <a href="event-driven-sagas.html">Sagas</a>)'
      ],
      glossary: [
        { term: 'CDC (change data capture)', def: 'Reading every committed change from a database and publishing it as an ordered stream of events, so other systems can copy it.' },
        { term: 'Dual write', def: 'Application code writing the same change to two systems (for example the database and a search index). The two writes are not one atomic step, so one can fail without the other.' },
        { term: 'WAL (write-ahead log)', def: 'The append-only log where Postgres records every change before it changes the data files. Replicas and CDC read it.' },
        { term: 'LSN (log sequence number)', def: 'A position in the WAL. A higher LSN means a later change. CDC uses it to say "I have read up to here".' },
        { term: 'Logical decoding', def: 'Postgres turning WAL records into row-level changes (table, key, old and new values). The built-in output plug-in that does this is called pgoutput.' },
        { term: 'Replication slot', def: 'A bookmark inside Postgres that remembers how far a reader has confirmed. Postgres will not delete WAL that the reader has not confirmed yet.' },
        { term: 'Publication', def: 'The list of tables (and operations) whose changes Postgres sends to a subscriber.' },
        { term: 'Debezium / Kafka Connect', def: 'Kafka Connect is a framework that runs connectors, programs that copy data into or out of Kafka. Debezium is the open-source set of CDC connectors that run on it.' },
        { term: 'Kafka topic, partition, offset', def: 'A topic is a named stream of events. It is split into partitions; events with the same key go to the same partition and stay in order. An offset is the position of an event in a partition.' },
        { term: 'Sink', def: 'A consumer that reads change events and writes them into another store, such as a cache, a search index or a lakehouse table.' },
        { term: 'Snapshot', def: 'A consistent read of the rows that already exist, taken before streaming so the copy starts complete.' },
        { term: 'Transactional outbox', def: 'A table you insert events into in the same transaction as the business change. CDC then publishes them, so an event exists if and only if the change was committed.' },
        { term: 'At-least-once delivery', def: 'Every event arrives, and some arrive more than once (after a crash or restart). The opposite promise, exactly once, is much harder to give.' },
        { term: 'Idempotent sink', def: 'A sink that gives the same result whether it applies an event once or several times. The usual form is an upsert (insert, or update if the row exists) guarded by a version check.' },
        { term: 'Tombstone', def: 'A Kafka record with a key and a null value. It tells sinks, and Kafka log compaction (which keeps only the latest record per key), that the key was deleted.' },
        { term: 'SMT (single message transform)', def: 'A small step inside Kafka Connect that changes each event before it is written, for example the outbox router that picks the topic and key.' },
        { term: 'Schema registry', def: 'A service that stores the shape (schema) of the events in each topic and rejects a new shape that old consumers could not read.' },
        { term: 'CDF (change data feed)', def: 'A Delta Lake table feature that records which rows changed in each table version, so later jobs read only the changes.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Single writer</b>: the source database is the system of record (the copy treated as the truth); everything else is derived from it',
        '<b>Capture from the log</b>: committed changes only, in commit order, including deletes',
        '<b>Snapshot, then stream</b>: start every new copy complete, then follow the log without gaps',
        '<b>Order per key</b>: one key always lands on one Kafka partition, so its changes stay in sequence',
        '<b>Idempotent apply</b>: sinks upsert by key and check a version or LSN, so replays (events delivered again) are harmless',
        '<b>Contracts for events</b>: schemas in a registry with compatibility rules; an outbox for events other teams read'
      ],
      nonFunctional: [
        'End-to-end lag (time from commit to the change being visible in a sink) under a few seconds for 99% of changes, written <b>p99</b> (the 99th percentile), in steady state (<em>typical target</em>)',
        'Zero lost changes across connector restarts (at-least-once: the connector stores its position and the slot keeps the WAL)',
        'WAL held by the slot triggers an alert well before <code>max_slot_wal_keep_size</code> or the disk limit',
        'Catch-up after a 1-hour outage in under 1 hour (the consumer can process at least 2× the write rate, <em>rule of thumb</em>)',
        'Snapshot and backfill (copying existing rows) add bounded load on the source (in chunks, no long locks)',
        'Drift (differences) between the source and each sink is measured and repaired (row counts, checksums)'
      ],
      outOfScope: [
        '<b>Dual writes</b> from application code to the database (DB) and the message broker without an outbox',
        '<b>Polling <code>updated_at</code></b> as the only capture method when deletes matter',
        '<b>Exposing raw table changes</b> as a public interface, so every column becomes a promise to other teams',
        '<b>Abandoned replication slots</b> nobody monitors, until the disk of the primary (the main database server) fills',
        '<b>Append-only sinks</b> that assume every event arrives exactly once'
      ]
    },

    calculator: {
      intro: 'This models the two things that hurt when a CDC pipeline stops: <b>disk on the database</b> and <b>how stale the copies get</b>. Set how many rows change per second and how big a row is. Then set an <b>outage</b>: how long the connector (or a sink) is down. While the connector is down, the replication slot makes Postgres keep all new WAL, so the first two results show how much disk that takes and how long you have before the limit. After the outage the consumer must work through the backlog, so the next two results show how long that takes. Try this: lower the consumer speed until it is only a little above the write rate, and watch the catch-up time explode.',
      inputs: [
        { id: 'rate', label: 'Row changes captured per second', help: 'How many inserts, updates and deletes per second happen on the captured tables. More changes mean more WAL and more events.', min: 50, max: 200000, value: 3000, log: true, fmt: 'num' },
        { id: 'row', label: 'Average row size', help: 'Size of one row in bytes. Bigger rows make more WAL and bigger events.', min: 100, max: 20000, value: 600, unit: 'B', log: true, fmt: 'bytes' },
        { id: 'cons', label: 'Speed of the slowest consumer (rows/s)', help: 'How many changes per second the slowest sink can apply. It must be higher than the write rate or the sink never catches up. Higher is better.', min: 100, max: 400000, value: 9000, log: true, fmt: 'num' },
        { id: 'out', label: 'Length of the outage (connector or sink down)', help: 'How long the reader is stopped, for example over a night or a weekend.', min: 1, max: 1440, value: 60, unit: 'min', log: true },
        { id: 'cap', label: 'WAL limit for a slot: max_slot_wal_keep_size (or free disk)', help: 'The most WAL Postgres will keep for a stopped reader. Past this limit the slot is dropped (or, with no limit, the disk fills).', min: 5, max: 2000, value: 100, unit: 'GB', log: true },
        { id: 'ret', label: 'How long Kafka keeps events (retention)', help: 'Kafka deletes events older than this. A sink that is down longer than this loses events and must be reloaded.', min: 1, max: 30, value: 7, unit: 'days' }
      ],
      outputs: [
        { label: 'WAL the stopped slot holds during the outage', help: 'Disk space Postgres cannot free while the connector is down. Lower is better. It must stay below the limit above.', fmt: 'raw', f: (v) => bytes(v.rate * walPerRow(v) * v.out * 60) },
        { label: 'Longest connector outage before the limit is hit', help: 'How much time you have to fix a stopped connector. Higher is better. Your alerts must fire well before this.', fmt: 'raw', f: (v) => dur(v.cap * GB / (v.rate * walPerRow(v))) },
        { label: 'Catch-up time after the outage ends', help: 'Time to work through the backlog while new changes keep arriving. Lower is better. "never" means the consumer is slower than the writes.', fmt: 'raw', f: (v) => dur(v.cons > v.rate ? (v.rate * v.out * 60) / (v.cons - v.rate) : Infinity) },
        { label: 'Worst staleness (outage + catch-up)', help: 'How far behind the database a copy gets at its worst. Lower is better.', fmt: 'raw', f: (v) => (v.cons > v.rate ? dur(v.out * 60 + (v.rate * v.out * 60) / (v.cons - v.rate)) : 'grows forever') },
        { label: 'Kafka data per day (one copy · three copies)', help: 'Event bytes written to the topic each day. Kafka normally stores 3 copies (replicas) of every event, so the second number is the real disk use.', fmt: 'raw', f: (v) => bytes(v.rate * 86400 * evtBytes(v)) + ' · ' + bytes(v.rate * 86400 * evtBytes(v) * 3) },
        { label: 'Kafka disk needed for the retention period (three copies)', help: 'Daily volume × 3 copies × days kept. This is the disk the Kafka servers (brokers) must have.', fmt: 'raw', f: (v) => bytes(v.rate * 86400 * evtBytes(v) * 3 * v.ret) }
      ],
      note: '<b>How the numbers are worked out.</b> Each row change is assumed to write about <em>2.5× the row size</em> of WAL, and to become a Kafka event of about <em>1.3× the row size + 300 bytes</em>. Both are <em>estimates</em>: index updates, full-page writes and the event envelope vary a lot, so measure your own with the difference between two <code>pg_current_wal_lsn()</code> readings. Catch-up time is <code>backlog ÷ (consumer speed − write rate)</code>. <b>What to notice.</b> A stopped <b>connector</b> holds WAL in Postgres, because the slot stops moving. A stopped <b>sink</b> behind Kafka only builds a backlog in Kafka, which retention covers, so it is far less dangerous. A consumer that is only 1.2× faster than the writes needs 5 hours to clear a 1-hour outage. And a slot holds WAL for the <b>whole database cluster</b>, not just the captured tables, so a busy unrelated table makes the first number worse.'
    },

    api: [
      { m: 'SQL', p: 'CREATE PUBLICATION + logical slot', d: '<code>wal_level = logical</code> (needs a restart), a publication listing exactly the captured tables, one slot per connector, and <code>REPLICA IDENTITY FULL</code> (send the whole old row) only where sinks need the old values. Owned by the platform team and reviewed like a schema change.' },
      { m: 'YAML', p: 'Debezium connector (KafkaConnector resource)', d: 'A Kubernetes custom resource that configures the connector: plug-in <code>pgoutput</code>, slot and publication names, the list of tables, snapshot mode, heartbeat, the signal table for incremental snapshots, converters pointing at the schema registry, and single message transforms (SMTs) such as the outbox router or "unwrap".' },
      { m: 'EVENT', p: 'Change event envelope', d: 'Every event has the same fields: <code>before</code> (old row), <code>after</code> (new row), <code>op</code> (<code>c</code> create, <code>u</code> update, <code>d</code> delete, <code>r</code> snapshot read), <code>source</code> (LSN, transaction id, table) and <code>ts_ms</code> (time). The key is the primary key. A delete is followed by a <b>tombstone</b> (null value) so compaction can remove the key.' },
      { m: 'POLICY', p: 'Schema compatibility', d: 'One registry entry per topic with the <b>BACKWARD</b> rule (new schemas must still be readable by consumers written for the old one) or the stricter FULL rule. Adding a nullable column is free; renames and type changes go through expand/contract (add the new, move readers, remove the old). The build pipeline, continuous integration (CI), fails a migration that would break a registered consumer.' },
      { m: 'SLO', p: 'Pipeline targets and alerts', d: 'A service level objective (SLO) is a measurable target you promise to keep. Lag p99 &lt; 5 s; WAL held by the slot &lt; 20% of the limit; <code>wal_status</code> = reserved; consumer lag per consumer group; reconciliation drift = 0 rows (<em>example thresholds</em>).' },
      { m: 'SQL', p: 'Delta CDF read (readChangeFeed)', d: '<code>delta.enableChangeDataFeed = true</code> on the table, then read with option <code>readChangeFeed</code> = true and a <code>startingVersion</code>. Filter <code>_change_type</code>, merge only changed keys downstream, store the last <code>_commit_version</code> processed.' }
    ],

    dataModel: [
      { name: 'outbox', store: 'Postgres (same DB as the service)', fields: [['id', 'uuid', 'pk'], ['aggregatetype', 'text'], ['aggregateid', 'text'], ['type', 'text'], ['payload', 'jsonb'], ['created_at', 'timestamptz']], note: 'Column names match the Debezium outbox router defaults. Insert in the business transaction; delete rows right after (the WAL already has them) or purge on a schedule.' },
      { name: 'pg_replication_slots (view)', store: 'Postgres catalog', fields: [['slot_name', 'name', 'pk'], ['plugin', 'name'], ['active', 'bool'], ['restart_lsn', 'pg_lsn'], ['confirmed_flush_lsn', 'pg_lsn'], ['wal_status', 'reserved|extended|unreserved|lost'], ['safe_wal_size', 'int8']], note: '<code>current_lsn − restart_lsn</code> = WAL held. <code>safe_wal_size</code> (PG 13+) is how much more can be written before the slot is at risk of becoming <code>lost</code>.' },
      { name: 'search_doc / read model', store: 'Postgres, Elasticsearch, Redis', fields: [['id', 'bigint', 'pk'], ['body', 'jsonb'], ['src_version', 'bigint'], ['src_lsn', 'pg_lsn'], ['deleted', 'bool']], note: 'The sink keeps the last version (or LSN) it applied per key and ignores anything older. That one column makes replays and reordering harmless.' },
      { name: 'debezium_signal', store: 'Postgres', fields: [['id', 'varchar(42)', 'pk'], ['type', 'varchar(32)'], ['data', 'varchar(2048)']], note: 'Insert <code>execute-snapshot</code> rows here to trigger an <b>incremental snapshot</b> (backfill) of chosen tables while streaming continues.' }
    ],

    architecture: {
      title: 'Log-based CDC from Postgres to cache, search and lakehouse',
      nodes: [
        { id: 'app', label: 'Order service', sub: 'writes once', kind: 'service', wide: [90, 60], tall: [70, 0], tip: 'The only writer. It commits business rows (and outbox rows) in one local transaction. It never writes to Kafka, Redis or search directly.' },
        { id: 'pg', label: 'Postgres', sub: 'orders table', kind: 'store', wide: [280, 60], tall: [210, 0], tip: 'System of record. wal_level=logical. A publication lists the captured tables.' },
        { id: 'outbox', label: 'Outbox table', sub: 'same transaction', kind: 'store', wide: [280, 190], tall: [350, 0], tip: 'Domain events inserted in the same transaction as the business change, so an event exists if and only if the change committed.' },
        { id: 'wal', label: 'WAL + slot', sub: 'pgoutput · LSN', kind: 'store', wide: [470, 60], tall: [210, 105], tip: 'Logical decoding reads the WAL through a replication slot. The slot remembers the last confirmed LSN and keeps all newer WAL on disk until the connector confirms it.' },
        { id: 'dbz', label: 'Debezium', sub: 'Kafka Connect task', kind: 'compute', wide: [660, 60], tall: [210, 210], tip: 'Snapshots existing rows, then streams changes. Emits before/after/op envelopes keyed by primary key. Stores its position in Kafka Connect offsets and confirms LSNs back to the slot.' },
        { id: 'reg', label: 'Schema registry', sub: 'Avro / Protobuf', kind: 'service', wide: [860, 60], tall: [350, 210], tip: 'Stores a schema version per topic and rejects incompatible changes, so a column drop does not silently break consumers.' },
        { id: 'kafka', label: 'Kafka topic', sub: 'partition by key', kind: 'queue', wide: [660, 190], tall: [210, 315], tip: 'Durable, replayable buffer. All changes for one key go to one partition, so they stay in order. Compaction keeps the latest value per key.' },
        { id: 'cw', label: 'Cache updater', sub: 'upsert / evict', kind: 'compute', wide: [470, 310], tall: [70, 420], tip: 'Consumer group that updates or evicts Redis keys, ignoring events older than what the cache holds.' },
        { id: 'ix', label: 'Search indexer', sub: 'version check', kind: 'compute', wide: [660, 310], tall: [210, 420], tip: 'Writes documents with external versioning (the source version or LSN), so a replayed or late event cannot overwrite a newer document.' },
        { id: 'delta', label: 'Delta table', sub: 'bronze → silver', kind: 'store', wide: [860, 310], tall: [350, 420], tip: 'Lakehouse copy. MERGE applies changes by key. With change data feed on, downstream jobs read only the rows that changed in each version.' },
        { id: 'redis', label: 'Redis', sub: 'read cache', kind: 'cache', wide: [470, 420], tall: [70, 525], tip: 'Hot read path. Stale for at most the pipeline lag.' },
        { id: 'es', label: 'Elasticsearch', sub: 'search index', kind: 'store', wide: [660, 420], tall: [210, 525], tip: 'Full-text and faceted search over orders, kept in sync by the indexer.' },
        { id: 'job', label: 'Incremental job', sub: 'readChangeFeed', kind: 'compute', wide: [860, 420], tall: [350, 525], tip: 'Spark batch or stream that reads the change data feed from the last processed version and updates aggregates for only the changed keys.' }
      ],
      edges: [
        { from: 'app', to: 'pg' },
        { from: 'app', to: 'outbox', bend: 0.25 },
        { from: 'pg', to: 'wal' },
        { from: 'outbox', to: 'wal' },
        { from: 'wal', to: 'dbz' },
        { from: 'dbz', to: 'reg', dashed: true },
        { from: 'dbz', to: 'kafka' },
        { from: 'kafka', to: 'cw' },
        { from: 'kafka', to: 'ix' },
        { from: 'kafka', to: 'delta' },
        { from: 'cw', to: 'redis' },
        { from: 'ix', to: 'es' },
        { from: 'delta', to: 'job' }
      ]
    },

    scenarios: [
      {
        id: 'snap', title: 'Starting a new copy: existing rows first, then live changes', tone: 'info',
        steps: [
          { text: 'A new connector starts. Debezium first creates (or reuses) the <b>replication slot</b>, the bookmark in the WAL. From this moment Postgres keeps every change after that position. <b>Doing this first is correct</b>: nothing committed during the next steps can be lost.', status: 'correct', flow: ['pg>wal', 'wal>dbz'], badges: { wal: 'slot @ LSN 0/1A0' } },
          { text: 'The log only holds recent changes, so the connector now reads the rows that already exist, in one consistent <b>snapshot</b>. It sends each row as an event with <code>op = r</code> (read). Every sink receives a complete starting copy.', flow: ['pg>wal', 'wal>dbz', 'dbz>kafka', ['kafka>cw', 'kafka>ix', 'kafka>delta']], badges: { dbz: 'op=r ×2.1M' } },
          { text: 'The snapshot finishes and the connector switches to <b>streaming</b> from the slot position. Changes made while the snapshot was running arrive now, in commit order. There is no gap between the snapshot and the stream.', status: 'correct', flow: ['app>pg', 'pg>wal', 'wal>dbz', 'dbz>kafka'], badges: { dbz: ['streaming', 'ok'] }, ok: ['dbz'] },
          { text: 'What one event looks like: key = <code>{id: 42}</code>, value = <code>before</code> (old row), <code>after</code> (new row), <code>op = u</code> (update) and <code>source.lsn</code> (position in the WAL). Kafka sends all events with the same key to the same partition, so all changes to order 42 stay in order.', flow: ['dbz>reg', 'dbz>kafka'], badges: { kafka: 'p3: id 42' } },
          { text: 'Each sink writes the row by its key: insert it, or update it if it is already there (an <b>upsert</b>). In normal running a copy is a few seconds behind the database; most of that delay comes from the batching settings of the connector.', status: 'correct', flow: [['kafka>cw', 'kafka>ix'], ['cw>redis', 'ix>es']], ok: ['redis', 'es'], tone: 'ok' },
          { text: '<b>The result:</b> a complete copy that then follows every change. <b>Always snapshot first, then stream</b>, when the copy must hold all rows (a cache, a search index, a warehouse). Skip the snapshot only when you care about new events alone, for example an outbox table.', status: 'choose', nodes: ['dbz', 'wal'], badges: { dbz: ['snapshot → stream', 'info'] } }
        ]
      },
      {
        id: 'outbox', title: 'Outbox: save the order and its event together', tone: 'ok',
        steps: [
          { text: 'Placing an order must also announce it to other services with an <code>OrderPlaced</code> event. The obvious code commits to the database and then sends to Kafka. That is a <b>dual write</b>: if the service crashes between the two, the order exists and the event is lost. Billing never hears about the order.', status: 'problem', nodes: ['app'], warn: ['app'], badges: { app: ['DB + Kafka?', 'warn'] }, tone: 'warn' },
          { text: 'The fix: the service inserts the order <b>and</b> a row in an <b>outbox table</b> in <b>one database transaction</b>. A transaction is all-or-nothing, so both rows are saved or neither is.', status: 'fix', flow: [['app>pg', 'app>outbox']], badges: { outbox: 'OrderPlaced' } },
          { text: 'Debezium sees the new outbox row in the WAL. A small step inside the connector, the <b>outbox event router</b> (a single message transform, SMT), sends it to the topic <code>outbox.event.order</code>, uses <code>aggregateid</code> (the order id) as the key and the payload as the value.', flow: ['outbox>wal', 'wal>dbz', 'dbz>kafka'], badges: { dbz: 'EventRouter' } },
          { text: 'Consumers receive an event you <b>designed</b>, with a stable shape, and not a copy of your internal table. You can rename a column without breaking them. The outbox row can be deleted right away, because the WAL already holds it.', status: 'correct', flow: ['kafka>ix'], ok: ['kafka'], tone: 'ok' },
          { text: '<b>Choose the outbox</b> for events that other teams or services consume: you get "event if and only if the change was saved" plus a stable contract. <b>Choose raw table changes</b> for your own cache, search index or warehouse, where no code change is needed. <b>Never</b> publish to Kafka from code right after the commit and hope both succeed.', status: 'choose', nodes: ['outbox', 'kafka'], badges: { outbox: ['for public events', 'info'] } }
        ]
      },
      {
        id: 'stall', title: 'The connector stops and the database disk fills', tone: 'err',
        steps: [
          { text: 'Friday night the Kafka Connect cluster loses its credentials. The connector stops, but its <b>slot stays</b> in Postgres. The slot is a promise to keep WAL for the reader, so Postgres keeps every WAL file after the position the slot needs (<code>restart_lsn</code>).', status: 'problem', nodes: ['dbz', 'wal'], err: ['dbz'], badges: { dbz: ['stopped', 'err'] }, tone: 'err' },
          { text: 'The whole database cluster writes about 40 MB of WAL per second, and the slot holds all of it, not just the WAL of the captured tables. After 10 hours the slot holds <b>about 1.4 TB</b> (<em>illustrative</em>).', status: 'problem', flow: ['app>pg', 'pg>wal'], warn: ['wal'], badges: { wal: ['+1.4 TB held', 'err'] } },
          { text: 'With no limit set, the WAL disk fills and <b>the primary (the main database server) stops accepting writes</b>. <b>This is the wrong outcome:</b> a side pipeline has taken down the main database and every application that uses it.', status: 'wrong', nodes: ['pg', 'wal'], err: ['pg', 'wal'], badges: { pg: ['disk full', 'err'] }, tone: 'err' },
          { text: 'With <code>max_slot_wal_keep_size</code> set (Postgres 13 and later), Postgres gives up on the slot when it holds more than the limit: it marks the slot <code>lost</code> and frees the WAL. The database survives. The price: the connector has lost its place and must <b>take a new snapshot</b> of the tables.', status: 'tradeoff', nodes: ['wal'], ok: ['pg'], warn: ['wal'], badges: { wal: ['slot lost', 'warn'] }, tone: 'warn' },
          { text: 'Better is to never get that far. Alert on the amount of WAL a slot holds and on its <code>wal_status</code>. Drop the slots of connectors you have retired. Turn on <b>heartbeats</b> (small regular writes by the connector), so the slot keeps moving even when the captured tables are quiet.', status: 'fix', nodes: ['wal', 'dbz'], ok: ['dbz'], tone: 'ok' },
          { text: '<b>Always set the limit and the alerts</b> when you use log-based capture: a copy that must be reloaded is a small problem, a primary with a full disk is an outage. Choose a limit well below the free disk space, and make the alert fire at a fraction of it (for example 20%), so people have hours to react.', status: 'choose', nodes: ['wal', 'pg'], badges: { wal: ['cap + alert', 'info'] } }
        ]
      },
      {
        id: 'replay', title: 'A sink crashes and receives the same events again', tone: 'warn',
        steps: [
          { text: 'At 20,000 changes per second the search indexer crashes. It had written a batch to the index but had not yet told Kafka "I am done up to here" (it had not committed its <b>offset</b>). On restart it starts from the last saved offset and receives the last batch <b>again</b>. This is a <b>replay</b>, and it is normal: delivery is at-least-once.', status: 'problem', flow: ['kafka>ix'], warn: ['ix'], badges: { ix: ['replay 5k', 'warn'] }, tone: 'warn' },
          { text: 'An <b>append</b> sink does something new for every event: it inserts one more document, or adds 1 to a counter. After the replay it has duplicate documents and wrong totals. <b>This is wrong</b> for any copy of current state. Hoping every event arrives exactly once does not help, because the pipeline does not promise that.', status: 'wrong', nodes: ['ix', 'es'], err: ['es'], badges: { es: ['dupes', 'err'] }, tone: 'err' },
          { text: 'An <b>idempotent</b> sink writes by key and carries the version of the row from the source. Version 7 arriving again over a stored version 7 changes nothing. An older version 6 arriving late is rejected. <b>This is the fix:</b> replays and late events become harmless.', status: 'fix', flow: ['ix>es'], ok: ['es'], badges: { es: ['version ≥ 7', 'ok'] }, tone: 'ok' },
          { text: 'To go faster, add <b>partitions</b> and one consumer per partition. Do not add threads inside one partition: order per key holds only inside a partition, so parallel threads can apply two changes to one row in the wrong order. The cost: changing the partition count later moves keys to other partitions, so choose the count early.', status: 'tradeoff', flow: [['kafka>cw', 'kafka>ix', 'kafka>delta']], hot: ['kafka'], badges: { kafka: '48 partitions' } },
          { text: 'To fill a new index without stopping the stream, insert an <code>execute-snapshot</code> row into the signal table. Debezium then re-reads the table in small chunks, mixed in with the live changes (the watermark method from the DBLog system at Netflix). No downtime and no long locks.', status: 'fix', flow: ['pg>wal', 'wal>dbz', 'dbz>kafka', 'kafka>ix'], badges: { dbz: 'incremental snapshot' }, tone: 'ok' },
          { text: '<b>Choose upsert by key and version</b> for every copy of current state: caches, search indexes, tables, totals. <b>Choose append</b> only for a raw history log, and then remove duplicates by event id. Assume every event can arrive twice.', status: 'choose', nodes: ['ix', 'cw', 'es'], ok: ['es'], badges: { ix: ['upsert + version', 'ok'] } }
        ]
      },
      {
        id: 'cdf', title: 'In the lakehouse: process only the rows that changed', tone: 'info',
        steps: [
          { text: 'The change events also land in the analytics store. A sink connector (or a Spark job) applies them to a <b>Delta table</b> with <code>MERGE</code>, an SQL statement that inserts, updates or deletes rows by key. Teams often call the raw layer "bronze" and the cleaned layer "silver".', flow: ['kafka>delta'], badges: { delta: 'MERGE by id' } },
          { text: 'The table has the <b>change data feed (CDF)</b> switched on: <code>delta.enableChangeDataFeed = true</code>. Every commit creates a new table version, and the table now also records which rows changed in it, with <code>_change_type</code>, <code>_commit_version</code> and <code>_commit_timestamp</code>.', nodes: ['delta'], badges: { delta: 'v1842' } },
          { text: 'A later job reads with <code>readChangeFeed</code>, starting from the last version it processed. It touches only the rows that changed, not the whole table. <b>This is the benefit:</b> a job over a table of billions of rows handles a few thousand changed rows.', status: 'correct', flow: ['delta>job'], badges: { job: 'v1840→1842' }, ok: ['job'] },
          { text: 'An update appears as two rows: <code>update_preimage</code> (the row before) and <code>update_postimage</code> (the row after). The job skips the "before" rows, or uses them to subtract old values from totals, and processes inserts, "after" rows and deletes. One limit: the feed only holds changes made <b>after</b> it was switched on.', status: 'tradeoff', flow: ['delta>job'], tone: 'ok' },
          { text: '<b>Choose the change data feed</b> when later jobs can update their results by key from the changed rows. <b>Choose a full recompute</b> for small tables, or for logic that cannot be updated row by row. The feed costs some extra storage on every write.', status: 'choose', nodes: ['delta', 'job'], badges: { job: ['changed rows only', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'There are four decisions: <b>how to capture</b> changes, <b>what to publish</b>, <b>how sinks apply</b> events, and <b>how to protect the database</b>. Start from one rule: the application writes to the database only, and every other copy is fed from its log.', status: 'choose', nodes: ['app', 'pg'], ok: ['pg'], badges: { pg: ['the only writer', 'ok'] } },
          { text: '<b>Capture.</b> Choose <b>log-based capture</b> (read the WAL) for caches, search indexes and services: it sees every change including deletes, within seconds, with almost no load on the database. Choose <b>polling by <code>updated_at</code></b> only for a rough analytics feed that can be minutes late and does not need deletes. Choose <b>triggers</b> when your database does not allow logical replication.', status: 'correct', flow: ['pg>wal', 'wal>dbz', 'dbz>kafka'], ok: ['wal', 'dbz'], badges: { wal: ['log-based', 'ok'] }, tone: 'ok' },
          { text: '<b>What to publish.</b> Choose <b>raw table changes</b> for your own copies. Choose the <b>outbox</b> for events other teams read, so your table layout does not become their contract.', status: 'correct', flow: [['app>pg', 'app>outbox'], 'outbox>wal'], ok: ['outbox'], badges: { outbox: ['events for others', 'ok'], pg: ['tables for yourself', 'info'] }, tone: 'ok' },
          { text: '<b>Sinks.</b> Choose <b>upsert by key with a version check</b> for every copy of current state. Kafka exactly-once transactions help only for steps that read from Kafka and write to Kafka; the final write to Redis or Elasticsearch is outside them, so the version check is still needed.', status: 'correct', flow: [['kafka>cw', 'kafka>ix'], ['cw>redis', 'ix>es']], ok: ['cw', 'ix', 'redis', 'es'], badges: { ix: ['idempotent', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> write to two systems from application code; run a slot with no WAL limit and no alert; use an append sink for a cache, an index or a total; or hand raw table changes to other teams as an interface. Each of these works in the demo and fails in production without an error.', status: 'wrong', nodes: ['app', 'wal', 'es'], err: ['wal'], badges: { wal: ['no slot without a cap', 'err'], app: ['no dual writes', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are designing the pipeline that copies changes from a Postgres database (a few thousand writes per second) to three sinks: a cache, a search index and a lakehouse table. Each row is one real decision. Pick one option per row, then read the diagram, the meters and the verdict. On every meter a <b>long green bar is good</b> and a short red bar is bad, also for the meters named "risk" and "load". The values are <em>illustrative</em>.',
      meterHelp: {
        'Freshness': 'How far behind the database the copies are. A longer bar means fresher data. Seconds is good, minutes is poor.',
        'Source DB load': 'Extra work the pipeline puts on the main database (DB): extra writes, scans or long snapshot queries. A longer bar means less load, which is better.',
        'Correctness risk': 'The chance that a copy ends up different from the database: missed changes, duplicates, missing old rows. A longer bar means lower risk, which is better.',
        'Deletes captured': 'Whether a row deleted in the database is also removed from the copies. A longer bar is better.',
        'Schema evolution': 'What happens when a column is added, renamed or dropped. Good means the mistake is caught before deployment; bad means consumers break in production.',
        'Ops complexity': 'How many moving parts the team must run and monitor. A longer bar means simpler, which is better.',
        'Disk risk on source': 'The chance that the pipeline fills the disk of the main database. A longer bar means lower risk, which is better.'
      },
      controls: [
        { id: 'cap', label: 'How changes are captured', hint: 'How the pipeline finds out that a row changed. This decides what you can see (deletes, every intermediate change) and what it costs the database.', type: 'seg', value: 'log', options: [
          { v: 'query', l: 'Polling (query updated_at)', hint: 'A job asks every few minutes for rows whose <code>updated_at</code> time is newer than last time. Simple and needs no special rights. It is minutes late, never sees deleted rows, and scans the table on every run.' }, { v: 'trigger', l: 'Triggers → audit table', hint: 'A database trigger copies every change into an audit table inside the same transaction, and a job publishes that table. Complete, and works where log reading is not allowed. It adds a second write to every transaction.' }, { v: 'log', l: 'Log-based (read the WAL)', hint: 'A connector reads the write-ahead log through a replication slot. Sees every change including deletes, within seconds, with almost no load. The cost: a stopped connector makes the slot hold WAL on the database disk.' }, { v: 'outbox', l: 'Log-based + outbox', hint: 'As log-based, and the service also inserts designed events into an outbox table in the same transaction. Other teams get a stable event and not your table layout. The cost: a little code in the service for each event.' }] },
        { id: 'sink', label: 'How sinks apply events', hint: 'What a consumer does with each event. Events can arrive twice, so this decides whether a repeat does damage.', type: 'seg', value: 'upsert', options: [
          { v: 'append', l: 'Append every event', hint: 'Insert a new record (or add to a counter) for each event. Simplest. Every repeated event becomes a duplicate, because delivery is at-least-once.' }, { v: 'upsert', l: 'Upsert by key + version', hint: 'Insert the row or update it by key, and ignore any event whose version is not newer than the stored one. Repeats and late events are harmless. Needs a version column or the LSN.' }, { v: 'eos', l: 'Kafka exactly-once + upsert', hint: 'Adds Kafka transactions, called exactly-once semantics (EOS), on top of the upsert. This removes duplicates in steps that go from Kafka to Kafka. It does not cover the final write to Redis or search, and it is more to run.' }] },
        { id: 'schema', label: 'How event shapes are managed', hint: 'What stops a database migration (a dropped or renamed column) from breaking the consumers.', type: 'seg', value: 'reg', options: [
          { v: 'none', l: 'Plain JSON, no schema', hint: 'Events are sent as they are, with no recorded shape. Nothing to run. A renamed or dropped column reaches consumers as nulls or parse errors in production.' }, { v: 'reg', l: 'Schema registry, BACKWARD rule', hint: 'A registry stores the shape of each topic and rejects a new shape that existing consumers could not read (the BACKWARD compatibility rule). Mistakes are caught before deployment. One more service to run.' }] },
        { id: 'snap', label: 'How existing rows are copied', hint: 'The log only holds new changes. This decides how the rows that already exist get into a new copy.', type: 'seg', value: 'incr', options: [
          { v: 'none', l: 'No snapshot', hint: 'Start from the current log position. Fast to start. Rows that existed before are missing from the copy until they happen to change.' }, { v: 'block', l: 'One big initial snapshot', hint: 'Read every table completely before streaming starts. Simple and consistent. On a large table it runs for hours, and the slot holds WAL the whole time.' }, { v: 'incr', l: 'Incremental (in chunks)', hint: 'Read the table in small chunks while live changes keep flowing. Can be paused, resumed and re-run for one table. Slightly more setup (a signal table).' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const C = s.cap, K = s.sink, R = s.schema, P = s.snap;
        const logb = C === 'log' || C === 'outbox';
        const fresh = { query: [0.3, '≈ poll interval (1–15 min)'], trigger: [0.75, 'seconds (+ relay poll)'], log: [0.92, 'sub-second to seconds'], outbox: [0.9, 'seconds'] }[C];
        let load = { query: 0.45, trigger: 0.2, log: 0.85, outbox: 0.8 }[C] + { none: 0.05, block: -0.25, incr: -0.05 }[P];
        let corr = { query: 0.3, trigger: 0.7, log: 0.75, outbox: 0.85 }[C] + { append: -0.35, upsert: 0.12, eos: 0.15 }[K] + (R === 'reg' ? 0.06 : -0.1) + (P === 'none' ? -0.25 : 0);
        let ops = { query: 0.8, trigger: 0.55, log: 0.45, outbox: 0.4 }[C] + (K === 'eos' ? -0.12 : 0) + (R === 'reg' ? -0.05 : 0.05) + (P === 'incr' ? -0.03 : 0);
        const disk = { query: [0.9, 'none: no slot'], trigger: [0.65, 'audit table bloat'], log: [0.35, 'slot can hold WAL'], outbox: [0.35, 'slot can hold WAL'] }[C];
        const dels = C === 'query' ? [0.15, 'missed (unless soft delete)'] : C === 'outbox' ? [0.85, 'as designed events'] : [0.95, 'every delete + tombstone'];
        const evo = R === 'reg' ? [0.85, 'checked at deploy time'] : [0.25, 'breaks consumers at runtime'];
        const metrics = [
          { k: 'Freshness', v: fresh[1], s: fresh[0] },
          { k: 'Source DB load', v: load >= 0.75 ? 'low: reads the log' : load >= 0.5 ? 'moderate' : 'high: extra writes or scans', s: clamp(load) },
          { k: 'Correctness risk', v: corr >= 0.8 ? 'low' : corr >= 0.55 ? 'medium' : 'high: drift likely', s: clamp(corr) },
          { k: 'Deletes captured', v: dels[1], s: dels[0] },
          { k: 'Schema evolution', v: evo[1], s: evo[0] },
          { k: 'Ops complexity', v: ops >= 0.7 ? 'low' : ops >= 0.45 ? 'medium: Connect + Kafka' : (K === 'eos' ? 'high: Connect, Kafka, registry, EOS' : 'high: Connect, Kafka, registry'), s: clamp(ops) },
          { k: 'Disk risk on source', v: disk[1], s: disk[0] }
        ];
        const notes = [];
        if (C === 'query') notes.push('Polling <code>updated_at &gt; :last</code> misses <b>hard deletes</b>, collapses several updates between polls into one, and can skip rows committed late with an earlier timestamp. It needs an index and still scans every poll.');
        if (C === 'trigger') notes.push('Triggers write an audit row <b>inside every transaction</b>: complete and simple, but it roughly doubles write work and still needs a relay to publish the audit table.');
        if (logb) notes.push('Log-based capture adds almost no write load, but the <b>replication slot</b> holds WAL while the connector is down. Set <code>max_slot_wal_keep_size</code> and alert on retained WAL.');
        if (C === 'outbox') notes.push('The outbox publishes <b>designed domain events</b>, so consumers do not couple to your table layout. Use raw table CDC for internal read models, outbox for other teams.');
        if (K === 'append') notes.push('Append sinks double-count on every replay (connector restart, rebalance, offset reset). Fine for a raw audit log, wrong for caches, indexes and totals.');
        if (K === 'eos') notes.push('Kafka exactly-once covers Kafka-to-Kafka steps. The final write to Redis or Elasticsearch is outside that transaction, so the sink must <b>still</b> be idempotent.');
        if (P === 'none') notes.push('Without a snapshot the sinks only see rows changed <b>after</b> the connector started; old rows are missing until they happen to change.');
        if (P === 'block' && logb) notes.push('A blocking initial snapshot of a large table can run for hours while the slot holds WAL. Incremental snapshots chunk the work and can be paused or re-run per table.');
        if (R === 'none') notes.push('Schemaless JSON lets a dropped or renamed column reach consumers as nulls or parse errors in production. A registry rejects the incompatible schema at deploy time.');

        let verdict;
        if (C === 'query' && K === 'append') verdict = '❌ <b>Bad for anything but a rough nightly export.</b> Polling never sees deleted rows, and the append sink stores duplicates every time the job runs again. <b>To fix it:</b> switch capture to log-based and the sink to upsert by key + version.';
        else if (K === 'append' && C !== 'query') verdict = '⚠ <b>Good capture, wrong sink for a cache, an index or a total.</b> Events can arrive twice after every restart, and an append sink turns each repeat into a duplicate. Acceptable only for a raw history log. <b>To fix it:</b> choose upsert by key + version.';
        else if (C === 'query') verdict = '👍 <b>Good for analytics that can be minutes late.</b> Simple, and no risk to the database disk. <b>Bad for caches and search:</b> it is minutes stale and never sees deleted rows. <b>To fix that:</b> choose log-based capture.';
        else if (P === 'none') verdict = '⚠ <b>Bad for any copy that must be complete.</b> The sinks never receive rows that existed before start-up and have not changed since. Fine only for an event stream where history does not matter. <b>To fix it:</b> choose the incremental snapshot.';
        else if (logb && K !== 'append' && R === 'reg' && P === 'incr') verdict = C === 'outbox' ? '✅ <b>Good for both your own copies and events other teams consume.</b> This is the textbook pipeline: outbox for public events, log-based capture, sinks that ignore repeats, shapes checked by a registry, existing rows copied in chunks. Say this in the interview. The cost: the most parts to run, and the slot must be watched.' : '✅ <b>Good for your own caches, search indexes and warehouse.</b> Every change arrives in order per key, repeats are harmless, shapes are checked, and existing rows are copied without downtime. <b>To improve it</b> for events other teams consume, choose "Log-based + outbox".';
        else if (C === 'trigger') verdict = '👍 <b>Good when the database does not allow log reading</b> (for example a managed database that forbids logical replication). Complete, including deletes. The cost: an extra write in every transaction. <b>If log reading is allowed,</b> choose log-based capture.';
        else verdict = '👍 <b>Workable for your own copies, with one weak spot.</b> Find the shortest bar above: that is where the next incident will come from. Read the notes below for the fix, which is usually the registry or the incremental snapshot.';

        const labels = {
          dbz: { query: { label: 'Poller job', sub: 'WHERE updated_at >' }, trigger: { label: 'Audit relay', sub: 'polls audit table' }, log: { label: 'Debezium', sub: 'Kafka Connect task' }, outbox: { label: 'Debezium', sub: 'outbox EventRouter' } }[C],
          wal: { query: { label: 'Table scan', sub: 'indexed updated_at' }, trigger: { label: 'Audit table', sub: 'written by trigger' }, log: { label: 'WAL + slot', sub: 'pgoutput · LSN' }, outbox: { label: 'WAL + slot', sub: 'pgoutput · LSN' } }[C],
          ix: { label: 'Search indexer', sub: K === 'append' ? 'append docs' : 'upsert by version' },
          cw: { label: 'Cache updater', sub: K === 'append' ? 'blind apply' : 'upsert / evict' },
          reg: R === 'reg' ? { label: 'Schema registry', sub: 'BACKWARD compat' } : { label: 'No registry', sub: 'JSON as-is' }
        };
        const hide = [];
        if (C !== 'outbox') hide.push('outbox');
        if (R === 'none') hide.push('reg');
        const flow = ['app>pg'];
        if (C === 'outbox') flow.push(['app>outbox'], 'outbox>wal');
        else flow.push('pg>wal');
        flow.push('wal>dbz');
        if (R === 'reg') flow.push('dbz>reg');
        flow.push('dbz>kafka', ['kafka>cw', 'kafka>ix', 'kafka>delta'], ['cw>redis', 'ix>es', 'delta>job']);
        const badges = {
          wal: logb ? ['slot: watch WAL', 'warn'] : C === 'query' ? ['scan every poll', 'warn'] : ['+1 write / txn', 'warn'],
          es: K === 'append' ? ['dupes on replay', 'err'] : ['idempotent', 'ok']
        };
        if (P === 'incr') badges.dbz = ['chunked backfill', 'info'];
        if (P === 'none') badges.redis = ['old rows missing', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          warn: (logb ? ['wal'] : []).concat(C === 'query' ? ['pg'] : []),
          err: K === 'append' ? ['es'] : [],
          ok: K !== 'append' ? ['ix', 'cw'] : []
        };
      }
    },

    widget: {
      title: 'CDC pipeline: WAL → slot → Kafka → cache + search',
      caption: 'A small running pipeline, top to bottom: the <b>orders table</b> in Postgres, the <b>WAL</b> (the change log) read through the <b>slot</b>, the <b>connector</b> (Debezium), one <b>Kafka partition</b>, and two <b>sinks</b> (a cache and a search index). Each cell shows a row id and its version, for example <code>3·5</code> is row 3 at version 5. Try this order. First press <b>Stop connector</b>: orange cells pile up in the WAL, which is the database disk filling. Start it again. Then <b>Pause cache</b>: the backlog builds in Kafka and the WAL stays small, which is the safe place for a backlog. Then <b>Crash search sink</b>: it receives its last events again, and nothing goes wrong because the sinks ignore repeats. Finally switch <b>Ignore repeats</b> off and crash it again: red cells show duplicate documents and wrong counts. The log line after each action says whether the result is right or a problem.'
    },

    realWorld: {
      intro: 'Every large company that runs CDC wrote about the same three problems: getting a complete initial copy, never losing a change, and not hurting the source database.',
      timeline: [
        { when: '2015', who: 'Martin Kleppmann', title: 'Why dual writes are a bad idea', text: 'In a Craft Conference talk, later a Confluent post and a chapter of <i>Making Sense of Stream Processing</i>, Kleppmann showed how two clients writing to two stores can <b>interleave</b> so the stores disagree permanently. His fix: make the database\'s ordered log the source of truth and derive the other stores from it.', src: 0 },
        { when: '2017–18', who: 'Airbnb', title: 'SpinalTap', text: 'Airbnb built SpinalTap, a general-purpose, <b>lossless</b> CDC service that detects mutations with low latency across different data sources and publishes them as standardised events, so services stop polling or dual-writing. It was presented at Percona Live 2017 and described on the Airbnb blog in 2018, then open-sourced.', src: 4 },
        { when: '2020', who: 'Netflix', title: 'DBLog: watermark-based CDC', text: 'Andreakis and Papapanagiotou described DBLog: it <b>interleaves log events with chunked table selects</b>, using low/high watermarks so full-state dumps can run, pause and resume <b>without locks</b> while streaming continues. The paper says it ran in production for tens of microservices. Debezium\'s incremental snapshots are based on this design.', src: 5 },
        { when: '2020', who: 'PostgreSQL 13', title: 'max_slot_wal_keep_size', text: 'Before PG 13 a forgotten slot could retain WAL without limit and fill the primary\'s disk. PG 13 added <code>max_slot_wal_keep_size</code> (default <code>-1</code>, unlimited) and the <code>wal_status</code> / <code>safe_wal_size</code> columns; past the cap the slot is invalidated instead of the server failing.', src: 7 },
        { when: 'pre-streaming', who: 'Shopify', title: 'Capturing every change from a sharded monolith', text: 'Shopify described <b>Longboat</b>, a custom <b>query-based</b> CDC tool that ran batch extraction jobs against its sharded MySQL monolith and wrote change events to cloud storage that were then denormalised into large warehouse tables. It is a candid example of where query-based CDC works (batch analytics) and where its latency and gaps start to hurt.', src: 6 },
        { when: 'ongoing', who: 'Chris Richardson', title: 'Transactional outbox & log tailing', text: 'microservices.io documents the outbox: events are inserted into an outbox table in the same local transaction, so a message is sent <b>if and only if</b> the transaction commits, without 2PC. A relay (polling publisher or <b>transaction log tailing</b>) forwards them, and may publish a message more than once, so consumers must be idempotent.', src: 2 },
        { when: 'Debezium 1.x →', who: 'Debezium', title: 'Outbox event router & incremental snapshots', text: 'Debezium ships an <b>outbox event router</b> SMT (topic from <code>aggregatetype</code>, key from <code>aggregateid</code>, payload passed through) and <b>signals</b> that trigger incremental, chunked snapshots of chosen tables while streaming continues.', src: 11 },
        { when: '2022', who: 'Delta Lake', title: 'Change data feed in open source', text: 'Delta Lake 2.0 brought the change data feed to open source: row-level changes between table versions with <code>_change_type</code> (insert, update_preimage, update_postimage, delete), read with <code>readChangeFeed</code>. Only changes after enabling it are recorded.', src: 13 }
      ],
      lessons: [
        'Make the database the <b>only writer</b>; derive everything else from its log.',
        'Snapshot and stream must be stitched without gaps: <b>slot first, then snapshot</b> (or watermarks).',
        'Treat <b>replication slots as production risk</b>: cap them, alert on them, drop unused ones.',
        'Delivery is at-least-once; correctness lives in <b>idempotent, versioned sinks</b>.',
        'Publish <b>designed events</b> through an outbox; keep raw table CDC internal.'
      ],
      sources: [
        { title: 'Using logs to build a solid data infrastructure (or: why dual writes are a bad idea)', url: 'https://martin.kleppmann.com/2015/05/27/logs-for-data-infrastructure.html', pub: 'Martin Kleppmann, 2015' },
        { title: 'Solving the Dual-Write Problem', url: 'https://www.confluent.io/blog/dual-write-problem', pub: 'Confluent blog' },
        { title: 'Pattern: Transactional outbox', url: 'https://microservices.io/patterns/data/transactional-outbox', pub: 'Chris Richardson, microservices.io' },
        { title: 'Pattern: Transaction log tailing', url: 'https://microservices.io/patterns/data/transaction-log-tailing.html', pub: 'Chris Richardson, microservices.io' },
        { title: 'Capturing Data Evolution in a Service-Oriented Architecture (SpinalTap)', url: 'https://medium.com/airbnb-engineering/capturing-data-evolution-in-a-service-oriented-architecture-72f7c643ee6f', pub: 'Airbnb Engineering, 2018' },
        { title: 'DBLog: A Watermark Based Change-Data-Capture Framework', url: 'https://arxiv.org/abs/2010.12597', pub: 'Andreakis & Papapanagiotou (Netflix), arXiv 2020' },
        { title: 'Capturing Every Change From Shopify\'s Sharded Monolith', url: 'https://shopify.engineering/capturing-every-change-shopify-sharded-monolith', pub: 'Shopify Engineering (John Martin, Adam Bellemare)' },
        { title: 'Replication settings: max_slot_wal_keep_size', url: 'https://www.postgresql.org/docs/17/runtime-config-replication.html', pub: 'PostgreSQL documentation' },
        { title: 'PostgreSQL 13: Don\'t let slots kill your primary', url: 'https://www.enterprisedb.com/index.php/blog/postgresql-13-dont-let-slots-kill-your-primary', pub: 'EDB / 2ndQuadrant' },
        { title: 'Mastering Postgres Replication Slots', url: 'https://morling.dev/blog/mastering-postgres-replication-slots', pub: 'Gunnar Morling' },
        { title: 'Debezium connector for PostgreSQL', url: 'https://debezium.io/documentation/reference/2.2/connectors/postgresql.html', pub: 'Debezium documentation' },
        { title: 'Outbox Event Router', url: 'https://debezium.io/documentation/reference/2.4/transformations/outbox-event-router.html', pub: 'Debezium documentation' },
        { title: 'Sending signals to a Debezium connector', url: 'https://debezium.io/documentation/reference/2.0/configuration/signalling.html', pub: 'Debezium documentation' },
        { title: 'Change data feed', url: 'https://docs.delta.io/3.0.0/delta-change-data-feed.html', pub: 'Delta Lake documentation' },
        { title: 'Use change data feed on Databricks', url: 'https://docs.databricks.com/aws/en/tables/features/change-data-feed', pub: 'Databricks documentation' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['How to capture', '<b>Query-based</b> (poll <code>updated_at</code>): needs no special database rights and no slot', '<b>Log-based</b> (read the WAL): every change including deletes, little load on the database', 'Polling for rough analytics feeds. Log-based for caches, search and services. Triggers when logical replication is not allowed.'],
        ['What to publish', '<b>Raw table changes</b>: no code change in the application, every detail', '<b>Outbox events</b>: a designed contract, independent of your table layout', 'Raw changes for your own read models. Outbox for events other teams consume.'],
        ['What the sink does', '<b>Append</b>: keeps the full history, simple', '<b>Upsert by key + version</b>: current state that survives replays', 'Append only for audit logs that remove duplicates by event id. Upsert for every copy of current state.'],
        ['Delivery promise', '<b>At-least-once</b> plus a sink that ignores repeats', '<b>Kafka exactly-once semantics (EOS)</b> transactions', 'Always make the final sink ignore repeats. EOS helps only for steps that read from Kafka and write to Kafka.'],
        ['Copying existing rows', '<b>One blocking snapshot</b>: simple and consistent', '<b>Incremental snapshot</b>: in chunks, can resume, per table', 'Blocking for small tables. Incremental for large ones and for later re-copies (backfills).'],
        ['Tracking changes in the lakehouse', '<b>Delta change data feed (CDF)</b>: row changes per table version', '<b>Full recompute</b> or comparing files', 'CDF when later jobs can merge by key. Recompute for small tables or logic that cannot be updated row by row.']
      ]
    },

    failures: [
      { f: 'A stale replication slot fills the disk of the primary (main) database', detect: '<code>pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)</code> keeps growing. The slot shows <code>active = false</code>, and <code>wal_status</code> is extended or unreserved.', fix: 'Set <code>max_slot_wal_keep_size</code> and alert at 20% of it. Drop the slots of retired connectors. Turn on heartbeats for databases with little traffic.' },
      { f: 'Dual writes drift apart', detect: 'The comparison job finds rows that differ between the database and the cache or index. Support tickets about a "wrong price in search".', fix: 'Remove direct writes to the copies. Feed them from change data capture (CDC) instead. Publish events through an outbox.' },
      { f: 'Duplicates after a replay', detect: 'Counts in a sink are higher than in the source. The same event id was applied twice after consumers were reassigned (a rebalance).', fix: 'Upsert by key with a version or log sequence number (LSN) check. For append-only logs, remove duplicates by event id.' },
      { f: 'Changes applied in the wrong order', detect: 'An older value overwrites a newer one. It shows up after a change in the partition count, or with several threads per consumer.', fix: 'Partition by primary key. Keep one thread per partition. Reject events with a lower version.' },
      { f: 'A breaking schema change', detect: 'Consumers fail to read events, or columns suddenly become null, after a database migration.', fix: 'A schema registry with the BACKWARD rule, checked in continuous integration (CI), the automatic build. Use expand/contract migrations (add the new, move readers, remove the old). Version the outbox payloads.' },
      { f: 'Deleted rows stay in the copies ("zombie" rows)', detect: 'Rows deleted in the source are still in search or the cache. A compacted topic keeps old keys.', fix: 'Use log-based capture and emit tombstones (a key with a null value). Sinks treat <code>op = d</code> and null values as deletes.' },
      { f: 'The snapshot overloads the source', detect: 'Long-running snapshot queries, replicas falling behind, and lock waits during the initial copy.', fix: 'Use incremental (chunked) snapshots, from a replica where supported. Limit the chunk size. Run outside peak hours.' }
    ],

    interview: [
      { q: 'What is change data capture, and what are the three ways to do it?', a: '<p>Change data capture (CDC) turns committed database changes into a stream of events. There are three ways.</p><p><b>Query-based</b>: poll for rows whose <code>updated_at</code> is newer than the last time you looked. Simple, but it misses hard deletes and the updates in between polls, and its scans load the database. <b>Trigger-based</b>: database triggers write each change to an audit table. Complete, but it adds a write to every transaction. <b>Log-based</b>: read the transaction log (the Postgres write-ahead log (WAL), or the MySQL binary log, binlog). Complete, ordered and cheap, but it needs replication rights and someone must manage the replication slot.</p>', fu: 'Why does polling miss rows even when nothing is deleted?', lvl: 'core' },
      { q: 'What is the dual-write problem and how does CDC fix it?', a: '<p>Writing to two systems from application code (the database and Kafka, or the database and Elasticsearch) is <b>not atomic</b>: it is not one all-or-nothing step. A crash between the writes loses one of them. Two requests at the same time can also be applied in a different order in each store (Kleppmann, 2015). Change data capture (CDC) makes the database the <b>single writer</b>. The other stores are fed from its log, which is in commit order, so they all end up with the same values. For events, the <b>transactional outbox</b> puts the event in the same local transaction as the data.</p><p>How the service writes the outbox row in the same transaction, and how consumers stay idempotent, is covered in <a href="event-driven-sagas.html">Event-Driven Architecture &amp; Sagas</a>.</p>', lvl: 'core' },
      { q: 'How does Postgres logical decoding work end to end?', a: '<p>Set <code>wal_level = logical</code>. Create a <b>publication</b> that names the tables. A <b>logical replication slot</b> with the <code>pgoutput</code> plug-in decodes the write-ahead log (WAL) into row changes for those tables, in commit order, and sends only committed transactions. The client confirms a log sequence number (LSN), a position in the WAL. The slot\'s <code>confirmed_flush_lsn</code> and <code>restart_lsn</code> then move forward, and Postgres can recycle older WAL. <code>REPLICA IDENTITY</code> controls how much of the old row is included for updates and deletes. By default it is only the primary key.</p><p><b>After a failover:</b> a logical slot lives on the primary, so by default the promoted replica does not have it. You create a new slot there, and changes made before it existed can be missed, so take a new snapshot or compare the data. From PostgreSQL 17 slots can be synchronised: create the slot with <code>failover</code> on (Debezium: <code>slot.failover=true</code>), set <code>sync_replication_slots = on</code>, <code>hot_standby_feedback = on</code> and <code>primary_slot_name</code> on the standby, with a <code>dbname</code> in <code>primary_conninfo</code>. List the standby\'s physical slot in <code>synchronized_standby_slots</code> on the primary, so the consumer never gets ahead of the standby. The copy is made periodically, so before a planned switch check in <code>pg_replication_slots</code> on the standby that the slot is <code>synced</code>, not <code>temporary</code> and has no <code>invalidation_reason</code>. Then point the connector at the new primary.</p>', fu: 'What happens to the slot when the primary fails over to a replica?', lvl: 'deep' },
      { q: 'Why can a CDC pipeline take down the source database?', a: '<p>A replication slot stops Postgres from removing write-ahead log (WAL) that the consumer has not confirmed. This becomes a problem when the connector is down. It also happens when the captured database is idle while others in the same cluster are busy, because then no new position is confirmed. WAL then builds up for the <b>whole cluster</b> until the disk fills and the primary stops.</p><p>To prevent it: set <code>max_slot_wal_keep_size</code> (PostgreSQL 13 and later), which gives up on the slot instead. Alert on retained WAL and on <code>wal_status</code>. Turn on heartbeats, and drop unused slots. The trade-off: a lost slot means you must take a new snapshot. (CDC: change data capture.)</p>', lvl: 'core' },
      { q: 'Describe a Debezium change event.', a: '<p>The key is the primary key. The value is an envelope with these fields: <code>before</code> (the old row; null for inserts, and only the key unless <code>REPLICA IDENTITY FULL</code> is set), <code>after</code> (the new row; null for deletes), <code>op</code> (<code>c</code> create, <code>u</code> update, <code>d</code> delete, <code>r</code> snapshot read), <code>source</code> (connector, database, table, log sequence number (LSN), transaction id) and <code>ts_ms</code> (time).</p><p>A delete is followed by a <b>tombstone</b> (same key, null value), so log compaction can drop the key. Many sinks use the <code>ExtractNewRecordState</code> single message transform (SMT) to flatten the event down to <code>after</code>.</p>', lvl: 'core' },
      { q: 'How do you get a complete copy of a 2 TB table without stopping writes?', a: '<p><b>Create the replication slot first</b>, so the start of the stream is fixed. Then snapshot the existing rows and stream from the slot, so no change falls into the gap.</p><p>For huge tables or later re-copies, use <b>incremental snapshots</b>. The idea comes from DBLog at Netflix and is built into Debezium. Read the table in chunks by primary key. Mark the start and end of each chunk with low and high watermarks written to the log. Then drop any snapshot row that a log event changed inside that window. No locks, it can resume, and it can run per table while streaming continues.</p>', lvl: 'deep' },
      { q: 'CDC is at-least-once. How do you make sinks correct?', a: '<p>(At-least-once: every change arrives, some more than once.) Make applying an event <b>idempotent</b> (a repeat changes nothing) and <b>order-aware</b>. Upsert by primary key and store the source version or log sequence number (LSN). Ignore any event whose version is not newer: <code>ON CONFLICT ... WHERE target.version &lt; excluded.version</code> in Postgres, or external versioning in Elasticsearch. Treat <code>op = d</code> and tombstones as deletes, or soft-delete with the version.</p><p>Keep the order per key: partition on the key, and process each partition with one thread. Kafka exactly-once semantics (EOS) do not cover the write to Redis or Elasticsearch, so you still need all this.</p>', fu: 'How would you dedupe an append-only audit sink?', lvl: 'core' },
      { q: 'When would you publish raw table changes, and when an outbox event?', a: '<p>Raw table changes from change data capture (CDC) are great for <b>your own</b> copies (cache, search, warehouse). They need no code change and carry every detail. But they expose your table layout: renaming a column breaks every consumer.</p><p>For events other teams consume, use an <b>outbox</b>. The service writes a designed event (<code>OrderPlaced v2</code>) in the same transaction as the data. Debezium\'s outbox router picks the topic from <code>aggregatetype</code> and the key from <code>aggregateid</code>. You get atomicity <b>and</b> a stable contract.</p>', lvl: 'core' },
      { q: 'How do you handle schema evolution in a CDC pipeline?', a: '<p>Serialise events with Avro or Protobuf, and register a schema per topic in a <b>schema registry</b> with the BACKWARD (or FULL) rule. Producers can then only make changes old consumers can read: add optional columns, never drop or change a type in one step.</p><p>Run database migrations as <b>expand/contract</b>: add the new column, fill it, move the readers, then drop the old column. Check compatibility in continuous integration (CI) before the migration ships. (CDC: change data capture.)</p>', lvl: 'deep' },
      { q: 'What is Delta Lake\'s change data feed and when does it help?', a: '<p>With <code>delta.enableChangeDataFeed = true</code>, Delta records row-level changes for every table version. Reading with <code>readChangeFeed</code> (as a batch from a <code>startingVersion</code>, or as a stream) returns the changed rows with <code>_change_type</code> (insert, update_preimage, update_postimage, delete), <code>_commit_version</code> and <code>_commit_timestamp</code>.</p><p>It lets silver and gold jobs process <b>only the changed keys</b> instead of recomputing whole tables. It only covers changes made after it was switched on, and old change files are removed by the retention and vacuum settings.</p>', lvl: 'deep' },
      { q: 'Design keeping a product search index in sync with Postgres at 20k writes/s.', a: '<ul><li><b>Capture</b>: Debezium on Kafka Connect reads a publication of <code>products</code> through <code>pgoutput</code>.</li><li><b>Topic</b>: partitioned by product id, for example 48 partitions to leave room for more consumers. Avro with a schema registry.</li><li><b>Indexer</b>: a consumer group sends bulk requests with <b>external versions</b> and handles deletes. The initial load uses an incremental snapshot.</li><li><b>Targets</b> (service level objectives, SLOs): 99th-percentile (p99) lag under 5 s; slot WAL (write-ahead log) under 20% of <code>max_slot_wal_keep_size</code>.</li><li><b>Sizing</b>: consumers handle at least 2× the peak write rate, so a one-hour outage drains in about an hour.</li><li><b>Checks</b>: a nightly comparison of counts and checksums by id range.</li></ul><p>Reads that must see the user\'s own write go to Postgres.</p>', fu: 'How do you reindex with a new mapping without downtime?', lvl: 'core' },
      { q: 'Your team wants to add "publish to Kafka" right after the DB commit. How do you convince them to use CDC/outbox instead?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience. CDC = change data capture; DB = database.</em><br><b>Situation</b>: orders were written to Postgres and then published to Kafka in the same request. Billing now and then never saw an order. <b>Task</b>: stop losing events without slowing delivery. <b>Action</b>: I pulled a week of comparison data that showed ~40 missing events, and explained the crash window between the two writes. I built a prototype with an outbox table and the Debezium outbox router in two days, and agreed slot alerts with the database administrators (DBAs). <b>Result</b>: missing events went to zero in the comparison, and the publish code in the request path was deleted.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Postgres: publication, slot cap and slot monitoring', lang: 'sql',
        code: `-- postgresql.conf: wal_level = logical  (requires restart)
-- Cap what any slot may retain; past this the slot becomes 'lost' (PG 13+).
ALTER SYSTEM SET max_slot_wal_keep_size = '100GB';
SELECT pg_reload_conf();

-- Only these tables are decoded for the connector.
CREATE PUBLICATION dbz_orders
  FOR TABLE public.orders, public.outbox
  WITH (publish = 'insert, update, delete');

-- Sinks that need the full old row on update/delete:
ALTER TABLE public.orders REPLICA IDENTITY FULL;

-- Debezium creates its slot itself; shown for clarity:
-- SELECT pg_create_logical_replication_slot('dbz_orders', 'pgoutput');

-- Monitor: alert when retained WAL > 20% of the cap or a slot is inactive.
SELECT slot_name,
       active,
       wal_status,                                   -- reserved | extended | unreserved | lost
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn))         AS retained_wal,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), confirmed_flush_lsn)) AS consumer_lag,
       pg_size_pretty(safe_wal_size)                 AS headroom_before_lost
FROM   pg_replication_slots
WHERE  slot_type = 'logical'
ORDER  BY pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) DESC;

-- Retired a connector? Drop its slot, or it holds WAL forever.
-- SELECT pg_drop_replication_slot('dbz_old');`,
        note: '<code>safe_wal_size</code> is null when no cap is set. Run the monitoring query from your metrics exporter every minute.'
      },
      {
        title: 'Debezium Postgres connector with the outbox router (Strimzi)', lang: 'yaml',
        code: `apiVersion: kafka.strimzi.io/v1       # Strimzi 1.0 removed v1beta2
kind: KafkaConnector
metadata:
  name: orders-outbox
  labels:
    strimzi.io/cluster: connect
spec:
  class: io.debezium.connector.postgresql.PostgresConnector
  tasksMax: 1                      # Postgres connector is single-task
  config:
    database.hostname: orders-db
    database.port: 5432
    database.user: debezium
    database.password: \${secrets:cdc/orders-db:password}
    database.dbname: orders
    topic.prefix: orders           # Debezium 2.x
    plugin.name: pgoutput
    slot.name: dbz_orders
    publication.name: dbz_orders
    publication.autocreate.mode: disabled   # created by the DBA (see SQL)
    table.include.list: public.outbox
    snapshot.mode: initial
    heartbeat.interval.ms: 10000   # confirm LSNs even when tables are idle
    signal.data.collection: public.debezium_signal
    tombstones.on.delete: false
    key.converter: org.apache.kafka.connect.storage.StringConverter
    value.converter: io.confluent.connect.avro.AvroConverter
    value.converter.schema.registry.url: http://schema-registry:8081
    transforms: outbox
    transforms.outbox.type: io.debezium.transforms.outbox.EventRouter
    transforms.outbox.table.field.event.key: aggregateid
    transforms.outbox.route.by.field: aggregatetype
    transforms.outbox.route.topic.replacement: outbox.event.\${routedByValue}
    transforms.outbox.table.expand.json.payload: true`,
        note: 'This connector captures only the outbox. Run a second connector (its own slot and publication) for raw table CDC, flattened with <code>ExtractNewRecordState</code>. Check option names against the Debezium version you deploy.'
      },
      {
        title: 'Spring Kafka: idempotent, version-guarded upsert sink', lang: 'java',
        code: `// Spring Boot 3, Java 21. Topic values = flattened "after" row (ExtractNewRecordState),
// key = order id, null value = tombstone (delete).
@Component
public class OrderReadModelSink {
  private final JdbcClient jdbc;
  private final ObjectMapper json;
  public OrderReadModelSink(JdbcClient jdbc, ObjectMapper json) { this.jdbc = jdbc; this.json = json; }

  record OrderRow(long id, String status, long totalCents, long version) {}

  @KafkaListener(topics = "orders.public.orders", groupId = "order-read-model")
  public void onChange(ConsumerRecord<String, String> rec) throws JsonProcessingException {
    if (rec.value() == null) {                       // tombstone: delete by key
      jdbc.sql("DELETE FROM order_view WHERE id = :id")
          .param("id", Long.parseLong(rec.key())).update();
      return;
    }
    OrderRow r = json.readValue(rec.value(), OrderRow.class);
    // Replays and late duplicates are no-ops: only a newer version wins.
    int changed = jdbc.sql("""
        INSERT INTO order_view (id, status, total_cents, version)
        VALUES (:id, :status, :total, :version)
        ON CONFLICT (id) DO UPDATE
          SET status = EXCLUDED.status,
              total_cents = EXCLUDED.total_cents,
              version = EXCLUDED.version
          WHERE order_view.version < EXCLUDED.version
        """)
        .param("id", r.id()).param("status", r.status())
        .param("total", r.totalCents()).param("version", r.version())
        .update();
    if (changed == 0) { /* stale or duplicate event: count it, do not fail */ }
  }
}`,
        note: '<code>version</code> is a column the source increments on every update (or use the event\'s LSN). Offsets are committed after the listener returns, so a crash replays the batch: harmless here. A delete followed by a replayed older insert can resurrect a row; soft-delete with a version if that matters.'
      }
    ],

    related: ['data-architecture', 'event-driven-sagas', 'zero-downtime-migrations', 'strangler-fig', 'sd:message-queue', 'sd:search-engine', 'sd:distributed-cache']
  };

  /* knobs diagram = architecture as-is (outbox/registry hidden per choice) */
  D.knobs.diagram = D.architecture;
  SD.register(D);
})();
