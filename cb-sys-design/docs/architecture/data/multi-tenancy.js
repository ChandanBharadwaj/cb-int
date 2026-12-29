(function () {
  /* Shared cost/ops model for the calculator. Every constant is an ESTIMATE (rule of thumb), not a vendor price:
     one app pod serves ~400 req/s; one pooled Postgres primary (+replica) serves ~4,000 req/s and costs ~$1,800/month;
     a small dedicated DB (silo) costs ~$120/month minimum; an app pod costs ~$120/month; app pool size = 20 connections per pod
     (pool / schema) or 2 per tenant per pod (database-per-tenant without a pooler); a schema-per-tenant cluster
     holds at most ~2,000 schemas before catalog size and migrations hurt; migrations run 8 tenants in parallel. */
  function model(v) {
    const m = Math.round(v.model);
    const peak = v.tenants * v.avg * v.peak;                       // req/s at the busiest hour (all tenants peaking together = worst case)
    const pods = Math.max(2, Math.ceil(peak / 400));
    let dbs, dbCost, conns, migr;
    if (m === 1) {                                               // pool: shared tables + tenant_id + RLS
      dbs = Math.max(1, Math.ceil(peak / 4000));
      dbCost = dbs * 1800;
      conns = pods * 20;
      migr = v.migSec * Math.max(1, Math.log10(v.tenants));      // one migration, bigger tables
    } else if (m === 2) {                                        // bridge: schema per tenant
      dbs = Math.max(Math.ceil(peak / 4000), Math.ceil(v.tenants / 2000));
      dbCost = dbs * 1800;
      conns = pods * 20 * Math.min(dbs, 4);
      migr = v.tenants * v.migSec / 8;
    } else {                                                     // silo: database per tenant
      dbs = v.tenants;
      dbCost = v.tenants * 120 + Math.ceil(peak / 4000) * 600;
      conns = pods * v.tenants * 2;
      migr = v.tenants * (v.migSec + 3) / 8;                       // +3 s connect / lock / verify per DB
    }
    const infra = dbCost + pods * 120;
    return { m, peak, pods, dbs, infra, conns, migr, perTenant: infra / v.tenants };
  }
  const $ = (n) => '$' + SD.fmt.num(Math.round(n));
  const dur = (s) => s < 90 ? Math.round(s) + ' s' : s < 5400 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(1) + ' h';

  SD.register({
    slug: 'multi-tenancy',
    domain: 5,
    title: 'Multi-tenancy Architecture',
    examples: 'AWS SaaS Lens, Postgres RLS',
    tagline: 'Serve thousands of customers from one platform, and make each of them feel alone in it: <b>isolated data, fair performance, a known cost</b>.',
    tldr: {
      problem: 'A software-as-a-service (SaaS) product is one product that many customer companies use over the internet. Each customer is called a <b>tenant</b>. To keep the price low, tenants share the same servers and databases. Share too much and one tenant can read another\'s data or slow everyone down. Share too little and every customer needs its own database, its own deployment and its own upgrade run, which costs more than small customers pay.',
      idea: 'Decide <b>layer by layer</b> what tenants share. There are three models, using the names from the AWS SaaS Lens (Amazon\'s guide for SaaS design): <b>silo</b> (each tenant gets its own dedicated resource), <b>pool</b> (all tenants share one) and <b>bridge</b> (a mix). Every request carries a verified <b>tenant context</b>: the id of the tenant, taken from the signed login token and passed all the way to the database. The database itself enforces the separation with <b>row-level security (RLS)</b>, a database feature (this page uses PostgreSQL) that hides rows belonging to other tenants. Each tenant has its own request limit and its own usage meter, and tenants that pay for it or are regulated get a silo.',
      insight: 'Isolation is not one switch. There are three separate things to keep apart: <b>data</b> (nobody reads another tenant\'s rows), <b>performance</b> (one busy tenant does not slow the others) and <b>cost</b> (you know what each tenant costs you). The expensive mistakes are operational: running a database change (a <b>migration</b>) across thousands of separate schemas, running out of <b>database connections</b>, and a busy tenant (a <b>noisy neighbour</b>) with no limit of its own.',
      numbers: [
        { v: '3 models', l: 'silo, pool, bridge (AWS SaaS Lens)' },
        { v: '2048 / 4', l: 'Route 53 virtual name servers / per domain with shuffle sharding (AWS Builders\' Library)' },
        { v: '~1–5K', l: 'schemas per Postgres cluster before catalog and migrations hurt (rule of thumb)' }
      ]
    },

    intro: {
      what: 'Many products are sold as a service: a company signs up and its staff use the product in a browser. This is <b>software as a service (SaaS)</b>. Each customer company is a <b>tenant</b>. A tenant has many users inside it, and all of them see the same company data.<br><br>The simplest way to serve 2,000 customers would be 2,000 separate copies of the system. That is called <b>single-tenant</b>. It keeps customers apart, but every copy costs money even when idle, and every upgrade must be done 2,000 times. <b>Multi-tenancy</b> means <b>one running system serves many tenants at once</b>, so they share servers and databases and each one costs far less.<br><br>Sharing creates three risks. <b>Data</b>: tenant A must never see tenant B\'s rows. <b>Performance</b>: a tenant that suddenly sends a lot of traffic, called a <b>noisy neighbour</b>, must not slow the others. <b>Cost</b>: you must know what each tenant uses, or you cannot price your plans.<br><br>For each layer (app servers, database, queues) you choose one of three models. <b>Pool</b>: all tenants share it. Cheapest, weakest separation. <b>Silo</b>: each tenant gets its own. Strongest separation, highest cost. <b>Bridge</b>: a mix, for example a shared database server with one schema (a named group of tables) per tenant, or a pool for small customers and silos for large ones.<br><br>Whatever you share, two rules keep it safe. First, the system must always know which tenant a request belongs to, from a source the user cannot fake. This is the <b>tenant context</b>, and it comes from the signed login token. Second, the separation must be enforced <b>below the application code</b>, for example by <b>row-level security (RLS)</b> in the database, so that one forgotten line of code cannot leak data.<br><br>Why it matters: get this wrong and you have a data breach, an outage for every customer at once, or small customers that cost more than they pay.',
      analogy: {
        icon: '🏢',
        title: 'An apartment building, not a street of houses',
        text: 'Houses (one deployment per customer) give everyone their own walls, plumbing and roof, but each one must be built and repaired separately. An apartment building shares the structure, the lifts and the boiler, so each flat is far cheaper. It still needs <b>locked doors</b> (data isolation), <b>sound-proofing</b> (performance isolation) and <b>a meter per flat</b> (cost attribution). The penthouse can have a private lift: that is a premium tenant in a silo. The analogy breaks in one place: in software a missing lock is invisible until somebody walks through the wrong door.'
      },
      problem: 'A startup sells invoicing software to 2,000 companies. All invoices sit in one table, and each row has a <code>tenant_id</code> column. Every query in the code must add <code>WHERE tenant_id = ?</code> so that a company only sees its own rows.<br><br>A developer writes a new "download all invoices" report and forgets that one line. The query now reads <code>SELECT * FROM invoice</code>. Customer A clicks the button and <b>downloads customer B\'s invoices</b>. Nothing crashed and no error was logged. It is a data breach.<br><br>In the same month, customer C starts a huge export. The single shared database runs at 100% CPU, and <b>every other customer\'s pages take 8 seconds</b>. Nobody can say how much of the monthly bill customer C causes.<br><br>The question this page answers is: <b>how do we share infrastructure to keep the cost low, and still guarantee that each tenant\'s data, speed and bill stay its own?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One database, filter in the code',
          text: 'All tenants share the same tables and app servers. Every query adds <code>WHERE tenant_id = ?</code> by hand. It is cheap, simple and quick to build, which is why almost every SaaS product starts here. <b>This works until</b> one developer forgets the filter once, or one tenant sends far more traffic than the rest.',
          scene: {
            nodes: [
              { id: 'a', label: 'Tenant A', sub: 'users', kind: 'client', at: [70, 0] },
              { id: 'b', label: 'Tenant B', sub: 'users', kind: 'client', at: [210, 0] },
              { id: 'c', label: 'Tenant C', sub: 'users', kind: 'client', at: [350, 0] },
              { id: 'app', label: 'App servers', sub: 'shared', kind: 'service', at: [210, 110] },
              { id: 'db', label: 'One database', sub: 'WHERE tenant_id=?', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'c', to: 'app' }, { from: 'app', to: 'db' }],
            flow: [['a>app', 'b>app', 'c>app'], 'app>db']
          }
        },
        {
          stage: 'breaks',
          title: 'A forgotten filter and a noisy neighbour',
          text: 'One query misses the filter and shows tenant A the rows of tenant B. Tenant C\'s bulk export uses all of the shared database, so <b>everyone</b> slows down. Nobody can say what tenant C really costs. <b>This is the problem:</b> the only thing keeping tenants apart is every developer remembering one line, and nothing at all limits how much one tenant may use.',
          scene: {
            nodes: [
              { id: 'a', label: 'Tenant A', sub: 'sees B\'s data!', kind: 'client', at: [70, 0] },
              { id: 'b', label: 'Tenant B', sub: '8 s pages', kind: 'client', at: [210, 0] },
              { id: 'c', label: 'Tenant C', sub: 'bulk export', kind: 'client', at: [350, 0] },
              { id: 'app', label: 'App servers', sub: 'no limits', kind: 'service', at: [210, 110] },
              { id: 'db', label: 'One database', sub: 'CPU 100%', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'c', to: 'app' }, { from: 'app', to: 'db' }],
            flow: ['c>app', 'app>db', 'app>a'],
            err: ['a', 'db'], warn: ['b', 'c'],
            badges: { a: ['data leak', 'err'], db: ['saturated', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Tenant context, enforced in the data layer',
          text: 'The tenant id comes from the <b>signed login token</b> (a JSON Web Token, JWT), not from something the user can type. The database enforces it with <b>row-level security</b>, so a query with a forgotten filter still returns only the caller\'s own rows. A <b>request limit per tenant</b> caps tenant C, and the biggest customer gets its own dedicated stack, a <b>silo</b>. <b>This is the fix because</b> a single coding mistake can no longer leak data, and a single tenant can no longer slow everyone. <b>Choose otherwise</b> (a silo for everyone) only when you have a few very large customers who each pay for their own stack.',
          scene: {
            nodes: [
              { id: 'a', label: 'Tenant A', sub: 'own rows only', kind: 'client', at: [70, 0] },
              { id: 'b', label: 'Tenant B', sub: 'fast again', kind: 'client', at: [210, 0] },
              { id: 'c', label: 'Tenant C', sub: 'premium', kind: 'client', at: [350, 0] },
              { id: 'app', label: 'App + limits', sub: 'tenant from JWT', kind: 'service', at: [140, 110] },
              { id: 'db', label: 'Pool DB + RLS', sub: 'policy per row', kind: 'store', at: [140, 220] },
              { id: 'silo', label: 'Silo for C', sub: 'dedicated stack', kind: 'store', at: [350, 165] }
            ],
            edges: [{ from: 'a', to: 'app' }, { from: 'b', to: 'app' }, { from: 'c', to: 'silo' }, { from: 'app', to: 'db' }],
            flow: [['a>app', 'b>app', 'c>silo'], 'app>db'],
            ok: ['db', 'app', 'silo'],
            badges: { db: ['RLS on', 'ok'], silo: ['isolated', 'ok'] }
          }
        }
      ],
      usedBy: ['Salesforce (one shared database, every row keyed by OrgID)', 'Slack (cell-based architecture per availability zone)', 'Atlassian Cloud (Jira, Confluence: tenant context service)', 'Amazon Route 53 (shuffle sharding per domain)', 'Citus / Azure Cosmos DB for PostgreSQL (shard by tenant id)', 'Supabase (Postgres row-level security as the access model)'],
      whenToUse: [
        'You sell the same product to many organisations and want one codebase and one deployment pipeline',
        'Per-customer infrastructure would make small customers unprofitable',
        'You need a mix: cheap pooled tiers for the long tail and dedicated silos for large or regulated customers'
      ],
      whenNot: [
        'You have a handful of huge customers who each demand their own deployment and contract: run single-tenant stacks with good automation',
        'A tenant boundary is really an identity question (who may see what inside one company): see <a href="iam-oauth-oidc.html">Identity &amp; Access</a>',
        'The worry is legal (residency, deletion, consent) more than architecture: start with <a href="data-privacy.html">Data Privacy &amp; Regulation</a>'
      ],
      glossary: [
        { term: 'SaaS (software as a service)', def: 'A product that customers use over the internet and pay for by subscription. The vendor runs it for all of them.' },
        { term: 'Tenant', def: 'A customer organisation whose users, data and configuration are grouped and isolated together.' },
        { term: 'Silo / pool / bridge', def: 'Dedicated resources per tenant, resources shared by all tenants, or a mix chosen per layer or per service.' },
        { term: 'Tenant context', def: 'The verified tenant id carried with every request, from the token through the code to the database session.' },
        { term: 'JSON Web Token (JWT)', def: 'A signed piece of data the login system gives the user. It states who they are and which tenant they belong to (each statement is called a claim). The signature means the user cannot change it.' },
        { term: 'Identity provider (IdP)', def: 'The login system that checks passwords and issues the signed token.' },
        { term: 'Row-level security (RLS)', def: 'A Postgres feature where policies attached to a table filter which rows a session can read or write.' },
        { term: 'Schema (database)', def: 'A named group of tables inside one database server. "Schema per tenant" gives every tenant its own copy of all the tables.' },
        { term: 'Migration', def: 'A change to the structure of the database, such as adding a column. It must be run once for every separate schema or database.' },
        { term: 'Catalog (Postgres)', def: 'The internal tables where Postgres keeps the list of every table, column and index. It grows with every schema and makes planning and backups slower when it gets very large.' },
        { term: 'Connection pooler', def: 'A proxy such as PgBouncer that lets many app servers share a small number of real database connections.' },
        { term: 'Noisy neighbour', def: 'A tenant whose heavy load degrades the performance of other tenants sharing the same resources.' },
        { term: 'Rate limit / token bucket', def: 'A cap on requests per second for each tenant. A token bucket is the usual way to do it: it refills at a steady rate and each request takes one token. Requests over the cap get the answer 429 "too many requests".' },
        { term: 'Shuffle sharding', def: 'Giving each tenant a random small subset of workers, so two tenants rarely share all of theirs.' },
        { term: 'Cell', def: 'A complete, independent copy of the stack serving a subset of tenants, so a failure stays inside one cell.' },
        { term: 'Blast radius', def: 'How many tenants are affected when one thing goes wrong.' },
        { term: 'Control plane / tenant catalog', def: 'The small system that records where every tenant lives (which cell, region and plan) and that creates and removes tenants.' },
        { term: 'Metering', def: 'Counting what each tenant uses (requests, storage, processor time) for billing and for knowing its cost.' },
        { term: 'Tiering', def: 'Selling different isolation, limits and support levels (e.g. basic, premium) on the same platform.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Tenant context from a trusted source</b>: take it from a verified field of the signed token (a claim), never from a URL or body parameter the user controls',
        '<b>Enforce isolation below the application</b>: row-level security (RLS), separate schemas or separate databases, so one bug cannot leak data',
        '<b>Choose silo / pool / bridge per layer</b>, and per tier: premium and regulated tenants may get silos',
        '<b>Limit each tenant</b> (requests per second and quotas) at the entry point and at shared resources such as queues, the database (DB) and caches',
        '<b>Meter per tenant</b>: usage and cost recorded against a tenant id, feeding pricing and margins',
        '<b>Automate the lifecycle</b>: onboarding (adding a tenant), tier changes, moves between cells, offboarding (removing a tenant) and deletion'
      ],
      nonFunctional: [
        'Zero cross-tenant reads: tested by automated isolation tests on every release',
        'Noisy-neighbour impact: when one tenant hits its limit, the slowest 1% of other tenants\' requests (the 99th percentile, p99) get less than 20% slower',
        'Onboarding a pooled tenant in minutes; a silo tenant in < 1 hour, fully automated',
        'Schema migration across all tenants completes inside one maintenance window',
        '≥ 90% of infrastructure cost attributed to a tenant or tier (the rest is platform overhead)',
        'Per-tenant restore point and residency region (where the data must be stored) honoured, with an auditable record'
      ],
      outOfScope: [
        '<b>Filter-by-convention</b>: relying on every developer to remember <code>WHERE tenant_id = ?</code>',
        '<b>Tenant id from the client</b>: trusting a header or path parameter the user controls',
        '<b>One-off snowflakes</b>: custom code branches or hand-built stacks per customer',
        '<b>Silo everything by default</b>: paying per-tenant infrastructure and one migration run per tenant for tenants who never asked for it',
        '<b>App connects as the table owner</b>: RLS is switched on, but the app logs in to the database as the table owner or as a role with the <code>BYPASSRLS</code> right, and Postgres does not apply the policies to those'
      ]
    },

    calculator: {
      intro: 'This compares the three ways to keep tenants apart in the database, for a platform of your size. Enter how many tenants you have and how busy they are, then set <b>How tenants are separated</b> to 1 (pool: shared tables with row-level security), 2 (bridge: one schema per tenant) or 3 (silo: one database per tenant). Watch four things: the <b>cost per tenant</b>, the number of <b>database connections</b>, how long a <b>migration</b> takes, and the size of the database <b>catalog</b>. Try this: with the starting values, move the separation from 1 to 3. The cost per tenant jumps from about $6 to about $124 a month, and the connections pass what a database can hold.',
      inputs: [
        { id: 'tenants', label: 'Number of tenants (customers)', help: 'How many customer organisations the platform serves.', min: 10, max: 100000, value: 2000, log: true, fmt: 'num' },
        { id: 'avg', label: 'Average requests per second from one tenant', help: 'The normal traffic of a typical tenant.', min: 0.1, max: 50, step: 0.1, value: 2, unit: 'req/s' },
        { id: 'peak', label: 'Busiest hour compared with the average', help: 'How many times busier the peak hour is than the average. 4 means four times the normal traffic.', min: 1, max: 20, step: 0.5, value: 4, unit: '×' },
        { id: 'model', label: 'How tenants are separated: 1 = shared tables (pool) · 2 = schema per tenant (bridge) · 3 = database per tenant (silo)', help: '1 is cheapest with the weakest separation. 3 is the strongest separation and the most expensive. 2 is in between.', min: 1, max: 3, step: 1, value: 1 },
        { id: 'migSec', label: 'Time for one database change on one tenant', help: 'How long one migration (for example adding a column) takes for a single tenant\'s tables.', min: 1, max: 120, value: 5, unit: 's' }
      ],
      outputs: [
        { label: 'Peak traffic / app servers (pods) / databases', help: 'The busiest-hour load and how many app server instances (pods) and databases are needed to carry it.', f: (v) => { const r = model(v); return SD.fmt.num(Math.round(r.peak)) + ' req/s · ' + r.pods + ' pods · ' + SD.fmt.num(r.dbs) + ' DB' + (r.dbs > 1 ? 's' : ''); } },
        { label: 'Infrastructure cost per month', help: 'Estimated monthly bill for databases and app servers. Lower is better.', f: (v) => $(model(v).infra) },
        { label: 'Cost per tenant per month', help: 'The bill divided by the number of tenants. It must be well below the price of your cheapest plan. Lower is better.', f: (v) => '$' + model(v).perTenant.toFixed(2) },
        { label: 'Database connections needed (without a pooler)', help: 'Open connections from all app servers to all databases. A Postgres server handles hundreds, not tens of thousands, so a warning here means you need a connection pooler. Lower is better.', f: (v) => { const c = model(v).conns; return SD.fmt.num(c) + (c > 5000 ? ' ⚠ needs PgBouncer / RDS Proxy' : ''); } },
        { label: 'Time to run one database change for all tenants', help: 'It must fit inside your maintenance window. Lower is better.', f: (v) => dur(model(v).migr) + (model(v).m > 1 ? ' (8 in parallel)' : ' (one schema)') },
        { label: 'Tables and indexes the database must track (catalog objects, ≈ 50 tables × 3 objects each)', help: 'Every schema adds its own copy of every table and index. Past roughly a million per database, planning and backups get slow. Lower is better.', f: (v) => { const r = model(v); return r.m === 1 ? '≈ 150 (shared)' : '≈ ' + SD.fmt.num(Math.round(150 * v.tenants / (r.m === 2 ? r.dbs : v.tenants))) + ' per database'; } }
      ],
      note: '<b>How the numbers are worked out.</b> All prices and capacities are <em>estimates</em> for a mid-size cloud setup. One app server instance (pod) handles about 400 requests per second. One shared Postgres server with a standby copy handles about 4,000 requests per second and costs about $1,800 a month. One small dedicated database costs about $120 a month. Each pod keeps 20 connections open to each shared database, or 2 per tenant when every tenant has its own database and there is no pooler. The peak assumes <b>all tenants are busy at the same moment</b>, which is the worst case; real traffic is smoother. <b>What to notice:</b> three things get suddenly worse. <b>Connections</b> grow with tenants × pods when every tenant has a database. <b>Migration time</b> grows in step with the number of schemas or databases. <b>Catalog size</b> (the Postgres tables <code>pg_class</code> and <code>pg_attribute</code>) grows with every schema, which slows query planning, backups and <code>pg_dump</code>.'
    },

    api: [
      { m: 'DOC', p: 'Tenancy model decision (ADR)', d: 'An architecture decision record (ADR): a short note of a decision and its reasons. For each layer (identity, compute, queue, database, storage, search) it says silo, pool or bridge, and why. It says which tiers get which isolation, and what triggers moving a tenant to a silo (size, regulation, contract).' },
      { m: 'HTTP', p: 'JWT tenant claim', d: 'The signed login token (JSON Web Token, JWT) carries the fields <code>tenant_id</code>, <code>tier</code> and <code>region</code> (e.g. <code>"tenant_id": "t-acme"</code>). The identity provider issues it after login. The gateway checks the signature and removes any tenant header the client sent itself.' },
      { m: 'SQL', p: 'RLS policy per pooled table', d: 'The database rule that hides other tenants\' rows. Switch it on with <code>ENABLE</code> + <code>FORCE ROW LEVEL SECURITY</code>. Add a policy <code>USING (tenant_id = current_setting(…)::uuid)</code> that compares each row with the session setting <code>app.tenant_id</code>, and the same rule as <code>WITH CHECK</code> for writes. The app must log in with a role that does not have <code>BYPASSRLS</code>.' },
      { m: 'POLICY', p: 'Per-tenant limits by tier', d: 'For each plan: requests per second, burst, jobs running at once, storage in GB, API keys, seats. Enforced at the gateway (a token bucket per tenant) and at queues (a cap on jobs per tenant). A tenant over its limit gets 429 with a <code>Retry-After</code> header.' },
      { m: 'EVENT', p: 'TenantProvisioned / TenantOffboarded', d: 'Messages sent by the onboarding service when a tenant is created or removed: tenant id, tier, region, cell, created resources. Other systems react by creating billing accounts, login organisations, DNS names and dashboards. Offboarding records the date by which the data must be deleted.' },
      { m: 'DOC', p: 'Per-tenant runbook', d: 'Step-by-step instructions for operators: restore one tenant to a point in time, export a tenant\'s data, move a tenant between cells, delete a tenant within the contract deadline, and verify each step.' }
    ],

    dataModel: [
      { name: 'tenant', store: 'Control plane (Postgres / DynamoDB)', fields: [['tenant_id', 'uuid', 'pk'], ['name', 'text'], ['tier', 'basic|premium|enterprise', 'idx'], ['isolation', 'pool|schema|silo'], ['region', 'text', 'idx'], ['cell_id', 'text', 'fk'], ['status', 'active|suspended|deleting'], ['created_at', 'timestamptz']], note: 'The source of truth the router reads. Everything about a tenant\'s placement lives here, not in config files.' },
      { name: 'invoice (pooled table)', store: 'Postgres with RLS', fields: [['tenant_id', 'uuid', 'pk'], ['invoice_id', 'uuid', 'pk'], ['customer', 'text'], ['amount', 'numeric'], ['created_at', 'timestamptz', 'idx']], note: 'Tenant id leads the primary key and every index, so queries stay per-tenant and the table can later be sharded by tenant (the Citus pattern).' },
      { name: 'tenant_limits', store: 'Control plane + cache', fields: [['tenant_id', 'uuid', 'pk'], ['rps', 'int'], ['burst', 'int'], ['max_jobs', 'int'], ['storage_gb', 'int'], ['shard_set', 'int[]']], note: '<code>shard_set</code> holds the tenant\'s shuffle-shard workers.' },
      { name: 'usage_record', store: 'Columnar store / data warehouse', fields: [['tenant_id', 'uuid', 'idx'], ['hour', 'timestamptz', 'idx'], ['metric', 'requests|cpu_s|storage_gb|egress_gb'], ['quantity', 'numeric'], ['source', 'text']], note: 'Feeds cost allocation and usage billing. Platform overhead is spread by a stated rule.' }
    ],

    architecture: {
      title: 'Tenant-aware request path: token → gateway → router → cell → database',
      nodes: [
        { id: 'client', label: 'Tenant users', sub: 'acme.app.com', kind: 'client', wide: [90, 170], tall: [70, 0], tip: 'Users of many tenants hit the same domain or a tenant subdomain.' },
        { id: 'idp', label: 'Identity provider', sub: 'JWT with tenant_id', kind: 'external', wide: [280, 60], tall: [210, 0], tip: 'Login issues a signed token whose claims carry tenant id, tier and region. The client cannot change them.' },
        { id: 'onboard', label: 'Onboarding svc', sub: 'provision · offboard', kind: 'service', wide: [680, 60], tall: [350, 0], tip: 'Automates the tenant lifecycle: creates the IdP org, catalog row, schema or silo, limits and billing account.' },
        { id: 'gw', label: 'API gateway', sub: 'verify · rate-limit', kind: 'edge', wide: [280, 170], tall: [70, 105], tip: 'Verifies the JWT, strips client tenant headers, applies the per-tenant token bucket and emits usage events.' },
        { id: 'meter', label: 'Metering', sub: 'usage per tenant', kind: 'queue', wide: [90, 300], tall: [210, 105], tip: 'Usage events (requests, CPU seconds, GB) keyed by tenant id, for billing and cost attribution.' },
        { id: 'catalog', label: 'Tenant catalog', sub: 'tier · cell · region', kind: 'store', wide: [470, 60], tall: [350, 105], tip: 'The control plane: which cell, region, isolation model and limits each tenant has.' },
        { id: 'router', label: 'Tenant router', sub: 'tenant → cell', kind: 'policy', wide: [470, 170], tall: [210, 210], tip: 'Looks up the tenant\'s cell in the catalog (cached) and forwards. Moving a tenant is a catalog update.' },
        { id: 'cellA', label: 'Pool cell A', sub: 'shared app pods', kind: 'service', wide: [660, 170], tall: [70, 315], tip: 'A full copy of the stack for a few thousand basic tenants. Sets the tenant id on every DB transaction.' },
        { id: 'silo', label: 'Premium silo', sub: 'one tenant', kind: 'service', wide: [470, 300], tall: [210, 315], tip: 'Dedicated stack for a premium or regulated tenant. Same code, same pipeline, own resources.' },
        { id: 'cellB', label: 'Pool cell B', sub: 'shared app pods', kind: 'service', wide: [660, 280], tall: [350, 315], tip: 'Another cell. A failure or a noisy tenant in cell A cannot touch tenants in cell B.' },
        { id: 'dbA', label: 'Postgres A', sub: 'tenant_id + RLS', kind: 'store', wide: [870, 170], tall: [70, 420], tip: 'Pooled tables. Every query runs with app.tenant_id set; RLS policies filter rows.' },
        { id: 'siloDb', label: 'Silo database', sub: 'own DB · own region', kind: 'store', wide: [280, 300], tall: [210, 420], tip: 'Database per tenant: own backups, own encryption key, own restore point, own residency.' },
        { id: 'dbB', label: 'Postgres B', sub: 'tenant_id + RLS', kind: 'store', wide: [870, 280], tall: [350, 420], tip: 'Pooled database for cell B.' }
      ],
      edges: [
        { from: 'client', to: 'idp' },
        { from: 'client', to: 'gw' },
        { from: 'gw', to: 'meter' },
        { from: 'gw', to: 'router' },
        { from: 'router', to: 'catalog' },
        { from: 'onboard', to: 'catalog' },
        { from: 'router', to: 'cellA' },
        { from: 'router', to: 'cellB' },
        { from: 'router', to: 'silo' },
        { from: 'cellA', to: 'dbA' },
        { from: 'cellB', to: 'dbB' },
        { from: 'silo', to: 'siloDb' }
      ]
    },

    scenarios: [
      {
        id: 'path', title: 'Normal request: the tenant id travels to the database row', tone: 'ok',
        steps: [
          { text: 'A user who works at the tenant <b>acme</b> logs in. The login system (the identity provider) gives the browser a signed token, a JSON Web Token (JWT). Inside it: <code>tenant_id=acme</code>, <code>tier=basic</code>. The signature means the user cannot edit it.', status: 'correct', flow: ['client>idp'], badges: { idp: 'tenant_id=acme' } },
          { text: 'The request reaches the API gateway, the single entry point. It checks the token\'s signature. It <b>throws away any X-Tenant-Id header</b> the client sent, because a client could write anything there. It checks that acme is under its request limit, and it records one usage event for billing.', status: 'correct', flow: ['client>gw', 'gw>meter'], badges: { gw: ['bucket ok', 'ok'] } },
          { text: 'The router asks the tenant catalog where acme lives. The answer (kept in a cache) is: <b>cell A</b>, shared tables, region eu-west. A cell is one complete copy of the system that serves a group of tenants.', flow: ['gw>router', 'router>catalog'], badges: { catalog: 'acme → A' } },
          { text: 'The app in cell A opens a database transaction and first runs <code>SET LOCAL app.tenant_id = \'acme\'</code>. This tells the database which tenant the transaction works for. <code>LOCAL</code> means the setting ends with the transaction, so it cannot leak into the next request that reuses the connection.', status: 'correct', flow: ['router>cellA', 'cellA>dbA'], badges: { cellA: 'SET LOCAL' } },
          { text: 'Now even a query with no <code>WHERE</code> clause returns only acme\'s rows. The <b>row-level security (RLS) policy</b> on the table adds the filter inside the database. A developer who forgets the filter causes no harm.', status: 'fix', nodes: ['dbA'], ok: ['dbA'], badges: { dbA: ['RLS filtered', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the right design for shared tables.</b> The tenant id comes from the signed token, and the database enforces it. <b>Choose it</b> as the default for many small tenants. Never take the tenant id from a header or URL the user controls, and never rely only on filters written by hand.', status: 'choose', nodes: ['gw', 'dbA'], ok: ['gw', 'dbA'], badges: { gw: ['tenant from token', 'ok'] } }
        ]
      },
      {
        id: 'noisy', title: 'One tenant floods a shared cell (noisy neighbour)', tone: 'err',
        steps: [
          { text: 'The tenant <b>bigco</b> starts a script that sends 20 times its usual traffic into shared cell A.', status: 'problem', flow: ['client>gw', 'gw>router', 'router>cellA'], warn: ['cellA'], badges: { client: ['bigco 20×', 'warn'] } },
          { text: 'There is no limit per tenant. The app servers and the database of cell A are completely busy with bigco\'s requests, and <b>every tenant in cell A</b> gets timeouts. One customer has caused an outage for thousands.', status: 'wrong', flow: ['cellA>dbA'], err: ['cellA', 'dbA'], badges: { dbA: ['CPU 100%', 'err'] }, tone: 'err' },
          { text: 'Cell B and the premium silo are not affected, because they share nothing with cell A. The damage stops at the cell boundary. The number of tenants one failure can hurt is called the <b>blast radius</b>. Without cells it would have been every customer.', status: 'correct', nodes: ['cellB', 'silo'], ok: ['cellB', 'silo'], badges: { cellB: ['fine', 'ok'], silo: ['fine', 'ok'] } },
          { text: 'The fix: a <b>request limit per tenant</b> at the gateway (a token bucket). Above its plan\'s limit, bigco gets the answer <b>429</b> ("too many requests, try later"). Limits on jobs per tenant protect the queues and the database connections in the same way.', status: 'fix', flow: ['client>gw'], ok: ['gw'], badges: { gw: ['429 for bigco', 'ok'] } },
          { text: 'A stronger fix for later is <b>shuffle sharding</b>: give each tenant its own small random set of workers. A misbehaving tenant can then only overload its own set, and almost no other tenant has exactly the same set. Also move bigco to a larger plan or its own cell.', status: 'fix', nodes: ['router', 'catalog'], ok: ['cellA', 'dbA'], tone: 'ok' },
          { text: '<b>Per-tenant limits are required on anything shared.</b> Having none is always wrong. <b>Add cells</b> when the platform is large enough that one shared pool is too big a risk. <b>Add shuffle sharding</b> when even a limited tenant can still hurt its neighbours.', status: 'choose', nodes: ['gw', 'cellA', 'cellB'], ok: ['gw'], badges: { gw: ['limits: always', 'ok'] } }
        ]
      },
      {
        id: 'onboard', title: 'A regulated customer gets its own stack (silo)', tone: 'info',
        steps: [
          { text: 'Sales signs a regulated customer. The contract demands <b>its own database, located in the EU</b>, and its own encryption key. Shared tables cannot meet that.', status: 'problem', nodes: ['onboard'], badges: { onboard: 'tier=premium' } },
          { text: 'The onboarding service builds the silo from the same scripted template (infrastructure as code) used for every silo: a database, a key, an app deployment, limits and a login organisation. Nothing is built by hand, so this silo is identical to all the others.', status: 'correct', flow: ['onboard>catalog'], badges: { catalog: 'cell=silo-17' } },
          { text: 'The router now sends this tenant\'s traffic to its silo. The code is the same as in the shared cells. Only the place it runs is different.', status: 'correct', flow: ['client>gw', 'gw>router', 'router>silo', 'silo>siloDb'], ok: ['silo', 'siloDb'] },
          { text: 'Usage is still metered. The silo\'s full cost is recorded against this one tenant, so the company can check that the premium price covers it.', status: 'correct', flow: ['gw>meter'], ok: ['meter'], badges: { meter: 'direct cost', siloDb: ['eu-west', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose a silo</b> for tenants that are regulated, very large, or pay for dedicated resources. <b>Do not choose it for everyone</b>: each silo has a fixed monthly cost and needs its own upgrade run, which small customers do not pay for. A pool for most tenants plus silos for a few is the usual answer.', status: 'choose', nodes: ['silo', 'siloDb', 'cellA'], ok: ['silo'], badges: { silo: ['premium / regulated', 'ok'], cellA: ['everyone else', 'info'] } }
        ]
      },
      {
        id: 'migrate', title: 'Growth: one database change across 8,000 schemas', tone: 'warn',
        steps: [
          { text: 'The product grew with <b>one schema per tenant</b>: every tenant has its own copy of all 50 tables and their indexes. There are now 8,000 schemas.', nodes: ['dbA', 'dbB'], warn: ['dbA', 'dbB'], badges: { dbA: '4,000 schemas', dbB: '4,000 schemas' } },
          { text: 'Adding one column means running <code>ALTER TABLE</code> 8,000 times. At 5 seconds each, 8 at a time, that takes <b>over an hour</b>. Some schemas fail half way, so for a while tenants are on different versions of the database.', status: 'problem', nodes: ['dbA', 'dbB'], err: ['dbA'], badges: { dbA: ['schema 3,112 failed', 'err'] }, tone: 'warn' },
          { text: 'Postgres keeps a list of every table, column and index, called the <b>catalog</b>. It now holds over a million entries per database. Query planning, backups and the export tool <code>pg_dump</code> all get slower.', status: 'problem', nodes: ['dbA'], warn: ['dbA'], badges: { dbA: ['catalog bloat', 'warn'] } },
          { text: 'The fix has three parts. Make each change in two steps that old and new code can both live with (first add, later remove; this is called expand/contract). Record each tenant\'s schema version in the tenant catalog so a failed run can continue. And move the many small tenants into shared tables with row-level security.', status: 'fix', flow: ['onboard>catalog'], ok: ['catalog'], badges: { catalog: ['schema_version per tenant', 'ok'] }, tone: 'ok' },
          { text: '<b>Schema per tenant is a good choice for hundreds of mid-size tenants</b> that need their own tables or settings. <b>It is the wrong choice for thousands of small ones</b>: migrations and catalog size take over. For those, choose shared tables with row-level security, and keep schemas or silos for the few who need them.', status: 'choose', nodes: ['dbA', 'catalog'], badges: { dbA: ['hundreds: fine', 'info'] } }
        ]
      },
      {
        id: 'cellfail', title: 'A bad release reaches one cell only', tone: 'warn',
        steps: [
          { text: 'A new release is installed on <b>cell A first</b>. Cells are also used as steps of a rollout. The share of failed requests jumps to 12%.', status: 'problem', nodes: ['cellA'], err: ['cellA'], badges: { cellA: ['5xx 12%', 'err'] }, tone: 'warn' },
          { text: 'Only the tenants in cell A are affected. The release pipeline sees the errors and stops before cell B or any silo gets the new build.', status: 'correct', nodes: ['cellB', 'silo'], ok: ['cellB', 'silo'] },
          { text: 'The team puts the old version back on cell A. Because the catalog records which cell each tenant lives in, the router can also <b>move an important tenant</b> to cell B while cell A recovers.', status: 'fix', flow: ['router>catalog', 'router>cellB', 'cellB>dbB'], ok: ['cellB', 'dbB'], tone: 'ok' },
          { text: '<b>Cells did their job:</b> a bad release hurt a fraction of the customers, not all of them. <b>Choose cells</b> when an outage for every customer at once is not acceptable. The cost: some duplicated infrastructure, a router and a catalog to run, and queries across cells become hard.', status: 'choose', nodes: ['cellA', 'cellB', 'router'], ok: ['cellB'], badges: { router: ['one cell at a time', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask for each layer: <b>how much does this tenant pay, and what happens if it shares?</b> One platform usually uses several of the answers below at the same time.', status: 'choose', nodes: ['catalog'], badges: { catalog: ['per tenant, per layer', 'info'] } },
          { text: '<b>Many small tenants:</b> choose the <b>pool</b>. Shared tables with a tenant id on every row, row-level security enforced by the database, and a request limit per tenant. It is the cheapest and needs one migration run.', status: 'correct', flow: ['client>gw', 'gw>router', 'router>cellA', 'cellA>dbA'], ok: ['cellA', 'dbA'], badges: { dbA: ['shared tables + RLS', 'ok'] }, tone: 'ok' },
          { text: '<b>Regulated, very large or premium tenants:</b> choose a <b>silo</b>. Their own database, key, region and restore point, built by the same automation as everything else.', status: 'correct', flow: ['router>silo', 'silo>siloDb'], ok: ['silo', 'siloDb'], badges: { silo: ['dedicated', 'ok'] }, tone: 'ok' },
          { text: '<b>Hundreds of mid-size tenants that need their own tables:</b> a <b>schema per tenant</b> can work. Plan how you will leave it before you reach a few thousand schemas.', status: 'tradeoff', nodes: ['dbB'], warn: ['dbB'], badges: { dbB: ['schema per tenant: hundreds', 'warn'] } },
          { text: '<b>A large platform:</b> split the pool into <b>cells</b>, so that one bad release or one noisy tenant reaches only one cell.', status: 'correct', nodes: ['cellA', 'cellB', 'router'], ok: ['cellA', 'cellB'], badges: { router: ['tenant → cell', 'info'] } },
          { text: '<b>Never:</b> isolation that depends on every developer remembering <code>WHERE tenant_id = ?</code>; a tenant id taken from the client; shared resources with no limit per tenant; or a silo for every small customer. The first two leak data, the third lets one tenant take everyone down, and the last loses money.', status: 'wrong', nodes: ['gw', 'dbA'], err: ['dbA'], badges: { dbA: ['no hand-written filters only', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You run a SaaS platform with a few thousand tenants, most of them small. Each row is one decision about how much tenants share. Pick one option per row, then read the diagram, the meters and the verdict. On every meter a <b>longer, greener bar is better</b> (for cost, effort and time that means lower). The values are an illustrative model, not measurements.',
      meterHelp: {
        'Isolation (data + performance)': 'How well tenants are kept apart: nobody can read another tenant\'s data, and one busy tenant does not slow the others. A longer bar means stronger isolation, which is better.',
        'Cost per tenant (pool + RLS = 1×)': 'Infrastructure cost for one tenant, compared with the cheapest setup (shared tables with row-level security), which counts as 1×. A lower number and a longer bar are better.',
        'Ops load': 'How much work the platform team has to run this: migrations, backups, deployments. "N of everything" means one of each per tenant. A longer bar means less work, which is better.',
        'Noisy-neighbour blast radius': 'The share of tenants that slow down when one tenant floods the system. A lower percentage and a longer bar are better.',
        'Onboarding time': 'How long it takes, fully automated, to set up a new customer. Shorter time and a longer bar are better.',
        'Premium / compliance fit': 'Whether you can offer a dedicated setup to customers who are regulated or pay for it. A longer bar is better.'
      },
      controls: [
        { id: 'data', label: 'How tenant data is kept apart in the database', hint: 'The choice between pool, bridge and silo for the database layer.', type: 'seg', value: 'rls', options: [
          { v: 'rls', l: 'Shared tables + RLS (pool)', hint: 'All tenants in the same tables; the database hides other tenants\' rows with row-level security (RLS). Cheapest, and one migration run; a very large tenant can dominate a table.' },
          { v: 'schema', l: 'Schema per tenant (bridge)', hint: 'Each tenant gets its own copy of the tables on a shared database server. Clearer separation and per-tenant changes; every migration runs once per tenant, and the server still shares processor and memory.' },
          { v: 'db', l: 'Database per tenant (silo)', hint: 'Each tenant gets its own database, with its own backups, key and region. Strongest separation; highest cost, many connections and one migration run per tenant.' }] },
        { id: 'compute', label: 'How app servers are shared', hint: 'Who shares the servers that run your code.', type: 'seg', value: 'shared', options: [
          { v: 'shared', l: 'One shared pool', hint: 'All tenants use the same servers. Cheapest; a busy tenant can slow everyone unless limits stop it.' },
          { v: 'tier', l: 'One pool per plan', hint: 'Basic and premium customers run on separate groups of servers. A problem in the basic pool does not reach premium customers; costs slightly more.' },
          { v: 'tenant', l: 'Servers per tenant', hint: 'Every tenant gets its own servers. No tenant can slow another; far more expensive and much more to operate.' }] },
        { id: 'throttle', label: 'Limits on how much one tenant may use', hint: 'What stops one tenant from using all of a shared resource.', type: 'seg', value: 'none', options: [
          { v: 'none', l: 'None', hint: 'No cap. Nothing to build, and one tenant can take the whole shared pool down.' },
          { v: 'limits', l: 'Limit per tenant', hint: 'Each tenant has a maximum number of requests per second; above it the answer is 429. Simple and effective; a tenant at its limit still loads the servers it shares.' },
          { v: 'shuffle', l: 'Limit + shuffle sharding', hint: 'On top of limits, each tenant is given its own small random set of workers. A bad tenant then hurts almost nobody else; more routing logic to build and run.' }] },
        { id: 'premium', label: 'Dedicated stack (silo) for premium customers', hint: 'Whether the top plan gets its own separate setup.', type: 'seg', value: 'off', options: [
          { v: 'off', l: 'Off', hint: 'Every customer shares. Simplest; you cannot serve customers whose rules demand a dedicated setup.' },
          { v: 'on', l: 'On', hint: 'Premium customers get their own stack, built by the same automation. Lets you sell to regulated and large customers; adds some cost and operations.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(1, x));
        const dIso = { rls: 0.6, schema: 0.72, db: 0.95 }[s.data];
        const cIso = { shared: 0.35, tier: 0.6, tenant: 0.95 }[s.compute];
        const tIso = { none: 0, limits: 0.25, shuffle: 0.38 }[s.throttle];
        const iso = clamp(0.45 * dIso + 0.35 * Math.min(1, cIso + tIso) + (s.premium === 'on' ? 0.1 : 0) + 0.05);
        let cost = { rls: 1, schema: 1.3, db: 4.5 }[s.data] * { shared: 1, tier: 1.15, tenant: 3.5 }[s.compute];
        if (s.throttle === 'shuffle') cost *= 1.05;
        if (s.premium === 'on' && s.data !== 'db') cost *= 1.12;
        const ops = clamp(1 - ({ rls: 0.15, schema: 0.45, db: 0.7 }[s.data] + { shared: 0.05, tier: 0.12, tenant: 0.35 }[s.compute] + (s.throttle === 'shuffle' ? 0.08 : s.throttle === 'limits' ? 0.04 : 0) + (s.premium === 'on' ? 0.06 : 0)));
        // blast radius = share of tenants hurt by one noisy tenant
        let blast = s.compute === 'tenant' ? 0.01 : s.compute === 'tier' ? 0.5 : 1;
        if (s.throttle === 'limits') blast *= 0.25;
        if (s.throttle === 'shuffle') blast *= 0.03;
        if (s.data === 'db' && s.compute !== 'shared') blast *= 0.5;
        const blastPct = Math.max(0.1, blast * 100);
        const onboardMin = ({ rls: 1, schema: 3, db: 20 }[s.data]) + ({ shared: 0, tier: 0, tenant: 25 }[s.compute]);
        const migr = { rls: 'one run', schema: 'one run per schema', db: 'one run per database' }[s.data];
        const metrics = [
          { k: 'Isolation (data + performance)', v: iso >= 0.8 ? 'strong' : iso >= 0.55 ? 'good' : 'weak', s: iso },
          { k: 'Cost per tenant (pool + RLS = 1×)', v: cost.toFixed(1) + '×', s: clamp(1.1 - Math.log(cost) / 3), hint: 'illustrative' },
          { k: 'Ops load', v: ops >= 0.7 ? 'low' : ops >= 0.4 ? 'medium' : 'high (N of everything)', s: ops, hint: 'migrations: ' + migr },
          { k: 'Noisy-neighbour blast radius', v: '≈ ' + (blastPct < 1 ? blastPct.toFixed(1) : Math.round(blastPct)) + '% of tenants', s: clamp(1 - blastPct / 100) },
          { k: 'Onboarding time', v: '≈ ' + onboardMin + ' min', s: clamp(1 - onboardMin / 50), hint: 'automated' },
          { k: 'Premium / compliance fit', v: s.premium === 'on' || s.data === 'db' ? 'dedicated option' : 'shared only', s: s.premium === 'on' || s.data === 'db' ? 0.9 : 0.4 }
        ];
        const notes = [];
        if (s.data === 'rls') notes.push('Use <code>FORCE ROW LEVEL SECURITY</code> and let the app log in with a role that does not own the tables and has no <code>BYPASSRLS</code> right. Postgres skips the policies for table owners and superusers.');
        if (s.data === 'schema') notes.push('Schema per tenant feels isolated but all schemas share one server\'s processor, memory and catalog. Expect long migration runs and a bloated catalog past a few thousand schemas.');
        if (s.data === 'db') notes.push('Database per tenant multiplies connections (app servers × tenants) and backups. You will need a connection pooler (PgBouncer, RDS Proxy) and tooling that runs migrations across the whole fleet.');
        if (s.throttle === 'none') notes.push('With no per-tenant limits, any tenant can use up the whole shared pool. This is the most common real cause of a noisy-neighbour outage.');
        if (s.throttle === 'shuffle') notes.push('Shuffle sharding: with 8 workers and 2 per tenant there are 28 combinations, so a noisy tenant fully overlaps with only ~1 in 28 others.');
        if (s.compute === 'tenant' && s.data === 'rls') notes.push('Dedicated servers but a shared database: the database is still the shared bottleneck. Isolate the layer that actually gets overloaded.');
        if (s.premium === 'on') notes.push('Bridge by plan: the many small tenants stay pooled and cheap, premium tenants get a silo with their own limits, region and restore point.');
        let verdict;
        if (s.compute === 'tenant' && s.data === 'db' && s.premium === 'off') verdict = '⚠ <b>Good only for a few large customers; bad for many small ones.</b> A full silo for everyone gives strong isolation, but the cost per tenant and one-of-everything-per-tenant operations make small customers unprofitable. <b>To fix it:</b> pool the small tenants (shared tables + RLS, shared servers, limits) and keep silos for premium customers.';
        else if (s.throttle === 'none' && s.compute !== 'tenant') verdict = '❌ <b>Bad for any shared platform.</b> Tenants share servers and nothing limits them, so one tenant can take every other tenant down. <b>To fix it:</b> set "Limits" to "Limit per tenant" before anything else.';
        else if (s.data === 'rls' && s.throttle !== 'none' && s.compute !== 'tenant') verdict = s.premium === 'on' ? '✅ <b>Good for most SaaS products: many small customers plus a few large or regulated ones.</b> Shared tables with RLS and limits keep the small tenants cheap and safe, and premium tenants get a silo. The cost: two kinds of setup to automate and operate.' : '👍 <b>Good for a product with many small customers.</b> Cheap, and safe as long as RLS is forced. It cannot serve a customer who demands a dedicated setup. <b>To cover that:</b> turn on the premium silo when large or regulated customers arrive.';
        else if (s.data === 'schema') verdict = '⚠ <b>Fine for hundreds of tenants, bad for thousands.</b> Past a few thousand schemas, migration time and catalog size take over. <b>To fix it:</b> plan a move to shared tables with RLS for small tenants, or silos for the few large ones.';
        else verdict = '👍 <b>Workable, but expensive.</b> The isolation is sound; the question is money. Compare the cost per tenant with the price of your cheapest plan. <b>If it does not fit:</b> pool the database or the servers for small tenants.';
        const target = s.premium === 'on' ? 'silo' : 'cellA';
        const flow = ['client>gw', 'gw>router', 'router>' + target, target === 'silo' ? 'silo>siloDb' : 'cellA>dbA'];
        return {
          metrics, verdict, notes, flow,
          labels: {
            dbA: { label: 'Postgres A', sub: { rls: 'tenant_id + RLS', schema: 'schema per tenant', db: 'DB per tenant' }[s.data] },
            cellA: { label: 'Pool cell A', sub: { shared: 'shared app pods', tier: 'pods per tier', tenant: 'pods per tenant' }[s.compute] },
            gw: { label: 'API gateway', sub: { none: 'no tenant limits', limits: 'token bucket / tenant', shuffle: 'limits + shuffle' }[s.throttle] }
          },
          hide: s.premium === 'on' || s.data === 'db' ? [] : ['silo', 'siloDb'],
          hot: [target], err: s.throttle === 'none' && s.compute !== 'tenant' ? ['cellA'] : [], ok: iso >= 0.8 ? ['dbA'] : [],
          warn: s.data === 'schema' ? ['dbA'] : [],
          badges: { cellA: [blastPct < 5 ? 'blast ≈ ' + blastPct.toFixed(1) + '%' : 'blast ≈ ' + Math.round(blastPct) + '%', blastPct < 5 ? 'ok' : blastPct < 40 ? 'warn' : 'err'] }
        };
      }
    },

    widget: {
      title: 'Noisy neighbour lab + row-level security demo',
      caption: 'Twelve tenants (T1 to T12) share eight workers, the servers that do the work. Each tile shows how long that tenant\'s requests take: green is normal, red is slow. Try this order. <b>1.</b> Tap <b>T5</b> to make it send 10 times its normal traffic: with everything shared, all the other tenants turn slow. That is the noisy-neighbour problem. <b>2.</b> Turn on <b>Limit per tenant</b>: T5 is cut back (it gets 429 answers) and the others recover. <b>3.</b> Turn the limit off and turn on <b>Shuffle sharding</b>: each tenant now uses only 2 of the 8 workers, so T5 hurts only the few tenants that share a worker with it. <b>4.</b> Switch the model to <b>Silo for all</b>: nobody is affected, and the cost bar shows the price. The log tells you after each step whether the result is good or bad. In the lower box, pick a tenant: the same <code>SELECT</code> with no filter returns only that tenant\'s rows, because the database applies row-level security (RLS). Then press <b>Connect as table owner</b> to see the one mistake that switches the protection off.'
    },

    realWorld: {
      intro: 'The vocabulary comes from AWS\'s SaaS guidance; the hard lessons come from companies that run thousands to millions of tenants. Isolation, routing and noisy-neighbour control are recurring themes.',
      timeline: [
        { when: '2008', who: 'Salesforce', title: 'One shared schema, keyed by OrgID', text: 'Salesforce describes its platform as <b>multitenant and metadata-driven</b>: one shared database and schema, every tenant-specific row carries an <b>OrgID</b>, and per-org metadata tables (objects, fields) define each tenant\'s customisations. Craig Weissman\'s QCon 2008 talk adds that tables are hash-partitioned by OrgID with no runtime DDL.', src: 0 },
        { when: '2016', who: 'Citus Data', title: 'Shard by tenant id, co-locate everything', text: 'Citus recommends distributing every table by the <b>tenant id</b> column so a tenant\'s rows across tables live on the same node. Per-tenant queries and joins route to one shard; primary and foreign keys include the tenant id.', src: 2 },
        { when: '2016+', who: 'AWS Builders\' Library', title: 'Shuffle sharding in Route 53', text: 'Route 53 assigns each hosted zone <b>4 of 2,048</b> virtual name servers. With so many combinations, two domains almost never share the same set, so an attack on one domain affects very few others. AWS published the Infima library with implementations.', src: 3 },
        { when: 'c. 2020', who: 'AWS SaaS Factory', title: 'Tenant isolation strategies whitepaper', text: 'AWS defines <b>silo, pool and bridge</b> isolation and argues isolation must be enforced by infrastructure and policies (for example IAM scoped by tenant), not just by application code.', src: 4 },
        { when: '2020+', who: 'AWS Well-Architected', title: 'SaaS Lens', text: 'The SaaS Lens frames silo (dedicated resources), pool (shared resources) and bridge (a mix, often per microservice), and lists tenant isolation, onboarding, metering and tiering as core design areas.', src: 5 },
        { when: 'c. 2020', who: 'AWS Database Blog', title: 'Multi-tenant isolation with Postgres RLS', text: 'AWS shows pooled Postgres tables protected by RLS policies on a session variable, and warns that table owners bypass policies unless the table uses <b>FORCE ROW LEVEL SECURITY</b>.', src: 6 },
        { when: 'n.d.', who: 'Atlassian', title: 'Tenant Context Service', text: 'Atlassian\'s TCS serves tenant metadata to every Cloud product with targets of <b>4–5 nines</b>. To limit blast radius and noisy neighbours it groups tenants into smallish <b>shards</b>, deployed in all Cloud regions.', src: 8 },
        { when: 'Aug 2023', who: 'Slack', title: 'Migration to a cellular architecture', text: 'After availability-zone incidents, Slack rebuilt its critical services as <b>cells per AZ</b>, so traffic can be drained away from a failing cell. InfoQ reports the migration took about 1.5 years.', src: 9 },
        { when: 'ongoing', who: 'Microsoft Azure', title: 'Multitenant guidance and deployment stamps', text: 'Azure\'s Architecture Center describes <b>deployment stamps</b> (copies of the stack for one tenant or a group) as the main lever between isolation and cost, and warns that shared compute and databases invite noisy neighbours.', src: 11 }
      ],
      lessons: [
        'Pick a tenancy model <b>per layer and per tier</b>. Pure silo and pure pool are both rare at scale; bridge is the norm.',
        'Enforce isolation where a single bug cannot bypass it: <b>database policies and scoped credentials</b>, not just code reviews.',
        'Contain blast radius with <b>cells</b> and <b>shuffle sharding</b>, and stop noisy tenants at the edge with per-tenant limits.',
        'The control plane (tenant catalog, onboarding, metering) is a product of its own. Without it, every tenant becomes a snowflake.'
      ],
      sources: [
        { title: 'Platform Multitenant Architecture', url: 'https://architect.salesforce.com/fundamentals/platform-multitenant-architecture', pub: 'Salesforce Architects' },
        { title: 'The Magic Behind Multi-Tenancy (slides)', url: 'https://qconsf.com/sf2008/dl/qcon-sanfran-2008/slides_/CraigWeissmann_The_Magic_Behind_Multi_Tenancy.pdf', pub: 'Craig Weissman, QCon SF 2008' },
        { title: 'Scaling out relational data models, and SQL, through co-location', url: 'https://www.citusdata.com/blog/2016/12/22/scaling-out-sql-with-colocation/', pub: 'Citus Data, 2016' },
        { title: 'Workload isolation using shuffle-sharding', url: 'https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding', pub: 'AWS Builders\' Library' },
        { title: 'SaaS Tenant Isolation Strategies: the bridge model', url: 'https://docs.aws.amazon.com/whitepapers/latest/saas-tenant-isolation-strategies/the-bridge-model.html', pub: 'AWS whitepaper' },
        { title: 'Silo, pool, and bridge models (SaaS Lens)', url: 'https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/bridge-model.html', pub: 'AWS Well-Architected SaaS Lens' },
        { title: 'Multi-tenant data isolation with PostgreSQL Row Level Security', url: 'https://aws.amazon.com/blogs/database/multi-tenant-data-isolation-with-postgresql-row-level-security', pub: 'AWS Database Blog' },
        { title: 'Row Security Policies', url: 'https://www.postgresql.org/docs/18/ddl-rowsecurity.html', pub: 'PostgreSQL 18 documentation' },
        { title: 'Scaling a multi-region low-latency service on AWS (Tenant Context Service)', url: 'https://www.atlassian.com/engineering/aws-scaling-multi-region-low-latency-service', pub: 'Atlassian Engineering' },
        { title: 'Slack\'s Migration to a Cellular Architecture', url: 'https://slack.engineering/slacks-migration-to-a-cellular-architecture/', pub: 'Slack Engineering, Aug 2023' },
        { title: 'Slack cell-based architecture', url: 'https://www.infoq.com/news/2024/01/slack-cell-based-architecture', pub: 'InfoQ, Jan 2024' },
        { title: 'Architectural approaches for a multitenant solution', url: 'https://learn.microsoft.com/azure/architecture/guide/multitenant/approaches/overview', pub: 'Microsoft Azure Architecture Center' },
        { title: 'Deployment Stamps pattern', url: 'https://learn.microsoft.com/azure/architecture/patterns/deployment-stamp', pub: 'Microsoft Azure Architecture Center' },
        { title: 'Multi-tenant Applications (Citus docs)', url: 'https://docs.citusdata.com/en/stable/use_cases/multi_tenant.html', pub: 'Citus documentation' }
      ]
    },

    tradeoffs: {
      headers: ['Data model', 'Isolation', 'Cost & ops', 'Limits', 'Pick when…'],
      rows: [
        ['<b>Shared tables + tenant_id + row-level security (RLS)</b> (pool)', 'Logical: a database policy hides other tenants\' rows. Performance is shared.', 'Cheapest. <b>One</b> migration, one backup.', 'Restoring one tenant means a filtered export. One big tenant can dominate a table.', 'Many small tenants. The default for most software-as-a-service (SaaS) products.'],
        ['<b>Schema per tenant</b> (bridge)', 'Each tenant has its own namespace, but they share the same cluster\'s CPU and memory.', 'Moderate. Every migration runs once per schema (N times).', 'Past a few thousand schemas the system catalog bloats and <code>pg_dump</code> gets slow. Easy to get <code>search_path</code> wrong.', 'Hundreds of mid-size tenants that each need some customisation.'],
        ['<b>Database per tenant</b> (silo)', 'Strong: each tenant has its own database, keys, backups and region.', 'Highest. Connections multiply by the number of tenants. Needs tooling to run a fleet of databases.', 'Too many connections without a connection pooler. N migrations. Each idle tenant still costs money.', 'Premium, regulated or very large tenants.'],
        ['<b>Full stack per tenant</b> (silo)', 'Strongest: each tenant has its own compute, network and database.', 'Infrastructure and deploys per tenant. Automation is a must.', 'Stacks drift apart into one-off "snowflakes" unless one pipeline deploys them all.', 'A contract or regulator demands it. Few, large tenants.'],
        ['<b>Cells</b> (a pool per cell)', 'A failure reaches only one cell (its blast radius).', 'Some parts are copied in every cell. Needs a router and a tenant catalog.', 'Queries across cells, and moving a tenant to another cell, are hard.', 'A platform so big that one shared pool is too much risk.']
      ]
    },

    failures: [
      { f: '<b>Cross-tenant data leak</b> from a missing filter or a cached object keyed without tenant id', detect: 'Automated isolation tests that log in as tenant A and try B\'s ids. Audit logs comparing rows returned with the session\'s tenant. Reviews of cache keys.', fix: 'Row-level security with FORCE. The tenant id in every cache key and object-storage prefix. For silos, credentials scoped to one tenant (one identity and access management (IAM) role per tenant).' },
      { f: '<b>RLS silently bypassed</b>: app connects as table owner, superuser or BYPASSRLS role', detect: 'A continuous integration (CI) check that <code>relforcerowsecurity</code> is true and the app role lacks BYPASSRLS. A test that a query with no tenant set returns 0 rows.', fix: 'Separate roles for migrations (the owner) and for the running app. <code>FORCE ROW LEVEL SECURITY</code>. Fail closed (return nothing) when <code>app.tenant_id</code> is unset.' },
      { f: '<b>Tenant context leaks between requests</b> via pooled connections or thread-locals', detect: 'Requests logged with a tenant different from the one in the token. Cross-tenant tests that fail only sometimes, under load.', fix: 'Set the tenant per transaction with <code>SET LOCAL</code> or <code>set_config(..., true)</code>, never with a session-wide <code>SET</code>. Clear thread-locals in a <code>finally</code> block.' },
      { f: '<b>Noisy neighbour</b> saturates a shared DB or queue', detect: 'Dashboards of 99th-percentile latency (p99) and resource use per tenant. The top tenants by CPU and disk input/output (IO), from <code>pg_stat_statements</code> tagged by tenant.', fix: 'Rate limits and concurrency caps per tenant. Shuffle sharding. Move heavy tenants to their own tier or cell.' },
      { f: '<b>Migration stalls half way</b> across N schemas or databases', detect: 'The catalog records each tenant\'s schema version. A dashboard shows tenants that are behind.', fix: 'Expand-then-contract migrations that work with mixed versions. Migration runners that are safe to repeat and can resume. Run in batches (waves).' },
      { f: '<b>Unattributed cost</b>: nobody knows which tenants lose money', detect: 'Track the share of spend with no tenant or tier tag, and a profit-margin report per plan.', fix: 'Meter usage per tenant at the gateway and workers. Tag silo resources with the tenant id. Split shared cost by a stated driver (for example CPU seconds).' },
      { f: '<b>Offboarding leaves data behind</b> in backups, caches, search indexes or logs', detect: 'A deletion checklist per data store, each item with a verified timestamp.', fix: 'Encryption keys per tenant that you can destroy, making the data unreadable (crypto-shredding). An automated deletion workflow that keeps evidence.' }
    ],

    interview: [
      { q: 'Define silo, pool and bridge. Who uses these terms?', a: 'They come from Amazon Web Services (AWS) guidance for software-as-a-service (SaaS): the SaaS Lens and the Tenant Isolation Strategies whitepaper. <b>Silo</b>: a tenant gets dedicated resources. <b>Pool</b>: tenants share resources and are separated logically. <b>Bridge</b>: a mix, chosen per layer or per service (e.g. pooled compute, siloed database). A common misreading: the choice is not made once for the whole product. It is made <b>per layer and per tier</b>.', lvl: 'core' },
      { q: 'How would you isolate tenant data in a shared Postgres database?', a: 'Put <code>tenant_id</code> on every tenant table, and make it the first column of every primary key and index. Enable <b>row-level security</b> (RLS), with a policy <code>USING (tenant_id = current_setting(\'app.tenant_id\')::uuid)</code> and the same <code>WITH CHECK</code>. Add <code>FORCE ROW LEVEL SECURITY</code>, because table owners skip policies otherwise. Connect as a role without <code>BYPASSRLS</code>. Set the tenant per transaction with <code>SET LOCAL</code>. The <code>WHERE tenant_id</code> filter in the application is then a second line of defence, not the only one.', fu: 'What happens if app.tenant_id is unset?', lvl: 'core' },
      { q: 'Where does the tenant id come from, and how does it reach the database?', a: 'From a <b>verified token claim</b> issued by the identity provider at login, never from a header, path or body the client controls. The gateway verifies the JSON Web Token (JWT) and removes any tenant headers the client sent. A filter puts the tenant in a context that lives for one request. The data layer sets it on the database transaction (<code>SET LOCAL app.tenant_id</code>) and clears it at the end. Background jobs carry the tenant in the message and set it the same way.', lvl: 'core' },
      { q: 'Compare schema-per-tenant with shared tables plus RLS.', a: 'Schema per tenant gives a clear namespace and makes exporting one tenant easy. But every migration runs N times, and the system catalog grows with every schema, which slows query planning, <code>pg_dump</code> and backups. Tenants still share CPU and memory. Shared tables plus row-level security (RLS) have one schema, one migration and the most tenants per server. But they need RLS discipline and a plan for restoring one tenant. Rule of thumb: schemas work for hundreds of tenants; for thousands, pool with RLS and silo the few who need more.', lvl: 'core' },
      { q: 'What is a noisy neighbour and how do you mitigate it?', a: 'A tenant whose load slows down the other tenants on shared resources. Defend in layers. <b>Rate limits and quotas per tenant</b> at the gateway (a token bucket keyed by tenant, answering 429 with Retry-After). <b>Concurrency limits per tenant</b> on queues and database connection pools. <b>Shuffle sharding</b>, so any two tenants share few workers. <b>Cells</b>, to cap how far a problem spreads (the blast radius). And tiers, so heavy tenants pay for their own capacity. Measure the 99th-percentile latency (p99) per tenant to prove it works.', lvl: 'core' },
      { q: 'Explain shuffle sharding with numbers.', a: 'Instead of assigning each tenant to one of k shards, give each tenant a random <b>combination</b> of h workers out of n. With n = 8 and h = 2 there are C(8,2) = 28 combinations, so a bad tenant fully overlaps with roughly 1 in 28 others. Plain sharding into 4 shards puts it with 1 in 4. Clients retry on the other worker of their pair. Amazon Web Services (AWS) Route 53 uses 4 of 2,048 virtual name servers per domain, which makes full overlap practically impossible.', fu: 'Why does it need retries to work?', lvl: 'deep' },
      { q: 'You have 20,000 tenants on database-per-tenant. What breaks first?', a: '<b>Connections</b>: every app pod keeps a pool per database, so pods × tenants × pool size grows far past Postgres limits. You need a connection pooler (PgBouncer or Amazon Relational Database Service (RDS) Proxy) and pools that open only when needed. <b>Migrations</b>: 20,000 runs, partial failures, mixed versions. <b>Cost</b>: minimum instance size per idle tenant. <b>Ops</b>: monitoring, backups and upgrades × 20,000. Typical fix: pack small tenants into pooled databases and keep silos for premium.', lvl: 'deep' },
      { q: 'How do you attribute cost per tenant in a pooled system?', a: 'Meter usage per tenant at the gateway and workers: requests, CPU seconds, storage GB and egress (data sent out). Store hourly usage records. Split each shared cost by its <b>driver</b>: compute by CPU seconds, storage by GB. Silo resources are tagged and charged directly. Leftover platform overhead is spread by a stated rule. Compare cost per tenant with the plan price to find unprofitable tiers.', lvl: 'core' },
      { q: 'How do you restore one tenant\'s data without rolling back everybody?', a: 'Silo: restore that tenant\'s database to a point in time. Pool: restore a snapshot into a <b>side database</b>, extract the tenant\'s rows (<code>WHERE tenant_id = ?</code>), and merge them back with conflict rules, or provide per-tenant logical exports. Design the keys (universally unique identifiers (UUIDs) scoped to the tenant) so a restore cannot collide with other tenants. Test it: per-tenant restore is a feature customers ask about in security reviews.', lvl: 'deep' },
      { q: 'A large customer demands its data stay in the EU. How do you design for that?', a: 'Make <b>region a tenant attribute</b> in the catalog, and deploy cells per region. The router sends the tenant to a cell in its region (here the European Union, EU). Data, backups and logs stay there. Global services (login, billing) hold only minimal data or have regional copies. Silo the tenant if they also want their own keys. Write it into the data processing agreement (DPA). Moving an existing tenant is a data migration with a cutover, so offer it at onboarding.', lvl: 'deep' },
      { q: 'What are cells, and how do they relate to multi-tenancy?', a: 'A cell is a complete, independent copy of the stack serving a subset of tenants. The router maps tenant → cell from a catalog. Cells cap the blast radius of failures, bad deploys and noisy tenants to one cell, and double as deployment waves. Slack moved to cells per availability zone (2023). Costs: duplication, a routing layer, and hard cross-cell features.', lvl: 'core' },
      { q: 'Behavioural: tell me about a time you changed a tenancy model.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation:</b> our business-to-business (B2B) product ran schema-per-tenant with 3,500 schemas. A release migration took 4 hours and failed on 60 schemas. <b>Task:</b> make releases safe without a big-bang rewrite. <b>Action:</b> I wrote an architecture decision record (ADR) proposing pooled tables with row-level security (RLS) for basic tenants, and silos for the 12 enterprise ones. I built isolation tests first. Then we moved tenants in waves, with each tenant\'s schema version recorded in the catalog. <b>Result:</b> Migrations dropped to one 10-minute run, database cost fell about 40%, and we had zero cross-tenant incidents in the following year.', lvl: 'core' }
    ],

    code: [
      {
        title: 'Postgres 15+: pooled table with forced row-level security', lang: 'sql',
        code: `-- Runtime role: not the owner, no BYPASSRLS, no superuser.
CREATE ROLE app_rt LOGIN PASSWORD :'pw' NOBYPASSRLS;

CREATE TABLE invoice (
  tenant_id  uuid        NOT NULL,
  invoice_id uuid        NOT NULL DEFAULT gen_random_uuid(),
  customer   text        NOT NULL,
  amount     numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, invoice_id)          -- tenant leads every key
);
CREATE INDEX ON invoice (tenant_id, created_at);

ALTER TABLE invoice ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice FORCE  ROW LEVEL SECURITY;  -- owner is filtered too

-- Unset, current_setting(..., true) is NULL in a new session, but '' (empty) once
-- an earlier transaction on the same pooled connection used it. nullif() turns ''
-- into NULL (''::uuid would be an error). NULL = x is never true: no tenant, no rows.
CREATE POLICY tenant_isolation ON invoice
  USING      (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON invoice TO app_rt;

-- Per transaction, from the app:
BEGIN;
SELECT set_config('app.tenant_id', 'a1b2c3d4-0000-4000-8000-000000000001', true); -- = SET LOCAL
SELECT count(*) FROM invoice;   -- only this tenant's rows
COMMIT;                          -- setting is gone; pooled connection is clean`,
        note: '<code>set_config(name, value, true)</code> is the function form of <code>SET LOCAL</code> and accepts a bind parameter, which <code>SET</code> does not. Superusers and BYPASSRLS roles still skip policies even with FORCE, so never run the app as one.'
      },
      {
        title: 'Java 21 / Spring Boot 3: tenant from JWT, set per transaction', lang: 'java',
        code: `// 1) Request scope: tenant comes from the verified JWT, never from a header.
@Component
class TenantFilter extends OncePerRequestFilter {
  protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res,
                                  FilterChain chain) throws ServletException, IOException {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth instanceof JwtAuthenticationToken jwt) {
      TenantContext.set(UUID.fromString(jwt.getToken().getClaimAsString("tenant_id")));
    }
    try { chain.doFilter(req, res); } finally { TenantContext.clear(); }
  }
}

final class TenantContext {
  private static final ThreadLocal<UUID> CURRENT = new ThreadLocal<>();
  static void set(UUID t) { CURRENT.set(t); }
  static UUID require() {
    var t = CURRENT.get();
    if (t == null) throw new IllegalStateException("no tenant in context");
    return t;
  }
  static void clear() { CURRENT.remove(); }
}

// 2) Data layer: every unit of work runs in a tx that first sets app.tenant_id.
@Component
class TenantTx {
  private final TransactionTemplate tx; private final JdbcClient jdbc;
  TenantTx(PlatformTransactionManager tm, JdbcClient jdbc) {
    this.tx = new TransactionTemplate(tm); this.jdbc = jdbc;
  }
  <T> T run(Supplier<T> work) {
    return tx.execute(status -> {
      jdbc.sql("SELECT set_config('app.tenant_id', ?, true)")   // SET LOCAL
          .param(TenantContext.require().toString()).query().singleValue();
      return work.get();       // same connection, same transaction
    });
  }
}

// Usage: List<Invoice> l = tenantTx.run(() -> invoiceRepo.findAll());`,
        note: 'Because the setting is transaction-local, a pooled connection never carries one tenant into the next request. Hibernate 6 also offers <code>@TenantId</code> on an entity field, which adds the tenant filter and fills it on insert from a <code>CurrentTenantIdentifierResolver</code>; keep RLS underneath as the safety net for native SQL and other clients.'
      },
      {
        title: 'Python 3.11: allocate shared cost per tenant by driver', lang: 'python',
        code: `from collections import defaultdict
from dataclasses import dataclass

@dataclass(frozen=True)
class Usage:
    tenant: str
    cpu_s: float      # CPU seconds this month
    storage_gb: float # average GB stored
    requests: int

def allocate(shared: dict[str, float], usage: list[Usage],
             direct: dict[str, float]) -> dict[str, float]:
    """shared: cost pool -> $, e.g. {'compute': 42_000, 'storage': 9_000, 'gateway': 3_000}.
    Each pool is split by its driver; silo costs in 'direct' are added as-is."""
    drivers = {'compute': 'cpu_s', 'storage': 'storage_gb', 'gateway': 'requests'}
    cost: dict[str, float] = defaultdict(float)
    for pool, amount in shared.items():
        field = drivers[pool]
        total = sum(getattr(u, field) for u in usage) or 1.0
        for u in usage:
            cost[u.tenant] += amount * getattr(u, field) / total
    for tenant, amount in direct.items():
        cost[tenant] += amount
    return dict(cost)

usage = [Usage('acme', 9e5, 120, 4_000_000), Usage('bigco', 6e6, 900, 30_000_000),
         Usage('tiny', 2e4, 2, 80_000)]
costs = allocate({'compute': 42_000, 'storage': 9_000, 'gateway': 3_000},
                 usage, direct={'bigco': 2_500})          # bigco has a silo DB
plan_price = {'acme': 4_000, 'bigco': 30_000, 'tiny': 49}
for t, c in sorted(costs.items(), key=lambda kv: -kv[1]):
    print(f'{t:6} cost \${c:>10,.0f}  margin {1 - c / plan_price[t]:6.0%}')`,
        note: 'The choice of driver is a policy decision: write it down, because it changes which tenants look unprofitable. Unattributed platform overhead should be a visible line, not hidden in the drivers.'
      }
    ],

    related: ['iam-oauth-oidc', 'reliability-math', 'finops', 'api-design', 'data-privacy', 'sd:rate-limiter', 'sd:api-gateway']
  });
})();
