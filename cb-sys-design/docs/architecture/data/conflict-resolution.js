SD.register({
  slug: 'conflict-resolution',
  domain: 9,
  title: 'Conflict Resolution',
  examples: 'Thomas–Kilmann, DACI',
  tagline: 'Two engineers disagree about a technology and the argument has stopped moving. Turn it into a decision people commit to: find the <b>reasons</b> behind each position, agree <b>what matters before comparing options</b>, gather <b>evidence</b> in a fixed time, and make sure exactly <b>one person decides</b>.',
  tldr: {
    problem: 'Two senior engineers want opposite things on a technology choice. Every meeting repeats the same arguments, and the team splits into camps. In the end the decision is made by whoever is most senior, loudest, or the last to give up. The person who lost then quietly works against it.',
    idea: 'Separate the <b>people</b> from the <b>problem</b>. Ask <b>why</b> each person holds their position, to find the need behind it (their <b>interest</b>). Turn those interests into <b>criteria with weights, agreed before anyone scores an option</b>. Fill in the scores with a <b>spike</b>: a short experiment with a fixed time limit. Then a named <b>decider</b> closes it. Two common role models name that decider: <b>DACI</b> (Driver, Approver, Contributors, Informed) and <b>RAPID</b> (Recommend, Agree, Perform, Input, Decide). Record the decision and the disagreement in an architecture decision record (ADR).',
    insight: 'Most technical disagreements are not about facts. They are about <b>priorities nobody has said out loud</b>. Once the weights are agreed, a scoring table plus a <b>sensitivity check</b> (how far a weight must move before the winner changes) shows whether the remaining disagreement even matters. Match the effort to the decision: a choice that is cheap to undo, a <b>two-way door</b>, deserves a light and fast process.',
    numbers: [
      { v: '5 modes', l: 'Thomas–Kilmann, five ways people handle conflict: competing, collaborating, compromising, avoiding, accommodating (1970s)' },
      { v: '51 teams', l: 'in Edmondson\'s 1999 study linking psychological safety (people feel safe to speak up) to team learning' },
      { v: '1 "D"', l: 'exactly one person holds the decision: the "D" (Decide) in RAPID from the consultancy Bain, and the Approver in DACI' }
    ]
  },

  intro: {
    what: 'Engineers often disagree about design: which database, which framework, which way to split a system. Disagreement is healthy. It becomes a <b>conflict</b> when the discussion stops producing anything new. People repeat themselves, take sides, and the work waits. <b>Conflict resolution</b> is the practice of turning that into a <b>decision</b> that is good, fast enough, and <b>supported</b> by the people who must live with it.<br><br>The first idea comes from negotiation research (Fisher and Ury). A <b>position</b> is what someone says they want: "we must use Kafka". An <b>interest</b> is the need or worry behind it: "analytics must be able to re-read old events". Positions cannot be compared. Interests can, so you ask "why?" until you reach them.<br><br>The second idea is a <b>scoring table</b>, called a weighted decision matrix. Each interest becomes a <b>criterion</b>, such as "on-call burden". Each criterion gets a <b>weight</b> that says how much it matters. Each option gets a score from 1 to 5 on each criterion. Score × weight, added up, gives each option a total. The rule that makes this fair: <b>agree the criteria and weights before anyone sees a score</b>. Otherwise people adjust the weights until their favourite wins.<br><br>The third idea is <b>evidence</b>. Scores should come from a <b>spike</b>, a short experiment with a fixed time limit (for example 5 days), not from opinion or rank.<br><br>The fourth idea is <b>one decider</b>. In the <b>DACI</b> model a <b>Driver</b> runs the process, one <b>Approver</b> makes the decision, <b>Contributors</b> give advice, and the <b>Informed</b> are told the result. The approver decides by a set date. It is not a vote. The person who disagrees says so openly, the disagreement is written down, and then they support the decision. Amazon calls this <b>disagree and commit</b>.<br><br><b>Why it matters:</b> a decision that people do not commit to gets reopened at every problem, and the work is done twice. Not every choice needs all of this, though. Jeff Bezos separates <b>one-way doors</b> (hard to undo, such as a database or a public interface) from <b>two-way doors</b> (cheap to undo). Use the full process for the first kind, and let the owner decide in a day for the second.',
    analogy: {
      icon: '🧭',
      title: 'Two hikers arguing about the route',
      text: 'One hiker wants the ridge, the other the valley. Shouting "ridge!" and "valley!" goes nowhere. Asking why shows that one wants the view and the other is worried about the weather. Now you can agree what matters (be back before the storm, see something good), check the forecast and the map, and let the trip leader decide. The analogy is imperfect: in a company the "leader" is a defined role, and the decision is written down so the next group of hikers knows why.'
    },
    problem: 'A platform team must pick a <b>message broker</b>: the software that carries messages from one service to another. A staff engineer, Priya, insists on <b>Kafka</b>. A senior engineer who answers the alerts at night, Marco, insists on <b>RabbitMQ</b>. Three meetings later nothing is decided, the project is two weeks late, and the two have stopped reviewing each other\'s code.<br><br>Ask why, and five criteria appear. Priya cares about room for higher message volume and about re-reading old messages (replay). Marco cares about routing each message by rules, the on-call burden, and what the team already knows. A test gives these scores out of 5, Kafka first: volume 5 and 3, replay 5 and 3, routing 2 and 5, on-call 2 and 4, familiarity 2 and 5.<br><br>If all five criteria weigh the same (20% each), RabbitMQ wins: <b>4.0 against 3.2</b>. If volume and replay get 35% each and the other three 10% each, Kafka wins: <b>4.1 against 3.5</b>. The scores did not change. So the two engineers were never really arguing about the brokers. They were arguing about <b>what matters most</b>, and nobody had asked that question.<br><br>The question this topic answers: <b>how do you reach a decision quickly that both of them will actually commit to?</b>',
    story: [
      {
        stage: 'naive',
        title: 'Debate until someone wins',
        text: 'The obvious approach: put both engineers in a room and let them argue it out. The best argument should win, and senior people are good at arguing. <b>This works when</b> the two already agree on what matters and only a fact is missing. It stops working when they want different things, because then no argument can settle it.',
        scene: {
          nodes: [
            { id: 'a', label: 'Priya', sub: '"Kafka!"', kind: 'person', at: [70, 0] },
            { id: 'b', label: 'Marco', sub: '"RabbitMQ!"', kind: 'person', at: [350, 0] },
            { id: 'm', label: 'Meeting', sub: 'debate', kind: 'policy', at: [210, 110] }
          ],
          edges: [{ from: 'a', to: 'm' }, { from: 'b', to: 'm' }],
          flow: [['a>m', 'b>m']]
        }
      },
      {
        stage: 'breaks',
        title: 'Positions harden; decision by attrition',
        text: 'Each round repeats <b>positions</b>, not reasons. Nobody knows who decides. After weeks, the manager picks whatever the most senior voice wants. This is called <b>HiPPO</b>: the highest-paid person\'s opinion. The other engineer disagrees and does not commit, and the choice is argued again at every incident. <b>This is the problem:</b> the decision was made by rank and tiredness, so it is neither well founded nor supported.',
        scene: {
          nodes: [
            { id: 'a', label: 'Priya', sub: 'frustrated', kind: 'person', at: [70, 0] },
            { id: 'b', label: 'Marco', sub: 'disengaged', kind: 'person', at: [350, 0] },
            { id: 'm', label: 'Meeting #4', sub: 'same arguments', kind: 'policy', at: [210, 110] },
            { id: 'h', label: 'HiPPO', sub: 'picks by rank', kind: 'person', at: [210, 220] }
          ],
          edges: [{ from: 'a', to: 'm' }, { from: 'b', to: 'm' }, { from: 'm', to: 'h' }],
          flow: [['a>m', 'b>m'], 'm>h'],
          warn: ['m'], err: ['b', 'h'],
          badges: { m: ['+3 weeks', 'warn'], b: ['no commit', 'err'] }
        }
      },
      {
        stage: 'fix',
        title: 'Interests → criteria → evidence → one decider',
        text: 'A <b>driver</b> asks each engineer why, turns the answers into <b>weighted criteria</b> agreed up front, and runs a <b>5-day spike</b> to score both options. The <b>approver</b> decides from the table. The disagreement is recorded in the decision record (ADR), and both commit. <b>This is the fix because</b> the argument about priorities happens first and in the open, and one named person ends it. <b>Choose a lighter way</b> for a choice that is cheap to undo: the owner decides in a day and checks again later with data.',
        scene: {
          nodes: [
            { id: 'a', label: 'Priya', sub: 'replay, scale', kind: 'person', at: [70, 0] },
            { id: 'b', label: 'Marco', sub: 'ops, skills', kind: 'person', at: [350, 0] },
            { id: 'm', label: 'Criteria', sub: 'weights first', kind: 'policy', at: [210, 110] },
            { id: 's', label: 'Spike', sub: '5-day timebox', kind: 'compute', at: [70, 220] },
            { id: 'h', label: 'Approver', sub: 'decides + ADR', kind: 'person', at: [350, 220] }
          ],
          edges: [{ from: 'a', to: 'm' }, { from: 'b', to: 'm' }, { from: 'm', to: 's' }, { from: 's', to: 'h' }],
          flow: [['a>m', 'b>m'], 'm>s', 's>h'],
          ok: ['m', 'h'],
          badges: { h: ['both commit', 'ok'] }
        }
      }
    ],
    usedBy: ['Amazon ("disagree and commit")', 'Atlassian (DACI play)', 'Intuit (origin of DACI)', 'Bain clients (RAPID)', 'Internet Engineering Task Force, the internet standards body known as IETF (rough consensus)', 'Google (Project Aristotle)'],
    whenToUse: [
      'Two or more credible engineers hold <b>opposing positions</b> and discussion has stopped converging',
      'The choice is costly to reverse (a <b>one-way door</b>): a database, a broker, a language, a public interface (API)',
      'People will have to <b>live with</b> the result: on-call, migrations, hiring'
    ],
    whenNot: [
      'A <b>two-way door</b> that is cheap to undo: let the owning team decide in a day and revisit with data',
      'The disagreement is really about values or behaviour, not the technology: handle it one-to-one or with the manager first',
      'A policy or standard already answers it: point to the <a href="architecture-governance.html">governance</a> decision instead of reopening it'
    ],
    glossary: [
      { term: 'Position', def: 'What someone says they want ("we must use Kafka").' },
      { term: 'Interest', def: 'Why they want it: the need or worry behind the position ("we need to replay events for analytics").' },
      { term: 'Message broker (Kafka, RabbitMQ)', def: 'Software that carries messages between services. Kafka keeps messages in a log that can be read again later. RabbitMQ sends each message to queues by routing rules. They are the running example on this page.' },
      { term: 'BATNA', def: 'BATNA (best alternative to a negotiated agreement): what happens to you if no agreement is reached.' },
      { term: 'DACI', def: 'Driver, Approver, Contributors, Informed: who runs the process, who decides, who advises and who is told about a decision.' },
      { term: 'RAPID', def: 'Bain\'s role model: Recommend, Agree, Perform, Input, Decide. Exactly one person holds the "D".' },
      { term: 'HiPPO', def: 'Highest-Paid Person\'s Opinion: the most senior person\'s view decides, whatever the evidence says.' },
      { term: 'Decision by attrition', def: 'The side with more stamina wins because the other side gives up.' },
      { term: 'Thomas–Kilmann modes', def: 'Five ways to handle a conflict, by how hard you push your own view and how much you help the other side: competing, collaborating, compromising, avoiding, accommodating.' },
      { term: 'One-way / two-way door', def: 'Bezos\'s names for a decision that is hard to undo (one-way) and one that is cheap to undo (two-way).' },
      { term: 'Spike', def: 'A short experiment with a fixed time limit (a time box) that produces evidence, not production code.' },
      { term: 'Weighted decision matrix', def: 'A table that scores each option on agreed criteria and multiplies each score by an agreed weight.' },
      { term: 'Sensitivity check', def: 'Testing how far a weight must change before the winner changes. A small distance means the result is fragile.' },
      { term: 'Disagree and commit', def: 'Saying openly that you disagree, then fully supporting the decision once it is made.' },
      { term: 'Revisit trigger', def: 'A condition written down in advance that reopens the decision, for example "more than 2 alerts a week for a quarter".' },
      { term: 'Psychological safety', def: 'The shared belief that you can speak up, disagree or admit a mistake without being punished.' },
      { term: 'Escalation', def: 'Taking a blocked decision to a more senior person, ideally the first manager both parties share.' },
      { term: 'ADR', def: 'Architecture decision record: a short document with the context, the options, the decision and its consequences.' }
    ]
  },

  requirements: {
    functional: [
      '<b>Separate the people from the problem</b>: work on the question together and do not attack each other (Fisher & Ury)',
      'Focus on <b>interests, not positions</b>: ask "what would that give us?" until you reach a criterion',
      'Agree <b>criteria and weights before scoring options</b>, so nobody tunes the weights to their favourite',
      'Name <b>one decider</b> at the start (the Approver in DACI, the "D" in RAPID) and the date the decision is due',
      'Replace opinions with <b>evidence</b>: a spike with a fixed time limit, a benchmark (a measured test run), a prototype, a call with a team that already uses the option',
      'Close with <b>disagree and commit</b>: record the disagreement (dissent) in the ADR, with a revisit trigger'
    ],
    nonFunctional: [
      '<b>Time to decide</b>: two-way doors ≤ 2 days; one-way doors ≤ 2–3 weeks (rule of thumb)',
      '<b>Commitment</b>: no reopening without new evidence or a triggered revisit condition',
      '<b>Robustness</b>: the winner stays the winner when any single weight moves by 10 points up or down (sensitivity check)',
      '<b>A written trail</b>: 100% of one-way-door decisions have an ADR with options, criteria and dissent',
      '<b>Psychological safety</b>: dissenters speak in the meeting, not in the corridor afterwards',
      '<b>Relationship health</b>: both parties still review each other\'s work a month later'
    ],
    outOfScope: [
      '<b>HiPPO</b>: the Highest-Paid Person\'s Opinion decides, regardless of evidence',
      '<b>Design by committee</b>: everyone must agree, so the result is a compromise nobody wanted',
      '<b>Endless debate</b> with no owner and no deadline',
      '<b>Decision by attrition</b>: the side with more stamina wins when the other gives up',
      '<b>Weights after scores</b>: choosing the criteria afterwards so that a favourite wins'
    ]
  },

  calculator: {
    intro: 'This models a dispute between two options, A and B. Sort the criteria into two groups: those where A scores higher and those where B does. You set how much <b>weight</b> A\'s group gets (B\'s group gets the rest) and how many points each option leads by in its own group. The model shows who wins and, more usefully, how <b>fragile</b> the win is: how far the weight would have to move before the other option wins. It also compares a fixed-time experiment (a spike) with open debate. With the starting values A wins, but a shift of only 7 points flips it, so the real dispute is about the weights. Try lowering the weight from 50% to 40%: B now wins although no score changed.',
    inputs: [
      { id: 'people', label: 'People in the debate', help: 'How many people take part. More people means many more one-to-one conversations to keep in line.', min: 2, max: 20, value: 6 },
      { id: 'opts', label: 'Options being compared', help: 'How many alternatives are still in play. Each extra option makes an open debate longer.', min: 2, max: 6, value: 2 },
      { id: 'w', label: 'Weight of the criteria where A is stronger', help: 'The share of total importance given to the criteria on which A scores higher. The rest goes to the criteria where B scores higher.', min: 5, max: 95, value: 50, unit: '%' },
      { id: 'dA', label: 'A\'s score lead on those criteria (1–5 scale)', help: 'How many points A scores above B, on average, on the criteria where A is stronger. Scores run from 1 to 5.', min: 0.5, max: 4, step: 0.5, value: 2 },
      { id: 'dB', label: 'B\'s score lead on the other criteria', help: 'How many points B scores above A, on average, on the criteria where B is stronger.', min: 0.5, max: 4, step: 0.5, value: 1.5 },
      { id: 'box', label: 'Time limit for the spike', help: 'A spike is a short experiment that produces evidence. This is the fixed number of days it may take (its time box).', min: 1, max: 15, value: 5, unit: 'days' }
    ],
    outputs: [
      { label: 'Weighted lead of A over B (on the 1–5 scale)', help: 'Weight × A\'s lead, minus the remaining weight × B\'s lead. Positive means A wins, negative means B wins, near zero means a close call.', fmt: 'raw', f: (v) => { const w = v.w / 100; return (w * v.dA - (1 - w) * v.dB).toFixed(2); } },
      { label: 'Winner', help: 'The option with the higher weighted total. A tie means the scores cannot decide and you need an agreed tie-breaker.', fmt: 'raw', f: (v) => { const w = v.w / 100, m = w * v.dA - (1 - w) * v.dB; return Math.abs(m) < 0.05 ? 'tie: decide on a tie-breaker' : m > 0 ? 'Option A' : 'Option B'; } },
      { label: 'Weight at which the winner changes', help: 'The weight for A\'s criteria at which both options score the same. Above it A wins, below it B wins.', unit: '%', f: (v) => Math.round(100 * v.dB / (v.dA + v.dB)) },
      { label: 'Weight change needed to change the winner (sensitivity)', help: 'How far the agreed weight is from the flip point, in percentage points (pts). Under 10 is fragile: people who weigh things a little differently will name different winners. Larger is better.', fmt: 'raw', f: (v) => { const flip = 100 * v.dB / (v.dA + v.dB), d = Math.abs(v.w - flip); return d.toFixed(0) + ' pts' + (d < 10 ? ' ⚠ fragile' : d < 20 ? ' (moderate)' : ' ✓ robust'); } },
      { label: 'Pairs of people who must stay aligned, n(n−1)/2', help: 'The number of two-person conversations possible among n people. It grows much faster than the group, which is why open debate in a large group is slow.', f: (v) => v.people * (v.people - 1) / 2 },
      { label: 'Days to decide: fixed time limit vs open debate (estimate)', help: 'Left: the spike days plus one decision meeting. Right: an estimate for debating with no deadline. Lower is better.', fmt: 'raw', f: (v) => { const pairs = v.people * (v.people - 1) / 2; const open = Math.round(3 + 0.5 * pairs * (v.opts - 1)); return (v.box + 1) + ' d vs ~' + open + ' d'; } }
    ],
    note: '<b>How the numbers are worked out.</b> The model scores two options on two groups of criteria. A wins when weight × A\'s lead is larger than (1 − weight) × B\'s lead, written <code>w·ΔA &gt; (1−w)·ΔB</code>. So the winner changes at the weight <code>w* = ΔB / (ΔA + ΔB)</code>, and the <b>sensitivity</b> is how far the agreed weight sits from that point. The time for open debate is an <em>illustrative estimate</em> (3 days + half a day per pair of people per extra option). The fixed-time path is the spike plus one decision meeting. <b>What to notice:</b> when the sensitivity is under 10 points, people who merely weigh things differently will disagree on the winner. Spend the time agreeing the weights, not arguing about the scores.'
  },

  api: [
    { m: 'DOC', p: 'DACI: [question we are answering]?', d: 'Atlassian\'s template for one decision: the question, the <b>Driver</b> (runs the process), the <b>Approver</b> (one person, decides), the <b>Contributors</b> (advise), the <b>Informed</b> (are told), the due date, background, options with pros and cons, and the outcome.' },
    { m: 'DOC', p: 'Interests map', d: 'For each party: stated position → underlying interests → the criterion each interest becomes. Read back to each person until they say "yes, that is what I care about".' },
    { m: 'DOC', p: 'Decision criteria + weights', d: 'Signed off by the Approver <b>before</b> scoring. Each criterion has a definition, a 1–5 scale with a description of what each score means ("5 = handles 3× peak load while the slowest 1% of requests, the 99th percentile (p99), stay under 50 ms") and a weight. Must-haves are listed separately as gates: an option that fails one is out.' },
    { m: 'DOC', p: 'Spike charter', d: 'The plan for the experiment: the time limit (for example 5 days), owners from <b>both camps</b>, the questions to answer, the test scenario and the conditions for stopping. The output is evidence, not production code.' },
    { m: 'ADR', p: 'ADR-0042: Message broker for order events', d: 'Context, options, criteria and weights, the scoring table, the sensitivity check, the <b>decision</b>, the <b>dissent</b> (who disagreed and why, named with their consent), consequences, and the <b>revisit trigger</b>.' },
    { m: 'POLICY', p: 'Escalation policy', d: 'When the parties cannot agree on criteria, or the Approver is one of the parties: escalate <b>together</b>, with one shared write-up of both options, to the first manager both parties share, with a date.' }
  ],
  dataModel: [
    { name: 'decision', store: 'Decision log (ADR repo)', fields: [['decision_id', 'text', 'pk'], ['question', 'text'], ['door_type', 'one_way | two_way', 'idx'], ['approver', 'text', 'fk'], ['driver', 'text'], ['due_date', 'date', 'idx'], ['status', 'open | decided | revisit']], note: 'One row per DACI. A decision without an approver or a due date is a debate, not a decision.' },
    { name: 'criterion', store: 'Decision log', fields: [['decision_id', 'text', 'pk'], ['criterion', 'text', 'pk'], ['weight', 'numeric'], ['is_gate', 'bool'], ['scale_anchors', 'text'], ['agreed_at', 'timestamptz']], note: '<code>agreed_at</code> must be earlier than the first score: that is the guard against weights tuned to a favourite.' },
    { name: 'score', store: 'Decision log', fields: [['decision_id', 'text', 'pk'], ['option', 'text', 'pk'], ['criterion', 'text', 'pk'], ['score', 'smallint'], ['evidence_url', 'text']], note: 'Every score links to evidence (benchmark run, spike notes, vendor doc). Unsupported scores are flagged.' },
    { name: 'dissent', store: 'Decision log', fields: [['decision_id', 'text', 'fk'], ['person', 'text'], ['concern', 'text'], ['revisit_trigger', 'text'], ['committed', 'bool']], note: 'Dissent is a first-class record: it often becomes the revisit trigger.' }
  ],

  architecture: {
    title: 'From a dispute to a committed decision',
    nodes: [
      { id: 'ctr', label: 'Contributors', sub: 'operations · data · product', kind: 'team', wide: [290, 40], tall: [70, 105], tip: 'People with expertise who give advice but do not decide (the "C" in DACI, the "I" for Input in RAPID).' },
      { id: 'drv', label: 'Driver', sub: 'runs the process', kind: 'person', wide: [480, 40], tall: [210, 0], tip: 'Neutral where possible. Owns the timeline, the DACI page and the meeting notes. Often a staff engineer or an engineering manager (EM) who is in neither camp.' },
      { id: 'esc', label: 'Engineering director', sub: 'escalation path', kind: 'person', wide: [670, 40], tall: [350, 105], tip: 'The first manager both parties share. Used only when the criteria cannot be agreed or the approver is one of the parties. Both parties go together.' },
      { id: 'pa', label: 'Priya (staff)', sub: 'position: Kafka', kind: 'person', wide: [100, 150], tall: [70, 0], tip: 'Interests: replay events for analytics, headroom for 3× growth.' },
      { id: 'crit', label: 'Criteria + weights', sub: 'agreed before scores', kind: 'policy', wide: [290, 150], tall: [210, 105], tip: 'Each interest becomes a criterion with a definition, a description of what each score means, and a weight. Signed off before any option is scored.' },
      { id: 'spike', label: 'Spike', sub: '5-day timebox', kind: 'compute', wide: [480, 150], tall: [70, 210], tip: 'One engineer from each camp runs the same measured test (benchmark) against both options. The output is evidence, not production code.' },
      { id: 'bench', label: 'Evidence', sub: 'benchmarks · notes', kind: 'store', wide: [670, 150], tall: [210, 210], tip: 'Measured test runs (messages per second, response time), failure drills, estimates of the operating work. Every score links here.' },
      { id: 'pb', label: 'Marco (senior)', sub: 'position: RabbitMQ', kind: 'person', wide: [860, 150], tall: [350, 0], tip: 'Interests: low on-call burden, a skill set the team already has, per-message routing.' },
      { id: 'mx', label: 'Decision matrix', sub: 'weighted + sensitivity', kind: 'policy', wide: [480, 260], tall: [350, 210], tip: 'The scoring table: weighted totals for each option, plus a check of how far any weight must move before the winner changes.' },
      { id: 'appr', label: 'Approver', sub: 'the one "D"', kind: 'person', wide: [670, 260], tall: [210, 315], tip: 'The one person who decides. Makes the decision by the due date, explains it, and owns it. It is not a vote.' },
      { id: 'rep', label: 'Repair talks', sub: 'disagree & commit', kind: 'person', wide: [290, 370], tall: [70, 420], tip: 'The approver or manager meets the person who disagreed, one-to-one: says what they were right about, asks for their commitment, and gives them a visible role.' },
      { id: 'adr', label: 'ADR', sub: 'decision + dissent', kind: 'store', wide: [480, 370], tall: [210, 420], tip: 'Architecture decision record: context, options, scoring table, decision, dissent and revisit trigger. It stops the same argument from starting again.' },
      { id: 'inf', label: 'Informed', sub: 'all engineering teams', kind: 'team', wide: [670, 370], tall: [350, 420], tip: 'Told the outcome and where the ADR lives, so the debate does not restart in other channels.' }
    ],
    edges: [
      { from: 'drv', to: 'pa', bend: 0.15 },
      { from: 'drv', to: 'pb', bend: -0.15 },
      { from: 'ctr', to: 'crit' },
      { from: 'pa', to: 'crit' },
      { from: 'pb', to: 'bench' },
      { from: 'drv', to: 'crit' },
      { from: 'crit', to: 'spike' },
      { from: 'spike', to: 'bench' },
      { from: 'crit', to: 'mx' },
      { from: 'bench', to: 'mx' },
      { from: 'mx', to: 'appr' },
      { from: 'drv', to: 'esc', dashed: true, label: 'escalate' },
      { from: 'esc', to: 'appr', dashed: true, bend: 0.35 },
      { from: 'appr', to: 'adr' },
      { from: 'adr', to: 'inf' },
      { from: 'adr', to: 'rep' },
      { from: 'rep', to: 'pa', dashed: true, bend: -0.2 }
    ]
  },

  scenarios: [
    {
      id: 'daci', title: 'A broker dispute, handled well', tone: 'ok',
      steps: [
        { text: 'Two engineers disagree on the message broker: Kafka or RabbitMQ. An engineering manager (EM) who belongs to neither camp becomes the <b>Driver</b>: the person who runs the process. She names the vice-president (VP) of Platform as <b>Approver</b>, the one person who decides, with a due date in 2 weeks. It is a <b>one-way door</b> (hard to undo): event formats and every consumer will depend on it.', status: 'correct', nodes: ['drv', 'appr'], badges: { appr: 'due in 2 weeks' } },
        { text: 'The driver asks each engineer <b>why</b>. Priya: analytics must re-read old events (replay), and volume may grow 3× next year. Marco: on-call load, the skills the team has, and routing rules. The two positions have become <b>interests</b>.', status: 'correct', flow: [['drv>pa', 'drv>pb']], badges: { pa: 'replay · scale', pb: 'on-call · skills' } },
        { text: 'The interests become five <b>criteria with weights</b>. They are agreed with the contributors and signed off <b>before</b> anyone scores an option, so nobody can adjust the weights to make a favourite win.', status: 'correct', flow: [['pa>crit', 'ctr>crit', 'drv>crit']], ok: ['crit'], badges: { crit: 'locked' } },
        { text: 'A <b>5-day spike</b>: one engineer from each camp runs the same benchmark (a measured test) and the same failure drill on both brokers. Every score links to its evidence.', status: 'correct', flow: ['crit>spike', 'spike>bench', 'pb>bench'], badges: { spike: 'day 5 of 5' } },
        { text: 'The scoring table ranks the options. The <b>sensitivity check</b> shows that the winner stays the winner even if a weight moves by 15 points. The approver decides. The ADR records Marco\'s disagreement and a revisit trigger.', status: 'correct', flow: [['crit>mx', 'bench>mx'], 'mx>appr', 'appr>adr', 'adr>inf'], ok: ['appr', 'adr'], badges: { mx: ['robust ±15', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose this full process</b> for a decision that is hard to undo and where capable people disagree. It takes about two weeks. <b>For a choice that is cheap to undo it is too heavy</b>: use the one-day version instead.', status: 'choose', nodes: ['drv', 'appr'], badges: { appr: ['one-way doors', 'info'] } }
      ]
    },
    {
      id: 'hippo', title: 'What goes wrong: the most senior voice decides', tone: 'err',
      steps: [
        { text: 'No driver, no approver, no deadline. Both engineers repeat their <b>positions</b> in four meetings and a thread of 90 messages. <b>This is wrong from the start:</b> nobody owns the decision.', status: 'wrong', nodes: ['pa', 'pb'], warn: ['pa', 'pb'], badges: { pa: '"Kafka!"', pb: '"Rabbit!"' } },
        { text: 'The criteria are never agreed, so each side quotes the test results that favour it. Evidence becomes ammunition.', status: 'problem', nodes: ['bench'], warn: ['bench'], badges: { bench: ['picked to fit', 'warn'] } },
        { text: 'After 5 weeks the director is tired of it and picks what the more senior engineer wants. That is <b>HiPPO</b> (the highest-paid person\'s opinion) plus <b>attrition</b>: stamina won, not the better argument.', status: 'wrong', flow: ['esc>appr'], err: ['esc'], badges: { esc: ['by rank', 'err'] } },
        { text: 'Marco never commits. Every production issue restarts the debate ("this would not happen with RabbitMQ"). Six months later part of the system is moved back. The work is done twice.', status: 'problem', nodes: ['pb', 'adr'], err: ['pb', 'adr'], badges: { pb: ['no commit', 'err'], adr: ['no ADR', 'err'] }, tone: 'err' },
        { text: '<b>Never let a dispute run without a named decider and a date.</b> If the same arguments are being repeated, stop the debate, name a driver and one approver, and agree the criteria before anything else.', status: 'choose', nodes: ['drv', 'appr'], badges: { appr: ['name one', 'info'] } }
      ]
    },
    {
      id: 'twoway', title: 'A choice that is cheap to undo: decide in a day', tone: 'info',
      steps: [
        { text: 'A smaller argument: which JSON library to use in a new service. Replacing it later means changing one file. This is a <b>two-way door</b>: cheap to undo.', nodes: ['pa', 'pb'], badges: { pb: 'reversible' } },
        { text: 'Bezos (2016 letter): reversible decisions "can use a <b>light-weight process</b>". The technical lead of the team that owns the service is the approver. Nobody writes criteria down, and there is no spike. <b>This is right:</b> being wrong costs less than a long process would.', status: 'correct', nodes: ['appr'], ok: ['appr'] },
        { text: 'Decide today. Note it in two lines in the service\'s README (the main description file), and set a <b>revisit trigger</b>: "if converting data takes more than 2 ms for the slowest 1% of requests, reconsider".', status: 'correct', flow: ['appr>adr'], ok: ['adr'], badges: { adr: ['1 day', 'ok'] }, tone: 'ok' },
        { text: '<b>Choose the one-day process</b> when undoing the choice is cheap. <b>It is the wrong process</b> for a database, a broker or a public interface, where a quick decision by one person can cost months.', status: 'choose', nodes: ['appr'], badges: { appr: ['two-way doors', 'info'] } }
      ]
    },
    {
      id: 'escalate', title: 'Asking a manager for help, done well', tone: 'warn',
      steps: [
        { text: 'A launch is 6 weeks away, and the parties <b>cannot agree on the criteria</b>. Priya will not give on-call load any weight. Marco says that capacity beyond today\'s needs is guesswork.', status: 'problem', nodes: ['crit'], warn: ['crit'], badges: { crit: ['stuck', 'warn'] }, tone: 'warn' },
        { text: 'The driver takes it to the director <b>together with both engineers</b> (this is escalation), with one shared page: both options, the weights in dispute, and the date a decision is needed. Nobody goes to the director alone. <b>This is right:</b> the director hears one version, not two.', status: 'correct', flow: ['drv>esc'], badges: { esc: 'one shared page' } },
        { text: 'The director does not pick a broker. She sets the <b>missing priority</b> ("easy operation matters more than spare capacity for the next 18 months") and hands the decision back.', status: 'correct', flow: ['esc>appr'], ok: ['esc'], badges: { appr: 'weights set' } },
        { text: 'With the weights settled, the scoring table decides in a day. The escalation supplied <b>context</b>. It did not overrule the experts.', status: 'correct', flow: ['crit>mx', 'mx>appr', 'appr>adr'], ok: ['mx', 'adr'], tone: 'ok' },
        { text: '<b>Escalate</b> when you cannot agree what matters, or when the approver is one of the parties. Go together, with one page. <b>Do not escalate</b> to make the manager pick the technology: that takes the decision away from the people who know most.', status: 'choose', nodes: ['esc', 'crit'], badges: { esc: ['for priorities', 'info'] } }
      ]
    },
    {
      id: 'repair', title: 'After the decision: disagree, commit, repair', tone: 'ok',
      steps: [
        { text: 'The decision goes against Marco. The approver tells him <b>first and in private</b>, before the announcement, and explains which criteria decided it.', status: 'correct', flow: ['appr>adr', 'adr>rep'], badges: { rep: 'told first' } },
        { text: 'His concern (on-call load) is written into the ADR as a <b>consequence and a revisit trigger</b>: "if the broker causes more than 2 alerts a week for a quarter, reopen the decision".', status: 'correct', nodes: ['adr'], ok: ['adr'], badges: { adr: 'dissent recorded' } },
        { text: 'He is given a visible role: he owns the operating guides (runbooks) and the alerting for Kafka. People commit more easily to something they help shape.', status: 'correct', flow: ['rep>pa'], ok: ['pb'], badges: { pb: ['commits', 'ok'] } },
        { text: 'A month later the two review a design together. The relationship survived because the <b>process was fair</b>, even though the result was not his first choice.', status: 'correct', nodes: ['pa', 'pb'], ok: ['pa', 'pb'], tone: 'ok' },
        { text: '<b>Do this every time</b> a decision goes against someone whose support you need. "Disagree and commit" is real only if the disagreement is written down and has a trigger. <b>Skipping it</b> gives you a commitment in name only, and the argument returns at the first incident.', status: 'choose', nodes: ['rep', 'adr'], badges: { rep: ['always', 'ok'] } }
      ]
    },
    {
      id: 'choose', title: 'So which do you choose?', tone: 'info',
      steps: [
        { text: 'Ask two questions about the decision: <b>how hard is it to undo, and who decides?</b> The answers pick how much process you need.', status: 'choose', nodes: ['appr'], badges: { appr: ['who decides?', 'info'] } },
        { text: '<b>Cheap to undo (two-way door)</b>: the owner decides within a day, with no spike, and writes two lines plus a revisit trigger.', status: 'correct', flow: ['appr>adr'], ok: ['appr', 'adr'], badges: { adr: ['1 day', 'ok'] }, tone: 'ok' },
        { text: '<b>Hard to undo (one-way door)</b>: choose the full process. A driver, one approver, interests turned into weighted criteria before scoring, a spike for evidence, a scoring table with a sensitivity check.', status: 'correct', flow: ['drv>pa', 'pa>crit', 'crit>spike', 'spike>bench', 'bench>mx', 'mx>appr'], ok: ['crit', 'mx', 'appr'], badges: { crit: ['weights first', 'ok'] }, tone: 'ok' },
        { text: '<b>Stuck on what matters, or the approver is a party</b>: escalate together to get the missing priority set. Then decide yourselves.', status: 'choose', flow: ['drv>esc', 'esc>appr'], badges: { esc: ['priority only', 'info'] } },
        { text: '<b>How to behave in the room</b>: collaborate when the decision matters to both sides. Compete (push your view through) only in an emergency. Give way when the issue matters far more to the other person. Compromise on scope or timing, not by running both technologies. Avoid only what is trivial.', status: 'tradeoff', nodes: ['pa', 'pb'], badges: { pa: ['collaborate', 'ok'] } },
        { text: '<b>Always, after a one-way door</b>: write the decision and the disagreement in an ADR, tell the person who lost first, and give them a real role.', status: 'correct', flow: ['appr>adr', 'adr>rep'], ok: ['adr', 'rep'], tone: 'ok' },
        { text: '<b>Never</b>: let rank decide (HiPPO); require everyone to agree; let the debate run until one side gives up; pick the weights after seeing the scores.', status: 'wrong', nodes: ['esc', 'crit'], err: ['esc'], badges: { esc: ['not by rank', 'err'] }, tone: 'err' }
      ]
    }
  ],

  knobs: {
    intro: 'The same dispute (Kafka or RabbitMQ) can be handled in many ways. Each row is a real choice that the driver or the manager makes: how people behave, who decides, what the scores are based on, and how hard the decision is to undo. Pick one option per row, then read the meters and the verdict. A long green bar is good, a short red bar is bad. The values are <em>illustrative</em>, built from the reasoning in Thomas–Kilmann, Fisher &amp; Ury and the Bezos letters, not from a study.',
    meterHelp: {
      'Decision speed': 'Roughly how many days it takes to reach a decision. A longer bar means faster. Faster is better, as long as quality does not suffer.',
      'Decision quality': 'How likely the chosen option is the right one for the agreed needs. Higher is better.',
      'Relationship health': 'Whether the people involved still work well together afterwards. Higher is better.',
      'Commitment after': 'Whether the person who lost the argument actively supports the decision. Higher is better.',
      'Rework risk': 'The chance that the decision is reversed later and the work is done twice. The text says low, medium or high. Low is better; a long green bar means low risk.'
    },
    controls: [
      { id: 'mode', label: 'How people handle the conflict', hint: 'The five Thomas–Kilmann modes. They differ in how hard you push your own view and how much you help the other side.', type: 'seg', value: 'collab', options: [
        { v: 'compete', l: 'Competing', hint: 'Push your own view through. Right in an emergency. Between equals it leaves a loser who does not commit.' }, { v: 'collab', l: 'Collaborating', hint: 'Push your view and help the other side: look for an answer that meets both sets of needs. Best result and support; it costs time.' }, { v: 'compro', l: 'Compromising', hint: 'Each side gives up something. Quick and fair-looking. In architecture it often means running both technologies, which doubles the operating work.' }, { v: 'avoid', l: 'Avoiding', hint: 'Do not deal with it. Fine for trivial issues. Otherwise the dispute comes back in code reviews and incidents.' }, { v: 'accom', l: 'Accommodating', hint: 'Give way to the other side. Fast and kind. Quality suffers if the person who gave way had the better case.' }] },
      { id: 'fw', label: 'Who decides, and how', hint: 'The rule that ends the discussion.', type: 'seg', value: 'daci', options: [
        { v: 'none', l: 'None', hint: 'Nobody is named. The outcome is set by rank or by who gives up first.' }, { v: 'consensus', l: 'Full consensus', hint: 'Everyone must agree. Strong support if it works. Any one person can block, so it is slow.' }, { v: 'daci', l: 'DACI with one approver', hint: 'A driver runs the process and one named approver decides by a date. Fast and clear. The approver must explain the decision.' }, { v: 'escalate', l: 'Escalate to manager', hint: 'A more senior person makes the choice. It unblocks a stuck team, but takes the decision away from the people who know most.' }] },
      { id: 'ev', label: 'Evidence', hint: 'What the scores are based on.', type: 'seg', value: 'spike', options: [
        { v: 'opinion', l: 'Opinions', hint: 'Scores come from experience and belief. No delay. The senior or louder voice tends to win.' }, { v: 'spike', l: 'Spike + benchmark', hint: 'A short experiment with a fixed time limit measures both options. Better scores and more support. It costs days.' }] },
      { id: 'door', label: 'How hard the decision is to undo', hint: 'Bezos\'s door test. It sets how much process the decision deserves.', type: 'seg', value: 'one', options: [
        { v: 'one', l: 'One-way (irreversible)', hint: 'Hard or very costly to undo, such as a database, a broker or a public interface. Deserves evidence and a careful process.' }, { v: 'two', l: 'Two-way (reversible)', hint: 'Cheap to undo, such as a library inside one service. Decide fast and check again with data.' }] }
    ],
    evaluate(s) {
      const c = (x) => Math.max(0, Math.min(1, x));
      const M = { compete: [0.6, 0.45, 0.25, 0.35], collab: [0.45, 0.85, 0.85, 0.85], compro: [0.7, 0.5, 0.65, 0.55], avoid: [0.15, 0.3, 0.5, 0.3], accom: [0.8, 0.45, 0.7, 0.5] }[s.mode];
      const F = { none: [-0.25, -0.1, -0.1, -0.2], consensus: [-0.3, 0, 0.05, 0.15], daci: [0.2, 0.1, 0.05, 0.1], escalate: [0.1, -0.05, -0.15, -0.15] }[s.fw];
      const spike = s.ev === 'spike', one = s.door === 'one';
      let speed = M[0] + F[0] - (spike ? (one ? 0.08 : 0.2) : 0) + (one ? 0 : 0.1);
      let quality = M[1] + F[1] + (spike ? 0.2 : -0.1) - (one && !spike ? 0.1 : 0);
      let rel = M[2] + F[2] + (spike ? 0.05 : -0.05);
      let commit = M[3] + F[3] + (spike ? 0.08 : -0.05);
      [speed, quality, rel, commit] = [speed, quality, rel, commit].map(c);
      const rework = c((1 - quality) * (one ? 0.9 : 0.4) + (1 - commit) * 0.4);
      const days = Math.round((one ? 14 : 3) * (1.6 - speed) * (spike && !one ? 1.4 : 1));
      const lvl = (x) => (x >= 0.7 ? 'high' : x >= 0.45 ? 'medium' : 'low');
      const metrics = [
        { k: 'Decision speed', v: '≈ ' + days + ' days', s: speed, hint: 'illustrative' },
        { k: 'Decision quality', v: lvl(quality), s: quality },
        { k: 'Relationship health', v: lvl(rel), s: rel },
        { k: 'Commitment after', v: lvl(commit), s: commit },
        { k: 'Rework risk', v: lvl(rework), s: 1 - rework }
      ];
      const notes = [];
      if (s.mode === 'compete') notes.push('<b>Competing</b> is right for emergencies and for unpopular decisions that have to be made (Thomas–Kilmann). Between equals on a design choice it produces a winner, and a loser who does not commit.');
      if (s.mode === 'avoid') notes.push('<b>Avoiding</b> puts the choice off, and the dispute comes back in code reviews and incidents. It is fine only for trivial issues or ones that cannot be decided yet.');
      if (s.mode === 'accom') notes.push('<b>Accommodating</b> is fast and kind, but if the person who gave in had the better case, quality pays. Use it when the issue matters much more to the other side.');
      if (s.mode === 'compro') notes.push('<b>Compromising</b> on architecture often means "both brokers": twice the operating work. Split the difference on <i>scope or timing</i>, not on the technology.');
      if (s.mode === 'collab') notes.push('<b>Collaborating</b> looks for an option that satisfies both sets of interests. It costs time, so reserve it for decisions that matter.');
      if (s.fw === 'consensus') notes.push('Full consensus gives every participant a veto. The Internet Engineering Task Force (IETF) uses <b>rough consensus</b> instead: every objection is answered, but not every objection has to be satisfied (its document RFC 7282; RFC stands for request for comments).');
      if (s.fw === 'none') notes.push('With no named decider, the outcome is set by rank or by <b>attrition</b> (who gives up first). Name a driver and one approver, with a date.');
      if (s.fw === 'escalate') notes.push('Escalating the <i>choice</i> takes it away from the experts. Escalate to get a <b>missing priority</b> set, then let the approver decide.');
      if (!spike && one) notes.push('A one-way door decided on opinions: run a <b>spike with a fixed time limit</b>, so that the scores come from evidence and not from seniority.');
      if (spike && !one) notes.push('A spike for a reversible choice costs more than being wrong: just try it and <b>revisit with data</b>.');
      let verdict;
      if (s.fw === 'none' && (s.mode === 'compete' || s.mode === 'avoid')) verdict = '❌ <b>Bad for any decision.</b> Nobody owns it, there is no deadline, and people either fight or hide. The outcome will be set by rank or by who gives up first, and the work is likely to be redone. <b>To fix it:</b> choose DACI with one approver, and the Collaborating mode.';
      else if (!one && s.fw === 'consensus') verdict = '⚠ <b>Bad fit: too much process for a choice that is cheap to undo.</b> A reversible decision does not need everyone\'s agreement. <b>To fix it:</b> choose DACI with one approver and let the owner decide in a day.';
      else if (one && !spike) verdict = '⚠ <b>Risky: a decision that is hard to undo, made on opinions.</b> If the opinions are wrong, you find out after everything depends on the choice. <b>To fix it:</b> set Evidence to Spike + benchmark and score the options in a weighted table before committing.';
      else if (s.fw === 'daci' && s.mode === 'collab' && spike) verdict = '✅ <b>Good for a decision that is hard to undo.</b> People work on interests together, one approver decides, and the scores come from evidence. It is slower to start and is rarely reopened.' + (one ? '' : ' For this reversible choice it is more than you need: you could drop the spike and decide in a day.');
      else if (s.fw === 'daci' && !one && !spike) verdict = '✅ <b>Good for a choice that is cheap to undo.</b> A named owner decides quickly and checks again later with data. The effort matches the size of the decision.';
      else if (s.fw === 'escalate') verdict = '👍 <b>Acceptable for getting unstuck, weak as a habit.</b> A manager can unblock the team, but support from the people who lost is lower. <b>To improve it:</b> ask the manager to set the priority, then let a named approver (DACI) pick the technology.';
      else verdict = '👍 <b>Workable, but not the best match.</b> ' + (s.fw !== 'daci' ? '<b>To improve it:</b> name one approver (DACI), so the decision has an owner and a date. ' : '') + (s.mode !== 'collab' && one ? 'For a decision this hard to undo, the Collaborating mode gives better quality and more support. ' : '') + (spike && !one ? 'A spike costs more than being wrong on a reversible choice: try it and check again with data.' : '');
      const badges = {};
      badges.appr = s.fw === 'none' ? ['nobody', 'err'] : s.fw === 'consensus' ? ['everyone', 'warn'] : s.fw === 'escalate' ? ['director', 'warn'] : ['one D', 'ok'];
      if (!spike) badges.bench = ['opinions', 'warn'];
      const flow = spike ? ['drv>pa', 'pa>crit', 'crit>spike', 'spike>bench', 'bench>mx', 'mx>appr', 'appr>adr'] : ['drv>pa', 'pa>crit', 'crit>mx', 'mx>appr', 'appr>adr'];
      if (s.fw === 'escalate') flow.splice(1, 0, 'drv>esc', 'esc>appr');
      return {
        metrics, verdict, notes: notes.slice(0, 4), badges, flow,
        hide: spike ? [] : ['spike'],
        labels: { appr: { label: { none: 'No approver', consensus: 'Everyone', daci: 'Approver', escalate: 'Director decides' }[s.fw], sub: one ? 'one-way door' : 'two-way door' } },
        err: s.fw === 'none' ? ['appr'] : [], warn: !spike && one ? ['bench'] : [], ok: s.fw === 'daci' ? ['appr'] : []
      };
    }
  },

  widget: {
    title: 'Kafka vs RabbitMQ: resolve it with interests, weights and a spike',
    caption: 'Two engineers, two positions: Kafka or RabbitMQ (both are message brokers, software that carries messages between services). Work through the buttons in order. <b>1 · Ask why</b>: each position turns into the needs behind it, and those become the five criteria in the list. <b>2 · Set the weights</b> with the sliders (how much each criterion matters), then <b>lock</b> them. You do this before any score is shown, so nobody can adjust the weights to make a favourite win. <b>3 · Run the spike</b>: a 5-day experiment fills in the scores (1 to 5). The top bars show each option\'s weighted total and the winner. The lower bars show the <b>sensitivity</b>: how many points one weight would have to change to flip the winner. A short red bar means the result is fragile. The log says after each step whether you are on the right track, and the decision is written out as a decision record (ADR). Then press Reset, give Priya\'s two criteria more weight, and watch the winner change. Scores are <em>illustrative</em>.'
  },

  realWorld: {
    intro: 'The ideas come from negotiation research, organisational psychology and a few companies that wrote down how they decide. Every item links to its source.',
    timeline: [
      { when: '1970s', who: 'Kenneth Thomas & Ralph Kilmann', title: 'Five conflict-handling modes', text: 'The Thomas–Kilmann instrument places behaviour on two axes, <b>assertiveness</b> (satisfying your own concerns) and <b>cooperativeness</b> (satisfying the other person\'s), giving competing, collaborating, compromising, avoiding and accommodating. It uses 30 forced-choice pairs. <b>No mode is "best"</b>; each fits some situations.', src: 0 },
      { when: '1981', who: 'Roger Fisher & William Ury', title: '<i>Getting to Yes</i> (Harvard Negotiation Project)', text: 'Principled negotiation: separate the people from the problem, focus on <b>interests not positions</b>, invent options for mutual gain, insist on <b>objective criteria</b>, and know your <b>BATNA</b>. Later editions (1991, 2011) added Bruce Patton.', src: 1 },
      { when: '1999', who: 'Amy Edmondson', title: 'Psychological safety and learning behaviour', text: 'In <i>Administrative Science Quarterly</i>, team psychological safety is "a shared belief held by members of a team that the team is safe for interpersonal risk taking". In a study of <b>51 work teams</b>, it predicted learning behaviour, which in turn predicted performance.', src: 2 },
      { when: '2006', who: 'Bain & Company', title: 'RAPID: "Who has the D?"', text: 'Rogers and Blenko assign <b>Recommend, Agree, Perform, Input, Decide</b>. The "D" is a single point of accountability; the veto-holding "A" should be used sparingly, and a vetoer must propose an alternative or escalate.', src: 3 },
      { when: '2014', who: 'IETF (Pete Resnick)', title: 'RFC 7282: rough consensus', text: '"We reject: kings, presidents and voting. We believe in: rough consensus and running code." Rough consensus means <b>all issues are addressed, not necessarily accommodated</b>; counting heads is not consensus.', src: 4 },
      { when: '2015', who: 'Google re:Work', title: 'Project Aristotle', text: 'Google studied what makes its teams effective and named five dynamics: <b>psychological safety</b>, dependability, structure &amp; clarity, meaning and impact. Psychological safety was "far and away the most important", underpinning the other four.', src: 5 },
      { when: '2016', who: 'Jeff Bezos (2015 letter)', title: 'Type 1 and Type 2 decisions', text: 'Some decisions are <b>one-way doors</b>, consequential and irreversible, and deserve slow, careful deliberation. Most are <b>two-way doors</b> and should be made quickly by small groups. Large companies tend to use the heavy process for everything.', src: 6 },
      { when: '2017', who: 'Jeff Bezos (2016 letter)', title: '"Disagree and commit"', text: '"Never use a one-size-fits-all decision-making process." The letter asks for high-velocity decisions and describes <b>disagree and commit</b>: Bezos backed an Amazon Studios show he doubted, saying he disagreed and committed.', src: 7 },
      { when: 'Ongoing', who: 'Atlassian', title: 'DACI play in the Team Playbook', text: 'Free template: a <b>Driver</b> moves the decision, one <b>Approver</b> makes it, <b>Contributors</b> give expertise, the <b>Informed</b> hear the outcome. The page is titled with the question being answered.', src: 8 }
    ],
    lessons: [
      '<b>Name the decider first.</b> Bain, Atlassian and Amazon all converge on one accountable person, not a vote.',
      '<b>Interests, then criteria, then options.</b> Fisher and Ury\'s objective criteria map directly onto a weighted matrix.',
      '<b>Match process weight to reversibility.</b> Heavy process on two-way doors is a cost Bezos explicitly warns about.',
      '<b>Safety precedes honest dissent.</b> Without it, disagreement goes underground and "commit" is fake.'
    ],
    sources: [
      { title: 'Kilmann & Thomas: Developing a forced-choice measure of conflict-handling behavior: the "MODE" instrument', url: 'https://kilmanndiagnostics.com:443/wp-content/uploads/2018/07/Kilmann-Thomas-Validating-TKI.pdf', pub: 'Kilmann Diagnostics (paper, 1977)' },
      { title: 'Getting to Yes (tag archive)', url: 'https://www.pon.harvard.edu/tag/getting-to-yes', pub: 'Program on Negotiation, Harvard Law School' },
      { title: 'Psychological Safety and Learning Behavior in Work Teams', url: 'https://dash.harvard.edu/entities/publication/13a7b031-0fdd-45ec-a7e0-2b80e2bc679f', pub: 'Edmondson · Administrative Science Quarterly 44(2), 1999' },
      { title: 'Who has the D? How clear decision roles enhance organizational performance', url: 'https://www.bain.com/insights/who-has-the-d', pub: 'Bain & Company (Rogers & Blenko)' },
      { title: 'RFC 7282: On Consensus and Humming in the IETF', url: 'https://www.rfc-editor.org/rfc/rfc7282.html', pub: 'IETF, P. Resnick, June 2014' },
      { title: 'Guide: Understand team effectiveness', url: 'https://rework.withgoogle.com/en/guides/understanding-team-effectiveness', pub: 'Google re:Work' },
      { title: 'Jeff Bezos: There are two types of decisions to make and don\'t confuse them', url: 'https://www.businessinsider.in/jeff-bezos-there-are-two-types-of-decisions-to-make-and-dont-confuse-them/articleshow/51706758.cms', pub: 'Business Insider, April 2016 (quotes the 2015 letter)' },
      { title: '2016 Letter to Shareholders', url: 'https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders', pub: 'Amazon (published April 2017)' },
      { title: 'DACI decision-making framework', url: 'https://www.atlassian.com/team-playbook/plays/daci', pub: 'Atlassian Team Playbook' }
    ]
  },

  tradeoffs: {
    headers: ['Decision', 'Option A', 'Option B', 'Pick when…'],
    rows: [
      ['Who decides', '<b>Consensus</b>: everyone agrees; strong buy-in, slow, gives everyone a veto', '<b>One approver</b> (DACI / RAPID "D"): fast, clear accountability, needs trust in the process', 'One approver almost always; <b>consent</b> ("no reasoned objection") or rough consensus for standards that bind many teams'],
      ['Evidence', '<b>Expert judgement</b>: minutes, cheap, biased by experience and rank', '<b>Spike / benchmark</b>: days, costs engineer time, produces shared facts', 'Spike for one-way doors, and when the dispute is about a claim you can measure ("it cannot handle 50,000 messages per second")'],
      ['Process weight', '<b>Light</b>: the owner decides and writes two lines in the README file', '<b>Heavy</b>: a DACI page (driver, approver, contributors, informed), criteria sign-off, spike, architecture decision record (ADR), review', 'By door type: light for two-way, heavy for one-way. Never one size for all (Bezos)'],
      ['Conflict mode', '<b>Collaborating</b>: best outcomes, most time and energy', '<b>Compromising / accommodating</b>: fast, may lose quality', 'Collaborate when both interests matter and the stakes are high; accommodate when it matters far more to them'],
      ['Escalation', '<b>Resolve at team level</b>: preserves autonomy, can stall', '<b>Escalate</b>: unblocks quickly, risks overruling experts', 'Escalate jointly, with a shared write-up, when <b>priorities</b> conflict or the deadline is at risk']
    ]
  },

  failures: [
    { f: 'HiPPO decides', detect: 'Decision matches the most senior opinion regardless of evidence; juniors stop speaking in reviews', fix: 'Separate Driver and Approver from rank; require criteria and scores before the approver speaks; leaders speak last.' },
    { f: 'Design by committee', detect: 'Every option gets a "yes, and"; the result combines both (two brokers, or two object-relational mappers (ORMs), the libraries that map code objects to database tables)', fix: 'One approver. Use consent ("any reasoned objection?") instead of unanimous agreement.' },
    { f: 'Endless debate / decision by attrition', detect: 'No due date; same arguments in meetings 3, 4 and 5; thread length grows', fix: 'Set time limits: a date for the decision and a fixed number of days for the spike. If the date is missed, the approver decides on the evidence available.' },
    { f: 'Weights tuned to the favourite', detect: 'Criteria change after scores appear; weights land exactly where the preferred option wins', fix: 'Lock criteria and weights (timestamp) before scoring; run a sensitivity check and publish it.' },
    { f: 'Fake commitment', detect: '"I told you so" in incident channels; quiet workarounds; proposals (requests for comments, RFCs) reopened with no new evidence', fix: 'Record the dissent and a revisit trigger in the ADR; talk to the dissenter one to one before the announcement; give them a role that owns part of the result.' },
    { f: 'Escalation as a weapon', detect: 'One party goes to the manager alone; the other learns of the decision second-hand', fix: 'Escalation policy: escalate together, with one shared document, and ask for priorities, not a verdict.' },
    { f: 'Low psychological safety', detect: 'Disagreement only in private messages; retrospectives (team reviews of how work went) are silent; people agree in the meeting and complain after', fix: 'Leaders invite dissent explicitly, thank people for it, and model "I was wrong". Measure with a team survey.' }
  ],

  interview: [
    { q: 'Two senior engineers disagree on Kafka vs RabbitMQ. Walk me through how you resolve it.', a: '<p>First check the <b>door type</b>: a broker for core events is close to one-way, so it deserves real process. Then: <ol><li>Name a neutral <b>Driver</b>, one <b>Approver</b> and a due date (DACI: driver, approver, contributors, informed).</li><li>Ask each engineer <b>why</b>, to turn positions into interests (replay and scale against on-call load, skills and routing).</li><li>Agree <b>criteria and weights before scoring</b>, plus any must-have gates.</li><li>Run a <b>spike with a fixed time limit</b>, with one person from each camp on the same benchmark.</li><li>Score, compute the weighted matrix, run a <b>sensitivity check</b>.</li><li>The approver decides. An architecture decision record (ADR) records the decision, the dissent and a revisit trigger. Talk one to one with the person who lost.</li></ol></p>', fu: 'What if the matrix result is within the noise? (Then it does not matter much which one you pick: decide quickly on a tie-breaker such as team skill, and move on.)', lvl: 'core' },
    { q: 'Name the Thomas–Kilmann conflict modes and when each is appropriate.', a: '<p>Two axes, <b>assertiveness</b> and <b>cooperativeness</b> (Thomas &amp; Kilmann, 1970s):</p><ul><li><b>Competing</b> (high assertiveness, low cooperation): emergencies, security fixes, unpopular but necessary calls.</li><li><b>Collaborating</b> (high, high): important decisions where both sets of concerns must be met.</li><li><b>Compromising</b> (medium): time pressure, equal power; split scope or timing, not architecture.</li><li><b>Avoiding</b> (low, low): trivial issues, or when emotions need to cool first.</li><li><b>Accommodating</b> (low assertiveness, high cooperation): it matters more to them, or you are wrong.</li></ul><p>The misreading is that collaborating is always best: it is the most expensive mode.</p>', lvl: 'core' },
    { q: 'What is the difference between a position and an interest? Give a technical example.', a: '<p>From Fisher &amp; Ury\'s <i>Getting to Yes</i> (1981). A <b>position</b> is what someone demands; an <b>interest</b> is why. "We must use Kafka" is a position; "analytics needs to replay 30 days of events" is an interest. Interests are often compatible even when positions are not: RabbitMQ Streams or a separate archive might meet the replay interest. Interests become <b>criteria</b> in the decision matrix.</p>', lvl: 'core' },
    { q: 'DACI vs RAPID vs RACI: what is the difference?', a: '<p><b>DACI</b> (originated at Intuit, popularised by Atlassian): Driver, Approver, Contributors, Informed; built for a single decision. <b>RAPID</b> (Bain, 2006): Recommend, Agree (a sparing veto), Perform, Input, Decide; one "D". <b>RACI</b> (responsible, accountable, consulted, informed) is for ongoing <i>tasks</i>, not single decisions. All three insist on <b>exactly one</b> accountable decider.</p>', lvl: 'core' },
    { q: 'Explain one-way and two-way doors. How does that change your process?', a: '<p>Bezos\'s 2015 letter: <b>Type 1</b> decisions are consequential and irreversible or nearly so; make them slowly and carefully. <b>Type 2</b> are reversible; make them fast, by individuals or small groups. The 2016 letter: "never use a one-size-fits-all decision-making process". In practice: a broker, a main database or a public interface (API) gets DACI (driver, approver, contributors, informed), a spike and an architecture decision record (ADR). A library, or a screen (UI) choice behind a feature flag (a switch that turns it on or off), gets the owner\'s call today. You can also <b>turn a one-way door into a two-way door</b>, for example by putting the broker behind an interface or an outbox (a table the service writes messages to before they are sent).</p>', lvl: 'core' },
    { q: 'Why agree criteria and weights before scoring options?', a: '<p>Because people (rationally) pick weights that make their favourite win once they see the scores. Locking weights first keeps the discussion on <b>priorities</b>, where the real disagreement usually is. Then a <b>sensitivity analysis</b> (how far a weight must move to flip the result) shows whether the remaining disagreement matters: if the winner only changes with a 30-point swing, stop debating.</p>', fu: 'How do you handle must-haves? (As gates, before weighting: an option that fails a gate is out, however high it scores elsewhere.)', lvl: 'deep' },
    { q: 'What does "disagree and commit" mean, and how is it misused?', a: '<p>Bezos (2016 letter): voice disagreement fully, then once a decision is made, support it as if it were yours. Misuses: a leader using it to <b>skip the listening</b> part ("disagree and commit" as a command), or applying it before the dissenter has been heard. It only works with a fair process, a recorded dissent and a <b>revisit trigger</b>, so commitment is to a decision, not to silence.</p>', lvl: 'core' },
    { q: 'What is psychological safety, and what is the evidence for it?', a: '<p>Amy Edmondson (1999): "a shared belief held by members of a team that the team is safe for interpersonal risk taking". In 51 teams it predicted <b>learning behaviour</b>, which predicted performance. Google\'s Project Aristotle (re:Work, 2015) found it was the most important of five team dynamics. It is not "being nice": it is being able to say "I think this design is wrong" without penalty, which is what makes technical conflict productive.</p>', lvl: 'core' },
    { q: 'Tell me about a time you resolved a technical disagreement between senior engineers.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: two staff engineers had argued for three weeks over Kafka vs RabbitMQ for a new order-events pipeline; a launch was 10 weeks out. <b>Task</b>: as the architect, get a decision both would back within two weeks. <b>Action</b>: I wrote a DACI page (driver, approver, contributors, informed) with the vice president (VP) of Platform as approver and a date; ran one-to-one talks to surface interests (replay and growth vs on-call load and team skill); agreed five weighted criteria with site reliability engineering (SRE) and data before any scoring; ran a 5-day spike with one engineer from each side on the same benchmark of 20,000 messages per second and a broker-failure drill. <b>Result</b>: Kafka (managed) won by 0.4 points and stayed ahead under any ±15-point weight change; the RabbitMQ advocate\'s on-call concern became the revisit trigger in the architecture decision record (ADR), and he owned the alerting. We hit the launch, and the debate did not reopen.', lvl: 'deep' },
    { q: 'Tell me about a time you disagreed with a decision and committed anyway.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: our director chose a single shared Postgres cluster for four services; I had argued for database-per-service. <b>Task</b>: make the decision succeed without arguing it again. <b>Action</b>: I stated my concern once, in writing, with the specific risk (cross-team schema coupling) and asked for a revisit trigger: "more than two cross-service schema changes a month". Then I wrote the schema-ownership conventions and a continuous integration (CI) check, run on every change, that blocked queries joining tables across schemas. <b>Result</b>: the trigger never fired in 18 months; the CI check caught 11 violations; the director later asked me to lead the next data-platform decision.', lvl: 'core' },
    { q: 'Tell me about a time a conflict damaged a working relationship, and how you repaired it.', a: '<em>Sample story with illustrative numbers. Swap in your own experience.</em><br><b>Situation</b>: after I pushed hard for gRPC (a fast binary protocol for calls between services) in a design review, a senior engineer who preferred REST (representational state transfer: plain HTTP with JSON) stopped reviewing my pull requests (PRs). <b>Task</b>: restore a working relationship on a team of six. <b>Action</b>: I asked for a one-to-one talk, acknowledged that I had argued in public in a way that made it feel personal, and asked what I had missed. His real interest was browser clients and debuggability; we agreed a gRPC-Gateway facade that offers the same calls as JSON over HTTP, and I asked him to own its design. <b>Result</b>: reviews resumed within a week; the facade served 3 browser apps; we co-presented the API guidelines a quarter later.', lvl: 'deep' },
    { q: 'When should you escalate a technical disagreement, and how?', a: '<p>Escalate when <b>priorities</b> conflict (and only someone above can set them), when the deadline is at risk, or when the approver is a party. Do it <b>jointly</b>: both parties, one shared write-up of the options and the disputed trade-off, and the date a decision is needed. Ask the manager to set the <b>missing priority</b>, not to pick the technology. Never escalate alone; it destroys trust even when you are right.</p>', lvl: 'deep' }
  ],

  code: [
    {
      title: 'Python: weighted decision matrix with sensitivity analysis', lang: 'python',
      code: `from dataclasses import dataclass

@dataclass(frozen=True)
class Criterion:
    name: str
    weight: float  # agreed BEFORE scores are seen

def totals(crit: list[Criterion], scores: dict[str, dict[str, float]]) -> dict[str, float]:
    w = sum(c.weight for c in crit)
    return {opt: sum(c.weight * s[c.name] for c in crit) / w for opt, s in scores.items()}

def flip_delta(crit, scores, win: str, other: str, name: str) -> float | None:
    """Weight change on one criterion (others fixed) that makes win and other tie."""
    margin = sum(c.weight * (scores[win][c.name] - scores[other][c.name]) for c in crit)
    d = scores[win][name] - scores[other][name]
    if d == 0:
        return None                      # this weight cannot change the order
    delta = -margin / d
    w = next(c.weight for c in crit if c.name == name)
    return delta if w + delta >= 0 else None   # weights cannot go negative

crit = [Criterion("throughput", 25), Criterion("replay", 25), Criterion("routing", 15),
        Criterion("ops_burden", 20), Criterion("team_skill", 15)]
scores = {"kafka":    {"throughput": 5, "replay": 5, "routing": 2, "ops_burden": 2, "team_skill": 2},
          "rabbitmq": {"throughput": 3, "replay": 3, "routing": 5, "ops_burden": 4, "team_skill": 5}}

t = totals(crit, scores)
win, other = sorted(t, key=t.get, reverse=True)
print({k: round(v, 2) for k, v in t.items()}, "winner:", win)
for c in crit:
    d = flip_delta(crit, scores, win, other, c.name)
    print(f"{c.name:11} {'cannot flip' if d is None else f'flips at {d:+.0f} pts'}")`,
      note: 'With these illustrative scores RabbitMQ wins 3.80 to 3.50; raising "replay" by 15 points flips it. A flip under ~10 points means the decision is about weights, so go back and agree them.'
    },
    {
      title: 'YAML: DACI record for the broker decision', lang: 'yaml',
      code: `# decisions/2026-11-broker.daci.yaml  (rendered into the Confluence DACI page)
question: "Which message broker do we use for order events?"
door: one-way            # consumers and schemas will depend on it
due: 2026-11-25
driver: em.lena          # outside both camps; runs the process
approver: vp.platform    # exactly one
contributors: [priya.staff, marco.senior, sre.oncall-lead, data.analytics-lead]
informed: [eng-all, product-orders]
gates:                   # must-haves; fail one and the option is out
  - "Managed offering available in eu-west-1"
  - "At-least-once delivery with consumer acks"
criteria:                # agreed and locked before scoring
  locked_at: 2026-11-12T16:00:00Z
  items:
    - { name: throughput, weight: 25, anchor: "5 = 3x peak (60k msg/s) with p99 < 50 ms" }
    - { name: replay,     weight: 25, anchor: "5 = replay 30 days by offset or timestamp" }
    - { name: routing,    weight: 15, anchor: "5 = per-message routing without code" }
    - { name: ops_burden, weight: 20, anchor: "5 = < 1 page/month in the spike drill" }
    - { name: team_skill, weight: 15, anchor: "5 = 3+ engineers have run it in prod" }
spike:
  timebox_days: 5
  owners: [priya.staff, marco.senior]   # one from each camp
  evidence: "https://wiki.example.com/spikes/broker-2026-11"
escalation: "If criteria not locked by 2026-11-14, Driver and both parties escalate jointly to Director, Platform."`,
      note: 'Keep the file next to the ADR. The <code>locked_at</code> timestamp is what proves the weights were agreed before scoring.'
    },
    {
      title: 'ADR template recording the decision and the dissent', lang: 'bash',
      code: `# ADR-0042: Message broker for order events

Status: Accepted (2026-11-24)   Approver: vp.platform   Driver: em.lena
Door type: one-way (mitigated: producers publish via an outbox + Broker port)

## Context
Order events must reach 6 consumers; analytics needs 30-day replay;
current peak 20k msg/s, plan for 3x. On-call is 4 engineers.

## Options considered
1. Managed Kafka     2. RabbitMQ (quorum queues + Streams)

## Criteria (locked 2026-11-12) and results
| Criterion  | Weight | Kafka | RabbitMQ | Evidence        |
|------------|--------|-------|----------|-----------------|
| throughput |   25   |   5   |    3     | spike run #3    |
| replay     |   25   |   5   |    3     | spike notes s.2 |
| ...        |        |       |          |                 |
Weighted: Kafka 3.9, RabbitMQ 3.5. Winner holds under any +/-15 pt weight change.

## Decision
We will use managed Kafka for order events.

## Dissent (recorded with consent)
marco.senior: on-call load and team skill are under-weighted for an
18-month horizon. Commits to the decision; owns alerting and runbooks.

## Consequences and revisit trigger
+ Replay and headroom. - New skill for on-call; training budget approved.
Revisit if broker pages > 2/week for a full quarter, or cost > 1.5x estimate.`,
      note: 'Markdown, following Michael Nygard\'s ADR format with two additions: a <b>Dissent</b> section and an explicit <b>revisit trigger</b>. Both end relitigation without silencing anyone.'
    }
  ],

  related: ['rfcs-adrs', 'stakeholder-communication', 'build-vs-buy', 'conways-law', 'quality-attributes', 'sd:message-queue']
});
