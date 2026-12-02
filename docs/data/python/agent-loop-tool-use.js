IA.register({
  track: 'python',
  slug: 'agent-loop-tool-use',
  title: 'The agent loop & tool use',
  tagline: 'An “agent” is a <b>while loop</b> around a model call. You describe tools with <b>JSON Schema</b>; the model answers with <code>tool_use</code> blocks instead of text; <b>your code</b> runs the tools and sends back <code>tool_result</code> blocks; repeat until <code>stop_reason</code> is <code>"end_turn"</code>. Everything else (guards, parallel calls, error handling) is plumbing around that loop.',
  tldr: {
    problem: 'Teams reach for a framework before they understand the 30 lines underneath it, then can’t explain why the agent loops forever, why the API rejects the second request with “tool_use ids were found without tool_result blocks”, or why one failing tool crashes the whole run.',
    model: 'The model never executes anything. It <b>requests</b> calls: each <code>tool_use</code> block has an <code>id</code>, a tool <code>name</code> and an <code>input</code> object matching your schema. You append the assistant message as-is, run every requested tool, and reply with <b>one user message</b> holding a <code>tool_result</code> per <code>tool_use_id</code>. The conversation is the state; the model is stateless.',
    hook: '“Who decides when the agent stops?” The model, by returning <code>stop_reason: "end_turn"</code> instead of <code>"tool_use"</code>. And you, with a <b>max-iteration guard</b>, a token budget and a deadline, because the model’s judgement is not a termination proof.',
    facts: [
      { v: '4 roles', l: 'of blocks in the loop: <code>text</code> and <code>tool_use</code> from the assistant; <code>tool_result</code> (and text) from the user side' },
      { v: '1 msg', l: 'all <code>tool_result</code>s for one assistant turn go back in a <b>single</b> user message, results first, each matching a <code>tool_use_id</code>' },
      { v: 'N calls', l: 'one assistant turn may contain several <code>tool_use</code> blocks: parallel tool use. Run them concurrently if they are independent' }
    ]
  },
  intro: {
    what: 'A chat model only produces text. To let it <b>do</b> things (look up an order, query a database, send an email) you give it a list of <b>tools</b>: a name, a description and a JSON Schema for the arguments. When the model decides a tool would help, it stops and returns a structured request instead of an answer. Your program runs the real function, hands back the result, and calls the model again. That cycle is the <b>agent loop</b>.',
    analogy: { icon: '🧑‍🍳', title: 'A head chef who never touches the stove', text: 'The head chef (model) reads the order and shouts requests: “two onions diced, check the fridge for cream”. Line cooks (your tool functions) do the work and shout back results, including “we’re out of cream”. The chef keeps calling for steps until they say “plate it” (end_turn). The kitchen manager (your loop) makes sure nobody shouts for more than 20 steps and that every request gets an answer.' },
    widget: 'agent-loop-tool-use-intro',
    steps: [
      { t: 'Describe a tool', d: 'Name, description (the model reads it), and a JSON Schema for <code>input</code>.', code: `tools = [{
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
    model="claude-sonnet-5-5", max_tokens=1024,
    tools=tools, messages=[{"role": "user", "content": "Where is order A17?"}],
)` },
      { t: 'Read stop_reason', d: '<code>"tool_use"</code> means “run these and come back”. <code>"end_turn"</code> means the answer is final.', code: `if resp.stop_reason == "tool_use":
    calls = [b for b in resp.content if b.type == "tool_use"]` },
      { t: 'Run tools, send tool_result', d: 'Append the assistant turn unchanged, then one user message with a result per call.', code: `messages.append({"role": "assistant", "content": resp.content})
messages.append({"role": "user", "content": [
    {"type": "tool_result", "tool_use_id": c.id, "content": run(c.name, c.input)}
    for c in calls
]})` },
      { t: 'Repeat, with a guard', d: 'Loop until <code>end_turn</code>, but never more than N iterations.' }
    ],
    terms: [
      ['tool schema', 'A JSON Schema (<code>input_schema</code>) describing a tool’s arguments. The model fills it in.'],
      ['tool_use block', 'Assistant output: <code>{"type":"tool_use","id","name","input"}</code>. A request, not an execution.'],
      ['tool_result block', 'Your reply: <code>{"type":"tool_result","tool_use_id","content","is_error"?}</code>, sent in a user message.'],
      ['stop_reason', 'Why the model stopped: <code>end_turn</code>, <code>tool_use</code>, <code>max_tokens</code>, <code>stop_sequence</code>, <code>pause_turn</code>, <code>refusal</code>.'],
      ['parallel tool use', 'Several <code>tool_use</code> blocks in one assistant turn. All results go back together.'],
      ['max-iteration guard', 'A hard cap on loop turns so a confused model cannot spin forever (and spend forever).']
    ]
  },
  visual: {
    title: 'One question, traced through the loop',
    caption: 'Pick a run and press <b>Play</b> or <b>Step</b>. Watch the message list grow: user → assistant(<code>tool_use</code>) → user(<code>tool_result</code>) → … until <code>end_turn</code>. Try the parallel run, the failing tool and the runaway model that trips the iteration guard.'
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
      { label: 'Parallel tool calls + errors', code: `import asyncio, json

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
print(messages[-1]["content"][0]["text"])`, note: 'The playground runs inside an event loop, so this uses top-level <code>await</code>. Results keep the order of the <code>tool_use</code> blocks.' },
      { label: 'Runaway model vs the guard', code: `def create(messages):          # a model that never stops asking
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
    print(inp, "->", "ok" if not errs else "tool_result is_error: " + "; ".join(errs))`, note: 'Models usually follow the schema, but not always. Validate, and send the problem back as an error result so the model can fix its call.' }
    ]
  },
  gotchas: [
    { trap: 'Not appending the assistant turn before the tool results', code: `resp = client.messages.create(...)
messages.append({"role": "user", "content": tool_results})   # assistant turn missing`, why: 'Every <code>tool_result</code> must reference a <code>tool_use</code> in the <b>immediately preceding</b> assistant message. Drop that message (or rebuild it with only the text) and the API returns 400.', fix: 'Append <code>resp.content</code> unchanged as the assistant message, including text, thinking and every <code>tool_use</code> block, then the user message with results.' },
    { trap: 'One tool_result per message for parallel calls', code: `for c in calls:
    messages.append({"role": "user", "content": [result_for(c)]})   # 3 user messages`, why: 'Results for one assistant turn belong in <b>one</b> user message. Splitting them breaks the turn structure and teaches the model to stop calling tools in parallel.', fix: 'Collect all results, put them in one <code>content</code> list, <code>tool_result</code> blocks first, any extra text after them.' },
    { trap: 'Raising instead of returning a tool error', code: `def run(call):
    return TOOLS[call.name](**call.input)   # KeyError kills the whole agent run`, why: 'A bad argument or a 404 from a downstream API is <b>information for the model</b>. Crashing loses the run; silently returning “ok” makes it hallucinate.', fix: 'Catch expected failures and return <code>{"type":"tool_result","tool_use_id":id,"content":"order not found","is_error":true}</code>. The model usually retries with corrected input or explains the failure.' },
    { trap: 'No iteration, token or time guard', code: `while resp.stop_reason == "tool_use":   # trusts the model to stop
    ...`, why: 'Models can loop: re-searching, retrying a failing tool, ping-ponging between two tools. Each turn re-sends the whole conversation, so cost grows roughly quadratically with turns.', fix: 'Cap turns (<code>for turn in range(MAX_TURNS)</code>), track <code>usage.input_tokens + output_tokens</code> against a budget, and wrap the run in a deadline. Return a clear “gave up” result.' },
    { trap: 'Ignoring <code>max_tokens</code> as a stop reason', why: 'If output hits <code>max_tokens</code> mid-<code>tool_use</code>, the block’s input may be incomplete. Treating every non-<code>tool_use</code> stop as “done” returns a truncated answer.', fix: 'Branch explicitly: <code>end_turn</code> → done; <code>tool_use</code> → run tools; <code>max_tokens</code> → raise the limit or ask the model to continue; <code>refusal</code> → handle; <code>pause_turn</code> (server tools) → send the conversation back to continue.' },
    { trap: 'Vague tool descriptions and overlapping tools', code: `{"name": "search", "description": "search"}
{"name": "lookup", "description": "look things up"}`, why: 'The description and schema are the model’s only documentation. Ambiguity leads to wrong tool choice and invented arguments.', fix: 'Say what the tool does, when to use it, what it returns and its limits. Use <code>enum</code>s and <code>required</code>. Fewer, well-separated tools beat many similar ones.' }
  ],
  scenarios: [
    { title: '400 error on the second request of every tool run',
      symptom: 'The first call returns <code>tool_use</code> fine; the follow-up fails with <code>messages.1: tool_use ids were found without tool_result blocks immediately after</code>.',
      diagnose: `# what the code sent
[{"role": "user", ...},
 {"role": "assistant", "content": [text, tool_use(id=toolu_1), tool_use(id=toolu_2)]},
 {"role": "user", "content": [tool_result(toolu_1)]}]          # toolu_2 missing`,
      cause: 'Only the first <code>tool_use</code> block was handled (<code>next(b for b in content ...)</code>). The model had asked for two calls in parallel.',
      fix: 'Iterate over <b>all</b> <code>tool_use</code> blocks and return a result for every id, even if it is an error result.',
      fixCode: `calls = [b for b in resp.content if b.type == "tool_use"]
results = [run_safely(c) for c in calls]        # never skip an id
assert {r["tool_use_id"] for r in results} == {c.id for c in calls}
messages += [{"role": "assistant", "content": resp.content},
             {"role": "user", "content": results}]` },
    { title: 'A support agent costs 40x more on some tickets',
      symptom: 'Median ticket costs 3 cents; a few cost over a dollar and take minutes. Traces show 60+ turns.',
      diagnose: `turn 12: search_kb(q="refund policy")  -> 0 hits
turn 13: search_kb(q="refund policy EU") -> 0 hits
turn 14: search_kb(q="refund policy")  -> 0 hits ...`,
      cause: 'The knowledge-base tool returned an empty string for “no results”, so the model kept rephrasing. There was no turn cap, and every turn re-sent a growing transcript.',
      fix: 'Return an explicit message (“no articles matched; do not retry with synonyms, escalate instead”), add a turn cap and a per-run token budget, and alert on runs that hit them.' },
    { title: 'Tool calls arrive with wrong argument types',
      symptom: 'The <code>refund</code> tool sometimes receives <code>amount: "12.50"</code> (string) or extra fields, and the downstream API rejects them.',
      cause: 'The schema said <code>"amount": {}</code> with no type, and the code passed <code>block.input</code> straight to the API.',
      fix: 'Tighten the schema (types, <code>enum</code>, <code>required</code>, <code>additionalProperties: false</code>), validate input with Pydantic before executing, and return validation errors as <code>is_error</code> results. Where available, strict tool use enforces the schema at generation time.',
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
    { kind: 'predict', q: 'A fake model asks for two tools, then answers. What does this print?', code: `SCRIPT = [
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
print([r["content"] for r in messages[2]["content"]])`, options: ['3<br>[\'5\', \'20\']', '4<br>[\'5\', \'20\']', '5<br>[\'5\']', '4<br>[\'20\']'], answer: 1, run: true, expect: "4\n['5', '20']", explain: 'user → assistant(2× tool_use) → user(2× tool_result, <b>one</b> message) → assistant(end_turn) = 4 messages. <code>messages[2]</code> is the single user message carrying both results in block order.' },
    { kind: 'predict', q: 'The model never stops asking for tools. What does this print?', code: `def model(messages):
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
    print("guard tripped at", turn, "with", len(messages), "messages")`, options: ['finished', 'guard tripped at 3 with 7 messages', 'guard tripped at 2 with 7 messages', 'guard tripped at 2 with 6 messages'], answer: 2, run: true, expect: 'guard tripped at 2 with 7 messages', explain: '<code>for … else</code> runs the <code>else</code> only when the loop wasn’t broken. <code>turn</code> keeps its last value, 2. Messages: 1 initial + 3 × (assistant + user) = 7.' },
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
    print(r["tool_use_id"], r.get("is_error", False), r["content"])`, options: ['t1 False found a<br>t2 True error: not found', 'LookupError: not found', 't1 False found a', 't1 False found a<br>t2 False error: not found'], answer: 0, run: true, expect: 't1 False found a\nt2 True error: not found', explain: 'Expected failures become <code>tool_result</code> blocks with <code>is_error: true</code>. The model sees the error and can correct its input or explain; the run keeps going and every <code>tool_use_id</code> still gets an answer.' },
    { kind: 'concept', q: 'Which <code>stop_reason</code> means “run the requested tools and call me again”?', options: ['<code>end_turn</code>', '<code>tool_use</code>', '<code>stop_sequence</code>', '<code>max_tokens</code>'], answer: 1, explain: '<code>tool_use</code>: the assistant content contains one or more <code>tool_use</code> blocks waiting for results. <code>end_turn</code> is a finished answer; <code>max_tokens</code> means output was cut off.' },
    { kind: 'concept', q: 'Where do <code>tool_result</code> blocks go?', options: ['In an assistant message', 'In a <code>system</code> prompt', 'In the next <b>user</b> message, one result per <code>tool_use_id</code>', 'In a separate <code>tool</code> role message per call'], answer: 2, explain: 'The Messages API has only <code>user</code> and <code>assistant</code> roles in <code>messages</code>. Tool results are content blocks in the user message right after the assistant turn that requested them. (A separate <code>tool</code> role is the OpenAI Chat Completions convention.)' },
    { kind: 'concept', q: 'Why does a long agent run get more expensive per turn?', options: ['The model gets slower over time', 'Each request re-sends the whole conversation, including all earlier tool results, as input tokens', 'Tools are billed per call', 'The API charges a per-turn fee'], answer: 1, explain: 'The model is stateless: every call includes the full transcript. Total input grows roughly quadratically with turns. Prompt caching, compaction and trimming big tool results are the levers.' },
    { kind: 'concept', q: 'Your tool takes 2 s. The model requests 5 independent calls in one turn. Best approach?', options: ['Run them sequentially to keep order', 'Run them concurrently (TaskGroup/gather), then return all 5 results in one user message in any order with their ids', 'Return only the first result', 'Ask the model to call them one per turn'], answer: 1, explain: 'Independent calls can run concurrently: ~2 s instead of 10. Each result carries its <code>tool_use_id</code>, so matching does not depend on order (keeping block order is still tidy).' }
  ],
  interview: [
    { lvl: 'core', q: 'Walk me through the agent loop with the Messages API.', a: '<ol><li>Send <code>messages</code> + <code>tools</code> (+ <code>system</code>) to <code>client.messages.create</code>.</li><li>If <code>stop_reason == "tool_use"</code>: append the assistant <code>content</code> unchanged, execute each <code>tool_use</code> block (<code>id</code>, <code>name</code>, <code>input</code>), append one user message with a <code>tool_result</code> per id.</li><li>Call again. Stop on <code>end_turn</code>, or when a guard (turns, tokens, time) trips.</li></ol><p>The conversation list is the entire state.</p>', fu: 'What other stop reasons do you handle?' },
    { lvl: 'core', q: 'What goes into a good tool definition?', a: '<ul><li>A clear, specific <code>name</code> and a <code>description</code> that says what it does, when to use it, what it returns and its limits.</li><li>A tight <code>input_schema</code>: types, <code>enum</code>, <code>required</code>, descriptions per field, <code>additionalProperties: false</code>.</li><li>Concise, structured output (trim huge payloads; paginate).</li><li>Few, non-overlapping tools.</li></ul>' },
    { lvl: 'core', q: 'How should tool errors be handled?', a: '<p>Return them to the model as a <code>tool_result</code> with <code>is_error: true</code> and a useful message (“order A17 not found; ids look like A123”). The model can retry with corrected input or tell the user. Reserve exceptions for failures the loop itself can’t continue from (auth broken, budget exhausted).</p>' },
    { lvl: 'core', q: 'What is parallel tool use, and how do you implement it?', a: '<p>The model may return several <code>tool_use</code> blocks in one turn. Run independent ones concurrently (<code>asyncio.TaskGroup</code> or a thread pool for sync tools), bound concurrency, and return <b>all</b> results in one user message, each with its <code>tool_use_id</code>. If calls have side effects that must be ordered, run those sequentially. <code>tool_choice</code> with <code>disable_parallel_tool_use</code> turns it off.</p>' },
    { lvl: 'core', q: 'How do you stop an agent from running forever?', a: '<ul><li>Max turns.</li><li>Token/cost budget from <code>response.usage</code>.</li><li>Wall-clock deadline (<code>asyncio.timeout</code>).</li><li>Detect repetition (same tool + same input N times).</li><li>Return a clear partial result and log it, rather than raising silently.</li></ul>' },
    { lvl: 'deep', q: 'What does <code>tool_choice</code> do?', a: '<p><code>{"type":"auto"}</code> (default when tools are given): the model decides. <code>{"type":"any"}</code>: must call some tool. <code>{"type":"tool","name":"x"}</code>: must call that tool (handy for structured extraction). <code>{"type":"none"}</code>: no tools. Forcing a tool means the model won’t emit a natural-language preamble first.</p>' },
    { lvl: 'deep', q: 'Client tools vs server tools?', a: '<p><b>Client tools</b> are yours: the API returns <code>tool_use</code>, you execute. <b>Server tools</b> (e.g. web search, code execution) run on Anthropic’s side; results appear in the response as their own block types, and a long server-side run may return <code>stop_reason: "pause_turn"</code>, which you continue by sending the conversation back. MCP is a protocol for exposing tools from separate servers; your client still drives the loop.</p>' },
    { lvl: 'deep', q: 'How does the loop interact with streaming?', a: '<p>With <code>client.messages.stream(...)</code> you receive text deltas as they are generated; <code>tool_use</code> input arrives as partial JSON deltas (<code>input_json_delta</code>) that are only complete at <code>content_block_stop</code>. Execute tools only after the block (or the message) is complete. <code>stream.get_final_message()</code> gives the same object as a non-streaming call, so the loop logic is unchanged.</p>' },
    { lvl: 'deep', q: 'Why is cost roughly quadratic in turns, and what do you do about it?', a: '<p>Each call re-sends everything so far, so total input tokens ≈ sum of transcript lengths. Mitigations: <b>prompt caching</b> (cache the system prompt, tools and stable prefix with <code>cache_control</code>), trimming or summarising large tool results, compaction of old turns, capping turns, and routing easy steps to a smaller model (<code>claude-haiku-5-5</code>).</p>' },
    { lvl: 'deep', q: 'Is the agent loop a good fit for every LLM feature?', a: '<p>No. If the steps are known in advance, a fixed <b>workflow</b> (prompt chain, routing, map-reduce) is cheaper, faster and easier to test. Use the open-ended loop when the number and order of steps depend on what the model discovers. Many production “agents” are workflows with one small loop inside.</p>' }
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
            model="claude-sonnet-5-5", max_tokens=2048,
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
    raise RuntimeError(f"no answer after {max_turns} turns")`, note: 'Every id gets a result, errors go back to the model, and three guards (turns, tokens, per-tool timeout) bound the run.' },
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
                      "content": e.json(include_url=False)}`, note: 'One class gives you the JSON Schema for the model and validation for the input.' }
  ]
});
