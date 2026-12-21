"""Design an LRU/LFU cache with expiry: a small in-process cache library.

Mirrors code/26-lru-cache/LocalCache.java and page 26 (Design an LRU/LFU cache with expiry).
- Cache               what callers see (a typing.Protocol): get_if_present, get with a loader, put,
                      invalidate, size, clean_up, stats. None keys and values are refused; a loader that
                      returns None means "no such value" and nothing is cached.
- LocalCache          a dict of Entry (value + expiry time) and an EvictionPolicy, both guarded by ONE
                      threading.Lock. Loads run OUTSIDE the lock, one per key at a time (a
                      concurrent.futures.Future per key).
- EvictionPolicy      strategy: which key goes when the cache is full. LruPolicy, LfuPolicy, FifoPolicy.
- ExpiryPolicy        a callable (key, value) -> seconds to live, or None for "never".
- Clock               injected time source (time.monotonic by default); FakeClock for tests.
- RemovalListener     observer, called after the lock is released, with a RemovalCause.
- CacheStats          hits, misses, loads, load failures, evictions, expirations.
- CacheBuilder        configuration in one chain.
- SegmentedCache      lock striping: N LocalCaches, each key goes to one by its hash.
What differs in Python:
- OrderedDict.move_to_end is the O(1) "move to the newest end" that LRU needs; popitem(last=False)
  would take the oldest. LFU keeps one OrderedDict per use count.
- The GIL does not make "look up, then update the list" one step: a thread can be switched out
  between any two lines, so the lock is still needed.
- functools.lru_cache is the standard library's own LRU for function results (checked below).
"""
from __future__ import annotations

import functools
import threading
import time
from collections import OrderedDict
from concurrent.futures import Future
from dataclasses import dataclass
from enum import Enum
from typing import Callable, Generic, Hashable, Optional, Protocol, TypeVar

K = TypeVar("K", bound=Hashable)
V = TypeVar("V")

CacheLoader = Callable[[K], Optional[V]]
ExpiryPolicy = Callable[[K, V], Optional[float]]          # seconds to live, None = never


class RemovalCause(Enum):
    EXPLICIT = "EXPLICIT"
    REPLACED = "REPLACED"
    EXPIRED = "EXPIRED"
    SIZE = "SIZE"


RemovalListener = Callable[[K, V, RemovalCause], None]


class Clock(Protocol):
    def now(self) -> float: ...


class MonotonicClock:
    """time.monotonic never jumps back when the wall clock is changed, so entries cannot expire early."""

    def now(self) -> float:
        return time.monotonic()


class FakeClock:
    def __init__(self) -> None:
        self._t = 0.0

    def now(self) -> float:
        return self._t

    def advance(self, seconds: float) -> None:
        self._t += seconds


class EvictionPolicy(Protocol[K]):
    """Strategy: decides which key to evict. Called only with the cache's lock held."""

    name: str

    def on_insert(self, key: K) -> None: ...
    def on_access(self, key: K) -> None: ...
    def on_remove(self, key: K) -> None: ...
    def victim(self) -> K: ...
    def __len__(self) -> int: ...


class LruPolicy(Generic[K]):
    name = "LRU"

    def __init__(self) -> None:
        self._order: OrderedDict[K, None] = OrderedDict()    # oldest use first

    def on_insert(self, key: K) -> None:
        self._order[key] = None

    def on_access(self, key: K) -> None:
        self._order.move_to_end(key)                          # O(1): to the newest end

    def on_remove(self, key: K) -> None:
        self._order.pop(key, None)

    def victim(self) -> K:
        return next(iter(self._order))

    def __len__(self) -> int:
        return len(self._order)


class FifoPolicy(LruPolicy[K]):
    name = "FIFO"

    def on_access(self, key: K) -> None:                      # a hit changes nothing
        pass


