SD.register({
  slug: 'incident-management',
  domain: 8,
  title: 'Incident Management & Postmortems',
  examples: 'PagerDuty, Google SRE',
  tagline: 'Run an outage calmly with <b>clear roles</b>, <b>stop the bleeding first</b>, keep people informed, then <b>learn from it without blame</b> so the same thing does not happen again.',
  tldr: {
    problem: `A live service breaks. Ten engineers jump into one chat channel, three of them change things at once, nobody tells customers or the support team, and the fix waits until someone finds the exact cause. Afterwards one person gets blamed, and the same failure returns in three months.`,
    idea: `Treat an outage (an <b>incident</b>) as a <b>practised process</b> with named roles. Alerts that measure what users feel page one engineer who is <b>on call</b> (on duty to respond). An <b>Incident Commander (IC)</b> coordinates and decides. An <b>Operations (Ops) lead</b> is the only one who changes the system. A <b>Communications (Comms) lead</b> posts updates at a fixed interval. A <b>Scribe</b> writes down what happened and when. The rule is <b>mitigate first</b>: stop the harm (roll back, switch to a backup, drop some load) and find the cause later. Afterwards, write a <b>blameless postmortem</b>: a review that explains what happened without punishing anyone, with a list of tracked fixes.`,
    insight: `Most of an outage is rarely the fix itself. It is <b>noticing, getting the right people, and deciding</b>. Roles and a default of "roll back first" shorten those phases. Also, the popular score <b>mean time to restore (MTTR)</b>, the average length of your outages, is a weak score: a few very long outages dominate the average. Judge the practice by what you <b>learn and change</b>.`,
    numbers: [
      { v: '4 roles', l: 'Incident Commander (IC), Ops lead, Comms lead, Scribe/Planning: Google site reliability engineering (SRE) adapts the Incident Command System used by fire services' },
      { v: '27 min', l: 'Cloudflare\'s 2 July 2019 global outage from one web application firewall (WAF) rule with a bad regular expression (Cloudflare postmortem)' },
      { v: '883 sites', l: 'deleted by one script at Atlassian in April 2022; restoring all took up to 14 days (Atlassian post-incident review, PIR)' }
    ]
  },

  intro: {
    what: `A company runs software that customers use all day: a shop, a payments service, a login page. The running, live version is called <b>production</b>. Sometimes production breaks: pages fail, payments are refused, data goes missing. An event like this, serious enough to need an urgent and coordinated response, is called an <b>incident</b>.<br><br><b>Incident management</b> is the way a company agrees, in advance, to respond. It answers five questions. How do we <b>notice</b>? Who is <b>in charge</b>? Who <b>fixes</b>? Who <b>tells customers</b>? When is it <b>over</b>?<br><br>Some terms you need. Being <b>on call</b> means it is your turn to respond to problems, day or night. A <b>page</b> is an urgent alert that rings the phone of the on-call engineer. <b>Severity</b> is a label for how bad the incident is: <b>SEV1</b> is the worst (many users cannot do something important), SEV2 is serious, SEV3 is minor. The severity decides who gets paged and how often you send updates.<br><br>During the incident, work is split into roles so that people do not get in each other\'s way:<br>• The <b>Incident Commander (IC)</b> coordinates and makes decisions. The IC does not type fixes.<br>• The <b>Ops lead</b> (operations lead) does the technical work and is the only one who changes production.<br>• The <b>Comms lead</b> (communications lead) sends updates to managers, support and customers.<br>• The <b>Scribe</b> writes down every decision and action with its time.<br><br>The main rule is <b>mitigate first</b>. To <b>mitigate</b> means to stop the harm to users, even if you do not yet know the cause. The most common way is a <b>rollback</b>: put back the previous version of the software that worked. Finding the cause can wait until users are safe.<br><br>After the incident comes the <b>postmortem</b> (also called a post-incident review): a written review of what happened and what will change. It is <b>blameless</b>: it asks how the system let a normal person make this mistake, and it does not punish anyone. This matters because people who fear punishment hide the facts, and then nothing gets fixed.`,
    analogy: {
      icon: '🚒',
      title: 'A fire brigade at a building fire',
      text: `One officer takes <b>command</b> and does not hold a hose. Crews are assigned tasks, a radio operator keeps the log, and a spokesperson talks to the press and residents. Their first job is to <b>stop the fire spreading</b>, not to find out who left the stove on. The investigation comes later and is about fixing building codes, not punishing the cook. The analogy breaks in one place: in software you can often <b>undo</b> the cause (roll back a deploy) in minutes, which a fire brigade never can.`
    },
    problem: `A team releases a new version of the checkout service at 14:02. From that moment, <b>30% of payments fail</b>.<br><br>No alert watches payments, so customers notice first and complain on social media. Engineers argue in a busy chat channel. Two of them restart different services at the same time. The chief technology officer (CTO) messages everyone asking for updates. Nobody puts the old version back, because nobody is clearly in charge of that decision. The group hunts for the exact cause and finds it at 15:42. The outage lasted <b>100 minutes</b>.<br><br>A rollback would have taken a few minutes. With an alert, a person in charge and a rollback, the same outage ends at 14:20, after <b>18 minutes</b>. So the question this topic answers is: <b>how do we shorten the outage, keep everyone informed, and make sure it does not happen the same way again?</b>`,
    story: [
      {
        stage: 'naive',
        title: 'Everyone jumps in',
        text: `An alert or a customer complaint lands in a shared chat channel. Whoever sees it starts debugging. It feels fast: many smart people work on the problem at once. <b>This works until</b> the problem needs more than one person, because then nobody decides and nobody coordinates.`,
        scene: {
          nodes: [
            { id: 'svc', label: 'Checkout', sub: '30% errors', kind: 'service', at: [210, 0] },
            { id: 'a', label: 'Engineer A', sub: 'debugging', kind: 'person', at: [70, 110] },
            { id: 'b', label: 'Engineer B', sub: 'debugging', kind: 'person', at: [210, 110] },
            { id: 'c', label: 'Engineer C', sub: 'restarting', kind: 'person', at: [350, 110] }
          ],
          edges: [{ from: 'a', to: 'svc' }, { from: 'b', to: 'svc' }, { from: 'c', to: 'svc' }],
          flow: [['a>svc', 'b>svc', 'c>svc']],
          warn: ['svc']
        }
      },
      {
        stage: 'breaks',
        title: 'Nobody is in charge',
        text: `Two people change production at the same time and make it worse: errors rise from 30% to 60%. Nobody updates customers, so support staff and executives interrupt the engineers. The fix waits until the cause is found, and a rollback that would have worked in 5 minutes is never tried. <b>This is the problem:</b> the outage lasts 100 minutes, and most of that time is confusion, not fixing.`,
        scene: {
          nodes: [
            { id: 'svc', label: 'Checkout', sub: 'now 60% errors', kind: 'service', at: [210, 0] },
            { id: 'a', label: 'Engineer A', sub: 'hunting cause', kind: 'person', at: [70, 110] },
            { id: 'b', label: 'Engineer B', sub: 'config change', kind: 'person', at: [210, 110] },
            { id: 'c', label: 'Engineer C', sub: 'restarting', kind: 'person', at: [350, 110] },
            { id: 'cto', label: 'Execs + support', sub: '"any update?"', kind: 'team', at: [210, 220] }
          ],
          edges: [{ from: 'b', to: 'svc' }, { from: 'c', to: 'svc' }, { from: 'cto', to: 'a' }, { from: 'cto', to: 'b' }, { from: 'cto', to: 'c' }],
          flow: [['b>svc', 'c>svc'], ['cto>a', 'cto>b', 'cto>c']],
          err: ['svc'], warn: ['a', 'b', 'c'],
          badges: { svc: ['100 min', 'err'], cto: ['interrupting', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Command, roles, mitigate first',
        text: `The on-call engineer declares an incident and becomes <b>Incident Commander</b>. One <b>Ops lead</b> rolls back the 14:02 release. A <b>Comms lead</b> posts status updates every 30 minutes, so nobody needs to interrupt. The cause is studied later, in the <b>blameless postmortem</b>. <b>This is the fix because</b> one person decides, one person changes production, and users stop failing after 18 minutes instead of 100. <b>Choose otherwise</b> only for a small bug with one owner and no user impact: file a ticket and skip the roles.`,
        scene: {
          nodes: [
            { id: 'svc', label: 'Checkout', sub: 'rolled back', kind: 'service', at: [210, 0] },
            { id: 'a', label: 'Ops lead', sub: 'rollback', kind: 'person', at: [70, 110] },
            { id: 'b', label: 'Incident Cmdr', sub: 'coordinates', kind: 'person', at: [210, 110] },
            { id: 'c', label: 'Comms lead', sub: 'every 30 min', kind: 'person', at: [350, 110] },
            { id: 'cto', label: 'Status page', sub: 'execs + users', kind: 'external', at: [350, 220] }
          ],
          edges: [{ from: 'b', to: 'a' }, { from: 'a', to: 'svc' }, { from: 'b', to: 'c' }, { from: 'c', to: 'cto' }],
          flow: ['b>a', 'a>svc', 'b>c', 'c>cto'],
          ok: ['svc', 'b'],
          badges: { svc: ['18 min', 'ok'] }
        }
      }
    ],
    usedBy: ['Google SRE', 'PagerDuty', 'Etsy', 'GitLab', 'Cloudflare', 'Atlassian', 'Most cloud providers (public status pages)'],
    whenToUse: [
      'You run a <b>production service</b> that customers depend on, with an on-call rota',
      'More than one team can be needed to fix an outage, so <b>coordination</b> becomes the bottleneck',
      'Incidents <b>repeat</b>, or postmortems produce action items that never get done'
    ],
    whenNot: [
      'A minor, single-owner bug with no user impact: file a ticket, do not declare an incident and wake people',
      'Do not use a postmortem to decide performance reviews or discipline; that destroys honest reporting',
      'If the real gap is that you cannot see the problem, start with <a href="observability-pillars.html">Observability</a> and <a href="slo-error-budgets.html">SLOs & error budgets</a>'
    ],
    glossary: [
      { term: 'Incident', def: 'An unplanned event that harms a live service enough to need a coordinated, urgent response.' },
      { term: 'Production', def: 'The live system that real customers use, as opposed to a test copy.' },
      { term: 'On call / page', def: 'Being on call means it is your turn to respond to problems. A page is an urgent alert sent to the phone of the on-call engineer.' },
      { term: 'Severity (SEV1, SEV2, SEV3, SEV4)', def: 'A level set by how badly users are affected. SEV1 is the worst. SEV3 or SEV4 is minor. The level decides who is paged and how often to send updates.' },
      { term: 'Incident Commander (IC)', def: 'The single person who coordinates the response, hands out roles and makes decisions. The IC does not type fixes.' },
      { term: 'Ops lead / Comms lead / Scribe', def: 'Ops (operations) lead: the only person changing production. Comms (communications) lead: sends the updates. Scribe: records decisions and actions with times.' },
      { term: 'Mitigation', def: 'Any action that stops the harm to users (roll back, fail over, turn a feature off, shed load) without necessarily understanding the cause.' },
      { term: 'Rollback / fail over / feature flag / shed load', def: 'Four ways to mitigate. Rollback: put back the previous version. Fail over: switch to a backup system. Feature flag: a switch that turns one feature off without a release. Shed load: refuse some requests on purpose so the rest succeed.' },
      { term: 'Service level objective (SLO)', def: 'A measurable target for a service, for example "99.9% of checkout requests succeed over 30 days".' },
      { term: 'Error budget / burn rate', def: 'The error budget is the amount of failure the SLO allows: 0.1% of 30 days is 43.2 minutes. The burn rate is how fast you are using it up. A burn-rate alert fires when the budget is being spent far too fast.' },
      { term: 'Symptom alert / cause alert', def: 'A symptom alert fires on something users feel (errors, slow pages). A cause alert fires on something inside a machine (a busy processor, a full disk) that may or may not hurt users.' },
      { term: 'Status page', def: 'A public web page where a company posts what is broken, since when, and when the next update will come.' },
      { term: 'MTTD / MTTA / MTTR (TTD, TTA)', def: 'Mean (average) time to detect a failure (time to detect, TTD), to acknowledge a page (time to acknowledge, TTA), and to restore or resolve the service.' },
      { term: 'Blameless postmortem', def: 'A written review that explains how the system and the work allowed the failure, without punishing the people involved.' },
      { term: 'Post-incident review (PIR)', def: 'Another name for a postmortem, used by Atlassian and others.' },
      { term: 'Contributing factor', def: 'One of several conditions that together made the incident possible. Preferred over a single "root cause".' },
      { term: 'Canary', def: 'Releasing a change to a small share of users or machines first, so a bad change is caught while it is still small.' },
      { term: 'Action item / priority (P0, P1, P2)', def: 'A tracked change that comes out of a postmortem, with an owner and a due date. P0 is the most urgent priority, then P1, then P2.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Detect from symptoms</b>: page when users are affected (errors or slowness that use up the service level objective, SLO, too fast), not on every spike in processor (CPU) use',
      '<b>Declare early, with a severity</b>: anyone may declare an incident. Lowering the severity later is cheap; declaring late is not',
      '<b>One Incident Commander (IC)</b>: hands out the Ops, Comms and Scribe roles, does every role not yet handed out, and hands over command explicitly',
      '<b>Mitigate first</b>: roll back, fail over to a backup, turn the feature off or shed load before searching for the root cause',
      '<b>Communicate at a fixed interval</b>: internal and status-page updates at an interval set by the severity, even when there is no news',
      '<b>Learn without blame</b>: a written postmortem for every SEV1 and SEV2, with contributing factors and action items that have an owner and a date'
    ],
    nonFunctional: [
      '<b>Time to detect</b> a SEV1: the alert fires before customers notice (target: minutes, using burn-rate alerts)',
      '<b>Time to acknowledge</b> a page: within 5 minutes for urgent pages (common target, rule of thumb)',
      '<b>Update interval</b>: SEV1 every 30 min, SEV2 every 60 min (typical policy, adjust to your users)',
      '<b>Postmortem draft</b> within 5 business days; review meeting held; published internally to everyone',
      '<b>Action items</b>: ≥ 80% of priority items closed by their due date (rule of thumb; track it)',
      '<b>On-call load</b>: few enough pages that each one gets a real investigation; the SRE book caps on-call at about 25% of an SRE\x27s time (rule of thumb)'
    ],
    outOfScope: [
      '<b>Hero culture</b>: the same two people fix everything and nobody else learns',
      '<b>Blame and "human error"</b> as the conclusion: people stop reporting and hide near misses',
      '<b>Root cause before mitigation</b>: debugging while users are still failing',
      '<b>Write-only postmortems</b>: documents nobody reads, action items nobody tracks',
      '<b>MTTR as a team target</b>: teams game it (they declare late and close early), and it says little about reliability'
    ]
  },

  calculator: {
    intro: 'This models how long one outage lasts and what that costs in a month. An outage is split into <b>four phases</b>: <b>detect</b> (the failure starts and nobody knows yet), <b>acknowledge</b> (the alert has fired and a person has to respond), <b>diagnose</b> (people decide what to do) and <b>mitigate</b> (the action runs until users are fine again). The total is the <b>time to restore</b>. Look at the first output to see which phase takes the largest share: that is where to invest. Try this: lower <b>Diagnose</b> from 20 to 5 minutes, which is what a "roll back first" habit does, and watch the error budget used fall.',
    inputs: [
      { id: 'det', label: 'Detect: failure starts → alert fires', help: 'Minutes users are failing before any alert fires. Lower is better. Good symptom alerts make it small.', min: 0, max: 120, value: 8, unit: 'min' },
      { id: 'ack', label: 'Acknowledge: alert fires → a person responds', help: 'Minutes until the on-call engineer picks up the page. Lower is better.', min: 0, max: 60, value: 4, unit: 'min' },
      { id: 'dia', label: 'Diagnose: person responds → action chosen', help: 'Minutes spent deciding what to do. Lower is better. Clear roles and a roll-back-first default make it small.', min: 0, max: 240, value: 20, unit: 'min' },
      { id: 'mit', label: 'Mitigate: action starts → users are fine', help: 'Minutes the rollback or other action takes to end the harm. Lower is better.', min: 1, max: 120, value: 10, unit: 'min' },
      { id: 'n', label: 'Incidents per month that affect users', help: 'How many such outages you have in a month. Lower is better.', min: 0, max: 30, value: 3 },
      { id: 'rps', label: 'Failing requests per second during an incident', help: 'How many user requests fail each second while the incident lasts.', min: 1, max: 100000, value: 500, log: true, fmt: 'num' }
    ],
    outputs: [
      { label: 'Where the time goes (detect · acknowledge · diagnose · mitigate)', help: 'Share of one outage spent in each phase. The largest share is the phase to improve first.', fmt: 'raw', f: (v) => { const t = v.det + v.ack + v.dia + v.mit; const p = (x) => Math.round(100 * x / t) + '%'; return p(v.det) + ' · ' + p(v.ack) + ' · ' + p(v.dia) + ' · ' + p(v.mit); } },
      { label: 'Time to restore per incident (the four phases added up)', help: 'Minutes from the start of the failure until users are fine. Lower is better.', unit: 'min', f: (v) => v.det + v.ack + v.dia + v.mit },
      { label: 'Minutes of user impact per month', help: 'Time to restore multiplied by incidents per month. Lower is better.', unit: 'min', f: (v) => v.n * (v.det + v.ack + v.dia + v.mit) },
      { label: 'Failed requests per month', help: 'Minutes of impact × 60 seconds × failing requests per second. Lower is better.', fmt: 'num', f: (v) => Math.round(v.n * (v.det + v.ack + v.dia + v.mit) * 60 * v.rps) },
      { label: 'Share of a 99.9% monthly error budget used (if incidents fail 30% of traffic)', help: 'A 99.9% target allows 43.2 minutes of full outage in 30 days. Above 100% means the target is missed. Lower is better.', fmt: 'pct', f: (v) => v.n * (v.det + v.ack + v.dia + v.mit) * 0.3 / 43.2 },
      { label: 'Pages per week (about 4 pages per incident, counting escalations and noise)', help: 'How often the on-call phone rings. Lower is better: too many pages and real ones get ignored.', f: (v) => Math.round(v.n * 12 / 52 * 4 * 10) / 10 }
    ],
    note: `<b>How the numbers are worked out.</b> Time to restore is the four phases added together. Monthly figures multiply that by the number of incidents. A 99.9% service level objective (SLO) over 30 days allows <b>43.2 minutes</b> of full outage, which is the <b>error budget</b>. An incident that fails 30% of requests uses that budget at 0.3 times the speed of a full outage. The figure of 4 pages per incident is an <em>estimate</em>: replace it with your own alert counts. <b>What to notice:</b> the first two phases are pure waiting, and <b>better alerts and paging</b> cut them. The third phase is cut by <b>roles and a roll-back-first default</b>. Also remember that an average (a <b>mean</b>) of outage lengths is dominated by a few long incidents, so look at the typical case (the median) and the longest cases too.`
  },

  api: [
    { m: 'POLICY', p: 'Severity matrix', d: 'A table of severity levels. SEV1: many users cannot use a core function, or data is lost, or security is breached. SEV2: the service is much worse than normal, or one major customer is affected. SEV3: minor, and a workaround exists. For each level it states: who is paged, whether an Incident Commander (IC) is required, how often to send updates, whether to post on the status page, and whether a postmortem is required.' },
    { m: 'DOC', p: 'Incident roles & handoff rules', d: '<b>IC</b> coordinates and decides; <b>Ops lead</b> is the only one changing production; <b>Comms lead</b> owns internal and external updates; <b>Scribe</b> keeps the timeline. A handoff (passing a role to another person) is explicit: "you are now IC", acknowledged on the call.' },
    { m: 'YAML', p: 'Alert routing & escalation policy', d: 'Configured in a tool such as Alertmanager or PagerDuty. A SEV1 pages the first on-call engineer (the primary) at once. If nobody responds it <b>escalates</b>: it pages the backup (the secondary) after 5 min and the IC rota after 10. Alerts that are not urgent go to a ticket queue, not a phone.' },
    { m: 'DOC', p: 'Status page & update template', d: 'What is affected, since when, what we are doing, and the time of the next update. Plain language, no blame, and no guessed estimated time of the fix (ETA). Posted within minutes of declaring a SEV1 that customers can see.' },
    { m: 'DOC', p: 'Blameless postmortem', d: 'Summary, impact (users, duration, error budget), timeline, contributing factors, what went well, where we got lucky, and action items with owner, priority and due date. Reviewed in a meeting; published widely.' },
    { m: 'SQL', p: 'Incident & action-item records', d: 'Timestamps for start, detect, acknowledge, mitigate and resolve; severity; links to the postmortem; action items with status. Used to review trends (not to rank people or teams).' }
  ],
  dataModel: [
    { name: 'incidents', store: 'Postgres / incident tool', fields: [['id', 'bigint', 'pk'], ['sev', 'smallint', 'idx'], ['started_at', 'timestamptz'], ['detected_at', 'timestamptz'], ['acked_at', 'timestamptz'], ['mitigated_at', 'timestamptz'], ['resolved_at', 'timestamptz'], ['commander', 'text'], ['service', 'text', 'idx']], note: 'Keep every timestamp, not just "duration": the phases tell you where to invest.' },
    { name: 'timeline_events', store: 'Postgres / chat export', fields: [['incident_id', 'bigint', 'fk'], ['at', 'timestamptz', 'idx'], ['kind', 'alert | decision | action | update'], ['author', 'text'], ['text', 'text']], note: 'Written by the Scribe or a chat bot during the incident; the postmortem timeline is built from it.' },
    { name: 'action_items', store: 'Issue tracker', fields: [['id', 'text', 'pk'], ['incident_id', 'bigint', 'fk'], ['owner_team', 'text', 'idx'], ['priority', 'P0 | P1 | P2'], ['due', 'date', 'idx'], ['status', 'open | done | wontfix']], note: 'Review overdue items weekly. A repeat incident with an open action item is the strongest signal you have.' },
    { name: 'pages', store: 'Paging tool export', fields: [['id', 'text', 'pk'], ['alert', 'text', 'idx'], ['at', 'timestamptz'], ['oncall', 'text'], ['actionable', 'bool']], note: 'Feeds on-call health: pages per shift, out-of-hours pages, share of non-actionable alerts.' }
  ],

  architecture: {
    title: 'Incident response: signals, roles and the learning loop',
    nodes: [
      { id: 'svc', label: 'Production svc', sub: 'checkout · 30% errors', kind: 'service', wide: [300, 40], tall: [70, 0], tip: 'The thing that is broken. Only the Ops lead changes it during the incident.' },
      { id: 'mon', label: 'SLO alerting', sub: 'burn-rate alerts', kind: 'compute', wide: [500, 40], tall: [210, 0], tip: 'Alerts on user-facing symptoms (error rate, latency vs SLO), not on causes like CPU.' },
      { id: 'pager', label: 'Paging', sub: 'PagerDuty / Alertmanager', kind: 'external', wide: [700, 40], tall: [350, 0], tip: 'Routes by service and severity; escalates if nobody acknowledges.' },
      { id: 'oncall', label: 'On-call engineer', sub: 'responds · sets severity', kind: 'person', wide: [900, 40], tall: [350, 105], tip: 'First responder. Acknowledges, assesses impact, declares the incident and its severity.' },
      { id: 'ops', label: 'Ops lead', sub: 'only one changing prod', kind: 'person', wide: [300, 150], tall: [70, 105], tip: 'Leads the technical work; the only person (or team) applying changes, to avoid conflicting fixes.' },
      { id: 'ic', label: 'Incident Cmdr', sub: 'coordinates · decides', kind: 'person', wide: [600, 150], tall: [210, 105], tip: 'Holds the big picture, delegates roles, decides (e.g. roll back now), does not type fixes.' },
      { id: 'comms', label: 'Comms lead', sub: 'updates on cadence', kind: 'person', wide: [860, 150], tall: [350, 210], tip: 'Sends updates to execs, support and customers at a fixed interval, shielding responders from interruptions.' },
      { id: 'scribe', label: 'Scribe', sub: 'live timeline', kind: 'person', wide: [400, 260], tall: [70, 210], tip: 'Records decisions and actions with timestamps. Not a stenographer: the useful facts.' },
      { id: 'stake', label: 'Execs & support', sub: 'internal channel', kind: 'team', wide: [640, 260], tall: [210, 210], tip: 'Get their updates from the Comms lead instead of messaging engineers.' },
      { id: 'status', label: 'Status page', sub: 'public updates', kind: 'external', wide: [860, 260], tall: [350, 315], tip: 'Public, plain-language updates with the next update time.' },
      { id: 'pm', label: 'Postmortem', sub: 'blameless review', kind: 'policy', wide: [400, 370], tall: [70, 315], tip: 'Built from the Scribe\'s timeline: impact, contributing factors, what went well, action items.' },
      { id: 'actions', label: 'Action items', sub: 'owned · dated', kind: 'store', wide: [640, 370], tall: [70, 420], tip: 'Tracked in the issue tracker and reviewed until done.' },
      { id: 'users', label: 'Customers', sub: 'see impact + updates', kind: 'client', wide: [860, 370], tall: [350, 420], tip: 'Trust depends as much on honest, regular updates as on the outage length.' }
    ],
    edges: [
      { from: 'svc', to: 'mon' },
      { from: 'mon', to: 'pager' },
      { from: 'pager', to: 'oncall' },
      { from: 'oncall', to: 'ic', label: 'declare' },
      { from: 'ic', to: 'ops' },
      { from: 'ops', to: 'svc', label: 'mitigate' },
      { from: 'ic', to: 'comms' },
      { from: 'ic', to: 'scribe' },
      { from: 'comms', to: 'stake' },
      { from: 'comms', to: 'status' },
      { from: 'status', to: 'users' },
      { from: 'scribe', to: 'pm' },
      { from: 'pm', to: 'actions' }
    ]
  },

  scenarios: [
    {
      id: 'sev1', title: 'A serious outage handled well', tone: 'ok',
      steps: [
        { text: 'A release at 14:02 makes checkout fail 30% of payments. An alert that watches the payment error rate (a <b>burn-rate alert</b>: errors are using up the allowed error budget too fast) fires at 14:06. <b>This is right:</b> the team knows after 4 minutes, before any customer complains.', status: 'correct', flow: ['svc>mon', 'mon>pager'], err: ['svc'], badges: { mon: '4 min' } },
        { text: 'The on-call engineer acknowledges the page within 2 minutes. A core function is broken for many users, so they <b>declare a SEV1</b>, the highest severity. By policy they are Incident Commander (IC) until someone else takes over. Declaring early is right: lowering the severity later costs nothing.', status: 'correct', flow: ['pager>oncall', 'oncall>ic'], badges: { oncall: ['SEV1', 'err'] } },
        { text: 'The IC hands out the roles: a checkout engineer becomes <b>Ops lead</b>, and two other people take <b>Comms</b> and <b>Scribe</b>. The names are said out loud on the call, so everyone knows who does what.', status: 'correct', flow: [['ic>ops', 'ic>comms', 'ic>scribe']], ok: ['ic'] },
        { text: 'The failure started when the release went out. The IC decides: <b>roll back now</b>, investigate later. Users stop failing at 14:20. <b>This is the fix:</b> the harm ends after 18 minutes without anyone knowing the exact cause yet.', status: 'fix', flow: ['ic>ops', 'ops>svc'], ok: ['svc'], badges: { svc: ['mitigated 18 min', 'ok'] } },
        { text: 'The Comms lead posted on the status page at 14:10 and every 30 minutes after that. Managers and customers read the page, so <b>nobody interrupted</b> the people doing the fix.', status: 'correct', flow: [['comms>stake', 'comms>status'], 'status>users'], ok: ['users'], tone: 'ok' },
        { text: '<b>The result: 18 minutes of harm, and everyone was informed.</b> Use this full process for any outage that customers can see or that needs more than one team. For a small bug with one owner and no user impact, it is too heavy: file a ticket.', status: 'choose', nodes: ['ic', 'svc'], ok: ['ic', 'svc'], badges: { ic: ['one person decides', 'ok'] } }
      ]
    },
    {
      id: 'adhoc', title: 'The same outage with no process', tone: 'err',
      steps: [
        { text: 'No alert watches what users feel. The first signal is <b>customer complaints</b> to the support team, 22 minutes after the release. <b>This is the first problem:</b> customers are doing the monitoring.', status: 'problem', nodes: ['users', 'svc'], err: ['svc'], warn: ['users'], badges: { users: ['tweeting', 'err'] }, hidden: ['ic', 'comms', 'scribe'] },
        { text: 'Support posts in a busy chat channel. Five engineers start <b>debugging at the same time</b>, and two of them change production at once. <b>This is wrong:</b> their changes can clash, and nobody knows which change did what.', status: 'wrong', flow: ['stake>ops', 'ops>svc'], err: ['svc'], warn: ['ops'], badges: { ops: ['5 people', 'warn'] }, hidden: ['ic', 'comms', 'scribe'] },
        { text: 'Executives and support ask "any update?" every few minutes. <b>Each interruption</b> pulls an engineer off the problem. Nobody has the job of sending updates.', status: 'problem', flow: ['stake>ops'], warn: ['stake', 'ops'], badges: { stake: ['interrupting', 'warn'] }, hidden: ['ic', 'comms', 'scribe'] },
        { text: 'Nobody owns the decision to roll back, so the group hunts for the <b>root cause</b> while users keep failing. A quick repair (a hot-fix) ships 100 minutes after the start. Nobody wrote down what happened.', status: 'wrong', flow: ['ops>svc'], err: ['svc', 'pm'], badges: { svc: ['100 min', 'err'], pm: ['no timeline', 'err'] }, hidden: ['ic', 'comms', 'scribe'], tone: 'err' },
        { text: '<b>The result: 100 minutes instead of 18, and nothing recorded to learn from.</b> The engineers were not slow. The time went on noticing late, clashing and waiting for a decision. <b>To fix it:</b> add an alert on user errors, name one Incident Commander, roll back first, and give one person the updates. Never run a customer-facing outage this way.', status: 'wrong', nodes: ['svc', 'ops', 'pm'], err: ['svc'], badges: { svc: ['100 min vs 18', 'err'] }, hidden: ['ic', 'comms', 'scribe'], tone: 'err' }
      ]
    },
    {
      id: 'scale', title: 'An outage that lasts for days', tone: 'warn',
      steps: [
        { text: 'A maintenance script deletes customer sites by mistake. There is no quick rollback: each site must be restored by hand. This will last <b>days</b>, not minutes (the shape of Atlassian\'s April 2022 outage).', status: 'problem', nodes: ['svc'], err: ['svc'], badges: { svc: ['days', 'err'] }, tone: 'warn' },
        { text: 'One Incident Commander cannot stay awake for a week. <b>The fix:</b> a shift schedule with <b>explicit handoffs</b> ("you are now IC", acknowledged), and the work split into separate streams, each with its own lead who reports to the IC.', status: 'fix', flow: ['ic>ops', 'ic>scribe'], warn: ['ic'], badges: { ic: ['shift 2 of 9', 'warn'] } },
        { text: 'Customers care most about <b>"is my data safe and when do I get it back"</b>. The Comms lead gives honest, regular updates to each affected customer. A generic banner that says "we are investigating" is not enough here.', status: 'fix', flow: [['comms>stake', 'comms>status'], 'status>users'], warn: ['users'] },
        { text: 'The timeline kept by the Scribe, plus the notes from each work stream, become the <b>public post-incident review</b>. It includes what went wrong in communication, not only in the software.', status: 'correct', flow: ['scribe>pm', 'pm>actions'], ok: ['pm'], tone: 'ok' },
        { text: '<b>The result:</b> the same roles still work for a long outage, with two additions: shifts with handoffs, and direct contact with each affected customer. <b>Choose this</b> whenever an incident will outlast one working shift or involves lost data. A short outage does not need shifts.', status: 'choose', nodes: ['ic', 'comms'], badges: { ic: ['shifts + handoffs', 'info'] } }
      ]
    },
    {
      id: 'learn', title: 'After the outage: learning so it does not repeat', tone: 'info',
      steps: [
        { text: 'Within a few days the Ops lead drafts a postmortem (the written review) from the <b>timeline the Scribe kept</b>: who was affected, when it started, when it was noticed, when it was mitigated.', flow: ['scribe>pm'], badges: { pm: 'draft' } },
        { text: 'The review asks <b>how</b> it made sense to release that change, not <b>who</b> did it. It finds three contributing factors: the change went to all users at once with no small trial first (no <b>canary</b>), the configuration was not checked automatically, and the rollback was a manual job. <b>This is right:</b> each factor is something you can fix.', status: 'correct', nodes: ['pm'], ok: ['pm'], badges: { pm: ['3 factors', 'info'] } },
        { text: 'Each factor gets an <b>action item</b> in the issue tracker, with an owner team, a priority and a due date. "Be more careful" is not an action item, because nobody can check that it was done.', status: 'fix', flow: ['pm>actions'], badges: { actions: ['3 items', 'info'] } },
        { text: 'A weekly review chases the items that are overdue. Months later, the same kind of configuration error is <b>caught by the canary</b> on a small share of traffic, not by customers.', status: 'correct', flow: ['actions>svc', 'svc>mon'], ok: ['svc', 'actions'], badges: { svc: ['canary caught it', 'ok'] }, tone: 'ok' },
        { text: '<b>The result:</b> the outage paid for an improvement. <b>Choose a blameless review with tracked action items</b> for every SEV1 and SEV2. <b>Never</b> end a review with "human error" or a name: people then hide what they did, and the real causes stay in place.', status: 'choose', nodes: ['pm', 'actions'], ok: ['pm', 'actions'], badges: { actions: ['owner + date', 'ok'] } }
      ]
    },
    {
      id: 'fatigue', title: 'Too many alerts hide the real one', tone: 'err',
      steps: [
        { text: 'Hundreds of <b>cause alerts</b> page the on-call engineer: a busy processor (CPU), a disk filling up, one small unit of the service (a pod) restarting. Most of them need <b>no action</b>, because users are not affected.', status: 'problem', flow: ['mon>pager', 'pager>oncall'], warn: ['mon', 'pager'], badges: { pager: ['40 pages/wk', 'err'] } },
        { text: 'At 03:00 the page for a real SEV1 arrives among the noise. The tired engineer <b>snoozes it</b>, assuming one more false alarm. <b>This is the damage:</b> too many alerts make people ignore the one that matters. It is called alert fatigue.', status: 'wrong', nodes: ['oncall'], err: ['oncall', 'svc'], badges: { oncall: ['snoozed', 'err'] }, tone: 'err' },
        { text: '<b>The fix:</b> page a person only for <b>symptoms that need a human now</b>, such as user errors using up the service level objective (SLO) too fast. Send everything else to a ticket queue for working hours. Delete alerts that never led to an action.', status: 'fix', flow: ['svc>mon', 'mon>pager'], ok: ['mon'], badges: { mon: ['SLO alerts only', 'ok'] } },
        { text: 'Pages drop to a handful per week, and each one is investigated. Being on call becomes <b>sustainable</b>, and real incidents are noticed sooner.', status: 'correct', flow: ['pager>oncall', 'oncall>ic'], ok: ['oncall', 'pager'], tone: 'ok' },
        { text: '<b>Choose symptom alerts</b> (on what users feel) for anything that wakes a person. <b>Keep cause alerts</b> (CPU, disk) only as tickets and as clues on a dashboard during diagnosis. A page that needs no action is a bug in your alerting.', status: 'choose', nodes: ['mon', 'pager'], ok: ['mon'], badges: { mon: ['page on symptoms', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Start with one question: <b>are users being harmed right now, and does the fix need more than one person?</b> The answer decides how much process to use. More process is not always better.', status: 'choose', nodes: ['oncall', 'svc'], badges: { oncall: ['how bad is it?', 'info'] } },
        { text: '<b>Minor problem, one owner, no user impact (SEV3 or lower):</b> one person fixes it in working hours with a ticket. Do not page people or appoint a commander.', status: 'correct', nodes: ['oncall', 'ops'], ok: ['ops'], badges: { ops: ['one person, a ticket', 'ok'] }, hidden: ['ic', 'comms', 'scribe'] },
        { text: '<b>Customers affected, or several teams needed (SEV1 or SEV2):</b> declare an incident, name an Incident Commander, let one Ops lead change production, and give Comms and Scribe to other people. On a small team one person may hold two of these roles, but the commander still does not type fixes.', status: 'correct', flow: ['oncall>ic', ['ic>ops', 'ic>comms', 'ic>scribe']], ok: ['ic'], badges: { ic: ['SEV1 / SEV2', 'ok'] } },
        { text: '<b>First move: mitigate.</b> If a recent change lines up with the start of the failure, roll it back and investigate afterwards. <b>Diagnose first only</b> when the mitigation itself could destroy data or evidence, for example restoring a backup over a live database.', status: 'correct', flow: ['ic>ops', 'ops>svc'], ok: ['svc'], badges: { svc: ['roll back first', 'ok'] } },
        { text: '<b>Updates: on a fixed interval</b> for SEV1 and SEV2, even when the update is "no news yet". For a minor incident, an update when something changes is enough.', status: 'correct', flow: [['comms>stake', 'comms>status'], 'status>users'], ok: ['comms'], badges: { comms: ['every 30 min', 'ok'] } },
        { text: '<b>Never:</b> blame a person in the review; debug for the root cause while users are still failing and a safe rollback exists; page people on alerts that need no action; or use mean time to restore (MTTR) as a team target. Each of these makes the next outage longer.', status: 'wrong', nodes: ['pm', 'pager'], err: ['pm'], badges: { pm: ['no blame', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are setting up how a team responds to outages. Each row is one real choice; pick one option per row. Then read the diagram, the meters and the verdict below. The meters show the result for a typical serious outage that customers see (a SEV1), and for the team over three months. A green bar is good and a red bar is bad. The numbers are <em>illustrative</em>, built from the four phases in the calculator: detect, acknowledge, diagnose, mitigate.',
    meterHelp: {
      'Time to restore (SEV1)': 'Minutes from the start of the failure until users are fine again, for one serious outage. Lower is better. The small text splits it into the four phases.',
      'Customer trust': 'How much customers still believe you after the outage. It depends on honest, regular updates as well as on the length. Higher is better.',
      'Repeat incidents': 'Share of incidents that come back in the same way later. Lower is better.',
      'On-call fatigue': 'How worn out the on-call engineers are, driven mainly by the number of pages per week. Lower is better; a fuller bar means less fatigue.',
      'Learning': 'How much the team learns and changes after each incident. Higher is better.',
      'Coordination': 'How well people work together during the incident without clashing or duplicating work. Higher is better.'
    },
    controls: [
      { id: 'roles', label: 'Who does what during the incident', hint: 'Whether named roles exist, so that one person decides and one person changes production.', type: 'seg', value: 'ic', options: [
        { v: 'adhoc', l: 'No roles (whoever is around)', hint: 'Anyone who sees the problem joins in. Quick to start, but several people change production at once and nobody decides.' }, { v: 'ic', l: 'Commander + Ops lead', hint: 'An Incident Commander (IC) decides and an Operations (Ops) lead fixes. Decisions are fast. The commander also has to write the updates.' }, { v: 'full', l: 'Commander + Ops + Comms + Scribe', hint: 'Adds a Communications (Comms) lead for updates and a Scribe for the timeline. Best coordination and learning; needs four people.' }] },
      { id: 'comms', label: 'Updates during the incident', hint: 'What managers, support staff and customers are told while the outage is going on.', type: 'seg', value: 'none', options: [
        { v: 'none', l: 'Nothing until it is fixed', hint: 'No effort spent on updates. People then interrupt the engineers to ask, and customers assume the worst.' }, { v: 'internal', l: 'Internal chat channel only', hint: 'Staff are informed, so fewer interruptions. Customers still hear nothing.' }, { v: 'status', l: 'Scheduled updates + public status page', hint: 'Updates at a fixed interval, inside the company and on a public page. Best for trust; someone has to own it.' }] },
      { id: 'pm', label: 'How you review the incident afterwards', hint: 'The style of the postmortem, the written review after the outage.', type: 'seg', value: 'doc', options: [
        { v: 'blame', l: 'Find who did it', hint: 'The review names a guilty person. It feels like accountability, but people then hide information and the real causes stay.' }, { v: 'doc', l: 'Blameless, but fixes not tracked', hint: 'An honest review with no blame. The fixes stay in the document, where they are forgotten.' }, { v: 'tracked', l: 'Blameless + tracked fixes', hint: 'No blame, and every fix is in the issue tracker with an owner and a due date. Fewest repeats; needs a weekly follow-up.' }] },
      { id: 'alerts', label: 'How you find out', hint: 'What tells you that something is broken.', type: 'seg', value: 'cause', options: [
        { v: 'none', l: 'Customers tell us', hint: 'No alerting. Costs nothing to set up, and users suffer for a long time before anyone knows.' }, { v: 'cause', l: 'Many cause alerts (CPU, disk)', hint: 'Alerts on machine internals such as processor (CPU) use and disk space. Finds problems sooner than customers do, but most pages need no action, so real ones get ignored.' }, { v: 'slo', l: 'Alerts on user errors (SLO burn rate)', hint: 'Pages only when users are affected: errors are using up the service level objective (SLO) error budget too fast. Fast to detect, with few pages.' }] },
      { id: 'mit', label: 'First move when an incident starts', hint: 'What the team does first, by default.', type: 'seg', value: 'debug', options: [
        { v: 'debug', l: 'Find the root cause first', hint: 'Understand the failure, then fix it. You learn the cause early, but users keep failing while you search.' }, { v: 'rollback', l: 'Mitigate first (roll back / switch off)', hint: 'Put back the last working version or turn the feature off with a feature flag, then investigate. Users recover in minutes.' }] }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const det = { none: 25, cause: 9, slo: 4 }[s.alerts];
      const ack = { none: 10, cause: 7, slo: 3 }[s.alerts] + (s.roles === 'adhoc' ? 6 : 0);
      let dia = (s.mit === 'rollback' ? 6 : 35) + (s.roles === 'adhoc' ? 12 : s.roles === 'ic' ? 3 : 0);
      if (s.comms === 'none') dia += s.roles === 'full' ? 2 : 8;           // interruptions from people who want updates
      else if (s.comms === 'internal') dia += 2;
      const mitM = s.mit === 'rollback' ? 6 : 14;
      const ttr = det + ack + dia + mitM;
      const pagesWk = { none: 2, cause: 30, slo: 5 }[s.alerts];
      const repeat = { blame: 0.45, doc: 0.3, tracked: 0.1 }[s.pm];
      let trust = { none: 0.2, internal: 0.4, status: 0.85 }[s.comms] - (ttr > 60 ? 0.15 : 0) - (s.alerts === 'none' ? 0.15 : 0);
      let learning = { blame: 0.15, doc: 0.5, tracked: 0.85 }[s.pm] + (s.roles === 'full' ? 0.1 : s.roles === 'adhoc' ? -0.15 : 0);
      let fatigue = clamp(pagesWk / 35 + (s.roles === 'adhoc' ? 0.2 : 0) + (repeat > 0.3 ? 0.15 : 0));
      let coord = { adhoc: 0.2, ic: 0.6, full: 0.9 }[s.roles] + (s.comms === 'status' ? 0.05 : 0);
      [trust, learning, coord] = [trust, learning, coord].map(clamp);
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Time to restore (SEV1)', v: '≈ ' + ttr + ' min', s: clamp(1 - (ttr - 15) / 90), hint: det + ' detect · ' + ack + ' ack · ' + dia + ' diag · ' + mitM + ' fix' },
        { k: 'Customer trust', v: lvl(trust), s: trust },
        { k: 'Repeat incidents', v: Math.round(repeat * 100) + '% recur', s: clamp(1 - repeat * 2) },
        { k: 'On-call fatigue', v: pagesWk + ' pages/wk · ' + lvl(fatigue), s: 1 - fatigue },
        { k: 'Learning', v: lvl(learning), s: learning },
        { k: 'Coordination', v: lvl(coord), s: coord }
      ];
      const notes = [];
      if (s.alerts === 'none') notes.push('Customers are your monitoring: users fail for <b>' + det + ' min</b> before anyone knows. Add burn-rate alerts on the main things users do (log in, pay, search).');
      if (s.alerts === 'cause') notes.push('Cause alerts produce <b>~' + pagesWk + ' pages a week</b> (<em>illustrative</em>), and most need no action. Real pages then get snoozed. Page on symptoms; send the rest to tickets.');
      if (s.mit === 'debug') notes.push('Looking for the root cause first adds <b>~30 min</b> of user harm here. When a recent change lines up with the start, roll it back or switch it off, and investigate after.');
      if (s.roles === 'adhoc') notes.push('Without an Incident Commander, several people change production at once and <b>nobody decides</b> to roll back.');
      if (s.comms === 'none') notes.push('Silence invites "any update?" messages that interrupt the engineers, and customers assume the worst.');
      if (s.comms === 'status' && s.roles !== 'full') notes.push('Scheduled updates need an owner. Without a <b>Comms lead</b>, the Incident Commander writes them and loses focus.');
      if (s.pm === 'blame') notes.push('Blame teaches people to <b>hide information</b>. The next review will have fewer facts in it, and the real factors stay unfixed.');
      if (s.pm === 'doc') notes.push('Blameless but not tracked: the insight is good, yet the fixes <b>are forgotten in a document</b>. Put them in the issue tracker with owners and dates.');
      let verdict;
      if (s.pm === 'blame') verdict = '❌ <b>Bad for any team: blame undermines everything else.</b> People stop reporting, so you lose the information you need to improve. <b>To fix it:</b> change the review to blameless with tracked fixes.';
      else if (s.alerts === 'none' || (s.roles === 'adhoc' && s.mit === 'debug')) verdict = '❌ <b>Bad for any service customers depend on: slow and chaotic.</b> About ' + ttr + ' min per serious outage, most of it waiting and uncoordinated debugging. <b>To fix it:</b> ' + (s.alerts === 'none' ? 'add alerts on user errors' : 'name an Incident Commander and mitigate first') + '.';
      else if (s.roles === 'full' && s.comms === 'status' && s.pm === 'tracked' && s.alerts === 'slo' && s.mit === 'rollback') verdict = '✅ <b>Good: a mature practice for a customer-facing service.</b> Fast detection, one person in command, mitigate first, honest updates, and reviews whose fixes get done. The cost: four people per serious incident and a weekly follow-up.';
      else if (s.alerts === 'cause') verdict = '⚠ <b>Risky: alert noise is the weak spot.</b> Tired on-call engineers will sooner or later ignore a real SEV1 page. <b>To fix it:</b> set "How you find out" to alerts on user errors.';
      else if (s.mit === 'debug') verdict = '⚠ <b>Good structure, wrong first move.</b> Users keep failing while the team looks for the cause. <b>To fix it:</b> set the first move to "Mitigate first" and the time to restore drops sharply.';
      else verdict = '👍 <b>Good: a solid response for most teams.</b> One gap remains: ' + (s.comms !== 'status' ? 'communication. <b>To fix it:</b> choose scheduled updates and a status page' : s.roles !== 'full' ? 'the commander is also doing updates and notes. <b>To fix it:</b> add a Comms lead and a Scribe' : 'the fixes from reviews are not tracked. <b>To fix it:</b> choose blameless + tracked fixes') + '.';
      const hide = [];
      if (s.roles === 'adhoc') hide.push('ic', 'scribe');
      if (s.roles !== 'full') hide.push('scribe');
      if (s.roles !== 'full' && s.comms === 'none') hide.push('comms');
      if (s.comms !== 'status') hide.push('status');
      let flow = s.alerts === 'none' ? ['users>svc'] : ['svc>mon', 'mon>pager', 'pager>oncall'];
      flow = flow.concat(s.roles === 'adhoc' ? ['oncall>ops'] : ['oncall>ic', 'ic>ops']).concat(['ops>svc']);
      if (s.comms === 'status') flow.push('comms>status', 'status>users');
      else if (s.comms === 'internal') flow.push('comms>stake');
      if (s.roles === 'full') flow.push('scribe>pm');
      flow.push('pm>actions');
      return {
        metrics, verdict, notes, hide, flow,
        labels: {
          mon: { label: { none: 'No alerting', cause: 'Cause alerts', slo: 'SLO alerting' }[s.alerts], sub: { none: 'customers report it', cause: 'CPU · disk · pods', slo: 'burn-rate alerts' }[s.alerts] },
          ops: { label: s.roles === 'adhoc' ? 'Everyone' : 'Ops lead', sub: s.mit === 'rollback' ? 'roll back first' : 'hunting root cause' },
          comms: { label: s.roles === 'full' ? 'Comms lead' : 'IC writes updates', sub: { none: 'silent', internal: 'internal only', status: 'every 30 min' }[s.comms] },
          pm: { label: s.pm === 'blame' ? 'Blame review' : 'Postmortem', sub: s.pm === 'blame' ? 'who did it?' : 'blameless' },
          actions: { label: 'Action items', sub: s.pm === 'tracked' ? 'owned · dated' : 'in a doc, decaying' }
        },
        err: (s.pm === 'blame' ? ['pm'] : []).concat(s.alerts === 'none' ? ['mon'] : []),
        warn: (s.alerts === 'cause' ? ['pager', 'oncall'] : []).concat(s.pm === 'doc' ? ['actions'] : []).concat(s.roles === 'adhoc' ? ['ops'] : []),
        ok: (s.pm === 'tracked' ? ['actions'] : []).concat(s.mit === 'rollback' ? ['svc'] : []),
        badges: { svc: ['≈ ' + ttr + ' min', ttr > 60 ? 'err' : ttr > 30 ? 'warn' : 'ok'], oncall: [pagesWk + ' pages/wk', pagesWk > 15 ? 'err' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Incident timeline simulator',
    caption: 'You are in charge of an outage: a bad release at 14:02 makes 30% of checkout payments fail. The widget asks <b>four questions</b>, one at a time: how you find out, whom you bring in, whether you roll back or debug, and whether you send updates. Each answer adds minutes to one of four phases, and the coloured bar "Your run" grows. The two faded bars are for comparison: <b>No process</b> (100 minutes) and <b>Recommended</b> (18 minutes). Try this order: press <b>Play: no process</b> and read the log, then <b>Play: recommended</b>, then answer the questions yourself. The log says after each answer whether it was the right choice and why. When you finish, press <b>Write the postmortem</b> to turn your run into a review document. What to notice: most of the lost time is waiting and confusion, not the fix.'
  },

  realWorld: {
    intro: 'The practice grew from emergency services (the Incident Command System), was adapted by web operations teams, and is now visible in detailed public postmortems. Every claim links to its source.',
    timeline: [
      { when: '2012', who: 'John Allspaw · Etsy', title: '"Blameless PostMortems and a Just Culture"', text: 'Allspaw\'s Code as Craft post argued that engineers who can give a detailed account of their actions <b>without fear of punishment</b> give the organisation the information it needs to prevent the next failure. It popularised the term "blameless postmortem".', src: 4 },
      { when: '2014', who: 'John Allspaw', title: '"The Infinite Hows (or, the Dangers of the Five Whys)"', text: 'A critique of the Toyota-born <b>5 whys</b>: it forces a linear, single-cause story onto complex systems and tends to end at a person. Ask <b>how</b> the conditions came together instead.', src: 6 },
      { when: '2016', who: 'Google', title: 'Site Reliability Engineering, ch. 14 and 15', text: 'Ch. 14 "Managing Incidents" adapts the <b>Incident Command System</b>: Incident Commander, Operations lead, Communications lead and Planning, a recognised command post, a live incident document and <b>explicit handoffs</b>. Ch. 15 "Postmortem Culture" makes postmortems <b>blameless</b>: focus on contributing causes without indicting any individual or team.', src: 0 },
      { when: '2016', who: 'Etsy', title: 'Debriefing Facilitation Guide', text: 'A free guide for <b>facilitating</b> blameless debriefs: the facilitator\'s job is to help the group explore how the event unfolded and what people knew at the time, rather than to collect remediation items quickly.', src: 5 },
      { when: 'Jan 2017', who: 'GitLab', title: 'Database outage, postmortem published openly', text: 'While fighting replication lag, an engineer deleted data on the <b>primary</b> database, believing it was the secondary. Production data changed between <b>17:20 and 00:00 UTC</b> on 31 January was lost because several backup and replication mechanisms were not working. GitLab published a candid public postmortem.', src: 7 },
      { when: 'Jul 2019', who: 'Cloudflare', title: 'A WAF regex takes the edge down for 27 minutes', text: 'A new managed WAF rule contained a regular expression that <b>backtracked</b> enormously and exhausted CPU on machines serving HTTP worldwide. The rule had been deployed <b>globally at once</b>. The postmortem lists the contributing factors and the changes to staged rollout.', src: 8 },
      { when: '2019 →', who: 'LFI community', title: 'Learning from Incidents in Software', text: 'Nora Jones started a community and site applying <b>resilience engineering</b> and safety science to software incidents: richer incident analysis, less focus on counts and root cause.', src: 13 },
      { when: '2021 → 2022', who: 'Courtney Nash · VOID', title: 'MTTR is not a viable reliability metric', text: 'Analysing public incident reports collected in the Verica Open Incident Database, Nash found durations are <b>positively skewed</b>, so means mislead, and that duration <b>does not correlate with severity</b>. Her conclusion: MTTR does not tell you how reliable you are.', src: 9 },
      { when: 'Apr 2022', who: 'Atlassian', title: 'Up to 14-day outage for 775 customers', text: 'A maintenance script deleted <b>883 sites (775 customers)</b> in about 23 minutes because it received site IDs instead of app IDs; peer review had not cross-checked the IDs. Restores ran from 8 to 18 April. The PIR also covers what went wrong in <b>communication</b> with affected customers.', src: 10 },
      { when: 'Jul 2024', who: 'CrowdStrike', title: 'Channel File 291', text: 'A content update expected <b>21 input fields</b> while the sensor supplied <b>20</b>; a validator logic error let it through and Windows hosts crashed. Microsoft estimated <b>8.5 million</b> devices were affected (less than 1% of Windows machines). Fixes include more validation and customer control over staged content rollout.', src: 11 }
    ],
    lessons: [
      'Big outages are almost never one cause: each review above lists <b>several contributing factors</b> (validation gaps, global rollout, untested backups).',
      '<b>Staged rollout and fast rollback</b> are the most common action items: the cheapest way to make the next failure small.',
      'Public, candid postmortems (GitLab, Cloudflare) <b>build trust</b>; slow or vague communication (a theme of Atlassian\'s own review) erodes it.',
      'Measure <b>learning and follow-through</b>, not just MTTR: durations are noisy and skewed.'
    ],
    sources: [
      { title: 'Managing Incidents (Site Reliability Engineering, ch. 14)', url: 'https://sre.google/sre-book/incident-response/', pub: 'Google, O\'Reilly 2016' },
      { title: 'Postmortem Culture: Learning from Failure (ch. 15)', url: 'https://sre.google/sre-book/postmortem-culture/', pub: 'Google, O\'Reilly 2016' },
      { title: 'Incident Response (SRE Workbook, ch. 9)', url: 'https://sre.google/workbook/incident-response/', pub: 'Google, 2018' },
      { title: 'Different Roles (PagerDuty Incident Response docs)', url: 'https://response.pagerduty.com/before/different_roles/', pub: 'PagerDuty' },
      { title: 'Blameless PostMortems and a Just Culture', url: 'https://www.etsy.com/codeascraft/blameless-postmortems', pub: 'John Allspaw, Etsy Code as Craft, 2012' },
      { title: 'Debriefing Facilitation Guide for Blameless Postmortems', url: 'https://www.etsy.com/codeascraft/debriefing-facilitation-guide', pub: 'Etsy Code as Craft, 2016' },
      { title: 'The Infinite Hows (or, the Dangers of the Five Whys)', url: 'https://www.kitchensoap.com/2014/11/14/the-infinite-hows-or-the-dangers-of-the-five-whys/', pub: 'John Allspaw, Kitchen Soap, 2014' },
      { title: 'Postmortem of database outage of January 31', url: 'https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/', pub: 'GitLab, Feb 2017' },
      { title: 'Details of the Cloudflare outage on July 2, 2019', url: 'https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019', pub: 'Cloudflare blog, Jul 2019' },
      { title: 'Tales from the VOID: The Scary Truth about Incident Metrics', url: 'https://www.usenix.org/conference/srecon22americas/presentation/nash', pub: 'Courtney Nash, SREcon22 Americas' },
      { title: 'Post-Incident Review on the Atlassian April 2022 outage', url: 'https://www.atlassian.com/blog/how-we-build/post-incident-review-april-2022-outage', pub: 'Atlassian, 2022' },
      { title: 'Channel File 291 Incident: Root Cause Analysis is Available', url: 'https://www.crowdstrike.com/en-us/blog/channel-file-291-rca-available/', pub: 'CrowdStrike, Aug 2024' },
      { title: 'Microsoft says 8.5M Windows devices were affected by CrowdStrike outage', url: 'https://techcrunch.com/2024/07/20/microsoft-says-8-5m-windows-devices-were-affected-by-crowdstrike-outage/', pub: 'TechCrunch, Jul 2024' },
      { title: 'Learning from Incidents in Software', url: 'https://www.learningfromincidents.io/', pub: 'LFI community' },
      { title: 'Incident metrics and the VOID', url: 'https://www.infoq.com/articles/incident-metrics-void', pub: 'InfoQ' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['First move', '<b>Mitigate first</b>: roll back, fail over to a backup, turn the feature off', '<b>Diagnose first</b>: understand the cause, then release a corrected version', 'Mitigate whenever a safe way exists. Diagnose first only if the mitigation could destroy evidence or data (for example a GitLab-style data loss)'],
      ['Roles', '<b>One person does it all</b>: fast to start', '<b>Incident Commander (IC) + Ops + Comms + Scribe</b>: work in parallel, each person focused', 'Small SEV3 incidents: one person. Anything customers see or several teams are needed for: split the roles (one person may hold two on a small team)'],
      ['Declaring', '<b>Declare early, lower the severity later</b>', '<b>Declare only when sure</b>', 'Early: a false alarm costs minutes; a SEV1 declared late costs trust and error budget'],
      ['Communication', '<b>Fixed interval</b>, even "no news"', '<b>Update when there is news</b>', 'Fixed interval for SEV1 and SEV2: people know when the next update comes, which stops interruptions and rumour'],
      ['Analysis', '<b>Single root cause / "5 whys"</b> (ask "why?" five times in a row): simple, quick', '<b>Contributing factors</b>: fuller picture, slower', 'Contributing factors for anything important; the 5 whys tend to stop at a person'],
      ['Metric', '<b>Mean time to restore (MTTR) / incident counts</b>: easy to compute and compare', '<b>Time per phase, effect on the service level objective (SLO), share of action items done</b>', 'Use durations to study each incident, not as targets. Report the SLO effect to management']
    ]
  },
  failures: [
    { f: 'No one in command', detect: 'Several people change production. Messages contradict each other. Nobody records the decisions.', fix: 'Anyone may declare an incident. The person who declares is Incident Commander (IC) until they hand over. One Ops lead applies changes.' },
    { f: 'Stuck on finding the root cause', detect: 'A long diagnosis phase while a recent release lines up with the start of the failure', fix: 'Make "what changed? roll it back" the first question. Practise rollbacks so people trust them.' },
    { f: 'Silent incident', detect: 'Executives and support send direct messages to engineers. Customers learn about it from social media.', fix: 'A Comms lead, an update template, a fixed update interval, and a status page for incidents customers can see.' },
    { f: 'Alert fatigue', detect: 'Many pages per shift, and few of them need action. Pages are acknowledged and nothing is done.', fix: 'Page on the burn rate of the service level objective (SLO). Send cause alerts to tickets. Delete alerts that led to no action in 30 days.' },
    { f: 'Blame and "human error"', detect: 'Postmortems name people. Timelines have few facts. Fewer near misses are reported.', fix: 'Use a blameless template and trained facilitators. Ask how it made sense at the time. Never link reviews to performance reviews.' },
    { f: 'Action items that die', detect: 'An incident repeats while an action item from an earlier postmortem is still open', fix: 'Put items in the tracker with an owner, a priority and a due date. Review them weekly. Escalate overdue top-priority (P0) items.' },
    { f: 'Gaming mean time to restore (MTTR)', detect: 'Incidents declared late, closed early, or re-labelled as bugs', fix: 'Stop using MTTR as a target. Review the phases and the SLO effect of each incident instead.' }
  ],

  interview: [
    { q: 'Walk me through the lifecycle of an incident.', a: '<ol><li><b>Detect</b>: a symptom alert (or a user) signals impact.</li><li><b>Triage</b>: the on-call engineer acknowledges the page, assesses impact and sets a <b>severity</b>.</li><li><b>Mobilise</b>: declare, appoint an Incident Commander (IC), page the needed people, open the call and channel.</li><li><b>Mitigate</b>: stop user impact (roll back, fail over, flag off, shed load).</li><li><b>Resolve</b>: fix properly, confirm metrics are normal, close.</li><li><b>Learn</b>: blameless postmortem, tracked action items, share widely.</li></ol>', lvl: 'core' },
    { q: 'What does an Incident Commander do, and why should they not fix things themselves?', a: '<p>Google site reliability engineering (SRE) adapts the <b>Incident Command System</b> (from firefighting): the Incident Commander (IC) holds the big picture, assigns roles (Ops lead, Comms lead, Scribe/Planning), makes decisions and holds every role not yet delegated. PagerDuty\'s docs say the IC\'s job is to <b>coordinate, not make technical changes</b>.</p><p>If the IC starts debugging, nobody is watching the whole: conflicting changes, forgotten comms, missed decisions like "roll back now".</p>', fu: 'How do you hand off command? (Explicitly, out loud, acknowledged: "You are now IC.")', lvl: 'core' },
    { q: 'Why mitigate before finding the root cause?', a: '<p>Users feel the outage, not your understanding of it. If a recent change correlates with the start, <b>rolling it back</b> usually ends impact in minutes, while diagnosis can take an hour. You keep logs, metrics and the bad build to investigate afterwards.</p><p>Exception: when the "mitigation" could destroy data or evidence (for example restoring a backup over a database), slow down and think first.</p>', lvl: 'core' },
    { q: 'How do you define severity levels?', a: '<p>By <b>user and business impact</b>, not by technical cause: SEV1 = core function down for many users, data loss or security breach; SEV2 = significant degradation or a key customer; SEV3 = minor with a workaround. Each level fixes <b>who is paged, whether an Incident Commander (IC) is required, update cadence, status page and postmortem</b>. Declare high and downgrade; arguing about severity mid-incident wastes time.</p>', lvl: 'core' },
    { q: 'What are MTTD, MTTA and MTTR, and what is wrong with MTTR?', a: '<p>Mean time to <b>detect</b> (start → alert), to <b>acknowledge</b> (alert → human) and to <b>restore/resolve</b> (start → impact gone).</p><p>Courtney Nash\'s VOID analysis found incident durations are <b>positively skewed</b>, so a mean is dominated by a few long incidents, and duration <b>did not correlate with severity</b>. As a target it gets gamed (declare late, close early). Use phase timings per incident to find where time goes; report the <b>impact on the service level objective (SLO) and its error budget</b>, and action follow-through, upward.</p>', lvl: 'deep' },
    { q: 'What makes a postmortem blameless, and is it "no accountability"?', a: '<p>Google site reliability engineering (SRE) book, ch. 15: it focuses on <b>contributing causes without indicting any individual or team</b>. Allspaw (Etsy, 2012): people who can describe what they did and why <b>without fear of punishment</b> give you the information needed to fix the system.</p><p>It is not "no accountability": accountability moves to <b>owning the follow-up</b> (action items) and telling the full story. If a well-meaning person could make the mistake, the system allowed it.</p>', lvl: 'core' },
    { q: 'Why do many practitioners avoid the 5 whys and "single root cause"?', a: '<p>Allspaw\'s "The Infinite Hows" (2014): the 5 whys forces a <b>linear chain</b> onto a complex system, and the chain tends to end at a person ("why did he run the script?"). Real outages have <b>several contributing factors</b>: Cloudflare 2019 combined a backtracking regex with a global, all-at-once rule deploy; GitLab 2017 combined a mistaken command with backups that did not work.</p><p>Ask <b>how</b> it made sense at the time and which conditions lined up; fix several of them.</p>', lvl: 'deep' },
    { q: 'Design the on-call and alerting setup for a new 30-person product group.', a: '<ul><li><b>Service level objectives (SLOs)</b> on the main user journeys; page on <b>multi-window burn rate</b>, ticket on slow burns.</li><li>Rota per service area, primary + secondary, 1 week shifts, at least 6–8 people per rota (rule of thumb) so each is on-call rarely.</li><li>Escalation: primary → secondary after 5 min → Incident Commander (IC) rota.</li><li>A trained <b>IC rota</b>, runbooks for top alerts, one-click rollback.</li><li>Track pages/shift and actionable rate; review in a weekly on-call handover.</li></ul>', lvl: 'deep' },
    { q: 'How do you make sure postmortem action items actually get done?', a: '<p>Put them in the <b>normal tracker</b>, not the doc, each with one owner team, priority and due date. Review overdue top-priority (P0 and P1) items weekly with engineering leadership. Link repeat incidents to earlier open items and make that visible. Use the error budget policy: if the budget is spent, reliability items jump the queue. Keep the list short: three items done beat fifteen ignored.</p>', lvl: 'core' },
    { q: 'Tell me about a time you led an incident response.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><p><b>Situation:</b> A config push made our payments API return server errors (HTTP 500) for ~25% of requests on a Friday evening; four people were debugging in one channel.</p><p><b>Task:</b> As the senior on-call engineer, restore service and get the response under control.</p><p><b>Action:</b> Declared a SEV1 (the highest severity) and took the Incident Commander (IC) role; named one Ops lead and asked everyone else to stop changing production; asked a product manager (PM) to take comms with 30-minute status-page updates; we correlated the start with the config push and rolled it back.</p><p><b>Result:</b> Impact ended 11 minutes after I took command (47 minutes total). The postmortem produced three tracked items, including config validation in continuous integration (CI), all done within a month.</p>', lvl: 'deep' },
    { q: 'Tell me about introducing blameless postmortems where people were blamed before.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><p><b>Situation:</b> Postmortems were written by managers and named the engineer at fault; near-miss reports had almost stopped.</p><p><b>Task:</b> As principal engineer, make reviews useful again without a mandate over managers.</p><p><b>Action:</b> Got the vice president (VP) to state publicly that postmortems never feed performance reviews; introduced a template with contributing factors and "what went well"; trained 6 facilitators with Etsy\'s guide; facilitated the first five myself.</p><p><b>Result:</b> In two quarters, voluntary near-miss reports went from 1 to 9 per month and repeat incidents in the top services fell by about half.</p>', lvl: 'deep' },
    { q: 'A stakeholder demands an ETA and the root cause during a SEV1. What do you do?', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><p><b>Situation:</b> During a 2-hour search outage our chief revenue officer (CRO) messaged three engineers directly for an estimated time of the fix (ETA) every 10 minutes.</p><p><b>Task:</b> As Incident Commander (IC), protect the responders while keeping leadership genuinely informed.</p><p><b>Action:</b> Assigned a Comms lead, created an exec channel, committed to updates every 20 minutes with "what we know, what we are doing, next update at"; never gave a guessed ETA, only the mitigation we were trying and when we would know if it worked.</p><p><b>Result:</b> Direct messages to engineers stopped; the CRO later asked us to use the same format for every SEV1, and it became policy.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Blameless postmortem template (Markdown, created by a script)', lang: 'bash',
      code: `#!/usr/bin/env bash
# usage: ./new-postmortem.sh 2026-11-03 "Checkout 500s after config push" SEV1
set -euo pipefail
date="$1"; title="$2"; sev="$3"
file="postmortems/\${date}-$(echo "$title" | tr 'A-Z ' 'a-z-' | tr -cd 'a-z0-9-').md"
mkdir -p postmortems
cat > "$file" <<EOF
# \${title}  (\${sev}, \${date})
Status: draft · Facilitator: · Authors: · Review meeting:

## Summary
Two or three sentences a non-engineer understands.

## Impact
Users / requests affected · duration · error budget consumed · data loss?

## Timeline (UTC, from the scribe log)
| Time | Event (detect / ack / decision / action / update) |
|------|---------------------------------------------------|

## Contributing factors
- How did it make sense, at the time, to do what was done?
- Which conditions lined up? (no single root cause)

## What went well · Where we got lucky

## Action items
| Item | Type (prevent/detect/mitigate) | Owner team | Priority | Due | Ticket |
|------|-------------------------------|------------|----------|-----|--------|
EOF
echo "created $file"`,
      note: 'The template has no "who caused it" field on purpose. Fill the timeline from the Scribe\'s log or the chat export before the review meeting.'
    },
    {
      title: 'Alertmanager: severity-based routing to PagerDuty', lang: 'yaml',
      code: `route:
  receiver: ticket-queue             # default: low urgency, no page
  group_by: [alertname, service]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: [ 'severity="page"' ]   # SLO fast-burn alerts only
      receiver: pagerduty-high
      group_wait: 10s
      repeat_interval: 1h
    - matchers: [ 'severity="ticket"' ] # slow burn, causes (disk, CPU)
      receiver: ticket-queue

receivers:
  - name: pagerduty-high
    pagerduty_configs:
      - routing_key_file: /etc/alertmanager/pd-checkout.key
        severity: critical   # PagerDuty escalation policy does
                             # primary -> secondary (5m) -> IC rota (10m)
        description: '{{ .CommonAnnotations.summary }}'
  - name: ticket-queue
    webhook_configs:
      - url: http://ticket-bridge.internal/alerts

inhibit_rules:   # a page suppresses the related cause alerts
  - source_matchers: [ 'severity="page"' ]
    target_matchers: [ 'severity="ticket"' ]
    equal: [service]`,
      note: 'Escalation timing lives in the PagerDuty escalation policy, not in Alertmanager. <code>routing_key_file</code> needs Alertmanager 0.25+; older versions use <code>routing_key</code>.'
    },
    {
      title: 'Python: phase timings (MTTD, MTTA, time to mitigate) with medians', lang: 'python',
      code: `import csv
from datetime import datetime
from statistics import mean, median, quantiles

PHASES = [("detect", "started_at", "detected_at"),
          ("ack", "detected_at", "acked_at"),
          ("mitigate", "acked_at", "mitigated_at"),
          ("restore", "started_at", "mitigated_at")]

def minutes(a: str, b: str) -> float:
    return (datetime.fromisoformat(b) - datetime.fromisoformat(a)).total_seconds() / 60

def report(path: str, sev: str = "1") -> None:
    with open(path, newline="") as f:
        rows = [r for r in csv.DictReader(f) if r["sev"] == sev]
    print(f"SEV{sev}: {len(rows)} incidents")
    for name, start, end in PHASES:
        xs = [minutes(r[start], r[end]) for r in rows if r[start] and r[end]]
        if len(xs) < 2:
            continue
        p90 = quantiles(xs, n=10)[-1]
        print(f"  {name:9} mean {mean(xs):6.1f}  median {median(xs):6.1f}"
              f"  p90 {p90:6.1f} min")

if __name__ == "__main__":
    report("incidents.csv")   # columns: id,sev,started_at,detected_at,...`,
      note: 'Show the median and p90 next to the mean: with skewed durations the mean alone hides what a typical incident looks like. Use the phases to decide where to invest (alerts, paging, rollback), not as a team target.'
    },
    {
      title: 'Spring Boot: Alertmanager webhook that writes the incident timeline', lang: 'java',
      code: `// alertmanager.yml receiver: webhook_configs: [{ url: http://incident-bot/alertmanager }]
// Builds the incident timeline from alert state changes, so MTTD and
// time-to-mitigate come from real timestamps, not from memory at the postmortem.
@RestController
class AlertTimelineController {
  record Alert(String status, Map<String, String> labels, Map<String, String> annotations,
               Instant startsAt, Instant endsAt, String fingerprint) {}
  record Notification(String status, String groupKey, List<Alert> alerts) {}

  private final JdbcClient db;
  AlertTimelineController(JdbcClient db) { this.db = db; }

  @PostMapping("/alertmanager")
  ResponseEntity<Void> receive(@RequestBody Notification n) {
    for (Alert a : n.alerts()) {
      boolean firing = "firing".equals(a.status());
      db.sql("""
          INSERT INTO incident_event (fingerprint, kind, severity, summary, at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT (fingerprint, kind, at) DO NOTHING
          """)                                      // repeat notifications are no-ops
        .params(a.fingerprint(), firing ? "alert_fired" : "alert_resolved",
                a.labels().get("severity"), a.annotations().get("summary"),
                Timestamp.from(firing ? a.startsAt() : a.endsAt()))
        .update();
    }
    return ResponseEntity.noContent().build();        // answer fast: Alertmanager retries on 5xx
  }
}`,
      note: 'Alertmanager re-sends a firing alert every <code>repeat_interval</code>, so the insert must be idempotent. Ack and mitigation events from the pager and the incident channel go into the same table for the phase timings.'
    }
  ],

  related: ['slo-error-budgets', 'observability-pillars', 'chaos-engineering', 'disaster-recovery', 'stakeholder-communication', 'conflict-resolution']
});
