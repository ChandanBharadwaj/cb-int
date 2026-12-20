"""A log-structured merge tree in miniature: memtable, immutable sorted runs, tombstones, compaction.

Mirrors code/30-storage-engines/MiniLsm.java and page 30 #lsm.
Python differences: there is no TreeMap, so the memtable is a dict sorted once at flush time
(real engines use a skip list); the tombstone is a unique object() compared with `is`;
compaction's k-way merge is heapq.merge over (key, run_index, value) tuples.
"""
from __future__ import annotations

import bisect
import heapq
import random
from collections.abc import Iterator
from dataclasses import dataclass

TOMBSTONE = object()   # a delete is a write of this marker; identity, so no real value collides


@dataclass(slots=True)
class Run:
    """An immutable sorted run (a stand-in for an SSTable file)."""
    keys: list[str]
    values: list[object]

    def __len__(self) -> int:
        return len(self.keys)

    def lookup(self, key: str) -> tuple[bool, object]:
        i = bisect.bisect_left(self.keys, key)
        if i < len(self.keys) and self.keys[i] == key:
            return True, self.values[i]
        return False, None


class MiniLsm:
    def __init__(self, memtable_limit: int) -> None:
        self.memtable: dict[str, object] = {}
        self.runs: list[Run] = []          # index 0 = newest
        self.memtable_limit = memtable_limit
        self.user_writes = self.entries_written_to_disk = self.runs_checked = 0

    def put(self, key: str, value: object) -> None:
        self.user_writes += 1
        self.memtable[key] = value         # a real engine appends to the write-ahead log first
        if len(self.memtable) >= self.memtable_limit:
            self.flush()

    def delete(self, key: str) -> None:
        self.put(key, TOMBSTONE)           # never touches the old files

    def get(self, key: str) -> str | None:
        """Newest first: the memtable, then each run from newest to oldest. The first hit wins."""
        if key in self.memtable:
            v = self.memtable[key]
            return None if v is TOMBSTONE else v
        for run in self.runs:
            self.runs_checked += 1
            found, v = run.lookup(key)
            if found:
                return None if v is TOMBSTONE else v
        return None

    def flush(self) -> None:
        """Freeze the memtable into a sorted run. One sequential write, no random I/O."""
        if not self.memtable:
            return
        items = sorted(self.memtable.items(), key=lambda kv: kv[0])
        self.runs.insert(0, Run([k for k, _ in items], [v for _, v in items]))
        self.entries_written_to_disk += len(items)
        self.memtable = {}

    def compact(self) -> None:
        """Full compaction: k-way merge of every run. For equal keys the newest run wins."""
        def entries(r: int) -> Iterator[tuple[str, int, object]]:
            run = self.runs[r]
            return ((k, r, v) for k, v in zip(run.keys, run.values))

        keys: list[str] = []
        values: list[object] = []
        last_key = None
        # Tuples compare by key, then run index (lower = newer = first); values are never compared.
        for key, _, value in heapq.merge(*(entries(r) for r in range(len(self.runs)))):
            if key == last_key:
                continue                   # an older version of a key already handled
            last_key = key
            if value is not TOMBSTONE:     # safe to drop: nothing older remains
                keys.append(key)
                values.append(value)
        self.runs = [Run(keys, values)] if keys else []
        self.entries_written_to_disk += len(keys)

    def run_count(self) -> int:
        return len(self.runs)

    def stored_entries(self) -> int:
        return sum(len(r) for r in self.runs)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. Newest version wins, and a tombstone hides older versions in older runs.
    db = MiniLsm(2)
    db.put("a", "1")
    db.put("b", "1")                       # flush -> run #1 {a=1, b=1}
    db.put("a", "2")
    db.put("c", "1")                       # flush -> run #2 {a=2, c=1}
    db.delete("b")                         # tombstone, still in the memtable
    assert db.run_count() == 2
    assert db.get("a") == "2", "newer run shadows the older one"
    assert db.get("b") is None, "tombstone in the memtable hides b=1 on disk"
    assert db.get("c") == "1" and db.get("zzz") is None
    db.flush()
    assert db.run_count() == 3 and db.stored_entries() == 5, "old versions and the tombstone take space"
    db.compact()
    assert db.run_count() == 1 and db.stored_entries() == 2, "compaction keeps only a=2 and c=1"
    assert db.get("a") == "2" and db.get("b") is None and db.get("c") == "1"

    # 2. Random workload against a dict, with flushes and compactions mixed in.
    lsm = MiniLsm(64)
    truth: dict[str, str] = {}
    rnd = random.Random(30)
    for i in range(50_000):
        k = f"k{rnd.randrange(2_000)}"
        if rnd.randrange(10) < 2:
            lsm.delete(k)
            truth.pop(k, None)
        else:
            lsm.put(k, f"v{i}")
            truth[k] = f"v{i}"
        if i % 9_973 == 0:
            lsm.compact()
    for i in range(2_000):
        assert lsm.get(f"k{i}") == truth.get(f"k{i}"), f"k{i}"

    # 3. Many runs make reads slow; compaction fixes reads and space, and costs extra writes.
    before = lsm.run_count()
    lsm.runs_checked = 0
    lsm.get("missing-key")
    assert lsm.runs_checked == before, "a missing key is searched for in every run"
    lsm.flush()
    lsm.compact()
    assert lsm.run_count() == 1 and lsm.stored_entries() == len(truth), "one run, live keys only"
    write_amp = lsm.entries_written_to_disk / lsm.user_writes
    assert write_amp > 1.0, "every entry was written once by a flush, then again by compaction"

    print(f"MiniLsm: OK ({before} runs before the last compaction, write amplification {write_amp:.2f})")
