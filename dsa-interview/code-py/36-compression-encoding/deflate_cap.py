"""DEFLATE through zlib: compress at a chosen level, and decompress untrusted input with an output cap.

Mirrors code/36-compression-encoding/DeflateCap.java and page 36 #deflate.
Python difference: zlib.decompressobj().decompress(data, max_length) gives the cap directly
(the rest waits in unconsumed_tail), and there is no native memory to free by hand.
Never call plain zlib.decompress() or gzip.decompress() on untrusted input: they have no cap.
"""
from __future__ import annotations

import random
import zlib


class DataFormatError(ValueError):
    pass


def deflate(data: bytes, level: int) -> bytes:
    """1 = fastest, 9 = smallest, 6 = zlib's default. zlib format (header + Adler-32), like java.util.zip."""
    return zlib.compress(data, level)


def inflate(data: bytes, max_out: int, chunk: int = 8192) -> bytes:
    d = zlib.decompressobj()
    out = bytearray()
    pending = data
    try:
        while not d.eof:
            piece = d.decompress(pending, chunk)      # at most `chunk` bytes per call
            pending = d.unconsumed_tail
            if not piece and not pending:
                raise DataFormatError("truncated input")
            out += piece
            if len(out) > max_out:
                raise DataFormatError(f"output over {max_out} bytes: refusing")
    except zlib.error as e:
        raise DataFormatError(str(e)) from e
    return bytes(out)


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    # Repetitive log text shrinks a lot; a higher level is never larger here.
    rnd = random.Random(36)
    paths = ["/api/users", "/api/orders", "/health", "/api/cart"]
    lines = [f"2026-12-19T10:{10 + i % 50} GET {paths[rnd.randrange(4)]} {500 if rnd.randrange(10) == 0 else 200}\n"
             for i in range(2000)]
    log = "".join(lines).encode("utf-8")
    fast, small = deflate(log, 1), deflate(log, 9)
    assert len(small) <= len(fast), "level 9 should not be larger than level 1"
    assert len(log) // len(small) >= 5, f"log text should compress at least 5x, got {len(log) // len(small)}"
    assert inflate(small, len(log)) == log and inflate(fast, len(log)) == log

    # Random bytes do not compress: DEFLATE falls back to stored blocks and adds a few bytes.
    noise = rnd.randbytes(100_000)
    z = deflate(noise, 9)
    assert len(noise) <= len(z) < len(noise) + 100, len(z)

    # A bomb: 50 MB of zeros becomes about 50 KB. With a 1 MB cap, decompression stops early.
    bomb = deflate(bytes(50_000_000), 9)
    assert len(bomb) < 100_000, f"zeros compress about 1000 to 1, got {len(bomb)}"
    try:
        inflate(bomb, 1_000_000)
        refused = False
    except DataFormatError:
        refused = True
    assert refused, "the cap must stop a 50 MB expansion"

    # Truncated input is an error, not a silent short result.
    try:
        inflate(small[:len(small) // 2], len(log))
        truncated = False
    except DataFormatError:
        truncated = True
    assert truncated

    print(f"DeflateCap: all checks passed. {len(log)}-byte log -> {len(fast)} B (level 1), {len(small)} B (level 9); "
          f"50 MB of zeros -> {len(bomb)} B, refused above 1 MB")
