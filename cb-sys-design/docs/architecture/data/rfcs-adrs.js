SD.register({
  slug: 'rfcs-adrs',
  domain: 9,
  title: 'Leading Without Authority: RFCs & ADRs',
  examples: 'Nygard ADRs, Uber/Google RFCs',
  tagline: 'Get a technical decision <b>made</b>, <b>written down</b> and <b>adopted</b> by people who do not report to you: a written proposal (RFC) to decide, a short record (ADR) to remember, and a "paved road" that makes the decision the easy path.',
  tldr: {
    problem: 'Big technical decisions get made in hallways, in chat threads, or by whoever argues longest. Six months later nobody remembers why, the decision is argued again, and half the teams never followed it anyway.',
    idea: 'Separate three jobs. An <b>RFC</b> (request for comments, also called a <b>design doc</b>) is a written proposal: it collects input and puts the trade-offs in the open, with one named person who decides (the <b>decider</b>) and a deadline. An <b>ADR</b> (Architecture Decision Record) records the outcome in a few hundred words, stored next to the code. An <b>adoption plan</b> makes the decision real: a <b>paved road</b> (a ready-made, supported way to do the new thing), tools that do the migration work, and a date after which the old way is switched off.',
    insight: 'Influence without authority is mostly <b>preparation</b>. Talk in private to the people who can block you before the review (this is called <b>pre-wiring</b>). Bring evidence instead of opinion. Answer objections in writing. Then ask the people who still disagree to <b>"disagree and commit"</b>: say so, and support the decision anyway. The review meeting should confirm a decision, not be the place where objections are first heard.',
    numbers: [
      { v: '2011', l: 'Michael Nygard\'s "Documenting Architecture Decisions": an ADR has five parts (title, status, context, decision, consequences)' },
      { v: '10 days', l: 'Rust RFC final comment period (the last chance to object), so it spans at least 5 business days (Rust RFC book)' },
      { v: '10–20 pages', l: 'Typical length of a larger Google design doc (Malte Ubl, "Design Docs at Google")' }
    ]
  },

  intro: {
    what: 'In a company with many teams, some technical decisions affect more than one team: which database everyone uses, how services talk to each other, which tool runs background work. Senior engineers (often with the title <b>staff</b> or <b>principal</b> engineer) are expected to drive such decisions. But they are not the manager of the other teams. They have <b>no authority</b>: they cannot order anyone to agree or to change their code. They can only persuade.<br><br>The people whose agreement or work you need are called <b>stakeholders</b>. Typical ones are the security team, the finance team, the team that keeps production running, and the product managers who plan features. Each cares about something different.<br><br>The first tool is the <b>RFC</b>, short for "request for comments". Many companies call it a <b>design doc</b>. It is a written proposal sent to other engineers <b>before</b> anything is built. It states the problem, the options (including "do nothing"), the option you recommend, and the costs. It names one <b>decider</b>, the person who makes the final call if reviewers disagree, and a <b>deadline</b> for comments.<br><br>The second tool is the <b>ADR</b>, short for Architecture Decision Record. It is a short note, one or two pages, that records <b>one decision that was made</b>: what the situation was, what was decided, and what it costs. It is stored in the code repository and is never rewritten. If the decision changes later, a new ADR replaces it and the old one is marked <b>superseded</b>.<br><br>The third part is <b>adoption</b>: getting teams to really follow the decision. A decision that nobody follows changes nothing. The usual way is a <b>paved road</b>: a ready-made template and tools that make the new way easier than the old way, plus a published date when the old way ends.<br><br>Why it matters: without a written proposal, objections arrive late and in public. Without a record, the same argument returns every few months. Without an adoption plan, the decision stays on paper.',
    analogy: {
      icon: '🏛️',
      title: 'A town planning application',
      text: 'To build something that affects the neighbours, you file a planning application (the RFC). Neighbours get a fixed period to object, and a named official decides (the decider and deadline). The decision is filed in the public register with its reasons (the ADR), so nobody re-argues it next year. A smart applicant talks to the neighbours <b>before</b> filing. The analogy breaks in one place: inside a company the "official" is often a peer, and the decision only matters if teams then choose to adopt it.'
    },
    problem: 'A company has 30 teams and <b>three home-grown job queues</b>. A job queue is a system that holds background tasks, such as sending emails, until a worker program runs them. Three different queues mean three sets of bugs and three things to learn.<br><br>A staff engineer wants every team to move to <b>one standard queue</b>. She posts the idea in a big chat channel. The security team asks how passwords and keys will be handled. Finance asks what it will cost. The operations team asks who will be woken up when it breaks. Nobody is named to decide and there is no deadline. The thread dies after <b>200 messages with no decision</b>.<br><br>A year later, two more teams have built their own queues. The company now has <b>five</b>. The idea was good; the way it was proposed failed. So the question is: <b>how do you get a cross-team technical decision made, written down and really adopted when nobody has to listen to you?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Decide it in the hallway',
        text: 'The author and two friends agree in a meeting, and the author announces the decision in chat. It feels fast: no documents, no process, no waiting for reviewers. <b>This works until</b> the decision touches a team that was not in the room.',
        scene: {
          nodes: [
            { id: 'au', label: 'Author', sub: 'staff engineer', kind: 'person', at: [70, 0] },
            { id: 'hall', label: 'Hallway chat', sub: '2 friends agree', kind: 'policy', at: [210, 0] },
            { id: 'tm', label: 'Other teams', sub: 'hear about it', kind: 'team', at: [350, 0] }
          ],
          edges: [{ from: 'au', to: 'hall' }, { from: 'hall', to: 'tm' }],
          flow: ['au>hall', 'hall>tm']
        }
      },
      {
        stage: 'breaks',
        title: 'Surprise objections and no record',
        text: 'The security team and the operations team first hear about it after the fact and <b>object in public</b>. A public objection is hard to take back, so both sides dig in. There is no document in which to answer them, no decider and no deadline, so the thread stalls. <b>This is the problem:</b> nothing was decided, nothing was recorded, and two more queues get built.',
        scene: {
          nodes: [
            { id: 'au', label: 'Author', sub: 'defending', kind: 'person', at: [70, 0] },
            { id: 'hall', label: 'Hallway chat', sub: 'no record', kind: 'policy', at: [210, 0] },
            { id: 'tm', label: 'Other teams', sub: 'ignore it', kind: 'team', at: [350, 0] },
            { id: 'sec', label: 'Security', sub: 'objects', kind: 'person', at: [70, 110] },
            { id: 'ops', label: 'Operations', sub: 'objects', kind: 'person', at: [210, 110] }
          ],
          edges: [{ from: 'au', to: 'hall' }, { from: 'hall', to: 'tm' }, { from: 'sec', to: 'hall' }, { from: 'ops', to: 'hall' }],
          flow: [['sec>hall', 'ops>hall'], 'hall>tm'],
          err: ['sec', 'ops'], warn: ['tm'],
          badges: { hall: ['stalled', 'err'], tm: ['2 new queues', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Pre-wire, write, decide, record, pave',
        text: 'The author talks to Security and Operations <b>one to one first</b> (pre-wiring), writes an RFC with the options and a measurement, and names a decider and a deadline. The outcome is saved as an <b>ADR</b>. A paved road with migration tools makes the new queue the easy choice. <b>This is the fix because</b> objections are answered before they become public, one person decides on a known date, and the reason is on record. <b>Choose otherwise</b> for a cheap choice inside one team that is easy to undo: just do it.',
        scene: {
          nodes: [
            { id: 'au', label: 'Author', sub: 'pre-wires', kind: 'person', at: [70, 0] },
            { id: 'hall', label: 'RFC + deadline', sub: 'named decider', kind: 'policy', at: [210, 0] },
            { id: 'tm', label: 'Other teams', sub: 'migrate', kind: 'team', at: [350, 220] },
            { id: 'sec', label: 'Security', sub: 'concern met', kind: 'person', at: [70, 110] },
            { id: 'ops', label: 'Operations', sub: 'concern met', kind: 'person', at: [210, 110] },
            { id: 'adr', label: 'ADR-0042', sub: 'accepted', kind: 'store', at: [350, 110] },
            { id: 'pv', label: 'Paved road', sub: 'template + tool', kind: 'service', at: [210, 220] }
          ],
          edges: [{ from: 'au', to: 'sec', dashed: true }, { from: 'au', to: 'hall' }, { from: 'hall', to: 'ops' }, { from: 'hall', to: 'adr' }, { from: 'adr', to: 'pv' }, { from: 'pv', to: 'tm' }],
          flow: ['au>sec', 'au>hall', 'hall>ops', 'hall>adr', 'adr>pv', 'pv>tm'],
          ok: ['sec', 'ops', 'adr', 'tm'],
          badges: { adr: ['accepted', 'ok'], tm: ['80% adopted', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (design docs)', 'Uber (RFCs)', 'Oxide Computer (RFDs)', 'Rust language (RFCs)', 'HashiCorp: product requirements document (PRD), then RFC', 'UK Government Digital Service (ADRs)', 'Many teams via adr-tools and MADR (Markdown Architectural Decision Records)'],
    whenToUse: [
      'The decision affects <b>more than one team</b>, or is expensive to undo (a "one-way door": once you walk through, you cannot easily come back)',
      'You need people <b>outside your reporting line</b> to agree, review or change their code',
      'The same question has been <b>argued before</b> and will be argued again unless the answer is written down'
    ],
    whenNot: [
      'A cheap choice inside one team that is easy to undo: just do it, and write a one-paragraph ADR if it changes the structure of the system',
      'An emergency: decide, act, and write the record afterwards (see the incident process, not an RFC)',
      'A deep values conflict between senior people: a document will not fix it; see <a href="conflict-resolution.html">Conflict Resolution</a>'
    ],
    glossary: [
      { term: 'RFC / design doc', def: 'RFC is short for "request for comments". A written proposal that describes a problem, the options and a recommendation, sent out for comments before a decision.' },
      { term: 'ADR', def: 'Architecture Decision Record: a short, numbered note of one decision, its context and its consequences. It is immutable: never rewritten after it is accepted.' },
      { term: 'Stakeholder', def: 'Anyone whose agreement or work the decision needs: for example security, finance, operations or product.' },
      { term: 'Staff / principal engineer', def: 'Senior engineer titles. These people lead technical work across teams but do not manage those teams.' },
      { term: 'Decider', def: 'The one named person (or small group) who makes the call when reviewers disagree.' },
      { term: 'Consultation, not consensus', def: 'Everyone is asked and heard (consultation), but the decision does not need everyone to agree (consensus).' },
      { term: 'Pre-wiring', def: 'Meeting key stakeholders one to one before the formal review, so their concerns are in the document and are not raised as a surprise.' },
      { term: 'Disagree and commit', def: 'Saying you disagree before a decision, then fully supporting it once it is made.' },
      { term: 'Superseded', def: 'ADR status meaning a later ADR replaced this one. The old record is kept, not edited.' },
      { term: 'Paved road', def: 'The supported, well-tooled default way of doing something, which teams choose because it is the easiest.' },
      { term: 'Mandate', def: 'An order from management that teams must do something, usually by a date.' },
      { term: 'Codemod', def: 'A script that rewrites source code automatically, for example replacing every call to the old queue with a call to the new one.' },
      { term: 'Deprecation date', def: 'The published date after which the old way is no longer supported or is switched off.' },
      { term: 'Champion', def: 'A person inside a department who knows the new way well and helps nearby teams move to it.' },
      { term: 'Spike / benchmark', def: 'A spike is a short prototype with a fixed time limit, built to answer one question with evidence. A benchmark is a measurement of speed or cost.' },
      { term: 'One-way door / two-way door', def: 'A one-way door is a decision that is very expensive to undo. A two-way door is easy to undo, so it can be made quickly.' },
      { term: 'Blast radius', def: 'How many teams or systems a decision (or a mistake) affects.' },
      { term: 'p99', def: 'The 99th percentile: the time within which 99% of requests finish. It describes the slowest 1%.' },
      { term: 'SRE', def: 'Site reliability engineering (or engineer): the people who keep production running and answer alerts.' },
      { term: 'PRD', def: 'Product requirements document: a document that defines the problem to solve, written before the RFC that proposes a solution.' },
      { term: 'MADR', def: 'Markdown Architectural Decision Records: a popular ADR template that adds the options considered and their pros and cons.' },
      { term: 'CI', def: 'Continuous integration: the automated system that builds and checks the code on every change.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Write it down</b>: any decision that crosses teams, is costly or is hard to undo gets an RFC before it and an ADR after it',
      'Every RFC names a <b>decider</b>, the <b>reviewers</b> and a <b>comment deadline</b>. Everyone is consulted; not everyone has to agree',
      'Show the <b>options considered</b> (including "do nothing") with their trade-offs, and keep the rejected ideas with the reason',
      'Bring <b>evidence</b>: a benchmark, a short prototype (a spike) or a cost model for the claim that matters most',
      '<b>Pre-wire</b> the people who can block the decision or must implement it, before the formal review',
      'Records are <b>immutable</b> (never rewritten): change a decision with a new ADR that supersedes the old one'
    ],
    nonFunctional: [
      '<b>Time to decision</b> for a typical RFC ≤ 2–3 weeks (rule of thumb; Rust uses a 10-day final comment period)',
      'ADR length: <b>one to two pages</b> (Nygard); readable in 5 minutes',
      '<b>100%</b> of accepted cross-team decisions have an ADR linked from the code repository',
      '<b>Reopen rate</b>: a decision is argued again only when there is new information, and the result is a new ADR that supersedes the old one',
      '<b>Adoption</b>: ≥ 80% of target teams migrated by the published deprecation date',
      'Every RFC ends in a clear state: accepted, rejected, withdrawn or postponed; <b>none open &gt; 60 days</b> (rule of thumb)'
    ],
    outOfScope: [
      '<b>RFC as bureaucracy</b>: a mandatory 15-page template for every small change',
      '<b>Decisions without records</b>: made in meetings or chat, then forgotten and argued again',
      '<b>Analysis paralysis</b>: endless rounds of comments with no deadline and no decider',
      '<b>Reopening settled decisions</b> without new information',
      '<b>Decide and walk away</b>: an accepted RFC with no adoption plan, tooling or owner'
    ]
  },

  calculator: {
    intro: 'This models the two slow parts of a cross-team decision. The <b>first three inputs</b> describe the review: how many stakeholders must agree, how long one round of review takes, and how many rounds you need. They give the <b>time to decision</b>. The <b>last three inputs</b> describe adoption: how many teams must move, how much work that is for each, and what share of the teams that have not started begin each month. They give the <b>time until 80% of teams have moved</b>. What to look for: adoption usually takes far longer than the decision. Try this: raise the monthly share from 20% to 40% (what a paved road with good tooling does) and watch the months to 80% fall by more than half.',
    inputs: [
      { id: 'stk', label: 'Stakeholders who must agree', help: 'People or teams whose sign-off you need. More people means more private conversations first and more possible disagreements.', min: 1, max: 20, value: 6 },
      { id: 'rev', label: 'Length of one review round', help: 'Working days reviewers get to read and comment each time the proposal is sent out. Shorter is faster but gives people less time.', min: 1, max: 20, value: 5, unit: 'days' },
      { id: 'rnd', label: 'Number of review rounds', help: 'How many times the proposal goes out for comments. Fewer is better. Each surprise objection tends to add a round.', min: 1, max: 6, value: 2 },
      { id: 'teams', label: 'Teams that must migrate', help: 'How many teams have to change their code to follow the decision.', min: 1, max: 200, value: 30, log: true },
      { id: 'wk', label: 'Migration work per team', help: 'Weeks of work for one team to move. Lower is better. Migration tools reduce it.', min: 0.5, max: 12, step: 0.5, value: 2, unit: 'weeks' },
      { id: 'rate', label: 'Share of not-yet-started teams that start each month', help: 'Of the teams that have not begun, the percentage that begin in a given month. Higher is better. A mandate or an easy path raises it.', min: 5, max: 80, value: 20, unit: '%' }
    ],
    outputs: [
      { label: 'Time to decision (private talks + review rounds)', help: 'Working days from the first conversation to a decision. Lower is better.', unit: 'days', f: (v) => Math.round(Math.ceil(v.stk / 3) * 2 + v.rnd * v.rev) },
      { label: 'Pairs of stakeholders who may disagree: n(n−1)/2', help: 'With n people there are n(n−1)/2 pairs. It grows fast, which is why you need one decider and not full agreement.', f: (v) => v.stk * (v.stk - 1) / 2 },
      { label: 'Months until 80% of teams have started', help: 'How long until four teams in five have begun migrating. Lower is better.', f: (v) => Math.round(Math.log(0.2) / Math.log(1 - v.rate / 100) * 10) / 10 },
      { label: 'Months until 80% have finished migrating', help: 'The line above plus the migration work per team. Lower is better.', f: (v) => Math.round((Math.log(0.2) / Math.log(1 - v.rate / 100) + v.wk / 4.33) * 10) / 10 },
      { label: 'Total migration work', help: 'Teams × weeks per team. This is the real cost of the decision. Lower is better.', unit: 'team-weeks', f: (v) => Math.round(v.teams * v.wk * 10) / 10 },
      { label: 'Work wasted while undecided (estimate)', help: 'Work teams do during the wait that they will have to redo after the decision. Lower is better; a faster decision reduces it.', unit: 'team-weeks', f: (v) => Math.round(v.teams * 0.05 * (Math.ceil(v.stk / 3) * 2 + v.rnd * v.rev) / 5 * 10) / 10 }
    ],
    note: '<b>How the numbers are worked out.</b> Time to decision is the private talks plus the review rounds. The private talks (pre-wiring) are assumed to take about <em>2 working days per 3 stakeholders</em> (an <em>estimate</em>). Adoption assumes the same share <i>r</i> of the teams that have not started begins each month. After <i>m</i> months the share that has started is 1 − (1 − r)<sup>m</sup>, so reaching 80% takes ln(0.2) ÷ ln(1 − r) months, plus the work per team (4.33 weeks to a month). The wasted work assumes each team spends about <em>5% of a week, per week of delay</em> building things it will later redo (a <em>rule of thumb</em>; measure it from your own rework). <b>What to notice:</b> a mandate raises <i>r</i>. A paved road with migration tooling raises <i>r</i> <b>and</b> cuts the weeks per team, so it helps twice. And with the default values, deciding takes 14 days while 80% adoption takes more than 7 months: plan the adoption, not only the decision.'
  },

  api: [
    { m: 'RFC', p: 'RFC / design doc', d: 'Problem, context, <b>goals and non-goals</b> (what the proposal will and will not try to do), options considered (including "do nothing"), recommendation, trade-offs, rollout and migration plan, risks, <b>open questions</b>. Header: author, <b>decider</b>, reviewers, status, comment deadline.' },
    { m: 'ADR', p: 'docs/adr/NNNN-title.md', d: 'NNNN (the number of the record, for example 0042) keeps the files in order. Nygard\'s five parts: <b>title, status, context, decision, consequences</b>. The MADR template adds the reasons that drove the decision, the options considered and their pros and cons. One decision per file, numbered, never rewritten.' },
    { m: 'DOC', p: 'Y-statement', d: 'A whole decision in one sentence (Zimmermann, 2012): <i>In the context of</i> X, <i>facing</i> Y, <i>we decided for</i> A <i>and against</i> B, <i>to achieve</i> Q, <i>accepting</i> D. Good for the top of an ADR or a row in a list of decisions.' },
    { m: 'POLICY', p: 'Decision process (when to write what)', d: 'Which decisions need an RFC, which need only an ADR, who decides each kind, the default comment period, and how to <b>escalate</b> (take it to a higher decider) when reviewers cannot agree.' },
    { m: 'DOC', p: 'Adoption plan', d: 'A paved-road template, a migration tool or codemod (a script that rewrites code), a champion in each department, a <b>deprecation timeline</b> with dates, and the number that measures adoption with a dashboard to show it.' },
    { m: 'YAML', p: 'Decision log index', d: 'A generated table of every ADR: number, title, status, date, superseded-by. Built automatically from the files by continuous integration (CI), never edited by hand.' }
  ],
  dataModel: [
    { name: 'adr', store: 'Markdown in the repo (docs/adr/)', fields: [['number', 'int', 'pk'], ['title', 'text'], ['status', 'proposed | accepted | rejected | deprecated | superseded', 'idx'], ['date', 'date'], ['deciders', 'text[]'], ['superseded_by', 'int', 'fk']], note: 'Immutable once accepted, except the status line and a link to the superseding record.' },
    { name: 'rfc', store: 'Docs tool or repo', fields: [['rfc_id', 'text', 'pk'], ['author', 'text'], ['decider', 'text'], ['state', 'draft | review | final comment | accepted | rejected | withdrawn', 'idx'], ['comment_deadline', 'date', 'idx'], ['adr_number', 'int', 'fk']], note: 'An RFC with no decider or no deadline is a discussion, not a decision process.' },
    { name: 'review_signoff', store: 'RFC tracker', fields: [['rfc_id', 'text', 'pk'], ['reviewer', 'text', 'pk'], ['concern', 'security | cost | ops | product | other'], ['stance', 'support | concern | object | commit'], ['resolved_in', 'text']], note: '"commit" records a reviewer who disagreed but agreed to support the decision.' },
    { name: 'adoption', store: 'Catalog / dashboard', fields: [['team', 'text', 'pk'], ['adr_number', 'int', 'pk'], ['state', 'not started | migrating | done | exempt', 'idx'], ['started', 'date'], ['done', 'date']], note: 'Feeds the adoption curve and the deprecation timeline.' }
  ],

  architecture: {
    title: 'From proposal to adopted standard',
    nodes: [
      { id: 'au', label: 'Author', sub: 'no formal authority', kind: 'person', wide: [100, 40], tall: [70, 0], tip: 'Often a staff or principal engineer. Owns the doc, not the teams.' },
      { id: 'spike', label: 'Spike / benchmark', sub: 'evidence', kind: 'compute', wide: [300, 40], tall: [210, 0], tip: 'A short prototype with a fixed time limit. It turns the key claim into a measured number.' },
      { id: 'rfc', label: 'RFC / design doc', sub: 'options + trade-offs', kind: 'policy', wide: [500, 40], tall: [350, 0], tip: 'Problem, goals and non-goals, options, recommendation, rollout, risks, open questions.' },
      { id: 'board', label: 'Review forum', sub: 'board or written', kind: 'policy', wide: [700, 40], tall: [210, 220], tip: 'Where the document is formally reviewed: an architecture board meeting, or a written comment period where people reply in their own time (asynchronous review).' },
      { id: 'dec', label: 'Decider', sub: 'named, one person', kind: 'person', wide: [900, 40], tall: [350, 220], tip: 'Makes the call when reviewers disagree. Consultation, not consensus.' },
      { id: 'sec', label: 'Security', sub: 'is it safe?', kind: 'person', wide: [200, 150], tall: [70, 110], tip: 'Concern: new ways to attack the system, how secrets such as passwords and keys are stored, and who can read the data.' },
      { id: 'fin', label: 'Finance / FinOps', sub: 'what will it cost?', kind: 'person', wide: [400, 150], tall: [210, 110], tip: 'Finance, or FinOps (financial operations: the people who track cloud spending). Concern: running cost and licence cost compared with today.' },
      { id: 'ops', label: 'SRE / Ops', sub: 'who is on call?', kind: 'person', wide: [600, 150], tall: [350, 110], tip: 'Site reliability engineering (SRE) and operations: the people who keep production running. Concern: can we operate it, are there instructions for failures, how does it fail.' },
      { id: 'prod', label: 'Product', sub: 'roadmap impact?', kind: 'person', wide: [800, 150], tall: [70, 220], tip: 'Concern: migration time taken from features.' },
      { id: 'adr', label: 'ADR log', sub: 'docs/adr/0042', kind: 'store', wide: [100, 260], tall: [70, 330], tip: 'The record: title, status, context, decision, consequences.' },
      { id: 'pave', label: 'Paved road', sub: 'template + codemod', kind: 'service', wide: [450, 260], tall: [210, 330], tip: 'Makes the decision the easiest path: templates, libraries, migration tooling.' },
      { id: 'teams', label: '30 teams', sub: 'migrate', kind: 'team', wide: [600, 370], tall: [210, 440], tip: 'They adopt because it is easier and supported, not only because they were told.' },
      { id: 'dash', label: 'Adoption metric', sub: '% teams migrated', kind: 'service', wide: [870, 370], tall: [350, 440], tip: 'Tracks adoption against the deprecation date.' }
    ],
    edges: [
      { from: 'au', to: 'spike' },
      { from: 'spike', to: 'rfc' },
      { from: 'au', to: 'sec', dashed: true, label: 'pre-wire' },
      { from: 'rfc', to: 'sec' }, { from: 'rfc', to: 'fin' }, { from: 'rfc', to: 'ops' }, { from: 'rfc', to: 'prod', bend: -0.15 },
      { from: 'rfc', to: 'board' },
      { from: 'board', to: 'dec' },
      { from: 'au', to: 'adr', label: 'record' },
      { from: 'adr', to: 'pave' },
      { from: 'pave', to: 'teams' },
      { from: 'teams', to: 'dash' }
    ]
  },

  scenarios: [
    {
      id: 'happy', title: 'A well-prepared proposal gets accepted', tone: 'ok',
      steps: [
        { text: 'The author builds a <b>two-day prototype</b> (a spike) and measures it. The new queue handles the busiest hour, and 99% of jobs finish within the target time (the 99th percentile, written p99). <b>This is right:</b> the main claim is now a number in the document, not an opinion.', status: 'correct', flow: ['au>spike', 'spike>rfc'], badges: { spike: 'p99 ✓' } },
        { text: 'Before publishing, she meets the security team and the operations team (site reliability engineering, SRE) <b>one to one</b>. This is pre-wiring. Their concerns, how secrets are stored and who is on call, become sections of the RFC with an answer.', status: 'correct', flow: ['au>sec'], nodes: ['ops'], ok: ['sec'], badges: { sec: 'pre-wired' } },
        { text: 'The RFC goes out with a <b>named decider</b> and a 10-day deadline for comments. The comments ask for clarification. Nobody is surprised, because the people who could block it have already been heard.', status: 'correct', flow: [['rfc>sec', 'rfc>fin', 'rfc>ops', 'rfc>prod']], ok: ['sec', 'ops'], badges: { rfc: '10 days' } },
        { text: 'The review forum confirms and the decider accepts. The outcome is written as <b>ADR-0042</b> with the status Accepted.', status: 'correct', flow: ['rfc>board', 'board>dec', 'dec>adr'], ok: ['dec', 'adr'], badges: { adr: ['accepted', 'ok'] }, tone: 'ok' },
        { text: '<b>The result: a decision in about two weeks, with support and a record.</b> Use this full path (evidence, pre-wiring, RFC with decider and deadline, then ADR) when a decision crosses teams or is expensive to undo. For a small choice inside one team it is too much: write a one-paragraph ADR.', status: 'choose', nodes: ['rfc', 'adr'], ok: ['rfc', 'adr'], badges: { rfc: ['cross-team', 'info'] } }
      ]
    },
    {
      id: 'ambush', title: 'No preparation: surprised in the review meeting', tone: 'err',
      steps: [
        { text: 'The author skips the private conversations and presents straight to the <b>architecture board</b>, a committee of senior engineers that reviews designs in a meeting.', status: 'problem', flow: ['au>spike', 'spike>rfc', 'rfc>board'] },
        { text: 'Security sees the design <b>for the first time</b> and objects in front of 15 people: access tokens are shared between customers (tenants). The operations team agrees. <b>This is the problem:</b> a real flaw is raised in the worst possible place.', status: 'problem', flow: [['sec>board', 'ops>board']], err: ['sec', 'ops'], badges: { sec: ['objects', 'err'], ops: ['objects', 'err'] } },
        { text: 'An objection made in public is harder to take back than one made in private. No decider was named, so the board asks for "more analysis". The proposal is <b>stalled</b>.', status: 'wrong', nodes: ['board', 'dec'], err: ['board'], badges: { board: ['come back later', 'err'] }, tone: 'err' },
        { text: 'Meanwhile two teams build their own queues. No ADR exists, so the next person who proposes a standard starts from zero.', status: 'wrong', nodes: ['teams', 'adr'], warn: ['teams'], badges: { teams: ['+2 queues', 'warn'], adr: ['nothing', 'warn'] }, tone: 'err' },
        { text: '<b>What went wrong:</b> the design may have been fine, but the people who could block it heard it first in public. <b>To fix it:</b> meet each of them alone before the review, put their concern and your answer in the document, and name a decider. Never use a review meeting to find out who objects.', status: 'wrong', nodes: ['au', 'sec', 'ops'], err: ['board'], badges: { au: ['pre-wire first', 'warn'] }, tone: 'err' }
      ]
    },
    {
      id: 'objection', title: 'Someone objects: turn it into a requirement', tone: 'info',
      steps: [
        { text: 'Finance comments on the RFC: "this doubles our message bill". This is a <b>fair concern</b>, not an attempt to block. Treat it as a question that needs an answer.', status: 'problem', flow: ['fin>rfc'], warn: ['fin'], badges: { fin: ['cost?', 'warn'] } },
        { text: 'The author answers <b>in the document</b>, not in a chat argument. She adds a cost calculation based on the prototype: sending messages in batches cuts the number of requests 10×. She also adds a <b>non-goal</b>, something the first version will not do: no copies in a second region.', status: 'fix', flow: ['au>spike', 'spike>rfc'], badges: { rfc: 'cost section' } },
        { text: 'Finance moves from <b>object</b> to <b>support</b>. Product would still prefer to wait. It records "disagree and commit": it disagrees and will support the decision. The decider accepts.', status: 'correct', flow: ['rfc>board', 'board>dec'], ok: ['fin'], warn: ['prod'], badges: { prod: ['commits', 'info'] } },
        { text: 'The <b>consequences</b> section of the ADR lists the downside that was accepted (no second region yet), so nobody is surprised later.', status: 'correct', flow: ['dec>adr'], ok: ['adr'], tone: 'ok' },
        { text: '<b>Answer with evidence and a written change</b> when an objection is about facts: cost, speed, security. <b>Ask for "disagree and commit"</b> when it is about priorities and one person still prefers another path. <b>Do not wait for everyone to agree:</b> the decider decides.', status: 'choose', nodes: ['dec', 'rfc'], badges: { dec: ['decider decides', 'info'] } }
      ]
    },
    {
      id: 'adopt', title: 'Decided, but 30 teams still have to move', tone: 'warn',
      steps: [
        { text: 'The decision is accepted, but moving is <b>voluntary</b> and every team has other work. After two months only 4 of 30 teams have moved. <b>This is the problem:</b> a decision on paper has changed almost nothing.', status: 'problem', flow: ['adr>pave', 'pave>teams'], warn: ['teams'], badges: { teams: ['13%', 'warn'] }, tone: 'warn' },
        { text: 'The author builds a <b>paved road</b>: a ready-made service template that uses the new queue, and a <b>codemod</b>, a script that rewrites the calls to the old queue automatically. Moving now takes much less work.', status: 'fix', nodes: ['pave'], ok: ['pave'], badges: { pave: 'codemod' } },
        { text: 'A <b>champion</b> in each department sits with teams and helps them move. The ADR publishes a <b>deprecation timeline</b>: in 6 months the old queues stop accepting new jobs.', status: 'fix', flow: ['pave>teams'], badges: { teams: 'champions' } },
        { text: 'The adoption dashboard shows more teams moving each month, and 80% are done before the date. Each remaining team gets a written <b>exemption with a named owner</b>, so no one is simply forgotten.', status: 'correct', flow: ['teams>dash'], ok: ['teams', 'dash'], badges: { dash: ['80%', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a paved road first:</b> when the new way is the easiest way, teams move without being pushed. <b>Add a date</b> (a soft mandate) once the road exists. <b>A mandate alone</b> is right only for something urgent such as a security fix, because each team then does the work by hand and resents it.', status: 'choose', nodes: ['pave', 'teams'], ok: ['pave'], badges: { pave: ['easy path first', 'ok'] } }
      ]
    },
    {
      id: 'reopen', title: 'Someone wants to argue a settled decision again', tone: 'info',
      steps: [
        { text: 'A new technical lead joins and asks in a big channel: "why are we not on Kafka?" (Kafka is another well-known system for passing messages between programs.) The thread starts to grow. Without a record, the whole argument would start again.', status: 'problem', nodes: ['prod', 'ops'], warn: ['ops'] },
        { text: 'Answer with a link: <b>ADR-0042</b> lists the situation at the time, the options considered, and why Kafka was not chosen (team size, cost to operate). <b>This is right:</b> the argument is answered in one message.', status: 'correct', flow: ['au>adr'], ok: ['adr'], badges: { adr: 'link it' } },
        { text: 'The rule: reopen a decision only with <b>new information</b>. Here there is some: traffic has grown 8×. That earns a new RFC. It does not earn an edit of the old ADR.', status: 'correct', flow: ['au>spike', 'spike>rfc'], badges: { rfc: 'RFC v2' } },
        { text: 'If the new RFC is accepted, <b>ADR-0057 supersedes ADR-0042</b>. The old record stays, with its status changed and a link to the new one. Anyone can still see why things were built the old way.', status: 'correct', flow: ['rfc>board', 'board>dec', 'dec>adr'], ok: ['adr'], badges: { adr: ['0042 → 0057', 'ok'] }, tone: 'ok' },
        { text: '<b>Reopen</b> when the facts have changed (load, cost, team size, a new requirement). <b>Do not reopen</b> because a new person has a different taste: point to the ADR. <b>Never edit an accepted ADR</b> to change the decision: write a new one that supersedes it.', status: 'choose', nodes: ['adr', 'rfc'], ok: ['adr'], badges: { adr: ['supersede, not edit', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask two questions about the decision: <b>how many teams does it affect, and how expensive is it to undo?</b> The answers pick how much process to use. Too little process loses the record; too much slows every small change.', status: 'choose', nodes: ['au', 'rfc'], badges: { au: ['how big? how reversible?', 'info'] } },
        { text: '<b>One team, easy to undo:</b> just decide. If it changes the structure of the system, write a one-paragraph ADR. No RFC and no board.', status: 'correct', flow: ['au>adr'], ok: ['adr'], badges: { adr: ['ADR only', 'ok'] }, hidden: ['board'] },
        { text: '<b>Several teams, or hard to undo:</b> RFC first, with evidence, pre-wiring, a named decider and a comment deadline. Then an ADR for the outcome. Review in writing by default.', status: 'correct', flow: ['au>sec', 'au>spike', 'spike>rfc', 'dec>adr'], ok: ['rfc', 'adr'], badges: { rfc: ['RFC + deadline', 'ok'] }, hidden: ['board'] },
        { text: '<b>Very hard to undo, or it needs budget or backing from executives:</b> take the RFC to an architecture board as well. Pre-wire first, so the meeting confirms the decision.', status: 'correct', flow: ['rfc>board', 'board>dec'], ok: ['board', 'dec'], badges: { board: ['big, one-way decisions', 'info'] } },
        { text: '<b>To get it adopted:</b> build the paved road and the migration tools first, then publish an end date for the old way. Track the share of teams that have moved.', status: 'correct', flow: ['adr>pave', 'pave>teams', 'teams>dash'], ok: ['pave', 'teams'], badges: { dash: ['track it', 'info'] } },
        { text: '<b>Never:</b> decide a cross-team matter in a hallway with no record; wait for every person to agree; let an RFC stay open with no deadline; or edit an old ADR. Each of these brings the same argument back later.', status: 'wrong', nodes: ['rfc', 'adr'], err: ['rfc'], badges: { rfc: ['no deadline = no decision', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You want about 30 teams to follow one technical decision, and none of them report to you. Each row is one choice about how you run it; pick one option per row. Then read the diagram (it shows which steps exist on your path), the meters and the verdict. A green bar is good and a red bar is bad. The numbers are <em>illustrative</em>, built from the review-round and adoption reasoning in the calculator.',
    meterHelp: {
      'Time to decision': 'Days from the first step until someone has decided. Lower is better, but a very fast decision with no review is not a good one.',
      'Buy-in': 'How much the people affected really support the decision. Higher is better; low buy-in means quiet resistance later.',
      'Decision quality': 'How likely the decision is to be the right one, given the review and the evidence behind it. Higher is better.',
      'Time to 80% adoption': 'Months until four teams in five have finished moving. Lower is better.',
      'Migration effort per team': 'Weeks of work each team needs to move. Lower is better.',
      'Reversibility (record + context)': 'How safely you can revisit the decision later, because the reasons and rejected options were written down. Higher is better.'
    },
    controls: [
      { id: 'proc', label: 'How the decision is made', hint: 'The process you use to reach a decision.', type: 'seg', value: 'rfc', options: [
        { v: 'hall', l: 'Hallway / chat', hint: 'A few people agree in conversation and announce it. Fastest. No review, no record, and other teams feel ignored.' }, { v: 'rfc', l: 'RFC with deadline', hint: 'A written proposal with a named decider and a date when comments close. Good review and support; takes about two weeks.' }, { v: 'board', l: 'Architecture board', hint: 'A committee of senior engineers reviews it in a meeting. Carries authority, but it is slow and puts objections in front of an audience.' }, { v: 'adr', l: 'ADR + written review', hint: 'A short decision record is proposed and people comment in writing in their own time. Light and well recorded; best for medium-sized decisions.' }] },
      { id: 'pre', label: 'Private talks first (pre-wiring)', hint: 'Whether you meet the people who can block the decision one to one before the formal review.', type: 'seg', value: 'key', options: [
        { v: 'none', l: 'None', hint: 'Skip the private talks. Saves a few days now. Objections then arrive as surprises, in public, and cost a whole review round.' }, { v: 'key', l: 'Key stakeholders', hint: 'Meet the two or three people who can block it. Costs about 3 days. Their concerns are answered in the document before anyone objects.' }] },
      { id: 'ev', label: 'What backs your claim', hint: 'Whether the main claim in the proposal rests on a measurement or on your word.', type: 'seg', value: 'proto', options: [
        { v: 'opinion', l: 'Opinion', hint: 'You argue from experience. No extra work, but it is your opinion against theirs, and the debate drags on.' }, { v: 'proto', l: 'Benchmark / prototype', hint: 'A short prototype (a spike) or a measurement. Costs about 4 days. Data usually ends the debate and improves the decision.' }] },
      { id: 'adopt', label: 'How teams are moved to the new way', hint: 'What makes teams actually migrate after the decision.', type: 'seg', value: 'paved', options: [
        { v: 'mandate', l: 'Mandate', hint: 'Management orders every team to migrate. Teams start quickly, but each does the work by hand (3 weeks) and resents it.' }, { v: 'paved', l: 'Paved road + migration tooling', hint: 'You provide a template and a script that does most of the work (1 week per team). Teams move because it is easy. You have to build the tooling.' }] }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const pre = s.pre === 'key', ev = s.ev === 'proto', paved = s.adopt === 'paved';
      // days to a decision
      let days = { hall: 2, rfc: 14, board: 28, adr: 12 }[s.proc] + (ev ? 4 : 0) + (pre ? 3 : 0);
      if (!pre && s.proc !== 'hall') days += { rfc: 10, board: 21, adr: 8 }[s.proc];      // surprise objections add a round
      if (!ev && s.proc !== 'hall') days += 5;
      let buy = { hall: 0.25, rfc: 0.62, board: 0.5, adr: 0.6 }[s.proc] + (pre ? 0.25 : -0.05) + (ev ? 0.1 : 0) + (s.adopt === 'mandate' ? -0.1 : 0.05);
      let quality = { hall: 0.3, rfc: 0.7, board: 0.72, adr: 0.66 }[s.proc] + (ev ? 0.18 : -0.08) + (pre ? 0.05 : 0);
      const rate = clamp((s.adopt === 'mandate' ? 0.3 : 0.25) * (0.5 + buy) + (paved ? 0.05 : 0));
      const wk = paved ? 1 : 3;
      const months = Math.log(0.2) / Math.log(1 - Math.max(0.03, rate)) + wk / 4.33;
      let rev = { hall: 0.15, rfc: 0.6, board: 0.55, adr: 0.9 }[s.proc] + (ev ? 0.05 : 0);
      [buy, quality, rev] = [buy, quality, rev].map(clamp);
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Time to decision', v: '≈ ' + days + ' days', s: clamp(1 - (days - 2) / 50), hint: 'illustrative' },
        { k: 'Buy-in', v: lvl(buy), s: buy },
        { k: 'Decision quality', v: lvl(quality), s: quality },
        { k: 'Time to 80% adoption', v: '≈ ' + months.toFixed(1) + ' months', s: clamp(1 - (months - 2) / 14) },
        { k: 'Migration effort per team', v: wk + ' weeks', s: paved ? 0.85 : 0.35 },
        { k: 'Reversibility (record + context)', v: lvl(rev), s: rev, hint: 'can you revisit it safely?' }
      ];
      const notes = [];
      if (s.proc === 'hall') notes.push('Fastest to "decide", but there is <b>no record</b> and no review: expect the decision to be argued again and quietly ignored.');
      if (s.proc === 'board') notes.push('A board adds a meeting slot and an audience. Without private talks first, it becomes the place where <b>objections are first heard</b> instead of settled.');
      if (s.proc === 'adr') notes.push('ADR + written review: the proposed ADR does the job of the RFC. Light and well recorded; best for decisions that affect a moderate number of teams.');
      if (!pre && s.proc !== 'hall') notes.push('No private talks first: each surprise objection costs about one <b>review round</b>, and people who object in public rarely back down.');
      if (!ev) notes.push('Opinion against opinion is settled by rank or by who lasts longest. A <b>2–5 day prototype</b> usually ends the debate.');
      if (s.adopt === 'mandate') notes.push('A mandate gets migrations started, but each team does the work by hand and resents it. Pair it with tooling.');
      if (paved) notes.push('A paved road plus a codemod (a script that rewrites the code) cuts the work per team and makes adoption <b>the easy path</b>. Publish an end date for the old way too.');
      let verdict;
      if (s.proc === 'hall') verdict = '❌ <b>Bad for any decision that affects other teams: fast but fragile.</b> A hallway decision has no reviewers, no record and no support, so it will be argued again. Fine only for a small choice inside one team. <b>To fix it:</b> choose "RFC with deadline" or "ADR + written review".';
      else if (!pre && s.proc === 'board') verdict = '⚠ <b>Risky: expect to be surprised in the meeting.</b> The board will be the first time stakeholders see the design, and they will object in front of everyone. <b>To fix it:</b> set private talks to "Key stakeholders".';
      else if (!ev) verdict = '⚠ <b>Weak: a process with no evidence.</b> The debate is your opinion against theirs. <b>To fix it:</b> set "What backs your claim" to "Benchmark / prototype" for the claim that matters most.';
      else if (s.adopt === 'mandate') verdict = '👍 <b>Good decision, costly adoption.</b> Right for something urgent such as a security fix. For anything else teams do 3 weeks of work by hand. <b>To improve it:</b> choose the paved road so the order is cheap to follow.';
      else if (pre) verdict = '✅ <b>Good for a cross-team decision that is hard to undo.</b> Concerns were heard in private, the claim is backed by data, the reasons are recorded, and teams move because the new way is easy. The cost: a few extra days of preparation and the work of building the tooling.';
      else verdict = '👍 <b>Good, but slower than it needs to be.</b> Surprise objections add a review round. <b>To fix it:</b> talk first to the two or three people who can block it.';
      const hide = [];
      if (s.proc !== 'board') hide.push('board');
      if (!ev) hide.push('spike');
      if (s.proc === 'hall') hide.push('adr', 'dec');
      if (!paved) hide.push('pave');
      let flow = [];
      if (pre) flow.push('au>sec');
      if (ev) flow.push('au>spike', 'spike>rfc');
      if (s.proc === 'hall') flow.push(['rfc>sec', 'rfc>ops']);
      else flow.push(['rfc>sec', 'rfc>fin', 'rfc>ops', 'rfc>prod']);
      if (s.proc === 'board') flow.push('rfc>board', 'board>dec');
      if (s.proc !== 'hall') flow.push('dec>adr');
      flow = flow.concat(paved ? ['adr>pave', 'pave>teams'] : [], ['teams>dash']);
      return {
        metrics, verdict, notes, hide, flow,
        labels: {
          rfc: { label: { hall: 'Chat thread', rfc: 'RFC', board: 'RFC for board', adr: 'Proposed ADR' }[s.proc], sub: s.proc === 'hall' ? 'no deadline' : 'deadline set' },
          teams: { label: '30 teams', sub: s.adopt === 'mandate' ? 'told to migrate' : 'pulled by tooling' }
        },
        err: s.proc === 'hall' ? ['rfc'] : [],
        warn: (!pre && s.proc !== 'hall' ? ['sec', 'ops'] : []).concat(s.adopt === 'mandate' ? ['teams'] : []),
        ok: pre ? ['sec'] : [],
        badges: { rfc: ['≈ ' + days + ' d', days > 35 ? 'err' : days > 20 ? 'warn' : 'ok'], dash: [months.toFixed(1) + ' mo to 80%', months > 9 ? 'warn' : 'info'] }
      };
    }
  },

  widget: {
    title: 'RFC lifecycle simulator',
    caption: 'You are proposing to replace three job queues with one standard. Four stakeholders must sign off: Security, Finance, the operations team (site reliability engineering, SRE) and Product. Each has a concern you cannot see yet. <b>Tap a card</b> to select a stakeholder, then press an action. Every action costs days, shown on the bar at the bottom. The dot on each card moves right (towards "Signed off", good) or left (towards "Objects", bad). Try this order first: press <b>Send out for review</b> straight away and watch everyone object in public. Then press Reset and do it properly: <b>Talk in private</b> to each person, <b>Add a measurement</b>, <b>Answer in writing</b>, then send it out. The log says after each action whether it helped and why. What to notice: the well-prepared run is accepted with far more support. The decision record (ADR) at the bottom is rewritten from what you did.'
  },

  realWorld: {
    intro: 'Written decision processes from a 2011 blog post to company-wide RFC systems. Each item links to its primary source.',
    timeline: [
      { when: 'Nov 2011', who: 'Michael Nygard', title: '"Documenting Architecture Decisions"', text: 'Proposes short records of "architecturally significant" decisions, kept in the repo as numbered text files with five parts: <b>title, status, context, decision, consequences</b>. Status is proposed, accepted, deprecated or superseded. Nygard aims for one to two pages, written as a conversation with a future developer.', src: 0 },
      { when: '2012', who: 'Olaf Zimmermann', title: 'Y-statements', text: 'Presented at SATURN 2012: a decision in one structured sentence: <i>in the context of</i> …, <i>facing</i> …, <i>we decided for</i> … <i>and against</i> …, <i>to achieve</i> …, <i>accepting that</i> …. Builds on George Fairbanks\' architecture haikus.', src: 1 },
      { when: '2016 → 2017', who: 'Thoughtworks', title: 'Lightweight ADRs on the Tech Radar', text: 'First placed in <b>Trial</b> in late 2016 and moved to <b>Adopt</b> in 2017, recommending ADRs in source control rather than a wiki. Thoughtworks notes older blips are no longer reviewed.', src: 2 },
      { when: 'Ongoing', who: 'adr-tools · MADR', title: 'Tooling and templates', text: 'Nat Pryce\'s <b>adr-tools</b> creates numbered records; <code>adr new -s 9 …</code> marks ADR 9 superseded and links both. <b>MADR</b> adds decision drivers and considered options; version 3 renamed it "Markdown <b>Any</b> Decision Records", and 4.0.0 shipped in September 2024.', src: 3 },
      { when: 'Ongoing', who: 'Google', title: 'Design docs', text: 'Malte Ubl describes design docs as a key part of Google\'s engineering culture: context and scope, <b>goals and non-goals</b>, the design, <b>alternatives considered</b>, cross-cutting concerns (security, privacy). Larger docs run about <b>10–20 pages</b>; a doc that is really an implementation manual probably should not exist.', src: 4 },
      { when: '2015 →', who: 'Uber', title: 'From DUCKs to RFCs to tiered planning', text: 'Gergely Orosz describes Uber\'s RFC process, which grew out of earlier "DUCK" service docs as the org reached hundreds of engineers. Past <b>2,000 engineers</b> the RFC flow caused friction and was replaced by a tiered engineering planning process: the process must scale with the org.', src: 5 },
      { when: '2020', who: 'Oxide Computer', title: 'RFD 1: Requests for Discussion', text: 'Inherited from Joyent. RFDs move through <b>prediscussion, ideation, discussion, published, committed, abandoned</b>, and are "the backbone" of Oxide\'s decisions. Writing first lets ideas be stated rigorously and discussed openly.', src: 6 },
      { when: 'Ongoing', who: 'Rust project', title: 'RFCs with a final comment period', text: 'A sub-team member proposes a disposition (<b>merge, close or postpone</b>), then a <b>10-calendar-day final comment period</b> runs. Usually quiet; substantial new arguments cancel it. Accepted RFCs are not substantially rewritten; changes become new RFCs.', src: 7 },
      { when: 'Ongoing', who: 'HashiCorp · Sourcegraph', title: 'PRD → RFC, consultation not consensus', text: 'HashiCorp writes a <b>PRD</b> to define the problem, then an <b>RFC</b> for the solution, and keeps abandoned ideas in the doc with the reason. Sourcegraph\'s handbook: RFCs requiring a decision follow <b>consultation, not consensus</b>, and approval lies with the decider named in the doc.', src: 8 },
      { when: '2016', who: 'Amazon', title: '"Disagree and commit"', text: 'Bezos\'s 2016 shareholder letter: use different processes for reversible ("two-way door") and irreversible decisions, and use <b>disagree and commit</b> to keep speed. "Have Backbone; Disagree and Commit" is an Amazon leadership principle. The idea is often traced to Andy Grove\'s Intel, but who coined the phrase is uncertain.', src: 9 }
    ],
    lessons: [
      'Record the <b>why</b> and the <b>rejected options</b>; the decision itself is usually visible in the code.',
      'Every process that worked names a <b>decider</b> and an <b>end</b> (Rust\'s FCP, Sourcegraph\'s decider, Oxide\'s states).',
      'Processes must scale: Uber outgrew a single RFC flow. Tier by blast radius.',
      'Influence is an exchange (Cohen &amp; Bradford\'s "currencies"): give reviewers what they value (data, credit, fewer pages) in return for their support.'
    ],
    sources: [
      { title: 'Documenting Architecture Decisions', url: 'https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions', pub: 'Michael Nygard, Cognitect blog, 2011' },
      { title: 'Y-Statements', url: 'https://medium.com/olzzio/y-statements-10eb07b5a177', pub: 'Olaf Zimmermann' },
      { title: 'Lightweight Architecture Decision Records', url: 'https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records', pub: 'Thoughtworks Technology Radar' },
      { title: 'adr-tools', url: 'https://github.com/npryce/adr-tools', pub: 'Nat Pryce, GitHub' },
      { title: 'Design Docs at Google', url: 'https://www.industrialempathy.com/posts/design-docs-at-google/', pub: 'Malte Ubl, Industrial Empathy' },
      { title: 'Scaling Engineering Teams via RFCs: Writing Things Down', url: 'https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/', pub: 'Gergely Orosz, The Pragmatic Engineer' },
      { title: 'RFD 1: Requests for Discussion', url: 'https://oxide.computer/blog/rfd-1-requests-for-discussion', pub: 'Oxide Computer blog, 2020' },
      { title: 'The Rust RFC Book', url: 'https://rust-lang.github.io/rfcs/introduction.html', pub: 'Rust project' },
      { title: 'Requests for comments (RFCs)', url: 'https://handbook.sourcegraph.com/communication/rfcs', pub: 'Sourcegraph handbook' },
      { title: '2016 Letter to Shareholders', url: 'https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders', pub: 'Jeff Bezos, Amazon' },
      { title: 'Markdown Any Decision Records (MADR)', url: 'https://adr.github.io/madr', pub: 'adr.github.io' },
      { title: 'RFC Template', url: 'https://www.hashicorp.com/how-hashicorp-works/articles/rfc-template', pub: 'HashiCorp' },
      { title: 'Amazon Leadership Principles', url: 'https://www.aboutamazon.com/working-at-amazon/our-leadership-principles', pub: 'Amazon' },
      { title: 'Influence Without Authority (ch. 3)', url: 'https://www.oreilly.com/library/view/influence-without-authority/9780471463306/ch03.html', pub: 'Cohen & Bradford, Wiley' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['What you write', '<b>RFC / design doc</b>: detailed, invites comments before deciding', '<b>ADR</b>: short record of the outcome', 'Both for big cross-team decisions (RFC first, ADR after). An ADR alone for important choices inside one team'],
      ['Who decides', '<b>Consensus</b>: everyone must agree', '<b>Consultation + named decider</b>: everyone is heard, one person decides', 'A decider almost always. Consensus only in very small groups or for basic principles and values'],
      ['Where it is reviewed', '<b>Architecture board</b>: a meeting, carries authority', '<b>Written comment period</b> with a deadline (asynchronous: people comment in their own time)', 'Written review by default. A board for decisions that are very hard to undo (one-way doors) and need budget or backing from executives'],
      ['Size of the template', '<b>Heavy</b> (15 sections, mandatory)', '<b>Light</b> (Nygard\'s 5 parts, or the minimal MADR template)', 'Light, and sized to how many teams the decision affects. Heavy templates turn RFCs into bureaucracy'],
      ['Adoption', '<b>Mandate</b> with a deadline', '<b>Paved road</b>: tooling, templates, champions', 'Paved road first. Add a deprecation date (a soft mandate) once the road exists'],
      ['Changing a decision', '<b>Edit</b> the old record', '<b>Supersede</b> it with a new ADR', 'Always supersede: the old context explains why things look the way they do']
    ]
  },

  failures: [
    { f: '<b>RFC as bureaucracy</b>: every change needs a long document and a slot at the board', detect: 'Small RFCs wait weeks; engineers work around the process; the template has sections nobody fills in', fix: 'Scale the process to how many teams are affected: a one-paragraph ADR for local choices, an RFC only for cross-team or hard-to-undo decisions. Publish a target time to decision' },
    { f: '<b>Decisions without records</b>', detect: 'The same debate every quarter; new joiners ask "why?" and nobody knows; decisions live in chat', fix: 'An ADR for every accepted RFC, linked from the code repository; a list of decisions generated automatically by continuous integration (CI); answer "why?" with a link' },
    { f: '<b>Analysis paralysis</b> (studying forever, never deciding)', detect: 'An RFC open &gt; 60 days, a third round of comments, "needs more analysis" with no question named', fix: 'Set a comment deadline and a decider. Turn open questions into a short prototype with a time limit. For decisions that are easy to undo, decide with about 70% of the information' },
    { f: '<b>Reopening settled decisions</b>', detect: 'A senior newcomer argues it again in a big channel; people quietly ignore an accepted ADR', fix: 'Reopen only with new information, through a new RFC that may supersede the old ADR. Ask those who disagree to record "disagree and commit"' },
    { f: '<b>Surprised in the review meeting</b>', detect: 'Stakeholders first see the design in the meeting; objections are public and personal', fix: 'Talk to the people who can block it one to one first (pre-wiring). Put their concerns in the document with your answer before the review' },
    { f: '<b>Decide and walk away</b>', detect: 'The ADR is accepted but adoption is flat after three months; the old and the new systems are both growing', fix: 'An adoption plan in the RFC: paved road, codemod, champions, deprecation date, adoption dashboard' },
    { f: '<b>Design by committee</b>', detect: 'Every reviewer gets a favourite feature added; the document grows and the design loses its point', fix: 'State goals and <b>non-goals</b> (what you will not do) at the start. The decider keeps the design coherent. Move extras to future work' }
  ],

  interview: [
    { q: 'What is an ADR and what does Nygard\'s format contain?', a: 'An <b>Architecture Decision Record</b> is a short, numbered note of one architecturally significant decision. Michael Nygard proposed it in 2011 with five parts: <b>title, status</b> (proposed, accepted, deprecated, superseded), <b>context</b> (the forces at play), <b>decision</b> (in active voice: "we will…") and <b>consequences</b> (good and bad). It lives in the repo next to the code. Common misreading: an ADR is not a design doc. It records an outcome, often <i>after</i> a request for comments (RFC), the written proposal that came first.', lvl: 'core' },
    { q: 'RFC versus ADR: how do they relate?', a: 'An <b>RFC</b> (request for comments, or design doc) is for <b>deciding</b>: it gathers input on a problem, the options and a recommendation. An <b>ADR</b> (Architecture Decision Record) is for <b>remembering</b>: a short record of what was decided and why, never rewritten afterwards. A typical flow: RFC → review → decider accepts → ADR written (or the RFC\'s summary becomes the ADR). For small decisions, a "proposed" ADR with a written review, where people comment in their own time, can be the whole process.', lvl: 'core' },
    { q: 'What goes into a persuasive RFC?', a: 'A persuasive RFC (request for comments, or design doc) contains:<ul><li><b>Problem</b> and why now, with data</li><li><b>Goals and non-goals</b> (non-goals stop the scope from slowly growing)</li><li><b>Options considered</b>, including "do nothing", each with trade-offs</li><li><b>Recommendation</b> and the evidence (a benchmark, a spike, which is a short prototype with a time limit, or a cost model)</li><li><b>Rollout and migration</b> plan, <b>risks</b>, <b>open questions</b></li><li>Header: author, <b>decider</b>, reviewers, comment deadline</li></ul>Persuasion comes from showing you understood the alternatives better than their advocates.', fu: 'What if your preferred option is not the best in the comparison?', lvl: 'core' },
    { q: 'How do you change a decision that already has an accepted ADR?', a: 'You do not edit the Architecture Decision Record (ADR). Write a new request for comments (RFC) or a new ADR that explains the <b>new information</b>. When it is accepted, it <b>supersedes</b> (replaces) the old one: the old record\'s status becomes "Superseded by ADR-0057" and the new one links back. adr-tools automates this with <code>adr new -s 42 …</code>. The old context stays valuable: it explains why the code looks as it does.', lvl: 'core' },
    { q: 'How do you get a decision adopted by 30 teams that do not report to you?', a: 'Make the decision the <b>easiest path</b>. Build a <b>paved road</b>: templates and libraries that already use the new way. Add <b>migration tooling</b>: codemods (scripts that rewrite code automatically) and compatibility shims (small adapters that let old code call the new system). Name <b>champions</b> in each department and hold office hours. Once the road exists, publish a <b>deprecation timeline</b> with dates for switching off the old way. Measure the share of teams migrated and how much the old path is still used. Mandates start migrations; tooling finishes them.', lvl: 'deep' },
    { q: 'What is "disagree and commit", and when is it misused?', a: 'An Amazon leadership principle ("Have Backbone; Disagree and Commit"): challenge decisions respectfully while they are being made, then <b>commit wholly</b> once decided. Bezos tied it to decision speed in his 2016 letter. Misuse: a leader using it to <b>skip</b> the disagreement phase ("just commit"), or applying it to safety or ethics issues that should be escalated (taken to someone more senior). It needs a real chance to be heard first.', lvl: 'core' },
    { q: 'An RFC has been in review for two months with no decision. What do you do?', a: 'First find the cause. Does the request for comments (RFC) have a <b>named decider</b>? A <b>deadline</b>? Are the open questions about facts (answer them with a <b>spike</b>, a short prototype with a fixed time limit) or about values (take them to the decider)? Then list the remaining objections in the document and propose an outcome (accept, reject or postpone). Set a final comment period, a last chance to object (Rust uses 10 days), and ask the decider to make the call. If the decision is a two-way door (easy to undo), decide now and plan a date to review it.', lvl: 'deep' },
    { q: 'How would you design a decision process for a 300-engineer org?', a: '<b>Tier by blast radius</b> (how many teams a decision affects). Inside one team → an Architecture Decision Record (ADR) only. Cross-team or costly → a request for comments (RFC) reviewed in writing, with a named decider and a 1–2 week comment period. One-way doors (very hard to undo) or large spend → an RFC plus a short architecture forum meeting. Store ADRs in the code repositories, generate a decision log with continuous integration (CI), and track time to decision and the number of RFCs open &gt; 60 days. Review the process itself yearly: Uber had to replace its RFC flow once it grew past 2,000 engineers.', lvl: 'deep' },
    { q: 'Behavioural: Tell me about a time you drove a technical decision across teams without authority.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Four teams ran three different job queues; incidents were hard to debug and on-call knowledge was split.</p><p><b>T:</b> As a staff engineer with nobody reporting to me, get one standard agreed and adopted.</p><p><b>A:</b> Built a 3-day spike (a short prototype) with a load test. Pre-wired the security lead and two site reliability engineering (SRE) leads one to one, so their concerns were in the document before the review. Wrote a request for comments (RFC) with options, a cost model and a migration plan. Named our director as decider and set a 10-day comment deadline.</p><p><b>R:</b> Accepted in 3 weeks with no objections in the review. An Architecture Decision Record (ADR) was written, and a codemod (a script that rewrites code) moved 9 of 12 services within a quarter.</p>', lvl: 'core' },
    { q: 'Behavioural: Describe a time a stakeholder strongly objected to your proposal.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Finance objected to a managed search service: "this triples our bill".</p><p><b>T:</b> Keep the proposal alive without dismissing a real concern.</p><p><b>A:</b> Met one to one, asked what number would be acceptable, rebuilt the cost model with their data, and added a non-goal (no extra copies of the data in the test environment) plus a spend alert. Put the objection and my answer in the request for comments (RFC).</p><p><b>R:</b> The cost estimate fell by about 40% and finance signed off. The objection section is still referenced in later RFCs.</p>', lvl: 'core' },
    { q: 'Behavioural: Tell me about a time you disagreed with a decision and committed anyway.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Our architecture forum picked GraphQL federation (one combined GraphQL interface built from many services); I had argued for plain REST (representational state transfer) HTTP interfaces plus a BFF (backend for frontend: a small service shaped for one client app).</p><p><b>T:</b> I was tech lead of a team that had to implement it.</p><p><b>A:</b> I recorded my concerns in the consequences section of the Architecture Decision Record (ADR): N+1 queries (one request that quietly triggers many database calls) and unclear schema ownership. Then I committed: I led our migration and built the query-cost limits I had worried about.</p><p><b>R:</b> We shipped on time; the cost limits caught two expensive queries in month one. Recording concerns turned them into requirements instead of grudges.</p>', lvl: 'core' },
    { q: 'Behavioural: Tell me about a decision you had to reopen.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Two years earlier we had chosen a single shared Postgres database per business area, recorded as Architecture Decision Record ADR-0012.</p><p><b>T:</b> Traffic grew about 8× and the time to write data broke our SLO (service level objective: the speed target we promised). I had to propose changing a decision others had made.</p><p><b>A:</b> Linked the old ADR and credited its context, showed the new data, and wrote a request for comments (RFC) with three options. I talked to the original authors in private first.</p><p><b>R:</b> ADR-0031 superseded ADR-0012, with the original authors as reviewers. Nobody argued the old decision again, and the migration finished in two quarters.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'ADR template: Nygard core + MADR fields', lang: 'yaml',
      code: `---                                    # docs/adr/0042-use-one-job-queue.md
status: accepted        # proposed | accepted | rejected | deprecated | superseded by ADR-NNNN
date: 2026-03-14
deciders: [jane.doe]    # the named decider(s)
consulted: [security, sre, finops]
informed: [all-backend-teams]
---
# 42. Use one standard job queue for background work

## Context and problem statement
Four teams run three queue technologies. Incidents take long to debug and
on-call knowledge is split. Peak load is 4k jobs/s (from the spike, see RFC-17).

## Decision drivers
* operability with the current SRE team size
* cost at 2x today's peak
* migration effort per team < 2 weeks

## Considered options
* A. Managed queue service   * B. Self-hosted Kafka   * C. Do nothing

## Decision outcome
Chosen option: "A. Managed queue service", because it meets the p99 target
in the spike and needs no new on-call rota.

### Consequences
* Good: one runbook, one client library, paved-road template.
* Bad: vendor lock-in; no cross-region replication in v1 (accepted).

## Pros and cons of the options
* B. Kafka: good for replay and stream processing; bad: needs a platform team.
* C. Do nothing: no migration cost; bad: three runbooks, rising incident time.`,
      note: 'The five Nygard parts are title, status, context, decision, consequences; the drivers, options and front matter are MADR additions. Shown with <code>yaml</code> highlighting because the front matter is YAML; the body is Markdown.'
    },
    {
      title: 'RFC skeleton (design doc)', lang: 'yaml',
      code: `# RFC-17: One standard job queue
author: jane.doe          decider: eng-director-platform
reviewers: security, sre, finops, product
status: in review         comments close: 2026-03-10   # hard deadline

## 1. Problem and why now        (data, incidents, cost of doing nothing)
## 2. Goals                      (measurable: p99 < 200 ms at 2x peak)
## 3. Non-goals                  (no cross-region replication in v1)
## 4. Options considered
##    A ... B ... C. Do nothing  (each: how it works, pros, cons, cost)
## 5. Recommendation and evidence  (benchmark / spike results, cost model)
## 6. Trade-offs we accept
## 7. Rollout and migration      (paved-road template, codemod, champions,
##                                deprecation date, adoption metric)
## 8. Risks and mitigations      (security, operability, people)
## 9. Open questions             (each with an owner and a due date)
## 10. Stakeholder concerns raised and how they are addressed
## 11. Abandoned ideas           (kept, with the reason they were dropped)
## Decision: accepted / rejected  ->  ADR-0042`,
      note: 'Sections 2–4 and 9 mirror Google-style design docs; keeping abandoned ideas follows HashiCorp\'s RFC template; the decider and deadline in the header are what stop analysis paralysis.'
    },
    {
      title: 'Python: create, supersede and index ADRs', lang: 'python',
      code: `"""adr.py  -  python adr.py new "Title" [--supersedes N] | python adr.py index"""
import argparse, datetime as dt, re
from pathlib import Path

DIR = Path("docs/adr")
NAME = re.compile(r"^(\\d{4})-(.+)\\.md$")

def records() -> list[tuple[int, Path]]:
    return sorted((int(m[1]), p) for p in DIR.glob("*.md") if (m := NAME.match(p.name)))

def new(title: str, supersedes: int | None) -> Path:
    num = max((n for n, _ in records()), default=0) + 1
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    path = DIR / f"{num:04d}-{slug}.md"
    links = f"Supersedes ADR-{supersedes:04d}\\n" if supersedes else ""
    path.write_text(f"# {num}. {title}\\n\\nDate: {dt.date.today()}\\n\\n## Status\\n\\n"
                    f"Proposed\\n{links}\\n## Context\\n\\n## Decision\\n\\n## Consequences\\n")
    if supersedes:
        old = next(p for n, p in records() if n == supersedes)
        text = re.sub(r"(## Status\\n\\n)\\S+", rf"\\1Superseded by ADR-{num:04d}",
                      old.read_text(), count=1)
        old.write_text(text)
    return path

def index() -> None:
    rows = ["| ADR | Title | Status |", "|---|---|---|"]
    for n, p in records():
        text = p.read_text()
        title = text.splitlines()[0].split(". ", 1)[-1]
        status = re.search(r"## Status\\n\\n(.+)", text)
        rows.append(f"| [{n:04d}]({p.name}) | {title} | {status[1] if status else '?'} |")
    (DIR / "README.md").write_text("# Decision log\\n\\n" + "\\n".join(rows) + "\\n")

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("cmd", choices=["new", "index"])
    ap.add_argument("title", nargs="?"); ap.add_argument("--supersedes", type=int)
    a = ap.parse_args(); DIR.mkdir(parents=True, exist_ok=True)
    print(new(a.title, a.supersedes)) if a.cmd == "new" else index()`,
      note: 'Same idea as adr-tools (<code>adr init docs/adr</code>, <code>adr new -s 42 Use managed queue</code>, <code>adr generate toc</code>) in plain Python 3.11. Run <code>index</code> in CI so the decision log is never edited by hand.'
    },
    {
      title: 'ArchUnit: an ADR enforced as a test', lang: 'java',
      code: `// ArchUnit 1.x (archunit-junit5, test scope): decisions in ADRs become failing builds.
@AnalyzeClasses(packages = "com.acme.orders", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureDecisionsTest {

  @ArchTest   // ADR-0012: controllers go through services, never straight to repositories
  static final ArchRule layering = layeredArchitecture().consideringAllDependencies()
      .layer("Web").definedBy("..web..")
      .layer("Service").definedBy("..service..")
      .layer("Persistence").definedBy("..persistence..")
      .whereLayer("Web").mayNotBeAccessedByAnyLayer()
      .whereLayer("Service").mayOnlyBeAccessedByLayers("Web")
      .whereLayer("Persistence").mayOnlyBeAccessedByLayers("Service")
      .because("ADR-0012 (docs/adr/0012-layered-modules.md)");

  @ArchTest   // ADR-0015: the domain model has no web or JPA types
  static final ArchRule domainIsFrameworkFree = noClasses()
      .that().resideInAPackage("..domain..")
      .should().dependOnClassesThat()
      .resideInAnyPackage("org.springframework.web..", "jakarta.persistence..")
      .because("ADR-0015 (docs/adr/0015-framework-free-domain.md)");

  @ArchTest   // ADR-0019 supersedes ADR-0007: RestClient replaces RestTemplate
  static final ArchRule noRestTemplate = noClasses()
      .should().dependOnClassesThat()
      .haveFullyQualifiedName("org.springframework.web.client.RestTemplate")
      .because("ADR-0019 (docs/adr/0019-restclient.md)");
}`,
      note: 'Each rule names its ADR in <code>because()</code>, so the build failure points the developer at the reasoning. When an ADR is superseded, the test changes in the same pull request.'
    }
  ],

  related: ['documenting-architecture', 'stakeholder-communication', 'conflict-resolution', 'architecture-governance', 'quality-attributes', 'build-vs-buy']
});
