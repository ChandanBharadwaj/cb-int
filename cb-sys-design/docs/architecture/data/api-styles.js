(function () {
  // Simple screen model used by the calculator: REST needs 2 dependent waves when it makes more than one call.
  const restWaves = (v) => (v.calls > 1 ? 2 : 1);
  const kb = (x) => (x >= 1024 * 1024 ? (x / 1024 / 1024).toFixed(1) + ' GB' : x >= 1024 ? (x / 1024).toFixed(1) + ' MB' : x.toFixed(1) + ' KB');

  SD.register({
    slug: 'api-styles',
    domain: 5,
    title: 'API Styles: REST vs gRPC vs GraphQL',
    examples: 'Stripe, Google, GitHub, Netflix',
    tagline: 'Three ways to talk over a network: <b>resources over HTTP</b> (REST), <b>typed remote calls</b> (gRPC) and a <b>query language</b> (GraphQL). Pick per boundary, not per company.',
    tldr: {
      problem: 'Teams argue "REST or GraphQL or gRPC?" as if one must win. The wrong pick shows up later: a mobile screen that needs five calls on 4G, a public API nobody can call with curl, or internal JSON that burns CPU on every hop.',
      idea: 'Choose by <b>who the client is</b> and <b>what the data looks like</b>. <b>REST</b> for public and partner APIs (HTTP caching, any language). <b>GraphQL</b> at the edge for your own UIs that compose many sources. <b>gRPC</b> between services (binary, typed, streaming, deadlines). Mixing them is normal.',
      insight: 'Interview line: "I pick the style per boundary. Public: REST with OpenAPI, because reach and HTTP caching matter most. Our apps: a GraphQL BFF so each screen is one round trip. Inside: gRPC with protobuf and deadlines. One domain model underneath, generated contracts on top."',
      numbers: [
        { v: '2015', l: 'gRPC (Feb) and GraphQL (Sep) open-sourced by Google and Facebook' },
        { v: '10+ yrs', l: 'Google ran Stubby, gRPC\'s internal predecessor, before 2015 (grpc.io)' },
        { v: '1 vs 2–4', l: 'round trips for one composed mobile screen: GraphQL/BFF vs plain REST (illustrative)' }
      ]
    },

    intro: {
      what: 'An <b>API style</b> is the shape of the conversation between a client and a server. <b>REST</b> exposes <b>resources</b> (things with URLs) that you read and change with standard HTTP methods. <b>gRPC</b> lets one program call a function on another machine, using a typed contract and a compact binary format called <b>protocol buffers</b>. <b>GraphQL</b> lets the client send a <b>query</b> that names exactly the fields it wants, across many types, in one request.',
      analogy: {
        icon: '🍽️',
        title: 'Ordering food three ways',
        text: '<b>REST</b> is a fixed menu: every dish has a number, anyone can order it, and the takeaway counter can keep popular dishes warm (that is HTTP caching). <b>GraphQL</b> is a custom order form: you tick exactly the items and sides you want for your table, and the waiter collects them from several stations in one trip. <b>gRPC</b> is the kitchen intercom: staff use short coded calls, very fast, but customers cannot use it. The analogy breaks in one place: GraphQL does not cook anything itself; resolvers still call the same back-end services.'
      },
      problem: 'A mobile product page needs the product, its seller, the top reviews and some recommendations. With four REST endpoints the app makes <b>two waves of calls</b> on a slow network and downloads whole resources to show a few fields. Inside, services pass JSON back and forth with no shared types. <b>Which style should each boundary use, and how do you mix them without three separate models?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One REST style everywhere',
          text: 'Every service exposes REST/JSON. The mobile app calls each one it needs. Services call each other with REST too. It is familiar, and curl works everywhere.',
          scene: {
            nodes: [
              { id: 'app', label: 'Mobile app', sub: 'product page', kind: 'client', at: [210, 0] },
              { id: 'p', label: 'Products', sub: 'GET /products/42', kind: 'service', at: [70, 110] },
              { id: 'r', label: 'Reviews', sub: 'GET /reviews', kind: 'service', at: [210, 110] },
              { id: 's', label: 'Sellers', sub: 'GET /sellers/7', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 'app', to: 'p' }, { from: 'app', to: 'r' }, { from: 'app', to: 's' }],
            flow: ['app>p', ['app>r', 'app>s']]
          }
        },
        {
          stage: 'breaks',
          title: 'Chatty on mobile, loose inside',
          text: 'Each wave costs a full mobile round trip, so the page waits on <b>two or more trips</b> and downloads fields it never shows. Inside, untyped JSON breaks silently when a field is renamed, and there is no standard way to stream or set deadlines.',
          scene: {
            nodes: [
              { id: 'app', label: 'Mobile app', sub: '2 waves · 4G', kind: 'client', at: [210, 0] },
              { id: 'p', label: 'Products', sub: '12 KB, need 1 KB', kind: 'service', at: [70, 110] },
              { id: 'r', label: 'Reviews', sub: 'over-fetch', kind: 'service', at: [210, 110] },
              { id: 's', label: 'Sellers', sub: 'field renamed', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 'app', to: 'p' }, { from: 'app', to: 'r' }, { from: 'app', to: 's' }],
            flow: ['app>p', ['app>r', 'app>s']],
            warn: ['app', 'p', 'r'], err: ['s'],
            badges: { app: ['slow screen', 'warn'], s: ['client broke', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'A style per boundary',
          text: 'The app sends <b>one GraphQL query</b> to a BFF (backend for frontend) near the services. The BFF fans out over <b>gRPC</b>, with typed contracts and deadlines. Partners still get <b>REST</b>, which a CDN can cache.',
          scene: {
            nodes: [
              { id: 'app', label: 'Mobile app', sub: '1 GraphQL query', kind: 'client', at: [210, 0] },
              { id: 'bff', label: 'GraphQL BFF', sub: 'composes screen', kind: 'edge', at: [210, 110] },
              { id: 'p', label: 'Products', sub: 'gRPC', kind: 'service', at: [70, 220] },
              { id: 'r', label: 'Reviews', sub: 'gRPC', kind: 'service', at: [210, 220] },
              { id: 's', label: 'Sellers', sub: 'gRPC', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'app', to: 'bff' }, { from: 'bff', to: 'p' }, { from: 'bff', to: 'r' }, { from: 'bff', to: 's' }],
            flow: ['app>bff', ['bff>p', 'bff>r', 'bff>s'], 'bff>app'],
            ok: ['app', 'bff'],
            badges: { app: ['1 round trip', 'ok'] }
          }
        }
      ],
      usedBy: ['GitHub (REST and GraphQL public APIs)', 'Google Cloud APIs (gRPC with REST mapping)', 'Netflix (federated GraphQL)', 'Stripe (REST public API)', 'Kubernetes API server (REST, protobuf internally)', 'Envoy and Istio (gRPC control plane)'],
      whenToUse: [
        '<b>REST</b>: public or partner APIs, simple CRUD over resources, anything that benefits from HTTP and CDN caching',
        '<b>GraphQL</b>: your own web and mobile apps that compose many entities per screen, with many client teams',
        '<b>gRPC</b>: service-to-service calls with high volume, strict types, streaming, and deadlines across hops'
      ],
      whenNot: [
        '<b>GraphQL</b> for a small CRUD API with one client: it adds a query engine, cost limits and N+1 risks for little gain',
        '<b>gRPC</b> straight to browsers or third parties: browsers need a gRPC-Web proxy and partners want curl (see <a href="ms-edge-bff.html">Edge, gateways and BFF</a>)',
        'Choosing a style to fix a bad contract: style does not replace contract design (see <a href="api-design.html">API Design</a>)'
      ],
      glossary: [
        { term: 'Resource', def: 'A thing with its own URL, such as /orders/42, read and changed with HTTP methods.' },
        { term: 'Protocol buffers (protobuf)', def: 'Google\'s language-neutral schema and binary format; fields are identified by numbers, not names.' },
        { term: 'Over-fetching / under-fetching', def: 'Getting more fields than you need, or too few so that you must make more calls.' },
        { term: 'Resolver', def: 'The function that produces the value of one GraphQL field, often by calling a back-end service.' },
        { term: 'N+1 problem', def: 'Loading a list, then making one extra call per item; fixed in GraphQL with batching (DataLoader).' },
        { term: 'BFF (backend for frontend)', def: 'A thin server-side layer shaped for one client type, which composes back-end calls.' },
        { term: 'gRPC-Web', def: 'A variant of gRPC that browsers can call, through a proxy such as Envoy.' },
        { term: 'Persisted query', def: 'A GraphQL query stored on the server and called by its hash, so it can use GET and HTTP caching.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Choose per boundary</b>: public, own clients and internal calls are different decisions',
        '<b>Contract first</b>: OpenAPI, .proto or GraphQL SDL is the source of truth, and code is generated from it',
        '<b>One domain model</b>: styles are adapters over the same services, not three copies of the logic',
        '<b>Consistent error model</b> per style, mapped from the same domain errors',
        '<b>Deadlines and timeouts</b> propagate across every hop',
        '<b>Additive evolution</b>: new fields and methods are added; removals follow a deprecation process'
      ],
      nonFunctional: [
        'Composed mobile screen in ≤ 1 round trip from the client (<em>example target</em>)',
        'Public GET endpoints cacheable: CDN hit ratio ≥ 60% on catalog reads (<em>example target</em>)',
        'Internal call p99 overhead of serialization &lt; 1 ms (<em>rule of thumb</em> for protobuf)',
        'Zero breaking changes merged: schema diff check in CI for every contract',
        'GraphQL query cost and depth limited; no single query fans out to more than N back-end calls',
        'Every client can be generated from the contract in its own language within a day'
      ],
      outOfScope: [
        '<b>Style wars</b>: one style mandated everywhere, whatever the client',
        '<b>GraphQL as a database</b>: exposing tables 1:1, so clients couple to storage',
        '<b>RPC over REST URLs</b>: <code>POST /getUserById</code> with none of REST\'s caching or semantics',
        '<b>Public gRPC only</b>: partners forced to install codegen to read a price',
        '<b>Unbounded GraphQL</b>: no depth, cost or rate limits, so one query takes down the back end'
      ]
    },

    calculator: {
      inputs: [
        { id: 'rtt', label: 'Client round-trip time (mobile 4G ≈ 50–150 ms)', min: 5, max: 400, value: 120, unit: 'ms' },
        { id: 'calls', label: 'REST calls needed for one screen', min: 1, max: 12, value: 4 },
        { id: 'kb', label: 'Average REST response size', min: 0.5, max: 50, step: 0.5, value: 4, unit: 'KB' },
        { id: 'used', label: 'Share of returned fields the screen uses', min: 5, max: 100, value: 30, unit: '%' },
        { id: 'hit', label: 'HTTP cache hit ratio for REST GETs', min: 0, max: 95, value: 50, unit: '%' },
        { id: 'screens', label: 'Screens loaded per day', min: 10000, max: 1000000000, value: 10000000, log: true, fmt: 'num' }
      ],
      outputs: [
        { label: 'REST screen latency (network only, 2 waves if > 1 call)', fmt: 'raw', f: (v) => Math.round(restWaves(v) * v.rtt) + ' ms' },
        { label: 'GraphQL/BFF screen latency (1 trip + ~10 ms fan-out)', fmt: 'raw', f: (v) => Math.round(v.rtt + 10) + ' ms' },
        { label: 'Bytes per screen: REST · GraphQL (JSON) · gRPC-style protobuf', fmt: 'raw', f: (v) => { const r = v.calls * v.kb, g = r * v.used / 100; return r.toFixed(1) + ' · ' + g.toFixed(1) + ' · ~' + (g * 0.5).toFixed(1) + ' KB'; } },
        { label: 'Origin requests/day: REST (after cache) · GraphQL POST', fmt: 'raw', f: (v) => SD.fmt.num(v.screens * v.calls * (1 - v.hit / 100)) + ' · ' + SD.fmt.num(v.screens) },
        { label: 'Origin egress/day: REST (after cache) · GraphQL', fmt: 'raw', f: (v) => kb(v.screens * v.calls * v.kb * (1 - v.hit / 100)) + ' · ' + kb(v.screens * v.calls * v.kb * v.used / 100) },
        { label: 'Break-even cache hit ratio where REST egress = GraphQL egress', fmt: 'raw', f: (v) => (v.used >= 100 ? '0%' : Math.round((1 - v.used / 100) * 100) + '%') }
      ],
      note: 'All numbers are a <em>model</em>, not a benchmark. Protobuf at about half the size of the same JSON is a <em>rule of thumb</em>; real ratios depend on field names, numbers vs strings, and compression. Notice the trade: GraphQL wins on round trips and bytes for composed screens, but <b>REST wins at the origin once a cache absorbs most reads</b>. Persisted GraphQL queries over GET narrow that gap.'
    },

    api: [
      { m: 'ADR', p: 'ADR-031: API style per boundary', d: 'Public: REST + OpenAPI 3.1. First-party apps: GraphQL BFF. Service-to-service: gRPC + protobuf. Events: AsyncAPI. Records the reasons, the exceptions, and who owns each contract.' },
      { m: 'YAML', p: 'openapi.yaml (OpenAPI 3.1)', d: 'Resources, methods, status codes, <code>Cache-Control</code> and <code>ETag</code> rules, and the <code>application/problem+json</code> error schema (RFC 9457).' },
      { m: 'DOC', p: 'catalog/v1/catalog.proto', d: 'Services, messages and <b>field numbers</b>. Removed fields become <code>reserved</code>. Optional <code>google.api.http</code> options map RPCs to REST paths for transcoding.' },
      { m: 'DOC', p: 'schema.graphql (SDL)', d: 'Types, queries, mutations and subscriptions. Old fields are marked <code>@deprecated(reason: …)</code> instead of starting a v2.' },
      { m: 'POLICY', p: 'Breaking-change gate', d: '<code>buf breaking</code> for .proto, <code>openapi-diff</code> for OpenAPI and <code>graphql-inspector diff</code> for SDL run in CI; a breaking change needs an approved ADR.' },
      { m: 'POLICY', p: 'GraphQL operation limits', d: 'Max depth, max cost per query, per-client rate limits, persisted queries only in production for first-party clients.' }
    ],
    dataModel: [
      { name: 'api_inventory', store: 'Postgres / developer portal', fields: [['api_id', 'text', 'pk'], ['style', 'REST|GRAPHQL|GRPC'], ['audience', 'PUBLIC|PARTNER|FIRST_PARTY|INTERNAL', 'idx'], ['owner_team', 'text', 'idx'], ['contract_url', 'text'], ['status', 'ACTIVE|DEPRECATED|SUNSET']], note: 'One row per API surface. The portal and the gateway read it.' },
      { name: 'persisted_queries', store: 'Postgres / Redis', fields: [['sha256', 'char(64)', 'pk'], ['client_id', 'text', 'idx'], ['query', 'text'], ['registered_at', 'timestamptz']], note: 'Built from client code at release time. The BFF accepts only known hashes, so queries are cacheable over GET and abuse is limited.' },
      { name: 'error_code_map', store: 'Shared library', fields: [['domain_error', 'text', 'pk'], ['http_status', 'int'], ['grpc_code', 'text'], ['graphql_code', 'text']], note: 'For example NOT_FOUND → 404 → <code>NOT_FOUND</code> (5) → <code>extensions.code = "NOT_FOUND"</code>. One map keeps the three styles consistent.' }
    ],

    architecture: {
      title: 'One platform, three styles: REST at the edge, GraphQL for apps, gRPC inside',
      nodes: [
        { id: 'web', label: 'Web app', sub: 'React SPA', kind: 'client', wide: [90, 60], tall: [70, 0], tip: 'Your own browser client. Sends GraphQL queries (or gRPC-Web through a proxy).' },
        { id: 'mob', label: 'Mobile app', sub: 'iOS / Android', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Your own app on a slow network. Fewer round trips matter most here.' },
        { id: 'partner', label: 'Partner / public', sub: 'curl · any language', kind: 'external', wide: [90, 400], tall: [350, 0], tip: 'Third parties. They expect REST, JSON, OpenAPI docs and HTTP caching.' },
        { id: 'bff', label: 'GraphQL BFF', sub: 'one query per screen', kind: 'edge', wide: [330, 140], tall: [105, 105], tip: 'Spring for GraphQL or a federation gateway. Resolvers call services over gRPC, batched with DataLoader.' },
        { id: 'cdn', label: 'CDN', sub: 'caches GET + ETag', kind: 'edge', wide: [290, 400], tall: [350, 105], tip: 'Caches public REST GET responses by URL, using Cache-Control and ETag.' },
        { id: 'gw', label: 'API gateway', sub: 'REST · auth · limits', kind: 'edge', wide: [490, 400], tall: [350, 215], tip: 'Public REST. Can transcode REST/JSON to gRPC using google.api.http options.' },
        { id: 'cat', label: 'Catalog svc', sub: 'products · sellers', kind: 'service', wide: [700, 60], tall: [70, 325], tip: 'Owns products and sellers. Exposes a gRPC service from a .proto contract.' },
        { id: 'rev', label: 'Reviews svc', sub: 'gRPC · protobuf', kind: 'service', wide: [700, 200], tall: [210, 325], tip: 'Owns reviews. Server-streaming RPC for live updates.' },
        { id: 'ord', label: 'Orders svc', sub: 'gRPC · protobuf', kind: 'service', wide: [700, 340], tall: [350, 325], tip: 'Owns orders. Public order APIs reach it through the gateway.' },
        { id: 'odb', label: 'Postgres', sub: 'orders DB', kind: 'store', wide: [900, 340], tall: [350, 435], tip: 'The style of API does not change the data model underneath.' }
      ],
      edges: [
        { from: 'web', to: 'bff', bidi: true, label: 'GraphQL' },
        { from: 'mob', to: 'bff', bidi: true },
        { from: 'bff', to: 'cat', label: 'gRPC' },
        { from: 'bff', to: 'rev' },
        { from: 'bff', to: 'ord' },
        { from: 'partner', to: 'cdn', label: 'REST' },
        { from: 'cdn', to: 'gw' },
        { from: 'gw', to: 'ord' },
        { from: 'gw', to: 'rev' },
        { from: 'ord', to: 'odb' }
      ]
    },

    scenarios: [
      {
        id: 'screen', title: 'Product page via GraphQL BFF', tone: 'ok',
        steps: [
          { text: 'The mobile app sends <b>one</b> query: <code>product(id) { title price seller { name } reviews(first: 3) { stars } }</code>.', flow: ['mob>bff'], badges: { mob: '1 request' } },
          { text: 'The BFF resolves each field. Product with its seller (Catalog) and reviews are fetched <b>in parallel over gRPC</b>, each with a deadline passed down from the client\'s timeout.', flow: [['bff>cat', 'bff>rev']], badges: { bff: 'deadline 300 ms' } },
          { text: 'Responses are small protobuf messages. The BFF builds JSON with <b>only the requested fields</b>.', flow: [['cat>bff', 'rev>bff']], ok: ['bff'] },
          { text: 'One round trip from the phone. The cost moved to the server side, on fast links inside the data centre.', flow: ['bff>mob'], ok: ['mob'], badges: { mob: ['1 trip · 1.2 KB', 'ok'] }, tone: 'ok' }
        ]
      },
      {
        id: 'rest', title: 'Same page via plain REST', tone: 'warn',
        steps: [
          { text: 'Without a BFF the app calls the services itself. First <code>GET /products/42</code>: it needs the <code>sellerId</code> before it can ask for the seller.', flow: ['mob>bff', 'bff>cat'], labels: { bff: { label: 'Gateway', sub: 'pass-through REST' } }, badges: { mob: 'wave 1' } },
          { text: 'Then a second wave: <code>GET /sellers/7</code> and <code>GET /products/42/reviews</code>. Each wave costs a full mobile round trip.', flow: [['bff>cat', 'bff>rev']], labels: { bff: { label: 'Gateway', sub: 'pass-through REST' } }, warn: ['mob'], badges: { mob: ['wave 2', 'warn'] }, tone: 'warn' },
          { text: 'Each response is the whole resource: descriptions, image lists, timestamps. The screen uses a small part: <b>over-fetching</b>.', nodes: ['mob'], warn: ['mob'], badges: { mob: ['4 calls · 9 KB', 'warn'] } },
          { text: 'REST can fix this too: sparse fieldsets (<code>?fields=</code>), compound documents (<code>?include=seller</code>), or a REST BFF endpoint per screen. Each is a contract you must maintain.', nodes: ['bff'], ok: ['bff'], tone: 'ok' }
        ]
      },
      {
        id: 'public', title: 'Traffic spike on the public REST API', tone: 'info',
        steps: [
          { text: 'A partner\'s app goes viral and sends 20× normal traffic to <code>GET /v1/products/42</code>.', flow: ['partner>cdn'], hot: ['cdn'], badges: { cdn: ['20× GETs', 'warn'] } },
          { text: 'The response has <code>Cache-Control: public, max-age=60</code> and an <code>ETag</code>. The CDN serves almost all requests <b>from cache</b>; the origin sees about one per minute per URL.', nodes: ['cdn'], ok: ['cdn'], badges: { cdn: ['HIT', 'ok'] } },
          { text: 'When the cache entry expires, the CDN revalidates with <code>If-None-Match</code>. Unchanged data costs a <b>304 Not Modified</b>, with no body.', flow: ['cdn>gw', 'gw>ord', 'ord>gw', 'gw>cdn'], badges: { gw: '304' } },
          { text: 'GraphQL over POST and gRPC get no help from HTTP caches; they would hit the origin every time. That is a main reason public APIs stay REST.', nodes: ['gw', 'ord'], ok: ['ord'], tone: 'ok' }
        ]
      },
      {
        id: 'stream', title: 'Live order status: streaming', tone: 'info',
        steps: [
          { text: 'The web app subscribes to order status: a GraphQL <b>subscription</b> over WebSocket to the BFF.', flow: ['web>bff'], badges: { web: 'subscribe' } },
          { text: 'The BFF opens a <b>server-streaming gRPC call</b> <code>WatchOrder</code>. One HTTP/2 stream stays open; updates arrive as messages.', flow: ['bff>ord'], badges: { ord: 'stream ⇢' } },
          { text: 'Each status change flows back as a protobuf message, then as a subscription event to the browser.', flow: ['ord>bff', 'bff>web', 'ord>bff', 'bff>web'], ok: ['web'], badges: { web: ['SHIPPED', 'ok'] } },
          { text: 'Browsers cannot speak native gRPC (HTTP/2 trailers are not exposed). Via gRPC-Web they get server streaming only; for two-way streams use WebSocket.', nodes: ['web', 'bff'], tone: 'warn', warn: ['web'] }
        ]
      },
      {
        id: 'nplus1', title: 'GraphQL query storm: N+1 and cost', tone: 'err',
        steps: [
          { text: 'A new screen queries 50 products, each with its seller and top reviews. The schema allows it.', flow: ['web>bff'], badges: { bff: '50 products' } },
          { text: 'Naive resolvers fetch the seller and the reviews <b>once per product</b>: 1 + 50 + 50 back-end calls for one query. That is the <b>N+1 problem</b>.', flow: [['bff>cat', 'bff>rev'], ['bff>cat', 'bff>rev'], ['bff>cat', 'bff>rev']], err: ['bff', 'cat', 'rev'], badges: { bff: ['101 calls', 'err'], rev: ['overloaded', 'err'] }, tone: 'err' },
          { text: 'Fix 1: <b>batching</b>. A DataLoader (Spring <code>@BatchMapping</code>) collects keys per request and sends one <code>BatchGetSellers(ids)</code> call.', flow: [['bff>cat', 'bff>rev']], ok: ['bff'], badges: { bff: ['3 calls', 'ok'] } },
          { text: 'Fix 2: <b>limits</b>. Maximum depth and cost per query, persisted queries only in production, and per-client rate limits.', nodes: ['bff'], ok: ['bff', 'rev'], tone: 'ok' }
        ]
      }
    ],

    knobs: {
      intro: 'Pick the client and the style, then add streaming and network distance. Meter values are <em>illustrative</em> judgements for a composed product screen, not benchmarks.',
      controls: [
        { id: 'client', label: 'Who is the client?', type: 'seg', value: 'apps', options: [
          { v: 'public', l: 'Public / partners' }, { v: 'apps', l: 'Our web + mobile apps' }, { v: 's2s', l: 'Internal services' }] },
        { id: 'style', label: 'API style', type: 'seg', value: 'graphql', options: [
          { v: 'rest', l: 'REST + JSON' }, { v: 'graphql', l: 'GraphQL' }, { v: 'grpc', l: 'gRPC + protobuf' }] },
        { id: 'stream', label: 'Needs server push?', type: 'seg', value: 'no', options: [
          { v: 'no', l: 'No: request/response' }, { v: 'yes', l: 'Yes: live updates' }] },
        { id: 'rtt', label: 'Client round-trip time', type: 'range', min: 1, max: 300, step: 1, value: 100, unit: 'ms', kind: 'ms' }
      ],
      evaluate(s) {
        const C = s.client, St = s.style, push = s.stream === 'yes';
        const waves = St === 'rest' ? 2 : 1;
        const ms = waves * s.rtt + (St === 'rest' ? 0 : 10);
        const reach = {
          public: { rest: [0.95, 'any language, curl, OpenAPI'], graphql: [0.65, 'needs GraphQL know-how'], grpc: [0.25, 'codegen; browsers need a proxy'] },
          apps: { rest: [0.85, 'native fetch everywhere'], graphql: [0.9, 'Apollo / Relay / codegen'], grpc: [0.45, 'gRPC-Web via Envoy'] },
          s2s: { rest: [0.7, 'works, loosely typed'], graphql: [0.35, 'odd fit between services'], grpc: [0.95, 'generated stubs, deadlines'] }
        }[C][St];
        let streamV, streamS;
        if (!push) { streamV = 'not needed'; streamS = 0.8; }
        else if (St === 'grpc') { streamV = C === 's2s' ? 'native bidi streams' : 'server streams only via gRPC-Web'; streamS = C === 's2s' ? 0.95 : 0.55; }
        else if (St === 'graphql') { streamV = 'subscriptions over WebSocket'; streamS = 0.65; }
        else { streamV = 'add SSE or WebSocket beside it'; streamS = 0.45; }
        const metrics = [
          { k: 'Round trips per screen', v: waves + ' × ' + s.rtt + ' ms ≈ ' + Math.round(ms) + ' ms', s: Math.max(0.05, 1 - ms / 600) },
          { k: 'Payload size', v: { rest: 'whole resources (over-fetch)', graphql: 'only asked fields (JSON)', grpc: 'binary protobuf, smallest' }[St], s: { rest: 0.4, graphql: 0.75, grpc: 0.92 }[St] },
          { k: 'HTTP caching', v: { rest: 'GET + ETag, CDN-friendly', graphql: 'POST; needs persisted GET', grpc: 'none at HTTP layer' }[St], s: { rest: 0.92, graphql: 0.35, grpc: 0.15 }[St] },
          { k: 'Client reach', v: reach[1], s: reach[0] },
          { k: 'Schema evolution', v: { rest: 'OpenAPI + URL/header versions', graphql: 'add fields, @deprecated', grpc: 'field numbers + buf breaking' }[St], s: { rest: 0.55, graphql: 0.82, grpc: 0.82 }[St] },
          { k: 'Streaming', v: streamV, s: streamS },
          { k: 'Ops & security load', v: { rest: 'mature gateways, WAF, limits', graphql: 'cost limits, N+1, field auth', grpc: 'L7 load balancing for HTTP/2' }[St], s: { rest: 0.85, graphql: 0.4, grpc: 0.62 }[St] }
        ];
        const notes = [];
        if (St === 'rest' && C === 'apps') notes.push('Plain REST makes the app do the composition. A REST BFF endpoint per screen, or <code>?include=</code>, gets you back to one round trip.');
        if (St === 'graphql') notes.push('Use DataLoader batching (<code>@BatchMapping</code> in Spring for GraphQL) and depth/cost limits from day one.');
        if (St === 'graphql' && C === 'public') notes.push('Public GraphQL works (GitHub runs one) but needs query cost accounting per client and good docs; most partners still expect REST.');
        if (St === 'grpc' && C !== 's2s') notes.push('Browsers cannot read HTTP/2 trailers, so gRPC needs gRPC-Web and a proxy (Envoy). For partners, transcode to REST with <code>google.api.http</code>.');
        if (St === 'grpc' && C === 's2s') notes.push('Use client-side or L7 load balancing: one long-lived HTTP/2 connection defeats a plain L4 balancer.');
        if (St === 'rest' && C === 's2s') notes.push('REST inside works, but you lose generated types, deadlines and streaming. Teams usually move hot paths to gRPC.');
        if (s.rtt >= 150 && St === 'rest') notes.push('At ' + s.rtt + ' ms per trip, each extra wave of calls is visible to the user.');
        const best = { public: 'rest', apps: 'graphql', s2s: 'grpc' }[C];
        let verdict;
        if (St === best) verdict = { public: '✅ <b>REST for public APIs</b>: widest reach, HTTP caching and a CDN in front. Publish OpenAPI and version carefully.', apps: '✅ <b>GraphQL BFF for your apps</b>: one round trip per screen and no over-fetch. Pay for it with cost limits and batching.', s2s: '✅ <b>gRPC between services</b>: typed contracts, small binary payloads, deadlines and streaming.' }[C];
        else if (C === 'apps' && St === 'rest') verdict = '👍 <b>REST works for your apps</b> if you add a BFF or compound endpoints; otherwise screens pay extra round trips.';
        else if (C === 'public' && St === 'grpc') verdict = '⚠ <b>Partners cannot curl gRPC.</b> Keep gRPC inside and expose REST through transcoding.';
        else if (C === 's2s' && St === 'graphql') verdict = '⚠ <b>GraphQL between services</b> adds a query engine where a typed RPC is simpler. Keep it at the edge.';
        else if (C === 'apps' && St === 'grpc') verdict = '⚠ <b>gRPC to browsers</b> needs gRPC-Web and a proxy, and loses client streaming. Fine for some internal tools.';
        else verdict = '👍 <b>Workable</b>, but not the default for this client. Check the weakest meter.';
        if (push && St === 'rest' && verdict.indexOf('✅') === 0) verdict += ' For live updates add SSE or a webhook.';
        const hide = C === 'public' ? ['web', 'mob', 'bff'] : C === 'apps' ? ['partner', 'cdn', 'gw'] : ['web', 'mob', 'partner', 'cdn', 'gw'];
        const flow = C === 'public' ? ['partner>cdn', 'cdn>gw', 'gw>ord', 'ord>odb'] : C === 'apps' ? ['mob>bff', ['bff>cat', 'bff>rev', 'bff>ord']] : [['bff>cat', 'bff>rev', 'bff>ord'], 'ord>odb'];
        const lab = { rest: { label: 'REST BFF', sub: 'endpoint per screen' }, graphql: { label: 'GraphQL BFF', sub: 'one query per screen' }, grpc: { label: 'Envoy proxy', sub: 'gRPC-Web → gRPC' } }[St];
        const labels = { bff: C === 's2s' ? { label: 'Caller service', sub: { rest: 'REST client', graphql: 'GraphQL client', grpc: 'gRPC stub' }[St] } : lab,
          gw: { label: 'API gateway', sub: { rest: 'REST · auth · limits', graphql: 'GraphQL endpoint', grpc: 'gRPC (no curl)' }[St] },
          cdn: { label: 'CDN', sub: St === 'rest' ? 'caches GET + ETag' : 'pass-through (no cache)' } };
        const badges = {};
        if (C === 'public') badges.cdn = St === 'rest' ? ['cache HIT', 'ok'] : ['MISS', 'warn'];
        if (push) badges.ord = ['stream ⇢', 'info'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          ok: St === best ? (C === 'public' ? ['gw'] : ['bff']) : [],
          warn: St !== best ? (C === 'public' ? ['gw'] : ['bff']) : []
        };
      }
    },

    widget: {
      title: 'One screen, three styles: round trips and bytes',
      caption: 'The same product screen is fetched with <b>REST</b>, <b>GraphQL</b> and <b>gRPC</b>. Bodies are real: REST returns whole JSON resources, GraphQL runs your field selection, gRPC is <b>encoded as protobuf bytes</b>. Change the review count, network delay and fields, try a <b>repeat visit</b> to see HTTP caching, and open each payload.'
    },

    realWorld: {
      intro: 'REST came from the web itself. gRPC and GraphQL came out of two large companies in the same year, each solving its own problem.',
      timeline: [
        { when: '2012 → 2015', who: 'Facebook', title: 'GraphQL built for mobile, then open-sourced', text: 'Facebook says it built GraphQL about three years before 2015 to serve its mobile apps, then released a specification and a reference implementation and started a community at graphql.org in 2015.', src: 0 },
        { when: 'Feb 2015', who: 'Google', title: 'gRPC open-sourced', text: 'Google announced gRPC as an open-source RPC framework on <b>HTTP/2</b>, which gives it multiplexing, flow control, header compression and bidirectional streaming over one connection.', src: 1 },
        { when: 'before 2015', who: 'Google', title: 'Stubby, the predecessor', text: 'grpc.io says Google connected its microservices with a general-purpose RPC system called <b>Stubby</b> for over a decade, and built gRPC as its open, standards-based successor.', src: 2 },
        { when: 'Sep 2016', who: 'GitHub', title: 'Public GraphQL API (v4)', text: 'GitHub announced a public GraphQL API next to its REST v3 API. InfoQ reported the stated reason as the limited scalability of its REST contracts for clients that needed many requests.', src: 3 },
        { when: '2017', who: 'Google', title: 'API Design Guide published', text: 'Google published the design guide it had used internally since 2014: <b>resource-oriented design</b> with standard methods (List, Get, Create, Update, Delete) that maps to both gRPC and REST.', src: 4 },
        { when: 'Oct 2018', who: 'gRPC project', title: 'gRPC-Web generally available', text: 'gRPC-Web reached GA for browser clients, with <b>Envoy</b> as the default proxy that translates to native gRPC.', src: 5 },
        { when: '2020', who: 'Netflix', title: 'Federated GraphQL for Studio', text: 'Netflix described moving its Studio API from a single GraphQL gateway owned by one team to <b>federation</b>, where domain teams own parts of one graph.', src: 6 },
        { when: 'current', who: 'GraphQL Foundation', title: 'GraphQL over HTTP: GET for queries', text: 'graphql.org guidance: servers should accept POST, may accept GET for queries, and GET with persisted documents lets clients use HTTP and CDN caching. The GraphQL-over-HTTP spec is still a draft.', src: 7 }
      ],
      lessons: [
        'Styles came from <b>different problems</b>: mobile data composition (GraphQL), internal RPC at scale (gRPC), the open web (REST).',
        'Big platforms <b>run several styles</b>: GitHub offers REST and GraphQL; Google maps gRPC to REST.',
        'Browsers and partners decide the edge: REST or GraphQL outside, gRPC inside.',
        'GraphQL scales organisationally only with ownership rules (federation) and query limits.'
      ],
      sources: [
        { title: 'GraphQL: A data query language', url: 'https://engineering.fb.com/2015/09/14/core-data/graphql-a-data-query-language/', pub: 'Engineering at Meta, 2015' },
        { title: 'Introducing gRPC, a new open source HTTP/2 RPC Framework', url: 'https://developers.googleblog.com/2015/02/introducing-grpc-new-open-source-http2.html', pub: 'Google Developers Blog, Feb 2015' },
        { title: 'About gRPC', url: 'https://grpc.io/about/', pub: 'grpc.io' },
        { title: 'The GitHub GraphQL API', url: 'https://github.blog/engineering/the-github-graphql-api/', pub: 'GitHub Blog, Sep 2016' },
        { title: 'API design guide', url: 'https://docs.cloud.google.com/apis/design', pub: 'Google Cloud documentation' },
        { title: 'gRPC-Web is Generally Available', url: 'https://grpc.io/blog/gRPC-web-ga/', pub: 'grpc.io blog, 2018' },
        { title: 'How Netflix Scales its API with GraphQL Federation (Part 1)', url: 'https://netflixtechblog.com/how-netflix-scales-its-api-with-graphql-federation-part-1-ae3557c187e2', pub: 'Netflix TechBlog, Nov 2020' },
        { title: 'Serving over HTTP', url: 'https://graphql.org/learn/serving-over-http', pub: 'graphql.org' },
        { title: 'GitHub Adopts New GraphQL API', url: 'https://www.infoq.com/news/2016/10/graphQL-GitHub', pub: 'InfoQ, Oct 2016' },
        { title: 'AIP-121: Resource-oriented design', url: 'https://google.aip.dev/121', pub: 'Google API Improvement Proposals' }
      ]
    },

    tradeoffs: {
      headers: ['Concern', 'REST + JSON', 'GraphQL', 'gRPC + protobuf'],
      rows: [
        ['Data shape', 'Resources and links; one URL per thing', '<b>Graph</b>: client picks fields across types', 'Methods with typed request/response messages'],
        ['Round trips / payload', 'Several calls; over-fetch unless you add fieldsets', '<b>One request</b>, exact fields, JSON', 'One call per RPC; <b>smallest binary</b> payload'],
        ['Streaming', 'SSE, WebSocket or webhooks beside it', 'Subscriptions (usually WebSocket)', '<b>Native</b> server, client and bidi streams'],
        ['Browser + caching', 'Native; <b>HTTP and CDN caching</b> for free', 'Native; caching needs persisted GET queries', 'Needs gRPC-Web proxy; no HTTP caching'],
        ['Evolution & errors', 'URL/header versions; status codes + problem+json', 'No versions: add fields, <code>@deprecated</code>; <code>errors[]</code> with 200 status', 'Field numbers, <code>reserved</code>; status codes + rich details'],
        ['Default for', '<b>Public and partner APIs</b>', '<b>First-party apps</b> composing many sources', '<b>Service-to-service</b>']
      ]
    },
    failures: [
      { f: 'Chatty REST clients', detect: 'Mobile traces show 3+ sequential waves per screen; slow p95 on poor networks', fix: 'BFF endpoint or GraphQL per screen; <code>?include=</code> compound documents.' },
      { f: 'GraphQL N+1 fan-out', detect: 'Back-end calls per GraphQL request grow with list size', fix: 'DataLoader / <code>@BatchMapping</code>, batch RPCs, trace per resolver.' },
      { f: 'Expensive or malicious queries', detect: 'Few queries dominate CPU; deep nesting in logs', fix: 'Depth and cost limits, persisted queries only, per-client rate limits, timeouts.' },
      { f: 'gRPC load imbalance', detect: 'One pod hot, others idle, behind an L4 balancer', fix: 'L7 (Envoy, service mesh) or client-side balancing; cap connection age.' },
      { f: 'Breaking a protobuf contract', detect: 'Old clients decode garbage or drop fields after a deploy', fix: 'Never reuse field numbers; mark removed ones <code>reserved</code>; <code>buf breaking</code> in CI.' },
      { f: 'Errors hidden in GraphQL 200s', detect: 'Dashboards show 0% errors while users see failures', fix: 'Metric on <code>errors[]</code> by <code>extensions.code</code>; alert per operation, not per HTTP status.' }
    ],

    interview: [
      { q: 'REST, gRPC or GraphQL: how do you decide?', a: '<p>I decide per <b>boundary</b>, by client and data shape:</p><ul><li><b>Public/partner</b>: REST + OpenAPI. Any language can call it, and HTTP/CDN caching works.</li><li><b>Our own apps</b>: GraphQL (or a REST BFF) so a screen is one round trip with exactly the fields it needs.</li><li><b>Service-to-service</b>: gRPC. Typed contracts, small payloads, deadlines, streaming.</li></ul><p>Then I check streaming needs, team skills and tooling.</p>', lvl: 'core' },
      { q: 'What does REST actually mean? Is JSON over HTTP REST?', a: '<p>Roy Fielding defined REST in his 2000 dissertation as an architectural style with constraints: client-server, stateless, cacheable, uniform interface, layered system, optional code on demand. The uniform interface includes resources identified by URIs and hypermedia.</p><p>Most "REST" APIs are resource-oriented JSON over HTTP without hypermedia (Richardson level 2). That is fine; just do not call <code>POST /getUser</code> REST.</p>', lvl: 'core' },
      { q: 'Why is gRPC faster than REST/JSON, and when does it not matter?', a: '<ul><li><b>Protobuf</b> is binary with numbered fields: smaller and cheaper to parse than JSON text.</li><li><b>HTTP/2</b> multiplexes many calls over one connection with compressed headers.</li><li>Generated stubs avoid hand-written parsing.</li></ul><p>It matters little when a call is dominated by a 50 ms database query or when payloads are tiny. It matters on high-volume internal hops and on CPU-bound services.</p>', lvl: 'core' },
      { q: 'How do you cache GraphQL?', a: '<p>HTTP caches key on URL and usually skip POST, so plain GraphQL is not CDN-cacheable.</p><ul><li><b>Persisted queries</b> called by hash over <b>GET</b> with <code>Cache-Control</code>: cacheable by URL.</li><li><b>Client normalized cache</b> (Apollo, Relay) keyed by type + id.</li><li><b>Server-side</b> caches per resolver or per back-end call.</li></ul>', lvl: 'core' },
      { q: 'How do you evolve each style without breaking clients?', a: '<ul><li><b>REST</b>: additive changes; for breaking ones a new version (URL or header) with Deprecation/Sunset dates.</li><li><b>GraphQL</b>: no versions; add fields, mark old ones <code>@deprecated</code>, watch field usage, remove when unused.</li><li><b>gRPC</b>: never change or reuse a field number; removed fields become <code>reserved</code>; new package (<code>v2</code>) for breaking changes; <code>buf breaking</code> in CI.</li></ul><p>Contract details are on the <a href="api-design.html">API Design</a> page.</p>', lvl: 'core' },
      { q: 'How do errors work in each style?', a: '<ul><li><b>REST</b>: HTTP status code plus a body, ideally <code>application/problem+json</code> (RFC 9457).</li><li><b>gRPC</b>: one of 17 status codes (OK plus 16 errors such as NOT_FOUND, UNAVAILABLE, DEADLINE_EXCEEDED) plus a message and optional rich details (<code>google.rpc.Status</code>).</li><li><b>GraphQL</b>: usually HTTP 200 with an <code>errors</code> array and partial <code>data</code>; put a code in <code>extensions</code>.</li></ul><p>Map them all from one domain error table so clients see the same meaning.</p>', lvl: 'deep' },
      { q: 'What is the N+1 problem in GraphQL and how do you fix it?', a: '<p>A list field returns N items; each item\'s nested field runs its own resolver, so you make 1 + N back-end calls.</p><p>Fix with <b>batching</b>: a DataLoader collects all keys requested in one tick and calls a batch endpoint once (Spring for GraphQL: <code>@BatchMapping</code>). Add per-request caching and query cost limits.</p>', lvl: 'core' },
      { q: 'Can a browser call gRPC directly?', a: '<p>Not native gRPC: browsers do not expose HTTP/2 framing and trailers to JavaScript. Use <b>gRPC-Web</b> with a proxy (Envoy is the default), which supports unary and server streaming but not client or bidi streaming. Alternatives: Connect protocol, or REST/JSON transcoding with <code>google.api.http</code>.</p>', lvl: 'deep' },
      { q: 'How do you load-balance gRPC?', a: '<p>gRPC keeps long-lived HTTP/2 connections and multiplexes calls on them. An L4 balancer pins all calls of a client to one backend. Use <b>L7</b> balancing (Envoy, a service mesh) or <b>client-side</b> balancing with name resolution, and limit max connection age so clients rebalance.</p>', lvl: 'deep' },
      { q: 'Should microservices talk GraphQL to each other?', a: '<p>Rarely. Between services you want a narrow, typed, owned contract with deadlines and streaming: gRPC (or events). GraphQL\'s strength is <b>client-driven composition</b> at the edge. Federation is the exception: a gateway composes subgraphs owned by teams, but clients are still at the edge.</p>', fu: 'How is federation different from schema stitching?', lvl: 'core' },
      { q: 'Design the API layer for a marketplace with a public partner API, web and mobile apps, and 30 microservices.', a: '<ul><li>Services: gRPC, contracts in one repo with <code>buf</code> lint and breaking checks.</li><li>Apps: a GraphQL BFF (or federation) with persisted queries, DataLoader and cost limits.</li><li>Partners: REST + OpenAPI through a gateway, CDN for catalog GETs, webhooks for events.</li><li>One error code table, deadlines propagated end to end, tracing through every layer.</li></ul>', lvl: 'deep' },
      { q: 'Your teams want to replace the public REST API with GraphQL. How do you respond?', a: '<p><em>Sample story with illustrative details. Use your own.</em><br><b>Situation</b>: web and mobile teams were frustrated by chatty REST calls and proposed moving the whole public API to GraphQL. <b>Task</b>: fix their pain without breaking partners. <b>Action</b>: measured round trips per screen; wrote an ADR that added a GraphQL BFF for first-party apps only, kept public REST stable with OpenAPI and caching, and put both on the same gRPC services; agreed query cost limits and persisted queries with the app teams. <b>Result</b>: app screens went to one round trip, partners saw no change, and the decision was reusable for later APIs.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'gRPC service in Spring Boot 3 (grpc-java), with deadline and status codes', lang: 'java',
        code: `// catalog/v1/catalog.proto
//   service CatalogService {
//     rpc GetProduct(GetProductRequest) returns (Product) {
//       option (google.api.http) = { get: "/v1/products/{id}" };  // REST transcoding
//     }
//     rpc WatchPrice(WatchPriceRequest) returns (stream PriceUpdate);
//   }
//   message Product { string id = 1; string title = 2; int64 price_cents = 3;
//                     reserved 4;  string seller_id = 5; }   // never reuse 4
@Service  // registered by your gRPC starter (Spring gRPC or grpc-spring-boot-starter)
public class CatalogGrpcService extends CatalogServiceGrpc.CatalogServiceImplBase {
  private final ProductRepository repo;
  private final PriceFeed prices;
  public CatalogGrpcService(ProductRepository repo, PriceFeed prices) {
    this.repo = repo; this.prices = prices;
  }

  @Override
  public void getProduct(GetProductRequest req, StreamObserver<Product> out) {
    repo.findById(req.getId()).ifPresentOrElse(p -> {
      out.onNext(Product.newBuilder().setId(p.id()).setTitle(p.title())
          .setPriceCents(p.priceCents()).setSellerId(p.sellerId()).build());
      out.onCompleted();
    }, () -> out.onError(Status.NOT_FOUND
        .withDescription("product " + req.getId()).asRuntimeException()));
  }

  @Override  // server streaming: one HTTP/2 stream, many messages
  public void watchPrice(WatchPriceRequest req, StreamObserver<PriceUpdate> out) {
    var sub = prices.subscribe(req.getId(), cents ->
        out.onNext(PriceUpdate.newBuilder().setPriceCents(cents).build()));
    ((ServerCallStreamObserver<PriceUpdate>) out).setOnCancelHandler(sub::close);
  }
}

// Caller side: always set a deadline; it propagates to downstream calls.
// Product p = catalogStub.withDeadlineAfter(300, TimeUnit.MILLISECONDS)
//     .getProduct(GetProductRequest.newBuilder().setId("42").build());`,
        note: 'A missing deadline means a stuck downstream call can hold threads forever. <code>DEADLINE_EXCEEDED</code> and <code>UNAVAILABLE</code> are the codes clients should retry with backoff; <code>NOT_FOUND</code> and <code>INVALID_ARGUMENT</code> are not.'
      },
      {
        title: 'Spring for GraphQL BFF: one query, batched gRPC calls', lang: 'java',
        code: `// src/main/resources/graphql/schema.graphqls
//   type Query   { product(id: ID!): Product }
//   type Product { id: ID!  title: String!  price: Int!
//                  seller: Seller  reviews(first: Int = 3): [Review!]! }
//   type Seller  { id: ID!  name: String! }
//   type Review  { stars: Int!  text: String  author: String @deprecated(reason: "use authorName") }
@Controller
public class ProductGraphController {
  private final CatalogServiceGrpc.CatalogServiceBlockingStub catalog;
  private final SellerServiceGrpc.SellerServiceBlockingStub sellers;
  private final ReviewServiceGrpc.ReviewServiceBlockingStub reviews;

  public ProductGraphController(CatalogServiceGrpc.CatalogServiceBlockingStub catalog,
                                SellerServiceGrpc.SellerServiceBlockingStub sellers,
                                ReviewServiceGrpc.ReviewServiceBlockingStub reviews) {
    this.catalog = catalog; this.sellers = sellers; this.reviews = reviews;
  }

  @QueryMapping
  public Product product(@Argument String id) {
    return catalog.withDeadlineAfter(300, TimeUnit.MILLISECONDS)
        .getProduct(GetProductRequest.newBuilder().setId(id).build());
  }

  // Called ONCE for all products in the response, not once per product (no N+1)
  @BatchMapping
  public Map<Product, Seller> seller(List<Product> products) {
    var ids = products.stream().map(Product::getSellerId).distinct().toList();
    var byId = sellers.batchGetSellers(BatchGetSellersRequest.newBuilder()
            .addAllIds(ids).build())
        .getSellersList().stream()
        .collect(Collectors.toMap(Seller::getId, s -> s));
    return products.stream().collect(Collectors.toMap(p -> p, p -> byId.get(p.getSellerId())));
  }

  @SchemaMapping(typeName = "Product")
  public List<Review> reviews(Product product, @Argument int first) {
    return reviews.listReviews(ListReviewsRequest.newBuilder()
        .setProductId(product.getId()).setPageSize(first).build()).getReviewsList();
  }
}`,
        note: 'Spring for GraphQL maps fields to protobuf getters by name, so <code>title</code> resolves from <code>getTitle()</code>; add <code>@SchemaMapping</code> for fields whose names differ (here <code>price</code> from <code>price_cents</code>). Add depth/cost limits with an instrumentation bean.'
      },
      {
        title: 'Envoy: gRPC-Web for browsers + REST/JSON transcoding', lang: 'yaml',
        code: `# Excerpt of an HTTP connection manager: browsers speak gRPC-Web,
# partners speak REST/JSON, the backend only speaks gRPC.
http_filters:
  - name: envoy.filters.http.grpc_web
    typed_config:
      "@type": type.googleapis.com/envoy.extensions.filters.http.grpc_web.v3.GrpcWeb
  - name: envoy.filters.http.grpc_json_transcoder
    typed_config:
      "@type": type.googleapis.com/envoy.extensions.filters.http.grpc_json_transcoder.v3.GrpcJsonTranscoder
      proto_descriptor: /etc/envoy/catalog.pb      # buf build -o catalog.pb
      services: ["catalog.v1.CatalogService"]       # uses google.api.http options
      print_options:
        add_whitespace: false
        always_print_primitive_fields: true
  - name: envoy.filters.http.cors
    typed_config:
      "@type": type.googleapis.com/envoy.extensions.filters.http.cors.v3.Cors
  - name: envoy.filters.http.router
    typed_config:
      "@type": type.googleapis.com/envoy.extensions.filters.http.router.v3.Router
# GET /v1/products/42  ->  CatalogService.GetProduct(id: "42")  -> JSON response`,
        note: 'One gRPC implementation serves three kinds of client. CORS policy itself is set on the route or virtual host. Transcoded REST responses can carry <code>Cache-Control</code> headers so a CDN in front still helps.'
      }
    ],

    related: ['api-design', 'ms-communication', 'ms-edge-bff', 'api-styles', 'sd:api-gateway', 'sd:realtime-delivery', 'sd:cdn']
  });
})();
