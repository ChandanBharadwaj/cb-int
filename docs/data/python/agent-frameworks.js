IA.register({
  track: 'python',
  slug: 'agent-frameworks',
  title: 'Agent frameworks',
  tagline: 'Every agent framework wraps the same loop: call the model, run tools, repeat. They differ in what they add on top: <b>LangGraph</b> makes control flow an explicit <b>state graph</b> with checkpoints and human-in-the-loop pauses; the <b>Claude Agent SDK</b> gives you Claude Code’s harness (tools, context management, subagents, permissions); <b>Pydantic AI</b> and the <b>OpenAI Agents SDK</b> focus on typed tools, outputs and handoffs. Pick one for what it adds, not to avoid writing 40 lines.',
  tldr: {
    problem: 'Teams adopt a framework on day one, then fight its abstractions: prompts hidden behind classes, stack traces ten layers deep, version churn, and no idea what is actually sent to the model. Other teams hand-roll everything and re-invent checkpointing, retries and approval flows badly.',
    model: 'Ask what you need beyond the loop. <b>Durable state</b> (resume after a crash, pause for days for a human) → a graph runtime with a checkpointer. <b>A ready-made coding/ops harness</b> (file tools, shell, context compaction, subagents) → the Claude Agent SDK. <b>Typed I/O and simple tools</b> → Pydantic AI or a thin wrapper. <b>None of that</b> → a plain loop you fully own.',
    hook: '“Do we need LangChain/LangGraph?” Only if you need what it gives: explicit branching, persistence and interrupts. Otherwise the plain loop is easier to debug, test and upgrade when the model API changes.',
    facts: [
      { v: '~40 lines', l: 'a complete tool-use loop with guards and parallel calls: the baseline any framework must beat' },
      { v: '3 parts', l: 'of a LangGraph app: a typed <b>state</b>, <b>nodes</b> (functions returning state updates) and <b>edges</b> (including conditional ones)' },
      { v: '1 checkpoint', l: 'per graph step (super-step) when compiled with a checkpointer, keyed by <code>thread_id</code>: the basis of resume, time travel and <code>interrupt()</code>' }
    ]
  },
  intro: {
    what: 'An <b>agent framework</b> is a library that runs the agent loop for you and adds features around it: state management, persistence, retries, multi-agent coordination, tracing. They save time when you need those features, and cost you control and transparency when you don’t. Knowing the plain loop first lets you judge which is which.',
    analogy: { icon: '🚗', title: 'Driving vs. a train timetable', text: 'A plain loop is driving your own car: total flexibility, you handle every turn. A state graph is a railway: tracks (edges) fixed in advance, stations (nodes) where things happen, and a timetable that records where every train is, so a stopped train can resume exactly where it was. An agent SDK is a taxi company: drivers, routes and insurance included, but you go where their cars go.' },
    widget: 'agent-frameworks-intro',
    steps: [
      { t: 'Plain loop', d: 'You own the <code>while</code> loop, the message list and every decision. Easiest to read and test.', code: `for turn in range(MAX_TURNS):
    resp = client.messages.create(model="claude-sonnet-5-5", tools=tools, messages=messages, max_tokens=1024)
    ...` },
      { t: 'LangGraph', d: 'Declare nodes and edges over a typed state; compile with a checkpointer to get persistence and pauses.', code: `g = StateGraph(State)
g.add_node("agent", call_model); g.add_node("tools", ToolNode(tools))
g.add_edge(START, "agent")
g.add_conditional_edges("agent", tools_condition)   # → "tools" or END
g.add_edge("tools", "agent")
app = g.compile(checkpointer=saver)` },
      { t: 'Claude Agent SDK', d: 'The harness behind Claude Code as a library: built-in file/shell/web tools, custom tools via MCP, subagents, hooks and permission modes.', code: `from claude_agent_sdk import query, ClaudeAgentOptions
async for msg in query(prompt="Fix the failing test",
                       options=ClaudeAgentOptions(allowed_tools=["Read", "Edit", "Bash"])):
    print(msg)` },
      { t: 'Multi-agent', d: 'An orchestrator splits work and delegates to workers (subagents) with their own context; it merges their results.' }
    ],
    terms: [
      ['state graph', 'Control flow as nodes + edges over a shared typed state (LangGraph’s <code>StateGraph</code>).'],
      ['checkpointer', 'Persists graph state after each step (memory, SQLite, Postgres) so runs can resume, branch or be inspected.'],
      ['interrupt', 'Pause a graph run for human input; resume later with a <code>Command(resume=...)</code> on the same <code>thread_id</code>.'],
      ['subagent', 'A separate agent run with its own context window, called like a tool by an orchestrator.'],
      ['handoff', 'Transferring control of the conversation from one agent to another (OpenAI Agents SDK term).'],
      ['harness', 'Everything around the model: tools, loop, context management, permissions, logging.']
    ]
  },
  visual: {
    title: 'The same task: plain loop vs. state graph',
    caption: 'Task: “refund order A17”. Switch between the <b>plain loop</b> and the <b>graph</b>, then <b>Play</b>. In the graph, the refund needs approval: the run <b>interrupts</b>, the checkpoint is saved, the process can even restart, and the run resumes from the checkpoint when a human approves.'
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
print("answer:", final["answer"], "| turns:", final["turns"])`, note: 'A dozen lines of what <code>StateGraph</code> gives you: typed state, nodes returning updates, a conditional edge.' },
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

print(await orchestrator("compare vector DBs"))`, note: 'The orchestrator only sees each worker’s short result, not its whole transcript: that is the point of subagents.' }
    ]
  },
  gotchas: [
    { trap: 'Adopting a framework before you have a working loop', why: 'You learn the framework’s abstractions instead of the model’s behaviour. When output is wrong, you can’t tell whether it’s your prompt, the tool, or a default the framework injected.', fix: 'Build the plain loop first (an afternoon). Introduce a framework when you hit a specific need it solves: persistence, interrupts, complex branching, a coding harness.' },
    { trap: 'Not knowing what the framework actually sends', code: `agent = create_agent(llm, tools)   # what system prompt? which tool format? retries?`, why: 'Frameworks add system text, rewrite tool schemas, retry on errors and truncate history. Costs and behaviour change without your code changing, especially on upgrades.', fix: 'Turn on tracing (LangSmith, OpenTelemetry, Logfire) or log raw requests in dev. Pin versions and read the changelog before upgrading.' },
    { trap: 'Checkpointing without a stable <code>thread_id</code>', code: `app.invoke(inputs, config={"configurable": {"thread_id": str(uuid4())}})   # new id every call`, why: 'The checkpointer keys state by <code>thread_id</code>. A fresh id each time means every call starts over: no memory, no resume after an interrupt.', fix: 'Derive the id from your domain (conversation id, job id), store it, and pass the same one on resume.' },
    { trap: 'Side effects in a node that can re-run', why: 'After an interrupt or crash, a graph resumes by re-running the node that was in progress from its start. Code before <code>interrupt()</code> in that node runs again: an email sent twice, a payment charged twice.', fix: 'Put side effects in their own node after the approval node, make them idempotent (idempotency keys), and keep code before <code>interrupt()</code> pure.' },
    { trap: 'Multi-agent for problems a single agent handles', why: 'Every extra agent multiplies tokens, latency and failure points, and agents pass each other lossy summaries. Multi-agent systems commonly use several times the tokens of a single agent.', fix: 'Use orchestrator/workers when subtasks are genuinely independent and parallel (broad research, many files), or when context isolation matters. Otherwise one agent with good tools.' },
    { trap: 'Letting the framework own your domain types', why: 'Business logic tangled with framework classes is hard to test and to migrate when the framework changes (and these change fast).', fix: 'Keep tools as plain typed Python functions and domain logic in your own modules; the framework layer should be thin glue you could replace.' }
  ],
  scenarios: [
    { title: 'Approval flow loses state on every deploy',
      symptom: 'A refund agent waits for a manager’s approval in Slack. Any deploy or pod restart in between loses the pending request; users re-ask and sometimes get double refunds.',
      cause: 'The loop held state in process memory and waited with <code>await approval_event.wait()</code>. A restart dropped it. Re-asking re-ran the refund tool, which wasn’t idempotent.',
      fix: 'Model the flow as a graph with an approval node that calls <code>interrupt()</code>, compiled with a Postgres checkpointer. The Slack button handler resumes the run with <code>Command(resume=decision)</code> on the stored <code>thread_id</code>. The refund node uses an idempotency key.',
      fixCode: `from langgraph.types import interrupt, Command

def approve(state):
    decision = interrupt({"refund": state["refund"]})   # pauses; state checkpointed
    return {"approved": decision == "approve"}

app = graph.compile(checkpointer=PostgresSaver.from_conn_string(DB_URL))
cfg = {"configurable": {"thread_id": f"refund-{ticket_id}"}}
app.invoke({"ticket": ticket_id}, cfg)                 # runs until the interrupt
# later, in the Slack handler:
app.invoke(Command(resume="approve"), cfg)             # continues from the checkpoint` },
    { title: 'A framework upgrade doubled token costs',
      symptom: 'Nothing in the app changed except a minor framework bump; cost per conversation went from 4k to 9k tokens.',
      diagnose: `# raw request logging showed a new default
system: "<framework default instructions, 2,800 tokens>" + your system prompt
tools: every tool, plus 3 new built-in "memory" tools`,
      cause: 'The new version injected default instructions and tools. The team had no visibility into raw requests.',
      fix: 'Pin versions, log or trace the raw request payload in staging, and track tokens per run in dashboards so a jump is caught at deploy time.' },
    { title: 'Research agent is slow and context-bloated',
      symptom: 'A single agent researching 30 vendors runs for 20 minutes and degrades: by vendor 20 its context is full of raw web pages and answers get sloppy.',
      cause: 'One context window carried every page fetched for every vendor.',
      fix: 'Orchestrator/workers: the orchestrator plans one subtask per vendor and fans out to workers (subagents) in parallel with bounded concurrency. Each worker returns a short structured summary; only those reach the orchestrator’s context.' }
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
print(state)`, options: ['agent > tools > agent > tools > agent<br>{\'n\': 3, \'log\': [\'t\', \'t\']}', 'agent > tools > agent > tools > agent > tools<br>{\'n\': 3, \'log\': [\'t\', \'t\', \'t\']}', 'agent > agent > agent<br>{\'n\': 3, \'log\': []}', 'agent > tools<br>{\'n\': 1, \'log\': [\'t\']}'], answer: 0, run: true, expect: "agent > tools > agent > tools > agent\n{'n': 3, 'log': ['t', 't']}", explain: 'After each <code>agent</code> step the router checks <code>n</code>: 1 → tools, 2 → tools, 3 → END. Nodes return partial updates merged into the state.' },
    { kind: 'predict', q: 'A run is interrupted and resumed from its checkpoint. What does this print?', code: `ran = []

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
print(out)`, options: ['[\'a\', \'b\', \'c\']<br>{\'a\': 1, \'ok\': True, \'b\': 2, \'c\': 3}', '[\'a\', \'b\', \'b\', \'c\']<br>{\'a\': 1, \'ok\': True, \'b\': 2, \'c\': 3}', '[\'a\', \'b\', \'a\', \'b\', \'c\']<br>{\'a\': 1, \'ok\': True, \'b\': 2, \'c\': 3}', '[\'a\', \'b\', \'b\', \'c\']<br>None'], answer: 1, run: true, expect: "['a', 'b', 'b', 'c']\n{'a': 1, 'ok': True, 'b': 2, 'c': 3}", explain: 'Resume restarts at the interrupted step, so <code>step_b</code> runs <b>twice</b> while <code>step_a</code> is not repeated. That is exactly why code before an <code>interrupt()</code> must be free of side effects.' },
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

asyncio.run(main())`, options: ['finished: [\'w0\', \'w1\', \'w2\']<br>results:  [\'w0\', \'w1\', \'w2\']', 'finished: [\'w2\', \'w1\', \'w0\']<br>results:  [\'w2\', \'w1\', \'w0\']', 'finished: [\'w2\', \'w1\', \'w0\']<br>results:  [\'w0\', \'w1\', \'w2\']', 'finished: [\'w0\', \'w1\', \'w2\']<br>results:  [\'w2\', \'w1\', \'w0\']'], answer: 2, run: true, expect: "finished: ['w2', 'w1', 'w0']\nresults:  ['w0', 'w1', 'w2']", explain: 'Workers complete in reverse order, but <code>gather</code> returns results in the order the awaitables were passed. Merge by position (or by id), not by completion order.' },
    { kind: 'concept', q: 'Which need most clearly justifies a graph runtime with a checkpointer?', options: ['Calling one tool', 'A run that must pause for a human for hours and survive restarts', 'Streaming tokens to a browser', 'Using a different model'], answer: 1, explain: 'Durable pause/resume (human-in-the-loop) and crash recovery need persisted state keyed by a thread id. That is the core of what a checkpointer provides.' },
    { kind: 'concept', q: 'What does the Claude Agent SDK give you over the raw Messages API?', options: ['A different model', 'The Claude Code harness as a library: the loop, built-in tools (files, shell, web), custom tools via MCP, subagents, hooks, permissions and context management', 'Free tokens', 'A vector database'], answer: 1, explain: 'It packages the agent harness behind Claude Code. You still call Claude models; the SDK runs the loop and the tool plumbing.' },
    { kind: 'concept', q: 'Why do subagents help with long research tasks?', options: ['They use a cheaper model automatically', 'Each runs in its own context window and returns only a condensed result, keeping the orchestrator’s context small and enabling parallelism', 'They share one big context', 'They cannot call tools'], answer: 1, explain: 'Context isolation plus parallel fan-out. The trade-off is more total tokens and lossy hand-offs.' }
  ],
  interview: [
    { lvl: 'core', q: 'When would you use a framework instead of a plain agent loop?', a: '<p>When I need what it adds: durable state and resume (checkpointers), human-in-the-loop interrupts, complex branching I want declared and visualised, a ready-made harness (Claude Agent SDK) with file/shell tools and context management, or built-in tracing. For a single agent with a few tools, a plain loop is clearer and easier to debug.</p>' },
    { lvl: 'core', q: 'Explain LangGraph’s model.', a: '<ul><li><b>State</b>: a typed dict (or Pydantic model) with optional reducers per key (e.g. append to <code>messages</code>).</li><li><b>Nodes</b>: functions that take state and return a partial update.</li><li><b>Edges</b>: fixed or conditional (a function returning the next node name, or <code>END</code>).</li><li><b>Compile</b> with a checkpointer to save state after each step, keyed by <code>thread_id</code>.</li></ul>' },
    { lvl: 'core', q: 'How does human-in-the-loop work in a graph framework?', a: '<p>A node calls <code>interrupt(payload)</code>; the run stops and the state is checkpointed. Your UI shows the payload. When the human decides, you invoke again with <code>Command(resume=value)</code> and the same <code>thread_id</code>; the interrupted node re-runs from its start and <code>interrupt()</code> returns the value. Side effects belong after the approval, and must be idempotent.</p>' },
    { lvl: 'core', q: 'Describe the orchestrator–workers pattern.', a: '<p>An orchestrator model breaks a task into subtasks at runtime, dispatches each to a worker (a subagent with its own prompt, tools and context), runs them in parallel with bounded concurrency, and synthesises the results. Good for broad, parallelisable work; costly in tokens; workers should return compact, structured results.</p>' },
    { lvl: 'deep', q: 'Workflows vs agents?', a: '<p>A <b>workflow</b> has code-defined steps: prompt chaining, routing, parallelisation, evaluator–optimizer. An <b>agent</b> lets the model choose the steps in a loop. Prefer workflows when the path is predictable; they are cheaper, faster and testable. Use agents for open-ended tasks. Graph frameworks can express both.</p>' },
    { lvl: 'deep', q: 'Compare Pydantic AI, OpenAI Agents SDK and the Claude Agent SDK.', a: '<ul><li><b>Pydantic AI</b>: model-agnostic, type-first; tools from typed functions, validated structured outputs, dependency injection.</li><li><b>OpenAI Agents SDK</b>: agents with instructions and tools, <b>handoffs</b> between agents, guardrails, tracing.</li><li><b>Claude Agent SDK</b>: the Claude Code harness: built-in file/shell/web tools, MCP tools, subagents, hooks, permission modes, automatic context compaction.</li></ul><p>All three run the same loop; choose by the features and ecosystem you need.</p>' },
    { lvl: 'deep', q: 'How do you keep a framework from locking you in?', a: '<p>Keep tools as plain typed functions, keep prompts in your repo, keep domain logic out of framework classes, and put a thin adapter between your app and the framework. Have evals so you can swap the runtime and prove behaviour is unchanged.</p>' },
    { lvl: 'deep', q: 'What goes wrong in multi-agent systems?', a: '<ul><li>Token and latency blow-up.</li><li>Lossy hand-offs: workers misunderstand the subtask, the orchestrator loses detail.</li><li>Duplicate work and conflicting writes when workers share resources.</li><li>Hard debugging without tracing across agents.</li></ul><p>Mitigate with clear subtask specs, structured outputs, read-only workers where possible, and end-to-end traces.</p>' },
    { lvl: 'core', q: 'What is MCP and how does it relate to frameworks?', a: '<p>The Model Context Protocol standardises how tools, resources and prompts are exposed by servers to an agent client. A framework or SDK can connect to MCP servers and present their tools to the model, so the same tool server works across frameworks.</p>' }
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

llm = ChatAnthropic(model="claude-sonnet-5-5").bind_tools([get_order, refund])

def agent(state: State):
    return {"messages": [llm.invoke(state["messages"])]}

def gate(state: State):
    call = state["messages"][-1].tool_calls[0]
    if call["name"] == "refund":
        if interrupt({"approve?": call["args"]}) != "approve":
            raise PermissionError("refund rejected")
    return {}

g = StateGraph(State)
g.add_node("agent", agent); g.add_node("gate", gate); g.add_node("tools", ToolNode([get_order, refund]))
g.add_edge(START, "agent")
g.add_conditional_edges("agent", tools_condition, {"tools": "gate", END: END})
g.add_edge("gate", "tools"); g.add_edge("tools", "agent")

with PostgresSaver.from_conn_string(DB_URL) as saver:
    app = g.compile(checkpointer=saver)
    cfg = {"configurable": {"thread_id": "ticket-981"}}
    app.invoke({"messages": [("user", "Refund order A17")]}, cfg)`, note: 'Package APIs move quickly: check the current LangGraph docs for exact imports.' },
    { title: 'Claude Agent SDK with a custom tool', lang: 'python', code: `import anyio
from claude_agent_sdk import (ClaudeAgentOptions, ClaudeSDKClient,
                              create_sdk_mcp_server, tool)

@tool("get_order", "Look up an order by id", {"order_id": str})
async def get_order(args):
    order = await db.fetch_order(args["order_id"])
    return {"content": [{"type": "text", "text": order.model_dump_json()}]}

server = create_sdk_mcp_server(name="shop", version="1.0.0", tools=[get_order])
options = ClaudeAgentOptions(
    model="claude-sonnet-5-5",
    system_prompt="You are a support agent.",
    mcp_servers={"shop": server},
    allowed_tools=["mcp__shop__get_order"],      # least privilege
    max_turns=10,
)

async def main():
    async with ClaudeSDKClient(options=options) as client:
        await client.query("Where is order A17?")
        async for msg in client.receive_response():
            print(msg)

anyio.run(main)`, note: 'The SDK runs the loop; you declare tools and permissions.' }
  ]
});
