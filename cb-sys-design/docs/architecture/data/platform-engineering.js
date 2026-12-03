SD.register({
  slug: 'platform-engineering',
  domain: 6,
  title: 'Platform Engineering',
  examples: 'Backstage, Spotify, DORA',
  tagline: 'Product teams file tickets and wait for databases, services and build pipelines. Turn those tickets into a <b>self-service product</b> with ready-made, supported routes called <b>golden paths</b>, so a team can ship without learning every tool.',
  tldr: {
    problem: 'Every new service needs a database, a code repository, a build-and-deploy pipeline, a network name, secrets and dashboards. In a <b>ticket-ops</b> organisation each of these is a ticket in the queue of another team. So a feature that takes two days to code takes three weeks to ship, and each team builds the same plumbing in its own way.',
    idea: 'Build an <b>internal developer platform (IDP)</b>: a chosen set of things developers can get by themselves, without asking anyone, through a web portal, APIs and templates. Run it <b>as a product</b>: the developers are its users, it has a roadmap, and it has to earn its <b>adoption</b>, not force it. Start with the <b>Thinnest Viable Platform</b>: the smallest thing that helps, which may be a wiki page and one template.',
    insight: 'The goal is not more tools. It is <b>less to keep in your head</b> (lower cognitive load) and <b>fewer hand-offs</b> between teams. Measure it like a product: the time from a code commit to production (the lead time metric of the DevOps Research and Assessment (DORA) programme), the time to the first deploy of a new service, the share of teams that choose the platform, and how satisfied developers are. A platform that is mandatory and painful is only a slower ticket queue.',
    numbers: [
      { v: '2020', l: 'Spotify open-sourced its developer portal, Backstage (March). It entered the Cloud Native Computing Foundation (CNCF) as a Sandbox project in September, and Incubation in 2022' },
      { v: '5 · 4', l: 'aspects · maturity levels in the CNCF Platform Engineering Maturity Model (v1, October 2023)' },
      { v: '−8%', l: 'throughput associated with the use of an internal developer platform in the 2024 DORA report, next to +8% individual productivity (a dip before the gain, called a J-curve, not a verdict)' }
    ]
  },

  intro: {
    what: 'To put a new service into production, a team needs much more than code. It needs a <b>repository</b> for the code, a <b>pipeline</b> that builds, tests and deploys it (continuous integration (CI) and continuous delivery (CD), together CI/CD), a <b>database</b>, a place to run (often a Kubernetes cluster), secrets, and dashboards with alerts. Each of these needs its own tool and its own knowledge.<br><br>Companies usually handle this in one of two ways. In the first, a central operations (ops) team owns all of it, and product teams ask by ticket. This is <b>ticket-ops</b>. Every request is a <b>hand-off</b>: the work stops and waits in a queue for someone else. In the second, every product team does everything itself. Nobody waits, but every team must learn every tool, and every service ends up built differently. The amount a team must keep in its head to do its work is its <b>cognitive load</b>.<br><br><b>Platform engineering</b> is a third way. A <b>platform team</b> builds an <b>internal developer platform (IDP)</b>: the shared tools, templates and automation that let product teams get what they need by themselves, in minutes. Getting something without asking a person is <b>self-service</b>. The front door is usually a <b>developer portal</b>, a website such as Backstage.<br><br>The key idea is the <b>golden path</b> (also called the paved road): the supported, ready-made way to do a common task. Pick the template "Java service with a Postgres database", fill in a name, and the repository, pipeline, database and dashboards are created, already secure and standard. The path is optional. A team may leave it, but then it maintains its own setup.<br><br>The platform is run <b>as a product</b>. Developers are its customers. The platform team finds out what slows them down, publishes a roadmap, and judges itself by whether teams choose to use the platform. The advice is to start with the <b>Thinnest Viable Platform</b>: the smallest platform that helps, and grow it only where teams ask for more.<br><br>Why it matters: the waiting disappears, new services look alike and are safe by default, and one fix to a template can be rolled out to hundreds of services.',
    analogy: {
      icon: '🍳',
      title: 'A restaurant kitchen with a stocked pass',
      text: 'In a badly run kitchen every cook walks to the stores, asks the storekeeper for ingredients and waits in line. In a good one, a prep team keeps <b>stations stocked</b> with standard ingredients and well-tested recipes, so cooks spend their time cooking. Cooks can still bring special ingredients, but the standard dish is fast. The analogy has a limit: a software platform must also be <b>discoverable and documented</b>, because developers cannot see the shelf the way a cook can.'
    },
    problem: 'A team wants to launch a small "price alerts" service. The code takes <b>two days</b>. But first the team files four tickets: one for a Postgres database, one for a place to run it (a Kubernetes namespace), one for a build pipeline, and one for access to production.<br><br>The ops team that handles them is busy 95% of the time. A queue that is nearly always busy has long waits: each ticket waits about 5 days before someone picks it up, and the four tickets come one after another. The two days of coding become <b>two to three weeks</b>. Thirty teams have the same experience. Some start writing their own scripts to avoid the queue, so every service is set up a little differently.<br><br>With a golden path the same team picks one template in a portal. The repository, database, pipeline and dashboards exist within the hour, with no ticket. The total is two days and an hour.<br><br>The question this topic answers: <b>how do you let product teams get standard infrastructure safely, without a ticket and without becoming experts in every tool?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Ask the ops team by ticket',
        text: 'One central team owns all infrastructure, and every change goes through its <b>ticket queue</b>. It feels safe and controlled: specialists do the work and nothing is created without review. <b>This works until</b> there are more requests than the central team can handle quickly, which happens as soon as the company has more than a few product teams.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Feature team', sub: 'needs database + service', kind: 'team', at: [70, 0] },
            { id: 'q', label: 'Ticket queue', sub: '4 tickets', kind: 'queue', at: [210, 110] },
            { id: 'ops', label: 'Ops team', sub: 'does it by hand', kind: 'team', at: [350, 0] },
            { id: 'prod', label: 'Production', sub: 'new service', kind: 'service', at: [350, 220] }
          ],
          edges: [{ from: 'dev', to: 'q' }, { from: 'q', to: 'ops' }, { from: 'ops', to: 'prod' }],
          flow: ['dev>q', 'q>ops', 'ops>prod']
        }
      },
      {
        stage: 'breaks',
        title: 'The queue grows with every team',
        text: 'With 30 teams the ops team is <b>always busy</b>, and in a queue that is always busy the waiting time grows very fast. Each request waits days, and a new service needs four of them one after another. Teams start writing their own scripts to escape, so <b>every service is set up differently</b>. <b>This is the problem:</b> the central team has become the bottleneck for everyone, and the escape route destroys the consistency the tickets were meant to protect.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Feature team', sub: 'waiting 3 weeks', kind: 'team', at: [70, 0] },
            { id: 'q', label: 'Ticket queue', sub: '120 open', kind: 'queue', at: [210, 110] },
            { id: 'ops', label: 'Ops team', sub: '95% busy', kind: 'team', at: [350, 0] },
            { id: 'sh', label: 'Shadow scripts', sub: 'every team its own', kind: 'compute', at: [70, 220] },
            { id: 'prod', label: 'Production', sub: 'snowflakes', kind: 'service', at: [350, 220] }
          ],
          edges: [{ from: 'dev', to: 'q' }, { from: 'q', to: 'ops' }, { from: 'ops', to: 'prod' }, { from: 'dev', to: 'sh' }, { from: 'sh', to: 'prod', dashed: true }],
          flow: ['dev>q', 'q>ops', 'dev>sh', 'sh>prod'],
          err: ['q'], warn: ['ops', 'sh'],
          badges: { q: ['overloaded', 'err'], prod: ['inconsistent', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'A platform team builds the golden path',
        text: 'The ops team becomes a <b>platform team</b>. It turns the four tickets into one <b>self-service template</b>: pick "Spring Boot service with Postgres", and the repository, database, pipeline and dashboards are created in minutes, already secure and standard. <b>This is the fix because</b> the specialists now build the road once, and nobody waits for them to walk each request down it. Choose otherwise with only one or two teams: there a shared how-to page and a template repository are enough.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Feature team', sub: 'self-service', kind: 'team', at: [70, 0] },
            { id: 'q', label: 'Developer portal', sub: 'golden path', kind: 'edge', at: [210, 110] },
            { id: 'ops', label: 'Platform team', sub: 'builds the product', kind: 'team', at: [350, 0] },
            { id: 'prod', label: 'Production', sub: 'standard service', kind: 'service', at: [350, 220] }
          ],
          edges: [{ from: 'dev', to: 'q' }, { from: 'ops', to: 'q', dashed: true }, { from: 'q', to: 'prod' }],
          flow: ['dev>q', 'q>prod'],
          ok: ['dev', 'q', 'prod'],
          badges: { prod: ['minutes, 0 tickets', 'ok'] }
        }
      }
    ],
    usedBy: ['Spotify (Backstage, Golden Paths)', 'Netflix (the paved road)', 'Backstage adopters in the CNCF community', 'Team Topologies platform teams', 'Most large cloud-native engineering organisations'],
    whenToUse: [
      'Several product teams keep <b>waiting on another team</b> for standard infrastructure',
      'Each team has built its own pipelines and infrastructure code (for example with the tool Terraform), and they have <b>drifted apart</b>',
      'Onboarding a new engineer or creating a new service takes <b>weeks</b>, not hours'
    ],
    whenNot: [
      'One or two teams: a shared how-to page (README) and a template repository is the whole platform (the Thinnest Viable Platform)',
      'You have no clear users yet: a platform built for imagined needs becomes shelfware (software nobody uses)',
      'The real problem is ownership or team boundaries: fix those first with <a href="conways-law.html">Conway\'s Law & Team Topologies</a>'
    ],
    glossary: [
      { term: 'Platform team / product team', def: 'A product team (also called feature team or stream-aligned team) builds features for customers. The platform team builds the tools those teams use.' },
      { term: 'Ticket-ops', def: 'Running infrastructure by ticket: every request waits in a queue for a person in another team.' },
      { term: 'Hand-off', def: 'The moment work passes from one team to another and waits. Each hand-off adds queue time.' },
      { term: 'Self-service', def: 'Getting a database, environment or pipeline by yourself, through a form, a command or an API, with no person in between.' },
      { term: 'Internal developer platform (IDP)', def: 'The joined-up set of self-service tools (infrastructure, pipelines, monitoring, documentation) that product teams use to build and run software.' },
      { term: 'Developer portal', def: 'The website of the platform, such as Backstage: a catalog, templates and documentation in one place.' },
      { term: 'Golden path / paved road', def: 'The supported, ready-made way to do a common task. It makes the decisions for you. It is optional, but so easy that most teams choose it.' },
      { term: 'Thinnest Viable Platform', def: 'A term from the book Team Topologies: the smallest platform that speeds teams up, which may be just a wiki page and a few templates.' },
      { term: 'Software catalog', def: 'A list of every service, API and resource, and the team that owns each one.' },
      { term: 'Scaffolder / template', def: 'The part of Backstage that creates a repository, a pipeline and resources from a filled-in form.' },
      { term: 'Guardrail', def: 'A rule that is built into the tools and checked automatically, such as "every database is encrypted". It keeps teams safe without a person approving each step.' },
      { term: 'Cognitive load', def: 'How much a team must keep in its head to do its work. The platform should remove the part that has nothing to do with the product.' },
      { term: 'CI/CD pipeline', def: 'Continuous integration and continuous delivery: the automation that builds, tests and deploys every code change.' },
      { term: 'Lead time for changes', def: 'A metric from the DevOps Research and Assessment (DORA) programme: the time from a code commit to that code running in production.' },
      { term: 'Utilisation', def: 'The share of time a team is busy. Above about 80%, the waiting time in its queue grows very fast.' },
      { term: 'Service level objective (SLO)', def: 'A measurable target a team promises to keep, such as "a new service reaches production in under one day".' }
    ]
  },

  requirements: {
    functional: [
      '<b>Platform as a product</b>: developers are the customers; do user research, keep a public roadmap, publish service level objectives (SLOs): measurable promises about the platform',
      '<b>Self-service by default</b>: the common requests (new service, database, environment, secret) need no ticket and no human',
      '<b>Golden paths</b> for the top use cases, opinionated but <b>optional</b>; teams may leave the path and own the result',
      'Start with the <b>Thinnest Viable Platform</b> and grow only where teams pull for more',
      '<b>Guardrails over gates</b>: security, cost and compliance rules are built into the templates and checked automatically (guardrails), not approved by a person each time (gates)',
      'One <b>software catalog</b> with an owner for every component, API and resource'
    ],
    nonFunctional: [
      '<b>Time to first deploy</b> of a new service &lt; 1 day, self-service (common target, rule of thumb)',
      '<b>DORA lead time for changes</b> (commit to production) falling for teams on the golden path; compare teams on the path with teams off it',
      '<b>Adoption</b>: share of new services created from templates; aim for a voluntary majority, not 100% by decree',
      '<b>Developer satisfaction</b> with the platform measured quarterly by survey: a Net Promoter Score (NPS) style question ("would you recommend it?"), or the dimensions of the SPACE (satisfaction, performance, activity, communication, efficiency) framework',
      '<b>Ticket rate</b> to the platform team flat or falling while the number of teams grows',
      '<b>Onboarding</b>: a new engineer ships to production in the first week (rule of thumb)'
    ],
    outOfScope: [
      '<b>Ticket-ops platform</b>: a portal form that only opens a ticket for a human',
      '<b>Mandatory platform with poor user experience (UX)</b>: adoption by order hides the problems users would have shown you',
      '<b>Building everything in-house</b>, including a custom portal, build system and service mesh, before using open source',
      '<b>Platform team as bottleneck</b>: every change, even inside the golden path, needs its approval',
      '<b>Platform built for imagined users</b>: no discovery, a roadmap of technology, not of problems'
    ]
  },

  calculator: {
    intro: 'This estimates what self-service saves. Product teams file tickets for infrastructure, and each ticket waits some days. A platform automates a share of those requests, so they finish in about an hour. The inputs are how many teams you have, how many tickets each files a month, how long a ticket waits, and what share the platform covers. Look at the waiting days removed and at the last row, which compares hours saved with the hours the platform team costs. Try this: move "covered by self-service" from 60% to 90%, then lower the number of teams to 5 and watch the return turn negative.',
    inputs: [
      { id: 'teams', label: 'Product teams', help: 'How many teams build features and need infrastructure. A platform pays off more with more teams.', min: 2, max: 200, value: 30, log: true },
      { id: 'tix', label: 'Infrastructure tickets per team per month', help: 'How often one team asks for a database, an environment, a pipeline change and so on.', min: 1, max: 40, value: 8 },
      { id: 'wait', label: 'Average days a ticket takes (waiting + work)', help: 'From filing the ticket to getting the thing. Mostly waiting in the queue. Lower is better.', min: 0.5, max: 20, step: 0.5, value: 4, unit: 'days' },
      { id: 'auto', label: 'Share of requests covered by self-service', help: 'What part of all requests the platform can fulfil with no person involved. Higher is better; the rest still go to a ticket.', min: 0, max: 95, value: 60, unit: '%' },
      { id: 'plat', label: 'People in the platform team', help: 'The cost side: each person is counted as about 140 working hours a month.', min: 1, max: 40, value: 6, unit: 'people' }
    ],
    outputs: [
      { label: 'Infrastructure requests per month', help: 'Teams × tickets per team: the total demand.', f: (v) => v.teams * v.tix },
      { label: 'Requests now fulfilled by self-service per month', help: 'The share of the demand that no longer needs a ticket. Higher is better.', f: (v) => Math.round(v.teams * v.tix * v.auto / 100) },
      { label: 'Average time per request after automation', help: 'A mix of the automated requests (about an hour) and the rest (still a ticket). Lower is better.', unit: 'days', f: (v) => Math.round(((1 - v.auto / 100) * v.wait + (v.auto / 100) * 0.05) * 10) / 10 },
      { label: 'Days of waiting removed per month, over all teams', help: 'Calendar days that requests no longer sit in a queue. This is faster delivery, not saved effort. Higher is better.', unit: 'days', f: (v) => Math.round(v.teams * v.tix * (v.auto / 100) * (v.wait - 0.05)) },
      { label: 'Working hours saved per month (5 h per automated ticket)', help: 'Each ticket that disappears saves about 2 h for the person asking and 3 h for the person doing it. Higher is better.', f: (v) => Math.round(v.teams * v.tix * (v.auto / 100) * 5) },
      { label: 'Return on investment (ROI) of the platform team: hours saved ÷ hours spent − 1', help: 'Above 0% the platform saves more working hours than its team costs. Below 0% it does not, by this narrow measure: the removed waiting is not counted here.', fmt: 'pct', f: (v) => (v.teams * v.tix * (v.auto / 100) * 5) / (v.plat * 140) - 1 }
    ],
    note: '<b>How the numbers are worked out.</b> All of this is a <em>labelled estimate</em>. An automated request finishes in about 0.05 days (an hour). Each ticket costs about <b>2 h for the person asking</b> (writing it, chasing it, switching between tasks) and <b>3 h for the person doing it</b>, so automating one saves 5 h. One platform engineer gives about <b>140 h per month</b>. The return ignores licence and cloud costs and the slow start (the "J-curve" in the 2024 DORA report). Replace the defaults with your own ticket data. <b>What to notice:</b> waiting days are calendar time, not effort, so they are not in the return on investment. They show up as faster delivery, which is usually the bigger gain. And with the default numbers the return is slightly negative: a platform for few teams, or with low coverage, does not pay for itself in saved hours alone.'
  },

  api: [
    { m: 'YAML', p: 'catalog-info.yaml (per repo)', d: 'Registers the component in the software catalog: name, type, <b>owner</b>, system, lifecycle, APIs provided and consumed, and the resources it depends on.' },
    { m: 'YAML', p: 'Scaffolder template (golden path)', d: 'The form a developer fills in (name, owner, database size) and the steps it runs: fetch skeleton, publish repo, register in catalog, request infrastructure. Versioned like code.' },
    { m: 'HTTP', p: 'Platform API (self-service resources)', d: 'A declarative interface, for example a Crossplane claim or a Terraform module, such as <code>PostgresInstance{size: small}</code>. Same contract for the portal, the command-line interface (CLI) and the build pipeline.' },
    { m: 'SLO', p: 'Platform SLOs', d: 'Service level objectives (SLOs): measurable promises, published like a product. "New service to production &lt; 1 day", "half of all pipeline runs finish in under 10 min (the median, p50)", "portal availability 99.5%", "template provisioning success 99%".' },
    { m: 'DOC', p: 'Platform roadmap + changelog', d: 'Problems to solve, ranked by user research and ticket data; deprecations with migration guides and dates. Public to every engineer.' },
    { m: 'POLICY', p: 'Guardrail policies', d: 'Rules written as code and checked automatically, with tools such as Open Policy Agent (OPA) or Kyverno, or the organisation policies of the cloud provider, enforcing encryption, tagging, cost limits and approved regions on everything the templates create.' }
  ],
  dataModel: [
    { name: 'catalog_entity', store: 'Backstage catalog', fields: [['entity_ref', 'text', 'pk'], ['kind', 'Component | API | Resource | System', 'idx'], ['owner', 'text', 'fk'], ['lifecycle', 'text'], ['template_ref', 'text', 'idx'], ['template_version', 'text']], note: 'template_ref shows which golden path created it: the basis of the adoption metric and of upgrade campaigns.' },
    { name: 'deployment', store: 'CI/CD events', fields: [['deploy_id', 'uuid', 'pk'], ['service', 'text', 'idx'], ['commit_sha', 'text', 'fk'], ['deployed_at', 'timestamptz', 'idx'], ['env', 'text'], ['status', 'ok | failed | rolled_back']], note: 'Joined with commits to compute DORA lead time and change failure rate.' },
    { name: 'platform_request', store: 'Ticket system + portal logs', fields: [['request_id', 'uuid', 'pk'], ['team', 'text', 'idx'], ['type', 'db | env | secret | pipeline', 'idx'], ['channel', 'ticket | self_service'], ['opened_at', 'timestamptz'], ['done_at', 'timestamptz']], note: 'The best backlog for the platform: the most frequent ticket types with the longest waits are what to automate next.' },
    { name: 'devex_survey', store: 'Survey tool', fields: [['response_id', 'uuid', 'pk'], ['team', 'text', 'idx'], ['quarter', 'text', 'idx'], ['satisfaction', 'int 1-5'], ['top_friction', 'text']], note: 'What people feel (the S, satisfaction, in the SPACE framework). Pair it with measured system data; neither alone tells the truth.' }
  ],

  architecture: {
    title: 'An internal developer platform and its golden path',
    nodes: [
      { id: 'dev', label: 'Feature team', sub: 'platform user', kind: 'team', wide: [100, 40], tall: [70, 0], tip: 'A team that builds features for customers (a stream-aligned team). It wants a running service. It does not want to learn the infrastructure tool, the packaging tool and the build system.' },
      { id: 'portal', label: 'Developer portal', sub: 'Backstage', kind: 'edge', wide: [480, 40], tall: [210, 0], tip: 'One front door: catalog, templates, documentation and plugins. Also reachable from the command line and by API.' },
      { id: 'plat', label: 'Platform team', sub: 'runs it as a product', kind: 'team', wide: [860, 40], tall: [350, 0], tip: 'Builds and operates the platform, with a roadmap, published targets and user research. Not a ticket queue.' },
      { id: 'cat', label: 'Software catalog', sub: 'owners · APIs · deps', kind: 'store', wide: [290, 150], tall: [70, 110], tip: 'Every component, API and resource with exactly one owner, loaded from catalog-info.yaml files.' },
      { id: 'scaf', label: 'Scaffolder', sub: 'golden-path templates', kind: 'compute', wide: [480, 150], tall: [210, 110], tip: 'Runs a template: create repo from skeleton, register in catalog, request infrastructure.' },
      { id: 'docs', label: 'TechDocs', sub: 'docs-as-code', kind: 'service', wide: [670, 150], tall: [350, 110], tip: 'Markdown next to the code, built and shown in the portal.' },
      { id: 'repo', label: 'Git repo', sub: 'service skeleton', kind: 'service', wide: [100, 260], tall: [70, 220], tip: 'A Spring Boot skeleton with tests, Dockerfile, pipeline and catalog file already in place.' },
      { id: 'ci', label: 'CI/CD pipeline', sub: 'build · test · deploy', kind: 'compute', wide: [290, 260], tall: [210, 220], tip: 'Shared pipeline templates: security scans and progressive delivery built in.' },
      { id: 'iac', label: 'Infra API', sub: 'Terraform / Crossplane', kind: 'compute', wide: [670, 260], tall: [350, 220], tip: 'Self-service resources behind a small, versioned interface with guardrails.' },
      { id: 'k8s', label: 'Runtime', sub: 'Kubernetes', kind: 'compute', wide: [290, 370], tall: [70, 330], tip: 'Where the service runs: namespaces, quotas and network policy pre-configured.' },
      { id: 'obs', label: 'Observability', sub: 'dashboards · alerts', kind: 'service', wide: [480, 370], tall: [210, 330], tip: 'Dashboards, alerts and logs for watching the running service, set up by the template.' },
      { id: 'db', label: 'Postgres database', sub: 'managed, encrypted', kind: 'store', wide: [670, 370], tall: [350, 330], tip: 'Created through the infra API with backups, encryption and tags by default.' }
    ],
    edges: [
      { from: 'dev', to: 'portal' },
      { from: 'plat', to: 'portal', dashed: true },
      { from: 'portal', to: 'cat' },
      { from: 'portal', to: 'scaf' },
      { from: 'portal', to: 'docs' },
      { from: 'scaf', to: 'repo' },
      { from: 'scaf', to: 'iac' },
      { from: 'scaf', to: 'cat', dashed: true },
      { from: 'repo', to: 'ci' },
      { from: 'ci', to: 'k8s' },
      { from: 'iac', to: 'db' },
      { from: 'k8s', to: 'obs' },
      { from: 'k8s', to: 'db', bend: 0.25 },
      { from: 'plat', to: 'iac', dashed: true, bend: -0.35 }
    ]
  },

  scenarios: [
    {
      id: 'golden', title: 'A new service on the golden path: no tickets', tone: 'ok',
      steps: [
        { text: 'A product team needs a new "price alerts" service. It opens the <b>developer portal</b> (the website of the platform) and picks the template "Spring Boot service + Postgres". A template is a golden path: a ready-made, supported way to get everything a standard service needs.', flow: ['dev>portal', 'portal>scaf'], badges: { scaf: 'template v3' } },
        { text: 'The <b>scaffolder</b>, the part that runs templates, creates a <b>code repository from a skeleton</b>: starter code, tests, packaging and a pipeline definition are already in it. It also registers the service in the <b>catalog</b> with the team as owner. Right from the first minute, everyone can find out whose service this is.', status: 'correct', flow: ['scaf>repo', 'scaf>cat'], ok: ['repo', 'cat'] },
        { text: 'The scaffolder asks the <b>infrastructure API</b> for a small Postgres database. Built-in rules (<b>guardrails</b>) add encryption, backups and cost labels automatically. The team did not have to know these rules, and cannot forget them.', status: 'correct', flow: ['scaf>iac', 'iac>db'], ok: ['db'] },
        { text: 'The first commit runs the shared pipeline, which builds, tests and deploys the service to the place where it runs. Dashboards and alerts are already connected.', status: 'correct', flow: ['repo>ci', 'ci>k8s', 'k8s>obs'], ok: ['k8s', 'obs'] },
        { text: 'Time to the first deploy: <b>under an hour</b>, with no ticket and no hand-off to another team. The team spends its two days on the alert logic. This is the result the platform exists for.', status: 'correct', nodes: ['dev'], ok: ['dev'], badges: { dev: ['0 tickets', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose a golden path</b> for every request that many teams make in the same way: a new service, a database, an environment. <b>The cost:</b> someone must build and keep the template up to date, and it fits standard cases only. For a rare, unusual need, a conversation with the platform team is still the right route.', status: 'choose', nodes: ['portal', 'scaf'], badges: { scaf: ['for common requests', 'info'] } }
      ]
    },
    {
      id: 'ticketops', title: 'A portal that only opens tickets', tone: 'err',
      steps: [
        { text: 'The same request. The portal has a "self-service" form, but the form <b>only opens a ticket</b> for the platform team. This is wrong: it looks like self-service, yet a person still has to do every request by hand.', status: 'wrong', flow: ['dev>portal', 'portal>scaf'], labels: { scaf: { label: 'Request form', sub: 'creates a ticket' } }, warn: ['scaf'] },
        { text: 'The platform team is busy 95% of the time. When a team is that busy, a new request almost always finds others ahead of it, and the wait grows sharply: the <b>database ticket waits 5 days</b>.', status: 'problem', flow: ['scaf>iac'], labels: { iac: { label: 'Ops queue', sub: '120 open tickets' } }, err: ['iac'], badges: { iac: ['5 days', 'err'] } },
        { text: 'The tickets for the pipeline and for production access wait <b>one after another</b> behind it. That is four hand-offs before the first deploy, and each one has its own queue.', status: 'problem', flow: ['iac>db', 'repo>ci'], labels: { iac: { label: 'Ops queue', sub: '120 open tickets' } }, err: ['iac'], warn: ['ci'], badges: { ci: ['+4 days', 'warn'] } },
        { text: 'The lead time is <b>about 3 weeks</b> for a change that takes 2 days to code. Teams begin to write their own scripts to get around the queue, and the platform team is worn out by repetitive work.', status: 'problem', nodes: ['dev', 'plat'], err: ['dev'], badges: { dev: ['3 weeks', 'err'], plat: ['burnt out', 'warn'] }, tone: 'err' },
        { text: 'The fix: look at the ticket data, find the request type that is most frequent and waits longest, and <b>automate that one from start to finish</b>. Then the next. Each automated type takes load off the queue, so the remaining tickets get faster too.', status: 'fix', flow: ['plat>iac', 'iac>db'], ok: ['iac'], labels: { iac: { label: 'Infra API', sub: 'database: automated' } }, badges: { iac: ['no ticket', 'ok'] }, tone: 'ok' },
        { text: '<b>A ticket queue is the right choice only</b> for rare, risky or one-off requests, where a specialist should think about each case. <b>It is the wrong choice</b> for anything many teams ask for every week. A form in front of the queue changes nothing.', status: 'choose', nodes: ['portal', 'plat'], badges: { plat: ['tickets for rare cases only', 'info'] } }
      ]
    },
    {
      id: 'mandate', title: 'A platform that is forced on teams', tone: 'warn',
      steps: [
        { text: 'Management <b>orders</b> every service to move to the new platform by the third quarter. Nobody asked the teams what was slowing them down. This is the wrong start: the platform was built before its users were understood.', status: 'wrong', flow: ['plat>portal', 'dev>portal'], warn: ['portal'], badges: { portal: ['mandatory', 'warn'] } },
        { text: 'The template does not support event-driven services (services that react to messages), which half the teams build. Those teams copy the template and change it by hand (they <b>fork</b> it). Now there are many private versions that the platform team cannot upgrade.', status: 'problem', flow: ['portal>scaf', 'scaf>repo'], warn: ['repo'], badges: { repo: ['forked', 'warn'] } },
        { text: 'The adoption number says 100%, because use is compulsory. But satisfaction falls and lead time does not improve. <b>The order hid the signal:</b> when nobody may say no, you cannot see that the product is not good enough.', status: 'problem', nodes: ['dev'], err: ['dev'], badges: { dev: ['unhappy', 'err'] }, tone: 'warn' },
        { text: 'The fix: make the platform <b>opt-in</b> (teams choose it), interview the teams that forked the template, add a path for event-driven services, and use <b>voluntary adoption</b> as the measure of success.', status: 'fix', flow: ['dev>portal', 'portal>scaf'], ok: ['scaf', 'portal'], tone: 'ok' },
        { text: '<b>Choose opt-in</b> for golden paths: teams that choose a path tell you it works, and teams that avoid it tell you what is missing. <b>Choose a mandate only for guardrails</b>, the security and compliance rules that every service must meet whichever path it takes.', status: 'choose', nodes: ['portal', 'plat'], badges: { portal: ['opt-in paths, mandatory rules', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Hundreds of services: one fix for all of them', tone: 'info',
      steps: [
        { text: 'A serious, publicly listed security flaw (a Common Vulnerabilities and Exposures (CVE) entry) is found in the base image: the common starting layer that every service is packaged on. The organisation has <b>300 services</b> in 40 teams, and all of them need the fix.', status: 'problem', nodes: ['cat'], warn: ['k8s'], badges: { k8s: ['CVE', 'warn'] } },
        { text: 'The catalog records which <b>template version</b> each service was created from, and who owns it. So the platform team knows within minutes which services are affected: 240 were built from the golden path.', status: 'correct', flow: ['portal>cat'], badges: { cat: '240 on path' } },
        { text: 'The platform team fixes the template once and opens automated pull requests (proposed code changes) for the 240 services built from it. Their pipelines test each one and roll it out. One team has fixed 240 services.', status: 'fix', flow: ['plat>portal', 'portal>scaf', 'scaf>repo', 'repo>ci', 'ci>k8s'], ok: ['ci', 'k8s'] },
        { text: 'The other 60 services left the golden path at some point. Their owners must find and fix the flaw by hand. This is the real <b>price of leaving the paved road</b>: freedom now, and all the maintenance later.', status: 'tradeoff', nodes: ['dev'], warn: ['dev'], badges: { dev: ['60 manual', 'warn'] } },
        { text: '<b>Stay on the golden path</b> unless the service has a real need the path cannot meet. <b>Leaving is allowed</b>, and sometimes right for an unusual workload, but that team then owns every future upgrade. Record the template version in the catalog, or this kind of mass fix is not possible.', status: 'choose', nodes: ['cat', 'scaf'], badges: { cat: ['version recorded', 'info'] } }
      ]
    },
    {
      id: 'tvp', title: 'Starting small: the thinnest platform that helps', tone: 'info',
      steps: [
        { text: 'Month 1: the whole platform is a <b>wiki page and one template repository</b>. Teams copy it. There is no portal yet. For a handful of teams this is correct: it already removes most of the repeated work and costs almost nothing.', status: 'correct', nodes: ['docs', 'repo'], labels: { docs: { label: 'Wiki page', sub: 'how we deploy' } }, hidden: ['portal', 'scaf', 'cat'] },
        { text: 'The ticket data shows that databases are the most requested item and wait the longest. So the team builds <b>one piece of automation</b> for exactly that: a reusable database definition (a Terraform module) run by a pipeline. The next step was chosen by data.', status: 'correct', flow: ['plat>iac', 'iac>db'], hidden: ['portal', 'scaf', 'cat'], ok: ['iac'] },
        { text: 'With 15 teams, a new pain appears: nobody can answer "who owns this service?". Only now do a <b>catalog and a portal</b> earn their cost, so now they are built.', status: 'correct', flow: ['dev>portal', 'portal>cat'], ok: ['cat'] },
        { text: 'Every step answered a problem that users really had and that was measured. The platform grew <b>only as thick as needed</b>, and nothing was built that nobody uses.', status: 'correct', nodes: ['plat'], ok: ['plat'], badges: { plat: ['pulled, not pushed', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose the thinnest platform</b> (pages, templates, a few automations) when you have few teams or are just starting. <b>Add a portal and catalog</b> when there are too many services to keep track of without them. <b>Do not start</b> with a full platform built for needs you have only imagined.', status: 'choose', nodes: ['plat', 'docs'], badges: { plat: ['grow on demand', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask two questions: <b>how many product teams are there, and what do they wait for most often?</b> The answers decide how much platform is worth building.', status: 'choose', nodes: ['dev', 'plat'], badges: { plat: ['size to the need', 'info'] } },
        { text: '<b>One or two teams:</b> choose a shared how-to page and a template repository. A platform team would cost more than it saves.', status: 'correct', nodes: ['docs', 'repo'], ok: ['docs', 'repo'], badges: { repo: ['template', 'ok'] }, tone: 'ok' },
        { text: '<b>Several teams waiting on tickets:</b> choose self-service golden paths for the most frequent requests, starting with the one that waits longest. Keep tickets for the rare cases.', status: 'correct', flow: ['dev>portal', 'portal>scaf', 'scaf>iac', 'iac>db'], ok: ['scaf', 'iac'], badges: { scaf: ['golden path', 'ok'] }, tone: 'ok' },
        { text: '<b>Dozens of teams and hundreds of services:</b> a full platform with a portal and a catalog pays off. The price is a staffed team to run it as a product. With too few people it stays half-built.', status: 'tradeoff', flow: ['dev>portal', 'portal>cat'], nodes: ['plat'], badges: { cat: ['owners known', 'ok'], plat: ['needs staff', 'warn'] } },
        { text: '<b>Adoption:</b> choose opt-in for golden paths and make only the security and compliance rules mandatory. <b>Measure</b> lead time, time to first deploy, voluntary adoption and developer satisfaction.', status: 'correct', flow: ['dev>portal'], ok: ['portal'], badges: { portal: ['opt-in', 'ok'] }, tone: 'ok' },
        { text: '<b>Never:</b> a portal form that only opens a ticket; an order to use a platform that teams do not want; a platform built before talking to its users; or building every tool yourself when open source exists.', status: 'wrong', nodes: ['portal', 'plat', 'iac'], err: ['portal'], badges: { portal: ['not a ticket form', 'err'] }, tone: 'err' }
      ]
    }
  ],
  knobs: {
    intro: 'You decide how an organisation with 30 product teams gets its infrastructure. Pick a model and an adoption rule, set the two sliders, then read the diagram, the meters and the verdict below it. A green bar is good and a red bar is bad. The meters are <em>illustrative</em>: they are built from the number of hand-offs, from how queues behave, and from the reasoning about adoption on this page, not from a survey.',
    meterHelp: {
      'Lead time, new service': 'Days from "we need a new service" to the service running in production, including 2 days of coding. Lower is better.',
      'Hand-offs per new service': 'How many of the 4 requests a new service needs still go to another team and wait. Lower is better; 0 means fully self-service.',
      'Cognitive load (feature team)': 'How much a product team must know about infrastructure tools to ship. Lower is better (a fuller bar means lower load).',
      'Standardisation': 'How alike the services are built. Higher is better: alike services are easier to secure, operate and upgrade.',
      'Platform cost': 'People working on the platform and not on product features. Lower is cheaper, but too few people for the chosen model leaves it half-built.',
      'Developer satisfaction': 'How developers rate the way they get infrastructure. Higher is better.',
      'Voluntary adoption': 'Share of teams that choose the platform when they are free not to. Higher is better. "Unknown (forced)" means use is compulsory, so the number tells you nothing.'
    },
    diagram: {
      title: 'How a new service gets its infrastructure',
      nodes: [
        { id: 'dev', label: 'Feature team', sub: 'needs database + service', kind: 'team', wide: [100, 150], tall: [210, 0], tip: 'The platform user.' },
        { id: 'tq', label: 'Ticket queue', sub: 'ops team', kind: 'queue', wide: [330, 60], tall: [70, 110], tip: 'Each request waits for a human.' },
        { id: 'sc', label: 'Shared scripts', sub: 'wiki + repo', kind: 'compute', wide: [330, 150], tall: [210, 110], tip: 'Copy-paste automation each team runs itself.' },
        { id: 'portal', label: 'Portal', sub: 'golden paths', kind: 'edge', wide: [330, 250], tall: [350, 110], tip: 'Self-service templates.' },
        { id: 'plat', label: 'Platform team', sub: '6 people', kind: 'team', wide: [580, 60], tall: [70, 220], tip: 'Builds and runs the platform.' },
        { id: 'iac', label: 'Infra API', sub: 'modules', kind: 'compute', wide: [580, 250], tall: [350, 220], tip: 'Terraform modules or Crossplane claims.' },
        { id: 'cat', label: 'Catalog', sub: 'owners + scorecards', kind: 'store', wide: [580, 150], tall: [210, 220], tip: 'Full IDP only.' },
        { id: 'prod', label: 'Production', sub: 'running service', kind: 'service', wide: [850, 150], tall: [210, 330], tip: 'Where value is delivered.' }
      ],
      edges: [
        { from: 'dev', to: 'tq' }, { from: 'tq', to: 'plat' }, { from: 'plat', to: 'prod', bend: 0.15 },
        { from: 'dev', to: 'sc' }, { from: 'sc', to: 'prod' },
        { from: 'dev', to: 'portal' }, { from: 'portal', to: 'iac' }, { from: 'iac', to: 'prod' },
        { from: 'portal', to: 'cat', dashed: true }, { from: 'plat', to: 'cat', dashed: true }
      ]
    },
    controls: [
      { id: 'model', label: 'How teams get infrastructure (platform model)', hint: 'The basic arrangement between the product teams and the people who know the infrastructure.', type: 'seg', value: 'portal', options: [
        { v: 'tickets', l: 'Tickets to an ops team (ticket-ops)', hint: 'Every request is a ticket that a specialist handles by hand. Strong central control. Cost: every request waits in a queue, and the wait explodes when the ops team is busy. The coverage slider has no effect here.' }, { v: 'scripts', l: 'Shared scripts', hint: 'A wiki and a repository of scripts that each team copies and runs itself. No queue and almost no platform cost. Cost: every team must understand the tools, and the copies drift apart. Coverage is limited to 40% in this model.' }, { v: 'portal', l: 'Self-service + golden paths', hint: 'A portal with supported templates: pick one and get a standard service in minutes. Little waiting and alike services. Cost: a platform team of about 5 people here, and requests outside the templates still need a ticket.' }, { v: 'idp', l: 'Full internal developer platform', hint: 'Golden paths plus a catalog of every service and its owner, quality scorecards and plugins. Best overview at large scale. Cost: about 10 people here; with fewer it stays half-built.' }] },
      { id: 'adopt', label: 'Must teams use it? (adoption rule)', hint: 'Whether teams are ordered onto the platform or choose it. This decides what the adoption number means.', type: 'seg', value: 'optin', options: [
        { v: 'mandate', l: 'Mandatory', hint: 'Every team must use the platform. Fast standardisation. Cost: adoption reads 100% whatever the quality, so you lose the signal that something is wrong, and unhappy teams work around it.' }, { v: 'optin', l: 'Opt-in (teams choose)', hint: 'The platform is offered like a product and has to be good enough to be chosen. Adoption becomes an honest measure. Cost: standardisation comes more slowly, and some teams stay off the path.' }] },
      { id: 'size', label: 'People in the platform team', hint: 'More people shorten queues and can build more, but they are people not building product features. Each model needs a different minimum.', type: 'range', min: 1, max: 30, step: 1, value: 6, unit: 'people' },
      { id: 'cov', label: 'Share of common requests the golden paths cover', hint: 'What part of everyday requests can be fulfilled with no ticket. Higher is better; whatever is not covered still goes to a person.', type: 'range', min: 0, max: 100, step: 5, value: 60, unit: '%' }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const c = s.model === 'tickets' || s.model === 'scripts' ? Math.min(s.cov, s.model === 'scripts' ? 40 : 0) / 100 : s.cov / 100;
      const need = { tickets: 10, scripts: 3, portal: 5, idp: 10 }[s.model];
      const staff = s.size / need;                                      // staffing ratio vs what the model needs for 30 teams
      const rho = s.model === 'tickets' ? clamp(0.97 - (s.size - 6) * 0.025) : clamp(0.8 - (s.size - need) * 0.03);
      const queueWait = 0.5 * rho / Math.max(0.03, 1 - rho);            // M/M/1-style wait, 0.5-day service
      const manualTicks = 4 * (1 - c);                                   // 4 requests per new service
      const selfDays = s.model === 'scripts' ? 0.5 : 0.05;
      let lead = 2 + manualTicks * (queueWait + 0.5) + 4 * c * selfDays;
      const mandatePain = s.adopt === 'mandate' && (s.cov < 60 || s.model === 'tickets' || s.model === 'scripts');
      if (mandatePain) lead *= 1.15;
      let load = { tickets: 0.5, scripts: 0.8, portal: 0.45, idp: 0.3 }[s.model] - c * 0.2 + (mandatePain ? 0.1 : 0);
      let std = { tickets: 0.6, scripts: 0.25, portal: 0.7, idp: 0.85 }[s.model] * (0.6 + 0.4 * c) + (s.adopt === 'mandate' ? 0.12 : 0);
      const costPeople = s.size;
      let sat = { tickets: 0.2, scripts: 0.4, portal: 0.65, idp: 0.75 }[s.model] + (c - 0.5) * 0.3 + (s.adopt === 'optin' ? 0.08 : (mandatePain ? -0.25 : -0.05)) - (staff < 0.6 && s.model !== 'scripts' ? 0.15 : 0);
      if (s.model === 'idp' && staff < 0.6) { lead *= 1.2; sat -= 0.1; }
      const adoption = s.model === 'tickets' ? 1 : s.adopt === 'mandate' ? 1 : clamp(0.15 + c * 0.75 + (s.model === 'idp' ? 0.05 : 0));
      [load, std, sat] = [load, std, sat].map(clamp);
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Lead time, new service', v: '≈ ' + lead.toFixed(1) + ' days', s: clamp(1 - (lead - 2) / 18), hint: 'illustrative' },
        { k: 'Hand-offs per new service', v: manualTicks.toFixed(1), s: clamp(1 - manualTicks / 4) },
        { k: 'Cognitive load (feature team)', v: lvl(load), s: clamp(1 - load) },
        { k: 'Standardisation', v: lvl(std), s: std },
        { k: 'Platform cost', v: costPeople + ' people', s: clamp(1 - costPeople / 30), hint: s.size < need * 0.6 ? 'understaffed' : '' },
        { k: 'Developer satisfaction', v: lvl(sat), s: sat },
        { k: 'Voluntary adoption', v: s.adopt === 'mandate' || s.model === 'tickets' ? 'unknown (forced)' : Math.round(adoption * 100) + '%', s: s.adopt === 'mandate' || s.model === 'tickets' ? 0.3 : adoption }
      ];
      const notes = [];
      if (s.model === 'tickets') notes.push('Every request is a hand-off. With the ops team busy ' + Math.round(rho * 100) + '% of the time, the wait is about <b>' + queueWait.toFixed(1) + ' days per ticket</b>. Queues grow sharply once a team is more than about 80% busy.');
      if (s.model === 'scripts') notes.push('Shared scripts remove the queue but push the work, and the knowledge of the infrastructure tools, onto every team: <b>high cognitive load, and copies that drift apart</b>. Coverage is capped at 40% here.');
      if (s.model === 'portal' || s.model === 'idp') notes.push('Golden paths cover ' + s.cov + '% of requests; the other ' + (100 - s.cov) + '% still go to a person. Automate the ticket type that is <b>most frequent and waits longest</b> next.');
      if (s.model === 'idp' && staff < 0.6) notes.push('A full internal developer platform (portal, catalog, scorecards, plugins) run by ' + s.size + ' people is <b>under-staffed</b> and will stay half-built. Start thinner.');
      if (mandatePain) notes.push('<b>Forcing a weak platform on teams</b> hides the signal: adoption reads 100% while teams copy and change the templates and satisfaction falls.');
      if (s.adopt === 'optin' && (s.model === 'portal' || s.model === 'idp')) notes.push('Opt-in makes <b>voluntary adoption</b> your measure of success: if teams do not choose the platform, it is not good enough yet.');
      let verdict;
      if (s.model === 'tickets') verdict = '❌ <b>Bad for an organisation with many teams.</b> Every request waits for the ops team, which becomes the bottleneck: about ' + lead.toFixed(0) + ' days for a change that takes 2 days to code. Acceptable only for very few teams or for rare, risky requests. <b>To fix it:</b> choose "self-service + golden paths" and automate the most frequent requests first.';
      else if (s.model === 'scripts') verdict = '⚠ <b>Fast, but every team is on its own.</b> Good as a start for a few teams. For 30 teams it means 30 slightly different copies of the plumbing and a high load on every team. <b>To fix it:</b> turn the scripts into supported golden paths ("self-service + golden paths").';
      else if (mandatePain) verdict = '⚠ <b>Bad: teams are being forced onto a platform that does not cover their needs yet.</b> The order hides the complaints you need to hear. <b>To fix it:</b> raise golden-path coverage to 60% or more, and switch to opt-in until teams choose the platform by themselves.';
      else if (s.model === 'idp' && staff < 0.6) verdict = '⚠ <b>Too much platform for the team you have.</b> A full internal developer platform needs about 10 people here. <b>To fix it:</b> add people, or choose "self-service + golden paths", which delivers more with a small team.';
      else if (s.cov >= 60 && s.adopt === 'optin') verdict = '✅ <b>Good for an organisation with many product teams.</b> Most requests need no ticket, teams choose the platform freely, and they need to know little about the infrastructure. This is "platform as a product". The cost: a permanent platform team. Keep measuring lead time and satisfaction.';
      else verdict = '👍 <b>Workable, not finished.</b> The model is right, but too many requests still end up as tickets' + (s.adopt === 'mandate' ? ', and with mandatory use you cannot tell whether teams like it' : '') + '. <b>To improve it:</b> raise golden-path coverage so most new services never need a ticket' + (s.adopt === 'mandate' ? ', and consider opt-in' : '') + '.';
      const hide = { tickets: ['sc', 'portal', 'iac', 'cat'], scripts: ['tq', 'portal', 'iac', 'cat'], portal: ['sc', 'cat'], idp: ['sc'] }[s.model];
      const flow = s.model === 'tickets' ? ['dev>tq', 'tq>plat', 'plat>prod'] : s.model === 'scripts' ? ['dev>sc', 'sc>prod'] :
        ['dev>portal', 'portal>iac', 'iac>prod'].concat(s.model === 'idp' ? ['portal>cat'] : []).concat(c < 1 ? ['dev>tq', 'tq>plat'] : []);
      if (s.model !== 'tickets' && s.model !== 'scripts' && c >= 1) hide.push('tq');
      return {
        metrics, verdict, notes, hide, flow,
        labels: { plat: { label: 'Platform team', sub: s.size + ' people' }, portal: { label: s.model === 'idp' ? 'Backstage platform' : 'Portal', sub: s.cov + '% golden path' }, tq: { label: 'Ticket queue', sub: Math.round(rho * 100) + '% busy' } },
        warn: (s.model === 'scripts' ? ['sc'] : []).concat(mandatePain ? ['portal'] : []),
        err: s.model === 'tickets' ? ['tq'] : [],
        ok: (s.model === 'portal' || s.model === 'idp') && c >= 0.6 ? ['portal', 'iac'] : [],
        badges: { dev: ['≈ ' + lead.toFixed(0) + ' days', lead > 10 ? 'err' : lead > 5 ? 'warn' : 'ok'] }
      };
    }
  },

  widget: {
    title: 'Lead-time simulator: ticket queue vs golden path',
    caption: 'A product team needs a <b>database</b>, a <b>place to run its service</b> and a <b>pipeline</b>. Then it writes two days of code and deploys. The top panel does this with tickets: four tickets, each waiting in the queue of a busy ops team. The bottom panel uses one golden-path template. Grey bars are waiting, coloured bars are someone working, and both panels share one time axis in days.<br><br>The slider sets how busy the ops team is (its <b>utilisation</b>). The average wait per ticket follows a standard queueing formula (called M/M/1): wait = busy share ÷ (1 − busy share) × the half day of work a ticket needs. Each run draws random waits around that average.<br><br><b>Try this order.</b> 1) Press <b>Run</b> at 85%: the coding takes 2 days in both panels, and all the extra time in the top panel is grey waiting. That waiting is the problem. 2) Drag the slider from 50% to 95%: the average wait goes from half a day to 9.5 days per ticket. A team that is "efficiently" busy all the time makes everyone else wait. 3) Press <b>New sample</b> a few times to see how unpredictable the ticket route is. The golden path stays the same every time. The log says which result is the good one.'
  },

  realWorld: {
    intro: 'From Netflix\'s paved road and Spotify\'s golden paths to a CNCF definition and DORA data. Every item links to its source.',
    timeline: [
      { when: '2017–2018', who: 'Netflix', title: 'The paved road and full-cycle developers', text: 'Netflix described central teams that build a <b>paved road</b> of frameworks and tools so that developers can <b>operate what they build</b>. Netflix stresses that the paved road is <b>not mandatory</b>: teams may leave it, and then own the extra work.', src: 0 },
      { when: '2020', who: 'Spotify', title: 'Golden Paths against fragmentation', text: 'Spotify explained that golden paths, "the opinionated and supported path" to build something, began as a Hack Week tutorial for backend engineers and grew into one path per discipline, to fight fragmentation in tools and practices.', src: 1 },
      { when: 'March 2020', who: 'Spotify', title: 'Backstage open-sourced', text: 'Spotify released its internal developer portal, <b>Backstage</b>, as open source: a software catalog, software templates (the scaffolder) and TechDocs, extensible with plugins. The CNCF accepted it into the <b>Sandbox in September 2020</b>.', src: 2 },
      { when: 'March 2022', who: 'CNCF', title: 'Backstage moves to Incubation', text: 'The CNCF Technical Oversight Committee voted to accept Backstage as an <b>incubating project</b>.', src: 3 },
      { when: '2019 →', who: 'Skelton & Pais', title: 'Thinnest Viable Platform', text: 'Team Topologies frames the platform team as one of four team types and argues for the <b>Thinnest Viable Platform</b>: it can be as small as a wiki page; do not make it thicker than necessary.', src: 4 },
      { when: '2021', who: 'Forsgren, Storey et al.', title: 'The SPACE of developer productivity', text: 'ACM Queue 19(1): productivity cannot be reduced to one metric. Five dimensions: <b>Satisfaction and well-being, Performance, Activity, Communication and collaboration, Efficiency and flow</b>. Use several, across at least three dimensions.', src: 5 },
      { when: 'April / Oct 2023', who: 'CNCF TAG App Delivery', title: 'Platforms white paper and maturity model', text: 'The Platforms Working Group published a white paper on what platforms are and why, then (v1, October 2023) a <b>maturity model with 5 aspects and 4 levels</b>. It warns that each aspect should be assessed separately and that each level costs more funding and people.', src: 6 },
      { when: '2024', who: 'DORA (Google Cloud)', title: 'Platforms: gains and a J-curve', text: 'The 2024 Accelerate State of DevOps report associated internal platforms with higher individual productivity but also an <b>8% decrease in throughput and 14% in change stability</b>, and described a J-curve: early gains, a dip, then recovery as the platform matures.', src: 7 }
    ],
    lessons: [
      'Golden paths work because they are <b>optional and better</b>, not because they are enforced (Netflix and Spotify both say so).',
      'Start thin: a documented template and one automated request beat a half-built portal.',
      'Measure with <b>more than one lens</b>: DORA for delivery, SPACE and surveys for experience, adoption for product fit.',
      'Expect a <b>J-curve</b>: a platform adds change before it removes it. Plan for the dip and measure through it.'
    ],
    sources: [
      { title: 'Full Cycle Developers at Netflix (InfoQ summary of the Netflix Tech Blog post)', url: 'https://www.infoq.com/news/2018/06/netflix-full-cycle-developers/', pub: 'InfoQ, 2018' },
      { title: 'How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem', url: 'https://engineering.atspotify.com/2020/8/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem', pub: 'Spotify Engineering, 2020' },
      { title: 'Cloud Native Computing Foundation Accepts Backstage as a Sandbox Project', url: 'https://engineering.atspotify.com/2020/9/cloud-native-computing-foundation-accepts-backstage-as-a-sandbox-project', pub: 'Spotify Engineering, 2020' },
      { title: 'Backstage project joins the CNCF Incubator', url: 'https://cncf.io/blog/2022/03/15/backstage-project-joins-the-cncf-incubator', pub: 'CNCF blog, 2022' },
      { title: 'What is a Thinnest Viable Platform (TVP)?', url: 'https://teamtopologies.com/key-concepts-content/what-is-a-thinnest-viable-platform-tvp', pub: 'teamtopologies.com' },
      { title: 'The SPACE of Developer Productivity', url: 'https://queue.acm.org/detail.cfm?id=3454124', pub: 'Forsgren et al., ACM Queue, 2021' },
      { title: 'Platform Engineering Maturity Model', url: 'https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/', pub: 'CNCF TAG App Delivery, 2023' },
      { title: 'Announcing the 2024 DORA report', url: 'https://cloud.google.com/blog/products/devops-sre/announcing-the-2024-dora-report', pub: 'Google Cloud, 2024' },
      { title: 'Accelerate State of DevOps Report 2024 (PDF)', url: 'https://services.google.com/fh/files/misc/2024_final_dora_report.pdf', pub: 'DORA, 2024' },
      { title: 'Platforms Working Group (white paper and maturity model)', url: 'https://tag-app-delivery.cncf.io/wgs/platforms', pub: 'CNCF TAG App Delivery' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Must teams use it?', '<b>Mandate</b>: everyone must use it. Services become alike quickly, with one way to do things.', '<b>Opt-in, run as a product</b>: teams choose it, so adoption has to be earned and can be measured.', 'Opt-in for golden paths. Make mandatory only the <b>guardrails</b> (security and compliance rules) that every path must meet.'],
      ['Developer portal', '<b>Build on Backstage</b> (open-source software (OSS)): flexible, with many plugins. It needs a team to run it.', '<b>Buy a commercial portal</b> (hosted software as a service, SaaS): a faster start, but less control.', 'Backstage when 3 or more people can own it. A hosted product when the platform team is small.'],
      ['Self-service infrastructure interface', '<b>Terraform modules</b> run by pipelines. Familiar to many teams, and every change shows a plan that a person can review before it is applied.', '<b>Crossplane and Kubernetes APIs</b>: a controller keeps checking and repairing the real resources so they match what was asked for. One API style for everything.', 'Terraform if teams already know it. Crossplane if Kubernetes already manages the rest of your infrastructure.'],
      ['How much platform', '<b>Thinnest Viable Platform</b>: documentation, templates and a few automations.', '<b>Full internal developer platform</b>: portal, catalog, scorecards and environments on demand.', 'Start thin. Add each layer when ticket data or surveys show that teams want it.'],
      ['How flexible the golden path is', '<b>Rigid</b>: one technology stack. Easier to support and upgrade.', '<b>Extensible</b>: several paths and documented ways to step off them.', 'Rigid for the common 80% of cases, with a clear, documented way to leave the path.']
    ]
  },
  failures: [
    { f: 'A ticket-ops platform', detect: 'The portal forms only create tickets. Getting anything still takes days.', fix: 'Automate, from start to finish, the ticket type that is most frequent and waits longest. Publish how many requests go by ticket and how many by self-service.' },
    { f: 'A mandatory platform that teams dislike', detect: 'Adoption reads 100%, but teams copy and change (fork) the templates, survey scores are low and people build workarounds.', fix: 'Make the paths opt-in. Interview the users. Treat every fork as a feature request. Track voluntary adoption.' },
    { f: 'Building everything in-house', detect: 'The platform team maintains its own portal, build system and deploy tool. The roadmap is all plumbing.', fix: 'Buy, or adopt open source, for the common parts (Backstage, a managed build service). Build only the glue that is specific to your company.' },
    { f: 'The platform team is the bottleneck', detect: 'Every change needs a platform approval. The platform backlog grows with the number of teams.', fix: 'Replace approvals with guardrails checked by code. Teams use the platform as a service (the "X-as-a-Service" way of working in Team Topologies) and do not need a joint project for every request.' },
    { f: 'Shelfware: a platform built for imagined users', detect: 'Features are still unused after months. Nobody can name what slows developers down most.', fix: 'Find out what users need first: surveys, sitting with teams, ticket data. Keep a roadmap of problems, not of technologies.' },
    { f: 'Golden paths that rot', detect: 'Services created from template version 1 were never upgraded. Many template versions are still in use.', fix: 'Record the template version in the catalog. Send automated upgrade pull requests. Retire old paths on announced dates.' },
    { f: 'Vanity metrics', detect: 'Reports count portal page views or the number of templates.', fix: 'Report what matters: lead time for changes (from DevOps Research and Assessment, DORA), time to first deploy, adoption and satisfaction. Compare teams on the golden path with teams off it.' }
  ],

  interview: [
    { q: 'What is platform engineering, and how is it different from DevOps?', a: '<p>Platform engineering builds an <b>internal developer platform (IDP)</b>: self-service tools and golden paths (ready-made, supported ways to do common tasks) that let product teams build and run software with less to keep in their heads (less cognitive load). DevOps is a culture of shared ownership between development and operations: "you build it, you run it".</p><p>Platform engineering is one way to make DevOps <b>scale</b>: rather than every team learning every tool, a platform team turns the common needs into a product.</p>', lvl: 'core' },
    { q: 'What does "platform as a product" mean in practice?', a: '<ul><li><b>Users</b>: developers. Find out what they need (interviews, ticket data, surveys).</li><li><b>Roadmap</b> of problems ranked by impact, with a public changelog and announced deprecations.</li><li><b>Service level objectives (SLOs)</b>, measurable promises, for the platform itself.</li><li><b>Adoption, not mandate</b>: voluntary use is the proof of value.</li><li>A <b>product manager</b> or owner for the platform.</li></ul>', lvl: 'core' },
    { q: 'What is a golden path? Should it be mandatory?', a: '<p>Spotify (2020): the <b>opinionated and supported</b> way to build something, for example a Spring Boot service with Postgres, pipeline and dashboards. Netflix calls it the <b>paved road</b> and says explicitly that it is not mandatory.</p><p>Make the path optional but so good that most teams choose it; teams that leave it own the extra work. Mandate only the <b>guardrails</b> (encryption, identity, audit) that any path must meet.</p>', lvl: 'core' },
    { q: 'What is the Thinnest Viable Platform?', a: '<p>Team Topologies (Skelton and Pais, 2019): the smallest platform that speeds up the stream-aligned teams (the teams that build features for customers). It can be just a <b>wiki page</b> of standard practices and a template. Grow it only where teams pull, because every layer has to be run, documented and supported.</p>', lvl: 'core' },
    { q: 'How do you measure whether the platform is working?', a: '<p>Use several lenses, as the SPACE framework (satisfaction, performance, activity, communication, efficiency; Forsgren et al., 2021) recommends:</p><ul><li><b>DevOps Research and Assessment (DORA) metrics</b>: lead time for changes, deployment frequency, change failure rate and time to restore. Compare teams on the golden path with teams off it.</li><li><b>Time to first deploy</b> of a new service, onboarding time.</li><li><b>Adoption</b>: share of new services from templates (voluntary).</li><li><b>Satisfaction</b>: quarterly survey with top friction points.</li><li><b>Ticket rate</b> to the platform team per team.</li></ul><p>Avoid vanity metrics such as page views.</p>', fu: 'What did the 2024 DevOps Research and Assessment (DORA) report find? (Higher individual productivity, but lower throughput and stability on average: a J-curve, a dip before the gain, as platforms mature.)', lvl: 'core' },
    { q: 'Why do ticket queues make lead time explode as the ops team gets busier?', a: '<p>Queueing theory explains it. In the simplest queue model (M/M/1: random arrivals, random work times, one server), the average wait is <b>ρ/(1−ρ) × service time</b>, where ρ is the share of time the team is busy. At 50% busy the wait equals the service time. At 90% it is 9 times the service time; at 95% it is 19 times. A team kept "fully utilised" guarantees long waits, and a new service needs several tickets one after another.</p><p>Self-service takes the person out of the queue, so the wait drops to the run time of the automation.</p>', lvl: 'deep' },
    { q: 'Backstage: what are its core parts and what does it not do?', a: '<p>Spotify open-sourced it in 2020. It is an incubating project of the Cloud Native Computing Foundation (CNCF). Core parts: the <b>software catalog</b> (entries loaded from catalog-info.yaml files), <b>software templates</b> (the scaffolder) and <b>TechDocs</b> (documentation kept next to the code), plus plugins.</p><p>It is a <b>portal, not a platform</b>: it does not create infrastructure or deploy anything by itself. Behind it you still need build-and-deploy pipelines (continuous integration and continuous delivery, CI/CD), an infrastructure API and a place to run services. It also needs a team to own it: it is a framework, not a finished product.</p>', lvl: 'core' },
    { q: 'Design the self-service interface for "give me a Postgres database".', a: '<ol><li>A small, declarative contract (you say what you want, not how to build it): name, owner, size (small, medium or large), environment. Hide the engine version, networking and backups.</li><li>Implement it as a <b>Terraform module</b> run by a pipeline, or as a <b>Crossplane</b> composite resource.</li><li>Build the guardrails in: encryption, backups, tags, a private network, approved regions.</li><li>Register the resource in the catalog with its owner.</li><li>Offer it through the template, the command-line interface (CLI) and GitOps (changes made through a Git repository), all using the same API.</li></ol>', lvl: 'deep' },
    { q: 'You join a company where the platform is mandatory and teams hate it. What do you do?', a: '<ol><li><b>Listen</b>: survey and interview teams. Look at the templates they copied and changed (forks) and at their workarounds.</li><li>Find the three biggest pain points and fix them where everyone can see it.</li><li>Separate the <b>guardrails</b> (they stay mandatory) from the <b>golden paths</b> (they become opt-in).</li><li>Publish a roadmap and the satisfaction scores. Track voluntary adoption.</li><li>Report lead time for teams on the path and off it, to prove the value.</li></ol>', lvl: 'deep' },
    { q: 'Behavioural: Tell me about a time you made a platform team stop being a ticket queue.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> A 7-person infrastructure team got about 250 tickets a month from 30 teams. A new service took around three weeks.</p><p><b>T (task):</b> As architect, cut that without adding people.</p><p><b>A (action):</b> Analysed three months of tickets: databases, Kubernetes namespaces and pipelines were 60% of them. Built one golden-path template (repository, Postgres through a Terraform module, pipeline, dashboards) with two pilot teams, then opened it to all as opt-in. Published the time to first deploy every week.</p><p><b>R (result):</b> In two quarters new services went from weeks to under a day, tickets fell by about half, and 70% of new services used the template voluntarily.</p>', lvl: 'deep' },
    { q: 'Behavioural: How did you convince leadership to fund a platform team?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> Twelve teams each kept their own pipelines and Terraform code. An audit found that encryption was set up differently everywhere.</p><p><b>T (task):</b> Get funding for a platform team in a tight budget.</p><p><b>A (action):</b> Estimated the cost from survey and ticket data: engineer-hours spent on infrastructure work that every team repeats. Described the risk in the terms the auditors used. Proposed a two-quarter pilot of 4 people moved from existing teams, with three measurable goals: a new service in a day, one pipeline template, encryption by default.</p><p><b>R (result):</b> Pilot approved; two of three goals met and the team was made permanent. Lesson: lead with the cost of not doing it.</p>', lvl: 'deep' },
    { q: 'Behavioural: Describe a platform feature that failed and what you learned.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S (situation):</b> We built short-lived preview environments for every pull request. After three months only two teams used them.</p><p><b>T (task):</b> Decide whether to invest more or stop.</p><p><b>A (action):</b> Interviewed eight teams. The environments took 20 minutes to start and had no test data, so teams kept using the shared staging environment. We had built for an imagined need without asking users first.</p><p><b>R (result):</b> We paused it, fixed seeded test data for the two teams that cared, and introduced a rule: no new capability without three committed pilot teams. Lesson: discovery before delivery, even for internal products.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'Backstage scaffolder template.yaml: Spring Boot golden path', lang: 'yaml',
      code: `apiVersion: scaffolder.backstage.io/v1beta3
kind: Template
metadata:
  name: spring-boot-postgres
  title: Spring Boot service with Postgres
  tags: [java, spring-boot, golden-path]
spec:
  owner: group:platform-team
  type: service
  parameters:
    - title: Service details
      required: [name, owner]
      properties:
        name: { type: string, pattern: '^[a-z][a-z0-9-]{2,30}$' }
        owner:
          type: string
          ui:field: OwnerPicker
          ui:options: { catalogFilter: { kind: Group } }
        dbSize: { type: string, enum: [small, medium], default: small }
  steps:
    - id: fetch
      name: Fetch skeleton
      action: fetch:template
      input:
        url: ./skeleton            # Java 21, Spring Boot 3, Dockerfile, CI, catalog-info.yaml
        values: { name: '\${{ parameters.name }}', owner: '\${{ parameters.owner }}', dbSize: '\${{ parameters.dbSize }}' }
    - id: publish
      name: Publish repo
      action: publish:github
      input:
        repoUrl: github.com?owner=acme&repo=\${{ parameters.name }}
        defaultBranch: main
    - id: register
      name: Register in catalog
      action: catalog:register
      input:
        repoContentsUrl: \${{ steps.publish.output.repoContentsUrl }}
        catalogInfoPath: /catalog-info.yaml
  output:
    links:
      - { title: Repository, url: '\${{ steps.publish.output.remoteUrl }}' }
      - { title: Open in catalog, icon: catalog, entityRef: '\${{ steps.register.output.entityRef }}' }`,
      note: 'The skeleton also contains a <code>catalog-info.yaml</code> (<code>kind: Component</code>, <code>spec.owner: \${{ values.owner }}</code>, <code>dependsOn: [resource:\${{ values.name }}-db]</code>) and a Terraform file that calls the module below, so the database is created by the repo\'s own pipeline.'
    },
    {
      title: 'Terraform module as a self-service product interface', lang: 'bash',
      code: `# modules/postgres/variables.tf  -- the whole public contract
variable "name"  { type = string }
variable "owner" { type = string }                 # catalog group, becomes a tag
variable "size" {
  type    = string
  default = "small"
  validation {
    condition     = contains(["small", "medium"], var.size)
    error_message = "size must be small or medium; ask #platform for more."
  }
}

# modules/postgres/main.tf  -- guardrails the user cannot turn off
locals {
  class = { small = "db.t4g.medium", medium = "db.r6g.large" }[var.size]
}
resource "aws_db_instance" "this" {
  identifier                  = var.name
  engine                      = "postgres"
  engine_version              = "16"
  instance_class              = local.class
  allocated_storage           = var.size == "small" ? 20 : 100
  storage_encrypted           = true
  backup_retention_period     = 7
  deletion_protection         = true
  username                    = "app_admin"
  manage_master_user_password = true               # secret lives in Secrets Manager
  db_subnet_group_name        = "private-data"
  publicly_accessible         = false
  tags = { owner = var.owner, service = var.name, managed_by = "platform" }
}

output "endpoint"   { value = aws_db_instance.this.address }
output "secret_arn" { value = aws_db_instance.this.master_user_secret[0].secret_arn }`,
      note: 'Shown as HCL. Three inputs, everything else is the platform\'s opinion. Version the module (<code>source = "...//postgres?ref=v2.3.0"</code>) so you can change the internals without breaking users, exactly like a public API.'
    },
    {
      title: 'Python: DORA lead time for changes from commits and deploys', lang: 'python',
      code: `"""Lead time for changes = commit time -> time that commit runs in production.  (Python 3.11+)"""
from datetime import datetime
from statistics import median, quantiles

commits = {   # sha -> commit timestamp (from git log)
    "a1": "2026-11-02T09:10", "b2": "2026-11-02T15:40",
    "c3": "2026-11-03T11:05", "d4": "2026-11-04T16:20",
}
deploys = [   # production deploys: (time, head sha, shas included since the last deploy)
    ("2026-11-03T10:00", "b2", ["a1", "b2"]),
    ("2026-11-05T09:30", "d4", ["c3", "d4"]),
]

def ts(s: str) -> datetime:
    return datetime.fromisoformat(s)

def lead_times_hours() -> list[float]:
    out = []
    for when, _head, shas in deploys:
        for sha in shas:                       # every commit shipped by this deploy
            out.append((ts(when) - ts(commits[sha])).total_seconds() / 3600)
    return out

lt = lead_times_hours()
p50 = median(lt)
p90 = quantiles(lt, n=10)[-1] if len(lt) >= 2 else lt[0]
print(f"changes: {len(lt)}  median lead time: {p50:.1f} h  p90: {p90:.1f} h")
print("deployment frequency:", len(deploys), "per period")`,
      note: 'DORA measures from <b>commit</b> to running in production, per change, and reports the median. Count every commit a deploy ships, not just the head. Compare teams on and off the golden path, never individuals.'
    },
    {
      title: 'Spring Boot: golden-path starter as an auto-configuration', lang: 'java',
      code: `// acme-platform-starter: a golden-path service gets these defaults from one dependency.
// Listed in META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports
@AutoConfiguration
@EnableConfigurationProperties(PlatformProperties.class)
public class PlatformAutoConfiguration {

  @Bean   // every metric carries owner + tier: dashboards, alerts and cost reports group by team
  @ConditionalOnMissingBean(name = "platformMetricTags")
  MeterRegistryCustomizer<MeterRegistry> platformMetricTags(PlatformProperties p) {
    return registry -> registry.config().commonTags("team", p.team(), "tier", p.tier());
  }

  @Bean   // every RestClient built from Boot's builder identifies the calling service
  @ConditionalOnMissingBean(name = "platformRestClientDefaults")
  RestClientCustomizer platformRestClientDefaults(PlatformProperties p) {
    return builder -> builder.defaultHeader("X-Caller-Team", p.team());
  }
}

// platform.team is written by the scaffolder from the catalog owner. A service
// without an owner fails at startup instead of becoming an orphan in production.
@Validated
@ConfigurationProperties("platform")
public record PlatformProperties(
    @NotBlank String team,
    @DefaultValue("standard") @Pattern(regexp = "critical|standard|batch") String tier) {}`,
      note: 'Teams get the defaults by adding one dependency and can override any bean by defining their own. In Boot 4 <code>MeterRegistryCustomizer</code> and <code>RestClientCustomizer</code> moved to new packages, so the starter is versioned per Boot line.'
    }
  ],

  related: ['conways-law', 'infrastructure-as-code', 'gitops', 'deployment-strategies', 'architecture-governance', 'structured-upskilling']
});
