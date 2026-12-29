SD.register({
  slug: 'threat-modeling',
  domain: 7,
  title: 'Threat Modeling',
  examples: 'STRIDE, OWASP, attack trees',
  tagline: 'Draw what you are building, mark where <b>trust changes</b>, ask <b>what can go wrong</b> at every element, and turn the answers into <b>tracked mitigations</b> before the code ships.',
  tldr: {
    problem: 'Most serious security bugs are <b>design</b> bugs, not typing mistakes: a missing permission check, an incoming call from another company (a webhook) that nobody verifies, an admin path straight to the database. Code scanners and penetration tests (pen tests: hired attackers who probe the finished system) find them late, when the fix means rebuilding.',
    idea: 'Draw the system as a <b>data-flow diagram</b> (DFD): the outside parties, your processes, your data stores, and the arrows of data between them. Mark the <b>trust boundaries</b>: the lines where data passes from a part you trust less to a part you trust more. Then walk each element with <b>STRIDE</b> (a checklist of six kinds of threat): <b>S</b>poofing (pretending to be someone else), <b>T</b>ampering (changing data), <b>R</b>epudiation (denying an action), <b>I</b>nformation disclosure (leaking data), <b>D</b>enial of service (making it unavailable), <b>E</b>levation of privilege (gaining rights you should not have). Rate what you find, and put each threat with its <b>mitigation</b> (the control that reduces it) in the backlog.',
    insight: 'Threat modeling is <b>four questions</b> (from Adam Shostack), not a tool: what are we working on, what can go wrong, what are we going to do about it, did we do a good enough job? In an interview say: "lightweight, once per feature, owned by the developers with a security champion (a developer trained to lead the session), focused on flows that cross trust boundaries, and kept in the repository next to the code".',
    numbers: [
      { v: '4 questions', l: 'Shostack\'s framework, adopted by the Threat Modeling Manifesto (2020)' },
      { v: '6 letters', l: 'STRIDE, the six threat categories, by Kohnfelder &amp; Garg, Microsoft, Apr 1999' },
      { v: '2–4 h', l: 'length of one session for a small feature (<em>rule of thumb</em>)' }
    ]
  },

  intro: {
    what: 'Security problems come in two kinds. A <b>coding bug</b> is a mistake in how something was written, and tools can often find it. A <b>design flaw</b> is different: the code does exactly what the design says, and the design itself is unsafe. No scanner finds that, because nothing is "wrong" in the code.<br><br>A <b>threat</b> is something bad that could happen to the system: someone reads data they should not, fakes a message, or takes the service down. <b>Threat modeling</b> is a structured way to <b>find the threats in a design before you build it</b>.<br><br>First you draw. The drawing is a <b>data-flow diagram (DFD)</b> with four kinds of element: <b>external entities</b> (people and systems you do not control, such as a browser or a payment company), <b>processes</b> (your running code), <b>data stores</b> (databases, files), and <b>data flows</b> (the arrows that carry data between them). Then you mark each <b>trust boundary</b>: a line where the level of trust changes, such as between the internet and your API. Data that crosses such a line comes from a place you trust less, so it must be checked.<br><br>Then you ask what can go wrong at each element. The usual checklist is <b>STRIDE</b>, one letter per kind of threat:<br>• <b>S</b>poofing: pretending to be someone or something else.<br>• <b>T</b>ampering: changing data or code without permission.<br>• <b>R</b>epudiation: doing something and later denying it, when you have no proof.<br>• <b>I</b>nformation disclosure: data reaching someone who should not see it.<br>• <b>D</b>enial of service: making the system slow or unavailable.<br>• <b>E</b>levation of privilege: getting rights you were not given.<br><br>Last, every threat gets a <b>decision</b>: <b>mitigate</b> it (add a control that reduces it), <b>eliminate</b> it (remove the risky feature), <b>transfer</b> it (another party carries the risk), or <b>accept</b> it (a named owner signs off). Each decision gets an owner and a ticket.<br><br>Why it matters: on a whiteboard, changing a design costs minutes. After launch the same change costs weeks. Threat modeling moves the finding to the cheap moment.',
    analogy: {
      icon: '🏠',
      title: 'Walking a house plan with a burglar\'s eyes',
      text: 'Before building a house you look at the <b>floor plan</b> (the data-flow diagram) and ask: where are the doors and windows (entry points), which doors lead from the street into private rooms (trust boundaries), where are the valuables kept (data stores)? For each door you ask the same checklist: can someone fake a key, break the lock, sneak out unseen? Then you decide on locks, alarms and safes. The analogy breaks in one way: software doors change every sprint, so the walk-through has to be repeated, not done once.'
    },
    problem: 'A team ships a checkout service. When a customer pays, the payment provider calls a URL on the service to say so. Such a call from another company is a <b>webhook</b>. The service receives "payment succeeded for this order" and marks the order as paid.<br><br>Nobody asked: <b>who else can call that URL?</b> The answer is anyone on the internet. Six months later an attacker sends fake "payment succeeded" webhooks for their own orders and walks off with the goods.<br><br>No scanner flagged it, because the code did exactly what it was designed to do. The flaw was in the design: a message from outside was trusted without proof of who sent it. In STRIDE terms this is <b>spoofing</b>. One question in a design meeting would have found it.<br><br><b>How do you find flaws in the design itself, early, while they are cheap to fix?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Security review at the end',
        text: 'The team designs and builds the feature, then asks the security team for a <b>pen test</b> (a penetration test: experts attack the finished system) the week before launch. It feels efficient, because experts look at the real thing. <b>This works until</b> the test finds a flaw in the design, not just in the code. By then the design is already built.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Dev team', sub: 'design + build', kind: 'team', at: [70, 0] },
            { id: 'app', label: 'Checkout', sub: 'shipped code', kind: 'service', at: [210, 110] },
            { id: 'sec', label: 'Pen test', sub: 'week before go-live', kind: 'person', at: [350, 220] }
          ],
          edges: [{ from: 'dev', to: 'app' }, { from: 'app', to: 'sec' }],
          flow: ['dev>app', 'app>sec']
        }
      },
      {
        stage: 'breaks',
        title: 'Design flaws found too late, or never',
        text: 'The pen test finds that the webhook accepts calls from anyone. Fixing it needs signing keys, a new agreement with the provider and a database change. The launch slips, or the risk is "accepted" in a hurry. And the tester had only a few days, so flaws outside that time are never found. <b>This is the problem:</b> a design flaw found after the build is expensive, and a test at the end finds only what it has time for.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Dev team', sub: 'rework', kind: 'team', at: [70, 0] },
            { id: 'app', label: 'Checkout', sub: 'webhook open', kind: 'service', at: [210, 110] },
            { id: 'sec', label: 'Pen test', sub: '3-day time box', kind: 'person', at: [350, 220] },
            { id: 'atk', label: 'Attacker', sub: 'fake "paid"', kind: 'external', at: [70, 220] }
          ],
          edges: [{ from: 'dev', to: 'app' }, { from: 'app', to: 'sec' }, { from: 'atk', to: 'app' }],
          flow: ['atk>app', 'app>sec'],
          err: ['app'],
          warn: ['dev'],
          badges: { app: ['spoofed webhook', 'err'], dev: ['launch slips', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Model the design, per feature',
        text: 'Before coding, the team draws the <b>data-flow diagram</b> and sees that the webhook crosses a <b>trust boundary</b>. They ask the STRIDE questions. "Spoofing: who can send this?" leads to signed webhooks in the design: each message carries a keyed checksum, a hash-based message authentication code (HMAC), that only the real provider can produce. The pen test later confirms the design instead of discovering the flaw. <b>This is the fix because</b> the flaw is found when changing the design costs minutes. For a change that adds no new data flow, a one-line checklist question is enough.',
        scene: {
          nodes: [
            { id: 'dev', label: 'Dev team', sub: '+ champion', kind: 'team', at: [70, 0] },
            { id: 'tm', label: 'Threat model', sub: 'DFD + STRIDE', kind: 'policy', at: [350, 0] },
            { id: 'app', label: 'Checkout', sub: 'HMAC webhooks', kind: 'service', at: [210, 110] },
            { id: 'sec', label: 'Pen test', sub: 'confirms', kind: 'person', at: [350, 220] }
          ],
          edges: [{ from: 'dev', to: 'tm' }, { from: 'tm', to: 'app' }, { from: 'app', to: 'sec' }],
          flow: ['dev>tm', 'tm>app', 'app>sec'],
          ok: ['app', 'tm'],
          badges: { app: ['spoofing mitigated', 'ok'] }
        }
      }
    ],
    usedBy: ['Microsoft Security Development Lifecycle (SDL)', 'OWASP (the Open Worldwide Application Security Project): Threat Dragon, pytm, Threat Modeling Cheat Sheet', 'Secure Software Development Framework (SSDF) of the US National Institute of Standards and Technology (NIST), special publication (SP) 800-218', 'AWS and Azure well-architected security guidance', 'Card-payment rules, PCI DSS (Payment Card Industry Data Security Standard), and medical-device security submissions to the US Food and Drug Administration (FDA)'],
    whenToUse: [
      'A new feature adds a data flow that crosses a trust boundary (new API, webhook, third party, admin path)',
      'The system handles money, personal data, credentials or safety-relevant actions',
      'A design review or an architecture decision record (ADR) is about to fix the shape of something hard to change later'
    ],
    whenNot: [
      'Pure refactors and text changes with no new flows: a checklist question in the pull request (PR) template is enough',
      'Finding bugs in existing code: use static application security testing (SAST), a scanner that reads source code, dependency scanning and tests (see <a href="devsecops.html">DevSecOps &amp; Supply Chain</a>)',
      'Deciding network-level trust between workloads: that is <a href="zero-trust.html">Zero Trust Architecture</a>, which a threat model then checks'
    ],
    glossary: [
      { term: 'Threat', def: 'Something bad that could happen to the system, described as what an attacker could do: "send a fake payment message".' },
      { term: 'DFD', def: 'Data-flow diagram: external entities, processes, data stores and the data flows between them.' },
      { term: 'External entity / process / data store / data flow', def: 'The four kinds of DFD element. An external entity is a person or system you do not control. A process is your running code. A data store holds data. A data flow is an arrow that carries data.' },
      { term: 'Trust boundary', def: 'A line where the level of trust changes, for example internet to your API, or your service to a third party.' },
      { term: 'STRIDE', def: 'Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege: six threat categories.' },
      { term: 'Webhook', def: 'An HTTP call that another company\'s system makes to your URL to tell you that something happened, such as "payment succeeded".' },
      { term: 'HMAC', def: 'Hash-based message authentication code: a checksum computed from a message and a shared secret key. Only someone with the key can produce it, so it proves who sent the message and that it was not changed.' },
      { term: 'Attack tree', def: 'A tree with an attacker goal at the root. Below it are the ways to reach the goal: alternatives (OR) or steps that are all needed (AND).' },
      { term: 'Mitigation', def: 'A control that removes or reduces a threat, such as authentication, signing, encryption or rate limiting.' },
      { term: 'Residual risk', def: 'The risk that remains after mitigations, which someone with authority must accept explicitly.' },
      { term: 'Security champion', def: 'A developer in the team trained to lead threat-model sessions and pull in security experts when needed.' },
      { term: 'Pen test', def: 'Penetration test: security experts attack the finished system, within a fixed time, to find weaknesses.' },
      { term: 'Bug bar', def: 'A short fixed table that says which kinds of finding count as critical, high, medium or low, with examples. It replaces arguing about scores.' },
      { term: 'CVSS', def: 'Common Vulnerability Scoring System from FIRST (the Forum of Incident Response and Security Teams): a 0–10 severity score for vulnerabilities; v4.0 since Nov 2023.' },
      { term: 'DREAD', def: 'An older Microsoft scoring method: Damage, Reproducibility, Exploitability, Affected users, Discoverability. Quick, but two people rarely give the same score.' },
      { term: 'LINDDUN', def: 'A checklist like STRIDE, but for privacy threats: ways the system can harm the person the data is about.' },
      { term: 'Personally identifiable information (PII)', def: 'Data about a person who can be identified, such as a name, email or card number.' },
    { term: 'MFA', def: 'Multi-factor authentication: logging in needs a second proof, such as a phone prompt, on top of the password.' },
      { term: 'IDOR / BOLA', def: 'Insecure direct object reference (IDOR), which the OWASP API list calls broken object level authorization (BOLA): changing an id in a request shows you another user\'s record, because nobody checks that the record is yours.' }
    ]
  },

  requirements: {
    functional: [
    'Answer the <b>four questions</b> every time: what are we working on, what can go wrong, what will we do about it, did we do a good enough job',
    'Start from a <b>DFD with trust boundaries</b>; every flow that crosses one gets explicit attention',
    'List threats in a fixed order, not from memory: <b>STRIDE per element</b> (or per interaction), attack trees for the most valuable targets, LINDDUN for personal data',
    'Every threat ends with a <b>decision</b>: mitigate, eliminate, transfer or accept, with an owner and a ticket',
    'Rate threats with a <b>consistent bar</b>, not by the feeling in the room: a bug bar, or a severity score in the style of the Common Vulnerability Scoring System (CVSS)',
    'Keep the model <b>alive</b>: in the repository or the ADR, updated when flows change, checked when incidents happen'
    ],
    nonFunctional: [
    '<b>Coverage</b>: 100% of flows that cross a boundary are reviewed, for each feature that adds or changes one',
    '<b>Effort</b>: a session for one feature fits in <b>2–4 hours</b> (<em>rule of thumb</em>)',
    '<b>Closure</b>: high-severity threats mitigated before release; the rest tracked with due dates',
    '<b>Ownership</b>: developers lead most models; the security team reviews them and does not write them',
    '<b>Traceability</b>: threat → mitigation → test or control → evidence (useful for audits)',
    '<b>Freshness</b>: model reviewed at least once per release, or marked as out of date (<em>rule of thumb</em>)'
    ],
    outOfScope: [
    '<b>Shelfware</b>: a 60-page model written once for an audit and never opened again',
    '<b>Admiring the problem</b>: long threat lists with no decisions or owners',
    '<b>Tool-first</b>: arguing about notation or tools instead of asking what can go wrong',
    '<b>Security-team-only</b> models that the people building the system never see',
    '<b>Scoring theatre</b>: debating decimal scores from DREAD (an older scoring method) for an hour'
    ]
  },

  calculator: {
    intro: 'This estimates how much work one threat-modeling session is, and what is left open afterwards. The size of the job is the number of <b>elements</b> in your diagram (every box, store and arrow) × the threats you expect to find per element. Each threat takes some minutes to discuss, and everyone in the room spends that time. Look at the session length: above about 4 hours, the scope is too big for one sitting. <b>Try this:</b> lower the elements from 24 to 8, the size of one feature, and watch a 10-hour session become about 3 hours. That is why you model per feature.',
    inputs: [
      { id: 'el', label: 'Elements in the diagram (entities, processes, stores, flows)', help: 'Count every box, data store and arrow in the data-flow diagram. A single feature has few; a whole system has many.', min: 4, max: 120, value: 24 },
      { id: 'tpe', label: 'Threats found per element (rule of thumb)', help: 'How many real threats you expect on each element. With STRIDE, 2 to 3 is typical.', min: 1, max: 6, value: 2.5, step: 0.5 },
      { id: 'cross', label: 'Share of elements on a trust boundary', help: 'How much of the diagram touches a line where trust changes. Threats here matter most.', min: 0, max: 100, value: 40, unit: '%' },
      { id: 'mins', label: 'Minutes to discuss one threat', help: 'Time to understand one threat and decide what to do about it. Lower makes a shorter session.', min: 2, max: 45, value: 10, unit: 'min' },
      { id: 'people', label: 'People in the session', help: 'Everyone in the room spends the whole session, so more people cost more hours.', min: 1, max: 10, value: 4 },
      { id: 'mit', label: 'Share of mitigations actually built', help: 'How many of the agreed fixes get done. Higher is better.', min: 0, max: 100, value: 70, unit: '%' }
    ],
    outputs: [
      { label: 'Threats found', help: 'Elements × threats per element. More is not worse: it means the session found them before an attacker did.', f: (v) => Math.round(v.el * v.tpe) },
      { label: 'Of these, on elements that cross a trust boundary', help: 'The threats to look at first, because data arriving from a less trusted place is where most real attacks start.', f: (v) => Math.round(v.el * v.tpe * v.cross / 100) },
      { label: 'Length of the session', help: 'Clock time for the meeting. Lower is better; above 4 hours, split the scope into smaller sessions.', fmt: 'raw', f: (v) => { const h = v.el * v.tpe * v.mins / 60; return h.toFixed(1) + ' h' + (h > 4 ? ' (split it)' : ''); } },
      { label: 'Total effort (person-hours)', help: 'Session length × people. Shown as p-h. Lower is cheaper.', fmt: 'raw', f: (v) => (v.el * v.tpe * v.mins / 60 * v.people).toFixed(1) + ' p-h' },
      { label: 'Threats still open after the fixes', help: 'Threats whose mitigation was not built. Lower is better. Each one needs an owner who accepts it.', f: (v) => Math.round(v.el * v.tpe * (1 - v.mit / 100)) },
      { label: 'Open threats on trust boundaries (fix these first)', help: 'The most dangerous part of what is left. Lower is better; aim for 0 before release.', f: (v) => Math.round(v.el * v.tpe * v.cross / 100 * (1 - v.mit / 100)) }
    ],
    note: '<b>How the numbers are worked out.</b> Threats ≈ elements × threats per element. Session length = threats × minutes per threat. Effort = session length × people. The STRIDE-per-element method allows at most 2 categories for an external entity, 6 for a process, 4 for a store and 3 for a flow, and many do not apply, so <b>2–3 real threats per element</b> is a <em>rule of thumb</em>, not a law. <b>What to notice:</b> 24 elements already take a 4-person team a full working day. That is why big systems are modelled <b>one feature at a time</b>. Spend the time on elements that <b>cross a boundary</b> first; that is where most real threats are.'
  },

  api: [
    { m: 'DOC', p: 'Threat model (per feature)', d: 'What is in scope and what is assumed, the DFD with trust boundaries, the threat table (STRIDE category, element, what could happen, severity, decision, ticket), and open questions. One page per feature is enough.' },
    { m: 'ADR', p: 'ADR "Security considerations"', d: 'Each architecture decision record (ADR) gets a section: which flows it adds, which boundaries they cross, the top threats and chosen mitigations, the residual risk that was accepted and who accepted it.' },
    { m: 'YAML', p: 'threats/*.yaml', d: 'Threat entries that a program can read, stored next to the code (template below). The build pipeline, called continuous integration (CI), can fail the build when a high-severity threat has no mitigation or test.' },
    { m: 'RFC', p: 'tm.py (pytm model)', d: 'Threat model as code: elements, boundaries and flows written in Python. It generates the DFD picture, a sequence diagram and a report of findings, and changes show up in pull requests.' },
    { m: 'POLICY', p: 'Bug bar / severity policy', d: 'How findings are rated (for example the CVSS v4.0 base score adjusted for your environment, or a fixed bug bar), and the fix deadline per severity, often called a service level agreement (SLA): critical before release, high in 30 days.' },
    { m: 'DOC', p: 'Risk acceptance record', d: 'The threat, why it is not mitigated now, what other controls limit the damage (compensating controls), an expiry date, and the name of the business owner who accepts it. It goes into the risk register, the company list of known risks.' }
  ],
  dataModel: [
    { name: 'threat', store: 'Repo YAML / tracker', fields: [['id', 'TM-ORD-012', 'pk'], ['model_id', 'feature model', 'fk'], ['element', 'flow or node id', 'idx'], ['stride', 'S|T|R|I|D|E', 'idx'], ['scenario', 'text'], ['severity', 'crit|high|med|low'], ['status', 'open|mitigated|accepted', 'idx']], note: 'One row per threat. Severity comes from the bug bar, not from a debate.' },
    { name: 'mitigation', store: 'Repo YAML / tracker', fields: [['id', 'MIT-031', 'pk'], ['threat_id', 'TM-ORD-012', 'fk'], ['control', 'HMAC webhook signature'], ['ticket', 'JIRA-4411'], ['verified_by', 'test id / pentest'], ['done_at', 'date']], note: 'A mitigation is only "done" with evidence: a test, a config check or a pen-test result.' },
    { name: 'dfd_element', store: 'pytm / Threat Dragon file', fields: [['id', 'order-svc', 'pk'], ['type', 'entity|process|store|flow'], ['boundary', 'internal', 'idx'], ['data_class', 'PII | card | public'], ['crosses_boundary', 'bool (flows)']], note: 'The type decides which STRIDE categories apply.' },
    { name: 'risk_acceptance', store: 'Risk register', fields: [['threat_id', 'TM-ORD-019', 'pk'], ['owner', 'VP Payments'], ['reason', 'text'], ['compensating', 'text'], ['expires', 'date', 'idx']], note: 'Acceptances expire; the model is revisited when they do.' }
  ],

  architecture: {
    title: 'Threat modeling inside the delivery lifecycle',
    nodes: [
      { id: 'dev', label: 'Feature team', sub: 'question 1: what are we building', kind: 'team', wide: [90, 0], tall: [70, 0], tip: 'Developers, product owner and a security champion. They own the model because they own the design.' },
      { id: 'adr', label: 'Design doc / ADR', sub: 'scope + assumptions', kind: 'policy', wide: [290, 0], tall: [210, 0], tip: 'The design review or ADR is the natural trigger: if it adds a flow or crosses a boundary, it needs a threat section.' },
      { id: 'dfd', label: 'DFD + boundaries', sub: 'entities, flows, stores', kind: 'service', wide: [490, 0], tall: [350, 0], tip: 'External entities, processes, data stores and data flows, with trust boundaries drawn as dashed lines.' },
      { id: 'tmcode', label: 'Model as code', sub: 'pytm / Threat Dragon', kind: 'compute', wide: [690, 0], tall: [350, 105], tip: 'The DFD lives in the repository as a pytm Python file or Threat Dragon JSON. Changes show up in pull requests, and the tool regenerates the diagrams and a draft threat list.' },
      { id: 'sec', label: 'Security champion', sub: 'facilitates', kind: 'person', wide: [290, 110], tall: [70, 105], tip: 'Leads the session, asks the STRIDE questions, escalates to the central security team for crypto, payments or novel designs.' },
      { id: 'stride', label: 'STRIDE session', sub: 'question 2: what can go wrong', kind: 'team', wide: [490, 110], tall: [210, 105], tip: 'Walk each element (or each interaction) through the STRIDE categories that apply to its type.' },
      { id: 'trees', label: 'Attack trees', sub: 'high-value goals', kind: 'ml', wide: [690, 110], tall: [350, 210], tip: 'For the most valuable targets (steal card data, take over admin). The goal is split into OR branches (alternatives) and AND branches (steps all needed), with a cost or difficulty on each end point.' },
      { id: 'score', label: 'Risk scoring', sub: 'bug bar / CVSS v4', kind: 'policy', wide: [890, 110], tall: [210, 210], tip: 'A consistent severity bar. DREAD is easy to start with, but two people rarely give the same score, and Microsoft moved away from it.' },
      { id: 'backlog', label: 'Backlog', sub: 'question 3: mitigations', kind: 'queue', wide: [490, 220], tall: [70, 210], tip: 'Each threat becomes a ticket with a mitigation, or an explicit risk acceptance with an owner and expiry.' },
      { id: 'ci', label: 'CI pipeline', sub: 'tests + model checks', kind: 'compute', wide: [290, 220], tall: [70, 315], tip: 'Security unit tests for each mitigation, source-code scanning (SAST), dynamic application security testing (DAST), and a check that high-severity threats are closed or accepted.' },
      { id: 'prod', label: 'Production', sub: 'running system', kind: 'service', wide: [490, 330], tall: [210, 315], tip: 'What actually runs. Drift between the model and production is the main way models die.' },
      { id: 'pentest', label: 'Pen test / bounty', sub: 'question 4: good enough?', kind: 'external', wide: [690, 220], tall: [350, 315], tip: 'Independent validation. Findings that the model missed are feedback on the modeling, not just bugs.' },
      { id: 'incident', label: 'Incidents', sub: 'feed the model', kind: 'external', wide: [890, 330], tall: [210, 420], tip: 'Every security incident asks: was this threat in the model? If not, why not? Update the model and the checklist.' }
    ],
    edges: [
      { from: 'dev', to: 'adr' },
      { from: 'adr', to: 'dfd' },
      { from: 'dfd', to: 'tmcode', dashed: true },
      { from: 'tmcode', to: 'stride', label: 'draft threats' },
      { from: 'dfd', to: 'stride' },
      { from: 'sec', to: 'stride', bidi: true },
      { from: 'stride', to: 'trees' },
      { from: 'trees', to: 'score' },
      { from: 'score', to: 'backlog' },
      { from: 'stride', to: 'backlog' },
      { from: 'backlog', to: 'ci' },
      { from: 'ci', to: 'prod' },
      { from: 'prod', to: 'pentest' },
      { from: 'pentest', to: 'backlog', dashed: true },
      { from: 'prod', to: 'incident', dashed: true },
      { from: 'incident', to: 'backlog', dashed: true }
    ]
  },

  scenarios: [
    {
      id: 'feature', title: 'One feature, modelled before coding: "pay by webhook"', tone: 'ok',
      steps: [
        { text: '<b>Question 1, what are we working on?</b> The team writes a short design note (an ADR): the order service will accept <b>webhooks</b>, calls from the payment provider, to mark orders as paid.', status: 'correct', flow: ['dev>adr'], badges: { adr: 'ADR-042' } },
        { text: 'They add one arrow to the data-flow diagram (DFD): <code>Payment provider → Order service</code>. It <b>crosses a trust boundary</b>, from another company into the internal system. Flows like this get full attention, because the sender is outside your control.', status: 'correct', flow: ['adr>dfd', 'dfd>tmcode'], badges: { dfd: ['crosses boundary', 'warn'] } },
        { text: '<b>Question 2, what can go wrong?</b> They go through STRIDE for the flow and the process that receives it. <b>S</b>poofing: anyone can send a fake webhook. <b>T</b>ampering: the amount is changed. <b>R</b>epudiation: the provider says "we never sent that". <b>D</b>enial of service: the same webhook is replayed in a flood. Four threats, found on paper.', status: 'problem', flow: ['tmcode>stride', 'sec>stride'], badges: { stride: '4 threats' } },
        { text: '<b>Question 3, what will we do?</b> One mitigation per threat. A signature (HMAC) with a timestamp proves who sent the webhook. The amount is fetched again from the provider API. An idempotency key (a unique id per event) makes a replay harmless. A signed audit log keeps proof. Four tickets.', status: 'fix', flow: ['stride>backlog'], badges: { backlog: '4 tickets' } },
        { text: 'Each mitigation gets a test: a webhook with no signature, or one that is 6 minutes old, must be rejected. The build pipeline (CI) runs the tests on every change, so the protection cannot be removed by accident.', status: 'correct', flow: ['backlog>ci', 'ci>prod'], ok: ['ci', 'prod'], tone: 'ok' },
        { text: '<b>This is the right way:</b> four design flaws were fixed before any code existed. <b>Choose a session per feature</b> whenever a change adds a data flow or crosses a trust boundary. For a change with no new flow, one checklist question in the pull request is enough.', status: 'choose', nodes: ['stride', 'backlog'], ok: ['stride', 'backlog'], badges: { stride: ['per feature', 'ok'] } }
      ]
    },
    {
      id: 'crown', title: 'The most valuable target: an attack tree for card data', tone: 'info',
      steps: [
        { text: 'For the most valuable target, "read stored card data", a flat list is not deep enough. The team builds an <b>attack tree</b> (Schneier, 1999): the attacker goal at the top, and below it every way to reach it.', flow: ['stride>trees'], badges: { trees: 'goal: card data' } },
        { text: 'Four alternative paths (OR branches): SQL injection in the order API; a stolen database backup; taking over an admin account; a malicious library. One path needs two things together (an AND node): the takeover needs a <b>phished password AND no multi-factor authentication (MFA)</b>.', status: 'problem', nodes: ['trees'], badges: { trees: '4 OR · 1 AND' } },
        { text: 'Each end point of the tree gets a <b>cost or difficulty</b> for the attacker. The cheapest path sets the real risk. Here it is the unencrypted backup in a shared storage bucket, not the clever exploit that people worry about.', status: 'problem', flow: ['trees>score'], warn: ['score'], badges: { score: ['cheapest: backup', 'warn'] }, tone: 'warn' },
        { text: 'Mitigations go to the cheapest paths first. Tokenise cards (store a stand-in, not the card number). Encrypt backups with a key from a key management service (KMS). Require MFA for admins.', status: 'fix', flow: ['score>backlog'], ok: ['backlog'], tone: 'ok' },
        { text: '<b>Choose an attack tree</b> for the few targets that would be a disaster to lose: card data, admin access, signing keys. It takes time, so <b>do not use it for every feature</b>; a STRIDE list is enough there.', status: 'choose', nodes: ['trees', 'stride'], ok: ['trees'], badges: { trees: ['top targets only', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Busy company: 40 teams, one security team of 5', tone: 'warn',
      steps: [
        { text: 'The central security team reviews every design itself. With 40 teams shipping every week, the waiting line is <b>three weeks</b> long (illustrative).', status: 'problem', nodes: ['sec', 'stride'], warn: ['stride'], badges: { stride: ['3-week queue', 'warn'] }, tone: 'warn' },
        { text: 'Teams start to skip the review, or book it for after the launch. <b>This is the wrong outcome:</b> the faster the company ships, the less gets reviewed.', status: 'wrong', nodes: ['dev', 'adr'], err: ['adr'], badges: { adr: ['review skipped', 'err'] }, tone: 'err' },
        { text: '<b>The fix:</b> one <b>security champion</b> in each team, a developer trained to run a short STRIDE session. The model is kept as code, and a tool drafts a first list of threats from it.', status: 'fix', flow: ['dev>adr', 'adr>dfd', 'dfd>tmcode', 'tmcode>stride'], ok: ['sec'], badges: { sec: ['1 per team', 'ok'] } },
        { text: 'The central team now <b>picks by risk</b>. It joins only for new trust boundaries, payments, cryptography and login changes, and checks a sample of the rest.', status: 'fix', flow: ['stride>trees', 'trees>score'], ok: ['stride'], tone: 'ok' },
        { text: '<b>Choose developers plus a champion</b> as the default: it grows with the number of teams, and the people who own the design own the fix. <b>Choose the central security team</b> only for the highest-risk designs, and as coaches.', status: 'choose', nodes: ['sec', 'stride'], ok: ['sec'], badges: { sec: ['teams run it', 'ok'] } }
      ]
    },
    {
      id: 'drift', title: 'Failure: the model was out of date, and the breach used a new path', tone: 'err',
      steps: [
        { text: 'A careful threat model was written at launch two years ago. Since then, a <b>support admin tool</b> was added, with direct read access to the orders database. Nobody updated the diagram.', status: 'problem', nodes: ['prod', 'dfd'], warn: ['dfd'], badges: { dfd: ['2 years stale', 'warn'] }, tone: 'warn' },
        { text: 'A support agent is tricked by a fake login page (phishing), and the attacker gets into the laptop. The attacker uses the admin tool to export customer data. The tool has no MFA and keeps no record of which customer records were read.', status: 'wrong', flow: ['prod>incident'], err: ['prod', 'incident'], badges: { incident: ['data exported', 'err'] }, tone: 'err' },
        { text: 'The question after the incident: <b>was this threat in the model?</b> No. The admin flow was never in the DFD. The model described a system that no longer existed.', status: 'wrong', flow: ['incident>backlog'], err: ['dfd'], tone: 'err' },
        { text: '<b>The fixes:</b> keep the model as code in the repository. Add a question to the pull request template: "does this add a flow or cross a boundary?". Let CI warn when the model has not been touched for too long (the pytm option <code>--stale_days</code>). Review the model once per release.', status: 'fix', flow: ['backlog>ci', 'dfd>tmcode'], ok: ['tmcode', 'ci'], tone: 'ok' },
        { text: '<b>A model made once at launch is the wrong choice</b> for any system that keeps changing, which is nearly all of them. <b>Choose to update it</b> with every feature that adds a flow, or at least every release.', status: 'choose', nodes: ['dfd', 'tmcode'], ok: ['tmcode'], badges: { dfd: ['keep it current', 'info'] } }
      ]
    },
    {
      id: 'validate', title: 'Question 4: did we do a good enough job?', tone: 'info',
      steps: [
        { text: 'Before release, the team checks the model itself. Does every flow that crosses a boundary have threats listed? Does every threat have a decision? Does every "mitigated" have a test?', status: 'correct', nodes: ['backlog', 'ci'], badges: { backlog: '22/24 closed' } },
        { text: 'Two medium threats are <b>accepted</b> instead of fixed. A business owner signs for them, other controls that limit the damage are written down, and the acceptance has an <b>expiry date</b>. Accepting a risk is a valid decision when it is open and has a time limit.', status: 'tradeoff', nodes: ['score'], warn: ['score'], badges: { score: ['2 accepted', 'warn'] } },
        { text: 'An outside pen test finds one issue: changing an id in a list request shows another user\'s data. This is an insecure direct object reference (IDOR), listed by OWASP as API1:2023, Broken Object Level Authorization. It was <b>not</b> in the model, so the model missed something.', status: 'problem', flow: ['prod>pentest', 'pentest>backlog'], err: ['pentest'], badges: { pentest: ['1 miss', 'err'] } },
        { text: 'The bug is fixed, and so is the <b>process</b>: "check that the record belongs to the caller, for every id in a request" is added to the team\'s checklist for the E in STRIDE.', status: 'fix', nodes: ['stride', 'backlog'], ok: ['stride', 'backlog'], tone: 'ok' },
        { text: 'A model is never complete. <b>The right approach</b> is to check it against an independent test, and to treat every miss as a lesson for the next session. <b>Never</b> treat the model as proof that the system is safe.', status: 'choose', nodes: ['pentest', 'stride'], ok: ['stride'], badges: { pentest: ['second opinion', 'info'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Three decisions shape a threat-modeling practice: <b>how deep</b> you go, <b>how often</b> you do it, and <b>who</b> does it. One question helps with all three: does this change add a data flow or cross a trust boundary?', status: 'choose', nodes: ['adr', 'dfd'], badges: { dfd: ['new flow or boundary?', 'info'] } },
        { text: '<b>How deep.</b> No new flow: a checklist question is enough. A new flow or boundary: <b>choose STRIDE per element</b>. One of the few targets you cannot afford to lose (card data, admin access, signing keys): add an <b>attack tree</b> and scoring.', status: 'correct', flow: ['dfd>stride', 'stride>trees', 'trees>score'], ok: ['stride'], badges: { stride: ['default', 'ok'], trees: ['top targets', 'info'] }, tone: 'ok' },
        { text: '<b>How often.</b> <b>Choose per feature</b> when teams ship continuously. Per release is acceptable when releases are slow and planned. <b>Never only once at launch:</b> the diagram goes out of date and the next breach uses a path it does not show.', status: 'correct', flow: ['dev>adr', 'adr>dfd'], ok: ['dfd'], badges: { dfd: ['per feature', 'ok'] }, tone: 'ok' },
        { text: '<b>Who.</b> <b>Choose developers with a security champion</b> by default. Bring in the central security team for new boundaries, payments, cryptography and login, and as coaches. A security team that models everything alone becomes a waiting line.', status: 'correct', nodes: ['dev', 'sec', 'stride'], ok: ['sec'], badges: { sec: ['champion', 'ok'] }, tone: 'ok' },
        { text: '<b>How to rate.</b> Use a small fixed bug bar. The cost of going deeper is time: full trees and scoring on every feature slow delivery and add little.', status: 'tradeoff', nodes: ['score'], badges: { score: ['bug bar', 'info'] } },
        { text: '<b>Never:</b> a threat list with no decisions or owners; a mitigation marked done with no test; or a model that only the security team has seen.', status: 'wrong', nodes: ['backlog'], err: ['backlog'], badges: { backlog: ['no owner = not done', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are setting up threat modeling for a product team. Choose how deep each session goes, how often you hold one, and who takes part. Then read the diagram, the meters and the verdict. A green bar is good and a red bar is bad. The meters are illustrative judgements from the practice literature (Shostack, the Threat Modeling Manifesto, OWASP), not measurements.',
    meterHelp: {
      'Coverage of real threats': 'Roughly what share of the real threats this way of working finds before attackers do. Higher is better.',
      'Effort': 'People-hours spent on threat modeling each quarter. A greener bar means less effort.',
      'Findings quality': 'How useful the findings are: specific to your design and ranked, or generic. Higher is better.',
      'Developer ownership': 'Whether the team that builds the system feels responsible for its security. Higher is better: owned threats get fixed.',
      'Time to market': 'How much the practice delays shipping. A greener bar means less delay.',
      'Model freshness': 'Whether the diagram still matches the running system. Higher is better; an old model misses new attack paths.'
    },
    diagram: null,
    controls: [
      { id: 'approach', label: 'How deep each session goes', hint: 'The method used to find threats.', type: 'seg', value: 'stride', options: [
        { v: 'none', l: 'None', hint: 'No threat modeling. Costs nothing now. Design flaws are found by attackers or testers after the build.' }, { v: 'check', l: 'Ad-hoc checklist', hint: 'Tick a list of well-known problems. Quick. Misses flaws that are specific to your design.' }, { v: 'stride', l: 'STRIDE per element', hint: 'Ask the six STRIDE questions for every box and arrow in the diagram. Systematic, and takes a few hours per feature.' }, { v: 'full', l: 'STRIDE + trees + scoring', hint: 'STRIDE, plus attack trees for the top targets and a score per threat. Deepest findings and the most hours.' }] },
      { id: 'cadence', label: 'How often you do it', hint: 'When the model is made and updated.', type: 'seg', value: 'feature', options: [
        { v: 'once', l: 'Once (at launch)', hint: 'One model when the system first ships. Cheapest. Goes out of date as soon as the system changes.' }, { v: 'release', l: 'Per release', hint: 'Update the model for each release. Fine for slow, planned releases. Flows added between reviews are missed for a while.' }, { v: 'feature', l: 'Per feature', hint: 'A short session for each feature that adds a flow. Always current. Costs the most sessions.' }] },
      { id: 'who', label: 'Who takes part', hint: 'Who runs the session and owns the result.', type: 'seg', value: 'mixed', options: [
        { v: 'sec', l: 'Security team only', hint: 'Experts do it alone. Expert quality, but they become a waiting line and the developers do not feel it is theirs.' }, { v: 'mixed', l: 'Devs + security', hint: 'Developers run it with a security champion; experts coach. Grows with the number of teams. Needs training.' }] }
    ],
    evaluate(s) {
      const c01 = (x) => Math.max(0, Math.min(1, x));
      const depth = { none: 0, check: 0.35, stride: 0.75, full: 0.95 }[s.approach];
      const cost = { none: 0, check: 0.15, stride: 0.45, full: 0.8 }[s.approach];
      const freq = { once: 0.35, release: 0.7, feature: 1 }[s.cadence];
      const freqCost = { once: 0.2, release: 0.5, feature: 0.8 }[s.cadence];
      const devs = s.who === 'mixed';
      const none = s.approach === 'none';
      const coverage = none ? 0.02 : depth * freq * (devs ? 1 : 0.85);
      const effort = none ? 0 : cost * freqCost * (devs ? 1.15 : 0.8);
      const quality = none ? 0 : depth * (devs ? 1 : 0.8) + (s.approach === 'full' && !devs ? 0.05 : 0);
      const owner = none ? 0.05 : devs ? 0.85 - (s.cadence === 'once' ? 0.3 : 0) : 0.15;
      let ttm = 1 - effort * 0.7;
      if (!devs && !none) ttm -= s.cadence === 'feature' ? 0.35 : 0.15; // central queue
      const fresh = none ? 0 : freq * (devs ? 1 : 0.8);
      const metrics = [
        { k: 'Coverage of real threats', v: Math.round(coverage * 100) + '% (illustrative)', s: c01(coverage) },
        { k: 'Effort', v: none ? 'none' : effort < 0.2 ? 'low' : effort < 0.45 ? 'moderate' : 'high', s: c01(1 - effort), hint: 'person-hours per quarter' },
        { k: 'Findings quality', v: quality > 0.8 ? 'design-level, prioritised' : quality > 0.55 ? 'systematic' : quality > 0.2 ? 'shallow, generic' : 'none', s: c01(quality) },
        { k: 'Developer ownership', v: owner > 0.6 ? 'team owns it' : owner > 0.3 ? 'partial' : 'security\'s problem', s: c01(owner) },
        { k: 'Time to market', v: ttm > 0.8 ? 'no visible delay' : ttm > 0.55 ? 'small delay' : 'queue / gate delays', s: c01(ttm) },
        { k: 'Model freshness', v: none ? 'no model' : s.cadence === 'once' ? 'stale within months' : s.cadence === 'release' ? 'per release' : 'current', s: c01(fresh) }
      ];
      const notes = [];
      if (none) notes.push('With no model, design flaws show up in pen tests, bug bounties (rewards paid to outsiders who report flaws) or incidents, when the fix means rebuilding. The OWASP Top 10 has a category for exactly this: A04:2021 <b>Insecure Design</b>.');
      if (s.approach === 'check') notes.push('A checklist catches well-known kinds of flaw (the OWASP Top 10) but not flaws specific to your design, such as an unsigned webhook. It is a good <b>minimum</b> for tiny changes.');
      if (s.approach === 'full') notes.push('Attack trees and scoring pay off for the most valuable targets (payments, login, personal data). For every feature they are too heavy; use them selectively.');
      if (s.cadence === 'once') notes.push('A model made at launch goes out of date: new flows (admin tools, webhooks, integrations) appear and nobody models them. Most breaches use paths the old diagram never had.');
      if (!devs && s.cadence === 'feature' && !none) notes.push('A central security team that models every feature becomes a <b>waiting line</b>. Teams go around it. Train champions instead.');
      if (devs && !none) notes.push('Developers know the real flows; security people bring the attacker\'s way of thinking. The Threat Modeling Manifesto values <b>people and collaboration over processes, methodologies and tools</b>.');
      let verdict;
      if (none) verdict = '❌ <b>Bad for any system that handles money, personal data or logins.</b> With no threat modeling you find design flaws in production. <b>To fix it:</b> start with STRIDE per element, once per feature.';
      else if (s.cadence === 'once') verdict = '⚠ <b>Bad for a system that keeps changing.</b> A model made once at launch goes out of date, and new attack paths are never looked at. <b>To fix it:</b> update it per release or, better, per feature.';
      else if (!devs && s.cadence === 'feature') verdict = '⚠ <b>Thorough, but a bottleneck.</b> Fine for one small team; bad for many teams, because every feature waits for the security team. <b>To fix it:</b> choose Devs + security, and keep the security team for high-risk reviews.';
      else if (s.approach === 'check') verdict = '👍 <b>Acceptable for small changes with no new data flow.</b> A checklist misses design-specific threats. <b>To improve it:</b> choose STRIDE per element where a flow crosses a boundary.';
      else if (s.approach === 'full' && s.cadence === 'feature') verdict = '👍 <b>Good for payment, login and other top-value systems.</b> Very thorough, and expensive. For ordinary features this is more than you need: <b>choose STRIDE per element</b> there.';
      else if (devs && s.cadence === 'feature') verdict = '✅ <b>Good default for most product teams.</b> A short STRIDE session per feature, owned by the developers, with security people as coaches. It finds design flaws early at a cost the team can keep paying.';
      else verdict = '👍 <b>Good for teams with slow, planned releases.</b> Modelling per release works there. The risk: a flow added in the middle of a release is not looked at until the next review. Choose per feature if you ship continuously.';
      const labels = {
        stride: { label: { none: 'No session', check: 'Checklist', stride: 'STRIDE session', full: 'STRIDE + trees' }[s.approach], sub: devs ? 'devs + champion' : 'security team' },
        dfd: { label: 'DFD + boundaries', sub: { once: 'drawn at launch', release: 'updated per release', feature: 'updated per feature' }[s.cadence] },
        sec: { label: devs ? 'Security champion' : 'Central security', sub: devs ? 'facilitates' : 'reviews everything' }
      };
      let flow;
      if (none) flow = ['dev>adr', 'ci>prod', 'prod>incident', 'incident>backlog'];
      else if (s.approach === 'full') flow = ['dev>adr', 'adr>dfd', 'dfd>stride', 'stride>trees', 'trees>score', 'score>backlog', 'backlog>ci', 'ci>prod'];
      else flow = ['dev>adr', 'adr>dfd', 'dfd>stride', 'stride>backlog', 'backlog>ci', 'ci>prod'];
      const err = [], warn = [], ok = [];
      if (none) err.push('incident', 'dfd', 'stride');
      if (s.cadence === 'once' && !none) warn.push('dfd');
      if (!devs && s.cadence === 'feature' && !none) warn.push('sec');
      if (!none && devs && s.cadence !== 'once') ok.push('stride', 'backlog');
      return {
        metrics, verdict, notes: notes.slice(0, 4), labels, flow, err, warn, ok,
        hot: none ? ['incident'] : ['stride'],
        hide: [],
        badges: { stride: [{ none: 'skipped', check: 'checklist', stride: 'STRIDE', full: 'STRIDE + trees' }[s.approach], none ? 'err' : 'info'], dfd: [{ once: 'once', release: 'per release', feature: 'per feature' }[s.cadence], s.cadence === 'once' ? 'warn' : 'info'] }
      };
    }
  },

  widget: {
    title: 'Interactive DFD: STRIDE per element on a web shop',
    caption: 'This is a data-flow diagram of a small web shop. The dashed red boxes are zones of trust; an arrow that goes from one box to another <b>crosses a trust boundary</b>. Each element shows how many threats are still open: red = an open high-severity threat (bad), amber = only lower ones open, green = all mitigated (good). <b>Try this order:</b> click <b>Order service</b> and read its six STRIDE threats and the fix for each. Tick a fix and watch the remaining risk drop. Press <b>Highlight crossings</b> to see the flows that cross a boundary; their threats count ×1.5 because the sender is less trusted. Then press <b>Fix all high severity</b> and see how much risk is left. <b>What to notice:</b> the kind of element decides which letters apply. An external entity only gets S and R; a process gets all six.'
  },

  realWorld: {
    intro: 'Threat modeling grew out of Microsoft\'s security push and the attack-tree work of the late 1990s, and is now a community practice with open tools and a manifesto.',
    timeline: [
      { when: 'Apr 1999', who: 'Microsoft', title: '"The threats to our products" (STRIDE)', text: 'Loren Kohnfelder and Praerit Garg published the internal paper that introduced the threat categories later known as STRIDE, recommended by Microsoft\'s Security Task Force for all product teams.', src: 0 },
      { when: 'Dec 1999', who: 'Bruce Schneier', title: 'Attack trees (Dr. Dobb\'s Journal)', text: 'A goal at the root, ways to reach it as children, OR and AND nodes, and values such as cost or likelihood on each leaf, so you can find the cheapest attack and reason about which attackers matter.', src: 1 },
      { when: '2002–2008', who: 'Microsoft', title: 'DREAD added, then dropped', text: 'DREAD (Damage, Reproducibility, Exploitability, Affected users, Discoverability) entered the SDL around <i>Writing Secure Code</i> 2nd ed. (2002). Microsoft later moved to a <b>bug bar</b>; Shostack explains the scores were inconsistent and shifted over time.', src: 2 },
      { when: '2007', who: 'Microsoft SDL', title: 'STRIDE per element', text: 'Larry Osterman\'s SDL posts describe the four DFD element types and which STRIDE categories apply to each: external entities only S and R, processes all six.', src: 3 },
      { when: '2014', who: 'Adam Shostack', title: 'Four-question framework', text: 'Shostack\'s book <i>Threat Modeling: Designing for Security</i> introduced the four questions (first drafted as five at Microsoft). The Microsoft Threat Modeling Tool 2014 generates threats per interaction.', src: 4 },
      { when: '2019–', who: 'OWASP', title: 'pytm: threat model as code', text: 'pytm describes elements, boundaries and flows in Python and generates DFDs (Graphviz), sequence diagrams and findings, so the model lives in the repo.', src: 5 },
      { when: 'Nov 2020', who: 'Threat Modeling Manifesto', title: 'Values, principles, patterns', text: 'A group of practitioners published the Manifesto around the four questions. It is deliberately not prescriptive about method, valuing a culture of finding and fixing design issues over checkbox compliance.', src: 6 },
      { when: 'Sep 2021', who: 'OWASP', title: 'Top 10 2021: A04 Insecure Design', text: 'A new category, <b>Insecure Design</b>, explicitly calls for threat modeling. A01 Broken Access Control moved to first place. In the 2025 edition Insecure Design is A06.', src: 7 },
      { when: 'Jun 2023', who: 'OWASP', title: 'API Security Top 10 2023', text: 'API1 Broken Object Level Authorization stays first; BOPLA merges excessive data exposure and mass assignment; SSRF is new at API7.', src: 8 },
      { when: 'Nov 2023', who: 'FIRST', title: 'CVSS v4.0', text: 'Four metric groups (Base, Threat, Environmental, Supplemental) and explicit score names such as CVSS-B and CVSS-BTE, so a base score is no longer mistaken for risk in your environment.', src: 9 },
      { when: '2023–', who: 'OWASP', title: 'Threat Dragon 2.x', text: 'The open-source DFD and threat tool was rewritten in Vue.js for version 2, available as web and desktop app, for drawing DFDs and recording threats and mitigations.', src: 10 },
      { when: 'ongoing', who: 'KU Leuven', title: 'LINDDUN for privacy', text: 'Seven privacy threat types (Linking, Identifying, Non-repudiation, Detecting, Data disclosure, Unawareness, Non-compliance), applied on the same DFD; listed by NIST in its Privacy Framework resources.', src: 11 }
    ],
    lessons: [
      'The method matters less than <b>asking the four questions regularly</b>. A 2-hour STRIDE session per feature beats a perfect model once.',
      'Spend time where <b>trust changes</b>: flows that cross a boundary carry most real threats.',
      'Use a <b>consistent bar</b> for severity. DREAD was dropped at Microsoft because its scores were inconsistent.',
      'Keep the model <b>alive</b> as code or in the ADR, and treat every incident and pen-test finding as feedback on the model.'
    ],
    sources: [
      { title: 'The Threats To Our Products (Kohnfelder & Garg, 1999)', url: 'https://threatmodelingbook.com/files/microsoft/The-Threats-To-Our-Products.docx', pub: 'Microsoft Interface, Apr 1999 (hosted by Shostack)' },
      { title: 'Attack Trees', url: 'https://www.schneier.com/academic/archives/1999/12/attack_trees.html', pub: 'Bruce Schneier, Dr. Dobb\'s Journal, Dec 1999' },
      { title: 'The DREAD Pirates', url: 'https://shostack.org/blog/tmt-the-dread-pirates/', pub: 'Shostack + Friends blog' },
      { title: 'Threat Modeling Again: What does STRIDE have to do with threat modeling?', url: 'https://learn.microsoft.com/en-us/archive/blogs/larryosterman/threat-modeling-again-what-does-stride-have-to-do-with-threat-modeling', pub: 'Larry Osterman, Microsoft blog archive, 2007' },
      { title: 'The Four Question Framework', url: 'https://shostack.org/files/papers/The_Four_Question_Framework.pdf', pub: 'Adam Shostack, white paper' },
      { title: 'OWASP pytm', url: 'https://github.com/OWASP/pytm', pub: 'OWASP, GitHub' },
      { title: 'Threat Modeling Manifesto', url: 'https://threatmodelingmanifesto.org/', pub: 'Threat Modeling Manifesto working group, Nov 2020' },
      { title: 'OWASP Top 10 2021: A01 Broken Access Control', url: 'https://owasp.org/Top10/A01_2021-Broken_Access_Control', pub: 'OWASP, 2021' },
      { title: 'OWASP API Security Project (Top 10 2023)', url: 'https://owasp.org/projects/api-security-project', pub: 'OWASP, 2023' },
      { title: 'FIRST announces CVSS v4.0 release', url: 'https://www.redhat.com/en/blog/first-announces-cvss-v40-release', pub: 'Red Hat, Nov 2023' },
      { title: 'Threat Dragon version 2.0', url: 'https://owasp.org/www-project-threat-dragon/docs-2/about', pub: 'OWASP' },
      { title: 'LINDDUN privacy threat modeling framework', url: 'https://www.nist.gov/privacy-framework/linddun-privacy-threat-modeling-framework', pub: 'NIST Privacy Framework resources' },
      { title: 'Microsoft Threat Modeling Tool', url: 'https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool', pub: 'Microsoft Learn' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Method for listing threats', '<b>STRIDE</b>: six categories, asked per element or per interaction; easy to teach', '<b>PASTA</b> (Process for Attack Simulation and Threat Analysis): seven stages that start from business goals and end with simulated attacks (UcedaVélez &amp; Morana, 2015)', 'STRIDE for engineering teams and per-feature work. PASTA when the organisation wants the analysis driven by business impact and has security analysts to run it'],
      ['Depth for the most valuable targets', '<b>STRIDE list</b>: broad, one row per threat', '<b>Attack trees</b>: deep; paths joined by AND/OR, with a cost at each end point', 'Attack trees for the few targets you cannot afford to lose (card data, admin takeover, signing keys). STRIDE everywhere else'],
      ['Security or privacy', '<b>STRIDE</b>: an attacker harms the system', '<b>LINDDUN</b>: the system, even when it works correctly, harms the person', 'Add LINDDUN when the feature handles personal data. Both use the same DFD'],
      ['Scoring', '<b>DREAD</b>: 5 factors, quick, depends on opinion', '<b>CVSS v4.0</b> or a <b>bug bar</b>: defined measures, consistent', 'A fixed bug bar for design threats. For concrete vulnerabilities, the CVSS score with its Base, Threat and Environmental parts (written CVSS-BTE). Do not debate DREAD decimals'],
      ['Tooling', '<b>Whiteboard or diagram tool</b>: fast, no setup', '<b>Model as code</b> in the repository (pytm, Threat Dragon JSON, or files of the Microsoft Threat Modeling Tool)', 'Whiteboard for the first session. Then commit the result as code, so changes are reviewed and it stays current'],
      ['Who runs it', '<b>Central security team</b>: expert, and few of them', '<b>Developers + champion</b>: grows with the teams, and they own the fix', 'Teams by default. Central security for new boundaries, cryptography, login, payments, and to coach']
    ]
  },
  failures: [
    { f: '<b>Shelfware</b>: a model written once for an audit and never updated', detect: 'The last change is older than the last three releases. The DFD is missing services that exist in production.', fix: 'Keep the model as code in the repository. Add a trigger question to the pull request template. Let CI warn on an old model (pytm <code>--stale_days</code>). Review it once per release.' },
    { f: '<b>Boundary blindness</b>: everything inside the private network, the virtual private cloud (VPC), is treated as trusted', detect: 'The DFD has only one boundary (the internet). No threats are listed on flows between services or to third parties.', fix: 'Draw a boundary wherever rights or ownership change: third parties, admin paths, tenants, data stores. Assume the internal network is not safe (zero trust).' },
    { f: '<b>Threat list with no decisions</b>', detect: 'Threats have no owner, ticket or status. The same threats come up again at each review.', fix: 'No threat leaves the session without a decision (mitigate, eliminate, transfer or accept), an owner and a ticket. Acceptances expire.' },
    { f: '<b>Mitigations never checked</b>', detect: 'Tickets are closed with no test. A pen test can still exploit threats marked "mitigated".', fix: 'Each mitigation names its evidence: a security unit test, a configuration check, or a rule in dynamic application security testing (DAST), a scanner that attacks the running app. CI blocks closing without it.' },
    { f: '<b>Security team bottleneck</b>', detect: 'Reviews wait for weeks. Teams launch before the review. Models are written after the launch.', fix: 'A security champion per team, central security reviews chosen by risk, templates, and drafts generated from the model as code.' },
    { f: '<b>Scoring theatre</b>', detect: 'Long debates over a DREAD score of 6.4 or 7.2. Two teams rate the same threat differently.', fix: 'A small fixed bug bar (critical / high / medium / low, with examples). Use the Common Vulnerability Scoring System (CVSS) v4.0 for concrete vulnerabilities.' },
    { f: '<b>Checklist only</b>: the OWASP Top 10 is ticked, and the design flaw is missed', detect: 'Incidents that abuse the business logic (an unsigned webhook, a refund loop) and not a classic injection bug', fix: 'Use the checklist as a minimum, then ask the STRIDE questions about the specific flows of this feature.' }
  ],

  interview: [
    { q: 'What is threat modeling, and what are Shostack\'s four questions?', a: '<p>A structured way to find design-level security problems before you build. Shostack\'s framework, adopted by the <b>Threat Modeling Manifesto (2020)</b>: <b>What are we working on? What can go wrong? What are we going to do about it? Did we do a good enough job?</b></p><p>Common misreading: that threat modeling <i>is</i> STRIDE (the six-category threat checklist) or a tool. Data-flow diagrams (DFDs) answer question one. STRIDE answers question two. The backlog answers three. Tests and penetration tests (pen tests) answer four.</p>', lvl: 'core' },
    { q: 'What are the four DFD element types, and what is a trust boundary?', a: '<p>A data-flow diagram (DFD) has four element types. <b>External entities</b> (users, third parties you do not control), <b>processes</b> (your code), <b>data stores</b> (databases, queues, files) and <b>data flows</b> between them. A <b>trust boundary</b> is where the level of trust or privilege changes: internet to gateway, service to third-party API, app to admin path, one tenant to another.</p><p>Flows that cross a boundary are where most threats are. Each one deserves explicit questions about authentication, integrity and input validation.</p>', lvl: 'core' },
    { q: 'Explain STRIDE and the security property each letter violates.', a: '<ul><li><b>S</b>poofing → authentication</li><li><b>T</b>ampering → integrity</li><li><b>R</b>epudiation → non-repudiation</li><li><b>I</b>nformation disclosure → confidentiality</li><li><b>D</b>enial of service → availability</li><li><b>E</b>levation of privilege → authorisation</li></ul><p>Introduced by Kohnfelder and Garg at Microsoft in 1999. <b>STRIDE per element</b> gives each data-flow diagram (DFD) element type only the letters that fit it: external entities get S and R; processes all six; data stores T, I, D (and R if they hold logs); data flows T, I, D.</p>', fu: 'Why does an external entity not get Tampering?', lvl: 'core' },
    { q: 'When would you use an attack tree instead of STRIDE?', a: '<p>Attack trees (Schneier, Dr. Dobb\'s, Dec 1999) put an <b>attacker goal</b> at the root and split it into OR alternatives and AND preconditions (steps that are all needed). Each leaf gets a value such as cost, feasibility or skill. They answer "what is the cheapest way to reach this goal?"</p><p>Use them for the <b>crown jewels</b>, the few targets you cannot afford to lose: card data, admin takeover, signing keys. STRIDE goes broad over the whole data-flow diagram (DFD); attack trees go deep on one goal. They complement each other.</p>', lvl: 'core' },
    { q: 'What is DREAD, and why did Microsoft stop using it? What would you use instead?', a: '<p>DREAD scores Damage, Reproducibility, Exploitability, Affected users, Discoverability. It is easy to start but <b>subjective</b>: two people rate the same threat differently, and Discoverability rewards obscurity. Shostack explains Microsoft moved to a <b>bug bar</b> because scores were inconsistent and changed over time.</p><p>I use a small fixed <b>severity bar</b> with examples for design threats, and the <b>Common Vulnerability Scoring System (CVSS) v4.0</b> (from FIRST, Nov 2023) for concrete vulnerabilities. I add its Threat and Environmental metrics (written CVSS-BTE: Base, Threat, Environmental) so the score reflects our context. Common misreading: a CVSS <i>base</i> score is severity, not risk.</p>', lvl: 'deep' },
    { q: 'How do OWASP Top 10 (2021) and API Security Top 10 (2023) fit with threat modeling?', a: '<p>They are <b>checklists of common weakness classes</b>, useful as a floor and as prompts during STRIDE. 2021 added <b>A04 Insecure Design</b>, which explicitly calls for threat modeling, and put <b>A01 Broken Access Control</b> first. In the newer 2025 edition A01 is still first, Insecure Design is A06, and A03 is Software Supply Chain Failures. The API list keeps <b>API1 Broken Object Level Authorization (BOLA)</b> first.</p><p>Mapping: BOLA and broken access control are STRIDE-<b>E</b> (and I); injection is <b>T</b>; security misconfiguration often <b>I</b>; unrestricted resource consumption is <b>D</b>. A Top 10 checklist will not find a business-logic flaw like an unsigned webhook; a model of the actual flows will.</p>', lvl: 'core' },
    { q: 'How do you make threat modeling work in an agile team shipping weekly?', a: '<p><b>Lightweight, per feature, developer-owned.</b> A trigger in the pull request (PR) or story template: "does this add a data flow or cross a trust boundary?" If yes, a 30–120 minute STRIDE session on the changed part of the data-flow diagram (DFD), with a <b>security champion</b> (a developer trained to lead it). Threats go straight into the backlog with acceptance criteria.</p><p>The full model lives <b>as code</b> (pytm or Threat Dragon JSON) next to the service, so changes are diffed in PRs. Central security joins only for high-risk changes. Review the whole model once per release, and after every incident.</p>', lvl: 'core' },
    { q: 'Threat-model a payment webhook endpoint.', a: '<p>Data-flow diagram (DFD): Payment provider (external entity) → webhook flow (crosses third-party → internal boundary) → Order service (process) → Orders DB (store).</p><ul><li><b>S</b>: anyone can POST "paid" → a hash-based message authentication code (HMAC) signature with a shared secret, verified before parsing</li><li><b>T</b>: amount altered → fetch the payment from the provider API, do not trust the body</li><li><b>R</b>: dispute "we never sent it" → store raw signed payload and signature</li><li><b>I</b>: verbose errors leak internals → a generic 4xx error</li><li><b>D</b>: replay flood → timestamp tolerance + idempotency key, rate limit</li><li><b>E</b>: webhook handler runs with database admin rights → a role with only the rights it needs (least privilege)</li></ul>', lvl: 'deep' },
    { q: 'What is LINDDUN and when do you add it?', a: '<p>A privacy threat framework from KU Leuven: <b>Linking, Identifying, Non-repudiation, Detecting, Data disclosure, Unawareness, Non-compliance</b>. It runs on the same data-flow diagram (DFD) as STRIDE.</p><p>The key difference: STRIDE asks how an attacker harms the system; LINDDUN also asks how the system, <b>working as designed</b>, harms the person (linking datasets, unwanted identification). Add it whenever a feature processes personal data, and feed the results into the data protection impact assessment (DPIA), the formal privacy risk review.</p>', lvl: 'deep' },
    { q: 'How do you know a threat model was good enough?', a: '<p>Question four. Checks I use: every boundary-crossing flow has at least one threat considered; every threat has a decision and owner; every "mitigated" has evidence (a test or config check); accepted risks are signed and expire.</p><p>Then validate externally: pen-test and bug-bounty findings, and incidents, are checked against the model. A finding that was <b>not</b> in the model is feedback on the process (for example, add object-level authorisation to the checklist).</p>', lvl: 'core' },
    { q: 'Tell me about a time you introduced threat modeling to a team that saw it as overhead. (STAR)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: eight product teams, one security engineer, and design reviews that happened after launch if at all. <b>Task</b>: get design flaws caught earlier without slowing delivery.</p><p><b>Action</b>: I ran one 90-minute STRIDE session on a live feature (a partner webhook) with the team itself; it found an unsigned callback in the first 20 minutes. I then added one question to the story template, trained one champion per team, and put a pytm model in each repo.</p><p><b>Result</b>: within two quarters about 70% of boundary-crossing features had a model before merge, and the next pen test reported no design-level findings, only implementation bugs.</p>', lvl: 'core' },
    { q: 'Tell me about a risk from a threat model that you chose to accept. (STAR)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: our model flagged that support staff could view full order history without per-record audit. <b>Task</b>: decide whether to block the release for it.</p><p><b>Action</b>: I quantified it with the team: about 30 staff, single sign-on (SSO) with multi-factor authentication (MFA), access already logged per session. I proposed accepting it for one quarter with a compensating control (weekly access review) and wrote a risk acceptance signed by the support director, expiring in 90 days.</p><p><b>Result</b>: the release went out on time; per-record audit shipped in the next quarter before the acceptance expired, and the acceptance record satisfied the auditor.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'pytm: the web shop threat model as code (Python 3.11)',
      lang: 'python',
      code: `#!/usr/bin/env python3
# pip install pytm   ·  python3 tm.py --dfd | dot -Tpng -o dfd.png
#                       python3 tm.py --report docs/basic_template.md
from pytm import (TM, Actor, Boundary, Classification, Data,
                  Dataflow, Datastore, Server)

tm = TM("Web shop checkout")
tm.description = "Browser -> gateway -> order service -> DB / payments"
tm.isOrdered = True          # number the flows in diagrams
tm.mergeResponses = True

internet = Boundary("Internet")
dmz      = Boundary("DMZ")
internal = Boundary("Internal network")
psp_zone = Boundary("Payment provider")

user = Actor("Customer browser");  user.inBoundary = internet
gw = Server("API gateway");        gw.inBoundary = dmz
gw.controls.isHardened = True
orders = Server("Order service");  orders.inBoundary = internal
orders.controls.sanitizesInput = True
orders.controls.authorizesSource = True     # E: object-level authz
psp = Actor("Payment provider");   psp.inBoundary = psp_zone
db = Datastore("Orders DB");       db.inBoundary = internal
db.isSQL = True
db.maxClassification = Classification.RESTRICTED

card = Data("Card token", classification=Classification.SECRET)

f1 = Dataflow(user, gw, "Place order (HTTPS)")
f1.protocol, f1.dstPort = "HTTPS", 443
f2 = Dataflow(gw, orders, "Forward with JWT")
f3 = Dataflow(orders, db, "Write order (SQL)")
f4 = Dataflow(orders, psp, "Charge card token")
f4.data = card
f5 = Dataflow(psp, orders, "Payment webhook (HMAC)")  # S: verify signature

tm.process()`,
      note: 'Every <code>Dataflow</code> between objects in different <code>Boundary</code> instances is a boundary crossing; pytm matches its threat library against element attributes (for example missing input sanitisation) and lists findings. Commit <code>tm.py</code> next to the service and regenerate diagrams in CI. Attribute names follow the pytm README; check them against your installed version.'
    },
    {
      title: 'Threat entry template for an ADR or backlog (YAML)',
      lang: 'yaml',
      code: `# threats/TM-ORD-012.yaml  - one file per threat, reviewed in PRs
id: TM-ORD-012
model: checkout-webhooks          # feature model / ADR-042
element: flow:psp->order-service  # DFD element id
crosses_boundary: true            # third party -> internal
stride: S                         # S | T | R | I | D | E
property_violated: authentication
scenario: >
  Anyone who knows the webhook URL posts {"status":"paid"} for an
  unpaid order and receives goods.
owasp: [API2:2023 Broken Authentication]
severity: high                    # from the team bug bar
cvss_v4: null                     # fill in for concrete vulnerabilities
decision: mitigate                # mitigate | eliminate | transfer | accept
mitigations:
  - id: MIT-031
    control: HMAC-SHA256 signature over timestamp + body, 5-min tolerance
    ticket: SHOP-4411
    verified_by: test/WebhookSignatureTest#rejectsUnsigned
  - id: MIT-032
    control: Re-fetch payment status from provider API before fulfilment
    ticket: SHOP-4412
    verified_by: test/FulfilmentTest#ignoresBodyAmount
owner: team-checkout
status: mitigated                 # open | mitigated | accepted
risk_acceptance: null             # {by, reason, compensating, expires}
reviewed: 2026-11-04`,
      note: 'The fields mirror the four questions: element (what we work on), STRIDE and scenario (what can go wrong), decision and mitigations (what we do), <code>verified_by</code> (did we do enough). A CI check can fail when <code>severity: high</code> has <code>status: open</code> on the release branch.'
    },
    {
      title: 'Spring Security 6 (Boot 3): controls mapped to STRIDE',
      lang: 'java',
      code: `@Configuration
@EnableWebSecurity
@EnableMethodSecurity                       // E: enables @PreAuthorize
class SecurityConfig {

  @Bean
  SecurityFilterChain web(HttpSecurity http) throws Exception {
    http
      .authorizeHttpRequests(a -> a
        .requestMatchers("/actuator/health").permitAll()
        .requestMatchers("/admin/**").hasRole("ADMIN")      // E
        .anyRequest().authenticated())                      // S
      .oauth2Login(Customizer.withDefaults())               // S: OIDC login
      .csrf(c -> c                                          // T: CSRF
        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
      .headers(h -> h
        .contentSecurityPolicy(p -> p.policyDirectives(     // T/I: XSS
            "default-src 'self'; frame-ancestors 'none'"))
        .frameOptions(f -> f.deny())                        // T: clickjacking
        .httpStrictTransportSecurity(s -> s                 // I: no downgrade
            .includeSubDomains(true).maxAgeInSeconds(31_536_000)));
    return http.build();
  }

  @Bean                                     // R: publish authz denials
  AuthorizationEventPublisher authzEvents(ApplicationEventPublisher p) {
    return new SpringAuthorizationEventPublisher(p);
  }

  @EventListener
  void onDenied(AuthorizationDeniedEvent<?> e) {             // R: audit trail
    LoggerFactory.getLogger("audit").warn("DENY user={} decision={}",
        e.getAuthentication().get().getName(), e.getAuthorizationDecision());
  }
}

@Service
class OrderService {
  // E + I: object-level check stops BOLA (OWASP API1:2023)
  @PreAuthorize("hasRole('ADMIN') or @orderAuthz.isOwner(#id, authentication)")
  public Order cancel(UUID id) { /* ... */ return null; }
}`,
      note: 'Each comment names the STRIDE category the control addresses. D (denial of service) is not handled by Spring Security: add rate limits at the gateway and resource limits in the service. For a stateless API using only bearer tokens, CSRF protection can be disabled because browsers do not attach bearer tokens automatically.'
    }
  ],

  related: ['zero-trust', 'iam-oauth-oidc', 'devsecops', 'data-privacy', 'risk-management', 'secrets-kms', 'ai-architecture']
});
