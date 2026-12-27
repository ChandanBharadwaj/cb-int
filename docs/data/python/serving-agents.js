IA.register({
  track: 'python',
  slug: 'serving-agents',
  title: 'Serving agents in production',
  tagline: 'An agent run is a <b>long, expensive request that often fails</b>. It lasts seconds to minutes, makes many model and tool calls, and hits rate limits on every hop. <ul><li>Serve short runs by <b>streaming</b> them over Server-Sent Events (SSE) from FastAPI.</li><li>Turn long runs into <b>background jobs</b>: a queue, a worker and resumable state.</li><li>Make tools <b>idempotent</b>, so retries are safe.</li><li>Put <b>timeouts</b> on everything, and back off on <code>429</code> and <code>529</code>.</li><li>Use <b>prompt caching</b>, and enforce <b>cost and latency budgets</b> per run and per tenant.</li></ul>',
  tldr: {
    problem: 'The demo endpoint <code>POST /chat</code> awaits a 90-second agent run. It works on a laptop. In production, it hits the load balancer’s 60 s idle timeout. Users click retry and get charged twice. One tenant’s batch job uses up the organization’s rate limit for everyone. The monthly bill surprises finance.',
    model: 'Classify runs by duration.<ul><li><b>Interactive</b> (under ~30–60 s): the loop runs inside the request, with a deadline. Stream events (tokens, tool status) over SSE as it runs.</li><li><b>Long</b>: return <code>202</code> and a job id. A worker runs the loop and saves a checkpoint after each step. Clients stream or poll the progress.</li></ul>Around both, add:<ul><li>Timeouts on each call.</li><li>Retries with exponential backoff and jitter, for retryable errors only.</li><li>Idempotency keys on tools with side effects.</li><li>Budgets (turns, tokens, dollars, seconds) checked inside the loop.</li></ul>',
    hook: '“The user refreshed the page mid-run: what happens?” If the run streams inside the request, it may be cancelled or left running with nobody listening. If it is a job, it keeps going. The client reconnects with the job id (and <code>Last-Event-ID</code>) and resumes the stream.',
    facts: [
      { v: '429 / 529', l: '<code>429</code> means rate limited (respect <code>retry-after</code>). <code>529</code> means the API is overloaded. Both are retryable with backoff. The SDK retries them automatically (<code>max_retries</code>, default 2)' },
      { v: '≤10%', l: 'the price of cache reads relative to normal input tokens with Anthropic prompt caching: 10% on older models, 5% or less on current ones such as Sonnet 5.5. Cache writes cost more. Cache the stable prefix: tools and system prompt' },
      { v: 'text/event-stream', l: 'the SSE content type: one long HTTP response of <code>data: …\\n\\n</code> frames. It works through most proxies if you turn off buffering (<code>X-Accel-Buffering: no</code>)' }
    ]
  },
  intro: {
    what: 'Putting an agent behind an API means dealing with time. Each model call takes seconds, tools call other services, and a run may take minutes. Users need feedback while they wait (<b>streaming</b>). Runs must survive restarts and disconnects (<b>background jobs</b>). Every external call can fail or be throttled (<b>timeouts, retries, backoff</b>). Every token costs money, so you also need <b>budgets</b> and <b>per-tenant limits</b>. For runs that wait for a person, see <a href="../agents/agent-durable-approval.html">Long-running runs &amp; human approval</a>. For traces and cost, see <a href="../agents/agent-observability-cost.html">Observability, latency &amp; cost</a>.',
    analogy: { icon: '🍕', title: 'Pizza delivery tracking', text: 'You wait at the counter for a quick coffee (a streamed request). A pizza order gets an order number (job id). You can close the app and reopen it later to see “in the oven”, then “out for delivery” (resumable progress). If the oven is full, the shop tells you to come back later (429 + retry-after), so customers don’t all shout at the cook. And the order number means clicking “order” twice doesn’t bake two pizzas (idempotency key).' },
    widget: 'serving-agents-intro',
    steps: [
      { t: 'Stream with SSE', d: 'A FastAPI <code>StreamingResponse</code> yields <code>data:</code> frames as the loop produces events.', code: `@app.post("/chat")
async def chat(req: ChatIn):
    return StreamingResponse(events(req), media_type="text/event-stream")` },
      { t: 'Background job for long runs', d: 'Return <code>202 Accepted</code> and a job id. A worker runs the loop and stores progress.' },
      { t: 'Timeouts everywhere', d: 'Set one per model call, one per tool call, and an overall deadline for the run.', code: `async with asyncio.timeout(120):
    answer = await run_agent(question)` },
      { t: 'Retry with backoff', d: 'On 429, 529, 5xx and timeouts, retry with capped exponential backoff and jitter. Honor <code>retry-after</code>.' },
      { t: 'Budgets & caching', d: 'Cap turns, tokens and cost per run and per tenant. Cache the stable prompt prefix.' }
    ],
    terms: [
      ['SSE', 'Server-Sent Events: a one-way stream of text events over a normal HTTP response.'],
      ['background job', 'Work handed to a queue and run by a worker process, outside the request.'],
      ['idempotency key', 'A unique id for an operation. Repeating the operation with the same key has no extra effect.'],
      ['exponential backoff', 'Wait 1, 2, 4, 8… seconds between retries, plus random jitter. This gives an overloaded service time to recover.'],
      ['prompt caching', 'The API reuses the processed prefix of a prompt across requests. Cached input is cheaper and faster.'],
      ['budget', 'A hard limit on a run’s turns, tokens, cost or time, enforced in the loop.']
    ]
  },
  visual: {
    title: 'One request, on a timeline',
    caption: 'Pick a case and press <b>Play</b>. The lanes show the client, your FastAPI worker, the model API and a tool. Watch tokens stream over SSE and a tool call run. A <code>429</code> is answered with backoff, and a slow tool hits its timeout. A long run moves to a background job, and the client re-attaches to it.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'SSE frames from a mocked agent', code: `import asyncio, json

async def fake_agent(question):
    yield {"type": "status", "text": "thinking"}
    for tok in ["Order ", "A17 ", "is "]:
        await asyncio.sleep(0.05); yield {"type": "token", "text": tok}
    yield {"type": "tool", "name": "get_order", "state": "running"}
    await asyncio.sleep(0.1)
    yield {"type": "tool", "name": "get_order", "state": "done"}
    for tok in ["shipped", "."]:
        await asyncio.sleep(0.05); yield {"type": "token", "text": tok}

async def sse(question):
    i = 0
    async for ev in fake_agent(question):
        i += 1
        yield f"id: {i}\\nevent: {ev['type']}\\ndata: {json.dumps(ev)}\\n\\n"
    yield "event: done\\ndata: {}\\n\\n"

async for frame in sse("where is A17?"):
    print(frame, end="")`, note: 'In FastAPI: <code>return StreamingResponse(sse(q), media_type="text/event-stream")</code>. The <code>id:</code> field lets a reconnecting browser send <code>Last-Event-ID</code>.' },
      { label: 'Retry with backoff on 429/529', code: `import asyncio, random

random.seed(3)
class APIStatusError(Exception):
    def __init__(self, status, retry_after=None):
        self.status, self.retry_after = status, retry_after

calls = 0
async def fake_create():
    global calls
    calls += 1
    if calls == 1: raise APIStatusError(429, retry_after=0.3)
    if calls == 2: raise APIStatusError(529)
    if calls == 3: raise APIStatusError(500)
    return "ok"

RETRYABLE = {408, 409, 429, 500, 502, 503, 504, 529}
async def with_backoff(fn, attempts=5, base=0.1, cap=2.0):
    for i in range(attempts):
        try:
            return await fn()
        except APIStatusError as e:
            if e.status not in RETRYABLE or i == attempts - 1:
                raise
            delay = e.retry_after or min(cap, base * 2 ** i) * random.uniform(0.5, 1.5)
            print(f"attempt {i + 1}: HTTP {e.status} -> sleep {delay:.2f}s")
            await asyncio.sleep(delay)

print(await with_backoff(fake_create), "after", calls, "calls")`, note: 'The <code>anthropic</code> SDK already retries connection errors, 408, 409, 429 and 5xx (<code>max_retries=2</code> by default). Add your own policy on top only where you need more control.' },
      { label: 'Idempotent tool with a key', code: `import hashlib, json

PAYMENTS = []                 # the side effect
IDEMPOTENCY = {}              # key -> stored result (a DB table with a unique index)

def refund(order_id, amount, key):
    if key in IDEMPOTENCY:
        return {**IDEMPOTENCY[key], "replayed": True}
    PAYMENTS.append((order_id, amount))
    IDEMPOTENCY[key] = {"refund_id": f"r{len(PAYMENTS)}", "amount": amount}
    return IDEMPOTENCY[key]

def key_for(run_id, tool_use_id):
    return hashlib.sha256(f"{run_id}:{tool_use_id}".encode()).hexdigest()[:12]

k = key_for("run-7", "toolu_01")
print(refund("A17", 42.5, k))
print(refund("A17", 42.5, k))      # worker crashed and the step was retried
print("payments made:", len(PAYMENTS))`, note: 'Build the key from values that stay the same across retries: the run id plus the model’s <code>tool_use_id</code>, saved with the step.' },
      { label: 'Deadlines & budgets in the loop', code: `import asyncio

PRICE_IN, PRICE_OUT = 3 / 1e6, 15 / 1e6          # example $/token; check current pricing
async def fake_model(turn):
    await asyncio.sleep(0.05)
    return {"stop_reason": "tool_use" if turn < 9 else "end_turn",
            "usage": {"input_tokens": 4000 + 3000 * turn, "output_tokens": 300}}

async def slow_tool(turn):
    await asyncio.sleep(0.5 if turn == 2 else 0.02)
    return "result"

async def run(max_cost=0.15, tool_timeout=0.2):
    cost = 0.0
    for turn in range(20):
        r = await fake_model(turn)
        cost += r["usage"]["input_tokens"] * PRICE_IN + r["usage"]["output_tokens"] * PRICE_OUT
        if r["stop_reason"] == "end_turn":
            return f"done in {turn + 1} turns, \${cost:.3f}"
        if cost > max_cost:
            return f"stopped: budget \${max_cost} exceeded at turn {turn} (\${cost:.3f})"
        try:
            async with asyncio.timeout(tool_timeout):
                await slow_tool(turn)
        except TimeoutError:
            print(f"turn {turn}: tool timed out -> is_error result sent to model")

async with asyncio.timeout(5):                  # overall run deadline
    print(await run())`, note: 'Input cost rises every turn, because the whole conversation is re-sent. That is why budgets usually trip late in a run.' }
    ]
  },
  gotchas: [
    { trap: 'Awaiting a whole agent run inside one plain HTTP request', code: `@app.post("/research")
async def research(q: Q):
    return {"answer": await run_agent(q.text)}   # 30 s… 4 min`, why: '<ul><li>Load balancers and proxies cut idle connections, often after 60 s.</li><li>Clients time out and retry.</li><li>Deploys kill in-flight runs.</li><li>The user sees a spinner with no progress.</li></ul>', fix: 'For interactive runs, stream progress over SSE, with a server-side deadline. For long runs, enqueue a job and return <code>202</code> with a job id. The client then streams or polls the job’s events.' },
    { trap: 'Retrying everything, immediately', code: `for _ in range(10):
    try: return await client.messages.create(...)
    except Exception: pass                      # tight loop, 400s retried too`, why: 'Immediate retries add load to an overloaded service (a retry storm). Retrying a <code>400</code> (bad request) can never succeed. Retrying tool calls that are not idempotent repeats their side effects.', fix: '<ul><li>Retry only retryable failures: timeouts, connection errors, 408, 409, 429, 5xx and 529.</li><li>Use capped exponential backoff with jitter.</li><li>Honor <code>retry-after</code>.</li><li>Set a total retry budget.</li></ul>' },
    { trap: 'Tools with side effects but no idempotency', why: 'Say the payment API call succeeds, and then the worker crashes before saving the step. On resume, the step runs again, and the customer gets two refunds.', fix: 'Pass an idempotency key built from <code>run_id + tool_use_id</code> to the downstream API. (Or dedupe in your DB with a unique index.) Save the tool result right after the tool call.' },
    { trap: 'No per-tenant limits', why: 'All tenants share your organization’s API rate limit and budget. One tenant’s batch of 5,000 runs starves everyone else and drives up cost.', fix: '<ul><li>Per-tenant concurrency caps (semaphores or queue partitions).</li><li>Token-bucket rate limits.</li><li>Daily spend caps.</li><li>Separate priority lanes for interactive and batch traffic.</li></ul>' },
    { trap: 'Breaking the prompt cache', code: `system = f"Today is {datetime.now()}. You are a helpful agent..."   # changes every call`, why: 'The cache matches an exact prefix. A timestamp, request id or reordered tool list at the start makes every request miss the cache. You then pay full price for the same 8k tokens every turn.', fix: 'Put stable content first (tools, system prompt, long documents), with <code>cache_control</code> breakpoints. Put changing parts (date, user message) after them. Check <code>usage.cache_read_input_tokens</code> to confirm hits.' },
    { trap: 'SSE buffered by a proxy', why: 'Nginx and some gateways buffer responses. The “streamed” tokens then arrive all at once at the end. Compression middleware can do the same.', fix: '<ul><li>Send <code>Cache-Control: no-cache</code> and <code>X-Accel-Buffering: no</code>.</li><li>Exclude <code>text/event-stream</code> from GZip.</li><li>Send periodic comment heartbeats (<code>: ping</code>) to keep idle connections open.</li></ul>' }
  ],
  scenarios: [
    { title: 'Users charged twice after “network error, please retry”',
      symptom: 'The refund agent sometimes issues duplicate refunds. Both match one user request.',
      diagnose: `run 81f2 step 4 tool refund(A17, 42.50) -> payments 200 OK
worker OOM-killed before checkpoint
run 81f2 resumed from step 3 -> step 4 tool refund(A17, 42.50) -> payments 200 OK`,
      cause: 'The refund succeeded, but the worker was killed for running out of memory (OOM) before it saved the step. The resumed run called the tool again. No idempotency key reached the payments API.',
      fix: '<ul><li>Send <code>Idempotency-Key: sha256(run_id:tool_use_id)</code> to the payments API.</li><li>Store each tool result right after the tool call.</li><li>Make the resume path reuse stored results.</li></ul>',
      fixCode: `async def exec_tool(run, block):
    if (saved := await store.get_result(run.id, block.id)):
        return saved                                    # replay, don't re-execute
    key = hashlib.sha256(f"{run.id}:{block.id}".encode()).hexdigest()
    out = await IMPL[block.name](**block.input, idempotency_key=key)
    await store.save_result(run.id, block.id, out)
    return out` },
    { title: 'Everything slows down at 9:00 every Monday',
      symptom: 'Interactive chat latency spikes, and 429s appear, exactly when one tenant’s weekly report batch starts.',
      cause: 'Batch and interactive runs share one worker pool and the organization-wide rate limit. The batch fans out hundreds of concurrent runs.',
      fix: '<ul><li>Separate queues: interactive (high priority, small concurrency per tenant) and batch (low priority, capped).</li><li>A token bucket per tenant.</li><li>The Message Batches API for bulk offline work.</li><li>Backoff with jitter on 429.</li></ul>' },
    { title: 'Streaming works locally, not in production',
      symptom: 'Locally, tokens appear live. Behind the ingress, the answer appears all at once after 20 s. Some long runs end with a 504.',
      cause: 'The ingress buffered responses, and GZip middleware compressed the stream. A 60 s idle timeout also cut connections during quiet periods in long tool calls.',
      fix: '<ul><li>Turn off buffering for the route.</li><li>Exclude <code>text/event-stream</code> from compression.</li><li>Emit <code>: ping</code> heartbeats every 15 s.</li><li>Move runs longer than a minute to background jobs.</li></ul>',
      fixCode: `return StreamingResponse(gen(), media_type="text/event-stream",
    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Exponential backoff with a cap (no jitter). What does this print?', code: `base, cap = 0.5, 4.0
delays = [min(cap, base * 2 ** attempt) for attempt in range(6)]
print(delays)
print(sum(delays))`, options: ['[0.5, 1.0, 2.0, 4.0, 4.0, 4.0]<br>15.5', '[0.5, 1.0, 2.0, 4.0, 8.0, 16.0]<br>31.5', '[1.0, 2.0, 4.0, 4.0, 4.0, 4.0]<br>19.0', '[0.5, 1.0, 1.5, 2.0, 2.5, 3.0]<br>10.5'], answer: 0, run: true, expect: '[0.5, 1.0, 2.0, 4.0, 4.0, 4.0]\n15.5', explain: 'Delays double from 0.5 and stop at the cap. In practice, multiply each delay by random jitter so many clients don’t retry at the same moment. Stop after a total retry budget.' },
    { kind: 'predict', q: 'A worker retries a step, and the tool uses an idempotency key. What does this print?', code: `done = {}
charges = []

def charge(key, amount):
    if key in done:
        return done[key]
    charges.append(amount)
    done[key] = f"ch_{len(charges)}"
    return done[key]

results = [charge("run1:toolu_a", 10), charge("run1:toolu_a", 10), charge("run1:toolu_b", 5)]
print(results)
print(sum(charges))`, options: ['[\'ch_1\', \'ch_2\', \'ch_3\']<br>25', '[\'ch_1\', \'ch_1\', \'ch_2\']<br>15', '[\'ch_1\', \'ch_1\', \'ch_3\']<br>15', '[\'ch_1\', None, \'ch_2\']<br>15'], answer: 1, run: true, expect: "['ch_1', 'ch_1', 'ch_2']\n15", explain: 'The repeated key returns the stored result without charging again. A different <code>tool_use_id</code> is a different operation, so it runs.' },
    { kind: 'predict', q: 'A per-call timeout inside a loop. What does this print?', code: `import asyncio

async def tool(seconds):
    await asyncio.sleep(seconds)
    return "ok"

async def main():
    out = []
    for s in (0.01, 0.3, 0.02):
        try:
            async with asyncio.timeout(0.1):
                out.append(await tool(s))
        except TimeoutError:
            out.append("timeout")
    print(out)

asyncio.run(main())`, options: ['[\'ok\', \'timeout\', \'ok\']', '[\'ok\']', '[\'ok\', \'timeout\']', 'TimeoutError'], answer: 0, run: true, expect: "['ok', 'timeout', 'ok']", explain: 'Each call gets its own 0.1 s deadline. <code>asyncio.timeout</code> cancels the slow call and raises <code>TimeoutError</code>. The code records it, and the loop continues. In an agent, the timeout becomes an <code>is_error</code> tool result, so the model can adapt.' },
    { kind: 'predict', q: 'SSE framing. How many events does a browser’s <code>EventSource</code> receive from this body?', code: `body = "data: a\\n\\ndata: b\\ndata: c\\n\\n: ping\\n\\ndata: d\\n\\n"
events = []
for block in body.split("\\n\\n"):
    lines = [l[6:] for l in block.split("\\n") if l.startswith("data: ")]
    if lines:
        events.append("\\n".join(lines))
print(len(events), events)`, options: ['3 [\'a\', \'b\\nc\', \'d\']', '4 [\'a\', \'b\', \'c\', \'d\']', '5 [\'a\', \'b\', \'c\', \'ping\', \'d\']', '2 [\'a\', \'d\']'], answer: 0, run: true, expect: "3 ['a', 'b\\nc', 'd']", explain: 'A blank line ends an event. Several <code>data:</code> lines in one event are joined with newlines. Lines that start with <code>:</code> are comments (heartbeats) and produce no event.' },
    { kind: 'concept', q: 'A research run takes 3–8 minutes. What is the best serving design?', options: ['One POST that awaits the result', 'The POST enqueues a job and returns 202 and a job id. A worker runs the job and saves checkpoints. The client streams or polls progress and can reconnect', 'Raise the load balancer timeout to 10 minutes', 'Run it in a FastAPI BackgroundTask in the web process'], answer: 1, explain: 'Long runs need durability and reconnection. <code>BackgroundTasks</code> run in the web process and die with it. A queue and worker with saved state survive deploys and crashes.' },
    { kind: 'concept', q: 'Which change most improves the prompt-cache hit rate?', options: ['Put the current timestamp at the start of the system prompt', 'Keep tools and the system prompt byte-identical and first, with a <code>cache_control</code> breakpoint, and put per-request data after it', 'Shuffle the tool order for fairness', 'Use a new model id each day'], answer: 1, explain: 'The cache matches an exact prefix. Anything that changes before the breakpoint causes a cache miss.' }
  ],
  interview: [
    { lvl: 'core', q: 'How would you expose an agent over HTTP with FastAPI?', a: '<p>For interactive use, <code>POST /chat</code> returns a <code>StreamingResponse</code> with <code>text/event-stream</code>. An async generator runs the loop and yields events: token deltas, tool start and finish, and the final answer. Also:</p><ul><li>Use the async SDK (<code>AsyncAnthropic</code>), so the event loop isn’t blocked.</li><li>Set a run deadline (<code>asyncio.timeout</code>).</li><li>Check for client disconnects (<code>await request.is_disconnected()</code>) and stop spending.</li></ul><p>See <a href="fastapi.html">FastAPI</a> and <a href="asyncio.html">asyncio</a>.</p>' },
    { lvl: 'core', q: 'When do you move a run to a background job?', a: '<p>When the run may exceed proxy or client timeouts (~a minute), must survive deploys, needs human approval mid-run, or is batch work. The design:</p><ol><li><code>POST</code> validates the input, creates a job row, enqueues the job (Redis, Amazon SQS or a Postgres queue), and returns <code>202</code> with the id.</li><li>A worker runs the loop, saves a checkpoint after each step, and appends events to a table or stream.</li><li><code>GET /jobs/{id}/events</code> streams the events and resumes from <code>Last-Event-ID</code>.</li></ol>' },
    { lvl: 'core', q: 'How do you handle rate limits from the model API?', a: '<ul><li>Retry 429, 529 and 5xx with capped exponential backoff and jitter. Honor <code>retry-after</code>.</li><li>Limit concurrency on your side: a semaphore per tenant, plus a global one.</li><li>Watch the rate-limit response headers, and slow down before you hit the limit.</li><li>Separate interactive and batch traffic. Use the Batches API for offline bulk work.</li><li>If acceptable, fall back to a smaller model in degraded mode (e.g. <code>claude-haiku-5-5</code>).</li></ul>' },
    { lvl: 'core', q: 'What makes a tool safe to retry?', a: '<p>Idempotency. Reads are idempotent by nature. Writes take an idempotency key (from <code>run_id + tool_use_id</code>) that the downstream system dedupes on. Upserts and conditional writes also work. Save the result right after the tool call, so a resumed run replays it instead of calling the tool again.</p>' },
    { lvl: 'deep', q: 'How does prompt caching work and how do you structure prompts for it?', a: '<ul><li>Mark cache breakpoints with <code>cache_control: {"type": "ephemeral"}</code> on content blocks.</li><li>The API caches the prefix up to the breakpoint, in the order tools, system, messages.</li><li>The cache has a short time to live (TTL): 5 minutes by default, refreshed on each hit. A 1-hour TTL option exists.</li><li>Cache reads cost much less than normal input; cache writes cost a bit more.</li><li>Keep stable content first and byte-identical. In an agent loop, put a breakpoint near the end of the conversation. Each turn then reuses the previous turn’s prefix.</li><li>Monitor <code>cache_creation_input_tokens</code> and <code>cache_read_input_tokens</code>.</li></ul>' },
    { lvl: 'deep', q: 'How do you enforce cost and latency budgets?', a: '<p><b>Inside the loop</b>: count <code>usage</code> tokens per call and convert them to cost. Stop at max turns, max tokens or max dollars. Set a deadline per run and per call.</p><p><b>Outside the loop</b>:</p><ul><li>Per-tenant daily spend caps and concurrency limits.</li><li>Model routing: a small model for easy steps.</li><li>Prompt caching and trimmed tool output.</li><li>Dashboards for cost per run, with alerts on outliers.</li></ul>' },
    { lvl: 'deep', q: 'What happens when the client disconnects mid-stream?', a: '<p>With SSE inside the request, Starlette cancels the generator task when it notices the disconnect. That cancels the in-flight model call. This saves cost, but the run is lost. If runs must complete, run them as jobs and make the stream only a view of the job. The client reconnects with the job id and <code>Last-Event-ID</code>. Either way, let cancellation propagate: don’t swallow <code>asyncio.CancelledError</code>.</p>' },
    { lvl: 'core', q: 'Which timeouts would you set?', a: '<ul><li>HTTP client connect and read timeouts for the model API. The SDK default is long (10 min), so set your own per use case.</li><li>One per tool call.</li><li>One per run (the overall deadline).</li><li>A queue visibility timeout longer than one step, with heartbeats.</li><li>A proxy idle timeout longer than your SSE heartbeat interval.</li></ul>' },
    { lvl: 'deep', q: 'How do you scale workers for agent jobs?', a: '<ul><li>Agent workers mostly wait on I/O, so one async process can run many concurrent runs, bounded by semaphores.</li><li>Scale horizontally on queue depth and job age.</li><li>Cap concurrency at the provider rate limit; more workers don’t help past it.</li><li>On shutdown, finish or checkpoint the current step.</li><li>Use leases or visibility timeouts, so another worker picks up and resumes a crashed worker’s job.</li></ul>' },
    { lvl: 'core', q: 'What do you log and measure for a served agent?', a: '<p>Per run, log:</p><ul><li>Tenant, model and turns.</li><li>Tokens (including cache reads and writes) and cost.</li><li>Latency: time to first token (TTFT) and total.</li><li>Tool calls and errors, retries and 429s.</li><li>The outcome.</li></ul><p>Traces link the HTTP request, the job, and every model and tool span. Set service-level objectives (SLOs) on TTFT and success rate. Alert on cost per run and error spikes.</p>' }
  ],
  code: [
    { title: 'FastAPI: SSE streaming agent with deadline and disconnect handling', lang: 'python', code: `import asyncio, json
import anthropic
from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

app = FastAPI()
client = anthropic.AsyncAnthropic(max_retries=3, timeout=60)

class ChatIn(BaseModel):
    session_id: str
    message: str

SYSTEM = [{"type": "text", "text": LONG_STABLE_SYSTEM_PROMPT,
           "cache_control": {"type": "ephemeral"}}]          # cached prefix

def sse(event: str, data: dict) -> str:
    return f"event: {event}\\ndata: {json.dumps(data)}\\n\\n"

async def agent_events(req: Request, body: ChatIn):
    messages = await sessions.load(body.session_id) + [{"role": "user", "content": body.message}]
    async with asyncio.timeout(55):                           # under the proxy's 60 s
        for turn in range(8):
            async with client.messages.stream(model="claude-sonnet-5-5", max_tokens=4096,   # includes thinking; model IDs change
                                              system=SYSTEM, tools=TOOLS, messages=messages) as stream:
                async for text in stream.text_stream:
                    yield sse("token", {"text": text})
                    if await req.is_disconnected():
                        return                                 # stop spending
                msg = await stream.get_final_message()
            messages.append({"role": "assistant", "content": msg.content})
            if msg.stop_reason != "tool_use":
                break
            results = []
            for b in (b for b in msg.content if b.type == "tool_use"):
                yield sse("tool", {"name": b.name, "state": "running"})
                results.append(await run_tool_with_timeout(b, seconds=15))
                yield sse("tool", {"name": b.name, "state": "done"})
            messages.append({"role": "user", "content": results})
    await sessions.save(body.session_id, messages)
    yield sse("done", {})

@app.post("/chat")
async def chat(req: Request, body: ChatIn):
    await limiter.check(tenant_of(req))                        # per-tenant rate limit -> 429
    return StreamingResponse(agent_events(req, body), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})`, note: 'This covers the interactive path only. Anything that can exceed the deadline belongs in a job.' },
    { title: 'Long runs as resumable jobs', lang: 'python', code: `@app.post("/research", status_code=202)
async def start(req: Request, body: ResearchIn, idem: str = Header(alias="Idempotency-Key")):
    job = await jobs.get_or_create(idem, tenant=tenant_of(req), payload=body.model_dump())   # from the login, not the body
    if job.created:
        await queue.enqueue("research", job.id)
    return {"job_id": job.id, "events": f"/jobs/{job.id}/events"}

@app.get("/jobs/{job_id}/events")
async def events(req: Request, job_id: str, last_event_id: int = Header(0, alias="Last-Event-ID")):
    await jobs.require_owner(job_id, tenant_of(req))            # another tenant's job: 404
    async def gen():
        async for ev in jobs.tail(job_id, after=last_event_id):      # from a table / Redis stream
            yield f"id: {ev.seq}\\nevent: {ev.type}\\ndata: {ev.json}\\n\\n"
    return StreamingResponse(gen(), media_type="text/event-stream")

# worker process
async def research_worker(job_id: str):
    state = await checkpoints.load(job_id)                    # resume where we stopped
    async with tenant_slots(state.tenant):                     # per-tenant concurrency cap
        while not state.done:
            state = await agent_step(state)                    # one model call + its tools
            await checkpoints.save(job_id, state)
            await jobs.emit(job_id, state.last_event)
            if state.cost_usd > state.budget_usd:
                await jobs.fail(job_id, "budget exceeded"); return`, note: 'The idempotency key on the POST stops double submissions. Checkpoints after each step make the worker resumable.' }
  ]
});
