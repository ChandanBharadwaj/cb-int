"""Z-order (Morton) index: interleave the bits of x and y into one number.

Mirrors code/38-geospatial-indexing/ZOrder.java and page 38 #curves.
Python differences: ints are unbounded and there is no `>>>`, so inputs are masked to 32 bits
(Java's `v &= 0xFFFFFFFFL`) and x()/y() convert back to a signed 32-bit value, like Java's
(int) cast, so encode(-1, -1) round-trips to -1 as in the Java test.
"""
from __future__ import annotations


def to_i32(x: int) -> int:
    """Wrap to a signed 32-bit int, like a Java (int) cast."""
    x &= 0xFFFFFFFF
    return x - (1 << 32) if x & 0x80000000 else x


def spread(v: int) -> int:
    """Spread the low 32 bits of v so that there is a 0 between every two bits."""
    v &= 0xFFFFFFFF
    v = (v | v << 16) & 0x0000FFFF0000FFFF
    v = (v | v << 8) & 0x00FF00FF00FF00FF
    v = (v | v << 4) & 0x0F0F0F0F0F0F0F0F
    v = (v | v << 2) & 0x3333333333333333
    v = (v | v << 1) & 0x5555555555555555
    return v


def squeeze(v: int) -> int:
    """The reverse of spread: keep every second bit and pack them together."""
    v &= 0x5555555555555555
    v = (v | v >> 1) & 0x3333333333333333
    v = (v | v >> 2) & 0x0F0F0F0F0F0F0F0F
    v = (v | v >> 4) & 0x00FF00FF00FF00FF
    v = (v | v >> 8) & 0x0000FFFF0000FFFF
    v = (v | v >> 16) & 0x00000000FFFFFFFF
    return v


def encode(x: int, y: int) -> int:
    """x supplies the odd bit positions (the higher bit of each pair), y the even ones."""
    return spread(x) << 1 | spread(y)


def x_of(z: int) -> int:
    return to_i32(squeeze(z >> 1))


def y_of(z: int) -> int:
    return to_i32(squeeze(z))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # x = 5 = 101, y = 3 = 011  ->  x2 y2 x1 y1 x0 y0 = 1 0 0 1 1 1 = 39
    assert encode(5, 3) == 0b100111, encode(5, 3)
    assert encode(0, 0) == 0 and encode(1, 0) == 2 and encode(0, 1) == 1 and encode(1, 1) == 3

    # round trip, including the largest coordinates
    samples = (0, 1, 2, 7, 255, 65_535, 123_456_789, 2**31 - 1, -1)
    for x in samples:
        for y in samples:
            z = encode(x, y)
            assert x_of(z) == x and y_of(z) == y, f"{x},{y}"

    # every index in a 16 x 16 grid is used exactly once
    seen = bytearray(256)
    for x in range(16):
        for y in range(16):
            z = encode(x, y)
            assert not seen[z]
            seen[z] = 1

    # a shared high prefix of the index means a shared quadrant
    assert encode(9, 6) >> 6 == encode(11, 5) >> 6, "both lie in the block x 8..15, y 0..7"

    # locality is imperfect: consecutive indexes can be far apart
    worst = max(abs(x_of(z + 1) - x_of(z)) + abs(y_of(z + 1) - y_of(z)) for z in range(255))
    assert worst == 16, f"from (7,15) to (8,0) in a 16 x 16 grid: 1 + 15 = 16 cells, got {worst}"

    print(f"ZOrder: OK (encode(5,3) = {encode(5, 3)}, longest jump on a 16 x 16 grid = {worst} cells)")
