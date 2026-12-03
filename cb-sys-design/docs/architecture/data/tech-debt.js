(function () {
  /* Shared 12-month capacity model (26 two-week sprints). Used by the calculator outputs.
     interest = % of team time lost to debt (slower changes, rework, incidents, workarounds).
     Without paydown, interest drifts up by `growth` points per sprint (debt compounds).
     With paydown, the allocated time removes `red` points per sprint, down to a 5% floor (some friction never goes away). */
  function sim(v) {
    const SPR = 26, floor = 5;
    let iNo = v.interest, iYes = v.interest, cNo = 0, cYes = 0, breakEven = null;
    const rows = [];
    for (let s = 1; s <= SPR; s++) {
      const fNo = v.team * Math.max(0, 1 - iNo / 100);
      const fYes = v.team * Math.max(0, 1 - iYes / 100 - v.alloc / 100);
      cNo += fNo; cYes += fYes;
      if (breakEven === null && cYes >= cNo && s > 1) breakEven = s;
      rows.push({ s, fNo, fYes, cNo, cYes, iNo, iYes });
      iNo = Math.min(80, iNo + v.growth);
      iYes = v.alloc > 0 ? Math.max(floor, iYes + v.growth - v.red * v.alloc / 20) : Math.min(80, iYes + v.growth);
    }
    return { rows, cNo, cYes, breakEven, last: rows[SPR - 1] };
  }
  const pm = (x) => x.toFixed(1) + ' eng-sprints';

  SD.register({
    slug: 'tech-debt',
    domain: 9,
    title: 'Technical Debt Management',
    examples: 'Fowler quadrant, hotspots',
    tagline: 'Technical debt is the extra work that old shortcuts add to every later change. Debt is fine. <b>Interest you never measure</b> is not. Find where it hurts (hotspots), put a price on it in time, and pay it down <b>steadily</b> where the code changes most.',
    tldr: {
      problem: 'Every codebase contains shortcuts. Over time they make the code more expensive to change: features take longer, incidents (production failures) rise, and good engineers leave. Teams complain about "technical debt" (tech debt), but cannot say how much there is, where it is, or what fixing it would buy. So product managers, who decide what the team builds next, keep saying no.',
      idea: 'Treat debt like a loan. The <b>principal</b> is the one-off cost to fix it. The <b>interest</b> is the extra time you pay every time you work near it. Find the debt that charges interest with <b>hotspot analysis</b>: look for files that are both changed often and complex. Write each item in a <b>debt register</b> (a shared list). Rank the items by <b>cost of delay</b>: what each week of not fixing it costs. Pay for the work with a <b>steady share of team time</b>, tied to the features that touch the same code.',
      insight: 'Most debt never needs paying: code that nobody touches charges no interest. The skill is <b>not</b> "clean everything". It is showing that a <b>small part of the code</b> takes most of the change effort, and making that part cheap to change. Speak in <b>lead time</b> (how long a change takes from start to production) and incidents, not in "code smells".',
      numbers: [
        { v: '13.5 h/wk', l: 'developer-estimated time on tech debt, of a 41.1 h week (Stripe survey, 2018)' },
        { v: '124%', l: 'longer time-in-development for low-health code (Tornhill &amp; Borg, 39 codebases, 2022)' },
        { v: '15–25%', l: 'continuous capacity for debt work (rule of thumb; Shopify wrote about 25%)' }
      ]
    },

    intro: {
      what: 'Software is never finished. A team changes the same code again and again: new features, bug fixes, new rules. Every change costs time. Sometimes the team takes a <b>shortcut</b> to ship sooner, for example hard-coding a value or skipping tests. And sometimes a design that was right two years ago no longer fits what the product has become.<br><br><b>Technical debt</b> is the <b>extra cost of change</b> that this leaves behind: code, design or infrastructure that no longer fits what you now know. The name comes from money. The <b>principal</b> is the one-off effort to fix the problem. The <b>interest</b> is the extra effort you pay every time you work in or around it: the change takes longer, breaks something nearby, or needs the one person who understands it.<br><br>The key fact: <b>interest is only charged when you touch the code.</b> An ugly module that nobody has changed in two years costs almost nothing. A messy module that changes every week costs you every week. So you look for <b>hotspots</b>: files that have both high <b>churn</b> (they change often) and high <b>complexity</b> (they are hard to understand). The version-control history (git) tells you the churn for free.<br><br>Next, make the debt <b>visible</b>. A <b>debt register</b> is a shared list of known debt items. Each entry says what the item costs per sprint (a sprint is a fixed work period, usually two weeks), what it costs to fix, and who owns it. To pick what to fix first, use <b>cost of delay</b>: the value lost for every week you wait. Dividing it by the size of the job gives a score called <b>WSJF</b>, weighted shortest job first. The highest score goes first.<br><br>Then <b>pay steadily</b>. A common rule of thumb is to keep 15–25% of the team\'s time for debt work, every sprint, plus the <b>boy-scout rule</b>: leave any code you touch a little cleaner than you found it. And stop new debt at the door with a <b>quality gate</b>: an automatic check that blocks a change if it makes the new code worse.<br><br><b>Why it matters.</b> Unmanaged debt slows delivery a little more each sprint, until the team asks to throw everything away and start again. That is the most expensive answer. Managed debt is an ordinary cost that the people who fund the work can see, compare with features and agree to.',
      analogy: {
        icon: '💳',
        title: 'A credit card for software',
        text: 'Borrowing can be smart: you buy now and pay later, like shipping a quick design to hit a launch date. But every month the balance charges <b>interest</b>. In software, every change near that code takes longer. Pay a little each month and the card is a useful tool. Ignore it and the minimum payment eats your salary. The analogy breaks in one place: software debt sends no monthly statement, so you have to <b>measure the interest yourself</b>.'
      },
      problem: 'A checkout team of <b>8 engineers</b> ships fast for two years. Now every small change to pricing takes two weeks, breaks something in tax, and needs the one engineer who understands the code. The product manager (PM) asks why everything is slow. The engineers answer "tech debt" and ask for a rewrite. Nobody can say what the debt costs or where to start.<br><br>Put numbers on it. Suppose the team loses <b>30%</b> of its time to debt. That is 2.4 of the 8 engineers, every sprint. Suppose the loss grows by half a percentage point each sprint when nobody acts. After a year (26 two-week sprints) the loss is about <b>43%</b>, and only 4.6 engineers\' worth of feature work is left per sprint.<br><br>Now suppose the team spends 20% of its time on the worst code, and that removes 1.5 points of loss per sprint. Over the first year the two paths deliver almost the same amount of feature work (130.0 engineer-sprints with paydown, 132.6 without). But at the end of the year the paying team loses only <b>5%</b> and delivers <b>6.0</b> engineers\' worth per sprint, against 4.6. The second year is far better.<br><br>The question this page answers: <b>which debt is worth paying, how do you prove it, and how much time should it get?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Features only, clean up later',
          text: 'Every sprint is 100% features. Shortcuts are taken to hit dates, with a promise to <b>"clean it up later"</b>. Later never comes, because the next feature is always more urgent. <b>This works for the first months</b>, while the code is small. It stops working once most changes land on code that earlier shortcuts made hard to change.',
          scene: {
            nodes: [
              { id: 'pm', label: 'Product', sub: 'next feature', kind: 'person', at: [70, 0] },
              { id: 'team', label: 'Team', sub: '100% features', kind: 'team', at: [210, 0] },
              { id: 'code', label: 'Codebase', sub: 'shortcuts pile up', kind: 'service', at: [350, 0] },
              { id: 'prod', label: 'Release', sub: 'on time', kind: 'client', at: [350, 110] }
            ],
            edges: [{ from: 'pm', to: 'team' }, { from: 'team', to: 'code' }, { from: 'code', to: 'prod' }],
            flow: ['pm>team', 'team>code', 'code>prod'],
            ok: ['prod']
          }
        },
        {
          stage: 'breaks',
          title: 'The interest comes due',
          text: 'A year on, each change touches tangled code. Lead time (the time from starting a change to having it in production) doubles. Releases break things. Engineers spend a <b>third of their week</b> working around old decisions. The team asks for a rewrite, and the product manager hears "stop shipping for six months". <b>This is the problem:</b> the interest is real, but nobody has measured it, so nobody can agree what to do.',
          scene: {
            nodes: [
              { id: 'pm', label: 'Product', sub: 'why so slow?', kind: 'person', at: [70, 0] },
              { id: 'team', label: 'Team', sub: '⅓ time lost', kind: 'team', at: [210, 0] },
              { id: 'code', label: 'Codebase', sub: 'tangled', kind: 'service', at: [350, 0] },
              { id: 'prod', label: 'Release', sub: 'late + incidents', kind: 'client', at: [350, 110] },
              { id: 'rw', label: 'Rewrite?', sub: '6 months, no value', kind: 'policy', at: [210, 110] }
            ],
            edges: [{ from: 'pm', to: 'team' }, { from: 'team', to: 'code' }, { from: 'code', to: 'prod' }, { from: 'team', to: 'rw' }],
            flow: ['pm>team', 'team>code', 'code>prod', 'team>rw'],
            err: ['prod', 'code'], warn: ['team', 'rw'],
            badges: { code: ['interest', 'err'], prod: ['lead time ×2', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Measure, rank, pay steadily',
          text: 'The team reads its git history to find <b>hotspots</b>: the few modules that are both complex and changed all the time. They write them in a <b>debt register</b> with the delay each one causes, agree a <b>steady 20%</b> of team time with the product manager, and fix hotspots as part of the features that touch them. <b>This is the fix because</b> the time goes only where interest is actually paid, and the result shows up as shorter lead time. <b>Choose otherwise</b> for code that rarely changes: leave it alone, even if it is ugly.',
          scene: {
            nodes: [
              { id: 'pm', label: 'Product', sub: 'agrees 20%', kind: 'person', at: [70, 0] },
              { id: 'team', label: 'Team', sub: '80/20 split', kind: 'team', at: [210, 0] },
              { id: 'code', label: 'Codebase', sub: 'hotspots fixed', kind: 'service', at: [350, 0] },
              { id: 'prod', label: 'Release', sub: 'faster again', kind: 'client', at: [350, 110] },
              { id: 'reg', label: 'Debt register', sub: 'ranked by delay', kind: 'store', at: [70, 110] },
              { id: 'hot', label: 'Hotspots', sub: 'churn × complexity', kind: 'compute', at: [210, 110] }
            ],
            edges: [{ from: 'pm', to: 'team' }, { from: 'team', to: 'code' }, { from: 'code', to: 'prod' }, { from: 'code', to: 'hot' }, { from: 'hot', to: 'reg' }, { from: 'reg', to: 'pm' }],
            flow: ['code>hot', 'hot>reg', 'reg>pm', 'pm>team', 'team>code', 'code>prod'],
            ok: ['prod', 'code', 'reg'],
            badges: { prod: ['lead time ↓', 'ok'] }
          }
        }
      ],
      usedBy: ['Shopify (a standing share of time for debt)', 'CodeScene and SonarQube users (hotspots, debt ratio)', 'Google (DevOps Research and Assessment, known as DORA: research on delivery performance)', 'Organisations using the Scaled Agile Framework, SAFe (supporting work ranked by WSJF)', 'Any team with a "boy scout rule" in its working agreement'],
      whenToUse: [
        'Delivery is slowing and engineers blame the code, but nobody can say where or by how much',
        'You need to win time for refactoring from a product manager or an executive',
        'You are deciding whether to rewrite, strangle or keep improving a legacy system'
      ],
      whenNot: [
        'The code is stable and rarely changed: low interest, leave it (even if it is ugly)',
        'The real problem is unclear requirements or team structure: see <a href="socio-technical-laws.html">Socio-technical laws</a>',
        'A whole system must be replaced piece by piece: see <a href="strangler-fig.html">Strangler fig</a> (replace an old system one slice at a time) for the migration itself'
      ],
      glossary: [
        { term: 'Technical debt', def: 'The extra cost of every future change, caused by code, design or infrastructure that no longer fits what you now know.' },
        { term: 'Principal', def: 'The one-off effort to fix a piece of debt (refactor, upgrade, write the tests).' },
        { term: 'Interest', def: 'The recurring extra effort you pay every time you work in or around the debt.' },
        { term: 'Refactoring', def: 'Changing the structure of code without changing what it does, so that it is easier to work with.' },
        { term: 'Hotspot', def: 'A file or module with both high change frequency and high complexity: the place where interest is paid most often.' },
        { term: 'Churn', def: 'How often (commits) or how much (lines added and deleted) a file changes over a period.' },
        { term: 'Complexity', def: 'How hard code is to understand and change, for example the number of branches and nesting levels.' },
        { term: 'Sprint', def: 'A fixed work period, usually two weeks, in which a team plans and delivers a set of work.' },
        { term: 'Lead time for changes', def: 'The time from starting (or committing) a change until it runs in production. Shorter is better.' },
        { term: 'Change failure rate', def: 'The share of releases that cause a failure in production and need a fix or a rollback. Lower is better.' },
        { term: 'DORA metrics', def: 'Delivery measures from the DevOps Research and Assessment (DORA) programme, including lead time for changes and change failure rate.' },
        { term: 'Debt register', def: 'A shared list of known debt items with owner, impact, estimated principal and interest, and status.' },
        { term: 'Cost of delay', def: 'The value lost per unit of time by not doing something now. Reinertsen calls it the key number for setting priorities.' },
        { term: 'WSJF', def: 'Weighted Shortest Job First: cost of delay divided by job size. The highest score goes first.' },
        { term: 'Boy-scout rule', def: 'Leave any code you touch a little cleaner than you found it.' },
        { term: 'Quality gate', def: 'An automatic check in the build pipeline that blocks a change when it breaks a rule, for example when new code lowers test coverage.' },
        { term: 'CI', def: 'Continuous integration: every change is built and tested automatically before it is merged.' },
        { term: 'Static analysis', def: 'A tool (such as SonarQube) that reads code without running it and reports likely problems.' },
        { term: 'SQALE', def: 'Software Quality Assessment based on Lifecycle Expectations: a method that measures debt as the cost to repair the code. SonarQube builds on it.' },
        { term: 'Technical debt ratio', def: 'SonarQube\'s repair (remediation) cost divided by the estimated cost to develop the code (default 30 min per line).' },
        { term: 'Fowler\'s debt quadrant', def: 'Martin Fowler\'s two questions about a piece of debt: was it deliberate or inadvertent (by accident), and was it prudent (thought through) or reckless?' },
        { term: 'Strangler fig', def: 'Replacing an old system one slice at a time behind a common entry point, instead of rewriting it all at once.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Make interest visible</b>: measure the time lost (lead time, rework, incidents), not just code smells (signs of poor code)',
        '<b>Target hotspots</b>: pay debt where frequent change and complexity meet; ignore cold code (code that rarely changes)',
        '<b>Keep a register</b>: every known debt item has an owner, impact, estimate and a review date',
        '<b>Rank by value</b>: cost of delay ÷ size (the WSJF score), not by who complains loudest',
        '<b>Fund it continuously</b>: a steady capacity share plus fixes tied to the features that touch the code',
        '<b>Stop new debt at the door</b>: quality gates on <i>new</i> code, architecture rules checked in continuous integration (CI), and an architecture decision record (ADR) for every deliberate shortcut'
      ],
      nonFunctional: [
        'Lead time for changes in the top-10 hotspots falls from one quarter to the next',
        'Change failure rate ≤ 15% (the range DORA reports for high-performing teams)',
        'SonarQube maintainability rating A on new code (debt ratio ≤ 5%)',
        'Developer survey: "the code slows me down" score improving each quarter',
        '100% of deliberate shortcuts recorded with a payback trigger (the event that means "fix it now")',
        'Debt share of capacity stable (for example 15–25%), not 0% then 100%'
      ],
      outOfScope: [
        '<b>Big-bang rewrite</b> (throw it all away and start again) as the default answer to slowness',
        '<b>Debt as a dumping ground</b>: calling bugs, missing features or bad process "tech debt"',
        '<b>Clean everything</b>: refactoring stable code nobody changes',
        '<b>Hidden debt work</b>: engineers fixing things without telling anyone, so nobody sees the cost or the benefit',
        '<b>Metric worship</b>: chasing a SonarQube grade while lead time does not move'
      ]
    },

    calculator: {
      intro: 'This compares one year of work for the same team on two paths: <b>ignore the debt</b>, or <b>set aside a share of time to pay it down</b>. A year is 26 two-week sprints. "Interest" is the share of team time lost to debt. If ignored, it grows a little each sprint. Paying down costs time now and removes interest every sprint. Look at two things: the <b>break-even</b> (when the paying team has caught up) and the <b>feature work per sprint at month 12</b> (the speed each path carries into the next year). With the starting values the two yearly totals are almost equal, but the year-end speed is 6.0 against 4.6 engineers. Try raising "Loss removed per sprint", which stands for better-targeted work, and watch the break-even move earlier.',
      inputs: [
        { id: 'team', label: 'Engineers on the team', help: 'How many engineers work on this codebase.', min: 2, max: 50, value: 8 },
        { id: 'interest', label: 'Time lost to debt today (the interest)', help: 'The share of team time that goes to slow changes, rework, incidents and workarounds caused by debt. Lower is better.', min: 5, max: 60, value: 30, unit: '%' },
        { id: 'growth', label: 'Growth of that loss per sprint if ignored', help: 'Percentage points added every sprint when nobody pays debt down. At 0.5, a loss of 30% becomes 30.5% after one sprint.', min: 0, max: 2, step: 0.1, value: 0.5, unit: 'pts' },
        { id: 'alloc', label: 'Team time set aside for paying debt down', help: 'The share of every sprint spent on fixing debt and not on features. It costs feature work now and buys speed later.', min: 0, max: 40, step: 5, value: 20, unit: '%' },
        { id: 'red', label: 'Loss removed per sprint when 20% is set aside', help: 'Percentage points of lost time that one sprint of debt work removes, at a 20% share. It scales with the share: at 10% it removes half as much. Work aimed at hotspots removes more. Higher is better.', min: 0, max: 4, step: 0.25, value: 1.5, unit: 'pts' }
      ],
      outputs: [
        { label: 'Feature work in 12 months · no paydown', help: 'Total feature work over the year if no time goes to debt. One engineer-sprint (eng-sprint) is one engineer working for one sprint. Higher is better.', f: (v) => pm(sim(v).cNo) },
        { label: 'Feature work in 12 months · with paydown', help: 'Total feature work over the year when the chosen share goes to debt. Higher is better.', f: (v) => pm(sim(v).cYes) },
        { label: 'Difference after 12 months', help: 'Positive means paying debt gave more feature work within the year. A small negative value can still be a good deal: check the year-end speed in the last row.', f: (v) => { const r = sim(v); const d = (r.cYes - r.cNo) / r.cNo * 100; return (d >= 0 ? '+' : '') + d.toFixed(1) + '% feature work'; } },
        { label: 'Break-even (total feature work catches up)', help: 'The sprint in which the total feature work with paydown catches up with the total without it. Earlier is better.', f: (v) => { const r = sim(v); if (v.alloc === 0) return 'no paydown'; return r.breakEven ? 'sprint ' + r.breakEven + ' (≈ month ' + Math.ceil(r.breakEven * 12 / 26) + ')' : 'not within 12 months'; } },
        { label: 'Time lost to debt at month 12 · no paydown vs paydown', help: 'The share of time lost to debt at the end of the year on each path. Lower is better.', f: (v) => { const r = sim(v).last; return r.iNo.toFixed(0) + '% vs ' + r.iYes.toFixed(0) + '%'; } },
        { label: 'Feature work per sprint at month 12 · no paydown vs paydown', help: 'How many engineers\' worth of feature work one sprint delivers at the end of the year on each path. This is the speed you carry into next year. Higher is better.', f: (v) => { const r = sim(v).last; return r.fNo.toFixed(1) + ' vs ' + r.fYes.toFixed(1) + ' engineers'; } }
      ],
      note: '<b>How the numbers are worked out.</b> The model runs 26 two-week sprints. Feature work in a sprint = engineers × (1 − time lost to debt − time set aside for paydown). When debt is ignored, the loss grows by the same number of points every sprint. With paydown, each sprint removes points in proportion to the share set aside, down to a floor of 5%, because some friction never goes away. These are <em>estimates and assumptions</em>; the amount removed per sprint is your own judgement. <b>What to notice:</b> paydown <b>costs</b> feature work at first and then <b>returns</b> it, and the break-even comes sooner the better the work is aimed at hotspots. Measure your real loss with lead time per module and a developer survey, then run it again.'
    },

    api: [
      { m: 'DOC', p: 'Debt register entry', d: 'Title, type (code / architecture / test / infrastructure / documentation / dependency), Fowler quadrant, location (modules), <b>interest</b> (hours lost per sprint or incidents per quarter, with evidence), <b>principal</b> (estimated effort to fix), cost of delay, owner, payback trigger, status.' },
      { m: 'ADR', p: 'ADR: deliberate debt taken', d: 'An architecture decision record (ADR) for a shortcut taken on purpose and with thought (prudent, deliberate debt): what the shortcut is, why now (deadline, learning), the expected interest, <b>the payback trigger</b> ("before the second customer", "by the third quarter (Q3)") and who owns the repayment.' },
      { m: 'POLICY', p: 'Capacity allocation agreement', d: 'Agreed with product: for example 20% of each sprint for register items, plus the boy-scout rule on any file touched. It also says how items are chosen (WSJF score) and how results are reported (lead time, incidents).' },
      { m: 'YAML', p: 'Quality gate (CI)', d: 'Block the merge when <b>new code</b> is harder to maintain, adds critical issues or lowers test coverage. The gate judges new code only, not the total for the old code, so it is fair and can be passed.' },
      { m: 'DOC', p: 'Debt health report (quarterly)', d: 'One page for leadership: top hotspots and their trend, lead time and change failure rate per area, survey score, items paid and the measured effect, next quarter\'s ask.' },
      { m: 'SQL', p: 'Prioritisation query', d: 'Rank open register items by cost of delay ÷ principal (the WSJF score), raised for hotspots and security exposure. The result feeds sprint planning.' }
    ],

    dataModel: [
      { name: 'debt_item', store: 'Postgres (debt register)', fields: [['id', 'bigint', 'pk'], ['title', 'text'], ['kind', 'code|arch|test|infra|docs|dependency', 'idx'], ['quadrant', 'prudent/reckless × deliberate/inadvertent'], ['module', 'text', 'idx'], ['interest_hours_per_sprint', 'numeric'], ['principal_days', 'numeric'], ['cost_of_delay', 'numeric'], ['owner_team', 'text', 'fk'], ['payback_trigger', 'text'], ['status', 'open|planned|paid|accepted', 'idx']], note: '<code>accepted</code> means "we decided to live with it" and is a valid outcome for cold code.' },
      { name: 'module_hotspot', store: 'Postgres (refreshed nightly from git)', fields: [['repo', 'text', 'pk'], ['path', 'text', 'pk'], ['commits_90d', 'int'], ['authors_90d', 'int'], ['loc', 'int'], ['complexity', 'numeric'], ['hotspot_score', 'numeric', 'idx'], ['computed_at', 'timestamptz']], note: 'Score = normalised churn × normalised complexity. Many authors on a hotspot also signals coordination cost.' },
      { name: 'delivery_metric', store: 'Postgres / metrics warehouse', fields: [['team', 'text', 'pk'], ['area', 'text', 'pk'], ['week', 'date', 'pk'], ['lead_time_p50_h', 'numeric'], ['change_failure_rate', 'numeric'], ['deploys', 'int'], ['survey_slowdown_score', 'numeric']], note: 'The before/after evidence that paydown worked, by area.' }
    ],

    architecture: {
      title: 'The debt management loop: measure → register → rank → fund → prevent',
      nodes: [
        { id: 'dev', label: 'Development team', sub: 'features + paydown', kind: 'team', wide: [90, 110], tall: [70, 0], tip: 'Spends an agreed share of capacity on register items, and applies the boy-scout rule to any code it touches.' },
        { id: 'ci', label: 'CI quality gate', sub: 'new code only', kind: 'policy', wide: [280, 55], tall: [210, 0], tip: 'A continuous integration (CI) check that blocks any change that adds new debt: maintainability of new code, test coverage, and architecture rules (written as tests with a library such as ArchUnit).' },
        { id: 'code', label: 'Codebase', sub: 'modules', kind: 'service', wide: [470, 55], tall: [350, 0], tip: 'Where the debt lives: code, architecture, tests, infrastructure, documentation and dependencies.' },
        { id: 'dora', label: 'DORA metrics', sub: 'lead time · failure rate', kind: 'compute', wide: [660, 55], tall: [70, 105], tip: 'DevOps Research and Assessment (DORA) measures, per area: lead time for changes and change failure rate. These are the symptoms of interest that the business can see.' },
        { id: 'lead', label: 'Engineering leaders', sub: 'quarterly review', kind: 'person', wide: [850, 55], tall: [70, 210], tip: 'Sees trends, not file names. Backs the capacity agreement when deadlines press.' },
        { id: 'sonar', label: 'Static analysis', sub: 'SonarQube · SQALE', kind: 'compute', wide: [280, 165], tall: [210, 105], tip: 'A tool that reads the code and estimates the repair (remediation) cost and the technical debt ratio, using the SQALE (Software Quality Assessment based on Lifecycle Expectations) method. Good at debt inside a file. Blind to architecture, and blind to which code actually changes.' },
        { id: 'git', label: 'Git history', sub: 'churn per file', kind: 'store', wide: [470, 165], tall: [350, 105], tip: 'Every commit records how the team really works: what changes, how often, by whom, and together with what.' },
        { id: 'hot', label: 'Hotspot analysis', sub: 'churn × complexity', kind: 'ml', wide: [660, 165], tall: [350, 210], tip: 'Tornhill\'s method: rank files by change frequency (churn) × complexity. A small part of the code usually takes most of the changes.' },
        { id: 'reg', label: 'Debt register', sub: 'interest · principal', kind: 'store', wide: [660, 275], tall: [210, 315], tip: 'One list, visible to product: what the debt is, what it costs per sprint, what it costs to fix, who owns it.' },
        { id: 'pm', label: 'Product manager', sub: 'owns the roadmap', kind: 'person', wide: [850, 165], tall: [70, 315], tip: 'Agrees capacity when debt is framed as speed, risk and cost: "checkout changes take 2× longer".' },
        { id: 'prio', label: 'Prioritise', sub: 'WSJF · cost of delay', kind: 'policy', wide: [470, 275], tall: [210, 420], tip: 'Rank by cost of delay ÷ size (the WSJF score). Hotspots and security exposure raise the cost of delay; cold code rarely ranks high enough.' },
        { id: 'plan', label: 'Sprint plan', sub: '~20% capacity', kind: 'policy', wide: [280, 275], tall: [70, 420], tip: 'How debt work gets time: a steady share every sprint, the boy-scout rule, fixes tied to features, or an occasional sprint spent only on debt.' }
      ],
      edges: [
        { from: 'dev', to: 'ci' },
        { from: 'ci', to: 'code' },
        { from: 'ci', to: 'sonar' },
        { from: 'code', to: 'git' },
        { from: 'code', to: 'dora' },
        { from: 'git', to: 'hot' },
        { from: 'sonar', to: 'reg' },
        { from: 'hot', to: 'reg' },
        { from: 'dora', to: 'lead' },
        { from: 'lead', to: 'pm' },
        { from: 'reg', to: 'prio' },
        { from: 'pm', to: 'prio' },
        { from: 'prio', to: 'plan' },
        { from: 'plan', to: 'dev', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'find', title: 'Finding the debt that actually costs you', tone: 'info',
        steps: [
          { text: 'One large application (a monolith) of 400,000 lines. The static analysis tool SonarQube reports <b>thousands</b> of issues and weeks of repair work. Where do you start? <b>Starting from the total is the mistake:</b> it treats every issue as equally costly, and most of them cost nothing.', status: 'problem', nodes: ['code', 'sonar'], flow: ['ci>sonar'], badges: { sonar: ['weeks of issues', 'warn'] } },
          { text: 'Read the <b>git history</b>: count the commits per file over the last 6–12 months. Most files barely change. A handful change every week.', status: 'correct', flow: ['code>git'], badges: { git: 'commits per file' } },
          { text: 'Combine that change count (churn) with complexity. The files that score high on both are the <b>hotspots</b>. Typically a small share of the files carries a large share of the changes, so that is where interest is paid.', status: 'correct', flow: ['git>hot'], badges: { hot: ['top 10 files', 'warn'] } },
          { text: 'Each top hotspot gets an <b>entry in the debt register</b>, with evidence: the lead time of tickets that touch it, the bugs traced to it, and what fixing it would take.', status: 'correct', flow: ['hot>reg', 'sonar>reg'], ok: ['reg'], badges: { reg: '10 items' } },
          { text: 'And the giant old module that nobody has touched for two years? Mark it <b>accepted</b>. It is ugly, but it charges no interest. <b>Leaving it alone is the right call.</b>', status: 'correct', nodes: ['reg'], tone: 'ok', badges: { reg: ['cold = accepted', 'ok'] } },
          { text: '<b>Choose hotspots</b> to decide what to fix: they show where debt costs time. <b>Use the static-analysis total</b> only to stop new problems entering, never to pick the work. <b>Accept</b> debt in code that rarely changes.', status: 'choose', nodes: ['hot', 'sonar'], badges: { hot: ['pick work here', 'ok'] } }
        ]
      },
      {
        id: 'pm', title: 'Winning time from the product manager', tone: 'ok',
        steps: [
          { text: 'The product manager (PM) has a full roadmap. "Tech debt" means nothing to her. "<b>Checkout changes take 9 days when they should take 3</b>" does.', status: 'problem', nodes: ['pm'], badges: { pm: 'roadmap full' } },
          { text: 'Show the trend with evidence: lead time per area from the <b>DORA metrics</b> (standard delivery measures), the incidents traced to the pricing module, and the survey in which engineers rate it the worst place to work.', status: 'correct', flow: ['code>dora', 'dora>lead', 'lead>pm'], badges: { dora: 'lead time ↑' } },
          { text: 'Rank the register items by <b>cost of delay ÷ size</b> (the WSJF score). The top three sit in the code that the next two roadmap features must change, so fixing them <i>makes those features faster</i>.', status: 'correct', flow: ['reg>prio', 'pm>prio'], badges: { prio: 'ranked' } },
          { text: 'Agree <b>20% of every sprint</b>, plus "refactor what the feature touches". Promise a report after one quarter, in the PM\'s own terms: lead time and incidents.', status: 'fix', flow: ['prio>plan', 'plan>dev'], ok: ['plan', 'pm'], badges: { plan: ['20% agreed', 'ok'] } },
          { text: 'A quarter later, lead time in pricing is down and incidents have fallen. The PM now <b>defends</b> the 20% in planning meetings.', status: 'correct', flow: ['dev>ci', 'ci>code', 'code>dora'], ok: ['dora', 'pm'], tone: 'ok' },
          { text: '<b>Ask in the product manager\'s units</b> (days per change, incidents, features made faster) and promise a measured result. <b>Do not ask</b> for a "refactoring project" with no number attached: it will be refused, and fairly so.', status: 'choose', nodes: ['pm', 'reg'], badges: { pm: ['speed, not smells', 'info'] } }
        ]
      },
      {
        id: 'deadline', title: 'Taking a shortcut on purpose to hit a launch', tone: 'warn',
        steps: [
          { text: 'A partner launch is 6 weeks away. The right design, a proper configuration service for many customers (tenants), takes 10 weeks. The team chooses a <b>deliberate shortcut</b>: the settings of the one customer are written straight into the code.', status: 'tradeoff', nodes: ['dev'], warn: ['dev'], badges: { dev: ['shortcut', 'warn'] } },
          { text: 'In Fowler\'s quadrant this is <b>prudent, deliberate</b> debt: "we must ship now and deal with the consequences". It is prudent only because it is written down in a decision record (ADR), with a <b>payback trigger</b>: the event that means "fix it now".', status: 'correct', flow: ['dev>ci'], badges: { ci: 'recorded exception' } },
          { text: 'The register entry says: <b>pay back before customer number 2</b>, estimate 3 weeks, owner: platform team. Interest so far: zero, because nobody is changing that code.', status: 'correct', nodes: ['reg'], ok: ['reg'], badges: { reg: 'trigger: tenant #2' } },
          { text: 'Sales signs customer number 2. The trigger fires, the item jumps to the top of the ranking, and the fix ships <b>before</b> the hard-coded settings are copied for each new customer.', status: 'correct', flow: ['reg>prio', 'prio>plan', 'plan>dev'], ok: ['dev'], tone: 'ok' },
          { text: '<b>Taking debt on purpose is right</b> when there is a real deadline, a written record, a payback trigger and an owner. <b>It is wrong</b> when nobody writes it down: then it is reckless debt, and you find it again only when it hurts.', status: 'choose', nodes: ['reg', 'dev'], badges: { reg: ['written + trigger', 'ok'] } }
        ]
      },
      {
        id: 'spiral', title: 'What goes wrong: hidden debt, then a full rewrite', tone: 'err',
        steps: [
          { text: 'There is no register and no agreed time for debt. Engineers fix things quietly, so the cost stays invisible. The time lost to debt climbs past <b>40% of the team\'s capacity</b>.', status: 'wrong', nodes: ['code', 'dev'], err: ['code'], badges: { code: ['interest 40%', 'err'] }, tone: 'err' },
          { text: 'Incidents rise, more releases fail, and two senior engineers leave. Leadership sees missed dates, not their cause.', status: 'problem', flow: ['code>dora', 'dora>lead'], err: ['dora', 'lead'], badges: { lead: ['dates missed', 'err'] } },
          { text: 'The team proposes a <b>full rewrite</b>. Joel Spolsky warned against this in 2000: Netscape\'s rewrite took about three years while competitors moved on. The old code holds years of bug fixes that nobody wrote down. <b>As a default answer, this is wrong.</b>', status: 'wrong', nodes: ['plan'], warn: ['plan'], badges: { plan: ['rewrite?', 'warn'] } },
          { text: '<b>The way out:</b> stop new debt with a <b>quality gate</b>, make the register visible, and replace the worst hotspot piece by piece (the strangler fig approach) while features keep shipping.', status: 'fix', flow: ['ci>code', 'hot>reg', 'reg>prio', 'prio>plan'], ok: ['ci', 'reg'], tone: 'ok' },
          { text: '<b>Never keep debt work hidden</b>, and never answer slowness with a full rewrite by default. <b>Choose a rewrite</b> only when the platform has truly reached the end of its life, and even then replace it one slice at a time.', status: 'choose', nodes: ['reg', 'plan'], badges: { plan: ['slices, not big bang', 'info'] } }
        ]
      },
      {
        id: 'scale', title: 'Thirty teams sharing one platform', tone: 'warn',
        steps: [
          { text: '30 teams, 200 services. Each team has its own list of local debt. But the worst debt is <b>shared</b>: an old framework version on 120 services, and a circular dependency in the core library (two parts that each need the other).', status: 'problem', nodes: ['code'], warn: ['code'], badges: { code: ['dependency debt', 'warn'] } },
          { text: 'Debt in architecture and in dependencies needs <b>one central view</b>: a single register, hotspots per repository, and the framework version tracked like a risk.', status: 'fix', flow: ['code>git', 'git>hot', 'hot>reg'], badges: { reg: 'whole organisation' } },
          { text: 'Pay for it twice. Each team keeps its <b>own share</b> of time for local debt. The platform group runs a campaign for the shared items, with automated upgrades and scripts that rewrite code (codemods).', status: 'fix', flow: ['reg>prio', 'prio>plan', 'plan>dev'], ok: ['plan'] },
          { text: 'Rules in continuous integration, written with the <b>ArchUnit</b> library, forbid new circular dependencies. After a published date the build fails on the old framework. Debt stops growing while it is being paid.', status: 'correct', flow: ['dev>ci', 'ci>code'], ok: ['ci', 'code'], tone: 'ok', badges: { ci: ['no new cycles', 'ok'] } },
          { text: '<b>Local debt</b>: leave it to each team and its own share of time. <b>Shared debt</b> (framework versions, core libraries): choose a central register and a platform campaign, because no single team can fix it. <b>Anything that must not grow back</b>: enforce it with an automatic rule.', status: 'choose', nodes: ['reg', 'ci'], badges: { reg: ['shared = central', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Ask one question about each piece of debt: <b>how often do we change this code?</b> The answer decides what to do. One team normally uses several of the choices below.', status: 'choose', flow: ['code>git', 'git>hot'], badges: { hot: ['how often?', 'info'] } },
          { text: '<b>Changed often and complex (a hotspot)</b>: pay it down now. Use a steady share of every sprint (15–25% is the rule of thumb) and refactor the code that the next feature touches.', status: 'correct', flow: ['hot>reg', 'reg>prio', 'prio>plan', 'plan>dev'], ok: ['plan', 'reg'], badges: { plan: ['steady share', 'ok'] }, tone: 'ok' },
          { text: '<b>Rarely changed (cold code)</b>: accept it and write that down. It charges almost no interest, so time spent cleaning it is wasted.', status: 'correct', nodes: ['reg'], ok: ['reg'], badges: { reg: ['cold = accepted', 'ok'] }, tone: 'ok' },
          { text: '<b>A real deadline</b>: take a deliberate shortcut, but only with a written record, an owner and a payback trigger. You gain weeks now and owe the fix later.', status: 'tradeoff', flow: ['dev>ci'], nodes: ['reg'], badges: { reg: ['trigger set', 'info'] } },
          { text: '<b>One large item with a clear end</b> (a framework upgrade, a new build system): choose a time-boxed debt sprint or campaign. As the only method it is weak, because debt grows back between the bursts.', status: 'choose', nodes: ['plan'], badges: { plan: ['campaign', 'info'] } },
          { text: '<b>Always</b>: a quality gate on new code, and the boy-scout rule on everything you touch. They cost little and stop the debt from growing.', status: 'correct', flow: ['dev>ci', 'ci>code'], ok: ['ci'], badges: { ci: ['new code only', 'ok'] }, tone: 'ok' },
          { text: '<b>Never</b>: features only, for years; debt work that nobody can see; fixing whatever the loudest engineer dislikes; chasing a tool grade while lead time does not move; a full rewrite as the first answer.', status: 'wrong', nodes: ['code', 'plan'], err: ['code'], badges: { code: ['interest grows', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'A team loses 30% of its time to debt today. Choose how the organisation gives time to debt work, how it picks what to fix, and whether the work is visible. Then read the meters and the verdict. The first two meters compare feature output with today (100%). A long green bar is good, a short red bar is bad. The model is <em>illustrative</em>: the directions and relative sizes follow the reasoning on this page, not a benchmark.',
      meterHelp: {
        'Feature output after 6 months': 'Feature work per sprint after six months, compared with today (100%). It already has the time spent on debt work taken out. Higher is better.',
        'Feature output after 12 months': 'Feature work per sprint after a year, compared with today (100%). Higher is better. This is where paying debt down shows its return.',
        'Incident rate': 'Production failures compared with today. ×1.00 means no change. Lower is better.',
        'Team morale': 'How engineers feel about working in this code. Low morale means people start to leave. Higher is better.',
        'Predictability': 'How well estimates hold. Tangled code makes work take longer than planned. Higher is better.',
        'Product and executive trust': 'Whether the product manager and executives believe that debt work is worth paying for. Higher is better.'
      },
      controls: [
        { id: 'alloc', label: 'How debt work gets time', hint: 'How much of the team\'s time goes to paying debt down, and in what rhythm.', type: 'seg', value: 'none', options: [
          { v: 'none', l: 'None (features only)', hint: 'All time goes to features. Fastest today. The loss to debt grows every sprint.' }, { v: 'cont', l: '20% continuous', hint: 'One day in five, every sprint. Steady and easy to plan around. Costs 20% of feature work from the first day.' }, { v: 'sprints', l: 'Periodic debt sprints', hint: 'One whole sprint in five is spent on debt. The same 20%, in bursts. Good for one big item; debt grows back in between and product loses a full sprint each time.' }, { v: 'scout', l: 'Boy-scout only', hint: 'No reserved time. Engineers tidy the code they happen to touch. Well aimed and cheap, but too small to turn the trend around.' }] },
        { id: 'prio', label: 'How items are chosen', hint: 'Who or what decides which debt gets fixed first.', type: 'seg', value: 'loud', options: [
          { v: 'loud', l: 'Loudest engineer', hint: 'Fix what annoys someone most. No analysis needed. Often lands on code that rarely changes, so little time is won back.' }, { v: 'hot', l: 'Hotspots', hint: 'Fix the files that are complex and changed most often. The hours go where interest is paid. Needs a look at the git history.' }, { v: 'cod', l: 'Cost of delay (WSJF)', hint: 'Rank by cost of delay ÷ job size (weighted shortest job first). Debt competes with features on the same scale. Needs estimates for every item.' }] },
        { id: 'vis', label: 'Visibility', hint: 'Whether people outside the team can see the debt work and its results.', type: 'seg', value: 'hidden', options: [
          { v: 'hidden', l: 'Hidden (off the books)', hint: 'Engineers fix things without telling anyone. No negotiation needed. Nobody sees the benefit, so the work gets no credit and little follow-through.' }, { v: 'reg', l: 'Register + metrics', hint: 'A shared list of debt items plus lead time and incident numbers. Takes effort to keep up. Turns the same work into evidence that product can trust.' }] }
      ],
      evaluate(s) {
        const clamp = (x) => Math.max(0.03, Math.min(1, x));
        // spend = share of capacity on debt; eff = interest removed per unit spent (targeting)
        const spend = { none: 0, cont: 0.2, sprints: 0.2, scout: 0.08 }[s.alloc];
        let eff = { loud: 0.35, hot: 0.85, cod: 1 }[s.prio];
        if (s.alloc === 'scout') eff = Math.max(eff, 0.7);          // boy-scout work is, by definition, where you are changing code
        if (s.alloc === 'sprints') eff *= 0.8;                      // batch work, context lost in between
        if (s.vis === 'hidden') eff *= 0.8;                          // no evidence, no follow-through
        const i0 = 0.3, grow = 0.012;                                // 30% interest today, +1.2 pts / sprint if ignored (estimate)
        let i = i0, c6 = 0, c12 = 0;
        for (let sp = 1; sp <= 26; sp++) {
          const sprintSpend = s.alloc === 'sprints' ? (sp % 5 === 0 ? 1 : 0) : spend;
          const feat = Math.max(0, 1 - i - sprintSpend);
          if (sp > 12 && sp <= 13) c6 = feat / (1 - i0);
          if (sp === 26) c12 = feat / (1 - i0);
          i = Math.max(0.06, Math.min(0.7, i + grow - sprintSpend * eff * 0.09 * (s.alloc === 'sprints' ? 1 : 1)));
        }
        const incidents = Math.round(100 * (0.4 + i * 2.2)) / 100;                 // relative to today = 1.06 at 30%
        const morale = clamp(0.75 - i + (s.vis === 'reg' ? 0.12 : -0.05) + (s.alloc === 'none' ? -0.1 : 0.05) + (s.prio === 'loud' ? 0.03 : 0));
        const predict = clamp(0.95 - i * 1.1 - (s.alloc === 'sprints' ? 0.12 : 0) + (s.vis === 'reg' ? 0.08 : 0));
        const trust = clamp(0.35 + (s.vis === 'reg' ? 0.35 : -0.1) + (s.prio === 'cod' ? 0.2 : s.prio === 'hot' ? 0.1 : -0.1) + (c12 > 1 ? 0.1 : -0.05) - (s.alloc === 'sprints' ? 0.08 : 0));
        const pct = (x) => Math.round(x * 100) + '%';
        const metrics = [
          { k: 'Feature output after 6 months', v: pct(c6) + ' of today', s: clamp(c6 - 0.3), hint: 'time lost to debt at 12 months: ' + Math.round(i * 100) + '%' },
          { k: 'Feature output after 12 months', v: pct(c12) + ' of today', s: clamp(c12 - 0.3) },
          { k: 'Incident rate', v: '×' + (incidents / 1.06).toFixed(2) + ' vs today', s: clamp(1.6 - incidents) },
          { k: 'Team morale', v: morale > 0.7 ? 'good' : morale > 0.45 ? 'mixed' : 'low (attrition risk)', s: morale },
          { k: 'Predictability', v: predict > 0.7 ? 'estimates hold' : predict > 0.45 ? 'some surprises' : 'dates slip', s: predict },
          { k: 'Product and executive trust', v: trust > 0.7 ? 'high: debt work is funded' : trust > 0.45 ? 'neutral' : 'low: "engineers want to polish"', s: trust }
        ];
        const notes = [];
        if (s.alloc === 'none') notes.push('With no paydown the interest keeps growing: every sprint is a little slower than the last. The first months look best, which is why this trap is easy to fall into.');
        if (s.alloc === 'sprints') notes.push('Debt sprints spend the same 20% in bursts. Product loses a whole sprint at a time, which is hard to get agreed, and debt grows again between them. They suit one focused campaign (for example a framework upgrade) and are weaker as the only method.');
        if (s.alloc === 'scout') notes.push('The boy-scout rule ("leave the code better than you found it") lands exactly on code you are changing, so it is well aimed, but it is small: it slows the decline and does not reverse it. Combine it with a reserved share of time and a register.');
        if (s.prio === 'loud') notes.push('The loudest engineer picks what annoys them, which is often cold code. Hotspots or cost of delay put the same hours where interest is paid.');
        if (s.prio === 'cod') notes.push('Ranking by cost of delay ÷ size (WSJF) lets debt items compete with features on the same scale. That is what earns the trust of product.');
        if (s.vis === 'hidden') notes.push('Hidden work gets no credit: the product manager sees slow features and no explanation. A register plus lead time per area turns the same work into evidence.');
        let verdict;
        if (s.alloc === 'none') verdict = '❌ <b>Bad for any product that will still be changed a year from now.</b> With features only, the loss to debt keeps growing and feature output falls to ' + pct(c12) + ' of today within a year. <b>To fix it:</b> reserve a steady share of time (20% continuous) and aim it at hotspots. Features-only is acceptable only for a throwaway prototype.';
        else if (s.alloc === 'cont' && s.prio !== 'loud' && s.vis === 'reg') verdict = '✅ <b>Good for any long-lived product team.</b> A steady, well-aimed and visible share brings the time lost to debt down to ' + Math.round(i * 100) + '%. Feature output is ' + pct(c12) + ' of today at 12 months with the 20% already paid, and it is still rising.';
        else if (c12 >= 1) verdict = '👍 <b>Good result</b> (' + pct(c12) + ' of today at 12 months), <b>but with a weakness:</b> ' + (s.vis === 'hidden' ? 'nobody outside the team can see why. To fix it: switch Visibility to Register + metrics.' : s.prio === 'loud' ? 'the work is not aimed. To fix it: choose items by Hotspots or Cost of delay.' : 'debt sprints take a whole sprint away from product each time and debt grows back in between. Keep them for one big item; for everyday debt switch to 20% continuous.');
        else verdict = '⚠ <b>Not good enough: too little of the debt work turns into speed.</b> Feature output is ' + pct(c12) + ' of today at 12 months. <b>To fix it:</b> ' + (s.prio === 'loud' ? 'choose items by Hotspots or Cost of delay, so the hours go where interest is paid. ' : '') + (s.vis === 'hidden' ? 'Make the work visible with Register + metrics, so it is followed through. ' : '') + (s.alloc === 'scout' ? 'Add reserved time (20% continuous): the boy-scout rule alone is too small.' : '');
        const tone = verdict[0] === '✅' ? 'ok' : verdict[0] === '❌' ? 'err' : 'warn';
        return {
          metrics, verdict, notes,
          flow: s.vis === 'reg' ? ['code>git', 'git>hot', 'hot>reg', 'reg>prio', 'prio>plan', 'plan>dev', 'dev>ci', 'ci>code'] : ['plan>dev', 'dev>ci', 'ci>code'],
          labels: {
            plan: { label: 'Sprint plan', sub: { none: '0% debt', cont: '20% every sprint', sprints: '1 debt sprint in 5', scout: 'boy-scout only' }[s.alloc] },
            prio: { label: 'Prioritise', sub: { loud: 'loudest voice', hot: 'hotspots', cod: 'WSJF · cost of delay' }[s.prio] },
            reg: { label: 'Debt register', sub: s.vis === 'reg' ? 'shared with product' : 'none (hidden)' }
          },
          hide: s.vis === 'hidden' ? ['reg', 'hot'] : [],
          hot: ['plan'],
          ok: tone === 'ok' ? ['code', 'plan'] : [], warn: tone === 'warn' ? ['code'] : [], err: tone === 'err' ? ['code'] : [],
          badges: { code: ['interest ' + Math.round(i * 100) + '%', tone], pm: [trust > 0.6 ? 'trusts it' : 'sceptical', trust > 0.6 ? 'ok' : 'warn'] }
        };
      }
    },

    widget: {
      title: 'Hotspot map: pay down where the code changes',
      caption: 'The top picture is a map of a codebase. Each box is a module. A <b>bigger box</b> has more lines of code. A <b>redder box</b> is a hotter hotspot: it changes often and is complex. Green boxes rarely change. The chart below shows how much feature work a team of 8 delivers per sprint over 12 sprints, with your plan (solid line) and with no paydown (dashed line). Try this order: press <b>Plan: 3 hottest modules</b> and read the result. Then press <b>Plan: 3 biggest modules</b> and compare. The biggest boxes include large modules that almost never change, so fixing them costs time and returns little. You can also tap any box to add it to the plan or remove it; each module in the plan costs 5% of team time until it is fixed. The log tells you after each action whether the choice was a good one, and why.'
    },

    realWorld: {
      intro: 'The metaphor is 30+ years old; the measurement is newer. The strongest evidence links code health to delivery time, and the most practical advice is about where to look and how to fund the work.',
      timeline: [
        { when: '1992', who: 'Ward Cunningham', title: 'The debt metaphor (OOPSLA \'92)', text: 'In his experience report on the <b>WyCash portfolio management system</b>, Cunningham writes that shipping first-time code is like going into debt: a little debt speeds development if it is paid back promptly with a rewrite, and "every minute spent on not-quite-right code counts as interest on that debt".', src: 0 },
        { when: '2000', who: 'Joel Spolsky', title: 'Things You Should Never Do, Part I', text: 'Spolsky calls rewriting from scratch "the single worst strategic mistake", using Netscape as the example. Critics note Netscape had other problems too; the durable lesson is that old code holds <b>knowledge</b> you lose in a rewrite.', src: 7 },
        { when: '2009', who: 'Ward Cunningham', title: 'Debt is not "write it badly"', text: 'In a short video he clarifies the most common misreading: the metaphor was about <b>shipping code that reflects your current understanding</b> and then refactoring as you learn, not about writing poor code on purpose and cleaning it up later.', src: 1 },
        { when: 'Oct 2009', who: 'Martin Fowler', title: 'Technical debt quadrant', text: 'Fowler argues the useful distinction is not debt vs non-debt but <b>prudent vs reckless</b>, crossed with <b>deliberate vs inadvertent</b>. He also notes prudent debt in rarely touched code may never be worth paying.', src: 2 },
        { when: '2012', who: 'Letouzey &amp; Ilkiewicz', title: 'SQALE method', text: 'The SQALE method (IEEE Software) defines debt as the <b>remediation cost</b> of gaps from a "right code" quality model, and separates it from the business impact of not fixing it. SonarQube\'s debt ratio and maintainability rating build on it.', src: 3 },
        { when: '2015', who: 'Adam Tornhill', title: 'Hotspots: Your Code as a Crime Scene', text: 'Tornhill applies forensic ideas to version control: combine <b>change frequency</b> with complexity to find hotspots. CodeScene\'s docs note hotspots are a probability of where problems are, not a precise verdict.', src: 4 },
        { when: 'Sep 2018', who: 'Stripe', title: 'The Developer Coefficient', text: 'In a survey of developers and C-level executives, developers estimated the average developer spends <b>13.5 hours of a 41.1-hour week</b> on technical debt. It is self-reported, but it is the figure executives most often quote.', src: 5 },
        { when: '2022', who: 'Tornhill &amp; Borg', title: 'Code Red: business impact of code quality', text: 'Across 39 proprietary codebases, low-health code had about <b>15× more defects</b> and <b>124% longer</b> time-in-development, with much higher variance in task time. Vendor-affiliated authors and a proprietary metric, but the first large quantitative link to delivery.', src: 6 },
        { when: '—', who: 'Shopify Engineering', title: 'The 25 percent rule', text: 'Shopify describes giving debt a standing share of time at several scales (daily, weekly, monthly, yearly) and making the case for it to senior leaders, rather than waiting for a crisis.', src: 8 },
        { when: 'ongoing', who: 'SAFe · Reinertsen', title: 'WSJF and cost of delay', text: 'SAFe ranks features and enablers alike by <b>cost of delay ÷ job size</b>, using relative estimates. Reinertsen, whose flow book it builds on, uses real money: "if you only quantify one thing, quantify the cost of delay".', src: 9 }
      ],
      lessons: [
        'Debt is a <b>design learning</b> problem first: the code reflects what you knew then. Refactoring keeps it in step with what you know now.',
        'Measure <b>where</b> interest is paid: git history and hotspots beat a total remediation number for choosing work.',
        'Self-reported time lost (Stripe, surveys) wins attention; delivery metrics per area (lead time, failure rate) keep it.',
        'Prefer incremental replacement to rewrites; when you must replace, do it behind a seam, one hotspot at a time.'
      ],
      sources: [
        { title: 'The WyCash Portfolio Management System (OOPSLA \'92 experience report)', url: 'https://agilealliance.org/introduction-to-the-technical-debt-concept', pub: 'via Agile Alliance, Introduction to the Technical Debt Concept' },
        { title: 'Ward Explains Debt Metaphor', url: 'https://c2wiki.gothdyke.mom/WardExplainsDebtMetaphor.html', pub: 'c2 wiki mirror, video transcript (2009)' },
        { title: 'Technical Debt Quadrant', url: 'https://martinfowler.com/bliki/TechnicalDebtQuadrant.html', pub: 'Martin Fowler, Oct 2009' },
        { title: 'Managing Technical Debt with the SQALE Method (accepted version)', url: 'https://lists.uniroma2.it/index.html/arc/isssr/2014-01/msg00007/IEEE-SW-Managing-TD-with-SQALE-Accepted-version.pdf', pub: 'Letouzey &amp; Ilkiewicz, IEEE Software 2012' },
        { title: 'Hotspots (CodeScene documentation)', url: 'https://docs.enterprise.codescene.io/versions/3.4.2/guides/technical/hotspots.html', pub: 'CodeScene' },
        { title: 'The Developer Coefficient', url: 'https://stripe.com/files/reports/the-developer-coefficient.pdf', pub: 'Stripe, Sep 2018' },
        { title: 'Code Red: The Business Impact of Code Quality', url: 'https://arxiv.org/abs/2203.04374v1', pub: 'Tornhill &amp; Borg, TechDebt 2022' },
        { title: 'Things You Should Never Do, Part I', url: 'https://joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i', pub: 'Joel Spolsky, Apr 2000' },
        { title: 'Technical Debt: The 25 Percent Rule', url: 'https://shopify.engineering/technical-debt-25-percent-rule', pub: 'Shopify Engineering' },
        { title: 'Weighted Shortest Job First', url: 'https://framework.scaledagile.com/wsjf/', pub: 'SAFe Knowledge Base' },
        { title: 'Technical Debt', url: 'https://martinfowler.com/bliki/TechnicalDebt.html', pub: 'Martin Fowler' },
        { title: 'Metric definitions (technical debt ratio, maintainability rating)', url: 'https://docs.sonarsource.com/sonarqube-server/2025.4/user-guide/code-metrics/metrics-definition', pub: 'SonarSource docs' }
      ]
    },

    tradeoffs: {
      headers: ['Strategy', 'Strength', 'Weakness', 'Use when…'],
      rows: [
        ['<b>Continuous share</b> (15–25%)', 'Steady, predictable; debt never piles up; easy to plan around', 'Easy to give up when a deadline is close; without a register it drifts into random clean-up', 'Default for any long-lived product team'],
        ['<b>Boy-scout rule</b>', 'Always lands on code that is being changed; nothing to negotiate', 'Small steps; cannot fix architecture or debt that spans many modules', 'Always, as a team norm on top of anything else'],
        ['<b>Tie to features</b> ("refactor first, then add")', 'Debt work is part of the estimate; pays off in the same feature', 'Makes estimates bigger; product managers may object unless you show data', 'A hotspot sits directly in the roadmap\'s path'],
        ['<b>Debt sprints / fix-it weeks</b>', 'Focus for big items (framework upgrade, build system)', 'Stop-start; debt grows back in between; product loses whole sprints', 'A time-boxed campaign with a clear goal'],
        ['<b>Rewrite / replace</b>', 'Can remove architectural debt the others cannot reach', 'Long delay with no customer value; loses hidden knowledge; usually late', 'The platform has truly reached the end of its life; even then replace it one slice at a time (strangler fig)']
      ]
    },
    failures: [
      { f: 'Invisible debt work', detect: 'Engineers refactor without telling anyone; the product manager sees only slow delivery', fix: 'Keep a register and measure lead time per area; report the debt work and its effect every quarter.' },
      { f: 'Cleaning cold code', detect: 'Refactoring changes (pull requests) on files that almost never change', fix: 'Rank by hotspots or cost of delay; mark cold debt <code>accepted</code>.' },
      { f: 'Everything is "tech debt"', detect: 'Register full of bugs, feature requests and process complaints', fix: 'Define debt narrowly (the design no longer fits); send bugs and feature requests to their own lists.' },
      { f: 'The agreed time disappears under pressure', detect: 'Debt share falls to 0% each time a deadline appears', fix: 'Agree it with leadership as policy; show the interest curve when it is cut.' },
      { f: 'Chasing the metric', detect: 'The SonarQube grade improves, lead time does not', fix: 'Judge success by delivery and incident numbers in the hotspot area, not by tool scores.' },
      { f: 'Rewrite that never lands', detect: 'Two systems in parallel for over a year; feature freeze on the old one', fix: 'Strangler fig: replace one slice at a time, ship each slice, retire old code as you go.' },
      { f: 'New debt as fast as you pay', detect: 'Register grows faster than it shrinks', fix: 'A quality gate on new code; architecture rules checked automatically (ArchUnit); a decision record (ADR) for any deliberate shortcut.' }
    ],

    interview: [
      { q: 'What is technical debt? Where does the term come from?', a: '<p>Ward Cunningham coined it in his WyCash experience report at the <b>OOPSLA</b> (Object-Oriented Programming, Systems, Languages and Applications) conference in <b>1992</b>. Shipping first-time code is like taking on debt. A little debt speeds you up, if you <b>pay it back promptly by refactoring</b>. The time lost working in not-quite-right code is the <b>interest</b>.</p><p>Common misreading: it is not permission to write bad code. Cunningham later said the point was code that reflects your <i>current understanding</i>, refactored as understanding grows.</p>', lvl: 'core' },
      { q: 'Explain Fowler\'s technical debt quadrant.', a: '<p>Two axes (Fowler, 2009): <b>deliberate vs inadvertent</b>, and <b>prudent vs reckless</b>.</p><ul><li>Prudent + deliberate: "we must ship now and deal with consequences".</li><li>Reckless + deliberate: "we don\'t have time for design".</li><li>Reckless + inadvertent: the team did not know good design.</li><li>Prudent + inadvertent: "now we know how we should have done it": unavoidable learning.</li></ul><p>Use it to choose the response: record and schedule deliberate debt, train for reckless, refactor for learning.</p>', lvl: 'core' },
      { q: 'How do you measure technical debt?', a: '<ul><li><b>Where</b>: hotspots, meaning change frequency × complexity, read from the git history (Tornhill).</li><li><b>How much to fix</b>: the repair (remediation) cost from static analysis, and the SonarQube debt ratio (based on the SQALE (Software Quality Assessment based on Lifecycle Expectations) method).</li><li><b>What it costs</b>: lead time and change failure rate per area (the DORA measures, from DevOps Research and Assessment), and defects traced to modules.</li><li><b>How it feels</b>: a short developer survey ("which area slows you down most?").</li></ul><p>No single number: the principal comes from tools, the interest from delivery data.</p>', fu: 'Why not just use the SonarQube total? (It ignores where change happens, and misses architecture.)', lvl: 'core' },
      { q: 'What is a hotspot and why does it beat a static-analysis total?', a: '<p>A hotspot is code that is both <b>complex</b> and <b>changed often</b>. Interest is paid only when you work in the code, so a complex file nobody touches costs little. Change frequency is strongly linked to defects, and in practice a small share of files carries most of the changes. Fixing those first gives the biggest return per hour.</p>', lvl: 'core' },
      { q: 'How much capacity should go to tech debt?', a: '<p>There is no law. A common <b>rule of thumb</b> is a <b>steady 15–25%</b> (Shopify wrote about 25%) plus the boy-scout rule. The right number is whatever keeps interest (time lost) <b>flat or falling</b>: measure lead time and survey scores and adjust. Avoid 0% then a panic 100% rewrite.</p>', lvl: 'core' },
      { q: 'How do you prioritise debt items against features?', a: '<p>Put them in the same currency: <b>cost of delay ÷ size</b> (WSJF, weighted shortest job first). Cost of delay for debt = interest per sprint (hours, incidents) + risk (security, software past its end of support) + the features it blocks. Hotspots and items on the roadmap\'s path rank high; cold code ranks low and is often accepted.</p>', lvl: 'deep' },
      { q: 'The team wants a full rewrite. What do you do?', a: '<p>Ask what problem the rewrite solves and whether it can be solved <b>incrementally</b>. Spolsky\'s 2000 warning (Netscape): rewrites lose knowledge built into the old code and stop delivery. Prefer a <b>strangler fig</b>: put a single entry point (a seam) in front of the old system, replace the worst hotspot first, and ship each slice. Rewrite only when the platform has truly reached the end of its life or the architecture cannot meet a hard requirement, and even then in slices.</p>', lvl: 'deep' },
      { q: 'How do you stop new debt being added?', a: '<ul><li>A quality gate on <b>new code</b> in continuous integration (CI), the automatic build and test of every change (SonarQube calls this "clean as you code").</li><li><b>ArchUnit</b> or similar fitness functions (automatic architecture tests) for layering and circular dependencies.</li><li>Architecture decision records (ADRs) for deliberate shortcuts, with a payback trigger in the register.</li><li>A definition of done that includes tests and documentation.</li></ul>', lvl: 'deep' },
      { q: 'What types of technical debt are there?', a: '<p><b>Code</b> (complexity, duplication), <b>architecture</b> (wrong boundaries, cycles, shared database), <b>test</b> (missing or flaky tests), <b>infrastructure</b> (manual releases, snowflake servers that were set up by hand and cannot be rebuilt), <b>documentation</b>, and <b>dependency/version</b> debt (old frameworks, end-of-life runtimes). Architecture and dependency debt are the most expensive and the least visible to code scanners.</p>', lvl: 'core' },
      { q: 'Tell me about a time you convinced a product manager to fund debt work. (STAR: Situation, Task, Action, Result)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: our product manager (PM) had rejected two large "refactoring" work items; pricing changes took about 9 days each. <b>Task</b>: get sustained capacity without stalling the roadmap.</p><p><b>Action</b>: I ran a hotspot analysis; 6 files out of 2,000 took a large share of commits. I matched them to lead time per ticket and three incidents last quarter, then showed the next two roadmap features touched those files. I asked for 20% for one quarter, with a lead-time target.</p><p><b>Result</b>: pricing lead time dropped to about 4 days, incidents in that area fell to one, and the PM kept the 20% in the next quarter\'s plan.</p>', lvl: 'core' },
      { q: 'Tell me about a time you took on technical debt on purpose. (STAR)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: a partner launch in six weeks; proper configuration for many customers (multi-tenant) would take ten. <b>Task</b>: hit the date without trapping us.</p><p><b>Action</b>: I proposed hard-coded settings for one customer (tenant), wrote an architecture decision record (ADR) naming it as deliberate debt, and logged a register item with the trigger "before tenant #2", an owner and a three-week estimate. The product manager (PM) signed it.</p><p><b>Result</b>: we launched on time; when tenant #2 was signed four months later the item went straight into the next sprint and shipped before any copy-paste spread.</p>', lvl: 'core' },
      { q: 'Tell me about a time debt work did not pay off. (STAR)', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: we spent a two-week debt sprint cleaning a legacy reporting module that scored badly in static analysis. <b>Task</b>: I had chosen the target.</p><p><b>Action</b>: afterwards I checked git history: the module had changed twice in a year. The real hotspot, order routing, had changed 140 times. I shared the miss openly, moved us to hotspot-based selection and a continuous share instead of debt sprints.</p><p><b>Result</b>: the next quarter\'s work on routing cut its lead time noticeably, and the "which file first" debate became a data question.</p>', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Python: hotspot analysis from git log (churn × size/complexity)', lang: 'python',
        code: `# Rank files by change frequency x complexity. Python 3.11+, run inside a git repo.
import subprocess, sys
from collections import Counter
from pathlib import Path

def churn(since="12 months ago") -> Counter:
    out = subprocess.run(
        ["git", "log", f"--since={since}", "--name-only", "--pretty=format:"],
        capture_output=True, text=True, check=True).stdout
    return Counter(line for line in out.splitlines() if line.strip())

def complexity(path: Path) -> int:
    """Cheap proxy (Tornhill): count indented logical lines; deeper = more complex."""
    total = 0
    for line in path.read_text(errors="ignore").splitlines():
        s = line.expandtabs(4)
        if s.strip():
            total += 1 + (len(s) - len(s.lstrip())) // 4   # 1 per line + nesting depth
    return total

def hotspots(top=15, exts=(".java", ".py", ".ts", ".go")):
    changes = churn()
    rows = []
    for f, n in changes.items():
        p = Path(f)
        if p.suffix in exts and p.exists():
            rows.append((f, n, complexity(p)))
    if not rows:
        return []
    max_n = max(r[1] for r in rows); max_c = max(r[2] for r in rows)
    scored = [(f, n, c, (n / max_n) * (c / max_c)) for f, n, c in rows]
    return sorted(scored, key=lambda r: r[3], reverse=True)[:top]

if __name__ == "__main__":
    print(f"{'score':>6} {'commits':>7} {'cmplx':>6}  file")
    for f, n, c, s in hotspots(int(sys.argv[1]) if len(sys.argv) > 1 else 15):
        print(f"{s:6.2f} {n:7d} {c:6d}  {f}")`,
        note: 'Indentation-based complexity is the language-neutral proxy Tornhill recommends for a first pass; swap in cyclomatic complexity (e.g. <code>lizard</code>) if you want more precision. Run it per repository and look at the top 10, not the whole list.'
      },
      {
        title: 'Postgres: debt register and WSJF priority query', lang: 'sql',
        code: `CREATE TABLE debt_item (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title            text NOT NULL,
  kind             text NOT NULL CHECK (kind IN ('code','arch','test','infra','docs','dependency')),
  quadrant         text CHECK (quadrant IN ('prudent-deliberate','reckless-deliberate',
                                            'prudent-inadvertent','reckless-inadvertent')),
  module           text NOT NULL,
  interest_h       numeric NOT NULL DEFAULT 0,  -- extra hours per sprint
  risk_score       int NOT NULL DEFAULT 1 CHECK (risk_score BETWEEN 1 AND 13),
  blocks_roadmap   boolean NOT NULL DEFAULT false,
  principal_days   numeric NOT NULL CHECK (principal_days > 0),
  owner_team       text NOT NULL,
  payback_trigger  text,
  status           text NOT NULL DEFAULT 'open'
                   CHECK (status IN ('open','planned','paid','accepted')),
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- Cost of delay per sprint (hours) = interest + risk + roadmap boost; WSJF = CoD / size.
SELECT d.id, d.title, d.module,
       round(cod.hours, 1)                          AS cost_of_delay_h,
       d.principal_days,
       round(cod.hours / (d.principal_days * 8), 3) AS wsjf,
       coalesce(h.hotspot_score, 0)                  AS hotspot
FROM debt_item d
LEFT JOIN module_hotspot h ON h.path = d.module
CROSS JOIN LATERAL (
  SELECT d.interest_h * (1 + coalesce(h.hotspot_score, 0))
       + d.risk_score * 2
       + CASE WHEN d.blocks_roadmap THEN 16 ELSE 0 END AS hours
) cod
WHERE d.status IN ('open', 'planned')
ORDER BY wsjf DESC
LIMIT 20;`,
        note: 'The weights (2 hours per risk point, 16 hours for blocking the roadmap) are a team convention, not a standard: agree them with the PM once, then let the query rank. <code>module_hotspot</code> is the nightly table from the data model above.'
      },
      {
        title: 'Java 21: ArchUnit rules that stop new architecture debt in CI', lang: 'java',
        code: `// JUnit 5 + ArchUnit 1.x. Fails the build when new code breaks the agreed structure.
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.library.freeze.FreezingArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

@AnalyzeClasses(packages = "com.acme.shop", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureDebtTest {

  @ArchTest
  static final ArchRule layers = layeredArchitecture().consideringAllDependencies()
      .layer("Web").definedBy("..web..")
      .layer("Domain").definedBy("..domain..")
      .layer("Persistence").definedBy("..persistence..")
      .whereLayer("Web").mayNotBeAccessedByAnyLayer()
      .whereLayer("Persistence").mayOnlyBeAccessedByLayers("Domain");

  // Existing cycles are recorded once and tolerated; any NEW cycle fails the build.
  @ArchTest
  static final ArchRule noNewCycles = FreezingArchRule.freeze(
      slices().matching("com.acme.shop.(*)..").should().beFreeOfCycles());

  @ArchTest
  static final ArchRule noLegacyClient = noClasses().that().resideOutsideOfPackage("..legacy..")
      .should().dependOnClassesThat().resideInAPackage("com.acme.legacy.billing..")
      .because("DEBT-142: billing v1 is being strangled; use BillingPort");
}`,
        note: '<code>FreezingArchRule</code> is the ArchUnit equivalent of SonarQube\'s "clean as you code": known violations are stored and allowed to shrink, new ones fail. Pair it with a SonarQube quality gate on new code for code-level debt.'
      }
    ],

    related: ['socio-technical-laws', 'stakeholder-communication', 'design-principles', 'strangler-fig', 'architecture-governance', 'risk-management']
  });
})();
