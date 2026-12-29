SD.register({
  slug: 'reliability-math',
  domain: 1,
  title: 'Reliability Math',
  examples: 'Nines, MTBF/MTTR, cells',
  tagline: 'Turn <b>nines into minutes</b>, multiply a chain of dependencies, add redundancy the right way, and shrink the <b>blast radius</b> with cells and shuffle sharding, while remembering that <b>correlated failures</b> break every formula on this page.',
  tldr: {
    problem: 'Teams promise "four nines" (99.99% of the time working) without checking the arithmetic. If your service must call five other services to answer, and each works 99.9% of the time, your service can work at most about 99.5% of the time. And two "spare" copies that share one configuration change or one data centre region fail together, so the spare does not help.',
    idea: 'Three small formulas. Parts that are <b>all needed</b> are "in series": multiply their availabilities (A₁ × A₂ × …). Spare copies where <b>any one is enough</b> are "in parallel": multiply their chances of being down, 1 − (1 − A₁) × (1 − A₂) × …. And availability ≈ <b>MTBF / (MTBF + MTTR)</b>, where MTBF is the mean time between failures (how long it runs before breaking) and MTTR is the mean time to recovery (how long a repair takes). Then limit how many customers one failure can reach, with <b>cells</b>, <b>shuffle sharding</b> and <b>static stability</b> (all three are explained below).',
    insight: 'The formulas assume failures are <b>independent</b>: one part failing tells you nothing about the others. Real outages are mostly <b>correlated</b>: the same code release, the same region or the same bad request hits every copy at once. So the real job is to make the independence assumption true: separate cells, releases that go out in stages, and dependencies that are one nine better than what you promise.',
    numbers: [
      { v: '43.8 min', l: 'downtime allowed per month at 99.9% (arithmetic: 0.1% × 730 hours in an average month)' },
      { v: '+1 nine', l: '"rule of the extra 9": the services you cannot work without should be about 10× more available than you (Treynor et al., ACM (Association for Computing Machinery) Queue, 2017)' },
      { v: '730 billion', l: 'different sets of 4 name servers that can be picked from 2048 in Amazon Route 53: C(2048, 4), the number of ways to choose 4 out of 2048 (Amazon Web Services, AWS)' }
    ]
  },

  intro: {
    what: 'A service is "up" when it answers requests correctly and "down" when it does not. <b>Availability</b> is the share of time (or of requests) it is up. It is written as a percentage and spoken of in <b>nines</b>: 99.9% is "three nines", 99.99% is "four nines". The percentages look almost equal, so always turn them into time. An average month has 730 hours. At 99.9% you may be down 0.1% of that: <b>43.8 minutes</b>. At 99.99% it is 4.4 minutes. Each extra nine means ten times less downtime.<br><br>Almost no service works alone. To answer one request it calls other services, called <b>dependencies</b>. A <b>hard dependency</b> is one you cannot answer without: if it is down, you are down. A <b>soft dependency</b> is one you can do without: if it is down, you answer with less (for example a page without recommendations). Hard dependencies are "in <b>series</b>", like links of a chain: all must work. The rule is to <b>multiply</b>. Two links at 99.9% give 0.999 × 0.999 = 99.8%. A chain is always worse than its weakest link.<br><br><b>Redundancy</b> means keeping spare copies, called <b>replicas</b>, so that one can fail without an outage. Copies where any one is enough are "in <b>parallel</b>". Now the service is down only when <i>all</i> copies are down at once, so you multiply the chances of being <i>down</i>. One copy at 99.9% is down 0.1% of the time. Two copies are both down 0.001 × 0.001 of the time, so the pair is up 99.9999%. This only holds if the copies fail <b>independently</b>.<br><br>Availability also depends on two times. <b>Mean time between failures (MTBF)</b> is how long the service runs, on average, before it breaks. <b>Mean time to recovery (MTTR)</b> is how long it takes, on average, to notice and repair. Availability ≈ MTBF / (MTBF + MTTR). So you can improve it in two ways: break less often, or repair faster. Repairing twice as fast helps as much as breaking half as often, and is usually cheaper.<br><br>The last idea is <b>blast radius</b>: the share of customers that one failure reaches. If every customer shares the same servers, one bad request can take everyone down. A <b>cell</b> is a complete, separate copy of the system that serves only some customers, so a failure stays inside one cell. <b>Shuffle sharding</b> goes further and gives each customer its own small random set of servers.<br><br>Why this matters: the formulas tell you, before you build anything, whether a promise such as "99.99%" is even possible. They also carry one warning. They assume independent failures, and real failures are often <b>correlated</b>: one bad release or one region outage hits all copies together. Most of the design work is making failures independent and small.',
    analogy: {
      icon: '💡',
      title: 'Christmas lights: in a string, or in parallel',
      text: 'Old Christmas lights were wired <b>in series</b>: one dead bulb and the whole string goes dark, so a string of 50 good bulbs is much less reliable than one bulb. Modern strings are wired <b>in parallel</b>: a dead bulb only darkens itself. Services are the same: hard dependencies are bulbs in series, replicas are bulbs in parallel. The analogy breaks in one place: bulbs fail independently, but replicas often share a power supply (a region, a deploy, a bug) and die together.'
    },
    problem: 'A team promises that its checkout API will be available <b>99.99%</b> of the time. That allows about <b>4 minutes</b> of downtime a month. This kind of target is called a service level objective (SLO).<br><br>To finish one checkout, the service calls five others: login (auth), inventory, pricing, payment and a database. Each of the five has its own SLO of <b>99.9%</b>. All five are hard dependencies: if any one is down, checkout fails.<br><br>Do the multiplication: 0.999 × 0.999 × 0.999 × 0.999 × 0.999 ≈ 0.995. Even if the checkout code itself never fails, the chain can only reach about <b>99.5%</b>. That is 0.5% of 730 hours: <b>roughly 3.6 hours of downtime a month instead of 4 minutes</b>. The promise was about 50 times too optimistic, and nobody noticed because every part looked reliable.<br><br>So the questions are: <b>what availability can this design really deliver, what must change to reach the target, and how many users does one failure hurt?</b>',
    story: [
      {
        stage: 'naive',
        title: 'One copy of everything, called in a chain',
        text: 'Checkout calls each service and waits for the answer. There is one copy of everything. Every piece is "pretty reliable" (99.9%), so the whole thing must be too. It is simple and fast to build. <b>This works until</b> you multiply the numbers, or until any one piece fails.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'all customers', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'Checkout', sub: '99.9%', kind: 'service', at: [210, 0] },
            { id: 'auth', label: 'Auth', sub: '99.9%', kind: 'service', at: [350, 0] },
            { id: 'pay', label: 'Payment', sub: '99.9%', kind: 'external', at: [350, 110] },
            { id: 'db', label: 'Database', sub: '99.9%', kind: 'store', at: [210, 110] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'auth' }, { from: 'api', to: 'pay' }, { from: 'api', to: 'db' }],
          flow: ['u>api', ['api>auth', 'api>pay', 'api>db']]
        }
      },
      {
        stage: 'breaks',
        title: 'Any one failure takes down everyone',
        text: 'Four parts at 99.9% that are all needed (in <b>series</b>) give 0.999⁴ ≈ 99.6%: about <b>2.9 hours a month</b> down, not 44 minutes. And when the one database fails, <b>every</b> customer is affected at once. <b>This is the problem:</b> a chain is weaker than each of its links, and with a single copy every failure reaches 100% of users.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: '100% affected', kind: 'client', at: [70, 0] },
            { id: 'api', label: 'Checkout', sub: '≈ 99.6% total', kind: 'service', at: [210, 0] },
            { id: 'auth', label: 'Auth', sub: '99.9%', kind: 'service', at: [350, 0] },
            { id: 'pay', label: 'Payment', sub: '99.9%', kind: 'external', at: [350, 110] },
            { id: 'db', label: 'Database', sub: 'down', kind: 'store', at: [210, 110] }
          ],
          edges: [{ from: 'u', to: 'api' }, { from: 'api', to: 'auth' }, { from: 'api', to: 'pay' }, { from: 'api', to: 'db' }],
          flow: ['u>api', 'api>db'],
          err: ['db', 'api', 'u'],
          badges: { db: ['down', 'err'], u: ['all users', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Redundancy, soft dependencies and cells',
        text: 'Spare copies in <b>parallel</b> turn 99.9% into 1 − 0.001² = 99.9999% (if they fail independently). Payment becomes a <b>soft</b> dependency: the order is put in a queue and charged a moment later, so a payment outage no longer fails checkout. Customers are split into <b>cells</b>, so one bad cell hurts a third of them, not all. <b>This is the fix because</b> it attacks all three causes: a single copy, a long chain, and a failure that reaches everyone. <b>Choose less</b> for a small internal tool: three cells cost money and effort, and one copy with a quick repair may be enough.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'routed by id', kind: 'client', at: [70, 0] },
            { id: 'r', label: 'Cell router', sub: 'thin, stateless', kind: 'edge', at: [210, 0] },
            { id: 'c1', label: 'Cell 1', sub: 'full stack', kind: 'service', at: [70, 110] },
            { id: 'c2', label: 'Cell 2', sub: 'full stack', kind: 'service', at: [210, 110] },
            { id: 'c3', label: 'Cell 3', sub: 'full stack', kind: 'service', at: [350, 110] },
            { id: 'pay', label: 'Payment', sub: 'async, queued', kind: 'external', at: [350, 0] }
          ],
          edges: [{ from: 'u', to: 'r' }, { from: 'r', to: 'c1' }, { from: 'r', to: 'c2' }, { from: 'r', to: 'c3' }, { from: 'r', to: 'pay', dashed: true }],
          flow: ['u>r', ['r>c1', 'r>c2', 'r>c3']],
          ok: ['c1', 'c3', 'pay'], err: ['c2'],
          badges: { c2: ['1/3 users', 'err'], c1: ['fine', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (SRE book, "Calculus of Service Availability")', 'Amazon Route 53 (shuffle sharding)', 'AWS (cells, static stability)', 'Slack (AZ cells)', 'Grafana Mimir / Cortex (shuffle sharding)'],
    whenToUse: [
      'Before promising an availability target (a service level objective, SLO) or signing one into a contract (a service level agreement, SLA): check what the chain of dependencies can really deliver',
      'Choosing between more replicas, faster recovery (lower MTTR) and fewer hard dependencies',
      'Systems shared by many customers (multi-tenant), where one noisy or harmful customer could take down everyone'
    ],
    whenNot: [
      'Deciding how to alert and when to freeze releases, using service level indicators (SLIs), the measured numbers behind an SLO: see <a href="slo-error-budgets.html">SLIs, SLOs &amp; Error Budgets</a>',
      'Planning for the loss of a whole region, with targets for how fast you recover, the recovery time objective (RTO), and how much data you may lose, the recovery point objective (RPO): see <a href="disaster-recovery.html">Disaster Recovery</a>',
      'The mechanics of timeouts, retries and breakers: see <a href="resiliency-patterns.html">Resiliency Patterns</a>'
    ],
    glossary: [
      { term: 'Availability', def: 'The share of time, or of requests, in which a service works. 99.9% means it fails 1 time in 1,000.' },
      { term: 'Unavailability', def: '1 minus availability: the share of time the service is down. 99.9% available = 0.1% unavailable.' },
      { term: 'Nines', def: 'Shorthand for availability: "three nines" = 99.9%, "four nines" = 99.99%. Each extra nine cuts allowed downtime by 10×.' },
      { term: 'SLO (service level objective) and SLA (service level agreement)', def: 'An SLO is a measurable target you set for yourself, such as "99.95% of requests succeed". An SLA is a promise to customers written into a contract, usually with a penalty if you miss it.' },
      { term: 'SRE (site reliability engineering)', def: 'The engineering discipline, named at Google, of running services to a measured reliability target.' },
      { term: 'MTBF', def: 'Mean time between failures: average time a component runs before it fails. Higher is better.' },
      { term: 'MTTR', def: 'Mean time to recovery (or repair): average time from failure to service restored. Lower is better. MTTD (mean time to detect) and MTTA (mean time to acknowledge) are its first two parts.' },
      { term: 'Hard / soft dependency', def: 'Hard: your request fails when it is down. Soft: you can still answer, with less, when it is down.' },
      { term: 'Fallback', def: 'What you return when a soft dependency is down: a saved (cached) value, a default, or "we will do it later" through a queue.' },
      { term: 'Series / parallel', def: 'Series: all parts are needed, so availabilities multiply. Parallel: any one copy is enough, so unavailabilities multiply.' },
      { term: 'Replica / redundancy', def: 'A replica is a spare copy of a component. Redundancy means having more copies than you strictly need, so one can fail.' },
      { term: 'k-of-n', def: 'A group of n replicas that works while at least k are up, such as a 3-node quorum that needs 2.' },
      { term: 'Failover', def: 'Switching traffic from a failed copy to a spare one. The time it takes counts as downtime.' },
      { term: 'Independent / correlated failures', def: 'Independent: one copy failing does not make another more likely to fail. Correlated: the copies fail together because they share a cause.' },
      { term: 'Common cause (β, beta factor)', def: 'The share of failures that hit every copy at once, such as a bad release. If β is 10%, one failure in ten ignores your redundancy.' },
      { term: 'AZ (availability zone)', def: 'One or more data centres in a cloud region with their own power and network. A region usually has three, so that one can fail alone.' },
      { term: 'Blast radius', def: 'The share of customers or requests a single failure can affect. Smaller is better.' },
      { term: 'Tenant', def: 'One customer of a system that many customers share. Such a system is called multi-tenant.' },
      { term: 'Cell', def: 'A complete, independent copy of a workload serving a subset of customers, chosen by a partition key.' },
      { term: 'Shuffle sharding', def: 'Giving each customer a different random combination of k workers out of n, so two customers rarely share all their workers.' },
      { term: 'Control plane / data plane', def: 'The data plane serves user requests. The control plane changes the system: it starts servers, moves customers and pushes configuration.' },
      { term: 'Static stability', def: 'The system keeps serving through a failure without having to change anything, because the spare capacity is already running.' },
      { term: 'N+1 capacity', def: 'Running one more unit than the load needs, so that losing one unit causes no shortage.' },
      { term: 'Canary / bake time / waves', def: 'Release to one small part first (the canary), wait and watch it (bake time), then release to the rest in growing steps (waves).' },
      { term: 'JWT (JSON Web Token)', def: 'A signed login token. A service can check the signature by itself, without calling the login service.' }
    ]
  },

  requirements: {
    functional: [
      'Express every target as <b>minutes of downtime</b> per month or year, not just nines',
      '<b>Series</b>: hard dependencies multiply, so the chain is never better than its weakest link',
      '<b>Parallel</b>: spare copies combine as 1 minus the product of their unavailabilities, 1 − Π(1 − Aᵢ). Groups that need k of n copies (quorums) use the <b>k-of-n</b> formula',
      'Availability ≈ <b>MTBF / (MTBF + MTTR)</b>: cutting repair time counts as much as failing less often',
      'Make failures <b>independent</b> and <b>small</b>: cells, shuffle sharding, releases in stages',
      'Keep the data plane (serving requests) working without the control plane (changing the system). This is <b>static stability</b>'
    ],
    nonFunctional: [
      'Each critical dependency about <b>one nine better</b> than the service SLO (rule of the extra 9)',
      'Blast radius of one cell or shard ≤ <b>1/N</b> of customers (e.g. ≤ 12.5% with 8 cells)',
      'Mean time to detect (MTTD) in minutes, not hours: alerting catches a full outage within ~1–5 min',
      'Survive the loss of one availability zone (AZ) with <b>no scaling action</b>: the spare capacity is already running (N+1)',
      'A release reaches at most one cell or one AZ at a time, then waits (bake time) before going further',
      'Every soft dependency has a tested fallback (cache, default, queue)'
    ],
    outOfScope: [
      '<b>Multiplying replicas without asking what they share</b> (region, release, configuration, bug): independence is assumed, not given',
      '<b>Promising more nines than your dependencies</b>: 99.99% on top of a 99.9% hard dependency',
      '<b>Global singletons</b> in the request path: one thing that everything needs (one config service, one lock, one DNS provider)',
      '<b>Failover that needs the control plane</b> during the event it is meant to survive',
      '<b>Counting only MTBF</b>: ignoring detection and repair time'
    ]
  },

  calculator: {
    intro: 'Two small models. <b>Model 1 (first three inputs and outputs):</b> a request passes through several components that are all needed (a chain). You set how reliable one component is, how many are in the chain, and how many spare copies each has. The result is the availability of the whole chain and what that means in downtime per month. <b>Model 2 (last two inputs, last three outputs):</b> one service that breaks now and then. You set how long it runs between failures (MTBF) and how long a repair takes (MTTR). Look for how far the chain falls below a single component. Try this: with the defaults the chain is only 99.5% (3.6 hours down a month). Now raise copies per component from 1 to 2 and watch it jump to about 99.9995%. Then halve the repair time and see the downtime halve.',
    inputs: [
      { id: 'a', label: 'Availability of one component', help: 'Share of time one component works. 99.9% means it is down about 44 minutes a month. Higher is better.', min: 90, max: 99.999, step: 0.001, value: 99.9, unit: '%', fmt: 'raw' },
      { id: 'n', label: 'Components that are all needed (chain length)', help: 'How many hard dependencies one request passes through, one after the other. Each one multiplies the availability down. Fewer is better.', min: 1, max: 12, value: 5 },
      { id: 'r', label: 'Copies of each component (any one is enough)', help: 'Spare copies in parallel. A component is down only when all its copies are down at once. More is better, and costs more.', min: 1, max: 4, value: 1 },
      { id: 'mtbf', label: 'Time between failures of one service (MTBF)', help: 'Mean time between failures: how many hours the service runs, on average, before it breaks. 720 hours is about once a month. Higher is better.', min: 24, max: 8760, value: 720, log: true, unit: 'h' },
      { id: 'mttr', label: 'Time to repair that service (MTTR)', help: 'Mean time to recovery: minutes from the failure until the service works again, including the time to notice. Lower is better.', min: 1, max: 600, value: 60, log: true, unit: 'min' }
    ],
    outputs: [
      { label: 'Availability of the whole chain = (1 − (1 − A)ʳ)ⁿ', help: 'A is one component, r the copies of each, n the chain length. Higher is better. With 1 copy this is simply A multiplied by itself n times.', f: (v) => { const u = 1 - v.a / 100; const A = Math.pow(1 - Math.pow(u, v.r), v.n); return (A * 100).toFixed(A > 0.9999 ? 5 : 3) + '%'; } },
      { label: 'Downtime of the chain per month (730 h)', help: 'The same number as time: the share that is down, times the 730 hours of an average month. Lower is better.', f: (v) => { const u = 1 - v.a / 100; const A = Math.pow(1 - Math.pow(u, v.r), v.n); const m = (1 - A) * 730 * 60; return m < 1 ? (m * 60).toFixed(1) + ' s' : m < 120 ? m.toFixed(1) + ' min' : (m / 60).toFixed(1) + ' h'; } },
      { label: 'Number of nines of the chain', help: '3.00 means exactly 99.9% and 4.00 means 99.99%. Higher is better. Worked out as −log₁₀ of the share of time down.', f: (v) => { const u = 1 - v.a / 100; const A = Math.pow(1 - Math.pow(u, v.r), v.n); return (-Math.log10(Math.max(1e-12, 1 - A))).toFixed(2); } },
      { label: 'Availability of the one service = MTBF / (MTBF + MTTR)', help: 'Time working divided by total time. Higher is better.', f: (v) => { const A = v.mtbf / (v.mtbf + v.mttr / 60); return (A * 100).toFixed(4) + '%'; } },
      { label: 'Downtime of that service per month', help: 'What that availability means in minutes or hours a month. Lower is better.', f: (v) => { const A = v.mtbf / (v.mtbf + v.mttr / 60); const m = (1 - A) * 730 * 60; return m < 120 ? m.toFixed(1) + ' min' : (m / 60).toFixed(1) + ' h'; } },
      { label: 'If you repair twice as fast', help: 'The new availability with half the repair time, and the downtime saved each month. It shows that faster repair is worth as much as failing less often.', f: (v) => { const A1 = v.mtbf / (v.mtbf + v.mttr / 60), A2 = v.mtbf / (v.mtbf + v.mttr / 120); const s = (A2 - A1) * 730 * 60; return (A2 * 100).toFixed(4) + '% (saves ' + (s < 120 ? s.toFixed(1) + ' min' : (s / 60).toFixed(1) + ' h') + '/month)'; } }
    ],
    note: '<b>How the numbers are worked out.</b> The first three outputs take the availability of one component, improve it for the spare copies (a component fails only when all copies fail), and multiply it once for each component in the chain. The last three outputs describe one service from its time between failures (<b>MTBF</b>) and its repair time (<b>MTTR</b>). A month is 730 hours, the average (8,760 hours ÷ 12). Everything assumes failures are <b>independent</b> and every component in the chain is a hard dependency. A correlated failure (same release, same region) makes real numbers worse than these. <b>What to notice:</b> a long chain of good components is poor, one spare copy repairs most of the damage, and halving MTTR roughly halves downtime. That is the same gain as doubling MTBF, and usually much cheaper.'
  },

  api: [
    { m: 'DOC', p: 'Dependency inventory', d: 'Every service this one calls (its downstream dependencies), marked <b>hard</b> (request fails without it) or <b>soft</b> (degrades), with its published SLO, the fallback, and the timeout and retry budget. This is the input to the composite availability math.' },
    { m: 'SLO', p: 'Composite availability budget', d: 'Target (e.g. 99.95%), own-code budget and per-dependency budget. Treynor et al. suggest that the service\'s own failures and its dependencies\' failures share the budget; dependencies should offer about one more nine.' },
    { m: 'ADR', p: 'ADR: cell-based architecture', d: 'Partition key (customer or tenant id), cell size and max cells, router design, what is shared across cells (ideally nothing), migration of customers between cells, and deploy order (one cell, bake, then waves).' },
    { m: 'POLICY', p: 'Deployment wave policy', d: 'Canary in one cell or AZ, bake time, then waves of growing size; never more than one AZ per region at once. Turns "one bad push" from a correlated failure into a one-cell failure.' },
    { m: 'YAML', p: 'Shuffle-shard config', d: 'Workers n, shard size k, assignment hash (tenant id → k workers), and the overlap guarantee. Grafana Mimir exposes this as per-tenant <code>*_tenant_shard_size</code> settings.' },
    { m: 'SQL', p: 'Incident metrics query', d: 'Mean time to detect (MTTD), to acknowledge (MTTA) and to recover (MTTR) per service per quarter from the incident table. Report the mean, the median and the 90th percentile (p90: the value that 90% of incidents stay under). Use it to decide whether to invest in detection, paging or repair.' }
  ],
  dataModel: [
    { name: 'dependency', store: 'Postgres (service catalog)', fields: [['service', 'text', 'pk'], ['depends_on', 'text', 'pk'], ['criticality', 'enum(hard, soft)'], ['published_slo', 'numeric(7,5)'], ['fallback', 'text'], ['timeout_ms', 'int']], note: 'Walk this graph to compute the composite availability of any service.' },
    { name: 'incident', store: 'Postgres', fields: [['incident_id', 'uuid', 'pk'], ['service', 'text', 'idx'], ['started_at', 'timestamptz'], ['detected_at', 'timestamptz'], ['acked_at', 'timestamptz'], ['resolved_at', 'timestamptz'], ['cells_affected', 'int'], ['cause', 'text']], note: 'Four timestamps give MTTD, MTTA and MTTR; cells_affected measures blast radius.' },
    { name: 'cell_assignment', store: 'DynamoDB / Postgres', fields: [['tenant_id', 'text', 'pk'], ['cell_id', 'text', 'idx'], ['shard_workers', 'int[]'], ['assigned_at', 'timestamptz'], ['migrating_to', 'text']], note: 'Read by the router on every request, so it is cached and must work if the control plane is down.' }
  ],

  architecture: {
    title: 'Cells behind a thin router, with hard and soft dependencies',
    nodes: [
      { id: 'users', label: 'Customers', sub: 'tenant id in request', kind: 'client', wide: [90, 0], tall: [70, 0], tip: 'The partition key (customer or tenant id) decides which cell serves the request.' },
      { id: 'dns', label: 'DNS', sub: 'shuffle-sharded', kind: 'edge', wide: [290, 0], tall: [210, 0], tip: 'Route 53 gives each hosted zone 4 of 2048 virtual name servers, so one zone under attack rarely overlaps fully with another.' },
      { id: 'router', label: 'Cell router', sub: 'thin, cached map', kind: 'edge', wide: [490, 0], tall: [210, 105], tip: 'The one shared layer. Keep it as simple as possible: look up tenant → cell and forward. It must keep working with a stale map.' },
      { id: 'ctrl', label: 'Control plane', sub: 'placement, scaling', kind: 'compute', wide: [890, 0], tall: [350, 0], tip: 'Creates cells, moves tenants and pushes the routing map. If it fails, the data plane keeps serving with what it has (static stability).' },
      { id: 'cellA', label: 'Cell A', sub: 'app + data, 3 AZ', kind: 'service', wide: [290, 110], tall: [70, 210], tip: 'A complete copy of the workload. No calls to other cells.' },
      { id: 'cellB', label: 'Cell B', sub: 'app + data, 3 AZ', kind: 'service', wide: [490, 110], tall: [210, 210], tip: 'A complete copy of the workload. No calls to other cells.' },
      { id: 'cellC', label: 'Cell C', sub: 'app + data, 3 AZ', kind: 'service', wide: [690, 110], tall: [350, 210], tip: 'A complete copy of the workload. No calls to other cells.' },
      { id: 'auth', label: 'Auth', sub: 'hard dependency', kind: 'service', wide: [150, 220], tall: [70, 315], tip: 'Without auth the request cannot proceed: its availability multiplies into yours. Cache tokens or validate JWTs locally to soften it.' },
      { id: 'db', label: 'Cell database', sub: 'primary', kind: 'store', wide: [400, 220], tall: [210, 315], tip: 'Each cell has its own database, so a database failure is contained to one cell.' },
      { id: 'dbr', label: 'Standby replica', sub: 'other AZ', kind: 'store', wide: [620, 220], tall: [210, 420], tip: 'Parallel redundancy: 1 − (1 − A)² if the two fail independently. Same AZ or same bad migration breaks that assumption.' },
      { id: 'recs', label: 'Recommendations', sub: 'soft dependency', kind: 'service', wide: [850, 220], tall: [350, 315], tip: 'If it fails, the page renders without recommendations: it does not count against availability.' }
    ],
    edges: [
      { from: 'users', to: 'dns' },
      { from: 'dns', to: 'router' },
      { from: 'ctrl', to: 'router', dashed: true, label: 'map' },
      { from: 'router', to: 'cellA' },
      { from: 'router', to: 'cellB' },
      { from: 'router', to: 'cellC' },
      { from: 'cellB', to: 'auth' },
      { from: 'cellA', to: 'db' },
      { from: 'cellB', to: 'db' },
      { from: 'cellC', to: 'db' },
      { from: 'db', to: 'dbr', bidi: true },
      { from: 'cellB', to: 'recs', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'chain', title: 'One request: multiply the chain, then add a spare', tone: 'info',
      steps: [
        { text: 'A request passes the name lookup (DNS), the router, a cell, login (auth) and the database. All five are <b>hard</b> dependencies: if any one fails, the request fails. Parts that are all needed are "in <b>series</b>", and their availabilities multiply: A = A₁ × A₂ × … × Aₙ.', flow: ['users>dns', 'dns>router', 'router>cellB', 'cellB>auth', 'cellB>db'] },
        { text: 'With five hard steps at 99.9% each: 0.999⁵ ≈ <b>99.5%</b>, about <b>3.6 hours of downtime a month</b>. One part alone would be down 44 minutes. <b>This is the problem:</b> the chain is always worse than its weakest link.', status: 'problem', nodes: ['cellB', 'auth', 'db'], warn: ['cellB'], badges: { cellB: ['≈ 99.5%', 'warn'] } },
        { text: 'Fix 1, a spare copy. The database has a standby in another availability zone (AZ: a separate data centre in the same region). If each copy is 99.9% and they fail <b>independently</b>, both are down together only 0.001 × 0.001 of the time. The pair is <b>99.9999%</b>, not counting the time it takes to switch over.', status: 'fix', flow: ['db>dbr'], ok: ['db', 'dbr'], badges: { dbr: ['1 − (1 − A)²', 'ok'] } },
        { text: 'Fix 2, make a dependency <b>soft</b>. If Recommendations fails, the page is shown without it. A soft dependency drops out of the multiplication completely. This is often the cheapest nine you can buy.', status: 'fix', flow: ['cellB>recs'], ok: ['recs'], badges: { recs: ['not in the product', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a spare copy</b> for parts you cannot work without, such as the database. <b>Choose a soft dependency</b> for anything the user can live without for a while: recommendations, reviews, analytics. <b>Never</b> promise more than the multiplied chain can give.', status: 'choose', nodes: ['db', 'dbr', 'recs'], badges: { recs: ['soft where possible', 'info'] } }
      ]
    },
    {
      id: 'poison', title: 'One bad request: how many customers go down?', tone: 'err',
      steps: [
        { text: 'A customer sends a request that triggers a crash bug. This is called a <b>poison request</b>. The customer\'s software retries, and each retry crashes the next server it reaches.', status: 'problem', flow: ['users>dns', 'dns>router', 'router>cellB'], err: ['cellB'], badges: { cellB: ['crash loop', 'err'] }, tone: 'err' },
        { text: 'Without cells, those retries would reach <b>every</b> server: a 100% outage caused by one customer. With 3 cells, only the customers assigned to cell B are down. The share of customers hit, the <b>blast radius</b>, is about <b>33%</b>.', status: 'fix', nodes: ['cellA', 'cellC'], ok: ['cellA', 'cellC'], badges: { cellA: ['healthy', 'ok'], cellC: ['healthy', 'ok'] } },
        { text: 'Better still: <b>shuffle sharding</b> inside the cell. Each customer gets its own random 2 of the 8 workers. There are C(8,2) = 28 different pairs. Only a customer with the <b>same pair</b> as the bad customer loses everything: 1 pair in 28. A customer sharing one worker still has the other.', status: 'fix', nodes: ['cellB'], warn: ['cellB'], badges: { cellB: ['1/28 combos', 'warn'] } },
        { text: 'The router blocks the customer that sends the poison request, and cell B recovers.', status: 'correct', flow: ['router>cellB'], ok: ['cellB'], badges: { router: ['tenant blocked', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose cells and shuffle sharding</b> when many customers share one system and one of them could hurt the rest. More cells mean a smaller blast radius, and more to deploy, watch and pay for. <b>Skip them</b> for a system with one customer or one internal team: there is nobody to protect from whom.', status: 'choose', nodes: ['router', 'cellA', 'cellB', 'cellC'], badges: { router: ['isolate tenants', 'info'] } }
      ]
    },
    {
      id: 'deps', title: 'A dependency goes down: hard versus soft', tone: 'warn',
      steps: [
        { text: 'The login service (auth) is down for 30 minutes. Every cell needs it for every request, so it is a <b>hard</b> dependency of all of them. All cells fail together. Cells do not help here: auth is shared by all of them.', status: 'problem', flow: ['cellB>auth'], err: ['auth', 'cellA', 'cellB', 'cellC'], badges: { auth: ['down 30 min', 'err'] }, tone: 'err' },
        { text: 'This is why the <b>rule of the extra 9</b> exists. A service that promises 99.99% needs its hard dependencies at about 99.999%. If auth is only 99.99% itself, it uses up the whole downtime allowance and leaves nothing for your own failures.', status: 'problem', nodes: ['auth'], badges: { auth: ['needs +1 nine', 'warn'] } },
        { text: 'The fix: stop calling auth on every request. A login token (a JSON Web Token, JWT) carries a signature. Each cell checks the signature <b>by itself</b> with keys it has saved. Auth is now needed only at login, so for most requests the hard dependency has become soft.', status: 'fix', nodes: ['cellB', 'auth'], ok: ['cellB'], badges: { cellB: ['JWT verify local', 'ok'] } },
        { text: 'Recommendations fails on the same day. Pages are shown with a default list, and users barely notice. <b>This is the right behaviour</b>: a soft dependency does not multiply into your availability.', status: 'correct', flow: ['cellB>recs'], warn: ['recs'], ok: ['cellB'], badges: { recs: ['fallback', 'warn'] }, tone: 'ok' },
        { text: '<b>For each dependency, choose:</b> can the user still be served without it? If yes, build and test a fallback and make it soft. If no, demand one more nine from it than you promise, or keep your own saved copy of what it gives you.', status: 'choose', nodes: ['auth', 'recs'], badges: { auth: ['soften or +1 nine', 'info'] } }
      ]
    },
    {
      id: 'static', title: 'A data centre is lost while the management system is down', tone: 'warn',
      steps: [
        { text: 'One availability zone fails. A design that reacts by <b>starting new servers</b> now needs the control plane (the system that starts servers and changes configuration). During a big failure the control plane is overloaded or broken itself.', status: 'problem', nodes: ['ctrl', 'db'], err: ['ctrl'], warn: ['db'], badges: { ctrl: ['impaired', 'err'] }, tone: 'warn' },
        { text: 'The fix is <b>static stability</b> (described in the AWS Builders\' Library). Each cell already runs enough servers in the remaining zones to carry the full load (N+1: one more unit than needed). Nothing has to be created. Traffic simply shifts.', status: 'fix', nodes: ['cellA', 'cellB', 'cellC'], ok: ['cellA', 'cellB', 'cellC'], badges: { cellB: ['N+1 per AZ', 'ok'] } },
        { text: 'The standby database takes over as the main one. This switch is called a failover, and the time it takes counts as downtime. The 99.9999% from the parallel formula is only true if the failover is fast and has been tested.', status: 'tradeoff', flow: ['dbr>db'], warn: ['dbr'], badges: { dbr: ['promoted', 'warn'] } },
        { text: 'The router keeps using the customer-to-cell map it already has in memory. The control plane recovers later. No user request waited for it.', status: 'correct', flow: ['users>dns', 'dns>router', 'router>cellA'], ok: ['router'], badges: { router: ['stale map ok', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose static stability</b> (spare capacity already running) for anything that must survive the loss of a zone: you pay for idle servers all year. <b>Choose "start servers when needed"</b> only for work that can wait, such as batch jobs. It is cheaper, and it fails exactly when you need it most.', status: 'choose', nodes: ['ctrl', 'router'], badges: { ctrl: ['not in the request path', 'info'] } }
      ]
    },
    {
      id: 'correlated', title: 'One bad configuration change hits every copy', tone: 'err',
      steps: [
        { text: 'A bad configuration is pushed to <b>all cells at the same moment</b>. The maths assumed 3 independent cells. In reality they all share one cause, so they all fail together.', status: 'wrong', flow: ['ctrl>router', ['router>cellA', 'router>cellB', 'router>cellC']], err: ['cellA', 'cellB', 'cellC'], badges: { ctrl: ['global push', 'err'] }, tone: 'err' },
        { text: 'The redundancy formulas assume independence. Suppose a share β (beta) of all failures hits every copy at once. This is the <b>common-cause</b> or beta-factor model. Then the time down can never be less than β × the time one copy is down, however many copies you add.', status: 'problem', nodes: ['cellA', 'cellB', 'cellC'], badges: { cellB: ['β × u floor', 'err'] } },
        { text: 'The fix: <b>release in waves</b>. Change one cell first (the canary), wait and watch it (bake time), then change the rest. A bad configuration now breaks one cell, not all. That gives back the independence the maths needs.', status: 'fix', flow: ['ctrl>router', 'router>cellA'], warn: ['cellA'], ok: ['cellB', 'cellC'], badges: { cellA: ['canary cell', 'warn'] } },
        { text: 'Add automatic rollback: when the alarms of the canary cell fire, the change is undone without waiting for a person. That shortens the repair time (<b>MTTR</b>), and halving MTTR halves downtime just as halving the failure rate would.', status: 'fix', nodes: ['cellA'], ok: ['cellA'], badges: { cellA: ['rolled back', 'ok'] }, tone: 'ok' },
        { text: '<b>Always release in waves</b> when you rely on redundancy: spare copies are worth nothing against a change that reaches all of them at once. <b>A push to everything at once</b> is acceptable only for a single-copy system, where there is no independence to lose.', status: 'choose', nodes: ['ctrl'], badges: { ctrl: ['waves, then all', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Start with arithmetic: turn the target into minutes per month, then multiply the hard dependencies. If the chain cannot reach the target, pick from the tools below. Each one fixes a different cause.', status: 'choose', flow: ['users>dns', 'dns>router', 'router>cellB', 'cellB>auth', 'cellB>db'], badges: { cellB: ['multiply first', 'info'] } },
        { text: '<b>The chain is too long:</b> make dependencies soft with a tested fallback, and ask for one more nine from the ones that stay hard. This is cheap, so do it first.', status: 'correct', nodes: ['auth', 'recs'], ok: ['recs'], warn: ['auth'], badges: { recs: ['soft + fallback', 'ok'], auth: ['+1 nine', 'warn'] }, tone: 'ok' },
        { text: '<b>A single copy can fail:</b> add spare copies in separate zones, with the spare capacity already running. Choose this for every part that stays in the hard chain.', status: 'correct', flow: ['db>dbr'], ok: ['db', 'dbr', 'cellA', 'cellB', 'cellC'], badges: { dbr: ['spare, other AZ', 'ok'] }, tone: 'ok' },
        { text: '<b>One customer can hurt all the others:</b> split customers into cells, and use shuffle sharding inside them. Choose this for large systems shared by many customers. It is too much for a small internal tool.', status: 'correct', nodes: ['router', 'cellA', 'cellB', 'cellC'], ok: ['cellA', 'cellC'], err: ['cellB'], badges: { cellB: ['only 1/3 hit', 'err'] }, tone: 'ok' },
        { text: '<b>Repairs are slow:</b> invest in faster detection and automatic rollback. Halving the repair time (MTTR) halves downtime, usually for far less money than more hardware.', status: 'correct', nodes: ['ctrl', 'cellA'], ok: ['cellA'], badges: { cellA: ['auto rollback', 'ok'] }, tone: 'ok' },
        { text: '<b>Never</b> multiply in spare copies without asking what they share. Copies in the same region, on the same release, or with the same bug fail together, and then the formulas on this page give numbers that are far too good.', status: 'wrong', flow: ['ctrl>router', ['router>cellA', 'router>cellB', 'router>cellC']], err: ['ctrl'], badges: { ctrl: ['shared cause', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are designing one service. Each copy of it works 99.9% of the time, and it calls 4 other services that are each 99.9% available. Many customers (tenants) share it. Pick one option in each row, then read the diagram, the meters and the verdict. A green bar is good and a red bar is bad. Availability, downtime and blast radius follow the formulas on this page. Cost and complexity are <em>illustrative</em>.',
    diagram: null,
    meterHelp: {
      'Availability': 'Share of time the service works, counting its own copies and its hard dependencies. Higher is better. "Nines" counts the 9s: 3.0 = 99.9%.',
      'Downtime / month': 'The same availability as time lost in an average month of 730 hours. Lower is better.',
      'Blast radius (one bad tenant)': 'Share of customers who lose service completely when one customer sends requests that crash its servers. Lower is better.',
      'Infrastructure cost': 'Servers you pay for, compared with a single copy (1.0×). Lower is better.',
      'Complexity': 'How much there is to build, release and operate. Lower is better.',
      'Correlated-failure risk': 'β (beta): the share of failures that hit all copies at once, for example a bad release. Lower is better, because spare copies do not help against these.'
    },
    controls: [
      { id: 'red', label: 'Spare copies (redundancy)', hint: 'How many copies of your own service run, and how they share the work.', type: 'seg', value: 'aa', options: [
        { v: 'none', l: 'None (single copy)', hint: 'One copy. Cheapest and simplest. Every failure is a full outage until it is repaired.' },
        { v: 'ap', l: 'Active-passive', hint: 'One copy serves and a standby waits. When the active copy fails, the standby takes over after a short gap (failover). You pay for a copy that normally does nothing.' },
        { v: 'aa', l: 'Active-active (3 AZ)', hint: 'Three copies in three availability zones (AZs, separate data centres) all serve at once. Losing one causes no gap, as long as the other two can carry the load.' },
        { v: 'cells', l: 'Cells (8 × 3 AZ)', hint: 'Eight complete, separate copies of the whole system, each over 3 zones, each serving one eighth of the customers. A failure stays in one cell. Most to build and run.' }] },
      { id: 'dep', label: 'How much you need the 4 services you call', hint: 'A hard dependency fails your request when it is down. A soft one does not.', type: 'seg', value: 'hard', options: [
        { v: 'hard', l: 'All 4 hard', hint: 'Every request needs all four. Nothing extra to build, but their downtime is added to yours.' },
        { v: 'mixed', l: '1 hard, 3 soft', hint: 'Three have a fallback (a saved value, a default or a queue), so only one can fail your request. Each fallback must be built and tested.' },
        { v: 'soft', l: 'All soft / async', hint: 'No request fails because of another service: everything has a fallback or is done later through a queue. Best availability, most design work.' }] },
      { id: 'shard', label: 'How customers are spread over the 8 workers', hint: 'Decides how many other customers go down when one customer crashes the workers it uses.', type: 'seg', value: 'none', options: [
        { v: 'none', l: 'None: everyone on all workers', hint: 'Every customer can reach every worker. Simple and efficient. One bad customer can crash them all: 100% affected.' },
        { v: 'simple', l: 'Simple: 4 shards of 2', hint: 'Workers are cut into 4 fixed groups of 2, and each customer belongs to one group. A bad customer takes down its group: 25% of customers.' },
        { v: 'shuffle', l: 'Shuffle: 2 of 8 per tenant', hint: 'Each customer gets its own random pair out of 28 possible pairs. Only customers with the same pair go fully down: about 3.6%. Needs clients that retry on their other worker.' }] },
      { id: 'deploy', label: 'How a new release goes out', hint: 'A release is the most common cause of a failure that hits every copy at once.', type: 'seg', value: 'global', options: [
        { v: 'global', l: 'Global push', hint: 'Everything gets the new version at the same moment. Fast. A bad version breaks every copy together.' },
        { v: 'waves', l: 'Waves (cell / AZ at a time)', hint: 'One cell or zone first, wait and watch, then the rest in steps. Slower. A bad version breaks only the first part.' }] }
    ],
    evaluate(s) {
      const a = 0.999, u = 1 - a;
      const clamp = (x) => Math.max(0, Math.min(1, x));
      // common-cause fraction: global pushes and shared regions correlate failures
      const beta = (s.deploy === 'global' ? 0.2 : 0.05) * (s.red === 'cells' ? 0.5 : 1);
      let uSvc;
      if (s.red === 'none') uSvc = u;
      else if (s.red === 'ap') uSvc = beta * u + Math.pow((1 - beta) * u, 2) + 0.0002;          // + failover gap (illustrative)
      else uSvc = beta * u + 3 * Math.pow((1 - beta) * u, 2);                                    // need 2 of 3 AZs
      const hard = { hard: 4, mixed: 1, soft: 0 }[s.dep];
      const A = (1 - uSvc) * Math.pow(a, hard);
      const downMin = (1 - A) * 730 * 60;
      const nines = -Math.log10(1 - A);
      let blast = { none: 1, simple: 0.25, shuffle: 1 / 28 }[s.shard];
      if (s.red === 'cells') blast /= 8;
      const cost = { none: 1, ap: 2, aa: 1.6, cells: 2 }[s.red] * (s.dep === 'hard' ? 1 : 1.1) * (s.shard === 'none' ? 1 : 1.05);
      const cx = clamp({ none: 0.1, ap: 0.35, aa: 0.4, cells: 0.7 }[s.red] + { hard: 0, mixed: 0.1, soft: 0.2 }[s.dep] + { none: 0, simple: 0.05, shuffle: 0.12 }[s.shard] + (s.deploy === 'waves' ? 0.05 : 0));
      const corr = s.red === 'none' ? 0.5 : clamp(beta * 3.5);
      const pct = (x) => (x * 100).toFixed(blast < 0.01 ? 2 : 1) + '%';
      const dm = downMin < 120 ? downMin.toFixed(1) + ' min' : (downMin / 60).toFixed(1) + ' h';

      const metrics = [
        { k: 'Availability', v: (A * 100).toFixed(nines > 4 ? 4 : 3) + '% (' + nines.toFixed(1) + ' nines)', s: clamp((nines - 2) / 3) },
        { k: 'Downtime / month', v: dm, s: clamp(1 - Math.log10(Math.max(downMin, 1)) / Math.log10(500)) },
        { k: 'Blast radius (one bad tenant)', v: pct(blast) + ' of customers', s: clamp(1 - Math.log10(blast * 400) / Math.log10(400)), hint: 'fully affected' },
        { k: 'Infrastructure cost', v: cost.toFixed(1) + '× baseline', s: clamp(1 - (cost - 1) / 1.5), hint: 'illustrative' },
        { k: 'Complexity', v: cx < 0.3 ? 'low' : cx < 0.55 ? 'moderate' : cx < 0.8 ? 'high' : 'very high', s: 1 - cx },
        { k: 'Correlated-failure risk', v: s.red === 'none' ? 'n/a: one copy' : 'β ≈ ' + Math.round(beta * 100) + '% common cause', s: 1 - corr, hint: 'beta-factor' }
      ];
      const notes = [];
      if (hard === 4) notes.push('Four hard dependencies at 99.9% alone cap you at 0.999⁴ ≈ <b>99.6%</b>, about 2.9 h a month, whatever your own redundancy.');
      if (s.dep === 'mixed') notes.push('Three dependencies now have fallbacks; only one 99.9% hard dependency multiplies in. By the rule of the extra 9 it should be ~99.99%.');
      if (s.red === 'ap') notes.push('Active-passive pays for a standby that serves nothing, and every failure still costs a <b>failover gap</b> (detection + promotion), shown here as an illustrative extra 0.02%.');
      if (s.red !== 'none') notes.push('With β = ' + Math.round(beta * 100) + '% of failures common to all copies, unavailability can never drop below β × 0.1% = <b>' + (beta * 0.1).toFixed(3) + '%</b>, however many replicas you add.');
      if (s.shard === 'shuffle') notes.push('C(8, 2) = 28 distinct worker pairs: a tenant that kills its 2 workers fully takes down only tenants on the same pair; 12 of the 28 pairs lose one worker and survive on the other.');
      if (s.shard === 'simple') notes.push('Simple sharding: the bad tenant takes its whole shard, so a quarter of tenants go down with it.');
      if (s.deploy === 'global') notes.push('A global push is the classic common cause: every copy gets the same bug at the same time.');

      let verdict;
      if (s.red === 'none') verdict = '❌ <b>Bad for anything users depend on.</b> With a single copy, every failure is a full outage for as long as the repair takes: about ' + dm + ' a month here. Only acceptable for a test system or an internal tool. <b>To fix it:</b> choose "Active-active (3 AZ)" before changing anything else.';
      else if (hard === 4 && s.red !== 'none') verdict = '⚠ <b>Bad value: you pay for spare copies and the dependencies waste them.</b> Four hard calls at 99.9% limit you to about 99.6% (' + dm + ' down a month), whatever your own redundancy. <b>To fix it:</b> choose "1 hard, 3 soft" or "All soft / async", or demand one more nine from each dependency.';
      else if (s.deploy === 'global') verdict = '⚠ <b>Risky for a service that relies on its spare copies.</b> A release pushed everywhere at once can break all copies together, and the redundancy maths assumes that never happens. <b>To fix it:</b> choose "Waves".';
      else if (s.red === 'cells' && s.shard === 'shuffle') verdict = '✅ <b>Good for a large system shared by many customers.</b> Cells plus shuffle sharding plus releases in waves: one bad customer or one bad release reaches only a small part (the approach AWS describes). The price is real cost and complexity, so it is too much for a small product.';
      else if (s.red === 'aa' || s.red === 'cells') verdict = '👍 <b>Good for most production services.</b> Several active copies, dependencies that can fail without failing you, and releases in waves. One gap remains if customers share workers: one bad customer can still hurt many. <b>To close it:</b> choose "Shuffle" sharding, and cells if the system is large.';
      else verdict = '👍 <b>Acceptable for a service that can tolerate a short gap.</b> Active-passive is simpler than active-active, but you pay for an idle standby and every failure costs the switch-over time. <b>To improve it:</b> test the failover regularly, or choose "Active-active (3 AZ)" to remove the gap.';

      return {
        metrics, verdict, notes,
        labels: {
          cellA: { label: s.red === 'cells' ? 'Cell A' : 'Replica A', sub: s.red === 'ap' ? 'active' : 'serving' },
          cellB: { label: s.red === 'cells' ? 'Cell B' : 'Replica B', sub: s.red === 'ap' ? 'passive standby' : 'serving' },
          auth: { label: 'Auth', sub: s.dep === 'soft' ? 'soft (cached JWT keys)' : 'hard dependency' },
          recs: { label: 'Recommendations', sub: s.dep === 'hard' ? 'hard (no fallback)' : 'soft dependency' },
          ctrl: { label: 'Control plane', sub: s.deploy === 'waves' ? 'deploys in waves' : 'global push' }
        },
        hide: s.red === 'none' ? ['cellA', 'cellC', 'dbr'] : s.red === 'ap' ? ['cellC'] : [],
        err: s.red === 'none' ? ['cellB'] : [],
        warn: (s.dep === 'hard' ? ['auth', 'recs'] : s.dep === 'mixed' ? ['auth'] : []).concat(s.deploy === 'global' ? ['ctrl'] : []),
        ok: s.deploy === 'waves' && s.red !== 'none' ? ['router'] : [],
        badges: { router: [pct(blast) + ' blast', blast > 0.2 ? 'err' : blast > 0.05 ? 'warn' : 'ok'], cellB: [(A * 100).toFixed(3) + '%', nines >= 3 ? 'ok' : 'warn'] },
        flow: ['users>dns', 'dns>router', s.red === 'none' ? 'router>cellB' : ['router>cellA', 'router>cellB'], 'cellB>auth', 'cellB>db'].concat(s.red === 'none' ? [] : ['db>dbr'])
      };
    }
  },

  widget: {
    title: 'Reliability block diagram + shuffle-sharding lab',
    caption: 'Two experiments. <b>Top: a request path of four stages</b>: the load balancer (LB), the application servers (App), the database (DB) and the login service (Auth). All four stages are needed, so their availabilities multiply (series). Inside a stage, each box is one copy (parallel), and "need k of n" says how many of the n copies must be working. Try this order: press <b>One copy of each</b> and read the total, then <b>Extra copies</b> and see the total rise. Use + on the weakest stage. Then switch the list from "Copies fail independently" to "10% of failures hit all copies" and watch the gain shrink. The message under the diagram says whether the result is good or a problem, and what to change. <b>Bottom: one bad customer crashes the workers it uses.</b> Each square is a customer (tenant); red means it lost all its workers, amber means it lost some and survives. Compare <b>Fixed groups</b> with <b>Random set per customer</b> (shuffle sharding) and count the red squares.'
  },

  realWorld: {
    intro: 'The math is old reliability engineering; the useful additions are Google\'s dependency rule and AWS\'s isolation patterns. Numbers below are quoted from the sources.',
    timeline: [
      { when: '2016', who: 'Google (SRE book)', title: 'The availability table', text: 'The SRE book\'s appendix lists allowed downtime per year, quarter, month, week and day for each level, assuming no planned downtime, and "Embracing Risk" argues that each extra nine costs far more than the last.', src: 0 },
      { when: '2014', who: 'AWS (Route 53)', title: 'Shuffle sharding at Route 53', text: 'Colm MacCárthaigh describes giving each hosted zone <b>4 of 2048 virtual name servers</b>. That is about <b>730 billion</b> combinations, so a DDoS against one zone rarely takes out all name servers of another.', src: 2 },
      { when: '2017', who: 'Google (ACM Queue)', title: 'The Calculus of Service Availability', text: 'Treynor, Dahlin, Rau and Beyer: a service cannot be more available than the intersection of its critical dependencies, so each should offer about <b>one more nine</b> ("rule of the extra 9"). 99.99% leaves about <b>53 minutes a year</b>, which dependencies alone can use up.', src: 1 },
      { when: 'Builders\' Library', who: 'AWS (Colm MacCárthaigh)', title: 'Workload isolation using shuffle-sharding', text: 'Explains why simple sharding still loses a whole shard to one bad customer, and how giving each customer its own combination of workers shrinks the overlap (e.g. 8 workers in pairs gives C(8, 2) = <b>28</b> combinations: our arithmetic). The client must retry across its workers.', src: 3 },
      { when: 'Builders\' Library', who: 'AWS', title: 'Static stability using Availability Zones', text: 'The article explains why EC2 pre-provisions capacity across AZs so the <b>data plane keeps working</b> without control-plane actions when a zone fails, instead of reacting by launching new capacity.', src: 4 },
      { when: '2023', who: 'AWS (whitepaper)', title: 'Reducing the Scope of Impact with Cell-Based Architecture', text: 'A <b>cell</b> is a complete, independent instance of the workload; a thin router sends each customer to one cell by partition key. Cells limit how many customers a failure reaches and let deployments roll out <b>one cell at a time</b>.', src: 5 },
      { when: '2023–24', who: 'Slack', title: 'Migration to a cellular architecture', text: 'After availability-zone incidents leaked into user-visible outages, Slack moved critical services to <b>AZ-scoped cells</b> so traffic can be drained away from a failing zone.', src: 6 },
      { when: '2020s', who: 'Grafana Labs', title: 'Shuffle sharding in Cortex / Mimir', text: 'Multi-tenant Prometheus backends give each tenant its own subset of ingesters and queriers, so one tenant\'s overload does not take down others.', src: 7 }
    ],
    lessons: [
      'Translate every nine into <b>minutes</b>; then subtract what your dependencies will spend.',
      'Make dependencies <b>soft</b> before you buy more replicas.',
      'Redundancy only works if failures are <b>independent</b>: separate AZs, cells and deploy waves.',
      'Measure <b>MTTD and MTTR</b>; faster repair is often the cheapest availability.',
      'Isolate tenants: <b>cells</b> for blast radius, <b>shuffle sharding</b> for noisy neighbours.'
    ],
    sources: [
      { title: 'Appendix A - Availability Table', url: 'https://sre.google/sre-book/availability-table/', pub: 'Google, Site Reliability Engineering (2016)' },
      { title: 'The Calculus of Service Availability', url: 'https://queue.acm.org/detail.cfm?id=3096459', pub: 'Treynor, Dahlin, Rau, Beyer. ACM Queue 15(2), 2017' },
      { title: 'Shuffle Sharding: Massive and Magical Fault Isolation', url: 'https://aws.amazon.com/blogs/architecture/shuffle-sharding-massive-and-magical-fault-isolation', pub: 'AWS Architecture Blog, 2014' },
      { title: 'Workload isolation using shuffle-sharding', url: 'https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding', pub: 'Amazon Builders\' Library (Colm MacCárthaigh)' },
      { title: 'Static stability using Availability Zones', url: 'https://aws.amazon.com/builders-library/static-stability-using-availability-zones', pub: 'Amazon Builders\' Library' },
      { title: 'Reducing the Scope of Impact with Cell-Based Architecture', url: 'https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html', pub: 'AWS whitepaper, 2023' },
      { title: 'Slack\'s Migration to a Cellular Architecture', url: 'https://slack.engineering/slacks-migration-to-a-cellular-architecture/', pub: 'Slack Engineering' },
      { title: 'How shuffle sharding in Cortex leads to better scalability and more isolation', url: 'https://grafana.com/blog/how-shuffle-sharding-in-cortex-leads-to-better-scalability-and-more-isolation-for-prometheus/', pub: 'Grafana Labs blog' },
      { title: 'Chapter 3 - Embracing Risk', url: 'https://sre.google/sre-book/embracing-risk/', pub: 'Google, Site Reliability Engineering (2016)' }
    ]
  },

  tradeoffs: {
    headers: ['Approach', 'Availability gain', 'Blast radius', 'Cost', 'Main catch'],
    rows: [
      ['<b>Active-passive</b>', '1 − (1 − A)² minus failover gap', '100% during failover', '2× (idle standby)', 'Failover is rarely tested and often slow'],
      ['<b>Active-active (N+1 over 3 availability zones, AZs)</b>', '2-of-3: ≈ 1 − 3u² (u = one copy unavailable)', '100% if a bug hits all copies', '~1.5× (static stability headroom)', 'Correlated failures: same code, same config'],
      ['<b>Cells</b>', 'Per-cell like active-active', '≈ 1/N of customers', 'Router + per-cell overhead', 'Shared dependencies (auth, DNS) still global'],
      ['<b>Shuffle sharding</b>', 'Same fleet, better isolation', '≈ 1 / C(n, k) fully affected', 'Little extra hardware', 'Needs retrying clients and a tenant key'],
      ['<b>Soft dependencies</b>', 'Takes that dependency (its Aᵢ) out of the product', 'Degraded, not down', 'Fallback code + cache', 'Fallbacks rot unless exercised'],
      ['<b>Faster MTTR</b> (mean time to repair)', 'Halve MTTR ≈ halve downtime', 'Same, but shorter', 'Tooling, automation, drills', 'Hard to improve detection without good service level indicators (SLIs)']
    ]
  },

  failures: [
    { f: '<b>Hidden shared fate</b>: "redundant" replicas share a region, a database, a DNS provider or a config service', detect: 'Dependency graph review; chaos experiments that kill the shared component; postmortems where "both" failed', fix: 'Separate availability zones (AZs) or cells, remove global singletons, make the shared piece statically stable' },
    { f: '<b>Correlated deploys</b>: one push breaks every copy', detect: 'Incidents starting within minutes of a deploy across all cells', fix: 'Wave deploys (one cell / AZ first, bake time), automated rollback on canary alarms' },
    { f: '<b>Service level objective (SLO) above the dependency ceiling</b>', detect: 'Composite math: product of hard dependency SLOs &lt; your target', fix: 'Rule of the extra 9, soft dependencies, caching, or lower the promise' },
    { f: '<b>Failover that needs the control plane</b>', detect: 'Game day: disable scaling and control APIs, then fail an AZ', fix: 'Pre-provision capacity (static stability); keep routing data cached in the data plane' },
    { f: '<b>Retry storms across shards</b>: clients retry onto healthy workers and overload them too', detect: 'Healthy shards\' load spikes during a single-tenant incident', fix: 'Retry budgets, backoff with jitter, per-tenant rate limits' },
    { f: '<b>Slow detection</b> dominates MTTR', detect: 'Mean time to detect (MTTD) is a large share of mean time to repair (MTTR) in the incident table', fix: 'Burn-rate alerts on user-facing SLIs; synthetic probes per cell' }
  ],

  interview: [
    { q: 'What does 99.9% mean in downtime, and why does each nine matter?', a: '<p>Unavailability = 1 − A. Per year (8,760 h) / month (730 h) / day:</p><ul><li><b>99%</b>: 3.65 days / 7.3 h / 14.4 min</li><li><b>99.9%</b>: 8.76 h / 43.8 min / 1.44 min</li><li><b>99.99%</b>: 52.6 min / 4.4 min / 8.6 s</li><li><b>99.999%</b>: 5.3 min / 26 s / 0.86 s</li></ul><p>Each nine is 10× less downtime. At four nines, one manual page-and-fix incident can use the whole month, so you need automated detection and rollback.</p>', lvl: 'core' },
    { q: 'How do you compute the availability of services in series and in parallel?', a: '<p><b>Series</b> (all needed): A = Π Aᵢ. Five 99.9% hops ≈ 99.5%.</p><p><b>Parallel</b> (any one is enough): A = 1 − Π(1 − Aᵢ). Two 99% copies = 99.99%.</p><p><b>k-of-n</b>: A = Σᵢ₌ₖⁿ C(n, i) aⁱ (1 − a)ⁿ⁻ⁱ. A 2-of-3 quorum of 99% nodes ≈ 99.97%.</p><p>All three assume <b>independent</b> failures; say that out loud.</p>', lvl: 'core' },
    { q: 'Explain availability = MTBF / (MTBF + MTTR). What follows from it?', a: '<p>Over a long run, a component alternates between up (on average for the mean time between failures, MTBF) and down (on average for the mean time to repair, MTTR). Its availability is the up fraction. For small MTTR, unavailability ≈ MTTR / MTBF.</p><p>So <b>halving MTTR halves downtime</b>, exactly like doubling MTBF. Repair is usually cheaper to improve: better alerts (lower mean time to detect, MTTD), faster paging (lower mean time to acknowledge, MTTA), automated rollback (lower MTTR).</p>', fu: 'Break MTTR into MTTD + MTTA + time to mitigate; which one do you attack first?', lvl: 'core' },
    { q: 'What is the "rule of the extra 9"?', a: '<p>From Treynor, Dahlin, Rau and Beyer, "The Calculus of Service Availability" (ACM Queue, 2017): a service cannot be more available than the intersection of its critical dependencies, so each critical dependency should be about <b>one nine better</b> than the service (99.99% service → 99.999% dependencies).</p><p>Misreading: it is not a law of nature; it is a budgeting rule. If a dependency cannot meet it, you make it non-critical (cache, fallback, async), add redundancy, or lower your promise.</p>', lvl: 'core' },
    { q: 'Why do redundancy formulas overstate real availability?', a: '<p>They assume independent failures. Real outages are often <b>common-cause</b>: the same deploy, config, region, certificate expiry or poison request hits every copy.</p><p>The <b>beta-factor model</b> from safety engineering captures this: a fraction β of failures hits all copies, so U ≥ β·u however many copies you add. With β = 10% and u = 0.1%, two replicas give ~99.99%, not 99.9999%.</p><p>The architect\'s job is to lower β: separate availability zones (AZs), cells, staged deploys, diverse dependencies.</p>', lvl: 'deep' },
    { q: 'What is a cell-based architecture and what does it cost?', a: '<p>AWS\'s whitepaper defines a <b>cell</b> as a complete, independent instance of the workload serving a subset of customers, chosen by a partition key through a thin router. A failure or bad deploy is contained to one cell (blast radius ≈ 1/N).</p><p>Costs: a routing layer that must be extremely simple; per-cell overhead; tenant migration between cells; cross-cell features (global search, reporting) become harder. Shared dependencies like auth stay global unless you cell them too.</p>', lvl: 'core' },
    { q: 'Explain shuffle sharding with the numbers.', a: '<p>Instead of splitting n workers into fixed shards, give each customer a <b>random combination of k workers</b>. With n = 8, k = 2 there are C(8, 2) = 28 combinations, versus 4 fixed shards.</p><p>If a poison customer kills its 2 workers, only customers on the <b>same pair</b> lose everything (~1/28). Others overlap on at most one worker and keep working <b>if their client retries</b> on the other. Route 53 uses n = 2048, k = 4: about 730 billion combinations.</p>', fu: 'Why does shuffle sharding require a fault-tolerant client?', lvl: 'deep' },
    { q: 'What is static stability?', a: '<p>From the AWS Builders\' Library: a system is statically stable if it keeps working during an impairment <b>without needing to change</b>: no new instances, no control-plane calls, no config pushes.</p><p>In practice: pre-provision enough capacity to lose an availability zone (AZ) (e.g. 3 AZs at 50% each), cache routing data in the data plane, and avoid failover paths that depend on the control plane that may be failing too.</p>', lvl: 'core' },
    { q: 'Your checkout must hit 99.95%. It has 4 hard dependencies at 99.9%. What do you do?', a: '<p>Math first: 0.999⁴ ≈ 99.6% before any own failures, so <b>the target is impossible as designed</b>.</p><ul><li>Make dependencies <b>soft</b>: cache prices, queue the payment capture, validate tokens locally.</li><li>Ask for an <b>extra nine</b> on the ones that must stay hard, or run them redundantly.</li><li>Add timeouts and retries with budgets so a slow dependency does not become your outage.</li></ul><p>If none is possible, lower the service level objective (SLO) and say why: an honest number beats a broken promise.</p>', lvl: 'deep' },
    { q: 'Active-passive or active-active?', a: '<p><b>Active-passive</b>: simpler data consistency, but pays for idle capacity and every failure costs a failover gap; standby paths rot unless exercised.</p><p><b>Active-active</b>: all copies take traffic, so failures are continuously tested and capacity is used; you need headroom for losing one (N+1) and a data model that tolerates multiple writers or a single-writer database underneath.</p><p>I default to active-active stateless tiers over a single-writer database with a tested automated failover.</p>', lvl: 'core' },
    { q: 'How would you measure MTTD, MTTA and MTTR, and which numbers do you report?', a: '<p>Record four timestamps per incident: <b>started</b> (first minute the service level indicator, SLI, is bad), <b>detected</b> (alert), <b>acknowledged</b>, <b>resolved</b> (SLI back in range). Mean time to detect (MTTD) = detected − started; mean time to acknowledge (MTTA) = acked − detected; mean time to repair (MTTR) = resolved − started, each averaged over incidents.</p><p>Report medians and the 90th percentile (p90) per quarter, not just means: one long incident skews the mean. Pair with incident count, because MTTR alone rewards splitting incidents.</p>', lvl: 'deep' },
    { q: 'How would you convince leadership to fund cells?', a: '<p>Turn it into numbers they already use: today one bad deploy or tenant affects <b>100%</b> of customers; with 8 cells, ≈ 12.5%. Multiply by incident history: "last year\'s three global outages would have been three 12% outages."</p><p>Show the cost honestly (router, per-cell overhead, migration work), propose a staged start (cells for the most critical service only), and define success: blast radius per incident and deploys contained to the canary cell.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Python: series, parallel, k-of-n and nines', lang: 'python',
      code: `from math import comb, log10, prod

def series(*a: float) -> float:
    """All components needed: availabilities multiply."""
    return prod(a)

def parallel(*a: float) -> float:
    """Any one copy is enough: unavailabilities multiply."""
    return 1 - prod(1 - x for x in a)

def k_of_n(a: float, k: int, n: int) -> float:
    """At least k of n identical, independent replicas must be up."""
    return sum(comb(n, i) * a**i * (1 - a)**(n - i) for i in range(k, n + 1))

def from_mtbf(mtbf_h: float, mttr_h: float) -> float:
    return mtbf_h / (mtbf_h + mttr_h)

def downtime_per_month_min(a: float) -> float:
    return (1 - a) * 730 * 60          # 730 h = average month

def nines(a: float) -> float:
    return -log10(1 - a)

if __name__ == "__main__":
    db = k_of_n(0.999, k=2, n=3)                   # quorum of 3
    web = parallel(0.999, 0.999, 0.999)
    chain = series(0.9999, web, db, 0.999)         # LB, web, db, auth
    print(f"db 2-of-3 = {db:.7f}")
    print(f"chain = {chain:.5%}, {nines(chain):.2f} nines, "
          f"{downtime_per_month_min(chain):.1f} min/month")
    print(f"halve MTTR: {from_mtbf(720, 1):.5%} -> {from_mtbf(720, 0.5):.5%}")`,
      note: 'Every function assumes independent failures. To model common-cause failures, add a β·u term to the unavailability of each redundant group.'
    },
    {
      title: 'Java 21: deterministic shuffle-shard assignment', lang: 'java',
      code: `import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.SplittableRandom;

/** Assigns each tenant k of n workers, stable across restarts and hosts. */
public record ShuffleSharder(int workers, int shardSize, String salt) {

    public ShuffleSharder {
        if (shardSize < 1 || shardSize > workers) throw new IllegalArgumentException("bad k");
    }

    public int[] shardFor(String tenantId) {
        var rnd = new SplittableRandom(seed(salt + ":" + tenantId));
        int[] pool = new int[workers];
        Arrays.setAll(pool, i -> i);
        // partial Fisher-Yates: the first k slots become a uniform random k-subset
        for (int i = 0; i < shardSize; i++) {
            int j = i + rnd.nextInt(workers - i);
            int t = pool[i]; pool[i] = pool[j]; pool[j] = t;
        }
        int[] shard = Arrays.copyOf(pool, shardSize);
        Arrays.sort(shard);
        return shard;
    }

    private static long seed(String key) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256")
                    .digest(key.getBytes(StandardCharsets.UTF_8));
            long s = 0;
            for (int i = 0; i < 8; i++) s = (s << 8) | (h[i] & 0xff);
            return s;
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
// new ShuffleSharder(8, 2, "v1").shardFor("tenant-42") -> e.g. [3, 6]`,
      note: 'The same seed gives the same shard every time on one Java version. The Javadoc fixes the exact algorithm for <code>java.util.Random</code> but not for <code>SplittableRandom</code>, so store the assignments (or use your own hash) if they must survive a JDK upgrade. Changing the salt or n reshuffles everyone; to add workers without mass movement, store assignments or use rendezvous hashing per slot.'
    },
    {
      title: 'Postgres: MTTD, MTTA, MTTR per service per quarter', lang: 'sql',
      code: `SELECT service,
       date_trunc('quarter', started_at)                     AS quarter,
       count(*)                                              AS incidents,
       avg(detected_at - started_at)                         AS mttd,
       avg(acked_at    - detected_at)                        AS mtta,
       avg(resolved_at - started_at)                         AS mttr,
       percentile_cont(0.5) WITHIN GROUP
         (ORDER BY extract(epoch FROM resolved_at - started_at)) / 60
                                                             AS mttr_p50_min,
       percentile_cont(0.9) WITHIN GROUP
         (ORDER BY extract(epoch FROM resolved_at - started_at)) / 60
                                                             AS mttr_p90_min,
       sum(extract(epoch FROM resolved_at - started_at)) / 60
                                                             AS downtime_min,
       avg(cells_affected)                                   AS avg_cells_hit
FROM incident
WHERE resolved_at IS NOT NULL
GROUP BY service, date_trunc('quarter', started_at)
ORDER BY quarter DESC, downtime_min DESC;`,
      note: 'Averaging intervals returns an interval in Postgres. Report the percentiles too: one long incident distorts the mean.'
    }
  ],

  related: ['slo-error-budgets', 'disaster-recovery', 'resiliency-patterns', 'chaos-engineering', 'cap-pacelc', 'sd:cdn', 'sd:object-storage']
});
