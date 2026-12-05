IA.register({
  track: 'sql',
  slug: 'redis-internals',
  title: 'Redis internals & cluster',
  tagline: 'Redis is an <b>in-memory data-structure server</b>. One thread executes every command, so each command is atomic and fast. It persists with <b>RDB snapshots</b> and/or an <b>append-only file (AOF)</b>, replicates <b>asynchronously</b>, and shards across <b>16384 hash slots</b>. Most incidents come from big keys, hot keys, surprise evictions and locks that assume more than Redis promises.',
  lang: 'java',
  tldr: {
    problem: 'Teams treat Redis as “a fast map”. Then <code>KEYS *</code> blocks every client, and out-of-memory (OOM) errors appear under <code>noeviction</code>. Writes vanish after a failover, a cluster rejects multi-key commands with CROSSSLOT, and two clients hold the same lock.',
    model: 'Commands run one at a time on a single main thread, against in-memory structures (strings, hashes, lists, sets, sorted sets, streams…). Durability is optional (RDB/AOF). Replication is asynchronous. Cluster mode maps each key to a slot with <code>CRC16(key) mod 16384</code>, and each slot to one master.',
    hook: 'Because one thread runs every command, <b>one slow command stalls every client</b>. An O(N) call on a 2-million-member set is an outage, not a slow query.',
    facts: [
      { v: '16384', l: 'hash slots in Redis Cluster. slot = CRC16(key) mod 16384. If the key has a {hash tag}, only that part is hashed.' },
      { v: '6.0', l: 'Redis version that added optional I/O threads (io-threads) for socket reads and writes. Command execution stays single-threaded.' },
      { v: '512 MB', l: 'maximum size of a single string value (and of a key name)' }
    ]
  },
  intro: {
    what: '<b>Redis</b> keeps all data in RAM and offers ready-made data structures: strings, hashes, lists, sets, sorted sets, streams and more. You send a command like <code>INCR views:42</code>, and it runs at once, one command at a time. That suits caches, counters, rate limits, leaderboards, sessions and queues. To grow past one machine, <b>Redis Cluster</b> splits keys into 16384 slots spread over several masters.',
    analogy: { icon: '🧑‍🍳', title: 'One very fast chef', text: 'A single chef cooks every order in sequence, so no two dishes collide. Orders are tiny, so the line moves fast. But if someone orders a dish that takes ten minutes, everyone waits.' },
    steps: [
      { t: 'Pick the structure for the question', d: 'Counter → string with <code>INCR</code>. Object fields → hash. Leaderboard → sorted set. Approximate unique visitors → HyperLogLog. Event log with consumer groups → stream.', code: 'INCR page:42:views\nZADD leaderboard 1500 "ana"\nZREVRANGE leaderboard 0 9 WITHSCORES', lang: 'text' },
      { t: 'Every command is atomic', d: 'One thread executes commands, so <code>INCR</code> never loses an update. A <code>MULTI/EXEC</code> transaction or a Lua script runs as one uninterrupted unit.' },
      { t: 'Decide how much you can lose', d: 'RDB snapshots lose everything since the last snapshot. AOF with <code>appendfsync everysec</code> loses about a second. Or treat Redis as a pure cache and accept losing all of it.' },
      { t: 'Decide what happens when memory is full', d: '<code>maxmemory-policy</code> decides. For a cache, use <code>allkeys-lru</code> or <code>allkeys-lfu</code>. For data you must not lose, use <code>noeviction</code>: writes fail instead.' },
      { t: 'Scale out with slots', d: 'Cluster hashes each key to one of 16384 slots, and each master owns a range of slots. Keys used together in one command must share a slot. Use a hash tag like <code>{user:42}:cart</code>.' }
    ],
    widget: 'redis-internals-intro',
    terms: [
      ['event loop', 'A single thread that waits for ready sockets and runs each command to completion before the next.'],
      ['RDB', 'Redis Database file: a point-in-time binary snapshot of the whole dataset, written by a forked child process.'],
      ['AOF', 'Append-only file: Redis logs every write command and replays the log on restart.'],
      ['hash slot', 'One of 16384 buckets. Every key maps to exactly one slot, and every slot to one master.'],
      ['hash tag', 'The part of a key inside <code>{…}</code>. Only it is hashed, so related keys land in the same slot.'],
      ['eviction', 'Removing keys when memory reaches <code>maxmemory</code>, following <code>maxmemory-policy</code>.']
    ]
  },
  visual: {
    title: 'Slot map: key → slot → master, then a failover',
    caption: 'Type a key to compute <code>CRC16(key) mod 16384</code> (the real XMODEM CRC16 that Redis uses) and see which master owns it. Add a <code>{hash tag}</code> to put keys in the same slot. Press <b>Fail master</b> to watch a replica get promoted and clients follow a <code>MOVED</code> redirect.'
  },
  gotchas: [
    { trap: '<code>KEYS *</code> (or <code>SMEMBERS</code>/<code>HGETALL</code> on a huge key) in production', code: 'KEYS session:*        -- O(N) over the whole keyspace, blocks every client\nSCAN 0 MATCH session:* COUNT 1000   -- incremental, cursor-based', lang: 'text', why: 'Commands run on one thread. An O(N) command over millions of items blocks every other client until it finishes. Latency spikes, and health checks fail.', fix: '<ul><li>Use <code>SCAN</code>, <code>HSCAN</code>, <code>SSCAN</code> or <code>ZSCAN</code>: they walk the data in small batches.</li><li>Block dangerous commands with access control lists (ACLs).</li><li>Watch <code>SLOWLOG GET</code>.</li></ul>' },
    { trap: 'Big keys', why: '<ul><li>A 500 MB hash or a 10-million-entry list makes every full read slow.</li><li><code>DEL</code> blocks the thread while it frees the memory.</li><li>Migrating its slot stalls, and replicating it spikes bandwidth.</li></ul>', fix: '<ul><li>Split by sub-key (<code>user:42:events:2026-12</code>).</li><li>Delete with <code>UNLINK</code>, which frees memory in a background thread (4.0+).</li><li>Find offenders with <code>redis-cli --bigkeys</code> or <code>--memkeys</code>.</li></ul>' },
    { trap: 'Hot keys in a cluster', why: 'One key lives in one slot on one master. A viral product counter sends all its traffic to that node while the others idle. Adding nodes does not help.', fix: '<ul><li>Cache it in the app (client-side caching with RESP3 tracking, 6.0+, or a local near-cache).</li><li>Copy the key under N suffixes and read a random copy.</li><li>Shard counters and sum them on read.</li><li>Find hot keys with <code>redis-cli --hotkeys</code> (needs an LFU policy).</li></ul>' },
    { trap: '<code>noeviction</code> on a cache (the default policy)', why: 'The default is <code>maxmemory-policy noeviction</code>. Once memory reaches <code>maxmemory</code>, every write returns <code>OOM command not allowed</code>. Apps that use Redis as a cache start failing instead of missing.', fix: 'For caches, set <code>allkeys-lru</code> (evict the least recently used key) or <code>allkeys-lfu</code> (least frequently used). <code>volatile-*</code> policies only consider keys with a time-to-live (TTL). If no key has one, they behave like <code>noeviction</code>.' },
    { trap: 'Multi-key commands across slots', code: 'MGET user:1 user:2      -- (error) CROSSSLOT Keys in request don\'t hash to the same slot\nMGET {user}:1 {user}:2  -- same slot (but now ALL users are on one slot: a hot spot)', lang: 'text', why: 'In cluster mode, a multi-key command, transaction or Lua script must only touch keys in one slot.', fix: 'Hash-tag the entity, not the type: <code>{user:42}:profile</code>, <code>{user:42}:cart</code>. A constant tag puts everything on one node.' },
    { trap: 'Assuming acknowledged writes survive failover', why: 'Replication is asynchronous. The master replies OK, then crashes before the replica receives the write. The replica is promoted, and the write is gone. <code>WAIT</code> shrinks that window but does not make Redis strongly consistent.', fix: 'Keep data you cannot lose in another system of record, or accept the window. Set <code>min-replicas-to-write</code> so a cut-off master stops accepting writes soon.' },
    { trap: 'Locks with <code>SETNX</code> + <code>EXPIRE</code> or a plain <code>DEL</code> to release', why: 'Two separate commands are not atomic. A crash between them leaves a lock with no expiry, held forever. And a plain <code>DEL</code> can remove someone else’s lock: yours expired during a garbage-collection (GC) pause, and another client took it.', fix: 'Acquire with <code>SET lock:k &lt;random&gt; NX PX 30000</code>. Release with a Lua script that deletes only if the value still matches. For correctness, add a <b>fencing token</b>: an increasing number the protected resource checks.' }
  ],
  scenarios: [
    { title: 'Latency spikes to 2 s every few minutes',
      symptom: 'p99 latency for all Redis calls jumps, then recovers. Average CPU on the Redis host is low.',
      diagnose: 'SLOWLOG GET 10        // HGETALL cart:* takes 1.8 s\nredis-cli --bigkeys   // finds a 3-million-field hash',
      cause: 'A batch job reads one giant hash with an O(N) command. That blocks the single command thread until it finishes, so every client waits.',
      fix: '<ul><li>Split the hash by sub-key.</li><li>Read with <code>HSCAN</code> and delete with <code>UNLINK</code>.</li><li>Alert on slowlog entries and key size.</li></ul>' },
    { title: 'Two workers processed the same payment',
      symptom: 'A Redis lock guarded the job. Yet the logs show both workers inside the critical section.',
      cause: 'Worker A took the lock with a 10 s TTL, then paused 15 s in a full GC. The lock expired, and B acquired it. A woke up and carried on, unaware. A failover that loses the lock key gives the same result.',
      fix: '<ul><li>Make the protected write idempotent or fenced. Take an increasing token with the lock (e.g. <code>INCR lock:pay:fence</code>). The database rejects writes with an older token (<code>UPDATE … WHERE fence &lt; :token</code>).</li><li>For true mutual exclusion, use a consensus store (etcd, ZooKeeper) or database row locks.</li></ul>',
      fixCode: '-- acquire\nSET lock:pay:42 3f9c… NX PX 30000\nINCR lock:pay:42:fence        -- → 118, pass with the write\n-- release (Lua, atomic compare-and-delete)\nif redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end', lang: 'lua' },
    { title: 'Cache stops working after a deploy: “OOM command not allowed”',
      symptom: 'Every <code>SET</code> call fails. Reads still work.',
      cause: 'A new code path wrote keys without a TTL. Memory reached <code>maxmemory</code>, and the policy was the default <code>noeviction</code>. (<code>volatile-lru</code> with no TTL keys left fails the same way.)',
      fix: '<ul><li>Set <code>maxmemory-policy allkeys-lfu</code> on the cache instance.</li><li>Always set TTLs.</li><li>Keep cache data and durable data in separate instances.</li></ul>' },
    { title: 'Cluster: one shard at 95% CPU, others at 10%',
      symptom: 'Adding shards did not help.',
      cause: 'Keys were tagged <code>{session}:&lt;id&gt;</code>, so every session hashed to the same slot. Separately, one hot feature-flag key took 40% of reads.',
      fix: '<ul><li>Tag by entity (<code>{session:&lt;id&gt;}</code>), or drop the tag.</li><li>Serve the flag from a local cache, invalidated by client-side tracking.</li><li>Or read it from replicas (<code>READONLY</code>) if staleness is acceptable.</li></ul>' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Which two keys are guaranteed to be in the same cluster slot?', options: ['<code>user:42:cart</code> and <code>user:42:profile</code>', '<code>{user:42}:cart</code> and <code>{user:42}:profile</code>', '<code>{}user:42</code> and <code>user:42</code>', '<code>user:{42}</code> and <code>order:{43}</code>'], answer: 1, explain: 'Redis hashes only the text between the first <code>{</code> and the next <code>}</code>, if that text is non-empty. Both keys hash <code>user:42</code>. An empty tag <code>{}</code> is ignored, so the whole key is hashed.' },
    { kind: 'concept', q: 'Redis 7 with <code>io-threads 4</code>. How many threads execute commands against the dataset?', options: ['4', '5', '1', 'One per client connection'], answer: 2, explain: 'I/O threads only read and parse requests and write replies. Command execution stays on the main thread, which is why commands remain atomic. Background threads also exist for <code>UNLINK</code>, AOF fsync and closing files.' },
    { kind: 'concept', q: '<code>maxmemory-policy volatile-lru</code>, memory is full, and no key has a TTL. A <code>SET</code> arrives. What happens?', options: ['The least recently used key is evicted', 'The SET fails with an OOM error', 'Redis swaps to disk', 'Redis evicts a random key'], answer: 1, explain: '<code>volatile-*</code> policies only evict keys that have an expiry. With no candidates, Redis behaves like <code>noeviction</code> and rejects writes.' },
    { kind: 'concept', q: 'A client sends <code>GET k</code> to node A during resharding. The slot of <code>k</code> is migrating from A to B, and <code>k</code> has already moved. A replies <code>-ASK 3999 B</code>. What should the client do?', options: ['Update its slot map so slot 3999 → B permanently', 'Send <code>ASKING</code> then <code>GET k</code> to B, once, without updating the map', 'Retry on A until migration ends', 'Return an error'], answer: 1, explain: '<code>ASK</code> is a one-off redirect during a migration. <code>MOVED</code> means another node now owns the slot for good, and the client should update its map.' },
    { kind: 'concept', q: 'Which structure answers “approximately how many unique visitors today?” in 12 KB regardless of count?', options: ['Set', 'Sorted set', 'HyperLogLog', 'Bitmap'], answer: 2, explain: 'HyperLogLog (<code>PFADD</code>/<code>PFCOUNT</code>) uses at most ~12 KB per key, with ~0.81% standard error. A set is exact but grows with every member. A bitmap needs dense integer ids.' },
    { kind: 'concept', q: 'AOF with <code>appendfsync everysec</code>, RDB disabled. The machine loses power. Typical worst-case loss?', options: ['Nothing', 'About 1 second of writes (can be a bit more if fsync lags)', 'Everything since the last BGREWRITEAOF', 'Everything since the last restart'], answer: 1, explain: 'Writes go to the OS buffer at once, and a background thread forces them to disk (fsync) once per second. <code>always</code> fsyncs every write, which is slow. <code>no</code> leaves it to the OS, often ~30 s.' },
    { kind: 'concept', q: 'Why is Redlock criticized for correctness-critical locks?', options: ['It needs 16384 nodes', 'It relies on bounded clock drift and process pauses; without fencing tokens a paused client can act after its lock expired', 'Lua is not atomic', 'SET NX is not atomic'], answer: 1, explain: 'Martin Kleppmann’s critique: GC pauses, clock jumps and network delay can let two clients both believe they hold the lock. Redlock provides no increasing fencing token. It is fine for efficiency locks, not for safety.' }
  ],
  interview: [
    { lvl: 'core', q: 'Why is Redis fast if it is single-threaded?', a: '<ul><li>Everything is in memory, in compact, specialized data structures.</li><li>One event loop (epoll/kqueue) serves thousands of sockets, with no locks or context switches.</li><li>Most commands are O(1) or O(log N), so one core does hundreds of thousands of ops/s.</li><li>Pipelining (sending many commands without waiting) spreads round-trip cost.</li></ul><p>Since 6.0, optional I/O threads take socket reads, writes and parsing off the main thread. Execution stays single-threaded, which keeps every command atomic.</p>', fu: 'What breaks this model? (O(N) commands, big keys, Lua scripts that loop, and fork latency on huge datasets.)' },
    { lvl: 'core', q: 'Pick a data structure: leaderboard, rate limiter, unique daily visitors, recent activity feed, job queue.', a: '<ul><li>Leaderboard: sorted set (<code>ZADD</code>, <code>ZREVRANGE</code>, <code>ZRANK</code>, O(log N)).</li><li>Rate limiter: <code>INCR</code> + <code>EXPIRE</code> per window. Or a sorted set of timestamps for a sliding window, or a token bucket in Lua.</li><li>Unique visitors: HyperLogLog (approximate), or a bitmap keyed by integer user id (exact, <code>BITCOUNT</code>).</li><li>Feed: capped list (<code>LPUSH</code> + <code>LTRIM</code>).</li><li>Queue: a stream with consumer groups (<code>XADD</code>, <code>XREADGROUP</code>, <code>XACK</code>, a pending list for retries), not a plain list.</li></ul>' },
    { lvl: 'core', q: 'RDB vs AOF?', a: '<ul><li><b>RDB</b>: a periodic snapshot written by a forked child, using copy-on-write. Compact, with fast restarts. You lose writes since the last snapshot. Forking a large dataset can pause the main thread, and memory grows for every page written during the snapshot.</li><li><b>AOF</b>: logs every write. <code>appendfsync everysec</code> loses ~1 s. Redis rewrites it in the background to keep it compact. Since 7.0 it is multi-part: a base file plus incremental files.</li></ul><p>Common choices: both, or AOF with an RDB preamble. For a pure cache, neither.</p>' },
    { lvl: 'core', q: 'Explain the eviction policies.', a: '<ul><li><code>noeviction</code> (default): writes fail at maxmemory.</li><li><code>allkeys-lru</code>/<code>allkeys-lfu</code>/<code>allkeys-random</code>: may evict any key.</li><li><code>volatile-lru</code>/<code>volatile-lfu</code>/<code>volatile-random</code>/<code>volatile-ttl</code>: only keys with an expiry. <code>volatile-ttl</code> evicts the key closest to expiring.</li></ul><p>Redis <b>approximates</b> LRU and LFU by sampling a few keys (<code>maxmemory-samples</code>, default 5). Use <code>allkeys-lfu</code> for cache workloads where a few keys get most hits.</p>' },
    { lvl: 'core', q: 'How does Redis Cluster shard data?', a: '<ul><li>16384 hash slots: <code>slot = CRC16(key) mod 16384</code>, hashing only the hash tag if present.</li><li>Each master owns a set of slots, and replicas follow masters. Clients cache the slot map.</li><li>A node that does not own the slot replies <code>MOVED slot host:port</code> (permanent: update the map). During a migration it replies <code>ASK</code> (one-off: resend with <code>ASKING</code> first).</li><li>Nodes gossip on a cluster bus. If a majority of masters mark a master as failing, its replica is promoted.</li><li>Multi-key operations need all keys in one slot. Only database 0 exists (Valkey 9.0+ allows numbered databases in cluster mode).</li></ul>', fu: 'Why 16384 and not 65536? (The slot bitmap in heartbeat messages is then 2 KB. The authors expect clusters well under 1000 masters.)' },
    { lvl: 'deep', q: 'Sentinel vs Cluster?', a: '<ul><li><b>Sentinel</b>: high availability for one master plus replicas, with no sharding. Several sentinel processes monitor the master. When a quorum agrees it is down, they elect one sentinel to promote a replica. Clients ask sentinels for the current master address.</li><li><b>Cluster</b>: sharding plus built-in failover, with no separate sentinels. It limits multi-key operations to one slot and needs cluster-aware clients.</li></ul><p>Pick Sentinel when the data fits on one node.</p>' },
    { lvl: 'deep', q: 'Can a Redis failover lose acknowledged writes?', a: '<p>Yes. Replication is asynchronous: the master acknowledges, then streams to replicas. If it dies before a replica got the write, the promoted replica does not have it. During a network partition, a master on the minority side can accept writes for up to <code>cluster-node-timeout</code>. Those writes are discarded when it rejoins. <code>WAIT numreplicas timeout</code> narrows the gap but does not close it, because there is no consensus. <code>min-replicas-to-write</code> limits how long a cut-off master keeps accepting writes.</p>' },
    { lvl: 'deep', q: 'How do you implement a distributed lock with Redis, and what are its limits?', a: '<ul><li>Acquire: <code>SET key &lt;unique-value&gt; NX PX &lt;ttl&gt;</code> (atomic).</li><li>Release: a Lua script that <code>DEL</code>s only if the value matches.</li><li>Extend: compare, then <code>PEXPIRE</code>, in one script.</li></ul><p>Limits: the lock is a lease. GC pauses or slow networks let the holder outlive it, and an asynchronous failover can lose the key. <b>Redlock</b> (a majority of N independent masters) survives node failure but still depends on timing assumptions. For safety-critical mutual exclusion, add <b>fencing tokens</b> that the resource checks. Or use a consensus system (etcd, ZooKeeper) or a database lock.</p>' },
    { lvl: 'deep', q: 'Big keys and hot keys: how do you find and fix them?', a: '<ul><li>Find: <code>redis-cli --bigkeys</code>/<code>--memkeys</code>, <code>MEMORY USAGE key</code>, <code>SLOWLOG</code>, <code>--hotkeys</code> (LFU policy only), <code>LATENCY DOCTOR</code>.</li><li>Fix big keys: split them into buckets. Delete with <code>UNLINK</code> or the <code>lazyfree-lazy-*</code> settings.</li><li>Fix hot keys: a local near-cache (RESP3 client-side tracking), copies under random suffixes, reads from replicas, or sharded counters.</li></ul>' },
    { lvl: 'deep', q: 'Cache patterns and stampede protection with Redis?', a: '<p>Cache-aside is the most common pattern. Read Redis. On a miss, read the database and set the key with a TTL. On a write, delete the key. A stampede happens when a hot key expires and many concurrent misses hit the database together. Mitigations:</p><ul><li>A short lock (<code>SET NX</code>), so one caller recomputes.</li><li>Random jitter on TTLs.</li><li>Early probabilistic refresh.</li><li>Serving the stale value while one caller refreshes.</li></ul><p>See <a href="../spring/caching.html">Spring caching</a> for the <code>@Cacheable</code> side and <a href="../azure/redis-cache.html">Azure Cache for Redis</a> for managed tiers.</p>' },
    { lvl: 'deep', q: 'What is Valkey and why does it exist?', a: '<ul><li>In March 2024, Redis Ltd. moved Redis 7.4+ from the BSD license to a dual source-available license (RSALv2/SSPLv1).</li><li>The Linux Foundation forked the last BSD version (7.2.4) as <b>Valkey</b>, backed by AWS, Google and others. AWS ElastiCache and Google Memorystore offer it.</li><li>Valkey is protocol-compatible. Valkey 8 reworked I/O threading for higher throughput.</li><li>Redis 8 (2025) added the open-source AGPLv3 as a third license option.</li></ul><p>The internals on this page apply to both.</p>' }
  ],
  code: [
    { title: 'Spring Data Redis: structures + atomic lock release', lang: 'java', code: `@Service
class LeaderboardService {
  private final StringRedisTemplate redis;
  LeaderboardService(StringRedisTemplate redis) { this.redis = redis; }

  void score(String user, double pts) {
    redis.opsForZSet().incrementScore("leaderboard", user, pts);     // ZINCRBY
  }
  Set<ZSetOperations.TypedTuple<String>> top10() {
    return redis.opsForZSet().reverseRangeWithScores("leaderboard", 0, 9);
  }

  // Lock: SET key token NX PX 30000, release only if we still own it
  private static final RedisScript<Long> RELEASE = RedisScript.of(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
      Long.class);

  boolean withLock(String key, Runnable work) {
    String token = UUID.randomUUID().toString();
    Boolean ok = redis.opsForValue().setIfAbsent(key, token, Duration.ofSeconds(30));
    if (!Boolean.TRUE.equals(ok)) return false;
    try { work.run(); return true; }
    finally { redis.execute(RELEASE, List.of(key), token); }
  }
}`, note: 'The lock is a lease, not a guarantee. Pair it with idempotent or fenced writes.' },
    { title: 'Cluster client config (Lettuce)', lang: 'yaml', code: `spring:
  data:
    redis:
      cluster:
        nodes: redis-0:6379,redis-1:6379,redis-2:6379
        max-redirects: 3          # follow MOVED/ASK
      lettuce:
        cluster:
          refresh:
            adaptive: true        # refresh slot map on MOVED / failover
            period: 30s`, note: 'Without topology refresh, clients keep sending requests to the dead master after a failover, until they time out.' }
  ]
});
