SD.register({
  slug: 'architectural-styles',
  domain: 2,
  title: 'Architectural Styles',
  examples: 'Spring Modulith, Shopify, Prime Video',
  tagline: 'Layered, hexagonal, modular monolith, microservices, serverless, event-driven. Each style <b>buys some quality attributes and charges you for others</b>. Pick by what you must optimise, not by fashion.',
  tldr: {
    problem: 'Every system needs a shape: where the boundaries between its parts are, which parts run together as one program, and how the parts talk to each other. The wrong shape makes every feature slow to build, slow to run or painful to operate.',
    idea: 'First list the <b>quality attributes</b> you must hit. A quality attribute is a measurable "how well" property: how easily you can release (deployability), how it handles more load (scalability), how freely teams work without waiting for each other (team autonomy), how fast it answers (latency), how easy it is to run (operability), and cost. Then choose the shape that serves the top ones. Start with <b>strong boundaries inside one program</b>: a <b>modular monolith</b>, which is one application split into modules with enforced walls. <b>Split out into separate services only the parts</b> where a measured need is worth the extra network calls.',
    insight: 'Boundaries matter more than how many programs you run. Separate services (microservices) that share one database and call each other in long waiting chains are a <b>distributed monolith</b>: you pay all the cost of many services and get none of the independence. A well-cut modular monolith is easy to split later. A badly cut set of services is hard to merge back.',
    numbers: [
      { v: '99.9⁵ ≈ 99.5 %', l: 'a request that needs five services, each working 99.9% of the time ("three nines"), works only about 99.5% of the time (arithmetic)' },
      { v: '> 90 %', l: 'infrastructure cost cut when Prime Video moved a monitoring tool from many small functions into one program (2023)' },
      { v: '~2,200', l: 'critical microservices at Uber when it introduced Domain-Oriented Microservice Architecture (DOMA), a way to group them (2020)' }
    ]
  },

  intro: {
    what: 'Some background first. Your code runs as one or more <b>processes</b>: programs running on a machine. Code inside one process calls other code directly, which takes nanoseconds and cannot half-fail. Code in different processes must talk over the <b>network</b>, which takes milliseconds and can be slow, fail, or time out. A <b>deploy unit</b> (or deployable) is one thing you build and release as a whole.<br><br>An <b>architectural style</b> is the overall shape of a system: how the code is split into parts, which parts run together in one process, and how they talk. It is a named, reusable shape with known strengths and costs.<br><br>The styles that run as <b>one deploy unit</b> are called monoliths:<br>• <b>Layered</b>: code is split by technical job, for example screens on top, business rules in the middle, database code at the bottom.<br>• <b>Modular monolith</b>: code is split by business area (checkout, orders, loyalty). Each <b>module</b> owns its data and shows the others only a small public interface.<br>• <b>Hexagonal</b> (also called ports and adapters): a way to build each module. Business rules sit in the centre and reach the outside world (web, database, other systems) only through interfaces called <b>ports</b>, implemented by replaceable <b>adapters</b>.<br><br>The styles that run as <b>many deploy units</b> are distributed:<br>• <b>Microservices</b>: each business area is its own small service, with its own process, its own database and its own release.<br>• <b>Serverless</b>: you upload single functions and the cloud runs one whenever an event arrives. You pay per run.<br>• <b>Event-driven</b>: parts do not call each other. One part announces a fact ("an order was placed") as an <b>event</b>, and any part that cares reacts later.<br><br>The main idea: <b>each style buys some quality attributes and charges you for others</b>. Many deploy units buy independent releases and independent scaling. The price is the <b>network tax</b>: every call between services is slower, can fail, and needs monitoring. One deploy unit is fast, simple and cheap, and the price is that every team shares one release.<br><br>Why it matters: the style is the hardest decision to change later, and the popular choice is often wrong for your size. A common failure is the <b>distributed monolith</b>: services that look separate but must still change together. The usual good answer is to build real boundaries first, in one deploy unit, and distribute only what has proved it needs it.',
    analogy: {
      icon: '🏠',
      title: 'One house with rooms vs a street of separate houses',
      text: 'A <b>modular monolith</b> is one house with well-built rooms: one roof, one front door, one set of pipes, and walls that stop you wandering into the bedroom from the kitchen. <b>Microservices</b> are a street of separate houses: each family can renovate on its own schedule, but every visit means going outside, and each house needs its own roof, boiler and alarm. A house with no inner walls is a <b>big ball of mud</b>. A street where every house shares one boiler is a <b>distributed monolith</b>. The analogy breaks in one place: moving a wall in software is cheap only if the walls were real to begin with.'
    },
    problem: 'A shop built by <b>40 engineers</b> wants one new feature: "give loyalty points at checkout". Follow that one change through three shapes.<br><br><b>Tangled codebase</b> (no boundaries): the change touches files owned by five teams. Nobody is sure what else breaks, so every team must review and test. A two-day feature takes three weeks.<br><br><b>Badly split microservices</b>: the change needs three services released in the right order. Checkout now makes one more network call and waits for it. If checkout already needs five other services that each work 99.9% of the time, it works only 0.999⁵ ≈ 99.5% of the time: about 3.6 hours of failures a month, where one service alone would give about 43 minutes. When Loyalty is slow, Checkout is slow.<br><br><b>Well-cut modules</b>: the loyalty team adds its own module. Checkout announces "order placed", and Loyalty reacts. One team, one release, no new waiting for the shopper.<br><br>The question this topic answers: <b>which shape lets this team ship this change quickly, run it reliably and pay a sensible bill?</b>',
    story: [
      {
        stage: 'naive',
        title: 'One app, no inner walls',
        text: 'Everything lives in one codebase with one database. Any piece of code may call any other piece or read any table. It is fast to start, and every team just "adds a bit" wherever it is convenient. <b>This works until</b> several teams work in it at once: then every change can break someone else, and nobody can tell what depends on what.',
        scene: {
          nodes: [
            { id: 'a', label: 'Cart team', sub: 'edits anything', kind: 'team', at: [70, 0] },
            { id: 'b', label: 'Loyalty team', sub: 'edits anything', kind: 'team', at: [350, 0] },
            { id: 'app', label: 'Shop app', sub: 'one codebase', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'One database', sub: 'every table', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'app', to: 'db' }],
          flow: [['a>app', 'b>app'], 'app>db']
        }
      },
      {
        stage: 'breaks',
        title: 'Split into services, but still tangled',
        text: 'The team splits the app into services. But the services still <b>share one database</b> and call each other and wait for the answer (synchronous calls). A change to a shared table forces every service to be released together, and when Loyalty is slow, Checkout times out. <b>This is the problem:</b> a <b>distributed monolith</b>. You now pay for networks, pipelines and monitoring, and the teams are still tied together.',
        scene: {
          nodes: [
            { id: 'a', label: 'Cart team', sub: 'waits on others', kind: 'team', at: [70, 0] },
            { id: 'b', label: 'Loyalty team', sub: 'waits on others', kind: 'team', at: [350, 0] },
            { id: 's1', label: 'Checkout svc', sub: 'sync call', kind: 'service', at: [70, 110] },
            { id: 's2', label: 'Loyalty svc', sub: 'slow', kind: 'service', at: [210, 110] },
            { id: 's3', label: 'Orders svc', sub: 'sync call', kind: 'service', at: [350, 110] },
            { id: 'db', label: 'Shared DB', sub: 'one schema', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'a', to: 's1' }, { from: 'b', to: 's2' }, { from: 's1', to: 's2' }, { from: 's2', to: 's3' }, { from: 's1', to: 'db' }, { from: 's2', to: 'db' }, { from: 's3', to: 'db' }],
          flow: ['s1>s2', 's2>s3', ['s1>db', 's2>db', 's3>db']],
          err: ['db'], warn: ['s1', 's2'],
          badges: { db: ['lockstep deploy', 'err'], s1: ['timeout', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Real walls first, separate houses later',
        text: 'Cut the code into <b>modules by business area</b>, each with its own tables and a small public interface. Modules talk only through that interface or through <b>events</b>, and an automatic test fails the build if anyone goes around a wall. <b>This is the fix because</b> the teams stop breaking each other while you still run and release one simple program. <b>Choose a separate service instead</b> only for a module that has shown it needs its own scaling, its own release rhythm or protection from the failures of others.',
        scene: {
          nodes: [
            { id: 'a', label: 'Cart team', sub: 'owns checkout', kind: 'team', at: [70, 0] },
            { id: 'b', label: 'Loyalty team', sub: 'owns loyalty', kind: 'team', at: [350, 0] },
            { id: 's1', label: 'checkout mod', sub: 'public API', kind: 'service', at: [70, 110] },
            { id: 'ev', label: 'OrderPlaced', sub: 'in-process event', kind: 'queue', at: [210, 110] },
            { id: 's2', label: 'loyalty mod', sub: 'own tables', kind: 'service', at: [350, 110] },
            { id: 'db', label: 'One database', sub: 'schema per module', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'a', to: 's1' }, { from: 'b', to: 's2' }, { from: 's1', to: 'ev' }, { from: 'ev', to: 's2' }, { from: 's1', to: 'db' }, { from: 's2', to: 'db' }],
          flow: ['a>s1', 's1>ev', 'ev>s2'],
          ok: ['s1', 's2'],
          badges: { ev: ['1 deploy', 'ok'] }
        }
      }
    ],
    usedBy: ['Shopify (modular monolith)', 'Amazon Prime Video', 'Uber (domain-oriented microservices)', 'Segment / Twilio', 'Spring Modulith users', 'Netflix (microservices)'],
    whenToUse: [
      'You are starting a product or a new domain: begin with a <b>modular monolith</b> and hexagonal modules',
      'Several teams need to <b>release independently</b> and parts of the system scale very differently: extract those parts as services',
      'Work is <b>spiky or naturally event-shaped</b> (uploads, webhooks, nightly jobs): serverless functions or event consumers fit well'
    ],
    whenNot: [
      'Do not pick microservices for a team of five because big companies use them. Each one brings its own pipelines, on-call and network failures',
      'Do not split services along technical layers (UI service, logic service, data service). Split by business capability (see <a href="ddd.html">Domain-Driven Design</a>)',
      'Do not rewrite a working monolith in one go. Peel parts off gradually (see <a href="strangler-fig.html">Strangler Fig</a>)'
    ],
    glossary: [
      { term: 'Architectural style', def: 'A named, reusable shape for a whole system, with known strengths and costs (layered, microservices, event-driven…).' },
      { term: 'Quality attribute', def: 'A measurable "how well" property such as latency, availability, deployability or cost. Styles are chosen to hit these.' },
      { term: 'Process / deploy unit', def: 'A process is one running program. A deploy unit is one thing you build and release as a whole. A monolith is one deploy unit; microservices are many.' },
      { term: 'Synchronous / asynchronous', def: 'Synchronous: the caller waits for the answer before it continues. Asynchronous: the caller sends a message or event and carries on; the work happens later.' },
      { term: 'Network hop', def: 'One call from one process to another over the network. Each hop adds delay and one more thing that can fail.' },
      { term: 'Monolith', def: 'A system built and released as one deploy unit.' },
      { term: 'Layered architecture', def: 'Code split by technical job: presentation, business logic, data access. Each layer calls only the one below.' },
      { term: 'Modular monolith', def: 'One deployable application split into modules with enforced boundaries, each owning its data and exposing a small API.' },
      { term: 'Hexagonal architecture', def: 'Alistair Cockburn\'s "ports and adapters": business logic in the centre, talking to the outside world only through interfaces (ports) implemented by adapters.' },
      { term: 'Driving / driven adapter', def: 'A driving adapter calls into the business logic (a web controller). A driven adapter is called by it (database code, a payment client).' },
      { term: 'Microservice', def: 'A small service around one business capability, running in its own process, deployed independently and owning its own data.' },
      { term: 'Distributed monolith', def: 'Services that look separate but must be changed and deployed together, usually because of a shared database or tight synchronous calls.' },
      { term: 'Big ball of mud', def: 'A system with no enforced boundaries, where everything calls everything.' },
      { term: 'Serverless / FaaS', def: 'Functions as a Service: you upload functions, the cloud runs and scales them per event, and you pay per invocation.' },
      { term: 'Cold start', def: 'The extra delay when the cloud must first start a serverless function that has not run recently.' },
      { term: 'Event / event broker', def: 'An event is a message that says something happened ("OrderPlaced"). A broker, such as Kafka, stores events and delivers them to every part that subscribed.' },
      { term: 'Eventual consistency', def: 'After a change, other parts of the system catch up a little later, so for a short time they show old data.' },
      { term: 'ACID transaction', def: 'A group of database changes that all succeed or all fail together. ACID stands for atomic, consistent, isolated, durable.' },
      { term: 'Saga', def: 'A way to do one business action across several databases: a chain of local steps, each with an "undo" step (a compensation) if a later one fails.' },
      { term: 'Lockstep deploy', def: 'Several deploy units that must be released together, at the same moment, or the system breaks.' },
      { term: 'CI (continuous integration)', def: 'The automatic build that compiles and tests every code change before it can be released.' },
      { term: 'Fitness function', def: 'An automated test of an architectural rule, such as "no module reads another module\'s internals", that runs in CI.' },
      { term: 'ORM (object-relational mapper)', def: 'A library that maps database tables to objects in code. If two services map the same table, a column change breaks both.' },
      { term: 'JVM (Java Virtual Machine)', def: 'The program that runs Java code. "One JVM" means one process.' },
      { term: 'BFF (backend for frontend)', def: 'A small server-side layer built for one user interface, which collects data from several services for it.' },
      { term: 'SLO (service level objective)', def: 'A measurable target you promise to keep, such as "99.9% of requests succeed".' },
      { term: 'p99 (99th percentile)', def: 'The response time that 99% of requests beat. It describes the slowest 1%.' }
    ]
  },

  requirements: {
    functional: [
      'Choose the style from the <b>quality attributes</b> you must hit, ranked, not from what is fashionable',
      'Draw boundaries around <b>business capabilities</b> (areas of the business, also called bounded contexts), not technical layers',
      '<b>Dependencies point inward</b>: business code knows nothing of web frameworks, object-relational mappers (ORMs) or message brokers. The hexagonal, clean and onion styles all say this',
      'Each module or service <b>owns its data</b>; others use its API or its events, never its tables',
      'Make boundaries <b>executable</b>: check them automatically in continuous integration (CI) with tools such as Spring Modulith, ArchUnit or Packwerk',
      '<b>Distribute on evidence</b>: split a part out only when independent scaling, its own release rhythm, team autonomy or protection from failures clearly pays for the network'
    ],
    nonFunctional: [
      '<b>Deployability</b>: a team ships its change without waiting for a shared release with other teams (target: most deploys touch one unit)',
      '<b>Latency</b>: at most 2–3 synchronous network hops on the path the user waits for, each with a time budget (rule of thumb)',
      '<b>Availability</b>: all synchronous dependencies multiplied together still meet the service level objective (SLO): 5 × 99.9 % ≈ 99.5 %',
      '<b>Team autonomy</b>: most changes touch one module and one team (track it from commits)',
      '<b>Operability</b>: the engineer on call can follow any request from start to end; one dashboard per deploy unit',
      '<b>Cost</b>: infrastructure plus platform staff per request is tracked; steady load is not on pay-per-run pricing'
    ],
    outOfScope: [
      '<b>Big ball of mud</b>: no enforced boundaries, everything calls everything',
      '<b>Distributed monolith</b>: services that share a database or deploy in lockstep',
      '<b>Nano-services</b>: one service or function for each create, read, update or delete (CRUD) operation, chained synchronously',
      '<b>Sinkhole layers</b>: layers that only pass calls through without adding logic',
      '<b>Résumé-driven architecture</b>: microservices or Kubernetes for a team of five'
    ]
  },

  calculator: {
    intro: 'This models the price of splitting a system into separate services: the <b>network tax</b>. You say how many services there are, how many of them one user request must call <b>one after another and wait for</b> (synchronous calls), and how slow and how reliable one such call is. The model shows the delay added, how often a request fails because one link in the chain is down, and how much there is to run and keep compatible. Look at what a longer chain does to availability. Try this: set the calls in sequence to <b>0</b>. That is a monolith: no added delay and the best availability. Then raise it to 10 and watch both get worse.',
    inputs: [
      { id: 'svc', label: 'Separate services (or functions) you release', help: 'How many deploy units the system has. A monolith is 1. Each one needs its own pipeline, dashboards and on-call.', min: 1, max: 300, value: 40, log: true },
      { id: 'hops', label: 'Calls made one after another for one user request', help: 'How many services a single request must call and wait for (synchronous network hops). 0 means everything runs in one process. Fewer is better.', min: 0, max: 20, value: 6 },
      { id: 'lat', label: 'Time cost of one network call', help: 'Travel over the network, turning data into bytes and back (serialising), and encryption with Transport Layer Security (TLS). About 2 ms is typical inside a data centre. Lower is better.', min: 0.5, max: 20, step: 0.5, value: 2, unit: 'ms' },
      { id: 'bp', label: 'How often one service is down, in basis points (bp)', help: 'A basis point is one hundredth of a percent. 10 bp = down 0.1% of the time = 99.9% available. Lower is better.', min: 1, max: 100, value: 10, unit: 'bp' },
      { id: 'teams', label: 'Teams', help: 'How many teams share the work of building and running the services.', min: 1, max: 60, value: 8 },
      { id: 'dep', label: 'Other services each service calls (average)', help: 'Every such link is an agreement about data formats that both sides must keep working. Fewer is better.', min: 1, max: 10, value: 3 }
    ],
    outputs: [
      { label: 'Delay added by the network calls', help: 'Calls in sequence × time per call. A monolith pays almost nothing here. Lower is better.', fmt: 'ms', f: (v) => v.hops * v.lat },
      { label: 'Share of requests that succeed (whole chain)', help: 'The request works only when the entry point and every service in the chain are up, so their availabilities are multiplied. Higher is better.', f: (v) => (Math.pow(1 - v.bp / 1e4, v.hops + 1) * 100).toFixed(3) + ' %' },
      { label: 'Expected downtime per 30 days', help: 'The same number as time: how long, in a month, some link in the chain is down. Lower is better.', fmt: 'ms', f: (v) => (1 - Math.pow(1 - v.bp / 1e4, v.hops + 1)) * 30 * 86400 * 1000 },
      { label: 'Services per team', help: 'Each service needs a build pipeline, dashboards and someone on call. More than a few per team is a heavy load. Lower is better.', f: (v) => Math.round(v.svc / v.teams * 10) / 10 },
      { label: 'Service-to-service agreements (contracts) to keep working', help: 'Number of "A calls B" links. Each one can break when either side changes. Lower is better.', f: (v) => Math.min(v.svc * (v.svc - 1), v.svc * Math.min(v.dep, Math.max(0, v.svc - 1))) },
      { label: 'Contracts between two different teams (≈)', help: 'These are the expensive ones: changing them needs two teams to agree and coordinate. Lower is better.', f: (v) => Math.round(Math.min(v.svc * (v.svc - 1), v.svc * Math.min(v.dep, Math.max(0, v.svc - 1))) * (v.teams > 1 ? 1 - 1 / v.teams : 0)) }
    ],
    note: '<b>How the numbers are worked out.</b> Delay is the number of calls in sequence times the cost of one call. Availability multiplies: a request that needs <b>all</b> of N services is up only when every one is up, so the result is the availability of one, multiplied by itself for each call plus once for the entry point (A = a<sup>N</sup>). Contracts are services × calls per service. The cost per call and "calls per service" are <em>rules of thumb</em>. The share of contracts between teams assumes services call each other at random across teams (an <em>estimate</em>); a good split by business area keeps most calls inside one team. <b>What to notice:</b> with the defaults, six calls in sequence turn 99.9% into about 99.3%, roughly 5 hours of failures a month. A modular monolith pays nanoseconds per call inside the process, not milliseconds, and has only the entry point to fail.'
  },

  api: [
    { m: 'ADR', p: 'ADR-007: Modular monolith first, extract on evidence', d: 'Context (team size, load profile, release cadence), the ranked <b>quality attributes</b>, options considered (layered, modular monolith, microservices, serverless), decision, and the <b>revisit triggers</b> that would make you extract a service.' },
    { m: 'POLICY', p: 'Module boundary rules', d: 'Which module may depend on which, what each module exposes (its API package or <i>named interfaces</i>), and "no cycles". Enforced by <code>ApplicationModules.verify()</code>, ArchUnit or Packwerk in CI.' },
    { m: 'EVENT', p: 'OrderPlaced v1 (orders module API)', d: 'An EVENT (a published message that says something happened) with a fixed shape: <code>{orderId, customerId, total, placedAt}</code>. Only additions are allowed; a breaking change gets a new version and a period in which both versions work. Lets loyalty and shipping react without checkout knowing they exist.' },
    { m: 'YAML', p: 'Service catalogue entry', d: 'Owner team, importance tier, service level objective (SLO), synchronous and asynchronous dependencies, data owned, on-call rota, runbook (the written steps for handling an incident). Required for every deploy unit before it gets production traffic.' },
    { m: 'DOC', p: 'Extraction checklist', d: 'Evidence the module needs its own deploy unit: it scales differently, it releases at a different rhythm, a separate team owns it, or it must be protected from the failures of others. Plus: is its data already separate? Are its callers already using events or its API only?' },
    { m: 'SLO', p: 'Latency and availability budget per hop', d: 'The time allowed for the slowest 1% of user requests (the 99th percentile, p99), split across the hops. For example 300 ms total → gateway 20, checkout 80, each dependency ≤ 40, with timeouts set below the budget and retries counted.' }
  ],

  dataModel: [
    { name: 'module_catalog', store: 'Postgres / repo YAML', fields: [['module', 'text', 'pk'], ['owner_team', 'text', 'idx'], ['style', 'enum (module|service|function)'], ['public_api', 'text[]'], ['allowed_deps', 'text[]'], ['extraction_candidate', 'bool']], note: 'One row per module or service. Drives the dependency rules and the service catalogue.' },
    { name: 'dependency_edge', store: 'Postgres (from CI scan)', fields: [['from_module', 'text', 'pk'], ['to_module', 'text', 'pk'], ['kind', 'enum (call|event|table)', 'pk'], ['count', 'int'], ['violation', 'bool', 'idx'], ['scanned_at', 'timestamptz']], note: 'Rebuilt on every build. A <code>table</code> edge between two modules is the early warning of a distributed monolith.' },
    { name: 'event_publication', store: 'Spring Modulith registry', fields: [['id', 'uuid', 'pk'], ['listener_id', 'text', 'idx'], ['event_type', 'text'], ['serialized_event', 'text'], ['publication_date', 'timestamptz'], ['completion_date', 'timestamptz', 'idx']], note: 'Spring Modulith writes each event-to-listener publication in the same transaction as the business change and marks it complete when the listener succeeds, so incomplete ones can be retried.' },
    { name: 'style_decision', store: 'ADR log (git)', fields: [['adr_id', 'text', 'pk'], ['scope', 'text'], ['drivers', 'text[] (quality attributes)'], ['decision', 'text'], ['status', 'enum'], ['revisit_when', 'text']], note: 'Keeps the "why" next to the code, so the next architect knows what would change the answer.' }
  ],

  architecture: {
    title: 'One checkout, many possible shapes',
    nodes: [
      { id: 'user', label: 'Shopper', sub: 'web / app', kind: 'client', wide: [90, 220], tall: [70, 0], tip: 'Places an order. Sees one product, whatever the internal style.' },
      { id: 'gw', label: 'API / web layer', sub: 'gateway or controller', kind: 'edge', wide: [280, 220], tall: [210, 0], tip: 'In a monolith this is the controller layer (a driving adapter). With services it is an API gateway or BFF.' },
      { id: 'ci', label: 'Deploy pipeline', sub: 'build · verify · ship', kind: 'policy', wide: [90, 440], tall: [350, 0], tip: 'Runs the architecture fitness functions (module verification, ArchUnit) and decides what ships together.' },
      { id: 'chk', label: 'Checkout', sub: 'module or service', kind: 'service', wide: [470, 220], tall: [210, 110], tip: 'Orchestrates the order: reserve stock, take payment, create the order. Owned by the checkout team.' },
      { id: 'loy', label: 'Loyalty', sub: 'points ledger', kind: 'service', wide: [850, 330], tall: [70, 110], tip: 'The new capability. Can be called synchronously by checkout or react to OrderPlaced events.' },
      { id: 'ord', label: 'Orders', sub: 'owns order data', kind: 'service', wide: [470, 330], tall: [350, 110], tip: 'Owns the order record and publishes OrderPlaced.' },
      { id: 'pay', label: 'Payments', sub: 'PSP integration', kind: 'service', wide: [660, 110], tall: [70, 220], tip: 'Talks to the payment service provider (PSP), the outside company that charges the card, through a driven adapter.' },
      { id: 'inv', label: 'Inventory', sub: 'stock reservations', kind: 'service', wide: [660, 220], tall: [210, 220], tip: 'Reserves stock. Scales very differently from loyalty during a sale.' },
      { id: 'bus', label: 'Event bus', sub: 'in-process or Kafka', kind: 'queue', wide: [660, 440], tall: [350, 220], tip: 'In a modular monolith this can be Spring application events with a publication log; across services it is a broker such as Kafka.' },
      { id: 'db', label: 'Database(s)', sub: 'shared or per owner', kind: 'store', wide: [850, 165], tall: [210, 330], tip: 'One database with a schema per module, or one database per service. Sharing tables across owners is the main cause of distributed monoliths.' },
      { id: 'ship', label: 'Shipping', sub: 'reacts to orders', kind: 'service', wide: [850, 440], tall: [350, 330], tip: 'Another consumer of OrderPlaced. Added without changing checkout.' }
    ],
    edges: [
      { from: 'user', to: 'gw', bidi: true },
      { from: 'gw', to: 'chk' },
      { from: 'chk', to: 'pay' },
      { from: 'chk', to: 'inv' },
      { from: 'chk', to: 'loy' },
      { from: 'chk', to: 'ord' },
      { from: 'ord', to: 'bus' },
      { from: 'bus', to: 'loy' },
      { from: 'bus', to: 'ship' },
      { from: 'pay', to: 'db' },
      { from: 'inv', to: 'db' },
      { from: 'ci', to: 'chk', dashed: true },
      { from: 'ci', to: 'ord', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'mono', title: 'One checkout, shape 1: modular monolith', tone: 'ok',
      steps: [
        { text: 'The shopper places an order. The web controller receives it and calls the checkout module. In hexagonal terms the controller is a <b>driving adapter</b>: outside code that calls into the business logic through a port (an interface). Everything below runs in <b>one process</b> (one Java Virtual Machine, JVM).', flow: ['user>gw', 'gw>chk'], labels: { chk: { label: 'checkout module', sub: 'same process' } } },
        { text: 'Checkout calls inventory and payments through their <b>public module interfaces</b>. Each call is an ordinary method call: it takes nanoseconds, nothing is sent over a network, and it cannot half-fail. <b>This is the main benefit of one process.</b>', status: 'correct', flow: [['chk>inv', 'chk>pay']], labels: { chk: { label: 'checkout module', sub: 'same process' } }, badges: { chk: ['0 network hops', 'ok'] } },
        { text: 'The stock and payment records are saved in <b>one database transaction</b>: either both are saved or neither is (an ACID transaction). Each module owns its own group of tables (its schema), but they live in the same database, so this is easy.', status: 'correct', flow: [['inv>db', 'pay>db']], labels: { db: { label: 'One Postgres', sub: 'schema per module' } }, badges: { db: ['1 commit', 'ok'] } },
        { text: 'The orders module announces <b>OrderPlaced</b> as an event inside the application. Loyalty and shipping react after the order is saved. Each delivery is written to a log, so a listener that failed can be tried again.', status: 'correct', flow: ['chk>ord', 'ord>bus', ['bus>loy', 'bus>ship']], labels: { bus: { label: 'App events', sub: 'publication log' } }, tone: 'ok' },
        { text: 'One file is built and released. Before that, the build ran <code>ApplicationModules.verify()</code>, an automatic check that no module reached into the private parts of another. That check is what keeps the walls real.', status: 'correct', flow: [['ci>chk', 'ci>ord']], ok: ['ci'], badges: { ci: ['1 deploy · verified', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a modular monolith</b> for a new product, and for up to roughly a dozen teams: it is the fastest, cheapest and simplest to run. <b>The price:</b> all teams share one release, and the whole application scales together. Move a module out only when that price becomes real for that module.', status: 'choose', nodes: ['chk', 'db', 'ci'], badges: { ci: ['default choice', 'info'] } }
      ]
    },
    {
      id: 'micro', title: 'One checkout, shape 2: microservices', tone: 'info',
      steps: [
        { text: 'Now every box is its own service, with its own database and its own release pipeline. The request enters through an <b>API gateway</b>: one front door that checks who is calling and forwards the request to the right service.', flow: ['user>gw', 'gw>chk'], labels: { gw: { label: 'API gateway', sub: 'auth · routing' }, chk: { label: 'checkout-svc', sub: 'own pod + DB' } } },
        { text: 'Checkout calls inventory, payments and loyalty over the network (with HTTP or gRPC, two common ways for services to call each other). Each hop adds a few milliseconds, and each can <b>time out</b> on its own while the others work.', status: 'tradeoff', flow: ['chk>inv', 'chk>pay', 'chk>loy'], badges: { inv: '+2 ms', pay: '+2 ms', loy: '+2 ms' }, labels: { chk: { label: 'checkout-svc', sub: 'own pod + DB' } } },
        { text: 'Availability multiplies. Five services that must all answer, at 99.9 % each, give about <b>99.5 %</b>. <b>This is the problem you must manage:</b> every hop needs a timeout, a limited number of retries with growing pauses (backoff), and a circuit breaker that stops calling a service that is clearly down.', status: 'problem', nodes: ['chk', 'inv', 'pay', 'loy', 'ord'], warn: ['chk'], badges: { chk: ['≈ 99.5 % composite', 'warn'] }, tone: 'warn' },
        { text: 'There is no shared transaction any more: stock, payment and order are saved in <b>different databases</b>. If step 3 fails, steps 1 and 2 must be undone by hand in code (release the stock, refund the payment). This pattern is called a <b>saga</b>, and the undo steps are compensations.', status: 'tradeoff', flow: ['chk>ord', 'ord>bus'], labels: { db: { label: 'DB per service', sub: '5 databases' } }, badges: { ord: 'saga step 3/3' } },
        { text: 'What you get for that price: the loyalty team releases 10 times a day without asking anyone, and inventory gets more servers on its own during a sale.', status: 'correct', flow: [['ci>chk', 'ci>ord']], ok: ['loy', 'inv'], badges: { ci: ['independent deploys', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose microservices</b> when many teams must release independently, or when parts need very different scaling, and you have people to run the platform. <b>Wrong choice</b> for a handful of engineers: you pay for all the pipelines, monitoring and network failures and have no independence problem to solve.', status: 'choose', nodes: ['chk', 'loy', 'inv'], badges: { chk: ['many teams only', 'info'] } }
      ]
    },
    {
      id: 'event', title: 'Shape 3: events. Add loyalty without touching checkout', tone: 'ok',
      steps: [
        { text: 'The orders service already announces every order as an <b>OrderPlaced</b> event to a broker (a system such as Kafka that stores events and passes them on). Checkout does not know who listens.', flow: ['chk>ord', 'ord>bus'], labels: { bus: { label: 'Kafka topic', sub: 'orders.placed' } } },
        { text: 'The loyalty team adds a <b>consumer</b>: code that receives those events and awards points. Nothing in checkout or orders changes, and the shopper does not wait for any extra call. <b>This is the benefit of events.</b>', status: 'correct', flow: ['bus>loy'], ok: ['loy'], badges: { loy: ['new consumer', 'ok'] }, tone: 'ok' },
        { text: 'Loyalty goes down for 10 minutes. Checkout keeps working. The events wait in the broker and are processed when loyalty is back. Meanwhile the points show as <b>pending</b>. For points this is fine. For a payment it would not be.', status: 'correct', flow: ['ord>bus'], err: ['loy'], ok: ['chk'], badges: { loy: ['down', 'err'], bus: ['lag 10 min', 'warn'] }, tone: 'warn' },
        { text: 'The price: other parts catch up a moment later, so the system is <b>eventually consistent</b>. And the answer to "what happens when an order is placed?" is now spread over many consumers. Keep a list of all events and who uses them, and put a tracing ID on every event so you can follow one order.', status: 'tradeoff', flow: [['bus>loy', 'bus>ship']], ok: ['loy', 'ship'], badges: { bus: ['caught up', 'ok'] } },
        { text: '<b>Choose events</b> for follow-up work that may happen a little later: points, emails, shipping, analytics. <b>Choose a direct call</b> when the user needs the answer now, or the step must succeed before you continue, such as taking the payment.', status: 'choose', nodes: ['bus', 'loy', 'pay'], badges: { bus: ['later is fine?', 'info'] } }
      ]
    },
    {
      id: 'distmono', title: 'The trap: services that must be released together', tone: 'err',
      steps: [
        { text: 'Loyalty needs a new <code>points</code> column on the <b>orders table</b>. That table is shared: three services read and write it through an object-relational mapper (ORM), a library that maps table columns to fields in code.', status: 'problem', nodes: ['db', 'chk', 'ord', 'loy'], warn: ['db'], labels: { db: { label: 'Shared DB', sub: 'orders table' } }, badges: { db: ['ALTER TABLE', 'warn'] } },
        { text: 'The table change goes live. Checkout and orders were built for the old table and start failing when they save. Every service that touches the table must be <b>released at the same moment</b>. This is a lockstep deploy, and the system is a <b>distributed monolith</b>.', status: 'wrong', flow: [['ci>chk', 'ci>ord']], err: ['chk', 'ord'], badges: { ci: ['lockstep release', 'err'] }, tone: 'err' },
        { text: 'At the same time loyalty is slow, and checkout calls it and waits with no timeout. Waiting requests pile up until checkout cannot accept new ones. Checkout is now down because loyalty is slow: a <b>cascading failure</b>.', status: 'wrong', flow: ['user>gw', 'gw>chk', 'chk>loy'], err: ['chk', 'loy'], badges: { loy: ['p99 8 s', 'err'], chk: ['threads exhausted', 'err'] }, tone: 'err' },
        { text: 'The fix: give each service its <b>own data</b> and share facts through events, not tables. Put a timeout and a circuit breaker on every call that waits. Or go the other way and <b>merge the services back</b> into one modular application.', status: 'fix', flow: ['ord>bus', 'bus>loy'], ok: ['chk', 'ord', 'loy'], labels: { db: { label: 'DB per owner', sub: 'no shared tables' } }, badges: { db: ['decoupled', 'ok'] }, tone: 'ok' },
        { text: '<b>Never choose this shape</b>: it has the costs of microservices and the coupling of a monolith. If you see shared tables or releases that must go together, <b>choose one of two exits</b>: separate the data properly, or merge back into a modular monolith. Merging back is a valid answer, not a defeat.', status: 'choose', nodes: ['db', 'chk', 'ord', 'loy'], badges: { db: ['own data or merge', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'A sale brings 10× traffic: how each shape scales', tone: 'warn',
      steps: [
        { text: 'Traffic jumps to 10 times normal. Reserving stock in inventory is the busy spot. Loyalty and shipping barely notice.', status: 'problem', flow: [['user>gw', 'user>gw'], 'gw>chk', 'chk>inv'], warn: ['inv'], badges: { inv: ['hot', 'warn'] }, tone: 'warn' },
        { text: '<b>Modular monolith:</b> start more copies of the whole application. The quiet modules come along and use some memory. For most shops this is still the cheapest answer. The real limit is usually the database, for example the number of connections it accepts.', status: 'tradeoff', nodes: ['chk', 'inv', 'db'], labels: { chk: { label: 'shop ×12', sub: 'all modules' } }, badges: { db: ['connection pool?', 'warn'] } },
        { text: '<b>Microservices:</b> add copies of inventory and checkout only, and give inventory its own database tuned for many writes at once. <b>This is the case where independent scaling earns its cost.</b>', status: 'correct', nodes: ['inv', 'chk'], ok: ['inv'], labels: { inv: { label: 'inventory ×20', sub: 'own DB' } }, badges: { inv: ['scaled alone', 'ok'] }, tone: 'ok' },
        { text: '<b>Serverless:</b> functions scale by themselves for each request, with no capacity planning. But a function that has not run recently starts slowly (a cold start), which hurts the slowest 1% of requests. A long chain of functions plus a workflow engine is billed for every call and every step.', status: 'tradeoff', flow: ['gw>chk', 'chk>inv', 'chk>pay'], labels: { chk: { label: 'checkout λ', sub: 'per-request scale' } }, badges: { chk: ['cold start', 'warn'] } },
        { text: '<b>Choose whole copies of the monolith</b> when the load is fairly even across the application. <b>Choose to extract a service</b> when one part is much busier than the rest. <b>Choose serverless</b> when the load comes in rare bursts. For steady, high load, pay-per-run costs more than servers.', status: 'choose', nodes: ['inv', 'chk'], badges: { inv: ['extract the hot part', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Rank the quality attributes you must hit, then ask: <b>what does this team and this load really need?</b> One system often mixes the choices below: a monolith core, one or two extracted services, and events between them.', status: 'choose', nodes: ['chk', 'ci'], badges: { ci: ['rank needs first', 'info'] } },
        { text: '<b>New product, or up to about a dozen teams:</b> choose a <b>modular monolith</b> with hexagonal modules. One release, calls inside one process, one transaction, and walls checked by the build. It is also the easiest to split later.', status: 'correct', flow: ['user>gw', 'gw>chk', ['chk>inv', 'chk>pay']], ok: ['chk', 'db'], badges: { chk: ['0 network hops', 'ok'] }, tone: 'ok' },
        { text: '<b>Many teams that must release on their own, or one part with very different load:</b> extract <b>those parts</b> as microservices, each with its own data. Accept the network tax, and put a timeout on every hop.', status: 'correct', nodes: ['inv', 'loy', 'chk'], ok: ['inv', 'loy'], badges: { inv: ['own DB, own scale', 'ok'] }, tone: 'ok' },
        { text: '<b>Follow-up work that can happen later:</b> connect it with <b>events</b>. The shopper waits for nothing extra, and a failing consumer does not stop checkout.', status: 'correct', flow: ['ord>bus', ['bus>loy', 'bus>ship']], ok: ['loy', 'ship'], badges: { bus: ['async', 'ok'] }, tone: 'ok' },
        { text: '<b>Rare bursts of work</b> (uploads, nightly jobs, incoming notifications): choose <b>serverless</b> functions. Do not chain many of them one after another on a path the user waits for.', status: 'correct', nodes: ['gw', 'chk'], badges: { chk: ['bursty only', 'info'] } },
        { text: '<b>Never:</b> services that share tables (a distributed monolith), microservices for a team of five because big companies use them, or a split by technical layer (a screen service, a logic service, a data service). Each gives you the costs of distribution with none of the benefits.', status: 'wrong', nodes: ['db', 'chk', 'ord', 'loy'], err: ['db'], badges: { db: ['no shared tables', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are choosing the shape of an online shop. Pick a style, the number of teams, who owns the data and how the parts talk. The diagram relabels itself to show that shape. Each meter is a score: <b>a longer, greener bar is better</b>, and a short red bar is a cost you are paying. The verdict below says whether the combination is a good choice, for whom, and how to fix it. The numbers are <em>illustrative</em>; the direction of each change is the point.',
    meterHelp: {
      'Deploy independence': 'Can each team release its own change without waiting for the others? A longer bar is better.',
      'User-path latency': 'Delay and failure points added to the request the shopper waits for. A longer bar means less delay, which is better. The small text shows the share of requests that succeed.',
      'Ops simplicity': 'How easy the system is to run, watch and debug. A longer bar means simpler, which is better.',
      'Consistency ease': 'How easy it is to keep data correct across the parts. A longer bar is better: one database transaction is easy, sagas across services are hard.',
      'Team autonomy': 'Can a team build a whole feature without handing work to other teams? A longer bar is better.',
      'Cost (infra + people)': 'Servers plus the engineers needed to run the platform. A longer bar means cheaper, which is better.'
    },
    controls: [
      { id: 'style', label: 'Architectural style', hint: 'The overall shape: how the code is split and how many separate things you release.', type: 'seg', value: 'hexmono', options: [
        { v: 'layered', l: 'Layered monolith', hint: 'One application split by technical job (screens, logic, data). Simplest to start. A single feature usually touches every layer, and every team that owns one.' }, { v: 'hexmono', l: 'Hexagonal modular monolith', hint: 'One application split by business area, each module behind a small interface (ports and adapters). Fast, cheap and simple to run; all teams share one release.' }, { v: 'micro', l: 'Microservices', hint: 'One small service per business area, each with its own release and database. Teams are independent. You pay with network calls that fail and a platform to run.' }, { v: 'faas', l: 'Serverless', hint: 'Small functions the cloud runs for each event, billed per run. No servers to manage and automatic scaling. Slow first starts, and long chains become costly.' }, { v: 'event', l: 'Event-driven', hint: 'Services announce facts as events and others react later. Very loosely connected and tolerant of failures. Data is briefly out of date, and the flow is harder to follow.' }] },
      { id: 'teams', label: 'Teams working on it', hint: 'How many teams change this system. More teams means more need for independent releases, and more people to share the cost of a platform.', type: 'range', min: 1, max: 40, step: 1, value: 6 },
      { id: 'data', label: 'Who owns the data', hint: 'Whether parts may read and write each other\'s tables. This decides whether the parts are truly separate.', type: 'seg', value: 'own', options: [
        { v: 'shared', l: 'Shared DB / tables', hint: 'Every part uses the same database (DB) tables. Easy queries and one transaction. A change to a table can break every part that uses it.' }, { v: 'own', l: 'Owned per module / service', hint: 'Each part has its own tables; others must ask through its interface or its events. Parts can change freely. Queries across parts need more work.' }] },
      { id: 'comm', label: 'How the parts talk', hint: 'Whether a caller waits for the answer or sends a message and carries on.', type: 'seg', value: 'sync', options: [
        { v: 'sync', l: 'Synchronous calls', hint: 'The caller waits for the answer. Simple to follow and the result is immediate. If the other part is slow or down, the caller is too.' }, { v: 'async', l: 'Async events', hint: 'The caller announces an event and continues; others react later (asynchronous). A slow or failed part does not block the caller. Results arrive a little later.' }] }
    ],
    evaluate(s) {
      const mono = s.style === 'layered' || s.style === 'hexmono';
      const dist = !mono;
      const shared = s.data === 'shared';
      const async = s.comm === 'async' || s.style === 'event';
      const T = s.teams;
      const clamp = (x) => Math.max(0.05, Math.min(1, x));
      const units = mono ? 1 : s.style === 'faas' ? T * 6 : Math.max(3, Math.round(T * 1.5));
      const hops = mono ? 0 : s.style === 'faas' ? (async ? 2 : 5) : s.style === 'event' ? (s.comm === 'sync' ? 2 : 1) : (async ? 1 : 4);
      const compA = Math.pow(0.999, hops + 1);

      // deploy independence
      let dep = { layered: 0.15, hexmono: 0.35, micro: 0.9, faas: 0.85, event: 0.9 }[s.style];
      if (dist && shared) dep = 0.3;
      if (s.style === 'micro' && !async && !shared) dep -= 0.15;
      // user-path latency
      const lat = mono ? 0.95 : { micro: async ? 0.75 : 0.45, faas: async ? 0.55 : 0.25, event: s.comm === 'sync' ? 0.6 : 0.75 }[s.style];
      const latMs = mono ? '≈ 0 ms extra · in-process' : '+' + (hops * 2) + ' ms + ' + hops + ' failure points' + (s.style === 'faas' ? ' + cold starts' : '');
      // ops simplicity
      let ops = { layered: 0.9, hexmono: 0.85, micro: 0.3, faas: 0.55, event: 0.35 }[s.style];
      if (dist && T >= 12) ops += 0.1; // a platform team amortises the tooling
      if (mono && async) ops -= 0.05;
      // consistency ease
      let cons;
      if (mono) cons = shared ? 0.95 : 0.85;
      else if (shared) cons = 0.7;
      else cons = s.style === 'micro' && !async ? 0.4 : 0.3;
      if (mono && async) cons -= 0.1;
      // team autonomy
      let auto;
      if (s.style === 'layered') auto = T <= 2 ? 0.7 : 0.7 - 0.1 * (T - 2);
      else if (s.style === 'hexmono') auto = (T <= 8 ? 0.75 : 0.75 - 0.025 * (T - 8)) + (shared ? -0.1 : 0) + (async ? 0.05 : 0);
      else auto = shared ? 0.35 : (T >= 3 ? 0.9 : 0.55) - (async ? 0 : 0.1);
      // cost (infra + people)
      let cost;
      if (mono) cost = 0.85;
      else if (s.style === 'faas') cost = async ? 0.65 : 0.45;
      else cost = (T < 5 ? 0.25 : T < 12 ? 0.5 : 0.6) - (s.style === 'event' ? 0.05 : 0);

      const metrics = [
        { k: 'Deploy independence', v: mono ? '1 artefact for ' + T + ' team' + (T > 1 ? 's' : '') : shared ? units + ' units, but lockstep' : units + ' independent units', s: clamp(dep) },
        { k: 'User-path latency', v: latMs, s: clamp(lat), hint: (compA * 100).toFixed(2) + ' % avail.' },
        { k: 'Ops simplicity', v: { layered: '1 app, 1 pipeline', hexmono: '1 app + module checks', micro: 'Kubernetes, tracing, mesh, ' + units + ' pipelines', faas: 'no servers; infrastructure as code + tracing', event: 'brokers, failed-message queues, replay, tracing' }[s.style], s: clamp(ops) },
        { k: 'Consistency ease', v: mono ? (shared ? 'one ACID transaction' : 'local tx + module events') : shared ? 'easy, but coupled' : 'sagas + outbox, eventual', s: clamp(cons) },
        { k: 'Team autonomy', v: s.style === 'layered' && T > 2 ? 'every feature crosses layer teams' : auto >= 0.7 ? 'teams own a slice end to end' : 'frequent cross-team handoffs', s: clamp(auto) },
        { k: 'Cost (infra + people)', v: mono ? 'lowest' : s.style === 'faas' ? (async ? 'pay per use; great when spiky' : 'per-call + state transitions add up') : T < 5 ? 'platform cost on a small team' : 'platform cost shared by ' + T + ' teams', s: clamp(cost) }
      ];

      const notes = [];
      if (dist && shared) notes.push('<b>Problem:</b> with shared tables, one column change can break every service that reads that table. That is the definition of a <b>distributed monolith</b>.');
      if (dist && T <= 3) notes.push('With ' + T + ' team' + (T > 1 ? 's' : '') + ' you pay for ' + units + ' pipelines and dashboards and gain little independence. Martin Fowler\'s <b>MonolithFirst</b> advice applies: start with one application.');
      if (s.style === 'layered' && T > 2) notes.push('Layers are split by <i>technology</i>, so "add loyalty points" touches the UI, service and data layers and every team that owns them. Slice by <b>business capability</b> instead.');
      if (s.style === 'hexmono') notes.push('Ports keep the business code free of framework code. <b>Spring Modulith</b> or ArchUnit fails the build when a module reaches past another module\'s public interface. To extract a module later, replace its adapter with one that calls a remote service.');
      if (s.style === 'hexmono' && T > 12) notes.push('Shopify runs a very large modular monolith, but it invested heavily in boundary tooling (Packwerk). Above this size, pick 1–2 modules with a real scaling or cadence need and extract them.');
      if (s.style === 'faas' && !async) notes.push('Chains of functions orchestrated per item are billed per invocation and per state transition. Prime Video moved such a pipeline into one process and reported a cost cut of over 90 %.');
      if (s.style === 'micro' && !async && !shared) notes.push(hops + ' calls in a row that each work 99.9 % of the time → about ' + (compA * 100).toFixed(2) + ' % of requests succeed before retries. Add timeouts and circuit breakers, and use events for steps the shopper need not wait for, like loyalty.');
      if (async && !mono && !shared) notes.push('Use the <b>outbox pattern</b>: save the event in the same database transaction as the change, so it is published only if the change is saved. Consumers must be idempotent: receiving the same event twice must do no harm.');
      if (mono && async) notes.push('Events inside one application (e.g. <code>@ApplicationModuleListener</code>) separate the modules without needing a broker. The publication log lets a failed listener be retried.');
      if (mono && shared && s.style === 'hexmono') notes.push('Shared tables between modules defeat the boundaries. Give each module its own schema, even in one database.');

      let verdict;
      if (dist && shared) verdict = '❌ <b>Bad for everyone: this is a distributed monolith.</b> You pay for network calls and many pipelines, but the shared tables still force all parts to be released together. <b>To fix it:</b> set data to "Owned per module / service", or go back to "Hexagonal modular monolith".';
      else if (dist && T <= 3) verdict = '⚠ <b>Bad fit for ' + T + ' team' + (T > 1 ? 's' : '') + ': too much machinery.</b> You run ' + units + ' deploy units and gain little independence, because there are few teams to make independent. <b>To fix it:</b> choose "Hexagonal modular monolith" and extract a service only when you have evidence.';
      else if (s.style === 'layered' && T > 4) verdict = '⚠ <b>Bad for ' + T + ' teams.</b> Layers split the code by technology, so every feature crosses all layers and becomes a project between teams. <b>To fix it:</b> choose "Hexagonal modular monolith", which splits by business area.';
      else if (s.style === 'layered') verdict = '👍 <b>Good for a small team and a simple product.</b> Easy to understand and cheap to run. Watch for layers that only pass calls through, and keep business rules free of framework code. It stops working well beyond about 4 teams.';
      else if (s.style === 'hexmono' && T <= 12) verdict = '✅ <b>Good default for most products and up to about 12 teams.</b> One deploy unit, real boundaries, cheap to run, and easy to split later because the walls already exist. The cost: all teams share one release.';
      else if (s.style === 'hexmono') verdict = '👍 <b>Still acceptable at ' + T + ' teams, with strong tooling.</b> Coordinating one shared release gets harder as teams are added. <b>To improve it:</b> extract the one or two modules with the strongest need for their own scaling or release rhythm.';
      else if (s.style === 'faas' && !async) verdict = '⚠ <b>Bad for a path the user waits for.</b> Functions calling functions one after another add slow starts, a charge per call and many points of failure. <b>To fix it:</b> set "How the parts talk" to "Async events", and keep serverless for bursty, event-like work.';
      else if (s.style === 'faas') verdict = '👍 <b>Good for work that comes in bursts and reacts to events</b> (uploads, notifications, scheduled jobs). You pay only when it runs. <b>Wrong for steady, high load:</b> check the bill again if traffic becomes constant.';
      else if (s.style === 'micro' && !async) verdict = '👍 <b>Acceptable for ' + T + ' teams that need independent releases</b>, if every call that waits has a timeout, a circuit breaker and a time budget. The chain of calls is the weak point. <b>To improve it:</b> move steps the user need not wait for to "Async events".';
      else verdict = '✅ <b>Good for ' + T + ' teams that must work independently.</b> Each part owns its data, parts are connected by events, and each team releases on its own. The cost: data is briefly out of date, so invest in tracing, clear contracts and a list of all events.';

      const chkLabel = {
        layered: { label: 'Service layer', sub: 'CheckoutService' },
        hexmono: { label: 'checkout module', sub: 'ports + adapters' },
        micro: { label: 'checkout-svc', sub: 'own pod + DB' },
        faas: { label: 'checkout λ', sub: 'function + workflow' },
        event: { label: 'checkout-svc', sub: 'emits OrderPlaced' }
      }[s.style];
      const labels = {
        chk: chkLabel,
        gw: mono ? { label: 'Controllers', sub: 'driving adapter' } : s.style === 'faas' ? { label: 'API Gateway', sub: 'routes → functions' } : { label: 'API gateway', sub: 'auth · routing' },
        db: shared ? { label: 'Shared DB', sub: 'one schema, all tables' } : mono ? { label: 'One Postgres', sub: 'schema per module' } : { label: 'DB per service', sub: 'owned data' },
        bus: mono ? { label: 'App events', sub: 'publication log' } : { label: 'Event broker', sub: 'Kafka or a cloud queue' },
        loy: s.style === 'faas' ? { label: 'award-points λ', sub: 'per event' } : mono ? { label: 'loyalty module', sub: 'points ledger' } : { label: 'loyalty-svc', sub: 'points ledger' }
      };
      const flow = async
        ? ['user>gw', 'gw>chk', ['chk>inv', 'chk>pay'], 'chk>ord', 'ord>bus', ['bus>loy', 'bus>ship']]
        : ['user>gw', 'gw>chk', ['chk>inv', 'chk>pay', 'chk>loy'], 'chk>ord'];
      return {
        metrics, verdict, notes, labels, flow,
        hide: async ? [] : ['bus', 'ship'],
        err: dist && shared ? ['db'] : [],
        warn: (s.style === 'faas' && !async) || (s.style === 'micro' && !async) ? ['chk'] : [],
        ok: mono && !shared ? ['db'] : [],
        badges: {
          chk: [hops + ' net hop' + (hops === 1 ? '' : 's'), hops >= 4 ? 'warn' : hops === 0 ? 'ok' : 'info'],
          ci: [units + ' deploy unit' + (units > 1 ? 's' : ''), dist && shared ? 'err' : 'info'],
          db: dist && shared ? ['lockstep', 'err'] : ['owned', 'ok']
        }
      };
    }
  },

  widget: {
    title: 'One feature, five styles: "add loyalty points to checkout"',
    caption: 'One small feature, "add loyalty points to checkout", built in five different styles. Each large box is a <b>deploy unit</b> (something released as a whole); the small boxes inside are parts of the code, with a coloured stripe for the team that owns them. Try this order: pick <b>Modular monolith</b> and press <b>Ship the change</b>. Watch the change spread: green parts are new, amber parts had to be changed. Then read the result line: how many parts changed, how many things must be released, how many <b>new network calls the shopper waits for</b>, and how many times the work passed from one team to another (handoffs). Lower is better for all four. Repeat for the other styles and compare them in the table. Last, switch <b>All parts share one database</b> on and ship Microservices again: the services must now be released together, which is the distributed monolith. The log says for each run whether the result is good or a problem, and for what kind of team.'
  },

  realWorld: {
    intro: 'The industry swung from monoliths to microservices and partly back. The lesson from the companies that published is not "monolith good" or "microservices good". It is: <b>match the style to the need, and enforce boundaries either way</b>.',
    timeline: [
      { when: '2005', who: 'Alistair Cockburn', title: 'Hexagonal architecture (ports & adapters)', text: 'Cockburn describes putting the application inside a boundary that talks to the world only through <b>ports</b>, with <b>adapters</b> for UI, tests, databases and other systems, so the app can be driven by users, programs or tests alike. He later preferred the name "Ports & Adapters"; the hexagon is just a drawing with room for many ports.', src: 0 },
      { when: '2014', who: 'James Lewis & Martin Fowler', title: '"Microservices" article', text: 'Defines the style as a suite of small services, each <b>running in its own process</b>, built around <b>business capabilities</b> and <b>independently deployable</b> by automated machinery, with decentralised data management.', src: 1 },
      { when: '2015', who: 'Martin Fowler', title: 'MonolithFirst', text: 'Observes that successful microservice stories usually started from a monolith that grew too big, and that teams starting with microservices often struggled. Boundaries are hard to get right before you know the domain.', src: 2 },
      { when: '2018', who: 'Segment', title: '"Goodbye Microservices"', text: 'Segment had split each destination integration into its own service and queue. With 100+ services, shared-library versions drifted and operational load grew. They <b>merged the destinations back into one service</b> and report faster shared-library improvements, while accepting that one bad destination can now affect the rest.', src: 3 },
      { when: '2019', who: 'Shopify', title: 'Deconstructing the Monolith', text: 'Rather than microservices, Shopify chose a <b>modular monolith</b>: keep one codebase, but define and enforce boundaries between components. The post describes a Rails monolith of over 2.8 million lines of Ruby with more than a thousand contributors over a decade.', src: 4 },
      { when: '2020', who: 'Shopify', title: 'Packwerk open-sourced', text: 'A static checker that groups files into packages and flags <b>dependency and privacy violations</b>, so module boundaries are enforced in CI instead of by convention. Shopify\'s 2024 retrospective admits the tool alone does not create good boundaries.', src: 5 },
      { when: '2020', who: 'Uber', title: 'Domain-Oriented Microservice Architecture (DOMA)', text: 'With about <b>2,200 critical microservices</b>, Uber found that debugging could mean working through ~50 services across 12 teams. DOMA groups services into <b>domains</b> behind a single <b>gateway</b>, arranges domains in <b>layers</b> that limit dependencies, and adds <b>extension points</b>.', src: 7 },
      { when: '2023', who: 'Amazon Prime Video', title: 'Serverless pipeline → one process', text: 'The video-quality monitoring tool used Step Functions and Lambda, passing frames through S3. State transitions and S3 calls dominated cost, and it hit a scaling limit at about <b>5 % of expected load</b>. Moving all components into a single ECS task <b>cut infrastructure cost by over 90 %</b>. Commentators noted it was one workload, not a verdict on microservices in general.', src: 8 },
      { when: '2023', who: 'Spring', title: 'Spring Modulith 1.0 GA', text: 'Spring Modulith becomes a supported Spring project: application modules are top-level packages, <code>ApplicationModules.verify()</code> rejects cycles and access to module internals, and an event publication registry makes in-process events reliable.', src: 10 }
    ],
    lessons: [
      '<b>Boundaries first, distribution second.</b> Shopify and Spring Modulith enforce module boundaries inside one deployable; extraction is then a small step.',
      'A distributed design must <b>pay for its network</b>: Segment and Prime Video went back when it did not.',
      'At very large scale, microservices need <b>structure above the service</b>: Uber\'s domains, gateways and layers.',
      'Write the decision as an ADR with <b>revisit triggers</b>; the right style changes as teams and load change.'
    ],
    sources: [
      { title: 'Hexagonal Architecture', url: 'https://alistaircockburn.com/Articles/Hexagonal-Architecture', pub: 'Alistair Cockburn, 2005' },
      { title: 'Microservices: a definition of this new architectural term', url: 'https://www.martinfowler.com/articles/microservices.html', pub: 'James Lewis & Martin Fowler, 2014' },
      { title: 'MonolithFirst', url: 'https://www.martinfowler.com/bliki/MonolithFirst.html', pub: 'Martin Fowler, 2015' },
      { title: 'Goodbye Microservices: From 100s of problem children to 1 superstar', url: 'https://segment.com/blog/goodbye-microservices', pub: 'Segment Engineering, 2018' },
      { title: 'Deconstructing the Monolith: Designing Software that Maximizes Developer Productivity', url: 'https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity', pub: 'Shopify Engineering, 2019' },
      { title: 'Enforcing Modularity in Rails Apps with Packwerk', url: 'https://shopify.engineering/enforcing-modularity-rails-apps-packwerk', pub: 'Shopify Engineering, 2020' },
      { title: 'A Packwerk Retrospective', url: 'https://shopify.engineering/a-packwerk-retrospective', pub: 'Shopify Engineering, 2024' },
      { title: 'Introducing Domain-Oriented Microservice Architecture', url: 'https://www.uber.com/blog/microservice-architecture/', pub: 'Uber Engineering, 2020' },
      { title: 'Prime Video Switched from Serverless to EC2 and ECS to Save Costs', url: 'https://infoq.com/news/2023/05/prime-ec2-ecs-saves-costs', pub: 'InfoQ, 2023 (on the Prime Video Tech post)' },
      { title: 'Verifying Application Module Structure', url: 'https://docs.spring.io/spring-modulith/reference/verification.html', pub: 'Spring Modulith reference docs' },
      { title: 'Spring Modulith 1.0 GA released', url: 'https://spring.io/blog/2023/08/21/spring-modulith-1-0-ga-released', pub: 'spring.io, 2023' }
    ]
  },

  tradeoffs: {
    headers: ['Style', 'Optimises for', 'Costs you', 'Pick when…'],
    rows: [
      ['<b>Layered / n-tier</b>', 'Familiar. Keeps screens, logic and data apart. Easy to start.', 'Each change touches every layer. Some layers only pass calls through. Business rules leak into database-mapping (ORM) and web code.', 'Small team, mostly create-read-update-delete (CRUD) screens, short-lived app'],
      ['<b>Hexagonal · clean · onion</b>', 'Business logic you can test without a framework. Swap databases, screens or message brokers by writing a new adapter.', 'More interfaces and mapping code. Too much for a thin CRUD app.', 'The business logic is the valuable part and must outlive today\'s frameworks'],
      ['<b>Modular monolith</b>', 'One deploy, fast in-process calls, all-or-nothing (ACID) database transactions, cheap to run. Clear seams for splitting later.', 'All modules release together and one bad release hits everything. Scales only as a whole. Needs tooling to guard module boundaries.', 'The default for new products, and for most companies up to many teams'],
      ['<b>Microservices</b> (and service-oriented architecture, SOA, before them)', 'Each capability deploys and scales on its own. Teams work independently. One failure stays contained.', 'Network delay and network failures. Data is only eventually consistent. Platform and on-call costs grow.', 'Many teams, parts with very different load or release speed, a mature build-and-run (DevOps) practice'],
      ['<b>Serverless / functions as a service (FaaS)</b>', 'No servers to manage. Scales to zero, you pay per use, and events are fast to wire up.', 'Slow first calls (cold starts). You pay per call and per step. Platform limits. Harder to test locally.', 'Spiky, event-shaped or glue work; low steady load'],
      ['<b>Event-driven</b> (also space-based)', 'Loose coupling: add new consumers freely. Absorbs spikes. Scales easily.', 'Data is only eventually consistent. Flows are hard to follow. Replay and ordering problems.', 'Many reactions to the same fact; integration between business areas']
    ]
  },
  failures: [
    { f: 'Distributed monolith', detect: 'Services must release together. Most pull requests (PRs) touch several repositories. Every service pins a shared schema or shared domain library.', fix: 'Give each service its own data and connect them with events. Version the contracts. Or merge the services back into one modular deployable.' },
    { f: 'Big ball of mud', detect: 'The dependency graph has cycles. Module-check failures (Spring Modulith, Packwerk) keep rising. Nobody can name an owner.', fix: 'Cut modules by business capability. Make each module\'s public API package explicit. Fail the build on new violations, then remove the old ones over time.' },
    { f: 'Cascading failure on synchronous call chains', detect: 'Traces show one request fanning out deep. The 99th percentile (p99) latency follows the slowest dependency. Thread pools run out during incidents.', fix: 'Set timeouts below the latency budget. Add circuit breakers and bulkheads. Move non-critical steps (loyalty, emails) to asynchronous events.' },
    { f: 'Serverless cost cliff', detect: 'Cost per request rises as volume grows. State-transition and storage-request lines dominate the bill.', fix: 'Batch the work. Keep busy paths in a long-running container. Use functions as a service (FaaS) only for spiky edges (the Prime Video move).' },
    { f: 'Event spaghetti', detect: 'Nobody can say what happens after OrderPlaced. Consumers trigger each other in loops. The dead-letter queue (DLQ), where failed messages land, grows silently.', fix: 'Keep an event catalogue with an owner per event. Put trace IDs on events. Run critical multi-step flows as an explicit saga.' },
    { f: 'Leaky hexagon', detect: 'Domain classes import Jakarta Persistence (JPA), Spring Web or broker types. Tests need a Spring context just to run business logic.', fix: 'Add an ArchUnit rule "domain depends on nothing outside". Map data at the adapter. Wire domain services with plain @Bean methods.' },
    { f: 'Nano-services', detect: 'Each service has one endpoint. Most requests touch five services or more. Each team owns a dozen services.', fix: 'Merge services by bounded context (one area of the business with its own model). Aim for one deploy unit per team or capability, not per entity.' }
  ],

  interview: [
    { q: 'What is an architectural style, and how do you choose one?', a: '<p>A style is a reusable shape for the whole system: how it is split, what runs together, and how parts communicate. Each has known <b>strengths and costs</b>.</p><p>To choose: list the <b>quality attributes</b> that matter (deployability, scalability, latency, availability, team autonomy, operability, cost), rank them with the business, and add constraints (team size and skills, existing platform, compliance). Then pick the simplest style that meets the top attributes and write it down as an architecture decision record (ADR) with <b>revisit triggers</b>: the signals that would make you look again.</p>', fu: 'What would make you revisit the decision in a year?', lvl: 'core' },
    { q: 'Layered vs hexagonal vs clean/onion: what is the difference?', a: '<p><b>Layered</b> stacks UI → service → data; dependencies point down, so the business logic (the domain) often ends up depending on the database code.</p><p><b>Hexagonal</b> (Cockburn, 2005) puts the application in the centre and talks to everything outside through <b>ports</b> (interfaces) and <b>adapters</b> (implementations). Driving adapters (HTTP controllers, tests) call in. Driven adapters (the database, the payment service provider) are called by the application. Dependencies point <b>inward</b>.</p><p><b>Onion</b> (Palermo) and <b>Clean</b> (Martin) are the same dependency rule drawn as rings: entities, use cases, interface adapters, frameworks. The practical test is the same for all three: can you run the business logic without Spring or a database?</p>', lvl: 'core' },
    { q: 'When does a modular monolith beat microservices?', a: '<ul><li>Few teams (rule of thumb: under ~10) and one release cadence is acceptable.</li><li>The domain is still being discovered, so boundaries will move. Moving a module boundary is a refactor; moving a service boundary is a migration.</li><li>Workflows need strong consistency across capabilities: one local transaction instead of a saga (a chain of steps with undo actions).</li><li>The latency budget is tight: method calls instead of network hops.</li><li>Operations capacity is limited: one build pipeline, one runtime to monitor.</li></ul><p>It loses when parts need very different scaling, independent release cadence or strict fault isolation.</p>', lvl: 'core' },
    { q: 'What is a distributed monolith and how do you detect it?', a: '<p>Services that are <b>deployed separately but must change together</b>. Usual causes: a shared database schema, a shared domain library, long synchronous call chains, or services cut by technical layer.</p><p>Detect it with numbers: share of deploys that need another service to deploy first; share of pull requests (PRs) that span several repositories; table-level dependencies between services; traces where one request touches many services synchronously.</p>', fu: 'Would you fix it by splitting further or by merging?', lvl: 'core' },
    { q: 'A request calls five services in sequence, each 99.9 % available. What is the availability, and how do you improve it?', a: '<p>If all five are needed, availability multiplies: 0.999<sup>5</sup> ≈ <b>99.5 %</b>, about 3.6 hours of failure a month instead of ~43 minutes.</p><p>Improve it by:</p><ul><li>removing hops (merge services, or add one API that aggregates the others);</li><li>making non-critical calls <b>asynchronous</b> (async), so the request does not wait for them;</li><li>caching, or degrading gracefully (show "points pending");</li><li>retries with backoff and timeouts, but only where the call is idempotent (safe to repeat);</li><li>redundancy for each dependency.</li></ul>', lvl: 'core' },
    { q: 'Each microservice owns its data. How do you place an order that touches stock, payment and orders without two-phase commit?', a: '<p>Use a <b>saga</b>: a sequence of local transactions, each publishing an event or replying to an orchestrator, with a <b>compensating action</b> for each step (release stock, refund payment).</p><p>Publish events with the <b>transactional outbox</b>: write the event to a table in the same database transaction as the state change, so both happen or neither does. Make consumers idempotent (safe to receive the same event twice), and expose intermediate states ("pending") to users. Orchestration (Temporal, Camunda, a state machine) is easier to follow for critical flows; choreography suits loose reactions.</p>', lvl: 'deep' },
    { q: 'When is serverless the right style, and when is it not?', a: '<p>Good fit: spiky or unpredictable load, event-shaped work (uploads, webhooks, queues), glue code, low steady traffic where scale to zero saves money.</p><p>Poor fit: steady high throughput, chatty pipelines passing data between functions through storage, long-running or latency-critical paths sensitive to cold starts. Prime Video\'s monitoring tool is the known example: Step Functions state transitions and Amazon S3 (Simple Storage Service) calls for every video frame dominated the cost. Moving the work into one Amazon ECS (Elastic Container Service) task cut infrastructure cost by over 90 % (2023).</p>', lvl: 'deep' },
    { q: 'Where do SOA, microkernel and space-based architectures fit?', a: '<p><b>Service-oriented architecture (SOA)</b>: services for enterprise integration, often connected through a central enterprise service bus (ESB) with shared schemas and "smart pipes" that hold routing and transformation logic. Microservices keep the service idea but use "smart endpoints, dumb pipes" and decentralised data.</p><p><b>Microkernel / plugin</b>: a small core plus plugins with a defined contract (integrated development environments (IDEs) such as IntelliJ, browsers, Jenkins, rules engines). Great for product lines and extensibility.</p><p><b>Space-based</b>: processing units keep data in replicated in-memory grids and write to the database later in the background (write-behind). The database is no longer on the busy request path. Fits extreme, spiky concurrency (ticketing, auctions) at the cost of complexity and eventual persistence.</p>', lvl: 'core' },
    { q: 'How would you enforce module boundaries in a Spring Boot monolith?', a: '<ul><li><b>Spring Modulith</b>: top-level packages under the main class are modules; only their base package (or declared named interfaces) is public. <code>ApplicationModules.of(App.class).verify()</code> in a test fails on cycles and on access to internals; <code>@ApplicationModule(allowedDependencies = …)</code> narrows it further.</li><li><b>ArchUnit</b> rules for layers and "domain must not depend on Spring or Jakarta Persistence (JPA)".</li><li>Optionally, Gradle or Maven modules, or the Java Platform Module System (JPMS), for walls the compiler enforces.</li><li>Each module owns its own tables (schema per module) and integrates by events where possible.</li></ul>', lvl: 'core' },
    { q: 'How do you decide to extract a module from a modular monolith into a service?', a: '<p>Extract on <b>evidence</b>, one module at a time: a different scaling curve, a release cadence blocked by the shared train, a separate team that is slowed by coordination, a need for failure isolation, or a different runtime (a graphics processing unit (GPU), another language).</p><p>Pre-conditions: its data is already separate, callers use only its API or events, and you have tracing, contract tests and a pipeline ready. Then swap the in-process adapter for a remote client behind the same port, and run both in parallel before cutting over (<a href="strangler-fig.html">strangler fig</a>).</p>', lvl: 'deep' },
    { q: 'How does Conway\'s law affect style choice?', a: '<p>Systems mirror the communication structure of the organisation that builds them. If teams are split by technology (front end, back end, database administrators (DBAs)), you get a layered system and every feature becomes a cross-team project.</p><p>Use the <b>inverse Conway manoeuvre</b>: shape teams around business capabilities, then give each a module or service it owns end to end. Microservices without matching team ownership tend to become a distributed monolith.</p>', lvl: 'deep' },
    { q: 'Your team wants to rewrite the monolith as 30 microservices. How do you respond? (answer in the Situation, Task, Action, Result (STAR) format)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation:</b> 4 teams, one Spring Boot monolith, slow releases, and a proposal for 30 services.</p><p><b>Task:</b> fix the delivery problem without buying a platform problem.</p><p><b>Action:</b> measured where time went (most delay was merge conflicts and a flaky shared test suite, not deployment); ran an architecture decision record (ADR) session that ranked quality attributes; introduced Spring Modulith modules, checked in continuous integration (CI), with one database schema per module; agreed revisit triggers; extracted one module (search) that truly needed separate scaling.</p><p><b>Result:</b> lead time dropped, one service in production with its own service level objective (SLO, a reliability target), and the team kept the option to extract more on evidence.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Hexagonal port & adapter (Java 21, Spring Boot 3)', lang: 'java',
      code: `// --- loyalty/domain: plain Java, no Spring or JPA imports ---
package shop.loyalty.domain;

public record Points(long value) {
  public Points { if (value < 0) throw new IllegalArgumentException("negative points"); }
  static Points forOrder(Money total) { return new Points(total.cents() / 100); }
}

public interface AwardPoints {                 // driving port: what callers may ask
  Points award(CustomerId customer, Money orderTotal);
}

public interface PointsLedger {                // driven port: what the domain needs
  void credit(CustomerId customer, Points points);
}

public final class AwardPointsService implements AwardPoints {
  private final PointsLedger ledger;
  public AwardPointsService(PointsLedger ledger) { this.ledger = ledger; }
  @Override public Points award(CustomerId c, Money total) {
    Points p = Points.forOrder(total);
    ledger.credit(c, p);
    return p;
  }
}

// --- loyalty/adapter/jdbc: the framework lives outside the hexagon ---
@Repository
class JdbcPointsLedger implements PointsLedger {
  private final JdbcClient jdbc;               // Spring Framework 6.1+ / Boot 3.2+
  JdbcPointsLedger(JdbcClient jdbc) { this.jdbc = jdbc; }
  @Override public void credit(CustomerId c, Points p) {
    jdbc.sql("INSERT INTO loyalty.ledger (customer_id, points) VALUES (:c, :p)")
        .param("c", c.value()).param("p", p.value())
        .update();
  }
}

@Configuration
class LoyaltyWiring {                          // domain stays annotation-free
  @Bean AwardPoints awardPoints(PointsLedger ledger) { return new AwardPointsService(ledger); }
}`,
      note: 'Each top-level type goes in its own file; they are shown together here. In unit tests, pass an in-memory <code>PointsLedger</code> to <code>AwardPointsService</code>: no Spring context, no database. Extracting loyalty later means writing a new adapter (an HTTP client) for the same port.'
    },
    {
      title: 'Spring Modulith: events between modules + boundary test', lang: 'java',
      code: `// build.gradle (Boot 3.5): use spring-modulith-bom 1.4.x (2.x pairs with Boot 4)
//   implementation 'org.springframework.modulith:spring-modulith-starter-core'
//   implementation 'org.springframework.modulith:spring-modulith-starter-jpa' // publication log
//   testImplementation 'org.springframework.modulith:spring-modulith-starter-test'

// shop/loyalty/package-info.java : loyalty may only depend on the orders module
@org.springframework.modulith.ApplicationModule(allowedDependencies = "orders")
package shop.loyalty;

// shop/orders/OrderService.java : publishes a fact, does not call loyalty
@Service
public class OrderService {
  private final ApplicationEventPublisher events;
  OrderService(ApplicationEventPublisher events) { this.events = events; }

  @Transactional
  public void place(Order order) {
    // ... persist the order ...
    events.publishEvent(new OrderPlaced(order.id(), order.customerId(), order.total()));
  }
}

// shop/loyalty/LoyaltyListener.java : async, after commit, in its own transaction
@Component
class LoyaltyListener {
  private final AwardPoints awardPoints;
  LoyaltyListener(AwardPoints awardPoints) { this.awardPoints = awardPoints; }

  @ApplicationModuleListener
  void on(OrderPlaced event) { awardPoints.award(event.customerId(), event.total()); }
}

// src/test/java/shop/ModularityTests.java
class ModularityTests {
  ApplicationModules modules = ApplicationModules.of(ShopApplication.class);

  @Test void verifiesModuleBoundaries() { modules.verify(); }   // cycles, internals, allowed deps
  @Test void writesDiagrams() { new Documenter(modules).writeDocumentation(); }
}`,
      note: '<code>@ApplicationModuleListener</code> combines <code>@Async</code>, <code>@Transactional(REQUIRES_NEW)</code> and <code>@TransactionalEventListener</code>. With a registry starter (JPA/JDBC) each publication is stored with the order and marked complete when the listener succeeds, so failures can be resubmitted. <code>OrderPlaced</code> must live in the orders module\'s base package to be visible to loyalty.'
    },
    {
      title: 'ArchUnit: layered rule + framework-free domain', lang: 'java',
      code: `// testImplementation 'com.tngtech.archunit:archunit-junit5:1.3.0'
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

@AnalyzeClasses(packages = "shop", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureRules {

  @ArchTest
  static final ArchRule layers = layeredArchitecture().consideringAllDependencies()
      .layer("Web").definedBy("..web..")
      .layer("Application").definedBy("..application..")
      .layer("Domain").definedBy("..domain..")
      .layer("Persistence").definedBy("..persistence..")
      .whereLayer("Web").mayNotBeAccessedByAnyLayer()
      .whereLayer("Application").mayOnlyBeAccessedByLayers("Web")
      .whereLayer("Persistence").mayOnlyBeAccessedByLayers("Application");

  @ArchTest
  static final ArchRule domainIsFrameworkFree = noClasses()
      .that().resideInAPackage("..domain..")
      .should().dependOnClassesThat()
      .resideInAnyPackage("org.springframework..", "jakarta.persistence..", "com.fasterxml..");
}`,
      note: 'These are <b>fitness functions</b>: the architecture is checked on every build. ArchUnit also has <code>onionArchitecture()</code> for hexagonal/onion layouts. Spring Modulith uses ArchUnit internally for its own verification.'
    }
  ],

  related: ['quality-attributes', 'ddd', 'strangler-fig', 'conways-law', 'design-principles', 'sd:api-gateway', 'sd:message-queue']
});