class LfuPolicy(Generic[K]):
    """Least frequently used; ties go to the key that reached that count first."""

    name = "LFU"

    def __init__(self) -> None:
        self._count: dict[K, int] = {}
        self._buckets: dict[int, OrderedDict[K, None]] = {}  # count -> keys, oldest first
        self._min = 0

    def on_insert(self, key: K) -> None:
        self._count[key] = 1
        self._buckets.setdefault(1, OrderedDict())[key] = None
        self._min = 1

    def on_access(self, key: K) -> None:
        c = self._count[key]
        self._leave(key, c)
        if c == self._min and c not in self._buckets:
            self._min = c + 1
        self._count[key] = c + 1
        self._buckets.setdefault(c + 1, OrderedDict())[key] = None

    def on_remove(self, key: K) -> None:
        c = self._count.pop(key, None)
        if c is None:
            return
        self._leave(key, c)
        if c == self._min and c not in self._buckets:         # rare path: find the new lowest count
            self._min = min(self._buckets, default=0)

    def victim(self) -> K:
        return next(iter(self._buckets[self._min]))

    def __len__(self) -> int:
        return len(self._count)

    def _leave(self, key: K, c: int) -> None:
        b = self._buckets[c]
        del b[key]
        if not b:
            del self._buckets[c]


@dataclass(frozen=True)
class CacheStats:
    hits: int = 0
    misses: int = 0
    loads: int = 0
    load_failures: int = 0
    evictions: int = 0
    expirations: int = 0

    def hit_rate(self) -> float:
        n = self.hits + self.misses
        return 1.0 if n == 0 else self.hits / n

    def __add__(self, o: CacheStats) -> CacheStats:
        return CacheStats(self.hits + o.hits, self.misses + o.misses, self.loads + o.loads,
                          self.load_failures + o.load_failures, self.evictions + o.evictions,
                          self.expirations + o.expirations)


@dataclass(frozen=True)
class Entry(Generic[V]):
    """One stored value and the moment it stops being served."""
    value: V
    expires_at: float

    def expired(self, now: float) -> bool:
        return now >= self.expires_at


class Cache(Protocol[K, V]):
    def get_if_present(self, key: K) -> Optional[V]: ...
    def get(self, key: K, loader: Optional[CacheLoader] = None) -> Optional[V]: ...
    def put(self, key: K, value: V) -> None: ...
    def invalidate(self, key: K) -> None: ...
    def size(self) -> int: ...
    def clean_up(self) -> None: ...
    def stats(self) -> CacheStats: ...


