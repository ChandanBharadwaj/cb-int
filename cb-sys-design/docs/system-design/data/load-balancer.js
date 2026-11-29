SD.register({
  slug: 'load-balancer',
  domain: 1,
  title: 'Load Balancer',
  examples: 'NGINX, HAProxy, Envoy, AWS ELB, Google Maglev',
  tagline: 'One address in front of many servers. It <b>spreads requests</b>, <b>stops sending traffic to broken servers</b>, and must <b>never be the single point of failure</b> itself.',
  tldr: {
    problem: 'One server cannot carry all the traffic, and any server can die or be redeployed at any moment. Clients should not need to know which servers exist.',
    idea: 'Put a <b>balancer</b> between clients and a pool of servers. It picks a healthy server for each connection or request, using an algorithm such as <b>least connections</b> or <b>power of two choices</b>, and watches server health continuously.',
    insight: 'Big systems use <b>two tiers</b>: a simple, very fast <b>layer-4</b> tier that only forwards packets (made highly available with anycast, ECMP and consistent hashing), in front of a smart <b>layer-7</b> tier that terminates TLS and routes by URL.',
    numbers: [
      { v: '65,537', l: 'a common Maglev lookup-table size, the prime above 2¹⁶ (implementations)' },
      { v: '2', l: 'random candidates compared by "power of two choices"' },
      { v: '5', l: 'consecutive 5xx before Envoy ejects a host (default)' }
    ]
  },

  intro: {
    what: 'A load balancer is a server (or a small fleet of them) that receives traffic on one public address and passes each request to one of many identical backend servers. It keeps a list of which backends are healthy, and it hides them from the clients.',
    analogy: {
      icon: '🛒',
      title: 'The person who directs you to a checkout lane',
      text: 'In a busy supermarket a staff member stands at the head of the queue and points each shopper to a lane. They skip lanes that are closed, favour the shortest ones, and let a cashier finish the current customer before closing a lane. Shoppers never choose a lane themselves. If only one person does this job and goes on break, nobody gets served, so a real store needs more than one. The analogy is loose in one way: a balancer usually cannot see how long a request will take.'
    },
    problem: 'You have ten copies of your app. Clients have one hostname. Without something in the middle, some servers sit idle while others are overloaded, a crashed server keeps receiving requests, and every deploy drops connections. <b>Which server should get this request, right now?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Publish every server in DNS',
        text: 'The simplest approach lists all server addresses in <b>DNS</b>, the internet\'s name directory. Each client looks up the name, gets the list, and picks one. No extra machine is needed.',
        scene: {
          nodes: [
            { id: 'c', label: 'Clients', sub: 'look up the name', kind: 'client', at: [210, 0] },
            { id: 's1', label: 'Server 1', sub: '10.0.0.1', kind: 'service', at: [70, 130] },
            { id: 's2', label: 'Server 2', sub: '10.0.0.2', kind: 'service', at: [210, 130] },
            { id: 's3', label: 'Server 3', sub: '10.0.0.3', kind: 'service', at: [350, 130] }
          ],
          edges: [{ from: 'c', to: 's1' }, { from: 'c', to: 's2' }, { from: 'c', to: 's3' }],
          flow: [['c>s1', 'c>s2', 'c>s3']]
        }
      },
      {
        stage: 'breaks',
        title: 'Dead servers keep getting traffic',
        text: 'Clients and resolvers <b>cache</b> DNS answers. When server 2 dies, many clients keep trying it for minutes. DNS also knows nothing about load: one server can be swamped while another is idle, and removing a server for a deploy cuts off its users.',
        scene: {
          nodes: [
            { id: 'c', label: 'Clients', sub: 'cached DNS answer', kind: 'client', at: [210, 0] },
            { id: 's1', label: 'Server 1', sub: 'overloaded', kind: 'service', at: [70, 130] },
            { id: 's2', label: 'Server 2', sub: 'crashed', kind: 'service', at: [210, 130] },
            { id: 's3', label: 'Server 3', sub: 'idle', kind: 'service', at: [350, 130] }
          ],
          edges: [{ from: 'c', to: 's1' }, { from: 'c', to: 's2' }, { from: 'c', to: 's3' }],
          flow: [['c>s1', 'c>s2']],
          err: ['s2'], warn: ['s1'],
          badges: { s2: ['errors', 'err'], s1: ['hot', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'One address, a balancer, and health checks',
        text: 'Clients talk to <b>one stable address</b>. The balancer probes every server, removes failed ones within seconds, and sends each request to a server with spare capacity. A <b>second balancer</b> stands ready so the balancer is not the weak point.',
        scene: {
          nodes: [
            { id: 'c', label: 'Clients', sub: 'one address', kind: 'client', at: [210, 0] },
            { id: 'lb', label: 'Load balancer', sub: 'pick + health check', kind: 'edge', at: [140, 110] },
            { id: 'lb2', label: 'Standby', sub: 'takes over', kind: 'edge', at: [300, 110] },
            { id: 's1', label: 'Server 1', sub: 'healthy', kind: 'service', at: [70, 220] },
            { id: 's2', label: 'Server 2', sub: 'removed', kind: 'service', at: [210, 220] },
            { id: 's3', label: 'Server 3', sub: 'healthy', kind: 'service', at: [350, 220] }
          ],
          edges: [{ from: 'c', to: 'lb' }, { from: 'lb', to: 's1' }, { from: 'lb', to: 's3' }, { from: 'lb', to: 's2', dashed: true }, { from: 'lb', to: 'lb2', dashed: true, bidi: true }],
          flow: ['c>lb', ['lb>s1', 'lb>s3']],
          ok: ['s1', 's3'], warn: ['s2'],
          badges: { s2: ['ejected', 'warn'], lb: ['2 healthy', 'ok'] }
        }
      }
    ],
    usedBy: ['NGINX', 'HAProxy', 'Envoy', 'AWS Elastic Load Balancing', 'Google Cloud Load Balancing (Maglev)', 'Cloudflare (Unimog)', 'Meta (Katran)'],
    whenToUse: [
      'More than one copy of a service runs, which should be nearly always',
      'You need to deploy, scale or lose servers <b>without clients noticing</b>',
      'You want one place to terminate TLS and spread traffic across zones'
    ],
    whenNot: [
      'You need authentication, quotas and per-API routing: that is an <a href="api-gateway.html">API Gateway</a>, which usually sits behind a load balancer. Limits belong in a <a href="rate-limiter.html">rate limiter</a>',
      'The content is static files for a global audience: put a <a href="cdn.html">CDN</a> in front instead',
      'You are choosing between whole regions with separate data: see <a href="multi-region.html">Multi-Region Active-Active</a>'
    ],
    glossary: [
      { term: 'Backend', def: 'One of the identical servers behind the balancer. Also called an upstream, target or endpoint.' },
      { term: 'Virtual IP (VIP)', def: 'The single address clients connect to. It belongs to the balancer, not to any backend.' },
      { term: 'Layer 4 / Layer 7', def: 'Layer 4 balancing sees only IP addresses and ports. Layer 7 balancing reads the HTTP request.' },
      { term: 'Health check', def: 'A periodic probe that decides whether a backend should receive traffic.' },
      { term: 'Connection draining', def: 'Letting in-flight requests finish on a backend that is being removed, while sending it nothing new.' },
      { term: 'TLS termination', def: 'Decrypting HTTPS at the balancer, so it can read the request and backends are spared the handshake work.' },
      { term: 'Sticky session', def: 'Sending the same client to the same backend every time.' },
      { term: 'Anycast', def: 'Announcing one IP address from many machines or locations, so the network delivers each packet to a nearby one.' }
    ]
  },

  requirements: {
    functional: [
      'Expose one stable address for a pool of backends',
      'Distribute connections or requests with a chosen algorithm',
      'Detect unhealthy backends and stop routing to them',
      'Add and remove backends with no dropped requests (draining)',
      'Terminate TLS and route by host, path or header (layer 7)',
      'Optional session affinity'
    ],
    nonFunctional: [
      'Adds well under 1 ms (layer 4) or a few ms (layer 7)',
      'No single point of failure in the balancer tier',
      'Losing one balancer node must not break existing connections',
      'Failed backend removed within seconds',
      'Scales horizontally to millions of connections',
      'Config changes apply without restarts'
    ],
    outOfScope: ['Authentication and API quotas (see API Gateway)', 'Caching responses (see CDN)', 'Cross-region data replication (see Multi-Region)', 'DDoS scrubbing']
  },

  calculator: {
    inputs: [
      { id: 'rps', label: 'Requests per second (peak)', min: 100, max: 2000000, value: 50000, log: true },
      { id: 'lat', label: 'Average response time', min: 5, max: 2000, value: 80, unit: 'ms', log: true },
      { id: 'kb', label: 'Average response size', min: 1, max: 2000, value: 30, unit: 'KB', log: true },
      { id: 'cap', label: 'One backend handles', min: 50, max: 5000, value: 400, unit: 'rps', log: true },
      { id: 'rpc', label: 'Requests per client connection', min: 1, max: 200, value: 20 },
      { id: 'hc', label: 'Health-check interval', min: 1, max: 30, value: 5, unit: 's' }
    ],
    outputs: [
      { label: 'Backends needed (60% target load)', f: (v) => Math.ceil(v.rps / (v.cap * 0.6)) },
      { label: 'Requests in flight (rate × time)', f: (v) => Math.round(v.rps * v.lat / 1000) },
      { label: 'Response bandwidth', fmt: 'bits', f: (v) => v.rps * v.kb * 1000 * 8 },
      { label: 'New TLS handshakes per second', f: (v) => Math.round(v.rps / v.rpc) },
      { label: 'L7 proxy nodes (~20K rps each, N+1)', f: (v) => Math.ceil(v.rps / 20000) + 1 },
      { label: 'Health probes per second (all proxies)', f: (v) => Math.round(Math.ceil(v.rps / (v.cap * 0.6)) * (Math.ceil(v.rps / 20000) + 1) / v.hc) }
    ],
    note: 'The 20K rps per proxy node and 60% target load are <em>estimates</em> for sizing practice. Note the handshake number: keeping client connections alive cuts the most expensive work the balancer does. Note also that probes grow with <b>backends × proxies</b>, which is why large fleets move health checking to a shared control plane.'
  },

  api: [
    { m: 'GET', p: '/actuator/health/readiness', d: 'Readiness probe. Returns <code>200</code> when this instance can serve traffic and <code>503</code> while starting or draining. The balancer routes on this.' },
    { m: 'GET', p: '/actuator/health/liveness', d: 'Liveness probe. Tells the orchestrator whether to <b>restart</b> the process. Do not use it for routing, and do not make it depend on the database.' },
    { m: 'RPC', p: 'EndpointDiscovery.StreamEndpoints', d: 'The control plane pushes the current backend list, weights and zones to every proxy (Envoy xDS). No reload needed.' },
    { m: 'POST', p: '/healthcheck/fail', d: 'Envoy admin endpoint: make this proxy fail its own health checks so the tier in front drains it before shutdown.' },
    { m: 'GET', p: 'X-Forwarded-For / PROXY protocol', d: 'How the backend learns the real client address. An L7 proxy adds a header; an L4 proxy can prepend a PROXY protocol line to the TCP stream.' }
  ],
  dataModel: [
    { name: 'endpoints', store: 'In memory in each proxy, pushed by service discovery', fields: [['address:port', 'string', 'pk'], ['zone', 'string', 'idx'], ['weight', 'int'], ['health', 'healthy | ejected | draining'], ['active_requests', 'int'], ['ewma_latency_ms', 'float']], note: 'Everything the algorithm needs. Counters are local to each proxy, so every proxy has a slightly different view.' },
    { name: 'connection_table', store: 'L4 balancer memory (per node)', fields: [['5-tuple', 'src ip, src port, dst ip, dst port, proto', 'pk'], ['backend', 'address'], ['last_seen', 'ts']], note: 'Keeps an existing TCP flow on its backend even when the backend set changes. It is a cache: a consistent hash gives the same answer on any node.' },
    { name: 'lookup_table', store: 'L4 balancer memory, identical on every node', fields: [['slot', '0 … M-1 (M prime)', 'pk'], ['backend', 'address']], note: 'Maglev-style consistent hashing: <code>backend = table[hash(5-tuple) mod M]</code>. Built so backends get equal shares and few slots change when one backend leaves.' }
  ],

  architecture: {
    title: 'Two-tier load balancing in one region',
    nodes: [
      { id: 'user', label: 'Clients', sub: 'browsers · apps', kind: 'client', wide: [90, 220], tall: [105, 0], tip: 'Resolve one hostname and connect to one virtual IP.' },
      { id: 'dns', label: 'DNS / GSLB', sub: 'pick a region', kind: 'external', wide: [90, 60], tall: [315, 0], tip: 'Global server load balancing: answers with the address of a nearby, healthy region. Limited by DNS caching.' },
      { id: 'regb', label: 'Region B', sub: 'same stack', kind: 'external', wide: [280, 60], tall: [315, 105], tip: 'Another full copy of this picture. DNS or anycast steers users between regions.' },
      { id: 'rtr', label: 'Edge router', sub: 'anycast VIP · ECMP', kind: 'edge', wide: [280, 220], tall: [105, 105], tip: 'Each L4 balancer announces the VIP with BGP. The router spreads flows across them with equal-cost multi-path (ECMP) hashing.' },
      { id: 'l4a', label: 'L4 balancer 1', sub: 'consistent hash', kind: 'edge', wide: [470, 115], tall: [105, 210], tip: 'Forwards packets without terminating TCP. Picks an L7 proxy by hashing the 5-tuple into a shared lookup table, so any L4 node makes the same choice.' },
      { id: 'l4b', label: 'L4 balancer 2', sub: 'consistent hash', kind: 'edge', wide: [470, 325], tall: [315, 210], tip: 'Identical and active at the same time. Lose one and the router sends its flows to the others.' },
      { id: 'l7a', label: 'L7 proxy 1', sub: 'TLS · routing · retries', kind: 'service', wide: [660, 115], tall: [105, 315], tip: 'Terminates TLS and HTTP. Routes by host and path, picks a backend per request, retries, and enforces timeouts. Envoy, NGINX or HAProxy.' },
      { id: 'l7b', label: 'L7 proxy 2', sub: 'TLS · routing · retries', kind: 'service', wide: [660, 325], tall: [315, 315], tip: 'Stateless and interchangeable with proxy 1.' },
      { id: 'hc', label: 'Health + discovery', sub: 'endpoint list', kind: 'compute', wide: [660, 430], tall: [350, 525], tip: 'Knows which backends exist and their health, and pushes that to every proxy. Kubernetes endpoints, Consul, or an xDS control plane.' },
      { id: 's1', label: 'App server 1', sub: 'zone a', kind: 'compute', wide: [850, 60], tall: [70, 420], tip: 'A stateless backend. Exposes a readiness endpoint.' },
      { id: 's2', label: 'App server 2', sub: 'zone b', kind: 'compute', wide: [850, 220], tall: [210, 420], tip: 'A stateless backend. Exposes a readiness endpoint.' },
      { id: 's3', label: 'App server 3', sub: 'zone c', kind: 'compute', wide: [850, 380], tall: [350, 420], tip: 'A stateless backend. Exposes a readiness endpoint.' }
    ],
    edges: [
      { from: 'user', to: 'dns', dashed: true },
      { from: 'dns', to: 'regb', dashed: true },
      { from: 'user', to: 'rtr' },
      { from: 'rtr', to: 'l4a' },
      { from: 'rtr', to: 'l4b' },
      { from: 'l4a', to: 'l7a' },
      { from: 'l4a', to: 'l7b' },
      { from: 'l4b', to: 'l7a' },
      { from: 'l4b', to: 'l7b' },
      { from: 'l7a', to: 's1' },
      { from: 'l7a', to: 's2' },
      { from: 'l7b', to: 's2' },
      { from: 'l7b', to: 's3' },
      { from: 'hc', to: 's3', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'req', title: 'One HTTPS request, end to end', tone: 'ok',
      steps: [
        { text: 'The client resolves the hostname. <b>DNS-based global balancing</b> answers with the virtual IP of a nearby healthy region.', flow: ['user>dns'], badges: { dns: 'VIP 203.0.113.10' } },
        { text: 'The first packet reaches the edge router. Several L4 balancers announce the same VIP, and the router picks one by hashing the packet\'s addresses and ports (<b>ECMP</b>).', flow: ['user>rtr', 'rtr>l4a'], badges: { rtr: 'hash → path 1' } },
        { text: 'The <b>L4 balancer</b> does not open the packet. It hashes the 5-tuple into its lookup table, picks an L7 proxy, and forwards the packet. Every packet of this connection takes the same path.', flow: ['l4a>l7b'], badges: { l4a: 'slot 4021 → proxy 2' } },
        { text: 'The <b>L7 proxy</b> completes the TCP and TLS handshakes, reads the HTTP request, and matches host and path to a backend pool.', nodes: ['l7b'], badges: { l7b: 'TLS done · /api/orders' } },
        { text: 'It picks a backend with <b>power of two choices</b>: two random healthy servers, take the one with fewer requests in flight. The request goes out on a pooled connection.', flow: ['l7b>s3'], ok: ['s3'], badges: { s3: ['2 vs 5 in flight', 'ok'] }, tone: 'ok' },
        { text: 'The response returns through the proxy, which adds nothing but a few hundred microseconds. The client connection stays open for the next request.', flow: ['s3>l7b', 'l7b>user'], tone: 'ok' }
      ]
    },
    {
      id: 'dead', title: 'A backend dies', tone: 'err',
      steps: [
        { text: 'App server 2 crashes. The proxies do not know yet and keep choosing it.', flow: ['l7a>s2'], err: ['s2'], badges: { s2: ['connection refused', 'err'] }, tone: 'err' },
        { text: '<b>Retry</b>: the request is idempotent and failed before any response, so the proxy sends it to a different backend. The client sees a slightly slower success.', flow: ['l7a>s1'], ok: ['s1'], badges: { l7a: 'retry 1 of 1' }, tone: 'ok' },
        { text: '<b>Passive check (outlier detection)</b>: after 5 consecutive failures the proxy ejects server 2 from its own pool for 30 s. This reacts in about a second under load.', nodes: ['l7a', 'l7b'], warn: ['s2'], badges: { s2: ['ejected', 'warn'] }, tone: 'warn' },
        { text: '<b>Active check</b>: the probe to the readiness endpoint fails three times in a row. Discovery marks the server unhealthy and tells every proxy.', flow: ['hc>s2'], nodes: ['l7a', 'l7b'], err: ['s2'], badges: { hc: '3 × timeout' } },
        { text: 'Traffic now flows only to servers 1 and 3. When server 2 comes back and passes two probes, it re-enters with a <b>slow start</b> so it is not flooded while its caches are cold.', flow: [['l7a>s1', 'l7b>s3']], ok: ['s1', 's3'], tone: 'ok' }
      ]
    },
    {
      id: 'drain', title: 'Deploy with connection draining', tone: 'info',
      steps: [
        { text: 'A rolling deploy wants to replace app server 3. The orchestrator sends it a termination signal.', nodes: ['s3'], badges: { s3: 'SIGTERM' } },
        { text: 'The app flips its <b>readiness</b> endpoint to 503 and keeps serving. It does not exit yet.', flow: ['hc>s3'], warn: ['s3'], badges: { s3: ['readiness 503', 'warn'] }, tone: 'warn' },
        { text: 'Proxies learn that server 3 is <b>draining</b>. They stop sending new requests and add <code>Connection: close</code> or an HTTP/2 GOAWAY so clients move away.', nodes: ['hc', 'l7a', 'l7b'], badges: { l7b: 'no new requests' } },
        { text: 'Requests already in flight are allowed to finish, up to a deadline such as 30 s.', flow: ['s3>l7b'], ok: ['s3'], badges: { s3: '4 in flight → 0' } },
        { text: 'Only then does the process exit. The new version starts, passes readiness, and joins the pool. <b>No request was dropped.</b>', flow: ['l7b>s3'], ok: ['s3'], badges: { s3: ['v2 ready', 'ok'] }, tone: 'ok' }
      ]
    },
    {
      id: 'l4down', title: 'An L4 balancer dies mid-connection', tone: 'err',
      steps: [
        { text: 'A long download is flowing through L4 balancer 1 to L7 proxy 2.', flow: ['user>rtr', 'rtr>l4a', 'l4a>l7b'], badges: { l4a: 'flow → proxy 2' } },
        { text: 'L4 balancer 1 loses power. Its BGP session drops and the router removes that path within seconds.', nodes: ['l4a', 'rtr'], err: ['l4a'], badges: { l4a: ['down', 'err'], rtr: 'withdraw route' }, tone: 'err' },
        { text: 'The router now sends this flow\'s packets to L4 balancer 2, which has <b>never seen this connection</b> and has no entry in its connection table.', flow: ['user>rtr', 'rtr>l4b'], hidden: ['l4a'], warn: ['l4b'], badges: { l4b: ['unknown flow', 'warn'] }, tone: 'warn' },
        { text: 'Balancer 2 runs the same <b>consistent hash</b> over the same lookup table and gets the same answer: proxy 2. The packet arrives where the TCP state lives. The download continues.', flow: ['l4b>l7b'], hidden: ['l4a'], ok: ['l7b'], badges: { l4b: ['same slot → proxy 2', 'ok'] }, tone: 'ok' },
        { text: 'Without consistent hashing, balancer 2 might have picked proxy 1, which would answer with a TCP reset. This is the reason Maglev, Katran and GLB all hash consistently.', nodes: ['l7a'], hidden: ['l4a'], badges: { l7a: 'would be RST' } }
      ]
    },
    {
      id: 'skew', title: 'Scale: uneven load and long-lived connections', tone: 'warn',
      steps: [
        { text: 'App server 1 sits on a noisy host and is three times slower. <b>Round robin</b> still gives it a third of the requests, so its queue grows while the others are idle.', flow: [['l7a>s1', 'l7a>s2']], warn: ['s1'], badges: { s1: ['40 in flight', 'warn'], s2: '3 in flight' }, tone: 'warn' },
        { text: 'Switch to <b>least requests</b> or <b>power of two choices</b>. A slow server holds requests longer, so it shows a higher count and is chosen less often. The load evens out without knowing why it was slow.', flow: [['l7a>s2', 'l7b>s3']], ok: ['s2', 's3'], badges: { s1: '6 in flight' }, tone: 'ok' },
        { text: 'A different trap: gRPC and HTTP/2 clients open <b>one long-lived connection</b> and send thousands of requests on it. An L4 balancer balances connections, so one backend can get all of a heavy client\'s work.', flow: ['rtr>l4a', 'l4a>l7a', 'l7a>s1'], warn: ['s1'], badges: { s1: ['1 conn, 5K rps', 'warn'] }, tone: 'warn' },
        { text: 'Fix it at <b>layer 7</b>: the proxy terminates the connection and balances each <b>request</b>. Also cap connection age so clients reconnect and re-spread after a scale-out.', flow: [['l7a>s1', 'l7a>s2']], ok: ['l7a'], badges: { l7a: ['per-request', 'ok'] }, tone: 'ok' }
      ]
    }
  ],

  knobs: {
    intro: 'Build a balancer tier. The diagram shows the nodes your choice needs. Scores are illustrative but follow how these systems behave.',
    controls: [
      { id: 'layer', label: 'Where balancing happens', type: 'seg', value: 'l7', options: [
        { v: 'l4', l: 'L4 only' }, { v: 'l7', l: 'L7 only' }, { v: 'both', l: 'L4 + L7 tiers' }] },
      { id: 'algo', label: 'Algorithm', type: 'seg', value: 'rr', options: [
        { v: 'rr', l: 'Round robin' }, { v: 'lc', l: 'Least conn' }, { v: 'p2c', l: 'Two choices' }, { v: 'hash', l: 'Consistent hash' }] },
      { id: 'slow', label: 'Speed of the slowest backend', type: 'range', min: 25, max: 100, step: 5, value: 100, unit: '%' },
      { id: 'health', label: 'Health checking', type: 'seg', value: 'active', options: [
        { v: 'active', l: 'Active probes (5 s)' }, { v: 'both', l: '+ outlier ejection' }] },
      { id: 'ha', label: 'Balancer availability', type: 'seg', value: 'single', options: [
        { v: 'single', l: 'Single node' }, { v: 'ap', l: 'Active-passive' }, { v: 'any', l: 'Anycast + ECMP' }] }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      const l4 = s.layer === 'l4', l7 = s.layer === 'l7', both = s.layer === 'both';
      const sl = s.slow / 100;
      let spread;
      if (s.algo === 'rr') spread = [sl >= 0.9 ? 'even when backends are equal' : 'slow backend queues up', c01(0.9 * sl * sl + 0.05)];
      else if (s.algo === 'hash') spread = [sl >= 0.9 ? 'depends on key popularity' : 'ignores load: slow backend queues up', c01(0.6 * sl)];
      else if (l4) spread = ['balances connections, not requests', 0.6];
      else spread = [s.algo === 'lc' ? 'adapts to slow backends' : 'adapts, no herding', s.algo === 'lc' ? 0.88 : 0.92];
      const feat = l4 ? ['IP and port only', 0.25] : ['host, path, headers, retries, TLS', 0.95];
      const aff = s.algo === 'hash' ? ['same key → same backend, ~1/N moves on change', 0.9] : l4 ? ['none', 0.3] : ['cookie stickiness if needed', 0.55];
      const det = s.health === 'active' ? ['≈ 15 s (3 failed probes × 5 s)', 0.35] : l4 ? ['≈ seconds, TCP failures only', 0.65] : ['≈ 1 s (5 consecutive 5xx)', 0.92];
      let av = { single: ['single point of failure', 0.05], ap: ['failover in seconds, standby idle', 0.7], any: ['all nodes active, lose 1/N capacity', 0.95] }[s.ha];
      if (s.ha === 'any' && l7) av = ['all active, but ECMP reshuffle resets connections', 0.7];
      const thr = l4 ? ['packet forwarding: very high', 0.95] : l7 ? ['terminates TCP + TLS: moderate', 0.55] : ['L4 absorbs volume, L7 scales out', 0.85];
      const cx = (both ? 3 : 1) + (s.algo === 'hash' ? 1 : 0) + (s.health === 'both' ? 1 : 0) + { single: 0, ap: 1, any: 3 }[s.ha];
      const metrics = [
        { k: 'Load spread', v: spread[0], s: spread[1], hint: 'slowest backend at ' + s.slow + '%' },
        { k: 'Routing features', v: feat[0], s: feat[1] },
        { k: 'Affinity', v: aff[0], s: aff[1] },
        { k: 'Failure detection', v: det[0], s: det[1] },
        { k: 'Balancer availability', v: av[0], s: av[1] },
        { k: 'Throughput per node', v: thr[0], s: thr[1] },
        { k: 'Complexity', v: cx <= 2 ? 'low' : cx <= 4 ? 'moderate' : cx <= 6 ? 'high' : 'very high', s: c01(1 - (cx - 1) / 8) }
      ];
      const notes = [];
      if (s.algo === 'rr' && sl < 0.9) notes.push('Round robin sends the slow backend the same share as the others. Use weights if you know the capacity, or a load-aware algorithm if you do not.');
      if (s.algo === 'lc' && !l4) notes.push('With many independent proxies, strict least-connections can <b>herd</b>: they all see the same "emptiest" backend and pile onto it. Two random choices avoids that.');
      if (s.algo === 'p2c') notes.push('Pick two backends at random, send to the less loaded. Nearly as good as checking all of them, with O(1) work and no shared state.');
      if (s.algo === 'hash') notes.push('Use hashing when the backend holds per-key state: caches, shards, sticky sessions. Add <b>bounded loads</b> so a popular key cannot overload one node.');
      if (l4) notes.push('L4 cannot see HTTP. One HTTP/2 or gRPC connection with thousands of requests counts as one unit of load.');
      if (s.ha === 'any' && l7) notes.push('When the set of proxies changes, the router\'s ECMP hash sends existing flows to proxies that do not hold their TCP state. A consistent-hashing L4 tier in between fixes this.');
      if (s.ha === 'ap') notes.push('Two nodes share a floating IP with VRRP (keepalived). Simple, but capacity is one node and the standby must be tested regularly.');
      if (s.health === 'active') notes.push('Between probes the balancer keeps sending to a dead backend. Retries hide some of it; outlier ejection closes the gap.');
      let verdict;
      if (s.ha === 'single') verdict = '❌ <b>The balancer is a single point of failure.</b> Everything behind it is redundant and the front door is not.';
      else if ((s.algo === 'rr' || s.algo === 'hash') && sl < 0.6) verdict = '⚠ <b>One slow backend is hurting tail latency.</b> This algorithm ignores load. Switch to least connections or two choices.';
      else if (both && s.ha === 'any' && (s.algo === 'p2c' || s.algo === 'lc') && s.health === 'both') verdict = '✅ <b>The large-scale pattern:</b> anycast and ECMP into a consistent-hashing L4 tier, then L7 proxies that balance per request and eject outliers.';
      else if (s.ha === 'any' && l7) verdict = '⚠ <b>Anycast straight onto L7 proxies.</b> Works until the proxy set changes, then live connections reset. Add the L4 tier.';
      else if (l7 && s.ha === 'ap' && s.algo !== 'hash') verdict = '👍 <b>A solid default for most companies</b>, and roughly what a managed cloud HTTP balancer gives you.' + (s.health === 'active' ? ' Add outlier ejection for faster failure handling.' : '');
      else if (l4) verdict = '👍 <b>Right for raw TCP or UDP</b> (databases, queues, game servers). For HTTP you give up per-request balancing and routing.';
      else if (s.health === 'active') verdict = '👍 Workable. Failure detection is the weak spot: 15 s of errors per dead backend.';
      else verdict = '👍 Workable. Check the meters for what you traded away.';
      const two = s.ha !== 'single';
      const hide = [].concat(l7 ? ['l4a', 'l4b'] : [], l4 ? ['l7a', 'l7b'] : [], two ? [] : (l7 ? ['l7b'] : both ? ['l4b', 'l7b'] : ['l4b']), s.ha === 'any' ? [] : ['regb']);
      const first = l7 ? 'l7a' : 'l4a';
      const flow = ['user>rtr', 'rtr>' + first].concat(both ? ['l4a>l7a'] : []).concat([[(l4 ? 'l4a' : 'l7a') + '>s1', (l4 ? 'l4a' : 'l7a') + '>s2']]);
      const algoName = { rr: 'round robin', lc: 'least conn', p2c: 'two choices', hash: 'consistent hash' }[s.algo];
      const stand = s.ha === 'ap' ? 'standby' : null;
      return {
        metrics, verdict, notes, flow, hide,
        labels: {
          rtr: s.ha === 'any' ? { label: 'Edge router', sub: 'anycast VIP · ECMP' } : s.ha === 'ap' ? { label: 'Floating IP', sub: 'VRRP failover' } : { label: 'Single VIP', sub: 'one node behind it' },
          l7a: { label: 'L7 proxy 1', sub: algoName }, l7b: { label: 'L7 proxy 2', sub: stand && l7 ? stand : algoName },
          l4a: { label: 'L4 balancer 1', sub: l4 ? algoName : 'consistent hash' }, l4b: { label: 'L4 balancer 2', sub: stand || (l4 ? algoName : 'consistent hash') },
          s1: { label: 'App server 1', sub: s.slow < 100 ? s.slow + '% speed' : 'zone a' }
        },
        err: s.ha === 'single' ? [first] : [],
        warn: [].concat(spread[1] < 0.5 ? ['s1'] : []),
        ok: s.ha === 'any' && !l7 ? ['l4a', 'l4b'] : [],
        badges: { s1: s.slow < 100 ? [spread[1] < 0.5 ? 'queue growing' : 'slow, protected', spread[1] < 0.5 ? 'warn' : 'ok'] : ['healthy', 'info'], hc: [det[0].split(' (')[0], det[1] < 0.5 ? 'warn' : 'ok'] }
      };
    }
  },

  widget: {
    title: 'Balancing algorithms under load',
    caption: 'Six servers, each able to serve 10 requests per second. Requests arrive at random; bars are queue lengths. Change the <b>algorithm</b>, make one server <b>slow</b>, or <b>kill</b> one and watch what the balancer sends where. The Maglev option builds the real lookup table from the paper.'
  },

  realWorld: {
    intro: 'The companies that published their designs converged on the same shape: commodity servers doing layer-4 forwarding with consistent hashing, behind routers doing ECMP, in front of layer-7 proxies.',
    timeline: [
      { when: '2008–16', who: 'Google', title: 'Maglev: a software L4 balancer on commodity servers', text: 'Google\'s paper says Maglev has served its traffic since 2008. Routers spread packets over Maglev machines with <b>ECMP</b>; each machine uses <b>consistent hashing plus connection tracking</b> so that failures and changes disturb few connections. One machine can saturate a 10 Gbps link with small packets.', src: 0 },
      { when: '2018', who: 'Meta (Facebook)', title: 'Katran: L4 forwarding in the kernel fast path', text: 'Facebook open-sourced Katran, the forwarding plane behind its network load balancer. It is built on <b>XDP and eBPF</b>, which lets packet handling run in the Linux kernel before the normal network stack.', src: 1 },
      { when: '2018', who: 'GitHub', title: 'GLB Director: fixing ECMP\'s weak spot', text: 'GitHub explains the core problem: router ECMP hashing is only "relatively consistent", so when the server set changes, in-progress connections land on a server that does not know them. GLB adds a <b>director tier</b> that controls the hashing itself, using a variant of <b>rendezvous hashing</b> with constant-time lookups.', src: 2 },
      { when: '2018', who: 'NGINX', title: 'Random with two choices', text: 'NGINX added <code>random two</code>, its name for <b>power of two choices</b>, citing Mitzenmacher\'s 1996 dissertation. The post notes it matters most with several independent balancers, where it avoids the herd behaviour of each one choosing the same "best" server.', src: 3 },
      { when: '2020', who: 'Cloudflare', title: 'Unimog: an L4 balancer inside every edge data centre', text: 'Cloudflare described Unimog, its internal layer-4 load balancer, built to improve the reliability and operational efficiency of its edge. Like Katran it runs in XDP, after DoS filtering.', src: 4 },
      { when: 'current', who: 'Envoy', title: 'Outlier detection as passive health checking', text: 'Envoy\'s documentation describes ejecting a host after consecutive 5xx responses, returning it after an ejection time that grows with repeated ejections, and combining this <b>passive</b> check with <b>active</b> probing.', src: 5 }
    ],
    lessons: [
      'Split the job: a <b>dumb, fast L4 tier</b> for availability and volume, a <b>smart L7 tier</b> for routing and TLS.',
      'ECMP alone breaks connections when the pool changes. <b>Consistent hashing</b> in the L4 tier is the fix everyone arrived at.',
      'Balance on <b>load you can observe</b> (in-flight requests), and compare only two candidates.',
      'Use <b>active and passive</b> health checks together, and never let checks eject the whole pool.',
      'Draining is part of the balancer\'s job. A deploy that drops requests is a balancer misconfiguration.'
    ],
    sources: [
      { title: 'Maglev: A Fast and Reliable Software Network Load Balancer', url: 'https://research.google/pubs/pub44824/', pub: 'Google, USENIX NSDI 2016' },
      { title: 'Open-sourcing Katran, a scalable network load balancer', url: 'https://engineering.fb.com/2018/05/22/open-source/open-sourcing-katran-a-scalable-network-load-balancer/', pub: 'Engineering at Meta, 2018' },
      { title: 'GLB: GitHub\'s open source load balancer', url: 'https://github.blog/engineering/glb-director-open-source-load-balancer/', pub: 'GitHub Engineering, 2018' },
      { title: 'NGINX and the "Power of Two Choices" Load-Balancing Algorithm', url: 'https://www.f5.com/company/blog/nginx/nginx-power-of-two-choices-load-balancing-algorithm', pub: 'NGINX / F5, 2018' },
      { title: 'Unimog: Cloudflare\'s edge load balancer', url: 'https://blog.cloudflare.com/unimog-cloudflares-edge-load-balancer/', pub: 'Cloudflare, 2020' },
      { title: 'Outlier detection', url: 'https://envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/outlier', pub: 'Envoy documentation' },
      { title: 'Introducing the GitHub Load Balancer', url: 'https://github.blog/engineering/introducing-glb/', pub: 'GitHub Engineering, 2016' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Layer', '<b>L4</b>: forwards packets by IP and port. Very fast, protocol-agnostic', '<b>L7</b>: terminates the connection, reads HTTP. Routing, retries, per-request balancing', 'L4 for raw TCP/UDP and as the first tier; L7 for anything HTTP or gRPC'],
      ['Algorithm', '<b>Round robin</b>: no state, fine for equal servers and short requests', '<b>Least connections / two choices</b>: adapts to slow servers and uneven requests', 'Load-aware by default; round robin only when requests are uniform'],
      ['Affinity', '<b>Stateless</b>: any request to any server', '<b>Consistent hash or cookie</b>: same client, same server', 'Hash only when a backend holds per-key state (caches, WebSocket rooms)'],
      ['Health checks', '<b>Active</b>: probe an endpoint on a timer', '<b>Passive</b>: watch real traffic for failures', 'Both. Passive is fast, active finds idle broken servers'],
      ['Balancer HA', '<b>Active-passive</b>: floating IP with VRRP', '<b>Anycast + ECMP</b>: many active nodes', 'Active-passive up to one node\'s capacity; anycast beyond that'],
      ['TLS', '<b>Terminate at the balancer</b>: routing, central certificates', '<b>Pass through</b>: backend decrypts, balancer sees only SNI', 'Terminate (and re-encrypt inside) unless policy demands end-to-end'],
      ['Global', '<b>DNS / GSLB</b>: simple, slowed by DNS caching', '<b>Anycast</b>: instant failover, needs your own network presence', 'DNS for most; anycast for CDNs and very large networks']
    ]
  },
  failures: [
    { f: 'Backend crashes', detect: 'Connection errors, outlier detection, failed probes', fix: 'Retry idempotent requests on another backend, eject the host, re-admit with slow start.' },
    { f: 'Every backend fails its health check at once', detect: 'Healthy count drops to zero in one probe cycle', fix: '<b>Fail open</b>: route to all backends anyway (Envoy "panic threshold"). Keep health checks shallow so a shared dependency cannot fail them all.' },
    { f: 'Balancer node dies', detect: 'VRRP heartbeat loss or BGP session drop', fix: 'Standby takes the floating IP, or ECMP drops the path. Consistent hashing keeps connections alive.' },
    { f: 'Retry storm', detect: 'Request rate to backends higher than rate from clients', fix: 'Retry budgets (for example at most 10–20% extra), retry only once, back off, and add circuit breaking.' },
    { f: 'New or recovered server is flooded', detect: 'Latency spike right after a server joins', fix: 'Slow start: ramp its weight up over tens of seconds. Least-connections without slow start sends a brand-new server everything.' },
    { f: 'Load skew from long-lived connections', detect: 'Uneven request rate per backend with even connection counts', fix: 'Balance per request at L7, cap connection age, or use client-side balancing for gRPC.' },
    { f: 'Certificate expires on the balancer', detect: 'Expiry monitoring; sudden handshake failures', fix: 'Automated issuance and rotation, alerts weeks ahead, hot reload of certificates.' }
  ],

  interview: [
    { q: 'What is the difference between a layer-4 and a layer-7 load balancer?', a: '<p><b>Layer 4</b> works on TCP or UDP. It sees addresses and ports, picks a backend per <b>connection</b>, and forwards packets. It is fast and works for any protocol, but it cannot read URLs, retry a request, or balance requests inside one connection.</p><p><b>Layer 7</b> terminates the client connection, parses HTTP, and picks a backend per <b>request</b>. It can route by host or path, terminate TLS, retry, add headers and apply timeouts. It costs more CPU and holds two connections.</p><p>Large systems use both: L4 in front for availability and volume, L7 behind it for intelligence.</p>', lvl: 'core' },
    { q: 'Which balancing algorithm would you pick, and why?', a: '<ul><li><b>Round robin</b>: fine when servers are equal and requests are short and similar.</li><li><b>Weighted round robin</b>: known, fixed capacity differences.</li><li><b>Least connections / least requests</b>: requests vary in cost or servers vary in speed. A slow server naturally gets less.</li><li><b>Power of two choices</b>: the same benefit with O(1) work and no herding across many balancers. My default.</li><li><b>Consistent hashing</b>: when the same key must reach the same server (cache nodes, shards, sticky sessions).</li></ul>', lvl: 'core' },
    { q: 'Explain power of two choices. Why not just pick the least-loaded server?', a: '<p>Pick <b>two backends at random</b> and send the request to the one with fewer in-flight requests.</p><p>With purely random choice the fullest queue grows like log n / log log n. With two choices it drops to about log log n: an exponential improvement for one extra comparison (Mitzenmacher, 1996).</p><p>Full least-loaded needs a scan or a shared structure, and its information is always slightly stale. With many independent balancers they all choose the same "emptiest" server at once and overload it. Two random choices spreads that out.</p>', lvl: 'deep' },
    { q: 'How do health checks work, and what are the pitfalls?', a: '<p><b>Active</b>: the balancer calls an endpoint every few seconds; N failures mark the backend down, M successes bring it back. <b>Passive</b> (outlier detection): watch real responses and eject a backend after consecutive errors.</p><p>Pitfalls:</p><ul><li><b>Deep checks</b> that test the database make every backend fail together when the database blips. Keep routing checks shallow.</li><li>If all backends look unhealthy, <b>fail open</b> rather than serve nothing.</li><li>Cap how much of the pool can be ejected.</li><li>Separate <b>liveness</b> (restart me) from <b>readiness</b> (route to me).</li></ul>', lvl: 'core' },
    { q: 'How do you deploy without dropping requests?', a: '<ol><li>On shutdown the instance marks itself <b>not ready</b> but keeps serving.</li><li>Wait for the balancer to notice (a probe interval, or a pre-stop delay).</li><li>The balancer stops sending new requests: <b>connection draining</b>.</li><li>In-flight requests finish, up to a deadline.</li><li>The process exits; the new one joins after passing readiness, ideally with slow start.</li></ol><p>In Spring Boot: <code>server.shutdown=graceful</code> plus readiness probes. In Kubernetes add a short <code>preStop</code> sleep, because endpoint removal is asynchronous.</p>', lvl: 'core' },
    { q: 'The load balancer is now a single point of failure. How do you fix that?', a: '<ul><li><b>Active-passive</b>: two nodes share a floating IP using VRRP. If the active one stops sending heartbeats the standby claims the IP. Simple; capacity of one node.</li><li><b>Active-active with ECMP</b>: every node announces the same VIP over BGP and the router hashes flows across them. Scales out; needs consistent hashing so node changes do not break connections.</li><li><b>Anycast</b>: the same idea across locations.</li><li><b>DNS</b> with multiple addresses as an outer layer between regions.</li></ul><p>Cloud balancers do this for you, but you should be able to explain what is underneath.</p>', lvl: 'core' },
    { q: 'Why does an L4 balancer tier need consistent hashing?', a: '<p>The router picks an L4 node per flow with ECMP. When an L4 node is added or removed, flows are redistributed and land on a node with <b>no connection-table entry</b> for them.</p><p>If every node computes the backend as a <b>consistent hash of the 5-tuple</b> over an identical lookup table, the new node picks the same backend and the TCP connection survives. Consistent hashing also means that when a <i>backend</i> changes, only about 1/N of flows move. Maglev builds a table of prime size where each backend fills slots in its own pseudo-random order.</p>', fu: 'What is the connection table for, then? (It pins existing flows when the backend set changes and the hash result would differ.)', lvl: 'deep' },
    { q: 'What are sticky sessions and why avoid them?', a: '<p>Stickiness sends a client to the same backend each time, by cookie or by hashing the client address. It is needed when a server keeps per-user state in memory.</p><p>Costs: uneven load, lost sessions when that server dies or is deployed, and slow rebalancing after scale-out. Prefer <b>stateless backends</b> with session state in a shared store. Use affinity deliberately where it pays: cache locality, WebSocket rooms, or shard routing.</p>', lvl: 'core' },
    { q: 'Where do you terminate TLS?', a: '<p>Usually at the <b>L7 balancer</b>: it must decrypt to route by path, certificates live in one place, and handshake cost stays off the app servers. For zero-trust networks, <b>re-encrypt</b> to the backend, often with mutual TLS.</p><p><b>Passthrough</b> (the balancer forwards encrypted bytes and can route only on the SNI hostname) is used when end-to-end encryption is mandated. You lose L7 features.</p><p>Remember session resumption and keep-alive: full handshakes are the expensive part.</p>', lvl: 'core' },
    { q: 'How do you balance across regions?', a: '<p><b>DNS-based (GSLB)</b>: the DNS server answers with the address of a nearby healthy region using latency or geography. Simple, but failover waits for caches to expire, and some resolvers ignore short TTLs.</p><p><b>Anycast</b>: announce the same IP from every region; internet routing delivers to the closest. Failover is a route withdrawal, in seconds. Route changes can move a live TCP connection to another site.</p><p>Either way the hard part is the data, not the routing: see <a href="multi-region.html">Multi-Region Active-Active</a>.</p>', lvl: 'deep' },
    { q: 'How does the backend learn the real client IP?', a: '<p>An L7 proxy opens its own connection to the backend, so the source address is the proxy. It adds <code>X-Forwarded-For</code> (or the standard <code>Forwarded</code> header). Trust it only from your own proxies.</p><p>An L4 proxy can either preserve the source address (and use <b>direct server return</b>, where responses bypass the balancer) or prepend a <b>PROXY protocol</b> header to the TCP stream.</p>', lvl: 'core' },
    { q: 'Client-side versus proxy load balancing for internal services?', a: '<p><b>Proxy</b> (a central balancer or a sidecar): clients stay simple, policy is in one place, extra hop.</p><p><b>Client-side</b> (gRPC, Spring Cloud LoadBalancer): the client gets the endpoint list from discovery and picks. No extra hop and true per-request balancing, but every language needs a good library and you must roll out changes to all clients.</p><p>A service mesh is the middle ground: a proxy next to each client does client-side balancing for it.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Spring Cloud LoadBalancer: power of two choices', lang: 'java',
      code: `// Spring Boot 3 + spring-cloud-starter-loadbalancer
public class TwoChoicesLoadBalancer implements ReactorServiceInstanceLoadBalancer {
  private final ObjectProvider<ServiceInstanceListSupplier> suppliers;
  private final ConcurrentHashMap<String, AtomicInteger> inFlight = new ConcurrentHashMap<>();

  public TwoChoicesLoadBalancer(ObjectProvider<ServiceInstanceListSupplier> suppliers) {
    this.suppliers = suppliers;
  }

  @Override
  public Mono<Response<ServiceInstance>> choose(Request request) {
    ServiceInstanceListSupplier supplier =
        suppliers.getIfAvailable(NoopServiceInstanceListSupplier::new);
    return supplier.get(request).next().map(this::pick);
  }

  private Response<ServiceInstance> pick(List<ServiceInstance> instances) {
    if (instances.isEmpty()) return new EmptyResponse();
    ThreadLocalRandom rnd = ThreadLocalRandom.current();
    ServiceInstance a = instances.get(rnd.nextInt(instances.size()));
    ServiceInstance b = instances.get(rnd.nextInt(instances.size()));
    return new DefaultResponse(load(a) <= load(b) ? a : b);   // the less busy of two
  }

  private int load(ServiceInstance i) {
    return inFlight.computeIfAbsent(i.getInstanceId(), k -> new AtomicInteger()).get();
  }

  // Call these from a WebClient filter around each request
  public void started(ServiceInstance i)  { counter(i).incrementAndGet(); }
  public void finished(ServiceInstance i) { counter(i).decrementAndGet(); }
  private AtomicInteger counter(ServiceInstance i) {
    return inFlight.computeIfAbsent(i.getInstanceId(), k -> new AtomicInteger());
  }
}`,
      note: 'Register it with <code>@LoadBalancerClient(name = "orders", configuration = …)</code>. Sampling with replacement is fine: when both picks are the same instance it degrades to a random choice. The supplier already filters out instances that discovery reports as down.'
    },
    {
      title: 'Envoy: least-request (two choices), health checks, outlier ejection', lang: 'yaml',
      code: `clusters:
- name: orders
  type: STRICT_DNS
  connect_timeout: 1s
  lb_policy: LEAST_REQUEST            # Envoy implements this as power of two choices
  least_request_lb_config:
    choice_count: 2
  common_lb_config:
    healthy_panic_threshold: { value: 50 }   # under 50% healthy: fail open
  health_checks:                      # active
  - interval: 5s
    timeout: 1s
    unhealthy_threshold: 3
    healthy_threshold: 2
    http_health_check:
      path: /actuator/health/readiness
  outlier_detection:                  # passive
    consecutive_5xx: 5
    interval: 10s
    base_ejection_time: 30s
    max_ejection_percent: 50
  load_assignment:
    cluster_name: orders
    endpoints:
    - lb_endpoints:
      - endpoint:
          address:
            socket_address: { address: orders.internal, port_value: 8080 }`,
      note: 'The NGINX equivalent of the algorithm is <code>random two least_conn;</code> inside an <code>upstream</code> block. <code>max_ejection_percent</code> stops outlier detection from removing the whole pool.'
    },
    {
      title: 'Spring Boot + Kubernetes: drain before exit', lang: 'yaml',
      code: `# application.yml
server:
  shutdown: graceful                  # stop accepting, finish in-flight requests
spring:
  lifecycle:
    timeout-per-shutdown-phase: 30s   # drain deadline
management:
  endpoint:
    health:
      probes:
        enabled: true                 # /actuator/health/readiness and /liveness
---
# deployment.yaml: container fields, then one pod-spec field
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 8080 }
  periodSeconds: 5
  failureThreshold: 2
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 10
lifecycle:
  preStop:
    exec:
      command: ["sleep", "10"]        # let balancers remove the pod before SIGTERM
terminationGracePeriodSeconds: 45     # pod spec: preStop + drain deadline + margin`,
      note: 'The <code>preStop</code> sleep matters because removing a pod from the endpoint list and sending it SIGTERM happen in parallel. Without the pause, some proxies still send requests to a server that has stopped accepting.'
    }
  ],

  related: ['api-gateway', 'cdn', 'multi-region', 'rate-limiter', 'distributed-cache', 'relational-db-scaling', 'storage-engines']
});
