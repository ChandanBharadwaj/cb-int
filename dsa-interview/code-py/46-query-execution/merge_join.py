"""Merge join: both inputs sorted on the key, two cursors walk forward together.

Mirrors code/46-query-execution/MergeJoin.java and page 46 #joins.
Equal keys on both sides form groups; every pair inside a group is a result row. PostgreSQL
re-reads the inner group with mark/restore; here we remember its start index. Python
difference: rows are (key, payload) tuples, so sorted() orders by key then payload with no
comparator, and the brute-force reference is one comprehension.
"""
from __future__ import annotations

import random

Row = tuple[int, int]


def merge_join(r: list[Row], s: list[Row]) -> list[tuple[int, int, int]]:
    """Both inputs sorted by row[0]."""
    out = []
    i = j = 0
    while i < len(r) and j < len(s):
        a, b = r[i][0], s[j][0]
        if a < b:
            i += 1                                  # r is behind: advance it
        elif a > b:
            j += 1                                  # s is behind: advance it
        else:
            mark = j                                # start of the inner group with key a
            while i < len(r) and r[i][0] == a:
                j = mark
                while j < len(s) and s[j][0] == a:
                    out.append((a, r[i][1], s[j][1]))
                    j += 1
                i += 1
            # j now points just past the inner group
    return out


def brute(r: list[Row], s: list[Row]) -> list[tuple[int, int, int]]:
    return sorted((a[0], a[1], b[1]) for a in r for b in s if a[0] == b[0])


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(11)
    for trial in range(300):
        keys = 1 + rnd.randrange(12)
        r: list[Row] = []
        s: list[Row] = []
        for _ in range(rnd.randrange(30)):
            r.append((rnd.randrange(keys), len(r)))
        for _ in range(rnd.randrange(30)):
            s.append((rnd.randrange(keys), 100 + len(s)))
        got = merge_join(sorted(r), sorted(s))
        assert sorted(got) == brute(r, s), f"merge join wrong on trial {trial}"
    print("MergeJoin: OK (300 random inputs with duplicate keys match the brute force)")
