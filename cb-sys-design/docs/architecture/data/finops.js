(function () {
  /* Shared monthly bill model for the calculator. All prices are ILLUSTRATIVE (roughly AWS-like, not a quote):
     a commitment, such as a Reserved Instance (RI) or Savings Plan, is ≈ 40% off on-demand; spot is ≈ 70% off;
     EGRESS (data sent out to the internet) is ≈ $0.09/GB; a month has 730 hours. */
  const H = 730, RI_OFF = 0.40, SPOT_OFF = 0.70, EGRESS = 0.09;
  function bill(v) {
    const ri = v.ri / 100, spot = Math.min(v.spot / 100, 1 - ri), od = Math.max(0, 1 - ri - spot);
    const odAll = v.count * v.price * H;
    const compute = odAll * (od + ri * (1 - RI_OFF) + spot * (1 - SPOT_OFF));
    const egress = v.egress * EGRESS;
    const total = compute + egress;
    return { ri, spot, od, odAll, compute, egress, total, onDemandTotal: odAll + egress, idle: compute * (1 - v.util / 100) };
  }
  const $ = (n) => '$' + (n >= 100 ? SD.fmt.num(Math.round(n)) : n.toFixed(2));

  SD.register({
    slug: 'finops',
    domain: 3,
    title: 'FinOps & Cloud Economics',
    examples: 'FinOps Foundation, AWS CUR',
    tagline: 'Know what every feature, tenant and request <b>costs to run</b>, give engineers that number, and design so the bill grows <b>slower than the business</b>.',
    tldr: {
      problem: 'In the cloud you rent computers and pay for what you use, so the cost changes every month, and any engineer can raise it with one deploy. If nobody records which team, customer or feature each cost belongs to, the first sign of a problem is the invoice, a month too late to do anything about it.',
      idea: '<b>FinOps</b> joins the words "finance" and "DevOps". It is the habit of making cloud cost visible to the engineers who cause it. It runs as a loop of three phases. <b>Inform</b>: label every resource with its owner, split the bill by owner, and show each team its cost. <b>Optimize</b>: use less (pick the right size, scale down when quiet) and pay less for what you use (discounts for commitment, cheap spare capacity, cheaper storage for old data). <b>Operate</b>: keep it that way with budgets, alerts on sudden jumps, and cost as a requirement in every design. Measure the <b>unit cost</b> (the cost of one unit of business, such as per 1 million requests or per customer), not only the total.',
      insight: 'A growing bill is not a problem if the business grows with it. A growing <b>unit cost</b> is. The biggest savings come from <b>architecture</b> (servers that sit idle, services that send too much data between data centres, the wrong way of running code), not from negotiating discounts.',
      numbers: [
        { v: '3 phases', l: 'FinOps Foundation: Inform → Optimize → Operate, run as a loop' },
        { v: 'up to 72%', l: 'max Savings Plan discount vs on-demand (AWS, 2019); typical is lower' },
        { v: 'up to 90%', l: 'max Spot discount, with a 2-minute interruption notice (AWS docs)' }
      ]
    },

    intro: {
      what: 'The <b>cloud</b> means renting computers, storage and network from a provider such as Amazon Web Services (AWS), Google Cloud or Microsoft Azure. You do not buy machines. You pay for what you use: per hour that a server runs, per gigabyte (GB) stored, per GB sent over the network. So the bill is different every month, and anyone who can deploy can make it bigger.<br><br>The same server can be paid for in three ways. <b>On-demand</b>: you pay the full list price by the hour and can stop at any time. <b>Commitment</b>: you promise to pay for a fixed amount of use for 1 or 3 years and get a lower rate in return. AWS calls these Reserved Instances (RI) and Savings Plans (SP); Google calls them committed use discounts (CUD). <b>Spot</b>: you use the provider\'s spare machines at a very large discount, and the provider can take them back at short notice.<br><br>Four more words describe how well you use what you pay for. <b>Utilisation</b> is the share of paid capacity that does real work. A server that is 30% busy is 70% <b>idle</b>, and you pay for the idle part too. <b>Rightsizing</b> means changing to the smallest size that still does the job. <b>Autoscaling</b> means adding servers automatically when traffic rises and removing them when it falls.<br><br><b>FinOps</b> (a name made from "finance" and "DevOps") is the practice of making cloud cost visible to the engineers who cause it, so that the business can trade speed, cost and quality <b>on purpose</b>. It works as a loop of three phases. <b>Inform</b>: put a label, called a <b>tag</b>, on every resource to say who owns it, then split the bill by owner (this is <b>allocation</b>) and show every team its share (this is <b>showback</b>). <b>Optimize</b>: use less, and pay a lower rate for what remains. <b>Operate</b>: set budgets, raise an alert when spending jumps, and make cost part of every design review. <b>Cloud economics</b> is the arithmetic underneath: how prices, utilisation and design turn traffic into a bill.<br><br>The main idea is to measure <b>unit cost</b>: the bill divided by something the business cares about, such as 1 million requests, one customer or one order. A total that goes up tells you nothing, because the business may simply be growing. A unit cost that goes up tells you the system is getting less efficient.<br><br>Why it matters: cloud cost is one of the few large costs that engineers control directly, through the designs they choose. If they cannot see the number, they cannot design for it.',
      analogy: {
        icon: '🏨',
        title: 'Running a hotel instead of buying one',
        text: 'Renting rooms by the night (<b>on-demand</b>) is flexible but expensive. Booking a block for a year (<b>reserved / committed</b>) is cheaper but you pay even if rooms stay empty. Standby rooms (<b>spot</b>) are very cheap but you can be asked to leave at short notice. A good manager knows the cost <b>per guest night</b>, not just the monthly total. The analogy breaks in one place: in the cloud, any employee can book a room with one click.'
      },
      problem: 'A startup moves to the cloud, and every team launches what it needs. One service runs on <b>40 servers</b> at <b>$0.40 an hour</b> each. A month has 730 hours, so the service costs 40 × $0.40 × 730 = <b>$11,680 a month</b>.<br><br>The servers were sized for the busiest hour of the year. On average they are only <b>30% busy</b>. So 70% of that money, about <b>$8,200 a month</b>, pays for machines that are doing nothing.<br><br>Nobody sees this. The invoice is one total for the whole company. Half the resources carry no label saying who owns them. Test systems run all weekend. One service sends terabytes of data between data centres, which is billed per GB. A year later the bill has tripled while revenue only doubled, and when finance asks "who spent this?", nobody can answer.<br><br>The question this page answers is: <b>what does each feature, customer and request cost, and how do we design so that this number goes down as we grow?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Provision for peak, pay the invoice',
          text: 'Each team sizes its servers for the busiest hour of the year and leaves them on. Finance pays one combined invoice at the end of the month. It feels safe, because <b>nothing ever runs out of capacity</b>. <b>This works until the bill is large enough for someone to ask what it is made of</b>, and nobody can say.',
          scene: {
            nodes: [
              { id: 'team', label: 'Teams', sub: 'launch freely', kind: 'team', at: [70, 0] },
              { id: 'vm', label: 'Servers', sub: 'sized for peak', kind: 'compute', at: [210, 0] },
              { id: 'bill', label: 'Invoice', sub: 'one total', kind: 'store', at: [350, 0] },
              { id: 'fin', label: 'Finance', sub: 'pays it', kind: 'person', at: [350, 110] }
            ],
            edges: [{ from: 'team', to: 'vm' }, { from: 'vm', to: 'bill' }, { from: 'bill', to: 'fin' }],
            flow: ['team>vm', 'vm>bill', 'bill>fin']
          }
        },
        {
          stage: 'breaks',
          title: 'Idle capacity and nobody owns it',
          text: 'On average the servers do real work with only about 30% of what is paid for. Test systems left on at weekends, forgotten disks and data sent between data centres (zones) all add up. The invoice arrives <b>a month late and names no owners</b>. <b>This is the problem: most of the money buys idle capacity, and nobody can act, because no line of the bill belongs to anyone.</b>',
          scene: {
            nodes: [
              { id: 'team', label: 'Teams', sub: '"not my cost"', kind: 'team', at: [70, 0] },
              { id: 'vm', label: 'Servers', sub: '~30% busy', kind: 'compute', at: [210, 0] },
              { id: 'bill', label: 'Invoice', sub: '+40% · no tags', kind: 'store', at: [350, 0] },
              { id: 'fin', label: 'Finance', sub: 'who spent this?', kind: 'person', at: [350, 110] },
              { id: 'xaz', label: 'Cross-zone', sub: 'TB of chatter', kind: 'external', at: [210, 110] }
            ],
            edges: [{ from: 'team', to: 'vm' }, { from: 'vm', to: 'bill' }, { from: 'bill', to: 'fin' }, { from: 'vm', to: 'xaz' }, { from: 'xaz', to: 'bill' }],
            flow: [['vm>bill', 'vm>xaz'], 'xaz>bill', 'bill>fin'],
            err: ['bill', 'vm'], warn: ['xaz', 'fin'],
            badges: { vm: ['70% idle', 'err'], fin: ['no owner', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Tag, show, optimise, repeat',
          text: 'Every resource carries a tag that names its owner. A daily cost feed is <b>split between teams and customers</b> and shown next to their own dashboards as <b>cost per 1 million requests</b>. Teams turn on autoscaling, buy a commitment for the steady part of the load, and get an alert the same day when spending jumps. <b>This is the fix because the people who can change the cost now see it every day.</b> Choose a lighter version if your cloud bill is tiny next to salaries: one budget alert and a tagging rule are enough.',
          scene: {
            nodes: [
              { id: 'team', label: 'Teams', sub: 'own their cost', kind: 'team', at: [70, 0] },
              { id: 'vm', label: 'Autoscaled', sub: 'base = committed', kind: 'compute', at: [210, 0] },
              { id: 'bill', label: 'Daily cost', sub: 'tagged · FOCUS', kind: 'store', at: [350, 0] },
              { id: 'show', label: 'Showback', sub: '$ / 1M requests', kind: 'service', at: [350, 110] },
              { id: 'alert', label: 'Anomaly alert', sub: 'same day', kind: 'policy', at: [210, 110] }
            ],
            edges: [{ from: 'team', to: 'vm' }, { from: 'vm', to: 'bill' }, { from: 'bill', to: 'show' }, { from: 'bill', to: 'alert' }, { from: 'show', to: 'team' }, { from: 'alert', to: 'team' }],
            flow: ['vm>bill', ['bill>show', 'bill>alert'], ['show>team', 'alert>team'], 'team>vm'],
            ok: ['vm', 'show', 'team'],
            badges: { show: ['unit cost ↓', 'ok'] }
          }
        }
      ],
      usedBy: ['FinOps Foundation (Linux Foundation project, framework and FOCUS spec)', 'AWS (Cost and Usage Report, Savings Plans, Cost Anomaly Detection)', 'Google Cloud (committed use discounts, billing export)', 'Microsoft Azure (FinOps toolkit, reservations)', 'Airbnb (cloud efficiency programme on AWS)', 'Amazon Prime Video (re-architected a monitoring service for cost)'],
      whenToUse: [
        'Cloud spend is material (a noticeable share of revenue or of the engineering budget) and growing',
        'Several teams or tenants share accounts or clusters, and nobody can say who causes which cost',
        'You are choosing an architecture (serverless vs containers, managed vs self-hosted) and cost is a requirement'
      ],
      whenNot: [
        'Spend is tiny compared with salaries: one budget alert and a tagging rule are enough; do not build a FinOps team',
        'The real decision is whether to own the capability at all: see <a href="build-vs-buy.html">Build vs Buy vs Rent</a>',
        'You are trying to cut cost by slowing delivery: if a saving costs more engineer time than it saves, skip it'
      ],
      glossary: [
        { term: 'FinOps', def: 'A name made from "finance" and "DevOps": the practice of making cloud cost visible to, and owned by, the engineers who cause it.' },
        { term: 'On-demand', def: 'Paying the full list price by the hour, with no promise to keep using it. The most flexible way to pay and the most expensive.' },
        { term: 'Commitment discount', def: 'A cheaper rate in exchange for committing to usage for 1 or 3 years: Reserved Instances (RI), Savings Plans (SP), committed use discounts (CUD).' },
        { term: 'Spot / preemptible', def: 'Spare provider capacity sold at a deep discount that can be reclaimed at short notice.' },
        { term: 'Utilisation / idle', def: 'Utilisation is the share of paid capacity that does real work. The rest is idle: paid for and unused.' },
        { term: 'Rightsizing', def: 'Changing an instance, container request or database to the smallest size that still meets its target.' },
        { term: 'Autoscaling', def: 'Adding servers automatically when load rises and removing them when it falls, so that paid capacity follows demand.' },
        { term: 'Tag', def: 'A label on a cloud resource, such as owner = checkout-team, that says who it belongs to. Tags are how a bill line finds its owner.' },
        { term: 'Allocation', def: 'Assigning every line of the bill to an owner (a team, a product, a customer), including a written rule for splitting shared costs.' },
        { term: 'Unit cost', def: 'Cloud cost divided by a business driver: per 1M requests, per tenant, per active user, per order.' },
        { term: 'Tenant', def: 'One customer of a product that many customers share. "Cost per tenant" is what one customer costs you to serve.' },
        { term: 'Showback / chargeback', def: 'Showback reports each team\'s cost to it; chargeback actually moves that cost into the team\'s budget.' },
        { term: 'FOCUS', def: 'FinOps Open Cost and Usage Specification: one column format for billing data from any cloud or software-as-a-service (SaaS) supplier.' },
        { term: 'CUR', def: 'Cost and Usage Report: the detailed billing file that AWS exports, with one line per resource per hour.' },
        { term: 'Egress', def: 'Data leaving a cloud, region or zone. It is usually billed per GB, while data coming in is often free.' },
        { term: 'Zone (availability zone, AZ)', def: 'One data centre, or a small group of them, inside a cloud region. Data sent between zones is billed per GB.' },
        { term: 'NAT gateway', def: 'Network address translation (NAT) gateway: a cloud service that lets private servers reach the internet. It charges per hour and per GB that passes through it.' },
        { term: 'Coverage vs utilisation (of a commitment)', def: 'Coverage: share of usage billed at a committed rate. Utilisation: share of the commitment you actually used.' },
        { term: 'Anomaly alert', def: 'An automatic warning when spending suddenly differs from its usual pattern.' },
        { term: 'Fitness function', def: 'An automated check that a design still meets a target. Here: a test that fails the build when cost per request goes above a limit.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Everyone takes ownership</b> of their cloud usage: cost is an engineering metric, like latency',
        '<b>Allocate every dollar</b>: tags or accounts map spend to a team, product, environment and tenant; shared costs get a written split rule',
        '<b>Measure unit cost</b>, not totals: cost per 1M requests, per tenant, per order, trended over time',
        '<b>Make data timely</b>: daily cost feeds and same-day anomaly alerts, not a monthly invoice',
        '<b>Buy rates centrally, optimise usage locally</b>: a central team manages commitments; product teams rightsize and autoscale',
        '<b>Design for cost</b>: treat it as a requirement with a target, and check it automatically (a fitness function) in the continuous integration (CI) build that runs on every change'
      ],
      nonFunctional: [
        '≥ 95% of spend allocated to an owner (common maturity target, rule of thumb)',
        'Cost anomaly detected and routed to the owning team in ≤ 24 h',
        'Commitment utilisation ≥ 95%, coverage of the steady baseline 70–90% (rule of thumb)',
        'Average processor (CPU) utilisation of always-on fleets ≥ 40–60% (rule of thumb, depends on headroom needs)',
        'Unit cost (e.g. $ per 1M requests) flat or falling quarter on quarter as volume grows',
        'Non-production environments scheduled off outside working hours (≈ 65% fewer hours)'
      ],
      outOfScope: [
        '<b>The month-end surprise</b>: looking at cost only when the invoice arrives',
        '<b>Tag later</b>: launching resources without owner tags and hoping to clean up',
        '<b>Commit everything</b>: buying 3-year commitments for workloads that will shrink or move',
        '<b>Penny-wise engineering</b>: a week of senior time to save $50 a month',
        '<b>Cost cop</b>: a central team that blocks deploys instead of giving teams data and ownership'
      ]
    },

    calculator: {
      intro: 'This works out a monthly cloud bill for one group of servers. You say how many servers run, what one costs per hour, and how busy they are. Then you choose how they are paid for: at the full <b>on-demand</b> price, at a <b>committed</b> rate (about 40% cheaper, in return for a 1 or 3 year promise), or as <b>spot</b> (about 70% cheaper, but the provider can take the machines back). Look at two outputs above all: the <b>cost per 1 million requests</b>, which is the unit cost, and the money <b>paid for idle capacity</b>. One thing to try: raise <b>How busy the servers are</b> from 30% to 60% and watch the idle money shrink. Then put it back and raise the committed share instead. You will see that using servers better saves more than any discount.',
      inputs: [
        { id: 'price', label: 'Full (on-demand) price of one server per hour ($)', help: 'The list price for one server (the cloud calls it an "instance") for one hour, with no discount.', min: 0.01, max: 5, step: 0.01, value: 0.40, unit: '$' },
        { id: 'count', label: 'Servers running (average)', help: 'How many servers are switched on, on average over the month. You pay for each one whether it is busy or not.', min: 1, max: 1000, value: 40, log: true },
        { id: 'util', label: 'How busy the servers are (average utilisation)', help: 'The share of the paid capacity that does real work. 30% means 70% is idle. Higher is better, though some spare room is needed for peaks.', min: 5, max: 100, value: 30, unit: '%' },
        { id: 'ri', label: 'Share paid at a committed rate (about 40% off)', help: 'The part of the servers covered by a 1 or 3 year commitment, such as a Reserved Instance or Savings Plan. Cheaper, but you pay even if you stop using it.', min: 0, max: 100, step: 5, value: 50, unit: '%' },
        { id: 'spot', label: 'Share run on spot capacity (about 70% off)', help: 'The part that runs on the provider\'s spare machines. Very cheap, but the provider can take them back at short notice.', min: 0, max: 100, step: 5, value: 10, unit: '%' },
        { id: 'egress', label: 'Data sent out to the internet per month (GB)', help: 'Called egress. Providers charge per GB for data that leaves their network; here about $0.09 per GB.', min: 10, max: 500000, value: 20000, log: true, fmt: 'num' },
        { id: 'req', label: 'Requests served per month (millions)', help: 'How much work the service does. It is used to turn the bill into a cost per 1 million requests.', min: 1, max: 100000, value: 2000, log: true, fmt: 'num' }
      ],
      outputs: [
        { label: 'Monthly bill (servers + data sent out)', help: 'What you pay with the mix of on-demand, committed and spot you chose. Lower is better.', f: (v) => $(bill(v).total) },
        { label: 'The same usage at full on-demand prices', help: 'What the same servers and data would cost with no discounts. This is the comparison point.', f: (v) => $(bill(v).onDemandTotal) },
        { label: 'Saved compared with on-demand', help: 'How much the commitments and spot capacity take off the bill. Higher is better.', f: (v) => { const b = bill(v); return $(b.onDemandTotal - b.total) + ' (' + ((1 - b.total / b.onDemandTotal) * 100).toFixed(0) + '%)'; } },
        { label: 'Unit cost: cost per 1 million requests', help: 'The bill divided by the work done. This is the number to watch over time. Lower is better, and it should fall as you grow.', f: (v) => '$' + (bill(v).total / v.req).toFixed(3) },
        { label: 'Money paid for idle capacity', help: 'The part of the server bill that pays for capacity doing nothing. Lower is better. No discount removes it; only better utilisation does.', f: (v) => { const b = bill(v); return $(b.idle) + ' / month'; } },
        { label: 'Real cost of one <i>used</i> server-hour', help: 'The server bill divided by the hours of capacity that did real work. When servers are mostly idle, this is far above the list price. Lower is better.', f: (v) => { const b = bill(v); return '$' + (b.compute / (v.count * H * v.util / 100)).toFixed(3) + ' (list $' + v.price.toFixed(2) + ')'; } }
      ],
      note: '<b>How the numbers are worked out.</b> Server cost = servers × price per hour × 730 hours in a month. The committed share is charged at 40% off and the spot share at 70% off; the rest pays full price. Data sent out costs $0.09 per GB. These are <em>illustrative prices</em>, not a quote. If the committed and spot shares add up to more than 100%, the spot share is cut to fit. Idle money = server cost × the share that is not busy. <b>What to notice:</b> see which control moves the bill most. Raising utilisation from 30% to 60% (through autoscaling and rightsizing) halves the cost of each used hour, which is more than any discount gives. Discounts lower the <b>price</b> of what you run. Architecture lowers the <b>quantity</b> you run.'
    },

    api: [
      { m: 'POLICY', p: 'Tagging policy', d: 'Required keys (<code>owner</code>, <code>cost-center</code>, <code>env</code>, <code>service</code>, <code>tenant</code> where dedicated), allowed values, who fixes untagged resources, and how it is enforced: a check on the infrastructure as code (IaC, the files that describe your cloud resources), an organisation-wide tag policy, and a weekly report of untagged spend.' },
      { m: 'DOC', p: 'Cost allocation model', d: 'How every dollar reaches an owner: an account or project per team, a mapping from tags to owners, and <b>split rules for shared costs</b> (a Kubernetes cluster by the processor and memory each team requested, a shared database by query time, the support plan by % of spend). Showback or chargeback, and from when.' },
      { m: 'SLO', p: 'Unit cost targets', d: 'Per product: the unit (per 1M requests, per active tenant, per GB stored), current value, target and trend. Reviewed together with the service level objectives (SLOs), the measurable targets for speed and availability, so that trade-offs are made in the open.' },
      { m: 'POLICY', p: 'Budgets & anomaly alerts', d: 'A monthly budget per team with alerts when the forecast reaches 80% and 100%, an anomaly monitor per service or cost category, a dollar threshold that decides between waking someone up and opening a ticket, and the owner who must explain an anomaly within a day.' },
      { m: 'DOC', p: 'Commitment strategy', d: 'How much of the steady baseline to cover, for how long (1 or 3 years), which type (a flexible compute Savings Plan (SP), a Reserved Instance (RI) for one instance type, or a committed use discount (CUD)), how often to buy (small monthly amounts, not one big bet), and who approves.' },
      { m: 'ADR', p: 'ADR: cost of this architecture', d: 'The cost section of every design: expected unit cost, how cost grows with load, data sent out and between zones, the total cost of ownership (TCO) of a managed service against running it yourself, and the <b>cost fitness function</b> that will fail the CI build if cost drifts.' }
    ],

    dataModel: [
      { name: 'focus_cost_row', store: 'Warehouse (FOCUS-style billing export)', fields: [['ChargePeriodStart', 'timestamp', 'idx'], ['ServiceName', 'text', 'idx'], ['ResourceId', 'text'], ['ChargeCategory', 'Usage|Purchase|Tax|Credit|Adjustment'], ['PricingCategory', 'Standard|Committed|Dynamic'], ['ListCost', 'numeric'], ['EffectiveCost', 'numeric'], ['Tags', 'json']], note: '<code>EffectiveCost</code> amortises upfront commitment fees and applies discounts; use it, not <code>BilledCost</code>, for showback.' },
      { name: 'allocation_rule', store: 'Postgres / Git (YAML)', fields: [['rule_id', 'text', 'pk'], ['match', 'tag / account / service filter'], ['target', 'team | tenant | product', 'idx'], ['split_basis', 'fixed % | cpu-requests | requests | storage-GB'], ['valid_from', 'date']], note: 'Versioned rules, so last quarter\'s numbers can be reproduced after the rules change.' },
      { name: 'unit_metric_daily', store: 'Warehouse', fields: [['day', 'date', 'pk'], ['service', 'text', 'pk'], ['tenant_id', 'text', 'pk'], ['requests', 'bigint'], ['allocated_cost', 'numeric'], ['cost_per_1m_req', 'numeric']], note: 'Joins the allocated cost with usage counters from the app (Micrometer tags) to get cost per tenant and per request.' },
      { name: 'commitment', store: 'Postgres', fields: [['commitment_id', 'text', 'pk'], ['type', 'RI | SP | CUD'], ['hourly_commit_usd', 'numeric'], ['term_end', 'date', 'idx'], ['utilisation_pct_30d', 'numeric'], ['coverage_pct_30d', 'numeric']] }
    ],

    architecture: {
      title: 'The FinOps loop: from billing data to engineering decisions',
      nodes: [
        { id: 'tags', label: 'Tag policy', sub: 'owner · env · tenant', kind: 'policy', wide: [280, 55], tall: [70, 0], tip: 'The rule that every resource must carry owner tags. It is enforced in the infrastructure-as-code files and by an organisation policy. Untagged spend is reported weekly to the account owner.' },
        { id: 'app', label: 'Workloads', sub: 'compute · storage · net', kind: 'service', wide: [90, 165], tall: [210, 0], tip: 'Everything that generates usage: instances, pods, functions, buckets, databases, data transfer.' },
        { id: 'unit', label: 'Usage metrics', sub: 'requests by tenant', kind: 'compute', wide: [660, 55], tall: [350, 0], tip: 'Business drivers from the app (Micrometer counters tagged with tenant and endpoint) used as the denominator of unit cost.' },
        { id: 'cur', label: 'Billing export', sub: 'CUR 2.0 / FOCUS', kind: 'store', wide: [280, 165], tall: [70, 105], tip: 'Hourly or daily line items from the provider. On AWS this is the Cost and Usage Report (CUR). Ideally it uses the FOCUS format, so that several clouds and SaaS bills share one layout.' },
        { id: 'alloc', label: 'Allocation', sub: 'tags + shared splits', kind: 'compute', wide: [470, 165], tall: [210, 105], tip: 'Maps each line to an owner; splits shared costs (clusters, support, networking) by a documented rule; amortises commitments.' },
        { id: 'dw', label: 'Cost warehouse', sub: 'daily, amortised', kind: 'store', wide: [660, 165], tall: [210, 210], tip: 'Allocated cost joined with usage metrics: cost per team, service, tenant and per 1M requests.' },
        { id: 'dash', label: 'Showback', sub: 'unit cost per team', kind: 'service', wide: [850, 165], tall: [350, 210], tip: 'Dashboards next to each team\'s latency and error dashboards. Chargeback later, once the numbers are trusted.' },
        { id: 'commit', label: 'Commitments', sub: 'RI · SP · CUD', kind: 'external', wide: [280, 385], tall: [70, 210], tip: 'Paying a lower rate: Reserved Instances (RI), Savings Plans (SP) or committed use discounts (CUD), bought centrally for the steady baseline, in small amounts, and tracked for how much is used and how much it covers.' },
        { id: 'anom', label: 'Budgets + anomaly', sub: 'forecast & auto alerts', kind: 'policy', wide: [660, 275], tall: [70, 315], tip: 'Budget alerts based on the forecast, and anomaly detection by a machine-learning (ML) model, routed to the owning team the same day.' },
        { id: 'eng', label: 'Engineering', sub: 'rightsize · scale', kind: 'team', wide: [470, 275], tall: [210, 315], tip: 'Using less: rightsizing, autoscaling, switching off test systems out of hours, moving old data to cheaper storage, fewer calls between zones, caching.' },
        { id: 'fin', label: 'Finance', sub: 'forecast · budget', kind: 'person', wide: [850, 275], tall: [350, 315], tip: 'Uses allocated cost and unit cost to forecast, budget and decide chargeback.' },
        { id: 'prac', label: 'FinOps team', sub: 'enable, not police', kind: 'team', wide: [470, 385], tall: [210, 420], tip: 'A small central practice: owns tooling, allocation rules, commitment purchases and the cadence of reviews.' }
      ],
      edges: [
        { from: 'tags', to: 'app' },
        { from: 'tags', to: 'alloc' },
        { from: 'app', to: 'cur' },
        { from: 'app', to: 'unit', dashed: true, bend: -0.22 },
        { from: 'cur', to: 'alloc' },
        { from: 'alloc', to: 'dw' },
        { from: 'unit', to: 'dw' },
        { from: 'dw', to: 'dash' },
        { from: 'dw', to: 'anom' },
        { from: 'dash', to: 'eng' },
        { from: 'dash', to: 'fin' },
        { from: 'anom', to: 'eng' },
        { from: 'fin', to: 'prac' },
        { from: 'prac', to: 'eng' },
        { from: 'prac', to: 'commit' },
        { from: 'commit', to: 'cur', label: 'discounts' },
        { from: 'eng', to: 'app', bend: -0.2 }
      ]
    },

    scenarios: [
      {
        id: 'inform', title: 'Step one: find out who spent the money', tone: 'info',
        steps: [
          { text: 'The bill grew 40% in three months. The billing export lists 2 million lines, and <b>35% of the spending has no owner tag</b>. For a third of the money, nobody can say whose it is.', status: 'problem', flow: ['app>cur'], warn: ['cur'], badges: { cur: ['35% untagged', 'warn'] } },
          { text: 'The <b>tag policy</b> becomes mandatory. The templates that create cloud resources (infrastructure as code) add <code>owner</code>, <code>env</code> and <code>service</code> automatically, and an organisation policy rejects untagged resources in new accounts.', status: 'fix', flow: ['tags>app', 'tags>alloc'], ok: ['tags'] },
          { text: 'Allocation assigns each tagged line to its owner. The <b>shared Kubernetes cluster</b> (one pool of machines that runs many teams\' containers) is split by the processor and memory each team asked for. The rule is written down and versioned.', status: 'correct', flow: ['cur>alloc', 'alloc>dw'], badges: { alloc: '97% allocated' } },
          { text: 'Showback puts each team\'s cost next to its own dashboards. The surprise: a <b>staging environment</b> (a test copy of the system) that runs 24 hours a day is the third-largest cost.', status: 'problem', flow: ['dw>dash', 'dash>eng'], warn: ['eng'], badges: { eng: ['staging 24/7', 'warn'] } },
          { text: 'The team switches its test systems off at night and at weekends. Nobody told them to. They simply <b>saw the number</b>.', status: 'fix', flow: ['eng>app'], ok: ['app', 'eng'], tone: 'ok' },
          { text: '<b>Visibility comes first, and it is the right first step for any team with a real cloud bill.</b> You cannot reduce a cost that nobody owns. Start with tags and showback before any discount or redesign. If the bill is tiny, one budget alert is enough.', status: 'choose', nodes: ['tags', 'dash'], ok: ['tags', 'dash'], badges: { dash: ['see it first', 'ok'] } }
        ]
      },
      {
        id: 'anomaly', title: 'What goes wrong: a network bill that jumps overnight', tone: 'err',
        steps: [
          { text: 'A new service reads from a database copy in another zone (another data centre in the same region). It also downloads its software images through a NAT gateway, the service that lets private servers reach the internet. Nobody looks at network cost, because it is on no dashboard.', status: 'problem', nodes: ['app'], warn: ['app'], badges: { app: 'chatty' } },
          { text: 'Data sent between zones is billed in <b>both directions</b>, and a NAT gateway charges for every GB that passes through it. The daily network cost jumps to <b>5 times</b> its usual level overnight.', status: 'wrong', flow: ['app>cur', 'cur>alloc', 'alloc>dw'], err: ['cur'], badges: { cur: ['network ×5', 'err'] }, tone: 'err' },
          { text: 'Without an alert, this would be found on the invoice four weeks later, after four weeks of paying for it. With <b>anomaly detection</b>, a warning reaches the owning team <b>the same day</b> and names the biggest cause.', status: 'correct', flow: ['dw>anom', 'anom>eng'], warn: ['anom'], badges: { anom: ['anomaly $', 'warn'] } },
          { text: 'The fix: read from a database copy in the same zone, cache the data that is read most, and add a private connection to the image registry and to file storage (a "VPC endpoint"; VPC means virtual private cloud, your private network in the cloud) so that traffic no longer goes through the NAT gateway. Network cost drops back.', status: 'fix', flow: ['eng>app'], ok: ['app', 'eng'], tone: 'ok' },
          { text: 'Afterwards, network cost per request becomes a <b>fitness function</b> (an automatic check) on the design review checklist, so the next design that sends too much data is caught on paper.', status: 'fix', nodes: ['prac'], ok: ['prac'], badges: { prac: 'checklist +1' } },
          { text: '<b>Same-day alerts are the right choice for every team</b>: they turn a four-week leak into a one-day leak, and they cost almost nothing. <b>Relying on the monthly invoice is the wrong choice</b> once more than a few people can deploy.', status: 'choose', nodes: ['anom', 'eng'], ok: ['anom'], badges: { anom: ['alert same day', 'ok'] } }
        ]
      },
      {
        id: 'commit', title: 'Buying a discount: commit to the steady part only', tone: 'warn',
        steps: [
          { text: 'Spending is now large and steady. Thirty days of hourly usage show a <b>floor</b>: usage never drops below 60% of the peak. That floor runs every hour, so paying full price for it is a waste.', status: 'problem', flow: ['cur>alloc', 'alloc>dw'], badges: { dw: 'floor = 60%' } },
          { text: 'The FinOps team covers <b>about 80% of the floor</b> with a flexible commitment that applies to any server type. They buy a little each month, not one 3-year bet.', status: 'correct', flow: ['prac>commit', 'commit>cur'], ok: ['commit'], badges: { commit: ['80% of floor', 'ok'] } },
          { text: 'Then engineering cuts the number of servers by 30% through rightsizing. The floor drops below what was committed. Commitment <b>utilisation</b> falls to 78%: the company now pays for committed hours that it does not use.', status: 'wrong', flow: ['eng>app'], warn: ['commit'], badges: { commit: ['util 78%', 'warn'] }, tone: 'warn' },
          { text: 'The lesson is about order: <b>reduce usage first, then buy the discount</b>. Rightsize, then commit to what remains. While the architecture is still changing, keep commitments flexible: not tied to one server type, and for a shorter term.', status: 'fix', nodes: ['prac', 'eng'], ok: ['prac'] },
          { text: '<b>Commit when</b> the load has a steady floor that will still be there for the whole term, and cover most of the floor, never the peak. <b>Do not commit</b> for work that is about to shrink, move or be redesigned. Stay on-demand there and accept the higher price for the freedom.', status: 'choose', nodes: ['commit', 'prac'], badges: { commit: ['floor, not peak', 'info'] } }
        ]
      },
      {
        id: 'tenant', title: 'Cost per customer: is the biggest customer profitable?', tone: 'ok',
        steps: [
          { text: 'A product shared by many customers (a multi-tenant SaaS; each customer is a "tenant") charges a flat price per user seat. Sales asks whether the largest customer makes or loses money. The total bill cannot answer that.', status: 'problem', nodes: ['fin'], badges: { fin: 'margin?' } },
          { text: 'The application records request counts and processor time <b>labelled with the tenant</b>. The cost warehouse joins those numbers with each tenant\'s share of the shared cost.', status: 'correct', flow: ['app>unit', 'unit>dw', 'alloc>dw'], badges: { unit: 'tenant=…' } },
          { text: 'The result: one tenant causes 22% of the cost and brings 6% of the revenue, because of a bulk data export it runs every night. <b>Cost per tenant</b> turns a vague worry into a product decision.', status: 'problem', flow: ['dw>dash', 'dash>fin'], warn: ['dash'], badges: { dash: ['tenant A 22%', 'warn'] } },
          { text: 'There are three options: a price that rises with usage, an export that runs in batches at quiet hours, or a limit on request rate. Engineering ships the batch job, and the cost per tenant falls.', status: 'fix', flow: ['fin>prac', 'prac>eng', 'eng>app'], ok: ['eng', 'app'], tone: 'ok' },
          { text: '<b>Measure cost per customer when</b> many customers share one system and pay a flat price. It is the only way to find the customers who cost more than they pay. <b>It is not worth the effort</b> for an internal tool or a product with a handful of similar customers: cost per request is enough there.', status: 'choose', nodes: ['unit', 'dash'], ok: ['unit'], badges: { unit: ['per tenant', 'ok'] } }
        ]
      },
      {
        id: 'peak', title: 'Busy day: using cheap spot capacity for the peak', tone: 'warn',
        steps: [
          { text: 'A sales event needs 4 times the usual capacity for one day. The steady base is already committed. The extra is planned as <b>on-demand plus spot</b> servers, added by an autoscaler.', nodes: ['app', 'commit'], badges: { app: '4× burst' } },
          { text: 'In the middle of the event, the provider takes back the spot servers of one type, with a <b>two-minute warning</b>. The containers on them shut down cleanly, and the autoscaler asks for other server types in other zones.', status: 'problem', nodes: ['app'], warn: ['app'], badges: { app: ['spot reclaimed', 'warn'] }, tone: 'warn' },
          { text: 'The design was ready for this. The web servers keep no data of their own (they are stateless), they were spread over <b>many server types</b>, and the checkout path had a protected minimum of on-demand servers. Checkout never lost capacity.', status: 'correct', nodes: ['app'], ok: ['app'], badges: { app: ['diversified', 'ok'] } },
          { text: 'The next day the anomaly monitor is quiet. The spike was expected, and the budget forecast had been raised in advance. The cost per order <b>fell</b> during the peak, because the extra capacity was cheap and fully used.', status: 'correct', flow: ['app>cur', 'cur>alloc', 'alloc>dw', 'dw>anom'], ok: ['anom'], tone: 'ok' },
          { text: '<b>Use spot for</b> work that can be interrupted and restarted: stateless web servers, batch jobs, test runs. Spread it over several server types and zones. <b>Never put on spot alone</b> anything that must not stop, such as a database or the only copy of the checkout service. Keep an on-demand or committed minimum under it.', status: 'choose', nodes: ['app', 'commit'], badges: { app: ['spot = interruptible work', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Work in this order: <b>see the cost, then use less, then pay less for what is left.</b> Each step makes the next one safer. A discount bought before you have reduced usage locks in the waste.', status: 'choose', flow: ['app>cur', 'cur>alloc', 'alloc>dw', 'dw>dash'], badges: { dash: ['1. see', 'info'], eng: ['2. use less', 'info'], commit: ['3. pay less', 'info'] } },
          { text: '<b>Load that runs all day at a steady level:</b> choose a commitment for most of the floor. It is used every hour, so the discount is pure saving. Never commit to the peak.', status: 'correct', flow: ['prac>commit', 'commit>cur'], ok: ['commit'], badges: { commit: ['steady floor', 'ok'] }, tone: 'ok' },
          { text: '<b>Load that rises and falls:</b> choose autoscaling, so paid capacity follows demand. Pay on-demand for the changing part, or spot if the work can be interrupted.', status: 'correct', flow: ['eng>app'], ok: ['app', 'eng'], badges: { app: ['autoscale the rest', 'ok'] }, tone: 'ok' },
          { text: '<b>Load that is rare or very spiky:</b> choose serverless functions, which cost nothing while idle. <b>Steady heavy load:</b> choose containers or servers, because serverless costs more per unit of work. This is a trade: no idle cost against a higher price when busy.', status: 'tradeoff', nodes: ['app'], badges: { app: ['spiky: serverless · steady: containers', 'info'] } },
          { text: '<b>Who sees the cost:</b> start with showback, which shows each team its number. Move to chargeback, which takes the cost from the team\'s budget, only when everyone trusts the split. If the bill is small next to salaries, one budget alert is enough.', status: 'choose', flow: ['dw>dash', 'dash>eng', 'dash>fin'], ok: ['dash'], badges: { dash: ['showback first', 'ok'] } },
          { text: '<b>Never</b> commit before you rightsize. <b>Never</b> judge by the total alone: watch the unit cost. <b>Never</b> spend a week of a senior engineer to save $50 a month. And never make a central team block deploys: give teams the data and the ownership.', status: 'wrong', nodes: ['commit', 'prac'], err: ['commit'], badges: { commit: ['not before rightsizing', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are setting up one service whose traffic at the daily peak is about 3 times its quietest hour. Pick one option in each row, then read the meters and the verdict. All costs are compared with the <b>naive design</b>, which scores 100: servers that are always on, full on-demand prices, all data in fast storage, and one bill for everyone. A green bar is good and a red bar is bad. This is an <em>illustrative model</em>, not a price quote.',
      meterHelp: {
        'Monthly cost (naive = 100)': 'The monthly bill compared with the naive design, which is 100. 55 means 45% cheaper. Lower is better.',
        'Unit cost per 1M requests': 'The bill divided by the work done: dollars per 1 million requests. The naive design costs about $4.00. Lower is better.',
        'Paid capacity actually used': 'Utilisation: the share of what you pay for that does real work. The rest is idle. Higher is better.',
        'Interruption risk': 'The chance that the provider takes capacity away while you are using it. This happens with spot capacity. Lower is better.',
        'Commitment risk': 'The chance that you pay for a commitment you no longer use, because your usage fell below what you promised. Lower is better.',
        'Ops effort': 'How much work your team must do to run this setup (operations). Lower effort is better, so a longer green bar means less work.',
        'Cost visibility': 'How clearly each team can see the cost it causes. Higher is better. With one bill for everyone, nobody can see their own share.'
      },
      controls: [
        { id: 'arch', label: 'How the code runs', hint: 'The kind of compute you rent. It decides whether you pay for capacity that sits idle.', type: 'seg', value: 'k8s', options: [
          { v: 'vm', l: 'Always-on VMs', hint: 'Virtual machines (VMs): whole rented servers that stay on. Simple and predictable. Sized for the peak, so mostly idle the rest of the day.' }, { v: 'k8s', l: 'Containers + HPA', hint: 'Many small containers packed onto shared machines by Kubernetes (K8s), with the Horizontal Pod Autoscaler (HPA) adding and removing copies. Little waste. The most work to run.' }, { v: 'fn', l: 'Serverless', hint: 'Functions that the provider runs only when a request arrives. You pay per request, so idle time costs nothing. Each unit of work costs more, here about 1.9 times.' }] },
        { id: 'scale', label: 'How capacity follows the load', hint: 'Autoscaling: whether the number of servers changes as traffic rises and falls.', type: 'seg', value: 'target', options: [
          { v: 'none', l: 'None (fixed)', hint: 'A fixed number of servers, sized for the peak. Nothing to tune. About two thirds of the capacity is idle.' }, { v: 'sched', l: 'Scheduled', hint: 'More servers by day, fewer by night, on a timetable. Easy and predictable. It does not react to a surprise.' }, { v: 'target', l: 'Target tracking', hint: 'Servers are added or removed to keep them at a set level of use, for example 60% busy. Least waste. Needs tuning and fast start-up.' }] },
        { id: 'buy', label: 'How you pay for it', hint: 'The mix of full price, committed discount and cheap spare capacity.', type: 'seg', value: 'mix', options: [
          { v: 'od', l: 'All on-demand', hint: 'Full price for everything, no promise. Complete freedom to change. The most expensive rate.' }, { v: 'mix', l: 'Commit baseline', hint: 'A 1 or 3 year commitment for the steady floor, on-demand for the rest. About 25% cheaper here, with little risk.' }, { v: 'spot', l: 'Commit + spot burst', hint: 'Commitment for the floor, cheap spot capacity for the peaks. Cheapest safe mix. The provider can take spot machines back, so the work must survive that.' }, { v: 'all', l: 'Commit 100%', hint: 'A commitment for the full peak capacity. The best rate on paper. If you also scale down at night, you pay for committed hours nobody uses.' }] },
        { id: 'store', label: 'Where old data is kept', hint: 'Storage is priced by how fast you can read it. Old data is rarely read.', type: 'seg', value: 'life', options: [
          { v: 'hot', l: 'All hot', hint: 'Everything stays in fast, expensive ("hot") storage for ever. Nothing to set up. You pay the top price for logs nobody reads.' }, { v: 'life', l: 'Lifecycle to cold', hint: 'A rule moves data to cheaper, slower ("cold") storage as it ages. About half the storage cost here. Old data takes longer, or costs a fee, to read back.' }] },
        { id: 'alloc', label: 'Who sees the cost', hint: 'Cost allocation: whether the bill is split by owner, and what happens with each share.', type: 'seg', value: 'show', options: [
          { v: 'none', l: 'One bill', hint: 'One invoice for the whole company. No work at all. Nobody knows what their own service costs, so nobody reduces it.' }, { v: 'show', l: 'Showback', hint: 'Each team is shown the cost it causes. Teams that see the number tend to trim it. Needs tags and a rule for shared costs.' }, { v: 'charge', l: 'Chargeback', hint: 'Each team\'s cost is taken from its own budget. The strongest effect on behaviour. It needs a split that everyone trusts, or it becomes an argument about numbers.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(1, x));
        // utilisation of paid capacity
        let util = { none: 0.33, sched: 0.5, target: 0.65 }[s.scale];
        if (s.arch === 'fn') util = 1;                         // billed per invocation
        if (s.arch === 'vm' && s.scale !== 'none') util -= 0.07; // coarse VM granularity, slow boot
        const listCompute = 100 / util * 0.36;                   // naive: 100 units of compute at 33% util
        const archK = { vm: 1, k8s: 0.92, fn: 1.9 }[s.arch];     // serverless premium per used unit (estimate)
        let rate = 1, interrupt = 0.05, commitRisk = 0.05;
        if (s.arch !== 'fn') {
          rate = { od: 1, mix: 0.75, spot: 0.62, all: 0.6 }[s.buy];
          commitRisk = { od: 0, mix: 0.25, spot: 0.25, all: s.scale === 'none' ? 0.35 : 0.9 }[s.buy];
          if (s.buy === 'all' && s.scale !== 'none') rate = 0.6 / Math.max(util, 0.5) * 0.7; // paying for unused commitment
          interrupt = s.buy === 'spot' ? (s.arch === 'k8s' ? 0.45 : 0.6) : 0.05;
        }
        const compute = listCompute * archK * rate;
        const storage = s.store === 'hot' ? 30 : 14;
        const network = 10, alloc = s.alloc === 'none' ? 0 : 1.5;
        const awareness = { none: 1, show: 0.93, charge: 0.88 }[s.alloc]; // teams act on what they see (rule of thumb)
        const total = (compute + storage + network) * awareness + alloc;
        const naive = 100 / 0.33 * 0.36 + 30 + 10;
        const rel = total / naive;
        const ops = { vm: 0.45, k8s: 0.3, fn: 0.8 }[s.arch] + (s.buy === 'spot' ? -0.12 : 0) + (s.scale === 'target' ? -0.05 : 0) + (s.alloc === 'charge' ? -0.08 : 0);
        const vis = { none: 0.12, show: 0.75, charge: 0.92 }[s.alloc];
        const metrics = [
          { k: 'Monthly cost (naive = 100)', v: Math.round(rel * 100) + '', s: clamp(1.25 - rel), hint: 'illustrative' },
          { k: 'Unit cost per 1M requests', v: '$' + (rel * 4).toFixed(2), s: clamp(1.25 - rel), hint: 'naive ≈ $4.00' },
          { k: 'Paid capacity actually used', v: Math.round(util * 100) + '%', s: clamp(util) },
          { k: 'Interruption risk', v: interrupt > 0.4 ? 'medium (spot reclaims)' : 'low', s: clamp(1 - interrupt) },
          { k: 'Commitment risk', v: commitRisk > 0.6 ? 'high (pay for unused)' : commitRisk > 0.15 ? 'moderate' : 'none', s: clamp(1 - commitRisk) },
          { k: 'Ops effort', v: ops > 0.65 ? 'low' : ops > 0.35 ? 'medium' : 'high', s: clamp(ops) },
          { k: 'Cost visibility', v: { none: 'one total', show: 'per team / tenant', charge: 'in team budgets' }[s.alloc], s: vis }
        ];
        const notes = [];
        if (s.arch === 'fn') notes.push('Serverless bills per request and per millisecond of run time, so idle time costs nothing, but each unit of work costs more. Under steady heavy load, containers usually cost less. Under spiky or light load, serverless does.');
        if (s.arch !== 'fn' && s.scale === 'none') notes.push('A fixed size chosen for the peak means you also pay peak prices during the quietest hours. Most of this bill is <b>idle capacity</b>.');
        if (s.buy === 'all' && s.scale !== 'none' && s.arch !== 'fn') notes.push('Committing to 100% of the <b>peak</b> while scaling down at night means paying for committed hours that nobody uses. Commit to the <b>floor</b> (the level you never go below), not the peak.');
        if (s.buy === 'spot' && s.arch !== 'fn') notes.push('Spot is for work that can be interrupted and that keeps no data of its own: spread it over several server types and zones, handle the 2-minute warning, and keep an on-demand minimum for the paths that must not stop.');
        if (s.arch === 'fn' && s.buy !== 'od') notes.push('Commitments and spot mostly apply to servers. For functions the way you pay barely matters in this model (AWS Compute Savings Plans do cover its Lambda functions and Fargate containers).');
        if (s.alloc === 'none') notes.push('With one bill, no line belongs to anyone. Teams cannot act on a cost they cannot see.');
        if (s.alloc === 'charge') notes.push('Chargeback changes behaviour the most, but it first needs a trusted split and agreed rules for shared costs. Without them it becomes a fight about the numbers.');
        if (s.store === 'hot') notes.push('Logs and old files sit in fast, expensive storage. A lifecycle rule that moves them to cheaper tiers as they age is usually a one-line change.');
        const pctOff = Math.round((1 - rel) * 100);
        const tip = s.arch !== 'fn' && s.scale === 'none' && s.buy === 'all' ? 'set "How you pay for it" to Commit baseline, then turn on autoscaling'
          : s.arch !== 'fn' && s.scale === 'none' ? 'set "How capacity follows the load" to Scheduled or Target tracking'
          : s.arch !== 'fn' && s.buy === 'od' ? 'set "How you pay for it" to Commit baseline'
          : s.store === 'hot' ? 'set "Where old data is kept" to Lifecycle to cold'
          : s.arch === 'fn' ? 'if the load is steady, try Containers: serverless costs more for each unit of work'
          : s.alloc === 'none' ? 'set "Who sees the cost" to Showback'
          : 'try Commit + spot burst for work that can be interrupted';
        let verdict;
        if (s.buy === 'all' && s.scale !== 'none' && s.arch !== 'fn') verdict = '❌ <b>Bad: over-committed.</b> Autoscaling and a 100% commitment work against each other: at night you scale down, and still pay for the capacity you removed. This is wrong for any service whose load rises and falls. <b>To fix it:</b> set "How you pay for it" to Commit baseline.';
        else if (rel < 0.5 && s.alloc !== 'none') verdict = '✅ <b>Good: efficient, and the teams can see it.</b> About ' + pctOff + '% cheaper than the naive design, and each team sees its own unit cost, so the saving should last. A sound setup for a service with a daily peak.';
        else if (rel < 0.65) verdict = '👍 <b>Good saving</b> (' + pctOff + '% cheaper than the naive design). ' + (s.alloc === 'none' ? '<b>One weakness:</b> nobody can see their own cost, so the saving will erode. <b>To fix it:</b> set "Who sees the cost" to Showback.' : '<b>To improve it further:</b> ' + tip + '.');
        else if (rel < 0.85) verdict = '⚠ <b>Only a partial saving</b> (' + pctOff + '% cheaper). Much of the bill still pays for idle capacity or for a high price per unit. <b>To fix it:</b> ' + tip + '.';
        else verdict = '❌ <b>Bad: you pay for the peak all day.</b> The cost is close to, or above, the naive design. Discounts will not fix this, because the waste is in how much you run. <b>To fix it:</b> ' + tip + '.';
        return {
          metrics, verdict, notes,
          labels: {
            app: { label: { vm: 'VM fleet', k8s: 'Containers + HPA', fn: 'Functions' }[s.arch], sub: { none: 'fixed size', sched: 'scheduled scale', target: 'target tracking' }[s.arch === 'fn' ? 'target' : s.scale] },
            commit: { label: 'Commitments', sub: s.arch === 'fn' ? 'mostly n/a' : { od: 'none · on-demand', mix: 'baseline covered', spot: 'baseline + spot', all: '100% committed' }[s.buy] },
            dash: { label: { none: 'One invoice', show: 'Showback', charge: 'Chargeback' }[s.alloc], sub: s.alloc === 'none' ? 'no owners' : 'unit cost per team' }
          },
          hide: s.alloc === 'none' ? ['unit'] : [],
          hot: ['app'],
          ok: rel < 0.6 ? ['app'] : [], warn: s.buy === 'spot' && s.arch !== 'fn' ? ['commit'] : [], err: s.alloc === 'none' ? ['dash'] : [],
          badges: { app: [Math.round(util * 100) + '% used', util > 0.6 ? 'ok' : util > 0.45 ? 'warn' : 'err'], dw: ['cost ' + Math.round(rel * 100), 'info'] },
          flow: ['app>cur', 'cur>alloc', 'alloc>dw', 'dw>dash', 'dash>eng', 'eng>app']
        };
      }
    },

    widget: {
      title: 'Provisioned vs used: a workload cost model over a day or a week',
      caption: 'You are looking at one service over a day or a week. The solid black line is <b>demand</b>: the servers the traffic really needs each hour. The blue area is <b>paid capacity</b>: the servers you are paying for. The red gap between them is <b>waste</b>: paid for and unused. The dashed green line is the number of servers under a <b>commitment</b>. Try this order. First turn <b>Autoscaling</b> off and see the red gap fill the chart; turn it on again and the blue area follows the black line. Then drag <b>Committed capacity</b> above 100% and watch the "Unused commitment" bar appear: you are paying for a promise you do not use. Turn on the <b>Cache</b> and note that the bill falls because you need fewer servers, which no discount can do. Last, add <b>spot</b> to make the peaks cheaper. The message under the bars tells you each time whether the setup is good or a problem, and what to change. Prices are illustrative.'
    },

    realWorld: {
      intro: 'Pricing models came from the providers; the practice and the standard came from the FinOps Foundation. The engineering stories show that the largest savings were architectural.',
      timeline: [
        { when: 'Mar 2009', who: 'AWS', title: 'Reserved Instances', text: 'AWS adds <b>Reserved Instances</b>: a one-time payment for a 1- or 3-year term in exchange for a much lower hourly rate. The first commitment discount, and the start of rate optimisation as a discipline.', src: 0 },
        { when: 'Mar 2017', who: 'Google Cloud', title: 'Committed use discounts', text: 'Google launches <b>committed use discounts</b>: commit to vCPU and memory for 1 or 3 years for up to <b>57%</b> off on-demand, without tying the commitment to a machine type.', src: 1 },
        { when: 'Nov 2019', who: 'AWS', title: 'Savings Plans', text: 'AWS introduces <b>Savings Plans</b>: commit to a $/hour spend for 1 or 3 years. Compute Savings Plans apply across instance families, regions, Fargate and (later) Lambda; EC2 Instance Savings Plans give up to <b>72%</b> off for one family in one region.', src: 2 },
        { when: 'Dec 2020', who: 'AWS', title: 'Cost Anomaly Detection GA', text: 'AWS makes <b>Cost Anomaly Detection</b> generally available: an ML model learns historic spend patterns, flags spikes and sustained increases, and shows likely root causes, without hand-set thresholds.', src: 3 },
        { when: 'Apr 2021', who: 'Airbnb', title: 'Our journey towards cloud efficiency', text: 'Airbnb describes building cost visibility on top of the AWS Cost and Usage Report and its data warehouse, and why, in a "you build it, you run it" culture, it gave engineers data instead of adding friction.', src: 4 },
        { when: 'Mar 2023', who: 'Amazon Prime Video', title: 'Monitoring service: −90% infra cost', text: 'The Prime Video team moves one audio/video quality-monitoring service from a distributed serverless workflow to a single process, reporting that this <b>reduced infrastructure cost by over 90%</b>. It was one service, not all of Prime Video: an argument for matching the compute model to the workload.', src: 5 },
        { when: 'Nov 2023', who: 'Werner Vogels', title: 'The Frugal Architect', text: 'At re:Invent 2023 Amazon\'s CTO publishes seven laws for cost-aware architecture. Law 1: <b>"Make cost a non-functional requirement."</b> Others: align cost with the business, and cost optimisation is incremental.', src: 6 },
        { when: 'Jun 2024', who: 'FinOps Foundation', title: 'FOCUS 1.0 GA', text: 'The <b>FinOps Open Cost and Usage Specification</b> reaches 1.0 (preview Nov 2023), with support announced by AWS, Google Cloud, Microsoft and Oracle: one column schema (e.g. <code>BilledCost</code>, <code>EffectiveCost</code>, <code>ChargeCategory</code>) for every billing source.', src: 7 },
        { when: '2024–26', who: 'FinOps Foundation', title: 'Framework revisions', text: 'The Framework keeps the three phases <b>Inform, Optimize, Operate</b>, splits personas into core (practitioner, engineering, finance, leadership, product, procurement) and allied, and adds <b>Scopes</b> (2025) for SaaS, AI and data centre spend alongside public cloud.', src: 8 }
      ],
      lessons: [
        'Rates are the easy lever and the providers keep adding them; <b>usage</b> (idle capacity, architecture) is where the large savings are.',
        'Visibility changes behaviour: engineers who see their own unit cost fix waste without being told.',
        'Use a standard billing schema (FOCUS) and amortised <b>effective cost</b>, or every team argues about whose numbers are right.',
        'Match the compute model to the traffic shape: serverless and distributed workflows are not automatically cheaper.'
      ],
      sources: [
        { title: 'Amazon EC2 Introduces Reserved Instances', url: 'https://aws.amazon.com/about-aws/whats-new/2009/03/12/amazon-ec2-introduces-reserved-instances', pub: 'AWS, Mar 2009' },
        { title: 'Google launches committed-use discounts for its Cloud Platform', url: 'https://techcrunch.com/2017/03/09/google-launches-committed-use-discounts-for-its-cloud-platform', pub: 'TechCrunch, Mar 2017' },
        { title: 'Introducing Savings Plans', url: 'https://aws.amazon.com/about-aws/whats-new/2019/11/introducing-savings-plans', pub: 'AWS, Nov 2019' },
        { title: 'AWS Cost Anomaly Detection is now generally available', url: 'https://aws.amazon.com/about-aws/whats-new/2020/12/aws-cost-anomaly-detection-now-generally-available', pub: 'AWS, Dec 2020' },
        { title: 'Our Journey Towards Cloud Efficiency', url: 'https://medium.com/airbnb-engineering/our-journey-towards-cloud-efficiency-9c02ba04ade8', pub: 'Airbnb Engineering, 2021' },
        { title: 'Return of the Monolith: Amazon Dumps Microservices for Video Monitoring', url: 'https://thenewstack.io/return-of-the-monolith-amazon-dumps-microservices-for-video-monitoring/', pub: 'The New Stack, 2023' },
        { title: 'The Frugal Architect (Werner Vogels)', url: 'https://www.infoq.com/news/2023/12/frugal-architect-werner-vogels/', pub: 'InfoQ, Dec 2023' },
        { title: 'FOCUS 1.0 is generally available', url: 'https://prnewswire.com/news-releases/finops-open-cost-and-usage-specification-focus-1-0-is-generally-available-leading-clouds-launch-native-support-302176745.html', pub: 'FinOps Foundation, Jun 2024' },
        { title: 'FinOps Phases', url: 'https://www.finops.org/framework/phases/', pub: 'FinOps Foundation' },
        { title: 'FinOps Framework 2025: Scopes', url: 'https://www.finops.org/insights/2025-finops-framework/', pub: 'FinOps Foundation, 2025' },
        { title: 'FOCUS Specification v1.0', url: 'https://focus.finops.org/docs/specification/v1-0/', pub: 'FinOps Foundation' },
        { title: 'Overview of Amazon EC2 Spot Instances', url: 'https://docs.aws.amazon.com/aws-technical-content/latest/cost-optimization-leveraging-ec2-spot-instances/introduction.html', pub: 'AWS docs' },
        { title: 'AWS cross-AZ data transfer costs more than AWS says', url: 'https://www.lastweekinaws.com/blog/aws-cross-az-data-transfer-costs-more-than-aws-says', pub: 'Last Week in AWS' }
      ]
    },

    tradeoffs: {
      headers: ['Lever', 'Saves', 'Costs you', 'Use when…'],
      rows: [
        ['<b>Commitments</b> (Reserved Instances (RI), Savings Plans, committed use discounts (CUD))', 'Price per hour: often 30–60% off in practice (72% at most)', 'Locked in for 1–3 years. You pay even if usage falls or moves elsewhere.', 'There is a steady baseline you are confident will exist for the term'],
        ['<b>Spot / preemptible</b>', 'Price: up to 90% off', 'The cloud can take the machine back at short notice. Work must keep no state on the machine, be restartable, and be spread over several machine types.', 'Batch jobs, continuous integration (CI) builds, stateless web servers above an on-demand floor, machine learning (ML) training that saves checkpoints'],
        ['<b>Rightsizing + autoscaling</b>', 'Quantity: removes capacity that sits idle', 'Engineering time and load tests. New capacity arrives with a delay, and new instances start slowly.', 'Utilisation is low, or traffic has a daily or weekly shape (almost always)'],
        ['<b>Storage tiering & lifecycle</b>', 'Price per GB per month for data that is rarely read', 'Fees and delay to read it back. Minimum storage periods.', 'Data is rarely read after days or weeks (logs, backups, media originals)'],
        ['<b>Serverless</b> vs <b>containers</b>', 'Serverless: nothing to pay when idle. Containers: the lowest price per unit at steady load.', 'Serverless: a higher price per unit. Containers: you pay for idle time and run the cluster.', 'Spiky or low traffic → serverless; steady, high traffic → containers or virtual machines (VMs)'],
        ['<b>Showback → chargeback</b>', 'Behaviour: teams fix what they can see and pay for', 'Work to allocate costs. Arguments about shared costs. Overhead.', 'Showback always; chargeback once 90–95% or more of spend is allocated and trusted']
      ]
    },
    failures: [
      { f: 'Untagged and unowned spend', detect: 'Track the share of cost without an <code>owner</code> tag. The weekly untagged report keeps going up.', fix: 'Set tags in the infrastructure-as-code (IaC) modules. Add an organisation-wide tag policy that blocks untagged resources in new accounts. Give each team its own account for clean boundaries.' },
      { f: 'Commitment waste', detect: 'Less than 95% of what you committed to is used. Commitments expire without anyone noticing. Commitments cover nearly 100% of peak usage.', fix: 'Rightsize first, then commit only to the steady floor. Buy in small monthly batches. Prefer flexible commitment types while the architecture is still changing.' },
      { f: 'Data transfer surprise (egress, cross-zone, network address translation (NAT))', detect: 'The network share of the bill is rising. Anomaly alerts fire on the DataTransfer or NatGateway usage types.', fix: 'Route traffic and place replicas within the same zone. Use private endpoints inside your virtual private cloud (VPC). Serve public traffic from a content delivery network (CDN). Compress and batch. Keep chatty services in one zone where availability allows.' },
      { f: 'Idle non-production', detect: 'Development and staging cost the same at night and at weekends as during work hours.', fix: 'Switch them off on a schedule. Use short-lived preview environments that delete themselves after a set time. Scale to zero.' },
      { f: 'Unbounded log and storage growth', detect: 'Stored GB grow faster than users. Old objects are never read.', fix: 'Add retention and lifecycle rules. Keep only a sample of debug logs. Move old data to cold tiers. Delete disks and snapshots nothing uses.' },
      { f: 'Spot without interruption handling', detect: 'Errors or lost jobs line up with the times the cloud took spot machines back.', fix: 'Handle the 2-minute warning. Save checkpoints. Spread over several instance types and zones. Use Kubernetes PodDisruptionBudgets. Keep an on-demand floor.' },
      { f: 'Cost cop culture', detect: 'Engineers work around the FinOps team. Every new instance needs an approval ticket.', fix: 'Give teams data, budgets and alerts. The central team owns prices, discounts and tooling; product teams own their usage.' }
    ],

    interview: [
      { q: 'What is FinOps, and what are its phases?', a: '<p>FinOps is short for cloud financial operations. The FinOps Foundation defines it as an operational framework and cultural practice that maximises the business value of cloud through <b>timely, data-driven decisions</b> and shared financial accountability between engineering, finance and business teams.</p><p>Its lifecycle has three phases run as a loop: <b>Inform</b> (visibility, allocation, unit metrics, forecasts), <b>Optimize</b> (rates: commitments, spot; usage: rightsizing, scheduling, architecture) and <b>Operate</b> (policies, budgets, anomaly response, cadence). Common misreading: FinOps is not "cutting cost"; spending more is fine if unit cost and value are right.</p>', lvl: 'core' },
      { q: 'Showback vs chargeback: which would you start with?', a: '<p><b>Showback</b> reports each team\'s allocated cost; <b>chargeback</b> moves it into their budget. Start with showback: allocation needs to be accurate and shared-cost rules agreed before money moves, or every meeting becomes a dispute about the numbers.</p><p>Move to chargeback once ≥ 90–95% of spend is allocated and trusted, and when teams have the authority to change what they are charged for.</p>', lvl: 'core' },
      { q: 'How do you allocate the cost of a shared Kubernetes cluster to teams?', a: '<ul><li>Namespace per team/service with labels matching your tag keys.</li><li>Split node cost by <b>max(requests, usage)</b> of processor (CPU) and memory per pod; requests are what blocks capacity.</li><li>Idle cluster capacity: either spread proportionally or show it as a separate "platform overhead" line owned by the platform team (better: it creates pressure to bin-pack).</li><li>Shared add-ons (ingress, monitoring) by a documented % rule. Version the rules.</li></ul>', fu: 'What about a shared database? (Split by query time or connection share from its own metrics, or give tenants separate schemas/instances if large.)', lvl: 'deep' },
      { q: 'Explain RIs, Savings Plans and committed use discounts. How much would you commit?', a: '<p>Reserved Instances (RIs), Savings Plans and committed use discounts (CUDs) all trade a 1- or 3-year commitment for a lower rate. <b>Reserved Instances</b> (AWS, 2009) commit to an instance configuration; <b>Savings Plans</b> (2019) commit to $/hour of compute, Compute Savings Plans are flexible across instance families, regions, Fargate and Lambda; Google Cloud Platform (GCP) <b>CUDs</b> commit to resources or spend.</p><p>Commit to the <b>floor</b> of 30–90 days of usage after rightsizing, typically 70–90% of that floor (rule of thumb), in staggered tranches. Track <b>utilisation</b> (are we using what we bought?) and <b>coverage</b> (how much usage is discounted?).</p>', lvl: 'core' },
      { q: 'When is serverless cheaper than containers?', a: '<p>Serverless bills per request and duration, so cost is proportional to traffic and <b>idle costs nothing</b>. Containers or virtual machines (VMs) bill per provisioned hour, so you pay for idle, but the price per unit of work at high utilisation is lower.</p><p>Break-even: serverless cost = requests × (duration × memory × price + per-request fee); container cost = instances × hourly price ÷ utilisation. Spiky, low or unpredictable traffic favours serverless; steady high load favours containers. Include people cost: serverless removes cluster operations. Prime Video\'s monitoring case (2023) shows a high-volume workload moving off a serverless workflow for cost.</p>', fu: 'How would you model it? (Requests per month, average duration and memory, vs instance count at target utilisation.)', lvl: 'deep' },
      { q: 'What are the common data transfer traps?', a: '<ul><li><b>Internet egress</b> is billed per GB; ingress usually is not. Use a content delivery network (CDN) and compression.</li><li><b>Cross-zone</b> traffic between availability zones (AZs) inside a region is charged on AWS in each direction, so chatty services across zones add up. Use zone-aware routing where availability allows.</li><li><b>Network address translation (NAT) gateways</b> charge per GB processed: use private endpoints in your virtual private cloud (VPC) for object storage and container registries.</li><li><b>Cross-region</b> replication and multi-cloud designs pay egress on every copy.</li></ul><p>Model data transfer in the design review, not after the bill.</p>', lvl: 'core' },
      { q: 'How do you compare managed vs self-hosted (e.g. managed Postgres vs Postgres on VMs)?', a: '<p>Compare total cost of ownership (TCO), not list price: self-hosted saves the managed premium but adds <b>people cost</b> (on-call, patching, backups, failover testing, upgrades) and risk. A managed service that costs more in infrastructure is often cheaper once 0.5–1 full-time engineer (FTE) of operations is counted. Self-host when scale makes the premium larger than the team, or when you need control the service does not give. See <a href="build-vs-buy.html">Build vs Buy</a>.</p>', lvl: 'core' },
      { q: 'What does "cost as an architecture fitness function" mean in practice?', a: '<p>A fitness function is an automated check that a quality attribute stays within target. For cost: a continuous integration (CI) step estimates the cost change of an infrastructure change (e.g. from Terraform plans), and a scheduled job checks <b>unit cost per 1M requests</b> against a budget; a breach fails the build or opens a ticket for the owner. Vogels\' first Frugal Architect law, "make cost a non-functional requirement", is the same idea.</p>', lvl: 'deep' },
      { q: 'Design for cost: name five patterns that reduce cost without hurting users.', a: '<ul><li><b>Caching</b> (content delivery network (CDN), read-through cache) removes repeated compute and egress.</li><li><b>Batching and async</b>: queue work and process in bulk at off-peak, on spot.</li><li><b>Autoscaling</b> with a committed floor and on-demand/spot burst.</li><li><b>Storage lifecycle</b>: hot → infrequent → archive; retention on logs.</li><li><b>Locality</b>: keep chatty services and their data in the same zone; compress payloads.</li><li><b>Graceful degradation</b>: lower-fidelity results under load instead of buying peak capacity.</li></ul>', lvl: 'core' },
      { q: 'The bill jumped 30% this month. Walk me through your response.', a: '<ol><li>Check whether it is <b>expected</b>: traffic growth, a launch? Compare unit cost, not total.</li><li>Break down by service, usage type, account, tag: anomaly detection usually names the driver.</li><li>Find the owner via allocation; ask what changed (deploy history).</li><li>Fix the root cause (a missing lifecycle rule, a debug log level, traffic between availability zones (cross-AZ)), then add an alert or fitness function so it cannot recur silently.</li><li>Write it up: what it cost, how long it went unseen, and the detection improvement.</li></ol>', lvl: 'core' },
      { q: 'Tell me about a time you reduced cloud cost significantly.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Our platform\'s AWS bill grew 45% in two quarters while traffic grew 15%; finance asked for a 20% cut. <b>T:</b> As the lead architect I had to cut cost without slowing the roadmap. <b>A:</b> I first built showback by team with cost per 1M requests, which showed three drivers: staging running 24/7, a search cluster sized for peak, and traffic between two services in different availability zones (cross-AZ). Teams scheduled non-production environments to switch off, the search team added autoscaling and rightsized, and we made the chatty pair zone-aware. Only after that did we buy a Compute Savings Plan for the new floor. <b>R:</b> The monthly bill fell 31% in three months, unit cost fell 38%, and it stayed down because unit cost became a reviewed metric.', lvl: 'deep' },
      { q: 'How would you convince engineering teams to care about cost?', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Engineers saw cost reviews as finance policing. <b>T:</b> Make cost an engineering metric without adding approval gates. <b>A:</b> Put each team\'s unit cost on the same dashboard as latency; ran a monthly 30-minute review where teams presented one saving they chose; celebrated savings in engineering all-hands; gave anomaly alerts to teams directly. <b>R:</b> Within two quarters, 9 of 12 teams had shipped at least one cost change on their own initiative, and allocated spend reached 96%.', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Terraform: team budget with forecast alert + cost anomaly monitor (AWS)', lang: 'bash',
        code: `# Terraform (AWS provider 5.x). One budget per team via the cost-allocation tag "team".
resource "aws_budgets_budget" "checkout" {
  name         = "team-checkout-monthly"
  budget_type  = "COST"
  limit_amount = "45000"
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_filter {
    name   = "TagKeyValue"
    values = ["user:team\$checkout"]          # tag must be activated for cost allocation
  }

  notification {                              # alert on the FORECAST, before it happens
    comparison_operator        = "GREATER_THAN"
    threshold                  = 90
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = ["checkout-oncall@example.com"]
  }
}

resource "aws_ce_anomaly_monitor" "by_service" {
  name              = "per-service-anomalies"
  monitor_type      = "DIMENSIONAL"
  monitor_dimension = "SERVICE"
}

resource "aws_ce_anomaly_subscription" "daily" {
  name             = "finops-daily"
  frequency        = "DAILY"
  monitor_arn_list = [aws_ce_anomaly_monitor.by_service.arn]

  subscriber {
    type    = "EMAIL"
    address = "finops@example.com"
  }

  threshold_expression {                      # only anomalies with >= $200 impact
    dimension {
      key           = "ANOMALY_TOTAL_IMPACT_ABSOLUTE"
      match_options = ["GREATER_THAN_OR_EQUAL"]
      values        = ["200"]
    }
  }
}`,
        note: 'Forecast-based alerts give a warning in the middle of the month, not after it. Route anomaly alerts to the owning team (SNS → chat) once allocation is good; email to a central inbox is the starting point.'
      },
      {
        title: 'Python: cost per tenant and per 1M requests from a FOCUS-style export', lang: 'python',
        code: `# Python 3.11+, pandas 2.x. focus.csv: FOCUS columns; usage.csv: day, tenant_id, requests
import json
import pandas as pd

cost = pd.read_csv("focus.csv", parse_dates=["ChargePeriodStart"])
cost = cost[cost["ChargeCategory"] == "Usage"]          # skip purchases/tax: use amortised EffectiveCost
cost["day"] = cost["ChargePeriodStart"].dt.date
tags = pd.json_normalize(cost["Tags"].map(json.loads)).add_prefix("tag_")
cost = pd.concat([cost.reset_index(drop=True), tags], axis=1)

usage = pd.read_csv("usage.csv", parse_dates=["day"])
usage["day"] = usage["day"].dt.date

# 1) Direct cost: resources dedicated to one tenant carry a tenant tag
direct = (cost.dropna(subset=["tag_tenant"])
              .groupby(["day", "tag_tenant"])["EffectiveCost"].sum()
              .rename("direct").reset_index().rename(columns={"tag_tenant": "tenant_id"}))

# 2) Shared cost (tag_tenant missing): split by each tenant's share of requests that day
shared = cost[cost["tag_tenant"].isna()].groupby("day")["EffectiveCost"].sum().rename("shared_pool")
usage["share"] = usage["requests"] / usage.groupby("day")["requests"].transform("sum")
alloc = usage.join(shared, on="day")
alloc["shared"] = alloc["share"] * alloc["shared_pool"]

out = alloc.merge(direct, on=["day", "tenant_id"], how="left").fillna({"direct": 0.0})
out["cost"] = out["direct"] + out["shared"]
monthly = out.groupby("tenant_id").agg(cost=("cost", "sum"), requests=("requests", "sum"))
monthly["usd_per_1m_req"] = monthly["cost"] / monthly["requests"] * 1_000_000
print(monthly.sort_values("cost", ascending=False).head(10).round(2))`,
        note: 'The split basis for shared cost is a policy choice (requests, CPU-seconds, storage GB); store it as a versioned rule. Check that direct + shared equals the total so no cost silently disappears.'
      },
      {
        title: 'Java 21 / Spring Boot 3: tag requests by tenant for unit cost', lang: 'java',
        code: `// Adds a low-cardinality "tenant_tier" and a bounded "tenant" tag to the standard
// http.server.requests metric, plus a CPU-time counter used as a cost split basis.
@Configuration
class TenantMetricsConfig {

  @Bean
  ServerRequestObservationConvention tenantConvention(TenantRegistry tenants) {
    return new DefaultServerRequestObservationConvention() {
      @Override
      public KeyValues getLowCardinalityKeyValues(ServerRequestObservationContext ctx) {
        String id = ctx.getCarrier().getHeader("X-Tenant-Id");
        // Only top tenants get their own tag; the long tail is grouped to bound cardinality.
        String tag = tenants.isTracked(id) ? id : "other";
        return super.getLowCardinalityKeyValues(ctx)
            .and("tenant", tag)
            .and("tenant_tier", tenants.tierOf(id));
      }
    };
  }
}

@Component
class CpuCostFilter extends OncePerRequestFilter {
  private final MeterRegistry registry;
  private final ThreadMXBean mx = ManagementFactory.getThreadMXBean();
  CpuCostFilter(MeterRegistry registry) { this.registry = registry; }

  @Override
  protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    long start = mx.getCurrentThreadCpuTime();
    try { chain.doFilter(req, res); }
    finally {
      long cpuNanos = mx.getCurrentThreadCpuTime() - start;
      String tenant = Objects.requireNonNullElse(req.getHeader("X-Tenant-Id"), "unknown");
      registry.counter("app.cpu.seconds", "tenant", TenantRegistry.bucket(tenant))
              .increment(cpuNanos / 1e9);
    }
  }
}`,
        note: 'Never put an unbounded tenant ID on metrics: the time-series cost of high cardinality can exceed the savings. Track top tenants individually and bucket the rest; export per-tenant detail through logs or the warehouse instead. Thread CPU time misses async work, so treat it as an approximation.'
      }
    ],

    related: ['build-vs-buy', 'okrs-to-nfrs', 'scalability-laws', 'multi-tenancy', 'sd:cdn', 'sd:llm-gateway', 'sd:object-storage']
  });
})();
