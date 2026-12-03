(function () {
  // Central-team queue vs domain ownership. Pooled single-queue approximation (M/M/1 with rate E*c).
  const CONS = 4; // consumers per data product (estimate)
  function q(v) {
    const lam = v.domains * v.req, mu = v.eng * v.rate, rho = lam / mu;
    return { lam, mu, rho, waitDays: rho < 1 ? (rho / (mu * (1 - rho))) * 30 : Infinity, growth: lam - mu };
  }
  const n0 = (x) => Math.round(x).toLocaleString('en-US');

  SD.register({
    slug: 'data-mesh',
    domain: 4,
    title: 'Data Mesh & Data Contracts',
    examples: 'Zhamak Dehghani, Netflix, PayPal',
    tagline: 'Move ownership of analytical data from one central team to <b>the teams that produce it</b>. Each team publishes <b>data products</b> with a written, tested <b>data contract</b>, on a shared self-serve platform, under rules that are agreed centrally and <b>enforced by code</b>.',
    tldr: {
      problem: 'Companies copy data out of their applications to build reports, dashboards and machine-learning models. Usually one <b>central data team</b> does all of that copying. It sits between every team that produces data and every person who uses it. It does not know the business meaning of the data it moves. It learns that a table changed when a dashboard breaks. And its list of waiting requests grows with every new business area.',
      idea: 'Zhamak Dehghani\'s <b>data mesh</b> (2019): treat data for analysis the way microservices treat APIs. The <b>domain team</b> (the team responsible for one business area, such as orders) creates the data, so it also owns it and offers it to others as a <b>data product</b>. A shared <b>platform</b> gives every team ready-made tools, so this is cheap. <b>Federated governance</b> means a few company-wide rules, agreed by the teams together, so that data from different teams can be combined. A <b>data contract</b> is the product\'s API: a file that states the columns (the schema), their meaning, the quality rules and the service levels, and that a machine checks automatically.',
      insight: 'Data mesh is an <b>operating model</b> (a way of dividing responsibility between teams), not a tool you install. It only pays off when there are many domains. It fails without two things teams tend to skip: a real <b>platform</b> and <b>contracts that are enforced by a machine</b>. A central team with good contracts beats a mesh without them.',
      numbers: [
        { v: '4 principles', l: 'domain ownership, data as a product, self-serve platform, federated computational governance (Dehghani, 2020)' },
        { v: '2019', l: 'first article, May 2019; principles article Dec 2020; O\'Reilly book 2022' },
        { v: 'ODCS v3', l: 'Open Data Contract Standard (ODCS): a YAML contract format at the Linux Foundation, forked from PayPal\'s template' }
      ]
    },

    intro: {
      what: 'A company has two kinds of data. <b>Operational data</b> is what an application reads and writes to do its job: the orders table behind the shop. <b>Analytical data</b> is a copy of those facts, kept over time and reshaped for reports, dashboards and machine learning. This page is about the second kind.<br><br>The usual setup is one <b>central data team</b>. It writes <b>pipelines</b> (programs that copy and reshape data on a schedule) from every application into one big store, called a data lake or data warehouse. Everyone who needs data asks that team.<br><br>A <b>domain</b> is one business area, such as orders, payments or shipping, with the team that builds its software. A <b>data mesh</b> changes who owns analytical data: not the central team, but <b>each domain team for its own data</b>. The team publishes its data as a <b>data product</b>: a dataset with an owner, a description and guarantees, which others can find and use without asking anyone.<br><br>A <b>data contract</b> is the written promise that comes with a data product. It lists the columns and their types (the <b>schema</b>), what each column means, how fresh and how complete the data is, and who to contact. It is a file that a machine reads, so the promise can be <b>tested automatically</b>: on every code change and on the live data.<br><br>Two more parts make this workable. A <b>self-serve platform</b> gives every domain team the same ready-made storage, pipelines and monitoring, so teams do not each build their own. <b>Federated governance</b> is a small set of company-wide rules, for example one shared format for the customer id, agreed by the teams together and checked by the platform.<br><br>Why this matters: the team that creates the data is the only one that knows what it means and when it will change. Putting ownership there removes the central queue and catches breaking changes before they reach users. The price is extra work for every domain team, so it only pays off when there are many domains.',
      analogy: {
        icon: '🥫',
        title: 'Food with a label, sold through one supermarket',
        text: 'Each producer makes its own food and prints a label: ingredients, weight, best-before date. The supermarket provides shelves, barcodes and checkouts for everyone, and food law is the same for all producers. Shoppers trust the label without visiting the factory. Producers are the domain teams, the label is the data contract, the supermarket is the platform and food law is governance. Unlike a label, a data contract is <b>tested by a machine</b> on every delivery.'
      },
      problem: 'On Tuesday the Orders team renames a column in its database from <code>total</code> to <code>amount</code>. For the orders application this is a harmless clean-up.<br><br>A pipeline owned by the central data team copies that table every night and still looks for <code>total</code>. On Wednesday the finance dashboard shows <b>zero revenue</b>.<br><br>The central data team spends two days finding out why. It did not write the orders service, and nobody told it about the rename. Meanwhile forty other requests wait in its queue.<br><br>Three things went wrong, and none was a coding mistake. The team that changed the data did not know anyone depended on it. The team that moved the data did not understand it. And nothing checked the change before it shipped. The question this page answers is: <b>who should own analytical data, and how do the people who use it know they can rely on it?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One central team, one big lake',
          text: 'Every application\'s data is copied into one lake or warehouse. A central data team builds all the pipelines and serves all the reports. There is one place, one set of tools and one team to ask. <b>This works until</b> the number of domains grows past what that one team can keep up with and understand.',
          scene: {
            nodes: [
              { id: 'o', label: 'Orders team', sub: 'app database', kind: 'team', at: [70, 0] },
              { id: 'p', label: 'Payments team', sub: 'app database', kind: 'team', at: [350, 0] },
              { id: 'c', label: 'Central data team', sub: 'all pipelines', kind: 'team', at: [210, 110] },
              { id: 'u', label: 'Analysts', sub: 'reports · models', kind: 'client', at: [210, 220] }
            ],
            edges: [{ from: 'o', to: 'c' }, { from: 'p', to: 'c' }, { from: 'c', to: 'u' }],
            flow: [['o>c', 'p>c'], 'c>u'],
            badges: { c: ['one lake', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'A bottleneck that does not know the data',
          text: 'As domains multiply, requests queue up at the central team. It moves data it does not understand, so quality problems are found late. The producing teams change their tables without warning, because none of the people using the data is <b>their</b> customer. <b>This is the problem:</b> the team that knows the data does not own it, and the team that owns it does not know it.',
          scene: {
            nodes: [
              { id: 'o', label: 'Orders team', sub: 'renamed a column', kind: 'team', at: [70, 0] },
              { id: 'p', label: 'Payments team', sub: 'app database', kind: 'team', at: [350, 0] },
              { id: 'c', label: 'Central data team', sub: 'backlog: months', kind: 'team', at: [210, 110] },
              { id: 'u', label: 'Analysts', sub: 'dashboard shows 0', kind: 'client', at: [210, 220] }
            ],
            edges: [{ from: 'o', to: 'c' }, { from: 'p', to: 'c' }, { from: 'c', to: 'u' }],
            flow: ['o>c', 'c>u'],
            err: ['c', 'u'], warn: ['o'],
            badges: { c: ['overloaded', 'err'], u: ['broken', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Producers own data products with contracts',
          text: 'Each domain team publishes its data as a product with a <b>contract</b>, using a shared <b>platform</b>. A rename that breaks the contract now fails in the producer\'s own build, before anyone who uses the data notices. The central team builds the platform, not the pipelines. <b>This is the fix because</b> ownership sits with the people who know the data and can prevent the break. <b>Choose otherwise</b> with only a few domains: one data team plus contracts is cheaper.',
          scene: {
            nodes: [
              { id: 'o', label: 'Orders product', sub: 'owned by Orders', kind: 'compute', at: [70, 0] },
              { id: 'p', label: 'Payments product', sub: 'owned by Payments', kind: 'compute', at: [350, 0] },
              { id: 'c', label: 'Platform', sub: 'self-serve + checks', kind: 'compute', at: [210, 110] },
              { id: 'u', label: 'Analysts', sub: 'find · trust · use', kind: 'client', at: [210, 220] }
            ],
            edges: [{ from: 'o', to: 'c', dashed: true }, { from: 'p', to: 'c', dashed: true }, { from: 'o', to: 'u' }, { from: 'p', to: 'u' }],
            flow: ['o>c', ['o>u', 'p>u']],
            ok: ['o', 'p', 'u'],
            badges: { o: ['contract v1 ✓', 'ok'], c: ['no pipelines', 'info'] }
          }
        }
      ],
      usedBy: ['JPMorgan Chase', 'PayPal', 'Zalando', 'Intuit', 'GoCardless (data contracts)', 'dbt (model contracts)'],
      whenToUse: [
        '<b>Many domains</b> produce analytical data and a central team has become the bottleneck',
        'Domain teams have, or can get, <b>engineers able to own data</b>, and a platform team exists',
        'Consumers need <b>guarantees</b> (schema, freshness, quality) from data they did not create'
      ],
      whenNot: [
        'A small organisation with a few domains: one data team with a warehouse is faster and cheaper (see <a href="data-architecture.html">data architecture</a>)',
        'You have no platform: asking every team to build its own pipelines multiplies cost and creates silos',
        'You want a product to buy: data mesh is an operating model; the storage underneath can stay a <a href="../../system-design/systems/data-lake.html">lakehouse</a>'
      ],
      glossary: [
        { term: 'Operational data', def: 'The data an application reads and writes to do its job, such as the orders table behind a shop.' },
        { term: 'Analytical data', def: 'Historical, aggregated data used for reporting, analysis and machine learning. It is copied from operational data.' },
        { term: 'Domain / domain team', def: 'One business area, such as orders or payments, and the team that builds its software.' },
        { term: 'Producer / consumer', def: 'The producer is the team that publishes a dataset. A consumer is any person, report, model or other team that reads it.' },
        { term: 'Pipeline', def: 'A program that copies and reshapes data on a schedule or continuously.' },
        { term: 'Data lake / warehouse / lakehouse', def: 'A large central store for analytical data. A warehouse holds tables; a lake holds files; a lakehouse combines both.' },
        { term: 'Schema', def: 'The list of columns of a dataset, with their names and types.' },
        { term: 'Data product', def: 'A dataset served by its owning team with code, descriptions (metadata), documentation and guarantees, so others can use it without asking.' },
        { term: 'Output port', def: 'The place where a data product is read, such as a table, a view, a message topic or a set of files. It is kept stable and separate from the team\'s internal tables.' },
        { term: 'Data contract', def: 'A machine-readable agreement between a data producer and its consumers. It covers schema, meaning, quality rules, service levels and terms of use.' },
        { term: 'Service level / freshness', def: 'A measurable promise, for example "data is at most 1 hour old" (freshness). A target for it is called a service level objective (SLO).' },
        { term: 'Error budget', def: 'The amount of failure a service level allows. If 99% of checks must pass, 1% may fail in the month; that 1% is the budget.' },
        { term: 'Self-serve data platform', def: 'Shared tools that let a domain team build, deploy, document and monitor a data product without specialist help.' },
        { term: 'Catalog', def: 'The searchable list of all data products, with their owners, contracts and check results. It also records who reads what.' },
        { term: 'Subscription', def: 'A record that a consumer reads a given version of a product, and for what purpose. It tells the producer who is affected by a change.' },
        { term: 'Federated computational governance', def: 'Rules agreed by representatives of the domains and the platform ("federated") and enforced automatically by the platform ("computational").' },
        { term: 'Source-aligned vs consumer-aligned product', def: 'A product that mirrors facts from one operational system, versus one that is shaped for a specific use such as revenue reporting.' },
        { term: 'Breaking change', def: 'A change to a data product that can make an existing consumer fail or silently compute wrong results. Removing or renaming a column is the classic case.' },
        { term: 'CI gate', def: 'A check in continuous integration (CI), the automated build and test run on every code change. If the check fails, the change cannot ship.' },
        { term: 'Sunset date', def: 'The announced date on which an old version stops being served.' },
        { term: 'Hub and spoke', def: 'A middle model: a central platform and standards team (the hub) plus data engineers who work inside the domains (the spokes).' }
      ]
    },

    requirements: {
      functional: [
        '<b>Domain ownership</b>: the team that produces the data owns its analytical form, including its quality and being on call (being the team that is alerted when it breaks)',
        '<b>Data as a product</b>: discoverable, addressable, understandable, trustworthy, natively accessible, interoperable, valuable on its own, secure',
        '<b>Self-serve platform</b>: storage, pipelines, catalog, access and monitoring as "paved roads" (ready-made, supported ways of doing the common tasks)',
        '<b>Federated computational governance</b>: a few company-wide rules, agreed by the teams together and enforced by code on every product',
        '<b>Contract first</b>: every output port has a versioned, tested contract; no contract, no consumers',
        '<b>Explicit versioning</b>: breaking changes ship as a new version next to the old one, with a sunset date'
      ],
      nonFunctional: [
        'Time to publish a new data product: days, not months (<em>example target: under 1 week</em>)',
        'Contract compliance: 99% of scheduled checks pass per product per month (<em>example target</em>)',
        'Freshness service level per product, e.g. 95% of loads complete within 1 hour of the event',
        'Zero unannounced breaking changes; at least 90 days notice before a version is retired (<em>example policy</em>)',
        'Every product has a named owner, a description and classified columns: 100% catalog coverage',
        'Access granted by policy within minutes for standard purposes, not by ticket'
      ],
      outOfScope: [
        '<b>Mesh without a platform</b>: every domain builds its own stack',
        '<b>Renaming the lake</b>: the central team still owns everything, now called "data products"',
        '<b>Contract as a wiki page</b>: written once, never tested, drifts within weeks',
        '<b>Governance by committee</b>: a board approves each dataset by hand',
        '<b>Raw table dumps as products</b>: the application\'s internal tables exposed as they are, with no stable shape, owner or guarantees'
      ]
    },

    calculator: {
      intro: 'This models two things. First, the <b>queue at a central data team</b>: every domain sends it requests for new data, and each engineer can finish only so many per month. Second, the <b>damage from breaking changes</b>: every data product has consumers, and a change such as a renamed column can break each of them. <b>What to look for:</b> the waiting time stays small while the team has spare capacity, then explodes as it gets close to 100% busy. <b>Try this:</b> raise "Domains producing data" from 12 to 14 and watch the wait become "never clears". Then set "Breaking changes" to 0 and see the breakages disappear.',
      inputs: [
        { id: 'domains', label: 'Domains producing data', help: 'How many business areas (orders, payments, ...) produce data that others want. More domains mean more requests.', min: 2, max: 60, value: 12 },
        { id: 'req', label: 'New data requests per domain per month', help: 'How many requests for a new dataset or a change each domain causes every month.', min: 1, max: 20, value: 3 },
        { id: 'eng', label: 'Engineers in the central data team', help: 'How many people work through the central queue. More engineers shorten the wait.', min: 2, max: 60, value: 8 },
        { id: 'rate', label: 'Requests one engineer completes per month', help: 'How fast one engineer works. Higher shortens the wait.', min: 1, max: 12, value: 5 },
        { id: 'products', label: 'Data products (or shared datasets)', help: 'How many datasets are published for others to use.', min: 5, max: 500, value: 60, log: true },
        { id: 'breaks', label: 'Breaking changes per product per year', help: 'How often a product changes in a way that can break its consumers, such as a renamed or removed column.', min: 0, max: 12, value: 2 }
      ],
      outputs: [
        { label: 'How busy the central team is', help: 'Requests arriving divided by requests the team can finish. Above about 85% the queue grows fast. At 100% or more it never empties. Lower is better.', fmt: 'raw', f: (v) => Math.round(q(v).rho * 100) + '%' },
        { label: 'Average wait before a request is started', help: 'How long a new request sits in the central queue. Lower is better. "Never clears" means more work arrives than the team can finish.', fmt: 'raw', f: (v) => { const x = q(v); return x.rho >= 1 ? 'never clears: backlog +' + n0(x.growth) + ' / month' : x.waitDays < 1 ? '< 1 day' : n0(x.waitDays) + ' days'; } },
        { label: 'Engineers needed if the domains do the same work themselves', help: 'The work does not vanish in a data mesh. This is the same workload, spread over the domain teams.', fmt: 'raw', f: (v) => (v.domains * v.req / v.rate).toFixed(1) + ' engineers' },
        { label: 'Producer-to-consumer links to protect', help: 'Each product is assumed to have 4 consumers. Every link is a place where a change can break something.', fmt: 'raw', f: (v) => n0(v.products * CONS) },
        { label: 'Consumer breakages per year with no contracts', help: 'How many times a consumer breaks in a year if every breaking change reaches every consumer unannounced. Lower is better.', fmt: 'raw', f: (v) => n0(v.products * v.breaks * CONS) },
        { label: 'The same year with enforced, versioned contracts', help: 'Each breaking change becomes a new version that consumers move to on a schedule. The work remains, the surprises do not.', fmt: 'raw', f: (v) => n0(v.products * v.breaks) + ' planned migrations, 0 surprises' }
      ],
      note: '<b>How the numbers are worked out.</b> Requests arriving per month = domains × requests per domain. Capacity per month = engineers × requests per engineer. "How busy" is the first divided by the second, written ρ (rho). The wait uses a standard queue formula that treats the team as one fast server: wait = ρ ÷ (capacity × (1 − ρ)). Real queues with priorities behave worse. Four consumers per product is an <em>estimate</em>. The last two rows assume that without a contract every breaking change reaches every consumer, and that with a contract it is caught in the producer\'s build. <b>What to notice:</b> the wait explodes as the team passes about 85% busy, which is why a central team that "almost keeps up" still feels slow. And the third row shows that <b>the work does not disappear in a mesh</b>; it moves to the people who know the data.'
    },

    api: [
      { m: 'YAML', p: 'orders.odcs.yaml (data contract)', d: 'A file in the Open Data Contract Standard (ODCS) format: identity and <b>version</b>, owner team, <b>schema</b> with types and meaning per column, <b>quality rules</b>, <b>service levels</b> (freshness, retention, availability), classification, support channel, terms of use.' },
      { m: 'DOC', p: 'Data product specification', d: 'One page per product: purpose and intended users, owner, input ports (sources), <b>output ports</b>, the contract for each port, lifecycle state, cost centre.' },
      { m: 'POLICY', p: 'Global governance policies (as code)', d: 'The short list every product must meet: shared identifiers (customer id format), tagging of personally identifiable information (PII), naming, retention, mandatory metadata. Evaluated by the platform at deploy time.' },
      { m: 'SLO', p: 'Data product service levels', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here: freshness, completeness, validity and availability targets with an error budget (the amount of failure the target allows), measured on the output port, visible in the catalog.' },
      { m: 'SQL', p: 'Output port: orders_dp.orders_v1 (table or view)', d: 'A stable, versioned read interface, separate from internal tables. Consumers get <code>SELECT</code> on the port only; internals can change freely.' },
      { m: 'ADR', p: 'ADR-052: Breaking changes ship as a new port version', d: 'What counts as breaking, the minimum deprecation notice, who must approve, and how consumers are found and notified.' }
    ],
    dataModel: [
      { name: 'data_product', store: 'Catalog (platform)', fields: [['id', 'text', 'pk'], ['domain', 'text', 'idx'], ['owner_team', 'text'], ['kind', 'source-aligned|aggregate|consumer-aligned'], ['status', 'draft|active|deprecated|retired'], ['description', 'text']], note: 'The registry consumers search. A product without an owner or description cannot be set to <code>active</code>.' },
      { name: 'data_contract', store: 'Git (source of truth) + catalog', fields: [['product_id', 'text', 'pk'], ['version', 'semver', 'pk'], ['port', 'text'], ['schema', 'jsonb'], ['quality_rules', 'jsonb'], ['sla', 'jsonb'], ['sunset_at', 'date']], note: 'Immutable per version. Major version = breaking change = a new output port published next to the old one.' },
      { name: 'contract_check', store: 'Platform monitoring', fields: [['product_id', 'text', 'pk'], ['version', 'semver', 'pk'], ['run_at', 'timestamptz', 'pk'], ['rule', 'text', 'pk'], ['passed', 'boolean', 'idx'], ['observed', 'text']], note: 'One row per rule per run. Feeds the compliance target and the "trust" badge consumers see.' },
      { name: 'subscription', store: 'Catalog (platform)', fields: [['product_id', 'text', 'pk'], ['consumer', 'text', 'pk'], ['version', 'semver'], ['purpose', 'text'], ['granted_at', 'timestamptz']], note: 'Who reads which version and why. This is how a producer finds everyone affected by a planned change.' }
    ],

    architecture: {
      title: 'Domain-owned data products on a shared platform',
      nodes: [
        { id: 'opso', label: 'Orders service', sub: 'operational DB', kind: 'service', wide: [90, 40], tall: [105, 0], tip: 'The operational system with its own database (DB). Its schema is private and may change any day.' },
        { id: 'opsp', label: 'Payments service', sub: 'operational DB', kind: 'service', wide: [90, 200], tall: [315, 0], tip: 'Another domain\'s operational system, owned by the Payments team.' },
        { id: 'dpo', label: 'Orders product', sub: 'owner: Orders team', kind: 'compute', wide: [290, 40], tall: [105, 105], tip: 'Source-aligned data product: code, data, metadata and infrastructure deployed as one unit. Exposes a versioned output port with a contract.' },
        { id: 'dpp', label: 'Payments product', sub: 'owner: Payments team', kind: 'compute', wide: [290, 200], tall: [315, 105], tip: 'Source-aligned product for payment facts. Same platform, same global rules, different owner.' },
        { id: 'rev', label: 'Revenue product', sub: 'consumer-aligned', kind: 'compute', wide: [500, 120], tall: [210, 210], tip: 'Joins orders and payments into the shape finance needs. It consumes two contracts and publishes its own.' },
        { id: 'bi', label: 'Analysts / BI', sub: 'dashboards', kind: 'client', wide: [710, 40], tall: [105, 315], tip: 'Analysts and business intelligence (BI) tools, which draw reports and dashboards. They read output ports directly and rely on the contract, not on knowing the producer.' },
        { id: 'ml', label: 'ML / AI agents', sub: 'features · retrieval', kind: 'ml', wide: [710, 200], tall: [315, 315], tip: 'Models and agents need the same guarantees a dashboard does, plus clear classification of sensitive columns.' },
        { id: 'catalog', label: 'Catalog', sub: 'discover · subscribe', kind: 'store', wide: [900, 120], tall: [350, 210], tip: 'The marketplace: search products, read contracts and compliance history, request access. Records who consumes what.' },
        { id: 'checks', label: 'Contract checks', sub: 'CI gate + monitors', kind: 'policy', wide: [290, 340], tall: [70, 420], tip: 'Compares each change with the published contract in the producer\'s continuous integration (CI) run, and tests the live data against the contract on a schedule.' },
        { id: 'platform', label: 'Self-serve platform', sub: 'storage · pipelines · IAM', kind: 'compute', wide: [500, 340], tall: [210, 420], tip: 'Paved roads built by the platform team: templates, storage, scheduling of pipelines, access control through identity and access management (IAM), lineage (where each dataset came from) and monitoring.' },
        { id: 'gov', label: 'Federated governance', sub: 'global rules as code', kind: 'policy', wide: [710, 340], tall: [350, 420], tip: 'Domain and platform representatives agree a small set of global rules; the platform enforces them on every product.' }
      ],
      edges: [
        { from: 'opso', to: 'dpo' },
        { from: 'opsp', to: 'dpp' },
        { from: 'dpo', to: 'rev' },
        { from: 'dpp', to: 'rev' },
        { from: 'rev', to: 'bi' },
        { from: 'rev', to: 'ml' },
        { from: 'bi', to: 'catalog', dashed: true },
        { from: 'ml', to: 'catalog', dashed: true },
        { from: 'platform', to: 'rev', dashed: true, bidi: true },
        { from: 'platform', to: 'checks' },
        { from: 'gov', to: 'platform' }
      ]
    },

    scenarios: [
      {
        id: 'publish', title: 'A team publishes its data for others', tone: 'ok',
        steps: [
          { text: 'The Orders team wants other teams to be able to use its order data. It starts from a <b>platform template</b>: storage, a pipeline, an empty contract file and monitoring are already set up.', flow: ['platform>dpo'], nodes: ['dpo', 'platform'], badges: { platform: 'template', dpo: 'draft' } },
          { text: 'It designs the <b>output port</b>, the table that others will read. It is shaped for readers, not copied from the application\'s tables: stable column names, business identifiers, one row per order. The internal tables stay private, so the team can change them freely.', status: 'correct', flow: ['opso>dpo'], ok: ['dpo'], badges: { dpo: 'orders_v1' } },
          { text: 'It writes the <b>contract</b>: column types and meaning, quality rules, how fresh the data is, the owner and where to ask for help. The file lives in the team\'s code repository, next to the code.', status: 'correct', flow: ['platform>checks'], nodes: ['dpo'], badges: { checks: 'contract v1.0.0' } },
          { text: 'On deploy the platform runs the <b>company-wide rules</b>: an owner is set, columns with personally identifiable information (PII) such as email addresses are tagged, and the shared customer id format is used. All pass.', status: 'correct', flow: ['gov>platform', 'platform>checks'], ok: ['gov', 'checks'], badges: { checks: ['policies ✓', 'ok'] } },
          { text: 'The product appears in the <b>catalog</b> as active, with its contract and a live record of passed and failed checks. Nobody from a central team wrote a pipeline.', status: 'correct', flow: ['bi>catalog'], ok: ['catalog', 'dpo'], badges: { catalog: ['orders: active', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the right way to publish:</b> a stable output port, a contract in the repository, and automatic rule checks. <b>The wrong way</b> is to expose the application\'s own tables as "the product". Then every internal clean-up breaks someone.', status: 'choose', nodes: ['dpo', 'checks'], ok: ['dpo'], badges: { dpo: ['port + contract', 'ok'] } }
        ]
      },
      {
        id: 'consume', title: 'An analyst finds data and decides to trust it', tone: 'info',
        steps: [
          { text: 'A finance analyst searches the catalog for revenue data. She finds the <b>Revenue product</b>, which is built from the orders and payments products.', flow: ['bi>catalog'], badges: { catalog: 'search: revenue' } },
          { text: 'She reads the contract. It says what <code>net_amount</code> means, that the data is at most 1 hour old, and that 99.6% of the checks passed last month. She does not need to message the teams that produce it.', status: 'correct', nodes: ['catalog', 'rev'], ok: ['rev'], badges: { rev: ['99.6% compliant', 'ok'] } },
          { text: 'She requests access for the purpose "monthly reporting". A rule grants read access on the output port automatically, with no ticket and no waiting. Her <b>subscription</b> is recorded.', status: 'correct', flow: ['gov>platform', 'platform>rev'], ok: ['platform'], badges: { platform: ['granted by policy', 'ok'] } },
          { text: 'Her dashboard reads the port. From now on she is a <b>known consumer</b>: the Revenue team sees her on the list when it plans a change.', status: 'correct', flow: ['dpo>rev', 'rev>bi'], ok: ['bi'], tone: 'ok' },
          { text: '<b>This is what "data as a product" buys:</b> a stranger can find the data, judge it and use it without a meeting. <b>It only works if</b> the catalog entry is complete (owner, description, contract) and the check results are real. A catalog full of unowned tables is no better than a shared folder.', status: 'choose', nodes: ['catalog'], ok: ['catalog'], badges: { catalog: ['find · trust · use', 'ok'] } }
        ]
      },
      {
        id: 'break', title: 'A renamed column: with and without a contract', tone: 'err',
        steps: [
          { text: 'A developer in the Orders team renames the column <code>total</code> to <code>amount</code> in the data product and opens a pull request (PR), which is a proposed code change waiting for review.', nodes: ['dpo'], warn: ['dpo'], badges: { dpo: 'total → amount' } },
          { text: '<b>Without a contract</b> the change ships. That night the Revenue product cannot find <code>total</code> and fails. In the morning finance sees zeros.', status: 'wrong', flow: ['dpo>rev', 'rev>bi'], err: ['rev', 'bi'], badges: { bi: ['revenue = 0', 'err'] }, tone: 'err' },
          { text: '<b>With a contract</b>, a check runs in continuous integration (CI), the automated build for every change. This <b>CI gate</b> compares the change with contract version 1. A removed column is a <b>breaking change</b>, so the build fails. It also lists the consumers who are subscribed.', status: 'fix', flow: ['platform>checks'], err: ['checks'], badges: { checks: ['breaking: blocked', 'err'] }, tone: 'warn' },
          { text: 'The team publishes <b>orders_v2</b> next to version 1. The catalog shows a <b>sunset date</b> for version 1: the day it will be switched off, 90 days away. Subscribers are told automatically.', status: 'fix', flow: ['opso>dpo'], ok: ['dpo', 'catalog'], badges: { dpo: 'v1 + v2', catalog: ['v1 sunset: 90 d', 'warn'] } },
          { text: 'The Revenue team moves to version 2 when it suits them. When nobody is subscribed to version 1 any more, it is switched off. <b>Nobody was surprised.</b>', status: 'correct', flow: ['dpo>rev', 'rev>bi'], ok: ['rev', 'bi'], tone: 'ok' },
          { text: '<b>Choose "new version next to the old one"</b> whenever a product has more than one consumer. <b>Changing in place</b> is only acceptable for a product nobody uses yet. The cost of the safe way: two versions to run until the old one is retired.', status: 'choose', nodes: ['dpo', 'checks'], badges: { checks: ['gate + v2', 'ok'] } }
        ]
      },
      {
        id: 'fresh', title: 'The data arrives late: a promise is missed', tone: 'warn',
        steps: [
          { text: 'A new release of the Payments service stops the stream of changes that feeds its data product. The Payments product receives no new rows.', status: 'problem', flow: ['opsp>dpp'], err: ['opsp'], warn: ['dpp'], badges: { dpp: ['no new data', 'warn'] } },
          { text: 'A scheduled <b>contract check</b> measures how old the newest data on the output port is: 3 hours. The contract promises 1 hour. The check fails. Without this check, nobody would know until a person noticed old numbers.', status: 'problem', flow: ['platform>checks'], err: ['checks'], badges: { checks: ['freshness 3 h > 1 h', 'err'] }, tone: 'err' },
          { text: 'The alert goes to the <b>Payments team</b>, the owner, which can fix the cause. It does not go to a central data team that would have to guess. The catalog marks the product as degraded.', status: 'correct', nodes: ['dpp', 'catalog'], warn: ['dpp', 'catalog'], badges: { catalog: ['payments: degraded', 'warn'] }, tone: 'warn' },
          { text: 'The Revenue product sees that its input is old. It marks its own output as <b>stale</b> (out of date) and does not publish wrong totals. Dashboards show a banner with the time of the last good data.', status: 'correct', flow: ['dpp>rev', 'rev>bi'], warn: ['rev', 'bi'], badges: { bi: ['data as of 09:00', 'warn'] } },
          { text: 'Payments repairs the stream, the missing rows load, and the checks turn green. The miss is counted against the product\'s monthly <b>error budget</b>: the amount of failure its service level allows.', status: 'fix', flow: ['opsp>dpp', 'dpp>rev'], ok: ['dpp', 'rev', 'checks'], tone: 'ok' },
          { text: '<b>What was right here:</b> the check ran on live data, the alert reached the owner, and consumers saw "old data" and not wrong data. <b>A check in CI alone is not enough</b>: it catches schema changes, but lateness and bad values only show up while the product runs. Use both.', status: 'choose', nodes: ['checks', 'dpp'], ok: ['checks'], badges: { checks: ['CI + live checks', 'ok'] } }
        ]
      },
      {
        id: 'scale', title: 'Two hundred products: keeping them joinable', tone: 'warn',
        steps: [
          { text: 'Thirty domains now publish two hundred products. Three of them identify a "customer" with different ids, so their data cannot be joined.', status: 'problem', flow: [['dpo>rev', 'dpp>rev']], err: ['rev'], badges: { rev: ['3 customer ids', 'err'] }, tone: 'err' },
          { text: 'This is the main risk of spreading ownership: <b>silos</b> (isolated sets of data) <b>with new names</b>. The obvious cure, a central board that reviews every product by hand, would bring back the queue you wanted to remove.', status: 'wrong', nodes: ['gov'], warn: ['gov'], badges: { gov: ['review queue?', 'warn'] }, tone: 'warn' },
          { text: 'The better cure: the <b>governance group</b> (the domain owners plus the platform team) agrees on one company-wide rule. Every reference to a customer uses the shared <code>customer_id</code> type.', status: 'fix', nodes: ['gov'], ok: ['gov'], badges: { gov: 'rule: shared customer_id' } },
          { text: 'The platform turns the rule into a <b>check that runs on every deploy</b>, on every contract. New products follow the rule from the start. Existing ones get a deadline and a report of what to change.', status: 'fix', flow: ['gov>platform', 'platform>checks'], ok: ['platform', 'checks'], badges: { checks: ['200 contracts scanned', 'ok'] } },
          { text: '<b>People decide the rules together; a machine enforces them.</b> That is the meaning of "federated computational governance". <b>Choose it</b> once a rule can be written as an automatic check. Keep human review only for new rules and for sensitive data.', status: 'choose', flow: [['dpo>rev', 'dpp>rev'], ['rev>bi', 'rev>ml']], ok: ['rev'], tone: 'ok' }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Two separate questions. <b>Who owns the data?</b> And <b>how do consumers know it is reliable?</b> The second has the same answer at every size. The first depends on how many domains you have.', status: 'choose', nodes: ['dpo', 'checks'], badges: { checks: ['2 questions', 'info'] } },
          { text: '<b>Always: enforced data contracts.</b> A CI gate blocks breaking changes, scheduled checks test the live data, and a breaking change ships as a new version next to the old one. This is right for a central team and for a mesh alike.', status: 'correct', flow: ['platform>checks'], ok: ['checks'], badges: { checks: ['at every size', 'ok'] }, tone: 'ok' },
          { text: '<b>A few domains, and the central team keeps up:</b> keep the central data team and one warehouse. It is the cheapest and most consistent setup. Add contracts and stop there.', status: 'correct', nodes: ['rev', 'bi'], ok: ['rev'], badges: { rev: ['central is fine', 'ok'] }, tone: 'ok' },
          { text: '<b>The central queue is growing, but domains have no data engineers yet:</b> choose <b>hub and spoke</b>. A central platform and standards team, plus data engineers placed in the busiest domains.', status: 'correct', nodes: ['platform', 'dpo', 'dpp'], ok: ['platform'], badges: { platform: ['hub', 'info'], dpo: ['spoke', 'info'] } },
          { text: '<b>Many domains, a platform team exists, and domains can own data:</b> choose the <b>mesh</b>. Domain-owned products, a self-serve platform, and company-wide rules enforced by code.', status: 'correct', flow: [['opso>dpo', 'opsp>dpp'], ['dpo>rev', 'dpp>rev']], ok: ['dpo', 'dpp', 'platform', 'gov'], badges: { gov: ['rules as code', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> a mesh without a platform (every team builds its own data tools), a mesh without shared rules (data that cannot be joined), or a contract that is only a wiki page (nobody tests it, so it is soon wrong).', status: 'wrong', nodes: ['platform', 'gov', 'checks'], err: ['platform', 'gov', 'checks'], badges: { platform: ['must exist', 'err'], checks: ['must be tested', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are deciding how a company organises its data for reports and models: who owns it, what tools the teams get, and how changes are kept safe. Pick one option in each row, then read the diagram, the six meters and the verdict below them. On every meter a <b>longer, green bar is better</b> and a short, red bar is worse. The meter values are <em>illustrative</em> judgements, not measurements.',
      meterHelp: {
        'Time to a new dataset': 'How long someone waits from asking for new data until it can be used. A longer bar means a shorter wait, which is better.',
        'Trust in the data': 'Can a consumer rely on the columns, the meaning and the freshness without asking the producer? A longer bar is better.',
        'Central bottleneck': 'How much everything waits on one team. A longer bar means <b>less</b> waiting, which is better.',
        'Interoperability': 'Can data from different teams be combined (joined) directly, because they use the same ids and names? A longer bar is better.',
        'Cost & duplication': 'How much storage, tooling and effort is built more than once. A longer bar means <b>less</b> duplication and lower cost, which is better.',
        'Load on domain teams': 'How much extra data work lands on the teams that build the applications. A longer bar means a <b>lighter</b> load, which is better.'
      },
      controls: [
        { id: 'own', label: 'Who owns the data for reports and models', hint: 'The central question of a data mesh: one specialist team, or the teams that create the data.', type: 'seg', value: 'mesh', options: [
          { v: 'central', l: 'Central data team', hint: 'One team builds every pipeline. Consistent and cheap. It becomes a queue as the number of domains grows, and it does not know the meaning of the data.' },
          { v: 'hub', l: 'Hub and spoke', hint: 'A central platform and standards team, plus data engineers placed in the domains. A practical middle step. Ownership is shared, so it can be unclear.' },
          { v: 'mesh', l: 'Domain teams (mesh)', hint: 'Each team that creates data publishes it as a product. No central queue, and the owner knows the data. Every team takes on extra work.' }] },
        { id: 'plat', label: 'Tools the teams build on', hint: 'Whether storage, pipelines and monitoring are provided once for everybody.', type: 'seg', value: 'shared', options: [
          { v: 'none', l: 'Each team builds its own', hint: 'No shared tooling. Every team picks and runs its own storage and pipelines. Costly, slow and different everywhere.' },
          { v: 'shared', l: 'Shared self-serve platform', hint: 'One platform team provides ready-made templates, storage, access and monitoring. Teams publish without specialist help. Needs a funded platform team.' }] },
        { id: 'contract', label: 'Data contracts', hint: 'How the promise about columns, meaning and freshness is kept.', type: 'seg', value: 'enforced', options: [
          { v: 'none', l: 'None', hint: 'No stated promise. Any internal change can break consumers, and they find out when something fails.' },
          { v: 'doc', l: 'Written down only', hint: 'A document describes the data. It helps people understand it, but nothing stops a breaking change, and the document goes out of date.' },
          { v: 'enforced', l: 'Checked automatically', hint: 'A check in continuous integration (CI) blocks breaking changes before they ship, and scheduled checks test the live data. Some extra work for the producer.' }] },
        { id: 'gov', label: 'Company-wide rules (governance)', hint: 'How shared rules, such as one customer id format, are decided and checked.', type: 'seg', value: 'fed', options: [
          { v: 'none', l: 'None', hint: 'Every team names and identifies things its own way. Fast at first. Later the data cannot be combined.' },
          { v: 'board', l: 'Central review board', hint: 'A committee approves each dataset by hand. Consistent, but publishing waits for the committee.' },
          { v: 'fed', l: 'Agreed together, checked by code', hint: 'Federated governance: representatives of the teams agree a few rules, and the platform checks them on every deploy. Fast and consistent. Needs platform work.' }] },
        { id: 'domains', label: 'Domains producing data', hint: 'How many business areas publish data. A central team copes with a few; a mesh needs many to be worth its cost.', type: 'range', min: 2, max: 40, step: 1, value: 12 }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const O = s.own, shared = s.plat === 'shared', K = s.contract, G = s.gov, D = s.domains;
        const mesh = O === 'mesh', central = O === 'central';
        const time = (central ? 0.8 - 0.02 * D : O === 'hub' ? 0.75 - 0.011 * D : shared ? 0.82 : 0.42) - (G === 'board' ? 0.15 : 0) - (!mesh && !shared ? 0.08 : 0);
        const trust = (central ? 0.5 : O === 'hub' ? 0.58 : 0.66) + { none: -0.22, doc: 0, enforced: 0.26 }[K] + (G === 'none' ? -0.05 : 0);
        const bott = (central ? 0.92 - 0.022 * D : O === 'hub' ? 0.85 - 0.012 * D : 0.9) - (G === 'board' ? 0.2 : 0);
        const inter = (central ? 0.82 : O === 'hub' ? 0.72 : 0.5) + { none: mesh ? -0.32 : -0.12, board: 0.08, fed: mesh ? 0.3 : 0.1 }[G] + (K === 'enforced' ? 0.05 : 0);
        const cost = (central ? 0.8 : O === 'hub' ? 0.7 : 0.62) - (shared ? 0 : mesh ? 0.38 : 0.12) - (mesh && D < 5 ? 0.15 : 0);
        const load = (central ? 0.9 : O === 'hub' ? 0.7 : shared ? 0.52 : 0.15) - (K === 'enforced' ? 0.05 : 0);
        const metrics = [
          { k: 'Time to a new dataset', v: time >= 0.7 ? 'days' : time >= 0.45 ? 'weeks' : 'months', s: clamp(time) },
          { k: 'Trust in the data', v: trust >= 0.75 ? 'guarantees tested on every run' : trust >= 0.5 ? 'depends on who you ask' : 'breaks without warning', s: clamp(trust) },
          { k: 'Central bottleneck', v: bott >= 0.75 ? 'none' : bott >= 0.5 ? 'noticeable queue' : 'everything waits on one team', s: clamp(bott) },
          { k: 'Interoperability', v: inter >= 0.75 ? 'products join cleanly' : inter >= 0.5 ? 'joins need mapping work' : 'silos: same word, different meaning', s: clamp(inter) },
          { k: 'Cost & duplication', v: cost >= 0.7 ? 'one stack, shared' : cost >= 0.45 ? 'some duplication' : 'a stack per domain', s: clamp(cost) },
          { k: 'Load on domain teams', v: load >= 0.75 ? 'light: they only produce' : load >= 0.45 ? 'real, but paved' : 'heavy: every team runs data infrastructure', s: clamp(load), hint: 'shorter bar = heavier' }
        ];
        const notes = [];
        if (central) notes.push('A central team is the right model while it keeps up. It gets busier with every domain; once it is more than roughly 85% busy the queue grows fast (see <b>Model it</b>).');
        if (O === 'hub') notes.push('Hub and spoke: a central platform and standards group, with data engineers embedded in or assigned to domains. A common, practical step toward a mesh.');
        if (mesh && !shared) notes.push('Domain ownership without a self-serve platform asks every team to become a data-infrastructure team. This is the most reported way data mesh fails.');
        if (mesh && shared) notes.push('The platform team\'s customers are the domain teams. Measure it by how fast a team can publish a product without help.');
        if (K === 'none') notes.push('With no contract, the producer\'s internal schema <b>is</b> the interface. Any refactor is a breaking change somebody finds in production.');
        if (K === 'doc') notes.push('A documented but untested contract drifts. It helps people understand data; it does not stop a breaking deploy.');
        if (K === 'enforced') notes.push('Enforcement has two halves: a <b>CI gate</b> (a check in the automated build) that compares the change with the contract, and <b>scheduled checks</b> on the live data for quality and freshness.');
        if (G === 'board') notes.push('A manual review board gives consistency and brings back the queue. Keep people for deciding rules, and automate the checking.');
        if (G === 'none' && mesh) notes.push('No shared identifiers, no classification, no naming rules: products cannot be combined. Decentralised ownership needs centralised agreement on a few things.');
        let verdict;
        if (mesh && !shared) verdict = '❌ <b>Bad at any size: a mesh without a platform.</b> Every domain has to build its own storage, pipelines and access control, so cost rises and publishing takes months. <b>To fix it:</b> choose the shared self-serve platform first.';
        else if (mesh && G === 'none') verdict = '❌ <b>Bad: isolated data with new names.</b> Each domain owns its data, but with no shared rules the products use different ids and names and cannot be joined. <b>To fix it:</b> choose rules that are agreed together and checked by code.';
        else if (mesh && D < 5) verdict = '⚠ <b>Bad fit: too small for a mesh.</b> With ' + D + ' domains, the extra work per team is not paid back. <b>To fix it:</b> choose a central data team and keep the automatically checked contracts.';
        else if (K === 'none') verdict = '⚠ <b>Bad for anyone who relies on the data.</b> Whoever owns it, with no contract the consumers learn about a change when something breaks. <b>To fix it:</b> set data contracts to "Checked automatically".';
        else if (central && D >= 15) verdict = '⚠ <b>Bad for ' + D + ' domains: the central team is the bottleneck.</b> Every request waits in one queue. <b>To fix it:</b> move ownership toward the teams that produce the data (hub and spoke, then mesh), starting with the busiest domains.';
        else if (mesh && G === 'board') verdict = '⚠ <b>Half right.</b> Teams build on their own, but every dataset waits for a committee, so the review board is the new queue. <b>To fix it:</b> turn the board\'s rules into automatic checks (agreed together, checked by code).';
        else if (mesh && K === 'enforced' && G === 'fed') verdict = '✅ <b>Good for a company with many domains.</b> This is the intended data mesh: domains own their products, a platform makes that cheap, contracts are tested, and shared rules are code. The cost: real data work in every domain team.';
        else if (central && K === 'enforced') verdict = '✅ <b>Good for a small or medium company.</b> A central team with automatically checked contracts is a sound design at this size. <b>Change it when</b> the queue at the central team starts to grow.';
        else if (O === 'hub') verdict = '👍 <b>Good as a middle step.</b> Central platform and standards, with engineers on the domain side. ' + (K === 'enforced' ? 'With checked contracts it scales a long way.' : '<b>To improve it:</b> set data contracts to "Checked automatically".');
        else verdict = '👍 <b>Works, with weak spots.</b> Find the shortest bar above: that is where consumers will complain first. ' + (K !== 'enforced' ? '<b>To improve it:</b> set data contracts to "Checked automatically".' : '<b>To improve it:</b> automate the company-wide rules.');
        const hide = [];
        if (!shared) hide.push('platform');
        if (K === 'none') hide.push('checks');
        if (G === 'none') hide.push('gov');
        const who = central ? 'owner: data team' : O === 'hub' ? 'owner: shared' : null;
        const labels = {
          dpo: { label: central ? 'Orders pipeline' : 'Orders product', sub: who || 'owner: Orders team' },
          dpp: { label: central ? 'Payments pipeline' : 'Payments product', sub: who || 'owner: Payments team' },
          rev: { label: central ? 'Warehouse marts' : 'Revenue product', sub: central ? 'central data team' : 'consumer-aligned' },
          checks: { label: 'Contract checks', sub: K === 'doc' ? 'wiki page, not tested' : 'CI gate + monitors' },
          gov: { label: G === 'board' ? 'Review board' : 'Federated governance', sub: G === 'board' ? 'manual approval' : 'global rules as code' }
        };
        const badges = {};
        if (central && D >= 15) badges.rev = ['backlog', 'err'];
        if (K === 'none') badges.bi = ['breaks silently', 'err'];
        if (K === 'enforced') badges.checks = ['blocks breaking changes', 'ok'];
        if (mesh && !shared) badges.dpo = ['own stack', 'err'];
        if (G === 'board') badges.gov = ['queue', 'warn'];
        const flow = [['opso>dpo', 'opsp>dpp'], ['dpo>rev', 'dpp>rev'], ['rev>bi', 'rev>ml']];
        if (shared && K !== 'none') flow.push('platform>checks');
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: (mesh && !shared ? ['dpo', 'dpp'] : []).concat(K === 'none' ? ['bi'] : []),
          warn: (G === 'board' ? ['gov'] : []).concat(K === 'doc' ? ['checks'] : []),
          ok: K === 'enforced' ? ['checks'] : [],
          hot: central ? ['rev'] : []
        };
      }
    },

    widget: {
      title: 'Contract diff: is this change breaking, and for whom?',
      caption: 'On the left is the contract of the <b>orders</b> data product: five columns and a promise that data is at most 1 hour old. On the right are three consumers and the columns each one reads. The top buttons are changes the Orders team might make. The widget compares the new shape with contract version 1 and labels every change <b>breaking</b> (a reader can fail or get wrong results) or <b>compatible</b> (nobody has to act). <b>Try this order:</b> (1) Press <b>Add column "channel"</b>: compatible, nobody is affected. (2) Press <b>Rename total → amount</b> with <b>No contract</b> selected: two consumers break in production, which is the wrong outcome. (3) Switch to <b>Check in the build</b>: the change is blocked, so nothing breaks, but it cannot ship either. (4) Switch to <b>Check + publish version 2</b>: the old version stays, consumers move over on a schedule. That is the right way to ship a breaking change. The line under the picture says after each step whether the outcome is good or bad, and what to do.'
    },

    realWorld: {
      intro: 'The term is recent and has one clear author. Data contracts grew up separately, out of data-quality work, and are now the most widely adopted piece.',
      timeline: [
        { when: 'May 2019', who: 'Zhamak Dehghani (Thoughtworks)', title: 'From a monolithic data lake to a distributed data mesh', text: 'The first article. It argues that centralised, monolithic, domain-agnostic data platforms run by specialised teams do not scale with the organisation, and proposes domains as the first-class concern, platform thinking and <b>data as a product</b>.', src: 0 },
        { when: 'Dec 2020', who: 'Zhamak Dehghani', title: 'The four principles', text: 'The follow-up names them: <b>domain-oriented decentralized data ownership and architecture</b>, <b>data as a product</b>, <b>self-serve data infrastructure as a platform</b>, and <b>federated computational governance</b>. It also describes a data product\'s input, output and control ports.', src: 1 },
        { when: '2021', who: 'JPMorgan Chase', title: 'A lake per data product', text: 'Writing on the AWS Big Data Blog, JPMorgan Chase described product-specific data lakes owned by teams who understand the data, a <b>mesh catalog</b> for discovery, and consumers reading data <b>in place</b> rather than copying it, which gives visibility into where data is used.', src: 2 },
        { when: 'Dec 2021', who: 'GoCardless', title: 'Data contracts in production', text: 'Andrew Jones wrote about GoCardless\'s early work on <b>data contracts</b>: an explicit interface for data, owned by the team that generates it, as a way to improve data quality. He noted it was still early days, and later wrote a book on the practice.', src: 3 },
        { when: '2022', who: 'Zhamak Dehghani', title: 'The book', text: '<i>Data Mesh: Delivering Data-Driven Value at Scale</i> (O\'Reilly) defines data mesh as "a decentralized sociotechnical approach to share, access, and manage analytical data in complex and large-scale environments". The word <b>sociotechnical</b> is deliberate: it is about people and architecture together.', src: 4 },
        { when: 'Aug 2022', who: 'Netflix', title: 'A different "Data Mesh"', text: 'Netflix uses the name for a <b>data movement and processing platform</b>: connectors publish change events to Kafka and Flink jobs process them. It began as change data capture and became general purpose. It is infrastructure, not Dehghani\'s organisational model; do not mix the two up in an interview.', src: 5 },
        { when: '2023', who: 'PayPal → Bitol', title: 'From a company template to an open standard', text: 'PayPal open-sourced the YAML <b>data contract template</b> it uses in its data mesh in spring 2023. In November 2023 the Bitol project at the Linux Foundation released it as the <b>Open Data Contract Standard</b>. Version 3.0 followed in October 2024; later 3.x releases exist.', src: 6 },
        { when: 'Docs', who: 'dbt', title: 'Model contracts in the build', text: 'With <code>contract: enforced: true</code>, dbt requires every column\'s name and data type in YAML and <b>fails the build before materialising the table</b> if the model\'s output does not match. Contracts check shape; data tests check content afterwards.', src: 8 },
        { when: 'Nov 2026', who: 'martinfowler.com', title: 'Data Contracts', text: 'A recent long-form article describes data contracts as a way to <b>describe the contents and guarantees of datasets</b>, and uses the Open Data Contract Standard, now a graduated Linux Foundation project, for its examples.', src: 9 }
      ],
      lessons: [
        'Data mesh is an <b>operating model</b>; nobody sells it in a box.',
        'Without a <b>self-serve platform</b>, domain ownership is just more work for every team.',
        'A contract that is not <b>tested in CI and at run time</b> is documentation.',
        'Ship breaking changes as a <b>new version next to the old one</b>, with a date.',
        'Start with the few domains whose data is most used; a <b>central team with contracts</b> is fine for the rest.'
      ],
      sources: [
        { title: 'How to Move Beyond a Monolithic Data Lake to a Distributed Data Mesh', url: 'https://www.martinfowler.com/articles/data-monolith-to-mesh.html', pub: 'Zhamak Dehghani, martinfowler.com, May 2019' },
        { title: 'Data Mesh Principles and Logical Architecture', url: 'https://martinfowler.com/articles/data-mesh-principles.html', pub: 'Zhamak Dehghani, martinfowler.com, Dec 2020' },
        { title: 'How JPMorgan Chase built a data mesh architecture to drive significant value to enhance their enterprise data platform', url: 'https://aws.amazon.com/blogs/big-data/how-jpmorgan-chase-built-a-data-mesh-architecture-to-drive-significant-value-to-enhance-their-enterprise-data-platform', pub: 'AWS Big Data Blog, 2021' },
        { title: 'Improving Data Quality with Data Contracts', url: 'https://medium.com/gocardless-tech/improving-data-quality-with-data-contracts-238041e35698', pub: 'Andrew Jones, GoCardless Tech, Dec 2021' },
        { title: 'Data Mesh: Delivering Data-Driven Value at Scale, chapter 1', url: 'https://www.oreilly.com/library/view/data-mesh/9781492092384/ch01.html', pub: 'Zhamak Dehghani, O\'Reilly, 2022' },
        { title: 'Next Generation of Data Movement and Processing Platform at Netflix', url: 'https://www.infoq.com/news/2022/08/netflix-data-mesh/', pub: 'InfoQ, August 2022 (reporting the Netflix TechBlog post "Data Mesh — A Data Movement and Processing Platform @ Netflix")' },
        { title: 'paypal/data-contract-template', url: 'https://www.github.com/paypal/data-contract-template', pub: 'PayPal, GitHub, 2023' },
        { title: 'Open Data Contract Standard (ODCS)', url: 'https://github.com/bitol-io/open-data-contract-standard', pub: 'Bitol, Linux Foundation AI & Data' },
        { title: 'Model contracts', url: 'https://docs.getdbt.com/docs/mesh/govern/model-contracts', pub: 'dbt documentation' },
        { title: 'Data Contracts', url: 'https://martinfowler.com/articles/data-contracts.html', pub: 'Simon Harrer, martinfowler.com, November 2026' },
        { title: 'Data Contract CLI', url: 'https://pypi.org/project/datacontract-cli', pub: 'PyPI (open-source tool for linting and testing ODCS contracts)' },
        { title: 'The next generation of Data Platforms is the Data Mesh', url: 'https://developer.paypal.com/community/blog/the-next-generation-of-data-platforms-is-the-data-mesh', pub: 'PayPal Developer Community Blog' },
        { title: 'Bitol: ODCS and related standards', url: 'https://bitol.io/', pub: 'Bitol project, Linux Foundation' },
        { title: 'Implementing Data Contracts at GoCardless', url: 'https://medium.com/gocardless-tech/implementing-data-contracts-at-gocardless-3b5c49074d13', pub: 'Andrew Jones, GoCardless Tech' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Ownership', '<b>Central data team</b>: one team builds every pipeline; consistent, cheap at small scale', '<b>Domain teams</b>: producers own data products; scales with the organisation', 'Central until it becomes the queue; domain ownership when many domains and a platform exist'],
        ['Architecture underneath', '<b>One lakehouse</b> with schemas per domain', '<b>Separate stores</b> per domain', 'One shared lakehouse (a central store that combines files and tables) is usual: the mesh is about who owns the data, not about where it is stored'],
        ['Contract enforcement', '<b>In the producer\'s continuous integration (CI) build</b>: block the change before it ships', '<b>While the product runs</b>: test the live data on a schedule', 'Both. The build check catches changes to columns and their meaning; the scheduled check catches late data and falling quality'],
        ['Breaking change', '<b>In place</b> with an announcement', '<b>New version side by side</b> with a sunset date', 'Side by side whenever there is more than one consumer; in place only for unreleased products'],
        ['Governance', '<b>Central review board</b>: consistent, slow', '<b>Federated and automated</b> (agreed by the teams together, checked by code): fast, needs platform investment', 'Federated once the company-wide rules can be written as automatic checks; a board for the few decisions that need human judgement'],
        ['Product shape', '<b>Source-aligned</b>: facts as the domain sees them', '<b>Consumer-aligned</b>: modelled for one use', 'Source-aligned first; add consumer-aligned products where many consumers repeat the same joins']
      ]
    },
    failures: [
      { f: 'Mesh without a platform', detect: 'Each domain hires data engineers and picks its own tools; cost per product rises; time to publish is months', fix: 'Fund a platform team first; measure how long a new team needs to publish its first product; provide templates.' },
      { f: 'Silos with new names', detect: 'The same entity has different keys per product; consumers keep private mapping tables', fix: 'A small set of company-wide rules (shared identifiers, classification of sensitive data, naming) enforced on every deploy.' },
      { f: 'Contracts that are not enforced', detect: 'Contract files last edited months ago; incidents caused by "small" schema changes', fix: 'Make the contract comparison a required check in the build; run scheduled tests against live data; show the pass rate in the catalog.' },
      { f: 'Operational schema exposed as the product', detect: 'Output port mirrors application tables; every service refactor is a breaking change', fix: 'Model a stable output port (view or table) separate from internals; contract on the port only.' },
      { f: 'Ownership in name only', detect: 'The product has an owner in the catalog but alerts go to the old central team', fix: 'Send freshness and quality alerts to the domain team\'s on-call person; include data products in team goals.' },
      { f: 'Product sprawl', detect: 'Hundreds of products with zero or one subscriber; duplicated "revenue" definitions', fix: 'Track usage per product; retire unused ones; require a named first consumer before publishing.' },
      { f: 'Governance as a gate', detect: 'Publishing waits weeks for a board; teams share data by side channels', fix: 'Automate the rules; reserve human review for new global policies and sensitive data.' }
    ],

    interview: [
      { q: 'What is data mesh? State the four principles.', a: '<p>Zhamak Dehghani, 2019, then at Thoughtworks. Her book defines it as "a <b>decentralized sociotechnical approach</b> to share, access, and manage analytical data in complex and large-scale environments". The four principles (December 2020 article):</p><ul><li><b>Domain-oriented decentralized data ownership and architecture</b></li><li><b>Data as a product</b></li><li><b>Self-serve data infrastructure as a platform</b></li><li><b>Federated computational governance</b></li></ul><p>Common misreadings: that it is a technology or a product, that it means one database per team, or that it removes central work. It moves ownership; it still needs a strong platform and shared rules.</p>', lvl: 'core' },
      { q: 'How is that different from a central data lake or warehouse team?', a: '<p>The <b>technology can be identical</b>: the same lakehouse and query engine (see <a href="data-architecture.html">data architecture</a>). What changes is ownership and interfaces.</p><ul><li>Central model: one team ingests everything and owns all pipelines. Consumers ask that team.</li><li>Mesh: the producing domain owns the analytical form of its data and serves it through a contract. The central group builds the platform and runs governance.</li></ul><p>The trade is a single queue for many owners. That helps only when the queue is the real problem and the domains can staff ownership.</p>', lvl: 'core' },
      { q: 'What makes a dataset a "data product"?', a: '<p>It is built for other people to use without asking the producer. Dehghani\'s usability attributes: <b>discoverable, addressable, understandable, trustworthy and truthful, natively accessible, interoperable and composable, valuable on its own, secure</b>.</p><p>Architecturally it is one deployable unit containing <b>code</b> (pipelines, policies), <b>data and metadata</b>, and the <b>infrastructure</b> it needs, with input ports, output ports and an owner who is on call for it. A table somebody copied into a shared schema is not a product.</p>', lvl: 'core' },
      { q: 'What goes into a data contract?', a: '<ul><li><b>Identity</b>: product, port, version, owner, status.</li><li><b>Schema</b>: fields, types, nullability, keys.</li><li><b>Semantics</b>: what each field means, units, allowed values, business rules.</li><li><b>Quality rules</b>: uniqueness, valid ranges, row-count expectations.</li><li><b>Service levels</b>: freshness, availability, retention.</li><li><b>Terms</b>: classification of sensitive fields, permitted purposes, support channel, sometimes price.</li></ul><p>The Open Data Contract Standard gives this a YAML shape. The point is that it is <b>machine-readable</b>, so it can be diffed and tested.</p>', fu: 'Where do you enforce it?', lvl: 'core' },
      { q: 'Where and how do you enforce a data contract?', a: '<p>Two places, because they catch different failures.</p><ul><li><b>Producer build</b> (continuous integration, CI): compare the proposed schema with the published contract. Removed or renamed fields, narrowed types and relaxed guarantees are breaking and fail the build. dbt model contracts and schema-registry compatibility checks work this way.</li><li><b>Run time</b>: scheduled checks on the live output port for quality rules and freshness, feeding a service level objective (SLO, a measurable target) and alerts to the owner.</li></ul><p>Optionally a third: reject non-conforming records at the write path. Enforcement belongs with the <b>producer</b>; a consumer-side check only tells you after the damage.</p>', lvl: 'deep' },
      { q: 'Which changes to a data product are breaking?', a: '<p>Anything that can make an existing reader fail or compute something different:</p><ul><li>Removing or renaming a field; changing its type incompatibly.</li><li>Making a required field nullable; widening the allowed values of an enum.</li><li>Changing <b>meaning</b> with the same name (gross to net, Coordinated Universal Time (UTC) to local time). The most dangerous, because nothing errors.</li><li>Weakening a service level: staler data, shorter retention.</li><li>Changing grain or keys (one row per order to one row per order line).</li></ul><p>Compatible: adding an optional field, tightening a guarantee. Breaking changes get a new major version published <b>next to</b> the old one with a sunset date.</p>', lvl: 'deep' },
      { q: 'What does "federated computational governance" mean in practice?', a: '<p><b>Federated</b>: decisions are made by a group of domain owners and platform people, not by a separate central authority. <b>Computational</b>: the decisions are implemented as automated checks and platform defaults, not as a review meeting.</p><p>Example: the group decides every customer reference uses one shared identifier and every personal-data column carries a classification tag. The platform checks both at deploy time on every contract. The group meets to change rules, not to approve products.</p>', lvl: 'core' },
      { q: 'When would you advise against a data mesh?', a: '<ul><li><b>Few domains</b> or a small company: the coordination overhead exceeds the queueing cost it removes.</li><li><b>No platform team</b> and no budget for one.</li><li><b>Domain teams without data skills</b> and no plan to add them.</li><li><b>Mostly cross-domain questions</b> with weak domain boundaries: you will spend your time on consumer-aligned products anyway.</li></ul><p>In those cases I recommend a central team, a lakehouse, and <b>data contracts with producers</b>. Contracts give most of the reliability benefit without the reorganisation.</p>', lvl: 'core' },
      { q: 'What does the self-serve platform have to provide?', a: '<p>Everything a domain team would otherwise build itself: storage and compute, pipeline orchestration, a <b>product template</b> with checks in the automated build (continuous integration, CI), a catalog with search and subscriptions, access control by policy, lineage, contract testing, monitoring and cost reporting.</p><p>It is run as a product whose users are the domain teams (see <a href="platform-engineering.html">platform engineering</a>). Useful measures: time for a new team to publish its first product, share of products created from the template, and how often teams need to open a ticket.</p>', lvl: 'deep' },
      { q: 'How do data mesh and domain-driven design relate?', a: '<p>Data mesh applies the <b>bounded contexts</b> of <a href="ddd.html">domain-driven design (DDD)</a> to analytical data. A bounded context is an area of the business where every term has one agreed meaning. A source-aligned product publishes facts in its context\'s own language; it does not pretend to be the enterprise-wide truth.</p><p>Where two contexts must be combined, a consumer-aligned product does the translation explicitly, much like an anti-corruption layer. Governance supplies the few shared concepts, such as identifiers, that make that join possible. If your service boundaries are wrong, your data product boundaries will be too.</p>', lvl: 'deep' },
      { q: 'How do data contracts matter for artificial intelligence (AI) agents and retrieval-augmented generation (RAG), where a model looks up data before it answers?', a: '<p>An agent or retrieval pipeline is one more consumer, and a less forgiving one: it will not notice that a column changed meaning. It needs the same guarantees a dashboard does, plus:</p><ul><li><b>Semantics</b> in the contract, because field descriptions become part of the model\'s context.</li><li><b>Classification</b> of sensitive fields, enforced before retrieval.</li><li><b>Freshness</b> as a visible property, so stale data can be labelled or refused.</li></ul><p>See <a href="ai-architecture.html">AI system architecture</a> for the retrieval side.</p>', lvl: 'deep' },
      { q: 'Tell me about a time you moved data ownership to producing teams.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a data team of eight served fourteen product teams; the request queue was about ten weeks and roughly one incident a week came from upstream schema changes. <b>Task</b>: reduce breakages and waiting time without a reorganisation nobody had approved. <b>Action</b>: started with contracts, not with ownership: picked the five most-used datasets, wrote contracts with the producing teams and added a contract comparison to their automated build (continuous integration, CI). Built a product template on the existing lakehouse. Then offered two willing domains full ownership of their datasets, with the data team acting as platform and coach. Agreed three global rules in a monthly forum and automated them. <b>Result</b>: schema-change incidents on the contracted datasets stopped within a quarter, the two domains published new datasets in days, and the remaining domains stayed central by choice.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Open Data Contract Standard: contract for the orders output port', lang: 'yaml',
        code: `# contracts/orders-v1.odcs.yaml  (Open Data Contract Standard v3)
apiVersion: v3.1.0
kind: DataContract
id: 53581432-6c55-4ba2-a65f-72344a91553a
name: orders
version: 1.2.0            # semver: major = breaking, new output port
status: active
domain: orders
dataProduct: orders
description:
  purpose: One row per customer order, for reporting and modelling.
  limitations: Excludes test orders. Amounts are gross, in the order currency.
schema:
  - name: orders_v1
    physicalName: orders_v1
    physicalType: table
    properties:
      - { name: order_id,    logicalType: string, physicalType: uuid,        required: true, primaryKey: true }
      - { name: customer_id, logicalType: string, physicalType: uuid,        required: true, classification: internal }
      - { name: status,      logicalType: string, physicalType: text,        required: true }
      - { name: total,       logicalType: number, physicalType: numeric,     required: true, description: Gross amount }
      - { name: currency,    logicalType: string, physicalType: bpchar,      required: true }
      - { name: email,       logicalType: string, physicalType: text,        required: true, classification: restricted }
      - { name: placed_at,   logicalType: date,   physicalType: timestamptz, required: true }
    quality:
      - type: sql
        description: order_id is unique
        query: SELECT count(*) - count(DISTINCT order_id) FROM orders_dp.orders_v1
        mustBe: 0
      - type: sql
        description: no negative totals
        query: SELECT count(*) FROM orders_dp.orders_v1 WHERE total < 0
        mustBe: 0
slaProperties:
  - { property: latency,   value: 1, unit: h, element: orders_v1.placed_at }
  - { property: retention, value: 7, unit: y }
team:
  name: orders-team
support:
  - { channel: "#orders-data", url: https://chat.acme.example/orders-data }`,
        note: 'Field names follow ODCS v3; check the exact keys against the version you adopt, because the standard is still adding sections. The file lives in the producer\'s repository. Tools such as the open-source Data Contract CLI can lint it and run the quality rules against the live data.'
      },
      {
        title: 'Spring Boot test: the output port must match the contract', lang: 'java',
        code: `// Runs in the Orders team's build. Spring Boot 3.3+, Java 21, Postgres 15+, SnakeYAML (bundled).
@SpringBootTest
class OrdersOutputPortContractTest {
  @Autowired JdbcClient jdbc;

  @Test
  @SuppressWarnings("unchecked")
  void outputPortMatchesContract() throws IOException {
    Map<String, Object> contract;
    try (var in = new ClassPathResource("contracts/orders-v1.odcs.yaml").getInputStream()) {
      contract = new Yaml().load(in);
    }
    var table = ((List<Map<String, Object>>) contract.get("schema")).get(0);
    Map<String, String> promised = new LinkedHashMap<>();   // column -> type[!]
    for (var p : (List<Map<String, Object>>) table.get("properties")) {
      boolean required = Boolean.TRUE.equals(p.get("required"));
      promised.put((String) p.get("name"), p.get("physicalType") + (required ? "!" : ""));
    }

    Map<String, String> actual = new LinkedHashMap<>();
    jdbc.sql("""
        SELECT a.attname, t.typname, a.attnotnull
        FROM pg_attribute a JOIN pg_type t ON t.oid = a.atttypid
        WHERE a.attrelid = to_regclass(:rel) AND a.attnum > 0 AND NOT a.attisdropped""")
        .param("rel", "orders_dp." + table.get("physicalName"))
        .query(rs -> {
          actual.put(rs.getString(1), rs.getString(2) + (rs.getBoolean(3) ? "!" : ""));
        });

    // Every promised column must exist with the promised type and nullability.
    // Extra columns are fine: adding an optional column is not a breaking change.
    assertThat(actual).containsAllEntriesOf(promised);
  }
}`,
        note: 'The port here is a table the product\'s pipeline writes. Postgres reports view and materialised-view columns as nullable, so for a view compare types only. This test checks the <b>shape</b>; the contract\'s quality rules and freshness are checked against production data on a schedule.'
      },
      {
        title: 'Python: contract diff for CI (breaking or compatible?)', lang: 'python',
        code: `# ci/contract_diff.py  old.yaml new.yaml   (Python 3.11+, PyYAML)
import sys
import yaml

WIDENING = {("int4", "int8"), ("float4", "float8"), ("varchar", "text")}
UNIT_HOURS = {"h": 1, "d": 24, "y": 24 * 365}

def load(path: str) -> tuple[dict, dict, str]:
    doc = yaml.safe_load(open(path, encoding="utf-8"))
    fields = {p["name"]: p for p in doc["schema"][0]["properties"]}
    sla = {s["property"]: s["value"] * UNIT_HOURS[s["unit"]] for s in doc.get("slaProperties", [])}
    return fields, sla, doc["version"]

def diff(old_path: str, new_path: str) -> tuple[list[str], list[str]]:
    old, old_sla, _ = load(old_path)
    new, new_sla, _ = load(new_path)
    breaking, compatible = [], []
    for name, o in old.items():
        n = new.get(name)
        if n is None:
            breaking.append(f"{name}: removed or renamed")
            continue
        types = (o["physicalType"], n["physicalType"])
        if types[0] != types[1]:
            (compatible if types in WIDENING else breaking).append(f"{name}: type {types[0]} -> {types[1]}")
        if o.get("required") and not n.get("required"):
            breaking.append(f"{name}: was required, now nullable")
    for name, n in new.items():
        if name not in old:
            compatible.append(f"{name}: added")
    if new_sla.get("latency", 0) > old_sla.get("latency", float("inf")):
        breaking.append("freshness guarantee weakened")
    if new_sla.get("retention", float("inf")) < old_sla.get("retention", 0):
        breaking.append("retention shortened")
    return breaking, compatible

if __name__ == "__main__":
    breaking, compatible = diff(sys.argv[1], sys.argv[2])
    old_major = load(sys.argv[1])[2].split(".")[0]
    new_major = load(sys.argv[2])[2].split(".")[0]
    for line in compatible: print("compatible:", line)
    for line in breaking: print("BREAKING:  ", line)
    if breaking and new_major == old_major:
        sys.exit("Breaking change without a major version bump: publish a new output port.")`,
        note: 'A reader-side view of compatibility: adding a column never breaks a reader that selects named columns, so new fields count as compatible. This catches structural changes only. A change of <b>meaning</b> under the same name passes every diff, which is why the contract carries descriptions and a human still reviews them.'
      }
    ],

    related: ['data-architecture', 'ddd', 'platform-engineering', 'cdc-pipelines', 'data-privacy', 'sd:data-lake', 'sd:privacy-data-platform']
  });
})();
