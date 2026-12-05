IA.register({
  track: 'python',
  slug: 'asyncio',
  title: 'asyncio event loop',
  tagline: 'asyncio runs thousands of concurrent operations on <b>one thread</b>. The event loop keeps three things: a <b>ready queue</b> of callbacks to run, a <b>timer heap</b>, and a <b>selector</b> that watches sockets. A task runs until it <code>await</code>s something unfinished, then hands control back. That one rule explains why a single blocking call freezes the whole service, why cancellation arrives at an <code>await</code>, and why <code>TaskGroup</code> exists.',
  tldr: {
    problem: 'Async Python services fail in ways sync ones don’t. One <code>requests.get</code> inside an <code>async def</code> stalls every request. Fire-and-forget tasks vanish. Timeouts never fire because some code swallowed <code>CancelledError</code>. And <code>gather</code> over 5,000 URLs gets you rate-limited.',
    model: 'A <b>coroutine</b> is a function that can pause. A <b>Task</b> wraps a coroutine and schedules its next step on the loop. Each loop iteration does three things:<ol><li>wait in the selector until a socket is ready or the next timer is due;</li><li>move due timers and input/output (I/O) callbacks to the ready queue;</li><li>run every ready callback in first-in, first-out (FIFO) order.</li></ol>A task step runs <b>until its next <code>await</code> on something not yet done</b>. The loop never interrupts a running step (no preemption).',
    hook: '“Is asyncio parallel?” No. It runs one thread and one callback at a time. It is <i>concurrent</i>: while one task waits on the network, others run. CPU work or a blocking call inside a coroutine pauses every task.',
    facts: [
      { v: '1 thread', l: 'runs the event loop and every coroutine on it. Concurrency comes only from switching at <code>await</code> points' },
      { v: '100 ms', l: 'default <code>loop.slow_callback_duration</code>. In debug mode (<code>PYTHONASYNCIODEBUG=1</code>), the loop logs any step that runs longer without yielding' },
      { v: '3.11', l: 'added <code>asyncio.TaskGroup</code> (structured concurrency: a failure cancels the sibling tasks) and <code>asyncio.timeout()</code>' }
    ]
  },
  intro: {
    what: 'A web service spends most of its time <b>waiting</b>: for the database, for an HTTP API, for a large language model (LLM) to stream tokens. <code>asyncio</code> lets one thread juggle many such waits. You write functions with <code>async def</code>. Inside them, <code>await</code> marks the places where the function may pause to wait. While it is paused, the <b>event loop</b> runs other work. It comes back when the result is ready.',
    analogy: { icon: '👨‍🍳', title: 'One chef, many pots', text: 'A single chef (the thread) cooks ten dishes. They put pasta on to boil (start I/O). Instead of staring at it, they chop vegetables for the next dish. A timer or a bubbling pot (the selector) tells them what needs attention next. This works well as long as no single job takes the chef’s full attention. If they stop to knead dough for ten minutes (a blocking call), every pot boils over.' },
    steps: [
      { t: 'async def makes a coroutine function', d: 'Calling it doesn’t run it. You get a coroutine object, which you must await or schedule as a task.', code: 'async def fetch(url):\n    ...\n\ncoro = fetch("https://api")   # nothing has run yet' },
      { t: 'await pauses until a result is ready', d: 'While this coroutine waits, the event loop runs others.', code: 'async def fetch(client, url):\n    resp = await client.get(url)   # may pause here\n    return resp.json()' },
      { t: 'asyncio.run starts the loop', d: 'It creates an event loop and runs your top-level coroutine to completion. Then it closes the loop.', code: 'import asyncio\n\nasync def main():\n    print(await fetch(client, url))\n\nasyncio.run(main())' },
      { t: 'Tasks run concurrently', d: 'A <code>TaskGroup</code> (3.11+) starts several coroutines at once and waits for all of them.', code: 'async with asyncio.TaskGroup() as tg:\n    t1 = tg.create_task(fetch(client, a))\n    t2 = tg.create_task(fetch(client, b))\nprint(t1.result(), t2.result())' },
      { t: 'Never block the loop', d: 'Inside <code>async def</code>, use async libraries such as httpx and asyncpg. To call a blocking function, use <code>await asyncio.to_thread(fn)</code>.' }
    ],
    terms: [
      ['coroutine', 'The object you get by calling an <code>async def</code> function: a computation that can pause at <code>await</code>.'],
      ['event loop', 'The scheduler. It runs ready callbacks and watches sockets and timers.'],
      ['Task', 'A coroutine scheduled on the loop. It runs concurrently with other tasks.'],
      ['Future', 'A low-level placeholder for a result that someone sets later. Every Task is also a Future.'],
      ['await', 'Pause this coroutine until the awaited thing is done. Meanwhile, the loop runs other work.'],
      ['selector', 'The OS facility (epoll on Linux, kqueue on macOS) that tells the loop which sockets are ready.'],
      ['cancellation', '<code>task.cancel()</code> makes the task’s current <code>await</code> raise <code>CancelledError</code>.']
    ]
  },
  visual: {
    title: 'Inside the event loop',
    caption: 'Pick a scenario and press <b>Play</b> or <b>Step</b>. The loop takes one callback at a time off the <b>ready queue</b>. Waiting tasks park their sockets in the <b>selector</b>, and timers wait in a heap. Compare the normal run with two others: one with a hidden blocking call, and one where a deadline cancels the slow request.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'await vs tasks', code: `import asyncio, time

async def call_api(name, seconds):
    await asyncio.sleep(seconds)          # stands in for network I/O
    return f"{name} ok"

async def main():
    t0 = time.perf_counter()
    a = await call_api("a", 0.3)          # awaiting directly: one after the other
    b = await call_api("b", 0.3)
    print("sequential:", a, b, f"{time.perf_counter() - t0:.1f}s")

    t0 = time.perf_counter()
    async with asyncio.TaskGroup() as tg: # tasks: concurrently
        ta = tg.create_task(call_api("a", 0.3))
        tb = tg.create_task(call_api("b", 0.3))
    print("concurrent:", ta.result(), tb.result(), f"{time.perf_counter() - t0:.1f}s")

await main()   # a normal script would call asyncio.run(main())`, note: 'The playground already runs inside an event loop. So presets use top-level <code>await</code> instead of <code>asyncio.run()</code>.' },
      { label: 'Who runs when', code: `import asyncio

async def worker(name, steps):
    for i in range(steps):
        print(f"{name} step {i}")
        await asyncio.sleep(0)            # yield to the loop: others get a turn

async def main():
    a = asyncio.create_task(worker("A", 3))
    b = asyncio.create_task(worker("B", 2))
    print("tasks created, nothing ran yet")
    coro = worker("C", 1)                 # a coroutine object: not scheduled at all
    print("coroutine:", type(coro).__name__)
    await a
    await b
    await coro                            # only now does C run
    print("done")

await main()` },
      { label: 'Blocking the loop', code: `import asyncio, time

def cpu_work(ms):                         # blocks: no await inside
    end = time.perf_counter() + ms / 1000
    while time.perf_counter() < end:
        pass

async def heartbeat(stop):
    last = time.perf_counter()
    while not stop.is_set():
        await asyncio.sleep(0.05)
        now = time.perf_counter()
        lag = (now - last - 0.05) * 1000
        if lag > 20:
            print(f"  heartbeat late by {lag:.0f} ms")
        last = now

async def handler(blocking):
    if blocking:
        cpu_work(300)                     # freezes every other task
    else:
        await asyncio.sleep(0.3)          # lets the loop keep going

for blocking in (False, True):
    stop = asyncio.Event()
    hb = asyncio.create_task(heartbeat(stop))
    await asyncio.sleep(0.06)
    print("blocking handler" if blocking else "non-blocking handler")
    await handler(blocking)
    stop.set(); await hb`, note: 'In real code, the fix is an async client. For blocking I/O, use <code>await asyncio.to_thread(fn)</code>. (This playground can’t run threads.)' },
      { label: 'TaskGroup & cancellation', code: `import asyncio

async def step(name, seconds, fail=False):
    try:
        await asyncio.sleep(seconds)
        if fail:
            raise ValueError(f"{name} failed")
        print(f"{name} finished")
        return name
    except asyncio.CancelledError:
        print(f"{name} cancelled, cleaning up")
        raise                              # always re-raise

async def main():
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(step("fast", 0.05))
            tg.create_task(step("slow", 1.0))
            tg.create_task(step("broken", 0.1, fail=True))
    except* ValueError as eg:
        print("TaskGroup raised:", [str(e) for e in eg.exceptions])

    print("--- gather does NOT cancel siblings ---")
    slow = asyncio.ensure_future(step("slow2", 0.3))
    try:
        await asyncio.gather(step("broken2", 0.1, fail=True), slow)
    except ValueError as e:
        print("gather raised:", e, "| slow2 still running:", not slow.done())
    await slow

await main()` },
      { label: 'Timeouts', code: `import asyncio

async def llm_call(seconds):
    try:
        await asyncio.sleep(seconds)
        return "answer"
    except asyncio.CancelledError:
        print("  request cancelled by the deadline")
        raise

async def main():
    try:
        async with asyncio.timeout(0.2):            # 3.11+
            print(await llm_call(0.05))
            print(await llm_call(1.0))
    except TimeoutError:                              # builtin TimeoutError since 3.11
        print("deadline hit after the first call")

    try:
        print(await asyncio.wait_for(llm_call(1.0), timeout=0.1))
    except TimeoutError:
        print("wait_for timed out too")

await main()` },
      { label: 'Bounded fan-out', code: `import asyncio, random

random.seed(7)
MAX_IN_FLIGHT = 3
in_flight = peak = 0

async def call_tool(i, sem):
    global in_flight, peak
    async with sem:                         # at most MAX_IN_FLIGHT at once
        in_flight += 1; peak = max(peak, in_flight)
        await asyncio.sleep(random.uniform(0.02, 0.08))
        in_flight -= 1
        return i * i

async def main():
    sem = asyncio.Semaphore(MAX_IN_FLIGHT)
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(call_tool(i, sem)) for i in range(12)]
    print("results:", [t.result() for t in tasks])
    print("peak concurrency:", peak)

await main()`, note: 'Results follow the order of the task list, not the order of completion. The semaphore (a counter that lets at most N tasks in at once) is your rate limit against an API.' }
    ]
  },
  gotchas: [
    { trap: 'A blocking call inside <code>async def</code>', code: `async def summarize(doc_id):
    doc = requests.get(f"{API}/docs/{doc_id}").json()   # blocks the loop thread
    time.sleep(1)                                     # so does this
    return heavy_cpu_parse(doc)                       # and this`, why: 'The loop runs one callback at a time on one thread. Until this function reaches an <code>await</code> on something unfinished, the loop serves no other task, timer or socket. Every concurrent request waits.', fix: '<ul><li>Use async libraries: <code>httpx.AsyncClient</code>, <code>asyncpg</code>, <code>await asyncio.sleep</code>.</li><li>Wrap unavoidable blocking I/O in <code>await asyncio.to_thread(fn, …)</code>.</li><li>Send CPU work to a process pool with <code>loop.run_in_executor</code>.</li></ul>' },
    { trap: 'Calling a coroutine function without <code>await</code>', code: `async def save(event): ...
save(event)        # RuntimeWarning: coroutine 'save' was never awaited`, why: 'Calling an <code>async def</code> function only creates a coroutine object. Nothing runs until you await it or wrap it in a task. When the unused object is garbage-collected, Python prints <code>RuntimeWarning: coroutine \'save\' was never awaited</code>.', fix: 'Write <code>await save(event)</code>, or schedule it in a TaskGroup. In tests, turn the warning into an error with <code>-W error::RuntimeWarning</code>. A linter can also flag un-awaited coroutines.' },
    { trap: 'Fire-and-forget tasks without a reference', code: `asyncio.create_task(send_audit_log(evt))   # result dropped`, why: 'The event loop keeps only <b>weak references</b> to tasks: references that don’t stop garbage collection. So a task nobody else references can be collected before it finishes. Its exception then shows up only as the log line “Task exception was never retrieved”.', fix: 'Use a <code>TaskGroup</code>. Or keep a strong reference: <code>tasks.add(t); t.add_done_callback(tasks.discard)</code>, and log exceptions in the callback.' },
    { trap: 'Swallowing <code>CancelledError</code>', code: `try:
    await call_llm()
except BaseException:          # or a bare except:
    log.warning("retrying")    # cancellation eaten: timeouts and shutdown break`, why: 'asyncio delivers cancellation as a <code>CancelledError</code> raised at the current <code>await</code>. Since 3.8 it subclasses <code>BaseException</code>, so <code>except Exception</code> lets it through. A bare <code>except</code> or <code>except BaseException</code> catches it, though. Then <code>asyncio.timeout</code>, <code>TaskGroup</code> and graceful shutdown stop working.', fix: 'Catch <code>Exception</code> instead. Or re-raise: <code>except asyncio.CancelledError: cleanup(); raise</code>. Put cleanup in <code>try/finally</code>.' },
    { trap: '<code>gather</code> leaves siblings running on failure', why: 'Without <code>return_exceptions=True</code>, <code>gather</code> passes the first exception up at once. It does <b>not</b> cancel the other awaitables. They keep running with nobody watching, and their failures go unreported.', fix: 'Use <code>asyncio.TaskGroup</code> (3.11+). On the first failure it cancels the rest and waits for them. Then it raises an <code>ExceptionGroup</code> holding every error. Handle it with <code>except*</code>.' },
    { trap: 'Unbounded concurrency', code: `await asyncio.gather(*(call_llm(p) for p in prompts))   # 20,000 at once`, why: 'Tasks are cheap, so it is easy to open thousands of sockets at once. You then hit rate limits and the OS limit on open files. Requests also queue for the connection pool, and memory spikes. Latency gets worse, not better.', fix: 'Bound the number in flight:<ul><li>an <code>asyncio.Semaphore</code> around the call;</li><li>or a fixed number of worker tasks reading from an <code>asyncio.Queue(maxsize=…)</code>;</li><li>or the client’s connection-pool limits.</li></ul>' },
    { trap: '<code>asyncio.run()</code> inside a running loop', code: `# inside a FastAPI handler or a Jupyter cell
asyncio.run(fetch())   # RuntimeError: asyncio.run() cannot be called from a running event loop`, why: 'Each thread has at most one running loop. <code>asyncio.run</code> wants to create and own a new one, so it raises <code>RuntimeError</code> when a loop is already running. Code that already runs on a loop should <code>await</code> instead.', fix: 'In async code, write <code>await fetch()</code>. From a different, sync thread, submit to the running loop with <code>asyncio.run_coroutine_threadsafe(coro, loop)</code>. See <a href="concurrency-choice.html">Choosing a concurrency model</a>.' }
  ],
  scenarios: [
    { title: 'An async API’s p99 jumps from 80 ms to 9 s under modest load',
      symptom: 'A FastAPI service with <code>async def</code> endpoints handles 30 requests per second fine on a laptop. In production, the 99th-percentile latency (p99) reaches seconds while CPU stays low. Even <code>/health</code> is slow.',
      diagnose: `$ PYTHONASYNCIODEBUG=1 uvicorn app:api
WARNING asyncio: Executing <Task pending name='Task-412' coro=<summarize() running at app.py:41>>
took 2.315 seconds`,
      diagnoseLang: 'bash',
      cause: 'One endpoint calls a vendor SDK built on <code>requests</code>, which is synchronous. Each call holds the event-loop thread for the full network round trip. Every other request on that worker queues behind it.',
      fix: 'Switch to the SDK’s async client, or move the blocking call to a thread. Another option: declare the endpoint with plain <code>def</code>, and FastAPI runs it in its thread pool.',
      fixCode: `@app.post("/summarize")
async def summarize(req: Req):
    doc = await asyncio.to_thread(vendor.fetch_document, req.doc_id)   # off the loop
    async with httpx.AsyncClient(timeout=30) as client:                 # async I/O
        r = await client.post(LLM_URL, json={"text": doc.text})
    return r.json()` },
    { title: 'Agent fan-out triggers 429s and then cascading timeouts',
      symptom: 'A research agent plans 400 tool calls and runs them all with <code>asyncio.gather</code>. The LLM provider answers most of them with HTTP 429 (Too Many Requests). Retries pile up, and the run fails at its deadline.',
      diagnose: `# all 400 requests are in flight within ~50 ms
log.info("in_flight=%d", len([t for t in asyncio.all_tasks() if not t.done()]))`,
      cause: 'Nothing limited concurrency. The provider’s rate limit is far below 400 concurrent requests. Immediate retries made it worse.',
      fix: '<ul><li>Cap in-flight calls with a semaphore.</li><li>Retry with exponential backoff plus jitter (a random spread, so retries don’t arrive together).</li><li>Run the fan-out in a TaskGroup, so one fatal error cancels the rest.</li></ul>',
      fixCode: `sem = asyncio.Semaphore(16)

async def call(tool_input):
    async with sem:
        for attempt in range(5):
            try:
                return await client.invoke(tool_input)
            except RateLimited:
                await asyncio.sleep(min(30, 2 ** attempt) * random.uniform(0.5, 1.5))
        raise RuntimeError("gave up")

async with asyncio.TaskGroup() as tg:
    results = [tg.create_task(call(x)) for x in plan]` },
    { title: 'Request deadlines stopped working after a “resilience” change',
      symptom: 'Requests that should time out after 10 s now run for minutes. Pods also take their full grace period to shut down.',
      diagnose: `# the new retry helper
async def with_retry(fn):
    while True:
        try:
            return await fn()
        except BaseException as e:     # catches CancelledError too
            log.warning("retrying after %r", e)`,
      cause: '<code>asyncio.timeout</code> and shutdown both work by cancelling the task, which raises <code>CancelledError</code> inside it. The helper caught that error and retried. So the cancellation never completed.',
      fix: 'Catch only the errors you mean to retry, and let <code>CancelledError</code> propagate. Add a test that checks a cancelled call actually stops.',
      fixCode: `async def with_retry(fn, attempts=3):
    for i in range(attempts):
        try:
            return await fn()
        except (httpx.TransportError, TimeoutError):
            if i == attempts - 1:
                raise
            await asyncio.sleep(0.2 * 2 ** i)
        # CancelledError is a BaseException: not caught, propagates` },
    { title: 'Audit events go missing, with odd log lines',
      symptom: 'About 1% of audit events never reach the audit store. Logs sometimes show <code>Task was destroyed but it is pending!</code>.',
      diagnose: `async def handle(req):
    asyncio.create_task(audit.write(req.user, req.action))   # nothing keeps the task
    return await process(req)`,
      cause: 'The loop holds only weak references to tasks. With no other reference, the garbage collector can destroy the task before it finishes. Its exceptions are never retrieved, so nobody sees them.',
      fix: 'Keep background tasks in a set. Add a done-callback that removes each task and logs failures. Wait for the set to empty on shutdown.',
      fixCode: `_background: set[asyncio.Task] = set()

def spawn(coro) -> asyncio.Task:
    t = asyncio.create_task(coro)
    _background.add(t)
    t.add_done_callback(_done)
    return t

def _done(t: asyncio.Task) -> None:
    _background.discard(t)
    if not t.cancelled() and t.exception():
        log.error("background task failed", exc_info=t.exception())` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print to stdout?', code: `import asyncio

async def hello():
    print("hello")

async def main():
    hello()
    print("main done")

asyncio.run(main())`, options: ['hello<br>main done', 'main done', 'main done<br>hello', 'Nothing: it raises'], answer: 1, run: true, expect: 'main done', explain: '<code>hello()</code> only creates a coroutine object. Without <code>await</code> (or a task), its body never runs. When the object is garbage-collected, Python prints <code>RuntimeWarning: coroutine \'hello\' was never awaited</code> to stderr.' },
    { kind: 'predict', q: 'What does this print?', code: `import asyncio

async def worker(name):
    print(name, "start")
    await asyncio.sleep(0)
    print(name, "end")

async def main():
    t1 = asyncio.create_task(worker("A"))
    t2 = asyncio.create_task(worker("B"))
    print("tasks created")
    await t1
    await t2

asyncio.run(main())`, options: ['A start<br>A end<br>B start<br>B end<br>tasks created', 'tasks created<br>A start<br>A end<br>B start<br>B end', 'tasks created<br>A start<br>B start<br>A end<br>B end', 'A start<br>B start<br>tasks created<br>A end<br>B end'], answer: 2, run: true, expect: 'tasks created\nA start\nB start\nA end\nB end', explain: '<code>create_task</code> only <i>schedules</i> a task. <code>main</code> keeps running until its first <code>await</code>, so “tasks created” comes first. The ready queue is FIFO. A runs to its <code>sleep(0)</code> and goes to the back of the queue. B does the same. Then A and B finish in order.' },
    { kind: 'predict', q: 'What does this print?', code: `import asyncio

async def job(name):
    print(name, "start")
    await asyncio.sleep(0)
    print(name, "end")

async def main():
    await job("a")
    await job("b")
    print("--")
    await asyncio.gather(job("c"), job("d"))

asyncio.run(main())`, options: ['a start<br>b start<br>a end<br>b end<br>--<br>c start<br>d start<br>c end<br>d end', 'a start<br>a end<br>b start<br>b end<br>--<br>c start<br>d start<br>c end<br>d end', 'a start<br>a end<br>b start<br>b end<br>--<br>c start<br>c end<br>d start<br>d end', 'a start<br>b start<br>a end<br>b end<br>--<br>c start<br>c end<br>d start<br>d end'], answer: 1, run: true, expect: 'a start\na end\nb start\nb end\n--\nc start\nd start\nc end\nd end', explain: '<code>await coro</code> runs the coroutine inside the current task. There is no concurrency, so a finishes before b starts. <code>gather</code> wraps each coroutine in its own Task. So c and d interleave at their <code>await</code> points.' },
    { kind: 'predict', q: 'One task in a TaskGroup fails. What does this print?', code: `import asyncio

async def fast():
    print("fast finished")

async def slow():
    try:
        await asyncio.Event().wait()     # waits forever
    except asyncio.CancelledError:
        print("slow cancelled")
        raise

async def bad():
    await asyncio.sleep(0)
    raise ValueError("boom")

async def main():
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(fast())
            tg.create_task(slow())
            tg.create_task(bad())
    except* ValueError as eg:
        print("caught", [str(e) for e in eg.exceptions])

asyncio.run(main())`, options: ['fast finished<br>caught [\'boom\'] (and the program hangs on slow)', 'fast finished<br>slow cancelled<br>caught [\'boom\']', 'caught [\'boom\']<br>slow cancelled', 'ValueError: boom (uncaught)'], answer: 1, run: true, expect: "fast finished\nslow cancelled\ncaught ['boom']", explain: 'When <code>bad</code> fails, the TaskGroup cancels every remaining task. It waits for them to finish, so <code>slow</code> gets to clean up. Then it raises an <code>ExceptionGroup</code> that holds the <code>ValueError</code>. <code>except*</code> matches the <code>ValueError</code> inside the group.' },
    { kind: 'predict', q: 'The task catches its cancellation. What does this print?', code: `import asyncio

async def stubborn():
    try:
        await asyncio.Event().wait()
    except asyncio.CancelledError:
        print("ignoring cancel")
    return "still here"

async def main():
    t = asyncio.create_task(stubborn())
    await asyncio.sleep(0)       # let it start waiting
    t.cancel()
    print(await t)

asyncio.run(main())`, options: ['CancelledError is raised in main', 'ignoring cancel<br>still here', 'still here', 'ignoring cancel<br>CancelledError'], answer: 1, run: true, expect: 'ignoring cancel\nstill here', explain: '<code>cancel()</code> is a <b>request</b>. It throws <code>CancelledError</code> into the coroutine at its current <code>await</code>. Here the coroutine catches it and returns normally. So the task ends with a result, not as cancelled. This is exactly what breaks timeouts and TaskGroups. Always re-raise.' },
    { kind: 'predict', q: 'One coroutine calls <code>time.sleep</code>. What does this print?', code: `import asyncio
import time

async def ticker():
    for i in range(3):
        print("tick", i)
        await asyncio.sleep(0)

async def blocker():
    print("block start")
    time.sleep(0.2)            # not asyncio.sleep
    print("block end")

async def main():
    await asyncio.gather(ticker(), blocker())

asyncio.run(main())`, options: ['tick 0<br>block start<br>tick 1<br>tick 2<br>block end', 'tick 0<br>block start<br>block end<br>tick 1<br>tick 2', 'block start<br>block end<br>tick 0<br>tick 1<br>tick 2', 'tick 0<br>tick 1<br>tick 2<br>block start<br>block end'], answer: 1, run: true, expect: 'tick 0\nblock start\nblock end\ntick 1\ntick 2', explain: '<code>ticker</code> yields after “tick 0”, and <code>blocker</code> starts. <code>time.sleep</code> never yields to the loop, so nothing else runs for 0.2 s. <code>ticker</code> gets its next turn only when <code>blocker</code> returns. In a server, every in-flight request would wait those 0.2 s.' },
    { kind: 'concept', q: 'Why can <code>asyncio.create_task(coro())</code> lose work when you discard its result?', options: ['create_task is lazy and never starts the task', 'The event loop keeps only weak references to tasks, so an unreferenced task may be garbage-collected before it finishes', 'Tasks are cancelled when the creating function returns', 'It only runs if you call loop.run_forever()'], answer: 1, explain: 'The asyncio docs tell you to save a reference to the result of <code>create_task</code>. Use a TaskGroup. Or keep a set of tasks, plus a done-callback that removes finished ones.' },
    { kind: 'concept', q: 'Inside a coroutine, when can another task run?', options: ['At any bytecode, every 5 ms', 'Only when this coroutine awaits something that isn’t ready yet (or the step ends)', 'Whenever a function is called', 'Only when the coroutine returns'], answer: 1, explain: 'asyncio is cooperative: tasks give up control on their own. A task step runs until it awaits an unfinished future (a socket read, a sleep, a lock), returns or raises. Two kinds of <code>await</code> don’t switch: awaiting a future that is already done, and awaiting a coroutine that never pauses. That is why <code>await asyncio.sleep(0)</code> is the explicit “yield now”.' }
  ],
  interview: [
    { q: 'What does one iteration of the event loop do?', a: '<ol><li>Compute a timeout: 0 if callbacks are ready, else the time until the earliest timer, else wait with no limit.</li><li>Call the selector (<code>epoll</code>, <code>kqueue</code>, or IOCP on Windows). It waits up to that timeout for ready file descriptors (the OS handles for sockets and files).</li><li>Queue the callbacks of ready sockets, and move due timers from the heap to the ready queue.</li><li>Run every callback that was ready at the start of this step, in FIFO order. One task step is one such callback.</li></ol><p>Callbacks added during this run wait for the next iteration. So a task that keeps rescheduling itself can’t starve the loop.</p>', lvl: 'deep' },
    { q: 'Coroutine vs Task vs Future?', a: '<ul><li>A <b>coroutine</b> is the paused function object you get from calling an <code>async def</code>. Awaiting it runs it inline, inside the current task.</li><li>A <b>Future</b> is a low-level result placeholder with callbacks. Someone else sets it: a socket callback or an executor.</li><li>A <b>Task</b> is a Future that drives a coroutine. It calls <code>coro.send()</code> step by step. When the coroutine awaits a Future, the Task registers a wake-up callback on it.</li></ul><p>Concurrency comes from having several Tasks.</p>', lvl: 'core' },
    { q: 'What exactly does <code>await</code> do?', a: '<p><code>await x</code> calls <code>x.__await__()</code> and delegates to it, like <code>yield from</code>. Say the chain ends in a Future that isn’t done. The Future is yielded all the way up to the Task, the task step ends, and the loop moves on. When the Future completes, its callback schedules the Task again. Execution resumes right after the <code>await</code>, with the result (or with the exception raised there). Awaiting a coroutine that never pauses doesn’t switch tasks at all.</p>', lvl: 'deep' },
    { q: 'How do you find and fix code that blocks the event loop?', a: '<p>To find it:</p><ul><li>Run in debug mode: <code>asyncio.run(main(), debug=True)</code> or <code>PYTHONASYNCIODEBUG=1</code>. The loop logs, with the task name, every step longer than <code>slow_callback_duration</code> (100 ms).</li><li>Measure loop lag: a heartbeat task records how late its <code>sleep</code> wakes up.</li><li>Profile with py-spy. A blocked loop thread sits in <code>socket.recv</code> or a CPU-heavy function instead of in the selector.</li></ul><p>To fix it: async libraries for I/O, <code>asyncio.to_thread</code> for unavoidable blocking calls, and a process pool via <code>run_in_executor</code> for CPU work.</p>', lvl: 'core' },
    { q: '<code>gather</code> vs <code>TaskGroup</code> vs <code>wait</code> vs <code>as_completed</code>?', a: '<ul><li><code>TaskGroup</code> (3.11+): structured. It waits for all tasks, cancels the rest on the first failure, and raises an <code>ExceptionGroup</code>. The default choice.</li><li><code>gather</code>: results in input order. The first exception propagates without cancelling the others, unless you pass <code>return_exceptions=True</code>.</li><li><code>wait(tasks, return_when=FIRST_COMPLETED)</code>: low-level. It returns sets of done and pending tasks. Good for “first response wins”.</li><li><code>as_completed</code>: iterate over results in completion order.</li></ul>', lvl: 'core' },
    { q: 'How does cancellation work?', a: '<p><code>task.cancel()</code> marks the task and cancels the Future it is waiting on. On the task’s next step, <code>CancelledError</code> is raised inside the coroutine at that <code>await</code>. So <code>finally</code> blocks and <code>async with</code> exits run. The coroutine should let the error propagate. A task that catches it and continues is no longer cancelled. 3.11 added <code>cancelling()</code> and <code>uncancel()</code>, so timeouts and TaskGroups can tell their own cancellations apart. <code>asyncio.shield</code> protects an inner awaitable from cancellation coming from outside.</p>', fu: 'Why is CancelledError a BaseException? (Since 3.8, so that generic <code>except Exception</code> handlers don’t swallow it by accident.)', lvl: 'deep' },
    { q: '<code>asyncio.timeout()</code> vs <code>wait_for</code>?', a: '<p><code>async with asyncio.timeout(s)</code> (3.11) applies one deadline to a whole block. When the deadline passes, a timer cancels the current task. On exit, the context manager converts that <code>CancelledError</code> into <code>TimeoutError</code>. You can move the deadline with <code>reschedule()</code>. <code>wait_for(aw, s)</code> wraps a single awaitable. Since 3.12 it is built on top of <code>timeout()</code>. Both raise the built-in <code>TimeoutError</code>; since 3.11, <code>asyncio.TimeoutError</code> is an alias for it.</p>', lvl: 'core' },
    { q: 'How do you call blocking code from async code, and async code from sync code?', a: '<ul><li>Blocking code from async code: <code>await asyncio.to_thread(fn, *args)</code> (3.9+). Use <code>loop.run_in_executor(pool, fn)</code> to pick a specific pool, such as a process pool.</li><li>Async code from sync code, with no loop running: <code>asyncio.run(coro)</code> at the program’s top level.</li><li>Async code from another thread while a loop runs: <code>asyncio.run_coroutine_threadsafe(coro, loop).result(timeout)</code>.</li></ul><p>See <a href="concurrency-choice.html">Choosing a concurrency model</a>.</p>', lvl: 'core' },
    { q: 'How do you apply backpressure in asyncio?', a: '<p>Backpressure means slowing producers when consumers fall behind. Bound the work in flight:</p><ul><li>an <code>asyncio.Semaphore</code> around the expensive call;</li><li>or N worker tasks consuming an <code>asyncio.Queue(maxsize=M)</code>, so producers wait on <code>put</code> when the queue is full;</li><li>and explicit sizes for HTTP and database connection pools.</li></ul><p>Unbounded <code>create_task</code>/<code>gather</code> is the async version of an unbounded thread pool.</p>', lvl: 'core' },
    { q: 'What changed in recent versions (3.11–3.14)?', a: '<ul><li>3.11: <code>TaskGroup</code>, <code>timeout()</code>, <code>Runner</code>, <code>ExceptionGroup</code> and <code>except*</code>. asyncio also got faster overall.</li><li>3.12: eager task execution (<code>asyncio.eager_task_factory</code>) runs a new task right away until its first real pause. <code>current_task</code> got a faster C version. <code>wait_for</code> was rebuilt on <code>timeout()</code>.</li><li>3.13: mostly small improvements, for example <code>Queue.shutdown()</code>. asyncio code runs unchanged on the free-threaded build.</li><li>3.14: you can inspect a live process with <code>python -m asyncio ps PID</code> and <code>pstree PID</code>, or call <code>asyncio.print_call_graph()</code>. <code>asyncio.get_event_loop()</code> now raises <code>RuntimeError</code> when there is no current loop, instead of creating one.</li></ul>', lvl: 'deep' },
    { q: 'Compare asyncio with Java’s CompletableFuture and virtual threads.', a: '<p><code>CompletableFuture</code> chains callbacks. asyncio’s <code>async</code>/<code>await</code> is the same model, written as straight-line code. Java 21 virtual threads take the other path: they keep blocking-style code and make threads cheap. The JVM unmounts a virtual thread from its carrier thread when it blocks on I/O. asyncio needs “colored” functions: <code>async def</code> all the way up the call chain, plus async libraries. A blocking call still blocks the loop. The closest Java match for an asyncio service is a reactive stack (WebFlux on Netty event loops), with the same “never block the event loop” rule.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Bounded, cancellable LLM fan-out', lang: 'python', code: `import asyncio
import logging
import random

import httpx

log = logging.getLogger(__name__)

async def complete(client: httpx.AsyncClient, sem: asyncio.Semaphore, prompt: str) -> str:
    async with sem:                                        # at most N requests in flight
        for attempt in range(4):
            try:
                r = await client.post("/v1/complete", json={"prompt": prompt})
                if r.status_code == 429:
                    raise httpx.HTTPStatusError("rate limited", request=r.request, response=r)
                r.raise_for_status()
                return r.json()["text"]
            except (httpx.TransportError, httpx.HTTPStatusError) as e:
                if attempt == 3:
                    raise
                delay = min(20, 2 ** attempt) * random.uniform(0.5, 1.5)
                log.warning("retry %d for %.30r after %r (%.1fs)", attempt + 1, prompt, e, delay)
                await asyncio.sleep(delay)
    raise AssertionError("unreachable")

async def run_all(prompts: list[str], max_in_flight: int = 16, deadline_s: float = 120) -> list[str]:
    sem = asyncio.Semaphore(max_in_flight)
    limits = httpx.Limits(max_connections=max_in_flight)
    async with httpx.AsyncClient(base_url="https://llm.internal", timeout=60, limits=limits) as client:
        async with asyncio.timeout(deadline_s):            # one deadline for the whole batch
            async with asyncio.TaskGroup() as tg:          # first fatal error cancels the rest
                tasks = [tg.create_task(complete(client, sem, p)) for p in prompts]
    return [t.result() for t in tasks]`, note: 'A semaphore and the connection pool bound the requests in flight. Retries use jitter. One deadline covers the batch, and the TaskGroup cancels the rest on a fatal error.' },
    { title: 'Producer/consumer with a bounded queue', lang: 'python', code: `import asyncio

async def producer(q: asyncio.Queue[str], source) -> None:
    async for doc in source:                   # e.g. paginated API, streaming file
        await q.put(doc)                       # blocks when consumers fall behind

async def consumer(name: str, q: asyncio.Queue[str], sink) -> None:
    while True:
        doc = await q.get()
        try:
            await sink.index(await embed(doc))
        finally:
            q.task_done()

async def pipeline(source, sink, workers: int = 8) -> None:
    q: asyncio.Queue[str] = asyncio.Queue(maxsize=100)
    async with asyncio.TaskGroup() as tg:
        consumers = [tg.create_task(consumer(f"c{i}", q, sink)) for i in range(workers)]
        await producer(q, source)
        await q.join()                         # every item processed
        for c in consumers:
            c.cancel()                         # consumers loop forever: stop them`, note: 'The queue’s <code>maxsize</code> provides the backpressure. Cancelling the consumers from inside the TaskGroup is a normal, clean shutdown.' },
    { title: 'Java comparison: virtual threads vs asyncio', lang: 'java', code: `// Java 21: blocking-style code, cheap virtual threads; the JVM parks them on I/O.
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    List<Future<String>> fs = prompts.stream()
        .map(p -> exec.submit(() -> llm.complete(p)))   // plain blocking HTTP call
        .toList();
    for (var f : fs) use(f.get());
}
// Python asyncio: the same concurrency, but every function on the path is "async"
// and every library must be async-aware:
//   async with asyncio.TaskGroup() as tg:
//       tasks = [tg.create_task(llm.complete(p)) for p in prompts]
// A blocking call inside a coroutine stalls the loop; in Java it would only park one
// virtual thread (unless it pins the carrier, e.g. inside synchronized before JDK 24).`, note: 'In both languages, bounding concurrency is still your job. A <code>Semaphore</code> works the same way in Java and Python.' }
  ]
});
