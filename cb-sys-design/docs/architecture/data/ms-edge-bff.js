(function () {
  // Fan-out maths. Each downstream call has a lognormal latency fitted to its p50 and p99.
  // Upper-tail normal quantile (Abramowitz & Stegun 26.2.23), good to ~4e-4.
  function zq(q) {
    const p = q > 0.5 ? 1 - q : q;
    const t = Math.sqrt(-2 * Math.log(Math.max(p, 1e-12)));
    const z = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t);
    return q > 0.5 ? z : -z;
  }
  // q-quantile of the slowest of n parallel calls: F(x)^n = q  =>  x = quantile(q^(1/n))
  function maxOf(v, q) {
    const n = Math.round(v.n), sigma = Math.log(Math.max(v.p99, v.p50 + 1) / v.p50) / 2.326;
    return v.p50 * Math.exp(sigma * zq(Math.pow(q, 1 / n)));
  }
  const ms = (x) => (x >= 1000 ? (x / 1000).toFixed(2) + ' s' : Math.round(x) + ' ms');
  const required = (v) => Math.max(1, Math.round(v.n) - Math.round(Math.round(v.n) * v.opt / 100));

  SD.register({
    slug: 'ms-edge-bff',
    domain: 10,
    title: 'Gateway, BFF & API Composition',
    examples: 'Netflix, SoundCloud BFF, GraphQL federation',
    tagline: 'One front door, then <b>one small backend per kind of client</b> that calls several services in parallel and returns exactly what one screen needs. The hard parts are <b>fan-out latency</b>, <b>partial failure</b> and <b>keeping business logic out of the gateway</b>.',
    tldr: {
      problem: 'One screen needs data from five services. If the phone calls each service itself, it pays five slow trips over the mobile network, and the app has to know how your backend is laid out. If the shared gateway (the single entrance to the backend) joins the data, every product change waits on the gateway team, and the front door fills with business logic.',
      idea: 'Keep the <b>gateway thin</b>: it only does work that is the same for every request, such as encryption with Transport Layer Security (TLS), authentication (checking who is calling), rate limits and routing. Behind it put a <b>Backend for Frontend (BFF)</b> for each kind of client: a small server that serves only the mobile app, or only the web app, and is owned by the team that builds that client. The BFF does <b>API composition</b>: it calls the services at the same time, applies a time limit (a deadline), and builds one response shaped for one screen. <b>GraphQL federation</b> is the alternative when many teams must share one combined API: clients send queries that name the fields they want, and a router fetches them from the services that own them.',
      insight: 'Calling several services for one request is called <b>fan-out</b>, and it makes the rare slow case the normal case: the screen is as slow as its <b>slowest</b> call and works only when <b>all</b> the calls it requires work. So every composed endpoint needs three things: a <b>deadline</b>, a decision on which parts are <b>optional</b>, and a response format that can say "this part is missing".',
      numbers: [
        { v: '2013', l: 'SoundCloud starts using BFFs, by its own account (SoundCloud blog, 2021)' },
        { v: '1 − 0.99¹⁰ ≈ 9.6%', l: 'chance that at least one of 10 parallel calls is slower than its own 99th percentile (p99), the time only the slowest 1% of calls exceed (math)' },
        { v: '0.999⁵ ≈ 99.5%', l: 'availability (share of time it works) of a screen that needs all 5 of its services, each up 99.9% of the time (math)' }
      ]
    },

    intro: {
      what: 'In a system built from many <b>services</b> (separate programs, each owning one part of the data), a single screen often needs data from several of them. A product page needs the product from one service, the price from another and the reviews from a third. Someone has to fetch the pieces and join them. This page is about <b>where that joining happens</b> and <b>who owns the code</b>.<br><br>First, the entrance. An <b>API gateway</b> is the single front door to your services. Every request from outside passes through it. It does the work that is the same for every request: it handles the encrypted connection (TLS), checks the caller\'s identity token (authentication), limits how many requests one caller may send (rate limits), and forwards the request to the right place (routing). A good gateway knows nothing about products or prices.<br><br>Second, the joining. <b>API composition</b> means answering one request by calling several services and joining their answers in memory. One request going in and several calls going out is called <b>fan-out</b>.<br><br>The main idea of this page is the <b>Backend for Frontend (BFF)</b>: a small server-side program that serves exactly one kind of client, such as the mobile app, and is owned by the team that builds that client. The app makes one call per screen. The BFF, which sits inside the data centre next to the services, calls them all at the same time and returns only the fields that screen shows. A different kind of client (the web site, or outside partners) gets its own BFF, because it wants different data and changes at a different pace.<br><br>Fan-out brings two problems that every BFF must handle. <b>Latency</b> (how long a request takes): the screen is as slow as the slowest of its calls, so one slow service slows every screen. <b>Partial failure</b>: one of the services is down or slow while the others are fine. The answer to both is a <b>deadline</b> (a fixed time the BFF is willing to wait) plus a decision, for every part of the screen, whether it is <b>required</b> or <b>optional</b>. An optional part that is late is left out, and the screen still appears.<br><br>Why it matters: without this, teams end up in one of two bad places. Either every app re-writes the same joins over a slow network, or the joins move into the shared gateway, and then every product change needs a release of the one component that everything depends on.',
      analogy: {
        icon: '🍽️',
        title: 'A waiter for each dining room',
        text: 'A restaurant has one front door with a host who checks reservations. That is the gateway. Inside, each dining room has its own waiter who knows what those guests want. The waiter collects the starter from one kitchen station, the main from another and the wine from the cellar, and brings one tray. That is a BFF doing composition. If the cellar is slow, a good waiter serves the food and says the wine is coming. Unlike a waiter, a BFF asks all stations at the same moment and gives up on a slow one after a fixed time.'
      },
      problem: 'A product screen on a phone shows the product, its price, stock, reviews and recommendations. Each lives in a different service, so the screen needs <b>five calls</b>.<br><br><b>If the phone makes the calls itself:</b> each call crosses the mobile network, about 120 ms for the round trip, and the service takes about 40 ms to answer. Five calls one after another take 5 × 160 = <b>800 ms</b>. The app also receives large general-purpose responses and throws most of the fields away.<br><br><b>If one service is slow:</b> Reviews has a bad day and takes 2 s. The whole screen now takes 2 s, although reviews are the least important part. Nobody decided what the screen should do without them.<br><br><b>And it is repeated three times:</b> the web site wants more fields than the phone, and partners want a stable public API, so the web, iOS and Android teams each write the same join again.<br><br>The question is: <b>where do you join data from many services for one screen, and who owns that code?</b>',
      story: [
        {
          stage: 'naive',
          title: 'The app calls every service itself',
          text: 'The gateway only forwards. The mobile app calls Catalog, Pricing and Reviews one by one and joins the answers on the device. The services stay simple, so this is where most teams start. <b>This works until the client is on a slow network or a second kind of client arrives.</b>',
          scene: {
            nodes: [
              { id: 'mob', label: 'Mobile app', sub: 'joins on device', kind: 'client', at: [70, 110] },
              { id: 'gw', label: 'Gateway', sub: 'forwards only', kind: 'edge', at: [210, 110] },
              { id: 'cat', label: 'Catalog', sub: 'product', kind: 'service', at: [350, 0] },
              { id: 'inv', label: 'Pricing', sub: 'price + stock', kind: 'service', at: [350, 110] },
              { id: 'rev', label: 'Reviews', sub: 'ratings', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'mob', to: 'gw' }, { from: 'gw', to: 'cat' }, { from: 'gw', to: 'inv' }, { from: 'gw', to: 'rev' }],
            flow: ['mob>gw', 'gw>cat', 'mob>gw', 'gw>inv', 'mob>gw', 'gw>rev'],
            badges: { mob: ['3 round trips', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Chatty, slow, and every client re-does the join',
          text: 'Each call pays the slow mobile network again. The app receives large general-purpose responses and throws most fields away. Web, iOS and Android each re-write the same join. When Reviews is slow, the whole screen waits, because nobody decided what to do without it. <b>This is the problem:</b> the joining is in the worst place, far from the services, repeated in every app, and with no rule for a slow service.',
          scene: {
            nodes: [
              { id: 'mob', label: 'Mobile app', sub: 'waiting…', kind: 'client', at: [70, 110] },
              { id: 'gw', label: 'Gateway', sub: 'forwards only', kind: 'edge', at: [210, 110] },
              { id: 'cat', label: 'Catalog', sub: '40 fields sent', kind: 'service', at: [350, 0] },
              { id: 'inv', label: 'Pricing', sub: 'price + stock', kind: 'service', at: [350, 110] },
              { id: 'rev', label: 'Reviews', sub: 'slow today', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'mob', to: 'gw' }, { from: 'gw', to: 'cat' }, { from: 'gw', to: 'inv' }, { from: 'gw', to: 'rev' }],
            flow: ['mob>gw', 'gw>cat', 'mob>gw', 'gw>rev'],
            err: ['rev'], warn: ['mob'],
            badges: { mob: ['blank screen', 'warn'], rev: ['2 s', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'A BFF composes one response per screen',
          text: 'The app makes <b>one</b> call. A mobile BFF (Backend for Frontend), owned by the mobile team, calls the three services <b>in parallel</b> inside the data centre, waits a fixed time, drops Reviews if it is late, and returns only the fields the screen shows. The gateway in front stays generic. <b>This is the fix because</b> the slow network is crossed once, the join is written once, and a slow optional part no longer blocks the screen. Choose otherwise for one web app with a few services: there a plain gateway route is enough.',
          scene: {
            nodes: [
              { id: 'mob', label: 'Mobile app', sub: '1 round trip', kind: 'client', at: [70, 0] },
              { id: 'gw', label: 'Gateway', sub: 'auth + limits', kind: 'edge', at: [210, 0] },
              { id: 'bff', label: 'Mobile BFF', sub: 'parallel + deadline', kind: 'service', at: [210, 110] },
              { id: 'cat', label: 'Catalog', sub: 'product', kind: 'service', at: [70, 220] },
              { id: 'inv', label: 'Pricing', sub: 'price + stock', kind: 'service', at: [210, 220] },
              { id: 'rev', label: 'Reviews', sub: 'optional', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'mob', to: 'gw' }, { from: 'gw', to: 'bff' }, { from: 'bff', to: 'cat' }, { from: 'bff', to: 'inv' }, { from: 'bff', to: 'rev' }],
            flow: ['mob>gw', 'gw>bff', ['bff>cat', 'bff>inv', 'bff>rev']],
            ok: ['bff', 'mob'], warn: ['rev'],
            badges: { bff: ['one response', 'ok'], rev: ['skipped if late', 'warn'] }
          }
        }
      ],
      usedBy: ['SoundCloud (BFF per client since 2013)', 'Netflix (federated GraphQL gateway)', 'Envoy, Kong, NGINX, Amazon Web Services (AWS) API Gateway (thin gateways)', 'Apollo Federation (router + subgraphs)', 'Spring Cloud Gateway, Go and Node BFFs'],
      whenToUse: [
        'One screen needs data from <b>several services</b> and the client is on a slow or metered network',
        'You have <b>different client types</b> (web, mobile, partners) that want different payloads and release at different speeds',
        'A <b>client team</b> can own the BFF, so UI and its API change together'
      ],
      whenNot: [
        'One client and a handful of services: a plain gateway route, or the monolith\'s own controller, is enough (see <a href="ms-monolith-vs-microservices.html">monolith vs microservices</a>)',
        'The query is a heavy join, search or report over millions of rows: build a read model instead (see <a href="ms-data.html">data in microservices</a>)',
        'You only need TLS, auth and rate limits at the edge: that is the gateway itself (see <a href="../../system-design/systems/api-gateway.html">API gateway internals</a>)'
      ],
      glossary: [
        { term: 'API gateway', def: 'The shared entry point that does generic work for every request: TLS, authentication, rate limits and routing.' },
        { term: 'TLS', def: 'Transport Layer Security: the encryption behind HTTPS. "Terminating TLS" means the gateway decrypts the incoming connection.' },
        { term: 'Authentication (authn)', def: 'Checking who the caller is, usually by verifying a signed token sent with the request.' },
        { term: 'Rate limit', def: 'A cap on how many requests one caller may send in a given time.' },
        { term: 'Backend for Frontend (BFF)', def: 'A server-side component that serves one kind of client and is owned by the team that builds that client.' },
        { term: 'API composition', def: 'Answering one request by calling several services and joining the results in memory.' },
        { term: 'Fan-out', def: 'One incoming request causing several outgoing calls, usually in parallel.' },
        { term: 'Sequential and parallel calls', def: 'Sequential: one call after another, so the times add up. Parallel: all calls start together, so you wait only for the slowest.' },
        { term: 'Round trip', def: 'A request going to the server and the response coming back. On a mobile network each one is slow.' },
        { term: 'p50 and p99', def: 'Percentiles of latency. p50 (the median) is the time half of the requests beat. p99 is the time 99% of requests beat; only the slowest 1% take longer.' },
        { term: 'Tail latency', def: 'The slow end of the latency distribution, such as the p99: the time 1 request in 100 exceeds.' },
        { term: 'Deadline', def: 'The total time a request is allowed to take. When it passes, the BFF stops waiting and answers with what it has.' },
        { term: 'Partial response', def: 'A response that returns the parts that arrived in time and marks the missing parts, instead of failing the whole request.' },
        { term: 'Availability', def: 'The share of time a service answers correctly, such as 99.9%.' },
        { term: 'Circuit breaker', def: 'A guard that stops calling a failing service for a while and fails at once instead, so no time is wasted waiting for it.' },
        { term: 'GraphQL', def: 'A query language for APIs: the client sends a query that lists exactly the fields it wants and gets back only those.' },
        { term: 'GraphQL federation', def: 'Several services each publish part of one GraphQL schema; a router plans each query and calls the services that own the requested fields.' },
        { term: 'N+1 calls', def: 'Fetching a list with one call and then making one more call per item, instead of one batched call.' },
        { term: 'Blast radius', def: 'How much breaks when one component fails or gets a bad release.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Thin gateway</b>: only work that applies to every request and needs no business knowledge: encryption with Transport Layer Security (TLS), authentication, rate limits, routing, request ids',
        '<b>One BFF per user experience</b>, owned by the team that owns that experience',
        '<b>Compose in parallel</b> (start all calls at the same time) whenever calls do not depend on each other',
        '<b>A deadline on every fan-out</b>, passed down to each call, shorter than the time the client itself is willing to wait',
        '<b>Required vs optional parts</b> decided per screen; an optional part that fails is replaced by a fallback (left out, an older cached value, or a default)',
        '<b>No business rules at the edge</b> (the gateway and BFFs): prices, permissions and workflows stay in the services that own them'
      ],
      nonFunctional: [
        'One round trip per screen from the client (<em>target</em>)',
        'The slowest 1% of screen requests (the 99th percentile, p99) stay within a budget, e.g. &lt; 400 ms server side (<em>example target</em>)',
        'Screen stays up when an optional dependency is down: availability ≥ the product of <b>required</b> calls only',
        'Payload (the response body) sized for the client: mobile responses in the low tens of KB (<em>rule of thumb</em>)',
        'A BFF deploy affects one client type only; the gateway changes rarely',
        'Every composed request can be followed from start to finish with one trace id, passed along on every call (OpenTelemetry context propagation)'
      ],
      outOfScope: [
        '<b>Overambitious gateway</b>: business logic, data transformation or multi-step call sequences (orchestration) in gateway plugins',
        '<b>One general-purpose API backend</b> that tries to serve every client and becomes a release bottleneck',
        '<b>BFF as a dumping ground</b>: domain logic that several BFFs then copy from each other',
        '<b>Sequential fan-out by accident</b>: awaiting calls one by one in a loop (the N+1 problem)',
        '<b>All-or-nothing responses</b>: one optional widget failing the whole screen'
      ]
    },

    calculator: {
      intro: 'This models one screen that needs several <b>downstream calls</b> (calls to the services behind it). You set how many calls there are, how fast one call usually is (<b>p50</b>, the median: half of the calls are faster) and how slow it is on a bad one (<b>p99</b>: only 1 call in 100 is slower), and how often each service is up. The outputs compare three ways of fetching the data, and then show how often the screen works. Look for two things: parallel calls from a BFF beat calls from the phone, and marking calls as optional raises availability at no cost. Try this: raise the number of calls from 5 to 15 and watch the parallel p99 and the availability get worse. Every call you add makes the slow or failed case more likely.',
      inputs: [
        { id: 'n', label: 'Calls to services for one screen', help: 'How many different services the screen needs data from. Fewer is better.', min: 2, max: 15, value: 5 },
        { id: 'p50', label: 'Time for one call, typical (p50)', help: 'The median: half of the calls to a service are faster than this.', min: 5, max: 300, value: 40, unit: 'ms', log: true },
        { id: 'p99', label: 'Time for one call, slow case (p99)', help: 'The 99th percentile: only 1 call in 100 is slower than this. Lower is better.', min: 20, max: 3000, value: 250, unit: 'ms', log: true },
        { id: 'avail', label: 'Availability of each service', help: 'The share of time one service answers correctly. Higher is better.', min: 99, max: 99.99, value: 99.9, step: 0.01, unit: '%' },
        { id: 'opt', label: 'Share of calls that are optional (can be dropped)', help: 'Parts of the screen it can do without, such as reviews. Higher makes the screen more reliable.', min: 0, max: 80, value: 40, step: 10, unit: '%' },
        { id: 'rtt', label: 'Phone-to-server round trip (mobile network)', help: 'Time for a request to travel from the phone to your servers and back, before any work is done.', min: 20, max: 500, value: 120, unit: 'ms', log: true }
      ],
      outputs: [
        { label: 'Phone calls each service itself, 4 at a time (typical)', help: 'The phone opens 4 connections at once, so the calls go in rounds of 4. Each round costs one mobile round trip plus one call. Lower is better.', fmt: 'raw', f: (v) => ms(Math.ceil(Math.round(v.n) / 4) * (v.rtt + v.p50)) },
        { label: 'BFF calls the services one after another (typical)', help: 'One mobile round trip, then the call times added together. Lower is better; this is the slow way to use a BFF.', fmt: 'raw', f: (v) => ms(v.rtt + Math.round(v.n) * v.p50) },
        { label: 'BFF calls the services all at once: typical · slow case (p99)', help: 'One mobile round trip plus the slowest of the calls. The first figure is the typical screen, the second the slowest 1% of screens. Lower is better.', fmt: 'raw', f: (v) => ms(v.rtt + maxOf(v, 0.5)) + ' · ' + ms(v.rtt + maxOf(v, 0.99)) },
        { label: 'Screens where at least one call hits its slow case', help: 'The chance that one or more of the calls is slower than its own p99. Lower is better; it grows with every call you add.', fmt: 'pct', f: (v) => 1 - Math.pow(0.99, Math.round(v.n)) },
        { label: 'Screen works, if every call is required', help: 'All services must be up at once, so their availabilities are multiplied. Higher is better.', fmt: 'raw', f: (v) => (Math.pow(v.avail / 100, Math.round(v.n)) * 100).toFixed(3) + ' %' },
        { label: 'Screen works, if optional calls may be dropped', help: 'Only the required services must be up. Higher is better; compare it with the line above.', fmt: 'raw', f: (v) => (Math.pow(v.avail / 100, required(v)) * 100).toFixed(3) + ' % (' + required(v) + ' required)' }
      ],
      note: '<b>How the numbers are worked out.</b> The time of each call is modelled as a curve fitted to your p50 and p99 (a lognormal distribution, a common shape for response times), and the calls are assumed not to affect each other: both are <em>estimates</em>. Sequential calls add up. Parallel calls take as long as the slowest one. With <i>n</i> calls, the slowest is usually well above the typical time of a single call, so a <b>typical screen already sees the slow side of each service</b>. Availability is multiplied only across the calls the screen cannot do without. The phone is assumed to open 4 connections at once. <b>What to notice:</b> marking parts as optional is the cheapest reliability gain there is, and adding one more required call always costs both speed and availability.'
    },

    api: [
      { m: 'GET', p: '/mobile/v1/product-screen/{id}', d: 'A <b>screen-shaped</b> BFF endpoint. Returns only the fields the mobile screen shows, plus <code>degraded: ["reviews"]</code> when an optional part was dropped. Versioned with the app, not with the services.' },
      { m: 'YAML', p: 'Gateway route (Envoy / Kubernetes Gateway API HTTPRoute)', d: 'Host and path prefix → BFF backend, timeout, retry budget, auth filter. <b>No</b> field mapping, no pricing rules, no joins. Detail on the <a href="../../system-design/systems/api-gateway.html">API gateway page</a>.' },
      { m: 'DOC', p: 'Screen contract (per endpoint)', d: 'For each part: the owning service, <b>required or optional</b>, its timeout, the fallback (omit, cached value, default), and the overall deadline. Reviewed with the service owners.' },
      { m: 'RPC', p: 'CatalogService.BatchGetProducts(ids)', d: 'A remote procedure call (RPC): a function called on another service. Downstream services expose <b>batch</b> reads so a list screen costs one call per service, not one per row. This is what removes N+1 from composition.' },
      { m: 'DOC', p: 'Federated schema (supergraph)', d: 'With GraphQL federation: each team publishes a subgraph schema; entities carry <code>@key</code>; the schemas are combined in the automated build, known as continuous integration (CI), which rejects breaking changes before the router gets the new schema.' },
      { m: 'ADR', p: 'ADR: BFF per client type, owned by client teams', d: 'Which clients get a BFF, who owns each, what may live there (composition, shaping, client-specific caching) and what may not (domain rules), and when shared logic moves down into a service.' }
    ],
    dataModel: [
      { name: 'ProductScreen (mobile response)', store: 'JSON over HTTPS, built in memory', fields: [['id', 'string', 'pk'], ['title', 'string'], ['thumbUrl', 'string'], ['price', '{amount, currency}'], ['inStock', 'boolean'], ['rating', 'number | null'], ['topReviews', 'Review[3] | null'], ['degraded', 'string[]']], note: 'A BFF stores nothing durable. <code>null</code> + an entry in <code>degraded</code> tells the app to hide that widget instead of showing an error.' },
      { name: 'screen_contract', store: 'Repo (YAML/markdown beside the BFF code)', fields: [['endpoint', 'text', 'pk'], ['part', 'text', 'pk'], ['owner_service', 'text', 'idx'], ['required', 'boolean'], ['timeout_ms', 'int'], ['fallback', 'omit | cached | default']], note: 'The record of the partial-failure decisions. Tests inject a slow or failing dependency per row and assert the fallback.' },
      { name: 'route', store: 'Gateway control plane (Envoy xDS, or Kubernetes custom resource definitions (CRDs))', fields: [['host', 'text', 'pk'], ['path_prefix', 'text', 'pk'], ['backend', 'web-bff | mobile-bff | public-api'], ['timeout_ms', 'int'], ['auth_policy', 'text'], ['rate_limit', 'text']], note: 'Everything in a route is generic. If a row needs to know what a "price" is, the logic is in the wrong layer.' },
      { name: 'subgraph (federation only)', store: 'Schema registry', fields: [['name', 'text', 'pk'], ['routing_url', 'text'], ['schema_sdl', 'text'], ['owner_team', 'text', 'idx'], ['composed_at', 'timestamptz']], note: 'The router loads the composed supergraph schema; each subgraph row is owned by one team.' }
    ],

    architecture: {
      title: 'Thin gateway, one BFF per client type, parallel composition',
      nodes: [
        { id: 'web', label: 'Web app', sub: 'browser, big screen', kind: 'client', wide: [100, 40], tall: [70, 0], tip: 'Fast network, large screen: wants rich payloads and releases many times a day.' },
        { id: 'mob', label: 'Mobile app', sub: 'slow network', kind: 'client', wide: [100, 180], tall: [210, 0], tip: 'Slow, metered network and old app versions that live for years: wants one small response per screen.' },
        { id: 'partner', label: 'Partner', sub: 'third-party code', kind: 'external', wide: [100, 320], tall: [350, 0], tip: 'Outside developers need a stable, versioned, documented API that changes slowly.' },
        { id: 'gw', label: 'API gateway', sub: 'TLS · authn · limits', kind: 'edge', wide: [320, 180], tall: [210, 105], tip: 'Generic work only: decrypt the connection (terminate TLS), verify the identity token (authentication, authn), rate limit, route by host and path, start the trace. No business logic.' },
        { id: 'idp', label: 'Identity provider', sub: 'JWKS for tokens', kind: 'external', wide: [320, 330], tall: [70, 105], tip: 'Issues user tokens and publishes its public keys as a JSON Web Key Set (JWKS). The gateway caches those keys and verifies token signatures locally, so there is no call per request.' },
        { id: 'wbff', label: 'Web BFF', sub: 'web team owns it', kind: 'service', wide: [560, 40], tall: [70, 210], tip: 'Composes rich responses for the web app. Deployed by the web team on its own schedule.' },
        { id: 'mbff', label: 'Mobile BFF', sub: 'mobile team owns it', kind: 'service', wide: [560, 180], tall: [210, 210], tip: 'One screen-shaped endpoint per mobile screen. Parallel fan-out, deadline, small payload.' },
        { id: 'pub', label: 'Public API', sub: 'versioned, stable', kind: 'service', wide: [560, 320], tall: [350, 210], tip: 'The BFF for third parties: stable resources, long deprecation windows, stricter limits.' },
        { id: 'cat', label: 'Catalog', sub: 'product data', kind: 'service', wide: [820, 40], tall: [70, 315], tip: 'Owns products. Exposes batch reads so list screens do not cause N+1 calls.' },
        { id: 'inv', label: 'Pricing & stock', sub: 'required for buy', kind: 'service', wide: [820, 180], tall: [210, 315], tip: 'Owns price and availability. A required part: without it the screen cannot offer "buy".' },
        { id: 'rev', label: 'Reviews', sub: 'optional part', kind: 'service', wide: [820, 320], tall: [350, 315], tip: 'Nice to have. If it is late or down, the screen renders without the reviews widget.' }
      ],
      edges: [
        { from: 'web', to: 'gw' }, { from: 'mob', to: 'gw' }, { from: 'partner', to: 'gw' },
        { from: 'gw', to: 'idp', dashed: true },
        { from: 'gw', to: 'wbff' }, { from: 'gw', to: 'mbff' }, { from: 'gw', to: 'pub' },
        { from: 'wbff', to: 'cat' }, { from: 'wbff', to: 'inv' }, { from: 'wbff', to: 'rev' },
        { from: 'mbff', to: 'cat' }, { from: 'mbff', to: 'inv' }, { from: 'mbff', to: 'rev' },
        { from: 'pub', to: 'cat' }, { from: 'pub', to: 'inv' }
      ]
    },

    scenarios: [
      {
        id: 'screen', title: 'One screen, one request through a BFF', tone: 'ok',
        steps: [
          { text: 'The mobile app opens a product. It makes <b>one</b> call: <code>GET /mobile/v1/product-screen/42</code>. One trip over the slow mobile network, not one per service.', status: 'correct', flow: ['mob>gw'], badges: { mob: '1 round trip' } },
          { text: 'The gateway does the generic work: it handles the encrypted connection (TLS), verifies the identity token with keys it has cached, applies the rate limit and adds a trace id (a label that follows the request). It routes by the start of the path to the Mobile BFF, and knows nothing about products.', status: 'correct', flow: ['gw>mbff'], nodes: ['idp'], badges: { gw: ['authn ✓', 'ok'] } },
          { text: 'The BFF starts a <b>300 ms deadline</b> and calls Catalog, Pricing and Reviews <b>at the same time</b>. The total wait is the slowest call, not the sum of all three.', status: 'correct', flow: [['mbff>cat', 'mbff>inv', 'mbff>rev']], badges: { mbff: 'deadline 300 ms' } },
          { text: 'It joins the three answers in memory, keeps the 8 fields the screen shows and drops the rest. The phone gets one small response.', status: 'correct', flow: [['cat>mbff', 'inv>mbff', 'rev>mbff'], 'mbff>gw', 'gw>mob'], ok: ['mbff', 'mob'], badges: { mob: ['small payload', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose a BFF</b> when one screen needs several services and the client is on a slow network. The cost is one more small service to run. <b>You do not need one</b> for a single web app that talks to a handful of services over a fast network.', status: 'choose', nodes: ['mbff', 'gw'], ok: ['mbff'], badges: { gw: ['stays generic', 'info'] } }
        ]
      },
      {
        id: 'clients', title: 'Different clients get different backends', tone: 'info',
        steps: [
          { text: 'The web app shows the same product with more detail. Its own BFF returns a larger response and can change several times a day, together with the web release.', status: 'correct', flow: ['web>gw', 'gw>wbff', ['wbff>cat', 'wbff>inv', 'wbff>rev']], badges: { wbff: 'rich payload' } },
          { text: 'A mobile app that is already installed cannot be changed, and old versions stay in use for years. The Mobile BFF keeps <code>/mobile/v1</code> working and adapts when a service behind it changes, so old apps do not break.', status: 'correct', flow: ['mob>gw', 'gw>mbff', ['mbff>cat', 'mbff>inv']], badges: { mbff: 'shields old apps' } },
          { text: 'Outside partners get the <b>Public API</b>: stable resources, strict limits, and long notice before anything is removed. It exposes less, and never the internal screen shapes.', status: 'correct', flow: ['partner>gw', 'gw>pub', ['pub>cat', 'pub>inv']], badges: { pub: 'v1 for years' } },
          { text: 'Each backend is owned by the team that owns its client. The risk is <b>duplicated logic</b>: the same rule written in two BFFs, which then drift apart. The fix: when a rule appears in two of them, move it down into a service that both call.', status: 'tradeoff', nodes: ['wbff', 'mbff', 'pub'], warn: ['wbff', 'mbff'], badges: { mbff: ['same rule twice?', 'warn'] }, tone: 'warn' },
          { text: '<b>Choose one BFF per kind of client</b> when the clients want different data or release at different speeds. <b>Choose a single shared API</b> while the clients are alike. Keep only shaping and joining in a BFF; business rules belong in the services.', status: 'choose', nodes: ['wbff', 'mbff', 'pub'], badges: { wbff: ['one per client type', 'info'] } }
        ]
      },
      {
        id: 'slow', title: 'One service is slow: wait, or answer without it', tone: 'err',
        steps: [
          { text: 'Reviews has a bad release and answers in 2 seconds. Catalog and Pricing answer in 40 ms.', status: 'problem', flow: ['mob>gw', 'gw>mbff', ['mbff>cat', 'mbff>inv', 'mbff>rev']], err: ['rev'], badges: { rev: ['2 s', 'err'] } },
          { text: 'With <b>no deadline</b>, the BFF waits for all three. Every product screen now takes 2 s. Waiting requests pile up inside the BFF until it runs out of threads or connections, and then the BFF itself stops answering. This is wrong: the least important part took the whole screen down.', status: 'wrong', nodes: ['mbff', 'rev'], err: ['rev', 'mbff'], badges: { mbff: ['all requests stuck', 'err'] }, tone: 'err' },
          { text: 'The fix: a <b>deadline, and a split into required and optional parts</b>. The BFF gives Reviews 150 ms. Then it returns the product and price with <code>topReviews: null</code> and <code>degraded: ["reviews"]</code>, which tells the app to hide the reviews box. This is a partial response.', status: 'fix', flow: [['cat>mbff', 'inv>mbff'], 'mbff>gw', 'gw>mob'], warn: ['rev'], ok: ['mbff'], badges: { mbff: ['partial response', 'ok'] }, tone: 'warn' },
          { text: 'A <b>circuit breaker</b> on the calls to Reviews then stops calling it for a while, so the BFF does not even spend the 150 ms. If <b>Pricing</b>, a required part, were down, the right answer is a fast error: a product screen without a price is useless.', status: 'fix', nodes: ['mbff', 'rev', 'inv'], ok: ['mbff'], badges: { rev: ['breaker open', 'warn'], inv: 'required' }, tone: 'ok' },
          { text: '<b>Always set a deadline on fan-out.</b> Mark a part <b>optional</b> if the screen is still useful without it (reviews, recommendations): drop it when it is late. Mark a part <b>required</b> only if the screen is useless without it (price): fail fast when it is late.', status: 'choose', nodes: ['inv', 'rev'], badges: { inv: ['required: fail fast', 'info'], rev: ['optional: drop', 'info'] } }
        ]
      },
      {
        id: 'scale', title: 'Sale day: every request multiplies', tone: 'warn',
        steps: [
          { text: 'A sale brings 10× traffic. Every screen request becomes three calls to services, so the services see the load multiplied. A list screen with 20 products is worse.', status: 'problem', flow: [['web>gw', 'mob>gw'], ['gw>wbff', 'gw>mbff']], hot: ['gw', 'mbff', 'wbff'], badges: { gw: ['10× traffic', 'warn'] } },
          { text: 'A carelessly written list endpoint calls Pricing once per product: 1 call for the list plus 20 for the prices. This is the <b>N+1</b> pattern. It turns one request into dozens, and with that many calls one of them is very likely to be slow. This is wrong.', status: 'wrong', flow: ['mbff>cat', 'mbff>inv', 'mbff>inv', 'mbff>inv'], err: ['inv'], badges: { inv: ['20 calls / request', 'err'] }, tone: 'err' },
          { text: 'The fix: <b>batch</b>. One <code>BatchGetPrices(ids)</code> call per service returns all 20 prices. In GraphQL the same idea is a loader that collects the ids during one request and fetches them together.', status: 'fix', flow: [['mbff>cat', 'mbff>inv']], ok: ['inv'], badges: { inv: ['1 batched call', 'ok'] }, tone: 'ok' },
          { text: 'Then protect against slow cases. Give each service its own pool of connections, so one slow service cannot use them all (a bulkhead). Cache catalog data in the BFF for a short time. Do not retry from the BFF when the deadline is nearly used up.', status: 'fix', nodes: ['mbff', 'cat', 'rev'], ok: ['mbff'], badges: { mbff: ['bulkheads + cache', 'ok'] } },
          { text: '<b>Rule: one call per service per screen.</b> If the number of calls grows with the number of items on the page, add a batch endpoint to the service. Never loop over items and call a service for each one.', status: 'choose', nodes: ['mbff', 'inv'], badges: { inv: ['batch, do not loop', 'info'] } }
        ]
      },
      {
        id: 'fed', title: 'Another option: GraphQL federation', tone: 'info',
        steps: [
          { text: 'Instead of one BFF per client, the clients send <b>GraphQL</b> queries to one <b>router</b>. A GraphQL query lists exactly the fields the client wants, so each client shapes its own response and no per-client backend is needed for that.', flow: [['web>gw', 'mob>gw'], 'gw>mbff'], hidden: ['wbff', 'pub', 'partner'], labels: { mbff: { label: 'GraphQL router', sub: 'query planner' } } },
          { text: 'Each service team publishes a <b>subgraph</b>: its part of one shared schema (the list of all types and fields). <code>Product</code> is identified by its id (<code>@key(fields: "id")</code>). Reviews adds a <code>reviews</code> field to it without touching the code of Catalog.', status: 'correct', nodes: ['cat', 'inv', 'rev'], hidden: ['wbff', 'pub', 'partner'], labels: { mbff: { label: 'GraphQL router', sub: 'query planner' }, cat: { sub: 'subgraph: Product' }, rev: { sub: 'subgraph: +reviews' }, inv: { sub: 'subgraph: +price' } } },
          { text: 'The router builds a <b>query plan</b>: fetch the product from Catalog, then ask Pricing and Reviews at the same time for their fields of that same product, then merge. The router does the composition that a BFF would have done by hand.', status: 'correct', flow: ['mbff>cat', ['mbff>inv', 'mbff>rev']], hidden: ['wbff', 'pub', 'partner'], labels: { mbff: { label: 'GraphQL router', sub: 'query planner' } }, badges: { mbff: 'plan: 1 then 2 parallel' } },
          { text: 'Partial failure is built into the format: a field that failed and is allowed to be empty comes back as <code>null</code>, with an entry in <code>errors</code>. The cost: one router and one schema shared by everyone, which need agreed rules, and limits on how expensive a query may be.', status: 'tradeoff', flow: [['cat>mbff', 'inv>mbff'], 'mbff>gw'], hidden: ['wbff', 'pub', 'partner'], labels: { mbff: { label: 'GraphQL router', sub: 'query planner' } }, warn: ['rev'], ok: ['mbff'], badges: { mbff: ['data + errors', 'ok'] } },
          { text: '<b>Choose federation</b> when many teams supply data to many clients and the organisation can look after one shared schema. <b>Choose hand-written BFFs</b> for a few clients and teams: they are simpler to build and to debug. For one client, federation is too much machinery.', status: 'choose', nodes: ['mbff'], hidden: ['wbff', 'pub', 'partner'], labels: { mbff: { label: 'GraphQL router', sub: 'query planner' } }, badges: { mbff: ['many teams, many clients', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Two questions pick the design: <b>how many kinds of client do you have, and how many services does one screen need?</b> Whatever the answer, the gateway stays thin.', status: 'choose', nodes: ['gw'], badges: { gw: ['generic work only', 'info'] } },
          { text: '<b>One web app, a fast network, few services:</b> no BFF needed. A plain gateway route is enough, and the web app can join the data itself.', status: 'correct', nodes: ['web', 'gw'], hidden: ['mob', 'partner', 'wbff', 'mbff', 'pub'], ok: ['web'] },
          { text: '<b>A mobile app, or several services per screen:</b> choose a <b>BFF</b>, owned by the team that builds that client. Give each kind of client its own when their needs differ.', status: 'correct', flow: ['mob>gw', 'gw>mbff', ['mbff>cat', 'mbff>inv', 'mbff>rev']], ok: ['mbff'], badges: { mbff: ['mobile team owns it', 'ok'] }, tone: 'ok' },
          { text: '<b>Inside every BFF:</b> call the services at the same time, set a deadline, and decide for each part whether it is required (fail fast) or optional (drop it when late).', status: 'correct', nodes: ['mbff', 'inv', 'rev'], ok: ['mbff'], warn: ['rev'], badges: { mbff: ['parallel + deadline', 'ok'], rev: ['optional', 'warn'], inv: ['required', 'info'] } },
          { text: '<b>Outside partners:</b> give them a separate, stable public API with versions. Do not let them call the BFFs, whose shapes change with every screen.', status: 'correct', flow: ['partner>gw', 'gw>pub', ['pub>cat', 'pub>inv']], ok: ['pub'], badges: { pub: ['stable, versioned', 'ok'] } },
          { text: '<b>Many teams supplying many clients, and able to look after one schema:</b> choose <b>GraphQL federation</b> in place of several BFFs.', status: 'correct', flow: [['web>gw', 'mob>gw'], 'gw>mbff', ['mbff>cat', 'mbff>inv', 'mbff>rev']], hidden: ['wbff', 'pub', 'partner'], labels: { mbff: { label: 'GraphQL router', sub: 'query planner' } }, ok: ['mbff'] },
          { text: '<b>Never</b>: business rules or joins in the gateway; calls one after another when they could run together; one call per list item (N+1); or a screen that fails completely because an optional part is down.', status: 'wrong', nodes: ['gw', 'rev'], err: ['gw'], badges: { gw: ['no business logic', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are designing how a product screen gets its data from three services. Pick one option in each row, then read the diagram, the meters and the verdict below it. Every meter is a score: a long green bar is good and a short red bar is bad. The latency figures assume that one call typically takes 40 ms (the median, p50), takes 250 ms in its slow case (the 99th percentile, p99: only 1 call in 100 is slower), and that a round trip from a phone takes 120 ms. They are <em>illustrative</em>, not benchmarks.',
      meterHelp: {
        'Client round trips per screen': 'How many separate requests the app must send over its network to draw one screen. Lower is better; 1 is the goal.',
        'Screen latency p99': 'How long the slowest 1% of screens take to load (the 99th percentile). Lower is better.',
        'Partial-failure behaviour': 'What the user sees when one of the services is slow or down. A fuller bar means the screen still appears.',
        'Team autonomy': 'Whether the team that builds a screen can change its API without waiting for another team. A fuller bar is better.',
        'Duplicated logic': 'Whether the same joining code or rule has to be written in several places. A fuller bar means less duplication, which is better.',
        'Edge blast radius': 'How much breaks when the code at the entrance gets a bad release. A fuller bar means less breaks, which is better.',
        'Run cost': 'How much extra software you have to run and maintain. A fuller bar means less to run, which is better.'
      },
      controls: [
        { id: 'comp', label: 'Where the screen is composed', hint: 'Which component calls the three services and joins their answers into one screen.', type: 'seg', value: 'bff', options: [
          { v: 'client', l: 'In the client', hint: 'The app calls each service itself and joins the data on the device. Nothing extra to run. The cost: one slow network trip per service, and every app re-writes the join.' }, { v: 'gwlogic', l: 'In gateway plugins', hint: 'The shared gateway joins the data in custom plugin code. One trip for the client. The cost: product logic now lives in the front door that every team depends on.' }, { v: 'bff', l: 'BFF per client', hint: 'A small backend for each kind of client (a Backend for Frontend) joins the data. One trip, a response shaped for that client. The cost: one more service per client type.' }, { v: 'fed', l: 'GraphQL federation', hint: 'Clients send queries that name the fields they want; one router fetches them from the services. One schema for everyone. The cost: a router and a shared schema that all teams must look after.' }] },
        { id: 'own', label: 'Who owns the edge code', hint: 'Which team writes and releases the code that joins the data. "Edge" means the outer layer of the backend that clients talk to.', type: 'seg', value: 'product', options: [
          { v: 'central', l: 'Central API team', hint: 'One shared team owns it for everyone. Consistent, but every screen change from every product team waits in that team\'s queue.' }, { v: 'product', l: 'Client / product teams', hint: 'The team that builds the screen also owns its backend code, so screen and API change together. The cost: rules can be copied between teams.' }] },
        { id: 'fan', label: 'How the services are called', hint: 'Fan-out style: the order of the calls, and what happens when one is slow.', type: 'seg', value: 'deadline', options: [
          { v: 'seq', l: 'Sequential', hint: 'One call after another. Simple to write. The waiting times add up, so it is the slowest option.' }, { v: 'par', l: 'Parallel', hint: 'All calls start together, so you wait only for the slowest. Fast on a good day. One slow service still holds up the whole screen.' }, { v: 'deadline', l: 'Parallel + deadline + fallback', hint: 'All calls start together, with a fixed time limit. Optional parts that are late are left out, so the screen still appears on time. The cost: you must decide which parts are optional.' }] },
        { id: 'clients', label: 'Kinds of client', hint: 'How many different kinds of app use the backend. Different kinds want different data.', type: 'seg', value: 'many', options: [
          { v: 'one', l: 'One (web only)', hint: 'A single web app on a fast network. The simplest case; little machinery is needed.' }, { v: 'many', l: 'Web + mobile + partners', hint: 'Three kinds of client with different screens, networks and release speeds. This is the case BFFs were made for.' }] }
      ],
      evaluate(s) {
        const C = s.comp, many = s.clients === 'many', central = s.own === 'central';
        const n = 3, rtt = 120, p99 = 250, tail = 330, hop = C === 'fed' ? 15 : 5;
        let lat;
        if (C === 'client') lat = s.fan === 'seq' ? n * (rtt + p99) : s.fan === 'par' ? rtt + tail + 60 : rtt + 300 + 60;
        else lat = rtt + hop + (s.fan === 'seq' ? n * p99 : s.fan === 'par' ? tail : 300);
        const latS = Math.max(0.05, Math.min(0.95, 1.25 - lat / 900));
        const pf = s.fan === 'deadline'
          ? (C === 'client' ? [0.55, 'each client re-implements the fallbacks'] : C === 'fed' ? [0.9, 'null field + errors entry'] : [0.9, 'optional parts dropped, screen renders'])
          : s.fan === 'par' ? [0.3, 'one slow service stalls the screen'] : [0.15, 'one slow service stalls every later call'];
        const auto = C === 'client' ? [0.5, 'UI free, but coupled to every service API']
          : C === 'gwlogic' ? [central ? 0.15 : 0.3, 'every change deploys the shared gateway']
          : C === 'fed' ? [central ? 0.5 : 0.85, central ? 'one team edits every subgraph schema' : 'each team ships its own subgraph']
          : [central ? 0.25 : 0.9, central ? 'screen changes queue at the API team' : 'UI and its API ship together'];
        const dup = C === 'client' ? [many ? 0.15 : 0.5, many ? 'every client re-writes the join' : 'join lives in the web app']
          : C === 'bff' ? [many ? 0.5 : 0.85, many ? 'shared rules can drift across 3 BFFs' : 'one BFF, one copy']
          : [0.85, 'one place'];
        const blast = C === 'gwlogic' ? [0.12, 'business bugs ship on the front door']
          : C === 'fed' ? [0.5, 'router and schema are shared by all clients']
          : C === 'bff' ? [many ? 0.88 : 0.7, many ? 'a bad BFF deploy hits one client type' : 'one BFF serves everyone']
          : [0.8, 'gateway stays generic'];
        const cost = C === 'client' ? [0.9, 'nothing extra to run'] : C === 'gwlogic' ? [0.65, 'plugins + gateway releases']
          : C === 'fed' ? [0.35, 'router, schema registry, subgraph libraries'] : [many ? 0.5 : 0.7, many ? '3 small services to run' : '1 small service to run'];
        const metrics = [
          { k: 'Client round trips per screen', v: C === 'client' ? n + ' (one per service)' : '1', s: C === 'client' ? 0.25 : 0.95 },
          { k: 'Screen latency p99', v: '≈ ' + lat + ' ms', s: latS, hint: 'illustrative' },
          { k: 'Partial-failure behaviour', v: pf[1], s: pf[0] },
          { k: 'Team autonomy', v: auto[1], s: auto[0] },
          { k: 'Duplicated logic', v: dup[1], s: dup[0] },
          { k: 'Edge blast radius', v: blast[1], s: blast[0] },
          { k: 'Run cost', v: cost[1], s: cost[0], hint: 'lower bar = more to run' }
        ];
        const notes = [];
        if (C === 'gwlogic') notes.push('Thoughtworks kept <b>"overambitious API gateways"</b> on Hold from 2015 to 2018: domain logic in middleware is hard to test, hard to deploy and owned by the wrong team.');
        if (C === 'client') notes.push('Client-side composition keeps the backend simple, but each call pays the mobile network, and the app is coupled to the internal service layout.');
        if (C === 'bff' && central) notes.push('Sam Newman\'s rule is that a BFF is <b>owned by the team that owns the UI</b>. A BFF run by a central team is a second gateway with a queue in front of it.');
        if (C === 'bff' && many && !central) notes.push('Watch for the same rule copied into several BFFs. SoundCloud reported exactly this and moved shared logic into "value-added services" behind the BFFs.');
        if (C === 'fed') notes.push('Federation replaces N BFFs with one router and one schema. Add CI schema checks, query depth/cost limits and persisted queries, or one client query can fan out without bound.');
        if (s.fan === 'seq') notes.push('Sequential calls add up: ' + n + ' × p99. Only chain calls when one needs the result of another.');
        if (s.fan === 'par') notes.push('Parallel is as slow as the slowest call. Without a deadline, a single slow dependency holds every request open.');
        if (s.fan === 'deadline') notes.push('Pass the remaining deadline to each call (gRPC deadlines, a timeout header) so services stop work the BFF no longer waits for.');
        let verdict;
        if (C === 'gwlogic') verdict = '❌ <b>Bad for any system: an overambitious gateway.</b> Screen logic in shared gateway plugins ties every team to one release, and a bug there breaks every client. <b>To fix it:</b> move the joining into a BFF and keep the gateway generic.';
        else if (s.fan === 'seq') verdict = '⚠ <b>Slow: the calls run one after another</b>, so the screen waits for the sum of them. <b>To fix it:</b> call the services in parallel. Call one after another only when one call needs another\'s result.';
        else if (C === 'client' && many) verdict = '⚠ <b>Bad for mobile and for several clients.</b> Three kinds of client each make three slow network calls and each re-write the join. <b>To fix it:</b> compose in a BFF per client; this is the case BFFs exist for.';
        else if (C === 'bff' && central) verdict = '⚠ <b>Risky: a BFF without its frontend team</b> is one more shared API, and screen changes queue at the central team. <b>To fix it:</b> give each BFF to the team that owns that client.';
        else if (C === 'fed' && !many) verdict = '⚠ <b>Too much machinery for one client.</b> Federation pays off with many teams and many clients. <b>To fix it:</b> use a single BFF or a plain gateway route.';
        else if (s.fan === 'par') verdict = '👍 <b>Good on a normal day, unprotected on a bad one.</b> One slow service still stalls the whole screen. <b>To fix it:</b> add a deadline and decide which parts are optional.';
        else if (C === 'bff' && many) verdict = '✅ <b>Good: the standard shape for several kinds of client.</b> A thin gateway, one BFF per client owned by that client\'s team, parallel calls with a deadline and fallbacks. Watch for the same rule copied into two BFFs.';
        else if (C === 'bff') verdict = '👍 <b>Good for one client.</b> One BFF for one client is simply a tidy API in front of the services. Add a second BFF when a second kind of client appears, not before.';
        else if (C === 'fed') verdict = central ? '👍 <b>Good, with one change.</b> Federation works for many clients, but let the service teams own their subgraphs; keep the central team to the router and the schema rules.' : '✅ <b>Good for many teams and many clients.</b> One schema for all clients, and each team owns its part. Invest in automatic schema checks and limits on query cost.';
        else verdict = '👍 <b>Good enough for one web client</b> on a fast network: nothing extra to run. <b>Wrong once</b> a mobile app or a partner API arrives; move to a BFF then.';
        const fedL = C === 'fed', direct = C === 'client' || C === 'gwlogic';
        const hide = [];
        if (direct) hide.push('wbff', 'mbff', 'pub');
        else if (fedL || !many) hide.push('wbff', 'pub');
        if (!many) hide.push('mob', 'partner');
        const cl = many ? 'mob' : 'web';
        let flow;
        if (C === 'client') flow = [cl + '>gw', 'gw>cat', cl + '>gw', 'gw>inv', cl + '>gw', 'gw>rev'];
        else if (C === 'gwlogic') flow = [cl + '>gw', s.fan === 'seq' ? 'gw>cat' : ['gw>cat', 'gw>inv', 'gw>rev']].concat(s.fan === 'seq' ? ['gw>inv', 'gw>rev'] : []);
        else flow = [cl + '>gw', 'gw>mbff'].concat(s.fan === 'seq' ? ['mbff>cat', 'mbff>inv', 'mbff>rev'] : [['mbff>cat', 'mbff>inv', 'mbff>rev']]);
        const labels = {
          mbff: fedL ? { label: 'GraphQL router', sub: 'query planner' } : many ? { label: 'Mobile BFF', sub: central ? 'API team owns it' : 'mobile team owns it' } : { label: 'Web BFF', sub: central ? 'API team owns it' : 'web team owns it' },
          gw: C === 'gwlogic' ? { label: 'API gateway', sub: '+ joins + rules' } : { label: 'API gateway', sub: 'TLS · authn · limits' }
        };
        const badges = {};
        if (C === 'gwlogic') badges.gw = ['business logic', 'err'];
        if (s.fan === 'deadline' && !direct) badges.mbff = ['deadline 300 ms', 'ok'];
        if (s.fan !== 'deadline') badges.rev = ['can stall the screen', 'warn'];
        if (C === 'client') badges[cl] = [n + ' round trips', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: C === 'gwlogic' ? ['gw'] : [],
          warn: s.fan !== 'deadline' ? ['rev'] : [],
          ok: !direct && s.fan === 'deadline' ? ['mbff'] : [],
          hot: C === 'gwlogic' ? ['gw'] : []
        };
      }
    },

    widget: {
      title: 'Fan-out lab: sequential, parallel, deadline',
      caption: 'You are looking at a BFF building one screen from five services. Each row is one call, drawn as a bar along a time axis; the bottom row, <b>Screen</b>, is how long the user waits. Solid bars are required parts (Catalog, Pricing, Stock) and pale bars are optional parts (Reviews, Recommendations). Try this order: press <b>Send 1 request</b> with the calls one after another, then all at once, and compare the bottom bar. Next make <b>Reviews</b> slow: without a deadline the whole screen waits for it, which is the problem. Switch to <b>All at once + deadline</b>: Reviews is dropped and the screen still arrives on time, which is the fix. Then make <b>Pricing</b> slow: a required part cannot be dropped, so the screen fails fast. Press <b>Run 500 requests</b> to see the typical time and the slow cases. The log says after each run whether the result is right or a problem.'
    },

    realWorld: {
      intro: 'The names are recent, the problem is not: one general-purpose API cannot serve every client well. These are the published accounts the pattern names come from.',
      timeline: [
        { when: '2013 →', who: 'SoundCloud', title: 'BFFs replace one public API for everything', text: 'SoundCloud writes that it pioneered the Backends for Frontends pattern in 2013, moving away from a single API that served both its own apps and third parties. Its BFFs include a Mobile API (Android and iOS), a Web API and Public and Partner APIs.', src: 1 },
        { when: '2015', who: 'Thoughtworks', title: 'BFF @ SoundCloud', text: 'Lukasz Plotnicki describes SoundCloud\'s move from a monolithic Rails app towards microservices. The BFF layer hid the changes behind it from the apps, and the article gives a guideline for shared code: a library if it need not be updated everywhere at once, a service if it must.', src: 3 },
        { when: '2015', who: 'Sam Newman', title: 'Pattern: Backends For Frontends', text: 'Newman\'s write-up, partly based on interviews at SoundCloud, describes one BFF per user experience (seen at REA) and one per type of user interface (seen at SoundCloud), and ties each BFF to the team that owns the UI. InfoQ credits the term to Phil Calçado at SoundCloud.', src: 0 },
        { when: 'Nov 2015 → May 2018', who: 'Thoughtworks Technology Radar', title: '"Overambitious API gateways" on Hold', text: 'The Radar kept this blip on Hold for six editions. Gateways are useful for generic concerns such as authentication and rate limiting; domain logic such as data transformation or rule processing belongs in services owned by product teams.', src: 6 },
        { when: 'ongoing', who: 'Chris Richardson', title: 'API gateway and API composition patterns', text: 'microservices.io lists Backends for Frontends as a variation of the API gateway pattern, notes that a gateway often does API composition, and describes API composition as the simple way to query data owned by several services.', src: 4 },
        { when: '2020', who: 'Netflix', title: 'GraphQL federation for the Studio API', text: 'InfoQ reports Netflix\'s account: its API gateway had grown too hard for a single team to maintain and had effectively become a monolith, so Netflix built a federated GraphQL gateway, first for the Studio API. The hardest part was aligning the organisation.', src: 7 },
        { when: '2021', who: 'SoundCloud', title: 'Dozens of BFFs, then Value-Added Services', text: 'SoundCloud reports running dozens of BFFs and warns that they cause duplication without a wider architecture. Each BFF held the same orchestration logic for playlist metadata, so that logic moved into shared "value-added services" behind the BFFs.', src: 2 },
        { when: '2023', who: 'Netflix', title: 'Federated graph grows', text: 'An InfoQ article by Netflix engineers reports more than 200 services in the federated graph as of 2023.', src: 9 }
      ],
      lessons: [
        'Keep the gateway <b>generic</b>. If a plugin knows what a price is, move it.',
        'A BFF belongs to the <b>team that owns the client</b>, or it becomes one more shared API.',
        'BFFs duplicate logic over time. <b>Push shared rules down</b> into a service behind them.',
        'Every fan-out needs a <b>deadline</b> and a required/optional decision per part.',
        'Federation trades N BFFs for one graph: you gain a shared schema and take on <b>schema governance</b>.'
      ],
      sources: [
        { title: 'Pattern: Backends For Frontends', url: 'https://samnewman.io/patterns/architectural/bff/', pub: 'Sam Newman, 2015' },
        { title: 'Service Architecture at SoundCloud, Part 1: Backends for Frontends', url: 'https://developers.soundcloud.com/blog/service-architecture-1', pub: 'SoundCloud Backstage Blog, 2021' },
        { title: 'Service Architecture at SoundCloud, Part 2: Value-Added Services', url: 'https://developers.soundcloud.com/blog/service-architecture-2', pub: 'SoundCloud Backstage Blog, 2021' },
        { title: 'BFF @ SoundCloud', url: 'https://www.thoughtworks.com/en-us/insights/blog/bff-soundcloud', pub: 'Lukasz Plotnicki, Thoughtworks Insights, 2015' },
        { title: 'Pattern: API Gateway / Backends for Frontends', url: 'https://microservices.io/patterns/apigateway', pub: 'Chris Richardson, microservices.io' },
        { title: 'Pattern: API Composition', url: 'https://microservices.io/patterns/data/api-composition.html', pub: 'Chris Richardson, microservices.io' },
        { title: 'Overambitious API gateways', url: 'https://www.thoughtworks.com/en-us/radar/platforms/overambitious-api-gateways', pub: 'Thoughtworks Technology Radar, Hold, 2015–2018' },
        { title: 'Netflix Implements GraphQL Federation at Scale', url: 'https://www.infoq.com/news/2020/12/netflix-graphql-federation', pub: 'InfoQ, December 2020' },
        { title: 'Introduction to Entities', url: 'https://www.apollographql.com/docs/federation/entities/', pub: 'Apollo Federation documentation' },
        { title: 'Evolving the Federated GraphQL Platform at Netflix', url: 'https://www.infoq.com/articles/federated-GraphQL-platform-Netflix', pub: 'Kavitha Srinivasan, InfoQ, August 2023' },
        { title: 'A Pattern for API Backends Serving Frontends', url: 'https://www.infoq.com/news/2015/12/bff-backend-frontend-pattern', pub: 'InfoQ, December 2015' },
        { title: 'The "Backends for Frontends" Pattern at SoundCloud', url: 'https://www.infoq.com/news/2021/09/soundcloud-bff', pub: 'InfoQ, September 2021' },
        { title: 'How Netflix Scales its API with GraphQL Federation (Part 1)', url: 'https://netflixtechblog.com/how-netflix-scales-its-api-with-graphql-federation-part-1-ae3557c187e2', pub: 'Netflix Technology Blog, 2020 (the primary account behind the InfoQ report)' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Where to compose', '<b>In the client</b>: no extra backend; many network calls, and the app depends on the internal service layout', '<b>Server side (BFF)</b>: one round trip, one more service to deploy', 'Client-side for one web app on a fast network; BFF once mobile or several services per screen appear'],
        ['Shape of the API clients see', '<b>One general-purpose API</b>: one thing to run; serves no client well', '<b>BFF per client type</b>: tailored; logic can duplicate', 'One API while clients are alike; split when the data they need or their release pace starts to differ'],
        ['How many BFFs', '<b>One per interface type</b> (for example one for iOS + Android)', '<b>One per team or user experience</b>', 'Follow the team boundary: one BFF per team that ships a client'],
        ['How composition is built', '<b>Hand-written BFF</b> that makes REST (representational state transfer: plain HTTP requests) or gRPC calls: explicit, simple to debug', '<b>GraphQL federation</b>: clients pick fields, one schema, shared router', 'BFFs for a few clients and teams; federation when many teams feed many clients and can agree rules for one schema'],
        ['Slow dependency', '<b>Wait</b>: complete data, but no limit on how long the screen takes', '<b>Deadline + partial response</b>: the screen always arrives on time, sometimes with a part missing', 'Always the deadline; mark a part required only if the screen is useless without it'],
        ['Shared edge logic', '<b>Library</b> in each BFF: no extra network call, but each BFF may run a different version', '<b>Service</b> behind the BFFs: one copy; one more call', 'Library for stable helpers; service when all BFFs must change together']
      ]
    },
    failures: [
      { f: 'Business logic in the gateway', detect: 'Gateway plugins mention product words such as price or cart; feature work needs a gateway release', fix: 'Move it into a BFF or the owning service; write the short list of things the gateway is allowed to do in an architecture decision record (ADR).' },
      { f: 'No deadline on fan-out', detect: 'The slow-case latency (p99) of the BFF follows its slowest dependency; the number of unfinished requests and open connections climbs while a service behind it has an incident', fix: 'Set one overall deadline per endpoint and a shorter timeout on each call. Pass the deadline on to the services, and add a circuit breaker per dependency.' },
      { f: 'N+1 downstream calls', detect: 'A trace shows dozens of identical calls per request; calls per request grow with page size', fix: 'Add batch endpoints to the services, use a batching loader in GraphQL, and cap the page size.' },
      { f: 'All-or-nothing screen', detect: 'An outage in reviews or recommendations shows as an outage of the product page', fix: 'Mark each part as required or optional in a screen contract. Test it by making each dependency fail on purpose.' },
      { f: 'BFF logic duplicated and drifting', detect: 'Same bug fixed three times; web and mobile show different totals', fix: 'Move the shared rule into a service behind the BFFs. The BFFs keep only shaping and joining.' },
      { f: 'Retry amplification', detect: 'The request rate on a service jumps to several times normal while it is only slow, not down (a brown-out)', fix: 'Retry at one layer only, with a retry budget (a cap on retries); never retry when the deadline is nearly used up.' },
      { f: 'Unbounded GraphQL queries', detect: 'A few deeply nested queries use most of the router\'s processor time (CPU) and cause most of the load on the subgraphs', fix: 'Limits on query depth and cost, a fixed list of approved (persisted) queries for your own apps, and rate limits per client.' }
    ],

    interview: [
      { q: 'What belongs in an API gateway, and what must not go there?', a: '<p><b>Belongs:</b> generic work that is the same for every request and needs no domain knowledge: Transport Layer Security (TLS) termination (decrypting the connection), authentication (verifying the token), coarse authorisation, rate limiting, routing, request ids and tracing, load shedding (refusing some requests when overloaded).</p><p><b>Must not:</b> business rules, data transformation between domain models, joining data for a screen, workflow orchestration. That logic changes with the product, needs domain tests, and should be deployed by the team that owns it. In the gateway it ties every team to one shared release schedule, and one bug there can break every client. Thoughtworks called this the "overambitious API gateway".</p>', fu: 'Where does fine-grained authorisation go?', lvl: 'core' },
      { q: 'What is a Backend for Frontend and how is it different from a gateway?', a: '<p>A <b>Backend for Frontend (BFF)</b> is a server-side component built for <b>one kind of client</b> and owned by the team that builds that client. It exposes screen-shaped endpoints, calls the services behind it, and returns exactly what that client needs.</p><p>A gateway is shared and generic; a BFF is specific and belongs to a product team. They are usually layered: client → gateway → BFF → services. Sam Newman described the pattern in 2015, based largely on SoundCloud\'s use of it.</p>', lvl: 'core' },
      { q: 'How many BFFs should you have?', a: '<p>Follow <b>team and experience boundaries</b>, not a count. Common shapes: one per interface type (web, mobile, partner) or one per team that ships a user experience. iOS and Android can share one if the same team builds both and the screens match.</p><p>One client type needs no more than one Backend for Frontend (BFF). Too many BFFs mean duplicated logic; the cure is to push shared rules down into a service, not to merge the BFFs back into one general API.</p>', lvl: 'core' },
      { q: 'A screen needs data from five services. Walk through the latency and availability.', a: '<ul><li><b>Sequential:</b> latency is the sum of the five calls.</li><li><b>Parallel:</b> latency is the <b>slowest</b> of the five. The chance that at least one is slower than its own 99th percentile (p99, the time only 1 call in 100 exceeds) is 1 − 0.99⁵ ≈ 4.9%. So the screen\'s 95th percentile (p95) is roughly a single service\'s p99.</li><li><b>Availability:</b> if all five are required, 0.999⁵ ≈ 99.5%: five times the downtime of one service.</li></ul><p>So I call in parallel, set a deadline, and mark as many parts optional as the product allows, because availability multiplies only over required calls.</p>', fu: 'How do hedged requests (sending a second copy of a slow call to another server) change this?', lvl: 'core' },
      { q: 'How do you handle one slow or failed dependency in a composed response?', a: '<ul><li>Decide per part: <b>required</b> or <b>optional</b>, with a fallback (omit, cached value, default).</li><li>Set an overall <b>deadline</b> shorter than the client timeout, and per-call timeouts below it. Propagate the remaining time downstream.</li><li>Return a <b>partial response</b> that says what is missing, so the client hides the widget.</li><li>Add a <b>circuit breaker</b> (stop calling a failing service for a while) and a separate connection pool per dependency, so one slow service cannot use up all of the Backend for Frontend\'s (BFF\'s) connections.</li><li>If a required part fails, fail fast with a clear error.</li></ul>', lvl: 'core' },
      { q: 'When would you choose GraphQL federation instead of BFFs?', a: '<p>When <b>many teams</b> own parts of the data and <b>many clients</b> need different slices of it, and hand-written Backends for Frontends (BFFs) have become a bottleneck or a source of duplication. Each team publishes a subgraph; a router plans each query across them; clients ask for exactly the fields they need.</p><p>Costs: a shared router on the critical path, schema governance (checks in the continuous integration (CI) build that the subgraphs still combine, and an owner for every type), query cost control, and harder caching than plain HTTP GETs. For two or three clients and a handful of teams, BFFs are simpler.</p>', fu: 'How does the router fetch a field that another subgraph adds to an entity?', lvl: 'deep' },
      { q: 'Explain how federation resolves an entity across subgraphs.', a: '<p>A type marked with <code>@key</code> is an <b>entity</b>: it can be fetched by its key fields. Catalog defines <code>Product @key(fields: "id")</code>. Reviews also declares <code>Product</code> with the same key and adds <code>reviews</code>.</p><p>For a query asking for name and reviews, the router first gets the product (with its id) from Catalog, then sends Reviews a <b>representation</b> (<code>__typename</code> plus key fields) through the <code>_entities</code> field. Reviews\' reference resolver returns its fields for that key, and the router merges the results.</p>', lvl: 'deep' },
      { q: 'What is the N+1 problem in API composition and how do you remove it?', a: '<p>You fetch a list with one call, then call another service once per item. A page of 50 orders makes 51 calls. Latency and load grow with page size, and the slow case gets worse with every extra call.</p><p>Fixes: <b>batch endpoints</b> (<code>BatchGet(ids)</code>) so it is one call per service; in GraphQL, a per-request <b>batching loader</b> that collects keys and issues one fetch; cap page sizes; and when the join is heavy or needs sorting across services, use a <b>read model</b> (a copy of the data, kept ready for this query) instead of composition.</p>', lvl: 'core' },
      { q: 'Where do authentication and authorisation happen in this layout?', a: '<p><b>Authentication</b> at the gateway: verify the user token once, reject anonymous traffic early. The gateway forwards the verified identity (the token itself, or a signed internal token).</p><p><b>Authorisation</b> in layers: coarse checks at the gateway or BFF ("is this a logged-in customer"), but the <b>service that owns the data</b> makes the final decision ("may this user see this order"). A Backend for Frontend (BFF) must not be the only place a rule is enforced, because another BFF or internal caller can reach the service too.</p>', lvl: 'core' },
      { q: 'Does a BFF hold state or its own database?', a: '<p>A Backend for Frontend (BFF) normally holds <b>no durable business state</b>. It may hold a short-lived cache of downstream responses and, for browser apps, the session or OAuth tokens so they are not exposed to JavaScript (the "token handler" use of a BFF).</p><p>Once a BFF owns business data, it is a domain service and other clients will need it too. That data belongs in a service behind the BFFs.</p>', lvl: 'deep' },
      { q: 'The mobile and web BFFs now contain the same pricing rule, and they disagree. What do you do?', a: '<p>That rule is domain logic that leaked upward. I move it into the service that owns pricing (or a small service behind the Backends for Frontends, BFFs, if none does) and have both BFFs call it. SoundCloud described the same path: shared orchestration moved from BFFs into "value-added services".</p><p>To stop it recurring: a short written rule on what a BFF may contain (composition, shaping, client caching), and a review check for domain words in BFF code.</p>', lvl: 'core' },
      { q: 'A central API team owns the gateway and all aggregation endpoints. Product teams wait two weeks for each change. How do you fix this and bring people along?', a: '<p><em>Sample story with illustrative numbers. Use your own.</em><br><b>Situation:</b> one API team owned a gateway with about 60 aggregation endpoints; mobile and web features waited in its backlog. <b>Task:</b> remove the queue without losing the edge controls. <b>Action:</b> wrote an architecture decision record (ADR) splitting the layer in two: the API team keeps a thin gateway (auth, limits, routing) and offers a Backend for Frontend (BFF) template with tracing, deadlines and a client library; each client team owns its BFF. Migrated one screen first as a pilot, measured lead time, then moved endpoints route by route behind the gateway. Agreed a rule with the API team: domain logic goes to services, not BFFs. <b>Result:</b> screen changes shipped with the app release instead of two weeks later, and the gateway changed a few times a quarter instead of weekly.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Spring Boot BFF: parallel calls, deadline, optional part', lang: 'java',
        code: `// Spring Boot 3.3+, Java 21 (virtual threads), spring-web RestClient
@RestController
class ProductScreenController {
  private final RestClient catalog, pricing, reviews;
  private final ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor();

  ProductScreenController(RestClient.Builder b) {   // builder has connect/read timeouts set
    this.catalog = b.clone().baseUrl("http://catalog").build();
    this.pricing = b.clone().baseUrl("http://pricing").build();
    this.reviews = b.clone().baseUrl("http://reviews").build();
  }

  @GetMapping("/mobile/v1/product-screen/{id}")
  ProductScreen screen(@PathVariable String id) {
    var product = CompletableFuture.supplyAsync(() ->
        catalog.get().uri("/products/{id}", id).retrieve().body(Product.class), pool);
    var price = CompletableFuture.supplyAsync(() ->
        pricing.get().uri("/prices/{id}", id).retrieve().body(Price.class), pool);
    var topReviews = CompletableFuture.supplyAsync(() ->
            reviews.get().uri("/products/{id}/reviews?limit=3", id).retrieve().body(Reviews.class), pool)
        .completeOnTimeout(null, 150, TimeUnit.MILLISECONDS)   // optional: give up early
        .exceptionally(e -> null);                            // optional: errors become "missing"
    try {
      // required parts share one 300 ms deadline
      CompletableFuture.allOf(product, price).orTimeout(300, TimeUnit.MILLISECONDS).join();
    } catch (CompletionException e) {
      throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, "product or price unavailable");
    }
    Reviews r = topReviews.join();
    return new ProductScreen(product.join().id(), product.join().title(), price.join(),
        r, r == null ? List.of("reviews") : List.of());   // tell the app what is missing
  }
}`,
        note: 'The three calls start at once, so the wait is the slowest call. <code>completeOnTimeout</code> stops <i>waiting</i> but does not cancel the HTTP call, so the <code>RestClient</code> must also have a read timeout. In production add a circuit breaker per dependency (Resilience4j) and pass the remaining deadline downstream.'
      },
      {
        title: 'Go BFF: errgroup with a context deadline', lang: 'go',
        code: `// Go 1.22+, golang.org/x/sync/errgroup
func (h *Handler) ProductScreen(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 300*time.Millisecond)
	defer cancel()
	id := r.PathValue("id")

	var out Screen
	g, gctx := errgroup.WithContext(ctx) // first required error cancels the others
	g.Go(func() (err error) { out.Product, err = h.catalog.Get(gctx, id); return })
	g.Go(func() (err error) { out.Price, err = h.pricing.Get(gctx, id); return })
	g.Go(func() error { // optional part: never fails the group
		rctx, c := context.WithTimeout(gctx, 150*time.Millisecond)
		defer c()
		rv, err := h.reviews.Top(rctx, id, 3)
		if err != nil {
			out.Degraded = append(out.Degraded, "reviews")
			return nil
		}
		out.Reviews = rv
		return nil
	})
	if err := g.Wait(); err != nil {
		http.Error(w, "product or price unavailable", http.StatusGatewayTimeout)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(out)
}`,
        note: 'Each goroutine writes different fields of <code>out</code>, so there is no data race. The context carries the deadline into every client call: when it expires, the outgoing HTTP or gRPC requests are cancelled, not just ignored. With gRPC the deadline also travels to the server.'
      },
      {
        title: 'GraphQL federation: two subgraphs, one Product', lang: 'graphql',
        code: `# --- catalog subgraph (owned by the Catalog team) ---
extend schema @link(url: "https://specs.apollo.dev/federation/v2.5", import: ["@key"])

type Product @key(fields: "id") {
  id: ID!
  title: String!
  thumbUrl: String
}

type Query {
  product(id: ID!): Product
}

# --- reviews subgraph (owned by the Reviews team) ---
extend schema @link(url: "https://specs.apollo.dev/federation/v2.5", import: ["@key"])

type Product @key(fields: "id") {
  id: ID!
  rating: Float            # nullable: if Reviews is down the field is null
  topReviews(limit: Int = 3): [Review!]
}

type Review {
  id: ID!
  stars: Int!
  text: String!
}

# --- what the mobile app sends to the router ---
query ProductScreen($id: ID!) {
  product(id: $id) { title thumbUrl rating topReviews { stars text } }
}`,
        note: 'The router fetches <code>title</code> and <code>thumbUrl</code> from Catalog, then asks Reviews for <code>rating</code> and <code>topReviews</code> of the same <code>id</code> through the <code>_entities</code> field. Keep fields from optional services <b>nullable</b>: a failed non-null field would null out its parent instead of just that field.'
      }
    ],

    related: ['ms-communication', 'ms-data', 'ms-discovery-config-security', 'api-design', 'resiliency-patterns', 'sd:api-gateway', 'sd:rate-limiter']
  });
})();
