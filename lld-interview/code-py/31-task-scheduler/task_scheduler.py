"""Design a task scheduler: an in-process scheduler library with retries, cancellation, pausing, cron and a job store.

Mirrors code/31-task-scheduler/TaskScheduler.java and page 31 (Design a task scheduler).
- Scheduler        what callers see (a typing.Protocol): schedule(name, task, trigger, retry, priority) -> JobHandle;
                   cancel, pause, resume, status.
- Task             the work, as a command: any callable with no arguments.
- Trigger          strategy for "when next": OneShot, FixedRate (catch up or skip missed runs), FixedDelay, Cron
                   (5 fields, in a time zone). next(planned, start, end) is asked after every run.
- RetryPolicy      strategy for "when to try again": ExponentialBackoff (optional full jitter), or NO_RETRY.
- Job, JobStatus   one scheduled thing and its lifecycle; the transition table refuses illegal events.
- TaskScheduler    a heap of entries ordered by (run_at, -priority, seq) under ONE threading.Condition; a
                   dispatcher thread waits on it with a timeout until the head is due, and is woken early when an
                   earlier job arrives; a ThreadPoolExecutor of workers runs the tasks (the dispatcher never runs a
                   task itself). run_due() runs due jobs on the caller's thread, for deterministic tests.
- JobListener      observer of job events. JobStore: where job records go after every change; recover() rebuilds.
- Clock            injected time: SystemClock (monotonic, epoch-based) or FakeClock.
What differs in Python:
- heapq on a list replaces PriorityQueue; entries are tuples, so the comparison is the tuple order.
- One threading.Condition is both the lock and the "head changed" signal; wait(timeout) plays awaitNanos.
  A second Condition on the same lock signals "quiet" for the tests.
- A worker cannot be interrupted in Python, so cancel(..., interrupt=True) only marks the job; a long task
  should check a flag (or an Event) itself.
- zoneinfo resolves a local time in the spring-forward gap the same way as Java (fold=0: the time before the
  change, which is the shifted time after it), so both files give the same cron times.
"""
from __future__ import annotations

import heapq
import random
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from enum import Enum, auto
from typing import Callable, Optional, Protocol
from zoneinfo import ZoneInfo


# ============================== time ==============================
class Clock(Protocol):
    def millis(self) -> int: ...


class SystemClock:
    def __init__(self) -> None:
        self._epoch = int(time.time() * 1000)
        self._mono = time.monotonic_ns()

    def millis(self) -> int:                    # never goes back
        return self._epoch + (time.monotonic_ns() - self._mono) // 1_000_000


class FakeClock:
    def __init__(self, start: int) -> None:
        self._now = start
        self._lock = threading.Lock()

    def millis(self) -> int:
        return self._now

    def advance(self, ms: int) -> None:
        with self._lock:
            self._now += ms

    def set_at_least(self, t: int) -> None:
        with self._lock:
            self._now = max(self._now, t)


Task = Callable[[], None]


# ============================== when: the trigger strategy ==============================
class Trigger(Protocol):
    def first(self, now: int) -> int: ...
    def next(self, planned: int, start: int, end: int) -> Optional[int]: ...


@dataclass(frozen=True)
class OneShot:
    delay_ms: int

    def first(self, now: int) -> int:
        return now + self.delay_ms

    def next(self, planned: int, start: int, end: int) -> Optional[int]:
        return None


@dataclass(frozen=True)
class FixedRate:
    """Starts on a grid: planned + period. An overrun catches up (missed runs start at once) or skips them."""
    initial_delay_ms: int
    period_ms: int
    skip_missed: bool = False

    def first(self, now: int) -> int:
        return now + self.initial_delay_ms

    def next(self, planned: int, start: int, end: int) -> Optional[int]:
        n = planned + self.period_ms
        if self.skip_missed and n < end:
            n = planned + (end - planned + self.period_ms - 1) // self.period_ms * self.period_ms
        return n


@dataclass(frozen=True)
class FixedDelay:
    """Waits a fixed delay after each run ENDS."""
    initial_delay_ms: int
    delay_ms: int

    def first(self, now: int) -> int:
        return now + self.initial_delay_ms

    def next(self, planned: int, start: int, end: int) -> Optional[int]:
        return end + self.delay_ms


def _field(s: str, lo: int, hi: int) -> frozenset[int]:
    out: set[int] = set()
    for part in s.split(","):
        p = part.split("/")
        step = int(p[1]) if len(p) > 1 else 1
        if p[0] == "*":
            a, z = lo, hi
        elif "-" in p[0]:
            a, z = (int(x) for x in p[0].split("-"))
        else:
            a = int(p[0])
            z = hi if len(p) > 1 else a
        if a < lo or z > hi or a > z or step < 1:
            raise ValueError(f"bad cron field: {s}")
        out.update(range(a, z + 1, step))
    return frozenset(out)


