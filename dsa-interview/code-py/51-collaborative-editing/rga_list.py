"""RGA list CRDT: every character has an id (counter, site); any delivery order converges.

Mirrors code/51-collaborative-editing/RgaList.java and page 51 #crdt.
An insert names the character it goes after; concurrent inserts at the same spot are ordered
by id (bigger first), so typed words do not interleave. Deletes leave tombstones. The test
runs 3 replicas through 3,000 seeded random rounds, delivering every op to every replica in a
random order behind a causal buffer, and checks that all replicas read the same. Python
differences: Id is a NamedTuple, so tuple comparison is the Java compareTo; random.shuffle
with a seeded Random plays Collections.shuffle.
"""
from __future__ import annotations

import random
from collections import deque
from typing import NamedTuple


class Id(NamedTuple):
    counter: int
    site: int


class Op(NamedTuple):
    insert: bool
    id: Id | None
    ref: Id | None       # insert: the character it goes after (None = at the start)
    ch: str
    target: Id | None    # delete: the character it removes


class Node:
    __slots__ = ("id", "ch", "deleted")

    def __init__(self, id: Id, ch: str) -> None:
        self.id, self.ch, self.deleted = id, ch, False


class RgaList:
    def __init__(self, site: int) -> None:
        self.site = site
        self.clock = 0
        self.nodes: list[Node] = []              # list order, tombstones included
        self.by_id: dict[Id, Node] = {}

    def index_of(self, id: Id) -> int:
        return next((i for i, n in enumerate(self.nodes) if n.id == id), -1)

    def ready(self, op: Op) -> bool:
        need = op.ref if op.insert else op.target
        return need is None or need in self.by_id

    def integrate(self, op: Op) -> None:
        if not op.insert:
            self.by_id[op.target].deleted = True
            return
        if op.id in self.by_id:
            return                               # duplicate delivery: ignore
        i = 0 if op.ref is None else self.index_of(op.ref) + 1
        while i < len(self.nodes) and self.nodes[i].id > op.id:
            i += 1                               # skip bigger ids
        n = Node(op.id, op.ch)
        self.nodes.insert(i, n)
        self.by_id[n.id] = n
        self.clock = max(self.clock, op.id.counter)

    def visible(self) -> list[Node]:
        return [n for n in self.nodes if not n.deleted]

    def insert_at(self, pos: int, ch: str) -> Op:
        v = self.visible()
        op = Op(True, Id(self.clock + 1, self.site), None if pos == 0 else v[pos - 1].id, ch, None)
        self.integrate(op)
        return op

    def delete_at(self, pos: int) -> Op:
        op = Op(False, None, None, " ", self.visible()[pos].id)
        self.integrate(op)
        return op

    def text(self) -> str:
        return "".join(n.ch for n in self.visible())


def deliver(x: RgaList, ops: list[Op], r: random.Random) -> None:
    """Deliver ops in a random order; an op whose reference has not arrived yet waits in a buffer."""
    r.shuffle(ops)
    waiting = deque(ops)
    stuck = 0
    while waiting:
        o = waiting.popleft()
        if x.ready(o):
            x.integrate(o)
            stuck = 0
        else:
            waiting.append(o)
            stuck += 1
            if stuck > len(waiting):
                raise RuntimeError("missing dependency")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # two people type at the same spot: words do not interleave, and both replicas agree
    a, b = RgaList(1), RgaList(2)
    for ch in "cat":
        b.integrate(a.insert_at(len(a.visible()), ch))
    from_a = [a.insert_at(1, "r")]                      # c r a t
    from_b = [b.insert_at(1, "o"), b.insert_at(2, "o")]  # c o o a t
    for o in from_b:
        a.integrate(o)
    for o in from_a:
        b.integrate(o)
    assert a.text() == b.text() == "coorat", a.text()

    # random: 3 replicas, random inserts and deletes, random delivery order with a causal buffer
    r = random.Random(51)
    for _ in range(3_000):
        reps = [RgaList(1), RgaList(2), RgaList(3)]
        everything: list[Op] = []
        for _ in range(12):
            x = reps[r.randrange(3)]
            n = len(x.visible())
            if n == 0 or r.randrange(3) > 0:
                o = x.insert_at(r.randrange(n + 1), chr(ord("a") + r.randrange(26)))
            else:
                o = x.delete_at(r.randrange(n))
            everything.append(o)
            if r.randrange(4) == 0:                     # sometimes one replica catches up mid-way
                deliver(reps[r.randrange(3)], list(everything), r)
        for x in reps:
            deliver(x, list(everything), r)
        assert reps[0].text() == reps[1].text() == reps[2].text(), "diverged"
        assert len(reps[0].nodes) == len(reps[2].nodes)
    print(f"RgaList: OK (3,000 random rounds converged; same-spot example reads {a.text()})")
