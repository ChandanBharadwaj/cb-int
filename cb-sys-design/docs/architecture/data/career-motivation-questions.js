(function () {
  const ILL = '<em>Illustrative model answer. Replace the details with your own.</em><br>';
  const ans = (s) => ILL + s;

  SD.register({
    slug: 'career-motivation-questions',
    domain: 9,
    title: 'Motivation, Role Fit & Offer Questions',
    examples: 'Staff-engineer loops, recruiter screens',
    tagline: 'The questions around the interview: <b>why this company</b>, <b>why are you leaving</b>, <b>what level are you</b>, and <b>what are your expectations</b>. Answer with a <b>forward-looking story</b>, research the level, compare offers on <b>total compensation over four years</b>, and get every promise <b>in writing</b>.',
    tldr: {
      problem: 'A strong backend engineer passes every technical round, then loses ground in the conversations around them. In the first call with the recruiter he names a salary first, and it is lower than the company would have offered. Asked why he is leaving, he criticises his manager. At the offer stage he compares base salaries only and misses that the other offer\'s shares arrive mostly in years three and four. He also accepts a spoken promise of a joining bonus that never appears in the contract.',
      idea: 'Treat these questions as part of the interview, with their own preparation. <b>Motivation questions</b> ("why us?", "why are you leaving?") check <b>fit and judgement</b>: a researched reason to join, a positive reason to move, and a plan that matches the role. <b>Levelling questions</b> check <b>scope</b>: how large the problems you have owned were, which decides your job level. <b>Offer questions</b> are a <b>negotiation</b>. Know your <b>BATNA</b> (best alternative to a negotiated agreement: what you will do if this deal fails) and your walk-away point. Compare <b>total compensation</b> (salary, bonus, shares and benefits together) year by year. Stay positive, and get everything <b>in writing</b>.',
      insight: 'Every answer here is about <b>the future, not the past</b>. "Why are you leaving?" really means "what are you looking for?". "What level are you?" really means "what scope have you owned?". And an offer negotiation is a conversation with your future colleagues, so it should be firm on numbers and warm in tone. Recruiters expect professional negotiation; what they remember is how you did it.',
      numbers: [
        { v: '4 yrs', l: 'a common equity vesting period; compare offers over the whole period, not year 1 (rule of thumb)' },
        { v: '3', l: 'reasons to join, specific to this company: product, problem, people (rule of thumb)' },
        { v: '0', l: 'verbal promises you rely on; if it is not in the written offer, it is not in the offer (rule)' }
      ]
    },

    intro: {
      what: 'A hiring process has technical rounds, and around them a set of conversations about <b>you</b>. They happen in three places. The <b>recruiter screen</b> is the first call, with the recruiter who runs the process. The <b>hiring-manager call</b> is with the person who would be your manager. The <b>offer stage</b> comes after the interviews, when the company says what it will pay.<br><br>The first group is the <b>motivation questions</b>: why this company, why this role, why you are leaving, where you want to go. The interviewer is checking <b>fit</b>: do you have a real reason to want this job, and will you stay? A complaint about your current employer or an answer that fits any company counts against you.<br><br>The second group is about your <b>level</b>: the job grade, such as senior or staff engineer. The level is decided from your evidence of <b>scope</b> (how big the problems you owned were). It matters for money because each level has a <b>band</b>: the pay range the company allows for it. A lower level means a lower band, and no negotiation inside a band makes up the difference.<br><br>The third group is about the <b>offer</b>. Pay has several parts: <b>base salary</b>, a <b>bonus</b> (usually a target percentage of base), <b>equity</b> (shares or share options, which become yours over time on a <b>vesting schedule</b>), sometimes a one-time <b>sign-on bonus</b>, and benefits. Added up per year, they make your <b>total compensation</b>. Two offers can only be compared on that total, over the whole vesting period, which is commonly four years.<br><br>Talking about the offer is a <b>negotiation</b>, and three ideas explain most of it. The <b>anchor</b> is the first number named, which pulls the final result toward itself. Your <b>BATNA</b> (best alternative to a negotiated agreement) is what you will do if this deal fails: another offer, or staying where you are. And only the <b>written offer</b> counts: a promise made on the phone is not part of the contract.<br><br>None of this is scored on a form at first, but all of it ends up in the offer. For the stories you use as evidence, the STAR (situation, task, action, result) method on <a href="behavioural-interviews.html">Behavioural Interviews & STAR Stories</a> still helps.',
      analogy: {
        icon: '🏠',
        title: 'Renting a flat, from both sides',
        text: 'A landlord asks why you are moving and how long you plan to stay; you ask about the neighbours, the heating and the length of the lease. Both sides are checking fit, and nobody signs before the terms are on paper. The rent is negotiable within a range set by the market and by each side\'s alternatives. The analogy breaks in one place: a job is a long relationship with people you will work with daily, so the tone of the negotiation matters more than with a landlord.'
      },
      problem: 'A senior engineer gets two offers. <b>Offer 1</b> has the higher base salary. <b>Offer 2</b> has a lower base but a much larger equity grant, and its recruiter mentioned a sign-on bonus on the phone.<br><br>He compares the two base salaries, picks offer 1, and never adds up four years. He has made three mistakes. He ignored the equity, which may be worth more than the difference in base. He did not look at <b>when</b> it vests: offer 2 pays most of its equity in years three and four, so it is worth much less to someone who leaves after two. And he did not ask for the sign-on bonus in writing, so he could not count on it either way.<br><br>The interactive comparator on this page uses made-up packages of this shape: 135k base with a 120k grant vesting evenly, against 128k base with a 200k grant vesting 5% / 15% / 40% / 40%. Over four years the second pays more; in year one it pays less.<br><br>The question this page answers is: <b>how do you answer the motivation questions convincingly, and then compare and negotiate offers without hurting your case?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Wing it, take the first number',
          text: 'The obvious approach: be honest and easy-going. Say what you earn now when asked, accept the first offer that beats it, and compare offers by base salary. <b>This works until</b> the company would have paid more than you asked for, or the offers differ in anything other than base salary. Both are common.',
          scene: {
            nodes: [
              { id: 'rec', label: 'Recruiter', sub: '"expectations?"', kind: 'person', at: [70, 0] },
              { id: 'you', label: 'You', sub: 'current + 10%', kind: 'person', at: [350, 0] },
              { id: 'off', label: 'Offer', sub: 'at your number', kind: 'policy', at: [210, 110] }
            ],
            edges: [{ from: 'rec', to: 'you' }, { from: 'you', to: 'off' }, { from: 'off', to: 'rec' }],
            flow: ['rec>you', 'you>off', 'off>rec']
          }
        },
        {
          stage: 'breaks',
          title: 'Low anchor, missing promises',
          text: 'Your first number sets the <b>anchor</b>: the starting point that the final figure stays close to. It is often below the band, the pay range for the level. Comparing only base salary hides differences in equity and bonus. A spoken promise is not in the contract. <b>This is the problem:</b> each mistake costs money for years, and after you sign you have no leverage (nothing left to bargain with).',
          scene: {
            nodes: [
              { id: 'rec', label: 'Recruiter', sub: 'band is higher', kind: 'person', at: [70, 0] },
              { id: 'you', label: 'You', sub: 'anchored low', kind: 'person', at: [350, 0] },
              { id: 'off', label: 'Offer', sub: 'low in band', kind: 'policy', at: [210, 110] },
              { id: 'doc', label: 'Contract', sub: 'bonus missing', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'rec', to: 'you' }, { from: 'you', to: 'off' }, { from: 'off', to: 'doc' }],
            flow: ['rec>you', 'you>off', 'off>doc'],
            warn: ['off'], err: ['doc'],
            badges: { off: ['low anchor', 'warn'], doc: ['verbal only', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Research, compare totals, get it in writing',
          text: 'Research the <b>level and its band</b> first. Let the company make the first offer where you can. Compare offers on <b>four-year total compensation</b>, know your alternative, ask once with a clear reason, and accept only a <b>written</b> offer. <b>This is the fix because</b> each step removes one of the losses: the low anchor, the hidden difference, the missing promise. Accepting at once without asking is still a fine choice when the offer already meets the number you decided on beforehand.',
          scene: {
            nodes: [
              { id: 'rec', label: 'Recruiter', sub: 'offer first', kind: 'person', at: [70, 0] },
              { id: 'you', label: 'You', sub: 'researched band', kind: 'person', at: [350, 0] },
              { id: 'alt', label: 'Alternative', sub: 'other offer · stay', kind: 'store', at: [350, 110] },
              { id: 'off', label: 'Offer', sub: '4-yr total', kind: 'policy', at: [210, 110] },
              { id: 'doc', label: 'Contract', sub: 'all in writing', kind: 'store', at: [210, 220] }
            ],
            edges: [{ from: 'rec', to: 'you' }, { from: 'alt', to: 'you' }, { from: 'you', to: 'off' }, { from: 'off', to: 'doc' }],
            flow: ['rec>you', 'alt>you', 'you>off', 'off>doc'],
            ok: ['off', 'doc'],
            badges: { doc: ['in writing', 'ok'] }
          }
        }
      ],
      usedBy: ['Recruiter screens at most tech companies', 'Hiring-manager calls', 'Staff-plus loops with a levelling decision', 'Offer and negotiation calls', 'Internal transfers and promotions'],
      whenToUse: [
        '"Why do you want to work here?", "why this role?", "why are you leaving?", "where do you see yourself?"',
        '"What level are you targeting?", "explain this gap", "why so many short roles?"',
        'Recruiter screens, "do you have questions for us?", and every conversation about an <b>offer</b>'
      ],
      whenNot: [
        '"Tell me about a time…" questions: use <a href="behavioural-interviews.html">Behavioural Interviews & STAR Stories</a> and <a href="ownership-failure-stories.html">Ownership, Failure & Disagreement Stories</a>',
        'A deep walk-through of your best project: use <a href="design-leadership-story.html">Telling the Story of a Design You Led</a>',
        'Legal or tax questions about a contract: ask a qualified advisor where you live; this page gives general practice only'
      ],
      glossary: [
        { term: 'Recruiter screen', def: 'The first call in a hiring process, with the recruiter. It covers your motivation, your rough level, logistics and often your pay expectations.' },
        { term: 'Hiring manager', def: 'The person who would be your manager and who decides, with the interviewers, whether to hire you.' },
        { term: 'Base salary', def: 'The fixed yearly pay, before bonus and equity.' },
        { term: 'Bonus target', def: 'The bonus you receive if you and the company meet expectations, usually stated as a percentage of base salary.' },
        { term: 'Equity', def: 'Shares or share options in the company, granted as part of your pay. Their future value is uncertain.' },
        { term: 'Sign-on bonus', def: 'A one-time payment for joining, usually paid in the first year.' },
        { term: 'Total compensation', def: 'Everything you are paid in a year: base salary, bonus, equity that vests that year, sign-on bonus and the cash value of benefits.' },
        { term: 'Vesting schedule', def: 'When granted equity becomes yours, for example a quarter each year over four years. A back-loaded schedule gives most of it in the later years.' },
        { term: 'Cliff', def: 'A period, often the first year, before any equity vests at all.' },
        { term: 'Clawback', def: 'A condition that makes you repay a bonus if you leave within a set time.' },
        { term: 'Band', def: 'The salary or compensation range a company sets for one level.' },
        { term: 'Anchor', def: 'The first number named in a negotiation, which tends to pull the final result toward it.' },
        { term: 'BATNA', def: 'Best Alternative To a Negotiated Agreement: what you will do if this deal does not happen.' },
        { term: 'Walk-away point (reservation value)', def: 'The lowest total you would accept. Below it, you take your alternative instead.' },
        { term: 'Leverage', def: 'What gives your request weight, such as a real competing offer or evidence that you fit a higher level.' },
        { term: 'Levelling', def: 'The decision about which job level (senior, staff…) your evidence supports, which sets the band. Being placed one level below the one you applied for is called a down-level.' },
        { term: 'Exploding offer', def: 'An offer with a short deadline, intended to stop you from comparing alternatives.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Specific "why us"</b>: three reasons that only fit this company: the product or problem, the technical challenge, the people or way of working',
        '<b>Leave toward, not away</b>: "why are you leaving?" is answered with what you are looking for, never with criticism of your employer',
        '<b>Plan that fits the role</b>: "where in five years?" describes growth this role can actually give, such as wider technical scope',
        '<b>Level with evidence</b>: name the level you target and back it with scope: teams influenced, systems owned, decisions made',
        '<b>Know your numbers before the screen</b>: researched band for the level, your walk-away point, and your alternative',
        '<b>Negotiate professionally</b>: thank, express interest, ask once with a reason, stay positive, and get it in writing'
      ],
      nonFunctional: [
        '<b>Brevity</b>: motivation answers in 60–90 seconds; they set context, they are not stories (rule of thumb)',
        '<b>Consistency</b>: the same reasons for moving with every interviewer, because they compare notes',
        '<b>Honesty</b>: never invent a competing offer or inflate a title; both can be checked',
        '<b>Comparability</b>: every offer reduced to the same four-year, year-by-year total before deciding',
        '<b>Written record</b>: every component (base, bonus target, equity amount and schedule, sign-on, start date, level) in the written offer',
        '<b>Relationship</b>: after the negotiation, you and the hiring manager should both still be glad you are joining'
      ],
      outOfScope: [
        '<b>Bad-mouthing</b> a current or former employer, manager or team',
        '<b>"I need a job" or money-only motivation</b>: true for many people, but not a reason for <i>this</i> job',
        '<b>Bluffing</b> about competing offers or deadlines',
        '<b>Accepting verbally and then renegotiating</b>, or relying on promises that are not written down',
        '<b>Comparing base salary only</b> across offers with different bonus, equity and benefits'
      ]
    },

    calculator: {
      intro: 'This answers one question: <b>is it worth asking for more base salary?</b> You enter the base salary in the offer and the increase you would ask for. The model shows what that increase is worth in the first year and over your whole stay, because every later percentage raise is calculated on the higher base. It then multiplies by <b>your own estimate</b> of the chance that the company says yes, which gives the average gain from asking. With the starting values, a 7% ask on a base of 150k is worth 10.5k in year one and about 48k over four years. Try lowering the chance of agreement to 20%: the expected gain is still well above zero. Then raise the ask above 15% and read the warning in "Size of the ask".',
      inputs: [
        { id: 'base', label: 'Base salary in the offer (thousands, any currency)', help: 'The fixed yearly salary the company offered, before bonus and equity.', min: 40, max: 400, step: 5, value: 150, unit: 'k' },
        { id: 'ask', label: 'Increase you ask for on base', help: 'How much more base salary you request, as a percentage of the offer. Up to about 10% is an ordinary request.', min: 0, max: 20, step: 1, value: 7, unit: '%' },
        { id: 'raise', label: 'Typical yearly raise after joining', help: 'The percentage raise you expect each year. Raises are calculated on your base, so a higher starting base makes each one larger.', min: 0, max: 10, step: 0.5, value: 3, unit: '%' },
        { id: 'years', label: 'Years you expect to stay', help: 'How long you will be paid on this base. A longer stay makes the negotiated increase worth more.', min: 1, max: 10, value: 4, unit: 'yr' },
        { id: 'p', label: 'Chance the company agrees (your estimate)', help: 'Your own guess at how likely a yes is. It is not data. Higher with a real competing offer or a clear reason.', min: 0, max: 100, step: 5, value: 50, unit: '%' },
        { id: 'bonus', label: 'Bonus target as % of base', help: 'The yearly bonus as a percentage of base. A higher base also raises the bonus, so it is included.', min: 0, max: 40, step: 5, value: 10, unit: '%' }
      ],
      outputs: [
        { label: 'Extra base in year 1 if agreed', help: 'Base salary times the percentage you ask for. What you gain in the first year if the company says yes.', fmt: 'raw', f: (v) => (v.base * v.ask / 100).toFixed(1) + 'k' },
        { label: 'Extra base + bonus over your whole stay (raises compound on it)', help: 'The total gain if the company says yes: the extra base for every year you stay, growing with each raise, plus the extra bonus it brings. Higher is better.', fmt: 'raw', f: (v) => { let s = 0, d = v.base * v.ask / 100; for (let y = 0; y < v.years; y++) s += d * Math.pow(1 + v.raise / 100, y) * (1 + v.bonus / 100); return s.toFixed(1) + 'k'; } },
        { label: 'Expected value of asking (× chance it is agreed)', help: 'The total gain multiplied by the chance of a yes: the average result of asking. If this is clearly above zero, asking is worth it.', fmt: 'raw', f: (v) => { let s = 0, d = v.base * v.ask / 100; for (let y = 0; y < v.years; y++) s += d * Math.pow(1 + v.raise / 100, y) * (1 + v.bonus / 100); return (s * v.p / 100).toFixed(1) + 'k'; } },
        { label: 'Raises needed later to reach the same base', help: 'How many years of normal raises it would take to reach the base you could have by asking now. It shows what not asking costs.', fmt: 'raw', f: (v) => { if (!v.ask) return 'none'; if (!v.raise) return 'never, with no raises'; const n = Math.log(1 + v.ask / 100) / Math.log(1 + v.raise / 100); return n.toFixed(1) + ' years of typical raises'; } },
        { label: 'Size of the ask', help: 'Whether the request is ordinary (✓) or large enough to need a strong reason (⚠).', fmt: 'raw', f: (v) => v.ask === 0 ? 'no ask: nothing gained, nothing risked' : v.ask <= 10 ? '✓ ordinary request, easy to justify (rule of thumb)' : v.ask <= 15 ? '⚠ needs a clear reason: competing offer or level' : '⚠ large: usually means a level or band question, not a negotiation' },
        { label: 'Bonus at target, year 1 (after ask)', help: 'The first-year bonus if the higher base is agreed and the bonus target is met.', fmt: 'raw', f: (v) => (v.base * (1 + v.ask / 100) * v.bonus / 100).toFixed(1) + 'k' }
      ],
      note: '<b>How the numbers are worked out.</b> The extra base is <code>base × ask</code>. For each year you stay, that amount grows by the yearly raise and is increased by the bonus percentage; the years are added up: <code>Σ ask × base × (1 + raise)^y × (1 + bonus%)</code>. The expected value multiplies that sum by your estimated chance of a yes. This is the compounding argument from Patrick McKenzie\'s 2012 essay, as a calculator. The chance of agreement is <em>your estimate</em> and the "ordinary ask" ranges are <em>rules of thumb</em>, not data. The model works in any currency and implies no market figures. <b>What to notice:</b> a raise negotiated at the offer stage becomes the base that every later percentage raise multiplies, so one polite request is worth several years of normal raises.'
    },

    api: [
      { m: 'DOC', p: '"Why us" one-pager', d: 'For each company: three specific reasons (product, technical problem, people or practice), each tied to something you have done. Sources: engineering blog, talks, product docs, conversations with employees.' },
      { m: 'DOC', p: 'Career narrative (60 seconds)', d: 'Where you have been, what you are good at, what you want next, and why this role is the next step. Used for "tell me about yourself", "why leaving" and "where in five years". Same story every time.' },
      { m: 'POLICY', p: 'Your walk-away sheet', d: 'Your <b>BATNA</b> (best alternative: another offer, or staying), your <b>reservation value</b> (the lowest four-year total you would accept), and non-money must-haves such as remote days or on-call load. Written before the first call.' },
      { m: 'DOC', p: 'Offer comparison sheet', d: 'Each offer broken into base, bonus target, equity grant and vesting schedule, sign-on, benefits, and level, totalled per year for four years. The widget on this page is one.' },
      { m: 'DOC', p: 'Questions to ask', d: 'Five to eight questions per round: what success looks like in 6 months, how decisions are made, on-call, how levels and promotion work, the biggest technical risk.' },
      { m: 'DOC', p: 'Written offer checklist', d: 'Level and title, base, bonus target and how it is paid, equity amount, vesting schedule and cliff, sign-on and any clawback, start date, location and remote terms, deadline.' }
    ],
    dataModel: [
      { name: 'application', store: 'Your tracker', fields: [['company', 'text', 'pk'], ['role', 'text'], ['target_level', 'text'], ['stage', 'screen | loop | offer | closed', 'idx'], ['why_us', 'text'], ['deadline', 'date']], note: 'Keep stages aligned across companies where you can, so offers arrive close together and can be compared.' },
      { name: 'offer', store: 'Your tracker', fields: [['offer_id', 'text', 'pk'], ['company', 'text', 'fk'], ['level', 'text'], ['base', 'numeric'], ['bonus_target_pct', 'numeric'], ['equity_grant', 'numeric'], ['vest_schedule', 'int[] (% per year)'], ['sign_on', 'numeric'], ['benefits_per_year', 'numeric'], ['in_writing', 'bool']], note: '<code>vest_schedule</code> such as <code>{25,25,25,25}</code> or <code>{5,15,40,40}</code>. <code>in_writing = false</code> means the offer is not yet real.' },
      { name: 'negotiation_step', store: 'Your notes', fields: [['offer_id', 'text', 'fk'], ['at', 'timestamptz'], ['who', 'text'], ['asked', 'text'], ['reason_given', 'text'], ['response', 'text']], note: 'A short log of each call: what you asked for, what reason you gave, and what they said. Follow each call with a short email that restates it.' },
      { name: 'question_to_ask', store: 'Your notes', fields: [['company', 'text', 'fk'], ['round', 'text'], ['question', 'text'], ['answer', 'text']], note: 'Answers from interviewers feed the "why us" decision as much as the offer does.' }
    ],

    architecture: {
      title: 'From recruiter screen to signed offer',
      nodes: [
        { id: 'you', label: 'You', sub: 'narrative · numbers', kind: 'person', wide: [100, 50], tall: [70, 0], tip: 'Arrive with a career narrative, a researched level and band, and your alternative.' },
        { id: 'rec', label: 'Recruiter', sub: 'runs the process', kind: 'person', wide: [290, 50], tall: [210, 0], tip: 'Your main contact. Wants the hire to close; also represents the company\'s budget.' },
        { id: 'screen', label: 'Recruiter screen', sub: 'why · level · comp', kind: 'policy', wide: [480, 50], tall: [350, 0], tip: 'Motivation, rough level, logistics and often "what are your expectations?".' },
        { id: 'hm', label: 'Hiring manager', sub: 'fit · scope', kind: 'person', wide: [670, 50], tall: [350, 105], tip: 'Checks why this team, what you want to grow into, and whether your scope fits the level.' },
        { id: 'loop', label: 'Interview loop', sub: 'tech + behavioural', kind: 'team', wide: [860, 50], tall: [210, 105], tip: 'The full set of rounds. Your questions to interviewers are part of your own decision.' },
        { id: 'lvl', label: 'Levelling', sub: 'evidence → level', kind: 'policy', wide: [860, 160], tall: [70, 105], tip: 'The level decision drives the band. A down-level changes the whole offer more than any negotiation.' },
        { id: 'band', label: 'Comp band', sub: 'range for the level', kind: 'store', wide: [670, 160], tall: [70, 210], tip: 'The range the recruiter can offer without special approval. Offers usually start below the top.' },
        { id: 'offer', label: 'Verbal offer', sub: 'base · bonus · equity', kind: 'policy', wide: [480, 160], tall: [210, 210], tip: 'Often given on a call. Thank them, ask for it in writing, and ask for time to review.' },
        { id: 'neg', label: 'Negotiation', sub: 'one clear ask', kind: 'compute', wide: [290, 160], tall: [350, 210], tip: 'Positive, specific, with a reason: a competing offer, the level, or market data.' },
        { id: 'alt', label: 'Your BATNA', sub: 'other offer · stay', kind: 'store', wide: [100, 160], tall: [350, 315], tip: 'Best alternative to this deal. The stronger it is, the more calmly you can ask.' },
        { id: 'written', label: 'Written offer', sub: 'every term on paper', kind: 'store', wide: [290, 270], tall: [210, 315], tip: 'Check it against your notes: level, base, bonus, equity and schedule, sign-on, start date.' },
        { id: 'decide', label: 'Decision', sub: 'accept · decline', kind: 'person', wide: [100, 270], tall: [210, 420], tip: 'Decide on the written four-year total plus the non-money factors. Decline politely: you may meet these people again.' }
      ],
      edges: [
        { from: 'you', to: 'rec' },
        { from: 'rec', to: 'screen' },
        { from: 'screen', to: 'hm' },
        { from: 'hm', to: 'loop' },
        { from: 'loop', to: 'lvl' },
        { from: 'lvl', to: 'band' },
        { from: 'band', to: 'offer' },
        { from: 'offer', to: 'neg' },
        { from: 'alt', to: 'neg' },
        { from: 'neg', to: 'written' },
        { from: 'written', to: 'decide' }
      ]
    },

    scenarios: [
      {
        id: 'screen', title: 'First call: "what are your salary expectations?"', tone: 'warn',
        steps: [
          { text: 'Twenty minutes into the recruiter screen (the first call): "What are your <b>salary expectations</b>?" This is a negotiation question. Whoever names a number first sets the <b>anchor</b>, the figure that the final offer stays close to.', status: 'problem', flow: ['you>rec', 'rec>screen'], badges: { screen: 'expectations?' } },
          { text: 'The weak answer is to state your current salary. The offer then starts from your past pay, not from what this role pays, and your past pay may be below this role\'s range.', status: 'wrong', nodes: ['you', 'screen'], warn: ['screen'], badges: { you: ['current pay', 'warn'] } },
          { text: 'The strong answer: "I want to understand the level first. What is the <b>range for this role</b>?" That range is called the band. Many recruiters will share it, and some places require ranges in job adverts.', status: 'correct', flow: ['screen>rec'], ok: ['you'], badges: { rec: 'shares band' } },
          { text: 'If the recruiter presses, give a <b>researched range</b> for the level. Phrase it as total compensation (salary, bonus and equity together) and say you are flexible on the mix. Refusing flatly to discuss money is also a weak choice: it can stall the process.', status: 'fix', nodes: ['you'], warn: ['screen'], badges: { you: ['researched range', 'ok'] }, tone: 'warn' },
          { text: 'You close with your <b>motivation</b> in one sentence, so the recruiter writes "strong interest" next to the number. <b>Choose "ask for the range first"</b> in every screen. <b>Choose to name a number yourself</b> only when pressed, and then use a researched range for the level, never your current pay.', status: 'choose', flow: ['screen>hm'], ok: ['screen'], tone: 'ok' }
        ]
      },
      {
        id: 'downlevel', title: 'Offered a lower level than you applied for', tone: 'err',
        steps: [
          { text: 'You interviewed for <b>staff</b> engineer. In the debrief (the meeting where the interviewers decide) your technical evidence was strong, but your stories mostly covered work inside a single team. Staff level needs evidence across several teams.', status: 'problem', flow: ['hm>loop', 'loop>lvl'], warn: ['lvl'], badges: { lvl: ['senior', 'warn'] } },
          { text: 'The offer comes at <b>senior</b>, one level lower. This is called a down-level. The band (pay range) for senior is lower, and no negotiation inside a band closes that gap.', status: 'problem', flow: ['lvl>band', 'band>offer'], err: ['band', 'offer'], badges: { band: ['lower band', 'err'] }, tone: 'err' },
          { text: 'The right first move is to ask, calmly, <b>what evidence</b> was missing, and whether one more conversation about your cross-team work is possible. Some companies allow it; many do not. The wrong moves are to accept silently, or to argue about pay when the real issue is the level.', status: 'fix', flow: ['offer>neg'], badges: { neg: 'ask why' } },
          { text: 'If the level stands, decide on the real offer: the four-year total at <b>senior</b>, the path to promotion, and your alternative.', status: 'tradeoff', flow: ['alt>neg', 'neg>written', 'written>decide'], warn: ['decide'], badges: { alt: 'compare' } },
          { text: '<b>Choose the lower level</b> when the role and the company fit how you want to grow, or when the total still beats your alternative. <b>Choose to decline</b> when a better alternative exists at the level your scope supports. Accepting a level is a choice, not a defeat.', status: 'choose', nodes: ['lvl', 'alt', 'decide'], badges: { decide: ['level or alternative', 'info'] } }
        ]
      },
      {
        id: 'compete', title: 'Strong negotiation: a real second offer, one request', tone: 'ok',
        steps: [
          { text: 'You have two offers. Added up over <b>four years</b>, offer B is higher, mainly through equity (shares). You prefer company A for the work. Offer B is your BATNA: your best alternative if A does not improve.', flow: ['band>offer', 'alt>neg'], badges: { alt: ['offer B', 'ok'] } },
          { text: 'You call the recruiter at A. You thank them, say clearly that A is your first choice, state the <b>fact</b> of B\'s total, and make <b>one specific request</b>: "If you can close the gap on equity, I am ready to sign." This is the strong way to ask: warm, one request, a real reason.', status: 'correct', flow: ['offer>neg'], ok: ['neg'], badges: { neg: ['one clear ask', 'ok'] } },
          { text: 'The recruiter takes it to the compensation team. You do not add new requests while you wait, and you answer quickly when they call back. Adding a second and third request at this point is the mistake that uses up goodwill.', status: 'correct', flow: ['neg>offer', 'band>offer'], badges: { offer: 'revised' } },
          { text: 'A improves the equity grant. You ask for the revised offer <b>in writing</b>, check every term, then accept, and decline B politely.', status: 'correct', flow: ['offer>neg', 'neg>written', 'written>decide'], ok: ['written', 'decide'], badges: { written: ['in writing', 'ok'] }, tone: 'ok' },
          { text: '<b>Mention a competing offer</b> when it is real and you would truly take it. <b>Keep it to yourself</b> when it is weaker than the offer in front of you, because the answer may be "then take it". <b>Never invent one</b>: it can be checked. Without a second offer, ask once on the basis of what the level pays.', status: 'choose', nodes: ['alt', 'neg'], ok: ['neg'], badges: { alt: ['real only', 'ok'] } }
        ]
      },
      {
        id: 'verbal', title: 'Short deadline and a spoken promise', tone: 'err',
        steps: [
          { text: 'An offer arrives by phone with a <b>48-hour deadline</b> and "we will add a sign-on bonus, don\'t worry". A very short deadline like this is called an exploding offer: it stops you from comparing alternatives.', status: 'problem', flow: ['band>offer'], warn: ['offer'], badges: { offer: ['48 h', 'warn'] } },
          { text: 'Under pressure you accept by phone. The written offer arrives <b>without the bonus</b>. Accepting before you had the terms on paper was the mistake.', status: 'wrong', flow: ['offer>neg', 'neg>written'], err: ['written'], badges: { written: ['bonus missing', 'err'] } },
          { text: 'You have already accepted, so you have nothing left to bargain with. The recruiter "will check", and the answer is no.', status: 'wrong', flow: ['written>decide'], err: ['decide'], tone: 'err' },
          { text: 'The fix: ask for the offer <b>in writing</b> first, and politely ask for a few more days to finish your other interviews. Many companies extend a deadline when asked. After any offer call, send an email restating what you heard.', status: 'fix', flow: ['alt>neg', 'neg>written'], ok: ['neg'], badges: { neg: ['ask for time', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose to ask for more time</b>, with a specific date, whenever you are still comparing. <b>Choose to accept early</b> only when this is clearly your first choice and every term is in the written offer. Never rely on a promise that is not written down.', status: 'choose', nodes: ['offer', 'written', 'decide'], ok: ['written'], badges: { written: ['written first', 'ok'] } }
        ]
      },
      {
        id: 'why', title: '"Why are you leaving?" when the real reason is your manager', tone: 'ok',
        steps: [
          { text: 'The real reason: a manager who reverses decisions and a team that is shrinking. The hiring manager asks <b>why you are leaving</b>. They are checking what you want and how you talk about people you worked with.', flow: ['screen>hm'], badges: { hm: 'why leaving?' } },
          { text: 'The weak answer criticises the manager. It may be true, but the interviewer hears a person who may say the same about <b>them</b> one day.', status: 'wrong', nodes: ['hm'], warn: ['you'], badges: { you: ['complaint', 'warn'] } },
          { text: 'The strong answer points <b>toward</b> something: "I have done my best work owning systems end to end, and I want a team investing in its platform for several years. That is less true where I am now."', status: 'correct', nodes: ['you'], ok: ['you'], badges: { you: ['toward', 'ok'] } },
          { text: 'One true, neutral fact, then the future. The manager writes "clear motivation", and the reason matches what you told the recruiter. Interviewers compare notes, so give the same reason to everyone.', status: 'correct', flow: ['hm>loop'], ok: ['hm'], tone: 'ok' },
          { text: '<b>Always choose the forward-looking answer.</b> You may state a fact ("the team is being reduced"); you may not complain about a person. A vague "time for a change" is safe but weak, because it gives no reason to want <i>this</i> job.', status: 'choose', nodes: ['you', 'hm'], ok: ['hm'], badges: { hm: ['facts, not complaints', 'ok'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Each stage has one decision. <b>Recruiter screen:</b> ask for the range first. If pressed, give a researched range for the level. Never anchor on your current pay, and never refuse flatly.', status: 'choose', flow: ['you>rec', 'rec>screen'], ok: ['screen'], badges: { screen: ['band first', 'ok'] } },
          { text: '<b>Motivation questions:</b> choose three reasons that fit only this company (product, technical problem, people), and a forward-looking reason for leaving. Pay is a fair reason to move, but keep it for the offer stage.', status: 'correct', flow: ['screen>hm', 'hm>loop'], ok: ['hm'], badges: { hm: ['specific + toward', 'ok'] }, tone: 'ok' },
          { text: '<b>Comparing offers:</b> choose the year-by-year total over four years, never base salary alone. <b>Prefer more base</b> when you value certainty or the shares cannot be sold. <b>Prefer more equity</b> when you believe in the company and can absorb the risk.', status: 'tradeoff', nodes: ['band', 'offer', 'alt'], badges: { offer: ['4-year total', 'info'] } },
          { text: '<b>Level or money?</b> Choose the higher level when the role fits how you want to grow: it brings wider scope and a higher band later. Choose more money at the lower level when you expect a short stay or the gap between the levels is small.', status: 'tradeoff', nodes: ['lvl', 'band'], badges: { lvl: ['level sets the band', 'info'] } },
          { text: '<b>At the offer:</b> thank them, say you are interested, make <b>one request</b> with a reason, and wait. Accepting at once is right only when the offer already meets your number. Then get every term in writing before you say yes.', status: 'correct', flow: ['offer>neg', 'alt>neg', 'neg>written', 'written>decide'], ok: ['neg', 'written'], badges: { neg: ['one ask', 'ok'], written: ['in writing', 'ok'] }, tone: 'ok' },
          { text: '<b>Never:</b> invent a competing offer; criticise your employer; keep asking for new things in round after round; accept by phone and renegotiate afterwards; or rely on a promise that is not in the written offer.', status: 'wrong', nodes: ['neg', 'written'], err: ['neg'], badges: { neg: ['no bluff', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are going through one hiring process, from the first call to the offer, and each row is a choice you make along the way. Pick one option in each row, then read the diagram, the meters and the verdict below it. A green bar is good and a red bar is bad. For "Risk to the offer" the reading is low, medium or high, and low is good. Meter values are <em>illustrative</em>, following the reasoning on this page, not data.',
      meterHelp: {
        'Fit signal': 'How convinced the interviewers are that you want this job for good reasons. Higher is better.',
        'Professionalism': 'How mature and trustworthy your behaviour looks across the process. Higher is better.',
        'Anchor position': 'Where the first pay number in the process comes from. "Band-based" is best: the discussion starts from what this role pays, not from your current salary.',
        'Negotiation leverage': 'How much weight your request for a better offer carries. Higher is better.',
        'Improvement to offer': 'How likely the offer is to get better after your request: none, unlikely, possible or likely.',
        'Risk to the offer': 'The chance that your behaviour costs you the offer or damages trust. Lower is better; the bar is green when the risk is low.',
        'Relationship on day 1': 'How you and your new manager feel about each other when you start. Higher is better.'
      },
      controls: [
        { id: 'why', label: 'Your "why this company" answer', hint: 'What you say when asked why you want to work here. It is the main test of fit.', type: 'seg', value: 'specific', options: [
          { v: 'generic', l: '"Great company, great culture"', hint: 'Praise that would fit any company. Needs no preparation, and shows none.' }, { v: 'money', l: 'Pay and title', hint: 'Honest, but as the main reason it suggests you will leave for the next higher offer.' }, { v: 'specific', l: 'Three researched reasons', hint: 'The product, a technical problem and the people, each tied to your own experience. Best. The cost is an hour or two of research per company.' }] },
        { id: 'leave', label: 'Your "why are you leaving" answer', hint: 'How you explain the move. The interviewer listens to how you talk about your current employer.', type: 'seg', value: 'toward', options: [
          { v: 'away', l: 'Complain about the employer', hint: 'It may be true, but it is the most common red flag (a mark against you): they wonder what you will say about them.' }, { v: 'vague', l: '"Time for a change"', hint: 'Safe, but empty. It gives no reason to want this job.' }, { v: 'toward', l: 'What I am moving toward', hint: 'One neutral fact about now, then what you want next. Best: true, positive, and the same for every interviewer.' }] },
        { id: 'number', label: 'When asked for expectations', hint: 'Your reply to "what are your salary expectations?" in the first call. It sets the anchor, the starting number for the offer.', type: 'seg', value: 'range', options: [
          { v: 'current', l: 'Give current pay', hint: 'Easy and honest, but the offer then starts from your past salary, not from what this role pays.' }, { v: 'range', l: 'Ask the band, give a researched range', hint: 'Ask for the pay range for the role (the band). If pressed, give a researched range for the level. Best: the discussion starts from the role.' }, { v: 'refuse', l: 'Refuse to discuss', hint: 'Avoids a low anchor, but a flat "no" can stall the process and looks unhelpful.' }] },
        { id: 'lev', label: 'At the offer stage', hint: 'What you do when the company tells you what it will pay.', type: 'seg', value: 'real', options: [
          { v: 'accept', l: 'Accept at once', hint: 'No risk and no friction. Fine if the offer meets your number; otherwise you leave money unclaimed.' }, { v: 'real', l: 'Real alternative, one ask', hint: 'You have a real second offer, or would truly stay where you are, and you make one clear request with a reason. Best balance of gain and goodwill.' }, { v: 'bluff', l: 'Invented competing offer', hint: 'A made-up offer used as pressure. It can be checked, and if they say "take it" you have nothing.' }, { v: 'many', l: 'Many asks, several rounds', hint: 'A new request each time the company agrees. It may win a little more, and it wears out goodwill before you start.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0, Math.min(1, x));
        const fit = c({ generic: 0.35, money: 0.2, specific: 0.9 }[s.why] * 0.6 + { away: 0.1, vague: 0.45, toward: 0.9 }[s.leave] * 0.4);
        const prof = c(1 - (s.leave === 'away' ? 0.45 : 0) - (s.number === 'refuse' ? 0.2 : 0) - (s.lev === 'bluff' ? 0.35 : 0) - (s.lev === 'many' ? 0.25 : 0) - (s.why === 'money' ? 0.1 : 0));
        const anchor = { current: 0.3, range: 0.85, refuse: 0.6 }[s.number];
        const lever = c({ accept: 0.1, real: 0.85, bluff: 0.5, many: 0.55 }[s.lev] * (0.6 + 0.4 * anchor));
        const risk = c((s.lev === 'bluff' ? 0.6 : 0) + (s.lev === 'many' ? 0.3 : 0) + (s.number === 'refuse' ? 0.15 : 0) + (s.leave === 'away' ? 0.2 : 0));
        const rel = c(0.9 - (s.lev === 'many' ? 0.35 : 0) - (s.lev === 'bluff' ? 0.3 : 0) - (s.leave === 'away' ? 0.15 : 0));
        const lvl = (x) => (x >= 0.7 ? 'strong' : x >= 0.45 ? 'mixed' : 'weak');
        const uplift = s.lev === 'accept' ? 'none' : lever >= 0.7 ? 'likely' : lever >= 0.45 ? 'possible' : 'unlikely';
        const metrics = [
          { k: 'Fit signal', v: lvl(fit), s: fit },
          { k: 'Professionalism', v: lvl(prof), s: prof },
          { k: 'Anchor position', v: { current: 'tied to current pay', range: 'band-based', refuse: 'unclear' }[s.number], s: anchor },
          { k: 'Negotiation leverage', v: lvl(lever), s: lever },
          { k: 'Improvement to offer', v: uplift, s: lever * (s.lev === 'accept' ? 0 : 1), hint: 'illustrative' },
          { k: 'Risk to the offer', v: risk >= 0.5 ? 'high' : risk >= 0.25 ? 'medium' : 'low', s: 1 - risk },
          { k: 'Relationship on day 1', v: lvl(rel), s: rel }
        ];
        const notes = [];
        if (s.why === 'generic') notes.push('"Great culture" fits every company. Name the <b>product, the technical problem and the people</b>, each with something you learned while researching.');
        if (s.why === 'money') notes.push('Pay matters to everyone, but as the main reason it suggests you will leave for the next higher offer. Keep pay for the <b>offer stage</b>.');
        if (s.leave === 'away') notes.push('Criticising your employer is the most common motivation red flag. Give one neutral fact, then <b>what you are moving toward</b>.');
        if (s.number === 'current') notes.push('Your current pay anchors the offer to your <b>past</b> band. Ask for the role\'s range, and talk about expectations for <b>this level</b>.');
        if (s.number === 'refuse') notes.push('A flat refusal can stall the process. Deflect politely, ask for the range, and offer a researched range if pressed.');
        if (s.lev === 'bluff') notes.push('An <b>invented</b> offer can be checked, and if the company says "take it" you have nothing. Use real alternatives or market data only.');
        if (s.lev === 'many' && notes.length < 4) notes.push('Many rounds and new asks each time wear out goodwill. Collect everything and make <b>one clear ask</b>.');
        if (s.lev === 'accept' && notes.length < 4) notes.push('Accepting at once is fine if the offer meets your number. Most companies expect a polite ask, and asking once rarely costs an offer.');
        let verdict;
        if (s.lev === 'bluff') verdict = '❌ <b>Bad: bluffing puts the whole offer at risk.</b> An invented offer can be checked, and if it is discovered, trust is gone before your first day. <b>To fix it:</b> use a real alternative or what the level pays, and make one ask.';
        else if (s.leave === 'away') verdict = '❌ <b>Bad: a red flag on motivation.</b> When you complain about your employer, interviewers hear how you will talk about them one day. <b>To fix it:</b> give one neutral fact, then say what you are moving toward.';
        else if (s.why === 'specific' && s.leave === 'toward' && s.number === 'range' && s.lev === 'real') verdict = '✅ <b>Good at every stage.</b> Clear fit, a first number based on the band, and a calm, single ask backed by a real alternative. This is the process to aim for at any level.';
        else if (s.number === 'current') verdict = '⚠ <b>Weak: anchored to the past.</b> The offer will start from your current pay, not from the band for this role. <b>To fix it:</b> ask for the range first, and give a researched range for the level if pressed.';
        else if (s.lev === 'accept') verdict = '👍 <b>A sound process, but with no ask.</b> Right when the offer already meets the number you decided on beforehand. Otherwise you may be leaving money unclaimed. <b>To improve it:</b> make one polite request; that is normal and rarely costs an offer.';
        else verdict = '👍 <b>Workable, not yet strong.</b> Nothing here is a red flag. <b>To improve it:</b> move each row to its strongest option: three researched reasons, a forward-looking reason for leaving, the band first, and one ask. The notes below say which is weakest.';
        return {
          metrics, verdict, notes: notes.slice(0, 4),
          badges: {
            screen: s.number === 'range' ? ['band first', 'ok'] : s.number === 'current' ? ['current pay', 'warn'] : ['stalled', 'warn'],
            hm: s.leave === 'toward' && s.why === 'specific' ? ['clear fit', 'ok'] : s.leave === 'away' ? ['red flag', 'err'] : ['vague', 'warn'],
            neg: s.lev === 'real' ? ['one ask', 'ok'] : s.lev === 'accept' ? ['no ask', 'warn'] : [s.lev === 'bluff' ? 'bluff' : 'many asks', 'err'],
            written: ['in writing', 'ok']
          },
          hide: s.lev === 'accept' ? ['neg', 'alt'] : [],
          flow: s.lev === 'accept' ? ['you>rec', 'rec>screen', 'screen>hm', 'hm>loop', 'loop>lvl', 'lvl>band', 'band>offer', 'written>decide'] : ['you>rec', 'rec>screen', 'screen>hm', 'hm>loop', 'loop>lvl', 'lvl>band', 'band>offer', 'offer>neg', 'alt>neg', 'neg>written', 'written>decide'],
          err: s.lev === 'bluff' ? ['neg'] : [], warn: s.number === 'current' ? ['band'] : [], ok: fit >= 0.7 ? ['hm'] : []
        };
      }
    },

    widget: {
      title: 'Offer comparator and negotiation-script helper',
      caption: 'A calculator for comparing pay packages, with made-up starting numbers. Each column is one package: your current job and two offers. Each row is one part of pay: <b>base salary</b>, <b>bonus</b>, <b>equity</b> (shares) with its <b>vesting</b> schedule (when the shares become yours), a one-time <b>sign-on bonus</b>, and <b>benefits</b>. Amounts are in thousands (k) of any one currency. The bars show each package added up over four years, and the ★ marks the highest. First look at the table of years: Offer B is the highest over four years but pays less than Offer A in year one, because its equity is back-loaded (most of it arrives in years 3 and 4). Then drag <b>Equity value change</b> to a negative number: equity is not guaranteed, and the ranking can change. Then change the numbers to your own. Below the chart, pick a situation and the helper drafts a short, polite script from your numbers, with a note on when that request is a good idea and when it is not.'
    },

    realWorld: {
      intro: 'There is no official guide to motivation questions, but there is a well-known body of practical writing on job-offer negotiation and levelling, and negotiation research has standard terms. Every item links to its source.',
      timeline: [
        { when: '2012', who: 'Patrick McKenzie (patio11)', title: 'Salary Negotiation: Make More Money, Be More Valued', text: 'A widely shared essay for software engineers. Its core points: negotiations are <b>asymmetric</b> because companies do this all the time and candidates rarely do; avoid naming a number first; and small differences at the offer stage <b>compound</b> over a career. The calculator on this page models that compounding.', src: 0 },
        { when: '2016', who: 'Haseeb Qureshi', title: 'Ten Rules for Negotiating a Job Offer', text: 'Rules from a candidate who negotiated several offers at once, including <b>get everything in writing</b>, always keep the door open, information is power, always be positive, and have alternatives. He also cautions that his own result was an outlier, which is worth repeating to yourself.', src: 1 },
        { when: 'Ongoing', who: 'Harvard Program on Negotiation', title: 'BATNA and reservation value', text: 'PON explains <b>BATNA</b> (best alternative to a negotiated agreement) and recommends working it out before talks begin, then comparing any offer with your <b>reservation value</b>: below it, take your alternative. For a job search, your BATNA is your other offer or staying where you are; improving it (more leads) is the strongest preparation.', src: 2 },
        { when: '2020–', who: 'Will Larson, staffeng.com', title: 'Negotiating the offer at staff level', text: 'The StaffEng guide on negotiation points readers to McKenzie\'s essay and notes that when a company has only a few people at your level, it is more likely to be open to <b>bespoke terms</b>. At staff level, the level itself is often the biggest lever.', src: 3 },
        { when: '2020–', who: 'Will Larson, staffeng.com', title: 'Interviewing for staff-plus roles', text: 'The guide says most companies struggle with their staff-plus interview loops, and advises deciding which kinds of process you are willing to take part in. It also notes that some companies advertise level-specific titles, so you can apply at the level you believe fits.', src: 4 },
        { when: '2020', who: 'Will Larson', title: 'Finding the right company', text: 'Larson argues that for people close to staff level, choosing the <b>right company</b> is the most important factor, and that interviewing elsewhere can help because a hiring manager has a reason to make a staff offer. A useful frame for "why this company?": you are choosing where your next level is possible.', src: 5 },
        { when: 'Ongoing', who: 'Levels.fyi', title: 'Comparing levels across companies', text: 'Levels.fyi states that there is no standardised levelling matrix for software engineers across companies and publishes its own mapping built from submitted data. Use such mappings to ask better levelling questions, not as an official equivalence.', src: 6 }
      ],
      lessons: [
        '<b>Prepare the numbers before the first call</b>: researched band, your alternative, your walk-away point.',
        '<b>Compare four-year totals</b>, year by year, and treat equity as uncertain.',
        '<b>Ask once, with a reason, warmly.</b> Then get the result in writing.',
        '<b>The level is the biggest lever.</b> A level change moves the whole band; a negotiation moves you within it.'
      ],
      sources: [
        { title: 'Salary Negotiation: Make More Money, Be More Valued', url: 'https://kalzumeus.com/2012/01/23/salary-negotiation/', pub: 'Kalzumeus, Patrick McKenzie, 2012' },
        { title: 'Ten Rules for Negotiating a Job Offer', url: 'https://www.freecodecamp.org/news/ten-rules-for-negotiating-a-job-offer-ee17cccbdab6', pub: 'freeCodeCamp, Haseeb Qureshi, 2016' },
        { title: 'What is BATNA? How to Find Your Best Alternative to a Negotiated Agreement', url: 'https://www.pon.harvard.edu/daily/batna/translate-your-batna-to-the-current-deal/', pub: 'Program on Negotiation, Harvard Law School' },
        { title: 'Negotiating your offer', url: 'https://staffeng.com/guides/negotiating-the-offer', pub: 'staffeng.com (Will Larson)' },
        { title: 'Interviewing for Staff-plus roles', url: 'https://staffeng.com/guides/interviewing-staff-plus-roles', pub: 'staffeng.com (Will Larson)' },
        { title: 'Finding the right company', url: 'https://lethain.com/finding-the-right-company/', pub: 'Irrational Exuberance (Will Larson)' },
        { title: 'Levels.fyi Standard SWE Level Framework', url: 'https://www.levels.fyi/blog/swe-level-framework.html', pub: 'Levels.fyi' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Who names a number first', '<b>Let them</b>: you learn the band, no risk of anchoring low', '<b>You first</b>: sets a high anchor, but risks being below the band or sounding out of touch', 'Ask for the range (band) first. If pressed, give a researched range for the level, never your current pay'],
        ['What to optimise', '<b>Base salary</b>: certain, compounds with raises', '<b>Equity / bonus</b>: potentially larger, uncertain, schedule matters', 'Base when you value certainty or the equity is illiquid (the shares cannot be sold yet); equity when you believe in the company and can absorb the risk'],
        ['Competing offers', '<b>Mention the fact</b>: strong leverage (weight behind your request) when real and comparable', '<b>Keep it private</b>: avoids looking like a bidding war', 'Mention when it is real and you would genuinely take it. Never invent one'],
        ['Deadline pressure', '<b>Accept to be safe</b>: no risk of losing the offer', '<b>Ask for more time</b>: lets you compare, usually granted for a few days', 'Ask politely for time, with a date. Accept early only if it is clearly your first choice'],
        ['Level vs money', '<b>Higher level, lower pay</b>: wider scope, faster path', '<b>Lower level, higher pay in band</b>: more money now, slower path', 'Level when the role and company fit your growth; money when you will stay a short time or the level gap is small'],
        ['Motivation answers', '<b>Fully candid</b>: "my manager is difficult"', '<b>Forward-looking</b>: true, neutral, about what you want', 'Always forward-looking. Candour about facts, not complaints about people']
      ]
    },

    failures: [
      { f: 'Generic "why us"', detect: 'Your answer would fit any company if you changed the name', fix: 'Three specific reasons from research: product, technical problem, people. Tie each to your experience.' },
      { f: 'Criticising your employer', detect: 'Words like "toxic", "incompetent", "chaos" in your practice answer', fix: 'One neutral fact, then what you are moving toward. Same answer with every interviewer.' },
      { f: 'Anchoring on current pay', detect: 'The first number in the process came from you and was your current salary', fix: 'Ask the range for the role. If pressed, give a researched range for the level, as total compensation.' },
      { f: 'Comparing base only', detect: 'Your comparison sheet has one column', fix: 'Year-by-year totals for four years: base with raises, bonus, equity by schedule, sign-on, benefits.' },
      { f: 'Verbal promises', detect: 'A component was mentioned on a call but is not in the written offer', fix: 'Reply by email restating what you heard, and accept only the written offer that includes it.' },
      { f: 'Negotiating in many rounds', detect: 'You have asked for a third thing after the company met the second', fix: 'List everything you want first; make one ask. Prioritise the one or two that matter most.' },
      { f: 'Wrong level accepted silently', detect: 'The offer level is below what your scope supports and you did not ask why', fix: 'Ask what evidence was missing. Decide on the real level and band, with your alternative in mind.' }
    ],

    interview: [
      { q: 'Why do you want to work here?', a: ans('Three specific reasons. <b>Product</b>: "Your payments platform is the core of the business, and I want to work where backend reliability is the product." <b>Technical problem</b>: "Your engineering blog on moving to an event-driven ledger is exactly the work I did with Kafka and Postgres over the last two years." <b>People and practice</b>: "The engineers I spoke to described written design reviews and on-call that the team owns; that is how I work best." Keep it to about a minute.'), fu: 'What do you know about our architecture? What would worry you about joining?', lvl: 'core' },
      { q: 'Why this role, and why not management?', a: ans('Connect the role to your strengths and your direction: "I want to grow as a <b>technical leader</b>: owning cross-team designs, raising the bar on reliability, mentoring. I have led projects with four or five engineers and enjoyed it, but the work that energises me is the design and the hard problems, not running one-to-ones and hiring. This role is scoped around platform design across teams, which is that path." If you are open to management later, say so honestly.'), fu: 'What would make you change your mind about management?', lvl: 'core' },
      { q: 'Why are you leaving your current job?', a: ans('One neutral fact, then what you are moving <b>toward</b>: "I have been there four years and helped take the order platform from a monolith to six services. The company is now focused on keeping it running, and I want to work on harder distributed-systems problems with a team that is investing in its platform. This role is that." Never criticise a manager or company, even when it is true; the interviewer hears how you might talk about them.'), fu: 'Did something specific happen? What would make you stay?', lvl: 'core' },
      { q: 'Where do you see yourself in five years?', a: ans('Describe growth this role can give, not a job title elsewhere: "Recognised as the person who owns the reliability of a critical part of the platform, influencing design across several teams, with engineers I mentored leading projects of their own. Whether that is a staff title here depends on the ladder, but that scope is what I am aiming for." Avoid "your job" and avoid "running my own startup".'), fu: 'What do you need from a manager to get there?', lvl: 'core' },
      { q: 'What level do you think you are, and why?', a: ans('Name the level and give evidence of <b>scope</b>: "I am targeting staff. In the last two years I led the outbox migration across three teams without managing any of them, wrote the request for comments (RFC), the design proposal, that set our idempotency standard (how services handle repeated requests safely), and I am the escalation point for Postgres performance. That is multi-team, ambiguous work led without authority." Then ask: "How does your ladder describe staff, and what would you want to see from me?" This turns a judgement into a conversation.'), fu: 'What if we see you as senior?', lvl: 'deep' },
      { q: 'Can you explain this gap in your CV (curriculum vitae, your résumé)?', a: ans('Short, factual, unapologetic, and back to the present: "I took eight months off to care for a family member. During the last two months I refreshed my skills: I built a small Spring Boot 3 service with Testcontainers and read up on Postgres 16 changes. I am fully available now." You do not owe private details; one sentence is enough. The interviewer mainly wants to know you are ready.'), fu: 'Are you up to date with current tooling?', lvl: 'core' },
      { q: 'You have had two short jobs in a row. Why?', a: ans('Own the pattern, give a reason for each without blame, and show what you learned about <b>choosing</b>: "The first was a startup that closed after its funding round failed. In the second, the role was described as backend platform work but became mostly front-end; I raised it, it could not change, so I left after ten months. I learned to ask much more specific questions about the day-to-day work, which is why I asked your team about on-call and the roadmap." Then say why this one will last.'), fu: 'How do we know you will stay?', lvl: 'core' },
      { q: 'What are your salary expectations?', a: ans('In an early screen, defer politely and ask for the band: "I am focused on finding the right role and level first. Could you share the range for this position?" If pressed: "Based on my research for staff backend roles in this market, I am looking at total compensation in the range of X to Y, and I am flexible on the mix of base and equity." Use a <b>researched</b> range for the level, not your current pay. Where salary-history questions are restricted, you can decline them; check local rules.'), fu: 'What do you earn now?', lvl: 'core' },
      { q: 'Are you interviewing elsewhere? Where are you in those processes?', a: ans('Be honest and use it to align timing: "Yes, I am in final rounds with two other companies and expect offers in about two weeks. This role is one of my top choices, so I would like to keep the processes in step. Is there anything we can do to schedule the remaining rounds this week?" Do not name the companies unless you want to, and never invent a process.'), fu: 'Which is your first choice?', lvl: 'core' },
      { q: 'Do you have any questions for us?', a: ans('Always yes, and ask questions that help <b>you</b> decide: "What would a great first six months look like in this role?", "How are technical decisions made and written down?", "What is the on-call load, and who fixes the alerts?", "What is the biggest technical risk the team faces this year?", "How do promotions to staff work here?". Ask the hiring manager about expectations, engineers about daily work, and skip pay questions until the offer stage.'), fu: 'Ask a follow-up to their answer; it shows you listened.', lvl: 'core' },
      { q: '(Offer call) "We are offering X. What do you think?"', a: ans('Do not accept or reject on the call. "Thank you, I am really excited about the team and the role. Could you send the full details in writing, including the level, bonus target, equity amount and vesting schedule? I would like a couple of days to review and will come back to you by Thursday." Then compare the four-year totals against your alternative before you respond.'), fu: 'What if they ask for an answer now?', lvl: 'deep' },
      { q: '(Negotiation) "We cannot move on base salary."', a: ans('Accept the constraint warmly and move to other levers: "I understand base is fixed for the level. The gap I am trying to close is in year-one total compensation versus my other offer. Is there flexibility on the sign-on bonus or the equity grant?" Other options: start date, a level re-check, a written review date. Make one combined ask, then decide. If nothing moves and the offer still beats your alternative, accepting is a good outcome.'), fu: 'When would you walk away?', lvl: 'deep' }
    ],

    code: [
      {
        title: 'Python: four-year offer comparison (the logic behind the widget)', lang: 'python',
        code: `from dataclasses import dataclass, field

@dataclass
class Offer:
    name: str
    base: float                  # yearly, any currency
    bonus_pct: float = 0.0       # target bonus, % of base
    equity: float = 0.0          # grant value at today's price, whole schedule
    vest: list[float] = field(default_factory=lambda: [25, 25, 25, 25])  # % per year
    sign_on: float = 0.0         # paid in year 1
    benefits: float = 0.0        # yearly cash value (retirement match etc.)

def yearly(o: Offer, raise_pct: float = 3.0, equity_growth: float = 0.0) -> list[float]:
    out = []
    for y in range(4):
        base = o.base * (1 + raise_pct / 100) ** y
        bonus = base * o.bonus_pct / 100
        eq = o.equity * o.vest[y] / 100 * (1 + equity_growth / 100) ** (y + 1)
        out.append(base + bonus + eq + o.benefits + (o.sign_on if y == 0 else 0))
    return out

offers = [
    Offer("Current", 120_000, 8, 40_000, [25, 25, 25, 25], 0, 6_000),
    Offer("Offer A", 135_000, 10, 120_000, [25, 25, 25, 25], 10_000, 7_000),
    Offer("Offer B", 128_000, 15, 200_000, [5, 15, 40, 40], 20_000, 5_000),
]
for growth in (-20, 0, 15):              # equity is uncertain: test both ways
    print(f"equity growth {growth:+}%/yr")
    for o in offers:
        ys = yearly(o, equity_growth=growth)
        print(f"  {o.name:8} " + " ".join(f"{v:>9,.0f}" for v in ys) + f" | 4y {sum(ys):>10,.0f}")`,
        note: 'Illustrative, made-up numbers. Equity growth is compounded per year and applied to the tranche that vests that year; real grants vest monthly or quarterly and are taxed at vest, which this ignores.'
      },
      {
        title: 'YAML: written-offer checklist', lang: 'yaml',
        code: `# offer-checklist.yaml - fill from the WRITTEN offer, not from the call
company: "Example Co"
received_in_writing: true
deadline: "2026-12-04"            # asked for and received 3 extra days
role:
  title: "Staff Software Engineer"
  level: "staff"                  # matches what the recruiter said?
  team: "Payments platform"
cash:
  base: 0                         # numbers from the document
  bonus_target_pct: 0
  bonus_paid: "yearly, prorated in year 1?"
  sign_on: 0
  sign_on_clawback: "repay if leaving within 12 months?"
equity:
  type: "RSU | options"
  grant_value_or_units: 0
  vesting: [25, 25, 25, 25]       # % per year
  cliff_months: 12
  refreshers: "policy described in writing?"
other:
  start_date: "2027-01-11"
  remote: "2 office days per week"
  on_call: "1 week in 6"
  relocation: "n/a"
verbal_promises_now_written:
  - item: "sign-on bonus"
    in_document: true
open_questions:
  - "How are refreshers decided?"`,
        note: 'If a line in <code>verbal_promises_now_written</code> says <code>false</code>, ask for a revised offer before accepting. Contract and tax terms vary by country; ask a local advisor about anything you do not understand.'
      },
      {
        title: 'YAML: conversation scripts for the offer stage', lang: 'yaml',
        code: `# scripts.yaml - short, positive, one ask each
on_receiving_offer: >
  Thank you, I am excited about the team and the work. Could you send
  the full offer in writing, including level, bonus target, equity and
  vesting? I will come back to you by Thursday.

expectations_in_screen: >
  I want to make sure the level is right first. Could you share the
  range for this role? If it helps, for staff backend roles my research
  points to a total compensation range of X to Y, and I am flexible
  on the mix.

counter_with_competing_offer: >
  This is my first choice for the work itself. My other offer comes to
  about N more over four years, mostly in equity. If you can close that
  gap on the equity grant, I am ready to sign this week.

counter_without_competing_offer: >
  I am very keen to join. Based on what I found for this level, I was
  expecting base salary nearer to X. Is there flexibility there, or on
  the sign-on bonus?

ask_for_time: >
  I want to give this a proper answer. I am finishing two other processes
  this week; could we extend the deadline to Monday?

decline_politely: >
  Thank you for the offer and for the time your team spent with me.
  I have decided to accept another role that fits my goals more closely.
  I hope our paths cross again.`,
        note: 'Say "ready to sign" only if it is true: if they meet the ask, you are expected to accept. Replace X, Y and N with researched numbers.'
      }
    ],

    related: ['behavioural-interviews', 'ownership-failure-stories', 'design-leadership-story', 'stakeholder-communication', 'conflict-resolution']
  });
})();
