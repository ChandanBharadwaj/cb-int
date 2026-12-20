"""Myers diff (greedy form, 1986): the shortest delete/insert script turning a into b, O((n + m) d).

Mirrors code/35-text-algorithms-production/MyersDiff.java and page 35 #diff.
Python difference: works on any sequences of comparable items (lists of lines or a str of
characters). The stdlib's difflib uses a different algorithm (Ratcliff/Obershelp) whose
output is not always a shortest edit script.
"""
from __future__ import annotations

import random
from collections.abc import Sequence


def diff(a: Sequence[str], b: Sequence[str]) -> list[str]:
    """Script lines: "  x" keep, "- x" delete from a, "+ x" insert from b."""
    n, m = len(a), len(b)
    mx = n + m
    off = mx + 1
    v = [0] * (2 * mx + 3)                 # v[off + k] = furthest x reached on diagonal k
    trace: list[list[int]] = []            # a copy of v before each round, for walking back
    for d in range(mx + 1):
        trace.append(v.copy())
        for k in range(-d, d + 1, 2):
            if k == -d or (k != d and v[off + k - 1] < v[off + k + 1]):
                x = v[off + k + 1]         # step down from diagonal k + 1: insert b[y]
            else:
                x = v[off + k - 1] + 1     # step right from diagonal k - 1: delete a[x]
            y = x - k
            while x < n and y < m and a[x] == b[y]:   # free diagonal run
                x += 1
                y += 1
            v[off + k] = x
            if x >= n and y >= m:
                return _backtrack(a, b, trace, d, off)
    raise AssertionError("unreachable: d = n + m always succeeds")


def _backtrack(a: Sequence[str], b: Sequence[str], trace: list[list[int]], d_end: int, off: int) -> list[str]:
    """Walk from (n, m) back to (0, 0), one round at a time, and emit the script."""
    out: list[str] = []
    x, y = len(a), len(b)
    for d in range(d_end, 0, -1):
        v = trace[d]
        k = x - y
        down = k == -d or (k != d and v[off + k - 1] < v[off + k + 1])
        prev_k = k + 1 if down else k - 1
        prev_x = v[off + prev_k]
        prev_y = prev_x - prev_k
        while x > prev_x and y > prev_y:   # undo the diagonal run
            x -= 1
            y -= 1
            out.append("  " + a[x])
        if down:
            y -= 1
            out.append("+ " + b[y])
        else:
            x -= 1
            out.append("- " + a[x])
    while x > 0 and y > 0:                 # round 0 is all diagonal
        x -= 1
        y -= 1
        out.append("  " + a[x])
    out.reverse()
    return out


def edits(script: list[str]) -> int:
    return sum(1 for s in script if s[0] != " ")


def lcs(a: Sequence[str], b: Sequence[str]) -> int:
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            dp[i][j] = dp[i - 1][j - 1] + 1 if a[i - 1] == b[j - 1] else max(dp[i - 1][j], dp[i][j - 1])
    return dp[len(a)][len(b)]


def check(sa: str, sb: str) -> None:
    script = diff(sa, sb)
    old_side = "".join(s[2:] for s in script if s[0] != "+")
    new_side = "".join(s[2:] for s in script if s[0] != "-")
    assert old_side == sa, "script must contain all of a, in order"
    assert new_side == sb, "script must produce b"
    shortest = len(sa) + len(sb) - 2 * lcs(sa, sb)   # every item outside the LCS is one edit
    assert edits(script) == shortest, f"{sa} -> {sb}: {edits(script)} edits, shortest is {shortest}"


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    s = diff("ABCABBA", "CBABAC")          # the example from Myers' paper
    assert edits(s) == 5, s
    for x, y in (("", ""), ("", "abc"), ("abc", ""), ("abc", "abc"),
                 ("ABCABBA", "CBABAC"), ("kitten", "sitting"), ("xaxbxc", "abc")):
        check(x, y)
    rnd = random.Random(35)
    for _ in range(2000):
        x = "".join(rnd.choice("abc") for _ in range(rnd.randrange(12)))
        y = "".join(rnd.choice("abc") for _ in range(rnd.randrange(12)))
        check(x, y)
    lines = diff(["int a = 1;", "int b = 2;", "return a;"], ["int a = 1;", "int c = 3;", "return a;"])
    assert lines == ["  int a = 1;", "- int b = 2;", "+ int c = 3;", "  return a;"], lines
    print(f"MyersDiff: OK (ABCABBA -> CBABAC in {edits(s)} edits: {s})")
