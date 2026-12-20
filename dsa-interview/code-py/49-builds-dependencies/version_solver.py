"""Version solving by backtracking: one version per needed package so every range holds.

Mirrors code/49-builds-dependencies/VersionSolver.java and page 49 #solvers.
Highest version first, and the package with the fewest allowed versions first (the same
heuristics Cargo and PubGrub use). Checked against brute force over every assignment on
thousands of random small registries. Python differences: dicts replace TreeMap/HashMap
(sorted() where Java relies on TreeSet order); pip's resolver (resolvelib) is also a
backtracking solver of this kind.
"""
from __future__ import annotations

import random
from typing import NamedTuple


class Dep(NamedTuple):
    pkg: str
    lo: int
    hi: int

    def allows(self, v: int) -> bool:
        return self.lo <= v <= self.hi


class VersionSolver:
    def __init__(self) -> None:
        self.versions: dict[str, list[int]] = {}          # package -> versions, highest first
        self.deps: dict[tuple[str, int], list[Dep]] = {}  # (pkg, v) -> its dependencies

    def add(self, pkg: str, v: int, *ds: Dep) -> None:
        self.versions.setdefault(pkg, []).append(v)
        self.versions[pkg].sort(reverse=True)
        self.deps[(pkg, v)] = list(ds)

    def deps_of(self, p: str, v: int) -> list[Dep]:
        return self.deps.get((p, v), [])

    def solve(self, root: list[Dep]) -> dict[str, int] | None:
        """Returns package -> version, or None when no solution exists."""
        return self._search(root, {})

    def _search(self, root: list[Dep], chosen: dict[str, int]) -> dict[str, int] | None:
        best: str | None = None
        best_ok: list[int] = []
        for p in self._needed(root, chosen):
            if p in chosen:
                continue
            ok = [v for v in self.versions.get(p, []) if self._allowed(root, chosen, p, v)]
            if best is None or len(ok) < len(best_ok):
                best, best_ok = p, ok
        if best is None:
            return dict(sorted(chosen.items()))           # nothing left to decide: solved
        for v in best_ok:                                 # empty list = conflict, go back
            chosen[best] = v
            r = self._search(root, chosen)
            if r is not None:
                return r
            del chosen[best]
        return None

    def _needed(self, root: list[Dep], chosen: dict[str, int]) -> list[str]:
        """Packages some chosen version (or the root) depends on, sorted."""
        out = {d.pkg for d in root}
        for p, v in chosen.items():
            out.update(d.pkg for d in self.deps_of(p, v))
        return sorted(out)

    def _allowed(self, root: list[Dep], chosen: dict[str, int], p: str, v: int) -> bool:
        """p@v fits every range already imposed on p, and its own ranges fit what is chosen."""
        if any(d.pkg == p and not d.allows(v) for d in root):
            return False
        for cp, cv in chosen.items():
            if any(d.pkg == p and not d.allows(v) for d in self.deps_of(cp, cv)):
                return False
        return all(d.pkg not in chosen or d.allows(chosen[d.pkg]) for d in self.deps_of(p, v))

    def valid(self, root: list[Dep], sol: dict[str, int]) -> bool:
        """Every dependency of the root and of every chosen version holds."""
        everything = list(root) + [d for p, v in sol.items() for d in self.deps_of(p, v)]
        return all(d.pkg in sol and d.allows(sol[d.pkg]) for d in everything)

    def brute_has_solution(self, root: list[Dep]) -> bool:
        """Try "absent or one of its versions" for every package."""
        pk = sorted(self.versions)
        sol: dict[str, int] = {}

        def brute(i: int) -> bool:
            if i == len(pk):
                return self.valid(root, sol)
            if brute(i + 1):
                return True
            for v in self.versions[pk[i]]:
                sol[pk[i]] = v
                found = brute(i + 1)
                del sol[pk[i]]
                if found:
                    return True
            return False

        return brute(0)


def random_dep(rnd: random.Random, p: str) -> Dep:
    lo = 1 + rnd.randrange(3)
    hi = lo + rnd.randrange(3)
    return Dep(p, 1, 9) if rnd.randrange(4) == 0 else Dep(p, lo, min(hi, 3))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # The page's example: app 2 needs json >= 2 and http; every http needs json 1. Only app 1 works.
    s = VersionSolver()
    s.add("app", 2, Dep("json", 2, 9), Dep("http", 1, 9), Dep("log", 1, 9))
    s.add("app", 1, Dep("json", 1, 1))
    s.add("log", 1)
    s.add("http", 2, Dep("json", 1, 1))
    s.add("http", 1, Dep("json", 1, 1))
    s.add("json", 2)
    s.add("json", 1)
    assert s.solve([Dep("app", 1, 9)]) == {"app": 1, "json": 1}

    # No solution: both app versions need json >= 2, cli needs json 1.
    f = VersionSolver()
    f.add("app", 2, Dep("json", 2, 9))
    f.add("app", 1, Dep("json", 2, 9))
    f.add("cli", 1, Dep("json", 1, 1))
    f.add("json", 2)
    f.add("json", 1)
    froot = [Dep("app", 1, 9), Dep("cli", 1, 9)]
    assert f.solve(froot) is None and not f.brute_has_solution(froot)

    # Random small registries: the solver agrees with brute force, and its answers are valid.
    rnd = random.Random(49)
    names = "abcde"
    sat = 0
    for trial in range(3000):
        r = VersionSolver()
        n = 2 + rnd.randrange(4)
        for i in range(n):
            for v in range(1, 2 + rnd.randrange(3)):
                ds = [random_dep(rnd, names[j]) for j in range(n) if j != i and rnd.randrange(10) < 3]
                r.add(names[i], v, *ds)
        root = [random_dep(rnd, names[j]) for j in range(n) if rnd.randrange(10) < 6]
        sol = r.solve(root)
        assert (sol is not None) == r.brute_has_solution(root), f"trial {trial}"
        if sol is not None:
            assert r.valid(root, sol)
            sat += 1
    print(f"VersionSolver: OK (examples and 3000 random registries agree with brute force, {sat} solvable)")
