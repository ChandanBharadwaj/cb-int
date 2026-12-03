SD.register({
  slug: 'structured-upskilling',
  domain: 9,
  title: 'Structured Upskilling',
  examples: 'Skills matrix, katas, guilds',
  tagline: 'A system design is only realistic if <b>the people who must build and run it have the skills</b>. Measure the gap, teach through <b>practice on real work</b>, and make sure no skill is held by one person only.',
  tldr: {
    problem: 'The new plan for the system needs three things the team has not used before: event streaming (services passing messages through a tool such as Kafka), Kubernetes (a system that runs software across many machines) and observability (being able to see what the running system is doing). One senior engineer knows Kafka. Nobody else has run Kubernetes in production, the live system. The training budget went on a one-day course that nobody has used since.',
    idea: 'Plan skills the way you plan any other resource. Draw a <b>skills matrix</b>: a table of people × skills with a level from 1 to 5 in each cell. The five levels come from the <b>Dreyfus</b> model: novice, advanced beginner, competent, proficient, expert. Do a <b>gap analysis</b>: compare the table with what the planned system needs. Write a <b>curriculum</b> (a learning plan) with clear goals. Then use ways of learning that force <b>regular practice on real work</b>: pairing (two people on one task), mob programming (the whole team on one task), katas (small repeated exercises), runbooks (written step-by-step procedures) and guilds (voluntary groups across teams).',
    insight: 'Training without practice fades. The <b>forgetting curve</b> (Ebbinghaus 1885, repeated in 2015) shows that people lose most of what they learned within days unless they use it. So a workshop that is not applied within days is mostly lost. Measure what people <b>do differently at work and what improves</b> (levels 3 and 4 of the Kirkpatrick model), not how many attended. And track the <b>bus factor</b> of every critical skill: how many people could leave before nobody can do it.',
    numbers: [
      { v: '5', l: 'stages of learning a skill, from novice to expert (Dreyfus & Dreyfus, 1980 report)' },
      { v: '4', l: 'levels for judging training: reaction, learning, behaviour, results (Kirkpatrick)' },
      { v: '≥ 3', l: 'people at "competent" (level 3) per critical skill (rule of thumb for bus factor)' }
    ]
  },

  intro: {
    what: 'An <b>architect</b> decides how a software system is structured: which parts exist and which technologies they use. A new design often needs technologies the team has never used. If the team cannot build and operate the design, the design is not a real option, however good it looks on paper. That is why the skills of the team are part of the job of the architect.<br><br><b>Upskilling</b> means raising the skills of the people you already have. <b>Structured</b> upskilling means doing it with a plan and a measurement, not by sending people on courses and hoping.<br><br>The plan starts with a <b>skills matrix</b>: a table with people as rows and skills as columns. Each cell holds a level from 1 to 5, taken from the <b>Dreyfus model</b>: 1 novice (follows rules), 2 advanced beginner, 3 <b>competent</b> (can do the job alone), 4 proficient, 5 expert. The level is based on evidence, such as "handled an incident alone", not on how confident someone feels.<br><br>Next comes the <b>gap analysis</b>: compare the table with the levels the new design needs. The table also shows the <b>bus factor</b> of each skill: the number of people who would have to leave (be "hit by a bus") before nobody can do it. A bus factor of 1 means one person holds the skill, and everything stops when that person is away.<br><br>Then you close the gap with <b>practice on real work</b>, repeated every week. The common formats are: <b>pairing</b> (an expert and a learner do a real task together), <b>mob programming</b> (the whole team works on one task at one screen), <b>katas</b> (small exercises repeated until they are easy), <b>runbooks</b> (written step-by-step procedures that also teach) and a <b>guild</b> (a voluntary group from several teams that shares one interest).<br><br>Why practice and not courses? Because people forget. What you hear once and do not use is mostly gone within days. Short practice repeated over weeks, called <b>spaced practice</b>, stays.',
    analogy: {
      icon: '🧗',
      title: 'Preparing a climbing team for a harder mountain',
      text: 'A guide does not hand the team a book about ice climbing the night before. They check who can do what, then practise on easier ice, rope novices to experienced climbers, and repeat the moves until they are automatic. Only then do they attempt the summit. The analogy has a limit: software skills also decay faster when unused, because tools change under you.'
    },
    problem: 'A company decides to split its one large application (a <b>monolith</b>) into small services that send each other events through Kafka. The company sends 40 engineers on a two-day course and reports "40 people trained".<br><br>For the next month no team has a Kafka task, so nobody practises. Six months later, <b>every Kafka incident is passed to the one person who set it up</b>. The bus factor is 1. When that person is on holiday, releases wait. Other teams avoid the new platform because they do not trust themselves with it.<br><br>The design is right on paper and failing in practice. The course was not the problem; the missing practice was. So the question this topic answers is: <b>how do we raise the skill of the whole team fast enough that the new design can really be built and run?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Send everyone on a course',
        text: 'Management buys a two-day course from a vendor and a licence for a video library. It is easy to arrange and easy to report ("40 people trained"), and it feels like action. <b>This works until</b> people return to their desks and have nothing to practise on.',
        scene: {
          nodes: [
            { id: 'ar', label: 'Architect', sub: 'new vision', kind: 'person', at: [210, 0] },
            { id: 'c', label: 'Vendor course', sub: '2 days', kind: 'policy', at: [210, 110] },
            { id: 't1', label: 'Team A', sub: 'attended', kind: 'team', at: [70, 220] },
            { id: 't2', label: 'Team B', sub: 'attended', kind: 'team', at: [350, 220] }
          ],
          edges: [{ from: 'ar', to: 'c' }, { from: 'c', to: 't1' }, { from: 'c', to: 't2' }],
          flow: ['ar>c', ['c>t1', 'c>t2']]
        }
      },
      {
        stage: 'breaks',
        title: 'Nobody practises, so it fades',
        text: 'Back at work, no team has a Kafka task for a month. By the time one arrives, most of the course is <b>forgotten</b>, so the work goes to the <b>one expert</b>. That person becomes a bottleneck, and a single point of failure. <b>This is the problem:</b> the money was spent, the skill did not spread, and the bus factor is still 1.',
        scene: {
          nodes: [
            { id: 'ar', label: 'Architect', sub: 'vision stalls', kind: 'person', at: [210, 0] },
            { id: 'c', label: 'Vendor course', sub: 'forgotten', kind: 'policy', at: [70, 110] },
            { id: 'ex', label: 'The one expert', sub: 'every escalation', kind: 'person', at: [350, 110] },
            { id: 't1', label: 'Team A', sub: 'avoids Kafka', kind: 'team', at: [70, 220] },
            { id: 't2', label: 'Team B', sub: 'escalates', kind: 'team', at: [350, 220] }
          ],
          edges: [{ from: 't1', to: 'ex' }, { from: 't2', to: 'ex' }, { from: 'ex', to: 'ar' }],
          flow: [['t1>ex', 't2>ex'], 'ex>ar'],
          warn: ['c', 't1'], err: ['ex'],
          badges: { ex: ['bus factor 1', 'err'], c: ['decayed', 'warn'] }
        }
      },
      {
        stage: 'fix',
        title: 'Map the gap, then practise on real work',
        text: 'A <b>skills matrix</b> shows the gap. The expert <b>pairs</b> with two people on real tasks. A short workshop is followed by <b>katas</b> every week. A <b>guild</b> keeps the skill alive across teams. Within three months, three people can handle an incident. <b>This is the fix because</b> the skill is used every week on real work, so it is not forgotten, and three people now hold it. <b>Choose otherwise</b> when the need is one rare, short task: then hire or buy the expertise for that project.',
        scene: {
          nodes: [
            { id: 'ar', label: 'Architect', sub: 'owns the plan', kind: 'person', at: [210, 0] },
            { id: 'c', label: 'Skills matrix', sub: 'gap → plan', kind: 'store', at: [70, 110] },
            { id: 'ex', label: 'Expert', sub: 'pairs, mentors', kind: 'person', at: [350, 110] },
            { id: 't1', label: 'Team A', sub: 'practises weekly', kind: 'team', at: [70, 220] },
            { id: 't2', label: 'Team B', sub: 'handles on-call', kind: 'team', at: [350, 220] }
          ],
          edges: [{ from: 'ar', to: 'c' }, { from: 'c', to: 't1' }, { from: 'ex', to: 't1', dashed: true }, { from: 'ex', to: 't2', dashed: true }],
          flow: ['ar>c', 'c>t1', ['ex>t1', 'ex>t2']],
          ok: ['t1', 't2', 'ex'],
          badges: { t2: ['bus factor 3', 'ok'] }
        }
      }
    ],
    usedBy: ['Google (g2g peer teaching)', 'Spotify (guilds)', 'Thoughtworks (architectural katas via Neal Ford)', 'Hunter Industries (mob programming)', 'Coding dojos and code retreats worldwide'],
    whenToUse: [
      'A new architecture needs skills the team <b>does not have yet</b> (streaming, Kubernetes, a new language)',
      'Critical systems depend on <b>one or two people</b> (incidents always escalate to them)',
      'Onboarding takes months and every new hire learns by <b>interrupting</b> seniors'
    ],
    whenNot: [
      'The gap is one rare, short-lived task: <b>hire or buy</b> the expertise for that project instead',
      'The real blocker is too much tooling per team: reduce load first with <a href="platform-engineering.html">Platform Engineering</a>',
      'There is no time to practise at all: fix capacity first, or the plan will be training without practice'
    ],
    glossary: [
      { term: 'Upskilling', def: 'Raising the skills of the people already in the team, as opposed to hiring new people who have them.' },
      { term: 'Skills matrix', def: 'A table of people × skills with a rated level in each cell. It is used to find gaps and skills held by only one person.' },
      { term: 'Gap analysis', def: 'Comparing the levels people have now with the levels the planned system needs.' },
      { term: 'Dreyfus model', def: 'A five-stage model of learning a skill: 1 novice, 2 advanced beginner, 3 competent, 4 proficient, 5 expert. A novice follows rules; an expert acts from experience.' },
      { term: 'Bus factor', def: 'How many people would have to leave before nobody can maintain a skill or system. Higher is safer. 1 is a risk.' },
      { term: 'T-shaped skills', def: 'Broad working knowledge across many areas (the top bar of the T) plus deep expertise in one (the stem).' },
      { term: 'Pairing', def: 'Two people work on one task at one computer. For teaching, the learner types (the "driver") and the expert guides.' },
      { term: 'Code kata', def: 'A small programming exercise repeated on purpose to become fluent (term from Dave Thomas).' },
      { term: 'Mob programming', def: 'The whole team works on one thing at one computer and takes turns typing (Woody Zuill).' },
      { term: 'Runbook', def: 'A written step-by-step procedure for an operational task, such as recovering from a failure.' },
      { term: 'Community of practice / guild', def: 'People who share a concern and get better at it by meeting regularly (Wenger). A guild is one: voluntary and across teams.' },
      { term: 'Spaced practice', def: 'Repeating practice over several sessions spread in time. It is remembered far better than one long session.' },
      { term: 'Forgetting curve', def: 'The finding that memory of new material drops quickly in the first days unless it is used or repeated (Ebbinghaus).' },
      { term: 'Bloom levels', def: 'A ladder of learning goals from Bloom\'s taxonomy: remember, understand, apply, analyse, evaluate, create. A talk reaches "understand"; practice is needed for "apply" and above.' },
      { term: 'Kirkpatrick levels (L1, L2, L3, L4)', def: 'Four ways to judge training. L1 reaction: did people like it? L2 learning: can they do it in an exercise? L3 behaviour: do they do it at work? L4 results: did the organisation improve?' },
      { term: 'DORA metrics', def: 'DORA stands for DevOps Research and Assessment, a research group. Its measures of software delivery include change failure rate (the share of releases that cause a failure) and time to restore service.' },
      { term: 'KPI', def: 'Key performance indicator: a number an organisation uses to judge success.' },
      { term: 'PR', def: 'Pull request: a proposed code change that a colleague reviews before it is merged.' },
      { term: 'DDD', def: 'Domain-driven design: a way of structuring software around the concepts of the business.' },
      { term: 'L&amp;D', def: 'Learning and development: the central department that organises training in a company.' },
      { term: 'On-call / escalation', def: 'Being on call means it is your turn to respond to failures. An escalation is passing a problem to someone more expert.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Start from the architecture</b>: work out the required skills and target levels from the planned design and its runbooks (step-by-step operating procedures)',
      '<b>Measure before teaching</b>: a skills matrix whose levels are based on evidence (what someone has done, not what they feel)',
      '<b>Write learning objectives</b> as behaviour you can observe ("can roll back a failed release without help"), each matched to a Bloom level such as "apply"',
      '<b>Learn on real work</b>: pairing, mob programming and runbook drills on actual tasks, not only classroom time',
      '<b>Space the practice</b>: short sessions every week beat one long event; repeat before the skill fades',
      '<b>Spread the knowledge</b>: every critical skill reaches 3 or more competent people; experts teach as part of their job'
    ],
    nonFunctional: [
      '<b>Bus factor</b> ≥ 3 at "competent" or above for every critical skill (rule of thumb)',
      '<b>Escalations</b> to the top expert down by half within six months (measured from incident tickets)',
      '<b>Time to first change</b> for new hires (their first change merged and released) under 2 weeks',
      '<b>Protected learning time</b> of 5–10% of working time, visible in planning (rule of thumb)',
      'Delivery measures from DevOps Research and Assessment (DORA), such as <b>change failure rate</b> and <b>time to restore</b>, stable or improving on the new technology',
      '<b>Matrix refreshed</b> every quarter; cells that are out of date are flagged'
    ],
    outOfScope: [
      '<b>Training without practice</b>: courses with no follow-up work on the skill within days',
      '<b>Attendance as the key performance indicator (KPI)</b>: counting seats instead of changed behaviour',
      '<b>Skills matrix as a performance ranking</b>: people inflate their scores and stop admitting gaps',
      '<b>Hero culture</b>: rewarding the one person who fixes everything instead of the one who teaches others',
      'A <b>mandatory guild</b>: communities of practice die when attendance is compulsory'
    ]
  },

  calculator: {
    intro: 'This estimates how long it takes to close a skills gap, and how many people will then hold each skill. Levels use the Dreyfus scale: 1 novice, 2 advanced beginner, 3 competent, 4 proficient, 5 expert. You enter the team size, the number of <b>critical skills</b> (skills the new design cannot work without), the <b>average level now</b> and the <b>average level you want</b>, how many hours of practice one level step takes, and how many hours a week each person can learn. What to look for: the <b>weeks to target</b>, and the last two outputs, which show how many people can do each skill alone before and after. Try this: lower the critical skills from 6 to 3 and the weeks halve. Choosing fewer skills is the cheapest way to finish sooner.',
    inputs: [
      { id: 'team', label: 'People in the team(s)', help: 'How many engineers take part in the plan.', min: 2, max: 200, value: 24, log: true },
      { id: 'skills', label: 'Critical skills to learn', help: 'Skills the new design cannot work without. Fewer is faster: every skill added here adds weeks.', min: 1, max: 20, value: 6 },
      { id: 'cur', label: 'Average level now (1 novice – 5 expert)', help: 'The average of the matrix cells today. 2 means advanced beginner: can follow instructions but needs help.', min: 1, max: 5, step: 0.1, value: 2.0 },
      { id: 'tgt', label: 'Average level you want', help: 'The average level the new design needs. 3 means competent: can do the job alone.', min: 1, max: 5, step: 0.1, value: 3.0 },
      { id: 'hpl', label: 'Practice hours to rise one level', help: 'Hours of hands-on practice one person needs to move one level in one skill. An estimate; higher levels need far more.', min: 5, max: 200, value: 40, unit: 'h' },
      { id: 'hpw', label: 'Learning hours per person per week', help: 'Time each person is given to learn. More is faster, but it is taken from delivery work. 4 h is half a day.', min: 0.5, max: 16, step: 0.5, value: 4, unit: 'h' }
    ],
    outputs: [
      { label: 'Level steps each person must climb (skills × gap)', help: 'Number of skills times the gap between the level now and the level wanted. Lower means less to learn.', f: (v) => Math.round(Math.max(0, v.tgt - v.cur) * v.skills * 10) / 10 },
      { label: 'Total learning hours (whole team)', help: 'The full cost of the plan in hours: people × steps × hours per step. Lower is cheaper.', fmt: 'num', unit: 'h', f: (v) => Math.round(v.team * v.skills * Math.max(0, v.tgt - v.cur) * v.hpl) },
      { label: 'Weeks to reach the target (everyone learns at the same time)', help: 'Steps per person × hours per step ÷ hours per week. Lower is better.', unit: 'weeks', f: (v) => Math.ceil(v.skills * Math.max(0, v.tgt - v.cur) * v.hpl / v.hpw) },
      { label: 'Share of a 40-hour week spent learning', help: 'Learning hours ÷ 40. Around 5–10% is a common rule of thumb; much more slows delivery.', fmt: 'pct', f: (v) => v.hpw / 40 },
      { label: 'People who can do each skill alone (level 3 or above): now', help: 'The estimated bus factor per skill today. Higher is safer; below 3 is a risk.', f: (v) => { const p = (m) => 1 / (1 + Math.exp(-1.702 * (m - 2.5))); return (v.team * p(v.cur)).toFixed(1); } },
      { label: 'People who can do each skill alone: at the target (bus factor)', help: 'The same estimate once the target level is reached. Higher is safer.', f: (v) => { const p = (m) => 1 / (1 + Math.exp(-1.702 * (m - 2.5))); return (v.team * p(v.tgt)).toFixed(1); } }
    ],
    note: '<b>How the numbers are worked out.</b> Weeks = skills × level gap × hours per step ÷ weekly hours. This assumes everyone learns at the same time and practises every week. Hours per level step is an <em>estimate</em>: the early steps are fast, and the move to proficient and expert takes far longer (often years). The last two outputs assume that the levels of the people in one skill are spread around the average, with most people within about one level of it (a <em>normal approximation</em> with a standard deviation of one level), and they count the people at 3 or above. <b>What to notice:</b> with the default values the plan takes 60 weeks at half a day a week, so pick few critical skills. And an average can hide a risk: if the average is high but one person holds all of it, the real bus factor is lower. Check the matrix, not the average.'
  },

  api: [
    { m: 'YAML', p: 'skills-matrix.yaml', d: 'People × skills with a Dreyfus level (1–5), the <b>evidence</b> for it (an incident handled, a pull request (PR), a design), and a date. It lists which skills are <b>critical</b> for the planned architecture and the target level for each.' },
    { m: 'DOC', p: 'Learning path / curriculum', d: 'For each skill: learning objectives written as behaviour you can observe, the Bloom level each one aims at, the formats (pairing, kata, workshop), the practice schedule and the <b>proof of skill</b> (for example "led a practice switch to the backup system").' },
    { m: 'DOC', p: 'Runbooks and playbooks', d: 'Step-by-step operating procedures that also work as teaching material: every step says <b>what</b>, <b>why</b>, and how to check it worked. Practised in planned failure exercises (game days) and pairing sessions.' },
    { m: 'DOC', p: 'Onboarding path', d: 'A week-by-week plan for a new hire: setting up their environment, a buddy, a first small change released to production in week 1–2, watching the on-call engineer (shadowing), then doing on-call while the experienced engineer watches (reverse shadowing).' },
    { m: 'POLICY', p: 'Learning time and budget', d: 'How much working time is protected for learning (for example a fixed half-day a week), the budget per person, and who approves it. It is visible in sprint planning so it is not the first thing cut.' },
    { m: 'SLO', p: 'Capability goals', d: 'Written like a service level objective (SLO), a measurable target you commit to, but for skills. Goals per quarter: bus factor ≥ 3 for each critical skill, escalations to experts halved, time to first change for new hires &lt; 2 weeks.' }
  ],
  dataModel: [
    { name: 'skill', store: 'Skills catalog', fields: [['skill_id', 'text', 'pk'], ['name', 'text'], ['critical', 'bool', 'idx'], ['target_level', 'smallint'], ['min_competent', 'smallint'], ['architecture_ref', 'text']], note: '<code>architecture_ref</code> links each skill to the Architecture Decision Record (ADR) or the component that needs it, so the matrix tracks the architecture.' },
    { name: 'skill_assessment', store: 'Skills matrix', fields: [['person_id', 'text', 'pk'], ['skill_id', 'text', 'pk'], ['level', 'smallint 1–5'], ['evidence', 'text'], ['assessed_on', 'date', 'idx'], ['last_practised', 'date', 'idx']], note: '<code>last_practised</code> lets you flag skills that are decaying from disuse.' },
    { name: 'learning_activity', store: 'Learning log', fields: [['activity_id', 'uuid', 'pk'], ['kind', 'pair | mob | kata | workshop | guild | talk'], ['skill_id', 'text', 'fk'], ['participants', 'text[]'], ['hours', 'numeric'], ['held_on', 'date', 'idx']] },
    { name: 'impact_measure', store: 'Outcome tracker', fields: [['skill_id', 'text', 'pk'], ['quarter', 'text', 'pk'], ['bus_factor', 'smallint'], ['expert_escalations', 'int'], ['change_failure_rate', 'numeric'], ['time_to_restore_h', 'numeric']], note: 'Kirkpatrick levels 3–4: behaviour and results, joined to the activities that preceded them.' }
  ],

  architecture: {
    title: 'The upskilling loop: from target architecture to measured capability',
    nodes: [
      { id: 'lead', label: 'Engineering manager', sub: 'protects time', kind: 'person', wide: [120, 40], tall: [70, 0], tip: 'Funds the plan: a fixed share of capacity and a learning budget, defended in planning.' },
      { id: 'arch', label: 'Architect', sub: 'target architecture', kind: 'person', wide: [400, 40], tall: [210, 0], tip: 'Works out which skills the new design needs and at what level. Owns the learning plan together with the managers.' },
      { id: 'mx', label: 'Skills matrix', sub: 'people × skills', kind: 'store', wide: [680, 40], tall: [350, 0], tip: 'Dreyfus levels 1–5 with evidence. Shows gaps and the bus factor per critical skill.' },
      { id: 'cur', label: 'Learning path', sub: 'objectives · Bloom', kind: 'policy', wide: [260, 150], tall: [210, 110], tip: 'Goals you can observe, the way each one is learned, and a schedule of short practice spread over weeks (spaced practice).' },
      { id: 'gap', label: 'Gap analysis', sub: 'target − current', kind: 'policy', wide: [680, 150], tall: [350, 110], tip: 'Which skills are below target, and which have fewer than three competent people.' },
      { id: 'rb', label: 'Runbooks', sub: 'teach + operate', kind: 'store', wide: [880, 150], tall: [70, 110], tip: 'Operational procedures written so a competent engineer can follow them and learn why each step exists.' },
      { id: 'ws', label: 'Workshops · katas', sub: 'teach, then drill', kind: 'team', wide: [120, 260], tall: [70, 220], tip: 'Short teaching sessions followed by weekly katas so the new skill is practised, not just heard.' },
      { id: 'pair', label: 'Pairing · mob', sub: 'learn on real work', kind: 'team', wide: [330, 260], tall: [210, 220], tip: 'Pairing: an expert and a learner on a real task. Mob programming: the whole team on one hard problem.' },
      { id: 'guild', label: 'Guild', sub: 'community of practice', kind: 'team', wide: [540, 260], tall: [350, 220], tip: 'Voluntary and open to every team. Keeps a skill alive after the project ends and spreads good ways of working.' },
      { id: 'team', label: 'Product teams', sub: 'apply on the job', kind: 'team', wide: [330, 370], tall: [210, 330], tip: 'The skill only counts when it shows up in normal work: designs, reviews, on-call.' },
      { id: 'prod', label: 'New platform', sub: 'built + operated', kind: 'service', wide: [600, 370], tall: [70, 440], tip: 'The target architecture, now feasible because the people can build and run it.' },
      { id: 'meas', label: 'Impact', sub: 'Kirkpatrick · DORA', kind: 'policy', wide: [860, 370], tall: [350, 440], tip: 'Measures behaviour and results (Kirkpatrick levels 3 and 4) and delivery measures from DevOps Research and Assessment (DORA): escalations, time to restore service, change failure rate, bus factor.' }
    ],
    edges: [
      { from: 'arch', to: 'mx', label: 'needs' },
      { from: 'mx', to: 'gap' },
      { from: 'gap', to: 'cur' },
      { from: 'lead', to: 'cur', dashed: true, label: 'time' },
      { from: 'cur', to: 'ws' },
      { from: 'cur', to: 'pair' },
      { from: 'cur', to: 'guild' },
      { from: 'rb', to: 'pair', dashed: true },
      { from: 'ws', to: 'team' },
      { from: 'pair', to: 'team' },
      { from: 'guild', to: 'team' },
      { from: 'team', to: 'prod' },
      { from: 'prod', to: 'meas' },
      { from: 'meas', to: 'gap', dashed: true, bend: 0.2, label: 're-assess' }
    ]
  },

  scenarios: [
    {
      id: 'plan', title: 'From a new design to a learning plan', tone: 'ok',
      steps: [
        { text: 'The architect lists what the new event-driven design needs: <b>Kafka</b> (event streaming), <b>Kubernetes</b> (running software on many machines), <b>observability</b> (seeing what the system does) and <b>domain-driven design (DDD)</b>. Each gets a target level and a "critical" flag.', flow: ['arch>mx'], badges: { arch: 'target' } },
        { text: 'The <b>skills matrix</b> is filled in using evidence: "moved Kafka data between servers in production" counts, "watched a video" does not. The gap analysis shows a problem: only one person can handle Kafka. The bus factor is 1.', status: 'problem', flow: ['mx>gap'], err: ['gap'], badges: { gap: ['Kafka: 1 person', 'err'] } },
        { text: 'The learning path sets goals you can observe, such as "can find out why messages are piling up, without help". On the Bloom ladder this is <b>apply / analyse</b>, which needs practice, not a talk. The manager protects <b>half a day a week</b> for it.', status: 'correct', flow: ['gap>cur', 'lead>cur'], badges: { cur: '4 h/week' } },
        { text: 'The expert <b>pairs</b> with two engineers on real tasks. A workshop is followed by weekly <b>katas</b>. A guild starts for the whole organisation. <b>This is the fix:</b> the skill is used every week, so it is not forgotten.', status: 'fix', flow: [['cur>ws', 'cur>pair', 'cur>guild']], ok: ['pair'] },
        { text: 'The skill now shows up in normal work. After three months, three people handle Kafka incidents, and the matrix is filled in again to find the next gap.', status: 'correct', flow: ['pair>team', 'team>prod', 'prod>meas', 'meas>gap'], ok: ['team', 'prod'], badges: { meas: ['bus factor 3', 'ok'] }, tone: 'ok' },
        { text: '<b>The result: the bus factor went from 1 to 3, and the design can be run.</b> Use this full loop (matrix, gap, plan, practice, measure) when a new design needs skills the team lacks. When the need is one rare, short task, it is too much: hire or buy that expertise.', status: 'choose', nodes: ['mx', 'meas'], ok: ['meas'], badges: { mx: ['measure first', 'info'] } }
      ]
    },
    {
      id: 'decay', title: 'A course with no practice afterwards', tone: 'err',
      steps: [
        { text: 'A two-day workshop on Kubernetes for 30 people. The feedback forms are excellent: 4.7 out of 5. But a feedback form only measures whether people liked it. This is Kirkpatrick <b>level 1</b>, reaction, the weakest of the four levels.', status: 'problem', flow: ['cur>ws', 'ws>team'], badges: { ws: '4.7 / 5' } },
        { text: 'No task in the next six weeks needs the skill, and nothing is scheduled to <b>practise</b> it. People forget most of what they do not use (the forgetting curve). <b>This is the problem.</b>', status: 'problem', nodes: ['team'], warn: ['team'], badges: { team: ['unused', 'warn'] } },
        { text: 'The first real Kubernetes incident goes straight to the one platform expert. What people do at work <b>did not change</b> (level 3, behaviour), so the organisation did not improve either (level 4, results). <b>The course was wasted.</b>', status: 'wrong', flow: ['team>prod'], err: ['prod', 'team'], badges: { prod: ['escalated', 'err'] }, tone: 'err' },
        { text: '<b>The fix:</b> tie every workshop to <b>practice within days</b>: a kata the next week, a real task done in a pair, a runbook drill. And measure what people do at work, not how many attended.', status: 'fix', flow: ['rb>pair', 'pair>team'], ok: ['pair', 'team'], tone: 'ok' },
        { text: '<b>A course alone is right</b> only to introduce a topic, so people know what exists. <b>It is the wrong choice</b> for any critical skill people must be able to do alone: that needs practice on real work every week.', status: 'choose', nodes: ['ws', 'pair'], warn: ['ws'], ok: ['pair'], badges: { ws: ['awareness only', 'warn'], pair: ['builds skill', 'ok'] } }
      ]
    },
    {
      id: 'bus', title: 'The only expert resigns', tone: 'warn',
      steps: [
        { text: 'The only person at <b>expert</b> level in the payment ledger (the system that records every payment) gives notice. Four weeks are left. The bus factor is 1, and the "bus" has arrived.', status: 'problem', nodes: ['mx'], err: ['mx'], badges: { mx: ['bus factor 1', 'err'] }, tone: 'err' },
        { text: 'Emergency plan: the expert stops all feature work and <b>pairs full time</b>. The learner types (is the "driver") and the expert guides, so the learner builds the skill by doing.', status: 'fix', flow: ['cur>pair', 'pair>team'], warn: ['pair'], badges: { pair: 'full time' } },
        { text: 'Every incident they handle together is written up as a <b>runbook</b>, and someone who did not write it checks that it can be followed. Knowledge that was only in one head (tacit knowledge) is now on paper.', status: 'fix', flow: ['rb>pair'], ok: ['rb'] },
        { text: 'Two people reach "competent" before the last day. The bus factor is now 2: better, but below the target of 3, and four weeks of feature work were lost.', status: 'tradeoff', flow: ['meas>gap'], ok: ['team'], badges: { gap: ['bus factor 2', 'warn'] }, tone: 'warn' },
        { text: '<b>The lesson:</b> the emergency plan works, but it is expensive and rushed. <b>Choose to act earlier:</b> treat a bus factor of 1 on a critical skill as a known risk and start pairing before anyone resigns. Full-time pairing is the right choice only when you have run out of time.', status: 'choose', nodes: ['mx', 'pair'], badges: { mx: ['act at bus factor 1', 'info'] } }
      ]
    },
    {
      id: 'scale', title: 'Many teams: 20 teams must learn one new platform', tone: 'info',
      steps: [
        { text: 'Twenty teams must start using the new platform. One architect cannot pair with 160 engineers. <b>This is the problem:</b> pairing is the best way to learn, and it does not scale by itself.', status: 'problem', nodes: ['arch', 'team'], warn: ['arch'], badges: { arch: ['1 : 160', 'warn'] } },
        { text: '<b>The fix is "train the trainer".</b> A small <b>enabling group</b> teaches one <b>champion</b> per team in mob sessions. Each champion then pairs with people inside their own team.', status: 'fix', flow: ['cur>pair', 'pair>team'], badges: { pair: 'champions' } },
        { text: 'A <b>guild</b> (a community of practice) meets every two weeks: people show what they built, do a kata, and review an incident. It is voluntary and run by the engineers themselves, which keeps people coming.', status: 'correct', flow: ['cur>guild', 'guild>team'], ok: ['guild'] },
        { text: '<b>Runbooks</b> and an onboarding path carry the knowledge to new hires without a meeting. The platform team tracks how many teams use the platform and how many incidents are passed to experts.', status: 'correct', flow: ['rb>pair', 'team>prod', 'prod>meas'], ok: ['rb', 'meas'], tone: 'ok' },
        { text: '<b>For one team,</b> the expert pairs directly. <b>For many teams,</b> choose champions plus a guild plus written runbooks, so the knowledge spreads without the expert in every room. <b>Do not make the guild compulsory:</b> it then turns into one more meeting and dies.', status: 'choose', nodes: ['pair', 'guild', 'rb'], ok: ['guild'], badges: { guild: ['voluntary', 'ok'] } }
      ]
    },
    {
      id: 'measure', title: 'Did the training work? Four levels of proof', tone: 'info',
      steps: [
        { text: 'The Kirkpatrick model gives four levels of proof, from weak to strong. <b>Level 1 (L1), reaction</b>: did people find it useful? A feedback form. Cheap to collect, and <b>weak</b>: liking a course does not mean you can do the work.', status: 'tradeoff', nodes: ['ws'], badges: { ws: 'L1' } },
        { text: '<b>Level 2 (L2), learning</b>: can they do it in a safe exercise? A kata, or a runbook drill in a test environment (a sandbox). Better, but still not real work.', status: 'tradeoff', nodes: ['pair'], badges: { pair: 'L2' } },
        { text: '<b>Level 3 (L3), behaviour</b>: do they do it on the job? Count pull requests (PRs), code reviews, and incidents handled without passing them to an expert. <b>This is the proof that the skill arrived.</b>', status: 'correct', flow: ['pair>team'], badges: { team: 'L3' } },
        { text: '<b>Level 4 (L4), results</b>: did the organisation improve? Time to restore service, the share of releases that cause a failure (change failure rate), time from idea to release, fewer escalations.', status: 'correct', flow: ['team>prod', 'prod>meas'], ok: ['meas'], badges: { meas: ['L4', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose levels 3 and 4</b> to judge whether a learning plan worked and to decide what to change. <b>Use level 1</b> only to improve the session itself (room, speed, examples). <b>Never report attendance as success:</b> it shows that people came, not that anything changed.', status: 'choose', nodes: ['meas', 'ws'], ok: ['meas'], badges: { meas: ['judge by L3–L4', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask one question for each skill: <b>must people be able to do this alone, or only know that it exists?</b> The answer picks the way to learn. One plan normally mixes several.', status: 'choose', nodes: ['gap', 'cur'], badges: { gap: ['do it, or know of it?', 'info'] } },
        { text: '<b>Only know that it exists (awareness):</b> a talk or a course is enough. It is cheap per person and reaches many people at once.', status: 'correct', flow: ['cur>ws', 'ws>team'], ok: ['ws'], badges: { ws: ['talk / course', 'ok'] } },
        { text: '<b>Must do it alone, and an expert exists:</b> pair on real tasks with the learner typing. This is the fastest way to move a skill from one person to another.', status: 'correct', flow: ['cur>pair', 'pair>team'], ok: ['pair'], badges: { pair: ['pair on real work', 'ok'] } },
        { text: '<b>Must do it alone, and no expert exists yet:</b> a workshop, then katas every week, so the group builds the skill together and does not forget it.', status: 'correct', flow: ['cur>ws', 'ws>team'], ok: ['ws'], badges: { ws: ['workshop + weekly katas', 'ok'] } },
        { text: '<b>Many teams, or a skill that must stay alive for years:</b> add a voluntary guild, champions in each team, and runbooks that new hires can follow.', status: 'correct', flow: ['cur>guild', 'guild>team', 'rb>pair'], ok: ['guild', 'rb'], badges: { guild: ['keeps it alive', 'ok'] } },
        { text: '<b>Never:</b> a course with no practice after it; a critical skill held by one person; attendance as the measure of success; or a skills matrix used to rank people (they will then hide their gaps).', status: 'wrong', nodes: ['mx', 'meas'], err: ['mx'], badges: { mx: ['no bus factor 1', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'You are planning how a group of 40 engineers learns the skills for a new architecture over six months. Each row is one real choice; pick an option or move the slider. Then read the diagram, the meters and the verdict below. A green bar is good and a red bar is bad. The numbers are <em>illustrative</em>. They follow three ideas from this page: doing beats listening, a little every week beats one big event, and measuring what people do beats counting who attended.',
    meterHelp: {
      'Skill growth (2 quarters)': 'How many Dreyfus levels (1 novice to 5 expert) the average person gains in six months. Higher is better.',
      'Retention after 3 months': 'Share of what was learned that people can still do three months later. Higher is better.',
      'Delivery impact': 'How much the learning improves real work: faster recovery from failures, fewer failed releases (Kirkpatrick level 4, results). Higher is better. Too much learning time lowers it.',
      'Cost (capacity spent)': 'Share of the working time of the group that goes into learning and organising it. Lower is cheaper; a fuller bar means lower cost.',
      'Engagement': 'How willingly people take part. Higher is better.',
      'Bus factor (critical skill)': 'Number of people who can do a critical skill alone. Higher is safer; 3 or more is the target, 1 is a risk.'
    },
    controls: [
      { id: 'fmt', label: 'How people learn', hint: 'The mix of learning formats you pay for.', type: 'seg', value: 'mix', options: [
        { v: 'talks', l: 'Talks / courses only', hint: 'People listen. Cheap and easy to arrange. With no practice, most of it is forgotten within weeks.' }, { v: 'ws', l: 'Workshops + katas', hint: 'A hands-on session, then a small exercise (a kata) every week. Real practice, but on exercises, not on real work.' }, { v: 'mix', l: 'Pairing + mob + guild', hint: 'People learn on real tasks next to someone who knows, and a voluntary guild keeps the skill alive. Best growth; it takes time from experts.' }] },
      { id: 'time', label: 'Working time protected for learning', hint: 'The share of each week reserved for learning, which nobody may plan other work into. 10% is half a day a week. Below about 10% learning is slow; above about 15% delivery suffers.', type: 'range', min: 0, max: 20, step: 1, value: 10, unit: '%', fmt: (v) => v + '% of capacity' },
      { id: 'meas', label: 'What you measure', hint: 'How you decide whether the learning worked.', type: 'seg', value: 'applied', options: [
        { v: 'attend', l: 'Attendance / satisfaction', hint: 'Count who came and whether they liked it. Easy to collect. It does not tell you whether anyone can do the work.' }, { v: 'applied', l: 'What people do at work', hint: 'Count incidents handled without help, changes released, escalations to experts. Harder to collect; it shows real change and lets you adjust the plan.' }] },
      { id: 'own', label: 'Who owns the plan', hint: 'Who decides what is taught and why.', type: 'seg', value: 'arch', options: [
        { v: 'central', l: 'Central training department', hint: 'The learning and development (L&amp;D) department runs it. Good at logistics for many people. It rarely knows the new design, so the content becomes generic.' }, { v: 'arch', l: 'Architect-led', hint: 'The architect picks the skills from the new design. Most relevant content; it costs the architect time.' }, { v: 'peer', l: 'Peer-led', hint: 'Engineers teach each other. Cheap, and people like it. It can drift away from the skills that matter most.' }] }
    ],
    evaluate(s) {
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const t = s.time / 100;
      const practice = { talks: 0.15, ws: 0.55, mix: 0.9 }[s.fmt];             // share of learning that is hands-on
      const relevance = { central: 0.5, arch: 0.9, peer: 0.75 }[s.own];         // tied to the target architecture?
      const timeF = clamp(t / 0.1);                                              // saturates at 10 %
      let growth = clamp(0.1 + 0.75 * practice * relevance * (0.3 + 0.7 * timeF) + (s.meas === 'applied' ? 0.08 : 0));
      let retention = clamp(0.15 + 0.7 * practice + (s.meas === 'applied' ? 0.1 : -0.05) + (s.own === 'peer' ? 0.05 : 0) - (t === 0 ? 0.15 : 0));
      let delivery = clamp(growth * retention * 1.3 - Math.max(0, t - 0.1) * 2.5 - (s.fmt === 'mix' ? 0.03 : 0));
      const costPct = Math.round(s.time + { talks: 2, ws: 3, mix: 4 }[s.fmt] + (s.own === 'central' ? 2 : 0));
      let engage = clamp({ talks: 0.35, ws: 0.6, mix: 0.75 }[s.fmt] + { central: -0.1, arch: 0.05, peer: 0.15 }[s.own] + (s.meas === 'attend' ? -0.05 : 0) - (t === 0 ? 0.25 : 0));
      const bus = Math.max(1, Math.round(1 + 4 * growth * retention * (s.fmt === 'mix' ? 1.2 : s.fmt === 'ws' ? 0.8 : 0.4)));
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Skill growth (2 quarters)', v: '+' + (growth * 1.5).toFixed(1) + ' levels', s: growth, hint: 'illustrative' },
        { k: 'Retention after 3 months', v: Math.round(retention * 100) + '%', s: retention },
        { k: 'Delivery impact', v: lvl(delivery), s: delivery, hint: 'Kirkpatrick L4' },
        { k: 'Cost (capacity spent)', v: '≈ ' + costPct + '%', s: clamp(1 - costPct / 25) },
        { k: 'Engagement', v: lvl(engage), s: engage },
        { k: 'Bus factor (critical skill)', v: String(bus), s: clamp((bus - 1) / 3) }
      ];
      const notes = [];
      if (s.fmt === 'talks') notes.push('Talks and courses make people aware of a topic (the Bloom levels "remember" and "understand"), but they do not give the ability to <b>apply</b> it. Without practice it fades within weeks.');
      if (s.fmt === 'ws') notes.push('Workshops followed by <b>weekly katas</b> give practice spread over time. Add real tasks done in pairs to reach the "apply" and "analyse" levels.');
      if (s.fmt === 'mix') notes.push('Pairing and mob programming are learning <b>on real work</b>: knowledge spreads while the work gets done, and the guild keeps it alive.');
      if (s.time === 0) notes.push('With <b>no protected time</b>, learning is the first thing dropped in every planning round. Expect the plan to stall.');
      if (s.time > 15) notes.push('Above about 15% the time comes straight out of delivery. It pays off only if the skills gap is blocking the planned work.');
      if (s.meas === 'attend') notes.push('Attendance is Kirkpatrick level 1. It tells you people showed up, not that their <b>behaviour</b> changed. Track escalations and incidents handled.');
      if (s.own === 'central') notes.push('A central training department handles logistics for many people but rarely knows the new architecture, so the content drifts towards generic courses.');
      if (s.own === 'peer') notes.push('Peer-led learning (such as teaching sessions between colleagues, or guilds) is engaging and cheap, but it needs an architect to keep it pointed at the <b>critical</b> gaps.');
      let verdict;
      if (s.fmt === 'talks' && s.meas === 'attend') verdict = '❌ <b>Bad for any skill people must use: this is training for show.</b> Many seats filled, little lasting skill, and no way to notice. <b>To fix it:</b> change "How people learn" to a format with practice, and measure what people do at work.';
      else if (s.time === 0) verdict = '❌ <b>Bad: no time, no learning.</b> Whatever format you choose, it will be dropped for delivery work. <b>To fix it:</b> protect at least a few hours a week (5–10%).';
      else if (s.fmt === 'talks') verdict = '⚠ <b>Good only for awareness.</b> Fine for introducing a topic. Courses alone rarely take people past advanced beginner (level 2). <b>To fix it for critical skills:</b> add pairing or katas.';
      else if (s.meas === 'attend') verdict = '⚠ <b>Good formats, but you cannot see the result.</b> You will not know whether the plan works or what to adjust. <b>To fix it:</b> measure what people do at work.';
      else if (s.time > 15) verdict = '⚠ <b>Works, but expensive.</b> Good for a short push when the skills gap blocks the planned work. Too costly as a permanent setting. <b>To fix it:</b> drop to 5–10% once the critical gaps close.';
      else if (s.fmt === 'mix' && s.own !== 'central') verdict = '✅ <b>Good for a team that must build and run a new architecture.</b> People practise on real work, the plan is owned by someone close to the design, and success is judged by what changes at work. The cost: expert time and a protected slot every week.';
      else verdict = '👍 <b>Good: a solid plan.</b> To get more from it, tie the content to the new architecture (architect-led or peer-led) and add practice on real tasks in pairs.';
      const flow = (s.fmt === 'talks' ? ['cur>ws', 'ws>team'] : s.fmt === 'ws' ? ['cur>ws', 'ws>team'] : [['cur>pair', 'cur>guild'], 'pair>team']).concat(['team>prod', 'prod>meas']);
      return {
        metrics, verdict, notes, flow,
        labels: {
          ws: { label: s.fmt === 'talks' ? 'Talks · courses' : 'Workshops · katas', sub: s.fmt === 'talks' ? 'listen only' : 'teach, then drill' },
          cur: { label: 'Learning path', sub: { central: 'central L&D', arch: 'architect-led', peer: 'peer-led' }[s.own] },
          lead: { label: 'Engineering manager', sub: s.time + '% time' },
          meas: { label: 'Impact', sub: s.meas === 'attend' ? 'attendance only' : 'Kirkpatrick L3–L4' }
        },
        hot: s.fmt === 'mix' ? ['pair', 'guild'] : s.fmt === 'ws' ? ['ws'] : [],
        warn: (s.meas === 'attend' ? ['meas'] : []).concat(s.own === 'central' ? ['cur'] : []),
        err: (s.time === 0 ? ['lead'] : []).concat(s.fmt === 'talks' ? ['ws'] : []),
        ok: s.fmt === 'mix' && s.meas === 'applied' ? ['team', 'prod'] : [],
        badges: { mx: ['bus factor ' + bus, bus >= 3 ? 'ok' : bus === 2 ? 'warn' : 'err'], team: ['retain ' + Math.round(retention * 100) + '%', retention > 0.6 ? 'ok' : 'warn'] }
      };
    }
  },

  widget: {
    title: 'Team skills heat-map: practice, forgetting and bus factor',
    caption: 'A table of six people (rows) and five skills (columns). Each cell shows a <b>level</b> from 1 (novice) to 5 (expert) on the Dreyfus scale; darker green is higher. The columns are Kafka, K8s (Kubernetes), OTel (OpenTelemetry, a tool for observability), DDD (domain-driven design) and Go (a programming language); a star marks a critical skill. The bottom row is the <b>bus factor</b>: how many people are at level 3 or above. Red means 1, a risk; green means 3 or more, safe. <b>Tap a cell</b> to choose a learner and a skill, press a training plan, then press <b>+1 week</b> or <b>+4 weeks</b>. Try this order: select Fay · Kafka, press <b>Workshop only</b> and advance 8 weeks. The level jumps to 1.6 and then slides back towards 1, because nothing was practised: the wrong choice for a critical skill. Press Reset, select the same cell, press <b>Pair with expert</b> and advance 6 weeks: the level climbs every week to about 2.5. Press <b>Pair with expert</b> again and advance 6 more weeks: Fay passes level 3 and the Kafka bus factor rises from 1 to 2. Then press <b>Start guild</b> so the skill keeps being used; without any practice even this gain slowly shrinks. The log says after each step whether the result is good or bad.'
  },

  realWorld: {
    intro: 'The ideas are older than software: skill stages from 1980, communities of practice from 1991, and a forgetting curve from 1885 that was replicated in 2015. Each item links to its source.',
    timeline: [
      { when: '1980', who: 'Stuart & Hubert Dreyfus', title: 'A five-stage model of skill acquisition', text: 'An 18-page report for the US Air Force Office of Scientific Research, UC Berkeley. As people gain skill they depend <b>less on abstract rules and more on concrete experience</b>. The report named novice, competence, proficiency, expertise and mastery; the later book <i>Mind over Machine</i> (1986) uses novice, advanced beginner, competent, proficient, expert.', src: 0 },
      { when: '1885 → 2015', who: 'Murre & Dros', title: 'The forgetting curve, replicated', text: 'Ebbinghaus measured how fast memorised material is lost. Murre and Dros repeated the experiment (one subject, about 70 hours of learning, relearning after 20 minutes up to 31 days) and found results <b>similar to the original</b>, with an upward jump at the 24-hour point (<i>PLOS ONE</i>, 2015).', src: 1 },
      { when: '2006', who: 'Cepeda, Pashler, Vul, Wixted, Rohrer', title: 'Spaced practice, quantified', text: 'A meta-analysis of <b>839 assessments in 317 experiments</b> (<i>Psychological Bulletin</i>). Spacing study sessions improves retention, and the best gap between sessions <b>grows with how long you need to remember</b>. This is the research behind weekly katas instead of one long course.', src: 2 },
      { when: '1991 → 2015', who: 'Lave & Wenger · Wenger-Trayner', title: 'Communities of practice', text: '"Groups of people who share a concern or a passion for something they do and learn how to do it better as they interact regularly." Three elements: a <b>domain</b>, a <b>community</b> and a <b>practice</b>; a community of interest alone is not one.', src: 3 },
      { when: '1999 → 2014', who: 'Dave Thomas · Ted Neward', title: 'Code katas and architectural katas', text: 'Thomas, co-author of <i>The Pragmatic Programmer</i>, coined <b>code kata</b> for small exercises repeated to build fluency. Neward adapted it as <b>architectural katas</b>: small groups design a system from a short brief and present it for critique, because architects get few chances to practise designing. Neal Ford maintains a public set.', src: 4 },
      { when: '2014', who: 'Woody Zuill, Hunter Industries', title: 'Mob programming: a whole-team approach', text: 'Experience report at Agile2014. The practice grew out of the team\'s <b>coding dojo</b> learning sessions: the whole team works on the same thing, at the same time, at one computer, rotating the driver. Learning spreads as a side effect of delivery.', src: 5 },
      { when: '2014', who: 'Spotify', title: 'Guilds as cross-team learning', text: 'Kniberg\'s "Spotify Engineering Culture" describes guilds as communities of interest across the whole company that anyone can join. Treat it as a snapshot of one company in 2014, not a template.', src: 6 },
      { when: 'Ongoing', who: 'Google', title: 'g2g: Googlers teaching Googlers', text: 'Google\'s re:Work guide describes employee-led learning where employees teach each other voluntarily, supported by a culture that values learning, with teachers recognised for it. Third-party write-ups quote larger figures that Google itself does not publish there.', src: 7 },
      { when: 'Ongoing', who: 'Kirkpatrick Partners · DORA', title: 'Measure behaviour and results', text: 'The Kirkpatrick model evaluates training at four levels: <b>reaction, learning, behaviour, results</b>; the New World version adds "required drivers" that reinforce behaviour on the job. DORA lists <b>learning culture</b> among the capabilities that predict software delivery performance.', src: 8 }
    ],
    lessons: [
      'Skill is built by <b>practice with feedback</b>, and lost by disuse. Plan the practice, not just the teaching.',
      '<b>Spread practice out</b>: weekly short sessions beat one long course for anything you need in months.',
      'Peer-led and voluntary formats (g2g, guilds) are engaging, but someone must keep them aimed at the <b>critical gaps</b>.',
      'Evaluate at Kirkpatrick levels 3–4: did <b>behaviour on the job</b> change, and did delivery improve?'
    ],
    sources: [
      { title: 'A Five-Stage Model of the Mental Activities Involved in Directed Skill Acquisition', url: 'https://apps.dtic.mil/sti/pdfs/ADA084551.pdf', pub: 'S. E. Dreyfus & H. L. Dreyfus, UC Berkeley ORC, 1980' },
      { title: 'Replication and Analysis of Ebbinghaus\' Forgetting Curve', url: 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0120644', pub: 'Murre & Dros, PLOS ONE, 2015' },
      { title: 'Distributed practice in verbal recall tasks: A review and quantitative synthesis', url: 'https://pubmed.ncbi.nlm.nih.gov/16719566/', pub: 'Cepeda et al., Psychological Bulletin, 2006' },
      { title: 'Introduction to communities of practice', url: 'https://www.wenger-trayner.com/introduction-to-communities-of-practice/', pub: 'Wenger-Trayner, 2015' },
      { title: 'Architectural Katas', url: 'https://nealford.com/katas/about.html', pub: 'Neal Ford (after Ted Neward)' },
      { title: 'Mob Programming: A Whole Team Approach (experience report)', url: 'https://agilealliance.org/resources/experience-reports/mob-programming-agile2014', pub: 'Woody Zuill, Agile Alliance, 2014' },
      { title: 'Spotify Engineering Culture (part 1)', url: 'https://engineering.atspotify.com/spotify-engineering-culture-part-1/', pub: 'Spotify Engineering, 2014' },
      { title: 'Employee-led learning: principles and practice', url: 'https://rework.withgoogle.com/intl/en/guides/employee-led-learning-principles-and-practice', pub: 'Google re:Work' },
      { title: 'The Kirkpatrick Model', url: 'https://www.kirkpatrickpartners.com/the-kirkpatrick-model/', pub: 'Kirkpatrick Partners' },
      { title: 'DevOps capabilities (DORA)', url: 'https://docs.cloud.google.com/architecture/devops', pub: 'Google Cloud Architecture Center' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Format', '<b>Courses and talks</b>: cheap per person, make many people aware', '<b>Pairing, mob programming, katas</b>: hands-on, harder to do for many people', 'Talks to introduce a topic; practice formats for every <b>critical</b> skill'],
      ['Who teaches', '<b>External trainers</b>: polished, generic', '<b>Internal experts</b>: your own technology and runbooks, but it costs their time', 'External for the basics; internal for how <i>we</i> build and run it'],
      ['Timing', '<b>Bootcamp</b>: one intense week', '<b>Spaced</b>: a few hours every week for three months', 'Spaced, so people remember it. A bootcamp only as a start, followed by weekly practice'],
      ['Ownership', '<b>Central learning and development (L&amp;D) department</b>: logistics and budget for many people', '<b>Architect-led or peer-led</b>: relevant, engaging', 'The architect defines what and why; peers run it; L&amp;D supports the logistics'],
      ['Depth vs breadth', '<b>T-shaped</b>: everyone knows a little of many areas, a few people know one deeply', '<b>Specialists</b>: deep knowledge in separate groups that do not share it (silos)', 'T-shaped for product teams. Keep a few deep experts, but never only one per critical skill'],
      ['Measurement', '<b>Attendance, satisfaction</b> (Kirkpatrick level 1, L1)', '<b>Behaviour and results</b> (levels 3 and 4, L3–L4)', 'Always aim for L3–L4; use L1 only to improve the session itself']
    ]
  },
  failures: [
    { f: 'Training without practice', detect: 'The course is completed, but the skill does not appear in pull requests (PRs) or on-call work within weeks', fix: 'Pair every session with follow-up work within days: a kata, a real task done in a pair, a runbook drill.' },
    { f: 'Bus factor of one', detect: 'All incidents for a system are passed to one person; their holiday blocks releases', fix: 'Make teaching part of the job of the expert: pair with the learner typing, write runbooks, rotate on-call duty.' },
    { f: 'Matrix used for ranking', detect: 'Self-ratings rise every quarter while incidents do not fall; people hide gaps', fix: 'Keep it separate from performance reviews; base the levels on evidence; use it for planning only.' },
    { f: 'Learning time always cut', detect: 'Learning hours spent fall below 50% of the hours planned for two sprints in a row', fix: 'Make it a visible line in the plan for the working time of the team, owned by the manager; protect a fixed slot.' },
    { f: 'Guild as a mandatory meeting', detect: 'Attendance falls; no one volunteers to present', fix: 'Keep it voluntary and practical: katas, incident reviews, people showing their work; rotate the organisers.' },
    { f: 'Content not tied to the architecture', detect: 'The courses are popular, but the critical skills in the matrix do not move', fix: 'Start from the gap analysis: each activity names the critical skill and the target level it serves.' },
    { f: 'Runbooks nobody can follow', detect: 'Planned failure exercises (game days) stall; people still call the author', fix: 'Have someone who did not write the runbook run it; add the reason and a check to each step.' }
  ],

  interview: [
    { q: 'Why is upskilling an architect\'s job and not only the manager\'s?', a: '<p>Because <b>feasibility is a quality of the architecture</b>. A design the team cannot build, operate or debug is not a real option. The architect knows which skills the target design needs and at what level, and owns the risk if they are missing.</p><p>The manager owns time and budget; the architect owns <b>what</b> must be learned and <b>why</b>, and is often the best first teacher.</p>', lvl: 'core' },
    { q: 'Describe the Dreyfus model and how you would use it in a skills matrix.', a: '<p>Stuart and Hubert Dreyfus (1980 report, later <i>Mind over Machine</i>): <b>novice → advanced beginner → competent → proficient → expert</b>. Novices follow fixed rules that ignore the situation; experts act from experience and intuition.</p><p>In a matrix, define each level by <b>observable evidence</b> for that skill, for example Kafka level 3 = "found why a reader of the queue had fallen behind (consumer lag) and fixed it without help". Misreading: it is not years of experience, and people are at different levels in different skills.</p>', fu: 'How do you stop self-ratings inflating? (Evidence per level, peer calibration, never tie it to pay.)', lvl: 'core' },
    { q: 'How do you compute and improve the bus factor of a skill?', a: '<p>Count people at <b>competent or above</b> who could handle the work without the expert. For a codebase you can approximate from authorship: how many top authors must leave before most files are orphaned.</p><p>Improve it with <b>pairing with the learner driving</b>, rotating on-call with shadowing, runbooks reviewed by non-authors, and making teaching part of the expert\'s goals. Target at least 3 for critical skills (rule of thumb).</p>', lvl: 'core' },
    { q: 'How would you design a curriculum for a team moving to event-driven architecture?', a: '<ol><li>Work out the skills from the target design: running Kafka, schema evolution (changing the shape of events without breaking readers), idempotent consumers (readers that can safely process the same event twice), sagas (multi-step business actions undone step by step on failure), observability.</li><li>Write <b>objectives as behaviour</b> and match each to a Bloom level (revised 2001: remember, understand, apply, analyse, evaluate, create). "Can design an idempotent consumer" is <i>create</i>.</li><li>Order the learning: a short workshop → weekly katas (small repeated exercises) → real tasks done in pairs → leading a design review.</li><li>Spread the practice over a quarter, then fill in the skills matrix again at the end.</li></ol>', lvl: 'deep' },
    { q: 'Pairing, mob programming, katas, guilds: when would you use each?', a: '<ul><li><b>Pairing</b>: move a skill from an expert to one learner on real work.</li><li><b>Mob or ensemble programming</b> (Zuill, 2014): the whole team on one computer, for a hard or new problem everyone must understand. It spreads knowledge fast but costs the whole team\'s time.</li><li><b>Katas / dojos</b> (a dojo is a practice session for katas): deliberate practice in a safe setting. Good for test-driven development (TDD), where you write the test before the code, and for refactoring skills.</li><li><b>Guild / community of practice</b> (Wenger): keep a skill alive across teams over years.</li><li><b>Architecture katas</b> (Neward): small design exercises to practise weighing trade-offs.</li></ul>', lvl: 'core' },
    { q: 'How do you measure whether upskilling worked?', a: '<p>Use the four <b>Kirkpatrick</b> levels: level 1 (L1) reaction, L2 learning, L3 behaviour, L4 results. Most programmes stop at L1. Aim at L3–L4:</p><ul><li>L3: incidents handled without passing them to an expert, pull requests (PRs) and reviews on the new technology, people leading practice drills.</li><li>L4: delivery measures from DevOps Research and Assessment (DORA) on the new technology (time to restore service, change failure rate, lead time from code to release), fewer expert escalations, bus factor per critical skill.</li></ul><p>Compare against a baseline taken before the plan starts.</p>', lvl: 'core' },
    { q: 'How much time should a team spend learning, and how do you protect it?', a: '<p>A common rule of thumb is <b>5–10% of capacity</b>, more for a short push before a big migration. Make it a visible line in capacity planning, in a fixed slot (for example a weekly half-day), owned by the manager.</p><p>Better still, make learning part of delivery: pair on real tasks, so the learning time also produces released work. Avoid "20% time" promises that are never honoured.</p>', lvl: 'deep' },
    { q: 'What makes a runbook a good teaching tool?', a: '<p>Each step has <b>what to do, why, and how to verify</b>; it starts with symptoms and links to dashboards; it is practised in game days (planned failure exercises) by someone who did not write it. Over time the reader learns the system\'s model, not just the commands.</p><p>Runbooks turn tacit knowledge (what the expert knows but never wrote down) into written knowledge. That directly raises the bus factor: the number of people who can do the work.</p>', lvl: 'deep' },
    { q: 'Behavioural: Tell me about a time you raised a team\'s skills to make an architecture change possible.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> We chose Kafka for order events, but only one engineer of 18 had run it; every incident escalated to him.</p><p><b>T:</b> As architect, make the design operable by the teams within two quarters.</p><p><b>A:</b> Built a skills matrix with evidence-based levels; Kafka bus factor was 1. Wrote a learning path with three objectives, got 4 hours a week protected, ran a workshop followed by weekly katas, and had the expert pair with two engineers on real tickets with the learner driving. Every incident became a reviewed runbook.</p><p><b>R:</b> After two quarters 4 people were at competent, expert escalations fell from about 12 to 3 a month, and time to restore service halved. Lesson: start the pairing before the platform goes live.</p>', lvl: 'deep' },
    { q: 'Behavioural: Describe a training initiative that did not work and what you changed.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> We sent 30 engineers on a two-day Kubernetes course; satisfaction was 4.6 out of 5.</p><p><b>T:</b> Three months later I was asked why the platform was still barely used.</p><p><b>A:</b> Checked the matrix and incident tickets: almost nobody had touched a cluster since. Replaced further courses with a monthly mob session on a real migration, weekly 1-hour katas, and an onboarding path where each team moved one service with a platform engineer pairing.</p><p><b>R:</b> 9 services migrated in the next quarter versus 1 before. I now never approve training without a scheduled application within two weeks.</p>', lvl: 'deep' },
    { q: 'Behavioural: How did you convince leadership to fund learning time during a delivery crunch?', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> Roadmap pressure; learning time was being cut every sprint.</p><p><b>T:</b> Keep the upskilling plan alive without missing the quarter.</p><p><b>A:</b> Framed it as <b>risk and cost</b>: one person held three critical skills, and his last holiday had blocked two releases. Showed incident escalations and lead time (days from code written to code released), proposed halving dedicated time to 5% but moving most learning into paired real tickets, and agreed to report bus factor monthly.</p><p><b>R:</b> Approved; the quarter shipped, and bus factor for the three skills went from 1 to 3. Lesson: speak in delivery risk, not in "training".</p>', lvl: 'core' },
    { q: 'Behavioural: Tell me about mentoring someone from beginner to independent.', a: '<p><em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>S:</b> A mid-level engineer wanted to own our payment reconciliation service, which only I understood.</p><p><b>T:</b> Make her independent within a quarter without slowing the team.</p><p><b>A:</b> Agreed observable goals (run a reconciliation, debug a mismatch, review a schema change). Paired twice a week with her driving, moved from "I show" to "you do, I watch" to "you do, I review", and had her rewrite the runbook in her own words.</p><p><b>R:</b> She took the on-call rota after 10 weeks and led the next schema change. I learned to hand over decisions, not just tasks.</p>', lvl: 'core' }
  ],

  code: [
    {
      title: 'skills-matrix.yaml: levels with evidence', lang: 'yaml',
      code: `# Dreyfus levels: 1 novice, 2 advanced beginner, 3 competent,
#                 4 proficient, 5 expert. Evidence beats self-rating.
skills:
  kafka:   { critical: true,  target: 3, min_competent: 3, adr: ADR-014 }
  k8s:     { critical: true,  target: 3, min_competent: 3, adr: ADR-011 }
  otel:    { critical: true,  target: 3, min_competent: 2, adr: ADR-017 }
  ddd:     { critical: false, target: 3, min_competent: 2 }
people:
  ana:
    kafka: { level: 5, evidence: "ran partition reassignment in prod", on: 2026-09-02 }
    k8s:   { level: 3, evidence: "led cluster upgrade drill", on: 2026-08-15 }
    otel:  { level: 2, on: 2026-07-01 }
  ben:
    kafka: { level: 2, evidence: "paired on consumer-lag ticket", on: 2026-10-01 }
    k8s:   { level: 4, evidence: "owns ingress runbook", on: 2026-09-20 }
    ddd:   { level: 3, on: 2026-06-11 }
  chen:
    kafka: { level: 1, on: 2026-10-01 }
    otel:  { level: 4, evidence: "built tracing pipeline", on: 2026-08-30 }
    ddd:   { level: 2, on: 2026-06-11 }
  dana:
    k8s:   { level: 2, on: 2026-09-20 }
    otel:  { level: 1, on: 2026-07-01 }
    ddd:   { level: 4, evidence: "facilitated event storming", on: 2026-05-04 }`,
      note: 'Missing cells mean level 1. Link each critical skill to the ADR that created the need, so the matrix changes when the architecture does.'
    },
    {
      title: 'Python: gaps, bus factor and a pairing plan', lang: 'python',
      code: `"""Read skills-matrix.yaml; print gaps, bus factor, pairings. Python 3.11+, PyYAML."""
import sys
import yaml

COMPETENT = 3

def main(path: str) -> None:
    with open(path, encoding="utf-8") as f:
        doc = yaml.safe_load(f)
    skills, people = doc["skills"], doc["people"]
    level = lambda p, s: people[p].get(s, {}).get("level", 1)
    busy: set[str] = set()                       # one pairing per learner
    for s, meta in sorted(skills.items(), key=lambda kv: not kv[1]["critical"]):
        lv = {p: level(p, s) for p in people}
        avg = sum(lv.values()) / len(lv)
        bus = sum(1 for v in lv.values() if v >= COMPETENT)
        flag = "RISK" if meta["critical"] and bus < meta["min_competent"] else "ok"
        print(f"{s:6} avg {avg:.1f}/{meta['target']}  bus factor {bus}  {flag}")
        if bus >= meta["min_competent"]:
            continue
        mentors = sorted((p for p, v in lv.items() if v >= 4), key=lv.get, reverse=True)
        learners = sorted((p for p, v in lv.items() if v < COMPETENT and p not in busy),
                          key=lv.get, reverse=True)   # closest to competent first
        need = meta["min_competent"] - bus
        for mentor, learner in zip(mentors * need, learners[:need]):
            busy.add(learner)
            print(f"  pair {mentor} -> {learner} ({lv[learner]} -> {COMPETENT}), learner drives")

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "skills-matrix.yaml")`,
      note: 'With the YAML above, Kafka has bus factor 1 and the plan pairs ana with ben, then chen. Run it each quarter in CI and chart the bus factor per critical skill next to escalations.'
    },
    {
      title: 'Runbook template that teaches (markdown)', lang: 'bash',
      code: `# Runbook: Kafka consumer lag on orders-events
# Owner: payments-team   Reviewed by a non-author: 2026-10-14
# Skill: kafka (level 3 objective: diagnose and fix lag unaided)

## Symptoms
# - Alert ConsumerLagHigh > 10k messages for 10 min
# - Dashboard: grafana/d/kafka-consumers  (links, not screenshots)

## 1. Check whether the consumer group is alive
kafka-consumer-groups.sh --bootstrap-server "$BROKER" \\
  --describe --group orders-projector
# WHY: lag with no active members means the app is down, not slow.
# VERIFY: CONSUMER-ID column is filled for every partition.

## 2. Is one partition hot, or are all lagging?
# WHY: one hot partition = key skew; all lagging = throughput.
# VERIFY: compare LAG per partition in the output above.

## 3. Scale out (only if partitions > running consumers)
kubectl -n orders scale deploy/orders-projector --replicas=6
# WHY: consumers beyond the partition count sit idle.
# VERIFY: lag trend falls within 15 min.

## Escalate if
# - lag still rising after step 3, or poison message suspected
## After the incident
# - add what surprised you here; next game day: run this blind`,
      note: 'Every step has <b>what, why, verify</b>. The "run this blind" game day is a level-2 check (Kirkpatrick); handling the next real alert alone is level 3.'
    }
  ],

  related: ['conways-law', 'platform-engineering', 'architecture-governance', 'rfcs-adrs', 'documenting-architecture', 'tech-debt']
});
