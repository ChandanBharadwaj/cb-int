"""A lock-free stack (R. Kent Treiber, 1986), and the ABA problem replayed step by step.

Mirrors code/40-concurrent-structures/TreiberStack.java and page 40 #treiber.
The whole stack is one reference to the top node; push and pop read the top, prepare the
change, and publish it with one compare-and-set, retrying if another thread got there first.
StampedStack pairs the top with a version number to rule out ABA.

Python has no user-level compare-and-swap. AtomicRef and AtomicStampedRef below emulate CAS
with a lock (comparing by identity, `is`, like Java's ==) so the retry loops read like the
Java; nothing here is lock-free. What carries over exactly is the ABA lesson: a CAS on a
reference succeeds when the same node object is back on top, even if the stack changed under
it, and a stamp catches that. Part 4 carries over too: while T1 holds a reference to the old
node, refcounting keeps it alive, so a fresh node is never `is` the old one. In everyday
Python a stack shared by threads is a list or deque with a Lock, or a queue.LifoQueue.
"""
from __future__ import annotations

import threading
from typing import Generic, TypeVar

T = TypeVar("T")


class AtomicRef(Generic[T]):
    """CAS emulation by identity, under a lock."""

    def __init__(self, value: T) -> None:
        self._value = value
        self._lock = threading.Lock()

    def get(self) -> T:
        return self._value

    def compare_and_set(self, expect: T, update: T) -> bool:
        with self._lock:
            if self._value is expect:
                self._value = update
                return True
            return False


class AtomicStampedRef(Generic[T]):
    """A (reference, stamp) pair swapped together, like AtomicStampedReference."""

    def __init__(self, value: T, stamp: int) -> None:
        self._pair = (value, stamp)               # one tuple: read both halves in one step
        self._lock = threading.Lock()

    def get(self) -> tuple[T, int]:
        return self._pair

    def compare_and_set(self, expect: T, update: T, expect_stamp: int, new_stamp: int) -> bool:
        with self._lock:
            value, stamp = self._pair
            if value is expect and stamp == expect_stamp:
                self._pair = (update, new_stamp)
                return True
            return False


class Node(Generic[T]):
    __slots__ = ("value", "next")

    def __init__(self, value: T) -> None:
        self.value = value
        self.next: Node[T] | None = None


class TreiberStack(Generic[T]):
    def __init__(self) -> None:
        self.top: AtomicRef[Node[T] | None] = AtomicRef(None)

    def push(self, value: T) -> None:
        self.push_node(Node(value))

    def push_node(self, node: Node[T]) -> None:   # public here: lets the test reuse a node
        while True:
            old = self.top.get()
            node.next = old
            if self.top.compare_and_set(old, node):
                return                            # nobody moved top: done
            # someone did: read again, retry

    def pop(self) -> T | None:
        n = self.pop_node()
        return None if n is None else n.value

    def pop_node(self) -> Node[T] | None:
        while True:
            old = self.top.get()
            if old is None:
                return None
            if self.top.compare_and_set(old, old.next):
                return old


class StampedStack(Generic[T]):
    """Same stack, but top carries a stamp that grows on every change."""

    def __init__(self) -> None:
        self.top: AtomicStampedRef[Node[T] | None] = AtomicStampedRef(None, 0)

    def push(self, value: T) -> None:
        self.push_node(Node(value))

    def push_node(self, node: Node[T]) -> None:
        while True:
            old, stamp = self.top.get()
            node.next = old
            if self.top.compare_and_set(old, node, stamp, stamp + 1):
                return

    def pop_node(self) -> Node[T] | None:
        while True:
            old, stamp = self.top.get()
            if old is None:
                return None
            if self.top.compare_and_set(old, old.next, stamp, stamp + 1):
                return old


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. Single thread: last in, first out.
    s: TreiberStack[int] = TreiberStack()
    for i in (1, 2, 3):
        s.push(i)
    assert (s.pop(), s.pop(), s.pop(), s.pop()) == (3, 2, 1, None)

    # 2. ABA, replayed step by step in one thread. Stack: A -> B -> C.
    st: TreiberStack[str] = TreiberStack()
    for v in "CBA":
        st.push(v)
    t1_old = st.top.get()
    t1_next = t1_old.next                         # T1 reads top = A, next = B, then pauses
    a, b = st.pop_node(), st.pop_node()           # T2 pops A and B ...
    st.push_node(a)                               # ... and pushes node A back (reused)
    assert st.top.compare_and_set(t1_old, t1_next), "T1's CAS succeeds: top is A again"
    assert st.top.get() is b, "top now points at B, a node T2 already popped"
    assert (st.pop(), st.pop(), st.pop()) == ("B", "C", None), "A is lost, B popped twice"

    # 3. Same interleaving with a stamp: T1's CAS fails, so T1 retries with fresh values.
    ss: StampedStack[str] = StampedStack()
    for v in "CBA":
        ss.push(v)
    o, seen = ss.top.get()
    n = o.next
    a2 = ss.pop_node()
    ss.pop_node()
    ss.push_node(a2)
    assert ss.top.get() == (o, seen + 3)
    assert not ss.top.compare_and_set(o, n, seen, seen + 1), "stamp changed, CAS refused"

    # 4. Fresh nodes (what normal code does): a new node is never `is` the old one.
    fs: TreiberStack[str] = TreiberStack()
    for v in "CBA":
        fs.push(v)
    fo = fs.top.get()
    fn = fo.next
    fs.pop(); fs.pop(); fs.push("A")              # same value, different object
    assert not fs.top.compare_and_set(fo, fn), "refcounting keeps old A alive while T1 holds it, so no ABA"

    # 5. Threads: every pushed value is popped exactly once.
    shared: TreiberStack[int] = TreiberStack()
    threads, per = 4, 20_000
    popped: list[list[int]] = [[] for _ in range(threads)]

    def work(tid: int) -> None:
        mine = popped[tid]
        for i in range(per):
            shared.push(tid * per + i)
            if i % 2 == 1:
                v = shared.pop()
                if v is not None:
                    mine.append(v)

    ts = [threading.Thread(target=work, args=(t,)) for t in range(threads)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    everything = [v for mine in popped for v in mine]
    while (v := shared.pop()) is not None:
        everything.append(v)
    everything.sort()
    assert everything == list(range(threads * per)), "a value was lost or duplicated"
    print(f"TreiberStack: OK (ABA replayed and caught by a stamp; {threads * per} values pushed and popped once)")