class LocalCache(Generic[K, V]):
    def __init__(self, max_size: int, policy: EvictionPolicy, expiry: ExpiryPolicy, clock: Clock,
                 listener: RemovalListener, loader: Optional[CacheLoader]) -> None:
        if max_size < 1:
            raise ValueError("max_size must be at least 1")
        self._max = max_size
        self._policy = policy
        self._expiry = expiry
        self._clock = clock
        self._listener = listener
        self._loader = loader
        self._lock = threading.Lock()
        self._map: dict[K, Entry[V]] = {}                    # guarded by _lock
        self._loading: dict[K, Future] = {}                  # guarded by _loading_lock
        self._loading_lock = threading.Lock()
        self._hits = self._misses = self._loads = self._load_failures = 0
        self._evictions = self._expirations = 0

    @property
    def policy_name(self) -> str:
        return self._policy.name

    def get_if_present(self, key: K) -> Optional[V]:
        if key is None:
            raise TypeError("key is None")
        out: list[tuple[K, V, RemovalCause]] = []
        with self._lock:
            e = self._map.get(key)
            if e is not None and e.expired(self._clock.now()):  # lazy expiry: found on read
                self._remove(key, RemovalCause.EXPIRED, out)
                e = None
            if e is None:
                self._misses += 1
                v = None
            else:
                self._hits += 1
                self._policy.on_access(key)                    # an LRU read is a write
                v = e.value
        self._tell(out)
        return v

    def get(self, key: K, loader: Optional[CacheLoader] = None) -> Optional[V]:
        loader = loader or self._loader
        if loader is None:
            raise RuntimeError("no loader configured")
        v = self.get_if_present(key)
        if v is not None:
            return v
        mine: Future = Future()
        with self._loading_lock:                               # one loader per key
            theirs = self._loading.get(key)
            if theirs is None:
                self._loading[key] = mine
        if theirs is not None:
            return theirs.result()                             # wait; re-raises the loader's exception
        try:
            again = self._peek(key)                            # a load may have finished meanwhile
            if again is not None:
                mine.set_result(again)
                return again
            with self._lock:
                self._loads += 1
            try:
                loaded = loader(key)                           # slow call, made WITHOUT the cache's lock
            except BaseException as ex:
                with self._lock:
                    self._load_failures += 1
                mine.set_exception(ex)                         # waiters fail too, instead of hanging
                raise
            if loaded is not None:
                self.put(key, loaded)                          # stored before the future is removed
            mine.set_result(loaded)
            return loaded
        finally:
            with self._loading_lock:
                if self._loading.get(key) is mine:
                    del self._loading[key]

    def put(self, key: K, value: V) -> None:
        if key is None or value is None:
            raise TypeError("None keys and values are refused")
        out: list[tuple[K, V, RemovalCause]] = []
        with self._lock:
            now = self._clock.now()
            ttl = self._expiry(key, value)
            at = float("inf") if ttl is None else now + ttl
            old = self._map.get(key)
            if old is None:
                # make room BEFORE inserting: with LFU a new key has the lowest count and would evict itself
                while len(self._map) >= self._max:
                    self._remove(self._policy.victim(), RemovalCause.SIZE, out)
                self._map[key] = Entry(value, at)
                self._policy.on_insert(key)
            else:
                self._map[key] = Entry(value, at)
                self._policy.on_access(key)
                out.append((key, old.value, RemovalCause.EXPIRED if old.expired(now) else RemovalCause.REPLACED))
        self._tell(out)

    def invalidate(self, key: K) -> None:
        out: list[tuple[K, V, RemovalCause]] = []
        with self._lock:
            self._remove(key, RemovalCause.EXPLICIT, out)
        self._tell(out)

    def clean_up(self) -> None:
        """The sweep: removes entries that expired but were never read again."""
        out: list[tuple[K, V, RemovalCause]] = []
        with self._lock:
            now = self._clock.now()
            for k in [k for k, e in self._map.items() if e.expired(now)]:
                self._remove(k, RemovalCause.EXPIRED, out)
        self._tell(out)

    def size(self) -> int:
        with self._lock:
            return len(self._map)

    def stats(self) -> CacheStats:
        with self._lock:
            return CacheStats(self._hits, self._misses, self._loads, self._load_failures,
                              self._evictions, self._expirations)

    def check_invariants(self) -> None:
        with self._lock:
            assert len(self._map) == len(self._policy), f"map {len(self._map)} vs policy {len(self._policy)}"
            assert len(self._map) <= self._max

    def _peek(self, key: K) -> Optional[V]:
        with self._lock:
            e = self._map.get(key)
            return None if e is None or e.expired(self._clock.now()) else e.value

    def _remove(self, key: K, cause: RemovalCause, out: list) -> None:   # caller holds the lock
        e = self._map.pop(key, None)
        if e is None:
            return
        self._policy.on_remove(key)
        if cause is RemovalCause.SIZE:
            self._evictions += 1
        elif cause is RemovalCause.EXPIRED:
            self._expirations += 1
        out.append((key, e.value, cause))

    def _tell(self, out: list) -> None:
        """Observer calls happen after the lock is released, so a slow listener cannot stall other threads."""
        for k, v, cause in out:
            try:
                self._listener(k, v, cause)
            except Exception as ex:                            # a broken listener must not break the cache
                print("removal listener failed:", ex)


class SegmentedCache(Generic[K, V]):
    """Lock striping: each key belongs to one segment, chosen by its hash."""

    def __init__(self, segments: list[LocalCache[K, V]]) -> None:
        self._segs = list(segments)

    def _seg(self, key: K) -> LocalCache[K, V]:
        return self._segs[hash(key) % len(self._segs)]

    def get_if_present(self, key: K) -> Optional[V]:
        return self._seg(key).get_if_present(key)

    def get(self, key: K, loader: Optional[CacheLoader] = None) -> Optional[V]:
        return self._seg(key).get(key, loader)

    def put(self, key: K, value: V) -> None:
        self._seg(key).put(key, value)

    def invalidate(self, key: K) -> None:
        self._seg(key).invalidate(key)

    def size(self) -> int:
        return sum(s.size() for s in self._segs)

    def clean_up(self) -> None:
        for s in self._segs:
            s.clean_up()

    def stats(self) -> CacheStats:
        return sum((s.stats() for s in self._segs), CacheStats())

    def check_invariants(self) -> None:
        for s in self._segs:
            s.check_invariants()


