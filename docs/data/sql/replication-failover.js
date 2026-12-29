IA.register({
  track: 'sql',
  slug: 'replication-failover',
  title: 'Replication & failover',
  tagline: 'Making copies of your database is easy. The hard part comes when the primary dies. You must know <b>which commits each copy has</b>, and make sure only <b>one</b> node takes writes afterwards.',
  tldr: {
    problem: 'A single Postgres server is a single point of failure. Replicas fix that, but they raise new questions. Can a commit the client saw as OK be lost? Can a read see stale data? Can two nodes both believe they are the primary?',
    model: 'Everything starts from the <b>Write-Ahead Log (WAL)</b>. Physical replication ships WAL bytes to an identical standby. Logical replication decodes WAL into row changes for chosen tables. <code>synchronous_commit</code> decides how far a commit must travel before the client hears “OK”. Failover is a leader election plus <b>fencing</b>: stopping the old leader from taking writes.',
    hook: '“We have a replica, so we have a backup.” A replica replays a <code>DROP TABLE</code> within milliseconds. Backups and point-in-time recovery are a separate system.',
    facts: [
      { v: '5 levels', l: '<code>synchronous_commit</code>: off, local, remote_write, on (default), remote_apply' },
      { v: '-1', l: 'default <code>max_slot_wal_keep_size</code>: a replication slot may retain <b>unlimited</b> WAL' },
      { v: 'RPO / RTO', l: 'Recovery Point Objective: how much data you may lose. Recovery Time Objective: how long you may be down. Asynchronous replication means RPO &gt; 0' }
    ]
  },
  intro: {
    what: 'Postgres writes every change to a log, the <b>Write-Ahead Log (WAL)</b>, before it touches data files. <b>Replication</b> sends that log to other servers so they hold the same data. <b>Failover</b> is what happens when the main server dies: one copy is promoted, and the application reconnects to it. This page covers the kinds of replication, what “synchronous” really promises, and how failover goes wrong.',
    analogy: { icon: '📓', title: 'A ship’s logbook, copied by radio', text: 'The captain writes every event in the logbook. Then the captain radios each line to a second ship that keeps an identical book. Suppose the captain confirms an order before the radio message arrives, and then the ship sinks. The second book is missing that line. And if only the radio breaks, two captains may each think they command the fleet.' },
    steps: [
      { t: 'The primary writes WAL', d: 'Every commit becomes a WAL record with a position, the <b>Log Sequence Number (LSN)</b>. A single server already does this for crash recovery.' },
      { t: 'A standby streams and replays it', d: 'A standby connects to the primary, receives WAL as it is produced and applies it. It also accepts read-only queries, which makes it a “hot standby”.', code: "-- on the primary\nSELECT application_name, state, sync_state, replay_lag\nFROM pg_stat_replication;" },
      { t: 'Choose how long a commit waits', d: 'By default, the client gets OK once the primary has flushed the commit to its own disk. That is asynchronous (async) replication. With a synchronous standby, the commit also waits for that standby.' },
      { t: 'Something decides who is primary', d: 'A cluster manager such as Patroni keeps a leader key in etcd, Consul or the Kubernetes API. Whoever holds the key is the primary. If the key expires, a standby takes it and promotes itself.' },
      { t: 'Backups are separate', d: 'A base backup plus the archived WAL lets you restore to any second in the past. This is point-in-time recovery (PITR). Replicas cannot do that.' }
    ],
    terms: [
      ['WAL / LSN', 'The write-ahead log, and a byte position in it. “The replica is at LSN X” means it has everything up to X.'],
      ['standby / replica', 'A server that replays the primary’s WAL. “Hot” means it also answers read-only queries.'],
      ['replication slot', 'A bookmark on the primary: “do not delete WAL after this point, a consumer still needs it.”'],
      ['RPO / RTO', 'Recovery point objective (data you may lose) and recovery time objective (downtime you accept).'],
      ['split-brain', 'Two nodes accept writes at once. Their histories diverge and cannot be merged automatically.'],
      ['fencing', 'Making sure the old primary cannot take writes: demote it, cut it off, or power it down.'],
      ['timeline', 'A history branch. Each promotion starts a new timeline, so Postgres can tell old and new histories apart.']
    ]
  },
  visual: {
    title: 'One commit, one failover, four outcomes',
    caption: 'Pick a mode, then press Play or Step. The primary loses its network mid-commit. Watch where LSN 101 is, who holds the leader key, and what the client sees after reconnecting. The “no fencing” mode shows split-brain.'
  },
  gotchas: [
    { trap: 'Treating “on” as “on a replica”', code: `SHOW synchronous_commit;          -- on\nSHOW synchronous_standby_names;   -- (empty)`, why: '<code>synchronous_commit = on</code> waits for a standby only when <code>synchronous_standby_names</code> names one. With the list empty, <code>on</code>, <code>remote_write</code>, <code>remote_apply</code> and <code>local</code> all behave the same. They wait for the local flush only.', fix: 'Set <code>synchronous_standby_names</code>, for example <code>\'ANY 1 (pg_b, pg_c)\'</code> for a quorum. Then check <code>sync_state</code> in <code>pg_stat_replication</code>.' },
    { trap: 'One synchronous standby', why: 'When the only synchronous standby goes away, every commit waits for an acknowledgement that never comes. Writes hang. You bought durability and paid with availability.', fix: '<ul><li>Use at least two candidates with quorum commit (<code>ANY 1 (a, b)</code>).</li><li>Or let Patroni manage the list in its synchronous mode.</li><li>Decide explicitly whether the cluster may fall back to async when no standby answers.</li></ul>' },
    { trap: 'Cancelling a commit that waits for sync', why: 'The commit record is already flushed <b>locally</b> when the wait starts. Suppose you cancel the wait, or the connection dies. The transaction is still committed on the primary, even though the client saw a warning or an error.', fix: 'Treat “connection lost during COMMIT” as <b>unknown</b>, not failed. Make writes idempotent with an idempotency key and a unique constraint, so a retry is safe.' },
    { trap: 'An abandoned replication slot', code: `SELECT slot_name, slot_type, active, wal_status,\n       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained\nFROM pg_replication_slots;`, why: 'A slot keeps WAL until its consumer confirms it. A stopped Debezium connector (a change data capture, or CDC, tool) or a deleted replica leaves its slot behind. Then <code>pg_wal</code> grows until the disk is full and the primary stops. A slot can also stop VACUUM from removing dead rows. A standby’s slot does it for all tables if <code>hot_standby_feedback</code> is on (<code>xmin</code>). A logical slot does it for the system catalogs only (<code>catalog_xmin</code>).', fix: '<ul><li>Monitor retained WAL per slot.</li><li>Cap it with <code>max_slot_wal_keep_size</code> (PG13+). A slot that falls too far behind is then invalidated instead of filling the disk.</li><li>On PG18+, <code>idle_replication_slot_timeout</code> also invalidates slots that stay unused too long.</li><li>Drop slots you no longer use.</li></ul>' },
    { trap: 'Logical replication does not copy the schema', why: 'Logical replication sends row changes for published tables. <b>Schema changes (DDL) are not replicated.</b> An <code>ADD COLUMN</code> on the publisher that the subscriber lacks stops replication with an error. Sequence values are not replicated either. PG19 (November 2026) can synchronize them on request, for example at cutover. UPDATE and DELETE need a replica identity, normally the primary key.', fix: '<ul><li>Apply additive DDL on the subscriber first, then on the publisher.</li><li>Before a cutover, bring sequences up to date on the target.</li><li>Give every published table a primary key.</li></ul>' },
    { trap: 'Measuring lag by time only', why: '<code>now() - pg_last_xact_replay_timestamp()</code> keeps growing on an idle primary, because there is nothing to replay. It reports “lag” when the standby is fully caught up.', fix: 'Compare LSNs instead: <code>pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)</code> on the primary. Or use the <code>write_lag / flush_lag / replay_lag</code> columns of <code>pg_stat_replication</code>.' },
    { trap: 'A fixed primary hostname in the JDBC URL', why: 'After failover, the old host is a standby or is gone. The pool keeps handing out dead or read-only connections. Writes fail with read_only_sql_transaction (25006): <code>cannot execute INSERT in a read-only transaction</code>.', fix: '<ul><li>Use a multi-host JDBC URL with <code>targetServerType=primary</code>, or a service name that follows the leader.</li><li>Keep Hikari <code>maxLifetime</code> and the TCP timeouts short, so the pool notices a failover quickly.</li></ul>' }
  ],
  scenarios: [
    { title: 'Primary disk full at 03:00, caused by a CDC connector',
      symptom: 'Writes fail with <code>could not write to file "pg_wal/…": No space left on device</code>. The data volume grew by 400 GB in two days, but table sizes are unchanged.',
      diagnose: `SELECT slot_name, active, wal_status,\n       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained\nFROM pg_replication_slots ORDER BY restart_lsn;`,
      cause: 'A Debezium CDC connector was paused for a schema change and never resumed. Its logical slot was inactive and pinned two days of WAL. <code>max_slot_wal_keep_size</code> was at its default of -1 (unlimited).',
      fix: '<ul><li>Resume or drop the slot, so the next checkpoint can remove the WAL.</li><li>Cap retention, and alert on retained bytes per slot.</li><li>Accept that an invalidated slot forces the consumer to re-snapshot. That is far cheaper than a primary outage.</li></ul>',
      fixCode: `SELECT pg_drop_replication_slot('debezium_orders');   -- if the consumer is gone\nALTER SYSTEM SET max_slot_wal_keep_size = '50GB';\nSELECT pg_reload_conf();` },
    { title: 'Failover worked, and 40 seconds of orders vanished',
      symptom: 'The primary’s host died. Patroni promoted a standby in under a minute. Customers hold order confirmations for orders that do not exist.',
      diagnose: `-- before the incident, on the primary\nSELECT application_name, sync_state,\n       pg_wal_lsn_diff(pg_current_wal_lsn(), flush_lsn) AS bytes_behind\nFROM pg_stat_replication;`,
      cause: 'Replication was asynchronous, and the standby was 40 seconds behind during a bulk import. Only the primary had the commits from that window. Promotion made the standby’s older history the truth.',
      fix: '<p>Decide the RPO per workload.</p><ul><li>For money: synchronous replication with a quorum of two standbys. Add a failover rule that only promotes a standby that is caught up.</li><li>For bulk jobs: throttle them on replication lag. Or run their transactions with <code>SET LOCAL synchronous_commit = off</code>, so they do not slow down everyone else.</li></ul>',
      fixCode: `ALTER SYSTEM SET synchronous_standby_names = 'ANY 1 (pg_b, pg_c)';\nSELECT pg_reload_conf();\n-- low-value writes can still opt out per transaction\nBEGIN;\nSET LOCAL synchronous_commit = off;\nINSERT INTO audit_log (msg) VALUES ('page viewed');\nCOMMIT;` },
    { title: 'Split-brain after a hand-written failover script',
      symptom: 'A network blip cut the link between two data centers. Both sites then served writes for six minutes. Order numbers collide, and some customers see different carts depending on the pod.',
      diagnose: `-- run on both nodes\nSELECT pg_is_in_recovery();           -- false on BOTH: two primaries\nSELECT timeline_id FROM pg_control_checkpoint();`,
      cause: 'The script promoted the standby when it could not ping the primary. The primary was healthy; only the link was down. Nothing fenced the old primary, and the pods in its data center kept writing to it.',
      fix: '<ul><li>Never promote on “I cannot see the primary”.</li><li>Use a manager with a quorum-based lock, such as Patroni with a 3-node etcd. The isolated side can then neither keep nor win the leader key, so it demotes itself.</li><li>Reconcile the diverged rows by hand.</li><li>Rebuild the losing node with <code>pg_rewind</code> or a fresh base backup.</li></ul>' },
    { title: 'A bad deploy deleted rows, and every replica had the same hole',
      symptom: 'A migration ran <code>DELETE FROM subscriptions WHERE plan_id = 3</code> with the wrong id. Nobody noticed for 25 minutes.',
      cause: 'Replicas replayed the delete immediately. Replication protects against a lost machine, not against a wrong statement.',
      fix: 'Use point-in-time recovery. Restore the last base backup to a <b>new</b> server, and replay archived WAL up to the moment before the delete. Then copy the rows back. Rehearse this, because restore time dominates the RTO.',
      fixCode: `# postgresql.conf of the restored copy (PG12+), plus an empty recovery.signal file\nrestore_command = 'pgbackrest --stanza=main archive-get %f "%p"'\nrecovery_target_time = '2026-11-20 14:31:00+00'\nrecovery_target_action = 'pause'`, lang: 'bash' }
  ],
  puzzles: [
    { kind: 'concept', q: '<code>synchronous_commit = on</code>, <code>synchronous_standby_names = \'\'</code>, one streaming standby. The primary’s disk dies right after a client got OK. Is that commit on the standby?', options: ['Yes, “on” waits for the standby flush', 'Not guaranteed: with no synchronous standby named, “on” waits only for the local flush', 'Yes, streaming replication is always synchronous', 'No, standbys only receive WAL at checkpoints'], answer: 1, explain: 'A standby is synchronous only if <code>synchronous_standby_names</code> names it. Otherwise it is async, and <code>on</code> means “flushed on the primary”.' },
    { kind: 'concept', q: 'Which level lets a read on the standby see a row immediately after the commit returns?', options: ['on', 'remote_write', 'remote_apply', 'local'], answer: 2, explain: 'With <code>remote_write</code>, the standby has handed the WAL to its operating system. With <code>on</code>, it has flushed the WAL to disk. Only <b>remote_apply</b> waits until the standby has replayed it, so queries there see the row.' },
    { kind: 'concept', q: 'You set <code>synchronous_commit = off</code> for a logging table. The server crashes. What can happen?', options: ['The table can be corrupted', 'The last few commits can be lost, but the database stays consistent', 'Nothing: off only affects replicas', 'All rows since the last checkpoint are lost'], answer: 1, explain: 'With <code>off</code>, the commit returns before the WAL flush. A crash can lose the most recent transactions, within a short window tied to <code>wal_writer_delay</code>. It never makes the database inconsistent. You can set it per transaction.' },
    { kind: 'concept', q: 'A logical replication subscriber is switched off for a month. What happens on the publisher by default?', options: ['Nothing: the publisher forgets the subscriber', 'The slot keeps all WAL since then, and the disk fills up', 'Changes are buffered in shared memory', 'Autovacuum removes the slot after a week'], answer: 1, explain: 'A slot retains WAL until the consumer confirms it. <code>max_slot_wal_keep_size</code> defaults to -1 (unlimited). Cap it, alert on it, and drop unused slots.' },
    { kind: 'concept', q: 'You need to upgrade from PG15 to PG18 with minutes of downtime. Which replication type can connect the two?', options: ['Physical streaming replication', 'Logical replication', 'Either one', 'Neither: dump and restore only'], answer: 1, explain: 'Physical replication ships WAL bytes, so both sides must run the same major version. <b>Logical</b> replication sends row changes and works across major versions. That makes it the tool for near-zero-downtime upgrades.' },
    { kind: 'concept', q: 'A network partition isolates the primary from etcd and from the standbys. In a correct Patroni setup, what does the isolated primary do?', options: ['Keeps accepting writes until an operator intervenes', 'Demotes itself, because it cannot renew the leader key', 'Promotes itself to a new timeline', 'Shuts down the standbys'], answer: 1, explain: 'The leader key has a time to live (TTL). A primary that cannot renew it must assume another node will take it, so it demotes itself. This self-fencing is what prevents split-brain.' },
    { kind: 'concept', q: 'Someone ran <code>TRUNCATE orders</code> at 14:31. You have two synchronous standbys and nightly base backups with WAL archiving. What gets the data back?', options: ['Promote a standby', 'Point-in-time recovery to 14:30 on a new server', 'pg_rewind on the primary', 'Restart the primary with synchronous_commit = off'], answer: 1, explain: 'The standbys replayed the TRUNCATE too. Only a base backup plus archived WAL, replayed to a point right before the mistake, recovers the rows.' }
  ],
  interview: [
    { q: 'Physical vs logical replication: what is the difference and when do you use each?', a: '<p><b>Physical (streaming)</b> replication ships WAL bytes. The standby is a block-for-block copy of the <i>whole cluster</i>. It is read-only and must run the same major version. Use it for high availability and read scaling.</p><p><b>Logical</b> replication decodes WAL into row changes for <i>published tables</i> (<code>CREATE PUBLICATION</code> / <code>CREATE SUBSCRIPTION</code>, PG10+). The subscriber is a normal writable database. It may run another major version or have extra indexes. Use it for major-version upgrades, moving a few tables, and change data capture. It needs <code>wal_level = logical</code>. (On PG19+, <code>replica</code> is enough: the server enables logical decoding when it is needed.)</p>', fu: 'What does logical replication not carry? (Schema changes (DDL); sequence values, before PG19’s sequence synchronization. Rows without a replica identity cannot be updated or deleted.)', lvl: 'core' },
    { q: 'Explain the synchronous_commit levels.', a: '<ul><li><b>off</b>: return before the local WAL flush. A crash can lose the latest commits, but causes no corruption.</li><li><b>local</b>: wait for the local flush only, even if a synchronous standby exists.</li><li><b>remote_write</b>: also wait until the standby has handed the WAL to its operating system. This survives a Postgres crash on the standby, not an OS crash.</li><li><b>on</b> (default): wait until the standby has flushed the WAL to disk.</li><li><b>remote_apply</b>: wait until the standby has replayed it, so queries there can see it.</li></ul><p>The remote levels apply only when <code>synchronous_standby_names</code> is set. You can change the setting per transaction.</p>', lvl: 'core' },
    { q: 'What is a replication slot, and why is it dangerous?', a: '<p>A slot records how far a consumer has read. The primary keeps all WAL after that point. So a standby or CDC consumer can always resume where it stopped.</p><p>The danger is an inactive slot. WAL accumulates without limit (<code>max_slot_wal_keep_size = -1</code>) until the disk fills. The slot’s <code>xmin</code> (or <code>catalog_xmin</code> for a logical slot, which affects only system catalogs) can also stop VACUUM from removing dead rows.</p><p>Monitor <code>pg_replication_slots</code> (<code>active</code>, <code>wal_status</code>, retained bytes) and cap retention.</p>', fu: 'What happens to logical slots at failover? (Before PG17 they did not exist on the standby. PG17+ can synchronize failover-enabled slots with <code>sync_replication_slots</code>.)', lvl: 'deep' },
    { q: 'A user saves, then sees old data. Explain and fix.', a: '<p>The read went to an async standby that had not replayed the write yet. Fixes, from cheap to strict:</p><ul><li>Send that user’s reads to the primary for a few seconds after a write.</li><li>Remember the commit LSN, and wait until the standby’s <code>pg_last_wal_replay_lsn()</code> passes it.</li><li>Commit with <code>remote_apply</code>.</li></ul><p>The routing patterns are shown on <a href="postgres-in-production.html">Postgres in production</a>.</p>', lvl: 'core' },
    { q: 'How does Patroni-style automatic failover work?', a: '<p>Each node runs an agent next to Postgres. The agents share a distributed configuration store (DCS): etcd, Consul, ZooKeeper or the Kubernetes API. The primary holds a <b>leader key with a time to live (TTL)</b> and keeps renewing it. If it stops renewing, the key expires. The healthy standbys then race to create it, and only one create can succeed. The winner promotes; the others re-point to it. A primary that cannot renew the key demotes itself, which is the fencing. Clients find the leader through a proxy, DNS or a multi-host connection string.</p>', fu: 'Why three etcd nodes and not two? (Decisions need a majority. With three nodes, the minority side of a partition can neither keep nor take the key.)', lvl: 'deep' },
    { q: 'What is split-brain and how do you prevent it?', a: '<p>Two nodes accept writes for the same data. Their histories diverge, and unique keys and sequences collide. Prevention needs both of these:</p><ul><li>A quorum-based decision about who leads, so at most one side of a partition can win.</li><li><b>Fencing</b>, so the old leader stops before or as the new one starts. Options: self-demotion when the lease is lost, a watchdog that resets a hung node, or cutting its network or storage.</li></ul>', lvl: 'core' },
    { q: 'After failover, how does the old primary rejoin?', a: '<p>Promotion starts a new <b>timeline</b>. The old primary may contain WAL that the new one never received, so it cannot follow the new primary as it is. <code>pg_rewind</code> finds the point where the histories diverged and copies the changed blocks back from the new primary. It needs <code>wal_log_hints = on</code> or data checksums (on by default for new clusters since PG18). Otherwise, rebuild the node from a fresh <code>pg_basebackup</code>.</p>', lvl: 'deep' },
    { q: 'Is a replica a backup? Describe point-in-time recovery.', a: '<p>No. A replica faithfully replays mistakes. Point-in-time recovery (PITR) needs a <b>base backup</b> and a continuous <b>WAL archive</b> (<code>archive_mode</code> + <code>archive_command</code>), usually through pgBackRest, Barman or WAL-G. To recover:</p><ol><li>Restore the base backup.</li><li>Set <code>restore_command</code> and a target such as <code>recovery_target_time</code>.</li><li>Create <code>recovery.signal</code> (PG12+) and start the server.</li></ol><p>Postgres then replays WAL up to the target. RPO depends on how often WAL segments reach the archive. RTO is restore time plus replay time, so test it.</p>', lvl: 'core' },
    { q: 'Why can a long query on a standby be cancelled?', a: '<p>Replay may need to remove row versions, or take locks, that the query still depends on. The standby waits up to <code>max_standby_streaming_delay</code>. Then it cancels the query with serialization_failure (40001): “conflict with recovery”. <code>hot_standby_feedback = on</code> tells the primary to keep those rows, at the price of bloat on the primary. A dedicated reporting replica with a longer delay is often cleaner. See <a href="mvcc-vacuum.html">MVCC & VACUUM</a>.</p>', lvl: 'deep' },
    { q: 'How do you monitor replication health?', a: '<ul><li><b>On the primary</b>: <code>pg_stat_replication</code> (state, <code>sync_state</code>, the sent, write, flush and replay LSNs, and the three lag columns). Also <code>pg_replication_slots</code> (inactive slots, retained WAL, <code>wal_status</code>).</li><li><b>On the standby</b>: <code>pg_is_in_recovery()</code>, <code>pg_last_wal_receive_lsn()</code>, <code>pg_last_wal_replay_lsn()</code>.</li><li><b>Alerts</b>: lag in bytes, inactive slots, archive failures (<code>pg_stat_archiver</code>), and the number of connected standbys.</li></ul>', lvl: 'core' },
    { q: 'Sync replication across regions: what do you trade?', a: '<p>Every commit pays at least one round trip to the other region. Write latency rises by tens of milliseconds, and throughput per connection falls. If the link drops, commits hang, unless you allow a fallback to async. That fallback brings back the risk of data loss. A common design: sync within a region (across zones) and async to the second region. Then state the RPO for a full regional loss.</p>', lvl: 'deep' }
  ],
  code: [
    { title: 'JDBC that follows the primary', lang: 'yaml', code: `spring:
  datasource:
    # pgJDBC tries the hosts in order and keeps the one that is a primary
    url: jdbc:postgresql://pg-a:5432,pg-b:5432,pg-c:5432/shop?targetServerType=primary&connectTimeout=3&socketTimeout=30
    hikari:
      max-lifetime: 600000        # recycle connections, so a failover is noticed
      connection-timeout: 3000
      validation-timeout: 1000`, note: 'A second DataSource with <code>targetServerType=preferSecondary</code> serves read-only work. After a failover, in-flight transactions fail. Retry only the ones that are idempotent.' },
    { title: 'Lag and slots: the two queries to alert on', lang: 'sql', code: `-- primary: how far behind is each standby, in bytes and in time?
SELECT application_name, state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS replay_bytes_behind,
       write_lag, flush_lag, replay_lag
FROM pg_stat_replication;

-- primary: which slot is holding WAL?
SELECT slot_name, slot_type, active, wal_status,
       pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) AS retained_bytes
FROM pg_replication_slots
ORDER BY retained_bytes DESC NULLS LAST;` },
    { title: 'Logical replication for a major-version upgrade', lang: 'sql', code: `-- old cluster (publisher), wal_level = logical
CREATE PUBLICATION upgrade_pub FOR ALL TABLES;

-- new cluster (subscriber): load the schema first (pg_dump --schema-only)
CREATE SUBSCRIPTION upgrade_sub
  CONNECTION 'host=old-primary dbname=shop user=repl'
  PUBLICATION upgrade_pub;          -- copies existing rows, then streams changes

-- cutover: stop writes on the old side, wait until the subscriber has caught up,
-- bring sequences up to date on the new side, repoint the application`, note: 'Run no DDL on the publisher while this runs, unless you apply it on the subscriber first.' },
    { title: 'Durability per transaction', lang: 'java', code: `@Transactional
public void recordPageView(PageView v) {
    // cheap, replaceable data: do not wait for the WAL flush or the standby
    jdbc.execute("SET LOCAL synchronous_commit = off");
    jdbc.update("INSERT INTO page_views (user_id, path) VALUES (?, ?)", v.userId(), v.path());
}

@Transactional
public void capturePayment(Payment p) {
    // money: wait until the synchronous standby has it (the cluster default here)
    jdbc.update("INSERT INTO payments (id, order_id, amount) VALUES (?, ?, ?) ON CONFLICT (id) DO NOTHING",
                p.id(), p.orderId(), p.amount());
}`, note: '<code>SET LOCAL</code> ends with the transaction, so it is safe with a connection pool. The <code>ON CONFLICT</code> clause makes a retry harmless when the outcome of a commit is unknown.' }
  ]
});
