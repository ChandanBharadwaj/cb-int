IA.register({
  track: 'agents',
  slug: 'langgraph-state',
  title: 'LangGraph: state, checkpoints & resume',
  tagline: 'A LangGraph run is a series of <b>steps over saved rows</b>. In each step some nodes run, their updates are merged into the state, and a checkpoint is written. That makes a run resumable. It does not make your side effects safe: <b>a node that did not finish runs again from its first line</b>.',
  tldr: {
    problem: 'The graph demo survives a restart, so the team trusts it with payments. Then a resume sends an e-mail twice, two clicks on Approve pay twice, a renamed node makes paused claims vanish without an error, and the checkpoint tables grow to many times the size of the conversations.',
    model: 'Three layers. <b>Channels</b>: every state key has a merge rule. <b>Supersteps</b>: nodes in one step read the same old state and their updates are merged together at the end. <b>Checkpointer</b>: after each step the new state is stored under a <code>thread_id</code>. Resume means: load the last checkpoint, skip nodes whose result is stored, and start the others from the top.',
    hook: 'For each node ask: <b>what happens if this function runs twice, and what if it runs next month with last month’s state?</b>',
    facts: [
      { v: '3 modes', l: 'of durability: <code>sync</code>, <code>async</code> (default) and <code>exit</code>. With <code>exit</code> a killed process leaves no trace of the run' },
      { v: '24.1 MB', l: 'of state blobs for one chat of 100 turns with 1,000 characters per message (200 KB of text). Measured here on Postgres with the default message channel' },
      { v: '10,007', l: 'default <code>recursion_limit</code> in langgraph 1.3.6. It is no longer a useful brake on a looping agent. Set your own' }
    ]
  },
  intro: {
    what: 'You know nodes, edges, a checkpointer and <code>interrupt()</code> from <a href="../python/agent-frameworks.html">Agent frameworks</a>. This page opens the box: what is merged when, what is written to Postgres, what runs again, and what breaks when you deploy while runs are paused. Everything was tried with <b>langgraph 1.3.6</b> and <b>langgraph-checkpoint-postgres 3.3.0</b> on Python 3.13 and PostgreSQL 16 (December 2026). The example is an insurance claim: three checks in parallel, a human decision, a payment.',
    analogy: { icon: '🎲', title: 'A board game with a photo after every round', text: 'In each round all active players look at the same board and write their move on a card. When all cards are down, the referee updates the board by the rules and takes a photo. If the lights go out, you put the board back as in the last photo. Cards that were already handed in still count. A player who was still thinking starts the move again. But if that player had already phoned the bank during the move, the photo does not undo the call.' },
    steps: [
      { t: 'Give every key a merge rule', d: 'A plain key takes the last value and accepts <b>one</b> writer per step. An annotated key has a reducer, a function <code>(old, update) → new</code>. The rule is part of the design, like a database constraint.', code: `class ClaimState(TypedDict):
    claim_id: str                                  # one writer per step
    findings: Annotated[list[dict], operator.add]  # parallel writers are appended` },
      { t: 'A superstep runs', d: 'All nodes that were triggered run in parallel. Each reads the state from <b>before</b> the step. None of them sees what a neighbour writes in the same step.' },
      { t: 'Results are saved one by one', d: 'When a node finishes, its writes go to <code>checkpoint_writes</code> at once. If a neighbour then fails, the finished node is not run again on resume.' },
      { t: 'Merge and checkpoint', d: 'At the end of the step the reducers are applied in a fixed task order, not in the order of finishing. The new state and the list of next nodes become a new checkpoint.' },
      { t: 'Choose the next nodes', d: 'Fixed edges, a routing function, <code>Send</code> (one task per item, each with its own input) or <code>Command(update=…, goto=…)</code> returned by the node itself.' },
      { t: 'Pause', d: '<code>interrupt(question)</code> raises an exception inside the node. The run ends, the question is stored, no process waits.' },
      { t: 'Resume', d: '<code>Command(resume=answer)</code> with the same <code>thread_id</code>. The node starts again <b>from its first line</b>. This time <code>interrupt()</code> returns the answer.' },
      { t: 'Replay or fork', d: 'Every checkpoint can be a new starting point, unchanged (replay) or edited (fork). Later nodes really run again, with their real side effects.' }
    ],
    widget: 'langgraph-state-intro',
    terms: [
      ['channel', 'The storage slot behind a state key, including its merge rule. <code>LastValue</code> is the default; an annotation with a function gives a reducer channel.'],
      ['reducer', 'The function that merges an update into the old value. It should be free of side effects and must cope with several updates in one step.'],
      ['superstep', 'One round: run the triggered nodes in parallel, merge, checkpoint. The model comes from Google’s Pregel system for large graphs.'],
      ['thread_id', 'The key of one saved run or conversation. Everything a checkpointer stores hangs on it.'],
      ['checkpoint', 'State, versions of each channel and the next nodes after one superstep. Immutable; a change creates a new one with a parent.'],
      ['pending writes', 'Stored results of nodes that finished inside a step that is not complete yet.'],
      ['store', 'A second, separate database API for facts that outlive a thread (a customer’s language). Namespaces and keys, no steps, no resume.'],
      ['durability', 'When a checkpoint is written relative to the next step: before it (<code>sync</code>), during it (<code>async</code>), only at the end (<code>exit</code>).'],
      ['Send', 'A message “run this node with this input”. A list of them gives a fan-out whose size is known only at run time.'],
      ['Command', 'State update and jump in one return value. As an <b>input</b> only <code>Command(resume=…)</code> is meant to be used.'],
      ['@task', 'A function call inside a node whose result is stored. On resume a finished task returns its saved result instead of running again.'],
      ['checkpoint_ns', 'The namespace that keeps the checkpoints of a subgraph apart from those of its parent. Empty for the root graph.']
    ]
  },
  visual: {
    title: 'Superstep simulator: crash it, pause it, fork it',
    caption: 'A claim runs through three parallel checks, a human review and a payment. Move step by step, or let the process die in the middle of a step. Then resume. Watch the counters: checkpoints protect the <b>state</b>, while e-mails and bank calls happen again unless you design for it. This is a simplified model that follows the behaviour seen in LangGraph 1.3.6. It does not run LangGraph.'
  },
  gotchas: [
    { trap: 'Two parallel nodes write the same plain key', code: `# InvalidUpdateError: At key 'findings': Can receive only one value per step.
# Use an Annotated key to handle multiple values.`, lang: 'python', why: 'Without a reducer nobody can say which value wins, so the step fails. The writes are already stored at that point. On 1.3.6 even <code>get_state()</code> then raised the same error for that thread, so your support page breaks too.', fix: 'Annotate the key with a reducer, or let each branch write its own key and merge in the next node. After deploying the reducer, <code>invoke(None, config)</code> continued the broken thread without running the three nodes again.' },
    { trap: 'Joining branches of different length with single edges', code: `g.add_edge("credit", "report")      # credit is one step long
g.add_edge("sanctions", "report")   # registry -> sanctions is two steps long
# report runs TWICE: once with half of the data`, lang: 'python', why: 'A node runs in the step after any of its triggers. The short branch triggers <code>report</code> one step before the long one does.', fix: 'Use one edge with a list: <code>add_edge(["credit", "sanctions"], "report")</code> waits for both. Or <code>add_node("report", report, defer=True)</code>, which runs when nothing else is left to do.' },
    { trap: 'Side effects above interrupt() in the same node', why: 'On resume the node starts from its first line. An e-mail or an inserted row above the pause happens once per resume. A node with two interrupts runs its first part three times.', fix: 'Keep everything above <code>interrupt()</code> read-only. Put the effect in its own node after the decision. If you must keep it in one node, wrap the effect in <code>@task</code> or make it idempotent. Never put <code>interrupt()</code> inside a broad <code>try/except</code>: it works by raising an exception, and you would swallow the pause.' },
    { trap: 'Believing the checkpointer prevents a double resume', why: 'Two processes that resume the same thread at the same moment both load the same checkpoint and both run the node. In a test with two threads the payment line ran twice. There is no lock.', fix: 'Take a lock per thread (a Postgres advisory lock or a row in your own table), check that the interrupt id is still open, and give the payment an idempotency key. Do all three. See <a href="agent-durable-approval.html">Long-running runs &amp; human approval</a>.' },
    { trap: 'An idempotency key made with uuid4() inside the node', why: 'The key is new on each attempt, because the first attempt never returned and nothing was saved. The bank sees two different payments.', fix: 'Derive the key from state that is already durable, such as the claim id and the step name. If there is no natural key, create one in an earlier node and run with <code>durability="sync"</code>.' },
    { trap: 'Renaming a node while threads are paused at it', why: 'The checkpoint stores the node name. The LangGraph docs say such a resume fails. With 1.3.6 we saw something worse: <code>get_state().next</code> was empty and the resume returned the old state <b>without any error</b>. The claim looked finished and was never paid.', fix: 'List the nodes at which production threads are paused before each deploy (first query of the SQL tab) and fail the build if one is missing. Rename by adding the new node, routing new threads to it and keeping the old one until it is empty.' },
    { trap: 'A typo in a returned key', code: 'return {"finding": [row]}      # the state key is "findings"', lang: 'python', why: 'Keys that are not in the schema are dropped silently. The node ran, the state did not change, and the next node decides on missing data.', fix: 'Type the return value and run a type checker, and test each node’s output keys against the schema.' },
    { trap: 'Adding a subgraph as a node when both share a reducer key', why: 'The subgraph gets the parent’s list, appends to it and returns the <b>whole</b> list. The parent’s reducer appends that to what it already has. In our test <code>["x"]</code> became <code>["x", "x", "s1"]</code>.', fix: 'Call the subgraph from a wrapper node that passes a small input and returns only the new part. Or use a reducer that recognises entries by id, as <code>add_messages</code> does.' },
    { trap: 'Loading checkpoints as harmless data', why: 'State is stored as msgpack and can rebuild Python objects. By default 1.3.6 still loads unknown types with a warning. Anyone who can write to the checkpoint table can influence what your process builds.', fix: 'Keep plain dicts, strings and numbers in the state. Set <code>LANGGRAPH_STRICT_MSGPACK=true</code> and allow your own types by name. Test it: a blocked dataclass came back as a plain <code>dict</code>, not as an error. For confidential state add <code>EncryptedSerializer</code> and strict table rights.' }
  ],
  scenarios: [
    { title: 'Forty claims finish without a payment',
      symptom: 'After a Friday release, reviewers approve forty waiting claims. The API answers 200 for each. On Monday no payment exists and no error was logged.',
      diagnose: `app.get_state(cfg).next            # ()      <- nothing left to do?
app.get_state(cfg).values          # findings are there, decision is missing
# deploy diff:  add_node("review", ...)  ->  add_node("human_review", ...)`,
      lang: 'python',
      cause: 'The node was renamed. The saved checkpoints point to <code>review</code>, which no longer exists. The resume found no work and returned the old state.',
      fix: 'Restore the old name as an alias of the same function and resume the threads again. Then add two guards: a deploy check that compares paused nodes with the new graph, and a check in the resume code that the state really moved on.',
      fixCode: `out = app.invoke(Command(resume={interrupt_id: decision}), cfg, durability="sync")
if "decision" not in out:
    raise RuntimeError(f"{thread_id}: resume did nothing, graph and checkpoint do not match")` },
    { title: 'The checkpoint database eats the disk',
      symptom: 'A chat assistant with long conversations. Backups take hours, and loading a thread gets slower with each turn.',
      diagnose: `thread_id      | channel  | versions | bytes
chat:4711      | messages |      300 | 24 MB      -- 200 messages of 1,000 characters`,
      lang: 'text',
      cause: 'Each change of the <code>messages</code> key stores the complete list again. With three saves per turn the volume grows with the square of the conversation length. Nobody ever deleted a thread.',
      fix: 'Three measures, in this order. Keep big documents out of the state and store a reference. Prune: <code>saver.prune([id], strategy="keep_latest")</code> took our example thread from 24.1 MB to 0.24 MB, at the price of losing its history for replay. Delete closed threads by a retention rule. <code>DeltaChannel</code> (beta) stores changes plus a snapshot every 100 updates and needed about 0.7 MB for the same chat, but <code>keep_latest</code> refuses to prune such threads.' },
    { title: 'A replay for debugging sends real letters',
      symptom: 'A developer replays yesterday’s batch run from the checkpoint before <code>notify</code> to look at a formatting bug. Twelve customers get a second letter.',
      cause: 'Replay is not a playback. Nodes after the chosen checkpoint run again with real tools and may give different results.',
      fix: 'Copy the thread to a separate database and compile the graph with fake tools for debugging. In production, allow <code>checkpoint_id</code> in the config only for an operations role. Give every outside call a key derived from the business id, so that a repeat is recognised.' },
    { title: 'A support agent opens another customer’s thread',
      symptom: 'A tester changes one digit of the <code>thread_id</code> in the browser and reads a foreign conversation.',
      cause: 'The id came from the client and went straight into the config. A checkpointer has no idea who owns a thread. The id is an address, not a permission.',
      fix: 'Look up the thread in your own table with the tenant and user from the session. Build the id on the server with the tenant as prefix. Add row level security on the checkpoint tables as a second wall (SQL tab): in our test the foreign tenant got an empty state, and its write was refused by Postgres.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'Three nodes run in one superstep. What does this print?', code: `import operator

def plus(old, new): return old + new
REDUCERS = {"total": plus, "log": operator.add}      # no entry = last value wins

def fee(s):  return {"total": s["total"] // 10, "log": ["fee"]}
def tax(s):  return {"total": s["total"] // 5,  "log": ["tax"]}
def note(s): return {"seen": s["total"]}

def superstep(state, nodes):
    updates = [n(dict(state)) for n in nodes]        # everybody reads the SAME old state
    new = dict(state)
    for up in updates:
        for k, v in up.items():
            new[k] = REDUCERS[k](new[k], v) if k in REDUCERS else v
    return new

s = {"total": 100, "log": [], "seen": None}
s = superstep(s, [fee, tax, note])
print(s["total"], s["log"], s["seen"])
s = superstep(s, [note])
print(s["seen"])`, options: ["132 ['fee', 'tax'] 110<br>132", "130 ['fee', 'tax'] 100<br>130", "120 ['tax'] 100<br>120", "130 ['fee', 'tax'] 130<br>130"], answer: 1, run: true, expect: "130 ['fee', 'tax'] 100\n130", explain: 'All three nodes read <code>total = 100</code>. The reducer adds 10 and 20 at the end of the step. <code>note</code> sees the new total only in the next step. If a node needs the result of another one, it must be in a later superstep.' },
    { kind: 'predict', q: 'A small scheduler with one short and one long branch. How often does the report run?', code: `EDGES = {"start": ["credit", "registry"], "credit": ["report"],
         "registry": ["sanctions"], "sanctions": ["report"], "report": []}

step, active, runs = 0, ["start"], []
while active:
    print(step, active)
    runs += active
    nxt = []
    for node in active:
        for target in EDGES[node]:
            if target not in nxt:          # the same step merges triggers
                nxt.append(target)
    step, active = step + 1, nxt

print("report ran", runs.count("report"), "times")`, options: ["0 ['start']<br>1 ['credit', 'registry']<br>2 ['sanctions']<br>3 ['report']<br>report ran 1 times", "0 ['start']<br>1 ['credit', 'registry']<br>2 ['report']<br>3 ['sanctions']<br>report ran 1 times", "0 ['start']<br>1 ['credit', 'registry']<br>2 ['report', 'sanctions']<br>3 ['report']<br>report ran 2 times", "0 ['start']<br>1 ['credit', 'registry', 'sanctions']<br>2 ['report']<br>report ran 1 times"], answer: 2, run: true, expect: "0 ['start']\n1 ['credit', 'registry']\n2 ['report', 'sanctions']\n3 ['report']\nreport ran 2 times", explain: 'The short branch triggers the report in step 2, before the sanctions result exists. LangGraph behaves in the same way with two single edges. One edge from a list of nodes waits for all of them.' },
    { kind: 'predict', q: 'One node, two interrupts, e-mails in between. How many e-mails are sent?', code: `class Pause(Exception): pass

emails = []
def node(answers):
    used = iter(answers)
    def interrupt(question):
        try: return next(used)             # answers are matched by position
        except StopIteration: raise Pause(question)

    emails.append("draft ready")
    amount = interrupt("Which amount?")
    emails.append(f"amount {amount}")
    ok = interrupt("Really pay?")
    return f"{amount} {ok}"

answers = []
for reply in ["500", "yes", None]:
    try:
        print("done:", node(answers))
    except Pause as p:
        print("paused:", p)
        answers.append(reply)
print(len(emails), "emails")`, options: ['paused: Which amount?<br>paused: Really pay?<br>done: 500 yes<br>2 emails', 'paused: Which amount?<br>paused: Really pay?<br>done: 500 yes<br>3 emails', 'paused: Which amount?<br>done: 500 yes<br>3 emails', "paused: Which amount?<br>paused: Really pay?<br>done: 500 yes<br>5 emails"], answer: 3, run: true, expect: "paused: Which amount?\npaused: Really pay?\ndone: 500 yes\n5 emails", explain: 'The node runs three times: 1 + 2 + 2 e-mails. Answers are matched <b>by position</b>. That is also why you must not add, remove or skip an <code>interrupt()</code> in a node while threads are paused there.' },
    { kind: 'predict', q: 'Each save stores the complete message list. What is stored after 10 and after 100 turns (in KB)?', code: `KB_PER_MESSAGE = 1

def stored(turns, messages_per_turn=2, full_copy=True):
    total = length = 0
    for _ in range(turns):
        for _ in range(messages_per_turn):
            length += 1                    # one more message in the state key
            total += length if full_copy else 1
    return total * KB_PER_MESSAGE

for turns in (10, 100):
    print(turns, stored(turns), stored(turns, full_copy=False))
print(stored(100) // stored(10))`, options: ["10 210 20<br>100 20100 200<br>95", '10 210 20<br>100 2100 200<br>10', '10 20 20<br>100 200 200<br>10', '10 100 20<br>100 10000 200<br>100'], answer: 0, run: true, expect: "10 210 20\n100 20100 200\n95", explain: 'Ten times the turns, about 95 times the data. The sum 1 + 2 + … + 200 is 20,100. The real tables grow in the same way, because each new version of a channel is stored as a whole.' },
    { kind: 'predict', q: 'The process dies after the bank call but before the checkpoint. What was paid in total?', code: `import hashlib, itertools

random_ids = itertools.count(1)            # stands in for uuid4()

class Bank:
    def __init__(self): self.keys = set(); self.paid = 0
    def pay(self, cents, key):
        if key not in self.keys:
            self.keys.add(key); self.paid += cents

def pay_random(bank, state):
    bank.pay(state["cents"], f"uuid-{next(random_ids)}")

def pay_derived(bank, state):
    bank.pay(state["cents"], hashlib.sha256(f"pay:{state['claim']}".encode()).hexdigest())

state = {"claim": "C-77", "cents": 1200}
for node in (pay_random, pay_derived):
    bank = Bank()
    node(bank, state)                      # attempt 1: the bank pays, then the process dies
    node(bank, state)                      # resume: the node starts again from its first line
    print(node.__name__, bank.paid)`, options: ['pay_random 1200<br>pay_derived 1200', "pay_random 2400<br>pay_derived 1200", 'pay_random 2400<br>pay_derived 2400', 'pay_random 1200<br>pay_derived 2400'], answer: 1, run: true, expect: "pay_random 2400\npay_derived 1200", explain: 'A key created inside the node is lost with the node. A key derived from the claim id is the same on every attempt, so the bank can recognise the repeat.' },
    { kind: 'concept', q: 'A long run uses <code>durability="exit"</code>. The pod is killed in the last node. What does <code>invoke(None, config)</code> do on a new thread?', options: ['It continues at the last node', 'It raises <code>EmptyInputError</code>: nothing was ever saved', 'It starts from the beginning with the old input', 'It returns the last state'], answer: 1, explain: 'We killed the process with SIGKILL. With <code>sync</code> and <code>async</code> the run continued at the last node, and the stored <code>@task</code> result was used. With <code>exit</code> the thread did not exist, although all three effects had happened. Use <code>exit</code> only for short runs that you can repeat.' },
    { kind: 'concept', q: 'A node returns <code>Command(goto="reject")</code>. The graph also has <code>add_edge("review", "pay")</code>. What runs next?', options: ['Only <code>reject</code>, because goto overrides the edge', 'Only <code>pay</code>, because edges come first', 'Both <code>reject</code> and <code>pay</code>', 'Compilation fails'], answer: 2, explain: '<code>goto</code> adds a target. It does not switch off a fixed edge. A rejected claim would be paid. Use either <code>Command</code> or edges to leave a node, never both, and test the reject path.' },
    { kind: 'concept', q: 'While a thread waits at an interrupt, the user sends a normal message and your code calls <code>invoke({"messages": […]}, config)</code>. What happens?', options: ['The message is queued until the interrupt is answered', 'The call fails', 'The message is taken as the answer', 'The graph starts again from its entry point with the merged state, and the old question is no longer the current one'], answer: 3, explain: 'Input that is not <code>Command(resume=…)</code> is new work. Check <code>get_state(config).tasks</code> for open interrupts first and decide: treat it as an answer, tell the user a decision is open, or cancel on purpose.' }
  ],
  interview: [
    { lvl: 'core', q: 'What exactly happens in one superstep?', a: '<ol><li>All triggered nodes start with the same snapshot of the state.</li><li>They run in parallel. The writes of each finished node are stored at once.</li><li>When all are done, the updates of each key go through its reducer in a fixed order.</li><li>The new state, the channel versions and the next nodes are stored as a checkpoint.</li></ol><p>It is a bulk synchronous model: parallel inside a step, a barrier between steps. The slowest node sets the length of the step.</p>', fu: 'Is the merge order random? No. Results are applied by task order. A slow first branch still comes first in the list.' },
    { lvl: 'core', q: 'Checkpointer or store: what goes where?', a: '<p>The checkpointer holds the progress of <b>one thread</b>: written after each step, needed for resume, interrupts and replay. The store holds facts <b>across threads</b>, such as a customer’s preferred language, under a namespace you choose. Business truth (was the claim paid?) belongs in neither. It lives in your own tables, and the graph reads it when it needs it.</p>' },
    { lvl: 'core', q: 'Explain interrupt and resume to somebody who thinks it is a thread that sleeps.', a: '<p>Nothing sleeps. <code>interrupt()</code> raises an exception, the run ends and the question is stored with the checkpoint. A resume is a new call, often in another pod, that loads the checkpoint and calls the node function again from the top. The answers are kept in a list per task, and each <code>interrupt()</code> takes the next one by position. So code above the interrupt runs again, and the order of interrupts must not change.</p>', fu: 'How do you validate the answer? Pass <code>response_schema=</code> a Pydantic model. A bad answer raises a validation error, is not saved, and the question stays open. A plain JSON Schema dict is only shown to the client, not enforced.' },
    { lvl: 'core', q: 'What is stored in Postgres?', a: '<ul><li><code>checkpoints</code>: one row per step and namespace, with parent id, metadata, simple values and the version of each channel.</li><li><code>checkpoint_blobs</code>: lists, dicts and objects by channel and version, shared by the checkpoints that use them.</li><li><code>checkpoint_writes</code>: the results of single tasks, including interrupts, errors and resume values.</li><li><code>checkpoint_migrations</code>: the version of the schema.</li></ul><p>The keys start with <code>thread_id</code> and <code>checkpoint_ns</code>. There is no tenant, no status and no foreign key. You need your own thread table for those.</p>' },
    { lvl: 'deep', q: 'How do the durability modes differ, and which one do you take for payments?', a: '<ul><li><code>sync</code>: the checkpoint is written before the next step starts.</li><li><code>async</code>: it is written while the next step runs. A crash at the wrong moment can lose the newest one, so one more step is repeated.</li><li><code>exit</code>: only when the run ends, fails or pauses. Fast, but a killed process loses everything.</li></ul><p>For payments <code>sync</code>, above all when a key is created in one node and used in the next. But no mode closes the gap between “the bank accepted” and “we saved it”. Only an idempotency key does.</p>' },
    { lvl: 'deep', q: 'Is a node executed exactly once?', a: '<p>No, at least once. It runs again after a crash, after a retry, on resume and on replay. State updates of a failed attempt are thrown away, so the <b>state</b> looks as if it ran once. The outside world does not. Inside a node, <code>@task</code> narrows the window: a finished task is not repeated on resume. A crash between the effect and the save of the task still repeats it.</p>' },
    { lvl: 'deep', q: 'How do you change the state schema while runs are paused for days?', a: '<p>LangGraph applies the newest code to every thread, so treat it like a public API or a database migration.</p><ul><li>Add fields as optional and read them with a default. A paused thread will not have them.</li><li>Remove in two releases: stop writing, wait until old threads are done, then drop.</li><li>Do not rename or remove nodes that have paused threads. Changing edges is safe, because edges are not in the checkpoint.</li><li>For a change of <b>meaning</b>, write a <code>flow_version</code> at the start of the thread and branch on it.</li></ul><p>Test it by resuming threads that were saved by the old version.</p>', fu: 'Difference to Temporal? A workflow engine can pin a run to the old worker version. LangGraph on its own cannot.' },
    { lvl: 'deep', q: 'Retries, timeouts and error handlers: who does what?', a: '<p>All three are per node. A <code>RetryPolicy</code> repeats the whole node with backoff (three attempts by default) and skips errors like <code>ValueError</code> that will not go away. <code>timeout=</code> (since 1.2) cancels an attempt. It works only for async nodes; a sync node with a timeout is refused when you build the graph. After the last attempt an <code>error_handler</code> can write a fallback into the state and route on. For a clean stop during a deploy, <code>RunControl.request_drain()</code> ends the run after the current step with a checkpoint.</p>', fu: 'Why no timeout for sync nodes? Python cannot safely stop a running thread. Use the timeout of the HTTP client.' },
    { lvl: 'deep', q: 'What do you have to know about subgraphs?', a: '<p>If the subgraph is a node, it shares keys with the parent and the reducers of both apply. If a node calls it as a function, you control input and output, but the parent node starts again from its first line on resume, while finished steps of the subgraph are not repeated. By default a subgraph starts empty on each call. With <code>checkpointer=True</code> it remembers across calls of the same thread, and then you must not call it several times in parallel.</p>' },
    { lvl: 'core', q: 'How do you test a graph?', a: '<ul><li>Nodes as plain functions, with injected tools and a scripted model.</li><li>The graph with an in-memory saver: pause, resume, wrong answer, rejected path.</li><li>Failure: one branch raises once, continue with <code>invoke(None, …)</code>, count the calls.</li><li>Replay: run from an old checkpoint and check that keys repeat and money does not.</li><li>Upgrade: load checkpoints written by the last release.</li><li>One integration test with real Postgres and a killed process.</li></ul><p>The quality of the model’s answers is a different job: see <a href="agent-testing.html">Testing &amp; evaluating agents</a>.</p>' },
    { lvl: 'deep', q: 'What does streaming give you beyond tokens?', a: '<p><code>stream_mode</code> selects what you get: <code>values</code> (whole state after each step), <code>updates</code> (what each node returned), <code>messages</code> (model tokens), <code>custom</code> (your own progress events), <code>checkpoints</code>, <code>tasks</code> and <code>debug</code>. For a user interface I send <code>updates</code> and <code>custom</code> events with ids and never the raw state, which may hold internal data. The newer “v3 event streaming” API is already deprecated in 1.3, so I stay with <code>stream()</code>.</p>' },
    { lvl: 'deep', q: 'When would you not use LangGraph?', a: '<ul><li><b>A plain loop</b> is enough when a run takes seconds, has one agent and can simply be repeated.</li><li><b>A workflow engine</b> or job table is better when the process is mostly business steps with timers over days, many workers, retries across systems and pinned versions, and the model is only one step in it.</li><li><b>LangGraph</b> fits when the control flow of the agent itself needs branches, parallel work, pauses and inspection of the state.</li></ul><p>They can be combined: the engine owns the process, and one activity runs a short graph.</p>' },
    { lvl: 'core', q: 'Where do the facts on this page come from?', a: '<p>Checked on 27 December 2026. Behaviour marked as “we saw” or “in our test” was run on langgraph 1.3.6, langgraph-checkpoint 4.4.2, langgraph-checkpoint-postgres 3.3.0, Python 3.13 and PostgreSQL 16.</p><ul><li><a href="https://pypi.org/project/langgraph/" target="_blank" rel="noopener">langgraph on PyPI</a> (1.3.6, 22 December 2026) and the installed source code</li><li>LangGraph docs, read as source files on GitHub: <a href="https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/checkpointers.mdx" target="_blank" rel="noopener">checkpointers</a>, <a href="https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/interrupts.mdx" target="_blank" rel="noopener">interrupts</a>, <a href="https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/fault-tolerance.mdx" target="_blank" rel="noopener">fault tolerance</a>, <a href="https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/backward-compatibility.mdx" target="_blank" rel="noopener">backward compatibility</a>, <a href="https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/use-time-travel.mdx" target="_blank" rel="noopener">time travel</a> and the <a href="https://github.com/langchain-ai/docs/blob/main/src/oss/python/releases/changelog.mdx" target="_blank" rel="noopener">changelog</a></li></ul><p>Not confirmed: whether the silent resume after a renamed node is intended. The docs describe a failure. The sizes come from one small experiment and will differ with your data. <code>DeltaChannel</code> is beta and may change.</p>' }
  ],
  code: [
    { title: 'Claim graph', lang: 'python', code: `# langgraph 1.3.6, langgraph-checkpoint-postgres 3.3.0, Python 3.11+
import operator
from contextlib import contextmanager
from typing import Annotated, Literal, NotRequired, TypedDict

import psycopg
from pydantic import BaseModel
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command, RetryPolicy, Send, interrupt


class ClaimState(TypedDict):
    claim_id: str
    amount_cents: int
    findings: Annotated[list[dict], operator.add]   # reducer: parallel checks append
    decision: NotRequired[dict]                     # no reducer: one writer per step
    payment_ref: NotRequired[str]


class CheckInput(TypedDict):                        # what one Send carries
    claim_id: str
    check: str


class Decision(BaseModel):                          # validated before it is saved
    verdict: Literal["approve", "reject"]
    reviewer: str
    reason: str = ""


def build(run_check, payments):
    """run_check and payments are injected, so tests can pass fakes."""

    def fan_out(state: ClaimState) -> list[Send]:
        return [Send("check", {"claim_id": state["claim_id"], "check": c})
                for c in ("policy_active", "duplicate", "amount_vs_estimate")]

    def check(task: CheckInput) -> dict:
        return {"findings": [run_check(task["claim_id"], task["check"])]}

    def review(state: ClaimState) -> Command[Literal["pay", "__end__"]]:
        # Everything above interrupt() runs again on resume: keep it read-only.
        d = interrupt({"claim_id": state["claim_id"], "amount_cents": state["amount_cents"],
                       "findings": state["findings"]}, response_schema=Decision)
        return Command(update={"decision": d.model_dump()},
                       goto="pay" if d.verdict == "approve" else END)

    def pay(state: ClaimState) -> dict:
        # Own node + key derived from state that is already durable.
        ref = payments.pay(state["claim_id"], state["amount_cents"],
                           idempotency_key=f"claim-pay:{state['claim_id']}")
        return {"payment_ref": ref}

    g = StateGraph(ClaimState)
    g.add_node("check", check,
               retry_policy=RetryPolicy(max_attempts=3, initial_interval=0.2,
                                        retry_on=(ConnectionError, TimeoutError)))
    g.add_node("review", review)
    g.add_node("pay", pay)
    g.add_conditional_edges(START, fan_out, ["check"])
    g.add_edge("check", "review")                   # one step later, runs once
    g.add_edge("pay", END)
    return g


@contextmanager
def thread_lock(conninfo: str, thread_id: str):
    """One runner per thread. The checkpointer does not give you this."""
    with psycopg.connect(conninfo, autocommit=True) as c:
        got = c.execute("select pg_try_advisory_lock(hashtextextended(%s, 0))",
                        (thread_id,)).fetchone()[0]
        if not got:
            raise RuntimeError(f"{thread_id} is already being resumed")
        yield                                       # lock ends with the connection


def resume(app, conninfo, thread_id, interrupt_id, decision: dict):
    cfg = {"configurable": {"thread_id": thread_id}}
    with thread_lock(conninfo, thread_id):
        pending = {i.id for t in app.get_state(cfg).tasks for i in t.interrupts}
        if interrupt_id not in pending:             # second click, or an old page
            raise LookupError("this question is no longer open")
        return app.invoke(Command(resume={interrupt_id: decision}), cfg, durability="sync")


# with PostgresSaver.from_conn_string(DB_URL) as saver:
#     saver.setup()                                 # creates the four tables; run it in a migration job
#     app = build(run_check, payments).compile(checkpointer=saver)
#     out = app.invoke({"claim_id": "C-77", "amount_cents": 120_000, "findings": []},
#                      {"configurable": {"thread_id": "acme:claim:C-77"}}, durability="sync")
#     question = out["__interrupt__"][0]            # .id and .value go to your approval table`, note: 'Run against PostgreSQL 16. Three parallel resumes of one question led to one payment: two calls were refused by the lock, and a later click by the interrupt id.' },
    { title: 'Tests', lang: 'python', code: `import pytest
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command
from claim_graph import build

CFG = {"configurable": {"thread_id": "t"}}
START_INPUT = {"claim_id": "C-77", "amount_cents": 120_000, "findings": []}


class FakePayments:
    def __init__(self): self.calls, self.by_key = 0, {}
    def pay(self, claim_id, cents, idempotency_key):
        self.calls += 1
        return self.by_key.setdefault(idempotency_key, f"P{len(self.by_key) + 1}")


def ok(claim_id, check): return {"check": check, "ok": True}


def test_pauses_with_all_findings_then_pays_once():
    pay = FakePayments()
    app = build(ok, pay).compile(checkpointer=InMemorySaver())
    out = app.invoke(START_INPUT, CFG)
    q = out["__interrupt__"][0]
    assert [f["check"] for f in q.value["findings"]] == ["policy_active", "duplicate", "amount_vs_estimate"]
    assert pay.calls == 0                                   # nothing paid while paused
    done = app.invoke(Command(resume={"verdict": "approve", "reviewer": "ana"}), CFG)
    assert (done["payment_ref"], pay.calls) == ("P1", 1)
    app.invoke(Command(resume={"verdict": "approve", "reviewer": "ana"}), CFG)
    assert pay.calls == 1                                   # finished thread: no work left


def test_bad_answer_is_rejected_and_the_question_stays_open():
    app = build(ok, FakePayments()).compile(checkpointer=InMemorySaver())
    app.invoke(START_INPUT, CFG)
    with pytest.raises(ValueError):                         # pydantic.ValidationError
        app.invoke(Command(resume={"verdict": "maybe", "reviewer": "ana"}), CFG)
    assert app.get_state(CFG).next == ("review",)


def test_failed_branch_does_not_rerun_the_good_ones():
    seen, broken = [], {"duplicate"}
    def flaky(claim_id, check):
        seen.append(check)
        if check in broken: raise ValueError("bad row")     # ValueError: not retried
        return {"check": check, "ok": True}
    app = build(flaky, FakePayments()).compile(checkpointer=InMemorySaver())
    with pytest.raises(ValueError):
        app.invoke(START_INPUT, CFG)
    broken.clear()
    app.invoke(None, CFG)                                   # None = continue, not new input
    assert sorted(seen) == ["amount_vs_estimate", "duplicate", "duplicate", "policy_active"]


def test_replay_calls_the_payment_api_again_with_the_same_key():
    pay = FakePayments()
    app = build(ok, pay).compile(checkpointer=InMemorySaver())
    app.invoke(START_INPUT, CFG)
    app.invoke(Command(resume={"verdict": "approve", "reviewer": "ana"}), CFG)
    before_pay = next(s for s in app.get_state_history(CFG) if s.next == ("pay",))
    app.invoke(None, before_pay.config)
    assert pay.calls == 2 and len(pay.by_key) == 1          # two calls, one payment


def test_every_paused_node_still_exists():
    """Run against node names read from production before you deploy."""
    paused_in_prod = {"review"}
    nodes = set(build(ok, FakePayments()).compile().get_graph().nodes)
    assert paused_in_prod <= nodes`, note: 'All five tests pass with langgraph 1.3.6. No model is needed, because the checks are injected.' },
    { title: 'Operations in Postgres', lang: 'sql', code: `-- PostgreSQL 16, tables of langgraph-checkpoint-postgres 3.3.0. Internal schema: re-check after every upgrade.

-- 1. Which threads are paused, and at which node? Run it before you rename or remove a node.
WITH latest AS (
  SELECT DISTINCT ON (thread_id) thread_id, checkpoint_id, checkpoint ->> 'ts' AS saved_at
  FROM checkpoints
  WHERE checkpoint_ns = ''
  ORDER BY thread_id, checkpoint_id DESC            -- ids sort by time
)
SELECT l.thread_id, l.saved_at, w.task_path         -- e.g. ~__pregel_pull, review
FROM latest l
JOIN checkpoint_writes w USING (thread_id, checkpoint_id)
WHERE w.checkpoint_ns = '' AND w.channel = '__interrupt__'
ORDER BY l.saved_at;

-- 2. Which threads eat the disk, and in which state key?
SELECT thread_id, channel, count(*) AS versions,
       pg_size_pretty(sum(octet_length(blob))) AS bytes
FROM checkpoint_blobs
GROUP BY thread_id, channel
ORDER BY sum(octet_length(blob)) DESC NULLS LAST
LIMIT 20;

-- 3. Tenant wall: thread_id is 'tenant:kind:id', and the app role does not own the tables.
--    Per request, on the same connection: SELECT set_config('app.tenant', $1, false);
ALTER TABLE checkpoints       ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkpoint_blobs  ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkpoint_writes ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON checkpoints
  USING (split_part(thread_id, ':', 1) = current_setting('app.tenant', true));
CREATE POLICY tenant ON checkpoint_blobs
  USING (split_part(thread_id, ':', 1) = current_setting('app.tenant', true));
CREATE POLICY tenant ON checkpoint_writes
  USING (split_part(thread_id, ':', 1) = current_setting('app.tenant', true));

-- 4. Retention needs a business table: the checkpoint tables do not know "closed" or "tenant".
CREATE TABLE agent_thread (
  thread_id    text PRIMARY KEY,
  tenant       text NOT NULL,
  flow_version int  NOT NULL,                       -- which graph contract started it
  status       text NOT NULL CHECK (status IN ('running','paused','done','failed')),
  closed_at    timestamptz,
  purge_after  timestamptz                          -- set by your retention rule, not by the agent
);
SELECT thread_id FROM agent_thread                  -- then saver.prune(ids, strategy='delete')
WHERE status IN ('done','failed') AND purge_after < now()
LIMIT 500;`, note: 'Run on the tables of checkpoint-postgres 3.3.0. The tables are an internal detail of the library, so keep these queries in one place and test them after each upgrade.' }
  ]
});
