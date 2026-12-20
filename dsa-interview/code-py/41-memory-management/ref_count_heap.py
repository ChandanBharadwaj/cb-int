"""Reference counting over a flat int-array heap, with weak fields and the cycle leak.

Mirrors code/41-memory-management/RefCountHeap.java and page 41 #refcount.
Each object is [count, n_fields, field...]. A field holds the address of another object, or
NIL. Weak fields point without counting. When a count reaches zero the object is freed at once
and its own references are released, which can cascade. A cycle keeps its counts above zero
after the last outside reference is gone: a leak.

Python note: this is how CPython itself works. Every object carries a reference count
(sys.getrefcount shows it, plus one for the call's own argument), objects are freed the moment
it reaches zero, weakref.ref is the weak field, and because cycles leak under pure counting,
CPython adds the cyclic collector in the gc module. The end of the test shows all three on
real Python objects.
"""
from __future__ import annotations

import gc
import sys
import weakref
from array import array

NIL = -1


class RefCountHeap:
    def __init__(self, words: int) -> None:
        self.heap = array("i", [0]) * words
        self.top = 0
        self.weak = bytearray(words)                   # weak[address of a field slot]
        self.freed = bytearray(words)
        self.frees = 0

    def alloc(self, n_fields: int) -> int:
        a = self.top
        self.top += 2 + n_fields
        self.heap[a], self.heap[a + 1] = 0, n_fields
        self.heap[a + 2:a + 2 + n_fields] = array("i", [NIL]) * n_fields
        return a

    def count(self, a: int) -> int:
        return self.heap[a]

    def retain(self, a: int) -> None:
        """A root (a local variable or global) starts pointing at an object."""
        if a != NIL:
            self.heap[a] += 1

    def release(self, a: int) -> None:
        """A root stops pointing at an object. Explicit stack: long chains do not overflow."""
        heap = self.heap
        work = [a] if a != NIL else []
        while work:
            x = work.pop()
            heap[x] -= 1
            if heap[x] > 0:
                continue
            self.freed[x] = 1                          # count hit 0: free it now
            self.frees += 1
            for i in range(heap[x + 1]):
                slot = x + 2 + i
                y = heap[slot]
                if y != NIL and not self.weak[slot]:
                    work.append(y)                     # drop what it pointed at
                heap[slot] = NIL

    def set(self, obj: int, i: int, target: int, is_weak: bool = False) -> None:
        """obj.field[i] = target. Retain the new value before releasing the old one."""
        slot = obj + 2 + i
        old, was_weak = self.heap[slot], self.weak[slot]
        if not is_weak:
            self.retain(target)
        self.heap[slot], self.weak[slot] = target, is_weak
        if not was_weak:
            self.release(old)

    def deref(self, obj: int, i: int) -> int:
        """A weak reference reads as NIL once its target is gone."""
        y = self.heap[obj + 2 + i]
        return NIL if y != NIL and self.freed[y] else y


class Obj:
    """A plain Python object for the CPython demo at the end."""
    other: Obj | None = None


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. A chain root -> A -> B -> C is freed in one cascade when the root lets go.
    h = RefCountHeap(64)
    a, b, c = h.alloc(1), h.alloc(1), h.alloc(0)
    h.retain(a); h.set(a, 0, b); h.set(b, 0, c)
    assert h.count(a) == 1 and h.count(b) == 1 and h.count(c) == 1
    h.release(a)
    assert h.freed[a] and h.freed[b] and h.freed[c] and h.frees == 3

    # 2. Shared object: two parents, freed only after both let go.
    s = RefCountHeap(64)
    p, q, shared = s.alloc(1), s.alloc(1), s.alloc(0)
    s.retain(p); s.retain(q); s.set(p, 0, shared); s.set(q, 0, shared)
    assert s.count(shared) == 2
    s.release(p)
    assert not s.freed[shared] and s.count(shared) == 1
    s.release(q)
    assert s.freed[shared]

    # 3. A cycle: parent <-> child. Cut the root and both stay at count 1, forever.
    cy = RefCountHeap(64)
    parent, child = cy.alloc(1), cy.alloc(1)
    cy.retain(parent); cy.set(parent, 0, child); cy.set(child, 0, parent)
    cy.release(parent)
    assert not cy.freed[parent] and not cy.freed[child], "leaked"
    assert cy.count(parent) == 1 and cy.count(child) == 1

    # 4. Same shape, back pointer weak: the cycle no longer holds itself up.
    w = RefCountHeap(64)
    wp, wc = w.alloc(1), w.alloc(1)
    w.retain(wp); w.set(wp, 0, wc); w.set(wc, 0, wp, True)
    assert w.count(wp) == 1 and w.deref(wc, 0) == wp
    w.retain(wc)                                       # someone else still holds the child
    w.release(wp)
    assert w.freed[wp] and not w.freed[wc] and w.deref(wc, 0) == NIL, "weak ref sees the parent gone"
    w.release(wc)
    assert w.freed[wc]

    # 5. Overwriting a field releases the old target; self-assignment is safe.
    o = RefCountHeap(64)
    box, v1, v2 = o.alloc(1), o.alloc(0), o.alloc(0)
    o.retain(box); o.set(box, 0, v1); o.set(box, 0, v1)
    assert o.count(v1) == 1 and not o.freed[v1], "retain before release"
    o.set(box, 0, v2)
    assert o.freed[v1] and o.count(v2) == 1

    # 6. The same three lessons on real CPython objects.
    x = Obj()
    base = sys.getrefcount(x)
    y = x                                              # one more reference
    assert sys.getrefcount(x) == base + 1
    del y
    probe = weakref.ref(x)
    del x                                              # count hits zero: freed at once, no GC needed
    assert probe() is None
    gc.disable()                                       # show that refcounting alone leaks a cycle
    try:
        p1, p2 = Obj(), Obj()
        p1.other, p2.other = p2, p1
        probe = weakref.ref(p1)
        del p1, p2
        assert probe() is not None, "the cycle keeps itself alive"
        gc.collect()                                   # the cycle detector finds it
        assert probe() is None
    finally:
        gc.enable()
    print("RefCountHeap: OK (cascading frees, shared objects, the cycle leak, weak back pointers)")
