"""What a thread pool does with its queue: Java's ThreadPoolExecutor rules vs Python's executor.

Mirrors code/48-scheduling-allocation/PoolBehaviour.java and page 48 #pools.
Java's ThreadPoolExecutor.execute(): (1) fewer than core threads -> start a thread; (2) else
offer to the queue; (3) queue refused -> start a thread up to max; (4) else the rejection
policy (Abort throws, Discard drops silently, CallerRuns runs the task on the submitter).

Python's concurrent.futures.ThreadPoolExecutor is a different machine, and the test checks
that on the real class:
  - one size, max_workers; there is no core/max split and no keep-alive;
  - threads are started lazily, one per submit while no worker is idle, up to max_workers,
    and only THEN do tasks queue: the opposite order to Java's core -> queue -> max;
  - the work queue is an unbounded queue.SimpleQueue, so submit() never rejects (it raises
    RuntimeError only after shutdown) and there is no backpressure: a fast producer can queue
    work without limit. Bound it yourself, e.g. with a threading.BoundedSemaphore.
JavaLikePool below re-implements Java's four steps with threading so the Java checks can run
as they are. One more trap: queue.Queue(maxsize=0) means UNBOUNDED in Python, not "no storage"
like Java's SynchronousQueue; the emulation models a synchronous hand-off explicitly.
"""
from __future__ import annotations

import threading
from collections import deque
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor

Task = Callable[[], None]


class RejectedExecution(RuntimeError):
    pass


class JavaLikePool:
    """core/max threads, a queue of `capacity` (None = unbounded, 0 = synchronous hand-off), a policy."""

    def __init__(self, core: int, max_threads: int, capacity: int | None, policy: str) -> None:
        assert policy in ("abort", "discard", "caller_runs")
        self.core, self.max, self.capacity, self.policy = core, max_threads, capacity, policy
        self._queue: deque[Task] = deque()
        self._cond = threading.Condition()
        self._idle = 0                                  # workers blocked waiting for a task
        self._threads: list[threading.Thread] = []
        self._shutdown = False

    def _worker(self, first: Task) -> None:
        task: Task | None = first
        while task is not None:
            task()
            with self._cond:
                while not self._queue and not self._shutdown:
                    self._idle += 1
                    self._cond.wait()
                    self._idle -= 1
                task = self._queue.popleft() if self._queue else None

    def _start(self, first: Task) -> None:
        t = threading.Thread(target=self._worker, args=(first,), daemon=True)
        self._threads.append(t)
        t.start()

    def _offer(self, task: Task) -> bool:
        if self.capacity == 0:                          # synchronous: only an idle worker can take it
            room = len(self._queue) < self._idle
        else:
            room = self.capacity is None or len(self._queue) < self.capacity
        if room:
            self._queue.append(task)
            self._cond.notify()
            return True
        return False

    def execute(self, task: Task) -> None:
        with self._cond:
            if len(self._threads) < self.core:          # (1)
                self._start(task)
                return
            if self._offer(task):                       # (2)
                return
            if len(self._threads) < self.max:           # (3)
                self._start(task)
                return
        if self.policy == "abort":                      # (4)
            raise RejectedExecution("pool and queue are full")
        if self.policy == "caller_runs":
            task()                                      # runs on the submitting thread
        # "discard": dropped silently

    def pool_size(self) -> int:
        return len(self._threads)

    def queued(self) -> int:
        return len(self._queue)

    def shutdown(self) -> None:
        with self._cond:
            self._shutdown = True
            self._cond.notify_all()
        for t in self._threads:
            t.join(10)
            assert not t.is_alive(), "pool did not finish"


def submit(capacity: int | None, core: int, max_threads: int, tasks: int, policy: str) -> tuple[int, int, int]:
    release = threading.Event()                         # plays CountDownLatch(1)
    pool = JavaLikePool(core, max_threads, capacity, policy)
    rejected = 0
    for _ in range(tasks):
        try:
            pool.execute(lambda: release.wait())
        except RejectedExecution:
            rejected += 1
    threads, queued = pool.pool_size(), pool.queued()
    release.set()
    pool.shutdown()
    return threads, queued, rejected


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Unbounded queue: max is never used. 20 blocked tasks -> 2 threads, 18 queued, none rejected.
    assert submit(None, 2, 10, 20, "abort") == (2, 18, 0)
    # Bounded queue of 5: core 2, then 5 queue, then threads up to 10, then rejections.
    assert submit(5, 2, 10, 20, "abort") == (10, 5, 5)
    # Synchronous hand-off (no storage): every task needs a thread at once; above max it is rejected.
    assert submit(0, 2, 10, 20, "abort") == (10, 0, 10)
    # Discard drops silently: no exception, so the caller never knows.
    assert submit(5, 2, 10, 20, "discard") == (10, 5, 0)

    # CallerRuns: the submitting thread runs the overflow itself, which slows the producer down.
    pool = JavaLikePool(1, 1, 1, "caller_runs")
    hold = threading.Event()
    ran_on: set[str] = set()
    pool.execute(lambda: hold.wait())
    pool.execute(lambda: ran_on.add(threading.current_thread().name))            # queued
    pool.execute(lambda: ran_on.add("caller:" + threading.current_thread().name))  # queue full -> runs here
    assert "caller:" + threading.current_thread().name in ran_on, "overflow should run on the caller"
    hold.set()
    pool.shutdown()

    # The real concurrent.futures.ThreadPoolExecutor: threads first (up to max_workers), then an
    # unbounded queue, and no rejection at all.
    gate, started = threading.Event(), threading.Semaphore(0)

    def blocked() -> None:
        started.release()
        gate.wait()

    with ThreadPoolExecutor(max_workers=10, thread_name_prefix="py-pool") as ex:
        futures = [ex.submit(blocked) for _ in range(20)]          # no RejectedExecution, ever
        for _ in range(10):
            assert started.acquire(timeout=10), "a worker did not start"
        assert not started.acquire(timeout=0.05), "only 10 run; the other 10 wait in the queue"
        workers = sum(t.name.startswith("py-pool") for t in threading.enumerate())
        assert workers == 10, f"max_workers threads, started eagerly, got {workers}"
        assert sum(f.running() for f in futures) == 10 and sum(not f.done() for f in futures) == 20
        gate.set()
    assert all(f.done() for f in futures)

    # Little's law: threads needed = arrival rate x time per task. 400 req/s x 50 ms = 20 busy threads.
    assert round(400 * 0.050) == 20
    print("PoolBehaviour: OK (Java rules emulated: unbounded queue keeps 2 threads, bounded grows to max then "
          "rejects, CallerRuns runs on the caller; Python's executor starts 10 threads, then queues, never rejects)")
