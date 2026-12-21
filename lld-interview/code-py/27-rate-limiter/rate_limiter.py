"""Design a rate limiter library: an in-process limiter for application code and an HTTP filter.

Mirrors code/27-rate-limiter/RateLimiterLibrary.java and page 27 (Design a rate limiter library).
The algorithms are taught on DSA page 32; this file is the DESIGN around them.
- RateLimiter         what callers see (a typing.Protocol): try_acquire(key, permits=1) -> Decision.
- Decision            allowed?, which rule decided, permits remaining, seconds to wait before a retry.
- Rule                configuration: "limit permits per window", and the Algorithm that enforces it.
- Algorithm           strategy + factory: a callable (rule, now) -> KeyState. TOKEN_BUCKET, FIXED_WINDOW,
                      SLIDING_LOG, SLIDING_COUNTER.
- KeyState            the limit state of ONE key: TokenBucket, FixedWindow, SlidingLog, SlidingCounter.
- KeyedRateLimiter    the per-key store: a dict from key to KeyState, created lazily, idle keys evicted,
                      the rule reloadable at run time.
- CompositeLimiter    several rules at once; a rejection refunds the rules that said yes.
- RateLimitFilter     decorator / middleware around an HTTP handler: 429 + Retry-After, RateLimit headers.
- Clock               injected time in nanoseconds: time.monotonic_ns by default, FakeClock in tests.
What differs in Python:
- The standard library has no compare-and-set, so each KeyState takes its own small threading.Lock
  (lock per key). The Java version uses a CAS loop on an immutable state for three of the four.
- The GIL does not make "read tokens, decide, write tokens" one step: a thread can be switched out
  between any two lines. NaiveTokenBucket below shows the lost update with a threading.Barrier.
- Creating a key's state uses a lock around "look up, else create" (Java uses computeIfAbsent).
"""
from __future__ import annotations

import math
import threading
import time
from collections import deque
from dataclasses import dataclass
from typing import Callable, Protocol

NANOS = 1_000_000_000


class Clock(Protocol):
    def nanos(self) -> int: ...


class SystemClock:
    """Monotonic: it never jumps when the wall clock is corrected."""

    def nanos(self) -> int:
        return time.monotonic_ns()


class FakeClock:
    """A clock for tests: it moves only when told to."""

    def __init__(self) -> None:
        self._now = 0
        self._lock = threading.Lock()

    def nanos(self) -> int:
        return self._now

    def advance_ms(self, ms: int) -> None:
        with self._lock:
            self._now += ms * 1_000_000

    def set_ms(self, ms: float) -> None:
        self._now = int(ms * 1_000_000)


@dataclass(frozen=True)
class Rule:
    """At most `limit` permits per `window_s` seconds, enforced by `algorithm`."""
    name: str
    limit: int
    window_s: float
    algorithm: "Algorithm"

    def __post_init__(self) -> None:
        if self.limit < 1:
            raise ValueError("limit must be at least 1")
        if self.window_s <= 0:
            raise ValueError("window must be positive")

    @property
    def window_ns(self) -> int:
        return int(self.window_s * NANOS)


