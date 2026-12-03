SD.register({
  slug: 'conways-law',
  domain: 9,
  title: 'Conway\'s Law & Team Topologies',
  examples: 'Conway 1968, Team Topologies',
  tagline: 'A software system ends up shaped like the <b>way the teams that build it talk to each other</b>. So design the teams and the architecture <b>together</b>.',
  tldr: {
    problem: 'Teams are split by skill: a frontend team (screens), a backend team (server logic), a database administrator (DBA) team and an operations (ops) team. Every feature then needs all four teams and waits in four queues. The code grows the same four layers, tightly tied together.',
    idea: '<b>Conway\'s Law</b> (Melvin Conway, 1968) says a system copies the communication structure of the organisation that builds it. Accept it and use it on purpose. Give each <b>stream-aligned team</b> one slice of the business that it owns from end to end: screens, server logic and data. Support these teams with a <b>platform</b>: shared tools, such as release pipelines, that they use by themselves without asking anyone. And keep the <b>cognitive load</b>, the amount a team must hold in its head, within what one team of 5–9 people can manage.',
    insight: 'You cannot draw boundaries between services that cut across the boundaries between teams and expect them to last: the code drifts back to match the teams. The answer is the <b>Inverse Conway Manoeuvre</b>: change the team structure first, to match the architecture you want, and the architecture follows.',
    numbers: [
      { v: '1968', l: 'Conway\'s "How Do Committees Invent?" published in Datamation magazine' },
      { v: '4 · 3', l: '4 kinds of team · 3 ways for teams to work together (Team Topologies, Skelton & Pais, 2019)' },
      { v: 'up to 6×', l: 'less modular code from tightly coupled organisations, comparing matched pairs of products (MacCormack et al., 2012)' }
    ]
  },

  intro: {
    what: 'A company with many engineers splits them into <b>teams</b>, and each team owns part of the software. How you split them looks like a management question. It is also an architecture question, because of an observation made by Melvin Conway in 1968.<br><br><b>Conway\'s Law</b> says: the structure of a software system <b>copies the way the people who build it talk to each other</b>. People who sit in one team talk all day, so the parts they build become closely tied together. Two teams that rarely talk agree on a small, formal connection between their parts, called an <b>interface</b>. So the lines between teams become the lines between the parts of the system.<br><br>This matters because of <b>hand-offs</b>. A hand-off is a point where work must stop and wait for another team. If one feature needs three teams, it waits in three lists of pending work (three <b>backlogs</b>), and most of its <b>lead time</b>, the time from request to release, is waiting.<br><br><b>Team Topologies</b> (a 2019 book by Matthew Skelton and Manuel Pais) is a practical method built on Conway\'s Law. It names four kinds of team:<br>• A <b>stream-aligned team</b> owns one slice of the business, such as checkout, from end to end. Most teams should be this kind.<br>• A <b>platform team</b> provides shared tools (release pipelines, monitoring) that other teams use by themselves.<br>• An <b>enabling team</b> coaches other teams in a new skill for a few weeks, then leaves.<br>• A <b>complicated-subsystem team</b> owns one part that needs rare specialists, such as fraud detection.<br><br>It also names three ways two teams can work together: <b>collaboration</b> (working closely for a limited time), <b>X-as-a-Service</b> (one team uses what the other provides, with almost no talking) and <b>facilitating</b> (one team coaches the other).<br><br>The main idea: decide the architecture you want, then shape the teams to match it. This is the <b>Inverse Conway Manoeuvre</b>. And size what each team owns to its <b>cognitive load</b>: how much a team of 5–9 people can keep in their heads.',
    analogy: {
      icon: '🏗️',
      title: 'Building a house with three separate trades',
      text: 'Hire one company for walls, another for plumbing and a third for wiring, and make them talk only through formal change requests. You get a house where the pipes and cables run exactly where the contracts said, and every change needs all three companies to agree. A small crew that builds the whole kitchen together moves faster, and the kitchen fits together better. The analogy has a limit: software teams can also share a <i>platform</i> (like a shared toolbox) without having to coordinate on every job.'
    },
    problem: 'A company splits its engineers into a <b>frontend team</b>, a <b>backend team</b> and a <b>database team</b>. Product asks for a small feature: a "save for later" button in the shopping cart.<br><br>The feature needs three things: a button (frontend), a server endpoint (backend) and a new column in a table (database). So it sits in <b>three backlogs</b> and passes through <b>two hand-offs</b>. The hands-on work is about 5 days. If each hand-off waits about 4 days for the next team to have time, the feature takes 5 + 2 × 4 = <b>13 days</b>, and 8 of them are waiting.<br><br>The code suffers too. It ends up as three layers, one per team, that can only be released together.<br><br>If one team owned the cart from end to end, the same feature would take the 5 days of work and no hand-offs. So the question this topic answers is: <b>how should we split the teams so that most changes need only one team?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Organise by skill: one team per layer',
        text: 'It feels efficient: specialists sit together, share standards and review each other\'s work. Each team owns one <b>technical layer</b> of the system: screens, server logic or data. <b>This works until</b> a feature needs more than one layer, and almost every feature does.',
        scene: {
          nodes: [
            { id: 'pm', label: 'Product', sub: 'new feature', kind: 'person', at: [210, 0] },
            { id: 'fe', label: 'Frontend team', sub: 'owns the UI', kind: 'team', at: [70, 110] },
            { id: 'be', label: 'Backend team', sub: 'owns the APIs', kind: 'team', at: [210, 110] },
            { id: 'db', label: 'DBA team', sub: 'owns schemas', kind: 'team', at: [350, 110] }
          ],
          edges: [{ from: 'pm', to: 'fe' }, { from: 'pm', to: 'be' }, { from: 'pm', to: 'db' }],
          flow: [['pm>fe', 'pm>be', 'pm>db']]
        }
      },
      {
        stage: 'breaks',
        title: 'Every feature becomes a relay race',
        text: 'One feature now needs <b>three teams</b>, three backlogs and two hand-offs. At each hand-off the work waits until the next team has time. The code mirrors the organisation: a screen layer, a server layer and a shared database that all have to <b>release together</b>. <b>This is the problem:</b> most of the time a feature takes is waiting between teams, not work.',
        scene: {
          nodes: [
            { id: 'pm', label: 'Product', sub: 'waiting…', kind: 'person', at: [210, 0] },
            { id: 'fe', label: 'Frontend team', sub: 'done, blocked', kind: 'team', at: [70, 110] },
            { id: 'be', label: 'Backend team', sub: 'next sprint', kind: 'team', at: [210, 110] },
            { id: 'db', label: 'DBA team', sub: 'ticket queue', kind: 'team', at: [350, 110] },
            { id: 'sys', label: 'Shared DB', sub: 'lockstep release', kind: 'store', at: [210, 220] }
          ],
          edges: [{ from: 'pm', to: 'fe' }, { from: 'fe', to: 'be' }, { from: 'be', to: 'db' }, { from: 'db', to: 'sys' }],
          flow: ['pm>fe', 'fe>be', 'be>db', 'db>sys'],
          warn: ['be'], err: ['db'],
          badges: { db: ['queue', 'err'], pm: ['+2 hand-offs', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Organise by flow: one team per slice of the business',
        text: 'A <b>stream-aligned team</b> owns "Checkout" from end to end: screens, server logic and data. A <b>platform team</b> offers releasing and monitoring as tools the other teams use by themselves (<b>self-service</b>). <b>This is the fix because</b> most features now need one team and zero hand-offs. <b>Choose otherwise</b> when one team of 5–9 people builds everything: then there are no team boundaries to fix, and one well-organised application is fine.',
        scene: {
          nodes: [
            { id: 'pm', label: 'Product', sub: 'new feature', kind: 'person', at: [210, 0] },
            { id: 'fe', label: 'Checkout team', sub: 'UI + API + data', kind: 'team', at: [70, 110] },
            { id: 'be', label: 'Search team', sub: 'UI + API + data', kind: 'team', at: [210, 110] },
            { id: 'pl', label: 'Platform team', sub: 'self-service', kind: 'team', at: [350, 110] },
            { id: 'sys', label: 'Checkout svc', sub: 'own data', kind: 'service', at: [70, 220] }
          ],
          edges: [{ from: 'pm', to: 'fe' }, { from: 'fe', to: 'sys' }, { from: 'pl', to: 'sys', dashed: true }],
          flow: ['pm>fe', 'fe>sys', 'pl>sys'],
          ok: ['fe', 'sys'],
          badges: { fe: ['0 hand-offs', 'ok'] }
        }
      }
    ],
    usedBy: ['Amazon (two-pizza teams)', 'Spotify (squads, with caveats)', 'Team Topologies adopters', 'Backstage software catalog users', 'Microservice migrations generally'],
    whenToUse: [
      'Several teams work on <b>one product</b> and features keep crossing team boundaries',
      'You are splitting a monolith and need to decide <b>who owns which service</b>',
      'Lead time is dominated by <b>waiting</b> for other teams, not by building'
    ],
    whenNot: [
      'One team of 5–9 people builds everything: a well-structured <b>monolith</b> is fine, and Conway predicts it',
      'You want a reorg to fix a problem that is really unclear product strategy',
      'You are choosing service boundaries without domain analysis: start with <a href="ddd.html">Domain-Driven Design</a> and bounded contexts'
    ],
    glossary: [
      { term: 'Conway\'s Law', def: 'Organisations produce system designs that copy their own communication structure.' },
      { term: 'Inverse Conway Manoeuvre', def: 'Changing the team structure on purpose so that the architecture you want appears.' },
      { term: 'Team Topologies', def: 'A 2019 book and method by Skelton and Pais: four kinds of team and three ways for teams to interact.' },
      { term: 'Stream-aligned team', def: 'A team aligned to one flow of change (a product, a user journey or a group of users) that delivers it from end to end.' },
      { term: 'Component team / layer team', def: 'A team that owns one technical layer (all screens, or all databases) for every feature. The opposite of a stream-aligned team.' },
      { term: 'Platform team', def: 'A team that offers internal services (releasing, monitoring, data) that stream-aligned teams use with little coordination.' },
      { term: 'Enabling team', def: 'Specialists who coach other teams in a new skill for a limited time, then step away.' },
      { term: 'Complicated-subsystem team', def: 'A small team of specialists that owns one part too difficult for a stream-aligned team to carry, such as fraud scoring.' },
      { term: 'Interaction modes', def: 'Three ways two teams work together. Collaboration: closely, for a limited time. X-as-a-Service (XaaS): one uses what the other provides, like a product. Facilitating: one coaches the other.' },
      { term: 'Cognitive load', def: 'How much a team must keep in its head to do its work. Team Topologies splits it into intrinsic (the skill itself), extraneous (chores around the work, such as setting up tools) and germane (the business problem, the useful part).' },
      { term: 'Fracture plane', def: 'A natural line along which to split a system and its team, such as a business area, a legal boundary or parts that change at different speeds.' },
      { term: 'Bounded context', def: 'A term from domain-driven design: one part of the business with its own clear language and model, such as "orders" or "search". A good line for a team boundary.' },
      { term: 'Hand-off', def: 'A point where work must wait for another team before it can continue.' },
      { term: 'Backlog / sprint', def: 'A backlog is the list of work a team has not started. A sprint is a fixed period, often two weeks, for which a team plans its work.' },
      { term: 'Lead time', def: 'The time from asking for a change to having it released. It is one of the delivery measures from DevOps Research and Assessment (DORA).' },
      { term: 'DORA', def: 'DevOps Research and Assessment: a research group known for four measures of software delivery, including lead time.' },
      { term: 'Flow efficiency', def: 'Hands-on work time divided by total lead time. Low values mean the work mostly waits.' },
      { term: 'Coupling', def: 'How strongly two parts depend on each other. Tightly coupled parts must change and be released together.' },
      { term: 'Monolith / distributed monolith', def: 'A monolith is one application released as a whole. A distributed monolith is the worst of both: separate services that still have to be released together.' },
      { term: 'Self-service', def: 'A team can get what it needs (a database, a release pipeline) by itself, without filing a request and waiting.' },
      { term: 'Thinnest Viable Platform', def: 'The smallest platform that helps: it can be a page of documentation and a few templates.' },
      { term: 'DBA / DB', def: 'Database administrator: a specialist who looks after databases. DB is short for database.' },
      { term: 'CI/CD', def: 'Continuous integration and continuous delivery: the automated pipeline that builds, tests and releases code.' },
      { term: 'SLO / SLA', def: 'A service level objective (SLO) is a measurable target a team sets for its service. A service level agreement (SLA) is such a promise made formally to customers.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Design teams and architecture together</b>: every boundary between services should match a boundary between teams',
      'Split teams along <b>fracture planes</b> (natural lines): business area (bounded context), regulation, how often things change, risk, type of user',
      'Default to <b>stream-aligned teams</b>; add platform, enabling and complicated-subsystem teams only to reduce the load on them',
      'Give every team a <b>team API</b>: a one-page description of what it owns, how to ask it for things, and how it communicates',
      'Choose an <b>interaction mode</b> for each pair of teams: collaboration (for a limited time), X-as-a-Service or facilitating',
      'Size what a team owns to the team: limit <b>cognitive load</b>, not just the number of people (5–9 per team)'
    ],
    nonFunctional: [
      '<b>Hand-offs per feature</b> ≤ 1 for most work (measure from tickets)',
      '<b>Lead time</b> for a change (request to release) measured and falling; it is one of the DevOps Research and Assessment (DORA) metrics',
      '<b>Dependencies that cross a team boundary</b> &lt; ~20% of all dependencies between services (rule of thumb)',
      'Every service and code repository has <b>exactly one owning team</b> in the service catalog (the list of all services)',
      'Joining the platform is <b>self-service</b>: a new service reaches production without filing a ticket',
      'Collaboration periods have an <b>end date</b> (for example 1–3 months, rule of thumb)'
    ],
    outOfScope: [
      '<b>Component / layer teams</b> for product work: every feature becomes a relay race',
      'A shared <b>"integration" team</b> that joins together the changes of other teams',
      'A <b>platform run as a ticket queue</b> (file a request and wait) instead of as a product',
      'A <b>distributed monolith</b>: services that must be released together because the teams were never separated',
      'Copying the names of the <b>"Spotify model"</b> (squads, tribes) without its context'
    ]
  },

  calculator: {
    intro: 'This shows why teams exist at all, and what hand-offs between them cost. The first two inputs are the number of engineers and the size of a team. They give the number of <b>communication paths</b>: pairs of people (or teams) who may need to talk. The other three inputs describe a typical feature: how many <b>other teams</b> it needs, how long the work <b>waits</b> each time it is handed to another team, and how many days of real <b>work</b> it contains. What to look for: the <b>flow efficiency</b>, the share of the total time that is real work. Try this: lower "Other teams a typical feature needs" from 1.5 to 0.5, which is what stream-aligned teams do, and watch flow efficiency rise from 45% to 71%.',
    inputs: [
      { id: 'eng', label: 'Engineers in the product group', help: 'Everyone who builds this product.', min: 5, max: 1000, value: 120, log: true },
      { id: 'size', label: 'People per team', help: 'Team Topologies recommends 5 to 9. Smaller teams cannot cover everything they own; larger ones split up informally.', min: 3, max: 15, value: 8, unit: 'people' },
      { id: 'deps', label: 'Other teams a typical feature needs', help: 'On average, how many teams besides the owning team must do something. Lower is better. Layer teams push it up; stream-aligned teams push it towards 0.', min: 0, max: 6, step: 0.5, value: 1.5 },
      { id: 'delay', label: 'Wait per hand-off', help: 'Days the work sits in the queue of another team until that team has time for it. Lower is better.', min: 0.5, max: 20, step: 0.5, value: 4, unit: 'days' },
      { id: 'work', label: 'Hands-on work per feature', help: 'Days of real work the feature needs, with no waiting counted.', min: 1, max: 30, value: 5, unit: 'days' }
    ],
    outputs: [
      { label: 'Number of teams', help: 'Engineers divided by people per team, rounded up.', f: (v) => Math.ceil(v.eng / v.size) },
      { label: 'Paths if everyone talks to everyone: n(n−1)/2', help: 'Pairs of people with no team structure. It grows very fast with headcount, which is why large groups must split into teams.', f: (v) => v.eng * (v.eng - 1) / 2 },
      { label: 'Paths with teams (inside teams + between teams)', help: 'Pairs inside each team plus pairs of teams. Far lower than the line above; lower is easier to manage.', f: (v) => { const t = Math.ceil(v.eng / v.size); return t * v.size * (v.size - 1) / 2 + t * (t - 1) / 2; } },
      { label: 'Waiting added by hand-offs', help: 'Other teams needed × wait per hand-off. Days in which nobody works on the feature. Lower is better.', unit: 'days', f: (v) => Math.round(v.deps * v.delay * 10) / 10 },
      { label: 'Flow efficiency (work ÷ total time)', help: 'Share of the total time that is real work. Higher is better; a low value means the feature mostly waits.', fmt: 'pct', f: (v) => v.work / (v.work + v.deps * v.delay) },
      { label: 'Features that need at least one other team', help: 'Share of features that cannot be finished by one team alone. Lower is better.', fmt: 'pct', f: (v) => 1 - Math.exp(-v.deps) }
    ],
    note: '<b>How the numbers are worked out.</b> Communication paths use the classic formula <b>n(n−1)/2</b>, known from Fred Brooks: 120 people have 7,140 possible pairs, but 15 teams of 8 have 420 pairs inside teams plus 105 pairs of teams. Waiting is the number of other teams times the wait per hand-off, and flow efficiency is work ÷ (work + waiting). The last output assumes the number of other teams per feature varies randomly around the average you set (a <em>Poisson distribution</em>), so the chance of needing at least one is 1 − e<sup>−average</sup>. The wait per hand-off and the work days are <em>estimates</em>: measure your own from the timestamps on your tickets. <b>What to notice:</b> with the default values a feature has 5 days of work and 6 days of waiting. Faster engineers would not fix that; fewer hand-offs would.'
  },

  api: [
    { m: 'DOC', p: 'Team API (one page per team)', d: 'A description of a team for other teams: its mission, the services and repositories it owns, its <b>interaction mode</b> with each neighbour, how to request work, who is on call, its chat channel, its roadmap, the service level objectives (SLOs, measurable targets) it promises, and its working agreements.' },
    { m: 'DOC', p: 'Team interaction map', d: 'A diagram of all teams by type (stream-aligned, platform, enabling, complicated-subsystem) with arrows labelled <b>collaboration</b> (with an end date), <b>X-as-a-Service</b> or <b>facilitating</b>. Reviewed every quarter.' },
    { m: 'YAML', p: 'Ownership map: catalog-info.yaml + CODEOWNERS', d: 'Every component has one <code>owner</code> team, a <code>system</code> and a <code>domain</code> in the service catalog. The CODEOWNERS file makes that owner a required reviewer of changes. No owner, no release.' },
    { m: 'DOC', p: 'RACI per capability', d: 'A RACI (responsible, accountable, consulted, informed) table for shared concerns such as login, payments or data retention: who is <b>R</b>esponsible (does the work), <b>A</b>ccountable (answers for it; exactly one), <b>C</b>onsulted, <b>I</b>nformed. Use it to end "everyone and no one owns it".' },
    { m: 'ADR', p: 'Reorg / team boundary ADR', d: 'An architecture decision record (ADR) for a change to the teams (a reorganisation): the fracture plane chosen, the evidence about cognitive load, the expected effect on hand-offs and lead time, and the date you will review it.' },
    { m: 'SLO', p: 'Platform service SLOs', d: 'The platform treated as a product with targets: "a new service reaches production in &lt; 1 day, self-service", "half of all automated builds (CI) finish in &lt; 10 min (the median, p50)". Measured and published like a service level agreement (SLA) with an outside customer.' }
  ],
  dataModel: [
    { name: 'teams', store: 'Service catalog (Backstage Group)', fields: [['team_id', 'text', 'pk'], ['type', 'stream | platform | enabling | complicated', 'idx'], ['size', 'int'], ['mission', 'text'], ['channel', 'text'], ['oncall_rota', 'text']], note: 'The source of truth for the team API. Human resources (HR) systems record who reports to whom, not who owns what.' },
    { name: 'service_ownership', store: 'Service catalog (Component)', fields: [['service_id', 'text', 'pk'], ['owner_team', 'text', 'fk'], ['system', 'text', 'idx'], ['domain', 'text', 'idx'], ['lifecycle', 'enum']], note: 'Exactly one owner per service. Shared ownership means no ownership.' },
    { name: 'service_dependency', store: 'Catalog relations / tracing', fields: [['from_service', 'text', 'pk'], ['to_service', 'text', 'pk'], ['kind', 'sync | async | data'], ['calls_per_day', 'bigint']], note: 'Join with ownership to find edges that cross team boundaries: the coupling Conway warns about.' },
    { name: 'team_interaction', store: 'Team interaction map', fields: [['team_a', 'text', 'pk'], ['team_b', 'text', 'pk'], ['mode', 'collab | xaas | facilitating'], ['started', 'date'], ['review_by', 'date', 'idx']], note: 'Collaboration rows must have a <code>review_by</code> date; a collaboration that never ends is a missing boundary.' }
  ],

  architecture: {
    title: 'An organisation shaped for flow',
    nodes: [
      { id: 'prod', label: 'Product manager', sub: 'feature requests', kind: 'person', wide: [100, 40], tall: [70, 0], tip: 'Brings work to the stream-aligned team that owns that part of the business, not to a layer team.' },
      { id: 'en', label: 'Enabling team', sub: 'facilitating', kind: 'team', wide: [480, 40], tall: [210, 0], tip: 'Specialists (for example in testing or observability) who coach a team for a few weeks, then leave it able to do the work alone.' },
      { id: 'lead', label: 'Engineering leaders', sub: 'design the teams', kind: 'person', wide: [860, 40], tall: [350, 0], tip: 'Uses the Inverse Conway Manoeuvre: decides team boundaries with the target architecture in mind.' },
      { id: 's1', label: 'Checkout team', sub: 'stream-aligned', kind: 'team', wide: [290, 150], tall: [70, 110], tip: 'Owns the buying flow from end to end: screens (the user interface, UI), the server interface (API), the data, and answering alerts (on-call).' },
      { id: 's2', label: 'Search team', sub: 'stream-aligned', kind: 'team', wide: [480, 150], tall: [210, 110], tip: 'Owns browse and search end to end.' },
      { id: 'cs', label: 'Fraud team', sub: 'complicated subsystem', kind: 'team', wide: [670, 150], tall: [350, 110], tip: 'A small team of specialists (machine learning, risk) that owns one part too hard for a stream-aligned team to carry.' },
      { id: 'svc1', label: 'Checkout svc', sub: 'owned by Checkout', kind: 'service', wide: [290, 260], tall: [70, 220], tip: 'Deployed independently by its owning team.' },
      { id: 'svc2', label: 'Search svc', sub: 'owned by Search', kind: 'service', wide: [480, 260], tall: [210, 220], tip: 'Its own index and API.' },
      { id: 'risk', label: 'Fraud scoring', sub: 'API: score(order)', kind: 'service', wide: [670, 260], tall: [350, 220], tip: 'Checkout uses it as a service, through a stable interface that only changes in announced versions.' },
      { id: 'db1', label: 'Orders DB', sub: 'private to Checkout', kind: 'store', wide: [100, 370], tall: [70, 330], tip: 'No other team reads it directly. Shared databases are the most common hidden cross-team coupling.' },
      { id: 'pp', label: 'Internal platform', sub: 'CI/CD · k8s · obs', kind: 'service', wide: [480, 370], tall: [210, 330], tip: 'Self-service: templates, automatic build and release pipelines (CI/CD: CI is continuous integration, CD means continuous delivery), a place to run services (Kubernetes, k8s), and dashboards that show what is running (observability). Teams use it X-as-a-Service.' },
      { id: 'plat', label: 'Platform team', sub: 'X-as-a-Service', kind: 'team', wide: [860, 370], tall: [350, 330], tip: 'Runs the platform as a product: its users are the stream-aligned teams, and it has a roadmap and service level objectives (SLOs, measurable targets).' }
    ],
    edges: [
      { from: 'prod', to: 's1' },
      { from: 'en', to: 's1', dashed: true, label: 'facilitate' },
      { from: 'lead', to: 'en', dashed: true },
      { from: 's1', to: 's2', bidi: true, dashed: true },
      { from: 's1', to: 'svc1' },
      { from: 's2', to: 'svc2' },
      { from: 'cs', to: 'risk' },
      { from: 'svc1', to: 'risk', bend: 0.25 },
      { from: 'svc1', to: 'db1' },
      { from: 'svc1', to: 'pp' },
      { from: 'svc2', to: 'pp' },
      { from: 'risk', to: 'pp' },
      { from: 'plat', to: 'pp' }
    ]
  },

  scenarios: [
    {
      id: 'flow', title: 'One team owns the whole feature', tone: 'ok',
      steps: [
        { text: 'Product asks for "pay later at checkout". The request goes to <b>one team</b>: the Checkout team owns the whole buying flow. It is a <b>stream-aligned team</b>.', status: 'correct', flow: ['prod>s1'], badges: { s1: 'owns it' } },
        { text: 'The team changes its screens, its server logic and <b>its own database</b> in one sprint (one planning period). <b>This is right:</b> the backlog of no other team is involved, so nothing waits.', status: 'correct', flow: ['s1>svc1', 'svc1>db1'], ok: ['s1'] },
        { text: 'Checkout calls the Fraud scoring service through a <b>stable, versioned interface</b>. The two teams interact as X-as-a-Service: Checkout uses what Fraud provides. A new optional field needs no meeting.', status: 'correct', flow: ['svc1>risk'], badges: { risk: 'v2 API' } },
        { text: 'Releasing is <b>self-service</b> on the internal platform: a ready-made pipeline, a gradual release to a few users first (a canary), and dashboards. No request to an operations team.', status: 'correct', flow: ['svc1>pp'], ok: ['pp', 'svc1'], badges: { s1: ['0 hand-offs', 'ok'] }, tone: 'ok' },
        { text: '<b>The result: one team, zero hand-offs, the feature takes only its work time.</b> Choose stream-aligned teams for product work whenever several teams build one product. The cost: each team must cover every skill it needs, so it needs a platform to take the chores away.', status: 'choose', nodes: ['s1', 'pp'], ok: ['s1'], badges: { s1: ['stream-aligned', 'ok'] } }
      ]
    },
    {
      id: 'layers', title: 'Teams split by skill: Conway\'s Law in action', tone: 'err',
      steps: [
        { text: 'The same people, but split <b>by skill</b>: a frontend team, a backend team and a database administrator (DBA) team, plus an operations (ops) team that works from requests (tickets).', status: 'problem', nodes: ['s1', 's2', 'cs', 'plat'] },
        { text: 'The feature starts in the Frontend team. Then it is <b>handed off</b> to the Backend team, where it waits for the next sprint.', status: 'problem', flow: ['prod>s1', 's1>s2'], warn: ['s2'], badges: { s2: ['next sprint', 'warn'] } },
        { text: 'Backend needs a new column, so a ticket goes to the DBA team. Then a release ticket goes to Ops. That is <b>three hand-offs</b> for one small feature, and the work waits at each one.', status: 'wrong', flow: ['s2>cs', 'cs>plat'], err: ['cs', 'plat'], badges: { cs: ['ticket', 'err'], plat: ['ticket', 'err'] } },
        { text: 'The code copies the organisation: <b>a screen layer → a server layer → a shared database schema</b>. Every release touches all three, and they must go out together. This is Conway\'s Law at work, not bad luck.', status: 'wrong', nodes: ['svc1', 'svc2', 'risk'], err: ['svc1', 'svc2', 'risk'], badges: { svc2: ['lockstep', 'err'] }, tone: 'err' },
        { text: '<b>What went wrong:</b> the team boundaries cut across every feature. <b>To fix it:</b> split the teams by slice of the business, not by skill. <b>Teams by skill are still right</b> for rare specialists who serve everyone, such as a small database-expert group that coaches others, but not for everyday product work.', status: 'wrong', nodes: ['s1', 's2', 'cs'], err: ['s2', 'cs'], badges: { s1: ['split by business slice', 'warn'] }, tone: 'err' }
      ]
    },
    {
      id: 'inverse', title: 'Change the teams first (Inverse Conway Manoeuvre)', tone: 'info',
      steps: [
        { text: 'Management picks the <b>architecture it wants first</b>: one group of services per business area (per bounded context), each with its own data.', nodes: ['lead'], badges: { lead: 'target' } },
        { text: 'Then it draws the <b>teams along the same lines</b>: one stream-aligned team per business area, each with 5–9 people, each owning its services and its data. <b>This is the fix:</b> team boundaries and service boundaries now match.', status: 'fix', flow: ['lead>s1', 'lead>s2'], ok: ['s1', 's2'] },
        { text: 'The new teams must now do things they never did before: answer alerts, monitor, change the database safely. An <b>enabling team</b> coaches them for a fixed period, here 8 weeks, and then leaves.', status: 'fix', flow: ['lead>en', 'en>s1'], badges: { en: '8 weeks' } },
        { text: 'The old shared code is split up as the teams take ownership. The organisation now <b>pulls</b> the architecture towards the target, where before it pulled it away.', status: 'correct', flow: ['s1>svc1', 's2>svc2'], ok: ['svc1', 'svc2', 'db1'], tone: 'ok' },
        { text: '<b>Choose this</b> when you want a different architecture and the current teams keep rebuilding the old one. Move one team and its services at a time. <b>Do not reorganise</b> to fix a problem that is really an unclear product direction: new team names will not help.', status: 'choose', nodes: ['lead', 's1', 's2'], badges: { lead: ['teams first', 'info'] } }
      ]
    },
    {
      id: 'queue', title: 'Growing: the platform team becomes a waiting line', tone: 'warn',
      steps: [
        { text: 'The company grows to 20 stream-aligned teams. The platform team still creates every database and every pipeline by hand, <b>on request (by ticket)</b>.', status: 'problem', flow: [['svc1>pp', 'svc2>pp', 'risk>pp']], warn: ['plat'], badges: { plat: ['40 open tickets', 'warn'] }, tone: 'warn' },
        { text: 'Every stream-aligned team now has a <b>hidden hand-off</b> each time it needs a new service. Lead time grows, and the platform team is exhausted. <b>This is the problem:</b> the queue grows with the number of teams.', status: 'problem', nodes: ['s1', 's2', 'plat'], err: ['plat'], warn: ['s1', 's2'], badges: { s1: ['waiting', 'warn'] }, tone: 'err' },
        { text: '<b>The fix:</b> treat the platform as a <b>product</b> whose users are the other teams. Start with the <b>Thinnest Viable Platform</b>: documentation and templates. Then automate the most common requests so teams can do them alone.', status: 'fix', flow: ['plat>pp'], ok: ['pp'], badges: { pp: ['self-service', 'ok'] } },
        { text: 'The interaction is now real <b>X-as-a-Service</b>: stream-aligned teams use the platform without talking to the platform team. The platform team works on its own plan of improvements, not on tickets.', status: 'correct', flow: ['svc1>pp', 'svc2>pp'], ok: ['plat', 's1', 's2'], tone: 'ok' },
        { text: '<b>Tickets are acceptable</b> for rare, risky requests in a small company. <b>Choose self-service</b> for anything teams ask for often. Start thin, and add to the platform only when several teams ask for the same thing.', status: 'choose', nodes: ['plat', 'pp'], ok: ['pp'], badges: { pp: ['self-service for common needs', 'ok'] } }
      ]
    },
    {
      id: 'distmono', title: 'Separate services that cannot be released apart', tone: 'err',
      steps: [
        { text: 'Checkout calls Fraud scoring and waits for the answer (a <b>synchronous</b> call), and both services read the same order tables. The two teams talk daily to keep the services in step.', status: 'problem', flow: ['svc1>risk', 'svc1>db1'], warn: ['risk'] },
        { text: 'The Fraud team changes a field. Checkout breaks in production. From now on, every release of either service <b>needs both teams</b> in the room.', status: 'wrong', nodes: ['risk', 'svc1', 'cs', 's1'], err: ['svc1', 'risk'], badges: { svc1: ['broken', 'err'] }, tone: 'err' },
        { text: 'This is a <b>distributed monolith</b>: the services are separate, but the <b>teams never were</b>. They are in a permanent "collaboration" with no end date. Conway\'s Law predicts exactly this: teams that talk all day build parts that are tied together.', status: 'problem', flow: ['s1>s2'], warn: ['s1', 'cs'] },
        { text: '<b>Fix both sides.</b> In the code: a <b>versioned contract</b> (an agreed interface that only changes in announced versions), with automatic tests written by the team that uses it, and Fraud gets its own data. In the organisation: the two teams switch to <b>X-as-a-Service</b>.', status: 'fix', flow: ['cs>risk', 'svc1>risk'], ok: ['risk', 'svc1'], badges: { risk: ['contract v2', 'ok'] }, tone: 'ok' },
        { text: '<b>Close collaboration is right</b> for a limited time, while two teams are still finding out where the boundary should be. <b>It is wrong as a permanent state:</b> give it an end date, then move to a stable interface. Splitting the code without separating the teams never lasts.', status: 'choose', nodes: ['s1', 'cs', 'risk'], badges: { risk: ['stable interface', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask one question: <b>how many teams does a typical feature need?</b> If the answer is more than one, the team boundaries are in the wrong place. The choices below move them.', status: 'choose', nodes: ['prod', 's1'], badges: { prod: ['teams per feature?', 'info'] } },
        { text: '<b>One team of 5–9 builds everything:</b> change nothing. One well-organised application (a monolith) is fine, and it is what Conway\'s Law predicts for one team.', status: 'correct', nodes: ['s1', 'svc1'], ok: ['s1'], badges: { s1: ['one team: keep it simple', 'ok'] } },
        { text: '<b>Several teams on one product:</b> make them <b>stream-aligned</b>. Each owns one slice of the business from end to end, with its own data. Never split everyday product work by skill.', status: 'correct', flow: ['prod>s1', 's1>svc1', 'svc1>db1'], ok: ['s1', 's2'], badges: { s2: ['stream-aligned', 'ok'] } },
        { text: '<b>Teams keep rebuilding the same tools:</b> add a <b>platform team</b> and make its tools self-service. <b>Teams lack a skill:</b> add an <b>enabling team</b> that coaches and leaves. <b>One part needs rare experts:</b> give it to a <b>complicated-subsystem team</b>.', status: 'correct', flow: ['svc1>pp', 'en>s1', 'cs>risk'], ok: ['pp', 'en', 'cs'], badges: { pp: ['shared tools', 'info'], en: ['coaching', 'info'], cs: ['rare experts', 'info'] } },
        { text: '<b>Between two teams:</b> choose X-as-a-Service when the boundary is clear, collaboration for a limited time while it is not, and facilitating when one team is teaching the other.', status: 'correct', flow: ['svc1>risk'], ok: ['risk'], badges: { risk: ['X-as-a-Service', 'ok'] } },
        { text: '<b>Never:</b> layer teams for product work; a platform that is only a ticket queue; a collaboration with no end date; or new team names with the old ownership. Each keeps the hand-offs in place.', status: 'wrong', nodes: ['plat', 's1', 's2'], err: ['plat'], badges: { plat: ['no ticket queue', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are organising a product group of 60 engineers. Each row is one real choice about the teams; pick an option or move the slider. The diagram shows which teams exist and the path one feature takes to production (the live system). Then read the meters and the verdict. A green bar is good and a red bar is bad. The numbers are <em>illustrative</em>, built from counting hand-offs and from the cognitive-load reasoning in Team Topologies.',
    diagram: {
      title: 'How a feature reaches production',
      nodes: [
        { id: 'prod', label: 'Product', sub: 'next feature', kind: 'person', wide: [100, 200], tall: [210, 0], tip: 'The source of demand.' },
        { id: 'fe', label: 'Frontend team', sub: 'component team', kind: 'team', wide: [300, 90], tall: [70, 110], tip: 'Owns the screens (the user interface layer) for every feature.' },
        { id: 'be', label: 'Backend team', sub: 'component team', kind: 'team', wide: [490, 90], tall: [210, 110], tip: 'Owns the server logic and its interfaces (the API layer) for every feature.' },
        { id: 'dba', label: 'DBA team', sub: 'component team', kind: 'team', wide: [680, 90], tall: [350, 110], tip: 'Database administrators: owns every database schema (the layout of the tables).' },
        { id: 'sa', label: 'Stream team A', sub: 'checkout', kind: 'team', wide: [400, 200], tall: [70, 110], tip: 'Stream-aligned: owns a business flow end to end.' },
        { id: 'sb', label: 'Stream team B', sub: 'search', kind: 'team', wide: [400, 310], tall: [210, 110], tip: 'Another stream-aligned team.' },
        { id: 'en', label: 'Enabling team', sub: 'coaching', kind: 'team', wide: [490, 90], tall: [350, 110], tip: 'Temporary coaching on a new capability.' },
        { id: 'ops', label: 'Ops team', sub: 'server requests', kind: 'team', wide: [870, 90], tall: [350, 220], tip: 'A central operations team that sets up servers and releases when another team files a request (a ticket).' },
        { id: 'plat', label: 'Platform team', sub: 'self-service', kind: 'team', wide: [680, 310], tall: [350, 220], tip: 'Internal platform run as a product.' },
        { id: 'prodn', label: 'Production', sub: 'running service', kind: 'service', wide: [870, 200], tall: [210, 330], tip: 'Where the feature finally delivers value.' }
      ],
      edges: [
        { from: 'prod', to: 'fe' }, { from: 'fe', to: 'be' }, { from: 'be', to: 'dba' }, { from: 'dba', to: 'ops' }, { from: 'ops', to: 'prodn' },
        { from: 'prod', to: 'sa' }, { from: 'sa', to: 'sb', bidi: true, dashed: true }, { from: 'sa', to: 'prodn' }, { from: 'sa', to: 'ops' },
        { from: 'sa', to: 'plat' }, { from: 'sb', to: 'plat' }, { from: 'plat', to: 'prodn' }, { from: 'en', to: 'sa', dashed: true, bend: 0.3 }
      ]
    },
    meterHelp: {
      'Lead time per feature': 'Days from asking for a feature to having it released, including waiting between teams. Lower is better.',
      'Cross-team hand-offs': 'How many times a typical feature must wait for another team. Lower is better.',
      'Cognitive load (per team)': 'How much each team must keep in its head. Lower is better; a fuller bar means lower load.',
      'Architectural coupling': 'How strongly the parts of the system depend on each other, so that they must change and be released together. Lower is better; a fuller bar means less coupling.',
      'Team autonomy': 'How much a team can finish and release without asking another team. Higher is better.',
      'Consistency of standards': 'How similar the tools and practices are across teams. Higher is better.',
      'Teams (60 engineers)': 'How many teams the 60 engineers form at the chosen size. Green when the size is in the recommended range of 5 to 9 people.'
    },
    controls: [
      { id: 'org', label: 'How the teams are split', hint: 'The basic shape of the organisation: what each team owns.', type: 'seg', value: 'platform', options: [
        { v: 'layer', l: 'Component / layer teams', hint: 'One team per skill: frontend, backend, database, operations. Specialists sit together and standards are consistent. Every feature crosses all the teams.' }, { v: 'stream', l: 'Stream-aligned teams', hint: 'Each team owns one slice of the business from end to end. Few hand-offs. With no platform, every team also builds its own tooling, which is a heavy load.' }, { v: 'platform', l: 'Stream + platform', hint: 'Stream-aligned teams plus a platform team that provides shared tools. Few hand-offs and a lighter load per team. The platform team costs people.' }, { v: 'enabling', l: '+ enabling team', hint: 'As the previous option, plus a small team that coaches the others in new skills and then steps away. Best consistency; a few more people not building features.' }] },
      { id: 'mode', label: 'Main way teams work with each other', hint: 'The usual interaction mode between two teams, in Team Topologies terms.', type: 'seg', value: 'xaas', options: [
        { v: 'collab', l: 'Collaboration', hint: 'Teams work closely together day to day. Good for exploring something new. As a permanent habit it costs time and ties the teams and their code together.' }, { v: 'xaas', l: 'X-as-a-Service', hint: 'One team uses what another provides through a clear interface, with almost no talking. Least coordination; needs a boundary that is already well understood.' }, { v: 'facil', l: 'Facilitating', hint: 'One team coaches another until it can do the work alone. Spreads skills and standards; works best with a dedicated enabling team.' }] },
      { id: 'mat', label: 'How teams get infrastructure', hint: 'How a team obtains a database, a release pipeline or a server.', type: 'seg', value: 'tvp', options: [
        { v: 'tickets', l: 'Tickets', hint: 'File a request and wait for another team to do it. Cheap to set up. It is a hand-off on every change.' }, { v: 'tvp', l: 'Thinnest viable (docs + templates)', hint: 'Documentation and ready-made templates that teams follow themselves. Cheap, and removes most of the waiting.' }, { v: 'self', l: 'Self-service product', hint: 'Automated tools: a team gets what it needs in minutes without asking. Least waiting and most consistency; costs the most to build.' }] },
      { id: 'size', label: 'People per team', hint: 'Team Topologies recommends 5 to 9. Below 5 a team cannot cover its area and its alerts. Above 9 it has too many people to coordinate inside and tends to split informally.', type: 'range', min: 3, max: 15, step: 1, value: 7, unit: 'people' }
    ],
    evaluate(s) {
      const E = 60;
      const teams = Math.ceil(E / s.size);
      const hasPlat = s.org === 'platform' || s.org === 'enabling';
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const small = s.size < 5, big = s.size > 9;
      // feature hand-offs: work hand-offs between product teams + infra hand-off
      const baseH = { layer: 3, stream: 0.6, platform: 0.5, enabling: 0.4 }[s.org] * (small ? 1 + (5 - s.size) * 0.25 : 1);
      const infraH = { tickets: 1, tvp: 0.4, self: 0.1 }[s.mat];
      const modeF = { collab: 0.7, xaas: 1, facil: 0.9 }[s.mode];
      const handoffs = (baseH + infraH) * modeF;
      const intra = 1 + (big ? (s.size - 9) * 0.08 : 0);              // more paths inside a big team
      const lead = 4 * intra + handoffs * 3 + (s.mode === 'collab' ? 1 : 0);
      let load = { layer: 0.45, stream: 0.78, platform: 0.55, enabling: 0.45 }[s.org]
        - { tickets: 0, tvp: 0.05, self: 0.12 }[s.mat]
        + { collab: 0.15, xaas: 0, facil: -0.05 }[s.mode]
        + (small ? 0.15 : 0) - (big ? 0.05 : 0);
      if (s.org === 'layer') load += handoffs * 0.03;
      let coupling = { layer: 0.82, stream: 0.45, platform: 0.38, enabling: 0.35 }[s.org] + (s.mode === 'collab' ? 0.12 : 0) + (small ? 0.1 : 0) - (s.mode === 'xaas' && s.mat === 'self' ? 0.05 : 0);
      let autonomy = { layer: 0.25, stream: 0.62, platform: 0.78, enabling: 0.8 }[s.org] - { tickets: 0.2, tvp: 0.05, self: 0 }[s.mat] - (s.mode === 'collab' ? 0.15 : 0) - (big ? 0.05 : 0);
      let consistency = { layer: 0.72, stream: 0.38, platform: 0.65, enabling: 0.8 }[s.org] + { tickets: 0, tvp: 0.05, self: 0.12 }[s.mat] + (s.mode === 'facil' ? 0.1 : 0);
      [load, coupling, autonomy, consistency] = [load, coupling, autonomy, consistency].map(clamp);
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Lead time per feature', v: '≈ ' + lead.toFixed(1) + ' days', s: clamp(1 - (lead - 4) / 14), hint: 'illustrative' },
        { k: 'Cross-team hand-offs', v: handoffs.toFixed(1) + ' per feature', s: clamp(1 - handoffs / 4) },
        { k: 'Cognitive load (per team)', v: lvl(load), s: clamp(1 - load) },
        { k: 'Architectural coupling', v: lvl(coupling), s: clamp(1 - coupling) },
        { k: 'Team autonomy', v: lvl(autonomy), s: autonomy },
        { k: 'Consistency of standards', v: lvl(consistency), s: consistency },
        { k: 'Teams (60 engineers)', v: teams + ' teams of ' + s.size, s: s.size >= 5 && s.size <= 9 ? 0.9 : 0.4, hint: '5–9 sweet spot' }
      ];
      const notes = [];
      if (s.org === 'layer') notes.push('Every feature crosses Frontend → Backend → database team → Ops. Conway\'s Law predicts a <b>layered system</b> in which all layers are released together.');
      if (s.org === 'stream') notes.push('Stream-aligned teams own their code, but with no platform each team rebuilds release pipelines and monitoring. That is <b>extraneous cognitive load</b> (chores around the real work), and standards drift apart.');
      if (hasPlat && s.mat === 'tickets') notes.push('A platform that works by ticket is a <b>hidden hand-off</b> on every change. Make the most common requests self-service first.');
      if (s.mat === 'tvp') notes.push('A <b>Thinnest Viable Platform</b> can be a wiki page and a few templates. Grow it only when the stream-aligned teams ask for more.');
      if (s.mode === 'collab') notes.push('Collaboration is very good for exploring something new, but it is expensive. <b>Give it an end date.</b> A collaboration with no end date usually means a boundary is missing.');
      if (s.mode === 'facil' && s.org !== 'enabling') notes.push('Facilitating works best with a dedicated <b>enabling team</b> that leaves once the skill has been passed on.');
      if (small) notes.push('Teams of fewer than 5 cannot cover both their alerts and a business area. Services then get split to fit the small teams, and coupling rises.');
      if (big) notes.push('A team of ' + s.size + ' has ' + (s.size * (s.size - 1) / 2) + ' pairs of people who may need to talk, and it tends to split informally. Split it along a fracture plane (a natural line in the business).');
      let verdict;
      if (s.org === 'layer') verdict = '❌ <b>Bad for product work: teams split by skill make every feature a relay race</b> (' + handoffs.toFixed(1) + ' hand-offs). Acceptable only when one small group builds everything. <b>To fix it:</b> set "How the teams are split" to stream-aligned teams.';
      else if (hasPlat && s.mat === 'tickets' && s.mode === 'xaas') verdict = '⚠ <b>Misleading: "X-as-a-Service" through tickets is a waiting line, not a service.</b> Teams still wait for the platform team on every change. <b>To fix it:</b> set "How teams get infrastructure" to templates or self-service.';
      else if (s.size < 4 || s.size > 11) verdict = '⚠ <b>Risky: the team size is far outside the 5–9 range</b> that Team Topologies recommends. ' + (s.size < 4 ? 'Teams this small cannot cover what they own.' : 'Teams this large split up informally.') + ' <b>To fix it:</b> move "People per team" to between 5 and 9 before changing anything else.';
      else if (s.mode === 'collab') verdict = '⚠ <b>Costly: collaboration as the normal state keeps teams and their code tied together.</b> It is right only for a limited period of exploring. <b>To fix it:</b> set the interaction to X-as-a-Service once the boundary is clear.';
      else if (s.org === 'enabling' && s.mat === 'self') verdict = '✅ <b>Good for a product group of this size: close to the Team Topologies target.</b> Stream-aligned teams, a self-service platform, and an enabling team that coaches and leaves. The cost: people on the platform and enabling teams who do not build features.';
      else if (hasPlat) verdict = '👍 <b>Good shape for most product groups.</b> Stream-aligned teams own the flow of features, and the platform takes the chores away. <b>To improve it:</b> keep moving the platform towards self-service.';
      else verdict = '👍 <b>Good for speed, but each team carries too much.</b> Fine for a few teams. <b>To fix it as you grow:</b> add a platform team when teams start rebuilding the same infrastructure.';
      const hide = { layer: ['sa', 'sb', 'plat', 'en'], stream: ['fe', 'be', 'dba', 'plat', 'en'], platform: ['fe', 'be', 'dba', 'ops', 'en'], enabling: ['fe', 'be', 'dba', 'ops'] }[s.org];
      let flow;
      if (s.org === 'layer') flow = ['prod>fe', 'fe>be', 'be>dba', 'dba>ops', 'ops>prodn'];
      else if (s.org === 'stream') flow = ['prod>sa'].concat(s.mode === 'collab' ? ['sa>sb'] : []).concat(['sa>ops', 'ops>prodn']);
      else flow = (s.org === 'enabling' ? ['en>sa'] : []).concat(['prod>sa']).concat(s.mode === 'collab' ? ['sa>sb'] : []).concat(['sa>plat', 'plat>prodn']);
      const matLbl = { tickets: 'ticket queue', tvp: 'docs + templates', self: 'self-service' }[s.mat];
      const modeLbl = { collab: 'collaborating', xaas: 'uses X-as-a-Service', facil: 'being facilitated' }[s.mode];
      return {
        metrics, verdict, notes, hide, flow,
        labels: { plat: { label: 'Platform team', sub: matLbl }, ops: { label: 'Ops team', sub: matLbl }, sa: { label: 'Stream team A', sub: modeLbl }, sb: { label: 'Stream team B', sub: s.size + ' people' } },
        hot: s.org === 'enabling' ? ['en'] : [],
        warn: (s.mat === 'tickets' ? ['plat', 'ops'] : []).concat(s.org === 'stream' ? ['sa'] : []),
        err: s.org === 'layer' ? ['be', 'dba'] : [],
        ok: s.org !== 'layer' && s.mat === 'self' ? ['sa', 'plat'] : [],
        badges: { prod: ['≈ ' + lead.toFixed(0) + ' days', lead > 10 ? 'err' : lead > 7 ? 'warn' : 'ok'], prodn: [handoffs.toFixed(1) + ' hand-offs', handoffs > 1.5 ? 'warn' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Org chart vs dependency graph: Conway alignment',
    caption: 'Two pictures of one online shop. <b>Right:</b> its 10 services, with arrows for which service depends on which. The colour of a box is the team that owns it. A thick arrow joins two services that usually change together for one feature; a thin arrow is a stable call that rarely changes. A <b style="color:var(--err)">red dashed</b> arrow crosses a team boundary: that is where work has to be handed to another team. <b>Left:</b> the teams, and a number on each line for how many dependencies join them. Try this order: with <b>Teams by layer</b> selected, press <b>Build this feature</b> for "Save for later": 2 hand-offs. Then press <b>Teams by business slice</b> and build it again: 0 hand-offs. Then try <b>One big team</b>: no hand-offs, but one team owns too much. You can also <b>tap a service</b> to move it to another team. What to notice: the <b>Conway alignment</b> score is high (good) when the services that change together belong to the same team. The log says after each action whether the result is good or bad.'
  },

  realWorld: {
    intro: 'From a 1968 magazine article to a 2019 book that many platform teams now organise around. Every claim below links to its source.',
    timeline: [
      { when: '1968', who: 'Melvin Conway', title: '"How Do Committees Invent?" in Datamation', text: 'The thesis: <i>"organizations which design systems (in the broad sense used here) are constrained to produce designs which are copies of the communication structures of these organizations."</i> Harvard Business Review had rejected the paper; Datamation published it in April 1968. Conway also noted that each delegation of design narrows the alternatives that can be considered.', src: 0 },
      { when: '1975 → 2022', who: 'Fred Brooks · Martin Fowler', title: 'The law gets its name, and a modern reading', text: 'Brooks cited it as "Conway\'s Law" in <i>The Mythical Man-Month</i>, which made the name stick. Fowler\'s bliki (2022) adds: a dozen or two people with informal communication will build a monolith and that is fine; the first step is <b>not to fight the law</b>, and the modular decomposition and the team decomposition must be done together.', src: 1 },
      { when: '2012', who: 'MacCormack, Baldwin, Rusnak', title: 'The "mirroring hypothesis" tested', text: 'Comparing matched pairs of products with the same function, built by tightly coupled firms versus loosely coupled open-source communities, the loosely coupled products were <b>more modular in every pair</b>, with differences in propagation cost of <b>up to a factor of six</b> (<i>Research Policy</i> 41(8)).', src: 2 },
      { when: '2014', who: 'Thoughtworks', title: 'Inverse Conway Maneuver on the Tech Radar', text: 'The Radar placed the technique in <b>Trial</b>: evolve team and organisational structure to promote the architecture you want, ideally isomorphic with the business architecture. The blip is no longer on the current edition, and Thoughtworks notes old blips may not reflect its view today.', src: 3 },
      { when: '2014', who: 'Spotify', title: 'Squads, tribes, chapters, guilds', text: 'Henrik Kniberg\'s animated "Spotify Engineering Culture" videos described autonomous squads with long-term missions. Kniberg framed it as <b>a journey in progress</b>, not a finished model.', src: 4 },
      { when: '2019', who: 'Skelton & Pais', title: 'Team Topologies', text: 'Four team types (<b>stream-aligned, enabling, complicated-subsystem, platform</b>) and three interaction modes (<b>collaboration, X-as-a-Service, facilitating</b>), with team cognitive load as the main sizing constraint.', src: 6 },
      { when: '2020', who: 'Jeremiah Lee', title: '"Spotify\'s Failed #SquadGoals"', text: 'A former Spotify product manager argues that Spotify did not fully use "the Spotify model" either, citing problems such as matrix management and weak cross-team coordination, and warns against copying it. Treat it as one well-informed critique, not an official Spotify position.', src: 5 },
      { when: 'Ongoing', who: 'Amazon', title: 'Two-pizza teams with single-threaded ownership', text: 'AWS describes teams small enough to be fed by two pizzas, and stresses that <b>single-threaded ownership</b> of a product or service matters more than the size rule. When demand grows, teams are split rather than grown. AWS also notes the risk of duplication and that it may not suit every organisation.', src: 7 }
    ],
    lessons: [
      'The law is <b>descriptive</b>, not a recommendation: it tells you what you will get, so design teams for the architecture you want.',
      'Ownership beats headcount: Amazon\'s own write-up puts <b>single-threaded ownership</b> above the pizza count.',
      'Copy <b>principles</b> (autonomy, clear ownership, low cognitive load), not <b>names</b> (squads, tribes).',
      'Interaction modes are a <b>choice with an end date</b>, not a permanent state.'
    ],
    sources: [
      { title: 'How Do Committees Invent? (Melvin E. Conway, Datamation, April 1968)', url: 'https://www.melconway.com/Home/Committees_Paper.html', pub: 'melconway.com' },
      { title: 'Conway\'s Law', url: 'https://www.martinfowler.com/bliki/ConwaysLaw.html', pub: 'Martin Fowler, bliki, 2022' },
      { title: 'Exploring the Duality between Product and Organizational Architectures: A Test of the "Mirroring" Hypothesis', url: 'https://dash.harvard.edu/handle/1/34403525', pub: 'MacCormack, Baldwin, Rusnak · Research Policy, 2012' },
      { title: 'Inverse Conway Maneuver', url: 'https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver', pub: 'Thoughtworks Technology Radar' },
      { title: 'Spotify Engineering Culture (part 1)', url: 'https://engineering.atspotify.com/spotify-engineering-culture-part-1/', pub: 'Spotify Engineering, 2014' },
      { title: 'Failed #SquadGoals', url: 'https://jeremiahlee.com/posts/failed-squad-goals/', pub: 'Jeremiah Lee, 2020' },
      { title: 'Team Topologies: Key Concepts', url: 'https://teamtopologies.com/key-concepts', pub: 'teamtopologies.com (Skelton & Pais)' },
      { title: 'Amazon\'s Two-Pizza Teams', url: 'https://aws.amazon.com/executive-insights/content/amazon-two-pizza-team/', pub: 'AWS Executive Insights' },
      { title: 'Reckoning with the force of Conway\'s Law', url: 'https://www.thoughtworks.com/insights/podcasts/technology-podcasts/reckoning-with-the-force-conways-law', pub: 'Thoughtworks Technology Podcast, 2022' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Team boundary', '<b>Component / layer teams</b>: deep specialists, consistent standards', '<b>Stream-aligned teams</b>: own a slice from end to end, few hand-offs', 'Stream-aligned for product work. Keep specialists in enabling or complicated-subsystem teams'],
      ['Interaction mode', '<b>Collaboration</b>: fast exploring, shared ownership', '<b>X-as-a-Service (XaaS)</b>: little coordination, a clear interface', 'Collaborate for a limited time while the boundary is unknown, then switch to XaaS'],
      ['Platform scope', '<b>Thinnest Viable Platform</b>: documentation, templates, a few ready-made paths', '<b>Full internal platform</b>: self-service infrastructure, data and monitoring', 'Start thin. Grow only when several stream-aligned teams ask for the same thing'],
      ['Team size', '<b>Small (4–6)</b>: fast decisions, fewer people to coordinate', '<b>Larger (8–9)</b>: can cover its alerts and a bigger business area', 'Size the team to the cognitive load of its area, within 5–9. Beyond that, split along a fracture plane'],
      ['Change approach', '<b>Big-bang reorganisation</b>: everything changes at one clear moment', '<b>Step-by-step Inverse Conway</b>: move one team and its services at a time', 'Step by step, unless the current structure blocks almost every feature']
    ]
  },
  failures: [
    { f: 'Component teams: every feature is a relay', detect: 'Tickets show 2 or more teams per feature; flow efficiency (work time ÷ total time) &lt; 20%', fix: 'Re-split into stream-aligned teams along business areas; move layer specialists into enabling roles.' },
    { f: 'Shared "integration" team', detect: 'A team whose backlog is merging and releasing the work of other teams', fix: 'Give integration to the stream-aligned teams, with contract tests (automatic checks of the agreed interface); disband the team or turn it into an enabling team.' },
    { f: 'Platform as a ticket queue', detect: 'The platform backlog grows with the number of teams; long waits for infrastructure', fix: 'Run the platform as a product: ask its users what they need, keep a roadmap, set service level objectives (SLOs), and make the most common requests self-service.' },
    { f: 'Distributed monolith', detect: 'Services must be released together; calls between teams that wait for an answer (synchronous) and shared database tables', fix: 'Make service and team boundaries match, give each service its own data, use versioned contracts, and send events that do not wait for an answer (asynchronous) where possible.' },
    { f: 'Cognitive overload', detect: 'A team owns too many services; on-call engineers are exhausted; new people take long to become useful', fix: 'Move the chores (extraneous load) to the platform, hand part of the business area to a new team, or add an enabling team for a while.' },
    { f: 'Copying the "Spotify model"', detect: 'New names (squads, tribes) but the same hand-offs and approvals', fix: 'Measure hand-offs and lead time, not titles; change who owns what and how teams interact, not the labels.' },
    { f: 'Reorganisation without architecture', detect: 'Teams renamed, but services and repositories still shared between them', fix: 'Pair every team change with an update of the ownership map (service catalog + CODEOWNERS file) and a plan to move the code.' }
  ],

  interview: [
    { q: 'State Conway\'s Law precisely. What is the common misreading?', a: '<p>Melvin Conway, <i>"How Do Committees Invent?"</i>, Datamation, 1968: organisations that design systems <b>are constrained to produce designs which are copies of their communication structures</b>.</p><p>The misreading is that it is about the <b>org chart</b>. It is about who actually <b>communicates</b>: two teams under different managers who talk daily will build tightly coupled parts. It is also descriptive, not a recommendation.</p>', fu: 'Is there empirical evidence? (MacCormack, Baldwin, Rusnak 2012: loosely coupled organisations produced more modular code in every matched pair of products.)', lvl: 'core' },
    { q: 'What is the Inverse Conway Manoeuvre, and when would you not use it?', a: '<p>Deciding the <b>target architecture</b> first and then shaping teams so that they naturally build it: one team per bounded context, each owning its services and data. Thoughtworks put it on its Tech Radar in 2014.</p><p>Do not use it when the target architecture is unknown (a new product still finding its shape) or for a small group: a dozen people talking freely will build a monolith, and that is fine.</p>', lvl: 'core' },
    { q: 'Name the four Team Topologies team types and three interaction modes.', a: '<ul><li><b>Stream-aligned</b>: owns a flow of change end to end. Most teams.</li><li><b>Platform</b>: internal services that reduce the load on stream-aligned teams.</li><li><b>Enabling</b>: coaches teams in a new skill, then leaves.</li><li><b>Complicated-subsystem</b>: specialists for a hard part (a video codec, a risk model).</li></ul><p>Modes: <b>collaboration</b> (working closely for a fixed period, to discover where the boundary should be), <b>X-as-a-Service</b> (use what the other team provides with very little talking), <b>facilitating</b> (help another team learn).</p>', lvl: 'core' },
    { q: 'What is team cognitive load, and how do you measure it?', a: '<p>Team Topologies uses three kinds from learning theory: <b>intrinsic</b> (the domain itself), <b>extraneous</b> (chores around the work: release pipelines, configuration files, odd behaviour of environments) and <b>germane</b> (learning the business domain deeply). Minimise extraneous, so there is room for germane.</p><p>Measure it with indirect signs: number of services and technologies per team, alerts that wake the on-call engineer per week, time for a new hire to become useful, and a short team survey on how well they understand what they own.</p>', lvl: 'core' },
    { q: 'You have 120 engineers in component teams and lead time is 6 weeks. What do you do?', a: '<ol><li><b>Measure</b>: map a sample of features to the teams they touched and where they waited.</li><li>Find <b>fracture planes</b> (natural lines to split along) with domain analysis, for example event storming: a workshop that maps business events on sticky notes.</li><li>Pick one stream with high demand. Form a <b>stream-aligned team</b> that owns its screens (user interface, UI), its server interface (API) and its data.</li><li>Create a <b>thin platform</b> so that team does not rebuild infrastructure.</li><li>Move teams one at a time; update ownership in the catalog; review hand-offs and lead time after each step.</li></ol>', fu: 'How long until you expect results? (One or two quarters for the first stream; full migration often a year or more.)', lvl: 'deep' },
    { q: 'How do Brooks\'s Law and n(n−1)/2 relate to team design?', a: '<p>Brooks (1975): <b>adding people to a late software project makes it later</b>, because new people need time to learn and everyone spends more time communicating. Pairs grow as n(n−1)/2: 8 people have 28 paths, 50 people have 1,225.</p><p>Teams of 5–9 with <b>explicit interfaces between teams</b> keep paths manageable. The same reasoning is why service interfaces (APIs) should be the main channel between teams.</p>', lvl: 'core' },
    { q: 'How do you stop a platform team becoming a ticket queue?', a: '<p>Run it as a <b>product</b>: stream-aligned teams are its customers. It asks them what they need, has a roadmap and publishes service level objectives (SLOs, measurable targets). Start with the <b>Thinnest Viable Platform</b>, often just documentation and templates, and automate the most frequent requests first.</p><p>Track how many requests need a human. The target interaction mode is <b>X-as-a-Service</b>.</p>', lvl: 'deep' },
    { q: 'Is the "Spotify model" a good template?', a: '<p>Use it as one company\'s <b>snapshot from 2012–2014</b>, not a template. Kniberg himself called it a journey in progress, and former Spotify staff such as Jeremiah Lee (2020) argue Spotify never fully worked that way.</p><p>Borrow the principles: autonomous teams with long-lived missions and clear ownership. Then check what you are missing: product management, cross-team coordination, and a platform.</p>', lvl: 'deep' },
    { q: 'Behavioural: Tell me about a time you changed team structure to fix an architecture problem.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Checkout and Payments were two teams but one deployable unit, so every release needed both. 2–3 incidents a quarter came from mismatched changes.</p><p><b>T:</b> As lead architect, stop the two from having to release together, without rewriting everything at once.</p><p><b>A:</b> Mapped 40 recent changes to teams and services: 70% touched both. Proposed moving the payment-method screens (UI) and their interface (API) into Payments, giving Payments its own database and a versioned API, and a 6-week collaboration with a fixed end, followed by X-as-a-Service. Wrote it as an Architecture Decision Record (ADR) and agreed it with both engineering managers.</p><p><b>R:</b> Within two quarters, joint releases fell to under 10% of changes and lead time roughly halved. Lesson: I should have involved product managers earlier, because the roadmap also had to split.</p>', lvl: 'deep' },
    { q: 'Behavioural: How did you convince leadership to create a platform team?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> 9 stream-aligned teams each maintained their own build pipeline (continuous integration, CI), Terraform scripts and dashboards. There were three different logging systems.</p><p><b>T:</b> Get headcount for a platform team in a budget freeze.</p><p><b>A:</b> Measured the cost: a survey plus ticket data showed roughly 20% of each team\'s time on infrastructure work that every team repeated and that gave no advantage. Framed it in money and risk (engineer-weeks per quarter, audit findings). Proposed moving 5 volunteers from existing teams, not new headcount, with a Thinnest Viable Platform and three measurable goals (new service to production in a day, one logging stack, CI under 10 minutes).</p><p><b>R:</b> Approved as a 2-quarter pilot; hit two of the three goals and the team was made permanent. I learned to show the cost of <i>not</i> doing it in terms executives already track.</p>', lvl: 'deep' },
    { q: 'Behavioural: Tell me about a reorg that did not work and what you learned.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> We renamed component teams into "squads" per feature area, but kept the shared monolith and one release train (a single release schedule for everyone).</p><p><b>T:</b> I was asked to find out why lead time did not improve.</p><p><b>A:</b> Traced 30 features: most still needed 3+ squads, because the code ownership had not changed. Built an ownership map (service catalog + CODEOWNERS file), moved modules to their squads, added ArchUnit rules (automatic architecture tests) to stop new calls between modules, and split out the two most-changed modules as services.</p><p><b>R:</b> Hand-offs per feature dropped from about 3 to about 1 over two quarters. Lesson: a reorg must move <b>code ownership</b>, not only people.</p>', lvl: 'deep' },
    { q: 'Behavioural: Describe a disagreement over team boundaries and how you resolved it.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Two directors both wanted to own a new "pricing" capability.</p><p><b>T:</b> Recommend an owner without picking a political winner.</p><p><b>A:</b> Ran an event-storming session (a workshop that maps business events) to find the bounded context, the part of the business with its own language and model, and scored options against change frequency, cognitive load per team and number of cross-team dependencies. The data showed pricing changed with promotions, not catalog. Proposed it as a new stream-aligned team with a 3-month collaboration with Catalog, written up as an Architecture Decision Record (ADR).</p><p><b>R:</b> Both directors accepted because the criteria were agreed before the answer. Pricing shipped independently from the next quarter.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Backstage catalog-info.yaml: owner, system, domain', lang: 'yaml',
      code: `# catalog-info.yaml in the checkout-api repo
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: checkout-api
  description: Turns a cart into an order
  annotations:
    github.com/project-slug: shop/checkout-api
spec:
  type: service
  lifecycle: production
  owner: group:checkout-team        # exactly one owning team
  system: checkout
  providesApis: [checkout-api]
  consumesApis: [catalog-api, fraud-score-api]
  dependsOn: [resource:orders-db]
---
apiVersion: backstage.io/v1alpha1
kind: System
metadata:
  name: checkout
spec:
  owner: group:checkout-team
  domain: commerce
---
apiVersion: backstage.io/v1alpha1
kind: Group
metadata:
  name: checkout-team
  description: Stream-aligned team for the buy flow
spec:
  type: team
  parent: commerce-org
  children: []`,
      note: '<code>domain</code> belongs on the <b>System</b>, not on the Component. <code>consumesApis</code> and <code>dependsOn</code> give you the dependency graph that the Python report below needs.'
    },
    {
      title: 'Python: cross-team dependency edges', lang: 'python',
      code: `"""Which service dependencies cross team boundaries?  (Python 3.11+)"""
from collections import Counter

owner = {                       # service -> owning team (from the catalog)
    "cart-ui": "checkout", "checkout-api": "checkout", "orders-db": "checkout",
    "browse-ui": "search", "catalog-api": "search", "catalog-db": "search",
    "fraud-api": "fraud",
}
deps = [                        # (from, to) from tracing or catalog relations
    ("cart-ui", "checkout-api"), ("checkout-api", "orders-db"),
    ("browse-ui", "catalog-api"), ("catalog-api", "catalog-db"),
    ("checkout-api", "catalog-api"), ("checkout-api", "fraud-api"),
]

def report(owner: dict[str, str], deps: list[tuple[str, str]]) -> None:
    missing = {s for e in deps for s in e} - owner.keys()
    if missing:
        raise SystemExit(f"no owner for: {sorted(missing)}")
    cross = [(a, b) for a, b in deps if owner[a] != owner[b]]
    pairs = Counter(tuple(sorted((owner[a], owner[b]))) for a, b in cross)
    print(f"alignment: {1 - len(cross) / len(deps):.0%} of edges inside a team")
    for (t1, t2), n in pairs.most_common():
        print(f"  {t1} <-> {t2}: {n} edge(s)")
    load = Counter(owner.values())
    print("services per team:", dict(load))

report(owner, deps)`,
      note: 'Run it in CI against the catalog every week and chart the alignment. A team pair whose edge count keeps rising is a candidate for a boundary change or a better API.'
    },
    {
      title: 'Java: ArchUnit rule enforcing module ownership', lang: 'java',
      code: `// build.gradle: testImplementation 'com.tngtech.archunit:archunit-junit5:1.3.0'
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

@AnalyzeClasses(packages = "com.shop")
class TeamBoundaryTest {

  // Each top-level package is owned by one team (see CODEOWNERS).
  // Other teams may only use its published "api" package.
  @ArchTest
  static final ArchRule only_public_api_across_teams =
      noClasses().that().resideOutsideOfPackage("com.shop.catalog..")
          .should().dependOnClassesThat()
          .resideInAPackage("com.shop.catalog.internal..")
          .because("Catalog team owns catalog; use com.shop.catalog.api");

  // No cycles between team-owned modules: cycles force lockstep releases.
  @ArchTest
  static final ArchRule no_cycles_between_teams =
      slices().matching("com.shop.(*)..").should().beFreeOfCycles();
}`,
      note: 'Pair it with a <code>.github/CODEOWNERS</code> file such as <code>/src/main/java/com/shop/catalog/ @shop/search-team</code> and branch protection that requires code-owner review, so ownership is enforced at review time as well as in the build.'
    }
  ],

  related: ['socio-technical-laws', 'platform-engineering', 'ddd', 'architectural-styles', 'architecture-governance', 'stakeholder-communication']
});

/* the layer-teams scenario relabels the same diagram on every step */
(function () {
  const L = { s1: { label: 'Frontend team', sub: 'component team' }, s2: { label: 'Backend team', sub: 'component team' }, cs: { label: 'DBA team', sub: 'component team' }, plat: { label: 'Ops team', sub: 'ticket queue' }, svc1: { label: 'Web UI', sub: 'all features' }, svc2: { label: 'API layer', sub: 'all features' }, risk: { label: 'Shared schema', sub: 'all features' } };
  SD.data.scenarios.find((x) => x.id === 'layers').steps.forEach((st) => { st.labels = L; });
})();