class Cron:
    """minute hour day-of-month month day-of-week in one time zone. A gap time runs shifted by the gap; a
    time that happens twice runs once, at the first. A run that overruns a slot skips it."""

    def __init__(self, expr: str, zone: ZoneInfo) -> None:
        f = expr.split()
        if len(f) != 5:
            raise ValueError("cron needs 5 fields: minute hour day month weekday")
        self.expr, self.zone = expr, zone
        self.minutes, self.hours = sorted(_field(f[0], 0, 59)), sorted(_field(f[1], 0, 23))
        self.days, self.months, self.weekdays = _field(f[2], 1, 31), _field(f[3], 1, 12), _field(f[4], 0, 6)
        self.any_day, self.any_weekday = f[2] == "*", f[4] == "*"

    def _day_matches(self, d: date) -> bool:
        dom, dow = d.day in self.days, (d.isoweekday() % 7) in self.weekdays      # Sunday = 0
        if self.any_day and self.any_weekday:
            return True
        if self.any_day:
            return dow
        if self.any_weekday:
            return dom
        return dom or dow

    def after(self, t: int) -> int:
        d = datetime.fromtimestamp(t / 1000, self.zone).date()
        for _ in range(366 * 8):
            if d.month in self.months and self._day_matches(d):
                for h in self.hours:
                    for m in self.minutes:
                        at = int(datetime(d.year, d.month, d.day, h, m, tzinfo=self.zone).timestamp() * 1000)
                        if at > t:
                            return at
            d += timedelta(days=1)
        raise ValueError(f"cron never fires: {self.expr}")

    def first(self, now: int) -> int:
        return self.after(now)

    def next(self, planned: int, start: int, end: int) -> Optional[int]:
        return self.after(max(planned, end))


# ============================== retries: another strategy ==============================
class RetryPolicy(Protocol):
    def delay_after(self, failures: int, rnd: random.Random) -> Optional[int]: ...


class _NoRetry:
    def delay_after(self, failures: int, rnd: random.Random) -> Optional[int]:
        return None


NO_RETRY = _NoRetry()


@dataclass(frozen=True)
class ExponentialBackoff:
    """max_attempts counts every try. Ceiling = min(cap, base * 2^(failures-1)); full jitter: uniform in [0, ceiling]."""
    base_ms: int
    cap_ms: int
    max_attempts: int
    jitter: bool

    def delay_after(self, failures: int, rnd: random.Random) -> Optional[int]:
        if failures >= self.max_attempts:
            return None
        ceiling = min(self.cap_ms, self.base_ms * 2 ** (failures - 1))   # Python ints do not overflow
        return rnd.randint(0, ceiling) if self.jitter else ceiling


# ============================== the job and its lifecycle ==============================
class Ev(Enum):
    START = auto()
    SUCCEED_AGAIN = auto()
    SUCCEED_LAST = auto()
    FAIL_RETRY = auto()
    FAIL_GIVE_UP = auto()
    CANCEL = auto()
    PAUSE = auto()
    RESUME = auto()


class JobStatus(Enum):
    SCHEDULED = auto()
    RUNNING = auto()
    RETRY_WAIT = auto()
    PAUSED = auto()
    SUCCEEDED = auto()
    DEAD = auto()
    CANCELLED = auto()

    def allows(self, e: Ev) -> bool:
        return (self, e) in TRANSITIONS

    def on(self, e: Ev) -> JobStatus:
        if (self, e) not in TRANSITIONS:
            raise ValueError(f"no {e.name} from {self.name}")
        return TRANSITIONS[(self, e)]

    @property
    def active(self) -> bool:
        return self in (JobStatus.SCHEDULED, JobStatus.RUNNING, JobStatus.RETRY_WAIT)


S = JobStatus
TRANSITIONS: dict[tuple[JobStatus, Ev], JobStatus] = {
    (S.SCHEDULED, Ev.START): S.RUNNING,
    (S.RETRY_WAIT, Ev.START): S.RUNNING,
    (S.RUNNING, Ev.SUCCEED_AGAIN): S.SCHEDULED,
    (S.RUNNING, Ev.SUCCEED_LAST): S.SUCCEEDED,
    (S.RUNNING, Ev.FAIL_RETRY): S.RETRY_WAIT,
    (S.RUNNING, Ev.FAIL_GIVE_UP): S.DEAD,
    **{(s, Ev.CANCEL): S.CANCELLED for s in (S.SCHEDULED, S.RETRY_WAIT, S.PAUSED, S.RUNNING)},
    (S.SCHEDULED, Ev.PAUSE): S.PAUSED,
    (S.RETRY_WAIT, Ev.PAUSE): S.PAUSED,
    (S.PAUSED, Ev.RESUME): S.SCHEDULED,
}


