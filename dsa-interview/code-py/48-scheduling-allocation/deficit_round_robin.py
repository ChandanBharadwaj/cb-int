"""Deficit round robin (Shreedhar and Varghese, 1995): fair bytes between queues of mixed item sizes.

Mirrors code/48-scheduling-allocation/DeficitRoundRobin.java and page 48 #fair.
Each round a queue earns `quantum` bytes of credit (its weight) and sends items from its head
while the credit covers them; leftover credit carries over, and an empty queue loses it.
O(1) work per item. Python differences: a dataclass with a deque per flow; dicts keep
insertion order like LinkedHashMap.
"""
from __future__ import annotations

import random
from collections import deque
from dataclasses import dataclass, field


@dataclass
class Flow:
    name: str
    quantum: int
    items: deque[int] = field(default_factory=deque)
    deficit: int = 0


def serve(flows: list[Flow], budget: int) -> dict[str, int]:
    """Serves until `budget` bytes are sent or all queues are empty; returns bytes sent per flow."""
    sent = {f.name: 0 for f in flows}
    total = 0
    anyone = True
    while anyone and total < budget:
        anyone = False
        for f in flows:
            if not f.items:
                f.deficit = 0                               # an idle flow does not bank credit
                continue
            anyone = True
            f.deficit += f.quantum
            while f.items and f.items[0] <= f.deficit:
                size = f.items.popleft()
                f.deficit -= size
                sent[f.name] += size
                total += size
    return sent


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Tenant "big" sends 1500-byte requests, tenant "small" 100-byte requests, both always backlogged.
    # Plain round robin (one item each per turn) would give "big" 15 times the bandwidth. DRR gives equal bytes.
    big, small = Flow("big", 1500, deque([1500] * 100_000)), Flow("small", 1500, deque([100] * 100_000))
    s = serve([big, small], 2_000_000)
    ratio = s["big"] / s["small"]
    assert abs(ratio - 1) < 0.01, f"equal quanta must give equal bytes, got {ratio}"

    # Weights: quantum 3000 vs 1000 gives 3:1, for any item sizes up to the quantum.
    rnd = random.Random(48)
    for trial in range(100):
        a = Flow("a", 3000, deque(1 + rnd.randrange(1000) for _ in range(20_000)))
        b = Flow("b", 1000, deque(1 + rnd.randrange(1000) for _ in range(20_000)))
        r = serve([a, b], 4_000_000)
        q = r["a"] / r["b"]
        assert abs(q - 3) < 0.05, f"weights 3:1 gave {q}"

    # A flow that empties loses its credit, so it cannot save up a burst.
    idle, busy = Flow("idle", 1000, deque([10])), Flow("busy", 1000, deque([500] * 100))
    serve([idle, busy], 50_000)
    assert idle.deficit == 0, "an empty flow must not keep a deficit"
    print("DeficitRoundRobin: OK (equal bytes for 1500 vs 100-byte items; 3:1 weights within 5%)")
