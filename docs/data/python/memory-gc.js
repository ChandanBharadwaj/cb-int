IA.register({
  track: 'python',
  slug: 'memory-gc',
  title: 'Memory & garbage collection',
  tagline: 'CPython (the standard Python interpreter) frees most objects <b>the moment their reference count reaches zero</b>. A separate <b>cycle collector</b> exists only for objects that point at each other. Know which of the two freed your object, or failed to. Then you can predict when <code>__del__</code> runs, when to use <code>weakref</code>, and what is really behind most “leaks”.',
  tldr: {
    problem: 'A Python service’s memory climbs for days. Or latency spikes every few seconds. Or a pool of forked workers uses 8× the RAM you expected. Python “has a GC”, so people assume leaks can’t happen. They can. Python keeps anything your code can still <i>reach</i>, forever. Groups of objects that point at each other (cycles) wait for a collector that may be disabled or too slow.',
    model: 'Two mechanisms. <b>Reference counting</b>: every object header holds a counter, <code>ob_refcnt</code>. Each new reference adds 1 and each dropped reference subtracts 1. At 0, CPython frees the object immediately, as predictably as leaving a scope. <b>Cyclic garbage collector (GC)</b>: CPython tracks container objects in age groups (generations). A collection finds groups whose only references come from <i>inside the group</i>, and frees them.',
    hook: '“If CPython has reference counting, why does it need a garbage collector at all?” Because after <code>a.peer = b; b.peer = a</code>, each count stays at 1 even when both names are gone. Reference counting alone can never free a cycle.',
    facts: [
      { v: 'ob_refcnt', l: 'every CPython object header carries a reference count. At 0, CPython deallocates the object immediately, inside the instruction that dropped the last reference' },
      { v: '(2000, 10, 10)', l: 'default <code>gc.get_threshold()</code> in 3.13 (700 in 3.12 and earlier). Generation 0 is collected after that many more allocations than frees of tracked objects. Each older generation is collected after 10 collections of the one below' },
      { v: 'PEP 683', l: 'Python Enhancement Proposal 683 (3.12+): <code>None</code>, <code>True</code>/<code>False</code>, small ints and some other objects are <b>immortal</b>. Their refcount is fixed and never written' }
    ]
  },
  intro: {
    what: 'Every Python value is an object stored in memory (on “the heap”). Python must decide when an object is no longer needed, so it can reuse that memory. CPython, the standard interpreter, mostly does this by <b>counting references</b>: how many names, list slots, attributes and so on point at the object. When the count drops to zero, no code can reach the object any more, so CPython frees it at once. A second helper, the <b>garbage collector</b>, cleans up groups of objects that only point at each other.',
    analogy: { icon: '🎈', title: 'Balloons on strings', text: 'Each object is a balloon. Every reference is a string tied to it, held by someone: a variable, a list, another balloon. Cut the last string and the balloon floats away at once. That is reference counting. Now tie two balloons only to each other, with nobody on the ground holding either. Each still has one string, so they drift around forever. Eventually the cleaner (the cycle collector) walks by, sees that nobody on the ground holds them, and pops both.' },
    steps: [
      { t: 'Names hold references', d: 'Assignment never copies an object. It adds one more reference to the same object.', code: 'a = [1, 2, 3]   # list refcount: 1\nb = a           # refcount: 2 (two names)\ndel a           # refcount: 1\nb = None        # refcount: 0 → freed now' },
      { t: 'Freed means freed now', d: 'In CPython the object is gone the moment its count hits zero. A file object’s finalizer closes the file right there. Still use <code>with</code>: it also closes the file on PyPy (another Python runtime) and when an exception is raised.' },
      { t: 'Cycles break counting', d: 'Two objects that point at each other keep each other’s count above zero. That holds even after your code can no longer reach either one.', code: 'a = Node(); b = Node()\na.peer = b; b.peer = a\ndel a, b        # both still at refcount 1' },
      { t: 'The cycle collector cleans up', d: 'Every so often the <code>gc</code> module runs: after about 2,000 new container objects in 3.13 (700 in 3.12). It scans recent objects and finds groups referenced only from inside the group. Then it frees them.' },
      { t: 'Weak references don’t count', d: 'A <code>weakref</code> points at an object without keeping it alive. Caches and observer lists use weak references so they don’t turn into leaks.' }
    ],
    terms: [
      ['reference count', 'How many references point at an object. CPython stores it in the object header (<code>ob_refcnt</code>).'],
      ['reference cycle', 'Objects that reference each other, directly or through a chain: <code>a → b → a</code>.'],
      ['cyclic GC', 'The <code>gc</code> module’s collector. It only looks at container objects (lists, dicts, class instances…), and only to break cycles.'],
      ['generation', 'A group of tracked objects of similar age. New objects start in generation 0 (gen 0). Survivors move to gen 1, then gen 2.'],
      ['weak reference', 'A reference that does not increase the refcount. Calling it returns <code>None</code> once the object is gone.'],
      ['finalizer', 'Code that runs when an object dies: <code>__del__</code> or a <code>weakref.finalize</code> callback.'],
      ['RSS', 'Resident Set Size: the physical memory the operating system has given the process. This is the number that hits container memory limits.']
    ]
  },
  visual: {
    title: 'Refcounts first, then the cycle collector',
    caption: 'Press <b>Play</b> or <b>Step</b>. Names are on the left. Heap objects are on the right, each with a refcount badge. Watch <code>c</code> die the instant its count hits 0. Then watch the A↔B cycle survive <code>del</code> until <code>gc.collect()</code> runs its three passes. Switch <b>b.peer</b> to a weakref, and the cycle never forms.'
  },
  playground: {
    kind: 'python',
    presets: [
      { label: 'Refcounts move', code: `import sys

x = []
# getrefcount reports one extra: its own argument is a temporary reference
print("fresh list:", sys.getrefcount(x))

y = x
holder = {"k": x}
print("after y = x and a dict slot:", sys.getrefcount(x))

del y
holder.clear()
print("after del + clear:", sys.getrefcount(x))

# 3.12+: immortal objects report a huge fixed count that never changes
print("None is immortal-sized:", sys.getrefcount(None) > 1_000_000)`, note: 'The exact numbers are an implementation detail. Watch how they move, not their values.' },
      { label: 'Freed at zero', code: `class Res:
    def __init__(self, name):
        self.name = name
        print("open ", name)
    def __del__(self):
        print("close", self.name)

def handler():
    r = Res("per-request")
    print("  working")
    # r's last reference disappears when the frame returns

handler()
print("after handler()")

a = Res("shared")
b = a
del a
print("del a: still referenced by b")
b = None
print("end of script")`, note: 'CPython runs <code>__del__</code> right away. PyPy and other runtimes may run it much later, or never. That is why production code uses <code>with</code>.' },
      { label: 'Cycles need the GC', code: `import gc, weakref

class Node:
    def __init__(self, name):
        self.name = name
        self.peer = None

gc.disable()                      # only the cycle collector is off; refcounting still works
a, b = Node("a"), Node("b")
a.peer, b.peer = b, a             # a <-> b
probe = weakref.ref(a)            # watch a without keeping it alive

del a, b
print("names gone, a still alive?", probe() is not None)

found = gc.collect()              # explicit full collection
print("gc.collect() found unreachable objects:", found > 0)
print("a still alive?", probe() is not None)

# without a cycle, no collector is needed
c = Node("c")
probe_c = weakref.ref(c)
del c
print("acyclic c alive after del?", probe_c() is not None)
gc.enable()` },
      { label: 'Generations & thresholds', code: `import gc

print("thresholds:", gc.get_threshold())
print("counts now:", gc.get_count())

events = []
def on_gc(phase, info):
    if phase == "stop":
        events.append((info["generation"], info["collected"]))

gc.callbacks.append(on_gc)
junk = []
for i in range(5000):
    d = {"i": i}
    d["self"] = d                 # a tiny cycle each time
    junk.append(d) if i % 1000 == 0 else None
gc.callbacks.remove(on_gc)

print("collections triggered:", len(events))
print("first few (generation, collected):", events[:4])
print("counts after:", gc.get_count())`, note: 'New allocations trigger each gen-0 collection automatically. Nothing here called <code>gc.collect()</code>.' },
      { label: 'weakref toolbox', code: `import weakref

class Model:
    def __init__(self, name): self.name = name
    def on_event(self, e): print(f"  {self.name} got {e}")

# 1) a cache that never keeps values alive
cache = weakref.WeakValueDictionary()
m = Model("gpt-small")
cache["small"] = m
print("cached:", list(cache))
del m
print("after del m:", list(cache))

# 2) bound methods are temporary objects: use WeakMethod
listener = Model("ui")
plain = weakref.ref(listener.on_event)
safe = weakref.WeakMethod(listener.on_event)
print("plain ref to bound method alive?", plain() is not None)
print("WeakMethod alive?", safe() is not None)
safe()("ping")

# 3) run cleanup when an object dies, without __del__
conn = Model("db-conn")
weakref.finalize(conn, print, "  finalize: closing db-conn")
del conn
print("done")` },
      { label: 'Find a leak (tracemalloc)', code: `import tracemalloc

SESSIONS = {}                     # module-level: lives forever

def handle(session_id, prompt):
    history = SESSIONS.setdefault(session_id, [])
    history.append(prompt * 50)   # never evicted
    return len(history)

tracemalloc.start()
before = tracemalloc.take_snapshot()
for i in range(20_000):
    handle(f"s{i % 500}", "token ")
after = tracemalloc.take_snapshot()

for stat in after.compare_to(before, "lineno")[:3]:
    print(stat)
current, peak = tracemalloc.get_traced_memory()
print(f"traced now {current/1e6:.1f} MB, peak {peak/1e6:.1f} MB")
tracemalloc.stop()`, note: 'The top line points at <code>history.append</code>. The growth is a dict your code can still reach, not a GC bug.' }
    ]
  },
  gotchas: [
    { trap: 'Treating <code>__del__</code> as a destructor you can rely on', code: `class Conn:
    def __del__(self):
        self.sock.close()   # when? maybe never
        raise_if_flaky()    # exceptions here are printed, then ignored`, why: '<code>__del__</code> runs at different times:<ul><li>in CPython, when the refcount hits zero;</li><li>on other runtimes, later or never;</li><li>for an object in a cycle, only after a cycle collection;</li><li>possibly during interpreter shutdown, when module globals are already gone.</li></ul>If it raises, Python prints “Exception ignored in …” to stderr and discards the exception.', fix: 'Use <code>with</code> or <code>contextlib.closing</code> for anything that must be released. For “clean up when this object dies”, use <code>weakref.finalize</code>, which also runs at interpreter exit.' },
    { trap: '<code>@lru_cache</code> on a method keeps every instance alive', code: `class Repo:
    @functools.lru_cache(maxsize=None)
    def load(self, key): ...
# the cache key includes self → every Repo ever created stays reachable`, why: 'The cache lives on the function, which every instance of the class shares. Each cache key contains <code>self</code>. With <code>maxsize=None</code> the cache never evicts, so the instances and everything they reference are never freed.', fix: '<ul><li>Use <code>functools.cached_property</code> for per-instance values, or a per-instance dict.</li><li>Or use a module-level cached function keyed by a plain id.</li><li>Always set a finite <code>maxsize</code>.</li></ul>' },
    { trap: 'Saving exceptions saves whole stack frames', code: `errors = []
for doc in docs:
    try:
        process(doc)            # locals include a 200 MB DataFrame
    except Exception as e:
        errors.append(e)        # e.__traceback__ → frames → locals`, why: 'An exception’s traceback references every stack frame it passed through. Each frame references its local variables. So one stored exception keeps the 200 MB DataFrame alive. This is also why Python deletes the <code>as e</code> name at the end of the <code>except</code> block.', fix: 'Store only what you need: <code>repr(e)</code> or <code>traceback.format_exception(e)</code>. If you must keep the exception, drop the frames with <code>e.with_traceback(None)</code>.' },
    { trap: 'Thinking <code>gc.disable()</code> turns memory management off', why: 'It only disables the <b>cycle</b> collector. Reference counting keeps freeing objects that are not in a cycle. Cycles then pile up forever. The leak grows slowly, so tests rarely catch it.', fix: 'If GC pauses hurt, call <code>gc.freeze()</code> after startup (3.7+) so future collections skip long-lived objects. Or tune <code>gc.set_threshold</code> and measure. Keep <code>gc.collect()</code> available for diagnostics.' },
    { trap: '<code>weakref.ref(obj.method)</code> is dead on arrival', code: `r = weakref.ref(listener.on_event)
r() is None   # True: the bound method object was a temporary`, why: 'Each access to <code>obj.method</code> builds a new bound-method object (the function plus the instance it is bound to). Nothing else holds that object, so its refcount drops to 0 right away and the weakref goes dead.', fix: 'Use <code>weakref.WeakMethod(obj.method)</code>. It weakly references the instance and the function separately.' },
    { trap: 'Expecting RSS to drop after <code>del big</code>', why: 'CPython’s small-object allocator (pymalloc) serves objects of 512 bytes or less from pools inside larger blocks called arenas. An arena goes back to the operating system only when <i>every</i> object in it is free. A few survivors pin the whole arena. Python reuses the freed memory, but the process’s RSS often stays high.', fix: '<ul><li>Stream data instead of loading everything at once.</li><li>Run big one-off jobs in a child process.</li><li>Recycle workers: <code>max_requests</code> in gunicorn, <code>max_tasks_per_child</code> for process pools.</li></ul>' },
    { trap: '<code>sys.getsizeof</code> is shallow', code: `sys.getsizeof([b"x" * 10_000_000])   # ~64 bytes: just the list`, why: 'It reports only the object’s own allocation, not the objects it references. So containers look tiny.', fix: 'Measure real usage with <code>tracemalloc</code>, which attributes allocations to source lines. Or use a memory profiler such as memray.' }
  ],
  scenarios: [
    { title: 'Agent service grows 300 MB a day until the pod is OOM-killed',
      symptom: 'A FastAPI service that wraps an LLM agent restarts every couple of days with exit code 137. That code means the kernel’s Out-Of-Memory (OOM) killer stopped it. Memory climbs in step with traffic and never comes down at night.',
      diagnose: `import tracemalloc
tracemalloc.start(25)
snap1 = tracemalloc.take_snapshot()
# ... an hour of traffic ...
snap2 = tracemalloc.take_snapshot()
for s in snap2.compare_to(snap1, "traceback")[:5]:
    print(s); print("\\n".join(s.traceback.format()))`,
      cause: 'The service keeps conversation history in a module-level <code>dict[session_id, list[Message]]</code>. Nothing ever evicts finished sessions. Every entry is still reachable, so neither refcounting nor the cycle collector is allowed to free it. This is a cache with no eviction policy, not a GC bug.',
      fix: '<ul><li>Bound the cache: evict the Least Recently Used (LRU) entry past a maximum size, or expire entries after a time-to-live (TTL).</li><li>Or move session state to Redis with an expiry.</li><li>Add a memory-per-request dashboard, and alert on the growth rate, not only on the limit.</li></ul>',
      fixCode: `from collections import OrderedDict

class LRU(OrderedDict):
    def __init__(self, maxsize: int):
        super().__init__(); self.maxsize = maxsize
    def __setitem__(self, k, v):
        super().__setitem__(k, v); self.move_to_end(k)
        if len(self) > self.maxsize:
            self.popitem(last=False)

SESSIONS: LRU = LRU(maxsize=10_000)` },
    { title: 'Pre-forked workers use 8× the memory of the master',
      symptom: 'A gunicorn app with <code>--preload</code> loads a 1.5 GB model and reference data, then forks 8 workers. Right after start, total RSS is ~2 GB. An hour later, each worker has its own ~1.5 GB.',
      diagnoseLang: 'bash',
      diagnose: `# per process: shared vs private pages
grep -E 'Shared|Private' /proc/<pid>/smaps_rollup`,
      cause: 'After <code>fork</code>, parent and child share memory pages until one of them writes to a page. Then the kernel copies that page for the writer (copy-on-write). In Python, even <i>reading</i> an object writes its refcount. Every cyclic collection also writes GC header fields on each tracked object it scans. So the shared pages get written and copied into each worker. (3.12’s immortal objects avoid this, but only for immortal objects.)',
      fix: '<ul><li>Call <code>gc.freeze()</code> in the master right before forking, so the collector never touches the startup objects again.</li><li>Keep large numeric data in NumPy arrays, <code>mmap</code> or shared memory. Their buffers are raw memory, not one Python object per element.</li></ul>',
      fixCode: `# gunicorn.conf.py
import gc

def when_ready(server):  # runs in the master after the app is loaded, before workers fork
    gc.collect()
    gc.freeze()          # move every tracked object to the permanent generation

preload_app = True` },
    { title: 'p99 latency spikes every few seconds in a parsing service',
      symptom: 'A service turns large JSON payloads into object graphs. Its p99 latency (the slowest 1% of requests) shows 50–200 ms stalls at a regular rhythm. CPU profiles blame no single function.',
      diagnose: `import gc, time
def timer(phase, info, _t=[0.0]):
    if phase == "start": _t[0] = time.perf_counter()
    else:
        ms = (time.perf_counter() - _t[0]) * 1000
        if ms > 10: log.warning("gc gen%s %.1f ms, collected %s", info["generation"], ms, info["collected"])
gc.callbacks.append(timer)`,
      cause: 'Allocating millions of dicts and lists keeps triggering collections. The survivors pile up in generation 2. Each full collection must visit all of them, so the stall grows with the size of the long-lived heap.',
      fix: '<ul><li>Freeze static data after startup.</li><li>Avoid building cycles: store parent pointers as <code>weakref</code>.</li><li>If measurements justify it, raise the gen-0 threshold.</li></ul>Re-measure afterwards: higher thresholds trade lower latency for more memory.',
      fixCode: `load_reference_data()
gc.collect()
gc.freeze()                         # 3.7+: exclude startup objects from future scans
gc.set_threshold(10_000, 20, 20)    # only after measuring` },
    { title: 'Closed WebSocket sessions are never freed',
      symptom: 'Memory grows with the number of connections ever opened, not with the number currently open.',
      diagnose: `import gc
leaked = [o for o in gc.get_objects() if type(o).__name__ == "Session" and o.closed]
print(len(leaked))
print([type(r).__name__ for r in gc.get_referrers(leaked[0])])   # → list, method`,
      cause: 'Each session subscribes <code>self.on_message</code> to a process-wide event bus. The bus stores strong references. The bound method holds the session, so a closed session stays reachable for as long as the bus lives.',
      fix: 'Store <code>weakref.WeakMethod</code> handlers in the bus, and drop dead ones on publish. Also unsubscribe explicitly when a session closes.',
      fixCode: `class Bus:
    def __init__(self): self._subs: list[weakref.WeakMethod] = []
    def subscribe(self, bound_method):
        self._subs.append(weakref.WeakMethod(bound_method))
    def publish(self, event):
        alive = []
        for ref in self._subs:
            if (fn := ref()) is not None:
                fn(event); alive.append(ref)
        self._subs = alive` }
  ],
  puzzles: [
    { kind: 'predict', q: 'What does this print in CPython?', code: `class R:
    def __init__(self, n):
        self.n = n
    def __del__(self):
        print("del", self.n)

a = R(1)
b = a
del a
print("after del a")
b = None
print("end")`, options: ['del 1<br>after del a<br>end', 'after del a<br>del 1<br>end', 'after del a<br>end<br>del 1', 'after del a<br>end'], answer: 1, run: true, expect: 'after del a\ndel 1\nend', explain: '<code>del a</code> removes one name. <code>b</code> still references the object, so its refcount is 1. <code>b = None</code> drops the last reference, and CPython runs <code>__del__</code> <b>immediately</b>, before the next statement.' },
    { kind: 'predict', q: 'The cycle collector is disabled. What does this print?', code: `import gc, weakref

class Node:
    pass

gc.disable()
a = Node()
b = Node()
a.other = b
b.other = a
probe = weakref.ref(a)
del a, b
print(probe() is None)
gc.collect()
print(probe() is None)`, options: ['True<br>True', 'False<br>True', 'False<br>False', 'True<br>False'], answer: 1, run: true, expect: 'False\nTrue', explain: 'After <code>del</code>, each object is still referenced once by the other. Refcounting can’t free them, so the probe still sees <code>a</code>. <code>gc.disable()</code> only stops <i>automatic</i> collections. An explicit <code>gc.collect()</code> still runs, finds the unreachable cycle and frees it.' },
    { kind: 'predict', q: 'What does this print?', code: `import weakref

class User:
    def __init__(self, name):
        self.name = name

cache = weakref.WeakValueDictionary()
u = User("asha")
cache["asha"] = u
print(len(cache))
del u
print(len(cache))`, options: ['1<br>1', '1<br>0', '0<br>0', 'TypeError'], answer: 1, run: true, expect: '1\n0', explain: 'The dictionary holds the value weakly. When the last strong reference (<code>u</code>) goes, the refcount hits 0 and CPython frees the object. A weakref callback then removes the entry at once.' },
    { kind: 'predict', q: 'Which lines print?', code: `import weakref

try:
    weakref.ref(42)
except TypeError:
    print("int: no")

class Slotted:
    __slots__ = ("x",)

try:
    weakref.ref(Slotted())
except TypeError:
    print("slots: no")

class Plain:
    pass

print("plain:", weakref.ref(Plain())() is None)`, options: ['int: no<br>plain: True', 'int: no<br>slots: no<br>plain: True', 'int: no<br>slots: no<br>plain: False', 'slots: no<br>plain: False'], answer: 1, run: true, expect: 'int: no\nslots: no\nplain: True', explain: 'Built-ins like <code>int</code>, <code>str</code>, <code>tuple</code>, <code>list</code> and <code>dict</code> can’t be weakly referenced. A class with <code>__slots__</code> (a fixed attribute list) has no <code>__weakref__</code> slot unless you list it. A plain instance supports weakrefs. But <code>Plain()</code> is a temporary: it dies as soon as the call returns, so the weakref is already dead.' },
    { kind: 'predict', q: 'What does this print?', code: `import weakref

class Conn:
    pass

c = Conn()
weakref.finalize(c, print, "closed")
print("before")
del c
print("after")`, options: ['before<br>after<br>closed', 'before<br>closed<br>after', 'closed<br>before<br>after', 'before<br>after'], answer: 1, run: true, expect: 'before\nclosed\nafter', explain: '<code>finalize</code> registers a callback on a weak reference and keeps itself alive in a registry. <code>del c</code> drops the only strong reference, so the callback runs right away. If the object were still alive at interpreter exit, <code>finalize</code> would run the callback then (the default).' },
    { kind: 'predict', q: 'What does this print?', code: `try:
    1 / 0
except ZeroDivisionError as e:
    pass

print("e" in globals())`, options: ['True', 'False', 'NameError', 'ZeroDivisionError'], answer: 1, run: true, expect: 'False', explain: 'Python implicitly runs <code>del e</code> at the end of the <code>except</code> block. The exception’s traceback references the current frame, and the frame references <code>e</code>. Keeping the name would create a reference cycle. That cycle would keep every local alive until the next collection.' },
    { kind: 'concept', q: 'A worker calls <code>gc.disable()</code> at startup “for performance” and never re-enables it. What happens to objects without cycles?', options: ['They leak: nothing frees memory any more', 'They are still freed immediately by reference counting', 'They are freed at interpreter exit only', 'They are freed at the next <code>gc.collect()</code> only'], answer: 1, explain: 'Reference counting is not part of the <code>gc</code> module and can’t be turned off. Only cycles pile up, so the leak is slow and easy to miss. To cut GC pauses, <code>gc.freeze()</code> after startup is usually the better fix.' },
    { kind: 'concept', q: 'During a collection, CPython copies each tracked object’s refcount into a scratch field, then subtracts every reference that comes from another object in the same generation. What does a result greater than zero mean?', options: ['The object is garbage', 'Something outside the generation (a name, an older object, C code) references it, so it is a root that must survive', 'The object has a <code>__del__</code> method', 'The object is immortal'], answer: 1, explain: 'After internal references are subtracted, whatever is left must come from outside the set being scanned. Those objects are roots (starting points that are known to be alive). Everything reachable from a root survives. Objects left at zero that no root reaches are unreachable cycles.' }
  ],
  interview: [
    { q: 'How does CPython manage memory?', a: '<p>Three layers:</p><ul><li><b>Reference counting</b> frees an object as soon as its count drops to zero.</li><li>The <b>cyclic garbage collector</b> (<code>gc</code>) periodically finds and frees reference cycles among container objects.</li><li>Underneath, the <b>pymalloc</b> allocator serves small objects (512 bytes or less) from pools inside larger blocks (arenas). Larger objects go to the system allocator.</li></ul>', fu: 'Which objects does the cycle collector track? (Containers that can reference other objects: lists, dicts, sets, instances, frames. It doesn’t track ints and strings.)', lvl: 'core' },
    { q: 'Why does Python need a garbage collector if it has reference counting?', a: '<p>Refcounting can’t free cycles. In <code>a.peer = b; b.peer = a</code>, each object keeps the other at refcount 1 or more after the program loses both names. Cycles are common: parent ↔ child pointers, exceptions ↔ frames, closures that reference themselves. The cycle collector exists only to find those groups.</p>', lvl: 'core' },
    { q: 'Explain the generations and thresholds.', a: '<ul><li>Tracked objects start in generation 0.</li><li>When allocations minus frees of tracked objects exceed threshold 0, CPython collects gen 0. The default is 2000 in 3.13 and 700 in 3.12. Survivors move to gen 1.</li><li>Every 10 gen-0 collections, it collects gen 1 too. Every 10 of those, it collects gen 2, the oldest.</li><li>A full gen-2 collection is also skipped unless the objects that survived since the last full one exceed 25% of the long-lived total. This stops huge heaps from being rescanned constantly.</li></ul><p>The design rests on the generational hypothesis: most objects die young.</p>', fu: 'What happened in 3.14? (3.14.0 shipped an incremental collector with only a young and an old generation. It does a slice of the old generation on each collection instead of all of it at once. After reports of memory pressure in production, 3.14.5 went back to the 3.13 generational collector. Check your exact version’s docs before tuning.)', lvl: 'deep' },
    { q: 'How does the collector decide an object is unreachable?', a: '<ol><li>Copy each object’s refcount into a scratch field (<code>gc_refs</code>).</li><li>For every object in the generation, visit the objects it references (through its type’s <code>tp_traverse</code> function). Decrement their <code>gc_refs</code> if they are in the same generation.</li><li>Objects with <code>gc_refs &gt; 0</code> are referenced from outside: they are roots. Mark everything reachable from them as alive.</li><li>The rest are unreachable. Run their finalizers and weakref callbacks. Then clear their references (<code>tp_clear</code>) so refcounting frees them.</li></ol><p>The collector never scans the C stack. That is why C extensions must implement <code>tp_traverse</code> correctly.</p>', lvl: 'deep' },
    { q: 'What happens to a cycle whose objects define <code>__del__</code>?', a: '<p>Since 3.4 (PEP 442) the collector frees such cycles normally. Each finalizer runs once, in no guaranteed order. If a finalizer stores a new reference to its object (resurrection), the object is kept. Before 3.4, such cycles went to <code>gc.garbage</code> and leaked. Today <code>gc.garbage</code> mostly holds objects from old C extensions, or every collected object when you set <code>gc.DEBUG_SAVEALL</code>.</p>', lvl: 'deep' },
    { q: 'What is a weak reference, and where would you use one?', a: '<p>A reference that does not increment the refcount. Calling it returns the object, or <code>None</code> once the object is gone. Uses:</p><ul><li>caches: <code>WeakValueDictionary</code>;</li><li>metadata attached to objects you don’t own: <code>WeakKeyDictionary</code>;</li><li>observers: <code>WeakSet</code>, <code>WeakMethod</code>;</li><li>back-pointers that would otherwise form cycles (child → parent);</li><li>cleanup hooks: <code>weakref.finalize</code>.</li></ul><p>Not every type supports it. <code>int</code>, <code>str</code>, <code>tuple</code>, <code>list</code> and <code>dict</code> don’t. <code>__slots__</code> classes need a <code>__weakref__</code> slot.</p>', lvl: 'core' },
    { q: 'How would you find a memory leak in a production Python service?', a: '<ul><li>Confirm the slope: plot RSS over time per worker, and rule out growth that levels off.</li><li><code>tracemalloc</code>: take two snapshots some time apart and <code>compare_to</code> them by line or traceback.</li><li>Count live objects by type (<code>gc.get_objects()</code>, or objgraph). Walk back with <code>gc.get_referrers</code> to the root that holds them.</li><li>For native memory (C extensions, buffers), use a profiler that sees native allocations, such as memray.</li></ul><p>The usual culprits are unbounded caches, global registries, stored tracebacks and callbacks that hold <code>self</code>.</p>', lvl: 'core' },
    { q: 'What are immortal objects (3.12), and why do they matter?', a: '<p>PEP 683 marks objects such as <code>None</code>, booleans, small ints and interned strings as immortal. Their refcount is a fixed sentinel value, and increments and decrements leave it alone. That removes refcount writes to these widely shared objects. It helps in three places:</p><ul><li>copy-on-write memory after <code>fork</code>;</li><li>multiple interpreters in one process (each with its own Global Interpreter Lock, or GIL, in 3.12);</li><li>the free-threaded build, where many threads updating one refcount would be expensive.</li></ul>', lvl: 'deep' },
    { q: 'How does reference counting work in the free-threaded build (3.13t and later)?', a: '<p>PEP 703 uses <b>biased reference counting</b>. Each object has an owning thread, which updates a local count without atomic instructions. Other threads update a separate shared count with atomic instructions. Many common objects are immortal. Some get deferred refcounting, where the interpreter skips counting references from the stack. The cycle collector in that build stops the world (pauses all threads) while it runs, and it is not generational. See <a href="gil.html">The GIL &amp; free-threading</a>.</p>', lvl: 'deep' },
    { q: 'Compare CPython’s memory management with the JVM’s.', a: '<p>The Java Virtual Machine (JVM) uses only tracing collectors (G1, ZGC…). Objects die “at some later point”. Finalization is deprecated in favor of <code>Cleaner</code> and try-with-resources. CPython frees most objects predictably, at refcount zero. It uses a tracing collector only for cycles. It never moves objects, so <code>id()</code> is stable and C extensions can hold raw pointers. The price: a refcount write on every reference change, and no compaction, so fragmentation can keep RSS high.</p>', fu: 'Why doesn’t CPython compact the heap? (C extensions hold raw <code>PyObject*</code> pointers, so objects can’t move.)', lvl: 'core' },
    { q: 'What does <code>gc.freeze()</code> do, and when would you call it?', a: '<p>Added in 3.7, it moves every currently tracked object into a permanent generation that future collections ignore. Call it in a pre-fork server, after loading the app and right before forking. Then collections in the workers don’t write to (and so don’t copy) the shared pages. Full collections also get cheaper, because they skip the startup objects.</p>', lvl: 'core' }
  ],
  code: [
    { title: 'Leak hunt: tracemalloc diff endpoint', lang: 'python', code: `import gc
import tracemalloc
from fastapi import FastAPI

app = FastAPI()
_baseline: tracemalloc.Snapshot | None = None

@app.post("/debug/mem/baseline")
def baseline() -> dict:
    global _baseline
    if not tracemalloc.is_tracing():
        tracemalloc.start(15)            # keep 15 frames per allocation
    gc.collect()
    _baseline = tracemalloc.take_snapshot()
    return {"ok": True}

@app.get("/debug/mem/diff")
def diff(limit: int = 10) -> list[str]:
    if _baseline is None:
        return ["call /debug/mem/baseline first"]
    gc.collect()                          # don't blame garbage that is just uncollected
    snap = tracemalloc.take_snapshot().filter_traces(
        [tracemalloc.Filter(False, tracemalloc.__file__)])
    return [str(s) for s in snap.compare_to(_baseline, "traceback")[:limit]]`, note: 'Protect these routes: internal network only, or admin auth. <code>tracemalloc</code> costs CPU and memory while it is on.' },
    { title: 'Weak back-pointers instead of cycles', lang: 'python', code: `from __future__ import annotations
import weakref
from dataclasses import dataclass, field

@dataclass(eq=False)
class TreeNode:
    name: str
    children: list[TreeNode] = field(default_factory=list)
    _parent: weakref.ref[TreeNode] | None = field(default=None, repr=False)

    @property
    def parent(self) -> TreeNode | None:
        return self._parent() if self._parent else None

    def add(self, child: TreeNode) -> TreeNode:
        child._parent = weakref.ref(self)   # child → parent does not keep parent alive
        self.children.append(child)
        return child

root = TreeNode("root")
leaf = root.add(TreeNode("leaf"))
assert leaf.parent is root
del root                                    # freed by refcounting, no cycle collection needed
assert leaf.parent is None`, note: 'Strong references point down the tree, weak ones point up. When the root goes, refcounting frees the whole tree at once.' },
    { title: 'Java comparison: resources and weak maps', lang: 'java', code: `// Java: no refcounting. Release resources explicitly, let the GC handle memory.
try (var conn = dataSource.getConnection()) {        // ≈ Python: with pool.connection() as conn:
    run(conn);
}

// WeakHashMap ≈ weakref.WeakKeyDictionary (weak KEYS, strong values)
Map<Session, Metrics> perSession = new WeakHashMap<>();

// Cleaner ≈ weakref.finalize: a callback after the object becomes unreachable
private static final Cleaner CLEANER = Cleaner.create();
CLEANER.register(buffer, () -> nativeFree(address)); // must not capture 'buffer' itself

// What has no Java equivalent: CPython frees an acyclic object *immediately*
// when its last reference goes. Don't rely on it, though: PyPy doesn't.`, note: 'The Python rule matches the Java one: reliable cleanup comes from <code>with</code> or try-with-resources, never from finalizers.' }
  ]
});
