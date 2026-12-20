"""The rsync idea: a cheap rolling checksum finds candidate blocks at every offset, a strong hash confirms.

Mirrors code/35-text-algorithms-production/RollingChecksum.java and page 35 #rsync.
Python differences: bytes are already unsigned (no & 0xff) and % is never negative, so the
Java "+ MOD) % MOD" dance is unnecessary; hashlib.md5 is the strong hash (as in the Java,
MD5 here is a fingerprint, not a security measure).
"""
from __future__ import annotations

import hashlib
import random
from collections import defaultdict
from typing import NamedTuple

MOD = 1 << 16


class RollingChecksum:
    def __init__(self) -> None:
        self.a = self.b = self.length = 0   # a = sum of bytes, b = sum of (len - i) * byte[i]

    def reset(self, buf: bytes, start: int, n: int) -> None:
        window = buf[start:start + n]
        self.length = n
        self.a = sum(window) % MOD
        self.b = sum((n - i) * x for i, x in enumerate(window)) % MOD

    def roll(self, out: int, inp: int) -> None:
        """Slide the window one byte: drop `out` on the left, take `inp` on the right. O(1)."""
        self.a = (self.a - out + inp) % MOD
        self.b = (self.b - self.length * out + self.a) % MOD

    def value(self) -> int:
        return self.a | (self.b << 16)


class Op(NamedTuple):
    """Either copy old block `block`, or (block = -1) send `literal` bytes."""
    block: int
    literal: bytes | None


def strong(buf: bytes, start: int, n: int) -> bytes:
    return hashlib.md5(buf[start:start + n]).digest()


def delta(old_file: bytes, new_file: bytes, block_size: int) -> list[Op]:
    """Run by the side that holds the NEW file. The signatures come from the old file."""
    sigs: defaultdict[int, list[tuple[int, bytes]]] = defaultdict(list)   # weak -> (block, strong)
    rc = RollingChecksum()
    for j in range(len(old_file) // block_size):
        rc.reset(old_file, j * block_size, block_size)
        sigs[rc.value()].append((j, strong(old_file, j * block_size, block_size)))
    ops: list[Op] = []
    lit = bytearray()
    i = 0
    fresh = True                                    # window needs a full recompute
    while i + block_size <= len(new_file):
        if fresh:
            rc.reset(new_file, i, block_size)
            fresh = False
        match = -1
        cands = sigs.get(rc.value())
        if cands:                                   # weak hit: now pay for the strong hash
            s = strong(new_file, i, block_size)
            match = next((blk for blk, h in cands if h == s), -1)
        if match >= 0:
            if lit:
                ops.append(Op(-1, bytes(lit)))
                lit.clear()
            ops.append(Op(match, None))
            i += block_size                         # jump past the matched block
            fresh = True
        else:
            lit.append(new_file[i])                 # this byte is new: send it as is
            if i + block_size < len(new_file):
                rc.roll(new_file[i], new_file[i + block_size])
            i += 1
    lit += new_file[i:]                             # tail shorter than one block
    if lit:
        ops.append(Op(-1, bytes(lit)))
    return ops


def apply(old_file: bytes, ops: list[Op], block_size: int) -> bytes:
    """Run by the side that holds the OLD file: rebuild the new one."""
    out = bytearray()
    for op in ops:
        out += old_file[op.block * block_size:(op.block + 1) * block_size] if op.block >= 0 else op.literal
    return bytes(out)


def literal_bytes(ops: list[Op]) -> int:
    return sum(len(op.literal) for op in ops if op.block < 0)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # 1. Rolling one byte at a time gives the same value as recomputing from scratch.
    data = random.Random(35).randbytes(5000)
    roll, scratch = RollingChecksum(), RollingChecksum()
    roll.reset(data, 0, 64)
    for i in range(1, len(data) - 64 + 1):
        roll.roll(data[i - 1], data[i + 63])
        scratch.reset(data, i, 64)
        assert roll.value() == scratch.value(), f"rolled value differs at offset {i}"

    # 2. The weak checksum collides on purpose-built inputs, which is why a strong hash follows it.
    c1, c2 = RollingChecksum(), RollingChecksum()
    c1.reset(b"bbb", 0, 3)
    c2.reset(b"ada", 0, 3)
    assert c1.value() == c2.value(), "bbb and ada share a weak checksum"

    # 3. Insert 3 bytes near the front of a 100 KB file: almost every block is still found.
    old_file = random.Random(7).randbytes(100_000)
    new_file = old_file[:1000] + b"new" + old_file[1000:]
    block = 700
    ops = delta(old_file, new_file, block)
    assert apply(old_file, ops, block) == new_file, "rebuilt file must equal the new file"
    lits = literal_bytes(ops)
    assert lits < 2 * block + 3, f"only the damaged block and the short tail travel as literals, got {lits}"

    # 4. Edge cases: identical files, empty old file, file shorter than a block.
    assert literal_bytes(delta(old_file, old_file, block)) == len(old_file) % block
    assert apply(b"", delta(b"", new_file, block), block) == new_file
    assert apply(old_file, delta(old_file, b"hi", block), block) == b"hi"

    print(f"RollingChecksum: OK ({len(new_file)}-byte file sent as {len(ops)} ops, {lits} literal bytes)")
