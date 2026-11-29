SD.register({
  slug: 'metrics-tsdb',
  domain: 7,
  title: 'Metrics & Time-Series Database',
  examples: 'Prometheus, Gorilla, InfluxDB, M3, VictoriaMetrics',
  tagline: 'Store billions of timestamped numbers in <b>a byte or two each</b>, and still answer "what was p99 latency per service over the last week?" in under a second.',
  tldr: {
    problem: 'Every server, container and endpoint reports numbers every few seconds. That is millions of writes per second, almost never updated, queried mostly for the last hour, and far too many rows for a general-purpose database.',
    idea: 'Store data <b>per series</b>, not per row. A series is a metric name plus labels. Its samples are appended in time order to an in-memory <b>head block</b> protected by a <b>write-ahead log</b>, <b>compressed</b> against the previous sample, then cut into immutable time blocks that are <b>downsampled</b> as they age.',
    insight: 'Neighbouring samples look alike: the timestamp gap is constant and the value barely moves. Storing only <i>what changed</i> shrinks a 16-byte sample to between one and two bytes. The limit is not the number of samples but the number of <b>distinct series</b>: cardinality.',
    numbers: [
      { v: '16 → 1.37 B', l: 'bytes per sample after Gorilla compression (Facebook, 2015 paper)' },
      { v: '2 h', l: 'span of a Prometheus block; the newest one lives in memory (Prometheus docs)' },
      { v: '6.6 B', l: 'time series held in Uber\'s M3 (2018 post)' }
    ]
  },

  intro: {
    what: 'A metrics database stores <b>measurements over time</b>: CPU use, request counts, queue lengths, latencies. Each measurement is a number with a timestamp and a few labels saying what it describes. The database keeps them cheaply and answers the queries behind dashboards and alerts.',
    analogy: {
      icon: '📓',
      title: 'A ship\'s logbook',
      text: 'A watch officer writes the speed every fifteen minutes. A careful one writes the full time and speed on each line. An experienced one writes "same interval, same speed" as a single tick mark, and only writes a number when something changed. Old logbooks are not kept line by line: they are summarised as one line per day. A metrics database does both of these things automatically, for millions of logbooks at once. Unlike the officer, it keeps the tick marks exact: nothing is lost until old data is summarised.'
    },
    problem: 'A fleet of ten thousand machines, each reporting a thousand numbers every fifteen seconds, produces nearly sixty billion samples a day. During an outage someone asks: <b>"what changed five minutes ago, and on which machines?"</b> The answer must come from data written seconds earlier, while those writes are still pouring in.',
    story: [
      {
        stage: 'naive',
        title: 'One row per measurement in SQL',
        text: 'Create a table <code>(time, metric, labels, value)</code>, add an index on metric and time, and insert a row for every measurement. Queries are plain SQL with <code>GROUP BY</code>. For a handful of servers this works well.',
        scene: {
          nodes: [
            { id: 'app', label: 'Servers', sub: 'report numbers', kind: 'client', at: [70, 0] },
            { id: 'db', label: 'SQL table', sub: 'row per sample', kind: 'store', at: [350, 0] },
            { id: 'dash', label: 'Dashboard', sub: 'GROUP BY time', kind: 'client', at: [350, 120] }
          ],
          edges: [{ from: 'app', to: 'db' }, { from: 'dash', to: 'db' }],
          flow: ['app>db', 'dash>db']
        }
      },
      {
        stage: 'breaks',
        title: 'Billions of rows a day, each one mostly repetition',
        text: 'Every row repeats the metric name and labels, and carries row overhead and index entries: often <b>50 bytes or more</b> for an 8-byte number. Inserts update B-tree indexes at random places. A one-week chart scans hundreds of millions of rows.',
        scene: {
          nodes: [
            { id: 'app', label: 'Servers ×10K', sub: '660K rows/s', kind: 'client', at: [70, 0] },
            { id: 'db', label: 'SQL table', sub: 'index > data', kind: 'store', at: [350, 0] },
            { id: 'dash', label: 'Dashboard', sub: 'times out', kind: 'client', at: [350, 120] }
          ],
          edges: [{ from: 'app', to: 'db' }, { from: 'dash', to: 'db' }],
          flow: [['app>db', 'app>db'], 'dash>db'],
          err: ['db'], warn: ['dash'],
          badges: { db: ['disk + index churn', 'err'], dash: ['slow', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Group by series, append, compress, then summarise',
        text: 'Store the labels <b>once</b> per series. Append each new sample to that series in memory, written as the <b>difference</b> from the previous one. A log on disk covers crashes. Every two hours the memory is frozen into a compact file, and old files are reduced to one point per five minutes or per hour.',
        scene: {
          nodes: [
            { id: 'app', label: 'Servers', sub: 'report numbers', kind: 'client', at: [70, 0] },
            { id: 'head', label: 'Head block', sub: 'RAM · compressed', kind: 'cache', at: [350, 0] },
            { id: 'wal', label: 'Write-ahead log', sub: 'crash safety', kind: 'queue', at: [210, 110] },
            { id: 'blk', label: 'Blocks', sub: '2 h files · index', kind: 'store', at: [350, 220] },
            { id: 'dash', label: 'Dashboard', sub: 'fast', kind: 'client', at: [70, 220] }
          ],
          edges: [{ from: 'app', to: 'head' }, { from: 'head', to: 'wal' }, { from: 'head', to: 'blk' }, { from: 'dash', to: 'blk' }, { from: 'dash', to: 'head' }],
          flow: ['app>head', 'head>wal', 'head>blk', ['dash>head', 'dash>blk']],
          ok: ['head', 'blk'],
          badges: { head: ['~1.4 B / sample', 'ok'] }
        }
      }
    ],
    usedBy: ['Prometheus (Kubernetes monitoring)', 'Grafana Mimir, Thanos, Cortex', 'Datadog and New Relic metrics', 'Facebook Gorilla', 'Uber M3', 'InfluxDB and VictoriaMetrics', 'Amazon CloudWatch'],
    whenToUse: [
      'Numeric measurements arrive continuously and are almost never updated',
      'Queries are mostly recent, by time range, aggregated across labels',
      'You need dashboards and alerts over thousands of machines or services'
    ],
    whenNot: [
      'You need the raw event with its text and fields: that is logs or traces (see <a href="observability.html">Log Aggregation & Observability</a>)',
      'Each event has an unbounded id such as user or order: use an analytics store (see <a href="stream-analytics.html">Real-Time Stream Analytics</a>)',
      'The numbers are business records that must be exact forever: use a transactional database'
    ],
    glossary: [
      { term: 'Sample', def: 'One measurement: a timestamp and a number.' },
      { term: 'Label', def: 'A key and value that describes a measurement, such as <code>service="checkout"</code>.' },
      { term: 'Time series', def: 'All samples that share the same metric name and the same set of labels.' },
      { term: 'Cardinality', def: 'The number of distinct time series; it grows with every new combination of label values.' },
      { term: 'Scrape', def: 'The database fetching the current numbers from a service over HTTP on a timer.' },
      { term: 'Write-ahead log (WAL)', def: 'A file that records every incoming sample before it is acknowledged, so memory can be rebuilt after a crash.' },
      { term: 'Head block', def: 'The in-memory part of the database that holds the most recent couple of hours.' },
      { term: 'Downsampling', def: 'Replacing many old samples with a few summaries (min, max, sum, count) per longer interval.' }
    ]
  },

  requirements: {
    functional: [
      'Ingest samples as (metric, labels, timestamp, value)',
      'Query by label matchers and time range, with aggregation (sum, rate, quantile)',
      'Evaluate alert rules on a schedule and notify',
      'Pre-compute expensive queries as recording rules',
      'Retention tiers: raw for days, summaries for months or years',
      'Discover what to monitor automatically as services start and stop'
    ],
    nonFunctional: [
      'Millions of samples per second, write-heavy (far more writes than reads)',
      'Recent data queryable within seconds of being written',
      'Dashboard queries under ~1 s for the last hours; a few seconds for months',
      'About 1–2 bytes per sample on disk',
      'Monitoring stays up when the things it monitors are down',
      'Losing a few seconds of samples in a crash is acceptable; losing hours is not'
    ],
    outOfScope: ['Logs and traces (see Log Aggregation & Observability)', 'Agent and collector pipeline details', 'Dashboard UI', 'Anomaly detection models']
  },

  calculator: {
    inputs: [
      { id: 'targets', label: 'Monitored targets (hosts, pods)', min: 100, max: 1000000, value: 10000, log: true },
      { id: 'per', label: 'Series per target', min: 100, max: 20000, value: 1000, log: true },
      { id: 'interval', label: 'Scrape interval', min: 5, max: 120, step: 5, value: 15, unit: 's' },
      { id: 'bps', label: 'Bytes per sample on disk', min: 1, max: 16, step: 0.1, value: 1.4, fmt: 'bytes' },
      { id: 'days', label: 'Raw retention', min: 1, max: 400, value: 15, unit: 'days' },
      { id: 'kb', label: 'Memory per active series', min: 1, max: 16, value: 4, unit: 'KB' }
    ],
    outputs: [
      { label: 'Active series', f: (v) => v.targets * v.per },
      { label: 'Samples / second', f: (v) => (v.targets * v.per) / v.interval },
      { label: 'Samples / day', f: (v) => ((v.targets * v.per) / v.interval) * 86400 },
      { label: 'Disk for raw retention', fmt: 'bytes', f: (v) => ((v.targets * v.per) / v.interval) * 86400 * v.days * v.bps },
      { label: 'Same data at 16 B per sample', fmt: 'bytes', f: (v) => ((v.targets * v.per) / v.interval) * 86400 * v.days * 16 },
      { label: 'Memory for the head block', fmt: 'bytes', f: (v) => v.targets * v.per * v.kb * 1024 }
    ],
    note: 'Memory per series is an <em>estimate</em>: it covers the labels, the index entries and the open chunk, and depends on label length and version. Notice which inputs matter. Disk follows <b>samples</b> (series ÷ interval × time). Memory follows <b>series</b> alone. That is why one new label can take a healthy cluster down while doubling retention cannot.'
  },

  api: [
    { m: 'GET', p: '/metrics', d: '<b>Pull.</b> Every service exposes its current values as text: <code>http_requests_total{status="500"} 1027</code>. The database scrapes it on a timer.' },
    { m: 'POST', p: '/api/v1/write', d: '<b>Push.</b> Remote write: a compressed batch of series and samples sent by an agent or another Prometheus.' },
    { m: 'GET', p: '/api/v1/query_range?query=…&start=…&end=…&step=60', d: 'Evaluate a PromQL expression at every <code>step</code> between start and end. This is what a dashboard panel calls.' },
    { m: 'GET', p: '/api/v1/query?query=…&time=…', d: 'Evaluate at one instant. Used by alert rules and single-number panels.' },
    { m: 'GET', p: '/api/v1/series?match[]=…', d: 'Find series by label matchers; with <code>/labels</code> and <code>/label/{name}/values</code> it powers autocomplete and cardinality checks.' },
    { m: 'POST', p: 'alertmanager /api/v2/alerts', d: 'The rule evaluator posts firing alerts. Alertmanager groups, de-duplicates, silences and routes them.' }
  ],
  dataModel: [
    { name: 'series', store: 'Index (in head and in each block)', fields: [['series_id', 'uint64', 'pk'], ['__name__', 'http_requests_total'], ['labels', '{job, instance, status}'], ['chunk refs', '[(minT, maxT, offset)]']], note: 'The labels are stored once per series, not once per sample.' },
    { name: 'postings (inverted index)', store: 'Index', fields: [['label = value', 'status="500"', 'pk'], ['series ids', 'sorted list', 'idx']], note: 'A query intersects the sorted lists for each matcher, like a search engine.' },
    { name: 'chunk', store: 'Memory (head) → block file', fields: [['series_id', 'uint64', 'fk'], ['minT, maxT', 'int64 ms'], ['samples', '~120 × (Δ-of-Δ time, XOR value)']], note: 'A compressed run of consecutive samples for one series. Append-only; decoded front to back.' },
    { name: 'block', store: 'Local disk / object storage', fields: [['ulid', 'directory', 'pk'], ['meta.json', 'minT, maxT, resolution'], ['chunks/', 'segment files'], ['index', 'series + postings'], ['tombstones', 'deletions']], note: 'Immutable. Retention is deleting whole directories.' }
  ],

  architecture: {
    title: 'Metrics pipeline and time-series database',
    nodes: [
      { id: 'tgt', label: 'Targets', sub: 'apps expose /metrics', kind: 'client', wide: [90, 110], tall: [210, 0], tip: 'Services, hosts and exporters. Each keeps counters and gauges in memory and renders them on request.' },
      { id: 'scr', label: 'Scraper / agent', sub: 'discovery · every 15 s', kind: 'service', wide: [280, 110], tall: [210, 105], tip: 'Finds targets through service discovery, fetches /metrics on a timer, adds labels such as job and instance, and forwards batches.' },
      { id: 'dist', label: 'Distributor', sub: 'validate · hash series', kind: 'edge', wide: [470, 110], tall: [210, 210], tip: 'Stateless. Enforces per-tenant limits, hashes the label set and sends each series to its ingesters (usually three replicas).' },
      { id: 'ing', label: 'Ingester', sub: 'head block in RAM', kind: 'cache', wide: [660, 110], tall: [210, 315], tip: 'Holds the last ~2 hours: an index of active series and one open compressed chunk per series.' },
      { id: 'wal', label: 'WAL', sub: 'append-only on disk', kind: 'queue', wide: [850, 0], tall: [70, 315], tip: 'Every sample is appended here before the write is acknowledged. Replayed after a crash to rebuild the head.' },
      { id: 'blk', label: 'Blocks', sub: 'object storage · 2 h', kind: 'store', wide: [850, 220], tall: [350, 420], tip: 'Immutable directories: chunk files plus an index. Cheap, durable, and the only state that lives long.' },
      { id: 'cmp', label: 'Compactor', sub: 'merge · downsample', kind: 'compute', wide: [850, 330], tall: [350, 315], tip: 'Merges small blocks into larger ones, writes 5-minute and 1-hour resolutions, and deletes blocks past retention.' },
      { id: 'qry', label: 'Querier', sub: 'PromQL · fan-out', kind: 'service', wide: [470, 330], tall: [210, 525], tip: 'Resolves label matchers through the index, reads recent samples from ingesters and old ones from blocks, merges and evaluates.' },
      { id: 'qfe', label: 'Query frontend', sub: 'split · cache · queue', kind: 'edge', wide: [280, 330], tall: [210, 630], tip: 'Splits a long range into day-sized pieces, runs them in parallel, caches the results and queues per tenant.' },
      { id: 'dash', label: 'Dashboards', sub: 'Grafana', kind: 'client', wide: [90, 330], tall: [210, 735], tip: 'Each panel is one or more range queries, refreshed every few seconds.' },
      { id: 'rule', label: 'Ruler', sub: 'alerts · recording', kind: 'compute', wide: [280, 220], tall: [70, 525], tip: 'Evaluates every rule on a fixed interval. Alert rules track pending and firing state; recording rules write results back as new series.' },
      { id: 'am', label: 'Alertmanager', sub: 'group · route · silence', kind: 'external', wide: [90, 220], tall: [70, 630], tip: 'Groups related alerts, removes duplicates from replicated rulers, applies silences and sends pages.' }
    ],
    edges: [
      { from: 'scr', to: 'tgt', label: 'scrape' },
      { from: 'scr', to: 'dist' },
      { from: 'dist', to: 'ing' },
      { from: 'ing', to: 'wal' },
      { from: 'ing', to: 'blk' },
      { from: 'blk', to: 'cmp', bidi: true },
      { from: 'dash', to: 'qfe' },
      { from: 'qfe', to: 'qry' },
      { from: 'qry', to: 'ing' },
      { from: 'qry', to: 'blk' },
      { from: 'rule', to: 'qry' },
      { from: 'rule', to: 'am' }
    ]
  },

  scenarios: [
    {
      id: 'write', title: 'A sample is scraped and stored', tone: 'info',
      steps: [
        { text: 'Every 15 s the scraper sends <code>GET /metrics</code> to each discovered target. The reply is a few hundred lines of text, one per series.', flow: ['scr>tgt', 'tgt>scr'], badges: { scr: '1,000 samples' } },
        { text: 'The scraper adds the timestamp and target labels (<code>job</code>, <code>instance</code>) and forwards a compressed batch. In a single-node Prometheus the next three boxes are one process.', flow: ['scr>dist'] },
        { text: 'The distributor checks limits, then <b>hashes each label set</b> to choose the ingesters. One series always lands on the same ones, so its samples stay together.', flow: ['dist>ing'], badges: { dist: 'hash(labels)' } },
        { text: 'The ingester appends the sample to the <b>WAL</b> first. Only then is the write acknowledged.', flow: ['ing>wal'], badges: { wal: ['fsync batch', 'ok'] } },
        { text: 'It then appends to that series\' open <b>chunk</b> in memory, encoded against the previous sample: usually 1 bit for the timestamp and a few bits for the value.', nodes: ['ing'], ok: ['ing'], badges: { ing: ['+9 bits', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'cut', title: 'Head → block → downsampled', tone: 'ok',
      steps: [
        { text: 'Samples pile up in the head. A chunk is closed after about 120 samples and a new one starts, so a decoder never has to read far.', nodes: ['ing'], badges: { ing: '2 h of chunks' } },
        { text: 'Every two hours the oldest part of the head is written out as an <b>immutable block</b>: chunk files plus an index of series and labels.', flow: ['ing>blk'], badges: { blk: ['new 2 h block', 'ok'] }, tone: 'ok' },
        { text: 'The WAL segments covering that block are no longer needed and are deleted. Memory is released.', flow: ['ing>wal'], badges: { wal: 'truncated' } },
        { text: 'The compactor merges small blocks into larger ones (fewer files, one index) and removes deleted series.', flow: ['blk>cmp', 'cmp>blk'], badges: { cmp: '2 h → 8 h → 2 d' } },
        { text: 'For old data it writes <b>downsampled</b> blocks: per 5 minutes and per hour it keeps count, sum, min and max. Blocks past the retention limit are deleted as whole directories.', flow: ['cmp>blk'], badges: { blk: 'raw · 5m · 1h' }, tone: 'ok' }
      ]
    },
    {
      id: 'query', title: 'Dashboard query fans out', tone: 'info',
      steps: [
        { text: 'A panel asks for <code>sum by (service) (rate(http_requests_total[5m]))</code> over the last 7 days.', flow: ['dash>qfe'] },
        { text: 'The query frontend <b>splits</b> the range into seven one-day queries, answers six from its <b>result cache</b>, and sends the rest on in parallel.', flow: ['qfe>qry'], badges: { qfe: ['6 of 7 cached', 'ok'] } },
        { text: 'The querier resolves the matchers with the <b>inverted index</b>: it intersects the sorted series-id lists for each <code>label=value</code>.', nodes: ['qry'], badges: { qry: '4,200 series' } },
        { text: 'It reads the last two hours from the <b>ingesters</b> and everything older from <b>blocks</b>, in parallel. Replicated samples are de-duplicated.', flow: [['qry>ing', 'qry>blk']], badges: { ing: 'recent', blk: 'old' } },
        { text: 'For a long range it picks the <b>downsampled</b> blocks, so each series contributes hundreds of points instead of tens of thousands. The result is aggregated and returned.', flow: ['qry>qfe', 'qfe>dash'], badges: { dash: ['0.4 s', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'alert', title: 'An alert fires', tone: 'warn',
      steps: [
        { text: 'The ruler evaluates every rule on a fixed interval. It runs the rule\'s expression as an instant query against the newest data.', flow: ['rule>qry', 'qry>ing'] },
        { text: 'The error ratio is above 2%. The alert becomes <b>pending</b>. It must stay true for the rule\'s <code>for: 10m</code> before anyone is paged, so a single bad scrape does not wake people.', nodes: ['rule'], warn: ['rule'], badges: { rule: ['pending 0/10 m', 'warn'] }, tone: 'warn' },
        { text: 'Ten minutes later it is still true. The alert is <b>firing</b> and is sent to Alertmanager, again on every evaluation while it lasts.', flow: ['rule>am'], err: ['rule'], badges: { rule: ['firing', 'err'] }, tone: 'err' },
        { text: 'Alertmanager <b>groups</b> the 40 instances into one notification, drops duplicates from the second ruler replica, checks silences and routes to the on-call engineer.', nodes: ['am'], badges: { am: '40 alerts → 1 page' } },
        { text: 'Expensive expressions are pre-computed by <b>recording rules</b>, whose results are written back as new, small series. Alerts and dashboards then read those.', flow: ['rule>dist', 'dist>ing'], tone: 'ok' }
      ]
    },
    {
      id: 'card', title: 'Cardinality explosion', tone: 'err',
      steps: [
        { text: 'A deploy adds a <code>user_id</code> label to a request counter. Each new user now creates new series. The number of samples per second barely changes.', flow: ['scr>tgt', 'tgt>scr', 'scr>dist'], warn: ['tgt'], badges: { tgt: ['+user_id label', 'warn'] }, tone: 'warn' },
        { text: 'Active series climb from one million to fifty million. Every series needs index entries and an open chunk in the head, so <b>memory</b> grows with it.', flow: ['dist>ing'], err: ['ing'], badges: { ing: ['50M series', 'err'] }, tone: 'err' },
        { text: 'The ingester runs out of memory and restarts. It must <b>replay the WAL</b>, which now contains the same explosion, so it starts slowly or dies again. Queries touching that metric time out.', flow: ['ing>wal'], err: ['ing', 'wal'], badges: { wal: ['slow replay', 'err'] }, tone: 'err' },
        { text: 'Protection: the distributor enforces a <b>series limit</b> per tenant and per metric and rejects new series beyond it. Existing series keep flowing.', flow: ['scr>dist'], ok: ['dist'], badges: { dist: ['limit: reject new', 'ok'] }, tone: 'ok' },
        { text: 'Fix: drop the label at scrape time with a relabel rule, then remove it from the code. Per-user questions belong in logs, traces or an analytics store.', nodes: ['scr'], ok: ['scr'], badges: { scr: ['labeldrop user_id', 'ok'] }, tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Size a metrics store. Watch which controls move disk, which move memory, and which change how failures show up.',
    controls: [
      { id: 'ing', label: 'Ingestion', type: 'seg', value: 'pull', options: [
        { v: 'pull', l: 'Pull (scrape)' }, { v: 'push', l: 'Push (agents / remote write)' }] },
      { id: 'card', label: 'Labels on the metrics', type: 'seg', value: 'low', options: [
        { v: 'low', l: 'service, instance, endpoint' }, { v: 'pod', l: '+ pod id (churns on deploy)' }, { v: 'user', l: '+ user_id' }] },
      { id: 'comp', label: 'Sample encoding', type: 'seg', value: 'gor', options: [
        { v: 'raw', l: 'Raw 16 B' }, { v: 'gor', l: 'Δ-of-Δ + XOR' }] },
      { id: 'ret', label: 'Retention (13 months)', type: 'seg', value: 'tier', options: [
        { v: 'raw', l: 'Keep everything raw' }, { v: 'tier', l: 'Raw 15 d → 5 m → 1 h' }] },
      { id: 'interval', label: 'Scrape / report interval', type: 'range', min: 5, max: 120, step: 5, value: 15, unit: 's' }
    ],
    evaluate(s) {
      const series = { low: 1e6, pod: 1e7, user: 1e9 }[s.card];           // illustrative fleet
      const sps = series / s.interval;
      const bps = s.comp === 'gor' ? 1.4 : 16;
      const mem = series * 4096;                                           // ~4 KB per active series (estimate)
      const day = 86400, months13 = 395 * day;
      const rawDisk = sps * months13 * bps;
      const tierDisk = sps * 15 * day * bps + series * ((90 * day) / 300) * 5 * bps + series * (months13 / 3600) * 5 * bps;
      const disk = s.ret === 'tier' ? tierDisk : rawDisk;
      const yearPts = s.ret === 'tier' ? 8760 : (365 * day) / s.interval;
      const b = SD.fmt.bytes || ((x) => Math.round(x / 1e9) + ' GB');
      const metrics = [
        { k: 'Active series', v: SD.fmt.num(series), s: series <= 2e6 ? 0.9 : series <= 2e7 ? 0.55 : 0.05 },
        { k: 'Samples / second', v: SD.fmt.num(Math.round(sps)) + '/s', s: sps < 2e5 ? 0.9 : sps < 2e6 ? 0.65 : 0.25, hint: 'every ' + s.interval + ' s' },
        { k: 'Head memory', v: b(mem), s: mem < 16e9 ? 0.9 : mem < 200e9 ? 0.5 : 0.03, hint: '~4 KB / series (estimate)' },
        { k: 'Disk for 13 months', v: b(disk), s: disk < 5e12 ? 0.9 : disk < 1e14 ? 0.55 : 0.15 },
        { k: 'Points per series, 1-year chart', v: SD.fmt.num(Math.round(yearPts)), s: yearPts < 2e4 ? 0.95 : yearPts < 1e6 ? 0.5 : 0.2 },
        { k: 'Detecting a dead target', v: s.ing === 'pull' ? 'free: failed scrape sets up = 0' : 'needs a heartbeat or absent() rule', s: s.ing === 'pull' ? 0.95 : 0.5 },
        { k: 'Short-lived jobs / behind NAT', v: s.ing === 'pull' ? 'may exit before a scrape; unreachable' : 'they send before exiting', s: s.ing === 'pull' ? 0.35 : 0.9 }
      ];
      const notes = [];
      if (s.card === 'pod') notes.push('Pod ids change on every deploy. Old series stop receiving samples but stay in the head until it is cut, so a rolling deploy briefly doubles the series count. This <b>churn</b> is what the Prometheus 2.0 storage was designed around.');
      if (s.card === 'user') notes.push('A label with one value per user multiplies every other label. Nothing in the write path can absorb a billion active series: the index and open chunks alone need ' + b(mem) + ' of memory.');
      if (s.comp === 'raw') notes.push('16 bytes is 8 for the timestamp and 8 for the float. Compression does not change memory per <i>series</i>, but it cuts disk and I/O about tenfold.');
      if (s.comp === 'gor' && s.interval >= 60) notes.push('Compression is per sample relative to its neighbour, so sparse data compresses as well as dense data; a longer interval simply means fewer samples.');
      if (s.ret === 'raw') notes.push('A one-year chart at raw resolution reads ' + SD.fmt.num(Math.round(yearPts)) + ' points per series to draw about a thousand pixels. Downsampling exists mainly to make that query fast.');
      if (s.ret === 'tier') notes.push('Downsampled blocks keep count, sum, min and max per window, so <code>avg</code>, <code>max</code> and rates stay correct. Exact quantiles from raw samples are gone after the raw tier expires.');
      if (s.ing === 'push') notes.push('With push the database cannot slow producers down by scraping less often. Protect it with per-tenant rate limits and let agents buffer and retry.');
      if (s.ing === 'pull' && s.interval > 60) notes.push('With a ' + s.interval + ' s interval, a rule with <code>rate(…[5m])</code> sees only a few points per window, and an alert reacts minutes late.');
      let verdict;
      if (s.card === 'user') verdict = '❌ <b>Unbounded label.</b> One series per user will exhaust memory long before disk. Drop the label; keep per-user detail in logs, traces or an analytics store.';
      else if (s.comp === 'raw' && s.ret === 'raw') verdict = '⚠ <b>Paying full price twice:</b> ' + b(disk) + ' of uncompressed raw samples, and slow long-range queries. Turn on both compression and tiered retention.';
      else if (s.card === 'pod' && s.ret === 'raw') verdict = '⚠ <b>High churn kept forever at full resolution.</b> Aggregate pod-level series into service-level ones with recording rules and downsample the rest.';
      else if (s.comp === 'gor' && s.ret === 'tier' && s.card === 'low') verdict = '✅ <b>The standard design:</b> bounded labels, compressed chunks, raw data for two weeks and summaries after that. ' + SD.fmt.num(series) + ' series fit one well-sized node.';
      else if (s.card === 'pod') verdict = '👍 <b>Workable with care.</b> Ten million series need a sharded, replicated ingest tier and series limits per tenant.';
      else verdict = '👍 Workable. The remaining cost is ' + (s.comp === 'raw' ? 'disk: enable compression.' : 'long-range query time: add downsampled tiers.');
      return {
        metrics, verdict, notes,
        labels: {
          scr: s.ing === 'pull' ? { label: 'Scraper / agent', sub: 'pull every ' + s.interval + ' s' } : { label: 'Agent / SDK', sub: 'push every ' + s.interval + ' s' },
          blk: { label: 'Blocks', sub: s.ret === 'tier' ? 'raw 15 d · 5 m · 1 h' : 'raw for 13 months' },
          ing: { label: 'Ingester', sub: s.comp === 'gor' ? '≈1.4 B / sample' : '16 B / sample' }
        },
        hot: ['ing'],
        err: mem >= 200e9 ? ['ing'] : [],
        warn: mem >= 16e9 && mem < 200e9 ? ['ing'] : (disk >= 1e14 ? ['blk'] : []),
        badges: { ing: [SD.fmt.num(series) + ' series', mem >= 200e9 ? 'err' : mem >= 16e9 ? 'warn' : 'info'], blk: [b(disk), disk >= 1e14 ? 'warn' : 'info'] },
        flow: s.ing === 'pull' ? ['scr>tgt', 'tgt>scr', 'scr>dist', 'dist>ing', 'ing>wal', 'ing>blk'] : ['tgt>scr', 'scr>dist', 'dist>ing', 'ing>wal', 'ing>blk']
      };
    }
  },

  widget: {
    title: 'Gorilla encoding, bit by bit',
    caption: 'This runs the real encoder from the Gorilla paper on a short series. Timestamps are stored as the <b>change in the gap</b> (delta-of-delta); values as the <b>XOR</b> with the previous value, keeping only the bits that differ. Each bar is one sample; the faint outline is the 128 bits it would take uncompressed. <b>Tap a row</b> to see its actual bits.'
  },

  realWorld: {
    intro: 'Most modern metrics stores are variations on two published designs: Gorilla\'s compression and the Prometheus block layout.',
    timeline: [
      { when: '2015', who: 'Facebook', title: 'Gorilla: in-memory TSDB', text: 'The paper introduced <b>delta-of-delta</b> timestamps and <b>XOR</b>\'d floating-point values, reporting a 10× smaller footprint, about <b>1.37 bytes per point</b> on its data, and far lower query latency than its HBase-backed predecessor by keeping recent data in memory.', src: 0 },
      { when: '2016', who: 'Prometheus', title: '"Pull doesn\'t scale, or does it?"', text: 'The Prometheus team argued that scraping is not the bottleneck people assume: the cost is in ingesting and storing samples, not in who opens the connection, and a pull model gives target health checks for free.', src: 3 },
      { when: '2017', who: 'Prometheus', title: 'Prometheus 2.0 storage engine', text: 'Fabian Reinartz rewrote the storage as a <b>head block plus WAL</b> and immutable time-partitioned blocks with an inverted index, largely to cope with the <b>series churn</b> of container platforms.', src: 6 },
      { when: 'Docs', who: 'Prometheus', title: 'Two-hour blocks, head in memory', text: 'Samples are grouped into <b>two-hour blocks</b>. The current block is kept in memory and protected by a write-ahead log that is replayed on restart. Background compaction merges blocks up to 10% of the retention time or 31 days, whichever is smaller.', src: 1 },
      { when: '2018', who: 'Uber', title: 'M3 open-sourced', text: 'A horizontally scalable store used as Prometheus remote storage, holding <b>over 6.6 billion time series</b> at the time. Uber chose to downsample <b>at collection time</b> through its aggregation tier, not during compaction.', src: 4 },
      { when: 'Docs', who: 'Thanos', title: 'Downsampling in the compactor', text: 'The compactor creates <b>5-minute</b> resolution for blocks larger than 40 hours and <b>1-hour</b> resolution for blocks larger than 10 days. The docs stress that the goal is fast long-range queries, <b>not</b> saving storage: the downsampled blocks are extra data.', src: 5 },
      { when: '2020', who: 'Google', title: 'Monarch', text: 'A globally distributed, multi-tenant, <b>in-memory</b> time-series database with regional zones for reliability and global query and configuration planes, used to monitor Google\'s billion-user services.', src: 7 }
    ],
    lessons: [
      'Design for the <b>workload\'s shape</b>: append-only, recent-heavy, highly repetitive. That is where the tenfold savings come from.',
      'Memory is spent per <b>series</b>, disk per <b>sample</b>. Limit and monitor cardinality like any other capacity.',
      'Immutable time blocks make retention, backup, compaction and object storage simple.',
      'Downsample for <b>query speed</b>, and keep raw data as long as you need exact answers.',
      'Keep monitoring <b>independent</b> of what it monitors: its own failure domain, simple dependencies.'
    ],
    sources: [
      { title: 'Gorilla: A fast, scalable, in-memory time series database (paper summary)', url: 'https://blog.acolyer.org/2016/05/03/gorilla-a-fast-scalable-in-memory-time-series-database/', pub: 'The Morning Paper, 2016, on Pelkonen et al., PVLDB 8(12), 2015' },
      { title: 'Storage', url: 'https://prometheus.io/docs/operating/storage', pub: 'Prometheus documentation' },
      { title: 'When to use the Pushgateway', url: 'https://prometheus.io/docs/practices/pushing/', pub: 'Prometheus documentation' },
      { title: 'Pull doesn\'t scale - or does it?', url: 'https://prometheus.io/blog/2016/07/23/pull-does-not-scale-or-does-it/', pub: 'Prometheus blog, 2016' },
      { title: 'M3: Uber\'s Open Source, Large-scale Metrics Platform for Prometheus', url: 'https://www.uber.com/blog/m3/', pub: 'Uber Engineering, 2018' },
      { title: 'Compactor', url: 'https://thanos.io/tip/components/compact.md/', pub: 'Thanos documentation' },
      { title: 'Storing 16 Bytes at Scale', url: 'https://www.slideshare.net/FabianReinartz/storing-16-bytes-at-scale-81282712', pub: 'Fabian Reinartz, PromCon 2017 slides' },
      { title: 'Monarch: Google\'s Planet-Scale In-Memory Time Series Database', url: 'https://research.google/pubs/pub50652/', pub: 'Google Research, PVLDB 13(12), 2020' },
      { title: 'Gorilla: A Fast, Scalable, In-Memory Time Series Database (original paper)', url: 'https://www.vldb.org/pvldb/vol8/p1816-teller.pdf', pub: 'PVLDB 8(12), 2015' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Ingestion', '<b>Pull</b>: central control of what and how often; failed scrape = target down', '<b>Push</b>: works for batch jobs, serverless, firewalled networks', 'Pull inside a cluster; push (or an agent that scrapes locally and pushes) across networks'],
      ['Recent data', '<b>In-memory head + WAL</b>: fast, loses nothing acknowledged', '<b>Write straight to disk/LSM</b>: less RAM, slower reads of fresh data', 'Head + WAL when most queries hit the last hours, which is nearly always'],
      ['Compression', '<b>Δ-of-Δ + XOR</b>: ~1–2 B/sample, sequential decode only', '<b>General (zstd) on columns</b>: good ratio, random access per block', 'Gorilla-style for regular float samples; columnar for wide events'],
      ['Old data', '<b>Keep raw</b>: exact, slow long-range queries', '<b>Downsample</b>: fast charts, loses detail', 'Raw for days to weeks, 5 m and 1 h tiers beyond'],
      ['Scale-out', '<b>Many independent Prometheus + global query</b> (Thanos)', '<b>One clustered store with remote write</b> (Mimir, M3)', 'Federated when teams own their own; clustered for one central platform'],
      ['High-cardinality question', '<b>Add a label</b>: instant to query, costs a series per value', '<b>Put it in logs / traces / exemplars</b>', 'Labels only for bounded sets: tens to a few thousand values']
    ]
  },
  failures: [
    { f: 'Cardinality explosion from a new label', detect: 'Active-series count and head memory jump after a deploy; top-series-by-metric report', fix: 'Per-tenant and per-metric series limits, <code>sample_limit</code> per scrape, drop the label with relabeling.' },
    { f: 'Ingester crash', detect: 'Process restart, WAL replay duration, gaps in graphs', fix: 'Replay the WAL. In a cluster, three replicas per series mean reads and writes continue meanwhile.' },
    { f: 'Slow WAL replay keeps a node down', detect: 'Start-up time in minutes; readiness probe failing', fix: 'Checkpoint the WAL regularly, snapshot the head on shutdown, cap series so the WAL stays small.' },
    { f: 'A heavy query starves others', detect: 'Querier memory, queue length, samples-loaded per query', fix: 'Limits on series and samples per query, per-tenant queues, split and cache in the frontend, recording rules.' },
    { f: 'Monitoring is down, so no alert says so', detect: 'A dead man\'s switch: an always-firing alert that an outside service expects to receive', fix: 'Run the alerting path in a separate failure domain and have something external watch it.' },
    { f: 'Out-of-order or late samples rejected', detect: 'Rejected-sample counters by reason', fix: 'One writer per series, synchronised clocks, an out-of-order window if the store supports it.' },
    { f: 'Scrape misses a short spike', detect: 'Users report errors the graphs never show', fix: 'Expose counters and histograms, not gauges of "current rate": a counter keeps the total between scrapes.' }
  ],

  interview: [
    { q: 'What is a time series in this model, and what is cardinality?', a: '<p>A <b>time series</b> is the stream of samples for one metric name with one exact set of label values, for example <code>http_requests_total{service="cart", status="500", instance="10.0.0.7"}</code>.</p><p><b>Cardinality</b> is the number of distinct series. It is the <b>product</b> of the distinct values of each label: 50 services × 20 endpoints × 5 statuses × 200 instances is a million series for one metric. It matters because index size and memory are per series.</p>', lvl: 'core' },
    { q: 'Why not store metrics in Postgres?', a: '<p>You can, up to a point, and extensions such as TimescaleDB exist for it. The plain approach struggles for three reasons.</p><ul><li><b>Row overhead</b>: a tuple header plus repeated label columns plus index entries, tens of bytes for an 8-byte value.</li><li><b>Index maintenance</b> on every insert at hundreds of thousands of inserts per second.</li><li><b>No use of the pattern</b>: samples of one series are nearly identical to their neighbours, and a row store cannot use that.</li></ul><p>A TSDB stores labels once per series and compresses samples to 1–2 bytes.</p>', lvl: 'core' },
    { q: 'Walk me through the write path.', a: '<ul><li>The sample arrives (scraped or pushed) and its label set is looked up in the head\'s index; an unknown set creates a new series.</li><li>It is appended to the <b>WAL</b>.</li><li>It is appended to the series\' open <b>chunk</b> in memory, delta-encoded.</li><li>Full chunks are closed; every ~2 hours the head range is written as an immutable <b>block</b> with its own index, and the WAL is truncated.</li><li>A compactor merges blocks, downsamples and applies retention.</li></ul>', fu: 'What is lost in a crash? (Only samples not yet flushed to the WAL, typically well under a second to a few seconds.)', lvl: 'core' },
    { q: 'Explain delta-of-delta timestamp compression.', a: '<p>Scrapes are regular, so the gap between timestamps is almost constant. Store the first timestamp in full. For each next one compute the delta from the previous, then the <b>difference between this delta and the last delta</b>.</p><p>With a perfect 15 s interval that value is 0 and costs <b>one bit</b>. Small jitter costs 9 bits, larger jumps 12, 16 or 36 bits, chosen by a short prefix code. The Gorilla paper reports that the large majority of its timestamps took one bit.</p>', lvl: 'deep' },
    { q: 'Explain XOR compression of values.', a: '<p>XOR the 64-bit float with the previous value. Equal values give zero and cost <b>one bit</b>.</p><p>Otherwise the result usually has many leading and trailing zero bits, because nearby values share sign, exponent and high mantissa bits. Store only the <b>meaningful middle</b>: if it fits in the same window as the previous sample, write control bits <code>10</code> and those bits; if not, write <code>11</code>, 5 bits of leading-zero count, 6 bits of length, then the bits.</p><p>It works best on integers and slowly changing values, and worst on noisy floats with full mantissas.</p>', fu: 'Why are chunks kept short? (A chunk must be decoded from its start; ~120 samples bounds that cost.)', lvl: 'deep' },
    { q: 'Pull or push?', a: '<p><b>Pull</b>: the database knows from service discovery what should exist, so a failed scrape is itself a signal (<code>up == 0</code>). It controls the rate and you can scrape a target by hand to debug. It needs network reach to every target and can miss short-lived jobs.</p><p><b>Push</b>: works across firewalls and for batch or serverless jobs, but the store must defend itself with rate limits and needs a separate way to notice silence.</p><p>Many setups combine them: an agent scrapes locally and pushes with remote write.</p>', lvl: 'core' },
    { q: 'How does a query find the right series quickly?', a: '<p>Through an <b>inverted index</b>, as in a search engine. For each <code>label=value</code> pair there is a sorted list of series ids. A query with several matchers <b>intersects</b> the lists; a regex matcher unions the lists of the matching values first.</p><p>Each series entry then points to its chunks with their time ranges, so only chunks overlapping the query window are read. Each block has its own index, and blocks outside the time range are skipped entirely.</p>', lvl: 'deep' },
    { q: 'What is downsampling, and what do you lose?', a: '<p>Replacing raw samples with one summary per longer window, for example per 5 minutes and per hour. To keep aggregations correct you store several values per window: <b>count, sum, min, max</b> (and the last counter value).</p><p>You lose the shape inside the window, exact quantiles from raw values, and the ability to see a 20-second spike from last year. The gain is that a one-year chart reads thousands of points per series, not millions. Note that it is primarily a <b>query-speed</b> feature.</p>', lvl: 'core' },
    { q: 'How do you scale past one node?', a: '<ul><li><b>Functional sharding</b>: one Prometheus per team or cluster, plus a global query layer that fans out and merges (Thanos).</li><li><b>Clustered store</b>: stateless distributors hash each series to N ingesters on a ring, replication factor 3, blocks in object storage, separate queriers and compactors (Cortex, Mimir, M3).</li></ul><p>In both, long-term data lives in object storage, queriers are stateless, and a query frontend splits, caches and queues.</p>', lvl: 'deep' },
    { q: 'How are alerts evaluated, and how do you avoid noisy pages?', a: '<p>A ruler runs each alert expression as an instant query every evaluation interval. A result row makes the alert <b>pending</b>; if it persists for the rule\'s <code>for</code> duration it becomes <b>firing</b> and is sent to Alertmanager repeatedly.</p><p>Alertmanager groups alerts by labels, de-duplicates across ruler replicas, inhibits dependent alerts, applies silences and routes. To reduce noise: alert on symptoms users feel, use <code>for</code>, use rate windows several times the scrape interval, and prefer burn-rate alerts on service-level objectives.</p>', lvl: 'core' },
    { q: 'How do you compute p99 latency across 200 instances?', a: '<p>You cannot average per-instance percentiles. Each instance exports a <b>histogram</b>: counters for how many requests fell under each bucket boundary. Buckets are plain counters, so they <b>sum across instances</b>; the quantile is then estimated from the summed buckets with <code>histogram_quantile</code>.</p><p>The cost is one series per bucket per label combination, and accuracy depends on bucket boundaries. Newer native (exponential) histograms store all buckets in one series with better resolution.</p>', lvl: 'deep' },
    { q: 'Why use counters instead of gauges for request rates?', a: '<p>A gauge of "requests in the last second" is only seen at scrape time, so everything between scrapes is lost. A <b>counter</b> only goes up; the database takes the difference between two scrapes, so <b>no event is missed</b> whatever the interval.</p><p><code>rate()</code> also handles counter resets after a restart: when the value drops, it treats the new value as an increase from zero.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Spring Boot 3: Micrometer metrics with bounded labels', lang: 'java',
      code: `@Configuration
class MetricsConfig {
  // Guard rails: applied to every meter before it is registered
  @Bean
  MeterFilter capUriCardinality() {       // at most 200 distinct uri values, then drop new ones
    return MeterFilter.maximumAllowableTags("http.server.requests", "uri", 200, MeterFilter.deny());
  }

  @Bean
  MeterFilter neverTagByUser() {          // strip unbounded tags wherever they sneak in
    return MeterFilter.ignoreTags("user_id", "session_id", "order_id");
  }
}

@Service
class CheckoutMetrics {
  private final MeterRegistry registry;
  CheckoutMetrics(MeterRegistry registry) { this.registry = registry; }

  /** Tags must come from small fixed sets: 4 methods x 3 outcomes = 12 timers. */
  void record(PaymentMethod method, Outcome outcome, Duration took) {
    Timer.builder("checkout.duration")
        .description("Time to complete a checkout")
        .tag("method", method.name())             // enum, not free text
        .tag("outcome", outcome.name())
        .publishPercentileHistogram()             // exports _bucket series: summable across pods
        .minimumExpectedValue(Duration.ofMillis(5))
        .maximumExpectedValue(Duration.ofSeconds(10))
        .register(registry)                       // returns the existing timer if present
        .record(took);

    registry.counter("checkout.total", "outcome", outcome.name()).increment();
  }
}
// application.yml: management.endpoints.web.exposure.include=prometheus
// scrape path: /actuator/prometheus   (needs micrometer-registry-prometheus)`,
      note: 'A histogram costs one series per bucket per tag combination, so the expected-value bounds matter. Enums as tag values make the cardinality visible in code review.'
    },
    {
      title: 'Prometheus: scrape config, recording rule, alert', lang: 'yaml',
      code: `# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
rule_files: ["rules/*.yml"]
scrape_configs:
  - job_name: checkout
    metrics_path: /actuator/prometheus
    kubernetes_sd_configs: [{ role: pod }]       # pull: discover targets, no agent config
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app]
        regex: checkout
        action: keep
    metric_relabel_configs:                      # last line of defence against cardinality
      - regex: session_id
        action: labeldrop
    sample_limit: 50000                          # fail the scrape if a target explodes
---
# rules/checkout.yml
groups:
  - name: checkout
    rules:
      - record: job:http_requests:rate5m         # pre-computed, cheap for dashboards
        expr: sum by (job, status) (rate(http_server_requests_seconds_count[5m]))
      - alert: CheckoutHighErrorRate
        expr: |
          sum(rate(http_server_requests_seconds_count{job="checkout",status=~"5.."}[5m]))
            / sum(rate(http_server_requests_seconds_count{job="checkout"}[5m])) > 0.02
        for: 10m                                 # pending for 10 minutes before firing
        labels: { severity: page }
        annotations:
          summary: "checkout 5xx ratio above 2% for 10 minutes"`,
      note: 'Two files shown together. <code>for</code> trades detection time for fewer false pages; the 5-minute rate window covers twenty scrapes at 15 s.'
    },
    {
      title: 'Python: how many bits does Gorilla need?', lang: 'python',
      code: `import struct

def bits_of(x: float) -> int:
    return struct.unpack(">Q", struct.pack(">d", x))[0]

def gorilla_bits(ts: list[int], vals: list[float]) -> int:
    """Total bits to encode the samples with delta-of-delta + XOR."""
    total = 64 + 64                                  # first timestamp and value in full
    prev_delta, prev_lead, prev_trail = 0, -1, -1
    for i in range(1, len(ts)):
        delta = ts[i] - ts[i - 1]
        dod, prev_delta = delta - prev_delta, delta
        if dod == 0:               total += 1        # '0'
        elif -63 <= dod <= 64:     total += 2 + 7    # '10'   + 7 bits
        elif -255 <= dod <= 256:   total += 3 + 9    # '110'  + 9 bits
        elif -2047 <= dod <= 2048: total += 4 + 12   # '1110' + 12 bits
        else:                      total += 4 + 32   # '1111' + 32 bits

        x = bits_of(vals[i]) ^ bits_of(vals[i - 1])
        if x == 0:
            total += 1                               # same value: single '0'
            continue
        lead = min(64 - x.bit_length(), 31)          # leading zeros (5-bit field)
        trail = (x & -x).bit_length() - 1            # trailing zeros
        if prev_lead >= 0 and lead >= prev_lead and trail >= prev_trail:
            total += 2 + (64 - prev_lead - prev_trail)       # '10' + bits in the old window
        else:
            total += 2 + 5 + 6 + (64 - lead - trail)         # '11' + lead + length + bits
            prev_lead, prev_trail = lead, trail
    return total

ts = [1_700_000_000 + 15 * i for i in range(240)]            # one hour at 15 s
vals = [float(1000 + 3 * i) for i in range(240)]             # a counter
print(gorilla_bits(ts, vals) / 8 / len(ts), "bytes per sample")`,
      note: 'This counts bits only; a real encoder writes them into a byte buffer. Try replacing the counter with <code>random.random()</code> to see the worst case: noisy floats barely compress.'
    }
  ],

  related: ['observability', 'stream-analytics', 'message-queue', 'top-k', 'ad-click-aggregation', 'distributed-counter', 'realtime-delivery']
});
