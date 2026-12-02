IA.register({
  track: 'sql',
  slug: 'caching-architecture',
  title: 'Caching patterns & invalidation',
  tagline: 'A cache is a <b>second copy of the truth that is allowed to be wrong</b>. The design question is how wrong, for how long, and what happens when 10,000 requests miss at once. Cache-aside, write-through, write-behind, invalidation races, TTL jitter, stampedes, L1 + L2 and hot keys.',
  tldr: {
    problem: 'Reads are slow or the DB is saturated, so a cache goes in. Then come stale data after updates, a stampede when a hot key expires, and hot-key meltdowns on a single Redis shard.',
    model: '<b>Cache-aside</b>: read cache → on miss read DB → fill with TTL. On write: <b>update DB, then delete the key</b>. Every cached value has a TTL as the safety net, because every invalidation scheme has a race.',
    hook: 'Delete, don’t set, on write. Then remember: a slow reader can still put the old value back (stale-fill race). The TTL is what bounds that damage.',
    facts: [
      { v: '2', l: 'hard things in computer science: cache invalidation and naming things (Phil Karlton)' },
      { v: '±10%', l: 'typical TTL jitter so keys written together don’t all expire in the same second' },
      { v: '1', l: 'DB load per key on a miss with single-flight, instead of one per concurrent request' }
    ]
  },
  intro: {
    what: 'A <b>cache</b> keeps a copy of data that is expensive to fetch (a DB query, a remote call) in fast memory such as Redis or the app’s heap. Reads that find the copy (<b>hits</b>) are fast; reads that don’t (<b>misses</b>) go to the database and usually store the answer for next time. The hard part is not adding a cache. It is keeping the copy <i>fresh enough</i> when the data changes.',
    analogy: { icon: '📝', title: 'A sticky note on your monitor', text: 'You write your colleague’s phone number on a sticky note so you don’t search the directory each time. Fast, until they change number. You can rewrite the note when you hear about it (invalidation), or throw notes away every month (TTL) so a wrong one can’t live forever.' },
    steps: [
      { t: 'Look in the cache first', d: 'Hit: return it. That is a ~1 ms memory read instead of a ~10–50 ms query.' },
      { t: 'On a miss, load and store', d: 'Read the DB, then store the result in the cache with an expiry time (TTL).', code: 'v = redis.get(key)\nif v is None:\n    v = db.query(...)\n    redis.set(key, v, ex=300)' },
      { t: 'On a write, invalidate', d: 'Update the database, then delete the cached key so the next read reloads the new value.' },
      { t: 'TTL is the safety net', d: 'If an invalidation is lost or races, the stale value still disappears when the TTL runs out.' }
    ],
    widget: 'caching-architecture-intro',
    terms: [
      ['hit ratio', 'The share of reads served from the cache. 95% means only 1 in 20 reads touches the DB.'],
      ['TTL', 'Time to live: how long a cached value is kept before it expires.'],
      ['invalidation', 'Removing or updating a cached value because the source data changed.'],
      ['stampede', 'Many requests miss the same key at once and all hit the database together.'],
      ['hot key', 'One key read so often that a single cache node becomes the bottleneck.']
    ]
  },
  visual: {
    title: 'Cache patterns, message by message',
    caption: 'App A, App B, the cache and the DB as lanes. Step through cache-aside reads and writes, write-through, write-behind, and the <b>stale-fill race</b> where a slow reader puts an old value back after the writer deleted the key.'
  },
  gotchas: [
    { trap: 'Updating the cache on write instead of deleting', code: 'db.update(user);\nredis.set("user:" + id, user); // two writers can interleave', lang: 'java', why: 'Two concurrent writers can commit to the DB in order v2, v3 but SET the cache in order v3, v2. The cache keeps v2 forever (or until TTL). SET also wastes work on data nobody reads.', fix: 'Delete the key after the DB commit. Deletes commute: any order gives an empty key, and the next reader loads the truth.' },
    { trap: 'Deleting the key before the DB write', why: 'Between the DEL and the COMMIT a reader misses, reads the <i>old</i> row and refills the cache with it. The cache is stale right after you invalidated it.', fix: 'Commit first, then delete. If you must delete first (“delayed double delete”), delete again a few hundred ms after commit. Always keep a TTL.' },
    { trap: 'Invalidating inside the transaction', code: '@Transactional\nvoid update(User u) {\n  repo.save(u);\n  cache.evict(u.getId()); // runs before COMMIT\n}', lang: 'java', why: 'The evict runs before the commit. A reader can refill the cache from the still-old row in the gap, or the transaction rolls back after you evicted.', fix: 'Evict after commit: <code>@TransactionalEventListener(phase = AFTER_COMMIT)</code> or CDC (Debezium reading the WAL) so invalidation follows what actually committed.' },
    { trap: 'Same TTL for everything', why: 'A cache warmed at deploy time with <code>EX 3600</code> expires in the same second an hour later: a synchronized miss storm on the DB.', fix: 'Add jitter: <code>ttl = base * (0.9 + 0.2 * random)</code>. Combine with single-flight so each key reloads once.' },
    { trap: 'No negative caching', why: 'Lookups for ids that don’t exist (typos, bots, enumeration attacks) always miss and always hit the DB. A cache can’t protect you from data that isn’t there.', fix: 'Cache “not found” as a sentinel with a short TTL (30–60 s), and/or put a Bloom filter in front for known-id sets. Delete the sentinel on create.' },
    { trap: 'L1 in-process cache with no cross-node invalidation', why: 'Node 1 updates and evicts its Caffeine entry; nodes 2–20 keep serving their local copy until their own TTL expires. Users see different answers per request.', fix: 'Short L1 TTL (seconds) plus an invalidation broadcast: Redis pub/sub or a Kafka topic carrying the key; each node evicts on message. Pub/sub is fire-and-forget, so the short TTL still matters.' },
    { trap: 'Caching without a size bound', why: 'An unbounded map (or Redis with no <code>maxmemory</code>) grows until OOM. With <code>maxmemory-policy noeviction</code> (Redis default) writes start failing once memory is full.', fix: 'Caffeine <code>maximumSize</code>/<code>maximumWeight</code>; Redis <code>maxmemory</code> with <code>allkeys-lru</code> or <code>allkeys-lfu</code> for pure caches.' }
  ],
  scenarios: [
    { title: 'Prices stay wrong for exactly five minutes after some updates',
      symptom: 'Rarely, after a price change, the product page shows the old price for ~300 s. The write path does “update DB, delete key”.',
      diagnose: 'Logs show a cache SET for the key a few ms <i>after</i> the DEL, from a request that started its SELECT before the UPDATE committed.',
      cause: 'Stale-fill race: a reader missed, read the old row, stalled (GC pause), then wrote the old value after the writer’s delete. TTL was 300 s.',
      fix: 'Versioned fills: store <code>{version, value}</code> and only SET if the version is newer (Lua script compare-and-set), or invalidate from CDC with a short delayed second delete. Lower the TTL for price data.',
      fixCode: `-- KEYS[1]=key ARGV[1]=version ARGV[2]=payload ARGV[3]=ttl
local cur = redis.call('HGET', KEYS[1], 'v')
if cur and tonumber(cur) >= tonumber(ARGV[1]) then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[1], 'd', ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1`, lang: 'lua' },
    { title: 'Homepage key expires, DB CPU goes to 100%',
      symptom: 'Every hour on the hour p99 latency spikes and DB connections max out for ~10 s.',
      cause: 'One expensive aggregated key (“homepage feed”, 800 ms query) expired; 3,000 concurrent requests missed and all ran the query: a cache stampede.',
      fix: 'Single-flight per key (one loader, others wait on its future), probabilistic early refresh (XFetch) or a background refresh-ahead, and TTL jitter. For really hot keys, serve stale while revalidating.' },
    { title: 'One Redis shard at 100% CPU, the rest idle',
      symptom: 'Cluster has 12 shards; shard 7 saturates during a live event and its latency explodes.',
      cause: 'Hot key: every viewer reads <code>event:live:score</code>, which hashes to one slot on one shard. Adding shards cannot help.',
      fix: 'Put an L1 in-process cache (1–2 s TTL) in front of it, or replicate the key under N suffixes (<code>score#0..7</code>) and read a random one; use read replicas for that shard. Detect with <code>redis-cli --hotkeys</code> (LFU policy needed).' }
  ],
  puzzles: [
    { kind: 'concept', q: 'Write path: <code>UPDATE row; COMMIT; DEL key</code>. Which interleaving still leaves the cache stale?', options: ['None: delete-after-commit is always safe', 'A reader that read the old row before the commit and SETs after the DEL', 'A second writer that also DELs', 'A reader that misses after the DEL'], answer: 1, explain: 'That is the stale-fill race. The other cases are safe: a second DEL is idempotent and a reader after the DEL loads the new row. Only the TTL (or versioned fills) bounds the race.' },
    { kind: 'concept', q: '3,000 requests miss the same key in the same 50 ms. With single-flight per key in each of 6 app instances (no distributed lock), how many DB queries run?', options: ['1', '6', '3,000', '0'], answer: 1, explain: 'Single-flight coalesces within a process: one loader per key per instance, so <b>6</b>. A distributed lock (Redis <code>SET NX PX</code>) could take it to 1, at the cost of waiting on the network.' },
    { kind: 'concept', q: 'Which pattern can lose acknowledged writes if the cache node crashes?', options: ['Cache-aside', 'Read-through', 'Write-through', 'Write-behind'], answer: 3, explain: 'Write-behind acks once the cache has the value and flushes to the DB later. A crash before the flush loses the write.' },
    { kind: 'predict', q: '1,000 keys are written at t=0 with <code>EX 600</code> and jitter <code>±10%</code>. In which window do they expire?', options: ['All at t=600', 'Between t=540 and t=660', 'Between t=0 and t=600', 'Between t=600 and t=660'], answer: 1, explain: '600 × 0.9 = 540, 600 × 1.1 = 660. The miss load is spread over two minutes instead of one second.' },
    { kind: 'concept', q: 'Versioned keys: the cache key is <code>product:42:v17</code> and the version lives in the row. How is a product invalidated?', options: ['DEL product:42:v17', 'Bump the version; readers build the new key and old keys expire by TTL', 'FLUSHALL', 'Pub/sub to every node'], answer: 1, explain: 'Reads look up the current version (cheap, or itself cached briefly) and use the new key. Old versions are never read again and age out. No delete is needed, so there is no delete race.' },
    { kind: 'concept', q: 'XFetch (probabilistic early expiry) refreshes a key early with probability that…', options: ['Is constant', 'Grows as the expiry approaches and with the recompute cost', 'Shrinks as expiry approaches', 'Depends on the hit ratio'], answer: 1, explain: 'Refresh if <code>now − delta·β·ln(rand) ≥ expiry</code>: one lucky request recomputes shortly before expiry, so the key never actually expires under load. Expensive keys (larger delta) refresh earlier.' },
    { kind: 'concept', q: 'You cache <code>null</code> for user 999 (not found) with TTL 60 s. The user then signs up. What must the create path do?', options: ['Nothing', 'Delete the negative entry for that key', 'Increase the TTL', 'Restart the cache'], answer: 1, explain: 'Otherwise the new user is “not found” for up to 60 s. Negative entries are invalidated on create, just like positive ones on update.' }
  ],
  interview: [
    { q: 'Compare cache-aside, read-through, write-through and write-behind.', a: '<ul><li><b>Cache-aside</b>: the app reads the cache, loads from the DB on miss and fills; writes go to the DB and delete the key. Most common, cache failure just means slower.</li><li><b>Read-through</b>: the cache library calls a loader on miss (Caffeine <code>LoadingCache</code>, Spring <code>@Cacheable</code>). Same data flow, simpler call site.</li><li><b>Write-through</b>: writes go through the cache to the DB synchronously. Cache always warm; writes slower; fills with data nobody reads.</li><li><b>Write-behind</b>: cache acks, flushes asynchronously in batches. Fast writes and coalescing; risk of loss and the DB lags.</li></ul>', lvl: 'core' },
    { q: 'Why delete the key on write instead of updating it?', a: '<p>Concurrent writers can apply DB writes and cache SETs in different orders, leaving an old value in cache. Deletes commute. Deleting is also lazy: you don’t compute values nobody reads. The remaining hole is the stale-fill race, bounded by TTL or fixed with versioned compare-and-set.</p>', lvl: 'core' },
    { q: 'Walk through the stale-fill race and how you would fix it.', a: '<p>Reader misses, reads v1 from DB, pauses. Writer commits v2, deletes the key. Reader writes v1 into the cache. Fixes, in increasing strength:</p><ul><li>Short TTL (bounds the damage).</li><li>Delayed double delete (delete again ~500 ms later).</li><li>Versioned fills: only SET if the row version is newer (Lua CAS).</li><li>Leases (Facebook memcache paper): a miss returns a token; a delete invalidates outstanding tokens, so the late SET is rejected.</li></ul>', lvl: 'deep' },
    { q: 'How do you invalidate reliably across services?', a: '<p>Don’t rely on the writing code path to remember. Drive invalidation from the database’s change stream: Debezium reads the WAL/binlog and publishes row changes to Kafka; a consumer deletes keys. It only fires for <i>committed</i> changes, catches writes from batch jobs and other services, and can be replayed. Pair it with TTLs because the pipeline adds lag.</p>', lvl: 'deep' },
    { q: 'What is a cache stampede and how do you prevent it?', a: '<ul><li><b>Single-flight / request coalescing</b>: one loader per key, others await the same future (Caffeine <code>AsyncLoadingCache</code> does this per instance).</li><li><b>Distributed lock</b> on refill (<code>SET lock NX PX 5000</code>) with others serving stale or briefly waiting.</li><li><b>Probabilistic early expiry</b> (XFetch) or <b>refresh-ahead</b> (Caffeine <code>refreshAfterWrite</code>).</li><li><b>TTL jitter</b> against synchronized expiry.</li><li><b>Stale-while-revalidate</b>: keep a soft and a hard TTL.</li></ul>', lvl: 'core' },
    { q: 'When would you use an L1 (Caffeine) plus L2 (Redis) cache?', a: '<p>When the network hop to Redis (~0.3–1 ms) dominates or hot keys overload a shard. L1 serves the hottest keys from the heap in microseconds. Costs: N copies to invalidate, memory per instance. Keep L1 TTL short (seconds), bound its size, and broadcast invalidations via Redis pub/sub or a Kafka topic; each node evicts locally. Redis 6+ client-side caching (<code>CLIENT TRACKING</code>) automates the broadcast.</p>', lvl: 'deep' },
    { q: 'How do you detect and handle hot keys?', a: '<p>Detect: <code>redis-cli --hotkeys</code> (with an LFU policy), per-key client metrics, slot-level CPU. Handle: L1 cache in front, key replication with random suffix reads, read replicas, or precompute/push the value. Resharding never helps a single key.</p>', lvl: 'core' },
    { q: 'What is negative caching and its risk?', a: '<p>Storing “not found” so repeated lookups for missing ids don’t hit the DB, important against enumeration and bots. Risk: a newly created record is invisible until the negative entry expires, so use a short TTL and delete it on create. A Bloom filter is an alternative for large id sets.</p>', lvl: 'core' },
    { q: 'How do you choose a TTL?', a: '<p>From the business tolerance for staleness, not from performance alone: prices maybe seconds, a product description hours. Add jitter. If invalidation is reliable (CDC), the TTL is only a safety net and can be long; if it isn’t, the TTL <i>is</i> your consistency guarantee.</p>', lvl: 'core' },
    { q: 'Redis is down. What should the app do?', a: '<p>Treat the cache as optional: short client timeouts (tens of ms), a circuit breaker, fall back to the DB with a concurrency limit so the DB isn’t overwhelmed by 100% of traffic at once. Serve L1 stale data if available. Warm caches gradually after recovery.</p>', fu: 'How do you warm a cold cache after a deploy?', lvl: 'deep' }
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
}`, note: 'Spring’s <code>@Cacheable</code> annotations are covered in <a href="../spring/caching.html">Spring caching</a>; Redis memory and eviction in <a href="redis-internals.html">Redis internals</a>. Full design: <a href="../../cb-sys-design/system-design/systems/distributed-cache.html">distributed cache</a>.' },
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
