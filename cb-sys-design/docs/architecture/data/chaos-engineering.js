(function () {
SD.register({
  slug: 'chaos-engineering',
  domain: 8,
  title: 'Chaos Engineering',
  examples: 'Chaos Monkey, Gremlin, AWS FIS',
  tagline: 'Breaking things <b>on purpose, in a controlled way</b>: state a hypothesis about steady state, inject a real-world fault into a small slice of production, and abort the moment customers notice. You learn about the weakness <b>before</b> 3 a.m. teaches you.',
  tldr: {
    problem: 'The features that keep a system running through a failure are code that almost never runs: timeouts (give up waiting after a set time), fallbacks (a second way to answer), failover (switching to a spare) and autoscaling. Code that never runs is never tested, so it rots: the fallback throws an error, the failover instructions are out of date, the timeout is still the library default. You find out during the real outage.',
    idea: 'Run <b>experiments</b>, not random breakage. Define a <b>steady state</b>: a number customers feel, such as successful checkouts per second. State a <b>hypothesis</b>: that number holds when a given fault hits. Inject the fault into a <b>small blast radius</b> (a small share of users), with an <b>automatic abort</b> tied to the service level objective (SLO), the reliability target of the service. Compare against a control group that gets no fault. Turn every surprise into a fix, and into a repeat experiment that guards against the bug coming back.',
    insight: 'Chaos engineering is <i>not</i> "breaking production for fun". It is the scientific method applied to reliability. The goal is to <b>disprove</b> a claim of resilience cheaply. The cost is a few seconds of error budget (the amount of failure the SLO allows) on 1% of traffic.',
    numbers: [
      { v: '2011', l: 'Netflix publishes "The Netflix Simian Army", describing Chaos Monkey (Netflix Tech Blog)' },
      { v: '0.3%', l: 'share of traffic that ChAP, the Chaos Automation Platform of Netflix, diverted into experiments in its 2016 paper (Basiri et al.)' },
      { v: '5', l: 'advanced principles on principlesofchaos.org: hypothesis, real-world events, production, automation, blast radius' }
    ]
  },

  intro: {
    what: 'Production systems are built to survive failures. A request that waits too long gives up (a <b>timeout</b>). If the cache is down, the code reads from the database instead (a <b>fallback</b>). If a server dies, another takes over (<b>failover</b>). The trouble is that these paths only run when something breaks, so most of the time nobody knows whether they still work.<br><br><b>Chaos engineering</b> is the practice of <b>deliberately injecting failures</b> into a running system to check that it keeps serving users: a server dies, a network link slows down, a dependency returns errors. Causing the failure on purpose is called <b>fault injection</b>.<br><br>Each run is an <b>experiment</b> with four parts.<br>• <b>Steady state</b>: a number that shows users are being served normally, such as the error rate or the 99th percentile latency (p99: the time that the slowest 1% of requests exceed).<br>• <b>Hypothesis</b>: a claim that can be proved false, such as "p99 stays under 300 ms when one cache node dies".<br>• <b>Blast radius</b>: the share of users or servers the experiment can affect. Start with about 1%.<br>• <b>Abort condition</b>: a rule that stops the experiment and removes the fault automatically when users start to feel it.<br><br>To see the effect clearly, traffic is split into two equal slices. The <b>experiment group</b> gets the fault; the <b>control group</b> does not. If only the experiment group gets worse, the fault caused it.<br><br>The output of an experiment is not an outage. Either the hypothesis holds, and you have evidence that the system is resilient. Or it fails, and you have found a weakness while everyone is awake and watching, on a small share of users, for a few seconds. Then you fix it and run the same experiment again.<br><br>This matters because the alternative is to learn the same thing from a real failure, at 3 a.m., on all users. Chaos engineering needs two things first: good telemetry, so you can see steady state, and a system that is expected to survive the fault. If you already know it will fail, fix that first.',
    analogy: {
      icon: '🚒',
      title: 'A fire drill, not an arson',
      text: 'A school does not wait for a real fire to learn that one exit is locked. It runs a <b>drill</b>: announced to the right people, on one building first, with a teacher ready to stop it. Chaos experiments are drills for software: a small, controlled "fire" (a killed node) checks that the exits (failover, fallbacks, alerts) really work. Where the analogy breaks: a drill fakes the fire, while a chaos experiment injects a <b>real</b> fault, which is why it needs an automatic stop.'
    },
    problem: 'Your shop has a Redis cache in front of the product database. The design document says "if the cache is down we fall back to the database". Nobody has ever tested it. One evening a cache node dies.<br><br><b>What the design says:</b> requests for that node fail fast, the fallback reads from the database, and users notice nothing.<br><b>What happens:</b> the cache client was left on its default timeout, so every request for that node waits 30 s. No error is raised while it waits, so the fallback does not run. Waiting requests use up the worker threads, and checkout goes down for 40 minutes.<br><br>The fallback code was correct. It was never reached. The question chaos engineering answers is: <b>does the system really behave the way we believe when something fails, and how do we find out safely?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Trust the design doc and the unit tests',
        text: 'The team writes a fallback and tests it with a unit test in which a fake cache (a mock) throws an error. Then it ships. Staging, the test environment, runs one cache node with no real traffic. Everyone <b>believes</b> the system is resilient, because nothing has broken yet. <b>This works until</b> a real cache node fails in a way the fake one never did: by not answering at all.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'browse · buy', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'Shop service', sub: 'fallback: untested', kind: 'service', at: [210, 110] },
            { id: 'c', label: 'Cache cluster', sub: '6 nodes', kind: 'cache', at: [70, 220] },
            { id: 'db', label: 'Product database', sub: 'source of truth', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'c' }, { from: 'app', to: 'db', dashed: true }],
          flow: ['u>app', 'app>c'],
          ok: ['c']
        }
      },
      {
        stage: 'breaks',
        title: 'A real node dies at 3 a.m.',
        text: 'One cache node fails. The client has no timeout, so requests for its keys <b>hang</b>. The fallback never runs, because no error is ever thrown. Threads fill up and the whole shop stalls. <b>This is the problem:</b> the fallback was correct code on a path that <b>could not be reached</b>, and only a real failure showed it.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: 'spinners', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'Shop service', sub: 'threads stuck', kind: 'service', at: [210, 110] },
            { id: 'c', label: 'Cache cluster', sub: '1 node dead', kind: 'cache', at: [70, 220] },
            { id: 'db', label: 'Product database', sub: 'never called', kind: 'store', at: [350, 220] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'c' }, { from: 'app', to: 'db', dashed: true }],
          flow: [['u>app', 'u>app'], 'app>c'],
          err: ['c', 'app'],
          warn: ['u'],
          badges: { c: ['hangs 30 s', 'err'], app: ['pool full', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Run the failure on purpose, small and watched',
        text: 'The team writes a hypothesis ("p99 stays under 300 ms when one cache node dies"), kills one node for <b>1% of traffic</b> on a Tuesday afternoon, and arms an <b>automatic abort</b> on the SLO. The experiment fails within seconds, the abort fires, a timeout is added, and the rerun passes. <b>This is the fix because</b> the weakness is found on purpose, on a small share of users, with a stop button. <b>Choose otherwise</b> when you cannot yet measure steady state, or you already know the system will fail: build the telemetry or fix the known gap first.',
        scene: {
          nodes: [
            { id: 'u', label: 'Users', sub: '1% in experiment', kind: 'client', at: [70, 0] },
            { id: 'app', label: 'Shop service', sub: 'timeout 50 ms', kind: 'service', at: [210, 110] },
            { id: 'c', label: 'Cache cluster', sub: '1 node killed', kind: 'cache', at: [70, 220] },
            { id: 'db', label: 'Product database', sub: 'fallback works', kind: 'store', at: [350, 220] },
            { id: 'g', label: 'Abort guard', sub: 'SLO watch', kind: 'policy', at: [350, 0] }
          ],
          edges: [{ from: 'u', to: 'app' }, { from: 'app', to: 'c' }, { from: 'app', to: 'db' }, { from: 'g', to: 'app', dashed: true }],
          flow: ['u>app', 'app>c', 'app>db'],
          ok: ['app', 'db', 'g'],
          warn: ['c'],
          badges: { db: ['fallback', 'ok'], g: ['p99 OK', 'ok'] }
        }
      }
    ],
    usedBy: ['Netflix (Chaos Monkey, ChAP)', 'Amazon (GameDay)', 'Google (DiRT exercises)', 'Microsoft Azure (Chaos Studio)', 'AWS customers (Fault Injection Service)', 'Kubernetes shops (LitmusChaos, Chaos Mesh)'],
    whenToUse: [
      'You have <b>redundancy or fallbacks</b> in the design and need evidence they work, not just a diagram',
      'You already have <b>SLOs and good observability</b>, so you can see steady state and tell when it moves',
      'A recent incident revealed a failure mode you want to <b>prove is fixed</b> and keep fixed'
    ],
    whenNot: [
      'You cannot yet <b>see</b> steady state: build telemetry first (see <a href="observability-pillars.html">Three Pillars of Observability</a>)',
      'You <b>know</b> the system will fail (no timeouts, single points of failure): fix it first (see <a href="resiliency-patterns.html">Resiliency Patterns</a>); an experiment only confirms the outage',
      'The error budget is already spent: freeze risky work and recover the SLO (see <a href="slo-error-budgets.html">SLOs &amp; Error Budgets</a>)'
    ],
    glossary: [
      { term: 'Resilience', def: 'The ability of a system to keep serving users when one of its parts fails.' },
      { term: 'Timeout, fallback, failover', def: 'Timeout: stop waiting after a set time. Fallback: a second way to answer when the first fails. Failover: switching to a spare server or site.' },
      { term: 'Steady state', def: 'A measurable output customers can see that shows the system is behaving normally, such as successful checkouts per second or p99 latency.' },
      { term: 'p99', def: 'The 99th percentile: the value that the slowest 1% of requests exceed. It shows what the unlucky users experience.' },
      { term: 'Hypothesis', def: 'A claim that can be proved false, such as "steady state does not change when one cache node dies"; the experiment tries to disprove it.' },
      { term: 'Blast radius', def: 'The share of users, requests, hosts or regions an experiment can affect.' },
      { term: 'Control / experiment group', def: 'Two equally sized slices of traffic; only the experiment group gets the fault, so differences are caused by it.' },
      { term: 'Abort (stop) condition', def: 'An automatic rule, usually an SLO alarm, that ends the experiment and removes the fault when customers start to feel it.' },
      { term: 'Fault injection', def: 'The mechanism that causes a failure: killing a process, adding latency, dropping packets, returning errors from a library call.' },
      { term: 'Staging and canary slice', def: 'Staging is a test copy of production with no real users. A canary slice is a small share of real production traffic used to try something first.' },
      { term: 'Game day', def: 'A scheduled exercise for the whole team where a larger failure is injected and people practise detection and response together.' },
      { term: 'SLO and SLI', def: 'A service level objective (SLO) is a reliability target, such as 99.9% of requests succeed. A service level indicator (SLI) is the measurement it is checked against.' },
      { term: 'Error budget', def: 'The amount of unreliability an SLO allows (for example 0.1% of requests a month), which chaos experiments spend on purpose.' },
      { term: 'Regression experiment', def: 'An experiment that once found a bug, kept and run again regularly so the bug cannot come back unnoticed.' }
    ]
  },

  requirements: {
    functional: [
      'Define <b>steady state</b> from outputs customers can see (requests served, error rate, latency percentiles), not from processor load or internal counters',
      'Write a <b>hypothesis that can be proved false</b> before injecting anything, with the abort thresholds next to it',
      'Inject <b>real-world events</b>, weighted by how likely and how damaging they are: loss of a server, latency, errors from a dependency, a network partition (parts that cannot reach each other), loss of a zone or region',
      'Run where the truth is: a small slice of <b>production</b>, once the experiment passes in staging, because staging traffic and configuration differ',
      '<b>Keep the blast radius small</b> and grow it in steps: 1 host or 1% of traffic, then 5%, 25%, a zone, a region',
      '<b>Automate</b> experiments so they run continuously, from the pipeline for continuous integration (CI) and continuous delivery (CD) or on a schedule, and turn every finding into a tracked fix'
    ],
    nonFunctional: [
      'Abort within <b>seconds</b> of an SLO breach (target: detection + rollback ≤ 60 s) and remove the fault automatically',
      'Chaos spends ≤ <b>10–20%</b> of the monthly error budget (team policy, <em>rule of thumb</em>)',
      'Every critical service has at least one <b>automated</b> experiment for each release or each week',
      'Each experiment produces a record of its outcome: hypothesis held / failed / aborted, plus linked tickets',
      'Findings from failed experiments are fixed within an agreed time (e.g. high-severity ones within 2 sprints)',
      'Experiments are <b>opt-in</b> (the owning team agrees), scheduled, announced, and auditable (who ran what, where, when)'
    ],
    outOfScope: [
      '<b>Random breakage without a hypothesis</b>: you cause pain and learn nothing you can measure',
      '<b>Chaos without observability</b>: if you cannot see steady state, you cannot abort or tell what happened',
      '<b>Starting in broad production</b> with no stop condition ("let\'s kill a region and see")',
      '<b>Findings with no owner</b>: experiments that fail every week and nobody fixes',
      'Treating a passed experiment as <b>proof for ever</b>: systems change, so experiments must run again'
    ]
  },

  calculator: {
    intro: 'This estimates what a chaos programme finds and what it costs. The first three inputs describe the programme: how many experiments you run, and how often one finds a problem. The last three describe one experiment: its <b>blast radius</b> (the share of traffic exposed to the fault), the traffic, and the <b>time to abort</b> (how long a failing experiment hurts users before it is stopped). Compare "problems found" with "share of the error budget spent". Try this: move the blast radius from 1% to 100%, then the time to abort from 60 s to 900 s, and watch the cost grow in direct proportion.',
    inputs: [
      { id: 'svc', label: 'Services included in chaos testing', help: 'How many services have experiments. It is used to show how often each one is tested.', min: 1, max: 500, value: 40, log: true },
      { id: 'exp', label: 'Experiments per month (all services)', help: 'How many experiment runs happen each month in total. More runs find more problems and spend more budget.', min: 1, max: 1000, value: 60, log: true },
      { id: 'pf', label: 'Share of experiments that find a problem (estimate)', help: 'How often a hypothesis fails. Each failure is a weakness found, and also the only time users are hurt.', min: 1, max: 60, value: 15, unit: '%' },
      { id: 'br', label: 'Blast radius (share of traffic exposed)', help: 'The share of requests that the fault can hit. Lower is safer.', min: 0.1, max: 100, step: 0.1, value: 1, unit: '%' },
      { id: 'rps', label: 'Traffic of the service', help: 'Requests per second of the service under test. More traffic puts more requests inside the blast radius.', min: 10, max: 100000, value: 2000, log: true, unit: 'req/s' },
      { id: 'det', label: 'Time to notice and abort', help: 'Seconds from the first harm until the fault is removed. Lower is safer. An automatic abort takes seconds; people take minutes.', min: 5, max: 900, value: 60, unit: 's' }
    ],
    outputs: [
      { label: 'Problems found per year', help: 'Experiments per year × the share that fail. Each one is a weakness found before a real outage. Higher is better.', fmt: 'num', f: (v) => Math.round(v.exp * 12 * v.pf / 100) },
      { label: 'Experiments for each service per quarter', help: 'How often an average service is tested. Higher leaves less time for a weakness to creep back in.', f: (v) => (v.exp * 3 / v.svc).toFixed(1) },
      { label: 'Worst case: requests hurt by one failing experiment', help: 'Traffic × blast radius × time to abort. Lower is better.', fmt: 'num', f: (v) => Math.round(v.rps * v.br / 100 * v.det) },
      { label: 'Expected failed requests per month caused by chaos', help: 'Failing experiments per month × the worst case of each. Lower is better.', fmt: 'num', f: (v) => Math.round(v.exp * v.pf / 100 * v.rps * v.br / 100 * v.det) },
      { label: 'Error budget for a month at a 99.9% SLO (requests)', help: 'How many requests may fail in 30 days if 99.9% must succeed. The cost of chaos is compared with this.', fmt: 'num', f: (v) => Math.round(v.rps * 2592000 * 0.001) },
      { label: 'Share of that budget spent by chaos', help: 'Expected failed requests ÷ the monthly budget. Lower is better.', fmt: 'pct', f: (v) => (v.exp * v.pf / 100 * v.br / 100 * v.det) / (2592000 * 0.001) }
    ],
    note: '<b>How the numbers are worked out.</b> A failing experiment (the failure rate is an <em>estimate</em>) is assumed to break <b>every</b> request in its blast radius until the abort fires. Passing experiments cost nothing. That is pessimistic: a real failure usually hurts only part of the slice. The budget line assumes that all experiments target one service with this traffic, a 30-day month and an SLO of 99.9% of requests. <b>What to notice:</b> the two cheapest ways to cut the cost are the <b>blast radius</b> and the <b>time to abort</b>, and both act in direct proportion. Going from a 100% to a 1% radius cuts the cost by 100×. Going from a 15-minute abort by a person to a 60 s automatic one cuts it by 15×.'
  },

  api: [
    { m: 'DOC', p: 'Experiment brief (one per experiment)', d: 'The steady-state metric, the <b>hypothesis</b>, the fault and its target, the blast radius, the <b>abort conditions</b>, the duration, the owner, who is on call, the rollback steps and who must be told. Reviewed before the first run, like a change request.' },
    { m: 'SLO', p: 'Abort conditions = SLO guardrails', d: 'E.g. "stop if the error rate of the experiment group is &gt; 1% for 30 s, or p99 &gt; 300 ms for 60 s, or a top-priority (P1) alert fires". Connected to the tool: a stop condition in the Fault Injection Service (FIS) of Amazon Web Services (AWS), a Litmus probe with <code>stopOnFailure</code>, or a Gremlin halt.' },
    { m: 'YAML', p: 'ChaosEngine / NetworkChaos / FIS template', d: 'The experiment written as code: which targets to select (labels, tags, an <b>opt-in</b> tag), the fault settings, the duration and the stop conditions. Kept in version control and run from the build pipeline or a scheduler.' },
    { m: 'POLICY', p: 'Chaos policy', d: 'Which environments and services may be targeted, the maximum blast radius for each tier, the <b>allowed hours</b> (working hours, not during change freezes or peak events), the approvals needed for zone or region faults, and the error-budget limits.' },
    { m: 'DOC', p: 'Game day plan', d: 'The scenario, the failures to inject and their order, the roles (facilitator, observers, responders), the success criteria, the word that stops the game, and a template for a blameless debrief (a review that looks for causes, not for someone to blame).' },
    { m: 'DOC', p: 'Findings report', d: 'The result for each hypothesis, a timeline, what was surprising, tickets with owners and due dates, and the <b>regression experiment</b> to add once the fix is in.' }
  ],
  dataModel: [
    { name: 'experiment', store: 'Chaos platform database', fields: [['experiment_id', 'uuid', 'pk'], ['service', 'text', 'idx'], ['fault_type', 'enum'], ['target_selector', 'jsonb'], ['blast_radius_pct', 'numeric'], ['hypothesis', 'text'], ['abort_conditions', 'jsonb'], ['schedule', 'text'], ['owner', 'text']], note: 'The definition. Fault types: instance kill, latency, packet loss, partition, CPU/memory stress, dependency error, clock skew, DNS failure, zone/region evacuation.' },
    { name: 'experiment_run', store: 'Chaos platform database', fields: [['run_id', 'uuid', 'pk'], ['experiment_id', 'uuid', 'fk'], ['env', 'enum'], ['started_at', 'timestamptz', 'idx'], ['ended_at', 'timestamptz'], ['outcome', 'enum'], ['abort_reason', 'text'], ['bad_requests', 'bigint'], ['budget_spent_pct', 'numeric']], note: 'Outcome: passed / hypothesis failed / aborted / inconclusive. <code>budget_spent_pct</code> lets the SLO owner see what chaos costs.' },
    { name: 'finding', store: 'Issue tracker', fields: [['finding_id', 'text', 'pk'], ['run_id', 'uuid', 'fk'], ['severity', 'enum'], ['description', 'text'], ['owner_team', 'text', 'idx'], ['due', 'date'], ['status', 'enum'], ['regression_experiment_id', 'uuid', 'fk']], note: 'Closing the loop: a finding is done only when its regression experiment passes.' }
  ],

  architecture: {
    title: 'A production chaos experiment: control vs experiment group with an SLO abort',
    nodes: [
      { id: 'users', label: 'Users', sub: 'real traffic', kind: 'client', wide: [90, 150], tall: [350, 0], tip: 'Real users. Only a small, sticky slice of them is routed into the experiment group.' },
      { id: 'router', label: 'Traffic router', sub: 'sticky 1% + 1%', kind: 'edge', wide: [280, 150], tall: [350, 105], tip: 'Gateway or service mesh that routes equal-sized slices to a control and an experiment cluster (Netflix used Zuul for this in ChAP).' },
      { id: 'control', label: 'Control group', sub: 'no fault', kind: 'service', wide: [480, 40], tall: [70, 210], tip: 'Same code, same config, same traffic share, no fault. The baseline for comparison.' },
      { id: 'exp', label: 'Experiment group', sub: 'fault injected', kind: 'service', wide: [480, 260], tall: [350, 315], tip: 'Same as control, except the fault is injected here (killed node, added latency, failed calls).' },
      { id: 'cache', label: 'Cache cluster', sub: 'dependency', kind: 'cache', wide: [480, 370], tall: [350, 420], tip: 'The dependency the hypothesis is about. The fault can be at the infrastructure (kill a node) or inside the client library, as in the Failure Injection Testing (FIT) platform of Netflix.' },
      { id: 'obs', label: 'Observability', sub: 'SLIs per group', kind: 'store', wide: [680, 150], tall: [210, 315], tip: 'Service level indicators (SLIs), the measurements behind the SLO, split by group: error rate, p99 and business numbers (Netflix: stream starts per second). Without this split you cannot see the effect.' },
      { id: 'guard', label: 'Abort guardrail', sub: 'SLO thresholds', kind: 'policy', wide: [880, 150], tall: [70, 105], tip: 'Evaluates abort conditions every few seconds. On breach it stops the experiment and removes the fault: an FIS stop condition, a Litmus probe or a Gremlin halt.' },
      { id: 'hyp', label: 'Hypothesis', sub: 'p99 < 300 ms', kind: 'policy', wide: [680, 40], tall: [210, 0], tip: 'Written before the run: the steady-state metric, the expected result and the abort thresholds.' },
      { id: 'team', label: 'Service owners', sub: 'opt-in · on call', kind: 'team', wide: [880, 40], tall: [70, 0], tip: 'The team that owns the service opts in, picks a time and watches. Chaos is done with them, not to them.' },
      { id: 'orch', label: 'Fault injector', sub: 'FIS · Litmus · Gremlin', kind: 'compute', wide: [680, 260], tall: [210, 210], tip: 'Executes the fault: terminates instances, adds network latency (with the Linux tools tc and netem), drops packets, stresses CPU, fails library calls.' },
      { id: 'backlog', label: 'Findings backlog', sub: 'fix → rerun', kind: 'queue', wide: [880, 260], tall: [210, 105], tip: 'Every failed hypothesis becomes a ticket with an owner and a regression experiment.' }
    ],
    edges: [
      { from: 'users', to: 'router' },
      { from: 'router', to: 'control' },
      { from: 'router', to: 'exp' },
      { from: 'exp', to: 'cache' },
      { from: 'control', to: 'obs' },
      { from: 'exp', to: 'obs' },
      { from: 'obs', to: 'guard', bend: 0.15 },
      { from: 'hyp', to: 'guard' },
      { from: 'team', to: 'hyp' },
      { from: 'guard', to: 'orch', label: 'abort' },
      { from: 'orch', to: 'exp', label: 'inject' },
      { from: 'guard', to: 'backlog', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'pass', title: 'Experiment passes: the system copes as claimed', tone: 'ok',
      steps: [
        { text: 'The cart team agrees to the experiment and writes the hypothesis first: <b>"p99 &lt; 300 ms and errors &lt; 1% when one cache node dies"</b>. The abort thresholds are the same numbers.', status: 'correct', flow: ['team>hyp', 'hyp>guard'], badges: { hyp: 'written first' } },
        { text: 'The router sends <b>1% of users</b> to the control group and another 1% to the experiment group. The split is sticky: a user stays in the same group. Everyone else is untouched.', status: 'correct', flow: ['users>router', ['router>control', 'router>exp']], badges: { router: '1% + 1%' } },
        { text: 'The injector <b>kills one cache node</b> that only the experiment group uses.', flow: ['orch>exp', 'exp>cache'], warn: ['cache'], badges: { cache: ['1 node down', 'warn'] } },
        { text: 'Requests for the keys of that node time out after 50 ms and <b>fall back</b> to the database. Both groups report almost the same numbers: the p99 of the experiment group is only 12 ms higher.', status: 'correct', flow: [['control>obs', 'exp>obs']], ok: ['exp'], badges: { obs: 'Δ p99 +12 ms' } },
        { text: 'After 10 minutes the guardrail has never fired. Outcome: <b>the hypothesis held</b>. Confidence goes up, and the experiment is scheduled to run every week.', status: 'correct', nodes: ['guard', 'hyp'], ok: ['guard', 'hyp', 'exp'], badges: { guard: ['passed', 'ok'] }, tone: 'ok' },
        { text: '<b>A pass is evidence, not proof for ever.</b> The right next steps are to widen the blast radius and to keep the experiment on a schedule, because systems change. <b>Wrong:</b> running it once and calling the service resilient.', status: 'choose', nodes: ['hyp', 'router'], badges: { router: ['next: 5%', 'info'] } }
      ]
    },
    {
      id: 'abort', title: 'Experiment fails: the automatic abort limits the damage', tone: 'err',
      steps: [
        { text: 'The same experiment on another service, whose cache client has <b>no timeout</b>. Requests for the killed node hang.', status: 'problem', flow: ['orch>exp', 'exp>cache'], err: ['cache'], badges: { cache: ['hangs', 'err'] } },
        { text: 'In the experiment group p99 jumps to 2 s and errors to 15%. The control group stays flat. The <b>difference</b> between the groups is the signal: the fault caused it, not something else.', status: 'problem', flow: [['control>obs', 'exp>obs']], err: ['exp'], ok: ['control'], badges: { exp: ['p99 2 s', 'err'], control: ['p99 90 ms', 'ok'] } },
        { text: 'The guardrail sees errors &gt; 1% for 10 s and <b>aborts</b>: the injector restores the node, and the router stops sending users to the experiment group.', status: 'fix', flow: ['obs>guard', 'guard>orch'], err: ['guard'], badges: { guard: ['aborted', 'err'] }, tone: 'err' },
        { text: 'The cost: about 1% of users for about 15 s. A real node loss would have hit <b>100%</b> of users until someone woke up. A finding is filed with the cart team.', status: 'tradeoff', flow: ['guard>backlog'], warn: ['backlog'], badges: { backlog: ['+1 finding', 'warn'] } },
        { text: 'The fix (a client timeout plus the fallback) ships. The <b>same experiment</b> is run again and passes. It then runs in the build pipeline as a regression check, so the bug cannot return unnoticed.', status: 'fix', nodes: ['exp', 'backlog'], ok: ['exp', 'backlog'], badges: { backlog: ['closed', 'ok'] }, tone: 'ok' },
        { text: '<b>A failed hypothesis is the useful result:</b> a weakness found for the price of 1% of users for a few seconds. That price is only this low because of the automatic abort. <b>Never run in production with people watching dashboards as the only way to stop.</b>', status: 'choose', nodes: ['guard', 'orch'], badges: { guard: ['always automatic', 'info'] } }
      ]
    },
    {
      id: 'grow', title: 'Growing the blast radius: what small runs cannot show', tone: 'warn',
      steps: [
        { text: 'The experiment passed at 1%. The next step is <b>5%</b>, then <b>25%</b>, then a whole availability zone (one data centre of a region). Each step needs a clean pass at the one before.', status: 'correct', nodes: ['router'], badges: { router: '1% → 5% → 25%' } },
        { text: 'At 25% the fallback sends <b>far more reads to the database</b> than it has ever seen. Latency rises in <b>both</b> groups, because they share the database.', status: 'problem', flow: ['router>exp', 'exp>cache'], warn: ['exp', 'control'], badges: { control: ['p99 ↑', 'warn'] } },
        { text: 'This is a <b>finding about scale</b>: the fallback works when one node is lost, but not when many are. Small experiments could never show it.', status: 'problem', nodes: ['obs'], warn: ['obs'], badges: { obs: ['shared database hot', 'warn'] } },
        { text: 'The guardrail stops the run at the SLO line. The fix is more capacity (read replicas, which are extra copies of the database that serve reads, or a fallback that serves a slightly old cached value) before trying the loss of a zone.', status: 'fix', flow: ['obs>guard', 'guard>orch', 'guard>backlog'], warn: ['guard'], badges: { guard: ['stopped at 25%', 'warn'] }, tone: 'warn' },
        { text: '<b>Grow in steps, and only after a clean pass at the smaller size.</b> Small runs are safe but cannot show limits that only appear at scale. Large runs can, and they cost more. <b>Wrong:</b> jumping from 1% straight to a whole zone.', status: 'choose', nodes: ['router', 'guard'], badges: { router: ['step by step', 'info'] } }
      ]
    },
    {
      id: 'gameday', title: 'Game day: practising the people part', tone: 'info',
      steps: [
        { text: 'A scheduled <b>game day</b>: the facilitator plans the failure of a zone for the payments systems. The owners, the on-call engineers and support are in one room or on one call.', nodes: ['team', 'hyp'], badges: { team: 'facilitator + on-call' } },
        { text: 'The injector blocks traffic to one zone. The responders must <b>detect</b> it from their dashboards and alerts, not from the facilitator.', status: 'correct', flow: ['orch>exp', 'exp>cache'], warn: ['exp', 'cache'], badges: { exp: ['zone lost', 'warn'] } },
        { text: 'The findings are often about <b>people</b>: an alert sent to an old on-call list, a runbook (written procedure) that names a deleted dashboard, a failover that needs an administrator who is on leave.', status: 'problem', flow: ['exp>obs', 'obs>guard'], warn: ['obs'], badges: { obs: ['alert late', 'warn'] } },
        { text: 'A blameless debrief (a review that looks for causes, not for someone to blame) turns each surprise into a ticket. An automated version of the scenario is added, so that next time it runs <b>without</b> a room full of people.', status: 'fix', flow: ['guard>backlog'], ok: ['backlog'], badges: { backlog: ['6 findings', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a game day</b> for large failures such as losing a zone, and to test people, alerts and runbooks. <b>Choose automated experiments</b> for everything that should be checked every week. A game day costs several teams a day, so use it where people have to take part.', status: 'choose', nodes: ['team', 'orch'], badges: { team: ['people in the loop', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Chaos testing is a ladder. Start on the lowest step that can disprove your hypothesis, and climb only after a clean pass.', status: 'choose', nodes: ['hyp'], badges: { hyp: ['hypothesis first', 'info'] } },
        { text: '<b>Tests with a faked failure, and staging:</b> choose these first for every new experiment, and as a check on every release. There is no customer risk. They cannot prove how production behaves.', status: 'correct', nodes: ['orch', 'exp'], ok: ['orch'], badges: { exp: ['staging first', 'info'] }, tone: 'ok' },
        { text: '<b>A small slice of production with a control group and an automatic abort:</b> choose this as the main practice. Real traffic, 1–5% of users, stopped within seconds.', status: 'correct', nodes: ['router', 'control', 'exp', 'guard'], ok: ['guard', 'control'], badges: { router: ['1–5%', 'ok'], guard: ['automatic abort', 'ok'] }, tone: 'ok' },
        { text: '<b>A wider radius, or the loss of a zone:</b> choose it only after the smaller runs pass, and run it as an announced game day with spare capacity ready.', status: 'tradeoff', nodes: ['team', 'exp'], warn: ['exp'], badges: { team: ['game day', 'info'] } },
        { text: '<b>Which fault:</b> killing a server is the easy test, and most mature systems pass it. A slow dependency and partial errors find more bugs, because nothing throws an error and only timeouts protect you.', status: 'correct', nodes: ['orch', 'cache'], ok: ['orch'] },
        { text: '<b>Never:</b> an experiment without a written hypothesis; production without an automatic abort; chaos when you cannot see steady state or the error budget is already spent; findings that nobody owns.', status: 'wrong', nodes: ['guard', 'backlog'], err: ['guard'], badges: { guard: ['no abort = no run', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are planning one experiment on a checkout service that handles 2,000 requests per second and has a 99.9% SLO. That SLO allows about 5.2 million failed requests a month: the error budget. Pick where to run the experiment, what to break, how many users to expose and how it stops. Then read the meters and the verdict below them. A green bar is good and a red bar is bad. The numbers are an <em>illustrative model</em>; the directions are what matter.',
    meterHelp: {
      'Learning value': 'How much the experiment can teach you about real production behaviour. Higher is better.',
      'Customer risk': 'How likely and how badly real users are hurt if the hypothesis fails. Lower is better.',
      'Confidence in result': 'How far a pass can be trusted to hold in real production. Higher is better.',
      'Effort to run safely': 'How much planning, people and tooling the run needs. Lower is better.',
      'Error budget used': 'Share of the monthly allowance of failed requests that this run is expected to spend. Lower is better.',
      'Time to stop harm': 'How long users are hurt before the fault is removed, if the experiment goes wrong. Lower is better.'
    },
    controls: [
      { id: 'env', label: 'Where to run it', hint: 'The closer to real production, the more you learn and the more you risk.', type: 'seg', value: 'canary', options: [
        { v: 'staging', l: 'Staging (test environment)', hint: 'A test copy of production with synthetic traffic. No customer risk. Its traffic and configuration differ, so a pass proves less.' }, { v: 'canary', l: 'Small slice of production', hint: 'Real users, limited here to at most 10% of traffic (a canary slice). A lot of learning for a small risk.' }, { v: 'broad', l: 'Broad production', hint: 'Real users, with no limit on the share exposed. The most realistic and the most dangerous.' }] },
      { id: 'fault', label: 'What to break (fault type)', hint: 'The failure you inject. Pick failures that really happen.', type: 'seg', value: 'kill', options: [
        { v: 'kill', l: 'Kill a server or node', hint: 'Stop one machine. Cheap and well understood; most mature systems pass it.' }, { v: 'latency', l: 'Slow dependency', hint: 'A dependency answers late. Nothing throws an error, so it finds missing timeouts quickly.' }, { v: 'dep', l: 'Dependency returns errors', hint: 'Some calls to a dependency fail. It tests retries and fallbacks.' }, { v: 'region', l: 'Lose a zone or region', hint: 'A whole data centre or area disappears. The most valuable and the most expensive test; it needs spare capacity.' }] },
      { id: 'br', label: 'Blast radius (share of users exposed)', hint: 'How many users can be hit if the hypothesis fails. Start small and grow in steps.', type: 'range', min: 1, max: 100, step: 1, value: 5, unit: '%', kind: 'pct', fmt: (v) => v + '%' },
      { id: 'abort', label: 'How the experiment is stopped', hint: 'What removes the fault when users start to be hurt.', type: 'seg', value: 'slo', options: [
        { v: 'none', l: 'People watching', hint: 'Someone watches dashboards and stops it by hand. Expect about 10 minutes of harm before that happens.' }, { v: 'slo', l: 'Automatic abort on the SLO', hint: 'A rule removes the fault about 30 seconds after the SLO is breached. It has to be built and tested first.' }] }
    ],
    evaluate(s) {
      const realism = { staging: 0.35, canary: 0.85, broad: 1 }[s.env];
      const faultLearn = { kill: 0.55, latency: 0.85, dep: 0.75, region: 0.95 }[s.fault];
      const faultSev = { kill: 0.3, latency: 0.6, dep: 0.7, region: 1 }[s.fault];
      const br = s.env === 'canary' ? Math.min(s.br, 10) : s.br;      // canary slice caps the radius
      const abortS = s.abort === 'slo' ? 30 : 600;                   // seconds of harm before stopping
      const prod = s.env !== 'staging';
      const learn = Math.min(1, realism * (0.4 + 0.6 * faultLearn) * (0.75 + 0.25 * Math.min(1, br / 25)));
      const harm = prod ? 2000 * (br / 100) * abortS * faultSev * 0.3 : 0;   // expected bad requests (30% chance the hypothesis fails)
      const budget = harm / 5184000;
      const risk = prod ? Math.min(1, (br / 100) * faultSev * (s.abort === 'slo' ? 0.5 : 2)) : 0.02;
      const confidence = Math.min(1, realism * (s.fault === 'region' ? 0.95 : 0.8) * (br >= 5 ? 1 : 0.8));
      const effort = 0.3 + (s.fault === 'region' ? 0.35 : 0) + (s.abort === 'slo' ? 0.15 : 0) + (s.env === 'broad' ? 0.1 : 0);
      const metrics = [
        { k: 'Learning value', v: learn >= 0.7 ? 'high' : learn >= 0.4 ? 'medium' : 'low', s: learn, hint: s.env === 'staging' ? 'staging differs from production' : '' },
        { k: 'Customer risk', v: !prod ? 'none' : risk < 0.05 ? 'low' : risk < 0.25 ? 'moderate' : 'high', s: 1 - risk, hint: prod ? Math.round(br) + '% of users exposed' : '' },
        { k: 'Confidence in result', v: Math.round(confidence * 100) + '%', s: confidence },
        { k: 'Effort to run safely', v: effort > 0.75 ? 'game-day scale' : effort > 0.5 ? 'planned' : 'routine', s: 1 - Math.min(1, effort) },
        { k: 'Error budget used', v: prod ? (budget * 100 < 0.1 ? '< 0.1%' : (budget * 100).toFixed(1) + '%') : '0%', s: budget < 0.01 ? 0.95 : budget < 0.1 ? 0.6 : budget < 0.3 ? 0.3 : 0.05, hint: '≈ ' + SD.fmt.num(Math.round(harm)) + ' failed requests' },
        { k: 'Time to stop harm', v: !prod ? 'n/a' : s.abort === 'slo' ? '≈ 30 s (automatic)' : '≈ 10 min (humans)', s: !prod ? 0.9 : s.abort === 'slo' ? 0.9 : 0.25 }
      ];
      const notes = [];
      if (s.env === 'staging') notes.push('Staging is the right <b>first</b> step, but its traffic, data volume and configuration differ from production. That is why the principles of chaos engineering say to run on real traffic.');
      if (s.env === 'canary' && s.br > 10) notes.push('A small slice is capped at 10% here. To go wider you are running <b>broad</b> production chaos.');
      if (s.env === 'broad' && s.abort === 'none') notes.push('Broad production with no automatic stop is how chaos engineering gets <b>banned</b> at a company. Always connect the abort conditions to the SLO.');
      if (s.fault === 'region') notes.push('Losing a zone or region is the most valuable and the most expensive test: it needs spare capacity and a rehearsed move of traffic to another region (Chaos Kong at Netflix). Run it as a <b>game day</b> first.');
      if (s.fault === 'kill') notes.push('Killing servers is cheap and has been well understood since Chaos Monkey; most mature systems pass it. <b>Latency</b> and partial failure of a dependency find more bugs.');
      if (s.fault === 'latency') notes.push('Latency is nastier than a crash: nothing throws an error, so timeouts and circuit breakers (switches that stop calling a failing dependency) are the only defence. It finds missing timeouts quickly.');
      if (budget > 0.2) notes.push('This plan could use <b>' + Math.round(budget * 100) + '%</b> of the monthly error budget. Shrink the radius or automate the abort.');
      let verdict;
      if (s.env === 'broad' && s.abort === 'none') verdict = '❌ <b>Bad for any real service: reckless.</b> Real users, a wide radius and no automatic stop. One wrong hypothesis becomes an incident. <b>To fix it:</b> switch on the automatic abort and start with a small slice.';
      else if (prod && s.abort === 'none') verdict = '⚠ <b>Risky for a service with real users.</b> It runs in production but is stopped only by people watching dashboards, which takes minutes. <b>To fix it:</b> choose the automatic abort before you widen the radius.';
      else if (s.env === 'staging') verdict = '👍 <b>Good for a first run and for a check on every release.</b> No customer risk. <b>Not enough to prove how production behaves:</b> once it passes, move to a small slice of production.';
      else if (s.env === 'broad' && s.br > 25) verdict = '⚠ <b>A big step: acceptable only after the same experiment passed at smaller sizes.</b> <b>To make it safer:</b> lower the radius to 25% or less, or run it as an announced game day.';
      else if (s.fault === 'region') verdict = '👍 <b>Good for proving zone or region failover: high value, high effort.</b> <b>To run it safely:</b> make it a planned game day, with capacity reserved and every owner present.';
      else verdict = '✅ <b>Good for routine experiments on a production service.</b> Real traffic, a small slice, a realistic fault and an automatic abort on the SLO: the most learning for the least risk.';
      return {
        metrics, verdict, notes,
        labels: {
          router: { label: s.env === 'staging' ? 'Load generator' : 'Traffic router', sub: s.env === 'staging' ? 'synthetic traffic' : 'sticky ' + br + '% + ' + br + '%' },
          orch: { label: 'Fault injector', sub: { kill: 'kill 1 node', latency: '+400 ms latency', dep: '50% call errors', region: 'evacuate zone' }[s.fault] },
          guard: s.abort === 'slo' ? { label: 'Abort guardrail', sub: 'SLO auto-stop' } : { label: 'Humans watching', sub: 'manual stop' }
        },
        warn: s.abort === 'none' ? ['guard'] : [],
        err: s.env === 'broad' && s.abort === 'none' ? ['exp', 'users'] : [],
        ok: s.abort === 'slo' ? ['guard'] : [],
        badges: { exp: [prod ? br + '% of users' : 'staging', prod && br > 25 ? 'warn' : 'info'], guard: [s.abort === 'slo' ? '≈ 30 s' : '≈ 10 min', s.abort === 'slo' ? 'ok' : 'warn'] },
        flow: ['users>router', 'router>exp', 'orch>exp', 'exp>cache', 'exp>obs', 'obs>guard']
      };
    }
  },

  widget: {
    title: 'Experiment runner: hypothesis, fault, blast radius, auto-abort',
    caption: 'A live experiment on a cache with 6 nodes. The hypothesis is: <b>"p99 &lt; 300 ms and errors &lt; 1% in the experiment group when one cache node fails"</b>. The chart shows the p99 latency and the error rate of two groups: the control group (grey, no fault) and the experiment group (blue, gets the fault during the shaded time). The dashed red lines are the limits of the hypothesis. Each tick simulates real requests; those that land on the faulty node behave as the fault says. Try this order: pick a fault and a blast radius and press <b>Run experiment</b> with the fix off. The blue line crosses a limit, so the hypothesis fails, and after 3 s of breach the <b>SLO auto-abort</b> removes the fault. That is the system being wrong and the safety net being right. Then switch on <b>Fix: timeout + fallback</b> and run again: the hypothesis holds. Last, switch the automatic abort off, or raise the blast radius, and compare "bad requests": that is what the abort and the small radius save you.'
  },

  realWorld: {
    intro: 'Chaos engineering grew from Amazon\'s GameDay and Netflix\'s move to AWS, was written down as principles by Netflix in 2015–2016, and became managed cloud services by 2021–2023. Every card links to its source.',
    timeline: [
      { when: 'early 2000s', who: 'Amazon · Jesse Robbins', title: 'GameDay', text: 'Robbins, with a firefighter\'s background, created GameDay at Amazon to increase resilience by <b>purposely injecting major failures</b> into critical systems semi-regularly, to discover flaws and subtle dependencies. Described in a 2012 ACM Queue roundtable with Kripa Krishnan (Google DiRT) and John Allspaw.', src: 0 },
      { when: 'Jul 2011', who: 'Netflix', title: 'The Netflix Simian Army', text: 'Netflix described <b>Chaos Monkey</b>, which randomly terminates production instances during business hours so engineers build services that tolerate it, and its siblings: Latency Monkey, Conformity Monkey, Janitor Monkey and <b>Chaos Gorilla</b> (a whole availability zone).', src: 1 },
      { when: '2012', who: 'Netflix', title: 'Chaos Monkey open-sourced', text: 'Netflix announced it would open-source Chaos Monkey as part of its Netflix OSS tools; the Simian Army code followed on GitHub. A rewritten Chaos Monkey 2.0 integrated with Spinnaker came later.', src: 2 },
      { when: '2015–2016', who: 'Netflix · Basiri et al.', title: 'Principles and the IEEE Software paper', text: 'Netflix published <b>principlesofchaos.org</b> and the paper "Chaos Engineering" (IEEE Software, May/June 2016), defining it as <i>experimenting on a distributed system to build confidence in its capability to withstand turbulent conditions in production</i>, and using a customer metric, stream starts per second, as steady state. It also describes <b>Chaos Kong</b>, which evacuates a whole AWS region.', src: 3 },
      { when: '2016', who: 'Netflix', title: 'ChAP: automated experiments', text: 'The Chaos Automation Platform runs experiments in production with <b>control and experiment clusters</b> and uses <b>FIT</b> (failure injection testing) to fail or delay calls between services. The paper describes diverting <b>0.3% of traffic</b> to test resilience to failures of non-critical services.', src: 4 },
      { when: '2017', who: 'Gremlin', title: 'Chaos as a commercial service', text: 'Gremlin, founded in 2016 by former Amazon and Netflix engineers Kolton Andrus and Matthew Fornaciari, launched a "failure as a service" product with host, network and application attacks and a halt button.', src: 5 },
      { when: '2020 · 2022', who: 'CNCF', title: 'LitmusChaos and Chaos Mesh incubate', text: 'Both Kubernetes-native chaos frameworks entered the CNCF Sandbox in 2020 and moved to <b>Incubating</b> in early 2022 (Litmus in January, Chaos Mesh in February). Experiments are custom resources: ChaosEngine, PodChaos, NetworkChaos.', src: 6 },
      { when: '2021', who: 'AWS', title: 'Fault Injection Service (FIS)', text: 'AWS\'s managed service runs experiment templates (actions such as stopping EC2 instances, CPU stress, network disruption) with <b>stop conditions</b> wired to CloudWatch alarms; an experiment stopped by an alarm cannot be resumed.', src: 7 },
      { when: 'Nov 2023', who: 'Microsoft', title: 'Azure Chaos Studio GA', text: 'After about two years in preview, Azure Chaos Studio became generally available, with service-direct and agent-based faults, experiment templates and load-testing faults. Microsoft describes using it to test Azure\'s own services.', src: 8 }
    ],
    lessons: [
      'The method matters more than the tool: <b>hypothesis, small blast radius, automatic abort</b>, then widen.',
      'Measure <b>customer-facing</b> steady state (Netflix: stream starts per second), and compare against a control group.',
      'Instance kills are the start, not the end: <b>latency, partial failures and region loss</b> find the expensive bugs.',
      'Game days test the <b>people</b> and runbooks; automated experiments keep the fixes from regressing.'
    ],
    sources: [
      { title: 'Resilience Engineering: Learning to Embrace Failure', url: 'https://cacmb4.acm.org/magazines/2012/11/156581-resilience-engineering/fulltext', pub: 'ACM Queue 2012, reprinted in CACM Nov 2012 (Robbins, Krishnan, Allspaw, Limoncelli)' },
      { title: 'The Netflix Simian Army', url: 'https://techblog.netflix.com/2011/07/netflix-simian-army.html', pub: 'Netflix Tech Blog, July 2011' },
      { title: 'Netflix to Open Source Chaos Monkey and More', url: 'https://siliconangle.com/blog/2012/04/13/netflix-to-open-source-chaos-monkey-and-more/', pub: 'SiliconANGLE, April 2012' },
      { title: 'Chaos Engineering (Basiri et al.)', url: 'https://arxiv.org/abs/1702.05843', pub: 'IEEE Software 33(3), 2016; arXiv 1702.05843' },
      { title: 'A Platform for Automating Chaos Experiments', url: 'https://arxiv.org/abs/1702.05849', pub: 'Basiri et al., ISSRE Workshops 2016' },
      { title: 'Gremlin Brings Chaos Engineering to Every Cloud Organization', url: 'https://www.businesswire.com/news/home/20171212005851/en/Gremlin-Brings-Chaos-Engineering-Cloud-Organization--', pub: 'Business Wire, December 2017' },
      { title: 'Chaos Mesh moves to the CNCF Incubator', url: 'https://cncf.io/blog/2022/02/16/chaos-mesh-moves-to-the-cncf-incubator', pub: 'CNCF blog, February 2022' },
      { title: 'Stop conditions for AWS FIS', url: 'https://docs.aws.amazon.com/fis/latest/userguide/stop-conditions.html', pub: 'AWS FIS User Guide' },
      { title: 'Azure Chaos Studio is now generally available', url: 'https://azure.microsoft.com/updates/azure-chaos-studio-is-now-generally-available/', pub: 'Azure Updates, November 2023' },
      { title: 'Principles of Chaos Engineering', url: 'https://principlesofchaos.org/', pub: 'principlesofchaos.org (last updated March 2019)' },
      { title: 'LitmusChaos becomes a CNCF incubator project', url: 'https://thenewstack.io/litmuschaos-becomes-a-cncf-incubator-project/', pub: 'The New Stack, January 2022' },
      { title: 'Automating chaos experiments in production', url: 'https://arxiv.org/abs/1905.04648', pub: 'Basiri et al., ICSE-SEIP 2019' }
    ]
  },

  tradeoffs: {
    headers: ['Approach', 'Realism', 'Customer risk', 'Effort', 'Best for'],
    rows: [
      ['<b>Unit / integration tests with a faked failure</b> (Toxiproxy, mocks)', 'Low: one component, fake traffic', 'None', 'Low; runs in continuous integration (CI), the automated build', 'Proving that the code path for a timeout or a fallback exists and works'],
      ['<b>Staging chaos</b> (Litmus or Chaos Mesh in a test cluster)', 'Medium: real infrastructure, synthetic load', 'None', 'Low–medium', 'The first run of every experiment; a regression check on every release'],
      ['<b>Small production slice</b> (a canary) with a control group and automatic abort', 'High: real traffic and configuration', 'Low (1–5% of users for seconds)', 'Medium: routing, and metrics for each group', 'The core practice; continuous automated experiments, in the style of the Chaos Automation Platform (ChAP) of Netflix'],
      ['<b>Game day</b> (planned, with people taking part)', 'High; includes people and runbooks (written procedures)', 'Medium, announced', 'High: a day of several teams', 'Zone or region failover, incident response, new systems before launch'],
      ['<b>Random always-on chaos</b> (in the style of Chaos Monkey)', 'High', 'Low for fleets of stateless servers (servers that keep no data of their own)', 'Low once in place', 'Keeping "any server can die" true for ever: teams must design for it because it happens every day']
    ]
  },

  failures: [
    { f: '<b>No hypothesis</b>: "let\'s break stuff and see"', detect: 'Experiments have no written expected outcome and no abort thresholds. The results are stories, not measurements.', fix: 'Use a template for every experiment: steady state, hypothesis, abort conditions, owner. No template, no run.' },
    { f: '<b>An abort that does not stop the fault</b>', detect: 'The fault (a network rule, a stopped server, a process that generates load) is still there after the abort. Nobody tested the rollback.', fix: 'Test the abort itself in staging. Prefer faults that end by themselves after a set time. Keep a manual kill switch.' },
    { f: '<b>Blast radius bigger than planned</b>', detect: 'The metrics of the control group move too: shared dependencies (the database, a cache, a quota) spread the fault.', fix: 'Pick targets by an opt-in tag, cap the count or percentage in the tool, and include shared dependencies in the abort conditions.' },
    { f: '<b>Findings never fixed</b>', detect: 'The same experiment fails week after week. The backlog of findings grows.', fix: 'Give findings owners and deadlines, tracked like the actions from an incident review. Pause new experiments on a service with old unfixed findings.' },
    { f: '<b>Chaos fatigue and loss of trust</b>', detect: 'Teams opt out, or an experiment caused an incident and chaos testing was banned.', fix: 'Make experiments opt-in, run them in working hours, and announce them. Start small, and publish the wins (bugs found before customers found them).' },
    { f: '<b>Testing only easy faults</b>', detect: 'Every experiment kills a server, and everything passes.', fix: 'Choose faults from your real incident history: latency, partial errors, failures of name lookup (DNS), clocks that disagree, quotas used up, loss of a zone.' },
    { f: '<b>Blind experiments</b>', detect: 'Metrics are not split by group, or dashboards are minutes behind.', fix: 'Require service level indicators (SLIs) for each group, updated within 10 s, before any experiment runs. That is the first level of maturity.' }
  ],

  interview: [
    { q: 'What is chaos engineering, and how is it different from testing?', a: 'Netflix\'s definition: <b>"the discipline of experimenting on a system in order to build confidence in the system\'s capability to withstand turbulent conditions in production"</b>. A test <i>asserts</i> a known property of a component in a controlled environment; an experiment <i>explores</i> the emergent behaviour of the whole system (config, traffic, dependencies, people) and can produce new knowledge. They are complementary: chaos findings often turn into tests.', lvl: 'core' },
    { q: 'Walk me through the principles of chaos engineering.', a: '<ul><li><b>Build a hypothesis around steady-state behaviour</b>: a measurable customer output (throughput, error rate, latency percentiles).</li><li><b>Vary real-world events</b>, weighted by likelihood: crashes, latency, malformed responses, traffic spikes.</li><li><b>Run experiments in production</b>, because behaviour depends on real traffic.</li><li><b>Automate experiments to run continuously.</b></li><li><b>Minimise blast radius.</b></li></ul>The method: define steady state, hypothesise it continues in control and experiment groups, inject, try to disprove by finding a difference.', fu: 'Which of these do teams most often skip? (The hypothesis, and the control group.)', lvl: 'core' },
    { q: 'A common misreading is "chaos engineering means randomly killing servers in production". What is wrong with that?', a: 'Random instance termination (Chaos Monkey) is <b>one</b> fault type and one tool. The discipline is about <b>controlled experiments</b>: written hypothesis, chosen fault, minimal blast radius, automated abort, and learning. Many experiments start in staging. "Running in production" is the advanced end of a maturity path, not the entry ticket, and never without a stop condition.', lvl: 'core' },
    { q: 'How do you choose abort conditions?', a: 'Tie them to the <b>service level objective (SLO)</b> of the service, measured on the <b>experiment group</b>: for example error rate &gt; 1% for 30 s, or 99th percentile latency (p99) &gt; 300 ms for 60 s, plus any top-priority (P1) alert, plus a drop in a business key performance indicator (KPI) such as orders per minute. Thresholds sit <b>at or slightly inside</b> the SLO so you stop before customers broadly notice. Detection must be fast (short evaluation windows) and the abort must remove the fault automatically: the Fault Injection Service (FIS) of AWS uses CloudWatch alarms as stop conditions; Litmus uses probes with <code>stopOnFailure</code>.', lvl: 'core' },
    { q: 'How does chaos engineering relate to error budgets?', a: 'An experiment that fails <b>spends</b> error budget, deliberately and in small, bounded amounts, to avoid spending far more on an unplanned outage. The cost is roughly <b>traffic × blast radius × time to abort</b>. Practical rules: allocate a slice (say 10–20%, a <em>rule of thumb</em>) of the budget to chaos; when the budget is exhausted, pause production experiments (the error-budget policy freezes risky work). A healthy budget is permission to experiment.', lvl: 'deep' },
    { q: 'What do you need before your first production experiment?', a: '<ul><li><b>Observability</b>: service level indicators (SLIs) that can be split by group, updated within seconds.</li><li><b>Service level objectives (SLOs)</b> and an agreed error budget.</li><li><b>Basic resilience</b> already in place (timeouts, redundancy): otherwise you know the answer.</li><li>A way to <b>scope</b>: opt-in tags, traffic routing or host selection.</li><li>An <b>automatic abort</b> and a tested rollback.</li><li>On-call and owners aware; business hours; no change freeze or peak event.</li></ul>And a successful run of the same experiment in staging.', lvl: 'core' },
    { q: 'Describe a chaos maturity model.', a: 'A useful ladder (adapted from Netflix\'s sophistication/adoption model): <b>1</b> ad-hoc game days in staging, manual, results in docs; <b>2</b> scripted experiments in staging, run in continuous integration (CI) for each release; <b>3</b> production experiments on small slices with control groups and automatic aborts; <b>4</b> continuous automated experiments across many services, findings tracked to fixes; <b>5</b> experiments selected automatically (by risk and past incidents), region-level exercises routine. Adoption (how many teams) is the second axis: a sophisticated platform used by one team is still immature.', lvl: 'deep' },
    { q: 'Design: how would you test that your service survives the loss of an availability zone?', a: 'Start with a hypothesis ("checkout success rate ≥ 99.5% and p99 &lt; 500 ms during loss of zone A"). Prerequisites: enough capacity in the other zones to absorb the lost one (N+1), zone-aware load balancing, data replicated across zones. Step 1: a zone loss in staging, using a network blackhole from the AWS Fault Injection Service (FIS) or Chaos Mesh. Step 2: production, one service, during business hours, as a <b>game day</b>, with an abort on the service level objective (SLO) and a pre-agreed manual "stop" word. Watch: health checks, load balancer draining time, connection pool reconnection, leader elections, DNS time to live (TTL) values. Step 3: automate it quarterly. Netflix\'s <b>Chaos Kong</b> does the same for whole regions by evacuating traffic.', lvl: 'deep' },
    { q: 'Which fault types do you inject, and which find the most bugs?', a: 'Instance/pod kill, CPU/memory/disk stress, <b>latency</b>, packet loss, network partition/blackhole, dependency errors (5xx, exceptions), DNS failure, clock skew, certificate expiry, quota/limit exhaustion, zone/region loss. Kills are cheap and most stateless systems pass them. <b>Latency and partial failure</b> find more bugs: nothing throws, so missing timeouts, unbounded queues and retry storms show up. Weight the list by your own incident history.', lvl: 'core' },
    { q: 'How do you get a sceptical organisation to allow chaos experiments?', a: 'Start where risk is zero: a <b>game day in staging</b> that reproduces a recent incident, and show the findings. Make it <b>opt-in</b>, scheduled, in business hours, with small blast radius and an automatic abort, and publish the abort logic. Report in money and incidents: "found 6 issues, 2 would have been top-priority (P1) incidents". Frame it as cheaper than the next outage and as error budget spent on purpose. Never surprise a team: chaos is done <b>with</b> owners, not to them.', lvl: 'core' },
    { q: 'Tell me about a time a chaos experiment or game day found something important.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation:</b> Our checkout claimed to survive a Redis node loss; a similar incident at a partner had cost them hours. <b>Task:</b> As the platform architect I had to prove it without risking revenue. <b>Action:</b> I wrote a hypothesis (99th percentile latency (p99) &lt; 300 ms, errors &lt; 1%), ran it in staging (passed, but staging had one shard), then in production for 1% of users with a stop condition in the AWS Fault Injection Service (FIS) on the p99 alarm. It aborted after 14 s: the Lettuce client had a 60 s command timeout and no fallback on that path. <b>Result:</b> We set a 100 ms timeout with a database fallback, reran at 1%, 5% and 25% (the 25% run exposed the read load on the database, fixed with a replica), and added the experiment to our weekly schedule. The next real node failure, four months later, caused no customer impact.', lvl: 'deep' },
    { q: 'How would you close the loop so chaos actually improves reliability?', a: 'Every run produces an outcome record. Failed hypotheses become <b>findings</b> with owners, severity and due dates, tracked like postmortem actions. A finding is closed only when the <b>regression experiment</b> passes, and that experiment then runs continuously. Report trends: findings opened/closed, mean time to fix, error budget spent on chaos vs on incidents. In an interview, say: "I would decide the environment and radius from maturity and the error budget, start small with an abort on the service level objective (SLO), and judge success by fixed findings, not by experiments run."', lvl: 'deep' }
  ],

  code: [
    {
      title: 'LitmusChaos: delete 25% of cart pods, stop if the SLO probe fails',
      lang: 'yaml',
      code: `apiVersion: litmuschaos.io/v1alpha1
kind: ChaosEngine
metadata:
  name: cart-pod-delete
  namespace: shop
spec:
  engineState: active
  appinfo:
    appns: shop
    applabel: app=cart          # only workloads that opted in carry this label
    appkind: deployment
  chaosServiceAccount: pod-delete-sa
  experiments:
    - name: pod-delete
      spec:
        components:
          env:
            - name: TOTAL_CHAOS_DURATION
              value: "120"       # seconds
            - name: CHAOS_INTERVAL
              value: "20"
            - name: PODS_AFFECTED_PERC
              value: "25"        # blast radius
            - name: FORCE
              value: "false"
        probe:
          - name: checkout-steady-state
            type: httpProbe
            mode: Continuous     # checked during the whole experiment
            httpProbe/inputs:
              url: http://checkout.shop.svc:8080/api/health/slo
              method:
                get:
                  criteria: ==
                  responseCode: "200"
            runProperties:
              probeTimeout: 2s
              interval: 5s
              retry: 1
              stopOnFailure: true   # abort the experiment on breach`,
      note: 'The <code>/api/health/slo</code> endpoint is your own: it returns 503 when the service\'s recent error rate or p99 breaks the hypothesis. The pod-delete experiment CR and service account must be installed from the Litmus ChaosHub first.'
    },
    {
      title: 'AWS FIS (CloudFormation): stop one opted-in cache node, abort on a p99 alarm',
      lang: 'yaml',
      code: `Resources:
  CheckoutP99Alarm:
    Type: AWS::CloudWatch::Alarm
    Properties:
      AlarmDescription: Abort chaos if checkout p99 > 300 ms
      Namespace: AWS/ApplicationELB
      MetricName: TargetResponseTime
      Dimensions:
        - Name: LoadBalancer
          Value: !Ref CheckoutAlbFullName
      ExtendedStatistic: p99
      Period: 10
      EvaluationPeriods: 3
      Threshold: 0.3              # seconds
      ComparisonOperator: GreaterThanThreshold
      TreatMissingData: notBreaching

  CacheNodeStop:
    Type: AWS::FIS::ExperimentTemplate
    Properties:
      Description: Stop one cache node for 10 minutes
      RoleArn: !GetAtt FisRole.Arn
      Tags:
        Name: cache-node-stop
      StopConditions:
        - Source: aws:cloudwatch:alarm
          Value: !GetAtt CheckoutP99Alarm.Arn
      Targets:
        CacheNodes:
          ResourceType: aws:ec2:instance
          ResourceTags:
            chaos-opt-in: "true"
            role: cache
          Filters:
            - Path: State.Name
              Values: [running]
          SelectionMode: COUNT(1)   # blast radius: one node
      Actions:
        StopNode:
          ActionId: aws:ec2:stop-instances
          Parameters:
            startInstancesAfterDuration: PT10M
          Targets:
            Instances: CacheNodes`,
      note: 'Period 10 s needs high-resolution metrics; with standard 60 s metrics, detection takes minutes, which is a real cost in the calculator above. <code>FisRole</code> and <code>CheckoutAlbFullName</code> are defined elsewhere in the stack.'
    },
    {
      title: 'Spring Boot 3 test: inject cache latency with Toxiproxy (Testcontainers)',
      lang: 'java',
      code: `@SpringBootTest
@Testcontainers
class CacheLatencyChaosTest {
  static final Network net = Network.newNetwork();

  @Container
  static final GenericContainer<?> redis = new GenericContainer<>("redis:7-alpine")
      .withExposedPorts(6379).withNetwork(net).withNetworkAliases("redis");

  @Container
  static final ToxiproxyContainer toxiproxy =
      new ToxiproxyContainer("ghcr.io/shopify/toxiproxy:2.9.0").withNetwork(net);

  static Proxy proxy;

  @DynamicPropertySource
  static void props(DynamicPropertyRegistry r) throws IOException {
    var client = new ToxiproxyClient(toxiproxy.getHost(), toxiproxy.getControlPort());
    proxy = client.createProxy("redis", "0.0.0.0:8666", "redis:6379");
    r.add("spring.data.redis.host", toxiproxy::getHost);
    r.add("spring.data.redis.port", () -> toxiproxy.getMappedPort(8666));
    r.add("spring.data.redis.timeout", () -> "100ms");   // the fix under test
  }

  @Autowired ProductService products;

  @Test
  void slowCacheFallsBackWithinLatencyBudget() throws IOException {
    proxy.toxics().latency("slow-cache", ToxicDirection.DOWNSTREAM, 1_000);
    try {
      long t0 = System.nanoTime();
      Product p = products.get("sku-42");                 // must fall back to the DB
      long ms = Duration.ofNanos(System.nanoTime() - t0).toMillis();
      assertThat(p).isNotNull();
      assertThat(ms).isLessThan(300);                     // the hypothesis, as a test
    } finally {
      proxy.toxics().get("slow-cache").remove();
    }
  }
}`,
      note: 'Uses <code>org.testcontainers:toxiproxy</code> and <code>eu.rekawek.toxiproxy:toxiproxy-java</code>. <code>ProductService</code> must catch the Redis timeout and read from the database. This is the CI-level "experiment": it proves the fallback path exists before you try it in production.'
    }
  ],

  related: ['resiliency-patterns', 'slo-error-budgets', 'disaster-recovery', 'incident-management', 'reliability-math', 'observability-pillars', 'sd:distributed-cache']
});
})();
