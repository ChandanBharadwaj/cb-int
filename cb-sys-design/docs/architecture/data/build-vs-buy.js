(function () {
  /* Shared 5-year cost model (monthly steps). Used by the calculator outputs. All $ amounts.
     Estimates: INFRA (infrastructure) ≈ $1 per user per month when you run it yourself, SaaS integration ≈ 4 engineer-months,
     SaaS admin ≈ 0.25 of a full-time person, open-source setup ≈ 30% of the custom build effort, open-source run ≈ 80% of the custom run team. */
  function tco(v) {
    const cost = v.cost * 1000, g = v.growth / 100, INFRA = 1;
    const out = { build: [], saas: [], oss: [], users: [] };
    let b = 0, s = 0, o = 0;
    const ossSetup = Math.max(1, Math.round(v.months * 0.3));
    for (let m = 1; m <= 60; m++) {
      const u = v.users * Math.pow(1 + g, (m - 1) / 12);
      b += m <= v.months ? v.team * cost / 12 : v.runFte * cost / 12 + u * INFRA;
      s += v.price * u + 0.25 * cost / 12 + (m === 1 ? cost * 4 / 12 : 0);
      o += m <= ossSetup ? v.team * cost * v.months * 0.3 / 12 / ossSetup : Math.max(0.5, v.runFte * 0.8) * cost / 12 + u * INFRA;
      out.build.push(b); out.saas.push(s); out.oss.push(o); out.users.push(u);
    }
    return out;
  }
  const $ = (n) => '$' + SD.fmt.num(n);
  const yearCost = (arr, y) => arr[y * 12 - 1] - (y > 1 ? arr[(y - 1) * 12 - 1] : 0);

  SD.register({
    slug: 'build-vs-buy',
    domain: 3,
    title: 'Build vs Buy vs Rent',
    examples: 'Wardley maps, TCO, decision matrix',
    tagline: 'Spend your engineers on what makes customers choose you. For everything else, <b>buy, rent or adopt</b>, and keep a door open to leave.',
    tldr: {
      problem: 'Every product needs many <b>capabilities</b>: things the system must be able to do, such as login, feature flags, search, billing or pricing. Each one can be built by your own engineers, bought as a licensed product, rented as an online service, or taken from an open-source project. Teams usually decide by taste, and then pay for that choice for years.',
      idea: 'Sort capabilities into <b>core</b> (the reason customers choose you) and <b>context</b> (necessary, but the same for every company). Place each one on a <b>Wardley map</b>, a chart that shows how mature a kind of technology is, from brand new to a standard utility. Build what is core and new. Rent what is a utility. Then check the choice two ways: a <b>total cost of ownership (TCO)</b> over five years, which adds up every cost and not only the price, and a <b>weighted decision matrix</b>, a table that scores each option against the things you care about. Finally write an <b>architecture decision record (ADR)</b>, a short note of the decision, that includes an <b>exit plan</b>: how you would leave.',
      insight: 'The licence or subscription is rarely the biggest number. The <b>run cost</b> (being on call, upgrades, security patches) and the <b>opportunity cost</b> (what your engineers did not build meanwhile) usually decide it. The <b>exit cost</b>, the cost of leaving, decides how bad a wrong choice is.',
      numbers: [
        { v: '4 stages', l: 'of maturity on a Wardley map: genesis (brand new) → custom-built → product → commodity (a utility)' },
        { v: '3 in 4 yrs', l: 'major open-source software (OSS) projects changed their licence: Elastic 2021, HashiCorp 2023, Redis 2024' },
        { v: '3–5 yrs', l: 'the usual period over which to add up the total cost of ownership (rule of thumb)' }
      ]
    },

    intro: {
      what: 'A product is made of many <b>capabilities</b>: things the system must be able to do. Login is a capability. So are search, billing, sending email, and switching a feature on for some users (feature flags). For each capability somebody must write the software and somebody must keep it running.<br><br>"Build vs buy" is the decision about <b>who does that</b>. There are four options:<br>• <b>Build</b>: your own engineers write it and run it.<br>• <b>Buy</b>: you pay a licence for a finished product and run it on your own machines.<br>• <b>Rent</b>: you pay a subscription and the supplier runs it for you. This is <b>software as a service (SaaS)</b>, or a managed cloud service.<br>• <b>Adopt open source</b>: you take free open-source software (OSS) and run it yourself, or pay someone to support it.<br><br>Two ideas help you choose. The first is <b>core vs context</b>. A capability is <b>core</b> if doing it better makes customers choose you. Everything else is <b>context</b>: you must do it well, but nobody picks you for it. A marketplace wins customers with better prices, not with a better login page.<br><br>The second idea is the <b>Wardley map</b>, named after Simon Wardley. It places each capability by how mature that kind of technology is, in four stages: <b>genesis</b> (brand new, nobody sells it), <b>custom-built</b> (a few companies make their own), <b>product</b> (several suppliers sell it) and <b>commodity</b> (a standard utility, like electricity). New things must be built, because there is nothing to buy. Utilities should be rented, because a supplier does them better and cheaper.<br><br>The main idea: <b>spend your own engineers only on what is core and new, and buy, rent or adopt the rest.</b> Check the choice with a <b>total cost of ownership (TCO)</b>: every cost over about five years, including the people who run it and the cost of leaving. And decide <b>per capability</b>, not once for the whole company.<br><br>Why it matters: engineers are the scarcest thing a company has. Every month spent building and running a login system is a month not spent on the product. A wrong choice is also slow to undo, so you plan the way out (the <b>exit plan</b>) on the day you choose.',
      analogy: {
        icon: '🍽️',
        title: 'A restaurant decides what to cook from scratch',
        text: 'A good restaurant makes its <b>signature dishes</b> in-house, because that is why people come. It buys bread from a bakery, rents the dishwasher on a service contract, and uses the city\'s water supply. Nobody chooses a restaurant because it generates its own electricity. The analogy breaks in one place: switching bakeries is easy, while switching software suppliers can take months.'
      },
      problem: 'A team of eight spends a year building its own feature-flag service, login system and job scheduler. Each one works. But each one now needs upgrades, security patches and somebody on call at night. The product plan slips, because half the team now <b>runs utilities</b>.<br><br>Follow the money for one of the three. Building it takes 4 engineers for 6 months. An engineer costs the company $180,000 a year, so the build costs <b>$360,000</b>. That is the number everyone saw. After launch it needs 1.5 people to run it, which is <b>$270,000 every year</b>. Over five years, for 1,000 users, the total is about <b>$1.6 million</b>, and roughly $1.2 million of that is the run team, not the build.<br><br>Renting the same thing at $10 per user per month, for 1,000 users with no growth, costs about <b>$0.9 million</b> over the same five years: about half. (The <b>Model it</b> section starts from these numbers; set its <b>User growth per year</b> to 0% to match this example. It also shows the opposite case: with many users, the rented service becomes the expensive one.)<br><br>So "it is just a few weeks of work" looked at the smallest part of the cost. The question this page answers is: <b>which capabilities deserve our scarce engineers, and what does each option really cost over five years?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Build everything ourselves',
          text: 'Engineers can build anything, and building feels cheaper than a subscription: <b>"it\'s just a few weeks of work"</b>. So the team builds feature flags, login and billing in-house, next to the product. <b>This works until the first version is finished</b>, because then each of those systems has to be kept running for as long as the company uses it.',
          scene: {
            nodes: [
              { id: 'need', label: 'New needs', sub: 'flags, login, bill', kind: 'client', at: [210, 0] },
              { id: 'team', label: 'Our engineers', sub: 'build it all', kind: 'team', at: [210, 110] },
              { id: 'a', label: 'Flags (ours)', sub: 'custom', kind: 'service', at: [70, 220] },
              { id: 'b', label: 'Login (ours)', sub: 'custom', kind: 'service', at: [210, 220] },
              { id: 'c', label: 'Billing (ours)', sub: 'custom', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'need', to: 'team' }, { from: 'team', to: 'a' }, { from: 'team', to: 'b' }, { from: 'team', to: 'c' }],
            flow: ['need>team', ['team>a', 'team>b', 'team>c']]
          }
        },
        {
          stage: 'breaks',
          title: 'The build was the cheap part',
          text: 'A year later each system needs upgrades, security patches and someone on call. One has a publicly listed security flaw to fix, known as a CVE (Common Vulnerabilities and Exposures) entry. The engineers who wrote these systems are the only ones who understand them. The <b>product</b>, the thing customers pay for, gets whatever time is left over. <b>This is the problem: building was the cheap part. Running it never ends, and it uses up the engineers the product needs.</b>',
          scene: {
            nodes: [
              { id: 'need', label: 'Product work', sub: 'roadmap slips', kind: 'client', at: [210, 0] },
              { id: 'team', label: 'Our engineers', sub: '50% running utils', kind: 'team', at: [210, 110] },
              { id: 'a', label: 'Flags (ours)', sub: 'upgrade due', kind: 'service', at: [70, 220] },
              { id: 'b', label: 'Login (ours)', sub: 'CVE to patch', kind: 'service', at: [210, 220] },
              { id: 'c', label: 'Billing (ours)', sub: 'on-call page', kind: 'service', at: [350, 220] }
            ],
            edges: [{ from: 'need', to: 'team' }, { from: 'team', to: 'a' }, { from: 'team', to: 'b' }, { from: 'team', to: 'c' }],
            flow: [['a>team', 'b>team', 'c>team'], 'team>need'],
            err: ['b', 'need'], warn: ['a', 'c', 'team'],
            badges: { team: ['overloaded', 'err'], need: ['late ⏳', 'warn'] }
          }
        },
        {
          stage: 'fix',
          title: 'Build the core, rent the context',
          text: 'Ask one question per capability: <b>"does this make customers choose us?"</b> Only the pricing engine passes, so the team builds it. Login is rented as a service, feature flags come from a SaaS supplier behind a small interface of our own, and billing uses a bought product. Each choice has an <b>exit plan</b>. <b>This is the fix because the team\'s own hours now go to the one thing competitors cannot rent.</b> Choose to build something generic only when nothing suitable exists yet, or when your scale makes renting far more expensive than a run team.',
          scene: {
            nodes: [
              { id: 'need', label: 'Capability', sub: 'differentiates?', kind: 'policy', at: [210, 0] },
              { id: 'team', label: 'Our engineers', sub: 'core only', kind: 'team', at: [70, 110] },
              { id: 'p', label: 'Pricing engine', sub: 'build · core', kind: 'service', at: [70, 220] },
              { id: 'a', label: 'Flags', sub: 'rent · SaaS', kind: 'external', at: [210, 220] },
              { id: 'b', label: 'Login', sub: 'rent · managed', kind: 'external', at: [350, 220] },
              { id: 'c', label: 'Billing', sub: 'buy · product', kind: 'external', at: [350, 110] }
            ],
            edges: [{ from: 'need', to: 'team' }, { from: 'team', to: 'p' }, { from: 'need', to: 'a' }, { from: 'need', to: 'b' }, { from: 'need', to: 'c' }],
            flow: ['need>team', 'team>p', ['need>a', 'need>b', 'need>c']],
            ok: ['p', 'team'],
            badges: { p: ['why customers stay', 'ok'] }
          }
        }
      ],
      usedBy: ['Netflix (runs on Amazon Web Services (AWS), builds its own streaming and recommendation stack)', 'Airbnb (moved observability from a vendor to in-house)', '37signals (left the public cloud for owned hardware)', 'Thoughtworks clients (bounded-buy vendor selection)', 'Every startup choosing Stripe, Auth0 or Okta over building'],
      whenToUse: [
        'A new capability is needed and there is a credible product, service or open-source project for it',
        'An existing in-house system costs more to run than it is worth (or a vendor bill is growing faster than revenue)',
        'A contract renewal, licence change or end-of-life forces a decision anyway'
      ],
      whenNot: [
        'Nothing comparable exists yet (Wardley <i>genesis</i>): you have to build, so spend the effort on learning fast',
        'The decision is cheap to reverse and small: pick the obvious default and move on rather than run a big evaluation',
        'The real question is cloud cost or vendor risk alone: see <a href="finops.html">FinOps</a> and <a href="risk-management.html">Risk Management</a>'
      ],
      glossary: [
        { term: 'Capability', def: 'One thing the system must be able to do, such as login, search, billing or feature flags.' },
        { term: 'Build / buy / rent / adopt', def: 'The four options. Build: write and run it yourself. Buy: license a product and run it yourself. Rent: pay a supplier to run it for you. Adopt: use open-source software and run it yourself.' },
        { term: 'SaaS', def: 'Software as a service: software the supplier runs for you, paid by subscription, usually per user or per unit of use.' },
        { term: 'OSS', def: 'Open-source software: software whose source code is published under a licence that lets anyone use, change and share it.' },
        { term: 'Core vs context', def: 'Geoffrey Moore\'s split: core is what differentiates you to customers; context is everything else you must still do well.' },
        { term: 'Wardley map', def: 'A map of the components behind a user need, placed by visibility to the user (up and down) and by maturity (left to right: genesis, custom-built, product, commodity).' },
        { term: 'Commodity', def: 'A capability so standard that suppliers sell it as a utility, like electricity: email delivery, file storage, domain name lookup.' },
        { term: 'TCO', def: 'Total cost of ownership: every cost over a fixed period, including people, running it, integration and exit, not just the price.' },
        { term: 'Run cost', def: 'What it costs to keep a system working after it is built: being on call, upgrades, security patches and hosting.' },
        { term: 'FTE', def: 'Full-time equivalent: one person working full time. "1.5 FTE" means the work of one and a half people.' },
        { term: 'Opportunity cost', def: 'The value of the work your engineers could have done instead of building and running this.' },
        { term: 'Weighted decision matrix', def: 'A table that scores each option against a list of criteria. Each criterion has a weight that says how much it matters, and the weighted scores are added up.' },
        { term: 'ADR', def: 'Architecture decision record: a short note of one decision, the options considered, and what follows from it.' },
        { term: 'Vendor lock-in', def: 'When leaving a supplier is so costly (data, APIs, skills, contracts) that you effectively cannot.' },
        { term: 'Exit cost / exit plan', def: 'The cost of moving away: data export, re-integration, retraining and running two systems in parallel. The exit plan is the written description of how you would do it.' },
        { term: 'Port and adapter', def: 'Your own small interface (the port) that the rest of your code calls, with one piece of code behind it (the adapter) that talks to the supplier. Changing supplier means writing a new adapter, not rewriting your product.' },
        { term: 'SDK', def: 'Software development kit: the code library a supplier gives you to call its service.' },
        { term: 'Source-available licence', def: 'A licence that publishes the code but restricts some uses, so it is not open source by the definition of the Open Source Initiative (OSI). Examples: the Business Source License (BSL), the Server Side Public License (SSPL) and the Redis Source Available License (RSAL).' },
        { term: 'CVE', def: 'Common Vulnerabilities and Exposures: the public list of known security flaws. "A CVE" means one listed flaw that you must patch.' },
        { term: 'Bus factor', def: 'How many key people could leave before a project (yours or an open-source one) stalls.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Build what differentiates</b>: only capabilities that make customers choose you get custom engineering',
        '<b>Decide per capability</b>, not per company or per platform',
        '<b>Match the option to maturity</b> (the Wardley stage): genesis → build, custom-built → build or partner, product → buy or adopt open source, commodity → rent',
        '<b>Compare the full total cost of ownership (TCO)</b> over the same number of years, including run, integration, opportunity and exit costs',
        '<b>Isolate every supplier</b> behind your own interface (a port and adapter), and let each bought product do one job only (a bounded buy)',
        '<b>Write it down</b>: an ADR with the matrix, assumptions, an exit plan and a review date'
      ],
      nonFunctional: [
        'Time to first value ≤ 1 quarter for context capabilities',
        '≥ 70% of engineering hours on core capabilities (team target, not a law)',
        'Exit plan tested: data export runs at least once a year',
        'No single supplier sits inside more than one bounded context (one clearly separated area of the business, such as billing or identity)',
        'Renewal price caps in the contract, for example no more than inflation, measured by the consumer price index (CPI), plus a few % per year',
        'Every open-source dependency has its licence, its known security flaws (CVEs) and the health of its maintainers tracked'
      ],
      outOfScope: [
        '<b>Not-invented-here</b>: building a commodity because "ours will be better"',
        '<b>Vendor King</b>: one suite spreading into every part of the business',
        '<b>Customise until stuck</b>: heavy changes to a product that block its upgrades',
        '<b>Free = cheap</b>: adopting open source with no budget to run, patch or support it',
        '<b>Spreadsheet theatre</b>: tuning matrix weights until the favourite wins'
      ]
    },

    calculator: {
      intro: 'This adds up what one capability costs over <b>five years</b> in three ways: <b>build</b> it in-house, <b>rent</b> it as software as a service (SaaS), or run <b>open-source software</b> yourself. You enter two kinds of cost. People costs: how many engineers build it, for how long, and how many people keep it running afterwards. Usage costs: the SaaS price per user and how many users you have. Look at which option is cheapest, and at the point where building becomes cheaper than renting. One thing to try: set <b>User growth per year</b> to 0% and renting wins easily. Then raise <b>Users today</b> to 10,000 and renting becomes by far the most expensive. Rent grows with users. A build grows with people.',
      inputs: [
        { id: 'team', label: 'Engineers needed to build it', help: 'How many of your engineers work on the first version. More engineers means a higher build cost.', min: 1, max: 20, value: 4 },
        { id: 'cost', label: 'Full yearly cost of one engineer ($ thousands)', help: 'Salary plus everything on top: taxes, benefits, equipment, office. This "loaded" cost is usually well above the salary.', min: 60, max: 400, step: 10, value: 180, unit: 'K' },
        { id: 'months', label: 'Months to build the first version', help: 'Time until the in-house version can be used. During these months you pay the build team and get nothing yet.', min: 1, max: 24, value: 6, unit: 'mo' },
        { id: 'runFte', label: 'People needed to run and maintain it after launch', help: 'People who stay on it for upgrades, security patches and on-call. 1.5 means one and a half full-time people (FTE means full-time equivalent). This cost never stops.', min: 0.25, max: 5, step: 0.25, value: 1.5, unit: 'FTE' },
        { id: 'price', label: 'SaaS price per user per month ($)', help: 'What the supplier charges for each of your users, each month. The bill grows as your users grow.', min: 1, max: 100, value: 10, unit: '$' },
        { id: 'users', label: 'Users today', help: 'How many users you have now. This sets the size of the SaaS bill and of your own hosting bill.', min: 100, max: 200000, value: 1000, log: true },
        { id: 'growth', label: 'User growth per year', help: 'How fast the number of users grows. Fast growth makes renting more expensive every year.', min: 0, max: 150, step: 5, value: 40, unit: '%' }
      ],
      outputs: [
        { label: '5-year total cost: build in-house', help: 'Build team, then the run team and hosting, added up over 60 months. Lower is better.', f: (v) => $(tco(v).build[59]) },
        { label: '5-year total cost: rent (SaaS)', help: 'Subscription for every user, plus a one-time integration and a little admin time, over 60 months. Lower is better.', f: (v) => $(tco(v).saas[59]) },
        { label: '5-year total cost: open source, run by you', help: 'No licence fee, but a setup project, a run team and hosting, over 60 months. Lower is better.', f: (v) => $(tco(v).oss[59]) },
        { label: 'When building becomes cheaper than renting', help: 'The moment the total spent on the build drops below the total spent on SaaS and stays below. Earlier favours building; "not within 5 years" favours renting.', f: (v) => {
          const t = tco(v);
          if (t.build[59] > t.saas[59]) return 'not within 5 years';
          let last = -1;
          for (let m = 0; m < 60; m++) if (t.build[m] > t.saas[m]) last = m;
          if (last < 0) return 'from day one';
          return 'year ' + (Math.floor((last + 1) / 12) + 1) + ' (month ' + (last + 2) + ')';
        } },
        { label: 'Cost per user per month in year 5 (build · SaaS · open source)', help: 'The fifth year\'s cost divided by that year\'s users. It shows what each option costs once the build is long finished. Lower is better.', f: (v) => {
          const t = tco(v), u = t.users.slice(48).reduce((a, b) => a + b, 0);
          return ['build', 'saas', 'oss'].map((k) => '$' + (yearCost(t[k], 5) / u).toFixed(2)).join(' · ');
        } },
        { label: 'Cheapest over 5 years', help: 'The option with the lowest 5-year total, and how much it saves against the next cheapest. Cheapest is not the same as best: cost is only one line in the decision.', f: (v) => {
          const t = tco(v), r = [['Build', t.build[59]], ['SaaS', t.saas[59]], ['OSS', t.oss[59]]].sort((a, b) => a[1] - b[1]);
          return r[0][0] + ' by ' + $(r[1][1] - r[0][1]);
        } }
      ],
      note: '<b>How the numbers are worked out.</b> The model adds up cash month by month for 60 months. <b>Build</b>: the build team is paid until the first version is ready, and after that you pay the run team plus hosting. <b>Rent</b>: you pay the price per user every month, plus a one-time integration and a little admin time. <b>Open source</b>: a shorter setup project, then a run team plus hosting. Money in later years is counted at full value, with no discounting (the Python snippet below shows net present value (NPV), which counts future money as worth less). <em>Estimates</em> built into the model: hosting it yourself ≈ $1 per user per month, SaaS integration ≈ 4 engineer-months plus a quarter of one person for admin, open-source setup ≈ 30% of the custom build, open-source run team ≈ 80% of the custom run team. <b>What to notice:</b> the SaaS cost grows <b>with users</b>, and the build cost grows <b>with people</b>. That is why growth flips the answer. The model leaves out the <b>opportunity cost</b>: the build months were not spent on your product.'
    },

    api: [
      { m: 'DOC', p: 'Weighted decision matrix', d: 'Criteria (time to value, 5-year TCO, control, lock-in, the burden of running it, strategic fit, compliance) with <b>weights agreed before scoring</b>, a 1–5 score per option with evidence, and the weighted total. Include a sensitivity check: which change of weight makes a different option win?' },
      { m: 'DOC', p: 'TCO / NPV model', d: 'Cash flows for 3–5 years per option: build, run (infrastructure, on-call, upgrades, patching), licence or subscription, integration, customisation, training, exit. NPV means net present value: future money is counted as worth less than money today, by a stated discount rate. State that rate and the growth assumptions. Mark hidden costs explicitly.' },
      { m: 'ADR', p: 'ADR-0042: Feature flags: rent', d: 'Context, options considered, decision, consequences, <b>exit plan</b>, review trigger (e.g. "revisit at 50,000 monthly active users (MAU) or a renewal price rise of 20%"). Status: proposed → accepted → superseded.' },
      { m: 'DOC', p: 'Vendor evaluation scorecard', d: 'Security (audit reports such as System and Organization Controls (SOC) 2 and the ISO 27001 security standard from the International Organization for Standardization (ISO), penetration tests), where data is stored, the service level agreement (SLA) and its credits, API completeness, export formats, roadmap, financial health, references, and for open source: licence, governance, maintainers, time to fix a CVE.' },
      { m: 'POLICY', p: 'Exit plan', d: 'How data gets out (format, volume, time), which adapter replaces the supplier, how long both systems run in parallel, cost estimate, owner, and the <b>tested</b> date of the last export drill.' },
      { m: 'POLICY', p: 'Contract terms checklist', d: 'An SLA that pays real credits when the service is down, a cap on price rises, help with leaving (termination assistance), a clause that returns your data, notice period, source escrow (a copy of the source code held by a third party) for critical products you run yourself, no automatic renewal surprises.' }
    ],

    dataModel: [
      { name: 'capability_map', store: 'Architecture repo (YAML) / Postgres', fields: [['capability_id', 'text', 'pk'], ['name', 'text'], ['evolution', 'genesis|custom|product|commodity', 'idx'], ['core_or_context', 'enum', 'idx'], ['current_option', 'build|buy|rent|oss'], ['owner_team', 'text', 'fk'], ['review_due', 'date']], note: 'One row per capability on the Wardley map. Re-evaluated as components drift right.' },
      { name: 'tco_line_item', store: 'Postgres / spreadsheet', fields: [['decision_id', 'text', 'fk'], ['option', 'enum', 'idx'], ['category', 'build|run|licence|integration|exit|opportunity'], ['year', 'int'], ['amount_usd', 'numeric'], ['hidden', 'bool'], ['assumption', 'text']], note: 'The <code>hidden</code> flag forces people to list on-call, patching and exit costs, not just the price.' },
      { name: 'vendor_assessment', store: 'Postgres', fields: [['decision_id', 'text', 'fk'], ['option', 'text', 'pk'], ['criterion', 'text', 'pk'], ['weight', 'int'], ['score', 'int 1–5'], ['evidence_url', 'text']], note: 'Weights are stored before scores so nobody can tune them afterwards.' },
      { name: 'exit_plan', store: 'Postgres / ADR appendix', fields: [['supplier', 'text', 'pk'], ['data_export', 'text'], ['fallback_option', 'text'], ['est_exit_cost_usd', 'numeric'], ['last_drill', 'date', 'idx'], ['contract_end', 'date', 'idx']] }
    ],

    architecture: {
      title: 'From business need to a reversible sourcing decision',
      nodes: [
        { id: 'need', label: 'Business need', sub: 'capability request', kind: 'person', wide: [90, 165], tall: [210, 0], tip: 'Start from the user need, not a technology. "We need gradual rollouts", not "we need LaunchDarkly".' },
        { id: 'diff', label: 'Differentiation', sub: 'do customers care?', kind: 'policy', wide: [280, 55], tall: [70, 105], tip: 'The core vs context test. If doing this better would not win or keep a customer, it is context.' },
        { id: 'map', label: 'Wardley map', sub: 'genesis → commodity', kind: 'policy', wide: [280, 165], tall: [210, 105], tip: 'Place the component by evolution. Novel things must be built; products and commodities should be bought or rented.' },
        { id: 'tco', label: 'TCO model', sub: '5 yr · run · exit', kind: 'compute', wide: [280, 275], tall: [350, 105], tip: 'Build + run + opportunity cost vs licence or subscription + integration + customisation + exit cost.' },
        { id: 'matrix', label: 'Decision matrix', sub: 'weighted criteria', kind: 'policy', wide: [470, 165], tall: [210, 215], tip: 'Weights agreed before scores. Run a sensitivity check: what would have to change for another option to win?' },
        { id: 'exec', label: 'Exec sponsor', sub: 'CTO / CFO sign-off', kind: 'person', wide: [470, 0], tall: [70, 215], tip: 'The chief technology officer (CTO) or chief financial officer (CFO) who approves the spend. Present one recommendation, the cost, the risk and the reversal plan. Not the whole spreadsheet.' },
        { id: 'adr', label: 'ADR + exit plan', sub: 'review trigger', kind: 'store', wide: [470, 330], tall: [350, 215], tip: 'The record future engineers will read: why this option, what we gave up, and how we would leave.' },
        { id: 'build', label: 'Build', sub: 'in-house team', kind: 'team', wide: [680, 0], tall: [70, 325], tip: 'Full control and fit. You pay for every hour of design, build, on-call, upgrades and patching, forever.' },
        { id: 'buy', label: 'Buy', sub: 'licensed / on-prem', kind: 'external', wide: [680, 110], tall: [350, 325], tip: 'A commercial product you run yourself. Licence plus support fees; you still own hosting and upgrades.' },
        { id: 'rent', label: 'Rent', sub: 'SaaS / managed', kind: 'external', wide: [680, 220], tall: [70, 435], tip: 'Someone else builds and runs it. Fastest to value; cost scales with usage; your data lives with them.' },
        { id: 'oss', label: 'Adopt OSS', sub: 'self-host or supported', kind: 'service', wide: [680, 330], tall: [350, 435], tip: 'No licence fee, but you run, patch and upgrade it, and the licence can change on future versions.' },
        { id: 'port', label: 'Port + adapter', sub: 'our interface', kind: 'service', wide: [890, 165], tall: [210, 435], tip: 'Your own interface in front of the supplier\'s code library, its software development kit (SDK). Swapping suppliers becomes a new adapter, not a rewrite.' }
      ],
      edges: [
        { from: 'need', to: 'diff' },
        { from: 'diff', to: 'map' },
        { from: 'map', to: 'tco' },
        { from: 'tco', to: 'matrix' },
        { from: 'matrix', to: 'exec' },
        { from: 'matrix', to: 'adr' },
        { from: 'matrix', to: 'build' },
        { from: 'matrix', to: 'buy' },
        { from: 'matrix', to: 'rent', bend: -0.28 },
        { from: 'matrix', to: 'oss', bend: 0.28 },
        { from: 'buy', to: 'port' },
        { from: 'rent', to: 'port' },
        { from: 'oss', to: 'port' }
      ]
    },

    scenarios: [
      {
        id: 'flags', title: 'The boss wants to build feature flags in-house', tone: 'ok',
        steps: [
          { text: 'The chief technology officer (CTO) proposes building an in-house <b>feature-flag service</b>, a tool that switches features on or off for chosen users: "it\'s a key-value lookup, two engineers, six weeks".', flow: ['need>diff'], badges: { need: 'flags' } },
          { text: '<b>First test, differentiation:</b> would a customer ever choose us because our flag system is better? No. So it is <b>context</b>: necessary, but not a reason to buy from us.', status: 'correct', nodes: ['diff'], warn: ['diff'], badges: { diff: ['context', 'warn'] } },
          { text: '<b>Second test, maturity:</b> on the Wardley map, feature flagging sits between <b>product and commodity</b>. Several SaaS products and open-source projects exist, plus OpenFeature, a standard interface they share. There is plenty to buy.', status: 'correct', flow: ['diff>map'], badges: { map: 'product' } },
          { text: 'The total cost of ownership (TCO) shows the hidden part. A real flag service needs targeting rules, an audit log, a code library for every programming language, a screen to manage it, and <b>99.99% availability</b>, because every request reads flags. That is a permanent run team, not six weeks. <b>The "six weeks" estimate is the problem</b>: it counts the build and leaves out the running.', status: 'problem', flow: ['map>tco', 'tco>matrix'], badges: { tco: 'run cost ≫ build' } },
          { text: 'The decision matrix picks <b>rent</b>. The service sits behind our own <code>FeatureFlags</code> interface, so we can move to self-hosted open source later without touching the rest of the code.', status: 'fix', flow: ['matrix>rent', 'rent>port'], ok: ['rent', 'port'], badges: { rent: ['winner', 'ok'] } },
          { text: 'The decision record (ADR) holds the decision, the exit plan and a review trigger. The CTO gets a one-page summary: cost, time saved, risk, and how we would reverse it.', status: 'correct', flow: ['matrix>adr', 'matrix>exec'], ok: ['adr'], tone: 'ok' },
          { text: '<b>Renting is the right choice here</b>: the capability is context, the market is mature, and the run cost is far larger than the build. <b>Choose to build a tool like this only</b> if you have a need that no product covers, and then build only that part.', status: 'choose', nodes: ['rent', 'build'], ok: ['rent'], badges: { rent: ['rent context', 'ok'] } }
        ]
      },
      {
        id: 'core', title: 'The thing customers choose you for: build it', tone: 'info',
        steps: [
          { text: 'A marketplace needs a <b>dynamic pricing engine</b>: software that sets prices from demand. Better prices win more bookings, so this is directly why customers choose us. It is <b>core</b>.', status: 'correct', flow: ['need>diff'], badges: { diff: ['core', 'ok'] }, ok: ['diff'] },
          { text: 'The Wardley map puts it at <b>custom-built</b>: the pricing methods are our own, and the products on sale cover only the basics.', flow: ['diff>map'], badges: { map: 'custom' } },
          { text: 'The cost model says building costs more than a product licence. The matrix still picks <b>build</b>, because for a core capability <b>strategic fit</b> and control carry the most weight. Paying more is the price of owning the thing that wins customers.', status: 'tradeoff', flow: ['map>tco', 'tco>matrix', 'matrix>build'], ok: ['build'], badges: { build: ['winner', 'ok'] } },
          { text: 'Build does not mean build <i>everything</i>. The engine still rents its database, its queue and its servers. Only the logic that makes us different is custom.', status: 'correct', nodes: ['build', 'rent'], badges: { rent: 'infra' }, tone: 'ok' },
          { text: '<b>Building is the right choice</b> when the capability is core and no product does what you need. <b>Renting your core is the wrong choice</b>: your competitors can rent the same thing, and the supplier decides what it can do next.', status: 'choose', nodes: ['build', 'diff'], ok: ['build'], badges: { build: ['build the core', 'ok'] } }
        ]
      },
      {
        id: 'licence', title: 'An open-source licence changes (Terraform, 2023)', tone: 'err',
        steps: [
          { text: 'You run an open-source tool yourself. In August 2023 <b>HashiCorp moves Terraform from the Mozilla Public License (MPL) 2.0 to the Business Source License</b> for future releases. The new licence is "source-available": you can read the code, but some uses are restricted.', status: 'problem', nodes: ['oss'], err: ['oss'], badges: { oss: ['licence changed', 'err'] }, tone: 'err' },
          { text: 'The lawyers ask: does the new licence restrict <i>our</i> use? For most ordinary users it does not. If you sell a hosted product that competes with the owner, it might. Every upgrade now needs a legal check.', status: 'problem', nodes: ['oss', 'adr'], warn: ['adr'], badges: { adr: ['re-review', 'warn'] } },
          { text: 'There are three options. Stay on the last version under the old licence, and get no new fixes. Buy the commercial product. Or move to <b>OpenTofu</b>, a copy of the code continued by others (a <b>fork</b>) that the Linux Foundation announced in September 2023.', status: 'tradeoff', flow: ['oss>port'], nodes: ['buy', 'oss'], badges: { buy: 'commercial', oss: 'fork?' } },
          { text: 'The team had kept a thin interface of its own and stored its data in a format that other tools can read. So the switch is a <b>planned migration</b>, not an emergency. A new ADR replaces the old one.', status: 'fix', flow: ['port>oss'], ok: ['port', 'oss'], tone: 'ok', badges: { port: ['adapter swap', 'ok'] } },
          { text: '<b>Adopting open source is a good choice</b> when you have people to run it and the project is healthy, ideally owned by a foundation and not by one company. <b>It is not free and not permanent</b>: you pay to run it, and the licence of future versions can change. Keep your own interface in front of it so that a change is a migration and not a crisis.', status: 'choose', nodes: ['oss', 'port'], ok: ['port'], badges: { port: ['keep the interface', 'ok'] } }
        ]
      },
      {
        id: 'renewal', title: 'Growth: the rented service becomes too expensive', tone: 'warn',
        steps: [
          { text: 'The number of users grew 10 times in three years. The SaaS bill is <b>per user</b>, so it grew 10 times too. The quote for the next contract adds a price increase on top.', status: 'problem', nodes: ['rent'], warn: ['rent'], badges: { rent: ['bill ×10', 'warn'] }, tone: 'warn' },
          { text: 'Work out the total cost of ownership again with today\'s numbers. A <b>run team of two</b> now costs less than the subscription. The two cost lines have crossed. Renting was right three years ago and is no longer the cheapest option.', status: 'tradeoff', flow: ['rent>port', 'need>diff', 'diff>map', 'map>tco'], badges: { tco: 'crossed ✕' } },
          { text: 'Before moving, negotiate. A believable <b>exit plan</b> (a tested data export and a replacement adapter ready to go) is your strongest argument for a volume discount or a cap on price rises.', status: 'fix', flow: ['tco>matrix', 'matrix>exec'], badges: { exec: 'negotiate' } },
          { text: 'If the supplier will not move, migrate to self-hosted open source behind the same interface, and run both side by side for a while. Write a new ADR and set the next review trigger.', status: 'fix', flow: ['matrix>oss', 'oss>port', 'matrix>adr'], ok: ['oss', 'adr'], tone: 'ok' },
          { text: '<b>No choice is right for ever.</b> Rent while you are small, because a subscription costs less than a run team. <b>Look again</b> when the bill grows faster than your income, or when the subscription costs more than the people who could run it. The review trigger in the ADR is what makes you look.', status: 'choose', nodes: ['tco', 'adr'], badges: { adr: ['review trigger', 'info'] } }
        ]
      },
      {
        id: 'deadline', title: 'Deadline: it must be live in 8 weeks', tone: 'warn',
        steps: [
          { text: 'Sales needs <b>enterprise single sign-on (SSO)</b>, which lets a customer\'s staff log in with their company account, for a big deal that closes in 8 weeks. Building it properly on the two standard protocols, Security Assertion Markup Language (SAML) and OpenID Connect (OIDC), would take three months.', status: 'problem', flow: ['need>diff'], warn: ['need'], badges: { need: ['8 weeks', 'warn'] } },
          { text: 'Single sign-on is context: no customer picks us for it. For this decision, time to value carries the most weight, so the matrix picks <b>rent</b>.', status: 'correct', flow: ['diff>map', 'map>tco', 'tco>matrix', 'matrix>rent'], ok: ['rent'] },
          { text: 'Keep the purchase small. This is a <b>bounded buy</b>: the identity service handles login and nothing else. Your own records of users and what they may do stay in your own service, behind your own interface.', status: 'fix', flow: ['rent>port'], badges: { port: 'bounded' }, ok: ['port'] },
          { text: 'The ADR states the trade honestly: "rented for speed; revisit at 100,000 users or if the price per user goes above X". The deal closes on time.', status: 'correct', flow: ['matrix>adr', 'matrix>exec'], ok: ['adr', 'exec'], tone: 'ok' },
          { text: '<b>Renting is the right choice under a deadline</b>, when the capability is context and a supplier can deliver in weeks. <b>It becomes a bad choice</b> only if the supplier\'s product spreads into parts of your system it was not bought for. Limit what it owns, and write down when you will review it.', status: 'choose', nodes: ['rent', 'port'], ok: ['rent', 'port'], badges: { rent: ['rent for speed', 'ok'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask two questions for each capability. <b>Does doing this better make customers choose us?</b> (core or context) and <b>how mature is the market for it?</b> (the Wardley stage). The answers pick the option. One company normally uses all four options, each for different capabilities.', status: 'choose', nodes: ['diff', 'map'], badges: { diff: ['core or context?', 'info'], map: ['how mature?', 'info'] } },
          { text: '<b>Build</b> when the capability is core and nothing on sale does what you need (genesis or custom-built), and you have or can hire the skills. You get an exact fit. You pay for every hour of building and running it, for as long as it lives.', status: 'correct', flow: ['matrix>build'], ok: ['build'], badges: { build: ['core + new', 'ok'] }, tone: 'ok' },
          { text: '<b>Rent</b> (SaaS or a managed service) when the capability is context or a commodity, your compliance needs are ordinary, and speed matters. This is the default for most things. Watch the bill as you grow.', status: 'correct', flow: ['matrix>rent', 'rent>port'], ok: ['rent', 'port'], badges: { rent: ['context, fast', 'ok'] }, tone: 'ok' },
          { text: '<b>Buy a licensed product</b> when the capability is generic but the data must stay on your own machines. <b>Adopt open source</b> when you have a strong team to run it, the project is healthy, and cost at large scale matters. Both leave the running to you.', status: 'tradeoff', flow: [['matrix>buy', 'matrix>oss']], nodes: ['buy', 'oss'], badges: { buy: ['data stays with you', 'info'], oss: ['you run it', 'info'] } },
          { text: '<b>Never</b> build a commodity because "ours will be better". <b>Never</b> treat open source as free: someone must run and patch it. <b>Never</b> take on a supplier without your own interface in front of it, an exit plan and an ADR with a review date.', status: 'wrong', nodes: ['build', 'port', 'adr'], err: ['build'], badges: { build: ['not for commodities', 'err'], adr: ['exit plan', 'info'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are choosing how to get one capability. In the first four rows, describe the capability and your situation. In the last row, pick the option you want to test: build, buy, rent or adopt open source. Then read the meters and the verdict. A green bar is good and a red bar is bad <i>for this capability in this situation</i>. The verdict also names the option that scores best overall. The numbers are an illustrative model, not measurements.',
      meterHelp: {
        'Time to value': 'How long until the capability is in use. Shorter is better, so a longer green bar means sooner.',
        '5-yr TCO (SaaS = 1.0×)': 'Total cost of ownership (TCO) over five years, compared with renting SaaS in the standard case. 1.7× means 70% more expensive. Lower is better.',
        'Control / flexibility': 'How freely you can change the capability to fit your needs. Higher is better. With a rented service, the supplier decides what gets added.',
        'Lock-in risk': 'How hard it would be to leave this option later. Lower risk is better, so a longer green bar means it is easier to leave.',
        'Ops burden on you': 'How much of the running (operations: on-call, upgrades, patches) falls on your team. Less is better, so a longer green bar means the supplier does more of it.',
        'Strategic fit': 'How well the option suits the kind of capability: building suits a core capability, renting suits a commodity. Higher is better.'
      },
      controls: [
        { id: 'cap', label: 'What kind of capability is it?', hint: 'The core-or-context question: does doing this better make customers choose you?', type: 'seg', value: 'generic', options: [
          { v: 'core', l: 'Core differentiator', hint: 'The reason customers choose you, such as a pricing engine for a marketplace. Worth your best engineers.' }, { v: 'generic', l: 'Important but generic', hint: 'You need it and it must work, but every company needs the same thing: billing, search, single sign-on.' }, { v: 'commodity', l: 'Commodity', hint: 'A standard utility that suppliers sell cheaply: email delivery, file storage, domain name lookup.' }] },
        { id: 'skill', label: 'How skilled is your team in this area?', hint: 'Whether you have people who already know how to build and run this kind of system.', type: 'seg', value: 'med', options: [
          { v: 'low', l: 'Low', hint: 'Nobody has done this before. Building or self-hosting takes about 1.5 times longer and costs more to run.' }, { v: 'med', l: 'Medium', hint: 'Some experience. Build times and run costs are about average.' }, { v: 'high', l: 'High (have experts)', hint: 'You have experts. Building and self-hosting are faster and cheaper, about three quarters of the average.' }] },
        { id: 'ttm', label: 'How soon must it be live?', hint: 'Time-to-market pressure. The tighter the deadline, the more a slow option hurts.', type: 'seg', value: 'normal', options: [
          { v: 'relaxed', l: 'Relaxed', hint: 'A year or more is acceptable. Slow options are not punished much.' }, { v: 'normal', l: 'Normal', hint: 'It should be in use within the year.' }, { v: 'urgent', l: 'Urgent (weeks)', hint: 'A deal or a launch depends on it. Speed outweighs almost everything else.' }] },
        { id: 'comp', label: 'How strict are the rules on your data?', hint: 'Compliance: laws or contracts about where data is stored and who can inspect it.', type: 'seg', value: 'std', options: [
          { v: 'std', l: 'Standard', hint: 'Ordinary business data. A normal SaaS contract is acceptable.' }, { v: 'strict', l: 'Strict (residency, audit)', hint: 'Data must stay in a given country (residency) or pass formal audits. Renting gets slower and dearer; running it yourself fits better.' }] },
        { id: 'opt', label: 'The option you want to test', hint: 'Who writes the software and who runs it. Try each one and compare the meters.', type: 'seg', value: 'rent', options: [
          { v: 'build', l: 'Build', hint: 'Your engineers write it and run it. Exact fit and full control. Slowest, and you pay to run it for ever.' }, { v: 'buy', l: 'Buy (licensed)', hint: 'Pay a licence for a finished product and run it on your own machines. Your data stays with you. You still host and upgrade it.' }, { v: 'rent', l: 'Rent (SaaS)', hint: 'Pay a subscription and the supplier runs it. Fastest start and least work. The bill grows with use, and your data sits with the supplier.' }, { v: 'oss', l: 'Adopt open source', hint: 'Use free open-source software and run it yourself. No licence fee and you can read the code. You patch and upgrade it, and its licence can change.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(1, x));
        const skillK = { low: 1.5, med: 1, high: 0.75 }[s.skill];
        function model(o) {
          const months = { build: (s.cap === 'core' ? 9 : 7) * skillK, buy: (s.comp === 'strict' ? 4 : 3) * (0.6 + 0.4 * skillK), rent: (s.comp === 'strict' ? 2.5 : 1) * (0.6 + 0.4 * skillK), oss: 3 * skillK }[o];
          const tcoX = { build: 1.7 * skillK, buy: 1.15, rent: s.comp === 'strict' ? 1.25 : 1, oss: 0.65 + 0.35 * skillK }[o];
          const control = { build: 0.95, oss: 0.8, buy: 0.5, rent: 0.3 }[o];
          const lock = { build: 0.85, oss: 0.7, buy: 0.4, rent: s.comp === 'strict' ? 0.2 : 0.35 }[o];
          const ops = { build: 0.2, oss: s.skill === 'low' ? 0.15 : 0.35, buy: 0.45, rent: 0.9 }[o];
          let fit = { core: { build: 0.95, oss: 0.6, buy: 0.35, rent: 0.25 }, generic: { build: 0.35, oss: 0.65, buy: 0.7, rent: 0.85 }, commodity: { build: 0.08, oss: 0.55, buy: 0.6, rent: 0.95 } }[s.cap][o];
          if (s.comp === 'strict' && o === 'rent') fit -= 0.2;
          if (s.comp === 'strict' && (o === 'build' || o === 'buy')) fit += 0.08;
          const ttv = clamp(1 - months / (s.ttm === 'urgent' ? 6 : s.ttm === 'normal' ? 12 : 18));
          const w = { ttv: s.ttm === 'urgent' ? 3 : s.ttm === 'normal' ? 1.5 : 0.8, tco: 1.2, control: s.cap === 'core' ? 1.5 : 0.6, lock: s.comp === 'strict' ? 1.2 : 0.8, ops: s.skill === 'low' ? 1.4 : 1, fit: s.cap === 'core' ? 3 : 2.2 };
          const score = (w.ttv * ttv + w.tco * clamp(1.6 - tcoX) + w.control * control + w.lock * lock + w.ops * ops + w.fit * clamp(fit)) / (w.ttv + w.tco + w.control + w.lock + w.ops + w.fit);
          return { months, tcoX, control, lock, ops, fit: clamp(fit), ttv, score };
        }
        const all = ['build', 'buy', 'rent', 'oss'].map((o) => [o, model(o)]).sort((a, b) => b[1].score - a[1].score);
        const best = all[0][0], m = model(s.opt), name = { build: 'Build', buy: 'Buy', rent: 'Rent (SaaS)', oss: 'Adopt OSS' };
        const gap = all[0][1].score - m.score;
        const metrics = [
          { k: 'Time to value', v: '≈ ' + (m.months < 1.5 ? '1' : Math.round(m.months)) + ' month' + (m.months < 1.5 ? '' : 's'), s: m.ttv, hint: s.ttm + ' pressure · ' + s.skill + ' skill' },
          { k: '5-yr TCO (SaaS = 1.0×)', v: m.tcoX.toFixed(2) + '×', s: clamp(1.6 - m.tcoX), hint: 'illustrative' },
          { k: 'Control / flexibility', v: m.control >= 0.8 ? 'high' : m.control >= 0.5 ? 'medium' : 'low (vendor roadmap)', s: m.control },
          { k: 'Lock-in risk', v: m.lock >= 0.8 ? 'low (but key-person risk)' : m.lock >= 0.6 ? 'medium (licence can change)' : m.lock >= 0.35 ? 'high (contract + data)' : 'very high', s: m.lock },
          { k: 'Ops burden on you', v: m.ops >= 0.8 ? 'vendor runs it' : m.ops >= 0.4 ? 'upgrades + hosting' : 'on-call, patching, upgrades', s: m.ops },
          { k: 'Strategic fit', v: m.fit >= 0.8 ? 'strong' : m.fit >= 0.5 ? 'acceptable' : 'poor', s: m.fit, hint: s.cap }
        ];
        const notes = [];
        if (s.cap === 'core' && s.opt !== 'build') notes.push('This is the thing that makes you different. If you rent it, your competitors can rent the <b>same</b> thing, and the supplier decides what it will do next.');
        if (s.cap === 'commodity' && s.opt === 'build') notes.push('Building a commodity is called <b>not-invented-here</b>: you pay a run team to match what a utility already does better and cheaper.');
        if (s.opt === 'oss') notes.push('Check the licence (is it approved by the Open Source Initiative?), who controls the project (a foundation or a single company?), how many maintainers it has and how fast security flaws (CVEs) are fixed. Elastic (2021), HashiCorp (2023) and Redis (2024) all changed the licence of future versions.');
        if (s.opt === 'rent') notes.push('Put the supplier\'s code library (its software development kit, SDK) behind your own interface, negotiate a cap on price rises at renewal, and test a data export before you depend on the service.');
        if (s.opt === 'buy') notes.push('A licensed product keeps your data under your control, but you still host, upgrade and patch it. Avoid changes to the product that block its upgrades.');
        if (s.opt === 'build' && s.skill === 'low') notes.push('Low team skill stretches the build and raises the run cost: a factor of 1.5 in this model.');
        if (s.skill === 'low' && s.opt !== 'build' && s.opt !== 'oss') notes.push('Low in-house skill is a good reason to let a supplier\'s experts run this. Keep one person who understands it well enough to judge the supplier.');
        if (s.comp === 'strict' && s.opt === 'rent') notes.push('Strict rules on where data lives or on audits often mean a more expensive plan, a dedicated region, or negotiating a data processing agreement (DPA), the contract that says how the supplier may handle your data. All of these are slower and dearer.');
        if (s.ttm === 'urgent' && s.opt === 'build') notes.push('With only weeks to deliver, building puts the date at risk. Rent now and record a review trigger in the ADR.');
        const capName = { core: 'core differentiator', generic: 'generic capability', commodity: 'commodity' }[s.cap];
        const weak = metrics.filter((x) => x.s < 0.4).map((x) => x.k.toLowerCase()).join(', ');
        let verdict;
        if (s.cap === 'commodity' && s.opt === 'build') verdict = '❌ <b>Bad: you are building a commodity.</b> You pay a high cost for something no customer will choose you for. <b>To fix it:</b> change the option to ' + name[best] + ' and spend the team on your core.';
        else if (s.opt === best) verdict = '✅ <b>Good: ' + name[s.opt] + ' is the best fit</b> for a ' + capName + ' in this situation. It scores highest across speed, cost, control, lock-in, running effort and fit. Next step: write the ADR with an exit plan.';
        else if (gap < 0.06) verdict = '👍 <b>Acceptable: a close call.</b> For a ' + capName + ' here, ' + name[best] + ' scores slightly higher, but ' + name[s.opt] + ' is defensible if you write down what you give up.';
        else if (gap < 0.14) verdict = '⚠ <b>Not the best choice for a ' + capName + ' here: ' + name[best] + ' fits better.</b> Choosing ' + name[s.opt] + ' costs you on ' + (weak || 'the overall score') + '. <b>To fix it:</b> change the option to ' + name[best] + ', or accept those costs knowingly.';
        else verdict = '❌ <b>Bad fit for a ' + capName + ' in this situation.</b> ' + name[s.opt] + ' scores far below ' + name[best] + (weak ? ', and is weak on ' + weak : '') + '. <b>To fix it:</b> change the option to ' + name[best] + '.';
        const flow = ['need>diff', 'diff>map', 'map>tco', 'tco>matrix', 'matrix>' + s.opt].concat(s.opt === 'build' ? [] : [s.opt + '>port']);
        const tone = s.opt === best ? 'ok' : gap < 0.14 ? 'warn' : 'err';
        return {
          metrics, verdict, notes, flow,
          labels: { matrix: { label: 'Decision matrix', sub: 'best: ' + name[best] }, diff: { label: 'Differentiation', sub: { core: 'core', generic: 'context', commodity: 'context · commodity' }[s.cap] }, map: { label: 'Wardley map', sub: { core: 'genesis / custom', generic: 'product', commodity: 'commodity' }[s.cap] } },
          hot: [s.opt], ok: tone === 'ok' ? [s.opt] : [], warn: tone === 'warn' ? [s.opt] : [], err: tone === 'err' ? [s.opt] : [],
          badges: { [s.opt]: [s.opt === best ? 'best fit' : 'chosen', tone], tco: [m.tcoX.toFixed(1) + '× SaaS', 'info'] }
        };
      }
    },

    widget: {
      title: '5-year total cost lines and a live decision matrix',
      caption: 'The chart shows the <b>total money spent so far</b>, month by month over five years, for three options: Build, Rent (SaaS) and open source that you host yourself. A line that ends lower is cheaper. The dot marks the month where building becomes cheaper than renting. Try this order. First raise <b>Users today</b> or <b>Growth</b> and watch the Rent line climb until Build crosses under it: renting is right while you are small and gets expensive at scale. Then press the two buttons to add costs that people forget: a price rise at renewal, and an open-source licence change. Last, look at the <b>decision matrix</b> under the chart. Each row is one thing you care about, and its slider is how much it matters (the weight). Set the capability to <b>Core</b> and drag the weights: the winner can change even though the costs did not. The log tells you what each result means and when that option is the right one.'
    },

    realWorld: {
      intro: 'The thinking tools come from Moore, Fowler, Wardley and Thoughtworks. The licence changes and the cloud exit show that every option, including open source and the cloud itself, carries risk you must price in.',
      timeline: [
        { when: '2005', who: 'Geoffrey Moore', title: 'Core vs context', text: 'In <i>Dealing with Darwin</i> Moore separates <b>core</b> (what differentiates you) from <b>context</b> (everything else), and argues companies must take resources out of context to fund core.', src: 0 },
        { when: '2010', who: 'Martin Fowler', title: 'Utility vs strategic dichotomy', text: 'Fowler argues software is either <b>utility</b> (necessary, not differentiating: buy it or keep it cheap) or <b>strategic</b> (a competitive advantage: build it as well as you can), and that the two need different staffing and management.', src: 1 },
        { when: '2016', who: 'Simon Wardley', title: 'Wardley Maps published openly', text: 'Wardley publishes his book chapter by chapter on Medium (Creative Commons). Components on a map evolve from <b>genesis → custom-built → product → commodity</b>, and the right sourcing choice changes as they move.', src: 2 },
        { when: '2018', who: 'Thoughtworks', title: 'Bounded buy', text: 'The Technology Radar recommends a target capability model and only buying products that fit inside <b>one bounded context</b>, with modularity written into the vendor acceptance criteria.', src: 3 },
        { when: 'Jan 2021', who: 'Elastic → AWS', title: 'Elasticsearch moves to SSPL / Elastic License', text: 'From 7.11, Elastic dual-licenses Elasticsearch and Kibana under SSPL and the Elastic License instead of Apache 2.0. In April 2021 AWS launches <b>OpenSearch</b>, an Apache 2.0 fork of 7.10.2.', src: 4 },
        { when: 'Aug–Sep 2023', who: 'HashiCorp → Linux Foundation', title: 'Terraform to BSL; OpenTofu fork', text: 'HashiCorp moves future releases of Terraform, Vault and others from MPL 2.0 to the <b>Business Source License 1.1</b>. On 20 September 2023 the Linux Foundation announces <b>OpenTofu</b>, a fork of the last MPL Terraform.', src: 5 },
        { when: 'Mar 2024', who: 'Redis → Valkey', title: 'Redis to RSALv2 / SSPLv1; Valkey fork', text: 'Redis announces dual source-available licensing for future versions (20 March). On 28 March the Linux Foundation launches <b>Valkey</b>, a BSD-licensed fork of Redis 7.2.4.', src: 7 },
        { when: '2024–25', who: 'Elastic · Redis', title: 'AGPL added back', text: 'Elastic adds <b>AGPLv3</b> as an option in August 2024, and Redis 8 adds AGPLv3 in May 2025. The forks continue. Lesson: licence direction can change in both directions, so model it as a risk, not a constant.', src: 9 },
        { when: '2023–24', who: '37signals', title: 'Renting reversed: cloud exit', text: 'After moving Basecamp and HEY off AWS onto owned hardware, DHH reports that the projected savings rose from $7M to <b>over $10M over five years</b>. The flip side: it needs a dedicated operations team.', src: 11 },
        { when: '2026', who: 'Airbnb', title: 'From observability vendor to in-house', text: 'Airbnb describes moving from a vendor-managed observability platform to an in-house stack built on open-source components, because as the company matured its needs diverged from the vendor\'s incentives.', src: 12 }
      ],
      lessons: [
        'Decide <b>per capability</b> and revisit as components evolve: what you built in genesis should often be rented once it is a commodity.',
        'Open source is a sourcing option with its own risk: <b>licence, governance and maintainer health</b> matter as much as features.',
        'Forks appear when a licence change hurts a large ecosystem. An <b>adapter and portable data</b> make following a fork a migration, not a crisis.',
        'Renting can be reversed at scale, but only with a team that can run the alternative. Put the <b>exit cost</b> in the TCO from day one.'
      ],
      sources: [
        { title: 'Interviewing Geoffrey Moore: Core Versus Context', url: 'https://www.inc.com/tech-blog/interviewing-geoffrey-moore-core-versus-context.html', pub: 'Inc.' },
        { title: 'Utility Vs Strategic Dichotomy', url: 'https://www.martinfowler.com/bliki/UtilityVsStrategicDichotomy.html', pub: 'Martin Fowler, 2010' },
        { title: 'On being lost (Wardley Maps, Chapter 1)', url: 'https://medium.com/wardleymaps/on-being-lost-2ef5f05eb1ec', pub: 'Simon Wardley, 2016' },
        { title: 'Bounded buy', url: 'https://www.thoughtworks.com/radar/techniques/bounded-buy', pub: 'Thoughtworks Technology Radar, 2018' },
        { title: 'Elastic license update (Doubling down on open, Part II)', url: 'https://www.elastic.co/blog/elastic-license-update', pub: 'Elastic, Jan 2021' },
        { title: 'HashiCorp adopts the Business Source License', url: 'https://www.hashicorp.com/blog/hashicorp-adopts-business-source-license', pub: 'HashiCorp, Aug 2023' },
        { title: 'Linux Foundation Launches OpenTofu', url: 'https://www.linuxfoundation.org/press/announcing-opentofu', pub: 'Linux Foundation, Sep 2023' },
        { title: 'Redis adopts dual source-available licensing', url: 'https://redis.io/blog/redis-adopts-dual-source-available-licensing/', pub: 'Redis, Mar 2024' },
        { title: 'Forking Ahead: A Year of Valkey', url: 'https://www.linuxfoundation.org/blog/a-year-of-valkey', pub: 'Linux Foundation, 2025' },
        { title: 'Elastic Announces Open Source License for Elasticsearch and Kibana', url: 'https://www.businesswire.com/news/home/20240829537786/en/Elastic-Announces-Open-Source-License-Elasticsearch-Kibana', pub: 'Business Wire, Aug 2024' },
        { title: 'Introducing OpenSearch', url: 'https://aws.amazon.com/blogs/opensource/introducing-opensearch', pub: 'AWS Open Source Blog, 2021' },
        { title: 'Our cloud-exit savings will now top ten million over five years', url: 'https://world.hey.com/dhh/our-cloud-exit-savings-will-now-top-ten-million-over-five-years-c7d9b5bd', pub: 'David Heinemeier Hansson' },
        { title: 'From vendors to vanguard: Airbnb\'s hard-won lessons in observability ownership', url: 'https://airbnb.tech/infrastructure/from-vendors-to-vanguard-airbnbs-hard-won-lessons-in-observability-ownership/', pub: 'Airbnb Engineering' },
        { title: 'Redis is open source again', url: 'https://thenewstack.io/redis-is-open-source-again/', pub: 'The New Stack, May 2025' },
        { title: 'Documenting Architecture Decisions', url: 'https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions', pub: 'Michael Nygard, 2011' }
      ]
    },

    tradeoffs: {
      headers: ['Option', 'You get', 'You pay', 'Pick when…'],
      rows: [
        ['<b>Build</b> custom', 'Exact fit and full control. A capability competitors cannot rent.', 'Every hour of building, on-call, upgrades and patching, forever. Risk when key people leave. The slowest start.', 'It is <b>core</b>, still new or custom-built on the evolution scale, and you have (or will hire) the skills'],
        ['<b>Buy</b> licensed / on-premises', 'Proven features. Your data stays on your own systems.', 'Licence and support fees, hosting and upgrades. Customisations that make every upgrade harder.', 'A generic capability that needs strict data control or a network cut off from the internet (air gap)'],
        ['<b>Rent</b> software as a service (SaaS) / managed', 'Fastest time to value. The vendor runs it and keeps it updated.', 'A per-user or per-use price that grows with you. Your data sits with a third party. The roadmap is not yours.', '<b>Context</b> or <b>commodity</b>, standard compliance, speed matters'],
        ['<b>Adopt open-source software (OSS)</b> self-hosted', 'No licence fee. You can read the source, get community help, and fork it.', 'You run, patch and upgrade it. The licence of future versions can change. The maintainers may stop.', 'A strong operations team, a healthy project run by a foundation, and cost at scale matters'],
        ['<b>OSS + vendor support</b> or managed OSS', 'An open standard and a way out, plus someone else on call', 'A subscription, and a vendor who may also control the licence', 'You want rent-like ops with an open-source exit path']
      ]
    },
    failures: [
      { f: 'Not-invented-here: building a commodity', detect: 'Teams are on call for login, queues or schedulers. People say "ours is better" with no customer evidence.', fix: 'Run the differentiation test for each capability. Before any build, require a total cost of ownership (TCO) that includes running cost and opportunity cost.' },
      { f: 'Vendor King: a suite spreads everywhere', detect: 'One vendor\'s data model shows up in many services. Every change needs the vendor.', fix: 'Bounded buy: each product covers one capability. Put your own interfaces and your own standard data model at the boundary.' },
      { f: 'Run cost forgotten', detect: 'The build estimate is in weeks, with no line for on-call, upgrades or security fixes for published vulnerabilities (CVEs). In year 2 the team ships less.', fix: 'Mark hidden cost lines in the TCO as <code>hidden</code>. Budget the full-time engineers (FTE) needed to run it. Compare with real costs at 12 months.' },
      { f: 'OSS licence change on a critical dependency', detect: 'Licence scanning in continuous integration (CI) fails. Watch project announcements. Legal flags an upgrade.', fix: 'Pin the last compatible version. Evaluate forks (OpenTofu, OpenSearch, Valkey) or a commercial licence. An adapter in front of it makes the switch routine.' },
      { f: 'Renewal price shock', detect: 'Spend per user keeps rising. The renewal quote is above your cost model.', fix: 'Put price caps and multi-year terms in the contract. Use a tested exit plan as leverage in the negotiation. Re-run the TCO.' },
      { f: 'Customised until it cannot upgrade', detect: 'The product is stuck several major versions behind. You maintain a modified copy of vendor code.', fix: 'Configure the product, do not modify it. Put custom logic in your own services around the product.' },
      { f: 'Data held hostage', detect: 'There is no bulk export API, the formats are proprietary, and nobody has tested an export.', fix: 'Make export a selection criterion and a contract clause. Run an export drill every year.' }
    ],

    interview: [
      { q: 'How do you decide whether to build or buy a capability?', a: '<ol><li><b>Differentiation test</b>: does doing this better make customers choose us? If not, it is context.</li><li><b>Evolution</b>: where is it on a Wardley map? Genesis (brand new) → build; product or commodity → buy, rent or open-source software (OSS).</li><li><b>5-year total cost of ownership (TCO)</b> for each realistic option, including running, integration and exit.</li><li><b>Weighted matrix</b> with weights agreed up front, plus a sensitivity check.</li><li>Record it in an <b>architecture decision record (ADR)</b> with an exit plan and a review trigger.</li></ol>', fu: 'What if the TCO says build but the differentiation test says context? (Usually rent anyway: opportunity cost is not in the TCO.)', lvl: 'core' },
      { q: 'Your chief technology officer (CTO) wants to build an in-house feature-flag system: "two engineers, six weeks". What do you say?', a: '<p>Agree on the need, then reframe the cost. Flag evaluation sits on <b>every request</b>, so it needs very high availability, software development kits (SDKs) for every language, targeting rules, audit logs, a user interface (UI) and kill switches. Six weeks buys a prototype; the <b>run cost</b> is a permanent fraction of a team.</p><p>It is <b>context</b>, and the market has mature software-as-a-service (SaaS) and open-source options, plus the vendor-neutral OpenFeature application programming interface (API). My recommendation: rent (or self-host the open-source option) behind our own interface, with a review trigger if cost or requirements change. If the CTO has a genuinely unusual need (e.g. offline evaluation on devices), that is the part we build.</p>', fu: 'How would you get the CTO to agree without making it a fight? (Show the total cost of ownership (TCO) and the opportunity cost in roadmap items; offer the review trigger.)', lvl: 'core' },
      { q: 'Explain core vs context and the utility vs strategic dichotomy.', a: '<p><b>Moore</b> (core vs context, <i>Dealing with Darwin</i>, 2005): core is what creates differentiation that customers reward; everything else is context. Shift resources from context to core.</p><p><b>Fowler</b> (2010): utility software must work but gives no advantage, so minimise its cost (usually buy); strategic software is a competitive edge, so build it with your best people. A common misreading is "context = unimportant": payroll is context, and it must never fail.</p>', lvl: 'core' },
      { q: 'What goes into a TCO comparison, and what do people forget?', a: '<p>Total cost of ownership (TCO) is everything an option costs over its life, not just the price tag.</p><ul><li><b>Build</b>: design, build, testing, security review.</li><li><b>Run</b>: infrastructure, on-call, upgrades, patching published vulnerabilities (CVEs), compliance audits, documentation, onboarding.</li><li><b>Buy/rent</b>: licence or subscription and its escalation, integration, customisation, training, admin, premium support tiers.</li><li><b>Exit</b>: data export, re-integration, parallel run.</li><li><b>Opportunity cost</b>: roadmap items not built.</li></ul><p>Forgotten most often: run cost for builds, usage growth for software as a service (SaaS), and exit cost for both.</p>', lvl: 'core' },
      { q: 'How do you use a Wardley map in this decision?', a: '<p>Start from a user need, list the components that serve it, and place each by <b>visibility</b> (y) and <b>evolution</b> (x: genesis, custom-built, product, commodity).</p><p>Sourcing follows evolution: build or experiment in genesis, build or partner in custom, buy or adopt in product, rent in commodity. Components <b>move right over time</b>, so a good "build" decision five years ago can be a bad one today. The map also shows inertia: teams protecting something that has become a commodity.</p>', lvl: 'deep' },
      { q: 'What risks come with adopting open source, and how do you assess a project?', a: '<p>Risks: <b>licence change</b> on future versions (Elastic 2021, HashiCorp Terraform to the Business Source License (BSL) in 2023, Redis 2024), <b>bus factor</b> (few maintainers), slow fixes for published vulnerabilities (<b>CVE response</b>), abandonment, and the run cost you now own.</p><p>Assess: a licence approved by the Open Source Initiative (OSI); whether a single company owns the copyright through a contributor licence agreement (CLA); foundation governance; active maintainers from several companies, release and CVE-fix cadence, and whether a fork or alternative could take over. Pin versions and scan licences in continuous integration (CI).</p>', fu: 'Is a licence like BSL or the Server Side Public License (SSPL) a problem for you as an end user? (Usually not for internal use; it targets competing hosted offerings. Have legal confirm.)', lvl: 'deep' },
      { q: 'How do you limit vendor lock-in when you do rent?', a: '<ul><li><b>Port and adapter</b>: your own interface in front of the vendor SDK; no vendor types in domain code.</li><li><b>Bounded buy</b>: the product owns one capability.</li><li><b>Data portability</b>: open formats, export API, a yearly export drill.</li><li><b>Contract</b>: price caps, termination assistance, data-return clause, notice periods.</li><li>Prefer <b>open standards</b> (OpenID Connect (OIDC) for login, OpenTelemetry, OpenFeature, SQL).</li></ul><p>Accept some lock-in deliberately: the goal is a known, affordable exit cost, not zero lock-in.</p>', lvl: 'core' },
      { q: 'Weighted decision matrices are easy to game. How do you make one trustworthy?', a: '<p>Agree <b>criteria and weights before</b> anyone scores. Score with evidence (a proof of concept (PoC) result, a quote, a reference call). Have several people score independently and discuss outliers.</p><p>Then run a <b>sensitivity check</b>: what weight change would flip the winner? If a small change flips it, it is a close call and you should say so, or use a cheap reversible option.</p>', lvl: 'deep' },
      { q: 'A SaaS bill has grown 10× with users. Do you rebuild in-house?', a: '<p>Re-run the total cost of ownership (TCO) for this software-as-a-service (SaaS) product with real numbers, including a run team, migration and parallel running. Often the first move is to <b>negotiate</b>: volume tiers, price caps, a multi-year deal. A credible, tested exit plan is the leverage.</p><p>If the curves have truly crossed, migrate behind the existing interface, starting with one segment, and keep the vendor until parity. 37signals\' cloud exit is a public example of renting reversed at scale, but it relied on an experienced operations team.</p>', lvl: 'deep' },
      { q: 'How would you present a build-vs-buy recommendation to executives?', a: '<p>One page, answer first (pyramid principle):</p><ul><li><b>Recommendation</b> in one sentence.</li><li><b>Why</b>: differentiation and time to value in business terms.</li><li><b>Cost</b>: 5-year total cost of ownership (TCO) range for the top two options, plus what the engineers will build instead.</li><li><b>Risks</b> and mitigations: lock-in, licence, vendor health.</li><li><b>Reversibility</b>: exit plan and the trigger that makes us revisit.</li><li><b>Ask</b>: budget, contract approval, a date.</li></ul><p>Keep the full matrix in the appendix.</p>', lvl: 'core' },
      { q: 'Tell me about a time you pushed back on building something in-house. (Use the Situation, Task, Action, Result (STAR) format.)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a team planned to build its own job scheduler for a data platform. <b>Task</b>: as the architect, I owned the recommendation.</p><p><b>Action</b>: I mapped it as a commodity, built a 3-year total cost of ownership (TCO) with on-call and upgrades, and ran a two-week spike with a managed workflow service and an open-source alternative. I shared the matrix with the team before scoring, so the weights were theirs.</p><p><b>Result</b>: we adopted the open-source scheduler behind a thin interface; the team shipped the two product features it had planned to delay, and the architecture decision record (ADR) set a review at 10× job volume.</p>', lvl: 'core' },
      { q: 'When is building the right answer even though a product exists?', a: '<ul><li>It is your <b>differentiator</b> and products only cover the generic part.</li><li>Products cannot meet a hard constraint (latency, offline use, residency, scale) and will not soon.</li><li>At your scale the run team is <b>cheaper than the usage-based bill</b>, and you have the skills.</li><li>Integration cost exceeds build cost because your domain is unusual.</li></ul><p>Even then, build the narrow differentiating part and rent the rest.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Python: 5-year TCO and NPV for each option', lang: 'python',
        code: `# Discounted 5-year cost per option. Python 3.11+, no dependencies.
from dataclasses import dataclass

@dataclass
class Option:
    name: str
    upfront: float              # build cost or integration + setup
    run_per_year: float         # people + infra you pay regardless of users
    per_user_month: float = 0   # subscription or per-user infra
    exit_cost: float = 0        # cost to leave at end of horizon (optional)

def npv_cost(o: Option, users: int, growth: float, years=5, rate=0.08) -> float:
    total = o.upfront
    for y in range(1, years + 1):
        u = users * (1 + growth) ** (y - 1)
        cash = o.run_per_year + o.per_user_month * 12 * u
        total += cash / (1 + rate) ** y           # discount future spend
    return total + o.exit_cost / (1 + rate) ** years

def break_even_year(a: Option, b: Option, users, growth, years=5):
    ca, cb = a.upfront, b.upfront
    for y in range(1, years + 1):
        u = users * (1 + growth) ** (y - 1)
        ca += a.run_per_year + a.per_user_month * 12 * u
        cb += b.run_per_year + b.per_user_month * 12 * u
        if ca <= cb:
            return y
    return None

eng = 180_000
options = [
    Option("build", upfront=4 * eng * 0.5, run_per_year=1.5 * eng, per_user_month=1),
    Option("saas",  upfront=eng / 3, run_per_year=0.25 * eng, per_user_month=12,
           exit_cost=2 * eng / 4),
    Option("oss",   upfront=4 * eng * 0.15, run_per_year=1.2 * eng, per_user_month=1),
]
for o in options:
    print(f"{o.name:5} NPV 5y: \${npv_cost(o, 3_000, 0.40):,.0f}")
print("build beats saas in year", break_even_year(options[0], options[1], 3_000, 0.40))`,
        note: 'Discounting matters when one option is front-loaded (build) and the other spreads cost over time (SaaS). Add the exit cost so a cheap but sticky option does not look free.'
      },
      {
        title: 'ADR + weighted scoring config (YAML, kept in the repo)', lang: 'yaml',
        code: `# docs/adr/0042-feature-flags.yaml  (Nygard ADR fields + a scored matrix)
id: ADR-0042
title: Rent feature flags behind our own FeatureFlags interface
status: accepted            # proposed | accepted | superseded by ADR-xxxx
date: 2026-03-02
context: >
  Gradual rollouts and kill switches for 40 services. Not a differentiator
  (core vs context). Wardley stage: product/commodity. Launch in 1 quarter.
criteria:                   # weights agreed BEFORE scoring (1-5)
  time_to_value: 4
  tco_5y: 3
  control: 2
  lock_in: 3
  ops_burden: 4
  strategic_fit: 4
options:                    # scores 1-5, with evidence links
  build: { time_to_value: 1, tco_5y: 2, control: 5, lock_in: 4, ops_burden: 1, strategic_fit: 1 }
  saas:  { time_to_value: 5, tco_5y: 4, control: 2, lock_in: 2, ops_burden: 5, strategic_fit: 4 }
  oss:   { time_to_value: 3, tco_5y: 4, control: 4, lock_in: 4, ops_burden: 2, strategic_fit: 4 }
decision: saas
consequences:
  - Flag SDK only behind com.acme.flags.FeatureFlags (no vendor types elsewhere)
  - Per-seat cost grows with engineers; budgeted in FinOps forecast
exit_plan:
  fallback: self-hosted OSS adapter (OpenFeature provider)
  data_export: nightly flag definitions to git as JSON
  est_cost_usd: 45000
  last_drill: 2026-02-20
review_triggers:
  - renewal price increase > 15%
  - flag evaluations > 50k/s or offline evaluation needed`,
        note: 'Nygard\'s ADR (2011) has title, status, context, decision and consequences. Adding the scored matrix and the exit plan keeps the evidence next to the decision, and CI can recompute the weighted totals.'
      },
      {
        title: 'Java 21 / Spring Boot 3: port + adapter around a vendor SDK', lang: 'java',
        code: `// Domain code depends only on this port. No vendor types leak past the adapter.
public interface FeatureFlags {
  boolean isEnabled(String flag, String userId, boolean fallback);
}

// Adapter 1: rented SaaS (LaunchDarkly Java server SDK v7)
@Component @ConditionalOnProperty(name = "flags.provider", havingValue = "launchdarkly")
class LaunchDarklyFlags implements FeatureFlags, AutoCloseable {
  private final LDClient client;
  LaunchDarklyFlags(@Value("\${flags.sdk-key}") String key) { this.client = new LDClient(key); }

  public boolean isEnabled(String flag, String userId, boolean fallback) {
    return client.boolVariation(flag, LDContext.create(userId), fallback);
  }
  public void close() throws IOException { client.close(); }
}

// Adapter 2: the exit plan, a simple Postgres-backed implementation
@Component @ConditionalOnProperty(name = "flags.provider", havingValue = "db")
class DbFlags implements FeatureFlags {
  private final JdbcClient jdbc;
  DbFlags(JdbcClient jdbc) { this.jdbc = jdbc; }

  public boolean isEnabled(String flag, String userId, boolean fallback) {
    return jdbc.sql("""
        SELECT enabled AND (abs(hashtext(:u)) % 100) < rollout_pct
          FROM feature_flag WHERE name = :f""")
      .param("u", userId).param("f", flag)
      .query(Boolean.class).optional().orElse(fallback);
  }
}

// Usage: if (flags.isEnabled("new-checkout", user.id(), false)) { ... }`,
        note: 'Switching supplier is a config change plus one new adapter, and a contract test suite runs against every adapter. The CNCF OpenFeature API standardises this port across vendors; you can implement it instead of writing your own interface.'
      }
    ],

    related: ['finops', 'risk-management', 'okrs-to-nfrs', 'stakeholder-communication', 'rfcs-adrs', 'sd:llm-gateway']
  });
})();







































































































































































































































































































































































































