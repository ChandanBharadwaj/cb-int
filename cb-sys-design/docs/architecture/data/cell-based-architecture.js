(function () {
  // n choose k, exact for the small values used here
  function comb(n, k) {
    n = Math.round(n); k = Math.round(k);
    if (k < 0 || k > n) return 0;
    k = Math.min(k, n - k);
    let r = 1;
    for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return Math.round(r);
  }
  const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(1) + ' B' : x >= 1e6 ? (x / 1e6).toFixed(1) + ' M' : Math.round(x).toLocaleString('en-US'));
  const pct = (x) => (x >= 0.1 ? (x * 100).toFixed(1) : x >= 0.001 ? (x * 100).toFixed(2) : (x * 100).toPrecision(2)) + '%';

  SD.register({
    slug: 'cell-based-architecture',
    domain: 4,
    title: 'Cell-Based Architecture',
    examples: 'AWS, Slack, DoorDash',
    tagline: 'Run <b>many complete copies</b> of your whole system, called cells. A thin <b>cell router</b> sends each customer to one cell, so a crash, a bad release or a harmful request hurts <b>1/N of customers</b> (one cell out of N), not all of them.',
    tldr: {
      problem: 'Most services run as one shared system (one <b>stack</b>: servers, queues and a database) that every customer uses. Then one failure can hurt everyone. The share of customers hurt by one failure is called the <b>blast radius</b>, and here it is 100%. A bad release, a wrong configuration, one customer that overloads the system or a full database takes <b>every customer</b> down together. The stack also keeps growing past any size anyone has tested.',
      idea: 'Split the workload into <b>cells</b>. Each cell is a full, independent copy of the service (servers, queues, database) with a <b>fixed maximum size</b>. One value in every request, the <b>partition key</b> (usually the customer\'s ID, called the tenant ID), decides which cell a customer lives in. A thin <b>router</b> forwards each request to that cell. A separate management system, the <b>control plane</b>, creates cells and moves customers between them.',
      insight: 'Cells are walls around whole copies of the system, like the watertight walls (<b>bulkheads</b>) in a ship. They limit failures that spare servers cannot: a bug, a bad release or a harmful request reaches every identical server, but it does not reach another cell. The price is a router that everyone shares, work across cells that gets harder, and N copies of everything to run.',
      numbers: [
        { v: '1 / N', l: 'share of customers hit when one of N equal cells fails (math)' },
        { v: 'C(8,2) = 28', l: 'ways to pick 2 workers out of 8, written C(8,2). Give each customer its own pair (shuffle sharding) and two customers rarely share both (math)' },
        { v: '2,048', l: 'virtual name servers that Route 53, the Domain Name System (DNS) service of Amazon Web Services (AWS), shuffles customers across (AWS Builders\' Library)' }
      ]
    },

    intro: {
      what: 'A service normally runs as one <b>stack</b>: a load balancer, a group of identical application servers (replicas), queues and a database (DB). Every customer uses the same stack. A customer of such a shared service is called a <b>tenant</b>. Extra replicas protect you when one machine dies, because another identical machine takes over.<br><br>Some failures are not stopped by extra replicas. A release with a bug, a wrong configuration, or a <b>poison request</b> (a request that crashes or overloads whatever handles it) hits every replica, because every replica is the same. These failures <b>follow the traffic</b>. The share of customers hurt by one failure is the <b>blast radius</b>. For one shared stack it is 100%.<br><br>A <b>cell</b> is a complete, independent copy of the service: its own application servers, queues and database, with a fixed maximum size. A <b>cell-based architecture</b> runs many cells side by side and gives each customer a home in exactly one of them. The value that decides the home is the <b>partition key</b>, usually the tenant ID. A small <b>cell router</b> in front reads the key from each request and forwards the request to the right cell.<br><br>The main idea: <b>a failure stops at the wall of its cell.</b> With N equal cells, a crash, a bad release or a poison request hurts about 1/N of customers. With 20 cells that is 5%. Cells also give you a safe way to release: put the new version on one cell first, watch it, then continue.<br><br>Two more terms. The <b>data plane</b> is the part that serves customer requests: the router and the cells. The <b>control plane</b> is the management system that creates cells, places customers and moves them. The data plane must keep working when the control plane is down. This property is called <b>static stability</b>.<br><br>Why it matters: it turns "everyone is down" into "a small, known group is down". The price is real. The router is shared by all cells, so it must stay very simple. Anything that needs data from many cells gets harder. And you run N copies of everything, which only works with automation.',
      analogy: {
        icon: '🚢',
        title: 'Watertight compartments in a ship',
        text: 'A ship\'s hull is divided by walls called bulkheads. If one compartment floods, the walls stop the water and the ship stays afloat. Cells do the same for software: a failure fills one cell and stops at its wall. The comparison breaks down in one place: a ship has no router. In software, the thing that sends customers to their cell is shared by all of them, so it must be very simple and very reliable.'
      },
      problem: 'A service has 200,000 customers on one shared stack of 60 identical servers. The team ships release v42, which has a memory leak (it slowly uses up memory until the server restarts).<br><br><b>On one shared stack:</b> the release goes to all 60 servers. Within an hour every server is restarting and all 200,000 customers see errors. More servers or more data centres would not have helped: the bug was on all of them.<br><b>With 20 cells:</b> each cell holds about 10,000 customers. The release goes to one cell first. That cell starts failing, its alarm stops the rollout, and 10,000 customers (5%) had a bad half hour. The other 190,000 never ran v42.<br><br>The question this page answers is <b>how do you make sure one failure can only ever hurt a small, known fraction of customers?</b>',
      story: [
        {
          stage: 'naive',
          title: 'One shared stack for everyone',
          text: 'All customers use the same load balancer, the same group of servers and the same database. It is the cheapest thing to build and to run, and extra replicas protect against a dead machine. <b>This works until</b> a failure arrives that is the same on every replica, such as a bad release or one customer\'s heavy query.',
          scene: {
            nodes: [
              { id: 'u', label: 'All customers', sub: 'tenants A…Z', kind: 'client', at: [210, 0] },
              { id: 'app', label: 'Service fleet', sub: '60 replicas', kind: 'service', at: [210, 110] },
              { id: 'db', label: 'Shared DB', sub: 'one big cluster', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'db' }],
            flow: ['u>app', 'app>db'],
            badges: { app: ['one stack', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'One bad release, everyone is down',
          text: 'A bad release, a poison request or one tenant\'s heavy query reaches every replica, because every replica is the same. Extra replicas do not help against a failure that <b>follows the traffic</b>. <b>This is the problem:</b> the blast radius is 100%, so every customer is down at the same moment.',
          scene: {
            nodes: [
              { id: 'u', label: 'All customers', sub: 'all see errors', kind: 'client', at: [210, 0] },
              { id: 'app', label: 'Service fleet', sub: 'bad release v42', kind: 'service', at: [210, 110] },
              { id: 'db', label: 'Shared DB', sub: 'connections full', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'db' }],
            flow: ['u>app', 'app>db'],
            err: ['app', 'db'], warn: ['u'],
            badges: { app: ['100% down', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Many small copies behind a router',
          text: 'Split the stack into cells. Each customer lives in one cell, and the router sends requests there. Release to one cell first. When cell 2 breaks, only its customers notice. <b>This is the fix because</b> the other cells never receive the bad release or the bad request, so the damage is 1/3 here and 1/N in general. <b>Choose otherwise</b> for a small product or team: N copies of everything cost real money and work, so start with one stack and per-customer limits.',
          scene: {
            nodes: [
              { id: 'u', label: 'All customers', sub: 'tenant ID in request', kind: 'client', at: [210, 0] },
              { id: 'r', label: 'Cell router', sub: 'tenant → cell', kind: 'edge', at: [210, 110] },
              { id: 'c1', label: 'Cell 1', sub: 'app + DB', kind: 'compute', at: [70, 220] },
              { id: 'c2', label: 'Cell 2', sub: 'bad release', kind: 'compute', at: [210, 220] },
              { id: 'c3', label: 'Cell 3', sub: 'app + DB', kind: 'compute', at: [350, 220] }
            ],
            edges: [{ from: 'u', to: 'r' }, { from: 'r', to: 'c1' }, { from: 'r', to: 'c2' }, { from: 'r', to: 'c3' }],
            flow: ['u>r', ['r>c1', 'r>c2', 'r>c3']],
            ok: ['c1', 'c3'], err: ['c2'],
            badges: { c2: ['1/3 affected', 'warn'], c1: ['healthy', 'ok'] }
          }
        }
      ],
      usedBy: ['AWS services (described in the Well-Architected cell whitepaper)', 'Amazon Route 53 (shuffle sharding)', 'Slack (zone-level cells)', 'DoorDash (cells of Kubernetes clusters)', 'Azure "deployment stamps" pattern', 'Salesforce instances'],
      whenToUse: [
        'An outage for everyone at once is <b>unacceptable</b>, and you can accept an outage for a small slice',
        'There is a <b>natural partition key</b> (tenant, account, workspace) and most requests touch one key only',
        'The system is large enough that one shared stack is past any size you can <b>load-test</b>'
      ],
      whenNot: [
        'Small product or small team: N copies of everything is real cost. Start with good <a href="multi-tenancy.html">multi-tenancy</a> limits and quotas',
        'Most requests need data from <b>many customers at once</b> (a social graph, a global marketplace search): no clean key means constant cross-cell calls',
        'You only need to survive a region loss: that is <a href="disaster-recovery.html">disaster recovery</a> and <a href="../../system-design/systems/multi-region.html">multi-region</a> design. Cells help with bugs and overload, not geography'
      ],
      glossary: [
        { term: 'Stack', def: 'Everything needed to run the service: load balancer, application servers, queues, caches and database.' },
        { term: 'Tenant', def: 'One customer (a company, account or workspace) of a service that many customers share.' },
        { term: 'Replica', def: 'One of several identical copies of a server. Replicas protect against a dead machine, not against a bug they all contain.' },
        { term: 'Cell', def: 'A complete, independent copy of the service with its own servers and data, serving a fixed subset of customers.' },
        { term: 'Partition key', def: 'The value in a request, usually the tenant or account ID, that decides which cell handles the request.' },
        { term: 'Cell router', def: 'The thin shared layer that maps a partition key to a cell and forwards the request, and does nothing else.' },
        { term: 'Blast radius', def: 'The share of customers or requests affected by one failure. Smaller is better.' },
        { term: 'Poison request', def: 'A request that crashes or overloads whatever handles it. Retrying it elsewhere spreads the damage.' },
        { term: 'Noisy neighbour', def: 'A tenant whose heavy load slows down the other tenants that share the same servers.' },
        { term: 'Control plane', def: 'The global management system that creates cells, places tenants, moves them and rolls out releases.' },
        { term: 'Data plane', def: 'The part that serves customer requests: the router and the cells. It must keep working when the control plane is down.' },
        { term: 'Static stability', def: 'The system keeps serving from what it already has (for example a cached routing table) when the control plane is unavailable.' },
        { term: 'Canary cell, bake time, wave', def: 'A release goes to one cell first (the canary). You wait and watch its alarms (bake time). Then it goes to growing groups of cells (waves).' },
        { term: 'Shared fate', def: 'Parts that fail together because they depend on the same thing. The router is shared fate for every cell.' },
        { term: 'Shuffle sharding', def: 'Giving each customer its own random combination of workers so that two customers rarely share all of them.' },
        { term: 'C(n, k)', def: 'The number of different ways to choose k items out of n. C(8, 2) = 28.' },
        { term: 'Bulkhead', def: 'Any wall that keeps a failure in one compartment from spreading to the others.' },
        { term: 'Service level objective (SLO)', def: 'A measurable target you promise to keep, such as "99.9% of requests succeed".' }
      ]
    },

    requirements: {
      functional: [
        '<b>A cell is a full copy</b>: its own compute, queues, caches and database. No cell calls another cell on the request path',
        '<b>One partition key</b> decides the cell, and it is present in every request (in a header, in the host name or inside the login token)',
        '<b>Thin router</b>: map key to cell and forward. No business logic, no per-request database call',
        '<b>Fixed maximum cell size</b>, tested to its limit. Grow by adding cells, not by growing cells',
        '<b>Release cell by cell</b>: one cell first, a waiting period to watch it (bake time), then growing groups of cells (waves). A cell is also the unit you deploy to',
        '<b>Global things live in the control plane</b> and are off the request path: cell creation, tenant placement, migration'
      ],
      nonFunctional: [
        'Blast radius of one cell failure ≤ 1/N of customers, e.g. ≤ 5% with 20 cells (<em>example target</em>)',
        'The router is up ten times more reliably than a cell (one more "nine"), e.g. 99.99% against 99.9% (<em>rule of thumb</em>)',
        'The router and the cells (the data plane) keep serving when the control plane is down. This is called static stability',
        'Tenant migration between cells with &lt; 1 min of write pause per tenant (<em>example target</em>)',
        'A new cell is created from code in under an hour, with no manual steps',
        'Every dashboard and alert is sliced per cell, so "cell 7 is unhealthy" is visible in seconds'
      ],
      outOfScope: [
        '<b>Cells that share a database</b>: the copy is not independent, so the blast radius is still 100%',
        '<b>Smart router</b>: business rules, joins or synchronous lookups in the one layer everyone shares',
        '<b>Cross-cell calls on the request path</b>: one slow cell then slows the others',
        '<b>All-cells-at-once deploys</b>: throws away the main benefit',
        '<b>Snowflake cells</b>: cells that drift apart in version or configuration until each one is a special case nobody fully understands'
      ]
    },

    calculator: {
      intro: 'This models a service split into equal cells. Set the <b>number of cells</b>, how many <b>tenants</b> (customers) you have, the <b>peak load</b> of the whole service and the <b>tested limit</b> of one cell. The first rows show how many customers one failing cell hurts and whether the cells have enough room. The last two inputs model <b>shuffle sharding</b> inside one cell: each tenant gets its own small set of workers (servers), so one harmful tenant takes few others down with it. One thing to try: set "Workers per tenant" to 1. That is plain sharding, and the number of tenants taken fully down by one poison tenant jumps from about 357 to about 1,250.',
      inputs: [
        { id: 'cells', label: 'Number of cells', help: 'How many full copies of the stack you run. More cells means a smaller share of customers hurt by one failure, and more to operate.', min: 1, max: 200, value: 20 },
        { id: 'tenants', label: 'Tenants (customers)', help: 'A tenant is one customer (a company or account) of the service. They are spread evenly over the cells.', min: 100, max: 10000000, value: 200000, log: true, fmt: 'num' },
        { id: 'rps', label: 'Peak load of the whole service', help: 'The busiest moment for all cells together, in requests per second (req/s).', min: 100, max: 2000000, value: 60000, log: true, unit: 'req/s', fmt: 'num' },
        { id: 'cap', label: 'Tested limit of one cell', help: 'The highest load at which you have really load-tested one cell. A cell must stay below it.', min: 500, max: 100000, value: 5000, log: true, unit: 'req/s', fmt: 'num' },
        { id: 'workers', label: 'Workers in each cell (for shuffle sharding)', help: 'The servers inside one cell that handle requests. Each tenant is given a few of them.', min: 4, max: 100, value: 8 },
        { id: 'shard', label: 'Workers given to each tenant', help: 'How many of the cell\'s workers one tenant may use. 1 is plain sharding. 2 or more gives many more combinations, so two tenants rarely share all their workers.', min: 1, max: 6, value: 2 }
      ],
      outputs: [
        { label: 'Customers hurt when one cell fails or gets a bad release (blast radius)', help: 'One cell out of all cells: 1 divided by the number of cells. Lower is better.', fmt: 'raw', f: (v) => pct(1 / Math.round(v.cells)) + ' of tenants (' + big(v.tenants / Math.round(v.cells)) + ')' },
        { label: 'Load on each cell at peak · share of its tested limit', help: 'The peak load divided evenly over the cells. It must stay under 100%. About 60% leaves room to take in tenants from another cell.', fmt: 'raw', f: (v) => { const l = v.rps / Math.round(v.cells); return big(l) + ' req/s · ' + Math.round(l / v.cap * 100) + '%' + (l > v.cap ? ' ⚠ over limit' : ''); } },
        { label: 'Cells needed to carry the peak at 60% load, plus one spare', help: 'How many cells you should run. If this is more than your number of cells, add cells.', fmt: 'raw', f: (v) => (Math.ceil(v.rps / (v.cap * 0.6)) + 1) + ' cells' },
        { label: 'Different worker sets inside a cell: C(workers, workers per tenant)', help: 'C(n, k) is the number of ways to choose k workers out of n. More combinations means two tenants are less likely to get exactly the same workers. Higher is better.', fmt: 'raw', f: (v) => big(comb(v.workers, Math.min(v.shard, v.workers))) + ' combinations' },
        { label: 'Tenants taken fully down by one poison tenant (expected)', help: 'A poison tenant crashes all of its own workers. Another tenant is fully down only if it was given exactly the same workers. Lower is better.', fmt: 'raw', f: (v) => { const k = Math.min(Math.round(v.shard), Math.round(v.workers)); const per = v.tenants / Math.round(v.cells); const share = 1 / comb(v.workers, k); const n = (per - 1) * share; return (n >= 10 ? big(n) : n.toFixed(2)) + ' of ' + big(per) + ' in the cell (' + pct(share / Math.round(v.cells)) + ' of all tenants)'; } },
        { label: 'Tenants that share at least one worker with the poison tenant', help: 'These tenants lose some of their workers. They are slower but keep working if their requests are tried again on their other workers. Lower is better.', fmt: 'raw', f: (v) => { const n = Math.round(v.workers), k = Math.min(Math.round(v.shard), n); return pct(1 - comb(n - k, k) / comb(n, k)) + ' of the cell (degraded, not down)'; } }
      ],
      note: '<b>How the numbers are worked out.</b> All cells are the same size and tenants are spread evenly, so one failing cell hurts 1 / (number of cells) of the tenants. With shuffle sharding each tenant gets a random set of <i>k</i> workers out of the <i>n</i> in its cell. A poison tenant crashes its own <i>k</i> workers. Another tenant is <b>fully</b> down only if it drew exactly the same <i>k</i> workers, and the chance of that is 1 / C(n, k). Tenants that share only some workers lose capacity but keep working if clients retry on their other workers. The 60% load target is a <em>rule of thumb</em>: it leaves room to take in tenants from a neighbouring cell during a move. <b>What to notice:</b> more cells shrink the blast radius in a straight line (20 cells give 5%), while giving each tenant 2 workers in place of 1 shrinks the damage inside a cell much faster (from 1 in 8 to 1 in 28).'
    },

    api: [
      { m: 'ADR', p: 'ADR: Partition key and cell boundary', d: 'The key (<code>tenant_id</code>), where it travels (the host name, a field inside the login token, which is a JSON Web Token (JWT), or a header), which data is per-cell, which is global, and which features need to read data from other cells and how they get it (a copy made in the background, not a live call).' },
      { m: 'HTTP', p: 'GET /internal/routing/v1/tenants/{id}', d: 'Control-plane lookup used to build the router\'s map: <code>{ "tenant": "t-812", "cell": "cell-07", "state": "ACTIVE", "version": 41 }</code>. Routers cache the whole map and keep serving the last good copy if this API is down.' },
      { m: 'YAML', p: 'cell-spec.yaml', d: 'The template (stamp) for one cell: region and zones, instance counts, database size, quotas, <b>maximum tenants and maximum req/s</b>. Every cell is created from the same file by the pipeline; no hand edits.' },
      { m: 'POLICY', p: 'Deployment wave policy', d: 'Wave 0: one canary cell with internal tenants. Wait 1 hour (the bake time) and watch that cell\'s alarms. The alarms are based on its service level objective (SLO), a measurable target such as 99.9% of requests succeeding. Then 5%, 25%, 100% of cells, never two regions in one wave, automatic rollback of the wave on alarm.' },
      { m: 'DOC', p: 'Tenant migration runbook', d: 'Copy data to the target cell, replicate changes, pause writes for the tenant, verify, flip the routing entry, resume, keep the old copy for a rollback window, then delete.' },
      { m: 'SLO', p: 'Per-cell and router SLOs', d: 'Each cell: 99.9% availability, measured per cell, not averaged. Router: 99.99%. Alert when any single cell burns budget, even if the global average looks fine.' }
    ],
    dataModel: [
      { name: 'cell', store: 'Control-plane DB (global)', fields: [['cell_id', 'text', 'pk'], ['region', 'text', 'idx'], ['state', 'PROVISIONING|ACTIVE|DRAINING|RETIRED'], ['max_tenants', 'int'], ['max_rps', 'int'], ['release', 'text'], ['wave', 'smallint']], note: 'One row per cell. <code>wave</code> orders deployments; <code>state = DRAINING</code> stops new placements.' },
      { name: 'tenant_placement', store: 'Control-plane DB → pushed to routers', fields: [['tenant_id', 'text', 'pk'], ['cell_id', 'text', 'fk'], ['state', 'ACTIVE|MIGRATING|WRITE_PAUSED'], ['target_cell_id', 'text'], ['version', 'bigint']], note: 'The routing map. Published as a versioned snapshot (object storage or config push). Routers hold it in memory; they never query this table per request.' },
      { name: 'migration', store: 'Control-plane DB', fields: [['migration_id', 'uuid', 'pk'], ['tenant_id', 'text', 'idx'], ['from_cell', 'text'], ['to_cell', 'text'], ['phase', 'COPY|CATCH_UP|PAUSE|FLIP|VERIFY|CLEANUP|ROLLED_BACK'], ['rows_copied', 'bigint'], ['started_at', 'timestamptz']], note: 'A checkpoint per phase makes the move resumable. A good fit for a <a href="durable-execution.html">durable workflow</a>.' },
      { name: 'cell_health', store: 'Metrics store', fields: [['cell_id', 'text', 'pk'], ['ts', 'timestamptz', 'sk'], ['error_rate', 'real'], ['p99_ms', 'int'], ['rps', 'int'], ['util_pct', 'real']], note: 'Feeds placement (which cell has room) and the deployment pipeline (is the canary cell healthy).' }
    ],

    architecture: {
      title: 'Router, three cells, and a control plane off the request path',
      nodes: [
        { id: 'client', label: 'Clients', sub: 'tenant in host / token', kind: 'client', wide: [90, 170], tall: [210, 0], tip: 'Every request carries the partition key, for example acme.app.example.com or a tenant claim in the token.' },
        { id: 'edge', label: 'DNS / edge', sub: 'TLS · WAF', kind: 'edge', wide: [285, 170], tall: [350, 0], tip: 'Global entry point. TLS (transport layer security) is the encryption used by HTTPS; the WAF (web application firewall) blocks malicious requests. Some designs route here with one DNS name per cell, so there is no separate router hop.' },
        { id: 'router', label: 'Cell router', sub: 'key → cell, forward', kind: 'edge', wide: [490, 170], tall: [350, 105], tip: 'The thinnest possible layer. Holds the tenant-to-cell map in memory. Stateless, horizontally scaled, changes rarely. It is the one component every cell shares.' },
        { id: 'map', label: 'Routing map', sub: 'tenant → cell snapshot', kind: 'store', wide: [490, 40], tall: [210, 105], tip: 'A versioned snapshot written by the control plane. Routers poll it and keep the last good copy, so a control-plane outage does not stop traffic.' },
        { id: 'cell1', label: 'Cell 1', sub: 'app · queue · DB', kind: 'compute', wide: [700, 40], tall: [70, 210], tip: 'A complete copy of the stack with its own database. Fixed maximum size. Usually spans several availability zones itself.' },
        { id: 'cell2', label: 'Cell 2', sub: 'app · queue · DB', kind: 'compute', wide: [700, 170], tall: [210, 210], tip: 'Identical to cell 1 in code and shape, created from the same template. Holds a different set of tenants.' },
        { id: 'cell3', label: 'Cell 3', sub: 'app · queue · DB', kind: 'compute', wide: [700, 300], tall: [350, 210], tip: 'Cells never call each other on the request path. Anything they both need is copied in asynchronously.' },
        { id: 'cp', label: 'Control plane', sub: 'place · move · create', kind: 'service', wide: [910, 170], tall: [70, 105], tip: 'Creates and retires cells, places new tenants, runs migrations and publishes the routing map. Global, but not on the request path.' },
        { id: 'pipe', label: 'Deploy pipeline', sub: 'cell by cell, waves', kind: 'compute', wide: [910, 300], tall: [70, 0], tip: 'Rolls a release to one canary cell, waits on that cell\'s alarms, then proceeds in waves. Rolls back the wave on alarm.' },
        { id: 'glob', label: 'Global services', sub: 'identity · billing', kind: 'external', wide: [490, 300], tall: [210, 315], tip: 'The few things that cannot be per-cell. Keep the list short, cache their answers inside each cell, and treat each one as a shared-fate risk.' }
      ],
      edges: [
        { from: 'client', to: 'edge' },
        { from: 'edge', to: 'router' },
        { from: 'map', to: 'router', dashed: true, label: 'cached' },
        { from: 'router', to: 'cell1' },
        { from: 'router', to: 'cell2' },
        { from: 'router', to: 'cell3' },
        { from: 'cp', to: 'cell1', dashed: true },
        { from: 'cp', to: 'cell2', dashed: true },
        { from: 'cp', to: 'cell3', dashed: true },
        { from: 'cp', to: 'map', dashed: true },
        { from: 'pipe', to: 'cp' },
        { from: 'cell2', to: 'glob', dashed: true },
        { from: 'cell3', to: 'glob', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'route', title: 'Normal request: the router finds the customer\'s cell', tone: 'ok',
        steps: [
          { text: 'Tenant <b>acme</b> calls the API. The tenant ID is in the host name and in the login token, so the partition key is known before any business code runs.', flow: ['client>edge', 'edge>router'], badges: { client: 'tenant = acme' } },
          { text: 'The router looks up <code>acme → cell-2</code> in a table it keeps <b>in its own memory</b>. It makes no database call and runs no business logic: one table read, then forward. This is right: the less the router does, the less can go wrong in the one part every customer shares.', status: 'correct', flow: ['map>router'], nodes: ['router'], badges: { router: ['acme → cell 2', 'info'] } },
          { text: 'Cell 2 handles the whole request with its own application servers, queue and database. It does not call cell 1 or cell 3. This is right: a cell that needs another cell would fail when that other cell fails.', status: 'correct', flow: ['router>cell2'], ok: ['cell2'], badges: { cell2: ['200 OK', 'ok'] } },
          { text: 'The control plane was not involved. If it were down right now, the router would still work from its last good copy of the table. This is <b>static stability</b>: serving requests does not depend on the system that manages changes.', status: 'correct', nodes: ['cp', 'map'], badges: { cp: ['not on request path', 'info'] }, tone: 'ok' },
          { text: '<b>The result:</b> one table read and one forward per request. <b>Choose a cached table</b> (tenant → cell) for the router in almost every design, because one customer can be moved by changing one entry. Choose a pure formula such as hash(key) mod N only while cells are few and no customer ever needs to move.', status: 'choose', nodes: ['router', 'map'], badges: { map: ['cached table', 'info'] } }
        ]
      },
      {
        id: 'deploy', title: 'A bad release stops at one cell', tone: 'err',
        steps: [
          { text: 'Release v42 has a memory leak. The pipeline deploys it to <b>wave 0 only</b>: cell 1, the <b>canary cell</b>, which holds internal and low-risk tenants. Releasing to one cell first is the right way to start.', status: 'correct', flow: ['pipe>cp', 'cp>cell1'], badges: { cell1: 'v42', pipe: 'wave 0' } },
          { text: 'After 20 minutes the servers in cell 1 start restarting and its error rate climbs. Cells 2 and 3 still run v41 and are untouched.', status: 'problem', flow: [['router>cell1', 'router>cell2', 'router>cell3']], err: ['cell1'], ok: ['cell2', 'cell3'], badges: { cell1: ['errors ↑', 'err'], cell2: ['v41', 'ok'], cell3: ['v41', 'ok'] }, tone: 'err' },
          { text: 'The pipeline is still in its waiting period (the <b>bake time</b>). The alarm for cell 1 fires. The pipeline stops the rollout and puts v41 back on cell 1. No human had to decide.', status: 'fix', flow: ['cell1>cp', 'cp>pipe', 'cp>cell1'], warn: ['cell1'], badges: { pipe: ['halt + rollback', 'warn'] }, tone: 'warn' },
          { text: '<b>The result:</b> about <b>1/3</b> of tenants had a bad half hour, in the cell chosen to take that risk. On one shared stack the same leak reaches 100% of customers.', status: 'tradeoff', ok: ['cell1', 'cell2', 'cell3'], badges: { cell1: ['v41 again', 'ok'] }, tone: 'ok' },
          { text: '<b>Always release cell by cell</b>: one cell, wait, then growing groups of cells (waves). It is slower, and with many cells it can take days. <b>Releasing to all cells at once is the wrong choice</b>: it throws away the main benefit of having cells, because most outages are caused by changes.', status: 'choose', nodes: ['pipe', 'cell1'], badges: { pipe: ['one cell first', 'info'] } }
        ]
      },
      {
        id: 'poison', title: 'One customer\'s harmful request stays in its cell', tone: 'warn',
        steps: [
          { text: 'One tenant in cell 3 sends a request that makes the database run an extremely expensive query. Every retry does it again. This is a <b>poison request</b>: it harms whatever serves it, wherever it is sent.', status: 'problem', flow: ['client>edge', 'edge>router', 'router>cell3'], warn: ['cell3'], badges: { cell3: ['DB CPU 100%', 'warn'] }, tone: 'warn' },
          { text: 'The database of cell 3 is overloaded and its tenants see timeouts. The router keeps sending that tenant to cell 3. It <b>never</b> moves the tenant to another cell on its own. This is correct, even though cell 3 is unhealthy: the poison cannot spread. Cells 1 and 2 are fine.', status: 'correct', flow: ['router>cell3'], err: ['cell3'], ok: ['cell1', 'cell2'], badges: { cell3: ['degraded', 'err'], router: ['no failover', 'info'] }, tone: 'err' },
          { text: 'Inside the cell, <b>shuffle sharding</b> narrows the damage further. Each tenant uses its own 2 of the 8 workers. Most neighbours share at most one worker with the bad tenant, so they keep working on their other worker. Only a neighbour with exactly the same pair (1 chance in 28) is fully down.', status: 'fix', nodes: ['cell3'], badges: { cell3: ['2 of 8 workers hit', 'warn'] }, tone: 'warn' },
          { text: 'Operators slow down (throttle) or isolate the one tenant, and cell 3 recovers.', status: 'fix', ok: ['cell3'], badges: { cell3: ['tenant throttled', 'ok'] }, tone: 'ok' },
          { text: '<b>The rule:</b> never send a tenant to another cell automatically because its cell looks unhealthy. Retrying a poison request in another cell turns a failure of 1 cell into a failure of all N. Move a tenant only by a deliberate action of the control plane. Add shuffle sharding inside a cell when workers keep no data of their own and clients retry.', status: 'choose', nodes: ['router', 'cell3'], badges: { router: ['never auto-move', 'info'] } }
        ]
      },
      {
        id: 'grow', title: 'A cell is full: add a cell and move one customer', tone: 'warn',
        steps: [
          { text: 'Cell 2 reaches 80% of its tested limit because one tenant grew fast. A cell is not allowed to grow past its limit, because nobody has tested it at that size. The control plane sees the load in the health data of each cell.', status: 'problem', flow: ['cell2>cp'], hot: ['cell2'], badges: { cell2: ['80% of limit', 'warn'] }, tone: 'warn' },
          { text: 'The control plane creates a new cell from the same template and marks it as active. New tenants are placed there from now on. Growing by adding cells is right: every cell stays at a size that has been tested.', status: 'correct', flow: ['cp>cell3'], labels: { cell3: { label: 'Cell 4 (new)', sub: 'empty · same template' } }, ok: ['cell3'], badges: { cell3: ['created from code', 'ok'] } },
          { text: 'It then moves the big tenant. Copy its data to the new cell, keep copying new changes, <b>pause that tenant\'s writes</b> for a few seconds, and check that both copies match. The short pause is the price of not losing or doubling a write.', status: 'tradeoff', flow: ['cell2>cell3'], labels: { cell3: { label: 'Cell 4 (new)', sub: 'copy + catch up' } }, warn: ['cell2'], badges: { cell2: ['tenant write-paused', 'warn'] } },
          { text: 'The control plane changes the tenant\'s entry in the routing table to the new cell and publishes a new version of the table. Routers pick it up within seconds. The old copy is kept for a while in case the move must be undone.', status: 'fix', flow: ['cp>map', 'map>router', 'router>cell3'], labels: { cell3: { label: 'Cell 4 (new)', sub: 'serving big tenant' } }, ok: ['cell3', 'cell2'], badges: { map: ['v42 published', 'ok'] }, tone: 'ok' },
          { text: '<b>Scale by adding cells, never by growing a cell past its tested limit.</b> This only works if moving a tenant is built from day one and the router uses a table. Give your largest tenants a cell of their own, so they cannot crowd their neighbours.', status: 'choose', nodes: ['cp', 'map', 'cell3'], labels: { cell3: { label: 'Cell 4 (new)', sub: 'serving big tenant' } }, badges: { cp: ['add cells, move tenants', 'info'] } }
        ]
      },
      {
        id: 'shared', title: 'The weak spot: what all cells still share', tone: 'err',
        steps: [
          { text: 'A configuration change makes the router call a global permissions service on every request. It looked harmless and made a feature easier. It is the wrong choice: the router now depends on a live call.', status: 'wrong', flow: ['edge>router', 'router>glob'], warn: ['router'], badges: { router: ['now calls a service', 'warn'] }, tone: 'warn' },
          { text: 'The permissions service slows down. The router\'s request threads pile up waiting for it. Every cell is perfectly healthy and <b>nobody can reach any of them</b>. The blast radius is back to 100%.', status: 'problem', flow: ['router>glob'], err: ['router', 'glob'], ok: ['cell1', 'cell2', 'cell3'], badges: { router: ['100% blast radius', 'err'] }, tone: 'err' },
          { text: 'The fix: move the check into the cells, behind a cache. The router goes back to one table read. Global services are called from inside a cell, with a time limit and a saved last answer to fall back on.', status: 'fix', flow: ['router>cell2', 'cell2>glob'], ok: ['router', 'cell2'], badges: { cell2: ['cached answer', 'ok'] }, tone: 'ok' },
          { text: '<b>The rule:</b> anything shared by all cells can take all of them down together. This is called <b>shared fate</b>. The router, the routing table, the identity service and the deploy pipeline itself are such parts. Keep that list short, change those parts with the strictest care you have, and write each one down as a known risk. <b>Never put business logic or a live lookup in the router.</b>', status: 'choose', nodes: ['router', 'map', 'glob', 'pipe'], badges: { pipe: ['can break all cells', 'warn'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask two questions. <b>Is an outage for every customer at once unacceptable?</b> And <b>is there one key, such as the tenant ID, that most requests stay inside?</b> The answers pick the design.', status: 'choose', nodes: ['router'], badges: { router: ['which key?', 'info'] } },
          { text: '<b>Small product or small team:</b> stay with one shared stack and add limits per customer (quotas). N copies of everything are a real cost. Put the tenant ID in every request and table now, so you can split later. Also stay with one stack when most requests need data from many customers at once.', status: 'correct', flow: ['client>edge', 'edge>router', 'router>cell1'], ok: ['cell1'], badges: { cell1: ['one stack + quotas', 'ok'] }, tone: 'ok' },
          { text: '<b>A global outage is unacceptable and you have a clear key:</b> choose cells, with each customer pinned to one cell. Size a cell to what you can load-test and to your largest customer, and aim for a blast radius the business accepts (often 5–10%).', status: 'correct', flow: ['client>edge', 'edge>router', ['router>cell1', 'router>cell2', 'router>cell3']], ok: ['cell1', 'cell2', 'cell3'], badges: { cell2: ['1/N per failure', 'ok'] }, tone: 'ok' },
          { text: '<b>Inside that design:</b> route with a cached table (not a formula) so tenants can be moved. Release one cell at a time. Keep only the control plane global. Add shuffle sharding inside a cell when workers keep no data and clients retry.', status: 'correct', flow: ['cp>map', 'map>router'], nodes: ['pipe'], ok: ['map', 'router'], badges: { pipe: ['cell by cell', 'ok'], map: ['cached table', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> cells that share one database; business logic or live lookups in the router; moving a tenant to another cell automatically when its cell is unhealthy; releasing to all cells at once. And do not use cells to survive the loss of a region: that needs a multi-region design.', status: 'wrong', nodes: ['router', 'glob', 'pipe'], err: ['glob'], badges: { glob: ['no shared database', 'err'], router: ['keep it thin', 'warn'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are designing a service for many customers (tenants) and deciding how to split it into cells. Each row is one real design choice. Pick one option in each row, then read the diagram, the meters and the verdict below. For every meter a longer, greener bar is better and a short red bar is bad. The meter values are <em>illustrative</em> judgements, not benchmarks; the blast-radius numbers are plain arithmetic (1 divided by the number of cells).',
      meterHelp: {
        'Blast radius: cell failure': 'The share of customers hurt when one cell crashes. A longer bar means fewer customers hurt, which is better.',
        'Blast radius: bad deploy': 'The share of customers who receive a bad release before it is stopped. A longer bar means fewer customers, which is better.',
        'Noisy / poison tenant isolation': 'How well one heavy or harmful customer is kept away from the others. A longer bar is better.',
        'Moving one tenant': 'How easily one customer can be moved to another cell, for example when it outgrows its cell. A longer bar is easier, which is better.',
        'Router risk (shared fate)': 'How likely the router is to fail and take every cell down with it. A longer bar means a safer router, which is better.',
        'Cost & operations': 'How cheap the design is to run. A longer bar means fewer stacks and less work, which is better.'
      },
      controls: [
        { id: 'key', label: 'What decides a request\'s cell (partition key)', hint: 'The value in each request that the router uses to pick a cell.', type: 'seg', value: 'tenant', options: [
          { v: 'tenant', l: 'Tenant / account ID', hint: 'Each customer lives in exactly one cell. A failure or a harmful customer stays in that cell. Needs the tenant ID in every request.' }, { v: 'geo', l: 'Region', hint: 'One cell per geographic region. Good for keeping data inside a country and close to its users, but a whole region is a very large cell.' }, { v: 'rand', l: 'Random per request', hint: 'Any request can go to any cell. Load is spread evenly, but this is plain load balancing: a harmful request reaches every cell.' }] },
        { id: 'cells', label: 'Number of cells', hint: 'How many full copies of the stack you run. One failing cell hurts 1 / N of the customers.', type: 'seg', value: 20, options: [
          { v: 1, l: '1', hint: 'One shared stack. The cheapest. Any failure can hurt every customer.' }, { v: 4, l: '4', hint: 'One failing cell hurts 25% of customers. Few enough to run partly by hand.' }, { v: 20, l: '20', hint: 'One failing cell hurts 5% of customers. Everything must be automated.' }, { v: 100, l: '100', hint: 'One failing cell hurts 1% of customers. Running this is a full-time job for a platform team.' }] },
        { id: 'router', label: 'How the router finds the cell', hint: 'The router is shared by every cell, so the less it does, the safer the whole system is.', type: 'seg', value: 'map', options: [
          { v: 'hash', l: 'Stateless hash mod N', hint: 'A formula: turn the key into a number (a hash) and take the remainder after dividing by the number of cells. Nothing stored, so nothing to fail. But you cannot move one customer, and adding a cell moves most customers.' }, { v: 'map', l: 'Cached mapping table', hint: 'A table "tenant → cell" kept in the router\'s memory and refreshed in the background. Fast, and one customer can be moved by changing one entry.' }, { v: 'smart', l: 'Lookup + logic per request', hint: 'The router asks a database or runs business rules on every request. Flexible, but when that lookup is slow, no cell can be reached.' }] },
        { id: 'deploy', label: 'How a new release is rolled out', hint: 'Most outages are caused by changes, so the order of a rollout matters.', type: 'seg', value: 'wave', options: [
          { v: 'big', l: 'All cells at once', hint: 'Fast and simple. A bad release reaches every customer before anyone can react.' }, { v: 'wave', l: 'One cell, bake, then waves', hint: 'Release to one cell (the canary), wait and watch its alarms (the bake time), then continue in growing groups (waves). Slower, but a bad release stops at the first cell.' }] },
        { id: 'shared', label: 'What the cells share', hint: 'Anything shared by all cells can take all of them down together.', type: 'seg', value: 'cp', options: [
          { v: 'db', l: 'Cells share a database', hint: 'One database behind all cells. Cheaper, and queries across customers are easy, but the cells are no longer independent.' }, { v: 'cp', l: 'Only control plane is global', hint: 'Each cell has its own database. Only the management system (the control plane) is global, and requests do not pass through it.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(0.97, x));
        const N = +s.cells, K = s.key, R = s.router, D = s.deploy, S = s.shared;
        const frac = 1 / N;
        const real = N > 1 && S === 'cp';                 // are these really independent cells?
        const cellBr = !real ? 1 : frac;
        const depBr = !real ? 1 : D === 'big' ? 1 : frac;
        const p = (x) => (x >= 0.1 ? Math.round(x * 100) : x * 100) + '%';
        let noisy = !real ? 0.1 : K === 'rand' ? 0.12 : K === 'geo' ? 0.4 : 0.55 + Math.min(0.35, N / 100);
        let move = N === 1 ? 0.5 : R === 'hash' ? 0.2 : R === 'map' ? 0.85 : 0.75;
        if (K === 'rand') move = 0.5;
        const rr = { hash: 0.9, map: 0.78, smart: 0.18 }[R];
        const cost = clamp(0.92 - Math.log10(N) * 0.3 - (R === 'smart' ? 0.08 : 0) - (D === 'wave' && N > 1 ? 0.05 : 0));
        const metrics = [
          { k: 'Blast radius: cell failure', v: !real ? '100% of customers' : K === 'rand' ? p(frac) + ' of every customer\'s requests' : p(frac) + ' of customers', s: clamp(1 - cellBr) },
          { k: 'Blast radius: bad deploy', v: depBr === 1 ? '100% before anyone can react' : p(frac) + ' (the canary cell)', s: clamp(1 - depBr) },
          { k: 'Noisy / poison tenant isolation', v: noisy >= 0.6 ? 'contained in its cell' : noisy >= 0.3 ? 'whole region shares it' : 'reaches every cell', s: clamp(noisy) },
          { k: 'Moving one tenant', v: N === 1 ? 'nothing to move' : K === 'rand' ? 'no tenant has a home' : R === 'hash' ? 'cannot: hash decides' : 'flip one map entry', s: clamp(move) },
          { k: 'Router risk (shared fate)', v: R === 'smart' ? 'high: depends on a live lookup' : R === 'map' ? 'low: serves from memory' : 'lowest: pure function', s: rr },
          { k: 'Cost & operations', v: N === 1 ? 'one stack to run' : N <= 4 ? 'a few stacks, manual is possible' : N <= 20 ? 'needs full automation' : 'a platform team\'s full-time job', s: cost, hint: 'shorter bar = more overhead' }
        ];
        const notes = [];
        if (N === 1) notes.push('One cell is just a normal stack. That is a fine place to start: add the tenant ID to every request and table now so that splitting later is possible.');
        if (S === 'db') notes.push('A <b>shared database</b> means the cells are not independent. A lock storm, a full disk or a bad migration there takes all of them down, whatever the cell count.');
        if (K === 'rand' && N > 1) notes.push('Random routing is load balancing, not cells. A poison request or heavy tenant reaches <b>every</b> cell, and state cannot live in one place.');
        if (K === 'geo' && N > 1) notes.push('Region as the key keeps data in its country (data residency) and close to its users (low latency), but a region is a very large cell. Most designs use region first, then tenant-keyed cells inside each region.');
        if (R === 'hash' && N > 1) notes.push('<code>hash(tenant) mod N</code> needs no state, but adding a cell remaps most tenants, and you cannot move one hot tenant on its own. Consistent hashing reduces the first problem only.');
        if (R === 'smart') notes.push('A router that calls a database or holds business rules is <b>one shared point of failure</b> in front of every cell. Keep the table in memory and the logic in the cells.');
        if (D === 'big' && N > 1) notes.push('Releasing everywhere at once makes a bad release a global outage. With N cells you already have N natural stages for a careful rollout.');
        if (D === 'wave' && N >= 100) notes.push('With 100 cells, waves with bake time can take days. Group cells into waves that grow (1, 5, 25, the rest) and automate the gate.');
        let verdict;
        if (N === 1) verdict = '👍 <b>Good for a small product or team: a single stack.</b> Simple and cheap, but any failure can hurt 100% of customers. <b>To prepare:</b> put the tenant ID in every request and table now, so you can split into cells later. <b>To shrink the blast radius:</b> raise the number of cells.';
        else if (S === 'db') verdict = '❌ <b>Bad: cells in name only.</b> All cells depend on one database, so one database problem still hurts 100% of customers. <b>To fix it:</b> choose "Only control plane is global", so that each cell has its own data.';
        else if (R === 'smart') verdict = '❌ <b>Bad: the router can now take every cell down.</b> It waits on a lookup for every request, and every cell shares that risk. <b>To fix it:</b> choose "Cached mapping table" and keep the logic inside the cells.';
        else if (K === 'rand') verdict = '⚠ <b>Bad for isolation: this is load balancing, not cells.</b> A harmful request or a heavy customer reaches every cell. <b>To fix it:</b> choose a key that pins each customer to one cell, usually the tenant ID.';
        else if (D === 'big') verdict = '⚠ <b>Only half protected.</b> A crash stays in one cell (good), but a bad release still reaches all cells at once (bad), and most outages come from changes. <b>To fix it:</b> choose "One cell, bake, then waves".';
        else if (R === 'hash') verdict = '👍 <b>Good while cells are few and evenly loaded.</b> Isolation is strong and the router has nothing that can fail. The weakness: you cannot move one heavy customer, and adding a cell moves most customers. <b>To fix it:</b> switch to "Cached mapping table" before the first customer outgrows its cell.';
        else if (N >= 100) verdict = '✅ <b>Good for very large services with many customers.</b> One failure hurts about 1% of customers. The cost is heavy automation and a team that does only this. <b>Too much for most teams:</b> 20 cells give 5% for far less work.';
        else verdict = '✅ <b>Good: a sound cell design for a service where an outage for every customer is unacceptable.</b> Customers are pinned to cells by ' + (K === 'geo' ? 'region (a region is a very large cell, so most designs add tenant-keyed cells inside each region)' : 'tenant ID') + ', the router only reads a cached table, releases go cell by cell, and only the control plane is global. The cost: ' + N + ' stacks to run, and work that spans customers gets harder.';
        const labels = {
          router: { label: 'Cell router', sub: R === 'hash' ? 'hash(key) mod N' : R === 'map' ? 'in-memory map' : 'DB lookup + rules' },
          cell1: { label: N === 1 ? 'The stack' : 'Cell 1', sub: D === 'wave' && N > 1 ? 'canary cell' : 'app · queue · DB' },
          cell3: { label: N > 4 ? 'Cell ' + N : 'Cell 3', sub: 'app · queue · DB' },
          glob: S === 'db' ? { label: 'Shared database', sub: 'all cells write here' } : { label: 'Global services', sub: 'identity · billing' }
        };
        const hide = [];
        if (N === 1) hide.push('cell2', 'cell3', 'router', 'map');
        if (R === 'hash' && N > 1) hide.push('map');
        const badges = {};
        if (S === 'db') badges.glob = ['shared fate', 'err'];
        if (R === 'smart' && N > 1) badges.router = ['shared fate', 'err'];
        if (D === 'wave' && N > 1) badges.pipe = ['wave 0 → 1 → 2', 'ok'];
        if (D === 'big' && N > 1) badges.pipe = ['all at once', 'warn'];
        const flow = N === 1 ? ['client>edge', 'edge>cell1'] : ['client>edge', 'edge>router', K === 'rand' ? ['router>cell1', 'router>cell2', 'router>cell3'] : 'router>cell2'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), labels, hide, flow, badges,
          err: (S === 'db' ? ['glob'] : []).concat(R === 'smart' && N > 1 ? ['router'] : []),
          warn: D === 'big' && N > 1 ? ['pipe'] : [],
          ok: real && R !== 'smart' && K !== 'rand' ? ['cell2'] : [],
          hot: []
        };
      }
    },

    widget: {
      title: 'Blast-radius lab: one harmful customer, three ways to share workers',
      caption: 'Each box at the top is a worker (a server). Each dot below is a customer. First pick how customers are given workers: <b>no isolation</b> (everyone uses every worker), <b>fixed groups</b> (cells: a customer lives in one group of workers) or <b>shuffle sharding</b> (each customer gets its own random set). Then <b>tap a customer</b>. It becomes a poison customer whose requests crash every worker it uses. Red customers are fully down, orange ones lost some of their workers and still work, green ones noticed nothing. Try the three modes in that order with the same numbers: everyone down, then one whole group down, then almost nobody down. Tap a worker to break one machine and see that this kind of failure does not spread. <b>Run 500 trials</b> to check the result against the formula 1 / C(n, k), where C(n, k) is the number of ways to choose k workers out of n. The log says after each action whether the result is good or bad.'
    },

    realWorld: {
      intro: 'The idea comes from operating very large multi-tenant services, where "everything is down for everyone" became the failure to design out. Most public material is from AWS, plus a few companies that wrote up their own versions.',
      timeline: [
        { when: '2014', who: 'AWS (Colm MacCárthaigh)', title: 'Shuffle sharding described in public', text: 'An AWS Architecture Blog post explained <b>shuffle sharding</b> as used by Route 53: give each customer a different combination of workers, so a problem caused by one customer leaves most others with at least one healthy worker. The Infima library that came with it implements the technique.', src: 1 },
        { when: 'Builders\' Library', who: 'Amazon', title: 'Workload isolation using shuffle sharding', text: 'The Builders\' Library article gives the Route 53 detail: capacity is arranged into <b>2,048 virtual name servers</b>, and each customer domain gets a shuffle shard of four of them. With enough workers there can be more shuffle shards than customers.', src: 2 },
        { when: '2023', who: 'AWS Well-Architected', title: 'Whitepaper: Reducing the Scope of Impact with Cell-Based Architecture', text: 'AWS published its guidance as a whitepaper. It names the parts used on this page: the <b>cell</b>, the <b>cell router</b> ("the thinnest possible layer"), and a <b>control plane</b> that provisions, moves, migrates and monitors cells, with a data plane that keeps working if the control plane is down.', src: 0 },
        { when: '2023', who: 'Slack', title: 'Migration to a cellular architecture', text: 'After a network disruption in one availability zone on 30 June 2021, Slack reworked its most critical user-facing services over about 1.5 years so that each zone is a silo that can be <b>drained within five minutes</b>. Here the cell is an availability zone, not a tenant group.', src: 3 },
        { when: '2024', who: 'DoorDash', title: 'Cells of Kubernetes clusters with zone-aware routing', text: 'DoorDash described a cell-based design in which each cell contains several Kubernetes clusters and each microservice runs in one cluster per cell. Its Envoy-based service mesh keeps traffic inside a cell and, with zone-aware routing, inside a zone where it can.', src: 4 },
        { when: 'today', who: 'AWS Well-Architected Framework', title: 'REL10-BP03: use bulkhead architectures', text: 'The reliability pillar lists cell-based design as a best practice for limiting the scope of impact. It advises a cheap deterministic mapping in the router and keeping business logic out of it.', src: 6 }
      ],
      lessons: [
        'Redundancy handles broken machines. <b>Cells handle broken changes and broken requests.</b>',
        'The <b>router and the control plane are shared fate</b>: keep them thin, cached and rarely changed.',
        'A cell has a <b>maximum size</b>. Scale by adding cells, and test one cell to its limit.',
        'Build <b>tenant migration on day one</b>; without it you cannot rebalance or retire a cell.',
        'A cell is whatever boundary fits: Slack used zones, DoorDash clusters, AWS services often tenants.'
      ],
      sources: [
        { title: 'What is a cell-based architecture? (Reducing the Scope of Impact with Cell-Based Architecture)', url: 'https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/what-is-a-cell-based-architecture.html', pub: 'AWS Well-Architected whitepaper' },
        { title: 'Shuffle Sharding: Massive and Magical Fault Isolation', url: 'https://aws.amazon.com/blogs/architecture/shuffle-sharding-massive-and-magical-fault-isolation', pub: 'AWS Architecture Blog, Colm MacCárthaigh, 2014' },
        { title: 'Workload isolation using shuffle-sharding', url: 'https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding', pub: 'Amazon Builders\' Library, Colm MacCárthaigh' },
        { title: 'Slack\'s Migration to a Cellular Architecture', url: 'https://slack.engineering/slacks-migration-to-a-cellular-architecture/', pub: 'Slack Engineering, 2023' },
        { title: 'Staying in the Zone: How DoorDash used a service mesh to manage data transfer, reducing hops and cloud spend', url: 'https://careersatdoordash.com/blog/staying-in-the-zone-how-doordash-used-a-service-mesh-to-manage-data-transfer-reducing-hops-and-cloud-spend/', pub: 'DoorDash Engineering, January 2024' },
        { title: 'Slack Migrates to Cell-Based Architecture on AWS to Mitigate Gray Failures', url: 'https://www.infoq.com/news/2024/01/slack-cell-based-architecture', pub: 'InfoQ, January 2024' },
        { title: 'REL10-BP03 Use bulkhead architectures to limit scope of impact', url: 'https://docs.aws.amazon.com/wellarchitected/latest/framework/rel_fault_isolation_use_bulkhead.html', pub: 'AWS Well-Architected Framework, Reliability pillar' },
        { title: 'Control plane and data plane', url: 'https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/control-plane-and-data-plane.html', pub: 'AWS Well-Architected whitepaper' },
        { title: 'Cell placement', url: 'https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/cell-placement.html', pub: 'AWS Well-Architected whitepaper' },
        { title: 'Guidance for Cell-Based Architecture on AWS', url: 'https://docs.aws.amazon.com/solutions/cell-based-architecture-on-aws/', pub: 'AWS Solutions Library' },
        { title: 'Slack\'s Migration to a Cellular Architecture (QCon San Francisco 2024 talk)', url: 'https://www.infoq.com/presentations/slack-cellular-architecture/', pub: 'Cooper Bethea, InfoQ / QCon SF 2024' },
        { title: 'DoorDash Uses Service Mesh and Cell-Based Architecture', url: 'https://infoq.com/news/2024/01/doordash-service-mesh', pub: 'InfoQ, January 2024' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Isolation unit', '<b>Shared stack + quotas</b>: one group of servers, with limits per customer (tenant)', '<b>Cells</b>: N full copies, tenant pinned to one', 'Quotas first. Cells when an outage for everyone is no longer acceptable and you can automate running N stacks'],
        ['Routing', '<b>Hash mod N</b>: a formula on the key (hash, then remainder after dividing by the number of cells); nothing stored, nothing to look up', '<b>Mapping table</b>: explicit tenant → cell, cached in the router', 'Mapping table almost always: you need to move single tenants, and to add cells without moving everyone else'],
        ['Cell size', '<b>Few large cells</b>: cheaper, less to operate, bigger blast radius', '<b>Many small cells</b>: tiny blast radius, more overhead, big tenants may not fit', 'Size a cell to what you can load-test and to your largest tenant; aim for a blast radius the business accepts (often 5–10%)'],
        ['Inside a cell', '<b>Plain shards</b>: tenant → one fixed group of workers', '<b>Shuffle sharding</b>: tenant → its own combination of workers', 'Shuffle sharding when workers keep no data of their own (stateless) and clients retry; plain shards when each tenant\'s data lives on specific machines'],
        ['Cross-cell needs', '<b>Live call</b> to another cell or a global service', '<b>Background (asynchronous) copy</b> of the data into each cell', 'Background copy by default. A live call only from inside a cell, with a time limit and a saved answer to fall back on'],
        ['Tenant placement', '<b>Fill cell by cell</b>: dense, cheap', '<b>Spread evenly</b>, keep spare room, isolate the very largest tenants ("whales")', 'Spread with spare room; give the largest tenants a cell of their own so they cannot crowd their neighbours']
      ]
    },
    failures: [
      { f: 'Router is a single point of failure', detect: 'All cells healthy on their own dashboards while global error rate is 100%; router latency tracks a dependency', fix: 'Keep the table in memory and fall back to the last good copy; let the router call nothing per request; change it with strict care; or give each cell its own Domain Name System (DNS) name so there is no router at all.' },
      { f: 'Hidden shared dependency', detect: 'Several cells degrade at the same minute; trace shows the same global service or database', fix: 'List every resource that more than one cell uses; move it into the cells or cache its answers; accept and write down the few that must stay global.' },
      { f: 'Failing over a poison tenant to another cell', detect: 'Cells fail one after another, minutes apart, following one tenant', fix: 'Never reroute a tenant automatically because its cell is unhealthy. Throttle the tenant; migrate only by a deliberate control-plane action.' },
      { f: 'Cell drift', detect: 'An incident reproduces in cell 9 only; config diff shows hand edits; cells run 4 different releases', fix: 'Create every cell from one template; block manual changes; pipeline must finish or roll back a wave within a fixed time.' },
      { f: 'Whale tenant outgrows its cell', detect: 'One tenant is &gt; 30% of a cell\'s load; cell utilisation near its tested limit', fix: 'Dedicated cell for large tenants; per-tenant quotas; placement that weighs tenant size, not tenant count.' },
      { f: 'Migration loses or duplicates writes', detect: 'Row counts or checksums differ between source and target after the flip', fix: 'Pause the tenant\'s writes during the flip; verify before switching; make the old cell reject writes for that tenant (fencing); keep the old copy for a while so the move can be undone.' },
      { f: 'Control plane outage stops traffic', detect: 'Routing errors when the placement API is down', fix: 'Static stability: routers and cells run from their own local copies of what they need. The control plane is needed only to change things.' }
    ],

    interview: [
      { q: 'What is a cell-based architecture? Define a cell.', a: '<p>A <b>cell</b> is a complete, independent instance of the workload: its own compute, queues and <b>its own data</b>. The service runs many identical cells. A <b>partition key</b>, usually tenant ID, assigns each customer to exactly one cell. A thin <b>cell router</b> forwards requests by key, and a <b>control plane</b> creates cells and moves tenants.</p><p>The purpose is to limit the <b>blast radius</b>: with N equal cells, one cell failing affects about 1/N of customers. A common misreading is that any sharded database is a cell architecture. If the cells share a database, a cache or a synchronous dependency, they are not independent.</p>', lvl: 'core' },
      { q: 'We already run in three availability zones with autoscaling. Why would we need cells?', a: '<p>Zones and replicas protect against <b>infrastructure</b> failures: a dead machine, a lost zone. They do not protect against failures that <b>follow the traffic</b>:</p><ul><li>a bad deploy or config push that goes to every replica,</li><li>a poison request that crashes whichever server handles it,</li><li>one tenant that saturates the shared database.</li></ul><p>All replicas are the same software handling the same requests, so they fail together. A cell boundary puts a wall around both the deployment and the traffic. I would say: zones for hardware, cells for software and customers.</p>', lvl: 'core' },
      { q: 'How do you choose the partition key?', a: '<p>Look for the key where <b>most requests touch one value only</b>, and that is present before any business logic runs. For business-to-business (B2B) software sold as a service (SaaS) it is tenant or workspace ID. For consumer products it can be user ID or region.</p><p>Check three things: (1) how many features need data across keys, because each becomes a cross-cell problem; (2) the size of the largest key, because one tenant must fit in a cell; (3) whether the key can be read cheaply by the router, from the host name or a token claim.</p><p>If no key passes, cells are probably the wrong tool for that workload.</p>', fu: 'What do you do with a feature like global search across tenants?', lvl: 'core' },
      { q: 'How should the cell router work, and why does everyone say "keep it thin"?', a: '<p>The router is the <b>one component all cells share</b>, so a router failure is a 100% outage. That is why it should do one thing: read the key, look up the cell in an <b>in-memory map</b>, forward.</p><ul><li>No business rules and no per-request call to a database or service.</li><li>The control plane publishes the map as a versioned snapshot; routers poll and keep the <b>last good copy</b>.</li><li>Stateless and horizontally scaled; changed rarely and carefully.</li></ul><p>Alternatives that remove the hop: one Domain Name System (DNS) name per cell, or the client learning its cell at login.</p>', lvl: 'core' },
      { q: 'Hash-based routing or a mapping table?', a: '<p><code>hash(key) mod N</code> needs no state, but adding a cell remaps most keys, and you cannot move one specific tenant. Consistent hashing fixes the first problem and not the second.</p><p>A <b>mapping table</b> (tenant → cell) costs a small amount of memory in each router and needs a distribution mechanism, but it lets you place tenants by size, move a single hot tenant, drain a cell and give a large customer a dedicated cell. I choose the mapping table for any system with uneven tenants, which is nearly all of them.</p>', lvl: 'core' },
      { q: 'Explain shuffle sharding with numbers.', a: '<p>Take 8 workers. With plain sharding into 4 pairs, a poison tenant kills its pair and takes down everyone on that shard: <b>25%</b> of tenants.</p><p>With shuffle sharding each tenant gets its own random pair. There are <b>C(8,2) = 28</b> possible pairs. The poison tenant still kills 2 workers, but another tenant is fully down only if it drew the <b>same</b> pair: 1 in 28, about 3.6%. Tenants that share one worker lose half their capacity and survive if the client retries on the other worker.</p><p>It scales fast: AWS describes Route 53 using 2,048 virtual name servers with shards of four. It needs stateless workers and retrying clients.</p>', fu: 'How does this combine with cells?', lvl: 'deep' },
      { q: 'How big should a cell be, and how many should there be?', a: '<p>Three constraints set the size:</p><ul><li><b>Upper bound</b>: what you can load-test to failure and operate with confidence. A cell has a fixed maximum and never grows past it.</li><li><b>Lower bound</b>: your largest tenant must fit with headroom, and each cell has fixed overhead.</li><li><b>Blast radius</b> the business accepts: 1/N. Ten cells gives 10%, twenty gives 5%.</li></ul><p>Then the count follows from peak load divided by cell capacity at about 60% utilisation, plus a spare. More, smaller cells improve isolation and raise cost and operational load, so automation has to come first.</p>', lvl: 'deep' },
      { q: 'How do you move a tenant from one cell to another without downtime?', a: '<ol><li><b>Copy</b> the tenant\'s data to the target cell while it stays live in the source.</li><li><b>Catch up</b> with change replication until lag is seconds.</li><li><b>Pause writes</b> for that tenant only (seconds), let replication drain, <b>verify</b> counts or checksums.</li><li><b>Flip</b> the routing entry and publish a new map version. <b>Fence</b> the source so late writes are rejected, not lost.</li><li>Resume. Keep the source copy for a rollback window, then delete.</li></ol><p>I would run this as a resumable workflow with a checkpoint per phase, and I would build it early: rebalancing, retiring a cell and isolating a noisy tenant all depend on it.</p>', lvl: 'deep' },
      { q: 'What stays global, and why is that dangerous?', a: '<p>Typically: the <b>control plane</b> (cell creation, placement, migration, deploy orchestration), the <b>routing map</b>, <b>identity</b>, billing, and anything that must be unique across all tenants such as email addresses or domain names.</p><p>Each one is shared fate. The mitigations are: keep them <b>off the request path</b>; make the data plane <b>statically stable</b>, meaning it keeps serving from local copies when the control plane is down; cache global answers inside cells; and apply the strictest change process to them.</p>', lvl: 'deep' },
      { q: 'A cell is unhealthy. Should the router fail its tenants over to a healthy cell?', a: '<p><b>Not automatically.</b> If the cause is a poison request or one heavy tenant, failover carries the cause to the next cell, and then the next. A 1/N incident becomes N/N.</p><p>Failover is also hard in practice because the tenant\'s <b>data lives in its cell</b>. What I would do instead: keep each cell redundant across zones internally so infrastructure failures are handled inside it; throttle or isolate the offending tenant; and move tenants only through a deliberate, rate-limited control-plane migration.</p>', lvl: 'deep' },
      { q: 'What does this cost, and how would you justify it to leadership?', a: '<p>Costs: N copies of fixed overhead (load balancers, database minimums, observability), lower utilisation because each cell keeps its own headroom, a control plane and migration tooling to build, and slower rollouts.</p><p>The case: quantify the last year of incidents. If three outages affected all customers for a total of four hours, cells with a 5% blast radius would have turned most of that into four hours for 5% of customers. Compare the engineering cost with service level agreement (SLA) credits (money refunded to customers when an outage breaks the contract), lost renewals and the size of customer the sales team can now sign. I would also propose an incremental path, not a rewrite.</p>', lvl: 'core' },
      { q: 'Design question: you run a single-stack business-to-business (B2B) software service (SaaS) with 5,000 tenants. How do you get to cells?', a: '<ol><li><b>Make the key universal</b>: tenant ID in every request, table and log line.</li><li><b>Put a router in front</b> of the existing stack. It now has one cell. Nothing else changes.</li><li><b>Template the stack</b> as code so a second copy can be created automatically.</li><li><b>Create cell 2</b> and place only new, small tenants there. Deploy to it first: it is now your canary.</li><li><b>Build migration</b> and move tenants out of the original stack in batches until it is a normal-sized cell.</li><li><b>Remove shared dependencies</b> one by one, tracking each as a risk until gone.</li></ol><p>Each step is useful on its own and reversible. That is how I would present it in an interview: a strangler-style migration, not a big bang.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Go: a thin cell router with a cached routing map', lang: 'go',
        code: `// Go 1.22+. The router only reads a header, looks up a map and forwards.
package main

import (
	"encoding/json"
	"net/http"
	"net/http/httputil"
	"net/url"
	"sync/atomic"
	"time"
)

type routing struct {
	Version int64             // monotonically increasing snapshot version
	Tenants map[string]string // tenant ID -> cell ID
	Cells   map[string]string // cell ID -> base URL
}

var current atomic.Pointer[routing] // swapped as a whole, never mutated

// refresh pulls the snapshot the control plane publishes. On any error we
// keep the last good map: the control plane is not on the request path.
func refresh(src string) {
	for ; ; time.Sleep(5 * time.Second) {
		resp, err := http.Get(src)
		if err != nil {
			continue
		}
		var next routing
		err = json.NewDecoder(resp.Body).Decode(&next)
		resp.Body.Close()
		if old := current.Load(); err == nil && (old == nil || next.Version > old.Version) {
			current.Store(&next)
		}
	}
}

func route(w http.ResponseWriter, r *http.Request) {
	m := current.Load()
	if m == nil {
		http.Error(w, "routing map not loaded", http.StatusServiceUnavailable)
		return
	}
	cell, ok := m.Tenants[r.Header.Get("X-Tenant-Id")]
	if !ok {
		http.Error(w, "unknown tenant", http.StatusNotFound)
		return
	}
	target, _ := url.Parse(m.Cells[cell])
	// No retry in another cell: a poison request must stay where it is.
	httputil.NewSingleHostReverseProxy(target).ServeHTTP(w, r)
}

func main() {
	go refresh("https://routing.internal.example/v1/snapshot.json")
	http.ListenAndServe(":8080", http.HandlerFunc(route))
}`,
        note: 'In production you would build one reverse proxy per cell and reuse it, verify the tenant from the token instead of trusting a header, and load the first snapshot before accepting traffic. The shape stays the same: an atomic pointer to an immutable map, and no call to anything per request.'
      },
      {
        title: 'Spring Boot: deterministic shuffle-shard assignment', lang: 'java',
        code: `// Java 21, Spring Boot 3.x. Picks k of n workers for a tenant, the same way every time.
@ConfigurationProperties("cell")   // cell.workers=w1,w2,...  cell.shard-size=2
record CellProperties(List<String> workers, int shardSize) {}

@Component
public class ShuffleShardPicker {
  private final List<String> workers;   // stable order, so every instance agrees
  private final int shardSize;

  public ShuffleShardPicker(CellProperties props) {
    this.workers = props.workers().stream().sorted().toList();
    this.shardSize = Math.min(props.shardSize(), workers.size());
  }

  /**
   * Seeded partial Fisher-Yates shuffle: the tenant ID seeds the random source,
   * so every router instance computes the same shard with no shared state.
   */
  public List<String> shardFor(String tenantId) {
    long seed = UUID.nameUUIDFromBytes(tenantId.getBytes(StandardCharsets.UTF_8))
        .getMostSignificantBits();
    var rnd = new java.util.SplittableRandom(seed);
    var pool = new ArrayList<>(workers);
    var shard = new ArrayList<String>(shardSize);
    for (int i = 0; i < shardSize; i++) {
      int j = i + rnd.nextInt(pool.size() - i);   // pick from the not-yet-chosen tail
      Collections.swap(pool, i, j);
      shard.add(pool.get(i));
    }
    return List.copyOf(shard);
  }

  /** Client side: try the tenant's workers in order; a dead one is skipped. */
  public <T> T call(String tenantId, Function<String, T> request) {
    RuntimeException last = null;
    for (String worker : shardFor(tenantId)) {
      try { return request.apply(worker); }
      catch (RuntimeException e) { last = e; }   // retry only inside the tenant's own shard
    }
    throw last != null ? last : new IllegalStateException("empty shard");
  }
}`,
        note: 'The retry loop is what turns "shares one worker with a bad tenant" into "still works". It never leaves the tenant\'s own shard, so a poison request can kill at most <code>shardSize</code> workers. When the worker list changes, shards change too; systems that need stability store the assignment instead of recomputing it.'
      },
      {
        title: 'Terraform: every cell from one module, in deployment waves', lang: 'bash',
        code: `# Terraform 1.6+. One module call stamps out identical cells.
variable "release" {
  type        = map(string)            # wave number -> image tag
  description = "The pipeline bumps wave 0 first, then 1, then 2."
  default     = { "0" = "v42", "1" = "v41", "2" = "v41" }
}

locals {
  cells = {
    "cell-01" = { region = "eu-west-1", wave = 0, max_tenants = 500,  dedicated = false }
    "cell-02" = { region = "eu-west-1", wave = 1, max_tenants = 5000, dedicated = false }
    "cell-03" = { region = "us-east-1", wave = 2, max_tenants = 5000, dedicated = false }
    "cell-04" = { region = "us-east-1", wave = 2, max_tenants = 1,    dedicated = true  }
  }
}

module "cell" {
  source   = "./modules/cell"           # VPC, cluster, queue, Postgres, dashboards, alarms
  for_each = local.cells

  name          = each.key
  region        = each.value.region
  image_tag     = var.release[tostring(each.value.wave)]
  max_tenants   = each.value.max_tenants
  app_replicas  = 12                    # same shape everywhere: a cell is a fixed size
  db_instance   = "db.r6g.2xlarge"
  alarm_actions = [module.pipeline.rollback_topic]
}

# The control plane reads this to know which cells exist and where they are.
output "cell_endpoints" {
  value = { for name, c in module.cell : name => c.endpoint }
}`,
        note: 'The point is the shape, not the provider: <b>one template, N instances, a wave number per cell</b>. Real setups keep one state file (or one pipeline stage) per cell so a failed apply cannot touch other cells, and pass each cell\'s region through a provider alias.'
      }
    ],

    related: ['multi-tenancy', 'disaster-recovery', 'reliability-math', 'deployment-strategies', 'resiliency-patterns', 'sd:multi-region', 'sd:api-gateway']
  });
})();