@dataclass(eq=False)
class Job:
    id: int
    name: str
    task: Task
    trigger: Trigger
    retry: RetryPolicy
    priority: int
    status: JobStatus = JobStatus.SCHEDULED
    planned_at: int = 0          # the time this occurrence was planned for
    run_at: int = 0              # when it may start next: planned_at, or a retry time
    failures: int = 0
    runs: int = 0
    version: int = 0             # bumped on every enqueue and cancel: older heap entries are stale
    body_started: bool = False


@dataclass(frozen=True)
class JobEvent:
    job_id: int
    name: str
    frm: Optional[JobStatus]
    to: JobStatus
    at: int
    due_at: int
    detail: str


JobListener = Callable[[JobEvent], None]


@dataclass(frozen=True)
class DeadLetter:
    job_id: int
    name: str
    attempts: int
    last_error: str
    at: int


@dataclass(frozen=True)
class JobRecord:
    id: int
    name: str
    trigger: Trigger
    retry: RetryPolicy
    priority: int
    status: JobStatus
    planned_at: int
    run_at: int
    failures: int


class InMemoryJobStore:
    def __init__(self) -> None:
        self._rows: dict[int, JobRecord] = {}
        self._lock = threading.Lock()

    def save(self, r: JobRecord) -> None:
        with self._lock:
            self._rows[r.id] = r

    def all(self) -> list[JobRecord]:
        with self._lock:
            return list(self._rows.values())

    def copy(self) -> InMemoryJobStore:
        c = InMemoryJobStore()
        c._rows = dict(self._rows)
        return c


class CancelResult(Enum):
    BEFORE_START = auto()
    WHILE_RUNNING = auto()
    TOO_LATE = auto()
    NO_SUCH_JOB = auto()


class Scheduler(Protocol):
    def schedule(self, name: str, task: Task, trigger: Trigger, retry: RetryPolicy = NO_RETRY,
                 priority: int = 0) -> JobHandle: ...
    def cancel(self, job_id: int, interrupt: bool = False) -> CancelResult: ...
    def pause(self, job_id: int) -> bool: ...
    def resume(self, job_id: int) -> bool: ...
    def status(self, job_id: int) -> Optional[JobStatus]: ...


@dataclass(frozen=True)
class JobHandle:
    id: int
    first_run_at: int
    scheduler: Scheduler = field(repr=False)

    def cancel(self) -> CancelResult:
        return self.scheduler.cancel(self.id)

    def status(self) -> Optional[JobStatus]:
        return self.scheduler.status(self.id)


