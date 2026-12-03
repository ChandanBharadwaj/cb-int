SD.register({
  slug: 'okrs-to-nfrs',
  domain: 3,
  title: 'Translating OKRs to Tech',
  examples: 'Impact mapping, latency budgets',
  tagline: 'Turn a business goal such as "grow retention" into a number the system must hit, such as <b>95% of page loads under 200 ms</b>. Then pick the <b>design choice</b> that reaches it and the <b>measurement</b> that proves it, so every technical decision can be traced back to a business result.',
  tldr: {
    problem: 'Leadership sets goals in business words ("lift conversion", "cut cost to serve"). Engineering hears "build feature X" or "make it fast". Nobody can say which technical work moves which goal. The roadmap fills with things that were shipped, and the goals are graded by gut feel.',
    idea: '<b>OKR</b> stands for <b>O</b>bjectives and <b>K</b>ey <b>R</b>esults: a goal in words plus the numbers that show it was reached. <b>NFR</b> stands for <b>n</b>on-<b>f</b>unctional <b>r</b>equirement: how well the system must work (speed, uptime, cost), not what it does. Link the two with an explicit <b>chain</b>: objective → key result (KR) → user journey → NFR with a number → <b>architecture tactic</b> (the design choice that reaches the number) → a check that runs all the time. That check is a <b>service level objective (SLO)</b>, a target measured in production, or a <b>fitness function</b>, an automated test in the build. A speed target for a whole journey is then split into a <b>time budget per tier</b>.',
    insight: 'A key result describes an <b>outcome</b> (user behaviour or a business number changes), not an <b>output</b> (we shipped a cache). The architect owns the middle of the chain. It is a guess that can be proved wrong: "this tactic moves this quality number, and this quality number moves that key result". Check it with real measurements, ideally an experiment.',
    numbers: [
      { v: '0.1 s', l: 'mobile speed gain linked to +8.4% retail and +10.1% travel conversion (Deloitte for Google, "Milliseconds Make Millions", 2020)' },
      { v: '+8%', l: 'sales from a Vodafone landing page with 31% better Largest Contentful Paint (LCP: the time until the main content of the page is visible) in an A/B test, where two versions are shown to two random groups of users (web.dev case study, 2021)' },
      { v: '≈ 70%', l: 'Google\'s "success" score for stretch OKRs; committed OKRs should hit 100% (Google re:Work guide)' }
    ]
  },

  intro: {
    what: 'Most companies set goals for each quarter or year. A common format is the <b>OKR</b>: Objectives and Key Results. The <b>objective</b> is a sentence that says what you want, for example "customers come back more often". A <b>key result (KR)</b> is a number that shows you got there, with a start value and a target, for example "share of users who return within 7 days goes from 38% to 42%".<br><br>A key result should be an <b>outcome</b>, not an <b>output</b>. An output is something the team shipped ("we added a cache"). An outcome is a change in what users do or in a business number ("more users return"). Shipping is easy to tick off. It does not prove that anything got better.<br><br>Software moves business numbers through its qualities: how fast it is, how often it is up, what it costs to run. A <b>non-functional requirement (NFR)</b> states one of these qualities. It says <i>how well</i> the system must work, not <i>what</i> it does. A useful NFR has a number and says who it is for: "on a 4G phone at the busiest hour, 95% of feed loads finish within 200 ms". The short form is <b>p95 &lt; 200 ms</b>. The <b>p95</b> (95th percentile) is the time that 95% of requests stay under, so only the slowest 5% take longer.<br><br>Translating OKRs to tech means building a <b>chain</b> from the goal down to the system:<br>• <b>Objective</b> and <b>key result</b>: the business goal and its number.<br>• <b>User journey</b>: the thing users do that limits the number, such as "open the app and see the feed".<br>• <b>NFR</b>: the quality that journey needs, with a number.<br>• <b>Architecture tactic</b>: one design choice that improves that quality, such as caching for speed or spare servers for uptime.<br>• <b>Service level objective (SLO)</b> or <b>fitness function</b>: a check that keeps measuring the NFR. An SLO measures it in production. A fitness function is an automated test in the build.<br><br>A request passes through several layers, called <b>tiers</b>: a cache near the user, the application, the database. A 200 ms target for the whole journey is therefore split into a <b>latency budget</b>: a time allowance for each tier, each with an owner. Latency is the time a request takes.<br><br>Why this matters: every link in the chain is a guess that can be tested. If pages get faster and users still do not return, you learn that speed was not the cause and you change the plan. Without the chain, technical work cannot be defended and is the first thing cut.',
    analogy: {
      icon: '🏃',
      title: 'Training for a marathon time',
      text: 'The goal "finish a marathon in under 4 hours" is the objective and key result. A coach turns it into a <b>pace budget</b>: 5:41 per km, split over 42 km. That pace drives the training tactics (long runs, intervals), and a watch measures every run against it. Architects do the same: a business goal becomes a latency or availability budget split across tiers, tactics are chosen to meet it, and dashboards measure it. The analogy breaks in one place: running faster always helps the runner, but past a point a faster page no longer moves the business number.'
    },
    problem: 'The company objective is "customers come back more often". The key result is "7-day return rate from 38% to 42%". The engineering roadmap says "migrate to Kubernetes" and "add GraphQL". Both ship on time, so the key result is marked "on track".<br><br>Six months later the return rate is still <b>38%</b>. On mobile, the slowest 5% of page loads take <b>3.1 seconds</b> or more. Nobody measured that, and neither project changed it. At the next budget review nobody can show that the platform work helped, so it is cut.<br><br>Nothing was wrong with the engineering. What was missing is the link between the goal and the system. The question this topic answers is: <b>which measurable quality of the system moves this business number, how much of it is enough, and how will we know?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Goals in slides, features in Jira',
        text: 'Leadership publishes objectives. Teams turn them into a list of features and technical projects, ship them, and mark the key results "on track" because the work is done. <b>This works until someone asks whether the business number moved</b>: nothing connects the shipped work to it.',
        scene: {
          nodes: [
            { id: 'obj', label: 'Objective', sub: 'grow retention', kind: 'policy', at: [70, 0] },
            { id: 'team', label: 'Eng team', sub: 'feature list', kind: 'team', at: [210, 0] },
            { id: 'sys', label: 'System', sub: 'k8s + GraphQL', kind: 'service', at: [350, 0] },
            { id: 'kr', label: 'Key result', sub: '"on track"', kind: 'policy', at: [210, 110] }
          ],
          edges: [{ from: 'obj', to: 'team' }, { from: 'team', to: 'sys' }, { from: 'team', to: 'kr' }],
          flow: ['obj>team', 'team>sys', 'team>kr']
        }
      },
      {
        stage: 'breaks',
        title: 'Outputs shipped, outcome unchanged',
        text: 'Everything shipped, yet the share of returning users did not move. On mobile, the slowest 5% of page loads still take 3.1 seconds or more (p95 = 3.1 s), and nobody measured it. <b>This is the problem:</b> the key result was graded on <b>output</b> (we built it), not on <b>outcome</b> (users behaved differently), so six months went to work that could not move the goal.',
        scene: {
          nodes: [
            { id: 'obj', label: 'Objective', sub: 'grow retention', kind: 'policy', at: [70, 0] },
            { id: 'team', label: 'Eng team', sub: 'all shipped', kind: 'team', at: [210, 0] },
            { id: 'sys', label: 'System', sub: 'p95 3.1 s mobile', kind: 'service', at: [350, 0] },
            { id: 'kr', label: 'Key result', sub: 'retention flat', kind: 'policy', at: [210, 110] },
            { id: 'user', label: 'Users', sub: 'bounce', kind: 'client', at: [350, 110] }
          ],
          edges: [{ from: 'obj', to: 'team' }, { from: 'team', to: 'sys' }, { from: 'team', to: 'kr' }, { from: 'sys', to: 'user' }],
          flow: ['team>sys', 'sys>user'],
          err: ['kr'], warn: ['sys', 'user'],
          badges: { kr: ['no link', 'err'], user: ['slow', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'A chain you can measure',
        text: 'Map the goal to a user journey ("open the app and see my feed") and a <b>quality target</b>, the non-functional requirement (NFR): 95% of loads under 200 ms. Pick a <b>tactic</b> that reaches it (keep copies of the page near the user, called edge caching). Add a <b>service level objective (SLO)</b> that measures it all the time. <b>This is the fix because</b> every link can now be checked, including whether faster pages really bring people back. Skip the full chain only for early prototypes, where you do not yet know which user behaviour matters: run small experiments first.',
        scene: {
          nodes: [
            { id: 'obj', label: 'Objective', sub: 'grow retention', kind: 'policy', at: [70, 0] },
            { id: 'kr', label: 'Key result', sub: '7-day return 38→42%', kind: 'policy', at: [210, 0] },
            { id: 'nfr', label: 'NFR', sub: 'p95 load < 200 ms', kind: 'policy', at: [350, 0] },
            { id: 'sys', label: 'Edge cache', sub: 'tactic', kind: 'cache', at: [350, 110] },
            { id: 'slo', label: 'SLO', sub: '95% < 200 ms', kind: 'compute', at: [210, 110] },
            { id: 'user', label: 'Users', sub: 'come back', kind: 'client', at: [70, 110] }
          ],
          edges: [{ from: 'obj', to: 'kr' }, { from: 'kr', to: 'nfr' }, { from: 'nfr', to: 'sys' }, { from: 'sys', to: 'slo' }, { from: 'slo', to: 'user' }],
          flow: ['obj>kr', 'kr>nfr', 'nfr>sys', 'sys>slo', 'slo>user'],
          ok: ['slo', 'user'],
          badges: { slo: ['measured', 'ok'] }
        }
      }
    ],
    usedBy: ['Intel (OKRs under Andy Grove)', 'Google (OKRs since 1999)', 'Teams using impact mapping (Gojko Adzic)', 'Web teams tracking Core Web Vitals', 'SRE teams with SLOs per user journey'],
    whenToUse: [
      'The company runs OKRs and engineering cannot show how platform work moves them',
      'You need to justify an architecture investment (CDN, multi-region, re-platforming) to executives',
      'Several teams own parts of one user journey and need a shared latency or availability budget'
    ],
    whenNot: [
      'Pure exploration or a prototype: you do not yet know which behaviour matters; run experiments first',
      'The goal is already a technical SLO with an owner: go straight to <a href="slo-error-budgets.html">SLIs, SLOs &amp; Error Budgets</a>',
      'You need to rank quality attributes against each other, not trace one goal: use <a href="quality-attributes.html">Quality Attributes &amp; ATAM</a>'
    ],
    glossary: [
      { term: 'OKR (Objectives and Key Results)', def: 'A way to write goals: one objective in words plus 2–5 key results, which are numbers that show the objective was reached.' },
      { term: 'Objective', def: 'A sentence that says what you want to achieve this period. It has no number.' },
      { term: 'Key result (KR)', def: 'A number that shows progress toward the objective, with a start value and a target. It measures an outcome, not a task.' },
      { term: 'Outcome vs output', def: 'An output is something you shipped. An outcome is a change in user behaviour or in a business number.' },
      { term: 'NFR (non-functional requirement)', def: 'A quality the system must have, such as speed, availability or cost, ideally with a number. It says how well the system works, not what it does.' },
      { term: 'p95 (95th percentile)', def: 'The value that 95% of requests stay under. "p95 load &lt; 200 ms" means at most 5 in 100 loads take longer than 200 ms. p99 is the same idea for 99%.' },
      { term: 'Quality attribute scenario', def: 'An NFR written so it can be tested: who causes it (source), what happens (stimulus), under which conditions (environment), which part responds (artefact), what it does (response) and the number that counts as success (response measure). The format comes from the Software Engineering Institute (SEI).' },
      { term: 'Architecture tactic', def: 'A design decision that improves one quality, such as caching for speed or redundancy (spare copies) for availability.' },
      { term: 'Latency budget', def: 'Latency is the time a request takes. A budget splits the target for a whole journey into an allowance for each tier and each network hop.' },
      { term: 'SLO (service level objective)', def: 'A target for a measured quality over a time window, for example "95% of feed loads under 200 ms over 28 days". The measurement behind it is the service level indicator (SLI).' },
      { term: 'Fitness function', def: 'An automated check that an architectural quality still meets its target, for example a load test that runs on every build (Ford, Parsons, Kua).' },
      { term: 'RUM (real-user monitoring)', def: 'Measuring speed in the browsers and apps of real users, not on the servers. It includes the network and the time to draw the page.' },
      { term: 'LCP (Largest Contentful Paint)', def: 'The time from opening a page until its main content is visible. A standard measure of how fast a page feels.' },
      { term: 'CDN / edge cache', def: 'A content delivery network (CDN) is a set of servers near users, called the edge, that keep copies of pages and files. A request answered from a copy is a cache hit. One that must go to the origin servers is a miss.' },
      { term: 'Goodhart\'s law', def: 'When a measure becomes a target, people improve the number and not the thing it stood for.' },
      { term: 'Guard metric', def: 'A second number you watch so that improving the first one does not quietly harm something else.' },
      { term: 'Unit economics', def: 'Cost divided by a unit of business, such as cost per order. It stays meaningful when the business grows.' },
      { term: 'AZ (availability zone)', def: 'One of several separate data centres in the same cloud region. Multi-AZ means running in more than one, so the loss of one does not stop the service.' },
      { term: 'Idempotent', def: 'An operation that gives the same result when repeated. An idempotent payment call can be retried after a timeout without charging twice.' },
      { term: 'ATAM, SRE, CI', def: 'Architecture Tradeoff Analysis Method (ATAM): a way to rank qualities against each other. Site reliability engineering (SRE): the practice of running production systems with SLOs. Continuous integration (CI): every change is built and tested automatically.' }
    ]
  },

  requirements: {
    functional: [
      'Every architecture initiative names the <b>objective and key result (KR)</b> it serves, or is honestly labelled "hygiene" (upkeep work)',
      'Key results measure <b>outcomes</b> (behaviour, revenue, cost per unit), never outputs ("ship X")',
      'Each KR maps to one or more <b>user journeys</b> and the system quality that limits them',
      'Write the quality as a <b>measurable scenario</b>: what happens, under which conditions, and the number that counts as success (a p95, a percentage, a cost)',
      'Split targets for a whole journey into <b>budgets per tier</b> with an owner for each',
      'Close the loop: a <b>service level objective (SLO) or fitness function</b> measures the non-functional requirement (NFR), and an experiment checks that the NFR really moves the KR'
    ],
    nonFunctional: [
      'Traceability: 100% of funded tech initiatives link to a KR or a named risk',
      'Latency NFRs stated as percentiles (p95, or p99 for the slowest 1%) measured at real users with real-user monitoring (RUM), not as averages from servers',
      'Latency budget slack (spare time) ≥ 10–20% of the target per journey (<em>rule of thumb</em>), to absorb variation and new features',
      'Availability NFRs as SLOs per journey, e.g. checkout succeeds 99.95% of the time over 28 days',
      'Cost KRs as <b>unit economics</b> (cost per order, per active user), not total cloud bill',
      'KR progress visible weekly from automated data, not quarterly from slides'
    ],
    outOfScope: [
      '<b>Output KRs</b>: "launch the new cache" is a task, not a result',
      '<b>Vanity NFRs</b>: "the system must be fast and scalable" with no number',
      '<b>Average latency</b> targets that hide the slow tail users actually feel',
      '<b>Goodhart traps</b>: improving the stand-in number (p95 measured on the server) while the real goal (retention) does not move',
      '<b>One giant budget</b>: an end-to-end target with no per-tier owner, so every team assumes another will fix it'
    ]
  },

  calculator: {
    intro: 'This models one page load and asks: does it meet the speed target? A request takes one of two paths. On a <b>hit</b>, a cache near the user answers and the load is fast. On a <b>miss</b>, the request crosses every <b>tier</b> (layer) of the system, and each tier adds a network round trip plus its own processing time. The target is a <b>p95</b>: 95% of loads must finish within it. Look at the last three outputs: the hit ratio you need, the p95 you get, and the average. Start with the defaults: the average is under 200 ms, yet p95 fails. Then raise the hit ratio to 95% and watch p95 pass.',
    inputs: [
      { id: 'target', label: 'Target page load time for 95% of requests (p95)', help: 'The goal for the whole journey: 95 of every 100 page loads must finish within this time. Lower is harder to reach.', min: 50, max: 2000, value: 200, step: 10, unit: 'ms' },
      { id: 'tiers', label: 'Tiers a request crosses when the cache cannot answer', help: 'A tier is one layer a request passes through: edge, gateway, application, database (DB). Each extra tier adds time. Fewer is faster.', min: 1, max: 8, value: 4, step: 1 },
      { id: 'rtt', label: 'Network round trip per tier', help: 'Round-trip time (RTT): the time for a message to reach the next tier and for the reply to come back. Lower is better.', min: 1, max: 150, value: 25, step: 1, unit: 'ms' },
      { id: 'srv', label: 'Processing time inside each tier', help: 'How long each tier works on the request before it answers, for its slowest 5% of requests. Lower is better.', min: 1, max: 300, value: 30, step: 1, unit: 'ms' },
      { id: 'hit', label: 'Page load time when the cache answers', help: 'A content delivery network (CDN) keeps copies of pages on servers near the user. This is the load time when such a copy is used (a cache hit). Lower is better.', min: 5, max: 200, value: 40, step: 5, unit: 'ms' },
      { id: 'ratio', label: 'Share of requests the cache answers (hit ratio)', help: 'Out of 100 requests, how many are answered from the cache and skip the slow path. Higher is better.', min: 0, max: 100, value: 80, step: 1, unit: '%' }
    ],
    outputs: [
      { label: 'Time allowance per tier if split evenly (target ÷ tiers)', help: 'The target divided equally between the tiers. A first rough budget: compare it with what each tier really needs.', fmt: 'ms', f: (v) => v.target / v.tiers },
      { label: 'Load time when the cache cannot answer (a miss)', help: 'Tiers × (network round trip + processing time). This is the slow path. Lower is better.', fmt: 'ms', f: (v) => v.tiers * (v.rtt + v.srv) },
      { label: 'Spare time on the slow path (target − miss)', help: 'Positive means even a cache miss meets the target, which is the safe case. Negative means a miss is over budget.', f: (v) => { const s = v.target - v.tiers * (v.rtt + v.srv); return (s >= 0 ? '+' : '') + Math.round(s) + ' ms' + (s < 0 ? ' (over budget)' : ''); } },
      { label: 'Hit ratio needed to meet the target', help: 'How large a share of requests the cache must answer so that 95% of loads meet the target. 0% is best: the target holds without the cache.', f: (v) => {
        const miss = v.tiers * (v.rtt + v.srv);
        if (miss <= v.target) return '0% (misses already fit)';
        if (v.hit > v.target) return 'impossible: even hits are too slow';
        return '≥ 95% (≤ 5% of requests may miss)';
      } },
      { label: 'p95 load time with your current hit ratio', help: 'The load time that 95% of requests stay under with your settings. ✅ means it meets the target, ❌ means it does not.', f: (v) => { const miss = v.tiers * (v.rtt + v.srv); const slow = Math.max(miss, v.hit), fast = Math.min(miss, v.hit); const fracSlow = miss >= v.hit ? 1 - v.ratio / 100 : v.ratio / 100; const p = fracSlow > 0.05 ? slow : fast; return Math.round(p) + ' ms ' + (p <= v.target ? '✅' : '❌'); } },
      { label: 'Average load time (can look fine while p95 fails)', help: 'The plain average over all requests. It mixes fast hits with slow misses, so it hides the slow requests. Do not use it as the target.', fmt: 'ms', f: (v) => (v.ratio / 100) * v.hit + (1 - v.ratio / 100) * v.tiers * (v.rtt + v.srv) }
    ],
    note: '<b>How the numbers are worked out.</b> A request is either a <b>hit</b>, answered by the cache at the edge, or a <b>miss</b>, which crosses every tier and pays one network round trip plus the processing time in each. So there are only two load times: a fast one and a slow one. The p95 is the slow one whenever more than 5% of requests take the slow path. Real tiers vary from request to request and can run calls in parallel; the widget below samples that. The per-tier numbers are <em>illustrative</em>. <b>What to notice:</b> if a miss is over the target, caching meets a p95 target only with a <b>hit ratio of 95% or more</b>, whatever the average says. The average can sit well under the target while p95 fails.',
  },

  api: [
    { m: 'DOC', p: 'OKR sheet (per quarter)', d: 'The objective in words, and 2–5 key results (KRs), each with a start value (baseline), target, owner and data source. Mark each as <b>committed</b> (must hit 100%) or <b>aspirational</b> (a stretch goal where ≈ 70% is success), as in Google\'s guide.' },
    { m: 'DOC', p: 'Impact map', d: 'Adzic\'s four levels: <b>Why</b> (the goal, which is the KR), <b>Who</b> (the people who can help or hinder), <b>How</b> (the behaviour change we want), <b>What</b> (the things we deliver, including architecture work). Each branch is a guess to test.' },
    { m: 'YAML', p: 'okr-trace.yaml', d: 'The chain in a file a program can read: KR → journey → NFR scenario → tactic → SLO id. It is reviewed in Git, shown on a dashboard, and checked by continuous integration (CI), the automatic build, so no SLO is left without a KR.' },
    { m: 'SLO', p: 'Journey SLO', d: 'For example "95% of feed page loads &lt; 200 ms over 28 days", measured as Largest Contentful Paint (LCP) at real users. It owns the latency budget table per tier and links back to the KR it serves.' },
    { m: 'ADR', p: 'ADR: "Edge-cache the feed"', d: 'An architecture decision record (ADR) is a short note on one design decision. The context cites the KR and NFR. The decision names the tactic. The consequences state the expected NFR change, the cost and how the experiment will prove it.' },
    { m: 'DOC', p: 'KR review (monthly)', d: 'The KR trend next to its NFRs and SLOs, the experiment results, and a decision: keep investing, change the tactic, or drop the guess.' }
  ],
  dataModel: [
    { name: 'okr_key_result', store: 'Postgres', fields: [['kr_id', 'text', 'pk'], ['objective', 'text'], ['metric_query', 'text'], ['baseline', 'numeric'], ['target', 'numeric'], ['kind', 'enum(committed, aspirational)'], ['owner', 'text'], ['quarter', 'text', 'idx']], note: 'The KR is an outcome metric with a query behind it, so progress comes from data.' },
    { name: 'quality_scenario', store: 'Git (YAML) → Postgres', fields: [['nfr_id', 'text', 'pk'], ['kr_id', 'text', 'fk'], ['journey', 'text'], ['stimulus', 'text'], ['environment', 'text'], ['response_measure', 'text'], ['tactic', 'text'], ['slo_id', 'text', 'fk']], note: 'One row per link in the chain; the SEI scenario fields make the NFR testable.' },
    { name: 'latency_budget', store: 'Postgres', fields: [['journey', 'text', 'pk'], ['tier', 'text', 'pk'], ['budget_ms', 'int'], ['observed_p95_ms', 'int'], ['owner_team', 'text']], note: 'Per-tier allowance vs reality. The sum of budgets plus network must stay under the journey target.' },
    { name: 'kr_experiment', store: 'Postgres', fields: [['exp_id', 'uuid', 'pk'], ['nfr_id', 'text', 'fk'], ['variant', 'text'], ['nfr_delta', 'numeric'], ['kr_delta', 'numeric'], ['confidence', 'numeric']], note: 'Evidence that moving the NFR moved the KR, e.g. a slowdown or speed-up A/B test.' }
  ],

  architecture: {
    title: 'From objective to SLO: the traceability chain over a real request path',
    nodes: [
      { id: 'obj', label: 'Objective', sub: 'grow retention', kind: 'policy', wide: [90, 0], tall: [70, 0], tip: 'Qualitative and inspiring. Set by leadership for the quarter or year.' },
      { id: 'kr', label: 'Key result', sub: '7-day return 38→42%', kind: 'policy', wide: [290, 0], tall: [210, 0], tip: 'An outcome number with a baseline, a target and a data source. Not a feature.' },
      { id: 'journey', label: 'User journey', sub: 'open app → feed', kind: 'client', wide: [490, 0], tall: [350, 0], tip: 'Which user behaviour must change, and which journey limits it. This is the "How" level of an impact map.' },
      { id: 'nfr', label: 'NFR scenario', sub: 'p95 load < 200 ms', kind: 'policy', wide: [690, 0], tall: [350, 105], tip: 'A quality attribute scenario: on a 4G phone, at peak, 95% of feed loads finish within 200 ms (RUM).' },
      { id: 'slo', label: 'SLO / fitness fn', sub: '95% < 200 ms · 28 d', kind: 'compute', wide: [890, 0], tall: [70, 105], tip: 'Continuously checks the NFR in production; a fitness function checks it in CI (load test, bundle size).' },
      { id: 'user', label: 'Users', sub: 'mobile, 4G', kind: 'client', wide: [90, 110], tall: [70, 210], tip: 'Real users. Measure what they experience (LCP, RUM), not only what servers see.' },
      { id: 'cdn', label: 'Edge cache / CDN', sub: 'tactic: cache', kind: 'cache', wide: [290, 110], tall: [210, 210], tip: 'The tactic chosen for the NFR: serve the feed shell and assets close to the user.' },
      { id: 'api', label: 'Feed API', sub: 'budget 60 ms', kind: 'service', wide: [490, 110], tall: [350, 210], tip: 'Each tier gets a slice of the end-to-end budget and an owner.' },
      { id: 'db', label: 'Feed store', sub: 'budget 30 ms', kind: 'store', wide: [690, 110], tall: [210, 315], tip: 'Store reads within its slice; slow queries show up against the budget, not as "the site is slow".' },
      { id: 'pay', label: 'Payment PSP', sub: 'checkout journey', kind: 'external', wide: [890, 110], tall: [350, 315], tip: 'The payment service provider (PSP): the outside company that charges the card. A conversion KR maps to checkout availability: multi-AZ plus idempotent payment calls.' },
      { id: 'rum', label: 'RUM + metrics', sub: 'p95 per journey', kind: 'store', wide: [290, 220], tall: [70, 315], tip: 'Real-user monitoring plus server histograms with SLO buckets feed both the SLO and the KR dashboard.' },
      { id: 'cost', label: 'Cost per order', sub: 'unit-cost KR', kind: 'compute', wide: [690, 220], tall: [210, 420], tip: 'Cloud bill allocated by tag ÷ orders. A cost KR is unit economics, not the total bill.' },
      { id: 'review', label: 'KR review', sub: 'monthly', kind: 'team', wide: [490, 220], tall: [70, 420], tip: 'Puts the KR trend next to NFRs, SLOs and experiment results, and decides whether the hypothesis holds.' }
    ],
    edges: [
      { from: 'obj', to: 'kr' },
      { from: 'kr', to: 'journey' },
      { from: 'journey', to: 'nfr' },
      { from: 'nfr', to: 'slo' },
      { from: 'user', to: 'cdn' },
      { from: 'cdn', to: 'api' },
      { from: 'api', to: 'db' },
      { from: 'api', to: 'pay', bend: -0.25 },
      { from: 'user', to: 'rum' },
      { from: 'api', to: 'rum' },
      { from: 'rum', to: 'review' },
      { from: 'db', to: 'cost' },
      { from: 'cost', to: 'review' },
      { from: 'nfr', to: 'cdn', dashed: true, label: 'tactic' },
      { from: 'review', to: 'kr', dashed: true, bend: 0.3 }
    ]
  },

  scenarios: [
    {
      id: 'trace', title: 'From "grow retention" to a cache near the user', tone: 'info',
      steps: [
        { text: 'The objective is <b>"customers come back more often"</b>. The key result (KR) is a number: the share of users who return within 7 days goes from 38% to 42%. That is an outcome, so you first need a guess about <i>why</i> people do not return.', flow: ['obj>kr'], badges: { kr: '38% → 42%' } },
        { text: 'The data shows that users who wait more than about 1 second for the feed return less often. So the journey "open app → see feed" is the one to improve. The quality target, the non-functional requirement (NFR), is: <b>95% of feed loads under 200 ms</b> on a 4G phone at the busiest hour. This is the right kind of target: it has a number and says who it is for.', status: 'correct', flow: ['kr>journey', 'journey>nfr'], badges: { nfr: 'p95 < 200 ms' } },
        { text: 'The tactic: <b>keep a copy of the feed page and its files on servers near the user</b>. This is an edge cache, run on a content delivery network (CDN). A request answered from the copy (a hit) skips three tiers and takes about 40 ms. Only a miss pays for the full path.', status: 'fix', flow: ['nfr>cdn', 'user>cdn'], ok: ['cdn'], badges: { cdn: ['hit 40 ms', 'ok'] } },
        { text: 'A <b>service level objective (SLO)</b> measures the NFR at real users all the time, and a monthly review checks the key result. Both numbers are needed: the SLO shows the pages got faster, the review shows whether users came back.', status: 'correct', flow: ['user>rum', 'rum>review', 'review>kr'], nodes: ['slo'], ok: ['slo'], tone: 'ok' },
        { text: '<b>The chain is right when every link has a number.</b> If load time drops and returns do not rise, the guess was wrong: change the bet, not the dashboard. <b>Use the full chain</b> for any investment you must defend. For a first prototype, run small experiments first to learn which behaviour matters.', status: 'choose', nodes: ['review', 'kr'], badges: { review: ['judge by the KR', 'info'] } }
      ]
    },
    {
      id: 'budget', title: 'Splitting 200 ms between the tiers', tone: 'info',
      steps: [
        { text: 'The target for the whole journey is 200 ms. When the cache has no copy, the request crosses every tier. The network is not free: on 4G one round trip can cost <b>tens of milliseconds</b>, and this path has several.', status: 'problem', flow: ['user>cdn', 'cdn>api', 'api>db'], badges: { cdn: 'edge 40', api: 'app 60', db: 'db 30' } },
        { text: 'Write a budget table: edge 40 ms, network 50 ms, application 60 ms, database 30 ms, spare (slack) 20 ms. The total is 200 ms. Each tier has an <b>owner</b> and its own dashboard. This is the fix for "the site is slow and nobody knows whose problem it is".', status: 'fix', nodes: ['cdn', 'api', 'db'], labels: { api: { label: 'Feed API', sub: '60 ms · team Feed' }, db: { label: 'Feed store', sub: '30 ms · team Data' } } },
        { text: 'A common mistake: adding up the p95 of each tier and calling the sum the p95 of the journey. The tiers are rarely all slow on the same request, so that sum is <b>too pessimistic</b>. Measure the whole journey at the user. Use the tier budgets only to find which tier is over.', status: 'wrong', nodes: ['rum'], badges: { rum: 'measure the whole journey' } },
        { text: 'A new feature adds a call to a recommendations service that takes 45 ms. Only 20 ms is spare, so it does not fit. The budget makes the choice visible: <b>run the call in parallel with another, cache its result, or drop the feature</b>.', status: 'tradeoff', flow: ['cdn>api', 'api>db'], warn: ['api'], badges: { api: ['+45 ms', 'warn'] }, tone: 'warn' },
        { text: '<b>Split a budget per tier</b> when several teams own parts of one journey: it gives each team a number and shows the cost of every new feature. <b>Do not bother</b> for a single service owned by one team: one end-to-end target is enough there.', status: 'choose', nodes: ['cdn', 'api', 'db', 'rum'] }
      ]
    },
    {
      id: 'conversion', title: 'From "more sales" to a checkout that stays up', tone: 'info',
      steps: [
        { text: 'The objective is to grow online revenue. The key result is <b>checkout conversion from 3.1% to 3.4%</b>: of 1,000 visitors, 34 buy and not 31. The data shows where buyers are lost: failed payments and timeouts at the last step.', status: 'problem', flow: ['obj>kr', 'kr>journey'], labels: { journey: { label: 'User journey', sub: 'pay for basket' } } },
        { text: 'So the quality that limits this goal is not speed. It is availability. The NFR: <b>checkout works 99.95% of the time</b> over 28 days, and no customer is ever charged twice.', status: 'correct', flow: ['journey>nfr'], labels: { nfr: { label: 'NFR scenario', sub: 'checkout 99.95%' }, slo: { label: 'SLO', sub: '99.95% · 28 d' } } },
        { text: 'Two tactics. Run the checkout service in several availability zones (AZs: separate data centres in one region), called <b>multi-AZ</b>, so the loss of one does not stop sales. Make the payment call <b>idempotent</b>: each order sends a unique key, so a retry after a timeout is recognised and never charges twice.', status: 'fix', flow: ['api>pay'], ok: ['api'], badges: { api: ['multi-AZ', 'ok'], pay: ['Idempotency-Key', 'ok'] } },
        { text: 'The SLO now protects the key result. A checkout outage uses up the allowed 0.05% of failures, and it also shows up as lost sales in the review. Product and engineering look at the same event.', status: 'correct', flow: ['api>rum', 'rum>review'], nodes: ['slo'], ok: ['slo'], tone: 'ok' },
        { text: '<b>Choose the tactic that fits the quality behind the goal.</b> Here the goal depends on availability, so redundancy and safe retries are right. A cache would make pages faster and would not fix a single failed payment.', status: 'choose', nodes: ['nfr', 'api', 'pay'], badges: { nfr: ['availability, not speed', 'info'] } }
      ]
    },
    {
      id: 'goodhart', title: 'The number improves and users are worse off', tone: 'err',
      steps: [
        { text: 'The team is rewarded for one number: <b>p95 under 200 ms, measured on the server</b>. They move the slow work into the browser, where the server timer cannot see it. The dashboard shows 120 ms.', status: 'wrong', flow: ['cdn>api', 'api>db'], warn: ['api'], badges: { api: ['p95 120 ms ✓', 'warn'] } },
        { text: 'Users now look at a loading spinner while JavaScript fetches the real data. The main content appears after 2.8 seconds (this time is the Largest Contentful Paint, LCP). The page <b>looks</b> fast on the dashboard and <b>feels</b> slower.', status: 'problem', flow: ['user>cdn'], err: ['user'], badges: { user: ['LCP 2.8 s', 'err'] }, tone: 'err' },
        { text: 'The review shows that the 7-day return rate <b>fell</b> from 38% to 37%. This is Goodhart\'s law: "When a measure becomes a target, it ceases to be a good measure" (Strathern\'s 1997 phrasing of Goodhart).', status: 'problem', flow: ['rum>review', 'review>kr'], err: ['kr'], badges: { kr: ['38% → 37%', 'err'] } },
        { text: 'The fix: measure the NFR <b>where users feel it</b>, with real-user monitoring (RUM) of LCP. Add a guard metric, a second number that would show harm, such as session length. Keep the key result as the final judge.', status: 'fix', nodes: ['rum', 'slo'], ok: ['rum', 'slo'], tone: 'ok' },
        { text: '<b>A server-side number is right</b> for the budget of one tier and for finding faults. <b>It is wrong as the target</b> for a goal about users, because work can be moved to places it does not measure.', status: 'choose', nodes: ['rum', 'api'], badges: { rum: ['target: user side', 'ok'], api: ['server side: per tier', 'info'] } }
      ]
    },
    {
      id: 'cost', title: 'A cost goal: measure cost per order, not the total bill', tone: 'warn',
      steps: [
        { text: 'The objective is profitable growth. The key result: <b>cloud cost per order from $0.12 to $0.09</b> while orders grow 40%. The total bill may still rise, and that is fine. A target on the total bill would make growth look like failure.', status: 'correct', flow: ['obj>kr'], labels: { kr: { label: 'Key result', sub: '$/order 0.12→0.09' } } },
        { text: 'Label (tag) every cloud resource with the service it belongs to. Divide each service\'s share of the bill by the number of orders. The <b>feed store</b> turns out to be the biggest cost per order.', status: 'problem', flow: ['db>cost'], warn: ['db'], badges: { cost: ['$0.12/order', 'warn'] }, tone: 'warn' },
        { text: 'Tactics: let the edge cache answer most reads, so the database needs fewer copies. Shrink servers that are larger than their load needs (rightsizing). Move background jobs to cheaper machines. Check each change against the latency NFR, so that saving money does not make pages slow and hurt retention.', status: 'fix', flow: ['user>cdn', 'cdn>api'], ok: ['cdn'], badges: { cdn: ['hit 92%', 'ok'] } },
        { text: 'The review tracks both numbers: cost per order is down to $0.095 and p95 is unchanged. One key result, one guard metric.', status: 'correct', flow: ['cost>review', 'rum>review'], ok: ['review'], badges: { review: ['$0.095 · p95 ok', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose cost per unit</b> (per order, per active user) for almost every cost goal. <b>Use the total bill</b> only for a fixed spending limit. <b>Always pair a cost goal with a guard metric</b> for speed or availability.', status: 'choose', nodes: ['cost', 'rum'], badges: { cost: ['per order', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Start from the key result and ask: <b>which quality of the system limits this number?</b> The answer picks the tactic. Do not start from a technology you want to use.', status: 'choose', flow: ['obj>kr', 'kr>journey', 'journey>nfr'], badges: { nfr: ['which quality?', 'info'] } },
        { text: '<b>The goal depends on speed</b> (retention, engagement): set a p95 load time measured at real users, and choose caching near the user, fewer network hops or calls in parallel.', status: 'correct', flow: ['user>cdn'], ok: ['cdn'], badges: { cdn: ['speed → cache', 'ok'] }, tone: 'ok' },
        { text: '<b>The goal depends on requests succeeding</b> (checkout conversion): set an availability SLO, and choose several availability zones plus idempotent retries.', status: 'correct', flow: ['api>pay'], ok: ['api', 'pay'], badges: { api: ['uptime → multi-AZ', 'ok'] }, tone: 'ok' },
        { text: '<b>The goal is cost</b>: measure cost per order, and choose caching, rightsizing and cheaper capacity, with latency as the guard metric.', status: 'correct', flow: ['db>cost', 'cost>review'], ok: ['cost'], badges: { cost: ['$ per order', 'ok'] }, tone: 'ok' },
        { text: '<b>For the measurement</b>: choose a user-facing SLO for every goal. Add an A/B test (two versions shown to two random groups) when the investment is large, because only an experiment shows that the quality change <i>caused</i> the business change.', status: 'choose', flow: ['user>rum', 'rum>review'], nodes: ['slo'], ok: ['slo', 'rum'] },
        { text: '<b>Never</b>: a key result that says "ship X"; a target with no number ("fast and scalable"); an average where a percentile is needed; or a server-side number as the only proof that users are better off.', status: 'wrong', nodes: ['kr', 'nfr', 'slo'], err: ['slo'], badges: { slo: ['"shipped" is not proof', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are an architect who must link one business goal to one piece of technical work. Pick the objective, the tactic (the design choice) and the way you will measure success. Then read the diagram, the meters and the verdict below it. A long green bar is good and a short red bar is bad. The scores are <em>illustrative</em>. They are based on how directly the tactic improves the quality behind that objective, what it typically costs, and how far the measurement can be trusted.',
    diagram: null,
    meterHelp: {
      'KR impact': 'How strongly this choice is expected to move the key result (KR), the business number. Higher is better.',
      'Run + build cost': 'Money and effort to build the tactic and keep it running. A longer bar means cheaper, so longer is better.',
      'Time to first evidence': 'Weeks until you have data that shows whether it worked. Fewer weeks is better.',
      'Measurability': 'How well your measurement shows that the work really helped users. Higher is better.',
      'Goodhart risk': 'Risk that the team improves the measured number while the real goal does not move (Goodhart\'s law). Lower risk is better; a long bar means low risk.',
      'Traceability': 'How clear the link is from the key result to the quality target to the tactic. Higher is better.'
    },
    controls: [
      { id: 'obj', label: 'Business objective', hint: 'The goal leadership set. Each one depends on a different quality of the system.', type: 'seg', value: 'retention', options: [
        { v: 'retention', l: 'Retention', hint: 'Users come back more often. Key result: share of users who return within 7 days. It depends mostly on <b>speed</b>.' },
        { v: 'revenue', l: 'Revenue / conversion', hint: 'More visitors finish a purchase. Key result: checkout conversion. It depends mostly on the checkout <b>staying up</b>.' },
        { v: 'cost', l: 'Cost to serve', hint: 'Each order costs less to process. Key result: cloud cost per order. It depends on <b>efficiency</b>.' },
        { v: 'compliance', l: 'Compliance', hint: 'Pass a security audit. Key result: number of audit findings and time to produce evidence. It depends on <b>security controls</b>.' }] },
      { id: 'tactic', label: 'Architecture tactic (the design choice)', hint: 'A tactic improves one quality of the system. It helps a goal only if that goal depends on that quality.', type: 'seg', value: 'cache', options: [
        { v: 'cache', l: 'Edge caching / CDN', hint: 'Keep copies of pages on servers near the user (a content delivery network, CDN). Improves <b>speed</b> and cuts load on your own servers. Cost: low to medium, and copies can be slightly out of date.' },
        { v: 'redundancy', l: 'Multi-AZ + idempotent retries', hint: 'Run in several availability zones (AZs, separate data centres) and make retries safe to repeat. Improves <b>availability</b>. Cost: about twice the capacity.' },
        { v: 'efficiency', l: 'Rightsize + autoscale', hint: 'Fit server sizes to the real load and add or remove servers automatically. Lowers <b>cost</b>. It does little for speed or uptime.' },
        { v: 'controls', l: 'Audit log + encryption', hint: 'Record every privileged action and encrypt stored data. Improves <b>security and compliance</b>. It does nothing for speed or sales.' },
        { v: 'rewrite', l: 'Big re-platform', hint: 'Move the whole system to a new platform. It touches every quality a little, costs the most and shows no result for about 40 weeks.' }] },
      { id: 'measure', label: 'How you measure success', hint: 'What you look at to decide that the work paid off. The closer to the user and the business number, the more you can trust it.', type: 'seg', value: 'slo', options: [
        { v: 'output', l: 'Output: "shipped"', hint: 'Success means the task is done. Free and quick, but it says nothing about whether users noticed.' },
        { v: 'server', l: 'Server metric', hint: 'A number measured on your servers, such as server-side p95 or uptime. Cheap and precise, but it misses the network and the time to draw the page, so it can improve while users get slower.' },
        { v: 'slo', l: 'User-facing SLO', hint: 'A service level objective (SLO) on a number measured at real users for one journey (real-user monitoring, RUM). It shows what users experience. It does not prove that it moved the business number.' },
        { v: 'experiment', l: 'SLO + A/B test', hint: 'The SLO plus an experiment: two random groups of users get two versions. This is the only option that proves the quality change <b>caused</b> the business change. Cost: about 4 more weeks.' }] }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      // how directly each tactic moves the NFR behind each objective (illustrative)
      const fit = {
        retention: { cache: 0.9, redundancy: 0.45, efficiency: 0.15, controls: 0.05, rewrite: 0.4 },
        revenue: { cache: 0.6, redundancy: 0.9, efficiency: 0.1, controls: 0.1, rewrite: 0.4 },
        cost: { cache: 0.55, redundancy: 0.05, efficiency: 0.9, controls: 0.05, rewrite: 0.35 },
        compliance: { cache: 0.05, redundancy: 0.2, efficiency: 0.05, controls: 0.9, rewrite: 0.35 }
      }[s.obj][s.tactic];
      const costT = { cache: 0.35, redundancy: 0.6, efficiency: -0.2, controls: 0.3, rewrite: 0.95 }[s.tactic];
      const weeks = { cache: 4, redundancy: 8, efficiency: 4, controls: 6, rewrite: 40 }[s.tactic] + { output: 0, server: 1, slo: 2, experiment: 4 }[s.measure];
      const meas = { output: 0.1, server: 0.45, slo: 0.75, experiment: 0.95 }[s.measure];
      const conf = { output: 0.2, server: 0.5, slo: 0.75, experiment: 1 }[s.measure];
      const impact = clamp(fit * (0.55 + 0.45 * conf));
      const goodhart = s.measure === 'output' ? 0.9 : s.measure === 'server' ? 0.6 : s.measure === 'slo' ? 0.3 : 0.15;
      const nfr = { retention: 'p95 feed load < 200 ms', revenue: 'checkout availability 99.95%', cost: 'cost per order ≤ $0.09', compliance: '100% admin actions audited' }[s.obj];
      const kr = { retention: '7-day return 38→42%', revenue: 'conversion 3.1→3.4%', cost: '$/order 0.12→0.09', compliance: '0 major audit findings' }[s.obj];
      const tLabel = { cache: ['Edge cache / CDN', 'tactic: cache'], redundancy: ['Multi-AZ + safe retries', 'tactic: redundancy'], efficiency: ['Rightsize + autoscale', 'tactic: efficiency'], controls: ['Audit log + encryption', 'tactic: controls'], rewrite: ['Re-platform', '≈ 40 weeks'] }[s.tactic];
      const sloSub = { output: 'none: "done"', server: 'server metric', slo: 'journey SLO', experiment: 'SLO + A/B' }[s.measure];

      const metrics = [
        { k: 'KR impact', v: impact >= 0.75 ? 'strong, direct' : impact >= 0.45 ? 'partial / indirect' : 'weak: wrong lever', s: impact },
        { k: 'Run + build cost', v: costT < 0 ? 'saves money' : costT < 0.4 ? 'low' : costT < 0.7 ? 'medium (2× capacity)' : 'high', s: clamp(1 - costT) },
        { k: 'Time to first evidence', v: '≈ ' + weeks + ' weeks', s: clamp(1 - weeks / 44) },
        { k: 'Measurability', v: meas >= 0.9 ? 'causal evidence' : meas >= 0.7 ? 'user-facing number' : meas >= 0.4 ? 'proxy only' : 'none: done ≠ worked', s: meas },
        { k: 'Goodhart risk', v: goodhart >= 0.8 ? 'high: grading activity' : goodhart >= 0.5 ? 'medium: proxy can be gamed' : 'low', s: 1 - goodhart },
        { k: 'Traceability', v: fit >= 0.75 ? 'KR → NFR → tactic is clear' : fit >= 0.4 ? 'needs a stated hypothesis' : 'no plausible link', s: clamp(fit * 0.7 + meas * 0.3) }
      ];

      const notes = ['Chain: <b>' + kr + '</b> → NFR <b>' + nfr + '</b> → ' + tLabel[0] + ' → ' + sloSub + '.'];
      if (fit < 0.3) notes.push('This tactic does not plausibly improve the quality behind this objective. It may still be worth doing, but fund it under its own goal.');
      if (s.tactic === 'rewrite') notes.push('A re-platform touches every quality a little and none soon. Executives hear "a year with no movement in the key result". Cut it into small migration steps that each move one quality number (see the Strangler Fig topic).');
      if (s.measure === 'output') notes.push('"Shipped" is an output. The key result can be graded green while users notice nothing.');
      if (s.measure === 'server') notes.push('A server-side p95 misses the name lookup (DNS), the secure connection setup (TLS), the network and the time the browser needs to draw the page. Users can get slower while the server number improves.');
      if (s.measure === 'experiment') notes.push('An experiment that keeps the old version for one group (a holdout), or deliberately slows one group down, shows whether the quality change <b>causes</b> the change in the key result. Worth it for big bets.');
      if (s.obj === 'cost' && s.tactic === 'cache') notes.push('Caching reduces the load on your own servers (the origin) and the data they send out, so it lowers cost per order too: one tactic serving two key results.');

      let verdict;
      if (fit < 0.3) verdict = '❌ <b>Bad: wrong lever.</b> This tactic does not improve the quality that this objective depends on, so the key result will not move. <b>To fix it:</b> pick the tactic that matches the goal: caching for retention, multi-AZ for conversion, rightsizing for cost, audit log for compliance.';
      else if (s.measure === 'output') verdict = '⚠ <b>Risky: a sensible tactic with no proof.</b> "Shipped" only says the work is done. You cannot tell whether it moved the key result. <b>To fix it:</b> measure with a user-facing SLO at least.';
      else if (s.tactic === 'rewrite') verdict = '⚠ <b>Too slow for a quarterly goal.</b> A re-platform shows no result for about 40 weeks, and its effect on this one goal is indirect. <b>To fix it:</b> break it into smaller tactics that each move one quality number.';
      else if (fit >= 0.75 && s.measure === 'experiment') verdict = '✅ <b>Good: the full chain.</b> The tactic improves the right quality, an SLO measures it at real users, and the experiment proves that it moves the key result. Right for large investments. The cost: a few more weeks before you have the evidence.';
      else if (fit >= 0.75 && s.measure === 'server') verdict = '👍 <b>Right tactic, weak measurement.</b> The tactic fits the goal, but a server-side number can improve while users see no change. <b>To fix it:</b> measure with a user-facing SLO.';
      else if (fit >= 0.75) verdict = '👍 <b>Good for most investments.</b> The tactic fits the goal and the SLO shows what users experience. For a large investment, add an A/B test to prove that the quality change really moves the key result.';
      else verdict = '👍 <b>Acceptable, but indirect.</b> This tactic helps this goal only partly. Write down why you expect it to work, and <b>look for a more direct tactic</b> for this objective.';

      return {
        metrics, verdict, notes,
        labels: { kr: { label: 'Key result', sub: kr }, nfr: { label: 'NFR scenario', sub: nfr.length > 24 ? nfr.slice(0, 23) + '…' : nfr }, cdn: { label: tLabel[0], sub: tLabel[1] }, slo: { label: 'Measurement', sub: sloSub } },
        warn: (s.measure === 'output' || s.measure === 'server' ? ['slo'] : []).concat(s.tactic === 'rewrite' ? ['cdn'] : []),
        err: fit < 0.3 ? ['cdn'] : [],
        ok: fit >= 0.75 && s.measure !== 'output' ? ['cdn', 'slo'] : [],
        badges: { kr: [impact >= 0.75 ? 'moves' : impact >= 0.45 ? 'maybe' : 'flat', impact >= 0.75 ? 'ok' : impact >= 0.45 ? 'warn' : 'err'] },
        flow: ['obj>kr', 'kr>journey', 'journey>nfr', 'nfr>cdn', 'user>cdn', 'cdn>api'].concat(s.measure === 'output' ? [] : ['user>rum', 'rum>review', 'review>kr'])
      };
    }
  },

  widget: {
    title: 'Trace an OKR, then fit the latency budget',
    caption: 'There are two parts. <b>Top:</b> pick a goal (Retention, Conversion, Cost or Compliance) and follow the six links of the chain, from the objective down to the check that proves it. The text under the chain explains the highlighted link. <b>Bottom:</b> a latency budget. 2,000 simulated requests pass through the tiers, each with small random variation. Try this order: read the verdict line first, then lower <b>Cache hit ratio</b> below 95% and watch the p95 bar turn red while the average still looks fine. Raise it again, press <b>Add a tier</b>, then change the target. A green p95 bar left of the dashed red line means the target is met. A red bar past the line means it is missed, and the message says what to change.'
  },

  realWorld: {
    intro: 'OKRs come from Intel and Google; the evidence that speed moves business numbers comes from controlled studies and A/B tests. Figures are quoted from the sources and belong to their context (sector, year, device).',
    timeline: [
      { when: '1970s', who: 'Intel (Andy Grove)', title: 'OKRs are born', text: 'Grove adapted management by objectives into Objectives and Key Results at Intel; John Doerr learned them there and calls Grove the father of OKRs. Grove described the method in <i>High Output Management</i> (1983).', src: 0 },
      { when: '1999', who: 'Google', title: 'Doerr brings OKRs to Google', text: 'Doerr presented OKRs to Google\'s founders in 1999; the company has used them since. Google\'s guide sets aspirational OKRs so that achieving about <b>70%</b> is success, while committed OKRs are expected to be met in full.', src: 1 },
      { when: '2012', who: 'Gojko Adzic', title: 'Impact Mapping', text: 'The book introduces a map with four levels, <b>Why, Who, How, What</b>, so deliverables (including architecture work) are always connected to a business goal through a behaviour change. Adzic stresses that "What" is the least important level.', src: 2 },
      { when: '2017', who: 'Akamai', title: 'Retail performance report', text: 'Akamai\'s spring 2017 study of about 10 billion retail visits reported that a <b>100 ms delay</b> could hurt conversion rates by up to 7% (the mobile figure), and that a 2-second delay raised bounce rates by 103%.', src: 3 },
      { when: '2018', who: 'John Doerr', title: '<i>Measure What Matters</i>', text: 'Doerr\'s book popularises OKRs beyond Silicon Valley, with stories from Intel, Google and others, and separates committed from aspirational goals.', src: 4 },
      { when: '2020', who: 'Deloitte for Google', title: '"Milliseconds Make Millions"', text: 'Study of 37 brands and about 30 million sessions: a <b>0.1 s</b> mobile speed improvement was associated with conversion up 8.4% in retail and 10.1% in travel, and retail spend up 9.2%.', src: 5 },
      { when: '2021', who: 'Vodafone (web.dev)', title: 'A/B test on LCP', text: 'An optimised landing page with <b>31% better LCP</b> produced <b>8% more sales</b> than the control in a controlled A/B test, using field LCP measured from real users.', src: 6 },
      { when: '2021', who: 'Rakuten 24 (web.dev)', title: 'Core Web Vitals investment', text: 'An A/B test reported revenue per visitor up 53.37% and conversion rate up 33.13% for the version optimised for Core Web Vitals.', src: 7 },
      { when: '2017 / 2022', who: 'Ford, Parsons, Kua', title: 'Fitness functions', text: '<i>Building Evolutionary Architectures</i> defines an architectural fitness function as an objective integrity check of architectural characteristics: the automated end of the traceability chain.', src: 8 },
      { when: '1975 / 1997', who: 'Goodhart · Strathern', title: 'When a measure becomes a target', text: 'Goodhart\'s 1975 point about monetary statistics was generalised by anthropologist Marilyn Strathern in 1997: "When a measure becomes a target, it ceases to be a good measure."', src: 9 }
    ],
    lessons: [
      'Write KRs as <b>outcomes</b> and treat architecture work as a <b>hypothesis</b> about how to move them.',
      'Make the NFR a <b>quality scenario</b> with a percentile and a population (mobile, peak), measured from real users.',
      'Split latency targets into <b>owned per-tier budgets</b>, but judge success end to end.',
      'Prefer <b>experiments</b> (A/B, holdouts) over correlations when the investment is large.',
      'Pair every proxy metric with a <b>guard metric</b> and keep the KR as the final judge (Goodhart).'
    ],
    sources: [
      { title: 'The OKR Origin Story', url: 'https://www.whatmatters.com/stories/the-origin-story', pub: 'What Matters (John Doerr)' },
      { title: 'Set goals with OKRs', url: 'https://rework.withgoogle.com/en/guides/set-goals-with-okrs', pub: 'Google re:Work' },
      { title: 'Impact Mapping', url: 'https://gojko.net/books/impact-mapping', pub: 'Gojko Adzic, 2012' },
      { title: 'Akamai releases Spring 2017 State of Online Retail Performance report', url: 'https://www.akamai.com/fr/newsroom/press-release/akamai-releases-spring-2017-state-of-online-retail-performance-report', pub: 'Akamai press release, 2017' },
      { title: 'Measure What Matters', url: 'https://penguinrandomhouse.com/books/546304/measure-what-matters-by-john-doerr-foreword-by-larry-page', pub: 'Penguin Random House, 2018 (Portfolio)' },
      { title: 'Milliseconds make millions', url: 'https://web.dev/case-studies/milliseconds-make-millions', pub: 'web.dev case study (Deloitte / Google, 2020)' },
      { title: 'Vodafone: A 31% improvement in LCP increased sales by 8%', url: 'https://web.dev/case-studies/vodafone', pub: 'web.dev, 2021' },
      { title: 'How Rakuten 24\'s investment in Core Web Vitals increased revenue per visitor by 53.37% and conversion rate by 33.13%', url: 'https://web.dev/case-studies/rakuten', pub: 'web.dev' },
      { title: 'Building Evolutionary Architectures, Chapter 2: Fitness Functions', url: 'https://oreilly.com/library/view/building-evolutionary-architectures/9781492097532/ch02.html', pub: 'O\'Reilly, 2nd ed.' },
      { title: 'Goodhart\'s law', url: 'https://en.wikipedia.org/wiki/Goodhart%27s_law', pub: 'Wikipedia (cites Strathern 1997, European Review 5(3))' },
      { title: 'Milliseconds Make Millions (full report PDF)', url: 'https://www2.deloitte.com/content/dam/Deloitte/ie/Documents/Consulting/Milliseconds_Make_Millions_report.pdf', pub: 'Deloitte, 2020' },
      { title: 'The business impact of Core Web Vitals', url: 'https://web.dev/case-studies/vitals-business-impact', pub: 'web.dev' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Type of key result (KR)', '<b>Outcome</b> (return rate, conversion): what the business wants', '<b>Output</b> (ship the cache by the third quarter): easy to grade', 'Outcomes for KRs; outputs belong in the plan underneath them'],
      ['Latency metric', '<b>Server p95</b> (95th percentile measured on the server): cheap, precise, one number per tier', '<b>Real-user monitoring (RUM) p75 or p95</b> of Largest Contentful Paint (LCP) and Interaction to Next Paint (INP), the delay after a tap or click: what users feel, but noisier', 'RUM for the non-functional requirement (NFR) and the service level objective (SLO); server metrics for per-tier budgets and debugging'],
      ['Budget split', '<b>Even split</b> per tier: simple', '<b>Weighted by physics</b>: network time first, then what each tier really needs', 'Weighted, with spare time written down; revisit when a tier changes'],
      ['Evidence', '<b>Correlation</b> from dashboards: two numbers move together', '<b>Experiment</b> (A/B test, holdout group, deliberate slowdown)', 'Experiments for large bets or when the KR has many causes'],
      ['Commitment', '<b>Committed KR</b>: must hit 100%', '<b>Aspirational KR</b>: ≈ 70% is success', 'Committed for SLOs and compliance; aspirational for growth bets'],
      ['Cost KR', '<b>Total cloud bill</b>', '<b>Unit cost</b> (per order, per user)', 'Unit cost almost always: growth should not look like failure']
    ]
  },
  failures: [
    { f: 'Key results that are outputs ("launch X")', detect: 'All key results (KRs) green, business numbers flat; KRs read like a task list', fix: 'Rewrite each KR as a change in behaviour or in a business number; move tasks into the plan under it.' },
    { f: 'Non-functional requirements (NFRs) that cannot be measured ("fast", "scalable")', detect: 'No percentile, no user group, no time window. People argue about whether it is met.', fix: 'Write a quality attribute scenario with a number that defines success. Add a service level objective (SLO) or a fitness function (an automatic check).' },
    { f: 'Averages instead of percentiles', detect: 'Average latency looks fine, yet support tickets complain about slowness. Latency falls into two clusters (cache hit vs miss).', fix: 'Set 95th or 99th percentile (p95, p99) targets from real-user monitoring (RUM). Look at the full distribution, not the average.' },
    { f: 'Budget with no owners', detect: 'The target for the whole journey is missed, but every team\'s own dashboard is green.', fix: 'Keep a budget table per tier, with owners. Alert a tier when it goes over its slice.' },
    { f: 'Goodhart: gaming the stand-in number', detect: 'The measured number improves, but the KR is flat or worse. Work has moved to places nobody measures.', fix: 'Measure as close to the user as possible. Add guard metrics that must not get worse. Judge success by the KR.' },
    { f: 'Speed past the point of value', detect: 'In experiments, further latency cuts do not move the KR.', fix: 'Stop: the NFR is met. Move the investment to the next quality that is holding the KR back.' },
    { f: 'Borrowed numbers as promises', detect: 'Business case quotes "+7% per 100 ms" as a forecast for your product', fix: 'Treat industry studies as motivation only. Measure your own effect with a slowdown or speed-up experiment.' }
  ],

  interview: [
    { q: 'What is an OKR, and what makes a good key result?', a: '<p>OKR stands for objectives and key results (OKR). An <b>Objective</b> is a qualitative goal; <b>Key Results</b> are 2–5 measurable results that show it was reached. The method comes from Andy Grove at Intel; John Doerr brought it to Google in 1999 and described it in <i>Measure What Matters</i> (2018).</p><p>A good KR is an <b>outcome</b> with a baseline, target, date and data source ("7-day return 38% → 42%"), not an output ("ship the content delivery network (CDN)"). Google distinguishes <b>committed</b> KRs (expected 100%) from <b>aspirational</b> ones (≈ 70% is success).</p>', lvl: 'core' },
    { q: 'Walk me from "increase retention" to an architecture decision.', a: '<ol><li><b>Key result (KR)</b>: 7-day return rate 38 → 42%.</li><li><b>Hypothesis / journey</b>: users who wait for the feed return less; journey "open app → feed".</li><li><b>Non-functional requirement (NFR) scenario</b>: on 4G at peak, 95% of feed loads &lt; 200 ms, measured by real-user monitoring (RUM) of Largest Contentful Paint (LCP).</li><li><b>Budget</b>: edge 40, network 50, app 60, database 30, spare 20 ms.</li><li><b>Tactic</b>: edge caching of the page shell and assets, plus precomputed feeds; an architecture decision record (ADR) records the expected effect.</li><li><b>Service level objective (SLO) / fitness function</b>: journey SLO from RUM; a load test and a bundle-size check in continuous integration (CI).</li><li><b>Proof</b>: a holdout group or a deliberate-slowdown A/B test to see if latency moves returns.</li></ol>', lvl: 'core' },
    { q: 'What is the difference between an outcome and an output, and why does it matter for architects?', a: '<p>An output is something produced (a service, a migration). An outcome is a change in behaviour or a business number. Architecture work is almost always an output, so it needs an explicit link to an outcome or it is first to be cut. Framing it as "this tactic moves this non-functional requirement (NFR), which drives this key result (KR)" makes it fundable and falsifiable.</p>', lvl: 'core' },
    { q: 'You have a 200 ms p95 target and four tiers. How do you set the latency budget?', a: '<p>The target is a 95th percentile (p95): 95 of every 100 requests must finish within 200 ms. Start with physics: count network round trips. On the cache-miss path every hop costs a round-trip time (RTT), plus the secure connection setup (TLS) on new connections. Give each tier a slice based on what it needs, keep <b>10–20% slack</b> (rule of thumb), and assign an owner per tier.</p><p>Remember percentiles do not add: summing per-tier p95s is a pessimistic bound. Judge the target end to end from real-user monitoring (RUM); use tier budgets to find who is over. If the miss path cannot fit, change the shape: cache, parallelise calls, move compute to the edge, or remove a hop.</p>', fu: 'With a cache, what hit ratio do you need? (If misses exceed the target and hits fit, at least 95% hits for a p95.)', lvl: 'deep' },
    { q: 'Why does a 95% cache hit ratio matter specifically for a p95 target?', a: '<p>With bimodal latency (two clusters: fast hits and slow misses), the 95th percentile (p95) is the latency of the 95th percentile request. If more than 5% of requests miss, the 95th percentile request is a miss, so p95 equals the miss latency, however good the mean looks. So either the miss path fits under the target, or misses must be ≤ 5% (≤ 1% for p99).</p>', lvl: 'deep' },
    { q: 'A conversion KR: which NFRs and tactics would you propose for checkout?', a: '<ul><li><b>Availability</b>: a checkout service level objective (SLO) of 99.95% over 28 days, measured at the load balancer and from the client.</li><li><b>Correctness</b>: zero double charges: <b>idempotency keys</b> on payment calls so retries are safe.</li><li><b>Tactics</b>: deployment across several availability zones (multi-AZ), timeouts with retries and a circuit breaker toward the payment provider, asynchronous payment capture where the business allows.</li><li><b>Latency</b>: a 95th percentile (p95) target for the "pay" step; a slow checkout also loses sales.</li></ul><p>Tie the SLO to the key result (KR) in the review: lost conversion during incidents makes the budget real to product.</p>', lvl: 'core' },
    { q: 'How do you turn a cost objective into something architecture can act on?', a: '<p>Use <b>unit economics</b>: cost per order or per active user, from a tagged, allocated bill. A key result (KR) on the total bill punishes growth. Then find the biggest contributors per unit (often storage, egress, idle capacity) and choose tactics: caching, rightsizing, autoscaling, cheaper capacity for batch. Pair it with a latency or availability <b>guard metric</b> so cost cuts do not hurt the other KRs. See <a href="finops.html">FinOps</a>.</p>', lvl: 'core' },
    { q: 'What is Goodhart\'s law, and how do you protect OKR-driven NFRs from it?', a: '<p>Charles Goodhart (1975) observed that statistical regularities collapse once used for control; Marilyn Strathern (1997) gave the popular phrasing: "When a measure becomes a target, it ceases to be a good measure."</p><p>Protection: measure close to the user (real-user monitoring (RUM) rather than server timers), pair each target with a guard metric, review exclusions, keep the KR as the final judge, and do not tie individual pay to a single proxy.</p>', lvl: 'core' },
    { q: 'An executive quotes "every 100 ms costs 1% of sales". How do you respond?', a: '<p>That line is widely repeated but its origin is hard to trace to a primary source. Point to sourced studies instead: Akamai 2017 (up to 7% conversion per 100 ms on mobile), Deloitte for Google 2020 (0.1 s → +8.4% retail conversion), Vodafone\'s A/B test (31% better Largest Contentful Paint (LCP) → 8% more sales). Then say the honest part: <b>our</b> effect size is unknown; run a small slowdown or speed-up experiment before promising a revenue number.</p>', lvl: 'deep' },
    { q: 'What is impact mapping and where does architecture appear on the map?', a: '<p>Gojko Adzic\'s technique (2012) draws four levels: <b>Why</b> (goal), <b>Who</b> (actors), <b>How</b> (behaviour changes), <b>What</b> (deliverables). Architecture work is a "What" under a specific "How": e.g. Why = retention, Who = mobile commuters, How = open the app more often, What = edge-cached feed. Each path is a testable assumption, so you can drop deliverables whose impact does not show up.</p>', lvl: 'core' },
    { q: 'Behavioural: tell me about getting funding for an architecture investment by tying it to a business goal.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: our product page 95th percentile load time (p95) on mobile was 2.4 s; a content delivery network (CDN) and image pipeline project had been rejected twice as "tech wish list".</p><p><b>Task</b>: reframe it against the company key result (KR) "mobile conversion 2.1% → 2.4%".</p><p><b>Action</b>: I segmented real-user monitoring (RUM) data by load time and showed conversion falling in slower buckets, then ran a two-week 10% holdout with 300 ms injected delay to measure our own effect. I wrote an architecture decision record (ADR) with the latency budget per tier and a service level objective (SLO): "95% of product page Largest Contentful Paint (LCP) &lt; 1.5 s".</p><p><b>Result</b>: the holdout showed a measurable conversion drop, the project was funded the next quarter, p95 fell to 1.3 s, and the conversion KR reached 2.3%: the review credited part of it to speed.</p>', lvl: 'deep' },
    { q: 'Behavioural: describe a time a metric you were targeting was gamed or misleading.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: teams were measured on server 95th percentile latency (p95) &lt; 150 ms; dashboards were green but app-store reviews complained about slowness.</p><p><b>Task</b>: find out why and fix the incentive without blaming teams.</p><p><b>Action</b>: I compared server timings with real-user monitoring (RUM) and found work had moved to client-side fetches after first paint. I proposed changing the service level objective (SLO) to RUM Largest Contentful Paint (LCP) per journey, with server p95 kept as a per-tier budget, and added a guard metric (session length).</p><p><b>Result</b>: the honest number looked worse at first, but it pointed at two API calls that ran one after the other (a waterfall); merging them cut LCP by 35% and complaints fell.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'okr-trace.yaml: KR → NFR → tactic → SLO (reviewed in Git)',
      lang: 'yaml',
      code: `objective: "Customers come back more often"
quarter: 2026-Q1
key_results:
  - id: KR-RET-1
    metric: seven_day_return_rate
    baseline: 0.38
    target: 0.42
    kind: aspirational          # ~70% achievement counts as success
    journeys:
      - id: open-feed
        nfr:
          id: NFR-FEED-LATENCY
          scenario:
            source: returning user on 4G
            stimulus: opens the app
            environment: peak traffic
            response: feed is visible
            measure: "p95 LCP < 200 ms (RUM), 28-day window"
          latency_budget_ms: { edge: 40, network: 50, app: 60, db: 30, slack: 20 }
          tactics: [edge-cache-feed-shell, precomputed-feed]
          adr: ADR-042
          slo:
            id: SLO-FEED-LCP
            sli: "share of feed loads with LCP < 200 ms"
            objective: 0.95
            window: 28d
          fitness_functions:
            - "k6 load test: p95 < 120 ms at origin, 2x peak"
            - "bundle size < 170 KB gzip"
          guard_metrics: [session_length, crash_free_sessions]`,
      note: 'One file per KR keeps the chain reviewable. A CI check can fail the build if an SLO or ADR id is missing, turning traceability itself into a fitness function.'
    },
    {
      title: 'Spring Boot 3: latency histogram with the KR\'s SLO boundary',
      lang: 'java',
      code: `import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Duration;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

@Component
public class FeedLatency {

    private final Timer timer;

    public FeedLatency(MeterRegistry registry) {
        this.timer = Timer.builder("feed.render")
            .description("Feed render time; NFR-FEED-LATENCY / KR-RET-1")
            .tag("journey", "open-feed")
            .publishPercentileHistogram()
            // SLO buckets: le="0.06" is the app tier's budget,
            // le="0.2" the end-to-end target
            .serviceLevelObjectives(Duration.ofMillis(60), Duration.ofMillis(200))
            .minimumExpectedValue(Duration.ofMillis(1))
            .maximumExpectedValue(Duration.ofSeconds(5))
            .register(registry);
    }

    public <T> T record(Supplier<T> work) {
        return timer.record(work);
    }
}

// PromQL: share of feed renders within the 60 ms app budget (28 d)
// sum(rate(feed_render_seconds_bucket{le="0.06"}[28d]))
//   / sum(rate(feed_render_seconds_count[28d]))`,
      note: 'For built-in HTTP metrics the same is a property: <code>management.metrics.distribution.slo.http.server.requests=60ms,200ms</code>. Server metrics feed the per-tier budget; the user-facing SLO should come from RUM.'
    },
    {
      title: 'Python: latency budget check with sampled p95',
      lang: 'python',
      code: `import random
from dataclasses import dataclass

@dataclass(frozen=True)
class Tier:
    name: str
    rtt_ms: float      # network round trip to reach this tier
    server_ms: float   # median server time in this tier
    jitter: float = 0.35  # lognormal sigma

def sample_request(tiers: list[Tier], edge_hit_ms: float, hit_ratio: float) -> float:
    if random.random() < hit_ratio:
        return edge_hit_ms * random.lognormvariate(0, 0.2)
    return sum((t.rtt_ms + t.server_ms) * random.lognormvariate(0, t.jitter)
               for t in tiers)

def p(values: list[float], q: float) -> float:
    s = sorted(values)
    return s[min(len(s) - 1, int(q * len(s)))]

def check(tiers: list[Tier], target_ms: float, edge_hit_ms: float,
          hit_ratio: float, n: int = 20_000) -> None:
    lat = [sample_request(tiers, edge_hit_ms, hit_ratio) for _ in range(n)]
    p95, mean = p(lat, 0.95), sum(lat) / n
    print(f"mean {mean:.0f} ms, p95 {p95:.0f} ms, target {target_ms} ms ->",
          "OK" if p95 <= target_ms else f"over by {p95 - target_ms:.0f} ms")
    for t in tiers:
        print(f"  {t.name:<8} budget share {(t.rtt_ms + t.server_ms) / target_ms:.0%}")

if __name__ == "__main__":
    random.seed(7)
    path = [Tier("edge", 20, 5), Tier("gateway", 5, 10),
            Tier("app", 5, 110), Tier("db", 2, 25)]
    for h in (0.80, 0.95, 0.98):
        check(path, target_ms=200, edge_hit_ms=40, hit_ratio=h)`,
      note: 'Sampling (instead of adding p95s) shows the real end-to-end percentile, and why the hit ratio must clear 95% before a p95 target benefits from caching.'
    }
  ],

  related: ['quality-attributes', 'slo-error-budgets', 'finops', 'stakeholder-communication', 'socio-technical-laws', 'sd:cdn']
});
