"""Column-store integer encodings: delta, run-length, and frame of reference with bit packing.

Mirrors code/36-compression-encoding/DeltaRle.java and page 36 #integers (the column-store part).
Python differences: ints are unbounded, so deltas never overflow (Java's wrap-around is
harmless there too) and the packed words are masked to 64 bits by hand; the width of the
range is (max - min).bit_length() instead of 64 - Long.numberOfLeadingZeros.
"""
from __future__ import annotations

import random
from collections.abc import Sequence
from dataclasses import dataclass
from itertools import accumulate, groupby, pairwise

M64 = (1 << 64) - 1


def delta(v: Sequence[int]) -> list[int]:
    """[100, 103, 106] -> [100, 3, 3]. The first value is kept as it is."""
    return v[:1] + [b - a for a, b in pairwise(v)] if v else []


def undelta(d: Sequence[int]) -> list[int]:
    """The inverse: a running sum."""
    return list(accumulate(d))


@dataclass(frozen=True)
class Run:
    value: int
    count: int


def rle(v: Sequence[int]) -> list[Run]:
    """One (value, count) pair per stretch of equal neighbours."""
    return [Run(value, sum(1 for _ in grp)) for value, grp in groupby(v)]


def unrle(runs: Sequence[Run]) -> list[int]:
    return [r.value for r in runs for _ in range(r.count)]


@dataclass(frozen=True)
class Packed:
    """Every value stored as (value - base) in exactly `width` bits."""
    base: int
    width: int
    count: int
    words: tuple[int, ...]

    def size_bits(self) -> int:
        return 64 + 8 + self.width * self.count   # base + width byte + payload


def pack(v: Sequence[int]) -> Packed:
    lo, hi = (min(v), max(v)) if v else (0, 0)
    width = (hi - lo).bit_length()                # bits for the largest offset (0 if all equal)
    words = [0] * ((width * len(v) + 63) // 64)
    if width:
        for i, value in enumerate(v):
            x = value - lo
            bit = i * width
            word, off = bit >> 6, bit & 63
            words[word] |= (x << off) & M64
            if off + width > 64:                  # the value straddles two words
                words[word + 1] |= x >> (64 - off)
    return Packed(lo, width, len(v), tuple(words))


def unpack(p: Packed) -> list[int]:
    if p.width == 0:
        return [p.base] * p.count
    mask = (1 << p.width) - 1
    out = []
    for i in range(p.count):
        bit = i * p.width
        word, off = bit >> 6, bit & 63
        x = p.words[word] >> off
        if off + p.width > 64:
            x |= (p.words[word + 1] << (64 - off)) & M64
        out.append((x & mask) + p.base)
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1,000 timestamps, one every 10 seconds: 8,000 bytes as longs.
    ts = [1_700_000_000 + 10 * i for i in range(1000)]
    d = delta(ts)
    assert d[0] == 1_700_000_000 and d[1] == 10 and d[999] == 10
    assert undelta(d) == ts

    runs = rle(d)                                  # delta, then run-length
    assert runs == [Run(1_700_000_000, 1), Run(10, 999)], runs
    assert undelta(unrle(runs)) == ts, "delta + RLE round trip"

    dd = delta(d)                                  # delta of delta: 0 while the interval is steady
    assert dd[1] == 10 - 1_700_000_000 and dd[2] == 0 and dd[999] == 0
    assert undelta(undelta(dd)) == ts

    # Frame of reference: values near 1.7 billion, but only 14 bits apart.
    p = pack(ts)
    assert p.base == 1_700_000_000 and p.width == 14, f"9,990 needs 14 bits, got {p.width}"
    assert unpack(p) == ts
    assert p.size_bits() == 64 + 8 + 14 * 1000     # 1,759 bytes instead of 8,000

    # Sorted ids with small gaps: delta first, then pack the gaps.
    ids = [1_000_001, 1_000_002, 1_000_004, 1_000_009, 1_000_010, 1_000_017]
    gaps = delta(ids)[1:]
    assert pack(gaps).width == 3, "gaps 1..7 fit in 3 bits"
    assert unpack(pack(gaps)) == gaps

    # Edge cases: all equal (width 0), negatives, a 64-bit range, widths that straddle words.
    assert pack([7, 7, 7]).width == 0 and unpack(pack([7, 7, 7])) == [7, 7, 7]
    wide = [-(1 << 63), -5, 0, 9, (1 << 63) - 1]
    assert pack(wide).width == 64 and unpack(pack(wide)) == wide
    rnd = random.Random(36)
    for w in range(1, 41):
        v = [-1000 + rnd.getrandbits(w) for _ in range(97)]
        assert unpack(pack(v)) == v, f"pack round trip at width {w}"
        assert unrle(rle(v)) == v and undelta(delta(v)) == v
    assert rle([]) == [] and unrle([]) == []
    assert len(rle([200, 200, 200, 404, 200, 200])) == 3

    print(f"DeltaRle: all checks passed. 1,000 timestamps: 8,000 bytes plain, {(p.size_bits() + 7) // 8} bytes packed, "
          f"{len(runs)} runs after delta + RLE")
