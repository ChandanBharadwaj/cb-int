(function () {
  // Change-coupling model: a share of changes touches more than one service; each extra service costs coordination.
  const m = (v) => {
    const svc = Math.round(v.svc), teams = Math.min(Math.round(v.teams), svc), k = Math.round(v.touched);
    const crossN = v.chg * v.cross / 100;
    const perTeam = svc / teams;
    // chance that another touched service belongs to the same team, if services are spread evenly
    const same = svc > 1 ? Math.max(0, (perTeam - 1) / (svc - 1)) : 1;
    const multiTeam = crossN * (1 - Math.pow(same, k - 1));
    return { svc, teams, k, crossN, perTeam, multiTeam, hours: crossN * (k - 1) * v.hrs };
  };
  const r1 = (x) => (x >= 100 ? Math.round(x).toLocaleString('en-US') : (Math.round(x * 10) / 10).toString());

  SD.register({
    slug: 'ms-service-boundaries',
    domain: 10,
    title: 'Service Boundaries & Decomposition',
    examples: 'Amazon two-pizza teams, Shopify, Uber domains',
    tagline: 'Where you cut matters more than how small you cut. A good service boundary follows a <b>business capability</b> or a <b>subdomain</b>, is owned by <b>one team</b>, and keeps <b>things that change together</b> inside the same service.',
    tldr: {
      problem: 'A big system is usually split into <b>services</b>: separate programs that each do one job and call each other over the network. Split in the wrong places and every feature needs three services, three teams and three deploys in the right order. Split too little and one service becomes a traffic jam for every team. Both feel like "microservices do not work".',
      idea: 'Cut by what the <b>business does</b> (its <b>capabilities</b>, such as taking orders or delivering parcels), or by the <b>subdomains and bounded contexts</b> of Domain-Driven Design (DDD), a method for shaping software after the business. A subdomain is one part of the business problem. A bounded context is the area where one model and one set of words apply. Check the cut with evidence: <b>high cohesion</b> (the things inside one service change for the same reasons), <b>loose coupling</b> (a change in one service rarely forces a change in another), one owning team, private data. Measure it with <b>change coupling</b>: how often two pieces of code change in the same commit, read from version control.',
      insight: 'The test of a boundary is <b>independent change</b>: can one team ship a typical feature by changing and deploying one service? If most changes cross a boundary, the boundary is in the wrong place, whatever the diagram says. In an interview, say which axis you cut on, who owns each service, and what evidence would make you move a line.',
      numbers: [
        { v: '2 patterns', l: 'Chris Richardson (microservices.io) documents two ways to split: by business capability, or by Domain-Driven Design (DDD) subdomain' },
        { v: '5 revs · 30 %', l: 'defaults of the tool Code Maat: it reports two files as coupled after at least 5 shared revisions (commits) and a coupling degree of 30 % (tool documentation)' },
        { v: '1 owner', l: 'one team owns a service; a team may own several (rule of thumb)' }
      ]
    },

    intro: {
      what: 'Small systems are often one program with one database. As the product and the company grow, many teams edit that one program and get in each other\'s way. A common answer is to split it into <b>services</b>. A service is a program that is built, deployed (released to production) and run on its own. Other services reach it only through its <b>contract</b>: the list of requests it accepts and messages it sends.<br><br>A <b>service boundary</b> is the line that decides which code and data live inside one service. <b>Decomposition</b> is the act of choosing those lines. This page is about where to put them.<br><br>Two words describe a good line. <b>Cohesion</b> is how strongly the things inside one service belong together: with high cohesion they change for the same reasons. <b>Coupling</b> is how much a change in one service forces a change in another: you want it low. A good boundary has high cohesion inside and low coupling across.<br><br>The main idea: <b>cut by what the business does, not by technical shape.</b> A <b>business capability</b> is something the business does to create value, such as taking orders, taking payment or delivering parcels. Domain-Driven Design (DDD) gives a second, finer tool. It splits the business problem into <b>subdomains</b>, and it calls the area where one model and one vocabulary apply a <b>bounded context</b>. Both tools give lines that follow business behaviour. The two common wrong cuts follow technical shape instead: one service per database table (an <b>entity service</b>), or one service per technical layer (screens, rules, data).<br><br>Why it matters: a feature is a piece of business behaviour. When the lines follow behaviour, a typical feature changes one service, and one team ships it alone. When the lines follow tables or layers, the same feature changes several services, and several teams must agree and release in a fixed order. That is slower than having no split at all.<br><br>You can check a boundary with data. <b>Change coupling</b> counts how often two pieces of code change in the same commit. Code that keeps changing together belongs in the same service. If it sits in two services, the line between them is in the wrong place.',
      analogy: {
        icon: '🏬',
        title: 'Departments in a department store',
        text: 'A store is split into departments by what customers come for: shoes, kitchen, electronics. Each has its own staff, stock room and till. It is not split into "everyone who opens boxes" and "everyone who uses a till", because then selling one pair of shoes would need three departments. Services work the same way: cut by what the business does, not by technical step. The analogy stops at data: departments can share one stock system, but services should not share tables.'
      },
      problem: 'A shop splits its system by noun, one service per database table: a Customer service, an Order service and a Product service, each owned by a different team. Product asks for one feature: <b>gift wrapping at checkout</b>.<br><br>Gift wrapping needs a flag on the order (Order service), a price for the wrapping (Product service) and a saved preference (Customer service). It also changes what is charged (Payments) and what is packed (Shipping). <b>One feature now changes five services.</b> Five teams plan one release, and the services must go live in the right order, or one calls a field that another does not have yet.<br><br>Nothing is broken in the code. The lines are in the wrong place: they follow the tables, and the feature follows the behaviour "what the buyer picks while ordering". The question this page answers is <b>where do you draw the lines so that most changes stay inside one service?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One service per noun',
          text: 'The team lists the nouns in the database (Order, Customer, Product) and makes one service for each. It looks tidy, and each service is small. <b>This works until the first real feature arrives</b>, because a feature is rarely about one noun.',
          scene: {
            nodes: [
              { id: 'f', label: 'New feature', sub: 'gift wrapping', kind: 'person', at: [210, 0] },
              { id: 'a', label: 'Order svc', sub: 'order rows', kind: 'service', at: [70, 110] },
              { id: 'b', label: 'Product svc', sub: 'product rows', kind: 'service', at: [210, 110] },
              { id: 'c', label: 'Customer svc', sub: 'customer rows', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 'f', to: 'a' }, { from: 'f', to: 'b' }, { from: 'f', to: 'c' }],
            flow: [['f>a', 'f>b', 'f>c']],
            badges: { f: ['cut by noun', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'Every feature crosses every line',
          text: 'A business feature is a behaviour, not a noun. Gift wrapping needs a flag on the order, a price on the product and a preference on the customer. Three teams change three services and must <b>deploy in the right order</b>. The services also call each other for every request. <b>This is the problem:</b> the lines follow the tables, so every feature crosses every line, and the split makes delivery slower instead of faster.',
          scene: {
            nodes: [
              { id: 'f', label: 'New feature', sub: '3 teams, 3 deploys', kind: 'person', at: [210, 0] },
              { id: 'a', label: 'Order svc', sub: 'waits for others', kind: 'service', at: [70, 110] },
              { id: 'b', label: 'Product svc', sub: 'changed too', kind: 'service', at: [210, 110] },
              { id: 'c', label: 'Customer svc', sub: 'changed too', kind: 'service', at: [350, 110] }
            ],
            edges: [{ from: 'f', to: 'a' }, { from: 'f', to: 'b' }, { from: 'f', to: 'c' }, { from: 'a', to: 'b', bidi: true }, { from: 'b', to: 'c', bidi: true }],
            flow: ['f>a', 'a>b', 'b>c', 'c>b', 'b>a'],
            err: ['a'], warn: ['b', 'c'],
            badges: { f: ['lockstep release', 'err'], b: ['chatty', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Cut by what the business does',
          text: 'Regroup around capabilities, the things the business does: <b>Ordering</b> (cart, checkout, gift options), <b>Catalog</b> (products and prices), <b>Fulfilment</b> (pick, pack, ship). Each keeps its own view of "order" and "product" and its own data. Gift wrapping is now one change in Ordering, plus one event (a message stating what happened) that Fulfilment already listens to. <b>This is the fix because</b> the line now follows the behaviour, so one team ships the feature with one deploy. Choose otherwise only when you are one small team with one product: then do not split at all yet.',
          scene: {
            nodes: [
              { id: 'f', label: 'New feature', sub: '1 team, 1 deploy', kind: 'person', at: [210, 0] },
              { id: 'a', label: 'Ordering', sub: 'cart · checkout', kind: 'service', at: [70, 110] },
              { id: 'b', label: 'Catalog', sub: 'products · prices', kind: 'service', at: [350, 110] },
              { id: 'e', label: 'OrderPlaced', sub: 'event', kind: 'queue', at: [70, 220] },
              { id: 'c', label: 'Fulfilment', sub: 'pick · pack · ship', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'f', to: 'a' }, { from: 'a', to: 'e' }, { from: 'e', to: 'c' }, { from: 'a', to: 'b', dashed: true }],
            flow: ['f>a', 'a>e', 'e>c'],
            ok: ['a', 'c'],
            badges: { a: ['change stays here', 'ok'] }
          }
        }
      ],
      usedBy: ['Amazon (two-pizza teams that own a service)', 'Uber (services grouped into domains)', 'Shopify (components inside a modular monolith)', 'Spotify (squads own their services)', 'Netflix (teams own and run their services)'],
      whenToUse: [
        'You are about to <b>split a monolith</b> or add a new service and must decide what goes in it',
        'Features regularly need <b>several teams or several deploys</b> to ship',
        'A service has grown until <b>many teams edit it</b> and releases queue up'
      ],
      whenNot: [
        'You have one small team and one product: keep one deployable and read <a href="ms-monolith-vs-microservices.html">Monolith, Modular Monolith or Microservices</a> first',
        'You do not yet understand the domain: model it first with <a href="ddd.html">Domain-Driven Design</a>, then cut',
        'The pain is team structure, not code: see <a href="conways-law.html">Conway\'s Law &amp; Team Topologies</a>'
      ],
      glossary: [
        { term: 'Service', def: 'A program that is built, deployed and run on its own, and that other programs call over the network.' },
        { term: 'Service boundary', def: 'The line that decides which code and data belong to one service and what others may ask of it.' },
        { term: 'Decomposition', def: 'Splitting a system into services (or modules) by choosing the boundaries.' },
        { term: 'Contract', def: 'What a service promises to others: the requests it accepts, the answers it gives and the events it publishes.' },
        { term: 'Business capability', def: 'Something the business does to create value, such as taking orders or delivering parcels; it changes slowly even when the technology changes.' },
        { term: 'Domain-Driven Design (DDD)', def: 'A way of designing software that starts from the business and its vocabulary; it supplies the terms subdomain, bounded context and aggregate.' },
        { term: 'Subdomain', def: 'One part of the problem the business solves; Domain-Driven Design classes each as core (what makes the business special), supporting or generic.' },
        { term: 'Bounded context', def: 'The area in which one model and one vocabulary apply; the usual upper limit for the size of a service.' },
        { term: 'Aggregate', def: 'A small group of objects that must be saved together to stay correct, such as an order and its lines; the usual lower limit for the size of a service.' },
        { term: 'Cohesion', def: 'How strongly the things inside one service belong together; high cohesion means they change for the same reasons.' },
        { term: 'Coupling', def: 'How much a change in one service forces a change in another; you want it low and explicit.' },
        { term: 'Change coupling', def: 'Two files or modules that keep appearing in the same commits, measured from version-control history.' },
        { term: 'Coupling degree', def: 'The number Code Maat reports for a pair: shared commits divided by the average number of commits of the two, as a percentage.' },
        { term: 'Entity service', def: 'A service that wraps one noun or table (Customer, Order) and offers little more than create, read, update and delete.' },
        { term: 'CRUD', def: 'Create, read, update, delete: the four basic operations on stored data.' },
        { term: 'Event', def: 'A message that states a fact that already happened, such as OrderPlaced; other services can react to it without being called.' },
        { term: 'Event storming', def: 'A workshop where business and technical people map a process as a timeline of domain events on sticky notes.' },
        { term: 'Nano-service', def: 'A service so small that it cannot do anything useful without calling others, so its overhead outweighs its value.' },
        { term: 'Distributed monolith', def: 'Services that are deployed separately but must still be changed and released together; the costs of both styles and the benefits of neither.' },
        { term: 'PCI DSS', def: 'Payment Card Industry Data Security Standard: the security rules every system that handles card data must follow.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Cut by business capability or subdomain</b>, never by technical layer or by database table',
        '<b>High cohesion</b>: things that change for the same reason live in the same service',
        '<b>Loose coupling</b>: other services see a small, stable contract (the requests and events the service offers) and nothing else',
        '<b>One owning team</b> per service, able to build, deploy and run it',
        '<b>Private data</b>: no other service reads or writes its tables',
        '<b>No smaller than an aggregate, no larger than a bounded context</b>. An aggregate is a group of objects that must be saved together, such as an order and its lines. A bounded context is the area where one model and vocabulary apply (see <a href="ddd.html">Domain-Driven Design, DDD</a>)'
      ],
      nonFunctional: [
        'A typical feature changes <b>one</b> service: under about 10–20 % of changes cross a boundary (<em>rule of thumb</em>)',
        'Each service deploys alone, with no release ordered against another service',
        'One request touches few services synchronously (calling and waiting for the answer): aim for 3 or fewer in sequence (<em>rule of thumb</em>)',
        'A team can understand everything it owns: the cognitive load (how much there is to keep in mind) stays within one team',
        'A new engineer can find the owner of any service in under a minute (service catalog)',
        'Boundaries are reviewed with data (change coupling, cross-team tickets) at least twice a year'
      ],
      outOfScope: [
        '<b>Entity services</b>: one service per noun, each a thin wrapper that only creates, reads, updates and deletes rows (CRUD), and that everyone calls',
        '<b>Layer services</b>: a "UI service", a "logic service" and a "data service"',
        '<b>Nano-services</b>: one function per service, more pipelines than people',
        '<b>Shared ownership</b>: a service that every team edits and nobody runs',
        '<b>Boundary by org chart only</b>: copying today\'s reporting lines without looking at the domain'
      ]
    },

    calculator: {
      intro: 'This models the monthly cost of changes that do not fit inside one service. You enter how many <b>services</b> and <b>teams</b> you have, how many <b>changes</b> you ship in a month, and what <b>share of them touch more than one service</b>. Each extra service a change touches means one more deploy to line up and some hours of meetings and waiting. Watch <b>Engineer-hours of coordination per month</b> and the last line, <b>What this means</b>. Try this: move the share of cross-service changes from 25 % down to 10 %, then up to 40 %. The cost follows that one slider far more than it follows the number of services.',
      inputs: [
        { id: 'svc', label: 'Services', help: 'How many separately deployed services the system has.', min: 1, max: 300, value: 40, log: true },
        { id: 'teams', label: 'Teams', help: 'How many teams own those services. The model spreads the services evenly over the teams.', min: 1, max: 60, value: 8 },
        { id: 'chg', label: 'Changes shipped per month', help: 'Features and fixes released in a month, across all teams.', min: 10, max: 5000, value: 400, log: true, fmt: 'num' },
        { id: 'cross', label: 'Share of changes that touch more than one service', help: 'The key measure of boundary quality. Lower is better. About 10 % or less means the lines fit the work.', min: 0, max: 80, value: 25, unit: '%' },
        { id: 'touched', label: 'Services touched by such a change', help: 'When a change does cross a boundary, how many services it has to change. Lower is better.', min: 2, max: 8, value: 3 },
        { id: 'hrs', label: 'Hours of coordination per extra service touched', help: 'Time spent on meetings, agreeing the contract change and waiting for an ordered release, for each service beyond the first. An estimate: put in your own.', min: 0.5, max: 16, value: 4, step: 0.5, unit: 'h' }
      ],
      outputs: [
        { label: 'Services per team', help: 'Services divided by teams. A team that owns far more services than it has people cannot look after them.', fmt: 'raw', f: (v) => r1(m(v).perTeam) },
        { label: 'Changes per month that cross a boundary', help: 'Changes shipped times the cross-service share. Lower is better.', fmt: 'raw', f: (v) => r1(m(v).crossN) },
        { label: 'Extra deploys that must be coordinated per month', help: 'Each cross-boundary change needs one extra deploy for every service beyond the first. Lower is better.', fmt: 'raw', f: (v) => r1(m(v).crossN * (m(v).k - 1)) },
        { label: 'Changes per month that need two or more teams', help: 'Cross-boundary changes where the touched services belong to different teams. These are the slow ones. Lower is better.', fmt: 'raw', f: (v) => r1(m(v).multiTeam) },
        { label: 'Engineer-hours of coordination per month', help: 'Extra deploys times the hours per extra service. The second figure converts it to full-time equivalents (FTE): one person working a 160-hour month. Lower is better.', fmt: 'raw', f: (v) => r1(m(v).hours) + ' h (≈ ' + r1(m(v).hours / 160) + ' FTE)' },
        { label: 'What this means', help: 'A plain reading of the cross-service share: up to 10 % is healthy, up to 30 % needs a look at the worst pairs, above that the lines should be redrawn.', fmt: 'raw', f: (v) => (v.cross <= 10 ? 'good: boundaries fit the work' : v.cross <= 30 ? 'warning: review the pairs of services that change together most' : 'bad: redraw the boundaries (merge services or move code)') }
      ],
      note: '<b>How the numbers are worked out.</b> The model is simple on purpose. A change that touches <i>k</i> services needs <i>k − 1</i> extra deploys. Each extra deploy costs the coordination hours you entered (meetings, contract changes, ordered releases); that figure is an <em>estimate</em> you should replace with your own. "Two or more teams" assumes services are spread evenly over teams. The 10 % and 30 % limits in the last line are <em>rules of thumb</em>, not research results. <b>What to notice:</b> the cost depends mostly on the share of changes that cross a boundary, not on how many services you have. Get your real share from your commits and tickets; the widget below shows how.'
    },

    api: [
      { m: 'DOC', p: 'Capability map', d: 'A one-page tree of what the business does (sell, take payment, deliver, support), 2 levels deep. Each leaf names the service or module that implements it and the owning team. Gaps and overlaps show up at once.' },
      { m: 'DOC', p: 'Event-storming board', d: 'The process as a timeline of <b>domain events</b> (past tense), with commands, actors and policies. Boundaries appear where the vocabulary changes or where a <b>pivotal event</b> hands work to another group.' },
      { m: 'DOC', p: 'Context map', d: 'Bounded contexts and the relationship between each pair (customer/supplier, anti-corruption layer, published language). Detail on the <a href="ddd.html">DDD page</a>.' },
      { m: 'YAML', p: 'catalog-info.yaml (service catalog entry)', d: 'One file per service in its repo: <code>owner</code>, <code>system</code> (the domain it belongs to), <code>providesApis</code>, <code>dependsOn</code>, lifecycle. Makes ownership and dependencies queryable.' },
      { m: 'SQL', p: 'Change-coupling report', d: 'From <code>git log</code>: pairs of modules that change in the same commit, with shared revisions and a coupling degree. Run it across repos by grouping commits per ticket id.' },
      { m: 'ADR', p: 'ADR-031: Move gift options from Catalog to Ordering', d: 'The evidence (coupling numbers, cross-team tickets), the options (merge, move, new service), the data migration, and how the contract with other services changes.' }
    ],
    dataModel: [
      { name: 'service_catalog', store: 'Service catalog (e.g. Backstage) or Postgres', fields: [['service', 'text', 'pk'], ['owner_team', 'text', 'idx'], ['capability', 'text'], ['subdomain_type', 'core|supporting|generic'], ['domain', 'text', 'idx'], ['tier', 'smallint']], note: 'Exactly one <code>owner_team</code>. A service with no owner, or with two, is the first thing to fix.' },
      { name: 'change_coupling', store: 'Analytics table, rebuilt nightly from git', fields: [['module_a', 'text', 'pk'], ['module_b', 'text', 'pk'], ['revs_a', 'int'], ['revs_b', 'int'], ['shared_revs', 'int'], ['degree_pct', 'numeric(5,1)', 'idx']], note: '<code>degree = shared / average(revs_a, revs_b)</code>, the formula Code Maat uses. High degree across two services means the boundary leaks.' },
      { name: 'cross_team_change', store: 'Derived from the issue tracker', fields: [['ticket', 'text', 'pk'], ['teams', 'text[]'], ['services', 'text[]'], ['lead_time_days', 'numeric'], ['closed_at', 'date', 'idx']], note: 'Tickets that needed more than one team. Count and lead time per month are the outcome metrics for a boundary change.' },
      { name: 'boundary_decision', store: 'ADR repository', fields: [['adr_id', 'text', 'pk'], ['decision', 'split|merge|move|keep'], ['services', 'text[]'], ['evidence', 'text'], ['decided_at', 'date']], note: 'Boundaries are decisions with a date and a reason, so they can be revisited when the evidence changes.' }
    ],

    architecture: {
      title: 'A shop cut by capability: services, owners and private data',
      nodes: [
        { id: 'tA', label: 'Storefront team', sub: 'owns Catalog', kind: 'team', wide: [280, 0], tall: [70, 0], tip: 'A stream-aligned team: a team that delivers one area of the product from start to finish. It owns the Catalog service end to end: code, data, deploys, on-call.' },
        { id: 'tB', label: 'Checkout team', sub: 'owns 2 services', kind: 'team', wide: [565, 0], tall: [350, 105], tip: 'Owns Ordering and Payments. One team can own several services; one service never has two owning teams.' },
        { id: 'tC', label: 'Logistics team', sub: 'owns Fulfilment', kind: 'team', wide: [850, 0], tall: [350, 420], tip: 'Owns Fulfilment. It reacts to events from Ordering and does not call back for order details.' },
        { id: 'client', label: 'Shopper', sub: 'web / app', kind: 'client', wide: [90, 220], tall: [210, 0], tip: 'Sees one shop. The internal boundaries should be invisible to the user.' },
        { id: 'gw', label: 'API gateway', sub: 'routes by path', kind: 'edge', wide: [280, 220], tall: [210, 105], tip: 'Routes /catalog to Catalog and /orders to Ordering. It holds no business logic.' },
        { id: 'cat', label: 'Catalog', sub: 'products · prices', kind: 'service', wide: [280, 110], tall: [70, 105], tip: 'Capability: present products. Read-heavy, cacheable, changes when merchandising changes.' },
        { id: 'catdb', label: 'Catalog DB', sub: 'private', kind: 'store', wide: [90, 110], tall: [70, 210], tip: 'The Catalog database (DB). Only Catalog reads and writes these tables. Other services get product data from the API or from events.' },
        { id: 'ord', label: 'Ordering', sub: 'cart · checkout', kind: 'service', wide: [470, 110], tall: [210, 210], tip: 'Capability: take orders. Keeps its own copy of the product name and price at the time of purchase.' },
        { id: 'orddb', label: 'Orders DB', sub: 'private', kind: 'store', wide: [470, 220], tall: [70, 315], tip: 'Order lines store the price and title that applied when the order was placed, so Ordering does not need Catalog to show an old order.' },
        { id: 'pay', label: 'Payments', sub: 'charge · refund', kind: 'service', wide: [660, 110], tall: [350, 210], tip: 'Capability: take money. Separate because of its different risk, its release pace and the card-data security rules it must meet: the Payment Card Industry (PCI) Data Security Standard (DSS).' },
        { id: 'bus', label: 'Event bus', sub: 'Kafka topics', kind: 'queue', wide: [660, 220], tall: [210, 315], tip: 'Carries facts such as OrderPlaced. Lets Fulfilment react without Ordering knowing it exists.' },
        { id: 'ful', label: 'Fulfilment', sub: 'pick · pack · ship', kind: 'service', wide: [850, 110], tall: [350, 315], tip: 'Capability: deliver the goods. Its "order" is a list of parcels and addresses, not prices.' }
      ],
      edges: [
        { from: 'tA', to: 'cat', dashed: true },
        { from: 'tB', to: 'ord', dashed: true },
        { from: 'tB', to: 'pay', dashed: true },
        { from: 'tC', to: 'ful', dashed: true },
        { from: 'client', to: 'gw' },
        { from: 'gw', to: 'cat' },
        { from: 'gw', to: 'ord' },
        { from: 'cat', to: 'catdb' },
        { from: 'ord', to: 'orddb' },
        { from: 'ord', to: 'pay' },
        { from: 'ord', to: 'bus' },
        { from: 'pay', to: 'bus' },
        { from: 'bus', to: 'ful' }
      ]
    },

    scenarios: [
      {
        id: 'local', title: 'Good boundary: one feature, one service', tone: 'ok',
        steps: [
          { text: 'Product asks for <b>gift wrapping at checkout</b>. This shop is cut by business capability (by what the business does). "Options the buyer picks while ordering" is part of taking orders, so it belongs to the <b>Ordering</b> service.', nodes: ['ord', 'tB'], badges: { ord: 'gift option' } },
          { text: 'The Checkout team adds a column in its own database and a field in its own API. No other team reviews or deploys anything. This is what a good boundary gives you: <b>one team, one change</b>.', status: 'correct', flow: ['tB>ord', 'ord>orddb'], ok: ['ord', 'orddb'], badges: { tB: ['1 team', 'ok'] } },
          { text: 'Ordering tells the rest of the shop about each order with an <b>event</b>: a message called <code>OrderPlaced</code> that states a fact. It adds an optional field <code>giftWrap</code> to that event. Adding an optional field is a safe change: services that do not know the field ignore it.', status: 'correct', flow: ['ord>bus'], badges: { bus: '+ optional field' } },
          { text: 'Fulfilment (the service that packs and ships) reads the new field when it is ready, in its own release. <b>One deploy shipped the feature</b>. The second deploy is independent and can come later.', status: 'correct', flow: ['bus>ful'], ok: ['ful'], badges: { ful: ['later, alone', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the result to aim for.</b> A typical feature changed one service and needed one team. Choose a boundary when it passes this test. If most features need two or more services, the boundary is in the wrong place.', status: 'choose', nodes: ['ord', 'tB'], ok: ['ord'], badges: { ord: ['change stayed here', 'ok'] } }
        ]
      },
      {
        id: 'entity', title: 'Wrong cut: one service per noun', tone: 'err',
        steps: [
          { text: 'Now cut the same shop by noun: a Product service, an Order service, a Payment service. Each is a thin wrapper round one table that only creates, reads, updates and deletes rows (CRUD). These are called <b>entity services</b>.', labels: { cat: { label: 'Product svc', sub: 'CRUD on products' }, ord: { label: 'Order svc', sub: 'CRUD on orders' }, pay: { label: 'Payment svc', sub: 'CRUD on payments' } }, nodes: ['cat', 'ord', 'pay'] },
          { text: 'Gift wrapping needs a price (Product), a flag (Order) and a new charge line (Payment). <b>Three services change for one feature.</b> This is the problem: the feature is one piece of behaviour, and the cut spread it over three places.', status: 'problem', labels: { cat: { label: 'Product svc', sub: 'CRUD on products' }, ord: { label: 'Order svc', sub: 'CRUD on orders' }, pay: { label: 'Payment svc', sub: 'CRUD on payments' } }, warn: ['cat', 'ord', 'pay'], badges: { cat: ['changed', 'warn'], ord: ['changed', 'warn'], pay: ['changed', 'warn'] }, tone: 'warn' },
          { text: 'Two teams must agree the contracts and release in order: Product first, then Payment, then Order. If one slips, all wait. The services are separate on paper but cannot be released separately.', status: 'wrong', flow: ['tA>cat', 'tB>pay', 'tB>ord'], err: ['tA', 'tB'], badges: { tB: ['blocked', 'err'] }, tone: 'err' },
          { text: 'It also hurts while the shop is running. The Order service holds no product data of its own, so it calls the others for every screen. Each extra call adds waiting time and one more thing that can fail.', status: 'wrong', flow: ['gw>ord', 'ord>pay', 'gw>cat'], hot: ['ord'], badges: { ord: ['chatty', 'err'] }, tone: 'err' },
          { text: 'The fix: move behaviour and the data it needs <b>together</b>. Merge the wrappers into capability services (Ordering, Catalog, Payments), and let each keep its own copy of the facts it needs, such as the price at the time of purchase.', status: 'fix', nodes: ['ord', 'cat'], ok: ['ord'], badges: { ord: ['regroup', 'ok'] }, tone: 'ok' },
          { text: '<b>Do not cut by noun or by table.</b> It looks tidy, but nearly every feature crosses the lines. A service that only stores one kind of row is acceptable only for plain reference data with almost no rules, such as a list of countries.', status: 'choose', nodes: ['cat', 'ord', 'pay'], badges: { ord: ['cut by capability', 'info'] } }
        ]
      },
      {
        id: 'big', title: 'Service too big: split where the evidence points', tone: 'warn',
        steps: [
          { text: 'Ordering has grown. Four teams edit it, builds take 40 minutes and releases wait in a queue. This is the problem. <b>Size alone is not the signal; teams getting in each other\'s way is.</b>', status: 'problem', nodes: ['ord'], hot: ['ord'], labels: { tB: { label: '4 teams', sub: 'all edit Ordering' } }, badges: { ord: ['release queue', 'warn'] }, tone: 'warn' },
          { text: 'Look for evidence before cutting. Change-coupling analysis counts which parts of the code change in the same commits. It shows two groups that rarely change together: <b>cart + checkout</b> and <b>promotions + pricing rules</b>.', status: 'correct', nodes: ['ord', 'orddb'], badges: { ord: '2 clusters' } },
          { text: 'An event-storming session (a workshop that maps the business process on sticky notes) confirms it. Marketing people talk about "campaigns" and "vouchers", checkout people about "baskets". Two vocabularies means two bounded contexts, so there is a natural line between them.', status: 'correct', nodes: ['ord', 'tB'], badges: { tB: '2 languages' } },
          { text: 'Split along that line. First make Promotions a module inside Ordering with its own database schema, which is cheap to undo. Later make it its own service. The line was chosen by evidence, not by counting lines of code.', status: 'fix', flow: ['ord>orddb'], ok: ['ord'], labels: { pay: { label: 'Promotions', sub: 'new service' } }, badges: { pay: ['extracted', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose to split</b> when several teams queue to release one service and the data shows parts that change separately. <b>Do not split</b> a large service that one team owns and can release quickly: large is not a fault by itself.', status: 'choose', nodes: ['ord'], badges: { ord: ['split on evidence', 'info'] } }
        ]
      },
      {
        id: 'nano', title: 'Service too small: merge two services', tone: 'warn',
        steps: [
          { text: 'Payments was once split into "Payments" and "Refunds". Each has its own code repository, its own build pipeline and its own on-call rota (the list of who is woken when it breaks).', labels: { pay: { label: 'Payments', sub: 'charges only' }, bus: { label: 'Refunds svc', sub: 'separate repo' } }, nodes: ['pay', 'bus'] },
          { text: 'They share the same tables and the same code for talking to the payment provider. <b>Nine in ten refund changes also change Payments</b> (illustrative figure). This is the problem: two services that almost always change together are really one.', status: 'problem', labels: { bus: { label: 'Refunds svc', sub: 'separate repo' } }, warn: ['pay', 'bus'], badges: { bus: ['90 % co-change', 'warn'] }, tone: 'warn' },
          { text: 'Signs that a service is too small: it cannot answer anything without calling a neighbour and waiting, it is always deployed together with that neighbour, and its team owns more services than it has people.', status: 'wrong', labels: { bus: { label: 'Refunds svc', sub: 'separate repo' } }, flow: ['ord>pay', 'pay>bus'], badges: { pay: 'always together' } },
          { text: 'The fix is to merge them. There are fewer things to deploy, a charge and its refund can be saved in one database transaction, and there is no contract between the two to keep in step.', status: 'fix', ok: ['pay'], badges: { pay: ['merged', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose to merge</b> when two services share an owner, share data and change together. <b>Merging is a normal outcome</b>, not a defeat. <b>Keep them apart</b> only when the owner, the risk, the load or the release pace really differs.', status: 'choose', nodes: ['pay'], badges: { pay: ['merge is fine', 'info'] } }
        ]
      },
      {
        id: 'peak', title: 'Sale day: good boundaries let each part cope alone', tone: 'info',
        steps: [
          { text: 'A sale starts. Browsing grows 50 times and orders grow 5 times (illustrative). The two capabilities carry <b>very different amounts of traffic</b>.', flow: ['client>gw', ['gw>cat', 'gw>ord']], hot: ['cat'], badges: { cat: ['50×', 'warn'], ord: ['5×', 'info'] } },
          { text: 'Catalog is its own service with its own data. So it can run many more copies and cache heavily (keep ready-made answers in memory), and nobody has to touch Ordering.', status: 'correct', flow: ['gw>cat', 'cat>catdb'], ok: ['cat'], badges: { cat: ['40 replicas', 'ok'] } },
          { text: 'Ordering does not call Catalog during checkout. It copied the price into the cart when the item was added. <b>A slow Catalog cannot stop orders.</b> This is why each service keeps its own copy of the facts it needs.', status: 'correct', flow: ['gw>ord', 'ord>orddb', 'ord>pay'], ok: ['ord'], badges: { ord: ['no call to Catalog', 'ok'] }, tone: 'ok' },
          { text: 'Fulfilment falls behind, and that is acceptable. The order events wait on the event bus (a queue of messages) and are worked off after the peak. The cost: parcels are packed a little later. Nothing is lost and no shopper sees an error.', status: 'tradeoff', flow: ['ord>bus', 'bus>ful'], warn: ['ful'], badges: { bus: ['backlog', 'warn'] } },
          { text: '<b>Choose a boundary between two parts</b> when they differ in load, in risk or in how often they change, as browsing and ordering do here. Connect them with events where the second part may run late. <b>Do not</b> make checkout wait on a live call to a service that can be slow.', status: 'choose', nodes: ['cat', 'ord', 'bus'], badges: { bus: ['events absorb the peak', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask one question of every line you draw: <b>can one team ship a typical feature by changing and deploying only this service?</b> If yes, the boundary is good. The steps below say how to get there.', status: 'choose', nodes: ['tB', 'ord'], badges: { ord: ['one team, one deploy', 'info'] } },
          { text: '<b>Start by cutting by business capability</b>: Catalog (show products), Ordering (take orders), Payments (take money), Fulfilment (deliver). Capabilities change slowly and are easy to explain to people who do not write code.', status: 'correct', nodes: ['cat', 'ord', 'pay', 'ful'], ok: ['cat', 'ord', 'pay', 'ful'], tone: 'ok' },
          { text: '<b>Refine with subdomains and bounded contexts</b> where one capability hides two vocabularies, for example "vouchers" and "baskets" inside Ordering. This needs more study of the business, so do it where the first cut hurts.', status: 'correct', nodes: ['ord'], ok: ['ord'], badges: { ord: ['2 vocabularies?', 'info'] } },
          { text: '<b>Split a service</b> when several teams queue to release it, or when its parts differ in load, risk or pace. <b>Merge two services</b> when one team owns both and they nearly always change together. Use commit history as the evidence for both.', status: 'choose', nodes: ['ord', 'pay'], badges: { ord: ['split on contention', 'info'], pay: ['merge on co-change', 'info'] } },
          { text: '<b>Always</b>: one owning team per service, and private data. Other services learn what happened from the API or from events, never by reading the tables.', status: 'correct', flow: ['ord>orddb', 'ord>bus', 'bus>ful'], ok: ['orddb', 'catdb'], badges: { orddb: ['private', 'ok'], catdb: ['private', 'ok'] }, tone: 'ok' },
          { text: '<b>Never</b>: one service per noun or table, one service per technical layer, one service per function, or tables shared between services. Each of these makes ordinary features cross a line.', status: 'wrong', nodes: ['cat', 'ord', 'pay'], err: ['orddb'], badges: { orddb: ['no shared tables', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are deciding how to split a shop built by about 40 engineers into services. Pick one option in each row, then read the diagram, the meters and the verdict below it. Every meter is a score: a long green bar is good and a short red bar is bad. The values are <em>illustrative</em> judgements, not measurements. Start from the defaults, which are sound, then change one row at a time to see what each mistake costs.',
      meterHelp: {
        'Change locality': 'How often a feature can be built by changing one service only. A fuller bar is better.',
        'Team autonomy': 'How often a team can release without waiting for another team. A fuller bar is better.',
        'Runtime coupling': 'How many other services one user request has to call while the user waits. Fewer calls is better, and a fuller bar means fewer calls.',
        'Cognitive load per team': 'Whether one team can understand everything it owns. A fuller bar means the load fits; a short bar means there is too much to keep in mind.',
        'Operational overhead': 'The work of running the services: build pipelines, dashboards, alerts, on-call. A fuller bar means less overhead, which is better.',
        'Safe to change data': 'Whether a team can change its tables without breaking another service. A fuller bar is better.'
      },
      controls: [
        { id: 'cut', label: 'What a service is built around', hint: 'The axis of the cut: the rule that decides which code goes in which service. This choice matters most.', type: 'seg', value: 'cap', options: [
          { v: 'layer', l: 'Technical layer', hint: 'One service for screens, one for business rules, one for data. Easy to draw, but every feature needs all three. Almost always wrong.' }, { v: 'entity', l: 'Entity (noun)', hint: 'One service per noun or table: Product, Order, Payment. Looks tidy, but a feature usually needs several nouns, so it crosses several services.' }, { v: 'cap', l: 'Business capability', hint: 'One service per thing the business does: take orders, take payment, deliver. Most features stay inside one service. The usual first choice.' }, { v: 'sub', l: 'Subdomain / bounded context', hint: 'One service per area where one model and one vocabulary apply (Domain-Driven Design). The most precise cut; it costs more study of the business.' }] },
        { id: 'size', label: 'How small the services are', hint: 'Granularity: how much each service contains, and so how many services there are.', type: 'seg', value: 'mid', options: [
          { v: 'big', l: 'A few large services', hint: 'Cheap to run and few network calls. The cost: several teams share each service and queue to release it.' }, { v: 'mid', l: '1–3 per team', hint: 'Each team owns a small number of services it can fully understand. The usual target.' }, { v: 'nano', l: 'One per function', hint: 'Dozens of tiny services. Each is simple, but the work that belongs together is now spread over the network, and there is far more to run.' }] },
        { id: 'own', label: 'Who owns a service', hint: 'Who decides what goes in, who deploys it and who is called when it breaks.', type: 'seg', value: 'one', options: [
          { v: 'shared', l: 'Everyone edits everything', hint: 'Any team may change any service. Nothing blocks you today, but nobody keeps the design clean or answers the alerts.' }, { v: 'one', l: 'One team per service', hint: 'Exactly one team builds, deploys and runs each service. A team may own several. The right default.' }] },
        { id: 'data', label: 'Where the data lives', hint: 'Whether services read and write each other\'s database tables.', type: 'seg', value: 'private', options: [
          { v: 'shared', l: 'Shared tables', hint: 'Several services read and write the same tables. Easy queries, but any column change can break another team, so the services must be released together.' }, { v: 'private', l: 'Private data + events', hint: 'Only the owning service touches its tables. Others get data through its API or from events it publishes. More work up front, and each team can then change its tables freely.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.04, Math.min(0.97, x));
        const good = s.cut === 'cap' || s.cut === 'sub';
        let loc = { layer: 0.12, entity: 0.3, cap: 0.82, sub: 0.9 }[s.cut] + { big: 0.08, mid: 0, nano: -0.3 }[s.size] + (s.data === 'shared' ? -0.2 : 0);
        let auto = { layer: 0.15, entity: 0.35, cap: 0.8, sub: 0.85 }[s.cut] + (s.own === 'shared' ? -0.35 : 0.05) + (s.data === 'shared' ? -0.25 : 0) + { big: -0.2, mid: 0, nano: -0.05 }[s.size];
        let run = { layer: 0.3, entity: 0.25, cap: 0.75, sub: 0.8 }[s.cut] + { big: 0.15, mid: 0, nano: -0.4 }[s.size] + (s.data === 'shared' ? 0.05 : 0);
        let load = { big: 0.35, mid: 0.8, nano: 0.3 }[s.size] + (good ? 0.1 : -0.15) + (s.own === 'shared' ? -0.2 : 0);
        let ops = { big: 0.85, mid: 0.6, nano: 0.15 }[s.size];
        let safe = (s.data === 'shared' ? 0.25 : 0.8) + (s.own === 'shared' ? -0.15 : 0.05) + (s.cut === 'sub' ? 0.08 : 0);
        const metrics = [
          { k: 'Change locality', v: loc >= 0.7 ? 'most features change one service' : loc >= 0.4 ? 'many features cross a boundary' : 'almost every feature crosses', s: clamp(loc) },
          { k: 'Team autonomy', v: auto >= 0.7 ? 'teams ship alone' : auto >= 0.4 ? 'frequent hand-offs' : 'releases need a meeting', s: clamp(auto) },
          { k: 'Runtime coupling', v: run >= 0.7 ? 'few calls per request' : run >= 0.4 ? 'several hops per request' : 'chatty chains', s: clamp(run) },
          { k: 'Cognitive load per team', v: load >= 0.7 ? 'fits in one team\'s head' : load >= 0.45 ? 'stretching' : 'too much to hold', s: clamp(load) },
          { k: 'Operational overhead', v: ops >= 0.7 ? 'few pipelines and dashboards' : ops >= 0.4 ? 'manageable with a platform' : 'more services than people', s: clamp(ops), hint: 'lower bar = more overhead' },
          { k: 'Safe to change data', v: safe >= 0.7 ? 'schema is private' : safe >= 0.4 ? 'some hidden readers' : 'any column change can break others', s: clamp(safe) }
        ];
        const notes = [];
        if (s.cut === 'layer') notes.push('Layer services put the UI, the rules and the data of one feature in three places. Every feature becomes a relay race between them.');
        if (s.cut === 'entity') notes.push('Entity services look clean but hold data without behaviour. The behaviour ends up in callers, and every caller depends on every entity.');
        if (s.cut === 'cap') notes.push('Capabilities are stable: a shop takes orders and ships parcels whatever the technology. That makes them a good first cut.');
        if (s.cut === 'sub') notes.push('Subdomains and bounded contexts refine the cut where one capability hides two models. See <a href="ddd.html">DDD</a> for how to find them.');
        if (s.size === 'nano') notes.push('One service per function multiplies pipelines, dashboards and network calls. The work that belongs together is now spread across the network.');
        if (s.size === 'big') notes.push('A few large services are cheap to run but several teams share each one, so releases queue up as the organisation grows.');
        if (s.own === 'shared') notes.push('With shared ownership nobody can say no to a change or is paged when it breaks. Give every service exactly one owning team.');
        if (s.data === 'shared') notes.push('Shared tables are a hidden contract. Two services that write the same table must be released together, whatever their repos say.');
        let verdict;
        if (!good && s.data === 'shared') verdict = '❌ <b>Bad: this is a distributed monolith in the making.</b> The wrong cut plus shared tables means every change and every deploy has to be coordinated, so you pay for many services and get none of the independence. <b>To fix it:</b> first set the cut to business capability, then make the data private.';
        else if (!good) verdict = '❌ <b>Bad for any system: the cut is on the wrong axis.</b> Cutting by ' + (s.cut === 'layer' ? 'layer' : 'noun') + ' guarantees that features cross boundaries. <b>To fix it:</b> regroup the code by business capability.';
        else if (s.size === 'nano') verdict = '⚠ <b>Right axis, but cut too fine.</b> Teams drown in tiny services, and one request needs many network calls. <b>To fix it:</b> merge services that always change or deploy together, until each team owns 1 to 3.';
        else if (s.data === 'shared') verdict = '⚠ <b>Risky: the lines on the diagram are good, but the data ignores them.</b> Services that share tables cannot change them independently. <b>To fix it:</b> make each service the only writer of its tables and share data through events.';
        else if (s.own === 'shared') verdict = '⚠ <b>Risky: boundaries without owners wear away.</b> With everyone editing everything, nobody defends the design or answers the alerts. <b>To fix it:</b> assign exactly one team per service.';
        else if (s.size === 'big') verdict = '👍 <b>Good for a small or medium organisation: sound and cheap to run.</b> The cost shows up as you grow, when several teams queue to release the same service. Split then, along a line the commit history supports.';
        else verdict = '✅ <b>Good: boundaries that match the business and the teams.</b> Most features change one service, data is private, and each service has one owner. This is the setup to aim for once you have several teams.';
        const labels = {
          cat: s.cut === 'layer' ? { label: 'UI service', sub: 'all screens' } : s.cut === 'entity' ? { label: 'Product svc', sub: 'CRUD on products' } : { label: 'Catalog', sub: 'products · prices' },
          ord: s.cut === 'layer' ? { label: 'Logic service', sub: 'all rules' } : s.cut === 'entity' ? { label: 'Order svc', sub: 'CRUD on orders' } : { label: 'Ordering', sub: 'cart · checkout' },
          pay: s.cut === 'layer' ? { label: 'Data service', sub: 'all tables' } : s.cut === 'entity' ? { label: 'Payment svc', sub: 'CRUD on payments' } : { label: 'Payments', sub: 'charge · refund' },
          orddb: s.data === 'shared' ? { label: 'Shared DB', sub: 'all services write' } : { label: 'Orders DB', sub: 'private' },
          catdb: s.data === 'shared' ? { label: 'Same shared DB', sub: 'joined by others' } : { label: 'Catalog DB', sub: 'private' },
          tB: s.own === 'shared' ? { label: 'All teams', sub: 'edit everything' } : { label: 'Checkout team', sub: 'owns 2 services' }
        };
        const badges = {};
        if (!good) badges.ord = ['every feature', 'err'];
        if (s.size === 'nano') badges.pay = ['+ 30 tiny services', 'warn'];
        if (s.data === 'shared') badges.orddb = ['hidden contract', 'err'];
        if (s.own === 'shared') badges.tB = ['no owner', 'warn'];
        if (good && s.data === 'private' && s.own === 'one') badges.ord = ['local change', 'ok'];
        const flow = good ? ['client>gw', 'gw>ord', 'ord>orddb', 'ord>bus', 'bus>ful'] : ['client>gw', 'gw>cat', 'gw>ord', 'ord>pay', 'ord>orddb'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, badges, flow,
          hide: s.own === 'shared' ? ['tA', 'tC'] : [],
          err: (!good ? ['ord'] : []).concat(s.data === 'shared' ? ['orddb'] : []),
          warn: s.size === 'nano' ? ['pay'] : [],
          ok: good && s.data === 'private' ? ['orddb', 'catdb'] : [],
          hot: s.size === 'big' ? ['ord'] : []
        };
      }
    },

    widget: {
      title: 'Change-coupling lab: do your boundaries match how the code changes?',
      caption: 'You are looking at eight code modules (cart, checkout, promo and so on), a history of commits, and three services named A, B and C. Each cell of the grid shows how often two modules changed in the <b>same commit</b>, as a coupling degree in percent, worked out the way the tool Code Maat does it. A <b>green</b> cell is good: two modules that change together sit in the same service. A <b>red</b> cell is a problem: they change together but sit in different services, so that boundary leaks. Try this order: read the starting share of commits that cross a service boundary. <b>Tap a module</b> on the left to move it to another service and see whether the share goes down (better) or up (worse). Then press <b>Group by measured coupling</b> to let the history choose the services. Notice that the share never reaches zero: some work always crosses a line, and no cut removes it.'
    },

    realWorld: {
      intro: 'Nobody publishes a formula for service size. What organisations and authors do publish is the axis to cut on, who should own the result, and how to check it.',
      timeline: [
        { when: '2014', who: 'James Lewis & Martin Fowler', title: 'Organised around business capabilities', text: 'Their article that named the style lists "organized around business capability" as a characteristic: cross-functional teams own a service for one business area, instead of UI, logic and database teams. They tie it to <a href="conways-law.html">Conway\'s Law</a>.', src: 0 },
        { when: 'ongoing', who: 'Chris Richardson', title: 'Decompose by business capability / by subdomain', text: 'microservices.io documents two decomposition patterns. A <b>business capability</b> is something a business does to generate value (order management, delivery management). The alternative uses DDD <b>subdomains</b>, classed as core, supporting or generic. Both say boundaries are found by studying the business, iteratively.', src: 1 },
        { when: 'ongoing', who: 'Amazon / AWS', title: 'Two-pizza teams with single-threaded ownership', text: 'AWS describes two-pizza teams as owning a specific product or service end to end, with no hand-off to another group to run it. The page stresses that the point is <b>ownership and independence</b> more than head count, and admits the cost: some duplication between teams.', src: 3 },
        { when: '2013', who: 'Alberto Brandolini', title: 'EventStorming', text: 'A workshop format from the DDD community: people from business and IT map a process as <b>domain events</b> on orange sticky notes along a long paper roll. Big Picture sessions are commonly used to find bounded contexts. Sources give 2012 or 2013 for its origin.', src: 5 },
        { when: '2018', who: 'Segment', title: 'One service per destination was too fine', text: 'Segment gave each of its 100+ destination integrations its own service and queue. Shared-library versions drifted between them and bulk changes became slow. They merged the destinations back into one service. The cut followed a technical list, not a difference in how the business changed.', src: 6 },
        { when: '2019', who: 'Matthew Skelton & Manuel Pais', title: 'Team Topologies: fracture planes', text: 'The book proposes choosing software boundaries with the team first: split along natural <b>fracture planes</b> such as bounded context, change cadence, risk and regulatory compliance, and size what a team owns by its <b>cognitive load</b>.', src: 7 },
        { when: '2020', who: 'Uber', title: 'Domains above services (DOMA)', text: 'With around <b>2,200 critical microservices</b>, Uber grouped related services into <b>domains</b>, each a logical grouping of functionality behind a gateway. The post gives no rule for how big a domain should be: "We give no guidance here." Boundaries exist at more than one level.', src: 8 },
        { when: '2021', who: 'Sam Newman', title: 'Information hiding and independent deployability', text: 'In the second edition of <i>Building Microservices</i> and related talks, Newman frames a microservice as a module whose key property is <b>independent deployability</b>, reached through <b>information hiding</b>, an idea he traces to David Parnas\'s work on modules in the early 1970s.', src: 9 },
        { when: 'tooling', who: 'Adam Tornhill', title: 'Code Maat: change coupling from git', text: 'An open-source tool that mines version-control logs. Its <code>coupling</code> analysis reports modules that change together, with defaults of at least 5 shared revisions and 30 % coupling, and ignores change sets larger than 30 files. Coupled files with no obvious reason to change together are refactoring candidates.', src: 10 }
      ],
      lessons: [
        'Cut by <b>capability or subdomain</b>; entity and layer cuts make every feature cross a line.',
        'A boundary is right when <b>one team can ship a typical change alone</b>.',
        'Use <b>evidence</b>: change coupling, cross-team tickets, event-storming vocabulary.',
        '<b>Merging</b> services is as valid as splitting them.',
        'Boundaries live at several levels: module, service, <b>domain</b>.'
      ],
      sources: [
        { title: 'Microservices: a definition of this new architectural term', url: 'https://www.martinfowler.com/articles/microservices.html', pub: 'James Lewis & Martin Fowler, 2014' },
        { title: 'Pattern: Decompose by business capability', url: 'https://microservices.io/patterns/decomposition/decompose-by-business-capability', pub: 'Chris Richardson, microservices.io' },
        { title: 'Pattern: Decompose by subdomain', url: 'https://microservices.io/patterns/decomposition/decompose-by-subdomain', pub: 'Chris Richardson, microservices.io' },
        { title: 'Amazon\'s Two-Pizza Teams', url: 'https://aws.amazon.com/executive-insights/content/amazon-two-pizza-team/', pub: 'AWS Executive Insights' },
        { title: 'Decompose by business capability', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/modernization-decomposing-monoliths/decompose-business-capability.html', pub: 'AWS Prescriptive Guidance' },
        { title: 'Introducing EventStorming', url: 'https://leanpub.com/introducing_eventstorming', pub: 'Alberto Brandolini, Leanpub' },
        { title: 'Goodbye Microservices: From 100s of problem children to 1 superstar', url: 'https://segment.com/blog/goodbye-microservices', pub: 'Alexandra Noonan, Segment Engineering, 2018' },
        { title: 'Team Topologies (bliki summary)', url: 'https://martinfowler.com/bliki/TeamTopologies.html', pub: 'Martin Fowler, on Skelton & Pais (2019)' },
        { title: 'Introducing Domain-Oriented Microservice Architecture', url: 'https://www.uber.com/blog/microservice-architecture/', pub: 'Uber Engineering, 2020' },
        { title: 'Building Microservices, 2nd Edition', url: 'https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/', pub: 'Sam Newman, O\'Reilly, 2021' },
        { title: 'Code Maat', url: 'https://github.com/adamtornhill/code-maat', pub: 'Adam Tornhill, GitHub' },
        { title: 'Sam Newman on DDD and microservices', url: 'https://www.infoq.com/podcasts/sam-newman-ddd-microservices', pub: 'InfoQ podcast' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Axis of the cut', '<b>Business capability</b>: what the business does; stable, easy to explain to non-engineers', '<b>Subdomain / bounded context</b>: where the model and language change; more precise, needs domain work', 'Start with capabilities; refine with contexts where one capability hides two models'],
        ['Granularity', '<b>Coarse</b>: a few services, cheap to run, simple transactions', '<b>Fine</b>: many services, independent scaling and release, more network calls and more to operate', 'Coarse until teams get in each other\'s way, or until the parts carry very different load. Never finer than an aggregate (a group of objects saved together)'],
        ['Shared concept (e.g. Product)', '<b>One service owns it</b>, others call for it', '<b>Each context keeps its own view</b>, fed by events', 'Own view when the service that uses the data needs it on every request, or must keep working when the owner is down'],
        ['Misplaced code', '<b>Move it</b> across the boundary (and its data)', '<b>Live with it</b> behind a contract', 'Move when it shows up in change coupling month after month; live with it if it rarely changes'],
        ['Two services that keep changing together', '<b>Merge</b> them', '<b>Keep apart</b> and fix the contract', 'Merge when one team owns both and they deploy together; keep apart if owners, risk or scaling differ'],
        ['Finding boundaries', '<b>Workshop</b> (event storming, capability map): fast, uses people\'s knowledge', '<b>Data</b> (change coupling, tickets, traces): slower, shows what really happens', 'Both: workshop to propose a cut, data to test it']
      ]
    },
    failures: [
      { f: 'Entity services', detect: 'Services named after tables; most of their endpoints only create, read, update or delete a row (CRUD); callers hold the business rules', fix: 'Regroup by capability; move behaviour next to its data; let each context keep its own view of shared nouns.' },
      { f: 'Nano-services', detect: 'A team owns more services than it has engineers; services always deploy in pairs; one request fans out to dozens of calls', fix: 'Merge services that share an owner and change together. Set a rule that a new service needs a reason (owner, scaling, risk or pace).' },
      { f: 'God service (one service that does everything)', detect: 'Many teams commit to one repo; long build; release queue; unrelated incidents share one on-call rota', fix: 'Use change coupling to find groups of code that change together. Separate the groups where the link between them is weakest: first as a module, later as a service.' },
      { f: 'Shared database across boundaries', detect: 'Queries join tables owned by other services, or foreign keys point into them; renaming a column breaks another team', fix: 'Give each table one writer. Share data through the API or events. Give each service its own schema and remove the database permissions that let other services in.' },
      { f: 'Boundary copied from the org chart', detect: 'Services map to departments but features still need three of them', fix: 'Model the domain first, then reshape the teams to match the design you want (called the inverse Conway manoeuvre, see <a href="conways-law.html">Conway\'s Law</a>).' },
      { f: 'Orphan service', detect: 'No owner in the catalog; nobody answers its alerts; dependency upgrades pile up', fix: 'Assign an owner or retire it; make an owner mandatory in the service catalog, and check it in the continuous integration (CI) build that runs on every change.' },
      { f: 'Frozen boundaries', detect: 'Everyone knows a cut is wrong but moving code "is not allowed"', fix: 'Record each boundary as an architecture decision record (ADR) with evidence and a review date; budget for moving code as normal work.' }
    ],

    interview: [
      { q: 'How do you decide where one microservice ends and the next begins?', a: '<p>I start from the business, not the database. Two standard ways: <b>decompose by business capability</b> (what the business does: take orders, take payment, deliver) and <b>decompose by subdomain</b> using the bounded contexts of Domain-Driven Design (DDD) (where the model and the vocabulary change).</p><p>Then I test the proposed cut against four checks: things that change together are together (<b>cohesion</b>); other services see a small contract (<b>coupling</b>); <b>one team</b> can own it; its <b>data is private</b>. The summary test: can that team ship a typical feature by deploying only this service?</p>', lvl: 'core' },
      { q: 'What is the difference between a business capability and a subdomain?', a: '<p>A <b>business capability</b> comes from business architecture: something the organisation does to create value, such as order management. It describes the business from the outside and is stable over years.</p><p>A <b>subdomain</b> comes from Domain-Driven Design (DDD): a part of the problem space, classed as core, supporting or generic. Its solution-side partner is the <b>bounded context</b>, where one model applies.</p><p>In practice they often give the same answer. Subdomains are sharper when one capability hides two different models, for example "pricing rules" and "checkout" both inside ordering.</p>', lvl: 'core' },
      { q: 'Explain cohesion and coupling for services. How would you measure them?', a: '<p><b>Cohesion</b>: the parts of one service change for the same reasons. <b>Coupling</b>: a change in one service forces a change in another.</p><ul><li><b>Change coupling</b> from git: pairs of modules in the same commits or tickets. High inside a service is good cohesion; high across services is a leaking boundary.</li><li><b>Cross-team tickets</b> and their lead time.</li><li><b>Runtime coupling</b> from traces (records of the path each request takes through the services): synchronous calls (calls that wait for the answer) per request, and how deep the call chain goes.</li><li><b>Deploy coupling</b>: how often two services are released within the same hour.</li></ul>', fu: 'Which of these would you put on a dashboard?', lvl: 'core' },
      { q: 'What are the signs that a service is too big?', a: '<ul><li>Several teams commit to it and wait for each other to release.</li><li>Build and test time keeps growing; a small change takes a long pipeline.</li><li>Change coupling shows clusters inside it that rarely change together.</li><li>People use two vocabularies for it, a hint of two bounded contexts.</li><li>Parts of it need very different scaling, availability or compliance treatment.</li></ul><p>Lines of code is not on the list. A large service owned by one team with a fast pipeline is fine.</p>', lvl: 'core' },
      { q: 'And the signs that a service is too small?', a: '<ul><li>It cannot do anything useful without synchronous calls to a neighbour.</li><li>It is almost always deployed together with another service.</li><li>It shares tables or a large domain library with a sibling.</li><li>A business transaction that used to be one local database commit now needs a <b>saga</b>: a chain of steps across services, each with a step that undoes it.</li><li>The team owns more services than it has people.</li></ul><p>The fix is to <b>merge</b>. Segment did exactly this in 2018 with its one-service-per-destination design.</p>', lvl: 'core' },
      { q: 'Why are entity services an anti-pattern?', a: '<p>An entity service wraps one noun: Customer service, Order service. It holds data but little behaviour. The behaviour then lives in the callers, so every feature touches several entity services, and every screen needs calls to all of them. You get low cohesion and high coupling: the reverse of the goal.</p><p>The alternative is to let each capability keep <b>its own view</b> of the noun. Ordering stores the product title and price at purchase time; Fulfilment stores weight and dimensions. The same real-world thing appears in several models, on purpose.</p>', lvl: 'core' },
      { q: 'How would you find boundaries in a ten-year-old monolith?', a: '<ol><li><b>Workshop</b>: a Big Picture event-storming session with business and engineering to map the process and spot where language and responsibility change.</li><li><b>Data</b>: run change-coupling analysis on a year of git history to see which packages really move together, and read the database for tables written by many modules.</li><li><b>Propose</b> a capability map and context map; mark each context core, supporting or generic.</li><li><b>Prove it in place</b>: enforce the cut as modules inside the monolith first, with private schemas.</li><li><b>Extract</b> only the modules that have a reason: a different owner, scaling need or release pace.</li></ol>', fu: 'What would make you stop before step 5?', lvl: 'deep' },
      { q: 'How does team structure affect service boundaries?', a: '<p>Conway\'s Law says a system\'s design mirrors the communication structure of the organisation that builds it. So a boundary that no team owns will not hold, and a service shared by three teams will grow three designs.</p><p>I aim for <b>one owning team per service</b>, with a team owning a handful of related services at most, sized by cognitive load. Where the ideal boundaries do not match the teams, I would rather change the teams (the inverse Conway manoeuvre) than draw services round the org chart. The <a href="conways-law.html">Conway\'s Law page</a> has the detail.</p>', lvl: 'core' },
      { q: 'Two services need the same data, say product information. Who owns it?', a: '<p>Exactly one service is the <b>system of record</b> and the only writer: here, Catalog. Others have three options, in order of coupling:</p><ul><li>Call Catalog when needed. Simple, but if Catalog is slow or down, so is the caller.</li><li>Keep a <b>local read copy</b> fed by Catalog\'s events. No dependency at run time, but the copy is <b>eventually consistent</b>: it can lag behind Catalog for a short while.</li><li>Store a <b>snapshot</b> at the moment it matters (price at purchase). This is often the correct business rule anyway.</li></ul><p>What I avoid is a shared table or a shared "common model" library, because both make the two services change together.</p>', lvl: 'deep' },
      { q: 'How do you check, a year later, that the boundaries were right?', a: '<p>I look at outcomes, not diagrams:</p><ul><li>Share of changes and tickets that touch more than one service or team, and its trend.</li><li>Lead time of cross-team changes compared with single-team changes.</li><li>Services that are deployed together most of the time.</li><li>Synchronous call depth on the main user journeys.</li><li>Incidents where one service\'s failure took down another.</li></ul><p>If a pair of services keeps showing up, I write an architecture decision record (ADR) to merge them or move code. Boundaries are decisions that can be revisited.</p>', lvl: 'deep' },
      { q: 'A team wants a new microservice for a small feature. How do you respond?', a: '<p>I ask which <b>reason</b> applies: a different owning team, a different scaling or availability need, a different risk or compliance scope, or a different release pace. If none applies, the feature belongs as a <b>module in an existing service</b> owned by that team.</p><p>I also ask what it costs: a pipeline, dashboards, on-call, a contract to version, and network calls where there were method calls. If the feature later earns one of the reasons, a well-bounded module is easy to extract.</p>', lvl: 'core' },
      { q: 'Tell me about a time you changed a service boundary that was wrong.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: pricing rules sat in a Catalog service owned by another team, but 7 of 10 checkout features needed a pricing change, so most of our work waited on their backlog. <b>Task</b>: reduce cross-team changes without a rewrite. <b>Action</b>: I pulled six months of tickets and git history to show the coupling, ran a two-hour event-storming session with both teams, and wrote an architecture decision record (ADR) proposing to move promotion and pricing rules into Ordering while Catalog kept list prices. We moved the code behind an interface first, then the tables with an expand-and-contract migration (add the new tables, copy and dual-write, then remove the old ones), then switched ownership. <b>Result</b>: cross-team tickets for checkout fell by about two thirds in the next quarter and both teams released more often.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Python: change coupling between modules from git history', lang: 'python',
        code: `# Python 3.11+. Which top-level modules change in the same commit?
# Same idea as Code Maat's coupling analysis: degree = shared / average revisions.
import subprocess
from collections import Counter
from itertools import combinations

MAX_CHANGESET = 30      # ignore huge commits (renames, formatting)
MIN_SHARED = 5          # report a pair only above this many shared commits

log = subprocess.run(
    ["git", "log", "--since=12 months ago", "--no-merges",
     "--name-only", "--pretty=format:@@%h"],
    capture_output=True, text=True, check=True).stdout

revs, shared = Counter(), Counter()
for commit in log.split("@@")[1:]:
    files = [f for f in commit.splitlines()[1:] if f.strip()]
    if not files or len(files) > MAX_CHANGESET:
        continue
    # module = first two path parts, e.g. "services/ordering"
    modules = sorted({"/".join(f.split("/")[:2]) for f in files})
    revs.update(modules)
    shared.update(combinations(modules, 2))

rows = []
for (a, b), n in shared.items():
    if n >= MIN_SHARED:
        degree = 100 * n / ((revs[a] + revs[b]) / 2)
        rows.append((degree, n, a, b))

print("degree%  shared  pair")
for degree, n, a, b in sorted(rows, reverse=True)[:20]:
    print(f"{degree:6.0f}  {n:6d}  {a}  <->  {b}")`,
        note: 'In a monorepo this works as written. With one repo per service, group commits by ticket id instead of by commit hash. A high degree between two services is a question to ask, not a verdict: check whether the reason is a real business link or misplaced code.'
      },
      {
        title: 'Java (ArchUnit): keep contexts free of cycles and out of each other\'s internals', lang: 'java',
        code: `// com.tngtech.archunit:archunit-junit5 1.3+, Java 21. Works in any JVM build.
// Layout: com.shop.<context>.api (public)  and  com.shop.<context>.internal
@AnalyzeClasses(packages = "com.shop",
                importOptions = ImportOption.DoNotIncludeTests.class)
class BoundaryRulesTest {

  // 1. No cycles between contexts: ordering -> catalog -> ordering is a bug.
  @ArchTest
  static final ArchRule contexts_are_acyclic =
      SlicesRuleDefinition.slices()
          .matching("com.shop.(*)..")
          .should().beFreeOfCycles();

  // 2. A context's internals are private to it.
  @ArchTest
  static final ArchRule internals_stay_private =
      SlicesRuleDefinition.slices()
          .matching("com.shop.(*).internal..")
          .should().notDependOnEachOther();

  // 3. Only Payments may talk to the payment provider's SDK.
  @ArchTest
  static final ArchRule only_payments_uses_psp =
      ArchRuleDefinition.noClasses()
          .that().resideOutsideOfPackage("com.shop.payments..")
          .should().dependOnClassesThat()
          .resideInAPackage("com.psp.sdk..");

  // 4. Fulfilment listens to events; it never calls Ordering directly.
  @ArchTest
  static final ArchRule fulfilment_does_not_call_ordering =
      ArchRuleDefinition.noClasses()
          .that().resideInAPackage("com.shop.fulfilment..")
          .should().dependOnClassesThat()
          .resideInAPackage("com.shop.ordering.internal..");
}`,
        note: 'Rules like these turn a boundary from a diagram into a failing build. Other stacks have equivalents: <code>import-linter</code> for Python, <code>depguard</code> or internal packages for Go, <code>dependency-cruiser</code> for Node, Packwerk for Ruby.'
      },
      {
        title: 'YAML: service catalog entry with one owner and explicit dependencies', lang: 'yaml',
        code: `# catalog-info.yaml in the service's repo (Backstage software catalog format)
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: ordering
  description: Cart, checkout and gift options. Capability "take orders".
  tags: [core-subdomain, tier-1]
  annotations:
    github.com/project-slug: shop/ordering
spec:
  type: service
  lifecycle: production
  owner: team-checkout          # exactly one owning team
  system: commerce              # the domain this service belongs to
  providesApis:
    - ordering-http-v1
    - order-events-v1
  consumesApis:
    - payments-grpc-v1
  dependsOn:
    - resource:orders-postgres  # private: no other component lists it
---
apiVersion: backstage.io/v1alpha1
kind: API
metadata:
  name: order-events-v1
spec:
  type: asyncapi
  lifecycle: production
  owner: team-checkout
  system: commerce
  definition:
    $text: ./asyncapi.yaml`,
        note: 'With every service described this way you can query the catalog: services without an owner, databases used by more than one component, teams that own too many services. The format is Backstage\'s; any catalog with owner, system and dependencies does the job.'
      }
    ],

    related: ['ddd', 'conways-law', 'ms-monolith-vs-microservices', 'ms-communication', 'ms-data', 'ms-antipatterns-migration', 'sd:ecommerce-orders']
  });
})();
