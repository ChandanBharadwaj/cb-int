SD.register({
  slug: 'quality-attributes',
  domain: 2,
  title: 'Quality Attributes & ATAM',
  examples: 'ISO 25010, SEI ATAM',
  tagline: '"Fast, secure, scalable" is not a requirement. A <b>quality-attribute scenario</b> with a number in it is. ATAM (the Architecture Tradeoff Analysis Method) is how you find the design decisions that <b>trade one quality for another</b> before production finds them for you.',
  tldr: {
    problem: 'The people who want the system (stakeholders) ask for it to be "fast", "secure" and "highly available". Nobody can test those words, so every design looks fine on a slide. The real conflicts between them (encryption makes calls slower, caching makes data older, spare servers cost money) only show up in production.',
    idea: 'A <b>quality attribute</b> is a measurable "how well" property of a system, such as speed or security. Write each one as a six-part <b>scenario</b>: who or what acts (source), what they do (stimulus), which part of the system is hit (artifact), under what conditions (environment), what the system should do (response), and the number that proves it (<b>response measure</b>). Put the scenarios in a <b>utility tree</b> and rate each one High, Medium or Low twice: how important it is to the business, and how hard it is to achieve. Then walk the design through the ones rated High on both, written (H,H). Write down <b>risks</b>, <b>non-risks</b>, <b>sensitivity points</b> and <b>trade-off points</b>. This review is ATAM, the Architecture Tradeoff Analysis Method.',
    insight: 'ATAM does not give the design a grade. It gives a list of <b>decisions that several qualities depend on</b> (trade-off points: the decision helps one quality and hurts another) and the groups of risks they create (<b>risk themes</b>), each linked to a business goal. Most of the value comes from the conversation that forces vague wishes into precise numbers.',
    numbers: [
      { v: '9', l: 'product quality characteristics in the international standard ISO/IEC 25010:2023 (up from 8 in the 2011 edition)' },
      { v: '6', l: 'parts of a quality-attribute scenario (Bass, Clements & Kazman)' },
      { v: '9 steps', l: 'in an ATAM evaluation (Kazman, Klein & Clements, Software Engineering Institute (SEI), 2000)' }
    ]
  },

  intro: {
    what: 'Requirements come in two kinds. A <b>functional requirement</b> says <i>what</i> the system does: "a shopper can pay by card". A <b>quality attribute</b> says <i>how well</i> it does it: how fast, how often it is available, how secure, how easy to change, how cheap to run. Quality attributes are also called non-functional requirements. They shape the architecture far more than features do: two systems with the same features and different quality targets look completely different inside.<br><br>The trouble is that qualities usually arrive as adjectives: "fast", "secure", "scalable". Nobody can test an adjective, and each person means something different by it. The fix is the <b>quality-attribute scenario</b>: one sentence in six parts that turns the adjective into something you can measure. Example for "fast":<br>• <b>Source</b> (who acts): a shopper<br>• <b>Stimulus</b> (what they do): submits a checkout<br>• <b>Artifact</b> (which part is hit): the checkout API<br>• <b>Environment</b> (under what conditions): peak load, 2,000 requests per second<br>• <b>Response</b> (what should happen): the order is accepted<br>• <b>Response measure</b> (the number): 99% of requests finish within 300 ms<br><br>Once qualities have numbers, you can see that they <b>fight each other</b>. Checking every login token at a central server is good for security and bad for speed. A cache is good for speed and bad for freshness. A design decision that helps one quality and hurts another is called a <b>trade-off point</b>. A decision that one quality strongly depends on is a <b>sensitivity point</b>.<br><br>You cannot analyse every scenario, so you rank them in a <b>utility tree</b>. It starts at "utility" (overall usefulness), branches into qualities (performance, security…), then into concrete scenarios. Each scenario gets two ratings of High, Medium or Low (H, M, L): its <b>importance</b> to the business, and the <b>difficulty</b> of achieving it. Scenarios rated (H,H), important and hard, are examined first.<br><br><b>ATAM</b>, the Architecture Tradeoff Analysis Method, is a structured review built on these ideas by the Software Engineering Institute (SEI) at Carnegie Mellon University. In nine steps the business explains its goals, the architect presents the design, the group builds the utility tree, and then they walk the top scenarios through the design. The result is a list of <b>risks</b> (decisions that may cause trouble), <b>non-risks</b> (decisions judged safe, with the reason), sensitivity points and trade-off points.<br><br>Why it matters: a conflict found in a review costs a meeting. The same conflict found in production costs a rebuild. And in an interview, turning "it must be fast" into a number with a load and a condition is the clearest sign of an experienced architect.',
    analogy: {
      icon: '🚗',
      title: 'Buying a car with a real spec sheet',
      text: '"I want a safe, fast, cheap car" does not help a salesperson. "0 to 100 km/h in under 8 seconds, five-star crash rating, under 6 litres per 100 km, under 30,000" does. Now you can see the <b>trade-offs</b>: the bigger engine helps speed but hurts fuel use. That engine is a <b>trade-off point</b>. ATAM is the test drive with your whole family in the car, each person checking the thing they care about. Where the analogy breaks: cars come with spec sheets, while software qualities must be written by you, per system.'
    },
    problem: 'A payments team is told the new API must be "<b>fast and secure</b>". Nobody says what either word means.<br><br>The team takes "secure" seriously and adds three checks to every request, each one waiting for an answer before the next starts. First, both sides of every internal call prove who they are and encrypt the traffic (mutual TLS; TLS stands for Transport Layer Security). Second, every login token is checked by calling the central login server (token introspection). Third, a fraud check runs.<br><br>Then they run a load test. The slowest 1% of requests take <b>900 ms</b> or more. This number is called the 99th percentile (p99). The business, it turns out, meant "about 300 ms" when it said fast. Each security choice was reasonable alone. Together they used up three times the time the business was willing to spend, and nobody saw it, because the time limit was never written down.<br><br>With two scenarios on paper, "at 2,000 payments per second, p99 under 300 ms" and "a stolen token stops working within 5 minutes", the conflict would have been visible on day one. The question this topic answers: <b>how do you make qualities precise enough to design against, and find the conflicts before you build?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Adjectives in a slide deck',
        text: 'The requirements say "fast, secure, scalable, easy to maintain". The architect presents boxes and arrows, everyone nods, and the design is approved. <b>This works until</b> someone has to build it: each adjective means something different to each person in the room, and no test can check any of them.',
        scene: {
          nodes: [
            { id: 'biz', label: 'Product owner', sub: '"make it fast"', kind: 'person', at: [70, 0] },
            { id: 'sec', label: 'Security', sub: '"make it secure"', kind: 'person', at: [350, 0] },
            { id: 'arch', label: 'Architect', sub: 'one diagram', kind: 'person', at: [210, 110] },
            { id: 'sys', label: 'Design', sub: 'approved', kind: 'service', at: [210, 220] }
          ],
          edges: [{ from: 'biz', to: 'arch' }, { from: 'sec', to: 'arch' }, { from: 'arch', to: 'sys' }],
          flow: [['biz>arch', 'sec>arch'], 'arch>sys']
        }
      },
      {
        stage: 'breaks',
        title: 'The conflict shows up in production',
        text: 'Security adds token checks and encryption to every call between services. Each choice is reasonable alone. Together they push the slowest 1% of requests (p99) to 900 ms, far past what the business meant by "fast". <b>This is the problem:</b> two qualities were in conflict, nobody could see it without numbers, and the rework now happens after launch, when it is most expensive.',
        scene: {
          nodes: [
            { id: 'biz', label: 'Product owner', sub: 'p99 900 ms?!', kind: 'person', at: [70, 0] },
            { id: 'sec', label: 'Security', sub: 'mTLS + introspect', kind: 'person', at: [350, 0] },
            { id: 'sys', label: 'Payments API', sub: '4 sync checks', kind: 'service', at: [210, 110] },
            { id: 'user', label: 'Customers', sub: 'checkout drops', kind: 'client', at: [210, 220] }
          ],
          edges: [{ from: 'sec', to: 'sys' }, { from: 'sys', to: 'user' }, { from: 'user', to: 'biz' }],
          flow: ['sec>sys', 'sys>user', 'user>biz'],
          err: ['sys'], warn: ['biz'],
          badges: { sys: ['p99 900 ms', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Scenarios, a utility tree, then analysis',
        text: 'The team writes two scenarios: "<b>at 2,000 payments per second, p99 under 300 ms</b>" and "<b>a stolen token is useless after 5 minutes</b>". In the utility tree both are rated (High, High). Walking the design through them shows that the way tokens are checked is a <b>trade-off point</b>. So they choose signed tokens that expire after 5 minutes and can be checked locally, with no network call. <b>This is the fix because</b> the conflict is found on paper and settled on purpose. <b>Choose a lighter process</b> for a small service that is cheap to change: three scenarios and one hour are enough.',
        scene: {
          nodes: [
            { id: 'biz', label: 'Product owner', sub: 'p99 < 300 ms', kind: 'person', at: [70, 0] },
            { id: 'sec', label: 'Security', sub: 'token TTL 5 min', kind: 'person', at: [350, 0] },
            { id: 'arch', label: 'Utility tree', sub: '(H,H) first', kind: 'policy', at: [210, 110] },
            { id: 'sys', label: 'Payments API', sub: 'local JWT check', kind: 'service', at: [210, 220] }
          ],
          edges: [{ from: 'biz', to: 'arch' }, { from: 'sec', to: 'arch' }, { from: 'arch', to: 'sys' }],
          flow: [['biz>arch', 'sec>arch'], 'arch>sys'],
          ok: ['sys', 'arch'],
          badges: { arch: ['trade-off found', 'ok'] }
        }
      }
    ],
    usedBy: ['Carnegie Mellon SEI (ATAM)', 'US Department of Defense programmes', 'ISO/IEC 25010 adopters', 'Amazon Web Services (AWS) Well-Architected reviews', 'Thoughtworks (fitness functions)', 'arc42 users (quality requirements section)'],
    whenToUse: [
      'Before committing to an architecture that is <b>expensive to change</b>: a new platform, a re-platforming, a regulated or safety-relevant system',
      'When stakeholders <b>disagree</b> or speak in adjectives: scenarios force them to say what they mean in numbers',
      'When you suspect a <b>hidden conflict</b> between qualities (security vs latency, consistency vs availability, cost vs redundancy)'
    ],
    whenNot: [
      'Do not run a full multi-day ATAM on a small, easily reversible service. A one-hour review of three scenarios, or a fitness function, gives most of the value',
      'Do not treat ATAM as a pass/fail audit. It finds risks; the decisions and the follow-up are written in architecture decision records, ADRs (see <a href="rfcs-adrs.html">RFCs & ADRs</a>; RFC stands for request for comments, a written proposal)',
      'Do not stop at the review. Turn the top scenarios into automated checks (see <a href="architecture-governance.html">Architecture Governance</a>)'
    ],
    glossary: [
      { term: 'Quality attribute', def: 'A measurable property that says how well the system does its job, such as latency, availability, modifiability or security.' },
      { term: 'Functional / non-functional requirement (NFR)', def: 'Functional: what the system does. Non-functional: how well it does it. "NFR" is the common short name for a quality requirement.' },
      { term: 'Stakeholder', def: 'Anyone with an interest in the system: the business owner, users, developers, operators, security, testers.' },
      { term: 'Business driver', def: 'A business goal or constraint the system must serve, such as "double checkout volume" or "pass the payment security audit".' },
      { term: 'Quality-attribute scenario', def: 'A six-part statement (source, stimulus, artifact, environment, response, response measure) that makes a quality testable.' },
      { term: 'Response measure', def: 'The number in a scenario that says whether it was met, such as "p99 ≤ 300 ms" or "recover in ≤ 30 s".' },
      { term: 'p99 (99th percentile)', def: 'The time that 99% of requests beat. It describes the slowest 1%, which is what unhappy users feel.' },
      { term: 'Architecturally significant requirement (ASR)', def: 'A requirement that has a large effect on the architecture: if it changed, the structure would change.' },
      { term: 'Utility tree', def: 'A tree from "utility" to quality attributes to refinements to concrete scenarios, each rated by importance and difficulty.' },
      { term: '(H,H), (H,M), (M,L)…', def: 'The two ratings of a scenario: (importance to the business, difficulty to achieve), each High, Medium or Low. (H,H) scenarios are analysed first.' },
      { term: 'ATAM', def: 'Architecture Tradeoff Analysis Method: a structured, nine-step review of an architecture against its most important quality scenarios.' },
      { term: 'ISO/IEC 25010', def: 'An international standard that lists product quality characteristics. ISO is the International Organization for Standardization; IEC is the International Electrotechnical Commission.' },
      { term: 'Tactic', def: 'A design decision that influences one quality attribute response, such as caching, redundancy, or limiting access.' },
      { term: 'Sensitivity point', def: 'A property of one or more components that is critical for achieving a particular quality response.' },
      { term: 'Trade-off point', def: 'A property that is a sensitivity point for more than one attribute, improving one while hurting another.' },
      { term: 'Risk / non-risk', def: 'A risk is a design decision that may cause a problem for a quality. A non-risk is a decision that was examined and judged safe, with the reason written down.' },
      { term: 'Risk theme', def: 'A group of related risks summed up in one sentence and linked to the business goal it threatens.' },
      { term: 'ADR (architecture decision record)', def: 'A short document that records one decision, the options considered and what was given up.' },
      { term: 'Fitness function', def: 'An automated, objective check of an architectural characteristic that runs continuously, for example in CI.' },
      { term: 'CI (continuous integration)', def: 'The automatic build that compiles and tests every code change.' },
      { term: 'JWT (JSON Web Token) and TTL (time to live)', def: 'A JWT is a signed login token that a service can check by itself. Its TTL is how long it stays valid before a new one is needed.' },
      { term: 'PCI DSS', def: 'Payment Card Industry Data Security Standard (PCI DSS): the security rules every company that handles card data must pass an audit against.' },
      { term: 'RTO / RPO', def: 'Recovery time objective: how long you may be down after a failure. Recovery point objective: how much recent data you may lose.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Qualities are scenarios, not adjectives</b>: every important quality has at least one six-part scenario with a response measure',
      '<b>Rank before you analyse</b>: rate scenarios by business importance and by how hard they are to achieve, and analyse the (H,H) ones first',
      '<b>Trace to business goals</b>: each scenario says which business driver it serves, so trade-offs can be argued in business terms',
      '<b>Name the tactic</b>: for each top scenario, say which design decision (tactic) achieves the response, and what it costs elsewhere',
      '<b>Record sensitivity and trade-off points explicitly</b>, with the attributes they touch and the direction of each effect',
      '<b>Close the loop</b>: risks become work items or architecture decision records (ADRs); top scenarios become fitness functions or service level objectives (SLOs), which are measurable targets you promise to keep'
    ],
    nonFunctional: [
      '<b>Testability of requirements</b>: 100 % of scenarios rated High importance have a numeric response measure',
      '<b>Coverage</b>: every business driver maps to ≥ 1 scenario; every scenario to a driver',
      '<b>Review cost</b>: lightweight review in hours, full ATAM in days (SEI describes phase 1 and phase 2 as on-site meetings over several days)',
      '<b>Risk yield</b>: findings arrive before the design is frozen, when a change costs a meeting rather than a migration',
      '<b>Decision confidence</b>: each trade-off point has an owner and an ADR that names what was given up',
      '<b>Continuous verification</b>: top scenarios run as automated checks on every build or in production monitoring'
    ],
    outOfScope: [
      '<b>Adjective non-functional requirements (NFRs)</b>: "fast", "scalable", "user-friendly" with no number and no condition',
      '<b>Everything is High</b>: a utility tree where every scenario is (H,H) ranks nothing',
      '<b>Audit theatre</b>: an evaluation that grades the architect instead of finding risks',
      '<b>One-off review</b>: scenarios analysed once, never re-checked as the system evolves',
      '<b>Checklist without context</b>: copying a generic ISO list without asking which qualities this business needs'
    ]
  },

  calculator: {
    intro: 'This models the <b>size and cost of a review</b>. A group has written scenarios and rated each one twice, High, Medium or Low: importance to the business first, difficulty second. (H,H) means important <i>and</i> hard. You set how many scenarios there are, what share landed in the top groups, how long the group spends on each, and who is in the room. The model shows how many scenarios you will really analyse and what that costs. Look at the last row, <b>Ranking health</b>: it tells you whether the group has truly prioritised. Try this: raise the (H,H) share above 30% and watch it turn into a warning. If everything is top priority, nothing is.',
    inputs: [
      { id: 'n', label: 'Scenarios in the utility tree', help: 'How many quality scenarios the group has written down in total.', min: 5, max: 120, value: 40 },
      { id: 'hh', label: 'Share rated (H,H): important and hard', help: 'High importance, High difficulty. These are always analysed. A small share (roughly 10–30%) means real priorities were set.', min: 0, max: 60, value: 15, unit: '%' },
      { id: 'hm', label: 'Share rated (H,M) or (M,H): next in line', help: 'High on one rating and Medium on the other. Analysed after the (H,H) ones, if time allows.', min: 0, max: 60, value: 25, unit: '%' },
      { id: 'min', label: 'Minutes spent analysing one scenario', help: 'Time for the group to walk one scenario through the design and note risks. 30 minutes is a rule of thumb.', min: 10, max: 90, step: 5, value: 30, unit: 'min' },
      { id: 'ppl', label: 'People in the room', help: 'Architects, developers, operators, business. More people see more risks and cost more hours.', min: 3, max: 25, value: 10 },
      { id: 'rate', label: 'Cost of one person for one hour', help: 'Salary plus overheads (the "loaded" cost). Used only to turn hours into money.', min: 50, max: 250, step: 10, value: 120, unit: '$' }
    ],
    outputs: [
      { label: '(H,H) scenarios: analyse all of these', help: 'Total scenarios × the (H,H) share. This is the must-do list.', f: (v) => Math.round(v.n * v.hh / 100) },
      { label: '(H,M)/(M,H) scenarios: analyse if time allows', help: 'Total scenarios × the second share. This is the next-in-line list.', f: (v) => Math.round(v.n * v.hm / 100) },
      { label: 'Meeting hours to analyse both groups', help: 'Scenarios in both lists × minutes per scenario. This is how long the room is booked.', f: (v) => (Math.round((Math.round(v.n * v.hh / 100) + Math.round(v.n * v.hm / 100)) * v.min / 6) / 10) + ' h' },
      { label: 'Person-hours of analysis', help: 'Meeting hours × people in the room: the total working time used.', f: (v) => Math.round((Math.round(v.n * v.hh / 100) + Math.round(v.n * v.hm / 100)) * v.min / 60 * v.ppl) },
      { label: 'Cost of the analysis sessions', help: 'Person-hours × cost per hour. Compare it with the cost of rebuilding after a missed risk.', f: (v) => '$' + Math.round((Math.round(v.n * v.hh / 100) + Math.round(v.n * v.hm / 100)) * v.min / 60 * v.ppl * v.rate).toLocaleString('en-US') },
      { label: 'Ranking health', help: 'A check on the ratings themselves. ✓ is good: a short top list. ⚠ is bad: more than 30% rated (H,H) means the group avoided choosing.', f: (v) => v.hh > 30 ? '⚠ too many (H,H): ranking is not discriminating' : v.hh + v.hm === 0 ? '⚠ nothing is important?' : '✓ a short, sharp top of the list' }
    ],
    note: '<b>How the numbers are worked out.</b> The two shares are applied to the total to get the two lists. Their sum, times the minutes per scenario, gives the meeting hours. Hours times people gives person-hours, and that times the hourly cost gives money. The ratings are ordered labels (High, Medium, Low), not measurements. The 30 minutes per scenario and the cost per hour are <em>rules of thumb / estimates</em>, not SEI figures. <b>What to notice:</b> with the defaults, 16 scenarios take one 8-hour day for 10 people, about $9,600. That is small next to the cost of rebuilding. Analyse every (H,H), then (H,M) and (M,H) while time allows; scenarios of low importance are usually only recorded. If more than about a third are (H,H), ask the group: "if we could only meet five of these, which five?"'
  },

  api: [
    { m: 'YAML', p: 'QAS-PERF-01: checkout latency under peak', d: 'The id reads: QAS (quality-attribute scenario), PERF (performance), number 01. The six parts: <b>source</b> (shoppers), <b>stimulus</b> (2,000 checkout requests per second), <b>artifact</b> (checkout API + payment adapter), <b>environment</b> (normal operation, at the Black Friday peak), <b>response</b> (order accepted), <b>response measure</b> (99% of requests within 300 ms, written p99 ≤ 300 ms; errors ≤ 0.1 %). Plus the business driver, importance and difficulty.' },
    { m: 'DOC', p: 'Utility tree', d: 'Root "utility" → quality attributes (performance, availability, security, modifiability…) → refinements (latency, throughput, data confidentiality…) → concrete scenarios, each tagged <b>(importance, difficulty)</b> as H/M/L.' },
    { m: 'DOC', p: 'Business-drivers presentation (ATAM step 2)', d: 'Goals, constraints, stakeholders, and the qualities that matter most, presented by the project or business lead. Every scenario must trace back to something said here.' },
    { m: 'DOC', p: 'Analysis of architectural approaches', d: 'Per (H,H) scenario: the approaches and tactics used, the <b>risks</b>, <b>non-risks</b>, <b>sensitivity points</b> and <b>trade-off points</b>, and the reasoning or measurement behind each.' },
    { m: 'DOC', p: 'ATAM outputs and risk themes', d: 'The final report: the ranked scenarios, the analysis, and <b>risk themes</b> (groups of related risks) each linked to the business drivers they threaten.' },
    { m: 'ADR', p: 'ADR-031: local JWT validation over token introspection', d: 'Records a trade-off point. Services check the signed login token (JWT) themselves and no longer call the login server on every request. Latency and availability improve. The cost: a cancelled token keeps working until it expires, up to its time to live (TTL). The record names the scenarios affected and what would make you revisit the decision.' }
  ],

  dataModel: [
    { name: 'qa_scenario', store: 'Postgres / repo YAML', fields: [['id', 'text', 'pk'], ['attribute', 'text', 'idx'], ['refinement', 'text'], ['source', 'text'], ['stimulus', 'text'], ['artifact', 'text'], ['environment', 'text'], ['response', 'text'], ['measure', 'text'], ['importance', 'enum (H|M|L)', 'idx'], ['difficulty', 'enum (H|M|L)', 'idx'], ['driver_id', 'text', 'fk']], note: 'One row per scenario. <code>measure</code> must be numeric for any scenario rated High importance.' },
    { name: 'design_decision', store: 'Postgres / ADR log', fields: [['id', 'text', 'pk'], ['title', 'text'], ['tactic', 'text'], ['adr', 'text']], note: 'The architectural approaches and tactics identified in ATAM step 4.' },
    { name: 'decision_effect', store: 'Postgres', fields: [['decision_id', 'text', 'pk'], ['scenario_id', 'text', 'pk'], ['effect', 'enum (+|−)'], ['kind', 'enum (sensitivity|tradeoff)', 'idx']], note: 'A decision touching one attribute is a sensitivity point; one that helps some attributes and hurts others is a trade-off point.' },
    { name: 'finding', store: 'Postgres / backlog', fields: [['id', 'uuid', 'pk'], ['kind', 'enum (risk|non_risk)', 'idx'], ['scenario_id', 'text', 'fk'], ['decision_id', 'text', 'fk'], ['theme', 'text', 'idx'], ['owner', 'text'], ['status', 'enum']], note: 'Risks are grouped into risk themes and become backlog items; non-risks document why a decision is safe.' }
  ],

  architecture: {
    title: 'From business goals to risk themes (ATAM)',
    nodes: [
      { id: 'biz', label: 'Business drivers', sub: 'goals · constraints', kind: 'person', wide: [100, 90], tall: [70, 0], tip: 'ATAM step 2: the project or business lead presents goals, constraints and the most important qualities.' },
      { id: 'stk', label: 'Stakeholders', sub: 'ops · security · users', kind: 'team', wide: [100, 330], tall: [350, 0], tip: 'Phase 2 widens the room: developers, operators, testers, users. They brainstorm and vote on scenarios (step 7).' },
      { id: 'arc', label: 'Architect', sub: 'presents design', kind: 'person', wide: [100, 210], tall: [210, 0], tip: 'ATAM step 3: the architect presents the architecture at the level of detail needed to analyse it.' },
      { id: 'appr', label: 'Approaches', sub: 'styles · tactics', kind: 'service', wide: [310, 210], tall: [70, 110], tip: 'ATAM step 4: the evaluators list the architectural approaches and tactics in use, without analysing them yet.' },
      { id: 'tree', label: 'Utility tree', sub: '(importance, difficulty)', kind: 'policy', wide: [310, 90], tall: [210, 110], tip: 'ATAM step 5: utility → attributes → refinements → scenarios, each rated H/M/L for importance and difficulty.' },
      { id: 'brain', label: 'Scenario vote', sub: 'brainstorm + rank', kind: 'queue', wide: [310, 330], tall: [350, 110], tip: 'ATAM step 7: a larger group brainstorms scenarios and votes. Results are compared with the utility tree.' },
      { id: 'ana', label: 'Analysis', sub: 'steps 6 and 8', kind: 'compute', wide: [520, 210], tall: [210, 220], tip: 'Walk each high-priority scenario through the approaches: how is the response achieved, what is it sensitive to?' },
      { id: 'sens', label: 'Sensitivity pts', sub: 'one attribute', kind: 'store', wide: [720, 90], tall: [70, 330], tip: 'Properties critical for one quality response, e.g. the cache TTL decides freshness.' },
      { id: 'trade', label: 'Trade-off pts', sub: 'several attributes', kind: 'store', wide: [720, 210], tall: [210, 330], tip: 'Sensitivity points for more than one attribute, e.g. encryption: security up, latency down.' },
      { id: 'risk', label: 'Risks / non-risks', sub: 'with rationale', kind: 'store', wide: [720, 330], tall: [350, 330], tip: 'Risks: decisions that may cause problems for a quality. Non-risks: decisions judged safe, with the reason.' },
      { id: 'theme', label: 'Risk themes', sub: 'step 9 report', kind: 'policy', wide: [900, 210], tall: [105, 440], tip: 'Related risks grouped into themes and tied back to the business drivers they threaten.' },
      { id: 'ff', label: 'ADRs + fitness fns', sub: 'keep it true', kind: 'compute', wide: [900, 330], tall: [315, 440], tip: 'After the review: decisions recorded in ADRs, top scenarios turned into automated checks and SLOs.' }
    ],
    edges: [
      { from: 'biz', to: 'tree' },
      { from: 'arc', to: 'appr' },
      { from: 'stk', to: 'brain' },
      { from: 'tree', to: 'ana' },
      { from: 'appr', to: 'ana' },
      { from: 'brain', to: 'ana' },
      { from: 'ana', to: 'sens' },
      { from: 'ana', to: 'trade' },
      { from: 'ana', to: 'risk' },
      { from: 'trade', to: 'theme' },
      { from: 'risk', to: 'theme' },
      { from: 'theme', to: 'ff' },
      { from: 'brain', to: 'tree', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'phase1', title: 'The review, part 1: from business goals to the first risk', tone: 'info',
      steps: [
        { text: 'ATAM step 2. The business lead states the goals: <b>double checkout volume</b> by next year, and pass the audit against the card-industry security standard (<b>PCI DSS</b>). These are the <b>business drivers</b>. Every quality scenario must trace back to one of them.', flow: ['biz>tree'], badges: { biz: '2 drivers' } },
        { text: 'Steps 3 and 4. The architect presents the design, and the reviewers list the main design choices without judging them yet: a <b>cache</b> for the product catalogue, signed login tokens (<b>JWT</b>), order events sent <b>asynchronously</b> (handled later, not waited for), and a database with one active copy and one standby.', flow: ['arc>appr'], badges: { appr: '4 approaches' } },
        { text: 'Step 5, the utility tree. Performance → latency → "the slowest 1% of requests within 300 ms (p99 ≤ 300 ms) at 2,000 requests per second" is rated <b>(H,H)</b>: important and hard. Modifiability → "add a payment provider in ≤ 2 weeks" is rated (M,L): fairly important, easy. <b>This is the right way to state qualities:</b> a number, a load and a rank.', status: 'correct', nodes: ['tree'], badges: { tree: ['12 scenarios · 3 (H,H)', 'info'] } },
        { text: 'Step 6. Walk each (H,H) scenario through the design. The standby database needs about a minute to take over. But one scenario demands 99.95 % availability, which allows only about 22 minutes of downtime a month. So every database failure uses a visible part of that allowance, and a switch-over that goes badly can use all of it. This is recorded as a <b>risk</b>.', status: 'problem', flow: ['tree>ana', 'appr>ana', 'ana>risk'], warn: ['risk'], badges: { risk: ['failover ≈ 60 s', 'warn'] } },
        { text: 'The result of part 1: a ranked list of scenarios and the first risks, found <b>on paper</b>. <b>Choose this small-group pass</b> (architect, leads and reviewers) for any design that is costly to change. For a small service, do the same in one hour with three scenarios.', status: 'choose', nodes: ['tree', 'risk'], badges: { tree: ['rank, then analyse', 'info'] } }
      ]
    },
    {
      id: 'vague', title: 'Turning "it must be fast" into something testable', tone: 'ok',
      steps: [
        { text: 'The requirement says "<b>fast</b>". <b>This is the problem:</b> nobody can test it. Ask four questions: fast <i>for whom</i>, doing <i>what</i>, under <i>which load</i>, and <i>measured how</i>?', status: 'problem', nodes: ['biz'], labels: { biz: { label: 'Requirement', sub: '"must be fast"' } }, warn: ['biz'] },
        { text: 'The six parts. Source: a shopper. Stimulus: submits a checkout. Artifact: the checkout API. Environment: <b>peak load</b>, 2,000 requests per second. Response: the order is accepted. Response measure: <b>p99 ≤ 300 ms</b>. Now a load test can pass or fail it.', status: 'fix', flow: ['biz>tree'], labels: { biz: { label: 'Requirement', sub: 'six parts' } }, badges: { tree: 'QAS-PERF-01' } },
        { text: 'Add the condition people forget: a bad day. During a <b>database switch-over</b>, p99 ≤ 2 s and no order lost. It is the same quality under a different condition, and it pushes the design in a different direction.', status: 'fix', nodes: ['tree'], badges: { tree: ['+ degraded mode', 'info'] } },
        { text: 'Rate it (H,H) and pass it to the analysis. Later it becomes a <b>fitness function</b>: an automatic load test in the build (continuous integration, CI) that fails when p99 goes above 300 ms. The number stays true long after the review.', status: 'correct', flow: ['tree>ana'], ok: ['tree'], badges: { ff: ['Gatling p99 check', 'ok'] }, nodes: ['ff'], tone: 'ok' },
        { text: '<b>Always choose a six-part scenario</b> for a quality the business cares about. <b>An adjective is acceptable</b> only for things nobody will ever check. If you cannot name the number, you have found the first question to ask the business.', status: 'choose', nodes: ['biz', 'tree'], badges: { tree: ['number + condition', 'info'] } }
      ]
    },
    {
      id: 'tradeoff', title: 'Two qualities collide: how login tokens are checked', tone: 'warn',
      steps: [
        { text: 'Two scenarios are both rated (H,H): "p99 ≤ 300 ms at peak" (speed) and "a cancelled login stops working within <b>60 s</b>" (security).', nodes: ['tree'], badges: { tree: '2 × (H,H)' } },
        { text: 'The current design: on every request, the service asks the central login server whether the token is still valid (token introspection). A cancelled token stops working at once, which is good. But every request now makes one more network call, and <b>if the login server is down, everything is down</b>.', status: 'problem', flow: ['appr>ana'], labels: { appr: { label: 'Token introspect', sub: 'per request' } }, warn: ['ana'] },
        { text: 'The analysis shows one decision moving <b>security up</b> and <b>speed and availability down</b>. A decision that pulls qualities in opposite directions is a <b>trade-off point</b>. It is not a mistake. It is a choice that someone must make on purpose.', status: 'tradeoff', flow: ['ana>trade'], warn: ['trade'], badges: { trade: ['security ↑ latency ↓', 'warn'] }, tone: 'warn' },
        { text: 'The options: check signed tokens (JWT) locally and let them expire quickly, so a cancelled token works until it expires. Or keep the central check and remember each answer for a short time. The team picks a <b>JWT valid for 5 minutes</b> and writes an architecture decision record (ADR) that names what it gave up: the 60-second target is now 5 minutes, agreed with security.', status: 'fix', flow: ['trade>theme', 'theme>ff'], ok: ['ff'], badges: { ff: ['ADR-031', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose the local check</b> when speed and availability matter more and a few minutes of delay in cancelling access is acceptable, as for shopping. <b>Choose the central check on every request</b> when access must stop at once, as for bank administration, and accept the slower, more fragile path. Either way, write the choice down.', status: 'choose', nodes: ['trade', 'ff'], badges: { trade: ['decide on purpose', 'info'] } }
      ]
    },
    {
      id: 'skipped', title: 'No review at all: production finds the risk', tone: 'err',
      steps: [
        { text: 'Under schedule pressure the team <b>skips the review</b>. The requirements say "highly available". The design has one main database that copies its data to a second one a moment <i>after</i> confirming each write (asynchronous replication), and a person must switch over by hand.', status: 'wrong', nodes: ['arc', 'appr'], labels: { appr: { label: 'Async replica', sub: 'manual failover' } }, hidden: ['tree', 'brain'] },
        { text: 'Nobody wrote the scenario "the main database fails at peak: recover in ≤ 30 s and lose 0 orders". So nobody checked how long the switch-over takes or how far the copy lags behind.', status: 'wrong', nodes: ['ana'], err: ['ana'], badges: { ana: ['never analysed', 'err'] }, hidden: ['tree', 'brain'], tone: 'err' },
        { text: 'On the busiest day the main database dies. The manual switch-over takes <b>40 minutes</b>. Orders confirmed in the last seconds before the crash had not been copied yet, so they are lost.', status: 'wrong', nodes: ['risk'], err: ['risk', 'biz'], badges: { risk: ['RTO 40 min · data loss', 'err'] }, hidden: ['tree', 'brain'], tone: 'err' },
        { text: 'The repair now costs a migration, not a meeting. A one-hour scenario review would have turned "highly available" into two numbers: the recovery time objective (RTO, how long you may be down) and the recovery point objective (RPO, how much data you may lose). The <b>risk</b> would have been visible on paper.', status: 'fix', flow: ['ana>risk', 'risk>theme'], ok: ['theme'], badges: { theme: ['post-mortem theme', 'ok'] } },
        { text: '<b>Skipping the review is acceptable</b> only for a throwaway experiment. <b>For anything customers will depend on</b>, choose at least a one-hour review of the top three scenarios. It is the cheapest insurance in the project.', status: 'choose', nodes: ['ana', 'risk'], badges: { ana: ['1 hour minimum', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'The review, part 2: 20 people and 60 scenarios', tone: 'warn',
      steps: [
        { text: 'ATAM step 7. A wider group joins: operators, testers, support, security. They brainstorm scenarios. <b>60 arrive</b>, many of them duplicates and many vague. Too many to analyse.', status: 'problem', flow: ['stk>brain'], warn: ['brain'], badges: { brain: ['60 raw', 'warn'] }, tone: 'warn' },
        { text: 'Merge the duplicates, then <b>vote</b>. Each person gets a limited number of votes (often about 30 % of the number of scenarios, rounded), so they must choose. The winners are compared with the utility tree from part 1.', status: 'fix', flow: ['brain>tree'], badges: { tree: '7 new (H,·)' } },
        { text: 'Some winners were not in the tree. That is a finding in itself: the architect and the wider group saw the system differently. Add them to the tree as <b>new scenarios</b>.', status: 'correct', nodes: ['tree'], ok: ['tree'], badges: { tree: ['tree updated', 'ok'] } },
        { text: 'Step 8: analyse only the newly important scenarios. Step 9: present the <b>risk themes</b>, each one a group of related risks tied to a business goal. For example: "single points of failure in the data layer threaten the growth goal".', status: 'correct', flow: ['tree>ana', ['ana>trade', 'ana>risk'], 'risk>theme'], badges: { theme: ['3 risk themes', 'info'] } },
        { text: '<b>Choose the full two-part ATAM</b>, with the wide group, for a platform, a regulated system or anything very costly to reverse: it takes days and many people. <b>Choose the small review</b> for everything else. Running the full method on a small service is wasted effort.', status: 'choose', nodes: ['stk', 'theme'], badges: { theme: ['match effort to stakes', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Two things are not optional at any size: write the top qualities as <b>scenarios with numbers</b>, and <b>rank</b> them. What you choose is how much review to put on top. Ask: <b>how expensive is this design to change later?</b>', status: 'choose', flow: ['biz>tree'], badges: { tree: ['always: numbers + rank', 'info'] } },
        { text: '<b>Cheap to change</b> (one small service): choose a <b>one-hour review</b> of the three most important scenarios. A full ATAM here costs more than the risks it removes.', status: 'correct', flow: ['tree>ana', 'appr>ana'], ok: ['ana'], labels: { ana: { label: 'Mini-ATAM', sub: '1–2 h, (H,H) only' } }, tone: 'ok' },
        { text: '<b>Expensive to change</b> (a platform, a regulated system, a core data store): choose the <b>full ATAM</b> with the wider group. Days of review are small next to a rebuild.', status: 'correct', flow: ['stk>brain', 'brain>ana', ['ana>trade', 'ana>risk'], 'risk>theme'], ok: ['theme'], badges: { theme: ['risk themes', 'ok'] }, tone: 'ok' },
        { text: '<b>A system that keeps changing</b>: add <b>fitness functions</b>. Turn each (H,H) scenario into an automatic check, so the result of the review stays true after the next hundred changes.', status: 'correct', flow: ['theme>ff'], ok: ['ff'], badges: { ff: ['checked on every build', 'ok'] }, tone: 'ok' },
        { text: '<b>When two qualities collide</b>: do not hunt for a design with no trade-off. Name the trade-off point, let the business driver decide which quality wins, and record what you gave up in an ADR.', status: 'tradeoff', nodes: ['trade', 'biz'], warn: ['trade'], badges: { trade: ['name it, own it', 'warn'] } },
        { text: '<b>Never:</b> approve a design on adjectives, rate every scenario (H,H), or use the review to grade the architect. Each of these keeps the meeting and removes its value.', status: 'wrong', nodes: ['tree', 'ana'], err: ['tree'], badges: { tree: ['no adjectives', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are deciding <b>how much architecture review</b> a new design should get. Set what the business cares about most, how thorough the review is, how expensive the design would be to change later, and how many of your quality scenarios have a real number in them. Then read the meters and the verdict. <b>A longer, greener bar is better</b> on every meter. The values are <em>illustrative</em> estimates; the direction of each change is the point.',
    meterHelp: {
      'Risks found before build': 'Share of the serious design risks that the review finds while they are still cheap to fix. Higher is better.',
      'Cost of review': 'Working days the review uses, counted over everyone taking part. A longer bar means a cheaper review, which is better.',
      'Schedule impact': 'Calendar time the review adds before building starts. A longer bar means less delay, which is better.',
      'Decision confidence': 'How sure you can be that the design meets its quality targets and that its trade-offs were chosen on purpose. Higher is better.',
      'Late-rework exposure': 'How much expensive rebuilding you risk after launch because of risks nobody found. A longer bar means less exposure, which is better.',
      'Fit to driver': 'How well this amount of review suits what the business cares about most. Higher is better.'
    },
    controls: [
      { id: 'driver', label: 'What the business cares about most', hint: 'The dominant business driver. It decides which qualities matter and how much review time is worth spending.', type: 'seg', value: 'scale', options: [
        { v: 'ttm', l: 'Time to market', hint: 'Shipping soon matters most. A heavy review costs calendar time you do not have, so keep it short.' }, { v: 'scale', l: 'Scalability', hint: 'Handling growth and peak load matters most. Scenarios need a load number and must be analysed, or the peak will find the limits.' }, { v: 'sec', l: 'Security', hint: 'Protecting data matters most. Needs a thorough review, because security choices often cost speed and ease of use.' }, { v: 'cost', l: 'Cost', hint: 'A low running cost matters most. A modest review pays for itself; a very large one may not.' }] },
      { id: 'rigor', label: 'How thorough the review is', hint: 'How much effort you spend checking the design against its quality scenarios before building.', type: 'seg', value: 'light', options: [
        { v: 'none', l: 'None', hint: 'Build straight from the diagram. Costs nothing now. Almost every risk is found later, in production.' }, { v: 'light', l: 'Lightweight review', hint: 'One or two hours on the few (H,H) scenarios with the key people. Cheap and quick; finds the big risks and misses some.' }, { v: 'atam', l: 'Full ATAM', hint: 'The complete nine-step method over several days with a wide group. Finds the most risks. Costs the most time and people.' }, { v: 'ff', l: 'Review + fitness functions', hint: 'A lightweight review, plus automatic checks that keep testing the top scenarios on every build. Finds a little less up front; the results stay true as the system changes.' }] },
      { id: 'reversible', label: 'Cost to change the design later', hint: 'If the design turns out wrong, how expensive is it to fix? The more expensive, the more review is worth it.', type: 'seg', value: 'mid', options: [
        { v: 'low', l: 'Low (one service)', hint: 'One small service that one team can rewrite in weeks. A mistake is cheap.' }, { v: 'mid', l: 'Medium', hint: 'Several services or a shared data model. A mistake costs months.' }, { v: 'high', l: 'High (platform / regulated)', hint: 'A platform many teams build on, or a system under legal rules. A mistake costs a migration or a failed audit.' }] },
      { id: 'measured', label: 'Scenarios that have a number in them', hint: 'Share of your quality scenarios with a response measure such as "p99 ≤ 300 ms", as opposed to an adjective such as "fast". Higher is better: a review cannot check an adjective.', type: 'range', min: 0, max: 100, step: 10, value: 50, fmt: (v) => v + ' %' }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0.05, Math.min(1, x));
      const R = { none: 0, light: 1, atam: 2, ff: 1.5 }[s.rigor];
      const rev = { low: 0, mid: 1, high: 2 }[s.reversible];
      const m = s.measured / 100;
      // share of serious design risks found before build (illustrative)
      let found = { none: 0.1, light: 0.45, atam: 0.75, ff: 0.6 }[s.rigor] * (0.5 + 0.5 * m);
      if (s.driver === 'sec' && s.rigor === 'light') found -= 0.05;
      const costD = { none: 0, light: 2, atam: 12, ff: 6 }[s.rigor];            // person-days, estimate
      const sched = { none: 0, light: 0.5, atam: 3, ff: 2 }[s.rigor] + (s.driver === 'ttm' && s.rigor === 'atam' ? 1 : 0);
      let conf = 0.2 + found * 0.7 + (s.rigor === 'ff' ? 0.1 : 0);
      const late = (1 - found) * (0.3 + 0.35 * rev);
      const fit = { ttm: R <= 1 ? 0.85 : 0.4, scale: R >= 1 ? 0.8 : 0.3, sec: R >= 1.5 ? 0.85 : R === 1 ? 0.55 : 0.2, cost: R === 1 || R === 1.5 ? 0.8 : R === 2 ? 0.5 : 0.4 }[s.driver];
      const over = (s.rigor === 'atam' && rev === 0);
      const under = (R <= 1 && rev === 2) || (s.rigor === 'none' && rev >= 1);

      const metrics = [
        { k: 'Risks found before build', v: '≈ ' + Math.round(found * 100) + ' %', s: clamp(found) },
        { k: 'Cost of review', v: costD === 0 ? 'none' : '≈ ' + costD + ' person-days', s: clamp(1 - costD / 14) },
        { k: 'Schedule impact', v: sched === 0 ? 'none' : '+' + sched + ' wk', s: clamp(1 - sched / 4.5) },
        { k: 'Decision confidence', v: conf > 0.7 ? 'high: trade-offs named' : conf > 0.45 ? 'medium' : 'low: adjectives only', s: clamp(conf) },
        { k: 'Late-rework exposure', v: late > 0.5 ? 'high' : late > 0.25 ? 'medium' : 'low', s: clamp(1 - late) },
        { k: 'Fit to driver', v: { ttm: 'ship fast', scale: 'prove the peak', sec: 'prove the threat model', cost: 'spend review where it pays' }[s.driver], s: clamp(fit) }
      ];
      const notes = [];
      if (m < 0.5) notes.push('Fewer than half the scenarios have a number. Analysis on adjectives finds fewer risks: a review cannot check "fast".');
      if (s.rigor === 'ff') notes.push('Fitness functions keep the top scenarios true <b>after</b> the review: a load test asserting p99, an ArchUnit rule, a cost budget in CI.');
      if (s.rigor === 'atam') notes.push('Full ATAM as the Software Engineering Institute (SEI) describes it: phase 1 with the architect and leads, phase 2 with the wider stakeholder group, then a written report of risks, sensitivity and trade-off points, and risk themes.');
      if (s.driver === 'sec') notes.push('For security, pair scenarios with a <b>threat model</b>, for example the checklist of six kinds of threat called Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege (STRIDE). Many security risks are trade-off points against latency and usability.');
      if (s.driver === 'ttm' && s.rigor === 'atam') notes.push('A full ATAM on a time-to-market product may cost more calendar time than the risks it removes. A mini-ATAM over the 3–5 (H,H) scenarios is usually enough.');
      if (s.driver === 'scale') notes.push('Scalability scenarios need an <b>environment</b> (normal, peak, degraded) and a load number, or they cannot be tested.');
      if (s.driver === 'cost') notes.push('Treat run cost as a quality attribute: write a scenario ("cost per 1,000 orders ≤ $0.40 at 2× load") and track it as a fitness function.');

      let verdict;
      if (under && rev === 2) verdict = '❌ <b>Bad for a design that is expensive to change.</b> With this little review, most serious risks stay hidden until production, and fixing one there costs far more than a few days of evaluation. <b>To fix it:</b> choose "Full ATAM" or "Review + fitness functions".';
      else if (s.rigor === 'none') verdict = '⚠ <b>Bad for anything customers will depend on.</b> No review is acceptable only for a throwaway experiment. <b>To fix it:</b> choose "Lightweight review" and go through at least the top three scenarios.';
      else if (over) verdict = '⚠ <b>Too much process for a design that is cheap to change.</b> A multi-day ATAM costs more than rewriting the service would. <b>To fix it:</b> choose "Lightweight review" or "Review + fitness functions".';
      else if (m < 0.3) verdict = '⚠ <b>The review has little to work with.</b> Fewer than 30% of the scenarios have a number, and nobody can check an adjective. <b>To fix it:</b> raise "Scenarios that have a number in them" before spending more on reviews.';
      else if (s.rigor === 'ff' || (s.rigor === 'atam' && rev === 2)) verdict = '✅ <b>Good: the effort matches what is at stake.</b> The trade-offs are named and recorded' + (s.rigor === 'ff' ? ', and automatic checks keep the top scenarios true as the system changes. Right for a system that will keep evolving.' : ', and the wide review suits a design this expensive to change. Add fitness functions afterwards so the result does not go out of date.');
      else verdict = '👍 <b>Reasonable for this design.</b> The amount of review is in proportion to the cost of a mistake. <b>To make it last:</b> choose "Review + fitness functions", so the (H,H) scenarios are checked automatically after the review.';

      const lbl = { none: { label: 'No review', sub: 'skipped' }, light: { label: 'Mini-ATAM', sub: '1–2 h, (H,H) only' }, atam: { label: 'Analysis', sub: 'full ATAM, 2 phases' }, ff: { label: 'Analysis', sub: 'review + CI checks' } }[s.rigor];
      const flow = s.rigor === 'none' ? ['arc>appr'] : s.rigor === 'atam' ? ['biz>tree', 'stk>brain', ['tree>ana', 'appr>ana', 'brain>ana'], ['ana>trade', 'ana>risk'], 'risk>theme'] : ['biz>tree', ['tree>ana', 'appr>ana'], ['ana>trade', 'ana>risk'], 'risk>theme', 'theme>ff'];
      return {
        metrics, verdict, notes, flow,
        labels: { ana: lbl, biz: { label: 'Business drivers', sub: { ttm: 'ship by quarter 2', scale: '10× peak', sec: 'PCI / threat model', cost: 'unit cost' }[s.driver] } },
        hide: s.rigor === 'atam' ? [] : ['stk', 'brain'].concat(s.rigor === 'ff' ? [] : ['ff']),
        err: s.rigor === 'none' ? ['ana'] : [],
        warn: under ? ['risk'] : over ? ['ana'] : [],
        ok: s.rigor === 'ff' ? ['ff'] : [],
        badges: { risk: [Math.round(found * 100) + ' % found', found > 0.5 ? 'ok' : 'warn'], ana: [costD + ' p-days', 'info'] }
      };
    }
  },

  widget: {
    title: 'Build a utility tree and find the trade-off points',
    caption: 'A utility tree for an online shop. Each coloured dot is one quality scenario (P = performance, A = availability, S = security, M = modifiability, C = cost). Its place on the 3 × 3 grid shows its two ratings: <b>importance</b> to the business (up) and <b>difficulty</b> to achieve (right), each Low, Medium or High (L, M, H). The red top-right cell, <b>(H,H)</b>, holds what a review analyses first. Try this order: read the list below the grid, then tap a dot or the Importance and Difficulty buttons to change a rating and watch the dot move. Rate too many as (H,H) and the ranking warns you. Then pick a <b>design decision</b>. Scenarios it helps get a green +, scenarios it hurts get a red −. If it helps one quality and hurts another, it is a <b>trade-off point</b>: a choice you must make on purpose. If it makes nothing worse, it is only a <b>sensitivity point</b>. The log explains each result and says what to do about it.'
  },

  realWorld: {
    intro: 'Quality attributes have a long paper trail: an SEI method from the late 1990s, a textbook now in its fourth edition, an ISO standard revised in 2023, and the practitioner shift to lightweight, continuous checks.',
    timeline: [
      { when: '1998', who: 'SEI (Kazman, Klein, Barbacci et al.)', title: 'The Architecture Tradeoff Analysis Method', text: 'The first SEI technical report on ATAM (CMU/SEI-98-TR-008). It builds on the earlier <b>SAAM</b> (Software Architecture Analysis Method) and on attribute-specific analysis models.', src: 1 },
      { when: '2000', who: 'Kazman, Klein & Clements (SEI)', title: 'ATAM: Method for Architecture Evaluation', text: 'CMU/SEI-2000-TR-004 describes the method as used today: <b>nine steps</b> across presentation, investigation and analysis, testing, and reporting; the <b>utility tree</b>; and the outputs: risks, non-risks, <b>sensitivity points</b>, <b>trade-off points</b> and risk themes.', src: 0 },
      { when: '2005', who: 'SEI and US Army', title: 'ATAM on WIN-T', text: 'Clements, Bergey and Mason report applying ATAM to the Army\'s Warfighter Information Network-Tactical system, including how the evaluation fit into the <b>contract and acquisition</b> process. One of many cases in the SEI ATAM collection.', src: 2 },
      { when: '2011', who: 'Ted Neward', title: 'Architectural katas', text: 'Neward runs "Architectural Katas" workshops: small teams design a system for a short brief, then present and defend their choice of qualities and trade-offs. A low-cost way to practise the same reasoning.', src: 7 },
      { when: '2017', who: 'Thoughtworks Technology Radar', title: 'Architectural fitness functions (Trial)', text: 'The Radar describes a fitness function as an objective check of architectural characteristics, borrowed from evolutionary computing, so qualities are <b>validated automatically and continuously</b>.', src: 5 },
      { when: '2021', who: 'Bass, Clements & Kazman', title: 'Software Architecture in Practice, 4th ed.', text: 'The standard textbook for six-part <b>quality-attribute scenarios</b> and <b>tactics</b>, with chapters per quality including availability, deployability, energy efficiency, integrability, modifiability, performance, safety, security, testability and usability.', src: 3 },
      { when: '2021', who: 'AWS', title: 'Well-Architected adds a Sustainability pillar', text: 'AWS\'s review framework, a lightweight question-based evaluation by quality area, gains its sixth pillar in December 2021, explicitly about <b>balancing</b> sustainability against security, cost, performance, reliability and operational excellence.', src: 8 },
      { when: '2022', who: 'Ford, Parsons, Kua & Sadalage', title: 'Building Evolutionary Architectures, 2nd ed.', text: 'Makes <b>fitness functions</b> the core mechanism for keeping architectural characteristics true as a system evolves, and for automating governance.', src: 6 },
      { when: '2023', who: 'ISO/IEC', title: 'ISO/IEC 25010:2023', text: 'The product quality model now has <b>nine characteristics</b>: <b>Safety</b> is new; Usability becomes <b>Interaction capability</b>; Portability becomes <b>Flexibility</b> (with scalability added); security gains resistance.', src: 4 }
    ],
    lessons: [
      'The durable idea is the <b>scenario with a response measure</b>; methods around it (ATAM, mini-ATAM, katas, Well-Architected) differ mainly in cost and formality.',
      'ATAM\'s most valuable outputs are <b>trade-off points</b> and <b>risk themes</b> linked to business goals, not a score.',
      'Standards like ISO 25010 are a <b>checklist of what to ask about</b>, not a list of things to optimise; pick the few that matter here.',
      'Reviews decay. <b>Fitness functions</b> keep the top scenarios honest after the meeting ends.'
    ],
    sources: [
      { title: 'ATAM: Method for Architecture Evaluation (CMU/SEI-2000-TR-004)', url: 'https://apps.dtic.mil/sti/html/tr/ADA382629/index.html', pub: 'Kazman, Klein & Clements, SEI, 2000' },
      { title: 'The Architecture Tradeoff Analysis Method (CMU/SEI-98-TR-008)', url: 'https://apps.dtic.mil/sti/pdfs/ADA350761.pdf', pub: 'SEI, 1998' },
      { title: 'Using the SEI ATAM to Evaluate WIN-T: A Case Study', url: 'https://www.sei.cmu.edu/documents/2080/2005_004_001_14522.pdf', pub: 'Clements, Bergey & Mason, SEI, 2005' },
      { title: 'Software Architecture in Practice, 4th edition', url: 'https://www.pearson.com/store/en-us/p/software-architecture-in-practice/P200000000111', pub: 'Bass, Clements & Kazman, Addison-Wesley, 2021' },
      { title: 'ISO 25010 update 2023', url: 'https://quality.arc42.org/articles/iso-25010-update-2023', pub: 'arc42 quality model (Q42)' },
      { title: 'Architectural fitness function', url: 'https://www.thoughtworks.com/radar/techniques/architectural-fitness-function', pub: 'Thoughtworks Technology Radar' },
      { title: 'Building Evolutionary Architectures, 2nd Edition', url: 'https://nealford.com/books/bea2e.html', pub: 'Ford, Parsons, Kua & Sadalage, O\'Reilly, 2022' },
      { title: 'Architectural Katas Workshop', url: 'https://vslive.com/events/spring-2011/sessions/friday/fwk1-architectural-katas-workshop.aspx', pub: 'Ted Neward, VSLive 2011' },
      { title: 'New Sustainability Pillar for the AWS Well-Architected Framework', url: 'https://aws.amazon.com/about-aws/whats-new/2021/12/new-sustainability-pillar-aws-well-architected-framework', pub: 'AWS, 2021' },
      { title: 'Architecture Tradeoff Analysis Method Collection', url: 'https://sei.cmu.edu/library/architecture-tradeoff-analysis-method-collection/', pub: 'SEI' }
    ]
  },

  tradeoffs: {
    headers: ['Approach', 'Effort', 'Finds', 'Misses', 'Pick when…'],
    rows: [
      ['<b>No evaluation</b>', 'None', 'Nothing up front', 'Every conflict between qualities until production', 'Throwaway spike or prototype'],
      ['<b>Mini-ATAM / lightweight review</b>', '1–3 hours: the architect plus 3–6 people', 'Obvious risks in the top 3–5 scenarios', 'Concerns of people not in the room. Subtle trade-offs.', 'Most services and features; decisions you can reverse'],
      ['<b>Full Architecture Tradeoff Analysis Method (ATAM), from the Software Engineering Institute (SEI)</b>', 'Several days over two phases, plus preparation and a report', 'Trade-off points, risk themes, and priorities that different stakeholders disagree on', 'Anything no scenario tests. Changes made after the review.', 'Platforms that are expensive to reverse, regulated or safety-related systems, large programmes'],
      ['<b>Architecture kata</b>', 'A practice workshop on a made-up problem', 'Skill and shared vocabulary; alternative designs', 'Your real system\'s risks', 'Training architects and teams'],
      ['<b>Checklist review (e.g. Well-Architected)</b>', 'Hours per workload', 'Gaps against known good practice, for each quality area', 'Priorities and trade-offs specific to your business', 'Many workloads on one cloud; regular check-ups'],
      ['<b>Fitness functions</b>', 'Build once, run on every change', 'A quality getting worse, for the qualities you wrote a check for', 'Qualities nobody wrote a check for. New risks.', 'After any review, to keep the top scenarios true']
    ]
  },

  failures: [
    { f: '<b>Adjective requirements</b>: "fast", "secure", "scalable"', detect: 'No requirement has a number, a load level or an environment. Reviewers argue about meaning.', fix: 'Rewrite each as a six-part scenario. Ask: who, what, under which conditions, measured how?' },
    { f: '<b>Everything is (H,H)</b>', detect: 'More than about a third of the utility tree is rated High importance and High difficulty (H,H).', fix: 'Force a ranking: "if we could meet only five, which five?" Use votes. Keep the two ratings apart: the business sets importance, the architect sets difficulty.' },
    { f: '<b>Only the sunny-day environment</b>', detect: 'All scenarios say "under normal operation". None mention peak, failover, deploys or a degraded dependency.', fix: 'For each critical scenario, add a peak version and a degraded-mode version, each with its own response measure: recovery time objective (RTO), recovery point objective (RPO), or 99th percentile latency (p99).' },
    { f: '<b>Evaluation as an audit</b>', detect: 'The architect defends instead of exploring. Findings are negotiated down. The report is filed and forgotten.', fix: 'Present it as a hunt for risks, not a test. Findings go to the backlog with owners. Trade-offs go into architecture decision records (ADRs).' },
    { f: '<b>Trade-off hidden as a sensitivity point</b>', detect: 'A decision is recorded as "improves security", with no note on what it costs latency, availability or cost.', fix: 'For each key decision, ask which other attributes it touches, and whether it makes each better or worse. If it makes one better and another worse, it is a trade-off point.' },
    { f: '<b>Review decay</b>', detect: 'The design changed since the review, but nobody re-checked the scenarios. The p99 latency creeps up release by release.', fix: 'Turn the (H,H) scenarios into fitness functions: automatic checks such as load tests, ArchUnit rules and cost budgets. Add alerts on the service level objectives (SLOs).' }
  ],

  interview: [
    { q: 'What is a quality attribute, and how is it different from a functional requirement?', a: 'A functional requirement says <b>what</b> the system does ("place an order"). A quality attribute says <b>how well</b> it does it: latency, availability, security, modifiability. Qualities shape the architecture far more than features do, because most features can be built on most structures, but "99th percentile latency (p99) ≤ 300 ms at 10× load" (99 of every 100 requests answer within 300 ms) or "deploy one team\'s change without the others" rules many structures out.', lvl: 'core' },
    { q: 'Turn "the system must be fast" into something testable.', a: 'Write a six-part scenario (Bass, Clements & Kazman): <b>source</b> (a shopper), <b>stimulus</b> (submits checkout), <b>artifact</b> (checkout API), <b>environment</b> (peak, 2,000 requests per second), <b>response</b> (order accepted), <b>response measure</b> (99th percentile latency (p99) ≤ 300 ms, errors ≤ 0.1 %). Then add a degraded-mode variant (during failover p99 ≤ 2 s). The response measure is what makes it testable; without it the scenario is still an adjective.', fu: 'Why p99 rather than average latency?', lvl: 'core' },
    { q: 'What is an architecturally significant requirement?', a: 'A requirement with a <b>large effect on the structure</b>: change it and the architecture must change. Usually a demanding quality ("five nines", meaning 99.999 % availability, or "data must stay in the EU") or a hard constraint. You find them by asking which requirements would rule out candidate designs. They are also the leaves rated High importance and High difficulty (H,H) of the utility tree: high business value, hard to achieve.', lvl: 'core' },
    { q: 'Walk me through ATAM.', a: 'The Architecture Tradeoff Analysis Method (ATAM) is the Software Engineering Institute (SEI) method (Kazman, Klein & Clements, report CMU/SEI-2000-TR-004 from Carnegie Mellon University). Nine steps: <b>(1)</b> present ATAM, <b>(2)</b> present business drivers, <b>(3)</b> present the architecture, <b>(4)</b> identify architectural approaches, <b>(5)</b> build the quality-attribute utility tree, <b>(6)</b> analyse approaches against the top scenarios, <b>(7)</b> brainstorm and prioritise scenarios with a larger stakeholder group, <b>(8)</b> analyse again with the new scenarios, <b>(9)</b> present results. Steps 1–6 run in phase 1 with the architect and leads, 7–9 in phase 2 with the wider group; there is preparation before and a report after. Outputs: risks, non-risks, sensitivity points, trade-off points, risk themes.', fu: 'What does ATAM not tell you?', lvl: 'core' },
    { q: 'What is the difference between a sensitivity point and a trade-off point? Give an example.', a: 'A <b>sensitivity point</b> is a property of one or more components that is critical to achieving a particular quality response, e.g. the cache time to live (TTL) controls how fresh the data is. A <b>trade-off point</b> is a sensitivity point for <b>more than one</b> attribute, where improving one hurts another: encrypting every internal hop raises confidentiality but costs latency and processor (CPU) time; the number of replicas raises availability but raises cost and, with synchronous replication, write latency. Common misreading: "trade-off point" does not mean a bad decision; it means a decision you must make consciously and record.', lvl: 'core' },
    { q: 'How is a utility tree built and rated?', a: 'Root "utility", then quality attributes, then refinements (performance → latency, throughput), then concrete scenarios. Each scenario gets two ratings: <b>importance</b> to the business (set by stakeholders) and <b>difficulty</b> to achieve with this architecture (set by the architect), each High, Medium or Low (H/M/L). Analyse (H,H) first, then (H,M) and (M,H). Scenarios with Low importance (L,·) are recorded but usually not analysed. If most leaves are (H,H), the ranking failed.', lvl: 'core' },
    { q: 'What is a tactic? Name tactics for availability and for performance.', a: 'A tactic is a design decision that influences one quality-attribute response (Bass et al.). Availability: detect faults (heartbeat, health check), recover (redundancy with active or passive spares, retry, rollback), prevent (remove from service, transactions). Performance: control resource demand (rate limiting, prioritisation, reducing work per request) and manage resources (caching, concurrency, replication, more resources). Patterns and styles bundle several tactics, and each tactic usually has a cost on another attribute.', lvl: 'deep' },
    { q: 'What changed in ISO/IEC 25010:2023, and how do you use the standard?', a: 'ISO/IEC 25010 is the international software product quality standard from the International Organization for Standardization (ISO) and the International Electrotechnical Commission (IEC). In the 2023 edition the product quality model went from eight to <b>nine characteristics</b>: <b>Safety</b> was added; Usability is now <b>Interaction capability</b>; Portability is now <b>Flexibility</b>, with scalability as a sub-characteristic; security gained resistance. The others are functional suitability, performance efficiency, compatibility, reliability, security and maintainability. Use it as a <b>checklist so you do not forget a whole category</b>, not as a list to maximise; then write scenarios only for the few that matter for this business.', lvl: 'deep' },
    { q: 'A full ATAM takes days. What would you do in a startup or for one service?', a: 'A <b>mini-ATAM</b>, a short version of the Architecture Tradeoff Analysis Method: one or two hours with the architect, a product lead, someone from operations and security. Agree the 3–5 scenarios rated High importance and High difficulty (H,H). Walk the design through each one, record risks and trade-off points, and write an architecture decision record (ADR) for each trade-off. Then encode the top scenarios as <b>fitness functions</b> (automatic checks that run on every build): a load test asserting the 99th percentile latency (p99), an ArchUnit rule, a cost budget. The rigor should match how expensive the decision is to reverse.', lvl: 'core' },
    { q: 'How do you convince stakeholders to spend time on scenario workshops?', a: 'Tie it to money and dates: a risk found on paper costs a meeting; the same risk found in production costs a migration and an incident. Start small (an hour, three scenarios), show one concrete trade-off they had not seen, and let the findings sell the next session. Make the output useful to them: a short list of risks with owners, not a 60-page report.', lvl: 'deep' },
    { q: 'Tell me about a time an evaluation changed a design.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> We were about to launch a new payments API; requirements said "fast and secure". <b>T:</b> As lead architect I had two weeks before the design freeze. <b>A:</b> I ran a two-hour mini-ATAM (a short Architecture Tradeoff Analysis Method review) with product, security and site reliability engineering (SRE). We wrote 14 scenarios and rated 4 as High importance and High difficulty (H,H), including "99th percentile latency (p99) ≤ 300 ms at 2,000 requests per second" and "revoked credential rejected within 5 minutes". Analysis showed per-request token introspection was a trade-off point: it added a hop to every call and made the identity provider a dependency of every request. We moved to short-lived JSON Web Tokens (JWTs) checked locally by each service, and wrote an architecture decision record (ADR) naming the 5-minute revocation window. <b>R:</b> Load tests showed p99 well under target, security signed off on the ADR, and the Gatling load check now runs in continuous integration (CI).', lvl: 'deep' },
    { q: 'Tell me about a time you disagreed with stakeholders on priorities between qualities.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Product wanted multi-region active-active for a new internal tool; the budget was small. <b>T:</b> Agree what availability the business actually needed. <b>A:</b> I asked for the cost of an hour of downtime and wrote two scenarios: "region outage: recover in ≤ 4 h" vs "≤ 1 min". I priced each design and put both in the utility tree with importance set by the business owner. <b>R:</b> They rated the 1-minute scenario Medium once they saw it would roughly triple run cost. We shipped single-region with tested backups and recorded the revisit trigger in an architecture decision record (ADR).', lvl: 'deep' }
  ],

  code: [
    {
      title: 'A quality-attribute scenario as YAML (versioned with the code)', lang: 'yaml',
      code: `# docs/quality/QAS-PERF-01.yaml
id: QAS-PERF-01
attribute: performance            # ISO/IEC 25010: performance efficiency
refinement: latency
business_driver: BD-2 "double checkout volume by next peak season"
source: shoppers on web and mobile
stimulus: submit checkout, 2000 requests/s sustained for 10 min
artifact: checkout-api + payment adapter
environment: peak load, all dependencies healthy
response: order accepted and confirmation returned
response_measure:
  p99_latency_ms: 300
  error_rate_pct: 0.1
priority:
  importance: H                   # set by business stakeholders
  difficulty: H                   # set by the architect
variants:
  - environment: primary database failover in progress
    response_measure: { p99_latency_ms: 2000, orders_lost: 0 }
decisions:
  - id: ADR-031                   # local JWT validation
    effect: { performance: "+", security: "-" }   # trade-off point
verified_by: perf/CheckoutPeakSimulation.java    # fitness function`,
      note: 'Keeping scenarios as files next to the code lets you review them in pull requests, link them to ADRs, and point each one at the check that verifies it.'
    },
    {
      title: 'Performance fitness function (Gatling Java DSL)', lang: 'java',
      code: `// build: io.gatling:gatling-charts-highcharts + gatling Maven/Gradle plugin (Gatling 3.10+)
import static io.gatling.javaapi.core.CoreDsl.*;
import static io.gatling.javaapi.http.HttpDsl.*;

import io.gatling.javaapi.core.*;
import io.gatling.javaapi.http.*;
import java.time.Duration;
import java.util.*;
import java.util.stream.Stream;

/** Verifies QAS-PERF-01: at 2,000 checkouts/s, p99 <= 300 ms and errors <= 0.1 %. */
public class CheckoutPeakSimulation extends Simulation {

  HttpProtocolBuilder httpProtocol = http.baseUrl(System.getProperty("baseUrl", "http://localhost:8080"))
      .contentTypeHeader("application/json");

  Iterator<Map<String, Object>> carts =
      Stream.generate(() -> Map.<String, Object>of("cartId", UUID.randomUUID().toString())).iterator();

  ScenarioBuilder checkout = scenario("QAS-PERF-01 checkout at peak")
      .feed(carts)
      .exec(http("checkout")
          .post("/api/checkout")
          .body(StringBody("{\\"cartId\\":\\"#{cartId}\\",\\"paymentToken\\":\\"tok_test\\"}"))
          .check(status().is(201)));

  {
    setUp(checkout.injectOpen(rampUsersPerSec(100).to(2000).during(Duration.ofMinutes(2)),
                    constantUsersPerSec(2000).during(Duration.ofMinutes(10))))
      .protocols(httpProtocol)
      .assertions(
          global().responseTime().percentile(99.0).lt(300),   // response measure
          global().failedRequests().percent().lte(0.1));        // build fails if violated
  }
}`,
      note: 'Assertions make the Gatling run exit non-zero when the response measure is missed, so a nightly pipeline turns QAS-PERF-01 into a <b>fitness function</b>. Run against a production-like environment; a laptop number is not the scenario\'s environment.'
    },
    {
      title: 'Rank the utility tree and flag trade-off points (Python 3.11+)', lang: 'python',
      code: `from dataclasses import dataclass, field
from collections import defaultdict

W = {"H": 3, "M": 2, "L": 1}

@dataclass
class Scenario:
    id: str
    attribute: str
    importance: str
    difficulty: str
    effects: dict[str, str] = field(default_factory=dict)  # decision -> "+" / "-"

    @property
    def score(self) -> int:              # importance weighs a little more than difficulty
        return W[self.importance] * 10 + W[self.difficulty]

tree = [
    Scenario("PERF-01", "performance", "H", "H", {"jwt-local": "+", "mtls-all-hops": "-"}),
    Scenario("SEC-02", "security", "H", "M", {"jwt-local": "-", "mtls-all-hops": "+"}),
    Scenario("AVAIL-01", "availability", "H", "H", {"jwt-local": "+"}),
    Scenario("MOD-03", "modifiability", "M", "L", {}),
]

for s in sorted(tree, key=lambda s: s.score, reverse=True):
    tag = "ANALYSE FIRST" if (s.importance, s.difficulty) == ("H", "H") else ""
    print(f"{s.id:9} ({s.importance},{s.difficulty}) {s.score:3} {tag}")

effects: dict[str, set[tuple[str, str]]] = defaultdict(set)
for s in tree:
    for decision, sign in s.effects.items():
        effects[decision].add((s.attribute, sign))

for decision, hits in effects.items():
    signs = {sign for _, sign in hits}
    attrs = sorted({a for a, _ in hits})
    kind = "TRADE-OFF point" if len(attrs) > 1 and signs == {"+", "-"} else "sensitivity point"
    print(f"{decision:14} {kind:18} {attrs}")`,
      note: 'Sorting by importance first, then difficulty, follows ATAM practice: business value decides what matters, difficulty decides where the architecture is at risk. A decision that pushes different attributes in opposite directions is reported as a trade-off point.'
    }
  ],

  related: ['architectural-styles', 'okrs-to-nfrs', 'documenting-architecture', 'architecture-governance', 'reliability-math', 'rfcs-adrs']
});
