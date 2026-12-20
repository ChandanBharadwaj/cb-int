"""Smooth weighted round robin (Nginx's weighted upstream picker): weight 5 of 7 gets 5 picks, spread out.

Mirrors code/32-rate-limiting-scheduling/SmoothWeightedRoundRobin.java and page 32 #balancing.
Python difference: a threading.Lock replaces `synchronized`; ties go to the earliest server,
exactly as in Java (strict > while scanning left to right).
"""
from __future__ import annotations

import threading
from collections import Counter
from collections.abc import Sequence


class SmoothWeightedRoundRobin:
    def __init__(self, names: Sequence[str], weights: Sequence[int]) -> None:
        self.names = list(names)
        self.weight = list(weights)
        self.current = [0] * len(weights)   # each server's running score
        self.total = sum(weights)
        self._lock = threading.Lock()

    def next(self) -> str:
        with self._lock:
            best = 0
            for i, w in enumerate(self.weight):
                self.current[i] += w        # everyone earns its weight
                if self.current[i] > self.current[best]:
                    best = i
            self.current[best] -= self.total   # the winner pays the sum of all weights
            return self.names[best]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    lb = SmoothWeightedRoundRobin(["A", "B", "C"], [5, 1, 1])

    # One full cycle of 7 picks: A five times, never more than twice in a row.
    cycle = "".join(lb.next() for _ in range(7))
    assert cycle == "AABACAA", cycle

    # The scores return to zero after a cycle, so the pattern repeats exactly.
    assert "".join(lb.next() for _ in range(7)) == cycle

    # Long run: shares match the weights exactly.
    count = Counter(lb.next() for _ in range(7000))
    assert count == {"A": 5000, "B": 1000, "C": 1000}, count

    # Equal weights fall back to plain round robin.
    plain = SmoothWeightedRoundRobin(["x", "y", "z"], [1, 1, 1])
    p = "".join(plain.next() for _ in range(6))
    assert p == "xyzxyz", p

    print(f"SmoothWeightedRoundRobin: OK (weights 5,1,1 give {cycle})")
