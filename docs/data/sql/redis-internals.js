IA.register({
  track: 'sql',
  slug: 'redis-internals',
  title: 'Redis internals & cluster',
  tagline: 'Redis is an <b>in-memory data-structure server</b>: one thread executes every command, so each command is atomic and fast. It persists with <b>RDB snapshots</b> and/or an <b>AOF log</b>, replicates <b>asynchronously</b>, and shards across <b>16384 hash slots</b>. Most incidents come from big keys, hot keys, eviction surprises and locks that assume more than Redis promises.',
  lang: 'java',
  tldr: {
    problem: 'Teams treat Redis as “a fast map”, then hit blocking <code>KEYS *</code>, OOM errors from <code>noeviction</code>, lost writes after a failover, CROSSSLOT errors in a cluster, and locks that two clients hold at once.',
    model: 'Commands run one at a time on a single main thread against in-memory structures (strings, hashes, lists, sets, sorted sets, streams…). Durability is optional (RDB/AOF). Replication is async. Cluster mode maps <code>CRC16(key) mod 16384</code> to a slot, and each slot to one master.',
    hook: 'Because one thread runs every command, <b>one slow command stalls every client</b>. An O(N) call on a 2-million-member set is an outage, not a slow query.',
    facts: [
      { v: '16384', l: 'hash slots in Redis Cluster; slot = CRC16(key) mod 16384, and only the {hash tag} part is hashed if present' },
      { v: '6.0', l: 'Redis version that added optional I/O threads (io-threads) for socket reads/writes; command execution stays single-threaded' },
      { v: '512 MB', l: 'maximum size of a single string value (and of a key name)' }
    ]
  },
  intro: {
    what: '<b>Redis</b> keeps all data in RAM and gives you ready-made data structures: strings, hashes, lists, sets, sorted sets, streams and more. You send a command like <code>INCR views:42</code> and it runs immediately, one command at a time. That makes it ideal for caches, counters, rate limits, leaderboards, sessions and queues. To grow past one machine, <b>Redis Cluster</b> splits keys into 16384 slots spread over several masters.',
    analogy: { icon: '🧑‍🍳', title: 'One very fast chef', text: 'A single chef cooks every order in sequence, so no two dishes collide. Orders are tiny, so the line moves fast. But if someone orders a dish that takes ten minutes, everyone waits.' },
    steps: [
      { t: 'Pick the structure for the question', d: 'Counter → string with <code>INCR</code>. Object fields → hash. Leaderboard → sorted set. Unique visitors (approx.) → HyperLogLog. Event log with consumer groups → stream.', code: 'INCR page:42:views\nZADD leaderboard 1500 "ana"\nZREVRANGE leaderboard 0 9 WITHSCORES', lang: 'text' },
      { t: 'Every command is atomic', d: 'One thread executes commands, so <code>INCR</code> never loses an update. <code>MULTI/EXEC</code> and Lua scripts run as one uninterrupted unit.' },
      { t: 'Decide how much you can lose', d: 'RDB snapshots lose everything since the last snapshot. AOF with <code>appendfsync everysec</code> loses about a second. Or treat Redis as a pure cache and lose all of it.' },
      { t: 'Decide what happens when memory is full', d: '<code>maxmemory-policy</code>: cache → <code>allkeys-lru</code>/<code>allkeys-lfu</code>. Data you must not lose → <code>noeviction</code> (writes fail instead).' },
      { t: 'Scale out with slots', d: 'Cluster hashes each key to one of 16384 slots; each master owns a range. Keys used together in one command must share a slot: use a hash tag like <code>{user:42}:cart</code>.' }
    ],
    widget: 'redis-internals-intro',
    terms: [
      ['event loop', 'A single thread that waits for ready sockets and runs each command to completion before the next.'],
      ['RDB', 'A point-in-time binary snapshot of the whole dataset, written by a forked child process.'],
      ['AOF', 'Append-only file: every write command is logged and replayed on restart.'],
      ['hash slot', 'One of 16384 buckets; every key maps to exactly one slot, and every slot to one master.'],
      ['hash tag', 'The part of a key inside <code>{…}</code>. Only it is hashed, so related keys land in the same slot.'],
      ['eviction', 'Removing keys when <code>maxmemory</code> is reached, according to <code>maxmemory-policy</code>.']
    ]
  },
  visual: {
    title: 'Slot map: key → slot → master, then a failover',
    caption: 'Type a key to compute <code>CRC16(key) mod 16384</code> (the real XMODEM CRC16 Redis uses) and see which master owns it. Add a <code>{hash tag}</code> to co-locate keys. Press <b>Fail master</b> to watch the replica get promoted and clients follow a <code>MOVED</code> redirect.'
  },
  gotchas: [
    { trap: '<code>KEYS *</code> (or <code>SMEMBERS</code>/<code>HGETALL</code> on a huge key) in production', code: 'KEYS session:*        -- O(N) over the whole keyspace, blocks every client\nSCAN 0 MATCH session:* COUNT 1000   -- incremental, cursor-based', lang: 'text', why: 'Commands run on one thread. An O(N) command over millions of items blocks every other client for its full duration; latency spikes and health checks fail.', fix: 'Use <code>SCAN</code>/<code>HSCAN</code>/<code>SSCAN</code>/<code>ZSCAN</code>. Rename or disable dangerous commands via ACLs. Watch <code>SLOWLOG GET</code>.' },
    { trap: 'Big keys', why: 'A 500 MB hash or a list with 10 million entries makes every full read slow, <code>DEL</code> blocks while freeing memory, migration of its slot stalls, and replication of it spikes bandwidth.', fix: 'Split by sub-key (<code>user:42:events:2026-12</code>). Delete with <code>UNLINK</code> (frees memory in a background thread, 4.0+). Find offenders with <code>redis-cli --bigkeys</code> / <code>--memkeys</code>.' },
    { trap: 'Hot keys in a cluster', why: 'One key lives in one slot on one master. A viral product counter sends all traffic to that one node while the others idle; adding nodes does not help.', fix: 'Client-side caching (RESP3 tracking, 6.0+) or a local near-cache; replicate the key under N suffixes and read a random one; shard counters and sum on read. Find hot keys with <code>redis-cli --hotkeys</code> (needs an LFU policy).' },
    { trap: '<code>noeviction</code> on a cache (the default policy)', why: 'With the default <code>maxmemory-policy noeviction</code>, once <code>maxmemory</code> is hit every write returns <code>OOM command not allowed</code>. Apps that use Redis as a cache start failing instead of missing.', fix: 'For caches set <code>allkeys-lru</code> or <code>allkeys-lfu</code>. <code>volatile-*</code> policies only consider keys with a TTL; if none have one they behave like <code>noeviction</code>.' },
    { trap: 'Multi-key commands across slots', code: 'MGET user:1 user:2      -- (error) CROSSSLOT Keys in request don\'t hash to the same slot\nMGET {user}:1 {user}:2  -- same slot (but now ALL users are on one slot: a hot spot)', lang: 'text', why: 'In cluster mode a multi-key command, transaction or Lua script must touch keys in one slot.', fix: 'Hash-tag the entity, not the type: <code>{user:42}:profile</code>, <code>{user:42}:cart</code>. Tagging by a constant puts everything on one node.' },
    { trap: 'Assuming acknowledged writes survive failover', why: 'Replication is asynchronous. The master replies OK, then crashes before the replica receives the write; the replica is promoted and the write is gone. <code>WAIT</code> reduces the window but does not make Redis strongly consistent.', fix: 'Keep the system of record elsewhere for data you cannot lose, or accept the window. Use <code>min-replicas-to-write</code> to stop a partitioned master accepting writes for long.' },
    { trap: 'Locks with <code>SETNX</code> + <code>EXPIRE</code> or a plain <code>DEL</code> to release', why: 'Two commands are not atomic (crash between them = lock forever). Deleting without checking the value removes someone else’s lock after yours expired during a GC pause.', fix: '<code>SET lock:k &lt;random&gt; NX PX 30000</code>; release with a Lua script that deletes only if the value matches. For correctness, add a <b>fencing token</b> checked by the resource.' }
  ],
  scenarios: [
    { title: 'Latency spikes to 2 s every few minutes',
      symptom: 'p99 for all Redis calls jumps, then recovers. CPU on the Redis host is low on average.',
      diagnose: '<code>SLOWLOG GET 10</code> shows <code>HGETALL cart:*</code> taking 1.8 s; <code>redis-cli --bigkeys</code> finds a 3-million-field hash.',
      cause: 'A batch job reads one giant hash with an O(N) command. The single command thread is blocked for its whole duration, so every client waits.',
      fix: 'Split the hash by sub-key, read with <code>HSCAN</code>, delete with <code>UNLINK</code>. Alert on slowlog entries and key size.' },
    { title: 'Two workers processed the same payment',
      symptom: 'A Redis lock guarded the job, yet the logs show both workers inside the critical section.',
      cause: 'Worker A took the lock with a 10 s TTL, then paused 15 s in a full GC. The lock expired, B acquired it, A woke up and continued, unaware. (A failover that loses the lock key gives the same result.)',
      fix: 'Make the protected write idempotent or fenced: take a monotonic token (e.g. <code>INCR lock:pay:fence</code>) with the lock and have the database reject writes with an older token (<code>UPDATE … WHERE fence &lt; :token</code>). For true mutual exclusion use a consensus store (etcd/ZooKeeper) or DB row locks.',
      fixCode: '-- acquire\nSET lock:pay:42 3f9c… NX PX 30000\nINCR lock:pay:42:fence        -- → 118, pass with the write\n-- release (Lua, atomic compare-and-delete)\nif redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) else return 0 end', lang: 'lua' },
    { title: 'Cache stops working after a deploy: “OOM command not allowed”',
      symptom: 'All <code>SET</code> calls fail; reads still work.',
      cause: 'A new code path wrote keys without TTL, memory reached <code>maxmemory</code>, and the policy was the default <code>noeviction</code> (or <code>volatile-lru</code> with no volatile keys left).',
      fix: 'Set <code>maxmemory-policy allkeys-lfu</code> for the cache instance, always set TTLs, and separate cache and durable data into different instances.' },
    { title: 'Cluster: one shard at 95% CPU, others at 10%',
      symptom: 'Adding shards did not help.',
      cause: 'Keys were tagged <code>{session}:&lt;id&gt;</code>, so every session hashed to the same slot. Separately, one hot feature-flag key took 40% of reads.',
      fix: 'Tag by entity (<code>{session:&lt;id&gt;}</code>) or drop the tag. Serve the flag from a local cache with client-side tracking invalidation, or read from replicas (<code>READONLY</code>) if staleness is acceptable.' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Which two keys are guaranteed to be in the same cluster slot?', options: ['<code>user:42:cart</code> and <code>user:42:profile</code>', '<code>{user:42}:cart</code> and <code>{user:42}:profile</code>', '<code>{}user:42</code> and <code>user:42</code>', '<code>user:{42}</code> and <code>order:{43}</code>'], answer: 1, explain: 'Only the substring between the first <code>{</code> and the next <code>}</code> is hashed, if non-empty. Both hash <code>user:42</code>. An empty tag <code>{}</code> is ignored, so the whole key is hashed.' },
    { kind: 'concept', q: 'Redis 7 with <code>io-threads 4</code>. How many threads execute commands against the dataset?', options: ['4', '5', '1', 'One per client connection'], answer: 2, explain: 'I/O threads only read/parse requests and write replies. Command execution stays on the main thread, which is why commands remain atomic. (Background threads also exist for <code>UNLINK</code>, AOF fsync and closing files.)' },
    { kind: 'concept', q: '<code>maxmemory-policy volatile-lru</code>, memory is full, and no key has a TTL. A <code>SET</code> arrives. What happens?', options: ['The least recently used key is evicted', 'The SET fails with an OOM error', 'Redis swaps to disk', 'Redis evicts a random key'], answer: 1, explain: '<code>volatile-*</code> policies only evict keys that have an expire. With no candidates, Redis behaves like <code>noeviction</code> and rejects writes.' },
    { kind: 'concept', q: 'A client sends <code>GET k</code> to node A during resharding; slot of <code>k</code> is migrating from A to B and <code>k</code> already moved. A replies <code>-ASK 3999 B</code>. What should the client do?', options: ['Update its slot map so slot 3999 → B permanently', 'Send <code>ASKING</code> then <code>GET k</code> to B, once, without updating the map', 'Retry on A until migration ends', 'Return an error'], answer: 1, explain: '<code>ASK</code> is a one-off redirect during migration. <code>MOVED</code> means the slot is now permanently owned elsewhere and the client should update its map.' },
    { kind: 'concept', q: 'Which structure answers “approximately how many unique visitors today?” in 12 KB regardless of count?', options: ['Set', 'Sorted set', 'HyperLogLog', 'Bitmap'], answer: 2, explain: 'HyperLogLog (<code>PFADD</code>/<code>PFCOUNT</code>) uses at most ~12 KB per key with ~0.81% standard error. A set is exact but grows with every member; a bitmap needs a dense integer id.' },
    { kind: 'concept', q: 'AOF with <code>appendfsync everysec</code>, RDB disabled. The machine loses power. Typical worst-case loss?', options: ['Nothing', 'About 1 second of writes (can be a bit more if fsync lags)', 'Everything since the last BGREWRITEAOF', 'Everything since the last restart'], answer: 1, explain: 'Writes go to the OS buffer immediately and are fsynced once per second by a background thread. <code>always</code> fsyncs every write (slow); <code>no</code> leaves it to the OS (often ~30 s).' },
    { kind: 'concept', q: 'Why is Redlock criticized for correctness-critical locks?', options: ['It needs 16384 nodes', 'It relies on bounded clock drift and process pauses; without fencing tokens a paused client can act after its lock expired', 'Lua is not atomic', 'SET NX is not atomic'], answer: 1, explain: 'Martin Kleppmann’s critique: timing assumptions (GC pauses, clock jumps, network delay) can let two clients believe they hold the lock. Redlock provides no monotonic fencing token. Fine for efficiency locks, not for safety.' }
  ],
  interview: [
    { lvl: 'core', q: 'Why is Redis fast if it is single-threaded?', a: '<p>Everything is in memory, data structures are compact and specialised, and one event loop (epoll/kqueue) multiplexes thousands of sockets without locks or context switches. Most commands are O(1) or O(log N), so a single core does hundreds of thousands of ops/s. Since 6.0, optional I/O threads take socket read/write and parsing off the main thread; execution stays single-threaded, which keeps every command atomic. Pipelining amortises round trips.</p>', fu: 'What breaks this model? (O(N) commands, big keys, Lua scripts that loop, fork latency on huge datasets.)' },
    { lvl: 'core', q: 'Pick a data structure: leaderboard, rate limiter, unique daily visitors, recent activity feed, job queue.', a: '<ul><li>Leaderboard: sorted set (<code>ZADD</code>, <code>ZREVRANGE</code>, <code>ZRANK</code>, O(log N)).</li><li>Rate limiter: <code>INCR</code> + <code>EXPIRE</code> per window, or a sorted set of timestamps for a sliding window, or a Lua token bucket.</li><li>Unique visitors: HyperLogLog (approx.) or a bitmap keyed by integer user id (exact, <code>BITCOUNT</code>).</li><li>Feed: capped list (<code>LPUSH</code> + <code>LTRIM</code>).</li><li>Queue: stream with consumer groups (<code>XADD</code>, <code>XREADGROUP</code>, <code>XACK</code>, pending list for retries) rather than a plain list.</li></ul>' },
    { lvl: 'core', q: 'RDB vs AOF?', a: '<p><b>RDB</b>: periodic snapshot by a forked child (copy-on-write). Compact, fast restart, but you lose writes since the last snapshot, and fork on a large dataset can pause the main thread and double memory for written pages. <b>AOF</b>: logs every write; <code>appendfsync everysec</code> loses ~1 s. Rewritten in the background to stay compact; since 7.0 it is a multi-part AOF (base + incremental files). Common choice: both, or AOF with an RDB preamble. For a pure cache, neither.</p>' },
    { lvl: 'core', q: 'Explain the eviction policies.', a: '<p><code>noeviction</code> (default): writes fail at maxmemory. <code>allkeys-lru</code>/<code>allkeys-lfu</code>/<code>allkeys-random</code>: any key. <code>volatile-lru</code>/<code>volatile-lfu</code>/<code>volatile-random</code>/<code>volatile-ttl</code>: only keys with an expire; <code>volatile-ttl</code> evicts the soonest to expire. LRU/LFU are <b>approximated</b> by sampling (<code>maxmemory-samples</code>, default 5). Use <code>allkeys-lfu</code> for skewed cache workloads.</p>' },
    { lvl: 'core', q: 'How does Redis Cluster shard data?', a: '<p>16384 hash slots; <code>slot = CRC16(key) mod 16384</code>, hashing only the hash-tag substring if present. Each master owns a set of slots; replicas follow masters. Clients cache the slot map. A wrong node replies <code>MOVED slot host:port</code> (permanent: update the map) or <code>ASK</code> (during migration: one-off, prefixed with <code>ASKING</code>). Nodes gossip on a cluster bus; if a majority of masters mark a master as failing, its replica is promoted. Multi-key operations need all keys in one slot. Only database 0 exists.</p>', fu: 'Why 16384 and not 65536? (The slot bitmap in heartbeat messages is 2 KB; the authors expect clusters well under 1000 masters.)' },
    { lvl: 'deep', q: 'Sentinel vs Cluster?', a: '<p><b>Sentinel</b>: high availability for one master + replicas (no sharding). Several sentinel processes monitor the master; when a quorum agrees it is down, one is elected to promote a replica, and clients ask sentinels for the current master address. <b>Cluster</b>: sharding plus built-in failover, no separate sentinels, but restricts multi-key ops to one slot and needs cluster-aware clients. Pick Sentinel when the data fits one node.</p>' },
    { lvl: 'deep', q: 'Can a Redis failover lose acknowledged writes?', a: '<p>Yes. Replication is asynchronous: the master acknowledges, then streams to replicas. If it dies before the replica got the write, the promoted replica does not have it. During a partition, a minority master can accept writes for up to <code>cluster-node-timeout</code> that are discarded when it rejoins. <code>WAIT numreplicas timeout</code> narrows but does not close the gap (no consensus). <code>min-replicas-to-write</code> bounds the partition window.</p>' },
    { lvl: 'deep', q: 'How do you implement a distributed lock with Redis, and what are its limits?', a: '<p>Acquire: <code>SET key &lt;unique-value&gt; NX PX &lt;ttl&gt;</code> (atomic). Release: a Lua script that <code>DEL</code>s only if the value matches. Extend: compare-and-<code>PEXPIRE</code>. Limits: the lock is a lease; GC pauses or slow networks let the holder outlive it, and an async failover can lose the key. <b>Redlock</b> (majority of N independent masters) helps with node failure but still depends on timing assumptions. For safety-critical mutual exclusion add <b>fencing tokens</b> checked by the resource, or use a consensus system (etcd, ZooKeeper) or a DB lock.</p>' },
    { lvl: 'deep', q: 'Big keys and hot keys: how do you find and fix them?', a: '<p>Find: <code>redis-cli --bigkeys</code>/<code>--memkeys</code>, <code>MEMORY USAGE key</code>, <code>SLOWLOG</code>, <code>--hotkeys</code> (LFU policy), <code>LATENCY DOCTOR</code>. Fix big keys by splitting into buckets and deleting with <code>UNLINK</code>/<code>lazyfree-lazy-*</code>. Fix hot keys with a local near-cache (RESP3 client-side tracking), key replication with random suffixes, reads from replicas, or sharded counters.</p>' },
    { lvl: 'deep', q: 'Cache patterns and stampede protection with Redis?', a: '<p>Cache-aside is most common: read Redis, on miss read DB and set with TTL; invalidate (delete) on write. Stampede: many misses on a hot key at expiry hit the DB together. Mitigate with a short lock (<code>SET NX</code>) so one caller recomputes, jittered TTLs, early probabilistic refresh, or serving stale while refreshing. See <a href="../spring/caching.html">Spring caching</a> for the <code>@Cacheable</code> side and <a href="../azure/redis-cache.html">Azure Cache for Redis</a> for managed tiers.</p>' },
    { lvl: 'deep', q: 'What is Valkey and why does it exist?', a: '<p>In March 2024 Redis Ltd. moved Redis from BSD to dual RSALv2/SSPL source-available licences (7.4+). The Linux Foundation forked the last BSD version (7.2.4) as <b>Valkey</b>, backed by AWS, Google and others; ElastiCache and Memorystore now offer it. It is protocol-compatible. Redis 8 (2025) added AGPLv3 as an additional licence option. Valkey 8 reworked I/O threading for higher throughput. For interview purposes the internals discussed here apply to both.</p>' }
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
}`, note: 'The lock is a lease, not a guarantee: pair it with idempotent or fenced writes.' },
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
            period: 30s`, note: 'Without topology refresh, clients keep hitting the dead master after failover until timeouts.' }
  ]
});
