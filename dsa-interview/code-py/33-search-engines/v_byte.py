"""Postings compression: delta-encode sorted doc ids, write each gap as a variable-byte integer.

Mirrors code/33-search-engines/VByte.java and page 33 #compress.
Python difference: Python ints are unbounded, so encode() raises on negative gaps instead of
silently writing a huge value; bytes/bytearray replace byte[] (no signed-byte casts needed).
"""
from __future__ import annotations

import random
from collections.abc import Iterable


def encode(sorted_ids: Iterable[int]) -> bytes:
    """Sorted, distinct, non-negative doc ids -> compressed bytes. Low 7 bits first; top bit = more."""
    out = bytearray()
    previous = 0
    for doc_id in sorted_ids:
        gap = doc_id - previous              # small when the term is common
        if gap < 0:
            raise ValueError("ids must be sorted and non-negative")
        previous = doc_id
        while gap >= 0x80:                   # more than 7 bits left
            out.append((gap & 0x7F) | 0x80)  # low 7 bits, continuation flag on
            gap >>= 7
        out.append(gap)                      # last byte: flag off
    return bytes(out)


def decode(data: bytes) -> list[int]:
    """Read bytes until one has its top bit clear, then add the gap to the running id."""
    ids: list[int] = []
    doc_id = gap = shift = 0
    for b in data:
        gap |= (b & 0x7F) << shift
        if b & 0x80:
            shift += 7
            continue
        doc_id += gap                        # undo the delta
        ids.append(doc_id)
        gap = shift = 0
    return ids


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    ids = [3, 7, 130, 131, 300, 16700]       # gaps 3, 4, 123, 1, 169, 16400
    data = encode(ids)
    assert len(data) == 9, f"1 + 1 + 1 + 1 + 2 + 3 bytes, got {len(data)}"
    assert data[4:6] == bytes([0xA9, 0x01]), "169 = 0101001 then 1"
    assert data[6:9] == bytes([0x90, 0x80, 0x01]), "16400"
    assert decode(data) == ids

    assert encode([]) == b"" and decode(b"") == []
    assert decode(encode([0])) == [0]
    assert len(encode([127])) == 1 and len(encode([128])) == 2
    assert decode(encode([2**31 - 1])) == [2**31 - 1]

    # A common term: 1,000,000 postings with gaps of 1..100. Every gap fits in one byte.
    rnd = random.Random(33)
    big, cur = [], 0
    for _ in range(1_000_000):
        cur += 1 + rnd.randrange(100)
        big.append(cur)
    packed = encode(big)
    assert decode(packed) == big, "round trip"
    assert len(packed) == len(big), "one byte per posting instead of four"

    # A rare term: gaps of up to 200,000 need up to three bytes, still under four.
    rare, cur = [], 0
    for _ in range(10_000):
        cur += 1 + rnd.randrange(200_000)
        rare.append(cur)
    packed_rare = encode(rare)
    assert decode(packed_rare) == rare
    assert len(packed_rare) < 3 * len(rare)

    print(f"VByte: OK ({len(big):,} postings: {4 * len(big):,} bytes as int[], {len(packed):,} bytes packed; "
          f"rare term {len(packed_rare) / len(rare):.2f} bytes per posting)")
