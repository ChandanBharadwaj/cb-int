"""Join order by dynamic programming over subsets (System R; PostgreSQL below geqo_threshold).

Mirrors code/46-query-execution/JoinOrderDP.java and page 46 #joinorder.
Tables are bits of a mask. For every subset, keep the cheapest plan that joins exactly those
tables, built from the best plans of two smaller subsets. Cost model (simple on purpose):
  rows(S) = product of table sizes in S * product of selectivities of predicates inside S
  cost(T) = rows(T) for a single table (the scan)
  cost(S) = min over splits S = A + B of cost(A) + cost(B) + rows(S)
Python differences: math.inf replaces Double.POSITIVE_INFINITY; the brute force is a
generator of tree costs instead of a list of one-element arrays.
"""
from __future__ import annotations

import math
import random
from collections.abc import Iterator


class JoinOrderDP:
    def __init__(self, card: list[float], sel: list[list[float]]) -> None:
        self.n, self.card, self.sel = len(card), card, sel
        self.best: list[float] = []
        self.plan: list[str] = []

    def rows(self, s: int) -> float:
        r = 1.0
        members = [i for i in range(self.n) if s >> i & 1]
        for x, i in enumerate(members):
            r *= self.card[i]
            for j in members[x + 1:]:
                r *= self.sel[i][j]
        return r

    def solve(self) -> float:
        full = (1 << self.n) - 1
        self.best = [math.inf] * (full + 1)
        self.plan = [""] * (full + 1)
        for i in range(self.n):
            self.best[1 << i] = self.card[i]
            self.plan[1 << i] = chr(ord("A") + i)
        for s in range(1, full + 1):
            if s.bit_count() < 2:
                continue
            out = self.rows(s)
            a = (s - 1) & s                     # every way to split s into two non-empty halves
            while a > 0:
                b = s ^ a
                if a >= b:                      # a < its complement is the mirror twin: skip it
                    c = self.best[a] + self.best[b] + out
                    if c < self.best[s]:
                        self.best[s] = c
                        self.plan[s] = f"({self.plan[a]} JOIN {self.plan[b]})"
                a = (a - 1) & s
        return self.best[full]

    def brute_force(self) -> float:
        """Build every bushy join tree explicitly and cost it. Exponential; n <= 6."""
        return min(self._all_trees(list(range(self.n))))

    def _all_trees(self, leaves: list[int]) -> Iterator[float]:
        if len(leaves) == 1:
            yield self.card[leaves[0]]
            return
        m = len(leaves)
        here = self.rows(sum(1 << x for x in leaves))
        for mask in range(1, (1 << m) - 1):     # ordered splits: left and right both tried
            left = [leaves[i] for i in range(m) if mask >> i & 1]
            right = [leaves[i] for i in range(m) if not mask >> i & 1]
            right_costs = list(self._all_trees(right))
            for lt in self._all_trees(left):
                for rt in right_costs:
                    yield lt + rt + here


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(20)
    for trial in range(60):
        n = 2 + rnd.randrange(4)
        card = [float(1 + rnd.randrange(10_000)) for _ in range(n)]
        sel = [[1.0] * n for _ in range(n)]
        for i in range(n):
            for j in range(i + 1, n):
                if rnd.randrange(3) > 0:
                    sel[i][j] = sel[j][i] = 1.0 / (1 + rnd.randrange(5_000))
        q = JoinOrderDP(card, sel)
        dp, bf = q.solve(), q.brute_force()
        assert abs(dp - bf) <= 1e-9 * bf, f"DP {dp} != brute force {bf}"

    # orders: 1M rows, customers: 10k, regions: 10; orders.customer = customers.id, customers.region = regions.id
    q = JoinOrderDP([1_000_000, 10_000, 10], [[1, 1e-4, 1], [1e-4, 1, 0.1], [1, 0.1, 1]])
    q.solve()
    assert "B JOIN C" in q.plan[7] or "C JOIN B" in q.plan[7], f"join the two small tables first: {q.plan[7]}"
    print(f"JoinOrderDP: OK (60 random queries match brute force; best plan {q.plan[7]})")
