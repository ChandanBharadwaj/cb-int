(function () {
  const ILL = '<em>Illustrative outline with made-up numbers. Replace every detail with your own.</em><br>';
  const star = (s, t, a, r) => ILL + '<b>Situation</b>: ' + s + ' <b>Task</b>: ' + t + ' <b>Action</b>: ' + a + ' <b>Result</b>: ' + r;

  SD.register({
    slug: 'ownership-failure-stories',
    domain: 9,
    title: 'Ownership, Failure & Disagreement Stories',
    examples: 'Amazon LPs, blameless postmortems',
    tagline: 'The three questions candidates dread: <b>a real failure</b>, <b>a time you were wrong</b>, and <b>a time you disagreed and committed</b>. Pick a mistake that was <b>really yours</b>, state the cost plainly, show <b>what you changed</b>, and never blame a person.',
    tldr: {
      problem: 'Asked "tell me about a failure", a senior engineer offers "I care too much about quality", or a real outage that was "mostly the other team\'s fault". Asked about a time he was wrong, he describes a time he was right but outvoted. The interviewer writes "low self-awareness" or "deflects blame", and that one line can outweigh a strong design round.',
      idea: 'These questions test three things. <b>Accountability</b>: do you own your part of what went wrong? <b>Learning</b>: did anything change afterwards? <b>Judgement</b>: when do you push back on a decision, and when do you get on with it? Choose a failure that is <b>real but not disqualifying</b>: your mistake, a real cost, contained (the damage was stopped), fixed, and long enough ago that you have <b>used the lesson since</b>. Tell it with <b>blameless framing</b>: describe decisions and gaps in the system, not guilty people, while still saying "I" for your own part.',
      insight: 'Blameless does not mean nobody is responsible. A <b>blameless postmortem</b>, the written review after an incident, removes blame from <b>people</b> so that the <b>system</b> can be fixed. Your story should do the same for other people while taking full ownership of <b>your</b> decisions. Your job level is decided in the follow-up question <b>"what would you do differently?"</b>. It needs a specific answer about the system, not "be more careful".',
      numbers: [
        { v: '3', l: 'story types to prepare separately: failure, wrong, disagree-and-commit (rule of thumb)' },
        { v: '2', l: 'stories per type, so a second interviewer never hears the same one (rule of thumb)' },
        { v: '≥ 6 mo', l: 'between the failure and the interview, so the fix has a track record (rule of thumb)' }
      ]
    },

    intro: {
      what: 'A behavioural interview asks about things you really did ("tell me about a time when…"), because past behaviour is evidence of how you work. Most such questions let you tell a success. Four of them do not. They ask about a <b>failure</b>, a time you were <b>wrong</b>, a time you <b>disagreed</b> with a decision, and a time you took <b>ownership</b> of a problem that was not formally yours.<br><br>Candidates dread these because they seem to ask you to make yourself look bad. They do not. The interviewer knows everyone fails. They are listening for three <b>signals</b> (pieces of evidence for a skill). <b>Accountability</b>: do you say "I did this", or do you point at others? <b>Learning</b>: did you change something afterwards? <b>Judgement</b>: do you know when to argue and when to support a decision you lost?<br><br>They are also listening for <b>red flags</b>: answer patterns they are trained to write down against you. The main ones are blaming other people, a fake failure ("I work too hard"), making the cost sound small, and a story that ends with nothing changed.<br><br>The way to tell a real failure without blaming anyone is <b>blameless framing</b>. It comes from the <b>postmortem</b>, the written review a team does after an incident. A blameless postmortem describes causes as decisions and missing safeguards, not as people who should be punished. In your story you apply it in two directions. About yourself you are direct: "I shipped the change." About others you describe the gap: "review had no checklist for this", not "the reviewer missed it".<br><br>A good answer has five parts: <b>my mistake</b> in one sentence, the <b>cost</b> with a number, <b>what I did</b> to stop the damage, <b>what I changed</b> so it cannot happen again, and the <b>lesson</b> with one later example of using it. The strongest change is a <b>systemic fix</b>: a check, alert or test that protects everyone, whoever makes the mistake next.<br><br>The general method for telling any such story is STAR (situation, task, action, result), covered on <a href="behavioural-interviews.html">Behavioural Interviews & STAR Stories</a>. This page covers what is different about these four questions. They matter because one note such as "blames others" is discussed in the hiring meeting and can decide it.',
      analogy: {
        icon: '✈️',
        title: 'A pilot\'s incident report',
        text: 'Aviation safety reporting asks pilots to describe what happened, what they did, and what would stop it happening again, without hunting for someone to punish. A good report says "I descended early because the chart was ambiguous; the airline has since changed the chart". It owns the action and fixes the system. Your failure story is the same report, told aloud. The analogy breaks in one place: a pilot\'s report is confidential, and yours is being scored.'
      },
      problem: 'A backend lead shipped a configuration change that caused a 40-minute checkout outage. In the interview she is asked about a failure and says: the outage happened "because QA did not catch it and the deploy pipeline had no canary". (QA is the quality-assurance team that tests releases. A canary is a release to a small share of users first, so a bad change is caught early.)<br><br>Both facts are true. But the first thing the interviewer hears is two other parties, and her own change comes last. The note they write is "explains failure by pointing at others".<br><br>The same outage, told the other way round: "<b>I shipped a config change that took checkout down for 40 minutes.</b> I rolled it back, and then I worked on why nothing had stopped me: there was no canary stage and no test for that setting. I added both." Same facts. Now the missing canary is a gap she closed, not an excuse.<br><br>The question this page answers is: <b>how do you tell a real failure honestly, without blaming anyone and without making yourself look unfit for the job?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Pick a safe, fake failure',
          text: 'The obvious move: avoid risk. Offer a "weakness" that is really a strength ("I work too hard"), or a tiny slip from years ago that cost nothing. <b>This works until the interviewer asks a follow-up question</b>, and for this question they always do.',
          scene: {
            nodes: [
              { id: 'q', label: 'Question', sub: '"a time you failed"', kind: 'policy', at: [70, 0] },
              { id: 'you', label: 'You', sub: 'play it safe', kind: 'person', at: [350, 0] },
              { id: 'ans', label: 'Answer', sub: '"too much quality"', kind: 'compute', at: [210, 110] }
            ],
            edges: [{ from: 'q', to: 'you' }, { from: 'you', to: 'ans' }, { from: 'ans', to: 'q' }],
            flow: ['q>you', 'you>ans', 'ans>q']
          }
        },
        {
          stage: 'breaks',
          title: 'The interviewer hears "no self-awareness"',
          text: 'The interviewer asks: "what was <b>your</b> mistake?" The fake failure has none, so you reach for a real outage and explain it by <b>another team\'s</b> error. Now the notes say "deflects blame". <b>This is the problem:</b> the question exists to find out whether you own your mistakes, and both answers say you do not. That is a red flag, a mark against you, not a neutral answer.',
          scene: {
            nodes: [
              { id: 'q', label: 'Question', sub: '"your mistake?"', kind: 'policy', at: [70, 0] },
              { id: 'you', label: 'You', sub: '"QA missed it"', kind: 'person', at: [350, 0] },
              { id: 'ans', label: 'Answer', sub: 'blame · no lesson', kind: 'compute', at: [210, 110] },
              { id: 'rub', label: 'Rubric', sub: 'accountability', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'q', to: 'you' }, { from: 'you', to: 'ans' }, { from: 'ans', to: 'rub' }],
            flow: ['q>you', 'you>ans', 'ans>rub'],
            warn: ['ans'], err: ['rub'],
            badges: { ans: ['blames others', 'warn'], rub: ['red flag', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'Real mistake, owned, system fixed',
          text: 'Choose a failure that was <b>really yours</b> and is now fixed. Say what you did, what it cost, how you stopped the damage, and <b>what you changed</b> so it cannot happen again. Mention other causes as <b>gaps in the system</b>, never as guilty people. <b>This is the fix because</b> it gives the interviewer exactly what they are listening for: ownership, a cost, and a lasting change. The one case to choose a different story: a failure you hid, or made repeatedly, should stay out of interviews.',
          scene: {
            nodes: [
              { id: 'q', label: 'Question', sub: '"a time you failed"', kind: 'policy', at: [70, 0] },
              { id: 'you', label: 'You', sub: '"my change caused it"', kind: 'person', at: [350, 0] },
              { id: 'chg', label: 'What I changed', sub: 'automatic check', kind: 'service', at: [350, 110] },
              { id: 'ans', label: 'Answer', sub: 'own · cost · fix', kind: 'compute', at: [210, 110] },
              { id: 'rub', label: 'Rubric', sub: 'accountability', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'q', to: 'you' }, { from: 'you', to: 'chg' }, { from: 'chg', to: 'ans' }, { from: 'ans', to: 'rub' }],
            flow: ['q>you', 'you>chg', 'chg>ans', 'ans>rub'],
            ok: ['ans', 'rub'],
            badges: { rub: ['strong signal', 'ok'] }
          }
        }
      ],
      usedBy: ['Amazon (Ownership, Earn Trust, Have Backbone; Disagree and Commit)', 'Google (structured behavioural questions)', 'Etsy and Google SRE (blameless postmortems)', 'Staff-engineer and engineering-manager loops', 'Bar-raiser and hiring-manager rounds'],
      whenToUse: [
        '"Tell me about a time you <b>failed</b> / made a mistake / missed a deadline"',
        '"Tell me about a time you were <b>wrong</b>" or "changed your mind"',
        '"Tell me about a time you <b>disagreed</b> with your manager / a decision" and "a time you went <b>beyond your role</b>"'
      ],
      whenNot: [
        'General story structure and building a story bank: see <a href="behavioural-interviews.html">Behavioural Interviews & STAR Stories</a>',
        'Resolving a live conflict between two people at work: see <a href="conflict-resolution.html">Conflict Resolution</a>',
        'A long walk-through of a design you led: see <a href="design-leadership-story.html">Telling the Story of a Design You Led</a>'
      ],
      glossary: [
        { term: 'Ownership', def: 'Acting on a problem as if it were yours, including outside your formal remit (the area you are officially responsible for), until it is solved or properly handed over.' },
        { term: 'Accountability', def: 'Saying plainly which part of a failure was your own decision, without pointing at others.' },
        { term: 'Signal', def: 'A piece of evidence for or against a skill that the interviewer writes down, such as "owned the mistake".' },
        { term: 'Postmortem', def: 'The written review a team produces after an incident: what happened, why, and what will change.' },
        { term: 'Blameless framing', def: 'Describing causes as decisions and system gaps rather than as people who should be punished.' },
        { term: 'Contributing cause', def: 'One of several conditions that together allowed a failure; an incident rarely has a single root cause.' },
        { term: 'Disagree and commit', def: 'Stating your objection clearly, then fully supporting the decision once it is made.' },
        { term: 'Escalate', def: 'Taking a concern to a more senior person because you cannot accept the decision. Reserved for serious harm such as data loss, security, legal or safety risks.' },
        { term: 'Systemic fix (guardrail)', def: 'A change to process or tooling that prevents a mistake regardless of who makes it. Examples: an alert, or an automatic check in continuous integration (CI), the system that tests every code change before it is merged.' },
        { term: 'Humble-brag (fake failure)', def: 'A "failure" that is really a boast, such as "I care too much about quality".' },
        { term: 'Minimising', def: 'Making the cost sound smaller than it was: "just a small blip", "only a few customers".' },
        { term: 'Red flag', def: 'An answer pattern that interviewers are trained to note against you, such as blaming others.' },
        { term: 'Disqualifying failure', def: 'A story that raises doubts about integrity or basic judgement, such as hiding an error.' },
        { term: 'Leadership Principles (LPs)', def: 'Amazon\'s published list of values. Ownership, Earn Trust and "Have Backbone; Disagree and Commit" are three of them, and its interviewers ask questions tied to each.' }
      ]
    },

    requirements: {
      functional: [
        '<b>Own the decision.</b> Say "I chose", "I assumed", "I missed". One clear sentence naming your mistake before any context about others',
        '<b>State the cost plainly</b>: minutes of downtime, orders failed, weeks lost, money. Do not minimise ("just a small blip")',
        '<b>Show the response</b>: how you noticed, how you contained it, who you told and how fast',
        '<b>Show what you changed</b>: a guardrail, a process, a test, a habit you can point to. A <b>systemic</b> fix beats "I am more careful now"',
        '<b>Blameless about others</b>: describe other causes as gaps ("review had no checklist for migrations"), never as a person\'s fault',
        '<b>Disagree, then commit</b>: show how you raised the concern once with evidence, then helped the chosen path succeed'
      ],
      nonFunctional: [
        '<b>Real stakes</b>: a failure with a visible cost to users, the team or the business. Trivial failures score low (rule of thumb)',
        '<b>Not disqualifying</b>: no hidden errors, no repeated identical mistakes, no harm to people or data you concealed',
        '<b>Distance</b>: long enough ago that the fix has a track record; ideally 6 months to about 5 years (rule of thumb)',
        '<b>Balance</b>: under a third of the answer on the failure itself, the rest on response, change and lesson (rule of thumb)',
        '<b>Follow-up depth</b>: a specific answer to "what would you do differently?" and "whose fault was it?"',
        '<b>Level fit</b>: at staff level, the change should outlive you: adopted by other teams or written into a standard'
      ],
      outOfScope: [
        '<b>The fake failure</b>: "I am a perfectionist". Interviewers have heard it, and it signals evasion',
        '<b>The blame story</b>: the cause is another team, a manager or "unrealistic deadlines"',
        '<b>No lesson</b>: the story ends at "we fixed it". Nothing changed, so nothing was learned',
        '<b>The secret win</b>: "a time I was wrong" that turns into a time you were right and nobody listened',
        '<b>The disqualifier</b>: hiding a mistake, falsifying data, or the same failure three times'
      ]
    },

    calculator: {
      intro: 'This helps you choose and shape one failure story. The first three inputs describe <b>how you tell it</b>: how long, how fast, and how much of the time goes on the failure itself. The last three describe <b>the story you picked</b>: how much of the cause you say was yours, how long ago it happened, and how serious it was. Each result is a reading with a ✓ (good) or a ⚠ or ❌ (a problem, with the reason). The starting values describe a well-chosen story and score 100. Try lowering the share of the cause you claim to 20% and watch the ownership reading turn to "sounds like blame". Then set severity to 1 to see why a trivial failure scores low.',
      inputs: [
        { id: 'mins', label: 'Length of your first telling', help: 'How long you talk before any follow-up question. Two to three minutes is the usual target.', min: 1, max: 5, step: 0.5, value: 2.5, unit: 'min' },
        { id: 'wpm', label: 'Speaking speed (words per minute)', help: 'How fast you talk. It turns minutes into a word count.', min: 110, max: 180, step: 5, value: 140, unit: 'wpm' },
        { id: 'fail', label: 'Share spent describing the failure and context', help: 'How much of the answer is about what went wrong. Lower is better: under a third leaves room for what you did and changed.', min: 10, max: 80, step: 5, value: 30, unit: '%' },
        { id: 'own', label: 'Share of the cause you claim as yours', help: 'How much of the failure you say was your own decision. 60–90% reads as owned. Very low sounds like blame; 100% may hide gaps in the system that also need fixing.', min: 0, max: 100, step: 10, value: 70, unit: '%' },
        { id: 'months', label: 'Months since the failure', help: 'How long ago it happened. Between 6 months and about 5 years is best: the fix has had time to prove itself and the story is still recent.', min: 1, max: 96, value: 18, unit: 'mo' },
        { id: 'sev', label: 'Severity (1 = cost nobody noticed, 5 = major customer harm)', help: 'How serious the failure was. The middle is best: 1 is too small to show learning, and 5 needs a very strong recovery.', min: 1, max: 5, value: 3 }
      ],
      outputs: [
        { label: 'Total spoken words', help: 'Minutes times speaking speed: the size of the whole answer.', f: (v) => Math.round(v.mins * v.wpm) },
        { label: 'Words left for response, change and lesson', help: 'Higher is better. These words carry the evidence of ownership and learning. A warning appears when the failure itself takes more than 45% of the answer.', fmt: 'raw', f: (v) => { const w = Math.round(v.mins * v.wpm * (100 - v.fail) / 100); return w + (v.fail > 45 ? ' ⚠ the failure crowds out the recovery' : ' ✓'); } },
        { label: 'Ownership reading', help: 'How the share you claim will sound to the interviewer: blame, shared, or owned.', fmt: 'raw', f: (v) => v.own < 30 ? '❌ sounds like blame: your part is a minor role' : v.own < 60 ? '⚠ shared: name your own decision first' : v.own < 100 ? '✓ owned, with honest context' : '⚠ 100%: check you are not hiding system gaps' },
        { label: 'Recency reading', help: 'Whether the failure is too fresh (the fix is unproven), too old, or in the good range.', fmt: 'raw', f: (v) => v.months < 6 ? '⚠ too fresh: no track record for the fix' : v.months > 60 ? '⚠ old: may read as "nothing since"' : '✓ fix has a track record' },
        { label: 'Signal vs risk', help: 'Whether the story is serious enough to show learning without being so serious that it worries the interviewer.', fmt: 'raw', f: (v) => v.sev <= 1 ? '⚠ low signal: too small to show learning' : v.sev >= 5 && v.own >= 60 ? '⚠ high risk: lead with containment and the lasting change' : v.sev >= 2 && v.own >= 60 ? '✓ real but not disqualifying' : '⚠ check ownership first' },
        { label: 'Story score (rule of thumb)', help: 'The four readings combined into one number out of 100. Higher is better. Use it to compare two candidate stories, not as a grade.', fmt: 'raw', f: (v) => { const own = v.own >= 60 && v.own < 100 ? 1 : v.own >= 30 ? 0.6 : 0.2; const rec = v.months >= 6 && v.months <= 60 ? 1 : 0.6; const sev = [0, 0.4, 0.8, 1, 0.9, 0.6][v.sev]; const bal = v.fail <= 45 ? 1 : 0.6; return Math.round(100 * own * rec * sev * bal) + ' / 100'; } }
      ],
      note: '<b>How the numbers are worked out.</b> Words left is <code>minutes × words per minute × (1 − share spent on the failure)</code>. The score multiplies four factors: ownership, recency, severity and balance. Each factor is 1 inside its good range and lower outside it. The ranges (at least 60% ownership, 6–60 months, under 45% on the failure) are <em>rules of thumb</em> from the reasoning on this page, not a validated model. <b>What to notice:</b> an answer must leave room for what you did and changed. A severity-5 failure can still be a good story if you owned it, but it needs the strongest change and lesson.'
    },

    api: [
      { m: 'DOC', p: 'Failure story card', d: 'Five bullets: <b>my mistake</b> in one sentence, the <b>cost</b> with a number, the <b>response</b> (detect, contain, communicate), <b>what I changed</b>, and the <b>lesson applied since</b> with one example.' },
      { m: 'DOC', p: '"Differently" sheet', d: 'For each story: the one decision you would make differently, the <b>signal you missed</b> at the time, and what you now do earlier. Specific and technical, never "communicate more".' },
      { m: 'DOC', p: 'The postmortem you wrote', d: 'If the failure had an incident review, re-read it before the interview. Its timeline and action items give you exact numbers and show blameless framing in your own words.' },
      { m: 'ADR', p: 'Dissent record', d: 'For disagree-and-commit stories: where you wrote your objection, for example a comment on the request for comments (RFC), the written design proposal, or the "alternatives" section of an architecture decision record (ADR). Also the <b>revisit trigger</b> you asked for (the condition under which the decision would be reopened), and what happened.' },
      { m: 'DOC', p: 'Ownership log', d: 'Things you fixed that were not yours: orphaned jobs, flaky shared CI, expiring certificates. Note why nobody owned it and how you handed it over.' },
      { m: 'POLICY', p: 'Red-flag self-review', d: 'Before an interview, read each story aloud and check: any blame words? any minimising? a number for the cost? a systemic change? a lesson you have used since?' }
    ],
    dataModel: [
      { name: 'failure_story', store: 'Story bank', fields: [['story_id', 'text', 'pk'], ['type', 'failure | wrong | disagree | ownership', 'idx'], ['year', 'int'], ['my_mistake', 'text'], ['cost_metric', 'text'], ['response', 'text'], ['systemic_change', 'text'], ['lesson_applied', 'text'], ['severity', '1–5']], note: 'Every row needs <code>my_mistake</code> and <code>systemic_change</code> filled. A row without them is a story about someone else.' },
      { name: 'contributing_cause', store: 'Story bank', fields: [['story_id', 'text', 'fk'], ['cause', 'text'], ['mine', 'bool'], ['framing', 'text']], note: 'Lists every cause. For causes where <code>mine = false</code>, the <code>framing</code> column holds the blameless wording you will use: a gap, not a person.' },
      { name: 'disagreement', store: 'Story bank', fields: [['story_id', 'text', 'fk'], ['my_position', 'text'], ['decision', 'text'], ['evidence_given', 'text'], ['committed_how', 'text'], ['revisit_trigger', 'text'], ['outcome', 'text']], note: '<code>committed_how</code> is the field interviewers probe: what you built or did to make a decision you disagreed with succeed.' },
      { name: 'follow_up', store: 'Story bank', fields: [['story_id', 'text', 'fk'], ['question', 'text'], ['answer_bullets', 'text']], note: 'Always include: "whose fault was it?", "what would you do differently?", "how do you know the fix worked?".' }
    ],

    architecture: {
      title: 'How a failure answer is scored',
      nodes: [
        { id: 'q', label: 'Question', sub: 'failure · wrong · disagree', kind: 'policy', wide: [100, 50], tall: [70, 0], tip: 'One of the hard behavioural questions. Each maps to a small set of signals on the interviewer\'s form.' },
        { id: 'int', label: 'Interviewer', sub: 'listens for signals', kind: 'person', wide: [290, 50], tall: [210, 0], tip: 'Has been asked to assess, for example, ownership and learning. Writes down what you said, close to verbatim.' },
        { id: 'sig', label: 'Signals', sub: 'own · learn · judge', kind: 'policy', wide: [480, 50], tall: [350, 0], tip: 'Accountability (do you own your part), learning (did you change anything), judgement (when to push back, when to commit).' },
        { id: 'you', label: 'You', sub: 'choose a story', kind: 'person', wide: [100, 160], tall: [70, 105], tip: 'Pause for a few seconds and choose from your prepared stories for this question type.' },
        { id: 'pick', label: 'Story choice', sub: 'real, not fatal', kind: 'store', wide: [290, 160], tall: [210, 105], tip: 'Your mistake, a real cost, contained, fixed, and with a lesson you have applied since. Not an integrity problem.' },
        { id: 'own', label: 'Own the mistake', sub: '"I chose…" · cost', kind: 'compute', wide: [480, 160], tall: [350, 105], tip: 'One sentence naming your decision and its cost. Before any context about other causes.' },
        { id: 'fix', label: 'Response', sub: 'detect · contain · tell', kind: 'service', wide: [670, 160], tall: [350, 210], tip: 'How you noticed, how fast you stopped the damage, and who you informed.' },
        { id: 'change', label: 'What I changed', sub: 'guardrail · process', kind: 'service', wide: [860, 160], tall: [210, 210], tip: 'The systemic fix: a CI check, an alert, a review checklist. It works whoever makes the mistake next.' },
        { id: 'lesson', label: 'Lesson', sub: 'applied since', kind: 'compute', wide: [860, 270], tall: [70, 210], tip: 'A general lesson plus one later example where you used it. Proof that you learned, not just a claim.' },
        { id: 'probe', label: 'Follow-ups', sub: 'whose fault? differently?', kind: 'policy', wide: [670, 270], tall: [70, 315], tip: 'Probes that test honesty: "whose fault was it?", "what would you do differently?", "how do you know it worked?".' },
        { id: 'flags', label: 'Red-flag check', sub: 'blame · fake · no lesson', kind: 'policy', wide: [480, 270], tall: [210, 315], tip: 'Interviewers note blaming others, fake failures, minimising, and answers that end without any change.' },
        { id: 'rubric', label: 'Rubric', sub: 'rating per signal', kind: 'policy', wide: [290, 270], tall: [350, 315], tip: 'A written scale per competency. A strong failure story often scores higher on ownership than a success story.' },
        { id: 'debrief', label: 'Debrief', sub: 'hire · level', kind: 'team', wide: [100, 270], tall: [350, 420], tip: 'Interviewers compare notes. A single "blames others" note is discussed and can be decisive.' }
      ],
      edges: [
        { from: 'int', to: 'q' },
        { from: 'sig', to: 'int', dashed: true },
        { from: 'q', to: 'you' },
        { from: 'you', to: 'pick' },
        { from: 'pick', to: 'own' },
        { from: 'own', to: 'fix' },
        { from: 'fix', to: 'change' },
        { from: 'change', to: 'lesson' },
        { from: 'lesson', to: 'probe' },
        { from: 'probe', to: 'flags' },
        { from: 'flags', to: 'rubric' },
        { from: 'rubric', to: 'debrief' }
      ]
    },

    scenarios: [
      {
        id: 'real', title: 'Strong answer: a real failure, owned and fixed', tone: 'ok',
        steps: [
          { text: 'The interviewer has been assigned two signals, <b>ownership and learning</b>, and asks: "Tell me about a time you made a mistake that affected customers."', flow: ['sig>int', 'int>q', 'q>you'], badges: { q: 'failure' } },
          { text: 'You choose a story from 2024. <b>Your</b> change to a Kafka consumer (a program that reads events from a message queue) gave the consumer a new group name, so it had no saved position in the queue. It read two days of events again and sent duplicate emails. This is the right kind of story: the mistake was yours and the cost was real.', status: 'correct', flow: ['you>pick', 'pick>own'], badges: { own: '"my change"' } },
          { text: 'You state the cost in one line, about 30,000 duplicate emails. Then the response: you paused the consumer within 6 minutes, told support, and wrote the apology text with the product team. An exact cost with no softening words is strong: it sounds calm and honest.', status: 'correct', flow: ['own>fix'], ok: ['fix'], badges: { fix: ['6 min to stop', 'ok'] } },
          { text: 'What you changed: an <b>idempotency key</b> on every send (a unique id, so the same email cannot be sent twice) and an automatic check on consumer settings in continuous integration (CI), the system that tests each code change. The lesson: events will be read again, so sending must be safe to repeat. This is a systemic fix. It protects everyone, not only you.', status: 'correct', flow: ['fix>change', 'change>lesson'], ok: ['change', 'lesson'], badges: { change: ['systemic', 'ok'] } },
          { text: 'Follow-up: "whose fault was it?" "Mine. Review missed it too, so I added a checklist for these settings, but I wrote the change." The rating form records strong ownership and no red flags.', status: 'correct', flow: ['lesson>probe', 'probe>flags', 'flags>rubric'], ok: ['rubric'], badges: { flags: ['none', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the strong answer.</b> It names your mistake first, gives the cost as a number, shows a fix in the system, and stays blameless about the reviewer. <b>Use this kind of story</b> for any "failure" or "mistake" question: real, yours, contained and fixed.', status: 'choose', nodes: ['pick', 'own', 'change', 'rubric'], ok: ['own', 'change', 'rubric'], badges: { pick: ['real, mine, fixed', 'ok'] } }
        ]
      },
      {
        id: 'blame', title: 'Weak answer: the blame story', tone: 'err',
        steps: [
          { text: 'The same question. You tell a real outage, but you open with "QA did not catch it, and the platform team had no canary". (QA is the testing team; a canary is a release to a few users first.) This is the wrong start: the first people named are other people.', status: 'wrong', flow: ['q>you', 'you>pick', 'pick>own'], warn: ['own'], badges: { own: ['others first', 'warn'] } },
          { text: 'Your own part, a configuration change you shipped on Friday, comes at the end and as a side note. The interviewer hears an <b>explanation by other people</b>.', status: 'wrong', flow: ['own>fix'], err: ['own'], badges: { own: ['deflects', 'err'] } },
          { text: 'You made no change yourself: "they added a canary afterwards". Nothing in the story shows that <b>you</b> learned anything.', status: 'wrong', flow: ['fix>change', 'change>lesson'], err: ['change', 'lesson'], badges: { change: ['not mine', 'err'] } },
          { text: 'The interviewer marks a red flag. The note reads "attributes failure to others". In the debrief, the meeting where the interviewers decide, this note is hard to outweigh.', status: 'problem', flow: ['lesson>probe', 'probe>flags', 'flags>rubric', 'rubric>debrief'], err: ['flags', 'debrief'], badges: { flags: ['blame', 'err'], debrief: ['concern', 'err'] }, tone: 'err' },
          { text: '<b>How to fix it:</b> keep the same outage and turn the order round. Sentence one: "I shipped a config change on a Friday that took checkout down." Then describe the other causes as gaps: "there was no canary stage and no test for that setting". Then say what <b>you</b> did about those gaps. A story that blames a person is never the right choice, even when that person really made a mistake.', status: 'fix', nodes: ['own', 'change'], badges: { own: ['"I" first', 'info'], change: ['my fix', 'info'] } }
        ]
      },
      {
        id: 'wrong', title: 'Strong answer: "a time you were wrong"', tone: 'ok',
        steps: [
          { text: 'Question: "Tell me about a time you were <b>wrong</b> about a technical decision." The signal is whether evidence can change your mind.', flow: ['int>q', 'q>you'], badges: { q: 'wrong' } },
          { text: 'You argued against partitioning the events table (splitting one large table into smaller ones, here one per time period). You were sure that indexes were enough. A colleague disagreed.', flow: ['you>pick', 'pick>own'], badges: { own: '"I was sure"' } },
          { text: 'You ran the test you had proposed to prove your point. On a copy the size of production, deleting old rows took hours and left the table <b>bloated</b> (full of dead space). Dropping a whole partition took seconds. The data said you were wrong. This is the strong part: you name the evidence.', status: 'correct', flow: ['own>fix'], ok: ['fix'], badges: { fix: ['evidence', 'ok'] } },
          { text: 'You said so in the design channel, credited your colleague, and wrote the partition migration yourself. Lesson: agree on the <b>test</b> before arguing about the answer.', status: 'correct', flow: ['fix>change', 'change>lesson', 'lesson>probe'], ok: ['change', 'lesson'], tone: 'ok' },
          { text: '<b>Choose a time when evidence changed your mind</b>, and say what the evidence was and what you did next. <b>Do not choose</b> the "secret win": a story where you were right all along and the others were slow to see it. That answers a different question and reads as unable to admit an error.', status: 'choose', nodes: ['pick', 'fix', 'lesson'], ok: ['fix'], badges: { pick: ['really wrong', 'ok'] } }
        ]
      },
      {
        id: 'commit', title: 'Disagree and commit: three follow-up questions', tone: 'warn',
        steps: [
          { text: 'A bar raiser (at Amazon, an interviewer from another team who guards the hiring standard) asks: "Tell me about a time you disagreed with your manager." Three follow-up questions will come. This is the <b>pressure</b> test.', flow: ['int>q', 'q>you'], badges: { q: 'disagree', int: 'bar raiser' } },
          { text: 'You wanted two weeks of extra testing and fixing before launch. Your manager chose to ship behind a feature flag (a switch that turns the feature off without a new release) and fix problems as they appeared. You wrote one page with the risk and a number. Raising the concern once, in writing, with evidence, is right.', status: 'correct', flow: ['you>pick', 'pick>own'], badges: { own: 'objected once' } },
          { text: 'Follow-up 1: "Did you agree in the end?" "No. But I <b>committed</b>: I built the kill switch and the dashboards, and I took the first week of on-call duty." This is the strong answer: you did work to make the plan you opposed succeed. The weak answer stops at the objection.', status: 'correct', flow: ['own>fix', 'fix>change'], ok: ['fix'], badges: { fix: ['committed', 'ok'] } },
          { text: 'Follow-up 2: "Were you right?" Answer honestly: there was one incident in launch week, caught by your dashboard and switched off in 4 minutes. You were partly right, and the plan worked. Claiming you were proved right is the wrong answer: it sounds as if you never really committed.', status: 'tradeoff', flow: ['change>lesson', 'lesson>probe'], warn: ['probe'], badges: { probe: 'were you right?' } },
          { text: 'Follow-up 3: "When would you <b>not</b> commit?" Have the line ready: data loss, security, legal or safety. Then you escalate (take it to someone more senior), openly and in writing.', status: 'correct', flow: ['probe>flags', 'flags>rubric'], ok: ['rubric'], badges: { rubric: ['judgement', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose to commit</b> when the decision can be reversed or is a matter of judgement. <b>Choose to escalate</b> when the harm would be serious and cannot be undone. In the story, spend about half the answer on the commit: what you built and how it turned out.', status: 'choose', nodes: ['own', 'fix', 'rubric'], badges: { fix: ['half the answer', 'info'] } }
        ]
      },
      {
        id: 'fake', title: 'Weak answer: the fake failure', tone: 'err',
        steps: [
          { text: 'You answer "my biggest failure is that I hold myself to very high standards". This is a humble-brag: a boast dressed up as a failure. It is the wrong answer, and interviewers have heard it many times.', status: 'wrong', flow: ['q>you', 'you>pick'], err: ['pick'], badges: { pick: ['fake', 'err'] } },
          { text: 'The interviewer asks for a <b>specific</b> time. You have none ready, so the answer becomes general and evasive.', status: 'wrong', flow: ['pick>own', 'lesson>probe'], err: ['own'], badges: { probe: 'specific time?' } },
          { text: 'The note reads "could not give a genuine failure". It suggests low self-awareness, or a story being hidden.', status: 'problem', flow: ['probe>flags', 'flags>rubric'], err: ['flags', 'rubric'], badges: { flags: ['evasive', 'err'] }, tone: 'err' },
          { text: '<b>How to fix it:</b> replace it with a real mistake that had a cost somebody noticed. The recovery is what makes it a good story, so a real failure is safer than a fake one. A fake failure is never the right choice. A trivial slip is acceptable only as a backup story.', status: 'fix', nodes: ['pick', 'own'], badges: { pick: ['pick a real one', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'Prepare a separate story for each question type, because one story rarely fits two. Listen for the key word: <b>failed</b>, <b>wrong</b>, <b>disagreed</b>, or <b>beyond your role</b>.', status: 'choose', flow: ['int>q', 'q>you', 'you>pick'], badges: { q: ['which type?', 'info'] } },
          { text: '<b>"A time you failed":</b> choose a mistake that was yours, with a real cost, that was contained and fixed, ideally 6 months to about 5 years ago. Open with your decision in one sentence.', status: 'correct', flow: ['pick>own', 'own>fix', 'fix>change'], ok: ['own', 'change'], badges: { own: ['"I chose…"', 'ok'] }, tone: 'ok' },
          { text: '<b>"A time you were wrong":</b> choose a time when evidence changed your mind. Name the evidence and what you did next. <b>"A time you disagreed":</b> choose a time when you raised the concern once, with evidence, and then helped the chosen plan succeed.', status: 'correct', nodes: ['pick', 'fix', 'lesson'], ok: ['fix', 'lesson'], tone: 'ok' },
          { text: '<b>Which change to describe?</b> Choose a fix in the system (a check, an alert, a test) whenever one exists. Describe a personal habit only when the mistake was purely a matter of judgement, and then give an example of using the habit since.', status: 'tradeoff', nodes: ['change', 'lesson'], ok: ['change'], badges: { change: ['system first', 'ok'] } },
          { text: '<b>How much blame to take?</b> Own your decision fully in the first sentence. Then name the other causes as gaps, never as people. Claiming every cause as yours is not the goal either: it can hide gaps that also needed fixing.', status: 'tradeoff', nodes: ['own', 'flags'], badges: { own: ['mine first, gaps second', 'info'] } },
          { text: '<b>Never:</b> a fake failure; a story where the cause is another person or team; a cost made to sound small; an ending with no change; or a failure you hid or repeated. Each one is a red flag in the notes.', status: 'wrong', nodes: ['flags', 'rubric', 'debrief'], err: ['flags'], badges: { flags: ['red flag', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are answering "tell me about a time you failed", and each row is one choice about the story. Pick one option in each row, then read the diagram, the meters and the verdict below it. Most meters read <b>weak</b>, <b>mixed</b> or <b>strong</b>: a green bar is good and a red bar is bad. The "Red-flag risk" meter reads low, medium or high, and low is good. Meter values are <em>illustrative</em>: they follow the reasoning on this page, not a study.',
      meterHelp: {
        'Accountability': 'How clearly you own your part of the failure. Higher is better.',
        'Learning shown': 'How much evidence there is that something changed afterwards. Higher is better.',
        'Judgement': 'Whether you picked a sensible story and drew a specific lesson from it. Higher is better.',
        'Credibility': 'How believable the story is as a real failure. Higher is better.',
        'Red-flag risk': 'The chance that the interviewer writes a note against you, such as "blames others" or "evasive". Lower is better; the bar is green when the risk is low.',
        'Survives "differently?"': 'How well the story holds up when the interviewer asks "what would you do differently?". Higher is better.'
      },
      controls: [
        { id: 'pick', label: 'Which failure you pick', hint: 'The event you choose to talk about. This choice matters more than how well you tell it.', type: 'seg', value: 'real', options: [
          { v: 'fake', l: 'Humble-brag', hint: 'A boast dressed as a failure: "I care too much about quality". Feels safe. Interviewers read it as evasive.' }, { v: 'tiny', l: 'Trivial slip', hint: 'A small mistake that cost nothing. Low risk, but it shows little, because there was nothing to recover from.' }, { v: 'real', l: 'Real, contained, fixed', hint: 'Your mistake, a real cost, damage stopped, cause fixed. Best: it shows ownership and learning. It takes some courage to tell.' }, { v: 'fatal', l: 'Hidden or repeated', hint: 'A failure you concealed, or made more than once. Honest, but it raises doubts about integrity or judgement. Keep it out of interviews.' }] },
        { id: 'blame', label: 'Whose fault you say it was', hint: 'How you describe the cause. The interviewer is listening for whether you own your part.', type: 'seg', value: 'self', options: [
          { v: 'self', l: 'Mine, gaps named', hint: '"I shipped it. Review had no checklist for this, so I added one." Best: full ownership, and other causes described as gaps, not people.' }, { v: 'shared', l: '"Partly mine"', hint: 'Accurate, but vague. It can sound like the start of an excuse unless you name your own decision first.' }, { v: 'others', l: 'Others\' fault', hint: 'The cause is another team, a manager or the deadline. Even when true, it is the most common red flag.' }] },
        { id: 'change', label: 'What changed afterwards', hint: 'What is different now because of the failure. This is the evidence of learning.', type: 'seg', value: 'system', options: [
          { v: 'none', l: 'Nothing said', hint: 'The story ends at "we fixed it". The interviewer cannot see any learning.' }, { v: 'personal', l: '"I\'m more careful"', hint: 'A personal habit. Honest, but it protects nobody else and cannot be checked.' }, { v: 'system', l: 'Guardrail I built', hint: 'A check, alert or test that stops the same mistake whoever makes it. Best: lasting, and you can point to it.' }] },
        { id: 'lesson', label: 'The "what would you do differently?" answer', hint: 'Your reply to the follow-up question that is asked almost every time.', type: 'seg', value: 'applied', options: [
          { v: 'none', l: 'Not prepared', hint: 'You think about it for the first time in the room, and stall.' }, { v: 'generic', l: '"Communicate more"', hint: 'A lesson that fits every story, so it proves nothing about this one.' }, { v: 'applied', l: 'Specific, used since', hint: 'The one decision you would make differently, plus a later occasion when you did. Best: proof that the lesson changed how you work.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0, Math.min(1, x));
        const pickV = { fake: 0.1, tiny: 0.4, real: 0.9, fatal: 0.6 }[s.pick];
        const acc = c({ self: 0.92, shared: 0.6, others: 0.12 }[s.blame] * (s.pick === 'fake' ? 0.3 : 1));
        const learn = c(({ none: 0.1, personal: 0.4, system: 0.9 }[s.change] + { none: 0, generic: 0.1, applied: 0.25 }[s.lesson]) / 1.15);
        const judge = c(pickV * 0.6 + (s.lesson === 'applied' ? 0.35 : s.lesson === 'generic' ? 0.15 : 0));
        const cred = c({ fake: 0.15, tiny: 0.55, real: 0.9, fatal: 0.75 }[s.pick] - (s.blame === 'others' ? 0.3 : 0));
        const risk = c((s.pick === 'fatal' ? 0.75 : s.pick === 'fake' ? 0.45 : 0.08) + (s.blame === 'others' ? 0.4 : s.blame === 'shared' ? 0.1 : 0) + (s.change === 'none' ? 0.15 : 0));
        const probe = c({ none: 0.15, generic: 0.4, applied: 0.9 }[s.lesson] * (s.pick === 'fake' ? 0.4 : 1));
        const lvl = (x) => (x >= 0.7 ? 'strong' : x >= 0.45 ? 'mixed' : 'weak');
        const metrics = [
          { k: 'Accountability', v: lvl(acc), s: acc },
          { k: 'Learning shown', v: lvl(learn), s: learn },
          { k: 'Judgement', v: lvl(judge), s: judge },
          { k: 'Credibility', v: lvl(cred), s: cred },
          { k: 'Red-flag risk', v: risk >= 0.6 ? 'high' : risk >= 0.3 ? 'medium' : 'low', s: 1 - risk },
          { k: 'Survives "differently?"', v: lvl(probe), s: probe, hint: 'illustrative' }
        ];
        const notes = [];
        if (s.pick === 'fake') notes.push('A <b>humble-brag</b> answers a different question. The follow-up "give me a specific time" will expose it, and you are back to improvising.');
        if (s.pick === 'tiny') notes.push('A <b>trivial slip</b> is safe but shows little. Pick a failure where something real was at stake and you had to recover.');
        if (s.pick === 'fatal') notes.push('A failure you <b>hid</b>, or one you <b>repeated</b>, raises integrity or judgement doubts. Choose a different story.');
        if (s.blame === 'others') notes.push('<b>Blaming others</b> is the most common red flag. Re-tell the other causes as gaps in the system: "review had no migration checklist".');
        if (s.blame === 'shared') notes.push('"Partly mine" is honest, but name <b>your</b> decision first and in one sentence, before the context.');
        if (s.change === 'personal') notes.push('"I am more careful now" does not prevent the next mistake. Name a <b>guardrail</b>: a check, an alert, a template, a test.');
        if (s.change === 'none') notes.push('With <b>no change</b>, the story ends at the incident. The interviewer cannot see learning.');
        if (s.lesson === 'generic' && notes.length < 4) notes.push('"Communicate more" fits every story, so it proves nothing. Give the <b>one decision</b> you would make differently and when you applied it later.');
        if (s.lesson === 'none' && notes.length < 4) notes.push('Prepare "what would you do differently?" for <b>every</b> failure story. It is asked almost every time.');
        let verdict;
        if (s.pick === 'fake') verdict = '❌ <b>Bad: this is not a failure.</b> Interviewers read a humble-brag as evasive, and the follow-up "give me a specific time" leaves you improvising. <b>To fix it:</b> set the first row to "Real, contained, fixed".';
        else if (s.pick === 'fatal') verdict = '❌ <b>Bad: a disqualifying story.</b> It is honest, but a hidden or repeated failure raises a doubt about integrity that you do not need to raise. <b>To fix it:</b> choose a different failure that shows the same lesson.';
        else if (s.blame === 'others') verdict = '❌ <b>Bad: a red flag for deflecting blame.</b> The failure is real, but the story is about other people. <b>To fix it:</b> name your own decision first and describe the other causes as gaps in the system ("Mine, gaps named").';
        else if (s.pick === 'real' && s.blame === 'self' && s.change === 'system' && s.lesson === 'applied') verdict = '✅ <b>Good: a strong answer.</b> Real cost, owned, contained, fixed in the system, and a lesson you have used since. Right for any failure or mistake question, at any level.';
        else if (s.change === 'none' || s.lesson === 'none') verdict = '⚠ <b>Weak: no visible learning.</b> The interviewer hears what went wrong but not what is different now. <b>To fix it:</b> add the guardrail you built and prepare a specific answer to "what would you do differently?".';
        else if (s.pick === 'tiny') verdict = '👍 <b>Clean, but the stakes are low.</b> Acceptable as a backup story when a second interviewer asks for another failure. <b>To make it your main story:</b> switch to a real failure with a cost somebody noticed.';
        else verdict = '👍 <b>Workable, not yet strong.</b> The failure is real and you do not blame others. <b>To improve it:</b> move every row to its strongest option: your decision named first, a guardrail in the system, and a specific lesson used since. The notes below say which is missing.';
        const badges = {
          pick: s.pick === 'real' ? ['real', 'ok'] : s.pick === 'tiny' ? ['trivial', 'warn'] : [s.pick === 'fake' ? 'fake' : 'hidden', 'err'],
          own: s.blame === 'self' ? ['"I chose"', 'ok'] : s.blame === 'shared' ? ['"partly"', 'warn'] : ['"they"', 'err'],
          change: s.change === 'system' ? ['guardrail', 'ok'] : s.change === 'personal' ? ['"careful"', 'warn'] : ['none', 'err'],
          flags: risk >= 0.6 ? ['red flag', 'err'] : risk >= 0.3 ? ['watch', 'warn'] : ['clear', 'ok']
        };
        return {
          metrics, verdict, notes: notes.slice(0, 4), badges,
          flow: ['q>you', 'you>pick', 'pick>own', 'own>fix', 'fix>change', 'change>lesson', 'lesson>probe', 'probe>flags', 'flags>rubric', 'rubric>debrief'],
          labels: { lesson: { label: 'Lesson', sub: { none: 'not prepared', generic: '"communicate more"', applied: 'applied since' }[s.lesson] } },
          err: [].concat(s.blame === 'others' ? ['own'] : [], s.change === 'none' ? ['change'] : [], risk >= 0.6 ? ['flags'] : []),
          warn: s.change === 'personal' ? ['change'] : [],
          ok: acc >= 0.7 && learn >= 0.7 ? ['rubric'] : []
        };
      }
    },

    widget: {
      title: 'Failure-story checker: find blame, minimising and missing lessons',
      caption: 'A checker for one draft answer, split into five boxes: what happened and my part, the cost, what I did, what I changed, and the lesson. It opens with a <b>weak draft that blames others</b>. Read the messages under the bars: red means a red flag, yellow means a weaker point, and each says how to fix it. Then press <b>Strong failure</b> and compare the same kind of outage told with ownership. <b>Humble-brag</b> shows the fake failure, and <b>Disagree &amp; commit</b> shows a good answer to a different question. Then choose the question type, press <b>Clear</b> and type your own story. A bar shows how strong each signal is: green is strong, red is weak. The checker looks for <b>blame phrases</b> and <b>minimising words</b>, a sentence naming <b>your own mistake</b>, a <b>cost with a number</b>, a <b>change in the system</b> rather than "be more careful", and a <b>lesson used since</b>. Each question type adds one check of its own. These are word-pattern checks, so treat them as prompts to edit, not a grade.'
    },

    realWorld: {
      intro: 'The honest-failure answer borrows from two published traditions: <b>blameless postmortems</b> in operations, and company principles that name ownership and disagreement explicitly. Every item links to its source.',
      timeline: [
        { when: '2012', who: 'John Allspaw, Etsy', title: 'Blameless postmortems and a just culture', text: 'Etsy\'s engineering blog post explains why Etsy runs <b>blameless postmortems</b>: engineers who fear punishment withhold the details needed to prevent the next failure. The post describes the aim as a <b>just culture</b> that balances safety and accountability, and asks engineers to give a detailed account of what they did, what they expected and what they assumed. That is the shape of a good failure story.', src: 0 },
        { when: '2016', who: 'Google SRE book', title: 'Postmortem Culture: Learning from Failure', text: 'Chapter 15 of <i>Site Reliability Engineering</i> says a blameless postmortem focuses on the <b>contributing causes</b> of an incident without indicting any individual or team for bad or inappropriate behaviour, and notes that the idea comes from healthcare and avionics. Use the same framing for the other causes in your story.', src: 1 },
        { when: '2018', who: 'Google SRE Workbook', title: 'Postmortem culture in practice', text: 'The companion chapter in <i>The Site Reliability Workbook</i> works through example postmortems, good and bad, and argues that a truly blameless culture produces more reliable systems. Its action items are a model for the "what I changed" part of an answer.', src: 2 },
        { when: 'Current', who: 'Amazon', title: 'Ownership, Earn Trust, Have Backbone', text: 'Amazon\'s published Leadership Principles include <b>Ownership</b> (acting on behalf of the whole company, beyond your own team), <b>Earn Trust</b> (which includes being vocally self-critical) and <b>Have Backbone; Disagree and Commit</b> (respectfully challenge decisions, then commit wholly once a decision is made). Each line maps directly onto one of the questions on this page.', src: 3 },
        { when: '2017', who: 'Jeff Bezos, Amazon', title: '"Disagree and commit" in the 2016 shareholder letter', text: 'In the 2016 letter to shareholders (published April 2017) Bezos recommends the phrase "disagree and commit" as a way to make decisions faster, and describes using it himself: disagreeing with his team about an Amazon Studios original and committing to it anyway. Note who commits: here, the senior person.', src: 4 },
        { when: 'Ongoing', who: 'Google re:Work', title: 'Psychological safety and team effectiveness', text: 'Google\'s research on team effectiveness (Project Aristotle) found <b>psychological safety</b> was the most important of the team dynamics it studied, with survey items such as whether a mistake would be held against you. Interviewers for senior roles want evidence that you create that safety for others: blameless stories are part of it.', src: 5 },
        { when: '2020–', who: 'Will Larson, staffeng.com', title: 'Staff-level ownership', text: 'The StaffEng archetypes (Tech Lead, Architect, Solver, Right Hand) describe staff work as owning problems that span teams. For an ownership-beyond-remit story at staff level, the problem should cross team boundaries and the fix should outlive your involvement.', src: 6 }
      ],
      lessons: [
        '<b>Blameless is about others, ownership is about you.</b> Describe other causes as system gaps; describe your own decision in the first person.',
        '<b>The action items are the lesson.</b> Postmortems end with changes; your story should too.',
        '<b>Disagree and commit has two halves.</b> Show both: the objection with evidence, and the work you did to make the decision succeed.',
        '<b>Know your line.</b> Be ready to say when you would not commit: data loss, security, legal or safety.'
      ],
      sources: [
        { title: 'Blameless PostMortems and a Just Culture', url: 'https://www.etsy.com/codeascraft/blameless-postmortems', pub: 'Etsy Code as Craft, John Allspaw, 2012' },
        { title: 'Chapter 15 - Postmortem Culture: Learning from Failure', url: 'https://sre.google/sre-book/postmortem-culture/', pub: 'Site Reliability Engineering (Google, 2016)' },
        { title: 'Chapter 10 - Postmortem Culture: Learning from Failure', url: 'https://sre.google/workbook/postmortem-culture/', pub: 'The Site Reliability Workbook (Google, 2018)' },
        { title: 'Leadership Principles', url: 'https://www.amazon.jobs/content/en/our-workplace/leadership-principles', pub: 'Amazon Jobs' },
        { title: '2016 Letter to Shareholders', url: 'https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders', pub: 'About Amazon, April 2017' },
        { title: 'Guide: Understand team effectiveness', url: 'https://rework.withgoogle.com/en/guides/understanding-team-effectiveness', pub: 'Google re:Work' },
        { title: 'Staff archetypes', url: 'https://staffeng.com/guides/staff-archetypes/', pub: 'staffeng.com (Will Larson)' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['Size of failure', '<b>Small and safe</b>: low risk, low signal, may look evasive', '<b>Real and costly</b>: high signal, needs a strong recovery and change', 'Real and costly, provided it was contained, fixed, and is not an integrity issue'],
        ['How much blame to take', '<b>All of it</b>: clean ownership, may hide useful system context', '<b>Shared</b>: accurate, but risks sounding like deflection', 'Own your decision fully in sentence one; then name other causes as gaps, never as people'],
        ['The change you describe', '<b>Personal habit</b>: "I double-check now". Honest but weak', '<b>Systemic guardrail</b>: a check or process that works for anyone', 'Systemic whenever one exists. A habit only when the mistake was purely judgement, and then give an example of using it'],
        ['"Were you right?" in a disagree story', '<b>Claim vindication</b>: tempting, sounds like you never really committed', '<b>Honest mixed outcome</b>: credit what worked in the chosen plan', 'Always honest. If you were right, say what you did to limit the damage, not "I told them so"'],
        ['Disagree and commit vs escalate', '<b>Commit</b>: speed, trust, a team that stays together', '<b>Escalate</b> (take it to someone more senior): needed for data loss, security, legal or safety risks', 'Commit when the decision can be reversed or is a matter of judgement. Escalate, in writing and openly, when the harm is serious and cannot be undone'],
        ['Recency', '<b>Recent</b> (under 6 months): vivid, but the fix has no track record', '<b>Older</b> (6 months to about 5 years): proven fix, still relevant', 'Older, unless the recent one is clearly the best story and the fix is already in place (rule of thumb)']
      ]
    },

    failures: [
      { f: 'Blaming others', detect: 'Count "they", "the other team", "QA", "management" in your draft. Or the interviewer asks "and what was your part?"', fix: 'One sentence naming your own decision first. Re-word other causes as missing checks or unclear ownership.' },
      { f: 'The fake failure', detect: 'Your "failure" is a strength in disguise, or has no cost anyone noticed', fix: 'Choose a real mistake with a real cost. The recovery is what makes it a good story.' },
      { f: 'No lesson, or a generic one', detect: 'The story ends at "and we fixed it", or the lesson is "communicate more"', fix: 'Name the systemic change, and one later situation where you applied the lesson.' },
      { f: 'Minimising the cost', detect: '"Just a small blip", "only a few customers", "technically not an outage"', fix: 'State the cost as a number and without adjectives. Calm and exact reads as mature.' },
      { f: 'The secret win', detect: '"A time I was wrong" becomes a story where you were right and others were slow to see it', fix: 'Pick a time evidence changed your mind. Say what the evidence was and what you did next.' },
      { f: 'Disagree but never commit', detect: 'Your story has a strong objection and no mention of what you did after the decision', fix: 'Spend half the answer on the commit: what you built, how you supported it, what happened.' },
      { f: 'A disqualifying story', detect: 'The failure involves hiding an error, misleading someone, or the same mistake more than once', fix: 'Keep it out of interviews. Use a different failure that shows the same lesson.' }
    ],

    interview: [
      { q: 'Tell me about a time you failed.', a: star(
        'I changed the Kafka consumer group configuration of our notification service to speed up a backlog. (A consumer group is the set of readers of a message queue; its offsets record how far it has read.) I renamed the group while <code>auto.offset.reset</code> was <code>earliest</code>. That setting applies only when a group has no saved offsets, and a new group has none, so it replayed two days of order events.',
        'Stop the damage, then make replays harmless.',
        'I saw the send rate spike on the dashboard, paused the consumer within six minutes and told support and product in the incident channel. I wrote the customer apology copy with product. Afterwards I added an <b>idempotency key</b> (the event id), checked against a Postgres table before every send, so the same email cannot go out twice. I also added a check in continuous integration (CI), the automated tests on every change, that rejects a changed <code>group.id</code> unless it is approved.',
        'About 30,000 duplicate emails went out; that was the cost. In the following year we replayed topics twice on purpose with no duplicates. The lesson I apply since: consumers will see events again, so every side effect must be idempotent.'),
        fu: 'Whose fault was it? (Mine. Review missed it too, so I added a checklist, but I made the change.)', lvl: 'core' },
      { q: 'Tell me about a mistake you made that reached production.', a: star(
        'I raised the HikariCP connection pool size (the number of database connections each instance keeps open) from 10 to 50 in our Spring Boot order service to fix timeouts. I did not check how many instances we ran.',
        'Restore service and find out why my fix made things worse.',
        'At the next autoscale event (when extra instances start automatically under load), 24 instances × 50 connections exceeded Postgres <code>max_connections</code>, and new connections were refused for 9 minutes. I rolled the setting back. Then I calculated the real budget per instance, added PgBouncer (a connection pooler in front of Postgres) in transaction mode, and put the connection budget in the service\'s README and in a startup check.',
        'Timeouts were really caused by a slow query, which I fixed next. No connection exhaustion since. I learned to treat pool size as a <b>shared resource</b>: the number that matters is instances × pool size.'),
        fu: 'How did you find the real cause of the timeouts?', lvl: 'core' },
      { q: 'Tell me about a time you were wrong about a technical decision.', a: star(
        'A colleague proposed partitioning our 2-billion-row events table by month. I argued that good indexes were enough and partitioning would add complexity.',
        'We agreed to settle it with a test, which I offered to run.',
        'I copied a production-sized snapshot and ran our 90-day retention job both ways. With <code>DELETE</code>, the job took over three hours and left heavy <b>bloat</b> that autovacuum struggled with; dropping a partition took seconds. I posted the results, said plainly that I had been wrong, and credited my colleague.',
        'I wrote the partition migration myself. Retention now runs in under a minute. Lesson: agree on the test before arguing the answer, and look at maintenance costs, not just query speed.'),
        fu: 'What would have convinced you earlier?', lvl: 'core' },
      { q: 'Tell me about a time you changed your mind because of a junior engineer.', a: star(
        'I asked a junior engineer to add retries with exponential backoff to a payment call. She questioned it in the pull request.',
        'Decide whether retries were safe.',
        'Her point was that the provider\'s endpoint was not idempotent, so a timeout followed by a retry could charge twice. I checked the provider docs: she was right. I thanked her in the pull request (PR) thread, we added an idempotency key header the provider supported, and I asked her to present the finding at our weekly review.',
        'No duplicate charges, and she later led the idempotency work on two other endpoints. I learned to ask "is this safe to repeat?" before adding any retry, and to make it easy for juniors to challenge me.'),
        fu: 'How do you make it safe for juniors to disagree with you?', lvl: 'core' },
      { q: 'Tell me about a time you disagreed with your manager and committed anyway.', a: star(
        'Two weeks before a launch, I wanted a hardening sprint for our new pricing service. My manager chose to launch on time behind a feature flag and fix forward.',
        'Make my case once, clearly, then make the decision succeed.',
        'I wrote one page listing the three risks I saw, with the worst case for each, and asked for a revisit point. My manager kept the decision. I then built a <b>kill switch</b> and dashboards for the three risks, wrote the runbook, and took the first on-call week myself.',
        'One of the three risks happened in launch week: wrong prices for one region. The dashboard caught it and the flag turned it off in 4 minutes. We hit the launch date. I learned that my job in a disagreement is to reduce the risk of the chosen plan, not to prove mine.'),
        fu: 'Were you right? When would you not commit?', lvl: 'deep' },
      { q: 'Tell me about a time you disagreed and did not commit.', a: star(
        'A team proposed logging full request bodies in our customer API to debug an integration, with a short deadline. The bodies contained personal data.',
        'Stop a likely data-protection problem without blocking the debugging.',
        'I raised it in the design thread with the specific fields involved and our own data-handling policy. When the team wanted to proceed, I said I could not support it and <b>escalated openly</b> to the security lead, copying the team. I also offered an alternative: log a redacted body using a field allow-list.',
        'The security lead agreed; the redacted logging shipped the same week and solved the integration bug. This is my line: data loss, security, legal or safety risks get escalated in writing, everything else I disagree and commit.'),
        fu: 'How did you keep the relationship with that team?', lvl: 'deep' },
      { q: 'Tell me about a time you took ownership of something outside your remit.', a: star(
        'Our shared continuous integration (CI) pipeline, which builds and tests every change, had become flaky: about one build in five failed for reasons unrelated to the change. It belonged to a platform team that was short-staffed.',
        'I was not the owner, but it was costing every team time. I decided to fix it and hand it back properly.',
        'I tagged failures for two weeks and found three causes: a shared Postgres test container reused across jobs, a Gradle cache race and one test with a fixed port. I fixed the first two with the platform team\'s agreement, quarantined the flaky test, and added a dashboard of failure causes.',
        'Unrelated failures dropped from about 20% to under 2%. The platform team adopted the dashboard. I handed over with a written note rather than becoming the permanent owner.'),
        fu: 'How did you make sure the platform team did not feel you had taken over?', lvl: 'core' },
      { q: 'Tell me about a time you missed a deadline or an estimate.', a: star(
        'I estimated four weeks to move our reporting queries to a read replica. It took nine.',
        'Deliver the migration and keep stakeholders able to plan.',
        'I had not accounted for replication lag: some reports read data written seconds earlier. I told the product manager in week three, not week four, with a new estimate and two options. We chose to route lag-sensitive reports to the primary. I started tracking estimate against actual for my tasks.',
        'Shipped in nine weeks; processor (CPU) load on the primary database fell by about a third. Since then I add a spike (a short, time-boxed investigation) for unknowns and report risk early. My estimate accuracy over the next two quarters was within 25%.'),
        fu: 'What did the delay cost, and who was affected?', lvl: 'core' },
      { q: 'Tell me about a project you led that failed or was cancelled.', a: star(
        'I led a six-month effort to replace our in-house job scheduler with a workflow engine. After four months it was cancelled.',
        'I had to decide whether to push on or recommend stopping.',
        'At month three I saw that migration cost per job was far above my estimate and few teams were asking for it. I wrote an honest status with the numbers and recommended stopping. I proposed keeping the useful part, a retry and alerting layer for the old scheduler, which we shipped in two weeks.',
        'We stopped, and saved about two more months of work for three engineers. My mistake was not validating demand before building. I now start any platform project by finding two teams who will adopt it first.'),
        fu: 'How did your team feel about the cancellation?', lvl: 'deep' },
      { q: 'Tell me about a time you let a teammate or another team down.', a: star(
        'I promised a partner team an API endpoint for their release. I prioritised my own team\'s work and delivered a week late.',
        'Repair the trust and stop it happening again.',
        'I told them as soon as I knew it would be late, apologised without excuses, and gave them a <b>stub</b> with the final contract the same day so they could keep building. I asked my manager to make cross-team commitments visible in our planning board.',
        'They shipped three days late instead of a week. Cross-team items now appear in our sprint planning with an owner. I learned that a promise to another team is a dependency, and dependencies need to be tracked.'),
        fu: 'How do you handle competing commitments now?', lvl: 'core' },
      { q: 'Tell me about an incident another team caused that you helped fix.', a: star(
        'A schema change by another team dropped a column our service read, and our order exports broke at night.',
        'I was on call. Restore the exports, without making it a fight.',
        'I restored the old behaviour with a fallback query and confirmed exports were correct. In the postmortem I described the cause as a <b>missing contract check</b>, not as the other team\'s mistake. I proposed, and helped build, consumer-driven contract tests for the shared schema.',
        'Exports were back within 40 minutes. The contract tests caught two breaking changes in the next quarter before release. The other team asked me to review their next migration.'),
        fu: 'How did you word the postmortem?', lvl: 'deep' },
      { q: 'Looking at your biggest project, what would you do differently?', a: star(
        'I led the move of our checkout service from synchronous calls to an outbox with asynchronous delivery.',
        'Be honest about what I would change, not just what went well.',
        'Three things: I would have built the <b>reconciliation job</b> (comparing orders and delivered events) first, not last, because it would have found two bugs earlier. I would have agreed the latency targets with product in writing before starting. And I would have paired another engineer on the relay code, which only I understood for months.',
        'The project succeeded, but those three choices cost about three weeks and a bus-factor risk (only one person understood a critical part). I now build the check that proves correctness before the feature, and I plan knowledge-sharing from week one.'),
        fu: 'Why did you not do those things at the time?', lvl: 'deep' }
    ],

    code: [
      {
        title: 'YAML: failure story card', lang: 'yaml',
        code: `# failure-stories.yaml - two per type: failure, wrong, disagree, ownership
- id: offset-replay
  type: failure
  year: 2024
  severity: 3                        # 1 trivial .. 5 major harm
  my_mistake: "I renamed group.id while auto.offset.reset=earliest, so the new group had no offsets"
  cost: "~30,000 duplicate emails over 6 minutes"
  contributing_causes:               # blameless wording, no names
    - mine: true
      text: "I did not test the config change against a live group"
    - mine: false
      text: "Review had no checklist for consumer config"
  response:
    detect: "Send-rate dashboard spiked; I noticed in 2 min"
    contain: "Paused the consumer at 6 min"
    tell: "Incident channel, then support and product"
  what_i_changed:                    # systemic, not "be more careful"
    - "Idempotency key per event, checked before send"
    - "CI rule rejecting an unapproved group.id change"
  lesson: "Consumers will see events again; side effects must be idempotent"
  applied_since: "Two planned replays in 2025, zero duplicates"
  follow_ups:
    whose_fault: "Mine. Review missed it too; I fixed the review, but I made the change."
    differently: "Test config changes in staging with a copy of a live group"
    how_do_you_know: "Replay drills; duplicate-send metric stays at zero"`,
        note: 'If <code>what_i_changed</code> only contains habits, look for the guardrail you could have added. If there is none, the lesson must come with a later example.'
      },
      {
        title: 'Python: red-flag linter (the logic behind the widget)', lang: 'python',
        code: `import re

BLAME = [r"\\bthey\\b", r"other team", r"\\bqa\\b", r"management", r"not my fault",
         r"nobody told me", r"had no choice", r"unrealistic deadline", r"their fault"]
MINIMISE = [r"just a (small|minor)", r"only a few", r"technically", r"\\bbarely\\b"]
FAKE = [r"too hard", r"perfectionis", r"care too much", r"too detail"]
OWN = [r"\\bi (made|missed|assumed|chose|forgot|shipped|set|changed)\\b",
       r"my (mistake|change|decision)", r"i should have", r"i was wrong"]
SYSTEMIC = [r"\\b(ci|check|alert|test|runbook|checklist|guardrail|lint)\\b"]
PERSONAL = [r"more careful", r"double.check", r"try harder", r"pay more attention"]

def hits(patterns: list[str], text: str) -> list[str]:
    return [m.group(0) for p in patterns for m in re.finditer(p, text, re.I)]

def lint(story: dict[str, str]) -> list[str]:
    all_text = " ".join(story.values())
    issues = []
    if b := hits(BLAME, all_text):
        issues.append(f"Blame words: {sorted(set(b))} - describe gaps, not people")
    if m := hits(MINIMISE, all_text):
        issues.append(f"Minimising: {sorted(set(m))} - state the cost plainly")
    if hits(FAKE, all_text):
        issues.append("Sounds like a humble-brag, not a failure")
    if not hits(OWN, story.get("what", "")):
        issues.append("No sentence that names your own mistake")
    if not re.search(r"\\d", story.get("cost", "")):
        issues.append("Cost has no number")
    if not hits(SYSTEMIC, story.get("changed", "")):
        issues.append("No systemic change" + (" (only a habit)" if hits(PERSONAL, story.get("changed", "")) else ""))
    if not re.search(r"since|now i|next time|differently", story.get("lesson", ""), re.I):
        issues.append("Lesson not shown as applied since")
    return issues

print(lint({"what": "The deploy failed because QA did not test it.",
            "cost": "just a small outage", "changed": "I am more careful now",
            "lesson": "communication matters"}))`,
        note: 'Regex checks, not language understanding. "They" is sometimes fine; the point is to make you look at every place where someone else is the subject of a failure sentence.'
      },
      {
        title: 'YAML: disagree-and-commit record (kept with the ADR)', lang: 'yaml',
        code: `# adr-0042-pricing-launch.dissent.yaml
decision: "Launch pricing v2 on 2025-03-03 behind a flag; fix forward"
decided_by: "Engineering manager, after design review"
my_position: "Two-week hardening sprint before launch"
evidence_i_gave:
  - "Three untested paths: regional tax, currency rounding, promo stacking"
  - "Worst case: wrong prices shown in one region until noticed"
asked_for:
  revisit_trigger: "Any pricing incident with customer impact > 15 min"
  safeguards: ["kill switch per region", "price-diff dashboard"]
how_i_committed:
  - "Built the per-region kill switch"
  - "Built the dashboard comparing v1 and v2 prices"
  - "Wrote the runbook and took the first on-call week"
outcome:
  incidents: 1
  detail: "Wrong rounding in one region; flag off in 4 minutes"
  launch_date_met: true
  revisit_triggered: false
what_i_learned: "My job is to reduce the risk of the chosen plan"
would_not_commit_if: ["data loss", "security", "legal", "safety"]`,
        note: 'Writing the dissent down once, with a revisit trigger, lets you commit without reopening the argument. In an interview, this file is the outline of your answer.'
      }
    ],

    related: ['behavioural-interviews', 'design-leadership-story', 'conflict-resolution', 'stakeholder-communication', 'incident-management', 'career-motivation-questions']
  });
})();
