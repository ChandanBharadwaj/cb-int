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
      problem: 'Asked "tell me about a failure", a senior engineer offers "I care too much about quality", or a real outage that was "mostly the other team\'s fault". Asked about being wrong, he describes a time he was right but outvoted. The interviewer writes "low self-awareness" or "deflects blame", and that one line can outweigh a strong design round.',
      idea: 'These questions test <b>accountability</b> (do you own your part?), <b>learning</b> (did anything change afterwards?) and <b>judgement</b> (how you weigh disagreement against shipping). Choose a failure that is <b>real but not disqualifying</b>: your mistake, a real cost, contained, fixed, and long enough ago that the lesson has been <b>applied since</b>. Tell it with <b>blameless framing</b>: describe systems and decisions, not culprits, while still saying "I".',
      insight: 'Blameless does not mean responsibility-free. Postmortem culture removes blame from <b>people</b> so the <b>system</b> can be fixed; your story should do the same for others while taking full ownership of <b>your</b> decisions. The level is decided in the follow-up: <b>"what would you do differently?"</b> needs a specific, systemic answer, not "be more careful".',
      numbers: [
        { v: '3', l: 'story types to prepare separately: failure, wrong, disagree-and-commit (rule of thumb)' },
        { v: '2', l: 'stories per type, so a second interviewer never hears the same one (rule of thumb)' },
        { v: '≥ 6 mo', l: 'between the failure and the interview, so the fix has a track record (rule of thumb)' }
      ]
    },

    intro: {
      what: 'Three behavioural questions ask about the moments that went badly: a <b>failure</b>, a time you were <b>wrong</b>, and a time you <b>disagreed</b> with a decision. A fourth asks about <b>ownership</b>: fixing something that was not formally yours. All four check whether you can look at your own work honestly and change how you operate. The general STAR method is on <a href="behavioural-interviews.html">Behavioural Interviews & STAR Stories</a>; this page covers what is different about these four.',
      analogy: {
        icon: '✈️',
        title: 'A pilot\'s incident report',
        text: 'Aviation safety reporting asks pilots to describe what happened, what they did, and what would stop it happening again, without hunting for someone to punish. A good report says "I descended early because the chart was ambiguous; the airline has since changed the chart". It owns the action and fixes the system. Your failure story is the same report, told aloud. The analogy breaks in one place: a pilot\'s report is confidential, and yours is being scored.'
      },
      problem: 'A backend lead caused a 40-minute checkout outage with a config change. In the interview she says the outage happened "because QA did not catch it and the deploy pipeline had no canary". Both facts are true. But the interviewer hears a person who explains failure by pointing at others. <b>How do you tell a real failure honestly, without blaming anyone and without sounding disqualified?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Pick a safe, fake failure',
          text: 'The obvious move: avoid risk. Offer a "weakness" that is really a strength ("I work too hard") or a tiny slip from years ago that cost nothing.',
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
          text: 'The interviewer probes: "what was <b>your</b> mistake?" The fake failure has none, so you reach for an outage and explain it by <b>another team\'s</b> error. Now the notes say "deflects blame". That is a red flag, not a neutral answer.',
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
          text: 'Choose a failure that was <b>really yours</b> and is now fixed. Say what you did, what it cost, how you contained it, and <b>what you changed</b> so it cannot recur. Mention other contributing causes as <b>gaps in the system</b>, never as culprits.',
          scene: {
            nodes: [
              { id: 'q', label: 'Question', sub: '"a time you failed"', kind: 'policy', at: [70, 0] },
              { id: 'you', label: 'You', sub: '"my change caused it"', kind: 'person', at: [350, 0] },
              { id: 'chg', label: 'What I changed', sub: 'guardrail in CI', kind: 'service', at: [350, 110] },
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
        { term: 'Ownership', def: 'Acting on a problem as if it were yours, including outside your formal remit, until it is solved or properly handed over.' },
        { term: 'Blameless framing', def: 'Describing causes as decisions and system gaps rather than as people who should be punished.' },
        { term: 'Contributing cause', def: 'One of several conditions that together allowed a failure; an incident rarely has a single root cause.' },
        { term: 'Disagree and commit', def: 'Stating your objection clearly, then fully supporting the decision once it is made.' },
        { term: 'Systemic fix', def: 'A change to process or tooling (a CI check, an alert) that prevents a mistake regardless of who makes it.' },
        { term: 'Red flag', def: 'An answer pattern that interviewers are trained to note against you, such as blaming others.' },
        { term: 'Disqualifying failure', def: 'A story that raises doubts about integrity or basic judgement, such as hiding an error.' }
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
        '<b>Distance</b>: long enough ago that the fix has a track record; ideally 6 months to 3 years (rule of thumb)',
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
      inputs: [
        { id: 'mins', label: 'Length of your first telling', min: 1, max: 5, step: 0.5, value: 2.5, unit: 'min' },
        { id: 'wpm', label: 'Speaking rate', min: 110, max: 180, step: 5, value: 140, unit: 'wpm' },
        { id: 'fail', label: 'Share spent describing the failure and context', min: 10, max: 80, step: 5, value: 30, unit: '%' },
        { id: 'own', label: 'Share of the cause you claim as yours', min: 0, max: 100, step: 10, value: 70, unit: '%' },
        { id: 'months', label: 'Months since the failure', min: 1, max: 96, value: 18, unit: 'mo' },
        { id: 'sev', label: 'Severity (1 = cost nobody noticed, 5 = major customer harm)', min: 1, max: 5, value: 3 }
      ],
      outputs: [
        { label: 'Total spoken words', f: (v) => Math.round(v.mins * v.wpm) },
        { label: 'Words left for response, change and lesson', fmt: 'raw', f: (v) => { const w = Math.round(v.mins * v.wpm * (100 - v.fail) / 100); return w + (v.fail > 45 ? ' ⚠ the failure crowds out the recovery' : ' ✓'); } },
        { label: 'Ownership reading', fmt: 'raw', f: (v) => v.own < 30 ? '❌ sounds like blame: your part is a minor role' : v.own < 60 ? '⚠ shared: name your own decision first' : v.own < 100 ? '✓ owned, with honest context' : '⚠ 100%: check you are not hiding system gaps' },
        { label: 'Recency reading', fmt: 'raw', f: (v) => v.months < 6 ? '⚠ too fresh: no track record for the fix' : v.months > 60 ? '⚠ old: may read as "nothing since"' : '✓ fix has a track record' },
        { label: 'Signal vs risk', fmt: 'raw', f: (v) => v.sev <= 1 ? '⚠ low signal: too small to show learning' : v.sev >= 5 && v.own >= 60 ? '⚠ high risk: lead with containment and the lasting change' : v.sev >= 2 && v.own >= 60 ? '✓ real but not disqualifying' : '⚠ check ownership first' },
        { label: 'Story score (rule of thumb)', fmt: 'raw', f: (v) => { const own = v.own >= 60 && v.own < 100 ? 1 : v.own >= 30 ? 0.6 : 0.2; const rec = v.months >= 6 && v.months <= 60 ? 1 : 0.6; const sev = [0, 0.4, 0.8, 1, 0.9, 0.6][v.sev]; const bal = v.fail <= 45 ? 1 : 0.6; return Math.round(100 * own * rec * sev * bal) + ' / 100'; } }
      ],
      note: 'A heuristic for choosing and shaping a failure story, not a validated model. Words left is <code>minutes × wpm × (1 − failure share)</code>. The thresholds (60% ownership, 6–60 months, under 45% on the failure) are <em>rules of thumb</em> from the reasoning on this page: an answer must leave room for what you did and changed. A severity-5 failure can still be a good story if you owned it, but it needs the strongest change and lesson.'
    },

    api: [
      { m: 'DOC', p: 'Failure story card', d: 'Five bullets: <b>my mistake</b> in one sentence, the <b>cost</b> with a number, the <b>response</b> (detect, contain, communicate), <b>what I changed</b>, and the <b>lesson applied since</b> with one example.' },
      { m: 'DOC', p: '"Differently" sheet', d: 'For each story: the one decision you would make differently, the <b>signal you missed</b> at the time, and what you now do earlier. Specific and technical, never "communicate more".' },
      { m: 'DOC', p: 'The postmortem you wrote', d: 'If the failure had an incident review, re-read it before the interview. Its timeline and action items give you exact numbers and show blameless framing in your own words.' },
      { m: 'ADR', p: 'Dissent record', d: 'For disagree-and-commit stories: where you wrote your objection (an RFC comment, an ADR "alternatives" section), the <b>revisit trigger</b> you asked for, and what happened.' },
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
        id: 'real', title: 'A real failure, owned and fixed', tone: 'ok',
        steps: [
          { text: 'The interviewer is assigned <b>ownership and learning</b> and asks: "Tell me about a time you made a mistake that affected customers."', flow: ['sig>int', 'int>q', 'q>you'], badges: { q: 'failure' } },
          { text: 'You choose a story from 2024: <b>your</b> Kafka consumer change reset offsets and replayed two days of events, sending duplicate emails.', flow: ['you>pick', 'pick>own'], badges: { own: '"my change"' } },
          { text: 'You state the cost in one line, about 30,000 duplicate emails, then the response: paused the consumer in 6 minutes, told support, wrote the apology copy with product.', flow: ['own>fix'], ok: ['fix'], badges: { fix: ['6 min to stop', 'ok'] } },
          { text: 'What you changed: an <b>idempotency key</b> on every send and a CI check on consumer config. The lesson: replays are normal, so effects must be idempotent.', flow: ['fix>change', 'change>lesson'], ok: ['change', 'lesson'], badges: { change: ['systemic', 'ok'] } },
          { text: 'Follow-up: "whose fault was it?" "Mine. Review missed it too, so I added a config checklist, but I wrote the change." The rubric records strong ownership.', flow: ['lesson>probe', 'probe>flags', 'flags>rubric'], ok: ['rubric'], badges: { flags: ['none', 'ok'] }, tone: 'ok' }
        ]
      },
      {
        id: 'blame', title: 'The blame story', tone: 'err',
        steps: [
          { text: 'Same question. You tell a real outage, but open with "QA did not catch it, and the platform team had no canary".', flow: ['q>you', 'you>pick', 'pick>own'], warn: ['own'], badges: { own: ['others first', 'warn'] } },
          { text: 'Your own part, a config change you shipped on Friday, comes at the end and as a side note. The interviewer hears an <b>explanation by other people</b>.', flow: ['own>fix'], err: ['own'], badges: { own: ['deflects', 'err'] } },
          { text: 'No change you made: "they added a canary afterwards". Nothing in the story shows <b>you</b> learned anything.', flow: ['fix>change', 'change>lesson'], err: ['change', 'lesson'], badges: { change: ['not mine', 'err'] } },
          { text: 'The red-flag check fires. The note reads "attributes failure to others". In the debrief this note is hard to outweigh.', flow: ['lesson>probe', 'probe>flags', 'flags>rubric', 'rubric>debrief'], err: ['flags', 'debrief'], badges: { flags: ['blame', 'err'], debrief: ['concern', 'err'] }, tone: 'err' }
        ]
      },
      {
        id: 'wrong', title: '"A time you were wrong"', tone: 'ok',
        steps: [
          { text: 'Question: "Tell me about a time you were <b>wrong</b> about a technical decision." The signal is whether evidence can change your mind.', flow: ['int>q', 'q>you'], badges: { q: 'wrong' } },
          { text: 'You argued against partitioning the events table, sure that indexes were enough. A colleague disagreed.', flow: ['you>pick', 'pick>own'], badges: { own: '"I was sure"' } },
          { text: 'You ran the test you had proposed to prove your point: on a production-sized copy, retention deletes took hours and <b>bloated</b> the table. Partition drops took seconds. The data said you were wrong.', flow: ['own>fix'], ok: ['fix'], badges: { fix: ['evidence', 'ok'] } },
          { text: 'You said so in the design channel, credited your colleague, and wrote the partition migration yourself. Lesson: agree on the <b>test</b> before arguing the answer.', flow: ['fix>change', 'change>lesson', 'lesson>probe'], ok: ['change', 'lesson'], tone: 'ok' }
        ]
      },
      {
        id: 'commit', title: 'Disagree and commit, under deadline', tone: 'warn',
        steps: [
          { text: 'A bar raiser asks: "Tell me about a time you disagreed with your manager." Three probes will follow. This is the <b>pressure</b> test.', flow: ['int>q', 'q>you'], badges: { q: 'disagree', int: 'bar raiser' } },
          { text: 'You wanted a two-week hardening sprint before launch; your manager chose to ship with a feature flag and fix forward. You wrote one page with the risk and a number.', flow: ['you>pick', 'pick>own'], badges: { own: 'objected once' } },
          { text: 'Probe 1: "Did you agree in the end?" "No. But I <b>committed</b>: I built the kill switch and the dashboards, and I took the first on-call week."', flow: ['own>fix', 'fix>change'], ok: ['fix'], badges: { fix: ['committed', 'ok'] } },
          { text: 'Probe 2: "Were you right?" Answer honestly: one incident in launch week, caught by your dashboard and disabled in 4 minutes. Partly right, and the plan worked.', flow: ['change>lesson', 'lesson>probe'], warn: ['probe'], badges: { probe: 'were you right?' } },
          { text: 'Probe 3: "When would you <b>not</b> commit?" Have the line ready: data loss, security, legal or safety. Then you escalate, in writing.', flow: ['probe>flags', 'flags>rubric'], ok: ['rubric'], badges: { rubric: ['judgement', 'ok'] }, tone: 'ok' }
        ]
      },
      {
        id: 'fake', title: 'The fake failure', tone: 'err',
        steps: [
          { text: 'You answer "my biggest failure is that I hold myself to very high standards".', flow: ['q>you', 'you>pick'], err: ['pick'], badges: { pick: ['fake', 'err'] } },
          { text: 'The interviewer asks for a <b>specific</b> time. You have none ready, so the answer becomes general and evasive.', flow: ['pick>own', 'lesson>probe'], err: ['own'], badges: { probe: 'specific time?' } },
          { text: 'The note reads "could not give a genuine failure". It suggests low self-awareness, or a story being hidden.', flow: ['probe>flags', 'flags>rubric'], err: ['flags', 'rubric'], badges: { flags: ['evasive', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'One answer to "tell me about a time you failed", built from four choices. Meter values are <em>illustrative</em>: they follow the reasoning on this page, not a study.',
      controls: [
        { id: 'pick', label: 'Which failure you pick', type: 'seg', value: 'real', options: [
          { v: 'fake', l: 'Humble-brag' }, { v: 'tiny', l: 'Trivial slip' }, { v: 'real', l: 'Real, contained, fixed' }, { v: 'fatal', l: 'Hidden or repeated' }] },
        { id: 'blame', label: 'Whose fault you say it was', type: 'seg', value: 'self', options: [
          { v: 'self', l: 'Mine, gaps named' }, { v: 'shared', l: '"Partly mine"' }, { v: 'others', l: 'Others\' fault' }] },
        { id: 'change', label: 'What changed afterwards', type: 'seg', value: 'system', options: [
          { v: 'none', l: 'Nothing said' }, { v: 'personal', l: '"I\'m more careful"' }, { v: 'system', l: 'Guardrail I built' }] },
        { id: 'lesson', label: 'The "what would you do differently?" answer', type: 'seg', value: 'applied', options: [
          { v: 'none', l: 'Not prepared' }, { v: 'generic', l: '"Communicate more"' }, { v: 'applied', l: 'Specific, used since' }] }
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
        if (s.pick === 'fake') verdict = '❌ <b>Not a failure.</b> Interviewers read this as evasive; pick a real one.';
        else if (s.pick === 'fatal') verdict = '❌ <b>Disqualifying story.</b> Honest, but it raises a doubt you do not need to raise. Choose another.';
        else if (s.blame === 'others') verdict = '❌ <b>Red flag: deflects blame.</b> The failure is real, but the story is about other people.';
        else if (s.pick === 'real' && s.blame === 'self' && s.change === 'system' && s.lesson === 'applied') verdict = '✅ <b>Strong answer.</b> Real cost, owned, contained, fixed in the system, and a lesson with a track record.';
        else if (s.change === 'none' || s.lesson === 'none') verdict = '⚠ <b>No visible learning.</b> Add what you changed and what you would do differently.';
        else if (s.pick === 'tiny') verdict = '👍 <b>Clean but low stakes.</b> Fine as a backup; lead with a bigger failure.';
        else verdict = '👍 <b>Workable.</b> Tighten the weakest choice in the notes.';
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
      caption: 'Choose the question type, then type a draft into the five boxes or load an example. The checker looks for <b>blame phrases</b> and <b>minimising words</b>, an explicit statement of <b>your own mistake</b>, a <b>cost with a number</b>, a <b>systemic change</b> rather than "be more careful", and a <b>lesson applied since</b>. Each type adds its own check (evidence that changed your mind; raising the concern and then committing; why the problem was not yours). These are word-pattern checks, so treat them as prompts to edit, not a grade.'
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
        ['Disagree and commit vs escalate', '<b>Commit</b>: speed, trust, team cohesion', '<b>Escalate</b>: needed for data loss, security, legal or safety risks', 'Commit on reversible and judgement calls. Escalate, in writing and openly, when the harm is serious and irreversible'],
        ['Recency', '<b>Recent</b> (under 6 months): vivid, but the fix has no track record', '<b>Older</b> (1–3 years): proven fix, still relevant', 'Older, unless the recent one is clearly the best story and the fix is already in place (rule of thumb)']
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
        'I changed the consumer group configuration of our notification service to speed up a backlog. My change reset offsets to the earliest position and replayed two days of order events.',
        'Stop the damage, then make replays harmless.',
        'I saw the send rate spike on the dashboard, paused the consumer within six minutes and told support and product in the incident channel. I wrote the customer apology copy with product. Afterwards I added an <b>idempotency key</b> (event id) checked against a Postgres table before every send, and a CI check that rejects <code>auto.offset.reset=earliest</code> on existing groups.',
        'About 30,000 duplicate emails went out; that was the cost. In the following year we replayed topics twice on purpose with no duplicates. The lesson I apply since: consumers will see events again, so every side effect must be idempotent.'),
        fu: 'Whose fault was it? (Mine. Review missed it too, so I added a checklist, but I made the change.)', lvl: 'core' },
      { q: 'Tell me about a mistake you made that reached production.', a: star(
        'I raised the HikariCP pool size from 10 to 50 in our Spring Boot order service to fix timeouts, without checking how many instances we ran.',
        'Restore service and find out why my fix made things worse.',
        'At the next autoscale event, 24 instances × 50 connections exceeded Postgres <code>max_connections</code> and new connections were refused for 9 minutes. I rolled the setting back, then calculated the real budget per instance, added PgBouncer in transaction mode and put the connection budget in the service\'s README and a startup check.',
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
        'Her point was that the provider\'s endpoint was not idempotent, so a timeout followed by a retry could charge twice. I checked the provider docs: she was right. I thanked her in the PR thread, we added an idempotency key header the provider supported, and I asked her to present the finding at our weekly review.',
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
        'Our shared CI pipeline had become flaky: about one build in five failed for reasons unrelated to the change. It belonged to a platform team that was short-staffed.',
        'I was not the owner, but it was costing every team time. I decided to fix it and hand it back properly.',
        'I tagged failures for two weeks and found three causes: a shared Postgres test container reused across jobs, a Gradle cache race and one test with a fixed port. I fixed the first two with the platform team\'s agreement, quarantined the flaky test, and added a dashboard of failure causes.',
        'Unrelated failures dropped from about 20% to under 2%. The platform team adopted the dashboard. I handed over with a written note rather than becoming the permanent owner.'),
        fu: 'How did you make sure the platform team did not feel you had taken over?', lvl: 'core' },
      { q: 'Tell me about a time you missed a deadline or an estimate.', a: star(
        'I estimated four weeks to move our reporting queries to a read replica. It took nine.',
        'Deliver the migration and keep stakeholders able to plan.',
        'I had not accounted for replication lag: some reports read data written seconds earlier. I told the product manager in week three, not week four, with a new estimate and two options. We chose to route lag-sensitive reports to the primary. I started tracking estimate against actual for my tasks.',
        'Shipped in nine weeks; primary CPU fell by about a third. Since then I add a spike for unknowns and report risk early. My estimate accuracy over the next two quarters was within 25%.'),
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
        'The project succeeded, but those three choices cost about three weeks and a bus-factor risk. I now build the check that proves correctness before the feature, and I plan knowledge-sharing from week one.'),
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
  my_mistake: "I set auto.offset.reset=earliest on an existing group"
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
    - "CI rule rejecting offset reset on existing groups"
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
