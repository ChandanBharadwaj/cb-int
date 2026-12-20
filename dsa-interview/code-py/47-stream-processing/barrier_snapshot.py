"""Flink-style aligned checkpoints, in miniature: barriers, alignment, restore, replay.

Mirrors code/47-stream-processing/BarrierSnapshot.java and page 47 #checkpoints.
Two source partitions feed one counting operator through two FIFO channels. Each source puts a
barrier into its channel after `cut` records. On a barrier from channel c the operator stops
reading c (alignment) until the barrier arrives on the other channel too, then snapshots its
counts. After a crash, restoring the counts and rewinding the sources to the cut gives the same
final counts as a run without a crash. Without alignment, records that overtake the barrier on
one channel are in the snapshot AND get replayed, so they are counted twice.
Python differences: collections.Counter is the count map, deque the channel. random.Random
draws different interleavings than java.util.Random for the same seed, so the number of
double-counting unaligned runs differs from the Java output; the checks are the same.
"""
from __future__ import annotations

import random
from collections import Counter, deque

BARRIER = -1


def run(parts: list[list[int]], cut: int, align: bool, seed: int, crash_after: int) -> Counter[int]:
    """Runs to the end, crashing once after `crash_after` deliveries if crash_after >= 0."""
    counts: Counter[int] = Counter()
    snapshot: Counter[int] | None = None
    rnd = random.Random(seed)
    nxt = [0, 0]                                   # read position in each source
    barrier_sent, blocked = [False, False], [False, False]
    ch: list[deque[int]] = [deque(), deque()]
    delivered = 0
    crashed = False
    while True:
        for p in range(2):                         # sources emit into their channel
            if not barrier_sent[p] and nxt[p] == cut:
                ch[p].append(BARRIER)
                barrier_sent[p] = True
            elif nxt[p] < len(parts[p]) and rnd.randrange(3) == 0:
                ch[p].append(parts[p][nxt[p]])
                nxt[p] += 1
        ready = [c for c in range(2) if ch[c] and not (align and blocked[c])]
        if not ready:
            if nxt[0] >= len(parts[0]) and nxt[1] >= len(parts[1]) and not ch[0] and not ch[1]:
                break
            continue
        c = ready[rnd.randrange(len(ready))]
        v = ch[c].popleft()
        if v == BARRIER:
            blocked[c] = True
            if blocked[0] and blocked[1]:          # barrier seen on every input: snapshot now
                snapshot = Counter(counts)
                blocked[0] = blocked[1] = False
        else:
            counts[v] += 1
        delivered += 1
        if delivered == crash_after and snapshot is not None and not crashed:
            crashed = True                         # lose everything in memory and in flight
            counts = Counter(snapshot)
            nxt[0] = nxt[1] = cut                  # rewind the sources to the checkpoint's offsets
            ch[0].clear()
            ch[1].clear()
            barrier_sent[0] = barrier_sent[1] = True   # this checkpoint is done
            blocked[0] = blocked[1] = False
    return counts


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    rnd = random.Random(3)
    unaligned_wrong = 0
    for trial in range(1000):
        parts = [[rnd.randrange(4) for _ in range(2 + rnd.randrange(12))] for _ in range(2)]
        cut = 1 + rnd.randrange(min(len(parts[0]), len(parts[1])))
        expected = Counter(parts[0] + parts[1])
        seed = rnd.getrandbits(64)
        crash_after = 1 + rnd.randrange(len(parts[0]) + len(parts[1]) + 2)
        assert run(parts, cut, True, seed, -1) == expected, "no crash: plain count"
        assert run(parts, cut, True, seed, crash_after) == expected, "aligned checkpoint must restore exactly"
        if run(parts, cut, False, seed, crash_after) != expected:
            unaligned_wrong += 1
    assert unaligned_wrong > 0, "skipping alignment should double-count in some runs"
    print(f"BarrierSnapshot: OK (aligned restore exact in 1000 runs; without alignment {unaligned_wrong} runs double-counted)")
