IA.register({
  track: 'python',
  slug: 'gil',
  title: 'The GIL & free-threading',
  tagline: 'In the default CPython build, one lock, the <b>Global Interpreter Lock (GIL)</b>, lets only one thread run Python bytecode at a time. Threads still help for I/O, because blocking calls release the lock. Pure-Python CPU work gets no faster. A separate <b>free-threaded build</b> removes the lock (Python Enhancement Proposal 703, or PEP 703). It was experimental in 3.13, became officially supported in 3.14, and is still not the default in 3.15.',
  tldr: {
    problem: 'A Java developer adds a thread pool to a CPU-heavy Python job, and the job gets slower. Another team assumes “the GIL makes it thread-safe” and loses counter updates in production. Both teams misread what the GIL does.',
    model: 'A thread must hold the GIL to execute bytecode. It <b>releases</b> the GIL around blocking I/O, <code>time.sleep</code>, and inside C code that opts out (NumPy, hashlib, zlib…). A thread that has waited longer than the <b>switch interval</b> (5 ms) asks the holder to drop it. Result: I/O-bound threads overlap. CPU-bound pure-Python threads take turns on one core.',
    hook: '“Is <code>counter += 1</code> thread-safe because of the GIL?” No. It compiles to several bytecode instructions (load, add, store). If the interpreter switches threads between the load and the store, one update is lost. Current default builds switch only at certain points, so a bare <code>+= 1</code> on an int often survives a test, but nothing guarantees it. The GIL protects the <i>interpreter’s</i> internal data, not your program’s invariants.',
    facts: [
      { v: '5 ms', l: 'default <code>sys.getswitchinterval()</code>: how long a waiting thread waits before it asks the running thread to drop the GIL (the “new GIL”, 3.2+)' },
      { v: '1', l: 'thread executing Python bytecode at any instant, per interpreter, in the default build, however many cores you have' },
      { v: '3.13t → 3.15t', l: 'the free-threaded build (PEP 703): experimental in 3.13, officially supported since 3.14 (PEP 779), optional in 3.15. <code>sys._is_gil_enabled()</code> (3.13+) tells you whether the GIL is really off at run time' }
    ]
  },
  intro: {
    what: 'A <b>thread</b> is a separate line of execution inside one program. Several threads share the same memory. In most languages, threads on a multi-core machine can run at the same time. Standard CPython adds one rule: to run Python code, a thread must hold a single lock, the <b>GIL</b>. So only one thread runs Python at a time. Threads still pay off when they spend most of their time <i>waiting</i> for the network, the disk or a database. A waiting thread hands the lock to another thread.',
    analogy: { icon: '🎤', title: 'One microphone at a meeting', text: 'Everybody in the room can think in parallel, but only the person holding the microphone can speak. When a speaker leaves to fetch a document (I/O), they put the microphone down and someone else talks. If two people both want to talk (CPU work), they take turns. The meeting then takes as long as all their talking added together. The free-threaded build gives everyone a microphone.' },
    steps: [
      { t: 'Threads share memory', d: 'Every thread sees the same objects. That is convenient. It is also why races happen.', code: 'import threading\nresults = []\ndef work(i): results.append(i * i)\nts = [threading.Thread(target=work, args=(i,)) for i in range(4)]\nfor t in ts: t.start()\nfor t in ts: t.join()' },
      { t: 'Only one runs Python at a time', d: 'A thread holds the GIL while it executes bytecode. Two CPU-heavy threads take turns on one core, switching roughly every 5 ms.' },
      { t: 'Waiting releases the lock', d: 'Blocking calls release the GIL, so other threads run meanwhile. Examples: <code>socket.recv</code>, <code>file.read</code>, <code>time.sleep</code>, and database drivers waiting on the network.' },
      { t: 'CPU work needs processes (or C)', d: 'For pure-Python number crunching, use <code>multiprocessing</code> or <code>ProcessPoolExecutor</code>. Or use libraries like NumPy that do the work in C without the GIL. See <a href="threading-multiprocessing.html">Threads vs processes</a>.' },
      { t: 'The free-threaded build (3.13+)', d: 'A separate build of CPython removes the GIL. It is usually installed as <code>python3.13t</code> (or <code>3.14t</code>, <code>3.15t</code>). It was experimental in 3.13 and is officially supported from 3.14. It is still not the default. Each C extension must declare that it supports the free-threaded build, or importing it turns the GIL back on.' }
    ],
    terms: [
      ['GIL', 'Global Interpreter Lock: a mutex (mutual-exclusion lock) each interpreter holds while it runs bytecode.'],
      ['bytecode', 'The low-level instructions CPython compiles your source into and then executes one by one.'],
      ['CPU-bound', 'Limited by computation, such as parsing, math or compression in pure Python.'],
      ['I/O-bound', 'Limited by waiting on something external: network, disk, database.'],
      ['switch interval', '<code>sys.getswitchinterval()</code>, 0.005 s by default: how long a waiting thread waits before it requests the GIL.'],
      ['race condition', 'A bug where the result depends on how threads happen to interleave.'],
      ['free-threaded build', 'CPython compiled with <code>--disable-gil</code> (PEP 703). Its binaries usually end in <code>t</code>.']
    ]
  },
  visual: {
    title: 'Who holds the GIL, millisecond by millisecond',
    caption: 'Pick a workload and press <b>Play</b>, or <b>Step</b> from one event to the next. Solid bars run bytecode. Hatched bars wait for the GIL. Striped green bars are blocked in I/O with the GIL released. Compare the wall time with the CPU time. Then run the same CPU-bound work on the free-threaded build.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Is the GIL on?', code: `import sys, sysconfig

print(sys.version.split()[0])
print("built free-threaded:", bool(sysconfig.get_config_var("Py_GIL_DISABLED")))
check = getattr(sys, "_is_gil_enabled", None)       # 3.13+
print("GIL enabled right now:", check() if check else "True (pre-3.13 builds always have it)")
print("switch interval:", sys.getswitchinterval(), "s")`, note: 'This playground runs CPython 3.12 compiled to WebAssembly. It has no real threads, so it always reports the GIL.' },
      { label: 'Why += isn’t atomic', code: `import dis

n = 0
def inc():
    global n
    n += 1

dis.dis(inc)
print()
print("Nothing guarantees that LOAD, ADD and STORE run as one unit.")
print("Two threads that both LOAD 41 will both STORE 42: one update lost.")`, note: 'Try this on a real default build (3.11–3.15): plain <code>n += 1</code> usually gives the right total, because the interpreter checks for a thread switch only at points such as calls and loop jumps. Put a call between the read and the write, as in <code>d[k] = d.get(k, 0) + 1</code>, and updates can disappear. On the free-threaded build, plain <code>n += 1</code> loses them too.' },
      { label: 'Lost update, replayed', code: `# Each generator is a "thread". yield marks where the interpreter switched threads.
shared = {"n": 0}
log = []

def worker(name, times):
    for _ in range(times):
        tmp = shared["n"]                 # LOAD
        log.append(f"{name} loads  {tmp}")
        yield                             # <- GIL handed to the other thread here
        shared["n"] = tmp + 1             # ADD + STORE
        log.append(f"{name} stores {tmp + 1}")

threads = [worker("A", 3), worker("B", 3)]
while threads:
    for t in list(threads):
        try:
            next(t)
        except StopIteration:
            threads.remove(t)

print("\\n".join(log))
print("expected 6, got", shared["n"])`, note: 'Real switches are rarer and depend on timing. That is why these bugs pass tests and then lose updates in production.' },
      { label: 'Simulated GIL scheduler', code: `def simulate(plan, interval=5):
    """plan: thread -> list of ("cpu", ms) / ("io", ms). One GIL, FIFO waiters."""
    t, ready, blocked, log = 0, list(plan), {}, []
    work = {n: [list(op) for op in ops] for n, ops in plan.items()}
    while ready or blocked:
        for n, end in sorted(blocked.items(), key=lambda kv: kv[1]):
            if end <= t:
                del blocked[n]
                if work[n]:
                    ready.append(n)
        if not ready:
            t = min(blocked.values()); continue
        n = ready.pop(0)
        op = work[n][0]
        run = min(op[1], interval) if ready else op[1]
        log.append(f"{t:>4} ms  {n} runs {run} ms")
        t += run; op[1] -= run
        if op[1] == 0:
            work[n].pop(0)
            if work[n] and work[n][0][0] == "io":
                ms = work[n].pop(0)[1]
                blocked[n] = t + ms
                log.append(f"{t:>4} ms  {n} blocks on I/O for {ms} ms (GIL released)")
                continue
        if work[n]:
            ready.append(n)
    return t, log

cpu = {"T1": [("cpu", 15)], "T2": [("cpu", 15)], "T3": [("cpu", 15)]}
io = {f"T{i}": [("cpu", 2), ("io", 40), ("cpu", 2)] for i in (1, 2, 3)}

for name, plan in [("CPU-bound", cpu), ("I/O-bound", io)]:
    wall, log = simulate(plan)
    busy = sum(ms for ops in plan.values() for kind, ms in ops if kind == "cpu")
    serial = sum(ms for ops in plan.values() for _, ms in ops)
    print(f"--- {name}: wall {wall} ms, CPU {busy} ms, one-thread-at-a-time total {serial} ms")
    print("\\n".join(log))`, note: 'CPU-bound: wall time equals total CPU time, so threads bought nothing. I/O-bound: the 40 ms waits overlap.' },
      { label: 'Overlap: I/O yes, CPU no', code: `import asyncio, time

def spin(ms):                          # CPU work: holds the interpreter
    end = time.perf_counter() + ms / 1000
    while time.perf_counter() < end:
        pass

async def io_job():
    await asyncio.sleep(0.2)           # waiting: others can run

async def cpu_job():
    spin(200)

for label, job in [("I/O", io_job), ("CPU", cpu_job)]:
    t0 = time.perf_counter()
    await asyncio.gather(*(job() for _ in range(3)))
    print(f"3 x {label} jobs of 200 ms took {time.perf_counter() - t0:.2f} s")`, note: 'This is the same principle as threads under the GIL. It uses asyncio because the playground has no threads. In a normal script, wrap the loop in <code>asyncio.run(main())</code>.' }
    ]
  },
  gotchas: [
    { trap: 'Threads to speed up pure-Python CPU work', code: `with ThreadPoolExecutor(8) as ex:          # 8 cores, still ~1 core of work
    results = list(ex.map(parse_pdf_pure_python, files))`, why: 'Only one thread runs bytecode at a time. The pool adds thread switching and lock contention on top of the same serial work. So it often runs slightly slower than a plain loop.', fix: '<ul><li>Use <code>ProcessPoolExecutor</code> with chunked inputs.</li><li>Push the hot loop into C: NumPy or a compiled extension.</li><li>Evaluate the free-threaded build once your dependencies support it.</li></ul>' },
    { trap: '“The GIL makes my code thread-safe”', code: `if key not in cache:            # thread A checks
    cache[key] = build(key)     # thread B checked too: build() runs twice
counts[key] = counts.get(key, 0) + 1    # read, call, write: updates can be lost`, why: 'The GIL keeps the interpreter’s own data structures consistent, such as refcounts and a list’s internals during <code>append</code>. But the interpreter can switch threads in the middle of your code, for example at a call. So check-then-act and read-modify-write sequences race: <code>build()</code> runs twice, and counter updates are lost. A bare <code>counter += 1</code> on an int often survives on current default builds, but the language does not promise it, and it does lose updates on the free-threaded build.', fix: '<ul><li>Guard compound operations with <code>threading.Lock</code>.</li><li>Use <code>queue.Queue</code> to hand work between threads.</li><li>Prefer immutable data and message passing.</li></ul>' },
    { trap: 'A CPU-heavy thread slows down every I/O thread', why: 'When an I/O thread’s data arrives, the thread must re-acquire the GIL. If a CPU-bound thread holds it, the I/O thread waits up to one switch interval before it can even request a drop. Each I/O round trip gains several milliseconds. This is the “convoy effect”.', fix: 'Keep CPU work out of processes that serve latency-sensitive I/O. Send it to a process pool or a separate worker service.' },
    { trap: 'Free-threaded build, but the GIL came back', code: `$ python3.13t -c "import legacy_ext, sys; print(sys._is_gil_enabled())"
RuntimeWarning: The global interpreter lock (GIL) has been enabled to load module 'legacy_ext' ...
True`, lang: 'bash', why: 'Some C extensions don’t declare support for the free-threaded build. Importing one re-enables the GIL for the whole process, to keep it safe. Python emits a <code>RuntimeWarning</code> when this happens.', fix: '<ul><li>Check <code>sys._is_gil_enabled()</code> at startup and log it.</li><li>Upgrade to wheels built for the free-threaded build (tagged <code>cp313t</code>, <code>cp314t</code>…).</li><li>Force <code>PYTHON_GIL=0</code> or <code>-X gil=0</code> only once you know the extension is thread-safe.</li></ul>' },
    { trap: 'Assuming NumPy-heavy threads can’t scale', why: 'Many C extensions release the GIL inside long operations, and those sections do run in parallel. Examples:<ul><li>large NumPy element-wise operations (ufuncs) and linear-algebra (BLAS) calls;</li><li><code>hashlib</code> on large buffers, and <code>zlib</code>;</li><li>many database drivers while they wait.</li></ul>', fix: 'Measure before reaching for processes. If the hot path is inside a library that releases the GIL, a thread pool works and avoids the cost of pickling data between processes.' },
    { trap: 'Tuning <code>sys.setswitchinterval</code> to fix throughput', why: 'It only changes how often threads take turns. A larger value improves CPU-bound throughput slightly and worsens I/O latency. A smaller value does the reverse. It never adds parallelism.', fix: 'Fix the architecture instead: processes, async I/O or C extensions. Leave the default unless you have measurements.' }
  ],
  scenarios: [
    { title: 'Thread pool made PDF ingestion 10% slower',
      symptom: 'A retrieval-augmented generation (RAG) ingestion job switched from a loop to <code>ThreadPoolExecutor(16)</code> on a 16-core box. Throughput dropped. <code>top</code> shows the process at about 100% CPU, never 1600%.',
      diagnoseLang: 'bash',
      diagnose: `$ py-spy top --pid 4242          # samples every thread's Python stack
# all 16 threads in the pure-Python parser; most samples idle waiting for the GIL
$ py-spy dump --pid 4242 | grep -c "parse_page"`,
      cause: 'Parsing is pure-Python and CPU-bound. The threads take turns holding the GIL, so the work is still serial. Switching between threads adds overhead on top.',
      fix: 'Move parsing to a process pool with chunked inputs. Keep the thread pool only for the network part: downloading files and calling the embedding API.',
      fixCode: `from concurrent.futures import ProcessPoolExecutor

with ProcessPoolExecutor(max_workers=os.cpu_count()) as ex:
    for doc in ex.map(parse_pdf, paths, chunksize=8):    # chunks cut pickling round trips
        queue_for_embedding(doc)` },
    { title: 'Health checks time out whenever reports run',
      symptom: 'A gunicorn service uses the threaded worker (<code>--threads 8</code>). During heavy report generation it fails Kubernetes liveness probes, and Kubernetes restarts the pods mid-report.',
      diagnoseLang: 'bash',
      diagnose: `# probe latency jumps from ~2 ms to seconds while one thread renders a report
$ py-spy dump --pid <worker>     # one thread in render_report(), the probe thread waiting`,
      cause: 'Report rendering is CPU-bound Python in one of the worker’s threads. The probe handler shares that process’s GIL. So it waits behind the renderer, one 5 ms slice after another.',
      fix: 'Run CPU-heavy work outside the request-serving process, in a task queue or a process pool. Scale request handling with more worker <i>processes</i>, not more threads.',
      fixCode: `# gunicorn.conf.py
workers = 4          # processes: one GIL each
threads = 4          # fine for I/O-bound handlers
# heavy rendering goes to a task queue / ProcessPoolExecutor, not request threads` },
    { title: 'Free-threaded pilot shows no speedup at all',
      symptom: 'A team benchmarks a CPU-bound threaded workload on <code>python3.13t</code>. The numbers match the default build exactly.',
      diagnose: `import sys, warnings
warnings.simplefilter("error", RuntimeWarning)   # make the re-enable warning loud
import our_deps
print(sys._is_gil_enabled())                     # True`,
      cause: 'One dependency’s C extension does not declare support for the free-threaded build. Importing it re-enabled the GIL for the whole process.',
      fix: 'Upgrade to a version that publishes free-threaded wheels, or remove the dependency from the hot process. Add a startup check that logs a warning, so a regression is visible.',
      fixCode: `import logging, sys
if hasattr(sys, "_is_gil_enabled") and sys._is_gil_enabled():
    logging.warning("GIL is enabled; free-threading inactive")` },
    { title: 'Per-tenant usage counters under-report by 3%',
      symptom: 'Billing counts from the API servers are consistently lower than the access logs. This happens only on the busiest instances.',
      diagnose: `# in the request handler, from many threads:
USAGE[tenant] = USAGE.get(tenant, 0) + tokens     # read-modify-write, no lock`,
      cause: 'The read, the add and the store are separate steps, and the <code>.get()</code> call is a point where the interpreter can switch threads. Under load, two threads read the same old value. Each adds its own tokens and stores the result, so the second store overwrites the first.',
      fix: 'Protect the update with a lock. Or send increments through a queue to a single aggregator thread.',
      fixCode: `_lock = threading.Lock()
def record(tenant: str, tokens: int) -> None:
    with _lock:
        USAGE[tenant] = USAGE.get(tenant, 0) + tokens` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print on a standard CPython 3.12 build?', code: `import sys
print(sys.getswitchinterval())`, options: ['0.001', '0.005', '0.01', '100'], answer: 1, run: true, expect: '0.005', explain: 'The default switch interval is 5 ms. It replaced the old “check every 100 bytecode ticks” scheme in 3.2. A thread that has waited that long for the GIL asks the holder to drop it.' },
    { kind: 'predict', q: 'Four threads each increment a shared counter 100,000 times. What does this print?', code: `import threading

n = 0
lock = threading.Lock()

def inc():
    global n
    for _ in range(100_000):
        with lock:
            n += 1

ts = [threading.Thread(target=inc) for _ in range(4)]
for t in ts:
    t.start()
for t in ts:
    t.join()
print(n)`, options: ['400000', 'A number below 400000 that varies between runs', '100000', 'It deadlocks'], answer: 0, run: true, expect: '400000', explain: 'Every read-modify-write happens inside the lock, so no update is lost. Remove the <code>with lock:</code> and the result <i>may</i> fall short. How often depends on the Python version and on timing. So a passing test proves nothing here.' },
    { kind: 'predict', q: 'What does this print to stdout?', code: `import threading

def boom():
    raise ValueError("bad row")

t = threading.Thread(target=boom)
t.start()
t.join()
print("main continues")`, options: ['Nothing: ValueError propagates out of <code>join()</code>', 'main continues (the traceback goes to stderr)', 'main continues, then ValueError at exit', 'RuntimeError: thread failed'], answer: 1, run: true, expect: 'main continues', explain: 'An exception in a thread ends that thread only. <code>threading.excepthook</code> prints the traceback to stderr, and <code>join()</code> returns normally. To get the exception re-raised in the caller, use <code>concurrent.futures</code>: <code>future.result()</code> raises it.' },
    { kind: 'concept', q: 'Pure-Python CPU work takes 8 s in one thread. You split it across 4 threads on an 8-core machine (default 3.12 build). Roughly how long does it take?', options: ['About 2 s', 'About 1 s', 'About 8 s, often a little more', 'About 32 s'], answer: 2, explain: 'Only one thread executes bytecode at a time. So the CPU work still runs serially, plus switching overhead. For a parallel speed-up you need processes or the free-threaded build.' },
    { kind: 'concept', q: 'Which of these does <b>not</b> release the GIL while it runs?', options: ['<code>time.sleep(1)</code>', '<code>sock.recv(4096)</code> waiting for data', 'A pure-Python <code>for</code> loop summing a list', '<code>hashlib.sha256(big_bytes)</code> on a large buffer'], answer: 2, explain: 'Executing bytecode always holds the GIL. The interpreter only <i>forces</i> a switch every 5 ms. Sleeping, blocking socket calls and hashing large buffers release the GIL around their C-level work.' },
    { kind: 'concept', q: 'Why is <code>counter += 1</code> on a shared global not atomic?', options: ['Python ints are mutable', 'It compiles to several bytecodes (load, add, store) and a thread switch can happen between them', 'The GIL is released during integer addition', 'Globals are copied per thread'], answer: 1, explain: 'Run <code>dis.dis</code> on it: <code>LOAD_GLOBAL</code>, <code>LOAD_CONST</code>, <code>BINARY_OP (+=)</code>, <code>STORE_GLOBAL</code>. Ints are immutable. The race is between reading the old object and storing the new one. Current default builds rarely switch inside this exact statement, but that is an implementation detail. Use a lock.' },
    { kind: 'concept', q: 'On <code>python3.13t</code> you import a C extension that hasn’t declared support for the free-threaded build. What happens by default?', options: ['ImportError', 'The import works and the GIL stays off; you may crash', 'The GIL is re-enabled for the process and a RuntimeWarning is emitted', 'Only that module runs under a GIL'], answer: 2, explain: 'The interpreter turns the GIL back on to stay safe, and emits a <code>RuntimeWarning</code>. <code>PYTHON_GIL=0</code> or <code>-X gil=0</code> overrides that. Do this only if you know the extension is thread-safe.' },
    { kind: 'concept', q: 'Which is guaranteed safe to call from many threads without your own lock, in both the default and the free-threaded build?', options: ['<code>shared_list.append(x)</code>', '<code>d[k] = d.get(k, 0) + 1</code>', '<code>if x not in s: s.add(x); n += 1</code>', '<code>obj.total = obj.total + v</code>'], answer: 0, explain: 'A single built-in operation on a list or dict keeps the object consistent. The GIL guarantees this in the default build. Per-object locks guarantee it in the free-threaded build. The other options are compound read-modify-write sequences.' }
  ],
  interview: [
    { q: 'What is the GIL, and why does CPython have it?', a: '<p>A per-interpreter mutex that a thread must hold to execute Python bytecode. It has three benefits:</p><ul><li>Reference counting and the internals of built-in objects stay safe without fine-grained locks.</li><li>Single-threaded code stays fast.</li><li>C extensions are easy to write: they can assume no other thread touches Python objects while they run.</li></ul><p>The cost: Python code in one process never runs in parallel.</p>', lvl: 'core' },
    { q: 'What exactly does the GIL protect, and what doesn’t it?', a: '<p>It protects the interpreter: refcounts, allocator state, and the internal consistency of an object during a single built-in operation (<code>list.append</code>, or <code>dict[k] = v</code> with built-in keys). It does <b>not</b> make sequences of operations atomic. The interpreter can switch threads at many points, such as calls and loop jumps, and Python does not promise where. So <code>x += 1</code>, check-then-set, and iterating a container that another thread mutates are still races.</p>', fu: 'Can <code>d[k] = v</code> release the GIL midway? (Yes, if <code>k</code> has a <code>__hash__</code> or <code>__eq__</code> written in Python, because that runs bytecode.)', lvl: 'core' },
    { q: 'How does a thread switch happen?', a: '<ol><li>Since 3.2, a thread that wants the GIL waits on a condition variable for the switch interval (5 ms).</li><li>If the GIL is still held, the waiting thread sets a “drop request” flag.</li><li>The running thread checks a flag word (the “eval breaker”) at certain points in the bytecode loop, such as backward jumps and calls. It sees the request and releases the GIL.</li><li>It then waits until another thread has taken the GIL, so the waiter really gets a turn.</li></ol><p>Separately, any blocking C call wrapped in <code>Py_BEGIN_ALLOW_THREADS</code> releases the GIL voluntarily.</p>', lvl: 'deep' },
    { q: 'When do threads help in CPython, and when don’t they?', a: '<ul><li><b>Help:</b> I/O-bound work (HTTP calls, database queries, file and socket I/O), and C code that releases the GIL (NumPy, compression, hashing).</li><li><b>Don’t help:</b> pure-Python CPU work such as parsing, loops, or transforming big JSON documents. Use processes, vectorized C code (NumPy), or the free-threaded build.</li></ul>', lvl: 'core' },
    { q: 'What does PEP 703 change?', a: '<p>It adds a build option (<code>--disable-gil</code>) that removes the GIL. To stay correct without it, CPython uses:</p><ul><li><b>biased reference counting</b>: cheap non-atomic updates by the owning thread, atomic updates by other threads;</li><li>immortal objects, and objects with deferred refcounting;</li><li>the mimalloc allocator;</li><li>per-object locks (“critical sections”) inside built-in containers.</li></ul><p>The cycle collector stops the world (pauses all threads) while it runs.</p><p>In 3.13 the free-threaded build is experimental and noticeably slower single-threaded. Part of the reason: the specializing interpreter (which rewrites hot bytecode into faster type-specific versions) is off in that build. 3.14 made the build officially supported (PEP 779) and turned the specializing interpreter on. The 3.14 docs put the single-threaded cost at roughly 5–10%. In 3.15 the build is still optional. The default build still has a GIL.</p>', fu: 'How do you detect it at run time? (<code>sysconfig.get_config_var("Py_GIL_DISABLED")</code> for the build, <code>sys._is_gil_enabled()</code> for the current state.)', lvl: 'deep' },
    { q: 'Does the free-threaded build make existing threaded Python code correct?', a: '<p>No. It makes races that were rare under the GIL more likely, because threads now run at the same time. Built-in containers stay internally consistent, but your compound operations still need locks. C extensions must also be audited for thread safety. That is why each one must opt in.</p>', lvl: 'core' },
    { q: 'What alternatives to the free-threaded build exist for CPU parallelism?', a: '<ul><li><code>multiprocessing</code> / <code>ProcessPoolExecutor</code>: separate processes, each with its own GIL. Data is pickled (serialized) between them.</li><li>C extensions, NumPy, Numba or Cython code that releases the GIL.</li><li>Sub-interpreters: several interpreters in one process. PEP 684 (3.12) gave each its own GIL at the C-API level. 3.14 added the Python-level <code>concurrent.interpreters</code> module and <code>InterpreterPoolExecutor</code>.</li></ul>', lvl: 'deep' },
    { q: 'What is the “convoy effect” with the GIL?', a: '<p>An I/O-bound thread shares a process with a CPU-bound one. Each time its I/O completes, it must wait to re-acquire the GIL. It waits up to one switch interval before it may request a drop. Then it waits for the holder to reach its next check. Many short I/O operations therefore get much slower. The fix is to move CPU work into another process.</p>', lvl: 'deep' },
    { q: 'How does this compare with Java threads?', a: '<p>Java Virtual Machine (JVM) threads run bytecode in parallel on all cores. Correctness comes from the Java Memory Model, <code>synchronized</code>, <code>volatile</code> and <code>java.util.concurrent</code>. CPython’s default build runs one thread’s bytecode at a time. So a thread pool is a tool for overlapping waits, not for parallel computation. Both languages still need locks. The free-threaded build moves Python closer to the Java model.</p>', lvl: 'core' },
    { q: 'Why is <code>asyncio</code> not affected by the GIL?', a: '<p>It runs everything in one thread, so no other thread competes for the GIL. It gets concurrency by switching between coroutines at <code>await</code> points, while the event loop waits on many sockets at once. It shares the GIL’s limit, though: CPU work in one coroutine blocks every other coroutine. See <a href="asyncio.html">asyncio event loop</a>.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Startup check for the free-threaded build', lang: 'python', code: `import logging
import os
import sys
import sysconfig

log = logging.getLogger("runtime")

def report_runtime() -> dict[str, object]:
    built_ft = bool(sysconfig.get_config_var("Py_GIL_DISABLED"))
    gil_on = sys._is_gil_enabled() if hasattr(sys, "_is_gil_enabled") else True
    info = {
        "python": sys.version.split()[0],
        "free_threaded_build": built_ft,
        "gil_enabled": gil_on,
        "cpus": os.cpu_count(),
        "switch_interval_s": sys.getswitchinterval(),
    }
    if built_ft and gil_on:
        log.warning("free-threaded build but GIL is enabled (an extension re-enabled it?)")
    log.info("runtime %s", info)
    return info`, note: 'Call it once at startup, after importing your heavy dependencies. Then a re-enabled GIL shows up in the logs.' },
    { title: 'Threads for I/O, processes for CPU', lang: 'python', code: `from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import httpx

def download(url: str) -> bytes:                  # I/O-bound: GIL released while waiting
    return httpx.get(url, timeout=30).content

def extract_text(pdf: bytes) -> str:              # CPU-bound pure Python
    ...

def ingest(urls: list[str]) -> list[str]:
    with ThreadPoolExecutor(max_workers=32) as io_pool, \\
         ProcessPoolExecutor() as cpu_pool:
        blobs = io_pool.map(download, urls)
        return list(cpu_pool.map(extract_text, blobs, chunksize=4))`, note: 'Each stage gets the executor that matches what it is bound by.' },
    { title: 'Java comparison: the same counter', lang: 'java', code: `// Java: threads run in parallel on all cores. The race is the same as in Python.
class Counter {
    private int n;                                  // n++ is load/add/store: racy
    private final AtomicInteger safe = new AtomicInteger();
    synchronized void incLocked() { n++; }          // ≈ with lock: n += 1
    void incAtomic() { safe.incrementAndGet(); }    // no direct stdlib equivalent in Python
}

// CPU-bound work: a fixed pool *does* scale in Java...
ExecutorService pool = Executors.newFixedThreadPool(Runtime.getRuntime().availableProcessors());
// ...in default CPython you need ProcessPoolExecutor for the same effect.`, note: 'The correctness rules carry over from Java unchanged. Only the speed-up story is different.' }
  ]
});
