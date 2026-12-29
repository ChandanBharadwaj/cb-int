IA.register({
  track: 'python',
  slug: 'agent-loop-tool-use',
  title: 'The agent loop & tool use',
  tagline: 'An “agent” is a <b>while loop</b> around a model call. You describe each tool with a <b>JSON Schema</b> (a JSON description of its arguments). The model can answer with <code>tool_use</code> blocks instead of text. <b>Your code</b> runs those tool calls and sends back <code>tool_result</code> blocks. Repeat until <code>stop_reason</code> is <code>"end_turn"</code>. Guards, parallel tool calls and error handling are plumbing around that loop.',
  tldr: {
    problem: 'Teams often adopt a framework before they understand the ~30 lines of loop underneath it. Then they can’t explain three failures. The agent loops forever. The API rejects the second request with “tool_use ids were found without tool_result blocks”. One failing tool crashes the whole run.',
    model: 'The model never executes anything. It <b>requests</b> tool calls. Each <code>tool_use</code> block has an <code>id</code>, a tool <code>name</code> and an <code>input</code> object that matches your schema. Your code appends the assistant message unchanged and runs every requested tool. Then it replies with <b>one user message</b> holding a <code>tool_result</code> per <code>tool_use_id</code>. The model is stateless: the conversation list is the whole state.',
    hook: '“Who decides when the agent stops?” First, the model: it returns <code>stop_reason: "end_turn"</code> instead of <code>"tool_use"</code>. Second, you. You can’t rely on the model to always stop, so cap the loop. Use a <b>max-iteration guard</b>, a token budget and a deadline.',
    facts: [
      { v: '3 types', l: 'of content block: <code>text</code>, <code>tool_use</code> (assistant), <code>tool_result</code> (user)' },
      { v: '1 msg', l: 'all <code>tool_result</code> blocks for one assistant turn go back in a <b>single</b> user message. Put <code>tool_result</code> blocks before any text in that user message, each matching a <code>tool_use_id</code>' },
      { v: 'N calls', l: 'one assistant turn can hold several <code>tool_use</code> blocks (parallel tool use). Run independent tool calls concurrently' }
    ]
  },
  intro: {
    what: 'A chat model only produces text. To let it <b>do</b> things (look up an order, query a database, send an email), you give it a list of <b>tools</b>. Each tool has a name, a description and a JSON Schema for its arguments. When the model decides a tool would help, it stops and returns a structured tool call instead of an answer. Your program runs the real function, hands back the result and calls the model again. That cycle is the <b>agent loop</b>. How to shape good tools over existing services is on <a href="../agents/agent-tool-design.html">Designing tools over your services</a>.',
    analogy: { icon: '🧑‍🍳', title: 'A head chef who never touches the stove', text: 'The head chef (the model) reads the order and calls out requests: “dice two onions, check the fridge for cream”. Line cooks (your tool functions) do the work and call back results, including “we’re out of cream”. The chef keeps asking for steps until saying “plate it” (end_turn). The kitchen manager (your loop) makes sure every request gets an answer. The manager also stops the chef after 20 steps.' },
    widget: 'agent-loop-tool-use-intro',
    steps: [
      { t: 'Describe a tool', d: 'Give it a name, a description (the model reads it) and a JSON Schema for <code>input</code>.', code: `tools = [{
    "name": "get_order",
    "description": "Look up an order by id. Returns status and total.",
    "input_schema": {
        "type": "object",
        "properties": {"order_id": {"type": "string"}},
        "required": ["order_id"],
    },
}]` },
      { t: 'Call the model with tools', d: 'Send the conversation and the tool list.', code: `import anthropic
client = anthropic.Anthropic()
resp = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=1024,   # model IDs change over time
    tools=tools, messages=[{"role": "user", "content": "Where is order A17?"}],
)` },
      { t: 'Read stop_reason', d: '<code>"tool_use"</code> means “run these tool calls and come back”. <code>"end_turn"</code> means the answer is final.', code: `if resp.stop_reason == "tool_use":
    calls = [b for b in resp.content if b.type == "tool_use"]` },
      { t: 'Run tools, send tool_result', d: 'Append the assistant turn unchanged. Then add one user message with a result for each tool call.', code: `messages.append({"role": "assistant", "content": resp.content})
messages.append({"role": "user", "content": [
    {"type": "tool_result", "tool_use_id": c.id, "content": run(c.name, c.input)}
    for c in calls
]})` },
      { t: 'Repeat, with a guard', d: 'Loop until <code>end_turn</code>, but stop after N iterations at most.' }
    ],
    terms: [
      ['tool schema', 'A JSON Schema (<code>input_schema</code>) that describes a tool’s arguments. The model fills in the arguments.'],
      ['tool_use block', 'Assistant output that asks for one tool call: <code>{"type":"tool_use","id","name","input"}</code>. It is a request; nothing has run yet.'],
      ['tool_result block', 'Your answer to one tool call, sent in a user message: <code>{"type":"tool_result","tool_use_id","content","is_error"?}</code>.'],
      ['stop_reason', 'Why the model stopped: <code>end_turn</code>, <code>tool_use</code>, <code>max_tokens</code>, <code>stop_sequence</code>, <code>pause_turn</code>, <code>refusal</code>.'],
      ['parallel tool use', 'Several <code>tool_use</code> blocks in one assistant turn. All their results go back together.'],
      ['max-iteration guard', 'A hard cap on loop turns. It stops a confused model from looping, and spending, forever.']
    ]
  },
  visual: {
    title: 'One question, traced through the loop',
    caption: 'Pick a run and press <b>Play</b> or <b>Step</b>. Watch the message list grow. Each round adds an assistant message with <code>tool_use</code> blocks and a user message with <code>tool_result</code> blocks. The run ends at <code>end_turn</code>. Also try the parallel run, the failing tool, and the runaway model that trips the iteration guard.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'The loop with a mocked model', code: `import json

# --- a fake Messages API: scripted responses, same shapes as the real thing ---
SCRIPT = [
    {"stop_reason": "tool_use", "content": [
        {"type": "text", "text": "Let me look that up."},
        {"type": "tool_use", "id": "toolu_01", "name": "get_order", "input": {"order_id": "A17"}}]},
    {"stop_reason": "end_turn", "content": [
        {"type": "text", "text": "Order A17 shipped; total 42.50 EUR."}]},
]
def create(model, messages, tools, max_tokens):
    return SCRIPT[sum(m["role"] == "assistant" for m in messages)]

# --- tools ---
def get_order(order_id):
    return {"id": order_id, "status": "shipped", "total": 42.5}
TOOLS = {"get_order": get_order}
schemas = [{"name": "get_order", "description": "Look up an order",
            "input_schema": {"type": "object", "properties": {"order_id": {"type": "string"}},
                             "required": ["order_id"]}}]

# --- the loop ---
messages = [{"role": "user", "content": "Where is order A17?"}]
for turn in range(10):                                   # max-iteration guard
    resp = create("claude-sonnet-5-5", messages, schemas, 1024)
    messages.append({"role": "assistant", "content": resp["content"]})
    print(f"turn {turn}: stop_reason={resp['stop_reason']}")
    if resp["stop_reason"] != "tool_use":
        break
    results = []
    for block in resp["content"]:
        if block["type"] == "tool_use":
            out = TOOLS[block["name"]](**block["input"])
            print("  ran", block["name"], block["input"], "->", out)
            results.append({"type": "tool_result", "tool_use_id": block["id"],
                            "content": json.dumps(out)})
    messages.append({"role": "user", "content": results})
else:
    raise RuntimeError("agent did not finish in 10 turns")

print("answer:", messages[-1]["content"][-1]["text"])
print("messages:", [m["role"] for m in messages])` },
      { label: 'Parallel tool calls and errors', code: `import asyncio, json

SCRIPT = [
    {"stop_reason": "tool_use", "content": [
        {"type": "tool_use", "id": "t1", "name": "weather", "input": {"city": "Oslo"}},
        {"type": "tool_use", "id": "t2", "name": "weather", "input": {"city": "Atlantis"}},
        {"type": "tool_use", "id": "t3", "name": "weather", "input": {"city": "Rome"}}]},
    {"stop_reason": "end_turn", "content": [{"type": "text", "text": "Oslo 3C, Rome 17C; Atlantis unknown."}]},
]
def create(messages):
    return SCRIPT[sum(m["role"] == "assistant" for m in messages)]

DATA = {"Oslo": 3, "Rome": 17}
async def weather(city):
    await asyncio.sleep(0.1)                   # pretend I/O
    if city not in DATA:
        raise KeyError(f"no such city: {city}")
    return {"city": city, "temp_c": DATA[city]}

async def run_one(block):
    try:
        out = await weather(**block["input"])
        return {"type": "tool_result", "tool_use_id": block["id"], "content": json.dumps(out)}
    except Exception as e:                     # errors go BACK to the model
        return {"type": "tool_result", "tool_use_id": block["id"],
                "content": f"error: {e}", "is_error": True}

messages = [{"role": "user", "content": "Weather in Oslo, Atlantis, Rome?"}]
while True:
    resp = create(messages)
    messages.append({"role": "assistant", "content": resp["content"]})
    if resp["stop_reason"] != "tool_use":
        break
    calls = [b for b in resp["content"] if b["type"] == "tool_use"]
    results = await asyncio.gather(*(run_one(b) for b in calls))   # concurrently, order kept
    for r in results:
        print(r)
    messages.append({"role": "user", "content": list(results)})
print(messages[-1]["content"][0]["text"])`, note: 'The playground runs inside an event loop, so this code uses top-level <code>await</code>. <code>asyncio.gather</code> returns results in the order of the <code>tool_use</code> blocks.' },
      { label: 'A runaway model vs. the guard', code: `def create(messages):          # a model that never stops asking
    n = len(messages)
    return {"stop_reason": "tool_use",
            "content": [{"type": "tool_use", "id": f"t{n}", "name": "search", "input": {"q": "more"}}]}

MAX_TURNS = 5
messages = [{"role": "user", "content": "research everything"}]
for turn in range(MAX_TURNS):
    resp = create(messages)
    messages.append({"role": "assistant", "content": resp["content"]})
    if resp["stop_reason"] == "end_turn":
        break
    ids = [b["id"] for b in resp["content"] if b["type"] == "tool_use"]
    messages.append({"role": "user", "content": [
        {"type": "tool_result", "tool_use_id": i, "content": "nothing new"} for i in ids]})
    print("turn", turn, "called", ids)
else:
    print(f"stopped by guard after {MAX_TURNS} turns; {len(messages)} messages")` },
      { label: 'Validate input against the schema', code: `SCHEMA = {"type": "object",
          "properties": {"order_id": {"type": "string"}, "limit": {"type": "integer"}},
          "required": ["order_id"]}
PY = {"string": str, "integer": int, "number": (int, float), "boolean": bool, "object": dict, "array": list}

def validate(schema, data):
    errs = [f"missing '{k}'" for k in schema.get("required", []) if k not in data]
    for k, v in data.items():
        spec = schema["properties"].get(k)
        if spec is None:
            errs.append(f"unexpected '{k}'")
        elif not isinstance(v, PY[spec["type"]]) or (spec["type"] == "integer" and isinstance(v, bool)):
            errs.append(f"'{k}' should be {spec['type']}")
    return errs

for inp in ({"order_id": "A17"}, {"limit": "5"}, {"order_id": 17, "debug": True}):
    errs = validate(SCHEMA, inp)
    print(inp, "->", "ok" if not errs else "tool_result is_error: " + "; ".join(errs))`, note: 'Models usually follow the schema, but not always. Validate the input. Send any problem back as an error result so the model can fix its tool call.' }
    ]
  },
  gotchas: [
    { trap: 'Not appending the assistant turn before the tool results', code: `resp = client.messages.create(...)
messages.append({"role": "user", "content": tool_results})   # assistant turn missing`, why: 'Every <code>tool_result</code> must reference a <code>tool_use</code> block in the <b>immediately preceding</b> assistant message. If you drop that message, or rebuild it with only the text, the API returns HTTP 400.', fix: 'Append <code>resp.content</code> unchanged as the assistant message. Keep the text, the thinking and every <code>tool_use</code> block. Then append the user message with the results.' },
    { trap: 'One tool_result per message for parallel tool calls', code: `for c in calls:
    messages.append({"role": "user", "content": [result_for(c)]})   # 3 user messages`, why: 'Results for one assistant turn belong in <b>one</b> user message. Splitting them breaks the turn structure. It also teaches the model to stop making parallel tool calls.', fix: 'Collect all results into one <code>content</code> list. Put the <code>tool_result</code> blocks first and any extra text after them.' },
    { trap: 'Raising instead of returning a tool error', code: `def run(call):
    return TOOLS[call.name](**call.input)   # KeyError kills the whole agent run`, why: 'A bad argument or a 404 from a downstream API is <b>information for the model</b>. If the tool raises (here a <code>KeyError</code>), the exception ends the whole run. If the tool returns “ok” instead, the model makes up an answer (hallucinates).', fix: 'Catch expected failures and return <code>{"type":"tool_result","tool_use_id":id,"content":"order not found","is_error":true}</code>. The model usually retries with corrected input or explains the failure.' },
    { trap: 'No iteration, token or time guard', code: `while resp.stop_reason == "tool_use":   # trusts the model to stop
    ...`, why: 'Models can loop. They re-search, retry a failing tool, or ping-pong between two tools. Each turn re-sends the whole conversation, so total cost grows roughly quadratically with the number of turns.', fix: '<ul><li>Cap turns: <code>for turn in range(MAX_TURNS)</code>.</li><li>Track <code>usage.input_tokens + output_tokens</code> against a token budget.</li><li>Wrap the run in a deadline.</li><li>When a guard trips, return a clear “gave up” result.</li></ul>' },
    { trap: 'Ignoring <code>max_tokens</code> as a stop reason', why: 'Output can hit <code>max_tokens</code> in the middle of a <code>tool_use</code> block. The block’s input may then be incomplete. Code that treats every non-<code>tool_use</code> stop as “done” returns a truncated answer.', fix: 'Branch on each stop reason:<ul><li><code>end_turn</code>: done.</li><li><code>tool_use</code>: run the tools.</li><li><code>max_tokens</code>: raise the limit or ask the model to continue.</li><li><code>refusal</code>: the model declined; log it and show a message.</li><li><code>pause_turn</code> (server tools): send the conversation back to continue.</li></ul>' },
    { trap: 'Vague tool descriptions and overlapping tools', code: `{"name": "search", "description": "search"}
{"name": "lookup", "description": "look things up"}`, why: 'The description and schema are the model’s only documentation for a tool. If they are vague, the model picks the wrong tool or invents arguments.', fix: 'Say what the tool does, when to use it, what it returns and its limits. Use <code>enum</code> and <code>required</code> in the schema. A few well-separated tools work better than many similar ones.' }
  ],
  scenarios: [
    { title: '400 error on the second request of every tool run',
      symptom: 'The first call returns <code>tool_use</code> as expected. The follow-up request fails with <code>messages.1: tool_use ids were found without tool_result blocks immediately after</code>.',
      diagnose: `# what the code sent
[{"role": "user", ...},
 {"role": "assistant", "content": [text, tool_use(id=toolu_1), tool_use(id=toolu_2)]},
 {"role": "user", "content": [tool_result(toolu_1)]}]          # toolu_2 missing`,
      cause: 'The code handled only the first <code>tool_use</code> block (<code>next(b for b in content ...)</code>). The model had asked for two tool calls in parallel.',
      fix: 'Iterate over <b>all</b> <code>tool_use</code> blocks. Return a result for every id, even if that result is an error.',
      fixCode: `calls = [b for b in resp.content if b.type == "tool_use"]
results = [run_safely(c) for c in calls]        # never skip an id
assert {r["tool_use_id"] for r in results} == {c.id for c in calls}
messages += [{"role": "assistant", "content": resp.content},
             {"role": "user", "content": results}]` },
    { title: 'A support agent costs 40x more on some tickets',
      symptom: 'The median ticket costs 3 cents. A few cost over a dollar and take minutes. Traces show 60+ turns (illustrative numbers).',
      diagnose: `turn 12: search_kb(q="refund policy")  -> 0 hits
turn 13: search_kb(q="refund policy EU") -> 0 hits
turn 14: search_kb(q="refund policy")  -> 0 hits ...`,
      cause: 'The knowledge-base tool returned an empty string when nothing matched, so the model kept rephrasing the search. There was no turn cap. Every turn re-sent a growing transcript.',
      fix: '<ul><li>Return an explicit message: “no articles matched; do not retry with synonyms, escalate instead”.</li><li>Add a turn cap and a per-run token budget.</li><li>Alert on runs that hit either limit.</li></ul>' },
    { title: 'Tool calls arrive with wrong argument types',
      symptom: 'The <code>refund</code> tool sometimes receives <code>amount: "12.50"</code> (a string) or extra fields. The downstream API rejects them.',
      cause: 'The schema said <code>"amount": {}</code> with no type. The code passed <code>block.input</code> straight to the API.',
      fix: '<ul><li>Tighten the schema: types, <code>enum</code>, <code>required</code>, <code>additionalProperties: false</code>.</li><li>Validate input with Pydantic before running the tool.</li><li>Return validation errors as <code>is_error</code> results.</li><li>Set <code>strict: true</code> on the tool definition (strict tool use). The API then makes the input match the schema.</li></ul>',
      fixCode: `class RefundIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    order_id: str
    amount: Decimal = Field(gt=0, le=500)

try:
    args = RefundIn.model_validate(block.input)
except ValidationError as e:
    return {"type": "tool_result", "tool_use_id": block.id, "is_error": True, "content": str(e)}` }
  ],
  puzzles: [
    { kind: 'predict', q: 'A fake model asks for two tool calls, then answers. What does this print?', code: `SCRIPT = [
    {"stop_reason": "tool_use", "content": [
        {"type": "tool_use", "id": "a", "name": "add", "input": {"x": 2, "y": 3}},
        {"type": "tool_use", "id": "b", "name": "mul", "input": {"x": 4, "y": 5}}]},
    {"stop_reason": "end_turn", "content": [{"type": "text", "text": "done"}]},
]
TOOLS = {"add": lambda x, y: x + y, "mul": lambda x, y: x * y}

messages = [{"role": "user", "content": "go"}]
turn = 0
while True:
    resp = SCRIPT[turn]
    messages.append({"role": "assistant", "content": resp["content"]})
    if resp["stop_reason"] != "tool_use":
        break
    results = [{"type": "tool_result", "tool_use_id": b["id"],
                "content": str(TOOLS[b["name"]](**b["input"]))}
               for b in resp["content"] if b["type"] == "tool_use"]
    messages.append({"role": "user", "content": results})
    turn += 1

print(len(messages))
print([r["content"] for r in messages[2]["content"]])`, options: ['3<br>[\'5\', \'20\']', '4<br>[\'5\', \'20\']', '5<br>[\'5\']', '4<br>[\'20\']'], answer: 1, run: true, expect: "4\n['5', '20']", explain: 'There are 4 messages: user, assistant (2 <code>tool_use</code>), user (2 <code>tool_result</code> in <b>one</b> message), assistant (end_turn). <code>messages[2]</code> is that single user message. It carries both results in block order.' },
    { kind: 'predict', q: 'The model never stops asking for tool calls. What does this print?', code: `def model(messages):
    return {"stop_reason": "tool_use",
            "content": [{"type": "tool_use", "id": str(len(messages)), "name": "noop", "input": {}}]}

messages = [{"role": "user", "content": "hi"}]
for turn in range(3):
    resp = model(messages)
    messages.append({"role": "assistant", "content": resp["content"]})
    if resp["stop_reason"] == "end_turn":
        print("finished")
        break
    messages.append({"role": "user", "content": [
        {"type": "tool_result", "tool_use_id": resp["content"][0]["id"], "content": "ok"}]})
else:
    print("guard tripped at", turn, "with", len(messages), "messages")`, options: ['finished', 'guard tripped at 3 with 7 messages', 'guard tripped at 2 with 7 messages', 'guard tripped at 2 with 6 messages'], answer: 2, run: true, expect: 'guard tripped at 2 with 7 messages', explain: 'A <code>for … else</code> loop runs the <code>else</code> block only when the loop did not <code>break</code>. After the loop, <code>turn</code> keeps its last value, 2. Messages: 1 initial + 3 × (assistant + user) = 7.' },
    { kind: 'predict', q: 'One tool fails. What reaches the model?', code: `def lookup(id):
    if id == "x":
        raise LookupError("not found")
    return "found " + id

calls = [{"id": "t1", "input": {"id": "a"}}, {"id": "t2", "input": {"id": "x"}}]
results = []
for c in calls:
    try:
        results.append({"tool_use_id": c["id"], "content": lookup(**c["input"])})
    except Exception as e:
        results.append({"tool_use_id": c["id"], "content": f"error: {e}", "is_error": True})

for r in results:
    print(r["tool_use_id"], r.get("is_error", False), r["content"])`, options: ['t1 False found a<br>t2 True error: not found', 'LookupError: not found', 't1 False found a', 't1 False found a<br>t2 False error: not found'], answer: 0, run: true, expect: 't1 False found a\nt2 True error: not found', explain: 'Expected failures become <code>tool_result</code> blocks with <code>is_error: true</code>. The model sees the error and can correct its input or explain the failure. The run keeps going, and every <code>tool_use_id</code> still gets an answer.' },
    { kind: 'concept', q: 'Which <code>stop_reason</code> means “run the requested tools and call me again”?', options: ['<code>end_turn</code>', '<code>tool_use</code>', '<code>stop_sequence</code>', '<code>max_tokens</code>'], answer: 1, explain: '<code>tool_use</code> means the assistant content holds one or more <code>tool_use</code> blocks that wait for results. <code>end_turn</code> means a finished answer. <code>max_tokens</code> means the output was cut off.' },
    { kind: 'concept', q: 'Where do <code>tool_result</code> blocks go?', options: ['In an assistant message', 'In the <code>system</code> prompt', 'In the next <b>user</b> message, one result per <code>tool_use_id</code>', 'In a separate <code>tool</code>-role message per tool call'], answer: 2, explain: 'The Messages API has no <code>tool</code> role. Tool results are content blocks in the <code>user</code> message right after the assistant turn that requested them. A separate <code>tool</code> role is the OpenAI Chat Completions convention.' },
    { kind: 'concept', q: 'Why does a long agent run get more expensive per turn?', options: ['The model gets slower over time', 'Each request re-sends the whole conversation as input tokens, including all earlier tool results', 'Tools are billed per tool call', 'The API charges a per-turn fee'], answer: 1, explain: 'The model is stateless, so every call includes the full transcript. Total input tokens grow roughly quadratically with the number of turns. The levers are prompt caching, compaction (summarizing old turns) and trimming big tool results.' },
    { kind: 'concept', q: 'Your tool takes 2 s. The model requests 5 independent tool calls in one turn. What is the best approach?', options: ['Run them one after another to keep the order', 'Run them concurrently (<code>TaskGroup</code> or <code>gather</code>), then return all 5 results in one user message, in any order, each with its id', 'Return only the first result', 'Ask the model to make one tool call per turn'], answer: 1, explain: 'Independent tool calls can run concurrently: about 2 s instead of 10 s. Each result carries its <code>tool_use_id</code>, so matching does not depend on order. Keeping block order is still tidy.' }
  ],
  interview: [
    { lvl: 'core', q: 'Walk me through the agent loop with the Messages API.', a: '<ol><li>Send <code>messages</code> and <code>tools</code> (and optionally <code>system</code>) to <code>client.messages.create</code>.</li><li>If <code>stop_reason == "tool_use"</code>, append the assistant <code>content</code> unchanged. Run each <code>tool_use</code> block (<code>id</code>, <code>name</code>, <code>input</code>). Append one user message with a <code>tool_result</code> per id.</li><li>Call again. Stop on <code>end_turn</code>, or when a guard (turns, tokens, time) trips.</li></ol><p>The conversation list is the entire state.</p>', fu: 'What other stop reasons do you handle?' },
    { lvl: 'core', q: 'What goes into a good tool definition?', a: '<ul><li>A clear, specific <code>name</code>.</li><li>A <code>description</code> that says what the tool does, when to use it, what it returns and its limits.</li><li>A tight <code>input_schema</code>: types, <code>enum</code>, <code>required</code>, a description per field, <code>additionalProperties: false</code>.</li><li>Short, structured output. Trim huge payloads and paginate.</li><li>A few tools that don’t overlap.</li></ul>' },
    { lvl: 'core', q: 'How should tool errors be handled?', a: '<p>Return them to the model as a <code>tool_result</code> with <code>is_error: true</code> and a useful message, e.g. “order A17 not found; ids look like A123”. The model can then retry with corrected input or tell the user. Raise exceptions only for failures the loop itself can’t continue from, such as broken auth or an exhausted budget.</p>' },
    { lvl: 'core', q: 'What is parallel tool use, and how do you implement it?', a: '<p>The model may return several <code>tool_use</code> blocks in one turn. Run independent ones concurrently with <code>asyncio.TaskGroup</code>, or a thread pool for sync tools. Put a limit on concurrency. Return <b>all</b> results in one user message, each with its <code>tool_use_id</code>. If some tool calls have side effects that must happen in order, run those one after another. To turn parallel tool use off, set <code>disable_parallel_tool_use</code> in <code>tool_choice</code>.</p>' },
    { lvl: 'core', q: 'How do you stop an agent from running forever?', a: '<ul><li>Cap the number of turns.</li><li>Set a token or cost budget, tracked from <code>response.usage</code>.</li><li>Set a wall-clock deadline (<code>asyncio.timeout</code>).</li><li>Detect repetition: the same tool with the same input N times.</li><li>When a guard trips, return a clear partial result and log it. Don’t fail silently.</li></ul>' },
    { lvl: 'deep', q: 'What does <code>tool_choice</code> do?', a: '<ul><li><code>{"type":"auto"}</code> (the default when you pass tools): the model decides.</li><li><code>{"type":"any"}</code>: the model must call some tool.</li><li><code>{"type":"tool","name":"x"}</code>: the model must call tool <code>x</code>. Teams used this for structured extraction.</li><li><code>{"type":"none"}</code>: no tool calls.</li></ul><p>A forced tool call comes without a natural-language preamble. Newer models (e.g. Claude Opus 5.5 and Sonnet 5.5) reject forced <code>any</code> and <code>tool</code> with HTTP 400. On those, use <code>auto</code> with <code>strict: true</code> and name the tool in the prompt. For plain JSON output, use structured outputs instead.</p>' },
    { lvl: 'deep', q: 'Client tools vs server tools?', a: '<p><b>Client tools</b> are yours: the API returns <code>tool_use</code>, and your code runs the tool. <b>Server tools</b> (e.g. web search, code execution) run on Anthropic’s side. Their results appear in the response as their own block types. A long server-side run may return <code>stop_reason: "pause_turn"</code>. You continue it by sending the conversation back. The Model Context Protocol (MCP) is a standard way to expose tools from separate servers. It does not replace the loop.</p>' },
    { lvl: 'deep', q: 'How does the loop interact with streaming?', a: '<p><code>client.messages.stream(...)</code> delivers text in small pieces (deltas) as the model generates it. <code>tool_use</code> input arrives as partial JSON deltas (<code>input_json_delta</code>). The input is complete only at <code>content_block_stop</code>. Run a tool only after its block, or the whole message, is complete. <code>stream.get_final_message()</code> returns the same object as a non-streaming call, so the loop logic stays the same.</p>' },
    { lvl: 'deep', q: 'Why is cost roughly quadratic in turns, and what do you do about it?', a: '<p>Each call re-sends everything so far. Total input tokens ≈ the sum of all transcript lengths, which grows with the square of the turn count. Mitigations:</p><ul><li><b>Prompt caching</b>: cache the system prompt, tools and stable prefix with <code>cache_control</code>.</li><li>Trim or summarize large tool results.</li><li>Replace old turns with a summary (compaction).</li><li>Cap turns.</li><li>Route easy steps to a smaller model (<code>claude-haiku-5-5</code>).</li></ul>' },
    { lvl: 'deep', q: 'Is the agent loop a good fit for every LLM feature?', a: '<p>No. If you know the steps in advance, use a fixed <b>workflow</b>: a prompt chain, routing, or map-reduce. A workflow is cheaper, faster and easier to test. Use the open-ended loop when the number and order of steps depend on what the model discovers. Many production “agents” are workflows with one small loop inside.</p>' }
  ],
  code: [
    { title: 'Production-shaped loop (anthropic SDK)', lang: 'python', code: `import asyncio, json, logging
import anthropic

log = logging.getLogger("agent")
client = anthropic.AsyncAnthropic()

TOOLS = [{
    "name": "get_order",
    "description": "Look up one order by id (format A123). Returns status, total, items.",
    "input_schema": {"type": "object", "additionalProperties": False,
                     "properties": {"order_id": {"type": "string", "pattern": "^A[0-9]+$"}},
                     "required": ["order_id"]},
}]
IMPL = {"get_order": get_order}            # async functions

async def run_tool(block) -> dict:
    try:
        out = await asyncio.wait_for(IMPL[block.name](**block.input), timeout=15)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(out)[:20_000]}
    except Exception as e:                                       # back to the model
        log.warning("tool %s failed: %r", block.name, e)
        return {"type": "tool_result", "tool_use_id": block.id, "is_error": True, "content": str(e)}

async def run_agent(question: str, max_turns: int = 12, token_budget: int = 200_000) -> str:
    messages = [{"role": "user", "content": question}]
    used = 0
    for _ in range(max_turns):
        resp = await client.messages.create(
            model="claude-sonnet-5-5", max_tokens=2048,   # model IDs change over time
            system="You are a support agent. Use tools; never guess order data.",
            tools=TOOLS, messages=messages)
        used += resp.usage.input_tokens + resp.usage.output_tokens
        messages.append({"role": "assistant", "content": resp.content})
        if resp.stop_reason == "end_turn":
            return "".join(b.text for b in resp.content if b.type == "text")
        if resp.stop_reason != "tool_use":
            raise RuntimeError(f"unexpected stop_reason {resp.stop_reason}")
        if used > token_budget:
            raise RuntimeError("token budget exhausted")
        calls = [b for b in resp.content if b.type == "tool_use"]
        async with asyncio.TaskGroup() as tg:                  # parallel tool calls
            tasks = [tg.create_task(run_tool(b)) for b in calls]
        messages.append({"role": "user", "content": [t.result() for t in tasks]})
    raise RuntimeError(f"no answer after {max_turns} turns")`, note: 'Every id gets a result, and errors go back to the model. Three guards bound the run: turns, tokens and a per-tool timeout.' },
    { title: 'Typed tools with Pydantic', lang: 'python', code: `from pydantic import BaseModel, Field, ValidationError

class GetOrder(BaseModel):
    """Look up one order by id. Returns status, total and items."""
    order_id: str = Field(pattern=r"^A\\d+$", description="Order id like A123")

def tool_spec(model: type[BaseModel]) -> dict:
    return {"name": model.__name__, "description": model.__doc__,
            "input_schema": model.model_json_schema()}

def parse(block, model: type[BaseModel]):
    try:
        return model.model_validate(block.input), None
    except ValidationError as e:
        return None, {"type": "tool_result", "tool_use_id": block.id, "is_error": True,
                      "content": e.json(include_url=False)}`, note: 'One Pydantic class gives you the JSON Schema for the model and validation for the input.' }
  ]
});
