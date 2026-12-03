SD.register({
  slug: 'documenting-architecture',
  domain: 2,
  title: 'Documenting Architecture',
  examples: 'C4, arc42, Structurizr',
  tagline: 'Write down only what each <b>audience</b> needs, at <b>one level of detail per diagram</b>, and keep it next to the code so it stays <b>true</b>.',
  tldr: {
    problem: 'A software system is made of many parts, and somebody has to know which parts exist and how they talk to each other. In most teams that knowledge sits in people\'s heads and in one wiki diagram drawn two years ago. The boxes do not say what they are, the arrows have no labels, one picture mixes business words with class names, and new joiners learn the system by asking the one person who remembers.',
    idea: 'Use a small, shared way of drawing: <b>C4</b>, which stands for four levels of zoom, <b>C</b>ontext, <b>C</b>ontainers, <b>C</b>omponents and <b>C</b>ode. Give the written part a fixed structure: <b>arc42</b>, a template with 12 named sections, or views chosen per kind of reader as the international standard <b>ISO/IEC/IEEE 42010</b> describes. Record each important decision as an <b>architecture decision record (ADR)</b>: a short note of what was decided and why. Keep the diagrams as <b>text files in the code repository</b>, review them in the same change as the code, and <b>generate</b> part of them from the code.',
    insight: 'A diagram is a simplified picture of the system <i>for one kind of reader</i>. Pick the reader first, then the level of zoom. Documentation that is not reviewed together with the code goes out of date without anyone noticing. Documentation that is generated from the code cannot.',
    numbers: [
      { v: '4', l: 'C4 core diagram levels: context, container, component, code (Simon Brown, c4model.com)' },
      { v: '12', l: 'sections in the arc42 template (Starke & Hruschka, first published 2005)' },
      { v: '4+1', l: 'views in Kruchten\'s model: logical, process, development, physical + scenarios (IEEE Software, 1995)' }
    ]
  },

  intro: {
    what: 'A software system is built from parts: a web app, a mobile app, a service that answers requests, a database, a message queue, and outside services such as a payment provider. The <b>architecture</b> of the system is the answer to three questions: which parts exist, how they talk to each other, and why it was built that way.<br><br><b>Documenting architecture</b> means writing those answers down, so that people who were not in the room can understand the system, change it safely and question it. In practice it is three things: a few <b>diagrams</b>, a short <b>text</b> that follows a known template, and a <b>log of the important decisions</b>.<br><br>The best-known way to draw the diagrams is the <b>C4 model</b>. It has four levels of zoom, and each level is its own diagram:<br>• <b>Level 1, Context</b>: the whole system as one box, with the people who use it and the outside systems it depends on.<br>• <b>Level 2, Containers</b>: the parts that run separately, such as a web app, an application programming interface (API), a database or a queue. Here "container" means "a thing that runs code or stores data". It does not mean a Docker container.<br>• <b>Level 3, Components</b>: the main building blocks inside one container.<br>• <b>Level 4, Code</b>: classes. Almost nobody draws this level by hand.<br><br>Two more tools sit next to the diagrams. <b>arc42</b> is a free template with 12 sections that tells you where each kind of information goes (goals, context, deployment, risks and so on). An <b>architecture decision record (ADR)</b> is a short note about one decision: the situation, what was chosen, and what follows from it. The diagrams show <i>what</i> the system is. The ADRs explain <i>why</i>.<br><br>The main idea has two halves. First, <b>choose the reader, then draw one level of zoom per diagram</b>. A manager needs Level 1. A developer needs Level 2. Putting both on one picture serves neither. Second, <b>keep the diagrams where the code lives</b>. You write each diagram as a text file in a small language made for that one job, called a domain-specific language (DSL). This is <b>diagrams as code</b>. The text file is changed in the same <b>pull request (PR)</b> as the code, which is the proposed change that teammates review before it is merged. An automated build that runs on every change, called <b>continuous integration (CI)</b>, turns the text into pictures and checks them.<br><br>Why this matters: a diagram that is wrong is worse than no diagram, because people trust it. A picture kept outside the code is updated by nobody and reviewed by nobody, so it becomes wrong within months. A diagram that is reviewed with the code, or generated from it, stays true.',
    analogy: {
      icon: '🗺️',
      title: 'Maps at different zoom levels',
      text: 'A road atlas has a country map, a city map and a street map. Each one shows a single scale, has a <b>legend</b>, and you zoom in only where you need detail. Nobody draws motorways and house numbers on the same page. Architecture diagrams work the same way: the context diagram is the country map, the container diagram the city map, the component diagram the street map. Unlike a road map, software changes every week, so the map has to be redrawn from the territory (the code) often.'
    },
    problem: 'A new engineer joins a team that runs <b>twelve services</b>. The only diagram is a whiteboard photo in the wiki. It has unlabelled arrows, a box called "Backend", and <b>two services that no longer exist</b>.<br><br>She cannot tell which box is a database and which is a service. She cannot tell which way data flows, or whether an arrow means a web request or a queued message. She builds her first change against one of the two services that were removed months ago. In the end she spends <b>two weeks</b> asking people what talks to what.<br><br>Nothing was hidden from her. The knowledge was simply never written in a form that a newcomer can read, and the one picture that existed had stopped being true. So the real questions are: <b>how do we describe a system so that each reader finds the level of detail they need, and how do we keep that description correct while the code changes every day?</b>',
    story: [
      {
        stage: 'naive',
        title: 'One big diagram in the wiki',
        text: 'The architect draws everything on one canvas in a drawing tool and pastes the picture into the wiki as a PNG (a common image file format). It looks impressive in the kickoff meeting. <b>This works until the code changes</b>, and until a second kind of reader needs something the one picture does not show.',
        scene: {
          nodes: [
            { id: 'ar', label: 'Architect', sub: 'draws once', kind: 'person', at: [70, 0] },
            { id: 'wk', label: 'Wiki diagram', sub: 'one big PNG', kind: 'external', at: [210, 110] },
            { id: 'rd', label: 'Readers', sub: 'exec · dev · ops', kind: 'person', at: [350, 0] }
          ],
          edges: [{ from: 'ar', to: 'wk' }, { from: 'wk', to: 'rd' }],
          flow: ['ar>wk', 'wk>rd']
        }
      },
      {
        stage: 'breaks',
        title: 'The code moves, the picture does not',
        text: 'Developers change the code every day. Nobody updates the picture, because it is not in the code repository and nobody reviews it. After a few months it is <b>wrong</b>. It was also never right for any one reader: too technical for executives and too vague for engineers. <b>This is the problem: a picture kept outside the code goes out of date silently, and people keep trusting it.</b>',
        scene: {
          nodes: [
            { id: 'ar', label: 'Architect', sub: 'moved on', kind: 'person', at: [70, 0] },
            { id: 'cd', label: 'Code', sub: '300 commits later', kind: 'service', at: [70, 110] },
            { id: 'wk', label: 'Wiki diagram', sub: 'stale', kind: 'external', at: [210, 110] },
            { id: 'rd', label: 'New joiner', sub: 'misled', kind: 'person', at: [350, 110] }
          ],
          edges: [{ from: 'ar', to: 'wk' }, { from: 'wk', to: 'rd' }, { from: 'cd', to: 'wk', dashed: true }],
          flow: ['cd>wk', 'wk>rd'],
          err: ['wk'], warn: ['rd'],
          badges: { wk: ['stale', 'err'], rd: ['asks around', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'A model in the repo, views per reader',
        text: 'The structure is written once as a <b>model as code</b>: a text file, next to the source, that lists every part and every connection. The automated build (CI) draws several small views from it: context for executives, containers for developers, deployment for operations. It fails the build if the code and the model disagree. A change to the picture is <b>reviewed</b> like a change to the code. <b>This is the fix because the documentation now changes in the same step as the code, so it cannot fall behind unnoticed.</b> Choose otherwise only for a throwaway prototype, where a whiteboard photo is enough.',
        scene: {
          nodes: [
            { id: 'cd', label: 'Code + model', sub: 'same repo, same PR', kind: 'service', at: [70, 110] },
            { id: 'ci', label: 'CI', sub: 'render + check', kind: 'compute', at: [210, 110] },
            { id: 'v1', label: 'Context view', sub: 'for execs', kind: 'client', at: [350, 0] },
            { id: 'v2', label: 'Container view', sub: 'for devs', kind: 'client', at: [350, 110] },
            { id: 'v3', label: 'Deploy view', sub: 'for ops', kind: 'client', at: [350, 220] }
          ],
          edges: [{ from: 'cd', to: 'ci' }, { from: 'ci', to: 'v1' }, { from: 'ci', to: 'v2' }, { from: 'ci', to: 'v3' }],
          flow: ['cd>ci', ['ci>v1', 'ci>v2', 'ci>v3']],
          ok: ['ci', 'v2'],
          badges: { ci: ['in sync', 'ok'] }
        }
      }
    ],
    usedBy: ['C4 model (c4model.com)', 'arc42 template', 'Structurizr', 'Mermaid and PlantUML in GitHub / GitLab Markdown', 'Spring Modulith Documenter', 'UK Government Digital Service (docs as code)'],
    whenToUse: [
      'More than one team, or people outside the team, need to understand or change the system',
      'You are onboarding engineers often, or handing a system over to another team or to operations',
      'Decisions are being re-argued because nobody remembers <b>why</b> they were made (pair with <a href="rfcs-adrs.html">RFCs &amp; ADRs</a>)'
    ],
    whenNot: [
      'A throwaway prototype or spike: a whiteboard photo is enough, and that is fine',
      'Writing a 100-page document up front that nobody will maintain: write the few views people actually ask for',
      'Replacing conversation: docs support <a href="stakeholder-communication.html">stakeholder communication</a>, they do not replace it'
    ],
    glossary: [
      { term: 'Architecture', def: 'Which parts a system has, how they talk to each other, and why it was built that way.' },
      { term: 'C4 model', def: 'Simon Brown\'s set of diagrams at four levels of zoom: system context, containers, components and code. Each level is drawn as its own diagram.' },
      { term: 'Level 1 to Level 4 (L1, L2, L3, L4)', def: 'Short names for the four C4 levels: L1 context, L2 containers, L3 components, L4 code.' },
      { term: 'Container (C4)', def: 'A separately runnable or deployable thing that executes code or stores data, such as a web app, an API, a database or a queue; not a Docker container as such.' },
      { term: 'Component (C4)', def: 'A main building block inside one container, for example the checkout logic inside an API application.' },
      { term: 'View / viewpoint', def: 'A view is one diagram or description of the system made for one set of questions (for example, "where does it run?"). The viewpoint is the recipe for making that kind of view. Both words come from ISO/IEC/IEEE 42010.' },
      { term: 'ISO/IEC/IEEE 42010', def: 'The international standard for describing architecture. It is published jointly by the International Organization for Standardization (ISO), the International Electrotechnical Commission (IEC) and the Institute of Electrical and Electronics Engineers (IEEE).' },
      { term: 'arc42', def: 'An open, 12-section template for architecture documentation by Gernot Starke and Peter Hruschka. Each kind of information has a fixed place.' },
      { term: 'Model as code', def: 'One text file that lists every element and every relationship once. Tools draw many diagrams from it, so a rename is a change in one place.' },
      { term: 'Diagrams as code', def: 'Describing diagrams in a text language (Structurizr DSL, Mermaid, PlantUML) kept in version control and turned into pictures by tools.' },
      { term: 'DSL', def: 'Domain-specific language: a small text language made for one job. The Structurizr DSL is a language for describing architecture models.' },
      { term: 'Docs as code', def: 'Writing documentation with the same tools as code: plain text, Git, pull-request review, CI builds.' },
      { term: 'Pull request (PR)', def: 'A proposed change to the repository that teammates read and approve before it is merged.' },
      { term: 'Continuous integration (CI)', def: 'An automated build that runs on every change: it compiles, tests and, here, renders and checks the documentation.' },
      { term: 'Linter', def: 'A tool that checks files against a list of rules and reports every break, for example "this arrow has no label".' },
      { term: 'ADR', def: 'Architecture Decision Record: a short note of one significant decision, its context and its consequences.' },
      { term: 'RFC', def: 'Request for comments (RFC): a written proposal shared for feedback before a decision is made. See the RFCs and ADRs page.' },
      { term: 'Living documentation', def: 'Documentation generated from, or verified against, the running code so that it cannot silently drift.' },
      { term: 'Documentation rot', def: 'Documentation that slowly becomes wrong because the code changed and the document did not.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Audience first</b>: decide who reads it (executive, new joiner, operator, auditor) and what question they bring',
      '<b>One level of abstraction per diagram</b>: zoom in with a new diagram, never by cramming detail into an old one',
      '<b>Every diagram is self-describing</b>: a title with type and scope, a legend, typed elements, labelled arrows',
      '<b>One model, many views</b>: define each element once and render views from it, so renames happen in one place',
      '<b>Docs live with the code</b>: same repo, same pull request, same review',
      '<b>Record the why</b>: decisions go into ADRs that the docs link to; diagrams show the what'
    ],
    nonFunctional: [
      '<b>Accuracy</b>: structural views regenerated or checked in CI on every merge; no view older than one release (target)',
      '<b>Onboarding</b>: a new engineer can draw the container diagram from memory after week one (team goal)',
      '<b>Findability</b>: one entry point per system (README or docs site) reachable in two clicks',
      '<b>Review-ability</b>: diagram changes show up as a readable text diff in the pull request',
      '<b>Effort</b>: keeping docs current costs minutes per change, not a documentation sprint per quarter',
      '<b>Fitness for audience</b>: executives read one page; engineers find protocol and technology on every inter-container arrow'
    ],
    outOfScope: [
      '<b>The boxes-and-lines wiki picture</b>: no legend, no types, unlabelled arrows, meaning only in the author\'s head',
      '<b>Mixed abstraction levels</b>: a class name next to "Payment provider" on the same diagram',
      '<b>Big design document up front</b>: hundreds of pages written once and never read again',
      '<b>Hand-drawn Level 4 (code) diagrams</b>: they are out of date before the review ends; let the code editor, an integrated development environment (IDE), generate them',
      '<b>Documentation as a separate project</b> owned by someone who does not change the code'
    ]
  },

  calculator: {
    intro: 'This estimates <b>how many diagrams you would have to keep up to date</b>, and <b>how many of them are wrong after six months</b>. You describe your estate: how many systems you own, how many separately running parts (C4 "containers") each has, and how often the structure changes. The model then compares two ways of working. In the <b>hand-drawn</b> way every diagram is a separate picture, so one change must be redrawn on every picture that shows it. In the <b>model-as-code</b> way each part is defined once in a text file and the pictures are redrawn by a tool. Look at the last two outputs: the share of diagrams that no longer match the code. One thing to try: drag "Chance a hand-drawn diagram is updated" from 40% up to 90% and see that even a disciplined team still ends up with stale pictures.',
    inputs: [
      { id: 'sys', label: 'Software systems you own', help: 'A system is one product or service as its users see it, for example "the bookstore". Each one needs its own set of diagrams.', min: 1, max: 40, value: 6 },
      { id: 'cont', label: 'Containers per system (apps, databases, queues)', help: 'How many separately running parts one system has. A "container" in C4 is anything that runs code or stores data.', min: 2, max: 30, value: 8 },
      { id: 'pct', label: 'Share of containers that need a component diagram', help: 'Only complicated containers deserve a Level 3 diagram of their insides. Lower means fewer diagrams to maintain.', min: 0, max: 100, value: 25, unit: '%' },
      { id: 'extra', label: 'Extra views per system (runtime flows and deployment)', help: 'A dynamic view shows the steps of one flow, such as "place an order". A deployment view shows which machines each part runs on.', min: 0, max: 10, value: 3 },
      { id: 'chg', label: 'Structural changes per month (new service, new dependency…)', help: 'How often the shape of the system changes, across all your systems. Each one makes some diagrams wrong until they are updated.', min: 1, max: 100, value: 12 },
      { id: 'upd', label: 'Chance a hand-drawn diagram is updated when the code changes', help: 'How reliably people remember to redraw a picture after a change. Higher is better. 40% is a typical honest guess.', min: 0, max: 100, value: 40, unit: '%' }
    ],
    outputs: [
      { label: 'Core C4 diagrams (context + container + the chosen component diagrams)', help: 'One context and one container diagram per system, plus a component diagram for each complicated container.', f: (v) => Math.round(v.sys * (2 + v.cont * v.pct / 100)) },
      { label: 'All views, including runtime flows and deployment', help: 'The total number of pictures somebody must keep true. Fewer is easier.', f: (v) => Math.round(v.sys * (2 + v.cont * v.pct / 100 + v.extra)) },
      { label: 'Hand-drawn: picture edits per month (each change appears on about 2.5 views)', help: 'The same service appears on several pictures, so one change means several redraws. Lower is better.', f: (v) => Math.round(v.chg * 2.5) },
      { label: 'Model as code: edits per month (each part is defined once)', help: 'One change is one edit to the text model, and the tool redraws every view. Lower is better.', f: (v) => v.chg },
      { label: 'Hand-drawn views that are out of date after 6 months', help: 'The share of pictures that no longer match the code. Lower is better. A reader cannot tell which ones are wrong.', fmt: 'pct', f: (v) => { const D = v.sys * (2 + v.cont * v.pct / 100 + v.extra); const hits = v.chg * 6 * 2.5 / D; return 1 - Math.exp(-hits * (1 - v.upd / 100)); } },
      { label: 'Generated structure views that are out of date after 6 months', help: 'Always 0%, because a tool redraws them from the code on every build. This covers structure only, not the reasons behind it.', fmt: 'pct', f: () => 0 }
    ],
    note: '<b>How the numbers are worked out.</b> The diagram counts follow C4 practice: one context and one container view per system, a component view only for complicated containers, plus a few runtime-flow (dynamic) and deployment views. Each structural change is assumed to appear on about 2.5 views. That figure and the update chance are <em>estimates</em>, so measure your own. For staleness, the model assumes changes land on views at random (a <em>Poisson</em> process, the standard model for random independent events). A view stays correct only if every change that touched it was also drawn on it, which gives: stale = 1 − e<sup>−hits × (1 − p)</sup>, where "hits" is the number of changes that touched the view and p is the update chance. <b>What to notice:</b> the hand-drawn number climbs towards 100% as months pass, even with a careful team, because one missed update is enough to make a picture wrong. Generated views are "0% stale" only for what the generator can see (the module structure). The context, the intent and the decisions still need people.'
  },

  api: [
    { m: 'DOC', p: 'docs/architecture/README (arc42 lite)', d: 'Goals and quality goals, constraints, context and scope, solution strategy, building blocks, runtime, deployment, crosscutting concepts, decisions, quality requirements, risks, glossary: the <b>12 arc42 sections</b>, each allowed to be one paragraph or "n/a".' },
    { m: 'YAML', p: 'workspace.dsl (Structurizr)', d: 'The single <b>model</b>: people, software systems, containers, components and relationships with technology. <code>views</code> select what to show for each audience; styles give every diagram the same legend.' },
    { m: 'DOC', p: 'Diagram set per system', d: 'Level 1 (L1) context for everyone, Level 2 (L2) containers for engineers and operations, Level 3 (L3) components for complex containers only, plus <b>dynamic</b> views for 2–3 key flows and a <b>deployment</b> view per environment. No hand-drawn Level 4 (L4) code diagrams.' },
    { m: 'ADR', p: 'docs/adr/NNNN-title.md', d: 'One decision per file: status, context, decision, consequences (Nygard, 2011). The architecture docs link to ADRs instead of repeating the rationale. See <a href="rfcs-adrs.html">RFCs &amp; ADRs</a>.' },
    { m: 'POLICY', p: 'Diagram review checklist', d: 'Title with type and scope, key/legend, every element named and typed, technology on containers, every arrow labelled with intent and protocol, one abstraction level. Used in PR review.' },
    { m: 'YAML', p: 'CI docs job', d: 'Turns the DSL and Mermaid text into SVG (scalable vector graphics, an image format that stays sharp at any size), runs the generator tests (e.g. Spring Modulith <code>verify()</code> + <code>Documenter</code>), checks links, publishes the docs site on merge.' },
  ],
  dataModel: [
    { name: 'element', store: 'Architecture model (workspace.dsl)', fields: [['id', 'identifier', 'pk'], ['kind', 'person | softwareSystem | container | component'], ['name', 'text'], ['technology', 'text'], ['parent_id', 'identifier', 'fk'], ['owner_team', 'text', 'idx']], note: 'Defined once. Views refer to elements; they never copy them.' },
    { name: 'relationship', store: 'Architecture model', fields: [['source_id', 'identifier', 'pk'], ['destination_id', 'identifier', 'pk'], ['description', 'text'], ['technology', 'text']], note: 'Description = intent ("Publishes OrderPlaced"), technology = protocol, for example the Advanced Message Queuing Protocol (AMQP). Both are mandatory in review.' },
    { name: 'view', store: 'Architecture model', fields: [['key', 'text', 'pk'], ['type', 'context | container | component | dynamic | deployment'], ['scope_id', 'identifier', 'fk'], ['audience', 'exec | dev | ops'], ['last_rendered', 'timestamp', 'idx']], note: 'Pick the audience before the layout. A view with no audience is a candidate for deletion.' },
    { name: 'adr', store: 'docs/adr/*.md', fields: [['number', 'int', 'pk'], ['title', 'text'], ['status', 'proposed | accepted | superseded'], ['superseded_by', 'int', 'fk'], ['date', 'date', 'idx']], note: 'Immutable once accepted; you supersede, you do not edit.' }
  ],

  architecture: {
    title: 'Architecture docs as a pipeline',
    nodes: [
      { id: 'arch', label: 'Architect', sub: 'owns the model', kind: 'person', wide: [100, 40], tall: [70, 0], tip: 'Curates the model, the context view and the arc42 text. Does not draw every diagram by hand.' },
      { id: 'wiki', label: 'Wiki picture', sub: 'boxes and lines', kind: 'external', wide: [290, 40], tall: [70, 220], tip: 'The anti-pattern: drawn once, outside version control, nobody reviews it.' },
      { id: 'dev', label: 'Developers', sub: 'change code daily', kind: 'team', wide: [480, 40], tall: [350, 0], tip: 'The people who know when the structure changes. Docs must be on their path, in their PRs.' },
      { id: 'model', label: 'workspace.dsl', sub: 'model as code', kind: 'store', wide: [100, 150], tall: [70, 110], tip: 'Structurizr DSL: elements and relationships defined once; views for each audience.' },
      { id: 'adr', label: 'ADRs', sub: 'docs/adr/*.md', kind: 'store', wide: [290, 150], tall: [210, 110], tip: 'Why the structure is what it is. Linked from the docs, never duplicated.' },
      { id: 'code', label: 'Application code', sub: 'modules + tests', kind: 'service', wide: [480, 150], tall: [350, 110], tip: 'The territory. Generators read it; verification tests compare it with the intended structure.' },
      { id: 'ci', label: 'CI docs job', sub: 'render · verify · lint', kind: 'compute', wide: [480, 260], tall: [210, 330], tip: 'Renders DSL / Mermaid / PlantUML to SVG, runs generator tests, fails on broken rules.' },
      { id: 'gen', label: 'Generator', sub: 'Modulith Documenter', kind: 'compute', wide: [670, 260], tall: [350, 220], tip: 'Generates component diagrams and module canvases from the code itself: living documentation.' },
      { id: 'site', label: 'Docs site', sub: 'one entry point', kind: 'client', wide: [480, 370], tall: [210, 440], tip: 'Published on merge. One URL per system.' },
      { id: 'exec', label: 'Executive', sub: 'reads L1 context', kind: 'person', wide: [290, 370], tall: [70, 550], tip: 'Wants scope, users, external dependencies, risks. One page.' },
      { id: 'nj', label: 'New joiner', sub: 'reads L2 + ADRs', kind: 'person', wide: [670, 370], tall: [210, 550], tip: 'Wants containers, technologies, protocols, and the reasons behind them.' },
      { id: 'ops', label: 'Operator / SRE', sub: 'reads deployment', kind: 'person', wide: [870, 260], tall: [350, 550], tip: 'The person who keeps the system running, often called a site reliability engineer (SRE). Wants deployment nodes, environments, dependencies and failure paths.' }
    ],
    edges: [
      { from: 'arch', to: 'model' },
      { from: 'arch', to: 'wiki', dashed: true, bend: 0.3 },
      { from: 'dev', to: 'code' },
      { from: 'dev', to: 'adr' },
      { from: 'model', to: 'ci' },
      { from: 'adr', to: 'ci' },
      { from: 'code', to: 'gen' },
      { from: 'gen', to: 'ci' },
      { from: 'ci', to: 'site', label: 'publish' },
      { from: 'site', to: 'exec' },
      { from: 'site', to: 'nj' },
      { from: 'site', to: 'ops' },
      { from: 'wiki', to: 'exec', dashed: true, bend: 0.35 }
    ]
  },

  scenarios: [
    {
      id: 'zoom', title: 'One model, a different diagram for each reader', tone: 'info',
      steps: [
        { text: 'The architect writes down each person, system and container <b>once</b> in a text file, <code>workspace.dsl</code>. Every connection also says which technology it uses. This file is the <b>model</b>: the single list of what exists.', status: 'correct', flow: ['arch>model'], badges: { model: '1 model' } },
        { text: 'The automated build (CI) draws <b>several views</b> from that one model: a context view, a container view, and a deployment view for each environment. Nobody draws them by hand.', status: 'correct', flow: ['model>ci', 'ci>site'], ok: ['ci'] },
        { text: 'The <b>executive</b> gets Level 1 (context): the system as one box, its users and the outside systems it needs. No technology names and no internals, because this reader does not need them.', status: 'correct', flow: ['site>exec'], badges: { exec: 'L1' } },
        { text: 'The <b>new joiner</b> gets Level 2 (containers) plus the decision records (ADRs): the running parts, the protocols between them, and why the team chose Postgres and not Mongo. The <b>operator</b> gets the deployment view: what runs where.', status: 'correct', flow: [['site>nj', 'site>ops']], badges: { nj: 'L2 + ADR', ops: 'deploy' }, tone: 'ok' },
        { text: '<b>This is the right way to serve several kinds of reader.</b> Each one sees a single level of zoom, and all the views agree because they come from one model. <b>Choose it</b> whenever more than one kind of person reads your documentation. One picture for everybody is only acceptable for a short-lived prototype.', status: 'choose', nodes: ['model', 'site'], ok: ['model', 'site'], badges: { site: ['a view per reader', 'ok'] } }
      ]
    },
    {
      id: 'pr', title: 'Adding a service: the diagram changes in the same review', tone: 'ok',
      steps: [
        { text: 'A developer adds a <b>recommendations service</b>. In the same pull request (PR) she adds two lines to the model file and an ADR that explains the choice.', status: 'correct', flow: [['dev>code', 'dev>adr']], badges: { dev: 'one PR' } },
        { text: 'Reviewers see the diagram change as a <b>text difference</b>: one new line, <code>web -> recs "Gets suggestions" "HTTPS"</code>. They can read it, question it and approve it, exactly like code. A changed image file would show them nothing useful.', status: 'correct', nodes: ['model', 'adr'], ok: ['model'] },
        { text: 'CI draws the new views. It also runs a <b>verification test</b> that compares the code with the intended structure, and a documentation linter: a rule checker that fails if an arrow has no label or a container has no technology.', flow: ['model>ci', 'code>gen', 'gen>ci'], ok: ['ci', 'gen'] },
        { text: 'When the change is merged, the documentation site updates by itself. The diagram is <b>never older than the main branch</b> of the code.', status: 'correct', flow: ['ci>site'], ok: ['site'], badges: { site: ['in sync', 'ok'] }, tone: 'ok' },
        { text: '<b>This is the right process.</b> The documentation changes in the same step as the code, so there is no later "update the docs" task to forget. The cost is small: a few extra lines per structural change. <b>Choose it for every system that will live longer than a few weeks.</b>', status: 'choose', nodes: ['dev', 'model', 'ci'], badges: { ci: ['same PR', 'ok'] } }
      ]
    },
    {
      id: 'rot', title: 'What goes wrong: the old picture in the wiki', tone: 'err',
      steps: [
        { text: 'Two years ago the architect drew the system in a drawing tool and pasted the image into the wiki. It is <b>not in the code repository</b> and not part of any review. So far nothing looks wrong.', status: 'problem', flow: ['arch>wiki'], warn: ['wiki'] },
        { text: 'Since then developers have split one service in two, retired another, and moved from REST (request-and-reply HTTP APIs) to events sent through a queue. The <b>code changed 300 times</b>. The picture never did. This is called <b>documentation rot</b>.', status: 'problem', flow: ['dev>code'], err: ['wiki'], badges: { wiki: ['stale', 'err'] } },
        { text: 'A new joiner and an executive both read the old picture, and both trust it. One builds on a service that no longer exists. The other shows the wrong dependency to the board. <b>A wrong diagram does more harm than a missing one</b>, because nothing on it says it is wrong.', status: 'wrong', flow: ['wiki>exec'], nodes: ['nj'], err: ['exec'], warn: ['nj'], badges: { exec: ['wrong slide', 'err'] }, tone: 'err' },
        { text: 'The fix: move the structure into a <b>model in the repository</b>, generate what can be generated from the code, and delete the wiki picture (or stamp it "historical").', status: 'fix', flow: ['arch>model', 'model>ci'], ok: ['model'], hidden: [] },
        { text: '<b>A hand-drawn picture outside the repository is fine for a workshop or a one-week experiment</b>, when you throw it away afterwards. <b>It is the wrong choice as the lasting description of a system</b>: nobody owns it, nobody reviews it, and nobody can tell when it stopped being true.', status: 'choose', nodes: ['wiki', 'model'], err: ['wiki'], ok: ['model'], badges: { wiki: ['throw away', 'err'], model: ['keep', 'ok'] } }
      ]
    },
    {
      id: 'gen', title: 'Diagrams generated from the code catch a broken rule', tone: 'warn',
      steps: [
        { text: 'The intended design says: the <b>orders</b> module may use the <b>inventory</b> module only through its public interface. That rule is written into the code as module boundaries, so a tool can check it.', nodes: ['code'], badges: { code: 'modules' } },
        { text: 'A rushed change makes orders call an <b>internal</b> inventory class directly. The code still compiles and the feature still works. A hand-drawn diagram would keep showing the clean design, and nobody would notice the difference.', status: 'problem', flow: ['dev>code'], warn: ['code'], badges: { code: ['boundary broken', 'warn'] } },
        { text: 'A Spring Modulith test calls <code>verify()</code> before it generates the diagrams. The build <b>fails</b> and names the forbidden dependency. The failure is the system working as intended: the difference between design and code is caught on the day it appears.', status: 'correct', flow: ['code>gen', 'gen>ci'], err: ['ci'], badges: { ci: ['fails', 'err'] }, tone: 'err' },
        { text: 'The developer fixes the dependency. The component diagram and the per-module summary table (the "module canvas") are generated again and published. The documentation and the code agree because one is produced from the other.', status: 'fix', flow: ['gen>ci', 'ci>site'], ok: ['ci', 'site', 'gen'], tone: 'ok' },
        { text: 'This is <b>living documentation</b>. <b>Choose generated diagrams</b> for the detailed levels (components and code), which change too often to draw by hand. <b>Do not rely on them alone</b>: a generator sees only the code. It cannot show the users, the outside systems or the reasons, so keep a hand-written context view and ADRs next to it.', status: 'choose', nodes: ['gen', 'adr', 'model'], badges: { gen: ['structure only', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Many teams: 40 systems and 300 diagrams', tone: 'warn',
      steps: [
        { text: 'The company grows to 40 systems. Each team draws its own diagrams in its own style. The same payment system now appears in <b>11 different shapes and names</b>, so a reader cannot tell whether two boxes are the same thing.', status: 'problem', nodes: ['model', 'wiki'], warn: ['model', 'wiki'], badges: { model: ['300 views', 'warn'] }, tone: 'warn' },
        { text: 'Fix, part 1: each team owns one model file (a <b>workspace</b>) for its own systems. A <b>system landscape</b> view, which shows all systems together, is assembled from all the workspaces. Names and owners now come from one place.', status: 'fix', flow: ['arch>model', 'dev>code'], ok: ['model'] },
        { text: 'Fix, part 2: a <b>shared style and checklist</b> (the same legend, the same element types everywhere). The linter in CI enforces it on every change. No review board has to meet.', status: 'fix', flow: ['model>ci'], ok: ['ci'], badges: { ci: 'lint' } },
        { text: 'Readers now move from landscape to context to container across all teams and see <b>one notation</b> the whole way.', status: 'correct', flow: ['ci>site', ['site>exec', 'site>nj']], ok: ['site'], tone: 'ok' },
        { text: '<b>Choose automated checks over a review meeting</b> once you have more than a handful of teams. A checker runs on every change and never gets tired. A meeting covers only the diagrams somebody remembered to bring (see <i>architecture governance</i>). A single team does not need this yet: a shared checklist is enough.', status: 'choose', nodes: ['ci', 'model'], badges: { ci: ['rules, not meetings', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask two questions before you write anything: <b>who will read this, and how often does the thing it describes change?</b> The reader decides the level of zoom. The rate of change decides whether a person or a tool should draw it. Most teams end up using several of the choices below together.', status: 'choose', nodes: ['exec', 'nj', 'ops'], badges: { nj: ['reader first', 'info'] } },
        { text: '<b>The default: a C4 model as code, in the repository, reviewed in the same pull request.</b> Choose it when more than one team or more than one kind of reader needs the system explained. Draw Level 1 and Level 2 for every system, and Level 3 only for complicated containers.', status: 'correct', flow: ['arch>model', 'model>ci', 'ci>site'], ok: ['model', 'ci', 'site'], badges: { model: ['default', 'ok'] }, tone: 'ok' },
        { text: '<b>Generated from the code:</b> choose it for the detailed levels (components and code) in a codebase with clear module boundaries. It is always accurate. Never use it alone, because it cannot show users, outside systems or reasons.', status: 'correct', flow: ['code>gen', 'gen>ci'], ok: ['gen'], badges: { gen: ['for L3 and L4', 'ok'] }, tone: 'ok' },
        { text: '<b>The full arc42 template (all 12 sections):</b> choose it for regulated work, for systems that will live many years, or when you hand a system to another organisation. Auditors and operators need the sections on quality goals, deployment and risks. The cost is upkeep: long text goes out of date, so keep each section short.', status: 'tradeoff', nodes: ['site', 'ops', 'adr'], badges: { ops: ['needs deployment + risks', 'info'] } },
        { text: '<b>A hand-drawn picture in the wiki:</b> use it only for a workshop or a short experiment, then throw it away. <b>Never</b> keep it as the lasting description of a system, never mix levels of zoom on one diagram, and never record what was built without recording why.', status: 'wrong', nodes: ['wiki'], err: ['wiki'], badges: { wiki: ['short-lived only', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You lead a product group with 6 systems and 8 teams, and you are choosing how it documents its architecture. Pick one option in each row, then read the diagram, the meters and the verdict below it. A green bar is good and a red bar is bad. Drag <b>Months since written</b> to the right to watch each approach age: some stay true, some decay quickly. The numbers are <em>illustrative</em> and come from the same staleness model as <b>Model it</b>.',
    meterHelp: {
      'Accuracy after N months': 'The share of diagrams that still match the code after the number of months you chose. Higher is better.',
      'Authoring + upkeep effort': 'How much work it takes to write the documentation and keep it current. Low effort is better, so a longer green bar means less work.',
      'Fit for main audience': 'How well this kind of documentation answers the questions of the reader you picked. Higher is better.',
      'Onboarding speed': 'How quickly a newcomer can understand the system from these documents. It needs both a good fit and accurate content. Higher is better.',
      'Review-ability of changes': 'How easily a teammate can see and question a change to the documentation. Text files show a readable difference; image files do not. Higher is better.',
      'Views to maintain (6 systems)': 'How many separate diagrams exist for the 6 systems. Fewer is less work, but one single picture cannot serve every reader.'
    },
    diagram: {
      title: 'From source of truth to reader',
      nodes: [
        { id: 'au', label: 'Author', sub: 'architect / dev', kind: 'person', wide: [100, 90], tall: [70, 0], tip: 'Who writes or changes the docs.' },
        { id: 'wiki', label: 'Wiki page', sub: 'drawing tool PNG', kind: 'external', wide: [300, 40], tall: [210, 110], tip: 'Boxes and lines, outside the repo.' },
        { id: 'dsl', label: 'Model as code', sub: 'Structurizr DSL', kind: 'store', wide: [300, 150], tall: [70, 110], tip: 'C4 model in the repo.' },
        { id: 'tpl', label: 'arc42 document', sub: '12 sections', kind: 'store', wide: [300, 260], tall: [350, 110], tip: 'Full arc42 text with embedded views.' },
        { id: 'code', label: 'Code', sub: 'modules', kind: 'service', wide: [100, 260], tall: [350, 330], tip: 'The territory.' },
        { id: 'gen', label: 'Generator', sub: 'from code', kind: 'compute', wide: [500, 260], tall: [350, 220], tip: 'Generates structure views from the code.' },
        { id: 'ci', label: 'CI + review', sub: 'render · lint', kind: 'compute', wide: [500, 150], tall: [210, 220], tip: 'Review in PRs, render on merge.' },
        { id: 'site', label: 'Docs site', sub: 'published views', kind: 'client', wide: [700, 150], tall: [210, 330], tip: 'One entry point per system.' },
        { id: 'rd', label: 'Reader', sub: 'audience', kind: 'person', wide: [890, 150], tall: [210, 440], tip: 'The chosen audience.' }
      ],
      edges: [
        { from: 'au', to: 'wiki' }, { from: 'au', to: 'dsl' }, { from: 'au', to: 'tpl' }, { from: 'code', to: 'gen' },
        { from: 'dsl', to: 'ci' }, { from: 'tpl', to: 'ci' }, { from: 'gen', to: 'ci' }, { from: 'ci', to: 'site' }, { from: 'site', to: 'rd' },
        { from: 'wiki', to: 'rd', dashed: true, bend: -0.25 }
      ]
    },
    controls: [
      { id: 'ap', label: 'How the documentation is made', hint: 'The main choice: where the diagrams live and who or what draws them.', type: 'seg', value: 'c4', options: [
        { v: 'wiki', l: 'One picture in the wiki', hint: 'Boxes and lines drawn by hand in a drawing tool and pasted into a wiki page. No setup at all. No shared notation and no review, so it goes out of date fast.' }, { v: 'c4', l: 'C4 model as code', hint: 'The four C4 levels written as text in the repository; a tool draws the pictures. One level of zoom per reader and readable changes. It still needs people to update the text.' }, { v: 'gen', l: 'Generated from code', hint: 'A tool reads the code and draws the structure. Always accurate. It shows only what the code knows: no users, no outside systems, no reasons.' }, { v: 'arc42', l: 'Full arc42 document', hint: 'All 12 sections of the arc42 template with diagrams inside. A place for everything, which suits audits and operations. Heavy to write, and long text goes out of date.' }] },
      { id: 'aud', label: 'Who mainly reads it', hint: 'Different readers bring different questions, so the same document can fit one reader well and another badly.', type: 'seg', value: 'nj', options: [
        { v: 'exec', l: 'Executive', hint: 'A manager who decides on budget and risk. Wants one page: what the system does, for whom, and what it depends on. No technology names.' }, { v: 'nj', l: 'New joiner', hint: 'An engineer new to the team. Wants the running parts, the technologies, the protocols and the reasons behind them.' }, { v: 'ops', l: 'Operations', hint: 'The people who keep it running. Want to know what runs where, what depends on what, and what happens when a part fails.' }] },
      { id: 'pr', label: 'Is the documentation changed in the same pull request as the code?', hint: 'A pull request (PR) is the reviewed change to the code. This decides whether anyone checks the documentation when the code changes.', type: 'seg', value: 'yes', options: [
        { v: 'yes', l: 'Yes, same pull request', hint: 'Reviewers see the code change and the documentation change together. Slightly more work per change, and far fewer forgotten updates.' }, { v: 'no', l: 'No, updated separately', hint: 'Someone is meant to update the documentation later. Less work today. In practice "later" often never comes, so the documentation falls behind.' }] },
      { id: 'mon', label: 'Months since written', hint: 'How long ago the documentation was written. Drag right to see how much of it is still true as the code keeps changing.', type: 'range', min: 0, max: 24, step: 1, value: 6, unit: 'months' }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      // update probability per change (estimates) → staleness via Poisson: hits/month on a given view ≈ 0.5
      let p = { wiki: 0.25, c4: 0.7, gen: 0.97, arc42: 0.45 }[s.ap];
      if (s.pr === 'yes' && s.ap !== 'gen') p = Math.min(0.95, p + 0.2);
      if (s.pr === 'no' && s.ap === 'c4') p -= 0.25;
      const hits = 0.5 * s.mon;
      const accuracy = Math.exp(-hits * (1 - p));
      const effort = { wiki: 0.35, c4: 0.45, gen: 0.3, arc42: 0.85 }[s.ap] + (s.pr === 'yes' ? 0.05 : 0);          // 1 = heavy
      // fit: how well the approach serves the chosen audience
      const fit = {
        wiki: { exec: 0.55, nj: 0.35, ops: 0.3 },
        c4: { exec: 0.85, nj: 0.85, ops: 0.65 },
        gen: { exec: 0.2, nj: 0.6, ops: 0.35 },
        arc42: { exec: 0.6, nj: 0.8, ops: 0.85 }
      }[s.ap][s.aud];
      const onboarding = clamp(fit * (0.4 + 0.6 * accuracy));
      const review = { wiki: 0.1, c4: 0.85, gen: 0.7, arc42: 0.5 }[s.ap] * (s.pr === 'yes' ? 1 : 0.5);
      const views = { wiki: 1, c4: 6 * 3 + 6 * 3, gen: 6 * 4, arc42: 6 * 6 }[s.ap];
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Accuracy after ' + 'N months', v: Math.round(accuracy * 100) + '% of views true', s: accuracy, hint: s.mon + ' months, estimate' },
        { k: 'Authoring + upkeep effort', v: lvl(effort), s: clamp(1 - effort) },
        { k: 'Fit for main audience', v: lvl(fit), s: fit },
        { k: 'Onboarding speed', v: lvl(onboarding), s: onboarding, hint: 'fit × accuracy' },
        { k: 'Review-ability of changes', v: lvl(review), s: clamp(review), hint: s.ap === 'wiki' ? 'binary PNG' : 'text diff' },
        { k: 'Views to maintain (6 systems)', v: '≈ ' + views, s: views > 30 ? 0.4 : 0.75, hint: s.ap === 'gen' ? 'generated' : 'by hand or DSL' }
      ];
      const notes = [];
      if (s.ap === 'wiki') notes.push('A single picture with no legend (the key that explains shapes and colours) means each reader guesses what the notation means. After ' + s.mon + ' months there is about a <b>' + Math.round((1 - accuracy) * 100) + '%</b> chance that it is wrong (model estimate).');
      if (s.ap === 'c4') notes.push('The C4 levels give each reader one level of zoom. The model file defines each element once, so a rename is a one-line change.');
      if (s.ap === 'gen') notes.push('Generated views are always true to the code, but they show only what the code knows: <b>no users, no outside systems, no "why"</b>. Pair them with a hand-written context view and decision records (ADRs).');
      if (s.ap === 'arc42') notes.push('arc42 has a slot for everything (quality goals, risks, glossary), which auditors and operators value. Keep the sections short, or they go out of date like any long document.');
      if (s.aud === 'exec') notes.push('Executives need <b>Level 1</b> (context): scope, users, outside dependencies and the top risks. One page, no technology names.');
      if (s.aud === 'ops') notes.push('Operators need <b>deployment</b> views (what runs where) and <b>dynamic</b> views (the steps of a flow, and what happens on failure). The core C4 views alone are not enough for them.');
      if (s.pr === 'no') notes.push('Documentation that is changed outside the pull request is reviewed by nobody, so it falls behind as fast as the code moves.');
      let verdict;
      if (s.ap === 'wiki' && s.mon >= 6) verdict = '❌ <b>Bad for any system people depend on.</b> After this many months the picture is probably wrong, and with no legend each reader reads it differently. <b>To fix it:</b> choose "C4 model as code" so the structure lives in the repository, and review it in the same pull request.';
      else if (s.ap === 'wiki') verdict = '⚠ <b>Acceptable only for a short experiment or a workshop.</b> A fresh hand-drawn picture is still roughly true. It will be wrong as soon as the code moves, so do not keep it. <b>To fix it for a lasting system:</b> choose "C4 model as code".';
      else if (s.ap === 'gen' && s.aud === 'exec') verdict = '⚠ <b>Accurate, but wrong for this reader.</b> A generated module graph answers "what calls what". An executive asks "what does this system do, and for whom". <b>To fix it:</b> add a hand-written context view (choose "C4 model as code"), or change the reader to an engineer.';
      else if (s.ap === 'arc42' && s.aud === 'exec') verdict = '⚠ <b>Too much for this reader.</b> A full 12-section document is good for audits and operations, and an executive will not read it. <b>To fix it:</b> give executives only sections 1 and 3 (goals and context), or choose "C4 model as code" and send the Level 1 view.';
      else if (s.pr === 'no') verdict = '⚠ <b>Good format, bad process.</b> The documents are the right kind, but nobody checks them when the code changes, so their accuracy falls month by month. <b>To fix it:</b> set the pull request row to "Yes, same pull request".';
      else if (s.ap === 'c4' && s.aud !== 'ops') verdict = '✅ <b>Good: the strong default for product teams.</b> C4 views drawn from one model and reviewed with the code serve both executives (Level 1) and engineers (Level 2). The cost is a little upkeep on every structural change.';
      else if (s.ap === 'arc42' && s.aud === 'ops') verdict = '✅ <b>Good for operations, audits and handovers.</b> The arc42 sections on deployment, cross-cutting concepts and risks are what operators ask for. The cost is the effort to write it and keep it short.';
      else verdict = '👍 <b>Workable, with a gap for this reader.</b> The approach is sound, but it does not include everything this reader needs. <b>To improve it:</b> add deployment and runtime-flow views for operations, or a context view for executives.';
      const hide = { wiki: ['dsl', 'tpl', 'gen', 'ci', 'site'], c4: ['wiki', 'tpl', 'gen'], gen: ['wiki', 'dsl', 'tpl'], arc42: ['wiki', 'gen'] }[s.ap];
      const flow = { wiki: ['au>wiki', 'wiki>rd'], c4: ['au>dsl', 'dsl>ci', 'ci>site', 'site>rd'], gen: ['code>gen', 'gen>ci', 'ci>site', 'site>rd'], arc42: ['au>tpl', 'tpl>ci', 'ci>site', 'site>rd'] }[s.ap];
      const audL = { exec: { label: 'Executive', sub: 'wants L1 context' }, nj: { label: 'New joiner', sub: 'wants L2 + ADRs' }, ops: { label: 'Operations', sub: 'wants deployment' } }[s.aud];
      return {
        metrics, verdict, notes, hide, flow,
        labels: { rd: audL, ci: { label: s.pr === 'yes' ? 'CI + PR review' : 'CI only', sub: s.pr === 'yes' ? 'render · lint · review' : 'nobody reviews' } },
        err: s.ap === 'wiki' && s.mon >= 6 ? ['wiki'] : [],
        warn: (s.pr === 'no' ? ['ci'] : []).concat(fit < 0.45 ? ['rd'] : []),
        ok: accuracy > 0.8 ? ['site'] : [],
        badges: { rd: [Math.round(accuracy * 100) + '% true', accuracy > 0.8 ? 'ok' : accuracy > 0.5 ? 'warn' : 'err'] }
      };
    }
  },

  widget: {
    title: 'Zoom through C4 levels, then lint a bad diagram',
    caption: 'You are looking at one sample system, an online bookstore, drawn the C4 way at three levels of zoom: <b>Level 1</b> (context: the system and its neighbours), <b>Level 2</b> (containers: the running parts) and <b>Level 3</b> (components inside the API). Try this order. First tap the box marked <b>⊕</b> to zoom in, and notice that each level shows only one kind of thing. Then press <b>Show the bad version</b>: the same system drawn the way a whiteboard photo usually looks. A checker (a "linter") tests it against seven review rules: title, legend, element types, technology, labelled arrows, protocols, one level of zoom. Every failed rule is marked in red on the picture and listed below it with the reason. Press the button again to see the correct version pass all seven. The log tells you after each action whether what you see is good practice or a mistake.'
  },

  realWorld: {
    intro: 'From a 1995 IEEE paper to diagrams generated by a Spring test. Every item links to its source.',
    timeline: [
      { when: '1995', who: 'Philippe Kruchten', title: '"Architectural Blueprints: The 4+1 View Model of Software Architecture"', text: 'In <i>IEEE Software</i> 12(6), Kruchten described architecture with several <b>concurrent views</b>: logical, process, development and physical, tied together by a fifth set of <b>scenarios</b> (the "+1"). Each view serves different stakeholders, and the model is notation-agnostic.', src: 0 },
      { when: '2005', who: 'Gernot Starke, Peter Hruschka', title: 'arc42 template published', text: 'An open-source template with <b>12 sections</b>, from introduction and goals through context, building blocks, runtime and deployment views, crosscutting concepts and decisions, to quality requirements, risks and a glossary. Each kind of information gets a fixed place.', src: 1 },
      { when: '2011', who: 'Michael Nygard', title: '"Documenting Architecture Decisions"', text: 'Proposed short <b>Architecture Decision Records</b> kept in the repository: title, status, context, decision, consequences, and only for architecturally significant decisions. Fowler credits the post with coining the term.', src: 2 },
      { when: '2011 / 2022', who: 'ISO/IEC/IEEE 42010', title: 'Views, viewpoints and stakeholders, standardised', text: 'The standard separates the <b>architecture</b> of a system from its <b>architecture description</b>, and describes how stakeholders\' concerns are framed by viewpoints and addressed by views. The 2022 edition replaced the 2011 one and also covers architecture frameworks and description languages.', src: 3 },
      { when: '2018', who: 'Simon Brown', title: 'The C4 model, explained on InfoQ', text: 'Brown described <b>context, containers, components and code</b> as a hierarchy of maps, plus supplementary landscape, dynamic and deployment diagrams. The model is <b>notation independent</b> and tooling independent: what matters is a shared set of abstractions.', src: 4 },
      { when: 'Ongoing', who: 'c4model.com', title: 'Notation guidance and a review checklist', text: 'Every diagram should have a <b>key/legend</b>; every line should be labelled consistently with its direction and intent, ideally avoiding single words like "Uses"; relationships between containers should name the technology or protocol. The checklist asks for a title, a diagram type and scope, and a name for every element.', src: 5 },
      { when: '2020s', who: 'Thoughtworks Technology Radar', title: 'Diagrams as code', text: 'The Radar describes the growing set of tools for writing architecture diagrams <b>as code</b>, so that they live in version control, can be diffed and reviewed, and stay close to the system they describe.', src: 6 },
      { when: '2022 →', who: 'Spring Modulith', title: 'Documentation generated from the code', text: 'The <code>Documenter</code> takes an <code>ApplicationModules</code> model of the code and writes <b>C4 or UML component diagrams</b> (PlantUML) and an <b>Application Module Canvas</b> per module. Typically run in a test, so the diagrams are regenerated on every build.', src: 7 },
      { when: 'Current', who: 'Mermaid', title: 'C4 diagrams in Markdown, marked experimental', text: 'Mermaid supports C4 context, container, component, dynamic and deployment diagrams with a PlantUML-compatible syntax, but its docs say the C4 diagram is <b>experimental</b> and the syntax may change. Structurizr DSL remains the reference model-based tool.', src: 8 }
    ],
    lessons: [
      'The idea that one architecture needs <b>several views for several stakeholders</b> is 30 years old (4+1, then 42010). C4 and arc42 are practical, lightweight ways to apply it.',
      'Notation matters less than <b>consistency</b>: a legend, typed elements and labelled arrows fix most diagram confusion.',
      'Keep the <b>why</b> (ADRs) separate from the <b>what</b> (views), and link them.',
      'Docs that are reviewed in pull requests, or generated from code, are the only kind that stay true without heroics.'
    ],
    sources: [
      { title: 'Architectural Blueprints: The "4+1" View Model of Software Architecture (Kruchten, IEEE Software 12(6), 1995)', url: 'https://www.ics.uci.edu/~michele/Teaching/INF117-S08/Krutchten 4+1View SWArch.pdf', pub: 'IEEE Software, 1995 (course copy)' },
      { title: 'arc42 documentation: why it exists, how it is structured', url: 'https://arc42.org/documentation/', pub: 'arc42.org (Starke & Hruschka)' },
      { title: 'In 2011 Michael Nygard proposed to document important architecture decisions…', url: 'https://faq.arc42.org/questions/C-9-3/', pub: 'arc42 FAQ' },
      { title: 'ISO/IEC/IEEE 42010:2022 Software, systems and enterprise: Architecture description', url: 'https://committee.iso.org/standard/74393.html', pub: 'ISO, 2022' },
      { title: 'The C4 Model for Software Architecture', url: 'https://www.infoq.com/articles/C4-architecture-model/', pub: 'Simon Brown, InfoQ, 2018' },
      { title: 'C4 model: notation', url: 'https://c4model.com/diagrams/notation', pub: 'c4model.com (Simon Brown)' },
      { title: 'Diagrams as code', url: 'https://thoughtworks.com/en-au/radar/techniques/diagrams-as-code', pub: 'Thoughtworks Technology Radar' },
      { title: 'Spring Modulith: Documenting Application Modules', url: 'https://docs.spring.io/spring-modulith/reference/2.0/documentation.html', pub: 'Spring Modulith reference' },
      { title: 'C4 Diagrams (experimental)', url: 'https://mermaid.js.org/syntax/c4.html', pub: 'Mermaid docs' },
      { title: 'Architecture Decision Record', url: 'https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html', pub: 'Martin Fowler, bliki' },
      { title: 'Software architecture diagram review checklist', url: 'https://c4model.com/diagrams/checklist', pub: 'c4model.com' },
      { title: 'Docs as Code', url: 'https://www.writethedocs.org/guide/docs-as-code/', pub: 'Write the Docs' },
      { title: 'Structurizr DSL language reference', url: 'https://docs.structurizr.com/dsl/language', pub: 'Structurizr docs' }
    ]
  },

  tradeoffs: {
    headers: ['Approach', 'Strengths', 'Weaknesses', 'Pick when…'],
    rows: [
      ['<b>Wiki boxes-and-lines</b>', 'No setup. Anyone can draw. Good for a workshop.', 'No shared notation. Binary files nobody reviews. Goes out of date fast.', 'Quick experiments and whiteboard sessions; afterwards throw it away or move it into a model'],
      ['<b>C4 + diagrams as code</b> (Structurizr, Mermaid, PlantUML)', 'One model, many views. Changes show as text differences. Same legend everywhere. Reviewed in pull requests (PRs).', 'Takes time to learn. Automatic layout is sometimes ugly. Still needs discipline to keep updated.', 'The default for most product teams and multi-team systems'],
      ['<b>Generated from code</b> (Spring Modulith, ArchUnit, the integrated development environment (IDE))', 'Structure is always accurate. Boundaries are enforced in continuous integration (CI).', 'Shows only what the code knows: no users, no surrounding systems, no reasons. Can be cluttered.', 'Component and code level in a modular monolith or well-structured service'],
      ['<b>arc42 full</b>', 'A place for everything: quality goals, risks, deployment, glossary. Good for audits and handovers.', 'Heavy if every section is filled in. Long prose goes out of date.', 'Regulated domains, long-lived systems, handover to another organisation; keep each section lean'],
      ['<b>4+1 / 42010 viewpoints</b>', 'A strict mapping from each kind of reader to the views they need. Standard vocabulary.', 'Abstract. Teams need concrete notations and templates to apply it.', 'Large programmes and enterprise architecture frameworks; use it to choose which views to produce']
    ]
  },
  failures: [
    { f: '<b>No legend</b>: colours and shapes mean something only to the author', detect: 'Ask two readers what a dashed line means. They give different answers.', fix: 'Put a key on every diagram. Use one shared style (a Structurizr theme) so the key is the same everywhere.' },
    { f: '<b>Mixed abstraction levels</b>: a class next to an external system', detect: 'One view holds elements from different C4 zoom levels. The diagram linter flags them.', fix: 'Draw one level per diagram. To show more detail, zoom in with a new view.' },
    { f: '<b>Unlabelled or vague arrows</b> ("uses", double-headed arrows)', detect: 'Arrows have no text, or the same word on every arrow.', fix: 'Label each arrow with its purpose. Between containers, add the protocol too: "Publishes OrderPlaced [AMQP]".' },
    { f: '<b>Documentation rot</b>: picture and code diverge', detect: 'The diagram file has not changed in months while the code changed a lot. People say "ignore the wiki".', fix: 'Keep the docs in the repository and change them in the same pull request (PR) as the code. Generate the structural views. Delete what nobody owns.' },
    { f: '<b>Write-only documents</b>: 100 pages nobody reads', detect: 'Page-view numbers are near zero. Nobody can name the sections.', fix: 'Start from the reader\'s questions. Keep arc42 sections short. Prefer diagrams plus links to architecture decision records (ADRs).' },
    { f: '<b>One diagram for every audience</b>', detect: 'Executives ask what "JDBC" means: Java Database Connectivity (JDBC), a code library name that only engineers know. Engineers ask where the queue is.', fix: 'Draw separate views per audience from one model: context for executives, containers for engineers, deployment for operations.' },
    { f: '<b>Rationale lost</b>: what is documented but not why', detect: 'The same decision is argued again every quarter.', fix: 'Link ADRs from the docs. When a decision changes, write a new ADR that replaces the old one; do not edit the old one.' }
  ],

  interview: [
    { q: 'What is the C4 model, and what does each level show?', a: 'Simon Brown\'s hierarchy of diagrams, like maps at different zoom levels. <b>Level 1 System context</b>: the system as one box, its users and the external systems it depends on. <b>Level 2 Container</b>: the separately runnable or deployable parts (web app, application programming interface (API), database, queue) with technologies and protocols. <b>Level 3 Component</b>: the major building blocks inside one container. <b>Level 4 Code</b>: classes, rarely drawn by hand. Supplementary views: system landscape, dynamic (runtime flows) and deployment. C4 is a set of abstractions, <b>not a notation</b>: you still need a legend.', lvl: 'core', fu: 'Is a C4 "container" the same as a Docker container?' },
    { q: 'What does "container" mean in C4, and what is a common misreading?', a: 'A container is anything that <b>runs code or stores data</b> and needs to be running for the system to work: a single-page app (SPA), a mobile app, a Spring Boot service, a database schema, a bucket, a queue. It is <b>not</b> the same as a Docker container: several C4 containers can run in one Docker container, or one C4 container can be deployed as many replicas. Deployment details belong in the <b>deployment view</b>.', lvl: 'core' },
    { q: 'You inherit a system with a single wiki diagram. What do you produce first, and for whom?', a: 'Ask who needs what. Usually: a <b>system context</b> diagram (one page, for everyone, including executives) and a <b>container</b> diagram (for engineers and operations), both from one Structurizr or Mermaid model in the repo. Then 2–3 <b>dynamic</b> views of the critical flows, a <b>deployment</b> view, and architecture decision records (ADRs) for the decisions people keep asking about. Component views only for the one or two complex containers, ideally generated. I would not start with a 12-section document.', lvl: 'core' },
    { q: 'Compare C4, arc42 and 4+1. Are they competitors?', a: 'Not really. <b>4+1</b> (Kruchten, 1995) and <b>ISO/IEC/IEEE 42010</b> are about the principle: several views for several stakeholders\' concerns. <b>arc42</b> (Starke and Hruschka) is a <b>document structure</b>: 12 sections telling you where each kind of information goes. <b>C4</b> is a <b>diagramming approach</b> for the structural views. A common combination is arc42 as the skeleton, C4 diagrams in sections 3 (context), 5 (building blocks) and 7 (deployment), and architecture decision records (ADRs) in section 9 (decisions).', lvl: 'deep' },
    { q: 'What are ISO/IEC/IEEE 42010 views and viewpoints?', a: 'The standard separates the <b>architecture</b> (the fundamental concepts of a system) from the <b>architecture description</b> (the work product). Stakeholders have <b>concerns</b>; a <b>viewpoint</b> is the convention for addressing some concerns (which models, notations, methods); a <b>view</b> applies a viewpoint to a specific system. So "deployment view of the bookstore" is a view; the rules for drawing any deployment view form the viewpoint. The current edition is <b>2022</b>, replacing 2011.', lvl: 'deep' },
    { q: 'What makes an architecture diagram bad? Give the review checklist you use.', a: '<ul><li><b>Title</b> with diagram type and scope</li><li><b>Key / legend</b> for shapes, colours, line styles</li><li>Every element <b>named and typed</b>, with technology for containers and components</li><li>Every arrow <b>labelled with intent</b> (not just "uses"), direction meaningful, protocol on inter-container arrows</li><li><b>One level of abstraction</b>: no classes next to external systems</li><li>Readable without the author present</li></ul>These are essentially c4model.com\'s notation guidance and review checklist.', lvl: 'core' },
    { q: 'What is diagrams as code, and what are its trade-offs?', a: 'Describing diagrams in text (Structurizr domain-specific language (DSL), Mermaid, PlantUML), kept in Git and rendered by tools. Wins: <b>text diffs and pull request (PR) review</b>, versioned with the code, consistent styling, and with Structurizr a single <b>model</b> rendered into many views, so a rename is one line. Costs: a learning curve, auto-layout that sometimes needs hints, and it still only stays current if changes go in the same PR. Note that Mermaid\'s C4 support is still marked <b>experimental</b>; Mermaid sequence and flowchart diagrams are the stable workhorses.', lvl: 'core' },
    { q: 'How do you keep architecture documentation from going stale?', a: 'Four levers. <b>Put it on the developer\'s path</b>: in the repository, changed in the same pull request (PR), reviewed with the code (a checkbox in the PR template helps). <b>Generate what can be generated</b>: module and component views from code (Spring Modulith Documenter, the integrated development environment (IDE)), checked in continuous integration (CI). <b>Write less</b>: only views with a named audience; delete the rest. <b>Separate fast- from slow-changing content</b>: context and decisions change rarely and are written by hand; component structure changes often and is generated.', lvl: 'core', fu: 'What can a generator never produce?' },
    { q: 'What is living documentation? Give a concrete example in a Spring Boot codebase.', a: 'Documentation produced from, or checked against, the code on every build. Example: Spring Modulith builds an <code>ApplicationModules</code> model from the package structure; a test calls <code>verify()</code> (fails on illegal dependencies between modules or cycles) and then <code>new Documenter(modules)</code> writes <b>C4 component diagrams</b> as PlantUML and a <b>module canvas</b> per module. Published by continuous integration (CI), the diagrams are true by construction. Limits: they only show what the code knows, not users, external context or intent.', lvl: 'deep' },
    { q: 'How would you document architecture differently for an executive, a new joiner and an on-call engineer?', a: '<b>Executive</b>: one page, Level 1 context, quality goals and top risks in business words, no technology names. <b>New joiner</b>: container view, key dynamic views of the 2–3 main flows, glossary, an index of architecture decision records (ADRs), and how to run it locally. <b>On-call</b>: deployment view per environment, dependencies with timeouts and fallbacks, runbooks, dashboards and service level objectives (SLOs). Same model, different views: that is the point of 42010 viewpoints and C4 levels.', lvl: 'core' },
    { q: 'Tell me about a time you improved how a team documented its architecture.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a payments group of 4 teams had a single wiki diagram from two years earlier; new joiners took about 6 weeks to make a non-trivial change, and two incidents traced back to an undocumented dependency. <b>Task</b>: make the architecture understandable and keep it current without a documentation project. <b>Action</b>: ran a 2-hour session per team to draw C4 Level 1 and Level 2 in the Structurizr domain-specific language (DSL), in the repository; added a pull request (PR) template checkbox "structure changed? update workspace.dsl"; added a continuous integration (CI) job that renders views and checks that arrows are labelled; wrote 8 architecture decision records (ADRs) for the decisions people kept asking about; deleted the wiki picture. <b>Result</b>: new joiners shipped their first meaningful change in about 3 weeks, the next quarter\'s incident review found the dependency on the diagram, and the docs were updated in roughly a third of structural PRs without anyone being chased.', lvl: 'deep' },
    { q: 'An engineering director says "we are agile, we do not write documentation". How do you respond?', a: 'Agree with the intent: the Agile Manifesto values working software <b>over</b> comprehensive documentation, not instead of it. Propose the smallest set that pays for itself: a context and container diagram in the repository, architecture decision records (ADRs) for significant decisions, generated component views. Measure it by onboarding time and by how often people ask "what calls what?". Frame it as reducing the <b>bus factor</b> (how many people could leave before nobody understands the system) and incident risk, not as process.', lvl: 'core', fu: 'Which single document would you keep if you could keep only one?' }
  ],

  code: [
    {
      title: 'Structurizr DSL: one model, three views (bookstore)',
      lang: 'js',
      code: `workspace "Bookstore" "C4 model for the online bookstore" {
  model {
    customer = person "Customer" "Browses and buys books."
    payments = softwareSystem "Payment provider" "Card payments." "External"

    bookstore = softwareSystem "Bookstore" {
      web = container "Web app" "Single-page app." "React"
      api = container "API application" "Catalogue, cart, checkout." "Spring Boot" {
        orders = component "Order controller" "REST endpoints for orders." "Spring MVC"
        checkout = component "Checkout service" "Validates, charges, saves." "Spring bean"
      }
      db = container "Orders DB" "Orders and stock." "PostgreSQL" "Database"
      bus = container "Event bus" "Domain events." "RabbitMQ"
    }

    customer -> web "Browses and buys books" "HTTPS"
    web -> orders "Places orders" "JSON/HTTPS"
    orders -> checkout "Places order"
    checkout -> db "Reads and writes" "JDBC"
    checkout -> bus "Publishes OrderPlaced" "AMQP"
    checkout -> payments "Charges card" "HTTPS"
  }

  views {
    systemContext bookstore "Context" { include * autolayout lr }
    container bookstore "Containers" { include * autolayout lr }
    component api "ApiComponents" { include * autolayout lr }

    styles {
      element "Person" { shape person }
      element "Database" { shape cylinder }
      element "External" { background #999999 }
    }
    theme default
  }
}`,
      note: 'Each element is defined once; the three views select from it. Relationships between components imply relationships between their containers and systems, so the container view shows <code>web → api</code> without repeating it. Render with Structurizr Lite or the CLI in CI.'
    },
    {
      title: 'Mermaid: dynamic view of checkout as a sequence diagram',
      lang: 'js',
      code: `sequenceDiagram
    title Dynamic view: place an order (Bookstore)
    actor C as Customer
    participant W as Web app [React]
    participant A as API application [Spring Boot]
    participant P as Payment provider [External]
    participant D as Orders DB [PostgreSQL]
    participant B as Event bus [RabbitMQ]

    C->>W: Clicks "Place order"
    W->>A: POST /orders [JSON/HTTPS]
    A->>P: Authorise card [HTTPS]
    P-->>A: Authorised
    A->>D: INSERT order + outbox row [JDBC, one tx]
    A-->>W: 201 Created (orderId)
    A--)B: Publish OrderPlaced [AMQP, from outbox]
    W-->>C: Shows confirmation`,
      note: 'Sequence diagrams are stable in Mermaid and render natively in GitHub and GitLab Markdown, which makes them a cheap way to add C4 <b>dynamic</b> views. Mermaid also has a <code>C4Context</code> / <code>C4Container</code> syntax, but its docs mark it <b>experimental</b>.'
    },
    {
      title: 'Spring Modulith: verify module boundaries, then generate the docs',
      lang: 'java',
      code: `package com.example.bookstore;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

class DocumentationTests {

  // Modules = direct sub-packages of com.example.bookstore (orders, inventory, payments...)
  ApplicationModules modules = ApplicationModules.of(BookstoreApplication.class);

  @Test
  void verifiesModularStructure() {
    // Fails on cycles between modules or access to another module's internal types.
    modules.verify();
  }

  @Test
  void writesDocumentationSnippets() {
    new Documenter(modules)
        .writeModulesAsPlantUml()            // overview component diagram (C4 style by default)
        .writeIndividualModulesAsPlantUml()  // one diagram per module with its neighbours
        .writeModuleCanvases();              // per-module table: beans, events, aggregates
    // Output goes to target/spring-modulith-docs (Maven); publish it from CI.
  }
}`,
      note: 'Needs the <code>spring-modulith-starter-test</code> and <code>spring-modulith-docs</code> dependencies (Spring Boot 3). The Documenter API has changed across versions (newer releases add <code>writeDocumentation()</code> and an <code>Options</code> constructor), so check the reference for the version you use.'
    }
  ],

  related: ['rfcs-adrs', 'quality-attributes', 'architectural-styles', 'stakeholder-communication', 'architecture-governance', 'conways-law']
});
