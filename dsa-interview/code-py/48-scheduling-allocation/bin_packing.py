"""Placing pods (CPU, memory) on identical nodes: first fit, FFD, best fit, worst fit, and exact answers.

Mirrors code/48-scheduling-allocation/BinPacking.java and page 48 #packing.
first_fit / first_fit_decreasing / best_fit (MostAllocated) / worst_fit (LeastAllocated) on a
fixed set of nodes, plus nodes_needed (open a new node when nothing fits) and brute-force
optima for small inputs. Python differences: sorted() is stable like Java's object sort, so
FFD breaks ties the same way; the search keeps its best in a nonlocal instead of an int[1].
"""
from __future__ import annotations

import math
import random
from enum import Enum
from typing import NamedTuple


class Pod(NamedTuple):
    cpu: int
    mem: int


class Rule(Enum):
    FIRST_FIT = "first fit"
    FIRST_FIT_DECREASING = "first fit decreasing"
    BEST_FIT = "best fit"
    WORST_FIT = "worst fit"


def size(p: Pod, cap_cpu: int, cap_mem: int) -> float:
    return max(p.cpu / cap_cpu, p.mem / cap_mem)


def place(pods: list[Pod], nodes: int, cap_cpu: int, cap_mem: int, rule: Rule) -> list[int]:
    """Node index per pod, -1 = Pending."""
    used_cpu, used_mem, where = [0] * nodes, [0] * nodes, [-1] * len(pods)
    order = list(range(len(pods)))
    if rule is Rule.FIRST_FIT_DECREASING:                       # biggest dominant share first
        order.sort(key=lambda i: -size(pods[i], cap_cpu, cap_mem))
    for i in order:
        p = pods[i]
        chosen, best_score = -1, -math.inf
        for n in range(nodes):
            if used_cpu[n] + p.cpu > cap_cpu or used_mem[n] + p.mem > cap_mem:
                continue                                        # filter
            if rule in (Rule.FIRST_FIT, Rule.FIRST_FIT_DECREASING):
                chosen = n
                break
            # score after placing, 0..100 per resource, averaged (as NodeResourcesFit does)
            cpu_used = 100.0 * (used_cpu[n] + p.cpu) / cap_cpu
            mem_used = 100.0 * (used_mem[n] + p.mem) / cap_mem
            score = (cpu_used + mem_used) / 2 if rule is Rule.BEST_FIT else ((100 - cpu_used) + (100 - mem_used)) / 2
            if score > best_score:                              # ties: lowest index
                best_score, chosen = score, n
        where[i] = chosen
        if chosen >= 0:
            used_cpu[chosen] += p.cpu
            used_mem[chosen] += p.mem
    return where


def max_placeable(pods: list[Pod], nodes: int, cap_cpu: int, cap_mem: int) -> int:
    """The most pods that fit on `nodes` nodes, by trying every assignment (with pruning)."""
    ps = sorted(pods, key=lambda p: -size(p, cap_cpu, cap_mem))
    uc, um = [0] * nodes, [0] * nodes
    best = 0

    def search(i: int, placed: int) -> None:
        nonlocal best
        if placed + (len(ps) - i) <= best:
            return                                              # cannot beat the best: prune
        if i == len(ps):
            best = placed
            return
        p = ps[i]
        tried_empty = False
        for n in range(nodes):
            empty = uc[n] == 0 and um[n] == 0
            if empty and tried_empty:
                continue                                        # empty nodes are interchangeable
            if uc[n] + p.cpu > cap_cpu or um[n] + p.mem > cap_mem:
                continue
            if empty:
                tried_empty = True
            uc[n] += p.cpu
            um[n] += p.mem
            search(i + 1, placed + 1)
            uc[n] -= p.cpu
            um[n] -= p.mem
        search(i + 1, placed)                                   # leave this pod Pending

    search(0, 0)
    return best


def nodes_needed(pods: list[Pod], cap_cpu: int, cap_mem: int, rule: Rule) -> int:
    """Classic bin packing: open a new node whenever nothing fits."""
    n = 1
    while not all(w >= 0 for w in place(pods, n, cap_cpu, cap_mem, rule)):
        n += 1
    return n


def first_fit_1d(items: list[int], cap: int, decreasing: bool) -> int:
    """One-dimensional first fit that opens bins on demand (used for the 11/9 check)."""
    free: list[int] = []
    for x in sorted(items, reverse=True) if decreasing else items:
        for b, room in enumerate(free):
            if room >= x:
                free[b] -= x
                break
        else:
            free.append(cap - x)
    return len(free)


def optimal_1d(items: list[int], cap: int) -> int:
    def fits(i: int, load: list[int]) -> bool:
        if i == len(items):
            return True
        seen = set()
        for b in range(len(load)):
            if load[b] + items[i] > cap or load[b] in seen:
                continue                                        # same load = same situation
            seen.add(load[b])
            load[b] += items[i]
            ok = fits(i + 1, load)
            load[b] -= items[i]
            if ok:
                return True
        return False

    bins = 1
    while not fits(0, [0] * bins):
        bins += 1
    return bins


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's example: 3 nodes of 8 CPU / 16 GB; small pods first, then one big pod.
    demo = [Pod(2, 4)] * 3 + [Pod(1, 2)] * 3 + [Pod(6, 12)]
    assert place(demo, 3, 8, 16, Rule.WORST_FIT)[6] == -1, "spreading should strand the big pod"
    assert place(demo, 3, 8, 16, Rule.BEST_FIT)[6] >= 0, "packing should leave room for the big pod"
    assert max_placeable(demo, 3, 8, 16) == 7

    rnd = random.Random(48)
    for trial in range(300):
        nodes, n = 1 + rnd.randrange(4), 1 + rnd.randrange(8)
        pods = [Pod(1 + rnd.randrange(6), 1 + rnd.randrange(12)) for _ in range(n)]
        best = max_placeable(pods, nodes, 8, 16)
        for r in Rule:
            w = place(pods, nodes, 8, 16, r)
            uc, um = [0] * nodes, [0] * nodes
            placed = 0
            for i in range(n):
                if w[i] >= 0:
                    placed += 1
                    uc[w[i]] += pods[i].cpu
                    um[w[i]] += pods[i].mem
            assert all(uc[k] <= 8 and um[k] <= 16 for k in range(nodes)), f"{r} overfilled a node"
            assert placed <= best, f"{r} beat the exact optimum, so the brute force is wrong"
        fewest = 1
        while max_placeable(pods, fewest, 8, 16) < n:
            fewest += 1
        for r in Rule:
            assert nodes_needed(pods, 8, 16, r) >= fewest, f"{r} used fewer nodes than the optimum"

    # 1D: first fit decreasing never uses more than 11/9 OPT + 6/9 bins (Dosa 2007).
    for trial in range(300):
        items = [1 + rnd.randrange(10) for _ in range(1 + rnd.randrange(9))]
        opt, ffd, ff = optimal_1d(items, 10), first_fit_1d(items, 10, True), first_fit_1d(items, 10, False)
        assert opt <= ffd and 9 * ffd <= 11 * opt + 6, f"FFD bound broken: {items}"
        assert ff <= math.floor(1.7 * opt), "FF bound broken"
    print("BinPacking: OK (4 rules never overfill or beat the exact optimum; FFD <= 11/9 OPT + 6/9 on 300 cases)")
