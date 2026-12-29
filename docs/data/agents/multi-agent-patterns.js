IA.register({
  track: 'agents',
  slug: 'multi-agent-patterns',
  title: 'Multi-agent patterns',
  tagline: 'Several agents are a <b>distributed system whose messages are written in prose</b>. You gain separate contexts, parallel work and separate rights. You pay with lost details, more ways to fail and harder debugging. Start with one agent, and add a second one only for a reason you can measure.',
  tldr: {
    problem: 'A team draws an org chart: researcher, analyst, critic, manager. The demo looks impressive. In production the critic agrees with everything, two agents send a case back and forth, half of the facts get lost between them, and nobody can say whether one agent would have done the same job for less.',
    model: 'Ask first <b>who controls the next step</b>: your code (chain, router, parallel, evaluator loop), one leading model (orchestrator and workers), or the agents among themselves (handoff, blackboard, debate). The further you move to the right, the more flexible and the less predictable it gets. Then define the contract: what goes down, what comes back, who may write.',
    hook: 'Do not split by job title. Split by <b>context, rights or time</b>: a part that needs its own reading, its own permissions, or can run at the same time.',
    facts: [
      { v: '77%', l: 'chance that five steps in a row all succeed, if each succeeds in 95 of 100 cases and they are independent (0.95⁵ = 0.774)' },
      { v: '+81% / −39 to −70%', l: 'centralised agents on a task that can be split, and all multi-agent variants on step-by-step planning, each against one agent. From one 2025 preprint with 180 configurations' },
      { v: 'A2A 1.0.1', l: 'latest release in the changelog of the Agent2Agent specification (26 May 2026). Version 1.0.0 is from 12 March 2026, under the Linux Foundation' }
    ]
  },
  intro: {
    what: 'The loop, handoffs and the basic idea of orchestrator and workers are in <a href="../python/agent-frameworks.html">Agent frameworks</a>, and subagents as a tool for a clean context in <a href="agent-context-engineering.html">Context engineering</a>. This page is about the decision and the engineering: which pattern fits which task, what the messages must contain, how failures spread, and how to prove that the extra agents are worth it. The example is a screening case: is the person in a payment the same as the person on a sanctions list? See <a href="../domain/sanc-case-management.html">Case management</a>.',
    analogy: { icon: '🏥', title: 'A hospital, not a talk show', text: 'A surgeon does not discuss with four colleagues who is right. There is one responsible doctor. The laboratory gets a clear order with a patient number and returns a value with a unit, a time and a signature. The laboratory does not change the treatment plan. When a shift ends, there is a fixed handover form, because that is where most information gets lost. Good multi-agent systems look like this: one owner, small orders, typed results, a form for the handover.' },
    steps: [
      { t: 'Measure one agent', d: 'Take 50 real cases and one agent with good tools. Record the success rate, tokens and time. This is the baseline. Without it you cannot say later that the new design is better.' },
      { t: 'Find the reason to split', d: 'Too much reading for one context, parts that can run in parallel, different rights, or different owners. “It would be cleaner” is not a reason.' },
      { t: 'Let code control what is known', d: 'If the steps are always the same, write them in code: a chain, a router, a parallel call. A model should decide the path only where the path is really open.' },
      { t: 'Write the brief', d: 'Goal, inputs with ids, what is out of scope, allowed tools, budget, output format. The worker knows nothing else. Whatever is missing here will be guessed.' },
      { t: 'Define the result', d: 'A small typed object: status, findings, sources, open points. Not a transcript and not an essay. “I could not find it” must be a normal answer.' },
      { t: 'Name one writer', d: 'Many may read and propose. Exactly one place changes the case, the file or the account.' },
      { t: 'Limit the whole tree', d: 'One budget for all agents together: tokens, calls, depth, time. Each worker also gets a time-out, and the lead knows how many results are enough.' },
      { t: 'Compare again', d: 'Same cases, same total budget. Keep the more complex design only if it wins where it matters.' }
    ],
    widget: 'multi-agent-patterns-intro',
    terms: [
      ['prompt chain', 'Fixed steps in code. The output of one call is the input of the next, with checks in between.'],
      ['router', 'One cheap decision that sends the case to one of several specialised prompts or agents.'],
      ['orchestrator and workers', 'A leading model splits the task at run time, gives out orders and merges the results.'],
      ['evaluator and optimiser', 'One call produces, another one judges against clear criteria, and the first one improves. With a limit on rounds.'],
      ['handoff', 'Control of the conversation moves to another agent, together with the history or a summary.'],
      ['hierarchy', 'Orchestrators under an orchestrator. Each level loses detail.'],
      ['debate / voting', 'Several agents answer the same question. A judge or a majority decides.'],
      ['blackboard', 'Agents do not talk to each other. They read and add entries on a shared board, and a controller decides who is next.'],
      ['brief', 'The order for a worker. Its only knowledge about the task.'],
      ['single writer', 'Only one agent or service may change a given object.'],
      ['A2A', 'Agent2Agent, an open protocol for calling an agent that belongs to somebody else: agent card, messages, tasks, artifacts.'],
      ['correlated errors', 'Agents with the same model and the same input make the same mistakes. A second opinion is then worth little.']
    ]
  },
  visual: {
    title: 'Pattern calculator: messages, tokens, time and success',
    caption: 'Choose a pattern and describe the task. The drawing shows who talks to whom, and the table compares all patterns for the same task. <b>The numbers are illustrative.</b> They follow from the simple formulas shown below the table, not from measurements of any model.'
  },
  gotchas: [
    { trap: 'Agents by job title', why: '“Researcher”, “analyst” and “writer” all need the same case facts. Each border between them turns facts into a summary. The roles are a picture of a company, not of the information.', fix: 'Draw which part needs which inputs. Split where few facts cross the border. Different knowledge can also be loaded into one agent as a skill or as tools.' },
    { trap: 'A brief that assumes shared knowledge', code: '"Check the owner as discussed and use the usual source."', lang: 'text', why: 'The worker starts with an empty context. It does not know what was discussed, so it guesses and sounds sure.', fix: 'Fill in a schema with required fields and refuse incomplete briefs in code. Pass ids, dates and constraints word for word. Test each worker with its brief alone.' },
    { trap: 'Two agents write the same object', why: 'Both read version 1. One sets the risk to 80, the other adds a note and writes the whole object back with risk 20. The finding is gone and no error appears.', fix: 'Workers return proposals or add rows. One owner writes, with a version check. Enforce it with database rights, as in the SQL tab. In code repositories, give each agent its own branch or work tree.' },
    { trap: 'A critic without its own evidence', why: 'The critic has the same model and reads the text that the first agent wrote. It mostly confirms, or it finds something just because it was asked to.', fix: 'Prefer checks in code: does the source exist, does the sum match, does the test pass? If a model must judge, give it the raw source, clear criteria and permission to say “no problem”. Measure how many known errors it finds.' },
    { trap: 'No common limit', why: 'Each worker has a limit of 20 turns. The lead starts eight workers, and each starts three more. All limits are respected, and the case costs 100 times the plan.', fix: 'One budget object or budget row for the whole tree, reserved <b>before</b> each call. Limit depth to one level unless you have proof that you need more. Stop when a round brings nothing new.' },
    { trap: 'All agents use the same service account', why: 'The agent that reads web pages can then also release payments, at least indirectly. A manipulated page can use the strongest right in the system.', fix: 'One identity per agent role, the smallest set of tools, and the user’s own rights passed on for each call. Text from a worker that read untrusted content stays untrusted, also when the lead quotes it. See <a href="agent-security.html">Securing agents</a>.' },
    { trap: 'Waiting for all or ignoring the missing', why: 'One of six workers hangs. Either the whole case waits, or the lead writes a complete-looking report from five results.', fix: 'Define in advance how many results are needed and which are mandatory. A missing part becomes a visible gap in the answer, written by code. A mandatory gap means a person has to look.' },
    { trap: 'Comparing with a weak single agent', why: 'The new system gets better tools, a longer prompt and four times the tokens. The old one gets nothing. Of course it wins.', fix: 'Give the single agent the same tools and the same total budget, for example more turns or a second try. Compare case by case, not only the two averages.' }
  ],
  scenarios: [
    { title: 'Two agents play ping-pong',
      symptom: 'A case is handed over 41 times between the billing and the refund agent. The customer sees “I am connecting you with a colleague” again and again.',
      diagnose: `turn  agent    reason for handoff
 6    billing  amount above 100, refund team decides
 7    refunds  invoice missing, billing has it
 8    billing  amount above 100, refund team decides   <- same reason, nothing new`,
      lang: 'text',
      cause: 'Each rule is right on its own. Nobody owns the case, and the missing invoice is not a fact that both agents can see.',
      fix: 'Keep the state of the case (open question, missing item, owner) outside of the prompts. Allow a second handoff to the same agent only if something has changed. After the limit, a person gets the case together with its history.' },
    { title: 'A wrong fact becomes the truth',
      symptom: 'The final report says that the company belongs to a listed person. The registry says something else. Four agents had “confirmed” it.',
      cause: 'One worker mixed up two companies with similar names. The lead put the sentence into the next briefs as background. The other agents did not check it, they repeated it.',
      fix: 'Every finding carries a source id, and code checks that the source exists and mentions the company. Briefs separate “known, with source” from “to be checked”. Independent workers get the question, not the answer of the others.' },
    { title: 'Six workers are slower than one agent',
      symptom: 'The parallel version needs 95 seconds instead of 60 and costs more.',
      diagnose: `plan 8 s | workers 14, 15, 13, 16, 15, 71 s (429, retry, 429) | merge 9 s`,
      lang: 'text',
      cause: 'The step ends with the slowest worker. All six started at the same moment, hit the rate limit and waited. In addition, three parts needed the result of a fourth one and started with incomplete data.',
      fix: 'Limit the parallel calls to your quota and add jitter. Set a time-out per worker and accept five of six where the case allows it. Put parts that depend on each other into one worker. Watch the 95th percentile of the slowest worker, not the average.' },
    { title: 'Nobody can explain the result',
      symptom: 'An auditor asks why a case was closed. There are nine logs from three services, without a common key.',
      cause: 'Each agent wrote its own trace. The trace context was lost where the lead put an order into a queue.',
      fix: 'One trace per case. Pass the W3C <code>traceparent</code> header in HTTP calls and as a message attribute in the queue. One <code>invoke_agent</code> span per agent run, with task id, version of prompt and model, tokens and status. Store brief and result as documents that the final decision refers to.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Five parts in a row, then with imperfect briefs, then a majority of three. What does this print?', code: `p = 0.95                                  # one agent does one part right

chain   = p ** 5                          # five parts, all must be right
handoff = (p * 0.97) ** 5                 # and each brief keeps what matters in 97 of 100 cases
vote    = p**3 + 3 * p**2 * (1 - p)       # one part, majority of three INDEPENDENT tries

print(f"{chain:.3f} {handoff:.3f} {vote:.3f}")
needed = 0.95 ** (1 / 5)
print(f"{needed:.3f}")                    # per part, if the whole task should reach 95%`, options: ['0.950 0.922 0.950<br>0.950', '0.774 0.774 0.857<br>0.990', "0.774 0.664 0.993<br>0.990", '0.774 0.664 0.857<br>0.950'], answer: 2, run: true, expect: "0.774 0.664 0.993\n0.990", explain: 'Small losses per step multiply. To reach 95% with five parts, each part must reach 99%. The vote looks strong only because the code assumes independent errors. Three copies of one model with the same input are far from independent.' },
    { kind: 'predict', q: 'Two agents hand a case to each other. What does this print?', code: `TURNS = 12

def billing(state): return "refunds" if state["amount"] > 100 else "done"
def refunds(state): return "billing" if not state["invoice"] else "done"
AGENTS = {"billing": billing, "refunds": refunds}

def run(state, guard):
    at, path = "billing", []
    while at != "done":
        if len(path) >= TURNS:
            return f"budget used up after {len(path)} turns"
        if guard and (at, state["invoice"]) in path:      # same agent, nothing new since last time
            return f"loop found after {len(path)} turns -> human"
        path.append((at, state["invoice"]))
        at = AGENTS[at](state)
    return "done: " + " > ".join(a for a, _ in path)

case = {"amount": 250, "invoice": None}
print(run(case, guard=False))
print(run(case, guard=True))
print(run({"amount": 250, "invoice": "I-9"}, guard=True))`, options: ["budget used up after 12 turns<br>loop found after 2 turns -> human<br>done: billing > refunds", 'loop found after 2 turns -> human<br>loop found after 2 turns -> human<br>done: billing > refunds', 'budget used up after 12 turns<br>loop found after 3 turns -> human<br>done: billing', 'budget used up after 12 turns<br>budget used up after 12 turns<br>done: billing > refunds'], answer: 0, run: true, expect: "budget used up after 12 turns\nloop found after 2 turns -> human\ndone: billing > refunds", explain: 'The budget stops the loop, but late. The guard asks a better question: is anything new since this agent last had the case? With the invoice, the case ends after two agents.' },
    { kind: 'predict', q: 'Two agents work on copies of one board. What is left at the end?', code: `board = {"version": 1, "risk": 20, "notes": []}

def read(): return {"version": board["version"], "risk": board["risk"], "notes": list(board["notes"])}

def write(copy, checked):
    if checked and copy["version"] != board["version"]:
        return "conflict"
    board.update(copy, version=board["version"] + 1)
    return "ok"

for checked in (False, True):
    board.update(version=1, risk=20, notes=[])
    a, b = read(), read()                     # two agents start with the same picture
    a["risk"] = 80; a["notes"].append("owner is listed")
    b["notes"].append("address matches")
    print(write(a, checked), write(b, checked), board["risk"], board["notes"])`, options: ["ok ok 80 ['owner is listed', 'address matches']<br>ok conflict 80 ['owner is listed']", "ok ok 80 ['owner is listed']<br>ok conflict 80 ['owner is listed']", "ok conflict 80 ['owner is listed']<br>ok conflict 80 ['owner is listed']", "ok ok 20 ['address matches']<br>ok conflict 80 ['owner is listed']"], answer: 3, run: true, expect: "ok ok 20 ['address matches']\nok conflict 80 ['owner is listed']", explain: 'Without the version check the second write removes the first finding, and both agents get “ok”. With the check the second agent sees a conflict, reads again and decides again. An append-only list of findings avoids the conflict altogether.' },
    { kind: 'predict', q: 'Input tokens of one agent and of six workers with a lead, first for six parts, then for two. What does this print?', code: `def run_tokens(turns, start, per_turn):
    """Input tokens of one agent run: the history is sent again on every turn."""
    return sum(start + i * per_turn for i in range(turns))

PARTS, STEPS = 6, 4
single = run_tokens(PARTS * STEPS, start=3000, per_turn=1000)
worker = run_tokens(STEPS, start=1500, per_turn=1000)
lead   = 3000 + (3000 + PARTS * 400)          # one planning turn, one merging turn
multi  = PARTS * worker + lead

print(single, multi)
print(run_tokens(2 * STEPS, 3000, 1000), 2 * worker + 3000 + (3000 + 2 * 400))`, options: ['348000 80400<br>52000 52000', "348000 80400<br>52000 30800", '96000 80400<br>32000 30800', '80400 348000<br>30800 52000'], answer: 1, run: true, expect: "348000 80400\n52000 30800", explain: 'The history of one agent is sent again on each turn, so 24 turns cost much more than six times four. That is the real advantage of a clean context. Two cautions: with a prefix cache most of the 348,000 tokens are cheap, and real multi-agent systems often do more work, not the same work.' },
    { kind: 'predict', q: 'Thirty cases, each solved by both systems (1 = solved). Is the multi-agent version better?', code: `from math import comb

single = "1101101110 1011110110 1101111011"
multi  = "1111101110 1011111110 1101110111"
pairs = [(s, m) for s, m in zip(single, multi) if s != " "]

only_single = pairs.count(("1", "0"))
only_multi  = pairs.count(("0", "1"))
n, k = only_single + only_multi, min(only_single, only_multi)
p = min(1, 2 * sum(comb(n, i) for i in range(k + 1)) / 2**n)      # exact two-sided sign test

print(sum(s == "1" for s, _ in pairs), sum(m == "1" for _, m in pairs), len(pairs))
print(only_single, only_multi, round(p, 3))`, options: ['22 24 30<br>0 2 0.5', '24 22 30<br>3 1 0.625', "22 24 30<br>1 3 0.625", '22 24 30<br>1 3 0.05'], answer: 2, run: true, expect: "22 24 30\n1 3 0.625", explain: 'Only the four cases with different results say anything about the difference. Three against one happens easily by chance (p = 0.625). You need more cases, not a slide that says “80% instead of 73%”. More in <a href="agent-testing.html">Testing &amp; evaluating agents</a>.' },
    { kind: 'concept', q: 'A task has eight steps, and each one depends on the result of the one before. Which design do you try first?', options: ['Eight specialists with handoffs', 'One agent, with checks in code after important steps', 'An orchestrator with eight parallel workers', 'Three agents that debate each step'], answer: 1, explain: 'There is nothing to run in parallel, and each border loses context. If one context becomes too full, store intermediate results outside and split at the point where the fewest facts have to cross.' },
    { kind: 'concept', q: 'Your agent needs the shipping status from a REST service of another team. What fits?', options: ['Build an agent around the service and call it with A2A', 'A tool, directly or through MCP', 'A debate between two agents', 'A shared blackboard'], answer: 1, explain: 'A lookup has a clear input and output. It needs no goals, no dialogue and no long-running task. An agent in between adds cost and errors. A2A pays off when the other side works on its own for a longer time and may ask questions.' },
    { kind: 'concept', q: 'A worker reads web pages. The lead can send e-mails. Which sentence is right?', options: ['The lead is safe, because it never reads the web itself', 'Structured output from the worker removes the risk', 'Text from the worker is still untrusted for the lead, so sending needs a check outside of the model', 'The worker’s system prompt solves the problem'], answer: 2, explain: 'Text from a page can travel inside a finding. A typed result with short fields reduces the risk but does not remove it. The right to send must be limited by code.' }
  ],
  interview: [
    { lvl: 'core', q: 'When would you not use several agents?', a: '<ul><li>One agent with better tools solves the cases.</li><li>The steps depend on each other, so nothing runs in parallel.</li><li>All parts need the same large context.</li><li>The steps are known. Then it is a workflow in code with single model calls.</li><li>Errors are expensive and hard to notice, and nobody can check the parts.</li></ul><p>Before I add an agent I try a clearer prompt, fewer and better tools, knowledge that is loaded on demand, and a check in code.</p>' },
    { lvl: 'core', q: 'Walk through the main patterns and when each one fits.', a: '<table><tr><th>Pattern</th><th>Fits</th><th>Typical failure</th></tr><tr><td>Chain</td><td>fixed steps with checks</td><td>an early error passes all steps</td></tr><tr><td>Router</td><td>clearly different kinds of cases</td><td>wrong class, no way back</td></tr><tr><td>Parallel</td><td>known, independent parts</td><td>the slowest part decides</td></tr><tr><td>Orchestrator and workers</td><td>parts known only at run time</td><td>bad briefs, cost</td></tr><tr><td>Evaluator loop</td><td>clear criteria, visible gain per round</td><td>endless polishing</td></tr><tr><td>Handoff</td><td>one conversation, changing expert</td><td>ping-pong, lost history</td></tr><tr><td>Hierarchy</td><td>very large, clearly separated areas</td><td>loss at each level</td></tr><tr><td>Debate, voting</td><td>answers that can be checked, independent views</td><td>same errors, false agreement</td></tr><tr><td>Blackboard</td><td>findings arrive in any order</td><td>nobody feels responsible for the end</td></tr></table>' },
    { lvl: 'core', q: 'What belongs in the contract between lead and worker?', a: '<p><b>Down</b>: task id, goal, inputs with ids, known facts with sources, what is out of scope, tools, budget, deadline, output schema. <b>Up</b>: task id, status (ok, partial, failed), findings with sources, open points. The code checks both sides, including that the task id matches. I version the contract like an API, because the two prompts change at different times.</p>', fu: 'Why not pass the whole conversation? It costs tokens, brings distractions and spreads injected text and private data to an agent that does not need them.' },
    { lvl: 'deep', q: 'Do the numbers speak for or against multi-agent systems?', a: '<p>It depends on the task. A preprint from December 2025 compared 180 configurations. Centralised coordination was 80.9% better on a finance task that could be split. On a step-by-step planning task every multi-agent variant was 39 to 70% worse. Independent agents without coordination multiplied errors by 17.2, a central lead by 4.4. The gain got small or negative when one agent already solved more than about 45%.</p><p>Anthropic reported 90.2% better results for its research system with a lead and subagents than for one agent, and about 15 times the tokens of a chat. That is a company’s own test of a task that splits well.</p>', fu: 'What do you do with it? I take the direction, not the numbers, and measure my own cases.' },
    { lvl: 'deep', q: 'How do errors spread, and where do you stop them?', a: '<p>A model that receives a wrong sentence treats it as a fact and builds on it. The next agent gets it in better words. So I put checks at the borders:</p><ul><li>Schema and task id are checked in code.</li><li>Sources are looked up, and numbers are calculated again.</li><li>Known facts and assumptions are separate fields.</li><li>The lead sees gaps as gaps.</li><li>Dangerous actions are checked again against the system of record, no matter how many agents agree.</li></ul><p>The MAST study of failed runs in seven frameworks names three groups: system design, misalignment between agents, and missing verification. Much of that can be fixed without a better model.</p>' },
    { lvl: 'deep', q: 'Shared state: how do you avoid conflicts?', a: '<p>Three levels, from simple to complex. <b>No shared writing</b>: workers return results, the lead writes. <b>Append only</b>: each finding is a row with author and source, unique per task, so a retry does no harm. <b>Shared object</b>: one owner, a version number, and a new decision after a conflict. An automatic merge of two texts by a model is not a solution, because nobody sees what was lost.</p><p>The same rule as in services: one owner per aggregate.</p>' },
    { lvl: 'deep', q: 'A2A, MCP or a queue?', a: '<ul><li><b>MCP</b> connects an agent with tools and data. The call is a function call with a schema. See <a href="mcp-protocol.html">MCP from the inside</a>.</li><li><b>A2A</b> connects an agent with another agent whose inside is hidden. There is an agent card for discovery, messages, and tasks with states such as working, input required, auth required, completed. Updates come by polling, streaming or webhook.</li><li><b>A queue</b> such as Kafka or a Postgres table is the best choice inside one company, when you own both sides. It gives you retries, back pressure and a simple contract.</li></ul><p>A2A is worth it across teams, companies or vendors. For my own workers in one code base I use function calls or a queue.</p>', fu: 'Does A2A guarantee exactly once? No. According to the 1.0 specification, sending a message <b>may</b> be idempotent, and agents <b>may</b> use the message id to find duplicates. Plan for repeats.' },
    { lvl: 'deep', q: 'What do you know about the state of A2A?', a: '<p>Google started it in 2025 and gave it to the Linux Foundation in June 2025. Version 1.0.0 came out on 12 March 2026 with breaking changes against 0.3: operations such as <code>SendMessage</code>, state names such as <code>TASK_STATE_WORKING</code>, one part type, and the protocol version per interface. The changelog lists 1.0.1 of 26 May 2026. The governance file names nine companies on the technical steering committee: Google, Microsoft, Cisco, AWS, Salesforce, ServiceNow, SAP, IBM and Bloomberg. MCP is in another Linux Foundation project, the Agentic AI Foundation.</p><p>The Python SDK 1.4.1 implements 1.0 and has a compatibility mode for 0.3. I check the version in the agent card, because older agents still exist.</p>' },
    { lvl: 'deep', q: 'How do identity and rights work across agents?', a: '<p>Every agent has its own identity, and every call also carries the user for whom it is made. The rights are the <b>intersection</b>: what the user may do and what this agent role may do. Tokens are short-lived and made for one receiver. A worker never gets the token of the lead. Over A2A, the task state <code>AUTH_REQUIRED</code> can ask the caller for a missing permission instead of borrowing a stronger account.</p><p>In the log I want to see: user, agent, version, task, tool, result. An agent card is a claim. For partners I check its signature and keep a list of allowed agents.</p>' },
    { lvl: 'core', q: 'Estimate cost and time of an orchestrator with workers.', a: '<p>Input tokens of one run with n turns, start context c and growth r per turn: <code>n·c + r·n(n−1)/2</code>. Six workers with 4 turns, c = 1,500 and r = 1,000 need 6 × 12,000 = 72,000. Planning and merging add 8,400. One agent with 24 turns and c = 3,000 sends 348,000, of which most can come from the prefix cache.</p><p>Time: planning + <b>slowest</b> worker + merging. With 3 seconds per turn that is 3 + 12 + 3 = 18 instead of 72 seconds, if the parts are independent and the quota allows six parallel calls. In the end the cost per <b>solved</b> case counts, not the cost per run.</p>' },
    { lvl: 'core', q: 'How do you evaluate it against a single agent?', a: '<ol><li>Same cases, same tools, same model, same total budget.</li><li>Several runs per case, because results vary.</li><li>Compare pairs: which cases did only one of them solve?</li><li>Look at cost, time and the kind of errors. A confident wrong answer is worse than “not found”.</li><li>Remove one agent at a time. If nothing changes, it stays out.</li></ol><p>I also test each worker alone with stored briefs. That is quicker and shows where the loss happens.</p>' },
    { lvl: 'deep', q: 'What happens when one of six workers fails?', a: '<p>That is a business rule, so it is decided before the run. Each part is mandatory or optional, and there is a minimum number of results. The worker returns <code>failed</code> with a reason and does not raise through the whole tree. The lead retries once if the error is temporary and the budget allows it. Then code decides: complete, partial with named gaps, or a person. In the Python tab one worker times out, one returns prose, and one names a source that does not exist. Two good results are left, and the status is <code>partial</code> with three gaps.</p>' },
    { lvl: 'core', q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026.</p><ul><li>A2A, read directly: <a href="https://github.com/a2aproject/A2A/blob/main/CHANGELOG.md" target="_blank" rel="noopener">changelog</a>, <a href="https://github.com/a2aproject/A2A/blob/main/docs/specification.md" target="_blank" rel="noopener">specification</a>, <a href="https://github.com/a2aproject/A2A/blob/main/docs/whats-new-v1.md" target="_blank" rel="noopener">what is new in 1.0</a>, <a href="https://github.com/a2aproject/A2A/blob/main/GOVERNANCE.md" target="_blank" rel="noopener">governance</a>, and the <a href="https://github.com/a2aproject/a2a-python" target="_blank" rel="noopener">Python SDK</a> (1.4.1, code run)</li><li>Linux Foundation: <a href="https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation" target="_blank" rel="noopener">Agentic AI Foundation, December 2025</a> (search extract)</li><li><a href="https://arxiv.org/abs/2512.08296" target="_blank" rel="noopener">Towards a Science of Scaling Agent Systems</a>, preprint, December 2025 (search extract of the abstract)</li><li><a href="https://arxiv.org/abs/2503.13657" target="_blank" rel="noopener">Why Do Multi-Agent LLM Systems Fail? (MAST)</a> (search extract)</li><li><a href="https://www.anthropic.com/engineering/multi-agent-research-system" target="_blank" rel="noopener">Anthropic: how we built our multi-agent research system</a>, June 2025 (search extract)</li><li><a href="https://github.com/open-telemetry/semantic-conventions/blob/main/docs/gen-ai/gen-ai-agent-spans.md" target="_blank" rel="noopener">OpenTelemetry agent spans</a>: <code>invoke_agent</code> had the status “Development”</li></ul><p>Not confirmed: whether there is an A2A release after 1.0.1 that is missing in the changelog, and the details of the three papers, because the hosts were not reachable from here. All numbers in the calculator are assumptions.</p>' }
  ],
  code: [
    { title: 'Orchestrator with contracts', lang: 'python', code: `# Python 3.11+, pydantic 2, opentelemetry-sdk. \`call_model(role, prompt)\` is injected; tests pass a script.
import asyncio
from dataclasses import dataclass
from typing import Literal
from opentelemetry import trace
from pydantic import BaseModel, Field, ValidationError

tracer = trace.get_tracer("claims.agents")


class Brief(BaseModel):                       # what goes down: everything the worker may assume
    task_id: str
    goal: str
    inputs: dict                              # facts and ids, not the whole transcript
    out_of_scope: str = ""
    tools: list[str] = []                     # the ONLY tools this worker gets
    max_tokens: int = 4_000


class Result(BaseModel):                      # what comes back: small, typed, checkable
    task_id: str
    status: Literal["ok", "partial", "failed"]
    findings: list[str] = Field(default_factory=list, max_length=10)
    sources: list[str] = []                   # ids that code can look up
    unknowns: list[str] = []


class BudgetExceeded(Exception): ...


@dataclass
class Budget:                                 # one object for the whole tree, not one per agent
    tokens: int
    def spend(self, n: int) -> None:
        if n > self.tokens:
            raise BudgetExceeded(f"need {n}, have {self.tokens}")
        self.tokens -= n


async def run_worker(call_model, brief: Brief, budget: Budget, sem, timeout_s: float) -> Result:
    with tracer.start_as_current_span("invoke_agent worker") as span:
        span.set_attribute("gen_ai.operation.name", "invoke_agent")
        span.set_attribute("gen_ai.agent.name", "worker")
        span.set_attribute("app.task_id", brief.task_id)
        try:
            async with sem:
                budget.spend(brief.max_tokens)          # reserve before the call, not after
                async with asyncio.timeout(timeout_s):
                    raw = await call_model("worker", brief.model_dump_json())
            result = Result.model_validate_json(raw)
            if result.task_id != brief.task_id:
                raise ValueError("answer belongs to another task")
        except (TimeoutError, ValidationError, ValueError, BudgetExceeded) as e:
            result = Result(task_id=brief.task_id, status="failed", unknowns=[type(e).__name__])
        span.set_attribute("app.result.status", result.status)
        return result


async def orchestrate(call_model, briefs: list[Brief], budget: Budget, *,
                      known_sources: set[str], need: int, parallel: int = 4, timeout_s: float = 30):
    """Workers only read and report. This function is the single writer of the answer."""
    with tracer.start_as_current_span("invoke_agent orchestrator"):
        sem = asyncio.Semaphore(parallel)
        results = await asyncio.gather(
            *(run_worker(call_model, b, budget, sem, timeout_s) for b in briefs))
        good, gaps = [], []
        for r in results:                               # gather keeps the order of the briefs
            invented = set(r.sources) - known_sources   # a check in code, not another opinion
            if r.status == "failed" or invented:
                gaps.append(f"{r.task_id}: {'unknown source' if invented else r.unknowns}")
            else:
                good.append(r)
        if len(good) < need:
            return {"status": "needs_human", "gaps": gaps}
        text = await call_model("writer", str([r.model_dump() for r in good]))
        return {"status": "complete" if not gaps else "partial", "answer": text, "gaps": gaps}`, note: 'Run with a scripted model, pydantic 2 and opentelemetry-sdk: complete, partial, too few results, and budget used up. All spans of one case share one trace id.' },
    { title: 'Shared board, one writer', lang: 'sql', code: `-- PostgreSQL 16. Workers add findings; exactly one owner changes the case.
CREATE TABLE case_file (
  case_id  text PRIMARY KEY,
  owner    text NOT NULL,                              -- the one agent allowed to write the verdict
  summary  jsonb NOT NULL DEFAULT '{}',
  version  int  NOT NULL DEFAULT 0);

CREATE TABLE finding (                                 -- append-only board: no update, no conflict
  finding_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  case_id    text NOT NULL REFERENCES case_file,
  task_id    text NOT NULL,
  agent      text NOT NULL,
  body       jsonb NOT NULL,
  source_ref text NOT NULL,                            -- no source, no finding
  trace_id   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (case_id, task_id, agent));                   -- a retried worker cannot post twice

-- Worker posts. A second attempt of the same task returns no row and changes nothing.
INSERT INTO case_file (case_id, owner) VALUES ('CASE-1', 'case-lead');
INSERT INTO finding (case_id, task_id, agent, body, source_ref, trace_id)
VALUES ('CASE-1', 'T-registry', 'registry-worker', '{"owner_match": 0.4}', 'DOC-1', 'abc')
ON CONFLICT DO NOTHING RETURNING finding_id;

-- Owner writes. Both conditions matter: right agent, and nothing changed since it read version 0.
UPDATE case_file
   SET summary = '{"verdict": "false_positive", "used": [1]}', version = version + 1
 WHERE case_id = 'CASE-1' AND owner = 'case-lead' AND version = 0
RETURNING version;                                     -- 0 rows: re-read the board and decide again

-- Per-agent database roles make the rule real, not a line in a prompt.
CREATE ROLE agent_worker NOLOGIN;
CREATE ROLE agent_lead   NOLOGIN;
GRANT SELECT, INSERT ON finding TO agent_worker;
GRANT SELECT ON case_file TO agent_worker;
GRANT SELECT ON finding TO agent_lead;
GRANT SELECT, UPDATE (summary, version) ON case_file TO agent_lead;`, note: 'Run on PostgreSQL 16. The repeated insert changed nothing, the update with the old version changed 0 rows, and the worker role got “permission denied”.' },
    { title: 'A remote agent over A2A', lang: 'python', code: `# a2a-sdk 1.4.1 (A2A specification 1.0), Starlette. A specialist owned by another team, behind a contract.
from a2a.helpers import get_message_text, new_task_from_user_message, new_text_message, new_text_part
from a2a.server.agent_execution import AgentExecutor, RequestContext
from a2a.server.events import EventQueue
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.routes import create_agent_card_routes, create_jsonrpc_routes
from a2a.server.tasks import InMemoryTaskStore, TaskUpdater
from a2a.types import AgentCapabilities, AgentCard, AgentInterface, AgentSkill, TaskState
from starlette.applications import Starlette

CARD = AgentCard(                                    # served at /.well-known/agent-card.json
    name="Ownership research agent",
    description="Finds the registered owners of a company. Read only.",
    version="1.0.0",
    default_input_modes=["text/plain"], default_output_modes=["text/plain"],
    capabilities=AgentCapabilities(streaming=False),
    supported_interfaces=[AgentInterface(protocol_binding="JSONRPC", url="http://test/a2a",
                                         protocol_version="1.0")],
    skills=[AgentSkill(id="owners", name="Find owners", description="Company id in, owners out",
                       tags=["registry"])],
)


class OwnershipAgent(AgentExecutor):
    async def execute(self, context: RequestContext, event_queue: EventQueue) -> None:
        task = context.current_task
        if task is None:
            task = new_task_from_user_message(context.message)
            await event_queue.enqueue_event(task)
        updater = TaskUpdater(event_queue=event_queue, task_id=task.id, context_id=task.context_id)
        company = get_message_text(context.message)
        if not company.startswith("CO-"):            # ask the caller instead of guessing
            await updater.update_status(state=TaskState.TASK_STATE_INPUT_REQUIRED,
                                        message=new_text_message("Send a company id like CO-123"))
            return
        await updater.update_status(state=TaskState.TASK_STATE_WORKING)
        # The remote agent's own loop, tools and prompt stay private behind this line.
        await updater.add_artifact(parts=[new_text_part(text=f"{company}: owner P-9, 60 percent",
                                                        media_type="text/plain")])
        await updater.update_status(state=TaskState.TASK_STATE_COMPLETED)

    async def cancel(self, context: RequestContext, event_queue: EventQueue) -> None:
        updater = TaskUpdater(event_queue=event_queue, task_id=context.task_id,
                              context_id=context.context_id)
        await updater.update_status(state=TaskState.TASK_STATE_CANCELED)


handler = DefaultRequestHandler(agent_executor=OwnershipAgent(), task_store=InMemoryTaskStore(),
                                agent_card=CARD)     # production: a database task store
app = Starlette(routes=[*create_agent_card_routes(CARD), *create_jsonrpc_routes(handler, "/a2a")])`, note: 'Run in process over HTTP with a2a-sdk 1.4.1. The first message led to <code>TASK_STATE_INPUT_REQUIRED</code>, and the answer with the same task id to <code>TASK_STATE_COMPLETED</code> with an artifact. Authentication and a database task store are left out.' }
  ]
});
