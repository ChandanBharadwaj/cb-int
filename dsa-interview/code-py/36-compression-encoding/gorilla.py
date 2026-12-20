"""Gorilla-style time-series compression (Facebook, VLDB 2015; Prometheus chunks).

Timestamps: delta of delta in a few bit-size buckets. Values: XOR with the previous double,
store only the changed bits. Mirrors code/36-compression-encoding/Gorilla.java and page 36 #gorilla.
Python differences: struct converts a float to its raw 64 bits (Double.doubleToRawLongBits);
the bit writer accumulates into one Python int and the reader walks the resulting bytes.
"""
from __future__ import annotations

import math
import random
import struct
import sys
from typing import NamedTuple

M64 = (1 << 64) - 1


def float_bits(v: float) -> int:
    return struct.unpack(">Q", struct.pack(">d", v))[0]


def bits_float(b: int) -> float:
    return struct.unpack(">d", struct.pack(">Q", b))[0]


class BitWriter:
    """Appends bits, highest bit first."""

    def __init__(self) -> None:
        self.acc = 0
        self.size = 0          # bits written

    def write(self, bits: int, count: int) -> None:
        """Append the low `count` bits of `bits` (negative numbers: two's complement)."""
        self.acc = (self.acc << count) | (bits & ((1 << count) - 1))
        self.size += count

    def to_bytes(self) -> bytes:
        pad = -self.size % 8
        return (self.acc << pad).to_bytes((self.size + pad) // 8, "big")


class BitReader:
    def __init__(self, data: bytes) -> None:
        self.data = data
        self.pos = 0

    def read(self, count: int) -> int:
        v = 0
        for _ in range(count):
            v = (v << 1) | ((self.data[self.pos >> 3] >> (7 - (self.pos & 7))) & 1)
            self.pos += 1
        return v


class Point(NamedTuple):
    t: int
    v: float


def encode(pts: list[Point]) -> BitWriter:
    w = BitWriter()
    w.write(len(pts), 32)
    if not pts:
        return w
    w.write(pts[0].t, 64)
    prev_bits = float_bits(pts[0].v)
    w.write(prev_bits, 64)
    prev_t, prev_delta = pts[0].t, 0
    prev_lead, prev_trail = -1, 0
    for p in pts[1:]:
        dlt = p.t - prev_t
        dod = dlt - prev_delta                       # 0 when samples are evenly spaced
        if dod == 0:
            w.write(0, 1)
        elif -63 <= dod <= 64:
            w.write(0b10, 2)
            w.write(dod, 7)
        elif -255 <= dod <= 256:
            w.write(0b110, 3)
            w.write(dod, 9)
        elif -2047 <= dod <= 2048:
            w.write(0b1110, 4)
            w.write(dod, 12)
        else:
            w.write(0b1111, 4)
            w.write(dod, 32)
        prev_t, prev_delta = p.t, dlt

        bits = float_bits(p.v)
        x = bits ^ prev_bits
        prev_bits = bits
        if x == 0:
            w.write(0, 1)                            # same value: one bit
            continue
        lead = min(31, 64 - x.bit_length())
        trail = (x & -x).bit_length() - 1
        if prev_lead >= 0 and lead >= prev_lead and trail >= prev_trail:
            w.write(0b10, 2)                         # fits the previous window: reuse it
            w.write(x >> prev_trail, 64 - prev_lead - prev_trail)
        else:
            sig = 64 - lead - trail
            w.write(0b11, 2)                         # new window: say where it is
            w.write(lead, 5)
            w.write(0 if sig == 64 else sig, 6)      # 6 bits hold 0..63, so 64 is sent as 0
            w.write(x >> trail, sig)
            prev_lead, prev_trail = lead, trail
    return w


def _signed(v: int, n: int) -> int:
    """n bits read back as a signed number in [-(2^(n-1) - 1), 2^(n-1)]."""
    return v - (1 << n) if v > (1 << (n - 1)) else v


def decode(data: bytes) -> list[Point]:
    r = BitReader(data)
    n = r.read(32)
    if n == 0:
        return []
    t, bits, dlt = r.read(64), r.read(64), 0
    if t >= 1 << 63:
        t -= 1 << 64
    out = [Point(t, bits_float(bits))]
    lead = trail = 0
    for _ in range(1, n):
        if r.read(1) == 0:
            dod = 0
        elif r.read(1) == 0:
            dod = _signed(r.read(7), 7)
        elif r.read(1) == 0:
            dod = _signed(r.read(9), 9)
        elif r.read(1) == 0:
            dod = _signed(r.read(12), 12)
        else:
            raw = r.read(32)
            dod = raw - (1 << 32) if raw & 0x80000000 else raw   # Java (int) cast
        dlt += dod
        t += dlt
        if r.read(1) == 1:
            if r.read(1) == 1:
                lead = r.read(5)
                sig = r.read(6) or 64
                trail = 64 - lead - sig
            bits ^= r.read(64 - lead - trail) << trail
        out.append(Point(t, bits_float(bits)))
    return out


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 120 samples, one every 15 s, of a gauge that moves in steps of 0.5.
    rnd = random.Random(36)
    gauge, v = [], 20.0
    for i in range(120):
        if rnd.randrange(4) == 0:
            v += 0.5 if rnd.getrandbits(1) else -0.5
        gauge.append(Point(1_700_000_000_000 + 15_000 * i, v))
    w = encode(gauge)
    assert decode(w.to_bytes()) == gauge, "round trip"
    bytes_per_point = (w.size - 32) / 8 / len(gauge)
    assert bytes_per_point < 2, f"a slow gauge on a fixed interval should cost under 2 bytes per point, got {bytes_per_point}"

    # Constant value, fixed interval: the second point pays 9 + 1 bits, then 2 bits each.
    flat = [Point(60 * i, 1.0) for i in range(100)]
    assert encode(flat).size == 32 + 64 + 64 + 10 + 98 * 2 and decode(encode(flat).to_bytes()) == flat

    # Jittered timestamps, every bucket of the delta of delta, and awkward doubles.
    odd = [0.0, -0.0, math.nan, math.inf, 5e-324, -sys.float_info.max, 1e-300, 3.14, 3.14]
    jumps = [60, 61, 59, 200, 60, 3000, 60, 100_000, 60]
    mixed, t = [], 0
    for value, jump in zip(odd, jumps):
        t += jump
        mixed.append(Point(t, value))
    back = decode(encode(mixed).to_bytes())
    for i, (got, want) in enumerate(zip(back, mixed, strict=True)):
        assert got.t == want.t, f"timestamp {i}"
        assert float_bits(got.v) == float_bits(want.v), f"value {i}"   # bit-exact, so NaN and -0.0 count

    # Random doubles share only their sign and exponent bits, so they still cost close to 64 bits each.
    noise = [Point(i, rnd.random() * 1e6) for i in range(500)]
    wn = encode(noise)
    assert decode(wn.to_bytes()) == noise
    assert encode([]).size == 32 and decode(encode([]).to_bytes()) == []

    print(f"Gorilla: all checks passed. 120-point gauge: {bytes_per_point:.2f} bytes per point (16 raw); "
          f"random doubles: {(wn.size - 32 - 128) / 499 - 1:.1f} bits per value")
