(function () {
/* Illustrative Brooks model shared by the calculator and the knobs.
   n veterans, k hires added at week `start`; hires ramp linearly 0 → 1 over R weeks and each
   costs m of a mentor's time while ramping; every person loses c of their week per other person
   (communication overhead, n(n−1)/2 paths). Returns weeks to burn down W person-weeks. */
function brooks(n, k, R, m, W, start, c) {
  c = c == null ? 0.02 : c; start = start || 0;
  let t = 0, left = W; const dt = 0.1;
  while (left > 0 && t < 520) {
    const on = t >= start && k > 0, N = n + (on ? k : 0);
    const eff = Math.max(0, 1 - c * (N - 1));
    const r = on ? Math.min(1, (t - start) / Math.max(R, 0.01)) : 0;
    const thr = n * eff + (on ? k * r * eff - k * m * (1 - r) : 0);
    left -= Math.max(0, thr) * dt; t += dt;
  }
  return t;
}
const paths = (n) => n * (n - 1) / 2;
const r1 = (x) => Math.round(x * 10) / 10;

SD.register({
  slug: 'socio-technical-laws',
  domain: 1,
  title: 'Socio-technical Laws',
  examples: 'Conway, Brooks, Hyrum, Goodhart',
  tagline: 'The laws about <b>people and software</b>: why adding engineers to a late project slows it down, why every observable behaviour becomes a contract, and why a metric that becomes a target stops measuring anything.',
  tldr: {
    problem: `Software is built by people, for people. So some of the hardest problems are not technical. A project is late and someone offers more engineers. An API (the set of calls other programs make to your system) must change, and thousands of programs use it. A manager wants one number to judge teams by. The obvious moves (add people, change the part nobody documented, set a target) keep failing in the same ways.`,
    idea: `A <b>socio-technical law</b> is a short rule of thumb about how people and software affect each other. Each is named after the person who described it. <b>Brooks</b>: adding people to a late project makes it later, because newcomers must be taught and everyone has more people to talk to. <b>Hyrum</b>: with enough users, somebody depends on everything your system visibly does, even on things you never promised. <b>Goodhart</b> and <b>Campbell</b>: a number that becomes a target gets gamed, and the work bends to fit it. <b>Lehman</b>: software in use must keep changing, and it grows more complex unless you spend effort against that. <b>Hofstadter</b>: work takes longer than you expect. <b>Parkinson</b>: work expands to fill the time you give it. <b>Conway</b>: a system ends up shaped like the teams that build it.`,
    insight: `None of these is a law of physics. Each is a <b>tendency with a cause</b>. If you can name the cause, you can design around it. Late project: cut scope instead of adding people. Behaviour you do not want callers to rely on: promise it properly or make it random. A metric: never use one number alone, pair it with a second number that goes bad when the first is gamed.`,
    numbers: [
      { v: '1975', l: 'Brooks\'s Law published in the book <i>The Mythical Man-Month</i>' },
      { v: 'n(n−1)/2', l: 'pairs of people who may need to talk in a team of n: 10 people → 45 pairs, 20 → 190' },
      { v: '2019', l: 'RFC 8594 (an RFC, "Request for Comments", is an internet standards document): the <code>Sunset</code> HTTP header, which tells callers the date an API will be switched off' }
    ]
  },

  intro: {
    what: `Most engineering topics are about machines: processors, disks, networks. This topic is about the other half of every software system: the <b>people</b> who build it, the people who use it, and the way they are organised and rewarded. "Socio-technical" means exactly that: the social part and the technical part, treated as one system.<br><br>Over fifty years, engineers noticed that the same surprises kept happening on very different projects. A few of them wrote the pattern down in one sentence. Those sentences are called <b>laws</b>, but they are <b>rules of thumb</b>: they describe what usually happens, and each has a cause you can explain.<br><br>The three you will use most:<br>• <b>Brooks's Law</b> (Fred Brooks, 1975): adding people to a late software project makes it later. A newcomer needs weeks to learn the code. This is called <b>ramp-up</b>. During ramp-up they produce little and take teaching time from the experienced people. A bigger team also has more <b>communication paths</b>: pairs of people who may need to coordinate. A team of n people has n(n−1)/2 pairs, so 6 people have 15 and 10 people have 45.<br>• <b>Hyrum's Law</b> (Hyrum Wright, Google): with enough users, every <b>observable behaviour</b> of your system will be depended on by somebody. Observable behaviour is anything a caller can see: the order of a list, the wording of an error, how long a call takes. It does not matter what your documentation promises.<br>• <b>Goodhart's Law</b>: when a measure becomes a target, it stops being a good measure. People find the cheapest way to move the number, and that is rarely the improvement you wanted. <b>Campbell's law</b> adds that the target also distorts the work itself.<br><br>Four more complete the set. <b>Lehman's laws</b>: a system in real use must keep changing, and its complexity grows unless you do work to reduce it. <b>Hofstadter's Law</b>: it always takes longer than you expect. <b>Parkinson's Law</b>: work expands to fill the time available. <b>Conway's Law</b>: a system copies the communication structure of the organisation that builds it.<br><br>Why it matters: an architect is asked to decide about staffing, deadlines, API changes and metrics, not only about databases. Each law tells you which obvious move will backfire, why, and what to do instead. In an interview, naming the law <i>and its cause</i> shows you have seen real projects.`,
    analogy: {
      icon: '🍳',
      title: 'A busy restaurant kitchen',
      text: `Adding four cooks during the dinner rush does not double output: someone has to show them where things are, and the kitchen gets crowded (<b>Brooks</b>). Regulars learn that table 4 always gets extra bread, and complain loudly when it stops, even though it was never on the menu (<b>Hyrum</b>). Reward the chef for "plates out per hour" and the plates get smaller (<b>Goodhart</b>). The analogy breaks in one place: software is copied for free, so one "regular" can be ten thousand automated callers.`
    },
    problem: `A team of <b>6 engineers</b> has <b>30 person-weeks</b> of work left. A person-week is the work one fully productive person does in one week. At their real pace they will finish in about 5.6 weeks, which is too late. Management offers <b>4 extra engineers</b>, starting Monday.<br><br>It sounds like simple arithmetic: 10 people are faster than 6. Now follow what really happens. The newcomers need about <b>8 weeks</b> to learn the code. Until then, each one takes about half of an experienced engineer's time in questions and reviews. The team goes from <b>15 to 45</b> communication paths, so everyone spends more time in meetings. In the model on this page, the project now finishes in about <b>6.2 weeks: later than if nobody had been added</b>.<br><br>In the same month, the platform team "only" changes the order of a JSON list that the documentation never promised. Two other teams had code that assumed the first item was the newest. Their screens are now wrong. Nobody broke a written rule, and customers still saw a bug.<br><br>So the real questions are: <b>which of our instincts about people and change are wrong, why are they wrong, and what should we do instead?</b>`,
    story: [
      {
        stage: 'naive', title: 'More people, more targets, free refactors',
        text: 'The obvious plan. A late project gets <b>more engineers</b>. A slow team gets a <b>target</b> ("deploy every day"). Anything not written in the API documentation can be <b>changed freely</b>. <b>This works until</b> the newcomers need teaching, the target is easier to fake than to reach, and some caller turns out to depend on the part you changed.',
        scene: {
          nodes: [
            { id: 'mgr', label: 'Manager', sub: 'project is late', kind: 'person', at: [210, 0] },
            { id: 'team', label: 'Team of 6', sub: '15 paths', kind: 'team', at: [70, 110] },
            { id: 'new', label: '+4 hires', sub: 'start Monday', kind: 'person', at: [210, 110] },
            { id: 'api', label: 'Public API', sub: 'docs = contract', kind: 'service', at: [350, 110] }
          ],
          edges: [{ from: 'mgr', to: 'team' }, { from: 'mgr', to: 'new' }, { from: 'new', to: 'team' }, { from: 'mgr', to: 'api' }],
          flow: [['mgr>team', 'mgr>new'], 'new>team', 'mgr>api']
        }
      },
      {
        stage: 'breaks', title: 'Slower, gamed and broken',
        text: 'The experienced engineers spend their days teaching the newcomers, and 10 people now have <b>45 communication paths</b> instead of 15. The daily-deploy target is met by splitting one change into many tiny deploys. A reordered list breaks callers who relied on the old order. <b>This is the problem:</b> all three moves ignored how people really behave, so the project is later (Brooks), the number is fake (Goodhart) and the callers are broken (Hyrum).',
        scene: {
          nodes: [
            { id: 'mgr', label: 'Manager', sub: 'still late', kind: 'person', at: [210, 0] },
            { id: 'team', label: 'Team of 10', sub: '45 paths', kind: 'team', at: [70, 110] },
            { id: 'new', label: '+4 hires', sub: 'ramping up', kind: 'person', at: [210, 110] },
            { id: 'api', label: 'Public API', sub: 'order changed', kind: 'service', at: [350, 110] },
            { id: 'cli', label: 'Callers', sub: 'relied on order', kind: 'client', at: [350, 220] }
          ],
          edges: [{ from: 'mgr', to: 'team' }, { from: 'new', to: 'team', bidi: true }, { from: 'api', to: 'cli' }],
          flow: ['new>team', 'team>new', 'api>cli'],
          warn: ['team', 'new'], err: ['cli'],
          badges: { team: ['mentoring', 'warn'], cli: ['broken', 'err'] }
        }
      },
      {
        stage: 'fix', title: 'Design for the laws',
        text: 'Cut the work down to the must-haves (<b>cut scope</b>) instead of adding people late. Measure a <b>balanced set</b> of numbers, so faking one makes another look bad. Treat everything callers can see as a possible promise, and <b>announce the switch-off date</b> of anything you retire. <b>This is the fix because</b> each step removes the cause: no ramp-up, no single number to game, no surprise for callers. <b>Choose otherwise</b> when a lot of work remains and it splits into independent parts: then adding people early does pay off.',
        scene: {
          nodes: [
            { id: 'mgr', label: 'Manager', sub: 'scope cut', kind: 'person', at: [210, 0] },
            { id: 'team', label: 'Team of 6', sub: 'focused', kind: 'team', at: [70, 110] },
            { id: 'api', label: 'Public API', sub: 'Sunset header', kind: 'service', at: [350, 110] },
            { id: 'cli', label: 'Callers', sub: 'migrate in time', kind: 'client', at: [350, 220] }
          ],
          edges: [{ from: 'mgr', to: 'team' }, { from: 'mgr', to: 'api' }, { from: 'api', to: 'cli' }],
          flow: ['mgr>team', 'mgr>api', 'api>cli'],
          ok: ['team', 'api', 'cli'],
          badges: { team: ['on time', 'ok'], cli: ['warned', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (Software Engineering at Google)', 'Go language team (randomised map order)', 'IETF (Sunset header, RFC 8594)', 'DORA research programme', 'Team Topologies adopters'],
    whenToUse: [
      'Someone proposes <b>adding people</b> or changing a deadline on a late project',
      'You are changing, deprecating or versioning an API with <b>many callers</b>',
      'Leadership wants a <b>target metric</b> for teams (velocity, deploys, coverage)'
    ],
    whenNot: [
      'As a slogan to block all hiring: early, well-partitioned work <b>does</b> scale with people',
      'As a reason never to change an API: change it, with a <a href="api-design.html">versioning and deprecation policy</a>',
      'To explain team-shape problems in depth: see <a href="conways-law.html">Conway\'s Law & Team Topologies</a>'
    ],
    glossary: [
      { term: 'Socio-technical', def: 'About people and technology together: the team, its users and its incentives are treated as part of the system.' },
      { term: 'Brooks\'s Law', def: 'Adding manpower to a late software project makes it later (Fred Brooks, 1975).' },
      { term: 'Person-week', def: 'The work one fully productive person does in one week. 30 person-weeks is 5 weeks for a team of 6 working at full speed.' },
      { term: 'Ramp-up', def: 'The weeks a new person needs before producing at full speed, during which they also consume mentors\' time.' },
      { term: 'Mentor', def: 'An experienced team member who teaches a newcomer. Time spent mentoring is time not spent on the project.' },
      { term: 'Communication paths', def: 'The pairs of people who may need to coordinate: n(n−1)/2 for n people.' },
      { term: 'Scope', def: 'The list of features a release must contain. Cutting scope means shipping fewer features on the date.' },
      { term: 'Hyrum\'s Law', def: 'With enough users, every observable behaviour of a system will be depended on by somebody, whatever the contract says.' },
      { term: 'Contract / observable behaviour', def: 'The contract is what you promise in the documentation. Observable behaviour is everything a caller can actually see, such as ordering, timing and error text. It is always more than the contract.' },
      { term: 'Deprecation', def: 'Announcing that a feature will be removed, while it still works, so callers have time to move away.' },
      { term: 'Sunset header (IETF RFC 8594)', def: 'An HTTP response header giving the date a resource is expected to stop responding. The IETF is the Internet Engineering Task Force, the body that publishes internet standards as numbered documents called RFCs (Requests for Comments).' },
      { term: 'Goodhart\'s Law', def: 'When a measure becomes a target, it ceases to be a good measure (Strathern\'s 1997 phrasing).' },
      { term: 'Campbell\'s law', def: 'The more a number is used to make decisions, the more people corrupt it, and the more it distorts the work it was meant to observe.' },
      { term: 'DORA metrics', def: 'Delivery measures from DORA (DevOps Research and Assessment), a research programme: how fast changes ship (lead time, deploy frequency) and how often they go wrong (change fail rate, rework).' },
      { term: 'Counter-metric', def: 'A second number watched next to the first, chosen so that gaming the first makes the second get worse. Example: deploy frequency next to change fail rate.' },
      { term: 'Lehman\'s laws (Lehman I and Lehman II)', def: 'Laws of software evolution. Law I: a system in use must keep changing. Law II: its complexity grows unless work is done to reduce it.' },
      { term: 'Refactoring', def: 'Changing the structure of code without changing what it does, to keep it easy to change later.' },
      { term: 'Second-system effect', def: 'Brooks: the second system an architect designs tends to be over-designed with every idea held back from the first.' },
      { term: 'Strangler fig', def: 'Replacing an old system piece by piece while it keeps running, instead of one big rewrite.' },
      { term: 'Hofstadter\'s Law', def: 'It always takes longer than you expect, even when you take Hofstadter\'s Law into account.' },
      { term: 'Parkinson\'s Law', def: 'Work expands to fill the time available for its completion.' },
      { term: 'P50 / P90 estimate', def: 'An estimate given as a range. P50 is the date you expect to hit half of the time. P90 is the date you expect to hit nine times out of ten.' },
      { term: 'Conway\'s Law', def: 'Organisations design systems that copy their own communication structure.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Brooks:</b> late projects are rescued by <b>scope and sequencing</b> first; people are added early, onto separable work, with a named mentor budget',
      '<b>Communication:</b> keep teams at 5–9 people and coordinate between teams through <b>explicit interfaces</b>, so paths grow by team, not by person',
      '<b>Hyrum:</b> treat every observable behaviour (order, timing, error text, defaults) as a potential contract; <b>randomise or hide</b> what you do not promise',
      '<b>Goodhart / Campbell:</b> measure a <b>balanced set</b> (speed and stability), use metrics for learning, not for ranking teams',
      '<b>Lehman:</b> plan for <b>continuing change</b> and budget explicit work against growing complexity',
      '<b>Estimates:</b> plan with ranges and buffers (Hofstadter), and time-box with clear exit criteria (Parkinson)'
    ],
    nonFunctional: [
      'Breaking changes to a public API need a <b>deprecation window</b> (e.g. ≥ 6–12 months for external callers, rule of thumb) and a <code>Sunset</code> date',
      'Every deprecated endpoint reports <b>remaining callers</b> by client ID, trending to zero before sunset',
      'Delivery metrics reported as a <b>set</b>: throughput (lead time, deploy frequency) next to instability (change fail rate, rework)',
      'New-hire <b>time to first production change</b> measured (e.g. &lt; 2 weeks, rule of thumb)',
      '≥ 15–20% of capacity reserved for <b>complexity reduction</b> (rule of thumb; tune to your debt)',
      'Estimates carry a <b>range and confidence</b>, and actuals are compared with them each release'
    ],
    outOfScope: [
      '<b>"Throw people at it"</b> in the last month of a late project',
      '<b>Velocity or deploy count as a team target</b> tied to bonuses or rankings',
      '<b>"It wasn\'t in the docs"</b> as a reason to break thousands of callers without notice',
      '<b>The grand rewrite</b>: a second system carrying every postponed idea (second-system effect)',
      '<b>Single-point estimates</b> treated as commitments'
    ]
  },

  calculator: {
    intro: 'This models one decision: <b>a project is late, should you add people now?</b> You set the size of the team, how much work is left, how many people join today, how many weeks they need to learn the code (<b>ramp-up</b>) and how much of an experienced person each newcomer uses up while learning (<b>mentor time</b>). The model then gives two finish dates: without the new people and with them. Look at the <b>Difference</b> row: a positive number means the new people made the project <b>later</b>, which is Brooks\'s Law. Try this: keep the defaults (later by about half a week), then raise the remaining work to 120 person-weeks. Now the same hires finish about 5 weeks <b>earlier</b>, because there is enough work left to repay their training.',
    inputs: [
      { id: 'n', label: 'People on the team today', help: 'The experienced engineers already working on the project.', min: 2, max: 30, value: 6, unit: 'people' },
      { id: 'w', label: 'Work left', help: 'Measured in person-weeks: the work one fully productive person does in one week. The more work is left, the more time new people have to become useful.', min: 10, max: 600, value: 30, unit: 'person-weeks', log: true },
      { id: 'k', label: 'New people joining today', help: 'How many people you add right now. Set it to 0 to see the plan with no hires.', min: 0, max: 20, value: 4, unit: 'people' },
      { id: 'r', label: 'Weeks a newcomer needs to reach full speed (ramp-up)', help: 'Time to learn the code and the tools. Shorter is better: experienced hires and good documentation shorten it.', min: 1, max: 26, value: 8, unit: 'weeks' },
      { id: 'm', label: 'Experienced-person time each newcomer uses while learning', help: 'Questions, code reviews and pairing. 50% means each newcomer costs half of one experienced engineer at the start. Lower is better.', min: 0, max: 100, step: 5, value: 50, unit: '% of a person' }
    ],
    outputs: [
      { label: 'Finish date if you add nobody', help: 'Weeks from today with the current team only. This is the number to beat.', unit: 'weeks', f: (v) => r1(brooks(v.n, 0, v.r, v.m / 100, v.w)) },
      { label: 'Finish date if the new people join today', help: 'Weeks from today, counting their learning time and the teaching time they use. Lower is better.', unit: 'weeks', f: (v) => r1(brooks(v.n, v.k, v.r, v.m / 100, v.w)) },
      { label: 'Difference (positive = later)', help: 'Second row minus first row. Positive is bad: adding people delayed the project. Negative is good: they helped.', unit: 'weeks', f: (v) => r1(brooks(v.n, v.k, v.r, v.m / 100, v.w) - brooks(v.n, 0, v.r, v.m / 100, v.w)) },
      { label: 'Communication paths before → after', help: 'Pairs of people who may need to coordinate, n(n−1)/2. Fewer is better: every pair costs meeting and message time.', fmt: 'raw', f: (v) => paths(v.n) + ' → ' + paths(v.n + v.k) },
      { label: 'Output per person once everyone is up to speed', help: 'Share of each person\'s week left for real work after coordination. The model takes away 2% for every colleague. Higher is better.', fmt: 'pct', f: (v) => Math.max(0, 1 - 0.02 * (v.n + v.k - 1)) },
      { label: 'Verdict', help: 'The judgement in words: do the hires make the project later, earlier, or make no real difference (within 0.2 weeks)?', fmt: 'raw', f: (v) => { const d = brooks(v.n, v.k, v.r, v.m / 100, v.w) - brooks(v.n, 0, v.r, v.m / 100, v.w); return v.k === 0 ? 'no change' : d > 0.2 ? 'Brooks wins: later' : d < -0.2 ? 'helps: earlier' : 'roughly a wash'; } }
    ],
    note: `<b>How the numbers are worked out.</b> This is an <em>illustrative</em> model, not Brooks\'s own maths. Each newcomer starts at zero output and rises in a straight line to full speed over the ramp-up period. Until then they use up the set share of an experienced person. Everyone also loses <em>2% of their week for each colleague</em> to coordination (an assumption), which is why the number of paths n(n−1)/2 matters. <b>What to notice:</b> with 6 people, 30 person-weeks left and 4 hires, the finish moves <b>later</b>. At 40 person-weeks it makes no real difference. At 120 or more, hiring clearly helps. So Brooks\'s Law applies when the <b>remaining</b> work is short compared with the ramp-up. Brooks himself later called his law an "outrageous oversimplification".`
  },

  api: [
    { m: 'POLICY', p: 'API deprecation policy', d: 'What counts as a breaking change (including <b>observable behaviour</b> such as ordering and error text), minimum notice per audience, the <code>Deprecation</code> / <code>Sunset</code> headers and <code>Link rel="sunset"</code>, and who signs off removal.' },
    { m: 'HTTP', p: 'Sunset: Sat, 31 Oct 2026 23:59:59 GMT', d: 'RFC 8594 header on every response from a resource that is being retired, plus a <code>Link</code> to the migration guide. The date is written in GMT (Greenwich Mean Time, the standard time zone for HTTP dates). Clients treat it as a hint; the date is your promise.' },
    { m: 'DOC', p: 'Metrics charter', d: 'For each metric: the question it answers, its <b>counter-metric</b> (deploy frequency ↔ change fail rate), who sees it, and an explicit statement that it is <b>not</b> used to rank individuals or teams.' },
    { m: 'ADR', p: 'Late-project recovery decision', d: 'Options considered (add people, cut scope, move date, split team), the Brooks model inputs (ramp-up, mentors, separable work), the choice and the date you will re-check it.' },
    { m: 'DOC', p: 'Estimate record', d: 'Range (P50 / P90), assumptions, known unknowns and the reference class used. Compared with actuals after delivery to calibrate the next one.' },
    { m: 'SLO', p: 'Evolution budget', d: 'A service level objective (SLO) is a measurable target you promise to keep. Here it is the share of each quarter reserved for reducing complexity and upgrading dependencies. This is the work Lehman II (the second law: complexity grows unless you reduce it) asks for. Track it like an error budget: a fixed allowance that you watch being used up.' }
  ],
  dataModel: [
    { name: 'api_deprecation', store: 'API catalog', fields: [['endpoint', 'text', 'pk'], ['deprecated_at', 'timestamptz'], ['sunset_at', 'timestamptz', 'idx'], ['replacement', 'text'], ['migration_doc', 'url'], ['owner_team', 'text', 'fk']], note: 'Source of truth for the <code>Deprecation</code> and <code>Sunset</code> headers.' },
    { name: 'api_caller_usage', store: 'Gateway logs → warehouse', fields: [['endpoint', 'text', 'pk'], ['client_id', 'text', 'pk'], ['day', 'date', 'pk'], ['calls', 'bigint'], ['relies_on_order', 'bool']], note: 'Who still calls a deprecated endpoint. Hyrum\'s Law means you assume each of them depends on something you never promised.' },
    { name: 'delivery_metrics', store: 'Metrics warehouse', fields: [['team', 'text', 'pk'], ['week', 'date', 'pk'], ['deploys', 'int'], ['lead_time_h_p50', 'numeric'], ['change_fail_rate', 'numeric'], ['rework_deploys', 'int']], note: 'Always viewed as a set. A rising deploy count with a rising fail rate is a Goodhart signal.' },
    { name: 'staffing_plan', store: 'Planning doc / sheet', fields: [['project', 'text', 'pk'], ['person', 'text', 'pk'], ['joined_week', 'int'], ['ramp_weeks', 'int'], ['mentor', 'text', 'fk']], note: 'Makes mentoring cost visible: a senior mentoring two hires is not a full-time contributor.' }
  ],

  architecture: {
    title: 'Where the laws act in an engineering organisation',
    nodes: [
      { id: 'est', label: 'Estimate', sub: 'Hofstadter·Parkinson', kind: 'policy', wide: [290, 40], tall: [70, 0], tip: 'Estimates are optimistic (Hofstadter) and work expands to fill the time given (Parkinson).' },
      { id: 'lead', label: 'Leadership', sub: 'dates and targets', kind: 'person', wide: [480, 40], tall: [210, 0], tip: 'Decides staffing, deadlines and what gets measured.' },
      { id: 'metric', label: 'Target metric', sub: 'Goodhart·Campbell', kind: 'policy', wide: [670, 40], tall: [350, 0], tip: 'A measure turned into a target stops measuring, and distorts the work it measures.' },
      { id: 'hires', label: 'New hires', sub: 'ramp-up weeks', kind: 'person', wide: [100, 150], tall: [70, 110], tip: 'Not productive on day one, and they consume mentors\' time.' },
      { id: 'team', label: 'Core team', sub: 'n(n−1)/2 paths', kind: 'team', wide: [290, 150], tall: [210, 110], tip: 'Coordination cost grows with the square of team size (Brooks).' },
      { id: 'dash', label: 'Dashboard', sub: 'DORA, velocity', kind: 'store', wide: [860, 150], tall: [350, 110], tip: 'Useful for learning; dangerous as a ranking.' },
      { id: 'refac', label: 'Refactoring', sub: 'Lehman II budget', kind: 'compute', wide: [100, 260], tall: [70, 220], tip: 'Complexity grows unless work is done to reduce it.' },
      { id: 'code', label: 'Codebase', sub: 'Lehman: must change', kind: 'service', wide: [290, 260], tall: [210, 220], tip: 'A system in real use must keep changing or become less useful.' },
      { id: 'v2', label: 'Rewrite v2', sub: 'second-system risk', kind: 'service', wide: [290, 370], tall: [350, 220], tip: 'Brooks: the second system tends to be over-designed.' },
      { id: 'api', label: 'Public API', sub: 'contract + behaviour', kind: 'service', wide: [480, 260], tall: [70, 330], tip: 'What callers see is more than what the docs promise.' },
      { id: 'cons', label: 'Callers', sub: 'Hyrum: rely on all', kind: 'client', wide: [670, 260], tall: [210, 330], tip: 'With enough users, every observable behaviour is depended on by somebody.' }
    ],
    edges: [
      { from: 'lead', to: 'est' },
      { from: 'lead', to: 'metric' },
      { from: 'lead', to: 'hires', dashed: true, label: 'add people' },
      { from: 'est', to: 'team' },
      { from: 'hires', to: 'team', bidi: true },
      { from: 'team', to: 'dash' },
      { from: 'metric', to: 'dash', dashed: true },
      { from: 'team', to: 'code' },
      { from: 'code', to: 'refac', bidi: true },
      { from: 'code', to: 'v2', dashed: true },
      { from: 'code', to: 'api' },
      { from: 'api', to: 'cons' }
    ]
  },

  scenarios: [
    {
      id: 'brooks', title: 'Late project: adding people makes it later (Brooks)', tone: 'err',
      steps: [
        { text: 'Six engineers have 45 person-weeks of work left, and the deadline is in 7 weeks. At their pace they will miss it. Leadership adds <b>four people</b> to "catch up".', status: 'problem', flow: ['lead>hires', 'hires>team'], badges: { hires: '+4' } },
        { text: 'The new people need about 8 weeks to learn the code. This is called <b>ramp-up</b>. Two experienced engineers now spend <b>half their time</b> teaching, so the team produces <b>less</b> than before, not more.', status: 'wrong', flow: ['team>hires', 'hires>team'], warn: ['team'], badges: { team: ['−2 people', 'warn'] } },
        { text: 'The team went from 6 to 10 people, so from <b>15 to 45</b> communication paths (pairs who may need to coordinate). That means more meetings, more clashing code changes and more "who owns this?".', status: 'problem', nodes: ['team'], labels: { team: { label: 'Team of 10', sub: '45 paths' } }, warn: ['team'] },
        { text: 'The finish date barely moves and the deadline is still missed. The work left was too short to repay the weeks of learning. <b>This is Brooks\'s Law</b>: adding people to a late project makes it later.', status: 'wrong', flow: ['team>code'], err: ['lead'], badges: { lead: ['still late', 'err'] }, tone: 'err' },
        { text: 'The fix: <b>cut scope</b>. Agree with the product owner which features are must-haves, ship those on time, and move the rest to the next release. Nobody needs training and no paths are added.', status: 'fix', nodes: ['est'], ok: ['team', 'code'], badges: { est: ['scope cut', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose "cut scope"</b> when the work left is short or tightly connected. <b>Choose "add people"</b> only when a lot of work remains, it splits into independent parts, and newcomers learn fast. Then put them on their own separate part, away from the critical work.', status: 'choose', nodes: ['lead', 'est'], badges: { est: ['scope first', 'info'] } }
      ]
    },
    {
      id: 'hyrum', title: 'A "harmless" change breaks callers (Hyrum)', tone: 'warn',
      steps: [
        { text: 'The API returns a list of orders straight from a hash map, a data structure with no fixed order. The documentation says <b>"order is unspecified"</b>. In practice the newest order has always come first.', flow: ['code>api', 'api>cons'] },
        { text: 'A library upgrade changes the order the hash map returns. All tests pass, and the written promise (the <b>contract</b>) was never broken. The team ships it.', status: 'problem', flow: ['code>api'], badges: { api: 'new order' } },
        { text: 'Two caller teams had assumed "first item = newest". Their screens now show the wrong order. <b>This is Hyrum\'s Law</b>: with enough users, somebody depends on every behaviour they can see, promised or not. Saying "it was not in the docs" does not fix their screens.', status: 'wrong', flow: ['api>cons'], err: ['cons'], badges: { cons: ['broken', 'err'] }, tone: 'err' },
        { text: 'The fix has two forms. Either <b>promise</b> an order: sort the list, document it, and test it. Or <b>randomise</b> the order on purpose, so no caller can come to rely on it. Tests that check the promises (contract tests) catch the rest.', status: 'fix', flow: ['code>api', 'api>cons'], ok: ['api', 'cons'], badges: { api: ['sorted + documented', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose "promise it"</b> when callers have a real need for the behaviour. <b>Choose "randomise it"</b> when you want to stay free to change it. <b>Never</b> leave it stable by accident. And when you must remove something callers use, announce it with a date (the <code>Sunset</code> header) instead of changing it silently.', status: 'choose', nodes: ['api', 'cons'], badges: { api: ['promise or randomise', 'info'] } }
      ]
    },
    {
      id: 'goodhart', title: 'A number becomes a target and gets gamed (Goodhart)', tone: 'err',
      steps: [
        { text: 'Leadership sets a target: every team must <b>deploy daily</b> (put new code into production every day). The results are shown on a league table that ranks the teams.', status: 'problem', flow: ['lead>metric', 'metric>dash'] },
        { text: 'Teams split their changes into tiny deploys that do nothing, and count configuration switches as deploys. The number climbs. Nothing useful ships faster.', status: 'wrong', flow: ['team>dash'], warn: ['dash'], badges: { dash: ['deploys ×3', 'warn'] } },
        { text: 'The time from idea to shipped feature (lead time) does not improve, and the share of deploys that cause a failure (change fail rate) goes up. The number stopped measuring anything (<b>Goodhart</b>) and it changed how people work for the worse (<b>Campbell</b>).', status: 'wrong', nodes: ['metric', 'dash'], err: ['metric'], badges: { metric: ['gamed', 'err'] }, tone: 'err' },
        { text: 'The fix: report the DORA metrics as a <b>set</b>. Speed numbers (lead time, deploy frequency) sit next to stability numbers (change fail rate, rework). Faking speed now shows up as worse stability. Each team uses the numbers to learn, and the ranking is dropped.', status: 'fix', flow: ['team>dash'], ok: ['dash'], badges: { dash: ['balanced set', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a balanced set</b> whenever a number is shown to people who are judged by it. <b>A single number is fine</b> only as a short, private diagnostic for one experiment. <b>Never</b> tie one number to bonuses or rankings.', status: 'choose', nodes: ['metric', 'dash'], badges: { metric: ['set, not target', 'info'] } }
      ]
    },
    {
      id: 'lehman', title: 'Old system: keep repairing or rewrite? (Lehman)', tone: 'warn',
      steps: [
        { text: 'The system is used heavily, so requests for changes never stop. Lehman\'s first law calls this <b>continuing change</b>: a system in real use must keep changing or it becomes less useful.', flow: ['team>code', 'code>api', 'api>cons'] },
        { text: 'Every change adds a special case. If nobody works against that, <b>complexity grows</b> (Lehman\'s second law) and each new change takes longer than the last.', status: 'problem', nodes: ['code'], warn: ['code'], badges: { code: ['complexity ↑', 'warn'] } },
        { text: 'The team proposes a grand <b>rewrite, version 2</b>, with every idea they held back from version 1. Brooks named this the <b>second-system effect</b>: the second system is over-designed and late, and the old one must still be kept running meanwhile.', status: 'wrong', flow: ['code>v2'], err: ['v2'], badges: { v2: ['18 months?', 'err'] }, tone: 'err' },
        { text: 'The fix: reserve a fixed share of every quarter for <b>refactoring</b> (cleaning up structure without changing behaviour), and replace the old system <b>piece by piece</b> while it keeps serving users. This step-by-step replacement is called a strangler fig.', status: 'fix', flow: ['code>refac', 'refac>code'], ok: ['refac', 'code'], hidden: ['v2'], tone: 'ok' },
        { text: '<b>Choose the refactoring budget and step-by-step replacement</b> by default. <b>Choose a rewrite</b> only when the platform itself is obsolete, and then limit version 2 to what version 1 already does. New ideas wait until the switch is complete.', status: 'choose', nodes: ['refac', 'code'], badges: { refac: ['standing budget', 'info'] } }
      ]
    },
    {
      id: 'estimate', title: 'Estimates: too short, then too padded (Hofstadter, Parkinson)', tone: 'info',
      steps: [
        { text: 'A team estimates "3 weeks". <b>Hofstadter\'s Law</b> says: <i>it always takes longer than you expect, even when you take Hofstadter\'s Law into account</i>. A single date like this is almost always too early.', status: 'problem', flow: ['lead>est'] },
        { text: 'So the team doubles it to 6 weeks, without saying what "done" means. Now <b>Parkinson\'s Law</b> applies: work expands to fill the time available. The task takes all 6 weeks even if 4 were enough.', status: 'wrong', flow: ['est>team'], warn: ['est'] },
        { text: 'The fix: give a <b>range</b> based on similar past work. For example "P50 4 weeks, P90 7 weeks": a 50% chance of finishing within 4 weeks and a 90% chance within 7. Add a fixed time limit and a written definition of "done".', status: 'fix', nodes: ['est'], ok: ['est'], badges: { est: ['P50 / P90', 'ok'] } },
        { text: 'Estimate again as you learn more, and compare each estimate with what really happened, so the next one is better. A related rule, Kernighan\'s Law: keep code simple, because finding bugs is harder than writing the code.', status: 'correct', flow: ['est>team', 'team>code'], ok: ['team'], tone: 'ok' },
        { text: '<b>Choose a range</b> for any plan others depend on. <b>Choose a single fixed date</b> only when the date is set from outside, such as a legal deadline. Then say openly that the date is fixed and the scope will shrink to fit.', status: 'choose', nodes: ['est', 'lead'], badges: { est: ['range + done', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Before you act on instinct, ask one question: <b>what will people really do?</b> Each law answers it for one situation. Here is the choice for each.', status: 'choose', nodes: ['lead'], badges: { lead: ['ask first', 'info'] } },
        { text: '<b>A project is late:</b> cut scope first. Add people only early, onto work that is long and independent, with named mentors. Never add a crowd in the last weeks (Brooks).', status: 'correct', flow: ['lead>est', 'est>team'], ok: ['est', 'team'], warn: ['hires'], badges: { est: ['cut scope', 'ok'], hires: ['only early', 'warn'] }, tone: 'ok' },
        { text: '<b>You must change an API with many callers:</b> assume someone depends on everything they can see. Promise it or randomise it, and retire things with a published date and a count of the callers still using them (Hyrum).', status: 'correct', flow: ['code>api', 'api>cons'], ok: ['api', 'cons'], badges: { api: ['Sunset date', 'ok'], cons: ['warned', 'ok'] }, tone: 'ok' },
        { text: '<b>Leadership wants a metric:</b> give a balanced set, with a counter-metric for every number, used by each team to learn. Never one target tied to rankings or bonuses (Goodhart, Campbell).', status: 'correct', flow: ['team>dash'], ok: ['dash'], err: ['metric'], badges: { dash: ['balanced set', 'ok'], metric: ['no single target', 'err'] }, tone: 'ok' },
        { text: '<b>The system is old and complex:</b> keep a permanent refactoring budget and replace it piece by piece. Avoid the grand rewrite unless the platform is obsolete (Lehman, second-system effect).', status: 'correct', flow: ['code>refac', 'refac>code'], ok: ['refac', 'code'], err: ['v2'], badges: { v2: ['last resort', 'err'] }, tone: 'ok' },
        { text: '<b>Never</b> use a law as a slogan. "Brooks says no hiring" is wrong: early, independent work does speed up with more people. "Hyrum says never change the API" is wrong too: change it, with notice. Name the cause, check whether it applies to your case, then decide.', status: 'wrong', nodes: ['lead', 'hires', 'api'], badges: { lead: ['cause, not slogan', 'info'] } }
      ]
    }
  ],

  knobs: {
    intro: 'You lead a 10-person project that is about 4 weeks late. It also has a public API used by many other teams. Make three choices: how to react to the delay, how to measure the team, and how to handle API changes. Then read the diagram, the meters and the verdict. A green bar is good and a red bar is bad. The numbers are <em>illustrative</em>: they come from the Brooks model above and from the causes behind Goodhart\'s and Hyrum\'s laws, not from measurements.',
    meterHelp: {
      'Delivery (weeks vs deadline)': 'How many weeks after the original deadline the project finishes. Lower is better; 0 or a negative number means on time.',
      'Quality': 'A rough rating of how well the shipped software works. Higher is better. Rushing, gaming a metric and piling up workarounds lower it.',
      'Morale': 'A rough rating of how the team feels. Higher is better. Unhappy teams slow down and people leave.',
      'Breakage risk for callers': 'How likely your API changes are to break the programs that call it. Lower is better.',
      'Metric gaming risk': 'How likely people are to fake the number instead of improving the work. Lower is better.',
      'Communication paths': 'Pairs of people who may need to coordinate, n(n−1)/2. Fewer is better: each pair costs meeting and message time.'
    },
    controls: [
      { id: 'late', label: 'What you do about the delay', hint: 'The decision Brooks\'s Law is about: more people, less work, more time, or smaller teams.', type: 'seg', value: 'scope', options: [
        { v: 'add', l: 'Add people', hint: 'Bring in new engineers now. They add output later, but first they need about 8 weeks of training from your experienced people, and the bigger team has more paths.' }, { v: 'scope', l: 'Cut scope', hint: 'Ship 30% fewer features on this date and the rest later. The fastest option: no training, no new paths. The cost: product must agree to wait for some features.' }, { v: 'date', l: 'Extend date', hint: 'Keep the team and the features, and admit the later date. Honest and calm, but the project stays 4 weeks late and work can stretch to fill the extra time.' }, { v: 'split', l: 'Split the team', hint: 'Two teams of 5, each on its own half. Paths drop from 45 to 10 per team. It only works if the two halves are truly independent.' }] },
      { id: 'metric', label: 'How you measure the team', hint: 'The decision Goodhart\'s Law is about: what number, if any, people are judged by.', type: 'seg', value: 'set', options: [
        { v: 'single', l: 'Single target metric', hint: 'One number to hit, for example "deploy daily". Simple to explain. People will hit it in the cheapest way, so it stops telling you the truth.' }, { v: 'set', l: 'Balanced set', hint: 'Several numbers read together, speed next to stability. Harder to fake, because faking one makes another worse. Needs more effort to explain.' }, { v: 'none', l: 'No metrics', hint: 'Measure nothing. Nobody can game it, but you also cannot tell whether your rescue plan is working.' }] },
      { id: 'api', label: 'How you change the public API', hint: 'The decision Hyrum\'s Law is about: what you may change without warning callers.', type: 'seg', value: 'sunset', options: [
        { v: 'any', l: 'Change anything undocumented', hint: 'If the docs did not promise it, change it without notice. Fast for you. Callers who relied on the old behaviour break.' }, { v: 'sunset', l: 'Deprecate + Sunset date', hint: 'Announce the change, keep the old behaviour working until a published switch-off date (the Sunset header), and help callers move. Slower, and callers are not surprised.' }, { v: 'never', l: 'Never break anything', hint: 'Keep every old behaviour for ever. No caller ever breaks. Workarounds pile up, the code gets more complex and delivery slows.' }] },
      { id: 'hires', label: 'People added (only used with "Add people")', hint: 'How many new engineers join. More people means more teaching and more communication paths. This row only matters when the first row is "Add people"; with the other three reactions nobody joins.', type: 'range', min: 1, max: 10, step: 1, value: 4, unit: 'people' }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const n = 10, W = 60, R = 8;
      const base = brooks(n, 0, R, 0.5, W);
      let weeks, quality = 0.7, morale = 0.65;
      if (s.late === 'add') { weeks = brooks(n, s.hires, R, 0.5, W); quality -= 0.05 + s.hires * 0.02; morale -= 0.1; }
      else if (s.late === 'scope') { weeks = brooks(n, 0, R, 0.5, W * 0.7); quality += 0.05; morale += 0.1; }
      else if (s.late === 'date') { weeks = base; morale -= 0.05; }
      else { weeks = brooks(5, 0, R, 0.5, W * 0.5) + 0.5; quality += 0.02; morale += 0.05; }
      const deadline = base - 4;
      const slip = weeks - deadline;
      if (s.metric === 'single') { quality -= 0.15; morale -= 0.15; }
      if (s.metric === 'set') { quality += 0.1; }
      if (s.metric === 'none') { quality -= 0.05; }
      let breakage = { any: 0.8, sunset: 0.25, never: 0.08 }[s.api];
      if (s.api === 'never') { quality -= 0.1; morale -= 0.1; weeks += 1; }
      if (s.api === 'any') morale -= 0.05;
      const gaming = { single: 0.85, set: 0.3, none: 0.1 }[s.metric];
      const N = s.late === 'add' ? n + s.hires : s.late === 'split' ? 5 : n;
      quality = clamp(quality); morale = clamp(morale);
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Delivery (weeks vs deadline)', v: (slip > 0 ? '+' : '') + slip.toFixed(1) + ' wk', s: clamp(1 - slip / 8), hint: 'illustrative' },
        { k: 'Quality', v: lvl(quality), s: quality },
        { k: 'Morale', v: lvl(morale), s: morale },
        { k: 'Breakage risk for callers', v: lvl(breakage), s: 1 - breakage },
        { k: 'Metric gaming risk', v: lvl(gaming), s: 1 - gaming },
        { k: 'Communication paths', v: String(paths(N)) + (s.late === 'split' ? ' per team' : ''), s: clamp(1 - paths(N) / 150) }
      ];
      const notes = [];
      if (s.late === 'add') notes.push('Adding ' + s.hires + ' people raises paths from ' + paths(n) + ' to ' + paths(n + s.hires) + ', and seniors mentor for ~' + R + ' weeks. With ~' + W + ' person-weeks left, the model finishes ' + (weeks > base ? 'later' : 'only slightly earlier') + ' than doing nothing.');
      if (s.late === 'scope') notes.push('Cutting 30% of scope is the fastest lever: no ramp-up, no new paths. Agree the cut with product, in writing.');
      if (s.late === 'date') notes.push('Moving the date is honest but beware <b>Parkinson</b>: give the extra time a clear definition of done.');
      if (s.late === 'split') notes.push('Two teams of 5 on <b>separable</b> halves cut paths from 45 to 10 each, but only if the interface between halves is clear (see Conway).');
      if (s.metric === 'single') notes.push('A single target invites <b>Goodhart</b>: it will be met in the cheapest way, not the intended one.');
      if (s.metric === 'none') notes.push('No metrics means no gaming, but also no feedback: you cannot tell whether the recovery is working.');
      if (s.api === 'any') notes.push('<b>Hyrum</b>: callers depend on undocumented behaviour. Changing it without notice turns your refactor into their incident.');
      if (s.api === 'never') notes.push('Never breaking anything freezes the design: workarounds pile up and complexity grows (<b>Lehman II</b>).');
      let verdict;
      if (s.late === 'add' && weeks > base) verdict = '❌ <b>Bad for a project that is already late.</b> This is Brooks\'s Law: training the new people and the extra communication paths cost more than the new people deliver before the end, so the project finishes even later. <b>To fix it:</b> choose "Cut scope" now, and put new people on the next, independent piece of work.';
      else if (s.metric === 'single') verdict = '⚠ <b>Bad for any team that is judged by the number.</b> A single target will be gamed (Goodhart\'s Law): the number goes up while quality and morale go down. <b>To fix it:</b> choose "Balanced set" and use it for learning, not for ranking.';
      else if (s.api === 'any') verdict = '⚠ <b>Bad for an API with many callers.</b> Somebody depends on the undocumented behaviour (Hyrum\'s Law), so expect broken callers. <b>To fix it:</b> choose "Deprecate + Sunset date" before the next change.';
      else if (s.late === 'scope' && s.metric === 'set' && s.api === 'sunset') verdict = '✅ <b>Good for a late project with a widely used API.</b> You cut scope instead of adding people, you measure a balanced set, and you announce API removals with a date. This is the earliest finish of the four responses, though still about ' + slip.toFixed(1) + ' weeks after the original deadline. The cost: some features ship later.';
      else if (s.late === 'add') verdict = '⚠ <b>Adding people makes almost no difference here.</b> It only pays off when the work left is long and splits into independent parts. <b>To fix it:</b> choose "Cut scope".';
      else verdict = '👍 <b>Acceptable for a team that can live with one known cost.</b> No law is working strongly against you, but one choice still has a price. Read the notes below to see which, and compare with "Cut scope" + "Balanced set" + "Deprecate + Sunset date".';
      const flow = (s.late === 'add' ? ['lead>hires', 'hires>team'] : ['lead>est', 'est>team']).concat(['team>dash', 'team>code', 'code>api', 'api>cons']);
      return {
        metrics, verdict, notes, flow,
        hide: ['v2'],
        labels: {
          team: { label: s.late === 'split' ? '2 teams of 5' : 'Team of ' + N, sub: paths(N) + ' paths' + (s.late === 'split' ? ' each' : '') },
          hires: { label: s.late === 'add' ? '+' + s.hires + ' hires' : 'New hires', sub: s.late === 'add' ? 'ramping ' + R + ' wk' : 'none added' },
          metric: { label: { single: 'Target metric', set: 'Balanced set', none: 'No metrics' }[s.metric], sub: { single: 'gamed', set: 'DORA as a set', none: 'flying blind' }[s.metric] },
          api: { label: 'Public API', sub: { any: 'silent changes', sunset: 'Sunset header', never: 'frozen forever' }[s.api] },
          est: { label: 'Plan', sub: { add: 'same scope', scope: 'scope −30%', date: 'date +4 wk', split: 'two halves' }[s.late] }
        },
        warn: (s.late === 'add' ? ['hires', 'team'] : []).concat(s.api === 'never' ? ['code'] : []),
        err: (s.metric === 'single' ? ['metric'] : []).concat(s.api === 'any' ? ['cons'] : []),
        ok: (s.metric === 'set' ? ['dash'] : []).concat(s.api === 'sunset' ? ['api', 'cons'] : []),
        badges: { lead: [(slip > 0 ? '+' : '') + slip.toFixed(1) + ' wk', slip > 2 ? 'err' : slip > 0 ? 'warn' : 'ok'] }
      };
    }
  },

  widget: {
    title: 'Brooks\'s Law simulator',
    caption: 'A project that is running late: <b>6 people</b>, <b>45 person-weeks</b> of work left, and a deadline in week 7 (the red dashed line). The left chart shows the work left, falling to zero. The grey dashed line is the team with nobody added. The solid line is the team with your hires. The right picture draws one line for every pair of people who may need to talk. Try this order: press <b>Play</b> with the defaults (4 people join in week 3) and see that the hires finish <b>later</b> than doing nothing. Then set the join week to 0 and play again: early help is better. Then shorten the learning time to 3 weeks. The message under the chart tells you each time whether adding people was the right or the wrong choice, and why. The model is <em>illustrative</em>.'
  },

  realWorld: {
    intro: 'From a 1955 satire in The Economist to an IETF header: the sources behind each law, and how real teams designed around them.',
    timeline: [
      { when: '1955', who: 'C. Northcote Parkinson', title: '"Parkinson\'s Law" in The Economist', text: 'A satirical essay on the British civil service opens with <i>"work expands so as to fill the time available for its completion"</i>. Reprinted in the 1958 book. In software it is the warning against padded estimates with no definition of done.', src: 8 },
      { when: '1975', who: 'Fred Brooks', title: 'The Mythical Man-Month', text: 'From managing IBM OS/360: <i>"Adding manpower to a late software project makes it later."</i> Also the <b>second-system effect</b> and the n(n−1)/2 intercommunication argument. The 1995 anniversary edition added "No Silver Bullet" and Brooks\'s own second thoughts.', src: 9 },
      { when: '1974 → 1980', who: 'Meir Lehman (with Les Belady)', title: 'Laws of software evolution', text: 'From studies of IBM OS/360 releases. The 1980 <i>Proceedings of the IEEE</i> paper separates S-, P- and E-programs and argues E-programs (embedded in the real world) need never-ending maintenance. The laws were revised and extended up to 1996 (eight in total).', src: 1 },
      { when: '1979', who: 'Donald T. Campbell', title: 'Campbell\'s law', text: 'In "Assessing the impact of planned social change": the more a quantitative social indicator is used for decision-making, the more it is subject to corruption pressures and the more apt it is to <b>distort the processes</b> it is meant to monitor.', src: 6 },
      { when: '1997', who: 'Marilyn Strathern', title: 'Goodhart\'s Law in its popular form', text: 'Charles Goodhart\'s 1975 point was about monetary policy. Strathern\'s paper on British university audit gave the wording everyone quotes: <i>"When a measure becomes a target, it ceases to be a good measure."</i>', src: 5 },
      { when: '2012 → 2014', who: 'Go team', title: 'Randomised map iteration as a Hyrum defence', text: 'Go 1 defined map iteration order as <b>unpredictable</b> and started each iteration at a random point. When a Go 1.1 optimisation stopped randomising small maps (≤ 8 entries), code came to depend on the order; Go 1.3 reintroduced randomisation "to flush out these bugs".', src: 2 },
      { when: '2019', who: 'IETF (Erik Wilde)', title: 'RFC 8594: the Sunset header', text: 'An informational RFC: a <code>Sunset</code> response header with an HTTP-date when a resource is expected to become unresponsive, plus a <code>sunset</code> link relation. Clients should treat it as a hint.', src: 0 },
      { when: '2020', who: 'Google (Winters, Manshreck, Wright)', title: 'Software Engineering at Google', text: 'The book states Hyrum\'s Law: <i>"With a sufficient number of users of an API, it does not matter what you promise in the contract: all observable behaviors of your system will be depended on by somebody."</i> It frames software engineering as "programming integrated over time".', src: 3 },
      { when: '2024', who: 'Hyrum Wright', title: 'On SE Radio', text: 'Wright discusses the law and the book; he has said he did not name it himself (Titus Winters popularised the name).', src: 4 },
      { when: 'Ongoing', who: 'DORA', title: 'Delivery metrics as a set', text: 'DORA\'s guide now describes <b>five</b> software delivery performance metrics across throughput and instability. Reporting them together is the practical counter to gaming any single one.', src: 7 }
    ],
    lessons: [
      'Every law has a <b>mechanism</b>; design against the mechanism, not the slogan.',
      'Brooks applies when remaining work is <b>short</b> compared with ramp-up, and to <b>tightly coupled</b> work. Early, separable work does scale.',
      'If you do not want a behaviour depended on, <b>make it unreliable on purpose</b> (randomise) or hide it.',
      'Pair every metric with a <b>counter-metric</b>, and never tie it to individual rewards.'
    ],
    sources: [
      { title: 'RFC 8594: The Sunset HTTP Header Field', url: 'https://www.rfc-editor.org/rfc/rfc8594', pub: 'IETF, E. Wilde, May 2019' },
      { title: 'Programs, life cycles, and laws of software evolution', url: 'https://ieeexplore.ieee.org/document/1456074', pub: 'M. M. Lehman · Proceedings of the IEEE 68(9), 1980' },
      { title: 'Go 1 Release Notes (map iteration order)', url: 'https://go.dev/doc/go1', pub: 'go.dev, 2012' },
      { title: 'Software Engineering at Google (free online edition)', url: 'https://abseil.io/resources/swe-book/html/toc.html', pub: 'Winters, Manshreck, Wright · O\'Reilly, 2020' },
      { title: 'SE Radio 609: Hyrum Wright on Software Engineering at Google', url: 'https://se-radio.net/2024/03/se-radio-609-hyrum-wright-on-software-engineering-at-google/', pub: 'Software Engineering Radio, 2024' },
      { title: '\'Improving ratings\': audit in the British University system', url: 'https://www.cambridge.org/core/journals/european-review/article/improving-ratings-audit-inthe-british-university-system/FC2EE640C0C44E3DB87C29FB666E9AAB', pub: 'M. Strathern · European Review 5(3), 1997' },
      { title: 'Assessing the impact of planned social change', url: 'https://econpapers.repec.org/RePEc:eee:epplan:v:2:y:1979:i:1:p:67-90', pub: 'D. T. Campbell · Evaluation and Program Planning 2(1), 1979' },
      { title: 'DORA\'s software delivery performance metrics', url: 'https://dora.dev/guides/dora-metrics-four-keys', pub: 'dora.dev' },
      { title: 'Parkinson\'s law', url: 'https://www.wikipedia.org/wiki/Parkinson%27s_Law', pub: 'Wikipedia (cites The Economist, 19 Nov 1955)' },
      { title: 'The Mythical Man-Month', url: 'https://www.wikipedia.org/wiki/Mythical_man_month', pub: 'Wikipedia (F. Brooks, 1975; anniversary ed. 1995)' },
      { title: 'Go 1.3 Release Notes (small-map iteration randomised again)', url: 'https://go.googlesource.com/website/+show/0150c532bf6ef0e57f79bcf8fc66afc29a94dea5/_content/doc/go1.3.md', pub: 'Go project, 2014' }
    ]
  },

  tradeoffs: {
    headers: ['Situation', 'Instinct', 'Better default', 'Pick the instinct when…'],
    rows: [
      ['Late project', '<b>Add people</b>', '<b>Cut or sequence scope</b>; move the date with exit criteria', 'Lots of work remains, it splits into separable parts, and ramp-up is short (experienced hires, good docs)'],
      ['Team performance', '<b>One target metric</b>', '<b>Balanced set</b> (throughput + instability) used for learning', 'Almost never as a target; a single <i>diagnostic</i> metric is fine for a short, specific experiment'],
      ['Undocumented API behaviour', '<b>Change freely</b>, "not in the contract"', '<b>Deprecate with notice</b>, randomise unpromised behaviour', 'Internal callers you can all find and fix in one change (monorepo, large-scale change tooling)'],
      ['Old, complex system', '<b>Rewrite (v2)</b>', '<b>Refactoring budget</b> + incremental replacement', 'The platform itself is obsolete and the scope of v2 is frozen to v1 parity'],
      ['Estimate', '<b>Single date</b>, padded', '<b>Range</b> (P50/P90: a date you hit half the time and one you hit 9 times in 10) from similar past projects, re-estimated', 'A fixed external date: then fix the date and flex scope explicitly']
    ]
  },
  failures: [
    { f: 'Late-stage staffing surge', detect: 'Headcount up, throughput down for weeks; seniors\' commits drop', fix: 'Freeze headcount near the end; cut scope; put new people on the next separable milestone.' },
    { f: 'Gamed delivery metrics', detect: 'Deploy count rises while lead time for features is flat and change fail rate climbs', fix: 'Report metrics as a set with counter-metrics; remove rankings and targets tied to rewards.' },
    { f: 'Hyrum breakage', detect: 'Incidents in callers after "non-breaking" changes; tickets saying "it used to…"', fix: 'Contract tests, randomise unpromised behaviour, deprecation policy with Sunset headers and usage tracking.' },
    { f: 'Frozen API (fear of Hyrum)', detect: 'Workarounds and v1 flags pile up; nothing is ever removed', fix: 'Versioned APIs with dated retirements; measure remaining callers and help them migrate.' },
    { f: 'Second-system rewrite', detect: 'v2 plan has more features than v1; no date for parity', fix: 'Strangler-fig migration, v1-parity scope first, new ideas after cut-over.' },
    { f: 'Unbudgeted complexity growth (Lehman\'s law II)', detect: 'Change lead time rises release over release with the same team', fix: 'Reserve capacity for refactoring and upgrades; track it like an error budget.' },
    { f: 'Padded, undefined estimates', detect: 'Every task takes exactly its estimate or more (Parkinson)', fix: 'Range estimates, time-boxes with a defined done, compare actuals to calibrate.' }
  ],

  interview: [
    { q: 'State Brooks\'s Law precisely and explain why it holds. When does it not?', a: '<p>Fred Brooks, <i>The Mythical Man-Month</i> (1975): <b>"Adding manpower to a late software project makes it later."</b> Two mechanisms: <b>ramp-up</b> (new people are unproductive and take mentors away from the work) and <b>communication overhead</b>, which grows as n(n−1)/2 pairs. Some tasks also cannot be split (nine women cannot make a baby in one month).</p><p>It does not hold when lots of work remains, the work is <b>separable</b> and newcomers ramp quickly. Brooks himself (1995) called it an "outrageous oversimplification", true in spirit.</p>', fu: 'How would you quantify it for your project? (Ramp-up weeks, mentor share, remaining work.)', lvl: 'core' },
    { q: 'What is Hyrum\'s Law and how does it change how you design APIs?', a: '<p>From Hyrum Wright at Google, stated in <i>Software Engineering at Google</i> (2020): with enough users, <b>all observable behaviours</b> of your system will be depended on by somebody, whatever the contract says.</p><ul><li>Minimise observable surface: return only what you mean to promise.</li><li><b>Randomise</b> what you do not promise (Go map order; Java <code>Map.of</code> iteration order varies between Java virtual machine (JVM) runs).</li><li>Contract tests and usage telemetry, so you know who relies on what.</li><li>A deprecation policy with <code>Sunset</code> dates.</li></ul>', lvl: 'core' },
    { q: 'Goodhart vs Campbell: what is the difference, and how do you use DORA metrics without gaming?', a: '<p><b>Goodhart</b> (economist, 1975; popular wording by Strathern, 1997): when a measure becomes a target, it ceases to be a good measure. <b>Campbell</b> (1979) goes further: the indicator used for decisions also <b>distorts the process</b> it monitors.</p><p>With the DORA (DevOps Research and Assessment) metrics: report the metrics <b>as a set</b> (throughput and instability together), use them per team for improvement, never to rank teams or individuals, and look at trends, not absolute targets.</p>', lvl: 'core' },
    { q: 'Name Lehman\'s laws that matter most to an architect.', a: '<p>Lehman and Belady, from 1974, published in the 1980 <i>Proceedings of the IEEE</i> paper and revised to eight laws by 1996. For E-type systems (used in the real world):</p><ul><li><b>Law I, continuing change</b>: a system must keep adapting or become progressively less satisfactory.</li><li><b>Law II, increasing complexity</b>: as it evolves, complexity grows unless work is done to maintain or reduce it.</li><li><b>Law VII, declining quality</b> unless rigorously maintained and adapted.</li></ul><p>Implication: budget evolution and refactoring as permanent work, not a project.</p>', lvl: 'core' },
    { q: 'Your project is 6 weeks late with 10 engineers. The vice president (VP) offers 5 more. What do you say?', a: '<ol><li>Ask what is left: if most is <b>short and coupled</b>, new people will slow us down (ramp-up ~ weeks, 45 → 105 communication paths).</li><li>Propose <b>cut scope</b> to the must-haves for the date, with product agreeing in writing.</li><li>If work is long and separable, accept the people <b>onto a separate stream</b> with its own lead, so they do not drain the critical path.</li><li>Write it in an architecture decision record (ADR) with the model inputs and a check-in date.</li></ol>', fu: 'What if the date is legally fixed? (Then flex scope; nothing else moves the date.)', lvl: 'deep' },
    { q: 'What is the second-system effect, and how does it relate to rewrites?', a: '<p>Brooks: the <b>second system</b> an architect designs is the most dangerous, because every feature held back from the first is added "this time". The result is over-designed and late.</p><p>Guard against it with <b>v1-parity scope</b> first, incremental replacement (strangler fig) rather than a big-bang rewrite, and new features only after cut-over.</p>', lvl: 'core' },
    { q: 'How would you deprecate a widely used REST (resource-style HTTP) endpoint?', a: '<ul><li>Publish the replacement and a migration guide.</li><li>Return a <code>Deprecation</code> header and, per <b>RFC 8594</b> (an IETF Request for Comments), a <code>Sunset</code> date plus <code>Link: rel="sunset"</code>.</li><li>Track <b>callers by client ID</b>; contact the top callers directly.</li><li>Brown-outs (short planned failures) before the date to find hidden callers.</li><li>Remove only when usage is near zero or the date passes with sign-off.</li></ul>', lvl: 'deep' },
    { q: 'Kernighan\'s Law, Hofstadter\'s Law and the Lindy effect: how do they show up in design decisions?', a: '<p><b>Kernighan</b> (<i>The Elements of Programming Style</i>, with Plauger): "Everyone knows that debugging is twice as hard as writing a program in the first place. So if you\'re as clever as you can be when you write it, how will you ever debug it?" Prefer boring, readable code.</p><p><b>Hofstadter</b> (<i>Gödel, Escher, Bach</i>, 1979): it always takes longer than you expect, even when you take Hofstadter\'s Law into account. Use ranges.</p><p><b>Lindy effect</b> (popularised by Taleb): for non-perishable things, expected remaining life grows with age. A 20-year-old database is a safer bet than a 1-year-old one; a heuristic, not a guarantee.</p>', lvl: 'core' },
    { q: 'How do Conway\'s Law and Brooks\'s Law fit together?', a: '<p>Conway (1968): systems copy the <b>communication structure</b> of the organisation. Brooks: communication cost grows as n(n−1)/2. Together: keep teams small and connect them through <b>explicit interfaces</b>, so coordination cost grows with the number of teams, and the architecture has matching seams. See <a href="conways-law.html">Conway\'s Law & Team Topologies</a>.</p>', lvl: 'core' },
    { q: 'Behavioural: Tell me about a time you pushed back on adding people to a late project.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> A payments migration was 5 weeks late; the director offered 6 contractors for the last 2 months.</p><p><b>T (task):</b> As the architect, recommend whether to accept.</p><p><b>A (action):</b> Listed the remaining work: 70% was tightly coupled cut-over tasks needing system knowledge. Modelled ramp-up (6 weeks) and mentor time; it showed a 1–2 week <i>delay</i>. Proposed moving two reporting features to a later release and giving the contractors the separate reporting module.</p><p><b>R (result):</b> Core cut-over shipped 1 week late instead of 5; reporting followed a month later with the contractors. The architecture decision record (ADR) became our template for late-project decisions.</p>', lvl: 'deep' },
    { q: 'Behavioural: Describe a time a metric was gamed and what you changed.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> Leadership set a target of 80% unit-test coverage for every service.</p><p><b>T (task):</b> I was asked why incidents had not dropped after coverage hit the target.</p><p><b>A (action):</b> Sampled 50 tests: many had no assertions. Showed coverage up 25 points while escaped defects were flat. Proposed replacing the target with a set: change fail rate, escaped defects and mutation score on critical modules, reviewed per team, not ranked.</p><p><b>R (result):</b> Assertion-free tests were deleted, coverage settled lower, and escaped defects fell over the next two quarters.</p>', lvl: 'deep' },
    { q: 'Behavioural: Tell me about a change that broke consumers because of Hyrum\'s Law.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> We replaced a JSON library; field order in responses changed. Our docs never promised an order.</p><p><b>T (task):</b> Two partner integrations failed; I led the response and the follow-up.</p><p><b>A (action):</b> Rolled back within an hour, then added consumer-driven contract tests with the partners, documented which behaviours are guaranteed, and wrote a deprecation policy with Sunset headers and 6-month notice.</p><p><b>R (result):</b> The re-release went out with notice and no incidents; the policy was adopted for all public APIs.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Brooks model: when does adding people pay off? (Python 3.11+)', lang: 'python',
      code: `"""Illustrative Brooks's Law model: ramp-up, mentoring and n(n-1)/2 overhead."""
from dataclasses import dataclass

@dataclass(frozen=True)
class Plan:
    team: int                # current engineers
    work: float              # remaining person-weeks at full speed
    hires: int = 0           # people added
    start: float = 0.0       # week they join
    ramp: float = 8.0        # weeks to full productivity
    mentor: float = 0.5      # share of a person each hire costs while ramping
    overhead: float = 0.02   # share of a week lost per colleague

def weeks_to_finish(p: Plan, dt: float = 0.1) -> float:
    t, left = 0.0, p.work
    while left > 0 and t < 520:
        joined = t >= p.start and p.hires > 0
        n = p.team + (p.hires if joined else 0)
        eff = max(0.0, 1 - p.overhead * (n - 1))     # communication cost
        r = min(1.0, (t - p.start) / p.ramp) if joined else 0.0
        rate = p.team * eff
        if joined:
            rate += p.hires * r * eff - p.hires * p.mentor * (1 - r)
        left -= max(0.0, rate) * dt
        t += dt
    return t

if __name__ == "__main__":
    for work in (60, 120, 400):
        base = weeks_to_finish(Plan(team=6, work=work))
        more = weeks_to_finish(Plan(team=6, work=work, hires=4))
        print(f"{work:>4} pw: {base:5.1f} wk alone, {more:5.1f} wk with +4 "
              f"({'later' if more > base else 'earlier'})")`,
      note: 'Short remaining work makes the hires a net loss; long work repays the ramp-up. The overhead and mentor shares are assumptions: calibrate them from your own onboarding data.'
    },
    {
      title: 'Hyrum\'s Law in Java: callers relying on HashMap order, and the defence', lang: 'java',
      code: `import java.util.*;

// The "contract": returns the user's roles. Order was never promised.
record RolesResponse(List<String> roles) {}

class RoleService {
    private final Map<String, Boolean> roles = new HashMap<>();

    // BAD: leaks HashMap iteration order. A JDK upgrade, a capacity change or
    // a new key can reorder it, and some caller WILL have used roles().get(0).
    RolesResponse leaky() {
        return new RolesResponse(List.copyOf(roles.keySet()));
    }

    // GOOD (option 1): promise an order, document it, test it.
    RolesResponse sorted() {
        return new RolesResponse(roles.keySet().stream().sorted().toList());
    }

    // GOOD (option 2): make the unpromised order unreliable on purpose,
    // like Go's map iteration or Java's Map.of/Set.of (varies per JVM run).
    RolesResponse shuffled() {
        var list = new ArrayList<>(roles.keySet());
        Collections.shuffle(list);
        return new RolesResponse(List.copyOf(list));
    }
}

// Contract test (JUnit 5): fails if the response order ever changes.
// @Test void rolesAreSortedAlphabetically() {
//     var r = service.sorted().roles();
//     assertEquals(r.stream().sorted().toList(), r);
// }`,
      note: 'Pick one: either the order is part of the contract (sort and test) or it is visibly random (shuffle in non-production and in tests). Leaving it "stable by accident" is what Hyrum\'s Law punishes.'
    },
    {
      title: 'Deprecation policy in application.yml + Sunset header filter (Spring Boot 3)', lang: 'java',
      code: `// application.yml
// api:
//   deprecations:
//     - path: /api/v1/orders/**
//       deprecated-at: 2026-05-01T00:00:00Z
//       sunset-at: 2026-11-30T23:59:59Z
//       link: https://developer.example.com/migrate/orders-v2

@ConfigurationProperties("api")
record DeprecationProps(List<Entry> deprecations) {
    record Entry(String path, Instant deprecatedAt, Instant sunsetAt, String link) {}
}

@Component
@EnableConfigurationProperties(DeprecationProps.class)
class SunsetHeaderFilter extends OncePerRequestFilter {
    private final DeprecationProps props;
    private final AntPathMatcher matcher = new AntPathMatcher();
    private static final DateTimeFormatter HTTP_DATE = DateTimeFormatter
            .ofPattern("EEE, dd MMM yyyy HH:mm:ss 'GMT'", Locale.ENGLISH).withZone(ZoneOffset.UTC);
    SunsetHeaderFilter(DeprecationProps props) { this.props = props; }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res,
                                    FilterChain chain) throws ServletException, IOException {
        for (var d : props.deprecations()) {
            if (!matcher.match(d.path(), req.getRequestURI())) continue;
            // RFC 9745 Deprecation: structured date (@epoch-seconds)
            res.setHeader("Deprecation", "@" + d.deprecatedAt().getEpochSecond());
            // RFC 8594 Sunset: an HTTP-date
            res.setHeader("Sunset", HTTP_DATE.format(d.sunsetAt()));
            res.addHeader("Link", "<" + d.link() + ">; rel=\\"sunset\\"");
            break;
        }
        chain.doFilter(req, res);
    }
}`,
      note: 'Imports omitted (jakarta.servlet, org.springframework.*, java.time, java.util). Log the client ID on every deprecated call so you can see who still depends on the endpoint before the sunset date.'
    }
  ],

  related: ['conways-law', 'design-principles', 'tech-debt', 'api-design', 'stakeholder-communication', 'okrs-to-nfrs']
});
})();
