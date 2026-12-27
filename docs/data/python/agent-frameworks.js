IA.register({
  track: 'python',
  slug: 'agent-frameworks',
  title: 'Agent frameworks',
  tagline: 'Every agent framework wraps the same loop: call the model, run tools, repeat. They differ in what they add on top. <b>LangGraph</b> makes control flow an explicit <b>state graph</b> with saved checkpoints and pauses for human approval. The <b>Claude Agent SDK</b> gives you Claude Code’s <b>harness</b>: the code around the model that runs the loop, tools, context management, subagents and permissions. <b>Pydantic AI</b> and the <b>OpenAI Agents SDK</b> focus on typed tools, typed outputs and handoffs between agents. Pick a framework for what it adds, not to avoid writing 40 lines.',
  tldr: {
    problem: 'Some teams adopt a framework on day one, then fight its abstractions. Prompts hide behind classes, stack traces run ten layers deep, versions churn, and nobody knows what is actually sent to the model. Other teams hand-roll everything. They then re-invent checkpointing, retries and approval flows, and get them wrong.',
    model: 'Ask what you need beyond the loop.<ul><li><b>Durable state</b> (resume after a crash, pause for days until a human answers): a graph runtime with a checkpointer.</li><li><b>A ready-made coding or ops harness</b> (file tools, shell, context compaction, subagents): the Claude Agent SDK.</li><li><b>Typed inputs, outputs and simple tools</b>: Pydantic AI or a thin wrapper.</li><li><b>None of that</b>: a plain loop you fully own.</li></ul>',
    hook: '“Do we need LangChain or LangGraph?” Only if you need what it gives: explicit branching, persistence and interrupts (pauses for human input). Otherwise the plain loop is easier to debug and test. It is also easier to upgrade when the model API changes.',
    facts: [
      { v: '~40 lines', l: 'a complete tool-use loop with guards and parallel tool calls. Any framework must beat this baseline' },
      { v: '3 parts', l: 'of a LangGraph app: a typed <b>state</b>, <b>nodes</b> (functions that return state updates) and <b>edges</b> (some of them conditional)' },
      { v: '1 checkpoint', l: 'per graph step (super-step) when you compile with a checkpointer, keyed by <code>thread_id</code>. Resume, time travel and <code>interrupt()</code> are built on it' }
    ]
  },
  intro: {
    what: 'An <b>agent framework</b> is a library that runs the agent loop for you. It adds features around the loop: state management, persistence, retries, multi-agent coordination and tracing. A framework saves time when you need those features. When you don’t, it costs you control and makes the system harder to see into. Learn the plain loop first so you can tell the two cases apart. For more depth, see <a href="../agents/langgraph-state.html">LangGraph state</a>, <a href="../agents/multi-agent-patterns.html">Multi-agent patterns</a> and <a href="../agents/mcp-protocol.html">MCP from the inside</a>.',
    analogy: { icon: '🚗', title: 'Driving vs. a train timetable', text: 'A plain loop is driving your own car. You have total flexibility, and you handle every turn. A state graph is a railway. Tracks (edges) are fixed in advance, and things happen at stations (nodes). A timetable records where every train is, so a stopped train can resume exactly where it was. An agent SDK is a taxi company. Drivers, routes and insurance are included, but you go where their cars go.' },
    widget: 'agent-frameworks-intro',
    steps: [
      { t: 'Plain loop', d: 'You own the <code>while</code> loop, the message list and every decision. This is the easiest option to read and test.', code: `for turn in range(MAX_TURNS):
    resp = client.messages.create(model="claude-sonnet-5-5", tools=tools, messages=messages, max_tokens=1024)  # model IDs change over time
    ...` },
      { t: 'LangGraph', d: 'Declare nodes and edges over a typed state. Compile the graph with a checkpointer to get persistence and pauses.', code: `g = StateGraph(State)
g.add_node("agent", call_model); g.add_node("tools", ToolNode(tools))
g.add_edge(START, "agent")
g.add_conditional_edges("agent", tools_condition)   # → "tools" or END
g.add_edge("tools", "agent")
app = g.compile(checkpointer=saver)` },
      { t: 'Claude Agent SDK', d: 'The harness behind Claude Code, as a library. It has built-in file, shell and web tools. You add custom tools through the Model Context Protocol (MCP). It also has subagents, hooks (your callbacks that run before or after each tool call) and permission modes (rules for which tool calls need your approval).', code: `from claude_agent_sdk import query, ClaudeAgentOptions
async for msg in query(prompt="Fix the failing test",
                       options=ClaudeAgentOptions(allowed_tools=["Read", "Edit", "Bash"])):
    print(msg)` },
      { t: 'Multi-agent', d: 'An orchestrator splits the work and delegates parts to workers (subagents), each with its own context. Then it merges their results.' }
    ],
    terms: [
      ['state graph', 'Control flow written as nodes and edges over a shared typed state (LangGraph’s <code>StateGraph</code>).'],
      ['checkpointer', 'Saves graph state after each step (in memory, SQLite or Postgres). Runs can then resume, branch or be inspected.'],
      ['interrupt', 'Pauses a graph run for human input. You resume later with <code>Command(resume=...)</code> on the same <code>thread_id</code>.'],
      ['subagent', 'A separate agent run with its own context window. An orchestrator calls it like a tool.'],
      ['handoff', 'Passing control of the conversation from one agent to another (an OpenAI Agents SDK term).'],
      ['harness', 'Everything around the model: the loop, tools, context management, permissions and logging.'],
      ['hook', 'Your callback that the harness runs at a fixed point, e.g. before a tool call. It can log, change or block the tool call.'],
      ['permission mode', 'A harness setting that decides which tool calls run without asking, which need approval, and which are blocked.']
    ]
  },
  visual: {
    title: 'The same task: plain loop vs. state graph',
    caption: 'Task: “refund order A17”. Switch between the <b>plain loop</b> and the <b>graph</b>, then press <b>Play</b>. In the graph, the refund needs approval. The run <b>interrupts</b> and the checkpoint is saved. The process can even restart. When a human approves, the run resumes from the checkpoint.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'A tiny state graph', code: `from typing import TypedDict, Callable

class State(TypedDict, total=False):
    question: str
    turns: int
    tool_calls: list
    answer: str

# a fake model: first asks for a tool, then answers
def agent(s: State) -> dict:
    if not s.get("tool_calls"):
        return {"turns": s.get("turns", 0) + 1, "tool_calls": [("get_order", "A17")]}
    return {"turns": s["turns"] + 1, "answer": "A17 shipped"}

def tools(s: State) -> dict:
    name, arg = s["tool_calls"][-1]
    print(f"  tools node ran {name}({arg})")
    return {"tool_calls": s["tool_calls"] + [("done", arg)]}

def route(s: State) -> str:
    return "END" if "answer" in s else "tools"

NODES: dict[str, Callable] = {"agent": agent, "tools": tools}
EDGES = {"tools": lambda s: "agent", "agent": route}

def run(state: State, start="agent"):
    node = start
    while node != "END":
        update = NODES[node](state)
        state = {**state, **update}           # nodes return partial updates
        print(f"{node:6} -> {update}")
        node = EDGES[node](state)
    return state

final = run({"question": "where is A17?"})
print("answer:", final["answer"], "| turns:", final["turns"])`, note: 'About a dozen lines that mimic what <code>StateGraph</code> gives you: typed state, nodes that return updates, and a conditional edge.' },
      { label: 'Checkpoint, interrupt, resume', code: `import json

CHECKPOINTS = {}          # thread_id -> list of (next_node, state); a real app uses Postgres

class Interrupt(Exception):
    pass

def plan(s):      return {"refund": {"order": "A17", "amount": 42.5}}
def approve(s):
    if "approved" not in s:
        raise Interrupt("refund 42.50 for A17 needs approval")
    return {}
def execute(s):   return {"result": "refunded" if s["approved"] else "declined"}

GRAPH = [("plan", plan), ("approve", approve), ("execute", execute)]

def run(thread_id, state=None, resume=None):
    hist = CHECKPOINTS.setdefault(thread_id, [])
    if hist:                                   # resume from the last checkpoint
        i, state = hist[-1]
        state = {**state, **(resume or {})}
    else:
        i = 0
    while i < len(GRAPH):
        name, fn = GRAPH[i]
        try:
            state = {**state, **fn(state)}
        except Interrupt as e:
            hist.append((i, state))
            print(f"[{thread_id}] paused at {name}: {e}")
            return None
        i += 1
        hist.append((i, state))
        print(f"[{thread_id}] checkpoint after {name}: {json.dumps(state)}")
    return state

run("t-1", {"user": "ana"})
print("... process restarts, hours later a human clicks Approve ...")
print("final:", run("t-1", resume={"approved": True}))` },
      { label: 'Orchestrator and workers', code: `import asyncio

async def worker(name: str, subtask: str) -> str:
    # each worker is its own agent run with its own (small) context
    await asyncio.sleep(0.05)
    return f"{name}: summary of '{subtask}' (3 sources)"

async def orchestrator(task: str) -> str:
    subtasks = [f"{task} - pricing", f"{task} - security", f"{task} - adoption"]   # model-made plan
    print("plan:", subtasks)
    async with asyncio.TaskGroup() as tg:
        jobs = [tg.create_task(worker(f"w{i}", s)) for i, s in enumerate(subtasks)]
    findings = [j.result() for j in jobs]
    for f in findings:
        print(" ", f)
    return f"report merged from {len(findings)} workers"   # model writes the synthesis

print(await orchestrator("compare vector DBs"))`, note: 'The orchestrator sees only each worker’s short result, not its whole transcript. That is the reason to use subagents.' }
    ]
  },
  gotchas: [
    { trap: 'Adopting a framework before you have a working loop', why: 'You learn the framework’s abstractions instead of the model’s behavior. When output is wrong, you can’t tell the cause. It could be your prompt, the tool, or a default that the framework injected.', fix: 'Build the plain loop first; it takes an afternoon. Add a framework when you hit a specific need it solves: persistence, interrupts, complex branching, or a coding harness.' },
    { trap: 'Not knowing what the framework actually sends', code: `agent = create_agent(llm, tools)   # what system prompt? which tool format? retries?`, why: 'Frameworks add system text, rewrite tool schemas, retry on errors and truncate history. Costs and behavior can change while your code stays the same, especially after upgrades.', fix: '<ul><li>Turn on tracing (LangSmith, OpenTelemetry, Logfire), or log raw requests in development.</li><li>Pin versions.</li><li>Read the changelog before upgrading.</li></ul>' },
    { trap: 'Checkpointing without a stable <code>thread_id</code>', code: `app.invoke(inputs, config={"configurable": {"thread_id": str(uuid4())}})   # new id every call`, why: 'The checkpointer stores state under the <code>thread_id</code>. A fresh id on each call means every call starts over. The run has no memory and cannot resume after an interrupt.', fix: 'Derive the id from your domain (conversation id, job id) and store it. Pass the same id when you resume.' },
    { trap: 'Side effects in a node that can re-run', why: 'After an interrupt or crash, the graph resumes by re-running the in-progress node from its start. Code before <code>interrupt()</code> in that node runs again. An email goes out twice, or a payment is charged twice.', fix: '<ul><li>Put side effects in their own node, after the approval node.</li><li>Make them idempotent: safe to repeat, e.g. with idempotency keys.</li><li>Keep code before <code>interrupt()</code> free of side effects.</li></ul>' },
    { trap: 'Multi-agent for problems a single agent handles', why: 'Every extra agent multiplies tokens, latency and failure points. Agents also pass each other summaries that lose detail. Multi-agent systems commonly use several times the tokens of a single agent.', fix: 'Use orchestrator and workers when subtasks are truly independent and can run in parallel (broad research, many files). Also use them when each subtask needs its own clean context. Otherwise use one agent with good tools.' },
    { trap: 'Letting the framework own your domain types', why: 'Business logic tangled with framework classes is hard to test. It is also hard to migrate when the framework changes, and these frameworks change fast.', fix: 'Keep tools as plain typed Python functions, and keep domain logic in your own modules. The framework layer should be thin glue that you could replace.' }
  ],
  scenarios: [
    { title: 'Approval flow loses state on every deploy',
      symptom: 'A refund agent waits for a manager’s approval in Slack. A deploy or pod restart during the wait loses the pending request. Users ask again and sometimes get refunded twice.',
      cause: 'The loop held state in process memory and waited with <code>await approval_event.wait()</code>. A restart dropped that state. Asking again re-ran the refund tool, which was not idempotent (not safe to repeat).',
      fix: '<ul><li>Model the flow as a graph with an approval node that calls <code>interrupt()</code>. Compile it with a Postgres checkpointer.</li><li>The Slack button handler resumes the run with <code>Command(resume=decision)</code> on the stored <code>thread_id</code>.</li><li>The refund node uses an idempotency key.</li></ul>',
      fixCode: `from langgraph.types import interrupt, Command

def approve(state):
    decision = interrupt({"refund": state["refund"]})   # pauses; state checkpointed
    return {"approved": decision == "approve"}

cfg = {"configurable": {"thread_id": f"refund-{ticket_id}"}}
with PostgresSaver.from_conn_string(DB_URL) as saver:  # a context manager; run saver.setup() once
    app = graph.compile(checkpointer=saver)
    app.invoke({"ticket": ticket_id}, cfg)             # runs until the interrupt
    # later, in the Slack handler (compile the same way there):
    app.invoke(Command(resume="approve"), cfg)         # continues from the checkpoint` },
    { title: 'A framework upgrade doubled token costs',
      symptom: 'The only change was a minor framework version bump. Cost per conversation went from 4k to 9k tokens (illustrative).',
      diagnose: `# raw request logging showed a new default
system: "<framework default instructions, 2,800 tokens>" + your system prompt
tools: every tool, plus 3 new built-in "memory" tools`,
      cause: 'The new version injected default instructions and extra tools. The team could not see the raw requests.',
      fix: '<ul><li>Pin versions.</li><li>Log or trace the raw request payload in staging.</li><li>Track tokens per run on a dashboard, so you catch a jump at deploy time.</li></ul>' },
    { title: 'Research agent is slow and context-bloated',
      symptom: 'A single agent researches 30 vendors. It runs for 20 minutes and gets worse as it goes. By vendor 20, its context is full of raw web pages and its answers get sloppy.',
      cause: 'One context window carried every page fetched for every vendor.',
      fix: 'Use orchestrator and workers. The orchestrator plans one subtask per vendor. It fans them out to workers (subagents) in parallel, with a limit on concurrency. Each worker returns a short structured summary. Only those summaries reach the orchestrator’s context.' }
  ],
  puzzles: [
    { kind: 'predict', q: 'A minimal graph runner with a conditional edge. What does this print?', code: `def agent(s):
    return {"n": s["n"] + 1}

def route(s):
    return "tools" if s["n"] < 3 else "END"

def tools(s):
    return {"log": s["log"] + ["t"]}

NODES = {"agent": agent, "tools": tools}
EDGES = {"agent": route, "tools": lambda s: "agent"}

state, node, path = {"n": 0, "log": []}, "agent", []
while node != "END":
    state = {**state, **NODES[node](state)}
    path.append(node)
    node = EDGES[node](state)

print(" > ".join(path))
print(state)`, options: ['agent > tools > agent > tools > agent<br>{\'n\': 3, \'log\': [\'t\', \'t\']}', 'agent > tools > agent > tools > agent > tools<br>{\'n\': 3, \'log\': [\'t\', \'t\', \'t\']}', 'agent > agent > agent<br>{\'n\': 3, \'log\': []}', 'agent > tools<br>{\'n\': 1, \'log\': [\'t\']}'], answer: 0, run: true, expect: "agent > tools > agent > tools > agent\n{'n': 3, 'log': ['t', 't']}", explain: 'After each <code>agent</code> step, the router checks <code>n</code>. At 1 and 2 it goes to tools; at 3 it goes to END. Nodes return partial updates, which are merged into the state.' },
    { kind: 'predict', q: 'A run is interrupted, then resumed from its checkpoint. What does this print?', code: `ran = []

def step_a(s):
    ran.append("a"); return {"a": 1}
def step_b(s):
    ran.append("b")
    if not s.get("ok"):
        raise InterruptedError
    return {"b": 2}
def step_c(s):
    ran.append("c"); return {"c": 3}

STEPS = [step_a, step_b, step_c]
saved = {}

def run(state, start=0):
    for i in range(start, len(STEPS)):
        try:
            state = {**state, **STEPS[i](state)}
        except InterruptedError:
            saved.update(i=i, state=state)
            return None
    return state

run({})
out = run({**saved["state"], "ok": True}, start=saved["i"])
print(ran)
print(out)`, options: ['[\'a\', \'b\', \'c\']<br>{\'a\': 1, \'ok\': True, \'b\': 2, \'c\': 3}', '[\'a\', \'b\', \'b\', \'c\']<br>{\'a\': 1, \'ok\': True, \'b\': 2, \'c\': 3}', '[\'a\', \'b\', \'a\', \'b\', \'c\']<br>{\'a\': 1, \'ok\': True, \'b\': 2, \'c\': 3}', '[\'a\', \'b\', \'b\', \'c\']<br>None'], answer: 1, run: true, expect: "['a', 'b', 'b', 'c']\n{'a': 1, 'ok': True, 'b': 2, 'c': 3}", explain: 'Resume restarts at the interrupted step. So <code>step_b</code> runs <b>twice</b>, while <code>step_a</code> does not run again. This is why code before an <code>interrupt()</code> must have no side effects.' },
    { kind: 'predict', q: 'An orchestrator fans out to workers. What does this print?', code: `import asyncio

async def worker(i):
    await asyncio.sleep(0.03 * (3 - i))      # later workers finish first
    return f"w{i}"

async def main():
    done = []
    async def track(i):
        r = await worker(i)
        done.append(r)
        return r
    results = await asyncio.gather(*(track(i) for i in range(3)))
    print("finished:", done)
    print("results: ", results)

asyncio.run(main())`, options: ['finished: [\'w0\', \'w1\', \'w2\']<br>results:  [\'w0\', \'w1\', \'w2\']', 'finished: [\'w2\', \'w1\', \'w0\']<br>results:  [\'w2\', \'w1\', \'w0\']', 'finished: [\'w2\', \'w1\', \'w0\']<br>results:  [\'w0\', \'w1\', \'w2\']', 'finished: [\'w0\', \'w1\', \'w2\']<br>results:  [\'w2\', \'w1\', \'w0\']'], answer: 2, run: true, expect: "finished: ['w2', 'w1', 'w0']\nresults:  ['w0', 'w1', 'w2']", explain: 'The workers finish in reverse order. But <code>gather</code> returns results in the order you passed the awaitables. Merge results by position or by id, not by completion order.' },
    { kind: 'concept', q: 'Which need best justifies a graph runtime with a checkpointer?', options: ['Calling one tool', 'A run that must pause for hours until a human answers, and survive restarts', 'Streaming tokens to a browser', 'Using a different model'], answer: 1, explain: 'A durable pause and resume (human-in-the-loop) needs saved state keyed by a thread id. So does crash recovery. Providing that saved state is the core job of a checkpointer.' },
    { kind: 'concept', q: 'What does the Claude Agent SDK give you over the raw Messages API?', options: ['A different model', 'The Claude Code harness as a library: the loop, built-in tools (files, shell, web), custom tools via MCP, subagents, hooks, permissions and context management', 'Free tokens', 'A vector database'], answer: 1, explain: 'It packages the agent harness behind Claude Code. You still call Claude models. The SDK runs the loop and the tool plumbing.' },
    { kind: 'concept', q: 'Why do subagents help with long research tasks?', options: ['They use a cheaper model automatically', 'Each one runs in its own context window and returns only a short result. This keeps the orchestrator’s context small and lets subtasks run in parallel', 'They share one big context', 'They cannot call tools'], answer: 1, explain: 'Subagents give you separate contexts and parallel fan-out. The cost is more total tokens, and summaries passed between agents lose detail.' }
  ],
  interview: [
    { lvl: 'core', q: 'When would you use a framework instead of a plain agent loop?', a: '<p>When I need what it adds:</p><ul><li>Durable state and resume (checkpointers).</li><li>Human-in-the-loop interrupts.</li><li>Complex branching that I want declared and drawn as a graph.</li><li>A ready-made harness with file and shell tools and context management (the Claude Agent SDK).</li><li>Built-in tracing.</li></ul><p>For a single agent with a few tools, a plain loop is clearer and easier to debug.</p>' },
    { lvl: 'core', q: 'Explain LangGraph’s model.', a: '<ul><li><b>State</b>: a typed dict (or Pydantic model). Each key can have a reducer, a function that merges updates (e.g. append to <code>messages</code>).</li><li><b>Nodes</b>: functions that take the state and return a partial update.</li><li><b>Edges</b>: fixed or conditional. A conditional edge is a function that returns the next node name, or <code>END</code>.</li><li><b>Compile</b> with a checkpointer to save state after each step, keyed by <code>thread_id</code>.</li></ul>' },
    { lvl: 'core', q: 'How does human-in-the-loop work in a graph framework?', a: '<ol><li>A node calls <code>interrupt(payload)</code>. The run stops and the state is checkpointed.</li><li>Your UI shows the payload to a human.</li><li>When the human decides, you invoke the graph again with <code>Command(resume=value)</code> and the same <code>thread_id</code>.</li><li>The interrupted node re-runs from its start, and this time <code>interrupt()</code> returns the value.</li></ol><p>Side effects belong after the approval, and they must be idempotent.</p>' },
    { lvl: 'core', q: 'Describe the orchestrator–workers pattern.', a: '<p>An orchestrator model breaks a task into subtasks at runtime. It sends each subtask to a worker: a subagent with its own prompt, tools and context. The workers run in parallel, with a limit on concurrency. The orchestrator then combines their results. The pattern suits broad work that splits into parallel parts. It costs a lot of tokens, so workers should return short, structured results.</p>' },
    { lvl: 'deep', q: 'Workflows vs agents?', a: '<p>In a <b>workflow</b>, code defines the steps: prompt chaining, routing, parallel calls, or an evaluator–optimizer pair. In an <b>agent</b>, the model chooses the steps in a loop. Prefer workflows when the path is predictable, because they are cheaper, faster and testable. Use agents for open-ended tasks. Graph frameworks can express both.</p>' },
    { lvl: 'deep', q: 'Compare Pydantic AI, OpenAI Agents SDK and the Claude Agent SDK.', a: '<ul><li><b>Pydantic AI</b>: works with many model providers and is type-first. It builds tools from typed functions, validates structured outputs and supports dependency injection.</li><li><b>OpenAI Agents SDK</b>: agents with instructions and tools, <b>handoffs</b> between agents, guardrails and tracing.</li><li><b>Claude Agent SDK</b>: the Claude Code harness. It has built-in file, shell and web tools, MCP tools, subagents, hooks, permission modes and automatic context compaction.</li></ul><p>All three run the same loop. Choose by the features and ecosystem you need.</p>' },
    { lvl: 'deep', q: 'How do you keep a framework from locking you in?', a: '<ul><li>Keep tools as plain typed functions.</li><li>Keep prompts in your repo.</li><li>Keep domain logic out of framework classes.</li><li>Put a thin adapter between your app and the framework.</li><li>Have evals (automated test suites for model behavior), so you can swap the runtime and prove behavior is unchanged.</li></ul>' },
    { lvl: 'deep', q: 'What goes wrong in multi-agent systems?', a: '<ul><li>Tokens and latency grow fast.</li><li>Hand-offs lose information: workers misread the subtask, or the orchestrator loses detail.</li><li>Workers duplicate work, or write conflicting changes to shared resources.</li><li>Debugging is hard without tracing across agents.</li></ul><p>Mitigate with clear subtask specs, structured outputs, read-only workers where possible, and end-to-end traces.</p>' },
    { lvl: 'core', q: 'What is MCP and how does it relate to frameworks?', a: '<p>The Model Context Protocol (MCP) is a standard for how servers expose tools, resources and prompts to an agent client. A framework or SDK can connect to MCP servers and offer their tools to the model. So the same tool server works across frameworks.</p>' }
  ],
  code: [
    { title: 'LangGraph: agent with approval before refunds', lang: 'python', code: `from typing import Annotated, TypedDict
from langchain_anthropic import ChatAnthropic
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode, tools_condition
from langgraph.types import interrupt
from langgraph.checkpoint.postgres import PostgresSaver

class State(TypedDict):
    messages: Annotated[list, add_messages]      # reducer: append

llm = ChatAnthropic(model="claude-sonnet-5-5").bind_tools([get_order, refund])   # model IDs change over time

def agent(state: State):
    return {"messages": [llm.invoke(state["messages"])]}

def gate(state: State):
    calls = state["messages"][-1].tool_calls             # may hold several: check them all
    refunds = [c["args"] for c in calls if c["name"] == "refund"]
    if refunds and interrupt({"approve?": refunds}) != "approve":
        raise PermissionError("refund rejected")
    return {}

g = StateGraph(State)
g.add_node("agent", agent); g.add_node("gate", gate); g.add_node("tools", ToolNode([get_order, refund]))
g.add_edge(START, "agent")
g.add_conditional_edges("agent", tools_condition, {"tools": "gate", END: END})
g.add_edge("gate", "tools"); g.add_edge("tools", "agent")

with PostgresSaver.from_conn_string(DB_URL) as saver:
    saver.setup()                                 # creates the tables; needed once
    app = g.compile(checkpointer=saver)
    cfg = {"configurable": {"thread_id": "ticket-981"}}
    app.invoke({"messages": [("user", "Refund order A17")]}, cfg)`, note: 'Package APIs change quickly. Check the current LangGraph docs for exact imports.' },
    { title: 'Claude Agent SDK with a custom tool', lang: 'python', code: `import anyio
from claude_agent_sdk import (ClaudeAgentOptions, ClaudeSDKClient,
                              create_sdk_mcp_server, tool)

@tool("get_order", "Look up an order by id", {"order_id": str})
async def get_order(args):
    order = await db.fetch_order(args["order_id"])
    return {"content": [{"type": "text", "text": order.model_dump_json()}]}

server = create_sdk_mcp_server(name="shop", version="1.0.0", tools=[get_order])
options = ClaudeAgentOptions(
    model="claude-sonnet-5-5",                   # model IDs change over time
    system_prompt="You are a support agent.",
    mcp_servers={"shop": server},
    tools=[],                                    # no built-in file, shell or web tools
    allowed_tools=["mcp__shop__get_order"],      # runs without a permission prompt
    max_turns=10,
)

async def main():
    async with ClaudeSDKClient(options=options) as client:
        await client.query("Where is order A17?")
        async for msg in client.receive_response():
            print(msg)

anyio.run(main)`, note: 'The SDK runs the loop. You declare the tools and the permissions.' }
  ]
});
