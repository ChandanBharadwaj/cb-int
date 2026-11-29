SD.register({
  slug: 'pastebin',
  domain: 6,
  title: 'Pastebin',
  examples: 'Pastebin, GitHub Gist',
  tagline: 'Store a block of text, hand back a short unguessable link, serve it fast, and make it <b>really disappear</b> when it expires.',
  tldr: {
    problem: 'Users paste text from a few bytes to a few megabytes. Each paste needs a short link, fast reads, an optional expiry, and optional "read once" behaviour.',
    idea: 'Put the <b>text in object storage</b> and a small <b>metadata row in a database</b>. The row holds the key, the owner, the expiry time and a pointer to the blob. Serve public pastes through a <b>cache and a CDN</b>.',
    insight: 'Expiry is two jobs. <b>Hide</b> the paste the instant it expires (a check on every read). <b>Delete</b> the bytes later in bulk (a background sweeper). Never rely on the delete being on time.',
    numbers: [
      { v: '62¹⁰ ≈ 8×10¹⁷', l: 'possible 10-character base62 keys (math)' },
      { v: '~10 KB', l: 'typical paste size (estimate)' },
      { v: 'days', l: 'delay before DynamoDB TTL or S3 lifecycle actually deletes (AWS docs)' }
    ]
  },

  intro: {
    what: 'A pastebin is a website where you paste a block of text, such as a log file or a code snippet, and get back a <b>short link</b>. Anyone with the link can read the text. A paste can be set to <b>expire</b>, which means the service removes it after a chosen time.',
    analogy: {
      icon: '🧳',
      title: 'A left-luggage room at a station',
      text: 'You hand over a bag and get a small numbered ticket. The clerk writes the ticket number, the shelf and the pick-up deadline in a ledger, and puts the bag on a shelf in the back room. The ledger is small and is checked on every visit. The bags are bulky and live elsewhere. After the deadline the clerk refuses the ticket at once, even if the bag is only cleared out at the end of the week. One difference: a paste can be read by many people at once, and a bag cannot.'
    },
    problem: 'Imagine one database table with a big text column. It works for a thousand pastes. With millions, the table is mostly megabyte blobs, backups take hours, one viral paste hammers the database, and expired text sits on disk forever. The core question is <b>where do the bytes live, and how do they reliably go away?</b>',
    story: [
      {
        stage: 'naive',
        title: 'One table with a text column',
        text: 'Each paste is <b>one row</b>: an id that counts up, and the text. The link is the id. Reads and writes are single queries. People build this first because it takes an hour.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'paste + read', kind: 'client', at: [210, 0] },
            { id: 'app', label: 'App server', sub: 'INSERT / SELECT', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'One table', sub: 'id, text', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'db' }],
          flow: ['u>app', 'app>db']
        }
      },
      {
        stage: 'breaks',
        title: 'Guessable links, a bloated database, dead data',
        text: 'Ids that count up let anyone read paste 1001 after seeing paste 1000. Large texts make the table huge and slow to back up. A viral paste sends every read to the database. Expired rows are <b>never cleaned up</b>, so storage only grows.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users ×1M', sub: 'one viral paste', kind: 'client', at: [210, 0] },
            { id: 'bad', label: 'Scraper', sub: 'id + 1, id + 2…', kind: 'client', at: [350, 110] },
            { id: 'app', label: 'App server', sub: 'every read hits DB', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'One table', sub: 'mostly big text', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'bad', to: 'app' }, { from: 'app', to: 'db' }],
          flow: [['u>app', 'bad>app'], 'app>db'],
          err: ['db'], warn: ['bad'],
          badges: { db: ['bloated', 'err'], bad: ['reads all', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Small row, big blob, random key, cache in front',
        text: 'Give each paste a <b>random key</b>. Keep a small row (key, expiry, pointer) in the database and the text in <b>object storage</b>, a cheap store built for large files. Put a <b>cache</b> in front for hot pastes. A background job deletes what has expired.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'paste + read', kind: 'client', at: [70, 0] },
            { id: 'cdn', label: 'Cache / CDN', sub: 'hot pastes', kind: 'edge', at: [350, 0] },
            { id: 'app', label: 'Paste service', sub: 'random key', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'Metadata', sub: 'key, expiry, ptr', kind: 'store', at: [70, 220] },
            { id: 'blob', label: 'Object store', sub: 'the text', kind: 'store', at: [350, 220] },
            { id: 'gc', label: 'Sweeper', sub: 'deletes expired', kind: 'compute', at: [210, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'cdn', to: 'app' }, { from: 'app', to: 'db' }, { from: 'app', to: 'blob' }, { from: 'gc', to: 'db' }, { from: 'gc', to: 'blob' }],
          flow: ['u>app', ['app>db', 'app>blob'], ['gc>db', 'gc>blob']],
          ok: ['db', 'blob'],
          badges: { cdn: ['most reads', 'ok'] }
        }
      }
    ],
    usedBy: ['Pastebin.com', 'GitHub Gist', 'PrivateBin', 'Ubuntu Pastebin', 'Slack and Discord text snippets'],
    whenToUse: [
      'Users share <b>write-once text</b> by link: logs, snippets, config files',
      'Content should <b>expire</b> or be readable only once',
      'Reads far outnumber writes, and a few pastes get most of the traffic'
    ],
    whenNot: [
      'You only map a short key to a long URL: that is a <a href="url-shortener.html">URL Shortener</a>, with no blob to store',
      'Several people edit the same text live (see <a href="collab-editing.html">Collaborative Editing</a>)',
      'Files are large binaries with resumable upload: use <a href="object-storage.html">Object Storage</a> with direct uploads'
    ],
    glossary: [
      { term: 'Paste', def: 'One block of text stored under one key.' },
      { term: 'Object storage', def: 'A store for large blobs addressed by a key, such as Amazon S3. Cheap per gigabyte, slower per request than a database row.' },
      { term: 'Metadata', def: 'The small facts about a paste: key, owner, size, expiry time, visibility, and where the blob is.' },
      { term: 'Base62', def: 'An alphabet of 0-9, a-z and A-Z. Ten base62 characters give about 8×10¹⁷ different keys.' },
      { term: 'TTL', def: 'Time to live: how long something is kept before it expires.' },
      { term: 'Lazy expiry', def: 'Checking the expiry time when a paste is read, so an expired paste is hidden even if it has not been deleted yet.' },
      { term: 'Sweeper', def: 'A background job that finds expired rows and deletes their blobs and metadata in batches.' },
      { term: 'Burn after read', def: 'A paste that is destroyed the first time it is successfully read.' }
    ]
  },

  requirements: {
    functional: [
      'Create a paste from text; get back a short link',
      'Read a paste by its key (rendered or raw)',
      'Optional expiry: 10 minutes, 1 day, 1 month, never',
      'Visibility: public, unlisted (link only), private (owner only)',
      'Burn after read: the first successful read destroys the paste',
      'Owner can delete a paste; moderators can take one down'
    ],
    nonFunctional: [
      'Read p99 under ~200 ms from origin, far less from the CDN',
      'Durable: an accepted paste is never lost before it expires',
      'An expired paste is never served, not even from a cache',
      'Keys cannot be guessed or listed in order',
      'Hard size limit per paste (for example 1 MB), enforced before storing',
      'Read-heavy: roughly 10 reads per write, with a few very hot pastes'
    ],
    outOfScope: ['Editing with version history (Gist does this with Git)', 'Full-text search over public pastes', 'Syntax highlighting (done in the browser)', 'Comments and social features']
  },

  calculator: {
    inputs: [
      { id: 'pastes', label: 'New pastes per day', min: 10000, max: 100000000, value: 5000000, log: true },
      { id: 'size', label: 'Average paste size', min: 1000, max: 1000000, value: 10000, log: true, fmt: 'bytes' },
      { id: 'rw', label: 'Reads per write', min: 1, max: 100, value: 10, unit: '×' },
      { id: 'ret', label: 'Average lifetime before expiry', min: 1, max: 3650, value: 365, log: true, unit: 'days' },
      { id: 'peak', label: 'Peak-to-average ratio', min: 1, max: 10, step: 0.5, value: 3, unit: '×' },
      { id: 'hot', label: 'Share of one day\'s pastes kept in cache', min: 1, max: 100, value: 20, unit: '%' }
    ],
    outputs: [
      { label: 'Writes / second (peak)', f: (v) => (v.pastes / 86400) * v.peak },
      { label: 'Reads / second (peak)', f: (v) => (v.pastes / 86400) * v.rw * v.peak },
      { label: 'New text per day', fmt: 'bytes', f: (v) => v.pastes * v.size },
      { label: 'Text stored at steady state', fmt: 'bytes', f: (v) => v.pastes * v.size * v.ret },
      { label: 'Metadata at steady state (~200 B/row)', fmt: 'bytes', f: (v) => v.pastes * 200 * v.ret },
      { label: 'Cache RAM for hot pastes', fmt: 'bytes', f: (v) => v.pastes * v.size * v.hot / 100 }
    ],
    note: 'All inputs are <em>estimates</em>. Compare the two "steady state" lines: the text is about <b>50× larger</b> than the metadata. That gap is the reason for the split. The database stays small enough to index, back up and fail over quickly.'
  },

  api: [
    { m: 'POST', p: '/v1/pastes', d: 'Body <code>{text, expires_in, visibility, burn_after_read}</code> plus an <code>Idempotency-Key</code> header. Rejects with <code>413</code> above the size limit. Returns <code>{key, url, expires_at}</code>.' },
    { m: 'GET', p: '/{key}', d: 'Rendered page. Public pastes are cacheable; the <code>Cache-Control</code> max-age never exceeds the time left before expiry.' },
    { m: 'GET', p: '/raw/{key}', d: 'Plain text, streamed from object storage. <code>404</code> if missing, expired or burned. Served as <code>text/plain</code> with <code>nosniff</code> so it can never run as a script.' },
    { m: 'DELETE', p: '/v1/pastes/{key}', d: 'Owner or moderator delete. Marks the row deleted, purges the CDN, then removes the blob.' },
    { m: 'POST', p: '/v1/pastes/{key}/report', d: 'Abuse report. Queues the paste for the scanner and human review.' }
  ],
  dataModel: [
    { name: 'pastes', store: 'Postgres (or a key-value store)', fields: [['paste_key', 'char(10)', 'pk'], ['owner_id', 'bigint', 'idx'], ['blob_key', 'text'], ['size_bytes', 'int'], ['sha256', 'bytea'], ['visibility', 'enum'], ['burn_after_read', 'bool'], ['status', 'enum'], ['created_at', 'timestamptz'], ['expires_at', 'timestamptz', 'idx']], note: 'About 200 bytes per row. <code>expires_at</code> is indexed so the sweeper can find expired rows without scanning. Every lookup is by primary key.' },
    { name: 'paste blobs', store: 'Object storage', fields: [['blob_key', 'pastes/2026/11/29/<key>', 'pk'], ['body', 'gzip text'], ['content-type', 'text/plain']], note: 'Immutable. Written once, read many times, deleted once. A bucket lifecycle rule is the backstop for orphans.' },
    { name: 'paste cache', store: 'Redis', fields: [['paste:<key>', 'meta + text if small', 'pk'], ['TTL', 'min(1 h, time to expiry)']], note: 'Only small, public pastes. Burn-after-read and private pastes are never cached.' }
  ],

  architecture: {
    title: 'Pastebin architecture',
    nodes: [
      { id: 'cli', label: 'Client', sub: 'browser / CLI', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Creates pastes and opens paste links.' },
      { id: 'cdn', label: 'CDN', sub: 'public pastes', kind: 'edge', wide: [280, 110], tall: [105, 105], tip: 'Caches public pastes close to readers. The cache lifetime is capped at the time left before the paste expires.' },
      { id: 'gw', label: 'API gateway', sub: 'auth · rate limit · size', kind: 'edge', wide: [280, 330], tall: [315, 105], tip: 'Authenticates, rate-limits creates per user and IP, and rejects bodies over the size limit before they reach the service.' },
      { id: 'svc', label: 'Paste service', sub: 'stateless', kind: 'service', wide: [470, 220], tall: [210, 210], tip: 'Creates and reads pastes. Checks expiry and visibility on every read.' },
      { id: 'kgs', label: 'Key generator', sub: 'random base62', kind: 'compute', wide: [470, 0], tall: [70, 210], tip: 'Draws 10 random base62 characters from a cryptographic random source. The primary key rejects the rare collision.' },
      { id: 'cache', label: 'Cache', sub: 'Redis · hot pastes', kind: 'cache', wide: [470, 440], tall: [350, 210], tip: 'Holds metadata and small texts for hot public pastes, so most origin reads touch neither the database nor object storage.' },
      { id: 'meta', label: 'Metadata DB', sub: 'key → expiry, pointer', kind: 'store', wide: [660, 110], tall: [70, 315], tip: 'One small row per paste. The source of truth for whether a paste exists and is still alive.' },
      { id: 'gc', label: 'Expiry sweeper', sub: 'batch delete', kind: 'compute', wide: [660, 220], tall: [210, 315], tip: 'Runs every few minutes. Finds expired rows by index, deletes the blob first, then the row.' },
      { id: 'blob', label: 'Object store', sub: 'paste text', kind: 'store', wide: [660, 330], tall: [350, 315], tip: 'Stores the text as immutable objects. Cheap, durable and independent of the database.' },
      { id: 'q', label: 'Event queue', sub: 'paste.created', kind: 'queue', wide: [850, 110], tall: [70, 420], tip: 'Fed from the metadata table (outbox pattern), so an event exists if and only if the row was committed.' },
      { id: 'scan', label: 'Abuse scanner', sub: 'secrets · malware · spam', kind: 'ml', wide: [850, 330], tall: [350, 420], tip: 'Reads new pastes asynchronously and flags leaked credentials, malware links and spam. A flagged paste is blocked and purged from caches.' }
    ],
    edges: [
      { from: 'cli', to: 'cdn' },
      { from: 'cli', to: 'gw' },
      { from: 'cdn', to: 'svc' },
      { from: 'gw', to: 'svc' },
      { from: 'svc', to: 'kgs' },
      { from: 'svc', to: 'cache' },
      { from: 'svc', to: 'meta' },
      { from: 'svc', to: 'blob' },
      { from: 'gc', to: 'meta' },
      { from: 'gc', to: 'blob' },
      { from: 'meta', to: 'q', label: 'outbox' },
      { from: 'q', to: 'scan' },
      { from: 'scan', to: 'blob', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'create', title: 'Create a paste', tone: 'info',
      steps: [
        { text: 'The client posts the text. The gateway checks the <b>size limit</b> and the per-user <b>rate limit</b> first, so an oversized or abusive request never reaches storage.', flow: ['cli>gw', 'gw>svc'], badges: { gw: '≤ 1 MB ✓' } },
        { text: 'The service asks for a <b>random 10-character key</b>. It is not derived from the content and not a counter, so it cannot be guessed or listed.', flow: ['svc>kgs'], badges: { kgs: 'aZ3kP9xQ2b' } },
        { text: 'The compressed text is written to <b>object storage first</b>. If this step fails, nothing else has happened and the client simply retries.', flow: ['svc>blob'], badges: { blob: 'PUT ok' } },
        { text: 'Then the <b>metadata row</b> is inserted with the key, the blob pointer and <code>expires_at</code>. This commit is the moment the paste exists. A key collision fails the insert and the service retries with a new key.', flow: ['svc>meta'], badges: { meta: 'committed' }, tone: 'ok' },
        { text: 'The link is returned. In the background the row\'s <b>outbox event</b> reaches the scanner, which reads the text and looks for leaked secrets, malware links and spam.', flow: ['svc>gw', 'gw>cli', 'meta>q', 'q>scan', 'scan>blob'], badges: { scan: 'clean' } }
      ]
    },
    {
      id: 'viral', title: 'Scale: one paste goes viral', tone: 'warn',
      steps: [
        { text: 'A paste is posted on a busy forum. Thousands of readers open the same link every second.', flow: [['cli>cdn', 'cli>cdn']], warn: ['cdn'], badges: { cdn: ['20K req/s', 'warn'] }, tone: 'warn' },
        { text: 'The first request misses the CDN and goes to the origin. The service checks the <b>cache</b>, then the metadata row, then fetches the text.', flow: ['cdn>svc', 'svc>cache', 'svc>meta', 'svc>blob'], badges: { cache: 'miss' } },
        { text: 'The service fills the cache and answers with <code>Cache-Control: max-age</code> set to <b>the smaller of one hour and the time left before expiry</b>.', flow: ['svc>cache', 'svc>cdn'], badges: { cache: 'filled' } },
        { text: 'Every later reader is served by the CDN edge. The origin sees one request per edge location per cache lifetime, not 20,000 per second.', flow: [['cli>cdn', 'cli>cdn']], ok: ['cdn', 'svc'], badges: { cdn: ['hit', 'ok'] }, tone: 'ok' },
        { text: 'If many edges miss at once, <b>request coalescing</b> lets one request per key fetch the blob while the others wait for its result. The object store never sees a stampede.', nodes: ['svc', 'cache', 'blob'], ok: ['blob'], tone: 'ok' }
      ]
    },
    {
      id: 'expire', title: 'A paste expires', tone: 'warn',
      steps: [
        { text: 'The paste\'s <code>expires_at</code> passes. Nothing is deleted yet: the row and the blob are both still stored.', nodes: ['meta', 'blob'], warn: ['meta', 'blob'], badges: { meta: ['expired', 'warn'] }, tone: 'warn' },
        { text: 'A reader opens the link. The CDN copy has already aged out, because its lifetime was capped at the expiry time. The service reads the row and sees <code>expires_at &lt; now()</code>.', flow: ['cli>cdn', 'cdn>svc', 'svc>meta'] },
        { text: '<b>Lazy expiry</b>: the service returns <code>404</code> without touching object storage. The paste is hidden from this moment, whatever the sweeper is doing.', flow: ['svc>cdn', 'cdn>cli'], badges: { cli: ['404', 'warn'] }, tone: 'ok' },
        { text: 'Minutes later the <b>sweeper</b> selects a batch of expired rows using the index on <code>expires_at</code>. It deletes each blob first, then the rows.', flow: ['gc>meta', 'gc>blob', 'gc>meta'], badges: { gc: 'batch 1,000', blob: 'deleted' }, tone: 'ok' }
      ]
    },
    {
      id: 'burn', title: 'Burn after read: two readers race', tone: 'info',
      steps: [
        { text: 'A burn-after-read link is opened by two people at almost the same moment. These requests <b>bypass the CDN and the cache</b>: the response is marked <code>no-store</code>.', flow: [['cli>gw', 'cli>gw'], 'gw>svc'], labels: { cli: { label: 'Two readers', sub: 'same link' } } },
        { text: 'Each request runs the same statement: <code>UPDATE … SET status = \'BURNED\' WHERE paste_key = ? AND status = \'ACTIVE\' RETURNING blob_key</code>. The row lock makes them run one after the other.', flow: ['svc>meta'], badges: { meta: '1 row · 0 rows' } },
        { text: 'The <b>winner</b> got one row back. It fetches the text, returns it, and queues the blob for deletion.', flow: ['svc>blob', 'svc>gw', 'gw>cli'], badges: { blob: 'read once' }, tone: 'ok' },
        { text: 'The <b>loser</b> got zero rows back and returns <code>404</code>. No lock service and no "check then delete" was needed: one conditional write decides it.', nodes: ['svc', 'cli'], warn: ['cli'], badges: { cli: ['1 × text, 1 × 404', 'warn'] }, tone: 'warn' }
      ]
    },
    {
      id: 'orphan', title: 'Failure: crash between blob and row', tone: 'err',
      steps: [
        { text: 'The service writes the blob successfully.', flow: ['cli>gw', 'gw>svc', 'svc>blob'], badges: { blob: 'PUT ok' } },
        { text: 'The service crashes, or the database is unreachable, <b>before the metadata insert</b>. The client gets an error.', flow: ['svc>meta'], err: ['svc', 'meta'], badges: { meta: ['insert failed', 'err'] }, tone: 'err' },
        { text: 'The blob is now an <b>orphan</b>: bytes that no row points to. No reader can ever reach it, so this is wasted space and not a correctness bug. The opposite order would be worse: a row that points at nothing.', nodes: ['blob'], warn: ['blob'], badges: { blob: ['orphan', 'warn'] }, tone: 'warn' },
        { text: 'The client retries with the same <b>idempotency key</b> and gets a normal paste. A bucket <b>lifecycle rule</b> or a reconciliation job later deletes blobs with no matching row.', flow: ['cli>gw', 'gw>svc', 'svc>blob', 'svc>meta'], ok: ['meta'], badges: { meta: ['committed', 'ok'] }, tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Four real decisions. The meters assume 5 million pastes a day at about 10 KB each (illustrative).',
    controls: [
      { id: 'store', label: 'Where the text lives', type: 'seg', value: 'obj', options: [
        { v: 'db', l: 'Text column in the DB' }, { v: 'obj', l: 'Object storage' }, { v: 'hybrid', l: 'Hybrid: small inline' }] },
      { id: 'expiry', label: 'How expiry is enforced', type: 'seg', value: 'both', options: [
        { v: 'lazy', l: 'Check on read only' }, { v: 'ttl', l: 'Store TTL only' }, { v: 'both', l: 'Check on read + sweeper' }] },
      { id: 'cdn', label: 'Edge caching', type: 'seg', value: 'capped', options: [
        { v: 'none', l: 'None' }, { v: 'fixed', l: 'CDN, fixed 24 h' }, { v: 'capped', l: 'CDN, capped at expiry' }] },
      { id: 'keylen', label: 'Key length (base62)', type: 'range', min: 5, max: 16, step: 1, value: 10, unit: ' chars' }
    ],
    evaluate(s) {
      const perYear = 5e6 * 365;
      const textYear = perYear * 1e4;
      const metaYear = perYear * 200;
      const dbYear = s.store === 'db' ? textYear + metaYear : s.store === 'hybrid' ? metaYear + textYear * 0.08 : metaYear;
      const space = Math.pow(62, s.keylen);
      const odds = 1e9 / space; // chance one random guess hits one of a billion live pastes
      const collide = perYear / space;
      const latency = { db: 6, obj: 35, hybrid: 12 }[s.store];
      const metrics = [
        { k: 'Origin read (p50)', v: '≈ ' + latency + ' ms', s: { db: 0.9, obj: 0.6, hybrid: 0.82 }[s.store], hint: s.store === 'obj' ? 'row lookup + blob GET' : s.store === 'hybrid' ? 'most pastes are small' : 'one query' },
        { k: 'Database growth / year', v: SD.fmt.bytes(dbYear), s: s.store === 'db' ? 0.1 : s.store === 'hybrid' ? 0.6 : 0.9, hint: s.store === 'db' ? 'backups and failover get slow' : 'small and easy to operate' },
        { k: 'Expired paste can be served', v: s.expiry === 'ttl' ? 'yes, until the store deletes it' : s.cdn === 'fixed' ? 'yes, from the CDN for up to 24 h' : 'no', s: s.expiry === 'ttl' ? 0.1 : s.cdn === 'fixed' ? 0.2 : 0.95 },
        { k: 'Dead data kept', v: { lazy: 'forever', ttl: 'hours to days', both: 'minutes' }[s.expiry], s: { lazy: 0.05, ttl: 0.6, both: 0.9 }[s.expiry] },
        { k: 'Origin load for a viral paste', v: s.cdn === 'none' ? 'every read' : '≈ one per edge per TTL', s: s.cdn === 'none' ? 0.2 : 0.92 },
        { k: 'Odds one guess finds a paste', v: odds >= 1 ? 'certain' : '1 in ' + SD.fmt.num(1 / odds), s: odds > 1e-3 ? 0.05 : odds > 1e-7 ? 0.5 : 0.95, hint: 'with 1 billion live pastes' },
        { k: 'Insert retries from key clashes', v: collide >= 1 ? 'constant' : collide > 1e-4 ? SD.fmt.num(collide * perYear) + ' / year' : 'practically none', s: collide > 0.01 ? 0.1 : collide > 1e-4 ? 0.6 : 0.95 }
      ];
      const notes = [];
      if (s.store === 'db') notes.push('Postgres moves large values out of line (TOAST), but they still sit in the same database: every backup, replica and failover carries ' + SD.fmt.bytes(textYear) + ' of text per year.');
      if (s.store === 'hybrid') notes.push('Pastes under a few KB stay in the row and are read with one query. Only the large ones cost an object-store round trip. This adds a second code path to test.');
      if (s.store === 'obj') notes.push('Every origin read is two hops. The cache and CDN hide that for hot pastes.');
      if (s.expiry === 'lazy') notes.push('Readers never see an expired paste, but nothing is ever deleted. Storage cost and legal exposure grow without limit.');
      if (s.expiry === 'ttl') notes.push('Built-in TTLs delete <i>eventually</i>. AWS documents that DynamoDB TTL typically deletes within a few days, and that S3 lifecycle removal can lag. Without a read-time check, expired pastes stay visible in that gap.');
      if (s.cdn === 'fixed') notes.push('A paste with a 10-minute expiry cached for 24 hours is served long after it should be gone. Cap max-age at the remaining lifetime, and purge on delete.');
      if (s.keylen < 8) notes.push('A short key space can be enumerated. Rate limiting slows a scraper down; it does not stop one.');
      if (s.keylen > 12) notes.push('Longer keys are safer but harder to read aloud or type. Use them for unlisted pastes, where the key is the only secret.');
      let verdict;
      if (s.expiry === 'ttl') verdict = '❌ <b>Expired pastes are still readable</b> until the store gets round to deleting them. Add the read-time check.';
      else if (s.cdn === 'fixed') verdict = '❌ <b>The CDN outlives the paste.</b> Cap the cache lifetime at the time left before expiry.';
      else if (s.keylen < 8) verdict = '⚠ <b>Keys are guessable at scale.</b> Use at least 10 random base62 characters.';
      else if (s.store === 'db') verdict = '⚠ <b>Works for a small site.</b> At this volume the database becomes a blob store, which it is bad at.';
      else if (s.expiry === 'lazy') verdict = '⚠ <b>Correct for readers, but storage grows forever.</b> Add a sweeper.';
      else if (s.cdn === 'none') verdict = '👍 <b>Correct, but one viral paste lands on your origin.</b> Add a CDN for public pastes.';
      else if (s.store === 'hybrid') verdict = '✅ <b>Strong design:</b> small pastes in one query, large ones in object storage, hidden at expiry, deleted soon after.';
      else verdict = '✅ <b>The standard answer:</b> metadata row + object storage, read-time expiry check + sweeper, CDN capped at expiry.';
      return {
        metrics, verdict, notes,
        labels: {
          blob: s.store === 'db' ? { label: 'Text column', sub: 'inside the database' } : s.store === 'hybrid' ? { label: 'Object store', sub: 'only pastes > 4 KB' } : { label: 'Object store', sub: 'paste text' },
          gc: s.expiry === 'ttl' ? { label: 'Store TTL', sub: 'deletes eventually' } : { label: 'Expiry sweeper', sub: 'batch delete' },
          kgs: { label: 'Key generator', sub: s.keylen + ' base62 chars' }
        },
        hide: (s.cdn === 'none' ? ['cdn'] : []).concat(s.expiry === 'lazy' ? ['gc'] : []),
        warn: (s.store === 'db' ? ['meta'] : []).concat(s.cdn === 'fixed' ? ['cdn'] : []).concat(s.keylen < 8 ? ['kgs'] : []),
        err: s.expiry === 'ttl' ? ['gc'] : [],
        ok: s.cdn === 'capped' ? ['cdn'] : [],
        badges: { meta: [SD.fmt.bytes(dbYear) + ' / yr', s.store === 'db' ? 'err' : 'info'] },
        flow: (s.cdn === 'none' ? ['cli>gw', 'gw>svc'] : ['cli>cdn', 'cdn>svc']).concat(['svc>cache', 'svc>meta']).concat(s.store === 'db' ? [] : ['svc>blob'])
      };
    }
  },

  widget: {
    title: 'Expiry: hidden at once, deleted later',
    caption: 'Each bar is a paste on a timeline; the vertical line is <b>now</b>. Create pastes, then <b>tap a row to read it</b>. Watch an expired paste return 404 while its bytes are still stored, until the sweeper runs. Race two readers on a burn-after-read paste: exactly one wins.'
  },

  realWorld: {
    intro: 'Paste services rarely publish architecture posts, so this section leans on official product and cloud documentation. Each item shows one design choice from this page in a real product.',
    timeline: [
      { when: 'Docs, as of 2026', who: 'GitHub Gist', title: 'A paste as a Git repository', text: 'GitHub\'s documentation says <b>every gist is a Git repository</b>, so it can be forked and cloned. That buys version history at the cost of a much heavier object per paste than a single blob.', src: 0 },
      { when: 'Docs, as of 2026', who: 'GitHub Gist', title: '"Secret" means unlisted, not private', text: 'Secret gists do not appear in Discover and are not searchable by others, but the docs state plainly that they <b>are not private</b>: anyone who has or finds the URL can read one. The key is the only protection, which is why key length matters.', src: 0 },
      { when: 'Project README, as of 2026', who: 'PrivateBin', title: 'Zero-knowledge pastes and burn after reading', text: 'PrivateBin encrypts in the browser with <b>256-bit AES-GCM</b>. The key travels in the URL fragment, which browsers do not send to the server, so the operator cannot read pastes. It offers burn after reading as an expiry option.', src: 1 },
      { when: 'Docs, as of 2026', who: 'Amazon S3', title: 'Lifecycle expiry is not instant', text: 'The S3 user guide warns that there may be a <b>delay between the expiration date and the date S3 removes the object</b>. A lifecycle rule is a good backstop for cleanup, not a way to hide a paste on time.', src: 2 },
      { when: 'Docs, as of 2026', who: 'Amazon DynamoDB', title: 'TTL deletes within days, so filter on read', text: 'DynamoDB documents that expired items are <b>typically deleted within a few days</b> and still appear in reads until then. AWS recommends a filter on the expiry attribute. That is exactly the lazy-expiry check.', src: 3 }
    ],
    lessons: [
      'Split by size: <b>small, indexed metadata</b> in a database, <b>large immutable text</b> in object storage.',
      '<b>Hiding and deleting are separate.</b> Check expiry on every read; delete in the background.',
      'An unlisted link is only as private as its key is long and random.',
      'Burn-after-read is one <b>conditional write</b>, not a read followed by a delete.'
    ],
    sources: [
      { title: 'Creating gists', url: 'https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists', pub: 'GitHub Docs' },
      { title: 'PrivateBin: a minimalist, open source online pastebin where the server has zero knowledge of pasted data', url: 'https://github.com/PrivateBin/PrivateBin/', pub: 'PrivateBin project' },
      { title: 'Expiring objects', url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html', pub: 'Amazon S3 User Guide' },
      { title: 'Using time to live (TTL) in DynamoDB', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html', pub: 'Amazon DynamoDB Developer Guide' },
      { title: 'Working with expired items and time to live (TTL)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ttl-expired-items.html', pub: 'Amazon DynamoDB Developer Guide' },
      { title: 'PrivateBin FAQ', url: 'https://github.com/PrivateBin/PrivateBin/wiki/FAQ', pub: 'PrivateBin wiki' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Text storage', '<b>Database column</b>: one query, one system', '<b>Object storage</b>: cheap, keeps the DB small', 'Column for a small internal tool; object storage beyond a few hundred GB. Hybrid if most pastes are tiny'],
      ['Key', '<b>Random base62</b>: unguessable, needs a uniqueness check', '<b>Counter or Snowflake id</b>: no collisions, but ordered', 'Random for anything unlisted. Ordered ids only when every paste is public anyway'],
      ['Expiry', '<b>Store TTL / lifecycle</b>: no code, deletes late', '<b>Read check + sweeper</b>: exact, more code', 'Always do the read check. Use the store TTL as a backstop'],
      ['Cleanup', '<b>DELETE batches</b>: simple, causes vacuum work', '<b>Drop a partition</b> per expiry day: instant', 'Partition by <code>expires_at</code> when most pastes expire and volume is high'],
      ['Burn after read', '<b>Conditional UPDATE</b>: exactly one winner', '<b>Read then delete</b>: two readers can both win', 'Always the conditional write'],
      ['Private pastes', '<b>Server-side auth check</b>: can scan for abuse', '<b>Client-side encryption</b>: operator cannot read', 'Encryption when trust matters more than moderation']
    ]
  },
  failures: [
    { f: 'Crash after the blob write, before the row insert', detect: 'Blobs with no matching row (inventory report vs. table)', fix: 'Harmless orphan. A lifecycle rule or reconciliation job deletes it. Never insert the row first.' },
    { f: 'Sweeper is down or behind', detect: 'Age of the oldest expired row; count of expired rows', fix: 'Readers are unaffected because of the read-time check. Alert, then catch up in batches.' },
    { f: 'CDN serves a paste after expiry or takedown', detect: 'Synthetic probe that creates a short-lived paste and reads it after expiry', fix: 'Cap max-age at the remaining lifetime; purge by URL on delete; never cache private or burn pastes.' },
    { f: 'Key collision on insert', detect: 'Unique-violation error from the primary key', fix: 'Retry with a new random key. With 10 characters this is extremely rare.' },
    { f: 'Viral paste overloads the origin', detect: 'Per-key request rate; object-store GET rate', fix: 'CDN and cache for public pastes, plus request coalescing so one fetch serves all waiters.' },
    { f: 'Service used to host malware, phishing or leaked secrets', detect: 'Scanner hits, user reports, sudden traffic to brand-new pastes', fix: 'Async scanning, rate limits on anonymous creates, fast takedown that also purges caches.' },
    { f: 'Huge uploads exhaust memory', detect: 'Request body size metrics, 413 rate', fix: 'Enforce the limit at the gateway and stream the body to storage; never buffer it whole.' }
  ],

  interview: [
    { q: 'Why not just store the text in the database?', a: '<p>You can, for a small service. The trouble starts with volume: the text is roughly <b>50× larger than the metadata</b>. Every backup, replica, failover and vacuum then carries terabytes of data that is never queried by content.</p><p>Object storage is cheaper per gigabyte and already replicated. The database stays small, so lookups by key and by <code>expires_at</code> stay fast.</p>', fu: 'When is a hybrid worth it? (When most pastes are a few KB: keep those inline and skip the second hop.)', lvl: 'core' },
    { q: 'How do you generate the key, and how is this different from a URL shortener?', a: '<p>Draw <b>10 random base62 characters</b> from a cryptographic random source and let the primary key reject the rare collision. That gives about 8×10¹⁷ keys.</p><p>A <a href="url-shortener.html">URL shortener</a> often uses a counter or a <a href="unique-id.html">Snowflake-style id</a> encoded in base62, because short links are public anyway. Here an unlisted paste is protected <i>only</i> by its key, so the key must not be ordered or predictable.</p>', lvl: 'core' },
    { q: 'In what order do you write the blob and the metadata row?', a: '<p><b>Blob first, row second.</b> The row commit is what makes the paste exist. If the service dies in between, you are left with an orphan blob that nobody can reach. That wastes a little space and a cleanup job removes it.</p><p>The other order can leave a visible row that points to nothing, which is a user-facing error.</p>', fu: 'How do you find orphans? (Compare a storage inventory listing against the table, or give uncommitted blobs a short lifecycle under a "pending/" prefix.)', lvl: 'core' },
    { q: 'How does expiry work?', a: '<p>Two mechanisms with different jobs:</p><ul><li><b>Read-time check</b>: every read tests <code>expires_at &gt; now()</code>. An expired paste returns 404 immediately.</li><li><b>Sweeper</b>: a background job selects expired rows by index in batches, deletes the blob, then the row.</li></ul><p>Store-native TTLs such as S3 lifecycle or DynamoDB TTL only promise eventual deletion, so they cannot replace the read check.</p>', lvl: 'core' },
    { q: 'How do you delete hundreds of millions of expired rows without hurting the database?', a: '<p>Small batches with <code>FOR UPDATE SKIP LOCKED</code>, so several sweepers can work in parallel and never block readers for long.</p><p>At higher volume, <b>partition the table by expiry day</b>. Dropping a whole partition is a quick metadata operation and leaves no dead rows for vacuum. Pastes that never expire go in a default partition.</p>', lvl: 'deep' },
    { q: 'How do you implement burn after read correctly?', a: '<p>With a single conditional write:</p><p><code>UPDATE pastes SET status = \'BURNED\' WHERE paste_key = ? AND status = \'ACTIVE\' RETURNING blob_key</code></p><p>The row lock serialises concurrent readers. Exactly one gets a row back and may fetch the text. The others get zero rows and a 404. The response is <code>no-store</code>, and these pastes skip the cache and the CDN.</p>', fu: 'What about link previews from chat apps? (Bots would burn the paste. Show a confirmation page and burn only on an explicit POST.)', lvl: 'deep' },
    { q: 'How do you cache pastes when they can expire or be deleted?', a: '<p>Pastes are immutable, which makes them ideal cache content. The only risk is serving one after it should be gone. So:</p><ul><li>Cache lifetime = <b>min(default, time left before expiry)</b>, in Redis and in <code>Cache-Control</code>.</li><li>On delete or takedown, <b>purge</b> the cache key and the <a href="cdn.html">CDN</a> URL.</li><li>Never cache private or burn-after-read pastes.</li></ul>', lvl: 'core' },
    { q: 'What is the difference between unlisted and private?', a: '<p><b>Unlisted</b>: anyone with the link can read it. Security rests on the key being unguessable. GitHub documents the same model for secret gists.</p><p><b>Private</b>: the server checks the caller\'s identity against the owner on every read, so responses cannot be shared through a public cache.</p><p>A third model is <b>client-side encryption</b>, where the key sits in the URL fragment and the server stores only ciphertext.</p>', lvl: 'core' },
    { q: 'How do you enforce the size limit?', a: '<p>At three layers. The gateway rejects on <code>Content-Length</code>. The service counts bytes while <b>streaming</b> the body and aborts past the limit, because the header can lie or be missing. The storage write uses the exact length.</p><p>For large limits, hand the client a <b>pre-signed upload URL</b> with a size condition so the bytes never pass through your servers.</p>', lvl: 'deep' },
    { q: 'How do you stop the service being used for abuse?', a: '<p>Layers again: rate limits and CAPTCHAs on anonymous creates, a size limit, and an <b>asynchronous scanner</b> fed by an event per new paste. It looks for credential patterns, known malware hashes and spam links.</p><p>Flagged pastes are blocked in metadata and purged from caches. Serve raw text as <code>text/plain</code> with <code>X-Content-Type-Options: nosniff</code> from a separate domain, so a paste can never run as a script on your main site.</p>', lvl: 'deep' },
    { q: 'Would you deduplicate identical pastes?', a: '<p>You can store blobs under their <b>SHA-256</b> so identical text is stored once, with a reference count. It saves space for common content.</p><p>The cost is complexity: deleting needs reference counting, and "this exact text already exists" can leak information between users. For small text pastes I would skip it and mention it as an option.</p>', lvl: 'deep' },
    { q: 'How does the design change across regions?', a: '<p>Pastes are immutable, so replication is easy: replicate the bucket, replicate metadata asynchronously, and let the CDN serve most reads.</p><p>The hard cases are the ones that need a single decision: burn after read and delete. Route those to the paste\'s <b>home region</b>, encoded in the key or the row, so the conditional write happens in one place.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Spring Boot: create a paste (blob first, row second)', lang: 'java',
      code: `// Spring Boot 3.2+, AWS SDK for Java v2
@Service
public class PasteService {
  private static final String ALPHABET =
      "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  private static final int MAX_BYTES = 1_000_000;
  private final SecureRandom random = new SecureRandom();
  private final S3Client s3;
  private final JdbcClient jdbc;

  public PasteService(S3Client s3, JdbcClient jdbc) { this.s3 = s3; this.jdbc = jdbc; }

  String newKey() {                       // 10 chars = about 59.5 bits
    StringBuilder sb = new StringBuilder(10);
    for (int i = 0; i < 10; i++) sb.append(ALPHABET.charAt(random.nextInt(62)));
    return sb.toString();
  }

  public String create(byte[] text, Duration ttl, boolean burn) {
    if (text.length > MAX_BYTES) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
    for (int attempt = 0; attempt < 3; attempt++) {
      String key = newKey();
      String blobKey = "pastes/" + LocalDate.now(ZoneOffset.UTC) + "/" + key;
      s3.putObject(b -> b.bucket("pastes").key(blobKey).contentType("text/plain; charset=utf-8"),
                   RequestBody.fromBytes(text));            // 1. blob first
      try {
        jdbc.sql("""
            INSERT INTO pastes (paste_key, blob_key, size_bytes, burn_after_read, expires_at)
            VALUES (:k, :b, :n, :burn, now() + make_interval(secs => :ttl))""")
            .param("k", key).param("b", blobKey).param("n", text.length)
            .param("burn", burn).param("ttl", ttl.toSeconds())
            .update();                                      // 2. row commit = paste exists
        return key;
      } catch (DuplicateKeyException e) {                   // key clash: delete blob, retry
        s3.deleteObject(b -> b.bucket("pastes").key(blobKey));
      }
    }
    throw new IllegalStateException("could not allocate a key");
  }
}`,
      note: '<code>SecureRandom.nextInt(62)</code> is unbiased. A crash between step 1 and step 2 leaves an orphan blob, which a bucket lifecycle rule cleans up. For bodies larger than a few MB, stream to S3 and do not hold a <code>byte[]</code>.'
    },
    {
      title: 'Postgres: schema, read check, burn, sweep', lang: 'sql',
      code: `CREATE TABLE pastes (
  paste_key       char(10)    PRIMARY KEY,
  owner_id        bigint,
  blob_key        text        NOT NULL,
  size_bytes      int         NOT NULL CHECK (size_bytes <= 1000000),
  burn_after_read boolean     NOT NULL DEFAULT false,
  status          text        NOT NULL DEFAULT 'ACTIVE',
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL DEFAULT 'infinity'
);
CREATE INDEX pastes_expiry ON pastes (expires_at) WHERE expires_at < 'infinity';

-- Normal read: lazy expiry. Zero rows means 404.
SELECT blob_key, size_bytes FROM pastes
 WHERE paste_key = $1 AND status = 'ACTIVE' AND expires_at > now()
   AND NOT burn_after_read;

-- Burn after read: one conditional write, exactly one winner.
UPDATE pastes SET status = 'BURNED', expires_at = now()   -- sweeper picks it up
 WHERE paste_key = $1 AND status = 'ACTIVE' AND expires_at > now()
   AND burn_after_read
RETURNING blob_key;

-- Sweeper, run in a loop inside one transaction per batch:
--   lock a batch, delete those blobs, delete the rows, commit.
SELECT paste_key, blob_key FROM pastes
 WHERE expires_at < now()
 ORDER BY expires_at
 LIMIT 1000
   FOR UPDATE SKIP LOCKED;

DELETE FROM pastes WHERE paste_key = ANY($1);   -- keys from the batch above`,
      note: 'The partial index skips the pastes that never expire. <code>SKIP LOCKED</code> lets several sweepers run without waiting on each other. Blob deletes are idempotent, so a sweeper that crashes mid-batch is safe to rerun.'
    }
  ],

  related: ['url-shortener', 'unique-id', 'object-storage', 'cdn', 'distributed-cache', 'rate-limiter']
});

/* the knobs reuse the architecture diagram */
(function () { const d = SD.data; d.knobs.diagram = d.architecture; })();
