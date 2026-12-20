"""Intersecting sorted postings lists three ways, counting comparisons: plain walk, skip pointers, galloping.

Mirrors code/33-search-engines/PostingsIntersect.java and page 33 #boolean.
Python difference: the comparison counter lives on an object instead of a static field, and
random.Random(33) replaces java.util.Random(33), so the exact counts differ from the Java run.
"""
from __future__ import annotations

import math
import random


class Intersector:
    def __init__(self) -> None:
        self.comparisons = 0

    def _less(self, a: int, b: int) -> bool:
        self.comparisons += 1
        return a < b

    def plain(self, a: list[int], b: list[int]) -> list[int]:
        """One comparison per step, at most |a| + |b| steps."""
        out: list[int] = []
        i = j = 0
        while i < len(a) and j < len(b):
            self.comparisons += 1
            if a[i] == b[j]:
                out.append(a[i])
                i += 1
                j += 1
            elif a[i] < b[j]:
                i += 1
            else:
                j += 1
        return out

    def with_skips(self, a: list[int], b: list[int]) -> list[int]:
        """Every s-th entry also knows the id s entries ahead (s = sqrt(length)); jump when safe."""
        sa, sb = max(2, math.isqrt(len(a))), max(2, math.isqrt(len(b)))
        out: list[int] = []
        i = j = 0
        while i < len(a) and j < len(b):
            self.comparisons += 1
            if a[i] == b[j]:
                out.append(a[i])
                i += 1
                j += 1
            elif a[i] < b[j]:
                i = self._advance(a, i, sa, b[j])
            else:
                j = self._advance(b, j, sb, a[i])
        return out

    def _advance(self, lst: list[int], i: int, skip: int, target: int) -> int:
        """lst[i] < target. Take skips while they do not overshoot, otherwise step by one."""
        jumped = False
        while i % skip == 0 and i + skip < len(lst):     # i carries a skip pointer
            self.comparisons += 1
            if lst[i + skip] > target:
                break                                    # the jump would pass the target
            i += skip
            jumped = True
        return i if jumped else i + 1

    def galloping(self, small: list[int], large: list[int]) -> list[int]:
        """Look ahead 1, 2, 4, 8... then binary-search the last stretch. O(|a| log(|b| / |a|))."""
        out: list[int] = []
        lo = 0
        for x in small:
            step, hi = 1, lo
            while hi < len(large) and self._less(large[hi], x):
                lo = hi + 1
                hi += step
                step *= 2
            hi = min(hi, len(large))
            while lo < hi:                               # first index in [lo, hi) with large[idx] >= x
                mid = (lo + hi) // 2
                if self._less(large[mid], x):
                    lo = mid + 1
                else:
                    hi = mid
            if lo == len(large):
                break
            self.comparisons += 1
            if large[lo] == x:
                out.append(x)
        return out


def sorted_ids(n: int, max_gap: int, rnd: random.Random) -> list[int]:
    """n distinct sorted ids with random gaps of 1..max_gap."""
    ids, cur = [], 0
    for _ in range(n):
        cur += 1 + rnd.randrange(max_gap)
        ids.append(cur)
    return ids


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    x, y = [2, 4, 8, 16, 19, 23, 28, 43], [1, 2, 3, 5, 8, 41, 43, 51, 60, 71]
    it = Intersector()
    assert it.plain(x, y) == [2, 8, 43]
    assert it.with_skips(x, y) == [2, 8, 43]
    assert it.galloping(x, y) == [2, 8, 43]
    assert it.plain([], y) == [] and it.with_skips(x, []) == [] and it.galloping([], y) == []

    # A rare term (100 documents) against a common one (100,000 documents).
    rnd = random.Random(33)
    common, rare = sorted_ids(100_000, 20, rnd), sorted_ids(100, 20_000, rnd)
    a, b, c = Intersector(), Intersector(), Intersector()
    p, s, g = a.plain(rare, common), b.with_skips(rare, common), c.galloping(rare, common)
    assert p == s == g, "all three must return the same documents"
    assert b.comparisons * 3 < a.comparisons, f"skips should save most of the work: {b.comparisons} vs {a.comparisons}"
    assert c.comparisons * 5 < a.comparisons, f"{c.comparisons} vs {a.comparisons}"

    # Two lists of similar length: nothing to jump over, so skips cannot help much.
    d1, d2 = sorted_ids(50_000, 3, rnd), sorted_ids(50_000, 3, rnd)
    a2, b2 = Intersector(), Intersector()
    p2, s2 = a2.plain(d1, d2), b2.with_skips(d1, d2)
    assert p2 == s2 == Intersector().galloping(d1, d2)
    assert p2 == sorted(set(d1) & set(d2)), "and all of them equal a brute-force set intersection"

    print(f"PostingsIntersect: OK (100 vs 100,000 ids: plain {a.comparisons:,}, skips {b.comparisons:,}, "
          f"galloping {c.comparisons:,} comparisons; 50,000 vs 50,000: plain {a2.comparisons:,}, skips {b2.comparisons:,})")
