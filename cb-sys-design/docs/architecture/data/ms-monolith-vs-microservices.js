(function () {
  // One shared pipeline vs many: queueing and batching in a monolith, a fixed running cost per service in microservices.
  const m = (v) => {
    const perDay = v.eng * v.chg / 5;                       // changes per working day
    const slots = Math.max(1, Math.floor(480 / v.pipe));    // serial pipeline runs in an 8 h day
    const batch = Math.max(1, Math.ceil(perDay / slots));   // changes that must share one run
    const pBad = 1 - Math.pow(1 - v.fail / 100, batch);
    const taxFte = v.svc * v.ops / 160;
    return { perDay, slots, batch, pBad, taxFte, taxPct: taxFte / v.eng };
  };
  const r1 = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : (Math.round(x * 10) / 10).toString());

  SD.register({
    slug: 'ms-monolith-vs-microservices',
    domain: 10,
    title: 'Monolith, Modular Monolith or Microservices',
    examples: 'Shopify, Amazon Prime Video, Segment',
    tagline: 'Three ways to ship the same system: <b>one deployable</b>, <b>one deployable with enforced module walls</b>, or <b>many deployables</b>. The choice is about teams, release contention and operating cost, far more than about technology.',
    tldr: {
      problem: 'Teams adopt <b>microservices</b> (many small programs that are released separately and talk over the network) to move faster, and end up slower: every call can fail, every feature spans several databases, and there are more build pipelines than people. Other teams stay in one tangled codebase until nobody can release without breaking someone else.',
      idea: 'Treat it as a scale with three points and move along it only when a <b>named pain</b> justifies the cost. A <b>monolith</b> is the whole system built and released as one program. A <b>modular monolith</b> is still one program, but split inside into modules whose borders the build checks. <b>Microservices</b> are separately released programs, each with its own data. Default to the <b>modular monolith</b>. <b>Extract a service</b> (move one module out into its own program) when that module needs its own owning team, its own scaling, its own release pace or to be isolated because it is risky.',
      insight: 'Microservices trade <b>complexity in the code for complexity in operations</b> (running, watching and releasing many programs). They pay off when the real bottleneck is many teams waiting for one shared release. If you cannot deploy one service without the others, you have a <b>distributed monolith</b>: the costs of both styles and the benefits of neither. In an interview, name the pain first, then the shape.',
      numbers: [
        { v: '3 prerequisites', l: 'Martin Fowler (2014): before microservices you need rapid provisioning (new servers in hours), basic monitoring, and rapid application deployment' },
        { v: '1 − 0.97¹⁰ ≈ 26 %', l: 'chance that a batch of 10 changes holds at least one bad change, if each change is bad 3 % of the time (arithmetic)' },
        { v: '> 90 %', l: 'infrastructure cost cut when Prime Video merged one pipeline of separate services into a single process (2023)' }
      ]
    },

    intro: {
      what: 'To put software in front of users you <b>deploy</b> it: you build the code into a package and start that package on servers. A <b>deployable</b> is one such package, built, versioned and released as a whole. The question on this page is how many deployables your system should be.<br><br>A <b>monolith</b> is the whole system as <b>one deployable</b>. All the code runs in one process and usually uses one database. It is simple: one thing to build, test, release and watch. A call from one part to another is a plain method call, and one database transaction can cover a whole feature.<br><br>The trouble comes with growth. If nothing stops any piece of code from calling any other piece, the parts grow together into a tangle (a "big ball of mud"). And every team has to ship through the same single release, so teams wait for each other.<br><br>A <b>modular monolith</b> fixes the tangle and keeps the simplicity. It is still one deployable, but the code is divided into <b>modules</b> (for example checkout, catalog, inventory). Each module has a small public interface and private internals, and each owns its own tables. A check in the build fails when one module reaches into another, so the walls are enforced by a tool and not only by good intentions.<br><br><b>Microservices</b> go one step further: each module becomes its own deployable, called a service, with its own database, and the services talk over the network. Now each team can release on its own schedule, and one service can crash or be scaled without the others. But you start paying a price. A network call can be slow or fail where a method call could not. One transaction becomes several. And every service needs its own build pipeline, monitoring and on-call rota. Martin Fowler calls this extra cost the <b>microservice premium</b>.<br><br>The main idea: these are three points on one scale, and <b>splitting is a cost you pay to remove a specific pain</b>. The pain that microservices remove is mostly an organisational one: many teams blocked on one release. If you do not have that pain, you pay the premium and get nothing back.',
      analogy: {
        icon: '🍳',
        title: 'One kitchen, a kitchen with stations, or a food court',
        text: 'A small restaurant has one kitchen where everyone shares the stove. A bigger one keeps one kitchen but sets up <b>stations</b> (grill, pastry, salads) with their own tools and a pass between them. A food court has <b>separate kitchens</b>, each with its own staff, suppliers and opening hours. Separate kitchens can change their menu without asking, but a meal that needs three of them takes runners, tickets and waiting. The analogy leaves out one thing: separate services also need separate data.'
      },
      problem: 'A start-up of six engineers copies the architecture of a company with two thousand. They now run <b>fourteen services</b>, a message broker (a server that passes messages between services) and a tracing system (a tool that follows one request across services).<br><br>Product asks for a small change: add one field to an order. The field is read by four services, so the change needs <b>four pull requests</b> (PRs) in four repositories, released in the right order. A pull request is one proposed code change sent for review. In one program it would have been one pull request and one release.<br><br>The split was meant to stop teams blocking each other. But there is only one team, so there was nothing to unblock. They pay the whole price of fourteen services, in pipelines, versions and network failures, and get no benefit. The question this page answers is <b>how far should you split, and what tells you it is time to split further?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Split everything from day one',
          text: 'The team draws a box for every noun and makes each a service with its own repository and database. It feels modern, and each service is small and easy to read. <b>This works until the first feature that needs two of the boxes</b>, which is almost every feature.',
          scene: {
            nodes: [
              { id: 't', label: 'One team', sub: '6 engineers', kind: 'team', at: [210, 0] },
              { id: 'a', label: 'Orders svc', sub: 'own repo + DB', kind: 'service', at: [70, 110] },
              { id: 'b', label: 'Users svc', sub: 'own repo + DB', kind: 'service', at: [210, 110] },
              { id: 'c', label: 'Catalog svc', sub: 'own repo + DB', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 't', to: 'a' }, { from: 't', to: 'b' }, { from: 't', to: 'c' }, { from: 'a', to: 'b', bidi: true }, { from: 'b', to: 'c', bidi: true }],
            flow: [['t>a', 't>b', 't>c']],
            badges: { t: ['14 services', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'The costs arrive before the benefits',
          text: 'The boundaries were guesses, so features cross them. A method call became a network call that can time out. One transaction became several. The six engineers spend their week on pipelines, versions and tracing instead of the product. <b>This is the problem:</b> they pay the full cost of many services, and with only one team there was no waiting between teams for the split to remove.',
          scene: {
            nodes: [
              { id: 't', label: 'One team', sub: 'busy with plumbing', kind: 'team', at: [210, 0] },
              { id: 'a', label: 'Orders svc', sub: 'waits on Users', kind: 'service', at: [70, 110] },
              { id: 'b', label: 'Users svc', sub: 'timeout', kind: 'service', at: [210, 110] },
              { id: 'c', label: 'Catalog svc', sub: 'old contract', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 't', to: 'a' }, { from: 't', to: 'b' }, { from: 't', to: 'c' }, { from: 'a', to: 'b', bidi: true }, { from: 'b', to: 'c', bidi: true }],
            flow: ['a>b', 'b>c', 'c>b', 'b>a'],
            err: ['b'], warn: ['a', 'c', 't'],
            badges: { b: ['network failure', 'err'], t: ['4 PRs per change', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'One deployable, real walls, extract on evidence',
          text: 'Put the code back into <b>one deployable with enforced modules</b> (a modular monolith). Calls are method calls again and one transaction covers a feature. When one module later needs its own team or its own scaling, it is extracted as a service along a wall that already exists. <b>This is the fix because</b> it keeps the clean boundaries and drops the running cost. Choose microservices instead when many teams are blocked on one shared release and you have the tooling to run many services.',
          scene: {
            nodes: [
              { id: 't', label: 'One team', sub: 'ships features', kind: 'team', at: [210, 0] },
              { id: 'a', label: 'orders module', sub: 'public API', kind: 'service', at: [70, 110] },
              { id: 'b', label: 'users module', sub: 'public API', kind: 'service', at: [210, 110] },
              { id: 'c', label: 'Search svc', sub: 'extracted: 50× load', kind: 'service', at: [350, 220] },
              { id: 'd', label: 'One database', sub: 'schema per module', kind: 'store', at: [70, 220] }
            ],
            edges: [{ from: 't', to: 'a' }, { from: 't', to: 'b' }, { from: 'a', to: 'b' }, { from: 'a', to: 'd' }, { from: 'b', to: 'd' }, { from: 'b', to: 'c', dashed: true }],
            flow: ['t>a', 'a>b', ['a>d', 'b>d']],
            ok: ['a', 'b', 'd'],
            badges: { d: ['1 transaction', 'ok'], c: ['split for a reason', 'info'] }
          }
        }
      ],
      usedBy: ['Shopify (modular monolith for its core)', 'Basecamp (the "majestic monolith")', 'Stack Overflow (a monolith at large scale)', 'Netflix (microservices)', 'Uber (microservices grouped into domains)', 'Amazon (services owned by small teams)'],
      whenToUse: [
        '<b>Monolith or modular monolith</b>: one to a few teams, a domain you are still learning, or a need to move fast with little operations staff',
        '<b>Extract a service</b>: a module needs its own team, scaling profile, release pace, runtime or compliance boundary',
        '<b>Mostly microservices</b>: many teams whose main bottleneck is waiting for each other to release, with a platform that makes a new service cheap'
      ],
      whenNot: [
        'Do not pick microservices to fix messy code: the mess moves to the network. Fix the boundaries first (<a href="ms-service-boundaries.html">Service Boundaries</a>)',
        'Do not stay in an unstructured monolith as teams grow: add enforced modules before contention hurts',
        'Do not treat this as a comparison of styles in general: for that see <a href="architectural-styles.html">Architectural Styles</a>'
      ],
      glossary: [
        { term: 'Deploy', def: 'To release a new version of the software to the servers that real users reach (production).' },
        { term: 'Deployable (deployment unit)', def: 'One package that is built, versioned and released as a whole, such as a Java archive (JAR) file, a container image or a binary.' },
        { term: 'Monolith', def: 'A system that is built and deployed as one unit and runs as one process.' },
        { term: 'Modular monolith', def: 'One deployable whose internal modules have explicit public interfaces and private internals, checked by tooling.' },
        { term: 'Microservices', def: 'A system split into small, separately deployed services, each with its own data, that talk over the network.' },
        { term: 'Pipeline (CI/CD)', def: 'The automated steps that build, test and release a change. CI is continuous integration: every change is merged, built and tested automatically. CD stands for continuous delivery: every change that passes can be released automatically.' },
        { term: 'Microservice premium', def: 'Fowler\'s term for the extra cost and risk of running a set of services compared with one application.' },
        { term: 'Distributed monolith', def: 'Services that must be changed or deployed together, usually because they share data or call each other in long chains.' },
        { term: 'Big ball of mud', def: 'A codebase with no enforced structure, where any part may call any other, so every change risks breaking something far away.' },
        { term: 'Independent deployability', def: 'Being able to release one service to production without releasing or re-testing any other.' },
        { term: 'Release contention', def: 'Teams waiting for each other because all their changes must go out through the same release.' },
        { term: 'Merge queue', def: 'A system that tests changes in order before they reach the main branch, so the main branch always builds.' },
        { term: 'ACID transaction', def: 'A group of database changes that either all happen or none happen. ACID stands for atomicity, consistency, isolation, durability.' },
        { term: 'Saga', def: 'A way to do one business action across several databases: a chain of local transactions, each with an "undo" step (a compensating action) to run if a later one fails.' },
        { term: 'Eventual consistency', def: 'Different services may disagree for a short time after a change, and agree again once all messages have been processed.' },
        { term: 'Partial failure', def: 'One part of a distributed system fails or slows down while the rest keeps running; it cannot happen with an in-process call.' },
        { term: 'Distributed tracing', def: 'Recording the path and timing of one request across all the services it touches, so you can see where it was slow or failed.' },
        { term: 'Fitness function', def: 'An automated check that an architecture rule still holds, such as "no module imports another module\'s internals".' }
      ]
    },

    requirements: {
      functional: [
        '<b>Boundaries before distribution</b>: get the module cut right while moving code is cheap',
        '<b>Name the pain</b> a split will remove, and measure it before and after',
        '<b>Enforce module rules in the build</b>, not in a wiki: which module may import which, no circular dependencies, no access to another module\'s tables',
        '<b>Data ownership per module</b>, even inside one database (schema per module)',
        '<b>Extract one service at a time</b>, along an existing module boundary',
        '<b>Independent deployability is the test</b>: if services ship together, merge them or fix the coupling'
      ],
      nonFunctional: [
        'Lead time (the wait from merging a change to having it in production) under 1 hour for a typical change (<em>example target</em>)',
        'A change can be released without waiting for another team\'s change',
        'Change failure rate (the share of releases that cause a problem) stays flat as the number of engineers grows',
        'Operations work per service is small and mostly automated (templates, shared pipeline)',
        'A request crosses 3 or fewer synchronous network hops, meaning calls from one service to the next where the caller waits (<em>rule of thumb</em>)',
        'A new engineer runs the system locally on day one'
      ],
      outOfScope: [
        '<b>Distributed monolith</b>: many services, one shared database, and releases that must all go out together (lockstep)',
        '<b>Big ball of mud</b>: a monolith where any class may call any other',
        '<b>Résumé-driven architecture</b>: microservices because large companies use them',
        '<b>Big-bang rewrite</b> from monolith to services in one project',
        '<b>Microservices without the prerequisites</b>: no automated deploys, no monitoring, no tracing'
      ]
    },

    calculator: {
      intro: 'This compares two costs. On the <b>monolith</b> side, every change goes through one shared pipeline (the automated build, test and release). If more changes arrive in a day than pipeline runs fit, several changes must share one run as a <b>batch</b>, and one bad change makes the whole batch fail. On the <b>microservices</b> side, every service has a fixed <b>running cost</b> in hours per month. Enter your team size and pipeline time, then read the last line, <b>What this means</b>. Try this: set engineers to 200 and the pipeline time to 40 minutes. The batch grows to 10 and about one run in four fails. That is the pain that justifies splitting. Then set engineers to 6: there is no queue at all, so services would be pure cost.',
      inputs: [
        { id: 'eng', label: 'Engineers', help: 'How many engineers ship changes to this system.', min: 3, max: 1000, value: 40, log: true },
        { id: 'chg', label: 'Changes merged per engineer per week', help: 'How many finished changes one engineer adds to the main code line in a week.', min: 1, max: 10, value: 3 },
        { id: 'pipe', label: 'Monolith pipeline time (build + test + deploy)', help: 'How long one full run of the shared pipeline takes. Shorter is better: more runs fit in a day.', min: 5, max: 180, value: 25, unit: 'min' },
        { id: 'fail', label: 'Chance one change breaks the build or release', help: 'How often a single change is bad enough to fail the run. Lower is better.', min: 0.5, max: 15, value: 3, step: 0.5, unit: '%' },
        { id: 'svc', label: 'Services if you split', help: 'How many separate services you would have as microservices.', min: 2, max: 300, value: 12, log: true },
        { id: 'ops', label: 'Running cost per service per month', help: 'Hours a month spent keeping one service healthy: its pipeline, library upgrades, on-call and dashboards. An estimate: put in your own.', min: 2, max: 60, value: 12, unit: 'h' }
      ],
      outputs: [
        { label: 'Changes per working day', help: 'Engineers times changes per week, divided by 5 working days.', fmt: 'raw', f: (v) => r1(m(v).perDay) },
        { label: 'Monolith: pipeline runs that fit in an 8-hour day', help: 'With runs one after another: 480 minutes divided by the pipeline time. Higher is better.', fmt: 'raw', f: (v) => String(m(v).slots) },
        { label: 'Monolith: changes that must share one run (batch size)', help: 'Changes per day divided by runs per day, rounded up. 1 or 2 is healthy. A large batch means changes wait and fail together.', fmt: 'raw', f: (v) => String(m(v).batch) },
        { label: 'Monolith: chance a run contains a bad change', help: 'The chance that at least one change in the batch is bad, which fails the run for everyone in it. Lower is better.', fmt: 'pct', f: (v) => m(v).pBad },
        { label: 'Microservices: running cost of the services', help: 'Services times hours per service, shown as full-time equivalents (FTE): one FTE is one person working a 160-hour month. Lower is better.', fmt: 'raw', f: (v) => r1(m(v).taxFte) + ' FTE (' + r1(m(v).taxPct * 100) + ' % of engineers)' },
        { label: 'What this means', help: 'A plain reading of the numbers above: is the shared release hurting, or would services only add cost?', fmt: 'raw', f: (v) => { const x = m(v); return x.batch <= 2 && x.taxPct > 0.08 ? 'stay in one deployable: the shared pipeline is not slowing you down, and services would cost a lot' : x.pBad > 0.4 ? 'the shared release is hurting: first make the build test only what changed, then extract services' : x.taxPct > 0.25 ? 'too many services for this team: merge some' : 'either shape works: decide by how your teams are organised'; } }
      ],
      note: '<b>How the numbers are worked out.</b> The monolith side models one pipeline that runs one job after another. If more changes arrive per day than runs fit, changes are batched, and a batch fails when any change in it is bad (each change is assumed to fail independently). This is a worst case. Real merge queues test several batches at the same time, and a modular build tests only the modules that changed, which is why a modular monolith copes with far more engineers than this shows. The microservice side is a flat cost per service for pipeline upkeep, dependency upgrades, on-call and dashboards: an <em>estimate</em>; measure your own. The limits used in "What this means" are <em>rules of thumb</em>. <b>What to notice:</b> with few engineers the batch size stays at 1 or 2, so splitting removes no pain. The case for services appears only when the batch size and the failure chance climb.'
    },

    api: [
      { m: 'ADR', p: 'ADR-012: Stay a modular monolith; extraction criteria', d: 'The default shape, and the list of reasons that justify extracting a module: separate owning team, scaling profile, release pace, runtime or language, compliance scope. Anything else stays in.' },
      { m: 'POLICY', p: 'Module rules (checked in CI)', d: 'Checked by the automated build, known as continuous integration (CI). A module exposes one public package or API; internals are private; no dependency cycles; a module\'s tables are read and written only by that module. Violations fail the build.' },
      { m: 'DOC', p: 'Service readiness checklist', d: 'What must exist before a new service goes live: owner, pipeline, dashboards and alerts, tracing, runbook, timeouts on every call, a contract test. This is the "microservice premium" made visible.' },
      { m: 'SLO', p: 'Delivery metrics per team', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here the targets are lead time for changes, deployment frequency, change failure rate, time to restore. The reason to change shape is a trend in these numbers, not a preference.' },
      { m: 'SQL', p: 'Lockstep-deploy report', d: 'From the deploy log: pairs of services released within the same 30 minutes, as a share of their releases. A high share is the signature of a distributed monolith.' },
      { m: 'RFC', p: 'RFC: Extract Search from the shop', d: 'A request for comments (RFC) is a written proposal that others review before work starts. It holds the evidence (load 50 times higher than the rest, different storage), the new contract, data ownership, rollout by traffic percentage, and the rollback plan. See <a href="strangler-fig.html">Strangler Fig</a>.' }
    ],
    dataModel: [
      { name: 'module_dependency', store: 'Generated in CI from the code', fields: [['from_module', 'text', 'pk'], ['to_module', 'text', 'pk'], ['via', 'api|internal|table'], ['allowed', 'boolean'], ['first_seen', 'date']], note: 'Rows with <code>via = internal</code> or <code>table</code> and <code>allowed = false</code> are violations. Start by freezing the count, then burn it down.' },
      { name: 'deploy_log', store: 'Postgres, written by the pipeline', fields: [['id', 'bigint', 'pk'], ['unit', 'text', 'idx'], ['version', 'text'], ['deployed_at', 'timestamptz', 'idx'], ['changes', 'int'], ['failed', 'boolean']], note: 'One row per production deploy of a deployable. Source for batch size, change failure rate and lockstep analysis.' },
      { name: 'extraction_candidate', store: 'Architecture backlog', fields: [['module', 'text', 'pk'], ['reason', 'owner|scale|pace|risk|runtime'], ['evidence', 'text'], ['est_cost_weeks', 'int'], ['decision', 'extract|keep|revisit']], note: 'Makes "should this be a service?" a recorded decision with a reason from a fixed list.' },
      { name: 'schema_ownership', store: 'Postgres catalog + convention', fields: [['schema_name', 'text', 'pk'], ['owner_module', 'text'], ['app_role', 'text'], ['cross_schema_fks', 'int']], note: 'One schema and one database role per module. Zero cross-schema foreign keys is the goal; it is what makes a later split a move, not a rewrite.' }
    ],

    architecture: {
      title: 'Same system, three shapes: who waits for whom',
      nodes: [
        { id: 't1', label: 'Checkout team', sub: 'ships daily', kind: 'team', wide: [90, 0], tall: [210, 0], tip: 'Wants to release several times a day. In a shared pipeline it waits for everything else in the batch.' },
        { id: 't2', label: 'Catalog team', sub: 'ships weekly', kind: 'team', wide: [90, 110], tall: [350, 0], tip: 'A different pace and a different risk appetite. One of the classic reasons for a separate deployable.' },
        { id: 'ci', label: 'Build pipeline', sub: 'tests · module rules', kind: 'policy', wide: [280, 0], tall: [350, 105], tip: 'One pipeline for a monolith; one per service for microservices. In a modular monolith it also runs the boundary checks.' },
        { id: 'user', label: 'Shopper', sub: 'web / app', kind: 'client', wide: [90, 220], tall: [70, 0], tip: 'Sees one product whatever the shape.' },
        { id: 'lb', label: 'Load balancer', sub: 'or API gateway', kind: 'edge', wide: [280, 220], tall: [70, 105], tip: 'Spreads requests over replicas of the deployable. With services it becomes a gateway that routes by path.' },
        { id: 'chk', label: 'checkout', sub: 'module or service', kind: 'service', wide: [470, 110], tall: [210, 210], tip: 'Calls catalog and inventory. In-process this is a method call; across services it is a network call with a timeout.' },
        { id: 'cat', label: 'catalog', sub: 'module or service', kind: 'service', wide: [660, 0], tall: [350, 210], tip: 'Read-heavy. A candidate for extraction when its load or release pace differs from the rest.' },
        { id: 'inv', label: 'inventory', sub: 'module or service', kind: 'service', wide: [660, 220], tall: [70, 315], tip: 'Stock reservations. In a monolith the reservation and the order commit in one transaction.' },
        { id: 'db', label: 'Database', sub: 'schema per module', kind: 'store', wide: [850, 110], tall: [350, 315], tip: 'The database (DB): one database with a schema per module, or one database per service. Shared tables across owners create a distributed monolith.' },
        { id: 'bus', label: 'Events', sub: 'in-process or broker', kind: 'queue', wide: [470, 330], tall: [210, 420], tip: 'In-process events inside a modular monolith; a broker such as Kafka between services.' },
        { id: 'plat', label: 'Platform', sub: 'K8s · tracing · mesh', kind: 'compute', wide: [850, 330], tall: [70, 420], tip: 'What many services need to be operable: orchestration with a tool such as Kubernetes (K8s) that starts and restarts the services, service discovery (how services find each other), distributed tracing (OpenTelemetry), a paved road for new services.' }
      ],
      edges: [
        { from: 't1', to: 'ci' },
        { from: 't2', to: 'ci' },
        { from: 'ci', to: 'chk', dashed: true },
        { from: 'ci', to: 'cat', dashed: true },
        { from: 'user', to: 'lb' },
        { from: 'lb', to: 'chk' },
        { from: 'chk', to: 'cat' },
        { from: 'chk', to: 'inv' },
        { from: 'chk', to: 'db' },
        { from: 'cat', to: 'db' },
        { from: 'inv', to: 'db' },
        { from: 'chk', to: 'bus' },
        { from: 'bus', to: 'inv' },
        { from: 'plat', to: 'inv', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'modular', title: 'Modular monolith: one release, with walls the build checks', tone: 'ok',
        steps: [
          { text: 'Two teams merge changes. <b>One pipeline</b> (the automated build and test) produces one package. Besides the tests it runs the <b>module rules</b>: no circular dependencies, and no module may touch the internals or tables of another.', status: 'correct', flow: [['t1>ci', 't2>ci']], hidden: ['plat'], badges: { ci: ['rules pass', 'ok'] } },
          { text: 'The package is deployed as a few identical copies (replicas). A request for checkout can reach any of them.', flow: ['ci>chk', 'user>lb', 'lb>chk'], hidden: ['plat'], labels: { chk: { label: 'checkout module', sub: 'same process' } } },
          { text: 'Checkout calls catalog and inventory through their public interfaces. These are <b>method calls</b> inside one process. Nothing is sent over a network, so there is no timeout to set and no case where one side is up and the other is down.', status: 'correct', flow: [['chk>cat', 'chk>inv']], hidden: ['plat'], labels: { chk: { label: 'checkout module', sub: 'same process' }, cat: { label: 'catalog module', sub: 'public API' }, inv: { label: 'inventory module', sub: 'public API' } }, badges: { chk: 'in-process' } },
          { text: 'The order and the stock reservation are saved in <b>one database transaction</b>: both happen or neither does (an ACID transaction). Each module writes to its own schema. No extra machinery is needed to undo half-finished work.', status: 'correct', flow: [['chk>db', 'inv>db']], hidden: ['plat'], ok: ['db'], labels: { db: { label: 'One Postgres', sub: 'schema per module' } }, badges: { db: ['1 ACID tx', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose the modular monolith as your default</b>: for one team up to many teams, and whenever you are still learning where the boundaries belong. You get clean boundaries at almost no running cost. Its limit: everything still ships in one release, and one bad bug can take the whole process down.', status: 'choose', nodes: ['ci', 'chk', 'db'], hidden: ['plat'], ok: ['ci'], badges: { ci: ['the default', 'ok'] } }
        ]
      },
      {
        id: 'violation', title: 'A shortcut across a module wall is stopped by the build', tone: 'warn',
        steps: [
          { text: 'A Catalog developer needs the last order of a customer and imports a class from the <b>internal</b> package of checkout. It compiles and the tests pass.', status: 'problem', flow: ['t2>ci'], hidden: ['plat'], warn: ['cat'], badges: { cat: ['imports internals', 'warn'] } },
          { text: 'Without a check, this is how a monolith turns into a big ball of mud: one shortcut at a time, each reasonable on its own. After a year no module can be changed or moved without breaking others.', status: 'wrong', nodes: ['cat', 'chk'], hidden: ['plat'], warn: ['cat', 'chk'], tone: 'warn' },
          { text: 'Here the pipeline checks the module rules, fails the build and names the forbidden dependency. The failed build is the system working as intended. The wall is a <b>fitness function</b> (an automated check of an architecture rule), not a convention people must remember.', status: 'correct', nodes: ['ci'], hidden: ['plat'], err: ['ci'], badges: { ci: ['build failed', 'err'] }, tone: 'err' },
          { text: 'The fix goes through the public interface: checkout offers a small query, or publishes an event (a message saying what happened) that catalog stores. The boundary stays clean enough to cut along later.', status: 'fix', flow: ['chk>bus'], hidden: ['plat'], ok: ['ci', 'chk'], badges: { ci: ['green', 'ok'] }, tone: 'ok' },
          { text: '<b>Always enforce module boundaries with a tool in the build.</b> Boundaries that exist only as folders or in a wiki page do not hold. This check is what separates a modular monolith from a plain one.', status: 'choose', nodes: ['ci'], hidden: ['plat'], badges: { ci: ['rule in the build', 'info'] } }
        ]
      },
      {
        id: 'queue', title: 'Growth: the shared release becomes the bottleneck', tone: 'warn',
        steps: [
          { text: 'The company grows to 200 engineers on one deployable. Around 120 changes a day arrive at a pipeline that takes 40 minutes (illustrative numbers).', status: 'problem', flow: [['t1>ci', 't2>ci']], hidden: ['plat'], hot: ['ci'], labels: { t1: { label: '12 teams', sub: '120 changes / day' } }, badges: { ci: ['queue grows', 'warn'] } },
          { text: 'Only 12 runs, one after another, fit in a day, so changes ship in <b>batches of 10</b>. If each change is bad 3 % of the time, about one batch in four contains a bad change, the run fails, and everyone in that batch waits. This is the problem: teams block each other.', status: 'problem', nodes: ['ci'], hidden: ['plat'], err: ['ci'], badges: { ci: ['1 in 4 fails', 'err'] }, tone: 'err' },
          { text: 'First fix, still one deployable: build and test <b>only the modules a change touches</b>, and let the merge queue test several batches at the same time. Runs get shorter and failures touch fewer people. Good module boundaries are what make this possible.', status: 'fix', nodes: ['ci', 'chk', 'cat'], hidden: ['plat'], ok: ['ci'], badges: { ci: ['affected modules only', 'ok'] } },
          { text: 'Second fix, when the team of one module still waits on others: <b>extract that module</b> as a service with its own pipeline. Checkout now ships whenever it is ready.', status: 'fix', flow: ['t1>ci', 'ci>chk'], ok: ['chk'], labels: { chk: { label: 'checkout-svc', sub: 'own pipeline' } }, badges: { chk: ['independent', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose in this order.</b> First speed up the shared build, which is cheap. Extract a service only for the modules whose teams are still blocked after that. Do not split everything because one release queue is slow.', status: 'choose', nodes: ['ci', 'chk'], badges: { ci: ['fix the build first', 'info'] } }
        ]
      },
      {
        id: 'premium', title: 'Microservices: the price you start paying', tone: 'info',
        steps: [
          { text: 'Checkout is now a service. Its call to inventory crosses the <b>network</b>. The data must be packed into a message and unpacked (serialisation), the call takes a few milliseconds longer, and it needs a timeout because the reply may never come.', status: 'tradeoff', flow: ['user>lb', 'lb>chk', 'chk>inv'], labels: { chk: { label: 'checkout-svc', sub: 'own pod' }, inv: { label: 'inventory-svc', sub: 'own pod' } }, badges: { inv: ['+ms, may fail', 'warn'] } },
          { text: 'The order and the reservation now live in <b>different databases</b>, so one transaction cannot cover both. If something fails between the two saves, you need a <b>saga</b>: a chain of local transactions with an undo step (a compensating action) for each. See <a href="event-driven-sagas.html">Sagas</a>.', status: 'tradeoff', flow: ['chk>db', 'chk>bus', 'bus>inv'], warn: ['db'], labels: { db: { label: 'DB per service', sub: 'no shared tx' } }, badges: { db: ['eventual', 'warn'] }, tone: 'warn' },
          { text: 'Finding out why one request was slow now needs <b>distributed tracing</b> (following one request across services), central logs and a dashboard per service. A shared platform that provides these is no longer optional.', status: 'tradeoff', nodes: ['plat', 'chk', 'inv', 'cat'], hot: ['plat'], badges: { plat: ['required', 'info'] } },
          { text: 'Each service also has its own pipeline, its own libraries to upgrade and its own on-call rota. All of this together is the <b>microservice premium</b>.', status: 'tradeoff', flow: [['t1>ci', 't2>ci']], badges: { ci: ['× N pipelines', 'warn'] } },
          { text: '<b>Choose microservices when the premium removes a larger cost</b>: many teams blocking each other on one release, or a part that must scale or fail on its own. <b>It is the wrong choice</b> for one small team or a new product, where there is no such cost to remove.', status: 'choose', nodes: ['plat', 'ci'], badges: { plat: ['worth it only with many teams', 'info'] } }
        ]
      },
      {
        id: 'distmono', title: 'Distributed monolith: services that cannot ship alone', tone: 'err',
        steps: [
          { text: 'Twelve services share one "common" library that holds the data model, and all of them read the same tables. On the diagram they look independent.', status: 'problem', nodes: ['chk', 'cat', 'inv', 'db'], warn: ['db'], labels: { db: { label: 'Shared DB', sub: 'everyone reads all' } }, badges: { db: ['shared', 'warn'] } },
          { text: 'A field is added to the shared model. Every service must take the new library version and be <b>redeployed together</b>, or the services that write the data and the ones that read it disagree about its shape.', status: 'wrong', flow: [['ci>chk', 'ci>cat']], err: ['chk', 'cat', 'inv'], badges: { ci: ['12 deploys, 1 change', 'err'] }, tone: 'err' },
          { text: 'One deploy fails half-way. Some services run the new version and some the old. Requests fail in ways no single team can explain. This is worse than a monolith, which at least is always on one version.', status: 'wrong', flow: ['chk>cat', 'chk>inv'], err: ['inv'], badges: { inv: ['old version', 'err'] }, tone: 'err' },
          { text: 'The test is simple: <b>can you deploy one service on its own, at any time?</b> If not, there are two fixes. Remove the coupling: give each service its own data and a versioned contract. Or merge the services back into one deployable.', status: 'fix', nodes: ['chk', 'cat', 'inv'], ok: ['chk'], badges: { chk: ['merge or decouple', 'ok'] }, tone: 'ok' },
          { text: '<b>Never choose this shape.</b> You pay for many services (pipelines, network failures, tracing) and still release as one. If the services share data and cannot be separated, an honest monolith is cheaper and safer.', status: 'wrong', nodes: ['db', 'ci'], err: ['db'], badges: { db: ['no shared tables', 'err'] }, tone: 'err' }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask first: <b>which pain am I trying to remove?</b> If you cannot name one and measure it, do not split. More deployables always cost more to run, so each one needs a reason.', status: 'choose', nodes: ['ci'], hidden: ['plat'], badges: { ci: ['name the pain', 'info'] } },
          { text: '<b>One or two teams, a new product:</b> choose a single deployable. A plain monolith is acceptable at the very start; add enforced modules before the second or third team arrives.', status: 'correct', nodes: ['t1', 'chk', 'db'], hidden: ['plat', 't2'], ok: ['chk', 'db'], tone: 'ok' },
          { text: '<b>A few teams up to many teams, or boundaries still moving:</b> choose the <b>modular monolith</b>. Moving a wrongly placed boundary is a code change, not a migration between services.', status: 'correct', nodes: ['ci', 'chk', 'cat', 'inv', 'db'], hidden: ['plat'], ok: ['ci', 'db'], badges: { ci: ['module rules', 'ok'], db: ['1 transaction', 'ok'] }, tone: 'ok' },
          { text: '<b>One module needs something the rest does not</b> (its own team, far more load, a faster release pace, stricter security rules): extract <b>that one module</b> as a service and keep the rest together.', status: 'correct', flow: ['t1>ci', 'ci>chk'], ok: ['chk'], labels: { chk: { label: 'checkout-svc', sub: 'own pipeline' } }, badges: { chk: ['extracted for a reason', 'ok'] } },
          { text: '<b>Many teams whose main problem is waiting for each other, known boundaries, and a platform that makes a new service cheap:</b> choose mostly <b>microservices</b>. Now the premium buys independent releases.', status: 'correct', nodes: ['plat', 'chk', 'cat', 'inv'], ok: ['plat'], badges: { plat: ['in place', 'ok'] }, tone: 'ok' },
          { text: '<b>Never</b>: microservices to tidy up messy code (the mess moves to the network), microservices without automated deploys and monitoring, services that share tables, or a rewrite of everything in one project.', status: 'wrong', nodes: ['db', 'plat'], err: ['db'], badges: { db: ['no shared tables', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are choosing the shape of one system (a shop with checkout, catalog and inventory) for a given company. Pick the shape, then describe the situation: how many engineers, how much automation, and how well the business is understood. Read the diagram, the meters and the verdict. Every meter is a score: a long green bar is good and a short red bar is bad. The values are <em>illustrative</em> judgements that combine the arguments on this page; they are not benchmarks. Try each shape with 10 engineers, then with 300.',
      meterHelp: {
        'Delivery speed': 'How quickly a finished change reaches users. A fuller bar is better.',
        'Deploy independence': 'Whether a team can release its part without releasing everyone else\'s. A fuller bar is better.',
        'Operating cost': 'The effort of running the system: pipelines, servers, monitoring, on-call. A fuller bar means cheaper to run, which is better.',
        'Data consistency': 'Whether one feature can save all its data in a single all-or-nothing transaction. A fuller bar means simpler and safer.',
        'Fault isolation': 'Whether a crash or a memory leak in one part leaves the other parts running. A fuller bar is better.',
        'Cost of a wrong boundary': 'How hard it is to move a boundary you put in the wrong place. A fuller bar means it is cheap to fix, which is better.'
      },
      controls: [
        { id: 'shape', label: 'Shape of the system', hint: 'How many separately released programs the system is, and whether anything enforces the borders inside it.', type: 'seg', value: 'mod', options: [
          { v: 'mono', l: 'Monolith, no walls', hint: 'One program, and any code may call any other code. Simplest to start. As the team grows the code tangles and everyone waits on one release.' }, { v: 'mod', l: 'Modular monolith', hint: 'One program split into modules, with a build check that stops one module reaching into another. Clean boundaries at low running cost; still one shared release.' }, { v: 'micro', l: 'Microservices', hint: 'Each part is its own program with its own database and pipeline. Teams release alone. The cost: network failures, no shared transaction, and much more to operate.' }] },
        { id: 'eng', label: 'Engineers', hint: 'How many engineers work on the system. More engineers means more teams and more changes per day competing for a release.', type: 'range', min: 3, max: 400, step: 1, value: 40 },
        { id: 'plat', label: 'How releases and monitoring are done', hint: 'The tooling that builds, releases and watches the software. Microservices depend on it heavily.', type: 'seg', value: 'cicd', options: [
          { v: 'manual', l: 'Manual deploys', hint: 'People release by hand and there is little monitoring. Workable for one program; every extra service multiplies the manual work.' }, { v: 'cicd', l: 'CI/CD + monitoring', hint: 'Changes are built, tested and released automatically (continuous integration and continuous delivery, CI/CD), and dashboards show the health of the system.' }, { v: 'full', l: 'Full platform + tracing', hint: 'A shared platform creates a new service from a template and traces each request across services. This is what makes many services affordable.' }] },
        { id: 'dom', label: 'How well you know the business', hint: 'Whether you already know where the boundaries between the parts belong.', type: 'seg', value: 'known', options: [
          { v: 'new', l: 'New product, boundaries unclear', hint: 'You are still learning the business, so your first boundaries will often be wrong. Wrong boundaries are costly to move between services.' }, { v: 'known', l: 'Boundaries well understood', hint: 'The product is mature and the borders between its parts have stopped moving, so they are safe to fix in place as services.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.04, Math.min(0.97, x));
        const e = s.eng, micro = s.shape === 'micro', mono = s.shape === 'mono', mod = s.shape === 'mod';
        const pl = { manual: 0, cicd: 1, full: 2 }[s.plat];
        let speed = mono ? 0.88 - e / 130 : mod ? 0.9 - e / 420 : 0.3 + Math.min(e, 200) / 200 * 0.55;
        speed += micro ? [-0.35, -0.08, 0.05][pl] + (s.dom === 'new' ? -0.2 : 0) : [-0.2, 0, 0.03][pl];
        let indep = mono ? 0.12 : mod ? 0.3 : 0.9 + (s.dom === 'new' ? -0.35 : 0) + (pl === 0 ? -0.25 : 0);
        let ops = mono ? 0.92 : mod ? 0.86 : 0.22 + pl * 0.13 + (e < 20 ? -0.12 : e > 100 ? 0.1 : 0);
        let cons = mono ? 0.92 : mod ? 0.86 : 0.35;
        let iso = mono ? 0.22 : mod ? 0.36 : 0.82 + (pl === 0 ? -0.35 : 0) + (s.dom === 'new' ? -0.12 : 0);
        let fix = mono ? 0.5 - e / 600 : mod ? 0.9 : 0.22 + (s.dom === 'known' ? 0.33 : 0);
        const metrics = [
          { k: 'Delivery speed', v: speed >= 0.7 ? 'changes flow' : speed >= 0.45 ? 'some waiting' : 'slow: waiting or plumbing', s: clamp(speed) },
          { k: 'Deploy independence', v: indep >= 0.7 ? 'each team ships alone' : indep >= 0.25 ? 'one shared release' : 'everything ships together', s: clamp(indep) },
          { k: 'Operating cost', v: ops >= 0.7 ? 'one thing to run' : ops >= 0.4 ? 'paid for by a platform' : 'heavy for this team', s: clamp(ops), hint: 'lower bar = costlier' },
          { k: 'Data consistency', v: cons >= 0.7 ? 'local ACID transactions' : 'sagas, eventual consistency', s: clamp(cons) },
          { k: 'Fault isolation', v: iso >= 0.7 ? 'one service fails alone' : iso >= 0.3 ? 'a bad module can hurt the process' : 'one bug or leak takes all down', s: clamp(iso) },
          { k: 'Cost of a wrong boundary', v: fix >= 0.7 ? 'move code in a refactor' : fix >= 0.4 ? 'weeks of untangling' : 'cross-service migration', s: clamp(fix), hint: 'lower bar = costlier' }
        ];
        const notes = [];
        if (micro && pl === 0) notes.push('Fowler\'s prerequisites: provision quickly, monitor, deploy quickly and automatically. Without them every extra service adds manual work and blind spots.');
        if (micro && s.dom === 'new') notes.push('In a new domain the first boundaries are usually wrong. Across services, fixing one means changing APIs, moving data and coordinating teams.');
        if (micro && e < 20) notes.push('With ' + e + ' engineers there is no release contention to remove, so the premium buys nothing yet.');
        if (micro && e >= 50 && pl === 2) notes.push('At this size teams would otherwise queue behind one release. Independent pipelines are what the premium pays for.');
        if (mono && e > 40) notes.push('With ' + e + ' engineers and no enforced modules, every team can reach into every other team\'s code. Add walls before considering a split.');
        if (mono && e <= 40) notes.push('Fine for a small team. Introduce module boundaries while the codebase is small enough to reorganise in a week.');
        if (mod) notes.push('Boundaries are checked in the build and each module owns its schema, so extracting a service later is a move along an existing wall.');
        if (mod && e > 200) notes.push('This still works at several hundred engineers (Shopify is the public example) but needs investment in build tooling: affected-module tests and a parallel merge queue.');
        let verdict;
        if (micro && pl === 0) verdict = '❌ <b>Bad: microservices without automated releases and monitoring.</b> Every service adds manual work, and failures are hard to find. <b>To fix it:</b> build the basics first (automated pipeline, monitoring); until then keep one deployable.';
        else if (micro && s.dom === 'new') verdict = '⚠ <b>Too early for microservices.</b> In a new product the first boundaries are usually wrong, and moving them between services is costly. <b>To fix it:</b> learn the business in a modular monolith, and split when the boundaries have stopped moving.';
        else if (micro && e < 20) verdict = '⚠ <b>Bad value at this team size: all cost, no gain.</b> So few engineers do not block each other, so there is no waiting to remove. <b>To fix it:</b> choose the modular monolith, which gives the same boundaries for far less running cost.';
        else if (micro && e >= 50 && pl === 2) verdict = '✅ <b>Good: microservices earn their cost here.</b> Many teams, known boundaries and a platform that makes a service cheap. This is the situation they were made for.';
        else if (micro) verdict = '👍 <b>Workable, with care.</b> Good enough for a mid-sized organisation with known boundaries. Keep the number of services close to the number of teams, and invest in the platform as you grow.';
        else if (mono && e > 40) verdict = '⚠ <b>Risky: heading for a big ball of mud.</b> With this many engineers and no enforced borders the code will tangle. <b>To fix it:</b> switch to the modular monolith now; that is cheaper than any split into services.';
        else if (mono) verdict = '👍 <b>Good for a small team at the start.</b> A simple monolith is cheap and fast. Add enforced modules before the second or third team arrives.';
        else if (e > 250) verdict = '👍 <b>Good, if you pay for build tooling.</b> A large modular monolith is sound at this size, but it needs a build that tests only what changed. Extract the modules whose teams still wait for a release.';
        else verdict = '✅ <b>Good: the sensible default for most teams.</b> One deployable, enforced boundaries, simple transactions, and the option to extract a service when a module earns it.';
        const svc = (n, sub) => (micro ? { label: n + '-svc', sub: sub || 'own pod + pipeline' } : mono ? { label: n, sub: 'package, no rules' } : { label: n + ' module', sub: 'public API' });
        const labels = {
          chk: svc('checkout'), cat: svc('catalog'), inv: svc('inventory'),
          db: micro ? { label: 'DB per service', sub: 'no shared tx' } : mono ? { label: 'One database', sub: 'any table, any code' } : { label: 'One Postgres', sub: 'schema per module' },
          ci: micro ? { label: 'Pipeline per svc', sub: 'independent' } : mod ? { label: 'Build pipeline', sub: 'tests · module rules' } : { label: 'Build pipeline', sub: 'tests only' },
          bus: micro ? { label: 'Event broker', sub: 'Kafka' } : { label: 'App events', sub: 'in-process' },
          lb: micro ? { label: 'API gateway', sub: 'routes by path' } : { label: 'Load balancer', sub: 'N identical replicas' },
          t1: { label: e >= 16 ? Math.round(e / 8) + ' teams' : 'One team', sub: e + ' engineers' }
        };
        const badges = {};
        if (!micro && e > 100) badges.ci = ['release queue', mod ? 'warn' : 'err'];
        if (micro && pl < 2) badges.plat = [pl === 0 ? 'missing' : 'partial', pl === 0 ? 'err' : 'warn'];
        if (micro && s.dom === 'new') badges.chk = ['boundary guess', 'warn'];
        if (mod) badges.db = ['1 ACID tx', 'ok'];
        if (mono && e > 40) badges.chk = ['tangled', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, badges,
          hide: (micro ? [] : ['plat']).concat(e < 16 ? ['t2'] : []),
          flow: micro ? ['user>lb', 'lb>chk', 'chk>cat', 'chk>inv', 'chk>bus', 'bus>inv'] : ['user>lb', 'lb>chk', ['chk>cat', 'chk>inv'], ['chk>db', 'inv>db']],
          err: micro && pl === 0 ? ['plat'] : [],
          warn: (mono && e > 40 ? ['chk', 'cat', 'inv'] : []).concat(micro && s.dom === 'new' ? ['chk'] : []),
          ok: mod ? ['db', 'ci'] : micro && pl === 2 && s.dom === 'known' ? ['plat'] : [],
          hot: !micro && e > 100 ? ['ci'] : []
        };
      }
    },

    widget: {
      title: 'Release lanes: one pipeline, many pipelines, or lockstep',
      caption: 'You are watching one working day of changes on their way to production. Each dot is a finished change waiting to ship, and the box on the right is the pipeline that tests and releases it. In a <b>monolith</b> all changes share one lane and ship in batches; a batch with one bad change fails as a whole and is retried in halves to find the culprit. A <b>modular monolith</b> tests only what changed, so runs are short. <b>Microservices</b> give each service its own lane, but some changes span two services (orange dots) and the services cost engineer time to keep running. A <b>distributed monolith</b> has many lanes that must all release together. Try this order: press <b>Run a day</b> for the monolith with 60 engineers, then raise the engineers to 200 and run each shape. Compare how many changes are left waiting and how long a change waits. The log says after each day whether that shape coped, and what to change if it did not. Notice that with few engineers every shape copes, so the simplest one wins.'
    },

    realWorld: {
      intro: 'The public record is unusually balanced on this topic: the people who named microservices also wrote the warnings, and several companies have published moves in both directions.',
      timeline: [
        { when: '2014', who: 'James Lewis & Martin Fowler', title: 'The article that named the style', text: 'Defines microservices as a suite of small services, each in its own process, built around business capabilities and <b>independently deployable</b> by automated machinery. The same article lists the costs: remote calls, eventual consistency and operational complexity.', src: 0 },
        { when: '2014', who: 'Martin Fowler', title: 'Microservice Prerequisites', text: 'Three capabilities to have before going to production with more than a few services: <b>rapid provisioning</b>, <b>basic monitoring</b> and <b>rapid application deployment</b>. Together they imply close collaboration between developers and operations.', src: 3 },
        { when: '2015', who: 'Martin Fowler', title: 'Microservice Premium and MonolithFirst', text: 'The <b>premium</b> is the extra cost of running a set of services; it only pays back for more complex systems. In MonolithFirst he observes that almost all successful microservice stories started as a monolith that grew too big and was then split.', src: 2 },
        { when: '2015', who: 'Stefan Tilkov', title: 'Don\'t start with a monolith', text: 'The counter-argument, published on Fowler\'s own site: parts of a monolith become tightly coupled, so cutting it up later is very hard. If you know the domain well, start with separate, well-bounded systems. Both sides agree that <b>boundaries</b> are the hard part.', src: 4 },
        { when: '2018', who: 'Segment', title: 'Goodbye Microservices', text: 'Segment had moved from a monolith to one service per destination for fault isolation. With more than a hundred services, shared-library versions drifted and bulk updates were slow. They merged the destinations into one service again, and kept microservices elsewhere.', src: 5 },
        { when: '2019', who: 'Shopify', title: 'Deconstructing the Monolith', text: 'Shopify considered microservices and chose a <b>modular monolith</b> instead: one codebase and one deployable, with boundaries between components made explicit and enforced. The stated reason was to get modularity without the complexity of a distributed system.', src: 6 },
        { when: '2020 → 2024', who: 'Shopify', title: 'Packwerk, and an honest retrospective', text: 'Packwerk, released in 2020, is a static checker for dependencies between packages in a Rails app. A later retrospective reports its limits: static analysis cannot see constants created at run time, and the privacy checks were removed in version 3.0. Enforcement tooling needs upkeep too.', src: 8 },
        { when: '2020', who: 'Uber', title: 'Too many services: group them', text: 'With around <b>2,200 critical microservices</b>, Uber introduced Domain-Oriented Microservice Architecture: services grouped into domains behind gateways, so that teams deal with a few domains, not thousands of services.', src: 9 },
        { when: '2023', who: 'Amazon Prime Video', title: 'A distributed pipeline folded into one process', text: 'The video-quality monitoring team replaced a design of distributed components coordinated by AWS Step Functions with a single process on Amazon ECS, passing frames in memory instead of through S3. They reported an infrastructure cost reduction of <b>over 90 %</b>. It was one workload, not a company-wide change.', src: 10 },
        { when: 'tooling', who: 'Spring, ArchUnit and others', title: 'Module boundaries as a build check', text: 'Spring Modulith\'s <code>ApplicationModules.verify()</code> fails a test on module cycles or access to another module\'s internals. Equivalent tools exist per stack. They turn "modular monolith" from an intention into something the pipeline enforces.', src: 11 }
      ],
      lessons: [
        'Microservices have a <b>premium</b>; pay it only to remove a larger, named cost.',
        '<b>Boundaries first</b>: a modular monolith makes them cheap to get wrong and fix.',
        'Have the <b>prerequisites</b> (automated deploys, monitoring) before the second service.',
        'If services cannot ship alone, it is a <b>distributed monolith</b>: decouple or merge.',
        'The move goes <b>both ways</b>: merging services is a normal correction.'
      ],
      sources: [
        { title: 'Microservices: a definition of this new architectural term', url: 'https://www.martinfowler.com/articles/microservices.html', pub: 'James Lewis & Martin Fowler, 2014' },
        { title: 'MonolithFirst', url: 'https://www.martinfowler.com/bliki/MonolithFirst.html', pub: 'Martin Fowler, 2015' },
        { title: 'MicroservicePremium', url: 'https://martinfowler.com/bliki/MicroservicePremium.html', pub: 'Martin Fowler, May 2015' },
        { title: 'MicroservicePrerequisites', url: 'https://martinfowler.com/bliki/MicroservicePrerequisites.html', pub: 'Martin Fowler, August 2014' },
        { title: 'Don\'t start with a monolith', url: 'https://www.martinfowler.com/articles/dont-start-monolith.html', pub: 'Stefan Tilkov, 2015' },
        { title: 'Goodbye Microservices: From 100s of problem children to 1 superstar', url: 'https://segment.com/blog/goodbye-microservices', pub: 'Alexandra Noonan, Segment Engineering, July 2018' },
        { title: 'Deconstructing the Monolith: Designing Software that Maximizes Developer Productivity', url: 'https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity', pub: 'Kirsten Westeinde, Shopify Engineering, 2019' },
        { title: 'Enforcing Modularity in Rails Apps with Packwerk', url: 'https://shopify.engineering/enforcing-modularity-rails-apps-packwerk', pub: 'Shopify Engineering, 2020' },
        { title: 'A Packwerk Retrospective', url: 'https://shopify.engineering/a-packwerk-retrospective', pub: 'Shopify Engineering, 2024' },
        { title: 'Introducing Domain-Oriented Microservice Architecture', url: 'https://www.uber.com/blog/microservice-architecture/', pub: 'Uber Engineering, July 2020' },
        { title: 'Prime Video Switched from Serverless to EC2 and ECS to Save Costs', url: 'https://infoq.com/news/2023/05/prime-ec2-ecs-saves-costs', pub: 'InfoQ, May 2023 (reporting the Prime Video Tech post by Marcin Kolny)' },
        { title: 'Verifying Application Module Structure', url: 'https://docs.spring.io/spring-modulith/reference/verification.html', pub: 'Spring Modulith reference documentation' }
      ]
    },

    tradeoffs: {
      headers: ['Concern', 'Monolith', 'Modular monolith', 'Microservices'],
      rows: [
        ['Call between parts', 'Method call, any class to any class', 'Method call through a public module API', 'Network call: slower, needs a timeout, and one side can be down while the other is up (partial failure)'],
        ['Transactions', 'One all-or-nothing database transaction (ACID: atomicity, consistency, isolation, durability)', 'One ACID transaction across module schemas', 'One local transaction per service, tied together by sagas (chains with undo steps); services agree only after a short delay (eventual consistency)'],
        ['Release', 'One pipeline, everything together', 'One pipeline; can test only the modules a change touches', 'One pipeline per service; contract tests (checks that each side still keeps the agreed request and reply format) between them'],
        ['Fault isolation', 'A leak or crash takes all down', 'Same process, same fate', 'Good, if every call has a timeout and each dependency has its own limited pool of resources (a bulkhead); without them one failure spreads from service to service'],
        ['Fixing a wrong boundary', 'No boundary to fix; untangle first', 'Move code and a schema; one refactor', 'Change contracts, migrate data, coordinate teams'],
        ['Fits when', '1–2 teams, early product', 'A few to many teams; domain still moving', 'Many teams blocked on one release; platform in place']
      ]
    },
    failures: [
      { f: 'Distributed monolith', detect: 'Services released together; a shared database or shared domain library; a version bump touches every repo', fix: 'Give each service its own data and versioned contracts, or merge the services back. Track the lockstep-deploy share.' },
      { f: 'Big ball of mud', detect: 'No module rules; dependency cycles; any change breaks distant tests', fix: 'Introduce modules along business capabilities. Make the continuous integration (CI) build reject any new violation, then remove the existing ones step by step.' },
      { f: 'Premature split', detect: 'More services than engineers; most features need several pull requests (PRs); boundaries keep moving', fix: 'Merge back into a modular monolith. Split again later, when you have evidence.' },
      { f: 'Missing prerequisites', detect: 'Deploys are manual; no tracing; incidents take hours to locate', fix: 'Automate the pipeline, add metrics, logs and traces (OpenTelemetry) and a service template before adding services.' },
      { f: 'Long chains of synchronous calls', detect: 'A request crosses five or more services in sequence, each waiting for the next; the chance that all of them are up falls with each hop', fix: 'Merge services that call each other constantly, move to events where a reply is not needed, add timeouts and circuit breakers that stop calling a failing service (<a href="resiliency-patterns.html">Resiliency Patterns</a>).' },
      { f: 'Big-bang rewrite', detect: 'A project lasting several quarters with no real user traffic on the new system', fix: 'Move one small piece at a time, with a router sending its traffic to the new code (<a href="strangler-fig.html">Strangler Fig</a>), with a rollback at every step.' },
      { f: 'Modular in name only', detect: 'Modules exist as folders, but nothing fails when one imports another\'s internals', fix: 'Add a build check (Spring Modulith, ArchUnit, Packwerk, import-linter) and database permissions per schema, so one module cannot read the tables of another.' }
    ],

    interview: [
      { q: 'Monolith, modular monolith, microservices: how do you choose?', a: '<p>I start from the constraint that actually hurts, not from the style.</p><ul><li><b>Team count and contention</b>: are teams waiting for each other to release?</li><li><b>Domain knowledge</b>: are the boundaries stable, or still being discovered?</li><li><b>Differences between parts</b>: scaling profile, release pace, risk or compliance, runtime.</li><li><b>Operational maturity</b>: automated deploys, monitoring, tracing, on-call.</li></ul><p>My default is a <b>modular monolith</b> with enforced boundaries. I extract a service when one module needs something the shared deployable cannot give it. I would go mostly microservices when many teams are blocked on one release and a platform makes each service cheap.</p>', lvl: 'core' },
      { q: 'What exactly do microservices cost?', a: '<ul><li><b>Network</b>: every in-process call that becomes remote gains latency (delay), serialisation (packing the data into a message), timeouts and partial failure (one side down while the other is up). Availability multiplies along a synchronous chain: the chance that every service in the chain is up falls with each extra hop.</li><li><b>Data</b>: no transaction across services. You need sagas (chains of local transactions with undo steps), idempotency (a repeated message has no extra effect) and tolerance for eventual consistency (services agree only after a short delay). Joins become API calls or copied data.</li><li><b>Operations</b>: a pipeline, dashboards, alerts, on-call and dependency upgrades per service, plus tracing and service discovery to see across them.</li><li><b>Testing</b>: contract tests and versioned APIs replace the compiler, which used to catch a broken call for you.</li><li><b>Wrong boundaries</b> are expensive to move.</li></ul><p>Fowler calls the sum the <b>microservice premium</b>.</p>', lvl: 'core' },
      { q: 'And what do they buy that a monolith cannot?', a: '<ul><li><b>Independent deployment</b>: a team releases without waiting for or re-testing others. This is the main one.</li><li><b>Independent scaling</b> and resource tuning of one hot part.</li><li><b>Fault isolation</b>, if calls have timeouts and fallbacks.</li><li><b>Technology choice</b> per service, used sparingly.</li><li><b>Hard boundaries</b>: you cannot reach into another service\'s tables by accident.</li></ul><p>Note that a modular monolith can provide the last point through tooling, and most systems never need the others for every part.</p>', lvl: 'core' },
      { q: 'What is a modular monolith and how do you enforce the modules?', a: '<p>One deployable whose code is split into modules by business capability. Each module has a small <b>public API</b> and private internals, and owns its tables.</p><p>Enforcement must be automatic:</p><ul><li><b>Code</b>: a build check for cycles and access to internals: Spring Modulith or ArchUnit on the Java Virtual Machine (JVM), Packwerk for Ruby, import-linter for Python, internal packages in Go.</li><li><b>Data</b>: a schema and a database role per module; no cross-schema foreign keys or joins.</li><li><b>Communication</b>: calls through the public API, or in-process events for things that can happen after commit.</li></ul>', fu: 'What happens to a transaction that spans two modules?', lvl: 'core' },
      { q: 'What is a distributed monolith and how do you recognise one?', a: '<p>A set of services that cannot be changed or deployed independently. You pay for distribution and get none of the autonomy.</p><p>Signs: releases that must go out together or in order; a shared database or tables with several writers; a shared library carrying the domain model, so a change means bumping every service; long synchronous chains where one slow service stalls all; integration tests that need every service running at once.</p><p>The one-line test: <b>can I deploy this service alone on a Tuesday afternoon?</b> If not, remove the coupling or merge.</p>', lvl: 'core' },
      { q: 'Fowler says "monolith first". Tilkov says "don\'t start with a monolith". Who is right?', a: '<p>They disagree less than the titles suggest. Fowler\'s point: you rarely know the boundaries at the start, and wrong boundaries are costly across services, so begin in one deployable and split when it hurts. Tilkov\'s point: an ordinary monolith does not keep its parts apart, so by the time you want to split, everything is entangled.</p><p>The synthesis is the <b>modular monolith</b>: start in one deployable <em>and</em> enforce boundaries from day one. If the domain is well known and several teams exist already, starting with a few coarse services is also reasonable.</p>', lvl: 'deep' },
      { q: 'Give me numbers: when does one shared pipeline stop scaling?', a: '<p>Model it. With <i>N</i> engineers merging <i>c</i> changes a week, changes per day are <i>N·c/5</i>. A serial pipeline of <i>T</i> minutes fits 480/<i>T</i> runs in a day, so batch size is demand over runs. If each change has probability <i>f</i> of being bad, a batch of <i>k</i> fails with probability 1 − (1 − <i>f</i>)<sup>k</sup>.</p><p>Example: 200 engineers, 3 changes a week, 40-minute pipeline: 120 changes over 12 runs, batches of 10; at 3 % that is about a 26 % failure chance per run. Mitigations in order: faster and selective builds, a parallel merge queue, then extracting the modules whose teams still wait. The numbers are a model, not a law, but they show <b>why</b> the pain is contention.</p>', lvl: 'deep' },
      { q: 'What must be in place before the first service is extracted?', a: '<p>Fowler\'s three prerequisites: <b>rapid provisioning</b>, <b>basic monitoring</b>, <b>rapid application deployment</b>. In today\'s terms:</p><ul><li>An automated pipeline that takes a commit to production.</li><li>Metrics, central logs and distributed tracing, with a trace id passed along with each request.</li><li>A service template, so a new service starts with health checks, timeouts and dashboards.</li><li>An owner and an on-call rota.</li><li>A contract and a compatibility rule for its API.</li></ul><p>If these are missing, the first extraction should be small and its real goal is to build them.</p>', lvl: 'core' },
      { q: 'Which module would you extract first, and how?', a: '<p>The one with the clearest <b>reason</b> and the fewest inbound dependencies: often something with a very different load profile (search, media processing) or a separate team and pace. I avoid starting with the core domain that everything touches.</p><p>How: make it a clean module first (public API, own schema), put a router or interface in front, build the service, shift traffic gradually with a way back, then move data ownership. That is the <a href="strangler-fig.html">strangler fig</a> pattern; the data move follows <a href="zero-downtime-migrations.html">expand and contract</a>.</p>', lvl: 'deep' },
      { q: 'Prime Video moved a service "back to a monolith" and cut cost by 90 %. What do you take from that?', a: '<p>Read the details. It was one video-monitoring workload built from serverless components coordinated by the Amazon Step Functions service, passing video frames through Amazon Simple Storage Service (S3). The orchestration and the data transfer between components dominated the cost. Running the components in <b>one process</b> and passing frames in memory removed both.</p><p>The lesson is not "microservices are bad". It is that a boundary placed across a <b>high-volume, chatty data path</b> is expensive, and that the right granularity depends on the workload. Prime Video as a whole still uses many services.</p>', lvl: 'deep' },
      { q: 'Your chief technology officer (CTO) wants to rewrite the monolith as microservices this year. How do you respond?', a: '<p>I would ask what outcome is wanted: faster releases, better reliability, hiring? Then I would bring data: lead time, where changes queue, which modules change together, incident causes.</p><p>I would propose a sequence instead of a rewrite: (1) enforce module boundaries inside the monolith and speed up the pipeline; (2) build the delivery platform basics; (3) extract one or two modules with a clear reason, measure, and decide the next step from results. I would write it as an architecture decision record (ADR) with explicit extraction criteria, so "should this be a service?" has a repeatable answer.</p>', lvl: 'core' },
      { q: 'Tell me about a time you argued against splitting a system.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a 25-engineer product team planned to break a Spring Boot monolith into about 15 services because releases were slow and risky. <b>Task</b>: as the lead for the area, find out whether a split would fix that. <b>Action</b>: I measured first: the pipeline took 50 minutes, mostly a serial integration suite, and most failed releases came from two tangled packages. I proposed modules with a build check, a schema per module, parallelised tests and one extraction (report generation, which was heavy on processor (CPU) time and owned by a separate team). I wrote the architecture decision record (ADR) with criteria for future extractions and presented the cost comparison. <b>Result</b>: pipeline time fell to about 15 minutes, releases went from weekly to daily, and we ran two deployables instead of fifteen. A year later one more module met the criteria and was extracted in three weeks.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Java (Spring Boot): a module seam that survives extraction', lang: 'java',
        code: `// Spring Boot 3.4+, Java 21. Callers depend on the module's interface only,
// so nothing in checkout changes on the day inventory leaves the process.
public interface InventoryApi {                    // package com.shop.inventory.api
  Reservation reserve(UUID orderId, String sku, int qty);
}

@Service
@ConditionalOnProperty(name = "inventory.mode", havingValue = "local", matchIfMissing = true)
class LocalInventory implements InventoryApi {     // today: an in-process call
  private final StockRepository stock;
  LocalInventory(StockRepository stock) { this.stock = stock; }

  @Transactional                                   // joins the caller's transaction
  public Reservation reserve(UUID orderId, String sku, int qty) {
    return stock.reserve(orderId, sku, qty);
  }
}

@Service
@ConditionalOnProperty(name = "inventory.mode", havingValue = "remote")
class RemoteInventory implements InventoryApi {    // after extraction: a network call
  private final RestClient http;

  RemoteInventory(RestClient.Builder builder, Environment env) {
    var jdk = HttpClient.newBuilder().connectTimeout(Duration.ofMillis(200)).build();
    var factory = new JdkClientHttpRequestFactory(jdk);
    factory.setReadTimeout(Duration.ofMillis(800));
    this.http = builder.baseUrl(env.getRequiredProperty("inventory.url"))
        .requestFactory(factory).build();
  }

  public Reservation reserve(UUID orderId, String sku, int qty) {
    return http.post().uri("/reservations")
        .header("Idempotency-Key", orderId + ":" + sku)   // safe to retry
        .body(new ReserveRequest(orderId, sku, qty))
        .retrieve().body(Reservation.class);
    // New failure modes: timeout, 5xx, and "reserved but the reply was lost".
    // The order and the reservation no longer commit together.
  }
}`,
        note: 'The two classes show the whole trade in 40 lines. The local version shares a transaction; the remote one needs timeouts, an idempotency key and a plan for the case where the reservation succeeded but the order did not. The same seam works in any language: an interface with an in-process and a remote implementation.'
      },
      {
        title: 'SQL (Postgres): schema and role per module, plus a boundary check', lang: 'sql',
        code: `-- Postgres 15+. One database, but each module can only see its own schema.
CREATE ROLE ordering_app LOGIN;
CREATE ROLE catalog_app  LOGIN;

CREATE SCHEMA ordering AUTHORIZATION ordering_app;
CREATE SCHEMA catalog  AUTHORIZATION catalog_app;

ALTER ROLE ordering_app SET search_path = ordering;
ALTER ROLE catalog_app  SET search_path = catalog;
-- No cross grants. As ordering_app:
--   SELECT * FROM catalog.products;
--   ERROR: permission denied for schema catalog

-- Fitness function for CI: foreign keys that cross a module boundary.
-- The build fails if this returns rows.
SELECT c.conname             AS constraint_name,
       c.conrelid::regclass  AS from_table,
       c.confrelid::regclass AS to_table
FROM pg_constraint c
JOIN pg_class src ON src.oid = c.conrelid
JOIN pg_class dst ON dst.oid = c.confrelid
WHERE c.contype = 'f'
  AND src.relnamespace <> dst.relnamespace;

-- Second check: privileges a module role holds outside its own schema.
SELECT grantee, table_schema, table_name, privilege_type
FROM information_schema.role_table_grants
WHERE grantee IN ('ordering_app', 'catalog_app')
  AND table_schema <> split_part(grantee, '_', 1);`,
        note: 'Each module connects with its own role (in Spring, a DataSource per module; elsewhere, a connection string per module). Modules reference each other by id only, with no foreign key. When a module is extracted, its schema moves to another database with no query to rewrite.'
      },
      {
        title: 'Python: detect lockstep deploys (the distributed-monolith signature)', lang: 'python',
        code: `# Python 3.11+. Input: deploys.csv with columns  service,deployed_at  (ISO 8601).
# Output: pairs of services that are usually released within 30 minutes of each other.
import csv
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from itertools import combinations

WINDOW = timedelta(minutes=30)

with open("deploys.csv", newline="") as fh:
    deploys = sorted(
        (datetime.fromisoformat(r["deployed_at"]), r["service"])
        for r in csv.DictReader(fh))

total = Counter(service for _, service in deploys)
together = defaultdict(set)          # pair -> timestamps of deploys with a partner nearby

start = 0
for i, (t, svc) in enumerate(deploys):
    while deploys[start][0] < t - WINDOW:
        start += 1
    for earlier_t, other in deploys[start:i]:
        if other != svc:
            pair = tuple(sorted((svc, other)))
            together[pair].update({(svc, t), (other, earlier_t)})

print("lockstep%  pair")
for (a, b), hits in sorted(together.items()):
    in_a = sum(1 for s, _ in hits if s == a)
    in_b = sum(1 for s, _ in hits if s == b)
    share = 100 * min(in_a / total[a], in_b / total[b])
    if share >= 50 and min(total[a], total[b]) >= 10:
        print(f"{share:8.0f}  {a} + {b}")`,
        note: 'A pair above 50 % means neither service is really released alone. Look for the cause: a shared table, a shared model library, or a contract changed without versioning. Then decouple the pair or merge it. The 30-minute window and 50 % threshold are starting points to tune.'
      }
    ],

    related: ['architectural-styles', 'ms-service-boundaries', 'ms-communication', 'ms-antipatterns-migration', 'strangler-fig', 'conways-law', 'sd:ecommerce-orders']
  });
})();
