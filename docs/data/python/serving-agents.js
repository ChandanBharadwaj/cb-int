IA.register({
  track: 'python',
  slug: 'serving-agents',
  title: 'Serving agents in production',
  tagline: 'An agent run is a <b>long, expensive, failure-prone request</b>: seconds to minutes, many model and tool calls, rate limits on every hop. Serve short runs by <b>streaming</b> over SSE from FastAPI; turn long runs into <b>background jobs</b> (queue + worker + resumable state); make tools <b>idempotent</b> so retries are safe; put <b>timeouts</b> on everything; back off on <code>429</code>/<code>529</code>; use <b>prompt caching</b>; and enforce <b>cost and latency budgets</b> per run and per tenant.',
  tldr: {
    problem: 'The demo endpoint <code>POST /chat</code> that awaits a 90-second agent run works on a laptop, then in production hits the load balancer’s 60 s idle timeout, users click retry and get charged twice, one tenant’s batch job exhausts the org rate limit for everyone, and the monthly bill surprises finance.',
    model: 'Classify runs by duration. <b>Interactive</b> (&lt;~30–60 s): stream events (tokens, tool status) over SSE while the loop runs in the request, with a deadline. <b>Long</b>: return <code>202</code> + a job id, run the loop in a worker that checkpoints after each step, and let clients stream or poll progress. Around both: per-call timeouts, retries with exponential backoff + jitter for retryable errors only, idempotency keys on side-effecting tools, and budgets (turns, tokens, dollars, seconds) checked inside the loop.',
    hook: '“The user refreshed the page mid-run: what happens?” With streaming-in-request, the run may be cancelled or orphaned. With a job, it keeps going; the client reconnects with the job id (and <code>Last-Event-ID</code>) and resumes the stream.',
    facts: [
      { v: '429 / 529', l: '<code>429</code> = rate limited (respect <code>retry-after</code>), <code>529</code> = API overloaded. Both retryable with backoff; the SDK retries some automatically (<code>max_retries</code>, default 2)' },
      { v: '~10%', l: 'the price of cached input tokens relative to normal input with Anthropic prompt caching (cache writes cost more). Cache the stable prefix: tools + system prompt' },
      { v: 'text/event-stream', l: 'SSE: one long HTTP response of <code>data: …\\n\\n</code> frames. Works through most proxies; disable buffering (<code>X-Accel-Buffering: no</code>)' }
    ]
  },
  intro: {
    what: 'Putting an agent behind an API means dealing with time. Each model call takes seconds, tools call other services, and a run may take minutes. Users need feedback while they wait (<b>streaming</b>), runs must survive restarts and disconnects (<b>background jobs</b>), and every external call can fail or be throttled (<b>timeouts, retries, backoff</b>). Since every token costs money, you also need <b>budgets</b> and <b>per-tenant limits</b>.',
    analogy: { icon: '🍕', title: 'Pizza delivery tracking', text: 'A quick coffee you wait for at the counter (a streamed request). A pizza order gets an order number (job id) and you can close the app and reopen it later to see “in the oven → out for delivery” (resumable progress). If the oven is full, the shop tells you to come back later (429 + retry-after) instead of everyone shouting at the cook. And the order number makes sure clicking “order” twice doesn’t bake two pizzas (idempotency key).' },
    widget: 'serving-agents-intro',
    steps: [
      { t: 'Stream with SSE', d: 'A FastAPI <code>StreamingResponse</code> yielding <code>data:</code> frames as the loop produces events.', code: `@app.post("/chat")
async def chat(req: ChatIn):
    return StreamingResponse(events(req), media_type="text/event-stream")` },
      { t: 'Background job for long runs', d: '<code>202 Accepted</code> + job id; a worker runs the loop and stores progress.' },
      { t: 'Timeouts everywhere', d: 'Per model call, per tool call, and an overall deadline for the run.', code: `async with asyncio.timeout(120):
    answer = await run_agent(question)` },
      { t: 'Retry with backoff', d: 'On 429/529/5xx and timeouts: exponential backoff with jitter, capped, honouring <code>retry-after</code>.' },
      { t: 'Budgets & caching', d: 'Cap turns, tokens and cost per run and per tenant; cache the stable prompt prefix.' }
    ],
    terms: [
      ['SSE', 'Server-Sent Events: a one-way stream of text events over a normal HTTP response.'],
      ['background job', 'Work handed to a queue and executed by a worker process, outside the request.'],
      ['idempotency key', 'A unique id for an operation so that repeating it has no extra effect.'],
      ['exponential backoff', 'Wait 1, 2, 4, 8… seconds between retries (with random jitter) to let an overloaded service recover.'],
      ['prompt caching', 'Reusing the processed prefix of a prompt across requests; cheaper and faster input.'],
      ['budget', 'A hard limit on a run’s turns, tokens, cost or time, enforced in the loop.']
    ]
  },
  visual: {
    title: 'One request, on a timeline',
    caption: 'Pick a case and press <b>Play</b>. Lanes show the client, your FastAPI worker, the model API and a tool. Watch tokens stream over SSE, a tool call, a <code>429</code> answered with backoff, a slow tool hitting its timeout, and a long run moving to a background job that the client re-attaches to.'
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
    print(frame, end="")`, note: 'In FastAPI: <code>return StreamingResponse(sse(q), media_type="text/event-stream")</code>. The <code>id:</code> lets a reconnecting browser send <code>Last-Event-ID</code>.' },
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

print(await with_backoff(fake_create), "after", calls, "calls")`, note: 'The <code>anthropic</code> SDK already retries connection errors, 408/409/429 and 5xx (<code>max_retries=2</code> by default). Add your own policy on top only where you need more control.' },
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
print("payments made:", len(PAYMENTS))`, note: 'Derive the key from something stable across retries: the run id plus the model’s <code>tool_use_id</code> (persisted with the step).' },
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
    print(await run())`, note: 'Input cost rises every turn because the whole conversation is re-sent; that is why budgets bite late in a run.' }
    ]
  },
  gotchas: [
    { trap: 'Awaiting a whole agent run inside one plain HTTP request', code: `@app.post("/research")
async def research(q: Q):
    return {"answer": await run_agent(q.text)}   # 30 s… 4 min`, why: 'Load balancers and proxies cut idle connections (often 60 s), clients time out and retry, deploys kill in-flight runs, and the user sees a spinner with no progress.', fix: 'Stream progress over SSE for interactive runs, with a server-side deadline. For long runs, enqueue a job, return <code>202</code> with a job id, and stream/poll the job’s events.' },
    { trap: 'Retrying everything, immediately', code: `for _ in range(10):
    try: return await client.messages.create(...)
    except Exception: pass                      # tight loop, 400s retried too`, why: 'Immediate retries amplify overload (a retry storm) and retrying a <code>400</code> (bad request) can never succeed. Retrying non-idempotent tool calls duplicates side effects.', fix: 'Retry only retryable failures (timeouts, connection errors, 408/409/429/5xx/529) with capped exponential backoff and jitter, honour <code>retry-after</code>, and set a total retry budget.' },
    { trap: 'Side-effecting tools without idempotency', why: 'A worker crash after the payment API succeeded but before the step was checkpointed means the step re-runs on resume: two refunds.', fix: 'Pass an idempotency key derived from <code>run_id + tool_use_id</code> to the downstream API (or dedupe in your DB with a unique index), and checkpoint the tool result immediately.' },
    { trap: 'No per-tenant limits', why: 'Your org’s API rate limit and budget are shared. One tenant’s batch of 5,000 runs starves everyone else and drives up cost.', fix: 'Per-tenant concurrency caps (semaphores / queue partitions), token-bucket rate limits, daily spend caps, and priority lanes for interactive traffic vs batch.' },
    { trap: 'Breaking the prompt cache', code: `system = f"Today is {datetime.now()}. You are a helpful agent..."   # changes every call`, why: 'Caching matches an exact prefix. A timestamp, request id or reordered tool list at the start invalidates the cache, so you pay full price for the same 8k tokens every turn.', fix: 'Put stable content first (tools, system prompt, long documents) with <code>cache_control</code> breakpoints; put volatile bits (date, user message) after. Check <code>usage.cache_read_input_tokens</code>.' },
    { trap: 'SSE buffered by a proxy', why: 'Nginx and some gateways buffer responses, so “streamed” tokens arrive all at once at the end. Compression middleware can do the same.', fix: 'Send <code>Cache-Control: no-cache</code> and <code>X-Accel-Buffering: no</code>, exclude <code>text/event-stream</code> from GZip, send periodic comment heartbeats (<code>: ping</code>) to keep idle connections open.' }
  ],
  scenarios: [
    { title: 'Users charged twice after “network error, please retry”',
      symptom: 'Refund agent occasionally issues duplicate refunds. Both match one user request.',
      diagnose: `run 81f2 step 4 tool refund(A17, 42.50) -> payments 200 OK
worker OOM-killed before checkpoint
run 81f2 resumed from step 3 -> step 4 tool refund(A17, 42.50) -> payments 200 OK`,
      cause: 'The refund succeeded, the worker died before saving the step, and the resumed run re-executed the tool. No idempotency key reached the payments API.',
      fix: 'Send <code>Idempotency-Key: sha256(run_id:tool_use_id)</code> to the payments API, store tool results right after execution, and make the resume path re-use stored results.',
      fixCode: `async def exec_tool(run, block):
    if (saved := await store.get_result(run.id, block.id)):
        return saved                                    # replay, don't re-execute
    key = hashlib.sha256(f"{run.id}:{block.id}".encode()).hexdigest()
    out = await IMPL[block.name](**block.input, idempotency_key=key)
    await store.save_result(run.id, block.id, out)
    return out` },
    { title: 'Everything slows down at 9:00 every Monday',
      symptom: 'Interactive chat latency spikes and 429s appear exactly when a tenant’s weekly report batch starts.',
      cause: 'Batch and interactive runs share one worker pool and the org-wide rate limit; the batch fans out hundreds of concurrent runs.',
      fix: 'Separate queues: interactive (high priority, small concurrency per tenant) and batch (low priority, capped). Token-bucket per tenant; use the Message Batches API for bulk offline work; back off on 429 with jitter.' },
    { title: 'Streaming works locally, not in production',
      symptom: 'Locally tokens appear live; behind the ingress the answer appears all at once after 20 s, and some long runs end with a 504.',
      cause: 'Ingress response buffering plus GZip middleware compressing the stream; idle timeout of 60 s killed quiet periods during long tool calls.',
      fix: 'Disable buffering for the route, exclude <code>text/event-stream</code> from compression, emit <code>: ping</code> heartbeats every 15 s, and move runs longer than a minute to background jobs.',
      fixCode: `return StreamingResponse(gen(), media_type="text/event-stream",
    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Exponential backoff with a cap (no jitter). What does this print?', code: `base, cap = 0.5, 4.0
delays = [min(cap, base * 2 ** attempt) for attempt in range(6)]
print(delays)
print(sum(delays))`, options: ['[0.5, 1.0, 2.0, 4.0, 4.0, 4.0]<br>15.5', '[0.5, 1.0, 2.0, 4.0, 8.0, 16.0]<br>31.5', '[1.0, 2.0, 4.0, 4.0, 4.0, 4.0]<br>19.0', '[0.5, 1.0, 1.5, 2.0, 2.5, 3.0]<br>10.5'], answer: 0, run: true, expect: '[0.5, 1.0, 2.0, 4.0, 4.0, 4.0]\n15.5', explain: 'Delays double from 0.5 and stop at the cap. In practice multiply by random jitter so many clients don’t retry in lockstep, and stop after a total retry budget.' },
    { kind: 'predict', q: 'A worker retries a step; the tool uses an idempotency key. What does this print?', code: `done = {}
charges = []

def charge(key, amount):
    if key in done:
        return done[key]
    charges.append(amount)
    done[key] = f"ch_{len(charges)}"
    return done[key]

results = [charge("run1:toolu_a", 10), charge("run1:toolu_a", 10), charge("run1:toolu_b", 5)]
print(results)
print(sum(charges))`, options: ['[\'ch_1\', \'ch_2\', \'ch_3\']<br>25', '[\'ch_1\', \'ch_1\', \'ch_2\']<br>15', '[\'ch_1\', \'ch_1\', \'ch_3\']<br>15', '[\'ch_1\', None, \'ch_2\']<br>15'], answer: 1, run: true, expect: "['ch_1', 'ch_1', 'ch_2']\n15", explain: 'The repeated key returns the stored result without charging again. A different <code>tool_use_id</code> is a different operation and is executed.' },
    { kind: 'predict', q: 'Per-call timeout inside an overall loop. What does this print?', code: `import asyncio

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

asyncio.run(main())`, options: ['[\'ok\', \'timeout\', \'ok\']', '[\'ok\']', '[\'ok\', \'timeout\']', 'TimeoutError'], answer: 0, run: true, expect: "['ok', 'timeout', 'ok']", explain: 'Each call gets its own 0.1 s deadline; the slow one is cancelled and recorded, and the loop continues. In an agent, the timeout becomes an <code>is_error</code> tool_result so the model can adapt.' },
    { kind: 'predict', q: 'SSE framing. How many events does a browser’s <code>EventSource</code> receive from this body?', code: `body = "data: a\\n\\ndata: b\\ndata: c\\n\\n: ping\\n\\ndata: d\\n\\n"
events = []
for block in body.split("\\n\\n"):
    lines = [l[6:] for l in block.split("\\n") if l.startswith("data: ")]
    if lines:
        events.append("\\n".join(lines))
print(len(events), events)`, options: ['3 [\'a\', \'b\\nc\', \'d\']', '4 [\'a\', \'b\', \'c\', \'d\']', '5 [\'a\', \'b\', \'c\', \'ping\', \'d\']', '2 [\'a\', \'d\']'], answer: 0, run: true, expect: "3 ['a', 'b\\nc', 'd']", explain: 'A blank line ends an event; several <code>data:</code> lines in one event are joined with newlines; lines starting with <code>:</code> are comments (heartbeats) and produce no event.' },
    { kind: 'concept', q: 'A research run takes 3–8 minutes. Best serving design?', options: ['One POST that awaits the result', 'POST enqueues a job and returns 202 + job id; a worker runs and checkpoints; the client streams/polls progress and can reconnect', 'Increase the load balancer timeout to 10 minutes', 'Run it in a FastAPI BackgroundTask in the web process'], answer: 1, explain: 'Long runs need durability and reconnection. <code>BackgroundTasks</code> run in the web process and die with it; a queue + worker with persisted state survives deploys and crashes.' },
    { kind: 'concept', q: 'Which change most improves prompt-cache hit rate?', options: ['Put the current timestamp at the start of the system prompt', 'Keep tools and the system prompt byte-identical and first, with a <code>cache_control</code> breakpoint, and put per-request data after it', 'Shuffle tool order for fairness', 'Use a new model id each day'], answer: 1, explain: 'The cache matches an exact prefix. Anything volatile before the breakpoint invalidates it.' }
  ],
  interview: [
    { lvl: 'core', q: 'How would you expose an agent over HTTP with FastAPI?', a: '<p>Interactive: <code>POST /chat</code> returns a <code>StreamingResponse</code> with <code>text/event-stream</code>; an async generator runs the loop and yields events (token deltas, tool start/finish, final). Use the async SDK (<code>AsyncAnthropic</code>) so the event loop isn’t blocked, a run deadline (<code>asyncio.timeout</code>), and handle client disconnects (<code>await request.is_disconnected()</code>) to stop spending. See <a href="fastapi.html">FastAPI</a> and <a href="asyncio.html">asyncio</a>.</p>' },
    { lvl: 'core', q: 'When do you move a run to a background job?', a: '<p>When it may exceed proxy/client timeouts (~a minute), must survive deploys, needs human approval mid-run, or is batch. Design: <code>POST</code> → validate, create a job row, enqueue (Redis/SQS/Postgres queue), return <code>202</code> + id. Worker runs the loop, checkpoints after each step, appends events to a table/stream. <code>GET /jobs/{id}/events</code> streams with <code>Last-Event-ID</code> resume.</p>' },
    { lvl: 'core', q: 'How do you handle rate limits from the model API?', a: '<ul><li>Retry 429/529/5xx with capped exponential backoff + jitter; honour <code>retry-after</code>.</li><li>Bound concurrency client-side (semaphore per tenant and global).</li><li>Watch rate-limit response headers to slow down proactively.</li><li>Separate interactive and batch traffic; use the Batches API for offline bulk work.</li><li>Fallback model for degraded mode (e.g. <code>claude-haiku-5-5</code>) if acceptable.</li></ul>' },
    { lvl: 'core', q: 'What makes a tool safe to retry?', a: '<p>Idempotency: reads are naturally idempotent; writes take an idempotency key (from <code>run_id + tool_use_id</code>) that the downstream system dedupes on, or use upserts / conditional writes. Persist the result right after execution so a resumed run replays it instead of re-executing.</p>' },
    { lvl: 'deep', q: 'How does prompt caching work and how do you structure prompts for it?', a: '<p>Mark cache breakpoints with <code>cache_control: {"type": "ephemeral"}</code> on content blocks; the prefix up to there (tools → system → messages, in that order) is cached for a short TTL (default 5 minutes, refreshed on each hit; a longer TTL option exists). Reads are much cheaper than base input; writes cost a bit more. Keep stable content first and byte-identical; in an agent loop, a breakpoint near the end of the conversation lets each turn reuse the previous turn’s prefix. Monitor <code>cache_creation_input_tokens</code> and <code>cache_read_input_tokens</code>.</p>' },
    { lvl: 'deep', q: 'How do you enforce cost and latency budgets?', a: '<p>Inside the loop: count <code>usage</code> tokens per call and convert to cost; stop at max turns, max tokens or max dollars; deadline per run and per call. Outside: per-tenant daily spend caps and concurrency limits, model routing (small model for easy steps), caching, trimming tool output, and dashboards for cost per run with alerts on outliers.</p>' },
    { lvl: 'deep', q: 'What happens when the client disconnects mid-stream?', a: '<p>With SSE in-request, Starlette cancels the generator task when it notices the disconnect, which cancels the in-flight model call: good for cost, but the run is lost. If runs must complete, run them as jobs and let the stream be just a view; the client reconnects with the job id and <code>Last-Event-ID</code>. Either way, make sure cancellation propagates (don’t swallow <code>CancelledError</code>).</p>' },
    { lvl: 'core', q: 'Which timeouts would you set?', a: '<ul><li>HTTP client connect/read timeouts for the model API (the SDK default is long, 10 min; set your own per use case).</li><li>Per tool call.</li><li>Per run (overall deadline).</li><li>Queue visibility timeout longer than a step, with heartbeats.</li><li>Proxy idle timeout vs SSE heartbeats.</li></ul>' },
    { lvl: 'deep', q: 'How do you scale workers for agent jobs?', a: '<p>Agent workers are I/O-bound: one async process can run many concurrent runs, bounded by semaphores. Scale horizontally on queue depth and age, cap concurrency by the provider rate limit (more workers don’t help past it), use graceful shutdown that finishes or checkpoints the current step, and leases/visibility timeouts so a crashed worker’s job is picked up and resumed.</p>' },
    { lvl: 'core', q: 'What do you log and measure for a served agent?', a: '<p>Per run: tenant, model, turns, tokens (incl. cache read/write), cost, latency (time to first token, total), tool calls and errors, retries and 429s, outcome. Traces link the HTTP request, job and every model/tool span. SLOs on TTFT and success rate; alerts on cost per run and error spikes.</p>' }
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
            async with client.messages.stream(model="claude-sonnet-5-5", max_tokens=1024,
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
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})`, note: 'Interactive path only. Anything that can exceed the deadline belongs in a job.' },
    { title: 'Long runs as resumable jobs', lang: 'python', code: `@app.post("/research", status_code=202)
async def start(body: ResearchIn, idem: str = Header(alias="Idempotency-Key")):
    job = await jobs.get_or_create(idem, tenant=body.tenant, payload=body.model_dump())
    if job.created:
        await queue.enqueue("research", job.id)
    return {"job_id": job.id, "events": f"/jobs/{job.id}/events"}

@app.get("/jobs/{job_id}/events")
async def events(job_id: str, last_event_id: int = Header(0, alias="Last-Event-ID")):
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
                await jobs.fail(job_id, "budget exceeded"); return`, note: 'The idempotency key on POST stops double submissions; checkpoints after each step make the worker resumable.' }
  ]
});
