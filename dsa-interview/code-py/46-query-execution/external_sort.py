"""External merge sort with M rows of memory and merge fan-in F, plus the top-N heap.

Mirrors code/46-query-execution/ExternalSort.java and page 46 #sort.
Pass 0 sorts M rows at a time into "runs"; then F runs at a time are merged with a min-heap of
their front rows until one run is left. ORDER BY ... LIMIT k keeps a bounded max-heap instead.
Python differences: heapq is a min-heap only, so the top-N max-heap stores negated values
(heapq.nsmallest is the library version and is used as a cross-check, as is heapq.merge for
the k-way merge). Stats are returned instead of kept in static fields.
"""
from __future__ import annotations

import heapq
import random
from typing import NamedTuple


class SortStats(NamedTuple):
    merge_passes: int
    rows_written: int          # rows written to temp files, all passes


def merge(runs: list[list[int]]) -> list[int]:
    """k-way merge: the heap holds one entry (value, run, position) per run."""
    heap = [(r[0], i, 0) for i, r in enumerate(runs) if r]
    heapq.heapify(heap)
    out = []
    while heap:
        v, i, pos = heap[0]
        out.append(v)
        run = runs[i]
        if pos + 1 < len(run):
            heapq.heapreplace(heap, (run[pos + 1], i, pos + 1))   # pop + push in one sift
        else:
            heapq.heappop(heap)
    return out


def external_sort(data: list[int], mem_rows: int, fan_in: int) -> tuple[list[int], SortStats]:
    runs = [sorted(data[i:i + mem_rows]) for i in range(0, len(data), mem_rows)]   # pass 0
    if len(runs) <= 1:
        return (runs[0] if runs else []), SortStats(0, 0)          # fits in memory
    passes, written = 0, len(data)
    while len(runs) > 1:                                           # merge passes
        runs = [merge(runs[g:g + fan_in]) for g in range(0, len(runs), fan_in)]
        passes += 1
        if len(runs) > 1:
            written += len(data)                                   # the last pass streams to the caller
    return runs[0], SortStats(passes, written)


def top_n(data: list[int], k: int) -> list[int]:
    """ORDER BY x LIMIT k: keep the k smallest in a max-heap; memory O(k), time O(n log k)."""
    heap: list[int] = []                                           # negated values: a max-heap
    for v in data:
        if len(heap) < k:
            heapq.heappush(heap, -v)
        elif k > 0 and v < -heap[0]:
            heapq.heapreplace(heap, -v)                            # evict the largest kept
    return sorted(-x for x in heap)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(5)
    for trial in range(300):
        a = [rnd.randrange(1000) - 500 for _ in range(rnd.randrange(500))]
        mem, fan = 2 + rnd.randrange(40), 2 + rnd.randrange(6)
        want = sorted(a)
        got, stats = external_sort(a, mem, fan)
        assert got == want, f"external sort wrong on trial {trial}"
        runs, passes = (len(a) + mem - 1) // mem, 0
        r = runs
        while r > 1:
            r = (r + fan - 1) // fan
            passes += 1
        assert stats.merge_passes == passes, "passes should be ceil(log_F(runs))"
        k = rnd.randrange(20)
        assert top_n(a, k) == want[:k] == heapq.nsmallest(k, a), "top-N wrong"
        chunks = [sorted(a[i:i + mem]) for i in range(0, len(a), mem)]
        assert merge(chunks) == list(heapq.merge(*chunks))

    # 1,000,000 rows, memory for 10,000, fan-in 10: 100 runs, 2 merge passes
    big = [rnd.getrandbits(32) - (1 << 31) for _ in range(1_000_000)]
    got, stats = external_sort(big, 10_000, 10)
    assert stats.merge_passes == 2 and got == sorted(big)
    print(f"ExternalSort: OK (1M rows, memory 10k rows, fan-in 10: {stats.merge_passes} merge passes, "
          f"{stats.rows_written:,} rows written to temp)")