# ============================== the scheduler ==============================
class TaskScheduler:
    def __init__(self, clock: Clock, rnd: Optional[random.Random] = None, store: Optional[InMemoryJobStore] = None) -> None:
        self.clock = clock
        self.rnd = rnd or random.Random()
        self.store = store if store is not None else InMemoryJobStore()
        self._cond = threading.Condition()                  # the one lock, and "the head may have changed"
        self._quiet = threading.Condition(self._cond)       # same lock: "nothing scheduled or running"
        self._heap: list[tuple[int, int, int, int, Job]] = []   # (run_at, -priority, seq, version, job)
        self._jobs: dict[int, Job] = {}
        self._dead: list[DeadLetter] = []
        self._listeners: list[JobListener] = []
        self._last_id = 0
        self._seq = 0
        self._active = 0
        self._stopping = False
        self._dispatcher: Optional[threading.Thread] = None
        self._workers: Optional[ThreadPoolExecutor] = None
        self._free: Optional[threading.Semaphore] = None

    def add_listener(self, listener: JobListener) -> None:
        self._listeners.append(listener)

    # ---------- the public operations, each under the one lock ----------
    def schedule(self, name: str, task: Task, trigger: Trigger, retry: RetryPolicy = NO_RETRY,
                 priority: int = 0) -> JobHandle:
        out: list[JobEvent] = []
        with self._cond:
            self._last_id += 1
            j = Job(self._last_id, name, task, trigger, retry, priority)
            j.planned_at = j.run_at = trigger.first(self.clock.millis())
            self._jobs[j.id] = j
            self._active += 1
            self._enqueue(j)
            self._save(j)
            out.append(JobEvent(j.id, name, None, S.SCHEDULED, self.clock.millis(), j.run_at, "scheduled"))
        self._fire(out)
        return JobHandle(j.id, j.run_at, self)

    def cancel(self, job_id: int, interrupt: bool = False) -> CancelResult:
        out: list[JobEvent] = []
        with self._cond:
            j = self._jobs.get(job_id)
            if j is None:
                return CancelResult.NO_SUCH_JOB
            if not j.status.allows(Ev.CANCEL):
                return CancelResult.TOO_LATE
            started = j.status is S.RUNNING and j.body_started
            self._move(j, Ev.CANCEL, out, "cancelled while running" if started else "cancelled before it started")
            j.version += 1                                   # its heap entry, if any, is now stale
            self._save(j)
        self._fire(out)
        return CancelResult.WHILE_RUNNING if started else CancelResult.BEFORE_START

    def pause(self, job_id: int) -> bool:
        out: list[JobEvent] = []
        with self._cond:
            j = self._jobs.get(job_id)
            if j is None or not j.status.allows(Ev.PAUSE):   # e.g. RUNNING: refused
                return False
            self._move(j, Ev.PAUSE, out, "paused")
            j.version += 1
            self._save(j)
        self._fire(out)
        return True

    def resume(self, job_id: int) -> bool:
        out: list[JobEvent] = []
        with self._cond:
            j = self._jobs.get(job_id)
            if j is None or not j.status.allows(Ev.RESUME):
                return False
            now = self.clock.millis()
            if j.run_at < now:                               # missed while paused: run once, now
                j.planned_at = j.run_at = now
            self._move(j, Ev.RESUME, out, "resumed")
            self._enqueue(j)
            self._save(j)
        self._fire(out)
        return True

    def status(self, job_id: int) -> Optional[JobStatus]:
        with self._cond:
            j = self._jobs.get(job_id)
            return None if j is None else j.status

    def runs(self, job_id: int) -> int:
        with self._cond:
            return self._jobs[job_id].runs

    def dead_letters(self) -> list[DeadLetter]:
        with self._cond:
            return list(self._dead)

    # ---------- internals, called with the lock held ----------
    def _enqueue(self, j: Job) -> None:
        j.version += 1
        entry = (j.run_at, -j.priority, self._seq, j.version, j)
        self._seq += 1
        earlier = not self._heap or entry[:3] < self._heap[0][:3]
        heapq.heappush(self._heap, entry)
        if earlier:
            self._cond.notify()                              # wake the dispatcher: a new earliest job

    def _move(self, j: Job, e: Ev, out: list[JobEvent], detail: str) -> None:
        frm = j.status
        to = frm.on(e)                                       # raises on an illegal event
        j.status = to
        if frm.active and not to.active:
            self._active -= 1
            if self._active == 0:
                self._quiet.notify_all()
        elif not frm.active and to.active:
            self._active += 1
        out.append(JobEvent(j.id, j.name, frm, to, self.clock.millis(), j.run_at, detail))

    def _save(self, j: Job) -> None:
        self.store.save(JobRecord(j.id, j.name, j.trigger, j.retry, j.priority, j.status, j.planned_at, j.run_at, j.failures))

    def _fire(self, events: list[JobEvent]) -> None:        # after the lock is released
        for e in events:
            for listener in self._listeners:
                listener(e)

    def _take_due(self, out: list[JobEvent]) -> Optional[Job]:
        while self._heap:
            run_at, _, _, version, j = self._heap[0]
            if version != j.version:                         # stale: cancelled, paused or re-planned
                heapq.heappop(self._heap)
                continue
            if run_at > self.clock.millis():
                return None
            heapq.heappop(self._heap)
            self._move(j, Ev.START, out, "started")
            self._save(j)
            return j
        return None

    def _next_run_at_locked(self) -> Optional[int]:
        while self._heap:
            run_at, _, _, version, j = self._heap[0]
            if version != j.version:
                heapq.heappop(self._heap)
                continue
            return run_at
        return None

    def _run_job(self, j: Job) -> None:
        with self._cond:
            if j.status is not S.RUNNING:                    # cancelled after it was handed over: never starts
                return
            j.body_started = True
            start = self.clock.millis()
        error: Optional[BaseException] = None
        try:
            j.task()
        except Exception as e:                               # a failing task never kills the worker
            error = e
        self._finish(j, start, self.clock.millis(), error)

    def _finish(self, j: Job, start: int, end: int, error: Optional[BaseException]) -> None:
        out: list[JobEvent] = []
        with self._cond:
            j.body_started = False
            if j.status is not S.RUNNING:                    # cancelled while running
                out.append(JobEvent(j.id, j.name, j.status, j.status, end, j.run_at, "run ended after cancel: no next run"))
            else:
                j.runs += 1
                if error is None:
                    j.failures = 0
                    nxt = j.trigger.next(j.planned_at, start, end)
                    if nxt is not None:
                        j.planned_at = j.run_at = nxt
                        self._move(j, Ev.SUCCEED_AGAIN, out, "succeeded; next run planned")
                        self._enqueue(j)
                    else:
                        self._move(j, Ev.SUCCEED_LAST, out, "succeeded")
                else:
                    j.failures += 1
                    wait = j.retry.delay_after(j.failures, self.rnd)
                    if wait is not None:
                        j.run_at = end + wait
                        self._move(j, Ev.FAIL_RETRY, out, f"failed ({error}); retry in {wait} ms")
                        self._enqueue(j)
                    else:
                        self._move(j, Ev.FAIL_GIVE_UP, out, f"failed {j.failures} times: dead letter")
                        self._dead.append(DeadLetter(j.id, j.name, j.failures, str(error), end))
                self._save(j)
        self._fire(out)

    # ---------- mode 1: deterministic, on the caller's thread ----------
    def run_due(self) -> int:
        n = 0
        while True:
            out: list[JobEvent] = []
            with self._cond:
                j = self._take_due(out)
            self._fire(out)
            if j is None:
                return n
            self._run_job(j)
            n += 1

    def next_run_at(self) -> Optional[int]:
        with self._cond:
            return self._next_run_at_locked()

    # ---------- mode 2: real threads ----------
    def start(self, workers: int) -> None:
        self._workers = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="worker")
        self._free = threading.Semaphore(workers)
        self._dispatcher = threading.Thread(target=self._dispatch_loop, name="dispatcher", daemon=True)
        self._dispatcher.start()

    def _dispatch_loop(self) -> None:
        assert self._free is not None and self._workers is not None
        while not self._stopping:
            self._free.acquire()                             # hold a free worker before taking a job
            out: list[JobEvent] = []
            j: Optional[Job] = None
            with self._cond:
                while j is None and not self._stopping:
                    j = self._take_due(out)
                    if j is not None:
                        break
                    nxt = self._next_run_at_locked()
                    if nxt is None:
                        self._cond.wait()                    # nothing at all: sleep until schedule()
                    else:
                        self._cond.wait(max(0.001, (nxt - self.clock.millis()) / 1000))
            self._fire(out)
            if j is None:
                self._free.release()
                return
            self._workers.submit(self._worker, j)

    def _worker(self, j: Job) -> None:
        assert self._free is not None
        try:
            self._run_job(j)
        finally:
            self._free.release()

    def await_quiet(self, timeout_s: float) -> bool:
        with self._cond:
            return self._quiet.wait_for(lambda: self._active == 0, timeout_s)

    def shutdown(self) -> None:
        self._stopping = True
        with self._cond:
            self._cond.notify_all()
        if self._free is not None:
            self._free.release()                             # in case the dispatcher waits for a worker
        if self._dispatcher is not None:
            self._dispatcher.join(2)
        if self._workers is not None:
            self._workers.shutdown(wait=True)

    # ---------- restart: rebuild from the store ----------
    @staticmethod
    def recover(clock: Clock, store: InMemoryJobStore, tasks: dict[str, Task]) -> TaskScheduler:
        """A job that was RUNNING when the process died runs again now: at-least-once."""
        s = TaskScheduler(clock, store=store)
        with s._cond:
            for r in store.all():
                j = Job(r.id, r.name, tasks[r.name], r.trigger, r.retry, r.priority,
                        status=r.status, planned_at=r.planned_at, run_at=r.run_at, failures=r.failures)
                if j.status is S.RUNNING:
                    j.status, j.run_at = S.SCHEDULED, clock.millis()
                s._jobs[j.id] = j
                s._last_id = max(s._last_id, j.id)
                if j.status.active:
                    s._active += 1
                    s._enqueue(j)
                s._save(j)
        return s


