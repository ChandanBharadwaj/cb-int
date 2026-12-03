(function () {
  // Simple screen model used by the calculator: REST needs 2 dependent waves when it makes more than one call.
  const restWaves = (v) => (v.calls > 1 ? 2 : 1);
  const kb = (x) => (x >= 1024 * 1024 ? (x / 1024 / 1024).toFixed(1) + ' GB' : x >= 1024 ? (x / 1024).toFixed(1) + ' MB' : x.toFixed(1) + ' KB');

  SD.register({
    slug: 'api-styles',
    domain: 5,
    title: 'API Styles: REST vs gRPC vs GraphQL',
    examples: 'Stripe, Google, GitHub, Netflix',
    tagline: 'Three ways for programs to talk over a network: <b>things with web addresses, read and changed over HTTP</b> (REST), <b>calling a function on another machine with a strict contract</b> (gRPC) and <b>a query in which the client lists the fields it wants</b> (GraphQL). Pick one per boundary (per kind of caller), not one per company.',
    tldr: {
      problem: 'Teams argue "REST or GraphQL or gRPC?" as if one must win everywhere. The wrong pick shows up later. A mobile screen needs five calls on a slow 4G phone network. A public API cannot be tried out with <code>curl</code>, the common command-line tool for HTTP. Or internal services spend processor time turning data into JSON text and back at every hop.',
      idea: 'Choose by <b>who the client is</b> and <b>what the data looks like</b>. <b>REST</b> (representational state transfer) for public and partner APIs: it works from any language, and ordinary HTTP caches can store its answers. <b>GraphQL</b> (graph query language) at the edge for your own user interfaces that combine many sources on one screen. <b>gRPC</b> (a remote procedure call framework from Google) between your own services: compact binary messages, strict types, streaming, and deadlines. Mixing them is normal.',
      insight: 'Interview line: "I pick the style per boundary. Public: REST described with OpenAPI (a standard file format for describing REST APIs), because reach and HTTP caching matter most. Our apps: a GraphQL backend for frontend (BFF), a small server made for one kind of client, so each screen is one round trip. Inside: gRPC with protocol buffers (protobuf, its binary format) and deadlines. One domain model underneath, generated contracts on top."',
      numbers: [
        { v: '2015', l: 'gRPC (Feb) and GraphQL (Sep) open-sourced by Google and Facebook' },
        { v: '10+ yrs', l: 'Google ran Stubby, gRPC\'s internal predecessor, before 2015 (grpc.io)' },
        { v: '1 vs 2–4', l: 'round trips (request out, answer back) for one mobile screen built from several sources: GraphQL through a BFF vs plain REST (illustrative)' }
      ]
    },

    intro: {
      what: 'An <b>API</b> (application programming interface) is how one program asks another for something over a network. The asker is the <b>client</b>, the answerer is the <b>server</b>. One question and its answer make a <b>round trip</b>. An <b>API style</b> is the shape of that conversation. Three styles dominate.<br><br><b>REST</b> stands for representational state transfer. The server offers <b>resources</b>: things that each have their own web address (URL), such as <code>/orders/42</code>. You read and change them with the standard HTTP methods: <code>GET</code> reads, <code>POST</code> creates, <code>PUT</code> or <code>PATCH</code> changes, <code>DELETE</code> removes. The data usually travels as JSON, a readable text format. Because a <code>GET</code> on a URL always means "read this thing", any HTTP cache can keep the answer and reuse it. A <b>content delivery network (CDN)</b> is such a cache, run on servers close to the users.<br><br><b>gRPC</b> is a remote procedure call (RPC) framework from Google. A remote procedure call lets one program call a function that runs on another machine, as if it were local. Both sides share a contract file (<code>.proto</code>) that lists the functions and the exact type of every field. Client and server code is generated from that file. Messages travel in a compact binary format called <b>protocol buffers</b> (protobuf), which is smaller and faster to process than JSON but cannot be read by eye.<br><br><b>GraphQL</b> is a query language for APIs. The server publishes a <b>schema</b>: all the types and fields that exist. The client sends one <b>query</b> that names exactly the fields it wants, across several types, and gets back exactly those in one answer.<br><br>The main idea of this page: <b>no style wins everywhere.</b> Each one is good at a different boundary. A <b>boundary</b> is a place where one kind of caller meets your system: outside companies, your own apps, or your own services calling each other.<br><br>Why it matters: on a phone network one round trip can take a tenth of a second or more, so a screen that needs several of them in a row feels slow. And a public API that outsiders cannot easily call does not get used.',
      analogy: {
        icon: '🍽️',
        title: 'Ordering food three ways',
        text: '<b>REST</b> is a fixed menu: every dish has a number, anyone can order it, and the takeaway counter can keep popular dishes warm (that is HTTP caching). <b>GraphQL</b> is a custom order form: you tick exactly the items and sides you want for your table, and the waiter collects them from several stations in one trip. <b>gRPC</b> is the kitchen intercom: staff use short coded calls, very fast, but customers cannot use it. The analogy breaks in one place: GraphQL does not cook anything itself; resolvers still call the same back-end services.'
      },
      problem: 'A mobile product page shows the product, its seller, the top reviews and some recommendations. The data lives in four REST endpoints, so the app makes <b>4 calls</b>.<br><br>They cannot all start together. The app must first load the product to learn the seller\'s id, and only then can it ask for the seller. So the calls go out in <b>2 waves</b>. On a phone network with a 120 ms round trip, that is 2 × 120 = <b>240 ms</b> of waiting on the network alone.<br><br>Each answer is the <b>whole</b> resource. With 4 KB per answer the phone downloads 16 KB. The screen shows about 30% of the fields, so only 4.8 KB was needed. Getting more than you need is called <b>over-fetching</b>.<br><br>With one GraphQL query the same screen takes <b>1 round trip</b> (about 130 ms) and downloads only the 4.8 KB.<br><br>Meanwhile, inside the company, services send each other JSON with no shared type definitions. One team renames a field, and another service breaks without any warning at build time.<br><br><b>Which style should each boundary use, and how do you mix them without building everything three times?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One REST style everywhere',
          text: 'Every service offers REST with JSON. The mobile app calls each service it needs. Services call each other with REST too. It is familiar, and <code>curl</code> works everywhere. <b>This works until</b> one screen needs data from several services over a slow network, or until many internal services depend on each other\'s untyped JSON.',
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
          text: 'The second call can only start after the first has answered, so the page waits for <b>two or more round trips</b>, and it downloads fields it never shows. Inside, JSON without types breaks silently when a field is renamed, and there is no standard way to stream data or to set a deadline. <b>This is the problem:</b> one style is being used at three boundaries that need different things.',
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
          text: 'The app sends <b>one GraphQL query</b> to a backend for frontend (BFF): a small server, close to the services, that builds the answer for one kind of client. The BFF calls the services over <b>gRPC</b>, with typed contracts and deadlines. Partners still get <b>REST</b>, which a content delivery network (CDN) can cache. <b>This is the fix because</b> each boundary gets the style that suits its caller. <b>Choose otherwise</b> for a small system with one client: plain REST everywhere is simpler.',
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
        '<b>REST</b>: public or partner APIs, simple create, read, update and delete (CRUD) operations on resources, anything that benefits from HTTP and content delivery network (CDN) caching',
        '<b>GraphQL</b>: your own web and mobile apps that compose many entities per screen, with many client teams',
        '<b>gRPC</b>: service-to-service calls with high volume, strict types, streaming, and deadlines across hops'
      ],
      whenNot: [
        '<b>GraphQL</b> for a small CRUD API with one client: it adds a query engine, limits on how expensive a query may be, and the N+1 problem (one extra back-end call per list item) for little gain',
        '<b>gRPC</b> straight to browsers or third parties: browsers need a gRPC-Web proxy (a translator in between) and partners want to test with curl (see <a href="ms-edge-bff.html">Edge, gateways and BFF</a>)',
        'Choosing a style to fix a bad contract: style does not replace contract design (see <a href="api-design.html">API Design</a>)'
      ],
      glossary: [
        { term: 'API / client / server', def: 'An API (application programming interface) is how one program asks another for something. The client asks; the server answers.' },
        { term: 'Round trip', def: 'One request travelling to the server and its answer travelling back. On a phone network this can take 50 to 150 ms.' },
        { term: 'REST (representational state transfer)', def: 'A style where the server offers resources with URLs, and clients read and change them with standard HTTP methods.' },
        { term: 'Resource', def: 'A thing with its own URL, such as /orders/42, read and changed with HTTP methods.' },
        { term: 'gRPC', def: 'A remote procedure call (RPC) framework from Google: the client calls a function on the server, using a typed contract and binary messages over HTTP/2.' },
        { term: 'Protocol buffers (protobuf)', def: 'Google\'s language-neutral contract format and binary encoding. Fields are identified by numbers, not names, which keeps messages small.' },
        { term: 'GraphQL', def: 'A query language for APIs: the client names the fields it wants, and the server returns exactly those.' },
        { term: 'Schema / contract', def: 'The written definition of what an API offers: its operations, fields and types. Code and documentation are generated from it.' },
        { term: 'OpenAPI', def: 'A standard file format for describing a REST API: its URLs, methods, inputs and answers.' },
        { term: 'Over-fetching / under-fetching', def: 'Getting more fields than you need, or too few so that you must make more calls.' },
        { term: 'Resolver', def: 'The function that produces the value of one GraphQL field, often by calling a back-end service.' },
        { term: 'N+1 problem', def: 'Loading a list with 1 call, then making one extra call for each of its N items. Fixed in GraphQL by batching: collecting the ids and fetching them in one call (a DataLoader).' },
        { term: 'BFF (backend for frontend)', def: 'A thin server-side layer made for one type of client. It collects data from several back-end services and returns one answer.' },
        { term: 'HTTP caching / CDN', def: 'Keeping a copy of an answer so the next identical request does not reach your servers. A content delivery network (CDN) does this on servers close to the users.' },
        { term: 'ETag', def: 'A version label the server attaches to an answer. The cache sends it back later to ask "has this changed?". If not, the server replies 304 Not Modified with no body.' },
        { term: 'Deadline', def: 'A time limit sent along with a call. When it passes, every service down the chain stops working on that call.' },
        { term: 'Streaming', def: 'Keeping one connection open and sending many messages over it, for example live status updates.' },
        { term: 'gRPC-Web', def: 'A variant of gRPC that browsers can call, through a proxy such as Envoy.' },
        { term: 'Persisted query', def: 'A GraphQL query stored on the server and called by its hash (a short fingerprint), so it can use GET and HTTP caching.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Choose per boundary</b>: public, own clients and internal calls are different decisions',
        '<b>Contract first</b>: the contract file is the source of truth, and code is generated from it. The file is OpenAPI for REST, <code>.proto</code> for gRPC, or the GraphQL schema definition language (SDL)',
        '<b>One domain model</b>: the three styles are thin layers over the same services, not three copies of the business logic',
        '<b>Consistent error model</b> per style, mapped from the same domain errors',
        '<b>Deadlines and timeouts</b> propagate across every hop',
        '<b>Change by adding</b>: new fields and methods are added; removing something follows a deprecation process (announce, wait, then remove)'
      ],
      nonFunctional: [
        'Composed mobile screen in ≤ 1 round trip from the client (<em>example target</em>)',
        'Public GET endpoints cacheable: CDN hit ratio ≥ 60% on catalog reads (<em>example target</em>)',
        'Turning a message into bytes and back (serialization) adds &lt; 1 ms to an internal call for 99% of calls, written p99 (<em>rule of thumb</em> for protobuf)',
        'Zero breaking changes merged: continuous integration (CI), the automated build and test run on every change, compares each contract with its previous version',
        'GraphQL query cost and depth limited; no single query fans out to more than N back-end calls',
        'Every client can be generated from the contract in its own language within a day'
      ],
      outOfScope: [
        '<b>Style wars</b>: one style mandated everywhere, whatever the client',
        '<b>GraphQL as a database</b>: exposing database tables one to one, so clients depend on how the data is stored',
        '<b>Function calls dressed as REST</b>: <code>POST /getUserById</code>, which gets none of REST\'s caching or standard meaning',
        '<b>Public gRPC only</b>: partners forced to install a code generator to read a price',
        '<b>Unbounded GraphQL</b>: no depth, cost or rate limits, so one query takes down the back end'
      ]
    },

    calculator: {
      intro: 'This compares the three styles for <b>one screen of an app</b> that needs data from several places. With plain REST the app makes several calls, and some can only start after an earlier one has answered, so they go out in waves. With GraphQL (or any backend for frontend) the app makes one call, and the server collects the data. The model shows the waiting time, the bytes downloaded and the load on your own servers (the <b>origin</b>). <b>What to look for:</b> GraphQL wins on waiting time and bytes, but REST answers can be stored in a cache, and that can make REST cheaper for your servers. <b>Try this:</b> raise the cache hit ratio from 50% to 80% and watch the REST origin traffic drop below GraphQL.',
      inputs: [
        { id: 'rtt', label: 'Round-trip time of the client (mobile 4G ≈ 50–150 ms)', help: 'Time for one request to reach the server and the answer to come back. Phone networks are slow, office networks fast. Lower is better.', min: 5, max: 400, value: 120, unit: 'ms' },
        { id: 'calls', label: 'REST calls needed for one screen', help: 'How many separate REST requests the app must make to fill one screen. More calls mean more bytes and more server load.', min: 1, max: 12, value: 4 },
        { id: 'kb', label: 'Average size of one REST answer', help: 'REST returns the whole resource, including fields the screen does not show.', min: 0.5, max: 50, step: 0.5, value: 4, unit: 'KB' },
        { id: 'used', label: 'Share of the returned fields the screen really uses', help: 'If the screen shows 30% of what REST returns, the other 70% was downloaded for nothing (over-fetching). GraphQL returns only this share.', min: 5, max: 100, value: 30, unit: '%' },
        { id: 'hit', label: 'Share of REST reads answered from a cache', help: 'The cache hit ratio: how many GET requests are served by a cache and never reach your servers. Higher is better for REST.', min: 0, max: 95, value: 50, unit: '%' },
        { id: 'screens', label: 'Screens loaded per day', help: 'How often this screen is opened per day, by all users together.', min: 10000, max: 1000000000, value: 10000000, log: true, fmt: 'num' }
      ],
      outputs: [
        { label: 'REST: network wait per screen', help: 'Round-trip time × number of waves. More than one call means 2 waves, because the second call needs data from the first. Lower is better.', fmt: 'raw', f: (v) => Math.round(restWaves(v) * v.rtt) + ' ms' },
        { label: 'GraphQL or BFF: network wait per screen', help: 'One round trip plus about 10 ms for the server to collect the data from the services behind it. Lower is better.', fmt: 'raw', f: (v) => Math.round(v.rtt + 10) + ' ms' },
        { label: 'Bytes per screen: REST · GraphQL (JSON) · gRPC-style protobuf', help: 'What the client downloads. REST sends whole resources, GraphQL only the used fields, and protobuf the same fields in binary at about half the size. Lower is better.', fmt: 'raw', f: (v) => { const r = v.calls * v.kb, g = r * v.used / 100; return r.toFixed(1) + ' · ' + g.toFixed(1) + ' · ~' + (g * 0.5).toFixed(1) + ' KB'; } },
        { label: 'Requests per day that reach your servers: REST (after cache) · GraphQL', help: 'REST requests answered by a cache never arrive. GraphQL is normally sent with POST, which caches do not store, so every screen arrives. Lower is better.', fmt: 'raw', f: (v) => SD.fmt.num(v.screens * v.calls * (1 - v.hit / 100)) + ' · ' + SD.fmt.num(v.screens) },
        { label: 'Data your servers send per day: REST (after cache) · GraphQL', help: 'Outgoing traffic from your own servers (origin egress), which you pay for. Lower is better.', fmt: 'raw', f: (v) => kb(v.screens * v.calls * v.kb * (1 - v.hit / 100)) + ' · ' + kb(v.screens * v.calls * v.kb * v.used / 100) },
        { label: 'Cache hit ratio at which REST and GraphQL send the same amount', help: 'Above this hit ratio, cached REST sends less data from your servers than GraphQL. Below it, GraphQL sends less.', fmt: 'raw', f: (v) => (v.used >= 100 ? '0%' : Math.round((1 - v.used / 100) * 100) + '%') }
      ],
      note: '<b>How the numbers are worked out.</b> REST wait = round-trip time × waves (2 waves as soon as there is more than one call). GraphQL wait = one round trip + 10 ms. REST bytes = calls × answer size. GraphQL bytes = that amount × the share of fields used. Protobuf is taken as half of the GraphQL bytes, which is a <em>rule of thumb</em>; real ratios depend on field names, numbers versus text, and compression. Server load for REST is reduced by the cache hit ratio. All of this is a <em>model</em>, not a measurement. <b>What to notice:</b> GraphQL wins on round trips and bytes for screens built from several sources, but <b>REST wins at your own servers once a cache answers most reads</b>. Persisted GraphQL queries sent with GET can be cached too, which narrows that gap.'
    },

    api: [
      { m: 'ADR', p: 'ADR-031: API style per boundary', d: 'An architecture decision record (ADR): a short note recording one decision. Public: REST + OpenAPI 3.1. First-party apps: GraphQL BFF. Service-to-service: gRPC + protobuf. Events: AsyncAPI. Records the reasons, the exceptions, and who owns each contract.' },
      { m: 'YAML', p: 'openapi.yaml (OpenAPI 3.1)', d: 'Resources, methods, status codes, <code>Cache-Control</code> and <code>ETag</code> rules, and the <code>application/problem+json</code> error format, defined in the internet standard document Request for Comments (RFC) 9457.' },
      { m: 'DOC', p: 'catalog/v1/catalog.proto', d: 'Services, messages and <b>field numbers</b>. Removed fields become <code>reserved</code>. Optional <code>google.api.http</code> options map each remote procedure call (RPC) to a REST path, so a gateway can translate between REST and gRPC (transcoding).' },
      { m: 'DOC', p: 'schema.graphql (SDL)', d: 'Types, queries, mutations and subscriptions. Old fields are marked <code>@deprecated(reason: …)</code> instead of starting a v2.' },
      { m: 'POLICY', p: 'Breaking-change gate', d: '<code>buf breaking</code> for .proto, <code>openapi-diff</code> for OpenAPI and <code>graphql-inspector diff</code> for SDL run in continuous integration (CI); a breaking change needs an approved architecture decision record.' },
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
        { id: 'web', label: 'Web app', sub: 'React SPA', kind: 'client', wide: [90, 60], tall: [70, 0], tip: 'Your own browser client, a single-page application (SPA): one page that changes its content with JavaScript. Sends GraphQL queries (or gRPC-Web through a proxy).' },
        { id: 'mob', label: 'Mobile app', sub: 'iOS / Android', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Your own app on a slow network. Fewer round trips matter most here.' },
        { id: 'partner', label: 'Partner / public', sub: 'curl · any language', kind: 'external', wide: [90, 400], tall: [350, 0], tip: 'Third parties. They expect REST, JSON, OpenAPI docs and HTTP caching.' },
        { id: 'bff', label: 'GraphQL BFF', sub: 'one query per screen', kind: 'edge', wide: [330, 140], tall: [105, 105], tip: 'Spring for GraphQL or a federation gateway. Resolvers call services over gRPC, batched with DataLoader.' },
        { id: 'cdn', label: 'CDN', sub: 'caches GET + ETag', kind: 'edge', wide: [290, 400], tall: [350, 105], tip: 'Caches public REST GET responses by URL, using Cache-Control and ETag.' },
        { id: 'gw', label: 'API gateway', sub: 'REST · auth · limits', kind: 'edge', wide: [490, 400], tall: [350, 215], tip: 'Public REST. Can transcode REST/JSON to gRPC using google.api.http options.' },
        { id: 'cat', label: 'Catalog svc', sub: 'products · sellers', kind: 'service', wide: [700, 60], tall: [70, 325], tip: 'Owns products and sellers. Exposes a gRPC service from a .proto contract.' },
        { id: 'rev', label: 'Reviews svc', sub: 'gRPC · protobuf', kind: 'service', wide: [700, 200], tall: [210, 325], tip: 'Owns reviews. Server-streaming RPC for live updates.' },
        { id: 'ord', label: 'Orders svc', sub: 'gRPC · protobuf', kind: 'service', wide: [700, 340], tall: [350, 325], tip: 'Owns orders. Public order APIs reach it through the gateway.' },
        { id: 'odb', label: 'Postgres', sub: 'orders DB', kind: 'store', wide: [900, 340], tall: [350, 435], tip: 'The orders database (DB). The style of API does not change the data model underneath.' }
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
        id: 'screen', title: 'A product page with one GraphQL query', tone: 'ok',
        steps: [
          { text: 'The mobile app sends <b>one</b> query to the backend for frontend (BFF). The query lists exactly the fields the screen shows: <code>product(id) { title price seller { name } reviews(first: 3) { stars } }</code>.', flow: ['mob>bff'], badges: { mob: '1 request' } },
          { text: 'The BFF works out each field. It fetches the product with its seller from the Catalog service and the reviews from the Reviews service <b>at the same time, over gRPC</b>. Each call carries a <b>deadline</b> (a time limit) taken from the client\'s own timeout, so no service keeps working on an answer nobody is waiting for.', status: 'correct', flow: [['bff>cat', 'bff>rev']], badges: { bff: 'deadline 300 ms' } },
          { text: 'The answers are small protobuf messages. The BFF builds a JSON answer with <b>only the requested fields</b>. Nothing extra is sent to the phone.', status: 'correct', flow: [['cat>bff', 'rev>bff']], ok: ['bff'] },
          { text: 'The phone made one round trip and received 1.2 KB. The work of collecting the data moved to the server side, where the links between machines are fast.', status: 'correct', flow: ['bff>mob'], ok: ['mob'], badges: { mob: ['1 trip · 1.2 KB', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose a GraphQL BFF</b> for your own web and mobile apps when one screen needs data from several services and the network is slow. <b>The price:</b> you must run a query engine, limit how expensive a query may be, and batch back-end calls (see the "50 products" scenario).', status: 'choose', nodes: ['bff', 'mob'], ok: ['bff'], badges: { bff: ['1 query per screen', 'ok'] } }
        ]
      },
      {
        id: 'rest', title: 'The same page with plain REST', tone: 'warn',
        steps: [
          { text: 'Without a BFF the app calls the services itself. First <code>GET /products/42</code>. The app needs the <code>sellerId</code> from this answer before it can ask for the seller, so nothing else can start yet.', flow: ['mob>bff', 'bff>cat'], labels: { bff: { label: 'Gateway', sub: 'pass-through REST' } }, badges: { mob: 'wave 1' } },
          { text: 'Then a second wave: <code>GET /sellers/7</code> and <code>GET /products/42/reviews</code>. Each wave costs one full round trip on the phone network, so the wait has doubled.', status: 'problem', flow: [['bff>cat', 'bff>rev']], labels: { bff: { label: 'Gateway', sub: 'pass-through REST' } }, warn: ['mob'], badges: { mob: ['wave 2', 'warn'] }, tone: 'warn' },
          { text: 'Each answer is the whole resource: descriptions, lists of images, timestamps. The screen uses a small part of it. This is <b>over-fetching</b>: 3 calls and 9 KB, compared with 1 trip and 1.2 KB through GraphQL.', status: 'problem', nodes: ['mob'], warn: ['mob'], badges: { mob: ['3 calls · 9 KB', 'warn'] } },
          { text: 'REST can fix this too. The client can ask for fewer fields (<code>?fields=</code>), ask for related data in the same answer (<code>?include=seller</code>), or you add one REST endpoint per screen in a BFF. Each of these is one more contract you must maintain.', status: 'fix', nodes: ['bff'], ok: ['bff'], tone: 'ok' },
          { text: '<b>Plain REST is fine for your apps</b> when a screen needs one or two calls, or when you add such a per-screen endpoint. <b>It is the wrong choice</b> when many screens each combine several sources on a slow network: then every screen pays extra round trips.', status: 'choose', nodes: ['mob', 'bff'], badges: { mob: ['count the waves', 'info'] } }
        ]
      },
      {
        id: 'public', title: 'A sudden rush on the public REST API', tone: 'info',
        steps: [
          { text: 'A partner\'s app becomes very popular and sends 20 times the normal traffic to <code>GET /v1/products/42</code>.', status: 'problem', flow: ['partner>cdn'], hot: ['cdn'], badges: { cdn: ['20× GETs', 'warn'] } },
          { text: 'The answer carries <code>Cache-Control: public, max-age=60</code>, which means "anyone may reuse this for 60 seconds", and an <code>ETag</code>, a version label. The content delivery network (CDN) serves almost all requests <b>from its cache</b> (a cache HIT). Your own servers, the origin, see about one request per minute for this URL.', status: 'correct', nodes: ['cdn'], ok: ['cdn'], badges: { cdn: ['HIT', 'ok'] } },
          { text: 'When the 60 seconds are over, the CDN asks the origin "has this changed?" by sending the ETag in an <code>If-None-Match</code> header. If the data is the same, the origin answers <b>304 Not Modified</b> with no body, which costs almost nothing.', status: 'correct', flow: ['cdn>gw', 'gw>ord', 'ord>gw', 'gw>cdn'], badges: { gw: '304' } },
          { text: 'GraphQL sent with POST and gRPC get no such help: HTTP caches do not store their answers, so every one of those requests would reach the origin. <b>Choose REST for public and partner APIs.</b> Caching is one main reason. The other is reach: any language and any tool can call it.', status: 'choose', nodes: ['gw', 'ord'], ok: ['ord'], tone: 'ok' }
        ]
      },
      {
        id: 'stream', title: 'Live order status: the server pushes updates', tone: 'info',
        steps: [
          { text: 'The web app wants to show the order status as it changes, without asking again and again. It opens a GraphQL <b>subscription</b> to the BFF: a query whose answers keep arriving. It runs over a <b>WebSocket</b>, a connection that stays open in both directions.', flow: ['web>bff'], badges: { web: 'subscribe' } },
          { text: 'The BFF opens a <b>server-streaming gRPC call</b> named <code>WatchOrder</code> to the Orders service. One stream stays open over HTTP/2, and every update arrives on it as a message. Streaming is built into gRPC, so nothing extra is needed here.', status: 'correct', flow: ['bff>ord'], badges: { ord: 'stream ⇢' } },
          { text: 'Each change of status travels back as a protobuf message to the BFF, and from there as a subscription event to the browser. The user sees SHIPPED the moment it happens.', status: 'correct', flow: ['ord>bff', 'bff>web', 'ord>bff', 'bff>web'], ok: ['web'], badges: { web: ['SHIPPED', 'ok'] } },
          { text: 'A limit to know: browsers cannot speak plain gRPC, because browser code cannot read a part of HTTP/2 that gRPC needs (the trailers). Through gRPC-Web a browser gets streams from server to client only.', status: 'tradeoff', nodes: ['web', 'bff'], tone: 'warn', warn: ['web'] },
          { text: '<b>Between services, choose gRPC streaming.</b> <b>To a browser, choose</b> a GraphQL subscription or a WebSocket when both sides send, or server-sent events (SSE), a simple one-way stream over HTTP, when only the server sends. <b>Plain REST alone cannot push</b>; the client would have to keep asking.', status: 'choose', nodes: ['bff', 'ord'], ok: ['ord'], badges: { ord: ['gRPC stream inside', 'ok'] } }
        ]
      },
      {
        id: 'nplus1', title: 'One GraphQL query that floods the back end', tone: 'err',
        steps: [
          { text: 'A new screen asks for 50 products, each with its seller and its top reviews. The schema allows this, so the query is valid.', flow: ['web>bff'], badges: { bff: '50 products' } },
          { text: 'A simple resolver (the function that fetches one field) loads the seller and the reviews <b>once per product</b>. That makes 1 + 50 + 50 = 101 back-end calls for a single query. This is the <b>N+1 problem</b>, and the Reviews service is overloaded.', status: 'wrong', flow: [['bff>cat', 'bff>rev'], ['bff>cat', 'bff>rev'], ['bff>cat', 'bff>rev']], err: ['bff', 'cat', 'rev'], badges: { bff: ['101 calls', 'err'], rev: ['overloaded', 'err'] }, tone: 'err' },
          { text: '<b>Fix 1: batching.</b> A DataLoader (in Spring: <code>@BatchMapping</code>) collects all the ids needed during one request and sends them in a single call such as <code>BatchGetSellers(ids)</code>. The 101 calls become 3.', status: 'fix', flow: [['bff>cat', 'bff>rev']], ok: ['bff'], badges: { bff: ['3 calls', 'ok'] } },
          { text: '<b>Fix 2: limits.</b> Set a maximum depth and a maximum cost per query. In production accept only persisted queries (queries registered in advance). Limit how many requests each client may send.', status: 'fix', nodes: ['bff'], ok: ['bff', 'rev'], tone: 'ok' },
          { text: '<b>If you choose GraphQL, both fixes are required from the first day.</b> A GraphQL server without batching and limits is the wrong design: one innocent or hostile query can take the back end down. If you cannot afford this care, choose REST with a per-screen endpoint.', status: 'choose', nodes: ['bff'], ok: ['bff'], badges: { bff: ['batch + limit', 'ok'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask one question for each boundary: <b>who is calling?</b> The caller decides the style. One system normally uses all three, as thin layers over the same services.', status: 'choose', nodes: ['partner', 'mob', 'cat'], badges: { mob: ['who calls?', 'info'] } },
          { text: '<b>Outside companies and the public:</b> choose <b>REST</b>. Any language and any tool can call it, and a CDN can answer most reads from its cache.', status: 'correct', flow: ['partner>cdn', 'cdn>gw'], ok: ['cdn', 'gw'], badges: { cdn: ['cache HIT', 'ok'] }, tone: 'ok' },
          { text: '<b>Your own web and mobile apps, with screens built from several sources:</b> choose a <b>GraphQL BFF</b>. One round trip per screen and no unused fields. Add batching and query limits.', status: 'correct', flow: [['web>bff', 'mob>bff']], ok: ['bff'], badges: { bff: ['1 trip per screen', 'ok'] }, tone: 'ok' },
          { text: '<b>Your own services calling each other:</b> choose <b>gRPC</b>. Typed contracts catch a renamed field at build time, messages are small, and deadlines and streaming are built in.', status: 'correct', flow: [['bff>cat', 'bff>rev', 'bff>ord']], ok: ['cat', 'rev', 'ord'], badges: { cat: ['typed', 'ok'] }, tone: 'ok' },
          { text: '<b>A small system with one client:</b> plain REST everywhere is enough. Three styles mean three sets of tools, so add GraphQL or gRPC only when you can name the problem it solves.', status: 'tradeoff', nodes: ['gw'], badges: { gw: ['REST only is fine', 'info'] } },
          { text: '<b>Never:</b> gRPC as the only public API (partners cannot test it with curl); GraphQL between your own services (a query engine where a simple typed call would do); GraphQL without batching and limits; or one style forced on every boundary.', status: 'wrong', nodes: ['partner', 'gw', 'bff'], err: ['gw'], badges: { gw: ['no public gRPC-only', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are choosing an API style for one boundary. First say <b>who the client is</b>, then pick a style, then say whether the server must push live updates and how slow the client\'s network is. Read the diagram, the seven meters and the verdict below them. On every meter a <b>longer, green bar is better</b> and a short, red bar is worse. The meters judge one product screen that needs data from several sources. Their values are <em>illustrative</em>, not measurements.',
      meterHelp: {
        'Round trips per screen': 'How long the client waits on the network for one screen: number of waves × round-trip time. A longer bar means a <b>shorter</b> wait, which is better.',
        'Payload size': 'How many bytes travel for one screen. A longer bar means <b>smaller</b> messages, which is better.',
        'HTTP caching': 'Can ordinary HTTP caches and a content delivery network (CDN) store the answers, so repeat requests never reach your servers? A longer bar is better.',
        'Client reach': 'How easily this kind of client can call the API with the tools it already has. A longer bar means easier.',
        'Schema evolution': 'How safely the API can change over time without breaking existing clients. A longer bar is better.',
        'Streaming': 'How well the style sends a continuous flow of updates from the server. A longer bar is better. If you do not need live updates, ignore this meter.',
        'Ops & security load': 'How much extra work it takes to run and protect the API in production (operations, shortened to ops). A longer bar means <b>less</b> work, which is better.'
      },
      controls: [
        { id: 'client', label: 'Who is the client?', hint: 'The caller on the other side of this boundary. This is the most important input.', type: 'seg', value: 'apps', options: [
          { v: 'public', l: 'Public / partners', hint: 'Other companies and outside developers. They use many languages and tools you do not control, and they expect to test with curl.' },
          { v: 'apps', l: 'Our web + mobile apps', hint: 'Clients your own teams build. Often on slow phone networks, with screens that combine several sources.' },
          { v: 's2s', l: 'Internal services', hint: 'Your own back-end services calling each other on a fast network, in very high numbers.' }] },
        { id: 'style', label: 'API style', hint: 'The shape of the conversation between client and server.', type: 'seg', value: 'graphql', options: [
          { v: 'rest', l: 'REST + JSON', hint: 'Resources with URLs, read and changed with HTTP methods. Works everywhere and can be cached. Often needs several calls per screen and returns unused fields.' },
          { v: 'graphql', l: 'GraphQL', hint: 'The client sends one query listing the fields it wants. One round trip and no unused fields. Hard to cache, and the server needs query limits and batching.' },
          { v: 'grpc', l: 'gRPC + protobuf', hint: 'Typed function calls with small binary messages. Fast, strict, with streaming and deadlines. Browsers need a proxy, and people cannot read the messages.' }] },
        { id: 'stream', label: 'Must the server push live updates?', hint: 'Whether the server has to send data without being asked, such as a live order status.', type: 'seg', value: 'no', options: [
          { v: 'no', l: 'No: ask and answer', hint: 'The client asks, the server answers once. Every style handles this.' },
          { v: 'yes', l: 'Yes: live updates', hint: 'The server keeps sending updates over an open connection. gRPC has this built in; GraphQL uses subscriptions; REST needs something added beside it.' }] },
        { id: 'rtt', label: 'Round-trip time of the client', hint: 'Time for one request to go out and its answer to come back. About 1 ms inside a data centre, 50 to 150 ms on a phone network. The slower it is, the more each extra round trip hurts.', type: 'range', min: 1, max: 300, step: 1, value: 100, unit: 'ms', kind: 'ms' }
      ],
      evaluate(s) {
        const C = s.client, St = s.style, push = s.stream === 'yes';
        const waves = St === 'rest' ? 2 : 1;
        const ms = waves * s.rtt + (St === 'rest' ? 0 : 10);
        const reach = {
          public: { rest: [0.95, 'any language, curl, OpenAPI'], graphql: [0.65, 'needs GraphQL know-how'], grpc: [0.25, 'needs generated code; browsers need a proxy'] },
          apps: { rest: [0.85, 'native fetch everywhere'], graphql: [0.9, 'client libraries (Apollo, Relay)'], grpc: [0.45, 'gRPC-Web via Envoy'] },
          s2s: { rest: [0.7, 'works, loosely typed'], graphql: [0.35, 'odd fit between services'], grpc: [0.95, 'generated client code, deadlines'] }
        }[C][St];
        let streamV, streamS;
        if (!push) { streamV = 'not needed'; streamS = 0.8; }
        else if (St === 'grpc') { streamV = C === 's2s' ? 'built in, in both directions' : 'server-to-client only, via gRPC-Web'; streamS = C === 's2s' ? 0.95 : 0.55; }
        else if (St === 'graphql') { streamV = 'subscriptions over WebSocket'; streamS = 0.65; }
        else { streamV = 'add server-sent events or a WebSocket beside it'; streamS = 0.45; }
        const metrics = [
          { k: 'Round trips per screen', v: waves + ' × ' + s.rtt + ' ms ≈ ' + Math.round(ms) + ' ms', s: Math.max(0.05, 1 - ms / 600) },
          { k: 'Payload size', v: { rest: 'whole resources, with unused fields', graphql: 'only the fields asked for (JSON)', grpc: 'binary protobuf, smallest' }[St], s: { rest: 0.4, graphql: 0.75, grpc: 0.92 }[St] },
          { k: 'HTTP caching', v: { rest: 'GET answers can be cached', graphql: 'POST is not cached; needs persisted GET queries', grpc: 'no HTTP caching' }[St], s: { rest: 0.92, graphql: 0.35, grpc: 0.15 }[St] },
          { k: 'Client reach', v: reach[1], s: reach[0] },
          { k: 'Schema evolution', v: { rest: 'OpenAPI + version in URL or header', graphql: 'add fields, mark old ones @deprecated', grpc: 'field numbers + automatic breaking-change check' }[St], s: { rest: 0.55, graphql: 0.82, grpc: 0.82 }[St] },
          { k: 'Streaming', v: streamV, s: streamS },
          { k: 'Ops & security load', v: { rest: 'well-known tools: gateways, firewalls, rate limits', graphql: 'query cost limits, N+1, access checks per field', grpc: 'needs a load balancer that understands HTTP/2' }[St], s: { rest: 0.85, graphql: 0.4, grpc: 0.62 }[St] }
        ];
        const notes = [];
        if (St === 'rest' && C === 'apps') notes.push('Plain REST makes the app do the composition. A REST BFF endpoint per screen, or <code>?include=</code>, gets you back to one round trip.');
        if (St === 'graphql') notes.push('Use DataLoader batching (<code>@BatchMapping</code> in Spring for GraphQL) and depth/cost limits from day one.');
        if (St === 'graphql' && C === 'public') notes.push('Public GraphQL works (GitHub runs one), but you must measure and limit the cost of queries per client and write good documentation; most partners still expect REST.');
        if (St === 'grpc' && C !== 's2s') notes.push('Browsers cannot read HTTP/2 trailers, so gRPC needs gRPC-Web and a proxy (Envoy). For partners, let a gateway translate REST to gRPC (transcoding) with <code>google.api.http</code>.');
        if (St === 'grpc' && C === 's2s') notes.push('gRPC keeps one long-lived HTTP/2 connection open and sends all calls over it. A simple load balancer that only spreads connections, called a layer 4 (L4) balancer, therefore sends everything to one server. Use one that spreads single requests, called a layer 7 (L7) balancer, or let the client spread its calls itself.');
        if (St === 'rest' && C === 's2s') notes.push('REST inside works, but you lose generated types, deadlines and streaming. Teams usually move hot paths to gRPC.');
        if (s.rtt >= 150 && St === 'rest') notes.push('At ' + s.rtt + ' ms per trip, each extra wave of calls is visible to the user.');
        const best = { public: 'rest', apps: 'graphql', s2s: 'grpc' }[C];
        let verdict;
        if (St === best) verdict = { public: '✅ <b>Good for public and partner APIs.</b> REST has the widest reach: any language can call it, and a content delivery network (CDN) in front can answer most reads from its cache. The cost: clients may need several calls. Publish an OpenAPI description and version carefully.', apps: '✅ <b>Good for your own web and mobile apps.</b> A GraphQL backend for frontend (BFF) gives one round trip per screen and no unused fields. The cost: you must add query cost limits and batching, and answers are hard to cache.', s2s: '✅ <b>Good between your own services.</b> gRPC gives typed contracts, small binary messages, deadlines and streaming. The cost: people cannot read the messages, and you need a load balancer that understands HTTP/2.' }[C];
        else if (C === 'apps' && St === 'rest') verdict = '👍 <b>Acceptable for your apps, with one condition.</b> Plain REST makes each screen pay extra round trips. <b>To fix it:</b> add a BFF endpoint per screen or compound endpoints (<code>?include=</code>), or switch to GraphQL.';
        else if (C === 'public' && St === 'grpc') verdict = '⚠ <b>Bad for public and partner APIs.</b> Partners cannot test gRPC with curl, and they must generate code before the first call. <b>To fix it:</b> keep gRPC inside and offer REST outside, translated by the gateway.';
        else if (C === 's2s' && St === 'graphql') verdict = '⚠ <b>Bad fit between services.</b> GraphQL adds a query engine where a simple typed call would do. <b>To fix it:</b> choose gRPC here and keep GraphQL at the edge, facing your apps.';
        else if (C === 'apps' && St === 'grpc') verdict = '⚠ <b>Bad for most browser apps, fine for some internal tools.</b> A browser needs gRPC-Web and a proxy, and it cannot stream from client to server. <b>To fix it:</b> choose GraphQL (or REST with a BFF) for the apps and keep gRPC behind it.';
        else verdict = '👍 <b>It works, but it is not the usual choice for this client.</b> Find the shortest bar above: that is the price you pay. <b>The usual choice here is ' + { rest: 'REST', graphql: 'GraphQL', grpc: 'gRPC' }[best] + '.</b>';
        if (push && St === 'rest' && verdict.indexOf('✅') === 0) verdict += ' For live updates add server-sent events (SSE), a one-way stream from the server, or a webhook (the server calls a URL of the partner when something changes).';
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
      caption: 'The same product screen is fetched three ways: with <b>REST</b>, <b>GraphQL</b> and <b>gRPC</b>. Each row is a timeline. A bar is one request, and bars that start later had to wait for an earlier answer. The line of text in each row counts round trips, calls, bytes and total time. The fastest row has a ★. The message bodies are real: REST returns whole JSON resources, GraphQL returns only the selected fields, and gRPC is truly encoded as protobuf bytes. <b>Try this order:</b> (1) Look at the first load: REST needs 2 round trips and several times the bytes. (2) Raise <b>Round trip</b> to 300 ms, a slow phone network: the gap grows. (3) Turn on <b>Repeat visit</b>: REST answers now come from the browser cache, which GraphQL over POST and gRPC cannot use. (4) Turn on <b>GraphQL as cacheable GET</b> to see GraphQL get part of that back. (5) Open each payload with the buttons below the picture. The notes at the bottom say which style is the right choice in the current setting, and for which kind of client.'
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
        ['Round trips / message size', 'Several calls; returns unused fields unless you let clients pick fields', '<b>One request</b>, exactly the fields asked for, JSON', 'One call per function; <b>smallest binary</b> messages'],
        ['Streaming', 'Needs an addition: server-sent events (SSE), a WebSocket or webhooks', 'Subscriptions (usually over a WebSocket)', '<b>Built in</b>: server-to-client, client-to-server and both directions at once'],
        ['Browser + caching', 'Works in every browser; <b>HTTP and content delivery network (CDN) caching</b> for free', 'Works in every browser; caching needs persisted GET queries', 'Needs a gRPC-Web proxy; no HTTP caching'],
        ['Evolution & errors', 'Version in the URL or a header; HTTP status codes + a standard error body (problem+json)', 'No versions: add fields and mark old ones <code>@deprecated</code>; errors arrive in an <code>errors[]</code> list, usually with HTTP status 200', 'Fields keep their numbers, removed numbers are marked <code>reserved</code>; gRPC status codes + detailed error messages'],
        ['Default for', '<b>Public and partner APIs</b>', '<b>Your own apps</b> that combine many sources per screen', '<b>Service-to-service</b>']
      ]
    },
    failures: [
      { f: 'Chatty REST clients', detect: 'Mobile traces show 3 or more waves of calls, one after another, per screen; the slowest 5% of screen loads (above the 95th percentile, p95) are very slow on poor networks', fix: 'BFF endpoint or GraphQL per screen; <code>?include=</code> compound documents.' },
      { f: 'GraphQL N+1 fan-out', detect: 'Back-end calls per GraphQL request grow with list size', fix: 'Batch with a DataLoader / <code>@BatchMapping</code>, offer back-end calls that take a list of ids, trace each resolver.' },
      { f: 'Expensive or malicious queries', detect: 'A few queries use most of the processor time; deeply nested queries in the logs', fix: 'Depth and cost limits, persisted queries only, per-client rate limits, timeouts.' },
      { f: 'gRPC load imbalance', detect: 'One server instance is overloaded and the others idle, behind a load balancer that only spreads connections (layer 4, L4)', fix: 'A load balancer that spreads single requests (layer 7, L7; for example Envoy or a service mesh), or let the client spread its calls; limit how long a connection may live.' },
      { f: 'Breaking a protobuf contract', detect: 'Old clients decode garbage or drop fields after a deploy', fix: 'Never reuse field numbers; mark removed ones <code>reserved</code>; run <code>buf breaking</code> in continuous integration (CI).' },
      { f: 'Errors hidden in GraphQL 200s', detect: 'Dashboards show 0% errors while users see failures', fix: 'Count the entries in <code>errors[]</code> by <code>extensions.code</code>; alert per GraphQL operation, not per HTTP status.' }
    ],

    interview: [
      { q: 'REST, gRPC or GraphQL: how do you decide?', a: '<p>I decide per <b>boundary</b>, by client and data shape:</p><ul><li><b>Public/partner</b>: REST (representational state transfer) + OpenAPI. Any language can call it, and HTTP caching and content delivery network (CDN) caching work.</li><li><b>Our own apps</b>: GraphQL (or a REST backend for frontend, BFF: a small server made for one kind of client) so a screen is one round trip with exactly the fields it needs.</li><li><b>Service-to-service</b>: gRPC (Google\'s remote procedure call framework). Typed contracts, small payloads, deadlines, streaming.</li></ul><p>Then I check streaming needs, team skills and tooling.</p>', lvl: 'core' },
      { q: 'What does REST actually mean? Is JSON over HTTP REST?', a: '<p>Roy Fielding defined REST (representational state transfer) in his 2000 dissertation. It is an architectural style with a set of constraints: client-server, stateless, cacheable, uniform interface, layered system, and optional code on demand. The uniform interface includes resources identified by uniform resource identifiers (URIs), and hypermedia: answers carry links that tell the client what it can do next.</p><p>Most "REST" APIs are resource-oriented JSON over HTTP without hypermedia. On the Richardson maturity model, a common scale for REST APIs, that is level 2 of 3. That is fine; just do not call <code>POST /getUser</code> REST.</p>', lvl: 'core' },
      { q: 'Why is gRPC faster than REST/JSON, and when does it not matter?', a: '<ul><li><b>Protocol buffers (protobuf)</b> are binary, with numbered fields: smaller and cheaper to parse than JSON text.</li><li><b>HTTP/2</b> multiplexes many calls over one connection (sends them side by side), with compressed headers.</li><li>Generated stubs (client code made from the contract) avoid hand-written parsing.</li></ul><p>It matters little when a call is dominated by a 50 ms database query, or when payloads are tiny. It matters on high-volume internal hops and on services limited by processor (CPU) time.</p>', lvl: 'core' },
      { q: 'How do you cache GraphQL?', a: '<p>HTTP caches store answers by URL and usually skip POST requests. So plain GraphQL, which uses POST, cannot be cached by a content delivery network (CDN).</p><ul><li><b>Persisted queries</b> called by hash over <b>GET</b> with <code>Cache-Control</code>: cacheable by URL.</li><li><b>Client normalized cache</b> (Apollo, Relay): the client library stores each object once, keyed by type + id.</li><li><b>Server-side</b> caches per resolver or per back-end call.</li></ul>', lvl: 'core' },
      { q: 'How do you evolve each style without breaking clients?', a: '<ul><li><b>REST</b>: additive changes; for breaking ones, a new version (in the URL or a header) with Deprecation and Sunset dates announced to clients.</li><li><b>GraphQL</b>: no versions; add fields, mark old ones <code>@deprecated</code>, watch field usage, remove when unused.</li><li><b>gRPC</b>: never change or reuse a field number; removed fields become <code>reserved</code>; new package (<code>v2</code>) for breaking changes; <code>buf breaking</code> in continuous integration (CI), the automated checks on every change.</li></ul><p>Contract details are on the <a href="api-design.html">API Design</a> page.</p>', lvl: 'core' },
      { q: 'How do errors work in each style?', a: '<ul><li><b>REST</b>: HTTP status code plus a body, ideally <code>application/problem+json</code>, the standard error body defined in Request for Comments (RFC) 9457.</li><li><b>gRPC</b>: one of 17 status codes (OK plus 16 errors such as NOT_FOUND, UNAVAILABLE, DEADLINE_EXCEEDED) plus a message and optional rich details (<code>google.rpc.Status</code>).</li><li><b>GraphQL</b>: usually HTTP 200 with an <code>errors</code> array and partial <code>data</code>; put a code in <code>extensions</code>.</li></ul><p>Map them all from one domain error table so clients see the same meaning.</p>', lvl: 'deep' },
      { q: 'What is the N+1 problem in GraphQL and how do you fix it?', a: '<p>A list field returns N items; each item\'s nested field runs its own resolver, so you make 1 + N back-end calls.</p><p>Fix with <b>batching</b>: a DataLoader collects all keys requested in one tick (one pass of the event loop) and calls a batch endpoint once (Spring for GraphQL: <code>@BatchMapping</code>). Add per-request caching and query cost limits.</p>', lvl: 'core' },
      { q: 'Can a browser call gRPC directly?', a: '<p>Not native gRPC: browsers do not expose HTTP/2 framing and trailers to JavaScript. Use <b>gRPC-Web</b> with a proxy (Envoy is the default). It supports unary calls (one request, one answer) and server streaming, but not client streaming or bidirectional (bidi) streaming. Alternatives: the Connect protocol, or REST/JSON transcoding (a gateway translating REST to gRPC) with <code>google.api.http</code>.</p>', lvl: 'deep' },
      { q: 'How do you load-balance gRPC?', a: '<p>gRPC keeps long-lived HTTP/2 connections and sends many calls side by side on each one. A layer 4 (L4) balancer spreads connections, not calls, so it pins all calls of a client to one backend. Use <b>layer 7 (L7)</b> balancing, which spreads single requests (Envoy, a service mesh), or <b>client-side</b> balancing with name resolution. Also limit the maximum connection age, so clients reconnect and rebalance.</p>', lvl: 'deep' },
      { q: 'Should microservices talk GraphQL to each other?', a: '<p>Rarely. Between services you want a narrow, typed, owned contract with deadlines and streaming: gRPC (or events). GraphQL\'s strength is <b>client-driven composition</b> at the edge. Federation is the exception: a gateway composes subgraphs owned by teams, but clients are still at the edge.</p>', fu: 'How is federation different from schema stitching?', lvl: 'core' },
      { q: 'Design the API layer for a marketplace with a public partner API, web and mobile apps, and 30 microservices.', a: '<ul><li>Services: gRPC, with contracts in one repository and <code>buf</code> lint and breaking-change checks.</li><li>Apps: a GraphQL backend for frontend (BFF) (or federation, where teams each own part of one graph) with persisted queries, DataLoader and cost limits.</li><li>Partners: REST + OpenAPI through a gateway, a content delivery network (CDN) for catalog GETs, webhooks for events.</li><li>One error code table, deadlines propagated end to end, tracing through every layer.</li></ul>', lvl: 'deep' },
      { q: 'Your teams want to replace the public REST API with GraphQL. How do you respond?', a: '<p><em>Sample story with illustrative details. Use your own.</em><br><b>Situation</b>: web and mobile teams were frustrated by chatty REST calls and proposed moving the whole public API to GraphQL. <b>Task</b>: fix their pain without breaking partners. <b>Action</b>: measured round trips per screen; wrote an architecture decision record (ADR) that added a GraphQL backend for frontend (BFF) for first-party apps only, kept public REST stable with OpenAPI and caching, and put both on the same gRPC services; agreed query cost limits and persisted queries with the app teams. <b>Result</b>: app screens went to one round trip, partners saw no change, and the decision was reusable for later APIs.</p>', lvl: 'core' }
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