class CacheBuilder(Generic[K, V]):
    """Configuration in one chain. The policy is a factory so that two caches never share one policy object."""

    def __init__(self) -> None:
        self._max = 10_000
        self._policy: Callable[[], EvictionPolicy] = LruPolicy
        self._expiry: ExpiryPolicy = lambda k, v: None
        self._clock: Clock = MonotonicClock()
        self._listener: RemovalListener = lambda k, v, c: None
        self._loader: Optional[CacheLoader] = None

    def maximum_size(self, n: int) -> CacheBuilder[K, V]:
        self._max = n
        return self

    def policy(self, factory: Callable[[], EvictionPolicy]) -> CacheBuilder[K, V]:
        self._policy = factory
        return self

    def expire_after_write(self, seconds: float) -> CacheBuilder[K, V]:
        self._expiry = lambda k, v: seconds
        return self

    def expiry(self, fn: ExpiryPolicy) -> CacheBuilder[K, V]:
        self._expiry = fn
        return self

    def clock(self, c: Clock) -> CacheBuilder[K, V]:
        self._clock = c
        return self

    def removal_listener(self, fn: RemovalListener) -> CacheBuilder[K, V]:
        self._listener = fn
        return self

    def loader(self, fn: CacheLoader) -> CacheBuilder[K, V]:
        self._loader = fn
        return self

    def build(self) -> LocalCache[K, V]:
        return LocalCache(self._max, self._policy(), self._expiry, self._clock, self._listener, self._loader)

    def build_segmented(self, n: int) -> SegmentedCache[K, V]:
        if n < 1 or self._max < n:
            raise ValueError("need 1 <= segments <= maximum_size")
        each = self._max // n                                  # total never exceeds maximum_size
        return SegmentedCache([LocalCache(each, self._policy(), self._expiry, self._clock, self._listener, self._loader)
                               for _ in range(n)])


# ================================ demo and checks ================================

def recording(max_size: int, policy: Callable[[], EvictionPolicy], clock: FakeClock, log: list) -> LocalCache:
    return (CacheBuilder().maximum_size(max_size).policy(policy).clock(clock)
            .removal_listener(lambda k, v, c: log.append(f"{k}:{c.value}")).build())


def policies() -> None:
    evicted = []
    for p in (LruPolicy, LfuPolicy, FifoPolicy):
        log: list[str] = []
        c = recording(3, p, FakeClock(), log)
        c.put("A", 1); c.put("B", 2); c.put("C", 3)
        for k in "AABC":
            c.get_if_present(k)
        c.put("D", 4)
        assert len(log) == 1
        evicted.append(log[0])
        c.check_invariants()
    assert evicted == ["A:SIZE", "B:SIZE", "A:SIZE"], evicted     # LRU, LFU, FIFO

    log = []
    lru = recording(3, LruPolicy, FakeClock(), log)
    lru.put("A", 1); lru.put("B", 2); lru.put("C", 3)
    assert lru.get_if_present("A") == 1
    lru.put("D", 4)
    assert log == ["B:SIZE"] and lru.get_if_present("B") is None and lru.size() == 3
    lru.put("A", 10)
    lru.invalidate("C")
    assert log == ["B:SIZE", "A:REPLACED", "C:EXPLICIT"], log

    log = []
    lfu = recording(3, LfuPolicy, FakeClock(), log)
    lfu.put("hot", 0)
    for _ in range(5):
        lfu.get_if_present("hot")
    for s in range(6):
        lfu.put(f"scan{s}", s)
    assert lfu.get_if_present("hot") == 0 and lfu.size() == 3
    assert log == ["scan0:SIZE", "scan1:SIZE", "scan2:SIZE", "scan3:SIZE"], log
    lfu.check_invariants()
    p = LfuPolicy()
    p.on_insert("a"); p.on_access("a"); p.on_insert("b"); p.on_remove("b")
    assert p.victim() == "a"

    for bad in ((None, 1), ("k", None)):
        try:
            lru.put(*bad)
            raise AssertionError("None accepted")
        except TypeError:
            pass
    try:
        CacheBuilder().maximum_size(0).build()
        raise AssertionError("size 0 accepted")
    except ValueError:
        pass
    print("policies: same requests evict A (LRU), B (LFU), A (FIFO); A B C, read A, put D evicts B; "
          "replace, invalidate, None refused; LFU keeps a hot key through a scan: OK")


