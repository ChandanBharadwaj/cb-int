SD.register({
  slug: 'ddd',
  domain: 4,
  title: 'Domain-Driven Design',
  examples: 'Evans, Event Storming',
  tagline: 'Model the business, not the database. A <b>bounded context</b> is one part of the system where each word has exactly one meaning. An <b>aggregate</b> is a small group of objects saved together so that a business rule always holds. Together they tell you where to draw your service boundaries.',
  tldr: {
    problem: 'A large system drifts into one giant model, where "Order", "Customer" and "Product" mean five different things to five teams. Every change spreads everywhere. If you split it into services by table name ("Order service") or by technical layer, the services end up calling each other for every request.',
    idea: '<b>Domain-Driven Design (DDD)</b> means designing software around the business area it serves, the <b>domain</b>. Split the domain into <b>bounded contexts</b>: parts that each have their own model and their own agreed vocabulary (the <b>ubiquitous language</b>), owned by one team. Draw how the contexts relate (a <b>context map</b>). Inside a context, group objects into small <b>aggregates</b>. Each aggregate is saved in one database transaction and keeps its business rules (its <b>invariants</b>) true. Aggregates point to each other by ID and tell each other what happened with <b>domain events</b>.',
    insight: 'DDD is first a tool for <b>finding boundaries</b>. A microservice should be no smaller than an aggregate and no larger than a bounded context. Splitting by table name ("Order service", "Customer service") puts one word with many meanings in one place and spreads each business flow across many services.',
    numbers: [
      { v: '2003', l: 'Eric Evans publishes "Domain-Driven Design" (the blue book; Addison-Wesley, dated 2004)' },
      { v: '1 aggregate / tx', l: 'Vernon\'s rule: change one aggregate per database transaction (tx) (2011)' },
      { v: '≥ aggregate, ≤ context', l: 'size of a microservice (Microsoft Azure Architecture Center guidance)' }
    ]
  },

  intro: {
    what: 'Every piece of business software copies some part of the real world into code: orders, invoices, parcels. That part of the real world is called the <b>domain</b>, and the picture of it in the code is the <b>model</b>. <b>Domain-Driven Design (DDD)</b> is a way to design software that puts this model first. Eric Evans described it in a 2003 book.<br><br>The first step is language. Developers and the people who know the business (<b>domain experts</b>) agree on the words and rules, and the code uses exactly those words. This shared vocabulary is the <b>ubiquitous language</b>. "Ubiquitous" means it is used everywhere: in talk, in tests and in class names.<br><br>In a large company one word does not have one meaning. To sales, an "order" is a basket of goods. To billing it is an invoice to be paid. To shipping it is a parcel. DDD does not force one definition on all of them. It splits the system into <b>bounded contexts</b>. A bounded context is a part of the system with a clear edge, inside which every word has exactly one meaning. Each context has its own model and is usually owned by one team. A <b>context map</b> is a drawing of the contexts and of how they are connected.<br><br>Inside a context, objects are grouped into <b>aggregates</b>. An aggregate is a small group of objects that is loaded and saved as one unit, in one database <b>transaction</b> (an all-or-nothing save). It exists to protect an <b>invariant</b>: a business rule that must never be broken, such as "the order total equals the sum of its lines". One object, the <b>aggregate root</b>, is the only way in. Other aggregates refer to it only by its ID.<br><br>When something important happens, the aggregate records a <b>domain event</b>, named in the past tense, such as <code>OrderPlaced</code>. Other aggregates and other contexts react to the event a moment later, each in its own transaction. Between them the data is briefly out of step. This is called <b>eventual consistency</b>.<br><br>Why this matters: these two ideas tell you where to cut a large system. A bounded context is the largest sensible size for a service or module, and an aggregate is the smallest. With the cuts in the right places, most changes stay inside one team and two users rarely block each other.',
    analogy: {
      icon: '🏥',
      title: 'The word "patient" in a hospital',
      text: 'At reception a <b>patient</b> is a name, an address and an insurance number. In the operating theatre a patient is a body with allergies and a blood type. In billing a patient is an account with unpaid invoices. Each department keeps its own file with its own words, and they pass a <b>patient number</b> between them rather than one giant shared folder. Those departments are <b>bounded contexts</b>. The analogy breaks in one place: hospitals grew their departments over decades, while in software you must choose the borders on purpose.'
    },
    problem: 'An online shop has one <code>Order</code> class with <b>60 fields</b>. Checkout, warehouse, billing and delivery all use it, and all save it to one row in one table.<br><br>The billing team adds a "tax-exempt" flag, and the warehouse screen breaks, because it shares the class. A checkout user and a billing clerk edit order 4711 at the same moment, and one of the two saves is lost. Three teams must approve every change, and nobody can say which rule belongs to whom.<br><br>The code is not badly written. It has one model where the business has four. The questions DDD answers are: <b>where should one model end and the next begin, and which rules must really hold together in one transaction?</b>',
    story: [
      {
        stage: 'naive',
        title: 'One model for the whole shop',
        text: 'One big <code>Order</code> class and one database. Every team adds its own fields and rules to it. If the system is split into services by table name, there is one "Order service" that everyone calls. <b>This works until several teams need the word "order" to mean different things</b>, and for a small product with one team it is fine.',
        scene: {
          nodes: [
            { id: 'a', label: 'Checkout team', sub: 'edits Order', kind: 'team', at: [70, 0] },
            { id: 'b', label: 'Billing team', sub: 'edits Order', kind: 'team', at: [210, 0] },
            { id: 'c', label: 'Shipping team', sub: 'edits Order', kind: 'team', at: [350, 0] },
            { id: 'o', label: 'Order model', sub: '60 fields', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'One database', sub: 'orders table', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'a', to: 'o' }, { from: 'b', to: 'o' }, { from: 'c', to: 'o' }, { from: 'o', to: 'db' }],
          flow: [['a>o', 'b>o', 'c>o'], 'o>db']
        }
      },
      {
        stage: 'breaks',
        title: 'One word, three meanings',
        text: '"Order" means a basket to checkout, an invoice to billing and a parcel to shipping. Their rules clash, every change needs three teams to agree, and two edits to the same row at the same time <b>conflict</b>, so one is lost. <b>This is the problem:</b> one model is being asked to serve several meanings and several owners.',
        scene: {
          nodes: [
            { id: 'a', label: 'Checkout team', sub: 'blocked', kind: 'team', at: [70, 0] },
            { id: 'b', label: 'Billing team', sub: 'blocked', kind: 'team', at: [210, 0] },
            { id: 'c', label: 'Shipping team', sub: 'blocked', kind: 'team', at: [350, 0] },
            { id: 'o', label: 'Order model', sub: '3 meanings', kind: 'service', at: [210, 110] },
            { id: 'db', label: 'One database', sub: 'row conflicts', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'a', to: 'o' }, { from: 'b', to: 'o' }, { from: 'c', to: 'o' }, { from: 'o', to: 'db' }],
          flow: [['a>o', 'b>o', 'c>o'], 'o>db'],
          err: ['o'], warn: ['db'],
          badges: { o: ['meanings clash', 'err'], db: ['lost update', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'A model per context, linked by events',
        text: 'Each team gets a <b>bounded context</b> with its own small model and its own words. Sales owns the order until it is placed, then publishes the event <b>OrderPlaced</b>. Billing and Shipping keep their own records, linked only by the order ID. <b>This is the fix because</b> each word now has one meaning and one owner, and teams no longer edit the same row. The cost: Billing learns of the order a moment later. <b>Choose otherwise</b> for simple data-entry screens or a team of three: one model is enough there.',
        scene: {
          nodes: [
            { id: 'a', label: 'Sales', sub: 'Order = cart', kind: 'service', at: [70, 0] },
            { id: 'ev', label: 'OrderPlaced', sub: 'domain event', kind: 'queue', at: [210, 110] },
            { id: 'b', label: 'Billing', sub: 'Invoice', kind: 'service', at: [70, 220] },
            { id: 'c', label: 'Shipping', sub: 'Shipment', kind: 'service', at: [350, 220] }
          ],
          edges: [{ from: 'a', to: 'ev' }, { from: 'ev', to: 'b' }, { from: 'ev', to: 'c' }],
          flow: ['a>ev', ['ev>b', 'ev>c']],
          ok: ['a', 'b', 'c'],
          badges: { ev: ['by ID, async', 'ok'] }
        }
      }
    ],
    usedBy: ['Microsoft Azure Architecture Center guidance', 'Uber (domain-oriented microservices)', 'Spring Modulith and jMolecules', 'Axon Framework users', 'Thoughtworks consulting practice', 'Zalando and many e-commerce teams'],
    whenToUse: [
      'The business rules are <b>complex and valuable</b> (pricing, underwriting, logistics), and you will live with them for years',
      'Several teams work on one system and keep stepping on each other: use bounded contexts to give each a clear area',
      'You are splitting a monolith or planning microservices and need <b>boundaries that follow the business</b>'
    ],
    whenNot: [
      'Thin screens over a database that only create, read, update and delete records (CRUD), such as admin forms and reports: the tactical DDD patterns (aggregates, repositories, events) add ceremony for nothing',
      'A team of three on a young product: use the language and a few contexts as modules, skip the heavy patterns. See <a href="architectural-styles.html">Architectural Styles</a>',
      'Do not treat DDD as "one microservice per aggregate". Split later and gradually: see <a href="strangler-fig.html">Strangler Fig</a>'
    ],
    glossary: [
      { term: 'DDD (Domain-Driven Design)', def: 'Designing software around a model of the business. <b>Strategic</b> DDD is about the big cuts (contexts and their relations). <b>Tactical</b> DDD is about the code inside one context (aggregates, value objects, events).' },
      { term: 'Domain / model', def: 'The domain is the part of the real world the software is about. The model is the simplified picture of it in the code.' },
      { term: 'Ubiquitous language', def: 'The shared words of developers and domain experts inside one context, used in talk, tests and code alike.' },
      { term: 'Bounded context', def: 'A part of the system with a clear edge, inside which one model applies and every word has one meaning. Usually owned by one team.' },
      { term: 'Subdomain', def: 'A part of the business problem. <b>Core</b>: what makes the company better than its rivals. <b>Supporting</b>: needed and specific to you, but not an advantage. <b>Generic</b>: the same everywhere, so buy it.' },
      { term: 'Context map', def: 'A drawing of the bounded contexts and how each pair is connected. In each pair the <b>upstream</b> context supplies data and the <b>downstream</b> one depends on it.' },
      { term: 'Aggregate / aggregate root', def: 'A small group of objects changed as one unit in one transaction, so its rules stay true. The root is the one object through which all changes go.' },
      { term: 'Invariant', def: 'A business rule that must be true after every save, such as "never sell more units than are in stock".' },
      { term: 'Transaction (tx)', def: 'A group of database (DB) changes that either all happen or none happen. A proper transaction is atomic, consistent, isolated and durable (ACID).' },
      { term: 'Optimistic locking', def: 'Each row carries a version number. A save succeeds only if the version is unchanged since you read it. Otherwise it is rejected (a conflict) and must be retried.' },
      { term: 'Entity / value object', def: 'An entity has an identity that stays the same while its data changes (order 4711). A value object has no identity and is defined only by its values, such as Money or Address. It is never changed, only replaced.' },
      { term: 'Domain event', def: 'A record of something that happened that domain experts care about, named in the past tense: OrderPlaced.' },
      { term: 'Eventual consistency', def: 'Two parts are briefly out of step after a change and agree again shortly after, once the event has been handled.' },
      { term: 'Anti-corruption layer (ACL)', def: 'A translation layer at your edge that turns another system\'s words and codes into your own model, so their model does not leak into yours.' },
      { term: 'Open host service (OHS) / published language', def: 'An open host service is one documented interface that a context offers to every consumer. The published language is the documented data format it uses.' },
      { term: 'Event Storming', def: 'A workshop where experts and developers write domain events on sticky notes and order them in time, to find where the contexts are.' },
      { term: 'Anaemic domain model', def: 'Classes that only hold data, with all the rules in separate "service" classes. Fowler named it as a mistake in 2003.' },
      { term: 'CRUD, ERP, SKU', def: 'CRUD is create, read, update, delete: plain data entry. An ERP (enterprise resource planning system) is a large business system for finance and stock. A SKU (stock keeping unit) is the code for one sellable product.' }
    ]
  },

  requirements: {
    functional: [
      'Build a <b>ubiquitous language</b> with domain experts and use it everywhere: in conversation, tests, class and method names',
      'Split the domain into <b>bounded contexts</b>; one model, one language and ideally one team per context',
      'Classify subdomains as <b>core, supporting or generic</b>; spend design effort on the core, buy or simplify the rest',
      'Draw a <b>context map</b> and pick an explicit way to connect every pair of contexts, such as an anti-corruption layer (ACL), an open host service (OHS) or conformist (accept the other model as it is)',
      'Design <b>small aggregates</b> around true invariants (rules that must never break); reference other aggregates <b>by ID</b>; change one aggregate per transaction',
      'Communicate across aggregates and contexts with <b>domain events</b>, and accept eventual consistency (a short delay) where the business does',
    ],
    nonFunctional: [
      '<b>Low coupling</b>: most business changes touch one context (target: > 80 % of pull requests, the units in which code changes are reviewed; a <em>rule of thumb</em>)',
      '<b>Team autonomy</b>: one team per context; no cross-team approval for internal model changes',
      '<b>Low contention</b>: saves rejected by the optimistic-lock version check stay below ~1 % of writes on any aggregate (<em>rule of thumb</em>)',
      '<b>Explicit contracts</b>: every cross-context event or API is versioned and has an owner',
      '<b>Testability</b>: the business logic can be unit-tested without the framework (Spring), a database or a message broker',
      '<b>Changeability</b>: model refactors inside a context ship without coordinating other teams'
    ],
    outOfScope: [
      '<b>Anaemic domain model</b> (Fowler, 2003): classes with only getters and setters, and all rules in "service" classes',
      '<b>One enterprise model</b>: a single official <code>Customer</code> definition shared by every system',
      '<b>Services per entity</b>: Order service, Customer service, Product service, each a thin wrapper that only creates, reads, updates and deletes rows (CRUD)',
      '<b>Large-cluster aggregates</b>: loading hundreds of linked objects to change one field, so that writers keep blocking each other',
      '<b>Pattern-first DDD</b>: repositories and factories everywhere, but no conversation with domain experts'
    ]
  },

  calculator: {
    intro: 'This models many users saving changes to <b>the same aggregate</b> at the same moment. An aggregate is saved as a whole, and each save checks a version number: if someone else saved first, your save is rejected and must be retried. This check is called <b>optimistic locking</b>, and a rejected save is a <b>conflict</b>. The bigger the aggregate, the longer each save takes, and the more often two saves overlap. Watch <b>Chance that a save is rejected</b> and the last output, which says whether to split. Try this: with the defaults the chance is about 4%. Lower <b>Objects loaded with the aggregate</b> from 400 to 10 and it falls to about 2%. Then raise the users to 100 and watch it climb.',
    inputs: [
      { id: 'w', label: 'Users changing the same aggregate at the same time', help: 'How many people or processes save changes to this one aggregate (for example one campaign or one order). More users means more clashes.', min: 1, max: 200, value: 20, log: true },
      { id: 'r', label: 'Saves per user per minute', help: 'How often each of them saves a change. Higher means more clashes.', min: 0.1, max: 60, step: 0.1, value: 2, log: true },
      { id: 'n', label: 'Objects loaded with the aggregate (lines, items…)', help: 'How many objects are read and written together on every save. This is the size of the aggregate. Smaller is better.', min: 1, max: 5000, value: 400, log: true },
      { id: 'base', label: 'Fixed time for one save (load + write)', help: 'A transaction (tx) is one all-or-nothing save. This is the part of its time that does not depend on the aggregate size. Lower is better.', min: 1, max: 200, value: 15, unit: 'ms' },
      { id: 'per', label: 'Extra time for each loaded object', help: 'Each object in the aggregate adds this much to every save.', min: 0.005, max: 1, step: 0.005, value: 0.05, unit: 'ms' }
    ],
    outputs: [
      { label: 'Time for one save of this aggregate', help: 'Fixed time plus the time for all loaded objects. Lower is better: a shorter save leaves less room for another save to overlap.', fmt: 'ms', f: (v) => v.base + v.n * v.per },
      { label: 'Saves per second on this one aggregate', help: 'All users together, in transactions per second (tx/s). Higher means more clashes.', f: (v) => (v.w * v.r / 60).toFixed(2) + ' tx/s' },
      { label: 'Chance that a save is rejected (conflict)', help: 'How often another user saves first, so that your version check fails. Lower is better; keep it under about 1%.', f: (v) => { const d = (v.base + v.n * v.per) / 1000; const lam = (v.w - 1) * v.r / 60; return ((1 - Math.exp(-2 * lam * d)) * 100).toFixed(2) + ' %'; } },
      { label: 'Retries needed for each save that succeeds', help: 'Extra attempts caused by conflicts. 0 is best. "∞" means the aggregate is overloaded and saves almost never get through.', f: (v) => { const d = (v.base + v.n * v.per) / 1000; const p = 1 - Math.exp(-2 * (v.w - 1) * v.r / 60 * d); return p >= 0.999 ? '∞ (saturated)' : (p / (1 - p)).toFixed(3); } },
      { label: 'Share of time the aggregate is busy saving', help: 'If saves had to run one after another, the share of each second they would fill. Near 100% means writers queue up. Lower is better.', f: (v) => Math.min(100, v.w * v.r / 60 * (v.base + v.n * v.per) / 10).toFixed(1) + ' %' },
      { label: 'Should you split it? (to keep conflicts under 1%)', help: 'Into how many smaller aggregates to split so that fewer than 1 in 100 saves is rejected. "Keep as one" means the size is fine.', f: (v) => { const d = (v.base + v.n * v.per) / 1000; const x = 2 * (v.w - 1) * v.r / 60 * d; const need = Math.ceil(x / 0.01005); return need <= 1 ? 'keep as one aggregate' : 'split into ≥ ' + need + ' aggregates (e.g. by ' + (v.n > 50 ? 'line / item' : 'user') + ')'; } }
    ],
    note: '<b>How the numbers are worked out.</b> Saves from the other users are assumed to arrive at random moments, at a rate of λ = (users − 1) × saves per minute ÷ 60 per second. A save fails its version check (<code>@Version</code>) if another save commits inside its window, which is roughly twice the save time d. The chance of that is p ≈ 1 − e<sup>−2λd</sup>. The save time grows with the number of objects loaded. The per-object cost and the 2d window are <em>estimates</em>; measure yours. <b>What to notice:</b> a large aggregate hurts twice: more users meet on it, and each save stays open longer. Splitting it into k parts divides λ by about k, because each part sees fewer writers, and usually shortens d too. This is Vernon\'s "design small aggregates" argument in numbers.',
  },

  api: [
    { m: 'DOC', p: 'Context map (context-map.md / Context Mapper DSL)', d: 'Every bounded context, its owning team and subdomain type, and each relationship labelled with its pattern: which side is upstream (supplies) and which is downstream (depends), then customer–supplier, conformist, anti-corruption layer (ACL), open host service (OHS) with a published language, shared kernel, partnership or separate ways. It can be written in the Context Mapper domain-specific language (DSL), a small text format for such maps.' },
    { m: 'DOC', p: 'Ubiquitous language glossary (per context)', d: 'Term, definition, examples, and <b>what it is not</b>. "Order (Sales): a customer\'s confirmed basket. Not a shipment." It lives next to the code; the terms appear in class names and tests.' },
    { m: 'ADR', p: 'ADR-012: Service boundaries follow bounded contexts', d: 'An architecture decision record (ADR) is a short note on one design decision. Context: the Event Storming results. Decision: one deployable unit per context (start as modules). Rejected: services per entity, services per layer. Revisit when a context needs its own scaling or release rhythm.' },
    { m: 'EVENT', p: 'sales.OrderPlaced v2 (published language)', d: '<code>{eventId, orderId, customerId, lines[{sku, qty}], total{amount, currency}, occurredAt}</code>. This is the event other contexts see (an integration event). It is kept separate from the event used inside Sales. Fields are only ever added, never changed, and each consumer translates it in its own ACL.' },
    { m: 'DOC', p: 'Aggregate design canvas', d: 'A one-page form per aggregate: name, invariants it enforces, commands it handles, events it emits, expected saves per second and number of users writing at once, size (objects loaded), references by ID. From the DDD Crew canvas.' },
    { m: 'POLICY', p: 'Architecture rules (Spring Modulith / jMolecules / ArchUnit)', d: 'Automated rules: contexts may not import each other\'s internal classes; aggregates reference others by ID only; a repository (the class that loads and saves) exists only for aggregate roots. The build fails when a rule is broken.' }
  ],

  dataModel: [
    { name: 'orders (Sales context)', store: 'Postgres · schema sales', fields: [['id', 'uuid', 'pk'], ['customer_id', 'uuid (ID ref only)', 'idx'], ['status', 'text'], ['total_cents', 'bigint'], ['version', 'bigint'], ['placed_at', 'timestamptz']], note: 'The aggregate root row. <code>version</code> drives optimistic locking. No foreign key to Billing or Shipping tables: other contexts hold their own copy keyed by <code>id</code>.' },
    { name: 'order_line (inside Order aggregate)', store: 'Postgres · schema sales', fields: [['order_id', 'uuid', 'pk'], ['line_no', 'int', 'pk'], ['sku', 'text'], ['quantity', 'int'], ['unit_price_cents', 'bigint']], note: 'Owned by the root; never loaded or saved on its own. The invariant "total = sum of lines, max 50 lines" is checked in <code>Order</code>.' },
    { name: 'invoice (Billing context)', store: 'Postgres · schema billing', fields: [['id', 'uuid', 'pk'], ['order_id', 'uuid', 'idx'], ['account_id', 'uuid', 'fk'], ['amount_cents', 'bigint'], ['tax_cents', 'bigint'], ['status', 'text']], note: 'Billing\'s own model of the same business transaction, built from <code>OrderPlaced</code>. Different fields, different rules, same ID.' },
    { name: 'event_publication', store: 'Spring Modulith registry', fields: [['id', 'uuid', 'pk'], ['listener_id', 'text', 'idx'], ['event_type', 'text'], ['serialized_event', 'text'], ['publication_date', 'timestamptz'], ['completion_date', 'timestamptz', 'idx']], note: 'Written in the same transaction as the aggregate, so a domain event is never lost; incomplete rows can be resubmitted (outbox style).' }
  ],

  architecture: {
    title: 'From Event Storming to a context map',
    nodes: [
      { id: 'es', label: 'Event Storming', sub: 'orange stickies', kind: 'policy', wide: [90, 110], tall: [70, 0], tip: 'A workshop where experts and developers put domain events on a wall in time order. Clusters and language shifts reveal bounded contexts.' },
      { id: 'team', label: 'Domain experts', sub: '+ developers', kind: 'team', wide: [90, 330], tall: [350, 0], tip: 'The people who know the business. Their words become the ubiquitous language.' },
      { id: 'web', label: 'Storefront', sub: 'web / app', kind: 'client', wide: [280, 220], tall: [210, 0], tip: 'Sends commands such as PlaceOrder to the Sales context.' },
      { id: 'cat', label: 'Catalog context', sub: 'OHS: product API', kind: 'service', wide: [470, 90], tall: [70, 110], tip: 'Supporting subdomain. Offers an Open Host Service; Sales is a customer of it.' },
      { id: 'sales', label: 'Sales context', sub: 'Order aggregate', kind: 'service', wide: [470, 220], tall: [210, 110], tip: 'Core subdomain. Owns the Order aggregate, enforces its invariants and publishes OrderPlaced.' },
      { id: 'sdb', label: 'Sales DB', sub: 'own schema', kind: 'store', wide: [470, 350], tall: [350, 110], tip: 'Only Sales reads and writes it. Others get events, not table access.' },
      { id: 'inv', label: 'Inventory context', sub: 'StockItem aggr.', kind: 'service', wide: [660, 90], tall: [70, 220], tip: 'Reserves stock when it hears OrderPlaced. One aggregate per SKU keeps contention local.' },
      { id: 'bus', label: 'Domain events', sub: 'published language', kind: 'queue', wide: [660, 220], tall: [210, 220], tip: 'In-process events (Spring Modulith) or a broker such as Kafka. Integration events are the published language between contexts.' },
      { id: 'ship', label: 'Shipping context', sub: 'Shipment aggr.', kind: 'service', wide: [660, 350], tall: [350, 220], tip: 'Creates a Shipment from OrderPlaced plus its own copy of the address.' },
      { id: 'bill', label: 'Billing context', sub: 'Invoice aggr.', kind: 'service', wide: [850, 220], tall: [210, 330], tip: 'Generic-ish subdomain built on a legacy ERP. Translates through an anti-corruption layer.' },
      { id: 'acl', label: 'Anti-corruption', sub: 'translate ERP model', kind: 'edge', wide: [850, 350], tall: [70, 440], tip: 'Maps legacy codes and records into Billing\'s clean model, and back. The legacy model never leaks in.' },
      { id: 'erp', label: 'Legacy ERP', sub: 'upstream, conformist', kind: 'external', wide: [850, 460], tall: [210, 440], tip: 'The old system. You cannot change its model, so you isolate it.' }
    ],
    edges: [
      { from: 'team', to: 'es' },
      { from: 'es', to: 'sales', dashed: true, label: 'finds contexts' },
      { from: 'web', to: 'sales', label: 'PlaceOrder' },
      { from: 'cat', to: 'sales', label: 'OHS' },
      { from: 'sales', to: 'sdb' },
      { from: 'sales', to: 'bus' },
      { from: 'bus', to: 'inv' },
      { from: 'bus', to: 'ship' },
      { from: 'bus', to: 'bill' },
      { from: 'bill', to: 'acl' },
      { from: 'acl', to: 'erp', bidi: true }
    ]
  },

  scenarios: [
    {
      id: 'storm', title: 'Finding the contexts with sticky notes (Event Storming)', tone: 'ok',
      steps: [
        { text: 'Domain experts and developers stand at a long wall. They write <b>domain events</b>, things that happen in the business, on orange sticky notes (OrderPlaced, StockReserved, InvoiceIssued) and put them in time order. This workshop is called <b>Event Storming</b>.', flow: ['team>es'], ok: ['es'], badges: { es: '40+ events' } },
        { text: 'Listen for the place where the words change. For the same deal, Sales says "order", Billing says "invoice" and Shipping says "consignment". Each group of notes with its own words is a candidate <b>bounded context</b>. This is the right signal: the border follows the language, not the database tables.', status: 'correct', nodes: ['sales', 'inv', 'ship', 'bill', 'cat'], badges: { sales: 'Order', bill: 'Invoice', ship: 'Shipment' } },
        { text: 'Rank the parts. Pricing and promotions in Sales are the <b>core subdomain</b>: they make this shop better than its rivals. Catalog and Shipping are <b>supporting</b>. Invoicing on the bought finance system is <b>generic</b>. Put the best people and the careful modelling on the core.', status: 'choose', nodes: ['sales', 'cat', 'bill'], ok: ['sales'], badges: { sales: ['core', 'ok'], cat: 'supporting', bill: 'generic' } },
        { text: 'Draw the <b>context map</b>. Catalog supplies product data to everyone through one documented interface (an open host service, OHS). The contexts tell each other what happened with published events. Billing shields itself from the old finance system with a translation layer (an anti-corruption layer, ACL).', status: 'correct', flow: ['cat>sales', 'sales>bus', ['bus>inv', 'bus>ship', 'bus>bill'], 'bill>acl'], tone: 'ok' },
        { text: '<b>Run an Event Storming workshop</b> when several teams share one system or before you split a monolith: it is the fastest way to find borders that follow the business. <b>Skip it</b> for a small data-entry application with one team.', status: 'choose', nodes: ['es', 'team'], badges: { es: ['start here', 'info'] } }
      ]
    },
    {
      id: 'order', title: 'One order, four contexts, no shared transaction', tone: 'info',
      steps: [
        { text: 'The storefront sends the command <code>PlaceOrder</code>. Sales loads <b>one Order aggregate</b> by its ID. Product names and prices come from the Catalog interface and are copied into the order as plain values.', flow: ['web>sales', 'cat>sales'], badges: { sales: '1 aggregate' } },
        { text: '<code>order.place()</code> checks the rules (the order has lines, the total matches, the limit is not exceeded), changes the state and <b>records the event OrderPlaced</b>. All of this is one local transaction. A version number guards against two saves at once (optimistic locking). This is correct: one aggregate, one transaction.', status: 'correct', flow: ['sales>sdb'], ok: ['sales'], badges: { sdb: ['commit v7', 'ok'] } },
        { text: 'The event is published after the save. Inventory, Billing and Shipping each react in <b>their own transaction</b>, on their own aggregates, linked by <code>orderId</code>. For a moment the order exists and the invoice does not yet. That short delay is the price of keeping the contexts independent.', status: 'tradeoff', flow: ['sales>bus', ['bus>inv', 'bus>bill', 'bus>ship']], badges: { bus: 'OrderPlaced' } },
        { text: 'What if the stock is gone? Inventory publishes <code>StockReservationFailed</code>, and Sales cancels the order. This is a <b>compensation</b>: a new action that undoes the first one. It is not a database rollback, because the first transaction is long finished.', status: 'fix', flow: ['bus>inv'], warn: ['inv'], badges: { inv: ['out of stock', 'warn'] }, tone: 'warn' },
        { text: '<b>Use events between contexts</b> when the business accepts a delay of seconds, which is true for most flows: the shop keeps taking orders while Billing is down. <b>Keep things in one aggregate and one transaction</b> only when a rule must hold at every instant.', status: 'choose', nodes: ['sales', 'bus'], badges: { bus: ['seconds of delay', 'info'] } }
      ]
    },
    {
      id: 'acl', title: 'Shielding your model from an old system', tone: 'ok',
      steps: [
        { text: 'Billing must issue invoices through a 20-year-old ERP (enterprise resource planning system, the company\'s finance software). It uses codes like <code>STAT_CD=\'H3\'</code> and a customer record with 140 columns. If Billing copies those names into its own code, the old design spreads into the new one.', status: 'problem', nodes: ['erp'], warn: ['erp'], badges: { erp: ['legacy model', 'warn'] } },
        { text: 'So Billing does not adopt the ERP model. It puts an <b>anti-corruption layer (ACL)</b> at its edge. The ACL translates <code>OrderPlaced</code> into an ERP posting, and translates ERP replies into Billing\'s own clean <code>Invoice</code> and <code>AccountStatus</code> objects.', status: 'fix', flow: ['bus>bill', 'bill>acl', 'acl>erp'], ok: ['acl'], badges: { acl: ['translate', 'ok'] } },
        { text: 'When the ERP is replaced, only the ACL changes. The Billing model and every consumer of Billing events stay the same. A <a href="strangler-fig.html">strangler fig</a> migration relies on the same idea.', status: 'correct', flow: ['acl>erp'], ok: ['bill'], labels: { erp: { label: 'New ERP', sub: 'swap behind ACL' } }, tone: 'ok' },
        { text: '<b>Build an ACL</b> when the other system is old or bought, or when your context is core and must stay clean. The cost is mapping code to write and test. <b>Skip it and accept their model</b> (called conformist) when their model is good enough and the part is not important to you.', status: 'choose', nodes: ['acl', 'bill'], badges: { acl: ['for legacy or core', 'info'] } }
      ]
    },
    {
      id: 'entity', title: 'The common mistake: one service per table', tone: 'err',
      steps: [
        { text: 'The team split by noun: Order service, Customer service, Product service. Each one wraps a table and offers create, read, update and delete (CRUD). It looks tidy on a diagram.', status: 'wrong', nodes: ['sales', 'cat', 'inv'], labels: { sales: { label: 'Order service', sub: 'CRUD' }, cat: { label: 'Product service', sub: 'CRUD' }, inv: { label: 'Customer svc', sub: 'CRUD' } } },
        { text: 'Placing one order now calls Product, Customer and Order one after another, each waiting for the reply. Then the billing and shipping code <b>reach into the Order service</b> to add their own fields. Every business flow crosses every service.', status: 'problem', flow: ['web>sales', 'cat>sales', 'sales>bus', ['bus>inv', 'bus>bill', 'bus>ship']], err: ['sales'], labels: { sales: { label: 'Order service', sub: 'everyone edits it' } }, badges: { sales: ['3 teams, 1 model', 'err'] }, tone: 'err' },
        { text: 'The shared <code>Order</code> grows to 60 fields with rules from three teams. A billing change breaks shipping, and a release needs all teams. This is a <b>distributed monolith</b>: services that must still be changed and released together. The model is also <b>anaemic</b>: the services only store data, and the rules live in whoever calls them.', status: 'problem', nodes: ['sdb', 'sales'], err: ['sdb', 'sales'], badges: { sdb: ['shared schema', 'err'] }, tone: 'err' },
        { text: 'The fix: cut again, this time by <b>bounded context</b>. Each context keeps only the order data it needs and owns its own rules. An Event Storming session on the order flow is the fastest way to find the cut.', status: 'fix', flow: ['sales>bus', ['bus>bill', 'bus>ship']], ok: ['sales', 'bill', 'ship'], tone: 'ok' },
        { text: '<b>A service per table is wrong</b> whenever several teams or several business flows share the data. <b>It is acceptable</b> only for plain reference data with no rules of its own, such as a list of countries.', status: 'choose', nodes: ['sales', 'cat', 'inv'], badges: { sales: ['cut by context', 'ok'] } }
      ]
    },
    {
      id: 'hot', title: 'Flash sale: one aggregate that everyone must save', tone: 'warn',
      steps: [
        { text: 'A <code>Campaign</code> aggregate holds the campaign <b>and all 5,000 units reserved for it</b>. During a flash sale, 300 shoppers per second try to reserve a unit.', flow: [['web>sales', 'web>sales'], 'sales>bus', 'bus>inv'], warn: ['inv'], labels: { inv: { label: 'Campaign aggr.', sub: '5,000 units inside' } } },
        { text: 'Every reservation loads and saves the same aggregate and bumps the same version number. Almost every save finds that someone else saved first and is rejected. The retries add even more load. The bottleneck is the <b>oversized aggregate</b>, not the database.', status: 'problem', nodes: ['inv'], err: ['inv'], badges: { inv: ['version conflicts', 'err'] }, tone: 'err' },
        { text: 'Ask the business which rule truly needs one transaction. "Never sell more than 5,000" can be enforced on smaller pools of stock or with a counter. "Change the campaign title" does not need the units at all.', status: 'choose', nodes: ['inv', 'team'], badges: { team: 'which rule?' } },
        { text: 'Split it: one small <code>Campaign</code> aggregate plus <code>StockBucket</code> aggregates, for example 50 buckets of 100 units. Each reservation touches one bucket, so clashes fall about 50 times. The <b>Model it</b> calculator shows the numbers.', status: 'fix', nodes: ['inv'], ok: ['inv'], labels: { inv: { label: 'StockBucket ×50', sub: 'small aggregates' } }, badges: { inv: ['conflicts < 1 %', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose small aggregates by default.</b> Keep objects together in one aggregate only when a rule spans them and must hold at every instant, and only a few users write to it at once. The cost of small aggregates: rules that span several of them are checked a moment later, through events.', status: 'choose', nodes: ['inv', 'bus'] }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'There are three separate decisions: <b>where to cut the system</b>, <b>how big each aggregate is</b>, and <b>how the parts talk</b>. First ask whether the business rules are complex at all. If they are not, plain data-entry code is the right choice and DDD is too much.', status: 'choose', nodes: ['team', 'es'], badges: { team: ['complex rules?', 'info'] } },
        { text: '<b>Where to cut:</b> by bounded context, following the places where the language changes. One model and one team per context. Start with modules in one deployable unit, and make a context a separate service only when it needs its own scaling or release rhythm.', status: 'correct', nodes: ['cat', 'sales', 'inv', 'ship', 'bill'], ok: ['cat', 'sales', 'inv', 'ship', 'bill'], tone: 'ok' },
        { text: '<b>Aggregate size:</b> small, around one rule that must always hold. Refer to other aggregates by ID. Change one aggregate per transaction.', status: 'correct', flow: ['sales>sdb'], ok: ['sales', 'sdb'], badges: { sales: ['1 aggregate / tx', 'ok'] }, tone: 'ok' },
        { text: '<b>How the parts talk:</b> publish an event for "something happened", so the sender does not wait and does not fail when a receiver is down. Use a direct call for "I need this data now". Add an anti-corruption layer in front of old or bought systems.', status: 'correct', flow: ['sales>bus', ['bus>inv', 'bus>ship', 'bus>bill'], 'bill>acl', 'acl>erp'], ok: ['bus', 'acl'], tone: 'ok' },
        { text: '<b>Where to spend the effort:</b> full DDD modelling on the core subdomain only. Keep supporting parts simple. Buy the generic ones.', status: 'choose', nodes: ['sales', 'cat', 'bill'], badges: { sales: ['core: model it', 'ok'], bill: ['generic: buy', 'info'] } },
        { text: '<b>Never</b>: one service per table; one shared database that every team writes to; one company-wide definition of "Customer"; or an aggregate that loads thousands of objects to change one field.', status: 'wrong', nodes: ['sdb', 'sales'], err: ['sdb'], badges: { sdb: ['no shared tables', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are designing an online shop with several teams. Make three choices: where to cut the system, how big the aggregates are, and how the parts exchange data. Then read the diagram, the meters and the verdict below it. On every meter a long green bar is good and a short red bar is bad. The numbers are <em>illustrative</em>; the direction of each change is the point.',
    meterHelp: {
      'Coupling (low is good)': 'How much the parts depend on each other, counted as links that cross a boundary in one business flow. A long green bar means low coupling, which is good.',
      'Consistency ease': 'How easy it is to keep related data correct at the same instant. A long bar means easy. Note that the easiest option (one shared database) is also the one that ties every team together.',
      'Team autonomy': 'How far one team can change its part without asking other teams. Higher is better.',
      'Write contention': 'How often two saves to the same aggregate clash. A long green bar means clashes are rare, which is good.',
      'Change cost': 'How far a typical business change spreads. A long green bar means most changes stay inside one part, which is good.',
      'Request-path resilience': 'Whether one failing part breaks a user request. A long green bar means a request survives a slow or failed neighbour, which is good.'
    },
    controls: [
      { id: 'cut', label: 'Where you draw the boundaries', hint: 'How you split the system into parts (modules or services) and teams.', type: 'seg', value: 'bc', options: [
        { v: 'entity', l: 'By entity (one per table)', hint: 'One part per noun: Order service, Customer service, Product service, each doing plain create, read, update, delete (CRUD). Easy to start. Every business flow then crosses several parts, and several teams edit the same one.' }, { v: 'layer', l: 'By layer', hint: 'One team for screens, one for business logic, one for data. Each team is a specialist, but every feature needs all three teams.' }, { v: 'bc', l: 'By bounded context', hint: 'One part per area of the business where the words have one meaning: Sales, Billing, Shipping. Most changes stay inside one team. It takes work with domain experts to find the borders.' }] },
      { id: 'agg', label: 'Aggregate size', hint: 'How many objects are loaded and saved together in one transaction.', type: 'seg', value: 'small', options: [
        { v: 'large', l: 'Large cluster', hint: 'Many linked objects saved as one unit, for example a campaign with all its 5,000 units. Rules across them are easy to check. Under load, writers keep rejecting each other and saves are slow.' }, { v: 'small', l: 'Small, linked by ID', hint: 'Each aggregate holds only what one rule needs and points to others by ID. Saves are fast and rarely clash. Rules that span aggregates are checked a moment later, through events.' }] },
      { id: 'int', label: 'How the parts exchange data', hint: 'The way one part learns what happened in another.', type: 'seg', value: 'events', options: [
        { v: 'db', l: 'Shared database', hint: 'Every part reads and writes the same tables. Data is always in step, in one transaction. But any table change needs every team, and one database failure stops everything.' }, { v: 'sync', l: 'Direct calls that wait', hint: 'One part calls another over the network and waits for the reply (a synchronous call, usually an HTTP request in the common web style called representational state transfer (REST)). Simple to follow. If the called part is slow or down, the caller is too.' }, { v: 'events', l: 'Domain events + ACL', hint: 'A part publishes "this happened" and the others react later. An anti-corruption layer (ACL) translates foreign data at the edge. Parts stay independent and survive each other\'s outages. Data is briefly out of step.' }] }
    ],
    evaluate(s) {
      const c = (x) => Math.max(0.05, Math.min(1, x));
      const bc = s.cut === 'bc', ent = s.cut === 'entity', lay = s.cut === 'layer';
      const big = s.agg === 'large';
      // cross-part calls per business flow (place order): from the board in the widget
      const cross = { entity: 8, layer: 12, bc: 7 }[s.cut];
      let coup = bc ? 0.8 : ent ? 0.35 : 0.2;
      if (s.int === 'db') coup -= 0.3; else if (s.int === 'sync') coup -= 0.12; else coup += 0.1;
      let cons = s.int === 'db' ? 0.9 : s.int === 'sync' ? 0.6 : 0.4;
      if (big) cons += 0.1;
      if (bc && s.int === 'events') cons += 0.05;
      let auto = bc ? 0.85 : ent ? 0.4 : 0.15;
      if (s.int === 'db') auto -= 0.25; else if (s.int === 'events') auto += 0.1;
      let cont = big ? 0.25 : 0.85;
      if (s.int === 'db' && big) cont -= 0.1;
      if (ent) cont -= 0.1; // one entity row edited by every flow
      let change = bc ? 0.8 : ent ? 0.35 : 0.25;
      if (s.int === 'db') change -= 0.2; if (s.int === 'events') change += 0.05;
      if (big) change -= 0.1;
      const lat = s.int === 'sync' ? (bc ? 0.6 : 0.3) : 0.85;
      const metrics = [
        { k: 'Coupling (low is good)', v: (s.int === 'db' ? 'shared tables + ' : '') + cross + ' cross-boundary links / flow', s: c(coup) },
        { k: 'Consistency ease', v: s.int === 'db' ? 'one ACID tx (everything coupled)' : s.int === 'sync' ? 'sync calls, partial failures' : 'local tx + eventual across', s: c(cons) },
        { k: 'Team autonomy', v: bc ? 'one team owns each model' : ent ? 'every flow needs 3+ teams' : 'every feature crosses all layer teams', s: c(auto) },
        { k: 'Write contention', v: big ? 'large aggregate: version conflicts under load' : 'small aggregates: conflicts rare', s: c(cont) },
        { k: 'Change cost', v: change > 0.65 ? 'most changes stay in one context' : change > 0.4 ? 'changes ripple to neighbours' : 'changes ripple everywhere', s: c(change) },
        { k: 'Request-path resilience', v: s.int === 'sync' ? 'availability multiplies per hop' : s.int === 'db' ? 'one DB = one failure domain' : 'consumers can lag safely', s: c(lat) }
      ];
      const notes = [];
      if (ent) notes.push('Services per entity put one noun with many meanings (Order as basket, invoice, parcel) in one place and spread each flow across services. Fowler calls the result an <b>anaemic</b> model when the rules move into the callers.');
      if (lay) notes.push('Teams per layer (screens, logic, data) turn every feature into a cross-team project. Conway\'s law (a system ends up shaped like the organisation that builds it) then fixes that layering into the system.');
      if (big) notes.push('Large-cluster aggregates load many linked objects and make every writer compete for one version number. Vernon: <b>design small aggregates</b>, reference others <b>by identity</b>.');
      if (s.int === 'db') notes.push('A shared database is a <b>shared kernel</b> (a jointly owned piece of model) that nobody agreed to: any table change needs every team. Keep a separate schema per context.');
      if (s.int === 'sync' && bc) notes.push('Direct calls are fine for questions ("give me this product"), through an open host service (OHS). For "something happened", publish a domain event so the caller does not wait or fail.');
      if (s.int === 'events') notes.push('Publish events reliably with an <b>outbox</b> (the event is stored in the same transaction as the data, then sent) or with Spring Modulith\'s publication registry. Consumers translate them in an <b>ACL</b> and must be idempotent: handling the same event twice must do no harm.');
      let verdict;
      if (bc && !big && s.int === 'events') verdict = '✅ <b>Good for a system with complex business rules and several teams.</b> The borders follow the language, aggregates are small, and contexts talk through events. The cost: data in other contexts is a moment behind, and you need reliable event delivery. For a simple data-entry application this is more than you need.';
      else if (bc && !big) verdict = s.int === 'db' ? '⚠ <b>Good borders, undone by the shared database.</b> The teams are separate on paper, but every table change still needs all of them. <b>To fix it:</b> give each context its own schema and exchange domain events.' : '👍 <b>Good borders and small aggregates.</b> Direct calls are fine for questions. The weak point: a slow or failed neighbour now breaks the caller. <b>To improve it:</b> publish "something happened" as events.';
      else if (bc) verdict = '⚠ <b>Right contexts, wrong aggregates.</b> Fine while few users write. Under load, saves to the large aggregate keep rejecting each other. <b>To fix it:</b> find the one rule that must hold at every instant and split the aggregate around it.';
      else if (ent && s.int === 'db') verdict = '❌ <b>Bad for any multi-team system: a distributed monolith.</b> Services per table on shared tables give you all the cost of separate services and none of the independence. <b>To fix it:</b> cut by bounded context and give each context its own schema.';
      else if (ent) verdict = '⚠ <b>Looks tidy, but every flow crosses every service.</b> Acceptable only for plain reference data. <b>To fix it:</b> cut again by bounded context, using Event Storming to find the borders.';
      else verdict = '❌ <b>Bad for delivery speed.</b> A split by layer means every feature must pass through every team. <b>To fix it:</b> cut vertically by business area (bounded context), so one team owns screens, logic and data for its area.';
      const name = (bcName, entName, layName) => (bc ? bcName : ent ? entName : layName);
      return {
        metrics, verdict, notes,
        labels: {
          sales: { label: name('Sales context', 'Order service', 'Logic layer'), sub: big ? 'large aggregate' : 'small aggregates' },
          cat: { label: name('Catalog context', 'Product service', 'UI layer'), sub: name('OHS: product API', 'CRUD', 'all screens') },
          inv: { label: name('Inventory context', 'Customer service', 'Data layer'), sub: name('StockItem aggr.', 'CRUD', 'all tables') },
          bus: s.int === 'events' ? { label: 'Domain events', sub: 'published language' } : s.int === 'sync' ? { label: 'Sync REST calls', sub: 'request / response' } : { label: 'Shared tables', sub: 'one schema' },
          sdb: s.int === 'db' ? { label: 'Shared DB', sub: 'every team' } : { label: 'Sales DB', sub: 'own schema' },
          acl: s.int === 'events' ? { label: 'Anti-corruption', sub: 'translate ERP model' } : { label: 'No ACL', sub: 'ERP model leaks in' }
        },
        err: (ent && s.int === 'db') ? ['sdb', 'sales'] : big ? ['sales'] : [],
        warn: s.int === 'sync' ? ['bus'] : s.int !== 'events' ? ['acl'] : [],
        ok: bc && !big && s.int === 'events' ? ['sales', 'inv', 'ship', 'bill'] : [],
        badges: {
          sales: big ? ['conflicts', 'err'] : ['1 aggr / tx', 'ok'],
          bus: [cross + ' cross links', cross > 8 ? 'warn' : 'info']
        },
        flow: ['web>sales', 'cat>sales', 'sales>sdb', 'sales>bus', ['bus>inv', 'bus>bill', 'bus>ship'], 'bill>acl', 'acl>erp']
      };
    }
  },

  widget: {
    title: 'Event Storming board: group the stickies into contexts',
    caption: 'This is an <b>Event Storming</b> board for an online shop. Each orange note is a <b>domain event</b>, something that happened in the business. A line between two notes means "this leads to that". The coloured frames are the parts you cut the system into. Try this order: start with <b>By bounded context</b> and read the verdict in the log. Press <b>By entity</b> and watch the red dashed lines multiply: each one is a link that crosses a boundary. Press <b>One big model</b>: no red lines, but every meaning is mixed in one place. Then tap a note to move it and see the numbers change. Lower is better for all four numbers. Below the board, the <b>context map</b> shows which parts must talk and suggests how to connect each pair. The log says after every change whether the cut is good or a problem, and why.'
  },

  realWorld: {
    intro: 'DDD came from one book and grew through a small community of practitioners. The parts that lasted are the strategic ones: <b>bounded contexts, language and context maps</b>. They became the standard way to find microservice boundaries.',
    timeline: [
      { when: '2003', who: 'Eric Evans', title: '"Domain-Driven Design: Tackling Complexity in the Heart of Software"', text: 'The blue book (Addison-Wesley; copyright 2004). Introduces ubiquitous language, the building blocks (entities, value objects, aggregates, repositories, services, factories) and, in its second half, strategic design: bounded contexts and context maps.', src: 0 },
      { when: '2003', who: 'Martin Fowler', title: 'AnemicDomainModel', text: 'Fowler names the <b>anaemic domain model</b> an anti-pattern: objects that look like a domain model but hold data with almost no behaviour, while all the logic sits in service objects. You pay for the mapping without getting the benefits of objects.', src: 1 },
      { when: '2011', who: 'Vaughn Vernon', title: '"Effective Aggregate Design" (3 parts)', text: 'Rules of thumb that became standard: <b>model true invariants in consistency boundaries</b>, <b>design small aggregates</b>, <b>reference other aggregates by identity</b>, and use <b>eventual consistency</b> outside the boundary. Shows a large Product aggregate failing under concurrent users.', src: 2 },
      { when: '2013', who: 'Vaughn Vernon', title: '"Implementing Domain-Driven Design" (the red book)', text: 'Turns the blue book into practice: domain events as a first-class building block, context mapping with code, and aggregate design examples. Later followed by the short "DDD Distilled" (2016).', src: 3 },
      { when: '2013', who: 'Alberto Brandolini', title: 'Introducing Event Storming', text: 'A workshop format: domain experts and developers put <b>domain events on orange stickies</b> along a wall in time order, then add commands, policies and hot spots. Pivotal events and language shifts reveal the bounded contexts.', src: 4 },
      { when: '2014', who: 'Martin Fowler', title: 'BoundedContext', text: 'Short definition that became the common reference: DDD deals with large models by dividing them into bounded contexts and being explicit about their relationships; the same concept (Customer, Product) can mean different things in Sales and Support.', src: 5 },
      { when: '2015', who: 'Eric Evans', title: 'DDD Reference (free, CC BY)', text: 'Evans publishes short summaries of every pattern in the book plus patterns that came later, including domain events, and a revised list of context-mapping patterns (partnership, shared kernel, customer–supplier, conformist, ACL, open host service, published language, separate ways, big ball of mud).', src: 6 },
      { when: '2019+', who: 'Microsoft', title: 'Azure Architecture Center: domain analysis for microservices', text: 'Guidance for cutting services: analyse the domain, define bounded contexts, then aggregates, then services. A microservice should be <b>no smaller than an aggregate and no larger than a bounded context</b>; when in doubt, start coarse.', src: 7 },
      { when: '2020', who: 'Oliver Drotbohm / jMolecules', title: 'jMolecules: DDD concepts in Java code', text: 'Annotations and interfaces such as <code>@AggregateRoot</code>, <code>@ValueObject</code> and <code>@DomainEvent</code> make building blocks explicit, with integrations for Spring, JPA and Jackson and ArchUnit rules that verify them.', src: 8 },
      { when: 'Spring Data', who: 'Spring', title: 'Publishing events from aggregate roots', text: '<code>@DomainEvents</code> and <code>@AfterDomainEventPublication</code> (or the <code>AbstractAggregateRoot</code> base class) let an aggregate record events that the repository publishes on <code>save()</code>.', src: 9 }
    ],
    lessons: [
      '<b>Strategic first.</b> Bounded contexts and the context map give most of the value; tactical patterns are optional per context.',
      '<b>Small aggregates</b> scale. Vernon\'s rules (one aggregate per transaction, reference by ID) are about contention and coupling, not style.',
      '<b>Find boundaries with people</b>, not with an ER diagram. Event Storming makes the language shifts visible in hours.',
      '<b>Protect the core</b> with ACLs; conform only where the upstream model is good enough and not your differentiator.'
    ],
    sources: [
      { title: 'The Big Blue Book: Domain-Driven Design', url: 'https://domainlanguage.com/?p=460', pub: 'Domain Language (Eric Evans), 2003' },
      { title: 'Anemic Domain Model', url: 'https://www.martinfowler.com/bliki/AnemicDomainModel.html', pub: 'Martin Fowler, 2003' },
      { title: 'Effective Aggregate Design, Part I', url: 'https://dddcommunity.org/wp-content/uploads/files/pdf_articles/Vernon_2011_1.pdf', pub: 'Vaughn Vernon, dddcommunity.org, 2011' },
      { title: 'Implementing Domain-Driven Design', url: 'https://www.oreilly.com/library/view/implementing-domain-driven-design/9780133039900/pref06lev2sec3.html', pub: 'Vaughn Vernon, Addison-Wesley, 2013' },
      { title: 'Introducing Event Storming', url: 'https://ziobrando.blogspot.ca/2013/11/introducing-event-storming.html', pub: 'Alberto Brandolini, 2013' },
      { title: 'Bounded Context', url: 'https://martinfowler.com/bliki/BoundedContext.html', pub: 'Martin Fowler, 2014' },
      { title: 'DDD Reference (PDF)', url: 'https://domainlanguage.com/wp-content/uploads/2016/05/DDD_Reference_2015-03.pdf', pub: 'Eric Evans, 2015' },
      { title: 'Using domain analysis to model microservices', url: 'https://learn.microsoft.com/azure/architecture/microservices/model/domain-analysis', pub: 'Microsoft Azure Architecture Center' },
      { title: 'jMolecules', url: 'https://github.com/xmolecules/jmolecules', pub: 'xmolecules on GitHub' },
      { title: 'Publishing Events from Aggregate Roots', url: 'https://docs.spring.io/spring-data/commons/reference/repositories/core-domain-events.html', pub: 'Spring Data Commons reference' },
      { title: 'Effective Aggregate Design, Part II', url: 'https://www.dddcommunity.org/wp-content/uploads/files/pdf_articles/Vernon_2011_2.pdf', pub: 'Vaughn Vernon, dddcommunity.org, 2011' }
    ]
  },

  tradeoffs: {
    headers: ['Context-map pattern', 'What it means', 'Costs you', 'Use when…'],
    rows: [
      ['<b>Partnership</b> / <b>Shared kernel</b>', 'Two teams succeed or fail together. Or they share a small part of the model (code or schema) that both own.', 'Every change to the shared part needs both teams. Over time it can grow into a shared monolith.', 'Two closely aligned teams that trust each other, with a small shared core'],
      ['<b>Customer–supplier</b>', 'The upstream team (the one that supplies) plans its work around what the downstream team needs.', 'Negotiation and fights over priorities. It only works if upstream cares.', 'Same organisation, and upstream is willing to serve'],
      ['<b>Conformist</b>', 'The downstream team takes the upstream model as it is.', 'Your model is shaped by someone else. In return there is no translation code.', 'The upstream model is good enough and this is not your core'],
      ['<b>Anti-corruption layer (ACL)</b>', 'The downstream team translates upstream words and codes into its own model.', 'Mapping code to write and test, and one more step on every call.', 'The upstream is old or bought, or you are protecting your core subdomain'],
      ['<b>Open host service</b> + <b>published language</b>', 'Upstream offers one documented interface (an application programming interface (API), events or a schema) for many consumers.', 'Work on versioning and on staying backward compatible.', 'One upstream, many downstreams'],
      ['<b>Separate ways</b>', 'No integration. Each context solves the problem alone.', 'Duplicated features or typing the same data twice.', 'Integration would cost more than it returns']
    ]
  },
  failures: [
    { f: 'Anaemic domain model', detect: 'Entities only have getters and setters. Services named <code>OrderManager</code> hold all the rules. Rules are checked in controllers.', fix: 'Move the behaviour onto the aggregate (<code>order.place()</code>). Make setters private. Check the rules in constructors and methods. Test the domain without Spring.' },
    { f: 'Aggregate that is too large', detect: 'Version-conflict errors and retries grow as users grow. One load pulls thousands of rows. Transactions stay open a long time.', fix: 'Ask which rule truly needs one transaction. Split the aggregate around it, refer to the rest by ID, and update the rest through events.' },
    { f: 'One service per table (plain create, read, update, delete (CRUD) services)', detect: 'Each business flow calls most of the services. One service is edited by many teams. Services call each other back and forth and wait for replies.', fix: 'Run Event Storming on the flows. Cut again by bounded context, and merge the table services into context services.' },
    { f: 'One company-wide shared model', detect: 'A shared <code>Customer</code> library that every service depends on. Changing one field needs a committee.', fix: 'Let each context own its own view of a customer. Connect them through a published language and translate in each anti-corruption layer (ACL).' },
    { f: 'Old system\'s model leaks in', detect: 'Legacy field names and status codes show up in your domain classes.', fix: 'Add an anti-corruption layer and translate at the boundary. Cover the translation with contract tests (tests that check both sides agree on the format).' },
    { f: 'One transaction saves several aggregates', detect: 'One <code>@Transactional</code> method saves several aggregates. You see deadlocks, and the code is hard to split later.', fix: 'Change one aggregate per transaction. Update the rest through domain events and accept a short delay, or use a saga (a chain of local steps with undo steps) across contexts.' },
    { f: 'Patterns for show', detect: 'Factories, repositories and specifications everywhere, but there is no glossary and no domain expert has seen the model.', fix: 'Start with the language and the contexts. Use the code-level (tactical) patterns only in the core subdomain.' }
  ],

  interview: [
    { q: 'What is a bounded context, and how is it different from a subdomain?', a: '<p>A <b>subdomain</b> is part of the <i>problem</i>: an area of the business (pricing, shipping, invoicing). Evans sorts them into <b>core</b> (what gives you an edge over rivals), <b>supporting</b> and <b>generic</b>.</p><p>A <b>bounded context</b> is part of the <i>solution</i>. It is a clear boundary inside which one model and one shared vocabulary (the ubiquitous language) apply. Ideally there is one context per subdomain and one team per context. They do not have to line up one to one, especially with legacy systems.</p><p>A common misreading: a bounded context is not "a microservice". It is a boundary around a model. A context can be one module in a monolith, or a few services.</p>', lvl: 'core' },
    { q: 'What is an aggregate, and what are Vernon\'s rules for designing one?', a: '<p>An aggregate is a small group of entities and value objects with one <b>root</b>. Outside code may only hold references to the root. The root keeps the <b>invariants</b> (rules that must always hold) of the whole group true. The group is loaded and saved as one unit, in one transaction.</p><p>Vernon\'s rules (2011): <ul><li>Model <b>true invariants</b> in consistency boundaries.</li><li>Design <b>small aggregates</b>.</li><li>Reference other aggregates <b>by identity</b>, not object references.</li><li>Use <b>eventual consistency</b> outside the boundary.</li></ul> and the corollary: <b>modify one aggregate instance per transaction</b>.</p>', fu: 'When would you break the one-aggregate-per-transaction rule?', lvl: 'core' },
    { q: 'Entity vs value object: give examples and say why it matters.', a: '<p>An <b>entity</b> has identity that lasts through changes: an Order is the same order after you add a line. A <b>value object</b> is defined only by its values and is immutable: <code>Money(10, EUR)</code>, <code>Address</code>, <code>DateRange</code>. Replace it, never mutate it.</p><p>Why it matters: value objects carry their own checks and behaviour (<code>money.plus()</code> checks the currency). They replace bare strings and numbers that carry no meaning (so-called primitive obsession). Because they never change, they are safe to share between threads and easy to test. In Java 21 a <code>record</code> with a compact constructor is a natural value object.</p>', lvl: 'core' },
    { q: 'How do you find microservice boundaries with DDD?', a: '<ol><li>Run <b>Event Storming</b> across a key business flow with experts.</li><li>Look for places where the <b>words change</b>, for key turning-point events and for different owners. Those mark candidate bounded contexts.</li><li>Sort the subdomains into core, supporting and generic. Decide what to build, buy or keep simple.</li><li>Draw the <b>context map</b> and choose how each pair of contexts connects.</li><li>Start each context as a <b>module</b> inside one deployable unit. Pull it out as a separate service only when scaling, release rhythm or team needs call for it.</li></ol><p>Size rule from Microsoft\'s guidance: a service is <b>no smaller than an aggregate and no larger than a bounded context</b>.</p>', fu: 'Why not one service per aggregate?', lvl: 'core' },
    { q: 'Walk me through the context-mapping patterns.', a: '<ul><li><b>Partnership</b>: two teams coordinate closely and succeed or fail together.</li><li><b>Shared kernel</b>: a small, explicitly shared subset of the model.</li><li><b>Customer–supplier</b>: upstream plans for downstream needs.</li><li><b>Conformist</b>: downstream adopts the upstream model.</li><li><b>Anti-corruption layer (ACL)</b>: downstream translates the upstream model to protect its own.</li><li><b>Open host service</b> + <b>published language</b>: upstream offers one documented interface for many consumers.</li><li><b>Separate ways</b>: no integration at all.</li></ul><p>The map also shows power: who is <b>upstream</b> (their changes flow down to others) and who is downstream.</p>', lvl: 'core' },
    { q: 'What is an anaemic domain model, and is it always bad?', a: '<p>Fowler named it in 2003. Domain objects hold data with getters and setters but almost no behaviour. The logic lives in service classes instead. This is a <b>transaction script</b> (one procedure per business action) in disguise. You pay for an object model and for object-relational mapping (ORM), the library that maps objects to tables, but you do not get encapsulation. Anyone can set <code>status = SHIPPED</code> without the rules being checked.</p><p>It is not always bad. For simple create, read, update, delete (CRUD) or reporting contexts, a transaction script is honest and cheap. It is bad in the <b>core subdomain</b>, where the rules are complex and change often.</p>', lvl: 'core' },
    { q: 'Domain events vs integration events: what is the difference?', a: '<p>A <b>domain event</b> records something that happened inside a context, in that context\'s words (<code>OrderPlaced</code>). It may carry internal types. An <b>integration event</b> is the <b>published language</b> sent to other contexts. It is a stable, versioned contract that carries only what consumers need.</p><p>Publish domain events after the aggregate commits (Spring Data <code>@DomainEvents</code>, or the Spring Modulith registry). Translate them into integration events at the boundary. Send them through an <b>outbox</b>: the event is stored in the same transaction as the data, so it is sent if and only if the transaction committed.</p>', lvl: 'deep' },
    { q: 'Two users edit the same Order and get optimistic-lock failures 20 % of the time. What do you do?', a: '<p>(Optimistic locking: each save checks a version number and is rejected if someone else saved first.) First check the aggregate design: what does one edit load and lock? Usually the aggregate is too large, with lines, notes, shipping data and approvals all in one group.</p><ul><li>List the <b>true invariants</b> (rules that must always hold) with the business. "Total ≤ credit limit" may be one; "notes" is not.</li><li>Split: notes, shipping instructions and approvals become their own aggregates, referenced by <code>orderId</code>.</li><li>Shorten transactions: no remote calls inside them.</li><li>For a counter-like rule, use buckets or a reservation model.</li></ul><p>The chance of a conflict grows roughly with writers × save rate × transaction time. So splitting into k parts cuts it about k times. Retries only hide the problem.</p>', lvl: 'deep' },
    { q: 'When would you build an anti-corruption layer, and what goes in it?', a: '<p>Build an anti-corruption layer (ACL) when the upstream model is legacy, third-party or simply different, and your context is valuable enough to protect. It contains <b>facades</b> (simple front objects) over the upstream application programming interface (API), <b>adapters</b>, and <b>translators</b> that map upstream records and codes into your value objects and back.</p><p>Test it with contract tests against the upstream. It is also the seam for a strangler-fig migration: replace the upstream, and only the ACL changes. Skip it (the conformist pattern) when the upstream model is good and the area is generic.</p>', lvl: 'deep' },
    { q: 'How do you implement DDD in Spring Boot without polluting the domain?', a: '<p>(DDD: Domain-Driven Design.)</p><ul><li>Write aggregates as classes with private state and methods named after business intent. Write value objects as Java <b>records</b> that validate in their compact constructor.</li><li>Create Spring Data repositories <b>only for aggregate roots</b>. The root extends <code>AbstractAggregateRoot</code> or uses <code>@DomainEvents</code>, so <code>save()</code> publishes its events.</li><li><b>Spring Modulith</b>: one top-level package per bounded context, <code>ApplicationModules.verify()</code> in tests, and <code>@ApplicationModuleListener</code> with the publication registry for reliable in-process events.</li><li><b>jMolecules</b> annotations (<code>@AggregateRoot</code>, <code>@ValueObject</code>) plus its ArchUnit rules, which check that aggregates refer to each other by ID.</li></ul><p>Java Persistence API (JPA) annotations on aggregates are a practical trade-off. Keep the business logic free of Spring calls.</p>', lvl: 'deep' },
    { q: 'How does DDD relate to Conway\'s law and team design?', a: '<p>(DDD: Domain-Driven Design. Conway\'s law: a system ends up shaped like the organisation that builds it.) Bounded contexts are natural <b>team boundaries</b>. One team owns the model, language and data of one context, or a few. The context-map patterns describe team relationships as much as technical ones (partnership, customer–supplier, conformist).</p><p>If teams are organised by layer or by entity, Conway\'s law pushes the system into that same shape. The <b>inverse Conway manoeuvre</b> sets up teams around the contexts first, so the system follows.</p>', lvl: 'core' },
    { q: 'Tell me about a time you introduced DDD to a team that was splitting a monolith. (STAR)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience. STAR = Situation, Task, Action, Result. DDD = Domain-Driven Design.</em><br><b>Situation:</b> a retail monolith was being split into services by table: Order, Customer, Product. After six months, every feature still touched four services, and releases were coordinated weekly.</p><p><b>Task:</b> find boundaries that let three teams ship on their own.</p><p><b>Action:</b> I ran a two-day Event Storming workshop with operations, finance and warehouse experts (~180 events). We found five contexts from the places where the words changed. I wrote a context map with an anti-corruption layer (ACL) in front of the ERP (enterprise resource planning system). We merged the table services into context modules in one Spring Modulith app. We split the 3,000-line Order aggregate into Order, Payment and Shipment aggregates linked by events.</p><p><b>Result:</b> the share of pull requests (PRs) touching more than one context fell from ~70 % to ~15 % in a quarter. The weekly release train gave way to per-team deploys. Lock-conflict errors on orders disappeared.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Order aggregate: records as value objects, invariants, domain events (Java 21, Spring Data JPA)', lang: 'java',
      code: `// Value objects: immutable, self-validating (each in its own file)
public record Money(long cents) {
  public Money { if (cents < 0) throw new IllegalArgumentException("negative money"); }
  public Money plus(Money o) { return new Money(Math.addExact(cents, o.cents)); }
  public Money times(int n) { return new Money(Math.multiplyExact(cents, n)); }
  public static final Money ZERO = new Money(0);
}

@Embeddable                                   // records as embeddables: Hibernate 6.2+
public record OrderLine(String sku, int quantity, long unitPriceCents) {
  public OrderLine {
    if (sku == null || sku.isBlank()) throw new IllegalArgumentException("sku required");
    if (quantity < 1 || quantity > 99) throw new IllegalArgumentException("quantity 1..99");
  }
  Money subtotal() { return new Money(unitPriceCents).times(quantity); }
}

public record OrderPlaced(UUID orderId, UUID customerId, long totalCents, Instant at) {}

@Entity @Table(name = "orders", schema = "sales")
public class Order extends AbstractAggregateRoot<Order> {     // aggregate root
  enum Status { DRAFT, PLACED, CANCELLED }
  static final int MAX_LINES = 50;
  static final Money LIMIT = new Money(1_000_000);           // invariant: total <= 10,000.00

  @Id private UUID id;
  @Version private long version;                            // optimistic lock
  private UUID customerId;                                  // other aggregate: by ID only
  @Enumerated(EnumType.STRING) private Status status = Status.DRAFT;
  @ElementCollection @CollectionTable(name = "order_line", schema = "sales",
      joinColumns = @JoinColumn(name = "order_id"))
  @OrderColumn(name = "line_no")
  private List<OrderLine> lines = new ArrayList<>();

  protected Order() {}                                      // for JPA
  public Order(UUID id, UUID customerId) { this.id = id; this.customerId = customerId; }

  public void addLine(OrderLine line) {
    requireStatus(Status.DRAFT);
    if (lines.size() >= MAX_LINES) throw new IllegalStateException("too many lines");
    if (total().plus(line.subtotal()).cents() > LIMIT.cents()) throw new IllegalStateException("order limit");
    lines.add(line);
  }

  public void place(Clock clock) {
    requireStatus(Status.DRAFT);
    if (lines.isEmpty()) throw new IllegalStateException("empty order");
    status = Status.PLACED;
    registerEvent(new OrderPlaced(id, customerId, total().cents(), clock.instant()));
  }

  public Money total() { return lines.stream().map(OrderLine::subtotal).reduce(Money.ZERO, Money::plus); }
  public List<OrderLine> lines() { return List.copyOf(lines); }
  private void requireStatus(Status s) { if (status != s) throw new IllegalStateException("order is " + status); }
}`,
      note: 'No public setters: the only way to change an order is through methods that check the invariants. <code>registerEvent</code> (from <code>AbstractAggregateRoot</code>) records the event; the repository publishes it on <code>save()</code>. Optionally mark <code>Order</code> with jMolecules\' <code>@AggregateRoot</code> and the records with <code>@ValueObject</code> so ArchUnit can verify the rules.'
    },
    {
      title: 'Repository, application service and a listener in another context', lang: 'java',
      code: `// sales: repository only for the aggregate root
public interface Orders extends JpaRepository<Order, UUID> {}

@Service
public class PlaceOrderService {                    // application service: thin, no rules
  private final Orders orders;
  private final Clock clock;
  PlaceOrderService(Orders orders, Clock clock) { this.orders = orders; this.clock = clock; }

  @Transactional                                    // one aggregate per transaction
  public void place(UUID orderId) {
    Order order = orders.findById(orderId)
        .orElseThrow(() -> new NoSuchElementException("order " + orderId));
    order.place(clock);                             // the aggregate decides
    orders.save(order);                             // publishes OrderPlaced (@DomainEvents)
  }
}

// billing: another bounded context (Spring Modulith module) reacting to the event
@Component
class BillingOnOrderPlaced {
  private final Invoices invoices;
  BillingOnOrderPlaced(Invoices invoices) { this.invoices = invoices; }

  @ApplicationModuleListener                        // async, after commit, own transaction
  void on(OrderPlaced event) {
    if (invoices.existsByOrderId(event.orderId())) return;    // idempotent
    invoices.save(Invoice.draftFor(event.orderId(), event.customerId(),
        new Amount(event.totalCents())));           // Billing's own model, keyed by ID
  }
}

// test: contexts may not touch each other's internals
class ModularityTests {
  @Test void contextsRespectBoundaries() {
    ApplicationModules.of(ShopApplication.class).verify();
  }
}`,
      note: 'Spring Data publishes the aggregate\'s registered events when <code>save()</code> is called, then clears them (<code>@AfterDomainEventPublication</code>). With a Spring Modulith event-publication registry starter (JPA or JDBC), each listener invocation is recorded in the same transaction. If it fails, the entry stays incomplete; you resubmit it, or switch on <code>spring.modulith.events.republish-outstanding-events-on-restart</code>. <code>OrderPlaced</code> must sit in the sales module\'s API package.'
    },
    {
      title: 'Anti-corruption layer over a legacy ERP', lang: 'java',
      code: `// The legacy model, exactly as the ERP returns it. Never used outside the ACL.
record ErpCustomerRecord(String CUST_NO, String STAT_CD, String CRLMT, String CCY, String ADDR1) {}

interface ErpClient { ErpCustomerRecord fetchCustomer(String custNo); }

// Billing's own model (value objects)
public record AccountId(String value) {}
public enum AccountStatus { ACTIVE, ON_HOLD, CLOSED }
public record CreditLimit(long cents, String currency) {}
public record BillingAccount(AccountId id, AccountStatus status, CreditLimit limit) {}

// Port that Billing's domain depends on
public interface BillingAccounts { BillingAccount byId(AccountId id); }

// The ACL: facade + translator. Legacy codes stop here.
@Component
class ErpBillingAccounts implements BillingAccounts {
  private final ErpClient erp;
  ErpBillingAccounts(ErpClient erp) { this.erp = erp; }

  @Override public BillingAccount byId(AccountId id) {
    return translate(erp.fetchCustomer(id.value()));
  }

  static BillingAccount translate(ErpCustomerRecord r) {
    AccountStatus status = switch (r.STAT_CD().trim()) {
      case "A", "A1" -> AccountStatus.ACTIVE;
      case "H2", "H3" -> AccountStatus.ON_HOLD;     // illustrative legacy codes
      case "X" -> AccountStatus.CLOSED;
      default -> throw new IllegalStateException("unknown ERP status " + r.STAT_CD());
    };
    long cents = new BigDecimal(r.CRLMT().trim()).movePointRight(2).longValueExact();
    return new BillingAccount(new AccountId(r.CUST_NO().trim()), status,
        new CreditLimit(cents, r.CCY().trim()));
  }
}`,
      note: 'Unit-test <code>translate</code> with real ERP samples and contract-test <code>ErpClient</code>. The rest of Billing sees only <code>BillingAccount</code>; replacing the ERP means writing a new implementation of <code>BillingAccounts</code>. Record component names like <code>CUST_NO</code> are legal Java, kept to mirror the legacy schema.'
    }
  ],

  related: ['architectural-styles', 'strangler-fig', 'event-driven-sagas', 'conways-law', 'data-architecture', 'sd:ecommerce-orders']
});
