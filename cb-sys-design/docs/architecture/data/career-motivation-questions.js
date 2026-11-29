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
      problem: 'A strong backend engineer passes every technical round, then loses ground in the conversations around them. In the recruiter screen he names a number first and anchors low. Asked why he is leaving, he criticises his manager. At the offer stage he compares base salaries only, misses a back-loaded equity schedule, and accepts a verbal promise of a sign-on bonus that never appears in the contract.',
      idea: 'Treat these questions as part of the interview, with their own preparation. Motivation questions check <b>fit and judgement</b>: a researched reason to join, a positive reason to move, and a plan that matches the role. Levelling questions check <b>scope</b>. Offer questions are a <b>negotiation</b>: know your <b>alternative</b> (BATNA) and your walk-away point, compare <b>total compensation</b> year by year, stay positive, and get everything <b>in writing</b>.',
      insight: 'Every answer here is about <b>the future, not the past</b>. "Why are you leaving?" is really "what are you looking for?". "What level are you?" is really "what scope have you owned?". And an offer negotiation is a conversation with your future colleagues, so it should be firm on numbers and warm in tone. Recruiters expect professional negotiation; what they remember is how you did it.',
      numbers: [
        { v: '4 yrs', l: 'a common equity vesting period; compare offers over the whole period, not year 1 (rule of thumb)' },
        { v: '3', l: 'reasons to join, specific to this company: product, problem, people (rule of thumb)' },
        { v: '0', l: 'verbal promises you rely on; if it is not in the written offer, it is not in the offer (rule)' }
      ]
    },

    intro: {
      what: 'Around the technical rounds sit a set of conversations about <b>you</b>: why you want this job, why you are moving, where you want to go, which <b>level</b> you fit, and what it will take to hire you. They happen in recruiter screens, hiring-manager calls and the offer stage. They are scored too, informally at first and then in the <b>offer</b> itself. The STAR method on <a href="behavioural-interviews.html">Behavioural Interviews & STAR Stories</a> still helps for the stories you use as evidence.',
      analogy: {
        icon: '🏠',
        title: 'Renting a flat, from both sides',
        text: 'A landlord asks why you are moving and how long you plan to stay; you ask about the neighbours, the heating and the length of the lease. Both sides are checking fit, and nobody signs before the terms are on paper. The rent is negotiable within a range set by the market and by each side\'s alternatives. The analogy breaks in one place: a job is a long relationship with people you will work with daily, so the tone of the negotiation matters more than with a landlord.'
      },
      problem: 'A senior engineer gets two offers. One has a higher base salary; the other has a larger equity grant that vests mostly in years three and four, and a sign-on bonus mentioned only on the phone. He picks the higher base without adding up four years, and does not ask for the bonus in writing. <b>How do you answer the motivation questions convincingly, and then compare and negotiate offers without hurting your case?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Wing it, take the first number',
          text: 'The obvious approach: be honest and easy-going. Say what you earn now when asked, accept the first offer that beats it, and compare offers by base salary.',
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
          text: 'Your first number sets the <b>anchor</b>, often below the band for the level. Base-only comparison hides equity and bonus differences. A verbal promise is not in the contract, and after you sign there is no leverage left.',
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
          text: 'Research the <b>level and band</b> first. Let the company make the first offer where you can. Compare offers on <b>four-year total compensation</b>, know your alternative, ask once with a clear reason, and accept only a <b>written</b> offer.',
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
        { term: 'Total compensation', def: 'Everything you are paid in a year: base salary, bonus, equity that vests that year, sign-on bonus and the cash value of benefits.' },
        { term: 'Vesting schedule', def: 'When granted equity becomes yours, for example a quarter each year over four years.' },
        { term: 'Cliff', def: 'A period, often the first year, before any equity vests at all.' },
        { term: 'Band', def: 'The salary or compensation range a company sets for one level.' },
        { term: 'Anchor', def: 'The first number named in a negotiation, which tends to pull the final result toward it.' },
        { term: 'BATNA', def: 'Best Alternative To a Negotiated Agreement: what you will do if this deal does not happen.' },
        { term: 'Levelling', def: 'The decision about which job level (senior, staff…) your evidence supports, which sets the band.' },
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
      inputs: [
        { id: 'base', label: 'Base salary in the offer (thousands, any currency)', min: 40, max: 400, step: 5, value: 150, unit: 'k' },
        { id: 'ask', label: 'Increase you ask for on base', min: 0, max: 20, step: 1, value: 7, unit: '%' },
        { id: 'raise', label: 'Typical yearly raise after joining', min: 0, max: 10, step: 0.5, value: 3, unit: '%' },
        { id: 'years', label: 'Years you expect to stay', min: 1, max: 10, value: 4, unit: 'yr' },
        { id: 'p', label: 'Chance the company agrees (your estimate)', min: 0, max: 100, step: 5, value: 50, unit: '%' },
        { id: 'bonus', label: 'Bonus target as % of base', min: 0, max: 40, step: 5, value: 10, unit: '%' }
      ],
      outputs: [
        { label: 'Extra base in year 1 if agreed', fmt: 'raw', f: (v) => (v.base * v.ask / 100).toFixed(1) + 'k' },
        { label: 'Extra base + bonus over your whole stay (raises compound on it)', fmt: 'raw', f: (v) => { let s = 0, d = v.base * v.ask / 100; for (let y = 0; y < v.years; y++) s += d * Math.pow(1 + v.raise / 100, y) * (1 + v.bonus / 100); return s.toFixed(1) + 'k'; } },
        { label: 'Expected value of asking (× chance it is agreed)', fmt: 'raw', f: (v) => { let s = 0, d = v.base * v.ask / 100; for (let y = 0; y < v.years; y++) s += d * Math.pow(1 + v.raise / 100, y) * (1 + v.bonus / 100); return (s * v.p / 100).toFixed(1) + 'k'; } },
        { label: 'Raises needed later to reach the same base', fmt: 'raw', f: (v) => { if (!v.ask) return 'none'; if (!v.raise) return 'never, with no raises'; const n = Math.log(1 + v.ask / 100) / Math.log(1 + v.raise / 100); return n.toFixed(1) + ' years of typical raises'; } },
        { label: 'Size of the ask', fmt: 'raw', f: (v) => v.ask === 0 ? 'no ask: nothing gained, nothing risked' : v.ask <= 10 ? '✓ ordinary request, easy to justify (rule of thumb)' : v.ask <= 15 ? '⚠ needs a clear reason: competing offer or level' : '⚠ large: usually means a level or band question, not a negotiation' },
        { label: 'Bonus at target, year 1 (after ask)', fmt: 'raw', f: (v) => (v.base * (1 + v.ask / 100) * v.bonus / 100).toFixed(1) + 'k' }
      ],
      note: 'The compounding argument from Patrick McKenzie\'s 2012 essay, as a calculator: a raise negotiated at the offer stage is the base that every later percentage raise multiplies. Extra over the stay is <code>Σ ask × base × (1 + raise)^y × (1 + bonus%)</code>. The chance of agreement and the "ordinary ask" bands are <em>your estimate</em> and <em>rules of thumb</em>, not data. Currency-neutral; no market figures are implied.'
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
        id: 'screen', title: 'The expectations question in a recruiter screen', tone: 'warn',
        steps: [
          { text: 'Twenty minutes into the screen: "What are your <b>salary expectations</b>?" Whoever names a number first sets the <b>anchor</b>.', flow: ['you>rec', 'rec>screen'], badges: { screen: 'expectations?' } },
          { text: 'You answer: "I want to understand the level first. What is the <b>range for this role</b>?" Many recruiters will share it; some places require ranges in job ads.', flow: ['screen>rec'], ok: ['you'], badges: { rec: 'shares band' } },
          { text: 'If pressed, give a <b>researched range</b> for the level, phrased as total compensation, and say you are flexible on the mix. Never your current salary as the anchor.', nodes: ['you'], warn: ['screen'], badges: { you: ['researched range', 'ok'] }, tone: 'warn' },
          { text: 'You close with your <b>motivation</b> in one sentence, so the recruiter writes "strong interest" next to the number.', flow: ['screen>hm'], ok: ['screen'], tone: 'ok' }
        ]
      },
      {
        id: 'downlevel', title: 'Down-levelled after the loop', tone: 'err',
        steps: [
          { text: 'You interviewed for <b>staff</b>. The debrief found strong technical evidence but stories of mostly single-team scope.', flow: ['hm>loop', 'loop>lvl'], warn: ['lvl'], badges: { lvl: ['senior', 'warn'] } },
          { text: 'The offer comes at <b>senior</b>. The band is lower, and no negotiation inside a band closes that gap.', flow: ['lvl>band', 'band>offer'], err: ['band', 'offer'], badges: { band: ['lower band', 'err'] }, tone: 'err' },
          { text: 'You ask, calmly, <b>what evidence</b> was missing, and whether one more conversation focused on cross-team work is possible. Some companies allow it; many do not.', flow: ['offer>neg'], badges: { neg: 'ask why' } },
          { text: 'If the level stands, decide on the real offer: the four-year total at <b>senior</b>, the promotion path, and your alternative. Accepting a level is a choice, not a defeat.', flow: ['alt>neg', 'neg>written', 'written>decide'], warn: ['decide'], badges: { alt: 'compare' } }
        ]
      },
      {
        id: 'compete', title: 'Negotiating with a competing offer', tone: 'ok',
        steps: [
          { text: 'You have two offers. On a <b>four-year total</b>, offer B is higher, mainly through equity; you prefer company A for the work.', flow: ['band>offer', 'alt>neg'], badges: { alt: ['offer B', 'ok'] } },
          { text: 'You call A\'s recruiter: thanks, clear interest, the <b>fact</b> of B\'s total, and <b>one specific ask</b>: "If you can close the gap on equity, I am ready to sign."', flow: ['offer>neg'], ok: ['neg'], badges: { neg: ['one clear ask', 'ok'] } },
          { text: 'The recruiter takes it to the compensation team. You do not add new asks while you wait, and you answer quickly when they call back.', flow: ['neg>offer', 'band>offer'], badges: { offer: 'revised' } },
          { text: 'A improves the equity grant. You ask for the revised offer <b>in writing</b>, check every term, then accept and decline B politely.', flow: ['offer>neg', 'neg>written', 'written>decide'], ok: ['written', 'decide'], badges: { written: ['in writing', 'ok'] }, tone: 'ok' }
        ]
      },
      {
        id: 'verbal', title: 'Exploding deadline and a verbal promise', tone: 'err',
        steps: [
          { text: 'A verbal offer arrives with a <b>48-hour deadline</b> and "we will add a sign-on bonus, don\'t worry".', flow: ['band>offer'], warn: ['offer'], badges: { offer: ['48 h', 'warn'] } },
          { text: 'Under pressure you accept by phone. The written offer arrives <b>without the bonus</b>.', flow: ['offer>neg', 'neg>written'], err: ['written'], badges: { written: ['bonus missing', 'err'] } },
          { text: 'You have already accepted, and your leverage is gone. The recruiter "will check", and the answer is no.', flow: ['written>decide'], err: ['decide'], tone: 'err' },
          { text: 'The better path: ask for the offer <b>in writing</b> first, and politely ask for a few more days to finish other processes. Many companies extend a deadline when asked.', flow: ['alt>neg', 'neg>written'], ok: ['neg'], badges: { neg: ['ask for time', 'ok'] }, tone: 'ok' }
        ]
      },
      {
        id: 'why', title: '"Why are you leaving?" with a difficult manager', tone: 'ok',
        steps: [
          { text: 'The real reason: a manager who reverses decisions and a team that is shrinking. The hiring manager asks <b>why you are leaving</b>.', flow: ['screen>hm'], badges: { hm: 'why leaving?' } },
          { text: 'The tempting answer criticises the manager. The interviewer hears a person who may say the same about <b>them</b> one day.', nodes: ['hm'], warn: ['you'], badges: { you: ['complaint', 'warn'] } },
          { text: 'You answer <b>toward</b> something: "I have done my best work owning systems end to end, and I want a team investing in its platform for several years. That is less true where I am now."', nodes: ['you'], ok: ['you'], badges: { you: ['toward', 'ok'] } },
          { text: 'One true, neutral fact, then the future. The manager writes "clear motivation", and the reason matches what you told the recruiter.', flow: ['hm>loop'], ok: ['hm'], tone: 'ok' }
        ]
      }
    ],

    knobs: {
      intro: 'Four choices across the process, from the first screen to the offer. Meter values are <em>illustrative</em>, following the reasoning on this page, not data.',
      controls: [
        { id: 'why', label: 'Your "why this company" answer', type: 'seg', value: 'specific', options: [
          { v: 'generic', l: '"Great company, great culture"' }, { v: 'money', l: 'Pay and title' }, { v: 'specific', l: 'Three researched reasons' }] },
        { id: 'leave', label: 'Your "why are you leaving" answer', type: 'seg', value: 'toward', options: [
          { v: 'away', l: 'Complain about the employer' }, { v: 'vague', l: '"Time for a change"' }, { v: 'toward', l: 'What I am moving toward' }] },
        { id: 'number', label: 'When asked for expectations', type: 'seg', value: 'range', options: [
          { v: 'current', l: 'Give current pay' }, { v: 'range', l: 'Ask the band, give a researched range' }, { v: 'refuse', l: 'Refuse to discuss' }] },
        { id: 'lev', label: 'At the offer stage', type: 'seg', value: 'real', options: [
          { v: 'accept', l: 'Accept at once' }, { v: 'real', l: 'Real alternative, one ask' }, { v: 'bluff', l: 'Invented competing offer' }, { v: 'many', l: 'Many asks, several rounds' }] }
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
        if (s.lev === 'bluff') verdict = '❌ <b>Bluffing is a real risk.</b> If it is discovered, trust is gone before your first day.';
        else if (s.leave === 'away') verdict = '❌ <b>Motivation red flag.</b> Interviewers hear how you will talk about them one day.';
        else if (s.why === 'specific' && s.leave === 'toward' && s.number === 'range' && s.lev === 'real') verdict = '✅ <b>Strong all the way through:</b> clear fit, band-based anchor, and a calm, single ask backed by a real alternative.';
        else if (s.number === 'current') verdict = '⚠ <b>Anchored to the past.</b> The offer will start from your current pay, not from the band.';
        else if (s.lev === 'accept') verdict = '👍 <b>Good process, money left on the table.</b> One polite ask is normal.';
        else verdict = '👍 <b>Workable.</b> Fix the weakest choice in the notes.';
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
      caption: 'Enter up to three packages (your current job and two offers) in any one currency. The comparator totals <b>base with yearly raises, bonus at target, equity by vesting schedule</b> (with an optional yearly growth or fall in its value), <b>sign-on</b> and <b>benefits</b>, year by year over four years. Then pick a situation and the helper drafts a short, polite script with your own numbers. Defaults are made-up examples; equity values are uncertain, so try a negative growth rate too.'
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
        ['Who names a number first', '<b>Let them</b>: you learn the band, no risk of anchoring low', '<b>You first</b>: sets a high anchor, but risks being below the band or sounding out of touch', 'Ask for the range first. If pressed, give a researched range for the level, never your current pay'],
        ['What to optimise', '<b>Base salary</b>: certain, compounds with raises', '<b>Equity / bonus</b>: potentially larger, uncertain, schedule matters', 'Base when you value certainty or the equity is illiquid; equity when you believe in the company and can absorb the risk'],
        ['Competing offers', '<b>Mention the fact</b>: strong leverage when real and comparable', '<b>Keep it private</b>: avoids looking like a bidding war', 'Mention when it is real and you would genuinely take it. Never invent one'],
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
      { q: 'What level do you think you are, and why?', a: ans('Name the level and give evidence of <b>scope</b>: "I am targeting staff. In the last two years I led the outbox migration across three teams without managing any of them, wrote the RFC that set our idempotency standard, and I am the escalation point for Postgres performance. That is multi-team, ambiguous work led without authority." Then ask: "How does your ladder describe staff, and what would you want to see from me?" This turns a judgement into a conversation.'), fu: 'What if we see you as senior?', lvl: 'deep' },
      { q: 'Can you explain this gap in your CV?', a: ans('Short, factual, unapologetic, and back to the present: "I took eight months off to care for a family member. During the last two months I refreshed my skills: I built a small Spring Boot 3 service with Testcontainers and read up on Postgres 16 changes. I am fully available now." You do not owe private details; one sentence is enough. The interviewer mainly wants to know you are ready.'), fu: 'Are you up to date with current tooling?', lvl: 'core' },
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
