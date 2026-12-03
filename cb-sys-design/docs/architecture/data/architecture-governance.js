(function () {
  // Review queue model: manual decisions arrive continuously, a board clears `cap` per meeting.
  function gov(v) {
    const manual = v.teams * v.dpm * (1 - v.auto / 100);          // decisions / month needing a human
    const capM = v.cadence * v.cap;                                // reviews / month the board can do
    const rho = capM > 0 ? manual / capM : 9;
    const interval = 30 / v.cadence;                               // calendar days between meetings
    // Wait = time to the next meeting (half an interval on average) + whole meetings spent queued.
    // Queued meetings ≈ rho/(1-rho) (simple queueing estimate); unbounded growth when rho ≥ 1.
    const queued = rho < 0.98 ? rho / (1 - rho) : null;
    const wait = queued === null ? null : interval / 2 + queued * interval * 0.5;
    const backlog = rho >= 1 ? Math.round((manual - capM) * 3) : Math.round(queued * v.cap * 0.5);
    return { manual, capM, rho, interval, wait, backlog };
  }

  SD.register({
    slug: 'architecture-governance',
    domain: 9,
    title: 'Architecture Governance',
    examples: 'ArchUnit, Thoughtworks Radar',
    tagline: 'Architecture governance is how a company keeps the technical choices of many teams <b>consistent, safe and able to work together</b>, without making every team wait for permission. Turn the rules into <b>automatic checks</b>, decide the rest through a fast <b>advice process</b>, and keep a written record of every exception.',
    tldr: {
      problem: 'Twenty teams each pick their own logging tool, login library and style of interface. Connecting their systems gets hard. One team ships a library with a known security hole, and nobody can say which systems break a company rule. The classic answer is a <b>central review board</b> that must approve every design. It then becomes a weekly queue that every change waits in.',
      idea: 'Split governance in two. Rules that a machine can check become <b>fitness functions</b>: automatic tests of the architecture that run in continuous integration (CI), the pipeline that builds and tests every change. Examples are dependency rules, banned libraries, response-time limits and security scans. Decisions that need human judgement go through an <b>advice process</b> (the team decides after asking for advice) and are written down in <b>architecture decision records (ADRs)</b>. A <b>tech radar</b> (a published list of recommended and discouraged technologies) and <b>golden paths</b> (ready-made, supported ways to build a service) make the right choice the easy one.',
      insight: 'Governance is a <b>feedback system, not a gate</b>. Measure it like one: how long a decision waits, what share of the rules is checked automatically, and how many exceptions (waivers) are open or past their end date. A board that blocks delivery in order to buy consistency usually gets neither, because teams find ways around it.',
      numbers: [
        { v: '4 rings', l: 'Adopt (use it) · Trial (try it on a real project) · Assess (explore it) · Hold (do not start new work with it). From the Thoughtworks radar; newer editions call the outer ring Caution' },
        { v: '1 rule', l: 'the advice process: anyone may decide, after asking for advice (Harmel-Law, martinfowler.com)' },
        { v: '2011', l: 'Nygard proposes Architecture Decision Records (Cognitect blog)' }
      ]
    },

    intro: {
      what: 'In a company with many teams, each team makes its own technical decisions: which database, which libraries, how its services talk to others. Each decision can be sensible on its own. Together they can still produce a mess: systems that do not fit together, the same problem solved five ways, and security rules that hold in some places and not in others.<br><br><b>Architecture governance</b> is how an organisation makes sure these decisions add up to a coherent whole. It answers four questions: <b>who decides</b>, <b>which rules apply</b>, <b>how the rules are checked</b>, and <b>what happens when a team needs an exception</b>.<br><br>The traditional answer is a <b>gate</b>: work stops until someone approves it. Usually that someone is an <b>Architecture Review Board (ARB)</b>, a group of senior architects that meets on a schedule and approves designs. The modern answer is a <b>guardrail</b>: a boundary that is always on and checked automatically, so teams move freely inside it.<br><br>Guardrails are built from <b>fitness functions</b>. A fitness function is an automatic test of one property of the architecture, for example "the business-rules code never imports the web code" or "95% of requests finish within 200 ms". It runs in <b>continuous integration (CI)</b>, the pipeline that builds and tests every change, and it fails the build within minutes when the rule is broken.<br><br>Not everything can be checked by a machine. For decisions that need judgement there is the <b>advice process</b>: the team may decide for itself, provided it first asks the people affected and the people with expertise. The decision is written down in an <b>architecture decision record (ADR)</b>. A <b>tech radar</b> tells teams which technologies are recommended and which are discouraged. A <b>golden path</b> is a ready-made template that already follows the rules, so the compliant way is also the easiest way. When a rule truly does not fit, a team gets a <b>waiver</b>: a recorded exception with an owner and an end date.<br><br><b>Why it matters:</b> with no governance you get integration pain and unmanaged risk. With governance by approval meetings you get a queue, and teams that learn to avoid it. The goal is consistency and safety without making the architects a bottleneck.',
      analogy: {
        icon: '🛣️',
        title: 'Building codes and paved roads, not a permit office',
        text: 'A city does not ask an official to approve every shelf you put up. It publishes a <b>building code</b>, inspects the few things that can kill people (wiring, structure), and builds good roads so that most people use them. Software governance works the same way: a short list of hard rules checked automatically, advice for the rest, and a paved road that is easier than driving across the fields. The analogy breaks in one place: software rules change every few months, so the rule book itself needs a way to add, test and retire rules.'
      },
      problem: 'A bank has <b>30 teams</b>. After a security breach caused by an outdated library, leadership creates an Architecture Review Board. It meets every two weeks and must approve every design.<br><br>Do the arithmetic. Each team raises about 1.5 designs a month, so <b>45 requests</b> arrive each month. The board meets twice a month and can review about 10 designs per meeting, so it clears <b>20</b>. The queue grows by 25 every month. After three months, 75 designs are waiting.<br><br>Six months later a simple change waits a month for a slot. The architects skim to keep up, so the reviews catch little. Teams stop asking, or call their changes "minor" to skip the board. The board now sees only the projects that could not avoid it, and the risky change ships unreviewed.<br><br>The question this page answers: <b>how do you get consistency and safety across many teams without turning the architects into a bottleneck?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Every design goes to the board',
          text: 'A central <b>Architecture Review Board</b> (ARB) approves every significant change. It feels safe: experienced people look at everything, and nothing ships without their approval. <b>This works while</b> there are only a few teams and a few changes. It stops working when requests arrive faster than the meetings can handle them.',
          scene: {
            nodes: [
              { id: 't', label: 'Product teams', sub: '30 teams', kind: 'team', at: [70, 0] },
              { id: 'arb', label: 'Review board', sub: 'meets every 2 weeks', kind: 'policy', at: [210, 110] },
              { id: 'p', label: 'Production', sub: 'after approval', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 't', to: 'arb' }, { from: 'arb', to: 'p' }],
            flow: ['t>arb', 'arb>p'],
            badges: { arb: ['approve ✓', 'info'] }
          }
        },
        {
          stage: 'breaks',
          title: 'The queue grows and teams route around it',
          text: 'Requests arrive faster than one meeting can clear them. Waits stretch to <b>weeks</b>. Reviews become a formality (a "rubber stamp"), and teams learn to call changes "minor" so they can skip the board. <b>This is the problem:</b> delivery is slower, and the risky change ships anyway, unreviewed. The board bought neither speed nor safety.',
          scene: {
            nodes: [
              { id: 't', label: 'Product teams', sub: 'waiting', kind: 'team', at: [70, 0] },
              { id: 'arb', label: 'Review board', sub: 'backlog 40', kind: 'policy', at: [210, 110] },
              { id: 'p', label: 'Production', sub: 'drift + bypass', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 't', to: 'arb' }, { from: 'arb', to: 'p' }, { from: 't', to: 'p', dashed: true }],
            flow: ['t>arb', 't>p'],
            err: ['arb'], warn: ['p'],
            badges: { arb: ['3–4 wk wait', 'err'], p: ['bypassed', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Automate the rules, advise on the rest',
          text: 'Hard rules become <b>fitness functions</b> that run in every build and fail within minutes. Decisions that need judgement go through an <b>advice process</b>: the team decides after asking the people affected, and writes an ADR. The board turns into a forum that gives advice and looks after the rules. <b>This is the fix because</b> most checks no longer need a meeting, so nothing queues, and every build is checked, not only the designs that were shown to a board. <b>Keep a real approval gate</b> only for the few decisions that are high-risk and hard to undo.',
          scene: {
            nodes: [
              { id: 't', label: 'Product teams', sub: 'decide + ADR', kind: 'team', at: [70, 0] },
              { id: 'ci', label: 'CI checks', sub: 'fitness functions', kind: 'compute', at: [70, 110] },
              { id: 'arb', label: 'Advice forum', sub: 'weekly, optional', kind: 'team', at: [350, 0] },
              { id: 'p', label: 'Production', sub: 'every build checked', kind: 'service', at: [210, 220] }
            ],
            edges: [{ from: 't', to: 'ci' }, { from: 'ci', to: 'p' }, { from: 't', to: 'arb', bidi: true, dashed: true }],
            flow: [['t>ci', 't>arb'], 'ci>p'],
            ok: ['ci', 'p'],
            badges: { ci: ['minutes', 'ok'] }
          }
        }
      ],
      usedBy: ['Thoughtworks (Technology Radar)', 'Spotify (Golden Paths)', 'Netflix (Paved Road)', 'Zalando (open-source Tech Radar)', 'ArchUnit users in Java shops', 'Enterprises that follow The Open Group Architecture Framework (TOGAF), which defines an Architecture Board'],
      whenToUse: [
        'More than a handful of teams share platforms, data or customers, so their choices affect each other',
        'You have <b>regulatory or security rules</b> that must hold everywhere and be provable to an auditor',
        'Integration pain, duplicated tools or "nobody knows what runs where" are slowing you down'
      ],
      whenNot: [
        'One or two teams in one codebase: a shared review habit and <a href="design-principles.html">good principles</a> are enough',
        'As a substitute for platform work: if the right way is hard, build a <a href="platform-engineering.html">golden path</a> before adding rules',
        'To settle every taste question (tabs, frameworks per team): govern interfaces and risks, not internals'
      ],
      glossary: [
        { term: 'Architecture governance', def: 'The way an organisation makes sure the technical decisions of many teams fit together and follow its rules.' },
        { term: 'Architecture Review Board (ARB)', def: 'A central group of senior architects that reviews and approves designs, usually in scheduled meetings.' },
        { term: 'Advice process', def: 'A decision rule: anyone may make an architecture decision, provided they first ask for advice from those affected and those with expertise.' },
        { term: 'Fitness function', def: 'An objective, ideally automatic check of one property of the architecture, such as "the domain layer never imports the web layer".' },
        { term: 'CI', def: 'Continuous integration: the pipeline that automatically builds and tests every change before it is merged.' },
        { term: 'Guardrail vs gate', def: 'A guardrail is an always-on, automatic boundary that teams work within. A gate is a point where work stops until someone approves it.' },
        { term: 'Tech Radar', def: 'A published map of technologies placed in rings (Adopt, Trial, Assess, Hold) that tells teams what is recommended or discouraged.' },
        { term: 'Hold (radar ring)', def: 'The outer ring of the radar: do not start new work with this technology.' },
        { term: 'Golden path (paved road)', def: 'A supported, ready-made way to build and run a typical service, so the compliant choice is also the easiest.' },
        { term: 'Waiver (exception)', def: 'A recorded, time-limited permission to break one rule, with an owner, a reason and an end date.' },
        { term: 'ADR', def: 'Architecture Decision Record: a short document with the context, the decision and its consequences.' },
        { term: 'Principle', def: 'A short written rule of thumb with its reason, such as "services own their data". Detailed rules are derived from it.' },
        { term: 'Layer rule', def: 'A rule about which part of the code may use which other part, for example "business rules must not depend on the web layer".' },
        { term: 'Dependency cycle', def: 'Two or more parts that each need the other. They can no longer be changed or tested separately.' },
        { term: 'p95 latency budget', def: 'A limit on response time for the 95th percentile (p95): 95% of requests must finish within it.' },
        { term: 'Scorecard', def: 'A per-team page of governance numbers: rules passing, open and expired waivers, how long decisions wait.' },
        { term: 'Drift', def: 'The slow way real code moves away from the agreed design when nothing checks it.' },
        { term: 'TOGAF', def: 'The Open Group Architecture Framework: a formal method for enterprise architecture that includes an Architecture Board.' },
        { term: 'ArchUnit and OPA', def: 'Two tools for automatic rules. ArchUnit tests the structure of Java code. Open Policy Agent (OPA) checks policies, for example at deployment.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Few, explicit principles</b>: 5–10 written principles with rationale and implications, not a 200-page standard',
        '<b>Automate what a machine can check</b>: every hard rule becomes a fitness function in CI or a policy checked at deployment',
        '<b>Leave decisions with the teams</b>: teams decide, after asking for advice; architects advise and look after the rules',
        '<b>Decisions leave evidence</b>: ADRs in the code repository are the record an auditor reads, not meeting minutes',
        '<b>Standards have a lifecycle</b>: propose → trial → adopt → retire (deprecate), visible on a radar',
        '<b>Exceptions are a normal, visible part of the system</b>: waivers with owner, reason and end date, reported openly'
      ],
      nonFunctional: [
        'Median wait for an architecture decision &lt; 5 working days (<em>rule of thumb</em>)',
        '≥ 70% of governance rules enforced automatically (<em>target, illustrative</em>)',
        'Fitness-function feedback within the normal CI run (minutes, not days)',
        'Zero <b>expired</b> waivers; the number of open waivers falls from quarter to quarter',
        '100% of services on a supported runtime and no Hold-ring library in production builds',
        'Every architecturally significant change has an ADR linked from the service catalogue'
      ],
      outOfScope: [
        '<b>Ivory tower</b>: architects who write standards that they never build with and that teams never read',
        '<b>Review board bottleneck</b>: one meeting approves everything, so every project waits for it',
        '<b>Rubber stamp</b>: reviews too shallow to catch anything, kept for the paperwork',
        '<b>Standards nobody follows</b>: rules with no check, no owner and no exception path',
        '<b>Permanent exceptions</b>: waivers with no expiry that quietly become the real standard'
      ]
    },

    calculator: {
      intro: 'This models a review board as a queue. Teams produce decisions that need review. Some are settled by automatic checks (fitness functions) and never reach the board. The rest wait for a meeting, and each meeting can review only so many. The number to watch is the <b>load</b>: decisions arriving ÷ review slots. Above 100% the queue grows every month and never clears. Even near 100% the wait becomes very long. With the starting values, about 32 decisions arrive each month for 20 review slots, so the queue grows. Try raising "Share settled by automatic checks" to 70%: the queue becomes stable without adding a single meeting.',
      inputs: [
        { id: 'teams', label: 'Teams', help: 'How many teams make technical decisions that fall under the rules.', min: 2, max: 200, value: 30, log: true },
        { id: 'dpm', label: 'Decisions per team per month that need review', help: 'How many designs or changes each team produces per month that someone or something must check.', min: 0.2, max: 8, value: 1.5, step: 0.1 },
        { id: 'cadence', label: 'Review meetings per month', help: 'How often the board meets. More meetings shorten the wait and cost more reviewer time.', min: 1, max: 20, value: 2 },
        { id: 'cap', label: 'Decisions reviewed per meeting', help: 'How many items the board can properly review in one meeting.', min: 2, max: 30, value: 10 },
        { id: 'auto', label: 'Share settled by automatic checks (no meeting)', help: 'The share of decisions that a fitness function in the build pipeline settles in minutes, so they never join the queue. Higher is better.', min: 0, max: 95, value: 30, unit: '%' },
        { id: 'hrs', label: 'Reviewer hours per decision reviewed by people (all reviewers together)', help: 'Preparation plus meeting time, added up over everyone on the board, for one decision.', min: 0.5, max: 12, value: 3, step: 0.5, unit: 'h' }
      ],
      outputs: [
        { label: 'Decisions needing people per month vs what the board can review', help: 'Arrivals against review slots. Load is arrivals ÷ slots. Above 100% the board can never catch up. Lower is better.', fmt: 'raw', f: (v) => { const g = gov(v); return Math.round(g.manual) + ' arrive · ' + g.capM + ' slots (' + Math.round(g.rho * 100) + '% load)'; } },
        { label: 'Queue after three months', help: 'How many decisions are waiting after one quarter. "Growing" means it gets worse every month. Lower is better.', fmt: 'raw', f: (v) => { const g = gov(v); return g.rho >= 1 ? '≈ ' + g.backlog + ' waiting and growing' : '≈ ' + g.backlog + ' waiting (stable)'; } },
        { label: 'Average wait for a decision reviewed by people', help: 'Calendar days from asking to being reviewed. Lower is better. "Unbounded" means the queue never clears, so no average exists.', fmt: 'raw', f: (v) => { const g = gov(v); return g.wait === null ? 'unbounded (queue grows)' : '≈ ' + g.wait.toFixed(1) + ' calendar days'; } },
        { label: 'Decisions that do not wait for a meeting', help: 'The share settled by automatic checks. Higher is better.', fmt: 'pct', f: (v) => v.auto / 100 },
        { label: 'Reviewer hours per month', help: 'Time the reviewers spend per month. FTE means full-time equivalent: 1.0 FTE is one person doing nothing else (counted as 140 hours a month here). Lower is better.', fmt: 'raw', f: (v) => { const g = gov(v); const done = Math.min(g.manual, g.capM); return Math.round(done * v.hrs) + ' h (≈ ' + (done * v.hrs / 140).toFixed(1) + ' FTE)'; } },
        { label: 'Meetings needed per month to keep the load at 70% or less', help: 'How many meetings a month the board would need so that the load stays at or under 70%, where waits remain short.', fmt: 'raw', f: (v) => Math.ceil(gov(v).manual / (0.7 * v.cap)) + ' meetings' }
      ],
      note: '<b>How the numbers are worked out.</b> Decisions needing people = teams × decisions per team × (1 − automated share). Slots = meetings × decisions per meeting. Load (written ρ) = decisions ÷ slots. Wait = half the gap between meetings (on average you have just missed one) plus the time spent queued. The queued time uses the <em>estimate</em> ρ/(1−ρ), the standard result for a simple queue. Reviewer hours and the 140-hour month for one full-time equivalent (FTE) are <em>illustrative</em>. <b>What to notice:</b> the wait explodes as the load nears 100%, as with any queue, and above 100% no wait can be given at all. Raising the automated share is the cheapest capacity you can add, because it removes arrivals without adding meetings.'
    },

    api: [
      { m: 'DOC', p: 'Architecture principles (v3)', d: 'Each principle has a <b>statement, a reason (rationale) and implications</b>, following the template of The Open Group Architecture Framework (TOGAF). Example: "Services own their data: no shared database tables". Keep 5–10 of them and review them yearly.' },
      { m: 'ADR', p: 'docs/adr/0042-adopt-opentelemetry.md', d: 'Context, decision, consequences, status, and <b>who was asked for advice</b>. It lives next to the code. The list of ADRs is the governance evidence an auditor reads.' },
      { m: 'YAML', p: 'radar/entries.yaml (build-your-own-radar)', d: 'One entry per technology: <code>name, ring, quadrant, isNew, description</code>. Ring moves go through pull requests, so the history of every standard is in Git.' },
      { m: 'POLICY', p: 'Fitness functions (ArchUnit, OPA, budgets)', d: 'Layer rules, no dependency cycles, no library from the Hold ring, a response-time limit for the 95th percentile (p95), and a limit on the severity of findings from security scanners: static application security testing (SAST), which scans your own code, and software composition analysis (SCA), which scans the libraries you use. Written with tools such as ArchUnit and Open Policy Agent (OPA). They run in CI and <b>fail the build</b> with a message that links to the rule and its ADR.' },
      { m: 'SQL', p: 'governance_waiver register', d: 'Rule id, service, owner, reason, compensating control (what reduces the risk in the meantime), <b>expires_on</b>. CI reads it: a valid waiver turns a failure into a warning, and an expired one fails again.' },
      { m: 'GET', p: '/governance/scorecard?team=payments', d: 'The scorecard: % of rules passing, open and expired waivers, number of ADRs, median wait for a decision. Published per team in the developer portal, so drift is visible without a meeting.' }
    ],
    dataModel: [
      { name: 'governance_rule', store: 'Postgres (governance catalogue)', fields: [['rule_id', 'text', 'pk'], ['title', 'text'], ['kind', 'AUTOMATED|ADVISORY'], ['severity', 'BLOCK|WARN'], ['adr_ref', 'text'], ['lifecycle', 'PROPOSED|TRIAL|ADOPTED|DEPRECATED']], note: 'The single list of what is governed. Each automated rule points at the fitness function that enforces it and the ADR that explains it.' },
      { name: 'governance_waiver', store: 'Postgres', fields: [['id', 'bigint identity', 'pk'], ['rule_id', 'text', 'fk'], ['service', 'text', 'idx'], ['owner', 'text'], ['reason', 'text'], ['expires_on', 'date', 'idx'], ['approved_by', 'text']], note: 'No row without an expiry. A nightly job lists waivers expiring in 14 days and pings owners.' },
      { name: 'radar_blip', store: 'Git (YAML) → catalogue', fields: [['name', 'text', 'pk'], ['quadrant', 'techniques|platforms|tools|languages'], ['ring', 'adopt|trial|assess|hold'], ['moved_at', 'date'], ['description', 'text']], note: 'Fitness functions read the Hold list to block new uses of discouraged libraries.' },
      { name: 'decision_log', store: 'Postgres (from ADR front-matter)', fields: [['adr_id', 'text', 'pk'], ['service', 'text', 'idx'], ['opened_at', 'timestamptz'], ['decided_at', 'timestamptz'], ['advice_from', 'text[]']], note: 'decided_at − opened_at gives the decision lead time: the metric that tells you whether governance is a bottleneck.' }
    ],

    architecture: {
      title: 'Governance as a feedback system',
      nodes: [
        { id: 'principles', label: 'Principles', sub: '5–10, with rationale', kind: 'policy', wide: [110, 40], tall: [70, 0], tip: 'The few rules that everything else is built on, for example "services own their data", "secure by default", "prefer managed services".' },
        { id: 'radar', label: 'Tech Radar', sub: 'Adopt·Trial·Assess·Hold', kind: 'policy', wide: [330, 40], tall: [210, 0], tip: 'Where each technology stands: Adopt, Trial, Assess or Hold. Hold means "do not start new work with this". Fitness functions read this list.' },
        { id: 'golden', label: 'Golden paths', sub: 'templates · platform', kind: 'service', wide: [560, 40], tall: [350, 0], tip: 'Service templates and platform defaults that already satisfy most rules. The compliant way is the easy way.' },
        { id: 'arb', label: 'Review board', sub: 'gate (classic model)', kind: 'policy', wide: [800, 40], tall: [350, 105], tip: 'The classic central Architecture Review Board (ARB). Useful for a few high-risk decisions that are hard to undo. A bottleneck when used for everything.' },
        { id: 'teams', label: 'Product teams', sub: 'decide + own', kind: 'team', wide: [110, 160], tall: [70, 105], tip: 'Teams make decisions and own the consequences. Under the advice process they must ask for advice, not for permission.' },
        { id: 'forum', label: 'Advice forum', sub: 'weekly, open', kind: 'team', wide: [330, 160], tall: [210, 105], tip: 'Andrew Harmel-Law\'s Architecture Advisory Forum: a regular, open meeting where decisions in flight are discussed and advice is offered. It does not approve.' },
        { id: 'adr', label: 'ADR repository', sub: 'decision evidence', kind: 'store', wide: [560, 160], tall: [210, 210], tip: 'Architecture decision records in each code repository (or one central list). They show what was decided, why, and who was asked.' },
        { id: 'metrics', label: 'Scorecards', sub: 'wait · % pass · waivers', kind: 'store', wide: [800, 160], tall: [350, 210], tip: 'Governance in numbers: how long decisions take, % of rules passing, open and expired waivers, use of Hold-ring technology.' },
        { id: 'waiver', label: 'Waiver register', sub: 'owner · expiry', kind: 'policy', wide: [110, 280], tall: [210, 315], tip: 'Time-limited exceptions. A valid waiver turns a failing check into a warning until its end date.' },
        { id: 'ci', label: 'CI fitness checks', sub: 'ArchUnit · OPA · budgets', kind: 'compute', wide: [330, 280], tall: [70, 315], tip: 'Fitness functions: automatic architecture checks in every build, run by continuous integration (CI). They cover dependency rules, cycles, banned libraries, response-time limits and security scans.' },
        { id: 'prod', label: 'Production', sub: 'only checked builds', kind: 'service', wide: [560, 280], tall: [70, 420], tip: 'Only builds that pass (or hold a valid waiver) deploy.' }
      ],
      edges: [
        { from: 'principles', to: 'radar' },
        { from: 'radar', to: 'ci', dashed: true, bend: 0.35 },
        { from: 'golden', to: 'teams', bend: -0.12 },
        { from: 'teams', to: 'forum', bidi: true },
        { from: 'forum', to: 'adr' },
        { from: 'teams', to: 'arb', bend: 0.25 },
        { from: 'arb', to: 'adr' },
        { from: 'teams', to: 'ci' },
        { from: 'waiver', to: 'ci', dashed: true },
        { from: 'ci', to: 'prod' },
        { from: 'ci', to: 'metrics', dashed: true },
        { from: 'adr', to: 'metrics', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'advice', title: 'A team decides after asking for advice', tone: 'ok',
        steps: [
          { text: 'The Payments team wants to replace its own retry code with a ready-made library that handles retries and failures. Under the <b>advice process</b> the team may decide this itself, provided it first asks the people affected and the people who know the subject.', nodes: ['teams'], badges: { teams: 'draft ADR-0042' } },
          { text: 'They check the <b>Tech Radar</b> first. The library Resilience4j is in the <b>Adopt</b> ring, so it is recommended, and a ready template exists.', status: 'correct', flow: ['principles>radar', 'golden>teams'], badges: { radar: ['Adopt', 'ok'] } },
          { text: 'They bring the draft to the weekly <b>advice forum</b>. The lead of site reliability engineering (SRE), the team that keeps production running, points out a danger: the default number of retries would flood the card network with requests during an outage. This is advice, not a veto.', status: 'correct', flow: ['teams>forum'], badges: { forum: 'advice given' } },
          { text: 'The team changes the design: a limit on total retries, and a small random delay between them. Then it decides and merges the <b>ADR</b>, with the names of the people it asked. Time taken: 4 days, with no approval queue.', status: 'correct', flow: ['forum>adr', 'adr>metrics'], ok: ['adr'], badges: { metrics: ['decided in 4 days', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose the advice process</b> for most decisions that need judgement: it is fast, and the team keeps ownership. <b>Do not rely on it alone</b> for the few decisions that are high-risk and hard to undo, such as a new vendor that will hold customer data. Keep a real approval for those.', status: 'choose', nodes: ['forum', 'adr'], badges: { forum: ['advice, not approval', 'info'] } }
        ]
      },
      {
        id: 'ci', title: 'An automatic rule stops a bad change', tone: 'warn',
        steps: [
          { text: 'A developer adds a quick fix: a class in the <b>domain</b> layer (the business rules) now imports a class from the <b>web</b> layer (a data transfer object, the shape of a web response). In code review the change looks harmless. <b>This is the problem:</b> the business rules now depend on the web format.', status: 'problem', flow: ['teams>ci'], badges: { teams: 'change #812' } },
          { text: 'The layer rule, written with the <b>ArchUnit</b> library, runs in CI and fails in under a minute: <code>domain..</code> must not depend on <code>web..</code>. The message links to the rule and to its ADR. <b>This is the guardrail doing its job.</b>', status: 'correct', nodes: ['ci'], err: ['ci'], badges: { ci: ['layer rule ✗', 'err'] }, tone: 'err' },
          { text: 'The developer moves the conversion into the web layer. The build is green. No architect was involved, and the feedback came while the code was still fresh in mind.', status: 'fix', flow: ['ci>prod'], ok: ['ci', 'prod'], badges: { ci: ['all rules ✓', 'ok'] }, tone: 'ok' },
          { text: 'The result is recorded: the share of builds that pass each rule, per team. Architects can see <b>which rules cause trouble</b>, and whether a rule or a template needs fixing.', status: 'correct', flow: ['ci>metrics'], badges: { metrics: '98.4% pass' } },
          { text: '<b>Choose an automatic check</b> for every rule a machine can test: dependencies, banned libraries, response-time limits, security scans. <b>Keep people</b> for questions of judgement. A check that often fails for no good reason must be repaired quickly, or teams stop trusting all of them.', status: 'choose', nodes: ['ci'], badges: { ci: ['machine-checkable', 'ok'] } }
        ]
      },
      {
        id: 'waiver', title: 'An exception with an end date', tone: 'info',
        steps: [
          { text: 'The radar moves an old XML library to <b>Hold</b>. An old billing service depends on it and cannot switch before the end-of-quarter change freeze. Without an exception its builds would now fail.', status: 'problem', flow: ['radar>ci'], nodes: ['ci'], warn: ['ci'], badges: { radar: ['moved to Hold', 'warn'] } },
          { text: 'The team files a <b>waiver</b>: the rule, the service, the owner, the reason, what reduces the risk in the meantime (input validation), and an end date: <b>31 March</b>.', status: 'correct', flow: ['waiver>ci'], badges: { waiver: 'until 31 March' } },
          { text: 'CI now reports the Hold library as a <b>warning</b>, not a failure, and shows the days left. Builds keep shipping. The risk is accepted for a limited time, and everyone can see it.', status: 'tradeoff', flow: ['ci>prod'], ok: ['prod'], badges: { ci: ['warning: 42 days left', 'warn'] } },
          { text: 'On 1 April the waiver ends and the build <b>fails again</b>. Either the migration is done, or the owner must renew the waiver with a reason, and that shows on the scorecard. <b>This is right:</b> the exception cannot quietly become permanent.', status: 'correct', nodes: ['ci', 'metrics'], err: ['ci'], badges: { ci: ['waiver expired', 'err'], metrics: '1 expired' }, tone: 'err' },
          { text: '<b>Always allow exceptions that have an owner, a reason and an end date.</b> "No exceptions" makes teams hide problems or switch the rule off. An exception with no end date quietly becomes the real standard.', status: 'choose', nodes: ['waiver'], badges: { waiver: ['owner + end date', 'ok'] } }
        ]
      },
      {
        id: 'bottleneck', title: 'What goes wrong: every design waits for the board', tone: 'err',
        steps: [
          { text: 'Every design must pass the <b>review board (ARB)</b>. It meets twice a month and can review about 10 items each time. 30 teams raise about 45 items a month.', status: 'problem', flow: ['teams>arb'], hot: ['arb'], badges: { arb: ['45 in · 20 out', 'err'] }, tone: 'err' },
          { text: 'The queue grows by about 25 a month. Waits pass four weeks. The architects skim to keep up, and the review becomes a <b>rubber stamp</b>: approval without real inspection.', status: 'problem', nodes: ['arb'], err: ['arb'], badges: { arb: ['75 waiting', 'err'] } },
          { text: 'Teams call their changes "minor" and ship without review. The board sees less, approves more, and catches less risk than before it existed. <b>This is the wrong outcome on both counts:</b> slower and less safe.', status: 'wrong', flow: ['teams>ci', 'ci>prod'], warn: ['prod'], badges: { prod: ['unreviewed', 'warn'] }, tone: 'warn' },
          { text: '<b>The fix:</b> automate the rules a machine can check, and turn the board into an advice forum. Keep a real <b>gate</b> only for a few high-risk decisions that are hard to undo, such as a new vendor that holds customer data or a new kind of database.', status: 'fix', flow: ['teams>forum', 'forum>adr', 'teams>ci'], hidden: ['arb'], ok: ['forum', 'ci'], tone: 'ok' },
          { text: '<b>A board that approves everything is the wrong choice</b> once requests arrive faster than it can review them. <b>Choose a gate</b> only for a short, named list of decision types. Everything else goes to automatic checks or to advice.', status: 'choose', nodes: ['forum', 'ci'], badges: { forum: ['advice by default', 'info'] } }
        ]
      },
      {
        id: 'scale', title: 'Two hundred teams, one radar', tone: 'warn',
        steps: [
          { text: 'With 200 teams, one forum cannot hear every decision. Split it by business area (domain), each with its own advice forum, and keep <b>one radar and one set of principles</b> for everyone.', status: 'fix', nodes: ['forum', 'radar', 'principles'], badges: { forum: '×6 domains' } },
          { text: 'Golden paths do most of the work: a new service starts from a template that already passes every automatic rule.', status: 'correct', flow: ['golden>teams', 'teams>ci', 'ci>prod'], ok: ['golden'], badges: { golden: ['80% of new services', 'ok'] } },
          { text: 'Fitness functions now guard thousands of builds a day. Watch for rules that are <b>slow or fail at random</b> (flaky). A rule that raises false alarms gets waived everywhere, and then it protects nothing.', status: 'problem', nodes: ['ci'], warn: ['ci'], badges: { ci: ['false alarms?', 'warn'] }, tone: 'warn' },
          { text: 'Scorecards replace status meetings: time to decide, % of rules passing, waivers open and expired, per domain. Architects spend their time where the numbers are bad.', status: 'correct', flow: ['ci>metrics', 'adr>metrics'], ok: ['metrics'], tone: 'ok' },
          { text: '<b>At this size, choose</b> many local advice forums, one shared radar, golden paths and scorecards. <b>Do not choose</b> one central meeting for everything, and do not let each area write its own rule book, or the consistency is gone.', status: 'choose', nodes: ['radar', 'golden'], badges: { radar: ['one for all', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask one question about each rule or decision: <b>can a machine check it?</b> A healthy organisation uses several of the choices below at the same time.', status: 'choose', nodes: ['ci'], badges: { ci: ['machine-checkable?', 'info'] } },
          { text: '<b>A machine can check it</b> (dependencies, banned libraries, response time, security scans): choose a <b>fitness function in CI</b>. Feedback comes in minutes and nobody waits for a meeting.', status: 'correct', flow: ['teams>ci', 'ci>prod'], ok: ['ci', 'prod'], badges: { ci: ['every build', 'ok'] }, tone: 'ok' },
          { text: '<b>It needs judgement and can be changed later</b>: choose the <b>advice process</b>. The team decides after asking, and writes an ADR.', status: 'correct', flow: ['teams>forum', 'forum>adr'], ok: ['forum', 'adr'], tone: 'ok' },
          { text: '<b>It is high-risk and hard to undo</b> (a vendor that holds customer data, a new database engine): choose a real <b>approval gate</b>. You pay with waiting time, so keep the list short.', status: 'tradeoff', flow: ['teams>arb', 'arb>adr'], badges: { arb: ['short list only', 'warn'] } },
          { text: '<b>It is a choice of technology</b>: recommend with a <b>radar</b> and make it easy with <b>golden paths</b>. Make a technology compulsory only where security or working together demands it.', status: 'correct', flow: ['principles>radar', 'golden>teams'], ok: ['radar', 'golden'], tone: 'ok' },
          { text: '<b>A rule does not fit one team right now</b>: grant a <b>waiver</b> with an owner, a reason and an end date.', status: 'correct', flow: ['waiver>ci'], ok: ['waiver'], badges: { waiver: ['end date', 'ok'] }, tone: 'ok' },
          { text: '<b>Only one or two teams in one codebase</b>: you need none of this machinery. A shared habit of code review and a few written principles are enough.', status: 'choose', nodes: ['teams', 'principles'], badges: { teams: ['keep it light', 'info'] } },
          { text: '<b>Never</b>: a board that must approve everything; a rule with no check and no owner; an exception with no end date; standards written by people who never build with them.', status: 'wrong', nodes: ['arb', 'waiver'], err: ['arb'], badges: { arb: ['not for everything', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are setting up governance for an organisation of about 30 teams. Choose who decides (the model), how the rules are checked, and whether exceptions are possible. The diagram shows which parts exist in your setup. Then read the meters and the verdict: a long green bar is good, a short red bar is bad. The scores are <em>illustrative</em>.',
      meterHelp: {
        'Consistency': 'How alike the teams\' systems are in the things that matter: interfaces, security, tools. Higher is better.',
        'Delivery speed': 'How long a team waits for governance feedback before it can ship: minutes, days or weeks. A longer bar means faster. Higher is better.',
        'Team autonomy': 'How much teams decide for themselves. A low bar means they must ask permission. Higher is better.',
        'Risk caught': 'The share of known risks (security holes, forbidden dependencies) found before production. Higher is better.',
        'Architect load': 'How the architects spend their time. A long bar means a light load: they look after rules and give advice. A short bar means they review all day. Higher is better.'
      },
      controls: [
        { id: 'model', label: 'Governance model', hint: 'Who makes architecture decisions, and what a team must do before it acts.', type: 'seg', value: 'guard', options: [
          { v: 'none', l: 'No governance', hint: 'Every team does what it likes. Fastest at first. Systems drift apart and nobody sees the risks.' }, { v: 'arb', l: 'Central ARB gate', hint: 'An Architecture Review Board (ARB) must approve every design. Experienced eyes on everything, but teams queue for weeks.' }, { v: 'advice', l: 'Advice process + ADRs', hint: 'Teams decide after asking for advice and write a decision record (ADR). Fast and owned by the team. Nothing checks the result afterwards unless you add automatic checks.' }, { v: 'guard', l: 'Guardrails + fitness fns + radar', hint: 'Automatic rules (fitness functions), a tech radar and ready templates, plus advice for the rest. The right way is the easy way. It takes platform work to build.' }] },
        { id: 'enf', label: 'How rules are checked', hint: 'What makes sure a rule is actually followed.', type: 'seg', value: 'ci', options: [
          { v: 'manual', l: 'Manual review', hint: 'A person checks the design once, at review time. Can judge anything. The code drifts afterwards and nobody notices.' }, { v: 'ci', l: 'CI fitness functions', hint: 'Automatic checks in continuous integration (CI) run on every change and answer in minutes. They only cover rules a machine can test.' }] },
        { id: 'exc', label: 'Exception handling', hint: 'What a team can do when a rule does not fit its case.', type: 'seg', value: 'expiring', options: [
          { v: 'none', l: 'No exceptions', hint: 'Rules have no way out. Simple to state. A rule that does not fit is ignored, hidden or blocks a release.' }, { v: 'expiring', l: 'Expiring waivers', hint: 'A recorded exception with an owner, a reason and an end date. Exceptions stay visible and temporary. Someone must track them.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0.03, Math.min(0.97, x));
        const M = s.model, ci = s.enf === 'ci', W = s.exc === 'expiring';
        let cons = { none: 0.15, arb: 0.6, advice: 0.5, guard: 0.7 }[M] + (ci ? 0.2 : 0) + (W ? 0 : -0.08);
        let speed = { none: 0.9, arb: 0.2, advice: 0.7, guard: 0.75 }[M] + (ci ? 0.1 : -0.12) + (W ? 0.05 : -0.15);
        let auto = { none: 0.95, arb: 0.15, advice: 0.8, guard: 0.7 }[M] + (ci ? 0.05 : -0.05) + (W ? 0.05 : -0.1);
        let risk = { none: 0.1, arb: 0.45, advice: 0.5, guard: 0.65 }[M] + (ci ? 0.25 : 0) + (W ? 0.03 : -0.1);
        let load = { none: 0.95, arb: 0.15, advice: 0.6, guard: 0.7 }[M] + (ci ? 0.15 : -0.15) + (W ? -0.03 : 0.05);
        if (M === 'none') { cons = Math.min(cons, 0.35); risk = Math.min(risk, 0.35); }
        if (M === 'arb' && !W) risk -= 0.1; // teams relabel changes to dodge a no-exception gate
        const word = (x, a, b, d) => (x >= 0.7 ? a : x >= 0.45 ? b : d);
        const metrics = [
          { k: 'Consistency', v: word(cons, 'high, checked every build', 'partial', 'low: every team differs'), s: c(cons) },
          { k: 'Delivery speed', v: word(speed, 'minutes of feedback', 'days of waiting', 'weeks in a queue'), s: c(speed) },
          { k: 'Team autonomy', v: word(auto, 'teams decide', 'decide within rules', 'ask permission'), s: c(auto) },
          { k: 'Risk caught', v: word(risk, 'most known risks', 'some', 'little, or too late'), s: c(risk) },
          { k: 'Architect load', v: word(load, 'looking after rules', 'advising', 'reviewing all day'), s: c(load), hint: 'longer bar = lighter load' }
        ];
        const notes = [];
        if (M === 'none') notes.push('No governance is fine for 2–3 teams. At 30 you get <b>five different logging tools</b>, interfaces that do not fit together, and nobody who can answer "where do we use library X?" during an incident.');
        if (M === 'arb') notes.push('A gate turns the architects into a queue. A load near 100% means waits of weeks (see <b>Model it</b>). Keep a gate only for <b>rare decisions that are hard to undo</b>.');
        if (M === 'advice') notes.push('The advice process (Harmel-Law) keeps decisions with the team, but nothing <b>checks</b> the outcome. Pair it with fitness functions so agreed rules stay true after the meeting.');
        if (M === 'guard') notes.push('A radar, golden paths and fitness functions make the right choice the easy one and check it on every build. Keep an advice forum for the questions of judgement that no rule can express.');
        if (!ci) notes.push('Manual review checks a design <b>once</b>, at review time. The code drifts afterwards. A rule in CI checks it on every change.');
        if (!W) notes.push('With no exception path, a rule that does not fit is either ignored or blocks a release. Teams learn to hide things rather than ask.');
        if (W) notes.push('Waivers with an <b>end date</b> keep exceptions visible and temporary. Report the number of open and expired waivers on the scorecard.');
        let verdict;
        if (M === 'none') verdict = '❌ <b>Bad for 30 teams.</b> It is fast for a few months. Then the systems stop fitting together and nobody manages the risks that cross team borders. <b>To fix it:</b> choose Guardrails + fitness fns + radar, or at least Advice process + ADRs. No governance is fine only for two or three teams.';
        else if (M === 'arb' && !ci) verdict = '❌ <b>Bad: the classic review-board bottleneck.</b> A central gate with manual checks is slow, overloads the architects, and teams find ways around it. <b>To fix it:</b> move the checkable rules to CI fitness functions and change the model to Advice process or Guardrails. Keep a gate only for rare decisions that are hard to undo.';
        else if (M === 'arb') verdict = '⚠ <b>Half fixed.</b> CI catches the basic rule breaks, which is good, but every decision still waits for a meeting. <b>To fix it:</b> change the model to Advice process or Guardrails for most changes, and keep the board for a short list of high-risk decisions.';
        else if (M === 'guard' && ci && W) verdict = '✅ <b>Good for an organisation with many teams.</b> Guardrails, not gates: automatic rules on every build, a radar for technology choices, waivers with an end date, and advice for the rest. Teams move fast and the known risks are still caught. This is the answer to give in an interview.';
        else if (!ci) verdict = '⚠ <b>Good intent, but nothing checks the result.</b> Rules agreed in a review are followed on that day, and the code drifts afterwards. <b>To fix it:</b> set "How rules are checked" to CI fitness functions for every rule a machine can test.';
        else if (!W) verdict = '⚠ <b>Too rigid.</b> The rules are checked, which is good, but a team with a real reason has no way to get an exception. Rules then get switched off or ignored. <b>To fix it:</b> set Exception handling to Expiring waivers.';
        else verdict = '👍 <b>Good: fast, and the teams own their decisions.</b> The advice process with automatic checks and waivers works well. <b>To make it better:</b> choose Guardrails + fitness fns + radar, so that a radar and golden paths make the recommended choices obvious and easy.';
        const hide = [];
        if (M !== 'arb') hide.push('arb');
        if (M === 'arb' || M === 'none') hide.push('forum');
        if (M !== 'guard') hide.push('golden', 'radar');
        if (!ci) hide.push('ci');
        if (!W) hide.push('waiver');
        if (M === 'none') hide.push('principles', 'adr');
        const flow = [];
        if (M === 'guard') flow.push('golden>teams');
        if (M === 'arb') flow.push('teams>arb', 'arb>adr');
        if (M === 'advice' || M === 'guard') flow.push('teams>forum', 'forum>adr');
        if (ci) { if (W) flow.push('waiver>ci'); flow.push('teams>ci', 'ci>prod', 'ci>metrics'); }
        const badges = {};
        if (M === 'arb') badges.arb = ['queue: weeks', 'err'];
        if (ci) badges.ci = ['every build', 'ok'];
        if (W) badges.waiver = ['expiry ⏱', 'info'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), hide, flow, badges,
          labels: { teams: { label: 'Product teams', sub: M === 'arb' ? 'ask permission' : M === 'none' ? 'anything goes' : 'decide + own' } },
          hot: M === 'arb' ? ['arb'] : [],
          warn: M === 'none' ? ['teams'] : [],
          err: M === 'arb' && !ci ? ['arb'] : [],
          ok: ci ? ['ci'] : []
        };
      }
    },

    widget: {
      title: 'CI fitness-function runner',
      caption: 'This is a small build pipeline that checks four architecture rules on a sample service. <b>Left:</b> the service. Boxes are its code packages (web, app, domain, infra), rounded shapes are libraries, and arrows mean "depends on". <b>Right:</b> a tech radar with four rings; Hold, the outer ring, means "do not use for new work". Below them, the list shows each rule as passing, failing or waived, and says why it matters and how to fix it. Try this order. Press one of the <b>＋</b> buttons to make a bad change, and watch a rule fail and the build turn red. Press the same button again to undo it. Next, add the Hold library, choose that rule under <b>Waive</b> and press <b>Grant waiver</b>: the failure becomes a warning. Press <b>Move clock +30 days</b> twice: the waiver runs out and the build fails again. Last, tap the numbered dot of a library that the service uses (a filled dot) until it reaches Hold: a rule starts failing although no code changed.'
    },

    realWorld: {
      intro: 'The modern practice moved from approval boards towards advice, automation and paved roads. These are the primary write-ups.',
      timeline: [
        { when: '1990s → today', who: 'The Open Group', title: 'TOGAF: Architecture Board and compliance reviews', text: 'TOGAF describes an <b>Architecture Board</b> that owns the architecture and signs off <b>Architecture Compliance reviews</b>, with checklists per domain, and a principles template (statement, rationale, implications). Common critique: applied literally it is heavyweight and slow for product teams; most organisations tailor it.', src: 0 },
        { when: '2010', who: 'Thoughtworks', title: 'Technology Radar', text: 'Thoughtworks publishes its radar twice a year: blips in four quadrants placed in rings. Adopt means proven and mature; <b>Trial</b> needs production experience; Assess is worth exploring. The outer ring was <b>Hold</b>; recent editions call it <b>Caution</b>. Blips normally appear for one edition unless they move.', src: 1 },
        { when: '2011', who: 'Michael Nygard', title: 'Documenting Architecture Decisions', text: 'Nygard proposed short <b>Architecture Decision Records</b> kept with the code: context, decision, status, consequences. ADR logs became the lightweight evidence trail that governance can point to.', src: 2 },
        { when: '2016', who: 'Zalando', title: 'Open-sourced Tech Radar', text: 'Zalando published its own radar and released the visualisation code so others could <b>build their own</b>. Its radar is how teams see which technologies are recommended company-wide.', src: 3 },
        { when: '2017 · 2022', who: 'Ford, Parsons, Kua (+ Sadalage)', title: 'Building Evolutionary Architectures', text: 'Introduced <b>architectural fitness functions</b>: objective checks of an architectural characteristic, atomic or holistic, triggered or continual. The 2nd edition (2022) focuses on <b>automating architectural governance</b> with them.', src: 4 },
        { when: '2018', who: 'Netflix', title: 'Full cycle developers and the paved road', text: 'Netflix describes central teams building a common platform, the <b>paved road</b>, while each team keeps the freedom to deviate from it. Governance by making the supported way the attractive way.', src: 5 },
        { when: '2020', who: 'Spotify', title: 'Golden Paths against fragmentation', text: 'Spotify introduced <b>Golden Paths</b>, opinionated supported routes for building backend, client, data and ML software, to fight a fragmented ecosystem. The first began as a Hack Week project.', src: 6 },
        { when: '2021', who: 'Andrew Harmel-Law', title: 'Scaling the Practice of Architecture, Conversationally', text: 'On martinfowler.com: the <b>advice process</b> has one rule and one qualifier: <b>anyone can make an architectural decision</b>, as long as they first seek advice from everyone meaningfully affected and from people with expertise. Supported by ADRs, an advisory forum, principles and a tech radar. Expanded in his 2024 book <i>Facilitating Software Architecture</i>.', src: 7 },
        { when: 'today', who: 'TNG · ArchUnit', title: 'Architecture rules as unit tests', text: 'ArchUnit checks package and class dependencies, layers and slices (including <b>cycles</b>) as JUnit tests, the most common way Java shops automate structural governance.', src: 8 }
      ],
      lessons: [
        'Separate <b>checkable rules</b> (automate them) from <b>judgement calls</b> (advise on them).',
        'Seek advice, not permission: decision speed is a governance outcome, so measure it.',
        'Make the governed choice the <b>easy</b> one: radar + golden paths beat mandates.',
        'Every exception has an owner and an <b>expiry</b>; report them openly.',
        'Keep a hard gate only for rare, irreversible, high-risk decisions.'
      ],
      sources: [
        { title: 'The TOGAF Standard: Architecture Capability and Governance', url: 'https://pubs.opengroup.org/togaf-standard/ea-capability-and-governance/index.html', pub: 'The Open Group' },
        { title: 'Technology Radar FAQ', url: 'https://www.thoughtworks.com/en-in/radar/faq', pub: 'Thoughtworks' },
        { title: 'Documenting Architecture Decisions', url: 'https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions', pub: 'Michael Nygard, Cognitect blog, 2011' },
        { title: 'Zalando\'s Tech Radar: All you need to know', url: 'https://engineering.zalando.com/posts/2016/05/zalando-tech-radar.html', pub: 'Zalando Engineering, 2016' },
        { title: 'Building Evolutionary Architectures, 2nd edition', url: 'https://www.thoughtworks.com/en-us/insights/books/building-evolutionaryarchitectures-second-edition', pub: 'Ford, Parsons, Kua, Sadalage (O\'Reilly / Thoughtworks), 2022' },
        { title: 'Netflix full cycle developers', url: 'https://www.infoq.com/news/2018/06/netflix-full-cycle-developers/', pub: 'InfoQ on the Netflix Technology Blog, 2018' },
        { title: 'How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem', url: 'https://engineering.atspotify.com/2020/8/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem', pub: 'Spotify Engineering, 2020' },
        { title: 'Scaling the Practice of Architecture, Conversationally', url: 'https://martinfowler.com/articles/scaling-architecture-conversationally.html', pub: 'Andrew Harmel-Law, martinfowler.com, 2021' },
        { title: 'ArchUnit User Guide', url: 'https://archunit.org/userguide/html/000_Index.html', pub: 'TNG Technology Consulting' },
        { title: 'Build Your Own Radar', url: 'https://github.com/thoughtworks/build-your-own-radar', pub: 'Thoughtworks (open source)' },
        { title: 'Zalando Tech Radar (live)', url: 'https://opensource.zalando.com/tech-radar', pub: 'Zalando' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Who decides', '<b>Central ARB</b> approves', '<b>Advice process</b>: team decides after seeking advice', 'Advice by default; a board only for rare decisions that are costly to undo (a new vendor that receives personally identifiable information (PII), a new database engine)'],
        ['How rules hold', '<b>Gate</b>: stop until approved', '<b>Guardrail</b>: an automatic check that is always on', 'Guardrails for anything a machine can check; gates only where a machine cannot judge and the risk is high'],
        ['Enforcement point', '<b>Design review</b> (once, early)', '<b>Continuous integration (CI) / deployment policy</b> (every change)', 'Both: the review shapes the idea, and CI stops the code from drifting away from it afterwards'],
        ['Standards', '<b>Mandated list</b>', '<b>Radar + golden paths</b> (recommended, supported)', 'Make compulsory only what security and working together require; recommend the rest and make it easy'],
        ['Exceptions', '<b>None allowed</b>', '<b>Expiring waivers</b> with owner', 'Always allow exceptions that have a reason and an end date; a rule of "no exceptions" only hides them'],
        ['Framework', '<b>TOGAF-style</b> formal enterprise architecture (EA) process', '<b>Lightweight</b>: principles, ADRs, radar, fitness functions', 'Formal where regulators expect it (cut down to what you need); lightweight for product engineering']
      ]
    },
    failures: [
      { f: 'Ivory tower architecture', detect: 'Standards written by people who do not build with them; teams cannot name the principles; rules contradict the platform', fix: 'Architects work alongside teams and own a golden path; every rule has an ADR and a fitness function, otherwise it is only advice' },
      { f: 'Review board bottleneck', detect: 'Decisions take weeks; board load near 100%; the agenda is always full', fix: 'Automate the rules a machine can check, switch to the advice process, keep a gate only for a short list of high-risk decision types' },
      { f: 'Rubber stamp reviews', detect: 'Approval rate close to 100%; reviews under 10 minutes; incidents trace back to approved designs', fix: 'Review fewer things more deeply; replace checklist reviews with automatic checks, and review the rest by walking through concrete failure scenarios' },
      { f: 'Standards nobody follows', detect: 'Share of services that follow the rule unknown or low; many services on Hold-ring technology; "we didn\'t know"', fix: 'Publish the radar where developers look (the developer portal, automatic comments on pull requests), add a check, and provide a way to migrate' },
      { f: 'Permanent exceptions', detect: 'Waivers without expiry or renewed many times; open waiver count rising', fix: 'A compulsory end date, automatic reminders, reporting on the scorecard; a waiver renewed again and again means the rule needs changing' },
      { f: 'Flaky or slow fitness functions', detect: 'The rule fails at random, not because of code changes (flaky); teams waive or switch it off everywhere', fix: 'Treat rules like product code: tests, an owner, fast feedback. Start a new rule as a warning (WARN) and make it fail the build (BLOCK) once it is stable' },
      { f: 'Governance by surprise', detect: 'Radar change breaks builds overnight; teams learn of a rule from a red pipeline', fix: 'A lifecycle with notice: propose → trial → adopt → retire; a new rule only warns for a period before it blocks' }
    ],

    interview: [
      { q: 'Why does an organisation need architecture governance, and what is the tension?', a: '<p>Governance protects what no single team owns: <b>consistency</b> (systems that integrate and can be operated the same way), <b>risk</b> (security, compliance, data protection) and <b>interoperability</b> (shared interfaces (APIs), login and identity, events).</p><p>The tension is with <b>team autonomy and flow</b>. Every central decision is a queue, and teams that wait lose context and speed. Good governance gets the shared outcomes with the <b>fewest blocking points</b>: automate the checkable, advise on the rest.</p>', lvl: 'core' },
      { q: 'What is the architecture advice process?', a: '<p>Described by Andrew Harmel-Law on martinfowler.com (2021): <b>anyone can make an architectural decision</b>, with one qualifier: before deciding, they must seek advice from <b>everyone meaningfully affected</b> and from <b>people with expertise</b>.</p><p>Advice is not permission: the decider owns the decision and need not follow it, but must listen. It is supported by architecture decision records (ADRs), an <b>architecture advisory forum</b>, principles and a tech radar.</p><p>Common misreading: "no governance". It is a different decision mechanism that still leaves evidence and still sits inside agreed principles and automated rules.</p>', lvl: 'core' },
      { q: 'Guardrails vs gates: what is the difference and when do you use each?', a: '<p>A <b>gate</b> stops work until a person approves (a review board, a sign-off). A <b>guardrail</b> is an always-on boundary checked automatically (a rule in continuous integration (CI), a deployment policy, a platform default).</p><p>Use guardrails for anything a machine can check: dependencies, banned libraries, encryption settings, response-time limits (latency budgets). Keep gates for <b>rare, high-risk, hard-to-reverse</b> decisions where judgement is needed, and give them a service-level target for how fast they answer.</p>', lvl: 'core' },
      { q: 'What is a fitness function? Give examples you would automate.', a: '<p>From <i>Building Evolutionary Architectures</i> (Ford, Parsons, Kua, 2017): an <b>objective function used to assess how close an architecture is to a goal</b>. They can check one property (atomic) or the whole system (holistic), and run on an event (triggered) or all the time (continual).</p><ul><li><b>ArchUnit</b>: the domain code must not depend on the web code; no cycles between packages.</li><li><b>Dependency policy</b> (Open Policy Agent (OPA) or a build plugin): no library on the radar\'s Hold list.</li><li><b>Performance budget</b>: 95th percentile (p95) response time under 200 ms in a load-test stage.</li><li><b>Security scan</b>: no critical CVEs (Common Vulnerabilities and Exposures: publicly listed security holes) found by software composition analysis (SCA), and no secrets in code.</li></ul><p>Each one fails the build with a message pointing to the rule and its architecture decision record (ADR).</p>', lvl: 'core' },
      { q: 'How does a tech radar work, and how would you run one internally?', a: '<p>Thoughtworks places technologies ("blips") in four quadrants (techniques, platforms, tools, languages and frameworks) and four rings: <b>Adopt</b>, <b>Trial</b>, <b>Assess</b>, <b>Hold</b> (renamed Caution in recent editions).</p><p>Internally: keep entries in Git (the open-source build-your-own-radar tool reads CSV or JSON files). Move blips through pull requests reviewed by a small group of working engineers, publish twice a year, and connect the Hold list to a fitness function so new uses fail the continuous integration (CI) build. The ring is the <b>standards lifecycle</b>: assess → trial → adopt → hold/deprecate.</p>', lvl: 'core' },
      { q: 'How do you handle exceptions to a standard?', a: '<p>Make them <b>explicit and temporary</b>: a waiver record with the rule, service, owner, reason, compensating control (what reduces the risk meanwhile) and an <b>expiry date</b>. The continuous integration (CI) build reads it, so a valid waiver downgrades a failure to a warning, and an expired one fails again.</p><p>Report open and expired waivers on a scorecard. If the same rule keeps getting waived, the <b>rule is wrong</b> or the paved road is missing, so fix that instead.</p>', lvl: 'core' },
      { q: 'Our ARB has a 4-week backlog. What do you do?', a: '<p>Treat the Architecture Review Board (ARB) as a queue. When requests arrive faster than it can review them, the wait grows without limit, so more meetings only buy time.</p><ol><li><b>Measure</b> decision lead time (request to decision) and sort the backlog by type.</li><li><b>Automate</b> the recurring checks (library choice, layering, encryption) as fitness functions, so those requests never arrive.</li><li>Switch the rest to the <b>advice process</b>, with architecture decision records (ADRs) and a weekly forum.</li><li>Keep a gate for a <b>short list</b> of decision types and give it a target (for example, answer within 5 days).</li></ol><p>Then show the numbers: lead time, % automated, waivers.</p>', lvl: 'deep' },
      { q: 'What is TOGAF\'s view of governance, and what are its critiques?', a: '<p>The Open Group Architecture Framework (TOGAF) defines an <b>Architecture Board</b>, <b>Architecture Compliance reviews</b> with checklists, and principles with statement, rationale and implications. It is useful vocabulary and expected in some regulated enterprises.</p><p>Critiques: heavy documentation, reviews that come late in the project, and a central-control mindset that fits poorly with continuous delivery and autonomous teams. Most organisations <b>tailor</b> it: keep principles and the compliance idea, replace document reviews with automated checks.</p>', lvl: 'deep' },
      { q: 'How do you measure whether governance is working?', a: '<ul><li><b>Decision lead time</b>: request to decision (from the timestamps on architecture decision records, ADRs).</li><li><b>% compliant</b> per rule and team, and <b>% of rules automated</b>.</li><li><b>Exceptions</b>: open, expiring soon, expired.</li><li><b>Outcome metrics</b>: incidents traced to known rule breaches, Hold-ring usage trend, DORA (DevOps Research and Assessment) lead time before and after a new rule.</li></ul><p>If lead time rises while incidents do not fall, governance is costing more than it saves.</p>', lvl: 'deep' },
      { q: 'Behavioural: tell me about a time you replaced a slow approval process.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> 25 teams, a design review every two weeks with a 3-week backlog; teams were bypassing it.</p><p><b>T:</b> As principal architect, cut wait time without losing control over security risks.</p><p><b>A:</b> Pulled 6 months of review outcomes: 70% were library or layering questions with a known answer. Turned those into ArchUnit and dependency checks, published a radar, and moved the rest to an advice process with a weekly open forum and architecture decision records (ADRs). Kept a gate only for new vendors handling customer data.</p><p><b>R:</b> Median decision wait went from ~18 to ~4 days in a quarter, and the security team got a list of every Hold-ring dependency for the first time. Lesson: I should have started the rules in warning-only mode; two blocked releases in week one cost goodwill.</p>', lvl: 'deep' },
      { q: 'Behavioural: describe a time a team pushed back on a standard you set.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> We mandated one HTTP client library; the data-streaming team said it could not handle their back-pressure needs.</p><p><b>T:</b> Keep consistency without forcing a bad fit.</p><p><b>A:</b> Asked them to write an architecture decision record (ADR) comparing options and brought it to the advice forum. They were right for their workload. We granted a waiver for 6 months, they trialled the alternative, and it moved to <b>Trial</b> on the radar for streaming use.</p><p><b>R:</b> The standard became "one of two clients, by workload", and the team became the owner of the second option. Lesson: a standard is a hypothesis; exceptions are how you find out it needs to change.</p>', lvl: 'deep' },
      { q: 'How would you introduce governance in a 15-team startup that has none?', a: '<p>Start light and useful:</p><ol><li>Write <b>5–7 principles</b> with the teams.</li><li>Start architecture decision records (ADRs) in every code repository, and a weekly <b>advice forum</b>.</li><li>Publish a first <b>radar</b> of what is actually used.</li><li>Add 3 fitness functions that guard real pain (no dependency cycles, no critical CVEs (publicly listed security holes), a 95th percentile (p95) response-time limit). Start them in <b>warning-only mode</b>, then make them block.</li><li>Build one golden-path template.</li></ol><p>In the interview, frame it as reducing risk and integration cost while protecting team speed, with a metric for each.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'ArchUnit (JUnit 5): layers, cycles, forbidden packages', lang: 'java',
        code: `// ArchUnit 1.x with archunit-junit5, Java 21, Spring Boot 3
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

@AnalyzeClasses(packages = "com.acme.orders",
                importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureRulesTest {

  @ArchTest
  static final ArchRule layers = layeredArchitecture()
      .consideringOnlyDependenciesInLayers()
      .layer("Web").definedBy("..web..")
      .layer("Application").definedBy("..app..")
      .layer("Domain").definedBy("..domain..")
      .layer("Infrastructure").definedBy("..infra..")
      .whereLayer("Web").mayNotBeAccessedByAnyLayer()
      .whereLayer("Application").mayOnlyBeAccessedByLayers("Web")
      .whereLayer("Domain").mayOnlyBeAccessedByLayers("Application", "Infrastructure")
      .because("ADR-0007: hexagonal layering; the domain stays framework-free");

  @ArchTest
  static final ArchRule noCycles = slices()
      .matching("com.acme.orders.(*)..")
      .should().beFreeOfCycles();

  @ArchTest // radar: Hold
  static final ArchRule noHoldLibraries = noClasses()
      .should().dependOnClassesThat()
      .resideInAnyPackage("org.apache.log4j..", "org.joda.time..")
      .because("Tech Radar: log4j 1.x and Joda-Time are on Hold (ADR-0019)");
}`,
        note: 'Runs as a normal unit test, so it fails the build in seconds. For a large legacy codebase, wrap a rule in <code>FreezingArchRule.freeze(...)</code> to record existing violations and fail only on new ones.'
      },
      {
        title: 'Build-your-own-radar entries (CSV) + GitHub Actions gate', lang: 'yaml',
        code: `# radar/blips.csv  (columns read by thoughtworks/build-your-own-radar)
# name,ring,quadrant,isNew,description
# Resilience4j,adopt,languages-and-frameworks,FALSE,Default for retries (ADR-0042)
# OpenTelemetry,adopt,tools,FALSE,Standard tracing SDK
# Joda-Time,hold,languages-and-frameworks,FALSE,Use java.time
# log4j 1.x,hold,languages-and-frameworks,FALSE,EOL since 2015

# .github/workflows/fitness-functions.yml
name: fitness-functions
on: [pull_request]
jobs:
  architecture:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: '21', cache: maven }
      - name: ArchUnit rules (layers, cycles, Hold libraries)
        run: ./mvnw -B -q test -Dtest='ArchitectureRulesTest'
      - name: Dependency policy vs radar Hold list (OPA)
        run: |
          ./mvnw -B -q dependency:list -DoutputFile=deps.txt
          python3 scripts/deps_to_json.py deps.txt > deps.json
          opa eval --fail-defined -d policy/ -i deps.json \\
            'data.governance.deny[msg]'
      - name: Performance budget (p95 < 200 ms)
        run: |
          k6 run --summary-export=k6.json perf/smoke.js
          jq -e '.metrics.http_req_duration["p(95)"] < 200' k6.json`,
        note: 'Each step exits non-zero on violation, which fails the job and blocks the merge when the check is required in branch protection. <code>opa eval --fail-defined</code> fails when the deny set is non-empty. The <code>deps_to_json.py</code> helper is assumed.'
      },
      {
        title: 'OPA (Rego v1): no Hold-ring dependency unless a valid waiver', lang: 'bash',
        code: `# policy/governance.rego  (OPA 1.x, Rego v1 syntax)
package governance

# radar: data.radar.hold = ["joda-time:joda-time", "log4j:log4j"]
# waivers: data.waivers = [{"artifact": "log4j:log4j",
#   "service": "billing", "expires": "2027-03-31", "owner": "team-billing"}]

hold contains a if some a in data.radar.hold

waived(artifact) if {
  some w in data.waivers
  w.artifact == artifact
  w.service == input.service
  time.parse_ns("2006-01-02", w.expires) > time.now_ns()
}

deny contains msg if {
  some d in input.dependencies
  key := sprintf("%s:%s", [d.group, d.artifact])
  key in hold
  not waived(key)
  msg := sprintf("%s is on Hold in the Tech Radar; migrate or file a waiver", [key])
}

warn contains msg if {
  some d in input.dependencies
  key := sprintf("%s:%s", [d.group, d.artifact])
  key in hold
  waived(key)
  msg := sprintf("%s allowed by waiver until expiry", [key])
}`,
        note: 'Policy as code: the radar Hold list and the waiver register are data, so moving a blip or expiring a waiver changes the result without touching the policy. Test it with <code>opa test</code>.'
      }
    ],

    related: ['rfcs-adrs', 'documenting-architecture', 'design-principles', 'platform-engineering', 'quality-attributes', 'conways-law', 'tech-debt']
  });
})();
