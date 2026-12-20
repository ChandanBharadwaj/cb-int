"""Hash join with batches, the way PostgreSQL's serial hash join works.

Mirrors code/46-query-execution/HashJoin.java and page 46 #joins.
Build a hash table on the inner (smaller) side, probe it with each outer row. If the inner side
does not fit in mem_rows, split both sides into nbatch batches by hash bits; batch 0 stays in
memory, the others go to "temp files" (lists here) and are joined one pair at a time. If a
loaded batch still does not fit, nbatch doubles and rows that now belong to a later batch move
out. Python differences: the 32-bit multiplicative hash is masked by hand so the batch numbers
match Java's int arithmetic; a dict of lists is the hash table; stats come back in a NamedTuple.
"""
from __future__ import annotations

import random
from typing import NamedTuple

Row = tuple[int, int]                  # (key, payload)
M32 = 0xFFFFFFFF


class JoinStats(NamedTuple):
    spilled_rows: int                  # rows written to temp files, inner and outer
    max_table_rows: int                # largest hash table held at once
    final_batches: int


def hash32(key: int) -> int:
    h = (key * 0x9E3779B1) & M32       # Java int multiply wraps; unsigned view
    return h ^ (h >> 16)


def batch_of(key: int, nbatch: int) -> int:
    return (hash32(key) >> 8) & (nbatch - 1)


def hash_join(outer: list[Row], inner: list[Row], mem_rows: int) -> tuple[list[tuple[int, int, int]], JoinStats]:
    spilled = max_table = 0
    nbatch = 1
    while len(inner) > mem_rows * nbatch:
        nbatch *= 2                    # the planner's estimate
    inner_files: list[list[Row]] = [[] for _ in range(1024)]
    outer_files: list[list[Row]] = [[] for _ in range(1024)]

    # partition the inner side: batch 0 goes to memory, the rest to files
    table: dict[int, list[Row]] = {}
    in_table = 0
    for s in inner:
        b = batch_of(s[0], nbatch)
        if b == 0:
            table.setdefault(s[0], []).append(s)
            in_table += 1
        else:
            inner_files[b].append(s)
            spilled += 1
    out = []
    cur = 0
    while cur < nbatch:
        if cur > 0:                    # load batch `cur` from its file
            table, in_table = {}, 0
            file, inner_files[cur] = inner_files[cur], []
            for s in file:
                b = batch_of(s[0], nbatch)
                if b != cur:
                    inner_files[b].append(s)
                    spilled += 1
                    continue
                table.setdefault(s[0], []).append(s)
                in_table += 1
        # too big? double nbatch and push out the rows that now belong to a later batch
        while in_table > mem_rows and nbatch < 1024:
            before = in_table
            nbatch *= 2
            for key in list(table):
                b = batch_of(key, nbatch)
                if b != cur:
                    rows = table.pop(key)
                    inner_files[b].extend(rows)
                    spilled += len(rows)
                    in_table -= len(rows)
            if in_table == before:
                break                  # one key fills the batch: splitting cannot help
        max_table = max(max_table, in_table)
        # probe with the outer rows of this batch (batch 0 reads the outer input itself)
        if cur == 0:
            probe = outer
        else:
            probe, outer_files[cur] = outer_files[cur], []
        for r in probe:
            b = batch_of(r[0], nbatch)
            if b != cur:
                outer_files[b].append(r)    # belongs to a later batch
                spilled += 1
                continue
            for s in table.get(r[0], ()):
                out.append((r[0], r[1], s[1]))
        cur += 1
    return out, JoinStats(spilled, max_table, nbatch)


def brute(r: list[Row], s: list[Row]) -> list[tuple[int, int, int]]:
    return sorted((a[0], a[1], b[1]) for a in r for b in s if a[0] == b[0])


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(3)
    for trial in range(300):
        keys, mem = 1 + rnd.randrange(400), 1 + rnd.randrange(60)
        r = [(rnd.randrange(keys), i) for i in range(rnd.randrange(300), 0, -1)]
        s = [(rnd.randrange(keys), 1000 + i) for i in range(rnd.randrange(300), 0, -1)]
        got, _ = hash_join(r, s, mem)
        assert sorted(got) == brute(r, s), f"hash join wrong on trial {trial}"

    # fits in memory: one batch, nothing spilled
    small = [(i, i) for i in range(100)]
    big = [(rnd.randrange(200), i) for i in range(10_000)]
    _, st = hash_join(big, small, 1000)
    assert st.final_batches == 1 and st.spilled_rows == 0
    # 10x too big: batches appear, rows spill, but no hash table ever exceeds memory (keys are spread)
    inner = [(i, i) for i in range(5_000)]
    _, st = hash_join(big, inner, 500)
    assert st.final_batches >= 16 and st.spilled_rows > 0 and st.max_table_rows <= 500, st
    print(f"HashJoin: OK (5,000-row inner with room for 500: {st.final_batches} batches, "
          f"{st.spilled_rows} rows spilled, largest table {st.max_table_rows})")