def expiry() -> None:
    clock = FakeClock()
    log: list[str] = []
    c = (CacheBuilder().maximum_size(10).clock(clock).expire_after_write(10)
         .removal_listener(lambda k, v, cause: log.append(f"{k}:{cause.value}")).build())
    c.put("A", "a")                         # t = 0, expires at 10
    clock.advance(5)
    c.put("B", "b")                         # t = 5, expires at 15
    clock.advance(7)                        # t = 12
    assert c.size() == 2, "lazy: A has expired but nobody has read it"
    assert c.get_if_present("A") is None and c.size() == 1 and log == ["A:EXPIRED"]
    assert c.get_if_present("B") == "b"
    clock.advance(4)                        # t = 16
    assert c.size() == 1
    c.clean_up()
    assert c.size() == 0 and log == ["A:EXPIRED", "B:EXPIRED"]
    assert c.stats().expirations == 2

    c.put("C", "c")                         # t = 16, expires at 26
    clock.advance(8)
    c.put("C", "c2")                        # t = 24: an overwrite restarts the clock: 34
    clock.advance(8)
    assert c.get_if_present("C") == "c2"
    clock.advance(2)                        # t = 34: exactly at the deadline counts as expired
    assert c.get_if_present("C") is None

    per = (CacheBuilder().clock(clock)
           .expiry(lambda k, v: 60 if k.startswith("otp:") else 600).build())
    per.put("otp:42", "913502")
    per.put("page:home", "<html>")
    clock.advance(61)
    assert per.get_if_present("otp:42") is None and per.get_if_present("page:home") is not None
    print("expiry: A expires at 10 s but stays stored until read at 12 s; B is swept at 16 s; "
          "overwrite restarts the TTL; per-entry TTL 60 s vs 10 min: OK")


def loading() -> None:
    calls = []
    c = CacheBuilder().maximum_size(100).loader(lambda k: calls.append(k) or len(k)).build()
    assert c.get("hello") == 5 and c.get("hello") == 5 and len(calls) == 1
    s = c.stats()
    assert (s.hits, s.misses, s.loads) == (1, 1, 1)
    assert c.get("ghost", lambda k: None) is None and c.size() == 1

    def down(k: str) -> str:
        raise ConnectionError("database down")

    try:
        c.get("bad", down)
        raise AssertionError("no exception")
    except ConnectionError:
        pass
    assert c.get_if_present("bad") is None and c.stats().load_failures == 1
    try:
        CacheBuilder().build().get("x")
        raise AssertionError("no loader accepted")
    except RuntimeError:
        pass
    s = c.stats()
    print(f"loading and stats: loader ran once for two gets; None not cached; a failed load caches nothing; "
          f"hits={s.hits} misses={s.misses} loads={s.loads} failures={s.load_failures} hit rate={s.hit_rate():.2f}: OK")


def stdlib_and_friends() -> None:
    calls = []

    @functools.lru_cache(maxsize=2)
    def square(n: int) -> int:
        calls.append(n)
        return n * n

    square(1); square(2); square(1); square(3)          # 3 pushes out 2, the least recently used
    square(2)                                            # so 2 is computed again
    assert calls == [1, 2, 3, 2]
    info = square.cache_info()
    assert info.hits == 1 and info.misses == 4 and info.currsize == 2

    od: OrderedDict[str, int] = OrderedDict(A=1, B=2, C=3)
    od.move_to_end("A")                                  # A used: now the newest
    oldest, _ = od.popitem(last=False)                   # evict from the oldest end
    assert oldest == "B" and list(od) == ["C", "A"]
    print("functools.lru_cache(maxsize=2): 1 2 1 3 2 computes 2 twice, hits=1 misses=4; "
          "OrderedDict.move_to_end + popitem(last=False) evicts B: OK")


def run_all(n: int, task: Callable[[int], None]) -> None:
    start = threading.Event()
    errors: list[BaseException] = []

    def body(i: int) -> None:
        start.wait()
        try:
            task(i)
        except BaseException as ex:      # noqa: BLE001 - collected and asserted below
            errors.append(ex)

    ts = [threading.Thread(target=body, args=(i,)) for i in range(n)]
    for t in ts:
        t.start()
    start.set()
    for t in ts:
        t.join()
    assert not errors, errors


