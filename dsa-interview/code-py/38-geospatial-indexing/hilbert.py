"""Hilbert curve index on an n x n grid (n a power of two).

Mirrors code/38-geospatial-indexing/Hilbert.java and page 38 #curves.
Like Z-order it gives every cell one number; unlike Z-order, consecutive numbers always share
a side. Python ints are unbounded, so the Java `long` casts disappear.
"""
from __future__ import annotations


def index(n: int, x: int, y: int) -> int:
    """Cell (x, y) to its position along the curve, 0 .. n*n - 1."""
    d = 0
    s = n // 2
    while s > 0:                                  # s = side of the current quadrant
        rx = 1 if x & s else 0                    # which half, left/right
        ry = 1 if y & s else 0                    # which half, bottom/top
        d += s * s * ((3 * rx) ^ ry)              # quadrants are visited in the order 0, 1, 2, 3
        if ry == 0:                               # the two bottom quadrants are rotated copies
            if rx == 1:
                x, y = s - 1 - x, s - 1 - y
            x, y = y, x
        s //= 2
    return d


def cell(n: int, d: int) -> tuple[int, int]:
    """Position along the curve back to the cell (x, y)."""
    x = y = 0
    s = 1
    while s < n:
        rx = 1 & (d // 2)
        ry = 1 & (d ^ rx)
        if ry == 0:
            if rx == 1:
                x, y = s - 1 - x, s - 1 - y
            x, y = y, x
        x += s * rx
        y += s * ry
        d //= 4
        s *= 2
    return x, y


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # the 2 x 2 curve is a U: (0,0) (0,1) (1,1) (1,0)
    assert index(2, 0, 0) == 0 and index(2, 0, 1) == 1 and index(2, 1, 1) == 2 and index(2, 1, 0) == 3

    for n in (2, 4, 8, 16, 64, 256):
        seen = bytearray(n * n)
        prev = None
        for d in range(n * n):
            c = cell(n, d)
            assert 0 <= c[0] < n and 0 <= c[1] < n
            assert index(n, *c) == d, f"round trip failed at {d}"
            assert not seen[c[0] * n + c[1]], "cell visited twice"
            seen[c[0] * n + c[1]] = 1
            if prev is not None:   # the property Z-order lacks
                assert abs(c[0] - prev[0]) + abs(c[1] - prev[1]) == 1, f"jump at {d}"
            prev = c

    # each quarter of the index range is one quadrant of the grid
    n = 16
    for q in range(4):
        first = cell(n, q * 64)
        for d in range(q * 64, (q + 1) * 64):
            c = cell(n, d)
            assert c[0] // 8 == first[0] // 8 and c[1] // 8 == first[1] // 8

    print("Hilbert: OK (on a 256 x 256 grid all 65,536 steps move to a side-neighbour)")