@dataclass(frozen=True)
class Decision:
    allowed: bool
    rule: Rule
    remaining: int
    retry_after_ns: int = 0

    @staticmethod
    def allow(rule: Rule, remaining: int) -> "Decision":
        return Decision(True, rule, max(0, remaining), 0)

    @staticmethod
    def reject(rule: Rule, wait_ns: int) -> "Decision":
        return Decision(False, rule, 0, max(1, wait_ns))

    @property
    def retry_after_seconds(self) -> int:
        """Retry-After is whole seconds: round UP, or the client comes back too early."""
        return 0 if self.allowed else -(-self.retry_after_ns // NANOS)


class KeyState(Protocol):
    rule: Rule

    def try_acquire(self, permits: int, now: int) -> Decision: ...
    def refund(self, permits: int, now: int) -> None: ...
    def last_used(self) -> int: ...


Algorithm = Callable[[Rule, int], KeyState]


# ======================= the four algorithms (DSA page 32 explains each one) =======================

class TokenBucket:
    """Up to `limit` tokens; one more every window/limit; a request takes `permits` tokens."""

    def __init__(self, rule: Rule, now: int) -> None:
        self.rule = rule
        self._capacity = rule.limit
        self._nanos_per_token = max(1, rule.window_ns // rule.limit)
        self._tokens = self._capacity          # a new key starts with a full bucket
        self._last = now
        self._used = now
        self._lock = threading.Lock()          # lock per key: Python has no compare-and-set

    def _refill(self, now: int) -> None:
        if now <= self._last:                  # another thread already moved time on: never go back
            return
        earned = (now - self._last) // self._nanos_per_token
        if earned == 0:
            return
        if self._tokens + earned >= self._capacity:
            self._tokens, self._last = self._capacity, now
        else:
            self._tokens += earned
            self._last += earned * self._nanos_per_token   # keep the part-token's time

    def try_acquire(self, permits: int, now: int) -> Decision:
        with self._lock:
            self._used = now
            self._refill(now)
            if self._tokens < permits:
                return Decision.reject(self.rule, self._last + (permits - self._tokens) * self._nanos_per_token - now)
            self._tokens -= permits
            return Decision.allow(self.rule, self._tokens)

    def refund(self, permits: int, now: int) -> None:
        with self._lock:
            self._tokens = min(self._capacity, self._tokens + permits)

    def last_used(self) -> int:
        return self._used


class FixedWindow:
    """One counter per clock-aligned window; it resets at each window edge."""

    def __init__(self, rule: Rule, now: int) -> None:
        self.rule = rule
        self._w = rule.window_ns
        self._start = now // self._w * self._w
        self._count = 0
        self._used = now
        self._lock = threading.Lock()

    def try_acquire(self, permits: int, now: int) -> Decision:
        with self._lock:
            self._used = now
            start = now // self._w * self._w
            if start > self._start:
                self._start, self._count = start, 0
            if self._count + permits > self.rule.limit:
                return Decision.reject(self.rule, self._start + self._w - now)
            self._count += permits
            return Decision.allow(self.rule, self.rule.limit - self._count)

    def refund(self, permits: int, now: int) -> None:
        with self._lock:
            if self._start == now // self._w * self._w:
                self._count = max(0, self._count - permits)

    def last_used(self) -> int:
        return self._used


class SlidingLog:
    """The time of every allowed permit in the last window. Exact; memory grows with the limit."""

    def __init__(self, rule: Rule, now: int) -> None:
        self.rule = rule
        self._w = rule.window_ns
        self._log: deque[int] = deque()
        self._used = now
        self._lock = threading.Lock()

    def try_acquire(self, permits: int, now: int) -> Decision:
        with self._lock:
            self._used = now
            if self._log and now < self._log[-1]:
                now = self._log[-1]                       # keep the log in time order
            while self._log and self._log[0] <= now - self._w:
                self._log.popleft()                       # forget what left the window
            if len(self._log) + permits > self.rule.limit:
                must_leave = len(self._log) + permits - self.rule.limit
                return Decision.reject(self.rule, self._log[must_leave - 1] + self._w - now)
            self._log.extend([now] * permits)
            return Decision.allow(self.rule, self.rule.limit - len(self._log))

    def refund(self, permits: int, now: int) -> None:
        with self._lock:
            for _ in range(min(permits, len(self._log))):
                self._log.pop()

    def last_used(self) -> int:
        return self._used


class SlidingCounter:
    """This window's count plus a fading share of the previous window's count."""

    def __init__(self, rule: Rule, now: int) -> None:
        self.rule = rule
        self._w = rule.window_ns
        self._start = now // self._w * self._w
        self._prev = 0
        self._curr = 0
        self._used = now
        self._lock = threading.Lock()

    def _roll(self, now: int) -> None:
        start = now // self._w * self._w
        if start <= self._start:
            return
        self._prev = self._curr if start == self._start + self._w else 0
        self._curr = 0
        self._start = start

    def try_acquire(self, permits: int, now: int) -> Decision:
        with self._lock:
            self._used = now
            self._roll(now)
            elapsed = max(0, min(self._w, now - self._start))
            estimate = self._prev * (self._w - elapsed) / self._w + self._curr   # prev fades as the window fills
            if estimate + permits > self.rule.limit:
                return Decision.reject(self.rule, self._wait(elapsed, permits))
            self._curr += permits
            return Decision.allow(self.rule, math.floor(self.rule.limit - estimate - permits))

    def _wait(self, elapsed: int, permits: int) -> int:
        limit, w = self.rule.limit, self._w
        if self._curr + permits <= limit and self._prev > 0:
            at = w - (limit - self._curr - permits) * w / self._prev
            return math.ceil(at) - elapsed
        to_next = w - elapsed
        if self._curr == 0 or permits >= limit:
            return to_next
        return to_next + max(0, math.ceil(w - (limit - permits) * w / self._curr))

    def refund(self, permits: int, now: int) -> None:
        with self._lock:
            if self._start == now // self._w * self._w:
                self._curr = max(0, self._curr - permits)

    def last_used(self) -> int:
        return self._used


TOKEN_BUCKET: Algorithm = TokenBucket
FIXED_WINDOW: Algorithm = FixedWindow
SLIDING_LOG: Algorithm = SlidingLog
SLIDING_COUNTER: Algorithm = SlidingCounter
ALGOS: dict[str, Algorithm] = {
    "token bucket": TOKEN_BUCKET, "fixed window": FIXED_WINDOW,
    "sliding log": SLIDING_LOG, "sliding counter": SLIDING_COUNTER,
}


# ======================= the library around the algorithms =======================

class RateLimiter(Protocol):
    def try_acquire(self, key: str, permits: int = 1) -> Decision: ...


class KeyedRateLimiter:
    """One rule, one state per key. States are created on first use and evicted when idle."""

    def __init__(self, rule: Rule, clock: Clock) -> None:
        self._rule = rule
        self._clock = clock
        self._states: dict[str, KeyState] = {}
        self._create = threading.Lock()        # guards "look up, else create" and eviction

    @property
    def rule(self) -> Rule:
        return self._rule

    def try_acquire(self, key: str, permits: int = 1) -> Decision:
        r = self._rule                          # read once: a reload may swap it at any moment
        if not 1 <= permits <= r.limit:
            raise ValueError(f"permits must be 1..{r.limit}, was {permits}")
        now = self._clock.nanos()
        s = self._states.get(key)
        if s is None or s.rule is not r:
            with self._create:                   # created once per key, lazily; moved to a reloaded rule
                s = self._states.get(key)
                if s is None or s.rule is not r:
                    s = r.algorithm(r, now)
                    self._states[key] = s
        return s.try_acquire(permits, now)

    def refund(self, key: str, permits: int) -> None:
        s = self._states.get(key)
        if s is not None:
            s.refund(permits, self._clock.nanos())

    def reload(self, rule: Rule) -> None:
        """New limits at run time. Each key moves to the new rule on its next request, with a fresh state."""
        self._rule = rule

    def evict_idle(self, idle_s: float) -> int:
        """Removes keys idle for at least idle_s seconds; idle_s must be at least one window."""
        if idle_s < self._rule.window_s:
            raise ValueError("idle time shorter than the window would forget recent requests")
        now, limit = self._clock.nanos(), int(idle_s * NANOS)
        with self._create:
            dead = [k for k, s in self._states.items() if now - s.last_used() >= limit]
            for k in dead:
                del self._states[k]
        return len(dead)

    def keys(self) -> int:
        return len(self._states)


class CompositeLimiter:
    """Allowed only if every rule allows. A rejection refunds the rules that said yes."""

    def __init__(self, limiters: list[KeyedRateLimiter]) -> None:
        if not limiters:
            raise ValueError("at least one rule")
        self._limiters = list(limiters)

    def try_acquire(self, key: str, permits: int = 1) -> Decision:
        took: list[KeyedRateLimiter] = []
        tightest: Decision | None = None
        for lim in self._limiters:
            d = lim.try_acquire(key, permits)
            if not d.allowed:
                for t in took:
                    t.refund(key, permits)          # a refused request must not use up the other rules
                return d
            took.append(lim)
            if tightest is None or d.remaining < tightest.remaining:
                tightest = d
        assert tightest is not None
        return tightest


# ======================= HTTP: the limiter as middleware =======================

@dataclass(frozen=True)
class Request:
    method: str
    path: str
    ip: str
    headers: dict[str, str]


@dataclass(frozen=True)
class Response:
    status: int
    headers: dict[str, str]
    body: str


Handler = Callable[[Request], Response]
KeyResolver = Callable[[Request], str]


def api_key_or_ip(req: Request) -> str:
    """The API key if there is one, otherwise the client's IP address."""
    k = req.headers.get("X-Api-Key")
    return f"key:{k}" if k is not None else f"ip:{req.ip}"


class RateLimitFilter:
    """Decorator: called like the handler it wraps, with the limit checked first."""

    def __init__(self, nxt: Handler, limiter: RateLimiter, keys: KeyResolver,
                 cost: Callable[[Request], int] = lambda r: 1) -> None:
        self._next, self._limiter, self._keys, self._cost = nxt, limiter, keys, cost

    def __call__(self, req: Request) -> Response:
        d = self._limiter.try_acquire(self._keys(req), self._cost(req))
        r = d.rule
        h = {
            "RateLimit-Policy": f'"{r.name}";q={r.limit};w={int(r.window_s)}',   # IETF draft
            "RateLimit": f'"{r.name}";a={d.remaining}',                          # IETF draft
            "X-RateLimit-Limit": str(r.limit),                                   # common, not a standard
            "X-RateLimit-Remaining": str(d.remaining),
        }
        if not d.allowed:
            h["Retry-After"] = str(d.retry_after_seconds)                        # RFC 9110: seconds
            return Response(429, h, "Too Many Requests")                         # RFC 6585
        res = self._next(req)
        return Response(res.status, {**res.headers, **h}, res.body)


# ======================= demo and checks =======================

class NaiveTokenBucket:
    """A token bucket WITHOUT a lock: read, decide, write. `gap` runs between the read and the write."""

    def __init__(self, tokens: int, gap: Callable[[], None]) -> None:
        self.tokens = tokens
        self._gap = gap

    def try_acquire(self) -> bool:
        seen = self.tokens          # read
        self._gap()                 # another thread runs here
        if seen < 1:                # decide on what was read
            return False
        self.tokens = seen - 1      # write: overwrites the other thread's write (a lost update)
        return True


def rule(name: str, limit: int, window_s: float, algo: Algorithm) -> Rule:
    return Rule(name, limit, window_s, algo)


def burst(lim: RateLimiter, key: str, n: int) -> int:
    return sum(1 for _ in range(n) if lim.try_acquire(key).allowed)


def timeline() -> None:
    got, first_retry = {}, {}
    for name, algo in ALGOS.items():
        c = FakeClock()
        lim = KeyedRateLimiter(rule("5 per 10 s", 5, 10, algo), c)
        a = burst(lim, "alice", 5)
        sixth = lim.try_acquire("alice")
        c.set_ms(4_000)
        b = burst(lim, "alice", 1)
        c.set_ms(10_500)
        d = burst(lim, "alice", 3)
        c.set_ms(12_000)
        f = burst(lim, "alice", 1)
        assert a == 5 and not sixth.allowed
        got[name] = f"{a}/6, {b}/1, {d}/3, {f}/1"
        first_retry[name] = sixth.retry_after_ns // 1_000_000
    assert got == {
        "token bucket": "5/6, 1/1, 3/3, 1/1",       # 2 s per token
        "fixed window": "5/6, 0/1, 3/3, 1/1",       # a new window at 10 s
        "sliding log": "5/6, 0/1, 3/3, 1/1",        # the five from 0 s leave the log at 10 s
        "sliding counter": "5/6, 0/1, 0/3, 1/1",    # at 10.5 s: 5 x 0.95 = 4.75 still counts
    }, got
    assert first_retry == {"token bucket": 2_000, "fixed window": 10_000, "sliding log": 10_000,
                           "sliding counter": 12_000}, first_retry
    print(f"timeline (5 per 10 s; 6 at 0 s, 1 at 4 s, 3 at 10.5 s, 1 at 12 s): {got}; "
          f"first Retry-After in ms {first_retry}: OK")


def edge_burst() -> None:
    passed = {}
    for name, algo in ALGOS.items():
        c = FakeClock()
        lim = KeyedRateLimiter(rule("5 per 10 s", 5, 10, algo), c)
        c.set_ms(9_900)
        a = burst(lim, "bob", 5)
        c.set_ms(10_100)
        passed[name] = a + burst(lim, "bob", 5)
    assert passed == {"token bucket": 5, "fixed window": 10, "sliding log": 5, "sliding counter": 5}, passed
    print(f"edge burst (5 at 9.9 s, 5 at 10.1 s): passed {passed}: OK")


def composite() -> None:
    c = FakeClock()
    per_second = KeyedRateLimiter(rule("per-second", 3, 1, TOKEN_BUCKET), c)
    per_minute = KeyedRateLimiter(rule("per-minute", 10, 60, FIXED_WINDOW), c)
    both = CompositeLimiter([per_second, per_minute])
    per_sec = []
    for s in range(6):
        c.set_ms(s * 1_000)
        per_sec.append(burst(both, "carol", 5))
    assert per_sec == [3, 3, 3, 1, 0, 0], per_sec
    d = both.try_acquire("carol")
    assert not d.allowed and d.rule.name == "per-minute" and d.retry_after_seconds == 55
    assert per_second.try_acquire("carol", 3).allowed      # refunded each time per-minute said no
    print(f"composite (3/s AND 10/min, 5 requests a second): allowed per second {per_sec}; "
          f"then refused by per-minute, Retry-After 55 s; per-second refunded: OK")


def eviction() -> None:
    c = FakeClock()
    lim = KeyedRateLimiter(rule("10 per minute", 10, 60, TOKEN_BUCKET), c)
    for i in range(1000):
        lim.try_acquire(f"user{i}")
    c.set_ms(30_000)
    for i in range(500):
        lim.try_acquire(f"user{i}")
    c.set_ms(70_000)
    assert lim.keys() == 1000
    assert lim.evict_idle(60) == 500 and lim.keys() == 500
    back = lim.try_acquire("user999")
    assert back.allowed and back.remaining == 9             # a full bucket, as it would have been anyway
    try:
        lim.evict_idle(10)
        raise AssertionError("an idle time below the window must be refused")
    except ValueError:
        pass
    print("eviction: 1000 keys, 500 idle for 70 s removed; a returning key starts full; "
          "idle time below the window refused: OK")


def reload() -> None:
    c = FakeClock()
    lim = KeyedRateLimiter(rule("free", 5, 10, TOKEN_BUCKET), c)
    assert burst(lim, "dave", 6) == 5
    lim.reload(rule("pro", 20, 10, SLIDING_COUNTER))
    d = lim.try_acquire("dave")
    assert d.allowed and d.rule.name == "pro" and d.remaining == 19
    assert burst(lim, "dave", 30) == 19
    try:
        lim.try_acquire("dave", 21)
        raise AssertionError("more permits than the limit must be refused")
    except ValueError:
        pass
    print("reload: free 5/10 s -> pro 20/10 s with a different algorithm, no restart; 21 permits refused as an error: OK")


def http() -> None:
    c = FakeClock()
    lim = KeyedRateLimiter(rule("api", 10, 60, TOKEN_BUCKET), c)

    def app(req: Request) -> Response:
        return Response(200, {"Content-Type": "text/plain"}, f"hello {req.path}")

    with_limit = RateLimitFilter(app, lim, api_key_or_ip, lambda r: 5 if r.path.startswith("/export") else 1)
    ok = Request("GET", "/orders", "10.0.0.7", {"X-Api-Key": "k1"})
    export = Request("GET", "/export", "10.0.0.7", {"X-Api-Key": "k1"})
    r1 = with_limit(ok)
    assert r1.status == 200 and r1.headers["RateLimit"] == '"api";a=9' and r1.body == "hello /orders"
    assert r1.headers["RateLimit-Policy"] == '"api";q=10;w=60'
    r2 = with_limit(export)
    assert r2.status == 200 and r2.headers["X-RateLimit-Remaining"] == "4"
    r3 = with_limit(export)                                  # needs 5, has 4: wait for one token = 6 s
    assert r3.status == 429 and r3.headers["Retry-After"] == "6", r3
    assert with_limit(Request("GET", "/orders", "10.0.0.7", {})).status == 200   # limited by IP: another key
    print('http: 200 with RateLimit "api";a=9; export costs 5; 429 with Retry-After: 6; '
          'same IP without a key is a separate key: OK')


def run_threads(n: int, body: Callable[[], None]) -> None:
    go = threading.Event()
    errors: list[BaseException] = []

    def wrap() -> None:
        go.wait()
        try:
            body()
        except BaseException as ex:  # noqa: BLE001 - report every failure
            errors.append(ex)

    ts = [threading.Thread(target=wrap) for _ in range(n)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    assert not errors, errors


def lost_update() -> None:
    all_read = threading.Barrier(8)
    naive = NaiveTokenBucket(5, lambda: all_read.wait())
    naive_ok: list[bool] = []
    run_threads(8, lambda: naive_ok.append(naive.try_acquire()))
    assert sum(naive_ok) == 8                                # 8 allowed with 5 tokens

    lim = KeyedRateLimiter(rule("5 per 10 s", 5, 10, TOKEN_BUCKET), FakeClock())
    ok: list[bool] = []
    run_threads(8, lambda: ok.append(lim.try_acquire("k").allowed))
    assert sum(ok) == 5
    print("lost update: naive read-decide-write lets 8 of 8 through with 5 tokens; the per-key lock lets exactly 5: OK")


def threads_test() -> None:
    n_threads, tries, phases, step_ms = 8, 60, 12, 2_500
    for name, algo in ALGOS.items():
        multi, single = [], []
        for out, threaded in ((multi, True), (single, False)):
            c = FakeClock()
            lim = KeyedRateLimiter(rule("50 per 10 s", 50, 10, algo), c)
            for p in range(phases):
                c.set_ms(p * step_ms + 1)
                allowed = [0]
                count_lock = threading.Lock()

                def hammer() -> None:
                    mine = sum(1 for _ in range(tries) if lim.try_acquire("hot").allowed)
                    with count_lock:
                        allowed[0] += mine

                if threaded:
                    run_threads(n_threads, hammer)
                else:
                    allowed[0] = sum(1 for _ in range(n_threads * tries) if lim.try_acquire("hot").allowed)
                out.append(allowed[0])
        assert multi == single, (name, multi, single)
        for p in range(phases - 3):
            s = sum(multi[p:p + 4])
            if name == "token bucket":
                assert s <= 50 + 50 * 3 // 4, s
            elif name == "fixed window":
                assert s <= 100, s
            else:
                assert s <= 50, (name, s)
        assert multi[0] == 50
    print("threads: 8 threads x 60 tries on one key, 12 phases, each algorithm: same counts as one thread; "
          "never above the limit in a window: OK")


def moving_clock() -> None:
    c = FakeClock()
    lim = KeyedRateLimiter(rule("100 per s", 100, 1, TOKEN_BUCKET), c)
    allowed = [0]
    count_lock = threading.Lock()
    stop = threading.Event()
    running = threading.Barrier(5)

    def worker() -> None:
        running.wait()
        while not stop.is_set():
            if lim.try_acquire("hot").allowed:
                with count_lock:
                    allowed[0] += 1

    ws = [threading.Thread(target=worker) for _ in range(4)]
    for w in ws:
        w.start()
    running.wait()
    for _ in range(200):
        c.advance_ms(10)                                    # one token's worth of time per step
        time.sleep(0.0005)
    stop.set()
    for w in ws:
        w.join()
    assert 100 <= allowed[0] <= 100 + 2_000 // 10, allowed[0]
    print("moving clock: 4 threads while the fake clock runs 2 s; allowed never above 100 + 200 = 300: OK")


def real_clock() -> None:
    lim = KeyedRateLimiter(rule("200 per s", 200, 1, TOKEN_BUCKET), SystemClock())
    allowed = [0]
    count_lock = threading.Lock()
    t0 = time.monotonic_ns()
    end = t0 + 300_000_000

    def hammer() -> None:
        mine = 0
        while time.monotonic_ns() < end:
            if lim.try_acquire("hot").allowed:
                mine += 1
        with count_lock:
            allowed[0] += mine

    run_threads(4, hammer)
    elapsed = time.monotonic_ns() - t0
    bound = 200 + elapsed // 5_000_000 + 1
    assert 200 <= allowed[0] <= bound, (allowed[0], bound)
    print("real clock: 4 threads for 0.3 s at 200/s; allowed within capacity + rate x time: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    timeline()
    edge_burst()
    composite()
    eviction()
    reload()
    http()
    lost_update()
    threads_test()
    moving_clock()
    real_clock()
    print("rate_limiter: OK")
