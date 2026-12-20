"""Merkle inclusion proofs with RFC 6962 (Certificate Transparency) hashing.

Mirrors code/50-security-algorithms/MerkleProof.java and page 50 #merkle.
  leaf = SHA-256(0x00 || data),  node = SHA-256(0x01 || left || right)
The different prefixes stop an attacker from passing an inner node off as a leaf. Tree shape:
split n leaves at k = the largest power of two smaller than n. A proof is about log2(n)
hashes. Python differences: list slices replace subList views (they copy, which is fine at
this size); hmac.compare_digest compares the roots; int.bit_length replaces
32 - numberOfLeadingZeros.
"""
from __future__ import annotations

import hashlib
import hmac


def _sha(prefix: int, *parts: bytes) -> bytes:
    md = hashlib.sha256(bytes([prefix]))
    for p in parts:
        md.update(p)
    return md.digest()


def leaf(d: bytes) -> bytes:
    return _sha(0, d)


def node(left: bytes, right: bytes) -> bytes:
    return _sha(1, left, right)


def split(n: int) -> int:
    k = 1
    while k * 2 < n:
        k *= 2
    return k


def root(leaves: list[bytes]) -> bytes:
    if len(leaves) == 1:
        return leaf(leaves[0])
    k = split(len(leaves))
    return node(root(leaves[:k]), root(leaves[k:]))


def proof(m: int, leaves: list[bytes]) -> list[bytes]:
    """Sibling hashes from the leaf up to the root (RFC 6962 "audit path")."""
    n = len(leaves)
    if n == 1:
        return []
    k = split(n)
    if m < k:
        return proof(m, leaves[:k]) + [root(leaves[k:])]
    return proof(m - k, leaves[k:]) + [root(leaves[:k])]


def verify(data: bytes, m: int, n: int, path: list[bytes], expected_root: bytes) -> bool:
    """Recompute the root from one leaf and its path; needs only the index and the tree size."""
    h = leaf(data)
    fn, sn = m, n - 1                    # walk up: is this node a left or a right child?
    for sib in path:
        if sn == 0:
            return False
        if fn & 1 or fn == sn:
            h = node(sib, h)
            while not fn & 1 and fn != 0:
                fn >>= 1
                sn >>= 1
        else:
            h = node(h, sib)
        fn >>= 1
        sn >>= 1
    return sn == 0 and hmac.compare_digest(h, expected_root)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    for n in range(1, 14):
        certs = [f"cert-{i}".encode() for i in range(n)]
        r = root(certs)
        for m in range(n):
            path = proof(m, certs)
            assert len(path) <= max(1, n - 1).bit_length()                  # about log2 n
            assert verify(certs[m], m, n, path, r)
            assert not verify(b"forged", m, n, path, r)
            if n > 1:
                assert not verify(certs[m], (m + 1) % n, n, path, r)        # wrong position fails
    # 2^20 certificates: a proof is 20 hashes, 640 bytes
    assert ((1 << 20) - 1).bit_length() == 20
    print("MerkleProof: OK (every leaf of trees of 1..13 leaves proves in; forged data and wrong positions fail)")
