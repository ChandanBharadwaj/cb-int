(function () {
  const ILL = '<em>Illustrative project with made-up numbers. Use it as a pattern and put your own system in.</em><br>';

  SD.register({
    slug: 'design-leadership-story',
    domain: 9,
    title: 'Telling the Story of a Design You Led',
    examples: 'Staff-engineer interviews, design review',
    tagline: 'Present a system you designed in <b>seven parts</b>: context and constraints, options, the decision and its <b>trade-off</b>, your role, the measured outcome, <b>what went wrong</b>, and what you would change. Draw as you talk, and know your numbers three questions deep.',
    tldr: {
      problem: 'Asked "tell me about a system you designed", most engineers give an <b>architecture tour</b>: every box in the diagram and every technology, in the order they were built. There is no problem, no alternative, no trade-off (what was given up) and no "I". The interviewer learns that a system exists, not whether you can design one.',
      idea: 'Tell it as a <b>decision story</b> in seven parts. (1) The problem and the <b>constraints</b>, the limits you did not choose, that made it hard. (2) The <b>two or three options</b> you weighed. (3) The one you chose and <b>what you gave up</b> for it. (4) What <b>you</b> personally did. (5) The result as a number before and after. (6) What went wrong. (7) What you would change. Offer the last two without being asked. Take ten to fifteen minutes, and draw a simple diagram as you speak.',
      insight: 'In a hypothetical system-design round ("design a URL shortener") the interviewer tests whether you <i>can</i> reason about a design. In this round they test whether you <b>did</b>: real constraints, real numbers, real mistakes. Your job level is decided in the <b>depth probes</b>: chains of follow-up questions on one point, each a level deeper. A person who made the decisions gets more precise with each "why"; a person who watched gets vaguer.',
      numbers: [
        { v: '7 parts', l: 'context, options, decision, role, outcome, what went wrong, what you would change' },
        { v: '10–15 min', l: 'for the uninterrupted telling; the rest of the slot belongs to probes (rule of thumb)' },
        { v: '3 levels', l: 'of "why?" to prepare for each key decision (rule of thumb)' }
      ]
    },

    intro: {
      what: 'Interviews for senior and staff engineers often include one question, or a whole round, about <b>a real system you designed or led</b>. The question is "tell me about a system you designed". A full round on it is called a <b>project deep-dive</b>: the interviewer spends 45–60 minutes on one of your past projects.<br><br>The interviewer wants to find out three things. <b>Scope</b>: how big was the problem, and how many teams did it touch? <b>Judgement</b>: did you see more than one way to solve it, and did you pick one for good reasons? <b>Depth</b>: do you understand why your own design works, several questions down? They write a rating for each, and that decides your level.<br><br>A <b>design story</b> is your prepared, spoken answer. It is built around the <b>decision</b>, because a decision is what shows judgement. A decision needs three things to be visible: the <b>constraints</b> (limits you did not choose, such as a deadline or a small team), the <b>options</b> you compared, and the <b>trade-off</b> (what you knowingly gave up to get what you wanted).<br><br>The story has seven parts, in this order: <b>context</b> and constraints, <b>options</b>, the <b>decision</b> and its trade-off, <b>your role</b>, the measured <b>outcome</b>, <b>what went wrong</b>, and <b>what you would change</b>. You draw a small diagram while you talk, and you keep a private <b>numbers sheet</b>: the ten to fifteen figures behind the story (load, data size, response time, cost, team size).<br><br>The round is half presentation and half cross-examination. After, or during, your telling the interviewer asks <b>depth probes</b>: "why this and not that?", "how does it handle X?", "what if the load were ten times higher?". They keep going until you reach the edge of what you know. Reaching the edge is normal. How deep it is, and how honestly you behave there, is what gets scored.<br><br>This matters because the same project can be rated at very different levels. Told as a list of components, it is evidence of nothing. Told as a decision with its cost, your part and an honest mistake, it is evidence of senior or staff judgement.',
      analogy: {
        icon: '🧗',
        title: 'A climber explaining a route they actually climbed',
        text: 'Anyone can describe a mountain from a map. A climber who was there tells you why they took the east ridge, what the weather forced them to give up, where they nearly turned back, and what they would pack next time. The details that only come from being there are the proof. The analogy is imperfect in one way: in an interview you must also say which parts the rest of the team climbed.'
      },
      problem: 'A tech lead spent five months making a checkout service survive outages in the services it calls. In the interview she lists the parts: Kafka (a message queue), the outbox table, Resilience4j (a library that stops calling a failing service) and the dashboards.<br><br>The interviewer asks: "Why an outbox and not change data capture?" Both are ways to publish an event reliably after a database change. An <b>outbox</b> is a table you write the event into, in the same transaction as the business change. <b>Change data capture</b> reads the database\'s own change log instead. She chose between them five months ago, and she has never put the reason into words. She stalls.<br><br>Nothing in her answer was false. But the interviewer heard no problem, no comparison, no cost and no "I", so the notes say "described a system; could not assess design judgement". The work was at staff level and the evidence was not.<br><br>The question this page answers is: <b>how do I present my own design so that my judgement, my role and my results are visible?</b>',
      story: [
        {
          stage: 'naive',
          title: 'The architecture tour',
          text: 'The obvious approach: describe the system. You know it well, so you walk through every component and technology in the order you built them. <b>This works until the interviewer asks "why?"</b>, because a list of parts contains no reasons.',
          scene: {
            nodes: [
              { id: 'you', label: 'You', sub: '"so we have…"', kind: 'person', at: [70, 0] },
              { id: 'tour', label: 'Tour', sub: 'box after box', kind: 'compute', at: [210, 110] },
              { id: 'int', label: 'Interviewer', sub: 'listens', kind: 'person', at: [350, 0] }
            ],
            edges: [{ from: 'you', to: 'tour' }, { from: 'tour', to: 'int' }],
            flow: ['you>tour', 'tour>int']
          }
        },
        {
          stage: 'breaks',
          title: 'No problem, no options, no "I"',
          text: 'Ten minutes in, the interviewer still does not know <b>what was hard</b> or <b>what you decided</b>. They probe: "why this and not that?" You have no prepared answer and no number. <b>This is the problem:</b> the round rates design judgement, and a tour shows none. The feedback says "described a system; could not assess design judgement".',
          scene: {
            nodes: [
              { id: 'you', label: 'You', sub: 'no numbers ready', kind: 'person', at: [70, 0] },
              { id: 'tour', label: 'Tour', sub: '10 min of boxes', kind: 'compute', at: [210, 110] },
              { id: 'int', label: 'Interviewer', sub: '"why not X?"', kind: 'person', at: [350, 0] },
              { id: 'rub', label: 'Assessment', sub: 'judgement: ?', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'you', to: 'tour' }, { from: 'tour', to: 'int' }, { from: 'int', to: 'you' }, { from: 'tour', to: 'rub' }],
            flow: ['you>tour', 'tour>int', 'int>you', 'tour>rub'],
            warn: ['tour', 'you'], err: ['rub'],
            badges: { you: ['stalls', 'warn'], rub: ['no signal', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'A decision story with numbers',
          text: 'You open with the <b>problem and constraints</b>, show the <b>options</b>, state the <b>decision and its cost</b>, name <b>your part</b>, give the <b>result</b>, and volunteer <b>what went wrong</b>. <b>This is the fix because</b> each part is one thing the interviewer rates, and each probe lands on something you prepared. Use a different format only for a different question: a short "tell me about a time" question needs a 2–3 minute story, and an invented design problem needs no history at all.',
          scene: {
            nodes: [
              { id: 'you', label: 'You', sub: 'numbers sheet', kind: 'person', at: [70, 0] },
              { id: 'tour', label: 'Story', sub: '7 parts · 12 min', kind: 'compute', at: [210, 110] },
              { id: 'int', label: 'Interviewer', sub: 'probes 3 deep', kind: 'person', at: [350, 0] },
              { id: 'dia', label: 'Diagram', sub: 'drawn as you talk', kind: 'store', at: [70, 220] },
              { id: 'rub', label: 'Assessment', sub: 'judgement: strong', kind: 'policy', at: [350, 220] }
            ],
            edges: [{ from: 'you', to: 'tour' }, { from: 'tour', to: 'int' }, { from: 'int', to: 'you' }, { from: 'tour', to: 'dia' }, { from: 'tour', to: 'rub' }],
            flow: ['you>tour', ['tour>dia', 'tour>int'], 'int>you', 'tour>rub'],
            ok: ['tour', 'rub'],
            badges: { rub: ['evidence', 'ok'] }
          }
        }
      ],
      usedBy: ['Staff and principal engineer interview loops', 'Project deep-dive / "past project" rounds', 'Retrospective rounds for engineering leaders', 'Promotion packets and promotion committees', 'Internal design reviews and architecture forums'],
      whenToUse: [
        '"Tell me about a system you designed", "walk me through your most complex project", or a scheduled <b>project deep-dive</b> round',
        'A <b>promotion case</b> or a design review where you must explain a past decision to people who were not there',
        'Any time someone senior asks "why is it built this way?" about your system'
      ],
      whenNot: [
        'A <b>hypothetical</b> design question ("design a URL shortener"): there you gather requirements live and nobody expects history',
        'A short behavioural question about one event: use a 2–3 minute STAR (situation, task, action, result) story from <a href="behavioural-interviews.html">Behavioural Interviews &amp; STAR Stories</a>',
        'Proposing a <b>new</b> design at work: write a request for comments (RFC), a design proposal that colleagues review, and record the outcome, as in <a href="rfcs-adrs.html">RFCs &amp; ADRs</a>'
      ],
      glossary: [
        { term: 'Design story', def: 'Your prepared, spoken account of one real system you designed or led, built around the decisions you made.' },
        { term: 'Project deep-dive', def: 'An interview round spent on one of your past projects, mostly through follow-up questions.' },
        { term: 'Architecture tour', def: 'The weak way to answer: naming every component in turn without the problem, the alternatives or your part.' },
        { term: 'Constraint', def: 'A limit you did not choose: deadline, team size, budget, existing systems, regulation.' },
        { term: 'Trade-off', def: 'What you knowingly gave up to get what you wanted, such as immediate consistency for availability.' },
        { term: 'Depth probe', def: 'A chain of follow-up questions on one point, each a level deeper, until you reach the edge of what you know.' },
        { term: 'Levels of "why?"', def: 'How many follow-ups in a row you can answer on one decision. Level 1 is "why this option?", level 2 is "how does it work?", level 3 is "what if conditions change?".' },
        { term: 'Numbers sheet', def: 'Your private list of the figures behind the story: load, data size, latency (response time), cost, team, dates.' },
        { term: 'Outbox pattern', def: 'Writing an event to a table in the same database transaction as the business change, and publishing it afterwards. A small program called the relay does the publishing.' },
        { term: 'Change data capture', def: 'Publishing events by reading the log of changes that the database itself keeps, instead of writing them to a table.' },
        { term: 'Circuit breaker', def: 'Code that stops calling a service that keeps failing, so one slow dependency does not block everything else.' },
        { term: 'Idempotent', def: 'Safe to run twice: processing the same message again does not change the result.' },
        { term: 'p99', def: 'The 99th percentile response time: 99% of requests are faster than this, so it describes the slowest 1%.' },
        { term: 'Scope', def: 'How much of the organisation the work touched: your task, your team, several teams.' },
        { term: 'Hindsight', def: 'What you know now that you did not know then; the source of "what I would change".' }
      ]
    },

    requirements: {
      functional: [
        '<b>Problem before solution.</b> Open with who was hurt, how badly, and the constraints. Thirty seconds, one number',
        '<b>Show the options.</b> Two or three real alternatives and the criteria you used. A design with no alternatives was not a decision',
        '<b>State the trade-off.</b> Say what you gave up and who paid for it. "No downsides" means you did not look',
        '<b>Name your role.</b> "I wrote the design, I chose X, I built Y; Sam built Z." Scope and decisions, not job title',
        '<b>Outcome as before → after</b>, with how and when you measured it',
        '<b>Volunteer what went wrong</b> and what you would change, before you are asked'
      ],
      nonFunctional: [
        '<b>Length</b>: 10–15 minutes uninterrupted; a 2-minute and a 5-minute version of the same story (rule of thumb)',
        '<b>Diagram</b>: 5–8 boxes, drawn in the order of the story, readable from across a table',
        '<b>Numbers</b>: 10–15 figures you can say without notes: load, data size, latency, availability, cost, team, duration',
        '<b>Depth</b>: each key decision survives three levels of "why?" and one "what if?"',
        '<b>Honesty</b>: "I do not know, but here is how I would work it out" at the edge of your knowledge',
        '<b>Confidentiality</b>: no customer names, revenue or security detail; ratios and rounded figures instead'
      ],
      outOfScope: [
        '<b>The architecture tour</b>: every component, no problem, no decision',
        '<b>Technology list as design</b>: "we used Kafka, Redis and Kubernetes" explains nothing about why',
        '<b>The flawless project</b>: nothing went wrong, nothing would change. Nobody believes it',
        '<b>Borrowed scope</b>: presenting the whole platform when you owned one service. Probes find the boundary',
        '<b>Answering a different question</b>: redesigning the system live as if it were a hypothetical round'
      ]
    },

    calculator: {
      intro: 'This plans the time of one interview round about your project. The <b>slot</b> is the whole round. The interviewer uses part of it for <b>probes</b> (follow-up questions), and what is left is <b>your telling</b>, the part you can prepare word for word. The model also counts how many probe questions to expect and compares that with how many answers you have prepared: your key <b>decisions</b> times the <b>levels of "why?"</b> you can answer for each. Look for the ✓ and ⚠ marks. With the starting values the telling is a little long and you have fewer prepared answers than expected probes. Try raising the decisions and the levels until the last result shows ✓ covered. Then set the boxes to 16 and see drawing take over the telling.',
      inputs: [
        { id: 'slot', label: 'Length of the round or question slot', help: 'Total time for this topic. A full project deep-dive is 45–60 minutes; a single question may be 10–15.', min: 10, max: 60, step: 5, value: 45, unit: 'min' },
        { id: 'probe', label: 'Share of the slot the interviewer spends on follow-up questions', help: 'How much of the time the interviewer drives with questions. In a deep-dive this is usually most of it.', min: 0, max: 80, step: 5, value: 65, unit: '%' },
        { id: 'boxes', label: 'Boxes in your diagram', help: 'How many components you draw. Fewer is better: 5 to 8 is the target.', min: 3, max: 16, value: 7 },
        { id: 'sec', label: 'Seconds to draw and explain one box', help: 'How long you spend on each box while drawing it.', min: 10, max: 60, step: 5, value: 25, unit: 's' },
        { id: 'dec', label: 'Key decisions in the story', help: 'The choices you made that the interviewer is likely to question, such as "outbox instead of change data capture".', min: 1, max: 6, value: 3 },
        { id: 'depth', label: 'Levels of "why?" prepared per decision', help: 'How many follow-ups in a row you can answer on each decision. Higher is better; 3 is the target.', min: 1, max: 4, value: 3 }
      ],
      outputs: [
        { label: 'Your uninterrupted telling', help: 'The time left for your own story. Aim for 10 to 15 minutes. Above 15 is too long; under 5 means use the short version of the story.', fmt: 'raw', f: (v) => { const m = v.slot * (1 - v.probe / 100); return m.toFixed(1) + ' min' + (m > 15 ? ' ⚠ long: offer a short version first' : m < 5 ? ' (use the 2–5 minute version)' : ' ✓'); } },
        { label: 'Words to prepare at 140 words a minute', help: 'The size of the story if you wrote it out, at a normal speaking speed.', f: (v) => Math.round(v.slot * (1 - v.probe / 100) * 140) },
        { label: 'Average time per part (7 parts)', help: 'The telling divided evenly over the seven parts of the story. A guide, not a rule: the options and the decision deserve more.', fmt: 'raw', f: (v) => Math.round(v.slot * (1 - v.probe / 100) * 60 / 7) + ' s' },
        { label: 'Time spent drawing', help: 'Boxes times seconds per box, and its share of your telling. Lower is better. Above 40% the diagram is crowding out the story.', fmt: 'raw', f: (v) => { const d = v.boxes * v.sec / 60, m = v.slot * (1 - v.probe / 100), p = m ? d / m : 9; return d.toFixed(1) + ' min = ' + Math.round(p * 100) + '% of the telling' + (p > 0.4 ? ' ⚠ too many boxes' : ' ✓'); } },
        { label: 'Follow-up questions to expect (about 1.5 min each)', help: 'The probing time divided by 1.5 minutes per question.', f: (v) => Math.round(v.slot * v.probe / 100 / 1.5) },
        { label: 'Prepared answers vs follow-ups expected', help: 'The first number should be at least as large as the second. If it is smaller, the result says how many more answers to prepare.', fmt: 'raw', f: (v) => { const have = v.dec * v.depth + 4, need = Math.round(v.slot * v.probe / 100 / 1.5); return have + ' vs ' + need + (have >= need ? ' ✓ covered' : ' ⚠ prepare ' + (need - have) + ' more'); } }
      ],
      note: '<b>How the numbers are worked out.</b> Your telling is <code>slot × (1 − share spent on follow-ups)</code>. Drawing time is <code>boxes × seconds per box</code>. Prepared answers are <code>decisions × levels</code> plus four standard ones: your role, the result, what went wrong, and what you would change. Follow-ups expected is the probing time divided by 1.5 minutes. The 1.5 minutes per question and all thresholds are <em>rules of thumb</em>. <b>What to notice:</b> in a 45-minute deep-dive the interviewer usually drives most of the time, so plan a telling of 10–15 minutes and expect to be interrupted. When drawing takes more than about 40% of the telling, cut boxes.'
    },

    api: [
      { m: 'DOC', p: 'One-page design story', d: 'The seven parts as bullets, with a time mark beside each. One page per project. Prepare <b>two projects</b>: your best, and a backup in case the interviewer wants something different.' },
      { m: 'DOC', p: 'Numbers sheet', d: 'Ten to fifteen figures: requests per second at peak, data size and growth, latency before and after, availability, cost, team size, duration. Mark each <b>exact</b> or <b>approximate</b>, and note how to derive it.' },
      { m: 'DOC', p: 'Options table', d: 'Two or three options × three or four criteria, with the reason each rejected option lost and <b>when it would have won</b>. This is the most probed part of the story.' },
      { m: 'DOC', p: 'Diagram script', d: 'The order in which you draw: users first, then the request path, then the part you changed, then the failure you designed for. Five to eight boxes. Practise it with a pen.' },
      { m: 'ADR', p: 'The original design doc and ADRs', d: 'Architecture decision records (ADRs) are short notes, one per decision, written at the time. Re-read what you wrote at the time. It holds the real constraints and alternatives, which memory rewrites. Do not share it; mine it.' },
      { m: 'DOC', p: 'Probe sheet', d: 'For each key decision: why, why not the alternative, what if load were 10×, what breaks first. Plus who disagreed, and the incident you learned most from.' }
    ],
    dataModel: [
      { name: 'design_story', store: 'Your prep notes', fields: [['story_id', 'text', 'pk'], ['system', 'text'], ['period', 'text'], ['my_role', 'text'], ['scope', 'team | multi_team | org', 'idx'], ['problem_one_line', 'text'], ['headline_result', 'text'], ['can_share', 'bool']], note: 'Two rows are enough. <code>can_share = false</code> means scrub names and replace absolute figures with ratios before you use it.' },
      { name: 'decision', store: 'Your prep notes', fields: [['story_id', 'text', 'pk'], ['decision', 'text', 'pk'], ['options', 'text[]'], ['chosen', 'text'], ['gave_up', 'text'], ['would_flip_if', 'text'], ['mine', 'bool']], note: '<code>mine</code> records whether you made the call. Present decisions you did not make as context, not as yours.' },
      { name: 'figure', store: 'Numbers sheet', fields: [['story_id', 'text', 'pk'], ['metric', 'text', 'pk'], ['before', 'text'], ['after', 'text'], ['confidence', 'exact | approx'], ['derive_from', 'text']], note: '<code>derive_from</code> is how you rebuild a number you forgot: "orders per day ÷ 86,400 × peak factor".' },
      { name: 'probe', store: 'Probe sheet', fields: [['story_id', 'text', 'fk'], ['part', 'text', 'idx'], ['level', 'smallint'], ['question', 'text'], ['answer_bullets', 'text'], ['ready', 'bool']], note: 'Levels 1 to 3 per part. An unready level 2 on your main decision is the first thing to fix.' }
    ],

    architecture: {
      title: 'The seven parts, the diagram and the probes',
      nodes: [
        { id: 'int', label: 'Interviewer', sub: 'senior or staff eng.', kind: 'person', wide: [100, 40], tall: [70, 0], tip: 'Often a senior engineer from another team. Their job is to find the edge of what you personally decided and understood.' },
        { id: 'prompt', label: 'Prompt', sub: '"a system you designed"', kind: 'policy', wide: [290, 40], tall: [210, 0], tip: 'Sometimes sent in advance. Ask how long they want the overview to be before you start.' },
        { id: 'probe', label: 'Depth probes', sub: 'why · how · what if', kind: 'policy', wide: [480, 40], tall: [210, 105], tip: 'Chains of follow-ups on one point. Expect them on the options, on the decision and on your role.' },
        { id: 'rubric', label: 'Assessment', sub: 'scope · depth · judgement', kind: 'policy', wide: [670, 40], tall: [350, 0], tip: 'What gets written down: how big the problem was, how deeply you understand it, and how good your decisions were.' },
        { id: 'ctx', label: '1 Context', sub: 'problem + constraints', kind: 'policy', wide: [100, 150], tall: [70, 105], tip: 'Who was hurt and how badly, and the limits you worked within: time, team, budget, existing systems.' },
        { id: 'opts', label: '2 Options', sub: '2–3 considered', kind: 'policy', wide: [290, 150], tall: [70, 210], tip: 'Real alternatives and the criteria. Include the cheap option ("do less") and the heavy one.' },
        { id: 'dec', label: '3 Decision', sub: 'and what it cost', kind: 'policy', wide: [480, 150], tall: [70, 315], tip: 'The choice, the reason, and the trade-off you accepted knowingly.' },
        { id: 'role', label: '4 Your role', sub: 'I decided · I built', kind: 'person', wide: [670, 150], tall: [210, 315], tip: 'What you personally decided, wrote and built, and what you delegated to whom.' },
        { id: 'out', label: '5 Outcome', sub: 'before → after', kind: 'store', wide: [860, 150], tall: [350, 315], tip: 'Measured results: availability, latency, incidents, cost. Say how and over what period.' },
        { id: 'nums', label: 'Numbers sheet', sub: 'load · size · cost', kind: 'store', wide: [100, 260], tall: [350, 105], tip: 'The ten to fifteen figures you can say without notes. Write the important ones on the diagram.' },
        { id: 'board', label: 'Diagram', sub: 'drawn as you talk', kind: 'compute', wide: [290, 260], tall: [350, 210], tip: 'Five to eight boxes, built up in story order. It gives both of you something to point at.' },
        { id: 'change', label: '7 Would change', sub: 'with hindsight', kind: 'policy', wide: [670, 260], tall: [210, 420], tip: 'One or two specific things, and why you did not do them at the time.' },
        { id: 'wrong', label: '6 What went wrong', sub: 'incident · miss', kind: 'policy', wide: [860, 260], tall: [350, 420], tip: 'A real problem after launch, what it cost, and how you fixed it.' }
      ],
      edges: [
        { from: 'int', to: 'prompt' },
        { from: 'prompt', to: 'ctx' },
        { from: 'prompt', to: 'probe', label: 'then digs' },
        { from: 'probe', to: 'rubric' },
        { from: 'ctx', to: 'opts' },
        { from: 'opts', to: 'dec' },
        { from: 'dec', to: 'role' },
        { from: 'role', to: 'out' },
        { from: 'out', to: 'wrong' },
        { from: 'wrong', to: 'change' },
        { from: 'opts', to: 'board', dashed: true, label: 'draw' },
        { from: 'nums', to: 'board' },
        { from: 'probe', to: 'opts', dashed: true },
        { from: 'probe', to: 'role', dashed: true }
      ]
    },

    scenarios: [
      {
        id: 'good', title: 'Strong answer: a 12-minute decision story', tone: 'ok',
        steps: [
          { text: '"Tell me about a system you designed." You first ask: "Shall I take about ten minutes for the overview, then go deeper where you like?" Then part 1, <b>Context</b>: the checkout service went down twice a quarter because the services it calls were slow. Starting with the problem is right: it tells the interviewer what was hard.', status: 'correct', flow: ['int>prompt', 'prompt>ctx'], badges: { ctx: '≈ 2 min' } },
          { text: 'You draw the first boxes: client, checkout, four downstream services (the services checkout calls). You write <b>120 orders/s peak</b> beside checkout. Then part 2, the <b>three options</b> you considered. Showing options is right: it proves there was a decision to make.', status: 'correct', flow: ['ctx>opts', ['opts>board', 'nums>board']], badges: { board: '5 boxes', opts: '3 options' } },
          { text: 'Part 3, the <b>Decision</b>: an outbox table (events are saved in the database first and sent afterwards) with asynchronous delivery, meaning checkout does not wait for the non-critical calls. The <b>trade-off</b>: emails and loyalty points arrive seconds later, and each receiving service must be idempotent (safe if the same message arrives twice). Stating the cost yourself is the strongest judgement signal.', status: 'correct', flow: ['opts>dec'], ok: ['dec'], badges: { dec: ['cost stated', 'ok'] } },
          { text: 'Part 4, <b>Role</b>: "I wrote the design and the outbox relay; two colleagues built the circuit breakers." Part 5, <b>Outcome</b>: availability 99.7% → 99.95%, and the 99th percentile response time (p99: the slowest 1% of requests) 900 → 320 ms. Both are strong: verbs with "I", and a number before and after.', status: 'correct', flow: ['dec>role', 'role>out'], ok: ['out'], badges: { role: '"I"', out: ['before → after', 'ok'] } },
          { text: 'Without being asked you add part 6, <b>what went wrong</b>: one bad message (a "poison message") stalled the relay for 40 minutes. Then part 7, <b>what you would change</b>. The interviewer now has a map of where to dig.', status: 'correct', flow: ['out>wrong', 'wrong>change', 'prompt>probe', 'probe>rubric'], ok: ['wrong', 'change', 'rubric'], tone: 'ok' },
          { text: '<b>This is the strong answer.</b> It shows a problem, a compared decision with its cost, your own part, a measured result and an honest mistake. <b>Use the full version</b> when the interviewer says "go ahead" or the round is a deep-dive on your project.', status: 'choose', nodes: ['ctx', 'opts', 'dec', 'role', 'out', 'wrong', 'change'], ok: ['dec', 'rubric'], badges: { rubric: ['strong', 'ok'] } }
        ]
      },
      {
        id: 'tour', title: 'Weak answer: the architecture tour', tone: 'err',
        steps: [
          { text: 'You skip the problem and start with the system: "So we have a Spring Boot service, Kafka, an outbox table, Resilience4j…" This is the wrong start. The interviewer hears technology names and does not know what they were for.', status: 'wrong', flow: ['int>prompt'], nodes: ['board'], hidden: ['nums'], warn: ['board', 'ctx'], badges: { ctx: ['skipped', 'warn'], board: '14 boxes' } },
          { text: 'There are <b>no options</b>: the design is presented as the only possible one. The interviewer cannot see a decision, so they cannot rate your judgement.', status: 'wrong', nodes: ['opts', 'dec'], hidden: ['nums'], err: ['opts'], badges: { opts: ['none shown', 'err'] } },
          { text: '"We built… we migrated…" The interviewer asks what <b>you</b> did. "I was the tech lead." A job title is not an action, so there is still nothing to write under "your role".', status: 'wrong', flow: ['prompt>probe', 'probe>role'], hidden: ['nums'], err: ['role'], badges: { role: ['title only', 'err'] } },
          { text: 'No numbers, no problems, nothing to change. The write-up: "<b>described a system; no evidence of design judgement</b>". For a staff role that is a rejection.', status: 'problem', flow: ['probe>rubric'], hidden: ['nums'], err: ['rubric', 'out', 'wrong'], badges: { rubric: ['no signal', 'err'], out: ['"it worked"', 'err'] }, tone: 'err' },
          { text: '<b>How to fix it:</b> open with the problem and one number. Cut the diagram to the 5–8 boxes your decisions touched. Add the options you rejected and why. Replace the title with verbs: "I wrote the design, I chose the outbox, I built the relay." A tour is never the right answer to this question, however impressive the system.', status: 'fix', nodes: ['ctx', 'opts', 'role', 'board'], hidden: ['nums'], badges: { ctx: ['start here', 'info'], board: ['5–8 boxes', 'info'] } }
        ]
      },
      {
        id: 'probe', title: 'Follow-up questions: one decision, four levels down', tone: 'warn',
        steps: [
          { text: 'The interviewer picks your options. Level 1: "<b>Why an outbox and not change data capture?</b>" (Change data capture publishes events by reading the database\'s own change log.) You prepared this: the team could not yet operate Kafka Connect, the tool it needs, and checking the outbox table every few seconds (polling) met the 5-second target. A prepared reason is a strong answer.', status: 'correct', flow: ['prompt>probe', 'probe>opts'], ok: ['opts'], badges: { probe: 'level 1: why?', opts: ['ready', 'ok'] } },
          { text: 'Level 2: "<b>How does the relay keep order and avoid loss?</b>" One relay per topic. It publishes a row before marking it as sent. Messages carry the order id as their key, and the receiving services drop duplicates. You draw it. This is strong: you can explain the mechanism, not only name it.', status: 'correct', flow: ['probe>opts', 'opts>board'], ok: ['board'], badges: { probe: 'level 2: how?', board: ['draw it', 'ok'] } },
          { text: 'Level 3: "<b>The message broker is down for two hours at peak. What happens?</b>" You work out the backlog aloud from your numbers: about 120/s × 2 events × 7,200 s ≈ 1.7 million rows. Postgres holds that, and you say what you would watch. Working a number out in front of the interviewer is strong.', status: 'correct', flow: ['nums>board', 'probe>opts'], ok: ['nums'], badges: { probe: 'level 3: what if?', nums: ['derive it', 'ok'] } },
          { text: 'Level 4: "What is the vacuum cost of deleting those rows?" (Vacuum is the Postgres clean-up of deleted rows.) You do not know. The right move is to say so: "<b>I have not measured that.</b> I would expect bloat, which is why we later partitioned by day." Honest first, then reasoning. The wrong move is to bluff: a made-up answer costs more than "I do not know".', status: 'tradeoff', flow: ['probe>opts'], warn: ['opts'], badges: { probe: 'level 4', opts: ['edge reached', 'warn'] }, tone: 'warn' },
          { text: 'Reaching the edge is <b>normal</b>: the interviewer keeps going until they find one. What is scored is how deep the edge was and how you behaved there. <b>Prepare three levels</b> (why, how, what if) for every key decision, and choose a project where the decisions were yours, so that the answers exist.', status: 'choose', flow: ['probe>rubric'], ok: ['rubric'], badges: { rubric: ['depth: 3', 'ok'] }, tone: 'ok' }
        ]
      },
      {
        id: 'deep', title: 'A 60-minute round: the interviewer keeps interrupting', tone: 'info',
        steps: [
          { text: 'A full round on one project. The interviewer will drive roughly <b>two thirds</b> of the time with questions. Your own telling must fit in 10–15 minutes.', flow: ['int>prompt'], badges: { prompt: '60 min', probe: '≈ 40 min' } },
          { text: 'Give the <b>2-minute version first</b>: problem, decision, result. Then ask: "I can go deeper on the options, the failure handling or the rollout. Which is most useful?" This is the right opening: the interviewer can steer early.', status: 'correct', flow: ['prompt>ctx', 'ctx>opts', 'opts>dec'], badges: { ctx: '2-min version' } },
          { text: 'They interrupt at minute four and stay on one decision for fifteen minutes. That is the round working as designed. <b>Do not fight to get back to your script.</b> Saying "I will get to that" more than once is the wrong reaction: the interviewer is telling you what they need to rate.', status: 'tradeoff', flow: ['prompt>probe', 'probe>opts', 'probe>role'], warn: ['probe'], badges: { probe: ['15 min on one box', 'warn'] } },
          { text: 'With ten minutes left you say: "Two things I have not covered: what went wrong, and what I would change. May I take two minutes?" This is the fix for lost time: you ask for the ending, because the ending carries the judgement signal.', status: 'fix', flow: ['out>wrong', 'wrong>change'], ok: ['wrong', 'change'], badges: { change: ['landed', 'ok'] } },
          { text: 'The assessment covers <b>scope</b>, <b>depth</b> and <b>judgement</b>, plus how you handled the time. At staff level, managing the conversation is part of what is rated.', status: 'correct', flow: ['probe>rubric'], ok: ['rubric'], tone: 'ok' },
          { text: '<b>Choose the 2-minute summary followed by a question</b> whenever you are unsure how long to talk. <b>Choose the full 12–15 minutes</b> only when the interviewer says "go ahead". Prepare a 2-minute, a 5-minute and a full version of the same story.', status: 'choose', nodes: ['prompt', 'ctx', 'probe'], badges: { ctx: ['short version first', 'info'] } }
        ]
      },
      {
        id: 'wrong', title: 'Strong answer: saying what went wrong', tone: 'ok',
        steps: [
          { text: 'After the outcome you add: "<b>It was not all smooth.</b> On the first sale day one malformed loyalty event blocked the relay." Offering this yourself is right. Told only after being asked, the same fact sounds like something you tried to hide.', status: 'correct', flow: ['role>out', 'out>wrong'], badges: { wrong: 'volunteered' } },
          { text: 'You give the <b>cost</b>: the relay fell 40 minutes behind and 9,000 emails were late. No orders were lost, because the outbox table held them. A stated cost is what makes the story believable.', status: 'correct', nodes: ['wrong', 'nums'], warn: ['wrong'], badges: { wrong: ['40 min lag', 'warn'] } },
          { text: 'The <b>fix you made</b>: after five failed attempts a message is moved to a dead-letter table (a side table for messages that cannot be processed), so it no longer blocks the rest. One relay per topic. An alert on the age of the oldest unpublished row.', status: 'fix', nodes: ['wrong', 'board'], ok: ['wrong'], badges: { board: 'add dead-letter box' } },
          { text: '<b>What I would change</b>: test bad messages in the game day (a planned failure exercise), set the lag alert before launch, and agree a contract test with the loyalty team at the start.', status: 'correct', flow: ['wrong>change'], ok: ['change'] },
          { text: 'The interviewer records that you <b>see the weaknesses of your own design</b>. That is the judgement signal a flawless story can never give.', status: 'correct', flow: ['prompt>probe', 'probe>rubric'], ok: ['rubric'], badges: { rubric: ['judgement', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose one real incident</b> with a cost, a cause, a fix and a lesson. <b>Never say "it all went well"</b>: every system that ran in production had a problem, so a clean story reads as no reflection or no production experience. Leave out anything confidential, such as customer names or security weaknesses that are still open.', status: 'choose', nodes: ['wrong', 'change'], ok: ['wrong', 'change'], badges: { wrong: ['one real problem', 'ok'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'First check which round you are in. <b>An invented problem</b> ("design a URL shortener"): do not tell your history; gather requirements and design live. <b>Your real system</b>: use the seven-part design story on this page. <b>One short event</b> ("tell me about a time…"): use a 2–3 minute story instead.', status: 'choose', flow: ['int>prompt'], badges: { prompt: ['which round?', 'info'] } },
          { text: '<b>Which project?</b> Choose the one where <b>you made the most decisions</b>, even if it is smaller. The biggest project is the better choice only when you can defend it three levels deep.', status: 'correct', nodes: ['dec', 'role', 'probe'], ok: ['dec', 'role'], badges: { role: ['my decisions', 'ok'] }, tone: 'ok' },
          { text: '<b>Which order?</b> Choose problem → options → decision → result. Use the order in which things happened only inside "what went wrong". Telling the whole project in time order buries the decision.', status: 'correct', flow: ['prompt>ctx', 'ctx>opts', 'opts>dec', 'dec>role', 'role>out'], ok: ['ctx', 'opts', 'dec'], tone: 'ok' },
          { text: '<b>How much diagram?</b> Choose 5–8 boxes drawn as you talk, and add detail only where the interviewer digs. The full architecture is slow to draw and hard to read.', status: 'correct', flow: ['opts>board', 'nums>board'], ok: ['board'], badges: { board: ['5–8 boxes', 'ok'] }, tone: 'ok' },
          { text: '<b>A number you forgot?</b> Choose "roughly, and here is how I get there" and work it out aloud. A confident guess is the wrong choice: a wrong exact number costs more than an honest estimate.', status: 'tradeoff', nodes: ['nums', 'probe'], badges: { nums: ['derive aloud', 'info'] } },
          { text: '<b>Never:</b> a tour with no problem; a design with no alternatives; "we" or a job title in place of your actions; a project where nothing went wrong; or a bluff past the edge of what you know. Each one leaves the judgement rating empty.', status: 'wrong', nodes: ['opts', 'role', 'wrong', 'rubric'], err: ['rubric'], badges: { rubric: ['no signal', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are preparing to present one project, a checkout service made safe against outages, and each row is a choice about how you tell it. Pick one option in each row, then read the diagram, the meters and the verdict below it. Most meters read <b>weak</b>, <b>mixed</b> or <b>strong</b>: a green bar is good and a red bar is bad. The last meter shows the job level the evidence would support. Meter values are <em>illustrative</em>: they follow the reasoning on this page, not a study.',
      meterHelp: {
        'Design judgement shown': 'How clearly the story shows that you compared options and understood the cost of your choice. Higher is better.',
        'Clarity of your role': 'How easily the interviewer can tell which decisions and which work were yours. Higher is better.',
        'Depth under probing': 'How many follow-up questions in a row the story can survive. Higher is better.',
        'Credibility': 'How believable the story is. Real numbers and an admitted problem raise it. Higher is better.',
        'Time control': 'Whether your overview leaves time for questions. A shorter overview is better: about 12 minutes is good, about 20 is too long.',
        'Level the evidence supports': 'The job level (mid, senior or staff) this telling is evidence for. It combines the other meters, with judgement counting most.'
      },
      controls: [
        { id: 'open', label: 'How you open', hint: 'The first two minutes of your answer.', type: 'seg', value: 'problem', options: [
          { v: 'tour', l: 'Architecture tour', hint: 'Name every component in turn. Easy, because you know the system. But it takes about 20 minutes and never says what was hard.' }, { v: 'problem', l: 'Problem + constraints', hint: 'Say who was hurt, how badly, and the limits you worked within. Best: the listener knows what the design had to solve. Takes practice to keep short.' }] },
        { id: 'opts', label: 'Options shown', hint: 'Whether you show the alternatives you rejected.', type: 'seg', value: 'three', options: [
          { v: 'none', l: 'Only the final design', hint: 'Present what you built as the only possible design. Shorter, but no decision is visible, so judgement cannot be rated.' }, { v: 'three', l: '2–3 options + trade-off', hint: 'Show the alternatives, why each lost, and what your choice cost. Best: this is what the round rates. It invites harder questions, which you can prepare for.' }] },
        { id: 'role', label: 'Your role', hint: 'How you describe who did the work.', type: 'seg', value: 'i', options: [
          { v: 'we', l: '"We built"', hint: 'Fair to the team, but it hides your part completely.' }, { v: 'title', l: '"I was the lead"', hint: 'A job title. Better than "we", but it still does not say what you did.' }, { v: 'i', l: 'My decisions named', hint: '"I wrote the design, I chose the outbox, I built the relay; Sam built the breakers." Best: clear evidence, and honest about what others did.' }] },
        { id: 'nums', label: 'Numbers', hint: 'How many real figures (load, response time, cost) you can state.', type: 'seg', value: 'sheet', options: [
          { v: 'none', l: 'None', hint: '"A lot of traffic." The first follow-up, "how much?", already finds the edge of your knowledge.' }, { v: 'few', l: 'A few, vague', hint: 'Some rough figures. Better than none if you say "roughly" and can show how you get there.' }, { v: 'sheet', l: 'Numbers sheet', hint: 'Ten to fifteen figures learned beforehand, each marked exact or approximate. Best for depth and credibility. The cost is the time to look them up.' }] },
        { id: 'hind', label: 'Problems and hindsight', hint: 'What you say about things that went wrong and what you would change.', type: 'seg', value: 'real', options: [
          { v: 'none', l: '"It all went well"', hint: 'Feels safe. It is the least believable choice: every real system had an incident.' }, { v: 'asked', l: 'Only when asked', hint: 'You admit a problem when questioned. Acceptable, but it looks like something dragged out of you.' }, { v: 'real', l: 'Volunteered + change', hint: 'You raise a real problem yourself and say what you would change. Best: it builds trust in everything else you said.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0, Math.min(1, x));
        const judgement = c((s.opts === 'three' ? 0.6 : 0.15) + { none: 0, asked: 0.15, real: 0.3 }[s.hind] + (s.open === 'problem' ? 0.1 : 0));
        const role = c({ we: 0.15, title: 0.4, i: 0.9 }[s.role]);
        const depth = c({ none: 0.2, few: 0.5, sheet: 0.8 }[s.nums] + (s.opts === 'three' ? 0.15 : -0.05) + (s.role === 'we' ? -0.1 : 0));
        const cred = c(0.3 + { none: -0.15, asked: 0.2, real: 0.35 }[s.hind] + { none: -0.1, few: 0.1, sheet: 0.3 }[s.nums]);
        const time = c((s.open === 'problem' ? 0.8 : 0.3) + (s.opts === 'three' ? 0 : 0.1) + (s.nums === 'sheet' ? 0.1 : 0));
        const level = c(0.4 * judgement + 0.3 * role + 0.2 * depth + 0.1 * cred);
        const lvl = (x) => (x >= 0.7 ? 'strong' : x >= 0.45 ? 'mixed' : 'weak');
        const lname = level >= 0.78 ? 'staff' : level >= 0.5 ? 'senior' : 'mid';
        const metrics = [
          { k: 'Design judgement shown', v: lvl(judgement), s: judgement },
          { k: 'Clarity of your role', v: lvl(role), s: role },
          { k: 'Depth under probing', v: lvl(depth), s: depth },
          { k: 'Credibility', v: lvl(cred), s: cred },
          { k: 'Time control', v: s.open === 'tour' ? 'overview ≈ 20 min' : 'overview ≈ 12 min', s: time, hint: 'illustrative' },
          { k: 'Level the evidence supports', v: lname, s: level }
        ];
        const notes = [];
        if (s.open === 'tour') notes.push('An <b>architecture tour</b> answers "what exists?". The question is "what did you decide, and why?". Start with the problem and one number.');
        if (s.opts === 'none') notes.push('With <b>no alternatives</b> there is no visible decision. Show at least the cheap option and the heavy option you rejected, and when each would have been right.');
        if (s.role === 'we') notes.push('<b>"We built"</b> hides your contribution. Say which decisions were yours and name what colleagues did.');
        if (s.role === 'title') notes.push('<b>"I was the lead"</b> is a title. Replace it with verbs: I wrote the design, I chose the outbox, I built the relay, I ran the game day.');
        if (s.nums === 'none') notes.push('<b>No numbers</b> means the first probe ("how much load?") already finds the edge. Prepare ten to fifteen figures.');
        if (s.nums === 'few') notes.push('<b>Vague numbers</b> are better than none, but say "roughly" and show how you would derive them.');
        if (s.hind === 'none') notes.push('<b>"It all went well"</b> reads as either no reflection or no production experience. Every real system had an incident.');
        if (s.hind === 'asked' && notes.length < 4) notes.push('Problems told <b>only when asked</b> look like something dragged out of you. Volunteer one; it builds trust for everything else you said.');
        let verdict;
        if (s.open === 'tour' && s.opts === 'none') verdict = '❌ <b>Bad: a tour, not a design story.</b> With no problem and no alternatives, the interviewer cannot rate judgement at all. This fails at every level. <b>To fix it:</b> open with the problem and constraints, and show 2–3 options with the trade-off.';
        else if (s.role === 'we' && s.nums === 'none') verdict = '❌ <b>Bad: this could be anyone\'s project.</b> With no personal decisions and no figures, the first follow-up question finds the edge of what you know. <b>To fix it:</b> name the decisions that were yours and prepare a numbers sheet.';
        else if (s.open === 'problem' && s.opts === 'three' && s.role === 'i' && s.nums === 'sheet' && s.hind === 'real') verdict = '✅ <b>Good: staff-level evidence.</b> A real problem, a weighed decision with its cost, a named role, numbers three levels deep, and honest hindsight. This is the telling to use for a project deep-dive at senior or staff level.';
        else if (s.hind === 'none') verdict = '⚠ <b>Weak: too clean to be believed.</b> A project where nothing went wrong lowers trust in the rest of the story. <b>To fix it:</b> add one real thing that went wrong and what you changed, and say it before you are asked.';
        else if (s.opts === 'none') verdict = '⚠ <b>Weak: a result without a decision.</b> The outcome may be good, but nobody can see what you chose between. <b>To fix it:</b> add the options and the trade-off; that is what this round rates.';
        else if (s.role !== 'i') verdict = '⚠ <b>Weak: a good story with an unclear author.</b> The interviewer cannot tell which parts were yours. <b>To fix it:</b> set "Your role" to "My decisions named" and say what colleagues did.';
        else if (s.open === 'tour') verdict = '⚠ <b>Right content, wrong order.</b> The decision is there but arrives after a long tour, so little time is left for questions. <b>To fix it:</b> move the problem to the front and cut the tour to the boxes the story needs.';
        else verdict = '👍 <b>Good for a senior interview, not yet the strongest.</b> The story has a problem, options and your role. <b>To improve it:</b> bring a full numbers sheet and volunteer what went wrong; the notes below say which of the two is missing.';
        const badges = {};
        badges.opts = s.opts === 'three' ? ['3 options', 'ok'] : ['none', 'err'];
        badges.role = s.role === 'i' ? ['"I decided"', 'ok'] : s.role === 'title' ? ['title only', 'warn'] : ['"we"', 'err'];
        badges.wrong = s.hind === 'real' ? ['volunteered', 'ok'] : s.hind === 'asked' ? ['if asked', 'warn'] : ['"nothing"', 'err'];
        badges.rubric = [lname, level >= 0.5 ? 'ok' : 'warn'];
        if (s.open === 'tour') badges.board = ['14 boxes', 'warn'];
        const story = ['ctx>opts', 'opts>dec', 'dec>role', 'role>out', 'out>wrong', 'wrong>change', 'probe>rubric'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), badges,
          hide: s.nums === 'none' ? ['nums'] : [],
          flow: s.open === 'tour' ? ['int>prompt', 'opts>board', 'dec>role', 'role>out', 'probe>rubric'] : ['int>prompt', 'prompt>ctx'].concat(story),
          labels: { ctx: { label: '1 Context', sub: s.open === 'tour' ? 'skipped' : 'problem + constraints' }, nums: { label: 'Numbers sheet', sub: s.nums === 'few' ? 'a few, vague' : 'load · size · cost' } },
          err: (s.opts === 'none' ? ['opts'] : []).concat(s.role === 'we' ? ['role'] : []),
          warn: (s.open === 'tour' ? ['ctx', 'board'] : []).concat(s.hind === 'none' ? ['wrong', 'change'] : []),
          ok: level >= 0.78 ? ['rubric'] : []
        };
      }
    },

    widget: {
      title: 'Plan the telling, then survive the probes',
      caption: 'A planner for the seven parts of a design story. It opens with a <b>weak plan</b> (the "rambling draft"): five minutes of context and nothing on what went wrong. Read the messages under the table; they say what is wrong and how to fix it. Then press <b>Balanced draft</b> to see a strong plan. Use − and + to set the minutes for each part: a green number is inside the target range shown under the part name, a yellow one is outside it. The buttons <b>L1</b> (level 1: why this option?), <b>L2</b> (level 2: how does it work?) and <b>L3</b> (level 3: what if things change?) mark how many follow-up questions in a row you have really prepared for that part. Then press <b>Simulate probes</b>: the interviewer picks four parts, digs level by level, and gets stuck where you are not ready. <b>Run 500 interviews</b> shows which part fails most often, which is the one to prepare next. Probe choice is random, weighted towards the options and the decision. Ranges and weights are <em>rules of thumb</em>.'
    },

    realWorld: {
      intro: 'There is little formal research on this round, but the structure matches how engineers already write designs down, and several organisations publish what they expect. Every item links to its source; third-party interview guides are marked as such.',
      timeline: [
        { when: '2011', who: 'Michael Nygard', title: 'Architecture Decision Records', text: '"Documenting Architecture Decisions" introduced the ADR: a short text file per significant decision. The format (context, the decision, its consequences) is the skeleton of a spoken design story in miniature. Martin Fowler\'s bliki credits Nygard with coining the term in 2011.', src: 0 },
        { when: '2016', who: 'Google SRE book, chapter 15', title: 'Postmortem culture: learning from failure', text: 'The chapter opens with "The cost of failure is education" and describes <b>blameless</b> postmortems that identify contributing causes without indicting a person or team. It is the model for the "what went wrong" part: plain facts, causes, and what changed.', src: 1 },
        { when: '2020', who: 'Malte Ubl', title: 'Design Docs at Google', text: 'Describes the informal design doc used at Google, with typical sections for <b>context and scope</b>, <b>goals and non-goals</b>, the design, <b>alternatives considered</b> and cross-cutting concerns. If you wrote such a document for your project, it already contains your first three story parts.', src: 2 },
        { when: 'Current', who: 'Amazon', title: 'Leadership Principle: Dive Deep', text: 'Amazon\'s published principle says leaders "operate at all levels, stay connected to the details, audit frequently, and are skeptical when metrics and anecdote differ. No task is beneath them." It explains why interviewers probe a leader\'s project down to table and query level.', src: 3 },
        { when: 'Ongoing', who: 'Will Larson, staffeng.com', title: 'Promotion packets', text: 'The StaffEng guide recommends starting a Staff promotion packet well before promotion is likely, much like a brag document, and sharing drafts with trusted peers. The packet and the interview story draw on the same material: projects, your role, impact.', src: 4 },
        { when: 'Ongoing', who: 'Ashby (hiring software vendor)', title: 'A published "past projects deep dive" interview template', text: 'An example of the round written from the interviewer\'s side: the candidate walks through a past project and the interviewers then question it. Reading an interviewer template is a quick way to see what is being scored.', src: 5 },
        { when: 'Ongoing', who: 'IGotAnOffer (third-party guide)', title: 'Project retrospective rounds for leadership roles', text: 'A coaching site\'s description of a retrospective round, which it says deep-dives into a project the candidate led and is typically used for leadership roles. This is a <b>third-party</b> account, not a company publication; check with your recruiter what your loop contains.', src: 6 }
      ],
      lessons: [
        '<b>You have probably already written the story.</b> The design doc and the ADRs hold the context, options and consequences. Re-read them.',
        '<b>Alternatives considered</b> is a standard section in design docs for a reason: it is where judgement shows.',
        '<b>Blameless and specific</b> is the tone for what went wrong: causes and fixes, no excuses and no self-punishment.',
        '<b>Ask the recruiter about the format</b>: slides or whiteboard, how long, and whether the project should be sent in advance.'
      ],
      sources: [
        { title: 'Documenting Architecture Decisions', url: 'https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions', pub: 'Michael Nygard, Cognitect blog, November 2011' },
        { title: 'Postmortem Culture: Learning from Failure (SRE book, chapter 15)', url: 'https://sre.google/sre-book/postmortem-culture/', pub: 'Google, Site Reliability Engineering (2016)' },
        { title: 'Design Docs at Google', url: 'https://www.industrialempathy.com/posts/design-docs-at-google/', pub: 'Malte Ubl, Industrial Empathy' },
        { title: 'Leadership Principles', url: 'https://www.amazon.jobs/content/en/our-workplace/leadership-principles', pub: 'Amazon Jobs' },
        { title: 'Promotion packets', url: 'https://staffeng.com/guides/promo-packets', pub: 'staffeng.com (Will Larson)' },
        { title: 'Engineer Past Projects Deep Dive (interview template)', url: 'https://www.ashbyhq.com/resources/engineer-past-projects-deep-dive', pub: 'Ashby' },
        { title: 'Meta project retrospective interview', url: 'https://igotanoffer.com/en/advice/meta-project-retrospective', pub: 'IGotAnOffer (third-party guide)' },
        { title: 'Architecture Decision Record', url: 'https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html', pub: 'Martin Fowler, bliki' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Round type', '<b>Hypothetical system design</b>: invented problem, you gather requirements live, breadth matters, no history', '<b>Design story / deep-dive</b>: your real system, real constraints and numbers, depth and honesty matter', 'You do not pick, but prepare differently: frameworks and estimation for A; a rehearsed story, numbers sheet and probe sheet for B'],
        ['Which project', '<b>Biggest and most impressive</b>: wide scope, but your part may be thin', '<b>The one you decided most in</b>: smaller, but every follow-up question hits something you know', 'The one you decided most in. Scope helps only when you can defend it three levels deep'],
        ['Order of telling', '<b>Chronological</b>: easy to remember, buries the decision in history', '<b>Problem → options → decision → result</b>: decision first, history only where needed', 'Decision order almost always. Use chronology only inside "what went wrong"'],
        ['Diagram', '<b>Full architecture</b>: complete, slow to draw, hard to read', '<b>5–8 boxes built up as you talk</b>: only what the story needs', 'Few boxes. Add detail only where the interviewer digs'],
        ['Overview length', '<b>2-minute summary, then ask</b>: lets the interviewer steer early', '<b>Full 12–15 minutes</b>: complete picture, risks losing them', 'Ask first. If they say "go ahead", give the full version; otherwise summarise and offer a menu'],
        ['Numbers you forgot', '<b>Guess confidently</b>: sounds fluent, breaks if the sums do not add up', '<b>"Roughly, and here is how I get there"</b>: slower, shows reasoning', 'Always derive aloud. A wrong exact number costs more than an honest estimate']
      ]
    },

    failures: [
      { f: 'Architecture tour', detect: 'Five minutes in you have named ten technologies and no problem. The interviewer asks "what was the hard part?"', fix: 'Open with the problem, the constraint and one number. Cut the diagram to the boxes your decisions touch.' },
      { f: 'No alternatives', detect: '"Why not X?" surprises you. You defend the design instead of comparing it', fix: 'Prepare an options table: two or three options, why each lost, and when it would have won.' },
      { f: 'Unclear role', detect: '"We" throughout. The interviewer asks "which of these decisions were yours?" twice', fix: 'One sentence each: what I decided, what I built, what I handed to whom, and who decided the things I did not.' },
      { f: 'No numbers, or numbers that do not add up', detect: '"A lot of traffic." Or 120 orders a second that somehow make 1 million orders a day', fix: 'Write a numbers sheet and check the arithmetic. Mark each figure exact or approximate, with how to derive it.' },
      { f: 'The flawless project', detect: '"What went wrong?" gets "nothing major". The interviewer keeps asking in different words', fix: 'Pick one real incident or miss. State the cost, the cause, the fix, and what you now do differently.' },
      { f: 'Bluffing past the edge', detect: 'Answers get longer and vaguer. You contradict an earlier number', fix: 'Say "I do not know; I would expect X because Y, and I would check Z". Then stop talking.' },
      { f: 'Fighting the interviewer for the script', detect: 'You say "I will get to that" more than once, or talk over an interruption', fix: 'Follow the probe. Keep a mental list of parts not yet covered and ask for two minutes near the end.' },
      { f: 'Leaking confidential detail', detect: 'Customer names, revenue figures or security weaknesses in the story', fix: 'Scrub in advance: ratios instead of revenue, "a large retailer" instead of a name, no unpatched weaknesses.' }
    ],

    interview: [
      { q: 'Tell me about a system you designed.', a: ILL + '<b>Model outline, about 12 minutes.</b><ol><li><b>Context (2 min)</b>: "Our checkout service called four downstream services synchronously. A slow one took checkout down twice a quarter. Peak was 120 orders a second. I had four engineers and five months, and we could not add infrastructure the platform team did not already run."</li><li><b>Options (2 min)</b>: timeouts and retries only; an outbox with asynchronous delivery; change data capture; a full saga rewrite (checkout rebuilt as a chain of steps, each with an undo step).</li><li><b>Decision (2.5 min)</b>: outbox plus Kafka for the two non-critical calls, circuit breakers for payment and inventory. Cost: emails and loyalty points lag by seconds; consumers must be idempotent (safe to receive the same message twice).</li><li><b>Role (1 min)</b>: "I wrote the design, chose the outbox, built the relay and ran the game day. Two colleagues built the breakers."</li><li><b>Outcome (1.5 min)</b>: availability 99.7% → 99.95% over two quarters; 99th percentile response time (p99, the slowest 1% of requests) 900 → 320 ms; next downstream outage lost no orders.</li><li><b>What went wrong (1.5 min)</b>: a poison message stalled the relay for 40 minutes on a sale day.</li><li><b>Would change (1 min)</b>: lag alert before launch, bad-payload tests, contract tests with the loyalty team.</li></ol>', fu: 'Before you start, ask: "Would you like the ten-minute overview, or a two-minute summary and then questions?"', lvl: 'core' },
      { q: 'What constraints shaped the design?', a: ILL + '<p>Name three or four, and say which one <b>drove</b> the design.</p><ul><li><b>Time</b>: five months, fixed by the peak season.</li><li><b>Team</b>: four engineers, none had run Kafka Connect.</li><li><b>Platform</b>: only infrastructure the platform team already operated: Postgres and a managed Kafka.</li><li><b>Business</b>: an order must never be lost; a late email is acceptable.</li></ul><p>"The last one drove everything. It told me which calls could become asynchronous and which had to stay in the request."</p><p>A constraint you can state as a number or a rule is worth three adjectives.</p>', fu: 'Which constraint would you have pushed back on, with hindsight?', lvl: 'core' },
      { q: 'What alternatives did you consider, and why did you reject them?', a: ILL + '<ul><li><b>Timeouts and retries only</b>: two weeks of work. Rejected: checkout would still fail when a dependency was fully down. Right choice if we had one month.</li><li><b>Change data capture (Debezium)</b>: no polling, lower lag. Rejected: nobody could operate Kafka Connect, and polling met our 5-second target. Right choice at 10× the volume or with a platform team that ran it.</li><li><b>Saga orchestrator rewrite</b>: cleanest model. Rejected: a rewrite of checkout before peak season was too risky.</li><li><b>Outbox with a polling relay</b>: chosen. Uses Postgres and Kafka we already had.</li></ul><p>For each rejected option say <b>when it would have won</b>. That shows you compared, not rationalised.</p>', fu: 'Who argued for the option you rejected, and what did you do about their concern?', lvl: 'core' },
      { q: 'What trade-off did you accept, and who paid for it?', a: ILL + '<p>"We traded <b>immediate consistency for availability</b> on the non-critical path. Before, the confirmation email and loyalty points were done when checkout returned. After, they arrive within a few seconds, and during a broker problem possibly minutes later."</p><p>"<b>Support paid</b>: customers sometimes asked where their points were. I agreed the wording of the order page with product (\'points appear within a few minutes\') before launch. <b>Consumer teams paid</b>: delivery became at-least-once, so email and loyalty had to deduplicate by event id. I wrote that helper for them."</p><p>A trade-off answer has three parts: what you gave up, who felt it, and what you did to soften it.</p>', lvl: 'core' },
      { q: 'What exactly was your role? What would not have happened without you?', a: ILL + '<p>Use verbs, and draw the boundary honestly.</p><ul><li><b>Decided</b>: outbox over change data capture (CDC); which calls became asynchronous; the 5-second lag target.</li><li><b>Built</b>: the design doc, the outbox relay, the deduplication helper.</li><li><b>Led</b>: the game day; weekly risk review; the rollout plan behind a feature flag (a switch that turns the new path on without a deploy).</li><li><b>Delegated</b>: circuit breakers (two colleagues), dashboards (one colleague).</li><li><b>Not mine</b>: the choice of managed Kafka was the platform team\'s, made a year earlier.</li></ul><p>"Without me the team would have shipped timeouts and retries. That would have helped with slow dependencies, not with dead ones."</p>', fu: 'Which of your decisions did someone talk you out of, or improve?', lvl: 'core' },
      { q: 'How did you measure success?', a: ILL + '<p>Say the metric, the baseline, the period and the source.</p><ul><li><b>Availability</b> of checkout: 99.7% in the two quarters before, 99.95% in the two after, from the load balancer\'s success rate.</li><li><b>Latency</b>: the 99th percentile response time (p99, the slowest 1% of requests) from 900 ms to 320 ms, because two calls left the request path.</li><li><b>The real test</b>: at the next loyalty outage, checkout stayed up, no orders were lost, and 2,300 emails were 20 minutes late.</li></ul><p>Then be honest about <b>attribution</b>: "The breakers and the outbox shipped together, so I cannot split the gain between them. The outage test is the cleanest evidence."</p>', fu: 'How do you know the improvement was caused by your change and not by lower traffic?', lvl: 'deep' },
      { q: 'What went wrong?', a: ILL + '<p>"On the first sale day a malformed loyalty event failed schema validation each time the relay tried to publish it. I had one relay for all topics and it retried that event forever. <b>Lag reached 40 minutes and about 9,000 emails were late.</b> No orders were lost: the outbox held everything."</p><p>"The cause was mine: I had designed for dependencies being down, not for a bad message. The game day tested the first and not the second."</p><p>"The fix: after five attempts an event goes to a dead-letter table; one relay per topic; an alert when the oldest unpublished row is older than 60 seconds."</p><p>Facts, cost, cause, fix. No drama and no blame.</p>', fu: 'Why did review not catch it? What did you change in how you design, not just in this system?', lvl: 'core' },
      { q: 'If you started again today, what would you do differently?', a: ILL + '<ul><li><b>Define the lag target and its alert first.</b> We had the target on paper and no alert until the incident.</li><li><b>Test bad inputs, not only dead dependencies</b>, in the game day.</li><li><b>Contract tests with consumer teams from week one.</b> The poison message was a schema mismatch.</li><li><b>Reconsider change data capture (CDC).</b> The platform team now runs Kafka Connect, so the reason I rejected it has gone. At the time it was still the right call.</li></ul><p>The last point matters: separate "I was wrong" from "the situation changed". Both are fine; say which.</p>', fu: 'Why did you not do those things at the time?', lvl: 'core' },
      { q: 'Depth probe: how does your outbox relay avoid losing or reordering events? What if the broker is down for two hours?', a: ILL + '<p><b>No loss</b>: the event row is written in the <b>same transaction</b> as the order. The relay reads unpublished rows, publishes, waits for the broker\'s acknowledgement, and only then marks them published. A crash in between means a re-send, so delivery is <b>at-least-once</b> and consumers deduplicate by event id.</p><p><b>Order</b>: one active relay per topic (a Postgres advisory lock, a named lock that only one process can hold, picks the leader), rows read in id order, and the Kafka key is the order id, so events for one order stay in one partition. I do <b>not</b> promise a global order.</p><p><b>Broker down two hours</b>: checkout is unaffected. The backlog is about 120/s × 2 events × 7,200 s ≈ 1.7 million rows at sustained peak, which Postgres holds easily. The lag alert fires after 60 seconds. On recovery the relay drains in batches; consumers see a burst, so I would rate-limit the drain.</p>', fu: 'Identity values are assigned before commit. Can a row with a lower id become visible after a higher one was published? (Yes; say how you would handle it, or that you would need to check.)', lvl: 'deep' },
      { q: 'How big was the table? What was the write rate? (You do not remember exactly.)', a: '<p>Do not guess a precise figure and do not say "I don\'t remember" and stop. <b>Derive it aloud</b> from what you do know.</p><p>"I do not have the exact number. We took roughly 1.5 million orders a day on a normal day. That is about 17 a second on average; our peak factor was around 7, so about 120 a second. Each order wrote two outbox rows of about 1 KB, so roughly 3 GB a day before we dropped old partitions after 7 days. Call it 20 GB steady state."</p><p>Then mark it: "<b>Those are estimates</b>; the peak figure I am sure of, the row size less so."</p><p>Prepare the <b>derivation chains</b>, not just the numbers. A chain survives a follow-up; a memorised figure does not.</p>', lvl: 'deep' },
      { q: 'Can you draw it for me?', a: '<p>Draw in <b>story order</b>, not layout order, and talk while you draw.</p><ol><li><b>User and the service you owned</b>. Write the peak load beside it.</li><li><b>The dependencies that caused the problem</b>. Mark the failing one.</li><li><b>The part you changed</b>, in a different colour or with a thicker line: the outbox table, the relay, the broker.</li><li><b>The failure path</b>: cross out a dependency and trace what still works.</li><li>Later, when you reach "what went wrong", <b>add the box you had missed</b>: the dead-letter table.</li></ol><p>Five to eight boxes. Label arrows with verbs ("reserve", "publish"). Leave space: the interviewer will ask you to zoom into one box. Practise with a pen and a timer; drawing is slower than you think.</p>', fu: 'On a video call, ask in advance which tool is used and practise in it.', lvl: 'core' },
      { q: 'How is this round different from a system-design round, and how do you prepare for it?', a: '<p><b>System design</b> is hypothetical: the interviewer gives a problem, you gather requirements and reason forward. Breadth, estimation and structure are scored. <b>The design story</b> is historical: you are the only one who knows the system, so the interviewer scores <b>depth, judgement, your real role and honesty</b>.</p><p><b>Preparation</b>, about a week:</p><ol><li>Choose <b>two projects</b> where you made the key decisions.</li><li>Re-read the design doc, the architecture decision records (ADRs) and the postmortem.</li><li>Write the <b>one-page story</b>, the <b>numbers sheet</b> and the <b>options table</b>.</li><li>Write three levels of "why?" for each key decision.</li><li>Tell it aloud with a pen and a timer, three times. Once to an engineer who will interrupt.</li><li>Prepare a 2-minute and a 5-minute version.</li></ol><p><b>What I would say at the start</b>: "I will give you a ten-minute overview: the problem, the options, what I chose and what happened. Stop me anywhere."</p>', lvl: 'core' }
    ],

    code: [
      {
        title: 'YAML: one-page design story (the artefact you rehearse from)', lang: 'yaml',
        code: `# design-story-checkout.yaml  - bullets, not sentences; one page
system: "Checkout resilience (outbox + circuit breakers)"
period: "2025, 5 months"     my_role: "tech lead, 4 engineers"
versions: { short: "2 min: problem, decision, result", full: "12 min" }

1_context:          # ~2 min
  problem: "One slow downstream took checkout down 2x a quarter"
  numbers: ["120 orders/s peak", "4 sync downstream calls", "99.7% availability"]
  constraints: ["5 months, before peak season", "no new infrastructure",
                "never lose an order; a late email is fine"]
2_options:          # ~2 min
  - { name: "timeouts + retries", lost_because: "still fails when dependency is dead",
      wins_if: "only one month available" }
  - { name: "CDC (Debezium)", lost_because: "nobody could operate Kafka Connect",
      wins_if: "10x volume, or platform runs it" }
  - { name: "outbox + polling relay", chosen: true }
3_decision:         # ~2.5 min
  what: "Outbox + Kafka for email and loyalty; breakers for payment, inventory"
  gave_up: "Email and points lag by seconds; consumers must deduplicate"
  who_paid: "Support (questions about points); consumer teams (idempotency)"
4_my_role:          # ~1 min
  decided: ["outbox over CDC", "which calls go async", "5 s lag target"]
  built: ["design doc", "outbox relay", "dedup helper"]
  delegated: ["circuit breakers (2 colleagues)", "dashboards"]
5_outcome:          # ~1.5 min
  - "availability 99.7% -> 99.95% over two quarters"
  - "p99 900 ms -> 320 ms"
  - "next outage: 0 orders lost, 2,300 emails 20 min late"
6_what_went_wrong:  # ~1.5 min
  event: "Poison message stalled the single relay on a sale day"
  cost: "40 min lag, ~9,000 late emails, 0 orders lost"
  fix: ["dead-letter after 5 attempts", "relay per topic", "alert on oldest row > 60 s"]
7_would_change:     # ~1 min
  - "Lag alert before launch"
  - "Game day with bad payloads, not only dead dependencies"
  - "Contract tests with consumer teams from week one"
diagram_order: [user, checkout, payment+inventory, email+loyalty, outbox, relay, kafka, dlq]`,
        note: 'All figures are illustrative. Time marks add up to about 12 minutes. If a section does not fit in its bullets, it will not fit in its minutes either.'
      },
      {
        title: 'Postgres: the outbox relay you should be able to write on a whiteboard', lang: 'sql',
        code: `CREATE TABLE outbox (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  aggregate_id uuid        NOT NULL,           -- order id; also the Kafka key
  topic        text        NOT NULL,
  payload      jsonb       NOT NULL,
  attempts     int         NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);
CREATE INDEX outbox_pending ON outbox (topic, id) WHERE published_at IS NULL;

-- 1. In the business transaction: order row and event row commit together
INSERT INTO outbox (aggregate_id, topic, payload)
VALUES ($1, 'order.confirmed', $2);

-- 2. Relay: one active instance per topic (session-level advisory lock)
SELECT pg_try_advisory_lock(hashtext('relay:order.confirmed'));

-- 3. Read a batch in id order; publish; wait for broker acks; then mark
SELECT id, aggregate_id, payload
FROM outbox
WHERE topic = 'order.confirmed' AND published_at IS NULL AND attempts < 5
ORDER BY id
LIMIT 500;

UPDATE outbox SET published_at = now() WHERE id = ANY($1);       -- acked ids
UPDATE outbox SET attempts = attempts + 1 WHERE id = ANY($2);    -- failed ids

-- 4. The alert that was missing on day one: age of the oldest pending row
SELECT coalesce(extract(epoch FROM now() - min(created_at)), 0) AS lag_seconds
FROM outbox
WHERE published_at IS NULL AND attempts < 5;`,
        note: 'A crash between publish and the first <code>UPDATE</code> re-sends the batch: at-least-once, so consumers deduplicate by <code>id</code>. Rows with 5 failed attempts are skipped and reviewed (the dead-letter path). Knowing this level of your own design is what a depth probe checks.'
      },
      {
        title: 'Python: numbers sheet with derivation chains', lang: 'python',
        code: `"""Rebuild the figures you might be asked for from the few you are sure of."""

orders_per_day = 1_500_000        # sure: from the monthly report
peak_factor    = 7                # sure: sale-day peak vs average
events_per_order = 2              # email + loyalty
row_bytes      = 1_000            # approximate: jsonb payload + overhead
retention_days = 7                # sure: daily partitions dropped after a week

avg_rps  = orders_per_day / 86_400
peak_rps = avg_rps * peak_factor
rows_per_day = orders_per_day * events_per_order
gb_per_day   = rows_per_day * row_bytes / 1e9
steady_gb    = gb_per_day * retention_days

def backlog_rows(outage_hours: float, rps: float = peak_rps) -> int:
    """Rows waiting in the outbox if the broker is down at sustained peak."""
    return round(rps * events_per_order * outage_hours * 3600)

def drain_minutes(rows: int, batch: int = 500, batches_per_s: float = 10) -> float:
    return rows / (batch * batches_per_s) / 60

print(f"average {avg_rps:.0f} orders/s, peak about {peak_rps:.0f} orders/s")
print(f"outbox: {rows_per_day / 1e6:.1f}M rows/day, {gb_per_day:.1f} GB/day, "
      f"about {steady_gb:.0f} GB steady state")
b = backlog_rows(2)
print(f"2 h broker outage at peak: {b / 1e6:.1f}M rows, "
      f"drains in about {drain_minutes(b):.0f} min at 5,000 rows/s")`,
        note: 'Prints roughly 17 orders/s average, 122 at peak, 3 GB a day, 21 GB steady state and a 1.7M-row backlog that drains in about 6 minutes. Run your own version before the interview so the numbers you say agree with each other.'
      }
    ],

    related: ['behavioural-interviews', 'rfcs-adrs', 'stakeholder-communication', 'conflict-resolution', 'quality-attributes', 'sd:message-queue']
  });
})();
