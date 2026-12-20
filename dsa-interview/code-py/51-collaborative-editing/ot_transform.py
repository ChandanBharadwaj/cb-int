"""Operational transformation for single-character insert and delete, with randomised TP1 tests.

Mirrors code/51-collaborative-editing/OtTransform.java and page 51 #ot.
transform(a, b) rewrites a to run after b, when both were made on the same text; equal insert
positions are ordered by site id. TP1 (apply a then b', or b then a', same result) is checked
on 100,000 seeded random pairs and 20,000 pairs of offline edit sequences; a counterexample
shows that TP2 does not hold for these functions. Python differences: a frozen dataclass with
dataclasses.replace() plays the record's at(); None is the no-op, as null is in Java; the
random streams differ from java.util.Random, but the properties are checked on every case.
"""
from __future__ import annotations

import random
from dataclasses import dataclass, replace


@dataclass(frozen=True)
class Op:
    type: str       # "i" = insert ch at pos, "d" = delete the character at pos
    pos: int
    ch: str
    site: int       # breaks ties between inserts at the same position

    def at(self, p: int) -> Op:
        return replace(self, pos=p)


def transform(a: Op | None, b: Op | None) -> Op | None:
    """a rewritten to run after b, when a and b were both made on the same text. None = no-op."""
    if a is None:
        return None
    if b is None:
        return a
    if a.type == "i" and b.type == "i":
        b_first = b.pos < a.pos or (b.pos == a.pos and b.site < a.site)
        return a.at(a.pos + 1) if b_first else a
    if a.type == "i":                                   # b deletes
        return a.at(a.pos - 1) if b.pos < a.pos else a
    if b.type == "i":                                   # a deletes
        return a.at(a.pos + 1) if b.pos <= a.pos else a
    if b.pos < a.pos:                                   # both delete
        return a.at(a.pos - 1)
    return None if b.pos == a.pos else a


def apply(s: str, op: Op | None) -> str:
    if op is None:
        return s
    if op.type == "i":
        return s[:op.pos] + op.ch + s[op.pos:]
    return s[:op.pos] + s[op.pos + 1:]


def transform_seq(as_: list[Op], bs: list[Op]) -> tuple[list[Op | None], list[Op | None]]:
    """Transform two sequences made on the same text: returns (A after B, B after A)."""
    a: list[Op | None] = list(as_)
    out_b: list[Op | None] = []
    for b in bs:
        for i, ai in enumerate(a):
            if ai is None or b is None:
                continue
            a[i] = transform(ai, b)
            b = transform(b, ai)
        out_b.append(b)
    return a, out_b


def apply_all(s: str, ops: list[Op | None]) -> str:
    for o in ops:
        s = apply(s, o)
    return s


def random_op(r: random.Random, s: str, site: int) -> Op:
    if not s or r.random() < 0.5:
        return Op("i", r.randrange(len(s) + 1), chr(ord("a") + site), site)
    return Op("d", r.randrange(len(s)), " ", site)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # the tie-break: both insert at index 2, the lower site id goes first on both machines
    a, b = Op("i", 2, "X", 1), Op("i", 2, "Y", 2)
    assert apply(apply("abcd", a), transform(b, a)) == "abXYcd"
    assert apply(apply("abcd", b), transform(a, b)) == "abXYcd"
    # both delete the same character: the second delete becomes a no-op
    assert transform(Op("d", 1, " ", 1), Op("d", 1, " ", 2)) is None

    # TP1 on 100,000 random pairs
    r = random.Random(51)
    for _ in range(100_000):
        s = "abcdefgh"[:r.randrange(9)]
        x, y = random_op(r, s, 1), random_op(r, s, 2)
        assert apply(apply(s, x), transform(y, x)) == apply(apply(s, y), transform(x, y)), f"{s} {x} {y}"

    # sequences: each side makes up to 5 edits offline, then they exchange transformed sequences
    for _ in range(20_000):
        s = "abcdef"[:r.randrange(7)]
        sa = sb = s
        as_: list[Op] = []
        bs: list[Op] = []
        for _ in range(r.randrange(6)):
            o = random_op(r, sa, 1)
            as_.append(o)
            sa = apply(sa, o)
        for _ in range(r.randrange(6)):
            o = random_op(r, sb, 2)
            bs.append(o)
            sb = apply(sb, o)
        a_after_b, b_after_a = transform_seq(as_, bs)
        assert apply_all(sa, b_after_a) == apply_all(sb, a_after_b), "sequences diverged"

    # TP2 does not hold for these functions: transforming c past a and b depends on the order
    p, q, c = Op("i", 1, "x", 1), Op("d", 0, " ", 2), Op("i", 0, "z", 3)
    via_p = apply(apply(apply("a", p), transform(q, p)), transform(transform(c, p), transform(q, p)))
    via_q = apply(apply(apply("a", q), transform(p, q)), transform(transform(c, q), transform(p, q)))
    assert via_p == "zx" and via_q == "xz", f"{via_p} {via_q}"
    print(f"OtTransform: OK (TP1 holds on 100,000 pairs and 20,000 sequences; TP2 counterexample: {via_p} vs {via_q})")