def run_until(s: TaskScheduler, c: FakeClock, until: int) -> None:
    """Drives a FakeClock: jumps to each due time up to `until` and runs what is due."""
    while (n := s.next_run_at()) is not None and n <= until:
        c.set_at_least(n)
        s.run_due()
    c.set_at_least(until)


# ============================== demo and checks ==============================
T0 = 1_000_000


def starts(trigger: Trigger, durations: list[int]) -> list[int]:
    c = FakeClock(T0)
    s = TaskScheduler(c)
    out: list[int] = []

    def tick() -> None:
        out.append(c.millis() - T0)
        c.advance(durations[min(len(out) - 1, len(durations) - 1)])

    s.schedule("tick", tick, trigger)
    run_until(s, c, T0 + 6000)
    return out


def one_shot_and_priority() -> None:
    c = FakeClock(T0)
    s = TaskScheduler(c)
    log: list[str] = []
    a = s.schedule("report", lambda: log.append(f"report@{c.millis() - T0}"), OneShot(1000))
    s.schedule("low", lambda: log.append(f"low@{c.millis() - T0}"), OneShot(500), NO_RETRY, 1)
    s.schedule("high", lambda: log.append(f"high@{c.millis() - T0}"), OneShot(500), NO_RETRY, 9)
    run_until(s, c, T0 + 999)
    assert log == ["high@500", "low@500"], log
    assert a.status() is S.SCHEDULED
    run_until(s, c, T0 + 5000)
    assert log == ["high@500", "low@500", "report@1000"], log
    assert a.status() is S.SUCCEEDED and s.runs(a.id) == 1
    print("one-off: due at 1000 ms, ran once at 1000; two at 500 ms ran high, then low priority: OK")


