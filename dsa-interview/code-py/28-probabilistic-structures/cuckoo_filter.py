"""Cuckoo filter: stores a 16-bit fingerprint per key in one of two buckets, so keys can be deleted.

Mirrors code/28-probabilistic-structures/CuckooFilter.java and page 28 #deletable.
Python difference: fingerprints are kept as unsigned 16-bit ints (Java uses a signed short;
the bits and the alternate-bucket math are identical), and all 64-bit math is masked.
"""
from __future__ import annotations

M64 = (1 << 64) - 1
GOLDEN = 0x9E3779B97F4A7C15


def mix(h: int) -> int:
    """MurmurHash3 fmix64 on an unsigned 64-bit int."""
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


def hash64(s: str) -> int:
    h = 0xCBF29CE484222325
    for b in s.encode("utf-8"):
        h = ((h ^ b) * 0x100000001B3) & M64
    return mix(h)


class CuckooFilter:
    SLOTS = 4          # fingerprints per bucket
    MAX_KICKS = 500    # give up after this many evictions: the table is full

    def __init__(self, capacity: int) -> None:
        n = 1 << (max(2, capacity // self.SLOTS) - 1).bit_length()   # round up to a power of two
        self.buckets: list[list[int]] = [[0] * self.SLOTS for _ in range(n)]   # 0 = empty slot
        self.mask = n - 1
        self.size = 0
        self._kick_state = GOLDEN                                    # fixed seed: repeatable runs

    @staticmethod
    def _fingerprint(h: int) -> int:
        return (h & 0xFFFF) or 1

    def _alt_index(self, i: int, fp: int) -> int:
        """The partner bucket depends only on (bucket, fingerprint), so it works without the key."""
        return (i ^ mix(fp)) & self.mask

    def _locate(self, key: str) -> tuple[int, int]:
        h = hash64(key)
        return self._fingerprint(h), (h >> 32) & self.mask

    def _next_random(self) -> int:
        self._kick_state = mix((self._kick_state + GOLDEN) & M64)
        return self._kick_state >> 40

    def _put(self, i: int, fp: int) -> bool:
        b = self.buckets[i]
        if 0 in b:
            b[b.index(0)] = fp
            return True
        return False

    def add(self, key: str) -> bool:
        fp, i1 = self._locate(key)
        i2 = self._alt_index(i1, fp)
        if self._put(i1, fp) or self._put(i2, fp):
            self.size += 1
            return True
        i = i1 if self._next_random() & 1 == 0 else i2
        for _ in range(self.MAX_KICKS):        # both full: evict someone and re-home them
            slot = self._next_random() & (self.SLOTS - 1)
            fp, self.buckets[i][slot] = self.buckets[i][slot], fp
            i = self._alt_index(i, fp)
            if self._put(i, fp):
                self.size += 1
                return True
        return False   # too full; a real filter would resize. One fingerprint is now homeless.

    def might_contain(self, key: str) -> bool:
        fp, i1 = self._locate(key)
        return fp in self.buckets[i1] or fp in self.buckets[self._alt_index(i1, fp)]

    def remove(self, key: str) -> bool:
        """Only call this for keys you really added. Deleting a stranger can remove someone else."""
        fp, i1 = self._locate(key)
        for i in (i1, self._alt_index(i1, fp)):
            b = self.buckets[i]
            if fp in b:
                b[b.index(fp)] = 0
                self.size -= 1
                return True
        return False


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    f = CuckooFilter(16_384)           # 4096 buckets x 4 slots
    n = 14_000                         # about 85% full
    for i in range(n):
        assert f.add(f"user-{i}"), f"insert failed at {i}"
    assert f.size == n
    for i in range(n):
        assert f.might_contain(f"user-{i}"), f"false negative for user-{i}"

    probes = 200_000
    fps = sum(f.might_contain(f"stranger-{i}") for i in range(probes))
    rate = fps / probes                # theory: about 8 / 65536 = 0.012%
    assert rate < 0.001, f"false-positive rate too high: {rate}"

    # Deletion: remove the first half. The second half must all still be found.
    for i in range(n // 2):
        assert f.remove(f"user-{i}")
    for i in range(n // 2, n):
        assert f.might_contain(f"user-{i}"), f"delete broke user-{i}"
    for i in range(n // 2, n):
        assert f.remove(f"user-{i}")
    assert f.size == 0
    assert all(s == 0 for b in f.buckets for s in b), "every slot is empty again"

    print(f"CuckooFilter: OK (measured false-positive rate {rate * 100:.4f}%)")
