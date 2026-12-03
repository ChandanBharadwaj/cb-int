(function () {
  /* Expected-loss model shared by the calculator. All money in $K per year. */
  function el(v) {
    const p = v.p / 100, eff = v.eff / 100;
    const before = p * v.impact;
    const after = before * (1 - eff);
    const cut = before - after;
    return { before, after, cut, roi: v.cost > 0 ? (cut - v.cost) / v.cost : Infinity };
  }
  const k = (n) => n >= 1000 ? '$' + (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'M' : '$' + Math.round(n) + 'K';
  const bucketL = (p) => p < 5 ? 1 : p < 20 ? 2 : p < 50 ? 3 : p < 80 ? 4 : 5;
  const bucketI = (i) => i < 50 ? 1 : i < 250 ? 2 : i < 1000 ? 3 : i < 5000 ? 4 : 5;

  SD.register({
    slug: 'risk-management',
    domain: 3,
    title: 'Risk Management & Lock-in',
    examples: 'Risk register, pre-mortem',
    tagline: 'Write down what could go wrong, put a <b>price and an owner</b> on each item, and decide on purpose whether to avoid, reduce, transfer or accept it, including how hard it would be to <b>leave a vendor</b>.',
    tldr: {
      problem: 'Every system depends on things that can fail or change. A library it uses disappears. A supplier sends an update that crashes every machine. The one engineer who understands billing resigns. A contract makes it impossible to leave a supplier. If nobody thought about these in advance, they are discovered in production, by customers.',
      idea: 'Keep a living <b>risk register</b>: a list of what could go wrong. Each risk has a likelihood (how probable), an impact (how costly), an <b>owner</b> (one named person), a <b>response</b> (avoid it, mitigate it, which means reduce it, transfer it to someone else, or accept it), a <b>trigger</b> (the signal that says "act now") and a review date. Find the risks with a <b>pre-mortem</b> (imagine the project has failed and ask why), with <b>risk storming</b> (the team marks risky spots on the architecture diagram) and with the <b>Architecture Tradeoff Analysis Method (ATAM)</b>, a structured review. Rank them by <b>expected loss</b>, which is likelihood times impact, and not only by their colour on a chart.',
      insight: 'The goal is not zero risk. It is <b>risk you chose</b>: every risk that remains is within the limit the business agreed to carry (its <b>risk appetite</b>), has a named owner, and has a tested plan. Vendor lock-in, being unable to leave a supplier, is one risk among many. Put a price on leaving (the <b>exit cost</b>) and keep it affordable; do not try to remove it completely.',
      numbers: [
        { v: '4 + 1', l: 'responses: avoid, mitigate, transfer, accept (+ exploit for opportunities)' },
        { v: '< 10%', l: 'of random hazard pairs a typical risk matrix ranks correctly (Cox, 2008)' },
        { v: '~30%', l: 'better at naming failure causes with prospective hindsight (cited by Klein, 2007)' }
      ]
    },

    intro: {
      what: 'Every system depends on things outside the team\'s control: a cloud region, an open-source library, a supplier, a person who knows how something works. Any of them can fail or change. A <b>risk</b> is something that <i>might</i> happen and would hurt if it did. It has not happened yet. That is the point: you can still decide what to do about it.<br><br>Each risk is described by two numbers. <b>Likelihood</b> is the chance that it happens, for example 20% per year. <b>Impact</b> is what it costs if it does, for example $2 million. Multiply them and you get the <b>expected loss</b>: 20% × $2 million = $400,000 per year. This one number lets you compare very different risks and decide which deserve money.<br><br>The risks are kept in a <b>risk register</b>: a list with one row per risk. Each row names an <b>owner</b>, one person who is responsible for it, and a <b>trigger</b>, a signal you can observe that says the risk is starting to happen and the plan must start.<br><br>For each risk you choose one of four <b>responses</b>:<br>• <b>Avoid</b>: change the plan so that the risk cannot happen.<br>• <b>Mitigate</b>: make it less likely or less damaging.<br>• <b>Transfer</b>: make someone else pay for it, through insurance or a contract.<br>• <b>Accept</b>: decide knowingly to live with it.<br>What is left after the response is the <b>residual risk</b>. The business sets a limit on how much residual risk it will carry, called its <b>risk appetite</b>. Anything above that limit needs more work or a signature from someone senior.<br><br><b>Vendor lock-in</b> is one particular risk: leaving a supplier (a vendor) has become so expensive that you cannot realistically do it, even when the price rises or the service gets worse. The cost of leaving is the <b>exit cost</b>. You cannot remove lock-in completely, and trying to is very expensive. You can keep the exit cost low enough that leaving remains a real option.<br><br>The main idea: <b>write the risks down, put a price and an owner on each one, and choose the response on purpose.</b> This matters because a risk nobody chose is still accepted. It is accepted by accident, with no owner and no plan, and is found on the day it happens.',
      analogy: {
        icon: '🏠',
        title: 'A homeowner before winter',
        text: 'A homeowner cannot stop storms, but can <b>avoid</b> some risks (do not build on the flood plain), <b>reduce</b> others (clean the gutters), <b>transfer</b> some (buy insurance) and <b>accept</b> the rest (a few broken roof tiles). They check the list each autumn. The analogy breaks in one place: insurance pays money back, while in software a transferred risk still hurts your users.'
      },
      problem: 'A team ships a payment service. It runs in <b>one cloud region</b>, it uses <b>one open-source library</b> for its core logic, and <b>one senior engineer</b> understands the billing code. Nobody wrote these three facts down as risks.<br><br>Take the first one and put numbers on it. Suppose the region has a 20% chance each year of a long outage, and an outage costs $2 million in lost payments. The expected loss is 20% × $2 million = <b>$400,000 a year</b>. A standby copy in a second region would cost about $120,000 a year and remove about 70% of that loss. So it would save $280,000 a year for $120,000. It was a good deal, and nobody made it, because nobody did the sum.<br><br>Then, in the same three months, the region has an outage, the library gets a critical security flaw, and the engineer is on holiday. Nobody knows who decides, what the fallback is, or what had been agreed in advance.<br><br>The question this page answers is: <b>which risks are worth spending on, who owns each one, and how do we know when to act?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Hope plus a heroic team',
          text: 'The risks live in people\'s heads. When one happens, the strongest engineers drop everything and fix it. It seems to work, because <b>most risks do not happen most of the time</b>. <b>This works until two or three happen together</b>, or until one of the heroes is away.',
          scene: {
            nodes: [
              { id: 'plan', label: 'Project plan', sub: 'no risk list', kind: 'policy', at: [210, 0] },
              { id: 'team', label: 'Team', sub: 'heroes on call', kind: 'team', at: [210, 110] },
              { id: 'a', label: 'Vendor', sub: 'single supplier', kind: 'external', at: [70, 220] },
              { id: 'b', label: 'Open-source lib', sub: 'unpinned', kind: 'service', at: [210, 220] },
              { id: 'c', label: 'Key person', sub: 'only one knows', kind: 'person', at: [350, 220] }
            ],
            edges: [{ from: 'plan', to: 'team' }, { from: 'team', to: 'a' }, { from: 'team', to: 'b' }, { from: 'team', to: 'c' }],
            flow: ['plan>team', ['team>a', 'team>b', 'team>c']]
          }
        },
        {
          stage: 'breaks',
          title: 'Three risks fire at once',
          text: 'A supplier\'s update breaks production. A library has a publicly listed security flaw, known as a CVE (Common Vulnerabilities and Exposures) entry, that must be patched everywhere. The one person who knows the billing code is away. Nobody knows who decides, what the fallback is, or <b>what had already been accepted</b>. <b>This is the problem: the risks were real all along, but nobody owned them, so there is no plan on the day they arrive.</b>',
          scene: {
            nodes: [
              { id: 'plan', label: 'Project plan', sub: 'date slips', kind: 'policy', at: [210, 0] },
              { id: 'team', label: 'Team', sub: 'firefighting', kind: 'team', at: [210, 110] },
              { id: 'a', label: 'Vendor', sub: 'bad update', kind: 'external', at: [70, 220] },
              { id: 'b', label: 'Open-source lib', sub: 'critical CVE', kind: 'service', at: [210, 220] },
              { id: 'c', label: 'Key person', sub: 'on holiday', kind: 'person', at: [350, 220] }
            ],
            edges: [{ from: 'plan', to: 'team' }, { from: 'team', to: 'a' }, { from: 'team', to: 'b' }, { from: 'team', to: 'c' }],
            flow: [['a>team', 'b>team', 'c>team'], 'team>plan'],
            err: ['a', 'b'], warn: ['c', 'team', 'plan'],
            badges: { team: ['overloaded', 'err'], plan: ['late ⏳', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'A register with owners and triggers',
          text: 'Each risk is written down with an <b>owner</b>, a response and a trigger. The supplier sits behind an interface of our own, and its updates arrive in stages. The library is fixed at a known version and scanned for flaws. The billing knowledge is shared between two people. When something happens, the <b>plan already exists</b>. <b>This is the fix because every risk was looked at, priced and given to one person before it happened.</b> Choose something lighter for a small experiment that is cheap to undo: a full register would cost more than the risks on it.',
          scene: {
            nodes: [
              { id: 'plan', label: 'Risk register', sub: 'owner · trigger', kind: 'store', at: [210, 0] },
              { id: 'team', label: 'Team', sub: 'planned response', kind: 'team', at: [210, 110] },
              { id: 'a', label: 'Vendor', sub: 'port + staged', kind: 'external', at: [70, 220] },
              { id: 'b', label: 'Open-source lib', sub: 'pinned · SBOM', kind: 'service', at: [210, 220] },
              { id: 'c', label: 'Billing know-how', sub: 'pairing · docs', kind: 'team', at: [350, 220] }
            ],
            edges: [{ from: 'plan', to: 'team' }, { from: 'team', to: 'a' }, { from: 'team', to: 'b' }, { from: 'team', to: 'c' }],
            flow: ['plan>team', ['team>a', 'team>b', 'team>c']],
            ok: ['plan', 'a', 'b', 'c'],
            badges: { plan: ['risk you chose', 'ok'] }
          }
        }
      ],
      usedBy: ['ISO 31000 risk management guidelines (2018)', 'SEI ATAM architecture evaluations', 'NASA (the US space agency) and defence programmes (risk matrices, risk registers)', 'Banks and insurers (risk appetite statements)', 'Teams running pre-mortems before launches'],
      whenToUse: [
        'Before committing to an architecture, a vendor or a launch date: run a pre-mortem or risk storming session',
        'When a system becomes business-critical, regulated or dependent on a single supplier',
        'On a fixed cadence (e.g. quarterly) and after any incident, licence change or key-person departure'
      ],
      whenNot: [
        'A small, cheap-to-reverse experiment: a heavyweight register costs more than the risks it lists',
        'Detailed security threats per data flow: use <a href="threat-modeling.html">Threat Modeling</a> (STRIDE) and feed its output in here',
        'Recovering after an outage: that is <a href="disaster-recovery.html">Disaster Recovery</a>; this page decides how much to invest before'
      ],
      glossary: [
        { term: 'Risk', def: 'Something that might happen and would affect your goals. The standard ISO 31000 defines it as the "effect of uncertainty on objectives"; it can be negative (a threat) or positive (an opportunity).' },
        { term: 'ISO 31000', def: 'The risk management guidelines published by the International Organization for Standardization (ISO).' },
        { term: 'Likelihood / impact', def: 'Likelihood is the chance that the risk happens in a period, such as 20% per year. Impact is the cost if it does, in money or in user-minutes lost.' },
        { term: 'Expected loss', def: 'Likelihood × impact over a period, e.g. 10% per year × $2M = $200K per year.' },
        { term: 'Risk register', def: 'The list of identified risks with likelihood, impact, owner, response, trigger and status.' },
        { term: 'Owner', def: 'The one named person who is accountable for a risk: for watching it and for starting the plan.' },
        { term: 'Avoid / mitigate / transfer / accept', def: 'The four responses. Avoid: change the plan so it cannot happen. Mitigate: make it less likely or less damaging. Transfer: have someone else carry the cost (insurance, contract). Accept: knowingly live with it.' },
        { term: 'Residual risk', def: 'The risk that remains after the chosen response is in place.' },
        { term: 'Risk appetite', def: 'How much risk the organisation is willing to carry to reach its goals, agreed by its leaders.' },
        { term: 'Trigger', def: 'An observable signal (a metric, a date, an event) that says a risk is turning into an issue and the plan must start.' },
        { term: 'Pre-mortem', def: 'Gary Klein\'s exercise: imagine the project has already failed and ask everyone to write down why.' },
        { term: 'Risk storming', def: 'A workshop where the team looks at the architecture diagram and each person marks where they see risk. Disagreements show where to look closer.' },
        { term: 'ATAM', def: 'Architecture Tradeoff Analysis Method: a structured architecture review from the Software Engineering Institute (SEI) at Carnegie Mellon University. It lists the risks and trade-offs in a design.' },
        { term: 'Risk matrix / heat map (5×5)', def: 'A grid with likelihood on one side and impact on the other, each split into 5 levels, coloured green, amber and red. Good for showing risks; poor for ranking them.' },
        { term: 'Vendor lock-in', def: 'When leaving a supplier is so expensive (data, APIs, contracts, skills) that you effectively cannot.' },
        { term: 'Exit cost / exit plan', def: 'What it would cost to leave a supplier, and the written, tested description of how you would do it.' },
        { term: 'Port and adapter', def: 'Your own small interface (the port) that your code calls, with one piece of code behind it (the adapter) that talks to the supplier. Changing supplier then means a new adapter, not a rewrite.' },
        { term: 'SDK', def: 'Software development kit: the code library a supplier gives you to call its service.' },
        { term: 'SLA', def: 'Service level agreement: the supplier\'s contractual promise about availability, usually with a small refund (credits) when it is broken.' },
        { term: 'CVE', def: 'Common Vulnerabilities and Exposures: the public list of known security flaws. "A CVE" is one listed flaw.' },
        { term: 'OSS', def: 'Open-source software (OSS): software whose source code is published for anyone to use and change.' },
        { term: 'SBOM', def: 'Software bill of materials: the full list of libraries, with versions, that a system is built from.' },
        { term: 'Bus factor', def: 'How many people could leave before nobody can run or change a system. A bus factor of 1 means one person holds all the knowledge.' },
        { term: 'Staged rollout / canary', def: 'Sending an update to a few machines first (the canary group), then to a growing share, so that a bad update hurts only a few.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Name it, own it</b>: every risk has one accountable owner, not a team or "IT"',
        '<b>Quantify where you can</b>: likelihood per period and impact in money or user-minutes, with a range',
        '<b>Choose a response on purpose</b>: avoid, mitigate, transfer, accept (or exploit an opportunity)',
        '<b>Define triggers</b>: the signal that moves a risk from "watch" to "act"',
        '<b>Compare residual risk to appetite</b>: anything above appetite needs more work or an explicit sign-off',
        '<b>Price the exit</b> for every critical supplier and keep it affordable'
      ],
      nonFunctional: [
        'Top-10 risks reviewed at least monthly; full register quarterly',
        '100% of high risks have an owner, a response and a trigger',
        'Every critical vendor has an exit plan with a tested data export in the last 12 months',
        'Bus factor ≥ 2 for every production system (two people can operate and change it)',
        'Third-party updates reach production in stages (canary → % rollout), never all at once',
        'An inventory of every library in use, a software bill of materials (SBOM), answers "where do we use library X?" in under 1 hour'
      ],
      outOfScope: [
        '<b>Register theatre</b>: a spreadsheet filled once for an audit and never read again',
        '<b>Colour-only ranking</b>: trusting the heat-map colour and ignoring expected loss',
        '<b>Accept by default</b>: risks "accepted" because nobody chose anything',
        '<b>Zero lock-in dogma</b>: abstracting every service and paying for multi-cloud nobody uses',
        '<b>Owner = everyone</b>: a risk owned by a committee is owned by nobody'
      ]
    },

    calculator: {
      intro: 'This puts a price on <b>one risk</b> and tests whether a protection against it is worth buying. You enter how likely the risk is each year and what it would cost if it happened. Multiplied, they give the <b>expected loss</b>: the average yearly cost of living with the risk. Then you enter a <b>mitigation</b> (a protection): what it costs per year, and what share of the loss it removes. The last input is the <b>risk appetite</b>: the most expected loss per risk that the business agreed to carry. Read the <b>Decision</b> line at the bottom. One thing to try: raise the mitigation cost from $120K to $400K and watch the decision change from "pays for itself" to "costs more than it saves".',
      inputs: [
        { id: 'p', label: 'Chance it happens in a year (likelihood)', help: 'How probable the event is within one year. 20% means about once in five years.', min: 1, max: 95, value: 20, unit: '%' },
        { id: 'impact', label: 'Cost if it happens ($ thousands)', help: 'The damage from one occurrence: lost revenue, repair work, fines, refunds. 2,000 means $2 million.', min: 10, max: 20000, value: 2000, log: true, unit: 'K' },
        { id: 'cost', label: 'Yearly cost of the protection ($ thousands)', help: 'What the mitigation costs each year, whether or not the event happens. Lower is better.', min: 0, max: 2000, value: 120, step: 10, unit: 'K' },
        { id: 'eff', label: 'Share of the loss the protection removes', help: 'How effective the mitigation is. 70% means the expected loss falls to 30% of what it was. Higher is better.', min: 0, max: 100, value: 70, step: 5, unit: '%' },
        { id: 'appetite', label: 'Risk appetite: most expected loss allowed per risk ($ thousands a year)', help: 'The limit the business leaders agreed to. A remaining loss above this needs more protection or a senior signature.', min: 10, max: 1000, value: 100, step: 10, unit: 'K' }
      ],
      outputs: [
        { label: 'Expected loss per year with no protection (likelihood × impact)', help: 'The average yearly cost of doing nothing. This is the number to rank risks by. Lower is better.', f: (v) => k(el(v).before) },
        { label: 'Expected loss per year that remains with the protection', help: 'The residual risk. Compare it with the risk appetite: it should be at or below it.', f: (v) => k(el(v).after) + ' / yr' },
        { label: 'Loss avoided per year', help: 'How much expected loss the protection removes. Higher is better.', f: (v) => k(el(v).cut) },
        { label: 'Return on the protection ((avoided − cost) ÷ cost)', help: 'Return on investment (ROI). Above 0% the protection saves more than it costs. Below 0% it costs more than it saves.', f: (v) => { const r = el(v).roi; return r === Infinity ? 'free' : (r * 100).toFixed(0) + '%' + (r < 0 ? ' (costs more than it saves)' : ''); } },
        { label: 'Priority score on a 5×5 chart (likelihood level × impact level, 1–25)', help: 'The usual risk-matrix score: each number is turned into a level from 1 to 5 and the two levels are multiplied. 15 or more is "high". It is coarse: very different risks can get the same score.', f: (v) => { const s = bucketL(v.p) * bucketI(v.impact); return s + ' / 25 · ' + (s >= 15 ? 'high' : s >= 8 ? 'medium' : 'low'); } },
        { label: 'Decision', help: 'What to do, from two tests: does the protection save more than it costs, and is what remains within the risk appetite?', f: (v) => { const e = el(v); if (e.after > v.appetite) return e.roi > 0 ? 'mitigate, and still above appetite: add controls or sign off' : 'above appetite: avoid, transfer or escalate'; return e.roi > 0 ? 'mitigate: pays for itself, residual within appetite' : (e.before <= v.appetite ? 'accept: within appetite, mitigation not worth it' : 'mitigation works but costs more than it saves: look for a cheaper one'); } }
      ],
      note: '<b>How the numbers are worked out.</b> Expected loss = likelihood × impact. With the starting values that is 20% × $2M = $400K a year. The protection removes its stated share of that (70%, so $280K), which leaves $120K. The return compares what is avoided with what the protection costs. The priority score uses a common 5×5 scheme (<em>rule of thumb</em>): likelihood levels change at 5%, 20%, 50% and 80%, and impact levels at $50K, $250K, $1M and $5M. <b>What to notice:</b> expected loss is an <b>average</b>, and an average hides the worst case. A 1% chance of losing $50M and a 50% chance of losing $1M both give $500K a year, but only the first can end the company. So also check the impact itself against what the business could survive (see the Monte Carlo snippet below, which simulates many possible years).'
    },

    api: [
      { m: 'DOC', p: 'Risk register', d: 'ID, description ("<i>cause</i> → <i>event</i> → <i>effect</i>"), category, likelihood, impact, owner, response, mitigation actions, <b>trigger</b>, residual rating, status (open / mitigating / accepted / closed / occurred), review date.' },
      { m: 'POLICY', p: 'Risk appetite statement', d: 'Agreed by leadership per category, e.g. "no single risk with residual expected loss > $100K/yr", "zero tolerance for regulatory breaches", "moderate appetite for delivery risk on experiments".' },
      { m: 'DOC', p: 'Pre-mortem record', d: 'Plan briefed, "it is 12 months later and the project failed", each person\'s reasons, the clustered themes, and which ones became register entries with owners.' },
      { m: 'ADR', p: 'ADR: accepted risk', d: 'When you accept a significant risk, record it: why, the residual exposure, who signed off, and the trigger that reopens the decision.' },
      { m: 'POLICY', p: 'Vendor exit plan', d: 'Lock-in type (data, API, contractual, skills), export format and time, fallback option, estimated exit cost, last drill date, contract end and notice period.' },
      { m: 'YAML', p: 'risks.yaml in the repo', d: 'The register as code next to the system it covers, reviewed in pull requests and rendered into a dashboard.' }
    ],

    dataModel: [
      { name: 'risk', store: 'Postgres', fields: [['risk_id', 'text', 'pk'], ['title', 'text'], ['category', 'enum', 'idx'], ['likelihood_pct', 'numeric'], ['impact_usd', 'numeric'], ['owner', 'text', 'fk'], ['response', 'avoid|mitigate|transfer|accept|exploit'], ['trigger', 'text'], ['status', 'enum', 'idx'], ['review_due', 'date', 'idx']], note: 'Store numbers, not only colours: expected loss = likelihood × impact can then be sorted and summed.' },
      { name: 'mitigation', store: 'Postgres', fields: [['mitigation_id', 'bigint', 'pk'], ['risk_id', 'text', 'fk'], ['action', 'text'], ['cost_usd_year', 'numeric'], ['effectiveness_pct', 'numeric'], ['due', 'date'], ['done', 'bool']] },
      { name: 'risk_review', store: 'Postgres', fields: [['risk_id', 'text', 'pk'], ['reviewed_at', 'timestamptz', 'pk'], ['likelihood_pct', 'numeric'], ['impact_usd', 'numeric'], ['note', 'text']], note: 'History shows whether a risk is trending up and whether mitigations actually moved it.' },
      { name: 'vendor_dependency', store: 'Postgres', fields: [['vendor', 'text', 'pk'], ['lock_in_type', 'data|api|contract|skills'], ['exit_cost_usd', 'numeric'], ['last_export_drill', 'date', 'idx'], ['contract_end', 'date', 'idx']] }
    ],

    architecture: {
      title: 'The risk management loop: identify → assess → respond → monitor',
      nodes: [
        { id: 'src', label: 'Identify', sub: 'pre-mortem · storming', kind: 'team', wide: [90, 110], tall: [210, 0], tip: 'Ways to find risks: pre-mortems, risk storming on the architecture diagrams (for example C4 (context, containers, components, code) diagrams), the history of past incidents, scans of dependencies, reviews of suppliers.' },
        { id: 'atam', label: 'ATAM review', sub: 'risks · sensitivity', kind: 'policy', wide: [90, 250], tall: [350, 105], tip: 'The Architecture Tradeoff Analysis Method (ATAM) from the Software Engineering Institute (SEI). It tests the design against written scenarios and lists risks, non-risks, sensitivity points (decisions that strongly affect one quality) and trade-off points (decisions that help one quality and hurt another).' },
        { id: 'reg', label: 'Risk register', sub: 'ID · L · I · owner', kind: 'store', wide: [280, 165], tall: [210, 105], tip: 'One row per risk: cause → event → effect, likelihood, impact, owner, response, trigger, status.' },
        { id: 'mon', label: 'Triggers + review', sub: 'monthly · on event', kind: 'compute', wide: [280, 330], tall: [70, 105], tip: 'Watch the triggers, re-score on a cadence and after incidents, licence changes or departures.' },
        { id: 'appetite', label: 'Risk appetite', sub: 'leadership limit', kind: 'person', wide: [470, 30], tall: [350, 215], tip: 'How much residual risk the business accepts, per category. Residual above appetite needs work or explicit sign-off.' },
        { id: 'assess', label: 'Assess', sub: 'L × I · expected loss', kind: 'policy', wide: [470, 165], tall: [210, 215], tip: 'Give each risk a likelihood (L) and an impact (I). Score it on a 5×5 matrix to show it to others, but rank by expected loss and check the worst case.' },
        { id: 'avoid', label: 'Avoid', sub: 'change the plan', kind: 'policy', wide: [680, 30], tall: [70, 325], tip: 'Remove the cause: do not take the dependency, drop the feature, choose another design.' },
        { id: 'mitig', label: 'Mitigate', sub: 'lower L or I', kind: 'service', wide: [680, 140], tall: [210, 325], tip: 'Reduce likelihood (tests, staged rollout) or impact (redundancy, fallbacks, blast-radius limits).' },
        { id: 'transfer', label: 'Transfer', sub: 'insure · contract', kind: 'external', wide: [680, 250], tall: [350, 325], tip: 'Move the financial impact to someone else: insurance, refunds under a service level agreement (SLA), or a contract clause that makes the supplier pay (indemnity). Your users still feel the outage.' },
        { id: 'accept', label: 'Accept', sub: 'signed + trigger', kind: 'person', wide: [680, 360], tall: [350, 435], tip: 'A deliberate, recorded choice by someone with authority, with a trigger that reopens it.' },
        { id: 'port', label: 'Port + exit plan', sub: 'lock-in mitigation', kind: 'service', wide: [890, 140], tall: [70, 435], tip: 'Your own interface in front of the vendor, portable data, a tested export and a contract exit clause.' },
        { id: 'resid', label: 'Residual risk', sub: '≤ appetite?', kind: 'store', wide: [890, 300], tall: [210, 435], tip: 'What remains after the response. Compare to appetite; record and monitor it.' }
      ],
      edges: [
        { from: 'src', to: 'reg' },
        { from: 'atam', to: 'reg' },
        { from: 'reg', to: 'assess' },
        { from: 'appetite', to: 'assess' },
        { from: 'assess', to: 'avoid' },
        { from: 'assess', to: 'mitig' },
        { from: 'assess', to: 'transfer' },
        { from: 'assess', to: 'accept', bend: 0.12 },
        { from: 'mitig', to: 'port' },
        { from: 'mitig', to: 'resid' },
        { from: 'transfer', to: 'resid' },
        { from: 'accept', to: 'resid' },
        { from: 'resid', to: 'mon', bend: -0.25 },
        { from: 'mon', to: 'reg' }
      ]
    },

    scenarios: [
      {
        id: 'premortem', title: 'Finding the risks: imagine the project has already failed', tone: 'ok',
        steps: [
          { text: 'Before moving to a new payments provider, the architect runs a <b>pre-mortem</b>. She tells the team: "It is a year from now and the migration was a disaster. Write down why." Everyone writes silently for two minutes. Imagining a failure that has already happened makes people name causes they would otherwise keep quiet about.', status: 'correct', nodes: ['src'], badges: { src: '30 min' } },
          { text: 'The reasons are read out one at a time: <i>the format of the provider\'s notifications is different</i>, <i>only Priya knows how payments are matched to orders</i>, <i>there is no way to export the stored card tokens</i>. Each becomes a row in the register, written as cause → event → effect.', status: 'correct', flow: ['src>reg'], badges: { reg: '+9 risks' } },
          { text: 'Each risk gets two numbers: likelihood per year and impact in dollars. "No token export" scores 20% × $3M = <b>$600K a year</b> of expected loss. It goes to the top of the list.', status: 'problem', flow: ['reg>assess'], warn: ['assess'], badges: { assess: ['$600K/yr', 'warn'] } },
          { text: 'The leaders\' risk appetite is at most $100K a year of remaining loss per risk, so this one must be dealt with. The response is to <b>mitigate</b>: a contract clause that guarantees the tokens can be exported, and an interface of our own (a port) in front of the provider\'s code library, its software development kit (SDK).', status: 'fix', flow: ['appetite>assess', 'assess>mitig', 'mitig>port'], ok: ['port'] },
          { text: 'The remaining loss drops to about $90K a year, inside the appetite. The owner and the trigger ("contract renewal, or the export test fails") are recorded.', status: 'correct', flow: ['mitig>resid', 'resid>mon'], ok: ['resid'], tone: 'ok', badges: { resid: ['≤ appetite', 'ok'] } },
          { text: '<b>A pre-mortem is the right way to start</b> before any large commitment: a migration, a new supplier, a launch date. It takes 30 minutes and finds risks that a normal review misses. <b>Skip it</b> only for small experiments that are cheap to undo.', status: 'choose', nodes: ['src', 'reg'], ok: ['src'], badges: { src: ['before you commit', 'ok'] } }
        ]
      },
      {
        id: 'crowdstrike', title: 'What goes wrong: a trusted supplier\'s update (CrowdStrike, July 2024)', tone: 'err',
        steps: [
          { text: 'On 19 July 2024 a <b>content update</b> for CrowdStrike Falcon, a security product (the file was Channel File 291), made a Windows kernel driver read memory outside its allowed range. The kernel is the core of the operating system, so the fault crashed the whole machine. Machines that received the update could not start normally.', status: 'problem', nodes: ['transfer'], err: ['transfer'], labels: { transfer: { label: 'Security vendor', sub: 'kernel agent' } }, badges: { transfer: ['bad update', 'err'] }, tone: 'err' },
          { text: 'Many customers had <b>accepted</b>, without ever deciding to, that "the supplier\'s content updates go to every machine at once". It was the product\'s default setting, and nobody had written it down as a risk. <b>This is the wrong kind of acceptance</b>: nobody chose it, signed it or owned it.', status: 'wrong', flow: ['assess>accept'], warn: ['accept'], badges: { accept: ['implicit', 'warn'] } },
          { text: 'The impact was not in the register, so there was no plan. Recovery needed <b>a hands-on fix on each machine</b>, and the BitLocker recovery keys (the keys that unlock an encrypted Windows disk) had to be found first.', status: 'problem', flow: ['accept>resid'], err: ['resid'], badges: { resid: ['not planned', 'err'] } },
          { text: 'CrowdStrike\'s review added checks on the content, bounds checks in the driver, and <b>staged deployment</b> of content updates, and gave customers control over when updates arrive.', status: 'fix', flow: ['resid>mon', 'mon>reg', 'reg>assess', 'assess>mitig'], ok: ['mitig'], badges: { mitig: ['staged rollout', 'ok'] } },
          { text: 'The general lesson: <b>a supplier whose software runs inside the kernel of every machine is one of your largest risks</b>. Write it in the register, require that updates arrive in stages, and plan how you would recover. <b>Accepting a risk is fine. Accepting it by default, without knowing, is the mistake.</b>', status: 'choose', nodes: ['mitig', 'reg'], ok: ['mitig', 'reg'], badges: { reg: ['write it down', 'ok'] } }
        ]
      },
      {
        id: 'lockin', title: 'Vendor lock-in: put a price on leaving', tone: 'info',
        steps: [
          { text: 'A team adopts a managed message queue that has its own, non-standard interface. The register lists <b>four kinds of lock-in</b>: data (the message history is stored there), interface (calls to the supplier\'s SDK in 40 services), contract (a 3-year commitment) and skills (the team knows only this supplier\'s tools).', status: 'problem', flow: ['src>reg', 'reg>assess'], badges: { assess: '4 lock-in types' } },
          { text: 'There are two extremes. Avoiding all lock-in, by building everything to run on several clouds, would double the running cost. Accepting all of it means an <b>exit cost of $2M</b> if prices rise. Neither is a good deal, so the team takes the middle path and mitigates.', status: 'tradeoff', nodes: ['avoid', 'accept'], warn: ['avoid', 'accept'] },
          { text: 'The mitigations: a <b>port</b> in the code, so that only one adapter uses the SDK; an open protocol where one exists; data kept in an open format; and a clause in the contract that allows leaving. The estimated exit cost drops to about $300K (<em>estimate</em>).', status: 'fix', flow: ['assess>mitig', 'mitig>port'], ok: ['port'], badges: { port: ['exit ≈ $300K', 'ok'] } },
          { text: 'The lock-in that remains is <b>accepted on purpose</b>. It is recorded in an architecture decision record (ADR), a short note of the decision, with the trigger "price at renewal up 20%, or the service level agreement broken twice".', status: 'correct', flow: ['mitig>resid', 'resid>mon'], ok: ['resid'], tone: 'ok' },
          { text: '<b>Choose your own interface plus an exit plan</b> for any supplier that matters: it is cheap and cuts the exit cost by most of its size. <b>Choose two live suppliers</b> only for the few paths where an outage is intolerable, because it doubles the work. <b>Choose no protection</b> only for tools you could replace in a week.', status: 'choose', nodes: ['port', 'resid'], ok: ['port'], badges: { port: ['default for key vendors', 'ok'] } }
        ]
      },
      {
        id: 'scale', title: 'A year later: 200 risks and a chart that is all red', tone: 'warn',
        steps: [
          { text: 'After a year the register has <b>200 rows</b>. Forty are coloured red. The leaders stop reading it, because a list on which everything is urgent tells them nothing.', status: 'problem', nodes: ['reg'], warn: ['reg'], badges: { reg: ['200 rows', 'warn'] }, tone: 'warn' },
          { text: 'The 5×5 chart is part of the cause. Each of its cells covers a wide range, so a $300K risk and a $4M risk land in the same cell and get the same colour. This is called <b>range compression</b>. Cox (2008) showed that typical risk matrices cannot reliably rank most pairs of risks.', status: 'wrong', flow: ['reg>assess'], warn: ['assess'], badges: { assess: ['same colour ≠ same risk', 'warn'] } },
          { text: 'The fix: sort by <b>expected loss</b> in dollars, show the top 10 with their owners and whether each is growing or shrinking, merge duplicates, and close risks whose cause is gone. Keep the coloured chart only as a picture for presentations.', status: 'fix', flow: ['assess>mitig', 'mitig>resid'], ok: ['assess'], labels: { assess: { label: 'Rank by $', sub: 'top 10 · trend' } } },
          { text: 'The monthly review now takes 30 minutes and looks only at the triggers that moved.', status: 'correct', flow: ['resid>mon', 'mon>reg'], ok: ['mon'], tone: 'ok', badges: { mon: ['top 10', 'ok'] } },
          { text: '<b>Use the coloured chart to show risks to others. Use expected loss in dollars to rank them.</b> Ranking by colour is the wrong choice once you have more than a handful of risks, because many very different risks share one colour.', status: 'choose', nodes: ['assess', 'reg'], ok: ['assess'], badges: { assess: ['rank by dollars', 'ok'] } }
        ]
      },
      {
        id: 'deadline', title: 'Deadline: the launch date against the risk limit', tone: 'warn',
        steps: [
          { text: 'The launch is in 3 weeks and load testing is not finished. The team estimates a <b>30%</b> chance that the service fails on launch day, which would cost $500K in revenue (<em>estimates</em>). Expected loss: 30% × $500K = $150K.', status: 'problem', nodes: ['assess'], warn: ['assess'], badges: { assess: ['$150K', 'warn'] } },
          { text: 'That is above the $100K appetite, so doing nothing is not allowed. There are three options: <b>avoid</b> (move the date), <b>mitigate</b> (limit the traffic with a feature flag and a waiting list), or <b>accept</b> with a senior signature.', status: 'tradeoff', flow: ['appetite>assess', ['assess>avoid', 'assess>mitig', 'assess>accept']] },
          { text: 'The team mitigates. A waiting list keeps traffic at the level that was tested, which cuts the chance of failure to about 5%. The remaining expected loss is 5% × $500K = $25K, inside the appetite.', status: 'fix', flow: ['assess>mitig', 'mitig>resid'], ok: ['mitig', 'resid'] },
          { text: 'The product owner signs for the remaining risk. The trigger is automatic: if the slowest 1% of requests (the 99th percentile, p99) take longer than 800 ms for 5 minutes, the waiting list closes by itself.', status: 'correct', flow: ['resid>mon'], ok: ['mon'], tone: 'ok', badges: { mon: ['auto trigger', 'ok'] } },
          { text: '<b>Under a deadline, mitigate when a cheap control brings the risk inside the limit</b>, as the waiting list did here. <b>Move the date</b> when no control can do that. <b>Accept</b> only with a signature from someone who has the authority, never silently because time ran out.', status: 'choose', nodes: ['mitig', 'avoid', 'accept'], ok: ['mitig'], badges: { mitig: ['cheap control first', 'ok'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'For each risk, work out the expected loss (likelihood × impact) and compare it with the risk appetite. Then ask: <b>can I remove the cause, reduce it cheaply, pass the cost to someone else, or live with it?</b> A real register uses all four responses, each for different risks.', status: 'choose', flow: ['reg>assess', 'appetite>assess'], badges: { assess: ['price it first', 'info'] } },
          { text: '<b>Avoid</b> when the impact could end the business, or when a different design removes the cause at little cost. You give up whatever the risky choice offered, and new risks appear in its place.', status: 'correct', flow: ['assess>avoid'], ok: ['avoid'], badges: { avoid: ['impact too large', 'ok'] }, tone: 'ok' },
          { text: '<b>Mitigate</b> when a protection costs less than the loss it removes. This is the most common response: staged rollouts, fallbacks, a second person who knows the system, your own interface in front of a supplier.', status: 'correct', flow: ['assess>mitig', 'mitig>port'], ok: ['mitig', 'port'], badges: { mitig: ['saves more than it costs', 'ok'] }, tone: 'ok' },
          { text: '<b>Transfer</b> when the event is rare, the loss is mostly money, and someone else can carry it more cheaply: insurance, or a contract clause. It does not make the event less likely, and your users still feel it.', status: 'tradeoff', flow: ['assess>transfer', 'transfer>resid'], badges: { transfer: ['money only', 'info'] } },
          { text: '<b>Accept</b> when the expected loss is inside the appetite and any protection would cost more than it saves. Acceptance must be recorded, signed by someone with authority, and given a trigger that reopens it.', status: 'correct', flow: ['assess>accept', 'accept>resid', 'resid>mon'], ok: ['accept'], badges: { accept: ['signed + trigger', 'ok'] } },
          { text: '<b>Never</b> accept by default because nobody decided. <b>Never</b> give a risk to a committee: one named owner. <b>Never</b> rank by colour alone. And <b>never</b> chase zero lock-in: protect the few suppliers that matter and price the exit for the rest.', status: 'wrong', nodes: ['accept', 'reg'], err: ['accept'], badges: { accept: ['not by default', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are handling one important risk: your system depends on an <b>outside supplier</b>, and each year there is a 20% chance of an incident. For a revenue-critical system the incident costs $2 million, so the expected loss is $400,000 a year (illustrative numbers). Pick one option in each row: how you respond, how much protection against lock-in you build, how often you review, and how much the system matters. Then read the meters and the verdict. A green bar is good and a red bar is bad. The verdict compares the loss that remains with the <b>risk appetite</b>, the limit the business agreed to. The meters are an illustrative model, not measurements.',
      meterHelp: {
        'Residual expected loss': 'The average yearly loss that remains after your choices: the residual risk. Lower is better, and it should be at or below the risk appetite shown next to it.',
        'Annual cost of response': 'What your protections cost each year, whether or not the incident happens. Lower is better.',
        'Delivery speed': 'How fast the team can still ship features with these protections in place, compared with having none. Higher is better.',
        'Complexity': 'How much extra machinery the team must build and understand. Lower is better, so a longer green bar means a simpler system.',
        'Exit cost (lock-in)': 'What it would cost to leave the supplier. Lower is better, so a longer green bar means it is cheaper to leave.',
        'Time to notice drift': 'How long before you find out that the risk has grown, for example after a new version or new usage. Shorter is better.'
      },
      controls: [
        { id: 'resp', label: 'How you respond to the risk', hint: 'The four standard responses to a risk. Each trades cost and speed against how much loss remains.', type: 'seg', value: 'mitigate', options: [
          { v: 'avoid', l: 'Avoid', hint: 'Drop the supplier and do the job yourself. The risk almost disappears, and so does lock-in. The most expensive and slowest option, and running it yourself brings new risks.' }, { v: 'mitigate', l: 'Mitigate', hint: 'Keep the supplier and add protections: tests, staged updates, a fallback. The incident becomes less likely and less damaging, at a moderate cost.' }, { v: 'transfer', l: 'Transfer', hint: 'Buy insurance, or rely on refunds under the supplier\'s service level agreement (SLA). Cheap and fast. It halves the money you lose; the incident is just as likely and users still feel it.' }, { v: 'accept', l: 'Accept', hint: 'Do nothing except record the decision and a trigger. Free and fast. The whole expected loss stays with you.' }] },
        { id: 'lock', label: 'Protection against lock-in', hint: 'How hard you make it for one supplier to trap you. More protection means a lower exit cost and more work.', type: 'seg', value: 'port', options: [
          { v: 'none', l: 'None', hint: 'The supplier\'s code library (its SDK) is called directly all over your code. No extra work now. Leaving would mean a rewrite: about $2M for a critical system.' }, { v: 'port', l: 'Abstraction layer', hint: 'Your own interface in front of the supplier (a port and adapter), plus a tested exit plan. A small yearly cost. Leaving falls to under a fifth of that.' }, { v: 'multi', l: 'Multi-provider', hint: 'Two suppliers live at the same time. An outage of one hurts far less, and leaving is nearly free. Expensive, slower to build on, and you can use only what both suppliers offer.' }] },
        { id: 'cad', label: 'How often you review the risk', hint: 'Risks change as versions, usage and contracts change. Reviews are how you notice.', type: 'seg', value: 'monthly', options: [
          { v: 'never', l: 'Set and forget', hint: 'Decide once and never look again. No effort. The risk grows unnoticed (40% more likely in this model), and customers tell you first.' }, { v: 'quarterly', l: 'Quarterly', hint: 'Look again every three months. Little effort. A change can go unnoticed for up to a quarter.' }, { v: 'monthly', l: 'Monthly + triggers', hint: 'A monthly review, plus automatic alerts on the signals you named as triggers. The most effort. You find out within days.' }] },
        { id: 'crit', label: 'How critical is the system?', hint: 'How much an incident costs. The right amount of protection depends on what there is to lose.', type: 'seg', value: 'high', options: [
          { v: 'low', l: 'Internal tool', hint: 'Used by staff only. An incident costs about $200K, and the risk appetite is $30K a year. Heavy protection is rarely worth it.' }, { v: 'high', l: 'Revenue-critical', hint: 'Customers pay through it. An incident costs about $2M, and the risk appetite is $100K a year. Protection usually pays for itself.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(1, x));
        const P = 0.2, I = s.crit === 'high' ? 2000 : 200;            // $K
        const respK = { avoid: { p: 0.15, i: 1, cost: 250, speed: 0.55, cx: 0.5 }, mitigate: { p: 0.35, i: 0.7, cost: 120, speed: 0.75, cx: 0.55 }, transfer: { p: 1, i: 0.5, cost: 60, speed: 0.95, cx: 0.25 }, accept: { p: 1, i: 1, cost: 0, speed: 1, cx: 0.1 } }[s.resp];
        const lockK = { none: { i: 1, cost: 0, speed: 1, cx: 0, exit: 2000 }, port: { i: 0.85, cost: 60, speed: 0.92, cx: 0.15, exit: 350 }, multi: { i: 0.45, cost: 400, speed: 0.7, cx: 0.4, exit: 80 } }[s.lock];
        const cadK = { never: { p: 1.4, cost: 0, d: 'months (found by customers)' }, quarterly: { p: 1.1, cost: 15, d: 'up to a quarter' }, monthly: { p: 1, cost: 40, d: 'days (triggers alert)' } }[s.cad];
        const avoidLock = s.resp === 'avoid';                       // no dependency, so lock-in spend is wasted
        const resid = P * respK.p * cadK.p * I * respK.i * (avoidLock ? 1 : lockK.i);
        const scale = s.crit === 'high' ? 1 : 0.25;
        const cost = (respK.cost + lockK.cost + cadK.cost) * scale;
        const speed = respK.speed * lockK.speed;
        const cx = Math.min(1, respK.cx + lockK.cx + (s.cad === 'monthly' ? 0.1 : 0));
        const exit = avoidLock ? 0 : lockK.exit * scale;
        const before = P * I;
        const appetite = s.crit === 'high' ? 100 : 30;
        const metrics = [
          { k: 'Residual expected loss', v: '$' + Math.round(resid) + 'K / yr', s: clamp(1 - resid / before), hint: 'from $' + Math.round(before) + 'K · appetite $' + appetite + 'K' },
          { k: 'Annual cost of response', v: '$' + Math.round(cost) + 'K', s: clamp(1 - cost / 600), hint: 'illustrative' },
          { k: 'Delivery speed', v: Math.round(speed * 100) + '% of baseline', s: clamp(speed) },
          { k: 'Complexity', v: cx < 0.25 ? 'low' : cx < 0.55 ? 'medium' : 'high', s: clamp(1 - cx) },
          { k: 'Exit cost (lock-in)', v: exit === 0 ? 'none (no vendor)' : '$' + Math.round(exit) + 'K', s: clamp(1 - exit / 2000) },
          { k: 'Time to notice drift', v: cadK.d, s: { never: 0.1, quarterly: 0.5, monthly: 0.9 }[s.cad] }
        ];
        const net = before - resid - cost;
        const notes = [];
        if (s.resp === 'transfer') notes.push('Insurance or SLA refunds move the <b>money</b>, not the outage: users still see it, and SLA refunds rarely cover the real loss. The likelihood is unchanged.');
        if (s.resp === 'accept') notes.push('Accepting is fine when it is <b>signed</b> by someone with the authority, recorded, and given a trigger. "Accepted by default", because nobody decided, is the mistake to avoid.');
        if (s.resp === 'avoid') notes.push('Avoiding removes the risk and the lock-in, but you now build or run the capability yourself. New risks (a key person, the cost of running it) appear in the register.');
        if (s.lock === 'multi' && s.resp !== 'avoid') notes.push('Two suppliers protect you when one fails. The price is two integrations, only the features that <b>both</b> offer (the lowest common denominator), and constant testing that the two still behave alike. Worth it only for a few truly critical paths.');
        if (s.lock === 'none' && s.resp !== 'avoid' && s.crit === 'high') notes.push('With the supplier\'s SDK spread through the code, leaving costs a rewrite. Your own interface (a port and adapter) and a tested data export usually remove most of that exit cost for a small price.');
        if (s.cad === 'never') notes.push('Without reviews, the likelihood creeps up unnoticed (new versions, new usage). The model makes it 40% more likely.');
        if (s.crit === 'low' && (s.lock === 'multi' || s.resp === 'avoid')) notes.push('For an internal tool this is <b>over-engineering</b>: the protection costs more than the risk.');
        const tip = (s.resp === 'accept' || s.resp === 'transfer') ? 'change the response to Mitigate or Avoid, which make the incident less likely'
          : s.cad !== 'monthly' ? 'review monthly with triggers, so the likelihood does not creep up unnoticed'
          : s.lock !== 'multi' && s.resp !== 'avoid' ? 'add more protection against lock-in to limit the damage, or get a signed acceptance from a senior leader'
          : 'get a signed acceptance from a senior leader';
        const lighter = s.lock === 'multi' ? 'change lock-in protection from Multi-provider to Abstraction layer'
          : s.resp === 'avoid' ? 'change the response from Avoid to Mitigate' + (s.crit === 'low' ? ' or Accept' : '')
          : 'choose a cheaper response, such as Accept with a regular review';
        let verdict;
        if (resid > appetite * 2) verdict = '❌ <b>Bad: the remaining risk, $' + Math.round(resid) + 'K a year, is far above the appetite ($' + appetite + 'K).</b> For this ' + (s.crit === 'high' ? 'revenue-critical system' : 'internal tool') + ' you carry much more risk than the business agreed to. <b>To fix it:</b> ' + tip + '.';
        else if (net < 0) verdict = '⚠ <b>Over-protected.</b> The protections cost more than the loss they remove (net $' + Math.round(net) + 'K a year). This is too heavy for ' + (s.crit === 'high' ? 'this system' : 'an internal tool') + '. <b>To fix it:</b> ' + lighter + '.';
        else if (resid > appetite) verdict = '⚠ <b>Above the appetite.</b> The remaining risk is $' + Math.round(resid) + 'K a year against a limit of $' + appetite + 'K. <b>To fix it:</b> ' + tip + '.';
        else if (s.cad === 'never') verdict = '👍 <b>Good today, but unwatched.</b> The remaining risk is within the appetite now. With no reviews you will not know when that stops being true. <b>To fix it:</b> set the review to Quarterly or Monthly + triggers.';
        else verdict = '✅ <b>Good: this is a risk you chose.</b> The remaining risk, $' + Math.round(resid) + 'K a year, is within the appetite, and the protections save $' + Math.round(net) + 'K a year more than they cost. Right for a ' + (s.crit === 'high' ? 'revenue-critical system' : 'internal tool') + '. Record the owner, the trigger and the exit plan.';
        const node = { avoid: 'avoid', mitigate: 'mitig', transfer: 'transfer', accept: 'accept' }[s.resp];
        const flow = ['reg>assess', 'assess>' + node].concat(s.resp === 'mitigate' && s.lock !== 'none' ? ['mitig>port'] : []).concat(s.resp === 'avoid' ? [] : [node + '>resid', 'resid>mon']).concat(s.cad === 'never' ? [] : ['mon>reg']);
        const tone = verdict[0] === '✅' ? 'ok' : verdict[0] === '❌' ? 'err' : 'warn';
        return {
          metrics, verdict, notes, flow,
          labels: {
            port: { label: s.lock === 'multi' ? 'Two providers' : s.lock === 'port' ? 'Port + exit plan' : 'SDK everywhere', sub: 'exit ≈ $' + Math.round(exit) + 'K' },
            mon: { label: 'Triggers + review', sub: { never: 'none', quarterly: 'quarterly', monthly: 'monthly · on event' }[s.cad] },
            resid: { label: 'Residual risk', sub: '$' + Math.round(resid) + 'K / yr' }
          },
          hot: [node], ok: tone === 'ok' ? ['resid'] : [], warn: tone === 'warn' ? ['resid'] : [], err: tone === 'err' ? ['resid'] : [].concat(s.cad === 'never' ? ['mon'] : []),
          badges: { [node]: ['chosen', 'info'], resid: [resid <= appetite ? '≤ appetite' : '> appetite', tone] }
        };
      }
    },

    widget: {
      title: '5×5 risk heat map with live mitigations',
      caption: 'You are looking at a <b>risk heat map</b>: a 5×5 grid with eight sample risks for a payments platform. A risk sits higher if it is more likely, and further right if it costs more when it happens. Green cells are low, amber are medium, red are high. Try this order. First read the list under the chart and notice risks 3 and 4: both sit in amber cells, yet one has nearly twice the expected loss of the other. That is the blind spot of ranking by colour. Then select a risk and press a response. <b>Mitigate</b> moves it down or left. <b>Transfer</b> lowers the cost you carry and leaves the likelihood unchanged. <b>Avoid</b> removes it from the chart. <b>Accept</b> leaves it where it is, on purpose. After each action the log says whether that response paid for itself or cost more than it saved. Watch the totals: the aim is a high net benefit with no risk left above the $100K appetite, not an empty chart.'
    },

    realWorld: {
      intro: 'The methods come from standards bodies, the SEI and decision researchers. The incidents show the three classic unmanaged risks: a trusted vendor, a tiny dependency and a ubiquitous library.',
      timeline: [
        { when: '2000', who: 'SEI (Kazman, Klein, Clements)', title: 'ATAM names architecture risks', text: 'The Architecture Tradeoff Analysis Method evaluates an architecture against quality-attribute scenarios and outputs <b>risks, non-risks, sensitivity points and trade-off points</b>. Risks are decisions that might cause problems for a quality attribute.', src: 3 },
        { when: 'Sep 2007', who: 'Gary Klein (HBR)', title: 'Performing a Project Premortem', text: 'Klein proposes the pre-mortem: tell the team the project has failed and ask each person to write down why. He cites research that <b>prospective hindsight</b> raised the ability to identify reasons for future outcomes by 30%, and notes it gives people permission to voice doubts.', src: 0 },
        { when: '2008', who: 'Louis Anthony (Tony) Cox Jr.', title: 'What\'s Wrong with Risk Matrices?', text: 'In <i>Risk Analysis</i> 28(2), Cox shows typical matrices can unambiguously compare only a small fraction (e.g. <b>under 10%</b>) of random hazard pairs, can rate quantitatively smaller risks higher, and compress very different risks into one cell. Use with caution and explain the judgments.', src: 2 },
        { when: 'Mar 2016', who: 'npm', title: 'left-pad unpublished', text: 'After a naming dispute, a maintainer unpublished his packages, including the 11-line <b>left-pad</b>. From 22 March builds across the ecosystem failed; npm restored the package and later changed its unpublish policy. A transitive dependency nobody listed was a single point of failure.', src: 4 },
        { when: '2016', who: 'Simon Brown', title: 'Risk storming', text: 'In <i>Software Architecture for Developers</i>, Brown describes <b>risk storming</b>: draw the architecture diagrams, have everyone place risk sticky notes on them independently, then converge and prioritise. Different perspectives find the non-obvious risks.', src: 5 },
        { when: 'Feb 2018', who: 'ISO', title: 'ISO 31000:2018', text: 'The revised standard defines risk as the <b>"effect of uncertainty on objectives"</b>, covering both threats and opportunities, and is a set of guidelines, not a certifiable requirement.', src: 1 },
        { when: 'Dec 2021', who: 'Apache Log4j · CISA', title: 'Log4Shell (CVE-2021-44228)', text: 'A remote code execution flaw in Log4j 2.0-beta9 to 2.14.1 via JNDI lookups. CISA issued Emergency Directive 22-02. Teams with a dependency inventory (SBOM) found affected systems in hours; others searched for weeks.', src: 6 },
        { when: 'Aug 2023', who: 'HashiCorp', title: 'Licence change as lock-in risk', text: 'Terraform and other products moved from MPL 2.0 to the Business Source License for future releases: a reminder that open source carries <b>contractual</b> lock-in risk too.', src: 9 },
        { when: 'Jul 2024', who: 'CrowdStrike', title: 'Channel File 291 outage', text: 'A faulty Falcon content update caused an out-of-bounds read in the Windows sensor and crashed hosts worldwide on 19 July; it was reverted 78 minutes later, but crashed machines needed manual recovery. The preliminary review committed to <b>staggered deployment</b> and customer control over content updates.', src: 7 },
        { when: 'Aug 2024', who: 'CrowdStrike', title: 'Root cause analysis', text: 'The RCA explains a mismatch between 21 input fields defined and 20 supplied, missed by validation. Fixes included bounds checking and input-field count validation. For buyers, the lesson is to treat kernel-level vendors as top-tier risks.', src: 8 }
      ],
      lessons: [
        'Most damaging risks were <b>known in principle</b> but never written down with an owner: vendor updates, transitive dependencies, ubiquitous libraries.',
        'Matrices are for <b>communication</b>; rank with numbers (expected loss plus worst case) and keep the reasoning.',
        'Pre-mortems and risk storming work because they make it <b>safe to say</b> what could go wrong, before commitment.',
        'Lock-in is not only APIs: <b>data, contracts, licences and skills</b> lock you in too. Price the exit and test it.'
      ],
      sources: [
        { title: 'Performing a Project Premortem', url: 'https://hbr.org/2007/09/performing-a-project-premortem', pub: 'Gary Klein, Harvard Business Review, Sep 2007' },
        { title: 'The new ISO 31000 keeps risk management simple', url: 'https://www.iso.org/news/ref2263.html', pub: 'ISO, Feb 2018' },
        { title: 'What\'s Wrong with Risk Matrices?', url: 'https://econpapers.repec.org/RePEc:wly:riskan:v:28:y:2008:i:2:p:497-512', pub: 'L. A. Cox, Risk Analysis 28(2), 2008' },
        { title: 'Architecture tradeoff analysis method', url: 'https://en.wikipedia.org/wiki/Architecture_tradeoff_analysis_method', pub: 'Overview of SEI ATAM (CMU/SEI-2000-TR-004)' },
        { title: 'kik, left-pad, and npm', url: 'https://blog.npmjs.org/post/141577284765/kik-left-pad-and-npm.html', pub: 'npm blog, Mar 2016' },
        { title: 'Risk storming', url: 'https://icepanel.io/blog/risk-storming', pub: 'IcePanel (on Simon Brown\'s technique)' },
        { title: 'Apache Log4j Vulnerability Guidance', url: 'https://cisa.gov/uscert/apache-log4j-vulnerability-guidance', pub: 'CISA, Dec 2021' },
        { title: 'Falcon Content Update: Preliminary Post Incident Report', url: 'https://www.crowdstrike.com/en-us/blog/falcon-content-update-preliminary-post-incident-report/', pub: 'CrowdStrike, Jul 2024' },
        { title: 'Executive Summary: Root Cause Analysis, Channel File 291', url: 'https://crowdstrike.com/wp-content/uploads/2024/08/Executive-Summary_Root-Cause-Analysis_Channel-File-291.pdf', pub: 'CrowdStrike, Aug 2024' },
        { title: 'HashiCorp adopts the Business Source License', url: 'https://www.hashicorp.com/blog/hashicorp-adopts-business-source-license', pub: 'HashiCorp, Aug 2023' }
      ]
    },

    tradeoffs: {
      headers: ['Response', 'What it does', 'You pay', 'Use when…'],
      rows: [
        ['<b>Avoid</b>', 'Removes the cause: drop the dependency or the feature, or change the design.', 'You lose a capability or speed. The alternative brings its own risks.', 'Impact is unacceptable and an alternative exists'],
        ['<b>Mitigate / reduce</b>', 'Lowers the likelihood (tests, staged rollout) or the impact (redundancy, fallback, a smaller blast radius: fewer users hit when it goes wrong).', 'Engineering time, running cost, complexity', 'The expected loss it avoids is bigger than its cost (the usual case)'],
        ['<b>Transfer</b>', 'Moves the financial impact to an insurer or supplier (cyber insurance, service level agreement (SLA) credits, indemnity).', 'Premiums. You still own the damage to reputation and to users.', 'Rare, costly events where you can put a number on the loss'],
        ['<b>Accept</b>', 'Carries the risk on purpose, with a trigger and a budget for the bad day.', 'The expected loss that remains', 'Low expected loss, or mitigation costs more than it saves'],
        ['<b>Exploit</b> (opportunity)', 'Makes a good uncertain event more likely, e.g. a vendor price drop or a new open standard.', 'Flexibility you must keep in the design', 'There is an upside to catch; the risk standard ISO 31000 counts upside uncertainty as risk too']
      ]
    },
    failures: [
      { f: 'Register theatre', detect: 'The last review was months ago. No risk was closed or re-scored after incidents.', fix: 'Review the top 10 in the monthly operations meeting. Every incident postmortem must update the register. Delete stale rows.' },
      { f: 'Heat-map ranking errors', detect: 'Risks worth very different amounts of money share one colour. People argue about where cell boundaries are.', fix: 'Store numbers. Rank by expected loss and by worst case. Keep the matrix only as a summary picture.' },
      { f: 'Accepted by default', detect: 'Risks have no response or no owner. After an incident people say "we knew about that".', fix: 'Accepting a risk needs a named approver, a written reason and a trigger, ideally in an architecture decision record (ADR).' },
      { f: 'Vendor blast radius', detect: 'A third party\'s updates reach 100% of machines at once. The vendor has kernel or admin access.', fix: 'Write staged rollout and update controls into the contract. Update a small canary group first. Document how to recover by hand.' },
      { f: 'Invisible transitive dependency', detect: 'Nobody can quickly answer "where do we use X?". There is no software bill of materials (SBOM): the list of every component inside a build.', fix: 'Produce an SBOM for every build. Pin versions. Pull packages through an internal mirror registry. Scan dependencies in continuous integration (CI).' },
      { f: 'Bus factor of one', detect: 'Only one person merges changes to a system or gets paged for it. Work stalls when they are away.', fix: 'Pair programming, an on-call rotation, runbooks, and a second owner named in the register.' },
      { f: 'Lock-in discovered at renewal', detect: 'Nobody has ever tested an export. Types from the vendor\'s software development kit (SDK) appear all through the business code.', fix: 'Put a port and an adapter in front of the vendor. Use open formats. Add an exit clause to the contract. Run an export drill every year. Record the exit cost in the register.' }
    ],

    interview: [
      { q: 'What goes in a risk register, and what makes one useful rather than theatre?', a: '<p>Per risk: ID, description as <b>cause → event → effect</b>, category, likelihood, impact, <b>owner</b>, response, mitigation actions, <b>trigger</b>, residual rating, status and review date.</p><p>Useful means: numbers not just colours, one named owner, triggers tied to real signals, a short top-10 reviewed monthly, and updates after every incident. If nothing in it changed in three months, it is theatre.</p>', lvl: 'core' },
      { q: 'Explain the four risk responses with a software example of each.', a: '<ul><li><b>Avoid</b>: do not store card numbers at all; use a tokenising payment provider.</li><li><b>Mitigate</b>: staged rollout and automatic rollback to cut the likelihood and blast radius of a bad deploy.</li><li><b>Transfer</b>: cyber insurance or contractual indemnity for a breach.</li><li><b>Accept</b>: a single-region internal tool, signed off, with a trigger to revisit.</li></ul><p>For opportunities, the mirror responses are exploit, enhance, share and accept.</p>', fu: 'Does transferring a risk to a cloud provider via a service level agreement (SLA) remove it? (No: credits are small and users still see the outage.)', lvl: 'core' },
      { q: 'What is wrong with a 5×5 likelihood × impact matrix?', a: '<p>Cox (2008) showed matrices have <b>poor resolution</b> (they rank few random pairs unambiguously), <b>range compression</b> (very different risks share a cell), can rank a smaller risk higher, and depend on subjective category boundaries. Multiplying ordinal scores (3 × 4 = 12) is not real arithmetic.</p><p>Use it to communicate, but rank by <b>expected loss</b> (likelihood × cost) with ranges, and look separately at catastrophic tails.</p>', lvl: 'deep' },
      { q: 'How would you run a pre-mortem?', a: '<ol><li>Brief the plan.</li><li>Say: "It is a year from now. The project has failed badly."</li><li>Everyone writes reasons alone for a few minutes (prevents anchoring on the boss).</li><li>Go round the room, one reason each, until exhausted.</li><li>Cluster, then turn the top themes into register entries with owners and triggers.</li></ol><p>Klein (Harvard Business Review (HBR), 2007) argues prospective hindsight surfaces more causes and makes dissent safe.</p>', lvl: 'core' },
      { q: 'What is risk storming, and how does it differ from ATAM?', a: '<p><b>Risk storming</b> (Simon Brown) is a light, visual workshop: put up C4 diagrams, everyone places risk notes on them independently, then converge and prioritise. It takes an hour or two.</p><p>The <b>Architecture Tradeoff Analysis Method (ATAM)</b> (Software Engineering Institute (SEI), 2000) is a structured evaluation driven by prioritised quality-attribute scenarios, producing <b>risks, non-risks, sensitivity points and trade-off points</b>. It takes days and stakeholders. Use storming often, ATAM for big, costly decisions.</p>', lvl: 'deep' },
      { q: 'What kinds of vendor lock-in are there, and how do you mitigate each?', a: '<ul><li><b>Data</b>: proprietary formats, no bulk export → open formats, export drills.</li><li><b>Application programming interface (API)</b>: calls to the vendor\'s software development kit (SDK) throughout the code → <b>port and adapter</b>, open standards (SQL, OpenID Connect (OIDC) for login, OpenTelemetry, APIs compatible with Amazon Simple Storage Service (S3)).</li><li><b>Contractual</b>: multi-year commits, no exit assistance → exit clauses, price caps, notice periods.</li><li><b>Skills</b>: team only knows one vendor\'s tooling → general skills, documented runbooks.</li></ul><p>Aim for a <b>known, affordable exit cost</b>, not zero lock-in.</p>', lvl: 'core' },
      { q: 'Should we go multi-cloud to avoid lock-in?', a: '<p>Usually not for everything. Multi-cloud active-active costs two integrations, the <b>lowest common denominator</b> of features, more complex operations and skills split two ways. It protects against provider failure or a hostile renewal.</p><p>Do it for a few truly critical paths or where regulation demands it. Elsewhere use portable building blocks (containers, Postgres, Terraform/OpenTofu), a port in the code, and a tested exit plan.</p>', lvl: 'core' },
      { q: 'What lessons does the CrowdStrike outage of July 2024 hold for an architect?', a: '<p>A trusted security vendor\'s content update crashed Windows hosts globally. Lessons: list <b>vendors with privileged access</b> as top-tier risks; require <b>staged rollout</b> and update controls in contracts; have a canary group; plan manual recovery (where are BitLocker keys?); and check whether your redundancy shares the same agent, since all replicas crashed together.</p>', lvl: 'deep' },
      { q: 'How do you decide whether a mitigation is worth it?', a: '<p>Compare <b>loss avoided</b> (expected loss before − after) with its cost per year: return on investment (ROI) = (avoided − cost) ÷ cost. Then check two things the mean hides: the <b>worst case</b> against risk appetite, and side effects on delivery speed and complexity.</p><p>Example: a 20% yearly chance of a $2M loss is an expected loss of $400K/yr; a $120K control that is 70% effective avoids $280K, ROI ≈ 133%.</p>', lvl: 'core' },
      { q: 'Tell me about a time you raised a risk others did not want to hear. (Use the Situation, Task, Action, Result (STAR) format.)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a launch depended on one engineer who understood the billing reconciliation, and on a vendor with no data export. <b>Task</b>: as architect I had to raise it without stopping the launch.</p><p><b>Action</b>: I ran a 30-minute pre-mortem with the team; both risks came up independently. I put them in the register with dollar estimates and proposed two cheap mitigations: pairing for six weeks and an export clause before signing.</p><p><b>Result</b>: the product owner accepted both; the launch slipped by zero days, and when the engineer left four months later, two others could run reconciliation.</p>', lvl: 'core' },
      { q: 'Tell me about a risk you accepted on purpose. (Use the Situation, Task, Action, Result (STAR) format.)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: an internal reporting service ran in one region. <b>Task</b>: decide whether to make it multi-region.</p><p><b>Action</b>: I estimated a 5% yearly chance of a day-long regional outage costing about $20K in delayed reports, against ~$150K/yr for multi-region. I wrote an architecture decision record (ADR) accepting the risk, signed by the head of finance, with a trigger: "revisit if reports become customer-facing".</p><p><b>Result</b>: we saved the spend; a year later the trigger fired when reports went to customers, and we made it multi-region with the ADR as the starting point.</p>', lvl: 'core' },
      { q: 'How do you present risks to executives?', a: '<p>Short and decision-focused: the <b>top 5</b> by expected loss, each with owner, trend and the decision needed. Translate into business terms (revenue, customers, regulatory exposure). Compare residual risk with the agreed <b>appetite</b>, and ask clearly: fund this mitigation, or sign this acceptance. Keep the full register in an appendix.</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'Postgres: risk register with expected loss and a priority query', lang: 'sql',
        code: `CREATE TYPE risk_response AS ENUM ('avoid','mitigate','transfer','accept','exploit');

CREATE TABLE risk (
  risk_id        text PRIMARY KEY,                 -- e.g. 'R-014'
  title          text NOT NULL,                    -- cause -> event -> effect
  category       text NOT NULL CHECK (category IN
                   ('technical','operational','security','vendor','key_person','compliance','delivery')),
  likelihood_pct numeric(5,2) NOT NULL CHECK (likelihood_pct BETWEEN 0 AND 100),
  impact_usd     numeric(14,2) NOT NULL CHECK (impact_usd >= 0),
  mitigation_eff numeric(5,2) NOT NULL DEFAULT 0 CHECK (mitigation_eff BETWEEN 0 AND 100),
  owner          text NOT NULL,
  response       risk_response,
  trigger        text,
  status         text NOT NULL DEFAULT 'open',
  review_due     date NOT NULL,
  expected_loss  numeric GENERATED ALWAYS AS (likelihood_pct / 100 * impact_usd) STORED,
  residual_loss  numeric GENERATED ALWAYS AS
                   (likelihood_pct / 100 * impact_usd * (1 - mitigation_eff / 100)) STORED
);
CREATE INDEX risk_open_idx ON risk (residual_loss DESC) WHERE status <> 'closed';

-- Top risks: above appetite, missing a decision, or overdue for review
SELECT risk_id, title, owner, category,
       round(expected_loss) AS el_usd, round(residual_loss) AS residual_usd,
       width_bucket(likelihood_pct, ARRAY[5,20,50,80])          -- 0..4
         + 1 AS l_score,
       width_bucket(impact_usd, ARRAY[50e3,250e3,1e6,5e6]) + 1 AS i_score,
       (residual_loss > 100000) AS above_appetite,
       (response IS NULL OR trigger IS NULL) AS undecided,
       (review_due < current_date) AS overdue
FROM risk
WHERE status <> 'closed'
ORDER BY above_appetite DESC, residual_loss DESC, undecided DESC
LIMIT 10;`,
        note: 'Generated columns keep expected and residual loss consistent with the inputs. <code>width_bucket</code> with an array gives the 5×5 score for the picture, but the ordering uses dollars.'
      },
      {
        title: 'Python: Monte Carlo of annual risk exposure', lang: 'python',
        code: `# Simulate a year of a risk portfolio: frequency (Poisson) x severity (lognormal).
# Python 3.11+, standard library only.
import math, random, statistics
from dataclasses import dataclass

@dataclass
class Risk:
    name: str
    rate: float      # expected events per year (≈ likelihood for rare events)
    median: float    # median loss per event, $
    p90: float       # 90th percentile loss per event, $

    def sample_loss(self, rng: random.Random) -> float:
        sigma = math.log(self.p90 / self.median) / 1.2816   # z(0.9)
        n, t = 0, rng.expovariate(self.rate)                # Poisson via arrivals
        while t < 1.0:
            n += 1
            t += rng.expovariate(self.rate)
        return sum(rng.lognormvariate(math.log(self.median), sigma) for _ in range(n))

def simulate(risks: list[Risk], years=20_000, seed=7) -> list[float]:
    rng = random.Random(seed)
    return [sum(r.sample_loss(rng) for r in risks) for _ in range(years)]

portfolio = [
    Risk("vendor bad update", 0.20, 800_000, 3_000_000),
    Risk("critical OSS CVE",  0.50, 150_000,   600_000),
    Risk("key person leaves", 0.30, 120_000,   400_000),
    Risk("region outage",     0.10, 400_000, 2_000_000),
]
losses = sorted(simulate(portfolio))
q = lambda p: losses[int(p * (len(losses) - 1))]
print(f"mean annual loss : \${statistics.fmean(losses):,.0f}")
print(f"P90 / P99 year   : \${q(0.90):,.0f} / \${q(0.99):,.0f}")
print(f"P(loss > $1M)    : {sum(l > 1e6 for l in losses) / len(losses):.1%}")`,
        note: 'The mean matches the sum of expected losses; the <b>P99 year</b> is what to compare with risk appetite. Re-run with a mitigation (lower <code>rate</code> or <code>p90</code>) to see how much tail it removes, not just the mean.'
      },
      {
        title: 'Java 21 / Spring Boot 3: a port that caps vendor lock-in', lang: 'java',
        code: `// Domain code depends on this port only. No vendor types leak past the adapter.
public interface PaymentGateway {
  ChargeResult charge(ChargeRequest req);
  Stream<StoredToken> exportTokens();          // the exit plan, as an API
}
public record ChargeRequest(String customerRef, long amountMinor, String currency, String idemKey) {}
public record ChargeResult(String providerRef, boolean approved, String declineCode) {}
public record StoredToken(String customerRef, String networkToken) {}

@Component
@ConditionalOnProperty(name = "payments.provider", havingValue = "acmepay")
class AcmePayGateway implements PaymentGateway {
  private final AcmePayClient client;          // vendor SDK lives only here
  AcmePayGateway(AcmePayClient client) { this.client = client; }

  public ChargeResult charge(ChargeRequest r) {
    var resp = client.charges().create(r.customerRef(), r.amountMinor(), r.currency(), r.idemKey());
    return new ChargeResult(resp.id(), resp.status() == AcmeStatus.SUCCEEDED, resp.declineCode());
  }
  public Stream<StoredToken> exportTokens() {
    return client.vault().bulkExport().stream()
        .map(t -> new StoredToken(t.customer(), t.networkToken()));
  }
}

// A contract test runs against every adapter, so a second provider is a drop-in.
abstract class PaymentGatewayContractTest {
  protected abstract PaymentGateway gateway();
  @Test void declinedCardIsNotApproved() {
    var res = gateway().charge(new ChargeRequest("c-1", 1000, "EUR", UUID.randomUUID().toString()));
    assertThat(res.approved()).isFalse();      // sandbox card that always declines
  }
}`,
        note: '<code>AcmePayClient</code> stands for any vendor SDK. The port turns API lock-in into one class; <code>exportTokens</code> forces the data-portability question during vendor selection, not at exit time.'
      }
    ],

    related: ['build-vs-buy', 'threat-modeling', 'quality-attributes', 'disaster-recovery', 'stakeholder-communication', 'architecture-governance']
  });
})();
