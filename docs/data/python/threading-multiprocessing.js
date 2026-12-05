IA.register({
  track: 'python',
  slug: 'threading-multiprocessing',
  title: 'Threads vs processes',
  tagline: 'Threads share one heap. In the default build they also share one Global Interpreter Lock (GIL), so they overlap waiting but never run Python code in parallel. Processes each get their own interpreter and run truly in parallel. The price: every argument and result is <b>pickled</b> (turned into bytes) and sent through a pipe, and every worker holds its <b>own copy</b> of the data. <code>concurrent.futures</code> gives both the same API.',
  tldr: {
    problem: 'The wrong executor costs you speed or correctness. Threads on CPU-heavy Python code give no speed-up. Processes fail in other ways: they can’t pickle a lambda, they change a copy instead of your data, they deadlock after <code>fork</code>, or they ship a 500 MB DataFrame with every task.',
    model: '<b>Threads:</b> one process, shared objects, hand-off by reference. Protect multi-step updates with locks, or pass work through queues. <b>Processes:</b> separate memory. Each task is pickled (functions by <i>qualified name</i>, data by value), sent through a pipe and rebuilt in the worker. The result travels back the same way. The <b>start method</b> (fork, spawn or forkserver) decides how a worker begins: as a copy of the parent, or by re-importing your main module.',
    hook: '“I passed a dict to a <code>multiprocessing</code> worker and updated it. Why is the parent’s dict unchanged?” The worker received an unpickled copy. Processes share nothing unless you set it up on purpose: queues, pipes, <code>shared_memory</code> or a Manager.',
    facts: [
      { v: 'min(32, cpus + 4)', l: 'default <code>max_workers</code> of <code>ThreadPoolExecutor</code> (3.8+; since 3.13 “cpus” means <code>os.process_cpu_count()</code>). <code>ProcessPoolExecutor</code> defaults to the CPU count' },
      { v: 'fork → forkserver', l: 'the default start method on Linux changed in 3.14. macOS has defaulted to spawn since 3.8. Windows only has spawn' },
      { v: 'by name', l: 'how pickle sends functions: as <code>module.qualname</code>. Lambdas and nested functions have no importable name, so you can’t send them to a process' }
    ]
  },
  intro: {
    what: 'Python has two ways to do several things at once without asyncio. <b>Threads</b> run inside one program and share all its data. They are light and good at waiting on networks and disks. In the normal build, though, only one thread runs Python code at a time. <b>Processes</b> are separate programs, each with its own memory and interpreter. They can use every CPU core, but they must copy data to talk to each other.',
    analogy: { icon: '🍳', title: 'One kitchen vs several kitchens', text: 'Threads are cooks sharing one kitchen. They all reach the same fridge (memory) instantly. They must not grab the same pan at once (locks). And there is one stove burner for Python work (the GIL). Processes are separate kitchens, each with its own stove and its own copy of the ingredients. They cook truly in parallel. Anything they share must be packed, carried over and unpacked (pickling).' },
    steps: [
      { t: 'Same API for both', d: '<code>concurrent.futures</code> lets you switch by changing one class name.', code: 'from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor\n\nwith ThreadPoolExecutor() as ex:          # or ProcessPoolExecutor()\n    results = list(ex.map(fetch, urls))' },
      { t: 'Threads share data', d: 'A worker thread sees the same objects as the main thread and can change them. Changes are visible at once. That is also how race conditions happen.' },
      { t: 'Processes copy data', d: '<code>pickle</code> turns each argument into bytes. The bytes go to the worker, which rebuilds the object. The worker then changes its own copy, not yours.' },
      { t: 'Guard the entry point', d: 'With the <i>spawn</i> start method (macOS, Windows), each worker re-imports your main file. So all top-level code that starts work must sit inside this guard.', code: 'if __name__ == "__main__":\n    with ProcessPoolExecutor() as ex:\n        print(list(ex.map(square, range(10))))' },
      { t: 'Pick by bottleneck', d: 'Waiting on HTTP, a database or files → threads (or asyncio). Computing in pure Python → processes. See <a href="concurrency-choice.html">Choosing a concurrency model</a>.' }
    ],
    terms: [
      ['thread', 'An independent flow of execution inside a process. It shares the process’s memory.'],
      ['process', 'A running program with its own memory. In Python it also has its own interpreter and its own GIL.'],
      ['GIL', 'Global Interpreter Lock: a lock that lets only one thread per interpreter run Python bytecode at a time (default build).'],
      ['pickle', 'Python’s built-in format for turning objects into bytes and back (serialization). Processes use it to exchange objects.'],
      ['start method', 'How a worker process is created: <code>fork</code> (copy the parent), <code>spawn</code> (start a fresh interpreter) or <code>forkserver</code> (fork from a clean helper process).'],
      ['Future', 'A placeholder for a result that isn’t ready yet. Read it with <code>.result()</code>, <code>.exception()</code> and <code>.done()</code>.'],
      ['race condition', 'A bug whose outcome depends on which thread touches shared data first.']
    ]
  },
  visual: {
    title: 'One task, two executors',
    caption: 'Switch between <b>ThreadPoolExecutor</b> and <b>ProcessPoolExecutor</b>, then press <b>Play</b> or <b>Step</b>. Follow one <code>submit(fn, big_df)</code> call. With threads, it passes a reference into a shared heap. With processes, it is pickled into bytes, piped to another interpreter and rebuilt as a copy. Watch where the worker’s write to <code>cache</code> ends up.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'What can be pickled?', code: `import functools, os, pickle, threading

def make_local():
    def local(x):
        return x
    return local

candidates = {
    "module-level function": os.path.join,
    "partial of it": functools.partial(os.path.join, "/data"),
    "lambda": lambda x: x,
    "nested function": make_local(),
    "generator": (x for x in range(3)),
    "threading.Lock": threading.Lock(),
    "dict of data": {"rows": [1, 2, 3]},
}
for name, obj in candidates.items():
    try:
        blob = pickle.dumps(obj)
        print(f"ok    {name:22} {len(blob):4} bytes")
    except Exception as e:
        print(f"FAIL  {name:22} {type(e).__name__}: {str(e)[:55]}")

print(pickle.dumps(os.path.join))   # just a reference: module + name, no code`, note: 'Functions travel <i>by name</i>, and the worker imports that same name. In a real script, your own top-level functions pickle like <code>os.path.join</code>. This playground runs code in an anonymous namespace, so functions you define here can’t be found by name.' },
      { label: 'A process gets a copy', code: `import pickle

state = {"seen": [], "config": {"retries": 3}}

def worker_side(blob):
    data = pickle.loads(blob)        # what a worker process receives
    data["seen"].append("worker")    # mutates its own copy
    return pickle.dumps(data)        # results travel back as bytes too

blob = pickle.dumps(state)
returned = pickle.loads(worker_side(blob))

print("parent's state:", state)
print("returned copy :", returned)
print("same object?  ", returned is state)`, note: 'This is what <code>ProcessPoolExecutor</code> does to each argument and return value, minus the pipe.' },
      { label: 'Future mechanics', code: `from concurrent.futures import Future, as_completed

f = Future()
f.add_done_callback(lambda fut: print("callback sees:", fut.result()))
print("done?", f.done())
f.set_result(42)                 # an executor's worker does this
print("done?", f.done(), "result:", f.result())

g = Future()
g.set_exception(ValueError("bad row 17"))
print("exception stored, nothing raised yet:", repr(g.exception()))
try:
    g.result()                   # re-raised only here
except ValueError as e:
    print("raised at .result():", e)

futs = [Future() for _ in range(3)]
for i in (2, 0, 1):              # finish in a different order
    futs[i].set_result(i)
print("as_completed:", [x.result() for x in as_completed(futs)])` },
      { label: 'Pickle cost per task', code: `import pickle, time

rows = [{"id": i, "text": "lorem ipsum " * 20, "score": i / 7} for i in range(50_000)]

t0 = time.perf_counter()
blob = pickle.dumps(rows, protocol=pickle.HIGHEST_PROTOCOL)
t1 = time.perf_counter()
pickle.loads(blob)
t2 = time.perf_counter()

print(f"payload: {len(blob)/1e6:.1f} MB")
print(f"dumps {1000*(t1-t0):.0f} ms, loads {1000*(t2-t1):.0f} ms")
print("x 1000 tasks if you pass it to every submit() call!")
print("cheaper: send a path or an id, or load it once per worker with initializer=")` },
      { label: 'Lock vs RLock', code: `import threading

lock = threading.Lock()
rlock = threading.RLock()

with lock:
    # a second acquire from the same thread would block forever; test without blocking
    print("Lock re-acquire:", lock.acquire(blocking=False))

with rlock:
    print("RLock re-acquire:", rlock.acquire(blocking=False))
    rlock.release()

cond = threading.Condition()
print("Condition wraps an RLock by default:", type(cond._lock).__name__)

ev = threading.Event()
print("event set?", ev.is_set()); ev.set(); print("event set?", ev.is_set())`, note: 'This playground runs on WebAssembly and can’t start real threads. The synchronization objects themselves still work. An <code>RLock</code> (re-entrant lock) can be acquired again by the thread that already holds it.' }
    ]
  },
  gotchas: [
    { trap: 'Sending lambdas or nested functions to a process pool', code: `with ProcessPoolExecutor() as ex:
    ex.map(lambda p: parse(p, strict=True), paths)
# PicklingError / AttributeError: Can't pickle <function <lambda> ...>`, why: 'Pickle stores a function as <code>module.qualname</code>, and the worker imports that name. A lambda, or a function defined inside another function, has no importable name. So pickling raises <code>PicklingError</code> (or <code>AttributeError</code>).', fix: 'Use a module-level function. Bind fixed arguments with <code>functools.partial(parse, strict=True)</code>: partials of top-level functions pickle fine.' },
    { trap: 'No <code>__main__</code> guard with spawn', code: `# main.py, run on macOS or Windows
pool = ProcessPoolExecutor()          # at module level
results = list(pool.map(work, items))`, why: 'A spawned worker starts a fresh interpreter. It imports your main module (as <code>__mp_main__</code>) to find <code>work</code>. Unguarded top-level code then runs again in every child. multiprocessing refuses to start processes during that start-up phase. It raises <code>RuntimeError: An attempt has been made to start a new process before the current process has finished its bootstrapping phase</code>.', fix: 'Put everything that starts work under <code>if __name__ == "__main__":</code>. Keep the module’s top level to definitions only.' },
    { trap: 'Forking a process that already has threads', why: '<code>fork()</code> copies only the thread that called it. Other threads may hold locks at that instant: in logging handlers, connection pools, OpenSSL or the memory allocator. The child gets those locks in the locked state, and no thread exists there to release them. The child can then hang forever. Since 3.12, <code>os.fork()</code> in a multi-threaded process emits a <code>DeprecationWarning</code>.', fix: 'Use <code>multiprocessing.get_context("spawn")</code> or <code>"forkserver"</code> (the Linux default from 3.14). Pass it to <code>ProcessPoolExecutor</code> as <code>mp_context=</code>.' },
    { trap: 'Exceptions disappearing inside futures', code: `for p in paths:
    ex.submit(process, p)      # futures discarded: failures are silent`, why: 'A future stores the exception. Nothing is raised until someone calls <code>.result()</code>. With <code>map</code>, the exception is raised when iteration reaches that item, and iteration stops there.', fix: '<ul><li>Keep the futures and check each one with <code>as_completed</code> and <code>.result()</code>.</li><li>Log each failure together with its input.</li><li>Fail the job if any task failed.</li></ul>' },
    { trap: 'Shipping a big object with every task', code: `ex.map(score, [(big_df, row_id) for row_id in ids])   # big_df pickled per task`, why: 'Each task’s arguments are pickled separately. With a large object, pickling and copying take longer than the real work. Memory also spikes in every worker.', fix: '<ul><li>Load the object once per worker: <code>initializer=</code> and <code>initargs=</code> store it in a module global.</li><li>Send ids or file paths instead of data.</li><li>For big numeric arrays, use <code>multiprocessing.shared_memory</code>.</li><li>For many small tasks, pass <code>chunksize</code> to <code>map</code> to send them in batches.</li></ul>' },
    { trap: 'Assuming the GIL makes thread code race-free', code: `if user_id not in sessions:          # check
    sessions[user_id] = open_session()  # act: two threads can both get here`, why: 'Under the GIL, a single built-in operation such as <code>d[k] = v</code> is atomic (it can’t be interrupted halfway). A sequence of operations is not. Another thread can run between the check and the act, so both threads open a session. On the free-threaded build, this window is wider.', fix: '<ul><li>Hold a <code>Lock</code> around the check-then-act.</li><li>For the simple case, use <code>dict.setdefault</code>.</li><li>Or route updates through a <code>queue.Queue</code>, so only one thread owns the state.</li></ul>' },
    { trap: 'Daemon threads and abrupt exit', why: 'A daemon thread is a background thread that doesn’t keep the program alive. At interpreter exit, daemon threads are stopped wherever they are, so files can be half-written and buffers left unflushed. Non-daemon threads do the opposite: they keep the process alive. That is why a forgotten background thread makes a script “hang” at the end.', fix: 'Give each background thread a stop <code>Event</code>, and <code>join()</code> it on shutdown. Use daemon threads only for work that is safe to lose.' }
  ],
  scenarios: [
    { title: 'ProcessPoolExecutor made scoring 3× slower than a loop',
      symptom: 'A batch job scores 200k rows against a 300 MB feature table. With <code>ProcessPoolExecutor(8)</code> it takes 3× longer than a single-process loop. Memory peaks at 10 GB.',
      diagnose: `$ py-spy top --pid <parent>
  58%  _pickle.Pickler.dump   (concurrent/futures/process.py)
# the parent spends most of its time serialising arguments`,
      diagnoseLang: 'bash',
      cause: 'Each task was <code>(features_df, row)</code>. So the 300 MB table was pickled, piped and unpickled once per task, and copies piled up in the workers.',
      fix: 'Load the table once per worker with an initializer. Send only row ids, in chunks.',
      fixCode: `_features = None

def _init(path: str) -> None:
    global _features
    _features = load_features(path)          # once per worker process

def score(row_id: int) -> float:
    return model_score(_features, row_id)

if __name__ == "__main__":
    with ProcessPoolExecutor(8, initializer=_init, initargs=("features.parquet",)) as ex:
        scores = list(ex.map(score, row_ids, chunksize=500))` },
    { title: 'Workers hang forever right after start-up (Linux only)',
      symptom: 'A service starts a metrics-exporter thread at import time. Later it creates a <code>multiprocessing.Pool</code>. Now and then a worker hangs before doing any work. <code>py-spy dump</code> shows it waiting to acquire a lock inside <code>logging</code>.',
      diagnose: `$ py-spy dump --pid <stuck-child>
Thread 0x7F.. (idle): "MainThread"
    acquire (threading.py)
    handle (logging/__init__.py)          # lock copied in the "held" state
$ python -W error::DeprecationWarning app.py   # 3.12+: fork with threads warns`,
      diagnoseLang: 'bash',
      cause: 'Before 3.14, the default start method on Linux was <code>fork</code>. The fork happened while the exporter thread held the logging handler’s lock. The child inherited the lock in its locked state, but not the thread that would release it.',
      fix: 'Create pools from an explicit spawn or forkserver context. Start background threads only after the workers exist, or start them inside the workers.',
      fixCode: `import multiprocessing as mp
from concurrent.futures import ProcessPoolExecutor

ctx = mp.get_context("forkserver")   # or "spawn"
with ProcessPoolExecutor(max_workers=4, mp_context=ctx) as ex:
    ...` },
    { title: 'Nightly import “succeeded” with 30% of files missing',
      symptom: 'The job exits with status 0 and logs “done”. Yet a third of the documents never reach the search index.',
      diagnose: `futures = [ex.submit(index_file, p) for p in paths]
# ... nothing ever calls f.result() ...
print(sum(f.exception() is not None for f in futures))   # 6214`,
      cause: 'Workers raised exceptions (timeouts, bad encodings). Each one was stored in a future that nobody read. So the job never learned that anything failed.',
      fix: '<ul><li>Consume every future.</li><li>Record each failure with the input that caused it.</li><li>Exit non-zero when any task failed.</li></ul>',
      fixCode: `failed = []
with ThreadPoolExecutor(16) as ex:
    futs = {ex.submit(index_file, p): p for p in paths}
    for f in as_completed(futs):
        try:
            f.result()
        except Exception:
            log.exception("indexing failed: %s", futs[f])
            failed.append(futs[f])
if failed:
    raise SystemExit(f"{len(failed)} files failed")` },
    { title: 'OOM-killed after adding workers to an embedding pipeline',
      symptom: 'The team raised <code>ProcessPoolExecutor</code> from 4 to 16 workers on a 32 GB node. Within minutes, Kubernetes killed the pod for running out of memory (OOM-killed).',
      diagnose: `$ ps -o pid,rss,cmd --ppid <parent>   # each worker ~2.5 GB RSS: one model per process`,
      diagnoseLang: 'bash',
      cause: 'Every worker process loads its own copy of the embedding model, about 2.5 GB of resident memory (RSS) each. Memory grows linearly with the worker count. The extra workers didn’t add speed either: the library’s inference already used several cores per call.',
      fix: 'The heavy work runs in native code that releases the GIL. So use one process with a thread pool that shares a single model, or only a few processes. If workers leak memory over time, recycle them with <code>max_tasks_per_child</code> (3.11+).',
      fixCode: `model = load_model()                       # one copy in memory
with ThreadPoolExecutor(max_workers=8) as ex:   # inference releases the GIL
    vectors = list(ex.map(model.encode, batches))` }
  ],
  puzzles: [
    { kind: 'predict', q: 'Tasks finish in reverse order. What does this print?', code: `from concurrent.futures import ThreadPoolExecutor
import time

def work(n):
    time.sleep(0.05 * (3 - n))   # n=0 is the slowest
    return n * 10

with ThreadPoolExecutor(max_workers=3) as ex:
    print(list(ex.map(work, [0, 1, 2])))`, options: ['[20, 10, 0]', '[0, 10, 20]', 'It depends on timing', '[0, 1, 2]'], answer: 1, run: true, expect: '[0, 10, 20]', explain: '<code>Executor.map</code> always yields results in <b>input order</b>. It waits for a slower item if needed. Use <code>as_completed</code> when you want results in the order they finish.' },
    { kind: 'predict', q: 'What does this print?', code: `import multiprocessing as mp

data = [1, 2, 3]

def child():
    data.append(4)
    print("child", data)

if __name__ == "__main__":
    p = mp.Process(target=child)
    p.start()
    p.join()
    print("parent", data)`, options: ['child [1, 2, 3, 4]<br>parent [1, 2, 3, 4]', 'child [1, 2, 3, 4]<br>parent [1, 2, 3]', 'parent [1, 2, 3]<br>child [1, 2, 3, 4]', 'PicklingError'], answer: 1, run: true, expect: 'child [1, 2, 3, 4]\nparent [1, 2, 3]', explain: 'The child has its own memory. With fork it is a copy of the parent’s. With spawn or forkserver, the child imports the module afresh. Either way, its <code>append</code> changes only its own list. The parent prints after <code>join()</code>, so the order is fixed.' },
    { kind: 'predict', q: 'What does this print to stdout?', code: `from concurrent.futures import ThreadPoolExecutor

def boom():
    raise ValueError("bad input")

with ThreadPoolExecutor() as ex:
    f = ex.submit(boom)
print("no crash")
print(type(f.exception()).__name__)
try:
    f.result()
except ValueError as e:
    print("raised:", e)`, options: ['ValueError traceback, nothing else', 'no crash<br>ValueError<br>raised: bad input', 'no crash<br>None', 'raised: bad input<br>no crash<br>ValueError'], answer: 1, run: true, expect: 'no crash\nValueError\nraised: bad input', explain: 'The future captures the exception. Leaving the <code>with</code> block waits for the task, but doesn’t raise. <code>.exception()</code> returns the exception object. <code>.result()</code> re-raises it in the caller.' },
    { kind: 'predict', q: 'Which objects survive pickling?', code: `import pickle

def square(x):
    return x * x

for name, obj in [("top-level", square), ("lambda", lambda x: x * x)]:
    try:
        pickle.dumps(obj)
        print(name, "ok")
    except (pickle.PicklingError, AttributeError):
        print(name, "fails")`, options: ['top-level ok<br>lambda ok', 'top-level ok<br>lambda fails', 'top-level fails<br>lambda fails', 'top-level fails<br>lambda ok'], answer: 1, run: true, expect: 'top-level ok\nlambda fails', explain: 'Pickle saves a function as a reference (<code>__main__.square</code>). A lambda’s name is <code>&lt;lambda&gt;</code>. That name can’t be looked up as an attribute of its module, so pickling fails. This is why <code>ProcessPoolExecutor</code> rejects lambdas.' },
    { kind: 'predict', q: 'A producer and one consumer thread share a queue and a sentinel value. What does this print?', code: `import queue
import threading

q = queue.Queue()
out = []

def consumer():
    while (item := q.get()) is not None:
        out.append(item * 2)

t = threading.Thread(target=consumer)
t.start()
for i in range(3):
    q.put(i)
q.put(None)
t.join()
print(out)`, options: ['[0, 2, 4]', '[]', 'The order varies', 'It never terminates'], answer: 0, run: true, expect: '[0, 2, 4]', explain: '<code>queue.Queue</code> is thread-safe and first-in, first-out (FIFO). <code>get()</code> blocks until an item arrives. With one consumer, items come out in the order they were put. The <code>None</code> is a sentinel (a “stop” marker): it ends the loop, so <code>join()</code> returns.' },
    { kind: 'concept', q: 'On macOS, a script without an <code>if __name__ == "__main__":</code> guard creates a <code>ProcessPoolExecutor</code> at module level. What happens?', options: ['It works, because macOS uses fork', 'Each worker re-imports the main module and runs the pool code again; multiprocessing then raises a RuntimeError about the bootstrapping phase', 'The workers share the parent’s memory without any error', 'Only the first task fails'], answer: 1, explain: 'macOS defaults to <b>spawn</b> (3.8+). Each child starts a fresh interpreter and imports your main module to find the target function. Without the guard, that import tries to start processes again. multiprocessing detects this and raises <code>RuntimeError</code>.' },
    { kind: 'concept', q: 'Why can <code>fork()</code> deadlock the child when the parent runs other threads?', options: ['fork() copies all threads, which then fight over the GIL', 'The child gets only the forking thread, but inherits every lock in its current state, including locks held by threads that don’t exist in the child', 'fork() releases all locks', 'The GIL is not copied'], answer: 1, explain: 'Say a logging thread or a connection-pool thread holds a lock at fork time. In the child, that lock stays locked forever. 3.12 warns about forking a multi-threaded process. 3.14 changed the default start method on Linux to forkserver.' },
    { kind: 'concept', q: 'You submit tasks that take 3 s, 1 s and 2 s (in that order) to a 3-thread pool, then iterate <code>as_completed(futures)</code>. In what order do they usually arrive?', options: ['3 s, 1 s, 2 s (submission order)', '1 s, 2 s, 3 s (completion order)', 'Random', '2 s, 1 s, 3 s'], answer: 1, explain: '<code>as_completed</code> yields each future as it finishes. Use it to “handle results as soon as possible”. Use <code>map</code> when you need “results in input order”.' }
  ],
  interview: [
    { q: 'When do you use threads, and when processes, in Python?', a: '<ul><li><b>Threads</b> for input/output-bound (I/O-bound) work: network calls, database queries, file access. Also for C libraries that release the GIL. They are cheap to start, share memory and need no serialization.</li><li><b>Processes</b> for CPU-bound pure-Python work. Each has its own GIL, so they scale across cores. They cost start-up time, memory per worker, and pickling of every argument and result.</li><li><b>asyncio</b> usually beats both for thousands of concurrent connections.</li></ul>', lvl: 'core' },
    { q: 'What are the multiprocessing start methods?', a: '<ul><li><b>fork</b>: the child is a copy-on-write clone of the parent. It is fast and inherits everything, but unsafe when the parent has threads. Default on Linux up to 3.13.</li><li><b>spawn</b>: a fresh interpreter imports your main module and receives the target by pickle. It is safe but slower. It needs picklable targets and a <code>__main__</code> guard. Default on macOS (3.8+) and Windows.</li><li><b>forkserver</b>: a clean, single-threaded server process forks each new worker on request. Default on Linux from 3.14.</li></ul>', fu: 'How do you pick one per pool? (Pass <code>mp_context=multiprocessing.get_context("spawn")</code>.)', lvl: 'core' },
    { q: 'What does <code>ProcessPoolExecutor.submit</code> do under the hood?', a: '<ol><li>It wraps the call in a work item and a Future.</li><li>A feeder thread in the parent pickles <code>(fn, args, kwargs)</code> and writes it to a call queue (a pipe).</li><li>A worker process reads and unpickles it, imports <code>fn</code> by name and runs it.</li><li>The worker pickles the result or the exception and sends it back on a result queue.</li><li>A management thread in the parent sets the Future’s result.</li></ol><p>If a worker dies abruptly, every pending future fails with <code>BrokenProcessPool</code>, and the pool accepts no new work.</p>', lvl: 'deep' },
    { q: 'How do processes share state?', a: '<ul><li>Message passing: <code>multiprocessing.Queue</code> or <code>Pipe</code> (objects are pickled).</li><li>Shared memory: <code>Value</code>/<code>Array</code> for simple values. <code>multiprocessing.shared_memory</code> (3.8+) for raw buffers, usually wrapped as NumPy arrays.</li><li>A <code>Manager</code>: a server process that holds real objects. Others reach them through proxies. Convenient, but slow.</li><li>External stores: Redis, a database, files.</li></ul><p>Prefer passing messages and returning results over sharing mutable state.</p>', lvl: 'core' },
    { q: 'How do you keep shared state safe between threads?', a: '<ul><li>Avoid sharing: give each piece of state one owner thread, and talk to it through <code>queue.Queue</code>.</li><li>If you must share, protect every multi-step update with a <code>Lock</code>. Use an <code>RLock</code> if the same thread may re-enter.</li><li>Use <code>Condition</code> or <code>Event</code> to signal between threads.</li><li>Keep critical sections (the code run while holding a lock) small.</li><li>Share immutable objects freely.</li></ul><p>The rules match Java’s. Python has no <code>java.util.concurrent</code>-sized toolbox, so queues and locks do most of the work.</p>', lvl: 'core' },
    { q: '<code>map</code> vs <code>submit</code> + <code>as_completed</code>?', a: '<p><code>map(fn, iterable, chunksize=…)</code> returns results lazily, in input order. It raises the first exception when iteration reaches it. For process pools, <code>chunksize</code> sends items in batches to cut per-task overhead. <code>submit</code> returns one Future per call. With <code>as_completed</code> you can handle results as they finish, attach context to failures, or cancel the rest. Before 3.14, <code>map</code> submits every item up front, with no backpressure. 3.14 added <code>buffersize=</code> to cap how many tasks are in flight.</p>', lvl: 'core' },
    { q: 'What happens when you leave a <code>with ThreadPoolExecutor()</code> block?', a: '<p><code>__exit__</code> calls <code>shutdown(wait=True)</code>. The pool stops accepting tasks and waits for all submitted ones to finish. It doesn’t raise their exceptions. Since 3.9, <code>cancel_futures=True</code> drops queued tasks that haven’t started. You can’t kill a running thread, so design long tasks to check a stop flag.</p>', lvl: 'core' },
    { q: 'Why can’t you pickle a lambda, and how do you send configuration to a worker?', a: '<p>Pickle sends a function by reference: <code>module</code> plus <code>qualname</code>. The worker imports that name. Lambdas and nested functions can’t be reached by name. To send configuration:</p><ul><li>pass it as arguments of a top-level function;</li><li>bind it with <code>functools.partial</code>;</li><li>or use the pool’s <code>initializer</code>/<code>initargs</code> to set per-worker globals once.</li></ul>', fu: 'What else can’t be pickled? (Anything tied to resources inside one process: locks, open sockets and files, database connections, generators.)', lvl: 'core' },
    { q: 'What is copy-on-write and why does Python defeat it?', a: '<p>Copy-on-write: after <code>fork</code>, parent and child share the same physical memory pages until one of them writes to a page. CPython writes to an object even when you only reference it, because it updates the object’s reference count. The garbage collector’s scans write too. So pages that hold Python objects get copied over time, and each worker’s memory grows toward the parent’s size. Two things help: <code>gc.freeze()</code> before forking, and immortal objects (3.12), whose counts never change. Data in NumPy buffers or <code>mmap</code> stays shared. See <a href="memory-gc.html">Memory &amp; garbage collection</a>.</p>', lvl: 'deep' },
    { q: 'How does the free-threaded build change this choice?', a: '<p>The free-threaded build has no GIL. It was experimental in 3.13 and is officially supported since 3.14. Threads can run Python bytecode in parallel, so CPU-bound work can scale with a thread pool and no pickling. The trade-offs:</p><ul><li>every dependency with C code must support it;</li><li>single-threaded code runs slower (roughly 5–10% in 3.14);</li><li>races in your code become much more likely.</li></ul><p>Processes remain the safe default for CPU parallelism today. 3.14 also added <code>InterpreterPoolExecutor</code>: workers are subinterpreters, each with its own GIL, inside one process. See <a href="gil.html">The GIL &amp; free-threading</a>.</p>', lvl: 'deep' },
    { q: 'Compare with Java’s ExecutorService.', a: '<p><code>ThreadPoolExecutor</code> ≈ <code>Executors.newFixedThreadPool</code>. <code>Future.result()</code> ≈ <code>Future.get()</code>, except that Java wraps the exception and Python re-raises it directly. The big difference: Java threads run in parallel, so one JVM with a thread pool covers both I/O and CPU work. In CPython, CPU parallelism needs separate processes. That is closer to running several JVMs that pass serialized messages to each other.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Production-ready process pool', lang: 'python', code: `import logging
import multiprocessing as mp
from concurrent.futures import ProcessPoolExecutor, as_completed

log = logging.getLogger(__name__)
_model = None

def _init_worker(model_path: str) -> None:
    global _model
    _model = load_model(model_path)          # once per process, not per task

def classify(doc_id: str) -> tuple[str, str]:
    text = fetch_text(doc_id)                # send ids, not big objects
    return doc_id, _model.predict(text)

def run(doc_ids: list[str], model_path: str) -> dict[str, str]:
    ctx = mp.get_context("spawn")            # safe even if the parent has threads
    results, failed = {}, []
    with ProcessPoolExecutor(max_workers=4, mp_context=ctx,
                             initializer=_init_worker, initargs=(model_path,),
                             max_tasks_per_child=500) as ex:   # 3.11+: recycle leaky workers
        futs = {ex.submit(classify, d): d for d in doc_ids}
        for f in as_completed(futs):
            try:
                doc_id, label = f.result()
                results[doc_id] = label
            except Exception:
                log.exception("failed on %s", futs[f]); failed.append(futs[f])
    if failed:
        raise RuntimeError(f"{len(failed)} documents failed")
    return results

if __name__ == "__main__":
    print(run(load_ids(), "model.bin"))` },
    { title: 'Threads + queue: bounded fan-out to an API', lang: 'python', code: `import queue
import threading

import httpx

def fetch_all(urls: list[str], workers: int = 8) -> dict[str, int]:
    jobs: queue.Queue[str | None] = queue.Queue(maxsize=100)   # backpressure
    results: dict[str, int] = {}
    lock = threading.Lock()

    def worker() -> None:
        with httpx.Client(timeout=10) as client:              # one client per thread
            while (url := jobs.get()) is not None:
                try:
                    status = client.get(url).status_code
                except httpx.HTTPError:
                    status = -1
                with lock:                                    # results is shared
                    results[url] = status

    threads = [threading.Thread(target=worker, name=f"fetch-{i}") for i in range(workers)]
    for t in threads: t.start()
    for u in urls: jobs.put(u)
    for _ in threads: jobs.put(None)                          # one sentinel per worker
    for t in threads: t.join()
    return results`, note: 'In new code, <code>ThreadPoolExecutor</code> or <a href="asyncio.html">asyncio</a> is usually simpler. The explicit queue shows the pattern underneath.' },
    { title: 'Java comparison: ExecutorService', lang: 'java', code: `ExecutorService pool = Executors.newFixedThreadPool(8);
List<Future<Integer>> futures = urls.stream()
    .map(u -> pool.submit(() -> fetchStatus(u)))     // lambdas are fine: same JVM
    .toList();
for (Future<Integer> f : futures) {
    try { use(f.get()); }                            // ExecutionException wraps the cause
    catch (ExecutionException e) { log.error("failed", e.getCause()); }
}
pool.shutdown();

// Python ThreadPoolExecutor ≈ this, for I/O.
// Python ProcessPoolExecutor ≈ N separate JVMs + serialised messages: no shared heap,
// no lambdas, arguments copied.`, note: 'In Java, one pool type serves both I/O and CPU work. In CPython, you choose the pool by bottleneck.' }
  ]
});
