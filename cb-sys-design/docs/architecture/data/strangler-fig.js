(function () {
  const money = (k) => (k >= 1000 ? '$' + (k / 1000).toFixed(k >= 10000 ? 0 : 1) + 'M' : '$' + Math.round(k) + 'k');
  // Zipf-like route popularity: weight(i) ∝ 1 / i^s, with s chosen so the busiest 20% of routes carry `top` of traffic.
  function routeShares(n, top) {
    n = Math.max(2, Math.round(n));
    const cut = Math.max(1, Math.round(n * 0.2));
    let best = null;
    for (let s = 0; s <= 3; s += 0.02) {
      const w = []; let tot = 0;
      for (let i = 1; i <= n; i++) { const x = 1 / Math.pow(i, s); w.push(x); tot += x; }
      let head = 0; for (let i = 0; i < cut; i++) head += w[i];
      const err = Math.abs(head / tot - top);
      if (!best || err < best.err) best = { err, w: w.map((x) => x / tot) };
    }
    return best.w;
  }
  function shareAfter(v, months) {
    const target = Math.round(v.caps * v.stop / 100);
    const moved = Math.min(target, Math.floor(v.rate * months / 3));
    const w = routeShares(v.caps, v.top / 100);
    let s = 0; for (let i = 0; i < moved; i++) s += w[i];
    return s;
  }

  const TOPIC = {
    slug: 'strangler-fig',
    domain: 4,
    title: 'Evolutionary Architecture & Strangler Fig',
    examples: 'Fowler, Shopify, fitness functions',
    tagline: 'Replace an old (legacy) system <b>one piece at a time</b>. A routing layer in front, the <b>facade</b>, decides for each request whether old or new code answers. Check each new piece against the old one with copied traffic, move users over gradually, and keep a quick way back. No big-bang rewrite and no all-or-nothing switch-over weekend.',
    tldr: {
      problem: 'The old system earns the money, nobody fully understands it, and it keeps changing. A <b>big-bang rewrite</b> builds a complete replacement and then moves everyone at once. It must copy years of undocumented behaviour, chase a target that keeps moving, and then bet the business on one switch-over day.',
      idea: 'Put a <b>facade</b> in front of the old system: a proxy or gateway that every request passes through. Rebuild one function as a new service. Verify it with a <b>parallel run</b>: send it copies of real requests and compare its answers with the old ones. Then move traffic to it route by route with <b>toggles</b>, which are settings you can change without a deploy. Repeat until the old system is gone or small enough to keep. The name comes from the strangler fig, a plant that grows around a tree and slowly replaces it.',
      insight: 'The goal is not "microservices". It is <b>less risk per step</b>: every step delivers something, can be observed and can be undone. <b>Fitness functions</b>, automated checks of the architecture that run on every build, stop the new design from decaying while you change it.',
      numbers: [
        { v: '2004', l: 'Fowler names the Strangler Application (bliki, revised 2024)' },
        { v: '3 phases', l: 'transform · coexist · eliminate (Prescriptive Guidance from Amazon Web Services (AWS))' },
        { v: '10×', l: 'faster merges, verified by GitHub with a parallel run using its Scientist library (2023)' }
      ]
    },

    intro: {
      what: 'Every successful company has old software that still does important work. Such a system is called <b>legacy</b>. It is usually one large application, a <b>monolith</b>, that has grown for years. It is hard to change, and its exact rules exist only in its code.<br><br>The obvious way to replace it is a <b>big-bang rewrite</b>: build a complete new system next to it, then move all users in one night. This usually goes badly. The old system keeps changing while you rebuild it, its hidden rules are found only when real data hits the new code, and if the launch fails there is no easy way back.<br><br>The <b>strangler fig</b> pattern replaces the system gradually. The name is from a fig that grows around a host tree until it can stand alone. It works like this:<br>• Put a <b>facade</b> in front of the old system. This is a routing layer (a proxy or gateway) that every request passes through. At first it sends everything to the old system.<br>• Rebuild <b>one piece</b>, for example everything under <code>/orders</code>, as a new service.<br>• Tell the facade to send that one <b>route</b> to the new service. All other routes still go to the old system.<br>• Repeat, piece by piece, until the old system is empty or small enough to keep.<br><br>Three safety tools make each step low-risk. A <b>parallel run</b> (also called <b>shadow traffic</b>) sends a copy of each real request to the new code and compares the two answers, while the user still gets the old answer. A <b>canary</b> release then sends a small share of real users, such as 1%, to the new code before everyone. A <b>toggle</b> is a setting that changes that share without a deploy, so going back takes seconds.<br><br>Data is the hard part. The new service needs the data that the old database owns. The usual bridge is <b>change data capture (CDC)</b>: a tool reads the old database\'s log and copies every change to the new service\'s own database, in order.<br><br><b>Evolutionary architecture</b> is the wider idea: design a system so it can keep changing in small, safe steps. Its main tool is the <b>fitness function</b>, an automated check that the design still meets a goal, such as "no new code reads the old tables". Why this matters: every step delivers something, a mistake hits few users, and you can stop at any point with a working system.',
      analogy: {
        icon: '🌳',
        title: 'A fig vine that slowly replaces its host tree',
        text: 'A strangler fig starts as a seed high in a host tree. Its roots grow down around the trunk, a little each year, until the fig stands on its own and the host is gone. The forest canopy never has a gap. Your users likewise keep getting answers while the old system is replaced underneath them. Unlike the tree, you choose the pace, and you can stop halfway on purpose.'
      },
      problem: 'A bank has a 15-year-old order system. Every change is slow and risky, so the team proposes a rewrite and estimates 18 months.<br><br>Two years later the rewrite still lacks features that the old system gained in the meantime. On launch weekend all users are switched to the new system at once. It fails on data nobody knew about, for example orders whose tax was rounded per line by a rule no one had documented. <b>Every user is affected.</b> Going back means undoing a whole night of new orders.<br><br>With a gradual migration, the same rounding rule would have shown up as a mismatch on copied traffic, weeks before any user saw the new code. The question this page answers is: <b>how do you replace a system that must keep running, without one giant risky switch?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Rewrite it all, then switch over',
          text: 'The team stops adding features to the old system (a feature freeze) and builds <b>version 2 from scratch</b> next to it. The plan is one switch-over night, when every user moves to version 2. It feels clean: the two systems never run together, and no old code enters the new design. <b>This works only for a small system</b> that you can rebuild and swap back within days.',
          scene: {
            nodes: [
              { id: 'u', label: 'Users', sub: 'all traffic', kind: 'client', at: [70, 0] },
              { id: 'old', label: 'Legacy app', sub: 'feature freeze', kind: 'service', at: [70, 110] },
              { id: 'new', label: 'Rewrite v2', sub: 'not live yet', kind: 'service', at: [350, 110] },
              { id: 'db', label: 'Legacy DB', sub: 'shared schema', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'u', to: 'old' }, { from: 'old', to: 'db' }, { from: 'new', to: 'db', dashed: true }],
            flow: ['u>old', 'old>db'],
            badges: { new: ['18 months', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'The target moves and cut-over day fails',
          text: 'The business cannot wait, so the old system keeps getting features, and version 2 chases it. On switch-over night, hidden rules and odd data break version 2 for <b>every user at once</b>. Going back means undoing a whole night of saved data. <b>This is the problem:</b> all the risk is packed into one step that nobody could test with real traffic.',
          scene: {
            nodes: [
              { id: 'u', label: 'Users', sub: '100% switched', kind: 'client', at: [70, 0] },
              { id: 'old', label: 'Legacy app', sub: 'still changing', kind: 'service', at: [70, 110] },
              { id: 'new', label: 'Rewrite v2', sub: 'missing rules', kind: 'service', at: [350, 110] },
              { id: 'db', label: 'Migrated DB', sub: 'odd old data', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'u', to: 'new' }, { from: 'new', to: 'db' }, { from: 'old', to: 'db', dashed: true }],
            flow: ['u>new', 'new>db', 'u>new'],
            err: ['new'], warn: ['db'],
            badges: { new: ['errors 💥', 'err'], db: ['no way back', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Route one slice at a time through a facade',
          text: 'Put a <b>facade</b> in front. Move one piece (say <code>/orders</code>) to a new service, compare its answers with the old ones, then move users with a <b>dial</b> (1%, 5%, 25%, 100%), not a switch. Everything else still goes to the old system. <b>This is the fix because</b> each step is small, is tested on real traffic, and can be undone by turning the dial back. <b>Choose a plain rewrite instead</b> only when the system is small enough to replace and swap back in about a week.',
          scene: {
            nodes: [
              { id: 'u', label: 'Users', sub: 'unchanged URLs', kind: 'client', at: [210, 0] },
              { id: 'f', label: 'Facade', sub: 'routes by path', kind: 'edge', at: [210, 110] },
              { id: 'old', label: 'Legacy app', sub: '/catalog, /cart…', kind: 'service', at: [70, 220] },
              { id: 'new', label: 'Orders svc', sub: '/orders · 25%', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'u', to: 'f' }, { from: 'f', to: 'old' }, { from: 'f', to: 'new' }],
            flow: ['u>f', ['f>old', 'f>new']],
            ok: ['new', 'f'],
            badges: { new: ['diff 0.01%', 'ok'] }
          }
        }
      ],
      usedBy: ['Shopify (storefront rewrite, Shop model)', 'GitHub (Scientist parallel runs)', 'AWS Migration Hub Refactor Spaces', 'Azure Architecture Center guidance', 'Thoughtworks legacy displacement work'],
      whenToUse: [
        'A <b>business-critical</b> legacy system must keep serving users while you replace it',
        'You can <b>intercept</b> its inputs (HTTP routes, messages, file drops or events) in one place',
        'The value is in changing parts of it sooner, not in a perfect rewrite later'
      ],
      whenNot: [
        'The system is small enough to rewrite and swap in a week, with an easy rollback',
        'You cannot intercept calls at all (a sealed batch box), so use data-level replacement or retire it',
        'The real problem is tangled code inside one deployable: try a <a href="architectural-styles.html">modular monolith</a> first'
      ],
      glossary: [
        { term: 'Legacy system / monolith', def: 'Legacy means old software that still does important work. A monolith is one large application that is built and released as a single unit.' },
        { term: 'Big-bang rewrite', def: 'Building a complete replacement and moving all users to it in one step.' },
        { term: 'Facade (strangler proxy)', def: 'A routing layer in front of the old system that decides, for each request, whether the old or the new code answers.' },
        { term: 'Route', def: 'One address pattern, such as <code>/orders</code>, that stands for one function of the system. Routes are the pieces you move one at a time.' },
        { term: 'Cut-over', def: 'The moment a route, or a whole system, switches from old code to new code.' },
        { term: 'Seam', def: 'A place where you can intercept calls and send them somewhere else without changing the callers.' },
        { term: 'Event interception', def: 'Catching the messages or calls that flow into the old system, so you can redirect or copy them to new code.' },
        { term: 'Branch by abstraction', def: 'A way to replace a component inside one codebase: put an interface in front of it, build a new implementation behind the interface, then switch over. All of it happens on the main branch.' },
        { term: 'Parallel run (shadow traffic)', def: 'Sending the same request to old and new code, returning the old answer, and logging any differences.' },
        { term: 'Canary release', def: 'Sending a small share of real users (such as 1%) to the new code first, and watching errors and speed before moving everyone.' },
        { term: 'Toggle (feature flag)', def: 'A setting that turns a behaviour on, off or to a percentage while the system runs, with no new deploy.' },
        { term: 'Rollback', def: 'Going back to the previous working state after a bad change.' },
        { term: 'Anti-corruption layer (ACL)', def: 'A translator that keeps the old system\'s data model from leaking into the new service\'s model.' },
        { term: 'Change data capture (CDC)', def: 'Reading every saved row change from a database\'s log and sending it to other systems, in order.' },
        { term: 'Dual write', def: 'The application writes the same change to two databases itself. The two writes are not one transaction, so a crash between them leaves the databases different.' },
        { term: 'Outbox', def: 'A table in which a service stores "message to send" in the same transaction as its data change. A separate process then sends it, so the data and the message cannot disagree.' },
        { term: 'Distributed monolith', def: 'Separate services that still share one database or must be released together. It has the costs of both designs.' },
        { term: 'Fitness function', def: 'An automated check that measures how close the architecture is to a goal, such as "no service reads another\'s tables".' },
        { term: 'Transitional architecture', def: 'Temporary parts (proxies, sync jobs, comparison tools) that exist only during the migration and are removed after it.' },
        { term: 'SLO, p99, CI', def: 'A service level objective (SLO) is a measured target such as "99.9% of requests succeed". The 99th percentile (p99) is the time that 99% of requests stay under. Continuous integration (CI) is the automatic build and test of every change.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Incremental change</b>: every step is small, can be released by itself and can be undone',
        '<b>Intercept first</b>: one facade or event router owns the decision of where each request goes',
        '<b>Verify before you shift</b>: run the new code on copied traffic (a shadow or parallel run) and compare it with the old',
        '<b>Move ownership, not just code</b>: each piece you move out ends up owning its own data',
        '<b>Guided by fitness functions</b>: automated checks for coupling (how much parts depend on each other), latency (response time) and contracts (the agreed shape of each interface)',
        '<b>Appropriate coupling</b>: split along business capabilities, not technical layers'
      ],
      nonFunctional: [
        'Zero planned downtime for any cut-over',
        'Rollback of a route in &lt; 1 minute (change a toggle)',
        'First piece moved and live within ~1 quarter (<em>rule of thumb</em>)',
        'Parallel-run mismatch rate below an agreed bar (e.g. &lt; 0.1%) before any user is moved',
        'The facade adds &lt; 5 ms for 99% of requests (p99, the 99th percentile) and is not a single point of failure',
        'Legacy footprint and cost shrink every quarter (tracked, visible)'
      ],
      outOfScope: [
        '<b>Big-bang rewrite</b> with a feature freeze and one switch-over night',
        '<b>Distributed monolith</b>: new services that still share the old database tables',
        '<b>Dual writes without reconciliation</b>: the application writes to two databases and nobody compares them, so they drift apart unnoticed',
        '<b>Never-ending strangle</b>: temporary parts that become permanent',
        '<b>Lift-and-shift labelled as modernisation</b>: the same system moved to new servers, with the same coupling'
      ]
    },

    calculator: {
      intro: 'This models a gradual migration. The old system has a number of <b>routes</b> (separate functions such as /orders or /search). Each quarter the team moves a few of them to the new system. A few busy routes carry most of the traffic, so the order matters. Set how many routes there are, how fast you move them, and where you plan to stop. Then read how long it takes, what it costs to run both systems side by side, and how large the riskiest single step is. Try this: lower <b>Stop when this share of routes has moved</b> from 90% to 70% and see how much time you save for a small loss of traffic. Compare <b>Largest single switch</b> with a big-bang rewrite, where it is always 100%.',
      inputs: [
        { id: 'caps', label: 'Routes (functions) to move', help: 'How many separate pieces the old system has, for example /orders, /search, /cart. More pieces means a longer migration.', min: 10, max: 400, value: 60, log: true },
        { id: 'rate', label: 'Routes moved per quarter', help: 'How many pieces the team can rebuild, verify and switch over every three months. Higher is faster.', min: 1, max: 40, value: 6 },
        { id: 'top', label: 'Traffic carried by the busiest 20% of routes', help: 'How unevenly requests are spread. At 80%, a fifth of the routes handle four fifths of all requests, so moving those first moves most users early.', min: 30, max: 95, value: 80, unit: '%' },
        { id: 'stop', label: 'Stop when this share of routes has moved', help: 'You may decide not to move the last, rarely used routes. 100% means the old system is switched off completely.', min: 50, max: 100, value: 90, unit: '%' },
        { id: 'legacy', label: 'Cost to run the old system per month', help: 'Servers, licences and support for the old (legacy) system, in thousands of dollars.', min: 20, max: 2000, value: 250, unit: '$k', log: true },
        { id: 'dual', label: 'Extra cost while both systems run', help: 'During the migration you pay for the old system plus the new parts and the tools that link them. This is that extra, as a share of the old system\'s cost. Lower is better.', min: 5, max: 100, value: 30, unit: '% of legacy' }
      ],
      outputs: [
        { label: 'Months until you reach the stopping point', help: 'Routes to move ÷ routes per quarter × 3 months. Lower is better.', fmt: 'raw', f: (v) => { const m = Math.ceil(Math.round(v.caps * v.stop / 100) / v.rate) * 3; return m + ' months (≈ ' + (m / 12).toFixed(1) + ' yr)'; } },
        { label: 'Total extra cost of running both systems', help: 'Months × monthly old-system cost × the extra share. This is the price of migrating gradually. Lower is better.', fmt: 'raw', f: (v) => { const m = Math.ceil(Math.round(v.caps * v.stop / 100) / v.rate) * 3; return money(m * v.legacy * v.dual / 100); } },
        { label: 'Share of traffic on the new system after 6 · 12 · 24 months', help: 'How quickly users benefit. Higher and earlier is better. A big-bang rewrite shows 0% until its launch day.', fmt: 'raw', f: (v) => [6, 12, 24].map((m) => Math.round(shareAfter(v, m) * 100) + '%').join(' · ') },
        { label: 'Largest single switch (share of all traffic)', help: 'The most traffic that moves in one step: the busiest route. This is the most that one bad step can affect. Lower is safer. A big-bang rewrite is 100%.', fmt: 'pct', f: (v) => routeShares(v.caps, v.top / 100)[0] },
        { label: 'Old-system cost that remains after you stop', help: 'What you keep paying each month for the part you chose not to move. $0 means the old system is retired.', fmt: 'raw', f: (v) => (v.stop >= 100 ? '$0 (retired)' : money(v.legacy * Math.max(0.15, 1 - v.stop / 100)) + ' / month') },
        { label: 'Switch-overs per month', help: 'How many routes go through the full sequence each month: compare silently (shadow), try on a few users (canary), then move everyone. More means more work for the team at one time.', fmt: 'raw', f: (v) => (v.rate / 3).toFixed(1) }
      ],
      note: '<b>How the numbers are worked out.</b> A few routes get most of the traffic. The model uses a curve of that shape (a Zipf-like curve), fitted so that the busiest 20% of routes carry the share you set. Routes are assumed to move <b>busiest first, after one pilot</b>; if you start with quiet routes, the traffic numbers lag. The costs, the 15% minimum cost of a kept old system and the rates are <em>estimates</em>. <b>What to notice:</b> the largest single switch moves only the busiest route (about a third of all traffic with the default values, and you can raise it in small percentage steps), while a big-bang rewrite moves <b>100%</b> on one night. Also notice the long tail: the last, rarely used routes cost as much to move as busy ones and carry almost no traffic. That is the "when do we stop?" question.',
    },

    api: [
      { m: 'ADR', p: 'ADR-031: Strangle Orders out of the monolith', d: 'An architecture decision record (ADR) is a short note on one design decision. This one states the context, the seam where you will intercept calls, the data plan (change data capture first, then data owned by the service), the bar the verification must pass, the rollback plan, and the <b>exit criteria</b>: when the temporary parts are removed.' },
      { m: 'YAML', p: 'facade routes (gateway config)', d: 'Path rules and <b>weights</b> per route, e.g. <code>/orders/**</code> 20% new / 80% legacy. It lives in Git, so every change is reviewed and recorded.' },
      { m: 'POLICY', p: 'Cut-over runbook per route', d: 'The written steps for moving one route. Shadow for ≥ 7 days with mismatches &lt; 0.1%. Then canary: 1% → 5% → 25% → 100% of users, with automatic rollback when errors or slow responses use up the allowance of the service level objective (SLO) too fast (<em>example thresholds</em>).' },
      { m: 'EVENT', p: 'orders.v1 (CDC topic)', d: 'Row changes from the legacy <code>orders</code> table, captured by change data capture (CDC) and translated by the anti-corruption layer (ACL) into the new service\'s model. Each message carries the order id as its key, so changes to one order stay in order.' },
      { m: 'SLO', p: 'Fitness functions (CI + prod)', d: 'Checks that run in continuous integration (CI) and in production: no new code reads legacy tables; the facade adds &lt; 5 ms at p99; contract tests pass; the old system\'s lines of code (LOC) and route count go down every sprint.' },
      { m: 'SQL', p: 'route_migration status table', d: 'One row per route (and per tenant, meaning per customer organisation): state, % on new, owner, last mismatch rate. The single source of truth for "how far along are we?".' }
    ],
    dataModel: [
      { name: 'route_migration', store: 'Postgres (control plane)', fields: [['route', 'text', 'pk'], ['tenant_id', 'text', 'pk'], ['state', 'LEGACY|SHADOW|CANARY|NEW|ROLLED_BACK|RETIRED'], ['new_pct', 'smallint 0–100'], ['owner_team', 'text', 'idx'], ['version', 'int']], note: 'The facade reads this (cached) to decide routing. A version column makes concurrent ramp/rollback edits safe.' },
      { name: 'shadow_result', store: 'Postgres / ClickHouse', fields: [['id', 'bigint identity', 'pk'], ['route', 'text', 'idx'], ['matched', 'boolean'], ['diff', 'jsonb'], ['observed_at', 'timestamptz', 'idx']], note: 'Sampled parallel-run outcomes. Feed a mismatch-rate dashboard and the promotion gate.' },
      { name: 'id_map', store: 'Postgres (ACL)', fields: [['legacy_id', 'bigint', 'pk'], ['new_id', 'uuid', 'idx'], ['entity', 'text'], ['synced_lsn', 'pg_lsn']], note: 'The anti-corruption layer keeps the mapping between old and new identifiers, plus the last CDC position applied.' }
    ],

    architecture: {
      title: 'Strangler fig migration',
      nodes: [
        { id: 'users', label: 'Clients', sub: 'web · mobile · partners', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Clients keep calling the same URLs. They never learn which system answered.' },
        { id: 'facade', label: 'Strangler facade', sub: 'gateway · routes by path', kind: 'edge', wide: [280, 220], tall: [210, 105], tip: 'An API gateway or reverse proxy (Spring Cloud Gateway, Envoy, API Management). It intercepts every request and decides old vs new per route, tenant or percentage.' },
        { id: 'flags', label: 'Toggle store', sub: 'route → % on new', kind: 'policy', wide: [280, 100], tall: [350, 0], tip: 'Feature toggles or a route_migration table. Changing a percentage is a config change, not a deploy, so rollback takes seconds.' },
        { id: 'fit', label: 'Fitness functions', sub: 'CI + prod checks', kind: 'policy', wide: [490, 0], tall: [70, 0], tip: 'Automated architecture checks: dependency rules, contract tests, latency budgets, "no reads of legacy tables". They keep each step from adding new coupling.' },
        { id: 'svc', label: 'Orders service', sub: 'new · extracted', kind: 'service', wide: [490, 110], tall: [70, 210], tip: 'The newly extracted capability. Built around the business domain (a bounded context), not around the old code structure.' },
        { id: 'sdb', label: 'Orders DB', sub: 'service-owned', kind: 'store', wide: [700, 110], tall: [70, 315], tip: 'The end state: the service owns its data. Until then it is filled from the legacy DB through CDC.' },
        { id: 'acl', label: 'Anti-corruption', sub: 'translate old ⇄ new', kind: 'compute', wide: [490, 220], tall: [210, 315], tip: 'Translates the legacy model (codes, flags, odd tables) into the new domain model, so legacy concepts do not leak into the new service.' },
        { id: 'mono', label: 'Legacy monolith', sub: 'everything else', kind: 'service', wide: [490, 330], tall: [350, 210], tip: 'Still serves every route not yet moved. It shrinks over time and may never fully disappear.' },
        { id: 'mdb', label: 'Legacy DB', sub: 'shared schema', kind: 'store', wide: [700, 330], tall: [350, 315], tip: 'The hardest part to strangle: many modules read and write the same tables.' },
        { id: 'diff', label: 'Diff / Scientist', sub: 'compare responses', kind: 'compute', wide: [700, 220], tall: [210, 210], tip: 'Parallel run: the same request goes to both systems, the legacy answer is returned, and differences are logged and counted (like GitHub\'s Scientist or Shopify\'s verifier service).' },
        { id: 'cdc', label: 'CDC stream', sub: 'Debezium → Kafka', kind: 'queue', wide: [900, 220], tall: [210, 420], tip: 'Reads the legacy DB\'s commit log and streams each row change, in order, to the new service\'s store.' }
      ],
      edges: [
        { from: 'users', to: 'facade' },
        { from: 'flags', to: 'facade', dashed: true },
        { from: 'facade', to: 'svc' },
        { from: 'facade', to: 'mono' },
        { from: 'svc', to: 'sdb' },
        { from: 'mono', to: 'mdb' },
        { from: 'svc', to: 'acl' },
        { from: 'acl', to: 'mono' },
        { from: 'svc', to: 'diff', dashed: true },
        { from: 'mono', to: 'diff', dashed: true },
        { from: 'mdb', to: 'cdc' },
        { from: 'cdc', to: 'sdb' },
        { from: 'fit', to: 'svc', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'extract', title: 'Moving the first piece out', tone: 'info',
        steps: [
          { text: 'Day 0: a facade goes in front of the monolith and passes <b>100%</b> of traffic straight through. Nothing changes for users. But you now control the one place where every request can be redirected. This is the right first step: it changes no behaviour and carries almost no risk.', status: 'correct', flow: ['users>facade', 'facade>mono', 'mono>mdb'], badges: { facade: 'pass-through' } },
          { text: 'Pick the first piece. It should be <b>valuable, clearly separable and low risk</b>. Here it is <code>/orders</code>. Build the Orders service around the business meaning of an order, not around the old classes.', status: 'choose', nodes: ['svc'], badges: { svc: 'v0.1' } },
          { text: 'The new service still needs customer data that the monolith owns. It asks for it through an <b>anti-corruption layer (ACL)</b>: a translator that turns old codes such as <code>CUST_TYP=3</code> into clear terms such as "Business". Without it, the old codes would spread into the new code.', status: 'fix', flow: ['svc>acl', 'acl>mono'], badges: { acl: 'CUST_TYP=3 → Business' } },
          { text: 'Fitness functions run on every change in continuous integration (CI), the automatic build: no direct reads of legacy tables, interface tests pass, and 99% of requests finish within the time limit (p99).', status: 'correct', flow: ['fit>svc'], ok: ['svc'], badges: { fit: ['green', 'ok'] } },
          { text: 'The toggle store sets <code>/orders</code> to <b>1%</b>. The facade now sends 1 in 100 real users to the new service. The other 99% and all other routes still go to the monolith.', status: 'correct', flow: ['flags>facade', ['facade>svc', 'facade>mono']], badges: { flags: '/orders: 1%' }, tone: 'ok' },
          { text: '<b>Start with a facade and one small, valuable route</b> whenever the old system must keep running. <b>Do not start with the hardest or most tangled piece</b>: the first move is where the team learns the method.', status: 'choose', nodes: ['facade', 'svc'], badges: { facade: ['first step', 'info'] } }
        ]
      },
      {
        id: 'shadow', title: 'Testing new code on real traffic without risk (shadow run)', tone: 'ok',
        steps: [
          { text: 'Before any user sees the new code, run it in <b>shadow</b>. The facade sends each <code>GET /orders/42</code> to the monolith <i>and</i> a copy to the new service.', flow: ['users>facade', ['facade>mono', 'facade>svc']] },
          { text: 'Both responses go to a <b>compare</b> step (the diff). The user always gets the <b>old</b> answer, so a bug in the new code cannot hurt anyone yet. This is the safe way to test against real data.', status: 'correct', flow: [['mono>diff', 'svc>diff']], badges: { diff: 'compare' } },
          { text: 'A mismatch appears: the old system rounds tax on each order line, the new one on the order total. <b>0.8%</b> of responses differ. This is exactly the kind of hidden rule that a big-bang rewrite meets on launch night.', status: 'problem', nodes: ['diff', 'svc'], warn: ['svc'], badges: { diff: ['0.8% differ', 'warn'] }, tone: 'warn' },
          { text: 'First remove harmless differences from the comparison (timestamps, the order of list items, random ids). Then fix the real bug and deploy again. After a week of shadow traffic the mismatch rate is 0.004%, under the agreed bar.', status: 'fix', nodes: ['diff', 'svc'], ok: ['svc'], badges: { diff: ['0.004%', 'ok'] }, tone: 'ok' },
          { text: 'A limit: shadow only <b>reads</b> by default. A copied <code>POST</code> would create a second order or charge a card twice. To shadow writes you need a test area, a dry-run mode, or a key that marks the copy as a repeat (an idempotency key).', status: 'tradeoff', nodes: ['svc', 'sdb'], badges: { svc: ['reads only', 'info'] } },
          { text: '<b>Use a shadow run</b> before moving any route where a wrong answer costs money or trust. It is the only check that finds answers that look fine but are wrong. <b>A canary alone is enough</b> for simple pages, where errors and slow responses are the only things that can go wrong.', status: 'choose', nodes: ['diff'], badges: { diff: ['before users', 'ok'] } }
        ]
      },
      {
        id: 'data', title: 'Moving the data: the hard part', tone: 'warn',
        steps: [
          { text: 'At first the Orders service reads the <b>old database directly</b>, through the monolith\'s tables. It is quick to start. But every old column is now something the new service depends on. Services that share tables like this are called a <b>distributed monolith</b>. Fine as a first step, wrong as the end state.', status: 'tradeoff', flow: ['svc>acl', 'acl>mono', 'mono>mdb'], warn: ['mdb'], badges: { mdb: ['shared', 'warn'] }, tone: 'warn' },
          { text: 'Step two: <b>change data capture (CDC)</b>. A tool (here Debezium) reads the old database\'s log and copies every change to an order row, in the same order, into the service\'s own database. The old system is still the only writer, so there is one source of truth.', status: 'fix', flow: ['mdb>cdc', 'cdc>sdb'], badges: { cdc: 'lag ~1 s' } },
          { text: 'A tempting shortcut: the service writes to <b>both databases itself</b> (a dual write). The two writes are not one transaction. If the service crashes between them, one database has the order and the other does not, and nobody notices.', status: 'wrong', nodes: ['svc', 'sdb', 'mdb'], warn: ['sdb', 'mdb'], badges: { svc: ['dual write?', 'warn'] }, tone: 'warn' },
          { text: 'Later, ownership moves: the new service becomes the writer. A <b>reverse sync</b> copies its changes back into the old tables for the old modules that still read them, until those are gone too.', status: 'correct', flow: ['svc>sdb'], ok: ['sdb'], badges: { sdb: ['owner', 'ok'] }, tone: 'ok' },
          { text: 'Compare both sides every night: count the rows and compare checksums (a short fingerprint of the data). A difference blocks the next step. Otherwise it would surface months later in a finance report.', status: 'correct', nodes: ['sdb', 'mdb'], badges: { mdb: 'checksum ✓', sdb: 'checksum ✓' }, tone: 'ok' },
          { text: '<b>Choose CDC with the old system as the only writer</b> while you may still need to go back. <b>Move ownership to the new service</b> once the route has been stable at 100%. <b>Avoid dual writes</b>; if you cannot, add an outbox and the nightly comparison.', status: 'choose', nodes: ['cdc', 'sdb', 'mdb'], badges: { cdc: ['one writer', 'ok'] } }
        ]
      },
      {
        id: 'rollback', title: 'A release goes wrong: going back in seconds', tone: 'err',
        steps: [
          { text: '<code>/orders</code> has been raised to <b>25%</b> of users. A new release of the Orders service has a bug: its calls to the payment provider time out.', status: 'problem', flow: ['users>facade', 'facade>svc'], badges: { flags: '/orders: 25%' } },
          { text: 'The error rate on the new path jumps to <b>4%</b> (shown as 5xx, the HTTP codes for server errors). Only a quarter of one route is on new code, so about 1 in 100 order requests fails (4% of 25%). The rest of the site is untouched.', status: 'problem', nodes: ['svc'], err: ['svc'], badges: { svc: ['5xx 4%', 'err'] }, tone: 'err' },
          { text: 'An alert fires because errors are using up the allowance of the service level objective (SLO) too fast. Automation, or the engineer on call, sets <code>/orders</code> back to <b>0%</b>. No deploy and no database restore: one setting changes.', status: 'fix', flow: ['flags>facade', 'facade>mono'], badges: { flags: ['/orders: 0%', 'warn'] }, tone: 'warn' },
          { text: 'Users are back on the old path within seconds. This worked only because the old system still had all the data: it was still the writer, and CDC only copied from it.', status: 'correct', flow: ['users>facade', 'facade>mono', 'mono>mdb'], ok: ['mono'], tone: 'ok' },
          { text: '<b>Raise the share in steps</b> (1 → 5 → 25 → 100%) for anything users depend on, and <b>keep the old path and its data alive</b> until the route has run at 100% for an agreed time. Deleting the old path early is the mistake that makes rollback impossible.', status: 'choose', nodes: ['flags', 'mono'], badges: { flags: ['dial, not switch', 'ok'] } }
        ]
      },
      {
        id: 'tail', title: 'Two years in: when do you stop?', tone: 'warn',
        steps: [
          { text: 'Two years in, <b>45 of 60</b> routes are on new services and carry about 95% of the traffic. Every request passes through the facade, so it is now critical: run several copies of it and watch its response time.', status: 'tradeoff', flow: ['users>facade', 'facade>svc'], hot: ['facade'], badges: { facade: ['critical path', 'warn'] } },
          { text: 'The remaining 15 routes are rarely used admin screens and batch jobs. Each costs as much to move as a busy one and saves little.', status: 'problem', nodes: ['mono'], warn: ['mono'], badges: { mono: ['15 cold routes', 'warn'] }, tone: 'warn' },
          { text: 'Decide on purpose. <b>Retire</b> the features nobody uses. <b>Freeze</b> the rest as a small, clearly fenced old core. Or <b>finish</b> the migration. The wrong choice is no decision: the old system then drifts on, half alive.', status: 'choose', nodes: ['mono', 'fit'], badges: { fit: 'legacy LOC ↓' } },
          { text: 'Then delete the temporary parts: the shadow comparison, the reverse sync, the old routes in the facade. Temporary parts that stay forever are just more legacy.', status: 'fix', nodes: ['cdc', 'svc'], hidden: ['diff'], ok: ['svc'], badges: { cdc: ['decommission', 'info'] }, tone: 'ok' },
          { text: '<b>Finish completely</b> when the last routes are cheap to move or the old platform is costly or unsupported. <b>Keep a frozen old core</b> when the last routes are stable, rarely used and cheap to run.', status: 'choose', nodes: ['mono'], badges: { mono: ['retire or fence', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'First question: <b>can you replace the whole system and swap back within about a week?</b> If yes, a plain rewrite is fine. If no, which is the usual case for a system that earns money, migrate gradually behind a facade.', status: 'choose', flow: ['users>facade'], nodes: ['facade'], badges: { facade: ['gradual by default', 'ok'] } },
          { text: '<b>Where to intercept:</b> a facade at the edge when you are splitting out separate services. Branch by abstraction, an interface inside the code, when you are replacing a component within one application. Large migrations use both.', status: 'correct', flow: ['flags>facade', ['facade>svc', 'facade>mono']], ok: ['facade'], tone: 'ok' },
          { text: '<b>How to verify:</b> a shadow run first, to find answers that look fine but are wrong. Then a canary on a small share of users, to find errors and slow responses.', status: 'correct', flow: [['mono>diff', 'svc>diff']], ok: ['diff'], badges: { diff: ['shadow, then canary', 'ok'] }, tone: 'ok' },
          { text: '<b>What to do with the data:</b> change data capture with the old system as the only writer while rollback may be needed. Hand ownership to the new service after the route is stable.', status: 'correct', flow: ['mdb>cdc', 'cdc>sdb'], ok: ['cdc', 'sdb'], tone: 'ok' },
          { text: '<b>How to move users:</b> by percentage for reads that keep no state. By tenant (one customer organisation at a time) when all of a customer\'s data must be in one system at a time.', status: 'choose', nodes: ['flags'], badges: { flags: ['% or per tenant', 'info'] } },
          { text: '<b>Never</b>: a big-bang switch for a system the business depends on; writes to two databases with no comparison; deleting the old path before rollback is no longer needed; or temporary parts with no removal date.', status: 'wrong', nodes: ['mono', 'mdb', 'sdb'], err: ['mdb', 'sdb'], badges: { sdb: ['no unchecked dual writes', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are planning how to replace a mid-size monolith (about 60 pieces, a few teams). Each row is a real decision in such a migration. Pick one option per row, then read the diagram, the meters and the verdict below it. On every meter a long green bar is good and a short red bar is bad. Durations are <em>illustrative</em>.',
      diagram: null, // filled below: architecture + edges for shared-DB and dual-write paths
      meterHelp: {
        'Downtime risk': 'How likely a switch-over is to cause an outage for users. A long green bar means low risk, which is good.',
        'Time to first value': 'How long until real users are served by new code. Shorter is better; a long bar means soon.',
        'Rollback ease': 'How quickly and safely you can go back to the old system when a step goes wrong. Higher is better.',
        'Data consistency risk': 'Risk that the old and the new database hold different data. A long green bar means low risk, which is good.',
        'Team load': 'How much extra work the team carries during the migration. A long green bar means the load is manageable.',
        'Total duration': 'Rough length of the whole migration in months. Shorter is better; a long bar means short.',
        'Coupling left behind': 'How much the new parts still depend on the old database when you finish. A long green bar means little dependence, which is good.'
      },
      controls: [
        { id: 'approach', label: 'How you replace the old system', hint: 'The overall plan: all at once, or piece by piece.', type: 'seg', value: 'route', options: [
          { v: 'bigbang', l: 'Big-bang rewrite', hint: 'Build a complete new system, then move everyone in one night. A clean design with no mixing of old and new. Nothing is delivered for years, and the switch is all or nothing.' }, { v: 'route', l: 'Strangler by route', hint: 'A facade in front; move one address (route) at a time, such as /orders. First results in about a quarter. You run two systems side by side for a long time.' }, { v: 'domain', l: 'Strangler by domain + ACL', hint: 'Like "by route", but the pieces follow business areas, and an anti-corruption layer (ACL) translates the old data model. A cleaner result. It needs about a quarter of modelling work first.' }, { v: 'bba', l: 'Branch by abstraction', hint: 'Inside one codebase: put an interface in front of a component, build a new implementation behind it, then switch. Fast and safe for a library or a data-access layer. It does not split the application into services.' }] },
        { id: 'data', label: 'Where the new code keeps its data', hint: 'Code is easy to move. Data is the hard part: who writes it, and how the old and new stores stay equal.', type: 'seg', value: 'cdc', options: [
          { v: 'shared', l: 'Shared legacy DB', hint: 'The new code reads and writes the old database (DB). Fastest start, and the data cannot drift. But the new code now depends on every old table, so you have not really separated anything.' }, { v: 'cdc', l: 'CDC sync', hint: 'Change data capture (CDC): the old system stays the only writer, and a tool copies every change into the new service\'s own database. Easy rollback. The copy is about a second behind.' }, { v: 'dual', l: 'Dual write', hint: 'The application writes to both databases itself. It looks simple. But the two writes are not one transaction, so a crash between them leaves the databases different, with no warning.' }, { v: 'owned', l: 'Service-owned from day 1', hint: 'The new service has its own database and is the only writer from the start. The cleanest ownership. It needs a one-time data migration first, and going back needs a copy job in the other direction (reverse sync).' }] },
        { id: 'verify', label: 'How you check the new code before users rely on it', hint: 'The old system has rules nobody wrote down. This is how you find them.', type: 'seg', value: 'shadow', options: [
          { v: 'none', l: 'None (tests only)', hint: 'Rely on the test suite. Cheapest. But tests cover only the rules you know about, so users find the hidden ones.' }, { v: 'shadow', l: 'Shadow + diff', hint: 'Copy real requests to the new code and compare its answers with the old ones (the diff). Users still get the old answer. It finds answers that look fine but are wrong. Cost: extra tooling and about two more months.' }, { v: 'canary', l: 'Canary only', hint: 'Send a small share of real users to the new code and watch errors and response time. It catches crashes and slowness. It does not catch a wrong answer that looks normal.' }] },
        { id: 'gran', label: 'How you move users over', hint: 'The size of each step. Smaller steps mean fewer users are hit when something is wrong.', type: 'seg', value: 'ramp', options: [
          { v: 'flip', l: 'One flag flip (0 → 100%)', hint: 'Each route moves from all-old to all-new in one step. Simple. If the new code is wrong, every user of that route is hit at once.' }, { v: 'ramp', l: '% ramp (1 → 5 → 25 → 100)', hint: 'Raise the share of users in steps and watch each step. A problem hits few users, and you turn the dial back in seconds.' }, { v: 'tenant', l: 'Tenant by tenant', hint: 'Move one customer organisation (tenant) at a time, starting with internal or friendly ones. Each customer\'s data stays in one system. It takes a few months longer.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const A = s.approach, D = s.data, V = s.verify, G = s.gran;
        const big = A === 'bigbang';
        // downtime risk (goodness = low risk)
        let down = { bigbang: 0.15, route: 0.65, domain: 0.7, bba: 0.65 }[A] + { none: -0.1, shadow: 0.12, canary: 0.15 }[V] + { flip: -0.1, ramp: 0.12, tenant: 0.08 }[G];
        if (big && G !== 'flip') down += 0.05;
        // time to first value
        const ttfv = { bigbang: [0.08, '18–36 months (at the end)'], route: [0.85, '~1 quarter'], domain: [0.65, '~2 quarters (model + ACL first)'], bba: [0.9, '~1–2 months, inside the code'] }[A];
        let ttfvS = ttfv[0] - (V === 'shadow' ? 0.05 : 0) - (D === 'owned' && !big ? 0.15 : 0);
        // rollback ease
        let rb = big ? 0.15 : { flip: 0.6, ramp: 0.85, tenant: 0.8 }[G];
        rb += { shared: 0.1, cdc: 0, dual: -0.1, owned: -0.3 }[D];
        // data consistency risk (goodness = low risk)
        let dc = { shared: 0.65, cdc: 0.8, dual: 0.3, owned: big ? 0.35 : 0.6 }[D] + (V === 'shadow' ? 0.08 : 0);
        // team load
        let load = { bigbang: 0.25, route: 0.62, domain: 0.5, bba: 0.68 }[A] + { none: 0.05, shadow: -0.1, canary: -0.05 }[V] + { shared: 0.05, cdc: -0.1, dual: -0.08, owned: -0.05 }[D] + (G === 'tenant' ? -0.05 : 0);
        // total duration (months, illustrative)
        let months = { bigbang: 24, route: 18, domain: 22, bba: 9 }[A] + { shared: 0, cdc: 3, dual: 2, owned: 4 }[D] + { none: 0, shadow: 2, canary: 1 }[V] + (G === 'tenant' ? 3 : 0);
        if (big && V === 'none') months += 6; // late surprises
        const durS = clamp(1 - (months - 8) / 30);
        // coupling left behind
        const coup = { shared: [0.15, 'shared tables: distributed monolith'], cdc: [0.7, 'one writer, events out'], dual: [0.45, 'two writers to reconcile'], owned: [0.9, 'clean ownership'] }[D];

        const metrics = [
          { k: 'Downtime risk', v: down >= 0.75 ? 'low: slices, verified' : down >= 0.5 ? 'medium' : 'high: one big switch', s: clamp(down) },
          { k: 'Time to first value', v: ttfv[1], s: clamp(ttfvS) },
          { k: 'Rollback ease', v: big ? 'hard: whole system + data' : rb >= 0.75 ? 'toggle back in seconds' : rb >= 0.5 ? 'possible, needs care' : 'one-way: needs reverse sync', s: clamp(rb) },
          { k: 'Data consistency risk', v: { shared: 'low drift, high coupling', cdc: 'seconds of lag, one writer', dual: 'no atomicity across 2 DBs', owned: big ? 'mass migration on cut night' : 'big migration up front' }[D], s: clamp(dc) },
          { k: 'Team load', v: load >= 0.6 ? 'manageable' : load >= 0.4 ? 'heavy: two systems + tooling' : 'very heavy: feature freeze', s: clamp(load) },
          { k: 'Total duration', v: '≈ ' + months + ' months', s: durS, hint: 'illustrative' },
          { k: 'Coupling left behind', v: coup[1], s: coup[0] }
        ];

        const notes = [];
        if (big) notes.push('A rewrite has to rediscover <b>every undocumented rule</b> before it can launch, while the old system keeps changing. Fowler\'s bliki calls such rewrites far more complex than they seem and full of risk.');
        if (A === 'domain') notes.push('Splitting by <b>bounded context</b> (a business area with its own model; see the topic on Domain-Driven Design (DDD)) costs about a quarter of modelling up front. In return the <b>anti-corruption layer</b> stops old codes and flags leaking into the new model.');
        if (A === 'bba') notes.push('Branch by abstraction works <b>inside one codebase</b>: add an interface, move the callers to it, build the new implementation behind it, and switch on the main branch. Ideal for a library or a data-access layer. It does not split the application into separately deployed services by itself.');
        if (D === 'shared') notes.push('Reading the old tables gets you live fast, but you have moved <b>code, not ownership</b>. Any change to an old column can now break the new service.');
        if (D === 'dual') notes.push('A dual write can fail half-way (a crash, a timeout, a retry). Without an outbox or CDC, plus a nightly comparison, the two databases <b>drift apart unnoticed</b>.');
        if (D === 'cdc') notes.push('The old system stays the single writer while CDC fills the new database. Rollback stays easy because the old path never lost any data.');
        if (D === 'owned' && !big) notes.push('Owning the data from day 1 means a one-time migration before the first switch, and rollback needs a <b>reverse sync</b> back to the old tables.');
        if (V === 'none') notes.push('Without a parallel run you find differences in behaviour <b>in production, from users</b>. Tests only cover the rules you already know about.');
        if (V === 'canary') notes.push('A canary catches errors and slow responses, but not answers that are <b>wrong but look normal</b> (a tax rounded differently). A shadow comparison catches those.');
        if (G === 'flip' && !big) notes.push('One flip per route is still far safer than a big bang, but raising a percentage in steps limits how many users one bad step can hit.');
        if (G === 'tenant') notes.push('Moving tenant by tenant lets you start with internal or friendly customers and keeps each customer\'s data in one system at a time.');

        let verdict;
        if (big && V === 'none') verdict = '❌ <b>Bad for any system the business depends on.</b> A big-bang rewrite with no check on real traffic: every hidden rule shows up on switch-over night, for all users, with no easy way back. <b>To fix it:</b> choose a strangler approach, or at the very least add a shadow run.';
        else if (big) verdict = '⚠ <b>Still a big bang.</b> The verification helps, but nothing is delivered for years and the switch is all or nothing. Acceptable only for a small system you can swap back in days. <b>To fix it:</b> change the approach to "Strangler by route".';
        else if (D === 'dual' && V === 'none') verdict = '⚠ <b>Risky: two databases that nobody compares.</b> Dual writes with no verification will drift apart unnoticed. <b>To fix it:</b> switch the data option to "CDC sync", or add an outbox and a nightly comparison, and turn on "Shadow + diff".';
        else if (D === 'shared') verdict = '👍 <b>Good as a first step, bad as the end state.</b> You are live quickly, but it is new code on the old tables. <b>Next:</b> plan the move to "CDC sync" and then to data owned by the service, or you end up with a distributed monolith.';
        else if ((A === 'route' || A === 'domain') && (D === 'cdc' || D === 'owned') && V === 'shadow' && G !== 'flip') verdict = '✅ <b>Good for replacing a business-critical system.</b> A facade, pieces verified on real traffic, a gradual move of users, one writer per table and a toggle to go back. The cost: months of running two systems, and tooling to build and later remove. This is the answer to give in an interview.';
        else if (A === 'bba') verdict = '👍 <b>Good for replacing a component inside one codebase</b> (the data-access layer, a payment client, search). Not enough by itself to split out a separately deployed service: combine it with a facade for that.';
        else verdict = '👍 <b>Workable for a gradual migration, with a weak spot.</b> Look for the shortest bar: that is where the next incident will come from. <b>To fix it:</b> move toward the safest full set, which is "Shadow + diff", a percentage ramp and "CDC sync".';

        const labels = {
          facade: { bigbang: { label: 'Cut-over switch', sub: 'all or nothing' }, route: { label: 'Strangler facade', sub: 'routes by path' }, domain: { label: 'Strangler facade', sub: 'routes by bounded ctx' }, bba: { label: 'Abstraction seam', sub: 'interface in the code' } }[A],
          svc: big ? { label: 'Rewrite v2', sub: 'whole system' } : A === 'bba' ? { label: 'New impl', sub: 'behind interface' } : { label: 'Orders service', sub: 'new · extracted' },
          flags: { label: 'Toggle store', sub: { flip: 'route → on/off', ramp: 'route → % on new', tenant: 'tenant → old/new' }[G] },
          sdb: { label: 'Orders DB', sub: D === 'dual' ? 'second writer' : D === 'owned' ? 'service-owned' : 'CDC replica' }
        };
        const hide = [];
        if (A !== 'domain') hide.push('acl');
        if (V !== 'shadow') hide.push('diff');
        if (D !== 'cdc') hide.push('cdc');
        if (D === 'shared') hide.push('sdb');
        const flow = ['users>facade', 'flags>facade', 'facade>svc'];
        if (A === 'domain') flow.push('svc>acl', 'acl>mono');
        if (D === 'shared') flow.push('svc>mdb');
        else if (D === 'dual') flow.push(['svc>sdb', 'svc>mdb']);
        else flow.push('svc>sdb');
        if (D === 'cdc') flow.push('mdb>cdc', 'cdc>sdb');
        if (V === 'shadow') flow.push(['svc>diff', 'mono>diff']);
        const badges = {
          flags: [{ flip: 'off → on', ramp: '1→5→25→100%', tenant: 'tenant A, B…' }[G], 'info'],
          facade: big ? ['100% on one night', 'err'] : ['per-route', 'ok']
        };
        if (V === 'shadow') badges.diff = ['mismatch < 0.1%', 'ok'];
        if (D === 'dual') badges.svc = ['2 writes, no txn', 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          hot: big ? ['facade'] : [],
          warn: (D === 'shared' ? ['mdb'] : []).concat(D === 'dual' ? ['sdb', 'mdb'] : []),
          err: big && V === 'none' ? ['svc'] : [],
          ok: !big && V === 'shadow' ? ['svc'] : []
        };
      }
    },

    widget: {
      title: 'Strangler facade: migrate, shadow, ramp, roll back',
      caption: 'This is the routing table of a facade, with simulated requests flowing through it. Each row is one route, and its bar shows how many of its users are on the old system and how many on the new service. <b>Try the safe order first:</b> tap <b>/orders</b>, press <b>① Build new service</b>, then <b>② Shadow test</b> and watch the Δ count rise: each Δ is a difference between old and new answers that no user saw. Press <b>🔧 Fix differences</b>, then <b>③ Move more users</b> several times (1%, 5%, 25%, 50%, 100%). <b>Then try the wrong order:</b> pick <b>/payments</b>, build it and move users without a shadow test. Real users now get errors (✖), and the auto-rollback sends the route back to 0%. Notice that a mistake on one route at 5% touches a tiny share of all traffic. The log says after each action whether it was the right move.'
    },

    realWorld: {
      intro: 'The pattern is twenty years old. The best evidence is from teams who wrote down how they verified each step.',
      timeline: [
        { when: '2004 → 2024', who: 'Martin Fowler', title: 'Strangler (Fig) Application', text: 'Fowler named the pattern in 2004 after the strangler figs he saw in Queensland rainforests, arguing that rewrites of critical systems are far more complex and risky than they look. He describes <b>event interception</b> and <b>asset capture</b> as the core moves. The page, renamed "Strangler Fig Application", was substantially revised in 2024.', src: 0 },
        { when: '2000s', who: 'Paul Hammant · Fowler', title: 'Branch by Abstraction', text: 'Paul Hammant coined the name while arguing for trunk-based development (crediting Stacy Curl with the idea). Fowler describes it: add an abstraction in front of the supplier, move clients onto it, build the new supplier behind it, then switch.', src: 1 },
        { when: '2016', who: 'GitHub', title: 'Scientist 1.0 open-sourced', text: 'Built when GitHub rewrote its <b>permissions code</b>, one of its most critical systems. Scientist runs the old (control) and new (candidate) paths, <b>randomises their order</b>, times both, returns the control result and publishes mismatches.', src: 6 },
        { when: '2017 · 2022', who: 'Ford, Parsons, Kua (+ Sadalage)', title: 'Building Evolutionary Architectures', text: 'Defines an evolutionary architecture as one that supports <b>guided, incremental change across multiple dimensions</b>, and uses <b>fitness functions</b> (atomic vs holistic, triggered vs continual) to protect what matters. The 2nd edition (2022) goes deeper on automating governance with them.', src: 3 },
        { when: '2019', who: 'Sam Newman', title: 'Monolith to Microservices', text: 'Catalogues the migration patterns side by side: strangler fig, <b>branch by abstraction</b>, <b>parallel run</b> (with a credit-derivative pricing example), decorating collaborator, change data capture, and how to split the database.', src: 5 },
        { when: '2019–20', who: 'Shopify', title: 'Storefront rewrite verified in production', text: 'Shopify rewrote the software behind all online storefronts starting in January 2019. A <b>verifier service</b> compared status, headers and body of legacy and new responses (with time and randomness pinned), and routing sent request types to the new renderer only once they had passed verification. Shopify reported the new renderer as roughly <b>5× faster</b> on average.', src: 9 },
        { when: '~2020', who: 'Shopify', title: 'Strangling the Shop "God object"', text: 'The Shop model was over <b>3,000 lines</b>. With zero downtime as a hard requirement, the team rejected a big-bang change and used the strangler fig in a documented <b>7-step</b> process, starting with store settings: for a while writers persisted to the new table <b>and</b> the old one, so reads could move over safely.', src: 8 },
        { when: '2021–24', who: 'Thoughtworks', title: 'Patterns of Legacy Displacement', text: 'Ian Cartwright, Rob Horn and James Lewis describe <b>Transitional Architecture</b>: temporary seams such as an event router (Event Interception) that exist only to make displacement safe and are removed afterwards.', src: 2 },
        { when: '2023', who: 'GitHub', title: 'merge-ort switched over with Scientist', text: 'GitHub ran old (libgit2) and new (merge-ort) merges side by side in production. For its own monolith repo it saw a <b>10× speed-up</b> in both average and p99; one rebase experiment took 2.56 hours of compute on the old path vs under 10 minutes on the new.', src: 7 },
        { when: 'today', who: 'AWS · Microsoft', title: 'Cloud guidance and tooling', text: 'AWS frames the pattern as <b>transform, coexist, eliminate</b>, warns that the proxy can become a single point of failure or bottleneck, and ships Migration Hub Refactor Spaces for it. Azure\'s guide applies the same idea to decomposing the database step by step.', src: 13 }
      ],
      lessons: [
        'Own the <b>seam</b> first (facade or event router); every later step is a routing change.',
        'Verify with <b>real traffic</b>: shadow and diff find the rules nobody wrote down.',
        'Move <b>data ownership</b>, not just code; one writer per table at any moment.',
        'Keep rollback cheap until the end, then <b>delete transitional parts</b> on purpose.',
        'Decide when to stop: a fenced, frozen legacy core can be a valid end state.'
      ],
      sources: [
        { title: 'Strangler Fig Application', url: 'https://www.martinfowler.com/bliki/StranglerFigApplication.html', pub: 'Martin Fowler, bliki (2004, revised 2024)' },
        { title: 'Branch By Abstraction', url: 'https://www.martinfowler.com/bliki/BranchByAbstraction.html', pub: 'Martin Fowler, bliki' },
        { title: 'Patterns of Legacy Displacement', url: 'https://martinfowler.com/articles/patterns-legacy-displacement', pub: 'Cartwright, Horn, Lewis (Thoughtworks) on martinfowler.com' },
        { title: 'Building Evolutionary Architectures', url: 'https://nealford.com/books/buildingevolutionaryarchitectures.html', pub: 'Neal Ford, Rebecca Parsons, Patrick Kua, Pramod Sadalage (O\'Reilly)' },
        { title: 'Building Evolutionary Architectures, 2nd edition', url: 'https://www.thoughtworks.com/en-us/insights/books/building-evolutionaryarchitectures-second-edition', pub: 'Thoughtworks, 2022' },
        { title: 'Monolith to Microservices', url: 'https://samnewman.io/books/monolith-to-microservices/', pub: 'Sam Newman (O\'Reilly)' },
        { title: 'Scientist: Measure Twice, Cut Once', url: 'https://github.blog/engineering/infrastructure/scientist/', pub: 'GitHub Engineering, 2016' },
        { title: 'Scaling merge-ort across GitHub', url: 'https://github.blog/engineering/infrastructure/scaling-merge-ort-across-github', pub: 'GitHub Engineering, 2023' },
        { title: 'Refactoring Legacy Code with the Strangler Fig Pattern', url: 'https://shopify.engineering/refactoring-legacy-code-strangler-fig-pattern', pub: 'Shopify Engineering' },
        { title: 'How Shopify Reduced Storefront Response Times with a Rewrite', url: 'https://shopify.engineering/how-shopify-reduced-storefront-response-times-rewrite', pub: 'Shopify Engineering' },
        { title: 'How to Dynamically Route Storefront Traffic', url: 'https://shopify.engineering/dynamically-route-storefront-traffic', pub: 'Shopify Engineering' },
        { title: 'A Packwerk Retrospective', url: 'https://shopify.engineering/a-packwerk-retrospective', pub: 'Shopify Engineering, 2024' },
        { title: 'Strangler Fig pattern', url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig', pub: 'Microsoft Azure Architecture Center' },
        { title: 'Strangler fig pattern', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/modernization-decomposing-monoliths/strangler-fig.html', pub: 'AWS Prescriptive Guidance' },
        { title: 'Strangler fig pattern (cloud design patterns)', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html', pub: 'AWS Prescriptive Guidance' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Overall approach', '<b>Big-bang rewrite</b>: a clean design and one switch', '<b>Strangler fig</b>: something delivered every quarter, and every step can be undone', 'Rewrite only a small system you can replace and swap back in about a week. Migrate everything else gradually.'],
        ['Where you intercept calls (the seam)', '<b>Facade or proxy</b> at the edge (web routes, messages)', '<b>Branch by abstraction</b>: an interface inside the code', 'A facade to split out separately deployed services. An interface to replace a component inside one codebase. Large migrations use both.'],
        ['How you verify', '<b>Shadow + diff</b>: finds answers that look fine but are wrong', '<b>Canary</b>: finds errors and slow responses on a few real users', 'Shadow the reads first, then run a canary. To shadow writes you need a test area or a dry-run mode.'],
        ['Data', '<b>Change data capture (CDC) from the old database</b>: one writer, easy rollback', '<b>Owned by the service early</b>: clean ownership sooner', 'Use CDC while you might still roll back. Hand ownership to the service once the route is stable, with a reverse sync for the old modules that still read the tables.'],
        ['Unit of each switch', '<b>Share of traffic</b>: a smooth ramp and fast feedback', '<b>One tenant at a time</b>: a whole customer on one side', 'A share for reads that keep no state. Per tenant when all of a customer\'s data must live in one system at a time.'],
        ['End state', '<b>Retire the old system fully</b>', '<b>Keep a small, fenced old core</b>, frozen', 'Retire it when the last routes are cheap to move. Fence it when they are rarely used and stable.']
      ]
    },
    failures: [
      { f: 'The big-bang rewrite stalls (the second-system effect: the replacement grows bigger than planned)', detect: 'No real users on the new system after 6+ months. The list of features still missing keeps growing.', fix: 'Stop. Put a facade in front, ship the most valuable piece behind it, and continue piece by piece.' },
      { f: 'Distributed monolith', detect: 'New services read the old tables. One schema change needs several teams to deploy together.', fix: 'Add a fitness function that fails the build when code reads another schema. Copy data with change data capture (CDC) into stores the services own. Keep one writer per table.' },
      { f: 'Dual writes drift apart', detect: 'Nightly row counts or checksums differ between the old and new stores.', fix: 'Use a single writer plus CDC or a transactional outbox (the message is saved in the same transaction as the data). Run a comparison job that blocks the next ramp step when it finds a difference.' },
      { f: 'Shadow traffic causes real side effects', detect: 'Duplicate emails, charges or orders come from the new code path.', fix: 'Shadow reads only. Or replace outgoing calls in the new code with stubs, or use idempotency keys (a key that marks a repeat) and a dry-run flag.' },
      { f: 'The facade becomes a bottleneck or a single point of failure (SPOF)', detect: 'Alarms on the facade\'s 99th-percentile (p99) response time and load. An outage when one copy dies.', fix: 'Keep no state in it and run several copies. Keep the routing rules simple and cached. Load-test it like any other edge component.' },
      { f: 'Rollback is no longer possible', detect: 'The old path was deleted, or the old database stopped receiving writes, while the route is still ramping up.', fix: 'Keep the old system as the writer (or run a reverse sync) until the route has run at 100% for an agreed settling period.' },
      { f: 'The migration never ends', detect: 'Temporary parts (comparison, sync, facade rules) are more than a year old. The old system\'s cost stays flat.', fix: 'Write exit criteria in the architecture decision record (ADR). Show a visible chart of routes and old-system cost going down. Decide on purpose to retire or fence the rest.' }
    ],

    interview: [
      { q: 'What is the strangler fig pattern, and why prefer it to a rewrite?', a: '<p>Martin Fowler named it in 2004. You put an <b>interception layer</b> (a facade, proxy or event router) in front of the old (legacy) system. Then you move functions to new code <b>piece by piece</b>, and route each piece over when it is ready. You continue until the old system can be retired.</p><p>Compared with a rewrite: you deliver value early, the old system can keep changing in a controlled way, each step can be <b>verified and undone</b>, and you never bet everything on one switch-over.</p>', fu: 'What did Fowler mean by event interception and asset capture?', lvl: 'core' },
      { q: 'What is evolutionary architecture, and what is a fitness function?', a: '<p>Ford, Parsons and Kua define an evolutionary architecture as one that supports <b>guided, incremental change across multiple dimensions</b>: many small, steered changes to code, data and operations.</p><p>A <b>fitness function</b> is an objective check of one property of the architecture, ideally automated. Examples: a dependency rule in continuous integration (CI), using ArchUnit or Packwerk; a contract test; a 99th-percentile (p99) response-time budget in production; "no service reads another\'s tables". They are the guardrails that make many small changes safe.</p>', fu: 'Give one atomic and one holistic fitness function.', lvl: 'core' },
      { q: 'How do you choose the first piece to extract?', a: '<ul><li><b>Clear boundary</b>: a business capability that few other parts call into. Domain-Driven Design (DDD) and event storming help find it.</li><li><b>Real value</b>: something the business wants to change faster.</li><li><b>Small blast radius</b>: if it fails, few users are hurt. Not the payment core on day one.</li><li><b>Can be intercepted</b>: its inputs pass through a seam you control.</li></ul><p>The first piece also proves the platform: facade, continuous integration (CI), monitoring and toggles.</p>', lvl: 'core' },
      { q: 'How would you verify that the new service behaves like the old one?', a: '<p>With a <b>parallel run</b>. Send the same request to both, <b>return the old answer</b>, then compare and log the differences. GitHub\'s Scientist and Shopify\'s storefront verifier work this way.</p><p>Filter out harmless noise (timestamps, ordering, ids). Measure the mismatch rate per route. Start a canary only when it is below an agreed bar. Shadow <b>reads</b>; writes need a test area, stubs or a dry-run mode.</p>', fu: 'Why randomise the order in which control and candidate run?', lvl: 'core' },
      { q: 'How do you migrate the data when the monolith has one shared database?', a: '<ol><li>Start with the new service reading through an <b>anti-corruption layer (ACL)</b>, a translator, or through a database view. Never add new direct table dependencies.</li><li>Stream changes with <b>change data capture (CDC)</b> into a store the service owns. The old system stays the single writer.</li><li>Move <b>write ownership</b> one entity at a time, with a reverse sync for modules that still read the old tables.</li><li>Compare both sides with counts and checksums. Remove the old tables when nobody reads them.</li></ol>', lvl: 'deep' },
      { q: 'Why are dual writes dangerous, and what do you use instead?', a: '<p>Writing to two databases from application code is <b>not atomic</b>: the two writes are not one all-or-nothing step. A crash, timeout or retry between them leaves the databases different, and nothing tells you.</p><p>Use <b>one writer</b> and pass the change on. Either use change data capture (CDC) from the database log, or a <b>transactional outbox</b>: a message row written in the same transaction as the data. Add a comparison job either way.</p>', lvl: 'core' },
      { q: 'Strangler fig vs branch by abstraction: when do you use which?', a: '<p>The <b>strangler fig</b> intercepts at the edge of the system (web routes, queues, files). It moves functions to a <b>separately deployed</b> service.</p><p><b>Branch by abstraction</b> works <b>inside one codebase</b>. Put an interface in front of a component, move the callers onto it, build the new implementation behind it, then switch on the main branch (trunk) with a toggle. It suits swapping an object-relational mapping (ORM) library, a payment client or a module. Big migrations often use both.</p>', lvl: 'core' },
      { q: 'What does an anti-corruption layer do in a migration?', a: '<p>An anti-corruption layer (ACL) is a <b>translator</b> between the old model and the new domain model. The idea comes from Eric Evans\'s Domain-Driven Design (DDD). It maps codes, flags, odd keys and IDs, so old concepts do not leak into the new service.</p><p>It also contains change: when the old behaviour shifts, only the ACL changes. It is temporary, and it should shrink as the old side shrinks.</p>', lvl: 'deep' },
      { q: 'How do you design rollback for a route that is at 25% on the new service?', a: '<p>The routing lives in a <b>toggle or the gateway configuration</b>. So rollback means setting <code>/orders</code> to 0%. Ideally this is automatic when error-rate alerts fire or when errors use up the service level objective (SLO) allowance too fast.</p><p>The precondition is the <b>data</b>: the old system must still have everything. Either it is still the writer with change data capture (CDC) copying out, or a reverse sync keeps it filled. Keep that true until the route has run at 100% for an agreed settling period.</p>', lvl: 'deep' },
      { q: 'When do you stop strangling?', a: '<p>When moving the next route costs more than it saves. The last routes are usually rarely used admin screens and batch features.</p><p>The options: <b>retire</b> unused features, <b>fence and freeze</b> a small old core behind the facade, or finish. Make it an explicit, recorded decision in an architecture decision record (ADR). Then delete the temporary parts, so they do not become the next legacy.</p>', lvl: 'deep' },
      { q: 'Your CTO wants a full rewrite in 18 months. How do you convince them otherwise?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience. CTO = chief technology officer.</em><br><b>Situation</b>: a core platform slows every release. <b>Task</b>: modernise it without a risky rewrite. <b>Action</b>: frame it as business risk. A rewrite delivers nothing for 18 months, chases a moving target and ends in one all-or-nothing switch-over. Propose the first piece behind a facade within one quarter, with a mismatch dashboard and a toggle to go back. Add a quarterly chart of old routes and old-system cost going down. <b>Result</b>: value in the first quarter, and a migration the board can track and stop at any time.</p>', lvl: 'core' },
      { q: 'What can go wrong with the facade itself?', a: '<p>It sits on every request, so it can become a <b>single point of failure (SPOF)</b> or a bottleneck that slows every response. Amazon Web Services (AWS) guidance calls this out. Keep no state in it, run several copies, keep the routing logic simple and cached, and give it its own service level objective (SLO).</p><p>Also stop it from turning into a "smart" integration layer full of business logic. It should route, not decide.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Spring Cloud Gateway: weighted split for /orders/**', lang: 'yaml',
        code: `# application.yml (Spring Cloud Gateway 4.3+, Spring Boot 3.5)
# Older versions use the prefix spring.cloud.gateway.routes
spring:
  cloud:
    gateway:
      server:
        webflux:
          routes:
            - id: orders-new            # 20% of /orders traffic
              uri: http://orders-svc:8080
              order: 0
              predicates:
                - Path=/orders/**
                - Weight=orders, 20
            - id: orders-legacy         # 80% stays on the monolith
              uri: http://legacy-monolith:8080
              order: 0
              predicates:
                - Path=/orders/**
                - Weight=orders, 80
            - id: orders-beta-tenants   # opt-in cohort, always new
              uri: http://orders-svc:8080
              order: -1
              predicates:
                - Path=/orders/**
                - Header=X-Tenant, (acme|globex)
            - id: legacy-catch-all      # everything not yet strangled
              uri: http://legacy-monolith:8080
              order: 1000
              predicates:
                - Path=/**`,
        note: 'Routes in the same <code>Weight</code> group split traffic by their weights; each request is placed independently, so add a cookie or header rule if a user must stay on one side. Ramping is a config change (Spring Cloud Config refresh), and rollback is setting the weights to 0/100.'
      },
      {
        title: 'Java: parallel-run comparator (return legacy, log diffs)', lang: 'java',
        code: `// Spring Boot 3.3+, Java 21. Reads only: never shadow non-idempotent writes.
@Service
public class OrdersParallelRun {
  private static final Logger log = LoggerFactory.getLogger(OrdersParallelRun.class);
  private static final Set<String> NOISE = Set.of("generatedAt", "traceId");
  private final RestClient legacy, candidate;
  private final ObjectMapper json;
  private final MeterRegistry meters;
  private final ExecutorService shadow = Executors.newVirtualThreadPerTaskExecutor();

  public OrdersParallelRun(RestClient.Builder b, ObjectMapper json, MeterRegistry meters) {
    this.legacy = b.clone().baseUrl("http://legacy-monolith:8080").build();
    this.candidate = b.clone().baseUrl("http://orders-svc:8080").build();
    this.json = json; this.meters = meters;
  }

  public ResponseEntity<String> getOrder(String id) {
    ResponseEntity<String> control = call(legacy, id);   // the user always gets this
    shadow.submit(() -> compare(id, control));            // never blocks the user
    return control;
  }

  private void compare(String id, ResponseEntity<String> control) {
    String result;
    try {
      ResponseEntity<String> cand = call(candidate, id);
      boolean same = control.getStatusCode().equals(cand.getStatusCode())
          && normalise(control.getBody()).equals(normalise(cand.getBody()));
      result = same ? "match" : "mismatch";
      if (!same) log.warn("orders diff id={} legacy={} new={}", id, control.getBody(), cand.getBody());
    } catch (Exception e) {
      result = "candidate_error";
    }
    meters.counter("parallel_run", "route", "/orders", "result", result).increment();
  }

  private ResponseEntity<String> call(RestClient c, String id) {
    return c.get().uri("/orders/{id}", id).retrieve()
        .onStatus(HttpStatusCode::isError, (req, res) -> { })  // compare errors too
        .toEntity(String.class);
  }

  private JsonNode normalise(String body) throws JsonProcessingException {
    JsonNode n = json.readTree(body == null ? "null" : body);
    if (n instanceof ObjectNode o) NOISE.forEach(o::remove);
    return n;
  }
}`,
        note: 'The same idea as GitHub\'s Scientist: control result returned, candidate measured and compared, mismatches counted per route. Sample (e.g. 10% of requests) if the candidate cannot take full load, and put a timeout on the candidate client.'
      },
      {
        title: 'Postgres: migration status and a guarded promotion', lang: 'sql',
        code: `CREATE TYPE cutover_state AS ENUM
  ('LEGACY','SHADOW','CANARY','NEW','ROLLED_BACK','RETIRED');

CREATE TABLE route_migration (
  route       text NOT NULL,                 -- '/orders/**'
  tenant_id   text NOT NULL DEFAULT '*',     -- '*' = all tenants
  state       cutover_state NOT NULL DEFAULT 'LEGACY',
  new_pct     smallint NOT NULL DEFAULT 0 CHECK (new_pct BETWEEN 0 AND 100),
  owner_team  text NOT NULL,
  version     int  NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (route, tenant_id)
);

CREATE TABLE shadow_result (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  route       text NOT NULL,
  matched     boolean NOT NULL,
  diff        jsonb,
  observed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON shadow_result (route, observed_at);

-- Promote SHADOW -> CANARY 5% only if the last 24 h had enough samples
-- and fewer than 0.1% mismatches. 0 rows returned = gate not met.
UPDATE route_migration m
   SET state = 'CANARY', new_pct = 5, version = version + 1, updated_at = now()
 WHERE m.route = '/orders/**' AND m.tenant_id = '*' AND m.state = 'SHADOW'
   AND (SELECT count(*) >= 10000
               AND avg((NOT matched)::int) < 0.001
          FROM shadow_result s
         WHERE s.route = m.route
           AND s.observed_at > now() - interval '24 hours')
RETURNING route, state, new_pct;`
      }
    ],

    related: ['architectural-styles', 'ddd', 'cdc-pipelines', 'zero-downtime-migrations', 'deployment-strategies', 'sd:api-gateway']
  };

  /* knobs diagram = architecture + the extra data paths used by the shared-DB and dual-write choices */
  const a = TOPIC.architecture;
  TOPIC.knobs.diagram = {
    title: a.title,
    nodes: a.nodes,
    edges: a.edges.concat([{ from: 'svc', to: 'mdb', dashed: true, bend: -0.35 }])
  };
  SD.register(TOPIC);
})();
