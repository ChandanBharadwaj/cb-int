"""Version mediation three ways: Maven "nearest wins", dependencyManagement, Gradle "highest wins".

Mirrors code/49-builds-dependencies/MavenMediation.java and page 49 #maven and #gradle.
Nearest wins: breadth-first from the project; the first occurrence of an artifact (smallest
depth, then declaration order) fixes its version, and only that occurrence is expanded. A
managed version replaces the nearest one. Highest wins: every requested version counts.
Dependencies are keyed by artifact name, which keeps the model small. Python differences:
dicts keep insertion order like LinkedHashMap; versions compare as int tuples. (Python's own
resolver, pip, is closer to the backtracking solver in version_solver.py than to either rule.)
"""
from __future__ import annotations

import re
from collections import deque
from typing import NamedTuple


class Edge(NamedTuple):
    frm: str
    to: str
    version: str


def cmp(a: str, b: str) -> int:
    """"2.12" > "2.9": compare number by number, missing parts are 0."""
    x, y = [int(p) for p in a.split(".")], [int(p) for p in b.split(".")]
    n = max(len(x), len(y))
    x, y = x + [0] * (n - len(x)), y + [0] * (n - len(y))
    return (x > y) - (x < y)


def nearest_wins(root: str, edges: list[Edge], managed: dict[str, str]) -> dict[str, str]:
    picked: dict[str, str] = {}
    queue = deque(e for e in edges if e.frm == root)          # depth 1, in declaration order
    while queue:
        e = queue.popleft()
        if e.to == root or e.to in picked:
            continue                                           # a nearer one already won
        picked[e.to] = managed.get(e.to, e.version)
        queue.extend(c for c in edges if c.frm == e.to)        # expand only the winner
    return picked


def highest_wins(root: str, edges: list[Edge]) -> dict[str, str]:
    picked: dict[str, str] = {}
    expanded = {root}
    queue = deque([root])
    while queue:
        frm = queue.popleft()
        for e in edges:
            if e.frm != frm or e.to == root:
                continue
            if e.to not in picked or cmp(e.version, picked[e.to]) > 0:
                picked[e.to] = e.version
            if e.to not in expanded:
                expanded.add(e.to)
                queue.append(e.to)
    return picked


def downgrades(edges: list[Edge], picked: dict[str, str]) -> list[str]:
    """Edges whose consumer runs with an older version than it declared: NoSuchMethodError candidates."""
    return [f"{e.frm} wants {e.to} {e.version} but gets {picked[e.to]}"
            for e in edges if e.to in picked and e.frm in picked and cmp(picked[e.to], e.version) < 0]


def parse(*lines: str) -> list[Edge]:
    return [Edge(*re.split(r"\s*>\s*|\s+", line)) for line in lines]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The example from Maven's own guide: A -> B -> C -> D 2.0 and A -> E -> D 1.0 resolves D to 1.0.
    guide = parse("A > B 1.0", "A > E 1.0", "B > C 1.0", "C > D 2.0", "E > D 1.0")
    assert nearest_wins("A", guide, {})["D"] == "1.0"
    assert highest_wins("A", guide)["D"] == "2.0"
    # "You can always guarantee a version by declaring it explicitly": a direct dependency is the nearest.
    assert nearest_wins("A", guide + [Edge("A", "D", "2.0")], {})["D"] == "2.0"

    # Same depth: the first declaration wins, whatever the numbers say.
    tie = parse("app > x 1.0", "app > y 1.0", "x > json 2.9", "y > json 2.17")
    assert nearest_wins("app", tie, {})["json"] == "2.9"
    swapped = parse("app > y 1.0", "app > x 1.0", "x > json 2.9", "y > json 2.17")
    assert nearest_wins("app", swapped, {})["json"] == "2.17"
    assert highest_wins("app", tie)["json"] == "2.17"          # order does not matter to Gradle

    # The page's example: nearest wins picks the older jackson and yaml for core.
    page = parse("app > sdk 1.4", "app > client 3.0", "sdk > jackson 2.12", "sdk > yaml 1.33",
                 "client > core 3.0", "core > jackson 2.17", "core > yaml 2.2")
    mvn = nearest_wins("app", page, {})
    assert mvn["jackson"] == "2.12" and mvn["yaml"] == "1.33"
    assert downgrades(page, mvn) == ["core wants jackson 2.17 but gets 2.12", "core wants yaml 2.2 but gets 1.33"]
    managed = nearest_wins("app", page, {"jackson": "2.17"})
    assert managed["jackson"] == "2.17" and len(downgrades(page, managed)) == 1
    gradle = highest_wins("app", page)
    assert gradle["jackson"] == "2.17" and gradle["yaml"] == "2.2" and downgrades(page, gradle) == []

    # Cycles do not loop.
    assert nearest_wins("a", parse("a > b 1", "b > a 1", "b > c 2"), {}) == {"b": "1", "c": "2"}
    assert cmp("2.12", "2.9") > 0 and cmp("1.0", "1") == 0 and cmp("3.0.1", "3.1") < 0
    print("MavenMediation: OK (Maven guide example, ties by declaration order, dependencyManagement, highest wins)")
