"""Consistent hashing ring with virtual nodes.

Mirrors code/29-hashing-at-scale/ConsistentHashRing.java and page 29 #ring.
Python differences: there is no TreeMap, so the ring is a sorted list of positions searched
with bisect (inserts are O(n), fine for a ring that changes rarely). Positions are unsigned
64-bit ints; Java orders them as signed longs, which only rotates where the circle "starts".
"""
from __future__ import annotations

import bisect
from collections import Counter

M64 = (1 << 64) - 1


def hash64(s: str) -> int:
    """FNV-1a over the UTF-8 bytes, then a finishing mix. Unsigned 64-bit."""
    h = 0xCBF29CE484222325
    for b in s.encode("utf-8"):
        h = ((h ^ b) * 0x100000001B3) & M64
    h ^= h >> 33
    h = (h * 0xFF51AFD7ED558CCD) & M64
    h ^= h >> 33
    h = (h * 0xC4CEB9FE1A85EC53) & M64
    return h ^ (h >> 33)


class ConsistentHashRing:
    def __init__(self, vnodes_per_server: int) -> None:
        self.vnodes = vnodes_per_server
        self.points: list[int] = []          # sorted positions on the circle
        self.owner: dict[int, str] = {}      # position -> server

    def add_server(self, server: str) -> None:
        for i in range(self.vnodes):
            pos = hash64(f"{server}#{i}")
            if pos not in self.owner:
                bisect.insort(self.points, pos)
            self.owner[pos] = server

    def remove_server(self, server: str) -> None:
        for i in range(self.vnodes):
            pos = hash64(f"{server}#{i}")
            if self.owner.pop(pos, None) is not None:
                del self.points[bisect.bisect_left(self.points, pos)]

    def server_for(self, key: str) -> str:
        """O(log(servers x vnodes)): first point at or after the key, wrapping past the end."""
        i = bisect.bisect_left(self.points, hash64(key))
        return self.owner[self.points[i % len(self.points)]]

    def replicas_for(self, key: str, n: int) -> list[str]:
        """The n distinct servers met by walking clockwise from the key, in order."""
        out: list[str] = []
        start = bisect.bisect_left(self.points, hash64(key))
        for j in range(len(self.points)):
            s = self.owner[self.points[(start + j) % len(self.points)]]
            if s not in out:
                out.append(s)
                if len(out) == n:
                    break
        return out


def peak_to_average(r: ConsistentHashRing, servers: int, keys: int) -> float:
    """Largest server load divided by the average load. 1.0 is perfect."""
    load = Counter(r.server_for(f"key-{i}") for i in range(keys))
    return max(load.values()) / (keys / servers)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    servers, keys = 10, 100_000
    ring = ConsistentHashRing(200)
    for s in range(servers):
        ring.add_server(f"server-{s}")
    before = [ring.server_for(f"key-{i}") for i in range(keys)]

    # Add an 11th server. About 1/11 of the keys should move, and only onto the new server.
    ring.add_server("server-10")
    moved = 0
    for i in range(keys):
        now = ring.server_for(f"key-{i}")
        if now != before[i]:
            moved += 1
            assert now == "server-10", "a key moved between two old servers"
    ring_moved = moved / keys
    assert 0.07 < ring_moved < 0.11, f"expected about 1/11 = 9.1% to move, got {ring_moved}"

    # The same change with hash mod N moves about 10/11 of the keys.
    mod_moved = sum(h % 10 != h % 11 for h in (hash64(f"key-{i}") for i in range(keys)))
    mod_fraction = mod_moved / keys
    assert 0.89 < mod_fraction < 0.93, f"mod N should move about 90.9%, got {mod_fraction}"

    # Removing the server again puts every key back where it was.
    ring.remove_server("server-10")
    assert all(ring.server_for(f"key-{i}") == before[i] for i in range(keys))

    # Virtual nodes even out the load: 200 points per server beats 1 point per server.
    many = peak_to_average(ring, servers, keys)
    bare = ConsistentHashRing(1)
    for s in range(servers):
        bare.add_server(f"server-{s}")
    one = peak_to_average(bare, servers, keys)
    assert many < 1.25, f"with 200 vnodes the busiest server should be within 25% of average, got {many}"
    assert one > 1.5, f"with 1 vnode the ring should be clearly uneven, got {one}"

    # Replicas: three different servers, the first one being the owner.
    for i in range(1_000):
        reps = ring.replicas_for(f"key-{i}", 3)
        assert len(reps) == 3 and len(set(reps)) == 3, "replicas must be distinct"
        assert reps[0] == ring.server_for(f"key-{i}"), "the first replica is the owner"
    assert len(ring.replicas_for("x", 99)) == servers, "cannot return more replicas than servers"

    print(f"ConsistentHashRing: OK (add 1 of 11: ring moved {ring_moved * 100:.1f}%, mod N moved "
          f"{mod_fraction * 100:.1f}%; peak/average {many:.2f} with 200 vnodes, {one:.2f} with 1)")
