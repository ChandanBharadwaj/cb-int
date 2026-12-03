(function () {
  // Illustrative list prices (AWS Lambda, x86, common US regions, as published in 2025). Check the current price page.
  const P_REQ = 0.20 / 1e6;            // $ per request
  const P_GBS = 0.0000166667;          // $ per GB-second
  const MONTH_S = 2628000;             // seconds in an average month
  const m = (v) => {
    const rps = v.req / MONTH_S, peakRps = rps * v.peak;
    const conc = peakRps * v.dur / 1000;                       // Little's law: L = lambda x W
    const perReq = P_REQ + (v.dur / 1000) * (v.mem / 1024) * P_GBS;
    const fn = v.req * perReq;
    const inst = Math.max(2, Math.ceil(peakRps / v.vmrps));    // at least 2 for availability
    const on = inst * v.vm;
    return { rps, peakRps, conc, perReq, fn, inst, on };
  };
  const usd = (x) => '$' + (x >= 1000 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(0) : x.toFixed(2));
  const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(1) + ' B' : x >= 1e6 ? (x / 1e6).toFixed(1) + ' M' : x >= 1e4 ? Math.round(x / 1e3) + ' k' : x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 1 ? x.toFixed(1) : x.toFixed(2));

  SD.register({
    slug: 'serverless-architecture',
    domain: 6,
    title: 'Serverless & Event-Driven Compute',
    examples: 'AWS Lambda, Cloud Run, Azure Functions',
    tagline: 'Hand the cloud provider your code or container and pay <b>only while it runs</b>. The provider starts running copies of it (instances) as requests arrive, from <b>zero</b> to thousands, by itself. In return you accept <b>cold starts</b> (a delay while a new instance starts), hard limits, events that can arrive twice, and a database that can run out of connections.',
    tldr: {
      problem: 'Most services sit idle most of the time. Yet you pay for their servers around the clock, and you still have to update them, choose their size and add more when traffic grows. Workloads that are rare or come in sudden bursts (spiky) make this worse: the capacity bought for the peak is wasted the rest of the day.',
      idea: 'Let the platform run exactly as many <b>instances</b> (running copies of your code) as the traffic needs right now. A <b>function</b> instance handles one event at a time. A <b>serverless container</b> instance handles many requests at once. With no traffic the platform keeps <b>zero</b> instances, and you are billed per request and per millisecond of run time, not per server hour.',
      insight: 'Serverless swaps a <b>fixed cost for a variable one</b>, and swaps control for limits. It wins when traffic is low or spiky. It loses when load is steady and high, when every single request must be fast, or when every instance opens its own connection to a relational database such as Postgres.',
      numbers: [
        { v: '1,000', l: 'function instances that may run at the same time per region on AWS Lambda, the function service of Amazon Web Services (AWS), by default; can be raised (AWS docs)' },
        { v: '15 min', l: 'maximum run time of one Lambda call (invocation): 900 s, cannot be changed (AWS docs)' },
        { v: '80', l: 'requests one Cloud Run container instance handles at the same time by default; up to 1,000 (Google Cloud docs)' }
      ]
    },

    intro: {
      what: 'The traditional way to run a service is to rent servers that are always on. You pay for every hour, busy or idle. You also update them, choose their size, and add more when traffic grows.<br><br><b>Serverless</b> means you hand over only your code, and the cloud provider owns the servers. One running copy of your code is called an <b>instance</b>. The provider starts instances when requests arrive, adds more under load, and removes them all when it is quiet. This is <b>scale to zero</b>. There are still servers, but you do not manage them and you do not pay for idle ones. The bill counts requests and milliseconds of run time.<br><br>There are two common forms. A <b>function</b> (Function as a Service, FaaS) is one small piece of code, and each instance handles one request at a time, so 300 requests in progress means 300 instances. A <b>serverless container</b> is a packaged application, and each instance handles many requests at once. <b>Event-driven</b> means the code runs because something happened: an HTTP request, a message on a queue, a file upload, a timer. That "something" is an <b>event</b>.<br><br>The convenience has a price in four places. A request that needs a new instance waits while it starts: a <b>cold start</b>. The platform sets <b>hard limits</b>, such as 15 minutes per run on AWS Lambda. The same event can be delivered twice (<b>at-least-once delivery</b>), so your code must be safe to run twice (<b>idempotent</b>). And hundreds of instances each open their own connection to the database (DB), while a database such as Postgres allows 100 by default.<br><br>The money works like a taxi against owning a car. Pay-per-use costs nothing when idle but more per unit of work. Always-on servers cost the same every month but less per request when busy. The traffic level where both cost the same is the <b>crossover</b>.<br><br>Why it matters: the choice is made per workload, not once per company. Rare or spiky work is cheaper and simpler serverless. Steady, heavy work is cheaper on always-on servers. Most mature systems use both.',
      analogy: {
        icon: '🚕',
        title: 'Taxi instead of owning a car',
        text: 'A car you own costs money every day, even parked. A taxi costs nothing until you ride, then you pay per kilometre at a higher rate. If you travel rarely, the taxi is far cheaper. If you drive all day, every day, owning wins. And sometimes you wait a few minutes for the taxi to arrive: that wait is the <b>cold start</b>. The comparison is fair on cost and waiting, but a taxi does not forget everything between rides, while a function instance may.'
      },
      problem: 'An image-resize service is busy for ten minutes after each marketing email and idle the rest of the week. It handles 5 million requests a month. Each takes 120 ms and uses 512 MB of memory.<br><br><b>On always-on servers:</b> you need at least 2 servers so one can fail, at $60 a month each. That is $120 a month, and on average about 1% of their capacity is used. If a burst is bigger than planned, starting more servers takes minutes and requests fail in the meantime.<br><b>On pay-per-use functions:</b> the same traffic costs about $6 a month (illustrative 2025 list prices), about 20 times less, and the platform starts instances for the burst within seconds.<br><br>But the answer flips as traffic grows. At about 100 million requests a month (about 38 per second, day and night) both cost the same, and above that the always-on servers are cheaper. The question this page answers is <b>when should compute scale to zero and bill per request, and what does that choice cost you elsewhere?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Servers sized for the peak',
          text: 'Run a fixed group of servers big enough for the busiest hour. It is simple to reason about, and responses are always fast, because every server is already running with its data in memory and its database connections open. <b>This works until</b> traffic is spiky: then most of what you pay for stands idle, and a bigger spike than planned still overloads it.',
          scene: {
            nodes: [
              { id: 'u', label: 'Traffic', sub: 'spiky, mostly idle', kind: 'client', at: [210, 0] },
              { id: 'app', label: '6 servers', sub: 'always on', kind: 'service', at: [210, 110] },
              { id: 'db', label: 'Postgres', sub: '6 small pools', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'db' }],
            flow: ['u>app', 'app>db'],
            badges: { app: ['paid 24 × 7', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Idle most of the day, short at the peak',
          text: 'For most of the day the servers are mostly idle and still fully paid for. When a spike is bigger than planned, starting new servers automatically (autoscaling) takes minutes, and requests fail meanwhile with error 503 (service unavailable). Someone also has to update all of it and keep choosing the right size. <b>This is the problem:</b> fixed capacity is both too much (paid for and idle 90% of the time) and too little (overloaded at the peak).',
          scene: {
            nodes: [
              { id: 'u', label: 'Traffic', sub: '10× spike', kind: 'client', at: [210, 0] },
              { id: 'app', label: '6 servers', sub: 'overloaded', kind: 'service', at: [210, 110] },
              { id: 'db', label: 'Postgres', sub: 'fine', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'db' }],
            flow: ['u>app'],
            err: ['app'], warn: ['u'],
            badges: { app: ['idle 90%, then 503s', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Instances follow demand, down to zero',
          text: 'The platform starts an instance when an event arrives and adds more as more requests are in progress. When it is quiet it keeps none, and you pay per request. A <b>connection pooler</b> in front of the database lets hundreds of short-lived instances share a few real connections. <b>This is the fix because</b> capacity now follows demand in both directions, up in seconds and down to zero. <b>Choose otherwise</b> when load is steady and high or every request must be fast: then always-on servers are cheaper and never have a cold start.',
          scene: {
            nodes: [
              { id: 'u', label: 'Traffic', sub: 'events + requests', kind: 'client', at: [210, 0] },
              { id: 'f1', label: 'Instance', sub: 'started on demand', kind: 'compute', at: [70, 110] },
              { id: 'f2', label: 'Instance', sub: 'added under load', kind: 'compute', at: [210, 110] },
              { id: 'f0', label: '(none)', sub: 'zero when idle', kind: 'compute', at: [350, 110] },
              { id: 'p', label: 'DB pooler', sub: 'few real connections', kind: 'edge', at: [140, 220] },
              { id: 'db', label: 'Postgres', sub: 'protected', kind: 'store', at: [350, 220] }
            ],
            edges: [{ from: 'u', to: 'f1' }, { from: 'u', to: 'f2' }, { from: 'u', to: 'f0', dashed: true }, { from: 'f1', to: 'p' }, { from: 'f2', to: 'p' }, { from: 'p', to: 'db' }],
            flow: [['u>f1', 'u>f2'], ['f1>p', 'f2>p'], 'p>db'],
            ok: ['f1', 'f2', 'db'],
            badges: { f0: ['$0 idle', 'ok'], p: ['pooled', 'ok'] }
          }
        }
      ],
      usedBy: ['AWS Lambda', 'Google Cloud Run', 'Azure Functions', 'AWS Fargate', 'Cloudflare Workers', 'Knative (open source, on Kubernetes)'],
      whenToUse: [
        'Traffic is <b>spiky, rare or unpredictable</b>: webhooks, scheduled jobs, internal tools, new products with unknown demand',
        '<b>Event glue</b>: react to a file upload, a queue message or a database change with a small piece of code',
        'A small team wants to <b>ship without running servers</b> or clusters, and can live inside the platform\'s limits'
      ],
      whenNot: [
        '<b>Steady, high load</b>: an always-on container fleet is cheaper per request. Work out the crossover with <a href="finops.html">FinOps</a> numbers',
        '<b>Strict low latency on every request</b> with a slow-starting runtime, or long-lived connections and in-memory state',
        'Work that runs for hours, needs graphics processors (GPUs) or other special hardware, or a team that already runs Kubernetes well: see <a href="container-patterns.html">container patterns</a>'
      ],
      glossary: [
        { term: 'Serverless', def: 'You deploy code; the provider owns the servers, starts and stops instances for you, and bills for use, not for idle time.' },
        { term: 'Instance', def: 'One running copy of your code. The platform creates and removes instances as traffic changes.' },
        { term: 'Event, event-driven', def: 'An event is a record that something happened (a request, a queue message, a file upload, a timer). Event-driven code runs in response to events.' },
        { term: 'Function as a Service (FaaS)', def: 'You deploy a single function; the platform runs one instance per request in progress and bills per request and run time.' },
        { term: 'Serverless container', def: 'You deploy a container image; the platform scales the number of instances with traffic, each handling many requests at once.' },
        { term: 'Scale to zero', def: 'With no traffic the platform keeps no instances running, so the compute cost is zero.' },
        { term: 'Cold start', def: 'The extra delay when a request needs a new instance: fetch the code, start the runtime, run your start-up code.' },
        { term: 'Warm instance', def: 'An instance that is already started and waiting. A request sent to it has no cold start.' },
        { term: 'Concurrency', def: 'The number of requests being handled at the same moment. It decides how many instances exist.' },
        { term: 'Concurrency cap (reserved concurrency)', def: 'A limit you set on how many instances of one function may run at once, to protect what is behind it.' },
        { term: 'Provisioned / minimum instances', def: 'Instances you pay to keep warm so that some requests never see a cold start.' },
        { term: 'Snapshot, native image', def: 'Two ways to start faster. A snapshot is a saved copy of the already-started program that is restored. A native image is the program compiled ahead of time so it starts in milliseconds.' },
        { term: 'Java virtual machine (JVM)', def: 'The program that runs Java code. Fast once warmed up, slow to start.' },
        { term: 'Event source', def: 'What triggers the code: HTTP gateway, queue, stream, object-storage notification, schedule.' },
        { term: 'At-least-once delivery', def: 'The platform may deliver the same event more than once, so handlers must be idempotent.' },
        { term: 'Idempotent', def: 'Safe to run twice: the second run has no extra effect.' },
        { term: 'Dead-letter queue (DLQ)', def: 'A separate queue where events are parked after they failed every retry, so they are not lost and stop blocking others.' },
        { term: 'Poison message', def: 'An event that fails every time it is processed, for example because its data is malformed.' },
        { term: 'Connection pooler', def: 'A small service in front of the database. Many instances connect to it, and it shares a few real database connections among them.' },
        { term: 'Back-pressure', def: 'Slowing down or holding back incoming work so that a slower part behind is not overloaded.' },
        { term: 'Crossover', def: 'The traffic level at which pay-per-use and always-on servers cost the same.' },
        { term: 'GB-second', def: 'The billing unit for run time: one gigabyte of memory used for one second.' },
        { term: 'p50 and p99', def: 'p50 is the median: half of the requests are faster. p99 is the 99th percentile: only the slowest 1% take longer.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Stateless instances</b>: an instance keeps nothing that must survive, because any instance can vanish; such data (state) lives in a database, cache or object store (<a href="twelve-factor.html">twelve-factor</a> processes)',
        '<b>Fast, cheap start-up</b>: a small package, start-up work done only when needed or restored from a snapshot, and no heavy work on each cold start',
        '<b>Idempotent handlers</b>: every event may arrive twice; a duplicate must have no extra effect',
        '<b>Limited concurrency</b>: a cap per function on how many instances run at once, so a burst cannot use up the database or overload an API behind it',
        '<b>Pooled data access</b>: a connection pooler, an HTTP data API or a store built for many short connections',
        '<b>Failures are routed, not lost</b>: retries with a growing wait between attempts (backoff), then a dead-letter queue with an alert'
      ],
      nonFunctional: [
        'Even the slowest 1% of cold starts (the 99th percentile, p99) fit inside the time you allow for a response, e.g. &lt; 1 s for requests a user waits on (<em>example target</em>)',
        'Cost follows traffic: near $0 at zero requests; reviewed against the always-on alternative every quarter',
        'Database connections stay below 80% of the limit at peak concurrency (<em>rule of thumb</em>)',
        'Zero duplicate business effects in redelivery tests',
        'Dead-letter queue depth alerted at &gt; 0; oldest unprocessed event age tracked per queue',
        'Deploy to production in minutes, with instant rollback to the previous version'
      ],
      outOfScope: [
        '<b>Lambda pinball</b>: logic scattered over dozens of functions that call each other and wait for the answer',
        '<b>A function per HTTP route by default</b>: more cold starts and deploy units, no benefit',
        '<b>Opening a database connection per invocation</b> with no pooler',
        '<b>Assuming every event arrives exactly once</b>, or in an order that the source does not promise',
        '<b>"Serverless is always cheaper"</b>: never checking the crossover as traffic grows'
      ]
    },

    calculator: {
      intro: 'This compares two ways to pay for the same workload. <b>Pay-per-use</b> (functions) bills each request and each millisecond it runs. <b>Always-on</b> servers cost a fixed amount per month, used or not. Set how many requests you get per month, how long one takes, and how spiky the traffic is. Then read which is cheaper, where the two cost the same (the crossover), and how many database connections the functions would open at the peak. One thing to try: drag "Requests per month" up from 5 million towards 1 billion and watch the answer flip from pay-per-use to always-on at about 100 million.',
      inputs: [
        { id: 'req', label: 'Requests per month', help: 'How many requests the service handles in a month. 5 million a month is about 2 per second on average.', min: 10000, max: 10000000000, value: 5000000, log: true, fmt: 'num' },
        { id: 'dur', label: 'Average run time of one request', help: 'How long your code runs for one request. You are billed for this time, so shorter is cheaper.', min: 5, max: 5000, value: 120, log: true, unit: 'ms' },
        { id: 'mem', label: 'Memory per function instance', help: 'Memory given to each instance. The price per millisecond grows with it.', min: 128, max: 4096, value: 512, step: 128, unit: 'MB' },
        { id: 'peak', label: 'How spiky: busiest moment ÷ average', help: '5 means the peak is five times the average. 1 means perfectly even traffic. Spiky traffic has a high value.', min: 1, max: 50, value: 5 },
        { id: 'vm', label: 'Price of one always-on server, per month', help: 'What one server or container that runs all the time costs, used or not.', min: 10, max: 500, value: 60, unit: '$' },
        { id: 'vmrps', label: 'Requests per second one always-on server can handle', help: 'Decides how many servers the peak needs. At least 2 are always counted, so that one can fail.', min: 5, max: 2000, value: 150, log: true }
      ],
      outputs: [
        { label: 'Average load · requests in progress at the peak (= function instances needed)', help: 'A function instance handles one request at a time, so the number of requests in progress at once is the number of instances. It is peak requests per second × run time.', fmt: 'raw', f: (v) => { const x = m(v); return big(x.rps) + ' req/s · ' + big(Math.max(1, Math.ceil(x.conc))) + ' at once'; } },
        { label: 'Pay-per-use bill per month', help: 'Requests × (fee per request + run time × memory × fee per GB-second). A GB-second is one gigabyte of memory used for one second. Lower is better.', fmt: 'raw', f: (v) => usd(m(v).fn) },
        { label: 'Always-on servers sized for the peak (at least 2)', help: 'Servers needed × monthly price, and the share of their capacity used on average. A low percentage means you mostly pay for idle servers.', fmt: 'raw', f: (v) => { const x = m(v); return x.inst + ' × ' + usd(v.vm) + ' = ' + usd(x.on) + ' · ' + Math.max(1, Math.round(x.rps / (x.inst * v.vmrps) * 100)) + '% used on average'; } },
        { label: 'Which is cheaper at this traffic', help: 'Compares the two bills above.', fmt: 'raw', f: (v) => { const x = m(v); const r = x.fn / x.on; return r < 1 ? 'pay-per-use, ' + (1 / r >= 10 ? Math.round(1 / r) : (1 / r).toFixed(1)) + '× cheaper' : 'always-on, ' + (r >= 10 ? Math.round(r) : r.toFixed(1)) + '× cheaper'; } },
        { label: 'Traffic at which both cost the same (against 2 always-on servers)', help: 'The crossover. Below it pay-per-use is cheaper; above it always-on servers are.', fmt: 'raw', f: (v) => { const x = m(v); const be = 2 * v.vm / x.perReq; return big(be) + ' requests / month (' + big(be / MONTH_S) + ' req/s average)'; } },
        { label: 'Database connections at the peak, one per function instance', help: 'Each function instance opens its own connection. Postgres allows 100 by default; above the limit new connections are refused. Lower is better.', fmt: 'raw', f: (v) => { const c = Math.max(1, Math.ceil(m(v).conc)); return big(c) + (c > 100 ? ' ⚠ over Postgres default of 100' : ' (Postgres default limit: 100)'); } }
      ],
      note: '<b>How the numbers are worked out.</b> Pay-per-use cost = requests × (fee per request + run time × memory × fee per GB-second), using <em>illustrative</em> AWS Lambda list prices for x86 processors as published in 2025 ($0.20 per million requests, $0.0000166667 per GB-second). The free tier, gateway fees, data transfer and provisioned concurrency are left out; check the current price page. Requests in progress at the peak = requests per second × run time (a rule known as Little\'s law). The always-on side assumes at least two servers, so that one can fail, and enough servers for the peak. It ignores the engineering time to run those servers, which for a small team is often the larger number. <b>What to notice:</b> at low or spiky traffic pay-per-use wins by a wide margin, because always-on servers stand idle. As traffic grows and becomes steady, the bill grows in a straight line and passes the fixed price of the servers.'
    },

    api: [
      { m: 'ADR', p: 'ADR: Compute model per workload', d: 'For each service: functions, serverless containers or always-on. Recorded with the traffic shape, the latency budget, the cost crossover and the sign that the choice should be looked at again (e.g. an average above 30 requests per second, req/s).' },
      { m: 'EVENT', p: 'Queue event envelope', d: '<code>id</code> (stable, used as the dedupe key), <code>type</code>, <code>source</code>, <code>time</code>, <code>data</code>. The handler contract says: may arrive more than once, may arrive out of order unless the source is a first-in, first-out (FIFO) queue or a stream that keeps order per key.' },
      { m: 'YAML', p: 'Function / service configuration', d: 'Memory, timeout, <b>maximum concurrency</b>, minimum instances, retry count, dead-letter target, batch size and whether partial batch failures are reported. These settings are part of the design, not deployment detail.' },
      { m: 'POLICY', p: 'Cold-start budget', d: 'For requests a user waits on: the slowest 1% of cold starts (p99) stay under 1 s, enforced by a start-up test in the automated build, called continuous integration (CI). Services on the Java virtual machine (JVM) must use a snapshot (Lambda SnapStart, or Coordinated Restore at Checkpoint, CRaC), a native image, or minimum instances.' },
      { m: 'SQL', p: 'Connection budget', d: 'Per database: <code>max_connections</code>, the share each service may use, and the pooler in front. The cap on instances (reserved concurrency) × connections per instance must fit inside that share.' },
      { m: 'SLO', p: 'Event processing', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here: 99% of queue events processed within 30 s; nothing left in the dead-letter queue at the end of the day; no duplicate effect in the weekly test that delivers events twice.' }
    ],
    dataModel: [
      { name: 'processed_event', store: 'Postgres', fields: [['handler', 'text', 'pk'], ['event_id', 'text', 'pk'], ['processed_at', 'timestamptz', 'idx']], note: 'Insert with <code>ON CONFLICT DO NOTHING</code> in the same transaction as the effect. No row inserted means the event is a duplicate. Purge after the source\'s redelivery window.' },
      { name: 'function_config', store: 'Infrastructure as code', fields: [['name', 'text', 'pk'], ['memory_mb', 'int'], ['timeout_s', 'int'], ['max_concurrency', 'int'], ['min_instances', 'int'], ['dlq', 'text'], ['runtime', 'text']], note: 'One row per deployable. <code>max_concurrency</code> is the knob that protects everything downstream.' },
      { name: 'cost_per_workload', store: 'FinOps report', fields: [['workload', 'text', 'pk'], ['month', 'date', 'pk'], ['requests', 'bigint'], ['gb_seconds', 'numeric'], ['cost_usd', 'numeric'], ['always_on_estimate_usd', 'numeric']], note: 'Tracks the crossover over time. When the pay-per-use bill passes the always-on estimate for a few months, revisit the ADR.' }
    ],

    architecture: {
      title: 'Request path, event path, and the database behind both',
      nodes: [
        { id: 'client', label: 'Clients', sub: 'web · mobile', kind: 'client', wide: [90, 170], tall: [70, 0], tip: 'Synchronous callers. They feel cold starts directly as latency.' },
        { id: 'gw', label: 'HTTP gateway', sub: 'auth · throttle', kind: 'edge', wide: [290, 170], tall: [70, 105], tip: 'Ends the encrypted connection, which uses transport layer security (TLS), checks who the caller is and limits the request rate (throttles). Has its own timeout, usually shorter than the function\'s.' },
        { id: 'fn', label: 'Functions', sub: '1 request per instance', kind: 'compute', wide: [500, 40], tall: [70, 210], tip: 'Function as a Service. The platform runs one instance per concurrent request, so 300 requests in flight means 300 instances.' },
        { id: 'ctr', label: 'Serverless container', sub: 'many requests each', kind: 'compute', wide: [500, 170], tall: [210, 210], tip: 'A container image scaled by the platform, such as Cloud Run or Knative. One instance serves many concurrent requests, so fewer instances and fewer cold starts.' },
        { id: 'snap', label: 'Warm capacity', sub: 'snapshot · min instances', kind: 'cache', wide: [710, 40], tall: [70, 315], tip: 'Ways to hide cold starts: restore from a memory snapshot, compile to a native image, or pay to keep some instances ready.' },
        { id: 'obj', label: 'Event sources', sub: 'uploads · schedule · CDC', kind: 'external', wide: [90, 300], tall: [210, 0], tip: 'Things that emit events: object storage, schedulers, database change streams, known as change data capture (CDC), other services.' },
        { id: 'q', label: 'Queue / event bus', sub: 'at-least-once', kind: 'queue', wide: [290, 300], tall: [210, 105], tip: 'Buffers events and drives the workers. May deliver an event more than once. Absorbs bursts so workers can run at a capped concurrency.' },
        { id: 'wfn', label: 'Worker functions', sub: 'batch · idempotent', kind: 'compute', wide: [500, 300], tall: [350, 210], tip: 'Asynchronous handlers pulled from the queue in batches. Cold starts matter little here; duplicates and poison messages matter a lot.' },
        { id: 'dlq', label: 'Dead-letter queue', sub: 'failed after retries', kind: 'queue', wide: [290, 410], tall: [350, 105], tip: 'Events that failed every retry are parked here with the error, so they stop blocking others and are not lost.' },
        { id: 'pool', label: 'Connection pooler', sub: 'many in · few out', kind: 'edge', wide: [710, 170], tall: [210, 315], tip: 'PgBouncer, the proxy of the Amazon Relational Database Service (RDS), called RDS Proxy, or similar. Thousands of short-lived client connections share a small set of real database connections.' },
        { id: 'db', label: 'Postgres', sub: 'max_connections', kind: 'store', wide: [910, 170], tall: [210, 420], tip: 'Each Postgres connection is a process with real memory. The default limit is 100. It does not scale the way functions do.' }
      ],
      edges: [
        { from: 'client', to: 'gw' },
        { from: 'gw', to: 'fn' },
        { from: 'gw', to: 'ctr' },
        { from: 'fn', to: 'snap', dashed: true },
        { from: 'obj', to: 'q' },
        { from: 'ctr', to: 'q', dashed: true },
        { from: 'q', to: 'wfn' },
        { from: 'q', to: 'dlq', dashed: true },
        { from: 'fn', to: 'pool' },
        { from: 'ctr', to: 'pool' },
        { from: 'wfn', to: 'pool' },
        { from: 'pool', to: 'db' }
      ]
    },

    scenarios: [
      {
        id: 'warm', title: 'Normal request: an instance is already running', tone: 'ok',
        steps: [
          { text: 'A request arrives at the gateway. An instance that served a request a moment ago is still alive and idle. This is a <b>warm</b> instance.', flow: ['client>gw', 'gw>fn'], ok: ['fn'], badges: { fn: ['warm', 'ok'] } },
          { text: 'The handler (your code for one request) runs at once. Objects created when the instance started, such as the HTTP client and the database connection, are <b>reused</b> from the previous request. This is the right way to write it: create expensive things once per instance, not once per request.', status: 'correct', flow: ['fn>pool', 'pool>db'], ok: ['pool', 'db'], badges: { fn: 'reuses connection' } },
          { text: 'The response returns in normal time. You are billed for this request and its run time. When requests stop, the platform keeps the instance for a while, then removes it.', status: 'correct', flow: ['db>pool', 'pool>fn', 'fn>gw', 'gw>client'], ok: ['client'], badges: { client: ['fast', 'ok'] }, tone: 'ok' },
          { text: 'After a quiet period there are <b>zero</b> instances and the compute bill is zero. That is the benefit. The price is paid by the next request, which must wait for a new instance.', status: 'tradeoff', nodes: ['fn'], labels: { fn: { label: 'Functions', sub: '0 instances' } }, badges: { fn: ['scaled to zero', 'info'] } },
          { text: '<b>Choose scale to zero</b> when traffic is rare or spiky and an occasional slow first request is acceptable. <b>Do not choose it</b> when every request must be fast: keep some instances always running.', status: 'choose', nodes: ['fn', 'gw'], labels: { fn: { label: 'Functions', sub: '0 instances' } }, badges: { fn: ['$0 when idle', 'info'] } }
        ]
      },
      {
        id: 'cold', title: 'First request after a quiet time: the cold start', tone: 'warn',
        steps: [
          { text: 'A request arrives and no instance is free. The platform must create one: set up an isolated environment (a sandbox), fetch the code or image, and start the language runtime. This waiting is the <b>cold start</b>.', status: 'problem', flow: ['client>gw', 'gw>fn'], warn: ['fn'], labels: { fn: { label: 'Functions', sub: 'creating instance…' } }, badges: { fn: ['cold start', 'warn'] }, tone: 'warn' },
          { text: 'Then <b>your</b> start-up code runs: load classes, wire the application together, open connections. For Java on the JVM with the Spring Boot framework this is commonly the largest part, often seconds.', status: 'problem', nodes: ['fn'], warn: ['fn', 'client'], badges: { fn: ['init: your code', 'warn'], client: ['waiting…', 'warn'] }, tone: 'warn' },
          { text: 'Only now does the handler run. The user waited for the start-up time plus the normal time. In a burst, <b>every new instance</b> pays this, so a spike in traffic shows up as a spike in response time.', status: 'problem', flow: ['fn>pool', 'pool>db', 'fn>gw', 'gw>client'], badges: { client: ['slow first hit', 'warn'] } },
          { text: 'Fix 1: start faster. Restore from a <b>snapshot</b> taken after start-up (Lambda SnapStart, CRaC), or compile a <b>native image</b> that starts in milliseconds. The cost is extra build work and some libraries that do not support it.', status: 'fix', flow: ['snap>fn'], ok: ['snap', 'fn'], badges: { snap: ['restore, not boot', 'ok'] }, tone: 'ok' },
          { text: 'Fix 2: avoid new instances. Pay for <b>minimum (provisioned) instances</b> that stay warm, or use a serverless container, where one instance takes many requests. The cost is money for idle instances.', status: 'fix', flow: ['gw>ctr'], ok: ['ctr', 'snap'], badges: { ctr: ['80 requests / instance', 'ok'] }, tone: 'ok' },
          { text: '<b>A cold start is harmless</b> for background work that reads from a queue: nobody is waiting. <b>It is a problem</b> for a request a user waits on, most of all with a slow-starting runtime. Choose a snapshot or native image for Java services with bursts. Choose minimum instances when the normal load is small and known.', status: 'choose', nodes: ['snap', 'fn'], badges: { snap: ['pick a fix per path', 'info'] } }
        ]
      },
      {
        id: 'conn', title: 'A sudden rush: 600 instances, 100 database connections', tone: 'err',
        steps: [
          { text: 'A push notification sends 600 users to the app in the same second. The platform does its job: it starts about <b>600 function instances</b>, one per request in progress.', flow: ['client>gw', 'gw>fn'], hot: ['fn'], hidden: ['pool'], badges: { fn: ['600 instances', 'warn'] }, tone: 'warn' },
          { text: 'Each instance opens its own database connection. Postgres allows 100 by default, and each connection is a separate process on the database server. Connection number 101 is refused with the error <code>too many clients already</code>.', status: 'problem', flow: ['fn>db'], err: ['db'], hidden: ['pool'], badges: { db: ['100 / 100', 'err'] }, tone: 'err' },
          { text: 'Requests fail, clients retry, and more instances start. The compute layer scaled perfectly and <b>moved the bottleneck</b> to the one part that cannot scale that way. Letting every instance connect directly was the wrong design.', status: 'wrong', flow: ['client>gw', 'gw>fn', 'fn>db'], err: ['db', 'fn'], hidden: ['pool'], badges: { fn: ['500s + retries', 'err'] }, tone: 'err' },
          { text: 'Fix 1: a <b>connection pooler</b>. Instances connect to the pooler. It holds a small set of real database connections and lends one out only while a transaction is running.', status: 'fix', flow: ['fn>pool', 'pool>db'], ok: ['pool', 'db'], badges: { pool: ['600 in → 40 out', 'ok'] }, tone: 'ok' },
          { text: 'Fix 2: <b>cap the concurrency</b> of the function, and put a queue in front of work that can wait. The cap holds work back so the database is not flooded (back-pressure). The platform does not do this for you.', status: 'fix', flow: ['ctr>q', 'q>wfn', 'wfn>pool'], ok: ['q', 'wfn'], badges: { wfn: ['max 20 at once', 'ok'] }, tone: 'ok' },
          { text: '<b>The rule:</b> the platform scales your code, not the things your code depends on. With a relational database, always use a pooler and a cap. Choose a queue in front when the caller does not need the result at once. For extremely many instances, choose a database with an HTTP API or one built for many short connections.', status: 'choose', nodes: ['pool', 'db', 'q'], badges: { pool: ['always with functions', 'info'] } }
        ]
      },
      {
        id: 'event', title: 'An event arrives twice, and one event that always fails', tone: 'warn',
        steps: [
          { text: 'A file upload puts an event on the queue. A worker function receives a batch of 10 messages.', flow: ['obj>q', 'q>wfn'], badges: { wfn: 'batch of 10' } },
          { text: 'The worker processes message 7 and writes the result. Then it runs out of time before it can confirm the batch to the queue. The queue cannot know the work was done, so it <b>delivers the messages again</b>. This is at-least-once delivery.', status: 'problem', flow: ['wfn>pool', 'pool>db', 'q>wfn'], warn: ['wfn'], badges: { wfn: ['same event again', 'warn'] }, tone: 'warn' },
          { text: 'The fix is an idempotent handler. It inserts the event ID into a <code>processed_event</code> table in the same database transaction as its real work. The second time, the insert finds the ID already there, so the duplicate is <b>skipped</b> and nothing happens twice.', status: 'fix', flow: ['wfn>pool', 'pool>db'], ok: ['db', 'wfn'], badges: { db: ['duplicate → skip', 'ok'] }, tone: 'ok' },
          { text: 'Message 3 is malformed and fails every time: a <b>poison message</b>. The worker reports a <b>partial batch failure</b>, which returns only that one message to the queue. After the retry limit it moves to the <b>dead-letter queue</b>.', status: 'fix', flow: ['q>dlq'], warn: ['dlq'], badges: { dlq: ['1 parked', 'warn'] }, tone: 'warn' },
          { text: 'An alert fires because the dead-letter queue is not empty. Someone fixes the cause and sends the message through again. The other nine were never blocked.', status: 'correct', flow: ['dlq>q', 'q>wfn'], ok: ['wfn', 'q'], badges: { wfn: ['replayed', 'ok'] }, tone: 'ok' },
          { text: '<b>The rule for every event handler:</b> expect each event to arrive twice and make that harmless, and give failing events a dead-letter queue with an alert. <b>Never</b> assume an event arrives exactly once, or in order, unless the source promises it.', status: 'choose', nodes: ['wfn', 'dlq', 'db'], badges: { wfn: ['safe to run twice', 'info'] } }
        ]
      },
      {
        id: 'cost', title: 'Traffic becomes steady: pay-per-use stops being cheap', tone: 'info',
        steps: [
          { text: 'The product succeeds. Traffic is no longer spiky: it is hundreds of requests per second, day and night. The functions are busy almost all the time.', flow: ['client>gw', 'gw>fn'], hot: ['fn'], badges: { fn: ['busy 24 × 7', 'warn'] } },
          { text: 'Pay-per-use charges a higher price per millisecond than a server you rent by the month. Now you pay that higher price on every millisecond of the day. An always-on group of servers that is 60% busy would cost a fraction. The <b>crossover</b> has been passed.', status: 'problem', nodes: ['fn'], warn: ['fn'], badges: { fn: ['bill ↑ linear', 'warn'] }, tone: 'warn' },
          { text: 'The fix: move the steady, busy part to a <b>serverless container</b> with minimum instances, or to an always-on cluster. If the code is packaged as a container, the handler logic does not change.', status: 'fix', flow: ['gw>ctr', 'ctr>pool', 'pool>db'], ok: ['ctr'], badges: { ctr: ['steady path', 'ok'] }, tone: 'ok' },
          { text: 'Keep functions for what they are best at: handlers for spiky events, scheduled jobs, and small pieces of code that connect services. Most mature systems end up with <b>both</b>.', status: 'correct', flow: ['obj>q', 'q>wfn'], ok: ['wfn', 'ctr'], badges: { wfn: ['spiky path', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose pay-per-use</b> below the crossover or when you cannot predict the traffic. <b>Choose always-on</b> for steady, heavy load. Work out the crossover for each workload and check it again as traffic grows.', status: 'choose', nodes: ['fn', 'ctr'], badges: { ctr: ['steady load', 'info'], fn: ['spiky load', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask three questions for each workload. <b>Is the traffic spiky or steady?</b> <b>Is a user waiting for the answer?</b> <b>What does the code depend on</b> that cannot scale as fast as it can? The answers pick the design.', status: 'choose', nodes: ['gw', 'q'], badges: { gw: ['per workload', 'info'] } },
          { text: '<b>Spiky or rare work that reacts to events</b> (file uploads, scheduled jobs, webhooks): choose <b>functions</b>. Put a queue in front, make the handler safe to run twice, and add a dead-letter queue.', status: 'correct', flow: ['obj>q', 'q>wfn'], ok: ['wfn', 'q'], badges: { wfn: ['functions', 'ok'] }, tone: 'ok' },
          { text: '<b>A web service with changing traffic</b>: choose a <b>serverless container</b>. One instance serves many requests, so there are fewer cold starts and fewer database connections, and the same image can run elsewhere later.', status: 'correct', flow: ['client>gw', 'gw>ctr', 'ctr>pool', 'pool>db'], ok: ['ctr', 'pool'], badges: { ctr: ['serverless container', 'ok'] }, tone: 'ok' },
          { text: '<b>Steady, heavy load, or every request must be fast</b>: choose <b>always-on</b> containers or servers. They have the lowest cost per request when busy and no cold starts. You pay around the clock and you run the platform.', status: 'correct', flow: ['client>gw', 'gw>ctr'], hot: ['ctr'], labels: { ctr: { label: 'Container fleet', sub: 'always on' } }, ok: ['ctr'], badges: { ctr: ['always on', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> functions that each open a direct database connection with no pooler and no cap; a handler that assumes an event arrives exactly once; chains of functions that call each other and wait; the belief that serverless is always cheaper. Each of these works in a test and fails under real load.', status: 'wrong', nodes: ['fn', 'db'], hidden: ['pool'], err: ['db'], badges: { db: ['no direct connections', 'err'], fn: ['cap + pooler', 'warn'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are choosing how to run one workload, for example an API that talks to a Postgres database. Each row is one real choice. Pick one option in each row, then read the diagram, the meters and the verdict below. For every meter a longer, greener bar is better and a short red bar is bad. Meter values and start-up times are <em>illustrative</em> orders of magnitude, not benchmarks; measure your own service.',
      meterHelp: {
        'Cold start a user can see': 'The longest extra wait a user can get because a new instance had to start. A longer bar means a shorter wait, which is better.',
        'Cost at this traffic': 'How cheap this way of running is for the chosen traffic. A longer bar means a lower bill, which is better.',
        'Operations burden': 'How much there is to install, update and watch. A longer bar means less work for the team, which is better.',
        'Database connection risk': 'How likely the database is to run out of connections in a burst. A longer bar means less risk, which is better.',
        'Reaction to a burst': 'How quickly extra capacity appears when traffic jumps. A longer bar means faster, which is better.',
        'Portability': 'How easily the code can move to another platform or provider. A longer bar is easier, which is better.'
      },
      controls: [
        { id: 'model', label: 'How the code is run', hint: 'Who starts and stops the instances, and how much one instance handles.', type: 'seg', value: 'faas', options: [
          { v: 'faas', l: 'Functions (FaaS)', hint: 'Function as a Service. You deploy one function; the platform runs one instance per request in progress and removes them when idle. The least to operate. Tight limits, and many instances mean many database connections.' }, { v: 'sc', l: 'Serverless containers', hint: 'You deploy a container image; the platform scales it, also down to zero. One instance handles many requests at once, so there are fewer instances and fewer cold starts. It runs anywhere containers run.' }, { v: 'k8s', l: 'Always-on containers', hint: 'A fixed group of containers that always runs, for example on Kubernetes. Steady speed and the lowest cost per request when busy. You pay when idle, and you operate the cluster.' }] },
        { id: 'traffic', label: 'Shape of the traffic', hint: 'How requests arrive over the day. This decides which way of paying is cheaper.', type: 'seg', value: 'spiky', options: [
          { v: 'spiky', l: 'Spiky, mostly idle', hint: 'Short bursts with long quiet periods. Servers sized for the burst would stand idle most of the time.' }, { v: 'steady', l: 'Steady and high', hint: 'Many requests per second, day and night. Instances are almost never idle.' }] },
        { id: 'rt', label: 'Language runtime', hint: 'How long your code needs to start in a new instance.', type: 'seg', value: 'jvm', options: [
          { v: 'jvm', l: 'JVM + Spring Boot', hint: 'Java on the Java virtual machine (JVM) with the Spring Boot framework. Fast once running, but a new instance needs seconds to start.' }, { v: 'py', l: 'Node / Python', hint: 'Interpreted languages that start in a few hundred milliseconds.' }, { v: 'go', l: 'Go / Rust', hint: 'Compiled programs that start in milliseconds.' }] },
        { id: 'cold', label: 'How you reduce cold starts', hint: 'A cold start is the delay when a request needs a brand-new instance.', type: 'seg', value: 'none', options: [
          { v: 'none', l: 'None', hint: 'Do nothing. Free and simple; some requests wait for the full start-up.' }, { v: 'snap', l: 'Snapshot / native image', hint: 'Restore a saved copy of the started program (a snapshot), or compile to a native program that starts fast. A much shorter start, for extra build work and some compatibility limits.' }, { v: 'warm', l: 'Minimum instances', hint: 'Pay to keep a few instances always running. No code change. You pay for them while idle, and a burst beyond them still starts cold.' }] },
        { id: 'dbc', label: 'How instances reach the database', hint: 'A relational database allows only a limited number of connections.', type: 'seg', value: 'pool', options: [
          { v: 'direct', l: 'Direct connections', hint: 'Every instance opens its own connection. Simple. With many instances the database runs out of connections.' }, { v: 'pool', l: 'Pooler / proxy', hint: 'Instances connect to a pooler, which shares a small, fixed number of real database connections. One more part to run, but the database is protected.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const M = s.model, steady = s.traffic === 'steady', R = s.rt, C = s.cold, pooled = s.dbc === 'pool';
        const on = M === 'k8s';
        // worst-case start-up delay a user can see, in seconds (illustrative)
        let boot = { jvm: 4, py: 0.5, go: 0.15 }[R] + (M === 'sc' ? 0.5 : 0);
        if (C === 'snap') boot = R === 'jvm' ? 0.4 : R === 'py' ? 0.3 : boot;
        const coldS = on ? 0.95 : C === 'warm' ? 0.8 : clamp(1 - boot / 5);
        const coldV = on ? 'none for users; a new pod takes ~' + Math.round(boot + 15) + ' s' : C === 'warm' ? 'none up to the warm pool, then ~' + boot + ' s' : '~' + boot + ' s on a new instance';
        let cost = on ? (steady ? 0.85 : 0.28) : M === 'faas' ? (steady ? 0.25 : 0.93) : (steady ? 0.6 : 0.85);
        if (C === 'warm') cost -= on ? 0.08 : steady ? 0.03 : 0.2;
        const costV = cost >= 0.8 ? 'low for this traffic' : cost >= 0.5 ? 'fair' : steady ? 'high: premium on every millisecond' : 'high: paying for idle capacity';
        const ops = { faas: 0.9, sc: 0.8, k8s: 0.35 }[M] - (C === 'snap' ? 0.08 : 0);
        let dbr = pooled ? 0.9 : { faas: steady ? 0.2 : 0.1, sc: 0.55, k8s: 0.82 }[M];
        const dbV = pooled ? 'bounded by the pooler' : M === 'faas' ? 'one connection per concurrent request' : M === 'sc' ? 'one small pool per instance, instances vary' : 'fixed pools, known total';
        let scale = { faas: 0.9, sc: 0.75, k8s: 0.4 }[M] - { jvm: 0.15, py: 0.04, go: 0 }[R] + (C === 'snap' && R !== 'go' ? 0.1 : 0) + (C === 'warm' ? 0.06 : 0);
        const port = { faas: 0.3, sc: 0.75, k8s: 0.88 }[M];
        const metrics = [
          { k: 'Cold start a user can see', v: coldV, s: coldS },
          { k: 'Cost at this traffic', v: costV, s: clamp(cost) },
          { k: 'Operations burden', v: ops >= 0.75 ? 'low: no servers or cluster' : ops >= 0.5 ? 'medium' : 'high: you run the cluster', s: clamp(ops) },
          { k: 'Database connection risk', v: dbV, s: clamp(dbr) },
          { k: 'Reaction to a burst', v: scale >= 0.8 ? 'seconds, per request' : scale >= 0.55 ? 'seconds to tens of seconds' : 'minutes: new pods, maybe new nodes', s: clamp(scale) },
          { k: 'Portability', v: port >= 0.8 ? 'high: plain containers' : port >= 0.6 ? 'good: a container image' : 'low: provider event formats and triggers', s: port }
        ];
        const notes = [];
        if (!on && R === 'jvm' && C === 'none') notes.push('A JVM pays on every cold start for loading classes, for warming up its just-in-time (JIT) compiler and for building the Spring application. Options: a snapshot (Lambda SnapStart, CRaC), a GraalVM native image, or minimum instances.');
        if (C === 'snap' && R === 'jvm') notes.push('A snapshot is taken <b>after</b> start-up and restored when a new instance is needed. Anything unique or short-lived that was captured in it (random seeds, connections, credentials) must be renewed in code that runs right after the restore.');
        if (C === 'snap' && R === 'go') notes.push('Go and Rust binaries already start in milliseconds, so a snapshot buys almost nothing here.');
        if (C === 'warm' && !on) notes.push('Minimum instances remove the cold start from zero to one, but a burst beyond the warm pool still starts cold instances. You also pay for them while idle.');
        if (C === 'warm' && on) notes.push('On an always-on group of containers, "minimum instances" just means extra copies: more spare capacity, more idle cost.');
        if (!pooled && M === 'faas') notes.push('Functions handle one request per instance, so connections grow with concurrency. Without a pooler or a concurrency cap, a burst can exhaust <code>max_connections</code>.');
        if (M === 'faas' && steady) notes.push('At steady high load the function is always busy. You pay the per-millisecond rate around the clock, which is usually several times the cost of a well-used always-on instance.');
        if (on && !steady) notes.push('A group of containers sized for the peak stands mostly idle on spiky traffic, and adding containers and machines automatically takes minutes, not seconds.');
        if (M === 'sc') notes.push('Serverless containers run many requests per instance, so they need fewer instances and fewer connections than functions, and the same image runs on Knative or any cluster.');
        let verdict;
        if (!pooled && M === 'faas') verdict = '❌ <b>Bad: the database will fail first.</b> Functions run one instance per request in progress and each opens its own connection, so a burst uses up the database\'s connections. <b>To fix it:</b> choose "Pooler / proxy", and also cap how many instances may run at once.';
        else if (M === 'faas' && steady) verdict = '⚠ <b>Bad for cost: past the crossover.</b> With steady, high load the functions never rest, so you pay the higher per-millisecond price all day. <b>To fix it:</b> move this workload to serverless containers or always-on containers, and keep functions for spiky work.';
        else if (on && !steady) verdict = '⚠ <b>Bad fit for spiky traffic: you pay for idle servers and react slowly to a burst.</b> A fixed group sized for the peak is mostly unused, and adding containers takes minutes. <b>To fix it:</b> choose functions or serverless containers, which scale to zero.';
        else if (!on && R === 'jvm' && C === 'none') verdict = '⚠ <b>Bad for users who wait: cold starts of several seconds.</b> Acceptable only for background jobs. <b>To fix it:</b> choose "Snapshot / native image" or "Minimum instances", or a runtime that starts faster.';
        else if (M === 'sc') verdict = '✅ <b>Good default for most web services.</b> It scales to zero, one instance serves many requests (so few cold starts and few database connections), and the same container image runs elsewhere.' + (steady ? ' <b>At this steady load,</b> compare the bill with always-on containers, which are usually cheaper per request.' : ' The cost: a little more to set up than a function.');
        else if (on) verdict = '✅ <b>Good for steady, high load.</b> Speed is predictable and the cost per request is the lowest. The cost: you run the platform yourself and pay for it around the clock.';
        else verdict = '✅ <b>Good for spiky or rare work.</b> Functions cost almost nothing while idle and react to a burst in seconds, and the pooler protects the database. The cost: platform limits, and code tied to one provider\'s event formats.';
        const labels = {
          fn: { label: 'Functions', sub: M === 'faas' ? '1 request per instance' : 'not used' },
          ctr: on ? { label: 'Container fleet', sub: 'fixed copies + autoscaler' } : { label: 'Serverless container', sub: 'many requests each' },
          snap: { label: 'Warm capacity', sub: C === 'snap' ? (R === 'jvm' ? 'snapshot restore' : 'native / small package') : C === 'warm' ? 'minimum instances' : 'none' },
          pool: { label: 'Connection pooler', sub: 'many in · few out' }
        };
        const hide = [];
        if (M === 'faas') hide.push('ctr'); else hide.push('fn');
        if (C === 'none' || M !== 'faas') hide.push('snap');
        if (!pooled) hide.push('pool');
        const main = M === 'faas' ? 'fn' : 'ctr';
        const flow = ['client>gw', 'gw>' + main].concat(pooled ? [main + '>pool', 'pool>db'] : [main + '>db'], ['obj>q', 'q>wfn']);
        const badges = {};
        if (!pooled && M === 'faas') badges.db = ['connections exhausted', 'err'];
        if (!on && C !== 'warm' && boot >= 1) badges[main] = ['cold ~' + boot + ' s', 'warn'];
        if (!on && !steady && C !== 'warm') badges.gw = ['$0 when idle', 'ok'];
        if (M === 'faas' && steady) badges.fn = ['always busy', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: !pooled && M === 'faas' ? ['db'] : [],
          warn: (!on && boot >= 1 && C !== 'warm') || (M === 'faas' && steady) ? [main] : [],
          ok: pooled ? ['pool'] : [],
          hot: steady ? [main] : []
        };
      }
    },

    widget: {
      title: 'Scale-to-zero lab: cold starts, instances and database connections',
      caption: 'A small working model of a serverless platform. Each box is a place for one <b>instance</b> (a running copy of your code); a dashed box is empty. Requests arrive at the rate you set with the slider. Each request needs a free place on a running instance. If there is none, the platform starts a new instance and the request waits for the <b>cold start</b>. Idle instances are removed again. The bar at the bottom shows database connections in use. Try this order: (1) press <b>Burst of 40</b> with the default settings and watch many instances start slowly and the database bar turn red: that is the problem. (2) Switch the database to <b>Through a pooler</b> and send the burst again: no more database errors. (3) Choose a shorter start-up time, or <b>Container</b>, and compare how long the slowest requests wait. (4) Move the slider to 0 and watch the instances disappear: nothing left to pay for. The line under the picture says whether the current result is good or bad and what to change.'
    },

    realWorld: {
      intro: 'Most of what is known in public about serverless comes from the providers\' own documentation and papers, plus a few well-known cost stories. Provider limits change, so each figure below names its source.',
      timeline: [
        { when: '2019', who: 'UC Berkeley', title: 'Cloud Programming Simplified: A Berkeley View on Serverless Computing', text: 'Jonas, Schleier-Smith, Sreekanti, Tsai and colleagues, with David Patterson, argued that serverless hands nearly all system administration to the provider and predicted it would grow to dominate cloud computing. The paper also set out the open problems, among them start-up latency and the poor fit for fine-grained state sharing.', src: 0 },
        { when: '2020', who: 'AWS', title: 'Firecracker (NSDI \'20)', text: 'AWS published the design of <b>Firecracker</b>, an open-source virtual machine monitor built for serverless workloads and deployed in Lambda and Fargate. It is the isolation layer that makes one small microVM per function instance practical.', src: 1 },
        { when: '2022 → 2024', who: 'AWS', title: 'Lambda SnapStart', text: 'SnapStart launched for Java in November 2022, described by AWS as reducing start-up latency by up to 10×: Lambda snapshots the initialised function and restores it instead of booting. It was extended to Python and .NET in November 2024. Runtime hooks (CRaC for Java) let code run before the snapshot and after a restore.', src: 2 },
        { when: '2022', who: 'Google Cloud', title: 'Cloud Run: startup CPU boost joins minimum instances', text: 'Google describes two separate levers: <b>minimum instances</b> remove the zero-to-one cold start, and <b>startup CPU boost</b> gives a container extra CPU while it starts, to shorten cold starts when scaling out. Neither removes them entirely.', src: 4 },
        { when: '2023', who: 'Amazon Prime Video', title: 'A monitoring service leaves Step Functions and Lambda', text: 'Prime Video\'s video-quality monitoring tool moved from a pipeline of Step Functions and Lambda functions to a single process on ECS. InfoQ reported the team\'s figure of more than 90% lower infrastructure cost. The lesson is narrow and useful: for a constantly busy, data-heavy pipeline, per-transition and per-invocation pricing was the wrong fit.', src: 5 },
        { when: 'Aug 2025', who: 'AWS', title: 'Lambda bills the INIT phase for all functions', text: 'From 1 August 2025 the initialisation phase of a cold start is included in billed duration for every Lambda configuration; before that, ZIP-packaged functions on managed runtimes were not charged for it. Slow start-up is now a cost as well as a latency problem.', src: 6 },
        { when: 'docs', who: 'AWS', title: 'Lambda limits that shape designs', text: 'Per the Lambda documentation: 1,000 concurrent executions per region by default (new accounts may start lower), a 900-second maximum timeout that cannot be raised, and each function can add up to 1,000 execution environments every 10 seconds.', src: 7 },
        { when: 'docs', who: 'AWS', title: 'RDS Proxy for functions', text: 'AWS built RDS Proxy for the connection problem: it pools and <b>multiplexes</b> many client connections over fewer database connections, per transaction. The docs also describe <b>pinning</b>, where session state forces a client to keep one connection and the benefit is lost.', src: 8 },
        { when: 'docs', who: 'Spring · Knative', title: 'Portable building blocks', text: 'Spring Boot documents checkpoint/restore with <b>CRaC</b> (including an automatic checkpoint at start-up via <code>-Dspring.context.checkpoint=onRefresh</code>). Knative documents <b>scale to zero</b> for containers on any Kubernetes cluster, which is the open-source answer to lock-in.', src: 10 }
      ],
      lessons: [
        'Serverless is a <b>pricing and operations model</b>. Decide per workload, with the crossover written down.',
        '<b>Cold start = platform time + your init time.</b> You control the second: small package, snapshot, native image.',
        'Compute scales; <b>a relational database does not</b>. Pool connections and cap concurrency.',
        'Every event source is <b>at-least-once</b>. Idempotency and a dead-letter queue are not optional.',
        'Keep business logic free of provider types so a function can become a container when traffic grows.'
      ],
      sources: [
        { title: 'Cloud Programming Simplified: A Berkeley View on Serverless Computing', url: 'https://arxiv.org/abs/1902.03383', pub: 'Jonas et al., UC Berkeley, 2019' },
        { title: 'Firecracker: Lightweight Virtualization for Serverless Applications', url: 'https://www.usenix.org/conference/nsdi20/presentation/brooker-firecracker', pub: 'Agache, Brooker et al., USENIX NSDI 2020' },
        { title: 'Under the hood: how AWS Lambda SnapStart optimizes function startup latency', url: 'https://aws.amazon.com/blogs/compute/under-the-hood-how-aws-lambda-snapstart-optimizes-function-startup-latency', pub: 'AWS Compute Blog' },
        { title: 'Improving startup performance with Lambda SnapStart', url: 'https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html', pub: 'AWS Lambda Developer Guide' },
        { title: 'New startup CPU boost improves cold starts in Cloud Run, Cloud Functions', url: 'https://cloud.google.com/blog/products/serverless/announcing-startup-cpu-boost-for-cloud-run--cloud-functions', pub: 'Google Cloud Blog, 2022' },
        { title: 'Prime Video Switched from Serverless to EC2 and ECS to Save Costs', url: 'https://infoq.com/news/2023/05/prime-ec2-ecs-saves-costs', pub: 'InfoQ, May 2023' },
        { title: 'AWS Lambda standardizes billing for INIT Phase', url: 'https://aws.amazon.com/blogs/compute/aws-lambda-standardizes-billing-for-init-phase', pub: 'AWS Compute Blog, 2025' },
        { title: 'Lambda quotas', url: 'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html', pub: 'AWS Lambda Developer Guide' },
        { title: 'RDS Proxy concepts and terminology', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.howitworks.html', pub: 'Amazon RDS User Guide' },
        { title: 'Using Amazon RDS Proxy with AWS Lambda', url: 'https://aws.amazon.com/blogs/compute/using-amazon-rds-proxy-with-aws-lambda', pub: 'AWS Compute Blog' },
        { title: 'Checkpoint and Restore With the JVM', url: 'https://docs.spring.io/spring-boot/reference/packaging/checkpoint-restore.html', pub: 'Spring Boot reference documentation' },
        { title: 'Scale to zero', url: 'https://knative.dev/docs/serving/autoscaling/scale-to-zero/', pub: 'Knative documentation' },
        { title: 'Maximum concurrent requests for services', url: 'https://docs.cloud.google.com/run/docs/about-concurrency', pub: 'Google Cloud Run documentation' },
        { title: 'Cloud Run min instances: Minimize your serverless cold starts', url: 'https://cloud.google.com/blog/products/serverless/cloud-run-adds-min-instances-feature-for-latency-sensitive-apps', pub: 'Google Cloud Blog' },
        { title: 'Lambda scaling behavior', url: 'https://docs.aws.amazon.com/lambda/latest/dg/scaling-behavior.html', pub: 'AWS Lambda Developer Guide' },
        { title: 'AWS Lambda pricing', url: 'https://aws.amazon.com/lambda/pricing/', pub: 'AWS' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Unit of deployment', '<b>Function</b>: one event per instance, billed per millisecond, tight limits', '<b>Serverless container</b>: many requests per instance, any runtime, portable image', 'Functions for event handlers and small connecting code. Containers for HTTP services, slow-starting runtimes and anything you may move later'],
        ['Serverless or always-on', '<b>Scale to zero</b>: variable cost, cold starts', '<b>Always-on</b>: fixed cost, steady response time', 'Scale to zero below the crossover or when traffic is unpredictable. Always-on for steady load and when every request must be fast'],
        ['Cold-start fix', '<b>Snapshot / native image</b>: fast start, build and compatibility work', '<b>Minimum instances</b>: no code change, pay for idle', 'Snapshot or native image for Java (JVM) services with bursts. Minimum instances when the normal load is known and small'],
        ['JVM start-up', '<b>Snapshot (SnapStart, CRaC)</b>: keeps normal Java and its just-in-time (JIT) compiler; needs code that runs after a restore', '<b>GraalVM native image</b>: very fast start and little memory, but long builds and limits on some Java features (reflection)', 'Snapshot first: it needs the least change. Native image when memory use also matters and your libraries support it'],
        ['Database access', '<b>Pooler / proxy</b> in front of Postgres', '<b>A database reached over HTTP, or a store built for serverless</b> (no long-lived connections)', 'Pooler when you keep a relational database. A database with an HTTP API or a key-value store when the number of instances is very high'],
        ['Sync or async', '<b>Synchronous</b>: the caller waits for the answer, so a cold start is felt', '<b>Queue in front (asynchronous)</b>: the caller gets "202 Accepted" at once, and a worker does the job later with a cap on how many run at once', 'The queue for anything that can wait: it hides cold starts and protects what is behind it from overload (back-pressure) at no extra effort']
      ]
    },
    failures: [
      { f: 'Connection storm on the database', detect: '"too many clients" errors that rise with the number of function instances; the database (DB) connection count at its limit', fix: 'A connection pooler or proxy; a cap on instances (reserved concurrency) that fits the connections you may use; one connection per instance, opened once at start-up and not per request.' },
      { f: 'Cold-start latency spikes', detect: 'The slowest 1% of requests (p99) are far slower than the typical one (p50); start-up time shows in request traces; spikes after releases and quiet periods', fix: 'Remove unused libraries and start-up work; use a snapshot or native image; keep minimum instances for the normal load; move slow work behind a queue.' },
      { f: 'Duplicate processing', detect: 'Double emails or charges; the same event ID appears twice in logs', fix: 'A table of processed event IDs, written in the same transaction as the real work; an idempotency key (an ID that is the same on every attempt) on calls to outside systems.' },
      { f: 'Poison message blocks a batch', detect: 'The same batch retried repeatedly; oldest-message age grows; healthy messages delayed', fix: 'Report which messages of a batch failed (partial batch failure); limit the retries; a dead-letter queue with an alert and a tool to send messages through again.' },
      { f: 'A function that triggers itself / runaway cost', detect: 'Invocation count and bill climb with no traffic; a function writes to the bucket or topic that triggers it', fix: 'Write output to a different place than the input comes from; a concurrency cap; budget alarms; loop detection where the platform offers it.' },
      { f: 'Function timeout shorter than the work', detect: 'Invocations end at exactly the timeout; partial writes; retries repeat the first half', fix: 'Break the work into steps on a queue or a workflow engine; make each step idempotent; move long jobs to containers.' },
      { f: 'A system behind you is overwhelmed when you scale out', detect: 'A partner API or an old internal service refuses requests or falls over during bursts', fix: 'A queue plus a cap on workers; a rate limiter; a circuit breaker that stops calling a failing system. The platform scales you, not the systems you depend on.' }
    ],

    interview: [
      { q: 'What does "serverless" actually mean?', a: '<p>Three properties together:</p><ul><li><b>No server management</b>: the provider patches, places and replaces the machines.</li><li><b>Automatic scaling, including to zero</b>: instance count follows demand without you configuring a fleet.</li><li><b>Pay per use</b>: billed by requests and execution time, not by provisioned capacity.</li></ul><p>It is not only functions. Serverless containers, queues, object storage and some databases fit the same definition. A common misreading is "no operations": you still own limits, cold starts, cost and observability.</p>', lvl: 'core' },
      { q: 'Functions versus serverless containers: what is the real difference?', a: '<p><b>Concurrency per instance.</b> A classic function instance handles <b>one request at a time</b>, so instances equal concurrent requests. A serverless container handles <b>many</b>; Cloud Run defaults to 80 per instance.</p><p>Everything else follows: containers need fewer instances, fewer cold starts and fewer database connections; they take any runtime and are portable. Functions have richer event-source integrations, finer billing and less to configure, but tighter limits such as a 15-minute maximum on Lambda.</p><p>My default: containers for HTTP services, functions for event handlers.</p>', lvl: 'core' },
      { q: 'What happens during a cold start, and which part can you influence?', a: '<ol><li>The platform allocates a sandbox (a microVM or container).</li><li>It fetches your code or image.</li><li>The runtime starts (the Java virtual machine (JVM), Node, Python).</li><li><b>Your initialisation</b> runs: class loading, framework start-up, config, clients, connections.</li><li>The handler runs.</li></ol><p>Steps 1–3 belong to the provider; you influence them only through package size and runtime choice. Step 4 is yours and is usually the largest for a JVM service. Cold starts happen on the first request after idle, on every scale-out, and after a deploy.</p>', lvl: 'core' },
      { q: 'How would you reduce cold starts for a Spring Boot service?', a: '<ul><li><b>Snapshot and restore</b>: Lambda SnapStart or Coordinated Restore at Checkpoint (CRaC) takes a memory image after initialisation and restores it on start. Least code change. You must refresh anything unique in after-restore hooks: connections, credentials, random seeds.</li><li><b>GraalVM native image</b>: ahead-of-time compilation to a binary that starts in milliseconds with less memory. Costs: long builds, reflection configuration, and no just-in-time (JIT) compiler to optimise hot code while it runs.</li><li><b>Less work at start-up</b>: fewer starters, lazy beans, no classpath scanning you do not need, initialise clients once outside the handler.</li><li><b>Keep instances warm</b>: provisioned concurrency or minimum instances for the baseline.</li><li><b>Change the shape</b>: a container serving many requests per instance, or a queue in front so nobody waits on the start.</li></ul><p>I would try them roughly in that order and measure init time in traces.</p>', fu: 'What breaks when you restore a snapshot on 500 instances at once?', lvl: 'deep' },
      { q: 'Why do functions and relational databases fit badly, and how do you fix it?', a: '<p>A Postgres connection is a server process with real memory, and the default limit is 100. Function instances handle one request each, so 500 concurrent requests want 500 connections. The compute tier scales in seconds and the database does not.</p><p>Fixes, usually combined:</p><ul><li>A <b>pooler or proxy</b> (PgBouncer in transaction mode, or RDS Proxy from the Amazon Relational Database Service (RDS)) so many clients share few real connections.</li><li><b>Cap concurrency</b> so instances × connections fits the budget.</li><li>One connection per instance, created outside the handler and reused.</li><li>Put a <b>queue</b> in front of writes that can wait.</li></ul><p>Watch out for session state such as <code>SET</code> or prepared statements, which can pin a client to one connection and defeat the pooler.</p>', lvl: 'core' },
      { q: 'When does serverless stop being cheaper?', a: '<p>Pay-per-use cost grows <b>linearly with traffic</b>. An always-on fleet is a <b>step function</b>: flat until you need another instance. They cross.</p><p>Per request, a function costs a request fee plus duration × memory × a GB-second rate. Divide the monthly cost of the smallest sensible always-on fleet (two instances) by that, and you get the break-even request count. Below it, or with spiky traffic where the fleet would idle, serverless wins. With steady load that keeps instances well used, always-on usually wins by a multiple.</p><p>I add two things: the engineering cost of running the fleet, and the fact that the answer is per workload, so mixed estates are normal.</p>', lvl: 'core' },
      { q: 'Events are delivered at least once. What does that force you to design?', a: '<ul><li><b>Idempotent handlers</b>: record the event ID in a table in the same transaction as the effect; a conflict means "already done".</li><li><b>Idempotency keys</b> on calls to external systems.</li><li><b>No ordering assumptions</b> unless the source guarantees it (a first-in, first-out (FIFO) queue, or one stream partition), and then only per key.</li><li><b>Retry policy and dead-letter queue</b> so a bad event is parked and others keep flowing.</li><li><b>Partial batch responses</b> so one failed message does not replay the whole batch.</li></ul><p>"Exactly-once" in practice means at-least-once delivery plus idempotent processing.</p>', lvl: 'core' },
      { q: 'A marketing push creates a 50× burst. Walk through what happens and what you would have put in place.', a: '<p>The gateway accepts the requests. The platform starts many instances at once; each pays a cold start, so latency jumps. Each opens a database connection; the limit is hit; errors trigger client retries, which add load.</p><p>What I would have in place:</p><ul><li><b>Reserved or maximum concurrency</b> per function, sized to what the database and partners can take.</li><li>A <b>pooler</b> in front of the database.</li><li><b>Minimum instances</b> scheduled up before a known campaign.</li><li>Writes and slow work behind a <b>queue</b>, with the API answering HTTP 202 (Accepted).</li><li>Gateway <b>throttling</b> with clear HTTP 429 (Too Many Requests) answers, and clients that wait longer after each retry (backoff) with a random extra delay (jitter).</li></ul><p>The principle: unlimited scale-out upstream needs explicit back-pressure before anything that cannot scale the same way.</p>', lvl: 'deep' },
      { q: 'How do you limit vendor lock-in with serverless?', a: '<p>Lock-in comes less from the compute and more from the <b>event formats, triggers and managed services around it</b>.</p><ul><li>Keep business logic in plain classes; the function handler is a thin adapter that maps the provider\'s event to your types (ports and adapters).</li><li>Prefer <b>container images</b> where practical: the same image runs on Cloud Run, Knative, Fargate or Kubernetes.</li><li>Use open formats at the edges: HTTP, CloudEvents, SQL.</li><li>Keep infrastructure as code so the dependency list is explicit.</li></ul><p>I would also be honest that some lock-in is a fair price for speed. The goal is a known, bounded exit cost, not zero.</p>', lvl: 'core' },
      { q: 'What limits have shaped your designs?', a: '<p>The ones I check first, quoting the provider\'s current docs because they change:</p><ul><li><b>Maximum duration</b>: 15 minutes on Lambda. Longer work becomes steps on a queue or workflow, or moves to containers.</li><li><b>Concurrency quota</b>: 1,000 per region by default on Lambda, shared by all functions unless reserved, so one noisy function can starve the others.</li><li><b>Scale-up rate</b>: how fast new instances may be added.</li><li><b>Payload size</b> and gateway timeouts, usually tighter than the function\'s own.</li><li><b>Ephemeral disk and memory</b> ceilings.</li></ul><p>Each limit is also a design hint: small, short, stateless units.</p>', lvl: 'deep' },
      { q: 'Is serverless a good fit for a low-latency API with a p99 target of 100 ms?', a: '<p>The target says the slowest 1% of requests (the 99th percentile, p99) must finish within 100 ms. Only with care. Warm invocations can meet it. The risk is the cold start on scale-out and after idle.</p><p>I would look at: a fast-starting runtime or a snapshot; minimum instances covering the normal baseline; a serverless container so one warm instance absorbs bursts of concurrency; and the database path, since connection set-up also costs time.</p><p>If traffic is steady and high, I would not fight the model: an always-on service gives predictable latency and costs less. I would say that plainly and keep functions for the asynchronous work around the API.</p>', lvl: 'deep' },
      { q: 'Your chief technology officer (CTO) read that Prime Video "abandoned serverless". How do you respond?', a: '<p>I would bring it back to what was published. One team moved one workload, a video-quality monitoring pipeline, from Step Functions and Lambda to a single process on containers and reported a large cost reduction. That workload was <b>constantly busy and moved a lot of data between steps</b>, which is the worst case for per-transition and per-invocation pricing.</p><p>So the lesson is not "serverless is bad"; it is "match the pricing model to the traffic shape". I would show our own numbers per workload: which ones are spiky and cheap on functions, which have crossed over, and a plan to move only those. Deciding from data keeps the conversation calm.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Spring Boot: a function with CRaC hooks for snapshot restore', lang: 'java',
        code: `// Java 21, Spring Boot 3.x, spring-cloud-function, org.crac:crac.
// Runs on Lambda SnapStart or any CRaC-enabled JVM; the handler has no provider types.
public record ResizeRequest(String bucket, String key, int width) {}
public record ResizeResult(String key, long bytes) {}

@Configuration
public class Functions {
  @Bean   // exposed by Spring Cloud Function as "resize"
  public Function<ResizeRequest, ResizeResult> resize(ImageService images) {
    return req -> images.resize(req.bucket(), req.key(), req.width());
  }
}

@Component
public class SnapshotHooks implements org.crac.Resource {
  private final ImageService images;
  private final HikariDataSource dataSource;

  public SnapshotHooks(ImageService images, HikariDataSource dataSource) {
    this.images = images;
    this.dataSource = dataSource;
    org.crac.Core.getGlobalContext().register(this);   // keep a strong reference to this bean
  }

  @Override   // runs once, before the snapshot is taken
  public void beforeCheckpoint(org.crac.Context<? extends org.crac.Resource> ctx) {
    images.warmUp();                         // prime: load classes, JIT the hot path
    dataSource.getHikariPoolMXBean().softEvictConnections();  // no sockets in the image
  }

  @Override   // runs on every instance restored from the snapshot
  public void afterRestore(org.crac.Context<? extends org.crac.Resource> ctx) {
    images.refreshCredentials();             // anything time-bound or unique per instance
    // The pool reconnects lazily. Keep it tiny: one instance serves one request at a time.
  }
}
// application.properties:
//   spring.datasource.hikari.maximum-pool-size=1
//   spring.datasource.hikari.minimum-idle=0
//   spring.main.lazy-initialization=false     (initialise before the snapshot, not after)`,
        note: '<code>ImageService.warmUp()</code> and <code>refreshCredentials()</code> are your own methods. The pattern matters more than the names: do expensive work <b>before</b> the checkpoint, and re-create anything unique or expiring <b>after</b> restore, because every restored instance starts from the same memory image.'
      },
      {
        title: 'Python: idempotent queue handler with partial batch failures', lang: 'python',
        code: `# Python 3.12, AWS Lambda with an SQS trigger (ReportBatchItemFailures enabled), psycopg 3.
import json, os
import psycopg

# Created once per instance, during init, and reused by every invocation.
# DATABASE_URL points at the pooler / proxy, not at Postgres directly.
conn = psycopg.connect(os.environ["DATABASE_URL"], autocommit=False)

def handle(order: dict, cur) -> None:
    cur.execute("UPDATE orders SET status = 'PAID' WHERE id = %s AND status = 'PENDING'",
                (order["order_id"],))

def handler(event, context):
    failures = []
    for record in event["Records"]:
        msg_id = record["messageId"]          # stable across redeliveries of this message
        try:
            with conn.transaction():          # dedupe row + effect commit together
                cur = conn.execute(
                    """INSERT INTO processed_event (handler, event_id)
                       VALUES ('mark-paid', %s) ON CONFLICT DO NOTHING""", (msg_id,))
                if cur.rowcount == 0:
                    continue                  # duplicate delivery: already processed
                handle(json.loads(record["body"]), conn.cursor())
        except Exception as exc:              # leave only this message for a retry
            print(json.dumps({"level": "error", "msg_id": msg_id, "error": str(exc)}))
            failures.append({"itemIdentifier": msg_id})
    # Messages not listed are deleted. Listed ones are retried, then go to the DLQ
    # after the queue's maxReceiveCount.
    return {"batchItemFailures": failures}`,
        note: 'Three habits in one handler: the connection lives <b>outside</b> the handler so warm invocations reuse it; the dedupe insert and the business update share a transaction; and a failed message is reported on its own so the other nine in the batch are not replayed. If the producer may publish the same business event twice, dedupe on an ID from the message body instead of the queue\'s message ID.'
      },
      {
        title: 'Kubernetes YAML: a portable scale-to-zero service (Knative)', lang: 'yaml',
        code: `# Knative Serving v1. The same container image runs on any Kubernetes cluster,
# and with small changes on managed services that follow the Knative API.
apiVersion: serving.knative.dev/v1
kind: Service
metadata:
  name: orders-api
spec:
  template:
    metadata:
      annotations:
        autoscaling.knative.dev/min-scale: "0"     # scale to zero when idle
        autoscaling.knative.dev/max-scale: "20"    # cap: 20 instances x pool of 5 = 100 conns
        autoscaling.knative.dev/target: "40"       # aim for 40 in-flight requests per pod
        # keep the last pod a little longer to avoid flapping between 0 and 1
        autoscaling.knative.dev/scale-to-zero-pod-retention-period: "2m"
    spec:
      containerConcurrency: 80                     # hard limit of requests per pod
      timeoutSeconds: 30
      containers:
        - image: registry.example.com/orders-api:1.14.2
          ports:
            - containerPort: 8080
          env:
            - name: DATABASE_URL                   # points at PgBouncer, not Postgres
              valueFrom:
                secretKeyRef: { name: orders-db, key: pooler-url }
            - name: DB_POOL_SIZE
              value: "5"
          resources:
            requests: { cpu: 500m, memory: 512Mi }
            limits:   { memory: 512Mi }
          readinessProbe:                          # traffic only after the app is ready
            httpGet: { path: /actuator/health/readiness, port: 8080 }
            periodSeconds: 1
            failureThreshold: 30`,
        note: 'For a latency-sensitive path set <code>min-scale: "1"</code> or higher: you give up scale-to-zero for that service and keep it for the rest. <code>max-scale</code> times the pool size is your connection budget; write that sum next to the setting, as here.'
      }
    ],

    related: ['finops', 'container-patterns', 'twelve-factor', 'durable-execution', 'event-driven-sagas', 'sd:message-queue', 'sd:api-gateway']
  });
})();
