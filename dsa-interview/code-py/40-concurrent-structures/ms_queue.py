"""The Michael-Scott lock-free queue (1996), the design behind ConcurrentLinkedQueue.

Mirrors code/40-concurrent-structures/MsQueue.java and page 40 #msqueue.
A dummy node sits at the front. Enqueue takes two CAS steps: link the new node after the
last one, then swing tail forward. Any thread that finds tail lagging swings it forward
itself ("helping"), so a thread paused between the two steps never blocks the others.

Python has no user-level compare-and-swap. AtomicRef below emulates one with a tiny lock so
that the retry and helping logic reads exactly like the Java; it is therefore NOT lock-free,
and under the GIL it is slower than the plain answer. In real Python code use queue.Queue
(blocking, bounded) or collections.deque (append/popleft are atomic in CPython); the test
also runs queue.Queue. Thread.onSpinWait becomes time.sleep(0), which hands the GIL to another thread.
"""
from __future__ import annotations

import queue
import threading
import time
from typing import Generic, TypeVar

T = TypeVar("T")


class AtomicRef(Generic[T]):
    """CAS emulation: compare by identity (`is`, like Java's ==) and swap, under a lock."""

    __slots__ = ("_value", "_lock")

    def __init__(self, value: T) -> None:
        self._value = value
        self._lock = threading.Lock()

    def get(self) -> T:
        return self._value

    def set(self, value: T) -> None:
        self._value = value

    def compare_and_set(self, expect: T, update: T) -> bool:
        with self._lock:
            if self._value is expect:
                self._value = update
                return True
            return False


class Node(Generic[T]):
    __slots__ = ("value", "next")

    def __init__(self, value: T | None) -> None:
        self.value = value
        self.next: AtomicRef[Node[T] | None] = AtomicRef(None)


class MsQueue(Generic[T]):
    def __init__(self) -> None:
        dummy: Node[T] = Node(None)
        self.head = AtomicRef(dummy)
        self.tail = AtomicRef(dummy)

    def enqueue(self, value: T) -> None:
        node = Node(value)
        while True:
            last = self.tail.get()
            nxt = last.next.get()
            if last is not self.tail.get():
                continue                                    # tail moved under us: re-read
            if nxt is None:
                if last.next.compare_and_set(None, node):   # step 1: link
                    self.tail.compare_and_set(last, node)   # step 2: swing tail (may fail: fine)
                    return
            else:
                self.tail.compare_and_set(last, nxt)        # tail lags: help, then retry

    def dequeue(self) -> T | None:
        while True:
            first, last = self.head.get(), self.tail.get()
            nxt = first.next.get()
            if first is not self.head.get():
                continue
            if nxt is None:
                return None                                 # only the dummy: empty
            if first is last:
                self.tail.compare_and_set(last, nxt)        # help a lagging tail
                continue
            if self.head.compare_and_set(first, nxt):
                return nxt.value                            # nxt becomes the dummy


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    q: MsQueue[str] = MsQueue()
    assert q.dequeue() is None
    for s in "abc":
        q.enqueue(s)
    assert q.dequeue() == "a" and q.dequeue() == "b"
    q.enqueue("d")
    assert q.dequeue() == "c" and q.dequeue() == "d" and q.dequeue() is None

    # A producer that paused after step 1: tail lags one node behind. Others still progress.
    lag: MsQueue[int] = MsQueue()
    lag.tail.get().next.set(Node(1))                        # step 1 done, step 2 not yet
    lag.enqueue(2)                                          # helps swing tail, then links 2
    assert lag.tail.get().value == 2
    assert lag.dequeue() == 1 and lag.dequeue() == 2 and lag.dequeue() is None

    # Threads: 3 producers, 3 consumers. Nothing lost, nothing doubled, and each consumer
    # sees every producer's values in increasing order (FIFO).
    producers, per = 3, 30_000
    shared: MsQueue[tuple[int, int]] = MsQueue()
    taken = [0]
    taken_lock = threading.Lock()
    seen = [bytearray(per) for _ in range(producers)]
    errors: list[str] = []                                  # list.append is atomic in CPython

    def produce(pid: int) -> None:
        for i in range(per):
            shared.enqueue((pid, i))

    def consume() -> None:
        last_seen = [-1] * producers
        while taken[0] < producers * per:
            v = shared.dequeue()
            if v is None:
                time.sleep(0)                               # Thread.onSpinWait: give up the GIL
                continue
            with taken_lock:
                taken[0] += 1
                if seen[v[0]][v[1]]:
                    errors.append("duplicate")
                seen[v[0]][v[1]] = 1
            if v[1] <= last_seen[v[0]]:
                errors.append(f"out of order {v[0]}:{v[1]}")
            last_seen[v[0]] = v[1]

    ts = [threading.Thread(target=produce, args=(p,)) for p in range(producers)]
    ts += [threading.Thread(target=consume) for _ in range(3)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    assert not errors, errors[0]
    assert taken[0] == producers * per and shared.dequeue() is None
    assert all(all(row) for row in seen), "a value was lost"

    # The everyday Python answer: queue.Queue, thread-safe and blocking, with a sentinel to stop.
    qq: queue.Queue[int | None] = queue.Queue(maxsize=100)
    got: list[int] = []
    consumer = threading.Thread(target=lambda: [got.append(x) for x in iter(qq.get, None)])
    consumer.start()
    for i in range(1000):
        qq.put(i)
    qq.put(None)
    consumer.join()
    assert got == list(range(1000))
    print(f"MsQueue: OK ({producers * per} values through 3 producers and 3 consumers, FIFO per producer)")