def hammer(label: str, c, removed: set, dupes: list, cap: int) -> None:
    threads, per_thread = 8, 3_000
    wrong: list[int] = []
    max_seen = [0]
    stop = threading.Event()

    def worker(tid: int) -> None:
        import random
        r = random.Random(tid)
        for i in range(per_thread):
            key = tid * 1_000_000 + i                    # every key is put exactly once
            c.put(key, key * 10)
            probe = r.randrange(threads) * 1_000_000 + r.randrange(i + 1)
            v = c.get_if_present(probe)
            if v is not None and v != probe * 10:
                wrong.append(probe)
            if i % 64 == 0:
                c.check_invariants()

    def watch() -> None:
        while not stop.wait(0.0002):                     # a short pause, so the watcher does not hog the GIL
            max_seen[0] = max(max_seen[0], c.size())

    w = threading.Thread(target=watch)
    w.start()
    run_all(threads, worker)
    stop.set()
    w.join()
    total = threads * per_thread
    assert not wrong, "a read returned another key's value"
    assert not dupes, "an entry was removed twice"
    assert max_seen[0] <= cap, max_seen[0]
    assert len(removed) + c.size() == total, (len(removed), c.size(), total)
    both = neither = 0
    for t in range(threads):
        for i in range(per_thread):
            key = t * 1_000_000 + i
            inside, out = c.get_if_present(key) is not None, key in removed
            both += inside and out
            neither += (not inside) and (not out)
    assert both == 0 and neither == 0, (both, neither)
    c.check_invariants()
    print(f"threads: {label}: {threads} x {per_thread} puts and reads, capacity {cap}; largest size seen "
          f"{max_seen[0]}; every key is either cached or removed exactly once: OK")


def threads_test() -> None:
    for p in (LruPolicy, LfuPolicy):
        removed: set = set()
        dupes: list = []
        guard = threading.Lock()

        def on_removal(k, v, cause, removed=removed, dupes=dupes, guard=guard):
            with guard:
                if k in removed:
                    dupes.append(k)
                removed.add(k)

        c = CacheBuilder().maximum_size(500).policy(p).removal_listener(on_removal).build()
        hammer(f"one lock, {c.policy_name}", c, removed, dupes, 500)
    removed2: set = set()
    dupes2: list = []
    guard2 = threading.Lock()

    def on_removal2(k, v, cause):
        with guard2:
            if k in removed2:
                dupes2.append(k)
            removed2.add(k)

    seg = CacheBuilder().maximum_size(512).removal_listener(on_removal2).build_segmented(16)
    hammer("16 segments, LRU each", seg, removed2, dupes2, 512)


def stampede() -> None:
    n = 100
    per_key: dict[str, int] = {}
    count_lock = threading.Lock()

    def slow_db(k: str) -> str:
        with count_lock:
            per_key[k] = per_key.get(k, 0) + 1
        time.sleep(0.1)                                  # a 100 ms database query
        return "v:" + k

    c = CacheBuilder().maximum_size(100).build()
    got: list = [None] * n

    def one(i: int) -> None:
        got[i] = c.get(f"k{i % 5}", slow_db)

    run_all(n, one)
    assert all(got[i] == f"v:k{i % 5}" for i in range(n))
    assert per_key == {f"k{j}": 1 for j in range(5)}, per_key
    assert c.stats().loads == 5

    # naive get-then-load: the barrier makes every thread miss before any load ends
    naive_loads = [0]
    d = CacheBuilder().maximum_size(100).build()
    all_missed = threading.Barrier(n)

    def naive(i: int) -> None:
        if d.get_if_present("home") is None:
            all_missed.wait()
            with count_lock:
                naive_loads[0] += 1
            time.sleep(0.1)
            d.put("home", "page")

    run_all(n, naive)
    assert naive_loads[0] == n

    tries = [0]
    failed = [0]
    e = CacheBuilder().build()

    def failing(k: str) -> str:
        with count_lock:
            tries[0] += 1
        time.sleep(0.1)
        raise ConnectionError("db down")

    def try_one(i: int) -> None:
        try:
            e.get("k", failing)
        except ConnectionError:
            with count_lock:
                failed[0] += 1

    run_all(20, try_one)
    assert failed[0] == 20 and tries[0] == 1, (failed, tries)
    assert e.get("k", lambda k: "ok") == "ok"

    f = CacheBuilder().build()
    f.put("other", "x")
    other_served = threading.Event()
    saw = []

    def slow_loader(k: str) -> str:
        saw.append(other_served.wait(5))
        return "s"

    t = threading.Thread(target=lambda: f.get("slow", slow_loader))
    t.start()
    time.sleep(0.05)
    assert f.get_if_present("other") == "x"
    other_served.set()
    t.join()
    assert saw == [True] and f.get_if_present("slow") == "s"
    print(f"stampede: 100 threads on 5 keys -> 5 loads (1 per key); naive check-then-load -> {naive_loads[0]} loads; "
          f"a failing load is shared by 20 waiters and retried after; other keys are served during a load: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    policies()
    expiry()
    loading()
    stdlib_and_friends()
    threads_test()
    stampede()
    print("local_cache: OK")