def rate_versus_delay() -> None:
    d = [100, 2500, 100]
    rate = starts(FixedRate(0, 1000), d)
    skip = starts(FixedRate(0, 1000, skip_missed=True), d)
    delay = starts(FixedDelay(0, 1000), d)
    assert rate == [0, 1000, 3500, 3600, 4000, 5000, 6000], rate
    assert skip == [0, 1000, 4000, 5000, 6000], skip
    assert delay == [0, 1100, 4600, 5700], delay
    print(f"fixed rate (catch up) {rate}, fixed rate (skip) {skip}, fixed delay {delay}: OK")


def retries_and_dead_letter() -> None:
    c = FakeClock(T0)
    s = TaskScheduler(c, random.Random(7))
    tries: list[int] = []

    def bad_task() -> None:
        tries.append(c.millis() - T0)
        raise RuntimeError("crm down")

    bad = s.schedule("sync-crm", bad_task, OneShot(0), ExponentialBackoff(100, 1000, 4, False))
    calls = [0]

    def flaky_task() -> None:
        calls[0] += 1
        if calls[0] < 3:
            raise TimeoutError("timeout")

    flaky = s.schedule("email", flaky_task, OneShot(0), ExponentialBackoff(100, 1000, 5, False))
    seen: list[JobStatus] = []
    s.add_listener(lambda e: seen.append(e.to) if e.job_id == bad.id else None)
    run_until(s, c, T0 + 10_000)
    assert tries == [0, 100, 300, 700], tries
    assert bad.status() is S.DEAD and flaky.status() is S.SUCCEEDED and calls[0] == 3
    assert seen == [S.RUNNING, S.RETRY_WAIT] * 3 + [S.RUNNING, S.DEAD], seen
    dl = s.dead_letters()[0]
    assert dl.name == "sync-crm" and dl.attempts == 4 and dl.last_error == "crm down"
    r = random.Random(1)
    plain, full = ExponentialBackoff(1000, 30_000, 5, False), ExponentialBackoff(1000, 30_000, 5, True)
    plain_times = {plain.delay_after(1, r) for _ in range(200)}
    jitter_slots = {full.delay_after(1, r) // 100 for _ in range(200)}
    assert len(plain_times) == 1 and len(jitter_slots) >= 10, jitter_slots
    assert ExponentialBackoff(1000, 30_000, 99, False).delay_after(40, r) == 30_000
    print(f"retries: attempts at {tries} then dead letter {dl.name} after {dl.attempts}; flaky job succeeded on try 3; "
          f"first retry of 200 jobs: 1 instant without jitter, {len(jitter_slots)} of 11 tenth-second slots with full jitter: OK")


def cancel_pause_and_illegal() -> None:
    c = FakeClock(T0)
    s = TaskScheduler(c)
    ran_a, ran_b = [0], [0]
    a = s.schedule("a", lambda: ran_a.__setitem__(0, ran_a[0] + 1), OneShot(1000))
    assert a.cancel() is CancelResult.BEFORE_START
    b: list[JobHandle] = []

    def b_task() -> None:
        ran_b[0] += 1
        if ran_b[0] == 2:
            assert b[0].cancel() is CancelResult.WHILE_RUNNING
        c.advance(50)

    b.append(s.schedule("b", b_task, FixedRate(0, 1000)))
    run_until(s, c, T0 + 10_000)
    assert ran_a[0] == 0 and a.status() is S.CANCELLED
    assert ran_b[0] == 2 and b[0].status() is S.CANCELLED
    assert a.cancel() is CancelResult.TOO_LATE

    ran_p = [0]
    p = s.schedule("p", lambda: ran_p.__setitem__(0, ran_p[0] + 1), FixedRate(500, 1000))
    assert s.pause(p.id) and p.status() is S.PAUSED
    run_until(s, c, c.millis() + 5000)
    assert ran_p[0] == 0
    assert not s.pause(p.id)
    assert s.resume(p.id) and not s.resume(p.id)
    run_until(s, c, c.millis())
    assert ran_p[0] == 1, ran_p

    legal = sum(1 for st in JobStatus for e in Ev if st.allows(e))
    assert legal == 13, legal
    for fin in (S.SUCCEEDED, S.DEAD, S.CANCELLED):
        for e in Ev:
            assert not fin.allows(e), (fin, e)
    try:
        S.RUNNING.on(Ev.PAUSE)
        raise AssertionError("pause while running must be refused")
    except ValueError:
        pass
    assert not S.SCHEDULED.allows(Ev.RESUME)
    print("cancel before start: never ran; cancel while running: run finished, no next run; pause/resume ran once; "
          "13 legal moves, the other 43 refused: OK")


def ms(dt: datetime) -> int:
    return int(dt.timestamp() * 1000)


def cron() -> None:
    ny, india = ZoneInfo("America/New_York"), ZoneInfo("Asia/Kolkata")
    fri10 = ms(datetime(2026, 12, 18, 10, 0, tzinfo=india))
    n1 = datetime.fromtimestamp(Cron("0 9 * * 1-5", india).first(fri10) / 1000, india)
    assert n1.isoweekday() == 1 and n1.hour == 9 and n1.day == 21, n1
    e15 = datetime.fromtimestamp(Cron("*/15 8-9 * * *", india).first(fri10) / 1000, india)
    assert (e15.hour, e15.minute) == (8, 0)
    at230 = Cron("30 2 * * *", ny)
    gap = at230.first(ms(datetime(2026, 3, 7, 12, 0, tzinfo=ny)))
    after = at230.next(gap, gap, gap + 1000)
    assert datetime.fromtimestamp(gap / 1000, timezone.utc).isoformat() == "2026-03-08T07:30:00+00:00"
    assert datetime.fromtimestamp(after / 1000, ny).strftime("%H:%M") == "02:30"
    at130 = Cron("30 1 * * *", ny)
    f1 = at130.first(ms(datetime(2026, 10, 31, 12, 0, tzinfo=ny)))
    f2 = at130.next(f1, f1, f1 + 1000)
    assert f2 - f1 == 25 * 3_600_000, f2 - f1
    mar7at9 = ms(datetime(2026, 3, 7, 9, 0, tzinfo=ny))
    plus24 = FixedRate(0, 86_400_000).next(mar7at9, mar7at9, mar7at9)
    assert datetime.fromtimestamp(plus24 / 1000, ny).hour == 10
    assert datetime.fromtimestamp(Cron("0 9 * * *", ny).first(mar7at9) / 1000, ny).hour == 9
    try:
        Cron("61 * * * *", ny)
        raise AssertionError("61 is not a minute")
    except ValueError:
        pass
    print("cron: Fri 10:00 -> Mon 09:00 (weekdays); 02:30 in the spring gap -> 03:30 EDT; 01:30 twice in autumn -> once; "
          "24 h fixed rate lands at 10:00 after the change: OK")


def recover_after_crash() -> None:
    c = FakeClock(T0)
    disk = InMemoryJobStore()
    s = TaskScheduler(c, store=disk)
    at_crash: list[InMemoryJobStore] = []
    bill_runs = [0]

    def bill() -> None:
        bill_runs[0] += 1
        if not at_crash:
            at_crash.append(disk.copy())                     # the process dies here

    tasks: dict[str, Task] = {"bill": bill, "later": lambda: None}
    s.schedule("bill", tasks["bill"], OneShot(100))
    s.schedule("later", tasks["later"], OneShot(5000))
    run_until(s, c, T0 + 200)
    assert any(r.name == "bill" and r.status is S.RUNNING for r in at_crash[0].all())
    restarted = TaskScheduler.recover(c, at_crash[0], tasks)
    run_until(restarted, c, T0 + 6000)
    assert bill_runs[0] == 2
    assert restarted.status(1) is S.SUCCEEDED and restarted.status(2) is S.SUCCEEDED
    assert restarted.schedule("later", tasks["later"], OneShot(0)).id == 3
    print("restart: the store said bill was RUNNING, so it ran again (2 runs, at-least-once); later still ran once: OK")


# ---------- real threads ----------
def many_threads_exactly_once_never_early() -> None:
    clock = SystemClock()
    s = TaskScheduler(clock)
    producers, per = 8, 100
    n = producers * per
    ran = [0] * n
    ran_lock = threading.Lock()
    early = [0]
    worst = [0]

    def on_event(e: JobEvent) -> None:
        if e.to is S.RUNNING:
            with ran_lock:
                if e.at < e.due_at:
                    early[0] += 1
                worst[0] = max(worst[0], e.at - e.due_at)

    s.add_listener(on_event)
    s.start(4)
    go = threading.Event()

    def producer(base: int) -> None:
        go.wait()
        for i in range(per):
            idx = base + i
            delay = random.randrange(150)
            not_before = clock.millis() + delay

            def task(idx: int = idx, not_before: int = not_before) -> None:
                with ran_lock:
                    if clock.millis() < not_before:
                        early[0] += 1
                    ran[idx] += 1

            s.schedule(f"t{idx}", task, OneShot(delay))

    ts = [threading.Thread(target=producer, args=(p * per,)) for p in range(producers)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    assert s.await_quiet(15), "jobs still pending"
    s.shutdown()
    assert all(x == 1 for x in ran), [i for i, x in enumerate(ran) if x != 1][:5]
    assert early[0] == 0, f"{early[0]} jobs started before their due time"
    print(f"threads: {producers} threads scheduled {n} jobs, 4 workers; each ran exactly once, none early "
          f"(latest start {worst[0]} ms after due, varies): OK")


def cancel_race() -> None:
    clock = SystemClock()
    s = TaskScheduler(clock)
    n = 800
    ran = [0] * n
    ran_lock = threading.Lock()

    def make(i: int) -> Task:
        def task() -> None:
            with ran_lock:
                ran[i] += 1
            time.sleep(0.0003)
        return task

    handles = [s.schedule(f"c{i}", make(i), OneShot(5 + random.randrange(60))) for i in range(n)]
    result: dict[int, CancelResult] = {}
    s.start(4)

    def canceller() -> None:
        for _ in range(250):
            i = random.randrange(n)
            cr = handles[i].cancel()
            if cr is not CancelResult.TOO_LATE:
                with ran_lock:
                    result[i] = cr
            time.sleep(0.0001)

    ts = [threading.Thread(target=canceller) for _ in range(4)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert s.await_quiet(15)
    s.shutdown()
    before = during = normal = 0
    for i in range(n):
        if result.get(i) is CancelResult.BEFORE_START:
            before += 1
            assert ran[i] == 0, f"cancelled job {i} started"
        else:
            assert ran[i] == 1, f"job {i} ran {ran[i]}"
            if result.get(i) is CancelResult.WHILE_RUNNING:
                during += 1
            else:
                normal += 1
    assert before > 0
    print(f"threads, cancel race: {before} cancelled before start (none ran), {during} while running, "
          f"{normal} ran normally (numbers vary): OK")


def slow_task_does_not_block_others() -> None:
    clock = SystemClock()
    s = TaskScheduler(clock)
    fast_done = threading.Semaphore(0)
    slow_saw_all = [False]

    def slow() -> None:
        slow_saw_all[0] = all(fast_done.acquire(timeout=5) for _ in range(20))

    s.start(2)
    s.schedule("slow", slow, OneShot(0))
    for i in range(20):
        s.schedule(f"fast{i}", fast_done.release, OneShot(20))
    t0 = clock.millis()
    ran_at = [0]
    s.schedule("far", lambda: None, OneShot(2000))
    time.sleep(0.05)
    s.schedule("near", lambda: ran_at.__setitem__(0, clock.millis()), OneShot(30))
    assert s.await_quiet(10)
    s.shutdown()
    assert slow_saw_all[0], "the 20 fast jobs ran while the slow one held a worker"
    assert ran_at[0] - t0 < 1500, f"the near job waited for the far one: {ran_at[0] - t0}"
    print("threads: a slow job held one of 2 workers while 20 fast jobs ran on the other; "
          "a job due in 30 ms woke the dispatcher early: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    one_shot_and_priority()
    rate_versus_delay()
    retries_and_dead_letter()
    cancel_pause_and_illegal()
    cron()
    recover_after_crash()
    many_threads_exactly_once_never_early()
    cancel_race()
    slow_task_does_not_block_others()
    print("task_scheduler: OK")
