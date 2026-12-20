"""Jump consistent hash (Lamping and Veach, 2014): key -> bucket in [0, buckets), no memory.

Mirrors code/29-hashing-at-scale/JumpHash.java and page 29 #jump.
Python difference: the LCG step key * 2862933555777941757 + 1 must be masked to 64 bits
to wrap like a Java long; float division then matches Java's double math bit for bit.
"""
from __future__ import annotations

M64 = (1 << 64) - 1


def bucket(key: int, buckets: int) -> int:
    """key is any int; it is treated as an unsigned 64-bit value."""
    key &= M64
    b, j = -1, 0
    while j < buckets:
        b = j                                               # the bucket if there were only j + 1
        key = (key * 2862933555777941757 + 1) & M64         # next pseudo-random number
        r = ((key >> 33) + 1) / (1 << 31)                   # a number in (0, 1]
        j = int((b + 1) / r)                                # jump to the next count that moves the key
    return b


def hash64(s: str) -> int:
    """Callers with string keys hash them to 64 bits first (FNV-1a + finishing mix)."""
    h = 0xCBF29CE484222325
    for ch in s:
        h = ((h ^ ord(ch)) * 0x100000001B3) & M64
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


def bucket_for(key: str, buckets: int) -> int:
    return bucket(hash64(key), buckets)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    keys = 100_000
    assert all(bucket_for(f"key-{i}", 1) == 0 for i in range(1_000)), "one bucket: everything in 0"

    hashes = [hash64(f"key-{i}") for i in range(keys)]      # hash once, reuse for every bucket count

    # Even load: 10 buckets, each within 5% of 10,000 keys.
    load = [0] * 10
    for h in hashes:
        b = bucket(h, 10)
        assert 0 <= b < 10
        load[b] += 1
    assert all(abs(c - keys // 10) < keys // 10 * 0.05 for c in load), f"uneven load: {load}"

    # Grow from n to n + 1 buckets: a key either stays or moves to the new bucket n.
    for n in (1, 2, 10, 100, 1000):
        moved = 0
        for h in hashes:
            before, after = bucket(h, n), bucket(h, n + 1)
            if before != after:
                moved += 1
                assert after == n, "a key moved between two old buckets"
        frac, ideal = moved / keys, 1 / (n + 1)
        assert abs(frac - ideal) < 0.01 + ideal * 0.05, f"n={n}: moved {frac}, ideal {ideal}"

    # The loop is short: about ln(n) + 1 rounds. Count them for a million buckets.
    rounds = 0
    for i in range(10_000):
        key, b, j = (i * 0x9E3779B97F4A7C15) & M64, -1, 0
        while j < 1_000_000:
            b = j
            key = (key * 2862933555777941757 + 1) & M64
            j = int((b + 1) * ((1 << 31) / ((key >> 33) + 1)))
            rounds += 1
    avg = rounds / 10_000
    assert 10 < avg < 18, f"expected about ln(1,000,000) + 1 = 14.8 rounds, got {avg}"

    print(f"JumpHash: OK (10 buckets: loads {min(load)} to {max(load)}; {avg:.1f} loop rounds for 1,000,000 buckets)")
