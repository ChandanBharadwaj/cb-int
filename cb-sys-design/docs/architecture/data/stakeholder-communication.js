(function () {
  /* Risk-adjusted option comparison used by the calculator.
     Expected cost = upfront cost + P(failure) × impact. Benefit starts after delivery.
     Status quo: you keep paying the expected annual loss you are trying to remove. All $K. */
  function model(v) {
    const exp = v.cost + (v.p / 100) * v.impact;               // expected cost of the plan
    const monthly = v.benefit / 12;
    const horizon = 36;
    const benefit3y = monthly * Math.max(0, horizon - v.months);
    const roi = exp > 0 ? (benefit3y - exp) / exp : 0;
    const payback = monthly > 0 ? v.months + exp / monthly : Infinity;
    const quo = (v.quo / 100) * v.impact * 3;                    // 3-year expected loss of doing nothing
    return { exp, benefit3y, roi, payback, quo };
  }
  const k = (n) => (Math.abs(n) >= 1000 ? '$' + (n / 1000).toFixed(1) + 'M' : '$' + Math.round(n) + 'K');

  SD.register({
    slug: 'stakeholder-communication',
    domain: 9,
    title: 'Stakeholder Communication',
    examples: 'Pyramid principle, one-pagers',
    tagline: 'To get a technical decision approved by people who do not read code: say the answer first, speak in <b>money, risk and time</b>, offer options with a recommendation, and tell bad news <b>early</b>.',
    tldr: {
      problem: 'An architect is the engineer who decides how a system is built. The money, the people and the time for that work belong to someone else. Good technical ideas often never get funded, or get funded and then surprise everyone. The usual cause is the message, not the idea: a 40-slide deep dive for a chief financial officer (CFO), a vague "it is risky" for an engineer, a status report that said green when the project was really in trouble.',
      idea: 'First work out <b>who matters</b>. A <b>power/interest grid</b> places each person by how much power they have over the decision and how much they care about it. A <b>RACI</b> (responsible, accountable, consulted, informed) chart names who is <b>R</b>esponsible (does the work), <b>A</b>ccountable (decides, exactly one person), <b>C</b>onsulted (asked before) and <b>I</b>nformed (told after). Then, for each audience, write a <b>pyramid</b>: the answer first, three supporting points in their own words (revenue, cost, risk, time, customer experience), then a clear request. Give <b>options with a recommendation</b>, state risk as a number (<b>probability × impact</b>), and follow up in writing.',
      insight: 'Executives do not need less information. They need it <b>in a different order</b> (answer first) and <b>in a different unit</b> (money, not milliseconds). "99th percentile (p99) latency", meaning how slow the slowest 1% of requests are, becomes "customers giving up at checkout". "Risk of downtime" becomes "a 10% chance of a 4-hour outage costing about $200K".',
      numbers: [
        { v: '1 sentence', l: 'the answer you lead with (Minto: the top of the pyramid)' },
        { v: '6 pages', l: 'Amazon narrative memo, read silently at the meeting start (Bezos, 2018 letter)' },
        { v: '4 quadrants', l: 'Mendelow power/interest grid. Each of its four boxes is a way to treat a person: manage closely, keep satisfied, keep informed, monitor' }
      ]
    },

    intro: {
      what: 'An architect decides how a system should be built. But the architect rarely owns the budget, the roadmap or the people. Those belong to executives, product managers, finance, operations and other teams. Each of these people is a <b>stakeholder</b>: someone who can affect the decision or is affected by it. Most of them do not read code. <b>Stakeholder communication</b> is the skill of getting a decision <b>made and kept</b> by these people.<br><br><b>Step 1: who.</b> You cannot give everyone the same attention, so you sort people. The <b>power/interest grid</b> (Aubrey Mendelow) asks two questions about each person: how much power do they have to approve or block this, and how much do they care about it? High power and high interest: work with them closely. High power, low interest: keep them satisfied with short summaries. Low power, high interest: keep them informed. Low on both: just watch. A <b>RACI</b> chart then names, for each decision, who is <b>R</b>esponsible (does the work), <b>A</b>ccountable (makes the decision; exactly one person), <b>C</b>onsulted (asked before) and <b>I</b>nformed (told after).<br><br><b>Step 2: what they care about.</b> The same fact has to be said in each audience\'s unit. A finance chief thinks in money and risk. A product manager thinks in features, dates and customers. Engineers want the design. Operations want to know what changes when they are on call. "The database is at 80% load" means little to finance. "We expect outages in the busiest season, and one hour of outage costs about $50K" means a lot.<br><br><b>Step 3: the order.</b> The <b>Pyramid Principle</b> (Barbara Minto) says: state the answer first, then the few points that support it. The US Army calls the same rule <b>BLUF</b>, bottom line up front. A reader who stops after two sentences should still know what you recommend and what you need from them.<br><br><b>Step 4: make the decision easy.</b> Offer two or three real <b>options</b>, including "do nothing", and say which one you recommend. Put a number on risk: <b>expected cost = probability × impact</b>. A 10% chance of a 4-hour outage at $50K per hour is 0.10 × $200K = $20K. Now a risky option and a safe option can be compared in the same unit.<br><br><b>Why it matters.</b> A decision is only useful if people keep supporting it. So you confirm it in writing, report progress honestly, and tell bad news early. Projects often report a <b>RAG status</b>: red, amber or green. A report that says green while the team knows the project is in trouble is called a <b>watermelon</b> (green outside, red inside). It destroys trust faster than the delay itself.',
      analogy: {
        icon: '🩺',
        title: 'A surgeon talking to a patient\'s family',
        text: 'A surgeon does not explain stitching technique to the family. She says: <b>"We recommend surgery tomorrow. It has a 95% success rate; waiting raises the risk. We need your consent today."</b> The answer comes first, the risk is a number, and the request is clear. The same facts go to the surgical team in clinical detail. The analogy breaks in one place: your executives are not passive. They own the budget and will push back, so you need options, not just a diagnosis.'
      },
      problem: 'An online shop has one main database, and it is close to its limit. The architect wants to <b>shard</b> it: split it into several smaller databases. That needs <b>3 months and 4 engineers, about $400K</b>. She asks the leadership team for approval and spends 20 minutes on replication lag and connection pools. The chief executive (CEO) asks: "So what happens if we do not do it?" Nobody has a number. The decision is put off. Six weeks later the database fails on Black Friday, the busiest shopping day of the year.<br><br>The facts were on her side. She could have opened with: <b>"Approve 3 months and about $400K to split the orders database. Without it we expect outages at peak traffic within two quarters."</b> And she could have answered the CEO with two numbers. Doing nothing: a 40% chance each year of a $600K loss, so about <b>$240K a year</b>. Doing the work: a 10% chance of that loss during the switch, so about <b>$60K</b> once.<br><br>The question this page answers: <b>how do you turn a technical need into a decision that the right people make quickly and keep supporting?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Explain everything, in order',
          text: 'The architect tells the story in the order she lived it: background, analysis, options, and the recommendation on the last slide. Everyone gets the <b>same deck</b>. <b>This works only when</b> the audience is a few engineers who share her background and have time to listen. It stops working as soon as the listeners are busy people who think in money and dates.',
          scene: {
            nodes: [
              { id: 'arch', label: 'Architect', sub: '40-slide deck', kind: 'person', at: [210, 0] },
              { id: 'exec', label: 'CEO / CFO', sub: 'same deck', kind: 'person', at: [70, 110] },
              { id: 'pm', label: 'Product', sub: 'same deck', kind: 'person', at: [210, 110] },
              { id: 'eng', label: 'Eng teams', sub: 'same deck', kind: 'team', at: [350, 110] },
              { id: 'dec', label: 'Decision', sub: 'last slide', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'arch', to: 'exec' }, { from: 'arch', to: 'pm' }, { from: 'arch', to: 'eng' }, { from: 'pm', to: 'dec' }],
            flow: [['arch>exec', 'arch>pm', 'arch>eng'], 'pm>dec']
          }
        },
        {
          stage: 'breaks',
          title: 'The CEO leaves at slide 12',
          text: 'The executives stop listening before the answer arrives. Product hears only "three months with no features". Engineers wanted more detail, not less. <b>This is the problem:</b> nobody heard a cost or a risk in their own units, so nobody could decide. The <b>decision is put off</b>, and the risk arrives anyway.',
          scene: {
            nodes: [
              { id: 'arch', label: 'Architect', sub: 'still on slide 12', kind: 'person', at: [210, 0] },
              { id: 'exec', label: 'CEO / CFO', sub: '"so what?"', kind: 'person', at: [70, 110] },
              { id: 'pm', label: 'Product', sub: '"no features?!"', kind: 'person', at: [210, 110] },
              { id: 'eng', label: 'Eng teams', sub: 'want detail', kind: 'team', at: [350, 110] },
              { id: 'dec', label: 'Decision', sub: 'deferred', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'arch', to: 'exec' }, { from: 'arch', to: 'pm' }, { from: 'arch', to: 'eng' }, { from: 'pm', to: 'dec' }],
            flow: [['arch>exec', 'arch>pm', 'arch>eng'], 'pm>dec'],
            err: ['exec', 'dec'], warn: ['pm', 'eng'],
            badges: { exec: ['lost', 'err'], dec: ['deferred', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Answer first, in their units',
          text: 'Write one <b>decision memo</b>: the recommendation in the first sentence, three reasons, options with cost and risk, and the request. Then make a <b>version for each audience</b>: money and risk for the finance chief, roadmap impact for product, design detail for engineers. <b>This is the fix because</b> each person can decide from the first lines they read. <b>Choose something lighter</b> for a small decision that your own team owns and can undo: decide, and write a short record.',
          scene: {
            nodes: [
              { id: 'arch', label: 'Architect', sub: 'memo + map', kind: 'person', at: [210, 0] },
              { id: 'exec', label: 'CEO / CFO', sub: '$ · risk · ask', kind: 'person', at: [70, 110] },
              { id: 'pm', label: 'Product', sub: 'roadmap impact', kind: 'person', at: [210, 110] },
              { id: 'eng', label: 'Eng teams', sub: 'design doc', kind: 'team', at: [350, 110] },
              { id: 'dec', label: 'Decision', sub: 'made in 1 meeting', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'arch', to: 'exec' }, { from: 'arch', to: 'pm' }, { from: 'arch', to: 'eng' }, { from: 'exec', to: 'dec' }],
            flow: [['arch>exec', 'arch>pm', 'arch>eng'], 'exec>dec'],
            ok: ['exec', 'dec', 'pm', 'eng'],
            badges: { dec: ['approved', 'ok'] }
          }
        }
      ],
      usedBy: ['Amazon (six-page narrative memos; the PR/FAQ: a press release (PR) plus frequently asked questions (FAQ))', 'McKinsey and most strategy consultancies (Pyramid Principle)', 'US Army correspondence (BLUF)', 'Project management practice (Project Management Institute (PMI) stakeholder registers, RACI)', 'Architecture teams using C4 (Context, Containers, Components, Code) context diagrams'],
      whenToUse: [
        'You need money, people or time from someone who does not share your technical context',
        'A decision affects several groups with different goals (product, finance, ops, security)',
        'Something is going wrong and people outside the team will be affected'
      ],
      whenNot: [
        'A reversible, local decision your team owns: decide and note it in an architecture decision record (ADR). A request for comments (RFC) is the longer written proposal used for bigger changes. See <a href="rfcs-adrs.html">RFCs &amp; ADRs</a>',
        'The real problem is a disagreement between engineers: see <a href="conflict-resolution.html">Conflict Resolution</a>',
        'You need a full risk register, not a message: see <a href="risk-management.html">Risk Management</a>'
      ],
      glossary: [
        { term: 'Stakeholder', def: 'Anyone who can affect the decision or the system, or is affected by it.' },
        { term: 'Architect', def: 'The engineer who decides how a system is structured and explains those decisions to everyone else.' },
        { term: 'Power/interest grid', def: 'Mendelow\'s two-by-two chart. It places each stakeholder by power (can they approve or block?) and interest (do they care?) so you know how closely to work with them.' },
        { term: 'RACI', def: 'A chart naming who is Responsible (does the work), Accountable (decides), Consulted (asked before) and Informed (told after) for each decision or task.' },
        { term: 'Pyramid Principle', def: 'Barbara Minto\'s rule: state the main idea first, then group the supporting ideas beneath it.' },
        { term: 'SCQA', def: 'Situation, Complication, Question, Answer: Minto\'s way to open a document. Say what the reader already agrees with, what changed, the question that raises, and your answer.' },
        { term: 'BLUF', def: 'Bottom Line Up Front: the US Army writing rule to put the conclusion or the request first.' },
        { term: 'Decision memo (one-pager)', def: 'A one-page document that states the recommendation, the reasons, the options with cost and risk, and what you need from the reader.' },
        { term: 'RAG status', def: 'Red / Amber / Green rating of project health. Green = on track, amber = at risk, red = in trouble.' },
        { term: 'Watermelon status', def: 'A report that is green outside and red inside: it looks healthy while the team knows the project is in trouble.' },
        { term: 'Expected cost', def: 'Probability × impact, added up over the risks. A 10% chance of a $200K loss has an expected cost of $20K. It lets executives compare risky options in money.' },
        { term: 'ROI and payback', def: 'Return on investment (ROI) is the gain minus the cost, divided by the cost. Payback is the time until the gain has repaid the cost.' },
        { term: 'Pre-wire', def: 'Talk to each key person in private before the decision meeting, so nobody hears the proposal for the first time in the room.' },
        { term: 'PR/FAQ', def: 'Amazon\'s planning document: a press release written as if the product had already launched, plus a list of frequently asked questions and answers.' },
        { term: 'C4 context diagram', def: 'The first and simplest diagram of Simon Brown\'s C4 model (Context, Containers, Components, Code): the system as one box, with its users and the other systems it talks to.' },
        { term: 'Sharding', def: 'Splitting one large database into several smaller ones, each holding part of the data. It is the running example on this page.' },
        { term: 'Cut-over', def: 'The moment a system is switched from the old setup to the new one.' },
        { term: 'SRE', def: 'Site reliability engineering: the team that keeps production systems running and answers alerts.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Answer first</b>: recommendation and ask in the first two sentences (Pyramid / BLUF)',
        '<b>Know your audience</b>: map stakeholders by power and interest; set RACI per decision',
        '<b>Translate units</b>: speed (latency), how tangled the code is (coupling) and technical debt become revenue, cost, risk, time to market and customer experience',
        '<b>Options with a recommendation</b>: two or three real options, including "do nothing", with cost, time and risk',
        '<b>Put a number on risk</b>: probability × impact in money or hours, with a range. Not adjectives such as "risky"',
        '<b>Close the loop</b>: a written follow-up with the decision, owners and dates, and a status report that matches reality'
      ],
      nonFunctional: [
        'Decision in ≤ 1 meeting for most asks (target)',
        'Executive summary readable in ≤ 2 minutes; memo ≤ 6 pages',
        'Bad news escalated within 1 working day of being known',
        'No stakeholder hears a decision affecting them first from someone else',
        'Status changes colour at most one step between reports (no green → red jumps)',
        'Every decision has a written record and a named accountable owner'
      ],
      outOfScope: [
        '<b>Slide 37 recommendation</b>: the answer arrives after the audience has left',
        '<b>Jargon wall</b>: saying "p99", "sharding" or CQRS (command query responsibility segregation, a design that separates reads from writes) to a CFO without saying what it means for the business',
        '<b>Hobson\'s choice</b>: one real option plus two fake ones (straw men) that nobody would pick',
        '<b>Watermelon status</b>: green on the report, red in the team',
        '<b>Drive-by approval</b>: a "yes" said in a hallway, with no written follow-up'
      ]
    },

    calculator: {
      intro: 'This compares <b>doing a plan</b> with <b>doing nothing</b>, in money, the way you would show it to an executive. All amounts are in thousands of dollars ($K). You enter what the plan costs, how long it takes, how likely it is to go wrong and what that would cost, and what it earns once done. The key idea is <b>expected cost</b>: the up-front cost plus (chance of failure × cost of failure). Look at two things: is the return on investment (ROI) above 0%, and is the 3-year loss of doing nothing bigger than the expected cost of the plan? Try this: set "Yearly chance of that loss if we do nothing" to 0. The plan now has to pay for itself on benefit alone.',
      inputs: [
        { id: 'cost', label: 'Cost of the plan (people + infrastructure)', help: 'What the plan costs up front: the pay of the people working on it plus servers and tools, in thousands of dollars. Lower is better.', min: 20, max: 3000, value: 400, step: 10, unit: '$K', log: true },
        { id: 'months', label: 'Months to deliver', help: 'How long until the plan is finished. The benefit starts only after this, so a longer plan earns less inside the 3 years.', min: 1, max: 24, value: 3, unit: 'mo' },
        { id: 'p', label: 'Chance the plan goes wrong', help: 'Your estimate of the chance that the plan itself fails, for example an outage during the switch. Lower is better.', min: 0, max: 60, value: 10, unit: '%' },
        { id: 'impact', label: 'Cost if it goes wrong (outage, redone work)', help: 'What one failure costs: lost sales during an outage, or work that has to be done again. The same amount is used as the loss you risk by doing nothing.', min: 10, max: 5000, value: 600, step: 10, unit: '$K', log: true },
        { id: 'benefit', label: 'Benefit per year once delivered', help: 'Money earned or saved each year after the plan is in place. Higher is better.', min: 10, max: 5000, value: 900, step: 10, unit: '$K', log: true },
        { id: 'quo', label: 'Yearly chance of that loss if we do nothing', help: 'If you skip the plan, the chance each year that the loss above happens anyway. This is the number executives most often never see.', min: 0, max: 100, value: 40, unit: '%' }
      ],
      outputs: [
        { label: 'Expected cost of the plan (cost + chance × impact)', help: 'The up-front cost plus the chance of failure times what a failure costs. It is the fair price of the plan once its risk is counted. Lower is better.', f: (v) => k(model(v).exp) },
        { label: 'Benefit over 3 years (after delivery)', help: 'The yearly benefit, counted only for the months that remain after delivery out of 36. Higher is better.', f: (v) => k(model(v).benefit3y) },
        { label: 'Return on investment over 3 years, with risk counted', help: 'Return on investment (ROI): the 3-year benefit minus the expected cost, divided by the expected cost. Above 0% means the plan earns more than it costs. Higher is better.', f: (v) => (model(v).roi * 100).toFixed(0) + '%' },
        { label: 'Payback time', help: 'Months until the benefit has repaid the expected cost, including the delivery time. Lower is better.', f: (v) => { const p = model(v).payback; return isFinite(p) && p <= 120 ? p.toFixed(1) + ' months' : 'never (no benefit)'; } },
        { label: 'Expected 3-year loss of doing nothing', help: 'Yearly chance × cost of the loss × 3 years. This is what waiting costs on average. Compare it with the expected cost of the plan.', f: (v) => k(model(v).quo) },
        { label: 'One-line summary for an executive', help: 'The sentence you would say first. It advises against the plan only when the return is negative and waiting costs less than the plan.', f: (v) => {
          const m = model(v);
          if (m.roi < 0 && m.quo < m.exp) return 'Do not proceed: expected cost ' + k(m.exp) + ' exceeds 3-year return and the risk of waiting (' + k(m.quo) + ').';
          return 'Recommend: invest ' + k(v.cost) + ' over ' + v.months + ' mo; risk-adjusted ROI ' + (m.roi * 100).toFixed(0) + '%, payback ' + (isFinite(m.payback) ? m.payback.toFixed(0) : '∞') + ' mo; waiting risks ' + k(m.quo) + '.';
        } }
      ],
      note: '<b>How the numbers are worked out.</b> The model looks 3 years (36 months) ahead and does not discount future money. Expected cost = cost + chance × impact. The benefit is counted only for the months after delivery. Payback = delivery months + expected cost ÷ monthly benefit. "Do nothing" uses the same impact with its own yearly chance, over 3 years. The starting values are <em>illustrative</em>. <b>What to notice:</b> the loss of doing nothing is often larger than the plan, and it is the number that is usually missing from the room. When your inputs are guesses, give ranges ("$300–500K") and say that they are guesses.'
    },

    api: [
      { m: 'DOC', p: 'Decision memo / one-pager', d: 'A <b>BLUF</b> line (recommendation + request + deadline), then the context in SCQA (situation, complication, question, answer) order, 2–3 options with cost, time, risk (probability × impact) and effect on customers, the recommendation with reasons, what we need from you, and how we will report progress.' },
      { m: 'DOC', p: 'Six-page narrative', d: 'Amazon-style prose for large or contested decisions: full sentences instead of bullets, appendices for data. Read silently at the start of the meeting, then discussed.' },
      { m: 'DOC', p: 'Stakeholder map', d: 'Each stakeholder on the power/interest grid, with their attitude (supporter, neutral, blocker), what they care about, how and how often to reach them, and who on your side owns that relationship.' },
      { m: 'YAML', p: 'RACI matrix', d: 'Per decision or workstream: exactly <b>one A</b> (Accountable), at least one R (Responsible), a short C list (Consulted: asked before, two-way), a wider I list (Informed: told after, one-way). Kept in the code repository next to the architecture decision record (ADR).' },
      { m: 'DOC', p: 'C4 context diagram', d: 'One box for the system, its users and the external systems it talks to. No technology names. The only diagram most executives need.' },
      { m: 'DOC', p: 'Status report', d: 'Red/amber/green (RAG) with <b>written rules</b> for each colour (for example amber = date at risk by &gt; 2 weeks), a trend arrow, the top 3 risks as probability × impact, decisions needed, and what changed since last time.' }
    ],

    dataModel: [
      { name: 'stakeholder', store: 'Wiki table / Postgres', fields: [['stakeholder_id', 'text', 'pk'], ['name_role', 'text'], ['power', 'int 1–5', 'idx'], ['interest', 'int 1–5', 'idx'], ['attitude', 'support|neutral|block'], ['cares_about', 'text'], ['channel_cadence', 'text'], ['owner', 'text', 'fk']], note: 'Mendelow\'s two axes plus attitude, which the plain grid leaves out. Re-score at each milestone.' },
      { name: 'raci_entry', store: 'YAML in repo', fields: [['decision_id', 'text', 'pk'], ['stakeholder_id', 'text', 'pk'], ['role', 'R|A|C|I'], ['notified_at', 'timestamp']], note: 'Constraint: exactly one <code>A</code> per decision.' },
      { name: 'decision_log', store: 'ADR repo / Postgres', fields: [['decision_id', 'text', 'pk'], ['question', 'text'], ['options', 'jsonb'], ['recommended', 'text'], ['decided', 'text'], ['decided_by', 'text', 'fk'], ['decided_at', 'date', 'idx'], ['follow_up_sent', 'bool']] },
      { name: 'status_report', store: 'Postgres', fields: [['project_id', 'text', 'pk'], ['week', 'date', 'pk'], ['rag', 'R|A|G', 'idx'], ['rag_reason', 'text'], ['trend', 'up|flat|down'], ['top_risks', 'jsonb'], ['asks', 'text']], note: 'Storing the reason forces "green because…", which is where watermelons are caught.' }
    ],

    architecture: {
      title: 'From a technical situation to a decision people keep',
      nodes: [
        { id: 'sit', label: 'Technical situation', sub: 'here: split the database', kind: 'service', wide: [90, 165], tall: [210, 0], tip: 'Start from the facts: what is happening, what it costs, what happens if nothing changes.' },
        { id: 'map', label: 'Stakeholder map', sub: 'power × interest', kind: 'policy', wide: [280, 55], tall: [70, 110], tip: 'The power/interest grid plus each person\'s attitude. It tells you whom to manage closely, keep satisfied, keep informed or just monitor.' },
        { id: 'arch', label: 'Architect', sub: 'rides the elevator', kind: 'person', wide: [280, 165], tall: [210, 110], tip: 'Gregor Hohpe calls this the architect elevator: the architect moves between the engine room (code and servers) and the penthouse (executives), and translates in both directions.' },
        { id: 'raci', label: 'RACI', sub: 'one Accountable', kind: 'policy', wide: [280, 275], tall: [350, 110], tip: 'Who decides, who does the work, who must be asked, who must be told.' },
        { id: 'memo', label: 'Decision memo', sub: 'answer first', kind: 'store', wide: [470, 110], tall: [70, 220], tip: 'A one-page memo with the answer first (pyramid / BLUF): recommendation, three reasons, options with cost and risk, and the request.' },
        { id: 'brief', label: 'Tailored briefs', sub: 'per audience', kind: 'store', wide: [470, 275], tall: [350, 220], tip: 'Same facts, different units: roadmap impact for product, design detail for engineers, changes to the step-by-step operating procedures (runbooks) for operations.' },
        { id: 'exec', label: 'CEO / CFO', sub: 'money · risk · time', kind: 'person', wide: [680, 55], tall: [70, 330], tip: 'High power. Wants the answer, the cost, the risk in money, and what you need from them.' },
        { id: 'pm', label: 'Product lead', sub: 'roadmap · customers', kind: 'person', wide: [680, 165], tall: [210, 330], tip: 'Wants to know which features move and what customers will notice.' },
        { id: 'eng', label: 'Engineering teams', sub: 'design · effort', kind: 'team', wide: [680, 275], tall: [350, 330], tip: 'Wants the design, the migration plan and who does what.' },
        { id: 'ops', label: 'SRE / Ops', sub: 'risk · runbooks', kind: 'team', wide: [680, 385], tall: [350, 440], tip: 'Site reliability engineering (SRE) and operations: the people who run the system. They want maintenance windows, plans to undo the change (rollback), and what it means for the engineer on call.' },
        { id: 'forum', label: 'Decision forum', sub: 'approve / defer', kind: 'policy', wide: [880, 110], tall: [70, 440], tip: 'The meeting where the decision is actually made. Pre-wire it: talk to the key people before it. Never surprise them in it.' },
        { id: 'status', label: 'Status (RAG)', sub: 'follow-up loop', kind: 'compute', wide: [880, 330], tall: [210, 440], tip: 'Red/amber/green status based on written rules, plus early bad news. This keeps people supporting the decision after it is made.' }
      ],
      edges: [
        { from: 'sit', to: 'arch' },
        { from: 'arch', to: 'map' },
        { from: 'arch', to: 'raci' },
        { from: 'arch', to: 'memo' },
        { from: 'arch', to: 'brief' },
        { from: 'memo', to: 'exec' },
        { from: 'brief', to: 'pm' },
        { from: 'brief', to: 'eng' },
        { from: 'brief', to: 'ops' },
        { from: 'exec', to: 'forum' },
        { from: 'pm', to: 'forum' },
        { from: 'forum', to: 'status' },
        { from: 'eng', to: 'status' },
        { from: 'status', to: 'exec', dashed: true, bend: 0.3 }
      ]
    },

    scenarios: [
      {
        id: 'shard', title: 'A good ask: three months to split the database', tone: 'ok',
        steps: [
          { text: 'The main database (PostgreSQL) uses <b>80% of its processor (CPU)</b> at the busiest hour, and the load keeps growing. The fix is <b>sharding</b>: splitting it into several smaller databases. That needs <b>3 months and 4 engineers</b>, and the switch to the new databases (the cut-over) may cause downtime. The architect cannot approve this alone.', status: 'problem', flow: ['sit>arch'], badges: { sit: '80% CPU' } },
          { text: '<b>First, map the people.</b> The CEO and CFO have high power and little interest in detail. The product lead has high power and high interest, because features will pause. Operations has high interest. The RACI chart names the chief technology officer (CTO) as <b>Accountable</b>: the one person who decides.', status: 'correct', flow: [['arch>map', 'arch>raci']], badges: { map: '4 groups', raci: 'A = CTO' } },
          { text: 'The memo opens with the answer: <b>"Approve 3 months to shard the database; without it we expect peak-traffic outages within two quarters."</b> Then the cost, the risk as probability × impact, and two other options. A reader who stops here already knows what is being asked.', status: 'correct', flow: ['arch>memo', 'memo>exec'], badges: { memo: 'answer first' }, ok: ['memo'] },
          { text: 'Each audience gets its own short version. Product hears "two features slip one sprint each, checkout stays fast". Engineers get the design document. Operations gets the cut-over plan and the plan to undo it (rollback). The facts are the same; the units differ.', status: 'correct', flow: ['arch>brief', ['brief>pm', 'brief>eng', 'brief>ops']] },
          { text: 'The key people were briefed in private first (pre-wired), so the decision meeting <b>decides in one sitting</b>. A written follow-up lists the decision, the owner, the dates and the date of the first status report.', status: 'correct', flow: [['exec>forum', 'pm>forum'], 'forum>status'], ok: ['forum', 'status'], badges: { forum: ['approved', 'ok'] }, tone: 'ok' },
          { text: '<b>Use this full routine</b> (map, memo, tailored versions, pre-wire, written follow-up) when you need money, people or time from someone outside your team. <b>Skip it</b> for a small decision your own team owns and can undo: decide, and write a short record.', status: 'choose', nodes: ['arch', 'memo'], badges: { memo: ['for big asks', 'info'] } }
        ]
      },
      {
        id: 'watermelon', title: 'A green report that hides a late project', tone: 'err',
        steps: [
          { text: 'Week 6 of the sharding project. The team knows the data migration tool is <b>4 weeks behind</b>. The status report still says <b>green</b>, because "we can catch up". This is a <b>watermelon</b>: green outside, red inside. <b>This is wrong</b>: the report now says something the team does not believe.', status: 'wrong', flow: ['eng>status'], labels: { status: { label: 'Status: green', sub: 'really red' } }, warn: ['status'], badges: { eng: ['4 weeks late', 'warn'] } },
          { text: 'Weeks 7 to 10: still green. Nobody outside the team can help, because nobody outside the team knows. Product plans a launch for the original date.', status: 'problem', flow: ['status>exec', 'brief>pm'], warn: ['pm'], badges: { pm: 'launch planned' } },
          { text: 'Week 11: the status jumps from <b>green straight to red</b>. The launch is cancelled, the marketing money is wasted, and the CFO asks why the first warning came one week before the date.', status: 'problem', nodes: ['exec', 'status'], err: ['exec', 'status', 'pm'], badges: { exec: ['surprised', 'err'] }, tone: 'err' },
          { text: 'The real cost: the delay itself could have been handled. The <b>loss of trust</b> is much harder to repair. The next request from this architect will be checked harder and believed less.', status: 'problem', nodes: ['arch'], err: ['arch'], badges: { arch: ['trust ↓', 'err'] } },
          { text: '<b>The fix:</b> write down what each colour means (amber = any milestone more than 1 week late), add a "why this colour" field to the report, and make it a rule that bad news goes up <b>within a day</b>, with options.', status: 'fix', flow: ['eng>status', 'status>exec'], ok: ['status'], labels: { status: { label: 'Status: amber', sub: 'with 3 options' } }, tone: 'ok' },
          { text: '<b>Never report green on hope.</b> Report amber as soon as a written rule is broken, even if you think you can recover. An early amber costs one uncomfortable conversation. A late red costs the launch and your credibility.', status: 'choose', nodes: ['status', 'exec'], badges: { status: ['honest amber', 'ok'] } }
        ]
      },
      {
        id: 'badnews', title: 'Bad news, told the same day', tone: 'warn',
        steps: [
          { text: 'Week 3. A load test shows that the cut-over needs a <b>2-hour write freeze</b>: two hours in which nothing can be saved. The approved memo promised no downtime at all.', status: 'problem', flow: ['eng>status'], warn: ['eng'], badges: { eng: ['2 h freeze', 'warn'] } },
          { text: 'The same day, the architect sends the CTO and the product lead a short note with the bottom line first: <b>"Cut-over needs a 2-hour write freeze. We recommend Sunday 02:00–04:00. Decision needed by Friday."</b> <b>This is right:</b> they hear it while there is still time to choose.', status: 'correct', flow: ['status>exec', 'brief>pm'], badges: { exec: 'heard early' } },
          { text: 'The note carries options with numbers: a Sunday window (about $8K of lost orders, an <em>estimate</em>), 3 more weeks to build dual-writes (writing to the old and new databases at once, so no downtime, but the launch slips), or a cut-over done one customer group at a time.', status: 'correct', flow: ['exec>forum'], badges: { forum: '3 options' } },
          { text: 'Product chooses the Sunday window and warns support and customers in advance. <b>Nobody is surprised</b>, and the next status report is trusted more, not less.', status: 'correct', flow: ['forum>status'], ok: ['forum', 'exec', 'pm'], tone: 'ok' },
          { text: '<b>Tell bad news when it becomes likely, not when it is certain</b>, and always bring options and a recommendation. Waiting until you are sure only removes the time others need to react. It turns a schedule problem into a trust problem.', status: 'choose', nodes: ['status', 'forum'], badges: { status: ['early', 'ok'] } }
        ]
      },
      {
        id: 'no', title: 'Answering a request for extra work mid-project', tone: 'warn',
        steps: [
          { text: 'Halfway through the project, sales asks to add <b>multi-region</b> (running the system in several parts of the world) to the sharding work "since you are in there anyway". A big customer deal depends on it.', status: 'problem', flow: ['pm>forum'], nodes: ['pm'], warn: ['pm'], badges: { pm: 'more scope' } },
          { text: 'A plain "no" loses the deal. A plain "yes" breaks the project. The right answer is <b>"yes, and here is what it costs"</b>: 2 more months, $300K more, and the period with outage risk doubles.', status: 'fix', flow: ['arch>memo', 'memo>exec'], badges: { memo: 'the price' } },
          { text: 'Then offer options. (A) Finish sharding, then do multi-region: the deal date is at risk. (B) Do both now: everything arrives 2 months later. (C) Promise multi-region next quarter in the contract.', status: 'tradeoff', nodes: ['forum'], badges: { forum: 'A / B / C' } },
          { text: 'The CEO picks C. Sales gets a dated promise, and the team keeps its focus. The decision and the date go into the decision log and the next status report.', status: 'correct', flow: ['exec>forum', 'forum>status'], ok: ['forum', 'status'], tone: 'ok' },
          { text: '<b>Answer a scope request with its price and with options</b>, and let the person who owns the trade-off choose. <b>Say a plain "no"</b> only when the request breaks a hard limit such as security or the law.', status: 'choose', nodes: ['arch', 'forum'], badges: { forum: ['owner decides', 'info'] } }
        ]
      },
      {
        id: 'scale', title: 'Thirty stakeholders and five teams', tone: 'info',
        steps: [
          { text: 'A platform migration touches five teams, two vendors, security, legal and finance. One message for everyone no longer works, and there are too many people to meet one by one.', status: 'problem', flow: ['sit>arch'], badges: { arch: '30 people' } },
          { text: 'Use the power/interest grid to decide how often each group hears from you: <b>manage closely</b> (weekly one-to-one), <b>keep satisfied</b> (monthly summary), <b>keep informed</b> (newsletter every two weeks), <b>monitor</b> (a list of changes they can read).', status: 'fix', flow: ['arch>map'], badges: { map: '4 rhythms' } },
          { text: 'Write a RACI chart for each workstream. It stops the "I thought you were deciding that" problem. Each decision has exactly one <b>A</b> (Accountable).', status: 'fix', flow: ['arch>raci'], ok: ['raci'] },
          { text: 'Keep one written source of truth (the memo and a status page), and send each group a short digest built from it. One simple picture, a C4 context diagram (the system as one box with its users and neighbours), is shared by every audience.', status: 'correct', flow: ['arch>memo', 'arch>brief', ['brief>pm', 'brief>eng', 'brief>ops'], 'forum>status'], ok: ['memo', 'status'], tone: 'ok' },
          { text: '<b>Choose this heavier setup</b> when one meeting can no longer hold everyone who matters. <b>For one team and one sponsor</b> it is too much: a memo and a regular status note are enough.', status: 'choose', nodes: ['map', 'raci'], badges: { map: ['when many people', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Start every message with two questions: <b>who decides, and what do they care about?</b> The answers pick the framing, the format and the amount of detail. One project normally needs several of the choices below.', status: 'choose', flow: ['arch>map'], badges: { map: ['who decides?', 'info'] } },
          { text: '<b>Executives</b> (high power, little time): choose a <b>one-page memo</b> with the answer first, in money, risk and time, with two or three options and your recommendation.', status: 'correct', flow: ['arch>memo', 'memo>exec'], ok: ['memo', 'exec'], badges: { exec: ['money · risk · time', 'ok'] }, tone: 'ok' },
          { text: '<b>Product, engineers, operations</b>: choose a <b>tailored version</b> of the same facts. Roadmap and customers for product. Design and trade-offs for engineers. Windows, rollback and on-call for operations. A demo works well for product and engineers.', status: 'correct', flow: ['arch>brief', ['brief>pm', 'brief>eng', 'brief>ops']], ok: ['brief'], tone: 'ok' },
          { text: '<b>A large or disputed decision</b>: choose a longer written narrative, read before discussion, and pre-wire the key people. <b>A small decision your team can undo</b>: choose a short decision record and skip the meeting.', status: 'choose', nodes: ['memo', 'forum'], badges: { forum: ['size the effort', 'info'] } },
          { text: '<b>Bad news</b>: tell it early, with options, and report status against written rules for red, amber and green.', status: 'correct', flow: ['eng>status', 'status>exec'], ok: ['status'], badges: { status: ['early + honest', 'ok'] }, tone: 'ok' },
          { text: '<b>Never</b>: the recommendation on the last slide; jargon for a finance audience; one real option beside two fake ones; a green status that is really red; an approval given in a hallway with nothing written down.', status: 'wrong', nodes: ['exec', 'status'], err: ['status'], badges: { status: ['no watermelons', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You have one piece of technical news to deliver. Choose who hears it, what you put in front, which format you use, and when you share bad news. Then read the diagram, the meters and the verdict. A long green bar is good, a short red bar is bad. The scores are an <em>illustrative</em> model of common experience, not a measured study.',
      meterHelp: {
        'Clarity': 'Does the audience understand the message the first time? Higher is better.',
        'Decision speed': 'How soon a decision is made: in the meeting, after one more round, or put off. Higher is faster and better.',
        'Trust': 'How much the audience believes your next report. It depends mostly on when they hear bad news. Higher is better.',
        'Buy-in': 'How much the audience actively supports the decision, and does not merely go along with it. Higher is better.',
        'Low risk of surprise': 'A full bar means nobody will be caught off guard later. Higher is better.',
        'Prep effort': 'How much work the format takes to prepare. A longer bar means more effort. It is a cost, not a fault: a memo takes longer because writing forces you to think.'
      },
      controls: [
        { id: 'aud', label: 'Audience', hint: 'Who has to understand the message and act on it.', type: 'seg', value: 'exec', options: [
          { v: 'exec', l: 'Executive', hint: 'CEO or CFO. Owns the budget and has little time. Thinks in money, risk and time.' }, { v: 'pm', l: 'Product manager', hint: 'Owns the feature roadmap. Thinks in features, dates and customers.' }, { v: 'eng', l: 'Engineers', hint: 'Will build it. They want the design, the effort and the trade-offs.' }, { v: 'ops', l: 'Ops / SRE', hint: 'Operations and site reliability engineering (SRE): the people who run the system. They want maintenance windows, rollback plans and on-call impact.' }] },
        { id: 'frame', label: 'Framing', hint: 'What you put at the front of the message.', type: 'seg', value: 'biz', options: [
          { v: 'tech', l: 'Technical detail', hint: 'How it works. Right for engineers and operations. Executives cannot weigh it against money, so they put the decision off.' }, { v: 'biz', l: 'Business impact', hint: 'What it means in revenue, cost, risk and time. Right for executives and product. Engineers find it thin without the design.' }, { v: 'opts', l: 'Options + recommendation', hint: 'Two or three real choices with their costs, and the one you recommend. Fastest route to a decision. It takes more work to prepare honestly.' }] },
        { id: 'fmt', label: 'Format', hint: 'The form the message takes.', type: 'seg', value: 'memo', options: [
          { v: 'deck', l: 'Slide deck', hint: 'Slides shown in a meeting. Quick to make and visual. Bullet points can hide gaps in the reasoning.' }, { v: 'memo', l: 'One-pager memo', hint: 'One written page with the answer first. Quick to read and easy to forward. It takes longer to write well.' }, { v: 'demo', l: 'Demo', hint: 'Show the thing working. Convincing for product and engineers. It shows no cost and no risk, so it is weak alone for executives.' }] },
        { id: 'timing', label: 'Bad news timing', hint: 'When you tell people that something is going wrong.', type: 'seg', value: 'early', options: [
          { v: 'early', l: 'Early (as soon as known)', hint: 'Tell people when a problem is likely, with options. They still have time to react, and trust grows.' }, { v: 'late', l: 'Late (when certain)', hint: 'Wait until you are sure. No false alarms, but by then nobody can help, and the surprise damages trust.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0.05, Math.min(1, x));
        const fit = {
          exec: { tech: 0.15, biz: 0.75, opts: 0.95 },
          pm: { tech: 0.35, biz: 0.8, opts: 0.85 },
          eng: { tech: 0.9, biz: 0.5, opts: 0.75 },
          ops: { tech: 0.8, biz: 0.45, opts: 0.7 }
        }[s.aud][s.frame];
        const fmtK = {
          deck: { exec: 0.75, pm: 0.8, eng: 0.6, ops: 0.6 },
          memo: { exec: 0.95, pm: 0.85, eng: 0.8, ops: 0.85 },
          demo: { exec: 0.55, pm: 0.9, eng: 0.85, ops: 0.7 }
        }[s.fmt][s.aud];
        const early = s.timing === 'early';
        const clarity = c(fit * 0.7 + fmtK * 0.3);
        const speed = c((s.frame === 'opts' ? 0.9 : s.frame === 'biz' ? 0.65 : 0.3) * (s.aud === 'exec' ? 1 : 0.9) * (s.fmt === 'memo' ? 1 : s.fmt === 'deck' ? 0.85 : 0.75) + (early ? 0.05 : -0.1));
        const trust = c((early ? 0.85 : 0.3) + (s.frame === 'opts' ? 0.1 : 0) - (s.frame === 'tech' && s.aud === 'exec' ? 0.1 : 0));
        const buyin = c(0.45 * clarity + 0.35 * trust + (s.frame === 'opts' ? 0.2 : 0.1) + (s.fmt === 'demo' && s.aud !== 'exec' ? 0.05 : 0));
        const surprise = c(early ? 0.85 + (s.fmt === 'memo' ? 0.1 : 0) : 0.2);
        const prep = { deck: 0.6, memo: 0.5, demo: 0.35 }[s.fmt];
        const avg = (clarity + speed + trust + buyin + surprise) / 5;
        const metrics = [
          { k: 'Clarity', v: clarity > 0.75 ? 'lands first time' : clarity > 0.5 ? 'needs follow-up' : 'lost in translation', s: clarity },
          { k: 'Decision speed', v: speed > 0.75 ? 'decided in the meeting' : speed > 0.5 ? 'one more round' : 'deferred', s: speed },
          { k: 'Trust', v: trust > 0.75 ? 'rising' : trust > 0.5 ? 'steady' : 'damaged', s: trust },
          { k: 'Buy-in', v: buyin > 0.75 ? 'committed' : buyin > 0.5 ? 'compliant' : 'resisting', s: buyin },
          { k: 'Low risk of surprise', v: surprise > 0.75 ? 'no surprises' : 'surprise likely', s: surprise },
          { k: 'Prep effort', v: { deck: '≈ 1–2 days', memo: '≈ 2–5 days (writing is thinking)', demo: '≈ 3–5 days + rehearsal' }[s.fmt], s: prep, hint: 'illustrative' }
        ];
        const notes = [];
        if (s.aud === 'exec' && s.frame === 'tech') notes.push('Executives cannot weigh "p99 latency" (how slow the slowest 1% of requests are) against revenue. Translate it into <b>money, risk and time</b>, or they will put the decision off.');
        if (s.aud === 'eng' && s.frame === 'biz') notes.push('Engineers hear business-only framing as "management decided". Show the <b>design and the trade-offs</b> too, or buy-in is shallow.');
        if (s.frame === 'opts') notes.push('Options with a recommendation give the decision-maker something to <b>choose</b>, not just approve. Include "do nothing" with its cost.');
        if (s.fmt === 'memo') notes.push('A memo forces you to write full sentences that explain why. Amazon reads its memos silently at the start of the meeting.');
        if (s.fmt === 'demo' && s.aud === 'exec') notes.push('A demo shows the feature but not the cost or the risk. Pair it with a one-page summary.');
        if (s.fmt === 'deck' && s.aud === 'exec') notes.push('If you use slides, make the first one the answer and the request (bottom line up front). Put the detail in an appendix.');
        if (!early) notes.push('Late bad news turns a schedule problem into a <b>trust</b> problem. This is the watermelon: green outside, red inside. Raise the problem with options as soon as it is likely, not when it is certain.');
        let verdict;
        if (!early && avg < 0.55) verdict = '❌ <b>Bad for any audience.</b> The news arrives late and the framing does not fit, so people remember the surprise and not the content. <b>To fix it:</b> set bad news timing to Early, then match the framing to the audience.';
        else if (!early) verdict = '⚠ <b>Good message, bad timing.</b> The framing and format suit this audience, but the news came when it was certain, not when it was likely. Trust drops and people are surprised. <b>To fix it:</b> set bad news timing to Early and bring options with it.';
        else if (avg > 0.8) verdict = '✅ <b>Good for this audience.</b> The framing and format match what they need, and bad news is shared early. Expect a clear decision and growing trust.';
        else if (avg > 0.65) verdict = '👍 <b>Workable, but not the best fit.</b> The message gets through, yet this audience may need a second round before deciding. <b>To improve it:</b> use Options + recommendation for executives and product managers, or Technical detail for engineers and operations.';
        else verdict = '⚠ <b>Bad fit: the message is not in this audience\'s units.</b> Expect "so what?" and a decision that is put off. <b>To fix it:</b> use Business impact or Options + recommendation for executives and product managers, and Technical detail for engineers and operations.';
        const target = { exec: 'exec', pm: 'pm', eng: 'eng', ops: 'ops' }[s.aud];
        const via = s.aud === 'exec' ? 'memo' : 'brief';
        const tone = avg > 0.75 && early ? 'ok' : avg > 0.55 ? 'warn' : 'err';
        return {
          metrics, verdict, notes,
          flow: ['sit>arch', 'arch>' + via, via + '>' + target].concat(target === 'exec' || target === 'pm' ? [target + '>forum', 'forum>status'] : [target === 'eng' ? 'eng>status' : 'brief>ops']),
          labels: { [via]: { label: via === 'memo' ? 'Decision memo' : 'Tailored brief', sub: { deck: 'slide deck', memo: 'one-pager', demo: 'demo' }[s.fmt] + ' · ' + { tech: 'tech', biz: 'business', opts: 'options' }[s.frame] } },
          hot: [target], ok: tone === 'ok' ? [target] : [], warn: tone === 'warn' ? [target] : [], err: tone === 'err' ? [target] : [],
          badges: { [target]: [tone === 'ok' ? 'lands' : tone === 'warn' ? 'partly' : 'misses', tone], status: early ? ['early', 'ok'] : ['late', 'err'] }
        };
      }
    },

    widget: {
      title: 'Message rewriter and power/interest grid',
      caption: 'Two tools. <b>Top: the message rewriter.</b> It shows one message as a pyramid: the answer on top, three supporting points, and the request ("the ask"). Try this order: keep the situation "Shard the monolith DB" (DB means database) and click each audience in turn. The facts stay the same, but the words change from money and risk (Executive) to roadmap (Product), design (Engineers) and maintenance windows (Ops). Then change the situation. <b>Bottom: the power/interest grid.</b> Each dot is a person. Up means more power over the decision, right means more interest in it. <b>Drag a dot</b> into another box and read the log: it tells you how to treat that person now, and what goes wrong if you treat them the wrong way. Notice that a person with high power and low interest (the CFO) needs a short summary, not a weekly meeting.'
    },

    realWorld: {
      intro: 'The core tools are old and well documented: Minto from consulting, BLUF from the US Army, Mendelow from strategy research, and Amazon\'s memo culture from industry. The architect-specific framing comes from Hohpe and Brown.',
      timeline: [
        { when: '1960s–1987', who: 'Barbara Minto (McKinsey)', title: 'The Pyramid Principle', text: 'Minto, an early woman consultant at McKinsey, codifies "start with the answer, then group and summarise the supporting ideas", with SCQA introductions. The book appears in 1987; her textbook edition supersedes it.', src: 1 },
        { when: 'Ongoing', who: 'Minto Books International', title: 'Ideas as a pyramid under a single point', text: 'The official site states the principle: thinking is easy to grasp when ideas are presented as a pyramid under a single point. <b>Misreading</b>: it is not just "be brief"; the supporting points must logically answer the question the top raises.', src: 0 },
        { when: '1991', who: 'Aubrey Mendelow', title: 'Power/interest grid', text: 'Mendelow\'s stakeholder mapping places stakeholders on power and interest axes, giving four engagement strategies. NN/g notes it leaves out <b>attitude</b>, so add supporter/blocker yourself. Sources differ on the exact paper title.', src: 2 },
        { when: 'AR 25-50', who: 'US Army', title: 'Bottom Line Up Front', text: 'Army correspondence rules require the main point (recommendation, conclusion or reason for writing) in the first paragraph. BLUF is the civilian shorthand for the same rule.', src: 3 },
        { when: '2006–', who: 'Simon Brown', title: 'C4 System Context diagram', text: 'The first C4 level shows the system as one box with its users and neighbouring systems, intended for <b>everyone, technical and non-technical</b>. It is the right diagram for an executive audience.', src: 4 },
        { when: 'Apr 2018', who: 'Jeff Bezos (Amazon)', title: 'Six-page narrative memos', text: 'In the 2017 shareholder letter Bezos writes that Amazon does not do PowerPoint presentations; it writes narratively structured <b>six-page memos</b>, read silently at the start of each meeting in a kind of "study hall", and that a great memo probably takes a week or more.', src: 5 },
        { when: '2020', who: 'Gregor Hohpe', title: 'The Software Architect Elevator', text: 'Hohpe describes architects who ride the elevator between the IT <b>engine room</b> and the <b>penthouse</b> of leadership, translating strategy into technical decisions and technical realities into business terms.', src: 6 },
        { when: '2021', who: 'Bryar & Carr (ex-Amazon)', title: 'Working Backwards and the PR/FAQ', text: 'The book describes Amazon\'s practice of writing a future press release and FAQ before building: a stakeholder document that starts from customer impact, refined over several reviews with senior leaders.', src: 7 },
        { when: 'Practice', who: 'Project management', title: 'The watermelon status report', text: 'Green outside, red inside: reports that look healthy while the project is in trouble, driven by optimism, incentives and fear. Practitioners call it <b>worse than an honest red</b>, because it removes the chance to help.', src: 8 }
      ],
      lessons: [
        'Put the <b>answer and the ask first</b>. Every source above (Minto, Army, Amazon) converges on this.',
        'Change the <b>unit</b>, not just the length, for each audience: money, risk, time and customer impact for executives.',
        'Writing is thinking. A memo exposes gaps that a deck hides, which is why Amazon takes a week over one.',
        'Trust is the asset. Early, honest bad news with options keeps it; a watermelon spends it.'
      ],
      sources: [
        { title: 'The Minto Pyramid Principle: concept', url: 'https://barbaraminto.com/concept', pub: 'Minto Books International' },
        { title: 'Barbara Minto', url: 'https://en.wikipedia.org/wiki/Barbara_Minto', pub: 'Wikipedia' },
        { title: 'Stakeholder Analysis for UX Projects', url: 'https://www.nngroup.com/articles/stakeholder-analysis/', pub: 'Nielsen Norman Group' },
        { title: 'BLUF (communication)', url: 'https://en.wikipedia.org/wiki/BLUF_(communication)', pub: 'Wikipedia (citing AR 25-50)' },
        { title: 'The C4 model for visualising software architecture', url: 'https://c4model.com/', pub: 'Simon Brown' },
        { title: '2017 Letter to Shareholders', url: 'https://www.aboutamazon.com/2017-letter-to-shareholders/', pub: 'Amazon, Apr 2018' },
        { title: 'About the Architect Elevator', url: 'https://architectelevator.com/about', pub: 'Gregor Hohpe' },
        { title: 'Working Backwards: inside Amazon\'s strategy to launch new products', url: 'https://www.geekwire.com/2021/working-backwards-customer-inside-amazons-strategy-launch-new-products/', pub: 'GeekWire, 2021' },
        { title: 'The Poisonous Watermelon: a Project Management Fable', url: 'https://builtin.com/product-management/poisonous-watermelon-project-management-fable', pub: 'Built In' },
        { title: 'Watermelon Reports: When a Green Status Hides a Red Project', url: 'https://blog.masterofproject.com/watermelon-status-report/', pub: 'Master of Project' }
      ]
    },

    tradeoffs: {
      headers: ['Format', 'Strength', 'Weakness', 'Use for'],
      rows: [
        ['<b>One-pager memo</b> (BLUF)', 'Fast to read, forces a clear answer and ask, easy to forward', 'Little room for nuance; a weak recommendation is exposed', 'Most decisions; pre-reads for executives'],
        ['<b>Six-page narrative</b>', 'Full reasoning in sentences; everyone reads it silently first, so all start from the same facts', 'Takes a week or more to write well; too much for a small request', 'Large, contested or strategic decisions'],
        ['<b>Slide deck</b>', 'Visual, good for large audiences and storytelling', 'Bullet points hide gaps in the reasoning; the recommendation tends to end up on the last slide', 'Town halls, kick-offs; put the answer on slide 1'],
        ['<b>Demo</b>', 'Makes the benefit concrete; builds excitement', 'Shows only the case where everything works, not the cost or the risk', 'Product and engineering audiences; add a memo for executives'],
        ['<b>Status report (RAG)</b>', 'Cheap, regular, comparable over time', 'Turns into a watermelon (green outside, red inside) when the colours have no written rules', 'Ongoing projects; with a "why this colour" field']
      ]
    },

    failures: [
      { f: 'Recommendation buried at the end', detect: 'Executives ask "so what do you want?" or leave early', fix: 'Bottom line up front (BLUF): the answer and the request in the first two sentences; detail in an appendix.' },
      { f: 'Jargon for a business audience', detect: 'Questions are about terms, not the decision; decision deferred', fix: 'Translate each technical point into revenue, cost, risk, time to market or customer experience.' },
      { f: 'Fake (straw-man) options', detect: 'Options B and C are clearly absurd; decision-makers feel they are being steered', fix: 'Two or three real options including "do nothing", each with honest cost and risk.' },
      { f: 'Watermelon status', detect: 'Long runs of green followed by a jump to red; team mood does not match the report', fix: 'Written rules for red, amber and green, a reason for each colour, trend arrows, and praise for people who report amber early.' },
      { f: 'Missed stakeholder', detect: 'Late objection from security, legal or a dependent team', fix: 'Draw the power/interest grid and the RACI chart at the start; review both at each milestone.' },
      { f: 'Surprise in the decision meeting', detect: 'A powerful attendee objects publicly to something they hear for the first time', fix: 'Pre-wire: walk each high-power stakeholder through the proposal one-to-one before the decision meeting.' },
      { f: 'Hallway approval, no follow-up', detect: 'Two people remember different decisions a month later', fix: 'A written follow-up within 24 hours: the decision, the owner, the dates, and what was not decided.' }
    ],

    interview: [
      { q: 'How would you explain a database sharding project to the CFO?', a: '<p>Answer first, in money, risk and time:</p><ul><li><b>Ask</b>: "Approve 3 months and 4 engineers (≈ $400K) to split our main database."</li><li><b>Why</b>: at current growth we expect outages at peak traffic within two quarters. One hour of checkout downtime costs about $X.</li><li><b>Risk</b>: about a 10% chance of a short outage during the cut-over (the switch to the new databases). We schedule it in a quiet window, with a plan to undo it (rollback).</li><li><b>Options</b>: do nothing (and accept the expected loss), buy a bigger machine (6 months of room to grow), or shard (room for years).</li></ul><p>Do not mention how data is split across databases (hash keys) or copies of the data (replicas) unless asked.</p>', fu: 'What if they ask for a guarantee of no downtime?', lvl: 'core' },
      { q: 'What is the Pyramid Principle, and what is SCQA?', a: '<p><b>Barbara Minto</b> (developed at McKinsey; book 1987): present the <b>governing idea first</b>, then the supporting points grouped beneath it, each group summarised by the idea above. Points at one level should be the same kind of idea and together answer the question the top raises. Minto calls this MECE (mutually exclusive, collectively exhaustive): no overlaps and no gaps.</p><p><b>SCQA</b> is the introduction: <b>Situation</b> (what the reader agrees with), <b>Complication</b> (what changed), <b>Question</b> (which the complication raises), <b>Answer</b> (the top of the pyramid). <b>Common misreading</b>: it is not "be short"; it is "be logically ordered, answer first".</p>', lvl: 'core' },
      { q: 'How do you map stakeholders for a large change?', a: '<p>List everyone affected, then place them on <b>Mendelow\'s power/interest grid</b>:</p><ul><li>High power, high interest: <b>manage closely</b> (one-to-one meetings; pre-wire decisions by talking to them before the meeting).</li><li>High power, low interest: <b>keep satisfied</b> (short briefs about outcomes).</li><li>Low power, high interest: <b>keep informed</b> (regular updates, invite input).</li><li>Low power, low interest: <b>monitor</b>.</li></ul><p>Add <b>attitude</b> (supporter, neutral, blocker), which the grid omits, and a RACI chart (responsible, accountable, consulted, informed) for each decision, with exactly one Accountable. Re-score at each milestone: interest rises when something affects people.</p>', lvl: 'core' },
      { q: 'How do you quantify technical risk for executives?', a: '<p>Turn adjectives into <b>probability × impact</b>: "10% chance of a 4-hour outage; at $50K/hour that is $200K × 0.1 = $20K expected". Give a <b>range</b> and say where the numbers come from (incident history, load tests, industry rule of thumb). Compare against the <b>risk of doing nothing</b>, which is the number most often missing.</p><p>Then present the expected cost, the payback time and the return on investment (ROI) for each option, with a one-line summary and a recommendation.</p>', lvl: 'core' },
      { q: 'What is the "architect elevator"?', a: '<p><b>Gregor Hohpe</b>\'s metaphor (book <i>The Software Architect Elevator</i>, 2020): architects ride between the <b>engine room</b> (code, infrastructure) and the <b>penthouse</b> (strategy, leadership). Value comes from carrying information both ways: strategy into technical decisions, technical constraints and options into business terms. An architect who stays on one floor is either an ivory-tower strategist or a senior developer.</p>', lvl: 'core' },
      { q: 'How do you present a trade-off so a decision actually gets made?', a: '<ul><li>Frame the <b>question</b> the decision-maker is answering.</li><li>Two or three <b>real options</b>, including do nothing, each with cost, time, risk and customer effect in the same units.</li><li>A clear <b>recommendation</b> and why.</li><li>What you need, by when, and what happens if the decision slips.</li><li>Pre-wire the key people (talk to them before the meeting); follow up in writing.</li></ul><p>Options let executives use their judgement. A single proposal invites "come back with alternatives".</p>', lvl: 'deep' },
      { q: 'What diagrams would you show an executive?', a: '<p>Usually one: a <b>C4 System Context</b> diagram. Simon Brown\'s C4 model (Context, Containers, Components, Code) has four levels; the first shows your system as a single box with its users and the external systems it depends on, with no technology choices. It answers "what is this and what does it touch?" Annotate it with the <b>business</b> point: where revenue flows, where the risk sits. Container and component diagrams belong in engineering reviews.</p>', lvl: 'core' },
      { q: 'What is a watermelon status, and how do you prevent it?', a: '<p>A status that is <b>green outside and red inside</b>: the report looks healthy while the team knows it is not. Causes: optimism, fear of blame, incentives to look good.</p><p>Prevent it with <b>written criteria for red, amber and green (RAG)</b> (amber = a milestone at risk by more than a set amount), a "why this colour" field, trend arrows, early-warning measures (a burn-up chart of work done, the list of open risks), and by <b>rewarding early amber</b> so people are not punished for honesty.</p>', lvl: 'deep' },
      { q: 'Tell me about a time you had to deliver bad news to senior leadership. (STAR: Situation, Task, Action, Result)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: three weeks into a payments migration, load tests showed cut-over needed a 2-hour write freeze, not the zero-downtime plan leadership had approved. <b>Task</b>: as lead architect, tell the chief technology officer (CTO) and the product vice president (VP), and get a decision before the launch date was at risk.</p><p><b>Action</b>: I sent a note the same day with the bottom line up front (BLUF): the problem, the cause, three options (a Sunday 02:00 window ≈ $8K of lost orders; 3 more weeks to build dual writes to both databases; a cut-over one merchant at a time) and my recommendation. Then I walked both through it one to one before the weekly review.</p><p><b>Result</b>: they chose the Sunday window in one meeting; support warned merchants a week ahead; cut-over took 95 minutes with no escalations. The CTO later asked for the same format in all project reviews.</p>', lvl: 'deep' },
      { q: 'Tell me about a time you said no to a stakeholder. (STAR)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: midway through a database re-platform, sales asked us to add multi-region support for a large prospect. <b>Task</b>: protect the project without losing the deal.</p><p><b>Action</b>: instead of "no", I wrote a one-pager: adding it now meant +2 months, ≈ $300K and twice the outage-risk window. I offered three options, including a contractual commitment to multi-region the following quarter, and met the sales vice president (VP) before the steering meeting.</p><p><b>Result</b>: the CEO chose the dated commitment; the prospect signed; we delivered the re-platform on time and multi-region one quarter later.</p>', lvl: 'deep' },
      { q: 'Tell me about a time you won buy-in for an unpopular technical investment. (STAR)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: the release pipeline of our single large application (the monolith) took 90 minutes and failed one run in five, but product leadership saw a pipeline rebuild as "no customer value". <b>Task</b>: secure one quarter for two engineers.</p><p><b>Action</b>: I measured lost engineering time (≈ 6 engineer-hours a day waiting or re-running) and converted it to money and to features delayed per quarter. I mapped stakeholders: the product vice president (VP) had high power and was sceptical, so I asked her team lead to present the time-to-market argument with me. I showed options: do nothing, quick fixes (half the gain), full rebuild.</p><p><b>Result</b>: the quick fixes were approved immediately and the rebuild a quarter later; deploys dropped to 20 minutes and release frequency doubled, which I reported monthly against the original memo.</p>', lvl: 'deep' },
      { q: 'How do you make sure a decision sticks after the meeting?', a: '<ul><li><b>Written follow-up</b> within a day: decision, options rejected and why, owner (the Accountable person in the RACI chart: responsible, accountable, consulted, informed), dates, open questions.</li><li>Record it in the <b>decision log</b> or an architecture decision record (ADR), and link it from the status page.</li><li>Tell the <b>Informed</b> group directly so nobody hears it second-hand.</li><li>Report progress against the numbers in the memo, and raise any gap from the plan early.</li></ul>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Decision memo template (Markdown, BLUF + SCQA + options)', lang: 'yaml',
        code: `# DECISION: Shard the orders database (needed by 14 Mar)

**BLUF:** Approve 3 months and 4 engineers (~$400K) to shard the orders
database. Without it we expect peak-traffic outages within two quarters.

## Situation
Orders DB serves all checkout traffic; peak CPU is 80% and growing 6%/month.
## Complication
At this rate we hit saturation before the Q4 peak. Last year's 1-hour
checkout outage cost ~$50K in lost orders (estimate from order rate).
## Question
How do we keep checkout available through Q4 at acceptable cost and risk?

## Options
| Option            | Cost   | Time  | Risk (p x impact)           | Customer effect   |
|-------------------|--------|-------|-----------------------------|-------------------|
| A. Do nothing     | $0     | -     | 40%/yr x $600K = $240K/yr   | outages at peak   |
| B. Bigger machine | $120K  | 3 wk  | buys ~6 months only         | none now          |
| C. Shard (rec.)   | $400K  | 3 mo  | 10% x $600K = $60K          | 2 h Sunday window |

## Recommendation
C, starting with B as a bridge if the Q3 trend steepens.

## What we need from you
1. Approve budget and the 2 features moving one sprint (Product).
2. Approve a 2-hour Sunday maintenance window in May.

## How we will report
Fortnightly RAG with written criteria; any milestone >1 week late = amber.`,
        note: 'The first two lines are all a busy executive must read. Each option uses the same units, and "do nothing" carries its own expected cost.'
      },
      {
        title: 'Python: risk-adjusted option comparison and exec summary', lang: 'python',
        code: `# Python 3.11+, no dependencies. All money in $K, horizon in months.
from dataclasses import dataclass

@dataclass(frozen=True)
class Option:
    name: str
    cost: float          # people + infra
    months: int          # time to deliver
    p_fail: float        # probability the plan goes wrong (0-1)
    impact: float        # cost if it goes wrong
    benefit_yr: float    # value per year once delivered

    def expected_cost(self) -> float:
        return self.cost + self.p_fail * self.impact

    def roi(self, horizon: int = 36) -> float:
        gain = self.benefit_yr / 12 * max(0, horizon - self.months)
        return (gain - self.expected_cost()) / self.expected_cost()

    def payback_months(self) -> float:
        monthly = self.benefit_yr / 12
        return self.months + self.expected_cost() / monthly if monthly else float("inf")

options = [
    Option("Do nothing", 0.01, 0, 0.40 * 3, 600, 0),   # 40%/yr chance, 3 years
    Option("Bigger machine", 120, 1, 0.25, 600, 300),
    Option("Shard", 400, 3, 0.10, 600, 900),
]
for o in options:
    print(f"{o.name:15} expected {o.expected_cost():7.0f}K  "
          f"ROI {o.roi():6.0%}  payback {o.payback_months():5.1f} mo")

best = max((o for o in options if o.benefit_yr), key=Option.roi)
print(f"\\nRecommend {best.name}: invest \${best.cost:.0f}K over {best.months} months; "
      f"risk-adjusted ROI {best.roi():.0%}, payback {best.payback_months():.0f} months. "
      f"Doing nothing carries ~\${options[0].expected_cost():.0f}K expected loss.")`,
        note: 'p_fail for "do nothing" is the yearly probability multiplied over the horizon (an approximation; it can exceed 1 as an expected count of incidents). Replace the numbers with ranges from incident history.'
      },
      {
        title: 'RACI for the decision (YAML, kept next to the ADR)', lang: 'yaml',
        code: `# raci/orders-db-sharding.yaml
decision: Shard the orders database
adr: ADR-0057
rules:
  accountable_per_item: exactly_one     # CI check fails otherwise
items:
  - name: Approve budget and timeline
    A: cto
    R: [lead-architect]
    C: [cfo, vp-product]
    I: [eng-managers, finance-bp]
  - name: Shard key and data model
    A: lead-architect
    R: [orders-team]
    C: [sre, dba, payments-team]
    I: [vp-product]
  - name: Cut-over window and rollback plan
    A: sre-lead
    R: [sre, orders-team]
    C: [support-lead, vp-product]
    I: [cto, customer-success, all-engineering]
  - name: Customer and support communication
    A: vp-product
    R: [support-lead]
    C: [lead-architect, sre-lead]
    I: [sales]
cadence:
  manage_closely: [cto, vp-product]          # weekly 1:1
  keep_satisfied: [cfo]                       # monthly one-pager
  keep_informed: [eng-managers, support-lead] # fortnightly status
  monitor: [sales]                            # changelog`,
        note: 'One <b>A</b> per item; C is two-way (asked before), I is one-way (told after). The cadence block links RACI to the power/interest grid.'
      }
    ],

    related: ['rfcs-adrs', 'build-vs-buy', 'risk-management', 'tech-debt', 'conflict-resolution', 'okrs-to-nfrs', 'documenting-architecture']
  });
})();
