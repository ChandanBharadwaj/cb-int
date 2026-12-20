"""Rendezvous hashing (highest random weight): score every server for the key, pick the highest.

Mirrors code/29-hashing-at-scale/RendezvousHash.java and page 29 #rendezvous.
Python differences: 64-bit math is masked (scores are unsigned, matching Java's
Long.compareUnsigned). FNV-1a is streamed: the state after "key\\0" is computed once per key
and continued per server, which gives the same score as hashing the joined string.
"""
from __future__ import annotations

M64 = (1 << 64) - 1
FNV_OFFSET, FNV_PRIME = 0xCBF29CE484222325, 0x100000001B3


def fnv(data: bytes, h: int = FNV_OFFSET) -> int:
    for b in data:
        h = ((h ^ b) * FNV_PRIME) & M64
    return h


def finish(h: int) -> int:
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


def score(key: str, server: str) -> int:
    """Hash of the pair. The separator stops ("ab","c") colliding with ("a","bc")."""
    return finish(fnv((key + "\0" + server).encode("utf-8")))


class RendezvousHash:
    def __init__(self) -> None:
        self.servers: list[str] = []
        self._encoded: dict[str, bytes] = {}

    def add_server(self, s: str) -> None:
        self.servers.append(s)
        self._encoded[s] = s.encode("utf-8")

    def remove_server(self, s: str) -> None:
        self.servers.remove(s)

    def _scores(self, key: str) -> dict[str, int]:
        prefix = fnv(key.encode("utf-8") + b"\0")
        return {s: finish(fnv(self._encoded[s], prefix)) for s in self.servers}

    def server_for(self, key: str) -> str | None:
        """O(servers): one hash per server. Ties go to the earlier server, as in Java."""
        sc = self._scores(key)
        return max(self.servers, key=sc.__getitem__, default=None)

    def replicas_for(self, key: str, n: int) -> list[str]:
        """The n highest-scoring servers: the key's replicas, in order of preference."""
        sc = self._scores(key)
        return sorted(self.servers, key=sc.__getitem__, reverse=True)[:n]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    assert score("key-1", "cache-0") == finish(fnv(b"cache-0", fnv(b"key-1\0")))   # streaming == joined

    n, keys = 8, 80_000
    r = RendezvousHash()
    for s in range(n):
        r.add_server(f"cache-{s}")

    before = [r.server_for(f"key-{i}") for i in range(keys)]
    load = [0] * n
    for b in before:
        load[int(b[6:])] += 1
    # Even load with no virtual nodes: every server within 5% of 10,000 keys.
    assert all(abs(c - keys // n) < keys // n * 0.05 for c in load), f"uneven load: {load}"

    # Remove one server: exactly its keys move, nothing else does.
    r.remove_server("cache-3")
    moved = 0
    for i in range(keys):
        now = r.server_for(f"key-{i}")
        if before[i] == "cache-3":
            moved += 1
            assert now != "cache-3"
        else:
            assert now == before[i], "a key moved although its server is still up"
    assert moved == load[3]

    # The key's second choice is where it goes when its first choice dies.
    r.add_server("cache-3")
    for i in range(1_000):
        reps = r.replicas_for(f"key-{i}", 3)
        assert len(reps) == 3 and reps[0] == r.server_for(f"key-{i}")
        if reps[0] == "cache-3":
            r.remove_server("cache-3")
            assert r.server_for(f"key-{i}") == reps[1], "fail-over must go to the second-highest score"
            r.add_server("cache-3")

    # Add a 9th server: about 1/9 of the keys move, all of them onto the new server.
    r.add_server("cache-8")
    to_new = 0
    for i in range(keys):
        now = r.server_for(f"key-{i}")
        if now != before[i]:
            to_new += 1
            assert now == "cache-8"
    frac = to_new / keys
    assert 0.10 < frac < 0.122, f"expected about 1/9 = 11.1%, got {frac}"

    print(f"RendezvousHash: OK (remove 1 of 8 moved {100 * moved / keys:.1f}%, add a 9th moved {frac * 100:.1f}%)")
