(function () {
  const perDay = (v) => v.svc * v.dep / 5;               // production deploys per working day
  const nice = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(0) : x.toFixed(1));

  SD.register({
    slug: 'ms-operations',
    domain: 10,
    title: 'Running Many Services: Versioning, Pipelines & Sidecars',
    examples: 'Kubernetes, Envoy, Backstage, Spotify',
    tagline: 'What changes when you run a hundred services instead of five: <b>a pipeline per service</b>, changes that are always <b>backward compatible</b>, cross-cutting work moved into <b>sidecars and the platform</b>, a <b>template</b> for new services, and a named <b>owner on call</b> for each one.',
    tldr: {
      problem: 'Splitting an application into many small services does not, by itself, split the daily work of running them. Suppose the services are still released together, a change in one still breaks the services that call it, each one contains its own copy of the encryption and retry code, and nobody knows who owns what. Then you pay the cost of a hundred services and move at the speed of one.',
      idea: 'Give every service its <b>own pipeline</b>: the automated steps that build, test and deploy it. Make every change safe to run next to the old version, in three steps: <b>expand → migrate → contract</b> (add the new form, move everyone over, remove the old form). Move what every service needs into a <b>sidecar</b> (a helper process deployed next to each service) or into the platform. That shared work is mainly encrypted connections with mutual TLS (mTLS: Transport Layer Security where both sides prove who they are), retries, and telemetry (metrics, logs and traces). Start each new service from a <b>template</b> that registers it in a <b>catalog</b> with an owning team and an on-call rota.',
      insight: 'A <b>rolling deploy</b> replaces the copies of a service a few at a time. So during every deploy, <b>old and new versions run at the same time</b>, and other services upgrade whenever they like. "Works with the previous version" is therefore not a courtesy. It is the condition for deploying independently at all.',
      numbers: [
        { v: '3 phases', l: 'expand → migrate → contract ("Parallel Change", martinfowler.com)' },
        { v: '100+ / day', l: 'production deploys at Monzo across 2,100+ services (Monzo blog, 2022)' },
        { v: 'v1.33', l: 'Kubernetes release where native sidecar containers became stable (Kubernetes docs)' }
      ]
    },

    intro: {
      what: 'A <b>microservice</b> system is one application split into many small programs called <b>services</b>, each owned by a team. Each service runs as several copies; in Kubernetes a copy is called a <b>pod</b>. To change a service you <b>deploy</b> a new version of it. The automated steps that build, test and deploy it are called a <b>pipeline</b>.<br><br>Running many services is the day-to-day work of building, releasing, changing and supporting them without the teams getting in each other\'s way. With five services you can coordinate by talking. With a hundred you need four habits.<br><br><b>1. Each service deploys on its own.</b> It has its own pipeline and does not wait for any other service. A deploy replaces pods a few at a time (a <b>rolling deploy</b>), so for a while old and new versions serve together. This overlap is called <b>version skew</b>.<br><br><b>2. Every change works with the previous version.</b> This is called <b>backward compatible</b>. A change that would break callers, such as renaming a field, is done in three safe steps called <b>expand → migrate → contract</b>: add the new field next to the old one, let every reader switch, then remove the old one.<br><br><b>3. Shared plumbing is solved once.</b> Every service needs encrypted connections (TLS, Transport Layer Security), retries and telemetry (metrics, logs and traces). These are called <b>cross-cutting concerns</b>. They are put into a <b>sidecar</b>, a helper process deployed next to each service, or into the platform, so they are not copied into every service.<br><br><b>4. Every service has a known owner.</b> New services start from a <b>template</b> (also called a golden path) that sets up the pipeline, dashboards and alerts, and registers the service in a <b>catalog</b> with its owning team. That team is <b>on call</b>: it gets the alert when the service breaks.<br><br>Why it matters: without these habits, adding services makes every release slower and every incident harder to trace, which is the opposite of why the system was split.',
      analogy: {
        icon: '🏬',
        title: 'Shops in a shopping centre',
        text: 'Each shop opens, restocks and redecorates on its own schedule. The centre provides power, security and fire alarms once, for everyone. A new tenant gets a fitted unit, not a bare plot. And there is a list at the front desk saying who to call for each shop at night. The centre is the platform, the fitted unit is the service template, the list is the catalog. Unlike shops, services depend on each other every second, so a change in one must never surprise its neighbours.'
      },
      problem: 'Forty teams share one release that goes out once a week. Follow one week.<br><br><b>Waiting:</b> a payment fix is ready on Monday. It waits five days, because an unrelated search bug blocks the shared release.<br><b>Breaking:</b> when the release finally goes out, one service has renamed a field in an event (a message other services read). Three services that read the old name crash.<br><b>No owner:</b> at 3 a.m. an alert fires for a service whose authors left last year. Nobody knows who should fix it.<br><br>None of these is a coding mistake. Each is a missing operating rule. The question is: <b>how do many teams ship many services every day without coordinating every change?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Many services, one release',
          text: 'The system was split into services, but they are still built, tested and released together on one shared pipeline. This is often called a <b>release train</b>. It feels safe: everything that goes out was tested as one set. <b>This works until</b> there are enough teams that someone is always blocking the release.',
          scene: {
            nodes: [
              { id: 'a', label: 'Orders team', sub: 'ready Monday', kind: 'team', at: [70, 0] },
              { id: 'b', label: 'Payments team', sub: 'ready Thursday', kind: 'team', at: [350, 0] },
              { id: 'train', label: 'Shared pipeline', sub: 'weekly release', kind: 'compute', at: [210, 110] },
              { id: 'prod', label: 'Production', sub: 'all services at once', kind: 'service', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'train' }, { from: 'b', to: 'train' }, { from: 'train', to: 'prod' }],
            flow: [['a>train', 'b>train'], 'train>prod'],
            badges: { train: ['one release', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Everyone waits, and changes still break',
          text: 'One failing service blocks the whole release. A big release changes many things at once, so failures are hard to trace, and a rollback undoes the work of every team. Each team has also copied its own retry and TLS code, so a security fix means changing every service. <b>This is the problem:</b> the services are separate in code but tied together in how they are released and maintained.',
          scene: {
            nodes: [
              { id: 'a', label: 'Orders team', sub: 'waiting 5 days', kind: 'team', at: [70, 0] },
              { id: 'b', label: 'Payments team', sub: 'test is red', kind: 'team', at: [350, 0] },
              { id: 'train', label: 'Shared pipeline', sub: 'blocked', kind: 'compute', at: [210, 110] },
              { id: 'prod', label: 'Production', sub: 'last week\'s code', kind: 'service', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'train' }, { from: 'b', to: 'train' }, { from: 'train', to: 'prod', dashed: true }],
            flow: [['a>train', 'b>train']],
            err: ['train'], warn: ['a', 'b'],
            badges: { train: ['blocked', 'err'], a: ['fix not shipped', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Own pipelines, compatible changes, shared platform',
          text: 'Each team deploys its service when it is ready. Changes are made in steps that always work with the previous version. The platform supplies the pipeline template and a sidecar for TLS, retries and telemetry, so those are fixed once for everyone. <b>This is the fix because</b> no team has to wait for, or coordinate with, another team in order to release. <b>Choose one shared pipeline instead</b> when one or two teams own a single deployable application: there it is simpler and enough.',
          scene: {
            nodes: [
              { id: 'a', label: 'Orders team', sub: 'ships Monday', kind: 'team', at: [70, 0] },
              { id: 'plat', label: 'Platform', sub: 'template + sidecar', kind: 'policy', at: [210, 0] },
              { id: 'b', label: 'Payments team', sub: 'ships Thursday', kind: 'team', at: [350, 0] },
              { id: 'pa', label: 'Own pipeline', sub: 'orders', kind: 'compute', at: [70, 110] },
              { id: 'pb', label: 'Own pipeline', sub: 'payments', kind: 'compute', at: [350, 110] },
              { id: 'prod', label: 'Production', sub: 'old + new side by side', kind: 'service', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'pa' }, { from: 'b', to: 'pb' }, { from: 'pa', to: 'prod' }, { from: 'pb', to: 'prod' }, { from: 'plat', to: 'prod', dashed: true }],
            flow: ['a>pa', 'pa>prod', 'b>pb', 'pb>prod'],
            ok: ['prod', 'pa', 'pb'],
            badges: { prod: ['no waiting', 'ok'] }
          }
        }
      ],
      usedBy: ['Amazon ("you build it, you run it")', 'Netflix (full cycle developers, paved road)', 'Spotify (golden paths, Backstage)', 'Monzo (thousands of services, one platform)', 'Lyft (Envoy sidecar proxy)', 'Stripe (date-based API versions)'],
      whenToUse: [
        'More than a few teams deploy to the same system and <b>wait on each other</b> to release',
        'The same cross-cutting code (TLS, retries, logging) is <b>copied into every service</b>',
        'New services take weeks to reach production, or nobody can say <b>who owns</b> a running one'
      ],
      whenNot: [
        'One or two teams with one deployable: a single good pipeline is enough (see <a href="ms-monolith-vs-microservices.html">monolith or microservices</a>)',
        'You have no continuous delivery or monitoring yet: build those first, then split',
        'A handful of services: a full <a href="service-mesh.html">service mesh</a> and developer portal cost more than they save'
      ],
      glossary: [
        { term: 'Pipeline', def: 'The automated steps that build, test and deploy a service after a code change.' },
        { term: 'Pod', def: 'One running copy of a service in Kubernetes. A service usually runs several pods.' },
        { term: 'Rolling deploy', def: 'Replacing the copies of a service a few at a time, so the service never stops. Old and new versions serve together while it runs.' },
        { term: 'Canary (progressive delivery)', def: 'Sending a small share of traffic to the new version first, comparing it with the old one, and rolling back automatically if it is worse.' },
        { term: 'Release train', def: 'Many services released together on a fixed schedule. Every change waits for the next departure.' },
        { term: 'Independent deployability', def: 'Being able to release one service to production without releasing or re-testing any other at the same time.' },
        { term: 'Backward compatible', def: 'A new version still works for callers and readers written against the old version.' },
        { term: 'Expand–contract (parallel change)', def: 'Making a breaking change in three safe steps: add the new form, move everyone over, then remove the old form.' },
        { term: 'Version skew', def: 'The period in which different versions of a service, or of its callers, run at the same time.' },
        { term: 'Flag day', def: 'A change that only works if the producer and all its consumers switch at the same moment. To be avoided.' },
        { term: 'Tolerant reader', def: 'A consumer that ignores fields it does not know and does not fail when optional data is missing.' },
        { term: 'Schema registry', def: 'A service that stores the agreed format (schema) of each event and rejects a new format that old readers could not handle.' },
        { term: 'Cross-cutting concern', def: 'Something every service needs in the same way, such as encryption, retries, logging and metrics.' },
        { term: 'Sidecar', def: 'A helper container that runs next to the application in the same pod and handles a shared concern such as proxying or log shipping.' },
        { term: 'TLS and mutual TLS (mTLS)', def: 'Transport Layer Security (TLS) encrypts a connection. In mutual TLS both sides also prove who they are with a certificate.' },
        { term: 'Golden path (paved road)', def: 'The supported, pre-built way to create and run a service; optional to follow, but easier than the alternatives.' },
        { term: 'Service catalog', def: 'A searchable register of every service with its owner, on-call rota, tier, dependencies and links.' },
        { term: 'On call', def: 'Being the person who receives the alert, day or night, and must respond when a service breaks.' },
        { term: 'Change failure rate', def: 'The share of deploys that cause a problem in production and need a fix or a rollback.' }
      ]
    },

    requirements: {
      functional: [
        '<b>One pipeline per service</b>: build, test and deploy it without any other service',
        '<b>Every change is compatible with the previous version</b> (written N−1, where N is the new version), because both run during a rollout and after a rollback',
        '<b>Breaking changes go through expand → migrate → contract</b>, never one step',
        '<b>Cross-cutting concerns are solved once</b>: in a sidecar, the platform, or a thin well-versioned library',
        '<b>New services start from a template</b> that includes pipeline, dashboards, alerts and catalog entry',
        '<b>Every service has one owning team</b> that is on call for it'
      ],
      nonFunctional: [
        'Time from an approved code change (a merge) to production, called lead time, under 1 hour for a normal change (<em>example target</em>)',
        'Zero releases that require two services to deploy at the same moment',
        'New service from template to first production deploy in under 1 day',
        'Fleet-wide security patch rolled out to every service within days, not quarters',
        '100% of running services have an owner and an on-call rota in the catalog',
        'Sidecar overhead budgeted: for example under 100 MB of memory, and a few milliseconds added per call for the slowest 1% of requests (the 99th percentile, p99) (<em>estimate; measure yours</em>)'
      ],
      outOfScope: [
        '<b>Release train for microservices</b>: separate services, but one coordinated release for all of them',
        '<b>Flag-day change</b>: producer and all consumers must switch at the same instant',
        '<b>Large shared library</b> that contains business logic and forces every service to upgrade together',
        '<b>Orphan service</b>: running in production with no team in the catalog',
        '<b>"Golden cage"</b>: one required set of tools with no supported way to do something different'
      ]
    },

    calculator: {
      intro: 'This shows how much release activity a fleet of services produces, and what it means for people. Set how many <b>services</b> you run and how often each one <b>deploys</b>. The first three results show the pace: with the starting values there are 120 production deploys per working day, one every 4 minutes, and 6 of them fail. No human can watch each one, so detecting a bad deploy and rolling it back must be automatic. The fourth result shows how often a change touches an interface that other services depend on. The last two are about sidecars: what they cost in memory, and what they save when one bug must be fixed everywhere. Try this: raise the number of services and watch the last row.',
      inputs: [
        { id: 'svc', label: 'Services', help: 'How many separately deployed services the system has.', min: 10, max: 3000, value: 200, log: true, fmt: 'num' },
        { id: 'dep', label: 'Deploys per service per week', help: 'How often a typical service releases a new version to production.', min: 0.2, max: 20, value: 3, step: 0.1, log: true },
        { id: 'cfr', label: 'Share of deploys that go wrong (change failure rate)', help: 'How many deploys out of 100 cause a problem in production and need a rollback or a fix. Lower is better.', min: 1, max: 30, value: 5, unit: '%' },
        { id: 'contract', label: 'Deploys that change an API or event format', help: 'How many deploys out of 100 change something other services depend on (the contract). Each of these must stay compatible.', min: 1, max: 30, value: 8, unit: '%' },
        { id: 'pods', label: 'Pods per service (average)', help: 'How many running copies a typical service has. Each copy gets its own sidecar.', min: 2, max: 50, value: 6 },
        { id: 'mem', label: 'Sidecar memory per pod', help: 'Memory used by the helper process next to each copy. Lower is cheaper.', min: 10, max: 200, value: 50, unit: 'MB' }
      ],
      outputs: [
        { label: 'Production deploys per working day', help: 'Services × deploys per week ÷ 5 working days. A high number is healthy, provided each deploy is automatic and safe.', fmt: 'raw', f: (v) => nice(perDay(v)) + ' / day' },
        { label: 'Average time between two deploys (8-hour day)', help: 'How often something in production changes. When this is minutes, releases cannot be reviewed by hand.', fmt: 'raw', f: (v) => { const m = 480 / perDay(v); return m >= 1 ? nice(m) + ' min' : Math.round(m * 60) + ' s'; } },
        { label: 'Failed deploys per day to detect and roll back', help: 'Deploys per day × the failure rate. Each one must be noticed and undone, so this is the work that automation has to do.', fmt: 'raw', f: (v) => nice(perDay(v) * v.cfr / 100) + ' / day' },
        { label: 'Interface changes per week · releases if each is done in three steps (expand, migrate, contract)', help: 'How many changes per week could break another service, and the number of small releases needed to make each of them safely.', fmt: 'raw', f: (v) => { const c = v.svc * v.dep * v.contract / 100; return nice(c) + ' · ' + nice(c * 3); } },
        { label: 'Memory used by sidecars across all services', help: 'Services × pods × memory per sidecar. This is the running cost of the sidecar approach. Lower is cheaper.', fmt: 'bytes', f: (v) => v.svc * v.pods * v.mem * 1024 * 1024 },
        { label: 'Releases to fix one bug in shared code: shared library · sidecar', help: 'With a shared library every service must rebuild and release. With a sidecar the platform team rolls out one new version. Fewer is better.', fmt: 'raw', f: (v) => Math.round(v.svc).toLocaleString('en-US') + ' service releases · 1 platform rollout' }
      ],
      note: '<b>How the numbers are worked out.</b> This is simple arithmetic to show scale, not a measurement. A working week is 5 days of 8 hours. The sidecar figure is memory only; a sidecar proxy also uses processor time and adds a little delay to every call, which you must measure yourself. <b>What to notice:</b> the last row is the main argument for moving shared code out of the application. A library fix needs <b>every service to rebuild and release</b>. A sidecar fix is one rollout by the platform team (which still restarts every pod). And at this deploy rate no human can review releases one by one: <b>detection and rollback must be automatic</b>.'
    },

    api: [
      { m: 'YAML', p: 'catalog-info.yaml (in every repo)', d: 'The catalog entry: <code>kind: Component</code>, name, <code>spec.owner</code> (a team, never a person), <code>lifecycle</code>, the APIs it provides and consumes, plus annotations linking the pipeline, dashboards and on-call rota.' },
      { m: 'POLICY', p: 'Compatibility rules for APIs and events', d: 'Allowed without notice: add optional fields, add endpoints, add values to a fixed list (an enum) that consumers must tolerate. Never: remove, rename, change a type or meaning, make an optional field required. A breaking change is done with expand–contract and a published removal date.' },
      { m: 'DOC', p: 'Service template (golden path)', d: 'A scaffold that produces a deployable service in minutes: build file, health endpoints, structured logs, OpenTelemetry, Dockerfile, pipeline, Kubernetes manifests, default alerts, runbook stub, catalog entry.' },
      { m: 'YAML', p: 'Schema registry compatibility mode', d: 'Per event type: <code>BACKWARD</code> (new readers can read old data, so upgrade consumers first) or <code>FULL</code> (old and new can read each other). Checked in the producer\'s pipeline, in the automated build known as continuous integration (CI), before the change is merged. An incompatible format therefore never reaches the message stream.' },
      { m: 'SLO', p: 'Service tier and on-call', d: 'A service level objective (SLO) is a measurable reliability target. A tier from 1 to 3 per service decides the SLO, who is alerted (paged) and how fast. Tier 1: paged at any hour of any day, acknowledged within 5 minutes. Tier 3: a ticket for the next working day. Stored in the catalog, read by the alerting system.' },
      { m: 'RFC', p: 'Deprecation notice', d: 'A written proposal, here called an RFC (request for comments), that states: what is going away, the replacement, the date, who still uses it (from contract tests or usage metrics), and the migration steps. The owning team drives the migration; it does not just announce it.' }
    ],
    dataModel: [
      { name: 'service (catalog entity)', store: 'Service catalog (e.g. Backstage, Postgres)', fields: [['name', 'text', 'pk'], ['owner_team', 'text', 'fk'], ['tier', 'smallint', 'idx'], ['lifecycle', 'experimental|production|deprecated'], ['oncall_rota', 'text'], ['repo_url', 'text'], ['template_version', 'text', 'idx']], note: '<code>template_version</code> shows how far each service has drifted from the golden path, which is what the platform team uses to plan fleet upgrades.' },
      { name: 'api_dependency', store: 'Service catalog', fields: [['consumer', 'text', 'pk'], ['provider', 'text', 'pk'], ['api', 'text', 'pk'], ['api_version', 'text'], ['last_seen', 'timestamptz', 'idx']], note: 'Filled from contract tests, mesh telemetry or traces. It answers "who still calls v1?" before anything is removed.' },
      { name: 'deployment', store: 'Deploy system', fields: [['service', 'text', 'pk'], ['version', 'text (git commit id)', 'pk'], ['environment', 'text', 'pk'], ['started_at', 'timestamptz', 'idx'], ['outcome', 'succeeded|rolled_back|failed'], ['triggered_by', 'text']], note: 'One row per rollout. Source for deploy frequency, lead time and change failure rate per service.' },
      { name: 'deprecation', store: 'Service catalog', fields: [['api', 'text', 'pk'], ['element', 'text', 'pk'], ['replacement', 'text'], ['announced_at', 'date'], ['remove_after', 'date', 'idx'], ['remaining_consumers', 'int']], note: 'The <b>contract</b> phase happens only when <code>remaining_consumers</code> is zero. Without this record the old form is never removed.' }
    ],

    architecture: {
      title: 'One service on the paved road, among hundreds',
      nodes: [
        { id: 'team', label: 'Owning team', sub: 'builds it, runs it', kind: 'team', wide: [95, 0], tall: [70, 0], tip: 'One product team owns the service for its whole life: code, deploys, alerts and on-call.' },
        { id: 'tmpl', label: 'Service template', sub: 'golden path scaffold', kind: 'policy', wide: [290, 0], tall: [210, 0], tip: 'Maintained by the platform team. Creates the repository with pipeline, manifests, telemetry and catalog entry already wired.' },
        { id: 'cat', label: 'Service catalog', sub: 'owner · tier · on-call', kind: 'store', wide: [490, 0], tall: [350, 0], tip: 'The register of every service: who owns it, how critical it is, what it depends on, where its dashboards and runbooks are.' },
        { id: 'oncall', label: 'On-call engineer', sub: 'from the owning team', kind: 'person', wide: [890, 0], tall: [350, 105], tip: 'The alert is routed by looking up the service\'s owner and rota in the catalog.' },
        { id: 'repo', label: 'Service repo', sub: 'code + contract + config', kind: 'compute', wide: [290, 115], tall: [210, 105], tip: 'Everything needed to build and run this one service, including its API or event schema.' },
        { id: 'ci', label: 'Own pipeline', sub: 'build · test · scan', kind: 'compute', wide: [490, 115], tall: [210, 210], tip: 'Runs only this service\'s tests and checks. Nothing here waits for another team\'s service.' },
        { id: 'reg', label: 'Schema registry', sub: 'compatibility check', kind: 'store', wide: [690, 115], tall: [70, 210], tip: 'Rejects an API or event schema that is not compatible with the versions already published.' },
        { id: 'obs', label: 'Telemetry', sub: 'OpenTelemetry', kind: 'store', wide: [890, 115], tall: [350, 210], tip: 'Metrics, logs and traces labelled with service and version, so a canary can be compared with the stable version.' },
        { id: 'gitops', label: 'Deploy controller', sub: 'rolling · canary', kind: 'compute', wide: [490, 230], tall: [210, 315], tip: 'Replaces pods a few at a time and watches health. Old and new versions serve traffic together during the rollout.' },
        { id: 'v2', label: 'orders v42', sub: 'app + Envoy sidecar', kind: 'service', wide: [690, 230], tall: [350, 315], tip: 'The new version. The sidecar proxy handles mTLS, retries, timeouts and telemetry, so the application code does not.' },
        { id: 'v1', label: 'orders v41', sub: 'still serving', kind: 'service', wide: [690, 345], tall: [210, 420], tip: 'The previous version. It keeps running during the rollout and is what a rollback returns to.' },
        { id: 'cons', label: 'Consumers', sub: 'other teams, own pace', kind: 'service', wide: [890, 230], tall: [350, 420], tip: 'Callers and event readers owned by other teams. They upgrade on their own schedule, so they may be older or newer than you expect.' }
      ],
      edges: [
        { from: 'team', to: 'tmpl' },
        { from: 'tmpl', to: 'repo' },
        { from: 'tmpl', to: 'cat', label: 'registers' },
        { from: 'repo', to: 'ci' },
        { from: 'ci', to: 'reg' },
        { from: 'ci', to: 'gitops' },
        { from: 'gitops', to: 'v2' },
        { from: 'gitops', to: 'v1', dashed: true },
        { from: 'cons', to: 'v2' },
        { from: 'cons', to: 'v1' },
        { from: 'v2', to: 'obs' },
        { from: 'obs', to: 'oncall' },
        { from: 'cat', to: 'oncall', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'new', title: 'Normal day: a new service reaches production in a day', tone: 'ok',
        steps: [
          { text: 'A team needs a Refunds service. They run the <b>service template</b>, a ready-made starter kit kept by the platform team, and answer four questions: name, owner, tier (how critical it is) and language.', status: 'correct', flow: ['team>tmpl'], badges: { tmpl: 'name · owner · tier' } },
          { text: 'The template creates the code repository with the build, health checks, tracing, deployment files and pipeline already set up. It also <b>registers the service in the catalog</b> with its owning team and on-call rota. From the first minute, someone is known to be responsible.', status: 'correct', flow: ['tmpl>repo', 'tmpl>cat'], ok: ['repo', 'cat'], badges: { cat: ['owner: team-refunds', 'ok'] }, labels: { v2: { label: 'refunds v1', sub: 'app + Envoy sidecar' } }, hidden: ['v1'] },
          { text: 'The first code change goes through the service\'s own pipeline and deploys. The platform adds the <b>sidecar</b> (a proxy named Envoy) next to the application automatically. Encrypted connections (mTLS), retries and metrics work without the team writing any code for them.', status: 'correct', flow: ['repo>ci', 'ci>gitops', 'gitops>v2'], ok: ['v2'], labels: { v2: { label: 'refunds v1', sub: 'app + Envoy sidecar' } }, hidden: ['v1'], badges: { v2: ['live, day 1', 'ok'] } },
          { text: 'Dashboards and default alerts already exist. If an alert fires, the catalog routes it to the owning team. The team wrote business code only.', status: 'correct', flow: ['v2>obs', 'obs>oncall'], ok: ['oncall'], labels: { v2: { label: 'refunds v1', sub: 'app + Envoy sidecar' } }, hidden: ['v1'], tone: 'ok' },
          { text: '<b>The result:</b> a new service is live in a day, looks like every other service, and has an owner. <b>Choose a template plus a catalog</b> as soon as several teams create services. Keep it optional but the easiest way: teams with a real reason to differ can do so openly. For two or three services it costs more to build than it saves.', status: 'choose', nodes: ['tmpl', 'cat'], hidden: ['v1'], badges: { tmpl: ['easiest way, not the only way', 'info'] } }
        ]
      },
      {
        id: 'ec', title: 'Renaming a field safely, in three steps (expand–contract)', tone: 'ok',
        steps: [
          { text: 'The Orders service wants to replace the field <code>amount</code> with <code>total</code> in an event that other services read. Step 1, <b>expand</b>: version 42 writes <b>both</b> fields. The schema registry, which checks every new format against the old ones, accepts it: adding an optional field breaks no reader.', status: 'correct', flow: ['repo>ci', 'ci>reg', 'ci>gitops', 'gitops>v2'], ok: ['reg'], badges: { reg: ['compatible', 'ok'], v2: 'writes amount + total' } },
          { text: 'During the rollout, version 41 and version 42 both publish events. Old consumers read <code>amount</code>, and both versions still write it. Nothing breaks, and a rollback to version 41 is safe.', status: 'correct', flow: [['cons>v2', 'cons>v1']], ok: ['cons'], badges: { v1: 'writes amount', cons: ['reads amount', 'ok'] } },
          { text: 'Step 2, <b>migrate</b>: each consuming team switches to <code>total</code> in its own release, whenever it suits them. The catalog or the contract tests show who is still reading the old field.', status: 'correct', flow: ['cons>v2'], badges: { cons: 'reads total', cat: ['1 consumer left', 'warn'] }, nodes: ['cat'] },
          { text: 'Step 3, <b>contract</b>: when no deployed consumer reads <code>amount</code> any more, a later release stops writing it. That is three small releases, with no coordination meeting and no moment when everyone must switch together (a flag day).', status: 'correct', flow: ['repo>ci', 'ci>gitops', 'gitops>v2'], ok: ['v2', 'cat'], labels: { v2: { label: 'orders v47', sub: 'app + Envoy sidecar' }, v1: { label: 'orders v46', sub: 'still serving' } }, badges: { v2: ['writes total only', 'ok'], cat: ['0 consumers left', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose expand–contract</b> for every breaking change between services inside your company: it costs three small releases and never breaks anyone. <b>Choose a new API version</b> (v2 running next to v1) for outside clients that you cannot move yourself, and set the date for removing v1 at the start.', status: 'choose', nodes: ['reg', 'cat'], badges: { reg: ['add → move → remove', 'info'] } }
        ]
      },
      {
        id: 'break', title: 'Renaming a field in one step', tone: 'err',
        steps: [
          { text: 'A developer renames <code>amount</code> to <code>total</code> in one code change. The format check is not switched on for this event stream, so the pipeline passes. Nothing warns anyone.', status: 'problem', flow: ['repo>ci', 'ci>gitops'], hidden: ['reg'], badges: { ci: 'green' } },
          { text: 'The rollout starts. Half the pods are version 42 and write <code>total</code>. Half are version 41 and write <code>amount</code>. The consumers only read <code>amount</code>, so <b>every second message fails</b>. This is wrong, and it happens even if both teams agreed on the change.', status: 'wrong', flow: ['gitops>v2', ['cons>v2', 'cons>v1']], hidden: ['reg'], err: ['cons'], warn: ['v2'], badges: { cons: ['50% errors', 'err'] }, tone: 'err' },
          { text: 'The rollout completes, and now <b>every</b> message fails. The consumer teams did not deploy anything. From their side the system simply broke.', status: 'wrong', flow: ['cons>v2', 'v2>obs', 'obs>oncall'], hidden: ['reg', 'v1'], err: ['cons', 'oncall'], badges: { oncall: ['paged: 3 teams', 'err'] }, tone: 'err' },
          { text: 'A rollback stops new damage, but events already written with <code>total</code> stay in the stream and still fail when they are read. A one-step breaking change cannot be fully undone.', status: 'problem', flow: ['gitops>v1'], warn: ['v1'], badges: { v1: ['rolled back', 'warn'], cons: ['poison messages', 'warn'] }, tone: 'warn' },
          { text: 'The fix: switch on the <b>compatibility check in the pipeline</b> for every event format, so the breaking change fails before it is merged. And write consumers as <b>tolerant readers</b>: they ignore fields they do not know.', status: 'fix', flow: ['repo>ci', 'ci>reg'], err: ['reg'], badges: { reg: ['incompatible: rejected', 'ok'] }, tone: 'ok' },
          { text: '<b>A one-step rename or removal is never the right choice</b> for an interface another service uses, however well the teams coordinate. Old and new pods always run together during a rollout. Use the three steps of the previous scenario instead.', status: 'choose', nodes: ['reg', 'cons'], badges: { reg: ['check every format', 'info'] } }
        ]
      },
      {
        id: 'fleet', title: 'One security fix for 300 services', tone: 'warn',
        steps: [
          { text: 'A security flaw is found in the TLS (encryption) handling that every service uses. There are 300 services owned by 40 teams, and all are exposed until they are fixed.', status: 'problem', nodes: ['v2', 'v1', 'cons'], warn: ['v2', 'v1', 'cons'], badges: { cons: ['300 services', 'warn'] } },
          { text: 'If TLS lives in a <b>shared library</b> built into each service, every service must update the library, rebuild and release. That is 300 pull requests (PRs), which are proposed code changes, spread over the to-do lists of 40 teams. The slowest team decides how long the company stays exposed.', status: 'tradeoff', flow: ['repo>ci', 'ci>gitops'], warn: ['repo'], labels: { v2: { label: 'orders v42', sub: 'app + TLS library' } }, badges: { repo: ['× 300 PRs', 'warn'] }, tone: 'warn' },
          { text: 'If TLS lives in the <b>sidecar</b>, the platform team releases one new proxy version and the deploy controller restarts the pods gradually. No application code changes. This is the fix that scales.', status: 'fix', flow: ['gitops>v2', 'gitops>v1'], ok: ['v2', 'v1'], badges: { gitops: 'new proxy image', v2: ['sidecar patched', 'ok'] } },
          { text: 'Some things must stay in a library. For those, drive the change <b>from the centre</b>: the platform team opens and merges the 300 changes with automation, and follows progress through the <code>template_version</code> recorded for each service in the catalog.', status: 'fix', flow: ['tmpl>repo', 'tmpl>cat'], ok: ['cat'], badges: { cat: ['291 / 300 done', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose a sidecar or the platform</b> for network concerns (TLS, retries, timeouts, telemetry), above all when services are written in several languages. <b>Choose a thin shared library</b> for things that need knowledge of the application. <b>Never</b> let each service keep its own copy: every copy drifts, and a fix becomes 300 different changes.', status: 'choose', nodes: ['v2', 'tmpl'], badges: { v2: ['shared work: solve once', 'info'] } }
        ]
      },
      {
        id: 'orphan', title: 'An alert for a service nobody owns', tone: 'err',
        steps: [
          { text: 'At 03:10 an alert fires for <code>coupon-sync</code>. It was written two years ago by a team that has since been reorganised.', status: 'problem', flow: ['v2>obs'], err: ['v2'], labels: { v2: { label: 'coupon-sync v9', sub: 'no template, no sidecar' } }, hidden: ['v1', 'tmpl'], badges: { v2: ['error rate 40%', 'err'] } },
          { text: 'The catalog has no entry for it, so the alert goes to a general channel. Whoever sees it has no runbook (written repair steps), no dashboard link and no idea what calls this service. This is wrong: a running service without an owner cannot be repaired quickly.', status: 'wrong', flow: ['obs>oncall'], err: ['cat', 'oncall'], labels: { v2: { label: 'coupon-sync v9', sub: 'no template, no sidecar' } }, hidden: ['v1', 'tmpl'], badges: { cat: ['no owner', 'err'], oncall: ['who is this?', 'err'] }, tone: 'err' },
          { text: 'Fix the rule, not only this night: <b>nothing deploys without an owner in the catalog</b>. The pipeline checks the entry before a deploy, and the alert system reads it to find whom to call.', status: 'fix', flow: ['ci>gitops'], nodes: ['cat'], ok: ['cat'], hidden: ['v1'], badges: { cat: ['owner required', 'ok'] } },
          { text: 'When teams change, ownership is handed over on purpose, or the service is switched off. A report every quarter lists services with no recent deploy, no owner or an old template.', status: 'fix', flow: ['cat>oncall'], ok: ['oncall', 'team'], nodes: ['team'], hidden: ['v1'], badges: { oncall: ['clear rota', 'ok'] }, tone: 'ok' },
          { text: '<b>Always choose "the owning team is on call for its service"</b>: the people who can fix the code hear about the problem first. Choose a central operations team only for the shared platform itself. <b>Never</b> leave a service running without an owner in the catalog.', status: 'choose', nodes: ['team', 'cat', 'oncall'], hidden: ['v1'], badges: { cat: ['one owner per service', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'There are four separate decisions. For each one ask: <b>can a team do this without waiting for, or surprising, another team?</b>', status: 'choose', nodes: ['team', 'ci', 'v2', 'cat'] },
          { text: '<b>How to release:</b> choose a pipeline per service. Add a canary with automatic rollback once there are many deploys a day. Choose one shared release only when one or two teams own a single application.', status: 'correct', flow: ['repo>ci', 'ci>gitops', 'gitops>v2'], ok: ['ci', 'gitops'], badges: { ci: ['one per service', 'ok'] }, tone: 'ok' },
          { text: '<b>How to make a breaking change:</b> choose expand–contract inside the company. Choose a new API version only for outside clients you cannot move, with a removal date. Check every format change automatically in the pipeline.', status: 'correct', flow: ['ci>reg', ['cons>v2', 'cons>v1']], ok: ['reg', 'cons'], badges: { reg: ['always compatible', 'ok'] }, tone: 'ok' },
          { text: '<b>Where shared plumbing lives:</b> choose a sidecar or the platform for TLS, retries and telemetry. Choose a thin library for what needs application knowledge. The sidecar costs memory and a small delay per call, so measure it.', status: 'correct', flow: ['gitops>v2', 'v2>obs'], ok: ['v2'], badges: { v2: ['patched centrally', 'ok'] }, tone: 'ok' },
          { text: '<b>How services start and who owns them:</b> choose an optional template that registers every service in a catalog, with one owning team on call. Make only the safety items compulsory: an owner, encryption and audit records.', status: 'correct', flow: ['team>tmpl', 'tmpl>repo', 'tmpl>cat', 'obs>oncall'], ok: ['cat', 'oncall'], badges: { cat: ['owner known', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> one release for all services; a rename or removal in one step; the same plumbing copied into every service; a large shared library that holds business logic; a service in production with no owner. Each one makes teams wait for each other or breaks them by surprise.', status: 'wrong', nodes: ['gitops', 'cons', 'oncall'], err: ['cons'], badges: { cons: ['never break readers', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are deciding how about 200 services owned by 30 teams are released and maintained. Each row is one real operating choice: how releases go out, how breaking changes are made, where shared code lives, and how new services start. Pick one option in each row, then read the diagram, the meters and the verdict. A long green bar is good and a short red bar is bad. The meter values are <em>illustrative</em> judgements, not measurements.',
      meterHelp: {
        'Lead time to production': 'How long a finished change waits before users get it. A longer bar means a shorter wait.',
        'Deploy independence': 'Whether one service can be released without releasing others at the same time. Higher is better.',
        'Damage from a bad change': 'How much breaks when a bad version goes out. A longer bar means less damage.',
        'Fleet-wide upgrade effort': 'How much work it is to fix one thing in every service, such as a security bug. A shorter bar means more work.',
        'Runtime overhead': 'Extra memory and delay that the choice adds to every running service. A longer bar means less overhead.',
        'Cognitive load per team': 'How much a team must know and maintain besides its business code. A shorter bar means more load.'
      },
      controls: [
        { id: 'rel', label: 'How releases go out (release unit)', hint: 'What gets deployed together in one go.', type: 'seg', value: 'prog', options: [
          { v: 'train', l: 'Release train (all together)', hint: 'All services are released together on a schedule. Everything is tested as one set. Every change waits for the slowest one, and a rollback undoes everyone\'s work.' },
          { v: 'per', l: 'Pipeline per service', hint: 'Each service deploys on its own when it is ready. No waiting for others. Each deploy goes to all users at once.' },
          { v: 'prog', l: 'Per service + canary', hint: 'As before, but the new version first gets a small share of traffic and is rolled back automatically if it is worse. Limits the damage. Needs good metrics.' }] },
        { id: 'compat', label: 'How breaking changes are made', hint: 'What you do when an API or event must change in a way old callers cannot handle.', type: 'seg', value: 'ec', options: [
          { v: 'break', l: 'Change and coordinate', hint: 'Change it in one step and ask the other teams to deploy at the same time. Looks quick. Fails during the rollout, because old and new copies run together.' },
          { v: 'ver', l: 'New API version (v1 + v2)', hint: 'Publish a second version next to the first. A clean break for callers. Two versions to run and test until someone removes the old one.' },
          { v: 'ec', l: 'Expand–contract', hint: 'Add the new form, move every reader over, then remove the old form. Never breaks anyone. Costs three small releases.' }] },
        { id: 'cross', label: 'Where TLS, retries and telemetry live', hint: 'The shared plumbing every service needs: encryption, retries, metrics and logs.', type: 'seg', value: 'side', options: [
          { v: 'copy', l: 'Each service\'s own code', hint: 'Every team writes its own. No shared dependency and no overhead. Every copy differs, so one fix is a different change in every service.' },
          { v: 'lib', l: 'Shared library', hint: 'One library built into each service. Fast, with no extra process. One library per language, and each team must upgrade and re-release.' },
          { v: 'side', l: 'Sidecar / platform', hint: 'A helper process next to each copy does it for any language and is upgraded centrally. Costs memory and a small delay per call.' }] },
        { id: 'path', label: 'How a new service starts', hint: 'What a team gets when it creates a service, and how the service becomes known.', type: 'seg', value: 'tmpl', options: [
          { v: 'none', l: 'Every team invents it', hint: 'Each team sets up its own pipeline, logging and alerts. Full freedom. Weeks of repeated work, and no two services look alike.' },
          { v: 'tmpl', l: 'Template + catalog (optional)', hint: 'A ready-made starter kit that also registers the service and its owner. Fast and uniform, and teams may still differ when they have a reason.' },
          { v: 'mandate', l: 'One mandated stack', hint: 'Everyone must use the same tools. Most uniform. Teams with a real need to differ work around it, out of sight.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const R = s.rel, C = s.compat, X = s.cross, P = s.path;
        const lead = { train: 0.2, per: 0.75, prog: 0.8 }[R] + { break: -0.15, ver: 0, ec: 0.03 }[C] + { none: -0.1, tmpl: 0.08, mandate: 0.05 }[P];
        const indep = { train: 0.12, per: 0.8, prog: 0.85 }[R] + { break: -0.4, ver: 0, ec: 0.06 }[C] + { copy: 0, lib: -0.1, side: 0.03 }[X];
        const blast = { train: 0.25, per: 0.55, prog: 0.88 }[R] + { break: -0.3, ver: 0, ec: 0.05 }[C];
        const fleet = { copy: 0.1, lib: 0.45, side: 0.85 }[X] + { none: -0.08, tmpl: 0.08, mandate: 0.1 }[P];
        const over = { copy: 0.9, lib: 0.85, side: 0.55 }[X];
        const cog = { none: 0.25, tmpl: 0.82, mandate: 0.6 }[P] + { copy: -0.15, lib: 0, side: 0.08 }[X] + { break: -0.05, ver: -0.1, ec: 0 }[C];
        const metrics = [
          { k: 'Lead time to production', v: lead >= 0.7 ? 'under an hour' : lead >= 0.4 ? 'hours to a day' : 'days: wait for the train', s: clamp(lead) },
          { k: 'Deploy independence', v: indep >= 0.7 ? 'any service, any time' : indep >= 0.4 ? 'mostly, with some lockstep releases' : 'services must ship together', s: clamp(indep) },
          { k: 'Damage from a bad change', v: blast >= 0.75 ? 'a few % of traffic, auto rollback' : blast >= 0.45 ? 'one service, manual rollback' : 'many services at once', s: clamp(blast) },
          { k: 'Fleet-wide upgrade effort', v: fleet >= 0.75 ? 'one platform rollout' : fleet >= 0.4 ? 'a dependency bump in every repo' : 'a different fix in every repo', s: clamp(fleet), hint: 'lower bar = more work' },
          { k: 'Runtime overhead', v: X === 'side' ? 'extra proxy per pod: memory + a hop' : 'in-process: almost none', s: clamp(over) },
          { k: 'Cognitive load per team', v: cog >= 0.7 ? 'low: focus on business code' : cog >= 0.45 ? 'moderate' : 'high: every team runs its own platform', s: clamp(cog), hint: 'lower bar = more load' }
        ];
        const notes = [];
        if (R === 'train') notes.push('A release train gives up the main benefit of separate services. Every change waits for the slowest one, and a rollback undoes everybody\'s work.');
        if (R === 'per') notes.push('Without a canary every deploy goes to 100% of the traffic at once. At hundreds of deploys a day, rollback has to be automatic.');
        if (C === 'break') notes.push('Even with perfect coordination, old and new pods run together during a rolling deploy, so a one-step breaking change fails some requests for the length of the rollout.');
        if (C === 'ver') notes.push('A new API version is the right tool for external clients you cannot migrate. Internally it leaves two versions to run and test until someone removes v1; set that date up front.');
        if (C === 'ec') notes.push('Expand–contract costs three small releases and needs to know who still uses the old form: contract tests or usage metrics per field.');
        if (X === 'copy') notes.push('Each copy drifts. A fleet-wide fix becomes a different change in every repository.');
        if (X === 'lib') notes.push('A thin, stable library is fine for one language. When services are written in several languages you maintain it once per language, and upgrades depend on every team\'s to-do list.');
        if (X === 'side') notes.push('A sidecar works for any language and upgrades without application releases. It costs memory and a proxy hop per call, and the platform team must run it well. See <a href="service-mesh.html">service mesh</a>.');
        if (P === 'none') notes.push('With no golden path, each new service repeats weeks of pipeline, logging and alert setup, and no two look alike when you are on call.');
        if (P === 'mandate') notes.push('A required stack removes choice, and also the way out. Teams with a real need to differ will work around it, outside the catalog.');
        let verdict;
        if (R === 'train') verdict = '❌ <b>Bad for any system with many teams.</b> Many services but one release: every change waits for the slowest one, and you pay for microservices while moving at the speed of a single application. <b>To fix it:</b> choose "Pipeline per service" or "Per service + canary".';
        else if (C === 'break') verdict = '❌ <b>Bad for every system that deploys without downtime.</b> Old and new copies run together during a rollout, so a one-step breaking change fails requests even when the teams coordinate perfectly. <b>To fix it:</b> choose "Expand–contract" (or "New API version" for outside clients).';
        else if (X === 'copy' && P === 'none') verdict = '⚠ <b>Acceptable for about 10 services, bad for 200.</b> Every team builds and maintains its own plumbing and set-up, and at this size the repeated work becomes the main cost. <b>To fix it:</b> move the plumbing to a "Shared library" or "Sidecar / platform", and offer a "Template + catalog".';
        else if (R === 'prog' && C === 'ec' && X === 'side' && P === 'tmpl') verdict = '✅ <b>Good for a large system with many teams.</b> Independent pipelines with canaries, changes that are always compatible, plumbing solved once in the platform, and a template that teams choose because it is the easiest way. The cost is a platform team to build and run all of this.';
        else if (P === 'mandate') verdict = '👍 <b>Good for uniformity, risky for teams with unusual needs.</b> One required set of tools is efficient, but teams that really need something different will work around it, outside the catalog. <b>To fix it:</b> choose "Template + catalog (optional)", or add a supported way to differ and make its cost clear.';
        else verdict = '👍 <b>Good enough to run.</b> Nothing here blocks independent deploys. Look at the shortest bar above: that is where the next platform work should go.';
        const hide = [];
        if (P === 'none') hide.push('tmpl', 'cat');
        if (C === 'break') hide.push('reg');
        if (R === 'train') hide.push('v1');
        const flow = [];
        if (P !== 'none') flow.push('team>tmpl', 'tmpl>repo'); else flow.push('team>repo');
        flow.push('repo>ci');
        if (C !== 'break') flow.push('ci>reg');
        flow.push('ci>gitops', 'gitops>v2', 'cons>v2', 'v2>obs', 'obs>oncall');
        const labels = {
          ci: R === 'train' ? { label: 'Shared pipeline', sub: 'all services together' } : { label: 'Own pipeline', sub: 'build · test · scan' },
          gitops: R === 'train' ? { label: 'Release train', sub: 'weekly, everything' } : R === 'per' ? { label: 'Deploy controller', sub: 'rolling update' } : { label: 'Deploy controller', sub: 'canary + auto rollback' },
          v2: { label: 'orders v42', sub: X === 'side' ? 'app + Envoy sidecar' : X === 'lib' ? 'app + shared library' : 'app + own retry code' },
          reg: C === 'ver' ? { label: 'API versions', sub: 'v1 and v2 both live' } : { label: 'Schema registry', sub: 'compatibility check' }
        };
        const badges = {};
        if (R === 'train') badges.gitops = ['everyone waits', 'err'];
        if (R === 'prog') badges.gitops = ['5% → 100%', 'ok'];
        if (C === 'break') badges.cons = ['breaks mid-rollout', 'err'];
        if (X === 'side') badges.v2 = ['patched centrally', 'ok'];
        if (X === 'copy') badges.v2 = ['200 copies', 'warn'];
        if (P === 'none') badges.oncall = ['owner unknown', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: (R === 'train' ? ['gitops'] : []).concat(C === 'break' ? ['cons'] : []),
          warn: (X === 'copy' ? ['v2'] : []).concat(P === 'none' ? ['oncall'] : []),
          ok: (C === 'ec' ? ['reg'] : []).concat(P === 'tmpl' ? ['cat'] : []),
          hot: R === 'train' ? ['ci'] : []
        };
      }
    },

    widget: {
      title: 'Version skew lab: roll out a field rename',
      caption: 'Two services with four pods (running copies) each. The <b>producer</b> writes messages and the <b>consumer</b> reads them. They are deployed <b>independently</b>. The producer wants to rename the field <code>amount</code> to <code>total</code>. Each service has three versions: producer v1 writes <code>amount</code>, v2 writes both, v3 writes only <code>total</code>; consumer v1 reads <code>amount</code>, v2 reads either, v3 reads only <code>total</code>. Pick a version for a service and it rolls out one pod at a time while messages keep flowing. Green dots are messages that were read, red dots are messages that failed. The grid shows which writer and reader versions can work together. Try this order: roll the producer straight to <b>v3</b>. Messages start failing during the rollout and all fail at the end: this is the wrong way, a one-step breaking change. Press Reset and do it the right way: producer to v2 (<b>expand</b>), consumer to v2 (<b>migrate</b>), then producer to v3 (<b>contract</b>). No new message fails. The hint under the picture and the log tell you after each step whether it was safe.'
    },

    realWorld: {
      intro: 'The practices on this page come from companies that reached hundreds or thousands of services and wrote down what they had to build around them.',
      timeline: [
        { when: '2006', who: 'Werner Vogels (Amazon)', title: '"You build it, you run it"', text: 'In an ACM Queue interview with Jim Gray, Amazon\'s CTO describes giving developers operational responsibility for their services. The phrase "you build it, you run it" is widely quoted from this conversation and became the ownership model most microservice organisations copy.', src: 0 },
        { when: '2014', who: 'martinfowler.com', title: 'Parallel Change (expand and contract)', text: 'Defines the pattern for making a backward-incompatible interface change safely in three phases: <b>expand</b>, <b>migrate</b>, <b>contract</b>. It notes that migrating external clients is usually the longest phase, and that skipping the contract phase can leave you worse off than before.', src: 1 },
        { when: '2016–2018', who: 'Lyft · CNCF', title: 'Envoy: the sidecar proxy', text: 'Envoy was built at Lyft and open-sourced in 2016. Running it next to every service put networking features in one out-of-process component that works for any language. CNCF announced Envoy\'s graduation in November 2018.', src: 12 },
        { when: '2017', who: 'Stripe', title: 'API versioning with date-named versions', text: 'Stripe describes keeping every API version since 2011 compatible. Versions are named by release date; internally, a request is processed by current code and the response is walked back through small <b>version change modules</b> until it matches the caller\'s pinned version.', src: 2 },
        { when: '2018', who: 'Netflix', title: 'Full cycle developers', text: 'Netflix\'s Edge Engineering describes teams that design, build, test, deploy, operate and support their own services, made practical by centralised tooling. InfoQ\'s report notes the link to Vogels\' model and that teams may leave the "paved road" when they need to.', src: 3 },
        { when: '2020', who: 'Spotify', title: 'Golden paths and Backstage', text: 'Spotify describes <b>golden paths</b> as its answer to fragmented tools and practices: an opinionated, supported way to build each kind of software. In March 2020 it open-sourced <b>Backstage</b>, its developer portal with a software catalog and templates.', src: 5 },
        { when: '2020', who: 'Uber', title: 'Domain-Oriented Microservice Architecture', text: 'With about 2,200 critical microservices, Uber grouped services into <b>domains</b> with a single gateway per domain, organised in layers, so that teams depend on a few stable domain interfaces instead of thousands of individual services.', src: 10 },
        { when: '2022–2024', who: 'Monzo', title: 'Thousands of services on one platform', text: 'Monzo reported deploying to production over 100 times a day in 2022, across more than 2,100 services, with automated rollbacks added through Argo Rollouts. A 2024 post explains how one team centrally drives migrations (such as a tracing library change) across 2,800 services instead of handing the work to each owner.', src: 7 },
        { when: '2023–2025', who: 'Kubernetes', title: 'Native sidecar containers', text: 'Kubernetes added first-class sidecars in v1.28: an init container with <code>restartPolicy: Always</code> starts before the application containers and is stopped after them. The feature is stable as of v1.33, which fixes long-standing start-up and shutdown ordering problems for proxies.', src: 8 }
      ],
      lessons: [
        'Independent deploys require <b>compatible changes</b>; the two cannot be separated.',
        'Solve plumbing <b>once</b>: sidecar or platform first, thin library second, copy-paste never.',
        'A golden path wins by being <b>easier</b>, not by being mandatory.',
        'Fleet-wide migrations work when <b>one team drives them</b> with automation.',
        'No owner in the catalog, <b>no deploy</b>.'
      ],
      sources: [
        { title: 'A Conversation with Werner Vogels', url: 'https://queue.acm.org/detail.cfm?id=1142065', pub: 'ACM Queue, 2006' },
        { title: 'Parallel Change', url: 'https://www.martinfowler.com/bliki/ParallelChange.html', pub: 'martinfowler.com bliki' },
        { title: 'APIs as infrastructure: future-proofing Stripe with versioning', url: 'https://stripe.com/blog/api-versioning', pub: 'Stripe blog, 2017' },
        { title: 'Full Cycle Developers at Netflix: from Mindsets to Self-Service Tooling', url: 'https://www.infoq.com/news/2018/06/netflix-full-cycle-developers/', pub: 'InfoQ, June 2018 (reporting the Netflix Tech Blog)' },
        { title: 'What the Heck is Backstage Anyway?', url: 'https://engineering.atspotify.com/2020/3/what-the-heck-is-backstage-anyway', pub: 'Spotify Engineering, March 2020' },
        { title: 'How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem', url: 'https://engineering.atspotify.com/2020/8/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem', pub: 'Spotify Engineering, August 2020' },
        { title: 'How we deploy to production over 100 times a day', url: 'https://monzo.com/blog/2022/05/16/how-we-deploy-to-production-over-100-times-a-day', pub: 'Monzo, May 2022' },
        { title: 'How we run migrations across 2,800 microservices', url: 'https://monzo.com/blog/how-we-run-migrations-across-2800-microservices', pub: 'Monzo, 2024' },
        { title: 'Sidecar Containers', url: 'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/', pub: 'Kubernetes documentation' },
        { title: 'Schema Evolution and Compatibility', url: 'https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html', pub: 'Confluent documentation' },
        { title: 'Introducing Domain-Oriented Microservice Architecture', url: 'https://www.uber.com/blog/microservice-architecture/', pub: 'Uber Engineering, 2020' },
        { title: 'Protocol Buffers Language Guide (proto3): updating a message type', url: 'https://protobuf.dev/programming-guides/proto3/', pub: 'protobuf.dev' },
        { title: 'CNCF announces Envoy graduation', url: 'https://www.cncf.io/announcements/2018/11/28/cncf-announces-envoy-graduation/', pub: 'CNCF, November 2018' },
        { title: 'Argo Rollouts at scale: Bringing Automated Rollbacks to 2,100+ services at Monzo', url: 'https://monzo.com/blog/2022/11/02/argo-rollouts-at-scale', pub: 'Monzo, November 2022' },
        { title: 'Kubernetes v1.28: Introducing native sidecar containers', url: 'https://kubernetes.io/blog/2023/08/25/native-sidecar-containers', pub: 'Kubernetes blog, August 2023' },
        { title: 'Full Cycle Developers at Netflix — Operate What You Build', url: 'https://netflixtechblog.com/full-cycle-developers-at-netflix-a08c31f83249', pub: 'Netflix Technology Blog, 2018 (the primary post InfoQ reports on)' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Breaking change', '<b>Expand–contract</b>: one API, three compatible releases', '<b>New major version</b> (v2 next to v1): clean break, two versions to run', 'Expand–contract inside the company; a new version for external clients you cannot move, with a removal date'],
        ['Event compatibility mode', '<b>BACKWARD</b>: readers with the new format can still read old data; upgrade consumers first', '<b>FORWARD / FULL</b>: readers with the old format can read new data; producers can go first (FULL means both directions)', 'BACKWARD when consumers may replay old events; FULL when you cannot control deploy order at all'],
        ['Cross-cutting concerns', '<b>Sidecar / platform</b>: any language, upgraded centrally; costs memory and a hop', '<b>Shared library</b>: in-process, fast; one per language, upgraded by each team', 'Sidecar for network concerns when services are written in several languages; a thin library for what needs knowledge of the application (see <a href="container-patterns.html">container patterns</a>)'],
        ['Repository layout', '<b>Repo per service</b>: clear ownership and pipelines, harder cross-cutting changes', '<b>Monorepo</b> (one repository for all services): one change can update many services at once, with one set of tools; needs build tooling to keep a pipeline per service', 'Either works. What matters is that the <b>deploy</b> stays per service'],
        ['Golden path', '<b>Optional but best supported</b>: teams choose it because it is easier', '<b>Mandatory</b>: uniform fleet, no escape for real exceptions', 'Optional by default; mandate only the few things that are about safety (ownership, TLS, audit)'],
        ['On-call', '<b>Owning team</b> ("you build it, you run it"): fast feedback into the code', '<b>Central operations or site reliability engineering (SRE) team</b>: specialists, but far from the code', 'Owning team for its services; the platform or reliability team on call for the shared platform itself']
      ]
    },
    failures: [
      { f: 'Two services can only be deployed together (lockstep releases)', detect: 'Release notes say "deploy A and B at the same time"; rollbacks need both', fix: 'Split the change with expand–contract; add a contract test and a registry check so the coupled change cannot merge.' },
      { f: 'Breaking change during a rolling deploy', detect: 'Error rate rises in proportion to rollout progress, then recovers or stays high', fix: 'Every version must work with the previous version (N−1) on both sides; test "old reader with new writer" and "new reader with old writer" in the automated build (continuous integration, CI).' },
      { f: 'The contract phase never happens', detect: 'Deprecated fields and v1 endpoints live for years; nobody knows if they are used', fix: 'Record each deprecation with a date and consumer count; track field-level usage; the owning team migrates the last consumers itself.' },
      { f: 'Shared library forces a fleet-wide upgrade', detect: 'A library release needs all services on the same version; two libraries each demand a different version of a third one (a diamond dependency conflict)', fix: 'Keep libraries small and backward compatible; keep business data types out of them; move network concerns to a sidecar.' },
      { f: 'Sidecar lifecycle bugs', detect: 'Requests fail at pod start or shutdown; Jobs never finish because the proxy keeps running', fix: 'Use native sidecars (init container with <code>restartPolicy: Always</code>) so the proxy starts first and stops last.' },
      { f: 'Services with no owner (orphans) and services nobody uses or updates (zombies)', detect: 'Alerts with no clear owner; services with no deploy for a year', fix: 'Catalog entry with owner required to deploy; quarterly ownership review; retire what nobody will own.' },
      { f: 'Template drift', detect: 'Services created from the template two years ago lack today\'s defaults', fix: 'Version the template; record the version per service; push updates as automated pull requests.' }
    ],

    interview: [
      { q: 'What changes operationally when you go from 5 services to 200?', a: '<ul><li><b>Releases</b>: hundreds of deploys a day, so each service needs its own automated pipeline with automatic rollback. Nobody can approve them by hand.</li><li><b>Compatibility</b>: some version of everything is always mid-rollout, so every change must work with the previous version.</li><li><b>Duplication</b>: encryption (TLS, Transport Layer Security), retries, logging and metrics multiplied by 200 must move into a platform or sidecar.</li><li><b>Knowledge</b>: no one knows all the services. You need a catalog with owners, dependencies and on-call.</li><li><b>Consistency</b>: without a template, 200 services are built 200 ways and on-call becomes guesswork.</li></ul><p>In short, you need a platform and rules that replace coordination between people.</p>', lvl: 'core' },
      { q: 'What does "independently deployable" require in practice?', a: '<p>A service is independently deployable if you can release it to production <b>without releasing, re-testing or notifying</b> any other service. That needs:</p><ul><li>its own pipeline and artefact;</li><li>its own data (no shared tables that force joint schema changes);</li><li>backward-compatible API and event changes;</li><li>tests that do not need the whole system (component and contract tests);</li><li>rollouts that tolerate old and new versions side by side.</li></ul><p>A quick test: look at the last ten releases. If several say "deploy with service X", you have a distributed monolith, whatever the diagram shows.</p>', lvl: 'core' },
      { q: 'Explain expand–contract with a concrete example.', a: '<p>Goal: rename event field <code>amount</code> to <code>total</code>.</p><ol><li><b>Expand</b>: the producer writes both <code>amount</code> and <code>total</code>. Old consumers are unaffected.</li><li><b>Migrate</b>: each consumer changes to read <code>total</code> (ideally falling back to <code>amount</code> for old messages) and deploys when it likes.</li><li><b>Contract</b>: when no deployed consumer reads <code>amount</code>, and old messages have aged out or been handled, the producer stops writing it.</li></ol><p>Each step is a normal, reversible release. The pattern is called Parallel Change on Martin Fowler\'s site. The hard parts are knowing who still uses the old form and actually doing step 3. The same three steps apply to database columns; see <a href="zero-downtime-migrations.html">zero-downtime migrations</a>.</p>', fu: 'How do you know when it is safe to contract?', lvl: 'core' },
      { q: 'How do you version an HTTP or gRPC API, and when do you create a v2?', a: '<p>First choice: <b>do not version; evolve compatibly</b>. Add optional fields and new methods; never remove, rename or change meaning. Clients must be tolerant readers.</p><p>When a real break is unavoidable:</p><ul><li><b>Path or package version</b> (<code>/v2/orders</code>, <code>shop.orders.v2</code>): simple and visible; whole-API granularity.</li><li><b>Header or media-type version</b>: keeps URLs stable; harder to see and test.</li><li><b>Date-pinned versions</b> (Stripe): each client is pinned to the version it first used; the server transforms responses backwards through small compatibility modules.</li></ul><p>I create a v2 only for external or uncontrollable clients, and I set v1\'s end date and usage tracking on the same day. Inside the company, expand–contract is cheaper. In Protobuf, never reuse or renumber a field tag; mark removed ones <code>reserved</code>.</p>', lvl: 'core' },
      { q: 'Backward versus forward compatibility for events: which side deploys first?', a: '<p><b>Backward compatible</b>: a consumer using the <b>new</b> schema can read data written with the <b>old</b> one. So upgrade <b>consumers first</b>, then producers. This is the Confluent Schema Registry default (<code>BACKWARD</code>) and it matters for Kafka because consumers may re-read old events.</p><p><b>Forward compatible</b>: a consumer on the <b>old</b> schema can read data written with the <b>new</b> one. Producers can go first.</p><p><b>Full</b> means both, so order does not matter: in Avro or Protobuf, that is adding or removing only fields with defaults. The <code>_TRANSITIVE</code> variants check against all earlier versions, not just the last. If I cannot control deploy order across teams, I require FULL.</p>', lvl: 'deep' },
      { q: 'Why is version skew unavoidable, and what rule follows from it?', a: '<p>A rolling update replaces pods a few at a time, so for minutes <b>version N and N+1 both serve traffic</b>. A canary keeps both for longer. A rollback brings N back after N+1 has already written data and sent messages. And callers owned by other teams are on whatever version they last deployed.</p><p>The rule: <b>every release must interoperate with the previous one in both directions</b>: new code reads what old code wrote, and old code tolerates what new code wrote. That is why a "simple rename" needs three releases, and why you never ship a schema change and the code that requires it in the same step.</p>', lvl: 'deep' },
      { q: 'Sidecar, shared library or a platform service: where do cross-cutting concerns belong?', a: '<ul><li><b>Sidecar</b> (Envoy, a log or secrets agent): language-neutral and upgraded centrally without rebuilding applications. Costs memory per pod, a local network hop, and operational skill. Best for network concerns: mutual TLS (mTLS, where both sides prove who they are), retries, timeouts, traffic shifting, standard telemetry.</li><li><b>Library</b>: in-process, no extra hop, sees application context (business metrics, custom spans). Needs one implementation per language and every team must upgrade. Keep it thin and compatible.</li><li><b>Platform service</b> (gateway, identity, config): a network call to a shared system; right when state must be central.</li></ul><p>My default: network behaviour in the sidecar or mesh, instrumentation via OpenTelemetry libraries, and no business logic in anything shared. For depth see <a href="service-mesh.html">service mesh</a> and <a href="container-patterns.html">container patterns</a>.</p>', lvl: 'core' },
      { q: 'What is a golden path, and how do you stop it becoming a cage?', a: '<p>A golden path (Spotify\'s term; Netflix says paved road) is the <b>opinionated, supported way</b> to build and run a kind of software: a template that gives a new service its pipeline, runtime config, telemetry, alerts and catalog entry in minutes.</p><p>It stays healthy if:</p><ul><li>it is <b>optional but clearly the easiest</b> route; adoption is the measure of its quality;</li><li>leaving it is allowed, with the team taking on the support cost;</li><li>the platform team treats it as a product with users, versions and a roadmap;</li><li>only a few safety items are mandatory: an owner, encryption (TLS), audit logging.</li></ul><p>See <a href="platform-engineering.html">platform engineering</a> for how to run that team.</p>', lvl: 'core' },
      { q: 'What goes into a service catalog and who keeps it correct?', a: '<p>Per service: owning team, on-call rota, tier, lifecycle state, repository, pipeline, dashboards, runbooks, APIs provided and consumed, and the template version. Backstage stores this as a <code>catalog-info.yaml</code> file in each repository.</p><p>It stays correct only if it is <b>used by machines</b>: the pipeline refuses to deploy without a valid entry, alert routing reads the owner from it, and cost reports group by it. A catalog that is only documentation is out of date within a quarter. Dependencies should be discovered from traces or contract tests, not typed by hand.</p>', lvl: 'core' },
      { q: 'A critical library has a vulnerability and 500 services use it. How do you roll out the fix?', a: '<ol><li><b>Find exposure</b>: query the catalog and dependency data for services and versions affected; rank by tier and internet exposure.</li><li><b>If it sits in a sidecar or base image</b>: the platform team ships one new image and restarts pods gradually, tier 3 first as a canary, then tier 1.</li><li><b>If it is an application dependency</b>: do not send an email asking 60 teams to act. One team <b>drives the migration centrally</b>: automated pull requests, auto-merge when the service\'s own pipeline is green, mass deploy in batches. Monzo describes this model for 2,800 services.</li><li><b>Track</b> completion on a dashboard; chase the long tail personally.</li><li><b>Afterwards</b>: ask why this concern was in 500 codebases and whether it can move to the platform.</li></ol>', lvl: 'deep' },
      { q: 'Who should be on call for a microservice?', a: '<p>The team that builds it: "you build it, you run it" (Werner Vogels, 2006). The people who feel the pain are the ones who can remove its cause, so quality improves. Netflix calls this the full cycle developer.</p><p>It works only with support: good tooling and dashboards from the platform, sane alert volume, a rota large enough to be humane (roughly six or more people), and tiering so that only important services page at night. The platform or site reliability engineering (SRE) team is on call for the <b>platform</b>, not for product services. When a team is too small or the service is in pure maintenance, merge services or transfer ownership explicitly; never leave it implicit.</p>', lvl: 'core' },
      { q: 'Teams say the platform slows them down and want to go their own way. How do you respond?', a: '<p><em>Sample answer; adapt to your experience.</em></p><p>I would treat it as product feedback, not disobedience. First, find the specific friction: is it lead time for a platform change, a missing capability, or a rule with no clear reason? I would sit with two of the loudest teams and watch a full change go through.</p><p>Then: fix the top two frictions quickly and visibly; publish which few rules are mandatory and why (ownership, security); and define a supported exit: a team may leave the path if it accepts on-call and upgrade work for what it builds. Most teams choose the path once the cost of leaving is concrete. I would measure adoption and time-to-first-deploy, and report both to the teams.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Kubernetes: rolling update that tolerates skew, with a native sidecar', lang: 'yaml',
        code: `# Kubernetes 1.29+ (native sidecars on by default; stable in 1.33)
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
  labels: { app: orders, owner: team-orders, tier: "1" }
spec:
  replicas: 6
  selector: { matchLabels: { app: orders } }
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 2, maxUnavailable: 0 }   # old + new overlap by design
  template:
    metadata:
      labels: { app: orders, version: "42" }            # lets telemetry compare versions
    spec:
      terminationGracePeriodSeconds: 45
      initContainers:
        - name: proxy                  # sidecar: starts before app, stops after it
          image: envoyproxy/envoy:v1.32-latest
          restartPolicy: Always        # this line makes the init container a sidecar
          args: ["-c", "/etc/envoy/envoy.yaml"]
          volumeMounts: [{ name: envoy-config, mountPath: /etc/envoy }]
          resources: { requests: { cpu: 50m, memory: 64Mi } }
      containers:
        - name: app
          image: registry.example.com/orders:42
          ports: [{ containerPort: 8080 }]
          readinessProbe:              # no traffic until the new pod is really ready
            httpGet: { path: /ready, port: 8080 }
            periodSeconds: 5
          lifecycle:
            preStop:                   # keep serving while endpoints are removed
              exec: { command: ["sleep", "10"] }
          resources: { requests: { cpu: 250m, memory: 512Mi } }
      volumes:
        - name: envoy-config
          configMap: { name: orders-envoy }`,
        note: 'In a mesh the proxy is injected for you; this shows what the injection produces. <code>maxUnavailable: 0</code> keeps capacity during the rollout, which also means v41 and v42 always overlap: the reason every change must be compatible with the previous version.'
      },
      {
        title: 'gRPC / Protobuf: evolve a message without breaking old clients', lang: 'proto',
        code: `// orders/v1/orders.proto: one file, many releases. Old and new binaries interoperate
// because unknown fields are skipped and missing fields read as defaults.
syntax = "proto3";
package shop.orders.v1;

service OrderService {
  rpc GetOrder(GetOrderRequest) returns (Order);
  rpc ListOrders(ListOrdersRequest) returns (ListOrdersResponse);  // added later: safe
}

message GetOrderRequest { string order_id = 1; }
message ListOrdersRequest { string customer_id = 1; int32 page_size = 2; string page_token = 3; }
message ListOrdersResponse { repeated Order orders = 1; string next_page_token = 2; }

message Order {
  reserved 4;                     // contract phase done: the tag can never be reused
  reserved "legacy_status";

  string order_id = 1;
  OrderStatus status = 2;

  // Expand phase: servers fill BOTH until every client reads total.
  int64 amount_cents = 3 [deprecated = true];
  Money total = 6;

  optional string coupon_code = 5;   // optional: "not set" differs from empty string
}

message Money {
  int64 minor_units = 1;          // 1999 = 19.99
  string currency = 2;            // ISO 4217
}

enum OrderStatus {
  ORDER_STATUS_UNSPECIFIED = 0;   // old clients see new values as unknown: handle it
  ORDER_STATUS_PENDING = 1;
  ORDER_STATUS_PAID = 2;
  ORDER_STATUS_SHIPPED = 3;
}`,
        note: 'Never change a field number or type, and never reuse a number: the wire format identifies fields by number only. Run a breaking-change linter (for example <code>buf breaking</code>) against the main branch in CI so these rules are enforced, not remembered.'
      },
      {
        title: 'Spring Boot consumer: a tolerant reader for the migrate phase', lang: 'java',
        code: `// Spring Boot 3.3+, Java 21, spring-kafka. This consumer works with producers that
// send only "amount" (old), both fields (expand phase), or only "total" (after contract).
@JsonIgnoreProperties(ignoreUnknown = true)          // new fields never break us
public record OrderPlaced(
    UUID orderId,
    @JsonProperty("total") @JsonAlias("amount") Long totalCents,   // new name, old accepted
    String currency) {

  public OrderPlaced {
    Objects.requireNonNull(orderId, "orderId");
    Objects.requireNonNull(totalCents, "total or amount");
    if (currency == null) currency = "EUR";            // field added later: default it
  }
}

@Component
class OrderPlacedListener {
  private final InvoiceService invoices;
  OrderPlacedListener(InvoiceService invoices) { this.invoices = invoices; }

  @KafkaListener(topics = "orders.order-placed", groupId = "billing")
  void on(OrderPlaced event) {
    invoices.createFor(event.orderId(), event.totalCents(), event.currency());
  }
}

// A test per producer generation keeps the promise honest.
class OrderPlacedCompatibilityTest {
  private final ObjectMapper json = JsonMapper.builder().findAndAddModules().build();

  @ParameterizedTest
  @ValueSource(strings = {
      "{\\"orderId\\":\\"6f1c2a54-9d7e-4b11-8a43-0c5e2f7b9d10\\",\\"amount\\":1999}",
      "{\\"orderId\\":\\"6f1c2a54-9d7e-4b11-8a43-0c5e2f7b9d10\\",\\"amount\\":1999,\\"total\\":1999,\\"currency\\":\\"EUR\\"}",
      "{\\"orderId\\":\\"6f1c2a54-9d7e-4b11-8a43-0c5e2f7b9d10\\",\\"total\\":1999,\\"currency\\":\\"EUR\\",\\"channel\\":\\"web\\"}"})
  void readsEveryGeneration(String payload) throws Exception {
    assertThat(json.readValue(payload, OrderPlaced.class).totalCents()).isEqualTo(1999L);
  }
}`,
        note: 'Deploy this consumer <b>before</b> the producer stops sending <code>amount</code>. The listener assumes a JSON deserializer is configured for the consumer factory. If both names are present, Jackson uses whichever it reads last; they hold the same value during the expand phase.'
      }
    ],

    related: ['ms-testing', 'ms-antipatterns-migration', 'ms-discovery-config-security', 'platform-engineering', 'service-mesh', 'deployment-strategies', 'gitops']
  });
})();
