"""PostgreSQL-style MVCC visibility, reduced to its core, with VACUUM.

Mirrors code/46-query-execution/MvccVisibility.java and page 46 #mvcc and #vacuum.
Each row version carries xmin (the transaction that created it) and xmax (the one that deleted
or replaced it, 0 if none). An UPDATE never overwrites: it sets xmax on the old version and
inserts a new one. A snapshot says which transactions count as finished for this reader: ids
below xmin are finished, ids at or above xmax had not started, ids in xip were running.
Python differences: frozen dataclasses replace records, and dataclasses.replace() builds the
old version with xmax set.
"""
from __future__ import annotations

from dataclasses import dataclass, replace
from enum import Enum


class Status(Enum):
    RUNNING = "running"
    COMMITTED = "committed"
    ABORTED = "aborted"


@dataclass(frozen=True)
class Tuple:
    value: str
    xmin: int
    xmax: int


@dataclass(frozen=True)
class Snapshot:
    xmin: int
    xmax: int
    xip: frozenset[int]


class MvccVisibility:
    def __init__(self) -> None:
        self.clog: dict[int, Status] = {}          # commit log: what happened to each xid
        self.next_xid = 100

    def begin(self) -> int:
        xid = self.next_xid
        self.clog[xid] = Status.RUNNING
        self.next_xid += 1
        return xid

    def snapshot(self) -> Snapshot:
        running = frozenset(x for x, st in self.clog.items() if st is Status.RUNNING)
        return Snapshot(min(running, default=self.next_xid), self.next_xid, running)

    def committed_for(self, xid: int, s: Snapshot) -> bool:
        """Did transaction xid commit, as far as this snapshot is concerned?"""
        if xid >= s.xmax or xid in s.xip:
            return False                           # not started, or still running when s was taken
        return self.clog.get(xid) is Status.COMMITTED

    def visible(self, t: Tuple, s: Snapshot, me: int) -> bool:
        born = t.xmin == me or self.committed_for(t.xmin, s)
        if not born:
            return False
        if t.xmax == 0:
            return True
        dead = t.xmax == me or self.committed_for(t.xmax, s)
        return not dead

    def vacuum(self, heap: list[Tuple], horizon: int) -> list[Tuple]:
        """A version is removable once no running snapshot can see it. horizon = oldest running xmin."""
        keep = []
        for t in heap:
            aborted_insert = self.clog.get(t.xmin) is Status.ABORTED
            dead_for_all = t.xmax != 0 and self.clog.get(t.xmax) is Status.COMMITTED and t.xmax < horizon
            if not aborted_insert and not dead_for_all:
                keep.append(t)
        return keep


def visible_values(db: MvccVisibility, heap: list[Tuple], s: Snapshot, me: int) -> list[str]:
    return [t.value for t in heap if db.visible(t, s, me)]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    db = MvccVisibility()
    heap: list[Tuple] = []
    t0 = db.begin()                                # INSERT balance = 100, commit
    heap.append(Tuple("100", t0, 0))
    db.clog[t0] = Status.COMMITTED

    reader = db.begin()                            # a long report starts here
    rs = db.snapshot()

    writer = db.begin()                            # UPDATE balance = 70
    heap[0] = replace(heap[0], xmax=writer)
    heap.append(Tuple("70", writer, 0))
    ws = db.snapshot()
    assert visible_values(db, heap, ws, writer) == ["70"], "a writer sees its own change"
    assert visible_values(db, heap, rs, reader) == ["100"], "others do not see uncommitted work"

    db.clog[writer] = Status.COMMITTED
    assert visible_values(db, heap, rs, reader) == ["100"], "old snapshot still sees the old version"
    late = db.begin()
    assert visible_values(db, heap, db.snapshot(), late) == ["70"], "a new snapshot sees the commit"

    # VACUUM while the reader runs: the old version must stay
    horizon = db.snapshot().xmin
    assert len(db.vacuum(heap, horizon)) == 2, "the reader can still see 100"
    db.clog[reader] = db.clog[late] = Status.COMMITTED
    heap = db.vacuum(heap, db.snapshot().xmin)
    assert len(heap) == 1 and heap[0].value == "70", "dead version removed"

    # an aborted update leaves a version nobody sees, and VACUUM removes it
    oops = db.begin()
    heap[0] = replace(heap[0], xmax=oops)
    heap.append(Tuple("0", oops, 0))
    db.clog[oops] = Status.ABORTED
    after = db.begin()
    assert visible_values(db, heap, db.snapshot(), after) == ["70"], "an aborted xmax is ignored"
    db.clog[after] = Status.COMMITTED
    heap = db.vacuum(heap, db.snapshot().xmin)
    assert len(heap) == 1, "the aborted version is removed"
    print("MvccVisibility: OK (snapshots, own writes, commits, aborts and VACUUM)")
