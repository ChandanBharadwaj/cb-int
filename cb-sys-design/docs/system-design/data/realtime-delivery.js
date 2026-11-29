SD.register({
  slug: 'realtime-delivery',
  domain: 6,
  title: 'Real-Time Delivery: Polling, SSE & WebSocket',
  examples: 'Slack, WhatsApp Web, ChatGPT streaming, trading apps',
  tagline: 'Get fresh data to a browser or phone <b>the moment it changes</b>, using the cheapest transport that does the job: polling, long polling, Server-Sent Events or WebSocket.',
  tldr: {
    problem: 'HTTP is request–response: the server cannot speak first. Yet chat, prices, notifications and AI answers must reach the client within a second of being produced.',
    idea: 'Pick the simplest transport that fits. <b>Polling</b> for rare updates. <b>SSE</b> for a one-way server stream. <b>WebSocket</b> for frequent two-way traffic. Behind any of them: a <b>gateway tier</b> that holds connections and a <b>pub/sub bus</b> that fans events out to it.',
    insight: 'The transport is the easy part. The hard parts are <b>stateful connections</b> (millions of idle sockets, deploys, load balancers) and <b>resume</b>: every event gets a sequence number so a reconnecting client can say "I have up to 41, send the rest".',
    numbers: [
      { v: '2–14 B', l: 'WebSocket frame header, against hundreds of bytes of HTTP headers per poll (RFC 6455)' },
      { v: '6', l: 'HTTP/1.1 connections a browser opens per origin; each SSE stream uses one (HTTP/2 removes the limit)' },
      { v: '2M', l: 'WebSocket connections held by one server in the Phoenix benchmark (2015, synthetic)' }
    ]
  },

  intro: {
    what: 'Real-time delivery is the plumbing that pushes new data from a server to a browser or mobile app <b>as soon as it exists</b>, without the user pressing refresh. It covers four techniques: asking again and again (<b>polling</b>), asking and waiting (<b>long polling</b>), a one-way stream (<b>Server-Sent Events</b>) and a two-way channel (<b>WebSocket</b>).',
    analogy: {
      icon: '📬',
      title: 'Waiting for a parcel',
      text: 'Short polling is walking to the mailbox every five minutes. Long polling is standing at the counter until the clerk has something, then queueing again. Server-Sent Events is a subscription: the courier keeps bringing parcels to your door, but you cannot hand anything back. WebSocket is a phone call that stays open, and both sides can talk at any time. The analogy hides one cost: an open phone line is not free for the post office, which must keep a line per customer.'
    },
    problem: 'A user is watching an order status page. The kitchen marks the order ready. With plain HTTP the server has no way to tell the browser, because a server can only answer requests. So the real question is: <b>how does the client learn about a change it did not ask for</b>, quickly, without wasting battery and servers?',
    story: [
      {
        stage: 'naive',
        title: 'Ask again every few seconds',
        text: 'The page calls <code>GET /status</code> on a timer. This is <b>short polling</b>. It needs no new infrastructure: the same stateless servers and load balancer keep working. For a small app it is a fine first version.',
        scene: {
          nodes: [
            { id: 'c', label: 'Browser', sub: 'timer: every 5 s', kind: 'client', at: [70, 0] },
            { id: 's', label: 'API server', sub: 'stateless', kind: 'service', at: [350, 0] },
            { id: 'db', label: 'Database', sub: 'order status', kind: 'store', at: [350, 120] }
          ],
          edges: [{ from: 'c', to: 's', bidi: true }, { from: 's', to: 'db' }],
          flow: ['c>s', 's>db', 's>c'],
          badges: { c: 'anything new?' }
        }
      },
      {
        stage: 'breaks',
        title: 'Almost every answer is "nothing new"',
        text: 'With many users, most polls return <b>nothing</b>, yet each one costs a request, headers, an auth check and a database read. Poll less often and updates arrive late. Poll more often and the servers and phone batteries pay for it.',
        scene: {
          nodes: [
            { id: 'c', label: 'Browsers ×1M', sub: '200K polls/s', kind: 'client', at: [70, 0] },
            { id: 's', label: 'API servers', sub: '95% empty replies', kind: 'service', at: [350, 0] },
            { id: 'db', label: 'Database', sub: 'read per poll', kind: 'store', at: [350, 120] }
          ],
          edges: [{ from: 'c', to: 's', bidi: true }, { from: 's', to: 'db' }],
          flow: [['c>s', 'c>s'], 's>db', ['c>s', 'c>s']],
          err: ['s'], warn: ['db'],
          badges: { s: ['wasted work', 'err'], c: ['still 5 s late', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Keep one connection open and let the server push',
        text: 'Each client opens <b>one long-lived connection</b> to a gateway. When something changes, the backend <b>publishes an event</b>. A message bus carries it to the gateway holding that user, which writes it down the open connection. No event, no work.',
        scene: {
          nodes: [
            { id: 'c', label: 'Browser', sub: 'one open stream', kind: 'client', at: [70, 0] },
            { id: 'g', label: 'Gateway', sub: 'holds sockets', kind: 'edge', at: [350, 0] },
            { id: 's', label: 'API server', sub: 'order ready!', kind: 'service', at: [70, 220] },
            { id: 'b', label: 'Pub/sub bus', sub: 'topic per user', kind: 'queue', at: [350, 220] },
            { id: 'db', label: 'Event log', sub: 'seq 1, 2, 3…', kind: 'store', at: [210, 110] }
          ],
          edges: [{ from: 'g', to: 'c' }, { from: 's', to: 'b' }, { from: 'b', to: 'g' }, { from: 's', to: 'db' }],
          flow: ['s>db', 's>b', 'b>g', 'g>c'],
          ok: ['g', 'b'],
          badges: { c: ['pushed in ms', 'ok'] }
        }
      }
    ],
    usedBy: ['Slack and Discord (WebSocket)', 'WhatsApp Web', 'ChatGPT-style token streaming (SSE)', 'Stock and crypto tickers', 'Live sports scores', 'Ride tracking maps'],
    whenToUse: [
      'Users must see a change within about a second, and they did not trigger it themselves',
      'Updates are frequent, or polling would mostly return "nothing new"',
      'The server produces a stream: tokens of an AI answer, progress of a job, a live feed'
    ],
    whenNot: [
      'Data changes every few minutes and a small delay is fine: poll, or cache with a short TTL',
      'The user is offline or the app is closed: use push notifications (see <a href="notifications.html">Notification Gateway</a>)',
      'You are delivering video or audio: that is segment streaming over a CDN (see <a href="live-streaming.html">Live Event Streaming</a>)'
    ],
    glossary: [
      { term: 'Short polling', def: 'The client sends a normal request on a timer and gets an immediate answer, often an empty one.' },
      { term: 'Long polling', def: 'The client sends a request and the server holds it open until there is data or a timeout, then the client asks again.' },
      { term: 'Server-Sent Events (SSE)', def: 'One HTTP response that never ends; the server writes text events into it and the browser reconnects by itself.' },
      { term: 'WebSocket', def: 'A two-way, message-based connection that starts as an HTTP request and is then upgraded to its own protocol.' },
      { term: 'Gateway', def: 'A server whose main job is to hold many open client connections and forward events to them.' },
      { term: 'Fan-out', def: 'Copying one event to every connection that subscribed to it.' },
      { term: 'Resume', def: 'After a reconnect, the client sends the last sequence number it saw and the server replays what was missed.' },
      { term: 'Back-pressure', def: 'What the server does when a client reads more slowly than events arrive: buffer, drop, merge or disconnect.' }
    ]
  },

  requirements: {
    functional: [
      'Deliver server-side events to connected clients without a user action',
      'Subscribe a connection to topics (a user, a room, a ticker symbol)',
      'Resume after a disconnect without losing or duplicating events',
      'Optional client → server messages on the same channel',
      'Fall back to a simpler transport when a network blocks the preferred one',
      'Hand off to mobile push when the user has no open connection'
    ],
    nonFunctional: [
      'Delivery latency p99 under ~500 ms while connected',
      'Millions of mostly idle concurrent connections',
      'Ordered per topic; at-least-once with client de-duplication',
      'Deploys and gateway crashes must not cause a reconnect storm',
      'One slow client must not delay others',
      'Low battery and data use on mobile'
    ],
    outOfScope: ['Message storage and inbox design (see Real-Time Chat)', 'Conflict resolution for shared documents (see Collaborative Editing)', 'APNs / FCM internals (see Notification Gateway)', 'Video and audio transport']
  },

  calculator: {
    inputs: [
      { id: 'users', label: 'Connected users (peak)', min: 10000, max: 100000000, value: 1000000, log: true },
      { id: 'epm', label: 'Events per user per minute', min: 0.1, max: 120, step: 0.1, value: 2 },
      { id: 'poll', label: 'Poll interval (if polling)', min: 1, max: 60, value: 5, unit: 's' },
      { id: 'hdr', label: 'HTTP header bytes per request + response', min: 200, max: 2000, step: 50, value: 700, fmt: 'bytes' },
      { id: 'kb', label: 'Memory per idle connection', min: 4, max: 100, value: 20, unit: 'KB' },
      { id: 'per', label: 'Connections per gateway', min: 10000, max: 1000000, value: 100000, log: true }
    ],
    outputs: [
      { label: 'Short polling: requests / second', f: (v) => v.users / v.poll },
      { label: 'Polls that return nothing', fmt: 'pct', f: (v) => Math.max(0, 1 - (v.epm / 60) * v.poll) },
      { label: 'Header bandwidth spent on polling', fmt: 'bytesps', f: (v) => (v.users / v.poll) * v.hdr },
      { label: 'Push: events / second to deliver', f: (v) => (v.users * v.epm) / 60 },
      { label: 'Gateways needed for open connections', f: (v) => Math.ceil(v.users / v.per) },
      { label: 'RAM held by idle connections', fmt: 'bytes', f: (v) => v.users * v.kb * 1024 }
    ],
    note: 'Memory per connection and connections per gateway are <em>estimates</em>. They depend on the runtime (kernel socket buffers, TLS state, per-connection objects) and should be measured. Published single-machine figures range from hundreds of thousands (LinkedIn, 2016) to two million in a synthetic benchmark (Phoenix, 2015). Compare the first and fourth rows: polling load follows the <b>number of users</b>, push load follows the <b>number of events</b>.'
  },

  api: [
    { m: 'GET', p: '/v1/events?since=41', d: '<b>Short poll.</b> Returns events after sequence 41 at once, or an empty list. The <code>since</code> cursor makes it safe to retry.' },
    { m: 'GET', p: '/v1/events?since=41&wait=25', d: '<b>Long poll.</b> The server holds the request up to 25 s. <code>200</code> with events as soon as one exists, <code>204</code> on timeout. The client asks again immediately.' },
    { m: 'SSE', p: '/v1/stream?topics=order:77', d: 'Response <code>Content-Type: text/event-stream</code>. Each event has <code>id:</code>, <code>event:</code> and <code>data:</code> lines. On reconnect the browser sends <code>Last-Event-ID</code>.' },
    { m: 'WS', p: 'wss://rt.example.com/v1/socket', d: 'After the HTTP Upgrade, both sides send JSON or binary frames: <code>{op:"resume",seq}</code>, <code>{op:"sub",topic}</code>, <code>{op:"ping"}</code>, and events with a <code>seq</code>.' },
    { m: 'POST', p: '/v1/messages', d: 'Uplink for polling and SSE clients, which have no channel to the server. Carries an <code>Idempotency-Key</code>.' },
    { m: 'RPC', p: 'Publish(topic, event)', d: 'Internal. Any backend service publishes an event; the platform assigns the sequence number and fans it out.' }
  ],
  dataModel: [
    { name: 'event_log', store: 'Kafka / Redis Streams / Postgres', fields: [['topic', 'string', 'pk'], ['seq', 'int64', 'sk'], ['type', 'string'], ['payload', 'bytes'], ['created_at', 'ts']], note: 'Append-only and kept for minutes to days. It is what makes resume possible. <code>seq</code> grows by one per topic.' },
    { name: 'connection_registry', store: 'Redis (TTL keys)', fields: [['user_id', 'int64', 'pk'], ['conn_id', 'uuid', 'sk'], ['gateway_id', 'string', 'idx'], ['transport', 'enum'], ['last_seen', 'ts']], note: 'Answers "which gateway holds this user?". Entries expire unless the heartbeat refreshes them.' },
    { name: 'subscriptions', store: 'Gateway memory', fields: [['topic', 'string', 'pk'], ['conn_ids', 'set<conn>'], ['send_queue', 'bounded buffer / conn']], note: 'Lives only in the gateway process. A restart loses it and clients re-subscribe when they reconnect.' }
  ],

  architecture: {
    title: 'Real-time delivery architecture',
    nodes: [
      { id: 'cli', label: 'Clients', sub: 'browser · mobile app', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Open one long-lived connection, remember the last sequence number, and reconnect with backoff and jitter.' },
      { id: 'lb', label: 'Load balancer', sub: 'TLS · idle timeout', kind: 'edge', wide: [280, 220], tall: [210, 105], tip: 'Must allow long-lived connections: raise idle timeouts, pass the Upgrade header, do not buffer streamed responses. Often L4 for sockets.' },
      { id: 'gw', label: 'Gateway', sub: 'holds open sockets', kind: 'edge', wide: [470, 220], tall: [350, 210], tip: 'Stateful. Terminates WebSocket / SSE / long-poll, keeps topic → connections in memory and a bounded send queue per connection.' },
      { id: 'auth', label: 'Auth', sub: 'token at connect', kind: 'service', wide: [470, 100], tall: [210, 210], tip: 'The token is checked once at connect time, then re-checked on a timer or when it expires.' },
      { id: 'reg', label: 'Conn registry', sub: 'user → gateway', kind: 'cache', wide: [470, 340], tall: [350, 105], tip: 'Redis keys with a TTL. Used for targeted delivery, presence, and deciding whether to fall back to mobile push.' },
      { id: 'api', label: 'App services', sub: 'publish events', kind: 'service', wide: [680, 100], tall: [70, 210], tip: 'Normal stateless services. They handle writes over plain HTTP and publish an event when something changes.' },
      { id: 'log', label: 'Event log', sub: 'seq per topic', kind: 'store', wide: [890, 100], tall: [70, 315], tip: 'Append-only log that assigns sequence numbers. Gateways read from it to replay missed events on resume.' },
      { id: 'bus', label: 'Pub/sub bus', sub: 'fan-out to gateways', kind: 'queue', wide: [680, 220], tall: [210, 315], tip: 'Redis Pub/Sub, NATS or Kafka. Each gateway subscribes only to the topics its connections care about.' },
      { id: 'push', label: 'Mobile push', sub: 'APNs · FCM', kind: 'external', wide: [890, 340], tall: [350, 420], tip: 'Used when the user has no live connection. Covered in the Notification Gateway page.' }
    ],
    edges: [
      { from: 'cli', to: 'lb', bidi: true },
      { from: 'lb', to: 'gw', bidi: true },
      { from: 'gw', to: 'auth' },
      { from: 'gw', to: 'reg' },
      { from: 'lb', to: 'api' },
      { from: 'api', to: 'log' },
      { from: 'log', to: 'bus' },
      { from: 'bus', to: 'gw' },
      { from: 'gw', to: 'log', dashed: true, label: 'replay' },
      { from: 'bus', to: 'push', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'connect', title: 'Connect and subscribe', tone: 'info',
      steps: [
        { text: 'The client opens a connection. For WebSocket this is an HTTP <code>GET</code> with <code>Upgrade: websocket</code>. For SSE it is a <code>GET</code> that accepts <code>text/event-stream</code>.', flow: ['cli>lb', 'lb>gw'] },
        { text: 'The gateway checks the token <b>once</b>, at connect time. After that the connection itself is the session, so there is no auth check per message.', flow: ['gw>auth'], badges: { auth: ['token ok', 'ok'] } },
        { text: 'The gateway records <code>user → gateway</code> in the registry with a TTL. A heartbeat every ~30 s refreshes it and also stops proxies from closing an idle connection.', flow: ['gw>reg'], badges: { reg: 'TTL 60 s' } },
        { text: 'The client sends its topics and its last sequence number. The gateway subscribes to those topics on the bus and keeps <code>topic → connections</code> in memory.', flow: ['cli>lb', 'lb>gw', 'bus>gw'], badges: { gw: 'sub order:77' }, tone: 'ok' }
      ]
    },
    {
      id: 'event', title: 'One event reaches the screen', tone: 'ok',
      steps: [
        { text: 'A write arrives over ordinary HTTP (or from another service). The app service commits it to its own database first.', flow: ['cli>lb', 'lb>api'] },
        { text: 'The service appends an event to the <b>event log</b>, which assigns the next <b>sequence number</b> for that topic.', flow: ['api>log'], badges: { log: 'seq 42' } },
        { text: 'The bus copies the event to every gateway that has at least one subscriber for the topic. Gateways with no subscriber never see it.', flow: ['log>bus', 'bus>gw'] },
        { text: 'The gateway puts the event on each subscribed connection\'s send queue and writes it out: one SSE <code>data:</code> block or one WebSocket frame. No request from the client was needed.', flow: ['gw>lb', 'lb>cli'], badges: { cli: ['seq 42 · ms', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'resume', title: 'Phone enters a tunnel: reconnect and resume', tone: 'warn',
      steps: [
        { text: 'The network drops. Neither side is told. The client notices because the <b>heartbeat</b> stops; the gateway notices because writes fail or the ping times out.', nodes: ['cli', 'gw'], warn: ['cli'], badges: { cli: ['offline', 'warn'] }, tone: 'warn' },
        { text: 'Events 43 and 44 are published meanwhile. They sit safely in the event log. The registry entry expires, so the system knows the user is not connected.', flow: ['api>log', 'log>bus'], badges: { log: 'seq 43, 44', reg: ['expired', 'warn'] } },
        { text: 'The client reconnects with <b>exponential backoff and jitter</b>. It sends the last sequence it saw: the <code>Last-Event-ID</code> header for SSE, or a <code>resume</code> message for WebSocket.', flow: ['cli>lb', 'lb>gw'], badges: { gw: 'last = 42' } },
        { text: 'The gateway reads everything after 42 from the log and replays it, then switches to live events. The client drops any event whose sequence it already has.', flow: ['gw>log', 'gw>lb', 'lb>cli'], badges: { cli: ['43, 44 replayed', 'ok'] }, tone: 'ok' },
        { text: 'If the client was away longer than the log is kept, the gateway answers <b>resync</b>. The client then reloads a fresh snapshot over normal HTTP and resumes from the new sequence.', nodes: ['gw', 'api', 'cli'], badges: { gw: 'resync' } }
      ]
    },
    {
      id: 'herd', title: 'Gateway dies: reconnect storm', tone: 'err',
      steps: [
        { text: 'A gateway crashes or is restarted by a deploy. Every connection on it closes at the same moment.', nodes: ['gw'], err: ['gw'], badges: { gw: ['down', 'err'] }, tone: 'err' },
        { text: 'All of its clients reconnect at once. Each one needs a TCP and TLS handshake and an auth check. The surviving gateways and the auth service get a spike many times their normal load.', flow: [['cli>lb', 'cli>lb'], 'lb>gw', 'gw>auth'], err: ['auth'], warn: ['lb'], badges: { auth: ['overloaded', 'err'], lb: ['handshake storm', 'warn'] }, tone: 'err' },
        { text: 'Fix on the client: wait a <b>random</b> time before reconnecting and back off exponentially, so the herd spreads over many seconds.', nodes: ['cli'], ok: ['cli'], badges: { cli: ['jitter 0–30 s', 'ok'] }, tone: 'ok' },
        { text: 'Fix on the server: for deploys, <b>drain</b> a gateway slowly by telling clients to reconnect in small batches. Rate-limit new handshakes and cache token checks.', flow: ['cli>lb', 'lb>gw', 'gw>reg'], ok: ['gw'], badges: { gw: ['drain 5% / min', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'hot', title: 'Hot topic and slow clients', tone: 'warn',
      steps: [
        { text: 'A goal is scored. One topic has a million subscribers spread over every gateway. One publish becomes a million writes.', flow: ['api>log', 'log>bus', 'bus>gw'], warn: ['gw'], badges: { gw: ['1 → 1M writes', 'warn'] }, tone: 'warn' },
        { text: 'Some clients are on bad networks and read slowly. Their send queues grow. Without a limit, a few slow clients use up the gateway\'s memory.', nodes: ['gw', 'cli'], err: ['gw'], badges: { gw: ['queues growing', 'err'] }, tone: 'err' },
        { text: '<b>Back-pressure:</b> each connection has a small bounded queue. When it is full, drop or merge old updates (only the latest score matters), or close the connection and let the client resume.', nodes: ['gw'], ok: ['gw'], badges: { gw: ['bounded queue', 'ok'] }, tone: 'ok' },
        { text: 'Users with no connection at all are found through the registry and get a mobile push instead.', flow: ['gw>reg', 'bus>push'], badges: { push: 'offline users' } }
      ]
    }
  ],

  knobs: {
    intro: 'Pick a transport and a traffic pattern for one million connected users. The meters show where each transport pays.',
    controls: [
      { id: 'tr', label: 'Transport', type: 'seg', value: 'sse', options: [
        { v: 'short', l: 'Short polling' }, { v: 'long', l: 'Long polling' }, { v: 'sse', l: 'SSE' }, { v: 'ws', l: 'WebSocket' }] },
      { id: 'rate', label: 'Server → client events', type: 'seg', value: 'steady', options: [
        { v: 'rare', l: 'Rare (1 / min)' }, { v: 'steady', l: 'Steady (1 / s)' }, { v: 'burst', l: 'Bursty (20 / s)' }] },
      { id: 'up', label: 'Client → server messages', type: 'seg', value: 'few', options: [
        { v: 'few', l: 'Occasional' }, { v: 'many', l: 'Frequent (typing, cursors)' }] },
      { id: 'net', label: 'Network path', type: 'seg', value: 'clean', options: [
        { v: 'clean', l: 'Direct' }, { v: 'proxy', l: 'Buffering / corporate proxy' }] },
      { id: 'poll', label: 'Poll interval / long-poll timeout', type: 'range', min: 1, max: 30, step: 1, value: 5, unit: 's' }
    ],
    evaluate(s) {
      const users = 1e6;
      const r = { rare: 1 / 60, steady: 1, burst: 20 }[s.rate];           // events per user per second
      const upRate = s.up === 'many' ? 2 : 1 / 60;                          // client messages per user per second
      const isPoll = s.tr === 'short' || s.tr === 'long';
      let latMs, reqs, open;
      if (s.tr === 'short') { latMs = s.poll * 500; reqs = users / s.poll; open = 0; }
      else if (s.tr === 'long') { latMs = r >= 5 ? 250 : 80; reqs = users * Math.max(Math.min(r, 5), 1 / s.poll); open = users; }
      else { latMs = 50; reqs = users / 3600; open = users; }             // one reconnect per hour (illustrative)
      if (s.net === 'proxy' && s.tr === 'sse') latMs = 5000;
      const upReqs = s.tr === 'ws' ? 0 : users * upRate;
      const total = reqs + upReqs;
      const empty = s.tr === 'short' ? Math.max(0, 1 - r * s.poll) : s.tr === 'long' ? Math.max(0, 1 - r * s.poll) * (r < 1 / s.poll ? 1 : 0) : 0;
      const proxyOk = { short: 1, long: 0.9, sse: s.net === 'proxy' ? 0.3 : 0.85, ws: s.net === 'proxy' ? 0.35 : 0.8 }[s.tr];
      const fmtLat = latMs >= 1000 ? '≈ ' + (latMs / 1000).toFixed(1) + ' s' : '≈ ' + latMs + ' ms';
      const metrics = [
        { k: 'Delivery latency', v: fmtLat + (s.tr === 'short' ? ' avg, ' + s.poll + ' s worst' : ''), s: latMs <= 100 ? 0.95 : latMs <= 500 ? 0.75 : latMs <= 2500 ? 0.4 : 0.15 },
        { k: 'HTTP requests / s', v: SD.fmt.num(Math.round(total)) + '/s', s: total < 5e3 ? 0.95 : total < 1e5 ? 0.7 : total < 5e5 ? 0.45 : 0.15, hint: '1M users' },
        { k: 'Empty responses', v: Math.round(empty * 100) + '%', s: 1 - empty * 0.85 },
        { k: 'Open connections', v: open ? SD.fmt.num(open) + ' held' : 'none held', s: open ? 0.5 : 0.9, hint: open ? 'stateful gateways' : 'stateless servers' },
        { k: 'Uplink cost', v: s.tr === 'ws' ? 'frame on same socket' : 'separate POST each', s: s.tr === 'ws' ? 0.95 : s.up === 'many' ? 0.2 : 0.7 },
        { k: 'Proxy friendliness', v: { short: 'plain HTTP, always works', long: 'works; needs timeout < proxy idle', sse: s.net === 'proxy' ? 'buffered: events arrive late' : 'plain HTTP stream', ws: s.net === 'proxy' ? 'Upgrade may be blocked' : 'needs Upgrade support' }[s.tr], s: proxyOk },
        { k: 'Built-in resume', v: { short: 'cursor in the URL', long: 'cursor in the URL', sse: 'Last-Event-ID, automatic', ws: 'none: build it yourself' }[s.tr], s: { short: 0.8, long: 0.8, sse: 0.95, ws: 0.4 }[s.tr] }
      ];
      const notes = [];
      if (s.tr === 'short') notes.push('Load follows the <b>number of users</b>, not the number of events: ' + SD.fmt.num(Math.round(users / s.poll)) + ' polls/s even when nothing happens. Add <code>ETag</code> / <code>304</code> to make empty answers cheap.');
      if (s.tr === 'long') notes.push('Each delivered event ends the request, so the client must send a new one. At high event rates long polling turns into fast polling; batch several events per response.');
      if (s.tr === 'long' && s.poll > 25) notes.push('Keep the hold time below the idle timeout of the proxies on the path (often 30–60 s), or they will cut the request first.');
      if (s.tr === 'sse') notes.push('SSE is text-only and one-way. Over HTTP/1.1 a browser allows about 6 connections per origin, so several tabs can starve each other. HTTP/2 multiplexes streams and removes the problem.');
      if (s.tr === 'sse' && s.net === 'proxy') notes.push('A proxy that buffers responses holds events until its buffer fills. Send <code>Cache-Control: no-cache</code> and <code>X-Accel-Buffering: no</code>, pad the first bytes, and fall back to long polling if no heartbeat arrives.');
      if (s.tr === 'ws' && s.net === 'proxy') notes.push('Some proxies drop the <code>Upgrade</code> header or kill idle sockets. Always use <code>wss://</code> (TLS hides the upgrade from middleboxes), send pings, and keep a long-polling fallback.');
      if (s.tr === 'ws') notes.push('WebSocket gives you framing and nothing else. Heartbeats, resume, back-pressure and auth refresh are your code.');
      if (s.tr !== 'ws' && s.up === 'many') notes.push('Frequent client messages each become a full HTTP request with headers and auth. This is the case WebSocket was made for.');
      if (isPoll && s.rate === 'burst') notes.push('Twenty events per second per user cannot be polled sensibly. Stream them.');
      let verdict;
      if (s.tr === 'short' && s.rate === 'rare' && s.poll >= 10) verdict = '✅ <b>Polling is the right tool here.</b> Updates are rare and a few seconds of delay costs nothing. No stateful tier to run.';
      else if (s.tr === 'short' && s.rate !== 'rare') verdict = '❌ <b>Polling cannot keep up.</b> Either updates arrive seconds late or the fleet drowns in requests. Move to a stream.';
      else if (s.tr === 'short') verdict = '⚠ <b>Mostly empty polls.</b> ' + Math.round(empty * 100) + '% of requests return nothing. Lengthen the interval or switch to long polling / SSE.';
      else if (s.tr === 'sse' && s.net === 'proxy') verdict = '⚠ <b>The stream is being buffered on the path.</b> Disable buffering, add heartbeats, and keep long polling as the fallback.';
      else if (s.tr === 'ws' && s.net === 'proxy') verdict = '⚠ <b>Some users will fail the Upgrade.</b> Use wss:// on port 443 and fall back to SSE or long polling.';
      else if (s.tr === 'ws' && s.up === 'many') verdict = '✅ <b>WebSocket fits:</b> frequent traffic in both directions on one connection, with a few bytes of overhead per message.';
      else if (s.tr === 'ws') verdict = '👍 <b>Works, but more than you need.</b> With little client → server traffic, SSE gives the same latency with automatic reconnect and plain HTTP.';
      else if (s.tr === 'sse' && s.up === 'many') verdict = '⚠ <b>The downlink is fine, the uplink is not.</b> Each client message is a separate POST. Use WebSocket for chatty two-way traffic.';
      else if (s.tr === 'sse') verdict = '✅ <b>Good default for server → client streams:</b> feeds, notifications, tickers, AI tokens. Plain HTTP, automatic reconnect, built-in resume.';
      else if (s.tr === 'long' && s.rate === 'burst') verdict = '⚠ <b>Long polling under bursts is a request per batch.</b> It works as a fallback, not as the main path.';
      else verdict = '👍 <b>Long polling: near-instant delivery over plain HTTP.</b> A solid fallback and fine for low event rates; each event still costs a full request.';
      const hot = s.tr === 'short' ? ['api'] : ['gw'];
      return {
        metrics, verdict, notes, hot,
        labels: { gw: { label: 'Gateway', sub: { short: 'not needed (stateless)', long: 'holds pending requests', sse: 'holds event streams', ws: 'holds WebSockets' }[s.tr] } },
        warn: (s.net === 'proxy' && (s.tr === 'sse' || s.tr === 'ws')) ? ['lb'] : (s.tr === 'short' && total > 1e5 ? ['api'] : []),
        badges: { lb: s.net === 'proxy' ? ['proxy in path', (s.tr === 'sse' || s.tr === 'ws') ? 'warn' : 'info'] : [SD.fmt.num(Math.round(total)) + ' req/s', total > 2e5 ? 'err' : 'info'] },
        flow: s.tr === 'short' ? ['cli>lb', 'lb>api', 'lb>cli'] : s.tr === 'long' ? ['cli>lb', 'lb>gw', 'log>bus', 'bus>gw', 'gw>lb', 'lb>cli'] : s.tr === 'sse' ? ['api>log', 'log>bus', 'bus>gw', 'gw>lb', 'lb>cli'] : ['cli>lb', 'lb>gw', 'api>log', 'log>bus', 'bus>gw', 'gw>lb', 'lb>cli']
      };
    }
  },

  widget: {
    title: 'Four transports, the same events',
    caption: 'One server produces events. Four clients receive them, each with a different transport. The <b>bar</b> under a lane is an open request or connection. A <b>line ending in a dot</b> is how long an event waited before delivery. Press <b>Drop network</b> to watch each one reconnect and resume, and <b>Client sends</b> to compare the uplink.'
  },

  realWorld: {
    intro: 'The standards are small and stable. Most of what companies publish is about running the connection tier.',
    timeline: [
      { when: '2011', who: 'IETF', title: 'WebSocket standardised (RFC 6455)', text: 'The protocol gives <b>two-way communication</b> between a client and a remote host over one TCP connection. It opens with an HTTP <code>Upgrade</code> handshake, then exchanges small frames.', src: 0 },
      { when: 'Living standard', who: 'WHATWG', title: 'Server-Sent Events and Last-Event-ID', text: 'The HTML standard defines <code>EventSource</code>. The browser reconnects by itself after the <code>retry</code> delay and sends the <code>Last-Event-ID</code> header, so the server can continue from the last event the client saw.', src: 1 },
      { when: '2015', who: 'Phoenix', title: '2 million WebSockets on one server', text: 'A synthetic benchmark held <b>2 million</b> connections on a single machine. The first wall was the default file-descriptor limit (<code>ulimit -n</code> of 1024); later ones were inside the framework\'s own pub/sub.', src: 2 },
      { when: '2016', who: 'LinkedIn', title: 'SSE for instant messaging', text: 'LinkedIn chose <b>Server-Sent Events</b> with the Play Framework and Akka, one actor per connection, and tuned a node to hold <b>hundreds of thousands</b> of persistent connections. They list load-balancer ephemeral ports as a limit to watch.', src: 3 },
      { when: '2020', who: 'Discord', title: 'Elixir WebSocket gateway', text: 'Elixir was picked for the WebSocket gateway. By 2020 the post reports <b>more than 12 million</b> concurrent users and <b>more than 26 million</b> WebSocket events per second sent to clients.', src: 4 },
      { when: '2020–22', who: 'Uber', title: 'RAMEN: polling → SSE → gRPC', text: 'Uber replaced app polling with a push platform, RAMEN, first on <b>SSE</b>. Because SSE is one-way, the app sent batched acknowledgements <b>every 30 seconds</b> on separate requests. In 2022 they moved to <b>gRPC bidirectional streaming</b> to acknowledge at once.', src: 5 },
      { when: '2023', who: 'Slack', title: 'Gateway and channel servers', text: 'Every Slack client keeps a <b>persistent WebSocket</b>. Stateful, in-memory <b>Gateway Servers</b> hold users\' channel subscriptions; <b>Channel Servers</b>, found through a consistent hash ring on channel id, do the fan-out.', src: 7 }
    ],
    lessons: [
      'Start with the <b>simplest transport that meets the latency need</b>. Several large systems ran on SSE or long polling for years.',
      'Number every event. <b>Resume by sequence</b> turns a dropped connection from data loss into a short delay.',
      'Treat the connection tier as its own service: stateful, drained slowly on deploy, protected from reconnect storms.',
      'One-way push hides delivery state. If you need to know an event arrived, design the <b>acknowledgement path</b> too.'
    ],
    sources: [
      { title: 'RFC 6455: The WebSocket Protocol', url: 'https://datatracker.ietf.org/doc/html/rfc6455', pub: 'IETF, December 2011' },
      { title: 'HTML Standard, 9.2 Server-sent events', url: 'https://html.spec.whatwg.org/multipage/server-sent-events.html', pub: 'WHATWG living standard' },
      { title: 'The Road to 2 Million Websocket Connections in Phoenix', url: 'https://phoenixframework.org/blog/the-road-to-2-million-websocket-connections', pub: 'Phoenix Framework blog, 2015' },
      { title: 'Instant Messaging at LinkedIn: Scaling to Hundreds of Thousands of Persistent Connections on One Machine', url: 'https://engineering.linkedin.com/blog/2016/10/instant-messaging-at-linkedin--scaling-to-hundreds-of-thousands-', pub: 'LinkedIn Engineering, 2016' },
      { title: 'Real time communication at scale with Elixir at Discord', url: 'https://elixir-lang.org/blog/2020/10/08/real-time-communication-at-scale-with-elixir-at-discord/', pub: 'Elixir blog, 2020' },
      { title: 'Uber\'s Next Gen Push Platform on gRPC', url: 'https://www.uber.com/blog/ubers-next-gen-push-platform-on-grpc/', pub: 'Uber Engineering, 2022' },
      { title: 'Uber\'s Real-Time Push Platform', url: 'https://www.uber.com/en/blog/real-time-push-platform/', pub: 'Uber Engineering, 2020' },
      { title: 'Real-time Messaging', url: 'https://slack.engineering/real-time-messaging/', pub: 'Slack Engineering, 2023' },
      { title: 'Using server-sent events', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events', pub: 'MDN Web Docs' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Polling or push', '<b>Short polling</b>: stateless, works everywhere', '<b>Persistent connection</b>: instant, no empty requests', 'Poll when updates are rare and seconds of delay are fine; push otherwise'],
      ['One-way stream', '<b>SSE</b>: plain HTTP, auto-reconnect, <code>Last-Event-ID</code>', '<b>Long polling</b>: one request per batch of events', 'SSE first; long polling as the fallback for hostile networks'],
      ['SSE or WebSocket', '<b>SSE</b>: server → client only, text', '<b>WebSocket</b>: two-way, binary, a few bytes per frame', 'WebSocket when the client also sends often (chat typing, games, cursors)'],
      ['Routing events', '<b>Topic pub/sub</b>: gateways subscribe to topics', '<b>Registry lookup</b>: send straight to the gateway holding the user', 'Pub/sub for rooms and broadcasts; registry for one-to-one delivery'],
      ['Slow consumer', '<b>Buffer and wait</b>: nothing lost, memory grows', '<b>Drop, merge or disconnect</b>: bounded memory', 'Merge for state (prices, positions); disconnect-and-resume for messages'],
      ['Newer options', '<b>fetch() streaming</b>: SSE-like with POST bodies and headers', '<b>WebTransport</b>: HTTP/3 streams and datagrams', 'fetch streaming for AI responses; WebTransport only where you control the clients']
    ]
  },
  failures: [
    { f: 'Gateway crash or deploy closes 100K connections', detect: 'Connection-count drop on one node, handshake-rate spike on the rest', fix: 'Client backoff with full jitter. Drain gateways gradually. Rate-limit handshakes and cache auth results.' },
    { f: 'Half-open connection (the phone vanished without a FIN)', detect: 'No pong within the heartbeat window', fix: 'Ping/pong every ~30 s on both sides. Close and clean the registry entry on timeout.' },
    { f: 'Proxy buffers the SSE stream or blocks the Upgrade', detect: 'Client gets no heartbeat within a few seconds of connecting', fix: 'Disable buffering headers, use TLS on 443, and fall back automatically to long polling.' },
    { f: 'Slow client: send queue grows without limit', detect: 'Per-connection queue depth, gateway heap', fix: 'Bounded queue. Merge or drop stale updates, or close the connection and let it resume from the log.' },
    { f: 'Events lost between disconnect and reconnect', detect: 'Client sees a gap in sequence numbers', fix: 'Resume from the last sequence against the event log. If the gap is older than retention, force a full resync.' },
    { f: 'Load balancer idle timeout kills quiet connections', detect: 'Connections all close at the same age (for example exactly 60 s)', fix: 'Heartbeat more often than the shortest idle timeout on the path. Raise the timeout for the real-time route.' },
    { f: 'Bus partition: a gateway stops receiving events', detect: 'Gateway-side lag against the log head; synthetic canary topic', fix: 'Gateway re-subscribes and backfills from the log by sequence. Clients never notice more than a delay.' }
  ],

  interview: [
    { q: 'Compare short polling, long polling, SSE and WebSocket.', a: '<ul><li><b>Short polling</b>: request on a timer. Simple and stateless. Latency is up to one interval, and most requests are empty.</li><li><b>Long polling</b>: the server holds the request until data exists. Near-instant, plain HTTP, but one full request per delivery.</li><li><b>SSE</b>: one never-ending HTTP response, server → client only, text, with automatic reconnect and <code>Last-Event-ID</code>.</li><li><b>WebSocket</b>: an upgraded, two-way, message-framed connection with tiny per-message overhead. You build reconnect and resume yourself.</li></ul>', lvl: 'core' },
    { q: 'How do you choose between them?', a: '<p>Ask three questions.</p><ul><li><b>How fresh?</b> If seconds of delay are fine and changes are rare, poll.</li><li><b>Which direction?</b> Server → client only: SSE. Frequent traffic both ways: WebSocket.</li><li><b>What is on the path?</b> If some users sit behind proxies that break streams, keep long polling as the fallback.</li></ul><p>Then say you would start with the simplest one that meets the latency target.</p>', fu: 'What would you use to stream an LLM answer? (SSE or fetch streaming: it is one-way and short-lived.)', lvl: 'core' },
    { q: 'Why is a WebSocket tier harder to operate than a REST tier?', a: '<p>It is <b>stateful</b>. A REST server can be killed at any time and the next request goes elsewhere. A gateway holds sockets, subscriptions and send queues in memory.</p><ul><li>Deploys must <b>drain</b> connections instead of just restarting.</li><li>Load is balanced only at connect time, so nodes become uneven.</li><li>Autoscaling follows <b>connection count and memory</b>, not requests per second.</li><li>A crash makes every client reconnect at once.</li></ul>', lvl: 'core' },
    { q: 'A user is on gateway 7. An event for them is produced on some app server. How does it get there?', a: '<p>Two standard designs.</p><ul><li><b>Pub/sub by topic</b>: the app publishes to <code>user:42</code>. Gateway 7 subscribed to that topic when the user connected, so the bus delivers it there. No lookup needed.</li><li><b>Registry lookup</b>: a store maps <code>user → gateway</code>. The sender reads it and calls gateway 7 directly.</li></ul><p>Pub/sub is simpler and handles rooms and broadcasts. The registry is still useful for presence and for deciding to send a mobile push instead.</p>', lvl: 'core' },
    { q: 'How do you avoid losing events when a connection drops?', a: '<p>Give every event a <b>sequence number per topic</b> and keep events in a log for a while. The client stores the last sequence it processed.</p><p>On reconnect it sends that number (<code>Last-Event-ID</code> for SSE, a <code>resume</code> message for WebSocket). The gateway replays everything after it, then goes live. The client ignores sequences it has already seen, so delivery is <b>at-least-once with de-duplication</b>. If the gap is older than the log, the server tells the client to reload a snapshot.</p>', fu: 'Where does the race between replay and live events hide? (Subscribe to live first, then replay, and de-duplicate by sequence.)', lvl: 'core' },
    { q: 'What is a reconnect storm and how do you prevent it?', a: '<p>When a gateway dies, all its clients reconnect in the same second. The handshakes (TCP, TLS, auth, re-subscribe, replay) can overload the remaining fleet, which drops more connections, which reconnect too.</p><p>Prevent it with <b>exponential backoff plus full jitter</b> on clients, <b>gradual draining</b> on deploys, handshake rate limits, spare capacity for losing a node, and cheap resumes.</p>', lvl: 'deep' },
    { q: 'How many connections fit on one server, and what limits it?', a: '<p>Not the 65,535 port myth: a connection is identified by the four values (client IP, client port, server IP, server port), so one listening port accepts millions.</p><p>The real limits are <b>file descriptors</b>, <b>memory per connection</b> (kernel buffers, TLS state, your objects) and CPU for heartbeats and fan-out. Hundreds of thousands per node is common in published designs; benchmarks go to millions. A proxy in front can run out of <b>ephemeral ports</b> towards one backend, which is where the port limit does bite.</p>', lvl: 'deep' },
    { q: 'What does back-pressure mean here, and what do you do about a slow client?', a: '<p>TCP stops accepting bytes when the client does not read. The gateway\'s write then blocks or its buffer grows. If you buffer without limit, slow clients use up the heap.</p><p>Give each connection a <b>bounded queue</b>. When it fills: for state-like data (prices, positions) keep only the latest value; for messages, close the connection and let the client resume from the log. Never let one connection block the thread that serves others.</p>', lvl: 'deep' },
    { q: 'What goes wrong with load balancers and proxies?', a: '<ul><li><b>Idle timeouts</b> close quiet connections: send heartbeats more often than the shortest timeout.</li><li><b>Response buffering</b> delays SSE: turn it off for that route.</li><li><b>Missing Upgrade support</b> breaks WebSocket: use TLS on 443 and a fallback.</li><li><b>Round-robin per request</b> is meaningless for long connections: balance by least connections.</li><li><b>Sticky sessions</b> are needed for long polling if the gateway keeps per-client state between requests.</li></ul>', lvl: 'deep' },
    { q: 'How is mobile different from the browser?', a: '<p>The radio is the cost. Every heartbeat wakes it, so intervals are longer and tuned per network. The OS suspends background apps and kills their sockets, so a closed app is reached through <b>APNs or FCM</b>, not your own connection.</p><p>Networks change (Wi-Fi to cellular), so reconnect and resume happen constantly and must be cheap. Batch small updates instead of sending many tiny frames.</p>', lvl: 'core' },
    { q: 'Does HTTP/2 or HTTP/3 change the picture?', a: '<p>Yes, a little. HTTP/2 <b>multiplexes</b> many streams on one connection, so the six-connections-per-origin limit for SSE goes away and polling requests get cheaper through header compression.</p><p>WebSocket can be carried over an HTTP/2 stream (RFC 8441). <b>WebTransport</b> over HTTP/3 adds several independent streams and unreliable datagrams, which avoids head-of-line blocking; it suits games and media but is not yet a safe default everywhere. gRPC streaming is the usual choice between services and in native apps.</p>', lvl: 'deep' },
    { q: 'How would you authenticate a long-lived connection?', a: '<p>Check a short-lived token at connect time. Browsers cannot set headers on <code>new WebSocket()</code>, so send the token in the first message or use a cookie, and check the <code>Origin</code> header to stop cross-site hijacking.</p><p>Because the connection outlives the token, re-check on a timer or let the client send a refreshed token on the socket. Close the connection when the session is revoked.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Spring Boot: SSE endpoint with resume', lang: 'java',
      code: `@RestController
public class StreamController {
  private final Map<String, Set<SseEmitter>> byTopic = new ConcurrentHashMap<>();
  private final EventLog log;                        // append-only, seq per topic

  public StreamController(EventLog log) { this.log = log; }

  @GetMapping(path = "/v1/stream/{topic}", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  public SseEmitter stream(@PathVariable String topic,
      @RequestHeader(name = "Last-Event-ID", required = false) Long lastId) throws IOException {
    SseEmitter em = new SseEmitter(0L);              // 0 = no server-side timeout
    Set<SseEmitter> subs = byTopic.computeIfAbsent(topic, t -> ConcurrentHashMap.newKeySet());
    em.onCompletion(() -> subs.remove(em));
    em.onError(e -> subs.remove(em));
    em.send(SseEmitter.event().reconnectTime(2000).comment("connected"));
    subs.add(em);                                    // go live first ...
    if (lastId != null) {                            // ... then replay the gap
      for (Event e : log.after(topic, lastId)) send(em, e);
    }
    return em;
  }

  /** Called by the pub/sub listener (Redis, NATS, Kafka) on every gateway. */
  public void onEvent(String topic, Event e) {
    for (SseEmitter em : byTopic.getOrDefault(topic, Set.of())) {
      try { send(em, e); } catch (IOException | IllegalStateException ex) { em.completeWithError(ex); }
    }
  }

  private void send(SseEmitter em, Event e) throws IOException {
    em.send(SseEmitter.event().id(Long.toString(e.seq())).name(e.type()).data(e.json()));
  }

  @Scheduled(fixedRate = 15_000)                     // heartbeat: keeps proxies from closing the stream
  void heartbeat() {
    byTopic.values().forEach(subs -> subs.forEach(em -> {
      try { em.send(SseEmitter.event().comment("hb")); } catch (Exception ex) { em.completeWithError(ex); }
    }));
  }
}`,
      note: '<code>EventLog</code> and <code>Event</code> are your own types. Subscribing before the replay means an event can arrive twice, so the client ignores any <code>id</code> it has already seen. On Spring MVC each emitter holds no thread while idle; with Java 21 set <code>spring.threads.virtual.enabled=true</code>. Needs <code>@EnableScheduling</code>.'
    },
    {
      title: 'Browser: WebSocket with jittered backoff and resume', lang: 'js',
      code: `function connect(url, onEvent) {
  let seq = Number(localStorage.getItem('seq') || 0);
  let attempt = 0, ws, timer;

  function open() {
    ws = new WebSocket(url);                       // wss:// in production
    ws.onopen = () => {
      attempt = 0;
      ws.send(JSON.stringify({ op: 'resume', seq }));   // "I have everything up to seq"
      timer = setInterval(() => ws.send('{"op":"ping"}'), 25000);
    };
    ws.onmessage = (m) => {
      const e = JSON.parse(m.data);
      if (e.op === 'pong') return;
      if (e.op === 'resync') { seq = e.seq; return onEvent({ type: 'reload' }); }
      if (e.seq <= seq) return;                    // duplicate after a resume
      seq = e.seq;
      localStorage.setItem('seq', String(seq));
      onEvent(e);
    };
    ws.onclose = () => {
      clearInterval(timer);
      const cap = Math.min(30000, 500 * 2 ** attempt++);
      setTimeout(open, Math.random() * cap);       // full jitter: spread the herd
    };
  }
  open();
}`,
      note: 'With SSE the browser does the reconnect and sends <code>Last-Event-ID</code> for you. With WebSocket all of this is application code.'
    },
    {
      title: 'Python (FastAPI): long-poll endpoint', lang: 'python',
      code: `import asyncio
from fastapi import FastAPI, Response

app = FastAPI()
log: list[dict] = []                    # in production: Redis Streams or Kafka
changed = asyncio.Condition()

def head() -> int:
    return log[-1]["seq"] if log else 0

@app.get("/v1/events")
async def poll(since: int = 0, wait: float = 25.0):
    try:
        async with changed:             # hold the request until there is news
            await asyncio.wait_for(changed.wait_for(lambda: head() > since), timeout=wait)
    except asyncio.TimeoutError:
        return Response(status_code=204)   # nothing new: the client asks again at once
    events = [e for e in log if e["seq"] > since]
    return {"events": events, "next": head()}

async def publish(payload: dict) -> None:
    async with changed:
        log.append({"seq": head() + 1, **payload})
        changed.notify_all()            # wake every waiting request`,
      note: 'Keep <code>wait</code> below the idle timeout of every proxy on the path. The <code>since</code> cursor is what makes a lost response harmless: the client simply asks for the same range again.'
    }
  ],

  related: ['chat', 'notifications', 'collab-editing', 'live-streaming', 'message-queue', 'distributed-counter', 'metrics-tsdb']
});
