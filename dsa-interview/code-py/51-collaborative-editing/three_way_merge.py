"""Line-based three-way merge (diff3): take each side's change, conflict when both changed the same lines.

Mirrors code/51-collaborative-editing/ThreeWayMerge.java and page 51 #merge3.
Each side is matched to the base with a longest common subsequence; regions between lines
kept by both sides are merged: if only one side changed a region, take it; if both changed it
the same way, take it once; otherwise emit a conflict hunk with the base shown (diff3 style).
Python differences: list slices replace subList; difflib.SequenceMatcher exists in the
standard library but does not promise a longest common subsequence, so the LCS table is
written out to keep the Java's exact behaviour.
"""
from __future__ import annotations

from typing import NamedTuple


def lcs_map(a: list[str], b: list[str]) -> list[int]:
    """map[i] = index in b of base line i in one longest common subsequence, or -1."""
    n, m = len(a), len(b)
    L = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            L[i][j] = L[i + 1][j + 1] + 1 if a[i] == b[j] else max(L[i + 1][j], L[i][j + 1])
    mapping = [-1] * n
    i = j = 0
    while i < n and j < m:
        if a[i] == b[j]:
            mapping[i] = j
            i += 1
            j += 1
        elif L[i + 1][j] >= L[i][j + 1]:
            i += 1
        else:
            j += 1
    return mapping


class Result(NamedTuple):
    lines: list[str]
    conflicts: int


def merge(base: list[str], ours: list[str], theirs: list[str]) -> Result:
    mo, mt = lcs_map(base, ours), lcs_map(base, theirs)
    out: list[str] = []
    conflicts = i = j = k = 0
    while True:
        if i < len(base) and mo[i] == j and mt[i] == k:
            out.append(base[i])
            i, j, k = i + 1, j + 1, k + 1
            continue
        n = i                                        # next base line kept by both sides
        while n < len(base) and (mo[n] < 0 or mt[n] < 0):
            n += 1
        j2 = mo[n] if n < len(base) else len(ours)
        k2 = mt[n] if n < len(base) else len(theirs)
        o, a, b = base[i:n], ours[j:j2], theirs[k:k2]
        if a == o:
            out += b                                 # only theirs changed this region
        elif b == o or a == b:
            out += a                                 # only ours, or both the same way
        else:
            conflicts += 1
            out += ["<<<<<<< ours", *a, "||||||| base", *o, "=======", *b, ">>>>>>> theirs"]
        if n >= len(base):
            break
        i, j, k = n, j2, k2
    return Result(out, conflicts)


def lines(s: str) -> list[str]:
    return s.split("\n") if s else []


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    base = lines("port=8080\npool=10\nttl=60\nlog=INFO")
    # changes in different lines merge cleanly
    r1 = merge(base, lines("port=8081\npool=10\nttl=60\nlog=INFO"), lines("port=8080\npool=10\nttl=60\nlog=DEBUG\nx=1"))
    assert r1.conflicts == 0 and r1.lines == lines("port=8081\npool=10\nttl=60\nlog=DEBUG\nx=1"), r1
    # both change the same line differently: one conflict hunk, with the base shown
    r2 = merge(base, lines("port=8080\npool=20\nttl=60\nlog=INFO"), lines("port=8080\npool=15\nttl=60\nlog=INFO"))
    assert r2.conflicts == 1
    assert r2.lines == lines("port=8080\n<<<<<<< ours\npool=20\n||||||| base\npool=10\n=======\npool=15\n"
                             ">>>>>>> theirs\nttl=60\nlog=INFO"), r2
    # both make the same change: no conflict
    r3 = merge(base, lines("port=9000\npool=10\nttl=60\nlog=INFO"), lines("port=9000\npool=10\nttl=60\nlog=INFO"))
    assert r3.conflicts == 0 and r3.lines[0] == "port=9000"
    # one side deletes a line, the other leaves it: the delete wins
    r4 = merge(base, lines("port=8080\npool=10\nlog=INFO"), base)
    assert r4.conflicts == 0 and r4.lines == lines("port=8080\npool=10\nlog=INFO")
    # one side deletes a line the other edits: conflict
    r5 = merge(base, lines("port=8080\npool=10\nlog=INFO"), lines("port=8080\npool=10\nttl=30\nlog=INFO"))
    assert r5.conflicts == 1
    # without a base, "one side added a line" and "the other deleted it" look the same: why diff3 needs one
    assert merge(lines(""), lines("a"), lines("")).lines == ["a"]
    print("ThreeWayMerge: OK (6 cases: clean merge, conflict with base, same change, delete, delete vs edit, no base)")
