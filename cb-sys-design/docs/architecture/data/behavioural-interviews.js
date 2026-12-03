(function () {
  const ILL = '<em>Illustrative outline with made-up numbers. Replace every detail with your own.</em><br>';
  const star = (s, t, a, r) => ILL + '<b>Situation</b>: ' + s + ' <b>Task</b>: ' + t + ' <b>Action</b>: ' + a + ' <b>Result</b>: ' + r;

  SD.register({
    slug: 'behavioural-interviews',
    domain: 9,
    title: 'Behavioural Interviews & STAR Stories',
    examples: 'STAR, Amazon Leadership Principles, Google',
    tagline: 'Turn your real work into <b>8–10 short stories</b>. Tell each one as <b>Situation, Task, Action, Result</b>, say <b>"I"</b>, end on a <b>number</b>, and be ready for three follow-up questions.',
    tldr: {
      problem: 'A strong engineer is asked "tell me about a time you disagreed with someone". She gives four minutes of project background, says "we" throughout, and stops without saying how it ended. The interviewer has nothing to write down. The feedback says "could not assess ownership", and the offer comes in one job level lower, or not at all.',
      idea: 'A <b>behavioural interview</b> asks about things you really did, because past behaviour is the best available evidence of how you work. It is a <b>structured interview</b>: the interviewer has a fixed list of <b>signals</b> to look for (ownership, handling conflict, judgement, impact) and a written scale, called a <b>rubric</b>, for rating each one. Prepare a <b>story bank</b> of 8–10 real stories, tag each with the kinds of question it can answer, and tell each one in <b>STAR</b> order: <b>S</b>ituation (the background), <b>T</b>ask (what you had to achieve), <b>A</b>ction (what you did), <b>R</b>esult (what changed). Take about two to three minutes and spend most of it on <b>your actions</b>.',
      insight: 'The interviewer is not judging how entertaining the story is. They are <b>collecting evidence for a written report</b> that other people read in a decision meeting (the debrief). Make the evidence easy to copy down: what <b>you</b> did, why you chose it, what changed, and by how much. The follow-up questions are where your job level is decided, so prepare the second and third layer of every story.',
      numbers: [
        { v: '16', l: 'Amazon Leadership Principles, each a source of behavioural questions (Amazon, current list)' },
        { v: '8–10', l: 'stories in a bank that covers the common question families (rule of thumb)' },
        { v: '2–3 min', l: 'for the first telling of a story, before follow-ups (rule of thumb)' }
      ]
    },

    intro: {
      what: 'Most interview rounds test what you <b>know</b>: coding, system design. One round tests how you <b>work with people and problems</b>. This is the <b>behavioural interview</b>. Its questions start with "Tell me about a time when…" and ask for something you <b>actually did</b>. The reasoning: what you did in a real situation is better evidence than your opinion about what you would do.<br><br>The interviewer is not chatting. They have been given a short list of <b>signals</b> to find. A signal is a piece of evidence for a skill, such as "fixed a problem nobody asked them to fix" (ownership) or "resolved a disagreement with data" (conflict). They also have a <b>rubric</b>: a written scale that says what a weak, mixed and strong answer looks like for each skill. After the interview they write down what you said under each heading.<br><br>Those written notes go to a meeting called the <b>debrief</b>, where all the interviewers compare notes and decide two things: hire or not, and at which <b>level</b> (for example senior or staff engineer). The people in that meeting only have the notes. If a skill has no evidence written under it, it counts as not shown.<br><br><b>STAR</b> is an order for telling a story so that the notes are easy to take. <b>S</b>ituation: the background, in two sentences. <b>T</b>ask: what you had to achieve and your role, in one sentence. <b>A</b>ction: what <b>you</b> did and why, step by step. This is about half the answer. <b>R</b>esult: what changed, with a number before and after, plus one line on what you learned.<br><br>You cannot build such a story on the spot. So you prepare a <b>story bank</b>: 8–10 real stories from your work, each labelled with the kinds of question (the <b>question families</b>: ownership, conflict, failure and so on) that it can answer. In the interview you pick the story that fits, tell it in two to three minutes, and keep the details ready for follow-up questions.<br><br>This matters because a good engineer with unprepared stories is often rated lower than a weaker engineer whose stories are clear. The interview measures the evidence you give, not the work you did.',
      analogy: {
        icon: '🧾',
        title: 'An expense claim, not a holiday story',
        text: 'When you claim expenses, the finance team does not want the story of your trip. They want receipts they can file under fixed headings. A behavioural interviewer is the same: they have headings (ownership, conflict, impact) and need a "receipt" for each one, in the form of a specific thing you did and its result. The analogy breaks down in one place: a good interviewer also asks follow-up questions to check that the receipt is real.'
      },
      problem: 'A senior backend engineer has ten years of good work. The interviewer asks: "Tell me about a time you failed." She answers: "We had a migration that went badly, but we fixed it and learned a lot."<br><br>Every word is true, and the interviewer can score none of it. <b>No situation</b>: which migration, and what was at stake? <b>No personal action</b>: "we fixed it" does not say what she did. <b>No result</b>: how badly, for how long, and what changed afterwards?<br><br>Compare the same event told with the missing parts: "I created an index on a table of about 400 million rows without the <code>CONCURRENTLY</code> option. Writes were blocked for 11 minutes. I cancelled the statement, wrote the postmortem, and added an automatic check that rejects that kind of migration." Now the interviewer can write down a mistake she owned, a cost, and a lasting fix.<br><br>The question this page answers is: <b>how do I turn my real experience into evidence an interviewer can score?</b>',
      story: [
        {
          stage: 'naive',
          title: 'Improvise from memory',
          text: 'The obvious plan: you know your own career, so you will think of an example when the question comes. You prepare the technical rounds and leave this one to conversation. <b>This works until the question is one you have not thought about</b>, and under pressure that is most of them.',
          scene: {
            nodes: [
              { id: 'int', label: 'Interviewer', sub: '"Tell me about…"', kind: 'person', at: [70, 0] },
              { id: 'you', label: 'You', sub: 'think on the spot', kind: 'person', at: [350, 0] },
              { id: 'ans', label: 'Answer', sub: 'improvised', kind: 'compute', at: [210, 110] }
            ],
            edges: [{ from: 'int', to: 'you' }, { from: 'you', to: 'ans' }, { from: 'ans', to: 'int' }],
            flow: ['int>you', 'you>ans', 'ans>int']
          }
        },
        {
          stage: 'breaks',
          title: 'Long background, "we", no result',
          text: 'Under pressure you pick the first project that comes to mind. You spend three minutes on <b>background</b>, describe what <b>the team</b> did, and run out of time before the result. <b>This is the problem:</b> the interviewer needs "what did this person do, and what changed?" for the rubric (the rating scale), and your answer contains neither. Their notes stay empty, and empty notes count as a weak answer.',
          scene: {
            nodes: [
              { id: 'int', label: 'Interviewer', sub: 'needs evidence', kind: 'person', at: [70, 0] },
              { id: 'you', label: 'You', sub: '"so basically we…"', kind: 'person', at: [350, 0] },
              { id: 'ans', label: 'Answer', sub: '4 min of context', kind: 'compute', at: [210, 110] },
              { id: 'rub', label: 'Rubric', sub: 'ownership: ?', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'int', to: 'you' }, { from: 'you', to: 'ans' }, { from: 'ans', to: 'rub' }],
            flow: ['int>you', 'you>ans', 'ans>rub'],
            warn: ['ans'], err: ['rub'],
            badges: { ans: ['no "I", no result', 'warn'], rub: ['no signal', 'err'] }
          }
        },
        {
          stage: 'fix',
          title: 'A story bank, told as STAR',
          text: 'Before the interview you write down <b>8–10 real stories</b> and label each with the question families it answers. In the room you pick one, tell it in STAR order (Situation, Task, Action, Result) in under three minutes, say <b>"I"</b>, and finish with a <b>measured result</b>. <b>This is the fix because</b> every part of the answer lands under a heading on the interviewer\'s form. Choose a different structure only when the question is not about your past: for a "what would you do if…" question, give your reasoning first.',
          scene: {
            nodes: [
              { id: 'int', label: 'Interviewer', sub: '"Tell me about…"', kind: 'person', at: [70, 0] },
              { id: 'you', label: 'You', sub: 'pick a story', kind: 'person', at: [350, 0] },
              { id: 'bank', label: 'Story bank', sub: '8–10 stories', kind: 'store', at: [350, 110] },
              { id: 'ans', label: 'STAR answer', sub: 'I did · result', kind: 'compute', at: [210, 110] },
              { id: 'rub', label: 'Rubric', sub: 'ownership: strong', kind: 'policy', at: [210, 220] }
            ],
            edges: [{ from: 'int', to: 'you' }, { from: 'bank', to: 'you' }, { from: 'you', to: 'ans' }, { from: 'ans', to: 'rub' }],
            flow: ['int>you', 'bank>you', 'you>ans', 'ans>rub'],
            ok: ['ans', 'rub'],
            badges: { rub: ['evidence', 'ok'] }
          }
        }
      ],
      usedBy: ['Amazon (Leadership Principles, STAR)', 'Google (structured interviewing)', 'US federal hiring: Office of Personnel Management (OPM) structured interviews', 'Most large tech companies\' "behavioural" or "values" round', 'Engineering-manager and staff-engineer loops'],
      whenToUse: [
        'Any question that starts <b>"Tell me about a time…"</b>, "Give me an example of…" or "Describe a situation where…"',
        'Values or principles rounds, hiring-manager rounds and the <b>bar raiser</b> style interview (an interviewer from another team who checks that the hiring standard is kept)',
        'Promotion packets and self-reviews: the same stories, written down'
      ],
      whenNot: [
        'A <b>hypothetical</b> question ("what would you do if…"): answer with your reasoning first, then offer a real example',
        'A full walk-through of one system you built: use the longer structure in <a href="design-leadership-story.html">Telling the Story of a Design You Led</a>',
        'Explaining a decision to an executive at work: lead with the answer, as in <a href="stakeholder-communication.html">Stakeholder Communication</a>'
      ],
      glossary: [
        { term: 'Behavioural question', def: 'A question about something you did in the past ("Tell me about a time…"), used as evidence of how you work.' },
        { term: 'Hypothetical (situational) question', def: 'A question about what you would do in an invented situation ("What would you do if…"). It asks for reasoning, not a past event.' },
        { term: 'STAR', def: 'Situation, Task, Action, Result: the order in which to tell a story. Background, your goal, what you did, what changed.' },
        { term: 'Structured interview', def: 'An interview where every candidate gets planned questions and every answer is rated on the same written scale.' },
        { term: 'Signal', def: 'A piece of evidence for or against a skill, such as "took ownership without being asked".' },
        { term: 'Competency', def: 'A skill the company rates, such as ownership, handling conflict or judgement. Each has its own line on the interviewer\'s form.' },
        { term: 'Rubric', def: 'The written scale an interviewer uses to rate an answer for each competency.' },
        { term: 'Story bank', def: 'Your prepared list of 8–10 real stories, each tagged with the questions it can answer.' },
        { term: 'Question family', def: 'A group of questions that test the same thing: ownership, conflict, failure, ambiguity (unclear requirements), influence, mentoring, pressure, disagree-and-commit.' },
        { term: 'Follow-up (probe)', def: 'A question the interviewer asks after your story to test depth and honesty: "why that option?", "what was your part?".' },
        { term: 'Loop', def: 'All the interview rounds for one job at one company, often four to six in a day.' },
        { term: 'Levelling', def: 'Deciding which job level (mid, senior, staff…) your evidence supports. Being placed one level lower than you applied for is called a down-level.' },
        { term: 'Scope', def: 'How many people the story affected: only your own task, your team, or several teams. Wider scope supports a higher level.' },
        { term: 'Debrief', def: 'The meeting where interviewers compare written feedback and decide.' },
        { term: 'Leadership Principles (LPs)', def: 'Amazon\'s published list of 16 values, such as Ownership and Dive Deep. Its interviewers ask behavioural questions tied to them.' },
        { term: 'Bar raiser', def: 'At Amazon, an interviewer from a different team who joins the loop as an objective third party.' }
      ]
    },

    requirements: {
      functional: [
        '<b>One story, one point.</b> Pick the story that best shows the signal asked for, and say which one it is in your first sentence',
        '<b>STAR order</b>: short Situation, one-sentence Task, long Action, measured Result. Add one line on what you learned',
        '<b>Say "I".</b> Credit the team once, then describe your own decisions and your own work',
        '<b>End on a result with a number</b>: latency, error rate, weeks saved, incidents, cost, adoption. A before and an after',
        '<b>Real and recent.</b> True stories from the last 3–5 years survive follow-up questions. Invented ones do not',
        '<b>Cover the families</b>: ownership, conflict, failure, ambiguity, influence, mentoring, pressure, disagree-and-commit'
      ],
      nonFunctional: [
        '<b>Length</b>: first telling in 2–3 minutes, roughly 300–400 spoken words (rule of thumb)',
        '<b>Balance</b>: Situation + Task under about 25% of the time, Action about half or more (rule of thumb)',
        '<b>Coverage</b>: every question family has at least two stories, so you never repeat one in the same loop',
        '<b>Depth</b>: each story survives three follow-ups: "why that option?", "what exactly did you do?", "what would you change?"',
        '<b>Level fit</b>: senior stories show a team-sized problem; staff stories show several teams and no direct authority',
        '<b>Honesty</b>: one real failure where the mistake was yours, with the cost stated plainly'
      ],
      outOfScope: [
        '<b>The "we" answer</b>: the interviewer cannot tell what you did, so they score nothing',
        '<b>The humble-brag failure</b>: "I work too hard" or a failure that was really someone else\'s fault',
        '<b>The rambling Situation</b>: three minutes of architecture and org chart before anything happens',
        '<b>The memorised script</b>: recited word for word, it falls apart at the first follow-up',
        '<b>Inventing or inflating</b>: claiming a decision you did not make. Depth probes find the edge quickly'
      ]
    },

    calculator: {
      intro: 'This models your preparation, not the interview itself. A <b>story bank</b> is your list of prepared stories. A <b>question family</b> is a group of questions that test the same thing, such as ownership or conflict. The <b>loop</b> is the full set of interview rounds at one company. The first two results tell you whether you have <b>enough stories</b>: at least 2 per family, and no story told more than once. The rest tell you whether <b>one answer has the right length and shape</b>. Start with the defaults, which are healthy. Then lower the stories to 3 and watch the first two results turn into warnings. Then raise the answer length to 5 minutes and watch the time for follow-ups reach zero.',
      inputs: [
        { id: 'stories', label: 'Stories in your bank', help: 'How many real stories you have prepared. More is better, up to about 10; beyond that they get hard to rehearse.', min: 2, max: 14, value: 8 },
        { id: 'tags', label: 'Question families each story can answer (average)', help: 'A good story fits more than one kind of question. For example, a story about an unowned batch job can answer both "ownership" and "ambiguity". 2 is typical.', min: 1, max: 4, step: 0.5, value: 2 },
        { id: 'fams', label: 'Question families to cover', help: 'How many kinds of question you expect. This page lists 8: ownership, conflict, failure, ambiguity, influence, mentoring, pressure, disagree-and-commit.', min: 4, max: 12, value: 8 },
        { id: 'qs', label: 'Behavioural questions across the whole loop', help: 'The total number of "tell me about a time" questions you expect from all interviewers in the day.', min: 3, max: 20, value: 10 },
        { id: 'mins', label: 'Length of one answer', help: 'How long your first telling takes, before any follow-up question. Aim for 2 to 3 minutes.', min: 1, max: 6, step: 0.5, value: 2.5, unit: 'min' },
        { id: 'wpm', label: 'Speaking speed (words per minute)', help: 'How fast you talk. 130–150 words a minute is a common estimate for conversation.', min: 110, max: 180, step: 5, value: 140, unit: 'wpm' }
      ],
      outputs: [
        { label: 'Stories per question family (average)', help: 'How many of your stories fit each kind of question. Higher is better. 2 or more means you always have a choice; under 1 means some questions have no story.', fmt: 'raw', f: (v) => { const x = v.stories * v.tags / v.fams; return x.toFixed(1) + (x < 1 ? ' ❌ gaps certain' : x < 2 ? ' ⚠ thin: one bad fit and you repeat' : ' ✓ a choice for every question'); } },
        { label: 'Times a story is reused in the loop (average)', help: 'Lower is better. 1 or less means each interviewer can hear a new story. Above 1 you must repeat stories, and the interviewers compare notes.', fmt: 'raw', f: (v) => { const x = v.qs / v.stories; return x.toFixed(1) + '×' + (x > 1.5 ? ' ⚠ interviewers compare notes' : x > 1 ? ' (some repeats)' : ' ✓ no repeats needed'); } },
        { label: 'Words in one answer', help: 'Answer length times speaking speed. Use it as the size limit when you write the story down.', f: (v) => Math.round(v.mins * v.wpm) },
        { label: 'Words for Situation / Task / Action / Result (15 / 10 / 55 / 20%)', help: 'The answer split into its four STAR parts. Action gets more than half because your actions are the evidence.', fmt: 'raw', f: (v) => { const w = v.mins * v.wpm; return [0.15, 0.10, 0.55, 0.20].map((p) => Math.round(w * p)).join(' / '); } },
        { label: 'Time left for follow-ups in a 5-minute question slot', help: 'Higher is better. Follow-up questions are where depth is tested, so an answer that fills the whole slot leaves no room to show it.', fmt: 'raw', f: (v) => { const x = 5 - v.mins; return x <= 0 ? '0 min ❌ no room to probe' : x.toFixed(1) + ' min' + (x < 1.5 ? ' ⚠ tight' : ' ✓'); } },
        { label: 'Rehearsal time: every story aloud 3 times', help: 'The practice time to plan for: stories times answer length times 3.', fmt: 'raw', f: (v) => Math.round(v.stories * v.mins * 3) + ' min' }
      ],
      note: '<b>How the numbers are worked out.</b> Stories per family is <code>stories × families each story answers ÷ families to cover</code>. Reuse is <code>questions ÷ stories</code>. Words is <code>minutes × words per minute</code>, then split 15 / 10 / 55 / 20% over Situation, Task, Action and Result. This is a coverage model, not a law. The split and the 5-minute slot are <em>rules of thumb</em>; some companies allow longer answers. A speaking speed of 130–150 words a minute is a common conversational <em>estimate</em>. <b>What to notice:</b> under 2 stories per family, one awkward question forces a repeat. Interviewers write down what you said and compare notes, so the same story told three times gives one piece of evidence, not three.'
    },

    api: [
      { m: 'DOC', p: 'Work log ("brag document")', d: 'A running list you keep while employed: what you shipped, decisions you made, numbers before and after, people you helped. The raw material for every story. Start it today; memory loses the numbers first.' },
      { m: 'DOC', p: 'Story bank (8–10 rows)', d: 'One row per story: a short title, the <b>question families</b> it answers, the principle it shows, the headline result, the year, and your role. One page, so you can scan it before a call.' },
      { m: 'DOC', p: 'Story card (one per story)', d: 'S, T, A, R in bullet points, not sentences. Three to five <b>actions that start with "I"</b>. The numbers. What you learned. Bullets keep it natural; a script sounds recited.' },
      { m: 'DOC', p: 'Follow-up sheet', d: 'For each story, your answers to: why this option and not another, who disagreed, what you would do differently, what happened six months later, how you measured the result.' },
      { m: 'POLICY', p: 'Company principle map', d: 'For a company with published principles, a table of principle → your two best stories. For Amazon, all 16 Leadership Principles. Read the company\'s own wording, not a summary.' },
      { m: 'DOC', p: 'Interview log', d: 'After each interview: which questions came up, which story you used, which follow-up surprised you. Fixes the bank for the next loop.' }
    ],
    dataModel: [
      { name: 'story', store: 'Story bank (a spreadsheet or a Postgres table)', fields: [['story_id', 'text', 'pk'], ['title', 'text'], ['year', 'int', 'idx'], ['my_role', 'text'], ['scope', 'self | team | multi_team | org', 'idx'], ['result_metric', 'text'], ['result_before', 'text'], ['result_after', 'text'], ['learned', 'text']], note: '<code>scope</code> is what levelling looks at. A bank where every story has scope <i>self</i> reads as mid-level, however good the stories are.' },
      { name: 'story_family', store: 'Story bank', fields: [['story_id', 'text', 'pk'], ['family', 'text', 'pk'], ['fit', '1 = primary, 2 = backup']], note: 'The coverage matrix. A family with no primary story is a gap to fill before the interview.' },
      { name: 'follow_up', store: 'Story bank', fields: [['story_id', 'text', 'fk'], ['question', 'text'], ['answer_bullets', 'text'], ['number_ready', 'bool']], note: 'Three to five rows per story. <code>number_ready = false</code> means go and look the number up, or decide how you will say "roughly".' },
      { name: 'interview_log', store: 'Your notes', fields: [['company', 'text', 'pk'], ['round', 'text', 'pk'], ['question', 'text'], ['story_id', 'text', 'fk'], ['went_well', 'bool'], ['surprise', 'text']], note: 'Tracks which story each interviewer has already heard, so you do not repeat it later in the same loop.' }
    ],

    architecture: {
      title: 'From your work log to a level decision',
      nodes: [
        { id: 'principles', label: 'Company principles', sub: 'e.g. 16 Amazon LPs', kind: 'policy', wide: [290, 40], tall: [210, 0], tip: 'Published values or principles. Interviewers are often assigned two or three each and ask questions that map to them.' },
        { id: 'int', label: 'Interviewer', sub: 'assigned signals', kind: 'person', wide: [480, 40], tall: [350, 0], tip: 'Has a list of competencies to cover and a form to fill in. Usually 45–60 minutes and four to six questions.' },
        { id: 'worklog', label: 'Work log', sub: 'what you did + numbers', kind: 'store', wide: [100, 150], tall: [70, 0], tip: 'Your running record of shipped work, decisions and metrics. The source of true, specific stories.' },
        { id: 'bank', label: 'Story bank', sub: '8–10 tagged stories', kind: 'store', wide: [290, 150], tall: [70, 105], tip: 'Each story tagged with the question families and principles it can answer, plus its headline number.' },
        { id: 'q', label: 'Question', sub: '"Tell me about a time…"', kind: 'policy', wide: [480, 150], tall: [350, 105], tip: 'A behavioural question aimed at one signal: ownership, conflict, failure, ambiguity, influence…' },
        { id: 'probe', label: 'Follow-ups', sub: 'why · how · what else', kind: 'policy', wide: [670, 150], tall: [350, 315], tip: 'Probes that test depth and honesty: "why that option?", "what was your part?", "what would you change?".' },
        { id: 'notes', label: 'Written feedback', sub: 'evidence per signal', kind: 'store', wide: [860, 150], tall: [350, 420], tip: 'What the interviewer writes afterwards: quotes and facts under each competency, with a rating.' },
        { id: 'you', label: 'You', sub: 'pick the best story', kind: 'person', wide: [290, 260], tall: [210, 210], tip: 'Take five seconds to choose. Say which story you will tell in one sentence, then start.' },
        { id: 'star', label: 'STAR answer', sub: '2–3 min · "I" · result', kind: 'compute', wide: [480, 260], tall: [210, 315], tip: 'Situation and Task short, Action long and in the first person, Result with a number.' },
        { id: 'rubric', label: 'Rubric', sub: 'rating per signal', kind: 'policy', wide: [670, 260], tall: [210, 420], tip: 'A predefined scale so different interviewers rate the same answer the same way. Level expectations live here.' },
        { id: 'debrief', label: 'Debrief', sub: 'interviewers compare', kind: 'team', wide: [860, 260], tall: [350, 525], tip: 'Interviewers read each other\'s feedback and discuss. Repeated stories and missing evidence show up here.' },
        { id: 'level', label: 'Hire + level', sub: 'senior · staff · no', kind: 'policy', wide: [860, 370], tall: [210, 525], tip: 'The decision is made on written evidence. Scope and independence in your stories drive the level.' }
      ],
      edges: [
        { from: 'worklog', to: 'bank' },
        { from: 'principles', to: 'bank', dashed: true, label: 'map' },
        { from: 'principles', to: 'int' },
        { from: 'int', to: 'q' },
        { from: 'q', to: 'you' },
        { from: 'bank', to: 'you' },
        { from: 'you', to: 'star' },
        { from: 'q', to: 'probe' },
        { from: 'star', to: 'probe', bidi: true },
        { from: 'star', to: 'rubric' },
        { from: 'rubric', to: 'notes' },
        { from: 'notes', to: 'debrief' },
        { from: 'debrief', to: 'level' }
      ]
    },

    scenarios: [
      {
        id: 'strong', title: 'Strong answer: a prepared ownership story', tone: 'ok',
        steps: [
          { text: 'Weeks before, you turn your <b>work log</b> (your running list of what you shipped, with numbers) into a <b>story bank</b> of 9 stories. You label each one with the question families and the company principles it can answer.', status: 'correct', flow: ['worklog>bank', 'principles>bank'], badges: { bank: '9 stories' } },
          { text: 'The interviewer has been assigned the signal <b>Ownership</b>: do you fix problems without being told to? They ask: "Tell me about a time you fixed a problem that was not yours to fix."', flow: ['principles>int', 'int>q'], badges: { q: 'ownership' } },
          { text: 'You pause, choose the <b>batch job with no owner</b> story, and say so in one sentence. Then you give the Situation and the Task in about 30 seconds. This is right: short background leaves the time for what you did.', status: 'correct', flow: [['q>you', 'bank>you'], 'you>star'], badges: { star: 'S+T: 30 s' } },
          { text: 'Ninety seconds of <b>Action</b> in the first person: "I traced… I split the batch… I proposed…". Then the <b>Result</b>: zero failed runs in six months. Each "I" sentence is something the interviewer can copy down.', status: 'correct', nodes: ['star'], ok: ['star'], badges: { star: ['I · numbers', 'ok'] } },
          { text: 'The answer fits the <b>rubric</b>, the rating scale for ownership. The interviewer writes down two facts and a number. That text is what the decision meeting (the debrief) reads.', status: 'correct', flow: ['star>rubric', 'rubric>notes'], ok: ['rubric', 'notes'], badges: { notes: ['evidence', 'ok'] }, tone: 'ok' },
          { text: '<b>This is the strong answer.</b> It worked because the story was chosen in advance, the background was short, the actions were yours, and it ended on a number. <b>Use this kind of story</b>, a smaller problem where every step is yours, for questions about ownership, failure and conflict.', status: 'choose', nodes: ['bank', 'star', 'notes'], ok: ['star', 'notes'], badges: { star: ['strong', 'ok'] } }
        ]
      },
      {
        id: 'we', title: 'Weak answer: all "we", no result', tone: 'err',
        steps: [
          { text: 'You have no story bank. The question is about ownership, and you grab the biggest project you remember.', status: 'problem', flow: ['int>q', 'q>you'], hidden: ['bank', 'worklog'], warn: ['you'], badges: { you: ['improvising', 'warn'] } },
          { text: 'You spend three minutes on the <b>Situation</b>: the architecture, the reorganisation, the old vendor. Then: "we migrated it, and it went well". This is wrong in two ways. The background took the time, and "we" hides what you did.', status: 'wrong', flow: ['you>star'], hidden: ['bank', 'worklog'], warn: ['star'], badges: { star: ['3 min context', 'warn'] } },
          { text: 'The interviewer tries to help with a follow-up: "What was <b>your</b> part?" You answer "I was involved in most of it". There is still no decision, action or number to write down.', status: 'wrong', flow: ['q>probe', 'probe>star'], hidden: ['bank', 'worklog'], err: ['star'], badges: { probe: 'your part?', star: ['"we"', 'err'] } },
          { text: 'The rubric line for ownership stays empty. The feedback reads "<b>could not assess</b>". In the debrief, no evidence counts the same as weak evidence, so the result is a rejection or a lower level.', status: 'problem', flow: ['star>rubric', 'rubric>notes', 'notes>debrief', 'debrief>level'], hidden: ['bank', 'worklog'], err: ['rubric', 'level'], badges: { rubric: ['no signal', 'err'], level: ['no / down-level', 'err'] }, tone: 'err' },
          { text: '<b>How to fix this answer:</b> cut the background to two sentences. Credit the team once ("four of us did the migration"), then give three to five sentences that start with "I" and a verb. End with a before and after number. A "we" story is never the right choice, even for a question about teamwork: the interviewer is rating you, not the team.', status: 'fix', nodes: ['star', 'rubric'], hidden: ['bank', 'worklog'], badges: { star: ['say "I"', 'info'], rubric: ['add a number', 'info'] } }
        ]
      },
      {
        id: 'probe', title: 'Follow-up questions: three layers deep', tone: 'warn',
        steps: [
          { text: 'You tell a good story about a database index that removed the need for a cache. The interviewer starts to <b>dig</b> with follow-up questions (also called probes). They do this to check that the story is real and that the decisions were yours.', flow: ['you>star', 'q>probe'], badges: { probe: 'dig' } },
          { text: 'Follow-up 1: "<b>Why</b> an index and not the cache?" You are ready: the query plan showed the database reading the whole table (a sequential scan), and a cache would only have hidden that. A prepared reason is a strong answer.', status: 'correct', flow: ['probe>star'], ok: ['star'], badges: { probe: 'why?', star: ['ready', 'ok'] } },
          { text: 'Follow-up 2: "<b>How</b> did you know the 99th percentile response time (p99: the slowest 1% of requests) improved?" You give the before and the after, and where you measured them. A prepared number is a strong answer.', status: 'correct', flow: ['probe>star'], ok: ['star'], badges: { probe: 'how measured?', star: ['1.8 s → 140 ms', 'ok'] } },
          { text: 'Follow-up 3: "What would you <b>do differently</b>?" If you have never thought about it, you stall here, and a stall reads as a lack of reflection. This is the weak point of most prepared stories.', status: 'problem', flow: ['probe>star'], warn: ['star'], badges: { probe: 'differently?', star: ['prepare this', 'warn'] }, tone: 'warn' },
          { text: 'The fix is a <b>follow-up sheet</b> for each story. Write short answers to: why this option, who disagreed, how you measured it, what you would change. A real story gets <b>more detailed</b> under questioning. An inflated one gets vaguer, and interviewers are trained to notice the difference.', status: 'fix', flow: ['star>rubric', 'rubric>notes'], ok: ['notes'], tone: 'ok' },
          { text: '<b>Choose stories where you were close to the decision</b>, because those survive three layers of "why". Do not use a story where you only watched someone else decide: it sounds fine in the first telling and fails at the first follow-up.', status: 'choose', nodes: ['bank', 'probe', 'star'], badges: { bank: ['pick deep stories', 'info'] } }
        ]
      },
      {
        id: 'loop', title: 'A full interview day: five interviewers compare notes', tone: 'warn',
        steps: [
          { text: 'A full interview day (a <b>loop</b>) has five rounds. Across them you get about <b>ten behavioural questions</b>, each tied to a different company principle.', flow: ['principles>int', 'int>q'], badges: { int: '5 interviewers', q: '~10 questions' } },
          { text: 'With only three stories you tell the same migration story <b>three times</b>, to three different people. Each telling feels fine in the room. The problem appears later.', status: 'problem', flow: ['bank>you', 'you>star'], warn: ['bank'], badges: { bank: ['3 stories', 'warn'], star: 'same story ×3' }, tone: 'warn' },
          { text: 'In the <b>debrief</b> the interviewers read each other\'s feedback. Three reports describe one event. That is one piece of evidence, not three, and it looks like a narrow career. This is the wrong outcome for a strong candidate.', status: 'wrong', flow: ['rubric>notes', 'notes>debrief'], warn: ['debrief'], badges: { debrief: ['1 event, 3 reports', 'warn'] } },
          { text: 'The fix: 8–10 stories labelled by question family, so each interviewer hears something new. Keep an <b>interview log</b> during the day, a short note of who heard which story.', status: 'fix', flow: ['worklog>bank', 'bank>you'], ok: ['bank', 'debrief'], badges: { bank: ['9 stories', 'ok'] }, tone: 'ok' },
          { text: '<b>Choose a different story for each interviewer.</b> Repeating one is acceptable only when a later interviewer asks for that story by name, or when no other story fits and you say so openly: "I told part of this to your colleague; here is a different side of it."', status: 'choose', nodes: ['bank', 'debrief'], badges: { bank: ['2 per family', 'info'] } }
        ]
      },
      {
        id: 'failure', title: 'Strong answer: an honest failure story', tone: 'ok',
        steps: [
          { text: '"Tell me about a time you failed." Everyone fails, so the interviewer is not checking whether you do. The signal is <b>self-awareness and learning</b>: do you see your own mistakes, and do you fix their cause?', flow: ['int>q', 'q>you'], badges: { q: 'failure' } },
          { text: 'You choose a failure that was <b>really yours</b>: you created a database index without the <code>CONCURRENTLY</code> option, which blocked all writes to the table for 11 minutes. This is the right kind of story. A weak choice would be "I work too hard" or a failure caused by another team.', status: 'correct', flow: ['bank>you', 'you>star'], badges: { star: 'my change' } },
          { text: 'You state the <b>cost plainly</b> and say what you did in the first hour. Then you say what you changed so it cannot happen again: an automatic check on every migration in continuous integration (CI), the system that tests each code change before it is merged.', status: 'correct', nodes: ['star'], ok: ['star'], badges: { star: ['cost + fix', 'ok'] } },
          { text: 'Follow-up: "Whose fault was it?" The strong answer: "Mine. Review missed it too, so I fixed the process, but I wrote it." The weak answer blames the reviewer or the tools, and that is what the interviewer is listening for.', status: 'correct', flow: ['q>probe', 'probe>star'], ok: ['star'], badges: { probe: 'whose fault?' } },
          { text: 'The interviewer records <b>ownership of a mistake</b> and a lasting fix. This often scores higher than a success story.', status: 'correct', flow: ['star>rubric', 'rubric>notes'], ok: ['rubric', 'notes'], tone: 'ok' },
          { text: '<b>Choose a real failure</b> where the mistake was yours, the cost was real but limited, and the fix is already in place. <b>Do not choose</b> a disguised success, a failure that was someone else\'s fault, or one that puts your honesty in doubt.', status: 'choose', nodes: ['bank', 'star'], badges: { star: ['real, mine, fixed', 'info'] } }
        ]
      },
      {
        id: 'choose', title: 'So which do you choose?', tone: 'info',
        steps: [
          { text: 'First decide what kind of question it is. <b>"Tell me about a time…"</b> wants a past event: answer with a STAR story from your bank. <b>"What would you do if…"</b> wants your reasoning: give the reasoning first, then offer a real example if you have one.', status: 'choose', flow: ['int>q', 'q>you'], badges: { q: ['past or hypothetical?', 'info'] } },
          { text: '<b>The question is about ownership, failure or conflict:</b> choose the story with the <b>clearest personal action</b>, even if the project was small. Every step should be something you did.', status: 'correct', flow: ['bank>you', 'you>star'], ok: ['star'], badges: { star: ['clear "I"', 'ok'] }, tone: 'ok' },
          { text: '<b>The question is about impact or influence</b>, or you are interviewing for a staff role: choose the story with the <b>widest scope</b>, several teams and no direct authority. Still say which decisions were yours.', status: 'correct', nodes: ['bank', 'star', 'level'], ok: ['level'], badges: { level: ['scope sets level', 'ok'] }, tone: 'ok' },
          { text: '<b>How long?</b> Choose two to three minutes and offer more ("I can go deeper on the migration if useful"). A 90-second answer is right only when the interviewer is short of time. Four to five minutes is too long: it uses the time for follow-ups, and follow-ups are where the level is decided.', status: 'tradeoff', nodes: ['star', 'probe'], badges: { star: ['2–3 min', 'info'], probe: ['leave room', 'info'] } },
          { text: '<b>How to prepare?</b> Choose bullet points and numbers, and practise aloud. Write out in full only your first sentence and your result sentence. A full script is the wrong choice: it sounds recited and breaks at the first interruption.', status: 'choose', nodes: ['worklog', 'bank'], ok: ['bank'], badges: { bank: ['bullets, not scripts', 'ok'] } },
          { text: '<b>Never:</b> an answer that only says "we"; a story with no result; the same story for three interviewers; a failure that is really a boast; or a decision you did not make. Each one leaves the rubric empty or gets found out in the follow-ups.', status: 'wrong', nodes: ['star', 'rubric', 'debrief'], err: ['rubric'], badges: { rubric: ['no evidence', 'err'] }, tone: 'err' }
        ]
      }
    ],

    knobs: {
      intro: 'You are answering one question, "tell me about a time you took ownership", and each row is a choice you make while preparing or speaking. Pick one option in each row, then read the diagram, the meters and the verdict below it. Every meter reads <b>weak</b>, <b>mixed</b> or <b>strong</b>: a green bar is good and a red bar is bad. The last meter shows the job level your evidence would support. Meter values are <em>illustrative</em>: they follow the reasoning on this page, not a study.',
      meterHelp: {
        'Ownership signal': 'How clearly the interviewer can tell what you personally did. Higher is better.',
        'Impact evidence': 'How well the story proves that something changed because of your work. A before and after number scores highest. Higher is better.',
        'Clarity': 'How easy the answer is to follow, with its approximate spoken length. Higher is better; about 2 to 3 minutes is the target.',
        'Coverage across the loop': 'Whether you have enough different stories for every interviewer in the full set of rounds (the loop). Higher is better.',
        'Survives follow-ups': 'How well the story holds up when the interviewer asks "why?", "how?" and "what would you change?". Higher is better.',
        'Level the evidence supports': 'The job level (mid, senior or staff) that this answer is evidence for. It depends on how many people the story affected and on how clearly you led it.'
      },
      controls: [
        { id: 'voice', label: 'Whose actions you describe', hint: 'The words you use for who did the work. The interviewer is rating you, so they need to hear your part.', type: 'seg', value: 'i', options: [
          { v: 'i', l: '"I", team credited once', hint: 'One sentence thanks the team, then every action starts with "I". Best: clear evidence of your part. The cost: it can feel like boasting until you practise it.' }, { v: 'mix', l: 'Mostly "we"', hint: 'Some "I", mostly "we". The interviewer has to ask "what was your part?" and you lose time.' }, { v: 'we', l: 'Only "we"', hint: 'Feels modest and fair to the team. But nothing can be written down about you, so it scores as no evidence.' }] },
        { id: 'result', label: 'How the story ends', hint: 'The Result part of STAR: what changed because of your actions.', type: 'seg', value: 'num', options: [
          { v: 'none', l: 'No result', hint: 'The story stops after the actions. The listener cannot tell whether it worked. Worst choice.' }, { v: 'qual', l: '"It went well"', hint: 'An opinion with no measurement. Easy to say, weak as evidence.' }, { v: 'num', l: 'Before → after number', hint: 'A measured change, such as "from 1.8 s to 140 ms". Best: it proves impact. The cost: you must look the number up beforehand.' }] },
        { id: 'shape', label: 'Where the time goes', hint: 'How the answer is split between background (Situation and Task) and what you did (Action).', type: 'seg', value: 'bal', options: [
          { v: 'ramble', l: 'Long Situation', hint: 'Minutes of background before anything happens. About 4.5 minutes in total, and little time is left for your actions.' }, { v: 'bal', l: 'Action ≈ half', hint: 'Short background, about half the time on your actions, then the result. About 2.5 minutes. The target shape.' }, { v: 'bare', l: 'No context at all', hint: 'Straight to the actions, about 1 minute. Fast, but the listener cannot tell whether the problem was hard or important.' }] },
        { id: 'bank', label: 'Preparation', hint: 'What you did before the interview to get your stories ready.', type: 'seg', value: 'bank', options: [
          { v: 'none', l: 'Improvised', hint: 'No preparation: you think of an example on the spot. No effort, but you often pick a poor story and tell it badly.' }, { v: 'three', l: '3 stories', hint: 'Three prepared stories. Good for three or four questions; in a full day of interviews you will repeat them.' }, { v: 'bank', l: '8–10 mapped stories', hint: 'A story bank: 8–10 stories as bullet points, each labelled with the questions it answers. Best coverage. The cost is a few evenings of preparation.' }, { v: 'script', l: 'Memorised scripts', hint: 'Stories learned word for word. The first telling is safe, but it sounds recited and falls apart when the interviewer interrupts.' }] },
        { id: 'scope', label: 'Scope of the story', hint: 'How many people the problem and your work affected. This is what decides the job level.', type: 'seg', value: 'team', options: [
          { v: 'self', l: 'My own task', hint: 'Work that only you were affected by. Easy to tell clearly, but supports a mid level only.' }, { v: 'team', l: 'My team', hint: 'A problem your whole team had. The evidence expected for a senior level.' }, { v: 'multi', l: 'Several teams', hint: 'You moved people in other teams whom you did not manage. The evidence expected for a staff level. Harder to show which part was yours.' }] }
      ],
      evaluate(s) {
        const c = (x) => Math.max(0, Math.min(1, x));
        const own = c({ i: 0.9, mix: 0.5, we: 0.15 }[s.voice] + (s.scope === 'self' ? -0.05 : 0.05));
        const impact = c({ none: 0.1, qual: 0.4, num: 0.9 }[s.result] + (s.scope === 'multi' ? 0.08 : 0));
        const clarity = c({ ramble: 0.3, bal: 0.9, bare: 0.5 }[s.shape] + (s.bank === 'none' ? -0.15 : 0) + (s.bank === 'script' ? -0.1 : 0));
        const cover = c({ none: 0.2, three: 0.4, bank: 0.9, script: 0.7 }[s.bank]);
        const probe = c({ none: 0.45, three: 0.6, bank: 0.85, script: 0.3 }[s.bank] + (s.voice === 'we' ? -0.2 : 0) + (s.result === 'num' ? 0.08 : 0));
        const level = c({ self: 0.3, team: 0.65, multi: 0.95 }[s.scope] * (0.5 + 0.5 * own));
        const lvl = (x) => (x >= 0.7 ? 'strong' : x >= 0.45 ? 'mixed' : 'weak');
        const mins = { ramble: 4.5, bal: 2.5, bare: 1 }[s.shape];
        const metrics = [
          { k: 'Ownership signal', v: lvl(own), s: own },
          { k: 'Impact evidence', v: lvl(impact), s: impact },
          { k: 'Clarity', v: '≈ ' + mins + ' min · ' + lvl(clarity), s: clarity, hint: 'illustrative' },
          { k: 'Coverage across the loop', v: lvl(cover), s: cover },
          { k: 'Survives follow-ups', v: lvl(probe), s: probe },
          { k: 'Level the evidence supports', v: level >= 0.75 ? 'staff' : level >= 0.45 ? 'senior' : 'mid', s: level }
        ];
        const notes = [];
        if (s.voice === 'we') notes.push('With only <b>"we"</b> the interviewer must guess your part, and a guess is not written down as evidence. Credit the team in one sentence, then switch to "I".');
        if (s.voice === 'mix') notes.push('Mostly "we" invites the follow-up <b>"what was your part?"</b>. Answer it before it is asked.');
        if (s.result === 'none') notes.push('<b>No result</b> means the story has no ending. Even "we rolled it back and I learned X" is a result.');
        if (s.result === 'qual') notes.push('"It went well" is an opinion. Give a <b>before and after</b>, even an approximate one: "from roughly 2 s to under 200 ms".');
        if (s.shape === 'ramble') notes.push('A <b>long Situation</b> uses the time that should show your actions. Two sentences of context is usually enough; the interviewer will ask if they need more.');
        if (s.shape === 'bare') notes.push('<b>No context</b> makes the result meaningless: the listener cannot tell whether the problem was hard. Give the stakes in one sentence.');
        if (s.bank === 'script') notes.push('<b>Memorised scripts</b> sound recited and break when the interviewer interrupts. Prepare bullets and numbers, not sentences.');
        if (s.bank === 'three') notes.push('<b>Three stories</b> cover three or four questions. A loop asks about ten, and interviewers compare notes.');
        if (s.scope === 'self' && notes.length < 4) notes.push('A story about <b>your own task</b> is fine for one answer, but a bank of them reads as mid-level. Senior and staff evidence needs team or multi-team scope.');
        if (s.scope === 'multi' && s.voice !== 'i' && notes.length < 4) notes.push('A multi-team story told as "we" is the worst case for levelling: big scope, but no proof it was <b>you</b> who drove it.');
        let verdict;
        if (s.voice === 'we' && s.result !== 'num') verdict = '❌ <b>Bad: nothing to write down.</b> There is no personal action and no measured result, so the feedback will say "could not assess". This fails for any question at any level. <b>To fix it:</b> set the first row to "I" and the second row to a before → after number.';
        else if (s.shape === 'ramble' && s.bank === 'none') verdict = '❌ <b>Bad: improvised and rambling.</b> The time goes on background and the story never reaches what you did. <b>To fix it:</b> prepare a story bank (8–10 mapped stories) and give about half of the answer to your actions.';
        else if (s.voice === 'i' && s.result === 'num' && s.shape === 'bal' && s.bank === 'bank') verdict = s.scope === 'multi' ? '✅ <b>Good: staff-level evidence.</b> First person, measured, well shaped, wide scope, and backed by a bank so each interviewer hears a new story. Right for a staff interview and for questions about influence and impact.' : s.scope === 'team' ? '✅ <b>Good: strong senior-level evidence.</b> Right for a senior interview. For a staff interview it is not enough: add stories where you moved people in other teams whom you did not manage.' : '👍 <b>Good as one answer, but the scope is small.</b> A clean story about your own task suits a question about a personal mistake or learning. It supports a mid level only. <b>To aim higher:</b> make most of your bank team-sized or wider.';
        else if (s.bank === 'script') verdict = '⚠ <b>Risky: it sounds recited.</b> The first telling is fine, but follow-up questions expose the script. <b>To fix it:</b> switch Preparation to 8–10 mapped stories, kept as bullet points, and practise aloud.';
        else if (s.result !== 'num') verdict = '⚠ <b>Weak: a story without an ending.</b> The interviewer cannot record any impact. <b>To fix it:</b> end with a before → after number, or say honestly how you would have measured it.';
        else if (s.shape !== 'bal') verdict = '⚠ <b>Weak: the wrong shape.</b> The content is there, but the time is not on your actions' + (s.shape === 'ramble' ? ', because the background is too long' : ', and without context the listener cannot judge how hard the problem was') + '. <b>To fix it:</b> set "Where the time goes" to "Action ≈ half".';
        else verdict = '👍 <b>Workable, not yet strong.</b> The answer has your actions, a number and a good shape. <b>To improve it:</b> read the notes below for the weakest part; it is the preparation or the wording of who did the work.';
        const badges = {};
        badges.star = s.voice === 'i' ? ['"I"', 'ok'] : s.voice === 'mix' ? ['mostly "we"', 'warn'] : ['"we"', 'err'];
        badges.rubric = s.result === 'num' ? ['measured', 'ok'] : s.result === 'qual' ? ['vague', 'warn'] : ['no result', 'err'];
        if (s.bank === 'three') badges.bank = ['3 stories', 'warn'];
        if (s.bank === 'script') badges.bank = ['scripts', 'warn'];
        badges.level = [level >= 0.75 ? 'staff' : level >= 0.45 ? 'senior' : 'mid', level >= 0.45 ? 'ok' : 'warn'];
        return {
          metrics, verdict, notes: notes.slice(0, 4), badges,
          hide: s.bank === 'none' ? ['bank', 'worklog'] : [],
          flow: s.bank === 'none' ? ['int>q', 'q>you', 'you>star', 'star>rubric', 'rubric>notes', 'notes>debrief', 'debrief>level'] : ['int>q', 'bank>you', 'you>star', 'star>rubric', 'rubric>notes', 'notes>debrief', 'debrief>level'],
          labels: { star: { label: 'STAR answer', sub: '≈ ' + mins + ' min' } },
          err: s.voice === 'we' ? ['star'] : [], warn: s.shape === 'ramble' ? ['star'] : [], ok: own >= 0.7 && impact >= 0.7 ? ['notes'] : []
        };
      }
    },

    widget: {
      title: 'Story builder: score a draft STAR answer',
      caption: 'This is a checker for one draft answer in STAR order (Situation, Task, Action, Result). It opens with a <b>weak draft</b> already loaded: read the red and yellow messages, which say what is wrong and how to fix it. Then press <b>Load strong draft</b> and compare: short Situation, an Action full of "I" sentences, a Result with two numbers. Then press <b>Clear</b> and type your own story. The bars show how your words are split over the four parts; the shaded band is the target, and a green bar is inside it. The checker counts <b>"I" against "we"</b> in your Action, looks for a <b>number in the Result</b>, and estimates the spoken length. These are simple word counts, so treat the score as a prompt to edit, not a grade. Thresholds are <em>rules of thumb</em>.'
    },

    realWorld: {
      intro: 'Behavioural interviewing rests on research into structured interviews and on a few companies that publish how they hire. Every item links to its source. Figures are quoted only where the source gives them.',
      timeline: [
        { when: '1998', who: 'Frank Schmidt & John Hunter', title: 'Structured interviews predict performance better', text: '"The Validity and Utility of Selection Methods in Personnel Psychology" (<i>Psychological Bulletin</i> 124(2), 262–274) summarised 85 years of research on selection methods. It is the usual citation for the claim that <b>structured</b> interviews predict job performance better than unstructured ones. Later re-analyses have revised the exact figures, so treat any single number with care.', src: 0 },
        { when: '1999', who: 'Amazon', title: 'The Bar Raiser programme', text: 'Amazon describes a Bar Raiser as an interviewer brought into the loop as an <b>objective third party</b>, usually from a different team, who helps drive the hiring decision with the hiring manager. Amazon dates the programme to 1999 and says Bar Raisers are stewards of the Leadership Principles.', src: 1 },
        { when: 'Current', who: 'Amazon', title: '16 Leadership Principles', text: 'Amazon publishes its principles, from <b>Customer Obsession</b> and <b>Ownership</b> to <b>Have Backbone; Disagree and Commit</b>, <b>Dive Deep</b> and <b>Deliver Results</b>. The list has grown over time and now has 16. Read the wording on Amazon\'s own page: each sentence suggests a question.', src: 2 },
        { when: 'Current', who: 'Amazon recruiting', title: 'STAR is the recommended answer format', text: 'Amazon\'s own interview advice tells candidates to format responses to behavioural questions with the <b>STAR method</b> (situation, task, action, result) and to use examples that represent the Leadership Principles, so that interviewers can follow the story.', src: 3 },
        { when: '2015', who: 'Google', title: 'Behavioural and hypothetical questions', text: 'A Google post on how its interviews work splits structured questions into two types: <b>behavioural</b> ("describe a prior achievement") and <b>situational</b> (a job-related hypothetical). Expect both, and do not answer one as if it were the other.', src: 4 },
        { when: 'Ongoing', who: 'Google re:Work', title: 'Guide: use structured interviewing', text: 'Google\'s published guide describes structured interviewing as assessing every candidate for a job with the <b>same methods</b>: vetted questions, answers graded on the <b>same scale</b> with a rubric, and decisions based on predetermined qualifications. This is why "evidence per signal" matters more than charm.', src: 5 },
        { when: 'Ongoing', who: 'US Office of Personnel Management', title: 'Structured interviews in public hiring', text: 'OPM\'s assessment guidance covers structured interviews as a selection method for federal hiring. The same idea in a different setting: predetermined questions tied to the job, and a common way to rate the answers.', src: 6 },
        { when: '2020–', who: 'Will Larson, staffeng.com', title: 'What staff-level work looks like', text: 'The StaffEng guides describe four common staff archetypes: <b>Tech Lead, Architect, Solver, Right Hand</b>. Useful for levelling your stories: staff evidence is about work that spans teams and is led without direct authority.', src: 7 }
      ],
      lessons: [
        '<b>The interviewer is filling in a form.</b> Structured interviewing means predefined questions and a rubric. Give evidence that fits the form.',
        '<b>Read the company\'s own principles page</b>, not a third-party summary, and map two stories to each principle.',
        '<b>Behavioural and hypothetical are different questions.</b> One wants a past event; the other wants your reasoning.',
        '<b>Level comes from scope.</b> The same STAR skill with a wider story supports a higher level.'
      ],
      sources: [
        { title: 'Schmidt & Hunter (1998): The validity and utility of selection methods in personnel psychology (bibliographic record)', url: 'https://stafforini.com/works/schmidt-1998-validity-and-utility/', pub: 'Psychological Bulletin 124(2), 262–274' },
        { title: 'What is a Bar Raiser at Amazon?', url: 'https://www.aboutamazon.com/news/workplace/amazon-bar-raiser', pub: 'About Amazon' },
        { title: 'Leadership Principles', url: 'https://www.amazon.jobs/content/en/our-workplace/leadership-principles', pub: 'Amazon Jobs' },
        { title: 'An Amazon recruiting manager offers his 3 best tips for a successful job interview', url: 'https://www.aboutamazon.com/news/workplace/amazon-interview-best-tips', pub: 'About Amazon' },
        { title: 'How are interviews at Google different?', url: 'https://students.googleblog.com/2015/06/how-are-interviews-at-google-different.html', pub: 'Google Students Blog, June 2015' },
        { title: 'Guide: Use structured interviewing', url: 'https://rework.withgoogle.com/en/guides/hiring-use-structured-interviewing', pub: 'Google re:Work' },
        { title: 'Structured Interviews', url: 'https://www.opm.gov/policy-data-oversight/assessment-and-selection/other-assessment-methods/structured-interviews/', pub: 'US Office of Personnel Management' },
        { title: 'Staff archetypes', url: 'https://staffeng.com/guides/staff-archetypes/', pub: 'staffeng.com (Will Larson)' }
      ]
    },

    tradeoffs: {
      headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
      rows: [
        ['How to prepare a story', '<b>Full script</b>: every word written. Safe first telling, sounds recited, breaks on interruption', '<b>Bullets + numbers</b>: structure and facts fixed, wording free. Natural, needs practice aloud', 'Bullets almost always. Script only your <b>first sentence</b> and your <b>result sentence</b>'],
        ['Which story to pick', '<b>Biggest project</b>: impressive scope, your part may be small or hard to explain', '<b>Clearest personal action</b>: smaller, but every step is yours', 'Clearest action for ownership, failure and conflict. Biggest scope when the question is about impact or influence'],
        ['Answer length', '<b>90 seconds</b>: leaves room for follow-ups, may lack context', '<b>4–5 minutes</b>: complete, but the interviewer loses control of the time', 'Aim for 2–3 minutes and offer more: "I can go deeper on the migration if useful"'],
        ['Failure story', '<b>Safe failure</b>: small, long ago, low risk, low signal', '<b>Real failure</b>: your mistake, real cost, real fix. Higher risk, much higher signal', 'A real one, where the fix is in place and you can state the cost calmly. Not one that questions your integrity'],
        ['Company principles', '<b>Generic bank</b>: reusable for every company', '<b>Mapped bank</b>: each story tagged to that company\'s principles and wording', 'Generic bank first. Add the mapping for any company that publishes principles and says it interviews on them'],
        ['Credit', '<b>"We"</b>: honest about teamwork, hides your part', '<b>"I"</b>: clear evidence, can sound like taking credit', '"I" for your actions, "we" for the outcome, and name what others did: "Ana built the dashboard; I wrote the migration"']
      ]
    },

    failures: [
      { f: '"We" instead of "I"', detect: 'Record yourself. Count "we" against "I" in the Action part. The interviewer asks "what was your part?"', fix: 'One sentence of team credit, then three to five sentences that start with "I" and a verb: I measured, I proposed, I wrote, I convinced.' },
      { f: 'No result, or a result with no number', detect: 'The story ends with "and that went well" or simply stops. Follow-up: "how did you know it worked?"', fix: 'Write the result sentence first. Before and after, with a unit. If you never measured it, say what you saw and what you would measure now.' },
      { f: 'Rambling Situation', detect: 'More than a minute passes before you say what you did. The interviewer interrupts or looks at the clock', fix: 'Two sentences: what the system or team was, and why it mattered. Cut anything the Action does not need.' },
      { f: 'Wrong story for the question', detect: 'You are asked about conflict and tell a delivery story with a small disagreement in it', fix: 'Tag stories by family in the bank. Open with "The disagreement was about X" so both of you know it fits.' },
      { f: 'Humble-brag or blame in a failure story', detect: 'The "failure" is working too hard, or the cause is another team. The interviewer asks "what was your mistake?"', fix: 'Pick a mistake that was yours. State the cost, what you did that day, and the lasting change you made.' },
      { f: 'Same story for every question', detect: 'By the third round you hear yourself starting the same migration story again', fix: 'Eight to ten stories, two per family. Keep a log during the loop of who heard which story.' },
      { f: 'Story collapses under follow-ups', detect: 'Answers get vaguer with each probe: "I think it was around…", "someone decided…"', fix: 'Use only stories where you were close to the decision. Prepare the why, the alternatives, the numbers and what you would change.' }
    ],

    interview: [
      { q: 'Tell me about a time you took ownership of a problem that was outside your area.', a: star(
        'A nightly settlement batch had no owner after a reorganisation. It failed about twice a month and finance fixed the numbers by hand.',
        'Nobody asked me to fix it. I decided to treat it as mine until it had a real owner.',
        'I read the failure logs and found one long transaction holding locks while the reporting job ran. I split the batch into 5,000-row chunks. Each chunk was an idempotent upsert (an insert-or-update that is safe to run twice). I added a retry and an alert, and wrote a runbook (a step-by-step guide for whoever is on call). Then I proposed in planning that my team adopt the job formally.',
        'No failed runs in the next six months. Finance got back about three hours per incident. The job is now in the service catalogue under my team. What I learned: ownerless systems stay broken until someone names an owner.'),
        fu: 'What did you stop doing to make time for this? Why had nobody fixed it before?', lvl: 'core' },
      { q: 'Tell me about a time you disagreed with a colleague about a technical approach.', a: star(
        'A peer wanted to put a Redis cache in front of a slow product-search endpoint. I thought the query itself was the problem.',
        'Agree an approach within the sprint, three weeks before a sales event, without a standoff.',
        'I asked what he was optimising for: the 99th percentile response time (p99, the slowest 1% of requests) during the event. I proposed one day each: he prototyped the cache, and I ran <code>EXPLAIN ANALYZE</code> to see the query plan. I found a missing composite index and an N+1 query (one extra query per row) from the object-relational mapper (ORM). I shared the plans and numbers. We agreed: index and fetch join first, cache only if p99 stayed above 200 ms.',
        'p99 went from 1.8 s to 140 ms with no cache to operate. He presented the result at the demo with me. I learned to ask for the goal before arguing about the solution.'),
        fu: 'What if the numbers had supported his option? (Then we ship the cache; say so.) See also the Conflict Resolution page.', lvl: 'core' },
      { q: 'Tell me about a time you failed.', a: star(
        'I shipped a migration that created an index on the orders table (about 400 million rows) without <code>CONCURRENTLY</code>. Writes were blocked for 11 minutes at midday.',
        'Restore service, then make sure this class of mistake could not happen again.',
        'I saw the lock alert, cancelled the statement and confirmed checkouts recovered. I wrote the postmortem myself and named my change as the cause. I added a check in continuous integration (CI), the automated tests on every change, that rejects non-concurrent index creation and requires a <code>lock_timeout</code> in every migration, and I ran a short session on safe migrations.',
        'The cost was 11 minutes of failed checkouts. The CI check blocked six risky migrations the next quarter, and we had no migration lock incidents in the following year. I learned that a staging database with 1% of the data hides this kind of problem; I now test migrations on a production-sized copy.'),
        fu: 'Whose fault was it? (Mine; review missed it too, which is why I changed the process.) What did it cost the business?', lvl: 'core' },
      { q: 'Tell me about a time you had to work with unclear requirements.', a: star(
        'Product asked for "real-time inventory for partners". There was no definition of real-time and no volume estimate.',
        'Turn the request into something we could build within the quarter.',
        'I talked to three partner integrators and to support. For most uses "real-time" meant "within a minute". I wrote one page with two options, webhooks from an outbox, or a polling API with entity tags (ETags) so unchanged data is not resent. I listed my assumptions, and got the product manager to sign off "fresh within 60 seconds". I built a thin slice for one partner in two weeks to test the assumptions.',
        'We shipped in seven weeks; the streaming design first proposed was estimated at a full quarter. Stale-inventory tickets fell from about 40 a month to 5. One assumption was wrong (payload size) and we fixed it in version 2.'),
        fu: 'How did you decide when you had enough information to start?', lvl: 'core' },
      { q: 'Tell me about a time you influenced a team you had no authority over.', a: star(
        'Five teams had each written their own retry logic for reading from Kafka. Duplicate processing caused three incidents in one quarter.',
        'Get the teams onto one shared idempotent-consumer library (one that handles a repeated message safely). I managed none of them.',
        'I collected the incident data first. I built the library against the service of the team with the most pain and paired with them on the migration. I wrote a guide with an honest estimate of one day per service. Before the guild meeting I asked each tech lead for objections, and I changed the API after two of them.',
        'Four of five teams adopted it within a quarter. Duplicate-processing incidents went from three to zero over the next two quarters. The fifth team declined for a good reason, a different broker, and I documented that.'),
        fu: 'What did you do about the team that said no? What would you do if two teams had refused?', lvl: 'deep' },
      { q: 'Tell me about a time you helped another engineer grow.', a: star(
        'A junior engineer\'s pull requests needed four or five review rounds. He was losing confidence and had stopped volunteering for work.',
        'As his mentor, get him to own a feature on his own within a quarter.',
        'I set up 30 minutes of pairing a week. I asked him to write a ten-line design note before coding, and I reviewed that instead of the code. We wrote a self-review checklist together. I gave him the rate-limiting feature with me as backup, and I stayed quiet in the meetings so he presented it.',
        'Review rounds dropped to about two. He shipped the feature and joined the on-call rota. Six months later he was mentoring the next new joiner. I learned that reviewing the design early is cheaper than reviewing the code late.'),
        fu: 'How did you know it was your mentoring and not just time? What did you get wrong at first?', lvl: 'core' },
      { q: 'Tell me about a time you delivered under a tight deadline.', a: star(
        'A new legal invoice format became mandatory on a fixed date five weeks away. Our estimate was eight weeks.',
        'I led delivery with three engineers. The date could not move.',
        'I split must-haves (legal fields, PDF and XML output) from nice-to-haves (self-service reissue) and agreed the cut with product in writing. I put the new format behind a feature flag (a switch that turns it on without a deploy) and ran it in shadow mode against 10,000 real orders, comparing old and new. I held a ten-minute risk check every day and took the riskiest integration myself.',
        'We went live three days early. The shadow run found 14 rounding mismatches before any customer did. The feature we cut shipped four weeks later. Nobody worked a weekend; we had one planned release evening.'),
        fu: 'What did you cut, and who was unhappy about it? What would you have done at week four if you were behind?', lvl: 'core' },
      { q: 'Tell me about a time you disagreed with a decision and committed to it anyway.', a: star(
        'I proposed extracting billing from our monolith into its own service. The architect decided to keep the monolith and modularise it.',
        'I still disagreed. My job was to make the chosen path work, not to reopen the argument.',
        'I wrote my concern once in the request for comments (RFC), the written design proposal, with a number: the 40-minute deploy queue. I asked for a revisit trigger. Then I built what the decision needed: module boundary tests with ArchUnit, a separate schema for billing, and a split build.',
        'Deploy time went from 40 to 15 minutes after the build split. The revisit trigger was not hit in the following year. In the retrospective I said I had been wrong about how urgent the extraction was.'),
        fu: 'How did the people who agreed with you react when you switched sides? When would you refuse to commit?', lvl: 'deep' },
      { q: 'Tell me about a time you had to dig deep to find a root cause.', a: star(
        'The 99th percentile response time (p99, the slowest 1% of requests) of our order API rose to 3 seconds every day around 14:00. The database dashboards looked healthy.',
        'I was on call. I wanted the cause, not another restart.',
        'I took snapshots of <code>pg_stat_activity</code> during the spike and found connections sitting idle in transaction. They belonged to a reporting job that shared our HikariCP pool and held connections while it built files. I reproduced it in staging. I moved reports to a read replica (a read-only copy of the database), set <code>idle_in_transaction_session_timeout</code>, and added an alert on pool wait time.',
        'The daily spike disappeared and p99 returned to about 220 ms. Two months later the same alert caught a similar leak in five minutes.'),
        fu: 'What did you rule out first, and how? Why did the dashboards not show it?', lvl: 'deep' },
      { q: 'Tell me about a time you made a decision without all the information.', a: star(
        'During an incident, timeouts from our payment provider were climbing. We could not tell whether the fault was ours or theirs.',
        'I was incident lead. I had to decide whether to fail over to the secondary provider, which cost more and had never taken full load.',
        'I set a ten-minute deadline for the decision. I checked what was reversible: failover was a flag. I sent 10% of traffic first, watched the error rate, then moved to 100%. I told stakeholders what we knew and what we did not.',
        'Checkout errors fell from 18% to under 1% within 15 minutes. The extra fees were about 2,000 for the day. The provider later confirmed an outage on their side. Afterwards I set up a failover drill every quarter.'),
        fu: 'What would have made you roll back? What if the secondary had failed too?', lvl: 'deep' },
      { q: 'Tell me about a time you received critical feedback.', a: star(
        'In a review cycle, peers said my code reviews were thorough but harsh and slow. Junior engineers avoided asking me.',
        'Change how I reviewed without lowering the standard.',
        'I asked two people for specific examples. I started labelling every comment as blocking, suggestion or nit. I committed to a first response within four working hours, and I moved large disagreements to a ten-minute call. After six weeks I asked the same people again.',
        'My review turnaround went from about two days to the same day, and requests to me went up. One junior mentioned the change in the next cycle. I still slip when a deadline is close, so I check the labels before I submit.'),
        fu: 'What was your first reaction to the feedback? Give me an example of a comment you would now write differently.', lvl: 'core' },
      { q: 'What is the project you are most proud of, and what exactly was your part?', a: star(
        'Our checkout service called four downstream services synchronously. One slow dependency had taken checkout down twice in a quarter.',
        'I was tech lead of four engineers. The goal: checkout stays up when a downstream service is down.',
        'I wrote the design and chose an outbox with asynchronous delivery for non-critical calls, and circuit breakers (Resilience4j), which stop calling a failing service for a while, for the critical ones. I wrote the outbox relay myself and delegated the breakers. I ran a game day (a planned failure drill) where we switched off each dependency in staging.',
        'At the next downstream outage checkout stayed up. No orders were lost; 2,300 confirmation emails were delayed by 20 minutes. Availability went from 99.7% to 99.95% over two quarters. For the long version of an answer like this, see <a href="design-leadership-story.html">Telling the Story of a Design You Led</a>.'),
        fu: 'Which part would have happened without you? What would you design differently now?', lvl: 'deep' }
    ],

    code: [
      {
        title: 'YAML: story bank template (one entry shown)', lang: 'yaml',
        code: `# story-bank.yaml  - 8 to 10 entries, bullets not sentences
families: [ownership, conflict, failure, ambiguity, influence,
           mentoring, pressure, disagree_commit]

stories:
  - id: orphan-batch
    title: "Adopted the settlement batch nobody owned"
    year: 2025
    my_role: "senior engineer, not the owner"
    scope: team                    # self | team | multi_team | org
    families: { primary: ownership, backup: [ambiguity] }
    principles: ["Ownership", "Dive Deep"]   # the company's wording
    situation:
      - "Nightly settlement batch, no owner after reorg"
      - "Failed ~2x a month; finance fixed by hand"
    task: "Not mine. Decided to own it until it had an owner."
    actions:                       # each starts with I + a verb
      - "I traced failures to one long transaction holding locks"
      - "I split it into 5k-row chunks with idempotent upserts"
      - "I added a retry, an alert and a runbook"
      - "I proposed in planning that my team adopt the job"
    result:
      metric: "failed runs per month"
      before: "~2"
      after: "0 for six months"
      also: "finance saved ~3 h per incident"
    learned: "Ownerless systems stay broken until someone names an owner"
    follow_ups:
      - q: "Why had nobody fixed it?"
        a: "Fell between two teams after the reorg; no alert, so no pain signal"
      - q: "What did you drop to make time?"
        a: "Pushed a refactor by one sprint; agreed with my manager first"
      - q: "What would you change?"
        a: "Raise the ownership gap in week 1, not after the fix"`,
        note: 'Keep the file private and keep it short. If an entry does not fit on one screen, the story is too long to tell in three minutes.'
      },
      {
        title: 'Postgres: find the gaps in your coverage', lang: 'sql',
        code: `CREATE TABLE story (
  story_id text PRIMARY KEY,
  title    text NOT NULL,
  scope    text NOT NULL CHECK (scope IN ('self','team','multi_team','org')),
  result   text                      -- NULL = no measured result yet
);
CREATE TABLE story_family (
  story_id text REFERENCES story,
  family   text NOT NULL,
  fit      smallint NOT NULL CHECK (fit IN (1, 2)),   -- 1 primary, 2 backup
  PRIMARY KEY (story_id, family)
);

-- Families with fewer than two stories, or with no primary story
WITH fam(family) AS (VALUES ('ownership'), ('conflict'), ('failure'),
  ('ambiguity'), ('influence'), ('mentoring'), ('pressure'), ('disagree_commit'))
SELECT f.family,
       count(sf.story_id)                         AS stories,
       count(*) FILTER (WHERE sf.fit = 1)         AS primary_stories
FROM fam f
LEFT JOIN story_family sf USING (family)
GROUP BY f.family
HAVING count(sf.story_id) < 2 OR count(*) FILTER (WHERE sf.fit = 1) = 0
ORDER BY stories;

-- Stories that still lack a result, and the share with scope wider than "self"
SELECT count(*) FILTER (WHERE result IS NULL)                  AS no_result,
       round(100.0 * count(*) FILTER (WHERE scope <> 'self') / count(*)) AS pct_team_or_wider
FROM story;`,
        note: 'A spreadsheet works just as well. The point is the two checks: every family has two stories, and most stories have a measured result and a scope wider than your own task.'
      },
      {
        title: 'Python: score a draft answer (the logic behind the widget)', lang: 'python',
        code: `import string

I_WORDS  = {"i", "i'm", "i'd", "i've", "my", "me", "myself"}
WE_WORDS = {"we", "we're", "we'd", "we've", "our", "us", "team"}
TARGET   = {"S": (0.05, 0.20), "T": (0.03, 0.15), "A": (0.45, 0.70), "R": (0.12, 0.30)}

def words(text: str) -> list[str]:
    return [w.strip(string.punctuation.replace("'", "")).lower() for w in text.split()]

def score(parts: dict[str, str], wpm: int = 140) -> dict:
    counts = {k: len(words(v)) for k, v in parts.items()}
    total = sum(counts.values()) or 1
    share = {k: counts[k] / total for k in "STAR"}
    action = words(parts["A"])
    i_n = sum(w in I_WORDS for w in action)
    we_n = sum(w in WE_WORDS for w in action)
    has_number = any(ch.isdigit() for ch in parts["R"])
    minutes = total / wpm
    tips = []
    if i_n <= we_n:
        tips.append("Action says 'we' at least as often as 'I': state your own part")
    if not has_number:
        tips.append("Result has no number: add a before and an after")
    for k, (lo, hi) in TARGET.items():
        if not lo <= share[k] <= hi:
            tips.append(f"{k} is {share[k]:.0%} of the answer; aim for {lo:.0%}-{hi:.0%}")
    if not 1.5 <= minutes <= 3.5:
        tips.append(f"About {minutes:.1f} min spoken; aim for 2-3")
    return {"minutes": round(minutes, 1), "i": i_n, "we": we_n,
            "has_number": has_number, "share": share, "tips": tips}

draft = {"S": "Our nightly settlement batch had no owner and failed twice a month.",
         "T": "Nobody asked me, but I decided to fix it.",
         "A": "I traced the failures to a long transaction. I split the batch into chunks. "
              "I added an alert and a runbook, and I proposed that my team adopt the job.",
         "R": "No failed runs in six months, and finance saved 3 hours per incident."}
print(score(draft))`,
        note: 'The checks are deliberately simple: word counts, not language understanding. They catch the three most common faults (no "I", no number, wrong balance). The target bands are rules of thumb.'
      }
    ],

    related: ['design-leadership-story', 'conflict-resolution', 'stakeholder-communication', 'rfcs-adrs', 'structured-upskilling']
  });
})();
