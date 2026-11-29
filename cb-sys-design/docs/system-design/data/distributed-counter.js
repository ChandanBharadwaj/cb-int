SD.register({
  slug: 'distributed-counter',
  domain: 5,
  title: 'Likes & View Counter',
  examples: 'YouTube views, Instagram likes, X',
  tagline: 'Count likes and views for billions of items when <b>thousands of people tap the same one every second</b>, without losing taps, counting them twice, or melting one database row.',
  tldr: {
    problem: '<code>UPDATE posts SET likes = likes + 1</code> is correct, and it makes every like on a popular post wait for the same row lock. One viral item turns into a queue.',
    idea: 'Separate <b>recording</b> from <b>counting</b>. Record each like once (a unique row per user and item), append a small event to a <b>log</b>, and let an aggregator add events up in <b>batches</b>: fifty thousand taps become one <code>+50000</code>. Where you must write directly, split the counter into <b>shards</b>.',
    insight: 'Nobody can tell 1,204,113 from 1,204,090. Counts can be a few seconds stale and views can be approximate. Whether <b>you</b> liked something must be exact and immediate. Treat those as two different problems.',
    numbers: [
      { v: '10×', l: 'writes a 10-shard counter takes compared with one document (Firestore docs)' },
      { v: '12 KB', l: 'most memory one Redis HyperLogLog uses, however many unique viewers (Redis docs)' },
      { v: '0.81%', l: 'standard error of that HyperLogLog (Redis docs)' }
    ]
  },

  intro: {
    what: 'A likes and view counter keeps the small numbers shown under every post and video: how many people liked it, how many times it was watched, how many different people watched it. It must accept a flood of taps and still show a sensible number to everyone who looks.',
    analogy: {
      icon: '🎟️',
      title: 'Counting people into a stadium',
      text: 'One guard with one clicker at one gate cannot count a stadium crowd: the queue would reach the car park. So every gate gets its own clicker, and the scoreboard shows the sum, refreshed every few seconds. Nobody minds that the board is a few seconds behind. Ticket stubs are kept, so the exact figure can be recounted later. The analogy is weaker in one place: a gate only counts entries, while a like can also be taken back.'
    },
    problem: 'A famous account posts a photo and twenty thousand people like it in the same second. Each like is a tiny write, but they all target <b>the same number</b>. The real question is: <b>how do many writers update one value at once</b> without waiting in line, and without counting the same person twice when their phone retries?',
    story: [
      {
        stage: 'naive',
        title: 'One number in one row',
        text: 'The post row has a <code>likes</code> column. Every tap runs <code>UPDATE … SET likes = likes + 1</code>. The database handles the arithmetic safely, and reading the count is a single lookup. For most posts this is perfectly good.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'tap ♥', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'API', sub: 'likes = likes + 1', kind: 'service', at: [350, 0] },
            { id: 'row', label: 'posts row', sub: 'likes: 41', kind: 'store', at: [350, 120] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'row' }],
          flow: ['u>api', 'api>row'],
          badges: { row: '42' }
        }
      },
      {
        stage: 'breaks',
        title: 'A viral post becomes a queue',
        text: 'An update must <b>lock the row</b> until its transaction commits. Twenty thousand likes per second on one post means twenty thousand transactions taking turns. Requests time out, phones retry, and retries get counted as new likes.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users ×20K/s', sub: 'same post', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'API', sub: 'waiting for lock', kind: 'service', at: [350, 0] },
            { id: 'row', label: 'posts row', sub: 'one lock', kind: 'store', at: [350, 120] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'row' }],
          flow: [['u>api', 'u>api'], 'api>row'],
          err: ['row'], warn: ['api'],
          badges: { row: ['lock queue', 'err'], api: ['timeouts + retries', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Record the tap, count in batches',
        text: 'Save <b>who liked what</b> as its own small row, so a retry changes nothing. Append a <code>+1</code> event to a <b>log</b>. A worker reads the log and applies one combined update every few seconds. The hot row now sees one write per batch, not one per tap.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users ×20K/s', sub: 'same post', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'API', sub: 'dedupe by user', kind: 'service', at: [350, 0] },
            { id: 'log', label: 'Event log', sub: '+1 +1 +1 …', kind: 'queue', at: [350, 110] },
            { id: 'agg', label: 'Aggregator', sub: 'sum per 5 s', kind: 'compute', at: [210, 220] },
            { id: 'row', label: 'Counter', sub: 'one +100000', kind: 'store', at: [70, 110] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'log' }, { from: 'log', to: 'agg' }, { from: 'agg', to: 'row' }],
          flow: ['u>api', 'api>log', 'log>agg', 'agg>row'],
          ok: ['row', 'agg'],
          badges: { row: ['1 write / 5 s', 'ok'] }
        }
      }
    ],
    usedBy: ['YouTube view counts', 'Instagram and Facebook likes', 'X (Twitter) likes and views', 'Reddit votes and post views', 'TikTok hearts', 'Medium claps'],
    whenToUse: [
      'Many users increment the <b>same</b> counter at the same time',
      'A displayed count may lag the truth by a few seconds',
      'You need both a total (views) and a number of distinct people (unique viewers)'
    ],
    whenNot: [
      'The number is money or stock: use a transactional ledger, not an eventually consistent counter',
      'You need the most popular items, not each item\'s count (see <a href="top-k.html">Top-K / Heavy Hitters</a>)',
      'Every event is billed and audited (see <a href="ad-click-aggregation.html">Ad Click Aggregation</a>)'
    ],
    glossary: [
      { term: 'Row lock contention', def: 'Many transactions waiting to change the same row, which only one of them may hold at a time.' },
      { term: 'Sharded counter', def: 'One logical counter stored as N rows; a write picks one row at random and a read adds them all up.' },
      { term: 'Write batching', def: 'Collecting many small increments and applying them as one larger update.' },
      { term: 'Idempotent', def: 'Safe to repeat: doing the operation twice has the same effect as doing it once.' },
      { term: 'Hot key', def: 'One item that receives far more traffic than the rest, such as a celebrity post.' },
      { term: 'HyperLogLog', def: 'A small fixed-size structure that estimates how many distinct values it has seen, with a known error.' },
      { term: 'Eventual consistency', def: 'Readers may briefly see an old value, but all of them reach the right one once updates stop.' },
      { term: 'Reconciliation', def: 'Recomputing counts from the stored source rows on a schedule and correcting any drift.' }
    ]
  },

  requirements: {
    functional: [
      'Like and unlike an item; one like per user per item',
      'Show the like count on every item',
      'Count views, and unique viewers per item',
      'Tell a user whether they already liked an item',
      'Filter invalid views (bots, rapid replays) before they count',
      'Counts feed ranking, trending and creator analytics'
    ],
    nonFunctional: [
      'Like acknowledged in under ~100 ms, even on a viral item',
      'Hundreds of thousands of events per second; one item may take a large share',
      'Displayed counts at most a few seconds stale',
      'Likes never lost or double counted; view totals may be approximate',
      'Counts read far more often than written: reads from cache',
      'A crash or replay must not change the final count'
    ],
    outOfScope: ['Ranking the feed with these counts (see News Feed)', 'Trending lists (see Top-K)', 'Billing-grade click counting (see Ad Click Aggregation)', 'Comment storage']
  },

  calculator: {
    inputs: [
      { id: 'items', label: 'Items with a counter', min: 1000000, max: 100000000000, value: 1000000000, log: true },
      { id: 'likes', label: 'Likes per day', min: 1000000, max: 100000000000, value: 5000000000, log: true },
      { id: 'views', label: 'Views per day', min: 10000000, max: 1000000000000, value: 50000000000, log: true },
      { id: 'hot', label: 'Share of traffic on the hottest item', min: 0.1, max: 20, step: 0.1, value: 2, unit: '%' },
      { id: 'cap', label: 'Safe writes/s on one row', min: 50, max: 2000, step: 50, value: 500, unit: '/s' },
      { id: 'win', label: 'Batch window', min: 1, max: 60, value: 5, unit: 's' }
    ],
    outputs: [
      { label: 'Events / second (likes + views, average)', f: (v) => (v.likes + v.views) / 86400 },
      { label: 'Events / second on the hottest item', f: (v) => ((v.likes + v.views) / 86400) * (v.hot / 100) },
      { label: 'Shards needed if it were written directly', f: (v) => Math.max(1, Math.ceil((((v.likes + v.views) / 86400) * (v.hot / 100)) / v.cap)) },
      { label: 'Row writes / second on it after batching', f: (v) => 1 / v.win },
      { label: 'Counter storage (2 × int64 per item)', fmt: 'bytes', f: (v) => v.items * 16 },
      { label: 'HyperLogLog for every item (12 KB each)', fmt: 'bytes', f: (v) => v.items * 12 * 1024 }
    ],
    note: 'Traffic figures and the per-row write limit are <em>estimates</em>; measure the limit on your own database. The last row is the reason unique-viewer sketches are created only for items that pass a view threshold, or kept in a sparse form: a 12 KB structure for every item would be far larger than the counters themselves.'
  },

  api: [
    { m: 'PUT', p: '/v1/items/{id}/like', d: 'Like. <code>PUT</code> because it sets a state: sending it twice leaves one like. Returns <code>{liked: true}</code> at once; the public count follows a few seconds later.' },
    { m: 'DELETE', p: '/v1/items/{id}/like', d: 'Unlike. Emits <code>-1</code> only if a like row was really removed.' },
    { m: 'POST', p: '/v1/views', d: 'Batch of view events from the player: <code>{item_id, viewer_id, session_id, watched_ms, event_id}</code>. Answered with <code>202 Accepted</code>.' },
    { m: 'GET', p: '/v1/counts?ids=a,b,c', d: 'Counts for up to ~100 items in one call, for a feed page. Served from cache.' },
    { m: 'GET', p: '/v1/items/{id}/like', d: 'Did <b>this</b> user like it? An exact lookup in the likes table, never an approximation.' }
  ],
  dataModel: [
    { name: 'likes', store: 'Sharded SQL / Cassandra (by user_id)', fields: [['user_id', 'int64', 'pk'], ['item_id', 'int64', 'pk'], ['created_at', 'ts'], ['(item_id, created_at)', 'secondary', 'idx']], note: 'The source of truth. The primary key is the de-duplication: a second insert does nothing.' },
    { name: 'item_counts', store: 'Sharded SQL / wide-column', fields: [['item_id', 'int64', 'pk'], ['shard', 'smallint', 'pk'], ['likes', 'int64'], ['views', 'int64'], ['updated_at', 'ts']], note: 'Derived data. With batching one shard per item is enough; without it a hot item gets N shards and readers sum them.' },
    { name: 'unique_viewers', store: 'Redis HyperLogLog', fields: [['key', 'uv:{item}:{day}', 'pk'], ['value', 'HLL ≤ 12 KB']], note: 'One sketch per item per day. <code>PFMERGE</code> gives weekly or all-time uniques without double counting.' },
    { name: 'engagement_events', store: 'Kafka topic', fields: [['key', 'item_id', 'pk'], ['value', '{type, delta, user, event_id, ts}'], ['partition', 'hash(item_id)']], note: 'Keyed by item, so all events for one item reach the same aggregator task.' }
  ],

  architecture: {
    title: 'Likes and view counter architecture',
    nodes: [
      { id: 'cli', label: 'Clients', sub: 'tap ♥ · watch', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Shows the like at once (optimistic UI) and batches view events before sending.' },
      { id: 'api', label: 'Write API', sub: 'idempotent like/view', kind: 'service', wide: [280, 110], tall: [105, 105], tip: 'Stateless. Writes the like row, and emits +1 only if the row was new.' },
      { id: 'likes', label: 'Likes table', sub: 'PK (user, item)', kind: 'store', wide: [470, 220], tall: [70, 210], tip: 'Source of truth for likes. The primary key makes a repeated like a no-op.' },
      { id: 'kfk', label: 'Event log', sub: 'Kafka · key = item', kind: 'queue', wide: [470, 110], tall: [210, 210], tip: 'Absorbs bursts. Partitioned by item id so one item is aggregated in one place.' },
      { id: 'fraud', label: 'View filter', sub: 'dedupe · bots', kind: 'compute', wide: [680, 110], tall: [210, 315], tip: 'Drops repeated views from the same viewer in a short window, known bots and impossible rates. Likes pass straight through.' },
      { id: 'agg', label: 'Aggregator', sub: 'sum per item per 5 s', kind: 'compute', wide: [870, 110], tall: [185, 420], tip: 'A stream job or consumer group. Adds deltas in memory and flushes one combined update per item per window.' },
      { id: 'cnt', label: 'Counter store', sub: 'item → likes, views', kind: 'store', wide: [870, 330], tall: [350, 420], tip: 'Durable counts. One upsert per item per window, whatever the tap rate.' },
      { id: 'hll', label: 'Unique viewers', sub: 'HyperLogLog / item', kind: 'cache', wide: [680, 220], tall: [350, 525], tip: 'Redis PFADD per valid view. A fixed-size estimate of distinct viewers.' },
      { id: 'cache', label: 'Count cache', sub: 'Redis · short TTL', kind: 'cache', wide: [470, 330], tall: [350, 210], tip: 'Read path. Refreshed by the aggregator and filled on a miss. A few seconds of staleness is fine.' },
      { id: 'read', label: 'Read API', sub: 'counts for a feed', kind: 'service', wide: [280, 330], tall: [315, 105], tip: 'Fetches many counts in one MGET. Checks the likes table for the caller\'s own like state.' },
      { id: 'recon', label: 'Reconciler', sub: 'nightly recount', kind: 'compute', wide: [870, 440], tall: [70, 525], tip: 'Recounts from the likes table (or the raw event archive) and fixes drift in the derived counts.' }
    ],
    edges: [
      { from: 'cli', to: 'api' },
      { from: 'cli', to: 'read' },
      { from: 'api', to: 'likes' },
      { from: 'api', to: 'kfk' },
      { from: 'kfk', to: 'fraud' },
      { from: 'fraud', to: 'agg' },
      { from: 'agg', to: 'cnt' },
      { from: 'agg', to: 'hll' },
      { from: 'read', to: 'cache' },
      { from: 'cache', to: 'cnt', dashed: true, label: 'miss' },
      { from: 'likes', to: 'recon', dashed: true },
      { from: 'recon', to: 'cnt', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'like', title: 'A like, counted once', tone: 'ok',
      steps: [
        { text: 'The user taps ♥. The app shows the filled heart <b>immediately</b> and sends <code>PUT /like</code> in the background.', flow: ['cli>api'] },
        { text: 'The API inserts <code>(user, item)</code> into the likes table. The primary key rejects a duplicate, so a retry or a double tap changes nothing.', flow: ['api>likes'], badges: { likes: ['1 row inserted', 'ok'] } },
        { text: 'Only when a row was really inserted, a <code>+1</code> event goes to the log, keyed by item id. The request returns now, in a few milliseconds.', flow: ['api>kfk'], badges: { kfk: '+1' } },
        { text: 'The aggregator adds up events for five seconds, then writes <b>one</b> update: <code>likes = likes + 137</code>.', flow: ['kfk>fraud', 'fraud>agg', 'agg>cnt'], badges: { cnt: '+137' }, tone: 'ok' },
        { text: 'It also refreshes the cached count, so the next reader sees the new number without touching the database.', flow: ['agg>cache'], badges: { cache: ['fresh', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'view', title: 'A view: filter, count, count uniques', tone: 'info',
      steps: [
        { text: 'The player sends view events in small batches, each with an <code>event_id</code>, the viewer and how long they watched.', flow: ['cli>api', 'api>kfk'] },
        { text: 'The <b>view filter</b> drops what should not count: the same viewer replaying within a short window, known bots, and rates no human produces.', flow: ['kfk>fraud'], badges: { fraud: ['3 of 40 dropped', 'warn'] } },
        { text: 'Valid views are summed per item and written as one batched increment, exactly like likes.', flow: ['fraud>agg', 'agg>cnt'], badges: { cnt: '+37 views' } },
        { text: 'Each valid viewer id is also added to the item\'s <b>HyperLogLog</b>. Adding the same viewer again leaves it unchanged, so it estimates <i>distinct</i> people in 12 KB.', flow: ['agg>hll'], badges: { hll: 'PFADD' }, tone: 'ok' }
      ]
    },
    {
      id: 'hot', title: 'Hot item: 50,000 likes per second', tone: 'warn',
      steps: [
        { text: 'A celebrity posts. One item now receives a large share of all writes. The likes table is fine: it is sharded by <b>user</b>, so these inserts spread over every shard.', flow: [['cli>api', 'cli>api'], 'api>likes'], ok: ['likes'], badges: { likes: ['spread by user', 'ok'] } },
        { text: 'The log is keyed by item, so one partition and one aggregator task get the whole burst.', flow: ['api>kfk', 'kfk>fraud', 'fraud>agg'], warn: ['kfk', 'agg'], badges: { kfk: ['hot partition', 'warn'] }, tone: 'warn' },
        { text: 'Counting is cheap: the task keeps one number in memory per item. 250,000 events in a window still become <b>one</b> write of <code>+250000</code>.', flow: ['agg>cnt'], ok: ['cnt'], badges: { cnt: ['1 write / 5 s', 'ok'] }, tone: 'ok' },
        { text: 'If one partition cannot carry the item, <b>salt the key</b> for hot items (<code>item#0…item#15</code>): several tasks pre-sum, and a second step merges them.', nodes: ['kfk', 'agg'], badges: { kfk: 'item#0 … #15' } },
        { text: 'Millions of people also <b>read</b> that count. It is served from the cache; one entry is refreshed in the background, so readers never stampede the database.', flow: ['cli>read', 'read>cache'], ok: ['cache'], tone: 'ok' }
      ]
    },
    {
      id: 'read', title: 'Reading counts for a feed', tone: 'info',
      steps: [
        { text: 'A feed page shows fifty items. The read API asks the cache for all fifty counts in one <code>MGET</code>.', flow: ['cli>read', 'read>cache'], badges: { cache: '48 hits' } },
        { text: 'Two are missing. They are read from the counter store and put back with a short TTL. Old, quiet items simply fall out of the cache.', flow: ['cache>cnt'], badges: { cnt: '2 reads' } },
        { text: 'Unique-viewer numbers come from <code>PFCOUNT</code> and are cached the same way.', flow: ['cache>hll'] },
        { text: 'The filled heart is not taken from the count. It is an exact lookup of <code>(user, item)</code>, so users always see their own likes even while the public number lags.', flow: ['read>likes'], badges: { likes: 'you liked 7 of 50' }, tone: 'ok' }
      ]
    },
    {
      id: 'dup', title: 'Aggregator crashes mid-flush', tone: 'err',
      steps: [
        { text: 'The aggregator writes <code>+137</code> to the counter store and crashes <b>before</b> it commits its position in the log.', flow: ['agg>cnt'], err: ['agg'], badges: { agg: ['crashed', 'err'] }, tone: 'err' },
        { text: 'A replacement starts from the last committed position and reads the same events again. A naive job adds <code>+137</code> a second time.', flow: ['kfk>fraud', 'fraud>agg', 'agg>cnt'], warn: ['cnt'], badges: { cnt: ['+137 twice?', 'err'] }, tone: 'err' },
        { text: 'Fix: write the count <b>and</b> the log position in the <b>same transaction</b>. After a restart the job skips everything at or below the stored position.', flow: ['agg>cnt'], ok: ['cnt'], badges: { cnt: ['offset 9041 stored', 'ok'] }, tone: 'ok' },
        { text: 'A second safety net: the reconciler recounts recently active items from the likes table each night and overwrites any count that drifted.', flow: ['likes>recon', 'recon>cnt'], ok: ['recon'], tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Choose how increments reach the counter and how hot the hottest item is. Capacity figures are illustrative ceilings for one logical counter.',
    controls: [
      { id: 'write', label: 'Write path', type: 'seg', value: 'log', options: [
        { v: 'row', l: 'One SQL row' }, { v: 'shard', l: 'Sharded rows (N = 32)' }, { v: 'redis', l: 'Redis INCR' }, { v: 'log', l: 'Log + batched aggregate' }] },
      { id: 'rate', label: 'Likes/s on the hottest item', type: 'seg', value: 'k1', options: [
        { v: 'k0', l: '50 / s' }, { v: 'k1', l: '5,000 / s' }, { v: 'k2', l: '100,000 / s' }] },
      { id: 'uniq', label: 'Unique viewers', type: 'seg', value: 'hll', options: [
        { v: 'exact', l: 'Exact set of ids' }, { v: 'hll', l: 'HyperLogLog' }] },
      { id: 'read', label: 'Read path', type: 'seg', value: 'cache', options: [
        { v: 'db', l: 'Read the store each time' }, { v: 'cache', l: 'Cache with short TTL' }] },
      { id: 'win', label: 'Batch window / cache TTL', type: 'range', min: 1, max: 60, step: 1, value: 5, unit: 's' }
    ],
    evaluate(s) {
      const rate = { k0: 50, k1: 5000, k2: 100000 }[s.rate];
      const cap = { row: 500, shard: 500 * 32, redis: 80000, log: 1000000 }[s.write];     // illustrative
      const head = cap / rate;
      const stale = (s.write === 'log' ? s.win : 0) + (s.read === 'cache' ? s.win : 0);
      const viewers = rate * 600;                                                        // distinct viewers over ten minutes (illustrative)
      const readCost = s.read === 'cache' ? 'O(1) cache hit' : s.write === 'shard' ? 'SUM over 32 rows' : s.write === 'redis' ? 'one GET' : 'one row read';
      const metrics = [
        { k: 'Hot-item headroom', v: head >= 1 ? head.toFixed(head < 10 ? 1 : 0) + '× capacity' : 'overloaded (' + head.toFixed(2) + '×)', s: Math.max(0.03, Math.min(1, head / 4)), hint: SD.fmt.num(rate) + ' likes/s' },
        { k: 'Like latency', v: s.write === 'row' && head < 1 ? 'seconds, then timeouts' : s.write === 'row' ? '≈ 5 ms, grows with contention' : s.write === 'shard' ? '≈ 5 ms' : s.write === 'redis' ? '≈ 1 ms' : '≈ 5 ms (insert + append)', s: s.write === 'row' && head < 1 ? 0.05 : s.write === 'row' ? 0.6 : 0.9 },
        { k: 'Count staleness', v: stale === 0 ? 'none' : '≤ ' + stale + ' s', s: stale === 0 ? 1 : stale <= 10 ? 0.8 : stale <= 40 ? 0.5 : 0.25 },
        { k: 'Durability of counts', v: { row: 'ACID, in the row', shard: 'ACID, in the rows', redis: 'can lose the last second on failover', log: 'replayable from the log' }[s.write], s: { row: 0.95, shard: 0.95, redis: 0.45, log: 0.9 }[s.write] },
        { k: 'Unique-viewer memory', v: s.uniq === 'hll' ? '12 KB, ±0.81%' : ctxBytes(viewers * 8) + ' for ' + SD.fmt.num(viewers) + ' ids', s: s.uniq === 'hll' ? 0.95 : viewers * 8 < 1e6 ? 0.7 : viewers * 8 < 5e7 ? 0.4 : 0.12 },
        { k: 'Read cost', v: readCost, s: s.read === 'cache' ? 0.95 : s.write === 'shard' ? 0.35 : 0.6 },
        { k: 'Moving parts', v: { row: 'just the database', shard: 'DB + shard logic', redis: 'Redis + persistence job', log: 'Kafka + aggregator + reconciler' }[s.write], s: { row: 0.95, shard: 0.75, redis: 0.65, log: 0.4 }[s.write] }
      ];
      const notes = [];
      if (s.write === 'row') notes.push('Each increment holds the row lock until commit. Around a few hundred commits per second on one row is a realistic ceiling; past it, lock waits grow without bound.');
      if (s.write === 'shard') notes.push('A write picks one of 32 rows at random, so 32 transactions run in parallel. Reads must add all 32, which is why sharded counters are almost always paired with a cache or a rolled-up total.');
      if (s.write === 'redis') notes.push('<code>INCR</code> is atomic and very fast, but one key lives on one node and one thread. Persist the value to a database on a timer and decide what a lost second of increments means for you.');
      if (s.write === 'log') notes.push('The request path only appends. The aggregator turns ' + SD.fmt.num(rate * s.win) + ' events per window into one row write, so the store sees ' + (1 / s.win).toFixed(2) + ' writes/s for this item.');
      if (s.uniq === 'exact' && viewers * 8 > 1e6) notes.push('An exact set grows with every new viewer and must be kept per item. It is the right choice only for small audiences or when the list of viewers is itself needed.');
      if (s.uniq === 'hll') notes.push('HyperLogLog cannot list viewers or remove one. It only answers "about how many distinct?". Sketches merge, so daily ones combine into weekly ones.');
      if (s.read === 'db' && s.rate === 'k2') notes.push('A viral item is read far more often than it is liked. Without a cache every one of those reads lands on the same rows.');
      if (s.win > 30) notes.push('With a ' + s.win + ' s window users notice that their like does not move the number. Keep the personal state (the filled heart) exact so the lag is harmless.');
      let verdict;
      if (head < 1 && s.write === 'row') verdict = '❌ <b>The row is the bottleneck.</b> Every like on this item waits for one lock. Shard the counter or stop writing per tap.';
      else if (head < 1) verdict = '⚠ <b>Over capacity for this item.</b> Add shards, or move to batched aggregation where the write rate no longer depends on the tap rate.';
      else if (s.write === 'row' && s.rate === 'k0') verdict = '✅ <b>One row is enough here.</b> At tens of likes per second a plain <code>UPDATE</code> is the simplest correct design. Do not build a pipeline you do not need.';
      else if (s.write === 'log' && s.uniq === 'hll' && s.read === 'cache') verdict = '✅ <b>The standard large-scale design:</b> dedupe row, event log, batched aggregates, HyperLogLog for uniques, cached reads. Counts are ≤ ' + stale + ' s behind.';
      else if (s.write === 'redis') verdict = '👍 <b>Fast and simple</b>, and a common first step. Name the durability gap and how you persist and reconcile.';
      else if (s.write === 'shard' && s.read === 'db') verdict = '⚠ <b>Writes scale, reads now cost 32 row reads each.</b> Cache the sum or keep a rolled-up total.';
      else if (s.uniq === 'exact' && viewers * 8 > 5e7) verdict = '⚠ <b>The exact viewer set is larger than everything else combined.</b> Use HyperLogLog unless you truly need exact uniques.';
      else verdict = '👍 Workable. Check which meter you are paying with: staleness, read cost or operations.';
      return {
        metrics, verdict, notes,
        labels: {
          cnt: { label: { row: 'posts row', shard: 'Counter shards', redis: 'Redis counter', log: 'Counter store' }[s.write], sub: { row: 'likes = likes + 1', shard: '32 rows · SUM on read', redis: 'INCR item:likes', log: 'one upsert / ' + s.win + ' s' }[s.write] },
          hll: { label: 'Unique viewers', sub: s.uniq === 'hll' ? 'HyperLogLog · 12 KB' : 'SET of viewer ids' }
        },
        hide: (s.write === 'log' ? [] : ['kfk', 'agg', 'fraud']).concat(s.read === 'cache' ? [] : ['cache']),
        hot: [s.write === 'log' ? 'agg' : 'cnt'],
        err: head < 1 ? ['cnt'] : [],
        warn: s.uniq === 'exact' && viewers * 8 > 5e7 ? ['hll'] : [],
        badges: { cnt: [s.write === 'log' ? (1 / s.win).toFixed(2) + ' w/s' : SD.fmt.num(rate) + ' w/s', head < 1 ? 'err' : 'info'] },
        flow: s.write === 'log' ? ['cli>api', 'api>likes', 'api>kfk', 'kfk>fraud', 'fraud>agg', 'agg>cnt'] : ['cli>api', 'api>likes', 'api>cnt']
      };
      function ctxBytes(b) { return SD.fmt.bytes ? SD.fmt.bytes(b) : Math.round(b / 1e6) + ' MB'; }
    }
  },

  widget: {
    title: 'HyperLogLog: count unique viewers in a few bytes',
    caption: 'Every viewer id is hashed. The first bits pick a <b>register</b>; the rest are checked for how many leading zeros they have, and the register keeps the <b>largest</b> value it has seen. Long runs of zeros are rare, so the registers reveal roughly how many <i>different</i> ids passed by. Add viewers, replay the same ones, change the number of registers and compare the estimate with the exact answer.'
  },

  realWorld: {
    intro: 'Few companies publish their like counters in detail. These sources cover each building block.',
    timeline: [
      { when: 'Docs', who: 'Google Firestore', title: 'Distributed counters as an official pattern', text: 'A single document cannot be updated at an unlimited rate, so the docs build a counter as a document with a subcollection of <b>shards</b>. A write increments a random shard; the value is the <b>sum</b>. Ten shards take ten times the writes of one document.', src: 0 },
      { when: 'Docs', who: 'Redis', title: 'HyperLogLog as a built-in type', text: '<code>PFADD</code>, <code>PFCOUNT</code> and <code>PFMERGE</code> estimate distinct elements using <b>up to 12 KB</b> per key with a standard error of <b>0.81%</b>, in constant time.', src: 1 },
      { when: '2014', who: 'YouTube', title: 'View counts are audited after the fact', text: 'YouTube announced that, besides checking views as they arrive, it would <b>periodically validate</b> a video\'s view count and remove fraudulent views as new evidence appears. Its help pages say it takes time to work out which views are legitimate.', src: 2 },
      { when: '2017–18', who: 'Reddit', title: 'Unique post views with HyperLogLog', text: 'Reddit\'s talk and write-up describe view events flowing through <b>Kafka</b>, a consumer that decides whether a view should count, and a second one that counts unique viewers with <b>Redis HyperLogLog</b>, with counts also persisted to Cassandra. (Details here follow summaries of that work.)', src: 3 },
      { when: '2013', who: 'Almeida & Baquero', title: 'Counters as CRDTs', text: 'Research on eventually consistent counters that many nodes can increment independently and merge later without losing or repeating increments, even over unreliable networks. This is the theory behind multi-region counters.', src: 5 },
      { when: '2024', who: 'Netflix', title: 'Distributed Counter Abstraction', text: 'One service with several modes. <b>Best effort</b> uses a cache for very low latency and accepts loss. <b>Eventually consistent</b> logs every increment as an event with an <b>idempotency key</b>, and a background rollup aggregates them, so counts lag by seconds but survive failures.', src: 4 }
    ],
    lessons: [
      '<b>Record first, count later.</b> An append-only event with an idempotency key can always be re-added correctly.',
      'Decide per counter how exact it must be. Offering <b>several accuracy modes</b> is a real pattern, not a compromise.',
      'Unique counts are a different problem from totals. Use a <b>sketch</b> unless you need the list of people.',
      'View counts are <b>adjusted afterwards</b>. Design the pipeline so a later correction is normal.'
    ],
    sources: [
      { title: 'Distributed counters', url: 'https://firebase.google.com/docs/firestore/solutions/counters', pub: 'Firebase / Cloud Firestore documentation' },
      { title: 'HyperLogLog', url: 'https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/', pub: 'Redis documentation' },
      { title: 'Keeping YouTube Views Authentic', url: 'https://blog.youtube/news-and-events/keeping-youtube-views-authentic', pub: 'YouTube Official Blog, 2014' },
      { title: 'Counting is Hard: Probabilistic Algorithms for View Counting at Reddit', url: 'https://www.infoq.com/presentations/algorithms-counting-reddit', pub: 'InfoQ (talk by Krishnan Chandra, Reddit)' },
      { title: 'Netflix Introduces Distributed Counter Abstraction', url: 'https://www.infoq.com/news/2024/12/netflix-distributed-counter', pub: 'InfoQ, December 2024 (summary of the Netflix TechBlog post)' },
      { title: 'Scalable Eventually Consistent Counters over Unreliable Networks', url: 'https://arxiv.org/pdf/1307.3207', pub: 'Almeida & Baquero, arXiv, 2013' },
      { title: 'How engagement metrics are counted', url: 'https://support.google.com/youtube/answer/2991785', pub: 'YouTube Help' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Where increments go', '<b>Direct update</b>: always current, limited by one row', '<b>Log + batch</b>: scales with events, seconds stale', 'Direct until one item passes a few hundred writes/s'],
      ['Spreading a hot counter', '<b>Sharded rows</b>: parallel writes, sum on read', '<b>In-memory pre-aggregation</b>: one write per window', 'Shards when you have no stream job; pre-aggregate when you do'],
      ['Like de-duplication', '<b>Unique row (user, item)</b>: exact, also answers "did I like it"', '<b>Bloom filter / cache check</b>: cheap, can be wrong', 'The unique row for likes; filters only as a fast pre-check'],
      ['Unique viewers', '<b>Exact set</b>: grows with audience', '<b>HyperLogLog</b>: fixed size, ~1% error, mergeable', 'HyperLogLog unless the number is billed or audited'],
      ['Counter store', '<b>Redis INCR</b>: fastest, weaker durability', '<b>Database upsert</b>: durable, slower', 'Redis as the cache and buffer, the database as the record'],
      ['Fixing drift', '<b>Exactly-once aggregation</b>: offsets stored with counts', '<b>Periodic recount</b> from the source rows', 'Both: the first limits drift, the second removes what is left']
    ]
  },
  failures: [
    { f: 'Lock contention on a viral item', detect: 'Lock wait time, p99 write latency, timeouts tied to one item id', fix: 'Stop per-tap updates on that row: batch through the log, or shard the counter.' },
    { f: 'Retry counted as a second like', detect: 'Count greater than the number of rows in the likes table', fix: 'Emit +1 only when the unique insert really added a row. Use PUT / DELETE semantics.' },
    { f: 'Aggregator replays a batch after a crash', detect: 'Counts jump after a restart; reconciler reports positive drift', fix: 'Commit the count and the log offset in one transaction, or use the stream engine\'s exactly-once sink.' },
    { f: 'Hot partition lags', detect: 'Consumer lag on one partition only', fix: 'Pre-aggregate before the shuffle, salt hot keys, and scale the task. Likes stay safe in the likes table meanwhile.' },
    { f: 'Redis counter node fails over', detect: 'Count goes backwards', fix: 'Never show a number lower than the last one; reload from the database and replay the log tail.' },
    { f: 'Bot farm inflates views', detect: 'Abnormal view rate per IP range or device, near-zero watch time', fix: 'Filter in the stream, hold suspicious views out of the public count, and subtract later when confirmed.' },
    { f: 'Cache stampede on a hot count', detect: 'Burst of identical database reads when one key expires', fix: 'Refresh from the aggregator instead of expiring, or allow one loader per key with stale-while-revalidate.' }
  ],

  interview: [
    { q: 'Why does a simple likes = likes + 1 not scale?', a: '<p>It is correct. The trouble is the <b>row lock</b>. Each update must hold the row until its transaction commits, so updates to the same row run one after another. Throughput for a single item is roughly one divided by the commit time.</p><p>Every update also writes to the write-ahead log and, in Postgres, creates a new row version that vacuum must clean. One viral item slows itself and its neighbours.</p>', fu: 'Would optimistic locking help? (No: it turns waiting into retries, which is worse under contention.)', lvl: 'core' },
    { q: 'What is a sharded counter?', a: '<p>Store the counter as <b>N rows</b> keyed by <code>(item, shard)</code>. A write picks a shard at random and increments it, so N writers proceed in parallel. A read sums the N rows.</p><p>Costs: reads are N times more expensive, so you cache the sum or keep a rolled-up total. Choose N from the peak write rate divided by what one row can take, and allow more shards for hot items only.</p>', lvl: 'core' },
    { q: 'Design the write path for a like.', a: '<ul><li><code>PUT /items/{id}/like</code> from the client.</li><li>Insert <code>(user_id, item_id)</code> into the likes table with <code>ON CONFLICT DO NOTHING</code>.</li><li>If one row was inserted, publish <code>{item, +1}</code> to a log keyed by item. An outbox table makes the insert and the publish atomic.</li><li>An aggregator sums deltas per item per few seconds and upserts <code>likes = likes + n</code>.</li><li>It refreshes the cache. The client already shows the heart.</li></ul>', lvl: 'core' },
    { q: 'How do you make sure one user cannot like twice?', a: '<p>The <b>primary key</b> <code>(user_id, item_id)</code> on the likes table. The database enforces it even under concurrent retries. The counter is changed only when the insert or delete really affected a row.</p><p>That same table answers "did I like this?" and "who liked this?", and it is the source the counts can be rebuilt from.</p>', lvl: 'core' },
    { q: 'Where are counts exact and where approximate?', a: '<p><b>Exact:</b> the user\'s own like state, and the like total after reconciliation, because likes are few per user and matter socially.</p><p><b>Approximate or delayed:</b> the displayed total (seconds stale, rounded to "1.2M"), view counts (filtered and later corrected), and unique viewers (HyperLogLog, about 1% error).</p><p>State this split early. It is what makes the design cheap.</p>', lvl: 'core' },
    { q: 'How does HyperLogLog work?', a: '<p>Hash each element. Use the first <b>p</b> bits to choose one of <b>m = 2^p</b> registers. In the remaining bits, find the position of the first 1 (the run of leading zeros plus one). Each register stores the <b>maximum</b> it has seen.</p><p>A run of k zeros happens once in about 2^k hashes, so large register values mean many distinct elements. The estimate is a bias-corrected <b>harmonic mean</b> over registers. The error is about <b>1.04 / √m</b>: with 16,384 registers that is 0.81% in 12 KB. Duplicates hash the same, so they change nothing. Two sketches merge by taking the maximum per register.</p>', fu: 'What can it not do? (List members, delete one, or intersect accurately.)', lvl: 'deep' },
    { q: 'One item gets 100,000 likes per second. What breaks, and what do you do?', a: '<p>Check each stage.</p><ul><li><b>Likes table</b>: sharded by user, so the load is spread. Fine.</li><li><b>Log</b>: keyed by item, so one partition is hot. Pre-aggregate in the producer or salt the key for hot items.</li><li><b>Counter row</b>: one write per window after batching. Fine.</li><li><b>Reads</b>: the count is requested by millions. Serve from cache and refresh it from the aggregator.</li><li><b>Secondary index</b> on <code>item_id</code> in the likes table: a very wide partition. Bucket it by time.</li></ul>', lvl: 'deep' },
    { q: 'The aggregator can crash and replay. How do you avoid double counting?', a: '<p>Three options, from simplest.</p><ul><li><b>Transactional offsets</b>: store the last applied log offset in the same database transaction as the count; skip anything at or below it on restart.</li><li><b>Idempotent window writes</b>: write <code>(item, window) → sum</code> with upsert-replace, and compute the total from windows.</li><li><b>The engine\'s exactly-once</b>: Flink checkpoints with a transactional sink.</li></ul><p>Then add a periodic recount from the likes table as a backstop.</p>', lvl: 'deep' },
    { q: 'How would you filter fake views?', a: '<p>At a high level, in layers.</p><ul><li><b>Client rules</b>: count only after some watch time, in the foreground.</li><li><b>Stream filter</b>: de-duplicate the same viewer or device within a window, rate-limit per IP and account, drop known bot signatures.</li><li><b>Delayed validation</b>: models over hours of data mark views invalid, and the public count is corrected downward.</li></ul><p>Keep raw events so counts can be recomputed, and keep suspicious views out of the number that pays creators.</p>', lvl: 'deep' },
    { q: 'How do you serve counts for a feed of 50 items?', a: '<p>One <code>MGET</code> against a cache keyed by item id. Misses fall through to the counter store in a single batched query and are written back with a short TTL. Hot items are refreshed by the aggregator, so they never expire under load.</p><p>The viewer\'s own like state is a separate batched lookup against the likes table (or a per-user cache of recent likes). Never derive it from the count.</p>', lvl: 'core' },
    { q: 'Redis INCR is atomic and fast. Why not just use that?', a: '<p>For many products you should. The limits to name:</p><ul><li><b>Durability</b>: with asynchronous replication a failover can lose the last increments.</li><li><b>One key, one node, one thread</b>: a single very hot key cannot be spread.</li><li><b>Memory</b>: billions of counters in RAM is expensive for items nobody reads.</li><li><b>No de-duplication</b>: INCR does not know who liked.</li></ul><p>So Redis is the fast buffer and read cache, and a database holds the record.</p>', lvl: 'core' },
    { q: 'How do counts work across regions?', a: '<p>Do not replicate one number with last-write-wins: concurrent increments in two regions would overwrite each other.</p><p>Either ship <b>events</b> to one aggregation region, or keep a <b>per-region count</b> and show the sum. The second is a grow-only counter CRDT: each region only increases its own entry, and merging takes the maximum per region. Unlikes need a second counter for decrements.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Postgres: dedupe row, sharded counter, batched upsert', lang: 'sql',
      code: `-- 1. Source of truth: one row per (user, item). The key IS the de-duplication.
CREATE TABLE likes (
  user_id    bigint NOT NULL,
  item_id    bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

INSERT INTO likes (user_id, item_id) VALUES (:user, :item)
ON CONFLICT DO NOTHING;          -- row count 1 => new like, emit +1; 0 => retry, emit nothing

-- 2a. Direct writes: spread one counter over N rows
CREATE TABLE item_counts (
  item_id bigint   NOT NULL,
  shard   smallint NOT NULL,
  likes   bigint   NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, shard)
);

INSERT INTO item_counts (item_id, shard, likes)
VALUES (:item, floor(random() * 32)::int, 1)
ON CONFLICT (item_id, shard) DO UPDATE SET likes = item_counts.likes + 1;

SELECT sum(likes) FROM item_counts WHERE item_id = :item;   -- read = sum of shards

-- 2b. Batched writes: the aggregator sends one row per item per window
INSERT INTO item_counts (item_id, shard, likes)
SELECT item_id, 0, delta FROM unnest(:items::bigint[], :deltas::bigint[]) AS t(item_id, delta)
ON CONFLICT (item_id, shard) DO UPDATE SET likes = item_counts.likes + EXCLUDED.likes;`,
      note: 'Sort the batch by <code>item_id</code> before sending it, so two aggregator instances never lock the same rows in opposite order and deadlock.'
    },
    {
      title: 'Spring Boot: Kafka batch → one upsert per item, replay-safe', lang: 'java',
      code: `@Component
public class LikeAggregator {
  private final JdbcTemplate jdbc;
  public LikeAggregator(JdbcTemplate jdbc) { this.jdbc = jdbc; }

  // spring.kafka.listener.type=batch, enable-auto-commit=false, key = itemId
  @KafkaListener(topics = "like-events", groupId = "like-aggregator")
  @Transactional
  public void onBatch(List<ConsumerRecord<Long, Integer>> records) {
    Map<Long, Long> delta = new TreeMap<>();               // sorted: stable lock order
    Map<Integer, Long> maxOffset = new HashMap<>();
    for (ConsumerRecord<Long, Integer> r : records) {
      Long done = jdbc.query(
          "SELECT last_offset FROM agg_offsets WHERE topic = ? AND part = ?",
          rs -> rs.next() ? rs.getLong(1) : -1L, r.topic(), r.partition());
      if (r.offset() <= done) continue;                    // already applied before a crash
      delta.merge(r.key(), (long) r.value(), Long::sum);   // value is +1 or -1
      maxOffset.merge(r.partition(), r.offset(), Math::max);
    }
    jdbc.batchUpdate("""
        INSERT INTO item_counts (item_id, shard, likes) VALUES (?, 0, ?)
        ON CONFLICT (item_id, shard) DO UPDATE SET likes = item_counts.likes + EXCLUDED.likes
        """, delta.entrySet().stream().map(e -> new Object[] { e.getKey(), e.getValue() }).toList());
    maxOffset.forEach((part, off) -> jdbc.update("""
        INSERT INTO agg_offsets (topic, part, last_offset) VALUES ('like-events', ?, ?)
        ON CONFLICT (topic, part) DO UPDATE SET last_offset = EXCLUDED.last_offset
        """, part, off));
  }   // counts and offsets commit together: a replayed batch is skipped
}`,
      note: 'The offset table lives in the same database as the counts, so both commit in one transaction. For brevity the offset is looked up per record; in real code read it once per partition. A batch of 500 records for one viral item becomes a single <code>+500</code>.'
    },
    {
      title: 'Python: unique viewers with Redis HyperLogLog', lang: 'python',
      code: `import datetime as dt
import redis

r = redis.Redis(decode_responses=True)

def record_view(item_id: int, viewer_id: str) -> bool:
    """Count a view at most once per viewer per 30 minutes; track uniques per day."""
    # cheap replay filter: SET NX with a TTL succeeds only for the first view in the window
    if not r.set(f"seen:{item_id}:{viewer_id}", 1, nx=True, ex=1800):
        return False
    day = dt.date.today().isoformat()
    pipe = r.pipeline()
    pipe.incr(f"views:{item_id}")                 # total valid views
    pipe.pfadd(f"uv:{item_id}:{day}", viewer_id)  # distinct viewers, <= 12 KB
    pipe.expire(f"uv:{item_id}:{day}", 90 * 86400)
    pipe.execute()
    return True

def unique_viewers(item_id: int, days: int = 7) -> int:
    today = dt.date.today()
    keys = [f"uv:{item_id}:{(today - dt.timedelta(d)).isoformat()}" for d in range(days)]
    return r.pfcount(*keys)                       # union of the daily sketches, no double counting`,
      note: 'On Redis Cluster a multi-key <code>PFCOUNT</code> needs all keys in one slot: use a hash tag such as <code>uv:{item_id}:day</code> with braces around the item id. The <code>seen:</code> keys cost memory per viewer; at large scale that filter moves into the stream job.'
    }
  ],

  related: ['top-k', 'ad-click-aggregation', 'stream-analytics', 'distributed-cache', 'leaderboard', 'message-queue', 'realtime-delivery', 'metrics-tsdb']
});
