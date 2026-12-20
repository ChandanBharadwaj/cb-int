"""A Merkle tree over a list of leaves, stored as an array, with a top-down diff.

Mirrors code/39-distributed-algorithms/MerkleTree.java and page 39 #merkle.
node[1] is the root, the children of node[i] are node[2i] and node[2i+1], leaves sit at
[size, 2*size). Python differences: hashlib.sha256 replaces MessageDigest (no checked
exception), bytes compare with ==, and collections.deque is the BFS queue.
"""
from __future__ import annotations

import hashlib
from collections import deque


def _hash(prefix: int, *parts: bytes) -> bytes:
    """SHA-256 of a one-byte prefix (0 = leaf, 1 = inner node) followed by the parts."""
    md = hashlib.sha256(bytes([prefix]))       # keeps a leaf from ever hashing like an inner node
    for p in parts:
        md.update(p)
    return md.digest()


class MerkleTree:
    def __init__(self, leaves: list[str]) -> None:
        s = 1
        while s < len(leaves):
            s <<= 1
        self.size = s                          # number of leaves, rounded up to a power of two
        self.node: list[bytes] = [b""] * (2 * s)
        for i in range(s):
            self.node[s + i] = _hash(0, (leaves[i] if i < len(leaves) else "").encode())
        for i in range(s - 1, 0, -1):
            self.node[i] = _hash(1, self.node[2 * i], self.node[2 * i + 1])

    def root(self) -> bytes:
        return self.node[1]                    # bytes are immutable: no clone needed

    def diff(self, other: MerkleTree) -> tuple[list[int], int]:
        """(leaf indexes that differ, hashes compared). Equal subtrees are skipped whole."""
        if other.size != self.size:
            raise ValueError("trees must have the same shape")
        out: list[int] = []
        comparisons = 0
        todo = deque([1])
        while todo:
            i = todo.popleft()
            comparisons += 1
            if self.node[i] == other.node[i]:
                continue                       # equal hash: equal subtree
            if i >= self.size:
                out.append(i - self.size)      # a differing leaf
            else:
                todo.extend((2 * i, 2 * i + 1))
        return out, comparisons


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    a = [f"range-{i}=v1" for i in range(1024)]
    b = list(a)
    d, cmp = MerkleTree(a).diff(MerkleTree(b))
    assert d == [] and cmp == 1, "equal roots: one comparison"

    b[700] = "range-700=v2"
    ta, tb = MerkleTree(a), MerkleTree(b)
    assert ta.root() != tb.root(), "one changed leaf changes the root"
    d, cmp = ta.diff(tb)
    assert d == [700]
    assert cmp == 21, f"1 root + 2 per level for 10 levels, got {cmp}"

    b[3] = "range-3=v9"
    d, cmp = MerkleTree(a).diff(MerkleTree(b))
    assert d == [3, 700]
    assert cmp < 50, f"two differences still need few comparisons, got {cmp}"

    # Leaves that are not a power of two are padded with empty leaves.
    d, _ = MerkleTree(["x", "y", "z"]).diff(MerkleTree(["x", "y", "w"]))
    assert d == [2]
    print("MerkleTree: OK (one changed leaf of 1,024 found with 21 hash comparisons)")
