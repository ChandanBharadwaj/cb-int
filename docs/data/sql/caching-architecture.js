IA.register({
  track: 'sql',
  slug: 'caching-architecture',
  title: 'Caching patterns & invalidation',
  tagline: 'A cache is a <b>second copy of the truth that is allowed to be wrong</b>. The design questions: how wrong, for how long, and what happens when 10,000 requests miss at once. This page covers cache-aside, write-through, write-behind, invalidation races, TTL jitter, stampedes, two-level caches and hot keys.',
  tldr: {
    problem: 'Reads are slow or the database (DB) is at full capacity, so a team adds a cache. Then new problems appear. Users see stale data after updates. A popular key expires, and thousands of requests hit the DB at once (a stampede). One very popular key overloads a single Redis shard.',
    model: '<b>Cache-aside</b>: read the cache. On a miss, read the DB and store the result with a time to live (TTL). On a write, <b>update the DB, then delete the key</b>. Every cached value gets a TTL as a safety net, because every invalidation scheme has a race.',
    hook: 'On write, delete the key; do not set it. Even then, a slow reader can put the old value back (the stale-fill race). The TTL limits how long that wrong value survives.',
    facts: [
      { v: '2', l: 'hard things in computer science: cache invalidation and naming things (Phil Karlton)' },
      { v: '±10%', l: 'typical TTL jitter (random variation), so keys written together do not all expire in the same second' },
      { v: '1', l: 'DB query per key on a miss with single-flight (one loader per key), instead of one per concurrent request' }
    ]
  },
  intro: {
    what: 'A <b>cache</b> keeps a copy of data that is expensive to fetch, such as a DB query result or a remote call. It holds the copy in fast memory: Redis (or its fork Valkey), or the app’s own heap. Reads that find the copy (<b>hits</b>) are fast. Reads that do not (<b>misses</b>) go to the database and usually store the answer for next time. Adding a cache is easy. Keeping the copy <i>fresh enough</i> when the data changes is the hard part.',
    analogy: { icon: '📝', title: 'A sticky note on your monitor', text: 'You write a colleague’s phone number on a sticky note, so you do not search the directory each time. That works until they change numbers. You can rewrite the note when you hear about it (invalidation). Or you throw notes away every month (TTL), so a wrong one cannot live forever.' },
    steps: [
      { t: 'Look in the cache first', d: 'On a hit, return the value. That is a ~1 ms memory read instead of a ~10–50 ms query.' },
      { t: 'On a miss, load and store', d: 'Read the DB. Then store the result in the cache with an expiry time (TTL).', code: 'v = redis.get(key)\nif v is None:\n    v = db.query(...)\n    redis.set(key, v, ex=300)' },
      { t: 'On a write, invalidate', d: 'Update the database, then delete the cached key. The next read misses and loads the new value.' },
      { t: 'TTL is the safety net', d: 'An invalidation can get lost or lose a race. The stale value still disappears when the TTL runs out.' }
    ],
    widget: 'caching-architecture-intro',
    terms: [
      ['hit ratio', 'The share of reads served from the cache. At 95%, only 1 in 20 reads touches the DB.'],
      ['TTL', 'Time to live: how long the cache keeps a value before it expires.'],
      ['invalidation', 'Removing or updating a cached value because the source data changed.'],
      ['stampede', 'Many requests miss the same key at once, and all of them query the database together.'],
      ['hot key', 'One key read so often that the single cache node holding it becomes the bottleneck.'],
      ['L1 / L2', 'Level 1 is a small cache inside each app process. Level 2 is a shared cache such as Redis.']
    ]
  },
  visual: {
    title: 'Cache patterns, message by message',
    caption: 'Each lane is one actor: App A, App B, the cache and the DB. Step through cache-aside reads and writes, write-through and write-behind. Then watch the <b>stale-fill race</b>: a slow reader puts an old value back after the writer deleted the key.'
  },
  gotchas: [
    { trap: 'Updating the cache on write instead of deleting', code: 'db.update(user);\nredis.set("user:" + id, user); // two writers can interleave', lang: 'java', why: 'Two concurrent writers can commit to the DB in the order v2, v3, but SET the cache in the order v3, v2. The cache then keeps v2 until the TTL expires, or forever without one. SET also wastes work on data nobody may read.', fix: 'Delete the key after the DB commit. Deletes can run in any order and still give the same result: an empty key. The next reader then loads the truth.' },
    { trap: 'Deleting the key before the DB write', why: 'Between the DEL and the COMMIT, a reader can miss, read the <i>old</i> row and refill the cache with it. The cache is stale right after you invalidated it.', fix: 'Commit first, then delete. If you must delete first, delete again a few hundred ms after the commit (a “delayed double delete”). Always keep a TTL.' },
    { trap: 'Invalidating inside the transaction', code: '@Transactional\nvoid update(User u) {\n  repo.save(u);\n  cache.evict(u.getId()); // runs before COMMIT\n}', lang: 'java', why: 'The evict runs before the commit. In the gap, a reader can refill the cache from the still-old row. Or the transaction rolls back after you already evicted.', fix: 'Evict after the commit. Use <code>@TransactionalEventListener(phase = AFTER_COMMIT)</code>, or change data capture (CDC): Debezium reads the write-ahead log (WAL). Invalidation then follows only what actually committed.' },
    { trap: 'Same TTL for everything', why: 'Say a deploy fills the cache with <code>EX 3600</code>. An hour later every key expires in the same second, and all the misses hit the DB at once.', fix: 'Add random jitter: <code>ttl = base * (0.9 + 0.2 * random)</code>. Combine it with single-flight, so each key reloads only once.' },
    { trap: 'No negative caching', why: 'Lookups for ids that do not exist always miss and always hit the DB. Typos, bots and enumeration attacks (trying id after id) cause them. A plain cache stores only data that exists, so it cannot absorb these.', fix: '<ul><li>Cache “not found” as a special marker value with a short TTL (30–60 s).</li><li>For known id sets, a Bloom filter (a compact “definitely not present” check) can sit in front.</li><li>Delete the marker when the record is created.</li></ul>' },
    { trap: 'L1 in-process cache with no cross-node invalidation', why: 'Node 1 updates the data and evicts its own Caffeine entry. Nodes 2–20 keep serving their local copy until their own TTL expires. A user gets different answers depending on which node serves the request.', fix: 'Keep the L1 TTL short (seconds) and broadcast invalidations. Send the key over Redis pub/sub or a Kafka topic, and have each node evict on each message. Pub/sub does not retry lost messages, so the short TTL still matters.' },
    { trap: 'Caching without a size bound', why: 'An unbounded map, or Redis with no <code>maxmemory</code>, grows until the process runs out of memory (OOM). With <code>maxmemory-policy noeviction</code> (the Redis default), writes fail once memory is full.', fix: 'In Caffeine, set <code>maximumSize</code> or <code>maximumWeight</code>. In Redis, set <code>maxmemory</code> plus <code>allkeys-lru</code> (evict least recently used) or <code>allkeys-lfu</code> (least frequently used) for pure caches.' }
  ],
  scenarios: [
    { title: 'Prices stay wrong for exactly five minutes after some updates',
      symptom: 'Now and then, after a price change, the product page shows the old price for ~300 s. The write path does “update DB, delete key”.',
      diagnose: '# Logs: a cache SET for the key lands a few ms AFTER the DEL.\n# It came from a request that ran its SELECT before the UPDATE committed.',
      cause: 'The stale-fill race. A reader missed and read the old row. It then stalled in a garbage-collection (GC) pause. It wrote the old value after the writer’s delete, and the TTL was 300 s.',
      fix: '<ul><li>Versioned fills: store <code>{version, value}</code>, and SET only if the version is newer (a Lua compare-and-set script).</li><li>Or invalidate from CDC, plus a second delete shortly after.</li><li>Lower the TTL for price data.</li></ul>',
      fixCode: `-- KEYS[1]=key ARGV[1]=version ARGV[2]=payload ARGV[3]=ttl
local cur = redis.call('HGET', KEYS[1], 'v')
if cur and tonumber(cur) >= tonumber(ARGV[1]) then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[1], 'd', ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1`, lang: 'lua' },
    { title: 'Homepage key expires, DB CPU goes to 100%',
      symptom: 'Every hour on the hour, p99 latency (the slowest 1% of requests) spikes, and DB connections max out for ~10 s.',
      cause: 'One expensive key (“homepage feed”, an 800 ms query) expired. 3,000 concurrent requests missed, and all of them ran the query. This is a cache stampede.',
      fix: '<ul><li>Single-flight per key: one loader runs, and the others wait on its result.</li><li>Refresh early: probabilistically (XFetch) or with a background refresh-ahead.</li><li>Add TTL jitter.</li><li>For the hottest keys, serve the stale value while one request reloads it (stale-while-revalidate).</li></ul>' },
    { title: 'One Redis shard at 100% CPU, the rest idle',
      symptom: 'The cluster has 12 shards. During a live event, shard 7 hits 100% CPU, and its latency rises to seconds.',
      cause: 'A hot key. Every viewer reads <code>event:live:score</code>, which hashes to one slot on one shard. Adding shards cannot help.',
      fix: '<ul><li>Put an L1 in-process cache (1–2 s TTL) in front of it.</li><li>Or copy the key under N suffixes (<code>score#0..7</code>) and read a random one.</li><li>Add read replicas for that shard.</li><li>Find hot keys with <code>redis-cli --hotkeys</code> (needs an LFU eviction policy).</li></ul>' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Write path: <code>UPDATE row; COMMIT; DEL key</code>. Which interleaving still leaves the cache stale?', options: ['None: delete-after-commit is always safe', 'A reader that read the old row before the commit and SETs after the DEL', 'A second writer that also DELs', 'A reader that misses after the DEL'], answer: 1, explain: 'That is the stale-fill race. The other cases are safe. A second DEL changes nothing, and a reader after the DEL loads the new row. Only the TTL, or versioned fills, limits the race.' },
    { kind: 'concept', q: '3,000 requests miss the same key in the same 50 ms. With single-flight per key in each of 6 app instances (no distributed lock), how many DB queries run?', options: ['1', '6', '3,000', '0'], answer: 1, explain: 'Single-flight merges misses within one process: one loader per key per instance, so <b>6</b>. A distributed lock (Redis <code>SET NX PX</code>) could bring it to 1, at the cost of a network wait.' },
    { kind: 'concept', q: 'Which pattern can lose acknowledged writes if the cache node crashes?', options: ['Cache-aside', 'Read-through', 'Write-through', 'Write-behind'], answer: 3, explain: 'Write-behind confirms the write once the cache has the value, and writes to the DB later. A crash before that flush loses the write.' },
    { kind: 'predict', q: '1,000 keys are written at t=0 with <code>EX 600</code> and jitter <code>±10%</code>. In which window do they expire?', options: ['All at t=600', 'Between t=540 and t=660', 'Between t=0 and t=600', 'Between t=600 and t=660'], answer: 1, explain: '600 × 0.9 = 540 and 600 × 1.1 = 660. The misses spread over two minutes instead of one second.' },
    { kind: 'concept', q: 'Versioned keys: the cache key is <code>product:42:v17</code> and the version lives in the row. How is a product invalidated?', options: ['DEL product:42:v17', 'Bump the version; readers build the new key and old keys expire by TTL', 'FLUSHALL', 'Pub/sub to every node'], answer: 1, explain: 'Reads look up the current version (cheap, or itself cached briefly) and use the new key. Nobody reads the old keys again, so they expire. No delete is needed, so there is no delete race.' },
    { kind: 'concept', q: 'XFetch (probabilistic early expiry) refreshes a key early with probability that…', options: ['Is constant', 'Grows as the expiry approaches and with the recompute cost', 'Shrinks as expiry approaches', 'Depends on the hit ratio'], answer: 1, explain: 'Refresh if <code>now − delta·β·ln(rand) ≥ expiry</code>, where delta is the recompute time. One random request recomputes shortly before expiry, so under load the key never actually expires. Expensive keys (larger delta) refresh earlier.' },
    { kind: 'concept', q: 'You cache <code>null</code> for user 999 (not found) with TTL 60 s. The user then signs up. What must the create path do?', options: ['Nothing', 'Delete the negative entry for that key', 'Increase the TTL', 'Restart the cache'], answer: 1, explain: 'Otherwise the new user stays “not found” for up to 60 s. Invalidate negative entries on create, the same way you invalidate normal entries on update.' }
  ],
  interview: [
    { q: 'Compare cache-aside, read-through, write-through and write-behind.', a: '<ul><li><b>Cache-aside</b>: the app reads the cache, loads from the DB on a miss and fills the cache. Writes go to the DB and delete the key. It is the most common pattern. If the cache fails, the app only gets slower.</li><li><b>Read-through</b>: the cache library calls a loader on a miss (Caffeine <code>LoadingCache</code>, Spring <code>@Cacheable</code>). Same data flow, simpler calling code.</li><li><b>Write-through</b>: writes go through the cache to the DB synchronously. The cache is always warm, but writes are slower, and it fills with data nobody reads.</li><li><b>Write-behind</b>: the cache confirms at once and writes to the DB later, in batches. Writes are fast and repeated writes merge. But a crash can lose writes, and the DB lags behind.</li></ul>', lvl: 'core' },
    { q: 'Why delete the key on write instead of updating it?', a: '<p>Concurrent writers can apply their DB writes and cache SETs in different orders. That leaves an old value in the cache. Deletes give the same result in any order. Deleting is also lazy: you do not compute values nobody reads. The remaining hole is the stale-fill race. A TTL limits it; a versioned compare-and-set fixes it.</p>', lvl: 'core' },
    { q: 'Walk through the stale-fill race and how you would fix it.', a: '<p>A reader misses, reads v1 from the DB and pauses. A writer commits v2 and deletes the key. The reader then writes v1 into the cache. Fixes, from weakest to strongest:</p><ul><li>Short TTL: limits how long the damage lasts.</li><li>Delayed double delete: delete again ~500 ms later.</li><li>Versioned fills: SET only if the row version is newer (a Lua compare-and-set, CAS).</li><li>Leases (from Facebook’s memcache paper): a miss returns a token. A delete cancels outstanding tokens, so the late SET is rejected.</li></ul>', lvl: 'deep' },
    { q: 'How do you invalidate reliably across services?', a: '<p>Do not rely on every write path to remember. Drive invalidation from the database’s change stream. Debezium reads the WAL (or the MySQL binlog) and publishes row changes to Kafka. A consumer deletes the matching keys. This approach:</p><ul><li>fires only for <i>committed</i> changes;</li><li>catches writes from batch jobs and other services;</li><li>can be replayed.</li></ul><p>Keep TTLs too, because the pipeline adds lag.</p>', lvl: 'deep' },
    { q: 'What is a cache stampede and how do you prevent it?', a: '<p>A stampede happens when a popular key expires and many requests reload it at once. Defenses:</p><ul><li><b>Single-flight</b> (request coalescing): one loader per key, and the others wait for the same result. Caffeine <code>AsyncLoadingCache</code> does this per instance.</li><li><b>Distributed lock</b> on refill (<code>SET lock NX PX 5000</code>). Others serve stale data or wait briefly.</li><li><b>Probabilistic early expiry</b> (XFetch) or <b>refresh-ahead</b> (Caffeine <code>refreshAfterWrite</code>).</li><li><b>TTL jitter</b>, so keys do not expire together.</li><li><b>Stale-while-revalidate</b>: keep a soft and a hard TTL.</li></ul>', lvl: 'core' },
    { q: 'When would you use an L1 (Caffeine) plus L2 (Redis) cache?', a: '<p>Use both when the network hop to Redis (~0.3–1 ms) dominates, or when hot keys overload a shard. L1 serves the hottest keys from the heap in microseconds. The costs: N copies to invalidate, and memory in every instance.</p><ul><li>Keep the L1 TTL short (seconds) and bound its size.</li><li>Broadcast invalidations over Redis pub/sub or a Kafka topic; each node evicts locally.</li><li>Redis 6+ client-side caching (<code>CLIENT TRACKING</code>) sends these invalidations for you.</li></ul>', lvl: 'deep' },
    { q: 'How do you detect and handle hot keys?', a: '<p>Detect them with <code>redis-cli --hotkeys</code> (needs an LFU policy), per-key client metrics, or CPU per slot. Handle them with:</p><ul><li>an L1 cache in front;</li><li>copies of the key under random suffixes;</li><li>read replicas;</li><li>precomputing the value and pushing it to clients.</li></ul><p>Resharding never helps a single key.</p>', lvl: 'core' },
    { q: 'What is negative caching and its risk?', a: '<p>Negative caching stores “not found”, so repeated lookups for missing ids do not hit the DB. This matters against bots and enumeration attacks. The risk: a newly created record stays invisible until the negative entry expires. Use a short TTL and delete the entry on create. For large id sets, a Bloom filter is an alternative.</p>', lvl: 'core' },
    { q: 'How do you choose a TTL?', a: '<p>Start from how much staleness the business accepts, not from performance alone. Prices may tolerate seconds; a product description, hours. Add jitter. If invalidation is reliable (CDC), the TTL is only a safety net and can be long. If it is not, the TTL <i>is</i> your consistency guarantee.</p>', lvl: 'core' },
    { q: 'Redis is down. What should the app do?', a: '<p>Treat the cache as optional:</p><ul><li>Short client timeouts (tens of ms).</li><li>A circuit breaker that stops calling Redis while it is down.</li><li>Fall back to the DB with a concurrency limit, so 100% of traffic does not hit the DB at once.</li><li>Serve stale L1 data if available.</li><li>Warm caches gradually after recovery.</li></ul>', fu: 'How do you warm a cold cache after a deploy?', lvl: 'deep' }
  ],
  code: [
    { title: 'Cache-aside with single-flight (Java)', lang: 'java', code: `// Caffeine AsyncLoadingCache coalesces concurrent misses per key (single-flight in-process)
AsyncLoadingCache<Long, Product> l1 = Caffeine.newBuilder()
    .maximumSize(10_000)
    .expireAfterWrite(Duration.ofSeconds(5))      // short L1 TTL
    .buildAsync((id, ex) -> CompletableFuture.supplyAsync(() -> loadL2(id), ex));

Product loadL2(long id) {
  String json = redis.get("product:" + id);
  if (json != null) return json.equals("NULL") ? null : parse(json);   // negative cache
  Product p = repo.findById(id).orElse(null);
  long ttl = (long) (300 * (0.9 + 0.2 * ThreadLocalRandom.current().nextDouble())); // jitter
  redis.setex("product:" + id, p == null ? 60 : ttl, p == null ? "NULL" : toJson(p));
  return p;
}

@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
void onChanged(ProductChanged e) {
  redis.del("product:" + e.id());
  redis.publish("cache-inval", "product:" + e.id());   // other nodes evict their L1
}`, note: '<a href="../spring/caching.html">Spring caching</a> covers the <code>@Cacheable</code> annotations. <a href="redis-internals.html">Redis internals</a> covers memory and eviction. Full design: <a href="../../cb-sys-design/system-design/systems/distributed-cache.html">distributed cache</a>.' },
    { title: 'Redis config for a pure cache', lang: 'bash', code: `# redis.conf
maxmemory 4gb
maxmemory-policy allkeys-lfu     # noeviction is the default: writes fail when full

# find hot keys (requires an LFU policy)
redis-cli --hotkeys
# sample big keys
redis-cli --bigkeys` },
    { title: 'Spring Boot: Redis + L1 eviction listener', lang: 'yaml', code: `spring:
  data:
    redis:
      host: cache.internal
      timeout: 50ms          # fail fast; the cache is optional
  cache:
    type: redis
    redis:
      time-to-live: 5m
      cache-null-values: true   # negative caching
      key-prefix: "v3:"         # bump to invalidate everything on a format change` }
  ]
});
