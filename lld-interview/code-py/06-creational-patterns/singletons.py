"""Singletons in Python: the module, the race in a lazy one, the lock that fixes it, and injection.

Mirrors code/06-creational-patterns/Singletons.java and page 06 (Creational patterns).
What differs in Python:
- A module is imported once per interpreter and cached in sys.modules, so an object created at
  module level is the everyday Python singleton. No class tricks are needed.
- The GIL does not make "check, then create" atomic: a thread can be switched out between the two.
  NaiveIdGen shows two instances; a test hook (a barrier between the check and the create) makes
  the race happen on every run.
- There is no volatile: a threading.Lock gives both the mutual exclusion and the visibility.
- __new__-based singletons have a trap: __init__ runs again on every call and resets the state.
- functools.cache on a factory function is thread-safe for its own data, but its documentation
  says the function may run more than once if two threads call it before the first call finishes.
"""
from __future__ import annotations

import functools
import itertools
import logging
import sys
import threading
from collections.abc import Callable
from typing import Protocol


class IdSource(Protocol):
    def next_id(self) -> str: ...


# ---------------- naive lazy: broken ----------------
class NaiveIdGen:
    created = 0
    pause_after_check: threading.Barrier | None = None  # test hook only
    _instance: NaiveIdGen | None = None

    def __init__(self) -> None:
        type(self).created += 1
        self._next = itertools.count(1)

    @classmethod
    def get_instance(cls) -> NaiveIdGen:
        if cls._instance is None:  # two threads can both get here...
            if cls.pause_after_check is not None:
                cls.pause_after_check.wait()
            cls._instance = cls()  # ...and both create one
        return cls._instance

    def next_id(self) -> str:
        return f"O-{next(self._next)}"


# ---------------- locked lazy: correct ----------------
class LockedIdGen:
    created = 0
    _instance: LockedIdGen | None = None
    _lock = threading.Lock()

    def __init__(self) -> None:
        type(self).created += 1
        self._next = itertools.count(1)
        self._id_lock = threading.Lock()

    @classmethod
    def get_instance(cls) -> LockedIdGen:
        inst = cls._instance
        if inst is None:  # fast path skips the lock once it exists
            with cls._lock:
                inst = cls._instance
                if inst is None:
                    inst = cls._instance = cls()
        return inst

    def next_id(self) -> str:
        with self._id_lock:
            return f"O-{next(self._next)}"


# ---------------- the trap: a __new__ singleton re-runs __init__ ----------------
class NewSingleton:
    _instance: NewSingleton | None = None

    def __new__(cls) -> NewSingleton:
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self) -> None:
        self.next = 1  # runs on EVERY NewSingleton() call


# ---------------- the Python way: one object at module level ----------------
class AtomicIdGen:
    def __init__(self) -> None:
        self._next = itertools.count(1)
        self._lock = threading.Lock()

    def next_id(self) -> str:
        with self._lock:
            return f"O-{next(self._next)}"


ids = AtomicIdGen()  # created once, when this module is first imported


# ---------------- injection ----------------
class OrderService:
    def __init__(self, ids: IdSource) -> None:
        self._ids = ids

    def place(self) -> str:
        return self._ids.next_id()


def race(n: int, get: Callable[[], object], calls: int = 500) -> set[int]:
    seen: set[int] = set()
    lock = threading.Lock()
    go = threading.Event()

    def work() -> None:
        go.wait()
        for _ in range(calls):
            obj = get()
            with lock:
                seen.add(id(obj))

    ts = [threading.Thread(target=work) for _ in range(n)]
    for t in ts:
        t.start()
    go.set()
    for t in ts:
        t.join()
    return seen


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Naive lazy: two threads pass the None check before either creates.
    NaiveIdGen.pause_after_check = threading.Barrier(2, timeout=5)
    ts = [threading.Thread(target=NaiveIdGen.get_instance) for _ in range(2)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    NaiveIdGen.pause_after_check = None
    assert NaiveIdGen.created == 2, NaiveIdGen.created

    # Locked: 16 threads, one instance.
    assert len(race(16, LockedIdGen.get_instance)) == 1 and LockedIdGen.created == 1
    gen = LockedIdGen.get_instance()
    out: list[str] = []
    out_lock = threading.Lock()

    def take() -> None:
        for _ in range(500):
            v = gen.next_id()
            with out_lock:
                out.append(v)

    ws = [threading.Thread(target=take) for _ in range(8)]
    for t in ws:
        t.start()
    for t in ws:
        t.join()
    assert len(set(out)) == 8 * 500  # no duplicate order numbers

    # __new__ trap: same object, state reset.
    a = NewSingleton()
    a.next = 5
    b = NewSingleton()
    assert a is b and a.next == 1

    # functools.cache may run the factory twice under a race (both threads meet at the barrier).
    calls = 0
    meet = threading.Barrier(2, timeout=5)

    @functools.cache
    def make_gen() -> AtomicIdGen:
        nonlocal calls
        calls += 1
        meet.wait()
        return AtomicIdGen()

    cs = [threading.Thread(target=make_gen) for _ in range(2)]
    for t in cs:
        t.start()
    for t in cs:
        t.join()
    assert calls == 2

    # Module-level objects and the standard library's own "one per name".
    assert sys.modules[__name__].ids is ids
    assert logging.getLogger("shop.orders") is logging.getLogger("shop.orders")
    assert logging.getLogger() is logging.root  # no name: the one root logger

    # Injection: each test makes its own, or a fake; production shares one.
    assert OrderService(AtomicIdGen()).place() == "O-1"
    assert OrderService(AtomicIdGen()).place() == "O-1"

    class Fake:
        def next_id(self) -> str:
            return "T-1"

    assert OrderService(Fake()).place() == "T-1"
    web, batch = OrderService(ids), OrderService(ids)
    assert web.place() != batch.place()

    print("naive lazy: 2 instances created by 2 threads")
    print("locked lazy: 1 instance under 16 threads; 4000 ids, no duplicates")
    print("__new__ singleton: same object, but __init__ reset its state")
    print("functools.cache factory: ran twice under a race")
    print("singletons: OK")


if __name__ == "__main__":
    main()
