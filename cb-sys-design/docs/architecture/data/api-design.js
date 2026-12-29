SD.register({
  slug: 'api-design',
  domain: 5,
  title: 'API Design & Governance',
  examples: 'OpenAPI, Pact, Google AIP',
  tagline: 'Design the contract <b>first</b>, make every change <b>additive</b>, catch breaking changes <b>in CI before consumers do</b>, and retire old versions with <b>dates and headers</b>, not surprise.',
  tldr: {
    problem: 'An API (application programming interface) is how other programs call your service. It is a promise to teams you do not manage. If you rename a field, add a field the caller must now send, or stop accepting a value, you can break a mobile app that its users will not update for months. Without shared rules, each team also invents its own errors, paging and versioning, and the platform becomes impossible to change safely.',
    idea: 'Write the <b>contract</b> first: a file that describes the API exactly. For HTTP APIs that file is <b>OpenAPI 3.1</b>; for gRPC it is a <b>.proto</b> file; for GraphQL it is the schema definition language (SDL); for events it is AsyncAPI. Then let automated checks guard it on every change. These checks run in continuous integration (CI), the pipeline that builds and tests each change before it is merged. One check compares the contract with a <b>style guide</b>. One compares old and new contract and reports <b>breaking changes</b>. One replays what each real caller expects (<b>consumer contracts</b>, with a tool such as Pact). Change the API by <b>adding, never changing</b>. When you really must break something, publish a new version, mark the old one with the <code>Deprecation</code> and <code>Sunset</code> response headers, and give callers a dated period to move.',
    insight: 'Interview line: "Compatibility is the product. I make changes additive, enforce that with automated schema diffs and consumer-driven contract tests, use idempotency keys and cursor pagination from day one, and treat a new major version as an expensive last resort, because of Hyrum\'s Law: someone depends on every observable behaviour." In plain words: old callers must keep working; machines, not meetings, check that; retries and long lists are made safe from the start; and a new version is costly because every caller has to do work to move to it.',
    numbers: [
      { v: '2011 →', l: 'Stripe has kept every API version backward-compatible since it began (Stripe blog)' },
      { v: '4 levels', l: 'Richardson Maturity Model: 0 swamp of POX (plain old XML), 1 resources, 2 verbs, 3 hypermedia (Fowler, 2010)' },
      { v: '2 + 1', l: 'versions most teams can afford to run at once: current, previous, plus one in sunset (rule of thumb)' }
    ]
  },

  intro: {
    what: 'An <b>API</b> (application programming interface) is the set of requests one program accepts from other programs, and the answers it gives. Your Orders service has an API. A mobile app, a partner company and other teams call it. The side that offers the API is the <b>provider</b>. Each caller is a <b>consumer</b>.<br><br>The API is a <b>contract</b>: it says which requests are allowed, which fields come back, and what each error means. Consumers write code against that contract. The provider cannot see that code and cannot redeploy it. A mobile app version stays on phones for months. A partner integration may run untouched for years.<br><br>So changes come in two kinds. An <b>additive change</b> adds something optional, such as a new field or a new endpoint. Old consumers ignore it and keep working. A <b>breaking change</b> takes away or alters something a consumer relies on: a renamed or removed field, a changed type, a field the consumer must now send. Old consumers fail, or quietly get wrong data.<br><br><b>API design</b> is choosing the shape of the contract well: clear names, one error format, safe retries, lists that can be read page by page. <b>API governance</b> is the set of shared rules and automated checks that keep many APIs consistent and stop breaking changes before they are released.<br><br>The main idea is <b>contract first</b>. The contract is written as a file (for HTTP APIs, an <b>OpenAPI</b> file) and reviewed before any code. Every change to that file is checked by machines: a <b>linter</b> checks the style rules, a <b>diff</b> tool compares old and new and flags breaking changes, and <b>contract tests</b> replay what each consumer really uses. When a break cannot be avoided, the provider publishes a new <b>version</b> and keeps the old one alive until a published date.<br><br>Why it matters: with these checks, teams can change their APIs every day without breaking each other. Without them, every release is a risk to consumers nobody can see.',
    analogy: {
      icon: '🔌',
      title: 'A wall socket standard',
      text: 'A socket standard lets any lamp work in any house, for decades. You can add a USB port next to the socket (an <b>additive change</b>) and old lamps do not care. Change the pin shape (a <b>breaking change</b>) and every lamp stops working, so countries run old and new sockets side by side for years (<b>versioning with overlap</b>). An inspector checks new wiring against the standard before anyone moves in (<b>linting and contract tests</b>). The analogy breaks in one way: software callers also depend on behaviour nobody wrote down, such as ordering or timing.'
    },
    problem: 'The Orders API returns this for order 42: <code>{ "id": "ord_42", "customer_name": "Ada Lovelace", "amount": 4000 }</code>. The style guide prefers camelCase, so the Orders team renames <code>customer_name</code> to <code>customerName</code>. They update their own tests. Everything passes. They release on Friday.<br><br>On Monday two consumers are broken. The partner system that prints invoices still reads <code>customer_name</code>. The field is gone, so it <b>silently writes invoices with an empty name</b>. The iOS app expects the field too and <b>crashes</b>. A fixed app needs an app-store release, and users must then install it.<br><br>Nobody on the Orders team knew who used that field. Their tests only checked their own code. The only quick fix is to undo the rename.<br><br>The question this page answers is: <b>how do you let an API keep improving without breaking consumers you do not control?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Just change the code',
        text: 'The provider changes the response whenever it suits them and tells consumers in chat. The only tests are the provider\'s own unit tests. It is fast. <b>This works until</b> a consumer exists that the team cannot redeploy themselves: another team, a partner or a released mobile app.',
        scene: {
          nodes: [
            { id: 'prov', label: 'Orders team', sub: 'edits code', kind: 'team', at: [70, 0] },
            { id: 'api', label: 'Orders API', sub: 'shape drifts', kind: 'service', at: [210, 110] },
            { id: 'app', label: 'Mobile app', sub: 'reads JSON', kind: 'client', at: [350, 220] }
          ],
          edges: [{ from: 'prov', to: 'api' }, { from: 'api', to: 'app' }],
          flow: ['prov>api', 'api>app']
        }
      },
      {
        stage: 'breaks',
        title: 'One rename, three outages',
        text: 'A renamed field, a new field that callers must send, and a removed allowed value each break a different consumer. Nobody knew who used what. <b>This is the problem:</b> the provider\'s tests pass while the consumers fail, and old app versions stay on phones for months, so undoing the change is the only fix.',
        scene: {
          nodes: [
            { id: 'prov', label: 'Orders team', sub: 'renamed a field', kind: 'team', at: [70, 0] },
            { id: 'api', label: 'Orders API', sub: 'v1 changed', kind: 'service', at: [210, 110] },
            { id: 'app', label: 'Mobile app', sub: 'crash', kind: 'client', at: [350, 220] },
            { id: 'partner', label: 'Partner', sub: 'empty names', kind: 'external', at: [70, 220] }
          ],
          edges: [{ from: 'prov', to: 'api' }, { from: 'api', to: 'app' }, { from: 'api', to: 'partner' }],
          flow: ['prov>api', ['api>app', 'api>partner']],
          err: ['app', 'partner'],
          badges: { app: ['field missing', 'err'], partner: ['silent data loss', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Contract first, checked before release',
        text: 'The change starts as an edit to the <b>contract file</b>. The automated pipeline (CI) checks its style, flags the rename as breaking, and replays every <b>consumer\'s contract</b>. The team then adds <code>customerName</code> next to the old field and marks the old one as going away on a date. <b>This is the fix because</b> the break is found before release, by a machine, and no consumer has to change in a hurry. <b>Choose otherwise</b> only when the single caller is your own team in the same deployable: then this process costs more than it saves.',
        scene: {
          nodes: [
            { id: 'prov', label: 'Orders team', sub: 'edits the spec', kind: 'team', at: [70, 0] },
            { id: 'ci', label: 'CI gate', sub: 'lint + diff + Pact', kind: 'policy', at: [350, 0] },
            { id: 'api', label: 'Orders API', sub: 'additive only', kind: 'service', at: [210, 110] },
            { id: 'app', label: 'Mobile app', sub: 'unchanged', kind: 'client', at: [350, 220] },
            { id: 'partner', label: 'Partner', sub: 'unchanged', kind: 'external', at: [70, 220] }
          ],
          edges: [{ from: 'prov', to: 'ci' }, { from: 'ci', to: 'api' }, { from: 'api', to: 'app' }, { from: 'api', to: 'partner' }],
          flow: ['prov>ci', 'ci>api', ['api>app', 'api>partner']],
          ok: ['ci', 'app', 'partner'],
          badges: { ci: ['breaking → blocked', 'ok'] }
        }
      }
    ],
    usedBy: ['Stripe (date-based API versions)', 'Google Cloud APIs (AIP guidelines)', 'GitHub REST and GraphQL APIs', 'Zalando (public RESTful API guidelines)', 'Kubernetes API (versioned groups, deprecation policy)', 'Netflix (federated GraphQL)'],
    whenToUse: [
      'Other teams, partners or mobile apps you cannot redeploy call your service',
      'Many teams publish APIs and consumers need one consistent look and feel',
      'You run microservices and want to deploy them independently without integration-test environments'
    ],
    whenNot: [
      'A private function call inside one deployable: a module boundary is enough (see <a href="design-principles.html">Design Principles</a>)',
      'A one-off internal script with one owner: a full governance process costs more than it saves',
      'Your real problem is cross-service consistency of a workflow: see <a href="event-driven-sagas.html">Event-Driven Sagas</a>'
    ],
    glossary: [
      { term: 'Provider and consumer', def: 'The provider is the service that offers the API. A consumer is any program that calls it: an app, a partner system or another service.' },
      { term: 'Contract (spec, schema)', def: 'The exact written description of an API: its requests, response fields, types and errors.' },
      { term: 'Breaking change', def: 'A change after which a correctly written existing client stops working or gets a wrong result.' },
      { term: 'Additive change', def: 'Adding an optional field, endpoint or method: old clients keep working and simply ignore it.' },
      { term: 'REST', def: 'Representational state transfer: an API style on top of HTTP where URLs name things (resources such as /orders/42) and the HTTP methods GET, POST, PUT and DELETE say what to do with them.' },
      { term: 'OpenAPI', def: 'A machine-readable description of an HTTP API (paths, schemas, errors) used for docs, code generation and checks.' },
      { term: 'gRPC and Protobuf', def: 'gRPC is a way to call functions on another service (a remote procedure call (RPC)). Protobuf is its compact binary message format, described in .proto files where every field has a fixed number.' },
      { term: 'GraphQL', def: 'An API style where the client sends a query that lists exactly the fields it wants, and gets them in one response.' },
      { term: 'CI (continuous integration)', def: 'The automated pipeline that builds and tests every proposed change before it is merged or released.' },
      { term: 'Linter', def: 'A tool that checks a file against a list of rules, here the API style guide, and reports each violation.' },
      { term: 'Schema diff', def: 'A tool that compares the old and the new contract and lists what changed, marking the changes that would break clients.' },
      { term: 'Contract test', def: 'A test that checks a provider still satisfies the exact requests and responses a consumer relies on.' },
      { term: 'Consumer-driven contract (Pact)', def: 'Each consumer records the requests it sends and the response fields it reads. The provider must pass all of these recordings before it may release. Pact is the best-known tool; a recording is called a pact.' },
      { term: 'Idempotency key', def: 'A unique client-chosen value sent with a write so a retried request is executed only once. It is usually a random universally unique identifier (UUID).' },
      { term: 'Offset pagination', def: 'Paging by position: "skip 100 000 rows, give me the next 50". Simple, but slow for deep pages, and rows shift when new ones are inserted.' },
      { term: 'Cursor pagination', def: 'Paging with an opaque token that marks where the last page ended, instead of a page number.' },
      { term: 'Enum', def: 'A field that may only hold one of a fixed list of values, such as status = PENDING, PAID or REFUNDED.' },
      { term: 'Major version', def: 'A new version that contains breaking changes (v1 to v2). Every consumer must do work to move to it.' },
      { term: 'Deprecation', def: 'Announcing that something will be removed, with a date, while it still works.' },
      { term: 'Sunset', def: 'The date on which a deprecated version or field stops working.' },
      { term: 'API gateway', def: 'A server in front of your services that receives every API call, checks who is calling, applies limits and routes the call to the right service and version.' },
      { term: 'Webhook', def: 'An HTTP call that your service makes to a consumer\'s URL to tell it that something happened.' },
      { term: 'Hyrum\'s Law', def: 'With enough users, every observable behaviour of an API is depended on by somebody.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Contract first</b>: the contract file (OpenAPI, .proto or GraphQL schema) is reviewed before code, and code is generated or verified from it',
      '<b>Resources, not action words in URLs</b>: URLs are nouns (<code>/orders/42</code>), the HTTP methods say what to do, and status codes follow the HTTP standard RFC 9110 (RFC means "request for comments": a published internet standard)',
      '<b>Additive evolution</b>: add optional fields and endpoints; never rename, change the type of, or remove anything inside a major version',
      '<b>Safe retries</b>: every write that is not naturally repeatable accepts an <code>Idempotency-Key</code>',
      '<b>One error format</b> (RFC 9457 "problem details", a standard JSON shape for errors) and <b>one paging style</b> (cursor) across all APIs',
      '<b>Explicit lifecycle</b>: stability level, owner, deprecation and sunset dates are part of the contract'
    ],
    nonFunctional: [
      '<b>0</b> unannounced breaking changes reach production (blocked in CI by the schema diff and the contract tests)',
      'Deprecation-to-sunset window of <b>≥ 6–12 months</b> for external consumers (<em>rule of thumb</em>)',
      'At most <b>2–3</b> major versions live at once (<em>rule of thumb</em>)',
      'The style-guide linter finds issues in <b>seconds</b> in the pull request, not weeks later in a review board',
      'Retrying any write is safe: duplicate side effects <b>= 0</b> for requests with a key, for as long as the key is kept (its time to live (TTL) is often 24 h)',
      'Fetching a page takes the same time however deep it is, even for the slowest 1% of requests (the 99th percentile, p99): cursor paging costs work in proportion to the page size, written <b>O(page)</b>, not to the number of rows skipped, O(offset)'
    ],
    outOfScope: [
      '<b>Breaking changes in place</b> ("it is only a rename")',
      '<b>Central API review board</b> as the only gate: weeks of queueing and rubber stamps',
      '<b>Version per endpoint per sprint</b>: v1…v9 live, none deleted',
      '<b>200 OK with an error body</b>, or a different error shape per team',
      '<b>Offset paging on large, changing tables</b>: slow deep pages, skipped and duplicated rows'
    ]
  },

  calculator: {
    intro: 'This models <b>what breaking changes cost</b>, and who pays. Each breaking change needs a new <b>major version</b> of the API. Every consumer must then spend time moving to it, and the provider must keep the old version running until everyone has moved. Enter how many consumers you have, how many breaking changes you want per year and how long old versions stay alive. Watch the last line, the total cost. Try this: raise <b>breaking changes bundled per version</b> from 3 to 6 and see the cost halve. Then set breaking changes to 0 (additive changes only) and see it fall to nothing.',
    inputs: [
      { id: 'cons', label: 'Consumers (teams, partners, released app versions)', help: 'How many separate callers would each have to change their code for a new major version.', min: 1, max: 2000, value: 120, log: true },
      { id: 'brk', label: 'Breaking changes you want per year', help: 'Renames, removals and other changes that old callers cannot survive. Fewer is cheaper; additive changes do not count.', min: 0, max: 40, value: 6 },
      { id: 'bundle', label: 'Breaking changes released together in one new version', help: 'Saving up several breaking changes for one release means fewer new versions. Higher is cheaper.', min: 1, max: 10, value: 3 },
      { id: 'overlap', label: 'Months an old version keeps working', help: 'The time consumers get to move. Longer is kinder to consumers and costs the provider more.', min: 1, max: 36, value: 12, unit: 'mo' },
      { id: 'mig', label: 'Work for one consumer to move to a new version', help: 'Engineer-days one consumer spends changing and testing their code for one new major version.', min: 0.5, max: 20, value: 3, step: 0.5, unit: 'days' },
      { id: 'run', label: 'Provider work to keep one old version alive', help: 'Engineer-days per month for security fixes, tests, docs and on-call for each extra version.', min: 1, max: 30, value: 6, unit: 'days/mo' }
    ],
    outputs: [
      { label: 'New major versions per year', help: 'Breaking changes divided by how many you bundle. Lower is better.', fmt: 'raw', f: (v) => (v.brk / v.bundle).toFixed(1) },
      { label: 'Versions running at the same time', help: 'The current version plus the old ones still alive: 1 + (new versions per year × years each stays). Aim for 2 to 3 at most.', fmt: 'raw', f: (v) => (1 + (v.brk / v.bundle) * v.overlap / 12).toFixed(1) },
      { label: 'Consumer moves per year', help: 'Every consumer moves once for every new major version. Lower is better.', f: (v) => v.cons * v.brk / v.bundle },
      { label: 'Consumer work (engineer-days per year)', help: 'Total time all consumers spend moving. Usually the largest cost, and it is paid by other teams. Lower is better.', f: (v) => v.cons * (v.brk / v.bundle) * v.mig },
      { label: 'Provider work (engineer-days per year)', help: 'Time the provider spends keeping old versions alive. Lower is better.', f: (v) => (v.brk / v.bundle) * v.overlap / 12 * v.run * 12 },
      { label: 'Total cost in full-time engineers (FTE), at 220 working days a year (estimate)', help: 'Consumer work plus provider work, expressed as full-time people for a year (FTE = full-time equivalent). Lower is better.', fmt: 'raw', f: (v) => ((v.cons * (v.brk / v.bundle) * v.mig + (v.brk / v.bundle) * v.overlap * v.run) / 220).toFixed(1) + ' FTE' }
    ],
    note: '<b>How the numbers are worked out.</b> New versions per year = breaking changes ÷ changes bundled per version. The number of old versions alive at once = new versions per year × the time each one stays (this rule is known as Little\'s law). The provider pays for each extra live version: security fixes, tests, docs, on-call. Every consumer must move once per major version, so consumer cost = consumers × versions × days per move. All effort numbers are <em>estimates</em>; put in your own. <b>What to notice:</b> the consumers pay the much larger bill, because it grows with <b>consumers × versions</b>. That is why mature API teams bundle breaking changes, prefer additive change, or translate old versions at the edge (Stripe-style) so that consumers upgrade only when they choose.'
  },

  api: [
    { m: 'YAML', p: 'orders.openapi.yaml (OpenAPI 3.1)', d: 'The contract file for the HTTP API: paths, request and response bodies described with JSON Schema 2020-12, errors as <code>application/problem+json</code>, how callers sign in, and <code>x-api-lifecycle</code> (owner, stability, sunset). The single source for docs, client libraries, also called software development kits (SDKs), mocks and checks.' },
    { m: 'RPC', p: 'orders/v1/orders.proto', d: 'The contract file for gRPC: the service and its messages, where every field has a fixed <b>field number</b>. Removed fields become <code>reserved</code> numbers and names so they are never reused. Checked with <code>buf breaking</code> against the main branch.' },
    { m: 'POLICY', p: '.spectral.yaml (style guide)', d: 'Rules for the linter Spectral, taken from the company style guide (Zalando, Google API Improvement Proposals (AIP), or your own): naming, the problem-details error format, cursor paging, a required <code>Idempotency-Key</code> on POST, no action words in paths.' },
    { m: 'HTTP', p: 'Deprecation / Sunset / Link', d: 'Response headers that tell callers an old version is going away. <code>Deprecation: @1767225600</code> (RFC 9745) says since when it is deprecated. <code>Sunset: Wed, 30 Jun 2027 23:59:59 GMT</code> (RFC 8594) says when it stops working. <code>Link: &lt;…/migrate-v2&gt;; rel="deprecation"</code> points to the migration guide. Returned on every response from the old version.' },
    { m: 'DOC', p: 'pacts/mobile-orders.json', d: 'A consumer-driven contract: the exact requests the mobile app sends and the response fields it reads. It is published to a Pact Broker (the server that stores these contracts) and verified in the provider\'s CI. The command <code>can-i-deploy</code> blocks a release that would break a consumer.' },
    { m: 'ADR', p: 'ADR-031: REST + events, gRPC inside', d: 'An architecture decision record (ADR): a short note of a decision and its reasons. It records the API style for each boundary, the versioning scheme, the compatibility rules and the deprecation policy, so teams do not argue them again for every API.' }
  ],

  dataModel: [
    { name: 'idempotency_key', store: 'Postgres (provider)', fields: [['key', 'text (client UUID)', 'pk'], ['client_id', 'text', 'pk'], ['request_hash', 'sha256 of method+path+body'], ['status', 'in_progress | done'], ['response_code', 'int'], ['response_body', 'jsonb'], ['created_at', 'timestamptz', 'idx']], note: 'Insert first with <code>ON CONFLICT DO NOTHING</code>; same key + different hash → 422; expired after 24 h by a sweeper.' },
    { name: 'api_catalog', store: 'Registry / dev portal', fields: [['api_id', 'text', 'pk'], ['owner_team', 'text', 'idx'], ['style', 'rest | grpc | graphql | async'], ['stability', 'alpha | beta | ga'], ['spec_url', 'git ref'], ['lint_score', 'int']], note: 'Backstage-style catalog: who owns what, where the contract is, how healthy it is.' },
    { name: 'api_version', store: 'Registry', fields: [['api_id', 'text', 'pk'], ['version', 'v1 | 2024-06-20', 'pk'], ['status', 'current | deprecated | sunset'], ['deprecated_at', 'date'], ['sunset_at', 'date'], ['calls_last_7d', 'bigint']], note: 'Traffic per version from gateway logs drives who to chase before the sunset date.' },
    { name: 'contract_verification', store: 'Pact Broker', fields: [['consumer', 'text', 'pk'], ['consumer_version', 'git sha', 'pk'], ['provider_version', 'git sha', 'pk'], ['success', 'bool'], ['verified_at', 'timestamptz']], note: 'The matrix behind <code>can-i-deploy</code>: is this provider build compatible with every consumer version in production?' }
  ],

  architecture: {
    title: 'API-first lifecycle: spec → lint → diff → contract tests → gateway → consumers',
    nodes: [
      { id: 'prov', label: 'Provider team', sub: 'owns Orders API', kind: 'team', wide: [90, 0], tall: [70, 0], tip: 'Writes and reviews the contract first, then implements it. Owns compatibility and deprecation.' },
      { id: 'spec', label: 'Contract in Git', sub: 'OpenAPI 3.1 / .proto', kind: 'store', wide: [290, 0], tall: [210, 0], tip: 'The contract file is treated as code: it is versioned, reviewed in pull requests, and used to generate docs, client libraries (software development kits, SDKs), mocks and server stubs.' },
      { id: 'lint', label: 'Style linter', sub: 'Spectral · AIP rules', kind: 'policy', wide: [490, 0], tall: [350, 0], tip: 'Turns the style guide into automatic checks: naming, errors, paging, security. Runs in seconds on every pull request (PR). The rules live in code, not in a meeting.' },
      { id: 'diff', label: 'Breaking diff', sub: 'oasdiff · buf breaking', kind: 'policy', wide: [690, 0], tall: [350, 105], tip: 'Compares the new contract with the one on the main branch or in production. Fails the build on removed fields, changed types, new required inputs and removed enum values.' },
      { id: 'broker', label: 'Pact Broker', sub: 'consumer contracts', kind: 'store', wide: [890, 0], tall: [210, 105], tip: 'Stores contracts published by each consumer and the verification matrix. can-i-deploy answers: is this build safe for every consumer version in prod?' },
      { id: 'cons', label: 'Consumer teams', sub: 'publish pacts', kind: 'team', wide: [890, 110], tall: [70, 105], tip: 'Each consumer writes tests against a mock provider; the recorded interactions become the contract the provider must keep.' },
      { id: 'client', label: 'Apps & partners', sub: 'old + new builds', kind: 'client', wide: [90, 220], tall: [70, 210], tip: 'Mobile builds live for months; partner integrations for years. They are why compatibility matters.' },
      { id: 'gw', label: 'API gateway', sub: 'auth · limits · versions', kind: 'edge', wide: [290, 220], tall: [210, 210], tip: 'Routes by version, enforces auth and rate limits, adds Deprecation/Sunset headers, logs traffic per version and client.' },
      { id: 'svc', label: 'Orders API', sub: 'REST + gRPC', kind: 'service', wide: [490, 220], tall: [350, 315], tip: 'Implements the contract. Returns RFC 9457 problem details, cursor pages, honours Idempotency-Key.' },
      { id: 'idem', label: 'Idempotency keys', sub: 'Postgres, 24 h TTL', kind: 'store', wide: [690, 220], tall: [350, 210], tip: 'Stores key, request hash and the first response so a retry replays the stored result instead of charging twice.' },
      { id: 'events', label: 'Webhooks / events', sub: 'AsyncAPI · signed', kind: 'queue', wide: [890, 220], tall: [350, 420], tip: 'The contract for asynchronous messages: event schemas are described in AsyncAPI. Each delivery is signed with a hash-based message authentication code (HMAC) and a timestamp, and retried with growing waits.' },
      { id: 'portal', label: 'Developer portal', sub: 'docs · changelog', kind: 'external', wide: [90, 330], tall: [70, 315], tip: 'Generated reference docs, changelog, migration guides and the deprecation calendar.' },
      { id: 'db', label: 'Orders DB', sub: 'keyset index', kind: 'store', wide: [490, 330], tall: [210, 315], tip: 'Index on (created_at, id) makes cursor pages a cheap index range scan at any depth.' }
    ],
    edges: [
      { from: 'prov', to: 'spec', label: 'PR' },
      { from: 'spec', to: 'lint' },
      { from: 'lint', to: 'diff' },
      { from: 'diff', to: 'broker', label: 'verify' },
      { from: 'cons', to: 'broker', bidi: true, label: 'pacts' },
      { from: 'spec', to: 'gw', dashed: true, bend: 0.25 },
      { from: 'client', to: 'gw', bidi: true },
      { from: 'client', to: 'portal', dashed: true },
      { from: 'gw', to: 'svc' },
      { from: 'svc', to: 'idem' },
      { from: 'svc', to: 'db' },
      { from: 'svc', to: 'events', bend: 0.3 },
      { from: 'events', to: 'cons', dashed: true },
      { from: 'broker', to: 'svc', dashed: true, bend: 0.2, label: 'can-i-deploy' }
    ]
  },

  scenarios: [
    {
      id: 'first', title: 'A safe change: from contract file to release', tone: 'ok',
      steps: [
        { text: 'The Orders team wants a new way to list orders page by page: <code>GET /orders?cursor=</code>. Before writing any code, they add it to the contract file <b>orders.openapi.yaml</b> and open a pull request (PR), a proposed change that others review. Consumers review the shape of the API, not the code behind it.', status: 'correct', flow: ['prov>spec'], badges: { spec: 'PR #412' } },
        { text: 'A <b>linter</b> called Spectral checks the file against the company style guide in seconds: plural nouns, the standard error format, cursor paging, no action words in URLs. One rule fails: the <code>limit</code> parameter has no maximum, so a caller could ask for a million rows in one request.', status: 'problem', flow: ['spec>lint'], warn: ['lint'], badges: { lint: ['1 error', 'warn'] } },
        { text: 'The team adds a maximum. Next, the <b>breaking-change diff</b> compares the new contract with the one on the main branch. It finds only additions: a new path and new optional fields. Nothing was removed or altered, so old callers are not affected. It is classed as a <b>minor</b> change.', status: 'correct', flow: ['lint>diff'], ok: ['diff'], badges: { diff: ['additive', 'ok'] } },
        { text: 'Each consumer has recorded what it uses in a <b>pact</b>: the requests it sends and the fields it reads. The Pact Broker stores them. The build replays every pact against the real service. All pass, so the command <code>can-i-deploy</code> answers yes.', status: 'correct', flow: ['diff>broker', 'broker>svc'], ok: ['broker'], badges: { broker: ['3/3 verified', 'ok'] } },
        { text: 'The docs, the changelog and the client libraries are generated again from the same file, and the gateway starts routing the new path. No meeting was needed.', flow: ['spec>gw', 'gw>svc', 'client>portal'], ok: ['gw', 'svc'], tone: 'ok' },
        { text: '<b>This is the right way to ship any API change.</b> Machines check the rules in seconds, and people review only the design. <b>Choose this</b> as soon as someone outside your own team calls the API. For a private call inside one program it is more process than you need.', status: 'choose', nodes: ['spec', 'lint', 'diff'], ok: ['spec'], badges: { spec: ['contract first', 'ok'] } }
      ]
    },
    {
      id: 'retry', title: 'The reply is lost: retrying a payment safely', tone: 'info',
      steps: [
        { text: 'The app sends <code>POST /payments</code> for $40 with the header <code>Idempotency-Key: 7c9e…</code>. The key is a random value the app made up for this one payment. The service first saves the key with status <b>in_progress</b> and a hash (a fingerprint) of the request. Then it charges the card.', status: 'correct', flow: ['client>gw', 'gw>svc', 'svc>idem'], badges: { idem: 'key reserved' } },
        { text: 'The charge succeeds, and the service stores its response next to the key. But the mobile network drops the reply. The app only sees a <b>timeout</b>. It cannot tell whether the customer paid. Without a key, retrying could charge twice, and not retrying could mean no payment at all.', status: 'problem', flow: ['svc>db', 'svc>idem'], warn: ['client'], badges: { client: ['timeout', 'warn'] }, tone: 'warn' },
        { text: 'The app waits a moment and retries with the <b>same key</b>. The service finds the key, sees the same request fingerprint and status "done", and <b>sends back the stored 201 response</b>. It does not charge again. The customer paid $40 once.', status: 'fix', flow: ['client>gw', 'gw>svc', 'svc>idem'], ok: ['idem'], badges: { idem: ['replayed', 'ok'] }, tone: 'ok' },
        { text: 'A buggy client reuses the key with a <b>different amount</b>. The fingerprint does not match, so the service answers <b>422</b> (request refused) with a standard error body. Refusing is right: guessing which amount was meant could move the wrong sum of money.', status: 'correct', nodes: ['svc'], err: ['client'], badges: { svc: ['422 key reuse', 'err'] } },
        { text: 'A retry that arrives while the first request is still <b>in_progress</b> gets <b>409 Conflict</b> and tries again later. Two charges never run side by side.', status: 'correct', nodes: ['svc', 'idem'], badges: { svc: '409 in progress' }, tone: 'ok' },
        { text: '<b>Require an idempotency key</b> on every write that must not happen twice: payments, orders, sending messages. <b>You do not need one</b> for reads (GET) or for writes that are naturally repeatable, such as PUT "set the address to X" or DELETE. The cost is one small table and a clean-up job for old keys.', status: 'choose', nodes: ['idem', 'svc'], ok: ['idem'], badges: { idem: ['on every unsafe write', 'ok'] } }
      ]
    },
    {
      id: 'caught', title: 'A breaking change, stopped before release', tone: 'warn',
      steps: [
        { text: 'A developer renames <code>customer_name</code> to <code>customerName</code> and makes <code>currency</code> a required input. The unit tests pass, because the developer updated them in the same change. The provider\'s own tests cannot see the consumers.', status: 'problem', flow: ['prov>spec', 'spec>lint'], badges: { spec: 'rename + required' } },
        { text: 'The <b>diff</b> tool compares old and new contract and reports two breaking changes: a response field was removed (the old name is gone), and a request field became required.', status: 'correct', flow: ['lint>diff'], err: ['diff'], badges: { diff: ['2 breaking', 'err'] }, tone: 'err' },
        { text: 'The contract tests show <b>who</b> would break. The Partner system reads <code>customer_name</code>. Mobile app 4.2 does not send <code>currency</code>. Both fail, so <code>can-i-deploy</code> answers no and the release is blocked.', status: 'correct', flow: ['diff>broker'], err: ['broker', 'cons'], badges: { broker: ['2/3 failed', 'err'] }, tone: 'err' },
        { text: 'The team makes the change additive. The response returns <b>both</b> names. A missing <code>currency</code> is filled in from the customer\'s account. The old field is marked <code>deprecated: true</code>. Now every consumer passes.', status: 'fix', flow: ['prov>spec', 'spec>lint', 'lint>diff', 'diff>broker'], ok: ['broker', 'diff'], badges: { broker: ['3/3', 'ok'] }, tone: 'ok' },
        { text: '<b>The block was right, and add-then-deprecate is the right fix.</b> Use the schema diff on every API: it is cheap and needs nothing from consumers. <b>Add consumer contract tests</b> when you have important consumers and need to know exactly who breaks. They cost more: every consumer must write and publish its contract.', status: 'choose', nodes: ['diff', 'broker'], ok: ['diff', 'broker'], badges: { diff: ['always', 'ok'], broker: ['for key consumers', 'info'] } }
      ]
    },
    {
      id: 'sunset', title: 'Switching off version 1 with 300 consumers', tone: 'warn',
      steps: [
        { text: 'Version 2 is released for everyone, called general availability (GA). From now on the gateway adds three headers to every v1 response: <code>Deprecation</code> ("this is going away"), <code>Sunset</code> (the date it stops, 12 months from now) and a <code>Link rel="deprecation"</code> to the migration guide.', status: 'correct', flow: ['client>gw'], nodes: ['gw'], badges: { gw: 'Deprecation + Sunset' } },
        { text: 'Headers alone are not enough, because few people read them. The gateway logs count <b>v1 calls per client</b>. After 6 months, 40 of the 300 consumers still call v1. The team emails exactly those owners and opens tickets with them.', status: 'problem', nodes: ['gw', 'portal'], warn: ['client'], badges: { client: ['40 on v1', 'warn'] }, tone: 'warn' },
        { text: 'One month before the date, the team runs <b>brownouts</b>: planned short outages of v1. It answers 410 for one hour, later for a day, each announced in the changelog. Forgotten integrations fail loudly while there is still time to fix them.', status: 'fix', flow: ['client>gw'], warn: ['gw'], badges: { gw: ['brownout', 'warn'] } },
        { text: 'On the sunset date v1 answers <b>410 Gone</b> with an error body that links to the migration guide. The provider deletes the v1 code and its tests.', status: 'correct', nodes: ['gw', 'svc'], ok: ['svc'], badges: { gw: ['410 Gone', 'info'] }, tone: 'ok' },
        { text: '<b>This is the right way to remove a version:</b> a date, headers, a list of who still calls it, direct contact and brownouts. <b>Never</b> switch a version off without notice, and never keep every version forever: each live version must be patched and tested. Give outside consumers 6 to 12 months (rule of thumb); teams inside the company can move faster.', status: 'choose', nodes: ['gw', 'portal'], badges: { gw: ['dated, announced', 'ok'] } }
      ]
    },
    {
      id: 'hyrum', title: 'A change that passed every check and still broke someone', tone: 'err',
      steps: [
        { text: 'The team makes the order list faster by using a different database (DB) index. The contract file does not change. The diff is clean and every pact passes. It is released.', flow: ['spec>lint', 'lint>diff', 'diff>broker'], ok: ['diff', 'broker'] },
        { text: 'Until now the results came back sorted by id, <b>by accident</b>. A partner relied on that to spot new orders, and now misses some. The contract never promised any sort order, so no check could notice.', status: 'problem', flow: ['gw>svc', 'svc>db', 'client>gw'], err: ['client'], badges: { client: ['missed orders', 'err'] }, tone: 'err' },
        { text: 'The webhooks changed too: the service now sends a new event type. One consumer\'s parser accepts only the event types it already knows, rejects the whole message and stops processing.', status: 'problem', flow: ['svc>events', 'events>cons'], err: ['cons'], badges: { cons: ['unknown enum', 'err'] }, tone: 'err' },
        { text: 'The fixes: write the sort order <b>into the contract</b> (an <code>order_by</code> parameter with a documented default). State that lists of allowed values (enums) and event types are <b>open</b>, meaning new ones may appear and clients must ignore those they do not know. Add both cases to the consumer contract tests.', status: 'fix', nodes: ['spec', 'broker'], ok: ['spec'], tone: 'ok' },
        { text: 'The lesson is <b>Hyrum\'s Law</b>: with enough users, somebody depends on every behaviour they can observe, written down or not. Tests only check what was written down. <b>So:</b> document every default, promise as little as you can, and treat changes in ordering, timing and value lists as possible breaking changes even when the diff is clean.', status: 'choose', nodes: ['prov'], badges: { prov: 'document defaults' }, tone: 'warn' }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: '<b>Which API style?</b> Choose <b>REST with OpenAPI</b> for public, partner and most service APIs: every tool understands it. Choose <b>gRPC</b> for busy calls between your own services. Choose <b>GraphQL</b> when many screens need different mixes of data from many backends. Choose <b>events or webhooks</b> to tell others that something happened.', status: 'choose', nodes: ['svc', 'spec', 'events'], badges: { svc: ['REST by default', 'ok'] } },
        { text: '<b>Which checks?</b> Always run the style linter and the schema diff on every change: they are cheap. Add consumer-driven contract tests for the consumers you must not break. <b>No checks at all is never right</b> once someone outside your team calls the API.', status: 'correct', flow: ['spec>lint', 'lint>diff', 'diff>broker'], ok: ['lint', 'diff', 'broker'], badges: { diff: ['always', 'ok'], broker: ['key consumers', 'info'] }, tone: 'ok' },
        { text: '<b>How to version?</b> First choice: do not break. Add fields and deprecate old ones. When you must break, choose a version in the URL (<code>/v2/</code>) for most teams: it is visible and simple. Choose date-pinned versions only with many outside consumers and a platform team to maintain the translation layer.', status: 'choose', nodes: ['gw'], badges: { gw: ['/v1 → /v2, rarely', 'info'] } },
        { text: '<b>Retries and lists.</b> Require an <code>Idempotency-Key</code> on every write that must not happen twice. Choose <b>cursor</b> paging for anything large or changing, such as feeds, exports and sync. Offset paging (page numbers) is fine only for small tables in admin screens.', status: 'correct', nodes: ['idem', 'db'], ok: ['idem', 'db'], badges: { idem: ['safe retries', 'ok'], db: ['cursor', 'ok'] }, tone: 'ok' },
        { text: '<b>Never:</b> rename or remove a field in place; switch off a version without a date and notice; return <code>200 OK</code> with an error inside; or make one central review board the only gate. The first three break consumers, and the last makes teams wait weeks or go around the rules.', status: 'wrong', nodes: ['client', 'prov'], err: ['client'], badges: { client: ['broken by a rename', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are setting the API rules for a company whose Orders API is called by mobile apps, partners and other teams. Pick one option in each row: the style of the API, how new versions are published, how changes are checked before release, and how long lists are split into pages. Then read the diagram, the meters and the verdict. On every meter a <b>longer, greener bar is better</b>. The scores are illustrative judgements from the sources on this page, not measurements.',
    diagram: null,
    meterHelp: {
      'Client DX': 'DX means developer experience: how easy the API is for a consumer to learn, call and debug. A longer bar is better.',
      'Evolvability': 'How easily the provider can keep changing the API without forcing consumers to do work. A longer bar is better.',
      'Breakage safety': 'How likely a breaking change is to be caught before release, and not by consumers in production. A longer bar means safer, which is better.',
      'Performance': 'Speed and cost per call, including how slow deep pages of a long list get. A longer bar is better.',
      'Governance effort': 'How much tooling and team work this setup needs to run. A longer bar means less effort, which is better; more effort can still be worth it with many consumers.'
    },
    controls: [
      { id: 'style', label: 'API style', hint: 'The basic way consumers talk to your service.', type: 'seg', value: 'rest', options: [
        { v: 'rest', l: 'REST + OpenAPI', hint: 'Plain HTTP with URLs for things and JSON bodies, described in an OpenAPI file. Works with every tool and can be cached; a complex screen may need several calls.' },
        { v: 'grpc', l: 'gRPC + Protobuf', hint: 'Function-style calls with compact binary messages and generated client code. Fast and strict; browsers cannot call it directly and it is harder to read by eye.' },
        { v: 'graphql', l: 'GraphQL', hint: 'The client sends a query naming exactly the fields it wants. One call per screen; the server must guard against slow and abusive queries, and caching is harder.' },
        { v: 'async', l: 'Async events', hint: 'The service publishes "something happened" messages (events, webhooks) and consumers react later. Neither side waits for the other; harder to debug, and messages can arrive twice or late.' }] },
      { id: 'ver', label: 'How new versions are published', hint: 'How a consumer says which version of the API it wants.', type: 'seg', value: 'uri', options: [
        { v: 'uri', l: 'In the URL: /v1/', hint: 'The version is part of the path. Visible in every log and easy to route; a new version replaces the whole API at once, so every consumer must move.' },
        { v: 'header', l: 'In a header', hint: 'The URL stays the same and a request header (or media type) names the version. Clean URLs; the version is hidden from logs, caches and quick tests unless you add it.' },
        { v: 'date', l: 'Pinned by date (Stripe)', hint: 'Each account stays on the API as it was on the date of its first call, until it chooses to upgrade. Consumers are never forced to move; the provider must maintain code that translates to every old shape.' },
        { v: 'none', l: 'No versions, only add', hint: 'One API that only ever grows: add fields, never remove. Simplest for consumers, and safe only when automated checks enforce "additive only".' }] },
      { id: 'ct', label: 'How changes are checked before release', hint: 'What stops a breaking change from reaching consumers.', type: 'seg', value: 'diff', options: [
        { v: 'none', l: 'Nothing', hint: 'No automated check. No effort, and consumers find the breaks in production.' },
        { v: 'diff', l: 'Schema diff in CI', hint: 'A tool compares the old and new contract on every change and blocks removed or altered fields. Cheap; it only sees what the contract file describes.' },
        { v: 'cdc', l: 'Consumer contracts (Pact)', hint: 'Every consumer records what it really uses and the provider must pass all recordings. Shows exactly who would break; needs a broker and every consumer team to take part.' }] },
      { id: 'page', label: 'How long lists are split into pages', hint: 'How a consumer reads a list of thousands of orders.', type: 'seg', value: 'cursor', options: [
        { v: 'offset', l: 'Page number (offset)', hint: '"Skip 100 000 rows, give me 50." Simple, and you can jump to any page; deep pages are slow, and rows are skipped or repeated when the list changes.' },
        { v: 'cursor', l: 'Cursor (keyset)', hint: 'Each page comes with a token that means "continue after this row". Equally fast at any depth and stable while rows are added; you cannot jump to page 500.' }] }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      let dx = { rest: 0.8, grpc: 0.55, graphql: 0.8, async: 0.5 }[s.style];
      let evo = { rest: 0.6, grpc: 0.8, graphql: 0.75, async: 0.55 }[s.style];
      let risk = { none: 0.15, diff: 0.6, cdc: 0.85 }[s.ct];
      let perf = { rest: 0.65, grpc: 0.9, graphql: 0.55, async: 0.8 }[s.style];
      let gov = { none: 0.85, diff: 0.7, cdc: 0.45 }[s.ct];
      if (s.ver === 'uri') { dx += 0.05; evo -= 0.05; }
      if (s.ver === 'header') { dx -= 0.1; evo += 0.05; }
      if (s.ver === 'date') { dx += 0.1; evo += 0.15; gov -= 0.2; }
      if (s.ver === 'none') { evo += s.ct === 'none' ? -0.25 : 0.1; risk -= s.ct === 'none' ? 0.1 : 0; gov += 0.05; }
      if (s.page === 'offset') { perf -= 0.2; dx += 0.05; risk -= 0.05; } else { dx -= 0.03; }
      if (s.style === 'graphql') { gov -= 0.1; }
      if (s.style === 'async' && s.ct === 'cdc') { gov -= 0.05; }
      const verTxt = { uri: '/v1 → /v2', header: 'Accept: …;v=2', date: 'Stripe-Version: 2024-06-20', none: 'one evolving version' }[s.ver];
      const metrics = [
        { k: 'Client DX', v: { rest: 'easy to try by hand, cacheable', grpc: 'generated clients, needs tooling', graphql: 'ask for exactly what you need', async: 'no waiting on each other, harder to debug' }[s.style], s: c01(dx) },
        { k: 'Evolvability', v: s.ver === 'date' ? 'upgrade per account, per change' : s.ver === 'none' ? (s.ct === 'none' ? 'changes blind' : 'additive only, enforced') : 'new major version = every consumer moves', s: c01(evo), hint: verTxt },
        { k: 'Breakage safety', v: { none: 'breaks found by consumers in production', diff: 'contract breaks caught before release', cdc: 'real usage verified per consumer' }[s.ct], s: c01(risk) },
        { k: 'Performance', v: { rest: 'JSON, HTTP caching', grpc: 'binary, HTTP/2 streams', graphql: 'fewer round trips, costly field lookups', async: 'high throughput, result arrives later' }[s.style] + (s.page === 'offset' ? '; deep pages slow' : ''), s: c01(perf) },
        { k: 'Governance effort', v: gov > 0.7 ? 'low' : gov > 0.5 ? 'moderate' : 'high (worth it with many consumers)', s: c01(gov), hint: s.ct === 'cdc' ? 'broker + every consumer team takes part' : s.ver === 'date' ? 'translation code per old version' : '' }
      ];
      const notes = [];
      if (s.style === 'grpc') notes.push('Protobuf identifies a field by its <b>field number</b>, not its name. A rename is safe on the wire, but never reuse a number or change its type; mark removed ones <code>reserved</code>. Run <code>buf breaking</code> in CI.');
      if (s.style === 'graphql') notes.push('GraphQL avoids versions by <b>adding fields and marking old ones @deprecated</b>. Budget for <b>DataLoader</b> batching (it stops the "N+1" problem: one extra database query per list item), limits on query depth and cost, and persisted queries (a fixed list of allowed queries) for public clients.');
      if (s.style === 'async') notes.push('Events are an API too: describe them in <b>AsyncAPI</b>, register their schemas with compatibility rules, sign webhooks with a hash-based message authentication code (HMAC) and a timestamp and expect each message to arrive at least once, sometimes twice.');
      if (s.style === 'rest') notes.push('REST at Richardson level 2 (resources + HTTP methods + status codes) is what most good public APIs ship; hypermedia (level 3) is optional.');
      if (s.ver === 'date') notes.push('Date versions (Stripe) pin each account to the version of its first call; old shapes are produced by <b>transformation modules</b> at the edge, so the core code has one model.');
      if (s.ver === 'none' && s.ct === 'none') notes.push('"No versioning" only works when additive change is <b>enforced</b>. Without a diff or contract tests it is just breaking in place.');
      if (s.ver === 'header') notes.push('Header or media-type versions keep URLs stable but hide the version from logs, caches and people testing by hand; add a <code>Vary</code> header and log the version explicitly.');
      if (s.page === 'offset') notes.push('<code>OFFSET 100000</code> makes the database read and discard 100 000 rows, and inserts shift pages (duplicates, skips). Use a cursor for feeds and exports.');
      if (s.ct === 'cdc') notes.push('Consumer-driven contracts only test <b>what consumers declared</b>; Hyrum\'s Law means undeclared behaviour can still break someone.');
      let verdict;
      if (s.ct === 'none' && s.ver === 'none') verdict = '❌ <b>Bad for any API with outside callers.</b> There are no versions and no checks, so every change may break a consumer you cannot see, and you learn about it from them. <b>To fix it:</b> add at least the schema diff in CI.';
      else if (s.ct === 'none') verdict = '⚠ <b>Risky: you have versions but nothing that detects a break.</b> An accidental rename inside v1 still reaches consumers, and you find out when they complain. Acceptable only for an API with one caller in your own team. <b>To fix it:</b> add the schema diff in CI.';
      else if (s.style === 'graphql' && s.page === 'offset') verdict = '⚠ <b>Mostly sound, but the paging is wrong for GraphQL.</b> Offset arguments make deep pages slow and unstable. <b>To fix it:</b> switch to cursor paging (in GraphQL this is the Relay-style "connection" pattern).';
      else if (s.ct === 'cdc' && (s.ver === 'none' || s.ver === 'date')) verdict = '✅ <b>Good for a platform with many outside consumers.</b> Changes are additive, the diff and the consumer contracts enforce it, and consumers are never forced to move. The cost: the highest tooling and team effort of all the options.';
      else if (s.page === 'offset') verdict = '👍 <b>Good rules, with one weak spot: offset paging.</b> It is fine for small admin tables and bad for large or changing lists, where deep pages get slow and rows are skipped. <b>To fix it:</b> switch those lists to cursor paging.';
      else verdict = '👍 <b>Good default for most teams.</b> Breaks are caught before release, and lists stay fast at any depth. The remaining cost is that each new major version makes every consumer do work. <b>So:</b> keep major versions rare and bundle breaking changes.';
      const labels = {
        svc: { label: 'Orders API', sub: { rest: 'REST · OpenAPI 3.1', grpc: 'gRPC · proto3', graphql: 'GraphQL subgraph', async: 'publishes events' }[s.style] },
        spec: { label: 'Contract in Git', sub: { rest: 'openapi.yaml', grpc: 'orders.proto', graphql: 'schema.graphql', async: 'asyncapi.yaml' }[s.style] },
        diff: { label: 'Breaking diff', sub: { rest: 'oasdiff', grpc: 'buf breaking', graphql: 'schema check', async: 'registry compat' }[s.style] },
        gw: { label: 'API gateway', sub: verTxt },
        db: { label: 'Orders DB', sub: s.page === 'cursor' ? 'keyset index scan' : 'OFFSET scan + discard' }
      };
      const hide = s.ct === 'cdc' ? [] : ['broker'];
      if (s.ct === 'none') hide.push('diff');
      const flow = s.ct === 'none' ? ['prov>spec', 'spec>lint', 'spec>gw', 'gw>svc', 'svc>db'] : s.ct === 'diff' ? ['prov>spec', 'spec>lint', 'lint>diff', 'spec>gw', 'gw>svc', 'svc>db'] : ['prov>spec', 'spec>lint', 'lint>diff', 'diff>broker', 'broker>svc', 'gw>svc', 'svc>db'];
      if (s.style === 'async') flow.push('svc>events', 'events>cons');
      return {
        metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow,
        err: s.ct === 'none' ? ['client'] : [], warn: s.page === 'offset' ? ['db'] : [], ok: s.ct === 'cdc' ? ['broker'] : [],
        hot: ['spec'],
        badges: { gw: [s.ver === 'none' ? 'no version' : 'versioned', 'info'], client: s.ct === 'none' ? ['finds breaks', 'err'] : ['safe', 'ok'] }
      };
    }
  },

  widget: {
    title: 'Schema-change checker',
    caption: 'On the left is the contract of an <b>Order</b>: its fields and the allowed values of <code>status</code>. On the right are three consumers and whether their contract tests still pass. Each button applies one change to the contract. Try this order. <b>1.</b> Press <b>+ optional field discount</b>: the diff says SAFE and all three consumers pass. This is the kind of change you can always ship. <b>2.</b> Press <b>Rename customer_name</b>: the diff says BREAKING and the Partner fails, because it reads the old name. <b>3.</b> Press <b>Add enum DISPUTED</b>: the diff only says RISKY, but the Mobile app fails. Only the consumer test shows who is hurt. <b>4.</b> Switch the view to <b>Protobuf</b> and look at the rename again: there it is safe on the wire, because Protobuf identifies fields by number, not by name. The text below the picture says for every change whether it is safe to release, and the safe way to make it.'
  },

  realWorld: {
    intro: 'The ideas are old and stable; what changed is how they are enforced. From a dissertation to RFCs, public style guides and contract-test pipelines.',
    timeline: [
      { when: '2000', who: 'Roy Fielding, UC Irvine', title: 'REST defined (dissertation, chapter 5)', text: 'REST is derived by adding constraints: client-server, stateless, cache, uniform interface, layered system, optional code on demand. The uniform interface has four constraints, ending with <b>hypermedia as the engine of application state</b>. REST is an architectural style, not "JSON over HTTP".', src: 0 },
      { when: '2008 / 2010', who: 'Leonard Richardson, Martin Fowler', title: 'Richardson Maturity Model', text: 'Richardson\'s QCon talk graded web APIs by use of resources, HTTP verbs and hypermedia; Fowler\'s article "steps toward the glory of REST" popularised it. Most real APIs stop at level 2.', src: 1 },
      { when: 'Living doc', who: 'Zalando', title: 'Public RESTful API and Event Guidelines', text: 'Zalando published the guidelines owned by its internal API Guild under CC BY 4.0, covering REST and event schemas. Its <b>Zally</b> linter checks APIs against them, an early example of governance as code.', src: 2 },
      { when: '2017', who: 'Stripe', title: 'Idempotency keys and versioning, explained', text: 'Stripe described <code>Idempotency-Key</code> on mutating requests with client retries using backoff and jitter, and separately how it has kept <b>every API version backward-compatible since 2011</b> by pinning accounts to versions and transforming responses for older ones (versioning post).', src: 4 },
      { when: 'Feb 2021', who: 'OpenAPI Initiative', title: 'OpenAPI 3.1.0', text: 'Full alignment with <b>JSON Schema 2020-12</b>, top-level <code>webhooks</code>, and removal of <code>nullable</code> in favour of type arrays. Released as 3.1 rather than 4.0 although strictly a small schema-level break.', src: 5 },
      { when: 'Jun 2022', who: 'IETF', title: 'RFC 9110 HTTP Semantics', text: 'Consolidates HTTP method properties: <b>safe</b> (GET, HEAD, OPTIONS, TRACE) and <b>idempotent</b> (safe methods plus PUT and DELETE). POST and PATCH are neither by default, which is why idempotency keys exist.', src: 6 },
      { when: 'Jul 2023', who: 'IETF', title: 'RFC 9457 Problem Details', text: 'Obsoletes RFC 7807: a standard <code>application/problem+json</code> body with <code>type</code>, <code>title</code>, <code>status</code>, <code>detail</code>, <code>instance</code> and extensions. Spring Framework 6 ships <code>ProblemDetail</code> for it.', src: 7 },
      { when: '2023–25', who: 'Google', title: 'AIP-180: backwards compatibility', text: 'Google\'s API Improvement Proposals separate <b>wire</b>, <b>source</b> and <b>semantic</b> compatibility, and forbid removing fields, enum values or methods within a major version, or moving fields into a oneof.', src: 8 },
      { when: 'Mar 2025', who: 'IETF', title: 'RFC 9745 Deprecation header', text: 'Standardises <code>Deprecation</code> (a date) and the <code>deprecation</code> link relation; the RFC 8594 <code>Sunset</code> date must not be earlier than the deprecation date.', src: 9 },
      { when: 'Oct 2025', who: 'IETF HTTPAPI WG', title: 'Idempotency-Key header (draft-07)', text: 'Standardising what Stripe and others do: a string key per request, a server-side fingerprint, 400 when a required key is missing. Still an Internet-Draft, not an RFC.', src: 10 },
      { when: 'Case study', who: 'eBay', title: 'Contract testing for API evolution', text: 'eBay described adopting consumer-driven contracts with a <b>Pact Broker</b> that replays stored contracts against the provider, as a way to evolve services while keeping backward compatibility.', src: 11 }
    ],
    lessons: [
      'The cheapest breaking change is the one you never make: <b>add, deprecate, then remove</b> on a dated schedule.',
      'Enforce rules with <b>tools in the pull request</b> (lint, diff, contract tests), not with a review board that becomes a queue.',
      'Standards beat inventions: RFC 9110 semantics, RFC 9457 errors, <code>Deprecation</code>/<code>Sunset</code>, idempotency keys.',
      'Hyrum\'s Law: document defaults (ordering, enums are open, nulls) or someone will depend on the accident.'
    ],
    sources: [
      { title: 'Fielding, Architectural Styles and the Design of Network-based Software Architectures, Ch. 5: REST', url: 'https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm', pub: 'UC Irvine, 2000' },
      { title: 'Richardson Maturity Model: steps toward the glory of REST', url: 'https://www.martinfowler.com/articles/richardsonMaturityModel.html', pub: 'Martin Fowler, 2010' },
      { title: 'Zalando RESTful API and Event Guidelines', url: 'https://opensource.zalando.com/restful-api-guidelines/', pub: 'Zalando' },
      { title: 'Designing robust and predictable APIs with idempotency', url: 'https://stripe.com/blog/idempotency', pub: 'Stripe blog, 2017' },
      { title: 'APIs as infrastructure: future-proofing Stripe with versioning', url: 'https://stripe.com/blog/api-versioning', pub: 'Stripe blog, 2017' },
      { title: 'OpenAPI 3.1.0 announcement', url: 'https://www.openapis.org/2021/02', pub: 'OpenAPI Initiative, Feb 2021' },
      { title: 'RFC 9110: HTTP Semantics', url: 'https://www.rfc-editor.org/rfc/rfc9110.html', pub: 'IETF, Jun 2022' },
      { title: 'RFC 9457: Problem Details for HTTP APIs', url: 'https://www.rfc-editor.org/rfc/rfc9457.html', pub: 'IETF, Jul 2023' },
      { title: 'AIP-180: Backwards compatibility', url: 'https://google.aip.dev/180', pub: 'Google API Improvement Proposals' },
      { title: 'RFC 9745: The Deprecation HTTP Response Header Field', url: 'https://www.rfc-editor.org/rfc/rfc9745.html', pub: 'IETF, Mar 2025' },
      { title: 'The Idempotency-Key HTTP Header Field (draft-07)', url: 'https://www.ietf.org/archive/id/draft-ietf-httpapi-idempotency-key-header-07.html', pub: 'IETF Internet-Draft, Oct 2025' },
      { title: 'API Evolution with Confidence: contract testing adoption at eBay', url: 'https://innovation.ebayinc.com/tech/engineering/api-evolution-with-confidence-a-case-study-of-contract-testing-adoption-at-ebay/', pub: 'eBay Tech Blog' },
      { title: 'Hyrum\'s Law (mirror of hyrumslaw.com)', url: 'https://www.gwern.net/docs/www/www.hyrumslaw.com/80a99df5dd87f0da9cb8ceb14399cc94504468b5.html', pub: 'Hyrum Wright' }
    ]
  },

  tradeoffs: {
    headers: ['Style', 'Strengths', 'Costs', 'Pick when…'],
    rows: [
      ['<b>REST + OpenAPI</b>', 'Tools exist for every language. Responses can be cached by standard HTTP caches. Easy to try with curl. A natural fit for public and partner APIs.', 'Returns too much or too little data for some screens, so complex screens need many calls. No built-in streaming.', 'Public, partner and most service APIs. This is the default unless a reason below applies.'],
      ['<b>gRPC + Protobuf</b>', 'Compact binary messages, streaming over HTTP/2, generated client code. Compatibility is easy to check because fields have numbers.', 'Browsers need gRPC-Web or a proxy. Hard for people to read. Needs proxies and load balancers that understand requests at layer 7 (L7).', 'Internal calls between services, high volume, services in many languages, streaming.'],
      ['<b>GraphQL</b>', 'The client picks the fields it wants, so one screen needs one round trip. Fields are retired with <code>@deprecated</code>. Federation joins many teams\' schemas into one.', 'The N+1 problem (one extra backend call per list item). Caching is harder because queries use POST. Needs limits on query cost and abuse, and clear owners for resolvers.', 'Many client screens over many backends, often as a backend-for-frontend (BFF) layer. Product teams that change screens fast.'],
      ['<b>Asynchronous events / webhooks</b>', 'Sender and receiver need not be up at the same time. One event can reach many receivers. A natural fit for "something happened".', 'Data agrees only after a delay (eventual consistency). Events can arrive out of order or twice. Harder to debug. Schemas still need rules.', 'Notifications, integration between business areas, partners reacting to state changes.'],
      ['<b>Version in the URI, a header, or a date</b>', 'URI (the address, such as <code>/v1/</code>): visible, simple routing. Header: clean addresses. Date (Stripe): set per account, very fine-grained.', 'URI: every bump moves the whole API. Header: hidden from caches and logs. Date: a layer of transforms to maintain.', 'URI for most teams. Date pinning when you have many external consumers and a platform team to own it.'],
      ['<b>Offset vs cursor paging</b>', 'Offset: simple, and you can jump to page N. Cursor: each page costs the same at any depth, and inserts do not shift results.', 'Offset: deep pages are slow, and rows can be skipped or repeated. Cursor: no jumping to a page, and the token is opaque.', 'Offset for small admin tables. Cursor for feeds, exports, sync and anything large.']
    ]
  },
  failures: [
    { f: '<b>Breaking change made in place</b> (rename, type change, new required field)', detect: 'Consumers see errors after a deploy. A breaking-change diff (oasdiff or <code>buf breaking</code>) in continuous integration (CI) would have caught it.', fix: 'Add a diff check in CI. Add the new field first, then deprecate the old one. Verify consumer contracts with <code>can-i-deploy</code>.' },
    { f: '<b>Too many versions</b>: v1 to v6 all live, none removed', detect: 'Traffic dashboards per version show long tails. Each security patch is applied six times.', fix: 'Bundle breaking changes together. Publish sunset dates. Run brownouts (short planned outages of the old version). Find owners from gateway logs.' },
    { f: '<b>Side effects repeated on retry</b> (double charge, two orders)', detect: 'Reconciliation finds duplicates clustered around timeouts.', fix: 'Accept an <code>Idempotency-Key</code> header and store the response and a hash of the request. Make event receivers idempotent (safe to repeat).' },
    { f: '<b>GraphQL N+1 and abusive queries</b>', detect: 'Database calls per request grow with list size. Logs show deeply nested queries.', fix: 'Batch lookups per request with DataLoader. Limit query depth and cost. Allow only pre-registered (persisted) queries from public clients.' },
    { f: '<b>Governance bottleneck</b>: a central board reviews every API', detect: 'Shipping one field takes weeks. Teams go around the gateway.', fix: 'Turn the style guide into automatic checks (Spectral). Offer self-service templates. Let a guild own the rules. People review only exceptions.' },
    { f: '<b>Hyrum\'s Law surprise</b>: a change to undocumented ordering, timing or enum values', detect: 'Consumers break even though the schema did not change.', fix: 'Document defaults. Treat enums as open sets. Randomise what must not be relied on. Add contract test cases.' },
    { f: '<b>Unsigned or replayable webhooks</b>', detect: 'Events are accepted from unknown senders. Old payloads are sent again (replayed).', fix: 'Sign <code>id.timestamp.body</code> with a hash-based message authentication code (HMAC). Reject timestamps older than about 5 minutes. Skip event ids already seen.' }
  ],

  interview: [
    { q: 'What is REST really, and where does a typical JSON API sit on the Richardson Maturity Model?', a: '<p>REST (representational state transfer) is the <b>architectural style</b> Roy Fielding defined in his 2000 dissertation. It is a set of constraints: client-server, stateless, cacheable, layered, an optional "code on demand", and a <b>uniform interface</b>. The uniform interface means: resources are identified by address, they are changed by sending representations, messages describe themselves, and hypermedia links drive what the client does next.</p><p>The Richardson model grades APIs in four levels. <b>0</b>: one endpoint, everything is POST (remote procedure calls, RPC, tunnelled over HTTP). <b>1</b>: separate resources. <b>2</b>: HTTP verbs and status codes used correctly. <b>3</b>: hypermedia links drive the client. Most good public APIs are level 2. A common misreading is "REST = JSON over HTTP". JSON is not required, and hypermedia is the part most "REST" APIs skip.</p>', fu: 'Is level 3 worth it? (Rarely for internal APIs; it helps when servers must change URLs without breaking long-lived clients.)', lvl: 'core' },
    { q: 'Which changes are safe for existing clients, and which are breaking?', a: '<ul><li><b>Safe (additive)</b>: new optional request field, new response field, new endpoint or method, new optional query parameter, relaxing a validation.</li><li><b>Breaking</b>: removing or renaming a field, changing its type or format, making an optional input required, removing an enum value, tightening validation, changing defaults or error codes, changing URL or auth.</li><li><b>Grey zone</b>: adding an enum value or event type breaks clients that parse enums strictly. That is why guides say "treat enums as open", and why clients should be tolerant readers that ignore what they do not know.</li></ul><p>Google\'s API Improvement Proposal AIP-180 adds a useful split: <b>wire</b>, <b>source</b> and <b>semantic</b> compatibility. A change can keep the wire format and still break meaning.</p>', lvl: 'core' },
    { q: 'How do you version an API? Compare URI, header and Stripe\'s date-based versions.', a: '<p><b>In the URI</b> (the address, for example <code>/v1/</code>): visible, easy to route and to see in logs, but every bump moves the whole API. <b>In a header or media type</b>: addresses stay stable, but the version is invisible to caches and curl users unless you add <code>Vary</code>. <b>Date-pinned</b> (Stripe): each account is pinned to the version in use at its first call. Each breaking change is a small, dated <b>transformation</b>. The edge applies these transformations backwards for older versions. So the core code has one model, and consumers upgrade when they choose.</p><p>Best of all is <b>not needing a new version</b>: additive changes only, enforced by continuous integration (CI). My default: URI major version, rarely bumped, plus additive evolution; date-pinning when there are thousands of external integrators and a platform team to own the transforms.</p>', fu: 'What does a version transform cost over time? (Each one runs on every old-version response, and they pile up; you still need to retire very old dates.)', lvl: 'core' },
    { q: 'How would you make POST /payments safe to retry?', a: '<p>Under RFC 9110 (the HTTP standard; RFC means "request for comments"), POST is neither safe nor idempotent: repeating it may repeat its effect. So add an <b>Idempotency-Key</b> header. This is Stripe\'s practice and an Internet Engineering Task Force (IETF) draft. On the server:</p><ul><li>In one transaction, <code>INSERT</code> the key with the client id, a hash of the request and the state <code>in_progress</code>, using <code>ON CONFLICT DO NOTHING</code>.</li><li>If the key already existed: same hash and finished → return the stored status and body again; still in progress → <b>409</b>; different hash → <b>422</b>.</li><li>Do the work, store the response with the key, commit. Expire keys after about 24 h.</li></ul><p>Clients retry with exponential backoff (each wait twice as long) plus jitter (a random extra delay), and with the <b>same key</b>. Downstream calls also need keys, or the side effect must be in the same transaction.</p>', fu: 'What if the service crashes after charging but before saving the response? (Make the charge call itself idempotent with a derived key, or recover by checking the downstream state for in-progress keys.)', lvl: 'core' },
    { q: 'Offset or cursor pagination? Show how a cursor works.', a: '<p><code>LIMIT 50 OFFSET 100000</code> makes the database walk past and throw away 100 000 rows, so deep pages get slower. Inserts between calls also shift rows, so clients <b>skip or repeat</b> items.</p><p>A <b>cursor</b> (also called keyset paging) encodes the last row\'s sort key, for example <code>(created_at, id)</code>, as an opaque base64 token. The next page is <code>WHERE (created_at, id) &lt; (:ts, :id) ORDER BY created_at DESC, id DESC LIMIT 51</code>. That is an index range scan, equally fast at any depth. Fetch one extra row to know whether there is a next page. Keep the cursor opaque so you can change its format later. Include the filters in it, or reject a cursor used with different filters.</p>', lvl: 'core' },
    { q: 'What are the backward-compatibility rules for Protobuf and gRPC?', a: '<ul><li>Fields are identified on the wire by <b>number</b>, not name: renaming is wire-safe (but breaks JSON mapping and generated code).</li><li><b>Never reuse or renumber</b> a field. When you delete one, add <code>reserved 4; reserved "old_name";</code> so nobody reuses it.</li><li>Do not change a field\'s type except between documented wire-compatible types; changing <code>int64</code> to <code>string</code> corrupts old readers.</li><li>Unknown fields are kept and ignored, so adding fields is safe. Do not move fields into or out of a <code>oneof</code>.</li><li>Enums: first value <code>*_UNSPECIFIED = 0</code>; old clients see unknown values as their number.</li></ul><p>Enforce this with <code>buf breaking --against main</code> in continuous integration (CI).</p>', lvl: 'deep' },
    { q: 'What problems does GraphQL bring, and how do you govern it across many teams?', a: '<p><b>N+1</b>: a list of 50 orders, each resolving <code>customer</code>, makes 51 calls. Fix it with a <b>per-request DataLoader</b>: it collects the keys asked for in one tick, fetches them in one call, and caches them for the rest of the request. <b>Abuse</b>: very deep or wide queries. Set depth and <b>cost limits</b> and timeouts, and accept only <b>persisted queries</b> (pre-registered operations) from public clients. <b>Caching</b>: queries are usually POST, so HTTP caches do not help; rely on client and entity caches.</p><p>For many teams, use <b>federation</b>: each team owns a subgraph, and a router composes them into one supergraph. Instead of versions, continuous integration (CI) checks each schema change against the operations real clients send. Fields are marked <code>@deprecated</code> and watched with usage metrics before removal.</p>', lvl: 'deep' },
    { q: 'How do consumer-driven contract tests differ from a schema diff and from end-to-end tests?', a: '<p>A <b>schema diff</b> (oasdiff, buf) compares two versions of a spec. It is fast and needs nothing from consumers. But it flags changes nobody uses, and it misses changes in behaviour.</p><p><b>Consumer-driven contracts</b> (Pact, Spring Cloud Contract): each consumer\'s tests record the requests it sends and the fields it reads. The provider replays them in its own continuous integration (CI). A contract broker\'s <code>can-i-deploy</code> command checks compatibility with the versions actually in production. It tells you <b>who</b> would break.</p><p><b>End-to-end tests</b> need every service deployed together. They are slow and flaky, and they tie teams\' releases together. Use a diff for every API, consumer-driven contracts where you know your consumers, and a few end-to-end smoke tests for critical journeys.</p>', fu: 'When is Pact a poor fit? (Public APIs with unknown consumers, or consumers who will not maintain pacts.)', lvl: 'core' },
    { q: 'Design error handling for a public API.', a: '<ul><li>Correct status codes: 400 validation, 401 unauthenticated, 403 forbidden, 404, 409 conflict, 422 semantic, 429 with <code>Retry-After</code>, 5xx only for server faults.</li><li>One body format: <b>RFC 9457</b> (an internet standard; RFC means "request for comments") <code>application/problem+json</code> with <code>type</code> (a stable URI clients can switch on), <code>title</code>, <code>status</code>, <code>detail</code>, <code>instance</code>, plus extensions such as <code>errors[]</code> per field and a trace id.</li><li>Never 200 with an error body; never leak stack traces.</li><li>Error <code>type</code> values are part of the contract: adding is fine, changing which one you return is a breaking change.</li></ul>', lvl: 'core' },
    { q: 'How do you run API governance across 80 teams without becoming a bottleneck?', a: '<p>Make the approved way (the paved road) the easiest way. A small <b>API guild</b> owns a written style guide; start from Zalando\'s or Google\'s API Improvement Proposals (AIP). The guide is encoded as a <b>Spectral ruleset</b> that runs on every pull request (PR) and in the integrated development environment (IDE). Templates and generators produce APIs that follow the guide by default. Continuous integration (CI) runs a <b>breaking-change diff</b> and contract checks. A <b>catalog</b> shows each API\'s owner, lifecycle stage and lint score. People review only <b>exceptions</b> and new public APIs, within an agreed response time, written down as a service level agreement (SLA). The gateway enforces shared rules (authentication, rate limits, deprecation headers) in one place. Measure: lead time for an API change, number of breaking incidents, lint debt.</p>', lvl: 'deep' },
    { q: 'Tell me about a time you had to retire an API version that many teams depended on.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: two years after v2 shipped, our orders v1 API still had 140 consumers, 30 of them external. v1 needed a separate code path and blocked a database migration. <b>Task</b>: retire (sunset) v1 within 9 months without a partner outage. <b>Action</b>: I used gateway logs to list every client id still on v1 and its owner. I added <code>Deprecation</code> and <code>Sunset</code> headers, wrote a migration guide with a diff of each payload, and ran office hours every two weeks. For the three hardest partners we built an adapter. One month before the date we ran two announced <b>brownouts</b> (short, planned outages of v1), which found four forgotten scheduled (cron) jobs. <b>Result</b>: v1 traffic fell from 31% to 0 by the date, with no top-severity (P1) incidents, and deleting v1 removed about 9 000 lines and unblocked the migration. Since then we bundle breaking changes yearly.', lvl: 'deep' },
    { q: 'What is Hyrum\'s Law and how does it change the way you design APIs?', a: '<p>Hyrum Wright (Google) observed: "With a sufficient number of users of an API, it does not matter what you promise in the contract: all observable behaviors of your system will be depended on by somebody." Titus Winters named it. Misreading: it is not "never change anything". It means <b>contracts are what users observe</b>, not what you documented.</p><p>So: keep the observable surface small (return only needed fields), document defaults like sort order, say enums and event types are open sets, add random jitter or shuffle where order must not be relied on, avoid leaking internal ids and timing, and expect "safe" refactors to need a canary and consumer communication.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Spring Boot 3: ProblemDetail, cursor paging and Idempotency-Key (Postgres)', lang: 'java',
      code: `@RestController
@RequestMapping("/v1/orders")
class OrderController {
  private final JdbcClient db; private final OrderService orders; private final ObjectMapper json;
  OrderController(JdbcClient db, OrderService orders, ObjectMapper json) { this.db = db; this.orders = orders; this.json = json; }

  record Page(List<Order> data, String nextCursor) {}

  @GetMapping   // keyset pagination: cursor = base64("createdAt|id")
  Page list(@RequestParam(required = false) String cursor, @RequestParam(defaultValue = "50") @Max(200) int limit) {
    var c = cursor == null ? new String[]{"9999-12-31T00:00:00Z", "~"}
        : new String(Base64.getUrlDecoder().decode(cursor)).split("\\\\|", 2);
    var rows = db.sql("""
        SELECT * FROM orders WHERE (created_at, id) < (?::timestamptz, ?)
        ORDER BY created_at DESC, id DESC LIMIT ?""")
        .params(c[0], c[1], limit + 1).query(Order.class).list();
    String next = null;
    if (rows.size() > limit) {
      var last = rows.get(limit - 1); rows = rows.subList(0, limit);
      next = Base64.getUrlEncoder().withoutPadding().encodeToString((last.createdAt() + "|" + last.id()).getBytes());
    }
    return new Page(rows, next);
  }

  @PostMapping @Transactional
  ResponseEntity<String> create(@RequestHeader("Idempotency-Key") @NotBlank String key,
                                @RequestBody @Valid CreateOrder body, Principal who) throws Exception {
    String hash = DigestUtils.md5DigestAsHex(json.writeValueAsBytes(body));
    int inserted = db.sql("""
        INSERT INTO idempotency_key(key, client_id, request_hash, status) VALUES (?, ?, ?, 'in_progress')
        ON CONFLICT DO NOTHING""").params(key, who.getName(), hash).update();
    if (inserted == 0) {
      var prev = db.sql("SELECT request_hash, status, response_code, response_body FROM idempotency_key WHERE key=? AND client_id=? FOR UPDATE")
          .params(key, who.getName()).query().singleRow();
      if (!hash.equals(prev.get("request_hash"))) throw new ErrorResponseException(HttpStatus.UNPROCESSABLE_ENTITY,
          ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY, "Idempotency-Key reused with a different body"), null);
      if (!"done".equals(prev.get("status"))) throw new ErrorResponseException(HttpStatus.CONFLICT);
      return ResponseEntity.status((Integer) prev.get("response_code")).body(prev.get("response_body").toString()); // replay
    }
    String created = json.writeValueAsString(orders.create(body, who.getName()));
    db.sql("UPDATE idempotency_key SET status='done', response_code=201, response_body=?::jsonb WHERE key=? AND client_id=?")
        .params(created, key, who.getName()).update();
    return ResponseEntity.status(201).body(created);
  }
}`,
      note: 'Set <code>spring.mvc.problemdetails.enabled=true</code> so validation and <code>ErrorResponseException</code> render as <code>application/problem+json</code> (RFC 9457). Because insert and business write share one transaction, a concurrent retry blocks on the row lock and then sees <code>done</code> or nothing. If <code>orders.create</code> calls another service, pass a derived idempotency key downstream. Use SHA-256 instead of MD5 if keys are security-relevant. Assumes a <code>Order(id, createdAt, …)</code> record and an index on <code>(created_at, id)</code>.'
    },
    {
      title: 'Protobuf: evolving a message without breaking clients', lang: 'go',
      code: `syntax = "proto3";
package shop.orders.v1;             // major version in the package

message Order {
  // v1 had: string customer_name = 4;   removed in 2025, never reuse
  reserved 4;
  reserved "customer_name";

  string id = 1;
  int64  amount_minor = 2;           // never change to string: wire-incompatible
  string currency = 3;               // ISO 4217
  OrderStatus status = 5;
  Customer customer = 6;             // replacement for customer_name (additive)
  optional string note = 7;          // proto3 'optional' gives presence tracking
}

message Customer { string id = 1; string display_name = 2; }

enum OrderStatus {
  ORDER_STATUS_UNSPECIFIED = 0;      // zero value must mean "unknown"
  ORDER_STATUS_PENDING = 1;
  ORDER_STATUS_PAID = 2;
  ORDER_STATUS_REFUNDED = 3;         // adding values is wire-safe; clients must
}                                    // handle unknown numbers gracefully

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc ListOrders(ListOrdersRequest) returns (ListOrdersResponse);
}
message GetOrderRequest { string id = 1; }
message ListOrdersRequest  { int32 page_size = 1; string page_token = 2; }   // AIP-158 paging
message ListOrdersResponse { repeated Order orders = 1; string next_page_token = 2; }`,
      note: 'CI: <code>buf lint</code> for style and <code>buf breaking --against \'.git#branch=main\'</code> to block deleted fields without <code>reserved</code>, type changes and renumbering. Removing <code>reserved</code> later is itself flagged.'
    },
    {
      title: 'Spectral ruleset: the style guide as code', lang: 'yaml',
      code: `# .spectral.yaml  (run: npx @stoplight/spectral-cli lint orders.openapi.yaml)
extends: ["spectral:oas"]
rules:
  paths-kebab-case:
    description: Paths use kebab-case nouns, no verbs
    severity: error
    given: $.paths[*]~
    then:
      function: pattern
      functionOptions:
        match: "^(/[a-z0-9-]+|/{[a-zA-Z]+})+$"
  no-verbs-in-paths:
    severity: error
    given: $.paths[*]~
    then:
      function: pattern
      functionOptions:
        notMatch: "/(get|create|update|delete|do)(-|[A-Z]|/|$)"   # not /documents
  errors-use-problem-details:
    description: 4xx/5xx responses must be application/problem+json (RFC 9457)
    severity: error
    given: $.paths[*][*].responses[?(@property >= '400')].content
    then:
      field: application/problem+json
      function: truthy
  post-requires-idempotency-key:
    severity: warn
    given: $.paths[*].post
    then:
      field: parameters
      function: schema
      functionOptions:
        schema:
          type: array
          contains: { properties: { name: { const: Idempotency-Key } } }
  list-uses-cursor:
    description: Collections page with cursor, not offset
    severity: error
    given: $.paths[*].get.parameters[*].name
    then:
      function: pattern
      functionOptions:
        notMatch: "^(offset|page)$"`,
      note: 'Run it in the IDE, in pre-commit and in CI. Parameters defined via <code>$ref</code> are resolved by Spectral before rules run. Pair it with <code>oasdiff breaking base.yaml head.yaml --fail-on ERR</code> for compatibility checks.'
    }
  ],

  related: ['socio-technical-laws', 'event-driven-sagas', 'iam-oauth-oidc', 'multi-tenancy', 'architecture-governance', 'sd:api-gateway', 'sd:payment-gateway']
});
