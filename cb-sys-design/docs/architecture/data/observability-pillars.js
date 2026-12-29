SD.register({
  slug: 'observability-pillars',
  domain: 8,
  title: 'Three Pillars of Observability',
  examples: 'OpenTelemetry, Dapper, Honeycomb',
  tagline: 'Instrument once with <b>OpenTelemetry</b>, emit <b>metrics, structured logs and traces</b> that share one <code>trace_id</code>, and sample and label carefully, so you can explain any slow request without a telemetry bill bigger than production.',
  tldr: {
    problem: 'One user request passes through six services, a queue and a database. The dashboard says the 99th percentile latency (p99: the time that the slowest 1% of requests exceed) is up, but nobody can say <i>which</i> requests are slow or <i>why</i>. The logs are free text, share no request id, and cost a fortune to store.',
    idea: 'Emit three kinds of telemetry (data a program sends out about itself) and link them. <b>Metrics</b> are cheap numbers over time; they <b>detect</b> a problem. Common sets are RED (<b>R</b>ate, <b>E</b>rrors, <b>D</b>uration for every service), USE (<b>U</b>tilization, <b>S</b>aturation, <b>E</b>rrors for every resource) and the four golden signals (latency, traffic, errors, saturation). <b>Traces</b> record one request as a tree of timed steps called spans; they <b>locate</b> the slow step. The trace id travels between services in the <code>traceparent</code> header, a standard from the World Wide Web Consortium (W3C). <b>Structured logs</b> are log lines with named fields that carry the same <code>trace_id</code>; they <b>explain</b> what the code did. Use <b>OpenTelemetry</b> (often shortened to OTel), the open standard for producing all three, and keep the interesting traces with <b>tail-based sampling</b>: decide what to store after the request has finished.',
    insight: 'The three signals are only useful when they are <b>joined</b>. A latency graph can store an <b>exemplar</b>: the id of one real request that landed in a bar, so one click opens the trace of that request. A span then links to its log lines by trace id. The criticism from Honeycomb, called "observability 2.0", is that three separate stores are the real problem: one store of wide events (one record with many fields for each unit of work) can produce all three.',
    numbers: [
      { v: '1/1024', l: 'trace sampling rate in Dapper\'s first production version (Google, 2010 paper)' },
      { v: '10%', l: 'Spring Boot\'s default trace sampling probability (Spring Boot reference docs)' },
      { v: '55 B', l: 'length of a W3C <code>traceparent</code> header value: version, 16-byte trace id, 8-byte parent id, flags (W3C Trace Context)' }
    ]
  },

  intro: {
    what: 'A program running in production is a closed box. You cannot attach a debugger to it. All you know is what it sends out about itself. That output is called <b>telemetry</b>. <b>Observability</b> is how well you can work out what is happening inside a running system from its telemetry alone, without shipping new code.<br><br>There are three common kinds of telemetry, often called the <b>three pillars</b>:<br>• <b>Metrics</b>: numbers measured over time, such as requests per second or the share of requests that failed. They are small and cheap, because they count requests instead of storing each one.<br>• <b>Logs</b>: one record per event, such as "payment declined". They carry detail, and they cost a lot at volume.<br>• <b>Traces</b>: the path of <i>one</i> request through every service it touched, with the time each step took.<br><br>A trace is built from <b>spans</b>. A span is one timed step: an incoming HTTP call, a database query, a message sent to a queue. Each span records its name, start time, duration and its parent span. All spans of one request share one <b>trace id</b>, so a tool can draw them as a tree. Drawn on a time axis, that tree is called a <b>waterfall</b>.<br><br>For this to work, every service must hand the trace id to the next one. This is <b>context propagation</b>. Over HTTP the id travels in a header named <code>traceparent</code>. If every log line also prints the trace id, you can jump from a slow span straight to the log lines of that exact request.<br><br>Each pillar answers a different question. Metrics tell you <b>that</b> something is wrong (they detect). Traces tell you <b>where</b> (they locate). Logs tell you <b>why</b> (they explain). They only work as a chain when they share ids.<br><br>Two costs shape the design. Storing every trace is too expensive at scale, so you keep only a share of them: this is <b>sampling</b>. And a metric is stored as one time series for every distinct combination of its label values: that count is called <b>cardinality</b>, and one careless label can multiply the bill. <b>OpenTelemetry</b> (OTel) is the open standard most teams use to produce all three signals from one set of libraries. This page is about how an architect instruments services so the signals answer questions nobody predicted.',
    analogy: {
      icon: '🚚',
      title: 'A parcel delivery network',
      text: 'Metrics are the depot dashboard: parcels per hour, share delivered late. Logs are each driver\'s notebook entries. A trace is the <b>tracking number</b>: scan it and you see every hop, with timestamps, so you can see the parcel sat in Leeds for six hours. The trick is that every notebook entry quotes the tracking number. The analogy breaks in one place: a parcel follows one path, while a request often fans out to several services at once.'
    },
    problem: 'At 14:00 the p99 latency of checkout doubles, to 2.4 s. The dashboard proves it, but not why. A checkout request passes through eight services. Each one writes free-text logs, and no line says which request it belongs to. Engineers search the logs of all eight services by timestamp and guess which lines go together. Two hours later someone finds a missing index in the inventory database.<br><br><b>With a shared trace id</b> the same hunt takes minutes: open one slow request from the graph, see that 1.9 s of it was spent in one database step, and read the log lines of that step.<br><br>The question this topic answers is: <b>given one slow or failed request, how do I find the exact step that caused it, in minutes, at a cost I can afford?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Dashboards plus grep',
        text: 'Each service writes free-text log lines, and one dashboard shows processor (CPU) load and request counts. To debug, you search the logs by time. <b>This works until</b> there are more than two services, or the person who wrote them is not the one on call.',
        scene: {
          nodes: [
            { id: 'gw', label: 'Gateway', sub: 'logs: text', kind: 'edge', at: [70, 0] },
            { id: 'ord', label: 'Orders', sub: 'logs: text', kind: 'service', at: [210, 0] },
            { id: 'inv', label: 'Inventory', sub: 'logs: text', kind: 'service', at: [350, 0] },
            { id: 'dash', label: 'Dashboard', sub: 'CPU, req/s', kind: 'compute', at: [210, 110] }
          ],
          edges: [{ from: 'gw', to: 'ord' }, { from: 'ord', to: 'inv' }, { from: 'ord', to: 'dash', dashed: true }],
          flow: ['gw>ord', 'ord>inv', 'ord>dash']
        }
      },
      {
        stage: 'breaks',
        title: 'Slow, but nobody knows where',
        text: 'Now a request crosses many services and is retried. Many requests share the same second, so a timestamp does not identify a request. The graph shows that p99 is up, but the log lines cannot be <b>joined</b> into the story of one request. Logging everything at the most detailed level (DEBUG) would cost more than the servers. <b>This is the problem:</b> you know that it is slow, and you cannot find where.',
        scene: {
          nodes: [
            { id: 'gw', label: 'Gateway', sub: 'p99 2.4 s', kind: 'edge', at: [70, 0] },
            { id: 'ord', label: 'Orders', sub: '10k lines/s', kind: 'service', at: [210, 0] },
            { id: 'inv', label: 'Inventory', sub: 'slow query?', kind: 'service', at: [350, 0] },
            { id: 'dash', label: 'Dashboard', sub: 'p99 up. why?', kind: 'compute', at: [210, 110] }
          ],
          edges: [{ from: 'gw', to: 'ord' }, { from: 'ord', to: 'inv' }, { from: 'ord', to: 'dash', dashed: true }],
          flow: ['gw>ord', 'ord>inv'],
          err: ['inv'], warn: ['dash'],
          badges: { inv: ['hidden cause', 'err'], dash: ['no context', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'One trace id ties it together',
        text: 'Every service is instrumented with <b>OpenTelemetry</b>. The gateway starts a trace and passes its id in the <code>traceparent</code> header; every span and log line carries that id. A <b>collector</b> receives the telemetry and keeps the slow and failed traces. The latency graph links to one example trace, and the trace points at the 1.9 s database span. <b>This is the fix because</b> one id joins the three signals, so you get from "slow" to "this step" in a few clicks. <b>Choose otherwise</b> for a single application with one database: good metrics and structured logs are enough there, and tracing adds little.',
        scene: {
          nodes: [
            { id: 'gw', label: 'Gateway', sub: 'starts trace', kind: 'edge', at: [70, 0] },
            { id: 'ord', label: 'Orders', sub: 'span + logs', kind: 'service', at: [210, 0] },
            { id: 'inv', label: 'Inventory', sub: 'database span 1.9 s', kind: 'service', at: [350, 0] },
            { id: 'col', label: 'Collector', sub: 'keeps slow ones', kind: 'compute', at: [210, 110] },
            { id: 'ui', label: 'Trace view', sub: 'waterfall', kind: 'client', at: [210, 220] }
          ],
          edges: [{ from: 'gw', to: 'ord', label: 'traceparent' }, { from: 'ord', to: 'inv' }, { from: 'ord', to: 'col', dashed: true }, { from: 'inv', to: 'col', dashed: true }, { from: 'col', to: 'ui' }],
          flow: ['gw>ord', 'ord>inv', ['ord>col', 'inv>col'], 'col>ui'],
          ok: ['col', 'ui'], warn: ['inv'],
          badges: { ui: ['root cause found', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (Dapper)', 'OpenTelemetry (CNCF)', 'Honeycomb', 'Jaeger and Zipkin', 'Grafana (Prometheus, Loki, Tempo)', 'Datadog, New Relic, Dynatrace'],
    whenToUse: [
      'More than a handful of services, queues or serverless functions in one user request',
      'Incidents where the dashboard shows <i>that</i> something is wrong but not <i>where</i>',
      'You want vendor-neutral instrumentation so you can change backends without touching code'
    ],
    whenNot: [
      'A single monolith with one database: good metrics and structured logs are enough; tracing adds little',
      'You need to design the storage and ingest platform itself: see <a href="../../system-design/systems/observability.html">Log Aggregation &amp; Observability</a>',
      'You need to decide how reliable is reliable enough, using service level indicators (SLIs) and service level objectives (SLOs): see <a href="slo-error-budgets.html">SLIs, SLOs &amp; Error Budgets</a>'
    ],
    glossary: [
      { term: 'Telemetry', def: 'Data a running program sends out about itself: metrics, logs and traces.' },
      { term: 'Metric', def: 'A number measured over time, such as requests per second. Cheap, because it counts requests and does not store each one.' },
      { term: 'Structured log', def: 'A log line written as a record with named fields (usually JSON) instead of free text, so it can be filtered by field.' },
      { term: 'Span', def: 'One timed operation (an HTTP call, a database query) with a name, start, duration, attributes and the id of its parent span.' },
      { term: 'Trace', def: 'The tree of spans that share one trace id: the whole journey of one request.' },
      { term: 'Waterfall', def: 'The usual picture of a trace: one bar per span on a time axis, so the longest step stands out.' },
      { term: 'Context propagation', def: 'Passing the trace id and parent span id from one process to the next, usually in the W3C traceparent header.' },
      { term: 'Sampling', def: 'Keeping only a share of the traces, because storing all of them costs too much.' },
      { term: 'Head sampling', def: 'Deciding whether to keep a trace when it starts, before you know whether it will be slow or fail.' },
      { term: 'Tail sampling', def: 'Holding all spans of a trace until it completes and deciding then, so errors and slow traces can always be kept.' },
      { term: 'Time series and TSDB', def: 'A time series is one metric with one fixed set of label values, stored as (time, value) points. A time series database (TSDB) stores them.' },
      { term: 'Cardinality', def: 'The number of distinct label-value combinations of a metric. Each one is a separate time series you pay for.' },
      { term: 'Histogram and p99', def: 'A histogram counts requests per latency range (bucket). From it you read percentiles such as p99, the latency that the slowest 1% of requests exceed.' },
      { term: 'Exemplar', def: 'A sample trace id stored next to a histogram bucket, so a latency spike links to one real request.' },
      { term: 'RED, USE, golden signals', def: 'Checklists of what to measure. RED: rate, errors, duration for every service. USE: utilization, saturation, errors for every resource. Golden signals: latency, traffic, errors, saturation.' },
      { term: 'OpenTelemetry (OTel)', def: 'The open, vendor-neutral standard and libraries for producing metrics, logs and traces.' },
      { term: 'Collector', def: 'An OpenTelemetry process that receives telemetry from services, filters and samples it, and forwards it to the stores.' },
      { term: 'OTLP', def: 'The OpenTelemetry Protocol: the standard format for sending metrics, logs and traces over the network.' },
      { term: 'Wide event', def: 'One record with very many fields for each unit of work. Metrics and traces can be worked out from it later.' },
      { term: 'PII', def: 'Personally identifiable information, such as names, emails and card numbers. It must not appear in telemetry.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Detect with metrics</b>: rate, errors and duration (the RED set) for every service; utilization, saturation and errors (the USE set) for every resource such as a processor or a connection pool; the four golden signals at the edge',
      '<b>Locate with traces</b>: every incoming request starts or continues a trace; every outgoing call and queue message passes the trace id on',
      '<b>Explain with structured logs</b>: JSON, fixed field names, and <code>trace_id</code> and <code>span_id</code> on every line',
      '<b>Correlate</b> (join the signals): exemplars link a histogram to traces, the trace id links a trace to its logs, and all three describe the service the same way (<code>service.name</code>, version, environment)',
      '<b>Instrument once</b>: use the OpenTelemetry API and software development kit (SDK), or its agent; the storage products behind the Collector can be swapped',
      '<b>Budget telemetry</b>: sampling, the list of allowed labels and how long each signal is kept are designed, not left to defaults'
    ],
    nonFunctional: [
      'From alert to the guilty span in <b>&lt; 10 min</b> (a target for mean time to recovery (MTTR), the average time to fix an incident; rule of thumb)',
      'Instrumentation overhead <b>&lt; 1–3% CPU</b> and no added latency on the request path (telemetry is sent in the background, in batches; estimate)',
      '<b>100% of error and slow traces</b> kept; a small baseline share of normal traces',
      'Active series per service bounded (e.g. &lt; 10k), enforced by continuous integration (CI), the automated checks on every code change, or in the Collector',
      'Telemetry spend kept to a budgeted share of infrastructure cost (often quoted as 10–30%; rule of thumb, not a survey)',
      'No personally identifiable information (PII) and no secrets in logs, span attributes or baggage (masked at source and again in the Collector)'
    ],
    outOfScope: [
      '<b>Unbounded labels</b>: <code>user_id</code>, <code>order_id</code> or full URLs as metric labels (every distinct value becomes a separate time series)',
      '<b>Log-and-search debugging</b>: free-text lines with no trace id',
      '<b>Sampling only at the head</b> (deciding when the request starts) and then wondering why the failing trace is missing',
      '<b>Three vendors, three agents, three ids</b>: signals that cannot be joined',
      '<b>Dashboards nobody reads</b> instead of alerts on symptoms users feel, such as a service level objective (SLO) being used up too fast'
    ]
  },

  calculator: {
    intro: 'This estimates how much telemetry a system produces and what it costs to keep. Traffic and <b>spans per request</b> (the timed steps recorded for each request) set the trace volume. <b>Share of traces kept</b> is the sampling rate. <b>Log lines per request</b> sets the log volume. <b>Metric time series</b> is the number of distinct label combinations, which is what a metrics store charges for. Look at which of the three bills is largest. Try this: move the share of traces kept from 10% to 100% and watch the trace cost grow tenfold. Then compare it with the log cost, which sampling does not touch.',
    inputs: [
      { id: 'rps', label: 'Requests per second from users', help: 'How many user requests arrive each second. Every request produces spans and log lines, so both volumes grow with it.', min: 10, max: 200000, value: 2000, log: true, unit: 'req/s' },
      { id: 'spans', label: 'Spans per request', help: 'How many timed steps (service calls, database queries) one request produces. More services mean more spans.', min: 1, max: 200, value: 25, log: true },
      { id: 'span', label: 'Average size of one span', help: 'Bytes stored for one span: its name, timings and attributes. More attributes make each span bigger.', min: 200, max: 4000, value: 800, step: 50, unit: 'B' },
      { id: 'samp', label: 'Share of traces kept (sampling)', help: 'The percentage of traces you store. Lower is cheaper, but a trace that was dropped cannot be looked at later.', min: 0.1, max: 100, value: 10, log: true, unit: '%' },
      { id: 'logs', label: 'Log lines per request (500 B each)', help: 'How many log lines all services together write for one request. Each line is assumed to be 500 bytes. Lower is cheaper.', min: 0, max: 100, value: 12, step: 1 },
      { id: 'series', label: 'Metric time series (series per service × services)', help: 'The number of distinct label combinations across all metrics. Each one is stored and billed as its own series. Lower is cheaper.', min: 1000, max: 20000000, value: 400000, log: true, fmt: 'num' }
    ],
    outputs: [
      { label: 'Trace data stored per day', help: 'Bytes of spans kept each day after sampling. Lower is cheaper.', fmt: 'bytes', f: (v) => v.rps * 86400 * v.spans * v.span * v.samp / 100 },
      { label: 'Log data stored per day', help: 'Bytes of log lines written each day. Logs are not sampled here, so this follows traffic directly. Lower is cheaper.', fmt: 'bytes', f: (v) => v.rps * 86400 * v.logs * 500 },
      { label: 'Active metric time series', help: 'The series count you entered. The metrics bill is based on it, not on traffic. Lower is cheaper.', fmt: 'num', f: (v) => v.series },
      { label: 'Monthly cost of traces ($0.30 per GB, example price)', help: 'Trace bytes for 30 days times the example price. It falls in step with the share of traces kept.', f: (v) => '$' + Math.round(v.rps * 86400 * v.spans * v.span * v.samp / 100 / 1e9 * 30 * 0.30).toLocaleString('en-US') },
      { label: 'Monthly cost of logs ($0.50 per GB, example price)', help: 'Log bytes for 30 days times the example price. Often the largest of the three.', f: (v) => '$' + Math.round(v.rps * 86400 * v.logs * 500 / 1e9 * 30 * 0.50).toLocaleString('en-US') },
      { label: 'Monthly cost of metrics ($0.08 per series, example price)', help: 'Series count times the example price for one series. It depends on labels, not on traffic.', f: (v) => '$' + Math.round(v.series * 0.08).toLocaleString('en-US') }
    ],
    note: '<b>How the numbers are worked out.</b> Trace bytes per day = requests per second × 86,400 seconds × spans per request × span size × share kept. Log bytes per day = requests per second × 86,400 × log lines per request × 500 bytes. The prices are <em>illustrative</em>: rough list-price sizes for a hosted product, not any vendor\'s quote. If you run the stores yourself, the cost is mostly storage and people. <b>What to notice:</b> how quickly <b>logs</b> become the largest bill, and that a single label with many distinct values (high cardinality) can multiply the series count by 1000×.'
  },

  api: [
    { m: 'HTTP', p: 'traceparent / tracestate headers', d: 'The W3C Trace Context standard: <code>traceparent: 00-&lt;32 hex trace-id&gt;-&lt;16 hex parent-id&gt;-01</code>. The parent id is the id of the calling span. The last byte holds the <b>sampled</b> flag: whether this trace is being kept. <code>tracestate</code> carries vendor data. The same keys go into Kafka record headers.' },
    { m: 'HTTP', p: 'baggage header', d: 'W3C Baggage: key=value pairs (e.g. <code>tenant=acme</code>) passed on to every downstream service. Never put personal data (PII) or secrets in it: it leaves your own systems with every outgoing call.' },
    { m: 'YAML', p: 'otel-collector.yaml', d: 'The Collector configuration is a set of pipelines. <b>Receivers</b> take data in (otlp, prometheus, filelog) → <b>processors</b> change it (memory_limiter, batch, attributes/redaction, tail_sampling) → <b>exporters</b> send it on (otlp to Tempo/Jaeger/vendor, prometheusremotewrite, Loki).' },
    { m: 'POLICY', p: 'Telemetry conventions', d: 'OpenTelemetry semantic conventions are agreed attribute names (<code>http.request.method</code>, <code>db.system.name</code>…). The policy adds required resource attributes, log field names, allowed metric labels, PII rules, the sampling policy and how long each signal is kept.' },
    { m: 'DOC', p: 'Service instrumentation checklist', d: 'RED metrics with histogram buckets that match the SLO threshold, spans for incoming and outgoing calls, context passed across queues and threads, JSON logs with trace ids, exemplars on, dashboards and links to runbooks (the written steps for handling an alert). Part of the production-readiness review.' },
    { m: 'SLO', p: 'Telemetry budget', d: 'For each team: GB/day of logs and traces, a cap on active series, a cost owner. Alert when a deploy doubles the series count or the log volume.' }
  ],

  dataModel: [
    { name: 'span', store: 'Trace store (Tempo / Jaeger / vendor)', fields: [['trace_id', '16 bytes', 'pk'], ['span_id', '8 bytes', 'pk'], ['parent_span_id', '8 bytes', 'fk'], ['name', 'text'], ['kind', 'SERVER | CLIENT | PRODUCER | CONSUMER'], ['start, end', 'unix nanos'], ['status', 'UNSET | OK | ERROR'], ['attributes', 'map'], ['resource', 'service.name, version…']], note: 'A trace is just all spans with the same trace_id; the tree is rebuilt from parent ids.' },
    { name: 'log_record', store: 'Log store (Loki / Elasticsearch / ClickHouse)', fields: [['timestamp', 'timestamptz'], ['severity', 'DEBUG … FATAL'], ['body', 'text'], ['trace_id', 'hex', 'idx'], ['span_id', 'hex'], ['service.name', 'label', 'idx'], ['attributes', 'JSON']], note: 'Index the few fields you filter on; keep the rest in compressed chunks.' },
    { name: 'metric_series', store: 'TSDB (Prometheus / Mimir)', fields: [['name', 'http_server_requests_seconds', 'pk'], ['labels', 'service, route, method, status', 'pk'], ['bucket le', 'histogram'], ['exemplar', 'trace_id + value'], ['samples', '(ts, value)[]']], note: 'One series per unique label set: labels must be bounded. Exemplars carry the high-cardinality id instead.' },
    { name: 'wide_event', store: 'Columnar event store (Honeycomb-style)', fields: [['timestamp', 'timestamptz'], ['trace_id, span_id', 'hex', 'idx'], ['duration_ms', 'float'], ['user_id, tenant, build_id …', 'any cardinality'], ['200+ more columns', 'sparse']], note: 'The "observability 2.0" model: one rich event per unit of work; metrics are derived at query time.' }
  ],

  architecture: {
    title: 'Instrumented services → OpenTelemetry Collector → three stores, joined by trace id',
    nodes: [
      { id: 'user', label: 'Client', sub: 'browser / app', kind: 'client', wide: [90, 0], tall: [70, 0], tip: 'Real-user monitoring can start the trace in the browser and send traceparent.' },
      { id: 'gw', label: 'API gateway', sub: 'starts trace', kind: 'edge', wide: [290, 0], tall: [210, 0], tip: 'Creates the root span if no valid traceparent arrives, and makes the head sampling decision.' },
      { id: 'ord', label: 'Orders svc', sub: 'OTel Java agent', kind: 'service', wide: [490, 0], tall: [350, 0], tip: 'Automatic instrumentation wraps the HTTP server and client, database calls made through Java Database Connectivity (JDBC), and Kafka clients, with no code change.' },
      { id: 'kafka', label: 'Kafka', sub: 'traceparent header', kind: 'queue', wide: [690, 0], tall: [350, 105], tip: 'Context rides in record headers; the consumer span links to the producer span.' },
      { id: 'pay', label: 'Payments svc', sub: 'manual spans', kind: 'service', wide: [890, 0], tall: [210, 105], tip: 'Business spans and attributes added by hand on top of the agent.' },
      { id: 'db', label: 'Postgres', sub: 'db.query span', kind: 'store', wide: [490, 105], tall: [70, 105], tip: 'The client span measures the query as the service sees it. Waiting for a pooled connection is not in it: that shows as a gap before the span.' },
      { id: 'col', label: 'OTel Collector', sub: 'batch · redact · tail', kind: 'compute', wide: [690, 105], tall: [210, 210], tip: 'Receives telemetry over the OpenTelemetry Protocol (OTLP), removes personal data, holds whole traces in memory and decides what to keep.' },
      { id: 'tsdb', label: 'Metrics TSDB', sub: 'RED + exemplars', kind: 'store', wide: [490, 210], tall: [70, 315], tip: 'A time series database (TSDB) such as Prometheus or Mimir; its histograms carry exemplar trace ids.' },
      { id: 'logs', label: 'Log store', sub: 'JSON + trace_id', kind: 'store', wide: [690, 210], tall: [210, 315], tip: 'Loki, Elasticsearch or ClickHouse; filter by trace_id.' },
      { id: 'traces', label: 'Trace store', sub: 'Tempo / Jaeger', kind: 'store', wide: [890, 210], tall: [350, 315], tip: 'Looks up all spans of a trace by id.' },
      { id: 'ui', label: 'Grafana / UI', sub: 'jump between signals', kind: 'client', wide: [690, 315], tall: [210, 420], tip: 'Metric → exemplar → trace → logs, all by trace id.' },
      { id: 'oncall', label: 'On-call', sub: 'debugging', kind: 'person', wide: [490, 315], tall: [70, 420], tip: 'Starts from an alert that the service level objective (SLO) is being used up, ends at a span.' }
    ],
    edges: [
      { from: 'user', to: 'gw' },
      { from: 'gw', to: 'ord', label: 'traceparent' },
      { from: 'ord', to: 'kafka' },
      { from: 'kafka', to: 'pay' },
      { from: 'ord', to: 'db' },
      { from: 'ord', to: 'col', dashed: true },
      { from: 'pay', to: 'col', dashed: true },
      { from: 'gw', to: 'col', dashed: true, bend: 0.25 },
      { from: 'col', to: 'tsdb' },
      { from: 'col', to: 'logs' },
      { from: 'col', to: 'traces' },
      { from: 'tsdb', to: 'ui' },
      { from: 'logs', to: 'ui' },
      { from: 'traces', to: 'ui' },
      { from: 'ui', to: 'oncall', bidi: true }
    ]
  },

  scenarios: [
    {
      id: 'propagate', title: 'How one trace id travels with a request', tone: 'info',
      steps: [
        { text: 'A user request reaches the gateway with no <code>traceparent</code> header. The gateway creates the first span, called the <b>root span</b>, with a new 16-byte trace id, and marks the trace as "sampled" (to be kept).', flow: ['user>gw'], badges: { gw: 'trace 4bf9…' } },
        { text: 'The gateway calls Orders and adds the header <code>traceparent: 00-4bf9…-00f0…-01</code>: the trace id, the id of the calling span, and the sampled flag. The OpenTelemetry (OTel) agent inside Orders reads it and creates a <b>child span</b> of kind <code>SERVER</code> (an incoming call). Both spans now share one trace id.', status: 'correct', flow: ['gw>ord'], badges: { ord: 'child span' } },
        { text: 'Orders queries Postgres, which is recorded as a <code>CLIENT</code> span (an outgoing call), and publishes a message to Kafka. The agent writes <code>traceparent</code> into the <b>record headers</b> of the message, so the id survives the queue.', status: 'correct', flow: [['ord>db', 'ord>kafka']], badges: { kafka: 'header' } },
        { text: 'Payments reads the message, continues the same trace with a <code>CONSUMER</code> span, and writes its JSON log lines with the same <code>trace_id</code>.', status: 'correct', flow: ['kafka>pay'], badges: { pay: 'same trace_id' } },
        { text: 'All services send their spans, logs and metrics to the Collector over the OpenTelemetry Protocol (<b>OTLP</b>). The Collector passes them on to three stores.', status: 'correct', flow: [['gw>col', 'ord>col', 'pay>col'], ['col>tsdb', 'col>logs', 'col>traces']], ok: ['col'], tone: 'ok' },
        { text: '<b>This is the correct setup:</b> one id on every span and every log line, across HTTP calls and the queue. <b>Choose it</b> whenever a request crosses more than a handful of services. For a single application with one database, good metrics and structured logs are enough.', status: 'choose', nodes: ['gw', 'ord', 'pay'], ok: ['gw', 'ord', 'pay'], badges: { pay: ['one trace', 'ok'] } }
      ]
    },
    {
      id: 'debug', title: 'Incident: from the alert to the cause in four steps', tone: 'err',
      steps: [
        { text: 'An alert fires because the service level objective (SLO) is being used up fast: checkout p99 is 2.4 s. The latency <b>histogram</b> (a metric that counts requests per latency range, or bucket) in the metrics store shows the bad bucket. The metric tells you <b>that</b> it is slow, not why.', status: 'problem', flow: ['tsdb>ui', 'ui>oncall'], err: ['oncall'], badges: { tsdb: ['p99 2.4 s', 'err'] }, tone: 'err' },
        { text: 'The bucket carries an <b>exemplar</b>: the trace id of one real request that landed in it. One click opens that trace.', status: 'correct', flow: ['traces>ui'], badges: { traces: 'exemplar' } },
        { text: 'The waterfall shows a gap of 1.8 s inside the Orders span, just before the Postgres span starts. The Postgres span itself and every other span are fast. The trace tells you <b>where</b>.', status: 'problem', nodes: ['ord', 'db'], err: ['ord'], badges: { ord: ['1.8 s gap', 'err'] } },
        { text: 'Filter the logs by that <code>trace_id</code>. One line reads "connection pool exhausted, waited 1.8 s". Orders was waiting for a free database connection; the query itself was fast. The log tells you <b>why</b>: the pool size after a deploy, not the query.', flow: ['logs>ui'], badges: { logs: ['pool wait', 'warn'] } },
        { text: 'Roll back and raise the pool limit. Then add a metric for <b>time spent waiting for a connection</b> (the saturation part of USE), so an alert catches it directly next time.', status: 'fix', flow: ['ui>oncall'], ok: ['db', 'oncall'], tone: 'ok' },
        { text: '<b>This chain is the right way to debug:</b> a metric to detect, an exemplar to pick one request, a trace to locate, logs to explain. It only works when exemplars are switched on and every log line carries the trace id. Without those links you are back to searching logs by timestamp.', status: 'choose', nodes: ['tsdb', 'traces', 'logs'], ok: ['tsdb', 'traces', 'logs'] }
      ]
    },
    {
      id: 'sampling', title: 'Sampling: deciding at the start loses the failures', tone: 'warn',
      steps: [
        { text: 'Storing every trace costs too much, so the gateway keeps <b>10%</b>, chosen by trace id when the request starts. This is <b>head sampling</b>. The decision travels downstream in the sampled flag, so a trace is either complete or absent, never half.', status: 'tradeoff', flow: ['user>gw', 'gw>ord'], badges: { gw: '10% head' } },
        { text: 'One request in 1,000 fails in Payments. The 10% decision was made before anyone knew it would fail, so 90% of those failing traces were <b>dropped before they failed</b>. <b>This is the problem:</b> the traces you need most are the ones you threw away.', status: 'wrong', flow: ['ord>kafka', 'kafka>pay'], err: ['pay'], badges: { pay: ['error, not kept', 'err'] }, tone: 'err' },
        { text: 'Switch to <b>tail sampling</b>: services send 100% of spans to the Collector. It holds each trace in memory for a short time (<code>decision_wait</code>, e.g. 10–30 s) until the request has finished, and then applies its rules.', status: 'fix', flow: [['gw>col', 'ord>col', 'pay>col']], labels: { col: { label: 'OTel Collector', sub: 'tail_sampling' } } },
        { text: 'The rules: keep <b>all errors</b>, keep every trace with <b>latency &gt; 500 ms</b>, keep <b>5% of the rest</b>. Storage stays near 10%, but every failure is kept.', status: 'fix', flow: ['col>traces'], ok: ['traces'], badges: { traces: ['all errors kept', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose tail sampling</b> for production systems where rare errors matter. It costs Collector memory, and all spans of one trace must reach the same Collector. <b>Choose head sampling</b> when traffic is very high and healthy and cost comes first. <b>Keep 100%</b> only at low traffic or in a test environment.', status: 'choose', nodes: ['col', 'traces'], badges: { col: ['decide at the end', 'info'] } }
      ]
    },
    {
      id: 'cardinality', title: 'At scale: one label multiplies the metrics bill', tone: 'err',
      steps: [
        { text: 'A developer adds <code>user_id</code> as a label on the metric <code>http_server_requests</code> to debug one customer. A metrics store keeps one time series for every distinct combination of label values. The number of combinations is the <b>cardinality</b>.', status: 'wrong', nodes: ['ord'], warn: ['ord'], badges: { ord: ['+user_id label', 'warn'] } },
        { text: '20 routes × 5 statuses × 30 buckets × 2 million users = <b>6 billion possible series</b>. Active series jump 100× within an hour. The metrics store runs out of memory, or the bill grows 100×.', status: 'problem', flow: ['ord>col', 'col>tsdb'], err: ['tsdb'], badges: { tsdb: ['no memory / bill ×100', 'err'] }, tone: 'err' },
        { text: 'Fix: drop the label in the Collector (the attributes processor). To stop it happening again, enforce a <b>list of allowed labels</b> and a cap on series for each service.', status: 'fix', nodes: ['col'], ok: ['col'], badges: { col: 'drop user_id' } },
        { text: 'Keep the detail for each user where it is cheap: as an <b>attribute on the span</b> or in a wide event, and as an exemplar trace id on the metric.', status: 'fix', flow: ['col>traces'], ok: ['tsdb', 'traces'], tone: 'ok' },
        { text: '<b>The rule:</b> a metric label may only hold values from a small fixed set, such as route, method and status. <b>Never</b> put user ids, order ids or raw URLs in a label. Anything with millions of possible values belongs on a span or a log line.', status: 'choose', nodes: ['tsdb', 'traces'], badges: { tsdb: ['small label sets only', 'info'] } }
      ]
    },
    {
      id: 'async', title: 'Queue hop: the trace id gets lost in Kafka', tone: 'warn',
      steps: [
        { text: 'Orders publishes an event with a home-made Kafka producer that does not copy headers. The <code>traceparent</code> is never written, so the trace <b>ends at the topic</b>.', status: 'wrong', flow: ['ord>kafka'], warn: ['kafka'], badges: { kafka: ['no traceparent', 'warn'] }, tone: 'warn' },
        { text: 'Payments finds no trace id and starts a new, unrelated trace. A payment failure can no longer be tied to the order that caused it.', status: 'problem', flow: ['kafka>pay'], err: ['pay'], badges: { pay: ['orphan trace', 'err'] } },
        { text: 'Fix: use the OTel propagator to write the context into the record headers. On the consuming side, read it and start a <code>CONSUMER</code> span with a <b>link</b> to the sender (a batch of messages can have many parents, so links are used instead of one parent).', status: 'fix', flow: ['ord>kafka', 'kafka>pay'], ok: ['kafka', 'pay'], badges: { kafka: ['traceparent', 'ok'] }, tone: 'ok' },
        { text: '<b>Result: one trace again</b>, from the order to the payment. Check every hop that is not a plain HTTP call. Queues, thread pools and background jobs are where the id is most often dropped.', status: 'correct', nodes: ['kafka', 'pay'], ok: ['kafka', 'pay'] }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Each signal has one job, so you use all three and join them by trace id: <b>metrics detect, traces locate, logs explain</b>. The choices are about how much of each to keep.', status: 'choose', nodes: ['tsdb', 'traces', 'logs'], badges: { ui: ['joined by trace id', 'info'] } },
        { text: '<b>Metrics</b>: choose them for alerts and long-term trends. They are cheap because they do not store single requests. Keep labels to small fixed sets, and switch exemplars on.', status: 'correct', nodes: ['tsdb'], ok: ['tsdb'], badges: { tsdb: ['detect', 'ok'] }, tone: 'ok' },
        { text: '<b>Traces</b>: choose them once a request crosses more than a handful of services or a queue. Use <b>tail sampling</b> (all errors, all slow traces, about 5% of the rest) in production. Use head sampling when cost comes first and traffic is healthy. Keep 100% only at low traffic.', status: 'correct', nodes: ['col', 'traces'], ok: ['col', 'traces'], badges: { traces: ['locate', 'ok'] }, tone: 'ok' },
        { text: '<b>Logs</b>: choose structured JSON with the trace id on every line. Free text is acceptable only for one small application that its author debugs.', status: 'correct', nodes: ['logs'], ok: ['logs'], badges: { logs: ['explain', 'ok'] }, tone: 'ok' },
        { text: '<b>Instrumentation</b>: start with the OTel automatic agent, which records HTTP, database and Kafka calls from day one. Then add a few hand-written spans for business steps.', status: 'correct', nodes: ['ord', 'pay'], ok: ['ord', 'pay'] },
        { text: '<b>Never</b>: user ids as metric labels; head sampling alone when you must debug rare errors; log lines without a trace id; personal data in any signal.', status: 'wrong', nodes: ['tsdb', 'logs'], err: ['tsdb'], badges: { tsdb: ['no user_id labels', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are setting up telemetry for a system of services like the one in the diagram. Pick one option in each row, then read the meters and the verdict below them. A green bar is good and a red bar is bad. The meter values are <em>illustrative</em>: they follow the reasoning in the notes, not a benchmark.',
    diagram: null,
    meterHelp: {
      'Debuggability': 'How likely it is that you can explain any one bad request from the telemetry you stored. Higher is better.',
      'Telemetry cost': 'Cost of storing and processing the telemetry, compared with a baseline setup (1×). Lower is better.',
      'Cardinality risk': 'How many metric time series exist. Each one is billed and held in memory, so fewer is better.',
      'Runtime overhead': 'Extra processor (CPU) time the services spend producing telemetry. Lower is better.',
      'Errors with a trace': 'Share of failed requests whose trace was stored, so you can look at it afterwards. Higher is better.',
      'Time to fix a typical incident (MTTR)': 'Mean time to recovery (MTTR): the average time from alert to fix. Lower is better.'
    },
    controls: [
      { id: 'samp', label: 'Which traces to keep (sampling)', hint: 'Storing every trace is costly, so you choose how many to keep and when to decide.', type: 'seg', value: 'tail', options: [
        { v: 'h100', l: 'Keep 100%', hint: 'Store every trace. Nothing is missing, but storage grows in step with traffic.' },
        { v: 'h10', l: '10%, decided at the start (head)', hint: '<b>Head sampling.</b> Keep a random 10%, chosen when the request starts. Cheap and simple, but 90% of failing requests leave no trace.' },
        { v: 'tail', l: 'Errors + slow + 5%, decided at the end (tail)', hint: '<b>Tail sampling.</b> The Collector waits until the request has finished, then keeps every error, every slow trace and 5% of the rest. It costs Collector memory.' }] },
      { id: 'log', label: 'Log format', hint: 'How each service writes its log lines.', type: 'seg', value: 'json', options: [
        { v: 'text', l: 'Free text', hint: 'Plain sentences. Easy to write, but you cannot filter by field or join a line to a trace.' },
        { v: 'json', l: 'Structured JSON + trace_id', hint: 'Each line is a record with named fields, including the trace id. You can jump from a span to its log lines.' }] },
      { id: 'labels', label: 'Metric labels', hint: 'Labels split one metric into many time series. The number of distinct label values is the cardinality.', type: 'seg', value: 'low', options: [
        { v: 'low', l: 'Few values (route, status)', hint: '<b>Low cardinality.</b> Labels with a small fixed set of values. The series count stays small and cheap.' },
        { v: 'high', l: 'Many values (+ user_id)', hint: '<b>High cardinality.</b> One series for every user. You can graph one customer, but the series count is multiplied by the number of users.' }] },
      { id: 'inst', label: 'How spans are created (instrumentation)', hint: 'Instrumentation is the code that produces the telemetry.', type: 'seg', value: 'agent', options: [
        { v: 'manual', l: 'Hand-written spans only', hint: 'Developers add each span in code. Low overhead, but database, HTTP and Kafka calls are missed unless someone remembers them.' },
        { v: 'agent', l: 'OTel automatic agent (+ hand-written)', hint: 'An agent attached to the service records HTTP, database and Kafka calls with no code change; you add business spans by hand. Slightly more overhead.' }] }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const keep = { h100: 1, h10: 0.1, tail: 0.14 }[s.samp];
      const errKept = { h100: 1, h10: 0.1, tail: 1 }[s.samp];
      let debug = 0.25 + 0.35 * errKept + (s.log === 'json' ? 0.25 : 0) + (s.inst === 'agent' ? 0.15 : 0.05);
      if (s.labels === 'high') debug += 0.05;
      debug = clamp(debug);
      let cost = 1 * keep * 0.5 + (s.log === 'json' ? 0.25 : 0.3) + (s.labels === 'high' ? 1.2 : 0.1);
      if (s.samp === 'tail') cost += 0.08;
      const series = s.labels === 'high' ? '≈ 2–6 M active series' : '≈ 20–60 k active series';
      let over = (s.inst === 'agent' ? 1.5 : 0.8) + (s.samp === 'h100' ? 1.2 : s.samp === 'tail' ? 0.8 : 0.2);
      let mttr = 15 + (1 - errKept) * 50 + (s.log === 'text' ? 40 : 0) + (s.inst === 'manual' ? 25 : 0);
      const metrics = [
        { k: 'Debuggability', v: debug > 0.85 ? 'high: any bad request explainable' : debug > 0.6 ? 'medium: gaps in the story' : 'low: guesswork', s: debug },
        { k: 'Telemetry cost', v: '≈ ' + cost.toFixed(2) + '× baseline', s: clamp(1 - (cost - 0.4) / 1.6), hint: 'illustrative' },
        { k: 'Cardinality risk', v: series, s: s.labels === 'high' ? 0.1 : 0.9 },
        { k: 'Runtime overhead', v: '≈ ' + over.toFixed(1) + '% CPU', s: clamp(1 - over / 6), hint: 'estimate' },
        { k: 'Errors with a trace', v: Math.round(errKept * 100) + '%', s: errKept },
        { k: 'Time to fix a typical incident (MTTR)', v: '≈ ' + Math.round(mttr) + ' min', s: clamp(1 - (mttr - 15) / 120), hint: 'illustrative' }
      ];
      const notes = [];
      if (s.samp === 'h100') notes.push('Keeping 100% is fine at low traffic. Storage grows in step with requests, and most of what you keep is identical healthy traces.');
      if (s.samp === 'h10') notes.push('Head sampling decides before the outcome is known, so <b>90% of failing traces are gone</b>. It is cheap, needs no memory, and its decision travels downstream in the <code>sampled</code> flag.');
      if (s.samp === 'tail') notes.push('Tail sampling needs <b>all spans of one trace on the same Collector</b> (route by trace id with the load-balancing exporter) and enough memory to hold <code>decision_wait</code> seconds of traffic.');
      if (s.log === 'text') notes.push('Free-text logs cannot be filtered by field or joined to traces. You pay to index text and then search it by hand.');
      if (s.labels === 'high') notes.push('<code>user_id</code> as a metric label multiplies the series count by the number of users. Put it on spans or wide events and use <b>exemplars</b> to link a metric to a trace instead.');
      if (s.inst === 'manual') notes.push('Hand-written spans alone miss the database, HTTP client and Kafka calls, where most latency hides. Start with the agent and add business spans by hand.');
      const fixes = [];
      if (s.samp === 'h10') fixes.push('switch to tail sampling so that failures keep their trace');
      if (s.log === 'text') fixes.push('switch to JSON logs with a trace id');
      if (s.inst === 'manual') fixes.push('add the automatic agent');
      let verdict;
      if (s.labels === 'high') verdict = '❌ <b>Bad for any system with many users.</b> A user id on a metric label creates one series for every user, so the memory and the bill of the metrics store grow with your user count (a cardinality explosion). <b>To fix it:</b> choose labels with few values and put the user id on spans.';
      else if (s.samp === 'h10' && s.log === 'text') verdict = '⚠ <b>Cheap but blind: bad for debugging rare failures.</b> Most failures have no trace, and free-text logs cannot be joined to anything. <b>To fix it:</b> switch to tail sampling and to JSON logs with a trace id.';
      else if (s.samp === 'tail' && s.log === 'json' && s.inst === 'agent') verdict = '✅ <b>Good default for production services.</b> The automatic agent records every call, JSON logs carry the trace id, metric labels stay small, and tail sampling keeps every error and slow trace. The cost: Collector memory and a short delay before a trace is stored.';
      else if (s.samp === 'h100') verdict = '👍 <b>Complete but costly.</b> Good for low traffic or a test environment. <b>Bad at scale</b>, because storage grows with every request. <b>To fix it there:</b> move to tail sampling.';
      else verdict = '👍 <b>Workable for a small system, but one signal is weaker than it needs to be.</b> <b>To fix it:</b> ' + fixes.join('; ') + '.';
      return {
        metrics, verdict, notes,
        labels: {
          col: { label: 'OTel Collector', sub: s.samp === 'tail' ? 'tail: err+slow+5%' : s.samp === 'h10' ? 'pass-through (10%)' : 'pass-through (100%)' },
          ord: { label: 'Orders svc', sub: s.inst === 'agent' ? 'OTel Java agent' : 'manual spans only' },
          logs: { label: 'Log store', sub: s.log === 'json' ? 'JSON + trace_id' : 'free text' },
          tsdb: { label: 'Metrics TSDB', sub: s.labels === 'high' ? '+ user_id label' : 'RED + exemplars' }
        },
        err: s.labels === 'high' ? ['tsdb'] : [],
        warn: (s.log === 'text' ? ['logs'] : []).concat(s.samp === 'h10' ? ['traces'] : []),
        ok: s.samp === 'tail' ? ['col'] : [],
        badges: { traces: [Math.round(errKept * 100) + '% of errors', errKept === 1 ? 'ok' : 'err'] },
        flow: ['user>gw', 'gw>ord', ['ord>db', 'ord>kafka'], 'kafka>pay', ['ord>col', 'pay>col'], ['col>tsdb', 'col>logs', 'col>traces'], 'traces>ui']
      };
    }
  },

  widget: {
    title: 'Trace waterfall: head vs tail sampling',
    caption: 'Each dot is one checkout request that passes through <b>gateway → orders → inventory (and its database) → payments</b>. Red dots failed (about 4%), amber dots were slow (over 500 ms, about 6%), blue dots were normal. A <b>solid</b> dot means its trace was stored; a hollow dot means the trace was thrown away. Try this order: press <b>Run 200 requests</b> with <b>Tail</b> selected and read "errors kept" and "slow kept". Then switch to <b>Head</b> (10% chosen by trace id before the outcome is known): most red and amber dots turn hollow, and that is the problem with head sampling. Tap a solid dot to see its waterfall, one bar for each span, then tap a span to see only the log lines that share its <code>trace_id</code>. Last, tap a red dot on the latency histogram. It is an <b>exemplar</b>: a link from a metric to one real trace. Under head sampling it often points to a trace that was never stored.'
  },

  realWorld: {
    intro: 'From Google\'s internal tracer to an open standard, and a live debate about whether "three pillars" is the right model at all.',
    timeline: [
      { when: '1960', who: 'R. E. Kálmán', title: 'Observability in control theory', text: 'Kálmán defined a system as <b>observable</b> if its internal state can be inferred from its external outputs. Software borrowed the word: can you explain the inside of a service from its telemetry alone, without shipping new code?', src: 11 },
      { when: '2010', who: 'Google (Dapper)', title: 'Dapper paper', text: 'Sigelman et al. describe Google\'s production tracer: spans and trees, <b>low overhead through sampling</b>, and instrumentation in a <b>small number of common libraries</b> so applications get tracing transparently. Its first production version sampled 1 in 1024 traces.', src: 0 },
      { when: '2016', who: 'Google (SRE book)', title: 'The four golden signals', text: '"If you can only measure four metrics of your user-facing system, focus on these four": <b>latency, traffic, errors and saturation</b>. Alert on symptoms users see, not on causes.', src: 1 },
      { when: '2012 / 2018', who: 'Brendan Gregg · Tom Wilkie', title: 'USE and RED methods', text: 'Gregg\'s <b>USE</b>: for every resource, check utilization, saturation and errors. Wilkie\'s <b>RED</b> (Weaveworks, later Grafana): for every service, rate, errors, duration. RED is about your users, USE about your machines.', src: 2 },
      { when: '2019', who: 'CNCF', title: 'OpenTracing + OpenCensus = OpenTelemetry', text: 'The two competing projects merged in May 2019 into OpenTelemetry, a CNCF sandbox project with one API, SDKs and a Collector for traces, metrics and logs. It became incubating in 2021; OpenCensus repos were archived in 2023.', src: 3 },
      { when: '2020 / 2021', who: 'W3C', title: 'Trace Context becomes a Recommendation', text: 'The <code>traceparent</code> and <code>tracestate</code> headers became a W3C Recommendation in February 2020 (editorial update November 2021), so any vendor can continue another vendor\'s trace.', src: 5 },
      { when: '2024', who: 'OpenTelemetry', title: 'Profiles: a fourth signal', text: 'OpenTelemetry announced support for <b>profiling</b> in March 2024, and Elastic donated its continuous profiling agent. Profiles link CPU and memory hot spots to the spans that caused them.', src: 7 },
      { when: '2024', who: 'Honeycomb (Charity Majors)', title: '"Observability 2.0": against the pillars', text: 'Majors argues that the one key difference is the storage model: observability 1.0 keeps metrics, logs and traces in <b>separate stores</b>; 2.0 keeps <b>one source of truth of wide, structured events</b> from which the others can be derived, with high cardinality as a feature.', src: 9 }
    ],
    lessons: [
      'Pillars are a <b>data model</b>, not a goal: the value is in the joins (exemplars, trace ids in logs).',
      'Instrument at the <b>library and framework layer</b> (Dapper\'s lesson, OTel agents), not in every handler.',
      'Decide sampling <b>after</b> the outcome when you can afford the buffering: errors and slow requests are the traces you need.',
      'Keep metric labels bounded; put high-cardinality context on spans or wide events.',
      'Standardise on OpenTelemetry and W3C headers so backends stay a procurement choice.'
    ],
    sources: [
      { title: 'Dapper, a Large-Scale Distributed Systems Tracing Infrastructure', url: 'https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/', pub: 'Google Technical Report (2010)' },
      { title: 'Chapter 6 - Monitoring Distributed Systems', url: 'https://sre.google/sre-book/monitoring-distributed-systems/', pub: 'Google, Site Reliability Engineering (2016)' },
      { title: 'The RED Method: How to Instrument Your Services', url: 'https://grafana.com/blog/2018/08/02/the-red-method-how-to-instrument-your-services/', pub: 'Grafana Labs (2018)' },
      { title: 'A brief history of OpenTelemetry (so far)', url: 'https://www.cncf.io/blog/2019/05/21/a-brief-history-of-opentelemetry-so-far/', pub: 'CNCF blog (2019)' },
      { title: 'OpenTelemetry: the merger of OpenCensus and OpenTracing', url: 'https://opensource.googleblog.com/2019/05/opentelemetry-merger-of-opencensus-and.html', pub: 'Google Open Source blog (2019)' },
      { title: 'Trace Context (W3C Recommendation)', url: 'https://www.w3.org/TR/trace-context/', pub: 'W3C' },
      { title: 'Sunsetting OpenCensus', url: 'https://opentelemetry.io/blog/2023/sunsetting-opencensus/', pub: 'OpenTelemetry blog (2023)' },
      { title: 'OpenTelemetry announces support for profiling', url: 'https://opentelemetry.io/blog/2024/profiling/', pub: 'OpenTelemetry blog (2024)' },
      { title: 'Elastic contributes its continuous profiling agent to OpenTelemetry', url: 'https://opentelemetry.io/blog/2024/elastic-contributes-continuous-profiling-agent/', pub: 'OpenTelemetry blog (2024)' },
      { title: 'There Is Only One Key Difference Between Observability 1.0 and 2.0', url: 'https://charity.wtf/p/there-is-only-one-key-difference-between-observability-1-0-and-2-0', pub: 'Charity Majors (Honeycomb blog, 2024)' },
      { title: 'Tracing: tail sampling processor', url: 'https://pkg.go.dev/github.com/open-telemetry/opentelemetry-collector-contrib/processor/tailsamplingprocessor', pub: 'OpenTelemetry Collector Contrib' },
      { title: 'Systems Performance methodology (USE method)', url: 'https://brendangregg.com/Slides/ACMApplicative2016_SystemMethodology.pdf', pub: 'Brendan Gregg, ACM Applicative (2016)' },
      { title: 'Spring Boot reference: Tracing', url: 'https://docs.spring.io/spring-boot/3.4.0/reference/actuator/tracing.html', pub: 'Spring Boot 3.4 docs' },
      { title: 'Controllability and observability (cites Kalman, IFAC Moscow 1960)', url: 'https://ncatlab.org/nlab/show/reachability', pub: 'nLab' }
    ]
  },

  tradeoffs: {
    headers: ['Choice', 'Gain', 'Cost', 'Pick when'],
    rows: [
      ['<b>Head sampling</b> (a random share, decided when the request starts)', 'Needs no memory, cheap, and every service agrees through the sampled flag', 'Misses most rare errors and slow requests', 'Very high volume, healthy traffic, cost comes first'],
      ['<b>Tail sampling</b> (the Collector decides after the request finishes)', 'Keeps 100% of errors and slow traces at about 10% of the storage', 'Memory to hold traces, routing by trace id so a whole trace reaches one Collector, a delay before the decision', 'Default for production systems built from many services'],
      ['<b>Three pillars</b> (a time series database (TSDB) for metrics, a log store and a trace store)', 'Mature, cheap metrics, many tools, supported directly by OpenTelemetry (OTel)', 'Three data models; they join only through ids and exemplars', 'Most organisations today'],
      ['<b>Wide events</b> ("observability 2.0")', 'Filter by any field with any number of distinct values; metrics are worked out at query time', 'Needs a column-oriented store, cost grows with event volume, tools are newer', 'Debugging by fields with many values, such as user or build; product and operations questions'],
      ['<b>Automatic instrumentation agent</b>', 'Coverage on day one: HTTP calls, database calls through Java Database Connectivity (JDBC), Kafka, and gRPC remote calls', 'Some overhead, noisy spans, tied to library versions', 'Java, .NET and Python services; then add business spans by hand'],
      ['<b>Vendor software development kit (SDK)</b> instead of OTel', 'Deep vendor features out of the box', 'Lock-in: you must instrument again to switch vendor', 'Rarely; prefer OTel plus the exporter of the vendor']
    ]
  },

  failures: [
    { f: '<b>Cardinality explosion</b>: user_id, request_id or raw URLs used as metric labels create millions of time series', detect: 'The count of active series per job jumps after a deploy. The memory or the bill of the time series database (TSDB) spikes.', fix: 'Keep a list of allowed labels. Drop other attributes in the Collector. Set series limits for each tenant. Put the detail in exemplars and span attributes instead.' },
    { f: '<b>Broken context</b>: the trace id is lost on a hop that is not a plain call (Kafka, thread pools, <code>@Async</code> methods)', detect: 'Consumer services show root spans with no parent. Traces end at the producer.', fix: 'Write and read the context in message headers with the propagator. Use executors that carry the context to other threads. Use span links for batches.' },
    { f: '<b>Head sampling drops the incident</b>', detect: 'The error-rate metric is up but no error traces exist', fix: 'Tail sampling with rules for errors and latency, or a second pass that always keeps traces with an error' },
    { f: '<b>Personally identifiable information (PII) in telemetry</b>: emails in logs, card numbers in span attributes, user data in baggage', detect: 'Scanners on log streams. Regular audits of span attributes.', fix: 'Mask at source. Add a redaction processor in the Collector. Never put PII in baggage.' },
    { f: '<b>Log volume runaway</b>: the most detailed level (DEBUG) left on, or logging inside tight loops', detect: 'An alert on GB per day for each service. A log bill shown to each team.', fix: 'Use the INFO level by default. Allow levels to be changed while running. Sample repeated lines. Keep debug logs only for a short time.' },
    { f: '<b>Telemetry hurting production</b>: telemetry sent inside the request (synchronous export), or queues with no size limit', detect: 'Latency rises when the telemetry backend is slow. The exporter runs out of memory.', fix: 'A batch span processor with a bounded queue that drops on overflow, and <code>memory_limiter</code> in the Collector' },
    { f: '<b>Clock skew</b> (server clocks that disagree) making child spans start before their parents', detect: 'Negative gaps in waterfalls', fix: 'Synchronise clocks with the Network Time Protocol (NTP) or chrony. Trust durations measured inside one process, not timestamps compared across hosts.' }
  ],

  interview: [
    { q: 'What is the difference between monitoring and observability?', a: '<b>Monitoring</b> answers questions you knew to ask in advance: dashboards and alerts on known failure modes. <b>Observability</b> (from Kálmán\'s 1960 control theory: inferring internal state from outputs) is the ability to ask <b>new</b> questions of production without shipping new code. In practice you need both. Monitoring tells you <i>that</i> something is wrong, for example the service level objective (SLO) being used up too fast. Observability lets you find <i>why</i>. A common misreading is that buying a tracing tool makes you observable; it depends on what context you emit.', lvl: 'core' },
    { q: 'Explain the three pillars and what each is best at.', a: '<b>Metrics</b>: aggregated numbers (counters, gauges, histograms), cheap to store and query over long ranges, ideal for alerting and trends, poor at individual requests. <b>Logs</b>: discrete events with detail, ideal for explaining what code did, expensive at volume. <b>Traces</b>: the causal tree of spans for one request across services, ideal for locating latency and errors. Join them with a shared <code>trace_id</code> and exemplars. Profiles are increasingly called the fourth signal.', fu: 'What would you instrument first in a new service?', lvl: 'core' },
    { q: 'RED, USE and the four golden signals: when do you use which?', a: '<b>RED</b> (Tom Wilkie): rate, errors, duration for every request-driven service. <b>USE</b> (Brendan Gregg): utilization, saturation, errors for every resource (CPU, pool, disk, queue). <b>Golden signals</b> (Google Site Reliability Engineering (SRE) book): latency, traffic, errors, saturation for a user-facing system. RED and the golden signals drive alerts, because they measure what users feel. USE helps diagnose causes. I would put RED plus saturation on every service dashboard.', lvl: 'core' },
    { q: 'How does context propagation work, including across Kafka?', a: 'The caller injects <b>W3C <code>traceparent</code></b> (<code>00-traceid-parentspanid-flags</code>) into outbound HTTP or gRPC headers; the callee extracts it and creates a child span. For Kafka, the producer instrumentation writes the same header into <b>record headers</b>; the consumer extracts it and starts a CONSUMER span, using <b>span links</b> when a batch contains messages from many traces. Inside a process, context lives in a thread-local or coroutine context, so thread pools need context-wrapping executors. <code>baggage</code> carries business keys, but never personally identifiable information (PII).', fu: 'What breaks when a team uses its own Kafka wrapper?', lvl: 'deep' },
    { q: 'Head-based versus tail-based sampling: what would you choose?', a: '<b>Head</b>: decided at the root, usually by hashing the trace id, propagated via the sampled flag. Cheap and consistent, but it decides before the outcome, so 10% head sampling keeps only 10% of errors. <b>Tail</b>: services send every span to a Collector tier that buffers the trace (<code>decision_wait</code>) and applies policies such as status_code ERROR, latency &gt; 500 ms and a probabilistic baseline. Cost: memory, trace-id-aware routing (load-balancing exporter) and a decision delay. My default is a light head sample only at extreme volume, plus tail sampling for errors and slow traces.', lvl: 'core' },
    { q: 'What is cardinality, and how do you prevent a cardinality explosion?', a: 'Each unique combination of metric name and label values is a time series. Labels like <code>user_id</code> or full URLs multiply series by millions: memory, query time and cost explode. Prevention: <b>label allow-lists</b> in conventions, route templates (<code>/orders/{id}</code>) instead of raw paths, a Collector processor to drop labels, per-service series limits, and checks in continuous integration (CI). Keep high-cardinality context on spans, logs or wide events, and use <b>exemplars</b> to link a metric bucket to a specific trace.', lvl: 'core' },
    { q: 'What is OpenTelemetry, and why standardise on it?', a: 'OpenTelemetry (OTel) is a project of the Cloud Native Computing Foundation (CNCF), formed in 2019 by merging OpenTracing and OpenCensus. It provides a vendor-neutral <b>API</b>, language <b>software development kits (SDKs)</b>, <b>auto-instrumentation</b> (for example the Java agent), the <b>OpenTelemetry Protocol (OTLP)</b>, semantic conventions, and the <b>Collector</b> with receivers, processors and exporters. Standardising means you instrument once and switch or mix backends by changing exporter config, not code. The Collector is also where you centralise redaction, sampling and routing.', fu: 'Agent or Collector: what runs where?', lvl: 'core' },
    { q: 'What is the "observability 2.0" critique of the three pillars?', a: 'Charity Majors (Honeycomb) argues the pillars are three siloed stores of the same truth, each lossy: metrics pre-aggregate away the dimensions you need, logs are unstructured, traces are sampled separately. Observability 2.0 stores <b>one wide, structured event per unit of work</b> with arbitrarily many high-cardinality fields and derives metrics and traces from it at query time. Counterpoint: metrics are still far cheaper for long-range alerting, and most teams already run pillar tooling. A balanced answer: emit rich span events through OpenTelemetry (OTel), because spans are wide events, and keep a few cheap metrics for service level objectives (SLOs).', lvl: 'deep' },
    { q: 'Design telemetry for 50 microservices at 20k requests per second within a budget.', a: 'OpenTelemetry (OTel) agents in every service, exporting over the OpenTelemetry Protocol (OTLP) to a <b>Collector agent</b> per node and a <b>gateway Collector</b> tier routed by trace id. Metrics: RED (rate, errors, duration) with histogram buckets that match the service level objective (SLO), low-cardinality labels, exemplars on. Traces: tail sampling (all errors, latency above the SLO threshold, 1–5% baseline). Logs: JSON with trace ids, INFO by default, debug retention of days not months. Budget: 20k × 86,400 × 25 spans × 800 B ≈ 35 TB/day unsampled, so sampling is not optional; at 10% it is about 3.5 TB/day. Owners and per-team quotas on GB/day and series.', lvl: 'deep' },
    { q: 'How do structured logs and traces fit together? What goes in a log line?', a: 'JSON with stable field names: timestamp, level, service.name, message, <code>trace_id</code>, <code>span_id</code>, and a few domain keys (order_id, tenant). The logging bridge or MDC (mapped diagnostic context: log fields attached to the current thread) fills trace ids automatically. Levels: ERROR for things that need action, WARN for degraded, INFO for business events, DEBUG off in production or sampled. Mask personally identifiable information (PII) at source. With trace ids in logs you jump from a span to exactly its lines; you can also attach important events to the span itself (span events).', lvl: 'core' },
    { q: 'Tell me about a time better instrumentation shortened an incident.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation:</b> Checkout p99 latency (the slowest 1% of requests) rose from 400 ms to 2 s twice a week; each incident took about 3 hours, spent grepping logs from 9 services. <b>Task:</b> As the architect, get mean time to recovery (MTTR) under 30 minutes without raising telemetry spend. <b>Action:</b> Rolled out the OpenTelemetry (OTel) Java agent through the shared base image, made JSON logs with trace ids the default in the platform logging library, enabled exemplars, and replaced 20% head sampling with tail sampling (errors, &gt; 800 ms, 5% baseline). Dropped two high-cardinality labels found in the series audit. <b>Result:</b> The next incident took 18 minutes: exemplar → trace → a connection-pool wait in one service. Trace storage fell by about a third and the metrics bill fell after the label clean-up.', lvl: 'core' },
    { q: 'How would you convince teams to adopt a common instrumentation standard?', a: 'Make the right thing the default: a <b>paved road</b> (base images with the agent, a logging library that emits JSON with trace ids, a dashboard template generated per service). Show value in one incident review: the joined trace beats grep. Define a short <b>conventions doc</b> (resource attributes, label allow-list, rules for personally identifiable information (PII)) and enforce the cheap parts automatically in the Collector and in continuous integration (CI). Give teams their own telemetry cost numbers so the budget conversation is concrete. In the interview, end with the decision: OpenTelemetry (OTel) + World Wide Web Consortium (W3C) trace context + tail sampling + bounded labels, revisited when volume or cost changes.', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Spring Boot 3: Micrometer Tracing with the OTel bridge and OTLP export', lang: 'yaml',
      code: `# build.gradle (Spring Boot 3.2+):
#   implementation 'org.springframework.boot:spring-boot-starter-actuator'
#   implementation 'io.micrometer:micrometer-tracing-bridge-otel'
#   implementation 'io.opentelemetry:opentelemetry-exporter-otlp'
#   runtimeOnly    'io.micrometer:micrometer-registry-prometheus'
spring:
  application:
    name: orders                     # becomes service.name
management:
  tracing:
    sampling:
      probability: 1.0               # default 0.1; send all, let the Collector tail-sample
  otlp:
    tracing:
      endpoint: http://otel-collector:4318/v1/traces   # OTLP/HTTP
  metrics:
    distribution:
      percentiles-histogram:
        "[http.server.requests]": true   # buckets + exemplars for traces
  endpoints:
    web:
      exposure:
        include: health,prometheus
logging:
  structured:
    format:
      console: ecs                   # Boot 3.4+: JSON logs; trace/span ids from MDC
  pattern:
    correlation: "[\${spring.application.name:},%X{traceId:-},%X{spanId:-}] "`,
      note: 'Property names are for Spring Boot 3.x (<code>management.otlp.tracing.endpoint</code> since 3.1, structured logging since 3.4). Spring Boot 4 moved OTLP settings under <code>management.opentelemetry.tracing.export.otlp.*</code>. Kafka templates and listeners propagate context when observation is enabled (<code>spring.kafka.template.observation-enabled=true</code>, <code>spring.kafka.listener.observation-enabled=true</code>).'
    },
    {
      title: 'OpenTelemetry Collector: tail sampling pipeline', lang: 'yaml',
      code: `receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }
processors:
  memory_limiter: { check_interval: 1s, limit_percentage: 80, spike_limit_percentage: 20 }
  attributes/redact:
    actions:
      - { key: user.email, action: delete }
      - { key: enduser.id, action: hash }
  tail_sampling:
    decision_wait: 10s           # buffer each trace this long after its first span
    num_traces: 100000
    policies:
      - name: errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: slow
        type: latency
        latency: { threshold_ms: 500 }
      - name: baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }
  batch: {}
exporters:
  otlp/tempo:
    endpoint: tempo:4317
    tls: { insecure: true }
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, attributes/redact, tail_sampling, batch]
      exporters: [otlp/tempo]`,
      note: 'A trace is kept if <b>any</b> policy matches. All spans of one trace must reach the same Collector instance, so put a first tier with the <code>loadbalancing</code> exporter (routing by trace id) in front of a horizontally scaled sampling tier.'
    },
    {
      title: 'Python 3.11: manual span and a JSON log line carrying trace_id', lang: 'python',
      code: `import json, logging
from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.trace import Status, StatusCode

provider = TracerProvider(resource=Resource.create({"service.name": "payments"}))
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint="http://otel-collector:4318/v1/traces")))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("payments")

class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        ctx = trace.get_current_span().get_span_context()
        return json.dumps({
            "ts": self.formatTime(record), "level": record.levelname,
            "service.name": "payments", "msg": record.getMessage(),
            "trace_id": format(ctx.trace_id, "032x") if ctx.is_valid else None,
            "span_id": format(ctx.span_id, "016x") if ctx.is_valid else None,
            **getattr(record, "fields", {}),
        })

handler = logging.StreamHandler(); handler.setFormatter(JsonFormatter())
log = logging.getLogger("payments"); log.addHandler(handler); log.setLevel(logging.INFO)

def charge(order_id: str, amount_cents: int) -> None:
    with tracer.start_as_current_span("charge_card") as span:
        span.set_attribute("order.id", order_id)          # fine on a span, never a metric label
        span.set_attribute("payment.amount_cents", amount_cents)
        try:
            ...  # call the payment provider
            log.info("card charged", extra={"fields": {"order_id": order_id}})
        except TimeoutError as exc:
            span.record_exception(exc)
            span.set_status(Status(StatusCode.ERROR, "provider timeout"))
            log.error("charge failed", extra={"fields": {"order_id": order_id}})
            raise`,
      note: 'Needs <code>opentelemetry-sdk</code> and <code>opentelemetry-exporter-otlp-proto-http</code>. In production you would usually let <code>opentelemetry-instrument</code> (auto-instrumentation) add HTTP and DB spans and the logging integration inject ids.'
    },
    {
      title: 'Spring Boot: one Observation gives a metric, a span and correlated logs', lang: 'java',
      code: `// One Observation feeds all three pillars: a timer metric (payment.charge),
// a span (charge card), and log lines that carry traceId / spanId.
// deps: spring-boot-starter-actuator, micrometer-tracing-bridge-otel, an OTLP exporter
@Service
class PaymentService {
  private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
  private final ObservationRegistry observations;
  private final PaymentGateway gateway;

  PaymentService(ObservationRegistry observations, PaymentGateway gateway) {
    this.observations = observations;
    this.gateway = gateway;
  }

  Receipt charge(Order order) {
    return Observation.createNotStarted("payment.charge", observations)
        .contextualName("charge " + order.method())          // span name
        .lowCardinalityKeyValue("method", order.method())    // metric tag + span attribute
        .highCardinalityKeyValue("order.id", order.id())     // span attribute only
        .observe(() -> {
          // inside observe() the span is current, so MDC holds its traceId and spanId
          log.info("charging order {} amount {}", order.id(), order.amount());
          return gateway.charge(order);                    // an exception marks the span as error
        });
  }
}`,
      note: 'Low-cardinality key values become metric tags and span attributes; high-cardinality ones go to the span only. <code>@Observed</code> on a method does the same once the <code>ObservedAspect</code> is enabled.'
    }
  ],

  related: ['slo-error-budgets', 'incident-management', 'service-mesh', 'chaos-engineering', 'sd:observability', 'event-driven-sagas']
});
